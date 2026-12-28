export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODateUTC(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(dateISO: string, days: number): string {
  const ms = parseISODateUTC(dateISO) + days * 86_400_000;
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  return Math.round((parseISODateUTC(toISO) - parseISODateUTC(fromISO)) / 86_400_000);
}

export function formatVND(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('vi-VN')} đ`;
}

export function formatInputMoney(amount: number): string {
  if (!amount) return '';
  return Math.round(amount).toLocaleString('vi-VN');
}

export function parseMoneyInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number(digits);
}

export function formatShortVND(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const tr = abs / 1_000_000;
    const str = Number.isInteger(tr) ? String(tr) : tr.toFixed(1).replace('.', ',');
    return `${sign}${str}tr`;
  }
  if (abs >= 1_000) {
    const k = Math.round(abs / 1_000);
    return `${sign}${k}k`;
  }
  return `${sign}${abs}đ`;
}

export function formatDateVN(dateISO: string): string {
  const [y, m, d] = dateISO.split('-');
  if (!y || !m || !d) return dateISO;
  return `${d}/${m}/${y}`;
}

const WEEKDAYS_VN = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

export function formatDateWithWeekdayVN(dateISO: string): string {
  const dt = new Date(parseISODateUTC(dateISO));
  const weekday = WEEKDAYS_VN[dt.getUTCDay()] ?? '';
  return `${weekday}, ${formatDateVN(dateISO)}`;
}
