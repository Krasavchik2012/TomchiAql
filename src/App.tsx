import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { User } from '@supabase/supabase-js';
import {
  AdminSession,
  AgroTask,
  CalcRun,
  CropRotationPlan,
  DiagnosisRecord,
  EconomicPlan,
  Farm,
  Field,
  GeoPolygon,
  IrrigationSchedule,
  NpkRecord,
  Observation,
  PumpExpenseLog,
  SalinityRecord,
  SensorReading,
  UserProfile,
  ViewId,
  VoiceDiaryEntry,
  WaterLog,
  WaterRotation,
  WeatherResponse,
  WorkspaceData,
} from './types';
import { getClientId } from './lib/telemetry';
import {
  createDemoWorkspace,
  createEmptyWorkspace,
  getSupabase,
  loadWorkspace,
  saveWorkspace,
} from './lib/supabase';
import { uid } from './lib/geo';
import { AuthScreen } from './components/AuthScreen';
import { AdminPanelView } from './components/AdminPanelView';
import { DashboardView } from './components/DashboardView';
import { FarmsView } from './components/FarmsView';
import { FieldsView } from './components/FieldsView';
import { MapView } from './components/MapView';
import { SensorsView } from './components/SensorsView';
import { IrrigationView } from './components/IrrigationView';
import { PlannerView } from './components/PlannerView';
import { CalendarView } from './components/CalendarView';
import { DeficitView } from './components/DeficitView';
import { AgronomyView } from './components/AgronomyView';
import { EconomicsView } from './components/EconomicsView';
import { ImpactView } from './components/ImpactView';
import { WeatherView } from './components/WeatherView';
import { MonitorView } from './components/MonitorView';
import { DiagnosisView } from './components/DiagnosisView';
import { AssistantView } from './components/AssistantView';
import { ChatView } from './components/ChatView';
import { LibraryView } from './components/LibraryView';
import { LearningView } from './components/LearningView';
import { ReportsView, SettingsView } from './components/ReportsAndSettings';
import { VoiceDiaryView } from './components/VoiceDiaryView';
import { SimulatorView } from './components/SimulatorView';
import { CropRotationView } from './components/CropRotationView';
import { WaterExchangeView } from './components/WaterExchangeView';
import { PresentationView } from './components/PresentationView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import {
  NewYearGarland,
  SeasonalParticles,
  SeasonalSwitcherButton,
} from './components/SeasonalEffects';
import { useSeason } from './components/SeasonalProvider';
import { HelpButton } from './components/HelpGuideModal';
import {
  LayoutGrid,
  Home,
  Sprout,
  Map as MapIcon,
  Activity,
  Droplets,
  Calculator,
  CalendarDays,
  Clock,
  FlaskConical,
  BadgePercent,
  BarChart2,
  CloudSun,
  Camera,
  ScanSearch,
  Bot,
  MessageSquare,
  BookOpen,
  GraduationCap,
  FileSpreadsheet,
  Settings,
  Menu,
  X,
  LogOut,
  Ban,
  Mic,
  SlidersHorizontal,
  RefreshCw,
  ArrowLeftRight,
  Presentation,
} from 'lucide-react';

type AuthMode = 'signed_out' | 'demo' | 'local' | 'supabase';

const GOOGLE_MAPS_API_KEY = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '');

interface NavItemDef {
  id: ViewId;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  iconTile: string;
  iconActiveTile: string;
}

