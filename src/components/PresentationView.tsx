import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Award,
  BadgePercent,
  Bell,
  Bot,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudSun,
  Cpu,
  Download,
  Droplets,
  ExternalLink,
  FileSpreadsheet,
  FlaskConical,
  Globe,
  HelpCircle,
  Map as MapIcon,
  Maximize2,
  MessageSquareText,
  Mic,
  Minimize2,
  Moon,
  Phone,
  Printer,
  QrCode,
  RefreshCw,
  ScanSearch,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sprout,
  Trophy,
  Type,
  Users,
  X,
} from 'lucide-react';
import { ViewId } from '../types';

interface PresentationViewProps {
  onNavigate: (view: ViewId) => void;
  onNotify?: (msg: string) => void;
}

interface SlideMeta {
  id: string;
  label: string;
  duration: string;
  speaker: string;
  note: string;
  stageTip: string;
  demoView?: ViewId;
  demoLabel?: string;
}

const SLIDES: SlideMeta[] = [
  {
    id: 'cover',
    label: 'Kirish',
    duration: '20 soniya',
    speaker: 'Jahongir',
    note: 'Assalomu alaykum, hurmatli hakamlar va ishtirokchilar! Biz sizlarga «Ixtirochilikka qadam» tanlovining hududiy bosqichi uchun yaratilgan TOMCHIAQL v3 — O‘zbekiston fermerlari uchun aqlli raqamli agronomik platformani taqdim etamiz.',
    stageTip: 'Tabassum bilan salomlashing. Jamoa a’zolari — Shukur (rahbar) va Sunnatni (1-bosqich g‘olibi) tanishtiring.',
  },
  {
    id: 'problem',
    label: 'Muammo',
    duration: '30 soniya',
    speaker: 'Jahongir',
    note: 'Bugungi kunda ko‘plab fermerlar ekinni «ko‘z bilan» taxminan sug‘oradi. Natijada suv ham, elektr va yoqilg‘i ham ortiqcha sarflanadi. Qimmat IoT datchiklarini hamma fermer sotib ololmaydi, xorijiy dasturlar esa o‘zbek tilida emas va oflayn ishlamaydi.',
    stageTip: 'Muammoning 4 ta nuqtasiga qisqa urg‘u bering — eng asosiysi «qimmat datchiksiz ishlash» ekanini ta’kidlang.',
  },
  {
    id: 'solution',
    label: 'Yechim',
    duration: '25 soniya',
    speaker: 'Jahongir',
    note: 'Bizning yechim — TOMCHIAQL v3. U qo‘shimcha qimmat qurilmalarsiz oddiy telefon yoki kompyuterda ishlaydi, to‘liq o‘zbek tilida, internet uzilsa ham oflayn ma’lumot saqlaydi va ilmiy formula hamda sun’iy intellektni birlashtiradi.',
    stageTip: '«Qurilmasiz + Oflayn + Ilmiy va AI» uchligini aniq talaffuz qiling.',
  },
  {
    id: 'map',
    label: 'Google Maps',
    duration: '30 soniya',
    speaker: 'Jahongir + Shukur',
    note: 'Platforma Google Maps sun’iy yo‘ldosh xaritasi bilan integratsiya qilingan. Fermer dalasini xaritadan qidirib, burchaklarini bosadi — gektar, sotix va perimetr avtomatik chiqadi. Chizilgan kontur namlik darajasiga qarab ranglanadi.',
    stageTip: 'Xohlasangiz «Jonli demo» tugmasini bosib, Shukur bilan xaritada 1 ta to‘rtburchak chizib ko‘rsating (15 soniya).',
    demoView: 'map',
    demoLabel: 'Google Maps’ni jonli ochish',
  },
  {
    id: 'water',
    label: 'Suv hisobi',
    duration: '30 soniya',
    speaker: 'Jahongir',
    note: 'Aqlli suv hisoblagich real ob-havo bug‘lanishi (ET₀), ekin koeffitsiyenti (Kc) va yomg‘irni hisobga olib, aniq suv normasini chiqaradi. Agar ariqdan suv tanqis kelsa, «Navbat va defitsit» bo‘limi qaysi dalani birinchi sug‘orishni adolatli taqsimlaydi.',
    stageTip: 'Egatlab va tomchilatib sug‘orish samaradorligi ustunlarini ko‘rsatib o‘ting.',
    demoView: 'planner',
    demoLabel: 'Hisoblagichni ochish',
  },
  {
    id: 'innovations',
    label: '4 innovatsiya',
    duration: '45 soniya',
    speaker: 'Jahongir',
    note: 'Hududiy bosqich uchun biz oddiy saytlarda uchramaydigan 4 ta yangilik qo‘shdik: 1) Ovozli dala kundaligi — bir og‘iz gap bilan 5 ta jurnalni to‘ldiradi. 2) «Nima bo‘ladi?» simulyatori — qurg‘oqchilik va narx o‘zgarsa foydani oldindan hisoblaydi. 3) 3 yillik sevooborot — sho‘rlanishga qarab ekin almashtirish. 4) Suv birjasi va isrof xaritasi — qo‘shni fermerlar bilan navbat almashish va avariyani belgilash.',
    stageTip: 'Bu eng kuchli slayd! Har bir innovatsiyaga 8–10 soniya bering, sekin va ishonch bilan gapiring.',
    demoView: 'simulator',
    demoLabel: 'Simulyatorni ochish',
  },
  {
    id: 'ai',
    label: 'AI agronom',
    duration: '25 soniya',
    speaker: 'Jahongir',
    note: 'Ovozli AI agronom o‘zbek tilida dalangiz, ob-havo va sho‘rlanish ma’lumotlariga tayanib javob beradi. Barg rasmini yuklasangiz, kasallik va zararkunandani dastlabki tashxis qilib, parvarish tavsiyasini beradi.',
    stageTip: 'Barg rasmi va mikrofon misolini tilga oling — bu hakamlarga juda yoqadi.',
    demoView: 'voiceDiary',
    demoLabel: 'Ovozli kundalikni ochish',
  },
  {
    id: 'agronomy',
    label: 'Sho‘r va iqtisod',
    duration: '25 soniya',
    speaker: 'Jahongir',
    note: 'TOMCHIAQL faqat suv bilan cheklanmaydi. Sho‘r yuvish (EC) suvi va mineral o‘g‘itlar (NPK) normasini hisoblaydi. Iqtisodiyot bo‘limida esa tomchilatib sug‘orish qancha vaqtda o‘zini oqlashi, subsidiya va nasos elektr/dizel xarajatlari ko‘rinadi.',
    stageTip: '«Har bir fermerga kerakli raqam — sof foyda va xarajat» deb yakunlang.',
    demoView: 'economics',
    demoLabel: 'Iqtisodiyot bo‘limi',
  },
  {
    id: 'passport',
    label: 'Pasport va PWA',
    duration: '25 soniya',
    speaker: 'Jahongir',
    note: 'Barcha ma’lumotlar bir tugma bilan QR kodli «Dala suv pasporti» PDF hujjatiga aylanadi. Ilova PWA texnologiyasi bilan telefonga o‘rnatiladi va dalada internet yo‘q paytda ham ishlaydi. Shuningdek, yil fasllariga qarab dizayni avtomatik almashadi.',
    stageTip: 'Bank krediti, subsidiya yoki suv idoralariga tayyor hujjat berishini ta’kidlang.',
    demoView: 'reports',
    demoLabel: 'Suv pasportini ko‘rish',
  },
  {
    id: 'iot_ndvi',
    label: 'IoT va Reyting',
    duration: '30 soniya',
    speaker: 'Jahongir + Shukur',
    note: 'TOMCHIAQL qurilmasiz ham to‘liq ishlaydi, lekin xohlovchilar $5 lik arzon ESP32 va tuproq namlik datchigini ulab, ma’lumotni jonli qabul qilishi mumkin. «Suv samaradorligi» bo‘limida esa tuman suv tejash reytingi va «Oltin tomchi» kabi raqamli yutuq nishonlari fermerlarni tejamkorlikka undaydi.',
    stageTip: '«Jonli demo» tugmasini bosib «Sinov signali yuborish» orqali real API paketini hakamlarga ko‘rsating!',
    demoView: 'sensors',
    demoLabel: 'ESP32 IoT ko‘prigini ochish',
  },
  {
    id: 'ux_upgrade',
    label: 'Qulaylik va 3 til',
    duration: '25 soniya',
    speaker: 'Jahongir',
    note: 'Platformani hamma uchun qulay qildik: oddiy fermerlar uchun 8 tugmali «Fermer rejimi», mutaxassislar uchun 26 bo‘limli «To‘liq rejim». 3 ta til (O‘zbek lotin, Ўзбек кирилл, Русский), Tungi rejim, katta shrift, Ctrl+K tezkor qidiruv, bildirishnomalar qo‘ng‘irog‘i, mobil pastki menyu va 2 daqiqalik «Hakamlar turi» ham tayyor.',
    stageTip: 'Hakamlar o‘z telefonida ham qulay ochib ko‘rishi uchun pastki mobil menyu va O‘z/Ўз/Ру tugmalarini tilga oling.',
    demoView: 'dashboard',
    demoLabel: 'Boshqaruv panelini ochish',
  },
  {
    id: 'tech',
    label: 'Texnologiyalar',
    duration: '20 soniya',
    speaker: 'Shukur (ixtiyoriy)',
    note: 'Loyiha zamonaviy va kengaytiriladigan texnologiyalarda yozilgan: React va TypeScript interfeys (3G internet uchun bo‘limlarni kerak paytda yuklash bilan), Google Maps Platform + NDVI qatlami, real ob-havo uchun Open-Meteo ET₀, ESP32/IoT HTTP API ko‘prigi, Supabase bulut bazasi, Gemini AI hamda PWA oflayn kesh.',
    stageTip: 'Bu slaydda qisqa va texnik jihatdan aniq javob bering — chuqur texnik savol bo‘lsa Shukur javob bersin.',
  },
  {
    id: 'team',
    label: 'Jamoa va reja',
    duration: '25 soniya',
    speaker: 'Jahongir',
    note: 'Jamoamiz 3 nafar o‘quvchidan iborat: Shukur — jamoa rahbari va loyiha asoschisi, texnik arxitektura hamda jonli demo mas’uli. Men — Jahongir, loyihaning taqdimotchisi. Sunnat — birinchi bosqichda 1-o‘rinni olgan tajribali jamoadoshimiz.',
    stageTip: 'Keyingi qadam sifatida 2027-yil bahorida haqiqiy fermer xo‘jaliklarida sinov (pilot) o‘tkazishimizni ayting.',
  },
  {
    id: 'closing',
    label: 'Yakun',
    duration: '15 soniya',
    speaker: 'Barcha jamoa',
    note: 'E’tiboringiz uchun katta rahmat! TOMCHIAQL — har bir tomchi suv, kelajak hosili! Savollaringizga javob berishga va «Hakamlar turi (2 daq)» orqali jonli namoyish ko‘rsatishga tayyormiz.',
    stageTip: 'Oxirgi slaydda to‘xtang va «Savollaringiz bo‘lsa, bajonidil javob beramiz» deb ayting.',
    demoView: 'dashboard',
    demoLabel: 'Jonli demo boshlash',
  },
];

