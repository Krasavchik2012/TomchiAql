import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Flower2,
  Leaf,
  RotateCcw,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  getNewYearCountdown,
  SEASON_META,
  SEASON_ORDER,
  SeasonId,
  SeasonMode,
  SnowIntensity,
} from '../lib/seasons';
import { useSeason } from './SeasonalProvider';

const SEASON_ICONS: Record<SeasonId, React.ComponentType<{ className?: string }>> = {
  winter: Snowflake,
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
};

interface Particle {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  phase: number;
  sway: number;
  alpha: number;
  angle: number;
  spin: number;
  kind: 'dot' | 'crystal' | 'sparkle' | 'petal' | 'leaf' | 'mote';
  color: string;
}

function drawSnowflakeCrystal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    const x2 = Math.cos(a) * r;
    const y2 = Math.sin(a) * r;
    ctx.moveTo(0, 0);
    ctx.lineTo(x2, y2);
    // Small side branches
    const bx = Math.cos(a) * (r * 0.58);
    const by = Math.sin(a) * (r * 0.58);
    const branchLen = r * 0.34;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.6) * branchLen, by + Math.sin(a + 0.6) * branchLen);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.6) * branchLen, by + Math.sin(a - 0.6) * branchLen);
  }
  ctx.stroke();
}

function createParticle(
  season: SeasonId,
  width: number,
  height: number,
  startRandomY: boolean
): Particle {
  const x = Math.random() * width;
  const y = startRandomY ? Math.random() * height : -20 - Math.random() * 40;

  if (season === 'winter') {
    const roll = Math.random();
    if (roll < 0.14) {
      return {
        x,
        y: startRandomY ? Math.random() * height : -15,
        r: 4 + Math.random() * 4.5,
        speedY: 0.45 + Math.random() * 0.65,
        speedX: (Math.random() - 0.5) * 0.25,
        phase: Math.random() * Math.PI * 2,
        sway: 0.35 + Math.random() * 0.5,
        alpha: 0.5 + Math.random() * 0.35,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.015,
        kind: 'crystal',
        color: '#CFE8FA',
      };
    }
    if (roll < 0.22) {
      return {
        x,
        y: Math.random() * Math.min(height * 0.55, 380),
        r: 1.4 + Math.random() * 1.8,
        speedY: 0.12 + Math.random() * 0.15,
        speedX: 0,
        phase: Math.random() * Math.PI * 2,
        sway: 0.15,
        alpha: 0.35 + Math.random() * 0.45,
        angle: 0,
        spin: 0.02,
        kind: 'sparkle',
        color: Math.random() > 0.4 ? '#F5C451' : '#FFFFFF',
      };
    }
    return {
      x,
      y,
      r: 1.6 + Math.random() * 3.1,
      speedY: 0.55 + Math.random() * 1.05,
      speedX: (Math.random() - 0.5) * 0.3,
      phase: Math.random() * Math.PI * 2,
      sway: 0.25 + Math.random() * 0.45,
      alpha: 0.45 + Math.random() * 0.48,
      angle: 0,
      spin: 0,
      kind: 'dot',
      color: roll > 0.62 ? '#FFFFFF' : '#DDEEFB',
    };
  }

  if (season === 'spring') {
    const colors = ['#F7BDD0', '#FDE2EC', '#FFFFFF', '#F3A8C1'];
    return {
      x,
      y,
      r: 4 + Math.random() * 4,
      speedY: 0.5 + Math.random() * 0.7,
      speedX: 0.35 + Math.random() * 0.4,
      phase: Math.random() * Math.PI * 2,
      sway: 0.6 + Math.random() * 0.7,
      alpha: 0.55 + Math.random() * 0.35,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.03,
      kind: 'petal',
      color: colors[Math.floor(Math.random() * colors.length)],
    };
  }

  if (season === 'autumn') {
    const colors = ['#C26D1F', '#D99126', '#9C4214', '#B4691E'];
    return {
      x,
      y,
      r: 5 + Math.random() * 4.5,
      speedY: 0.65 + Math.random() * 0.85,
      speedX: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      sway: 0.75 + Math.random() * 0.9,
      alpha: 0.55 + Math.random() * 0.35,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.04,
      kind: 'leaf',
      color: colors[Math.floor(Math.random() * colors.length)],
    };
  }

  // Summer gentle sunlit motes
  return {
    x,
    y: startRandomY ? Math.random() * height : height + 10,
    r: 1.5 + Math.random() * 2.5,
    speedY: -(0.15 + Math.random() * 0.25),
    speedX: (Math.random() - 0.5) * 0.15,
    phase: Math.random() * Math.PI * 2,
    sway: 0.2,
    alpha: 0.22 + Math.random() * 0.28,
    angle: 0,
    spin: 0,
    kind: 'mote',
    color: '#F5D47A',
  };
}

