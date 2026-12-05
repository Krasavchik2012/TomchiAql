import {
  CROP_NAMES,
  CropType,
  FertilityLevel,
  Field,
  GrowthStage,
  SensorReading,
  SoilTexture,
  WeatherResponse,
} from '../types';
import { getLatestSensor } from './geo';

// ---------------------------------------------------------------------------
// 1. Sho'rlanish va sho'r yuvish (Leaching) kalkulyatori (FAO-29 / SANIIRI)
// ---------------------------------------------------------------------------

export const CROP_EC_THRESHOLD: Record<CropType, { maxEc: number; tolerance: string }> = {
  cotton: { maxEc: 7.7, tolerance: 'Yuqori chidamli' },
  wheat: { maxEc: 6.0, tolerance: 'O‘rta-yuqori chidamli' },
  rice: { maxEc: 3.0, tolerance: 'O‘rta sezgir (yuvuvchi ekin)' },
  tomato: { maxEc: 2.5, tolerance: 'Sezgir' },
  maize: { maxEc: 1.7, tolerance: 'Sezgir' },
  orchard: { maxEc: 1.7, tolerance: 'Sezgir' },
  other: { maxEc: 2.5, tolerance: 'O‘rta sezgir' },
};

export interface LeachingCalculation {
  salinityLabel: string;
  salinityClass: 'ok' | 'mild' | 'moderate' | 'strong' | 'severe';
  cropThresholdEc: number;
  cropToleranceLabel: string;
  leachNormM3PerHa: number;
  totalLeachM3: number;
  depthMm: number;
  cycles: number;
  perCycleM3PerHa: number;
  drainageWarning: string | null;
  cropWarning: string | null;
  recommendations: string[];
}

export function calcLeachingPlan(params: {
  ecDsM: number;
  areaHa: number;
  crop: CropType;
  texture: SoilTexture;
  groundwaterDepthM: number;
}): LeachingCalculation {
  const ec = Math.max(0, Number(params.ecDsM) || 0);
  const area = Math.max(0.01, Number(params.areaHa) || 1);
  const cropInfo = CROP_EC_THRESHOLD[params.crop] || CROP_EC_THRESHOLD.other;

  let salinityLabel = 'Sho‘rlanmagan';
  let salinityClass: LeachingCalculation['salinityClass'] = 'ok';
  let baseNorm = 0;

  if (ec < 2) {
    salinityLabel = 'Sho‘rlanmagan';
    salinityClass = 'ok';
    baseNorm = 0;
  } else if (ec < 4) {
    salinityLabel = 'Kuchsiz sho‘rlangan';
    salinityClass = 'mild';
    baseNorm = 1200 + (ec - 2) * 350;
  } else if (ec < 8) {
    salinityLabel = 'O‘rtacha sho‘rlangan';
    salinityClass = 'moderate';
    baseNorm = 2000 + (ec - 4) * 420;
  } else if (ec < 16) {
    salinityLabel = 'Kuchli sho‘rlangan';
    salinityClass = 'strong';
    baseNorm = 3700 + (ec - 8) * 320;
  } else {
    salinityLabel = 'O‘ta kuchli (sho‘rxok)';
    salinityClass = 'severe';
    baseNorm = 6300 + Math.min(2000, (ec - 16) * 200);
  }

  // Tuproq mexanik tarkibiga ko'ra koeffitsiyent (og'ir tuproqda yuvish qiyinroq)
  const textureFactor = params.texture === 'sandy' ? 0.85 : params.texture === 'clay' ? 1.25 : 1.0;
  const leachNormM3PerHa = Math.round((baseNorm * textureFactor) / 50) * 50;
  const totalLeachM3 = Math.round(leachNormM3PerHa * area);
  const depthMm = Math.round(leachNormM3PerHa / 10);

  const cycles =
    leachNormM3PerHa === 0 ? 0 : leachNormM3PerHa <= 2000 ? 1 : leachNormM3PerHa <= 4200 ? 2 : 3;
  const perCycleM3PerHa = cycles > 0 ? Math.round(leachNormM3PerHa / cycles) : 0;

  const drainageWarning =
    params.groundwaterDepthM < 1.5 && leachNormM3PerHa > 0
      ? `Sizot suvlari yuzaga yaqin (${params.groundwaterDepthM} m). Yuvishdan oldin zovur-drenaj tarmoqlarini tozalang, aks holda ikkilamchi sho‘rlanish kuchayadi.`
      : null;

  const cropWarning =
    ec > cropInfo.maxEc
      ? `${CROP_NAMES[params.crop]} uchun xavfsiz chegara ${cropInfo.maxEc} dS/m. Hozirgi ${ec.toFixed(1)} dS/m ko‘rsatkichda hosil 20–50% kamayishi mumkin — yuvish zarur.`
      : null;

  const recommendations: string[] = [];
  if (leachNormM3PerHa === 0) {
    recommendations.push('Sho‘r yuvish talab etilmaydi. Oddiy nam to‘plovchi sug‘orish yetarli.');
  } else {
    recommendations.push(
      `Maydonni tekislab (lazerli tekislash), ${cycles} marta bo‘lib, har safar ~${perCycleM3PerHa.toLocaleString('uz-UZ')} m³/ga dan yuvish tavsiya etiladi.`
    );
    recommendations.push(
      'Sho‘r yuvishni kech kuzda yoki qish-erta bahorda (tuproq +5°C dan yuqori bo‘lganda) o‘tkazish eng samarali.'
    );
    if (params.texture === 'clay') {
      recommendations.push(
        'Og‘ir soz tuproqda chuqur yumshatish (chizellash) va fosforli-organik o‘g‘it qo‘shish tuz chiqishini tezlashtiradi.'
      );
    }
  }

  return {
    salinityLabel,
    salinityClass,
    cropThresholdEc: cropInfo.maxEc,
    cropToleranceLabel: cropInfo.tolerance,
    leachNormM3PerHa,
    totalLeachM3,
    depthMm,
    cycles,
    perCycleM3PerHa,
    drainageWarning,
    cropWarning,
    recommendations,
  };
}

