import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  Bot,
  CheckCircle2,
  Copy,
  Database,
  KeyRound,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { AdminOverviewData, AdminSession, TrackedUserRecord } from '../types';

interface AdminPanelViewProps {
  session: AdminSession;
  onSessionUpdated: (next: AdminSession) => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

type AdminTab = 'overview' | 'users' | 'security' | 'logs';
type UserFilter = 'all' | 'online' | 'active' | 'blocked';

const VIEW_LABELS: Record<string, string> = {
  dashboard: 'Boshqaruv paneli',
  farms: 'Xo‘jaliklar',
  fields: 'Dalalar va ekinlar',
  map: 'Yer xaritasi',
  sensors: 'Dala kuzatuvlari',
  irrigation: 'Sug‘orish boshqaruvi',
  planner: 'Aqlli suv hisoblagich',
  deficit: 'Navbat va defitsit',
  agronomy: 'Sho‘r yuvish va NPK',
  economics: 'Iqtisodiyot va subsidiya',
  impact: 'Suv samaradorligi',
  weather: 'Ob-havo va xavflar',
  assistant: 'Ovozli AI agronom',
  diagnosis: 'AI kasallik tahlili',
  monitor: 'Foto va video kuzatuv',
  library: 'Kutubxona',
  learning: 'Bilim markazi',
  reports: 'Hisobotlar',
  settings: 'Sozlamalar',
};

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function isOnlineRecently(lastSeenAt: string): boolean {
  const ts = new Date(lastSeenAt).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 5 * 60 * 1000;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  session,
  onSessionUpdated,
  onLogout,
  onNotify,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User filtering & management
  const [searchQuery, setSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Security credential form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(session.username);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onNotify('Admin sessiyasi tugadi. Qayta kiring.');
        onLogout();
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || 'Ma’lumotlarni yuklab bo‘lmadi.');
      }
      setOverview(json as AdminOverviewData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  }, [session.token, onLogout, onNotify]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  async function handleToggleBlock(user: TrackedUserRecord) {
    setBusyUserId(user.clientId);
    const nextStatus = user.status === 'blocked' ? 'active' : 'blocked';
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.clientId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          adminNote: noteDrafts[user.clientId] ?? user.adminNote,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || 'Holatni o‘zgartirib bo‘lmadi.');
      }
      onNotify(
        nextStatus === 'blocked'
          ? `${user.displayName} bloklandi.`
          : `${user.displayName} blokdan chiqarildi.`
      );
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Amal bajarilmadi.');
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleSaveNote(user: TrackedUserRecord) {
    setBusyUserId(user.clientId);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.clientId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          adminNote: noteDrafts[user.clientId] ?? user.adminNote,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || 'Izoh saqlanmadi.');
      }
      onNotify('Izoh saqlandi.');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleDeleteUser(clientId: string) {
    setBusyUserId(clientId);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(clientId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || 'O‘chirishda xatolik.');
      }
      setConfirmDeleteId(null);
      onNotify('Foydalanuvchi yozuvi o‘chirildi.');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleUpdateCredentials(e: React.FormEvent) {
    e.preventDefault();
    setCredError(null);
    const cleanUser = newUsername.trim();
    if (cleanUser.length < 3) {
      setCredError('Yangi login kamida 3 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (newPassword.length < 6) {
      setCredError('Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setCredError('Yangi parol va tasdiqlash paroli bir-biriga mos emas.');
      return;
    }

    setSavingCreds(true);
    try {
      const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newUsername: cleanUser,
          newPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || 'Login va parol yangilanmadi.');
      }

      onSessionUpdated({
        ...session,
        username: String(json.username || cleanUser),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('Admin login va paroli muvaffaqiyatli yangilandi.');
      await fetchOverview();
    } catch (err) {
      setCredError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setSavingCreds(false);
    }
  }

  const [recheckingStorage, setRecheckingStorage] = useState(false);

  const ADMIN_TABLE_SQL = `CREATE TABLE IF NOT EXISTS public.tomchiaql_workspaces (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tomchiaql_workspaces ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own workspace" ON public.tomchiaql_workspaces;
CREATE POLICY "Users can manage own workspace"
  ON public.tomchiaql_workspaces
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.tomchiaql_admin_state (
  id text PRIMARY KEY,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tomchiaql_admin_state ENABLE ROW LEVEL SECURITY;`;

  async function handleCopySql() {
    try {
      await navigator.clipboard.writeText(ADMIN_TABLE_SQL);
      onNotify('SQL buyruq nusxalandi.');
    } catch {
      onNotify('Nusxalab bo‘lmadi, matnni qo‘lda belgilang.');
    }
  }

  async function handleRecheckStorage() {
    setRecheckingStorage(true);
    try {
      const res = await fetch('/api/admin/storage/recheck', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      await fetchOverview();
      onNotify('Baza ulanishi qayta tekshirildi.');
    } catch {
      onNotify('Baza tekshiruvida xatolik.');
    } finally {
      setRecheckingStorage(false);
    }
  }

  const filteredUsers = useMemo(() => {
    const users = overview?.users ?? [];
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const online = u.status === 'active' && isOnlineRecently(u.lastSeenAt);
      if (userFilter === 'online' && !online) return false;
      if (userFilter === 'active' && u.status !== 'active') return false;
      if (userFilter === 'blocked' && u.status !== 'blocked') return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.deviceLabel.toLowerCase().includes(q) ||
        u.clientId.toLowerCase().includes(q)
      );
    });
  }, [overview?.users, searchQuery, userFilter]);

  const kpis = overview?.kpis;
  const metrics = overview?.metrics;
  const authBreakdown = overview?.authBreakdown;

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-[#11261E] flex flex-col">
      <header className="h-14 bg-white border-b border-[#DCE5DF] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/aistudio/image_f4228bac.png"
            alt="TOMCHIAQL belgisi"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-xl object-cover ring-1 ring-[#DCE5DF] shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-[#11261E] truncate">
              TOMCHIAQL v2 • Admin panel
            </div>
            <div className="text-[11px] text-[#5E7268] truncate">
              Administrator: <span className="font-semibold text-[#136F4E]">{session.username}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchOverview}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] hover:bg-[#EEF4F0] text-xs font-semibold text-[#11261E] flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Yangilash</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-1.5 rounded-xl bg-[#11261E] hover:bg-[#1B3A2E] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Chiqish</span>
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Navigation Tabs */}
          <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-[#DCE5DF] w-fit">
            {(
              [
                { id: 'overview', label: 'Umumiy ko‘rsatkichlar', icon: Activity },
                { id: 'users', label: `Foydalanuvchilar (${kpis?.totalUsers ?? 0})`, icon: Users },
                { id: 'security', label: 'Login va parol', icon: KeyRound },
                { id: 'logs', label: 'Harakatlar jurnali', icon: Shield },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors ${
                    active
                      ? 'bg-[#136F4E] text-white'
                      : 'text-[#3C5349] hover:bg-[#F2F7F4]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* Storage / Supabase Sync Status */}
          {overview && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 ${
                overview.storageMode === 'supabase'
                  ? 'bg-[#EBF6F0] border-[#C5E2D1]'
                  : 'bg-amber-50/70 border-amber-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      overview.storageMode === 'supabase'
                        ? 'bg-[#136F4E] text-white'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    <Database className="w-4 h-4" />
                  </span>
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#11261E]">
                      {overview.storageMode === 'supabase'
                        ? 'Supabase bulut bazasiga ulangan'
                        : overview.storageMode === 'supabase_needs_table'
                        ? 'Supabase kaliti topildi — jadval yaratish kutilmoqda'
                        : 'Hozircha server xotirasida saqlanmoqda (Supabase kaliti kiritilmagan)'}
                    </div>
                    <p className="text-xs text-[#4C6257] leading-relaxed">
                      {overview.storageMode === 'supabase'
                        ? `Admin statistikasi, bloklashlar va harakatlar jurnali doimiy ravishda Supabase bazasida saqlanmoqda (ro‘yxatdan o‘tgan Supabase hisoblari: ${overview.supabaseRegisteredUsers} ta).`
                        : overview.storageMode === 'supabase_needs_table'
                        ? 'Supabase SQL Editor bo‘limida quyidagi SQL buyruqni bir marta ishga tushiring va “Qayta tekshirish” tugmasini bosing.'
                        : 'Doimiy saqlash uchun Render Environment Variables bo‘limiga SUPABASE_SERVICE_ROLE_KEY qo‘shing va Supabase SQL Editor’da quyidagi jadvalni yarating.'}
                    </p>
                  </div>
                </div>

                {overview.storageMode !== 'supabase' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopySql}
                      className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-50 text-xs font-semibold text-amber-900 flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>SQL nusxalash</span>
                    </button>
                    <button
                      type="button"
                      disabled={recheckingStorage}
                      onClick={handleRecheckStorage}
                      className="px-3 py-1.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {recheckingStorage ? 'Tekshirilmoqda…' : 'Qayta tekshirish'}
                    </button>
                  </div>
                )}
              </div>

              {overview.storageMode !== 'supabase' && (
                <pre className="mt-3 p-3 rounded-xl bg-[#11261E] text-emerald-100 text-[11px] overflow-x-auto leading-relaxed">
                  {ADMIN_TABLE_SQL}
                </pre>
              )}
            </div>
          )}

          {/* KPI Summary Row */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DCE5DF] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-[#5E7268]">Jami foydalanuvchilar</span>
                <span className="w-8 h-8 rounded-xl bg-emerald-50 text-[#136F4E] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </span>
              </div>
              <div className="text-2xl font-extrabold tabular-nums text-[#11261E]">
                {kpis?.totalUsers ?? 0}
              </div>
              <div className="mt-1 text-xs text-[#5E7268] tabular-nums">
                Bugun faol: <strong className="text-[#11261E]">{kpis?.activeTodayUsers ?? 0}</strong> ta
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-[#5E7268]">Hozir onlayn (5 daq.)</span>
                <span className="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </span>
              </div>
              <div className="text-2xl font-extrabold tabular-nums text-[#11261E]">
                {kpis?.onlineUsers ?? 0}
              </div>
              <div className="mt-1 text-xs text-[#5E7268] tabular-nums">
                Bloklangan: <strong className="text-red-700">{kpis?.blockedUsers ?? 0}</strong> ta
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-[#5E7268]">Dalalar va maydon</span>
                <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                  <MapPin className="w-4 h-4" />
                </span>
              </div>
              <div className="text-2xl font-extrabold tabular-nums text-[#11261E]">
                {kpis?.totalAreaHa ?? 0} ga
              </div>
              <div className="mt-1 text-xs text-[#5E7268] tabular-nums">
                {kpis?.totalFarms ?? 0} ta xo‘jalik • {kpis?.totalFields ?? 0} ta dala
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-[#5E7268]">Gemini AI so‘rovlari</span>
                <span className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Bot className="w-4 h-4" />
                </span>
              </div>
              <div className="text-2xl font-extrabold tabular-nums text-[#11261E]">
                {kpis?.totalAiCalls ?? 0}
              </div>
              <div className="mt-1 text-xs text-[#5E7268] tabular-nums">
                Ob-havo: {metrics?.weatherCount ?? 0} • Qidiruv: {metrics?.geocodeCount ?? 0}
              </div>
            </div>
          </div>

          {/* Tab 1: Overview */}
          {tab === 'overview' && (
            <div className="grid lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 bg-white border border-[#DCE5DF] rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#11261E]">Kirish rejimlari bo‘yicha taqsimot</h2>
                <div className="space-y-3">
                  {[
                    {
                      label: 'Bulut hisobi (Email / Parol)',
                      count: authBreakdown?.supabase ?? 0,
                      color: 'bg-[#136F4E]',
                    },
                    {
                      label: 'Lokal hisob (Qurilmada saqlangan)',
                      count: authBreakdown?.local ?? 0,
                      color: 'bg-sky-600',
                    },
                    {
                      label: 'Namoyish rejimi',
                      count: authBreakdown?.demo ?? 0,
                      color: 'bg-amber-500',
                    },
                  ].map((row) => {
                    const total = Math.max(1, kpis?.totalUsers ?? 0);
                    const pct = Math.round((row.count / total) * 100);
                    return (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#3C5349]">{row.label}</span>
                          <span className="font-bold tabular-nums text-[#11261E]">
                            {row.count} ta ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#EDF3EF] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.color}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-6 bg-white border border-[#DCE5DF] rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#11261E]">Platforma xizmatlari statistikasi</h2>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'AI Agronom suhbati', val: metrics?.aiAssistantCount ?? 0 },
                    { label: 'Barg kasalligi tahlili', val: metrics?.aiDiagnoseCount ?? 0 },
                    { label: 'Ovozdan matnga (STT)', val: metrics?.aiTranscribeCount ?? 0 },
                    { label: 'Ovozli javob (TTS)', val: metrics?.aiTtsCount ?? 0 },
                    { label: 'Ob-havo so‘rovlari', val: metrics?.weatherCount ?? 0 },
                    { label: 'Xarita joy qidiruvi', val: metrics?.geocodeCount ?? 0 },
                    { label: 'Kutubxona qidiruvi', val: metrics?.booksCount ?? 0 },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="p-3 rounded-xl bg-[#F8FBF9] border border-[#E6EEE9] flex items-center justify-between gap-2"
                    >
                      <span className="text-xs text-[#4C6257]">{item.label}</span>
                      <span className="text-sm font-bold tabular-nums text-[#11261E]">
                        {item.val}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Users Management */}
          {tab === 'users' && (
            <div className="bg-white border border-[#DCE5DF] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#6B8075] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ism, email, qurilma yoki ID bo‘yicha qidirish…"
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#DCE5DF] text-sm focus:outline-none focus:border-[#136F4E]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Barchasi' },
                      { id: 'online', label: 'Onlayn' },
                      { id: 'active', label: 'Faol' },
                      { id: 'blocked', label: 'Bloklangan' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setUserFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        userFilter === f.id
                          ? 'bg-[#EBF6F0] border-[#136F4E] text-[#0E573D]'
                          : 'bg-white border-[#DCE5DF] text-[#4C6257] hover:bg-[#F5F9F6]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#6B8075]">
                  Hozircha mos foydalanuvchilar topilmadi. Foydalanuvchilar tizimga kirgan sari bu ro‘yxat avtomatik to‘ladi.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredUsers.map((u) => {
                    const online = u.status === 'active' && isOnlineRecently(u.lastSeenAt);
                    const draftNote = noteDrafts[u.clientId] ?? u.adminNote;
                    const isBusy = busyUserId === u.clientId;
                    return (
                      <div
                        key={u.clientId}
                        className={`p-4 rounded-xl border transition-colors ${
                          u.status === 'blocked'
                            ? 'bg-red-50/40 border-red-200'
                            : 'bg-[#FAFDFB] border-[#E2EAE5]'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                  u.status === 'blocked'
                                    ? 'bg-red-500'
                                    : online
                                    ? 'bg-emerald-500'
                                    : 'bg-slate-300'
                                }`}
                              />
                              <span className="font-bold text-sm text-[#11261E] truncate">
                                {u.displayName}
                              </span>
                              <span className="text-xs px-2 py-0.5 rounded-lg bg-white border border-[#DCE5DF] text-[#3C5349] font-medium">
                                {u.authMode === 'supabase'
                                  ? 'Bulut hisobi'
                                  : u.authMode === 'demo'
                                  ? 'Namoyish'
                                  : 'Lokal'}
                              </span>
                              {u.status === 'blocked' && (
                                <span className="text-xs px-2 py-0.5 rounded-lg bg-red-100 text-red-800 font-semibold">
                                  Bloklangan
                                </span>
                              )}
                            </div>

                            <div className="text-xs text-[#5E7268] flex flex-wrap gap-x-4 gap-y-1">
                              <span>{u.email || 'Email kiritilmagan'}</span>
                              <span>Qurilma: {u.deviceLabel}</span>
                              <span className="tabular-nums">
                                Xo‘jalik: <strong>{u.farmCount}</strong> • Dala:{' '}
                                <strong>{u.fieldCount}</strong> ({u.totalAreaHa} ga)
                              </span>
                            </div>

                            <div className="text-[11px] text-[#6B8075] flex flex-wrap gap-x-4 gap-y-1">
                              <span>
                                Oxirgi faollik: <strong>{formatDateTime(u.lastSeenAt)}</strong>
                              </span>
                              <span>
                                Bo‘lim: <strong>{VIEW_LABELS[u.lastView] || u.lastView}</strong>
                              </span>
                              <span className="font-mono">ID: {u.clientId.slice(0, 12)}</span>
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={draftNote}
                                onChange={(e) =>
                                  setNoteDrafts((prev) => ({
                                    ...prev,
                                    [u.clientId]: e.target.value,
                                  }))
                                }
                                placeholder="Izoh (masalan, sabab)…"
                                className="px-2.5 py-1.5 rounded-lg border border-[#DCE5DF] bg-white text-xs w-44 focus:outline-none focus:border-[#136F4E]"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSaveNote(u)}
                                className="px-2.5 py-1.5 rounded-lg border border-[#DCE5DF] bg-white hover:bg-[#F0F5F2] text-xs font-medium text-[#3C5349] disabled:opacity-50"
                              >
                                Saqlash
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleBlock(u)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 ${
                                u.status === 'blocked'
                                  ? 'bg-[#136F4E] hover:bg-[#0E573D] text-white'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                              }`}
                            >
                              {u.status === 'blocked' ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Blokdan chiqarish</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>Bloklash</span>
                                </>
                              )}
                            </button>

                            {confirmDeleteId === u.clientId ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteUser(u.clientId)}
                                  className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                                >
                                  Tasdiqlash
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 rounded-lg border border-[#DCE5DF] bg-white text-xs text-[#4C6257]"
                                >
                                  Bekor
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(u.clientId)}
                                className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold flex items-center justify-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>O‘chirish</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Security & Credentials */}
          {tab === 'security' && (
            <div className="max-w-xl bg-white border border-[#DCE5DF] rounded-2xl p-6 space-y-5">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-emerald-50 text-[#136F4E] flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#11261E]">
                    Admin login va parolini o‘zgartirish
                  </h2>
                  <p className="text-xs text-[#5E7268] mt-1 leading-relaxed">
                    Xavfsizlik uchun kirish ma’lumotlarini muntazam yangilab turing. Yangi parol serverda shifrlangan holda saqlanadi.
                  </p>
                </div>
              </div>

              {overview?.envManaged && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Server muhitida <strong>ADMIN_USERNAME</strong> va <strong>ADMIN_PASSWORD</strong> sozlangan. Bu yerdagi o‘zgarish darhol kuchga kiradi, biroq server qayta ishga tushganda ham saqlanishi uchun Render muhit o‘zgaruvchilarini ham yangilab qo‘ying.
                  </span>
                </div>
              )}

              {credError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {credError}
                </div>
              )}

              <form onSubmit={handleUpdateCredentials} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Joriy parol
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Amaldagi parolingiz"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Yangi login
                  </label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Kamida 3 ta belgi"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Yangi parol
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Kamida 6 ta belgi"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Yangi parolni tasdiqlang
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Yangi parolni qayta kiriting"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingCreds}
                  className="px-5 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {savingCreds ? 'Saqlanmoqda…' : 'Login va parolni yangilash'}
                </button>
              </form>
            </div>
          )}

          {/* Tab 4: Audit Logs */}
          {tab === 'logs' && (
            <div className="bg-white border border-[#DCE5DF] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-bold text-[#11261E]">
                So‘nggi xavfsizlik va boshqaruv harakatlari
              </h2>
              {!overview?.auditLogs?.length ? (
                <p className="text-sm text-[#6B8075]">Hozircha harakatlar jurnali bo‘sh.</p>
              ) : (
                <div className="divide-y divide-[#EDF2EF]">
                  {overview.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="font-semibold text-[#11261E]">
                          {log.action} • <span className="text-[#136F4E]">{log.target}</span>
                        </div>
                        <div className="text-[#5E7268]">
                          {log.details} (Bajaruvchi: {log.actor})
                        </div>
                      </div>
                      <div className="text-[#6B8075] tabular-nums shrink-0">
                        {formatDateTime(log.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
