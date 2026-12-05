import React, { useEffect, useState } from 'react';
import { Field, SensorReading } from '../types';
import { formatDate, getLatestSensor, uid } from '../lib/geo';
import { Trash2 } from 'lucide-react';

interface SensorsViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  sensors: SensorReading[];
  onAddReading: (reading: SensorReading) => void;
  onDeleteReading: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const SensorsView: React.FC<SensorsViewProps> = ({
  selectedFarmId,
  farmFields,
  sensors,
  onAddReading,
  onDeleteReading,
  onNotify,
}) => {
  const [fieldId, setFieldId] = useState(farmFields[0]?.id || '');
  const [moisture, setMoisture] = useState('');
  const [soilTemp, setSoilTemp] = useState('');

  useEffect(() => {
    if (!farmFields.some((f) => f.id === fieldId)) {
      setFieldId(farmFields[0]?.id || '');
    }
  }, [farmFields, fieldId]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId || !fieldId) {
      onNotify('Avval dala tanlang.');
      return;
    }
    const m = Number(moisture);
    const t = Number(soilTemp);
    if (!Number.isFinite(m) || m < 0 || m > 100) {
      onNotify('Tuproq namligi 0 dan 100% gacha bo‘lishi kerak.');
      return;
    }
    if (!Number.isFinite(t)) {
      onNotify('Tuproq haroratini to‘g‘ri kiriting.');
      return;
    }

    onAddReading({
      id: uid(),
      farmId: selectedFarmId,
      fieldId,
      moisture: m,
      soilTemp: t,
      createdAt: new Date().toISOString(),
      source: 'manual',
    });
    setMoisture('');
    setSoilTemp('');
    onNotify('Tuproq kuzatuvi saqlandi.');
  }

  const fieldMap = new Map(farmFields.map((f) => [f.id, f]));
  const farmHistory = sensors
    .filter((s) => s.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Dala kuzatuvlari</h1>
        <p className="text-sm text-[#5E7268]">
          Tuproq namligi va haroratini qurilmasiz, qo‘lda qayd etib boring
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">Qo‘lda kuzatuv kiritish</h2>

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
                    {f.name} ({f.area} ga)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Tuproq namligi (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                required
                value={moisture}
                onChange={(e) => setMoisture(e.target.value)}
                placeholder="34"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Tuproq harorati (°C)
              </label>
              <input
                type="number"
                step="0.1"
                required
                value={soilTemp}
                onChange={(e) => setSoilTemp(e.target.value)}
                placeholder="21.5"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={farmFields.length === 0}
            className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            Ko‘rsatkichni saqlash
          </button>

          <p className="text-xs text-[#6B8075] leading-relaxed">
            TOMCHIAQL maxsus sensor talab qilmaydi. Qiymatlar fermerning qo‘lda o‘lchovi yoki
            laboratoriya natijalari asosida kiritiladi.
          </p>
        </form>

        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#11261E] mb-4">Dalalar bo‘yicha oxirgi holat</h2>
            {farmFields.length === 0 ? (
              <p className="text-sm text-[#5E7268] py-4">Avval dala qo‘shing.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[460px]">
                  <thead>
                    <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                      <th className="py-2 pr-3">Dala</th>
                      <th className="py-2 pr-3 text-right">Namlik</th>
                      <th className="py-2 pr-3 text-right">Harorat</th>
                      <th className="py-2 pr-3">Vaqt</th>
                      <th className="py-2 pl-3">Holat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F2] text-sm">
                    {farmFields.map((f) => {
                      const s = getLatestSensor(sensors, f.id);
                      const status = !s
                        ? { label: 'Kutilmoqda', cls: 'text-amber-700' }
                        : s.moisture < 25
                        ? { label: 'Past', cls: 'text-red-700 font-semibold' }
                        : s.moisture > 85
                        ? { label: 'Yuqori', cls: 'text-amber-700 font-semibold' }
                        : { label: 'Me’yorida', cls: 'text-[#136F4E] font-semibold' };
                      return (
                        <tr key={f.id}>
                          <td className="py-2.5 pr-3 font-medium text-[#11261E]">{f.name}</td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">
                            {s ? `${s.moisture}%` : '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">
                            {s ? `${s.soilTemp}°C` : '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-xs tabular-nums text-[#5E7268]">
                            {s ? formatDate(s.createdAt) : '—'}
                          </td>
                          <td className={`py-2.5 pl-3 text-xs ${status.cls}`}>{status.label}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#11261E] mb-3">Barcha kuzatuvlar jurnali</h2>
            {farmHistory.length === 0 ? (
              <p className="text-sm text-[#5E7268] py-4">Hali kuzatuv yozuvlari yo‘q.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[460px]">
                  <thead>
                    <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                      <th className="py-2 pr-3">Sana</th>
                      <th className="py-2 pr-3">Dala</th>
                      <th className="py-2 pr-3 text-right">Namlik</th>
                      <th className="py-2 pr-3 text-right">Harorat</th>
                      <th className="py-2 pl-3 text-right">O‘chirish</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F2] text-sm">
                    {farmHistory.slice(0, 15).map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 pr-3 text-xs tabular-nums text-[#5E7268]">
                          {formatDate(s.createdAt)}
                        </td>
                        <td className="py-2 pr-3 font-medium text-[#11261E]">
                          {fieldMap.get(s.fieldId)?.name || 'Dala'}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono-num">{s.moisture}%</td>
                        <td className="py-2 pr-3 text-right font-mono-num">{s.soilTemp}°C</td>
                        <td className="py-2 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteReading(s.id);
                              onNotify('Kuzatuv yozuvi o‘chirildi.');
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
