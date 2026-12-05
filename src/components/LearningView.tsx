import React, { useState } from 'react';
import { Droplets, Sprout, CloudRain, ShieldAlert, FlaskConical, BarChart3 } from 'lucide-react';

const LESSONS = [
  {
    icon: Droplets,
    title: 'Suv ehtiyojini hisoblash',
    text: 'ET₀ — etalon bug‘lanish, Kc — ekinning rivojlanish bosqichiga bog‘liq koeffitsiyent. ETc = ET₀ × Kc. Foydali yog‘in ayiriladi, so‘ng sug‘orish usulining samaradorligiga bo‘linib yalpi ehtiyoj topiladi.',
  },
  {
    icon: Sprout,
    title: 'Tuproq namligini kuzatish',
    text: 'Bir joydan olingan bitta namlik qiymati butun dala holatini ifodalamasligi mumkin. Dalani bir necha nuqtada va ildiz qatlamiga mos chuqurlikda tekshirib, sana va usulni qayd eting.',
  },
  {
    icon: CloudRain,
    title: 'Ob-havoni sug‘orish bilan bog‘lash',
    text: 'Yog‘ingarchilik prognozi va ET₀ sug‘orish vaqtini rejalashga yordam beradi. Prognoz kafolat emas: dalaga haqiqiy tushgan yog‘in miqdorini kuzatib, rejangizni yangilab boring.',
  },
  {
    icon: ShieldAlert,
    title: 'O‘simlik kasalliklarini erta payqash',
    text: 'Dalani muntazam ko‘zdan kechiring. Dog‘lar, rang o‘zgarishi, so‘lish va tarqalish tezligini qayd eting. Suratlarni saqlang va AI bergan ehtimolni agronom bilan tasdiqlang.',
  },
  {
    icon: FlaskConical,
    title: 'Tuproq unumdorligi',
    text: 'Tuproq tahlili pH, sho‘rlanish, organik modda va oziqa elementlari haqida aniq ma’lumot beradi. O‘g‘itlash me’yorini tahlil natijasi va ekin ehtiyojiga asoslang.',
  },
  {
    icon: BarChart3,
    title: 'Suv va vaqtni tejash',
    text: 'Har bir sug‘orishning sanasi, maydoni va suv hajmini yozib boring. Oldingi amaliyot bilan yangi reja natijasini bir xil sharoitda solishtirib, haqiqiy samaradorlikni baholang.',
  },
];

const QUIZ = [
  {
    question: '1 mm suv qatlami 1 gektar yerda necha kub metr suvga teng?',
    options: ['10 m³', '100 m³', '1 000 m³'],
    correctIndex: 0,
    explanation: '1 gektar = 10 000 m². 1 mm = 0.001 m. 10 000 × 0.001 = 10 m³.',
  },
  {
    question: 'Tomchilatib sug‘orish tizimining o‘rtacha suv samaradorligi taxminan qancha?',
    options: ['45–55%', '85–95%', '20–30%'],
    correctIndex: 1,
    explanation: 'Tomchilatib sug‘orishda suv to‘g‘ridan-to‘g‘ri ildiz zonasiga beriladi va bug‘lanish yo‘qotishlari minimal bo‘ladi.',
  },
  {
    question: 'ETc (ekin suv sarfi) qaysi formula bilan topiladi?',
    options: ['ET₀ ÷ Kc', 'ET₀ × Kc', 'ET₀ + Kc'],
    correctIndex: 1,
    explanation: 'ETc = ET₀ × Kc (etalon bug‘lanish × ekin koeffitsiyenti).',
  },
  {
    question: 'Barg kasalligi shubha qilinganda suratni qanday olish eng to‘g‘ri?',
    options: [
      'Qorong‘ida uzoqdan olish',
      'Yorug‘ joyda zararlangan bargni yaqindan va tiniq olish',
      'Faqat tuproqni suratga olish',
    ],
    correctIndex: 1,
    explanation: 'Tiniq, yorug‘ va yaqin surat AI hamda mutaxassis uchun belgilarni aniq ko‘rish imkonini beradi.',
  },
];

export const LearningView: React.FC = () => {
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  const currentQ = QUIZ[quizIndex];

  function handleAnswer(idx: number) {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    if (idx === currentQ.correctIndex) {
      setScore((s) => s + 1);
    }
  }

  function handleNext() {
    if (quizIndex + 1 < QUIZ.length) {
      setQuizIndex((i) => i + 1);
      setSelectedOption(null);
    } else {
      setQuizIndex(0);
      setSelectedOption(null);
      setScore(0);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Bilim markazi</h1>
        <p className="text-sm text-[#5E7268]">
          Fermerlar uchun amaliy agronomik darslar va bilimni tekshirish savollari
        </p>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {LESSONS.map((lesson) => {
          const Icon = lesson.icon;
          return (
            <div
              key={lesson.title}
              className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-2.5"
            >
              <div className="w-9 h-9 rounded-xl bg-[#EEF7F2] text-[#136F4E] flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-[#11261E]">{lesson.title}</h3>
              <p className="text-sm text-[#3C5349] leading-relaxed">{lesson.text}</p>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#11261E]">Bilimni tekshirish</h2>
          <span className="text-xs font-mono-num text-[#5E7268]">
            Savol {quizIndex + 1} / {QUIZ.length} · To‘g‘ri javoblar: {score}
          </span>
        </div>

        <p className="text-sm font-semibold text-[#11261E]">{currentQ.question}</p>

        <div className="flex flex-wrap gap-2">
          {currentQ.options.map((opt, idx) => {
            const answered = selectedOption !== null;
            const isCorrect = idx === currentQ.correctIndex;
            const isSelected = idx === selectedOption;
            let cls = 'bg-[#F4F8F5] text-[#11261E] border-[#D4E0D9] hover:bg-[#E7F2EB]';
            if (answered) {
              if (isCorrect) cls = 'bg-[#136F4E] text-white border-[#136F4E]';
              else if (isSelected) cls = 'bg-red-600 text-white border-red-600';
            }
            return (
              <button
                key={opt}
                type="button"
                disabled={answered}
                onClick={() => handleAnswer(idx)}
                className={`px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {selectedOption !== null && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EDF2EF]">
            <p className="text-xs text-[#3C5349]">
              <strong>
                {selectedOption === currentQ.correctIndex ? 'To‘g‘ri! ' : 'Noto‘g‘ri. '}
              </strong>
              {currentQ.explanation}
            </p>
            <button
              type="button"
              onClick={handleNext}
              className="px-4 py-2 rounded-xl bg-[#136F4E] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {quizIndex + 1 < QUIZ.length ? 'Keyingi savol' : 'Qaytadan boshlash'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