export const SeasonalParticles: React.FC = () => {
  const { activeSeason, prefs } = useSeason();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!prefs.particlesEnabled) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const baseCount =
      activeSeason === 'winter'
        ? prefs.snowIntensity === 'heavy'
          ? 120
          : prefs.snowIntensity === 'light'
          ? 36
          : 72
        : activeSeason === 'summer'
        ? 22
        : 28;

    const count = width < 640 ? Math.round(baseCount * 0.6) : baseCount;
    const particles: Particle[] = Array.from({ length: count }, () =>
      createParticle(activeSeason, width, height, true)
    );

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min((now - lastTs) / 16.67, 2.2);
      lastTs = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += 0.016 * dt;
        p.angle += p.spin * dt;
        p.y += p.speedY * dt;
        p.x += (p.speedX + Math.sin(p.phase) * p.sway) * dt;

        // Recycle particle when out of bounds
        if (p.kind === 'mote') {
          if (p.y < -20 || p.x < -30 || p.x > width + 30) {
            particles[i] = createParticle(activeSeason, width, height, false);
          }
        } else if (p.y > height + 24 || p.x < -40 || p.x > width + 40) {
          particles[i] = createParticle(activeSeason, width, height, false);
        }

        ctx.save();
        if (p.kind === 'sparkle') {
          const twinkle = 0.35 + Math.abs(Math.sin(p.phase * 1.8)) * 0.65;
          ctx.globalAlpha = p.alpha * twinkle;
          ctx.fillStyle = p.color;
          ctx.translate(p.x, p.y);
          ctx.beginPath();
          const sr = p.r;
          ctx.moveTo(0, -sr * 1.7);
          ctx.lineTo(sr * 0.45, -sr * 0.45);
          ctx.lineTo(sr * 1.7, 0);
          ctx.lineTo(sr * 0.45, sr * 0.45);
          ctx.lineTo(0, sr * 1.7);
          ctx.lineTo(-sr * 0.45, sr * 0.45);
          ctx.lineTo(-sr * 1.7, 0);
          ctx.lineTo(-sr * 0.45, -sr * 0.45);
          ctx.closePath();
          ctx.fill();
        } else if (p.kind === 'crystal') {
          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.1;
          ctx.lineCap = 'round';
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          drawSnowflakeCrystal(ctx, p.r);
        } else if (p.kind === 'petal') {
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 0.9, p.r * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'leaf') {
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.beginPath();
          ctx.moveTo(-p.r, 0);
          ctx.quadraticCurveTo(0, -p.r * 0.8, p.r, 0);
          ctx.quadraticCurveTo(0, p.r * 0.8, -p.r, 0);
          ctx.fill();
        } else if (p.kind === 'dot') {
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.shadowColor = 'rgba(130, 180, 220, 0.35)';
          ctx.shadowBlur = p.r > 3 ? 5 : 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, [activeSeason, prefs.particlesEnabled, prefs.snowIntensity]);

  if (!prefs.particlesEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print fixed inset-0 pointer-events-none z-30"
    />
  );
};

