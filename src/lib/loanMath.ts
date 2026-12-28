import type { Loan, Payment } from '../types.ts';
import { addDaysISO, diffDaysISO } from './format.ts';

export type DayCollectStatus =
  | 'paid_today'
  | 'paid_ahead'
  | 'deferred_today'
  | 'overdue'
  | 'due_today'
  | 'finished'
  | 'not_started';

export interface LoanSummary {
  loan: Loan;
  endDate: string;
  loanPayments: Payment[];
  totalPaid: number;
  remainingAmount: number;
  paidOnDate: number;
  paymentsOnDate: Payment[];
  deferredOnDate: Payment | null;
  elapsedDays: number;
  expectedPaidByDate: number;
  daysCovered: number;
  partialDayPaid: number;
  aheadDays: number;
  behindDays: number;
  behindAmount: number;
  dayStatus: DayCollectStatus;
  dueOnDateAmount: number; // standard 1-day collect (clamped to remaining)
  totalCatchUpAmount: number; // total behind + today (clamped to remaining)
}

export interface DaySlot {
  dayNumber: number;
  date: string;
  targetAmount: number;
  paidAmount: number;
  state: 'paid' | 'partial' | 'deferred' | 'overdue' | 'upcoming';
  deferNote?: string;
}

export function getLoanEndDate(loan: Loan): string {
  return addDaysISO(loan.startDate, Math.max(0, loan.totalDays - 1));
}

export function computeLoanSummary(
  loan: Loan,
  allPayments: Payment[],
  targetDate: string
): LoanSummary {
  const loanPayments = allPayments
    .filter((p) => p.loanId === loan.id && p.deletedAt === null)
    .sort((a, b) => {
      if (a.collectedDate !== b.collectedDate) {
        return b.collectedDate.localeCompare(a.collectedDate);
      }
      return b.createdAt - a.createdAt;
    });

  const endDate = getLoanEndDate(loan);
  const totalPaid = loanPayments.reduce((sum, p) => sum + Math.max(0, p.amount), 0);
  const remainingAmount = Math.max(0, loan.faceAmount - totalPaid);

  const paymentsOnDate = loanPayments.filter((p) => p.collectedDate === targetDate);
  const paidOnDate = paymentsOnDate.reduce((sum, p) => sum + Math.max(0, p.amount), 0);
  const deferredOnDate =
    paymentsOnDate.find((p) => p.kind === 'deferred' && p.amount === 0) ?? null;

  const elapsedDays =
    targetDate < loan.startDate
      ? 0
      : Math.min(loan.totalDays, diffDaysISO(loan.startDate, targetDate) + 1);

  const expectedPaidByDate =
    elapsedDays >= loan.totalDays
      ? loan.faceAmount
      : Math.min(loan.faceAmount, elapsedDays * loan.dailyAmount);

  const daily = Math.max(1, loan.dailyAmount);
  const daysCovered =
    totalPaid >= loan.faceAmount
      ? loan.totalDays
      : Math.min(loan.totalDays, Math.floor(totalPaid / daily));
  const partialDayPaid =
    totalPaid >= loan.faceAmount ? 0 : totalPaid - daysCovered * daily;

  const delta = totalPaid - expectedPaidByDate;
  const aheadDays = delta > 0 ? Math.floor(delta / daily) : 0;
  const behindAmount = delta < 0 ? -delta : 0;
  const behindDays = behindAmount > 0 ? Math.ceil(behindAmount / daily) : 0;

  let dayStatus: DayCollectStatus;
  if (remainingAmount === 0 || loan.status === 'completed') {
    dayStatus = 'finished';
  } else if (targetDate < loan.startDate) {
    dayStatus = 'not_started';
  } else if (paidOnDate > 0) {
    dayStatus = 'paid_today';
  } else if (delta >= 0) {
    dayStatus = 'paid_ahead';
  } else if (deferredOnDate) {
    dayStatus = 'deferred_today';
  } else if (behindAmount > loan.dailyAmount) {
    dayStatus = 'overdue';
  } else {
    dayStatus = 'due_today';
  }

  const dueOnDateAmount = Math.min(remainingAmount, loan.dailyAmount);
  const totalCatchUpAmount = Math.min(remainingAmount, Math.max(0, expectedPaidByDate - totalPaid));

  return {
    loan,
    endDate,
    loanPayments,
    totalPaid,
    remainingAmount,
    paidOnDate,
    paymentsOnDate,
    deferredOnDate,
    elapsedDays,
    expectedPaidByDate,
    daysCovered,
    partialDayPaid,
    aheadDays,
    behindDays,
    behindAmount,
    dayStatus,
    dueOnDateAmount,
    totalCatchUpAmount,
  };
}

export function buildDaySlots(
  loan: Loan,
  loanPayments: Payment[],
  referenceDate: string
): DaySlot[] {
  const activePayments = loanPayments.filter(
    (p) => p.loanId === loan.id && p.deletedAt === null
  );
  const totalPaid = activePayments.reduce((sum, p) => sum + Math.max(0, p.amount), 0);
  const deferredByDate = new Map<string, string>();
  for (const p of activePayments) {
    if (p.kind === 'deferred') {
      deferredByDate.set(p.collectedDate, p.note);
    }
  }

  let pool = totalPaid;
  let allocatedSoFar = 0;
  const slots: DaySlot[] = [];

  for (let i = 0; i < loan.totalDays; i++) {
    const date = addDaysISO(loan.startDate, i);
    const isLast = i === loan.totalDays - 1;
    const targetAmount = isLast
      ? Math.max(0, loan.faceAmount - allocatedSoFar)
      : Math.min(loan.dailyAmount, Math.max(0, loan.faceAmount - allocatedSoFar));
    allocatedSoFar += targetAmount;

    const paidAmount = Math.min(targetAmount, Math.max(0, pool));
    pool -= paidAmount;

    let state: DaySlot['state'];
    if (targetAmount > 0 && paidAmount >= targetAmount) {
      state = 'paid';
    } else if (paidAmount > 0) {
      state = 'partial';
    } else if (deferredByDate.has(date)) {
      state = 'deferred';
    } else if (date <= referenceDate) {
      state = 'overdue';
    } else {
      state = 'upcoming';
    }

    slots.push({
      dayNumber: i + 1,
      date,
      targetAmount,
      paidAmount,
      state,
      deferNote: deferredByDate.get(date),
    });
  }

  return slots;
}
