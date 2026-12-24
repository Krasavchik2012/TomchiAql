export type SeasonId = 'winter' | 'spring' | 'summer' | 'autumn';
export type SeasonMode = 'auto' | SeasonId;
export type SnowIntensity = 'light' | 'medium' | 'heavy';

export interface SeasonalPrefs {
  mode: SeasonMode;
  particlesEnabled: boolean;
  snowIntensity: SnowIntensity;
  garlandEnabled: boolean;
  frostAccents: boolean;
  showGreetingBanner: boolean;
}

export interface SeasonMeta {
  id: SeasonId;
  label: string;
  shortLabel: string;
  monthsLabel: string;
  description: string;
  heroTitle: string;
  bannerTitle: string;
  bannerSubtitle: string;
  agronomyTip: string;
  heroImage: string;
  heroImageAlt: string;
  bannerImage: string;
  bannerImageAlt: string;
  themeColor: string;
  accentHex: string;
  accentHoverHex: string;
  softBgHex: string;
  canvasBgHex: string;
  heroScrimClass: string;
  bannerGradientClass: string;
  previewGradient: string;
}

const STORAGE_KEY = 'tomchiaql_season_prefs_v1';

export const DEFAULT_SEASONAL_PREFS: SeasonalPrefs = {
  mode: 'auto',
  particlesEnabled: true,
  snowIntensity: 'medium',
  garlandEnabled: true,
  frostAccents: true,
  showGreetingBanner: true,
};

export function detectSeasonByDate(date = new Date()): SeasonId {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  if (month === 11 || month === 0 || month === 1) return 'winter';
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  return 'autumn';
}

export function isNewYearPeriod(date = new Date()): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 11 && day >= 10) || (month === 0 && day <= 15);
}

export function getNewYearCountdown(now = new Date()): {
  isCelebration: boolean;
  targetYear: number;
  days: number;
  hours: number;
  minutes: number;
} {
  const month = now.getMonth();
  const day = now.getDate();
  const year = now.getFullYear();

  // Jan 1 - Jan 15: celebration mode
  if (month === 0 && day <= 15) {
    return {
      isCelebration: true,
      targetYear: year,
      days: 0,
      hours: 0,
      minutes: 0,
    };
  }

  const nextYear = month === 11 ? year + 1 : year + 1;
  const target = new Date(nextYear, 0, 1, 0, 0, 0);
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const minutes = Math.floor((diffMs % 3600000) / 60000);

  return {
    isCelebration: false,
    targetYear: nextYear,
    days,
    hours,
    minutes,
  };
}