const NAV_GROUPS: {
  label: string;
  items: NavItemDef[];
}[] = [
  {
    label: 'Xo‘jalik va dala',
    items: [
      {
        id: 'dashboard',
        title: 'Boshqaruv paneli',
        icon: LayoutGrid,
        iconTile: 'bg-emerald-100 text-emerald-700',
        iconActiveTile: 'bg-[#136F4E] text-white',
      },
      {
        id: 'farms',
        title: 'Xo‘jaliklar',
        icon: Home,
        iconTile: 'bg-amber-100 text-amber-700',
        iconActiveTile: 'bg-amber-600 text-white',
      },
      {
        id: 'fields',
        title: 'Dalalar va ekinlar',
        icon: Sprout,
        iconTile: 'bg-lime-100 text-lime-700',
        iconActiveTile: 'bg-lime-600 text-white',
      },
      {
        id: 'map',
        title: 'Yer xaritasi',
        icon: MapIcon,
        iconTile: 'bg-sky-100 text-sky-700',
        iconActiveTile: 'bg-sky-600 text-white',
      },
      {
        id: 'sensors',
        title: 'Dala kuzatuvlari',
        icon: Activity,
        iconTile: 'bg-teal-100 text-teal-700',
        iconActiveTile: 'bg-teal-600 text-white',
      },
    ],
  },
  {
    label: 'Suv, iqlim va agro',
    items: [
      {
        id: 'irrigation',
        title: 'Sug‘orish boshqaruvi',
        icon: Droplets,
        iconTile: 'bg-cyan-100 text-cyan-700',
        iconActiveTile: 'bg-cyan-600 text-white',
      },
      {
        id: 'planner',
        title: 'Aqlli suv hisoblagich',
        icon: Calculator,
        iconTile: 'bg-blue-100 text-blue-700',
        iconActiveTile: 'bg-blue-600 text-white',
      },
      {
        id: 'calendar',
        title: 'Ekin taqvimi',
        icon: CalendarDays,
        iconTile: 'bg-emerald-100 text-emerald-700',
        iconActiveTile: 'bg-emerald-700 text-white',
      },
      {
        id: 'deficit',
        title: 'Navbat va defitsit',
        icon: Clock,
        iconTile: 'bg-orange-100 text-orange-700',
        iconActiveTile: 'bg-orange-600 text-white',
      },
      {
        id: 'agronomy',
        title: 'Sho‘r yuvish va NPK',
        icon: FlaskConical,
        iconTile: 'bg-emerald-100 text-teal-800',
        iconActiveTile: 'bg-teal-700 text-white',
      },
      {
        id: 'economics',
        title: 'Iqtisodiyot va subsidiya',
        icon: BadgePercent,
        iconTile: 'bg-yellow-100 text-amber-800',
        iconActiveTile: 'bg-amber-600 text-white',
      },
      {
        id: 'impact',
        title: 'Suv samaradorligi',
        icon: BarChart2,
        iconTile: 'bg-green-100 text-green-700',
        iconActiveTile: 'bg-green-600 text-white',
      },
      {
        id: 'weather',
        title: 'Ob-havo va xavflar',
        icon: CloudSun,
        iconTile: 'bg-sky-100 text-amber-700',
        iconActiveTile: 'bg-sky-600 text-white',
      },
      {
        id: 'simulator',
        title: 'Mavsum simulyatori',
        icon: SlidersHorizontal,
        iconTile: 'bg-indigo-100 text-indigo-700',
        iconActiveTile: 'bg-indigo-600 text-white',
      },
      {
        id: 'rotation',
        title: '3 yillik sevooborot',
        icon: RefreshCw,
        iconTile: 'bg-lime-100 text-emerald-700',
        iconActiveTile: 'bg-emerald-700 text-white',
      },
      {
        id: 'exchange',
        title: 'Suv birjasi va isrof',
        icon: ArrowLeftRight,
        iconTile: 'bg-sky-100 text-cyan-800',
        iconActiveTile: 'bg-cyan-700 text-white',
      },
    ],
  },
  {
    label: 'AI va media',
    items: [
      {
        id: 'voiceDiary',
        title: 'Ovozli dala kundaligi',
        icon: Mic,
        iconTile: 'bg-sky-100 text-[#135E7A]',
        iconActiveTile: 'bg-[#135E7A] text-white',
      },
      {
        id: 'assistant',
        title: 'Ovozli AI agronom',
        icon: Bot,
        iconTile: 'bg-teal-100 text-emerald-700',
        iconActiveTile: 'bg-[#136F4E] text-white',
      },
      {
        id: 'chat',
        title: 'Shaxsiy chat',
        icon: MessageSquare,
        iconTile: 'bg-emerald-100 text-emerald-700',
        iconActiveTile: 'bg-[#136F4E] text-white',
      },
      {
        id: 'diagnosis',
        title: 'AI kasallik tahlili',
        icon: ScanSearch,
        iconTile: 'bg-rose-100 text-rose-700',
        iconActiveTile: 'bg-rose-600 text-white',
      },
      {
        id: 'monitor',
        title: 'Foto va video kuzatuv',
        icon: Camera,
        iconTile: 'bg-blue-100 text-indigo-700',
        iconActiveTile: 'bg-indigo-600 text-white',
      },
    ],
  },
  {
    label: 'Bilim va tizim',
    items: [
      {
        id: 'presentation',
        title: 'Taqdimot (Slaydlar)',
        icon: Presentation,
        iconTile: 'bg-emerald-100 text-[#136F4E]',
        iconActiveTile: 'bg-[#136F4E] text-white',
      },
      {
        id: 'library',
        title: 'Kutubxona',
        icon: BookOpen,
        iconTile: 'bg-amber-100 text-orange-800',
        iconActiveTile: 'bg-orange-700 text-white',
      },
      {
        id: 'learning',
        title: 'Bilim markazi',
        icon: GraduationCap,
        iconTile: 'bg-cyan-100 text-teal-800',
        iconActiveTile: 'bg-teal-700 text-white',
      },
      {
        id: 'reports',
        title: 'Hisobotlar',
        icon: FileSpreadsheet,
        iconTile: 'bg-slate-200 text-slate-700',
        iconActiveTile: 'bg-slate-700 text-white',
      },
      {
        id: 'settings',
        title: 'Sozlamalar',
        icon: Settings,
        iconTile: 'bg-stone-200 text-stone-700',
        iconActiveTile: 'bg-stone-700 text-white',
      },
    ],
  },
];

