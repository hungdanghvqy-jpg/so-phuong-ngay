import { describe, expect, it } from 'vitest';
import type { Loan, Payment } from '../src/types.ts';
import { buildDaySlots, computeLoanSummary, getLoanEndDate } from '../src/lib/loanMath.ts';

function makeLoan(overrides: Partial<Loan> = {}): Loan {
  return {
    id: 'loan-1',
    customerName: 'Cô Lan',
    phone: '0912345678',
    note: '',
    startDate: '2026-12-01',
    totalDays: 100,
    faceAmount: 10_000_000,
    interestCut: 2_000_000,
    disbursedAmount: 8_000_000,
    dailyAmount: 100_000,
    status: 'active',
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt: null,
    ...overrides,
  };
}

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: `pay-${Math.random()}`,
    loanId: 'loan-1',
    collectedDate: '2026-12-01',
    amount: 100_000,
    kind: 'normal',
    note: '',
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt: null,
    ...overrides,
  };
}

describe('loanMath', () => {
  it('computes 100-day end date inclusively (startDate + 99 days)', () => {
    const loan = makeLoan({ startDate: '2026-12-01', totalDays: 100 });
    expect(getLoanEndDate(loan)).toBe('2027-03-10');
  });

  it('detects overdue days and catch-up amount accurately', () => {
    const loan = makeLoan({ startDate: '2026-12-01' });
    // Only 2 days paid, checking on day 5 (2026-12-05 -> expected 500k)
    const payments = [makePayment({ collectedDate: '2026-12-02', amount: 200_000, kind: 'multi' })];
    const summary = computeLoanSummary(loan, payments, '2026-12-05');

    expect(summary.elapsedDays).toBe(5);
    expect(summary.totalPaid).toBe(200_000);
    expect(summary.behindAmount).toBe(300_000);
    expect(summary.behindDays).toBe(3);
    expect(summary.totalCatchUpAmount).toBe(300_000);
    expect(summary.dayStatus).toBe('overdue');
  });

  it('marks paid_ahead when customer pays extra days in advance', () => {
    const loan = makeLoan({ startDate: '2026-12-01' });
    // Day 3 (2026-12-03), customer paid 500k on Dec 2
    const payments = [makePayment({ collectedDate: '2026-12-02', amount: 500_000, kind: 'multi' })];
    const summary = computeLoanSummary(loan, payments, '2026-12-03');

    expect(summary.aheadDays).toBe(2);
    expect(summary.dayStatus).toBe('paid_ahead');
  });

  it('handles partial payment and deferred days in 100-day slot grid', () => {
    const loan = makeLoan({ startDate: '2026-12-01', totalDays: 10 });
    const payments = [
      makePayment({ collectedDate: '2026-12-01', amount: 150_000, kind: 'partial' }),
      makePayment({
        collectedDate: '2026-12-03',
        amount: 0,
        kind: 'deferred',
        note: 'Hẹn mai',
      }),
    ];

    const slots = buildDaySlots(loan, payments, '2026-12-03');
    expect(slots[0].state).toBe('paid');
    expect(slots[1].state).toBe('partial');
    expect(slots[1].paidAmount).toBe(50_000);
    expect(slots[2].state).toBe('deferred');
    expect(slots[2].deferNote).toBe('Hẹn mai');
    expect(slots[3].state).toBe('upcoming');
  });

  it('ignores soft-deleted payments', () => {
    const loan = makeLoan({ startDate: '2026-12-01' });
    const payments = [
      makePayment({ collectedDate: '2026-12-01', amount: 100_000, deletedAt: 2000 }),
    ];
    const summary = computeLoanSummary(loan, payments, '2026-12-01');
    expect(summary.totalPaid).toBe(0);
    expect(summary.dayStatus).toBe('due_today');
  });
});
