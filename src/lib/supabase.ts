import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { WorkspaceData } from '../types';

export const SUPABASE_URL = 'https://hpdghlyntmwsnfsbnovy.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_ryy4C5srKRJFscJP4w60eA_Et_2P2Nc';

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (client) return client;
  try {
    if (
      SUPABASE_URL.startsWith('https://') &&
      SUPABASE_PUBLISHABLE_KEY &&
      !SUPABASE_PUBLISHABLE_KEY.includes('YOUR_')
    ) {
      client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    }
  } catch (err) {
    console.warn('Supabase initialization warning:', err);
  }
  return client;
}

export function createEmptyWorkspace(name = 'Fermer'): WorkspaceData {
  return {
    farms: [],
    fields: [],
    sensors: [],
    schedules: [],
    waterLogs: [],
    calcRuns: [],
    observations: [],
    diagnoses: [],
    salinityRecords: [],
    npkRecords: [],
    waterRotations: [],
    economicPlans: [],
    agroTasks: [],
    pumpExpenses: [],
    rotationPlans: [],
    voiceDiaryLogs: [],
    profile: { name, role: 'admin' },
    selectedFarmId: null,
  };
}

export function createDemoWorkspace(): WorkspaceData {
  const now = new Date();
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000).toISOString();
  const daysAhead = (n: number) => new Date(now.getTime() + n * 86400000).toISOString();
  const farmId = 'demo-farm-tomchiaql';
  const wheatId = 'demo-field-wheat';
  const cottonId = 'demo-field-cotton';
  const tomatoId = 'demo-field-tomato';

  return {
    farms: [
      {
        id: farmId,
        name: 'NAMOYISH XO‘JALIGI',
        location: 'Shartli namoyish nuqtasi — Toshkent viloyati',
        lat: 41.2995,
        lon: 69.2401,
        createdAt: daysAgo(10),
      },
    ],
    fields: [
      {
        id: wheatId,
        farmId,
        name: 'Bug‘doy maydoni A',
        crop: 'wheat',
        area: 2.4,
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [69.234, 41.302],
              [69.238, 41.302],
              [69.238, 41.299],
              [69.234, 41.299],
              [69.234, 41.302],
            ],
          ],
        },
        createdAt: daysAgo(8),
      },
      {
        id: cottonId,
        farmId,
        name: 'Paxta maydoni B',
        crop: 'cotton',
        area: 1.8,
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [69.239, 41.302],
              [69.243, 41.302],
              [69.243, 41.2995],
              [69.239, 41.2995],
              [69.239, 41.302],
            ],
          ],
        },
        createdAt: daysAgo(7),
      },
      {
        id: tomatoId,
        farmId,
        name: 'Pomidor maydoni C',
        crop: 'tomato',
        area: 0.6,
        geometry: null,
        createdAt: daysAgo(6),
      },
    ],
    sensors: [
      {
        id: 'demo-sensor-wheat',
        farmId,
        fieldId: wheatId,
        moisture: 34,
        soilTemp: 18,
        createdAt: daysAgo(0),
        source: 'demo-example',
      },
      {
        id: 'demo-sensor-cotton',
        farmId,
        fieldId: cottonId,
        moisture: 23,
        soilTemp: 20,
        createdAt: daysAgo(0),
        source: 'demo-example',
      },
      {
        id: 'demo-sensor-tomato',
        farmId,
        fieldId: tomatoId,
        moisture: 57,
        soilTemp: 19,
        createdAt: daysAgo(0),
        source: 'demo-example',
      },
    ],
    schedules: [
      {
        id: 'demo-schedule-1',
        farmId,
        fieldId: cottonId,
        mm: 18,
        liters: 324000,
        when: daysAhead(1),
        status: 'planned',
      },
      {
        id: 'demo-schedule-2',
        farmId,
        fieldId: wheatId,
        mm: 12,
        liters: 288000,
        when: daysAgo(2),
        status: 'done',
      },
    ],
    waterLogs: [
      {
        id: 'demo-water-1',
        farmId,
        fieldId: wheatId,
        liters: 288000,
        date: daysAgo(2),
        source: 'Namoyish misoli',
      },
      {
        id: 'demo-water-2',
        farmId,
        fieldId: tomatoId,
        liters: 54000,
        date: daysAgo(0),
        source: 'Namoyish misoli',
      },
    ],
    calcRuns: [
      {
        id: 'demo-calc-1',
        farmId,
        fieldId: tomatoId,
        fieldName: 'Pomidor maydoni C',
        crop: 'tomato',
        area: 0.6,
        et0: 4.5,
        kc: 1.15,
        rain: 1,
        efficiency: 85,
        etc: 5.175,
        net: 4.175,
        grossMm: 4.9117647,
        volumeM3: 29.470588,
        liters: 29470.588,
        baselineM3: 38,
        deltaM3: 8.529412,
        potentialSavingM3: 8.529412,
        createdAt: daysAgo(0),
        isDemo: true,
      },
    ],
    observations: [],
    diagnoses: [],
    salinityRecords: [
      {
        id: 'demo-salinity-1',
        farmId,
        fieldId: cottonId,
        fieldName: 'Paxta maydoni B',
        crop: 'cotton',
        area: 1.8,
        ecDsM: 5.4,
        texture: 'loam',
        groundwaterDepthM: 2.1,
        leachNormM3PerHa: 2450,
        totalLeachM3: 4410,
        cycles: 2,
        salinityLabel: 'O‘rtacha sho‘rlangan',
        createdAt: daysAgo(1),
      },
    ],
    npkRecords: [
      {
        id: 'demo-npk-1',
        farmId,
        fieldId: wheatId,
        fieldName: 'Bug‘doy maydoni A',
        crop: 'wheat',
        area: 2.4,
        stage: 'development',
        targetYieldTPerHa: 6,
        fertigation: true,
        pureNPerHa: 54,
        purePPerHa: 18,
        pureKPerHa: 15,
        totalUreaKg: 282,
        totalAmmophosKg: 83,
        totalPotashKg: 60,
        createdAt: daysAgo(1),
      },
    ],
    waterRotations: [
      {
        id: 'demo-rotation-1',
        farmId,
        canalName: 'Bo‘zsuv tarmoq ariq №3',
        intervalDays: 10,
        nextTurnDate: daysAhead(2).slice(0, 10),
        limitPercent: 75,
        notes: 'Suv navbati ertalab 06:00 da ochiladi, 25% tanqislik sharoitida.',
        createdAt: daysAgo(2),
      },
    ],
    economicPlans: [
      {
        id: 'demo-econ-1',
        farmId,
        fieldId: tomatoId,
        fieldName: 'Pomidor maydoni C',
        crop: 'tomato',
        area: 0.6,
        targetYieldTPerHa: 50,
        marketPricePerKg: 3500,
        totalCostUzs: 39000000,
        revenueUzs: 105000000,
        netProfitUzs: 66000000,
        subsidyUzs: 7200000,
        roiMonths: 11,
        createdAt: daysAgo(1),
      },
    ],
    agroTasks: [
      {
        id: 'demo-task-1',
        farmId,
        fieldId: cottonId,
        fieldName: 'Paxta maydoni B',
        crop: 'cotton',
        plantingDate: daysAgo(35).slice(0, 10),
        title: '1-oziqlantirish (azot) va qator oralig‘ini kultivatsiya qilish',
        stageLabel: 'Rivojlanish (30–40 kun)',
        dueDate: daysAhead(2).slice(0, 10),
        category: 'fertilizer',
        done: false,
        notes: 'Suv berishdan 1 kun oldin yoki fertigatsiya bilan',
      },
      {
        id: 'demo-task-2',
        farmId,
        fieldId: wheatId,
        fieldName: 'Bug‘doy maydoni A',
        crop: 'wheat',
        plantingDate: daysAgo(120).slice(0, 10),
        title: 'Boshoqlash davrida nazorat sug‘orishi',
        stageLabel: 'O‘rta mavsum',
        dueDate: daysAgo(2).slice(0, 10),
        category: 'irrigation',
        done: true,
        notes: '12 mm me’yorda sug‘orildi',
      },
    ],
    pumpExpenses: [
      {
        id: 'demo-pump-1',
        farmId,
        fieldId: cottonId,
        fieldName: 'Paxta maydoni B',
        areaHa: 1.8,
        pumpType: 'electric',
        hours: 10,
        ratePerHr: 15,
        unitPriceUzs: 900,
        waterVolumeM3: 324,
        totalCostUzs: 135000,
        costPerHaUzs: 75000,
        date: daysAgo(1).slice(0, 10),
        notes: '15 kVt elektr nasos · 10 soatlik sug‘orish',
      },
    ],
    rotationPlans: [],
    voiceDiaryLogs: [
      {
        id: 'demo-voice-1',
        farmId,
        rawText: 'Bug‘doy maydoni A da namlik 34%, harorat 18 daraja.',
        summary: 'Bug‘doy maydoni A: namlik 34%, harorat 18°C saqlandi.',
        actionsCount: 1,
        createdAt: daysAgo(0),
      },
    ],
    profile: { name: 'Hakamlar uchun namoyish', role: 'viewer' },
    selectedFarmId: farmId,
  };
}

