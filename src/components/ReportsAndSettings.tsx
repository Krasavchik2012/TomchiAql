import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { CROP_NAMES, Farm, Field, UserProfile, UZ_REGIONS, WaterLog, WorkspaceData } from '../types';
import { exportWorkspaceCsv, formatDate, formatHa } from '../lib/geo';
import { Download, FileCheck2, Printer, QrCode } from 'lucide-react';
import { SeasonalSettingsCard } from './SeasonalEffects';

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
  const [reportTab, setReportTab] = useState<'journal' | 'passport'>('journal');
  const [passportScope, setPassportScope] = useState<string>('all');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const currentFarm = useMemo(
    () => data.farms.find((f) => f.id === selectedFarmId) || data.farms[0],
    [data.farms, selectedFarmId]
  );

  useEffect(() => {
    if (passportScope !== 'all' && !farmFields.some((f) => f.id === passportScope)) {
      setPassportScope('all');
    }
  }, [farmFields, passportScope]);

  const farmLogs = useMemo(
    () =>
      waterLogs
        .filter((l) => l.farmId === selectedFarmId)
        .slice()
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [waterLogs, selectedFarmId]
  );

  const totalWater = farmLogs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
  const totalArea = farmFields.reduce((s, f) => s + (Number(f.area) || 0), 0);
  const fieldMap = new Map(data.fields.map((f) => [f.id, f]));

  const scopedFields = useMemo(
    () =>
      passportScope === 'all'
        ? farmFields
        : farmFields.filter((f) => f.id === passportScope),
    [farmFields, passportScope]
  );

  const scopedFieldIds = useMemo(
    () => new Set(scopedFields.map((f) => f.id)),
    [scopedFields]
  );

  const scopedAreaHa = useMemo(
    () => scopedFields.reduce((s, f) => s + (Number(f.area) || 0), 0),
    [scopedFields]
  );

  const scopedWaterM3 = useMemo(() => {
    const liters = farmLogs
      .filter((l) => passportScope === 'all' || scopedFieldIds.has(l.fieldId))
      .reduce((s, l) => s + (Number(l.liters) || 0), 0);
    return Math.round(liters / 1000);
  }, [farmLogs, passportScope, scopedFieldIds]);

  const scopedSavedWaterM3 = useMemo(() => {
    return data.calcRuns
      .filter(
        (r) =>
          r.farmId === selectedFarmId &&
          (passportScope === 'all' || !r.fieldId || scopedFieldIds.has(r.fieldId))
      )
      .reduce((s, r) => s + (Number(r.potentialSavingM3 ?? r.deltaM3) || 0), 0);
  }, [data.calcRuns, selectedFarmId, passportScope, scopedFieldIds]);

  const scopedPumpCostUzs = useMemo(() => {
    return (data.pumpExpenses ?? [])
      .filter(
        (p) =>
          p.farmId === selectedFarmId &&
          (passportScope === 'all' || scopedFieldIds.has(p.fieldId))
      )
      .reduce((s, p) => s + (Number(p.totalCostUzs) || 0), 0);
  }, [data.pumpExpenses, selectedFarmId, passportScope, scopedFieldIds]);

  const scopedSubsidyUzs = useMemo(() => {
    return data.economicPlans
      .filter(
        (e) =>
          e.farmId === selectedFarmId &&
          (passportScope === 'all' || scopedFieldIds.has(e.fieldId))
      )
      .reduce((s, e) => s + (Number(e.subsidyUzs) || 0), 0);
  }, [data.economicPlans, selectedFarmId, passportScope, scopedFieldIds]);

  const latestSensorByField = useMemo(() => {
    const map = new Map<string, number>();
    const sorted = data.sensors
      .filter((s) => s.farmId === selectedFarmId)
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    for (const s of sorted) {
      if (!map.has(s.fieldId)) {
        map.set(s.fieldId, s.moisture);
      }
    }
    return map;
  }, [data.sensors, selectedFarmId]);

  const latestSalinityByField = useMemo(() => {
    const map = new Map<string, { ec: number; label: string }>();
    const sorted = data.salinityRecords
      .filter((r) => r.farmId === selectedFarmId)
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    for (const r of sorted) {
      if (!map.has(r.fieldId)) {
        map.set(r.fieldId, { ec: r.ecDsM, label: r.salinityLabel });
      }
    }
    return map;
  }, [data.salinityRecords, selectedFarmId]);

  const passportCode = useMemo(() => {
    const farmPart = (currentFarm?.id || 'FARM').slice(0, 4).toUpperCase();
    const scopePart = passportScope === 'all' ? 'ALL' : passportScope.slice(0, 4).toUpperCase();
    return `TA-${farmPart}-${scopePart}`;
  }, [currentFarm?.id, passportScope]);

  const qrPayload = useMemo(() => {
    const scopeTitle =
      passportScope === 'all'
        ? 'Butun xo‘jalik'
        : scopedFields[0]?.name || 'Tanlangan dala';
    return [
      'TOMCHIAQL v3 — DALA SUV PASPORTI',
      `Pasport: ${passportCode}`,
      `Xo‘jalik: ${currentFarm?.name || 'Kiritilmagan'} (${currentFarm?.location || 'O‘zbekiston'})`,
      `Qamrov: ${scopeTitle} (${scopedFields.length} ta dala, ${formatHa(scopedAreaHa)} ga)`,
      `Jami suv sarfi: ${scopedWaterM3.toLocaleString('uz-UZ')} m3`,
      `Tejalgan suv: ${Math.round(scopedSavedWaterM3).toLocaleString('uz-UZ')} m3`,
      `Subsidiya bahosi: ${Math.round(scopedSubsidyUzs).toLocaleString('uz-UZ')} so‘m`,
      `Mas’ul: ${data.profile.name}`,
      `Sana: ${new Date().toISOString().slice(0, 10)}`,
    ].join('\n');
  }, [
    passportCode,
    currentFarm?.name,
    currentFarm?.location,
    passportScope,
    scopedFields,
    scopedAreaHa,
    scopedWaterM3,
    scopedSavedWaterM3,
    scopedSubsidyUzs,
    data.profile.name,
  ]);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 176,
      margin: 1,
      color: { dark: '#11261E', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [qrPayload]);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Hisobotlar va suv pasporti</h1>
          <p className="text-sm text-[#5E7268]">
            Suv sarfi jurnali (CSV) hamda QR-kodli rasmiy dala suv pasportini (PDF) yuklab oling
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {reportTab === 'passport' ? (
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              PDF yuklash / Chop etish
            </button>
          ) : (
            <button
              type="button"
              onClick={() => exportWorkspaceCsv(data, selectedFarmId)}
              className="px-4 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              CSV yuklab olish
            </button>
          )}
        </div>
      </div>

      <div className="no-print flex gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setReportTab('journal')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            reportTab === 'journal'
              ? 'bg-[#136F4E] text-white'
              : 'bg-white border border-[#DCE5DF] text-[#31483E]'
          }`}
        >
          Suv sarfi jurnali
        </button>
        <button
          type="button"
          onClick={() => setReportTab('passport')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-colors ${
            reportTab === 'passport'
              ? 'bg-[#136F4E] text-white'
              : 'bg-white border border-[#DCE5DF] text-[#31483E]'
          }`}
        >
          <QrCode className="w-4 h-4" />
          Dala suv pasporti (PDF / QR)
        </button>
      </div>

      {reportTab === 'journal' ? (
        <>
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
        </>
      ) : (
        <div className="space-y-4">
          <div className="no-print bg-white border border-[#E2EAE5] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#31483E]">
              <FileCheck2 className="w-4 h-4 text-[#136F4E] shrink-0" />
              <span>Pasport qamrovini tanlang (alohida dala yoki butun xo‘jalik):</span>
            </div>
            <select
              value={passportScope}
              onChange={(e) => setPassportScope(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
            >
              <option value="all">Butun xo‘jalik ({farmFields.length} ta dala)</option>
              {farmFields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({CROP_NAMES[f.crop]}, {formatHa(f.area)} ga)
                </option>
              ))}
            </select>
          </div>

          {/* Printable Water Passport Document */}
          <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 space-y-6 print:border-[#136F4E] print:rounded-none">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-[#E6EEE9] pb-6">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/image_f4228bac.png"
                    alt="TOMCHIAQL belgisi"
                    className="w-10 h-10 rounded-xl object-cover ring-1 ring-[#DCE5DF]"
                  />
                  <div>
                    <div className="text-xs font-bold tracking-wider uppercase text-[#136F4E]">
                      TOMCHIAQL v3 RAQAMLI AGRONOMIYA TIZIMI
                    </div>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#11261E]">
                      DALA SUV PASPORTI
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 pt-2 text-xs text-[#31483E]">
                  <div>
                    <span className="text-[#6B8075]">Pasport raqami: </span>
                    <strong className="font-mono-num text-[#11261E]">{passportCode}</strong>
                  </div>
                  <div>
                    <span className="text-[#6B8075]">Berilgan sana: </span>
                    <strong className="tabular-nums text-[#11261E]">
                      {formatDate(new Date().toISOString())}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#6B8075]">Xo‘jalik: </span>
                    <strong className="text-[#11261E]">{currentFarm?.name || 'Kiritilmagan'}</strong>
                  </div>
                  <div>
                    <span className="text-[#6B8075]">Hudud: </span>
                    <strong className="text-[#11261E]">{currentFarm?.location || 'O‘zbekiston'}</strong>
                  </div>
                  <div>
                    <span className="text-[#6B8075]">Koordinatalar: </span>
                    <strong className="font-mono-num text-[#11261E]">
                      {currentFarm
                        ? `${currentFarm.lat.toFixed(4)}, ${currentFarm.lon.toFixed(4)}`
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#6B8075]">Mas’ul fermer: </span>
                    <strong className="text-[#11261E]">{data.profile.name}</strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center p-3 rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] shrink-0 self-start">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Dala suv pasporti QR kodi"
                    className="w-32 h-32 rounded-lg"
                  />
                ) : (
                  <div className="w-32 h-32 rounded-lg bg-[#F0F5F2] flex items-center justify-center text-xs text-[#6B8075]">
                    QR tayyorlanmoqda
                  </div>
                )}
                <span className="mt-1.5 text-[10px] font-mono-num text-[#5E7268]">
                  {passportCode}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-xl border border-[#E6EEE9] bg-[#FAFDFB]">
                <div className="text-xs text-[#5E7268]">Pasport maydoni</div>
                <div className="mt-1.5 text-xl font-bold font-mono-num text-[#11261E]">
                  {formatHa(scopedAreaHa)} ga
                </div>
              </div>
              <div className="p-4 rounded-xl border border-[#E6EEE9] bg-[#FAFDFB]">
                <div className="text-xs text-[#5E7268]">Qayd etilgan suv sarfi</div>
                <div className="mt-1.5 text-xl font-bold font-mono-num text-[#11261E]">
                  {scopedWaterM3.toLocaleString('uz-UZ')} m³
                </div>
              </div>
              <div className="p-4 rounded-xl border border-[#E6EEE9] bg-[#FAFDFB]">
                <div className="text-xs text-[#5E7268]">Tejalgan suv hajmi</div>
                <div className="mt-1.5 text-xl font-bold font-mono-num text-[#136F4E]">
                  {Math.round(scopedSavedWaterM3).toLocaleString('uz-UZ')} m³
                </div>
              </div>
              <div className="p-4 rounded-xl border border-[#E6EEE9] bg-[#FAFDFB]">
                <div className="text-xs text-[#5E7268]">Nasos energiya xarajati</div>
                <div className="mt-1.5 text-xl font-bold font-mono-num text-[#11261E]">
                  {Math.round(scopedPumpCostUzs).toLocaleString('uz-UZ')} so‘m
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#11261E] mb-3">
                Dalalar va suv samaradorligi ko‘rsatkichlari
              </h3>
              {scopedFields.length === 0 ? (
                <p className="text-xs text-[#5E7268]">
                  Pasportda ko‘rsatish uchun avval dalalar bo‘limida kamida bitta maydon qo‘shing.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[540px]">
                    <thead>
                      <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                        <th className="py-2 pr-3">Dala nomi</th>
                        <th className="py-2 pr-3">Ekin</th>
                        <th className="py-2 pr-3 text-right">Maydon</th>
                        <th className="py-2 pr-3 text-right">Oxirgi namlik</th>
                        <th className="py-2 pl-3">Sho‘rlanish (EC)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F4F2] text-sm">
                      {scopedFields.map((f) => {
                        const moisture = latestSensorByField.get(f.id);
                        const sal = latestSalinityByField.get(f.id);
                        return (
                          <tr key={f.id}>
                            <td className="py-2.5 pr-3 font-semibold text-[#11261E]">{f.name}</td>
                            <td className="py-2.5 pr-3 text-[#31483E]">{CROP_NAMES[f.crop]}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-num">
                              {formatHa(f.area)} ga
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono-num">
                              {moisture !== undefined ? `${moisture}%` : '—'}
                            </td>
                            <td className="py-2.5 pl-3 text-[#5E7268]">
                              {sal ? `${sal.ec} dS/m (${sal.label})` : 'Tekshirilmagan'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#E6EEE9] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#5E7268]">
              <div>
                Hisoblangan subsidiya salohiyati:{' '}
                <strong className="font-mono-num text-[#11261E]">
                  {Math.round(scopedSubsidyUzs).toLocaleString('uz-UZ')} so‘m
                </strong>
              </div>
              <div>
                Ushbu hujjat TOMCHIAQL v3 platformasida avtomatik shakllantirildi · QR orqali tekshiriladi
              </div>
            </div>
          </div>
        </div>
      )}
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
        <p className="text-sm text-[#5E7268]">
          Fasllar va Yangi yil dizayni, foydalanuvchi profili hamda xo‘jalik koordinatalari
        </p>
      </div>

      <SeasonalSettingsCard onNotify={onNotify} />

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