export const NewYearGarland: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { activeSeason, prefs } = useSeason();
  if (activeSeason !== 'winter' || !prefs.garlandEnabled) return null;

  const bulbs = [
    { x: 40, y: 15, color: '#F5B841', cls: 'garland-bulb-a' },
    { x: 96, y: 20, color: '#58B4E8', cls: 'garland-bulb-b' },
    { x: 152, y: 14, color: '#E05A5A', cls: 'garland-bulb-a' },
    { x: 208, y: 20, color: '#2FA374', cls: 'garland-bulb-b' },
    { x: 264, y: 13, color: '#F5B841', cls: 'garland-bulb-a' },
    { x: 320, y: 20, color: '#6CC4F0', cls: 'garland-bulb-b' },
    { x: 376, y: 14, color: '#E05A5A', cls: 'garland-bulb-a' },
    { x: 432, y: 20, color: '#F5B841', cls: 'garland-bulb-b' },
    { x: 488, y: 13, color: '#2FA374', cls: 'garland-bulb-a' },
    { x: 544, y: 20, color: '#58B4E8', cls: 'garland-bulb-b' },
    { x: 600, y: 14, color: '#F5B841', cls: 'garland-bulb-a' },
    { x: 656, y: 20, color: '#E05A5A', cls: 'garland-bulb-b' },
    { x: 712, y: 13, color: '#2FA374', cls: 'garland-bulb-a' },
    { x: 768, y: 20, color: '#6CC4F0', cls: 'garland-bulb-b' },
    { x: 824, y: 14, color: '#F5B841', cls: 'garland-bulb-a' },
    { x: 880, y: 20, color: '#E05A5A', cls: 'garland-bulb-b' },
    { x: 936, y: 13, color: '#58B4E8', cls: 'garland-bulb-a' },
    { x: 992, y: 20, color: '#F5B841', cls: 'garland-bulb-b' },
    { x: 1048, y: 14, color: '#2FA374', cls: 'garland-bulb-a' },
    { x: 1104, y: 20, color: '#E05A5A', cls: 'garland-bulb-b' },
    { x: 1160, y: 15, color: '#F5B841', cls: 'garland-bulb-a' },
  ];

  return (
    <div
      aria-hidden="true"
      className={`no-print w-full h-[26px] overflow-hidden pointer-events-none select-none ${className}`}
    >
      <svg
        viewBox="0 0 1200 28"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <path
          d="M0,4 Q60,22 120,4 T240,4 T360,4 T480,4 T600,4 T720,4 T840,4 T960,4 T1080,4 T1200,4"
          fill="none"
          stroke="#2E4C5E"
          strokeWidth="1.4"
          strokeOpacity="0.45"
        />
        {bulbs.map((b, idx) => (
          <g key={idx} className={b.cls}>
            <circle cx={b.x} cy={b.y} r="7.5" fill={b.color} opacity="0.2" />
            <rect x={b.x - 1.5} y={b.y - 6.5} width="3" height="3.2" rx="0.6" fill="#324B5B" />
            <circle cx={b.x} cy={b.y} r="3.4" fill={b.color} />
            <circle cx={b.x - 1} cy={b.y - 1} r="1" fill="#FFFFFF" opacity="0.75" />
          </g>
        ))}
      </svg>
    </div>
  );
};

export const SnowCapOverlay: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { activeSeason, prefs } = useSeason();
  if (activeSeason !== 'winter' || !prefs.frostAccents) return null;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 18"
      preserveAspectRatio="none"
      className={`no-print pointer-events-none select-none block w-full h-3.5 ${className}`}
    >
      <path
        d="M0,0 L400,0 L400,7 C382,15 362,13 345,7 C328,2 308,16 286,13 C265,10 248,4 224,10 C200,16 178,12 158,6 C138,1 118,16 95,12 C72,8 52,3 34,11 C18,17 6,12 0,8 Z"
        fill="#FFFFFF"
        fillOpacity="0.92"
      />
      <path
        d="M0,6 C18,12 34,11 52,5 C74,1 96,12 120,9 C145,5 170,13 196,9 C222,4 252,13 280,10 C310,7 338,13 366,8 C382,5 392,7 400,5"
        fill="none"
        stroke="#C5DDF2"
        strokeWidth="1"
        strokeOpacity="0.75"
      />
    </svg>
  );
};

export const PineCornerAccent: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 120 84"
    className={`pointer-events-none select-none ${className}`}
    fill="none"
  >
    <path
      d="M118,4 C94,20 72,30 42,38"
      stroke="#0E4A36"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path
      d="M96,16 C86,6 76,4 66,4 M92,19 C88,30 82,36 74,40 M76,26 C66,18 58,15 48,15 M72,28 C68,39 62,46 52,48 M56,33 C46,26 36,24 28,26 M52,35 C46,45 38,52 28,54"
      stroke="#1C6B4E"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M112,8 C104,22 96,34 90,48 M104,14 C112,24 114,34 112,44"
      stroke="#145840"
      strokeWidth="2"
      strokeLinecap="round"
    />
    {/* Ornaments & winter berries */}
    <circle cx="88" cy="28" r="5" fill="#D94B4B" />
    <circle cx="86.5" cy="26.5" r="1.4" fill="#FFD1D1" />
    <circle cx="62" cy="40" r="6" fill="#E6A92E" />
    <circle cx="60.2" cy="38.2" r="1.7" fill="#FFF1C9" />
    <circle cx="44" cy="32" r="3" fill="#D94B4B" />
    <circle cx="40" cy="37" r="2.6" fill="#C93B3B" />
    <circle cx="47" cy="38" r="2.5" fill="#E05A5A" />
    {/* Subtle frosted tips */}
    <circle cx="98" cy="11" r="1.6" fill="#FFFFFF" opacity="0.8" />
    <circle cx="72" cy="22" r="1.5" fill="#FFFFFF" opacity="0.75" />
    <circle cx="48" cy="25" r="1.4" fill="#FFFFFF" opacity="0.7" />
  </svg>
);