// ---------------------------------------------------------------------------
// 2. NPK o'g'itlash me'yori va real o'g'itlarga o'tkazish
// ---------------------------------------------------------------------------

// O'zbekiston sharoitida 1 tonna hosil uchun taxminiy sof ozuqa ehtiyoji (kg)
const CROP_BASE_NPK_PER_TON: Record<CropType, { n: number; p: number; k: number; defaultYield: number }> = {
  wheat: { n: 26, p: 11, k: 18, defaultYield: 6.0 },
  cotton: { n: 45, p: 28, k: 30, defaultYield: 4.0 },
  maize: { n: 24, p: 10, k: 20, defaultYield: 8.5 },
  tomato: { n: 3.2, p: 1.4, k: 4.2, defaultYield: 50 },
  rice: { n: 22, p: 10, k: 18, defaultYield: 6.0 },
  orchard: { n: 6.5, p: 3.0, k: 7.5, defaultYield: 22 },
  other: { n: 20, p: 10, k: 16, defaultYield: 5.0 },
};

const STAGE_NPK_SHARE: Record<GrowthStage, { n: number; p: number; k: number; tip: string }> = {
  initial: {
    n: 0.2,
    p: 0.55,
    k: 0.35,
    tip: 'Ildiz tizimi shakllanishi uchun fosfor va start azot muhim.',
  },
  development: {
    n: 0.4,
    p: 0.25,
    k: 0.25,
    tip: 'Vegetativ o‘sish davrida azotga talab keskin oshadi.',
  },
  mid: {
    n: 0.3,
    p: 0.15,
    k: 0.25,
    tip: 'Gullash va hosil tugishda muvozanatli azot + kaliy hosil sifatini oshiradi.',
  },
  late: {
    n: 0.1,
    p: 0.05,
    k: 0.15,
    tip: 'Pishish davrida azotni kamaytirib, kaliyga urg‘u bering.',
  },
};

export interface NpkCalculation {
  pureNPerHa: number;
  purePPerHa: number;
  pureKPerHa: number;
  ureaKgPerHa: number; // Karbamid 46% N
  nitrateKgPerHa: number; // Ammiakli selitra 34% N
  ammophosKgPerHa: number; // Ammofos 52% P2O5 (12% N qo'shiladi)
  potashKgPerHa: number; // Kaliy xlorid 60% K2O
  totalUreaKg: number;
  totalAmmophosKg: number;
  totalPotashKg: number;
  bagsUrea: number;
  bagsAmmophos: number;
  bagsPotash: number;
  fertigationSavingKg: number;
  stageTip: string;
}

