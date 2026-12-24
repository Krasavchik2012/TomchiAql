import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SEASONAL_PREFS,
  detectSeasonByDate,
  loadSeasonalPrefs,
  saveSeasonalPrefs,
  SEASON_META,
  SeasonId,
  SeasonMeta,
  SeasonMode,
  SeasonalPrefs,
} from '../lib/seasons';

interface SeasonalContextValue {
  prefs: SeasonalPrefs;
  activeSeason: SeasonId;
  detectedSeason: SeasonId;
  meta: SeasonMeta;
  updatePrefs: (patch: Partial<SeasonalPrefs>) => void;
  setMode: (mode: SeasonMode) => void;
  resetPrefs: () => void;
}

const SeasonalContext = createContext<SeasonalContextValue | null>(null);

export const SeasonalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<SeasonalPrefs>(() => loadSeasonalPrefs());
  const [detectedSeason, setDetectedSeason] = useState<SeasonId>(() => detectSeasonByDate());

  // Re-check calendar season periodically in case tab stays open across month boundary
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = detectSeasonByDate();
      setDetectedSeason((prev) => (prev === next ? prev : next));
    }, 60 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeSeason: SeasonId = prefs.mode === 'auto' ? detectedSeason : prefs.mode;
  const meta = SEASON_META[activeSeason];

  // Sync data-season attribute and mobile browser theme-color
  useEffect(() => {
    document.documentElement.dataset.season = activeSeason;
    document.documentElement.dataset.frost = prefs.frostAccents && activeSeason === 'winter' ? 'on' : 'off';

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', meta.themeColor);
    }
  }, [activeSeason, meta.themeColor, prefs.frostAccents]);

  const updatePrefs = useCallback((patch: Partial<SeasonalPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveSeasonalPrefs(next);
      return next;
    });
  }, []);

  const setMode = useCallback(
    (mode: SeasonMode) => {
      updatePrefs({ mode });
    },
    [updatePrefs]
  );

  const resetPrefs = useCallback(() => {
    setPrefs(DEFAULT_SEASONAL_PREFS);
    saveSeasonalPrefs(DEFAULT_SEASONAL_PREFS);
  }, []);

  const value = useMemo<SeasonalContextValue>(
    () => ({
      prefs,
      activeSeason,
      detectedSeason,
      meta,
      updatePrefs,
      setMode,
      resetPrefs,
    }),
    [prefs, activeSeason, detectedSeason, meta, updatePrefs, setMode, resetPrefs]
  );

  return <SeasonalContext.Provider value={value}>{children}</SeasonalContext.Provider>;
};

export function useSeason(): SeasonalContextValue {
  const ctx = useContext(SeasonalContext);
  if (!ctx) {
    throw new Error('useSeason must be used within SeasonalProvider');
  }
  return ctx;
}
