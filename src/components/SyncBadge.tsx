import { Cloud, CloudOff, RefreshCw } from 'lucide-react';

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface SyncBadgeProps {
  state: SyncState;
  isOnline: boolean;
  onSyncClick: () => void;
}

export function SyncBadge({ state, isOnline, onSyncClick }: SyncBadgeProps) {
  let label = 'Đã lưu máy';
  let classes = 'bg-stone-100 text-stone-700 border-stone-300';
  let icon = <Cloud className="w-4 h-4 shrink-0" />;

  if (!isOnline || state === 'offline') {
    label = 'Offline · Lưu máy';
    classes = 'bg-amber-50 text-amber-800 border-amber-300';
    icon = <CloudOff className="w-4 h-4 shrink-0" />;
  } else if (state === 'syncing') {
    label = 'Đang đồng bộ...';
    classes = 'bg-blue-50 text-blue-800 border-blue-300';
    icon = <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />;
  } else if (state === 'synced') {
    label = 'Đã đồng bộ';
    classes = 'bg-emerald-50 text-emerald-800 border-emerald-300';
    icon = <Cloud className="w-4 h-4 shrink-0" />;
  } else if (state === 'error') {
    label = 'Chờ đồng bộ';
    classes = 'bg-amber-50 text-amber-900 border-amber-300';
    icon = <RefreshCw className="w-4 h-4 shrink-0" />;
  }

  return (
    <button
      type="button"
      onClick={onSyncClick}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs sm:text-sm font-semibold whitespace-nowrap active:scale-95 transition ${classes}`}
      title="Bấm để đồng bộ dữ liệu ngay"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
