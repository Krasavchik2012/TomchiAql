import React from 'react';
import { Bot, Calculator, LayoutGrid, Map as MapIcon, Menu } from 'lucide-react';
import { ViewId } from '../types';
import { usePreferences } from '../lib/preferences';

interface MobileBottomNavProps {
  currentView: ViewId;
  onNavigate: (view: ViewId) => void;
  onOpenMore: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  onNavigate,
  onOpenMore,
}) => {
  const { translateText } = usePreferences();

  const tabs: {
    id: ViewId | 'more';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: translateText('Bosh', 'Главная'), icon: LayoutGrid },
    { id: 'map', label: translateText('Xarita', 'Карта'), icon: MapIcon },
    { id: 'planner', label: translateText('Hisob', 'Расчёт'), icon: Calculator },
    { id: 'assistant', label: translateText('AI', 'ИИ'), icon: Bot },
    { id: 'more', label: translateText('Yana', 'Ещё'), icon: Menu },
  ];

  return (
    <nav
      aria-label={translateText('Pastki mobil menyu', 'Мобильное меню')}
      className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--season-border)] bg-white/95 backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid grid-cols-5 h-16">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id !== 'more' && currentView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => (tab.id === 'more' ? onOpenMore() : onNavigate(tab.id))}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                active
                  ? 'text-[var(--season-accent)]'
                  : 'text-[#5E7268] hover:text-[var(--season-ink)]'
              }`}
            >
              <span
                className={`w-9 h-7 rounded-xl flex items-center justify-center transition-colors ${
                  active ? 'bg-[var(--season-accent-soft)]' : ''
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </span>
              <span className="leading-none">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
