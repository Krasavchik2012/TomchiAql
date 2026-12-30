export type CropType =
  | 'wheat'
  | 'cotton'
  | 'maize'
  | 'tomato'
  | 'rice'
  | 'orchard'
  | 'other';

export type GrowthStage = 'initial' | 'development' | 'mid' | 'late';

export type ViewId =
  | 'dashboard'
  | 'farms'
  | 'fields'
  | 'map'
  | 'sensors'
  | 'irrigation'
  | 'planner'
  | 'calendar'
  | 'deficit'
  | 'agronomy'
  | 'economics'
  | 'impact'
  | 'weather'
  | 'monitor'
  | 'diagnosis'
  | 'assistant'
  | 'chat'
  | 'library'
  | 'learning'
  | 'reports'
  | 'settings'
  | 'voiceDiary'
  | 'simulator'
  | 'rotation'
  | 'exchange'
  | 'presentation';

export interface GeoPolygon {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][];
}

export interface Farm {
  id: string;
  name: string;
  location: string;
  lat: number;
  lon: number;
  createdAt: string;
}

export interface Field {
  id: string;
  farmId: string;
  name: string;
  crop: CropType;
  area: number;
  geometry: GeoPolygon | null;
  createdAt: string;
}

export interface SensorReading {
  id: string;
  farmId: string;
  fieldId: string;
  moisture: number;
  soilTemp: number;
  createdAt: string;
  source: 'manual' | 'demo-example';
}

export interface IrrigationSchedule {
  id: string;
  farmId: string;
  fieldId: string;
  mm: number;
  liters: number;
  when: string;
  status: 'planned' | 'done';
}

export interface WaterLog {
  id: string;
  farmId: string;
  fieldId: string;
  liters: number;
  date: string;
  source: string;
}

export interface CalcRun {
  id: string;
  farmId: string;
  fieldId: string;
  fieldName: string;
  crop: CropType;
  area: number;
  et0: number;
  kc: number;
  rain: number;
  efficiency: number;
  etc: number;
  net: number;
  grossMm: number;
  volumeM3: number;
  liters: number;
  baselineM3: number | null;
  potentialSavingM3: number | null;
  deltaM3: number | null;
  createdAt: string;
  isDemo?: boolean;
}

export interface Observation {
  id: string;
  farmId: string;
  fieldId: string;
  note: string;
  createdAt: string;
  mediaKey: string | null;
  mediaName: string;
  mediaType: string;
}

export interface DiagnosisResult {
  summaryTitle: string;
  visualObservations: string;
  possibleCauses: string[];
  safeActions: string[];
  confidenceNote: string;
  agronomistWarning: string;
}

export interface DiagnosisRecord {
  id: string;
  farmId: string;
  crop: string;
  symptoms: string;
  summary: string;
  structured?: DiagnosisResult;
  createdAt: string;
}

export type SoilTexture = 'sandy' | 'loam' | 'clay';
export type FertilityLevel = 'low' | 'medium' | 'high';

export interface SalinityRecord {
  id: string;
  farmId: string;
  fieldId: string;
  fieldName: string;
  crop: CropType;
  area: number;
  ecDsM: number;
  texture: SoilTexture;
  groundwaterDepthM: number;
  leachNormM3PerHa: number;
  totalLeachM3: number;
  cycles: number;
  salinityLabel: string;
  createdAt: string;
}

export interface NpkRecord {
  id: string;
  farmId: string;
  fieldId: string;
  fieldName: string;
  crop: CropType;
  area: number;
  stage: GrowthStage;
  targetYieldTPerHa: number;
  fertigation: boolean;
  pureNPerHa: number;
  purePPerHa: number;
  pureKPerHa: number;
  totalUreaKg: number;
  totalAmmophosKg: number;
  totalPotashKg: number;
  createdAt: string;
}

export interface WaterRotation {
  id: string;
  farmId: string;
  canalName: string;
  intervalDays: number;
  nextTurnDate: string;
  limitPercent: number;
  notes: string;
  createdAt: string;
}

export interface EconomicPlan {
  id: string;
  farmId: string;
  fieldId: string;
  fieldName: string;
  crop: CropType;
  area: number;
  targetYieldTPerHa: number;
  marketPricePerKg: number;
  totalCostUzs: number;
  revenueUzs: number;
  netProfitUzs: number;
  subsidyUzs: number;
  roiMonths: number | null;
  createdAt: string;
}

export type AgroTaskCategory = 'irrigation' | 'fertilizer' | 'cultivation' | 'protection' | 'harvest';

