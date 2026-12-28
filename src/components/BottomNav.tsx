import { PieChart, Table2, Users } from 'lucide-react';

export type AppTab = 'ledger' | 'customers' | 'summary';

interface BottomNavProps {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  pendingTodayCount: number;
}

export function BottomNav({ activeTab, onChange, pendingTodayCount }: BottomNavProps) {
  const items: Array<{
    id: AppTab;
    label: string;
    icon: typeof Table2;
    badge?: number;
  }> = [
    {
      id: 'ledger',
      label: 'Sổ tổng',
      icon: Table2,
      badge: pendingTodayCount > 0 ? pendingTodayCount : undefined,
    },
    {
      id: 'customers',
      label: 'Khách hàng',
      icon: Users,
    },
    {
      id: 'summary',
      label: 'Tổng kết',
      icon: PieChart,
    },
  ];

  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-stone-300 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] safe-bottom"
    >
      <div className="max-w-4xl mx-auto grid grid-cols-3">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-2 min-h-[64px] transition ${
                active
                  ? 'text-[#0D7A4E] font-bold bg-emerald-50/60'
                  : 'text-stone-600 font-medium hover:bg-stone-50'
              }`}
            >
              <div className="relative">
                <Icon className="w-6 h-6" strokeWidth={active ? 2.4 : 2} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-3 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[14px] leading-tight">{item.label}</span>
              {active && (
                <span className="absolute top-0 inset-x-4 h-[3px] rounded-b bg-[#0D7A4E]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
