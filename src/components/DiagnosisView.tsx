import React, { useEffect, useRef, useState } from 'react';
import { DiagnosisRecord, DiagnosisResult, Farm } from '../types';
import { formatDate, uid } from '../lib/geo';
import { imageToJpegBase64 } from '../lib/mediaDb';
import { getClientId } from '../lib/telemetry';
import { Camera, Upload, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';

interface DiagnosisViewProps {
  selectedFarmId: string | null;
  currentFarm: Farm | undefined;
  diagnoses: DiagnosisRecord[];
  onSaveDiagnosis: (rec: DiagnosisRecord) => void;
  onDeleteDiagnosis: (id: string) => void;
  onNotify: (msg: string) => void;
}

const CROP_OPTIONS = [
  'Bug‘doy',
  'Paxta',
  'Pomidor',
  'Kartoshka',
  'Uzum',
  'Olma va boshqa bog‘ ekinlari',
  'Makkajo‘xori',
  'Boshqa yoki noma’lum',
];

export const DiagnosisView: React.FC<DiagnosisViewProps> = ({
  selectedFarmId,
  currentFarm,
  diagnoses,
  onSaveDiagnosis,
  onDeleteDiagnosis,
  onNotify,
}) => {
  const [crop, setCrop] = useState(CROP_OPTIONS[0]);
  const [symptoms, setSymptoms] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<DiagnosisResult | null>(null);

  // Camera capture state
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      stopCamera();
    };
  }, [previewUrl]);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  }

  async function openCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      onNotify('Kameraga ruxsat berilmadi yoki kamera topilmadi. Rasm faylini yuklang.');
    }
  }

  function snapPhoto() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setSelectedFile(blob);
        setPreviewUrl(URL.createObjectURL(blob));
        stopCamera();
      },
      'image/jpeg',
      0.88
    );
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      onNotify('Avval o‘simlik yoki barg suratini tanlang.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const imageBase64 = await imageToJpegBase64(selectedFile);
      const res = await fetch('/api/ai/diagnose', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': getClientId(),
        },
        body: JSON.stringify({
          imageBase64,
          mimeType: 'image/jpeg',
          crop,
          symptoms: symptoms.trim(),
          farm: currentFarm ? { name: currentFarm.name, location: currentFarm.location } : null,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Tahlil bajarilmadi.');
      }

      const result = payload.result as DiagnosisResult;
      setLatestResult(result);

      if (selectedFarmId) {
        onSaveDiagnosis({
          id: uid(),
          farmId: selectedFarmId,
          crop,
          symptoms: symptoms.trim(),
          summary: `${result.summaryTitle}: ${result.visualObservations}`,
          structured: result,
          createdAt: new Date().toISOString(),
        });
      }
      onNotify('Surat tahlili yakunlandi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Surat tahlilida xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  }

  const history = diagnoses
    .filter((d) => d.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Ekin kasalligini AI orqali tekshirish</h1>
        <p className="text-sm text-[#5E7268]">
          Barg yoki o‘simlik suratini yuboring — Gemini AI ehtimoliy sabablar va xavfsiz choralarni ko‘rsatadi
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">Surat va belgilar</h2>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Ekin turi</label>
            <select
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
            >
              {CROP_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#3C5349]">
              Kasallangan qism surati
            </label>
            <div className="flex flex-wrap gap-2">
              <label className="px-3.5 py-2 rounded-xl bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] border border-[#D4E0D9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-[#136F4E]" />
                Rasm yuklash
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={cameraOpen ? stopCamera : openCamera}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F4F8F5] text-[#11261E] border border-[#D4E0D9] text-xs font-semibold flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4 text-[#136F4E]" />
                {cameraOpen ? 'Kamerani yopish' : 'Kameradan olish'}
              </button>
            </div>

            {cameraOpen && (
              <div className="space-y-2 pt-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full max-h-64 rounded-xl bg-black object-cover"
                />
                <button
                  type="button"
                  onClick={snapPhoto}
                  className="w-full px-4 py-2 rounded-xl bg-[#136F4E] text-white text-xs font-semibold"
                >
                  Suratga olish
                </button>
              </div>
            )}

            {previewUrl && !cameraOpen && (
              <img
                src={previewUrl}
                alt="Tanlangan o‘simlik surati"
                className="w-full max-h-64 object-contain rounded-xl border border-[#E2EAE5] bg-[#101B16]"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
              Qo‘shimcha belgilar (ixtiyoriy)
            </label>
            <textarea
              rows={3}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Dog‘lar qachon paydo bo‘ldi? Qaysi barglarda? Yaqinda yomg‘ir yoki sug‘orish bo‘ldimi?"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm resize-y focus:outline-none focus:border-[#136F4E]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !selectedFile}
            className="w-full px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {loading ? 'AI tahlil qilmoqda…' : 'AI tahlilini boshlash'}
          </button>

          <p className="text-xs text-[#6B8075]">
            Yaxshi natija uchun zararlangan bargni yorug‘ joyda yaqindan va tiniq suratga oling.
          </p>
        </form>

        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-[#11261E]">Tahlil natijasi</h2>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {loading ? (
              <div className="py-10 text-center text-sm text-[#5E7268]">
                Gemini AI suratdagi belgilarni tahlil qilmoqda…
              </div>
            ) : !latestResult ? (
              <div className="py-10 text-center text-sm text-[#5E7268]">
                Surat tanlab “AI tahlilini boshlash” tugmasini bosing. Natija shu yerda ko‘rinadi.
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="text-lg font-bold text-[#11261E]">{latestResult.summaryTitle}</div>
                  <p className="text-sm text-[#3C5349] mt-1 leading-relaxed">
                    {latestResult.visualObservations}
                  </p>
                </div>

                {latestResult.possibleCauses.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-[#3C5349] mb-1.5">Ehtimoliy sabablar</div>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-[#11261E]">
                      {latestResult.possibleCauses.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {latestResult.safeActions.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-[#3C5349] mb-1.5">
                      Tavsiya etiladigan xavfsiz choralar
                    </div>
                    <ul className="space-y-1.5 text-sm text-[#11261E]">
                      {latestResult.safeActions.map((a, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#136F4E] shrink-0 mt-0.5" />
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <div>
                    <strong>Ishonchlilik:</strong> {latestResult.confidenceNote}
                  </div>
                  <div>
                    <strong>Eslatma:</strong> {latestResult.agronomistWarning}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#11261E] mb-3">Oxirgi AI tekshiruvlar</h2>
            {history.length === 0 ? (
              <p className="text-xs text-[#5E7268]">Hali tahlil tarixi yo‘q.</p>
            ) : (
              <div className="divide-y divide-[#EDF2EF]">
                {history.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div
                      className="cursor-pointer"
                      onClick={() => {
                        if (item.structured) setLatestResult(item.structured);
                      }}
                    >
                      <div className="text-sm font-semibold text-[#11261E]">
                        {item.structured?.summaryTitle || item.crop}
                      </div>
                      <div className="text-xs text-[#6B8075] mt-0.5">
                        {item.crop} · {formatDate(item.createdAt)}
                      </div>
                      <p className="text-xs text-[#3C5349] mt-1 line-clamp-2">{item.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteDiagnosis(item.id)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 shrink-0"
                      aria-label="O‘chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