export function getDefaultTargetYield(crop: CropType): number {
  return CROP_BASE_NPK_PER_TON[crop]?.defaultYield ?? 5;
}

export function calcNpkPlan(params: {
  crop: CropType;
  areaHa: number;
  stage: GrowthStage;
  targetYieldTPerHa: number;
  soilN: FertilityLevel;
  soilP: FertilityLevel;
  soilK: FertilityLevel;
  fertigation: boolean;
}): NpkCalculation {
  const area = Math.max(0.01, Number(params.areaHa) || 1);
  const base = CROP_BASE_NPK_PER_TON[params.crop] || CROP_BASE_NPK_PER_TON.other;
  const share = STAGE_NPK_SHARE[params.stage];
  const y = Math.max(0.5, Number(params.targetYieldTPerHa) || base.defaultYield);

  const fertMult = (lvl: FertilityLevel) => (lvl === 'low' ? 1.2 : lvl === 'high' ? 0.72 : 1.0);
  // Tomchilatib o'g'itlash (fertigatsiya) o'zlashtirishni ~22% oshiradi -> me'yorni tejaydi
  const methodFactor = params.fertigation ? 0.78 : 1.0;

  const seasonN = base.n * y * fertMult(params.soilN);
  const seasonP = base.p * y * fertMult(params.soilP);
  const seasonK = base.k * y * fertMult(params.soilK);

  const pureNPerHa = Math.round(seasonN * share.n * methodFactor);
  const purePPerHa = Math.round(seasonP * share.p * methodFactor);
  const pureKPerHa = Math.round(seasonK * share.k * methodFactor);

  // Ammofos (12% N, 52% P2O5) P ni qoplaydi va uning tarkibidagi 12% N ni ayiramiz
  const ammophosKgPerHa = Math.round(purePPerHa / 0.52);
  const nFromAmmophos = ammophosKgPerHa * 0.12;
  const remainingN = Math.max(0, pureNPerHa - nFromAmmophos);

  const ureaKgPerHa = Math.round(remainingN / 0.46);
  const nitrateKgPerHa = Math.round(remainingN / 0.34);
  const potashKgPerHa = Math.round(pureKPerHa / 0.6);

  const totalUreaKg = Math.round(ureaKgPerHa * area);
  const totalAmmophosKg = Math.round(ammophosKgPerHa * area);
  const totalPotashKg = Math.round(potashKgPerHa * area);

  const traditionalTotal = Math.round(
    ((seasonN * share.n) / 0.46 + (seasonP * share.p) / 0.52 + (seasonK * share.k) / 0.6) * area
  );
  const fertigationSavingKg = params.fertigation
    ? Math.max(0, traditionalTotal - (totalUreaKg + totalAmmophosKg + totalPotashKg))
    : 0;

  return {
    pureNPerHa,
    purePPerHa,
    pureKPerHa,
    ureaKgPerHa,
    nitrateKgPerHa,
    ammophosKgPerHa,
    potashKgPerHa,
    totalUreaKg,
    totalAmmophosKg,
    totalPotashKg,
    bagsUrea: Math.ceil(totalUreaKg / 50),
    bagsAmmophos: Math.ceil(totalAmmophosKg / 50),
    bagsPotash: Math.ceil(totalPotashKg / 50),
    fertigationSavingKg,
    stageTip: share.tip,
  };
}

// ---------------------------------------------------------------------------
// 3. Suv tanqisligi va navbatli sug'orish ustuvorlik algoritmi
// ---------------------------------------------------------------------------

// FAO Ky (hosilning suv tanqisligiga sezgirligi)
const STAGE_SENSITIVITY_KY: Record<GrowthStage, number> = {
  initial: 0.75,
  development: 1.0,
  mid: 1.35, // Gullash / hosil tugish eng kritik davr!
  late: 0.55,
};

const CROP_PRIORITY_WEIGHT: Record<CropType, number> = {
  tomato: 1.35,
  orchard: 1.25,
  rice: 1.2,
  cotton: 1.15,
  maize: 1.05,
  wheat: 1.0,
  other: 0.95,
};

export interface DeficitFieldInput {
  field: Field;
  stage: GrowthStage;
  fullDemandMm: number;
}

