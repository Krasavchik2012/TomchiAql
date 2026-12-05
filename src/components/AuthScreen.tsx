import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, Mic } from 'lucide-react';
import { getSupabase } from '../lib/supabase';

interface AuthScreenProps {
  onStartDemo: () => void;
  onStartLocal: (name: string) => void;
  onNotify: (msg: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onStartDemo,
  onStartLocal,
  onNotify,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState<'login' | 'signup' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [heroLoaded, setHeroLoaded] = useState(true);

  const sb = getSupabase();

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
    <div className="min-h-screen bg-[#F4F7F5] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid lg:grid-cols-12 bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-sm">
        <div className="lg:col-span-5 relative bg-[#0F4D37] text-white p-8 flex flex-col justify-between min-h-[340px] lg:min-h-[580px] overflow-hidden">
          {heroLoaded && (
            <img
              src="/src/assets/images/uzbek_farm_hero_1796387299596.jpg"
              alt="O‘zbekiston dalasida tomchilatib sug‘orish"
              referrerPolicy="no-referrer"
              onError={() => setHeroLoaded(false)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#08261B]/95 via-[#0E4330]/75 to-[#08261B]/70"
          />

          <div className="relative z-10">
            <div className="flex items-center gap-2.5 mb-6">
              <img
                src="/assets/aistudio/image_f4228bac.png"
                alt="TOMCHIAQL belgisi"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover border border-white/25 shadow-sm"
              />
              <span className="text-lg font-extrabold tracking-tight">TOMCHIAQL</span>
            </div>

            <div className="mb-6 rounded-xl overflow-hidden border border-white/20 bg-[#051E2C] shadow-md max-w-[270px]">
              <img
                src="/assets/aistudio/image_a8985376.png"
                alt="TOMCHIAQL rasmiy emblemasi"
                referrerPolicy="no-referrer"
                className="w-full h-auto block"
              />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold leading-tight mb-4">
              Fermerlar uchun raqamli agronomik platforma
            </h1>
            <p className="text-sm text-emerald-50/90 leading-relaxed mb-6">
              Sun’iy yo‘ldosh yer xaritasi, sho‘r yuvish va NPK me’yorlari, suv tanqisligi
              rejasi, subsidiya hisoblagichi hamda ovozli Gemini AI agronom bir joyda.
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
            <h2 className="text-xl font-bold text-[#11261E] mb-1">Tizimga kirish</h2>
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
            </div>

            <p className="mt-4 text-xs text-[#6B8075] leading-relaxed">
              Namoyish rejimida shartli misol dalalari ochiladi, ammo ob-havo, xarita, suv hisobi va
              AI funksiyalari to‘liq ishlaydi.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
