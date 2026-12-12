import React, { useEffect, useMemo, useState } from 'react';
import { AgroTask, AgroTaskCategory, CROP_NAMES, CropType, Field } from '../types';
import { formatHa, uid } from '../lib/geo';
import { CalendarDays, CheckCircle2, Circle, Plus, Sparkles, Trash2 } from 'lucide-react';

interface CalendarViewProps {
  selectedFarmId: string | null;
  farmFields: Field[];
  agroTasks: AgroTask[];
  onAddTasks: (tasks: AgroTask[]) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onNotify: (msg: string) => void;
}

interface StageTemplate {
  dayOffset: number;
  title: string;
  stageLabel: string;
  category: AgroTaskCategory;
  notes: string;
}

const CROP_TEMPLATES: Record<CropType, StageTemplate[]> = {
  cotton: [
    {
      dayOffset: 10,
      title: 'Unib chiqishini tekshirish va qatqaloqni yumshatish',
      stageLabel: 'Unib chiqish (10-kun)',
      category: 'cultivation',
      notes: 'Yomg‘irdan keyin qatqaloq bo‘lsa yengil yumshatish.',
    },
    {
      dayOffset: 25,
      title: 'Yagonalash va 1-qator oralig‘i kultivatsiyasi',
      stageLabel: '2–3 chinbarg (25-kun)',
      category: 'cultivation',
      notes: 'O‘simlik qalinligini me’yorga keltirish.',
    },
    {
      dayOffset: 38,
      title: '1-oziqlantirish (azot) va dastlabki sug‘orish',
      stageLabel: 'Shonalash oldi (38-kun)',
      category: 'fertilizer',
      notes: 'Sug‘orishdan oldin yoki fertigatsiya orqali bering.',
    },
    {
      dayOffset: 55,
      title: 'Shonalash va gullash davri intensiv sug‘orishi',
      stageLabel: 'Gullash (55-kun)',
      category: 'irrigation',
      notes: 'Tuproq namligini 70–75% da ushlab turish muhim.',
    },
    {
      dayOffset: 75,
      title: 'Ko‘sak tugish davri 2-oziqlantirish va zararkunanda nazorati',
      stageLabel: 'Ko‘sak tugish (75-kun)',
      category: 'protection',
      notes: 'Ko‘sak qurtiga qarshi barg va shonalarni tekshiring.',
    },
    {
      dayOffset: 105,
      title: 'Chilpish va oxirgi sug‘orishni yakunlash',
      stageLabel: 'Pishish (105-kun)',
      category: 'irrigation',
      notes: 'Ko‘sak ochilishi tezlashishi uchun suvni kamaytiring.',
    },
    {
      dayOffset: 145,
      title: 'Paxta terimi va mavsum yakuni',
      stageLabel: 'Hosil yig‘imi (145-kun)',
      category: 'harvest',
      notes: 'Quruq ob-havoda terimni tashkil eting.',
    },
  ],
  wheat: [
    {
      dayOffset: 14,
      title: 'Unib chiqish va ko‘chat qalinligini baholash',
      stageLabel: 'Unib chiqish (14-kun)',
      category: 'cultivation',
      notes: '1 m² dagi o‘simlik sonini tekshirish.',
    },
    {
      dayOffset: 75,
      title: 'Tuplanish davri bahorgi 1-azotli oziqlantirish',
      stageLabel: 'Tuplanish (75-kun)',
      category: 'fertilizer',
      notes: 'Karbamid yoki selitra berishning eng samarali davri.',
    },
    {
      dayOffset: 105,
      title: 'Naychalash davri asosiy sug‘orish va begona o‘t nazorati',
      stageLabel: 'Naychalash (105-kun)',
      category: 'irrigation',
      notes: 'Bu davrda suv tanqisligiga yo‘l qo‘ymang.',
    },
    {
      dayOffset: 135,
      title: 'Boshoqlash davri 2-sug‘orish va zang kasalligini tekshirish',
      stageLabel: 'Boshoqlash (135-kun)',
      category: 'protection',
      notes: 'Barglarni sariq zang belgilariga tekshiring.',
    },
    {
      dayOffset: 160,
      title: 'Sut-mum pishish davri oxirgi namlash sug‘orishi',
      stageLabel: 'Don to‘lishi (160-kun)',
      category: 'irrigation',
      notes: 'Kuchli shamol bo‘lmagan kunda sug‘oring (yotib qolmasin).',
    },
    {
      dayOffset: 195,
      title: 'G‘alla o‘rim-yig‘imi',
      stageLabel: 'Pishish (195-kun)',
      category: 'harvest',
      notes: 'Don namligi 14% atrofiga tushganda o‘ring.',
    },
  ],
  maize: [
    {
      dayOffset: 12,
      title: 'Unib chiqish va qator oralig‘ini yumshatish',
      stageLabel: 'Unib chiqish (12-kun)',
      category: 'cultivation',
      notes: '3–4 barg davrida yengil ishlov.',
    },
    {
      dayOffset: 30,
      title: '6–7 barg davrida oziqlantirish va 1-sug‘orish',
      stageLabel: 'Rivojlanish (30-kun)',
      category: 'fertilizer',
      notes: 'Azot va fosfor me’yorini bering.',
    },
    {
      dayOffset: 52,
      title: 'Ro‘vak chiqarish davri intensiv sug‘orishi',
      stageLabel: 'Gul-changlanish (52-kun)',
      category: 'irrigation',
      notes: 'Eng ko‘p suv talab qiladigan hal qiluvchi faza.',
    },
    {
      dayOffset: 75,
      title: 'So‘ta to‘lishi davri sug‘orish va zararkunanda nazorati',
      stageLabel: 'So‘ta to‘lishi (75-kun)',
      category: 'protection',
      notes: 'Kechki namlikni saqlang.',
    },
    {
      dayOffset: 110,
      title: 'Hosil yig‘imi (don yoki silos)',
      stageLabel: 'Hosil (110-kun)',
      category: 'harvest',
      notes: 'Pishish darajasiga qarab yig‘im.',
    },
  ],
  tomato: [
    {
      dayOffset: 3,
      title: 'Ko‘chat o‘tqazgandan so‘ng tutib ketish sug‘orishi',
      stageLabel: 'Ko‘chat tutishi (3-kun)',
      category: 'irrigation',
      notes: 'Kam me’yorda tez-tez namlash.',
    },
    {
      dayOffset: 18,
      title: '1-oziqlantirish (fosfor-azot) va chopiq',
      stageLabel: 'Vegetatsiya (18-kun)',
      category: 'fertilizer',
      notes: 'Ildiz rivojlanishi uchun NPK muvozanati.',
    },
    {
      dayOffset: 35,
      title: 'Gullash va meva tugish davri kasallik profilaktikasi',
      stageLabel: 'Gullash (35-kun)',
      category: 'protection',
      notes: 'Bargda fitoftora va oq pashshani tekshiring.',
    },
    {
      dayOffset: 50,
      title: 'Meva to‘lishi davri muntazam tomchilatib sug‘orish',
      stageLabel: 'Meva to‘lishi (50-kun)',
      category: 'irrigation',
      notes: 'Suv rejimini keskin o‘zgartirmang (meva yorilmasin).',
    },
    {
      dayOffset: 75,
      title: 'Birinchi pishgan hosilni terib olish',
      stageLabel: 'Terim boshi (75-kun)',
      category: 'harvest',
      notes: 'Ertalabki salqinda tering.',
    },
  ],
  rice: [
    {
      dayOffset: 7,
      title: 'Cheklarda suv sathini 5–7 sm da barqarorlashtirish',
      stageLabel: 'Unib chiqish (7-kun)',
      category: 'irrigation',
      notes: 'Suv harorati va sathini kuzating.',
    },
    {
      dayOffset: 28,
      title: 'Tuplanish davri azotli oziqlantirish va begona o‘t nazorati',
      stageLabel: 'Tuplanish (28-kun)',
      category: 'fertilizer',
      notes: 'O‘g‘it sepishda suv oqimini vaqtincha to‘xtating.',
    },
    {
      dayOffset: 60,
      title: 'Ro‘vak chiqarish davri suv sathini 10 sm ga ko‘tarish',
      stageLabel: 'Gullash (60-kun)',
      category: 'irrigation',
      notes: 'Salqin yoki garmsel ta’sirini yumshatadi.',
    },
    {
      dayOffset: 98,
      title: 'O‘rimdan 15 kun oldin cheklardan suvni qochirish',
      stageLabel: 'Pishish (98-kun)',
      category: 'cultivation',
      notes: 'Kombayn kirishi uchun yer qotishi kerak.',
    },
    {
      dayOffset: 115,
      title: 'Sholi o‘rimi',
      stageLabel: 'Hosil yig‘imi (115-kun)',
      category: 'harvest',
      notes: 'Pishgan boshoqlarni o‘z vaqtida yig‘ish.',
    },
  ],
  orchard: [
    {
      dayOffset: 10,
      title: 'Bahorgi shakl berish (kesish) va dastlabki namlash',
      stageLabel: 'Uyg‘onish (10-kun)',
      category: 'cultivation',
      notes: 'Quruq shoxlarni tozalab chiqing.',
    },
    {
      dayOffset: 30,
      title: 'Gullash oldi va gullashdan keyingi himoya ko‘rigi',
      stageLabel: 'Gullash (30-kun)',
      category: 'protection',
      notes: 'Shira va meva qurti xavfini kuzating.',
    },
    {
      dayOffset: 55,
      title: 'Meva tugish davri 1-fertigatsiya va tomchilatib sug‘orish',
      stageLabel: 'Meva tugish (55-kun)',
      category: 'fertilizer',
      notes: 'Azot va kaliy balansini bering.',
    },
    {
      dayOffset: 95,
      title: 'Yozgi garmsel davri tungi sug‘orish rejimi',
      stageLabel: 'Meva o‘sishi (95-kun)',
      category: 'irrigation',
      notes: 'Bug‘lanishni kamaytirish uchun kechqurun sug‘oring.',
    },
    {
      dayOffset: 145,
      title: 'Meva yig‘im-terimi va kuzgi yaxob suvi tayyorgarligi',
      stageLabel: 'Hosil yig‘imi (145-kun)',
      category: 'harvest',
      notes: 'Saqlash uchun shox-shabbaga zarar yetkazmay tering.',
    },
  ],
  other: [
    {
      dayOffset: 10,
      title: 'Unib chiqish va ko‘chat holatini tekshirish',
      stageLabel: 'Boshlang‘ich (10-kun)',
      category: 'cultivation',
      notes: 'Siymov joylarni ko‘zdan kechiring.',
    },
    {
      dayOffset: 28,
      title: '1-oziqlantirish va yumshatish',
      stageLabel: 'Rivojlanish (28-kun)',
      category: 'fertilizer',
      notes: 'NPK bo‘limidagi hisob bo‘yicha bering.',
    },
    {
      dayOffset: 50,
      title: 'Asosiy vegetatsiya sug‘orishi va kasallik nazorati',
      stageLabel: 'O‘rta mavsum (50-kun)',
      category: 'irrigation',
      notes: 'Tuproq namligini kuzating.',
    },
    {
      dayOffset: 95,
      title: 'Hosil yig‘imi va yakuniy hisobot',
      stageLabel: 'Hosil (95-kun)',
      category: 'harvest',
      notes: 'Hosildorlikni qayd etib boring.',
    },
  ],
};

