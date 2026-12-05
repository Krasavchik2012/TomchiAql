import React, { useEffect, useState } from 'react';
import {
  CalcRun,
  CROP_STAGE_KC,
  Farm,
  Field,
  GROWTH_STAGE_LABELS,
  GrowthStage,
  IRRIGATION_METHODS,
  IrrigationSchedule,
  WeatherResponse,
} from '../types';
import { formatHa, uid } from '../lib/geo';
import { CalendarPlus, CloudSun } from 'lucide-react';

interface PlannerViewProps {
  selectedFarmId: string | null;
  currentFarm: Farm | undefined;
  farmFields: Field[];
  weather: WeatherResponse | null;
  onWeatherLoaded: (w: WeatherResponse) => void;
  onSaveCalcRun: (run: CalcRun) => void;
  onCreateScheduleFromPlan: (schedule: IrrigationSchedule) => void;
  onNotify: (msg: string) => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  selectedFarmId,
  currentFarm,
  farmFields,
  weather,
  onWeatherLoaded,
  onSaveCalcRun,
  onCreateScheduleFromPlan,
  onNotify,
}) => {
  const [fieldId, setFieldId] = useState(farmFields[0]?.id || '');
  const [stage, setStage] = useState<GrowthStage>('mid');
  const [methodId, setMethodId] = useState('drip');
  const [et0, setEt0] = useState('5.2');
  const [kc, setKc] = useState('1.15');
  const [rain, setRain] = useState('0');
  const [efficiency, setEfficiency] = useState('90');
  const [baseline, setBaseline] = useState('');
  const [fetchingWeather, setFetchingWeather] = useState(false);

  useEffect(() => {
    if (!farmFields.some((f) => f.id === fieldId)) {
      setFieldId(farmFields[0]?.id || '');
    }
  }, [farmFields, fieldId]);

  const activeField = farmFields.find((f) => f.id === fieldId);

  // Sync Kc when field or growth stage changes
  useEffect(() => {
    if (activeField) {
      const nextKc = CROP_STAGE_KC[activeField.crop]?.[stage] ?? 1.0;
      setKc(nextKc.toFixed(2));
    }
  }, [activeField?.id, activeField?.crop, stage]);

  function handleMethodChange(nextId: string) {
    setMethodId(nextId);
    const m = IRRIGATION_METHODS.find((x) => x.id === nextId);
    if (m && nextId !== 'custom') {
      setEfficiency(String(m.efficiency));
    }
  }

  async function handleFetchWeatherEt0() {
    if (weather?.daily?.et0_fao_evapotranspiration?.[0] !== undefined) {
      const val = weather.daily.et0_fao_evapotranspiration[0];
      const precip = weather.daily.precipitation_sum?.[0] ?? 0;
      setEt0(Number(val).toFixed(1));
      setRain(Number(precip).toFixed(1));
      onNotify('Bugungi ET₀ va yog‘in qiymati ob-havodan olindi.');
      return;
    }

    if (!currentFarm) {
      onNotify('Avval xo‘jalik va koordinatalarni kiriting.');
      return;
    }

    setFetchingWeather(true);
    try {
      const res = await fetch(
        `/api/weather?lat=${encodeURIComponent(currentFarm.lat)}&lon=${encodeURIComponent(
          currentFarm.lon
        )}`
      );
      if (!res.ok) throw new Error('Ob-havo ma’lumotini olib bo‘lmadi');
      const w = (await res.json()) as WeatherResponse;
      onWeatherLoaded(w);
      const val = w.daily?.et0_fao_evapotranspiration?.[0];
      const precip = w.daily?.precipitation_sum?.[0] ?? 0;
      if (val !== undefined) {
        setEt0(Number(val).toFixed(1));
        setRain(Number(precip).toFixed(1));
        onNotify('ET₀ va yog‘in real ob-havodan yangilandi.');
      } else {
        onNotify('Ob-havo yuklandi, lekin ET₀ qiymati topilmadi.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Ob-havo yuklashda xatolik.');
    } finally {
      setFetchingWeather(false);
    }
  }

  const nEt0 = Number(et0);
  const nKc = Number(kc);
  const nRain = Number(rain) || 0;
  const nEff = Number(efficiency) / 100;
  const valid =
    Boolean(activeField) &&
    Number.isFinite(nEt0) &&
    nEt0 >= 0 &&
    Number.isFinite(nKc) &&
    nKc > 0 &&
    Number.isFinite(nEff) &&
    nEff > 0 &&
    nEff <= 1;

  const etc = valid ? nEt0 * nKc : 0;
  const net = valid ? Math.max(0, etc - nRain) : 0;
  const grossMm = valid ? net / nEff : 0;
  const volumeM3 = valid && activeField ? grossMm * activeField.area * 10 : 0;
  const liters = volumeM3 * 1000;

  const hasBaseline = baseline.trim() !== '' && Number.isFinite(Number(baseline)) && Number(baseline) >= 0;
  const baselineM3 = hasBaseline ? Number(baseline) : null;
  const deltaM3 = baselineM3 !== null ? baselineM3 - volumeM3 : null;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || !activeField || !selectedFarmId) {
      onNotify('Dala va hisob qiymatlarini tekshiring.');
      return;
    }

    onSaveCalcRun({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: activeField.id,
      fieldName: activeField.name,
      crop: activeField.crop,
      area: activeField.area,
      et0: nEt0,
      kc: nKc,
      rain: nRain,
      efficiency: nEff * 100,
      etc,
      net,
      grossMm,
      volumeM3,
      liters,
      baselineM3,
      potentialSavingM3: deltaM3 !== null ? Math.max(0, deltaM3) : null,
      deltaM3,
      createdAt: new Date().toISOString(),
    });
    onNotify('Hisob-kitob saqlandi.');
  }

  function handleSendToSchedule() {
    if (!valid || !activeField || !selectedFarmId || grossMm <= 0) {
      onNotify('Rejaga o‘tkazish uchun sug‘orish qatlami 0 dan katta bo‘lishi kerak.');
      return;
    }
    const tomorrow = new Date(Date.now() + 86400000);
    tomorrow.setHours(6, 0, 0, 0);
    onCreateScheduleFromPlan({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: activeField.id,
      mm: Number(grossMm.toFixed(1)),
      liters: Math.round(liters),
      when: tomorrow.toISOString(),
      status: 'planned',
    });
    onNotify(`${activeField.name} uchun ertangi sug‘orish rejasi qo‘shildi.`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Aqlli suv hisoblagich</h1>
          <p className="text-sm text-[#5E7268]">
            Ob-havo (ET₀), ekin rivojlanish bosqichi (Kc) va sug‘orish usuli bo‘yicha shaffof hisob
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">Sug‘orish ehtiyojini hisoblash</h2>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Dala</label>
            <select
              value={fieldId}
              onChange={(e) => setFieldId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
            >
              {farmFields.length === 0 ? (
                <option value="">Avval dala qo‘shing</option>
              ) : (
                farmFields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} · {formatHa(f.area)} ga
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Ekin rivojlanish bosqichi
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as GrowthStage)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
              >
                {Object.entries(GROWTH_STAGE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Sug‘orish usuli
              </label>
              <select
                value={methodId}
                onChange={(e) => handleMethodChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
              >
                {IRRIGATION_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                ET₀ — bug‘lanish (mm/kun)
              </label>
              <input
                type="number"
                min="0"
                max="20"
                step="0.1"
                required
                value={et0}
                onChange={(e) => setEt0(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Ekin koeffitsiyenti (Kc)
              </label>
              <input
                type="number"
                min="0.1"
                max="2.5"
                step="0.01"
                required
                value={kc}
                onChange={(e) => setKc(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Foydali yog‘in (mm)
              </label>
              <input
                type="number"
                min="0"
                max="150"
                step="0.1"
                value={rain}
                onChange={(e) => setRain(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Sug‘orish samaradorligi (%)
              </label>
              <input
                type="number"
                min="10"
                max="100"
                step="1"
                required
                value={efficiency}
                onChange={(e) => {
                  setMethodId('custom');
                  setEfficiency(e.target.value);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Amaldagi usul bo‘yicha reja (m³) — solishtirish uchun (ixtiyoriy)
            </label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={baseline}
              onChange={(e) => setBaseline(e.target.value)}
              placeholder="Masalan: 150"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={!valid}
              className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              Hisoblash va saqlash
            </button>
            <button
              type="button"
              disabled={fetchingWeather}
              onClick={handleFetchWeatherEt0}
              className="px-4 py-2.5 rounded-xl bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] border border-[#D4E0D9] text-sm font-semibold flex items-center gap-1.5 transition-colors"
            >
              <CloudSun className="w-4 h-4 text-[#136F4E]" />
              {fetchingWeather ? 'Yuklanmoqda…' : 'Ob-havodan ET₀ olish'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-6 space-y-5">
          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-[#11261E]">Hisob natijasi</h2>

            {!valid || !activeField ? (
              <p className="text-sm text-[#5E7268] py-6">
                Avval xo‘jalikka dala qo‘shing va parametrlarni tekshiring.
              </p>
            ) : (
              <>
                <div>
                  <div className="text-xs text-[#5E7268]">
                    {activeField.name} · {formatHa(activeField.area)} ga
                  </div>
                  <div className="text-3xl font-bold font-mono-num text-[#136F4E] mt-1">
                    {volumeM3.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })} m³
                  </div>
                  <div className="text-sm text-[#5E7268] tabular-nums">
                    {Math.round(liters).toLocaleString('uz-UZ')} litr (yalpi suv hajmi)
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">ETc</div>
                    <div className="text-base font-bold font-mono-num mt-0.5">
                      {etc.toFixed(2)} mm
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Netto ehtiyoj</div>
                    <div className="text-base font-bold font-mono-num mt-0.5">
                      {net.toFixed(2)} mm
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Yalpi qatlam</div>
                    <div className="text-base font-bold font-mono-num mt-0.5">
                      {grossMm.toFixed(2)} mm
                    </div>
                  </div>
                </div>

                {deltaM3 !== null && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs ${
                      deltaM3 >= 0
                        ? 'bg-[#EEF7F2] border-[#CFE6D9] text-[#165B40]'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    {deltaM3 >= 0 ? (
                      <span>
                        Amaldagi rejaga nisbatan ehtimoliy tejam:{' '}
                        <strong className="font-mono-num">{deltaM3.toFixed(2)} m³</strong>. Bu
                        rejalashtirish bo‘yicha nazariy solishtirishdir.
                      </span>
                    ) : (
                      <span>
                        Hisoblangan ehtiyoj amaldagi rejadan{' '}
                        <strong className="font-mono-num">{Math.abs(deltaM3).toFixed(2)} m³</strong>{' '}
                        ko‘p. Sug‘orish samaradorligi va dala holatini tekshiring.
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSendToSchedule}
                  disabled={grossMm <= 0}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#136F4E] text-[#136F4E] hover:bg-[#F0F9F5] text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                >
                  <CalendarPlus className="w-4 h-4" />
                  Ushbu hisobni ertangi sug‘orish rejasiga qo‘shish
                </button>
              </>
            )}
          </div>

          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#11261E]">Hisoblash formulasi</h3>
            <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-dashed border-[#A9CDB7] font-mono text-xs leading-7 text-[#1B5940]">
              ETc = ET₀ × Kc
              <br />
              Netto suv qatlami = max(0, ETc − foydali yog‘in)
              <br />
              Yalpi suv hajmi (m³) = netto qatlam (mm) × maydon (ga) × 10 ÷ samaradorlik
            </div>
            <p className="text-xs text-[#6B8075]">
              1 mm suv qatlami 1 gektar maydonda 10 m³ (10 000 litr) suvga teng.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