export interface DeficitAllocationItem {
  field: Field;
  stage: GrowthStage;
  moisture: number | null;
  priorityScore: number;
  priorityTier: 1 | 2 | 3;
  priorityLabel: string;
  fullDemandM3: number;
  allocatedM3: number;
  allocatedMm: number;
  satisfactionPct: number;
  advice: string;
}

export function calcDeficitAllocation(params: {
  items: DeficitFieldInput[];
  sensors: SensorReading[];
  availableRatioPct: number; // masalan, 65% (35% suv taqchilligi)
  customCapM3?: number | null;
}): {
  totalFullM3: number;
  availableM3: number;
  deficitM3: number;
  rows: DeficitAllocationItem[];
} {
  const { items, sensors, availableRatioPct, customCapM3 } = params;
  if (items.length === 0) {
    return { totalFullM3: 0, availableM3: 0, deficitM3: 0, rows: [] };
  }

  const enriched = items.map((item) => {
    const s = getLatestSensor(sensors, item.field.id);
    const moisture = s ? s.moisture : null;
    const moistureStress =
      moisture === null ? 1.15 : moisture < 25 ? 1.55 : moisture < 38 ? 1.25 : moisture > 70 ? 0.45 : 0.95;
    const ky = STAGE_SENSITIVITY_KY[item.stage];
    const cw = CROP_PRIORITY_WEIGHT[item.field.crop] ?? 1.0;
    const score = Number((ky * cw * moistureStress * 100).toFixed(0));
    const fullM3 = Math.round(item.fullDemandMm * (Number(item.field.area) || 0) * 10);
    return { ...item, moisture, score, fullM3 };
  });

  const totalFullM3 = enriched.reduce((sum, x) => sum + x.fullM3, 0);
  const ratio = Math.max(0.1, Math.min(1, availableRatioPct / 100));
  const availableM3 =
    customCapM3 && customCapM3 > 0 ? Math.min(totalFullM3, customCapM3) : Math.round(totalFullM3 * ratio);
  const deficitM3 = Math.max(0, totalFullM3 - availableM3);

  // Tartib: eng yuqori ustuvorlikdan boshlab
  const sorted = enriched.slice().sort((a, b) => b.score - a.score);

  // Suvni bosqichma-bosqich taqsimlash:
  // 1-navbat (eng kritik) dalalarga 85-100%, 2-navbatga qoldiqdan, 3-navbatga tejash
  let remaining = availableM3;
  const rows: DeficitAllocationItem[] = sorted.map((item, idx) => {
    const rankShare = sorted.length;
    const tier: 1 | 2 | 3 =
      item.score >= 145 || idx === 0
        ? 1
        : item.score >= 100 || idx < Math.ceil(rankShare * 0.66)
        ? 2
        : 3;

    const targetRatio =
      availableM3 >= totalFullM3
        ? 1
        : tier === 1
        ? Math.min(1, ratio + 0.22)
        : tier === 2
        ? ratio
        : Math.max(0.25, ratio - 0.25);

    const desired = Math.round(item.fullM3 * targetRatio);
    const allocatedM3 = Math.min(remaining, Math.min(item.fullM3, desired));
    remaining = Math.max(0, remaining - allocatedM3);

    return {
      field: item.field,
      stage: item.stage,
      moisture: item.moisture,
      priorityScore: item.score,
      priorityTier: tier,
      priorityLabel:
        tier === 1 ? '1-navbat (Shoshilinch)' : tier === 2 ? '2-navbat (O‘rtacha)' : '3-navbat (Kechiktirish mumkin)',
      fullDemandM3: item.fullM3,
      allocatedM3,
      allocatedMm: 0,
      satisfactionPct: 0,
      advice: '',
    };
  });

  // Agar ortiqcha qoldiq suv qolgan bo'lsa, 2 va 3-navbatlarga qo'shimcha taqsimlash
  if (remaining > 0) {
    for (const r of rows) {
      if (remaining <= 0) break;
      const room = r.fullDemandM3 - r.allocatedM3;
      if (room > 0) {
        const extra = Math.min(room, remaining);
        r.allocatedM3 += extra;
        remaining -= extra;
      }
    }
  }

  for (const r of rows) {
    const area = Math.max(0.01, Number(r.field.area) || 1);
    r.allocatedMm = Number((r.allocatedM3 / (area * 10)).toFixed(1));
    r.satisfactionPct = r.fullDemandM3 > 0 ? Math.round((r.allocatedM3 / r.fullDemandM3) * 100) : 100;
    if (r.priorityTier === 1) {
      r.advice = 'Hosil tugish/namlik tanqisligi sabab birinchi navbatda tungi yoki erta tonggi sug‘oring.';
    } else if (r.priorityTier === 2) {
      r.advice = 'Me’yoriy navbatda egat oralatib (har ikkinchi egatdan) sug‘orish tavsiya etiladi.';
    } else {
      r.advice = 'Suv tanqisligida kechiktirish yoki nam saqlovchi kultivatsiya bilan ushlab turish mumkin.';
    }
  }

  return { totalFullM3, availableM3, deficitM3, rows };
}

