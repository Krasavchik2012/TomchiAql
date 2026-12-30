import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BadgePercent,
  BarChart2,
  BookOpen,
  Bot,
  Calculator,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudSun,
  Compass,
  Download,
  Droplets,
  FileSpreadsheet,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  Home,
  LayoutGrid,
  Map as MapIcon,
  MessageSquare,
  Mic,
  Phone,
  Presentation,
  RefreshCw,
  ScanSearch,
  Search,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sprout,
  X,
} from 'lucide-react';
import { ViewId } from '../types';
import { useSeason } from './SeasonalProvider';

type GuideGroupId = 'all' | 'farm' | 'water' | 'ai' | 'system';
type GuideTab = 'start' | 'features' | 'faq';

interface FeatureGuideItem {
  id:
    | ViewId
    | 'pwa'
    | 'seasons'
    | 'modes'
    | 'uiControls'
    | 'iotBridge'
    | 'ndviOverlay'
    | 'waterLeaderboard';
  navView?: ViewId;
  group: Exclude<GuideGroupId, 'all'>;
  groupLabel: string;
  title: string;
  shortDesc: string;
  purpose: string;
  steps: string[];
  tip: string;
  icon: React.ComponentType<{ className?: string }>;
  iconTile: string;
  keywords: string;
}

const GUIDE_GROUPS: { id: GuideGroupId; label: string }[] = [
  { id: 'all', label: 'Barchasi' },
  { id: 'farm', label: 'Xo‘jalik va dala' },
  { id: 'water', label: 'Suv, iqlim va agro' },
  { id: 'ai', label: 'AI va media' },
  { id: 'system', label: 'Bilim va tizim' },
];

const QUICK_START_STEPS = [
  {
    step: '01',
    title: 'Rejimni tanlang va kiring',
    desc: 'Sinab ko‘rish uchun «Hakamlar uchun namoyish rejimi»ni, ma’lumotlarni faqat telefoningizda saqlash uchun «Ro‘yxatdan o‘tmasdan boshlash»ni yoki bulutga saqlash uchun Email orqali kirishni tanlang.',
  },
  {
    step: '02',
    title: 'Xo‘jalik va joylashuvni kiriting',
    desc: '«Xo‘jaliklar» bo‘limida fermer xo‘jaligingiz nomini, viloyat/tumanini va koordinatalarini qo‘shing. Ob-havo hamda xarita avtomatik shu joyga moslanadi.',
  },
  {
    step: '03',
    title: 'Dalalarni xaritada chizing',
    desc: '«Yer xaritasi»da dalangiz chegaralarini chizsangiz, maydon gektarda avtomatik hisoblanadi va to‘g‘ridan-to‘g‘ri «Dalalar va ekinlar» ro‘yxatiga saqlanadi.',
  },
  {
    step: '04',
    title: 'Suv rejasi va taqvimni tuzing',
    desc: '«Aqlli suv hisoblagich»da ekin turi va tuproqqa qarab kunlik suv normasini oling, «Ekin taqvimi»da mavsumiy agro-ishlarni belgilab boring.',
  },
  {
    step: '05',
    title: 'AI yordamchi va pasportdan foydalaning',
    desc: 'Savolingiz bo‘lsa «Ovozli AI agronom»ga murojaat qiling, barg rasmini tahlil qiling va yakunda QR kodli «Dala suv pasporti»ni PDF qilib chop eting.',
  },
];

const PLATFORM_PILLARS = [
  {
    title: 'Suvni tejash',
    desc: 'Ob-havo (ET₀) va ekin bosqichiga qarab aniq sug‘orish me’yorini hisoblaydi.',
  },
  {
    title: 'Qurilmasiz ishlaydi',
    desc: 'Qimmat datchiklarsiz ham qo‘lda kuzatuv, xarita va telefon kamerasi bilan to‘liq foydalanish mumkin.',
  },
  {
    title: 'Oflayn va qulay',
    desc: 'Ilovani telefonga o‘rnatib, dalada internet bo‘lmaganda ham yozuvlarni saqlab borishingiz mumkin.',
  },
];

