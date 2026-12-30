import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Mic,
  QrCode,
  ScanSearch,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { ViewId } from '../types';
import { usePreferences } from '../lib/preferences';

interface TourStep {
  view: ViewId;
  duration: string;
  badge: string;
  title: string;
  action: string;
  script: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOUR_STEPS: TourStep[] = [
  {
    view: 'map',
    duration: '0:00 – 0:25',
    badge: '1 / 5',
    title: 'Google Maps’da dala va NDVI salomatligi',
    action: 'Toolbar’dagi «NDVI (Salomatlik)» tugmasini bosing.',
    script:
      'Fermer dalasini sun’iy yo‘ldoshdan chizadi — gektar va sotix o‘zi chiqadi. NDVI qatlami esa qaysi dala sog‘lom (yashil), qaysisiga suv kerak (sariq/qizil) ekanini darhol ko‘rsatadi.',
    icon: MapPin,
  },
  {
    view: 'planner',
    duration: '0:25 – 0:50',
    badge: '2 / 5',
    title: 'Aqlli suv hisoblagich va sho‘r yuvish',
    action: 'Biror ekinni tanlab, kunlik suv normasini ko‘rsating.',
    script:
      'Oddiy taxmin emas — biz jonli ob-havo (ET₀), ekin koeffitsienti (Kc) va tomchilatib sug‘orish samaradorligi orqali m³ aniq suv normasini hisoblaymiz.',
    icon: Mic,
  },
  {
    view: 'diagnosis',
    duration: '0:50 – 1:15',
    badge: '3 / 5',
    title: 'Barg rasmidan AI kasallik tahlili',
    action: 'Kasallangan barg rasmini yuklang yoki namuna belgilarni ko‘rsating.',
    script:
      'Fermer telefon bilan bargni rasmga tushiradi — AI bir necha soniyada ehtimoliy muammo va birinchi xavfsiz agronomik chorani o‘zbek tilida beradi.',
    icon: ScanSearch,
  },
  {
    view: 'simulator',
    duration: '1:15 – 1:40',
    badge: '4 / 5',
    title: '«Nima bo‘ladi?» mavsum simulyatori',
    action: 'Suv tanqisligi slayderini -30% ga surib ko‘rsating.',
    script:
      'Mavsum boshlanmasdan turib «agar suv 30% kamaysa yoki issiq +4°C oshsa nima bo‘ladi?» degan savolga aniq hosil va foyda prognozini ko‘rasiz.',
    icon: SlidersHorizontal,
  },
  {
    view: 'reports',
    duration: '1:40 – 2:00',
    badge: '5 / 5',
    title: 'QR-kodli dala suv pasporti (PDF)',
    action: '«Dala suv pasporti (PDF / QR)» yorlig‘ini oching.',
    script:
      'Yakunida fermer bank, subsidiya yoki hakamlar uchun QR-kodli rasmiy suv pasportini 1 bosishda PDF qilib oladi. Bu loyiha bugun to‘liq ishlaydi!',
    icon: QrCode,
  },
];

interface JudgeTourModalProps {
  active: boolean;
  onClose: () => void;
  onNavigate: (view: ViewId) => void;
}

export const JudgeTourModal: React.FC<JudgeTourModalProps> = ({
  active,
  onClose,
  onNavigate,
}) => {
  const { translateText } = usePreferences();
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (active) {
      setStepIdx(0);
      onNavigate(TOUR_STEPS[0].view);
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onClose]);

  if (!active) return null;

  const step = TOUR_STEPS[stepIdx];
  const Icon = step.icon;
  const pct = ((stepIdx + 1) / TOUR_STEPS.length) * 100;

  function go(nextIdx: number) {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIdx));
    setStepIdx(clamped);
    onNavigate(TOUR_STEPS[clamped].view);
  }

  return (
    <div
      className="no-print fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-40 w-[340px] sm:w-[390px] max-w-[calc(100vw-1.5rem)] bg-white border-2 border-[#136F4E] rounded-2xl shadow-2xl overflow-hidden text-left"
      role="region"
      aria-label="Hakamlar uchun 2 daqiqalik jonli tur"
    >
      <div className="h-1.5 w-full bg-[#EBF6F0]">
        <div
          className="h-full bg-[#136F4E] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#136F4E] text-white flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#136F4E]">
                <Sparkles className="w-3 h-3" />
                <span>{translateText('Hakamlar turi', 'Тур для жюри')} · {step.badge}</span>
                <span className="text-[#6B8075] font-mono">({step.duration})</span>
              </div>
              <h3 className="text-sm font-bold text-[#11261E] truncate">
                {translateText(step.title)}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#5E7268] hover:bg-[#F0F5F2]"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2.5 rounded-xl bg-[#EEF7F2] border border-[#CFE6D9] text-xs text-[#165B40]">
          <strong>{translateText('Nima ko‘rsatish kerak', 'Что показать')}: </strong>
          {translateText(step.action)}
        </div>

        <p className="text-xs text-[#31483E] leading-relaxed">
          <strong className="text-[#11261E]">
            {translateText('Jahongir uchun matn', 'Текст для спикера')}:{' '}
          </strong>
          “{translateText(step.script)}”
        </p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => go(stepIdx - 1)}
            disabled={stepIdx === 0}
            className="px-3 py-1.5 rounded-xl border border-[#DCE5DF] text-xs font-semibold text-[#31483E] hover:bg-[#F4F8F5] disabled:opacity-40 inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {translateText('Oldingi', 'Назад')}
          </button>

          {stepIdx < TOUR_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => go(stepIdx + 1)}
              className="px-3.5 py-1.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              {translateText('Keyingi qadam', 'Далее')}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold"
            >
              {translateText('Turni yakunlash', 'Завершить')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