export function getStorageKey(mode: 'demo' | 'local' | 'supabase', userId?: string): string {
  if (mode === 'demo') return 'tomchiaql_demo_data';
  if (mode === 'local') return 'tomchiaql_local_workspace';
  return `tomchiaql_data_${userId || 'guest'}`;
}

function normalizeWorkspace(raw: Partial<WorkspaceData> | null, fallbackName = 'Fermer'): WorkspaceData {
  const empty = createEmptyWorkspace(fallbackName);
  const merged: WorkspaceData = {
    ...empty,
    ...(raw || {}),
    profile: { ...empty.profile, ...(raw?.profile || {}) },
  };
  if (!Array.isArray(merged.farms)) merged.farms = [];
  if (!Array.isArray(merged.fields)) merged.fields = [];
  if (!Array.isArray(merged.sensors)) merged.sensors = [];
  if (!Array.isArray(merged.schedules)) merged.schedules = [];
  if (!Array.isArray(merged.waterLogs)) merged.waterLogs = [];
  if (!Array.isArray(merged.calcRuns)) merged.calcRuns = [];
  if (!Array.isArray(merged.observations)) merged.observations = [];
  if (!Array.isArray(merged.diagnoses)) merged.diagnoses = [];
  if (!Array.isArray(merged.salinityRecords)) merged.salinityRecords = [];
  if (!Array.isArray(merged.npkRecords)) merged.npkRecords = [];
  if (!Array.isArray(merged.waterRotations)) merged.waterRotations = [];
  if (!Array.isArray(merged.economicPlans)) merged.economicPlans = [];
  if (!Array.isArray(merged.agroTasks)) merged.agroTasks = [];
  if (!Array.isArray(merged.pumpExpenses)) merged.pumpExpenses = [];
  if (!Array.isArray(merged.rotationPlans)) merged.rotationPlans = [];
  if (!Array.isArray(merged.voiceDiaryLogs)) merged.voiceDiaryLogs = [];
  if (!merged.farms.some((f) => f.id === merged.selectedFarmId)) {
    merged.selectedFarmId = merged.farms[0]?.id ?? null;
  }
  return merged;
}