export interface AgroTask {
  id: string;
  farmId: string;
  fieldId: string;
  fieldName: string;
  crop: CropType;
  plantingDate: string;
  title: string;
  stageLabel: string;
  dueDate: string;
  category: AgroTaskCategory;
  done: boolean;
  notes: string;
}

export interface PumpExpenseLog {
  id: string;
  farmId: string;
  fieldId: string;
  fieldName: string;
  areaHa: number;
  pumpType: 'electric' | 'diesel';
  hours: number;
  ratePerHr: number;
  unitPriceUzs: number;
  waterVolumeM3: number;
  totalCostUzs: number;
  costPerHaUzs: number;
  date: string;
  notes: string;
}

export type RotationCropId =
  | 'wheat'
  | 'cotton'
  | 'maize'
  | 'tomato'
  | 'rice'
  | 'orchard'
  | 'mungbean'
  | 'alfalfa'
  | 'sunflower'
  | 'other';

export interface CropRotationYearPlan {
  year: number;
  crop: RotationCropId;
  reason: string;
}

export interface CropRotationPlan {
  id: string;
  farmId: string;
  fieldId: string;
  fieldName: string;
  areaHa: number;
  baseCrop: CropType;
  years: CropRotationYearPlan[];
  soilScoreDelta: number;
  fertilizerSavingPercent: number;
  waterSavingM3: number;
  updatedAt: string;
}

export interface VoiceDiaryEntry {
  id: string;
  farmId: string;
  rawText: string;
  summary: string;
  actionsCount: number;
  createdAt: string;
}

export interface WaterExchangeListing {
  id: string;
  kind: 'offer' | 'request' | 'swap';
  canalName: string;
  region: string;
  date: string;
  timeSlot: string;
  hours: number;
  authorName: string;
  contactNote: string;
  description: string;
  status: 'open' | 'reserved';
  reservedBy?: string;
  createdAt: string;
}

export type WaterIncidentType = 'canal_leak' | 'pipe_burst' | 'saline_seep' | 'waste';

export interface WaterIncidentReport {
  id: string;
  type: WaterIncidentType;
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  lat: number;
  lon: number;
  reporterName: string;
  status: 'open' | 'resolved';
  photoDataUrl?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface UserProfile {
  name: string;
  role: 'admin' | 'manager' | 'viewer';
}

export interface WorkspaceData {
  farms: Farm[];
  fields: Field[];
  sensors: SensorReading[];
  schedules: IrrigationSchedule[];
  waterLogs: WaterLog[];
  calcRuns: CalcRun[];
  observations: Observation[];
  diagnoses: DiagnosisRecord[];
  salinityRecords: SalinityRecord[];
  npkRecords: NpkRecord[];
  waterRotations: WaterRotation[];
  economicPlans: EconomicPlan[];
  agroTasks: AgroTask[];
  pumpExpenses: PumpExpenseLog[];
  rotationPlans: CropRotationPlan[];
  voiceDiaryLogs: VoiceDiaryEntry[];
  profile: UserProfile;
  selectedFarmId: string | null;
}

export interface WeatherResponse {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    precipitation: number;
    wind_speed_10m: number;
    weather_code?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    relative_humidity_2m?: number[];
    wind_speed_10m?: number[];
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
    precipitation_sum?: number[];
    wind_speed_10m_max?: number[];
    et0_fao_evapotranspiration?: number[];
  };
}

export interface BookItem {
  id: string;
  title: string;
  authors: string[];
  publishedDate: string;
  description: string;
  thumbnail: string | null;
  pdfLink: string | null;
  previewLink: string | null;
  buyLink: string | null;
  source: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  isError?: boolean;
}

export interface AdminSession {
  token: string;
  username: string;
  envManaged: boolean;
}

export interface TrackedUserRecord {
  clientId: string;
  supabaseUserId?: string;
  displayName: string;
  email: string;
  authMode: 'demo' | 'local' | 'supabase';
  farmCount: number;
  fieldCount: number;
  totalAreaHa: number;
  lastView: string;
  deviceLabel: string;
  firstSeenAt: string;
  lastSeenAt: string;
  heartbeatCount: number;
  status: 'active' | 'blocked';
  adminNote: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actor: string;
  target: string;
  details: string;
  createdAt: string;
}

export type AdminStorageMode = 'supabase' | 'supabase_needs_table' | 'local_file';

export interface AdminOverviewData {
  username: string;
  envManaged: boolean;
  storageMode: AdminStorageMode;
  supabaseRegisteredUsers: number;
  kpis: {
    totalUsers: number;
    onlineUsers: number;
    activeTodayUsers: number;
    blockedUsers: number;
    totalFarms: number;
    totalFields: number;
    totalAreaHa: number;
    totalAiCalls: number;
  };
  authBreakdown: {
    supabase: number;
    local: number;
    demo: number;
  };
  metrics: {
    aiAssistantCount: number;
    aiDiagnoseCount: number;
    aiTranscribeCount: number;
    aiTtsCount: number;
    weatherCount: number;
    geocodeCount: number;
    booksCount: number;
  };
  users: TrackedUserRecord[];
  auditLogs: AuditLogEntry[];
}

