import React, { useEffect, useState } from 'react';
import {
  CROP_NAMES,
  FertilityLevel,
  Field,
  GROWTH_STAGE_LABELS,
  GrowthStage,
  IrrigationSchedule,
  NpkRecord,
  SalinityRecord,
  SoilTexture,
} from '../types';
import {
  calcLeachingPlan,
  calcNpkPlan,
  getDefaultTargetYield,
} from '../lib/agronomy';
import { formatDate, formatHa, uid } from '../lib/geo';
import { AlertTriangle, CalendarPlus, Droplets, FlaskConical, Save, Trash2 } from 'lucide-react';

interface AgronomyViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  salinityRecords: SalinityRecord[];
  npkRecords: NpkRecord[];
  onSaveSalinity: (rec: SalinityRecord) => void;
  onDeleteSalinity: (id: string) => void;
  onSaveNpk: (rec: NpkRecord) => void;
  onDeleteNpk: (id: string) => void;
  onCreateScheduleFromLeach: (schedule: IrrigationSchedule) => void;
  onNotify: (msg: string) => void;
}

const TEXTURE_LABELS: Record<SoilTexture, string> = {
  sandy: 'Yengil / qumloq tuproq',
  loam: 'O‘rtacha qumoq tuproq',
  clay: 'Og‘ir soz tuproq',
};

const FERTILITY_LABELS: Record<FertilityLevel, string> = {
  low: 'Past ta’minlangan',
  medium: 'O‘rta ta’minlangan',
  high: 'Yuqori ta’minlangan',
};

