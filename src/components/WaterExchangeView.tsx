import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Farm,
  UZ_REGIONS,
  WaterExchangeListing,
  WaterIncidentReport,
  WaterIncidentType,
} from '../types';
import { getClientId } from '../lib/telemetry';
import { useSeason } from './SeasonalProvider';

interface WaterExchangeViewProps {
  currentFarm: Farm | undefined;
  displayName: string;
  onNotify: (msg: string) => void;
}

const INCIDENT_LABELS: Record<WaterIncidentType, string> = {
  canal_leak: 'Ariq / kanal yorilishi',
  pipe_burst: 'Quvur oqishi',
  saline_seep: 'Sizot / sho‘r suvi chiqishi',
  waste: 'Suv isrofi',
};

const SEVERITY_COLORS: Record<'low' | 'medium' | 'high', string> = {
  low: '#2F855A',
  medium: '#D97706',
  high: '#DC2626',
};

const KIND_LABELS: Record<'offer' | 'request' | 'swap', string> = {
  offer: 'Suv beraman',
  request: 'Suv kerak',
  swap: 'Navbat almashtirish',
};

const INCIDENT_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

const IncidentMapBridge: React.FC<{
  panRef: React.MutableRefObject<((lat: number, lng: number, zoom?: number) => void) | null>;
}> = ({ panRef }) => {
  const map = useMap('tomchiaql-incidents-map');
  useEffect(() => {
    panRef.current = (lat: number, lng: number, zoom = 14) => {
      if (!map) return;
      map.panTo({ lat, lng });
      map.setZoom(zoom);
    };
    return () => {
      panRef.current = null;
    };
  }, [map, panRef]);
  return null;
};

