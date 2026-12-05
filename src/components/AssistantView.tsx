import React, { useEffect, useRef, useState } from 'react';
import {
  ChatMessage,
  CROP_NAMES,
  Farm,
  Field,
  SalinityRecord,
  SensorReading,
  WaterRotation,
  WeatherResponse,
} from '../types';
import { getLatestSensor, uid } from '../lib/geo';
import { getClientId } from '../lib/telemetry';
import { Bot, Mic, Send, Square, Trash2, User, Volume2, VolumeX, X } from 'lucide-react';

interface AssistantViewProps {
  currentFarm: Farm | undefined;
  farmFields: Field[];
  sensors: SensorReading[];
  weather: WeatherResponse | null;
  salinityRecords?: SalinityRecord[];
  waterRotations?: WaterRotation[];
}

const QUICK_PROMPTS = [
  'Hozirgi dalalarim, namlik va ob-havoga qarab bugungi sug‘orish tavsiyasi qanday?',
  'Tuproq sho‘rlanishi EC 5.5 dS/m bo‘lsa, sho‘r yuvishni qachon va qancha suv bilan qilgan ma’qul?',
  'Suv taqchilligi 30% bo‘lganda qaysi ekinni birinchi sug‘orish kerak?',
  'Ertaga ertalab harorat +1°C gacha tushsa, bog‘ va nihollarni ayozdan qanday saqlayman?',
];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx !== -1 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Audio o‘qib bo‘lmadi.'));
    reader.readAsDataURL(blob);
  });
}

