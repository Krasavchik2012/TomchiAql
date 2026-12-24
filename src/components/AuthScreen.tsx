import React, { useEffect, useState } from 'react';
import { ShieldCheck, ArrowRight, Mic, Shield, X, Lock, Snowflake } from 'lucide-react';
import { getSupabase } from '../lib/supabase';
import { AdminSession } from '../types';
import { PWAInstallButton } from './PWAControls';
import { useSeason } from './SeasonalProvider';
import {
  NewYearGarland,
  PineCornerAccent,
  SeasonalSwitcherButton,
  SnowCapOverlay,
} from './SeasonalEffects';
import { HelpButton } from './HelpGuideModal';

interface AuthScreenProps {
  onStartDemo: () => void;
  onStartLocal: (name: string) => void;
  onAdminAuthenticated: (session: AdminSession) => void;
  onNotify: (msg: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onStartDemo,
  onStartLocal,
  onAdminAuthenticated,
  onNotify,
}) => {
  const { activeSeason, meta } = useSeason();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState<'login' | 'signup' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [heroLoaded, setHeroLoaded] = useState(true);

  useEffect(() => {
    setHeroLoaded(true);
  }, [activeSeason]);

  // Admin panel modal state
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminInitialized, setAdminInitialized] = useState<boolean | null>(null);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const sb = getSupabase();

  async function openAdminModal() {
    setShowAdminModal(true);
    setAdminError(null);
    setAdminUsername('');
    setAdminPassword('');
    setAdminInitialized(null);
    try {
      const res = await fetch('/api/admin/status');
      const json = await res.json().catch(() => ({}));
      setAdminInitialized(Boolean(json.initialized));
    } catch {
      setAdminInitialized(true);
    }
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAdminError(null);
    const cleanUser = adminUsername.trim();
    if (cleanUser.length < 3 || adminPassword.length < 6) {
      setAdminError('Login kamida 3 ta belgi, parol esa kamida 6 ta belgidan iborat bo‘lishi kerak.');
      return;
    }

    setAdminBusy(true);
    try {
      const endpoint =
        adminInitialized === false ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUser,
          password: adminPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409 && adminInitialized === false) {
          setAdminInitialized(true);
        }
        throw new Error(json.error || 'Admin paneliga kirib bo‘lmadi.');
      }

      setShowAdminModal(false);
      onAdminAuthenticated({
        token: String(json.token),
        username: String(json.username || cleanUser),
        envManaged: Boolean(json.envManaged),
      });
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Server bilan aloqada xatolik.');
    } finally {
      setAdminBusy(false);
    }
  }

  async function handleAuth(mode: 'login' | 'signup') {
    setAuthError(null);
    if (!sb) {
      setAuthError('Supabase ulanishi sozlanmagan. Lokal rejim yoki namoyish rejimidan foydalaning.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || password.length < 6) {
      setAuthError('Email va kamida 6 ta belgidan iborat parol kiriting.');
      return;
    }

    setBusy(mode);
    try {
      if (mode === 'signup') {
        const { data, error } = await sb.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: fullName.trim() || 'Fermer' } },
        });
        if (error) throw error;
        if (!data.session) {
          onNotify('Ro‘yxatdan o‘tish boshlandi. Emailingizdagi tasdiqlash havolasini oching.');
        } else {
          onNotify('Hisob muvaffaqiyatli yaratildi.');
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi.';
      if (mode === 'login' && msg.toLowerCase().includes('invalid login credentials')) {
        setAuthError('Bu email topilmadi yoki parol noto‘g‘ri. Avval “Ro‘yxatdan o‘tish” tugmasini bosing.');
      } else if (mode === 'signup' && msg.toLowerCase().includes('already registered')) {
        setAuthError('Bu email allaqachon ro‘yxatdan o‘tgan. “Kirish” tugmasini bosing.');
      } else {
        setAuthError(msg);
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-h-screen season-shell relative flex items-center justify-center p-4 sm:p-6">
      <NewYearGarland className="fixed top-0 left-0 right-0 z-20" />

      <div className="relative z-10 w-full max-w-5xl grid lg:grid-cols-12 bg-white border border-[var(--season-border)] rounded-2xl overflow-hidden shadow-sm">
        <div className="lg:col-span-5 relative bg-[#0F4D37] text-white p-8 flex flex-col justify-between min-h-[340px] lg:min-h-[580px] overflow-hidden">
          {heroLoaded && (
            <img
              src={meta.heroImage}
              alt={meta.heroImageAlt}
              referrerPolicy="no-referrer"
              onError={() => setHeroLoaded(false)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div
            aria-hidden="true"
            className={`absolute inset-0 ${meta.heroScrimClass}`}
          />
          <SnowCapOverlay className="absolute top-0 left-0 right-0 z-20 opacity-90" />
          {activeSeason === 'winter' && (
            <PineCornerAccent className="absolute top-0 right-0 z-20 w-28 sm:w-32 h-auto opacity-90" />
          )}

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-6 pr-6 lg:pr-10">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/aistudio/image_f4228bac.png"
                  alt="TOMCHIAQL belgisi"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-xl object-cover border border-white/25 shadow-sm shrink-0"
                />
                <span className="text-lg font-extrabold tracking-tight whitespace-nowrap">
                  TOMCHIAQL{' '}
                  <span className="font-mono text-xs font-semibold text-white/80 ml-1">v3</span>
                </span>
              </div>
              <SeasonalSwitcherButton variant="auth" onNotify={onNotify} />
            </div>

            <div className="mb-5 rounded-xl overflow-hidden border border-white/20 bg-[#051E2C] shadow-md max-w-[270px]">
              <img
                src="/assets/aistudio/image_a8985376.png"
                alt="TOMCHIAQL rasmiy emblemasi"
                referrerPolicy="no-referrer"
                className="w-full h-auto block"
              />
            </div>

            {activeSeason === 'winter' && (
              <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-sky-100">
                <Snowflake className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                <span>{meta.bannerTitle}</span>
              </div>
            )}

            <h1 className="text-2xl sm:text-3xl font-bold leading-tight mb-4">
              Fermerlar uchun raqamli agronomik platforma
            </h1>
            <p className="text-sm text-white/90 leading-relaxed mb-6">
              {activeSeason === 'winter'
                ? 'Yangi yilda mo‘l hosil va barakali suv tilaymiz! Sun’iy yo‘ldosh yer xaritasi, sho‘r yuvish va NPK me’yorlari, subsidiya hisoblagichi hamda ovozli Gemini AI agronom bir joyda.'
                : 'Sun’iy yo‘ldosh yer xaritasi, sho‘r yuvish va NPK me’yorlari, suv tanqisligi rejasi, subsidiya hisoblagichi hamda ovozli Gemini AI agronom bir joyda.'}
            </p>
          </div>

          <div className="relative z-10 space-y-3 pt-5 border-t border-white/20 text-xs text-emerald-50/90">
            <div className="flex items-start gap-2.5">
              <Mic className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>
                Ovozli AI agronom va barg kasalliklarini rasm orqali tekshirish xizmatlari.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>
                Qurilmasiz tizim: ma’lumotlar bulut hisobingizda yoki shu qurilmada saqlanadi.
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <h2 className="text-xl font-bold text-[#11261E]">Tizimga kirish</h2>
              <div className="flex items-center gap-2 shrink-0">
                <HelpButton variant="auth" />
                <button
                  type="button"
                  onClick={openAdminModal}
                  className="px-3 py-1.5 rounded-xl border border-[#DCE5DF] bg-[#F8FBF9] hover:bg-[#EAF4EE] text-xs font-semibold text-[#136F4E] flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin panel</span>
                </button>
              </div>
            </div>
            <p className="text-sm text-[#5E7268] mb-6">
              Bulut hisobingizga kiring yoki tezkor namoyish / lokal rejimda ish boshlang.
            </p>

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {authError}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="fermer@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E] focus:ring-2 focus:ring-[#136F4E]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">Parol</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kamida 6 ta belgi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E] focus:ring-2 focus:ring-[#136F4E]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                  Ismingiz (ro‘yxatdan o‘tish yoki lokal hisob uchun)
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Masalan, Alisher"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E] focus:ring-2 focus:ring-[#136F4E]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => handleAuth('login')}
                  className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {busy === 'login' ? 'Kirilmoqda…' : 'Kirish'}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => handleAuth('signup')}
                  className="px-4 py-2.5 rounded-xl bg-[#EEF4F0] hover:bg-[#E1ECE5] text-[#11261E] border border-[#D4E0D9] text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {busy === 'signup' ? 'Yaratilmoqda…' : 'Ro‘yxatdan o‘tish'}
                </button>
              </div>
            </div>

            <div className="my-6 border-t border-[#E6EEE9] relative">
              <span className="absolute left-1/2 -top-2.5 -translate-x-1/2 bg-white px-3 text-xs text-[#6B8075]">
                yoki tezkor kirish
              </span>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onStartDemo}
                className="w-full px-4 py-2.5 rounded-xl border border-[#136F4E] text-[#136F4E] hover:bg-[#F0F9F5] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span>Hakamlar uchun namoyish rejimini ochish</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onStartLocal(fullName.trim() || 'Fermer')}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE5DF] text-[#3C5349] hover:bg-[#F6F8F7] text-sm font-medium transition-colors"
              >
                Ro‘yxatdan o‘tmasdan (shu qurilmada) boshlash
              </button>

              <PWAInstallButton variant="auth" onNotify={onNotify} />
            </div>

            <p className="mt-4 text-xs text-[#6B8075] leading-relaxed">
              Namoyish rejimida shartli misol dalalari ochiladi, ammo ob-havo, xarita, suv hisobi va
              AI funksiyalari to‘liq ishlaydi.
            </p>
          </div>
        </div>
      </div>

      {/* Admin Login / First-run Setup Modal */}
      {showAdminModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowAdminModal(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#DCE5DF] rounded-2xl p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#EBF6F0] text-[#136F4E] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#11261E]">
                    {adminInitialized === false
                      ? 'Admin hisobini faollashtirish'
                      : 'Admin paneliga kirish'}
                  </h3>
                  <p className="text-xs text-[#5E7268]">
                    {adminInitialized === false
                      ? 'Birinchi marta kirishda boshlang‘ich login va parolni o‘rnating'
                      : 'Boshqaruv paneliga kirish uchun login va parolni kiriting'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminModal(false)}
                className="p-1.5 rounded-lg text-[#5E7268] hover:bg-[#F0F5F2]"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {adminError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {adminError}
              </div>
            )}

            {adminInitialized === null ? (
              <div className="py-6 text-center text-xs text-[#5E7268]">
                Holat tekshirilmoqda…
              </div>
            ) : (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Admin logini
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="Loginni kiriting"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1.5">
                    Parol
                  </label>
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Parolni kiriting"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAdminModal(false)}
                    className="px-4 py-2 rounded-xl border border-[#DCE5DF] text-xs font-semibold text-[#3C5349] hover:bg-[#F5F9F6]"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    disabled={adminBusy}
                    className="px-4 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {adminBusy
                      ? 'Tekshirilmoqda…'
                      : adminInitialized === false
                      ? 'Saqlash va kirish'
                      : 'Kirish'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

