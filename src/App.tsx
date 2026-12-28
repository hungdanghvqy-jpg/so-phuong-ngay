import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import type { Loan, Payment, PaymentKind, SyncPayload } from './types.ts';
import type { LoanSummary } from './lib/loanMath.ts';
import { computeLoanSummary } from './lib/loanMath.ts';
import { formatDateVN, formatVND, getTodayISO } from './lib/format.ts';
import {
  buildBackupJSON,
  loadLocalState,
  loadSettings,
  mergeCollections,
  parseBackupJSON,
  saveLocalState,
  saveSettings,
  syncWithServer,
} from './lib/storage.ts';
import type { BeforeInstallPromptEvent, PwaUpdateController } from './lib/pwa.ts';
import { registerPwaLifecycle } from './lib/pwa.ts';
import { createSampleData } from './data/seed.ts';
import { SyncBadge, type SyncState } from './components/SyncBadge.tsx';
import { BottomNav, type AppTab } from './components/BottomNav.tsx';
import { MasterLedgerView } from './components/MasterLedgerView.tsx';
import { CustomersView } from './components/CustomersView.tsx';
import { SummaryView } from './components/SummaryView.tsx';
import { CollectModal } from './components/CollectModal.tsx';
import { LoanFormModal } from './components/LoanFormModal.tsx';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface ToastState {
  id: number;
  message: string;
  undoPaymentId?: string;
  onEditClick?: () => void;
}

