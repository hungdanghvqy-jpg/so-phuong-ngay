import { useState } from 'react';
import { Save, X } from 'lucide-react';
import type { Loan } from '../types.ts';
import {
  addDaysISO,
  formatDateVN,
  formatInputMoney,
  formatVND,
  getTodayISO,
  parseMoneyInput,
} from '../lib/format.ts';

interface LoanFormModalProps {
  existingLoan?: Loan;
  onClose: () => void;
  onSave: (data: {
    customerName: string;
    phone: string;
    note: string;
    startDate: string;
    totalDays: number;
    faceAmount: number;
    interestCut: number;
    disbursedAmount: number;
    dailyAmount: number;
  }) => void;
}

export function LoanFormModal({ existingLoan, onClose, onSave }: LoanFormModalProps) {
  const [customerName, setCustomerName] = useState(existingLoan?.customerName ?? '');
  const [phone, setPhone] = useState(existingLoan?.phone ?? '');
  const [note, setNote] = useState(existingLoan?.note ?? '');
  const [startDate, setStartDate] = useState(existingLoan?.startDate ?? getTodayISO());
  const [totalDays, setTotalDays] = useState(existingLoan?.totalDays ?? 100);

  const initialFace = existingLoan?.faceAmount ?? 10_000_000;
  const initialCut = existingLoan?.interestCut ?? 2_000_000;
  const initialDaily = existingLoan?.dailyAmount ?? Math.round(initialFace / (existingLoan?.totalDays ?? 100));

  const [faceStr, setFaceStr] = useState(formatInputMoney(initialFace));
  const [cutStr, setCutStr] = useState(formatInputMoney(initialCut));
  const [disbursedStr, setDisbursedStr] = useState(
    formatInputMoney(existingLoan?.disbursedAmount ?? initialFace - initialCut)
  );
  const [dailyStr, setDailyStr] = useState(formatInputMoney(initialDaily));
  const [dailyTouched, setDailyTouched] = useState(Boolean(existingLoan));
  const [errorMsg, setErrorMsg] = useState('');

  const faceAmount = parseMoneyInput(faceStr);
  const interestCut = parseMoneyInput(cutStr);
  const disbursedAmount = parseMoneyInput(disbursedStr);
  const dailyAmount = parseMoneyInput(dailyStr);
  const safeDays = Math.max(1, totalDays || 100);
  const expectedEndDate = addDaysISO(startDate, safeDays - 1);

  const syncDailyIfAuto = (nextFace: number, nextDays: number) => {
    if (!dailyTouched && nextFace > 0 && nextDays > 0) {
      setDailyStr(formatInputMoney(Math.round(nextFace / nextDays)));
    }
  };

  const handleFaceChange = (nextFace: number) => {
    setFaceStr(nextFace ? formatInputMoney(nextFace) : '');
    const nextDisbursed = Math.max(0, nextFace - interestCut);
    setDisbursedStr(nextDisbursed ? formatInputMoney(nextDisbursed) : '');
    syncDailyIfAuto(nextFace, safeDays);
  };

  const handleCutChange = (nextCut: number) => {
    setCutStr(nextCut ? formatInputMoney(nextCut) : '');
    const nextDisbursed = Math.max(0, faceAmount - nextCut);
    setDisbursedStr(nextDisbursed ? formatInputMoney(nextDisbursed) : '');
  };

  const handleDisbursedChange = (nextDisbursed: number) => {
    setDisbursedStr(nextDisbursed ? formatInputMoney(nextDisbursed) : '');
    const nextCut = Math.max(0, faceAmount - nextDisbursed);
    setCutStr(nextCut ? formatInputMoney(nextCut) : '');
  };

  const handleDaysChange = (nextDays: number) => {
    const clean = Math.max(1, Math.min(365, nextDays || 1));
    setTotalDays(clean);
    syncDailyIfAuto(faceAmount, clean);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setErrorMsg('Vui lòng nhập tên người vay.');
      return;
    }
    if (faceAmount <= 0) {
      setErrorMsg('Vui lòng nhập tổng tiền phải thu (mệnh giá).');
      return;
    }
    if (dailyAmount <= 0) {
      setErrorMsg('Vui lòng nhập số tiền thu mỗi ngày.');
      return;
    }

    onSave({
      customerName: customerName.trim(),
      phone: phone.trim(),
      note: note.trim(),
      startDate,
      totalDays: safeDays,
      faceAmount,
      interestCut,
      disbursedAmount,
      dailyAmount,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={existingLoan ? 'Sửa dây phường' : 'Thêm dây phường mới'}
    >
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[94vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-stone-200 px-5 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-stone-900">
            {existingLoan ? 'Sửa dây phường' : 'Thêm dây phường mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-700"
            aria-label="Đóng"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 font-semibold text-base">
              {errorMsg}
            </div>
          )}

          <label className="block">
            <span className="text-base font-bold text-stone-800">Tên người vay *</span>
            <input
              type="text"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                setErrorMsg('');
              }}
              placeholder="Ví dụ: Cô Lan bán rau"
              className="mt-1.5 w-full min-h-[52px] px-4 rounded-xl border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-lg font-semibold"
              autoFocus
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-bold text-stone-700">Số điện thoại</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912..."
                className="mt-1 w-full min-h-[48px] px-3.5 rounded-xl border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-base"
              />
            </label>
            <label className="block">
              <span className="text-sm font-bold text-stone-700">Ghi chú / Địa chỉ</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Chợ sáng, xóm..."
                className="mt-1 w-full min-h-[48px] px-3.5 rounded-xl border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-base"
              />
            </label>
          </div>

          {/* Preset face amount */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-stone-800">
                Tổng phải thu / Mệnh giá (đ) *
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={faceStr}
              onChange={(e) => handleFaceChange(parseMoneyInput(e.target.value))}
              placeholder="10.000.000"
              className="mt-1.5 w-full min-h-[52px] px-4 rounded-xl border-2 border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-xl font-bold tabular-nums"
            />
            <div className="grid grid-cols-5 gap-1.5 mt-2">
              {[5_000_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleFaceChange(preset)}
                  className={`min-h-[40px] rounded-lg border text-sm font-bold ${
                    faceAmount === preset
                      ? 'bg-emerald-100 border-[#0D7A4E] text-[#0D7A4E]'
                      : 'bg-stone-50 border-stone-300 text-stone-700'
                  }`}
                >
                  {preset / 1_000_000}tr
                </button>
              ))}
            </div>
          </div>

          {/* Cut interest vs disbursed */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-bold text-stone-700">Cắt lãi đầu kỳ (đ)</span>
              <input
                type="text"
                inputMode="numeric"
                value={cutStr}
                onChange={(e) => handleCutChange(parseMoneyInput(e.target.value))}
                placeholder="2.000.000"
                className="mt-1 w-full min-h-[50px] px-3.5 rounded-xl border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-lg font-bold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-sm font-bold text-stone-700">Thực giao khách (đ)</span>
              <input
                type="text"
                inputMode="numeric"
                value={disbursedStr}
                onChange={(e) => handleDisbursedChange(parseMoneyInput(e.target.value))}
                placeholder="8.000.000"
                className="mt-1 w-full min-h-[50px] px-3.5 rounded-xl border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-lg font-bold tabular-nums text-[#0D7A4E]"
              />
            </label>
          </div>

          {/* Start date & days */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-bold text-stone-700">Ngày bắt đầu</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full min-h-[50px] px-3 rounded-xl border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-base font-semibold"
              />
            </label>
            <label className="block">
              <span className="text-sm font-bold text-stone-700">Số ngày 1 đợt</span>
              <input
                type="number"
                min={1}
                max={365}
                value={totalDays}
                onChange={(e) => handleDaysChange(Number(e.target.value))}
                className="mt-1 w-full min-h-[50px] px-3.5 rounded-xl border border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-lg font-bold tabular-nums"
              />
            </label>
          </div>

          {/* Daily amount */}
          <label className="block">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-stone-800">Tiền thu mỗi ngày (đ) *</span>
              {dailyTouched && (
                <button
                  type="button"
                  onClick={() => {
                    setDailyTouched(false);
                    setDailyStr(formatInputMoney(Math.round(faceAmount / safeDays)));
                  }}
                  className="text-sm font-semibold text-[#0D7A4E] underline"
                >
                  Tính tự động
                </button>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={dailyStr}
              onChange={(e) => {
                setDailyTouched(true);
                const v = parseMoneyInput(e.target.value);
                setDailyStr(v ? formatInputMoney(v) : '');
              }}
              className="mt-1 w-full min-h-[52px] px-4 rounded-xl border-2 border-stone-300 focus:border-[#0D7A4E] focus:outline-none text-xl font-bold tabular-nums text-[#0D7A4E]"
            />
          </label>

          {/* Live summary preview */}
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-950 space-y-1">
            <div>
              • Giao khách cầm về: <strong className="tabular-nums">{formatVND(disbursedAmount)}</strong>{' '}
              (cắt lãi <strong className="tabular-nums">{formatVND(interestCut)}</strong>)
            </div>
            <div>
              • Thu đều <strong className="tabular-nums">{formatVND(dailyAmount)}/ngày</strong> ×{' '}
              <strong>{safeDays} ngày</strong>
            </div>
            <div>
              • Dự kiến kết thúc: <strong>{formatDateVN(expectedEndDate)}</strong>
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[54px] rounded-xl border border-stone-300 bg-white text-stone-800 font-bold text-base"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-[1.6] min-h-[54px] rounded-xl bg-[#0D7A4E] hover:bg-[#0A633F] text-white font-bold text-lg flex items-center justify-center gap-2"
            >
              <Save className="w-5 h-5" />
              <span>{existingLoan ? 'Lưu thay đổi' : 'Lưu dây phường'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
