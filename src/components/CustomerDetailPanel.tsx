import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Phone,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { LoanSummary } from '../lib/loanMath.ts';
import { buildDaySlots } from '../lib/loanMath.ts';
import { formatDateVN, formatVND, getTodayISO } from '../lib/format.ts';

interface CustomerDetailPanelProps {
  summary: LoanSummary;
  onBack: () => void;
  onEditLoan: () => void;
  onDeleteLoan: (loanId: string) => void;
  onToggleComplete: (loanId: string, nextStatus: 'active' | 'completed') => void;
  onCollectForDate: (dateISO: string) => void;
  onDeletePayment: (paymentId: string) => void;
}

const KIND_LABELS = {
  normal: 'Thu 1 ngày',
  multi: 'Đóng gộp / bù',
  partial: 'Đóng 1 phần',
  deferred: 'Khất nợ',
} as const;

export function CustomerDetailPanel({
  summary,
  onBack,
  onEditLoan,
  onDeleteLoan,
  onToggleComplete,
  onCollectForDate,
  onDeletePayment,
}: CustomerDetailPanelProps) {
  const { loan, endDate, totalPaid, remainingAmount, daysCovered, loanPayments } = summary;
  const todayISO = getTodayISO();
  const [confirmDeleteLoan, setConfirmDeleteLoan] = useState(false);
  const [selectedSlotDay, setSelectedSlotDay] = useState<number | null>(null);

  const slots = useMemo(
    () => buildDaySlots(loan, loanPayments, todayISO),
    [loan, loanPayments, todayISO]
  );

  const selectedSlot =
    selectedSlotDay !== null
      ? slots.find((s) => s.dayNumber === selectedSlotDay) ?? null
      : null;

  const isCompleted = loan.status === 'completed' || remainingAmount === 0;

  return (
    <div className="space-y-4">
      {/* Back + Title Header */}
      <div className="bg-white rounded-2xl border border-stone-300 p-4 space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-base font-bold text-[#0D7A4E] hover:underline"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Danh sách khách hàng</span>
        </button>

        <div>
          <h2 className="text-2xl font-extrabold text-stone-900">{loan.customerName}</h2>
          <p className="text-sm text-stone-600 mt-0.5">
            Đợt {loan.totalDays} ngày: {formatDateVN(loan.startDate)} → {formatDateVN(endDate)}
          </p>
          {loan.note && <p className="text-base text-stone-700 mt-1">{loan.note}</p>}
        </div>

        {/* Quick action bar */}
        <div className="flex flex-wrap gap-2 pt-1">
          {loan.phone && (
            <a
              href={`tel:${loan.phone}`}
              className="min-h-[46px] px-4 rounded-xl bg-emerald-50 border border-emerald-300 font-bold text-[#0D7A4E] inline-flex items-center gap-2"
            >
              <Phone className="w-4 h-4" />
              <span>Gọi {loan.phone}</span>
            </a>
          )}
          <button
            type="button"
            onClick={onEditLoan}
            className="min-h-[46px] px-4 rounded-xl bg-white border border-stone-300 font-bold text-stone-800 inline-flex items-center gap-1.5"
          >
            <Edit3 className="w-4 h-4" />
            <span>Sửa thông tin</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onToggleComplete(loan.id, loan.status === 'completed' ? 'active' : 'completed')
            }
            className="min-h-[46px] px-4 rounded-xl bg-white border border-stone-300 font-bold text-stone-800 inline-flex items-center gap-1.5"
          >
            {loan.status === 'completed' ? (
              <>
                <RotateCcw className="w-4 h-4" />
                <span>Mở lại dây</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#0D7A4E]" />
                <span>Đánh dấu xong</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4 Big Metric Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-xl border border-stone-300 p-3.5">
          <div className="text-xs sm:text-sm text-stone-500">Thực giao / Cắt lãi</div>
          <div className="text-lg font-extrabold text-stone-900 tabular-nums mt-0.5">
            {formatVND(loan.disbursedAmount)}
          </div>
          <div className="text-xs font-semibold text-amber-800 tabular-nums">
            Lãi cắt: {formatVND(loan.interestCut)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-300 p-3.5">
          <div className="text-xs sm:text-sm text-stone-500">Tổng phải thu (Mệnh giá)</div>
          <div className="text-lg font-extrabold text-stone-900 tabular-nums mt-0.5">
            {formatVND(loan.faceAmount)}
          </div>
          <div className="text-xs font-semibold text-stone-600 tabular-nums">
            Mỗi ngày: {formatVND(loan.dailyAmount)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-300 p-3.5">
          <div className="text-xs sm:text-sm text-stone-500">Đã thu được</div>
          <div className="text-lg font-extrabold text-[#0D7A4E] tabular-nums mt-0.5">
            {formatVND(totalPaid)}
          </div>
          <div className="text-xs font-semibold text-stone-600">
            Đạt {daysCovered}/{loan.totalDays} ngày
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-300 p-3.5">
          <div className="text-xs sm:text-sm text-stone-500">Còn phải thu</div>
          <div
            className={`text-lg font-extrabold tabular-nums mt-0.5 ${
              remainingAmount === 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatVND(remainingAmount)}
          </div>
          <div className="text-xs font-semibold text-stone-600">
            {remainingAmount === 0
              ? 'Đã hoàn tất 100%'
              : `Còn ~${Math.max(0, loan.totalDays - daysCovered)} ngày`}
          </div>
        </div>
      </div>

      {!isCompleted && (
        <button
          type="button"
          onClick={() => onCollectForDate(todayISO)}
          className="w-full min-h-[54px] rounded-xl bg-[#0D7A4E] hover:bg-[#0A633F] text-white font-bold text-lg flex items-center justify-center gap-2 shadow-xs"
        >
          <Plus className="w-5 h-5" />
          <span>Ghi thu tiền / Đóng bù / Khất</span>
        </button>
      )}

      {/* 100-day Visual Grid */}
      <section className="bg-white rounded-2xl border border-stone-300 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-stone-900">
            Bảng chi tiết {loan.totalDays} ngày
          </h3>
          <span className="text-xs text-stone-600">Bấm ô ngày để xem / thu tiền</span>
        </div>

        <div className="flex flex-wrap gap-3 text-xs font-semibold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-emerald-600 inline-block" /> Đã đóng
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-amber-400 inline-block" /> Thiếu / Khất
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-red-100 border border-red-400 inline-block" />{' '}
            Chưa đóng (trễ)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-stone-100 border border-stone-300 inline-block" />{' '}
            Chưa tới
          </span>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {slots.map((slot) => {
            const isSelected = selectedSlotDay === slot.dayNumber;
            let cellStyle = 'bg-stone-100 text-stone-600 border-stone-300';
            if (slot.state === 'paid') {
              cellStyle = 'bg-emerald-600 text-white border-emerald-700';
            } else if (slot.state === 'partial' || slot.state === 'deferred') {
              cellStyle = 'bg-amber-100 text-amber-950 border-amber-400';
            } else if (slot.state === 'overdue') {
              cellStyle = 'bg-red-50 text-red-800 border-red-400';
            }

            const shortDate = formatDateVN(slot.date).slice(0, 5);

            return (
              <button
                key={slot.dayNumber}
                type="button"
                onClick={() => setSelectedSlotDay(isSelected ? null : slot.dayNumber)}
                className={`min-h-[44px] rounded-lg border flex flex-col items-center justify-center leading-tight p-1 transition ${cellStyle} ${
                  isSelected ? 'ring-2 ring-stone-900 scale-[1.03]' : ''
                }`}
              >
                <span className="text-xs font-extrabold tabular-nums">{slot.dayNumber}</span>
                <span className="text-[10px] opacity-85 tabular-nums">{shortDate}</span>
              </button>
            );
          })}
        </div>

        {selectedSlot && (
          <div className="rounded-xl bg-stone-50 border border-stone-300 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-stone-900">
                Ngày thứ {selectedSlot.dayNumber} ({formatDateVN(selectedSlot.date)})
              </div>
              <div className="text-sm text-stone-700">
                {selectedSlot.state === 'paid' &&
                  `Đã đóng đủ ${formatVND(selectedSlot.paidAmount)}`}
                {selectedSlot.state === 'partial' &&
                  `Mới đóng ${formatVND(selectedSlot.paidAmount)} / ${formatVND(selectedSlot.targetAmount)}`}
                {selectedSlot.state === 'deferred' &&
                  `Đã khất ngày này${selectedSlot.deferNote ? `: ${selectedSlot.deferNote}` : ''}`}
                {selectedSlot.state === 'overdue' &&
                  `Chưa đóng (${formatVND(selectedSlot.targetAmount)})`}
                {selectedSlot.state === 'upcoming' &&
                  `Chưa tới hạn (${formatVND(selectedSlot.targetAmount)})`}
              </div>
            </div>
            {selectedSlot.state !== 'paid' && !isCompleted && (
              <button
                type="button"
                onClick={() => onCollectForDate(selectedSlot.date)}
                className="shrink-0 min-h-[44px] px-3.5 rounded-xl bg-[#0D7A4E] text-white font-bold text-sm"
              >
                Thu ngày này
              </button>
            )}
          </div>
        )}
      </section>

      {/* Chronological Payment History */}
      <section className="bg-white rounded-2xl border border-stone-300 p-4 space-y-3">
        <h3 className="text-lg font-extrabold text-stone-900">
          Lịch sử các lần thu ({loanPayments.length})
        </h3>
        {loanPayments.length === 0 ? (
          <p className="text-stone-600 text-base">Chưa có lần thu tiền nào.</p>
        ) : (
          <div className="divide-y divide-stone-200">
            {loanPayments.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-stone-900 text-base tabular-nums">
                      {p.kind === 'deferred' ? 'Khất nợ' : formatVND(p.amount)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold">
                      {KIND_LABELS[p.kind]}
                    </span>
                  </div>
                  <div className="text-sm text-stone-600 mt-0.5">
                    Ngày {formatDateVN(p.collectedDate)}
                    {p.note ? ` · ${p.note}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeletePayment(p.id)}
                  className="shrink-0 min-h-[40px] px-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm font-bold"
                >
                  Xóa
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Delete Loan Zone */}
      <div className="pt-1 pb-4">
        {!confirmDeleteLoan ? (
          <button
            type="button"
            onClick={() => setConfirmDeleteLoan(true)}
            className="w-full min-h-[48px] rounded-xl border border-red-200 bg-white text-red-700 font-bold text-base flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>Xóa dây phường này</span>
          </button>
        ) : (
          <div className="rounded-xl bg-red-50 border border-red-300 p-4 space-y-3">
            <div className="font-bold text-red-900 text-base">
              Bạn chắc chắn muốn xóa dây của "{loan.customerName}"?
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteLoan(false)}
                className="flex-1 min-h-[46px] rounded-xl bg-white border border-stone-300 font-bold text-stone-800"
              >
                Không, giữ lại
              </button>
              <button
                type="button"
                onClick={() => onDeleteLoan(loan.id)}
                className="flex-1 min-h-[46px] rounded-xl bg-red-700 text-white font-bold"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