const QA_ITEMS = [
  {
    q: 'Boshqa agronomik ilovalardan asosiy farqingiz nima?',
    a: '1) Qimmat IoT datchik shart emas — telefonning o‘zida ishlaydi (xohlovchilar esa $5 lik ESP32 ulay oladi). 2) O‘zbek lotin, Ўзбек кирилл va Русский tillari, Tungi rejim hamda oflayn PWA. 3) NDVI salomatlik xaritasi, ovozli dala kundaligi, «Nima bo‘ladi?» simulyatori, 3 yillik sevooborot, suv birjasi va tuman suv tejash reytingi bitta tizimda.',
  },
  {
    q: 'Arzon datchik yoki Arduino/ESP32 bilan ulash mumkinmi?',
    a: 'Ha! «Dala kuzatuvlari» bo‘limida tayyor ESP32 / IoT ulanish ko‘prigi va 3 simli ulanish sxemasi bor. Real POST endpoint orqali namlik, harorat, EC va pH ma’lumotlari jonli qabul qilinib, dalaga 1 bosishda saqlanadi.',
  },
  {
    q: 'Dalada internet bo‘lmaydi-ku, qanday ishlaydi?',
    a: 'Ilova PWA sifatida telefonga o‘rnatiladi va bo‘limlar sekin 3G internetda ham tez yuklanadi. Asosiy sahifalar va kiritilgan dalalar qurilmada oflayn saqlanadi, internet tiklangach bulutga avtomatik sinxronlanadi.',
  },
  {
    q: 'AI noto‘g‘ri maslahat berib qo‘ysa nima bo‘ladi?',
    a: 'Asosiy suv, sho‘r yuvish va NPK hisob-kitoblari AI’ga emas, aniq agronomik formulalarga (ET₀ × Kc, EC normasi) tayanadi. Ovozli kundalikda ham AI ajratgan raqamlarni fermer avval ekranda tekshirib, keyin «Saqlash» tugmasini bosadi.',
  },
  {
    q: 'Qishloq fermerlari yoki yoshi katta dehqonlar tushunmasachi?',
    a: 'Aynan ular uchun 8 tugmali soddalashtirilgan «Fermer rejimi», «Katta shrift», O‘zbek kirill / Rus tillari, «Ovozli dala kundaligi», mobil pastki menyu va har bir bo‘lim ichidagi «Yordam» qo‘llanmasini qo‘shdik.',
  },
  {
    q: 'Hakamlar ilovani qisqa vaqtda qanday sinab ko‘rishi mumkin?',
    a: 'Sayt ichida maxsus «Hakamlar turi (2 daq)» tugmasi bor — u 5 qadamda NDVI xarita, suv hisoblagich, barg tahlili, mavsum simulyatori va QR suv pasportini bosqichma-bosqich ochib ko‘rsatadi.',
  },
  {
    q: 'Keyingi rivojlanish va daromad (monetizatsiya) rejangiz qanday?',
    a: 'Oddiy fermerlar uchun asosiy funksiyalar bepul. Kelajakda klasterlar, agro-xizmat markazlari va bank/sug‘urta tashkilotlari uchun ko‘p xo‘jalikli monitoring va rasmiy suv pasporti obunasini yo‘lga qo‘yish mumkin. 2027-yil bahorida mahalliy fermerlarda pilot sinov o‘tkazishni rejalashtirganmiz.',
  },
];

