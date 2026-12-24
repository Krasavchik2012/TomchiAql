import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  RotateCcw,
  SlidersHorizontal,
  ThermometerSun,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { CROP_NAMES, CropType, Field, SalinityRecord } from '../types';
import { formatHa } from '../lib/geo';
import { useSeason } from './SeasonalProvider';

interface SimulatorViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  salinityRecords: SalinityRecord[];
}

const BASE_CROP_ECON: Record<
  CropType,
  { waterM3Ha: number; yieldTHa: number; priceKg: number; costHa: number; sensitivity: number; alt: string }
> = {
  wheat: {
    waterM3Ha: 4200,
    yieldTHa: 5.8,
    priceKg: 3200,
    costHa: 11000000,
    sensitivity: 0.72,
    alt: 'Mosh yoki kungaboqar (suv kam talab qiladi)',
  },
  cotton: {
    waterM3Ha: 6500,
    yieldTHa: 3.6,
    priceKg: 8200,
    costHa: 18500000,
    sensitivity: 0.95,
    alt: 'Tomchilatib paxta yoki bug‘doy + takroriy mosh',
  },
  maize: {
    waterM3Ha: 5800,
    yieldTHa: 8.5,
    priceKg: 2900,
    costHa: 14500000,
    sensitivity: 0.85,
    alt: 'Jo‘xori (sorgo) yoki kungaboqar',
  },
  tomato: {
    waterM3Ha: 5400,
    yieldTHa: 42,
    priceKg: 3400,
    costHa: 58000000,
    sensitivity: 1.15,
    alt: 'Tomchilatib + mulchalash bilan saqlab qolish',
  },
  rice: {
    waterM3Ha: 14000,
    yieldTHa: 5.2,
    priceKg: 11000,
    costHa: 32000000,
    sensitivity: 1.45,
    alt: 'Suv tanqis yilda bug‘doy + moshga o‘tish tavsiya etiladi',
  },
  orchard: {
    waterM3Ha: 5200,
    yieldTHa: 18,
    priceKg: 6500,
    costHa: 42000000,
    sensitivity: 0.9,
    alt: 'Tomchilatib sug‘orish + qator oralig‘i mulchasi',
  },
  other: {
    waterM3Ha: 5000,
    yieldTHa: 6.0,
    priceKg: 4000,
    costHa: 16000000,
    sensitivity: 0.85,
    alt: 'Qurg‘oqchilikka chidamli dukkakli ekin',
  },
};

type MethodId = 'furrow' | 'sprinkler' | 'drip';

const METHOD_META: Record<MethodId, { label: string; eff: number; pumpFactor: number }> = {
  furrow: { label: 'Egatlab (55%)', eff: 0.55, pumpFactor: 1.0 },
  sprinkler: { label: 'Yomg‘irlatib (75%)', eff: 0.75, pumpFactor: 0.82 },
  drip: { label: 'Tomchilatib (90%)', eff: 0.9, pumpFactor: 0.62 },
};