const FEATURE_GUIDES: FeatureGuideItem[] = [
  {
    id: 'dashboard',
    navView: 'dashboard',
    group: 'farm',
    groupLabel: 'Xo‘jalik va dala',
    title: 'Boshqaruv paneli',
    shortDesc: 'Xo‘jalikdagi barcha muhim ko‘rsatkichlar bir ekranda',
    purpose:
      'Saytga kirganda dalalar soni, umumiy maydon, bugungi suv sarfi, o‘rtacha namlik, ob-havo va shoshilinch ogohlantirishlarni bir qarashda ko‘rish uchun xizmat qiladi.',
    steps: [
      'Yuqori paneldan kerakli xo‘jalikni tanlang.',
      'Karta ko‘rinishidagi asosiy ko‘rsatkichlar va bugungi ob-havoni ko‘ring.',
      '«Ogohlantirishlar» qismidagi xavflarni bosib, kerakli bo‘limga tez o‘ting.',
    ],
    tip: 'Agar biror dalada namlik past bo‘lsa yoki ariq navbati yaqinlashsa, tizim shu yerning o‘zida eslatma chiqaradi.',
    icon: LayoutGrid,
    iconTile: 'bg-emerald-100 text-emerald-700',
    keywords: 'bosh sahifa panel kpi umumiy holat ogohlantirish',
  },
  {
    id: 'farms',
    navView: 'farms',
    group: 'farm',
    groupLabel: 'Xo‘jalik va dala',
    title: 'Xo‘jaliklar',
    shortDesc: 'Bir nechta fermer xo‘jaligini yaratish va boshqarish',
    purpose:
      'Agar sizda bir nechta hududda yer yoki alohida bog‘/ekin maydoni bo‘lsa, har birini alohida xo‘jalik sifatida saqlashingiz mumkin.',
    steps: [
      '«Yangi xo‘jalik qo‘shish» tugmasini bosing.',
      'Nomi, joylashuvi va hududni tanlang — koordinatalar avtomatik to‘ldiriladi.',
      'Saqlagach, yuqori menyudan istalgan xo‘jalikka osongina o‘tib turing.',
    ],
    tip: 'To‘g‘ri hudud tanlash juda muhim: ob-havo, qorasovuq ogohlantirishi va xarita markazi shu koordinatadan olinadi.',
    icon: Home,
    iconTile: 'bg-amber-100 text-amber-700',
    keywords: 'fermer xojalik hudud koordinata manzil',
  },
  {
    id: 'fields',
    navView: 'fields',
    group: 'farm',
    groupLabel: 'Xo‘jalik va dala',
    title: 'Dalalar va ekinlar',
    shortDesc: 'Har bir dala maydoni, ekin turi va tuproq ma’lumotlari',
    purpose:
      'Xo‘jaligingizdagi har bir kontur (paxta, bug‘doy, bog‘, sabzavot va boshqalar) bo‘yicha pasport ma’lumotlarini yuritish uchun mo‘ljallangan.',
    steps: [
      'Dala nomi, gektar maydoni, ekin turi va tuproq turini kiriting.',
      'Xohlasangiz sug‘orish usuli (tomchilatib, ariq, yomg‘irlatib)ni belgilang.',
      'Kerak bo‘lsa dalani tahrirlang yoki xaritadan o‘lchangan maydonni bir tugma bilan o‘tkazing.',
    ],
    tip: 'Sug‘orish hisoblagich, sho‘r yuvish va suv pasporti aynan shu yerga kiritilgan dalalarga asoslanib ishlaydi.',
    icon: Sprout,
    iconTile: 'bg-lime-100 text-lime-700',
    keywords: 'dala ekin kontur gektar paxta bugdoy bog tuproq',
  },
  {
    id: 'map',
    navView: 'map',
    group: 'farm',
    groupLabel: 'Xo‘jalik va dala',
    title: 'Yer xaritasi (Google Maps)',
    shortDesc: 'Google Maps sun’iy yo‘ldosh xaritasida dala chegarasini chizish va o‘lchash',
    purpose:
      'Qog‘oz yoki ruletkasiz dalangizning aniq maydonini (gektar va sotixda) Google Maps sun’iy yo‘ldosh tasviridan o‘lchash va vizual ko‘rish imkonini beradi.',
    steps: [
      'Xaritada dalangizni qidiring va kerakli qatlamni (Gibrid, Sof sun’iy yo‘ldosh, Oddiy Google Maps yoki Relyef) tanlang.',
      'Dala burchaklarini ketma-ket bosib, chegara chizig‘ini yoping; chizib bo‘lgach burchaklarni sudrab tuzating.',
      'Avtomatik hisoblangan maydonni ko‘rib, «Dalalar bo‘limiga o‘tkazish» yoki tezkor saqlashni bosing.',
    ],
    tip: 'Xaritada avval saqlangan dalalaringiz ham rangli kontur sifatida namlik holati bilan birga ko‘rinadi.',
    icon: MapIcon,
    iconTile: 'bg-sky-100 text-sky-700',
    keywords: 'xarita google maps suniy yoldosh gps polygon olchash chegara maydon',
  },
  {
    id: 'sensors',
    navView: 'sensors',
    group: 'farm',
    groupLabel: 'Xo‘jalik va dala',
    title: 'Dala kuzatuvlari',
    shortDesc: 'Tuproq namligi, harorat va dala holatini qayd etib borish',
    purpose:
      'Qimmat IoT datchiklarisiz ham (yoki qo‘l o‘lchagich bilan) daladagi tuproq namligi va harorat o‘zgarishini jurnalga kiritib borish uchun.',
    steps: [
      'Dalani tanlang va kuzatilgan namlik (%) hamda haroratni (°C) kiriting.',
      'Ixtiyoriy izoh yozing (masalan, «sug‘orishdan 1 kun keyin»).',
      'Tarix jadvalida dalaning namlik o‘zgarishini kuzatib boring.',
    ],
    tip: 'Namlik 25% dan pastga tushsa yoki 85% dan oshsa, boshqaruv panelida darhol ogohlantirish chiqadi.',
    icon: Activity,
    iconTile: 'bg-teal-100 text-teal-700',
    keywords: 'namlik harorat kuzatuv datchik sensor tuproq jurnal',
  },
  {
    id: 'irrigation',
    navView: 'irrigation',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Sug‘orish boshqaruvi',
    shortDesc: 'Sug‘orish jadvali, rejalarni bajarish va suv sarfi jurnali',
    purpose:
      'Qaysi dalani qachon va qancha suv bilan sug‘orish kerakligini rejalashtirish hamda haqiqatda sarflangan suvni qayd etish uchun.',
    steps: [
      '«Reja qo‘shish» orqali dala, sana va suv hajmini (litr/m³) belgilang.',
      'Sug‘orish bajarilgach «Bajarildi» tugmasini bosing — sarf avtomatik jurnalga yoziladi.',
      'Qo‘shimcha suv quyilganda pastki formadan qo‘lda ham qayd kiritishingiz mumkin.',
    ],
    tip: 'Bu yerdagi barcha yozuvlar «Hisobotlar» va «Dala suv pasporti»da avtomatik jamlanadi.',
    icon: Droplets,
    iconTile: 'bg-cyan-100 text-cyan-700',
    keywords: 'sugorish jadval reja suv sarfi jurnal litr kub',
  },
  {
    id: 'planner',
    navView: 'planner',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Aqlli suv hisoblagich',
    shortDesc: 'Ekin va ob-havoga qarab aniq suv normasini hisoblash',
    purpose:
      'Ortiqcha suv isrof qilmaslik yoki ekinni chanqatmaslik uchun ET₀ bug‘lanish, ekin fazasi va sug‘orish usuliga asoslangan hisob-kitob qiladi.',
    steps: [
      'Dalani tanlang (maydon va ekin avtomatik tortiladi) va o‘sish bosqichini belgilang.',
      'Ob-havo avtomatik olinadi — «Hisoblash» tugmasini bosing.',
      'Chiqqan aniq suv miqdori va tejalgan hajmni ko‘rib, bir tugma bilan sug‘orish rejasiga qo‘shing.',
    ],
    tip: 'Har bir hisoblash «Suv samaradorligi» bo‘limiga saqlanadi va qancha suv tejaganingizni ko‘rsatadi.',
    icon: Calculator,
    iconTile: 'bg-blue-100 text-blue-700',
    keywords: 'hisoblagich norma et0 tomchilatib suv ehtiyoji tejam',
  },
  {
    id: 'calendar',
    navView: 'calendar',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Ekin taqvimi',
    shortDesc: 'Mavsumiy agro-ishlar, ekish, o‘g‘itlash va parvarish rejasi',
    purpose:
      'Har bir ekin uchun qachon yer tayyorlash, ekish, o‘g‘it berish, chekanka yoki hosil yig‘ish kerakligini unutmaslikka yordam beradi.',
    steps: [
      'Dalani tanlang va tayyor ekin taqvimini bir tugma bilan yuklang (yoki o‘zingiz vazifa qo‘shing).',
      'Bajarilgan ishlarga belgi (✓) qo‘yib boring.',
      'Muddati yaqinlashgan va bajarilmagan ishlarni nazorat qiling.',
    ],
    tip: 'Yangi mavsum oldidan (qish/bahorda) barcha dalalarga taqvim yaratib qo‘yish ishlarni tartibga soladi.',
    icon: CalendarDays,
    iconTile: 'bg-emerald-100 text-emerald-700',
    keywords: 'taqvim kalendar vazifa ekish agro tadbir muddat',
  },
  {
    id: 'deficit',
    navView: 'deficit',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Navbat va defitsit',
    shortDesc: 'Suv tanqisligida ariq navbati va ustuvor dalalarni taqsimlash',
    purpose:
      'Ariq yoki kanaldan suv limit bilan kelganda, qaysi dalani birinchi navbatda sug‘orish foydaliroq ekanini adolatli hisoblab beradi.',
    steps: [
      'Kanal/ariq nomi, keyingi navbat sanasi va suv limiti (%)ni kiriting.',
      'Tizim namligi past va muhim ekinlarga yuqori ustuvorlik berib taqsimot tuzadi.',
      'Tasdiqlangandan so‘ng bir tugma bilan barchasini sug‘orish rejasiga qo‘shishingiz mumkin.',
    ],
    tip: 'Suv navbati 2 kundan kam qolsa, boshqaruv panelida eslatma paydo bo‘ladi.',
    icon: Clock,
    iconTile: 'bg-orange-100 text-orange-700',
    keywords: 'navbat defitsit tanqislik ariq kanal limit ustuvorlik',
  },
  {
    id: 'agronomy',
    navView: 'agronomy',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Sho‘r yuvish va NPK',
    shortDesc: 'EC sho‘rlanish darajasi, yuvish suvi va o‘g‘it me’yorlari',
    purpose:
      'Sho‘rlangan yerlar uchun qancha m³/ga sho‘r yuvish suvi kerakligini va ekin uchun Karbamid, Ammofos, Kaliy (NPK) miqdorini hisoblaydi.',
    steps: [
      '«Sho‘r yuvish» bo‘limida dala EC ko‘rsatkichi va tuproq turini kiriting.',
      'Chiqqan me’yorni bir tugma bilan qishki/kuzgi yuvish rejasiga qo‘shing.',
      '«NPK o‘g‘it» bo‘limida maqsadli hosilni kiritib, kerakli mineral o‘g‘it hajmini oling.',
    ],
    tip: 'Dekabr–fevral oylari sho‘r yuvish va drenajni tozalash uchun eng samarali mavsumdir.',
    icon: FlaskConical,
    iconTile: 'bg-emerald-100 text-teal-800',
    keywords: 'shor yuvish ec shorlanish npk ogit karbamid ammofos kaliy',
  },
  {
    id: 'economics',
    navView: 'economics',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Iqtisodiyot va subsidiya',
    shortDesc: 'Tomchilatib ROI, davlat subsidiyasi va nasos energiya xarajati',
    purpose:
      'Tomchilatib sug‘orish o‘rnatish qancha vaqtda o‘zini oqlashini, davlat subsidiyasi miqdorini va nasos elektr/yoqilg‘i xarajatlarini hisoblaydi.',
    steps: [
      'Reja bo‘limida dala maydoni, tizim narxi va kutilayotgan hosilni kiriting — ROI va sof foyda chiqadi.',
      '«Nasos xarajati» bo‘limida ishlatilgan soat, kVt yoki litr yoqilg‘i hamda summani yozib boring.',
      'Har gektarga tushadigan real energiya xarajatini kuzating.',
    ],
    tip: 'Barcha nasos xarajatlari yakuniy «Dala suv pasporti»da alohida ko‘rsatiladi.',
    icon: BadgePercent,
    iconTile: 'bg-yellow-100 text-amber-800',
    keywords: 'iqtisodiyot subsidiya foyda roi nasos elektr xarajat pul som',
  },
  {
    id: 'impact',
    navView: 'impact',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Suv samaradorligi',
    shortDesc: 'Tejalgan suv hajmi va tarixiy hisob-kitoblar statistikasi',
    purpose:
      'Aqlli sug‘orish natijasida an’anaviy usulga nisbatan qancha suv (m³ va %) tejaganingizni jamlab ko‘rsatadi.',
    steps: [
      '«Aqlli suv hisoblagich»da bir nechta hisob-kitob bajaring.',
      'Shu bo‘limda umumiy tejalgan suv, samaradorlik foizi va dalalar kesimini ko‘ring.',
      'Kerak bo‘lsa eski yoki xato hisoblarni o‘chirib tashlang.',
    ],
    tip: 'Ushbu statistika bank krediti, subsidiya yoki eksport hujjatlarida foydali dalil bo‘la oladi.',
    icon: BarChart2,
    iconTile: 'bg-green-100 text-green-700',
    keywords: 'samaradorlik tejam statistika diagramma kub metr',
  },
  {
    id: 'weather',
    navView: 'weather',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Ob-havo va xavflar',
    shortDesc: 'Kunlik prognoz, shamol, yomg‘ir, ET₀ va qorasovuq tahlili',
    purpose:
      'Xo‘jaligingiz koordinatasi bo‘yicha aniq ob-havo prognozini oladi va qorasovuq, jazirama, kuchli shamol yoki yomg‘ir xavflarini oldindan bildiradi.',
    steps: [
      'Xo‘jalik koordinatalari to‘g‘ri kiritilganiga ishonch hosil qiling.',
      'Bugungi va kelgusi kunlardagi harorat, yog‘ingarchilik va ET₀ qiymatlarini ko‘ring.',
      'Xavf ogohlantirishlari ostidagi amaliy tavsiyalarga amal qiling.',
    ],
    tip: 'Yomg‘ir kutilayotgan kunda sug‘orishni kechiktirish suvni va nasos elektrini tejaydi.',
    icon: CloudSun,
    iconTile: 'bg-sky-100 text-amber-700',
    keywords: 'ob havo prognoz yomgir qorasovuq issiq shamol et0',
  },
  {
    id: 'assistant',
    navView: 'assistant',
    group: 'ai',
    groupLabel: 'AI va media',
    title: 'Ovozli AI agronom',
    shortDesc: 'O‘zbek tilida yozma va ovozli savol-javob qiladigan aqlli maslahatchi',
    purpose:
      'Dalalaringiz, ob-havo, sho‘rlanish va suv navbati ma’lumotlarini hisobga olgan holda shaxsiy agronomik tavsiyalar beradi.',
    steps: [
      'Savolingizni yozing yoki mikrofon tugmasini bosib o‘zbek tilida gapiring.',
      'AI xo‘jaligingiz holatini tahlil qilib aniq va tushunarli javob beradi.',
      'Javobni o‘qing yoki ovozli eshitish tugmasi orqali tinglang.',
    ],
    tip: 'Qancha aniq savol bersangiz (masalan, «2-dala paxtasini qachon va qancha sug‘oray?»), tavsiya shuncha foydali chiqadi.',
    icon: Bot,
    iconTile: 'bg-teal-100 text-emerald-700',
    keywords: 'ai agronom ovozli mikrofon savol javob maslahatchi gemini',
  },
  {
    id: 'chat',
    navView: 'chat',
    group: 'ai',
    groupLabel: 'AI va media',
    title: 'Shaxsiy va guruh chati',
    shortDesc: 'Boshqa fermerlar bilan shaxsiy yozishma va guruh kanallari',
    purpose:
      'Hamkasblar, qo‘shni fermerlar yoki brigada a’zolari bilan suv navbati, tajriba va e’lonlarni tezkor almashish uchun.',
    steps: [
      'Shaxsiy yozishma uchun foydalanuvchini tanlang yoki «Guruhlar» bo‘limida yangi guruh oching.',
      'Xabar yozing va jo‘nating — yangilanishlar real vaqt rejimida keladi.',
      'Muhim kanal yoki ariq navbati e’lonlarini guruhda barchaga yetkazing.',
    ],
    tip: 'Doimiy chat va guruhlar bulut hisobida (ro‘yxatdan o‘tganda) to‘liq imkoniyat bilan ishlaydi.',
    icon: MessageSquare,
    iconTile: 'bg-emerald-100 text-emerald-700',
    keywords: 'chat xabar guruh kanal elon fermerlar suhbat',
  },
  {
    id: 'diagnosis',
    navView: 'diagnosis',
    group: 'ai',
    groupLabel: 'AI va media',
    title: 'AI kasallik tahlili',
    shortDesc: 'Barg yoki o‘simlik rasmi orqali kasallik va zararkunandani aniqlash',
    purpose:
      'O‘simlik bargi sarg‘aysa, dog‘ tushsa yoki hasharot paydo bo‘lsa, telefonda rasmga olib dastlabki tashxis va davolash tavsiyasini olish uchun.',
    steps: [
      'Ekin turini tanlang va zararlangan bargning yorug‘, tiniq rasmini yuklang.',
      '«Tahlil qilish» tugmasini bosing va AI xulosasini kuting.',
      'Tashxis, ehtimoliy sabab va agro-tavsiyalarni saqlangan tarixdan istalgan payt qayta ko‘ring.',
    ],
    tip: 'Rasmni kunduzgi yorug‘likda va yaqindan olsangiz, tahlil aniqligi sezilarli oshadi.',
    icon: ScanSearch,
    iconTile: 'bg-rose-100 text-rose-700',
    keywords: 'kasallik rasm foto tashxis barg zararkunanda dori ai',
  },
  {
    id: 'monitor',
    navView: 'monitor',
    group: 'ai',
    groupLabel: 'AI va media',
    title: 'Foto va video kuzatuv',
    shortDesc: 'Dala o‘sish bosqichlarini rasm, video va izohlar bilan saqlash',
    purpose:
      'Mavsum davomida ekin qanday rivojlanganini solishtirish va muammoli joylarni sana bilan hujjatlashtirish uchun qulay dala albomi.',
    steps: [
      'Dalani tanlang, rasm yoki qisqa video qo‘shing.',
      'Izoh yozib saqlang — sana avtomatik qo‘shiladi.',
      'Keyingi oylarda eski va yangi suratlarni solishtirib boring.',
    ],
    tip: 'Sug‘orish tizimi buzilgan joy yoki zararkunanda o‘chog‘ini rasmga olib qo‘yish keyingi nazoratni osonlashtiradi.',
    icon: Camera,
    iconTile: 'bg-blue-100 text-indigo-700',
    keywords: 'foto video kamera kuzatuv albom rasm arxiv',
  },
  {
    id: 'library',
    navView: 'library',
    group: 'system',
    groupLabel: 'Bilim va tizim',
    title: 'Kutubxona',
    shortDesc: 'Ekinlar bo‘yicha amaliy agronomik qo‘llanmalar va ma’lumotnomalar',
    purpose:
      'Internetdan izlab o‘tirmasdan paxta, g‘alla, bog‘dorchilik, sabzavotchilik va suv tejash bo‘yicha ishonchli qoidalarni topish uchun.',
    steps: [
      'Kerakli mavzu yoki ekin bo‘yicha maqolani qidiring.',
      'O‘qib chiqib, me’yor va tavsiyalarni o‘z dalangizga qo‘llang.',
    ],
    tip: 'Yangi boshlagan dehqon va fermerlar uchun tezkor ma’lumotnoma sifatida juda qulay.',
    icon: BookOpen,
    iconTile: 'bg-amber-100 text-orange-800',
    keywords: 'kutubxona kitob maqola qollanma ekin bilim',
  },
  {
    id: 'learning',
    navView: 'learning',
    group: 'system',
    groupLabel: 'Bilim va tizim',
    title: 'Bilim markazi',
    shortDesc: 'Tomchilatib sug‘orish va zamonaviy agrotexnologiya darslari',
    purpose:
      'Bosqichma-bosqich tushuntirilgan qisqa darslar orqali zamonaviy dehqonchilik va suvni tejash sirlarini o‘rganish uchun.',
    steps: [
      'O‘zingizni qiziqtirgan bo‘lim yoki darsni tanlang.',
      'Bosqichma-bosqich tushuntirishlarni ko‘rib chiqing va amaliyotda qo‘llang.',
    ],
    tip: 'Darslarni brigada a’zolari yoki shogirdlar bilan birga ko‘rib chiqish foydali.',
    icon: GraduationCap,
    iconTile: 'bg-cyan-100 text-teal-800',
    keywords: 'bilim markazi dars organish talim kurs',
  },
  {
    id: 'reports',
    navView: 'reports',
    group: 'system',
    groupLabel: 'Bilim va tizim',
    title: 'Hisobotlar va Dala suv pasporti',
    shortDesc: 'CSV yuklab olish hamda QR kodli PDF suv pasportini chop etish',
    purpose:
      'Sug‘orish, suv tejami, sho‘rlanish va nasos xarajatlarini rasmiy jadval (CSV) yoki QR kodli chiroyli PDF pasport ko‘rinishida tayyorlash uchun.',
    steps: [
      '«Jurnal» bo‘limida ma’lumotlarni CSV (Excel) qilib yuklab oling.',
      '«Dala suv pasporti» bo‘limida butun xo‘jalik yoki bitta dalani tanlang.',
      '«PDF / Chop etish» tugmasini bosing — QR kodli pasport tayyor bo‘ladi.',
    ],
    tip: 'Pasportdagi QR kodni telefon kamerasi bilan skaner qilganda asosiy suv va subsidiya raqamlari darhol ko‘rinadi.',
    icon: FileSpreadsheet,
    iconTile: 'bg-slate-200 text-slate-700',
    keywords: 'hisobot pdf qr pasport chop etish excel csv print',
  },
  {
    id: 'settings',
    navView: 'settings',
    group: 'system',
    groupLabel: 'Bilim va tizim',
    title: 'Sozlamalar',
    shortDesc: 'Profil, xo‘jalik koordinatalari va fasllar dizaynini boshqarish',
    purpose:
      'Ko‘rinadigan ismingiz, rolingiz, asosiy koordinatalar hamda saytning mavsumiy dizayni (qor, chiroqlar, fasl suratlari)ni o‘zingizga moslash uchun.',
    steps: [
      'Foydalanuvchi ismingiz va rolini yangilab «Saqlash»ni bosing.',
      'Hudud ro‘yxatidan viloyatni tanlab koordinatalarni tezkor yangilang.',
      'Yuqoridagi «Fasllar va Yangi yil dizayni» kartasidan bezaklarni sozlang.',
    ],
    tip: 'Barcha dizayn sozlamalari qurilmangizda saqlanadi va keyingi kirishda ham o‘sha holicha ochiladi.',
    icon: Settings,
    iconTile: 'bg-stone-200 text-stone-700',
    keywords: 'sozlamalar profil ism rol koordinata dizayn',
  },
  {
    id: 'seasons',
    group: 'system',
    groupLabel: 'Bilim va tizim',
    title: 'Fasllar va Yangi yil dizayni',
    shortDesc: 'Kalendar bo‘yicha avtomatik o‘zgaruvchi Qish, Bahor, Yoz va Kuz mavzulari',
    purpose:
      'Sayt yil fasliga qarab rang, surat va jonli animatsiyalarni (qor, gul barglari, kuzgi barglar, quyosh nurlari) avtomatik almashtiradi.',
    steps: [
      'Kirish oynasi, menyu yoki Sozlamalardagi «Fasl» tugmasini bosing.',
      '«Avto» rejimida sayt o‘zi sanaga qarab almashadi (dekabr–fevral — Qish va Yangi yil).',
      'Xohlasangiz qor qalinligini kamaytirish, chiroqlar yoki qor naqshlarini o‘chirib qo‘yishingiz mumkin.',
    ],
    tip: 'Telefon batareyasini tejash uchun qishki rejimda «Yengil» qor intensivligini tanlang.',
    icon: Snowflake,
    iconTile: 'bg-sky-100 text-sky-700',
    keywords: 'fasl qish yangi yil qor bahor yoz kuz chiroq girlyanda dizayn',
  },
  {
    id: 'pwa',
    group: 'system',
    groupLabel: 'Bilim va tizim',
    title: 'Ilovani yuklash va oflayn rejim',
    shortDesc: 'Saytni telefon yoki kompyuterga ilova qilib o‘rnatish',
    purpose:
      'Brauzer ochmasdan bosh ekrandan tez kirish va dalada internet uzilib qolganda ham ma’lumotlarni yo‘qotmaslik uchun.',
    steps: [
      'Kirish oynasidagi yoki menyudagi «Ilovani yuklash» tugmasini bosing.',
      'Android/Kompyuterda «O‘rnatish»ni tasdiqlang; iPhone Safari’da «Ulashish → Asosiy ekranga qo‘shish»ni tanlang.',
      'Oflayn vaqtda kiritilgan o‘zgarishlar internet qaytganida bulutga avtomatik sinxronlanadi.',
    ],
    tip: 'Agar ilova allaqachon o‘rnatilgan bo‘lsa, «Ilovani yuklash» tugmasi avtomatik yashirinadi.',
    icon: Download,
    iconTile: 'bg-emerald-100 text-emerald-800',
    keywords: 'ilova yuklash pwa telefon android iphone oflayn offline ornatish',
  },
  {
    id: 'modes',
    group: 'farm',
    groupLabel: 'Xo‘jalik va dala',
    title: 'Kirish rejimlari (Bulut, Lokal, Namoyish)',
    shortDesc: 'O‘zingizga qulay kirish turini tanlash',
    purpose:
      'Birinchi marta kirgan foydalanuvchi ro‘yxatdan o‘tmasdan ham platformaning barcha imkoniyatlarini bemalol sinab ko‘rishi uchun 3 xil rejim mavjud.',
    steps: [
      'Bulut hisobi (Email/Parol): ma’lumotlaringiz serverda saqlanadi, boshqa telefon yoki kompyuterdan ham kirish mumkin.',
      'Lokal rejim: ro‘yxatdan o‘tmasdan faqat shu qurilmada saqlanadi.',
      'Namoyish rejimi: tayyor misol dalalari bilan barcha funksiyalarni darhol ko‘rish uchun.',
    ],
    tip: 'Real xo‘jaligingiz ma’lumotlarini uzoq muddat saqlash uchun Email orqali bulut hisobi ochish tavsiya etiladi.',
    icon: ShieldCheck,
    iconTile: 'bg-emerald-100 text-emerald-700',
    keywords: 'kirish login royxatdan otish bulut lokal namoyish demo email parol',
  },
  {
    id: 'voiceDiary',
    navView: 'voiceDiary',
    group: 'ai',
    groupLabel: 'AI va media',
    title: 'Ovozli dala kundaligi',
    shortDesc: 'Bir og‘iz gap bilan namlik, suv sarfi, nasos va vazifani avtomatik yozish',
    purpose:
      'Fermerning qo‘li band yoki loy bo‘lganda yozib o‘tirmasdan mikrofon orqali gapirib ma’lumot kiritish uchun yaratilgan. AI gapni tahlil qilib, mos jurnallarga o‘zi ajratadi.',
    steps: [
      'Mikrofon tugmasini bosib, dala nomi va kuzatilgan raqamlarni oddiy tilda ayting (yoki yozing).',
      'AI ajratib bergan natijani (namlik, harorat, suv kubi, nasos soati, vazifa) ekranda tekshiring.',
      '«Barchasini saqlash» tugmasini bosing — ma’lumotlar bir vaqtda barcha kerakli jurnallarga tushadi.',
    ],
    tip: 'Dala nomini aniq aytsangiz (masalan: «Paxta maydoni B da namlik 30%, nasos 4 soat ishladi»), tizim darhol o‘sha dalaga bog‘laydi.',
    icon: Mic,
    iconTile: 'bg-sky-100 text-[#135E7A]',
    keywords: 'ovozli kundalik mikrofon gap yozish avtomatik ai jurnal namlik nasos',
  },
  {
    id: 'simulator',
    navView: 'simulator',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: '«Nima bo‘ladi?» mavsum simulyatori',
    shortDesc: 'Suv tanqisligi, issiqlik va narx o‘zgarganda hosil hamda foydani jonli tekshirish',
    purpose:
      'Mavsum boshlanishidan oldin qurg‘oqchilik, harorat ko‘tarilishi yoki elektr narxi oshishiga tayyorgarlik ko‘rish va egatlab hamda tomchilatib sug‘orish farqini solishtirish uchun.',
    steps: [
      'Tayyor ssenariylardan birini tanlang (masalan: «Qurg‘oqchilik (−35% suv, +3°C)») yoki slayderlarni o‘zingiz suring.',
      'Sug‘orish usulini almashtirib, sof foyda va tejalgan suv qanday o‘zgarishini darhol ko‘ring.',
      'Dalalar jadvalidagi xavf darajasi va muqobil ekin tavsiyalariga amal qiling.',
    ],
    tip: 'Ushbu bo‘lim hakamlar yoki investorlar oldida tomchilatib sug‘orish foydasini jonli isbotlash uchun juda qulay.',
    icon: SlidersHorizontal,
    iconTile: 'bg-indigo-100 text-indigo-700',
    keywords: 'simulyator nima boladi qurgokchilik ssenariy slayder foyda xavf',
  },
  {
    id: 'rotation',
    navView: 'rotation',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: '3 yillik almashlab ekish (sevooborot)',
    shortDesc: 'Tuproqni tiklash va o‘g‘it hamda suvni tejaydigan ko‘p yillik reja',
    purpose:
      'Bitta ekinni har yili ketma-ket ekib tuproqni charchatmaslik uchun dukkakli (mosh, beda) va sho‘rga chidamli ekinlardan foydalanish rejasini tuzadi.',
    steps: [
      'Kerakli dalani tanlang — tizim joriy ekin va sho‘rlanish (EC) ko‘rsatkichini o‘zi oladi.',
      '«Optimal reja» tugmasini bosing yoki 3 yil uchun ekinlarni qo‘lda almashtirib ko‘ring.',
      'Tuproq unumdorligi, azotli o‘g‘it tejami (%) va 3 yillik suv farqini ko‘rib «Rejani saqlash»ni bosing.',
    ],
    tip: 'Sho‘rlangan (EC ≥ 5) dalalarda beda va mosh qo‘shish yer holatini tiklab, o‘g‘it xarajatini kamaytiradi.',
    icon: RefreshCw,
    iconTile: 'bg-lime-100 text-emerald-700',
    keywords: 'sevooborot almashlab ekish 3 yillik beda mosh tuproq unumdorlik',
  },
  {
    id: 'exchange',
    navView: 'exchange',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Suv birjasi va isrof xaritasi',
    shortDesc: 'Qo‘shni fermerlar bilan suv navbatini almashish va avariya nuqtalarini belgilash',
    purpose:
      'Bir ariqdagi ortiqcha suv soatlarini boshqa muhtoj fermerlarga berish/almashish hamda kanal yorilishi, quvur oqishi yoki suv isrofini umumiy xaritada ko‘rsatish uchun.',
    steps: [
      '«Navbat almashish» bo‘limida suv berish, so‘rash yoki almashtirish e’lonini joylashtiring yoki boshqanikini «Band qilish» bilan qabul qiling.',
      '«Isrof xaritasi»da Google Maps xaritasidan nuqta bosib (yoki «GPS olish» tugmasi bilan) avariya, tavsif va rasm qo‘shing.',
      'Muammo bartaraf etilgach «Tuzatildi» tugmasini bosing — nuqta yashil rangga o‘tadi.',
    ],
    tip: 'E’lonlar va xarita nuqtalari barcha foydalanuvchilarga umumiy ko‘rinadi, shuning uchun mahalla suv xo‘jaligini muvofiqlashtirish osonlashadi.',
    icon: ArrowLeftRight,
    iconTile: 'bg-sky-100 text-cyan-800',
    keywords: 'birja navbat almashish ariq avariya isrof xarita google maps sizot quvur gps',
  },
  {
    id: 'presentation',
    navView: 'presentation',
    group: 'system',
    groupLabel: 'Bilim va tizim',
    title: 'Taqdimot (Slaydlar)',
    shortDesc: '«Ixtirochilikka qadam» uchun rasmlar bilan boyitilgan 14 slaydli taqdimot, nutq va PDF',
    purpose:
      'Hakamlar oldida loyihani professional darajada himoya qilish uchun maxsus rasmlar, NDVI, ESP32/IoT ko‘prigi, suv reytingi, 3 til va yangi qulayliklar kiritilgan 14 ta slayd, spiker nutqi matni, hakamlar Q&A hamda to‘liq ekran rejimini taqdim etadi.',
    steps: [
      'Menyudan «Taqdimot (Slaydlar)» bo‘limini oching va proyektor uchun «To‘liq ekran (F)» tugmasini bosing.',
      'Slaydlarni klaviaturadagi ← / → / Space tugmalari bilan almashtiring, «Spiker nutqi (S)» tugmasi bilan tayyor matnni ko‘ring.',
      'Kerakli slaydda «Jonli demo» tugmasini bosib saytning haqiqiy bo‘limiga o‘ting yoki «PDF / Chop etish» orqali barcha 14 slaydni PDF qilib saqlang.',
    ],
    tip: '«Hakamlar Q&A (Q)» tugmasida eng ko‘p beriladigan 7 ta savol (jumladan IoT, 3 til, oflayn va Hakamlar turi haqida) hamda qisqa ishonchli javoblar jamlangan.',
    icon: Presentation,
    iconTile: 'bg-emerald-100 text-[#136F4E]',
    keywords: 'taqdimot slayd prezentatsiya ixtirochilikka qadam nutq spiker hakamlar pdf 14',
  },
  {
    id: 'uiControls',
    group: 'system',
    groupLabel: 'Bilim va tizim',
    title: 'Fermer / To‘liq rejim, Tungi rejim, Til va Ctrl+K qidiruv',
    shortDesc: 'Menyuni soddalashtirish, tungi ko‘rinish, katta shrift, O‘z/Ўз/Ру tillar va tezkor qidiruv.',
    purpose:
      'Har bir foydalanuvchi o‘ziga mos qulay ko‘rinishda ishlashi uchun: yangi fermerlar uchun 8 ta asosiy tugmali soddalashtirilgan menyu, quyosh/qorong‘i uchun Tungi rejim va katta shrift, shuningdek Ctrl+K orqali bir soniyada qidiruv.',
    steps: [
      'Chap menyu tepasidagi «Fermer (8) / To‘liq (26)» tugmasi orqali soddalashtirilgan yoki to‘liq ko‘rinishni tanlang.',
      'Yuqori paneldan tilni (O‘z / Ўз / Ру), katta shriftni (A) va Tungi rejimni (oy/quyosh belgisi) almashtiring.',
      'Istalgan bo‘lim, dala yoki sozlamani tez topish uchun Ctrl+K bosing yoki «Qidirish…» tugmasidan foydalaning.',
    ],
    tip: 'Telefondan kirganingizda pastda 5 ta tezkor tugmali mobil menyu («Bosh», «Xarita», «Hisob», «AI», «Yana») avtomatik chiqadi.',
    icon: Compass,
    iconTile: 'bg-indigo-100 text-indigo-700',
    keywords: 'tungi rejim dark mode katta shrift til kirill rus ctrl+k qidiruv fermer oddiy menyu mobil',
  },
  {
    id: 'iotBridge',
    navView: 'sensors',
    group: 'farm',
    groupLabel: 'Xo‘jalik va dala',
    title: 'ESP32 / IoT datchik jonli ulanish ko‘prigi',
    shortDesc: 'Arzon ESP32 tuproq namligi datchigidan jonli signal qabul qilish va sinov simulyatori.',
    purpose:
      'TOMCHIAQL qurilmasiz ham ishlaydi, ammo $5 lik ESP32 va tuproq namlik datchigi ulansa, namlik/harorat/EC/pH ma’lumotlarini jonli qabul qilib dalaga 1 bosishda saqlash imkonini beradi.',
    steps: [
      '«Dala kuzatuvlari» bo‘limiga kiring — yuqorida «IoT datchik (ESP32) jonli ulanish ko‘prigi» joylashgan.',
      'Hakamlar oldida jonli ko‘rsatish uchun «Sinov signali yuborish» tugmasini bosing — yangi paket real API orqali keladi.',
      'Kelgan signalni «Dalaga saqlash» tugmasi bilan to‘g‘ridan-to‘g‘ri tanlangan dala tarixiga qo‘shing.',
    ],
    tip: 'Kartaning chap tomonida tayyor 3 simli ulanish sxemasi va nusxalab olinadigan JSON namunasi bor.',
    icon: Activity,
    iconTile: 'bg-teal-100 text-teal-700',
    keywords: 'iot esp32 arduino datchik sensor signal api namlik',
  },
  {
    id: 'ndviOverlay',
    navView: 'map',
    group: 'farm',
    groupLabel: 'Xo‘jalik va dala',
    title: 'NDVI dala salomatligi qatlami (Google Maps)',
    shortDesc: 'Dalalarni sog‘lom (yashil), o‘rtacha (sariq) va stress (qizil) zonalarda ko‘rish.',
    purpose:
      'Har bir chizilgan dala uchun tuproq namligi va sho‘rlanish (EC) ko‘rsatkichlari asosida NDVI salomatlik indeksini hisoblab, muammoli maydonni xaritada darhol rang bilan ko‘rsatadi.',
    steps: [
      '«Yer xaritasi» bo‘limini oching va asboblar panelidagi «NDVI (Salomatlik)» tugmasini bosing.',
      'Xaritada pastki chap burchakda ranglar shkalasi (0.70+ sog‘lom, 0.48–0.69 o‘rtacha, <0.48 stress) chiqadi.',
      'Istalgan dala ustiga bosib, uning aniq NDVI bahosini ko‘ring.',
    ],
    tip: 'Hakamlar uchun 2 daqiqalik jonli tur («Hakamlar turi» tugmasi) ham aynan shu NDVI xaritadan boshlanadi.',
    icon: MapIcon,
    iconTile: 'bg-sky-100 text-sky-700',
    keywords: 'ndvi salomatlik vegetatsiya xarita google maps rang zona stress',
  },
  {
    id: 'waterLeaderboard',
    navView: 'impact',
    group: 'water',
    groupLabel: 'Suv, iqlim va agro',
    title: 'Tuman suv tejash reytingi va raqamli nishonlar',
    shortDesc: 'Suvni tejagan xo‘jaliklar jadvali va faollik asosida ochiladigan yutuq nishonlari.',
    purpose:
      'Fermerlarni suvni ko‘proq tejashga undash uchun hududiy solishtirma reyting va «Oltin tomchi», «Sun’iy yo‘ldosh xaritachisi», «Sho‘r kurashchisi», «Tejamkor xo‘jalik» nishonlarini ko‘rsatadi.',
    steps: [
      '«Suv samaradorligi» bo‘limiga kiring va pastga tushing.',
      'O‘zingizning suv hisobingiz, xaritada chizilgan dalangiz va sho‘rlanish tahlilingizga qarab nishonlar avtomatik ochiladi.',
    ],
    tip: 'Har safar yangi suv tejovchi hisob-kitob saqlaganingizda reyting foizingiz yangilanadi.',
    icon: BarChart2,
    iconTile: 'bg-green-100 text-green-700',
    keywords: 'reyting liderlar nishon yutuq oltin tomchi musobaqa',
  },
];

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: '«Hakamlar turi (2 daq)» nima va qanday ishlatiladi?',
    a: 'Yuqori paneldagi (yoki Boshqaruv panelidagi) «Hakamlar turi» tugmasini bossangiz, pastki burchakda 5 bosqichli kichik yo‘riqnoma ochiladi: NDVI xarita → Suv hisobi → AI kasallik tahlili → Mavsum simulyatori → QR suv pasporti. Har bir qadamda spiker uchun tayyor nutq matni ham bor.',
  },
  {
    q: 'Saytni O‘zbek kirill yoki Rus tilida ochsa bo‘ladimi?',
    a: 'Ha. Yuqori paneldagi globusli «O‘z / Ўз / Ру» tugmasini bosib O‘zbek (lotin), Ўзбек (кирилл) va Русский tillari o‘rtasida bir soniyada almashishingiz mumkin.',
  },
  {
    q: 'Loyiha taqdimotini PDF qilib yuklab olsa bo‘ladimi?',
    a: 'Ha. «Taqdimot (Slaydlar)» bo‘limida «PDF / Chop etish» tugmasini bosing va brauzer oynasida «PDF sifatida saqlash»ni tanlang — barcha 14 ta slayd alohida gorizontal (landscape) sahifada saqlanadi.',
  },
  {
    q: 'Bildirishnomalar qo‘ng‘irog‘i va «Bugun nima qilish kerak?» nima ko‘rsatadi?',
    a: 'Yuqori paneldagi qo‘ng‘iroqcha va Boshqaruv paneli tepasidagi 3 ta tavsiya kartasi ob-havo xavflari, yaqinlashgan sug‘orish navbati, qurib borayotgan dalalar, yuqori sho‘rlanish (EC≥4) va bajarilmagan agro-vazifalarni bir joyda ko‘rsatadi.',
  },
  {
    q: 'Ovozli dala kundaligi qanday ishlaydi — gapirsam o‘zi yozadimi?',
    a: 'Ha. «Ovozli dala kundaligi» bo‘limida mikrofonni bosib «Paxta maydoni B da namlik 30%, nasos 4 soat ishladi» desangiz, AI gapni tushunib namlik jurnali va nasos xarajatiga ajratib ko‘rsatadi. Siz tekshirib «Barchasini saqlash»ni bossangiz kifoya.',
  },
  {
    q: '«Nima bo‘ladi?» simulyatorida haqiqiy ma’lumotlarim ishlatiladimi?',
    a: 'Ha, agar dalalaringiz kiritilgan bo‘lsa, simulyator o‘zingizning ekinlaringiz, gektaringiz va sho‘rlanish darajangiz asosida hisoblaydi. Dala yo‘q bo‘lsa, sinab ko‘rish uchun shartli misol ko‘rsatiladi.',
  },
  {
    q: 'Saytdan foydalanish uchun qimmat datchik yoki Arduino kerakmi?',
    a: 'Yo‘q, shart emas. TOMCHIAQL qurilmasiz ham to‘liq ishlaydi: tuproq namligini qo‘lda yoki ovoz bilan kiritishingiz, maydonni xaritada chizishingiz, ob-havo va AI tahlillaridan foydalanishingiz mumkin.',
  },
  {
    q: 'Birinchi marta kirdim — nimadan boshlashim kerak?',
    a: 'Tez tanishish uchun «Hakamlar uchun namoyish rejimi»ni oching. O‘z yeringizni yuritish uchun esa «Xo‘jaliklar»da fermer xo‘jaligini yarating, «Yer xaritasi»da dalani chizing va «Aqlli suv hisoblagich»da normani hisoblang.',
  },
  {
    q: 'Ma’lumotlarim qayerda saqlanadi va xavfsizmi?',
    a: 'Email orqali kirganingizda ma’lumotlar shaxsiy bulut hisobingizda saqlanadi. Lokal rejimda esa faqat o‘z brauzeringiz xotirasida turadi va boshqa odamlar ko‘rmaydi.',
  },
  {
    q: 'Dalada internet bo‘lmaganda ishlaydimi?',
    a: 'Ha. «Ilovani yuklash» orqali telefonga o‘rnatib olsangiz, asosiy sahifalar va oldindan kiritilgan ma’lumotlar oflayn rejimda ochiladi. Internet tiklangach, yangi yozuvlar bulutga avtomatik sinxronlanadi.',
  },
  {
    q: 'Dala suv pasportini qanday yuklab olaman?',
    a: 'Menyudan «Hisobotlar» bo‘limiga kiring, «Dala suv pasporti» yorlig‘ini tanlang va «PDF / Chop etish» tugmasini bosing. Brauzer oynasida «PDF sifatida saqlash»ni tanlasangiz tayyor hujjat saqlanadi.',
  },
  {
    q: 'Qor yog‘ishi va Yangi yil chiroqlarini o‘chirib qo‘ysa bo‘ladimi?',
    a: 'Ha. Menyu yoki Sozlamalardagi «Fasl» tugmasini bosib qor effektini, bayram chiroqlarini, qor naqshlarini alohida o‘chirishingiz yoki Bahor/Yoz/Kuz dizayniga o‘tishingiz mumkin.',
  },
  {
    q: 'Namoyish rejimi va haqiqiy hisobning farqi nima?',
    a: 'Namoyish rejimida tayyor misol dalalari ochiladi (lekin xarita, ob-havo, hisoblagich va AI haqiqiy ishlaydi). Haqiqiy hisobda esa o‘zingizning dalalaringiz alohida va doimiy saqlanadi.',
  },
];

