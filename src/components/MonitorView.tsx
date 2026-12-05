import React, { useEffect, useRef, useState } from 'react';
import { Field, Observation } from '../types';
import { formatDate, uid } from '../lib/geo';
import { deleteMedia, getMedia, putMedia } from '../lib/mediaDb';
import { Camera, Image as ImageIcon, Video, Trash2, X, Eye } from 'lucide-react';

interface MonitorViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  observations: Observation[];
  onAddObservation: (obs: Observation) => void;
  onDeleteObservation: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const MonitorView: React.FC<MonitorViewProps> = ({
  selectedFarmId,
  farmFields,
  observations,
  onAddObservation,
  onDeleteObservation,
  onNotify,
}) => {
  const [fieldId, setFieldId] = useState(farmFields[0]?.id || '');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | Blob | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [thumbMap, setThumbMap] = useState<Record<string, string>>({});
  const [modalMedia, setModalMedia] = useState<{ url: string; type: string; title: string } | null>(
    null
  );

  // Live camera
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!farmFields.some((f) => f.id === fieldId)) {
      setFieldId(farmFields[0]?.id || '');
    }
  }, [farmFields, fieldId]);

  const farmObs = observations
    .filter((o) => o.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];

    async function loadThumbs() {
      const next: Record<string, string> = {};
      for (const obs of farmObs) {
        if (!obs.mediaKey) continue;
        try {
          const blob = await getMedia(obs.mediaKey);
          if (blob && blob.type.startsWith('image/')) {
            const url = URL.createObjectURL(blob);
            createdUrls.push(url);
            next[obs.id] = url;
          }
        } catch {
          // ignore missing local blob
        }
      }
      if (!cancelled) setThumbMap(next);
    }

    loadThumbs();
    return () => {
      cancelled = true;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [observations, selectedFarmId]);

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
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch {
      onNotify('Kameraga ruxsat berilmadi. Fayl yuklashdan foydalaning.');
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
        setFile(blob);
        setFileName(`kamera_${Date.now()}.jpg`);
        setFileType('image/jpeg');
        setPreviewUrl(URL.createObjectURL(blob));
        stopCamera();
      },
      'image/jpeg',
      0.85
    );
  }

  function handleSelectFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (picked.size > 80 * 1024 * 1024) {
      onNotify('Fayl hajmi 80 MB dan kichik bo‘lishi kerak.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setFileName(picked.name);
    setFileType(picked.type);
    setPreviewUrl(URL.createObjectURL(picked));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId || !fieldId) {
      onNotify('Avval dala yarating.');
      return;
    }

    const id = uid();
    try {
      if (file) {
        await putMedia(id, file);
      }
      onAddObservation({
        id,
        farmId: selectedFarmId,
        fieldId,
        note: note.trim(),
        createdAt: new Date().toISOString(),
        mediaKey: file ? id : null,
        mediaName: fileName,
        mediaType: fileType,
      });
      setNote('');
      setFile(null);
      setFileName('');
      setFileType('');
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      onNotify('Kuzatuv saqlandi.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Media saqlanmadi.');
    }
  }

  async function handleOpenMedia(obs: Observation) {
    if (!obs.mediaKey) return;
    const blob = await getMedia(obs.mediaKey);
    if (!blob) {
      onNotify('Media fayl bu qurilmada topilmadi.');
      return;
    }
    const url = URL.createObjectURL(blob);
    setModalMedia({
      url,
      type: blob.type || obs.mediaType,
      title: fieldMap.get(obs.fieldId)?.name || 'Dala kuzatuvi',
    });
  }

  async function handleDelete(obs: Observation) {
    if (obs.mediaKey) {
      try {
        await deleteMedia(obs.mediaKey);
      } catch {
        // ignore
      }
    }
    onDeleteObservation(obs.id);
    onNotify('Kuzatuv o‘chirildi.');
  }

  const fieldMap = new Map(farmFields.map((f) => [f.id, f]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Foto va video kuzatuv</h1>
        <p className="text-sm text-[#5E7268]">
          Kamera yoki galereyadan daladagi holatni surat va video shaklida saqlang
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#11261E]">Yangi kuzatuv qo‘shish</h2>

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
                    {f.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#3C5349]">Media biriktirish</label>
            <div className="flex flex-wrap gap-2">
              <label className="px-3 py-2 rounded-xl bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] border border-[#D4E0D9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                <ImageIcon className="w-4 h-4 text-[#136F4E]" />
                Rasm tanlash
                <input type="file" accept="image/*" onChange={handleSelectFile} className="hidden" />
              </label>

              <label className="px-3 py-2 rounded-xl bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] border border-[#D4E0D9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                <Video className="w-4 h-4 text-[#136F4E]" />
                Video tanlash
                <input type="file" accept="video/*" onChange={handleSelectFile} className="hidden" />
              </label>

              <button
                type="button"
                onClick={cameraOpen ? stopCamera : openCamera}
                className="px-3 py-2 rounded-xl bg-white hover:bg-[#F4F8F5] text-[#11261E] border border-[#D4E0D9] text-xs font-semibold flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4 text-[#136F4E]" />
                {cameraOpen ? 'Kamerani yopish' : 'Kamera'}
              </button>
            </div>

            {cameraOpen && (
              <div className="space-y-2 pt-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full max-h-60 rounded-xl bg-black object-cover"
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
              <div className="pt-1">
                {fileType.startsWith('video/') ? (
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    className="w-full max-h-60 rounded-xl bg-black"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Tanlangan surat"
                    className="w-full max-h-60 object-contain rounded-xl bg-[#101B16]"
                  />
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Kuzatuv izohi</label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masalan: barglarda sarg‘ayish ko‘rindi, dala chetida suv to‘planmoqda…"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm resize-y focus:outline-none focus:border-[#136F4E]"
            />
          </div>

          <button
            type="submit"
            disabled={farmFields.length === 0}
            className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            Kuzatuvni saqlash
          </button>

          <p className="text-xs text-[#6B8075]">
            Foto va video fayllar shu qurilmadagi IndexedDB xotirasida saqlanadi.
          </p>
        </form>

        <div className="lg:col-span-7 bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <h2 className="text-base font-bold text-[#11261E] mb-4">Saqlangan kuzatuvlar</h2>
          {farmObs.length === 0 ? (
            <p className="text-sm text-[#5E7268] py-8 text-center">Hali foto/video kuzatuv yo‘q.</p>
          ) : (
            <div className="space-y-3">
              {farmObs.map((obs) => (
                <div
                  key={obs.id}
                  className="p-3.5 rounded-xl border border-[#E6EEE9] flex items-start gap-3"
                >
                  {thumbMap[obs.id] ? (
                    <img
                      src={thumbMap[obs.id]}
                      alt={obs.mediaName || 'Kuzatuv'}
                      className="w-24 h-20 object-cover rounded-lg border border-[#DCE5DF] shrink-0"
                    />
                  ) : obs.mediaKey ? (
                    <div className="w-24 h-20 rounded-lg bg-[#EDF2EF] text-xs font-semibold text-[#3C5349] flex items-center justify-center shrink-0">
                      VIDEO
                    </div>
                  ) : null}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-[#11261E]">
                          {fieldMap.get(obs.fieldId)?.name || 'Dala'}
                        </div>
                        <div className="text-xs text-[#6B8075] mt-0.5 tabular-nums">
                          {formatDate(obs.createdAt)} · {obs.mediaName || 'Faqat matn'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(obs)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 shrink-0"
                        aria-label="O‘chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-sm text-[#3C5349] mt-1.5">
                      {obs.note || 'Izoh kiritilmagan.'}
                    </p>
                    {obs.mediaKey && (
                      <button
                        type="button"
                        onClick={() => handleOpenMedia(obs)}
                        className="mt-2 px-3 py-1.5 rounded-lg bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#136F4E]" />
                        Faylni ko‘rish
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* In-app Media Lightbox Modal (never uses window.open) */}
      {modalMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => {
            URL.revokeObjectURL(modalMedia.url);
            setModalMedia(null);
          }}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E2EAE5] flex items-center justify-between">
              <span className="font-semibold text-sm text-[#11261E]">{modalMedia.title}</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(modalMedia.url);
                  setModalMedia(null);
                }}
                className="p-1.5 rounded-lg hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#0D1512] flex justify-center">
              {modalMedia.type.startsWith('video/') ? (
                <video
                  src={modalMedia.url}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[70vh] w-full rounded-lg"
                />
              ) : (
                <img
                  src={modalMedia.url}
                  alt={modalMedia.title}
                  className="max-h-[70vh] object-contain rounded-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
