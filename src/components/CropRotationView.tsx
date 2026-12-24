import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  FlaskConical,
  RefreshCw,
  Save,
  Sprout,
} from 'lucide-react';
import {
  CROP_NAMES,
  CropRotationPlan,
  CropType,
  Field,
  RotationCropId,
  SalinityRecord,
} from '../types';
import { formatHa, uid } from '../lib/geo';
import { useSeason } from './SeasonalProvider';

const ROTATION_CROPS: Record<
  RotationCropId,
  {
    label: string;
    family: 'grain' | 'fiber' | 'legume' | 'oil' | 'veg' | 'orchard';
    nEffect: number; // soil nitrogen delta
    waterM3Ha: number;
    saltTolerance: 'low' | 'medium' | 'high';
    note: string;
  }
> = {
  wheat: {
    label: 'Bug‘doy',
    family: 'grain',
    nEffect: -6,
    waterM3Ha: 4200,
    saltTolerance: 'medium',
    note: 'Hosilidan keyin takroriy mosh ekish uchun qulay.',
  },
  cotton: {
    label: 'Paxta',
    family: 'fiber',
    nEffect: -14,
    waterM3Ha: 6500,
    saltTolerance: 'high',
    note: 'Sho‘rga chidamli, ammo har yili ekilsa tuproqni charchatadi.',
  },
  maize: {
    label: 'Makkajo‘xori',
    family: 'grain',
    nEffect: -10,
    waterM3Ha: 5800,
    saltTolerance: 'medium',
    note: 'Yem-xashak va don uchun yuqori mahsuldorlik beradi.',
  },
  tomato: {
    label: 'Pomidor / Sabzavot',
    family: 'veg',
    nEffect: -12,
    waterM3Ha: 5400,
    saltTolerance: 'low',
    note: 'Shirin tuproq va tomchilatib sug‘orishni yaxshi ko‘radi.',
  },
  rice: {
    label: 'Sholi',
    family: 'grain',
    nEffect: -8,
    waterM3Ha: 14000,
    saltTolerance: 'medium',
    note: 'Juda ko‘p suv talab qiladi, tanqis yillarda tavsiya etilmaydi.',
  },
  orchard: {
    label: 'Bog‘',
    family: 'orchard',
    nEffect: -4,
    waterM3Ha: 5200,
    saltTolerance: 'medium',
    note: 'Ko‘p yillik; qator orasiga beda yoki mosh ekish foydali.',
  },
  mungbean: {
    label: 'Mosh (dukkakli)',
    family: 'legume',
    nEffect: +16,
    waterM3Ha: 3100,
    saltTolerance: 'medium',
    note: 'Tuproqni tabiiy azot bilan boyitadi va suvni 2× tejaydi.',
  },
  alfalfa: {
    label: 'Beda (ko‘p yillik)',
    family: 'legume',
    nEffect: +22,
    waterM3Ha: 4800,
    saltTolerance: 'high',
    note: 'Sho‘r yerni tiklaydi va o‘g‘it xarajatini 25% gacha kamaytiradi.',
  },
  sunflower: {
    label: 'Kungaboqar',
    family: 'oil',
    nEffect: -5,
    waterM3Ha: 3800,
    saltTolerance: 'high',
    note: 'Qurg‘oqchilik va sho‘rga chidamli moyli ekin.',
  },
  other: {
    label: 'Boshqa ekin',
    family: 'veg',
    nEffect: -6,
    waterM3Ha: 4800,
    saltTolerance: 'medium',
    note: 'Almashlab ekish zanjirida oraliq ekin sifatida.',
  },
};

