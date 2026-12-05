import React, { useEffect, useState } from 'react';
import { Farm, Field, UserProfile, UZ_REGIONS, WaterLog, WorkspaceData } from '../types';
import { exportWorkspaceCsv, formatDate, formatHa } from '../lib/geo';
import { Download } from 'lucide-react';

interface ReportsViewProps {
  data: WorkspaceData;
  selectedFarmId: string | null;
  farmFields: Field[];
  waterLogs: WaterLog[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  data,
  selectedFarmId,
  farmFields,
  waterLogs,
}) => {
  const farmLogs = waterLogs
    .filter((l) => l.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const totalWater = farmLogs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
  const totalArea = farmFields.reduce((s, f) => s + (Number(f.area) || 0), 0);
  const fieldMap = new Map(data.fields.map((f) => [f.id, f]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Hisobotlar</h1>
          <p className="text-sm text-[#5E7268]">
            Maydonlar, kuzatuvlar va suv sarfi bo‘yicha ma’lumotlarni Excel (CSV) formatida yuklab oling
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportWorkspaceCsv(data, selectedFarmId)}
          className="px-4 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          CSV yuklab olish
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#5E7268]">Jami suv sarfi</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[#11261E]">
            {Math.round(totalWater).toLocaleString('uz-UZ')} L
          </div>
        </div>
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#5E7268]">Suv yozuvlari</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[#11261E]">
            {farmLogs.length} ta
          </div>
        </div>
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#5E7268]">Maydonlar</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[#11261E]">
            {farmFields.length} ta
          </div>
        </div>
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#5E7268]">Umumiy maydon</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[#11261E]">
            {formatHa(totalArea)} ga
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
        <h2 className="text-base font-bold text-[#11261E] mb-4">Suv sarfi jurnali</h2>
        {farmLogs.length === 0 ? (
          <p className="text-sm text-[#5E7268] py-6">Hisobot uchun avval suv sarfini kiriting.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[480px]">
              <thead>
                <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                  <th className="py-2.5 pr-3">Sana</th>
                  <th className="py-2.5 pr-3">Dala</th>
                  <th className="py-2.5 pr-3 text-right">Hajm</th>
                  <th className="py-2.5 pl-3">Manba</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F2] text-sm">
                {farmLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 tabular-nums text-[#5E7268]">{formatDate(l.date)}</td>
                    <td className="py-2.5 pr-3 font-medium text-[#11261E]">
                      {fieldMap.get(l.fieldId)?.name || 'Dala'}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-num">
                      {Math.round(l.liters).toLocaleString('uz-UZ')} L
                    </td>
                    <td className="py-2.5 pl-3 text-[#5E7268]">{l.source || 'Qo‘lda'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

interface SettingsViewProps {
  profile: UserProfile;
  currentFarm: Farm | undefined;
  onSaveProfile: (p: UserProfile) => void;
  onSaveCoords: (lat: number, lon: number) => void;
  onNotify: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  currentFarm,
  onSaveProfile,
  onSaveCoords,
  onNotify,
}) => {
  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState<UserProfile['role']>(profile.role);
  const [lat, setLat] = useState(currentFarm ? String(currentFarm.lat) : '');
  const [lon, setLon] = useState(currentFarm ? String(currentFarm.lon) : '');

  useEffect(() => {
    setName(profile.name);
    setRole(profile.role);
  }, [profile]);

  useEffect(() => {
    setLat(currentFarm ? String(currentFarm.lat) : '');
    setLon(currentFarm ? String(currentFarm.lon) : '');
  }, [currentFarm]);

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    onSaveProfile({ name: name.trim() || 'Fermer', role });
    onNotify('Profil sozlamalari saqlandi.');
  }

  function handleSaveCoords(e: React.FormEvent) {
    e.preventDefault();
    if (!currentFarm) {
      onNotify('Avval xo‘jalik yarating.');
      return;
    }
    const nLat = Number(lat);
    const nLon = Number(lon);
    if (!Number.isFinite(nLat) || !Number.isFinite(nLon) || nLat < -90 || nLat > 90 || nLon < -180 || nLon > 180) {
      onNotify('Koordinatalar noto‘g‘ri.');
      return;
    }
    onSaveCoords(nLat, nLon);
    onNotify('Xo‘jalik koordinatalari yangilandi.');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Sozlamalar</h1>
        <p className="text-sm text-[#5E7268]">Foydalanuvchi profili va xo‘jalik koordinatalari</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">Foydalanuvchi profili</h2>
          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Ko‘rinadigan ism
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Foydalanuvchi roli
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserProfile['role'])}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
            >
              <option value="admin">Administrator</option>
              <option value="manager">Fermer / boshqaruvchi</option>
              <option value="viewer">Kuzatuvchi</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold"
          >
            Saqlash
          </button>
        </form>

        <form
          onSubmit={handleSaveCoords}
          className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">Tanlangan xo‘jalik koordinatalari</h2>
          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Hudud bo‘yicha tezkor tanlash
            </label>
            <select
              defaultValue=""
              onChange={(e) => {
                const found = UZ_REGIONS.find((r) => r.name === e.target.value);
                if (found) {
                  setLat(String(found.lat));
                  setLon(String(found.lon));
                }
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
            >
              <option value="">Hududni tanlang…</option>
              {UZ_REGIONS.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Latitude</label>
              <input
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Longitude</label>
              <input
                type="number"
                step="any"
                value={lon}
                onChange={(e) => setLon(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!currentFarm}
            className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold disabled:opacity-50"
          >
            Koordinatalarni saqlash
          </button>
        </form>
      </div>
    </div>
  );
};
