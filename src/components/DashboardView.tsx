import React, { useEffect, useMemo, useState } from 'react';
import {
  CROP_NAMES,
  Farm,
  Field,
  ViewId,
  WeatherResponse,
  WorkspaceData,
} from '../types';
import { analyzeWeatherHazards } from '../lib/agronomy';
import { formatDate, formatHa, getLatestSensor } from '../lib/geo';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BadgePercent,
  Clock,
  Droplets,
  FlaskConical,
  MapPin,
  Mic,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sprout,
} from 'lucide-react';
import { useSeason } from './SeasonalProvider';
import { SeasonalDashboardBanner, SnowCapOverlay } from './SeasonalEffects';

interface DashboardViewProps {
  data: WorkspaceData;
  currentFarm: Farm | undefined;
  farmFields: Field[];
  weather: WeatherResponse | null;
  onWeatherLoaded?: (w: WeatherResponse) => void;
  onNavigate: (view: ViewId) => void;
  onStartTour?: () => void;
  onOpenPalette?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  currentFarm,
  farmFields,
  weather,
  onWeatherLoaded,
  onNavigate,
  onStartTour,
  onOpenPalette,
}) => {
  const { activeSeason, meta } = useSeason();
  const [bannerOk, setBannerOk] = useState(true);

  useEffect(() => {
    setBannerOk(true);
  }, [activeSeason]);

  useEffect(() => {
    if (!currentFarm || weather || !onWeatherLoaded) return;
    let active = true;
    fetch(
      `/api/weather?lat=${encodeURIComponent(currentFarm.lat)}&lon=${encodeURIComponent(
        currentFarm.lon
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (active && payload && payload.current) {
          onWeatherLoaded(payload as WeatherResponse);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentFarm?.id, weather, onWeatherLoaded]);

  const totalArea = farmFields.reduce((sum, f) => sum + (Number(f.area) || 0), 0);
  const farmLogs = data.waterLogs.filter((l) => l.farmId === data.selectedFarmId);
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayWater = farmLogs
    .filter((l) => String(l.date).slice(0, 10) === todayIso)
    .reduce((sum, l) => sum + (Number(l.liters) || 0), 0);

  const readings = farmFields
    .map((f) => getLatestSensor(data.sensors, f.id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
  const avgMoisture = readings.length
    ? Math.round(readings.reduce((sum, s) => sum + s.moisture, 0) / readings.length)
    : null;

  const weatherHazards = useMemo(() => analyzeWeatherHazards(weather), [weather]);

  const alerts: { level: 'warn' | 'bad'; title: string; desc: string; target: ViewId }[] = [];

  weatherHazards.forEach((h) => {
    alerts.push({
      level: h.severity === 'high' ? 'bad' : 'warn',
      title: `${h.title} (${h.whenLabel})`,
      desc: h.actions[0] || h.detail,
      target: 'weather',
    });
  });

  const upcomingRotation = data.waterRotations
    .filter((r) => r.farmId === data.selectedFarmId)
    .find((r) => {
      const days = Math.ceil((new Date(r.nextTurnDate).getTime() - Date.now()) / 86400000);
      return days <= 2;
    });
  if (upcomingRotation) {
    alerts.push({
      level: 'warn',
      title: `Suv navbati yaqin: ${upcomingRotation.canalName}`,
      desc: `Sana: ${upcomingRotation.nextTurnDate} · Limit: ${upcomingRotation.limitPercent}%. Dalalar ustuvorligini tekshiring.`,
      target: 'deficit',
    });
  }

  farmFields.forEach((f) => {
    const s = getLatestSensor(data.sensors, f.id);
    if (!s) {
      alerts.push({
        level: 'warn',
        title: `${f.name}: kuzatuv ma’lumoti kiritilmagan`,
        desc: 'Tuproq namligini qo‘lda tekshirib, kuzatuvlar bo‘limiga kiriting.',
        target: 'sensors',
      });
    } else if (s.moisture < 25) {
      alerts.push({
        level: 'bad',
        title: `${f.name}: tuproq namligi past (${s.moisture}%)`,
        desc: 'Sug‘orish rejasini ko‘rib chiqing yoki suv ehtiyojini hisoblang.',
        target: 'planner',
      });
    } else if (s.moisture > 85) {
      alerts.push({
        level: 'warn',
        title: `${f.name}: namlik yuqori (${s.moisture}%)`,
        desc: 'Ortiqcha sug‘orish va drenaj holatini tekshiring.',
        target: 'sensors',
      });
    }
  });

  if (weather?.current && weather.current.precipitation > 2) {
    alerts.push({
      level: 'warn',
      title: `Yog‘ingarchilik kuzatilmoqda (${weather.current.precipitation} mm)`,
      desc: 'Bugungi sug‘orish rejasini ob-havoga moslab qayta tekshiring.',
      target: 'weather',
    });
  }

  const recentLogs = farmLogs
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 6);

  const fieldMap = new Map(data.fields.map((f) => [f.id, f]));

  return (
    <div className="space-y-6">
      {/* Seasonal greeting & New Year countdown banner */}
      <SeasonalDashboardBanner
        onNavigateAgronomy={() => onNavigate('agronomy')}
        onNavigateSettings={() => onNavigate('settings')}
      />

      {/* 2-Column Hero Farm Overview Strip */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        <div className="relative overflow-hidden lg:col-span-7 bg-white border border-[var(--season-border)] rounded-2xl p-6 flex flex-col justify-between gap-5">
          <SnowCapOverlay className="absolute top-0 left-0 right-0 opacity-75" />
          <div>
            <div className="text-xs font-medium text-[#5E7268]">
              {currentFarm
                ? `${currentFarm.location || 'Koordinata bo‘yicha'} · ${currentFarm.lat.toFixed(3)}, ${currentFarm.lon.toFixed(3)}`
                : 'Xo‘jalik tanlanmagan'}
            </div>
            <h1 className="text-2xl sm:text-[26px] font-bold text-[var(--season-ink)] mt-1">
              {currentFarm ? currentFarm.name : 'Boshqaruv paneli'}
            </h1>
            {weather?.current ? (
              <div className="mt-2.5 text-xs sm:text-sm text-[#3C5349] tabular-nums">
                Havo: <strong className="text-[var(--season-ink)]">{Math.round(weather.current.temperature_2m)}°C</strong>
                <span className="mx-2 text-[#A0B0A7]">·</span>
                Namlik: <strong className="text-[var(--season-ink)]">{weather.current.relative_humidity_2m}%</strong>
                <span className="mx-2 text-[#A0B0A7]">·</span>
                ET₀:{' '}
                <strong style={{ color: meta.accentHex }}>
                  {weather.daily?.et0_fao_evapotranspiration?.[0] ?? '—'} mm/kun
                </strong>
              </div>
            ) : (
              <p className="mt-2 text-sm text-[#5E7268]">
                Dalalar holati, suv sarfi va agronomik ogohlantirishlarning yagona paneli.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="px-4 py-2.5 rounded-xl text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-all hover:brightness-95"
              style={{ backgroundColor: meta.accentHex }}
            >
              Suv ehtiyojini hisoblash
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="px-4 py-2.5 rounded-xl bg-[var(--season-surface-soft)] hover:brightness-97 text-[var(--season-ink)] border border-[var(--season-border)] text-sm font-semibold whitespace-nowrap shrink-0 transition-all"
            >
              Ovozli AI agronom
            </button>
            {onStartTour && (
              <button
                type="button"
                onClick={onStartTour}
                className="px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all"
              >
                <Sparkles className="w-4 h-4 text-amber-600" />
                Hakamlar turi (2 daq)
              </button>
            )}
            {onOpenPalette && (
              <button
                type="button"
                onClick={onOpenPalette}
                className="px-3 py-2.5 rounded-xl bg-white hover:bg-[#F4F8F5] text-[#5E7268] border border-[var(--season-border)] text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Ctrl+K</span>
              </button>
            )}
          </div>
        </div>

        <div
          className={`lg:col-span-5 relative rounded-2xl overflow-hidden border border-[var(--season-border)] min-h-[170px] ${meta.bannerGradientClass}`}
        >
          <SnowCapOverlay className="absolute top-0 left-0 right-0 z-10 opacity-90" />
          {bannerOk && (
            <img
              src={meta.bannerImage}
              alt={meta.bannerImageAlt}
              referrerPolicy="no-referrer"
              onError={() => setBannerOk(false)}
              className="w-full h-full lg:h-full object-cover min-h-[170px]"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
          />
          <div className="absolute bottom-4 left-4 right-4 text-white flex items-end justify-between gap-3">
            <div>
              <div className="text-xs text-white/85">Faol yer fondi</div>
              <div className="text-lg font-bold tabular-nums">
                {farmFields.length} ta dala · {formatHa(totalArea)} ga
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-[#11261E] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              Xaritani ochish
            </button>
          </div>
        </div>
      </div>

      {/* «Bugun nima qilish kerak?» Priority Strip */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--season-ink)]">Bugun nima qilish kerak?</h2>
          <span className="text-xs text-[#5E7268]">
            3 ta asosiy tavsiya
          </span>
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          {(() => {
            const dryField = farmFields.find((f) => {
              const s = getLatestSensor(data.sensors, f.id);
              return s && s.moisture < 28;
            });
            const pendingTasks = data.agroTasks.filter(
              (t) => t.farmId === data.selectedFarmId && !t.done
            ).length;
            const todayCards: {
              step: string;
              title: string;
              desc: string;
              tone: string;
              target: ViewId;
            }[] = [
              dryField
                ? {
                    step: 'Shoshilinch',
                    title: `${dryField.name}ni sug‘orish`,
                    desc: 'Namlik pasaygan — aqlli suv hisoblagichda me’yorni ko‘ring.',
                    tone: 'border-red-200 bg-red-50/60 text-red-900',
                    target: 'planner',
                  }
                : {
                    step: '1-qadam',
                    title: 'Dalalarni NDVI’da ko‘rish',
                    desc: 'Google Maps’da har bir maydonning salomatlik holatini tekshiring.',
                    tone: 'border-emerald-200 bg-emerald-50/60 text-emerald-950',
                    target: 'map',
                  },
              upcomingRotation
                ? {
                    step: 'Navbat',
                    title: `${upcomingRotation.canalName} navbati`,
                    desc: `Yaqin sana: ${upcomingRotation.nextTurnDate} (limit ${upcomingRotation.limitPercent}%).`,
                    tone: 'border-amber-200 bg-amber-50/60 text-amber-950',
                    target: 'deficit',
                  }
                : {
                    step: '2-qadam',
                    title: 'IoT yoki qo‘lda namlik yozish',
                    desc: 'Yangi kuzatuv yoki ESP32 datchik signalini jurnalga kiriting.',
                    tone: 'border-sky-200 bg-sky-50/60 text-sky-950',
                    target: 'sensors',
                  },
              pendingTasks > 0
                ? {
                    step: 'Reja',
                    title: `${pendingTasks} ta ochiq agro-vazifa`,
                    desc: 'Ekin taqvimida bugungi o‘g‘itlash va parvarish ishlarini belgilang.',
                    tone: 'border-indigo-200 bg-indigo-50/60 text-indigo-950',
                    target: 'calendar',
                  }
                : {
                    step: '3-qadam',
                    title: 'QR suv pasportini tayyorlash',
                    desc: 'Subsidiya va taqdimot uchun rasmiy PDF pasportni tekshiring.',
                    tone: 'border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] text-[var(--season-ink)]',
                    target: 'reports',
                  },
            ];

            return todayCards.map((c) => (
              <button
                key={c.title}
                type="button"
                onClick={() => onNavigate(c.target)}
                className={`text-left rounded-2xl border p-4 hover:-translate-y-0.5 hover:shadow-sm transition-all flex flex-col justify-between gap-2 ${c.tone}`}
              >
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide opacity-75">
                    {c.step}
                  </span>
                  <div className="text-sm font-bold mt-0.5">{c.title}</div>
                  <p className="text-xs opacity-80 mt-1 leading-snug">{c.desc}</p>
                </div>
                <span className="text-xs font-semibold inline-flex items-center gap-1">
                  Ochish <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            ));
          })()}
        </div>
      </section>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#5E7268]">Maydonlar</span>
            <span className="w-8 h-8 rounded-xl bg-lime-100 text-lime-700 flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-bold tabular-nums text-[#11261E]">
            {farmFields.length}
          </div>
          <div className="mt-1 text-xs text-[#6B8075]">Faol dalalar soni</div>
        </div>

        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#5E7268]">Umumiy yer</span>
            <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-bold tabular-nums text-[#11261E]">
            {formatHa(totalArea)} ga
          </div>
          <div className="mt-1 text-xs text-[#6B8075]">Tanlangan xo‘jalik</div>
        </div>

        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#5E7268]">Bugungi suv sarfi</span>
            <span className="w-8 h-8 rounded-xl bg-cyan-100 text-cyan-700 flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-bold tabular-nums text-[#11261E]">
            {Math.round(todayWater).toLocaleString('uz-UZ')} L
          </div>
          <div className="mt-1 text-xs text-[#6B8075]">Qayd etilgan hajm</div>
        </div>

        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#5E7268]">O‘rtacha namlik</span>
            <span className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-bold tabular-nums text-[#11261E]">
            {avgMoisture === null ? '—' : `${avgMoisture}%`}
          </div>
          <div className="mt-1 text-xs text-[#6B8075]">Kuzatuv kiritilgan dalalar</div>
        </div>
      </div>

      {/* Tezkor O'zbekiston agro-modullari */}
      <div className="grid sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('agronomy')}
          className="text-left bg-white border border-[#E2EAE5] hover:border-[#A9CDB7] hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#136F4E]">Sho‘r yuvish va NPK</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-100 text-teal-800 flex items-center justify-center shrink-0">
              <FlaskConical className="w-4 h-4" />
            </span>
          </div>
          <div className="text-sm font-bold text-[#11261E] mt-2">
            EC sho‘rlanish va o‘g‘it me’yori
          </div>
          <div className="text-xs text-[#5E7268] mt-1">
            Sho‘r yuvish suvi (m³/ga) hamda Karbamid/Ammofos/Kaliy hisobi
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('deficit')}
          className="text-left bg-white border border-[#E2EAE5] hover:border-[#E6B88A] hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-orange-700">Suv navbati va defitsit</span>
            <span className="w-8 h-8 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-sm font-bold text-[#11261E] mt-2">
            Tanqislikda ustuvorlik rejasi
          </div>
          <div className="text-xs text-[#5E7268] mt-1">
            Ariq navbati taqvimi va cheklangan suvni dalalarga to‘g‘ri bo‘lish
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('economics')}
          className="text-left bg-white border border-[#E2EAE5] hover:border-[#E5C97B] hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-amber-800">Iqtisodiyot va subsidiya</span>
            <span className="w-8 h-8 rounded-xl bg-yellow-100 text-amber-800 flex items-center justify-center shrink-0">
              <BadgePercent className="w-4 h-4" />
            </span>
          </div>
          <div className="text-sm font-bold text-[#11261E] mt-2">
            Tomchilatib ROI va 1 ga foyda
          </div>
          <div className="text-xs text-[#5E7268] mt-1">
            Davlat subsidiyasi bilan qoplanish muddati va sof foyda tahlili
          </div>
        </button>
      </div>

      {/* Yangi avlod aqlli modullar */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('voiceDiary')}
          className="text-left bg-white border border-[var(--season-border)] hover:border-[var(--season-accent)] hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#135E7A]">Ovozli dala kundaligi</span>
            <span className="w-8 h-8 rounded-xl bg-sky-100 text-[#135E7A] flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </span>
          </div>
          <div className="text-sm font-bold text-[var(--season-ink)] mt-2">
            Gapiring — AI o‘zi yozadi
          </div>
          <div className="text-xs text-[#5E7268] mt-1">
            Namlik, suv kubi va nasos soatini ovoz orqali jurnallarga kiritish
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('simulator')}
          className="text-left bg-white border border-[var(--season-border)] hover:border-indigo-300 hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-700">Mavsum simulyatori</span>
            <span className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
          </div>
          <div className="text-sm font-bold text-[var(--season-ink)] mt-2">
            «Nima bo‘ladi?» tahlili
          </div>
          <div className="text-xs text-[#5E7268] mt-1">
            Suv tanqisligi va issiqlikda hosil hamda foyda o‘zgarishini sinash
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rotation')}
          className="text-left bg-white border border-[var(--season-border)] hover:border-emerald-300 hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-700">3 yillik sevooborot</span>
            <span className="w-8 h-8 rounded-xl bg-lime-100 text-emerald-700 flex items-center justify-center shrink-0">
              <RefreshCw className="w-4 h-4" />
            </span>
          </div>
          <div className="text-sm font-bold text-[var(--season-ink)] mt-2">
            Almashlab ekish rejasi
          </div>
          <div className="text-xs text-[#5E7268] mt-1">
            Tuproqni tiklash, mosh/beda orqali o‘g‘it va suvni tejash
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exchange')}
          className="text-left bg-white border border-[var(--season-border)] hover:border-cyan-300 hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-cyan-800">Suv birjasi va isrof</span>
            <span className="w-8 h-8 rounded-xl bg-sky-100 text-cyan-800 flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </span>
          </div>
          <div className="text-sm font-bold text-[var(--season-ink)] mt-2">
            Navbat almashish xaritasi
          </div>
          <div className="text-xs text-[#5E7268] mt-1">
            Ortiqcha suv soatini berish va avariya nuqtalarini belgilash
          </div>
        </button>
      </div>

      {/* Main 2-column section */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#11261E]">Maydonlar holati</h2>
            <button
              type="button"
              onClick={() => onNavigate('fields')}
              className="text-xs font-semibold text-[#136F4E] hover:underline flex items-center gap-1"
            >
              Barchasi <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {farmFields.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#5E7268] mb-3">
                Tanlangan xo‘jalikka hali dala qo‘shilmagan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('fields')}
                className="px-4 py-2 rounded-xl bg-[#136F4E] text-white text-sm font-semibold"
              >
                Birinchi dalani qo‘shish
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2EF]">
              {farmFields.map((field) => {
                const s = getLatestSensor(data.sensors, field.id);
                const m = s ? s.moisture : 0;
                const statusLabel = !s
                  ? 'Kuzatuv yo‘q'
                  : m < 25
                  ? 'Past namlik'
                  : m > 85
                  ? 'Yuqori namlik'
                  : 'Me’yorida';
                const barColor = !s
                  ? 'bg-neutral-300'
                  : m < 25
                  ? 'bg-red-600'
                  : m > 85
                  ? 'bg-amber-600'
                  : 'bg-[#136F4E]';
                return (
                  <div key={field.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div>
                        <span className="text-sm font-semibold text-[#11261E]">{field.name}</span>
                        <span className="mx-2 text-[#A0B0A7]">·</span>
                        <span className="text-xs text-[#5E7268]">
                          {CROP_NAMES[field.crop]} · {formatHa(field.area)} ga
                        </span>
                      </div>
                      <span className="text-xs font-medium tabular-nums text-[#3C5349]">
                        {s ? `${m}% (${statusLabel})` : statusLabel}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EDF2EF] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${s ? Math.max(4, Math.min(100, m)) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-base font-bold text-[#11261E]">Ogohlantirishlar va tavsiyalar</h2>
            </div>
            <span className="text-xs text-[#6B8075] tabular-nums">{alerts.length} ta</span>
          </div>

          {alerts.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#EEF7F2] border border-[#CFE6D9] text-sm text-[#165B40]">
              Hozircha shoshilinch ogohlantirish yo‘q. Barcha kiritilgan ko‘rsatkichlar me’yorida.
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2EF]">
              {alerts.slice(0, 6).map((a, idx) => (
                <div
                  key={idx}
                  className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          a.level === 'bad' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {a.level === 'bad' ? 'Diqqat' : 'Eslatma'}
                      </span>
                      <span className="text-[#A0B0A7]">·</span>
                      <span className="text-sm font-semibold text-[#11261E]">{a.title}</span>
                    </div>
                    <p className="text-xs text-[#5E7268] mt-1">{a.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(a.target)}
                    className="text-xs font-semibold text-[#136F4E] hover:underline shrink-0"
                  >
                    Ochish
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Water Logs */}
      <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#11261E]">Oxirgi sug‘orish ishlari</h2>
          <button
            type="button"
            onClick={() => onNavigate('irrigation')}
            className="text-xs font-semibold text-[#136F4E] hover:underline"
          >
            Sug‘orish jurnaliga o‘tish
          </button>
        </div>

        {recentLogs.length === 0 ? (
          <p className="text-sm text-[#5E7268] py-4">Hali suv sarfi qayd etilmagan.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[520px]">
              <thead>
                <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                  <th className="py-2.5 pr-4">Sana</th>
                  <th className="py-2.5 pr-4">Dala</th>
                  <th className="py-2.5 pr-4 text-right">Suv hajmi</th>
                  <th className="py-2.5 pl-4">Manba</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F2] text-sm">
                {recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F9FBFA]">
                    <td className="py-2.5 pr-4 tabular-nums text-[#3C5349]">
                      {formatDate(log.date)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-[#11261E]">
                      {fieldMap.get(log.fieldId)?.name || 'O‘chirilgan dala'}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num text-[#11261E]">
                      {Math.round(log.liters).toLocaleString('uz-UZ')} L
                    </td>
                    <td className="py-2.5 pl-4 text-[#5E7268]">{log.source || 'Qo‘lda'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
