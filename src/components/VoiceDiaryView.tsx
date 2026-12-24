import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CalendarDays,
  Camera,
  CheckCircle2,
  Droplets,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  AgroTask,
  AgroTaskCategory,
  CROP_NAMES,
  Field,
  Observation,
  PumpExpenseLog,
  SensorReading,
  VoiceDiaryEntry,
  WaterLog,
} from '../types';
import { uid, formatDate } from '../lib/geo';
import { getClientId } from '../lib/telemetry';
import { useSeason } from './SeasonalProvider';

interface ParsedVoiceDiary {
  summary: string;
  sensorEntries: {
    fieldId: string;
    fieldName: string;
    moisture: number;
    soilTemp: number;
  }[];
  waterLogs: {
    fieldId: string;
    fieldName: string;
    liters: number;
    source: string;
  }[];
  pumpExpenses: {
    fieldId: string;
    fieldName: string;
    pumpType: 'electric' | 'diesel';
    hours: number;
    ratePerHr?: number;
    unitPriceUzs?: number;
    notes: string;
  }[];
  agroTasks: {
    fieldId: string;
    fieldName: string;
    title: string;
    category: AgroTaskCategory;
    done: boolean;
    dueDate?: string;
  }[];
  observations: {
    fieldId: string;
    fieldName: string;
    note: string;
  }[];
}

interface VoiceDiaryViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  voiceDiaryLogs: VoiceDiaryEntry[];
  onApplyEntries: (payload: {
    sensors: SensorReading[];
    waterLogs: WaterLog[];
    pumpExpenses: PumpExpenseLog[];
    agroTasks: AgroTask[];
    observations: Observation[];
    diaryEntry: VoiceDiaryEntry;
  }) => void;
  onDeleteDiaryLog: (id: string) => void;
  onNotify: (msg: string) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

const SAMPLE_PHRASES = [
  'Paxta maydoni B da namlik 32 foiz, tuproq harorati 21 daraja, nasos 3 soat ishladi',
  'Bug‘doy maydoni A ga 150 kub suv berdik, ertaga azotli o‘g‘itlash rejasi bor',
  'Pomidor maydoni C da pastki barglar biroz sarg‘aygan, ertaga ko‘rib chiqamiz',
];

