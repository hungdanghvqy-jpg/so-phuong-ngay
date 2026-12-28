import type { Loan, Payment, SyncPayload, SyncResponse } from '../types.ts';

const STORAGE_KEY = 'so-phuong-ngay-db-v1';
const SETTINGS_KEY = 'so-phuong-ngay-settings-v1';

export interface AppSettings {
  serverUrl: string; // empty = same-origin /api
  lastSyncedAt: number | null;
}

export function loadLocalState(): SyncPayload {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { loans: [], payments: [] };
    const parsed = JSON.parse(raw) as Partial<SyncPayload>;
    return {
      loans: Array.isArray(parsed.loans) ? parsed.loans : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    };
  } catch {
    return { loans: [], payments: [] };
  }
}

export function saveLocalState(state: SyncPayload): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly; state stays in memory
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { serverUrl: '', lastSyncedAt: null };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      serverUrl: typeof parsed.serverUrl === 'string' ? parsed.serverUrl : '',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
    };
  } catch {
    return { serverUrl: '', lastSyncedAt: null };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function mergeById<T extends { id: string; updatedAt: number }>(
  localItems: T[],
  remoteItems: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of localItems) {
    map.set(item.id, item);
  }
  for (const item of remoteItems) {
    const existing = map.get(item.id);
    if (!existing || item.updatedAt > existing.updatedAt) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function mergeCollections(a: SyncPayload, b: SyncPayload): SyncPayload {
  return {
    loans: mergeById<Loan>(a.loans, b.loans),
    payments: mergeById<Payment>(a.payments, b.payments),
  };
}

function getApiBase(serverUrl: string): string {
  const trimmed = serverUrl.trim().replace(/\/+$/, '');
  return trimmed;
}

export async function syncWithServer(
  localState: SyncPayload,
  serverUrl: string
): Promise<{ ok: true; data: SyncResponse } | { ok: false; error: string }> {
  const base = getApiBase(serverUrl);
  const url = `${base}/api/sync`;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(localState),
      cache: 'no-store',
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return { ok: false, error: `Lỗi máy chủ (${res.status})` };
    }
    const data = (await res.json()) as SyncResponse;
    if (!Array.isArray(data.loans) || !Array.isArray(data.payments)) {
      return { ok: false, error: 'Dữ liệu đồng bộ không hợp lệ' };
    }
    return { ok: true, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không kết nối được máy chủ';
    return { ok: false, error: msg };
  }
}

export interface BackupFile {
  app: 'so-phuong-ngay';
  version: 1;
  exportedAt: string;
  loans: Loan[];
  payments: Payment[];
}

export function buildBackupJSON(state: SyncPayload): string {
  const payload: BackupFile = {
    app: 'so-phuong-ngay',
    version: 1,
    exportedAt: new Date().toISOString(),
    loans: state.loans,
    payments: state.payments,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJSON(rawText: string): SyncPayload {
  const parsed = JSON.parse(rawText) as Partial<BackupFile>;
  if (!parsed || !Array.isArray(parsed.loans) || !Array.isArray(parsed.payments)) {
    throw new Error('File không đúng định dạng sao lưu Sổ Phường Ngày.');
  }
  const now = Date.now();
  const loans: Loan[] = parsed.loans.map((l) => ({
    ...l,
    updatedAt: Math.max(now, Number(l.updatedAt) || now),
    deletedAt: l.deletedAt ?? null,
  }));
  const payments: Payment[] = parsed.payments.map((p) => ({
    ...p,
    updatedAt: Math.max(now, Number(p.updatedAt) || now),
    deletedAt: p.deletedAt ?? null,
  }));
  return { loans, payments };
}
