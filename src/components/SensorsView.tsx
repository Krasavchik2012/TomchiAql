import React, { useCallback, useEffect, useState } from 'react';
import { Field, SensorReading } from '../types';
import { formatDate, getLatestSensor, uid } from '../lib/geo';
import {
  BatteryCharging,
  Check,
  Copy,
  Cpu,
  Download,
  RefreshCw,
  Send,
  Trash2,
  Wifi,
} from 'lucide-react';

interface IoTPacket {
  id: string;
  deviceId: string;
  fieldName: string;
  moisturePct: number;
  tempC: number;
  ecDsM: number | null;
  ph: number | null;
  batteryPct: number | null;
  receivedAt: string;
}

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

  // IoT ESP32 live bridge state
  const [iotPackets, setIotPackets] = useState<IoTPacket[]>([]);
  const [iotLoading, setIotLoading] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'url' | 'json' | null>(null);

  useEffect(() => {
    if (!farmFields.some((f) => f.id === fieldId)) {
      setFieldId(farmFields[0]?.id || '');
    }
  }, [farmFields, fieldId]);

  const fetchIotPackets = useCallback(async () => {
    setIotLoading(true);
    try {
      const res = await fetch('/api/iot/readings');
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.readings)) {
        setIotPackets(json.readings);
      }
    } catch {
      // Ignore offline
    } finally {
      setIotLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIotPackets();
  }, [fetchIotPackets]);

  async function handleSendTestPacket() {
    setSendingTest(true);
    try {
      const selectedField = farmFields.find((f) => f.id === fieldId);
      const demoMoisture = Number((28 + Math.random() * 34).toFixed(1));
      const demoTemp = Number((17 + Math.random() * 11).toFixed(1));
      const demoEc = Number((1.1 + Math.random() * 3.1).toFixed(2));
      const demoPh = Number((6.4 + Math.random() * 1.1).toFixed(1));
      const demoBatt = Math.round(72 + Math.random() * 26);

      const res = await fetch('/api/iot/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: 'ESP32-TOMCHI-01',
          fieldName: selectedField?.name || 'Sinov dalasi',
          moisturePct: demoMoisture,
          tempC: demoTemp,
          ecDsM: demoEc,
          ph: demoPh,
          batteryPct: demoBatt,
        }),
      });
      if (!res.ok) throw new Error('Server xatosi');
      const json = await res.json();
      if (json.packet) {
        setIotPackets((prev) => [json.packet as IoTPacket, ...prev].slice(0, 25));
      }
      onNotify(`ESP32 sinov signali qabul qilindi: ${demoMoisture}% · ${demoTemp}°C`);
    } catch {
      onNotify('Sinov signalini yuborib bo‘lmadi. Internet yoki serverni tekshiring.');
    } finally {
      setSendingTest(false);
    }
  }

  function handleImportPacket(pkt: IoTPacket) {
    if (!selectedFarmId || !fieldId) {
      onNotify('Avval saqlash uchun dala tanlang.');
      return;
    }
    onAddReading({
      id: uid(),
      farmId: selectedFarmId,
      fieldId,
      moisture: pkt.moisturePct,
      soilTemp: pkt.tempC,
      createdAt: pkt.receivedAt,
      source: 'demo-example',
    });
    const fieldName = farmFields.find((f) => f.id === fieldId)?.name || 'Dala';
    onNotify(`IoT signali «${fieldName}» jurnaliga saqlandi.`);
  }

  function handleCopy(text: string, key: 'url' | 'json') {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    });
  }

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

  const endpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/iot/ingest`
      : 'https://tomchiaql.onrender.com/api/iot/ingest';
  const sampleJson = JSON.stringify(
    {
      deviceId: 'ESP32-TOMCHI-01',
      fieldName: farmFields[0]?.name || '1-dala',
      moisturePct: 42.5,
      tempC: 21.3,
      ecDsM: 2.1,
      ph: 6.9,
      batteryPct: 88,
    },
    null,
    2
  );

  const fieldMap = new Map(farmFields.map((f) => [f.id, f]));
  const farmHistory = sensors
    .filter((s) => s.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Dala kuzatuvlari va IoT datchik</h1>
        <p className="text-sm text-[#5E7268]">
          Tuproq namligi va haroratini qo‘lda kiriting yoki arzon ESP32 datchigidan jonli qabul qiling
        </p>
      </div>

      {/* ESP32 / IoT Live Hardware Bridge */}
      <section className="bg-white border border-[#C8E3D4] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#EBF6F0] text-[#136F4E] flex items-center justify-center shrink-0">
              <Cpu className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-[#11261E]">
                  IoT datchik (ESP32) jonli ulanish ko‘prigi
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#136F4E]">
                  <Wifi className="w-3 h-3" /> Tayyor API
                </span>
              </div>
              <p className="text-xs text-[#5E7268] mt-0.5">
                Qurilmasiz ham to‘liq ishlaydi — agar $5 lik ESP32 va tuproq namlik datchigi
                ulasangiz, ma’lumot shu yerga real vaqtda tushadi.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={fetchIotPackets}
              disabled={iotLoading}
              className="px-3 py-2 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F4F8F5] text-xs font-semibold text-[#11261E] inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${iotLoading ? 'animate-spin' : ''}`} />
              Yangilash
            </button>
            <button
              type="button"
              onClick={handleSendTestPacket}
              disabled={sendingTest}
              className="px-3.5 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingTest ? 'Yuborilmoqda…' : 'Sinov signali yuborish'}
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-4 items-start">
          {/* Wiring & Endpoint Guide */}
          <div className="lg:col-span-5 space-y-3">
            <div className="p-3 rounded-xl bg-[#F4F8F5] border border-[#E2EAE5] space-y-2 text-xs">
              <div className="font-bold text-[#11261E]">ESP32 ulanish sxemasi (3 sim)</div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-[#31483E]">
                <div className="p-2 rounded-lg bg-white border border-[#DCE5DF]">
                  <div className="text-[#6B8075]">VCC</div>
                  <strong>3.3V</strong>
                </div>
                <div className="p-2 rounded-lg bg-white border border-[#DCE5DF]">
                  <div className="text-[#6B8075]">GND</div>
                  <strong>GND</strong>
                </div>
                <div className="p-2 rounded-lg bg-white border border-[#DCE5DF]">
                  <div className="text-[#6B8075]">AO (Signal)</div>
                  <strong>GPIO 34</strong>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F4F8F5] border border-[#E2EAE5] space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#11261E]">POST endpoint</span>
                <button
                  type="button"
                  onClick={() => handleCopy(endpointUrl, 'url')}
                  className="text-[11px] font-semibold text-[#136F4E] inline-flex items-center gap-1 hover:underline"
                >
                  {copiedKey === 'url' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedKey === 'url' ? 'Nusxalandi' : 'Nusxalash'}
                </button>
              </div>
              <div className="font-mono text-[11px] text-[#31483E] break-all bg-white border border-[#DCE5DF] rounded-lg px-2.5 py-1.5">
                {endpointUrl}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs pt-1">
                <span className="font-semibold text-[#3C5349]">JSON namunasi</span>
                <button
                  type="button"
                  onClick={() => handleCopy(sampleJson, 'json')}
                  className="text-[11px] font-semibold text-[#136F4E] inline-flex items-center gap-1 hover:underline"
                >
                  {copiedKey === 'json' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedKey === 'json' ? 'Nusxalandi' : 'Nusxalash'}
                </button>
              </div>
              <pre className="font-mono text-[10.5px] leading-snug text-[#31483E] bg-white border border-[#DCE5DF] rounded-lg p-2.5 overflow-x-auto">
                {sampleJson}
              </pre>
            </div>
          </div>

          {/* Live incoming IoT packets */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-[#11261E]">
                Oxirgi qabul qilingan signallar ({iotPackets.length})
              </div>
              <span className="text-[11px] text-[#6B8075]">
                Jurnalga 1 bosishda saqlashingiz mumkin
              </span>
            </div>

            {iotPackets.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#FAFDFB] border border-dashed border-[#C8E3D4] text-center text-xs text-[#5E7268]">
                Hozircha signal kelmagan. Hakamlar oldida jonli ko‘rsatish uchun yuqoridagi{' '}
                <strong>«Sinov signali yuborish»</strong> tugmasini bosing.
              </div>
            ) : (
              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {iotPackets.slice(0, 8).map((pkt) => (
                  <div
                    key={pkt.id}
                    className="p-3 rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="font-mono text-[#136F4E]">{pkt.deviceId}</strong>
                        <span className="text-[#5E7268]">· {pkt.fieldName}</span>
                        <span className="text-[11px] text-[#6B8075] tabular-nums">
                          {formatDate(pkt.receivedAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap font-mono-num text-[#11261E]">
                        <span>Namlik: <strong>{pkt.moisturePct}%</strong></span>
                        <span>Harorat: <strong>{pkt.tempC}°C</strong></span>
                        {pkt.ecDsM !== null && <span>EC: <strong>{pkt.ecDsM}</strong></span>}
                        {pkt.ph !== null && <span>pH: <strong>{pkt.ph}</strong></span>}
                        {pkt.batteryPct !== null && (
                          <span className="inline-flex items-center gap-1 text-[#5E7268]">
                            <BatteryCharging className="w-3.5 h-3.5 text-[#136F4E]" />
                            {pkt.batteryPct}%
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleImportPacket(pkt)}
                      disabled={farmFields.length === 0}
                      className="px-3 py-1.5 rounded-lg bg-[#EBF6F0] hover:bg-[#DDF0E6] text-[#0E573D] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Dalaga saqlash
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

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
            TOMCHIAQL maxsus sensor talab qilmaydi. Qiymatlar fermerning qo‘lda o‘lchovi,
            laboratoriya natijalari yoki yuqoridagi ESP32 datchigi asosida kiritiladi.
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
