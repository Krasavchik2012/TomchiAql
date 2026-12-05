import React, { useEffect, useState } from 'react';
import {
  CROP_NAMES,
  CROP_NEED,
  CropType,
  Field,
  GeoPolygon,
  SensorReading,
} from '../types';
import { formatHa, getLatestSensor, uid } from '../lib/geo';
import { Pencil, Trash2, Search } from 'lucide-react';

interface FieldsViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  sensors: SensorReading[];
  pendingAreaHa: number;
  pendingGeometry: GeoPolygon | null;
  onClearPendingMapArea: () => void;
  onSaveField: (field: Field, isEdit: boolean) => void;
  onDeleteField: (fieldId: string) => void;
  onGoToMap: () => void;
  onNotify: (msg: string) => void;
}

export const FieldsView: React.FC<FieldsViewProps> = ({
  selectedFarmId,
  farmFields,
  sensors,
  pendingAreaHa,
  pendingGeometry,
  onClearPendingMapArea,
  onSaveField,
  onDeleteField,
  onGoToMap,
  onNotify,
}) => {
  const [name, setName] = useState('');
  const [crop, setCrop] = useState<CropType>('wheat');
  const [area, setArea] = useState('');
  const [areaUnit, setAreaUnit] = useState<'ha' | 'sotix'>('ha');
  const [editingField, setEditingField] = useState<Field | null>(null);
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (pendingAreaHa > 0 && !editingField) {
      setAreaUnit('ha');
      setArea(pendingAreaHa.toFixed(2));
    }
  }, [pendingAreaHa, editingField]);

  function startEdit(f: Field) {
    setEditingField(f);
    setName(f.name);
    setCrop(f.crop);
    setAreaUnit('ha');
    setArea(String(f.area));
  }

  function resetForm() {
    setEditingField(null);
    setName('');
    setCrop('wheat');
    setAreaUnit('ha');
    setArea('');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId) {
      onNotify('Avval “Xo‘jaliklar” bo‘limidan xo‘jalik yarating.');
      return;
    }
    const cleanName = name.trim();
    const rawNum = Number(area);
    const numArea = areaUnit === 'sotix' ? rawNum / 100 : rawNum;
    if (!cleanName || !Number.isFinite(numArea) || numArea <= 0) {
      onNotify('Dala nomi va yer maydonini to‘g‘ri kiriting.');
      return;
    }

    if (editingField) {
      onSaveField(
        {
          ...editingField,
          name: cleanName,
          crop,
          area: numArea,
          geometry: pendingGeometry || editingField.geometry,
        },
        true
      );
      if (pendingGeometry) onClearPendingMapArea();
      onNotify('Maydon yangilandi.');
      resetForm();
      return;
    }

    onSaveField(
      {
        id: uid(),
        farmId: selectedFarmId,
        name: cleanName,
        crop,
        area: numArea,
        geometry: pendingGeometry || null,
        createdAt: new Date().toISOString(),
      },
      false
    );
    if (pendingGeometry) onClearPendingMapArea();
    onNotify('Yangi maydon saqlandi.');
    resetForm();
  }

  const filtered = farmFields.filter((f) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      (CROP_NAMES[f.crop] || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Dalalar va ekinlar</h1>
          <p className="text-sm text-[#5E7268]">
            Maydonlar, ekin turlari va yer maydonlari hisobini yuriting
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToMap}
          className="px-4 py-2 rounded-xl bg-white hover:bg-[#F0F5F2] text-[#11261E] border border-[#DCE5DF] text-sm font-semibold whitespace-nowrap shrink-0"
        >
          Xaritadan chizish
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">
            {editingField ? 'Maydonni tahrirlash' : 'Maydon qo‘shish'}
          </h2>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Maydon nomi</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masalan, 1-dala"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Ekin turi</label>
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value as CropType)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
              >
                {Object.entries(CROP_NAMES).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#3C5349]">
                  Maydon ({areaUnit === 'ha' ? 'gektar' : 'sotix'})
                </label>
                <div className="inline-flex rounded-lg border border-[#DCE5DF] bg-[#F4F8F5] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      if (areaUnit === 'sotix') {
                        const v = Number(area);
                        if (Number.isFinite(v) && v > 0) setArea((v / 100).toFixed(2));
                        setAreaUnit('ha');
                      }
                    }}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      areaUnit === 'ha' ? 'bg-white text-[#136F4E] shadow-xs' : 'text-[#5E7268]'
                    }`}
                  >
                    ga
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (areaUnit === 'ha') {
                        const v = Number(area);
                        if (Number.isFinite(v) && v > 0) setArea(String(Math.round(v * 100)));
                        setAreaUnit('sotix');
                      }
                    }}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      areaUnit === 'sotix' ? 'bg-white text-[#136F4E] shadow-xs' : 'text-[#5E7268]'
                    }`}
                  >
                    sotix
                  </button>
                </div>
              </div>
              <input
                type="number"
                step={areaUnit === 'sotix' ? '1' : '0.01'}
                min={areaUnit === 'sotix' ? '1' : '0.01'}
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder={areaUnit === 'sotix' ? '50' : '2.5'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
              {Number(area) > 0 && (
                <div className="text-[11px] text-[#5E7268] mt-1 font-mono-num">
                  {areaUnit === 'ha'
                    ? `= ${Math.round(Number(area) * 100).toLocaleString('uz-UZ')} sotix`
                    : `= ${formatHa(Number(area) / 100)} gektar`}
                </div>
              )}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#F4F8F5] border border-[#DDE7E1] text-xs text-[#3C5349]">
            {pendingAreaHa > 0
              ? `Xaritada chizilgan maydon: ${formatHa(pendingAreaHa)} ga. Saqlash bilan maydon chegarasi ham biriktiriladi.`
              : 'Xaritada hudud chizsangiz, gektar maydoni avtomatik hisoblanadi. Xohlasangiz, qo‘lda kiriting.'}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors"
            >
              {editingField ? 'Saqlash' : '+ Maydonni saqlash'}
            </button>
            {editingField && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 rounded-xl bg-[#EEF4F0] text-[#11261E] text-sm font-semibold"
              >
                Bekor qilish
              </button>
            )}
          </div>
        </form>

        <div className="lg:col-span-7 bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-[#11261E]">Tanlangan xo‘jalik dalalari</h2>
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-[#6B8075] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Dala yoki ekin qidirish…"
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#DCE5DF] text-xs focus:outline-none focus:border-[#136F4E]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-[#5E7268] py-8 text-center">
              {farmFields.length === 0
                ? 'Bu xo‘jalikka hali dala qo‘shilmagan.'
                : 'Qidiruv bo‘yicha dala topilmadi.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                    <th className="py-2.5 pr-3">Dala</th>
                    <th className="py-2.5 pr-3">Ekin</th>
                    <th className="py-2.5 pr-3 text-right">Maydon</th>
                    <th className="py-2.5 pr-3 text-right">Namlik</th>
                    <th className="py-2.5 pr-3 text-right">Suv orientiri</th>
                    <th className="py-2.5 pl-3 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F4F2] text-sm">
                  {filtered.map((f) => {
                    const s = getLatestSensor(sensors, f.id);
                    const dailyLiters = Math.round(
                      (Number(f.area) || 0) * 10000 * (CROP_NEED[f.crop] || 4)
                    );
                    return (
                      <tr key={f.id} className="hover:bg-[#F9FBFA]">
                        <td className="py-2.5 pr-3 font-semibold text-[#11261E]">
                          {f.name}
                          {f.geometry && (
                            <span className="ml-1.5 text-xs font-normal text-[#136F4E]">
                              · Xarita
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-[#3C5349]">{CROP_NAMES[f.crop]}</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">{formatHa(f.area)} ga</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">
                          {s ? `${s.moisture}%` : '—'}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono-num text-xs text-[#5E7268]">
                          {dailyLiters.toLocaleString('uz-UZ')} L/kun
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(f)}
                              aria-label="Tahrirlash"
                              className="p-1.5 rounded-lg text-[#3C5349] hover:bg-[#EDF2EF]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === f.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteField(f.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1 rounded bg-red-600 text-white text-xs font-semibold"
                                >
                                  Ha
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded bg-neutral-100 text-xs"
                                >
                                  Yo‘q
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(f.id)}
                                aria-label="O‘chirish"
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
