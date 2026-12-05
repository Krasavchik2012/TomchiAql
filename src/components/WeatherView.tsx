import React, { useEffect, useMemo, useState } from 'react';
import { Farm, WeatherResponse } from '../types';
import { analyzeWeatherHazards } from '../lib/agronomy';
import {
  AlertTriangle,
  CloudRain,
  Droplets,
  Flame,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Thermometer,
  Wind,
} from 'lucide-react';

interface WeatherViewProps {
  currentFarm: Farm | undefined;
  weather: WeatherResponse | null;
  onWeatherLoaded: (w: WeatherResponse) => void;
}

const HAZARD_PLAYBOOKS: {
  id: 'frost' | 'garmsel' | 'wind';
  title: string;
  trigger: string;
  steps: string[];
}[] = [
  {
    id: 'frost',
    title: 'Bahorgi ayoz (+2°C va past)',
    trigger: 'Tungi / tonggi harorat +2°C dan pasayganda',
    steps: [
      'Quyosh botishidan oldin qator oralarini yengil namlovchi sug‘oring — ho‘l tuproq tunda issiqlik chiqarib havo haroratini 1–2°C baland ushlab turadi.',
      'Bog‘ va tokzorlarda shamol esadigan tomondan nam xashak yoki shox-shabba bilan tutatish (tutun pardasi) tashkil qiling.',
      'Ertagi sabzavot va ko‘chatlarni agro-tola (spandbond) yoki plyonka bilan yoping.',
      'Sovuqdan keyin ekin stressdan chiqishi uchun bargdan aminokislota yoki kaliyli oziqlantirish bering.',
    ],
  },
  {
    id: 'garmsel',
    title: 'Yozgi garmsel (+36°C va quruq shamol)',
    trigger: 'Harorat ≥ 36°C va havo namligi ≤ 28% / shamol ≥ 18 km/s',
    steps: [
      'Sug‘orishni faqat kechqurun (19:00 dan keyin) yoki erta tongda (07:00 gacha) amalga oshiring.',
      'Issiq tik paytda yomg‘irlatib sug‘orish yoki bargdan kimyoviy ishlov berishni to‘xtating — tomchilar bargni kuydiradi.',
      'Tomchilatib sug‘orishda kunlik me’yorni 2 ta qisqa impulsga bo‘lib bering (ildiz zonasida doimiy salqin namlik).',
      'Qator oralarini somon/mulcha bilan yopish tuproq bug‘lanishini 30% gacha kamaytiradi.',
    ],
  },
  {
    id: 'wind',
    title: 'Kuchli shamol / chang bo‘roni (≥ 35 km/s)',
    trigger: 'Shamol tezligi 35 km/s dan oshganda',
    steps: [
      'Issiqxona fortochkalarini yoping va plyonka mahkamlagichlarini ko‘zdan kechiring.',
      'Yomg‘irlatib sug‘orish sprinklerlarini o‘chiring (suvning 40% gacha qismini shamol uchirib ketadi).',
      'Kuchli chang bo‘ronidan so‘ng barg ustidagi changni yuvish uchun kechqurun yengil yuvuvchi purkash foydali.',
    ],
  },
];

