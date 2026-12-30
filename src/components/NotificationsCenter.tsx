import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Droplets,
  FlaskConical,
  WifiOff,
} from 'lucide-react';
import { Field, ViewId, WeatherResponse, WorkspaceData } from '../types';
import { analyzeWeatherHazards } from '../lib/agronomy';
import { getLatestSensor } from '../lib/geo';
import { usePreferences } from '../lib/preferences';
import { useOnlineStatus } from './PWAControls';

interface NotificationsCenterProps {
  data: WorkspaceData;
  farmFields: Field[];
  weather: WeatherResponse | null;
  onNavigate: (view: ViewId) => void;
}

interface AlertItem {
  id: string;
  severity: 'high' | 'medium' | 'info';
  title: string;
  detail: string;
  target: ViewId;
  icon: React.ComponentType<{ className?: string }>;
}

export const NotificationsCenter: React.FC<NotificationsCenterProps> = ({
  data,
  farmFields,
  weather,
  onNavigate,
}) => {
  const { translateText } = usePreferences();
  const isOnline = useOnlineStatus();
  const [open, setOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const alerts = useMemo<AlertItem[]>(() => {
    const list: AlertItem[] = [];

    if (!isOnline) {
      list.push({
        id: 'offline-mode',
        severity: 'medium',
        title: translateText('Oflayn rejim faol', 'Активен офлайн-режим'),
        detail: translateText(
          'Internet yo‘q: barcha yozuvlar qurilmada keshlanmoqda.',
          'Нет сети: записи сохраняются локально.'
        ),
        target: 'settings',
        icon: WifiOff,
      });
    }

    const hazards = analyzeWeatherHazards(weather);
    hazards.forEach((h, i) => {
      list.push({
        id: `hazard-${i}-${h.title}`,
        severity: h.severity === 'high' ? 'high' : 'medium',
        title: `${h.title} (${h.whenLabel})`,
        detail: h.actions[0] || h.detail,
        target: 'weather',
        icon: AlertTriangle,
      });
    });

    const selectedFarmId = data.selectedFarmId;
    data.waterRotations
      .filter((r) => r.farmId === selectedFarmId)
      .forEach((r) => {
        const days = Math.ceil((new Date(r.nextTurnDate).getTime() - Date.now()) / 86400000);
        if (days <= 3) {
          list.push({
            id: `rot-${r.id}`,
            severity: days <= 1 ? 'high' : 'medium',
            title: translateText(`Suv navbati: ${r.canalName}`, `Очередь воды: ${r.canalName}`),
            detail:
              days <= 0
                ? translateText('Bugun navbat kuni! Limitni tekshiring.', 'Сегодня ваша очередь!')
                : `${days} kundan keyin (${r.nextTurnDate}) · Limit ${r.limitPercent}%`,
            target: 'deficit',
            icon: Clock,
          });
        }
      });

    farmFields.forEach((f) => {
      const s = getLatestSensor(data.sensors, f.id);
      if (s && s.moisture < 25) {
        list.push({
          id: `dry-${f.id}`,
          severity: 'high',
          title: `${f.name}: ${translateText('tuproq qurib bormoqda', 'низкая влажность')} (${s.moisture}%)`,
          detail: translateText(
            'Sug‘orish normasini hisoblab, rejaga kiriting.',
            'Рассчитайте норму полива.'
          ),
          target: 'planner',
          icon: Droplets,
        });
      }
      const sal = data.salinityRecords
        .filter((r) => r.fieldId === f.id)
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      if (sal && sal.ecDsM >= 4) {
        list.push({
          id: `sal-${sal.id}`,
          severity: 'high',
          title: `${f.name}: ${translateText('yuqori sho‘rlanish', 'высокое засоление')} (EC ${sal.ecDsM})`,
          detail: translateText(
            'Sho‘r yuvish normasini va 3 yillik sevooborotni tekshiring.',
            'Проверьте норму промывки и севооборот.'
          ),
          target: 'agronomy',
          icon: FlaskConical,
        });
      }
    });

    const todayIso = new Date().toISOString().slice(0, 10);
    const pendingToday = data.agroTasks.filter(
      (t) => t.farmId === selectedFarmId && !t.done && t.dueDate <= todayIso
    );
    if (pendingToday.length > 0) {
      list.push({
        id: `tasks-${todayIso}-${pendingToday.length}`,
        severity: 'info',
        title: translateText(
          `${pendingToday.length} ta bajarilmagan agro-vazifa`,
          `Невыполнено агрозадач: ${pendingToday.length}`
        ),
        detail: pendingToday[0].title,
        target: 'calendar',
        icon: CheckCircle2,
      });
    }

    return list;
  }, [data, farmFields, weather, isOnline, translateText]);

  const unread = alerts.filter((a) => !dismissedIds.includes(a.id));

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] hover:brightness-97 text-[var(--season-ink)] transition-all"
        aria-label={translateText('Bildirishnomalar', 'Уведомления')}
        title={translateText('Bildirishnomalar', 'Уведомления')}
      >
        <Bell className="w-4 h-4" />
        {unread.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unread.length > 9 ? '9+' : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[320px] sm:w-[360px] max-w-[90vw] bg-white border border-[var(--season-border)] rounded-2xl shadow-xl z-40 overflow-hidden text-left">
          <div className="px-4 py-3 border-b border-[var(--season-border)] flex items-center justify-between gap-2 bg-[var(--season-surface-soft)]">
            <span className="text-sm font-bold text-[var(--season-ink)]">
              {translateText('Bildirishnomalar', 'Уведомления')} ({unread.length})
            </span>
            {unread.length > 0 && (
              <button
                type="button"
                onClick={() => setDismissedIds(alerts.map((a) => a.id))}
                className="text-[11px] font-semibold text-[var(--season-accent)] hover:underline"
              >
                {translateText('Hammasini o‘qilgan qilish', 'Прочитать все')}
              </button>
            )}
          </div>

          <div className="max-h-[340px] overflow-y-auto divide-y divide-[#EDF2EF]">
            {alerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5E7268]">
                {translateText(
                  'Hozircha shoshilinch ogohlantirish yo‘q. Barcha ko‘rsatkichlar me’yorida!',
                  'Срочных уведомлений нет. Всё в норме!'
                )}
              </div>
            ) : (
              alerts.map((item) => {
                const Icon = item.icon;
                const isRead = dismissedIds.includes(item.id);
                const tone =
                  item.severity === 'high'
                    ? 'bg-red-100 text-red-700'
                    : item.severity === 'medium'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-700';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setDismissedIds((prev) =>
                        prev.includes(item.id) ? prev : [...prev, item.id]
                      );
                      setOpen(false);
                      onNavigate(item.target);
                    }}
                    className={`w-full px-4 py-3 text-left flex items-start gap-3 hover:bg-[var(--season-surface-soft)] transition-colors ${
                      isRead ? 'opacity-65' : ''
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${tone}`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[var(--season-ink)]">{item.title}</div>
                      <div className="text-[11px] text-[#5E7268] mt-0.5 leading-snug">
                        {item.detail}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
