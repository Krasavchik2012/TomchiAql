import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ViewId } from '../types';

export type ThemeMode = 'light' | 'dark';
export type FontScale = 'normal' | 'large';
export type NavMode = 'simple' | 'full';
export type AppLang = 'uz-latn' | 'uz-cyrl' | 'ru';

const PREFS_STORAGE_KEY = 'tomchiaql_ui_prefs_v1';

interface StoredPrefs {
  theme: ThemeMode;
  fontScale: FontScale;
  navMode: NavMode;
  lang: AppLang;
}

const DEFAULT_PREFS: StoredPrefs = {
  theme: 'light',
  fontScale: 'normal',
  navMode: 'full',
  lang: 'uz-latn',
};

function readPrefs(): StoredPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      fontScale: parsed.fontScale === 'large' ? 'large' : 'normal',
      navMode: parsed.navMode === 'simple' ? 'simple' : 'full',
      lang:
        parsed.lang === 'uz-cyrl' || parsed.lang === 'ru' || parsed.lang === 'uz-latn'
          ? parsed.lang
          : 'uz-latn',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * Converts Uzbek Latin text into authentic Uzbek Cyrillic (cleanly handling
 * digraphs sh/ch/yo/ya/yu/ye/o‘/g‘ and soft apostrophes).
 */
