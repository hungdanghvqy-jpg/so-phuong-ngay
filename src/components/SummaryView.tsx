import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  RefreshCw,
  Server,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { LoanSummary } from '../lib/loanMath.ts';
import type { Payment } from '../types.ts';
import { formatDateVN, formatVND } from '../lib/format.ts';

interface SummaryViewProps {
  summaries: LoanSummary[];
  payments: Payment[];
  serverUrl: string;
  lastSyncedAt: number | null;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onSaveServerUrl: (url: string) => void;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => Promise<void>;
}

export function SummaryView({
  summaries,
  payments,
  serverUrl,
  lastSyncedAt,
  canInstallPwa,
  onInstallPwa,
  onSaveServerUrl,
  onSyncNow,
  onExportBackup,
  onImportBackupFile,
}: SummaryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState(serverUrl);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const overview = useMemo(() => {
    let activeCount = 0;
    let totalDisbursedActive = 0;
    let totalFaceActive = 0;
    let totalCollectedActive = 0;
    let totalRemainingActive = 0;
    let totalInterestAll = 0;

    for (const s of summaries) {
      totalInterestAll += s.loan.interestCut;
      const isDone = s.loan.status === 'completed' || s.remainingAmount === 0;
      if (!isDone) {
        activeCount += 1;
        totalDisbursedActive += s.loan.disbursedAmount;
        totalFaceActive += s.loan.faceAmount;
        totalCollectedActive += s.totalPaid;
        totalRemainingActive += s.remainingAmount;
      }
    }

    return {
      activeCount,
      totalDisbursedActive,
      totalFaceActive,
      totalCollectedActive,
      totalRemainingActive,
      totalInterestAll,
    };
  }, [summaries]);

  const dailyHistory = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const p of payments) {
      if (p.deletedAt !== null || p.amount <= 0) continue;
      const cur = map.get(p.collectedDate) ?? { total: 0, count: 0 };
      cur.total += p.amount;
      cur.count += 1;
      map.set(p.collectedDate, cur);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 14);
  }, [payments]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await onImportBackupFile(file);
      setBackupMessage({
        type: 'ok',
        text: 'Đã khôi phục và gộp dữ liệu từ file sao lưu thành công!',
      });
    } catch (err) {
      setBackupMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không đọc được file sao lưu.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Main Overview */}
      <section className="bg-white rounded-2xl border border-stone-300 p-4 space-y-3">
        <h2 className="text-xl font-extrabold text-stone-900">
          Tổng kết sổ đang chạy ({overview.activeCount} dây)
        </h2>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5">
            <div className="text-xs sm:text-sm text-stone-600">Tiền gốc thực giao</div>
            <div className="text-lg font-extrabold text-stone-900 tabular-nums mt-0.5">
              {formatVND(overview.totalDisbursedActive)}
            </div>
          </div>
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5">
            <div className="text-xs sm:text-sm text-stone-600">Tổng phải thu</div>
            <div className="text-lg font-extrabold text-stone-900 tabular-nums mt-0.5">
              {formatVND(overview.totalFaceActive)}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
            <div className="text-xs sm:text-sm text-emerald-800">Đã thu về</div>
            <div className="text-lg font-extrabold text-[#0D7A4E] tabular-nums mt-0.5">
              {formatVND(overview.totalCollectedActive)}
            </div>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5">
            <div className="text-xs sm:text-sm text-amber-900">Còn thu ngoài dân</div>
            <div className="text-lg font-extrabold text-amber-900 tabular-nums mt-0.5">
              {formatVND(overview.totalRemainingActive)}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-stone-100 px-3.5 py-2.5 flex items-center justify-between text-base">
          <span className="text-stone-700 font-medium">Tổng lãi cắt đầu (tất cả dây):</span>
          <strong className="text-stone-900 tabular-nums">
            {formatVND(overview.totalInterestAll)}
          </strong>
        </div>
      </section>

      {/* Daily collection log */}
      <section className="bg-white rounded-2xl border border-stone-300 p-4 space-y-3">
        <h2 className="text-lg font-extrabold text-stone-900">Tiền thu các ngày gần đây</h2>
        {dailyHistory.length === 0 ? (
          <p className="text-stone-600 text-base">Chưa có dữ liệu thu tiền nào.</p>
        ) : (
          <div className="divide-y divide-stone-200">
            {dailyHistory.map(([date, info]) => (
              <div key={date} className="py-2.5 flex items-center justify-between text-base">
                <div>
                  <span className="font-bold text-stone-900">{formatDateVN(date)}</span>
                  <span className="text-sm text-stone-600 ml-2">({info.count} lượt thu)</span>
                </div>
                <strong className="text-[#0D7A4E] tabular-nums">{formatVND(info.total)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Backup / Restore for Zalo */}
      <section className="bg-white rounded-2xl border border-stone-300 p-4 space-y-3">
        <h2 className="text-lg font-extrabold text-stone-900">
          Sao lưu & Khôi phục sổ (gửi Zalo dự phòng)
        </h2>
        <p className="text-sm text-stone-600">
          Thỉnh thoảng bấm tải file sao lưu gửi vào "Cloud của tôi" trên Zalo để không bao giờ sợ mất sổ.
        </p>

        {backupMessage && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
              backupMessage.type === 'ok'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}
          >
            {backupMessage.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[52px] px-4 rounded-xl bg-[#0D7A4E] text-white font-bold text-base flex items-center justify-center gap-2"
          >
            <Download className="w-5 h-5" />
            <span>Tải file sao lưu (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[52px] px-4 rounded-xl border-2 border-stone-300 bg-white text-stone-900 font-bold text-base flex items-center justify-center gap-2"
          >
            <Upload className="w-5 h-5" />
            <span>Khôi phục từ file</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </section>

      {/* Server Sync Settings */}
      <section className="bg-white rounded-2xl border border-stone-300 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-5 h-5 text-[#0D7A4E]" />
          <h2 className="text-lg font-extrabold text-stone-900">Đồng bộ nhiều máy (SQLite)</h2>
        </div>

        <p className="text-sm text-stone-600">
          Dữ liệu tự động lưu trên máy trước (dùng được khi mất mạng) và đồng bộ lên máy chủ khi có mạng.
        </p>

        <div className="flex gap-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="Để trống = dùng máy chủ hiện tại"
            className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-stone-300 text-sm"
          />
          <button
            type="button"
            onClick={() => onSaveServerUrl(urlDraft)}
            className="min-h-[46px] px-4 rounded-xl bg-stone-900 text-white font-bold text-sm shrink-0"
          >
            Lưu địa chỉ
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="text-xs text-stone-600">
            {lastSyncedAt
              ? `Đồng bộ gần nhất: ${new Date(lastSyncedAt).toLocaleString('vi-VN')}`
              : 'Chưa đồng bộ lần nào với máy chủ'}
          </div>
          <button
            type="button"
            onClick={onSyncNow}
            className="min-h-[44px] px-4 rounded-xl border border-emerald-300 bg-emerald-50 text-[#0D7A4E] font-bold text-sm inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Đồng bộ ngay</span>
          </button>
        </div>
      </section>

      {/* Install PWA helper */}
      <section className="bg-white rounded-2xl border border-stone-300 p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-[#0D7A4E]" />
          <h2 className="text-lg font-extrabold text-stone-900">Cài ra màn hình điện thoại</h2>
        </div>
        {canInstallPwa ? (
          <button
            type="button"
            onClick={onInstallPwa}
            className="w-full min-h-[50px] rounded-xl bg-stone-900 text-white font-bold text-base inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>Cài ứng dụng "Sổ Phường" vào màn hình chính</span>
          </button>
        ) : (
          <p className="text-sm text-stone-700">
            Trên Chrome điện thoại: bấm nút <strong>3 chấm (⋮)</strong> góc trên phải → chọn{' '}
            <strong>"Thêm vào màn hình chính"</strong> (hoặc "Cài đặt ứng dụng") để mở nhanh như app riêng.
          </p>
        )}
      </section>
    </div>
  );
}