export const AgronomyView: React.FC<AgronomyViewProps> = ({
  selectedFarmId,
  farmFields,
  salinityRecords,
  npkRecords,
  onSaveSalinity,
  onDeleteSalinity,
  onSaveNpk,
  onDeleteNpk,
  onCreateScheduleFromLeach,
  onNotify,
}) => {
  const [tab, setTab] = useState<'salinity' | 'npk'>('salinity');
  const [fieldId, setFieldId] = useState(farmFields[0]?.id || '');

  // Salinity inputs
  const [ecDsM, setEcDsM] = useState('5.2');
  const [texture, setTexture] = useState<SoilTexture>('loam');
  const [gwDepth, setGwDepth] = useState('2.0');

  // NPK inputs
  const [stage, setStage] = useState<GrowthStage>('development');
  const [targetYield, setTargetYield] = useState('6.0');
  const [soilN, setSoilN] = useState<FertilityLevel>('medium');
  const [soilP, setSoilP] = useState<FertilityLevel>('medium');
  const [soilK, setSoilK] = useState<FertilityLevel>('medium');
  const [fertigation, setFertigation] = useState(true);

  useEffect(() => {
    if (!farmFields.some((f) => f.id === fieldId)) {
      setFieldId(farmFields[0]?.id || '');
    }
  }, [farmFields, fieldId]);

  const activeField = farmFields.find((f) => f.id === fieldId);

  useEffect(() => {
    if (activeField) {
      setTargetYield(String(getDefaultTargetYield(activeField.crop)));
    }
  }, [activeField?.id, activeField?.crop]);

  const leachCalc = activeField
    ? calcLeachingPlan({
        ecDsM: Number(ecDsM) || 0,
        areaHa: activeField.area,
        crop: activeField.crop,
        texture,
        groundwaterDepthM: Number(gwDepth) || 2,
      })
    : null;

  const npkCalc = activeField
    ? calcNpkPlan({
        crop: activeField.crop,
        areaHa: activeField.area,
        stage,
        targetYieldTPerHa: Number(targetYield) || 5,
        soilN,
        soilP,
        soilK,
        fertigation,
      })
    : null;

  const farmSalinity = salinityRecords
    .filter((r) => r.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const farmNpk = npkRecords
    .filter((r) => r.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  function handleSaveSalinity() {
    if (!selectedFarmId || !activeField || !leachCalc) {
      onNotify('Avval xo‘jalik va dala tanlang.');
      return;
    }
    onSaveSalinity({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: activeField.id,
      fieldName: activeField.name,
      crop: activeField.crop,
      area: activeField.area,
      ecDsM: Number(ecDsM) || 0,
      texture,
      groundwaterDepthM: Number(gwDepth) || 2,
      leachNormM3PerHa: leachCalc.leachNormM3PerHa,
      totalLeachM3: leachCalc.totalLeachM3,
      cycles: leachCalc.cycles,
      salinityLabel: leachCalc.salinityLabel,
      createdAt: new Date().toISOString(),
    });
    onNotify('Sho‘rlanish va yuvish hisobi saqlandi.');
  }

  function handleAddLeachSchedule() {
    if (!selectedFarmId || !activeField || !leachCalc || leachCalc.totalLeachM3 <= 0) {
      onNotify('Sho‘r yuvish suvi me’yori 0 dan katta bo‘lishi kerak.');
      return;
    }
    const perCycleMm = Math.round(leachCalc.depthMm / Math.max(1, leachCalc.cycles));
    const perCycleLiters = Math.round((leachCalc.totalLeachM3 / Math.max(1, leachCalc.cycles)) * 1000);
    const tomorrow = new Date(Date.now() + 86400000);
    tomorrow.setHours(6, 0, 0, 0);

    onCreateScheduleFromLeach({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: activeField.id,
      mm: perCycleMm,
      liters: perCycleLiters,
      when: tomorrow.toISOString(),
      status: 'planned',
    });
    onNotify(`${activeField.name} uchun 1-bosqich sho‘r yuvish sug‘orish rejasiga qo‘shildi.`);
  }

  function handleSaveNpk() {
    if (!selectedFarmId || !activeField || !npkCalc) {
      onNotify('Avval xo‘jalik va dala tanlang.');
      return;
    }
    onSaveNpk({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: activeField.id,
      fieldName: activeField.name,
      crop: activeField.crop,
      area: activeField.area,
      stage,
      targetYieldTPerHa: Number(targetYield) || 5,
      fertigation,
      pureNPerHa: npkCalc.pureNPerHa,
      purePPerHa: npkCalc.purePPerHa,
      pureKPerHa: npkCalc.pureKPerHa,
      totalUreaKg: npkCalc.totalUreaKg,
      totalAmmophosKg: npkCalc.totalAmmophosKg,
      totalPotashKg: npkCalc.totalPotashKg,
      createdAt: new Date().toISOString(),
    });
    onNotify('NPK o‘g‘itlash rejasi saqlandi.');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Sho‘r yuvish va NPK o‘g‘itlash</h1>
          <p className="text-sm text-[#5E7268]">
            O‘zbekiston sho‘rlangan yerlari uchun suv me’yori va mineral o‘g‘itlarning aniq balansi
          </p>
        </div>

        <div className="inline-flex p-1 bg-[#E9F0EC] rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab('salinity')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'salinity'
                ? 'bg-white text-[#11261E] shadow-sm'
                : 'text-[#4B6358] hover:text-[#11261E]'
            }`}
          >
            <Droplets className="w-3.5 h-3.5 text-[#136F4E]" />
            Sho‘r yuvish (EC)
          </button>
          <button
            type="button"
            onClick={() => setTab('npk')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'npk'
                ? 'bg-white text-[#11261E] shadow-sm'
                : 'text-[#4B6358] hover:text-[#11261E]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 text-[#136F4E]" />
            NPK o‘g‘itlash
          </button>
        </div>
      </div>

      {farmFields.length === 0 ? (
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-8 text-center text-sm text-[#5E7268]">
          Hisob-kitob uchun avval “Dalalar va ekinlar” bo‘limida kamida bitta dala yarating.
        </div>
      ) : tab === 'salinity' ? (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-bold text-[#11261E]">Tuproq sho‘rlanishi parametrlari</h2>

              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Dala</label>
                <select
                  value={fieldId}
                  onChange={(e) => setFieldId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
                >
                  {farmFields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {CROP_NAMES[f.crop]} · {formatHa(f.area)} ga
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#3C5349]">
                    Sho‘rlanish darajasi — EC (dS/m)
                  </label>
                  <span className="text-xs font-mono-num font-bold text-[#136F4E]">{ecDsM} dS/m</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="20"
                  step="0.1"
                  value={ecDsM}
                  onChange={(e) => setEcDsM(e.target.value)}
                  className="w-full accent-[#136F4E]"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    { label: 'Kuchsiz (3.0)', val: '3.0' },
                    { label: 'O‘rtacha (5.5)', val: '5.5' },
                    { label: 'Kuchli (10.5)', val: '10.5' },
                    { label: 'Sho‘rxok (17.0)', val: '17.0' },
                  ].map((p) => (
                    <button
                      key={p.val}
                      type="button"
                      onClick={() => setEcDsM(p.val)}
                      className="px-2.5 py-1 rounded-lg border border-[#DCE5DF] bg-[#FAFDFB] hover:bg-[#EDF6F1] text-[11px] font-medium text-[#2A4237]"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Tuproq tarkibi
                  </label>
                  <select
                    value={texture}
                    onChange={(e) => setTexture(e.target.value as SoilTexture)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
                  >
                    {Object.entries(TEXTURE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Sizot suv chuqurligi (m)
                  </label>
                  <input
                    type="number"
                    min="0.4"
                    max="10"
                    step="0.1"
                    value={gwDepth}
                    onChange={(e) => setGwDepth(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveSalinity}
                  className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Save className="w-4 h-4" />
                  Hisobni saqlash
                </button>
                {leachCalc && leachCalc.totalLeachM3 > 0 && (
                  <button
                    type="button"
                    onClick={handleAddLeachSchedule}
                    className="px-4 py-2.5 rounded-xl bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] border border-[#D4E0D9] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="w-4 h-4 text-[#136F4E]" />
                    Yuvishni rejaga qo‘shish
                  </button>
                )}
              </div>
            </div>

            {leachCalc && activeField && (
              <div className="lg:col-span-7 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#5E7268]">
                      {activeField.name} · {CROP_NAMES[activeField.crop]} · {formatHa(activeField.area)} ga
                    </div>
                    <h2 className="text-xl font-bold text-[#11261E] mt-1">
                      {leachCalc.salinityLabel}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#5E7268]">Ekin chidamliligi</div>
                    <div className="text-xs font-semibold text-[#11261E] mt-0.5">
                      {leachCalc.cropToleranceLabel} (max {leachCalc.cropThresholdEc} dS/m)
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Yuvish me’yori</div>
                    <div className="text-lg font-bold font-mono-num text-[#136F4E] mt-1">
                      {leachCalc.leachNormM3PerHa.toLocaleString('uz-UZ')} m³/ga
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Jami suv hajmi</div>
                    <div className="text-lg font-bold font-mono-num text-[#11261E] mt-1">
                      {leachCalc.totalLeachM3.toLocaleString('uz-UZ')} m³
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Suv qatlami</div>
                    <div className="text-lg font-bold font-mono-num text-[#11261E] mt-1">
                      {leachCalc.depthMm} mm
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Bo‘lib yuvish</div>
                    <div className="text-lg font-bold font-mono-num text-[#11261E] mt-1">
                      {leachCalc.cycles === 0 ? 'Shart emas' : `${leachCalc.cycles} marta`}
                    </div>
                  </div>
                </div>

                {leachCalc.drainageWarning && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <span>{leachCalc.drainageWarning}</span>
                  </div>
                )}

                {leachCalc.cropWarning && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>{leachCalc.cropWarning}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#EDF2EF] space-y-2">
                  <div className="text-xs font-semibold text-[#3C5349]">Agrotexnik tavsiyalar</div>
                  <ul className="space-y-1.5 text-sm text-[#223B31]">
                    {leachCalc.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-[#136F4E] font-bold">·</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#11261E] mb-4">Saqlangan sho‘rlanish tahlillari</h2>
            {farmSalinity.length === 0 ? (
              <p className="text-sm text-[#5E7268] py-4">Hali sho‘rlanish hisobi saqlanmagan.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                      <th className="py-2 pr-3">Sana</th>
                      <th className="py-2 pr-3">Dala</th>
                      <th className="py-2 pr-3">Holat</th>
                      <th className="py-2 pr-3 text-right">EC (dS/m)</th>
                      <th className="py-2 pr-3 text-right">Me’yor (m³/ga)</th>
                      <th className="py-2 pr-3 text-right">Jami (m³)</th>
                      <th className="py-2 pl-3 text-right">O‘chirish</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F2] text-sm">
                    {farmSalinity.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3 text-xs tabular-nums text-[#5E7268]">
                          {formatDate(r.createdAt)}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-[#11261E]">{r.fieldName}</td>
                        <td className="py-2.5 pr-3 text-xs text-[#3C5349]">{r.salinityLabel}</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{r.ecDsM.toFixed(1)}</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">
                          {r.leachNormM3PerHa.toLocaleString('uz-UZ')}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-[#136F4E]">
                          {r.totalLeachM3.toLocaleString('uz-UZ')}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteSalinity(r.id);
                              onNotify('Yozuv o‘chirildi.');
                            }}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                            aria-label="O‘chirish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-bold text-[#11261E]">O‘g‘itlash parametrlarini kiriting</h2>

              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Dala</label>
                <select
                  value={fieldId}
                  onChange={(e) => setFieldId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
                >
                  {farmFields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {CROP_NAMES[f.crop]} · {formatHa(f.area)} ga
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    O‘sish bosqichi
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as GrowthStage)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
                  >
                    {Object.entries(GROWTH_STAGE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Reja hosildorlik (t/ga)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    max="150"
                    step="0.5"
                    value={targetYield}
                    onChange={(e) => setTargetYield(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5349] mb-1">Tuproq Azot (N)</label>
                  <select
                    value={soilN}
                    onChange={(e) => setSoilN(e.target.value as FertilityLevel)}
                    className="w-full px-2 py-2 rounded-xl border border-[#D4E0D9] text-xs bg-white"
                  >
                    {Object.entries(FERTILITY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl.split(' ')[0]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5349] mb-1">Fosfor (P)</label>
                  <select
                    value={soilP}
                    onChange={(e) => setSoilP(e.target.value as FertilityLevel)}
                    className="w-full px-2 py-2 rounded-xl border border-[#D4E0D9] text-xs bg-white"
                  >
                    {Object.entries(FERTILITY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl.split(' ')[0]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C5349] mb-1">Kaliy (K)</label>
                  <select
                    value={soilK}
                    onChange={(e) => setSoilK(e.target.value as FertilityLevel)}
                    className="w-full px-2 py-2 rounded-xl border border-[#D4E0D9] text-xs bg-white"
                  >
                    {Object.entries(FERTILITY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl.split(' ')[0]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F4F8F5] border border-[#DCE5DF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={fertigation}
                  onChange={(e) => setFertigation(e.target.checked)}
                  className="w-4 h-4 accent-[#136F4E]"
                />
                <span className="text-xs font-medium text-[#11261E]">
                  Tomchilatib o‘g‘itlash (fertigatsiya) — o‘g‘it samaradorligini +22% oshiradi
                </span>
              </label>

              <button
                type="button"
                onClick={handleSaveNpk}
                className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" />
                NPK rejasini saqlash
              </button>
            </div>

            {npkCalc && activeField && (
              <div className="lg:col-span-7 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-5">
                <div>
                  <div className="text-xs text-[#5E7268]">
                    {activeField.name} · {CROP_NAMES[activeField.crop]} · {formatHa(activeField.area)} ga
                  </div>
                  <h2 className="text-lg font-bold text-[#11261E] mt-1">
                    Joriy bosqich uchun sof modda va tayyor o‘g‘it me’yori
                  </h2>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Azot (N)</div>
                    <div className="text-xl font-bold font-mono-num text-[#136F4E] mt-1">
                      {npkCalc.pureNPerHa} kg/ga
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Fosfor (P₂O₅)</div>
                    <div className="text-xl font-bold font-mono-num text-[#11261E] mt-1">
                      {npkCalc.purePPerHa} kg/ga
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                    <div className="text-xs text-[#5E7268]">Kaliy (K₂O)</div>
                    <div className="text-xl font-bold font-mono-num text-[#11261E] mt-1">
                      {npkCalc.pureKPerHa} kg/ga
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[480px]">
                    <thead>
                      <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                        <th className="py-2 pr-3">Mineral o‘g‘it turi</th>
                        <th className="py-2 pr-3 text-right">1 gektarga</th>
                        <th className="py-2 pr-3 text-right">Butun dalaga ({formatHa(activeField.area)} ga)</th>
                        <th className="py-2 pl-3 text-right">50 kg qop</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F4F2] text-sm">
                      <tr>
                        <td className="py-2.5 pr-3 font-medium text-[#11261E]">Karbamid (46% N)</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{npkCalc.ureaKgPerHa} kg</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-[#136F4E]">
                          {npkCalc.totalUreaKg.toLocaleString('uz-UZ')} kg
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono-num">{npkCalc.bagsUrea} qop</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-3 text-[#3C5349]">Yoki Ammiakli selitra (34% N)</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{npkCalc.nitrateKgPerHa} kg</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">
                          {Math.round(npkCalc.nitrateKgPerHa * activeField.area).toLocaleString('uz-UZ')} kg
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono-num">
                          {Math.ceil((npkCalc.nitrateKgPerHa * activeField.area) / 50)} qop
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-3 font-medium text-[#11261E]">Ammofos (12:52)</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{npkCalc.ammophosKgPerHa} kg</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-[#136F4E]">
                          {npkCalc.totalAmmophosKg.toLocaleString('uz-UZ')} kg
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono-num">{npkCalc.bagsAmmophos} qop</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-3 font-medium text-[#11261E]">Kaliy xlorid (60% K₂O)</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{npkCalc.potashKgPerHa} kg</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-[#136F4E]">
                          {npkCalc.totalPotashKg.toLocaleString('uz-UZ')} kg
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono-num">{npkCalc.bagsPotash} qop</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="p-3.5 rounded-xl bg-[#EEF7F2] border border-[#CFE6D9] text-xs text-[#165B40] space-y-1">
                  <div>
                    <strong>Bosqich izohi:</strong> {npkCalc.stageTip}
                  </div>
                  {fertigation && npkCalc.fertigationSavingKg > 0 && (
                    <div>
                      Fertigatsiya orqali sochma usulga nisbatan taxminan{' '}
                      <strong className="font-mono-num">{npkCalc.fertigationSavingKg} kg</strong> o‘g‘it
                      tejalmoqda.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#11261E] mb-4">Saqlangan o‘g‘itlash rejalari</h2>
            {farmNpk.length === 0 ? (
              <p className="text-sm text-[#5E7268] py-4">Hali NPK rejasi saqlanmagan.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                      <th className="py-2 pr-3">Sana</th>
                      <th className="py-2 pr-3">Dala</th>
                      <th className="py-2 pr-3">Bosqich</th>
                      <th className="py-2 pr-3 text-right">Karbamid</th>
                      <th className="py-2 pr-3 text-right">Ammofos</th>
                      <th className="py-2 pr-3 text-right">Kaliy</th>
                      <th className="py-2 pl-3 text-right">O‘chirish</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F2] text-sm">
                    {farmNpk.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3 text-xs tabular-nums text-[#5E7268]">
                          {formatDate(r.createdAt)}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-[#11261E]">{r.fieldName}</td>
                        <td className="py-2.5 pr-3 text-xs text-[#3C5349]">
                          {GROWTH_STAGE_LABELS[r.stage]}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{r.totalUreaKg} kg</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{r.totalAmmophosKg} kg</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{r.totalPotashKg} kg</td>
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteNpk(r.id);
                              onNotify('NPK yozuvi o‘chirildi.');
                            }}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                            aria-label="O‘chirish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