// ---------------------------------------------------------------------------
// 4. Tomchilatib sug'orish ROI + Davlat subsidiyasi + 1 ga foyda
// ---------------------------------------------------------------------------

export function calcDripRoi(params: {
  areaHa: number;
  capexPerHaMln: number; // mln so'm/ga (masalan 24)
  subsidyPerHaMln: number; // mln so'm/ga (masalan 12)
  waterSavedM3PerHaYr: number; // m3/ga/yil
  pumpCostPerM3Uzs: number; // so'm/m3 (elektr/dizel)
  fertSavedPct: number; // %
  baseFertSpendPerHaMln: number; // mln so'm/ga
  extraYieldRevenuePerHaMln: number; // mln so'm/ga
}) {
  const area = Math.max(0.1, params.areaHa);
  const grossCapexUzs = params.capexPerHaMln * 1_000_000 * area;
  const subsidyUzs = Math.min(grossCapexUzs, params.subsidyPerHaMln * 1_000_000 * area);
  const netFarmerCapexUzs = Math.max(0, grossCapexUzs - subsidyUzs);

  const waterMoneySavedYr = params.waterSavedM3PerHaYr * params.pumpCostPerM3Uzs * area;
  const fertMoneySavedYr =
    (params.baseFertSpendPerHaMln * 1_000_000 * (params.fertSavedPct / 100)) * area;
  const yieldBonusYr = params.extraYieldRevenuePerHaMln * 1_000_000 * area;

  const annualBenefitUzs = waterMoneySavedYr + fertMoneySavedYr + yieldBonusYr;
  const roiYears = annualBenefitUzs > 0 ? netFarmerCapexUzs / annualBenefitUzs : 0;
  const roiMonths = annualBenefitUzs > 0 ? Math.max(1, Math.round(roiYears * 12)) : null;
  const threeYearNetProfitUzs = annualBenefitUzs * 3 - netFarmerCapexUzs;

  return {
    grossCapexUzs,
    subsidyUzs,
    netFarmerCapexUzs,
    waterMoneySavedYr,
    fertMoneySavedYr,
    yieldBonusYr,
    annualBenefitUzs,
    roiMonths,
    threeYearNetProfitUzs,
  };
}

// ---------------------------------------------------------------------------
// 5. Sovuq urishi (ayoz), Garmsel va Shamol xavflari tahlili
// ---------------------------------------------------------------------------

export interface WeatherHazard {
  id: string;
  kind: 'frost' | 'garmsel' | 'wind';
  severity: 'high' | 'medium';
  title: string;
  whenLabel: string;
  detail: string;
  actions: string[];
}

