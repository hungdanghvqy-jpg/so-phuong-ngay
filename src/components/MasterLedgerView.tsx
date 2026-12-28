import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { DaySlot, LoanSummary } from '../lib/loanMath.ts';
import { buildDaySlots } from '../lib/loanMath.ts';
import type { Payment } from '../types.ts';
import {
  addDaysISO,
  formatDateVN,
  formatShortVND,
  formatVND,
  getTodayISO,
  parseISODateUTC,
} from '../lib/format.ts';

type LedgerFilter = 'active' | 'overdue' | 'completed' | 'all';

interface MasterLedgerViewProps {
  summaries: LoanSummary[];
  payments: Payment[];
  onQuickTickDate: (summary: LoanSummary, dateISO: string) => void;
  onOpenCollectModal: (summary: LoanSummary, dateISO: string) => void;
  onSelectCustomer: (loanId: string) => void;
  onOpenAddLoan: () => void;
  onLoadSampleData: () => void;
}

const SHORT_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function getShortWeekday(dateISO: string): string {
  const day = new Date(parseISODateUTC(dateISO)).getUTCDay();
  return SHORT_WEEKDAYS[day] ?? '';
}

export function MasterLedgerView({
  summaries,
  payments,
  onQuickTickDate,
  onOpenCollectModal,
  onSelectCustomer,
  onOpenAddLoan,
  onLoadSampleData,
}: MasterLedgerViewProps) {
  const todayISO = getTodayISO();
  const [windowEndDate, setWindowEndDate] = useState<string>(todayISO);
  const [daysSpan, setDaysSpan] = useState<7 | 14>(7);
  const [filter, setFilter] = useState<LedgerFilter>('active');
  const [search, setSearch] = useState('');

  // List of visible date columns from oldest -> windowEndDate
  const visibleDates = useMemo(() => {
    const start = addDaysISO(windowEndDate, -(daysSpan - 1));
    return Array.from({ length: daysSpan }, (_, idx) => addDaysISO(start, idx));
  }, [windowEndDate, daysSpan]);

  const counts = useMemo(() => {
    let active = 0;
    let overdue = 0;
    let completed = 0;
    for (const s of summaries) {
      const done = s.loan.status === 'completed' || s.remainingAmount === 0;
      if (done) {
        completed += 1;
      } else {
        active += 1;
        if (s.behindDays > 0) overdue += 1;
      }
    }
    return { active, overdue, completed, all: summaries.length };
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries
      .filter((s) => {
        if (q) {
          const matchName = s.loan.customerName.toLowerCase().includes(q);
          const matchPhone = s.loan.phone.toLowerCase().includes(q);
          if (!matchName && !matchPhone) return false;
        }
        const isDone = s.loan.status === 'completed' || s.remainingAmount === 0;
        if (filter === 'active') return !isDone;
        if (filter === 'overdue') return !isDone && s.behindDays > 0;
        if (filter === 'completed') return isDone;
        return true;
      })
      .sort((a, b) => {
        // Put overdue customers first, then active, then completed
        if (a.behindDays !== b.behindDays) return b.behindDays - a.behindDays;
        return a.loan.customerName.localeCompare(b.loan.customerName, 'vi');
      });
  }, [summaries, filter, search]);

  // Precompute slot lookup by loanId -> Map<dateISO, DaySlot>
  const slotsByLoan = useMemo(() => {
    const map = new Map<string, Map<string, DaySlot>>();
    for (const s of filteredSummaries) {
      const slots = buildDaySlots(s.loan, s.loanPayments, todayISO);
      const dateMap = new Map<string, DaySlot>();
      for (const slot of slots) {
        dateMap.set(slot.date, slot);
      }
      map.set(s.loan.id, dateMap);
    }
    return map;
  }, [filteredSummaries, todayISO]);

  // Actual cash collected per calendar date (sum of payments.amount on collectedDate)
  const cashByDate = useMemo(() => {
    const totals = new Map<string, number>();
    for (const p of payments) {
      if (p.deletedAt !== null || p.amount <= 0) continue;
      totals.set(p.collectedDate, (totals.get(p.collectedDate) ?? 0) + p.amount);
    }
    return totals;
  }, [payments]);

  // Payments made on a specific (loanId, date) for showing quick lump-sum indicator
  const paidOnExactDateMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of payments) {
      if (p.deletedAt !== null || p.amount <= 0) continue;
      const key = `${p.loanId}|${p.collectedDate}`;
      map.set(key, (map.get(key) ?? 0) + p.amount);
    }
    return map;
  }, [payments]);

  // Today's summary stats across active loans
  const todayStats = useMemo(() => {
    const collectedToday = cashByDate.get(todayISO) ?? 0;
    let totalRemainingAll = 0;
    let expectedToday = 0;
    for (const s of summaries) {
      if (s.loan.status === 'completed' || s.remainingAmount === 0) continue;
      totalRemainingAll += s.remainingAmount;
      if (s.loan.startDate <= todayISO && s.dayStatus !== 'paid_ahead') {
        expectedToday += Math.min(s.remainingAmount, s.loan.dailyAmount);
      }
    }
    return {
      collectedToday,
      expectedToday: Math.max(expectedToday, collectedToday),
      totalRemainingAll,
    };
  }, [cashByDate, summaries, todayISO]);

  const handleCellClick = (summary: LoanSummary, dateISO: string, slot: DaySlot) => {
    const exactPaid = paidOnExactDateMap.get(`${summary.loan.id}|${dateISO}`) ?? 0;
    // If slot is unpaid (overdue or upcoming) and nothing recorded on this date -> 1-tap tick!
    if (
      (slot.state === 'overdue' || slot.state === 'upcoming') &&
      exactPaid === 0 &&
      summary.remainingAmount > 0 &&
      summary.loan.status === 'active'
    ) {
      onQuickTickDate(summary, dateISO);
      return;
    }
    // Otherwise open CollectModal for this date so user can add more, defer, or undo
    onOpenCollectModal(summary, dateISO);
  };

  return (
    <div className="space-y-3.5">
      {/* Top Overview Banner */}
      <section className="rounded-2xl bg-[#0D7A4E] text-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-emerald-100 text-sm font-medium">
              Thực thu hôm nay ({formatDateVN(todayISO)})
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold tabular-nums">
              {formatVND(todayStats.collectedToday)}
              <span className="text-sm sm:text-base font-semibold text-emerald-100 ml-2">
                / {formatVND(todayStats.expectedToday)}
              </span>
            </div>
          </div>
          <div className="bg-white/15 rounded-xl px-3 py-2 text-right">
            <div className="text-xs text-emerald-100">Tổng còn phải thu</div>
            <div className="text-lg font-extrabold tabular-nums">
              {formatVND(todayStats.totalRemainingAll)}
            </div>
          </div>
        </div>
      </section>

      {summaries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-300 p-6 text-center space-y-4">
          <div className="text-xl font-bold text-stone-900">Sổ tổng chưa có người vay</div>
          <p className="text-base text-stone-600">
            Thêm người vay đầu tiên hoặc nạp thử dữ liệu mẫu để xem bảng tích ngày toàn cảnh.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={onOpenAddLoan}
              className="min-h-[52px] px-5 rounded-xl bg-[#0D7A4E] text-white font-bold text-lg inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-5 h-5" />
              <span>Thêm dây mới</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="min-h-[52px] px-5 rounded-xl border border-stone-300 bg-stone-50 text-stone-800 font-bold text-base"
            >
              Nạp dữ liệu mẫu để thử
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Search + Add + Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên khách hoặc SĐT trong sổ..."
                className="w-full min-h-[46px] pl-11 pr-10 rounded-xl bg-white border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-base"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-stone-500"
                  aria-label="Xóa tìm kiếm"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenAddLoan}
              className="min-h-[46px] px-4 rounded-xl bg-[#0D7A4E] hover:bg-[#0A633F] text-white font-bold text-base inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <Plus className="w-5 h-5" />
              <span>Thêm dây mới</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: 'active', label: `Đang chạy (${counts.active})` },
                  { id: 'overdue', label: `Đang trễ (${counts.overdue})` },
                  { id: 'completed', label: `Đã xong (${counts.completed})` },
                  { id: 'all', label: `Tất cả (${counts.all})` },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={`shrink-0 min-h-[40px] px-3 rounded-full border font-bold text-sm transition ${
                    filter === chip.id
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-700 border-stone-300'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date window navigation */}
          <div className="bg-white rounded-xl border border-stone-300 p-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setWindowEndDate(addDaysISO(windowEndDate, -daysSpan))}
              className="min-h-[42px] px-2.5 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold text-sm text-stone-800 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Lùi {daysSpan}n</span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm sm:text-base font-extrabold text-stone-900 whitespace-nowrap">
                {formatDateVN(visibleDates[0]).slice(0, 5)} –{' '}
                {formatDateVN(visibleDates[visibleDates.length - 1]).slice(0, 5)}
              </span>
              {windowEndDate !== todayISO && (
                <button
                  type="button"
                  onClick={() => setWindowEndDate(todayISO)}
                  className="px-2 py-1 rounded-md bg-emerald-100 text-[#0D7A4E] text-xs font-bold whitespace-nowrap"
                >
                  Về nay
                </button>
              )}
              <button
                type="button"
                onClick={() => setDaysSpan((d) => (d === 7 ? 14 : 7))}
                className="px-2.5 py-1 rounded-md border border-stone-300 bg-stone-50 text-xs font-bold text-stone-700 whitespace-nowrap"
                title="Đổi số ngày hiển thị cùng lúc"
              >
                {daysSpan} ngày
              </button>
            </div>

            <button
              type="button"
              onClick={() => setWindowEndDate(addDaysISO(windowEndDate, daysSpan))}
              className="min-h-[42px] px-2.5 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold text-sm text-stone-800 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Tới {daysSpan}n</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-stone-700 px-1">
            <span className="inline-flex items-center gap-1">
              <span className="w-4 h-4 rounded bg-[#0D7A4E] text-white inline-flex items-center justify-center text-[10px]">
                ✓
              </span>
              Đã đóng
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-4 h-4 rounded bg-red-50 border border-red-400 inline-block" />
              Chưa đóng (trễ)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-4 h-4 rounded bg-amber-100 border border-amber-400 inline-block" />
              Thiếu / Khất
            </span>
            <span className="text-stone-500">· Bấm ô để tích, bấm tên để xem chi tiết</span>
          </div>

          {/* MASTER LEDGER MATRIX */}
          {filteredSummaries.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-stone-600 text-base">
              Không có khách nào trong mục này.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-stone-300 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-stone-300 bg-stone-50">
                      <th
                        scope="col"
                        className="sticky left-0 z-10 bg-stone-50 border-r border-stone-300 px-3 py-2.5 min-w-[142px] max-w-[175px] text-sm font-extrabold text-stone-900"
                      >
                        Người vay ({filteredSummaries.length})
                      </th>
                      {visibleDates.map((dateISO) => {
                        const isToday = dateISO === todayISO;
                        return (
                          <th
                            key={dateISO}
                            scope="col"
                            className={`px-1 py-2 text-center min-w-[54px] border-r border-stone-200 last:border-r-0 ${
                              isToday ? 'bg-emerald-100/80 text-[#0D7A4E]' : 'text-stone-700'
                            }`}
                          >
                            <div className="text-[11px] font-bold uppercase">
                              {isToday ? 'Nay' : getShortWeekday(dateISO)}
                            </div>
                            <div className="text-xs font-extrabold tabular-nums">
                              {formatDateVN(dateISO).slice(0, 5)}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-stone-200">
                    {filteredSummaries.map((summary) => {
                      const { loan, daysCovered, behindDays } = summary;
                      const slotMap = slotsByLoan.get(loan.id);

                      return (
                        <tr key={loan.id} className="hover:bg-stone-50/70">
                          {/* Sticky Customer Cell */}
                          <td className="sticky left-0 z-10 bg-white border-r border-stone-300 px-3 py-2 align-middle min-w-[142px] max-w-[175px]">
                            <button
                              type="button"
                              onClick={() => onSelectCustomer(loan.id)}
                              className="w-full text-left group"
                            >
                              <div className="font-extrabold text-[15px] text-stone-900 group-hover:text-[#0D7A4E] truncate">
                                {loan.customerName}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs mt-0.5 flex-wrap">
                                <span className="font-bold text-stone-700 tabular-nums">
                                  {formatShortVND(loan.dailyAmount)}/n
                                </span>
                                <span className="text-stone-500 tabular-nums">
                                  · {daysCovered}/{loan.totalDays}
                                </span>
                                {behindDays > 0 && (
                                  <span className="px-1.5 py-0.2 rounded bg-red-100 text-red-800 font-bold text-[11px]">
                                    -{behindDays}n
                                  </span>
                                )}
                              </div>
                            </button>
                          </td>

                          {/* Day Checkboxes */}
                          {visibleDates.map((dateISO) => {
                            const isToday = dateISO === todayISO;
                            const slot = slotMap?.get(dateISO);
                            const exactPaid =
                              paidOnExactDateMap.get(`${loan.id}|${dateISO}`) ?? 0;

                            if (!slot) {
                              return (
                                <td
                                  key={dateISO}
                                  className={`p-1 text-center border-r border-stone-200 last:border-r-0 ${
                                    isToday ? 'bg-emerald-50/40' : ''
                                  }`}
                                >
                                  <span className="text-stone-300 text-sm select-none">—</span>
                                </td>
                              );
                            }

                            let btnClass =
                              'bg-white border-stone-300 text-stone-400 hover:border-stone-500';
                            let content: React.ReactNode = null;

                            if (slot.state === 'paid') {
                              btnClass =
                                'bg-[#0D7A4E] border-[#0A633F] text-white shadow-xs';
                              content = (
                                <div className="flex flex-col items-center leading-none">
                                  <Check className="w-5 h-5" strokeWidth={2.8} />
                                  {exactPaid > loan.dailyAmount && (
                                    <span className="text-[9px] font-bold text-amber-200 mt-0.5 tabular-nums">
                                      +{formatShortVND(exactPaid)}
                                    </span>
                                  )}
                                </div>
                              );
                            } else if (slot.state === 'partial') {
                              btnClass =
                                'bg-amber-100 border-amber-400 text-amber-950 font-bold';
                              content = (
                                <span className="text-[11px] tabular-nums">
                                  {formatShortVND(slot.paidAmount)}
                                </span>
                              );
                            } else if (slot.state === 'deferred') {
                              btnClass =
                                'bg-amber-100 border-amber-500 text-amber-950 font-bold';
                              content = (
                                <div className="flex flex-col items-center leading-none">
                                  <Clock className="w-3.5 h-3.5" />
                                  <span className="text-[10px] mt-0.5">Khất</span>
                                </div>
                              );
                            } else if (slot.state === 'overdue') {
                              btnClass =
                                'bg-red-50 border-red-400 text-red-400 hover:bg-red-100';
                              content = <span className="text-[11px] font-bold">·</span>;
                            } else {
                              content = <span className="text-[11px]">·</span>;
                            }

                            return (
                              <td
                                key={dateISO}
                                className={`p-1 text-center border-r border-stone-200 last:border-r-0 ${
                                  isToday ? 'bg-emerald-50/50' : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleCellClick(summary, dateISO, slot)}
                                  aria-label={`${loan.customerName} ngày ${formatDateVN(dateISO)}`}
                                  className={`w-full min-h-[44px] rounded-lg border-2 flex items-center justify-center active:scale-95 transition ${btnClass}`}
                                >
                                  {content}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>

                  {/* Daily Cash Footer Row */}
                  <tfoot>
                    <tr className="border-t-2 border-stone-300 bg-stone-100">
                      <td className="sticky left-0 z-10 bg-stone-100 border-r border-stone-300 px-3 py-2.5 text-sm font-extrabold text-stone-900">
                        Thực thu ngày
                      </td>
                      {visibleDates.map((dateISO) => {
                        const isToday = dateISO === todayISO;
                        const total = cashByDate.get(dateISO) ?? 0;
                        return (
                          <td
                            key={dateISO}
                            className={`px-1 py-2.5 text-center border-r border-stone-200 last:border-r-0 text-xs font-extrabold tabular-nums ${
                              isToday
                                ? 'bg-emerald-100 text-[#0D7A4E]'
                                : total > 0
                                  ? 'text-stone-900'
                                  : 'text-stone-400'
                            }`}
                          >
                            {total > 0 ? formatShortVND(total) : '0'}
                          </td>
                        );
                      })}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
