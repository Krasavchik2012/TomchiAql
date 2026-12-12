import React, { useEffect, useState } from 'react';
import { CROP_NAMES, EconomicPlan, Field, PumpExpenseLog } from '../types';
import { calcDripRoi, getDefaultTargetYield } from '../lib/agronomy';
import { formatDate, formatHa, uid } from '../lib/geo';
import { BadgePercent, Coins, FileCheck2, Save, Trash2, Zap } from 'lucide-react';

interface EconomicsViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  economicPlans: EconomicPlan[];
  pumpExpenses: PumpExpenseLog[];
  onSavePlan: (plan: EconomicPlan) => void;
  onDeletePlan: (id: string) => void;
  onAddPumpExpense: (exp: PumpExpenseLog) => void;
  onDeletePumpExpense: (id: string) => void;
  onNotify: (msg: string) => void;
}

function fmtUzs(val: number): string {
  return `${Math.round(val).toLocaleString('uz-UZ')} so‘m`;
}

export const EconomicsView: React.FC<EconomicsViewProps> = ({
  selectedFarmId,
  farmFields,
  economicPlans,
  pumpExpenses,
  onSavePlan,
  onDeletePlan,
  onAddPumpExpense,
  onDeletePumpExpense,
  onNotify,
}) => {
  const [tab, setTab] = useState<'roi' | 'unit' | 'pump'>('roi');
  const [fieldId, setFieldId] = useState(farmFields[0]?.id || '');

  // ROI & Subsidiya inputs
  const [areaInput, setAreaInput] = useState('2.4');
  const [capexPerHaMln, setCapexPerHaMln] = useState('24');
  const [subsidyPerHaMln, setSubsidyPerHaMln] = useState('12');
  const [waterSavedM3Ha, setWaterSavedM3Ha] = useState('3200');
  const [pumpCostM3, setPumpCostM3] = useState('450');
  const [fertSavedPct, setFertSavedPct] = useState('25');
  const [baseFertMln, setBaseFertMln] = useState('5.5');
  const [yieldBoostMln, setYieldBoostMln] = useState('9.0');

  // 1 gektarlik foyda (Unit-ekonomika) inputs
  const [targetYield, setTargetYield] = useState('6.0');
  const [marketPrice, setMarketPrice] = useState('3800');
  const [seedCostMln, setSeedCostMln] = useState('2.8');
  const [fertCostMln, setFertCostMln] = useState('5.2');
  const [waterCostMln, setWaterCostMln] = useState('2.4');
  const [mechCostMln, setMechCostMln] = useState('4.5');
  const [laborCostMln, setLaborCostMln] = useState('6.0');

  // Nasos va energiya xarajatlari inputs
  const [pumpType, setPumpType] = useState<'electric' | 'diesel'>('electric');
  const [pumpHours, setPumpHours] = useState('8');
  const [pumpRate, setPumpRate] = useState('15');
  const [pumpUnitPrice, setPumpUnitPrice] = useState('900');
  const [pumpWaterM3, setPumpWaterM3] = useState('320');
  const [pumpDate, setPumpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pumpNotes, setPumpNotes] = useState('');

  useEffect(() => {
    if (!farmFields.some((f) => f.id === fieldId)) {
      setFieldId(farmFields[0]?.id || '');
    }
  }, [farmFields, fieldId]);

  const activeField = farmFields.find((f) => f.id === fieldId);

  useEffect(() => {
    if (activeField) {
      setAreaInput(String(activeField.area));
      setTargetYield(String(getDefaultTargetYield(activeField.crop)));
      if (activeField.crop === 'cotton') setMarketPrice('8500');
      else if (activeField.crop === 'wheat') setMarketPrice('3400');
      else if (activeField.crop === 'tomato') setMarketPrice('3500');
      else if (activeField.crop === 'orchard') setMarketPrice('9000');
    }
  }, [activeField?.id, activeField?.crop, activeField?.area]);

  const area = Math.max(0.1, Number(areaInput) || 1);

  const roi = calcDripRoi({
    areaHa: area,
    capexPerHaMln: Number(capexPerHaMln) || 0,
    subsidyPerHaMln: Number(subsidyPerHaMln) || 0,
    waterSavedM3PerHaYr: Number(waterSavedM3Ha) || 0,
    pumpCostPerM3Uzs: Number(pumpCostM3) || 0,
    fertSavedPct: Number(fertSavedPct) || 0,
    baseFertSpendPerHaMln: Number(baseFertMln) || 0,
    extraYieldRevenuePerHaMln: Number(yieldBoostMln) || 0,
  });

  // Unit economics calculations
  const costPerHaUzs =
    ((Number(seedCostMln) || 0) +
      (Number(fertCostMln) || 0) +
      (Number(waterCostMln) || 0) +
      (Number(mechCostMln) || 0) +
      (Number(laborCostMln) || 0)) *
    1_000_000;
  const totalCostUzs = costPerHaUzs * area;
  const totalYieldKg = (Number(targetYield) || 0) * 1000 * area;
  const revenueUzs = totalYieldKg * (Number(marketPrice) || 0);
  const netProfitUzs = revenueUzs - totalCostUzs;
  const unitCostPerKg = totalYieldKg > 0 ? totalCostUzs / totalYieldKg : 0;
  const marginPct = revenueUzs > 0 ? Math.round((netProfitUzs / revenueUzs) * 100) : 0;

  const farmPlans = economicPlans
    .filter((p) => p.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  function handleSaveScenario() {
    if (!selectedFarmId) {
      onNotify('Avval xo‘jalik yarating.');
      return;
    }
    onSavePlan({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: activeField?.id || 'custom',
      fieldName: activeField?.name || `Maydon (${formatHa(area)} ga)`,
      crop: activeField?.crop || 'other',
      area,
      targetYieldTPerHa: Number(targetYield) || 0,
      marketPricePerKg: Number(marketPrice) || 0,
      totalCostUzs: Math.round(totalCostUzs),
      revenueUzs: Math.round(revenueUzs),
      netProfitUzs: Math.round(netProfitUzs),
      subsidyUzs: Math.round(roi.subsidyUzs),
      roiMonths: roi.roiMonths,
      createdAt: new Date().toISOString(),
    });
    onNotify('Iqtisodiy hisob-kitob saqlandi.');
  }

  const farmPumpLogs = pumpExpenses
    .filter((p) => p.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));

  const pumpHoursNum = Math.max(0.1, Number(pumpHours) || 0);
  const pumpRateNum = Math.max(0, Number(pumpRate) || 0);
  const pumpUnitPriceNum = Math.max(0, Number(pumpUnitPrice) || 0);
  const pumpWaterNum = Math.max(0, Number(pumpWaterM3) || 0);
  const pumpTotalCost = Math.round(pumpHoursNum * pumpRateNum * pumpUnitPriceNum);
  const pumpCostPerHa = Math.round(pumpTotalCost / area);
  const pumpCostPerM3 = pumpWaterNum > 0 ? Math.round(pumpTotalCost / pumpWaterNum) : 0;

  const totalPumpSpent = farmPumpLogs.reduce((s, p) => s + (p.totalCostUzs || 0), 0);
  const totalPumpHours = farmPumpLogs.reduce((s, p) => s + (p.hours || 0), 0);
  const totalPumpWater = farmPumpLogs.reduce((s, p) => s + (p.waterVolumeM3 || 0), 0);

  function handleSavePumpExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId) {
      onNotify('Avval xo‘jalik yarating.');
      return;
    }
    onAddPumpExpense({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: activeField?.id || 'custom',
      fieldName: activeField?.name || `Maydon (${formatHa(area)} ga)`,
      areaHa: area,
      pumpType,
      hours: pumpHoursNum,
      ratePerHr: pumpRateNum,
      unitPriceUzs: pumpUnitPriceNum,
      waterVolumeM3: pumpWaterNum,
      totalCostUzs: pumpTotalCost,
      costPerHaUzs: pumpCostPerHa,
      date: pumpDate,
      notes: pumpNotes.trim(),
    });
    setPumpNotes('');
    onNotify('Nasos xarajati jurnalga saqlandi.');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Iqtisodiyot, ROI va subsidiya</h1>
          <p className="text-sm text-[#5E7268]">
            Tomchilatib sug‘orish ROI, 1 gektardan sof foyda hamda nasos elektr/yoqilg‘i sarfi
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 bg-[#E9F0EC] rounded-xl self-start sm:self-auto gap-1">
          <button
            type="button"
            onClick={() => setTab('roi')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'roi'
                ? 'bg-white text-[#11261E] shadow-sm'
                : 'text-[#4B6358] hover:text-[#11261E]'
            }`}
          >
            <BadgePercent className="w-3.5 h-3.5 text-[#136F4E]" />
            ROI va subsidiya
          </button>
          <button
            type="button"
            onClick={() => setTab('unit')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'unit'
                ? 'bg-white text-[#11261E] shadow-sm'
                : 'text-[#4B6358] hover:text-[#11261E]'
            }`}
          >
            <Coins className="w-3.5 h-3.5 text-[#136F4E]" />
            1 ga foyda
          </button>
          <button
            type="button"
            onClick={() => setTab('pump')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'pump'
                ? 'bg-white text-[#11261E] shadow-sm'
                : 'text-[#4B6358] hover:text-[#11261E]'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#136F4E]" />
            Nasos xarajati
          </button>
        </div>
      </div>

      {tab === 'roi' ? (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-[#11261E]">Loyiha va subsidiya parametrlari</h2>

            {farmFields.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Dala tanlash</label>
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
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Maydon (ga)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={areaInput}
                  onChange={(e) => setAreaInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Uskuna + montaj (mln/ga)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  value={capexPerHaMln}
                  onChange={(e) => setCapexPerHaMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Davlat subsidiyasi (mln/ga)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={subsidyPerHaMln}
                  onChange={(e) => setSubsidyPerHaMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Suv tejalishi (m³/ga/yil)
                </label>
                <input
                  type="number"
                  step="100"
                  min="0"
                  value={waterSavedM3Ha}
                  onChange={(e) => setWaterSavedM3Ha(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Nasos/suv narxi (so‘m/m³)
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  value={pumpCostM3}
                  onChange={(e) => setPumpCostM3(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  O‘g‘it tejalishi (%)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="60"
                  value={fertSavedPct}
                  onChange={(e) => setFertSavedPct(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Yillik o‘g‘it sarfi (mln/ga)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={baseFertMln}
                  onChange={(e) => setBaseFertMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Qo‘shimcha hosil (mln/ga)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={yieldBoostMln}
                  onChange={(e) => setYieldBoostMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveScenario}
              className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Hisobni saqlash
            </button>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#5E7268]">Fermerning sof investitsiyasi (subsidiyadan so‘ng)</div>
                  <div className="text-3xl font-bold font-mono-num text-[#136F4E] mt-1">
                    {fmtUzs(roi.netFarmerCapexUzs)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#5E7268]">O‘zini oqlash muddati (ROI)</div>
                  <div className="text-2xl font-bold font-mono-num text-[#11261E] mt-0.5">
                    {roi.roiMonths ? `${roi.roiMonths} oy` : '—'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="text-xs text-[#5E7268]">Jami loyiha qiymati</div>
                  <div className="text-sm font-bold font-mono-num mt-1">{fmtUzs(roi.grossCapexUzs)}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#EEF7F2] border border-[#CFE6D9]">
                  <div className="text-xs text-[#165B40]">Davlat subsidiyasi</div>
                  <div className="text-sm font-bold font-mono-num text-[#136F4E] mt-1">
                    {fmtUzs(roi.subsidyUzs)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="text-xs text-[#5E7268]">3 yillik sof foyda</div>
                  <div className="text-sm font-bold font-mono-num mt-1">
                    {fmtUzs(roi.threeYearNetProfitUzs)}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[#EDF2EF] text-sm">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[#3C5349]">Yillik suv va nasos tejalishi</span>
                  <span className="font-mono-num font-semibold">{fmtUzs(roi.waterMoneySavedYr)}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[#3C5349]">Yillik o‘g‘it tejalishi (fertigatsiya)</span>
                  <span className="font-mono-num font-semibold">{fmtUzs(roi.fertMoneySavedYr)}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[#3C5349]">Qo‘shimcha hosil daromadi</span>
                  <span className="font-mono-num font-semibold">{fmtUzs(roi.yieldBonusYr)}</span>
                </div>
                <div className="pt-2.5 flex items-center justify-between font-bold text-[#136F4E]">
                  <span>Jami yillik iqtisodiy samara</span>
                  <span className="font-mono-num">{fmtUzs(roi.annualBenefitUzs)}</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#136F4E]" />
                <h3 className="text-sm font-bold text-[#11261E]">
                  Subsidiya olish uchun tayyorlanadigan hujjatlar (O‘zbekiston amaliyoti)
                </h3>
              </div>
              <ul className="space-y-1.5 text-xs text-[#3C5349]">
                <li>· Yer uchastkasi kadastr pasporti va ijara/mulk shartnomasi.</li>
                <li>· Suv tejovchi texnologiya loyiha-smeta hujjati va yetkazib beruvchi pudratchi bilan shartnoma.</li>
                <li>· Tuman suv xo‘jaligi bo‘limi va agroinspeksiya dalolatnomasi (montaj ishga tushgach).</li>
                <li>· Ariza Agro-subsidiya axborot tizimi orqali elektron topshiriladi.</li>
              </ul>
            </div>
          </div>
        </div>
      ) : tab === 'unit' ? (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-[#11261E]">1 gektarlik xarajat va hosil rejasi</h2>

            {farmFields.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Dala</label>
                <select
                  value={fieldId}
                  onChange={(e) => setFieldId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white"
                >
                  {farmFields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {CROP_NAMES[f.crop]} · {formatHa(f.area)} ga
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Maydon (ga)</label>
                <input
                  type="number"
                  step="0.1"
                  value={areaInput}
                  onChange={(e) => setAreaInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Kutilgan hosil (t/ga)</label>
                <input
                  type="number"
                  step="0.5"
                  value={targetYield}
                  onChange={(e) => setTargetYield(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Bozor / topshirish narxi (so‘m / kg)
                </label>
                <input
                  type="number"
                  step="100"
                  value={marketPrice}
                  onChange={(e) => setMarketPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Urug‘ / ko‘chat (mln/ga)</label>
                <input
                  type="number"
                  step="0.2"
                  value={seedCostMln}
                  onChange={(e) => setSeedCostMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">O‘g‘it va himoya (mln/ga)</label>
                <input
                  type="number"
                  step="0.2"
                  value={fertCostMln}
                  onChange={(e) => setFertCostMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Suv va nasos (mln/ga)</label>
                <input
                  type="number"
                  step="0.2"
                  value={waterCostMln}
                  onChange={(e) => setWaterCostMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Texnika / yoqilg‘i (mln/ga)</label>
                <input
                  type="number"
                  step="0.2"
                  value={mechCostMln}
                  onChange={(e) => setMechCostMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Ish haqi va yig‘im-terim (mln/ga)</label>
                <input
                  type="number"
                  step="0.2"
                  value={laborCostMln}
                  onChange={(e) => setLaborCostMln(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveScenario}
              className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Ssenariyni saqlash
            </button>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#5E7268]">Kutilayotgan sof foyda ({formatHa(area)} ga)</div>
                  <div
                    className={`text-3xl font-bold font-mono-num mt-1 ${
                      netProfitUzs >= 0 ? 'text-[#136F4E]' : 'text-red-700'
                    }`}
                  >
                    {fmtUzs(netProfitUzs)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#5E7268]">Foyda ulushi (Marja)</div>
                  <div className="text-2xl font-bold font-mono-num text-[#11261E] mt-0.5">{marginPct}%</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="text-xs text-[#5E7268]">1 kg tannarx</div>
                  <div className="text-base font-bold font-mono-num mt-1">{fmtUzs(unitCostPerKg)}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="text-xs text-[#5E7268]">Jami xarajat</div>
                  <div className="text-base font-bold font-mono-num mt-1">{fmtUzs(totalCostUzs)}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="text-xs text-[#5E7268]">Yalpi daromad</div>
                  <div className="text-base font-bold font-mono-num text-[#136F4E] mt-1">
                    {fmtUzs(revenueUzs)}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
              <h3 className="text-base font-bold text-[#11261E] mb-4">Saqlangan iqtisodiy ssenariylar</h3>
              {farmPlans.length === 0 ? (
                <p className="text-sm text-[#5E7268] py-4">Hali iqtisodiy reja saqlanmagan.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[540px]">
                    <thead>
                      <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                        <th className="py-2 pr-3">Sana</th>
                        <th className="py-2 pr-3">Dala</th>
                        <th className="py-2 pr-3 text-right">Xarajat</th>
                        <th className="py-2 pr-3 text-right">Sof foyda</th>
                        <th className="py-2 pr-3 text-right">ROI</th>
                        <th className="py-2 pl-3 text-right">O‘chirish</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F4F2] text-sm">
                      {farmPlans.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-3 text-xs tabular-nums text-[#5E7268]">
                            {formatDate(p.createdAt)}
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-[#11261E]">
                            {p.fieldName} · {formatHa(p.area)} ga
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">{fmtUzs(p.totalCostUzs)}</td>
                          <td
                            className={`py-2.5 pr-3 text-right font-mono-num font-semibold ${
                              p.netProfitUzs >= 0 ? 'text-[#136F4E]' : 'text-red-700'
                            }`}
                          >
                            {fmtUzs(p.netProfitUzs)}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">
                            {p.roiMonths ? `${p.roiMonths} oy` : '—'}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePlan(p.id);
                                onNotify('Iqtisodiy yozuv o‘chirildi.');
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
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSavePumpExpense}
            className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[#11261E]">
              Nasos elektr va yoqilg‘i hisoblagichi
            </h2>

            {farmFields.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Dala</label>
                <select
                  value={fieldId}
                  onChange={(e) => setFieldId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white"
                >
                  {farmFields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {CROP_NAMES[f.crop]} · {formatHa(f.area)} ga
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPumpType('electric');
                  setPumpRate('15');
                  setPumpUnitPrice('900');
                }}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                  pumpType === 'electric'
                    ? 'border-[#136F4E] bg-[#EBF6F0] text-[#0E573D]'
                    : 'border-[#DCE5DF] text-[#5E7268] hover:bg-[#F6F8F7]'
                }`}
              >
                Elektr nasos (kVt)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPumpType('diesel');
                  setPumpRate('4.5');
                  setPumpUnitPrice('12500');
                }}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                  pumpType === 'diesel'
                    ? 'border-[#136F4E] bg-[#EBF6F0] text-[#0E573D]'
                    : 'border-[#DCE5DF] text-[#5E7268] hover:bg-[#F6F8F7]'
                }`}
              >
                Dizel nasos (litr)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Ishlagan vaqt (soat)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={pumpHours}
                  onChange={(e) => setPumpHours(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  {pumpType === 'electric' ? 'Quvvati (kVt)' : 'Sarfi (litr/soat)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={pumpRate}
                  onChange={(e) => setPumpRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  {pumpType === 'electric' ? '1 kVt·soat (so‘m)' : '1 litr narxi (so‘m)'}
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  value={pumpUnitPrice}
                  onChange={(e) => setPumpUnitPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                  Chiqarilgan suv (m³)
                </label>
                <input
                  type="number"
                  step="10"
                  min="0"
                  value={pumpWaterM3}
                  onChange={(e) => setPumpWaterM3(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Sana</label>
                <input
                  type="date"
                  value={pumpDate}
                  onChange={(e) => setPumpDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Maydon (ga)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={areaInput}
                  onChange={(e) => setAreaInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1">Izoh</label>
              <input
                type="text"
                value={pumpNotes}
                onChange={(e) => setPumpNotes(e.target.value)}
                placeholder="Masalan, kechki sug‘orish"
                className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              Xarajatni saqlash
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#5E7268]">Joriy sug‘orish xarajati</div>
                  <div className="text-3xl font-bold font-mono-num text-[#136F4E] mt-1">
                    {fmtUzs(pumpTotalCost)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#5E7268]">1 gektarga tushgan tannarx</div>
                  <div className="text-2xl font-bold font-mono-num text-[#11261E] mt-0.5">
                    {fmtUzs(pumpCostPerHa)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="text-xs text-[#5E7268]">1 m³ suv tannarxi</div>
                  <div className="text-base font-bold font-mono-num mt-1">
                    {pumpCostPerM3 > 0 ? fmtUzs(pumpCostPerM3) : '—'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="text-xs text-[#5E7268]">Jami mavsum sarfi</div>
                  <div className="text-base font-bold font-mono-num text-[#136F4E] mt-1">
                    {fmtUzs(totalPumpSpent)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#E6EEE9]">
                  <div className="text-xs text-[#5E7268]">Jami nasos soati</div>
                  <div className="text-base font-bold font-mono-num mt-1">
                    {totalPumpHours} soat · {totalPumpWater.toLocaleString('uz-UZ')} m³
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
              <h3 className="text-base font-bold text-[#11261E] mb-4">Nasos xarajatlari jurnali</h3>
              {farmPumpLogs.length === 0 ? (
                <p className="text-sm text-[#5E7268] py-4">
                  Hali nasos xarajati qayd etilmagan.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[540px]">
                    <thead>
                      <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                        <th className="py-2 pr-3">Sana</th>
                        <th className="py-2 pr-3">Dala</th>
                        <th className="py-2 pr-3">Tur / Vaqt</th>
                        <th className="py-2 pr-3 text-right">1 ga tannarx</th>
                        <th className="py-2 pr-3 text-right">Jami</th>
                        <th className="py-2 pl-3 text-right">O‘chirish</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F4F2] text-sm">
                      {farmPumpLogs.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-3 text-xs tabular-nums text-[#5E7268]">
                            {p.date}
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-[#11261E]">
                            {p.fieldName}
                          </td>
                          <td className="py-2.5 pr-3 text-xs text-[#5E7268] tabular-nums">
                            {p.pumpType === 'electric' ? 'Elektr' : 'Dizel'} · {p.hours} soat
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">
                            {fmtUzs(p.costPerHaUzs)}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-[#136F4E]">
                            {fmtUzs(p.totalCostUzs)}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePumpExpense(p.id);
                                onNotify('Nasos xarajati o‘chirildi.');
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
        </div>
      )}
    </div>
  );
};