export const AssistantView: React.FC<AssistantViewProps> = ({
  currentFarm,
  farmFields,
  sensors,
  weather,
  salinityRecords = [],
  waterRotations = [],
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiReady, setAiReady] = useState<boolean | null>(null);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // TTS playback state
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const cancelRecRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setAiReady(Boolean(d.aiConfigured)))
      .catch(() => setAiReady(false));
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioRef.current?.pause();
      window.speechSynthesis?.cancel?.();
    };
  }, []);

  function buildContext() {
    const farmSalinity = salinityRecords
      .filter((s) => s.farmId === currentFarm?.id)
      .slice(-3)
      .map((s) => ({
        fieldName: s.fieldName,
        ecDsM: s.ecDsM,
        salinityLabel: s.salinityLabel,
        leachNormM3PerHa: s.leachNormM3PerHa,
      }));
    const farmRotations = waterRotations
      .filter((r) => r.farmId === currentFarm?.id)
      .map((r) => ({
        canalName: r.canalName,
        nextTurnDate: r.nextTurnDate,
        limitPercent: r.limitPercent,
      }));

    return {
      farm: currentFarm
        ? {
            name: currentFarm.name,
            location: currentFarm.location,
            latitude: currentFarm.lat,
            longitude: currentFarm.lon,
          }
        : null,
      fields: farmFields.map((f) => {
        const s = getLatestSensor(sensors, f.id);
        return {
          name: f.name,
          crop: CROP_NAMES[f.crop] || f.crop,
          areaHa: f.area,
          latestObservation: s
            ? {
                soilMoisturePercent: s.moisture,
                soilTemperatureC: s.soilTemp,
                date: s.createdAt,
              }
            : null,
        };
      }),
      salinityChecks: farmSalinity,
      waterRotations: farmRotations,
      weather: weather?.current
        ? {
            temperatureC: weather.current.temperature_2m,
            humidityPercent: weather.current.relative_humidity_2m,
            precipitationMm: weather.current.precipitation,
            windKmh: weather.current.wind_speed_10m,
            todayEt0Mm: weather.daily?.et0_fao_evapotranspiration?.[0] ?? null,
            tomorrowMinC: weather.daily?.temperature_2m_min?.[1] ?? null,
            tomorrowMaxC: weather.daily?.temperature_2m_max?.[1] ?? null,
          }
        : null,
    };
  }

  async function sendQuestion(rawText: string) {
    const clean = rawText.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: uid(),
      role: 'user',
      text: clean,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setQuestion('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': getClientId(),
        },
        body: JSON.stringify({
          question: clean,
          history: nextMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          context: buildContext(),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'AI javob bera olmadi.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: uid(),
          role: 'assistant',
          text: String(payload.answer || 'Javob olinmadi.'),
          createdAt: new Date().toISOString(),
        },
      ]);
      setAiReady(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Server bilan bog‘lanishda xatolik.';
      setMessages((prev) => [
        ...prev,
        {
          id: uid(),
          role: 'assistant',
          text: `Xatolik: ${msg}`,
          createdAt: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function startVoiceRecording() {
    setVoiceError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('Brauzeringiz mikrofon orqali ovoz yozishni qo‘llab-quvvatlamaydi.');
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
      cancelRecRef.current = false;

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

        if (cancelRecRef.current || chunksRef.current.length === 0) return;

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
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Ovozni matnga o‘girib bo‘lmadi.');
          const spoken = String(data.text || '').trim();
          if (spoken) {
            await sendQuestion(spoken);
          }
        } catch (err) {
          setVoiceError(err instanceof Error ? err.message : 'Ovoz tahlilida xatolik.');
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setVoiceError('Mikrofonga ruxsat berilmadi. Brauzer sozlamalaridan mikrofonga ruxsat bering.');
    }
  }

  function stopAndSendVoice() {
    cancelRecRef.current = false;
    mediaRecorderRef.current?.stop();
  }

  function cancelVoiceRecording() {
    cancelRecRef.current = true;
    mediaRecorderRef.current?.stop();
  }

  function stopCurrentSpeech() {
    audioRef.current?.pause();
    audioRef.current = null;
    window.speechSynthesis?.cancel?.();
    setSpeakingId(null);
  }

  async function toggleSpeakMessage(msg: ChatMessage) {
    if (speakingId === msg.id) {
      stopCurrentSpeech();
      return;
    }
    stopCurrentSpeech();
    setTtsLoadingId(msg.id);

    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': getClientId(),
        },
        body: JSON.stringify({ text: msg.text }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'TTS ishlamadi');
      }

      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      audioRef.current = audio;
      setSpeakingId(msg.id);
      audio.onended = () => {
        setSpeakingId(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingId(null);
        audioRef.current = null;
      };
      await audio.play();
    } catch {
      // Fallback to browser SpeechSynthesis if available
      if ('speechSynthesis' in window) {
        const clean = msg.text.replace(/[*_`#>]+/g, ' ');
        const utt = new SpeechSynthesisUtterance(clean);
        utt.lang = 'uz-UZ';
        utt.onend = () => setSpeakingId(null);
        utt.onerror = () => setSpeakingId(null);
        setSpeakingId(msg.id);
        window.speechSynthesis.speak(utt);
      } else {
        setVoiceError('Ovozli ijro ishga tushmadi.');
      }
    } finally {
      setTtsLoadingId(null);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendQuestion(question);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Ovozli AI agronom</h1>
          <p className="text-sm text-[#5E7268]">
            Matn yoki ovoz orqali o‘zbek tilida savol bering — javobni o‘qing yoki ovozda tinglang
          </p>
        </div>
        <div className="text-xs font-medium text-[#5E7268] tabular-nums">
          {aiReady === null
            ? 'AI holati tekshirilmoqda…'
            : aiReady
            ? 'Gemini AI va ovoz moduli faol'
            : 'GEMINI_API_KEY sozlanmagan'}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold text-[#11261E]">Savol yuborish</h2>

          {/* Voice recording panel */}
          <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#DCE5DF] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#11261E]">
                Dalada qo‘lingiz bandmi? Ovozda so‘rang
              </span>
              {recording && (
                <span className="text-xs font-mono-num font-bold text-red-700">
                  Yozilmoqda · 00:{String(recSeconds).padStart(2, '0')}
                </span>
              )}
            </div>

            {!recording ? (
              <button
                type="button"
                disabled={loading || transcribing}
                onClick={startVoiceRecording}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#EAF5EF] border border-[#C6DFD1] text-[#136F4E] text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <Mic className="w-4 h-4" />
                {transcribing ? 'Ovoz matnga o‘girilmoqda…' : 'Mikrofonni yoqib gapirish'}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={stopAndSendVoice}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  To‘xtatish va yuborish
                </button>
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE5DF] text-xs font-semibold text-[#5E7268] flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Bekor
                </button>
              </div>
            )}

            {voiceError && <div className="text-xs text-red-700">{voiceError}</div>}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Yoki yozma savol kiriting
              </label>
              <textarea
                rows={4}
                required
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    sendQuestion(question);
                  }
                }}
                placeholder="Masalan: 2.4 ga bug‘doy maydonida tuproq namligi 34%, bugungi sug‘orishni qanday rejalashtirsam bo‘ladi?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm resize-y focus:outline-none focus:border-[#136F4E]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={loading || transcribing || !question.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {loading ? 'Javob yozilmoqda…' : 'AI yordamchidan so‘rash'}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCurrentSpeech();
                  setMessages([]);
                }}
                disabled={messages.length === 0}
                className="px-3.5 py-2.5 rounded-xl bg-[#EEF4F0] text-[#11261E] text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" />
                Tozalash
              </button>
            </div>
          </form>

          <div className="pt-2 border-t border-[#EDF2EF]">
            <div className="text-xs font-semibold text-[#5E7268] mb-2">Tezkor savollar</div>
            <div className="flex flex-col gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading || transcribing}
                  onClick={() => sendQuestion(q)}
                  className="text-left px-3 py-2 rounded-xl border border-[#E2EAE5] hover:bg-[#F3FAF6] hover:border-[#B9D9C7] text-xs text-[#223B31] transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-[#6B8075]">
            Yuboriladigan kontekst: {currentFarm ? currentFarm.name : 'Xo‘jalik tanlanmagan'} ·{' '}
            {farmFields.length} ta dala · {weather ? 'Ob-havo ulangan' : 'Ob-havo yuklanmagan'}.
          </p>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2EAE5] rounded-2xl p-5 flex flex-col min-h-[520px]">
          <h2 className="text-base font-bold text-[#11261E] mb-3">Suhbat</h2>

          <div className="flex-1 overflow-y-auto space-y-3 max-h-[540px] pr-1">
            {messages.length === 0 ? (
              <div className="py-16 text-center text-sm text-[#5E7268]">
                Savolingizni yozing, mikrofonda gapiring yoki chap tomondagi tezkor savollardan birini
                tanlang.
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-lg bg-[#E6F4ED] text-[#136F4E] flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}
                  <div className="max-w-[85%] space-y-1.5">
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-[#136F4E] text-white'
                          : m.isError
                          ? 'bg-red-50 border border-red-200 text-red-800'
                          : 'bg-[#F4F8F5] border border-[#E2EAE5] text-[#11261E]'
                      }`}
                    >
                      {m.text}
                    </div>
                    {m.role === 'assistant' && !m.isError && (
                      <button
                        type="button"
                        disabled={ttsLoadingId === m.id}
                        onClick={() => toggleSpeakMessage(m)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCE5DF] bg-white hover:bg-[#F3FAF6] text-[11px] font-semibold text-[#136F4E]"
                      >
                        {speakingId === m.id ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5" /> To‘xtatish
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />{' '}
                            {ttsLoadingId === m.id ? 'Ovoz tayyorlanmoqda…' : 'Ovozda tinglash'}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  {m.role === 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-[#11261E] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              ))
            )}
            {loading && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-lg bg-[#E6F4ED] text-[#136F4E] flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="rounded-2xl px-4 py-3 bg-[#F4F8F5] border border-[#E2EAE5] text-xs text-[#5E7268]">
                  Agronom AI javob tayyorlamoqda…
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="mt-4 pt-3 border-t border-[#EDF2EF] text-xs text-[#6B8075]">
            AI maslahatlari umumiy yo‘l-yo‘riqdir. Kimyoviy vositalar va murakkab muammolar bo‘yicha
            mahalliy agronom bilan maslahatlashing.
          </div>
        </div>
      </div>
    </div>
  );
};