export interface HelpGuideModalProps {
  open: boolean;
  onClose: () => void;
  currentView?: ViewId;
  onNavigate?: (view: ViewId) => void;
}

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({
  open,
  onClose,
  currentView,
  onNavigate,
}) => {
  const { meta } = useSeason();
  const [tab, setTab] = useState<GuideTab>('start');
  const [group, setGroup] = useState<GuideGroupId>('all');
  const [search, setSearch] = useState('');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open && currentView) {
      setExpandedId(currentView);
    }
  }, [open, currentView]);

  const currentGuide = useMemo(
    () => (currentView ? FEATURE_GUIDES.find((g) => g.navView === currentView) : undefined),
    [currentView]
  );

  const normalizedQuery = search.trim().toLowerCase();

  const filteredFeatures = useMemo(() => {
    return FEATURE_GUIDES.filter((item) => {
      if (group !== 'all' && item.group !== group) return false;
      if (!normalizedQuery) return true;
      const hay = [
        item.title,
        item.shortDesc,
        item.purpose,
        item.groupLabel,
        item.keywords,
        item.tip,
        ...item.steps,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [group, normalizedQuery]);

  const filteredFaq = useMemo(() => {
    if (!normalizedQuery) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (f) => f.q.toLowerCase().includes(normalizedQuery) || f.a.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  if (!open) return null;

  const handleGo = (target: ViewId) => {
    if (onNavigate) {
      onNavigate(target);
      onClose();
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-guide-title"
        className="w-full max-w-4xl max-h-[90vh] bg-white border border-[var(--season-border)] rounded-2xl shadow-xl flex flex-col overflow-hidden text-left text-[var(--season-ink)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 sm:px-6 border-b border-[var(--season-border)] flex items-start justify-between gap-4 shrink-0"
          style={{ backgroundColor: meta.softBgHex }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
              style={{ backgroundColor: meta.accentHex }}
            >
              <HelpCircle className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 id="help-guide-title" className="text-lg sm:text-xl font-bold text-[var(--season-ink)]">
                TOMCHIAQL — Yordam va qo‘llanma
              </h2>
              <p className="text-xs sm:text-sm text-[#496157] mt-0.5">
                Saytning maqsadi, boshlash bosqichlari va har bir funksiyaning sodda tushuntirishi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#496157] hover:bg-white/80 transition-colors shrink-0"
            aria-label="Yordam oynasini yopish"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Tabs */}
        <div className="px-5 sm:px-6 py-3 border-b border-[var(--season-border)] bg-white space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#6B8075] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  if (val.trim() && tab === 'start') {
                    setTab('features');
                  }
                }}
                placeholder="Funksiyani qidiring (masalan: xarita, sho‘r yuvish, pasport, AI)…"
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] text-xs sm:text-sm focus:outline-none focus:bg-white"
              />
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[var(--season-surface-soft)] border border-[var(--season-border)] shrink-0 self-start sm:self-auto">
              {(
                [
                  { id: 'start', label: 'Boshlash' },
                  { id: 'features', label: `Funksiyalar (${FEATURE_GUIDES.length})` },
                  { id: 'faq', label: 'Savol-javob' },
                ] as { id: GuideTab; label: string }[]
              ).map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      active ? 'text-white shadow-xs' : 'text-[#496157] hover:text-[var(--season-ink)]'
                    }`}
                    style={active ? { backgroundColor: meta.accentHex } : undefined}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* Contextual current page guide when inside app */}
          {currentGuide && tab === 'start' && !normalizedQuery && (
            <div className="rounded-2xl border border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${currentGuide.iconTile}`}
                >
                  <currentGuide.icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{ color: meta.accentHex }}>
                    Siz hozir ochgan bo‘lim
                  </div>
                  <div className="text-sm font-bold text-[var(--season-ink)] mt-0.5">
                    {currentGuide.title}
                  </div>
                  <p className="text-xs text-[#3C5349] mt-1 leading-relaxed">
                    {currentGuide.purpose}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab('features');
                  setGroup('all');
                  setExpandedId(currentGuide.id);
                }}
                className="px-3.5 py-2 rounded-xl bg-white border border-[var(--season-border)] hover:brightness-97 text-xs font-semibold text-[var(--season-ink)] whitespace-nowrap shrink-0 self-start"
              >
                Qadamlarni ko‘rish
              </button>
            </div>
          )}

          {tab === 'start' && (
            <div className="space-y-6">
              {/* Purpose of the platform */}
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4" style={{ color: meta.accentHex }} />
                  <h3 className="text-base font-bold text-[var(--season-ink)]">
                    Saytning asosiy maqsadi nima?
                  </h3>
                </div>
                <p className="text-sm text-[#3C5349] leading-relaxed">
                  <strong>TOMCHIAQL</strong> — O‘zbekiston fermerlari va dehqonlari uchun
                  yaratilgan raqamli agronomik platforma. U daladagi suvni tejash, ekinlarni
                  to‘g‘ri rejalashtirish, sho‘rlanish va o‘g‘it me’yorlarini aniq hisoblash,
                  ob-havo xavflaridan ogohlantirish hamda AI agronom yordamida hosildorlikni
                  oshirishga yordam beradi.
                </p>

                <div className="grid sm:grid-cols-3 gap-3">
                  {PLATFORM_PILLARS.map((pillar) => (
                    <div
                      key={pillar.title}
                      className="rounded-xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] p-3.5"
                    >
                      <div className="text-sm font-bold text-[var(--season-ink)]">{pillar.title}</div>
                      <p className="text-xs text-[#496157] mt-1 leading-relaxed">{pillar.desc}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 5-step beginner guide */}
              <section className="space-y-3">
                <h3 className="text-base font-bold text-[var(--season-ink)]">
                  Yangi boshlovchilar uchun 5 qadam
                </h3>
                <div className="divide-y divide-[var(--season-border)] rounded-2xl border border-[var(--season-border)] bg-white overflow-hidden">
                  {QUICK_START_STEPS.map((item) => (
                    <div key={item.step} className="p-4 flex items-start gap-3.5">
                      <span
                        className="w-8 h-8 rounded-lg font-mono text-xs font-bold text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: meta.accentHex }}
                      >
                        {item.step}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[var(--season-ink)]">{item.title}</div>
                        <p className="text-xs sm:text-[13px] text-[#496157] mt-1 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* CTA to explore all features */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#5E7268]">
                  Har bir bo‘lim qanday ishlashini batafsil bilish uchun barcha funksiyalar ro‘yxatini oching.
                </span>
                <button
                  type="button"
                  onClick={() => setTab('features')}
                  className="px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:brightness-95 transition-all"
                  style={{ backgroundColor: meta.accentHex }}
                >
                  <span>Barcha funksiyalarni ko‘rish</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {tab === 'features' && (
            <div className="space-y-4">
              {/* Group filter bar */}
              <div className="flex flex-wrap gap-2">
                {GUIDE_GROUPS.map((g) => {
                  const active = group === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGroup(g.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                        active
                          ? 'text-white border-transparent'
                          : 'bg-white border-[var(--season-border)] text-[#3C5349] hover:bg-[var(--season-surface-soft)]'
                      }`}
                      style={active ? { backgroundColor: meta.accentHex } : undefined}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>

              {filteredFeatures.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-sm text-[#5E7268]">
                    «{search}» bo‘yicha funksiya topilmadi.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setGroup('all');
                    }}
                    className="text-xs font-semibold underline"
                    style={{ color: meta.accentHex }}
                  >
                    Qidiruvni tozalash
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredFeatures.map((item) => {
                    const Icon = item.icon;
                    const isOpen = expandedId === item.id || Boolean(normalizedQuery);
                    const isCurrent = currentView && item.navView === currentView;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl border transition-colors overflow-hidden ${
                          isCurrent
                            ? 'border-[var(--season-accent)] bg-[var(--season-accent-soft)]/50'
                            : 'border-[var(--season-border)] bg-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--season-surface-soft)]/70 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.iconTile}`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-[var(--season-ink)]">
                                  {item.title}
                                </span>
                                {isCurrent && (
                                  <span
                                    className="text-[11px] font-semibold"
                                    style={{ color: meta.accentHex }}
                                  >
                                    · Hozir shu bo‘limdasiz
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-[#5E7268] truncate sm:whitespace-normal">
                                {item.shortDesc}
                              </div>
                            </div>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-[#6B8075] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-4 pb-4 pt-1 border-t border-[var(--season-border)]/70 bg-white space-y-3">
                            <div>
                              <div className="text-[11px] font-bold uppercase tracking-wide text-[#6B8075] mb-1">
                                Nima uchun kerak?
                              </div>
                              <p className="text-xs sm:text-sm text-[#31483E] leading-relaxed">
                                {item.purpose}
                              </p>
                            </div>

                            <div>
                              <div className="text-[11px] font-bold uppercase tracking-wide text-[#6B8075] mb-1.5">
                                Qanday ishlatiladi?
                              </div>
                              <ul className="space-y-1.5">
                                {item.steps.map((s, idx) => (
                                  <li
                                    key={idx}
                                    className="flex items-start gap-2 text-xs sm:text-[13px] text-[#31483E] leading-relaxed"
                                  >
                                    <CheckCircle2
                                      className="w-4 h-4 shrink-0 mt-0.5"
                                      style={{ color: meta.accentHex }}
                                    />
                                    <span>{s}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="p-3 rounded-xl bg-[var(--season-surface-soft)] border border-[var(--season-border)] text-xs text-[#3C5349] leading-relaxed">
                              <strong className="text-[var(--season-ink)]">Maslahat: </strong>
                              {item.tip}
                            </div>

                            {item.navView && onNavigate && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleGo(item.navView!)}
                                  className="px-3.5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:brightness-95 transition-all"
                                  style={{ backgroundColor: meta.accentHex }}
                                >
                                  <span>Bo‘limga o‘tish</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'faq' && (
            <div className="space-y-2.5">
              {filteredFaq.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#5E7268]">
                  «{search}» bo‘yicha savol topilmadi.
                </div>
              ) : (
                filteredFaq.map((item, idx) => {
                  const isOpen = expandedFaq === idx || Boolean(normalizedQuery);
                  return (
                    <div
                      key={item.q}
                      className="rounded-2xl border border-[var(--season-border)] bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--season-surface-soft)] transition-colors"
                      >
                        <span className="text-sm font-bold text-[var(--season-ink)]">{item.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#6B8075] shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-4 pb-4 pt-2 border-t border-[var(--season-border)]/70 text-xs sm:text-sm text-[#3C5349] leading-relaxed">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Creator Contact Card */}
          <section className="rounded-2xl border border-[var(--season-border)] bg-[var(--season-surface-soft)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--season-ink)]">
                Yaratuvchi bilan bog‘lanish
              </h3>
              <p className="text-xs text-[#496157] mt-0.5">
                Savol, taklif yoki texnik yordam kerak bo‘lsa, bemalol murojaat qiling.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href="tel:+998993884229"
                className="px-3.5 py-2 rounded-xl bg-white border border-[var(--season-border)] hover:brightness-97 text-xs font-semibold text-[var(--season-ink)] inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap transition-all"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: meta.accentHex }} />
                <span>+998 99 388 42 29</span>
              </a>
              <a
                href="https://t.me/krasavchik_2012"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap hover:brightness-95 transition-all"
                style={{ backgroundColor: meta.accentHex }}
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>@krasavchik_2012</span>
              </a>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-[var(--season-border)] bg-[var(--season-surface-soft)] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[#5E7268]">
            TOMCHIAQL v3.0 · Barcha funksiyalar bo‘yicha yo‘riqnoma
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:brightness-95 transition-all"
            style={{ backgroundColor: meta.accentHex }}
          >
            Tushunarli, yopish
          </button>
        </div>
      </div>
    </div>
  );
};

export const HelpButton: React.FC<{
  variant?: 'header' | 'sidebar' | 'auth';
  currentView?: ViewId;
  onNavigate?: (view: ViewId) => void;
}> = ({ variant = 'header', currentView, onNavigate }) => {
  const [open, setOpen] = useState(false);

  const buttonClass =
    variant === 'auth'
      ? 'px-3 py-1.5 rounded-xl border border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] hover:brightness-97 text-xs font-semibold text-[var(--season-accent)] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all'
      : variant === 'sidebar'
      ? 'w-full px-3 py-2.5 rounded-xl border border-[var(--season-border)] bg-white hover:bg-[var(--season-surface-soft)] text-xs font-semibold text-[var(--season-ink)] flex items-center justify-between gap-2 whitespace-nowrap transition-colors'
      : 'px-3 py-1.5 rounded-xl border border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] hover:brightness-97 text-xs font-semibold text-[var(--season-accent)] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonClass}
        aria-label="Yordam va qo‘llanmani ochish"
      >
        <span className="flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{variant === 'sidebar' ? 'Yordam va qo‘llanma' : 'Yordam'}</span>
        </span>
        {variant === 'sidebar' && <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60" />}
      </button>

      <HelpGuideModal
        open={open}
        onClose={() => setOpen(false)}
        currentView={currentView}
        onNavigate={onNavigate}
      />
    </>
  );
};