export interface DirectChatPeer {
  peerId: string;
  shortCode: string;
  displayName: string;
  authMode: 'demo' | 'local' | 'supabase';
  online: boolean;
  lastSeenAt: string;
  lastMessage: string;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface DirectMessage {
  id: string;
  conversationKey: string;
  senderId: string;
  recipientId: string;
  text: string;
  createdAt: string;
  readAt: string | null;
}

export interface ChatGroup {
  id: string;
  name: string;
  canalName: string;
  description: string;
  createdBy: string;
  createdAt: string;
  lastMessage: string;
  lastMessageAt: string | null;
  messageCount: number;
}

export interface ChatGroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderShortCode: string;
  text: string;
  isAnnouncement?: boolean;
  createdAt: string;
}

export const CROP_NAMES: Record<CropType, string> = {
  wheat: 'Bug‘doy',
  cotton: 'Paxta',
  maize: 'Makkajo‘xori',
  tomato: 'Pomidor',
  rice: 'Sholi',
  orchard: 'Bog‘',
  other: 'Boshqa',
};

export const CROP_NEED: Record<CropType, number> = {
  wheat: 3.5,
  cotton: 5,
  maize: 4,
  tomato: 4.5,
  rice: 7,
  orchard: 4,
  other: 4,
};

export const CROP_KC: Record<CropType, number> = {
  wheat: 1.15,
  cotton: 1.15,
  maize: 1.2,
  tomato: 1.15,
  rice: 1.2,
  orchard: 0.9,
  other: 1.0,
};

export const CROP_STAGE_KC: Record<CropType, Record<GrowthStage, number>> = {
  wheat: { initial: 0.35, development: 0.75, mid: 1.15, late: 0.45 },
  cotton: { initial: 0.35, development: 0.75, mid: 1.15, late: 0.7 },
  maize: { initial: 0.3, development: 0.8, mid: 1.2, late: 0.6 },
  tomato: { initial: 0.6, development: 0.88, mid: 1.15, late: 0.8 },
  rice: { initial: 1.05, development: 1.12, mid: 1.2, late: 0.9 },
  orchard: { initial: 0.5, development: 0.75, mid: 0.95, late: 0.7 },
  other: { initial: 0.45, development: 0.75, mid: 1.0, late: 0.65 },
};

export const GROWTH_STAGE_LABELS: Record<GrowthStage, string> = {
  initial: 'Boshlang‘ich (unib chiqish)',
  development: 'Rivojlanish bosqichi',
  mid: 'O‘rta mavsum (gullash / pishish)',
  late: 'Yakuniy bosqich',
};

export const IRRIGATION_METHODS = [
  { id: 'drip', label: 'Tomchilatib sug‘orish (90%)', efficiency: 90 },
  { id: 'sprinkler', label: 'Yomg‘irlatib sug‘orish (75%)', efficiency: 75 },
  { id: 'furrow', label: 'Egatlab / ariq usuli (55%)', efficiency: 55 },
  { id: 'custom', label: 'Maxsus samaradorlik (%)', efficiency: 70 },
];

export const UZ_REGIONS = [
  { name: 'Toshkent', lat: 41.2995, lon: 69.2401 },
  { name: 'Samarqand', lat: 39.6542, lon: 66.9597 },
  { name: 'Farg‘ona', lat: 40.3864, lon: 71.7864 },
  { name: 'Andijon', lat: 40.7821, lon: 72.3442 },
  { name: 'Namangan', lat: 40.9983, lon: 71.6726 },
  { name: 'Buxoro', lat: 39.7747, lon: 64.4286 },
  { name: 'Qashqadaryo (Qarshi)', lat: 38.8606, lon: 65.7891 },
  { name: 'Surxondaryo (Termiz)', lat: 37.2242, lon: 67.2783 },
  { name: 'Xorazm (Urganch)', lat: 41.55, lon: 60.6333 },
  { name: 'Jizzax', lat: 40.1158, lon: 67.8422 },
  { name: 'Sirdaryo (Guliston)', lat: 40.4897, lon: 68.7842 },
  { name: 'Navoiy', lat: 40.0844, lon: 65.3792 },
  { name: 'Qoraqalpog‘iston (Nukus)', lat: 42.4531, lon: 59.6103 },
];