export const PresentationView: React.FC<PresentationViewProps> = ({ onNavigate, onNotify }) => {
  const [index, setIndex] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  const [showQa, setShowQa] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const current = SLIDES[index];

  const goNext = useCallback(() => {
    setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
  }, []);

  const goPrev = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && stageRef.current) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      onNotify?.('To‘liq ekran rejimini brauzer qo‘llab-quvvatlamadi.');
    }
  }, [onNotify]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showQa) {
        if (e.key === 'Escape') setShowQa(false);
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 's' || e.key === 'S') {
        setShowNotes((v) => !v);
      } else if (e.key === 'q' || e.key === 'Q') {
        setShowQa((v) => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, showQa, toggleFullscreen]);

  const handlePrintPdf = () => {
    window.print();
  };

  const renderSlideContent = (slideId: string) => {
    switch (slideId) {
      case 'cover':
        return (
          <div className="relative w-full h-full flex flex-col justify-between p-8 sm:p-12 text-white overflow-hidden">
            <img
              src="/src/assets/images/uzbek_farm_hero_1796387299596.jpg"
              alt="O‘zbekiston dalalari"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#07291D]/92 via-[#0B3B2A]/82 to-[#061D15]/90" />

            <div className="relative z-10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/image_f4228bac.png"
                  alt="TOMCHIAQL"
                  className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white/25"
                />
                <span className="text-xl font-extrabold tracking-tight">
                  TOMCHIAQL <span className="text-emerald-300 font-mono text-base">v3</span>
                </span>
              </div>
              <div className="text-right text-xs sm:text-sm font-medium text-emerald-100">
                «Ixtirochilikka qadam» · 3-hududiy bosqich
                <div className="text-emerald-300/90 tabular-nums">2027-yil 25–26-yanvar</div>
              </div>
            </div>

            <div className="relative z-10 max-w-3xl space-y-4">
              <div className="text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] text-emerald-300">
                Qishloq xo‘jaligi · Yashil energiya · Axborot texnologiyalari
              </div>
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight">
                Har bir tomchi suv — <br />
                <span className="text-emerald-300">kelajak hosili</span>
              </h1>
              <p className="text-sm sm:text-lg text-emerald-50/90 max-w-2xl leading-relaxed">
                O‘zbekiston fermerlari uchun qimmat datchiklarsiz, oflayn va sun’iy intellekt
                yordamida ishlaydigan raqamli agronomik platforma.
              </p>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/15 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-emerald-100">
                <span>
                  <strong className="text-white">Shukur</strong> · Jamoa rahbari
                </span>
                <span>
                  <strong className="text-white">Jahongir</strong> · Taqdimotchi
                </span>
                <span>
                  <strong className="text-white">Sunnat</strong> · 1-bosqich g‘olibi
                </span>
              </div>
              <span className="font-mono text-emerald-300">tomchiaql.onrender.com</span>
            </div>
          </div>
        );

      case 'problem':
        return (
          <div className="w-full h-full grid lg:grid-cols-12 bg-[#FAFBF9] text-[#11261E] overflow-hidden">
            <div className="lg:col-span-5 relative min-h-[180px] lg:min-h-full">
              <img
                src="/src/assets/images/slide_problem_water_1798653237810.jpg"
                alt="Ariqdan suv isrofi va quruq yorilgan tuproq"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#241404]/85 via-[#241404]/25 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">
                  Real manzara
                </div>
                <div className="text-sm sm:text-base font-bold leading-snug">
                  Ochiq ariq isrofi va quruq tuproq — hosilning asosiy dushmani
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
                  02 · Dolzarb muammo
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Fermerlar suv, vaqt va mablag‘ni qayerda yo‘qotmoqda?
                </h2>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                {[
                  {
                    num: '01',
                    title: 'Taxminiy sug‘orish',
                    desc: '«Ko‘z bilan» sug‘orish oqibatida suv ham, nasos elektr va yoqilg‘isi ham ortiqcha sarflanadi.',
                  },
                  {
                    num: '02',
                    title: 'Qimmat IoT qurilmalar',
                    desc: 'Ko‘pchilik kichik fermer va dehqonlar uchun datchik o‘rnatish qimmatga tushadi.',
                  },
                  {
                    num: '03',
                    title: 'Sho‘rlanish va ariq isrofi',
                    desc: 'Qishki sho‘r yuvish normasi va kanaldagi avariyalar hosilni keskin pasaytiradi.',
                  },
                  {
                    num: '04',
                    title: 'Til va internet muammosi',
                    desc: 'Xorijiy ilovalar o‘zbek tilida emas va dalada internet uzilsa ishlamay qoladi.',
                  },
                ].map((item) => (
                  <div
                    key={item.num}
                    className="p-4 rounded-2xl bg-white border border-[#DCE5DF] space-y-1"
                  >
                    <span className="font-mono text-xl font-extrabold text-amber-600 tabular-nums">
                      {item.num}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-[#11261E]">{item.title}</h3>
                    <p className="text-xs text-[#496157] leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className="text-xs text-[#5E7268] font-medium border-t border-[#E2EAE5] pt-2.5">
                Savol: oddiy telefon bilan, qimmat uskunasiz aniq agronomik qaror qabul qilish mumkinmi?
              </div>
            </div>
          </div>
        );

      case 'solution':
        return (
          <div className="w-full h-full grid lg:grid-cols-12 bg-white text-[#11261E] overflow-hidden">
            <div className="lg:col-span-5 relative min-h-[180px] lg:min-h-full">
              <img
                src="/src/assets/images/drip_field_banner_1796387301333.jpg"
                alt="Tomchilatib sug‘orish"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A3425]/80 via-[#0A3425]/25 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-white space-y-1">
                <div className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                  Yagona ekotizim
                </div>
                <div className="text-2xl font-extrabold">TOMCHIAQL v3</div>
              </div>
            </div>

            <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between gap-6">
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#136F4E]">
                  03 · Bizning yechim
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                  Fermer cho‘ntagidagi to‘liq raqamli agronom
                </h2>
              </div>

              <div className="space-y-4">
                {[
                  {
                    icon: Smartphone,
                    title: 'Qurilmasiz ishlaydi',
                    desc: 'Arduino yoki qimmat datchik shart emas — Google Maps, telefon kamerasi, mikrofon va aqlli hisob-kitob yetarli.',
                  },
                  {
                    icon: ShieldCheck,
                    title: '100% o‘zbek tilida va oflayn (PWA)',
                    desc: 'Dalada internet uzilsa ham yozuvlar saqlanadi, tarmoq qaytganda bulutga avtomatik sinxronlanadi.',
                  },
                  {
                    icon: Sparkles,
                    title: 'Ilmiy formula + Sun’iy intellekt',
                    desc: 'Suv, sho‘r yuvish va NPK me’yorlari aniq formulada; ovozli kundalik va barg tashxisi esa Gemini AI’da ishlaydi.',
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.title}
                      className="flex items-start gap-4 p-4 rounded-2xl bg-[#F4F8F5] border border-[#DCE5DF]"
                    >
                      <span className="w-11 h-11 rounded-xl bg-[#136F4E] text-white flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </span>
                      <div>
                        <h3 className="text-base font-bold">{row.title}</h3>
                        <p className="text-xs sm:text-sm text-[#496157] mt-0.5 leading-relaxed">
                          {row.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-[#E2EAE5]">
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#136F4E] font-mono-num">
                    26+
                  </div>
                  <div className="text-xs text-[#5E7268]">Tayyor modul</div>
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#136F4E] font-mono-num">
                    3 til
                  </div>
                  <div className="text-xs text-[#5E7268]">O‘z / Ўз / Ру</div>
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#136F4E] font-mono-num">
                    0 so‘m
                  </div>
                  <div className="text-xs text-[#5E7268]">Datchik xarajati</div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'map':
        return (
          <div className="w-full h-full grid lg:grid-cols-12 bg-[#FAFBF9] text-[#11261E] p-8 sm:p-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">
                  04 · Google Maps Platform
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                  Sun’iy yo‘ldosh orqali dala chegarasini chizish
                </h2>
              </div>
              <ul className="space-y-3 text-sm sm:text-base text-[#31483E]">
                {[
                  'Gibrid, sof sun’iy yo‘ldosh, oddiy Google Maps va relyef qatlamlari',
                  'Poligon yoki to‘rtburchak chizib gektar, sotix va perimetrni avtomatik o‘lchash',
                  'Yangi NDVI (Salomatlik) qatlami — yashil (sog‘lom), sariq (suv kerak), qizil (stress)',
                  'Har bir dala ustiga bosib aniq namlik va NDVI bahosini (0.18–0.88) ko‘rish',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-[#136F4E] shrink-0 mt-0.5" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#CFE0D6] shadow-sm bg-[#0E3124] aspect-[16/10]">
              <img
                src="/src/assets/images/slide_satellite_fields_1798653238292.jpg"
                alt="Google Maps sun’iy yo‘ldosh dalalari"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {/* Crisp vector field boundary overlay */}
              <svg
                viewBox="0 0 400 250"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <polygon
                  points="100,58 192,58 192,162 100,162"
                  fill="rgba(16,185,129,0.34)"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                />
                <circle cx="100" cy="58" r="5.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.5" />
                <circle cx="192" cy="58" r="5.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.5" />
                <circle cx="192" cy="162" r="5.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.5" />
                <circle cx="100" cy="162" r="5.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.5" />
                <polygon
                  points="226,105 312,105 312,188 226,188"
                  fill="rgba(245,158,11,0.30)"
                  stroke="#FDE68A"
                  strokeWidth="2.5"
                />
              </svg>
              <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-xs rounded-xl p-3.5 border border-[#DCE5DF] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#11261E]">
                  <MapIcon className="w-4 h-4 text-[#136F4E]" />
                  NDVI: 0.78 (Sog‘lom) · Paxta
                </div>
                <div className="font-mono-num font-bold text-[#136F4E]">
                  12.40 ga · 1 420 m
                </div>
              </div>
            </div>
          </div>
        );

      case 'water':
        return (
          <div className="w-full h-full grid lg:grid-cols-12 bg-white text-[#11261E] overflow-hidden">
            <div className="lg:col-span-5 relative min-h-[180px] lg:min-h-full">
              <img
                src="/src/assets/images/slide_drip_droplet_1798653237286.jpg"
                alt="Tomchilatib sug‘orish — har bir tomchi aniq ildizga"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06291D]/90 via-[#06291D]/30 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                  Aqlli formula
                </div>
                <div className="p-3 rounded-xl bg-white/15 backdrop-blur-xs border border-white/25 font-mono text-xs sm:text-sm font-bold text-center">
                  Suv = (ET₀ × Kc − Yomg‘ir) ÷ Samaradorlik
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-700">
                  05 · Ilmiy suv hisobi
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Aniq suv normasi va tanqislikda adolatli navbat
                </h2>
              </div>

              <div className="space-y-3.5 p-5 rounded-2xl bg-[#F8FAF9] border border-[#DCE5DF]">
                <div className="text-xs font-bold uppercase tracking-wider text-[#5E7268]">
                  Sug‘orish usullari samaradorligi
                </div>
                {[
                  { label: 'Egatlab sug‘orish', pct: 55, color: '#D97706' },
                  { label: 'Yomg‘irlatib sug‘orish', pct: 75, color: '#0284C7' },
                  { label: 'Tomchilatib sug‘orish', pct: 90, color: '#136F4E' },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between text-sm font-semibold">
                      <span>{bar.label}</span>
                      <span className="font-mono-num">{bar.pct}%</span>
                    </div>
                    <div className="h-3 rounded-full bg-[#E5ECE8] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${bar.pct}%`, backgroundColor: bar.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#DCE5DF] flex items-center gap-3">
                  <CloudSun className="w-5 h-5 text-sky-600 shrink-0" />
                  <div>
                    <div className="font-bold">Real ob-havo</div>
                    <div className="text-xs text-[#5E7268]">Open-Meteo ET₀</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#DCE5DF] flex items-center gap-3">
                  <Clock className="w-5 h-5 text-orange-600 shrink-0" />
                  <div>
                    <div className="font-bold">Navbat va defitsit</div>
                    <div className="text-xs text-[#5E7268]">Ustuvor dalalar</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'innovations':
        return (
          <div className="w-full h-full flex flex-col justify-between p-6 sm:p-10 bg-[#072B1F] text-white">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">
                06 · Asosiy ustunligimiz
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Hududiy bosqich uchun 4 ta noyob innovatsiya
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 my-3">
              {[
                {
                  img: '/src/assets/images/slide_voice_farmer_1798653238613.jpg',
                  icon: Mic,
                  title: 'Ovozli dala kundaligi',
                  desc: 'Bir og‘iz gap bilan namlik, suv kubi, nasos va vazifani 5 ta jurnalga yozadi.',
                  target: 'voiceDiary' as ViewId,
                },
                {
                  img: '/src/assets/images/spring_bloom_banner_1798099198480.jpg',
                  icon: SlidersHorizontal,
                  title: 'Mavsum simulyatori',
                  desc: 'Suv tanqisligi, issiqlik va narx o‘zgarsa sof foydani oldindan hisoblaydi.',
                  target: 'simulator' as ViewId,
                },
                {
                  img: '/src/assets/images/slide_soil_agronomy_1798653239185.jpg',
                  icon: RefreshCw,
                  title: '3 yillik sevooborot',
                  desc: 'EC sho‘rlanishga qarab 3 yillik almashlab ekish va azot tejamini tuzadi.',
                  target: 'rotation' as ViewId,
                },
                {
                  img: '/src/assets/images/slide_satellite_fields_1798653238292.jpg',
                  icon: ArrowLeftRight,
                  title: 'Suv birjasi va isrof',
                  desc: 'Qo‘shni fermerlar navbat almashishi va GPS avariya xaritasi.',
                  target: 'exchange' as ViewId,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="rounded-2xl bg-white/[0.07] border border-white/15 overflow-hidden flex flex-col justify-between"
                  >
                    <div className="relative h-28 sm:h-32 overflow-hidden">
                      <img
                        src={card.img}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#072B1F] via-transparent to-transparent" />
                      <span className="absolute bottom-2 left-3 w-8 h-8 rounded-lg bg-[#136F4E] text-white flex items-center justify-center shadow">
                        <Icon className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-white leading-snug">{card.title}</h3>
                        <p className="text-[11px] sm:text-xs text-emerald-100/80 mt-1 leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(card.target)}
                        className="no-print self-start text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"
                      >
                        <span>Jonli ko‘rish</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="text-xs text-emerald-200/80 border-t border-white/10 pt-2.5">
              Barcha 4 ta yangi modul hozirning o‘zida saytda to‘liq ishlaydi va «Yordam» qo‘llanmasiga kiritilgan.
            </div>
          </div>
        );

      case 'ai':
        return (
          <div className="w-full h-full flex flex-col justify-between p-6 sm:p-10 bg-[#FAFBF9] text-[#11261E]">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">
                07 · Sun’iy intellekt (Gemini AI)
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                O‘zbek tilidagi ovozli maslahatchi va foto tashxis
              </h2>
            </div>

            <div className="grid md:grid-cols-2 gap-5 my-3 flex-1 min-h-0">
              <div className="rounded-2xl bg-white border border-[#DCE5DF] overflow-hidden flex flex-col">
                <div className="relative h-36 sm:h-44 overflow-hidden">
                  <img
                    src="/src/assets/images/slide_voice_farmer_1798653238613.jpg"
                    alt="Fermer telefon orqali ovozli AI agronom bilan gaplashmoqda"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                  <span className="absolute top-3 left-3 w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow">
                    <Bot className="w-5 h-5" />
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold">Ovozli AI agronom</h3>
                    <p className="text-xs text-[#496157] mt-1 leading-relaxed">
                      Dalalaringiz, ob-havo va sho‘rlanishga tayanib o‘zbek tilida javob beradi
                      hamda ovozda o‘qib eshittiradi.
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F4F8F5] border border-[#E2EAE5] text-[11px] italic text-[#165B40]">
                    «2-dala paxtasida namlik 28% — ertaga ertalab sug‘orishni tavsiya qilaman.»
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#DCE5DF] overflow-hidden flex flex-col">
                <div className="relative h-36 sm:h-44 overflow-hidden">
                  <img
                    src="/src/assets/images/slide_leaf_diagnosis_1798653238365.jpg"
                    alt="Barg rasmini telefon kamerasi bilan tahlil qilish"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow">
                    <ScanSearch className="w-5 h-5" />
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold">AI kasallik tashxisi</h3>
                    <p className="text-xs text-[#496157] mt-1 leading-relaxed">
                      Dog‘li yoki sarg‘aygan bargni rasmga olib yuklaysiz — dastlabki tashxis va
                      davolash tavsiyasini oladi.
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 text-[11px] text-rose-900">
                    Barcha tashxislar sana bilan «Tahlil tarixi»da saqlanib boradi.
                  </div>
                </div>
              </div>
            </div>

            <div className="text-xs text-[#5E7268]">
              Muhim tamoyil: AI yakuniy yozuvlarni fermer tasdiqlagandan keyingina saqlaydi.
            </div>
          </div>
        );

      case 'agronomy':
        return (
          <div className="w-full h-full grid lg:grid-cols-12 bg-white text-[#11261E] overflow-hidden">
            <div className="lg:col-span-5 relative min-h-[180px] lg:min-h-full">
              <img
                src="/src/assets/images/slide_soil_agronomy_1798653239185.jpg"
                alt="Tuproq unumdorligi va sho‘rlanish tahlili"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A3425]/85 via-[#0A3425]/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                  Ilmiy yondashuv
                </div>
                <div className="text-sm sm:text-base font-bold leading-snug">
                  Tuproq sho‘rlanishidan tortib sof foyda hisobigacha
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                  08 · Agronomiya va iqtisodiyot
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Tuproq unumdorligi va fermer daromadi hisobi
                </h2>
              </div>

              <div className="space-y-3">
                {[
                  {
                    icon: FlaskConical,
                    tile: 'bg-teal-100 text-teal-800',
                    title: 'Sho‘r yuvish (EC)',
                    desc: 'EC ko‘rsatkichi va tuproq turiga qarab qishki yuvish suvi hajmini (m³/ga) hisoblaydi.',
                    stat: 'EC → m³/ga',
                  },
                  {
                    icon: Sprout,
                    tile: 'bg-lime-100 text-lime-800',
                    title: 'NPK o‘g‘it me’yori',
                    desc: 'Maqsadli hosilga ko‘ra Karbamid, Ammofos va Kaliy miqdorini aniq chiqaradi.',
                    stat: 'N · P · K',
                  },
                  {
                    icon: BadgePercent,
                    tile: 'bg-amber-100 text-amber-800',
                    title: 'ROI, subsidiya va nasos',
                    desc: 'Tomchilatib tizim qoplash muddati, davlat subsidiyasi va elektr/yoqilg‘i sarfini hisoblaydi.',
                    stat: 'So‘m / ga',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-4 rounded-2xl bg-[#F8FAF9] border border-[#DCE5DF] flex items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.tile}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-bold">{item.title}</h3>
                          <p className="text-xs text-[#496157] mt-0.5 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                      <div className="font-mono text-xs sm:text-sm font-bold text-[#136F4E] whitespace-nowrap shrink-0">
                        {item.stat}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-xs text-[#165B40] font-medium">
                «Ekin taqvimi» va «Bilim markazi» orqali yosh dehqonlar ham mavsumiy ishlarni oson
                bajaradi.
              </div>
            </div>
          </div>
        );

      case 'passport':
        return (
          <div className="w-full h-full grid lg:grid-cols-12 bg-[#FAFBF9] text-[#11261E] p-8 sm:p-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#136F4E]">
                  09 · Hujjat va qulaylik
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                  QR kodli «Dala suv pasporti» va oflayn ilova (PWA)
                </h2>
              </div>

              <div className="space-y-3">
                {[
                  {
                    icon: FileSpreadsheet,
                    title: 'Rasmiy PDF va CSV hisobotlar',
                    desc: 'Sug‘orish, suv tejami, sho‘rlanish va nasos xarajatlarini bank yoki suv xo‘jaligi uchun tayyor hujjat qiladi.',
                  },
                  {
                    icon: Download,
                    title: 'Telefonga o‘rnatish (PWA)',
                    desc: 'Play Market’siz to‘g‘ridan-to‘g‘ri bosh ekranga o‘rnatiladi va dalada internetsiz ishlaydi.',
                  },
                  {
                    icon: Droplets,
                    title: '4 faslga moslashuvchi dizayn',
                    desc: 'Qish/Yangi yil, Bahor, Yoz va Kuz mavzulari kalendarga qarab avtomatik almashadi.',
                  },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div
                      key={f.title}
                      className="p-4 rounded-2xl bg-white border border-[#DCE5DF] flex items-start gap-3.5"
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#EEF7F2] text-[#136F4E] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </span>
                      <div>
                        <h3 className="text-sm sm:text-base font-bold">{f.title}</h3>
                        <p className="text-xs sm:text-sm text-[#496157] mt-0.5">{f.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl border-2 border-[#136F4E]/30 shadow-sm p-6 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-[#E2EAE5] pb-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#136F4E]">
                      TOMCHIAQL · Rasmiy hujjat
                    </div>
                    <div className="text-lg font-extrabold mt-0.5">Dala suv pasporti</div>
                  </div>
                  <div className="w-14 h-14 rounded-xl bg-[#F4F8F5] border border-[#DCE5DF] flex items-center justify-center text-[#11261E] shrink-0">
                    <QrCode className="w-9 h-9" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-[#6B8075]">Maydon</div>
                    <div className="font-bold font-mono-num text-sm">12.40 ga</div>
                  </div>
                  <div>
                    <div className="text-[#6B8075]">Suv tejami</div>
                    <div className="font-bold font-mono-num text-sm text-[#136F4E]">+35%</div>
                  </div>
                  <div>
                    <div className="text-[#6B8075]">Sho‘rlanish (EC)</div>
                    <div className="font-bold font-mono-num text-sm">3.2 dS/m</div>
                  </div>
                  <div>
                    <div className="text-[#6B8075]">Sug‘orish turi</div>
                    <div className="font-bold text-sm">Tomchilatib</div>
                  </div>
                </div>
                <div className="text-[11px] text-[#6B8075] pt-2 border-t border-[#E2EAE5]">
                  QR kod skaner qilinganda asosiy suv va subsidiya raqamlari darhol ko‘rinadi.
                </div>
              </div>
            </div>
          </div>
        );

      case 'iot_ndvi':
        return (
          <div className="w-full h-full flex flex-col justify-between p-6 sm:p-10 bg-white text-[#11261E]">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#136F4E]">
                10 · Qurilma ko‘prigi va ijtimoiy motivatsiya
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                ESP32 / IoT datchik ulanishi va tuman suv reytingi
              </h2>
            </div>

            <div className="grid md:grid-cols-2 gap-5 my-3 flex-1 min-h-0">
              {/* IoT ESP32 Card */}
              <div className="rounded-2xl bg-[#F4F8F5] border border-[#C8E3D4] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#136F4E] text-white flex items-center justify-center shrink-0">
                      <Cpu className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold">ESP32 / IoT jonli ko‘prigi</h3>
                      <div className="text-xs text-[#5E7268]">Ixtiyoriy $5 lik datchik uchun tayyor API</div>
                    </div>
                  </div>
                  <p className="text-xs text-[#31483E] leading-relaxed">
                    TOMCHIAQL qurilmasiz ham to‘liq ishlaydi, ammo ESP32 + tuproq namlik datchigi
                    ulansa, namlik, harorat, EC va pH signallari real vaqtda keladi va 1 bosishda
                    dala tarixiga saqlanadi.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                  <div className="p-2.5 rounded-xl bg-white border border-[#DCE5DF] text-center">
                    <div className="text-[#6B8075]">VCC</div>
                    <strong>3.3V</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-[#DCE5DF] text-center">
                    <div className="text-[#6B8075]">GND</div>
                    <strong>GND</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-[#DCE5DF] text-center">
                    <div className="text-[#6B8075]">Signal</div>
                    <strong>GPIO 34</strong>
                  </div>
                </div>

                <div className="text-[11px] font-mono text-[#136F4E] bg-white border border-[#DCE5DF] rounded-xl px-3 py-2">
                  POST /api/iot/ingest → Jonli sinov tugmasi tayyor
                </div>
              </div>

              {/* Leaderboard & Badges Card */}
              <div className="rounded-2xl bg-[#FAFBF9] border border-[#DCE5DF] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                      <Trophy className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold">Suv tejash reytingi va nishonlar</h3>
                      <div className="text-xs text-[#5E7268]">Fermerlarni tejamkorlikka undash</div>
                    </div>
                  </div>
                  <p className="text-xs text-[#31483E] leading-relaxed">
                    «Suv samaradorligi» bo‘limida hududiy solishtirma reyting va foydalanuvchi
                    faolligi asosida avtomatik ochiladigan raqamli nishonlar mavjud.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    { title: 'Oltin tomchi', desc: 'Suv hisobi saqlangan' },
                    { title: 'Xaritachi', desc: 'Dala chizilgan' },
                    { title: 'Sho‘r kurashchisi', desc: 'EC tahlili kiritilgan' },
                    { title: 'Tejamkor xo‘jalik', desc: '≥10% suv tejami' },
                  ].map((b) => (
                    <div
                      key={b.title}
                      className="p-2.5 rounded-xl bg-white border border-[#DCE5DF] flex items-center gap-2"
                    >
                      <Award className="w-4 h-4 text-[#136F4E] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-bold text-[11px] truncate">{b.title}</div>
                        <div className="text-[10px] text-[#5E7268] truncate">{b.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-xs text-[#5E7268] border-t border-[#E2EAE5] pt-2.5">
              «Jonli demo» tugmasi orqali ESP32 sinov signalini hozirning o‘zida yuborib ko‘rsatish mumkin.
            </div>
          </div>
        );

      case 'ux_upgrade':
        return (
          <div className="w-full h-full flex flex-col justify-between p-6 sm:p-10 bg-[#072B1F] text-white">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">
                11 · Yangi avlod interfeysi va qulaylik
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Har bir fermer va hakam uchun sodda, tez va 3 tilda
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5 my-3">
              {[
                {
                  icon: Smartphone,
                  title: 'Fermer (8) / To‘liq (26)',
                  desc: 'Yangi fermerlar uchun 8 tugmali sodda menyu, agronomlar uchun barcha 26 ta bo‘lim.',
                },
                {
                  icon: Globe,
                  title: 'O‘z / Ўз / Ру — 3 til',
                  desc: 'O‘zbek lotin, Ўзбек кирилл va Русский tillari o‘rtasida 1 bosishda almashish.',
                },
                {
                  icon: Moon,
                  title: 'Tungi rejim va katta shrift',
                  desc: 'Tong va kechqurun ko‘zga qulay qorong‘i mavzu hamda katta harfli o‘qish rejimi.',
                },
                {
                  icon: Search,
                  title: 'Ctrl+K tezkor qidiruv',
                  desc: 'Istalgan bo‘lim, dala, xo‘jalik yoki sozlamani bir soniyada topib ochish.',
                },
                {
                  icon: Bell,
                  title: 'Bildirishnomalar va «Bugun»',
                  desc: 'Ob-havo xavfi, navbat kuni, past namlik va sho‘rlanish haqida markaziy ogohlantirish.',
                },
                {
                  icon: Sparkles,
                  title: 'Hakamlar turi (2 daq)',
                  desc: '5 qadamda NDVI xarita, hisob, AI tashxis, simulyator va QR pasportni ko‘rsatish.',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="p-4 rounded-2xl bg-white/[0.08] border border-white/15 space-y-2"
                  >
                    <span className="w-9 h-9 rounded-xl bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <h3 className="text-sm font-bold text-white">{card.title}</h3>
                    <p className="text-xs text-emerald-100/80 leading-relaxed">{card.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200/85 border-t border-white/10 pt-2.5">
              <span className="inline-flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5" /> Mobil pastki menyu · 3G uchun tez yuklash
              </span>
              <span>Barcha yangiliklar «Yordam» qo‘llanmasiga kiritilgan</span>
            </div>
          </div>
        );

      case 'tech':
        return (
          <div className="w-full h-full flex flex-col justify-between p-8 sm:p-12 bg-white text-[#11261E]">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-700">
                12 · Texnologik arxitektura
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                Zamonaviy, ishonchli va tez kengayuvchi tizim
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 my-6">
              {[
                {
                  layer: 'Interfeys (Frontend)',
                  items: ['React + TypeScript + Tailwind', '3G uchun Lazy Code-Splitting', 'PWA Oflayn · Dark Mode · 3 til'],
                  accent: 'border-t-emerald-600',
                },
                {
                  layer: 'Xarita va ob-havo',
                  items: ['Google Maps Platform', 'NDVI salomatlik qatlami', 'Open-Meteo (ET₀)'],
                  accent: 'border-t-sky-600',
                },
                {
                  layer: 'AI va IoT ko‘prik',
                  items: ['Gemini AI API', 'Ovozli kundalik & foto tashxis', 'ESP32 HTTP API (/api/iot/ingest)'],
                  accent: 'border-t-indigo-600',
                },
                {
                  layer: 'Server va ma’lumot',
                  items: ['Node.js + Express', 'Supabase Cloud (DB + Auth)', 'WebSocket real vaqt chat'],
                  accent: 'border-t-amber-600',
                },
              ].map((col) => (
                <div
                  key={col.layer}
                  className={`p-5 rounded-2xl bg-[#F8FAF9] border border-[#DCE5DF] border-t-4 ${col.accent} space-y-3`}
                >
                  <div className="text-sm font-extrabold text-[#11261E]">{col.layer}</div>
                  <ul className="space-y-2 text-xs sm:text-sm text-[#496157]">
                    {col.items.map((it) => (
                      <li key={it} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#136F4E] shrink-0" />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#F4F8F5] border border-[#DCE5DF] text-xs sm:text-sm">
              <span className="font-semibold text-[#11261E]">
                Xavfsizlik: maxfiy API kalitlar faqat serverda saqlanadi, foydalanuvchi ma’lumotlari
                shaxsiy himoyalangan.
              </span>
              <span className="font-mono text-[#136F4E] font-bold">v3.0.0 · HTTPS</span>
            </div>
          </div>
        );

      case 'team':
        return (
          <div className="w-full h-full flex flex-col justify-between bg-[#FAFBF9] text-[#11261E] overflow-hidden">
            <div className="relative h-24 sm:h-28 overflow-hidden shrink-0">
              <img
                src="/src/assets/images/autumn_harvest_banner_1798099200354.jpg"
                alt="O‘zbekiston mo‘l hosili"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0A3425]/90 via-[#0A3425]/65 to-[#0A3425]/40 flex items-center px-6 sm:px-10">
                <div className="text-white">
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                    13 · Jamoa va kelajak reja
                  </div>
                  <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight">
                    Loyiha jamoasi va rivojlanish bosqichlari
                  </h2>
                </div>
              </div>
            </div>

            <div className="flex-1 p-6 sm:px-10 sm:py-6 flex flex-col justify-between gap-4">
              <div className="grid sm:grid-cols-3 gap-4">
                {[
                  {
                    name: 'Shukur',
                    role: 'Jamoa rahbari & asoschi',
                    desc: 'G‘oya muallifi, tizim arxitekturasi, dasturlash va jonli demo.',
                    initial: 'SH',
                    bg: 'bg-[#136F4E] text-white',
                  },
                  {
                    name: 'Jahongir',
                    role: 'Taqdimotchi / Spiker',
                    desc: 'Loyiha g‘oyasi va afzalliklarini hakamlarga yetkazib berish.',
                    initial: 'JA',
                    bg: 'bg-[#135E7A] text-white',
                  },
                  {
                    name: 'Sunnat',
                    role: '1-bosqich g‘olibi',
                    desc: '1-bosqichda 1-o‘rinni olgan tajribali jamoadosh va strateg.',
                    initial: 'SU',
                    bg: 'bg-amber-600 text-white',
                  },
                ].map((m) => (
                  <div
                    key={m.name}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE5DF] space-y-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-10 h-10 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 ${m.bg}`}
                      >
                        {m.initial}
                      </span>
                      <div>
                        <div className="text-base font-extrabold">{m.name}</div>
                        <div className="text-xs font-semibold text-[#136F4E]">{m.role}</div>
                      </div>
                    </div>
                    <p className="text-xs text-[#496157] leading-relaxed">{m.desc}</p>
                  </div>
                ))}
              </div>

              <div className="grid sm:grid-cols-3 gap-4 pt-3 border-t border-[#E2EAE5]">
                {[
                  {
                    stage: '2027 Yanvar',
                    title: 'Hududiy bosqich',
                    desc: 'TOMCHIAQL v3 jonli himoyasi va takomillashtirish.',
                  },
                  {
                    stage: '2027 Bahor',
                    title: 'Fermerlarda pilot sinov',
                    desc: 'Haqiqiy xo‘jaliklarda suv tejamini amalda o‘lchash.',
                  },
                  {
                    stage: '2027–2028',
                    title: 'Kengaytirish',
                    desc: 'Klasterlar, suv idoralari va mobil ekotizim integratsiyasi.',
                  },
                ].map((r) => (
                  <div key={r.stage} className="space-y-0.5">
                    <div className="font-mono text-xs font-bold text-[#136F4E]">{r.stage}</div>
                    <div className="text-sm font-bold">{r.title}</div>
                    <p className="text-xs text-[#5E7268]">{r.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'closing':
        return (
          <div className="relative w-full h-full flex flex-col items-center justify-center text-center p-8 sm:p-12 text-white overflow-hidden">
            <img
              src="/src/assets/images/winter_newyear_hero_1798099199616.jpg"
              alt="TOMCHIAQL yakun"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-[#072B1F]/84" />

            <div className="relative z-10 max-w-2xl space-y-6">
              <img
                src="/assets/aistudio/image_f4228bac.png"
                alt="TOMCHIAQL"
                className="w-16 h-16 rounded-2xl object-cover mx-auto ring-2 ring-white/30"
              />
              <div className="space-y-2">
                <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                  E’tiboringiz uchun rahmat!
                </h2>
                <p className="text-base sm:text-xl text-emerald-200 font-medium">
                  Har bir tomchi suv — kelajak hosili.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <a
                  href="tel:+998993884229"
                  className="px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-sm font-semibold inline-flex items-center gap-2 tabular-nums hover:bg-white/20"
                >
                  <Phone className="w-4 h-4 text-emerald-300" />
                  <span>+998 99 388 42 29</span>
                </a>
                <a
                  href="https://t.me/krasavchik_2012"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-sm font-semibold inline-flex items-center gap-2 hover:bg-white/20"
                >
                  <Send className="w-4 h-4 text-emerald-300" />
                  <span>@krasavchik_2012</span>
                </a>
              </div>

              <div className="font-mono text-sm text-emerald-300">
                https://tomchiaql.onrender.com
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Controls (hidden during print) */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--season-ink)]">
            Taqdimot — «Ixtirochilikka qadam»
          </h1>
          <p className="text-sm text-[#5E7268]">
            2027-yil 25–26-yanvar · Hududiy (viloyat) bosqich uchun {SLIDES.length} slaydli
            interaktiv taqdimot va Jahongir uchun tayyor nutq matni
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              showNotes
                ? 'bg-[var(--season-accent-soft)] border-[var(--season-border-strong)] text-[var(--season-accent)]'
                : 'bg-white border-[#DCE5DF] text-[#3C5349]'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>Spiker nutqi (S)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowQa(true)}
            className="px-3 py-2 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F4F8F5] text-xs font-semibold text-[#11261E] flex items-center gap-1.5 whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#136F4E]" />
            <span>Hakamlar Q&amp;A (Q)</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="px-3 py-2 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F4F8F5] text-xs font-semibold text-[#11261E] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-[#136F4E]" />
            <span>PDF / Chop etish</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-3 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span>To‘liq ekran (F)</span>
          </button>
        </div>
      </div>

      {/* Interactive Stage (also works in Fullscreen) */}
      <div
        ref={stageRef}
        className={`no-print flex flex-col gap-3 ${
          isFullscreen ? 'bg-[#081A13] p-4 sm:p-6 justify-center h-screen' : ''
        }`}
      >
        <div
          className={`relative w-full aspect-[16/9] rounded-2xl overflow-hidden border border-[#D4E0D9] shadow-sm bg-white ${
            isFullscreen ? 'max-w-[1400px] mx-auto border-white/15 shadow-2xl' : ''
          }`}
        >
          {renderSlideContent(current.id)}

          {/* Left/Right overlay buttons */}
          <button
            type="button"
            onClick={goPrev}
            disabled={index === 0}
            aria-label="Oldingi slayd"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 text-white flex items-center justify-center backdrop-blur-xs disabled:opacity-20 transition-opacity"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={index === SLIDES.length - 1}
            aria-label="Keyingi slayd"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 text-white flex items-center justify-center backdrop-blur-xs disabled:opacity-20 transition-opacity"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom Progress & Controls Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
            isFullscreen
              ? 'max-w-[1400px] w-full mx-auto bg-white/10 border-white/15 text-white'
              : 'bg-white border-[#E2EAE5] text-[#11261E]'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold tabular-nums">
            <span className="font-mono">
              {String(index + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}
            </span>
            <span className="opacity-40">·</span>
            <span>{current.label}</span>
            <span className="opacity-40">·</span>
            <span className={isFullscreen ? 'text-emerald-300' : 'text-[#5E7268]'}>
              {current.duration}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {current.demoView && (
              <button
                type="button"
                onClick={() => {
                  if (document.fullscreenElement) {
                    document.exitFullscreen().catch(() => {});
                  }
                  onNavigate(current.demoView!);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>{current.demoLabel || 'Jonli demo'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={goPrev}
              disabled={index === 0}
              className="p-1.5 rounded-lg border border-current/20 disabled:opacity-30"
              aria-label="Oldingi"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              disabled={index === SLIDES.length - 1}
              className="p-1.5 rounded-lg border border-current/20 disabled:opacity-30"
              aria-label="Keyingi"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Slide Thumbnail Strip */}
      <div className="no-print flex gap-2 overflow-x-auto pb-1">
        {SLIDES.map((s, idx) => {
          const active = idx === index;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(idx)}
              className={`px-3 py-2 rounded-xl border text-left shrink-0 transition-colors ${
                active
                  ? 'bg-[#136F4E] border-[#136F4E] text-white'
                  : 'bg-white border-[#DCE5DF] text-[#31483E] hover:bg-[#F4F8F5]'
              }`}
            >
              <div className="font-mono text-[10px] opacity-80 tabular-nums">
                {String(idx + 1).padStart(2, '0')}
              </div>
              <div className="text-xs font-semibold whitespace-nowrap">{s.label}</div>
            </button>
          );
        })}
      </div>

      {/* Speaker Notes Drawer (for Jahongir) */}
      {showNotes && (
        <div className="no-print rounded-2xl border border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--season-accent)]">
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              Spiker: {current.speaker} · Tavsiya etilgan vaqt: {current.duration}
            </span>
            <span className="font-mono opacity-80">← → / Space · F · S · Q</span>
          </div>
          <p className="text-sm sm:text-[15px] text-[#11261E] leading-relaxed font-medium">
            “{current.note}”
          </p>
          <p className="text-xs text-[#496157] pt-1 border-t border-[var(--season-border)]">
            <strong>Sahna maslahati:</strong> {current.stageTip}
          </p>
        </div>
      )}

      {/* Judge Q&A Modal */}
      {showQa && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowQa(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] bg-white border border-[#DCE5DF] rounded-2xl shadow-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E2EAE5] flex items-center justify-between bg-[#F4F8F5]">
              <div>
                <h3 className="text-base font-bold text-[#11261E]">
                  Hakamlar berishi mumkin bo‘lgan savollar va javoblar
                </h3>
                <p className="text-xs text-[#5E7268]">
                  Shukur, Jahongir va Sunnat uchun tayyor shpargalka
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQa(false)}
                className="p-2 rounded-xl text-[#496157] hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {QA_ITEMS.map((item, idx) => (
                <div
                  key={item.q}
                  className="p-4 rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] space-y-1.5"
                >
                  <div className="text-sm font-bold text-[#11261E]">
                    {idx + 1}. {item.q}
                  </div>
                  <p className="text-xs sm:text-sm text-[#3C5349] leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Print-only ALL 12 Slides (1 slide per landscape PDF page) */}
      <div className="hidden print:block presentation-print-deck">
        {SLIDES.map((s) => (
          <div key={s.id} className="presentation-print-slide">
            {renderSlideContent(s.id)}
          </div>
        ))}
      </div>
    </div>
  );
};
