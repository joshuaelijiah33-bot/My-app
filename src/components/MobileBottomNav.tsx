import React from 'react';
import { CalendarDays, Home, MoreHorizontal, ShoppingBag, Wallet } from 'lucide-react';
import { NavTab } from '../types/budget';
import { useAppSettings } from '../contexts/AppSettingsContext';

interface MobileBottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export function MobileBottomNav({ activeTab, onSelectTab }: MobileBottomNavProps) {
  const { t } = useAppSettings();

  const tabs: Array<{
    id: NavTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: t('navHome'), Icon: Home },
    { id: 'money', label: t('navMoney'), Icon: Wallet },
    { id: 'shop', label: t('navShop'), Icon: ShoppingBag },
    { id: 'planner', label: t('navPlanner'), Icon: CalendarDays },
    { id: 'more', label: t('navMore'), Icon: MoreHorizontal },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-2 left-3 right-3 z-40 h-[60px] px-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 rounded-full shadow-[0_8px_28px_rgba(15,23,42,0.12)] grid grid-cols-5 items-center"
    >
      {tabs.map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTab(id)}
            aria-current={active ? 'page' : undefined}
            className={`h-[46px] mx-0.5 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 ${
              active
                ? 'bb-soft-bg font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span className="text-[10px] font-semibold leading-none whitespace-nowrap truncate max-w-full px-1">
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