function fmtMln(uzs: number): string {
  const mln = uzs / 1_000_000;
  return `${mln >= 0 ? '' : '−'}${Math.abs(mln).toFixed(1)} mln so‘m`;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  selectedFarmId,
  farmFields,
  salinityRecords,
}) => {
  const { meta } = useSeason();
  const [waterDeltaPct, setWaterDeltaPct] = useState(0); // -50 to +20
  const [tempDeltaC, setTempDeltaC] = useState(0); // -2 to +5
  const [energyDeltaPct, setEnergyDeltaPct] = useState(0); // -20 to +50
  const [priceDeltaPct, setPriceDeltaPct] = useState(0); // -30 to +30
  const [method, setMethod] = useState<MethodId>('drip');

  const presets = [
    { label: 'Normal yil', w: 0, t: 0, e: 0, p: 0, m: 'drip' as MethodId },
    { label: 'Qurg‘oqchilik (−35% suv, +3°C)', w: -35, t: 3, e: 15, p: 5, m: 'furrow' as MethodId },
    { label: 'Qurg‘oqchilik + Tomchilatib', w: -35, t: 3, e: 15, p: 5, m: 'drip' as MethodId },
    { label: 'Energiya qimmat (+40%)', w: -10, t: 1, e: 40, p: 0, m: 'drip' as MethodId },
  ];

  const simulation = useMemo(() => {
    const activeMethod = METHOD_META[method];
    const etMultiplier = 1 + Math.max(-0.1, tempDeltaC * 0.055);
    const waterSupplyFactor = Math.max(0.3, 1 + waterDeltaPct / 100);
    const energyFactor = Math.max(0.5, 1 + energyDeltaPct / 100);
    const priceFactor = Math.max(0.5, 1 + priceDeltaPct / 100);

    const salinityByField = new Map<string, number>();
    salinityRecords
      .filter((s) => !selectedFarmId || s.farmId === selectedFarmId)
      .forEach((s) => salinityByField.set(s.fieldId, s.ecDsM));

    const sourceFields =
      farmFields.length > 0
        ? farmFields
        : [
            {
              id: 'sim-default-1',
              farmId: 'sim',
              name: 'Namuna dala (Bug‘doy)',
              crop: 'wheat' as CropType,
              area: 2.0,
              geometry: null,
              createdAt: '',
            },
            {
              id: 'sim-default-2',
              farmId: 'sim',
              name: 'Namuna dala (Paxta)',
              crop: 'cotton' as CropType,
              area: 1.5,
              geometry: null,
              createdAt: '',
            },
          ];

    const rows = sourceFields.map((f) => {
      const cfg = BASE_CROP_ECON[f.crop];
      const baseNetWater = cfg.waterM3Ha * f.area;
      const requiredGross = (baseNetWater * etMultiplier) / activeMethod.eff;
      const availableGross = (baseNetWater / 0.55) * waterSupplyFactor * (activeMethod.eff === 0.9 ? 1 : 1);
      // Compare required water against supply normalized to traditional furrow baseline
      const coverage = Math.min(1, availableGross / Math.max(1, requiredGross));
      const deficitPct = Math.max(0, Math.round((1 - coverage) * 100));

      const ec = salinityByField.get(f.id) ?? 2.2;
      const saltPenalty = ec > 4 ? Math.min(0.28, (ec - 4) * 0.045) : 0;
      const heatStress = tempDeltaC > 1.5 ? Math.min(0.2, (tempDeltaC - 1.5) * 0.045 * cfg.sensitivity) : 0;
      const waterYieldFactor = 1 - Math.pow(1 - coverage, 1.15) * cfg.sensitivity * 0.85;
      const yieldPct = Math.max(
        20,
        Math.min(115, Math.round(waterYieldFactor * (1 - saltPenalty) * (1 - heatStress) * 100))
      );

      const expectedRevenue =
        cfg.yieldTHa * (yieldPct / 100) * 1000 * f.area * cfg.priceKg * priceFactor;
      const energyCost =
        (requiredGross * 0.08 * 900) * activeMethod.pumpFactor * energyFactor;
      const baseCost = cfg.costHa * f.area;
      const netProfit = expectedRevenue - baseCost - energyCost;

      // Baseline profit under furrow irrigation for direct comparison
      const furrowGross = (baseNetWater * etMultiplier) / 0.55;
      const furrowCoverage = Math.min(1, availableGross / Math.max(1, furrowGross));
      const furrowYieldFactor = 1 - Math.pow(1 - furrowCoverage, 1.15) * cfg.sensitivity * 0.85;
      const furrowRev =
        cfg.yieldTHa * furrowYieldFactor * (1 - saltPenalty) * (1 - heatStress) * 1000 * f.area * cfg.priceKg * priceFactor;
      const furrowEnergy = furrowGross * 0.08 * 900 * energyFactor;
      const furrowProfit = furrowRev - baseCost - furrowEnergy;

      const risk: 'safe' | 'warn' | 'high' =
        yieldPct >= 82 ? 'safe' : yieldPct >= 62 ? 'warn' : 'high';

      return {
        field: f,
        requiredGross,
        availableGross,
        deficitPct,
        yieldPct,
        netProfit,
        furrowProfit,
        waterSavedM3: Math.max(0, furrowGross - requiredGross),
        risk,
        recommendation: risk === 'safe' ? 'Joriy ekin xavfsiz' : cfg.alt,
      };
    });

    const totalNeed = rows.reduce((s, r) => s + r.requiredGross, 0);
    const totalProfit = rows.reduce((s, r) => s + r.netProfit, 0);
    const totalFurrowProfit = rows.reduce((s, r) => s + r.furrowProfit, 0);
    const avgYieldPct = Math.round(rows.reduce((s, r) => s + r.yieldPct, 0) / rows.length);
    const totalWaterSaved = rows.reduce((s, r) => s + r.waterSavedM3, 0);
    const advantageVsFurrow = totalProfit - totalFurrowProfit;

    return {
      rows,
      totalNeed,
      totalProfit,
      avgYieldPct,
      totalWaterSaved,
      advantageVsFurrow,
      isSample: farmFields.length === 0,
    };
  }, [farmFields, salinityRecords, selectedFarmId, waterDeltaPct, tempDeltaC, energyDeltaPct, priceDeltaPct, method]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--season-ink)]">
            «Nima bo‘ladi?» mavsum simulyatori
          </h1>
          <p className="text-sm text-[#5E7268] mt-0.5">
            Suv tanqisligi, issiqlik yoki energiya narxi o‘zgarganda dalalaringiz va foydangizga
            qanday ta’sir qilishini bir soniyada sinab ko‘ring.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setWaterDeltaPct(0);
            setTempDeltaC(0);
            setEnergyDeltaPct(0);
            setPriceDeltaPct(0);
            setMethod('drip');
          }}
          className="px-3 py-2 rounded-xl border border-[var(--season-border)] bg-white hover:bg-[var(--season-surface-soft)] text-xs font-semibold text-[#3C5349] flex items-center gap-1.5 self-start whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Tiklash
        </button>
      </div>

      {/* Scenario presets */}
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setWaterDeltaPct(p.w);
              setTempDeltaC(p.t);
              setEnergyDeltaPct(p.e);
              setPriceDeltaPct(p.p);
              setMethod(p.m);
            }}
            className="px-3.5 py-2 rounded-xl border border-[var(--season-border)] bg-white hover:bg-[var(--season-accent-soft)] hover:border-[var(--season-border-strong)] text-xs font-semibold text-[var(--season-ink)] transition-colors whitespace-nowrap"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Controls + Live KPIs */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-white border border-[var(--season-border)] rounded-2xl p-5 space-y-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4" style={{ color: meta.accentHex }} />
            <h2 className="text-base font-bold text-[var(--season-ink)]">Ssenariy sozlamalari</h2>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#3C5349]">Suv limiti o‘zgarishi</span>
                <span
                  className={`font-mono-num ${
                    waterDeltaPct < 0 ? 'text-red-700' : 'text-[var(--season-accent)]'
                  }`}
                >
                  {waterDeltaPct > 0 ? '+' : ''}
                  {waterDeltaPct}%
                </span>
              </div>
              <input
                type="range"
                min={-50}
                max={20}
                step={5}
                value={waterDeltaPct}
                onChange={(e) => setWaterDeltaPct(Number(e.target.value))}
                className="w-full accent-[#135E7A]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#3C5349]">Mavsumiy harorat siljishi</span>
                <span
                  className={`font-mono-num ${
                    tempDeltaC >= 2 ? 'text-orange-700' : 'text-[var(--season-ink)]'
                  }`}
                >
                  {tempDeltaC > 0 ? '+' : ''}
                  {tempDeltaC}°C
                </span>
              </div>
              <input
                type="range"
                min={-2}
                max={5}
                step={0.5}
                value={tempDeltaC}
                onChange={(e) => setTempDeltaC(Number(e.target.value))}
                className="w-full accent-[#C26D1F]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#3C5349]">Elektr / dizel narxi</span>
                <span className="font-mono-num text-[var(--season-ink)]">
                  {energyDeltaPct > 0 ? '+' : ''}
                  {energyDeltaPct}%
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={50}
                step={5}
                value={energyDeltaPct}
                onChange={(e) => setEnergyDeltaPct(Number(e.target.value))}
                className="w-full accent-[#135E7A]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#3C5349]">Hosil bozor narxi</span>
                <span className="font-mono-num text-[var(--season-ink)]">
                  {priceDeltaPct > 0 ? '+' : ''}
                  {priceDeltaPct}%
                </span>
              </div>
              <input
                type="range"
                min={-30}
                max={30}
                step={5}
                value={priceDeltaPct}
                onChange={(e) => setPriceDeltaPct(Number(e.target.value))}
                className="w-full accent-[#136F4E]"
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="text-xs font-semibold text-[#3C5349]">Sug‘orish usuli</div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--season-surface-soft)] border border-[var(--season-border)]">
                {(['furrow', 'sprinkler', 'drip'] as MethodId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMethod(id)}
                    className={`py-2 px-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      method === id
                        ? 'text-white shadow-xs'
                        : 'text-[#496157] hover:text-[var(--season-ink)]'
                    }`}
                    style={method === id ? { backgroundColor: meta.accentHex } : undefined}
                  >
                    {METHOD_META[id].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {simulation.isSample && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Hozircha dala kiritilmagani uchun shartli misol (Bug‘doy 2 ga + Paxta 1.5 ga)
              asosida hisoblanmoqda.
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5E7268]">Kutilayotgan sof foyda</span>
                {simulation.totalProfit >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-700" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-red-600" />
                )}
              </div>
              <div
                className={`mt-2 text-2xl font-bold font-mono-num ${
                  simulation.totalProfit >= 0 ? 'text-[var(--season-ink)]' : 'text-red-700'
                }`}
              >
                {fmtMln(simulation.totalProfit)}
              </div>
              <div className="mt-1 text-xs text-[#6B8075]">
                O‘rtacha hosildorlik: <strong className="tabular-nums">{simulation.avgYieldPct}%</strong>
              </div>
            </div>

            <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5E7268]">
                  Egatlab usulga nisbatan afzallik
                </span>
                <Droplets className="w-4 h-4 text-cyan-700" />
              </div>
              <div
                className="mt-2 text-2xl font-bold font-mono-num"
                style={{ color: simulation.advantageVsFurrow > 0 ? meta.accentHex : undefined }}
              >
                {simulation.advantageVsFurrow >= 0 ? '+' : ''}
                {fmtMln(simulation.advantageVsFurrow)}
              </div>
              <div className="mt-1 text-xs text-[#6B8075] tabular-nums">
                Tejalgan suv: <strong>{Math.round(simulation.totalWaterSaved).toLocaleString('uz-UZ')} m³</strong>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[var(--season-ink)]">
                Dalalar kesimida ta’sir va tavsiya
              </h2>
              <span className="text-xs text-[#6B8075] tabular-nums flex items-center gap-1">
                <ThermometerSun className="w-3.5 h-3.5" />
                Jami suv: {Math.round(simulation.totalNeed).toLocaleString('uz-UZ')} m³
              </span>
            </div>

            <div className="divide-y divide-[var(--season-border)]">
              {simulation.rows.map((r) => (
                <div key={r.field.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {r.risk === 'safe' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : r.risk === 'warn' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                      )}
                      <span className="text-sm font-bold text-[var(--season-ink)]">{r.field.name}</span>
                      <span className="text-xs text-[#6B8075]">
                        {CROP_NAMES[r.field.crop]} · {formatHa(r.field.area)} ga
                      </span>
                    </div>
                    <div className="text-xs font-mono-num font-semibold text-[var(--season-ink)]">
                      Hosil: {r.yieldPct}% · {fmtMln(r.netProfit)}
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--season-surface-soft)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        r.risk === 'safe'
                          ? 'bg-emerald-600'
                          : r.risk === 'warn'
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                      }`}
                      style={{ width: `${Math.min(100, r.yieldPct)}%` }}
                    />
                  </div>
                  <div className="text-xs text-[#496157]">
                    <strong>Tavsiya:</strong> {r.recommendation}
                    {r.deficitPct > 0 ? ` (suv taqchilligi: ${r.deficitPct}%)` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