export function App() {
  const [data, setData] = useState<SyncPayload>(() => loadLocalState());
  const [settings, setSettings] = useState(() => loadSettings());
  const [activeTab, setActiveTab] = useState<AppTab>('ledger');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncState, setSyncState] = useState<SyncState>('idle');

  // Modals
  const [collectTarget, setCollectTarget] = useState<{
    loanId: string;
    date: string;
  } | null>(null);
  const [loanFormTarget, setLoanFormTarget] = useState<'new' | Loan | null>(null);

  // Toast & PWA states
  const [toast, setToast] = useState<ToastState | null>(null);
  const [waitingUpdate, setWaitingUpdate] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const pwaRef = useRef<PwaUpdateController | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const isBusyRef = useRef(false);
  isBusyRef.current = Boolean(collectTarget || loanFormTarget);

  const todayISO = getTodayISO();

  const showToast = useCallback(
    (message: string, undoPaymentId?: string, onEditClick?: () => void) => {
      const id = Date.now();
      setToast({ id, message, undoPaymentId, onEditClick });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 5000);
    },
    []
  );

  const performSync = useCallback(async (payload?: SyncPayload, customUrl?: string) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncState('offline');
      return;
    }
    setSyncState('syncing');
    const targetData = payload ?? dataRef.current;
    const targetUrl = customUrl ?? settingsRef.current.serverUrl;
    const result = await syncWithServer(targetData, targetUrl);
    if (result.ok) {
      const merged: SyncPayload = {
        loans: result.data.loans,
        payments: result.data.payments,
      };
      setData(merged);
      saveLocalState(merged);
      setSettings((prev) => {
        const next = { ...prev, lastSyncedAt: result.data.serverTime };
        saveSettings(next);
        return next;
      });
      setSyncState('synced');
    } else {
      setSyncState('error');
    }
  }, []);

  const updateData = useCallback(
    (updater: (prev: SyncPayload) => SyncPayload) => {
      setData((prev) => {
        const next = updater(prev);
        saveLocalState(next);
        return next;
      });
    },
    []
  );

  useEffect(() => {
    performSync();

    const handleOnline = () => {
      setIsOnline(true);
      performSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncState('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    pwaRef.current = registerPwaLifecycle({
      onWaitingUpdate: () => setWaitingUpdate(true),
      isBusyOrDirty: () => isBusyRef.current,
    });

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [performSync]);

  // Debounced sync on data mutation
  const firstRenderRef = useRef(true);
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      performSync(data);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [data, performSync]);

  const activeLoans = useMemo(
    () => data.loans.filter((l) => l.deletedAt === null),
    [data.loans]
  );

  const summaries = useMemo(
    () => activeLoans.map((loan) => computeLoanSummary(loan, data.payments, todayISO)),
    [activeLoans, data.payments, todayISO]
  );

  const pendingTodayCount = useMemo(
    () =>
      summaries.filter(
        (s) =>
          s.loan.status === 'active' &&
          s.remainingAmount > 0 &&
          s.loan.startDate <= todayISO &&
          (s.dayStatus === 'due_today' ||
            s.dayStatus === 'overdue' ||
            s.dayStatus === 'deferred_today')
      ).length,
    [summaries, todayISO]
  );

  const addPayment = useCallback(
    (input: {
      loanId: string;
      collectedDate: string;
      amount: number;
      kind: PaymentKind;
      note: string;
    }): Payment => {
      const now = Date.now();
      const payment: Payment = {
        id: createId(),
        loanId: input.loanId,
        collectedDate: input.collectedDate,
        amount: input.amount,
        kind: input.kind,
        note: input.note,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      updateData((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
      }));
      return payment;
    },
    [updateData]
  );

  const deletePayment = useCallback(
    (paymentId: string) => {
      const now = Date.now();
      updateData((prev) => ({
        ...prev,
        payments: prev.payments.map((p) =>
          p.id === paymentId ? { ...p, deletedAt: now, updatedAt: now } : p
        ),
      }));
      showToast('Đã hủy bản ghi thu tiền');
    },
    [updateData, showToast]
  );

  const handleQuickTickDate = (summary: LoanSummary, dateISO: string) => {
    const amount = Math.min(summary.remainingAmount, summary.loan.dailyAmount);
    if (amount <= 0) return;
    const created = addPayment({
      loanId: summary.loan.id,
      collectedDate: dateISO,
      amount,
      kind: 'normal',
      note: '',
    });
    showToast(
      `Đã tích ${formatVND(amount)} · ${summary.loan.customerName} (${formatDateVN(dateISO).slice(0, 5)})`,
      created.id,
      () => setCollectTarget({ loanId: summary.loan.id, date: dateISO })
    );
  };

  const handleSaveLoan = (form: {
    customerName: string;
    phone: string;
    note: string;
    startDate: string;
    totalDays: number;
    faceAmount: number;
    interestCut: number;
    disbursedAmount: number;
    dailyAmount: number;
  }) => {
    const now = Date.now();
    if (loanFormTarget && loanFormTarget !== 'new') {
      const targetId = loanFormTarget.id;
      updateData((prev) => ({
        ...prev,
        loans: prev.loans.map((l) =>
          l.id === targetId ? { ...l, ...form, updatedAt: now } : l
        ),
      }));
      showToast(`Đã cập nhật dây "${form.customerName}"`);
    } else {
      const newLoan: Loan = {
        id: createId(),
        ...form,
        status: 'active',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      updateData((prev) => ({
        ...prev,
        loans: [newLoan, ...prev.loans],
      }));
      showToast(`Đã thêm dây mới: ${form.customerName}`);
    }
    setLoanFormTarget(null);
  };

  const handleDeleteLoan = (loanId: string) => {
    const now = Date.now();
    updateData((prev) => ({
      loans: prev.loans.map((l) =>
        l.id === loanId ? { ...l, deletedAt: now, updatedAt: now } : l
      ),
      payments: prev.payments.map((p) =>
        p.loanId === loanId && p.deletedAt === null
          ? { ...p, deletedAt: now, updatedAt: now }
          : p
      ),
    }));
    showToast('Đã xóa dây phường');
  };

  const handleToggleComplete = (loanId: string, nextStatus: 'active' | 'completed') => {
    const now = Date.now();
    updateData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId ? { ...l, status: nextStatus, updatedAt: now } : l
      ),
    }));
    showToast(nextStatus === 'completed' ? 'Đã đánh dấu hoàn thành dây' : 'Đã mở lại dây phường');
  };

  const handleLoadSampleData = () => {
    const sample = createSampleData();
    updateData((prev) => mergeCollections(prev, sample));
    showToast('Đã nạp 4 dây phường mẫu để dùng thử');
  };

  const handleExportBackup = () => {
    const content = buildBackupJSON(data);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `so-phuong-ngay-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Đã tải file sao lưu (.json)');
  };

  const handleImportBackupFile = async (file: File) => {
    const text = await file.text();
    const imported = parseBackupJSON(text);
    updateData((prev) => mergeCollections(prev, imported));
  };

  const handleSaveServerUrl = (url: string) => {
    const cleaned = url.trim().replace(/\/+$/, '');
    setSettings((prev) => {
      const next = { ...prev, serverUrl: cleaned };
      saveSettings(next);
      return next;
    });
    performSync(dataRef.current, cleaned);
    showToast('Đã lưu địa chỉ máy chủ đồng bộ');
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleSelectCustomerFromLedger = (loanId: string) => {
    setSelectedCustomerId(loanId);
    setActiveTab('customers');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const collectLoan = collectTarget
    ? activeLoans.find((l) => l.id === collectTarget.loanId) ?? null
    : null;
  const collectModalSummary =
    collectTarget && collectLoan
      ? computeLoanSummary(collectLoan, data.payments, collectTarget.date)
      : null;

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1A1916] pb-24">
      {/* Top Header */}
      <header className="bg-white border-b border-stone-300">
        <div className="max-w-4xl mx-auto px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold text-stone-900 leading-tight truncate">
              Sổ Phường Ngày
            </h1>
            <p className="text-xs text-stone-600 font-medium truncate">
              Sổ tổng tích ngày · Đợt 3 tháng 10 ngày
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <SyncBadge
              state={syncState}
              isOnline={isOnline}
              onSyncClick={() => {
                performSync();
                showToast('Đang kiểm tra đồng bộ...');
              }}
            />
            <button
              type="button"
              onClick={() => setLoanFormTarget('new')}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#0D7A4E] text-white flex items-center justify-center shadow-xs active:scale-95"
              aria-label="Thêm dây phường mới"
              title="Thêm dây mới"
            >
              <Plus className="w-6 h-6" strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* PWA update banner */}
        {waitingUpdate && (
          <div className="bg-emerald-900 text-white px-4 py-2.5">
            <div className="max-w-4xl mx-auto flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold flex items-center gap-1.5">
                <Download className="w-4 h-4 shrink-0" />
                Có phiên bản mới của Sổ Phường
              </span>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setWaitingUpdate(false)}
                  className="px-3 py-1 rounded-lg bg-white/15 font-semibold"
                >
                  Để sau
                </button>
                <button
                  type="button"
                  onClick={() => pwaRef.current?.applyUpdate()}
                  className="px-3 py-1 rounded-lg bg-amber-300 text-stone-950 font-bold"
                >
                  Cập nhật
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-3.5">
        {activeTab === 'ledger' && (
          <MasterLedgerView
            summaries={summaries}
            payments={data.payments}
            onQuickTickDate={handleQuickTickDate}
            onOpenCollectModal={(s, dateISO) =>
              setCollectTarget({ loanId: s.loan.id, date: dateISO })
            }
            onSelectCustomer={handleSelectCustomerFromLedger}
            onOpenAddLoan={() => setLoanFormTarget('new')}
            onLoadSampleData={handleLoadSampleData}
          />
        )}

        {activeTab === 'customers' && (
          <CustomersView
            summaries={summaries}
            selectedCustomerId={selectedCustomerId}
            onSelectCustomerId={setSelectedCustomerId}
            onOpenAddLoan={() => setLoanFormTarget('new')}
            onEditLoan={(loan) => setLoanFormTarget(loan)}
            onDeleteLoan={handleDeleteLoan}
            onToggleComplete={handleToggleComplete}
            onCollectForDate={(loanId, dateISO) => setCollectTarget({ loanId, date: dateISO })}
            onDeletePayment={deletePayment}
            onLoadSampleData={handleLoadSampleData}
          />
        )}

        {activeTab === 'summary' && (
          <SummaryView
            summaries={summaries}
            payments={data.payments}
            serverUrl={settings.serverUrl}
            lastSyncedAt={settings.lastSyncedAt}
            canInstallPwa={Boolean(installPrompt)}
            onInstallPwa={handleInstallPwa}
            onSaveServerUrl={handleSaveServerUrl}
            onSyncNow={() => performSync()}
            onExportBackup={handleExportBackup}
            onImportBackupFile={handleImportBackupFile}
          />
        )}
      </main>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-20 inset-x-4 z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto max-w-lg w-full bg-stone-900 text-white rounded-2xl px-4 py-3 shadow-lg flex items-center justify-between gap-2">
            <span className="text-sm sm:text-base font-semibold">{toast.message}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {toast.onEditClick && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = toast.onEditClick!;
                    setToast(null);
                    fn();
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white/15 text-white font-bold text-xs sm:text-sm"
                >
                  Sửa / Khất
                </button>
              )}
              {toast.undoPaymentId && (
                <button
                  type="button"
                  onClick={() => {
                    const pid = toast.undoPaymentId!;
                    setToast(null);
                    deletePayment(pid);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-300 text-stone-950 font-bold text-xs sm:text-sm"
                >
                  Hoàn tác
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        pendingTodayCount={pendingTodayCount}
      />

      {/* Modals */}
      {collectTarget && collectModalSummary && (
        <CollectModal
          summary={collectModalSummary}
          selectedDate={collectTarget.date}
          onClose={() => setCollectTarget(null)}
          onSubmitPayment={(input) => {
            const p = addPayment(input);
            showToast(
              input.kind === 'deferred'
                ? `Đã ghi khất · ${collectModalSummary.loan.customerName}`
                : `Đã thu ${formatVND(input.amount)} · ${collectModalSummary.loan.customerName}`,
              p.id
            );
          }}
          onDeletePayment={deletePayment}
        />
      )}

      {loanFormTarget && (
        <LoanFormModal
          existingLoan={loanFormTarget === 'new' ? undefined : loanFormTarget}
          onClose={() => setLoanFormTarget(null)}
          onSave={handleSaveLoan}
        />
      )}
    </div>
  );
}