export function analyzeWeatherHazards(weather: WeatherResponse | null): WeatherHazard[] {
  if (!weather) return [];
  const hazards: WeatherHazard[] = [];
  const daily = weather.daily;
  const hourly = weather.hourly;

  // 1) Ayoz (sovuq urishi) tekshiruvi — kelgusi 7 kun
  if (daily?.time && daily.temperature_2m_min) {
    const frostIdx = daily.temperature_2m_min.findIndex((t) => Number(t) <= 2);
    if (frostIdx !== -1) {
      const minT = Number(daily.temperature_2m_min[frostIdx]);
      const dayLabel = new Date(daily.time[frostIdx]).toLocaleDateString('uz-UZ', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
      });
      // Aniq soatni 48 soatlik hourly dan tekshirish
      let exactHourNote = '';
      if (hourly?.time && hourly.temperature_2m) {
        const hitIdx = hourly.temperature_2m.findIndex(
          (t, i) => i < 48 && Number(t) <= 2
        );
        if (hitIdx !== -1) {
          exactHourNote = ` (${hourly.time[hitIdx].slice(11, 16)} atrofida)`;
        }
      }
      hazards.push({
        id: 'hazard-frost',
        kind: 'frost',
        severity: minT <= 0 ? 'high' : 'medium',
        title: minT <= 0 ? `Sovuq urishi (Ayoz) xavfi: ${minT.toFixed(1)}°C` : `Erta tonggi salqin xavfi: ${minT.toFixed(1)}°C`,
        whenLabel: `${dayLabel}${exactHourNote}`,
        detail:
          minT <= 0
            ? 'Mevali daraxt gullari, ertagi sabzavot va nihollar muzlash xavfi ostida.'
            : 'Yopiq bo‘lmagan nihollar va issiqliksevar ekinlar uchun stress ehtimoli bor.',
        actions: [
          'Kechqurun (quyosh botishidan oldin) yengil namlovchi sug‘orish qiling — nam tuproq issiqlikni ushlab turadi.',
          'Bog‘ va sabzavot qatorlarida tutatish (xashak/shox-shabba) yoki agro-tola bilan yopishni tayyorlang.',
          'Sovuqdan oldin azotli o‘g‘it bermang; barg hujayrasini mustahkamlash uchun kaliyli oziqlantirish foydali.',
        ],
      });
    }
  }

  // 2) Garmsel (issiq quruq shamol) tekshiruvi
  if (daily?.time && daily.temperature_2m_max) {
    const garmselIdx = daily.temperature_2m_max.findIndex((t, i) => {
      const wind = Number(daily.wind_speed_10m_max?.[i] ?? weather.current.wind_speed_10m ?? 0);
      return Number(t) >= 36 && wind >= 18;
    });
    const hotCur =
      weather.current.temperature_2m >= 36 &&
      (weather.current.relative_humidity_2m <= 28 || weather.current.wind_speed_10m >= 18);

    if (garmselIdx !== -1 || hotCur) {
      const idx = garmselIdx !== -1 ? garmselIdx : 0;
      const maxT = Number(daily.temperature_2m_max[idx] ?? weather.current.temperature_2m);
      const windMax = Number(daily.wind_speed_10m_max?.[idx] ?? weather.current.wind_speed_10m);
      const dayLabel = daily.time[idx]
        ? new Date(daily.time[idx]).toLocaleDateString('uz-UZ', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
          })
        : 'Bugun';
      hazards.push({
        id: 'hazard-garmsel',
        kind: 'garmsel',
        severity: maxT >= 39 ? 'high' : 'medium',
        title: `Garmsel (issiq quruq shamol) xavfi: ${Math.round(maxT)}°C · ${Math.round(windMax)} km/s`,
        whenLabel: dayLabel,
        detail: 'Yuqori harorat va quruq shamol gullashni to‘kishi va bug‘lanishni keskin oshirishi mumkin.',
        actions: [
          'Sug‘orishni faqat kechqurun (19:00 dan keyin) yoki erta tongda (07:00 gacha) o‘tkazing.',
          'Kunduzi quyosh tik payti yomg‘irlatib sug‘orish va bargdan purkashni to‘xtating (barg kuyishi mumkin).',
          'Tuproq namini saqlash uchun egatlar orasini mulchalash yoki yuzaki yumshatish qiling.',
        ],
      });
    }
  }

  // 3) Kuchli shamol / chang bo'roni
  if (daily?.time && daily.wind_speed_10m_max) {
    const wIdx = daily.wind_speed_10m_max.findIndex((w) => Number(w) >= 35);
    if (wIdx !== -1) {
      const wVal = Number(daily.wind_speed_10m_max[wIdx]);
      const dayLabel = new Date(daily.time[wIdx]).toLocaleDateString('uz-UZ', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
      });
      hazards.push({
        id: 'hazard-wind',
        kind: 'wind',
        severity: wVal >= 45 ? 'high' : 'medium',
        title: `Kuchli shamol xavfi: ${Math.round(wVal)} km/s`,
        whenLabel: dayLabel,
        detail: 'Issiqxona plyonkalari, purkagichlar va yosh ko‘chatlar uchun mexanik xavf.',
        actions: [
          'Issiqxona tirqishlari va plyonka mahkamlagichlarini shamoldan oldin tekshiring.',
          'Yomg‘irlatib sug‘orishda shamol suvni uchirib ketmasligi uchun purkashni kechiktiring.',
        ],
      });
    }
  }

  return hazards;
}