export const WaterExchangeView: React.FC<WaterExchangeViewProps> = ({
  currentFarm,
  displayName,
  onNotify,
}) => {
  const { meta } = useSeason();
  const [tab, setTab] = useState<'exchange' | 'incidents'>('exchange');

  // Exchanges state
  const [exchanges, setExchanges] = useState<WaterExchangeListing[]>([]);
  const [kind, setKind] = useState<'offer' | 'request' | 'swap'>('offer');
  const [canalName, setCanalName] = useState('');
  const [region, setRegion] = useState(UZ_REGIONS[0].name);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState('18:00–20:00');
  const [hours, setHours] = useState('2');
  const [contactNote, setContactNote] = useState('');
  const [description, setDescription] = useState('');
  const [busyEx, setBusyEx] = useState(false);

  // Incidents state
  const [incidents, setIncidents] = useState<WaterIncidentReport[]>([]);
  const [incType, setIncType] = useState<WaterIncidentType>('canal_leak');
  const [incSeverity, setIncSeverity] = useState<'low' | 'medium' | 'high'>('high');
  const [incTitle, setIncTitle] = useState('');
  const [incDesc, setIncDesc] = useState('');
  const [incLat, setIncLat] = useState(currentFarm?.lat ?? 41.2995);
  const [incLon, setIncLon] = useState(currentFarm?.lon ?? 69.2401);
  const [incPhoto, setIncPhoto] = useState<string>('');
  const [busyInc, setBusyInc] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<WaterIncidentReport | null>(null);

  const panMapRef = useRef<((lat: number, lng: number, zoom?: number) => void) | null>(null);

  async function loadExchanges() {
    try {
      const res = await fetch('/api/community/exchanges');
      if (res.ok) {
        const json = await res.json();
        setExchanges(Array.isArray(json.items) ? json.items : []);
      }
    } catch {
      // Offline ignore
    }
  }

  async function loadIncidents() {
    try {
      const res = await fetch('/api/community/incidents');
      if (res.ok) {
        const json = await res.json();
        setIncidents(Array.isArray(json.items) ? json.items : []);
      }
    } catch {
      // Offline ignore
    }
  }

  useEffect(() => {
    loadExchanges();
    loadIncidents();
  }, []);

  async function handleCreateExchange(e: React.FormEvent) {
    e.preventDefault();
    setBusyEx(true);
    try {
      const res = await fetch('/api/community/exchanges', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': getClientId(),
        },
        body: JSON.stringify({
          kind,
          canalName,
          region,
          date,
          timeSlot,
          hours: Number(hours),
          authorName: displayName || 'Fermer',
          contactNote,
          description,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'E’lon saqlanmadi.');
      setExchanges((prev) => [json.item, ...prev]);
      setCanalName('');
      setContactNote('');
      setDescription('');
      onNotify('Suv navbati e’loni barcha fermerlarga joylashtirildi.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setBusyEx(false);
    }
  }

  async function handleToggleExchange(item: WaterExchangeListing) {
    const nextStatus = item.status === 'open' ? 'reserved' : 'open';
    const res = await fetch(`/api/community/exchanges/${item.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': getClientId(),
      },
      body: JSON.stringify({
        status: nextStatus,
        reservedBy: displayName || 'Fermer',
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setExchanges((prev) => prev.map((x) => (x.id === item.id ? json.item : x)));
      onNotify(nextStatus === 'reserved' ? 'Suv navbati band qilindi.' : 'E’lon qayta ochildi.');
    }
  }

  async function handleDeleteExchange(id: string) {
    const res = await fetch(`/api/community/exchanges/${id}`, {
      method: 'DELETE',
      headers: { 'x-client-id': getClientId() },
    });
    if (res.ok) {
      setExchanges((prev) => prev.filter((x) => x.id !== id));
      onNotify('E’lon o‘chirildi.');
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      onNotify('Qurilmada GPS qo‘llab-quvvatlanmaydi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setIncLat(lat);
        setIncLon(lon);
        panMapRef.current?.(lat, lon, 14);
        onNotify('Joriy GPS koordinatalari olindi.');
      },
      () => onNotify('GPS ruxsati berilmadi. Xaritadan bosib nuqta tanlang.')
    );
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300_000) {
      onNotify('Rasm hajmi 300 KB dan kichik bo‘lishi kerak.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setIncPhoto(String(reader.result || ''));
    reader.readAsDataURL(file);
  }

  async function handleCreateIncident(e: React.FormEvent) {
    e.preventDefault();
    setBusyInc(true);
    try {
      const res = await fetch('/api/community/incidents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': getClientId(),
        },
        body: JSON.stringify({
          type: incType,
          severity: incSeverity,
          title: incTitle,
          description: incDesc,
          lat: incLat,
          lon: incLon,
          reporterName: displayName || 'Fermer',
          photoDataUrl: incPhoto || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Nuqta saqlanmadi.');
      setIncidents((prev) => [json.item, ...prev]);
      setIncTitle('');
      setIncDesc('');
      setIncPhoto('');
      onNotify('Suv isrofi nuqtasi umumiy xaritaga qo‘shildi.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setBusyInc(false);
    }
  }

  async function handleToggleIncident(item: WaterIncidentReport) {
    const nextStatus = item.status === 'open' ? 'resolved' : 'open';
    const res = await fetch(`/api/community/incidents/${item.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': getClientId(),
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const json = await res.json();
      setIncidents((prev) => prev.map((x) => (x.id === item.id ? json.item : x)));
      onNotify(nextStatus === 'resolved' ? 'Muammo tuzatildi deb belgilandi.' : 'Qayta ochildi.');
    }
  }

  async function handleDeleteIncident(id: string) {
    const res = await fetch(`/api/community/incidents/${id}`, {
      method: 'DELETE',
      headers: { 'x-client-id': getClientId() },
    });
    if (res.ok) {
      setIncidents((prev) => prev.filter((x) => x.id !== id));
      onNotify('Nuqta o‘chirildi.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--season-ink)]">
            Suv birjasi va isrof xaritasi
          </h1>
          <p className="text-sm text-[#5E7268] mt-0.5">
            Qo‘shni fermerlar bilan ortiqcha suv navbatini almashing yoki ariq/quvur avariyasini
            umumiy xaritaga belgilang.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[var(--season-surface-soft)] border border-[var(--season-border)] self-start shrink-0">
          <button
            type="button"
            onClick={() => setTab('exchange')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === 'exchange' ? 'text-white shadow-xs' : 'text-[#496157]'
            }`}
            style={tab === 'exchange' ? { backgroundColor: meta.accentHex } : undefined}
          >
            Navbat almashish ({exchanges.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('incidents')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === 'incidents' ? 'text-white shadow-xs' : 'text-[#496157]'
            }`}
            style={tab === 'incidents' ? { backgroundColor: meta.accentHex } : undefined}
          >
            Isrof xaritasi ({incidents.length})
          </button>
        </div>
      </div>

      {tab === 'exchange' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleCreateExchange}
            className="lg:col-span-4 bg-white border border-[var(--season-border)] rounded-2xl p-5 space-y-3.5"
          >
            <h2 className="text-base font-bold text-[var(--season-ink)] flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4" style={{ color: meta.accentHex }} />
              Yangi e’lon qo‘shish
            </h2>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--season-surface-soft)]">
              {(['offer', 'request', 'swap'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                    kind === k ? 'bg-white text-[var(--season-ink)] shadow-xs' : 'text-[#5E7268]'
                  }`}
                >
                  {KIND_LABELS[k]}
                </button>
              ))}
            </div>

            <input
              required
              value={canalName}
              onChange={(e) => setCanalName(e.target.value)}
              placeholder="Ariq yoki kanal nomi (masalan: Bo‘zsuv №3)"
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--season-border)] text-sm focus:outline-none"
            />

            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--season-border)] bg-white text-sm focus:outline-none"
            >
              {UZ_REGIONS.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--season-border)] text-xs font-mono-num focus:outline-none"
              />
              <input
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                placeholder="18:00–20:00"
                className="w-full px-3 py-2 rounded-xl border border-[var(--season-border)] text-xs focus:outline-none"
              />
            </div>

            <input
              type="number"
              min="0.5"
              max="48"
              step="0.5"
              required
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="Soat miqdori"
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--season-border)] text-sm font-mono-num focus:outline-none"
            />

            <input
              value={contactNote}
              onChange={(e) => setContactNote(e.target.value)}
              placeholder="Aloqa (telefon yoki chat nomi)"
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--season-border)] text-sm focus:outline-none"
            />

            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Qo‘shimcha izoh…"
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--season-border)] text-sm focus:outline-none resize-none"
            />

            <button
              type="submit"
              disabled={busyEx}
              className="w-full px-4 py-2.5 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:brightness-95 disabled:opacity-50"
              style={{ backgroundColor: meta.accentHex }}
            >
              <Plus className="w-4 h-4" />
              E’lonni joylash
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-[var(--season-border)] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--season-ink)]">Faol suv e’lonlari</h2>
            {exchanges.length === 0 ? (
              <p className="text-sm text-[#5E7268] py-8 text-center">
                Hozircha e’lonlar yo‘q. Birinchi bo‘lib ortiqcha suv soatingiz yoki almashish
                taklifingizni joylashtiring.
              </p>
            ) : (
              <div className="space-y-3">
                {exchanges.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 space-y-2 ${
                      item.status === 'reserved'
                        ? 'border-[#DCE5DF] bg-[#F8FAF9] opacity-80'
                        : 'border-[var(--season-border)] bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className="font-bold"
                            style={{
                              color:
                                item.kind === 'offer'
                                  ? '#0F6E4C'
                                  : item.kind === 'request'
                                  ? '#B45309'
                                  : meta.accentHex,
                            }}
                          >
                            {KIND_LABELS[item.kind]}
                          </span>
                          <span className="text-[#A0B0A7]">·</span>
                          <span className="text-[#5E7268]">{item.region}</span>
                        </div>
                        <div className="text-sm font-bold text-[var(--season-ink)] mt-0.5">
                          {item.canalName} — {item.hours} soat
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleExchange(item)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] text-xs font-semibold"
                          style={{ color: meta.accentHex }}
                        >
                          {item.status === 'open' ? 'Band qilish' : 'Qayta ochish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExchange(item.id)}
                          className="p-1.5 rounded-lg text-[#6B8075] hover:text-red-600 hover:bg-red-50"
                          aria-label="O‘chirish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#496157] tabular-nums">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {item.date} · {item.timeSlot}
                      </span>
                      <span>Muallif: {item.authorName}</span>
                      {item.contactNote && <span>Aloqa: {item.contactNote}</span>}
                    </div>
                    {item.description && (
                      <p className="text-xs text-[#5E7268] leading-relaxed">{item.description}</p>
                    )}
                    {item.status === 'reserved' && (
                      <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Band qilingan ({item.reservedBy || 'Fermer'})
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'incidents' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleCreateIncident}
            className="lg:col-span-4 bg-white border border-[var(--season-border)] rounded-2xl p-5 space-y-3.5"
          >
            <h2 className="text-base font-bold text-[var(--season-ink)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Muammo nuqtasini belgilash
            </h2>

            <select
              value={incType}
              onChange={(e) => setIncType(e.target.value as WaterIncidentType)}
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--season-border)] bg-white text-sm"
            >
              {(Object.keys(INCIDENT_LABELS) as WaterIncidentType[]).map((t) => (
                <option key={t} value={t}>
                  {INCIDENT_LABELS[t]}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--season-surface-soft)]">
              {(
                [
                  { id: 'low', label: 'Past' },
                  { id: 'medium', label: 'O‘rta' },
                  { id: 'high', label: 'Shoshilinch' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setIncSeverity(s.id)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                    incSeverity === s.id ? 'bg-white text-[var(--season-ink)] shadow-xs' : 'text-[#5E7268]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <input
              required
              value={incTitle}
              onChange={(e) => setIncTitle(e.target.value)}
              placeholder="Qisqa sarlavha (masalan: Quvur yorilib oqmoqda)"
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--season-border)] text-sm focus:outline-none"
            />

            <textarea
              rows={2}
              value={incDesc}
              onChange={(e) => setIncDesc(e.target.value)}
              placeholder="Joy belgilari va batafsil tavsif…"
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--season-border)] text-sm focus:outline-none resize-none"
            />

            <div className="flex items-center justify-between gap-2 text-xs text-[#5E7268] font-mono-num">
              <span>
                {incLat.toFixed(4)}, {incLon.toFixed(4)}
              </span>
              <button
                type="button"
                onClick={handleUseGps}
                className="font-sans font-semibold flex items-center gap-1 hover:underline"
                style={{ color: meta.accentHex }}
              >
                <MapPin className="w-3.5 h-3.5" />
                GPS olish
              </button>
            </div>

            <label className="block text-xs text-[#496157]">
              Rasm (ixtiyoriy, 300 KB gacha):
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="mt-1 block w-full text-xs text-[#5E7268]"
              />
            </label>

            <button
              type="submit"
              disabled={busyInc}
              className="w-full px-4 py-2.5 rounded-xl text-white text-sm font-semibold hover:brightness-95 disabled:opacity-50"
              style={{ backgroundColor: meta.accentHex }}
            >
              Xaritaga qo‘shish
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white border border-[var(--season-border)] rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[var(--season-border)] text-xs text-[#5E7268]">
                Xaritadan istalgan nuqtani bosib koordinatani tanlang. Qizil — shoshilinch, sariq —
                o‘rta, yashil — tuzatilgan.
              </div>
              <div className="w-full h-[300px] sm:h-[340px]">
                <GoogleMap
                  id="tomchiaql-incidents-map"
                  mapId="DEMO_MAP_ID"
                  defaultCenter={{ lat: incLat, lng: incLon }}
                  defaultZoom={11}
                  mapTypeId="hybrid"
                  gestureHandling="greedy"
                  streetViewControl={false}
                  fullscreenControl
                  internalUsageAttributionIds={INCIDENT_ATTRIBUTION_IDS}
                  style={{ width: '100%', height: '100%' }}
                  onClick={(ev) => {
                    if (!ev.detail.latLng) return;
                    const lat = Number(ev.detail.latLng.lat.toFixed(5));
                    const lon = Number(ev.detail.latLng.lng.toFixed(5));
                    setIncLat(lat);
                    setIncLon(lon);
                    setSelectedIncident(null);
                  }}
                >
                  <IncidentMapBridge panRef={panMapRef} />

                  {/* Picker marker for new report coordinates */}
                  <AdvancedMarker
                    position={{ lat: incLat, lng: incLon }}
                    title="Tanlangan nuqta"
                  >
                    <div className="w-4 h-4 rounded-full bg-white border-[3px] border-[#135E7A] shadow-md" />
                  </AdvancedMarker>

                  {/* Reported water leak/waste markers */}
                  {incidents.map((item) => {
                    const color =
                      item.status === 'resolved' ? '#16A34A' : SEVERITY_COLORS[item.severity];
                    return (
                      <AdvancedMarker
                        key={item.id}
                        position={{ lat: item.lat, lng: item.lon }}
                        title={item.title}
                        onClick={() => setSelectedIncident(item)}
                      >
                        <div
                          className="w-5 h-5 rounded-full border-2 border-white shadow-md cursor-pointer"
                          style={{ backgroundColor: color }}
                        />
                      </AdvancedMarker>
                    );
                  })}

                  {selectedIncident && (
                    <InfoWindow
                      position={{ lat: selectedIncident.lat, lng: selectedIncident.lon }}
                      maxWidth={240}
                      onCloseClick={() => setSelectedIncident(null)}
                    >
                      <div className="text-xs leading-relaxed text-[#11261E] space-y-1 pr-1">
                        <strong className="text-[13px] block">{selectedIncident.title}</strong>
                        <div className="text-[#496157]">
                          {INCIDENT_LABELS[selectedIncident.type]} ·{' '}
                          {selectedIncident.status === 'resolved' ? 'Tuzatildi' : 'Ochiq'}
                        </div>
                        {selectedIncident.description && (
                          <p className="text-[#5E7268]">{selectedIncident.description}</p>
                        )}
                        {selectedIncident.photoDataUrl && (
                          <img
                            src={selectedIncident.photoDataUrl}
                            alt={selectedIncident.title}
                            className="w-full h-24 object-cover rounded-lg border border-[#DCE5DF] mt-1"
                          />
                        )}
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </div>
            </div>

            <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-[var(--season-ink)]">
                Belgilangan muammolar ({incidents.length})
              </h2>
              {incidents.length === 0 ? (
                <p className="text-sm text-[#5E7268] py-4">
                  Hozircha suv isrofi yoki avariya nuqtalari kiritilmagan.
                </p>
              ) : (
                <div className="divide-y divide-[var(--season-border)]">
                  {incidents.map((item) => (
                    <div
                      key={item.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {item.photoDataUrl && (
                          <img
                            src={item.photoDataUrl}
                            alt={item.title}
                            className="w-16 h-16 rounded-xl object-cover border border-[var(--season-border)] shrink-0"
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor:
                                  item.status === 'resolved'
                                    ? '#16A34A'
                                    : SEVERITY_COLORS[item.severity],
                              }}
                            />
                            <span className="font-semibold text-[#5E7268]">
                              {INCIDENT_LABELS[item.type]}
                            </span>
                            <span className="text-[#A0B0A7]">·</span>
                            <span className="font-mono-num text-[#6B8075]">
                              {item.lat.toFixed(4)}, {item.lon.toFixed(4)}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-[var(--season-ink)]">
                            {item.title}
                          </div>
                          {item.description && (
                            <p className="text-xs text-[#496157]">{item.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleIncident(item)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] text-xs font-semibold whitespace-nowrap"
                          style={{ color: meta.accentHex }}
                        >
                          {item.status === 'open' ? 'Tuzatildi' : 'Qayta ochish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteIncident(item.id)}
                          className="p-1.5 rounded-lg text-[#6B8075] hover:text-red-600 hover:bg-red-50"
                          aria-label="O‘chirish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