const CATEGORY_LABELS: Record<AgroTaskCategory, string> = {
  irrigation: 'Sug‘orish',
  fertilizer: 'Oziqlantirish',
  cultivation: 'Agrotexnika',
  protection: 'Himoya',
  harvest: 'Hosil yig‘imi',
};

function addDaysIso(baseDate: string, days: number): string {
  const d = new Date(`${baseDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatUzDate(isoDate: string): string {
  if (!isoDate) return '—';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('uz-UZ', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  selectedFarmId,
  farmFields,
  agroTasks,
  onAddTasks,
  onToggleTask,
  onDeleteTask,
  onNotify,
}) => {
  const [fieldId, setFieldId] = useState(farmFields[0]?.id || '');
  const [plantingDate, setPlantingDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Manual custom task form
  const [customTitle, setCustomTitle] = useState('');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customCategory, setCustomCategory] = useState<AgroTaskCategory>('irrigation');
  const [customNotes, setCustomNotes] = useState('');

  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done'>('all');

  useEffect(() => {
    if (!farmFields.some((f) => f.id === fieldId)) {
      setFieldId(farmFields[0]?.id || '');
    }
  }, [farmFields, fieldId]);

  const activeField = farmFields.find((f) => f.id === fieldId);

  const farmTasks = useMemo(
    () =>
      agroTasks
        .filter((t) => t.farmId === selectedFarmId)
        .slice()
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [agroTasks, selectedFarmId]
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const weekAheadStr = addDaysIso(todayStr, 7);

  const stats = useMemo(() => {
    const total = farmTasks.length;
    const done = farmTasks.filter((t) => t.done).length;
    const overdue = farmTasks.filter((t) => !t.done && t.dueDate < todayStr).length;
    const upcoming = farmTasks.filter(
      (t) => !t.done && t.dueDate >= todayStr && t.dueDate <= weekAheadStr
    ).length;
    return { total, done, overdue, upcoming };
  }, [farmTasks, todayStr, weekAheadStr]);

  const visibleTasks = useMemo(() => {
    return farmTasks.filter((t) => {
      if (statusFilter === 'pending') return !t.done;
      if (statusFilter === 'done') return t.done;
      return true;
    });
  }, [farmTasks, statusFilter]);

  function handleGenerateSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId || !activeField) {
      onNotify('Avval xo‘jalik va dala yarating.');
      return;
    }
    const templates = CROP_TEMPLATES[activeField.crop] || CROP_TEMPLATES.other;
    const generated: AgroTask[] = templates.map((tpl) => ({
      id: uid(),
      farmId: selectedFarmId,
      fieldId: activeField.id,
      fieldName: activeField.name,
      crop: activeField.crop,
      plantingDate,
      title: tpl.title,
      stageLabel: tpl.stageLabel,
      dueDate: addDaysIso(plantingDate, tpl.dayOffset),
      category: tpl.category,
      done: false,
      notes: tpl.notes,
    }));
    onAddTasks(generated);
    onNotify(`${activeField.name} uchun ${generated.length} ta agrotexnik tadbir taqvimi tuzildi.`);
  }

  function handleAddCustomTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarmId || !activeField) {
      onNotify('Avval dala tanlang.');
      return;
    }
    if (!customTitle.trim()) {
      onNotify('Tadbir nomini kiriting.');
      return;
    }
    onAddTasks([
      {
        id: uid(),
        farmId: selectedFarmId,
        fieldId: activeField.id,
        fieldName: activeField.name,
        crop: activeField.crop,
        plantingDate,
        title: customTitle.trim(),
        stageLabel: 'Qo‘lda kiritilgan',
        dueDate: customDate,
        category: customCategory,
        done: false,
        notes: customNotes.trim(),
      },
    ]);
    setCustomTitle('');
    setCustomNotes('');
    onNotify('Yangi tadbir taqvimga qo‘shildi.');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Ekin taqvimi va agrotexnik ishlar</h1>
        <p className="text-sm text-[#5E7268]">
          Ekish sanasidan boshlab pishishgacha bo‘lgan sug‘orish, oziqlantirish va parvarish rejasi
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE5DF] rounded-2xl p-4">
          <div className="text-xs font-medium text-[#5E7268]">Jami tadbirlar</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-[#11261E]">
            {stats.total} ta
          </div>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-2xl p-4">
          <div className="text-xs font-medium text-[#5E7268]">Yaqin 7 kunda</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-[#136F4E]">
            {stats.upcoming} ta
          </div>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-2xl p-4">
          <div className="text-xs font-medium text-[#5E7268]">Muddati o‘tgan</div>
          <div
            className={`mt-1.5 text-2xl font-bold font-mono-num ${
              stats.overdue > 0 ? 'text-amber-700' : 'text-[#11261E]'
            }`}
          >
            {stats.overdue} ta
          </div>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-2xl p-4">
          <div className="text-xs font-medium text-[#5E7268]">Bajarildi</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-[#136F4E]">
            {stats.done} ta
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left Forms */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleGenerateSchedule}
            className="bg-white border border-[#DCE5DF] rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#136F4E]" />
              <h2 className="text-base font-bold text-[#11261E]">Avtomatik mavsum taqvimi</h2>
            </div>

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
                      {f.name} · {CROP_NAMES[f.crop]} · {formatHa(f.area)} ga
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                Ekilgan sana
              </label>
              <input
                type="date"
                required
                value={plantingDate}
                onChange={(e) => setPlantingDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm font-mono-num focus:outline-none focus:border-[#136F4E]"
              />
            </div>

            <button
              type="submit"
              disabled={farmFields.length === 0}
              className="w-full px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
            >
              <CalendarDays className="w-4 h-4" />
              Mavsumiy agro-taqvim tuzish
            </button>
          </form>

          <form
            onSubmit={handleAddCustomTask}
            className="bg-white border border-[#DCE5DF] rounded-2xl p-5 space-y-3.5"
          >
            <h2 className="text-base font-bold text-[#11261E]">Qo‘shimcha tadbir qo‘shish</h2>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                Ish / tadbir nomi
              </label>
              <input
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Masalan, bargdan mikroelement sepish"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Sana</label>
                <input
                  type="date"
                  required
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Yo‘nalish</label>
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as AgroTaskCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm bg-white"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C5349] mb-1">Izoh (ixtiyoriy)</label>
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Me’yor yoki bajaruvchi brigada"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0D9] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={farmFields.length === 0}
              className="px-4 py-2 rounded-xl border border-[#136F4E] text-[#136F4E] hover:bg-[#F0F9F5] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Taqvimga qo‘shish
            </button>
          </form>
        </div>

        {/* Right Schedule List */}
        <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#11261E]">Rejalashtirilgan ishlar</h2>
            <div className="inline-flex p-1 bg-[#E9F0EC] rounded-xl text-xs">
              {(
                [
                  { id: 'all', label: `Barchasi (${stats.total})` },
                  { id: 'pending', label: `Kutilmoqda (${stats.total - stats.done})` },
                  { id: 'done', label: `Bajarilgan (${stats.done})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-white text-[#11261E] shadow-xs font-semibold'
                      : 'text-[#5E7268] hover:text-[#11261E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleTasks.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#11261E]">
                Hozircha taqvim tadbirlari yo‘q
              </p>
              <p className="text-xs text-[#5E7268]">
                Chap tomondan dalani va ekilgan sanani tanlab, «Mavsumiy agro-taqvim tuzish» tugmasini
                bosing.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2EF]">
              {visibleTasks.map((task) => {
                const isOverdue = !task.done && task.dueDate < todayStr;
                return (
                  <div
                    key={task.id}
                    className="py-3.5 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="mt-0.5 text-[#136F4E] hover:opacity-80 shrink-0"
                      aria-label={task.done ? 'Bajarilmagan deb belgilash' : 'Bajarildi deb belgilash'}
                    >
                      {task.done ? (
                        <CheckCircle2 className="w-5 h-5 text-[#136F4E]" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#9BB0A5]" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold ${
                          task.done ? 'line-through text-[#7F9489]' : 'text-[#11261E]'
                        }`}
                      >
                        {task.title}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5E7268]">
                        <span className="font-medium text-[#31483E]">{task.fieldName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[task.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.stageLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`tabular-nums font-medium ${
                            isOverdue ? 'text-amber-700' : 'text-[#31483E]'
                          }`}
                        >
                          {formatUzDate(task.dueDate)}
                          {isOverdue ? ' (Muddati o‘tgan)' : ''}
                        </span>
                      </div>

                      {task.notes && (
                        <p className="mt-1 text-xs text-[#6B8075]">{task.notes}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onDeleteTask(task.id);
                        onNotify('Tadbir o‘chirildi.');
                      }}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 shrink-0"
                      aria-label="O‘chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
