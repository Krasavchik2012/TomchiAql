import React, { useEffect, useMemo, useState } from 'react';
import {
  CROP_NAMES,
  Field,
  GROWTH_STAGE_LABELS,
  GrowthStage,
  IrrigationSchedule,
  SensorReading,
  WaterRotation,
} from '../types';
import { calcDeficitAllocation, DeficitFieldInput } from '../lib/agronomy';
import { formatHa, uid } from '../lib/geo';
import { CalendarPlus, Clock, Plus, RefreshCw, Trash2 } from 'lucide-react';

interface DeficitViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  sensors: SensorReading[];
  waterRotations: WaterRotation[];
  onAddRotation: (rot: WaterRotation) => void;
  onUpdateRotation: (rot: WaterRotation) => void;
  onDeleteRotation: (id: string) => void;
  onCreateSchedules: (schedules: IrrigationSchedule[]) => void;
  onNotify: (msg: string) => void;
}

export const DeficitView: React.FC<DeficitViewProps> = ({
  selectedFarmId,
  farmFields,
  sensors,
  waterRotations,
  onAddRotation,
  onUpdateRotation,
  onDeleteRotation,
  onCreateSchedules,
  onNotify,
}) => {
  const [availablePct, setAvailablePct] = useState(70);
  const [customCapM3, setCustomCapM3] = useState('');
  const [fieldStages, setFieldStages] = useState<Record<string, GrowthStage>>({});
  const [fieldDemands, setFieldDemands] = useState<Record<string, number>>({});

  // Rotation form
  const [canalName, setCanalName] = useState('');
  const [intervalDays, setIntervalDays] = useState('10');
  const [nextTurnDate, setNextTurnDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [limitPct, setLimitPct] = useState('75');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setFieldStages((prev) => {
      const next = { ...prev };
      farmFields.forEach((f, idx) => {
        if (!next[f.id]) {
          next[f.id] = idx === 1 ? 'mid' : 'development';
        }
      });
      return next;
    });
    setFieldDemands((prev) => {
      const next = { ...prev };
      farmFields.forEach((f) => {
        if (!next[f.id]) {
          next[f.id] = f.crop === 'rice' ? 35 : f.crop === 'tomato' ? 16 : 22;
        }
      });
      return next;
    });
  }, [farmFields]);

  const inputs: DeficitFieldInput[] = useMemo(
    () =>
      farmFields.map((field) => ({
        field,
        stage: fieldStages[field.id] || 'development',
        fullDemandMm: fieldDemands[field.id] || 20,
      })),
    [farmFields, fieldStages, fieldDemands]
  );

  const plan = useMemo(
    () =>
      calcDeficitAllocation({
        items: inputs,
        sensors,
        availableRatioPct: availablePct,
        customCapM3: customCapM3.trim() ? Number(customCapM3) : null,
      }),
    [inputs, sensors, availablePct, customCapM3]
  );

  const farmRotations = waterRotations
    .filter((r) => r.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(a.nextTurnDate).getTime() - new Date(b.nextTurnDate).getTime());

  function handleApplyPrioritySchedules() {
    if (!selectedFarmId || plan.rows.length === 0) return;
    const now = Date.now();
    const created: IrrigationSchedule[] = plan.rows
      .filter((r) => r.allocatedM3 > 0)
      .map((r, idx) => {
        const dt = new Date(now + (r.priorityTier === 1 ? 1 : idx + 1) * 86400000);
        dt.setHours(r.priorityTier === 1 ? 5 : 6, 0, 0, 0);
        return {
          id: uid(),
          farmId: selectedFarmId,
          fieldId: r.field.id,
          mm: r.allocatedMm,
          liters: Math.round(r.allocatedM3 * 1000),
          when: dt.toISOString(),
          status: 'planned',
        };
      });

    if (created.length === 0) {
      onNotify('Rejaga qo‘shish uchun ajratilgan suv hajmi 0 dan katta bo‘lishi kerak.');
      return;
    }
    onCreateSchedules(created);
    onNotify(`${created.length} ta dala uchun ustuvor sug‘orish navbati jadvalga qo‘shildi.`);
  }

  function handleAddRotation(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId || !canalName.trim()) {
      onNotify('Kanal yoki ariq nomini kiriting.');
      return;
    }
    onAddRotation({
      id: uid(),
      farmId: selectedFarmId,
      canalName: canalName.trim(),
      intervalDays: Math.max(1, Number(intervalDays) || 10),
      nextTurnDate,
      limitPercent: Math.max(10, Math.min(100, Number(limitPct) || 75)),
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    });
    setCanalName('');
    setNotes('');
    onNotify('Kanal suv navbati qo‘shildi.');
  }

  function advanceTurn(rot: WaterRotation) {
    const base = new Date(rot.nextTurnDate);
    const next = new Date(base.getTime() + rot.intervalDays * 86400000);
    onUpdateRotation({
      ...rot,
      nextTurnDate: next.toISOString().slice(0, 10),
    });
    onNotify(`“${rot.canalName}” keyingi navbati ${rot.intervalDays} kunga surildi.`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Suv navbati va defitsit rejasi</h1>
          <p className="text-sm text-[#5E7268]">
            Suv tanqisligida qaysi dalani birinchi sug‘orish ustuvorligini aniqlang va ariq navbatini kuzating
          </p>
        </div>
        {plan.rows.length > 0 && (
          <button
            type="button"
            onClick={handleApplyPrioritySchedules}
            className="px-4 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="w-4 h-4" />
            Navbatni sug‘orish rejasiga yuborish
          </button>
        )}
      </div>

      {/* Suv limiti boshqaruvi va natija ko'rsatkichlari */}
      <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="flex items-center justify-between max-w-md">
              <span className="text-xs font-semibold text-[#3C5349]">
                Mavjud suv ta’minoti darajasi
              </span>
              <span className="text-sm font-bold font-mono-num text-[#136F4E]">
                {availablePct}% ({100 - availablePct}% tanqislik)
              </span>
            </div>
            <input
              type="range"
              min="25"
              max="100"
              step="5"
              value={availablePct}
              onChange={(e) => {
                setCustomCapM3('');
                setAvailablePct(Number(e.target.value));
              }}
              className="w-full max-w-md accent-[#136F4E]"
            />
            <div className="flex flex-wrap gap-1.5">
              {[100, 80, 70, 55, 40].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setCustomCapM3('');
                    setAvailablePct(pct);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                    availablePct === pct && !customCapM3
                      ? 'bg-[#136F4E] text-white border-[#136F4E]'
                      : 'bg-[#FAFDFB] text-[#3C5349] border-[#DCE5DF] hover:bg-[#EEF7F2]'
                  }`}
                >
                  {pct === 100 ? '100% To‘liq' : `${pct}% (-${100 - pct}%)`}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full lg:w-60">
            <label className="block text-xs font-semibold text-[#3C5349] mb-1">
              Yoki aniq suv limiti (m³)
            </label>
            <input
              type="number"
              min="10"
              value={customCapM3}
              onChange={(e) => setCustomCapM3(e.target.value)}
              placeholder={`Masalan: ${Math.round(plan.totalFullM3 * 0.7)}`}
              className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#EDF2EF]">
          <div>
            <div className="text-xs text-[#5E7268]">To‘liq ehtiyoj</div>
            <div className="text-xl font-bold font-mono-num text-[#11261E] mt-0.5">
              {plan.totalFullM3.toLocaleString('uz-UZ')} m³
            </div>
          </div>
          <div>
            <div className="text-xs text-[#5E7268]">Ajratiladigan suv</div>
            <div className="text-xl font-bold font-mono-num text-[#136F4E] mt-0.5">
              {plan.availableM3.toLocaleString('uz-UZ')} m³
            </div>
          </div>
          <div>
            <div className="text-xs text-[#5E7268]">Tanqislik hajmi</div>
            <div className="text-xl font-bold font-mono-num text-amber-700 mt-0.5">
              {plan.deficitM3.toLocaleString('uz-UZ')} m³
            </div>
          </div>
        </div>
      </div>

      {/* Ustuvorlik jadvali */}
      <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
        <h2 className="text-base font-bold text-[#11261E] mb-4">
          Dalalar bo‘yicha sug‘orish ustuvorligi
        </h2>
        {farmFields.length === 0 ? (
          <p className="text-sm text-[#5E7268] py-6">
            Ustuvorlik hisoblash uchun avval “Dalalar va ekinlar” bo‘limida dala qo‘shing.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                  <th className="py-2.5 pr-3">Navbat / ustuvorlik</th>
                  <th className="py-2.5 pr-3">Dala va ekin</th>
                  <th className="py-2.5 pr-3">Rivojlanish fazasi</th>
                  <th className="py-2.5 pr-3 text-right">Namlik</th>
                  <th className="py-2.5 pr-3 text-right">To‘liq me’yor (mm)</th>
                  <th className="py-2.5 pr-3 text-right">Ajratilgan suv</th>
                  <th className="py-2.5 pl-3">Tavsiya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F2] text-sm">
                {plan.rows.map((r) => (
                  <tr key={r.field.id} className="align-top hover:bg-[#FAFDFB]">
                    <td className="py-3 pr-3">
                      <div
                        className={`text-xs font-bold whitespace-nowrap ${
                          r.priorityTier === 1
                            ? 'text-red-700'
                            : r.priorityTier === 2
                            ? 'text-amber-700'
                            : 'text-[#136F4E]'
                        }`}
                      >
                        {r.priorityLabel}
                      </div>
                      <div className="text-[11px] text-[#6B8075] font-mono-num mt-0.5">
                        Indeks: {r.priorityScore} · {r.satisfactionPct}%
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-[#11261E]">{r.field.name}</div>
                      <div className="text-xs text-[#5E7268]">
                        {CROP_NAMES[r.field.crop]} · {formatHa(r.field.area)} ga
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <select
                        value={fieldStages[r.field.id] || 'development'}
                        onChange={(e) =>
                          setFieldStages((prev) => ({
                            ...prev,
                            [r.field.id]: e.target.value as GrowthStage,
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[#D4E0D9] text-xs bg-white"
                      >
                        {Object.entries(GROWTH_STAGE_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-num">
                      {r.moisture === null ? '—' : `${r.moisture}%`}
                    </td>
                    <td className="py-3 pr-3 text-right">
                      <input
                        type="number"
                        min="5"
                        max="80"
                        value={fieldDemands[r.field.id] ?? 20}
                        onChange={(e) =>
                          setFieldDemands((prev) => ({
                            ...prev,
                            [r.field.id]: Math.max(1, Number(e.target.value) || 10),
                          }))
                        }
                        className="w-16 px-2 py-1 rounded-lg border border-[#D4E0D9] text-xs text-right font-mono-num"
                      />
                    </td>
                    <td className="py-3 pr-3 text-right">
                      <div className="font-mono-num font-bold text-[#136F4E]">
                        {r.allocatedM3.toLocaleString('uz-UZ')} m³
                      </div>
                      <div className="text-[11px] text-[#5E7268] font-mono-num">{r.allocatedMm} mm</div>
                    </td>
                    <td className="py-3 pl-3 text-xs text-[#3C5349] max-w-xs">{r.advice}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Kanal / ariq suv navbati taqvimi */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleAddRotation}
          className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">Kanal / ariq navbatini qo‘shish</h2>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Kanal yoki ariq nomi
            </label>
            <input
              required
              value={canalName}
              onChange={(e) => setCanalName(e.target.value)}
              placeholder="Masalan: Do‘stlik kanali №2 tarmoq"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1">Oraliq (kun)</label>
              <input
                type="number"
                min="1"
                max="45"
                value={intervalDays}
                onChange={(e) => setIntervalDays(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1">Keyingi sana</label>
              <input
                type="date"
                value={nextTurnDate}
                onChange={(e) => setNextTurnDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-[#D4E0D9] text-xs font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1">Limit (%)</label>
              <input
                type="number"
                min="10"
                max="100"
                value={limitPct}
                onChange={(e) => setLimitPct(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1">Izoh (ixtiyoriy)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Soat nechada ochilishi, mirab telefoni…"
              className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
            />
          </div>

          <button
            type="submit"
            disabled={!selectedFarmId}
            className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Navbatni saqlash
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#11261E]">Ariq navbatlari jadvali</h2>
            <span className="text-xs text-[#6B8075] tabular-nums">{farmRotations.length} ta</span>
          </div>

          {farmRotations.length === 0 ? (
            <p className="text-sm text-[#5E7268] py-6">Hali suv navbati kiritilmagan.</p>
          ) : (
            <div className="divide-y divide-[#EDF2EF]">
              {farmRotations.map((rot) => {
                const daysLeft = Math.ceil(
                  (new Date(rot.nextTurnDate).getTime() - Date.now()) / 86400000
                );
                return (
                  <div
                    key={rot.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-[#11261E]">{rot.canalName}</span>
                        <span className="text-[#A0B0A7]">·</span>
                        <span className="text-xs font-mono-num text-[#136F4E] font-semibold">
                          Limit {rot.limitPercent}%
                        </span>
                      </div>
                      <div className="text-xs text-[#5E7268] mt-1 flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-[#5E7268]" />
                        <span className="tabular-nums">
                          Keyingi navbat: {rot.nextTurnDate} (
                          {daysLeft <= 0 ? 'Bugun / o‘tib ketgan' : `${daysLeft} kun qoldi`}) · Har{' '}
                          {rot.intervalDays} kunda
                        </span>
                      </div>
                      {rot.notes && <p className="text-xs text-[#6B8075] mt-1">{rot.notes}</p>}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => advanceTurn(rot)}
                        className="px-3 py-1.5 rounded-lg border border-[#DCE5DF] bg-[#FAFDFB] hover:bg-[#EEF7F2] text-xs font-semibold text-[#11261E] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#136F4E]" />
                        Keyingi navbatga o‘tkazish
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRotation(rot.id);
                          onNotify('Suv navbati o‘chirildi.');
                        }}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        aria-label="O‘chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
