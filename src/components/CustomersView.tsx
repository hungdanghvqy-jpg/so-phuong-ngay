import { useMemo, useState } from 'react';
import { ChevronRight, Phone, Plus, Search, X } from 'lucide-react';
import type { Loan } from '../types.ts';
import type { LoanSummary } from '../lib/loanMath.ts';
import { formatDateVN, formatVND } from '../lib/format.ts';
import { CustomerDetailPanel } from './CustomerDetailPanel.tsx';

type LoanFilter = 'active' | 'overdue' | 'completed' | 'all';

interface CustomersViewProps {
  summaries: LoanSummary[];
  selectedCustomerId: string | null;
  onSelectCustomerId: (loanId: string | null) => void;
  onOpenAddLoan: () => void;
  onEditLoan: (loan: Loan) => void;
  onDeleteLoan: (loanId: string) => void;
  onToggleComplete: (loanId: string, nextStatus: 'active' | 'completed') => void;
  onCollectForDate: (loanId: string, dateISO: string) => void;
  onDeletePayment: (paymentId: string) => void;
  onLoadSampleData: () => void;
}

export function CustomersView({
  summaries,
  selectedCustomerId,
  onSelectCustomerId,
  onOpenAddLoan,
  onEditLoan,
  onDeleteLoan,
  onToggleComplete,
  onCollectForDate,
  onDeletePayment,
  onLoadSampleData,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<LoanFilter>('active');

  const selectedSummary = selectedCustomerId
    ? summaries.find((s) => s.loan.id === selectedCustomerId) ?? null
    : null;

  const counts = useMemo(() => {
    let active = 0;
    let overdue = 0;
    let completed = 0;
    for (const s of summaries) {
      if (s.loan.status === 'completed' || s.remainingAmount === 0) {
        completed += 1;
      } else {
        active += 1;
        if (s.behindDays > 0) overdue += 1;
      }
    }
    return { active, overdue, completed, all: summaries.length };
  }, [summaries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries
      .filter((s) => {
        if (q) {
          const matchName = s.loan.customerName.toLowerCase().includes(q);
          const matchPhone = s.loan.phone.toLowerCase().includes(q);
          const matchNote = s.loan.note.toLowerCase().includes(q);
          if (!matchName && !matchPhone && !matchNote) return false;
        }
        const isDone = s.loan.status === 'completed' || s.remainingAmount === 0;
        if (filter === 'active') return !isDone;
        if (filter === 'overdue') return !isDone && s.behindDays > 0;
        if (filter === 'completed') return isDone;
        return true;
      })
      .sort((a, b) => a.loan.customerName.localeCompare(b.loan.customerName, 'vi'));
  }, [summaries, filter, search]);

  if (selectedSummary) {
    return (
      <CustomerDetailPanel
        summary={selectedSummary}
        onBack={() => onSelectCustomerId(null)}
        onEditLoan={() => onEditLoan(selectedSummary.loan)}
        onDeleteLoan={(id) => {
          onDeleteLoan(id);
          onSelectCustomerId(null);
        }}
        onToggleComplete={onToggleComplete}
        onCollectForDate={(dateISO) => onCollectForDate(selectedSummary.loan.id, dateISO)}
        onDeletePayment={onDeletePayment}
      />
    );
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onOpenAddLoan}
        className="w-full min-h-[56px] rounded-2xl bg-[#0D7A4E] hover:bg-[#0A633F] active:scale-[0.99] text-white font-bold text-lg flex items-center justify-center gap-2 shadow-sm"
      >
        <Plus className="w-6 h-6" strokeWidth={2.5} />
        <span>Thêm khách / dây phường mới</span>
      </button>

      {summaries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-300 p-6 text-center space-y-3">
          <div className="text-lg font-bold text-stone-900">Chưa có khách hàng nào</div>
          <p className="text-base text-stone-600">
            Bấm nút xanh phía trên để tạo dây phường đầu tiên (mặc định 100 ngày / 3 tháng 10 ngày).
          </p>
          <button
            type="button"
            onClick={onLoadSampleData}
            className="min-h-[48px] px-4 rounded-xl border border-stone-300 bg-stone-50 font-bold text-stone-800"
          >
            Nạp dữ liệu mẫu để thử
          </button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="w-5 h-5 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên khách, SĐT hoặc ghi chú..."
              className="w-full min-h-[48px] pl-11 pr-11 rounded-xl bg-white border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-base"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-stone-500"
                aria-label="Xóa tìm kiếm"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {(
              [
                { id: 'active', label: `Đang chạy (${counts.active})` },
                { id: 'overdue', label: `Đang trễ (${counts.overdue})` },
                { id: 'completed', label: `Đã xong (${counts.completed})` },
                { id: 'all', label: `Tất cả (${counts.all})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`shrink-0 min-h-[42px] px-3.5 rounded-full border font-bold text-sm transition ${
                  filter === tab.id
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-700 border-stone-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-stone-600 text-base">
              Không tìm thấy khách hàng phù hợp.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((s) => {
                const { loan, daysCovered, totalPaid, remainingAmount, endDate, behindDays } = s;
                const pct =
                  loan.faceAmount > 0
                    ? Math.min(100, Math.round((totalPaid / loan.faceAmount) * 100))
                    : 0;
                const isDone = loan.status === 'completed' || remainingAmount === 0;

                return (
                  <div
                    key={loan.id}
                    className="bg-white rounded-2xl border border-stone-300 p-4 shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCustomerId(loan.id)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-xl font-extrabold text-stone-900 truncate">
                            {loan.customerName}
                          </h3>
                          <div className="text-sm text-stone-600 mt-0.5">
                            Từ {formatDateVN(loan.startDate)} → {formatDateVN(endDate)} ({loan.totalDays} ngày)
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isDone ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                              Hoàn thành
                            </span>
                          ) : behindDays > 0 ? (
                            <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-800 text-xs font-bold">
                              Trễ {behindDays} ngày
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-bold">
                              Đều
                            </span>
                          )}
                          <ChevronRight className="w-5 h-5 text-stone-400" />
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-base">
                        <div>
                          <div className="text-xs text-stone-500">Mỗi ngày</div>
                          <div className="font-bold text-stone-900 tabular-nums">
                            {formatVND(loan.dailyAmount)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-stone-500">Còn phải thu</div>
                          <div className="font-bold text-[#0D7A4E] tabular-nums">
                            {formatVND(remainingAmount)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5">
                        <div className="flex justify-between text-xs font-semibold text-stone-600 mb-1">
                          <span>
                            Đã đóng {daysCovered}/{loan.totalDays} ngày
                          </span>
                          <span className="tabular-nums">{pct}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-stone-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isDone ? 'bg-emerald-600' : 'bg-[#0D7A4E]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </button>

                    <div className="mt-3 pt-2.5 border-t border-stone-200 flex items-center justify-between">
                      {loan.phone ? (
                        <a
                          href={`tel:${loan.phone}`}
                          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0D7A4E] py-1"
                        >
                          <Phone className="w-4 h-4" />
                          <span>Gọi {loan.phone}</span>
                        </a>
                      ) : (
                        <span className="text-xs text-stone-500">Không có SĐT</span>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectCustomerId(loan.id)}
                        className="text-sm font-bold text-stone-800 underline"
                      >
                        Xem chi tiết từng người →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