export const WeatherView: React.FC<WeatherViewProps> = ({
  currentFarm,
  weather,
  onWeatherLoaded,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playbookTab, setPlaybookTab] = useState<'frost' | 'garmsel' | 'wind'>('frost');

  async function fetchWeather() {
    if (!currentFarm) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/weather?lat=${encodeURIComponent(currentFarm.lat)}&lon=${encodeURIComponent(
          currentFarm.lon
        )}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ob-havo yuklanmadi');
      onWeatherLoaded(data as WeatherResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Internet yoki koordinatalarni tekshiring.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (currentFarm && !weather && !loading) {
      fetchWeather();
    }
  }, [currentFarm?.id]);

  const hazards = useMemo(() => analyzeWeatherHazards(weather), [weather]);
  const daily = weather?.daily;
  const days = daily?.time || [];
  const activePlaybook = HAZARD_PLAYBOOKS.find((p) => p.id === playbookTab) || HAZARD_PLAYBOOKS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Ob-havo va agro-xavflar</h1>
          <p className="text-sm text-[#5E7268]">
            7 kunlik ET₀ prognozi hamda ayoz, garmsel va kuchli shamoldan barvaqt ogohlantirish
          </p>
        </div>
        <button
          type="button"
          disabled={!currentFarm || loading}
          onClick={fetchWeather}
          className="px-4 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Yuklanmoqda…' : 'Yangilash'}
        </button>
      </div>

      {!currentFarm ? (
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-8 text-center text-sm text-[#5E7268]">
          Ob-havo olish uchun avval “Xo‘jaliklar” bo‘limida xo‘jalik va koordinatalarni kiriting.
        </div>
      ) : error ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-800">
          {error}
        </div>
      ) : !weather ? (
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-8 text-center text-sm text-[#5E7268]">
          Ob-havo ma’lumotlari yuklanmoqda…
        </div>
      ) : (
        <>
          {/* Ayoz / Garmsel / Shamol ogohlantirishlari */}
          {hazards.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#EEF7F2] border border-[#CFE6D9] flex items-center gap-3 text-sm text-[#165B40]">
              <ShieldCheck className="w-5 h-5 text-[#136F4E] shrink-0" />
              <span>
                Yaqin 7 kun ichida ushbu xo‘jalik hududida ayoz (≤2°C), garmsel (≥36°C) yoki xavfli
                shamol prognoz qilinmadi.
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {hazards.map((h) => {
                const Icon =
                  h.kind === 'frost' ? Snowflake : h.kind === 'garmsel' ? Flame : Wind;
                const tone =
                  h.severity === 'high'
                    ? 'bg-red-50 border-red-200 text-red-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950';
                return (
                  <div key={h.id} className={`rounded-2xl border p-5 space-y-2.5 ${tone}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-base">
                        <Icon className="w-5 h-5 shrink-0" />
                        <span>{h.title}</span>
                      </div>
                      <span className="text-xs font-semibold tabular-nums">
                        {h.whenLabel} · {h.severity === 'high' ? 'Yuqori xavf' : 'Ogohlantirish'}
                      </span>
                    </div>
                    <p className="text-xs opacity-90">{h.detail}</p>
                    <ul className="space-y-1 text-xs pt-1">
                      {h.actions.map((a, idx) => (
                        <li key={idx}>· {a}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}

          {/* Joriy ob-havo */}
          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-6">
            <div className="text-xs text-[#5E7268] mb-2">
              {currentFarm.name} · {currentFarm.location || `${currentFarm.lat}, ${currentFarm.lon}`}
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="text-4xl font-bold font-mono-num text-[#11261E]">
                  {Math.round(weather.current.temperature_2m)}°C
                </div>
                <div className="text-sm text-[#5E7268] mt-1">Hozirgi havo harorati</div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 max-w-2xl">
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="flex items-center gap-1.5 text-xs text-[#5E7268]">
                    <Droplets className="w-3.5 h-3.5 text-[#136F4E]" /> Namlik
                  </div>
                  <div className="text-lg font-bold font-mono-num mt-1">
                    {weather.current.relative_humidity_2m}%
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="flex items-center gap-1.5 text-xs text-[#5E7268]">
                    <CloudRain className="w-3.5 h-3.5 text-[#136F4E]" /> Yog‘in
                  </div>
                  <div className="text-lg font-bold font-mono-num mt-1">
                    {weather.current.precipitation} mm
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="flex items-center gap-1.5 text-xs text-[#5E7268]">
                    <Wind className="w-3.5 h-3.5 text-[#136F4E]" /> Shamol
                  </div>
                  <div className="text-lg font-bold font-mono-num mt-1">
                    {weather.current.wind_speed_10m} km/s
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="flex items-center gap-1.5 text-xs text-[#5E7268]">
                    <Thermometer className="w-3.5 h-3.5 text-[#136F4E]" /> Bugungi ET₀
                  </div>
                  <div className="text-lg font-bold font-mono-num mt-1 text-[#136F4E]">
                    {daily?.et0_fao_evapotranspiration?.[0] ?? '—'} mm
                  </div>
                </div>
              </div>
            </div>
          </div>

          {days.length > 0 && (
            <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
              <h2 className="text-base font-bold text-[#11261E] mb-4">7 kunlik agronomik prognoz</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[620px]">
                  <thead>
                    <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                      <th className="py-2.5 pr-3">Sana</th>
                      <th className="py-2.5 pr-3 text-right">Min / Max (°C)</th>
                      <th className="py-2.5 pr-3 text-right">Yog‘in ehtimoli</th>
                      <th className="py-2.5 pr-3 text-right">Yog‘in</th>
                      <th className="py-2.5 pr-3 text-right">Max shamol</th>
                      <th className="py-2.5 pl-3 text-right">ET₀ (kunlik)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F2] text-sm">
                    {days.map((day, idx) => {
                      const tMin = daily?.temperature_2m_min?.[idx] ?? 0;
                      const tMax = daily?.temperature_2m_max?.[idx] ?? 0;
                      const wMax = daily?.wind_speed_10m_max?.[idx];
                      return (
                        <tr key={day} className="hover:bg-[#F9FBFA]">
                          <td className="py-2.5 pr-3 font-medium text-[#11261E] tabular-nums">
                            {new Date(day).toLocaleDateString('uz-UZ', {
                              weekday: 'short',
                              day: '2-digit',
                              month: 'short',
                            })}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">
                            <span className={tMin <= 2 ? 'text-blue-700 font-bold' : ''}>
                              {Math.round(tMin)}°
                            </span>{' '}
                            /{' '}
                            <span className={tMax >= 36 ? 'text-red-700 font-bold' : ''}>
                              {Math.round(tMax)}°
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">
                            {daily?.precipitation_probability_max?.[idx] ?? 0}%
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">
                            {daily?.precipitation_sum?.[idx] ?? 0} mm
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">
                            {wMax !== undefined ? `${Math.round(wMax)} km/s` : '—'}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono-num font-semibold text-[#136F4E]">
                            {daily?.et0_fao_evapotranspiration?.[idx] ?? '—'} mm
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Favqulodda iqlim xavflariga tayyorgarlik qo'llanmasi */}
          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#136F4E]" />
                <h2 className="text-base font-bold text-[#11261E]">
                  Favqulodda iqlim chora-tadbirlari qo‘llanmasi
                </h2>
              </div>
              <div className="inline-flex p-1 bg-[#E9F0EC] rounded-xl self-start sm:self-auto">
                {HAZARD_PLAYBOOKS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlaybookTab(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      playbookTab === p.id
                        ? 'bg-white text-[#11261E] shadow-sm'
                        : 'text-[#4B6358] hover:text-[#11261E]'
                    }`}
                  >
                    {p.id === 'frost' ? 'Ayoz' : p.id === 'garmsel' ? 'Garmsel' : 'Shamol'}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs text-[#5E7268]">
              <strong>Mezon:</strong> {activePlaybook.trigger}
            </div>

            <ul className="space-y-2 text-sm text-[#223B31]">
              {activePlaybook.steps.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono-num text-xs font-bold text-[#136F4E] mt-0.5">
                    0{idx + 1}.
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
};
