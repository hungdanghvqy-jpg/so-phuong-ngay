import { useState } from 'react';
import { Calendar, Check, Clock, Minus, Plus, X } from 'lucide-react';
import type { LoanSummary } from '../lib/loanMath.ts';
import type { PaymentKind } from '../types.ts';
import {
  formatDateVN,
  formatInputMoney,
  formatVND,
  parseMoneyInput,
} from '../lib/format.ts';

interface CollectModalProps {
  summary: LoanSummary;
  selectedDate: string;
  onClose: () => void;
  onSubmitPayment: (input: {
    loanId: string;
    collectedDate: string;
    amount: number;
    kind: PaymentKind;
    note: string;
  }) => void;
  onDeletePayment: (paymentId: string) => void;
}

export function CollectModal({
  summary,
  selectedDate,
  onClose,
  onSubmitPayment,
  onDeletePayment,
}: CollectModalProps) {
  const { loan, remainingAmount, behindDays, behindAmount, totalCatchUpAmount, paymentsOnDate } =
    summary;

  const [daysCount, setDaysCount] = useState<number>(Math.max(1, behindDays || 1));
  const [customAmountStr, setCustomAmountStr] = useState<string>(
    formatInputMoney(Math.min(remainingAmount, loan.dailyAmount))
  );
  const [note, setNote] = useState<string>('');
  const [mode, setMode] = useState<'days' | 'custom' | 'defer'>('days');

  const multiAmount = Math.min(remainingAmount, daysCount * loan.dailyAmount);
  const parsedCustom = parseMoneyInput(customAmountStr);

  const handleConfirm = () => {
    if (mode === 'defer') {
      onSubmitPayment({
        loanId: loan.id,
        collectedDate: selectedDate,
        amount: 0,
        kind: 'deferred',
        note: note.trim() || 'Khất sang ngày sau',
      });
      onClose();
      return;
    }

    const finalAmount = mode === 'days' ? multiAmount : Math.min(remainingAmount, parsedCustom);
    if (finalAmount <= 0) return;

    let kind: PaymentKind = 'normal';
    if (finalAmount > loan.dailyAmount) {
      kind = 'multi';
    } else if (finalAmount < loan.dailyAmount && finalAmount < remainingAmount) {
      kind = 'partial';
    }

    onSubmitPayment({
      loanId: loan.id,
      collectedDate: selectedDate,
      amount: finalAmount,
      kind,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Ghi thu tiền cho ${loan.customerName}`}
    >
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-stone-200 px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-stone-900">{loan.customerName}</h2>
            <p className="text-sm text-stone-600 flex items-center gap-1.5 mt-0.5">
              <Calendar className="w-4 h-4" />
              Ngày thu: <strong className="text-stone-900">{formatDateVN(selectedDate)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-700"
            aria-label="Đóng"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Quick info banner */}
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 grid grid-cols-2 gap-3 text-base">
            <div>
              <div className="text-sm text-stone-600">Mỗi ngày</div>
              <div className="font-bold text-stone-900 tabular-nums">
                {formatVND(loan.dailyAmount)}
              </div>
            </div>
            <div>
              <div className="text-sm text-stone-600">Còn phải thu</div>
              <div className="font-bold text-[#0D7A4E] tabular-nums">
                {formatVND(remainingAmount)}
              </div>
            </div>
            {behindAmount > 0 && (
              <div className="col-span-2 pt-2 border-t border-stone-200 text-red-700 font-semibold text-sm">
                Đang thiếu tới ngày này: {formatVND(behindAmount)} ({behindDays} ngày)
              </div>
            )}
          </div>

          {/* Existing entries on selectedDate */}
          {paymentsOnDate.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm font-bold text-stone-700">
                Đã ghi trong ngày {formatDateVN(selectedDate)}:
              </div>
              {paymentsOnDate.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5"
                >
                  <div>
                    <div className="font-bold text-stone-900 tabular-nums">
                      {p.kind === 'deferred' ? 'Khất nợ' : formatVND(p.amount)}
                    </div>
                    {p.note && <div className="text-sm text-stone-600">{p.note}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePayment(p.id)}
                    className="px-3 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-sm font-semibold hover:bg-red-100"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Mode tabs */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setMode('days')}
              className={`min-h-[48px] rounded-xl font-bold text-[15px] border px-2 transition ${
                mode === 'days'
                  ? 'bg-[#0D7A4E] text-white border-[#0D7A4E]'
                  : 'bg-white text-stone-800 border-stone-300'
              }`}
            >
              Theo số ngày
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`min-h-[48px] rounded-xl font-bold text-[15px] border px-2 transition ${
                mode === 'custom'
                  ? 'bg-[#0D7A4E] text-white border-[#0D7A4E]'
                  : 'bg-white text-stone-800 border-stone-300'
              }`}
            >
              Nhập tiền khác
            </button>
            <button
              type="button"
              onClick={() => setMode('defer')}
              className={`min-h-[48px] rounded-xl font-bold text-[15px] border px-2 transition ${
                mode === 'defer'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-amber-800 border-amber-300'
              }`}
            >
              Khất hôm nay
            </button>
          </div>

          {mode === 'days' && (
            <div className="space-y-3">
              {totalCatchUpAmount > loan.dailyAmount && (
                <button
                  type="button"
                  onClick={() => {
                    onSubmitPayment({
                      loanId: loan.id,
                      collectedDate: selectedDate,
                      amount: totalCatchUpAmount,
                      kind: 'multi',
                      note: `Thu bù đủ ${behindDays} ngày`,
                    });
                    onClose();
                  }}
                  className="w-full min-h-[54px] rounded-xl bg-emerald-50 border-2 border-[#0D7A4E] text-[#0D7A4E] font-bold text-lg px-4 flex items-center justify-between active:scale-[0.99]"
                >
                  <span>Thu bù hết phần thiếu ({behindDays} ngày)</span>
                  <span className="tabular-nums">{formatVND(totalCatchUpAmount)}</span>
                </button>
              )}

              <div className="flex items-center justify-between gap-3 bg-stone-50 border border-stone-200 rounded-xl p-3">
                <button
                  type="button"
                  onClick={() => setDaysCount((d) => Math.max(1, d - 1))}
                  className="w-13 h-13 rounded-xl bg-white border border-stone-300 flex items-center justify-center text-stone-800 active:scale-95"
                  aria-label="Giảm 1 ngày"
                >
                  <Minus className="w-6 h-6" />
                </button>
                <div className="text-center">
                  <div className="text-2xl font-extrabold text-stone-900 tabular-nums">
                    {daysCount} ngày
                  </div>
                  <div className="text-base font-bold text-[#0D7A4E] tabular-nums">
                    {formatVND(multiAmount)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDaysCount((d) => Math.min(loan.totalDays, d + 1))}
                  className="w-13 h-13 rounded-xl bg-white border border-stone-300 flex items-center justify-center text-stone-800 active:scale-95"
                  aria-label="Tăng 1 ngày"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 5, 7, 10, 15, 30].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setDaysCount(n)}
                    className={`min-h-[44px] rounded-lg border font-bold text-sm transition ${
                      daysCount === n
                        ? 'bg-emerald-100 border-[#0D7A4E] text-[#0D7A4E]'
                        : 'bg-white border-stone-300 text-stone-700'
                    }`}
                  >
                    {n} ngày
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'custom' && (
            <div className="space-y-3">
              <label className="block">
                <span className="text-base font-bold text-stone-800">
                  Số tiền thực thu (đồng)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={customAmountStr}
                  onChange={(e) => {
                    const num = parseMoneyInput(e.target.value);
                    setCustomAmountStr(num ? formatInputMoney(num) : '');
                  }}
                  placeholder="Ví dụ: 50.000"
                  className="mt-1.5 w-full min-h-[54px] px-4 rounded-xl border-2 border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-2xl font-bold text-stone-900 tabular-nums"
                />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCustomAmountStr(formatInputMoney(Math.round(loan.dailyAmount / 2)))
                  }
                  className="min-h-[46px] rounded-lg border border-stone-300 bg-stone-50 font-semibold text-sm text-stone-800"
                >
                  Nửa ngày ({formatInputMoney(Math.round(loan.dailyAmount / 2))})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomAmountStr(formatInputMoney(loan.dailyAmount))}
                  className="min-h-[46px] rounded-lg border border-stone-300 bg-stone-50 font-semibold text-sm text-stone-800"
                >
                  1 ngày ({formatInputMoney(loan.dailyAmount)})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomAmountStr(formatInputMoney(remainingAmount))}
                  className="min-h-[46px] rounded-lg border border-stone-300 bg-stone-50 font-semibold text-sm text-stone-800"
                >
                  Tất toán hết
                </button>
              </div>
              {parsedCustom > remainingAmount && (
                <p className="text-sm text-amber-800 font-medium">
                  Số tiền vượt quá phần còn lại — hệ thống sẽ thu tối đa{' '}
                  {formatVND(remainingAmount)}.
                </p>
              )}
            </div>
          )}

          {mode === 'defer' && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-amber-950 text-base">
              <div className="flex items-center gap-2 font-bold">
                <Clock className="w-5 h-5 shrink-0" />
                <span>Ghi nhận khách khất hôm nay (0 đ)</span>
              </div>
              <p className="text-sm text-amber-900 mt-1">
                Số tiền chưa đóng vẫn giữ nguyên trong tổng nợ để khách đóng bù vào ngày sau.
              </p>
            </div>
          )}

          <label className="block">
            <span className="text-sm font-bold text-stone-700">Ghi chú thêm (nếu có)</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === 'defer' ? 'Ví dụ: Hẹn mai đóng bù 2 ngày' : 'Ví dụ: Chuyển khoản / Đóng gộp'
              }
              className="mt-1 w-full min-h-[48px] px-3.5 rounded-xl border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-base"
            />
          </label>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[54px] rounded-xl border border-stone-300 bg-white text-stone-800 font-bold text-base"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={mode === 'custom' && parsedCustom <= 0}
              className={`flex-[1.6] min-h-[54px] rounded-xl font-bold text-lg text-white flex items-center justify-center gap-2 disabled:opacity-50 ${
                mode === 'defer'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-[#0D7A4E] hover:bg-[#0A633F]'
              }`}
            >
              <Check className="w-5 h-5" />
              <span>
                {mode === 'defer'
                  ? 'Lưu khất hôm nay'
                  : mode === 'days'
                    ? `Thu ${formatVND(multiAmount)}`
                    : `Thu ${formatVND(Math.min(remainingAmount, parsedCustom))}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