export const SEASON_META: Record<SeasonId, SeasonMeta> = {
  winter: {
    id: 'winter',
    label: 'Qish va Yangi yil',
    shortLabel: 'Qish',
    monthsLabel: 'Dekabr – Fevral',
    description: 'Qor yog‘ishi, bayram chiroqlari, archa naqshlari va sovuq muz rangli bezak.',
    heroTitle: 'Yangi yil va qishki tayyorgarlik mavsumi',
    bannerTitle: 'Yangi yilingiz muborak bo‘lsin!',
    bannerSubtitle: 'Mo‘l hosil, barakali suv va obod dalalar yili tilaymiz.',
    agronomyTip:
      'Qishki mavsumda sho‘rlangan dalalarni yuvish, drenaj ariqlarini tozalash va bahorgi ekin urug‘larini rejalashtirish uchun eng qulay vaqt.',
    heroImage: '/src/assets/images/winter_newyear_hero_1798099199616.jpg',
    heroImageAlt: 'Qor qoplagan bog‘ va archalardagi iliq Yangi yil chiroqlari',
    bannerImage: '/src/assets/images/winter_fields_banner_1798099200258.jpg',
    bannerImageAlt: 'Qishki quyosh chiqishidagi qorli dalalar va sug‘orish kanallari',
    themeColor: '#135E7A',
    accentHex: '#135E7A',
    accentHoverHex: '#0E485E',
    softBgHex: '#E8F3F8',
    canvasBgHex: '#F0F5FA',
    heroScrimClass: 'bg-gradient-to-t from-[#071E2E]/95 via-[#0E394F]/72 to-[#071E2E]/68',
    bannerGradientClass: 'bg-gradient-to-br from-[#0F3F57] to-[#135E7A]',
    previewGradient: 'from-[#0D3248] via-[#1B5C78] to-[#DCECF5]',
  },
  spring: {
    id: 'spring',
    label: 'Bahor',
    shortLabel: 'Bahor',
    monthsLabel: 'Mart – May',
    description: 'O‘rik gullari yog‘ishi, mayin yashil va pushti uyg‘onish ranglari.',
    heroTitle: 'Bahorgi ekish va uyg‘onish mavsumi',
    bannerTitle: 'Bahor mavsumi — yangi hosil boshlanishi',
    bannerSubtitle: 'Tuproq haroratini kuzating va ekish taqvimini o‘z vaqtida yangilang.',
    agronomyTip:
      'Bahorgi qorasovuq xavfini ob-havo bo‘limida tekshirib boring hamda unib chiqish bosqichida yengil sug‘orishni rejalashtiring.',
    heroImage: '/src/assets/images/spring_bloom_banner_1798099198480.jpg',
    heroImageAlt: 'Bahorda gullagan o‘rik bog‘i va yashil bug‘doy qatorlari',
    bannerImage: '/src/assets/images/spring_bloom_banner_1798099198480.jpg',
    bannerImageAlt: 'Bahorda gullagan o‘rik bog‘i va tomchilatib sug‘orish liniyalari',
    themeColor: '#15734E',
    accentHex: '#15734E',
    accentHoverHex: '#0F593C',
    softBgHex: '#EBF7F1',
    canvasBgHex: '#F3F8F5',
    heroScrimClass: 'bg-gradient-to-t from-[#0C3323]/92 via-[#154F37]/68 to-[#2D3D35]/62',
    bannerGradientClass: 'bg-gradient-to-br from-[#15734E] to-[#0E4A32]',
    previewGradient: 'from-[#166544] via-[#4CA075] to-[#F7D6E0]',
  },
  summer: {
    id: 'summer',
    label: 'Yoz',
    shortLabel: 'Yoz',
    monthsLabel: 'Iyun – Avgust',
    description: 'Klassik TOMCHIAQL zumrad ranglari va mayin quyosh nurlari.',
    heroTitle: 'Yozgi sug‘orish va parvarish mavsumi',
    bannerTitle: 'Issiq kunlarda suvni aqlli tejang',
    bannerSubtitle: 'ET₀ bug‘lanish ko‘rsatkichi va tomchilatib sug‘orish bilan hosilni asrang.',
    agronomyTip:
      'Kuchli issiqda sug‘orishni erta tongda yoki kechki salqinda o‘tkazish bug‘lanish yo‘qotishlarini sezilarli kamaytiradi.',
    heroImage: '/src/assets/images/uzbek_farm_hero_1796387299596.jpg',
    heroImageAlt: 'O‘zbekiston dalasida yozgi tomchilatib sug‘orish',
    bannerImage: '/src/assets/images/drip_field_banner_1796387301333.jpg',
    bannerImageAlt: 'Yozgi sug‘oriladigan ekin dalalari',
    themeColor: '#136F4E',
    accentHex: '#136F4E',
    accentHoverHex: '#0E573D',
    softBgHex: '#EBF6F0',
    canvasBgHex: '#F6F8F7',
    heroScrimClass: 'bg-gradient-to-t from-[#08261B]/95 via-[#0E4330]/75 to-[#08261B]/70',
    bannerGradientClass: 'bg-gradient-to-br from-[#136F4E] to-[#0B3E2B]',
    previewGradient: 'from-[#0E4D35] via-[#1B8A61] to-[#F4E3B2]',
  },
  autumn: {
    id: 'autumn',
    label: 'Kuz',
    shortLabel: 'Kuz',
    monthsLabel: 'Sentyabr – Noyabr',
    description: 'Tilla barglar to‘kilishi, iliq qahrabo va hosil ranglari.',
    heroTitle: 'Oltin kuz va hosil yig‘im-terimi',
    bannerTitle: 'Barakali hosil va kuzgi shudgor mavsumi',
    bannerSubtitle: 'Yil davomidagi suv sarfi va foyda hisobotlarini pasportda umumlashtiring.',
    agronomyTip:
      'Hosil yig‘ib olingach tuproq sho‘rlanishini (EC) o‘lchang va kuzgi-qishki shudgor hamda NPK balansini rejalashtiring.',
    heroImage: '/src/assets/images/autumn_harvest_banner_1798099200354.jpg',
    heroImageAlt: 'Kuzgi oltin bog‘lar va sug‘orish kanali',
    bannerImage: '/src/assets/images/autumn_harvest_banner_1798099200354.jpg',
    bannerImageAlt: 'O‘zbekistondagi oltin kuzgi dalalar va hosil yig‘imi',
    themeColor: '#A15112',
    accentHex: '#A15112',
    accentHoverHex: '#82400C',
    softBgHex: '#FBF1E6',
    canvasBgHex: '#F8F5F0',
    heroScrimClass: 'bg-gradient-to-t from-[#2F1A0B]/92 via-[#5B3113]/68 to-[#2F1A0B]/62',
    bannerGradientClass: 'bg-gradient-to-br from-[#7A3B0E] to-[#B45309]',
    previewGradient: 'from-[#6B3410] via-[#C26D1F] to-[#F5D08A]',
  },
};

export const SEASON_ORDER: SeasonId[] = ['winter', 'spring', 'summer', 'autumn'];

export function loadSeasonalPrefs(): SeasonalPrefs {
  if (typeof window === 'undefined') return DEFAULT_SEASONAL_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SEASONAL_PREFS;
    const parsed = JSON.parse(raw) as Partial<SeasonalPrefs>;
    const validModes: SeasonMode[] = ['auto', 'winter', 'spring', 'summer', 'autumn'];
    const validIntensities: SnowIntensity[] = ['light', 'medium', 'heavy'];
    return {
      mode: parsed.mode && validModes.includes(parsed.mode) ? parsed.mode : 'auto',
      particlesEnabled:
        typeof parsed.particlesEnabled === 'boolean'
          ? parsed.particlesEnabled
          : DEFAULT_SEASONAL_PREFS.particlesEnabled,
      snowIntensity:
        parsed.snowIntensity && validIntensities.includes(parsed.snowIntensity)
          ? parsed.snowIntensity
          : DEFAULT_SEASONAL_PREFS.snowIntensity,
      garlandEnabled:
        typeof parsed.garlandEnabled === 'boolean'
          ? parsed.garlandEnabled
          : DEFAULT_SEASONAL_PREFS.garlandEnabled,
      frostAccents:
        typeof parsed.frostAccents === 'boolean'
          ? parsed.frostAccents
          : DEFAULT_SEASONAL_PREFS.frostAccents,
      showGreetingBanner:
        typeof parsed.showGreetingBanner === 'boolean'
          ? parsed.showGreetingBanner
          : DEFAULT_SEASONAL_PREFS.showGreetingBanner,
    };
  } catch {
    return DEFAULT_SEASONAL_PREFS;
  }
}

export function saveSeasonalPrefs(prefs: SeasonalPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