export const VoiceDiaryView: React.FC<VoiceDiaryViewProps> = ({
  selectedFarmId,
  farmFields,
  voiceDiaryLogs,
  onApplyEntries,
  onDeleteDiaryLog,
  onNotify,
}) => {
  const { meta } = useSeason();
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedVoiceDiary | null>(null);
  const [previewText, setPreviewText] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const farmLogs = voiceDiaryLogs
    .filter((l) => !selectedFarmId || l.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  async function analyzeText(rawInput: string) {
    const clean = rawInput.trim();
    if (clean.length < 3) {
      setError('Kamida bitta qisqa jumla ayting yoki yozing.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    setPreview(null);
    try {
      const res = await fetch('/api/ai/voice-diary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': getClientId(),
        },
        body: JSON.stringify({
          text: clean,
          fields: farmFields.map((f) => ({
            id: f.id,
            name: f.name,
            crop: CROP_NAMES[f.crop],
            areaHa: f.area,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Matnni tahlil qilib bo‘lmadi.');
      setPreview(json as ParsedVoiceDiary);
      setPreviewText(clean);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI bilan aloqada xatolik yuz berdi.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function startRecording() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Brauzeringiz mikrofon orqali yozishni qo‘llab-quvvatlamaydi. Quyidagi maydonga yozishingiz mumkin.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      cancelRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setRecording(false);
        setRecSeconds(0);

        if (cancelRef.current || chunksRef.current.length === 0) return;

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const res = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-client-id': getClientId(),
            },
            body: JSON.stringify({
              audioBase64,
              mimeType: blob.type || 'audio/webm',
            }),
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || 'Ovozni matnga o‘girib bo‘lmadi.');
          const spoken = String(json.text || '').trim();
          setText(spoken);
          if (spoken) {
            await analyzeText(spoken);
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Ovoz tahlilida xatolik.');
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecSeconds(0);
      timerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      setError('Mikrofonga ruxsat berilmadi. Brauzer sozlamalaridan mikrofonga ruxsat bering.');
    }
  }

  function stopRecording(cancel = false) {
    cancelRef.current = cancel;
    mediaRecorderRef.current?.stop();
  }

  function resolveField(fieldId: string, fieldName: string): Field | undefined {
    if (fieldId) {
      const exact = farmFields.find((f) => f.id === fieldId);
      if (exact) return exact;
    }
    const lower = fieldName.trim().toLowerCase();
    if (lower) {
      const byName = farmFields.find(
        (f) => f.name.toLowerCase().includes(lower) || lower.includes(f.name.toLowerCase())
      );
      if (byName) return byName;
    }
    return farmFields[0];
  }

  function handleConfirmSave() {
    if (!preview || !selectedFarmId) {
      onNotify('Avval xo‘jalik yarating yoki tanlang.');
      return;
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);

    const newSensors: SensorReading[] = (preview.sensorEntries || [])
      .map((s): SensorReading | null => {
        const f = resolveField(s.fieldId, s.fieldName);
        if (!f) return null;
        return {
          id: uid(),
          farmId: selectedFarmId,
          fieldId: f.id,
          moisture: Math.max(0, Math.min(100, Math.round(Number(s.moisture) || 0))),
          soilTemp: Math.round(Number(s.soilTemp) || 0),
          createdAt: nowIso,
          source: 'manual',
        };
      })
      .filter((x): x is SensorReading => x !== null);

    const newWaterLogs: WaterLog[] = (preview.waterLogs || [])
      .map((w) => {
        const f = resolveField(w.fieldId, w.fieldName);
        const liters = Math.max(0, Math.round(Number(w.liters) || 0));
        if (!f || liters <= 0) return null;
        return {
          id: uid(),
          farmId: selectedFarmId,
          fieldId: f.id,
          liters,
          date: nowIso,
          source: w.source || 'Ovozli dala kundaligi',
        };
      })
      .filter((x): x is WaterLog => Boolean(x));

    const newPumpExpenses: PumpExpenseLog[] = (preview.pumpExpenses || [])
      .map((p) => {
        const f = resolveField(p.fieldId, p.fieldName);
        const hours = Math.max(0, Number(p.hours) || 0);
        if (!f || hours <= 0) return null;
        const pumpType = p.pumpType === 'diesel' ? 'diesel' : 'electric';
        const ratePerHr = Number(p.ratePerHr) || (pumpType === 'diesel' ? 6 : 12);
        const unitPriceUzs = Number(p.unitPriceUzs) || (pumpType === 'diesel' ? 12500 : 900);
        const totalCostUzs = Math.round(hours * ratePerHr * unitPriceUzs);
        return {
          id: uid(),
          farmId: selectedFarmId,
          fieldId: f.id,
          fieldName: f.name,
          areaHa: f.area,
          pumpType,
          hours,
          ratePerHr,
          unitPriceUzs,
          waterVolumeM3: 0,
          totalCostUzs,
          costPerHaUzs: f.area > 0 ? Math.round(totalCostUzs / f.area) : totalCostUzs,
          date: today,
          notes: p.notes || 'Ovozli kundalikdan kiritildi',
        };
      })
      .filter((x): x is PumpExpenseLog => Boolean(x));

    const newTasks: AgroTask[] = (preview.agroTasks || [])
      .map((t) => {
        const f = resolveField(t.fieldId, t.fieldName);
        if (!f || !t.title.trim()) return null;
        return {
          id: uid(),
          farmId: selectedFarmId,
          fieldId: f.id,
          fieldName: f.name,
          crop: f.crop,
          plantingDate: today,
          title: t.title.trim(),
          stageLabel: 'Ovozli kundalik',
          dueDate: t.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate) ? t.dueDate : today,
          category: t.category || 'cultivation',
          done: Boolean(t.done),
          notes: 'Ovozli AI kundalik orqali qo‘shildi',
        };
      })
      .filter((x): x is AgroTask => Boolean(x));

    const newObs: Observation[] = (preview.observations || [])
      .map((o): Observation | null => {
        const f = resolveField(o.fieldId, o.fieldName);
        if (!f || !o.note.trim()) return null;
        return {
          id: uid(),
          farmId: selectedFarmId,
          fieldId: f.id,
          note: o.note.trim(),
          createdAt: nowIso,
          mediaKey: null,
          mediaName: '',
          mediaType: '',
        };
      })
      .filter((x): x is Observation => x !== null);

    const actionsCount =
      newSensors.length +
      newWaterLogs.length +
      newPumpExpenses.length +
      newTasks.length +
      newObs.length;

    if (actionsCount === 0) {
      onNotify('Saqlash uchun kamida bitta dala va yozuv kerak.');
      return;
    }

    onApplyEntries({
      sensors: newSensors,
      waterLogs: newWaterLogs,
      pumpExpenses: newPumpExpenses,
      agroTasks: newTasks,
      observations: newObs,
      diaryEntry: {
        id: uid(),
        farmId: selectedFarmId,
        rawText: previewText,
        summary: preview.summary || `${actionsCount} ta yozuv avtomatik saqlandi.`,
        actionsCount,
        createdAt: nowIso,
      },
    });

    setPreview(null);
    setText('');
    onNotify(`${actionsCount} ta yozuv barcha tegishli jurnallarga avtomatik saqlandi.`);
  }

  const totalExtracted = preview
    ? (preview.sensorEntries?.length || 0) +
      (preview.waterLogs?.length || 0) +
      (preview.pumpExpenses?.length || 0) +
      (preview.agroTasks?.length || 0) +
      (preview.observations?.length || 0)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--season-ink)]">Ovozli dala kundaligi</h1>
        <p className="text-sm text-[#5E7268] mt-0.5">
          Qo‘lingiz band yoki loy bo‘lganda ham shunchaki gapiring — AI gapni tushunib, namlik,
          suv sarfi, nasos va vazifa jurnallariga o‘zi yozib qo‘yadi.
        </p>
      </div>

      {/* Main Voice Input Card */}
      <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-3 shrink-0">
            {!recording ? (
              <button
                type="button"
                disabled={transcribing || analyzing}
                onClick={startRecording}
                className="w-16 h-16 rounded-2xl text-white flex items-center justify-center shadow-sm hover:brightness-95 transition-all disabled:opacity-50"
                style={{ backgroundColor: meta.accentHex }}
                aria-label="Ovoz yozishni boshlash"
              >
                {transcribing ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : (
                  <Mic className="w-7 h-7" />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => stopRecording(false)}
                className="w-16 h-16 rounded-2xl bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-sm animate-pulse"
                aria-label="Yozishni tugatish va tahlil qilish"
              >
                <Square className="w-6 h-6 fill-current" />
              </button>
            )}
            <div>
              <div className="text-sm font-bold text-[var(--season-ink)]">
                {recording
                  ? `Ovoz yozilmoqda… ${recSeconds} s`
                  : transcribing
                  ? 'Ovoz matnga o‘girilmoqda…'
                  : analyzing
                  ? 'AI jurnallarga ajratmoqda…'
                  : 'Mikrofonni bosib gapiring'}
              </div>
              <div className="text-xs text-[#5E7268] mt-0.5">
                {recording ? (
                  <button
                    type="button"
                    onClick={() => stopRecording(true)}
                    className="text-red-600 font-semibold hover:underline"
                  >
                    Bekor qilish
                  </button>
                ) : (
                  'Masalan: «Paxta maydoni B da namlik 30%, nasos 4 soat ishladi»'
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Yoki bu yerga oddiy o‘zbek tilida yozing…"
            className="w-full px-4 py-3 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] focus:bg-white text-sm focus:outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PHRASES.map((phrase, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setText(phrase)}
                  className="px-2.5 py-1 rounded-lg border border-[var(--season-border)] bg-white hover:bg-[var(--season-surface-soft)] text-[11px] font-medium text-[#3C5349] transition-colors"
                >
                  Namuna #{idx + 1}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={analyzing || transcribing || text.trim().length < 3}
              onClick={() => analyzeText(text)}
              className="px-4 py-2.5 rounded-xl text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 hover:brightness-95 transition-all disabled:opacity-50"
              style={{ backgroundColor: meta.accentHex }}
            >
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>AI bilan tahlil qilish</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}
      </div>

      {/* Preview Extraction Card */}
      {preview && (
        <div className="bg-white border border-[var(--season-accent)] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span
                className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
                style={{ backgroundColor: meta.accentHex }}
              >
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-[var(--season-ink)]">
                  AI ajratgan yozuvlar ({totalExtracted} ta)
                </h2>
                <p className="text-xs text-[#496157] mt-0.5">{preview.summary}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="px-3 py-2 rounded-xl border border-[var(--season-border)] text-xs font-semibold text-[#496157] hover:bg-[var(--season-surface-soft)]"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={totalExtracted === 0 || farmFields.length === 0}
                onClick={handleConfirmSave}
                className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:brightness-95 disabled:opacity-50"
                style={{ backgroundColor: meta.accentHex }}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Barchasini saqlash</span>
              </button>
            </div>
          </div>

          {farmFields.length === 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Saqlashdan oldin «Dalalar va ekinlar» bo‘limida kamida bitta dala yarating.
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            {preview.sensorEntries?.map((s, idx) => (
              <div
                key={`s-${idx}`}
                className="p-3.5 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] flex items-start gap-2.5"
              >
                <Activity className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-[var(--season-ink)]">
                    Dala kuzatuvi · {s.fieldName || farmFields[0]?.name || '—'}
                  </div>
                  <div className="text-[#3C5349] tabular-nums">
                    Namlik: <strong>{s.moisture}%</strong> · Harorat:{' '}
                    <strong>{s.soilTemp}°C</strong>
                  </div>
                </div>
              </div>
            ))}

            {preview.waterLogs?.map((w, idx) => (
              <div
                key={`w-${idx}`}
                className="p-3.5 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] flex items-start gap-2.5"
              >
                <Droplets className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-[var(--season-ink)]">
                    Suv sarfi jurnali · {w.fieldName || farmFields[0]?.name || '—'}
                  </div>
                  <div className="text-[#3C5349] tabular-nums">
                    Hajm: <strong>{Math.round(w.liters).toLocaleString('uz-UZ')} L</strong> (
                    {(w.liters / 1000).toFixed(1)} m³)
                  </div>
                </div>
              </div>
            ))}

            {preview.pumpExpenses?.map((p, idx) => (
              <div
                key={`p-${idx}`}
                className="p-3.5 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] flex items-start gap-2.5"
              >
                <Zap className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-[var(--season-ink)]">
                    Nasos xarajati · {p.fieldName || farmFields[0]?.name || '—'}
                  </div>
                  <div className="text-[#3C5349] tabular-nums">
                    {p.pumpType === 'diesel' ? 'Dizel' : 'Elektr'} nasos ·{' '}
                    <strong>{p.hours} soat</strong>
                  </div>
                </div>
              </div>
            ))}

            {preview.agroTasks?.map((t, idx) => (
              <div
                key={`t-${idx}`}
                className="p-3.5 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] flex items-start gap-2.5"
              >
                <CalendarDays className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-[var(--season-ink)]">
                    Ekin taqvimi · {t.fieldName || farmFields[0]?.name || '—'}
                  </div>
                  <div className="text-[#3C5349]">
                    {t.title} ({t.done ? 'Bajarilgan' : 'Rejada'})
                  </div>
                </div>
              </div>
            ))}

            {preview.observations?.map((o, idx) => (
              <div
                key={`o-${idx}`}
                className="p-3.5 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] flex items-start gap-2.5"
              >
                <Camera className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-[var(--season-ink)]">
                    Kuzatuv izohi · {o.fieldName || farmFields[0]?.name || '—'}
                  </div>
                  <div className="text-[#3C5349]">{o.note}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Diary Entries */}
      <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5">
        <h2 className="text-base font-bold text-[var(--season-ink)] mb-4">
          So‘nggi ovozli kundalik yozuvlari
        </h2>

        {farmLogs.length === 0 ? (
          <p className="text-sm text-[#5E7268] py-4">
            Hali ovozli yozuv kiritilmagan. Yuqoridagi mikrofonni bosib birinchi yozuvni qo‘shing.
          </p>
        ) : (
          <div className="divide-y divide-[var(--season-border)]">
            {farmLogs.map((log) => (
              <div
                key={log.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs text-[#6B8075] tabular-nums">
                    {formatDate(log.createdAt)} · {log.actionsCount} ta jurnal yozuvi
                  </div>
                  <div className="text-sm font-semibold text-[var(--season-ink)]">{log.summary}</div>
                  <div className="text-xs text-[#5E7268] italic">«{log.rawText}»</div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDiaryLog(log.id)}
                  className="p-1.5 rounded-lg text-[#6B8075] hover:text-red-600 hover:bg-red-50 shrink-0"
                  aria-label="Yozuvni o‘chirish"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