export function toUzbekCyrillic(input: string): string {
  if (!input) return input;
  let s = input
    // Normalize apostrophe variants
    .replace(/[ʻʼ`´’]/g, "'");

  // Multi-character sequences first (preserve case)
  const rules: [RegExp, string][] = [
    [/O'/g, 'Ў'],
    [/o'/g, 'ў'],
    [/G'/g, 'Ғ'],
    [/g'/g, 'ғ'],
    [/Sh/g, 'Ш'],
    [/SH/g, 'Ш'],
    [/sh/g, 'ш'],
    [/Ch/g, 'Ч'],
    [/CH/g, 'Ч'],
    [/ch/g, 'ч'],
    [/Yo/g, 'Ё'],
    [/YO/g, 'Ё'],
    [/yo/g, 'ё'],
    [/Ya/g, 'Я'],
    [/YA/g, 'Я'],
    [/ya/g, 'я'],
    [/Yu/g, 'Ю'],
    [/YU/g, 'Ю'],
    [/yu/g, 'ю'],
    [/Ye/g, 'Е'],
    [/YE/g, 'Е'],
    [/ye/g, 'е'],
    [/Ts/g, 'Ц'],
    [/TS/g, 'Ц'],
    [/ts/g, 'ц'],
  ];

  for (const [re, repl] of rules) {
    s = s.replace(re, repl);
  }

  // Word-initial E -> Э
  s = s.replace(/(^|[\s([{"«„-])E/g, '$1Э').replace(/(^|[\s([{"«„-])e/g, '$1э');

  const charMap: Record<string, string> = {
    A: 'А', a: 'а',
    B: 'Б', b: 'б',
    D: 'Д', d: 'д',
    E: 'Е', e: 'е',
    F: 'Ф', f: 'ф',
    G: 'Г', g: 'г',
    H: 'Ҳ', h: 'ҳ',
    I: 'И', i: 'и',
    J: 'Ж', j: 'ж',
    K: 'К', k: 'к',
    L: 'Л', l: 'л',
    M: 'М', m: 'м',
    N: 'Н', n: 'н',
    O: 'О', o: 'о',
    P: 'П', p: 'п',
    Q: 'Қ', q: 'қ',
    R: 'Р', r: 'р',
    S: 'С', s: 'с',
    T: 'Т', t: 'т',
    U: 'У', u: 'у',
    V: 'В', v: 'в',
    X: 'Х', x: 'х',
    Y: 'Й', y: 'й',
    Z: 'З', z: 'з',
    "'": 'ъ',
  };

  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    // Preserve acronyms/tokens like AI, PDF, NPK, EC, IoT, ESP32, v3, QR, NDVI, Ctrl+K
    out += charMap[ch] ?? ch;
  }
  return out;
}

const RU_VIEW_TITLES: Record<ViewId, string> = {
  dashboard: 'Панель управления',
  farms: 'Хозяйства',
  fields: 'Поля и культуры',
  map: 'Карта полей',
  sensors: 'Наблюдения и IoT',
  irrigation: 'Управление поливом',
  planner: 'Умный расчёт воды',
  calendar: 'Агрокалендарь',
  deficit: 'Очередь и дефицит',
  agronomy: 'Промывка и NPK',
  economics: 'Экономика и субсидии',
  impact: 'Эффективность и рейтинг',
  weather: 'Погода и риски',
  simulator: 'Симулятор сезона',
  rotation: 'Севооборот на 3 года',
  exchange: 'Биржа воды и потери',
  voiceDiary: 'Голосовой дневник',
  assistant: 'Голосовой ИИ-агроном',
  chat: 'Личный чат',
  diagnosis: 'ИИ-анализ болезней',
  monitor: 'Фото и видео поля',
  presentation: 'Презентация (слайды)',
  library: 'Библиотека',
  learning: 'Учебный центр',
  reports: 'Отчёты и паспорт',
  settings: 'Настройки',
};

const RU_GROUP_LABELS: Record<string, string> = {
  'Xo‘jalik va dala': 'Хозяйство и поле',
  'Suv, iqlim va agro': 'Вода, климат и агро',
  'AI va media': 'ИИ и медиа',
  'Bilim va tizim': 'Знания и система',
};

export interface PreferencesContextValue {
  theme: ThemeMode;
  fontScale: FontScale;
  navMode: NavMode;
  lang: AppLang;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleFontScale: () => void;
  setFontScale: (scale: FontScale) => void;
  toggleNavMode: () => void;
  setNavMode: (mode: NavMode) => void;
  setLang: (lang: AppLang) => void;
  cycleLang: () => void;
  translateText: (uzLatinText: string, ruFallback?: string) => string;
  translateViewTitle: (id: ViewId, uzLatinTitle: string) => string;
  translateGroupLabel: (uzLatinLabel: string) => string;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<StoredPrefs>(() => readPrefs());

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = prefs.theme;
    root.dataset.font = prefs.fontScale;
    root.lang = prefs.lang === 'ru' ? 'ru' : 'uz';
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota issues
    }
  }, [prefs]);

  const setTheme = useCallback((theme: ThemeMode) => {
    setPrefs((p) => ({ ...p, theme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  const setFontScale = useCallback((fontScale: FontScale) => {
    setPrefs((p) => ({ ...p, fontScale }));
  }, []);

  const toggleFontScale = useCallback(() => {
    setPrefs((p) => ({ ...p, fontScale: p.fontScale === 'large' ? 'normal' : 'large' }));
  }, []);

  const setNavMode = useCallback((navMode: NavMode) => {
    setPrefs((p) => ({ ...p, navMode }));
  }, []);

  const toggleNavMode = useCallback(() => {
    setPrefs((p) => ({ ...p, navMode: p.navMode === 'simple' ? 'full' : 'simple' }));
  }, []);

  const setLang = useCallback((lang: AppLang) => {
    setPrefs((p) => ({ ...p, lang }));
  }, []);

  const cycleLang = useCallback(() => {
    setPrefs((p) => ({
      ...p,
      lang:
        p.lang === 'uz-latn' ? 'uz-cyrl' : p.lang === 'uz-cyrl' ? 'ru' : 'uz-latn',
    }));
  }, []);

  const translateText = useCallback(
    (uzLatinText: string, ruFallback?: string) => {
      if (prefs.lang === 'uz-cyrl') return toUzbekCyrillic(uzLatinText);
      if (prefs.lang === 'ru' && ruFallback) return ruFallback;
      return uzLatinText;
    },
    [prefs.lang]
  );

  const translateViewTitle = useCallback(
    (id: ViewId, uzLatinTitle: string) => {
      if (prefs.lang === 'ru') return RU_VIEW_TITLES[id] || uzLatinTitle;
      if (prefs.lang === 'uz-cyrl') return toUzbekCyrillic(uzLatinTitle);
      return uzLatinTitle;
    },
    [prefs.lang]
  );

  const translateGroupLabel = useCallback(
    (uzLatinLabel: string) => {
      if (prefs.lang === 'ru') return RU_GROUP_LABELS[uzLatinLabel] || uzLatinLabel;
      if (prefs.lang === 'uz-cyrl') return toUzbekCyrillic(uzLatinLabel);
      return uzLatinLabel;
    },
    [prefs.lang]
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme: prefs.theme,
      fontScale: prefs.fontScale,
      navMode: prefs.navMode,
      lang: prefs.lang,
      toggleTheme,
      setTheme,
      toggleFontScale,
      setFontScale,
      toggleNavMode,
      setNavMode,
      setLang,
      cycleLang,
      translateText,
      translateViewTitle,
      translateGroupLabel,
    }),
    [
      prefs,
      toggleTheme,
      setTheme,
      toggleFontScale,
      setFontScale,
      toggleNavMode,
      setNavMode,
      setLang,
      cycleLang,
      translateText,
      translateViewTitle,
      translateGroupLabel,
    ]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
};

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
