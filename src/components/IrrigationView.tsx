import React, { useEffect, useState } from 'react';
import { Field, IrrigationSchedule, WaterLog } from '../types';
import { formatDate, formatHa, uid } from '../lib/geo';
import { Trash2, CheckCircle2 } from 'lucide-react';

interface IrrigationViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  schedules: IrrigationSchedule[];
  waterLogs: WaterLog[];
  onAddSchedule: (schedule: IrrigationSchedule) => void;
  onCompleteSchedule: (scheduleId: string) => void;
  onDeleteSchedule: (scheduleId: string) => void;
  onAddWaterLog: (log: WaterLog) => void;
  onDeleteWaterLog: (logId: string) => void;
  onNotify: (msg: string) => void;
}

function defaultTomorrowMorning(): string {
  const d = new Date(Date.now() + 86400000);
  d.setHours(6, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export const IrrigationView: React.FC<IrrigationViewProps> = ({
  selectedFarmId,
  farmFields,
  schedules,
  waterLogs,
  onAddSchedule,
  onCompleteSchedule,
  onDeleteSchedule,
  onAddWaterLog,
  onDeleteWaterLog,
  onNotify,
}) => {
  const [scheduleFieldId, setScheduleFieldId] = useState(farmFields[0]?.id || '');
  const [scheduleDate, setScheduleDate] = useState(defaultTomorrowMorning);
  const [waterDepth, setWaterDepth] = useState('10');

  const [logFieldId, setLogFieldId] = useState(farmFields[0]?.id || '');
  const [logLiters, setLogLiters] = useState('');

  useEffect(() => {
    if (!farmFields.some((f) => f.id === scheduleFieldId)) {
      setScheduleFieldId(farmFields[0]?.id || '');
    }
    if (!farmFields.some((f) => f.id === logFieldId)) {
      setLogFieldId(farmFields[0]?.id || '');
    }
  }, [farmFields, scheduleFieldId, logFieldId]);

  const selectedScheduleField = farmFields.find((f) => f.id === scheduleFieldId);
  const estimatedLiters = selectedScheduleField
    ? (Number(selectedScheduleField.area) || 0) * 10000 * (Number(waterDepth) || 0)
    : 0;

  function handleScheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId || !selectedScheduleField || !scheduleDate) {
      onNotify('Dala va sanani tanlang.');
      return;
    }
    const mm = Number(waterDepth);
    if (!Number.isFinite(mm) || mm <= 0) {
      onNotify('Suv qatlamini (mm) to‘g‘ri kiriting.');
      return;
    }

    onAddSchedule({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: selectedScheduleField.id,
      mm,
      liters: (Number(selectedScheduleField.area) || 0) * 10000 * mm,
      when: new Date(scheduleDate).toISOString(),
      status: 'planned',
    });
    onNotify('Sug‘orish rejasi saqlandi.');
  }

  function handleLogSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId || !logFieldId) {
      onNotify('Avval dala tanlang.');
      return;
    }
    const liters = Number(logLiters);
    if (!Number.isFinite(liters) || liters <= 0) {
      onNotify('Suv hajmini (litr) to‘g‘ri kiriting.');
      return;
    }

    onAddWaterLog({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: logFieldId,
      liters,
      date: new Date().toISOString(),
      source: 'Qo‘lda kiritildi',
    });
    setLogLiters('');
    onNotify('Suv sarfi qayd etildi.');
  }

  const fieldMap = new Map(farmFields.map((f) => [f.id, f]));
  const farmSchedules = schedules
    .filter((s) => s.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(a.when).getTime() - new Date(b.when).getTime());

  const farmLogs = waterLogs
    .filter((l) => l.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Sug‘orish boshqaruvi</h1>
        <p className="text-sm text-[#5E7268]">
          Sug‘orish rejasini tuzing, hajmni hisoblang va amaldagi suv sarfini yozib boring
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleScheduleSubmit}
            className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[#11261E]">Sug‘orish rejasini yaratish</h2>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Dala</label>
              <select
                value={scheduleFieldId}
                onChange={(e) => setScheduleFieldId(e.target.value)}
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                  Sana va vaqt
                </label>
                <input
                  type="datetime-local"
                  required
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                  Suv qatlami (mm)
                </label>
                <input
                  type="number"
                  min="1"
                  max="150"
                  step="0.5"
                  required
                  value={waterDepth}
                  onChange={(e) => setWaterDepth(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#EEF7F2] border border-[#CFE6D9] text-xs text-[#165B40]">
              {selectedScheduleField ? (
                <span>
                  Taxminiy suv hajmi:{' '}
                  <strong className="font-mono-num">
                    {Math.round(estimatedLiters).toLocaleString('uz-UZ')} litr
                  </strong>{' '}
                  ({(estimatedLiters / 1000).toFixed(1)} m³)
                </span>
              ) : (
                'Avval dala qo‘shing.'
              )}
            </div>

            <button
              type="submit"
              disabled={farmFields.length === 0}
              className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              Rejani saqlash
            </button>
          </form>

          <form
            onSubmit={handleLogSubmit}
            className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[#11261E]">Haqiqiy suv sarfini kiritish</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Dala</label>
                <select
                  value={logFieldId}
                  onChange={(e) => setLogFieldId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
                >
                  {farmFields.length === 0 ? (
                    <option value="">Dala yo‘q</option>
                  ) : (
                    farmFields.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                  Suv hajmi (litr)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={logLiters}
                  onChange={(e) => setLogLiters(e.target.value)}
                  placeholder="5000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={farmFields.length === 0}
              className="px-4 py-2.5 rounded-xl bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] border border-[#D4E0D9] text-sm font-semibold transition-colors disabled:opacity-50"
            >
              Suv sarfini yozish
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#11261E] mb-4">Rejalar va bajarilgan ishlar</h2>
            {farmSchedules.length === 0 ? (
              <p className="text-sm text-[#5E7268] py-6 text-center">Hali sug‘orish rejasi tuzilmagan.</p>
            ) : (
              <div className="space-y-3">
                {farmSchedules.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 rounded-xl border border-[#E6EEE9] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-[#11261E]">
                          {fieldMap.get(s.fieldId)?.name || 'Dala'}
                        </span>
                        <span className="text-[#A0B0A7]">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            s.status === 'done' ? 'text-[#136F4E]' : 'text-amber-700'
                          }`}
                        >
                          {s.status === 'done' ? 'Bajarildi' : 'Rejada'}
                        </span>
                      </div>
                      <div className="text-xs text-[#5E7268] mt-1 tabular-nums">
                        {formatDate(s.when)} · {s.mm} mm ·{' '}
                        {Math.round(s.liters).toLocaleString('uz-UZ')} litr
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {s.status !== 'done' && (
                        <button
                          type="button"
                          onClick={() => {
                            onCompleteSchedule(s.id);
                            onNotify('Sug‘orish bajarildi deb belgilandi va jurnalga qo‘shildi.');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#136F4E] text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Bajarildi
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteSchedule(s.id);
                          onNotify('Reja o‘chirildi.');
                        }}
                        aria-label="Rejani o‘chirish"
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#11261E] mb-3">Suv sarfi jurnali</h2>
            {farmLogs.length === 0 ? (
              <p className="text-sm text-[#5E7268] py-4">Hali yozuv yo‘q.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[460px]">
                  <thead>
                    <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                      <th className="py-2 pr-3">Sana</th>
                      <th className="py-2 pr-3">Dala</th>
                      <th className="py-2 pr-3 text-right">Hajm</th>
                      <th className="py-2 pr-3">Manba</th>
                      <th className="py-2 pl-3 text-right">O‘chirish</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F2] text-sm">
                    {farmLogs.slice(0, 15).map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 pr-3 text-xs tabular-nums text-[#5E7268]">
                          {formatDate(l.date)}
                        </td>
                        <td className="py-2 pr-3 font-medium text-[#11261E]">
                          {fieldMap.get(l.fieldId)?.name || 'Dala'}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono-num">
                          {Math.round(l.liters).toLocaleString('uz-UZ')} L
                        </td>
                        <td className="py-2 pr-3 text-xs text-[#5E7268]">{l.source}</td>
                        <td className="py-2 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteWaterLog(l.id);
                              onNotify('Suv sarfi yozuvi o‘chirildi.');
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
    </div>
  );
};