export async function loadWorkspace(
  mode: 'demo' | 'local' | 'supabase',
  user: User | null
): Promise<WorkspaceData> {
  if (mode === 'demo') {
    try {
      const saved = JSON.parse(localStorage.getItem(getStorageKey('demo')) || 'null');
      if (saved && Array.isArray(saved.farms) && saved.farms.length > 0) {
        return normalizeWorkspace(saved, 'Hakamlar uchun namoyish');
      }
    } catch {
      // ignore parse error
    }
    return createDemoWorkspace();
  }

  if (mode === 'supabase' && user?.id) {
    const sb = getSupabase();
    if (sb) {
      try {
        const { data: row, error } = await sb
          .from('tomchiaql_workspaces')
          .select('workspace')
          .eq('user_id', user.id)
          .maybeSingle();
        if (!error && row?.workspace) {
          return normalizeWorkspace(
            row.workspace as Partial<WorkspaceData>,
            user.user_metadata?.full_name || user.email || 'Fermer'
          );
        }
      } catch (err) {
        console.warn('Supabase workspace read fallback:', err);
      }
    }
  }

  const key = getStorageKey(mode, user?.id);
  try {
    const localRaw = JSON.parse(localStorage.getItem(key) || 'null');
    if (localRaw) {
      return normalizeWorkspace(
        localRaw,
        user?.user_metadata?.full_name || user?.email || 'Fermer'
      );
    }
  } catch {
    // ignore
  }

  return createEmptyWorkspace(user?.user_metadata?.full_name || user?.email || 'Fermer');
}

export async function saveWorkspace(
  workspace: WorkspaceData,
  mode: 'demo' | 'local' | 'supabase',
  user: User | null
): Promise<{ cloudError?: string }> {
  const key = getStorageKey(mode, user?.id);
  try {
    localStorage.setItem(key, JSON.stringify(workspace));
  } catch (err) {
    console.warn('localStorage write failed:', err);
  }

  if (mode === 'supabase' && user?.id) {
    const sb = getSupabase();
    if (sb) {
      try {
        const { error } = await sb
          .from('tomchiaql_workspaces')
          .upsert(
            {
              user_id: user.id,
              workspace,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          );
        if (error) {
          return { cloudError: error.message };
        }
      } catch (err) {
        return { cloudError: err instanceof Error ? err.message : 'Bulutga saqlash xatosi' };
      }
    }
  }
  return {};
}