function suggestSequence(baseCrop: CropType, ec: number): [RotationCropId, RotationCropId, RotationCropId] {
  if (ec >= 5) {
    return ['alfalfa', 'cotton', 'mungbean'];
  }
  if (baseCrop === 'cotton') return ['wheat', 'mungbean', 'cotton'];
  if (baseCrop === 'wheat') return ['mungbean', 'sunflower', 'wheat'];
  if (baseCrop === 'rice') return ['mungbean', 'wheat', 'sunflower'];
  if (baseCrop === 'tomato') return ['wheat', 'mungbean', 'maize'];
  if (baseCrop === 'maize') return ['alfalfa', 'wheat', 'maize'];
  return ['mungbean', 'wheat', 'sunflower'];
}

function evaluatePlan(
  baseCrop: CropType,
  areaHa: number,
  ec: number,
  crops: [RotationCropId, RotationCropId, RotationCropId]
) {
  const fullSeq: RotationCropId[] = [baseCrop, ...crops];
  let repeatPenalty = 0;
  let legumeBonus = 0;
  let saltWarnings: string[] = [];

  for (let i = 1; i < fullSeq.length; i++) {
    const prev = ROTATION_CROPS[fullSeq[i - 1]];
    const curr = ROTATION_CROPS[fullSeq[i]];
    if (fullSeq[i] === fullSeq[i - 1] && curr.family !== 'orchard' && fullSeq[i] !== 'alfalfa') {
      repeatPenalty += 12;
    } else if (prev.family === curr.family && curr.family !== 'legume' && curr.family !== 'orchard') {
      repeatPenalty += 6;
    }
    if (curr.family === 'legume') legumeBonus += 14;
    if (ec >= 4.5 && curr.saltTolerance === 'low') {
      saltWarnings.push(`${curr.label} sho‘rlangan yerda (EC ${ec}) qiynalishi mumkin.`);
    }
  }

  const netSoilEffect = crops.reduce((s, c) => s + ROTATION_CROPS[c].nEffect, 0);
  const soilScoreDelta = Math.max(-35, Math.min(40, Math.round(netSoilEffect + legumeBonus - repeatPenalty)));
  const fertilizerSavingPercent = Math.max(0, Math.min(35, Math.round(legumeBonus * 0.9 - repeatPenalty * 0.4)));
  const monocultureWater = ROTATION_CROPS[baseCrop].waterM3Ha * 3 * areaHa;
  const planWater = crops.reduce((s, c) => s + ROTATION_CROPS[c].waterM3Ha * areaHa, 0);
  const waterSavingM3 = Math.round(monocultureWater - planWater);

  return { soilScoreDelta, fertilizerSavingPercent, waterSavingM3, saltWarnings, repeatPenalty };
}

interface CropRotationViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  salinityRecords: SalinityRecord[];
  rotationPlans: CropRotationPlan[];
  onSavePlan: (plan: CropRotationPlan) => void;
  onNotify: (msg: string) => void;
}