export const SeasonalDashboardBanner: React.FC<{
  onNavigateAgronomy: () => void;
  onNavigateSettings: () => void;
}> = ({ onNavigateAgronomy, onNavigateSettings }) => {
  const { activeSeason, meta, prefs } = useSeason();
  const [countdown, setCountdown] = useState(() => getNewYearCountdown());

  useEffect(() => {
    if (activeSeason !== 'winter') return;
    const id = window.setInterval(() => setCountdown(getNewYearCountdown()), 30000);
    return () => window.clearInterval(id);
  }, [activeSeason]);

  if (!prefs.showGreetingBanner) return null;

  const SeasonIcon = SEASON_ICONS[activeSeason];

  if (activeSeason === 'winter') {
    return (
      <div className="no-print relative overflow-hidden rounded-2xl border border-[#BED6EC] bg-gradient-to-r from-[#0E3950] via-[#135470] to-[#114A47] text-white">
        <SnowCapOverlay className="absolute top-0 left-0 right-0 opacity-90" />
        <PineCornerAccent className="absolute top-0 right-0 w-28 sm:w-36 h-auto opacity-85" />

        <div className="relative z-10 px-5 py-5 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl pr-12 sm:pr-20">
            <div className="flex items-center gap-2 text-xs font-medium text-sky-100/90">
              <Snowflake className="w-3.5 h-3.5 text-sky-200" />
              <span>{meta.label}</span>
              <span aria-hidden="true">·</span>
              <span>{meta.monthsLabel}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
              {countdown.isCelebration
                ? `${countdown.targetYear}-yil muborak bo‘lsin!`
                : meta.bannerTitle}
            </h2>
            <p className="text-xs sm:text-sm text-sky-50/90 leading-relaxed">
              {meta.bannerSubtitle} {meta.agronomyTip}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
            {!countdown.isCelebration && (
              <div className="flex items-center gap-3 text-white bg-white/12 border border-white/20 rounded-xl px-3.5 py-2 backdrop-blur-sm">
                <div className="text-center">
                  <div className="text-lg font-bold font-mono-num leading-none">
                    {String(countdown.days).padStart(2, '0')}
                  </div>
                  <div className="text-[10px] text-sky-100/85 mt-1">kun</div>
                </div>
                <span className="text-white/40 font-mono">:</span>
                <div className="text-center">
                  <div className="text-lg font-bold font-mono-num leading-none">
                    {String(countdown.hours).padStart(2, '0')}
                  </div>
                  <div className="text-[10px] text-sky-100/85 mt-1">soat</div>
                </div>
                <span className="text-white/40 font-mono">:</span>
                <div className="text-center">
                  <div className="text-lg font-bold font-mono-num leading-none">
                    {String(countdown.minutes).padStart(2, '0')}
                  </div>
                  <div className="text-[10px] text-sky-100/85 mt-1">daqiqa</div>
                </div>
                <div className="pl-1 text-[11px] text-amber-200 font-semibold leading-tight">
                  {countdown.targetYear}
                  <br />
                  gacha
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onNavigateAgronomy}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-sky-50 text-[#0E3950] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Sho‘r yuvish rejasi
              </button>
              <button
                type="button"
                onClick={onNavigateSettings}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Dizaynni sozlash
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="no-print rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      style={{
        backgroundColor: meta.softBgHex,
        borderColor: 'var(--season-border-strong)',
      }}
    >
      <div className="flex items-start gap-3 min-w-0">
        <span
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
          style={{ backgroundColor: meta.accentHex }}
        >
          <SeasonIcon className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-sm font-bold text-[#11261E]">
            {meta.bannerTitle}{' '}
            <span className="font-normal text-[#5E7268]">· {meta.label}</span>
          </div>
          <p className="text-xs text-[#3C5349] mt-0.5 leading-relaxed">{meta.agronomyTip}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onNavigateSettings}
        className="px-3.5 py-2 rounded-xl bg-white border border-[#DCE5DF] hover:bg-[#FAFDFB] text-xs font-semibold text-[#11261E] whitespace-nowrap shrink-0 self-start sm:self-center transition-colors"
      >
        Fasl dizayni
      </button>
    </div>
  );
};

export const SeasonalSwitcherButton: React.FC<{
  variant?: 'sidebar' | 'auth' | 'compact';
  onNotify?: (msg: string) => void;
}> = ({ variant = 'sidebar', onNotify }) => {
  const { prefs, activeSeason, detectedSeason, meta, setMode, updatePrefs } = useSeason();
  const [open, setOpen] = useState(false);

  const SeasonIcon = SEASON_ICONS[activeSeason];

  const handleSelectMode = (nextMode: SeasonMode) => {
    setMode(nextMode);
    if (onNotify) {
      if (nextMode === 'auto') {
        onNotify(`Avtomatik fasl rejimi yoqildi (${SEASON_META[detectedSeason].label}).`);
      } else {
        onNotify(`${SEASON_META[nextMode].label} dizayni qo‘llandi.`);
      }
    }
  };

  const buttonClass =
    variant === 'auth'
      ? 'px-3 py-1.5 rounded-xl border border-white/25 bg-white/12 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-sm whitespace-nowrap shrink-0 transition-colors'
      : variant === 'compact'
      ? 'px-3 py-1.5 rounded-xl border border-[var(--season-border)] bg-white hover:bg-[var(--season-surface-soft)] text-xs font-semibold text-[#11261E] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors'
      : 'w-full px-3 py-2.5 rounded-xl border border-[var(--season-border-strong)] bg-[var(--season-accent-soft)] hover:brightness-97 text-xs font-semibold flex items-center justify-between gap-2 whitespace-nowrap transition-all';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonClass}
        style={variant === 'sidebar' ? { color: meta.accentHex } : undefined}
      >
        <span className="flex items-center gap-2 min-w-0">
          <SeasonIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {variant === 'sidebar' ? `Fasl: ${meta.shortLabel}` : meta.shortLabel}
          </span>
        </span>
        {variant === 'sidebar' && <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 opacity-75" />}
      </button>

      {open && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white border border-[var(--season-border)] rounded-2xl p-6 shadow-xl space-y-5 text-left text-[#11261E]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#11261E]">
                  Fasllar va Yangi yil dizayni
                </h3>
                <p className="text-xs text-[#5E7268] mt-0.5">
                  Hozirgi kalendar bo‘yicha: {SEASON_META[detectedSeason].label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-[#5E7268] hover:bg-[#F0F5F2]"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => handleSelectMode('auto')}
                className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 text-xs font-semibold transition-colors ${
                  prefs.mode === 'auto'
                    ? 'border-[var(--season-accent)] bg-[var(--season-accent-soft)] text-[var(--season-accent)]'
                    : 'border-[#DCE5DF] text-[#3C5349] hover:bg-[#F5F8F6]'
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span>Avto</span>
              </button>

              {SEASON_ORDER.map((id) => {
                const s = SEASON_META[id];
                const Icon = SEASON_ICONS[id];
                const selected = prefs.mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectMode(id)}
                    className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? 'text-white border-transparent'
                        : 'border-[#DCE5DF] text-[#3C5349] hover:bg-[#F5F8F6]'
                    }`}
                    style={selected ? { backgroundColor: s.accentHex } : undefined}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{s.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 pt-2 border-t border-[#E6EEE9]">
              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <div>
                  <div className="font-semibold text-[#11261E]">
                    {activeSeason === 'winter'
                      ? 'Qor yog‘ishi effekti'
                      : activeSeason === 'spring'
                      ? 'Gul barglari uchishi'
                      : activeSeason === 'autumn'
                      ? 'Kuzgi barglar to‘kilishi'
                      : 'Quyosh nurlari effekti'}
                  </div>
                  <div className="text-xs text-[#5E7268]">
                    Ekranda sokin animatsiya ko‘rinib turadi
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.particlesEnabled}
                  onChange={(e) => updatePrefs({ particlesEnabled: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#135E7A]"
                />
              </label>

              {activeSeason === 'winter' && (
                <>
                  <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                    <div>
                      <div className="font-semibold text-[#11261E]">Yangi yil chiroqlari</div>
                      <div className="text-xs text-[#5E7268]">
                        Yuqori panel ostida miltillovchi bayram chiroqlari
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.garlandEnabled}
                      onChange={(e) => updatePrefs({ garlandEnabled: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#135E7A]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                    <div>
                      <div className="font-semibold text-[#11261E]">Qor qoplamalari va muz effekti</div>
                      <div className="text-xs text-[#5E7268]">
                        Kartalar ustidagi qor naqshlari va shaffof sarlavha
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.frostAccents}
                      onChange={(e) => updatePrefs({ frostAccents: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#135E7A]"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[#3C5349]">Qor qalinligi</div>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EEF3F7]">
                      {(
                        [
                          { id: 'light', label: 'Yengil' },
                          { id: 'medium', label: 'O‘rta' },
                          { id: 'heavy', label: 'Ko‘p' },
                        ] as { id: SnowIntensity; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePrefs({ snowIntensity: opt.id })}
                          className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            prefs.snowIntensity === opt.id
                              ? 'bg-white text-[#135E7A] shadow-xs'
                              : 'text-[#5E7268] hover:text-[#11261E]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <div>
                  <div className="font-semibold text-[#11261E]">Mavsumiy tabrik va maslahat</div>
                  <div className="text-xs text-[#5E7268]">
                    Boshqaruv panelidagi fasl bannerini ko‘rsatish
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.showGreetingBanner}
                  onChange={(e) => updatePrefs({ showGreetingBanner: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#135E7A]"
                />
              </label>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-xl text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                style={{ backgroundColor: meta.accentHex }}
              >
                Tayyor
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const SeasonalSettingsCard: React.FC<{ onNotify: (msg: string) => void }> = ({
  onNotify,
}) => {
  const { prefs, activeSeason, detectedSeason, updatePrefs, setMode, resetPrefs } = useSeason();

  return (
    <div className="bg-white border border-[var(--season-border)] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#11261E] flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: SEASON_META[activeSeason].accentHex }} />
            Fasllar va Yangi yil dizayni
          </h2>
          <p className="text-xs text-[#5E7268] mt-0.5">
            Sayt kalendar bo‘yicha avtomatik o‘zgaradi (hozir: {SEASON_META[detectedSeason].label}) yoki istalgan faslni qo‘lda tanlashingiz mumkin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetPrefs();
            onNotify('Fasl dizayni avtomatik holatga qaytarildi.');
          }}
          className="px-3 py-1.5 rounded-xl border border-[#DCE5DF] hover:bg-[#F5F9F6] text-xs font-semibold text-[#3C5349] flex items-center gap-1.5 self-start sm:self-center whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Avto holatga qaytarish
        </button>
      </div>

      {/* Auto mode toggle row */}
      <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--season-surface-soft)] border border-[var(--season-border)]">
        <div>
          <div className="text-sm font-semibold text-[#11261E]">
            Avtomatik almashish (kalendar bo‘yicha)
          </div>
          <div className="text-xs text-[#5E7268]">
            Dekabr–Fevral: Qish · Mart–May: Bahor · Iyun–Avgust: Yoz · Sentyabr–Noyabr: Kuz
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const next: SeasonMode = prefs.mode === 'auto' ? activeSeason : 'auto';
            setMode(next);
            onNotify(
              next === 'auto'
                ? `Avtomatik rejim yoqildi (${SEASON_META[detectedSeason].label}).`
                : `${SEASON_META[next].label} qo‘lda tanlandi.`
            );
          }}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            prefs.mode === 'auto'
              ? 'text-white'
              : 'bg-white border border-[#DCE5DF] text-[#3C5349]'
          }`}
          style={prefs.mode === 'auto' ? { backgroundColor: SEASON_META[activeSeason].accentHex } : undefined}
        >
          {prefs.mode === 'auto' ? 'Yoqilgan' : 'O‘chirilgan'}
        </button>
      </div>

      {/* 4 visual season cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {SEASON_ORDER.map((id) => {
          const s = SEASON_META[id];
          const Icon = SEASON_ICONS[id];
          const isCurrent = activeSeason === id;
          const isManual = prefs.mode === id;

          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                onNotify(`${s.label} dizayni yoqildi.`);
              }}
              className={`group text-left rounded-2xl overflow-hidden border transition-all ${
                isCurrent ? 'ring-2 ring-offset-1' : 'border-[#DCE5DF] hover:border-[#B6C7BD]'
              }`}
              style={
                isCurrent
                  ? {
                      borderColor: s.accentHex,
                      boxShadow: `0 0 0 1px ${s.accentHex}`,
                    }
                  : undefined
              }
            >
              <div className={`relative h-24 w-full bg-gradient-to-br ${s.previewGradient} overflow-hidden`}>
                <img
                  src={s.bannerImage}
                  alt={s.bannerImageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-white">
                  <span className="flex items-center gap-1.5 text-xs font-bold">
                    <Icon className="w-3.5 h-3.5" />
                    {s.shortLabel}
                  </span>
                  {isCurrent && (
                    <span className="w-5 h-5 rounded-full bg-white text-[#11261E] flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3 bg-white space-y-1">
                <div className="text-xs font-bold text-[#11261E]">{s.label}</div>
                <div className="text-[11px] text-[#5E7268] leading-snug">{s.monthsLabel}</div>
                <div className="text-[11px] text-[#6B8075] leading-snug line-clamp-2">
                  {s.description}
                </div>
                {isCurrent && (
                  <div
                    className="pt-1 text-[11px] font-semibold"
                    style={{ color: s.accentHex }}
                  >
                    {isManual ? 'Tanlangan' : 'Faol (avtomatik)'}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Detailed winter & seasonal effect controls */}
      <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E6EEE9]">
        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-[#11261E]">
              Qor, gul barglari va kuzgi barg effekti
            </div>
            <div className="text-xs text-[#5E7268]">
              Har bir faslga mos jonli zarrachalar animatsiyasini ko‘rsatish
            </div>
          </div>
          <input
            type="checkbox"
            checked={prefs.particlesEnabled}
            onChange={(e) => updatePrefs({ particlesEnabled: e.target.checked })}
            className="mt-1 w-4 h-4 rounded accent-[#135E7A]"
          />
        </label>

        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-[#11261E]">Yangi yil chiroqlari (girlyanda)</div>
            <div className="text-xs text-[#5E7268]">
              Qish rejimida yuqori panel ostida bayram chiroqlarini yoqish
            </div>
          </div>
          <input
            type="checkbox"
            checked={prefs.garlandEnabled}
            onChange={(e) => updatePrefs({ garlandEnabled: e.target.checked })}
            className="mt-1 w-4 h-4 rounded accent-[#135E7A]"
          />
        </label>

        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-[#11261E]">Qor qoplamalari va muz bezaklari</div>
            <div className="text-xs text-[#5E7268]">
              Qishki kartalar ustidagi qor naqshlari va shaffof muzli sarlavha
            </div>
          </div>
          <input
            type="checkbox"
            checked={prefs.frostAccents}
            onChange={(e) => updatePrefs({ frostAccents: e.target.checked })}
            className="mt-1 w-4 h-4 rounded accent-[#135E7A]"
          />
        </label>

        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-[#11261E]">Mavsumiy tabrik banneri</div>
            <div className="text-xs text-[#5E7268]">
              Boshqaruv panelida Yangi yil sanagichi va mavsumiy tavsiyani ko‘rsatish
            </div>
          </div>
          <input
            type="checkbox"
            checked={prefs.showGreetingBanner}
            onChange={(e) => updatePrefs({ showGreetingBanner: e.target.checked })}
            className="mt-1 w-4 h-4 rounded accent-[#135E7A]"
          />
        </label>

        <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div>
            <div className="text-sm font-semibold text-[#11261E]">Qor yog‘ish intensivligi</div>
            <div className="text-xs text-[#5E7268]">
              Telefon batareyasini tejash uchun yengil rejimni tanlashingiz mumkin
            </div>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#EEF3F7] gap-1 self-start sm:self-center">
            {(
              [
                { id: 'light', label: 'Yengil' },
                { id: 'medium', label: 'O‘rta' },
                { id: 'heavy', label: 'Ko‘p qor' },
              ] as { id: SnowIntensity; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updatePrefs({ snowIntensity: opt.id })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  prefs.snowIntensity === opt.id
                    ? 'bg-white text-[#135E7A] shadow-xs'
                    : 'text-[#5E7268] hover:text-[#11261E]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