export default function App() {
  const { meta } = useSeason();
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const [authMode, setAuthMode] = useState<AuthMode>('signed_out');
  const [supaUser, setSupaUser] = useState<User | null>(null);
  const [supaAccessToken, setSupaAccessToken] = useState<string | null>(null);
  const [data, setData] = useState<WorkspaceData>(() => createEmptyWorkspace());
  const [view, setView] = useState<ViewId>('dashboard');
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [pendingAreaHa, setPendingAreaHa] = useState(0);
  const [pendingGeometry, setPendingGeometry] = useState<GeoPolygon | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedNote, setBlockedNote] = useState('');

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  // Listen to Supabase auth state
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;

    let mounted = true;
    sb.auth.getSession().then(async ({ data: sessionData }) => {
      if (!mounted) return;
      const user = sessionData.session?.user ?? null;
      setSupaAccessToken(sessionData.session?.access_token ?? null);
      if (user) {
        setSupaUser(user);
        setAuthMode('supabase');
        const loaded = await loadWorkspace('supabase', user);
        if (mounted) setData(loaded);
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      const user = session?.user ?? null;
      setSupaUser(user);
      setSupaAccessToken(session?.access_token ?? null);
      if (user) {
        setAuthMode('supabase');
        const loaded = await loadWorkspace('supabase', user);
        if (mounted) setData(loaded);
      } else {
        setAuthMode((prev) => (prev === 'supabase' ? 'signed_out' : prev));
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const latestDataRef = React.useRef<WorkspaceData>(data);
  const authModeRef = React.useRef<AuthMode>(authMode);
  const supaUserRef = React.useRef<User | null>(supaUser);
  const pendingCloudSyncRef = React.useRef(false);

  latestDataRef.current = data;
  authModeRef.current = authMode;
  supaUserRef.current = supaUser;

  useEffect(() => {
    const handleOnline = async () => {
      if (authModeRef.current === 'supabase' && supaUserRef.current && pendingCloudSyncRef.current) {
        const res = await saveWorkspace(latestDataRef.current, 'supabase', supaUserRef.current);
        if (!res.cloudError) {
          pendingCloudSyncRef.current = false;
          notify('Internet tiklandi — oflayn o‘zgarishlar bulutga sinxronlandi.');
        }
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [notify]);

  // Persist workspace mutations
  const commitData = useCallback(
    (updater: (prev: WorkspaceData) => WorkspaceData) => {
      setData((prev) => {
        const next = updater(prev);
        if (authMode !== 'signed_out') {
          if (authMode === 'supabase' && typeof navigator !== 'undefined' && !navigator.onLine) {
            pendingCloudSyncRef.current = true;
          }
          saveWorkspace(next, authMode, supaUser).then((res) => {
            if (res.cloudError) {
              pendingCloudSyncRef.current = true;
              if (typeof navigator === 'undefined' || navigator.onLine) {
                notify(`Bulutga saqlash xatosi: ${res.cloudError}`);
              }
            } else if (authMode === 'supabase' && (typeof navigator === 'undefined' || navigator.onLine)) {
              pendingCloudSyncRef.current = false;
            }
          });
        }
        return next;
      });
    },
    [authMode, supaUser, notify]
  );

  async function handleStartDemo() {
    const demo = createDemoWorkspace();
    setData(demo);
    setAuthMode('demo');
    setView('dashboard');
    setWeather(null);
    await saveWorkspace(demo, 'demo', null);
    notify('Namoyish rejimi ochildi. Barcha funksiyalar va AI faol.');
  }

  async function handleStartLocal(name: string) {
    const loaded = await loadWorkspace('local', null);
    const next: WorkspaceData = {
      ...loaded,
      profile: { ...loaded.profile, name },
    };
    setData(next);
    setAuthMode('local');
    setView('dashboard');
    setWeather(null);
    await saveWorkspace(next, 'local', null);
    notify('Lokal ish maydoni ochildi.');
  }

  async function handleLogout() {
    if (authMode === 'supabase') {
      const sb = getSupabase();
      if (sb) await sb.auth.signOut();
    }
    setAuthMode('signed_out');
    setSupaUser(null);
    setSupaAccessToken(null);
    setData(createEmptyWorkspace());
    setWeather(null);
    setMobileMenuOpen(false);
    setIsBlocked(false);
    setBlockedNote('');
  }

  async function handleAdminLogout() {
    if (adminSession?.token) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminSession.token}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
    setAdminSession(null);
  }

  // Send telemetry heartbeat and check whether this client is blocked
  const totalAreaHa = useMemo(
    () => Number(data.fields.reduce((sum, f) => sum + (Number(f.area) || 0), 0).toFixed(2)),
    [data.fields]
  );

  useEffect(() => {
    if (authMode === 'signed_out' || adminSession) return;

    let cancelled = false;
    const sendHeartbeat = async () => {
      try {
        const res = await fetch('/api/telemetry/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId: getClientId(),
            supabaseUserId: supaUser?.id || '',
            displayName: data.profile.name || 'Fermer',
            email: supaUser?.email || '',
            authMode,
            farmCount: data.farms.length,
            fieldCount: data.fields.length,
            totalAreaHa,
            lastView: view,
          }),
        });
        if (!res.ok || cancelled) return;
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (json.status === 'blocked') {
          setIsBlocked(true);
          setBlockedNote(String(json.note || ''));
        } else {
          setIsBlocked(false);
          setBlockedNote('');
        }
      } catch {
        // Offline or transient failure: ignore silently
      }
    };

    sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    authMode,
    adminSession,
    data.profile.name,
    data.farms.length,
    data.fields.length,
    totalAreaHa,
    view,
    supaUser?.id,
    supaUser?.email,
  ]);

  const currentFarm = useMemo(
    () => data.farms.find((f) => f.id === data.selectedFarmId) || data.farms[0],
    [data.farms, data.selectedFarmId]
  );

  const farmFields = useMemo(
    () => data.fields.filter((f) => f.farmId === (currentFarm?.id ?? data.selectedFarmId)),
    [data.fields, currentFarm?.id, data.selectedFarmId]
  );

  if (adminSession) {
    return (
      <>
        <SeasonalParticles />
        <AdminPanelView
          session={adminSession}
          onSessionUpdated={setAdminSession}
          onLogout={handleAdminLogout}
          onNotify={notify}
        />
        {toast && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#11261E] text-white text-sm shadow-lg max-w-[90vw] text-center">
            {toast}
          </div>
        )}
      </>
    );
  }

  if (authMode === 'signed_out') {
    return (
      <>
        <SeasonalParticles />
        <AuthScreen
          onStartDemo={handleStartDemo}
          onStartLocal={handleStartLocal}
          onAdminAuthenticated={(session) => setAdminSession(session)}
          onNotify={notify}
        />
        <OfflineIndicator />
        {toast && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#11261E] text-white text-sm shadow-lg">
            {toast}
          </div>
        )}
      </>
    );
  }

  if (isBlocked) {
    return (
      <div className="min-h-screen season-shell flex items-center justify-center p-4">
        <SeasonalParticles />
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <Ban className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#11261E]">Kirish vaqtincha cheklangan</h1>
          <p className="text-sm text-[#5E7268] leading-relaxed">
            Sizning ushbu qurilma yoki hisobingiz platforma administratori tomonidan vaqtincha bloklangan.
          </p>
          {blockedNote && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              Izoh: {blockedNote}
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full px-4 py-2.5 rounded-xl bg-[#11261E] hover:bg-[#1B3A2E] text-white text-sm font-semibold transition-colors"
          >
            Kirish oynasiga qaytish
          </button>
        </div>
      </div>
    );
  }

  function navigate(nextView: ViewId) {
    setView(nextView);
    setMobileMenuOpen(false);
  }

  const activeFarmId = currentFarm?.id ?? data.selectedFarmId;

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      libraries={['marker', 'geometry']}
      language="uz"
      region="UZ"
    >
    <div className="min-h-screen flex flex-col season-shell">
      <SeasonalParticles />

      {gmpQuotaExceeded && (
        <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar */}
      <header className="no-print h-14 season-header border-b px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg text-[var(--season-ink)] hover:bg-[var(--season-surface-soft)]"
            aria-label="Menyuni ochish"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-base font-extrabold tracking-tight text-[var(--season-ink)] whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <img
              src="/assets/aistudio/image_f4228bac.png"
              alt="TOMCHIAQL belgisi"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-xl object-cover shadow-xs ring-1 ring-[var(--season-border)]"
            />
            <span>
              TOMCHIAQL{' '}
              <span
                className="font-mono text-xs font-semibold"
                style={{ color: meta.accentHex }}
              >
                v3
              </span>
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <select
            aria-label="Faol xo‘jalikni tanlash"
            value={activeFarmId || ''}
            onChange={(e) => {
              const nextId = e.target.value || null;
              setWeather(null);
              commitData((prev) => ({ ...prev, selectedFarmId: nextId }));
            }}
            className="max-w-[125px] sm:max-w-[240px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] text-xs sm:text-sm font-medium truncate focus:outline-none focus:border-[#136F4E]"
          >
            {data.farms.length === 0 ? (
              <option value="">Xo‘jalik yo‘q</option>
            ) : (
              data.farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))
            )}
          </select>

          <HelpButton variant="header" currentView={view} onNavigate={navigate} />

          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#DCE5DF] hover:bg-[#F4F8F5] text-xs font-semibold text-[#3C5349] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chiqish</span>
          </button>
        </div>
      </header>

      <NewYearGarland className="sticky top-14 z-20 -mb-[26px]" />

      <div className="flex-1 flex relative">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden lg:flex w-[268px] shrink-0 bg-white season-sidebar border-r flex-col justify-between p-4">
          <nav className="space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <div className="px-2.5 mb-2 text-[11px] font-bold tracking-wide text-[#70857A]">
                  {group.label}
                </div>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = view === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13.5px] transition-all duration-150 whitespace-nowrap ${
                          active
                            ? 'bg-[var(--season-accent-soft)] text-[var(--season-accent)] font-semibold border border-[var(--season-border-strong)]'
                            : 'text-[#31483E] font-medium border border-transparent hover:bg-[var(--season-surface-soft)] hover:text-[var(--season-ink)]'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                            active ? item.iconActiveTile : item.iconTile
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="truncate">{item.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="mt-6 space-y-2.5">
            <HelpButton variant="sidebar" currentView={view} onNavigate={navigate} />
            <SeasonalSwitcherButton variant="sidebar" onNotify={notify} />
            <PWAInstallButton variant="sidebar" onNotify={notify} />

            <div className="pt-4 border-t border-[var(--season-border)] px-2.5 flex items-center gap-2.5 text-xs text-[#6B8075]">
              <span
                className="w-8 h-8 rounded-xl font-bold flex items-center justify-center shrink-0"
                style={{ backgroundColor: meta.softBgHex, color: meta.accentHex }}
              >
                {data.profile.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-[#11261E] truncate">{data.profile.name}</div>
                <div className="text-[11px]">
                  {authMode === 'demo'
                    ? 'Namoyish rejimi'
                    : authMode === 'supabase'
                    ? 'Bulut hisobi'
                    : 'Lokal hisob'}{' '}
                  · v3.0
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 top-14 z-40 bg-black/40 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="w-72 max-w-[85vw] h-full bg-white border-r border-[#E2EAE5] p-4 overflow-y-auto flex flex-col justify-between gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <nav className="space-y-5">
                {NAV_GROUPS.map((group) => (
                  <div key={group.label}>
                    <div className="px-2.5 mb-2 text-[11px] font-bold tracking-wide text-[#70857A]">
                      {group.label}
                    </div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = view === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => navigate(item.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm ${
                              active
                                ? 'bg-[var(--season-accent-soft)] text-[var(--season-accent)] font-semibold border border-[var(--season-border-strong)]'
                                : 'text-[#31483E] font-medium hover:bg-[var(--season-surface-soft)]'
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                active ? item.iconActiveTile : item.iconTile
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </span>
                            <span>{item.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              <div className="pt-3 border-t border-[var(--season-border)] space-y-2.5">
                <HelpButton variant="sidebar" currentView={view} onNavigate={navigate} />
                <SeasonalSwitcherButton variant="sidebar" onNotify={notify} />
                <PWAInstallButton variant="sidebar" onNotify={notify} />
                <div className="text-center text-[11px] font-mono text-[#6B8075]">
                  TOMCHIAQL v3.0
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pt-6 sm:pt-7">
          <div className="max-w-6xl mx-auto space-y-5">
            {authMode === 'demo' && (
              <div className="no-print p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>Namoyish rejimi:</strong> Bu yerdagi boshlang‘ich xo‘jalik va dalalar
                shartli misollardir, ammo xarita, ob-havo, suv hisoblagich va Gemini AI
                funksiyalari haqiqiy rejimda ishlaydi.
              </div>
            )}

            {view === 'dashboard' && (
              <DashboardView
                data={data}
                currentFarm={currentFarm}
                farmFields={farmFields}
                weather={weather}
                onWeatherLoaded={setWeather}
                onNavigate={navigate}
              />
            )}

            {view === 'farms' && (
              <FarmsView
                farms={data.farms}
                selectedFarmId={activeFarmId}
                onSelectFarm={(id) => {
                  setWeather(null);
                  commitData((prev) => ({ ...prev, selectedFarmId: id }));
                }}
                onSaveFarms={(farms: Farm[], nextSelectedId: string | null) => {
                  setWeather(null);
                  commitData((prev) => ({
                    ...prev,
                    farms,
                    selectedFarmId: nextSelectedId,
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'fields' && (
              <FieldsView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                sensors={data.sensors}
                pendingAreaHa={pendingAreaHa}
                pendingGeometry={pendingGeometry}
                onClearPendingMapArea={() => {
                  setPendingAreaHa(0);
                  setPendingGeometry(null);
                }}
                onSaveField={(field: Field, isEdit: boolean) => {
                  commitData((prev) => ({
                    ...prev,
                    fields: isEdit
                      ? prev.fields.map((f) => (f.id === field.id ? field : f))
                      : [...prev.fields, field],
                  }));
                }}
                onDeleteField={(fieldId: string) => {
                  commitData((prev) => ({
                    ...prev,
                    fields: prev.fields.filter((f) => f.id !== fieldId),
                    sensors: prev.sensors.filter((s) => s.fieldId !== fieldId),
                  }));
                  notify('Maydon o‘chirildi.');
                }}
                onGoToMap={() => navigate('map')}
                onNotify={notify}
              />
            )}

            {view === 'map' && (
              <MapView
                currentFarm={currentFarm}
                farmFields={farmFields}
                sensors={data.sensors}
                onUseDrawnArea={(areaHa, geometry) => {
                  setPendingAreaHa(areaHa);
                  setPendingGeometry(geometry);
                  navigate('fields');
                  notify('Xaritadan hisoblangan maydon dalalar formasiga o‘tkazildi.');
                }}
                onQuickSaveField={(field: Field) => {
                  commitData((prev) => ({
                    ...prev,
                    fields: [...prev.fields, field],
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'sensors' && (
              <SensorsView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                sensors={data.sensors}
                onAddReading={(reading: SensorReading) => {
                  commitData((prev) => ({
                    ...prev,
                    sensors: [...prev.sensors, reading],
                  }));
                }}
                onDeleteReading={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    sensors: prev.sensors.filter((s) => s.id !== id),
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'irrigation' && (
              <IrrigationView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                schedules={data.schedules}
                waterLogs={data.waterLogs}
                onAddSchedule={(schedule: IrrigationSchedule) => {
                  commitData((prev) => ({
                    ...prev,
                    schedules: [...prev.schedules, schedule],
                  }));
                }}
                onCompleteSchedule={(scheduleId: string) => {
                  commitData((prev) => {
                    const target = prev.schedules.find((s) => s.id === scheduleId);
                    if (!target) return prev;
                    const newLog: WaterLog = {
                      id: uid(),
                      farmId: target.farmId,
                      fieldId: target.fieldId,
                      liters: target.liters,
                      date: new Date().toISOString(),
                      source: 'Rejadagi sug‘orish',
                    };
                    return {
                      ...prev,
                      schedules: prev.schedules.map((s) =>
                        s.id === scheduleId ? { ...s, status: 'done' } : s
                      ),
                      waterLogs: [...prev.waterLogs, newLog],
                    };
                  });
                }}
                onDeleteSchedule={(scheduleId: string) => {
                  commitData((prev) => ({
                    ...prev,
                    schedules: prev.schedules.filter((s) => s.id !== scheduleId),
                  }));
                }}
                onAddWaterLog={(log: WaterLog) => {
                  commitData((prev) => ({
                    ...prev,
                    waterLogs: [...prev.waterLogs, log],
                  }));
                }}
                onDeleteWaterLog={(logId: string) => {
                  commitData((prev) => ({
                    ...prev,
                    waterLogs: prev.waterLogs.filter((l) => l.id !== logId),
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'planner' && (
              <PlannerView
                selectedFarmId={activeFarmId}
                currentFarm={currentFarm}
                farmFields={farmFields}
                weather={weather}
                onWeatherLoaded={setWeather}
                onSaveCalcRun={(run: CalcRun) => {
                  commitData((prev) => ({
                    ...prev,
                    calcRuns: [...prev.calcRuns, run],
                  }));
                }}
                onCreateScheduleFromPlan={(schedule: IrrigationSchedule) => {
                  commitData((prev) => ({
                    ...prev,
                    schedules: [...prev.schedules, schedule],
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'calendar' && (
              <CalendarView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                agroTasks={data.agroTasks}
                onAddTasks={(tasks: AgroTask[]) => {
                  commitData((prev) => ({
                    ...prev,
                    agroTasks: [...prev.agroTasks, ...tasks],
                  }));
                }}
                onToggleTask={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    agroTasks: prev.agroTasks.map((t) =>
                      t.id === id ? { ...t, done: !t.done } : t
                    ),
                  }));
                }}
                onDeleteTask={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    agroTasks: prev.agroTasks.filter((t) => t.id !== id),
                  }));
                  notify('Vazifa o‘chirildi.');
                }}
                onNotify={notify}
              />
            )}

            {view === 'deficit' && (
              <DeficitView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                sensors={data.sensors}
                waterRotations={data.waterRotations}
                onAddRotation={(rot: WaterRotation) => {
                  commitData((prev) => ({
                    ...prev,
                    waterRotations: [...prev.waterRotations, rot],
                  }));
                }}
                onUpdateRotation={(rot: WaterRotation) => {
                  commitData((prev) => ({
                    ...prev,
                    waterRotations: prev.waterRotations.map((r) => (r.id === rot.id ? rot : r)),
                  }));
                }}
                onDeleteRotation={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    waterRotations: prev.waterRotations.filter((r) => r.id !== id),
                  }));
                }}
                onCreateSchedules={(newSchedules: IrrigationSchedule[]) => {
                  commitData((prev) => ({
                    ...prev,
                    schedules: [...prev.schedules, ...newSchedules],
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'agronomy' && (
              <AgronomyView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                salinityRecords={data.salinityRecords}
                npkRecords={data.npkRecords}
                onSaveSalinity={(rec: SalinityRecord) => {
                  commitData((prev) => ({
                    ...prev,
                    salinityRecords: [...prev.salinityRecords, rec],
                  }));
                }}
                onDeleteSalinity={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    salinityRecords: prev.salinityRecords.filter((s) => s.id !== id),
                  }));
                }}
                onSaveNpk={(rec: NpkRecord) => {
                  commitData((prev) => ({
                    ...prev,
                    npkRecords: [...prev.npkRecords, rec],
                  }));
                }}
                onDeleteNpk={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    npkRecords: prev.npkRecords.filter((n) => n.id !== id),
                  }));
                }}
                onCreateScheduleFromLeach={(schedule: IrrigationSchedule) => {
                  commitData((prev) => ({
                    ...prev,
                    schedules: [...prev.schedules, schedule],
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'economics' && (
              <EconomicsView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                economicPlans={data.economicPlans}
                pumpExpenses={data.pumpExpenses}
                onSavePlan={(plan: EconomicPlan) => {
                  commitData((prev) => ({
                    ...prev,
                    economicPlans: [...prev.economicPlans, plan],
                  }));
                }}
                onDeletePlan={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    economicPlans: prev.economicPlans.filter((p) => p.id !== id),
                  }));
                }}
                onAddPumpExpense={(exp: PumpExpenseLog) => {
                  commitData((prev) => ({
                    ...prev,
                    pumpExpenses: [...prev.pumpExpenses, exp],
                  }));
                }}
                onDeletePumpExpense={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    pumpExpenses: prev.pumpExpenses.filter((p) => p.id !== id),
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'impact' && (
              <ImpactView
                selectedFarmId={activeFarmId}
                calcRuns={data.calcRuns}
                fields={data.fields}
                onDeleteCalcRun={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    calcRuns: prev.calcRuns.filter((c) => c.id !== id),
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'weather' && (
              <WeatherView
                currentFarm={currentFarm}
                weather={weather}
                onWeatherLoaded={setWeather}
              />
            )}

            {view === 'monitor' && (
              <MonitorView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                observations={data.observations}
                onAddObservation={(obs: Observation) => {
                  commitData((prev) => ({
                    ...prev,
                    observations: [...prev.observations, obs],
                  }));
                }}
                onDeleteObservation={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    observations: prev.observations.filter((o) => o.id !== id),
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'diagnosis' && (
              <DiagnosisView
                selectedFarmId={activeFarmId}
                currentFarm={currentFarm}
                diagnoses={data.diagnoses}
                onSaveDiagnosis={(rec: DiagnosisRecord) => {
                  commitData((prev) => ({
                    ...prev,
                    diagnoses: [...prev.diagnoses, rec],
                  }));
                }}
                onDeleteDiagnosis={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    diagnoses: prev.diagnoses.filter((d) => d.id !== id),
                  }));
                  notify('Tahlil yozuvi o‘chirildi.');
                }}
                onNotify={notify}
              />
            )}

            {view === 'voiceDiary' && (
              <VoiceDiaryView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                voiceDiaryLogs={data.voiceDiaryLogs}
                onApplyEntries={({ sensors, waterLogs, pumpExpenses, agroTasks, observations, diaryEntry }) => {
                  commitData((prev) => ({
                    ...prev,
                    sensors: [...prev.sensors, ...sensors],
                    waterLogs: [...prev.waterLogs, ...waterLogs],
                    pumpExpenses: [...prev.pumpExpenses, ...pumpExpenses],
                    agroTasks: [...prev.agroTasks, ...agroTasks],
                    observations: [...prev.observations, ...observations],
                    voiceDiaryLogs: [diaryEntry, ...prev.voiceDiaryLogs].slice(0, 100),
                  }));
                }}
                onDeleteDiaryLog={(id: string) => {
                  commitData((prev) => ({
                    ...prev,
                    voiceDiaryLogs: prev.voiceDiaryLogs.filter((l: VoiceDiaryEntry) => l.id !== id),
                  }));
                }}
                onNotify={notify}
              />
            )}

            {view === 'simulator' && (
              <SimulatorView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                salinityRecords={data.salinityRecords}
              />
            )}

            {view === 'rotation' && (
              <CropRotationView
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                salinityRecords={data.salinityRecords}
                rotationPlans={data.rotationPlans}
                onSavePlan={(plan: CropRotationPlan) => {
                  commitData((prev) => {
                    const exists = prev.rotationPlans.some((p) => p.fieldId === plan.fieldId);
                    return {
                      ...prev,
                      rotationPlans: exists
                        ? prev.rotationPlans.map((p) => (p.fieldId === plan.fieldId ? plan : p))
                        : [...prev.rotationPlans, plan],
                    };
                  });
                }}
                onNotify={notify}
              />
            )}

            {view === 'exchange' && (
              <WaterExchangeView
                currentFarm={currentFarm}
                displayName={data.profile.name}
                onNotify={notify}
              />
            )}

            {view === 'assistant' && (
              <AssistantView
                currentFarm={currentFarm}
                farmFields={farmFields}
                sensors={data.sensors}
                weather={weather}
                salinityRecords={data.salinityRecords}
                waterRotations={data.waterRotations}
              />
            )}

            {view === 'chat' && (
              <ChatView
                authMode={authMode}
                displayName={data.profile.name}
                supabaseAccessToken={supaAccessToken}
                onNotify={notify}
              />
            )}

            {view === 'library' && <LibraryView />}

            {view === 'presentation' && (
              <PresentationView onNavigate={navigate} onNotify={notify} />
            )}

            {view === 'learning' && <LearningView />}

            {view === 'reports' && (
              <ReportsView
                data={data}
                selectedFarmId={activeFarmId}
                farmFields={farmFields}
                waterLogs={data.waterLogs}
              />
            )}

            {view === 'settings' && (
              <SettingsView
                profile={data.profile}
                currentFarm={currentFarm}
                onSaveProfile={(profile: UserProfile) => {
                  commitData((prev) => ({ ...prev, profile }));
                }}
                onSaveCoords={(lat: number, lon: number) => {
                  if (!currentFarm) return;
                  setWeather(null);
                  commitData((prev) => ({
                    ...prev,
                    farms: prev.farms.map((f) =>
                      f.id === currentFarm.id ? { ...f, lat, lon } : f
                    ),
                  }));
                }}
                onNotify={notify}
              />
            )}
          </div>
        </main>
      </div>

      <OfflineIndicator />

      {toast && (
        <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#11261E] text-white text-sm shadow-lg max-w-[90vw] text-center">
          {toast}
        </div>
      )}
    </div>
    </APIProvider>
  );
}