export const CropRotationView: React.FC<CropRotationViewProps> = ({
  selectedFarmId,
  farmFields,
  salinityRecords,
  rotationPlans,
  onSavePlan,
  onNotify,
}) => {
  const { meta } = useSeason();
  const baseYear = new Date().getFullYear() + 1;
  const [selectedFieldId, setSelectedFieldId] = useState<string>(farmFields[0]?.id || '');

  const field = farmFields.find((f) => f.id === selectedFieldId) || farmFields[0];
  const ec = useMemo(() => {
    if (!field) return 0;
    const recs = salinityRecords.filter((s) => s.fieldId === field.id);
    return recs[recs.length - 1]?.ecDsM ?? 0;
  }, [field, salinityRecords]);

  const savedForField = field ? rotationPlans.find((p) => p.fieldId === field.id) : undefined;
  const defaultSeq = useMemo<[RotationCropId, RotationCropId, RotationCropId]>(
    () => (field ? suggestSequence(field.crop, ec) : ['mungbean', 'wheat', 'sunflower']),
    [field?.id, field?.crop, ec]
  );

  const [seqByField, setSeqByField] = useState<
    Record<string, [RotationCropId, RotationCropId, RotationCropId]>
  >({});

  const currentSeq: [RotationCropId, RotationCropId, RotationCropId] = field
    ? seqByField[field.id] ||
      (savedForField?.years.length === 3
        ? [
            savedForField.years[0].crop,
            savedForField.years[1].crop,
            savedForField.years[2].crop,
          ]
        : defaultSeq)
    : ['mungbean', 'wheat', 'sunflower'];

  const score = useMemo(
    () => (field ? evaluatePlan(field.crop, field.area, ec, currentSeq) : null),
    [field, ec, currentSeq]
  );

  function updateYear(idx: 0 | 1 | 2, crop: RotationCropId) {
    if (!field) return;
    const next: [RotationCropId, RotationCropId, RotationCropId] = [...currentSeq] as [
      RotationCropId,
      RotationCropId,
      RotationCropId,
    ];
    next[idx] = crop;
    setSeqByField((prev) => ({ ...prev, [field.id]: next }));
  }

  function applyAutoSuggestion() {
    if (!field) return;
    setSeqByField((prev) => ({ ...prev, [field.id]: suggestSequence(field.crop, ec) }));
    onNotify('Tuproq va sho‘rlanishga mos optimal 3 yillik reja tuzildi.');
  }

  function handleSave() {
    if (!field || !selectedFarmId || !score) return;
    const plan: CropRotationPlan = {
      id: savedForField?.id || uid(),
      farmId: selectedFarmId,
      fieldId: field.id,
      fieldName: field.name,
      areaHa: field.area,
      baseCrop: field.crop,
      years: [0, 1, 2].map((i) => ({
        year: baseYear + i,
        crop: currentSeq[i],
        reason: ROTATION_CROPS[currentSeq[i]].note,
      })),
      soilScoreDelta: score.soilScoreDelta,
      fertilizerSavingPercent: score.fertilizerSavingPercent,
      waterSavingM3: score.waterSavingM3,
      updatedAt: new Date().toISOString(),
    };
    onSavePlan(plan);
    onNotify(`${field.name} uchun 3 yillik almashlab ekish rejasi saqlandi.`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--season-ink)]">
          3 yillik almashlab ekish (sevooborot)
        </h1>
        <p className="text-sm text-[#5E7268] mt-0.5">
          Bitta ekinni ketma-ket ekib tuproqni charchatmaslik uchun dukkakli va sho‘rga chidamli
          ekinlar bilan o‘g‘it hamda suv tejaydigan 3 yillik reja tuzing.
        </p>
      </div>

      {!field ? (
        <div className="bg-white border border-[var(--season-border)] rounded-2xl p-8 text-center text-sm text-[#5E7268]">
          Almashlab ekish rejasini tuzish uchun avval «Dalalar va ekinlar» bo‘limida kamida bitta
          dala yarating.
        </div>
      ) : (
        <>
          {/* Field picker + actions */}
          <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={field.id}
                onChange={(e) => setSelectedFieldId(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] text-sm font-semibold focus:outline-none"
              >
                {farmFields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({CROP_NAMES[f.crop]} · {formatHa(f.area)} ga)
                  </option>
                ))}
              </select>
              <span className="text-xs text-[#5E7268] tabular-nums">
                Joriy ekin: <strong className="text-[var(--season-ink)]">{CROP_NAMES[field.crop]}</strong>
                {ec > 0 ? ` · EC: ${ec} dS/m` : ''}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={applyAutoSuggestion}
                className="px-3.5 py-2 rounded-xl border border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                style={{ color: meta.accentHex }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Optimal reja
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap hover:brightness-95"
                style={{ backgroundColor: meta.accentHex }}
              >
                <Save className="w-3.5 h-3.5" />
                Rejani saqlash
              </button>
            </div>
          </div>

          {/* 3-year interactive timeline */}
          <div className="grid md:grid-cols-3 gap-4">
            {([0, 1, 2] as const).map((i) => {
              const info = ROTATION_CROPS[currentSeq[i]];
              return (
                <div
                  key={i}
                  className="bg-white border border-[var(--season-border)] rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-sm font-extrabold font-mono-num"
                      style={{ color: meta.accentHex }}
                    >
                      {baseYear + i}-yil
                    </span>
                    <span className="text-[11px] font-semibold text-[#5E7268]">
                      {info.family === 'legume' ? 'Tuproqni boyitadi' : info.saltTolerance === 'high' ? 'Sho‘rga chidamli' : 'Asosiy ekin'}
                    </span>
                  </div>

                  <select
                    value={currentSeq[i]}
                    onChange={(e) => updateYear(i, e.target.value as RotationCropId)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] text-sm font-semibold focus:outline-none"
                  >
                    {(Object.keys(ROTATION_CROPS) as RotationCropId[]).map((cid) => (
                      <option key={cid} value={cid}>
                        {ROTATION_CROPS[cid].label}
                      </option>
                    ))}
                  </select>

                  <p className="text-xs text-[#496157] leading-relaxed">{info.note}</p>

                  <div className="pt-2 border-t border-[var(--season-border)] flex items-center justify-between text-[11px] text-[#5E7268] tabular-nums">
                    <span>Azot ta’siri: {info.nEffect >= 0 ? `+${info.nEffect}` : info.nEffect}</span>
                    <span>{info.waterM3Ha.toLocaleString('uz-UZ')} m³/ga</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Evaluation KPIs */}
          {score && (
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5E7268]">Tuproq unumdorligi</span>
                  <Sprout className="w-4 h-4 text-emerald-700" />
                </div>
                <div
                  className={`mt-2 text-2xl font-bold font-mono-num ${
                    score.soilScoreDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {score.soilScoreDelta >= 0 ? '+' : ''}
                  {score.soilScoreDelta} ball
                </div>
                <div className="mt-1 text-xs text-[#6B8075]">
                  {score.repeatPenalty > 0
                    ? 'Bir xil ekin takrori kamaytirilsa oshadi'
                    : 'Ajoyib almashlab ekish zanjiri'}
                </div>
              </div>

              <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5E7268]">Azotli o‘g‘it tejami</span>
                  <FlaskConical className="w-4 h-4 text-teal-700" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--season-ink)]">
                  ~{score.fertilizerSavingPercent}%
                </div>
                <div className="mt-1 text-xs text-[#6B8075]">
                  Dukkakli ekinlar hisobiga
                </div>
              </div>

              <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5E7268]">3 yillik suv farqi</span>
                  <Droplets className="w-4 h-4 text-cyan-700" />
                </div>
                <div
                  className={`mt-2 text-2xl font-bold font-mono-num ${
                    score.waterSavingM3 >= 0 ? 'text-cyan-700' : 'text-amber-700'
                  }`}
                >
                  {score.waterSavingM3 >= 0 ? '−' : '+'}
                  {Math.abs(score.waterSavingM3).toLocaleString('uz-UZ')} m³
                </div>
                <div className="mt-1 text-xs text-[#6B8075]">
                  Bir xil ekin ekishga nisbatan
                </div>
              </div>
            </div>
          )}

          {score && score.saltWarnings.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              {score.saltWarnings.map((w, idx) => (
                <div key={idx}>• {w}</div>
              ))}
            </div>
          )}

          {/* Saved plans list */}
          {rotationPlans.length > 0 && (
            <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-[var(--season-ink)]">
                Saqlangan rejalar ({rotationPlans.length})
              </h2>
              <div className="divide-y divide-[var(--season-border)]">
                {rotationPlans.map((p) => (
                  <div
                    key={p.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span className="font-bold text-[var(--season-ink)]">{p.fieldName}:</span>
                      <span className="text-[#496157]">
                        {p.years.map((y) => `${y.year} ${ROTATION_CROPS[y.crop].label}`).join(' → ')}
                      </span>
                    </div>
                    <span className="text-xs font-mono-num text-[#5E7268]">
                      O‘g‘it tejami ~{p.fertilizerSavingPercent}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
