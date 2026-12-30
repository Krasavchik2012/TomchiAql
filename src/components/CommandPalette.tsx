import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Globe,
  HelpCircle,
  Moon,
  Search,
  Sparkles,
  Sprout,
  Sun,
  Type,
  X,
} from 'lucide-react';
import { CROP_NAMES, Farm, Field, ViewId } from '../types';
import { formatHa } from '../lib/geo';
import { usePreferences } from '../lib/preferences';

export interface PaletteNavItem {
  id: ViewId;
  title: string;
  groupLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  iconTile: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navItems: PaletteNavItem[];
  farms: Farm[];
  fields: Field[];
  onNavigate: (view: ViewId) => void;
  onSelectFarm: (farmId: string) => void;
  onStartTour: () => void;
  onOpenHelp: () => void;
}

interface ResultRow {
  key: string;
  category: string;
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  navItems,
  farms,
  fields,
  onNavigate,
  onSelectFarm,
  onStartTour,
  onOpenHelp,
}) => {
  const {
    theme,
    fontScale,
    navMode,
    lang,
    toggleTheme,
    toggleFontScale,
    toggleNavMode,
    cycleLang,
    translateText,
    translateViewTitle,
    translateGroupLabel,
  } = usePreferences();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const rows = useMemo<ResultRow[]>(() => {
    const q = query.trim().toLowerCase();

    const quickActions: ResultRow[] = [
      {
        key: 'act-tour',
        category: translateText('Tezkor amallar', 'Быстрые действия'),
        title: translateText('Hakamlar uchun 2 daqiqalik jonli tur', '2-минутный тур для жюри'),
        subtitle: translateText('5 bosqichli sahna taqdimoti', 'Показ из 5 шагов'),
        icon: Sparkles,
        iconClass: 'bg-emerald-100 text-[#136F4E]',
        run: () => {
          onClose();
          onStartTour();
        },
      },
      {
        key: 'act-theme',
        category: translateText('Tezkor amallar', 'Быстрые действия'),
        title:
          theme === 'dark'
            ? translateText('Yorug‘ rejimga o‘tish', 'Включить светлую тему')
            : translateText('Tungi rejimga o‘tish (Dark mode)', 'Включить тёмную тему'),
        subtitle: translateText('Ko‘zga qulay ko‘rinish', 'Удобно в сумерках'),
        icon: theme === 'dark' ? Sun : Moon,
        iconClass: 'bg-amber-100 text-amber-700',
        run: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        key: 'act-mode',
        category: translateText('Tezkor amallar', 'Быстрые действия'),
        title:
          navMode === 'simple'
            ? translateText('Agronom (to‘liq) menyuga o‘tish', 'Полное меню (агроном)')
            : translateText('Fermer (oddiy) menyuga o‘tish', 'Простое меню (фермер)'),
        subtitle:
          navMode === 'simple'
            ? translateText('Barcha 26 ta bo‘limni ko‘rsatish', 'Показать все разделы')
            : translateText('Faqat 7 ta asosiy bo‘lim', 'Только 7 главных разделов'),
        icon: Compass,
        iconClass: 'bg-sky-100 text-sky-700',
        run: () => {
          toggleNavMode();
          onClose();
        },
      },
      {
        key: 'act-font',
        category: translateText('Tezkor amallar', 'Быстрые действия'),
        title:
          fontScale === 'large'
            ? translateText('Oddiy shrift o‘lchamiga qaytish', 'Обычный размер шрифта')
            : translateText('Katta shrift rejimini yoqish', 'Включить крупный шрифт'),
        subtitle: translateText('Dalada o‘qish osonroq', 'Легче читать на солнце'),
        icon: Type,
        iconClass: 'bg-indigo-100 text-indigo-700',
        run: () => {
          toggleFontScale();
          onClose();
        },
      },
      {
        key: 'act-lang',
        category: translateText('Tezkor amallar', 'Быстрые действия'),
        title: translateText('Tilni almashtirish (O‘z / Ўз / Ру)', 'Сменить язык (O‘z / Ўз / Ру)'),
        subtitle:
          lang === 'uz-latn' ? 'Hozir: O‘zbek (lotin)' : lang === 'uz-cyrl' ? 'Ҳозир: Ўзбек (кирилл)' : 'Сейчас: Русский',
        icon: Globe,
        iconClass: 'bg-teal-100 text-teal-700',
        run: () => {
          cycleLang();
          onClose();
        },
      },
      {
        key: 'act-help',
        category: translateText('Tezkor amallar', 'Быстрые действия'),
        title: translateText('Yordam va qo‘llanmani ochish', 'Открыть справку'),
        subtitle: translateText('Har bir funksiya bo‘yicha tushuntirish', 'Инструкции по всем модулям'),
        icon: HelpCircle,
        iconClass: 'bg-slate-200 text-slate-700',
        run: () => {
          onClose();
          onOpenHelp();
        },
      },
    ];

    const viewRows: ResultRow[] = navItems.map((item) => {
      const displayTitle = translateViewTitle(item.id, item.title);
      return {
        key: `view-${item.id}`,
        category: translateGroupLabel(item.groupLabel),
        title: displayTitle,
        subtitle: item.title !== displayTitle ? item.title : undefined,
        icon: item.icon,
        iconClass: item.iconTile,
        run: () => {
          onNavigate(item.id);
          onClose();
        },
      };
    });

    const fieldRows: ResultRow[] = fields.slice(0, 20).map((f) => ({
      key: `field-${f.id}`,
      category: translateText('Dalalar', 'Поля'),
      title: f.name,
      subtitle: `${CROP_NAMES[f.crop]} · ${formatHa(f.area)} ga`,
      icon: Sprout,
      iconClass: 'bg-lime-100 text-lime-700',
      run: () => {
        onNavigate('map');
        onClose();
      },
    }));

    const farmRows: ResultRow[] = farms.map((fm) => ({
      key: `farm-${fm.id}`,
      category: translateText('Xo‘jaliklar', 'Хозяйства'),
      title: fm.name,
      subtitle: fm.location || `${fm.lat.toFixed(2)}, ${fm.lon.toFixed(2)}`,
      icon: Compass,
      iconClass: 'bg-amber-100 text-amber-800',
      run: () => {
        onSelectFarm(fm.id);
        onNavigate('dashboard');
        onClose();
      },
    }));

    const combined = [...quickActions, ...viewRows, ...fieldRows, ...farmRows];
    if (!q) return combined.slice(0, 14);
    return combined.filter((r) => {
      const hay = `${r.title} ${r.subtitle || ''} ${r.category}`.toLowerCase();
      return hay.includes(q);
    });
  }, [
    query,
    navItems,
    farms,
    fields,
    theme,
    fontScale,
    navMode,
    lang,
    toggleTheme,
    toggleFontScale,
    toggleNavMode,
    cycleLang,
    onNavigate,
    onSelectFarm,
    onStartTour,
    onOpenHelp,
    onClose,
    translateText,
    translateViewTitle,
    translateGroupLabel,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (rows.length ? (prev + 1) % rows.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (rows.length ? (prev - 1 + rows.length) % rows.length : 0));
      } else if (e.key === 'Enter' && rows[activeIndex]) {
        e.preventDefault();
        rows[activeIndex].run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, rows, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={translateText('Tezkor qidiruv', 'Быстрый поиск')}
        className="w-full max-w-xl bg-white border border-[var(--season-border)] rounded-2xl shadow-2xl overflow-hidden text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--season-border)]">
          <Search className="w-4 h-4 text-[#5E7268] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={translateText(
              'Bo‘lim, dala yoki buyruq qidiring… (masalan: xarita, tungi rejim, simulyator)',
              'Поиск раздела, поля или команды…'
            )}
            className="flex-1 bg-transparent border-0 text-sm text-[var(--season-ink)] focus:outline-none !bg-transparent !border-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5E7268] hover:bg-[var(--season-surface-soft)]"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-1">
          {rows.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#5E7268]">
              {translateText('Hech narsa topilmadi.', 'Ничего не найдено.')}
            </div>
          ) : (
            rows.map((row, idx) => {
              const Icon = row.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={row.key}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={row.run}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                    isSelected
                      ? 'bg-[var(--season-accent-soft)] border border-[var(--season-border-strong)]'
                      : 'border border-transparent hover:bg-[var(--season-surface-soft)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${row.iconClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--season-ink)] truncate">
                        {row.title}
                      </div>
                      <div className="text-[11px] text-[#5E7268] truncate">
                        {row.category}
                        {row.subtitle ? ` · ${row.subtitle}` : ''}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#70857A] shrink-0" />
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--season-border)] bg-[var(--season-surface-soft)] flex items-center justify-between text-[11px] text-[#5E7268]">
          <span>
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--season-border)] bg-white font-mono text-[10px]">
              ↑↓
            </kbd>{' '}
            {translateText('tanlash', 'выбор')} ·{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--season-border)] bg-white font-mono text-[10px]">
              Enter
            </kbd>{' '}
            {translateText('ochish', 'открыть')} ·{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--season-border)] bg-white font-mono text-[10px]">
              Esc
            </kbd>{' '}
            {translateText('yopish', 'закрыть')}
          </span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};
