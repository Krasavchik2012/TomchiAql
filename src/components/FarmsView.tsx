import React, { useState } from 'react';
import { Farm, UZ_REGIONS } from '../types';
import { uid } from '../lib/geo';
import { Pencil, Trash2, Check, MapPin, Compass } from 'lucide-react';

interface FarmsViewProps {
  farms: Farm[];
  selectedFarmId: string | null;
  onSelectFarm: (id: string) => void;
  onSaveFarms: (farms: Farm[], nextSelectedId: string | null) => void;
  onNotify: (msg: string) => void;
}

export const FarmsView: React.FC<FarmsViewProps> = ({
  farms,
  selectedFarmId,
  onSelectFarm,
  onSaveFarms,
  onNotify,
}) => {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [lat, setLat] = useState('41.2995');
  const [lon, setLon] = useState('69.2401');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function applyRegionPreset(regionName: string) {
    const found = UZ_REGIONS.find((r) => r.name === regionName);
    if (!found) return;
    setLocation(found.name);
    setLat(String(found.lat));
    setLon(String(found.lon));
  }

  function handleDetectGps() {
    if (!navigator.geolocation) {
      onNotify('Brauzeringiz GPS joylashuvni qo‘llab-quvvatlamaydi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLon(pos.coords.longitude.toFixed(5));
        onNotify('Joriy GPS koordinatangiz aniqlandi.');
      },
      () => onNotify('GPS joylashuvga ruxsat berilmadi. Yuqoridan viloyatni tanlang.')
    );
  }

  function startEdit(f: Farm) {
    setEditingId(f.id);
    setName(f.name);
    setLocation(f.location);
    setLat(String(f.lat));
    setLon(String(f.lon));
  }

  function resetForm() {
    setEditingId(null);
    setName('');
    setLocation('');
    setLat('41.2995');
    setLon('69.2401');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    const nLat = Number(lat);
    const nLon = Number(lon);
    if (!cleanName) {
      onNotify('Xo‘jalik nomini kiriting.');
      return;
    }
    if (!Number.isFinite(nLat) || !Number.isFinite(nLon) || nLat < -90 || nLat > 90 || nLon < -180 || nLon > 180) {
      onNotify('Koordinatalar noto‘g‘ri kiritilgan.');
      return;
    }

    if (editingId) {
      const next = farms.map((f) =>
        f.id === editingId
          ? { ...f, name: cleanName, location: location.trim(), lat: nLat, lon: nLon }
          : f
      );
      onSaveFarms(next, selectedFarmId);
      onNotify('Xo‘jalik ma’lumotlari yangilandi.');
      resetForm();
      return;
    }

    const newFarm: Farm = {
      id: uid(),
      name: cleanName,
      location: location.trim(),
      lat: nLat,
      lon: nLon,
      createdAt: new Date().toISOString(),
    };
    const next = [...farms, newFarm];
    onSaveFarms(next, newFarm.id);
    onNotify('Yangi xo‘jalik qo‘shildi.');
    resetForm();
  }

  function handleDelete(id: string) {
    const next = farms.filter((f) => f.id !== id);
    const nextSelected = selectedFarmId === id ? next[0]?.id ?? null : selectedFarmId;
    onSaveFarms(next, nextSelected);
    setConfirmDeleteId(null);
    if (editingId === id) resetForm();
    onNotify('Xo‘jalik o‘chirildi.');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Xo‘jaliklar</h1>
        <p className="text-sm text-[#5E7268]">
          Bir nechta fermer xo‘jaliklarini alohida yarating, tahrirlang va boshqaring
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">
            {editingId ? 'Xo‘jalikni tahrirlash' : 'Yangi xo‘jalik qo‘shish'}
          </h2>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Viloyat / hudud andozasi (ixtiyoriy)
            </label>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyRegionPreset(e.target.value);
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
            >
              <option value="">Hududni tanlang (koordinatani to‘ldirish uchun)…</option>
              {UZ_REGIONS.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Xo‘jalik nomi
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masalan, Yangiobod fermer xo‘jaligi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Hudud / manzil
            </label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Viloyat, tuman"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#DCE5DF] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#11261E]">
                Xarita va ob-havo nuqtasi (GPS koordinata)
              </span>
              <button
                type="button"
                onClick={handleDetectGps}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#C6DFD1] hover:bg-[#EAF5EF] text-[#136F4E] text-[11px] font-semibold flex items-center gap-1"
              >
                <Compass className="w-3.5 h-3.5" /> GPS dan olish
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C5349] mb-1">
                  Shimoliy kenglik (GPS)
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] bg-white text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C5349] mb-1">
                  Sharqiy uzunlik (GPS)
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={lon}
                  onChange={(e) => setLon(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] bg-white text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
                />
              </div>
            </div>
            <p className="text-[11px] text-[#5E7268] leading-relaxed">
              Bu yerning eni/bo‘yi yoki sotixi emas — faqat xarita va ob-havo uchun GPS nuqtasi.
              Maydon (ga/sotix) «Dalalar va ekinlar» bo‘limida kiritiladi.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors"
            >
              {editingId ? 'O‘zgarishlarni saqlash' : '+ Xo‘jalikni saqlash'}
            </button>
            {editingId && (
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
          <h2 className="text-base font-bold text-[#11261E] mb-4">Mening xo‘jaliklarim</h2>
          {farms.length === 0 ? (
            <p className="text-sm text-[#5E7268] py-8 text-center">
              Hozircha xo‘jalik yo‘q. Chap tomondagi forma orqali qo‘shing.
            </p>
          ) : (
            <div className="space-y-3">
              {farms.map((f) => {
                const active = f.id === selectedFarmId;
                return (
                  <div
                    key={f.id}
                    className={`p-4 rounded-xl border transition-colors ${
                      active
                        ? 'border-[#136F4E] bg-[#F3FAF6]'
                        : 'border-[#E2EAE5] bg-white hover:bg-[#FAFDFB]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#11261E]">{f.name}</span>
                          {active && (
                            <span className="text-xs font-semibold text-[#136F4E]">
                              · Faol xo‘jalik
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#5E7268] mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{f.location || 'Manzil kiritilmagan'}</span>
                          <span>·</span>
                          <span className="font-mono-num">
                            {Number(f.lat).toFixed(4)}, {Number(f.lon).toFixed(4)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!active && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectFarm(f.id);
                              onNotify(`${f.name} tanlandi.`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] text-xs font-semibold flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> Tanlash
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(f)}
                          aria-label="Tahrirlash"
                          className="p-2 rounded-lg text-[#3C5349] hover:bg-[#EDF2EF]"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === f.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(f.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                            >
                              Tasdiqlash
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-lg bg-neutral-100 text-xs"
                            >
                              Yo‘q
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(f.id)}
                            aria-label="O‘chirish"
                            className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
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
