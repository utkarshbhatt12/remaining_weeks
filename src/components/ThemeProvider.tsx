'use client';

import type React from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  type Theme,
  type ThemeSchedule,
  getThemeById,
  themes,
} from '../types/theme';
import { storageGet, storageSet } from '../utils/storage';
import {
  getAccentForeground,
  getScheduledThemeId,
  normalizeAccentColor,
  normalizeThemeSchedule,
} from '../utils/theme';

interface ThemeContextType {
  theme: Theme;
  setThemeById: (id: string) => void;
  customAccent: string | null;
  setCustomAccent: (accent: string | null) => void;
  schedule: ThemeSchedule;
  setSchedule: (schedule: ThemeSchedule) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultThemeId?: string;
}

// Function to get system color scheme preference
const getSystemThemePreference = (): 'light' | 'dark' => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return 'dark'; // Default to dark if matchMedia is not available
};

// Function to get default theme based on system preference
const getDefaultThemeId = (): string => {
  const preference = getSystemThemePreference();
  // Find the first theme that matches the system preference
  const defaultTheme = themes.find((theme) => theme.type === preference);
  return defaultTheme
    ? defaultTheme.id
    : preference === 'dark'
    ? 'dark-default'
    : 'light-default';
};

// Check if running in a browser extension environment
const isExtensionContext =
  typeof chrome !== 'undefined' && typeof chrome.storage !== 'undefined';

// Apply theme to document, optionally overriding the accent color
const applyTheme = (theme: Theme, customAccent?: string | null) => {
  const root = document.documentElement;

  for (const key in theme.colors) {
    if (Object.prototype.hasOwnProperty.call(theme.colors, key)) {
      const value = theme.colors[key as keyof typeof theme.colors];
      root.style.setProperty(`--${key}`, value);
    }
  }

  const accent = normalizeAccentColor(customAccent);
  if (accent) {
    root.style.setProperty('--primary', accent);
    root.style.setProperty('--primaryForeground', getAccentForeground(accent));
  }

  // Set dark/light mode
  if (theme.type === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
};

const SCHEDULE_CHECK_INTERVAL_MS = 60_000;

type StoredThemeSettings = {
  themeId?: string;
  themeSchedule?: string;
  customAccent?: string;
};

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  children,
  defaultThemeId,
}) => {
  const [theme, setTheme] = useState<Theme>(() =>
    getThemeById(defaultThemeId || getDefaultThemeId()),
  );
  const [customAccent, setCustomAccentState] = useState<string | null>(null);
  const [schedule, setScheduleState] = useState<ThemeSchedule>('manual');

  const themeRef = useRef(theme);
  const accentRef = useRef<string | null>(customAccent);
  const scheduleRef = useRef<ThemeSchedule>(schedule);
  const defaultThemeIdRef = useRef(defaultThemeId);

  const applyThemeState = useCallback((nextTheme: Theme, accent: string | null) => {
    themeRef.current = nextTheme;
    setTheme(nextTheme);
    applyTheme(nextTheme, accent);
  }, []);

  // Apply theme, accent and schedule values loaded from storage
  const applyStoredSettings = useCallback(
    (result: StoredThemeSettings) => {
      const loadedSchedule = normalizeThemeSchedule(result.themeSchedule);
      const loadedAccent = normalizeAccentColor(result.customAccent);

      scheduleRef.current = loadedSchedule;
      setScheduleState(loadedSchedule);
      accentRef.current = loadedAccent;
      setCustomAccentState(loadedAccent);

      const themeId =
        loadedSchedule === 'auto'
          ? getScheduledThemeId()
          : result.themeId ||
            defaultThemeIdRef.current ||
            getDefaultThemeId();

      applyThemeState(getThemeById(themeId), loadedAccent);
    },
    [applyThemeState],
  );

  const setThemeById = useCallback(
    (id: string) => {
      const newTheme = getThemeById(id);
      applyThemeState(newTheme, accentRef.current);

      const storageUpdate: Record<string, unknown> = { themeId: id };

      // Choosing an explicit theme while auto scheduling is active switches
      // the schedule back to manual so the choice sticks.
      if (scheduleRef.current === 'auto') {
        scheduleRef.current = 'manual';
        setScheduleState('manual');
        storageUpdate.themeSchedule = 'manual';
      }

      if (isExtensionContext) {
        storageSet(storageUpdate);
      }
    },
    [applyThemeState],
  );

  const setCustomAccent = useCallback(
    (accent: string | null) => {
      const normalized = normalizeAccentColor(accent);
      accentRef.current = normalized;
      setCustomAccentState(normalized);
      applyTheme(themeRef.current, normalized);

      if (isExtensionContext) {
        storageSet({ customAccent: normalized });
      }
    },
    [],
  );

  const setSchedule = useCallback(
    (nextSchedule: ThemeSchedule) => {
      const normalized = normalizeThemeSchedule(nextSchedule);
      scheduleRef.current = normalized;
      setScheduleState(normalized);

      if (isExtensionContext) {
        storageSet({ themeSchedule: normalized });
      }

      if (normalized === 'auto') {
        const scheduledId = getScheduledThemeId();
        applyThemeState(getThemeById(scheduledId), accentRef.current);
      } else if (isExtensionContext) {
        // Restore the manually saved theme when leaving auto mode.
        storageGet<{ themeId?: string }>(['themeId'], (result) => {
          if (scheduleRef.current !== 'manual') return;
          const restoredId =
            result.themeId || defaultThemeIdRef.current || getDefaultThemeId();
          applyThemeState(getThemeById(restoredId), accentRef.current);
        });
      }
    },
    [applyThemeState],
  );

  // Listen for system theme changes (manual schedule, no saved theme only)
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = () => {
      if (scheduleRef.current !== 'manual') return;

      if (isExtensionContext) {
        storageGet<{ themeId?: string }>(['themeId'], (result) => {
          if (!result.themeId && scheduleRef.current === 'manual') {
            applyThemeState(getThemeById(getDefaultThemeId()), accentRef.current);
          }
        });
      } else {
        applyThemeState(getThemeById(getDefaultThemeId()), accentRef.current);
      }
    };

    // Add event listener for theme changes
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
    } else {
      // Fallback for older browsers
      mediaQuery.addListener(handleChange);
    }

    // Cleanup
    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleChange);
      } else {
        // Fallback for older browsers
        mediaQuery.removeListener(handleChange);
      }
    };
  }, [applyThemeState]);

  // Load theme, accent and schedule from storage on mount
  useEffect(() => {
    if (isExtensionContext) {
      storageGet<StoredThemeSettings>(
        ['themeId', 'themeSchedule', 'customAccent'],
        applyStoredSettings,
      );
    } else {
      applyStoredSettings({});
    }
  }, [applyStoredSettings]);

  // Reload theme settings when another feature imports a backup
  useEffect(() => {
    const handleThemeChanged = () => {
      if (isExtensionContext) {
        storageGet<StoredThemeSettings>(
          ['themeId', 'themeSchedule', 'customAccent'],
          applyStoredSettings,
        );
      } else {
        applyStoredSettings({});
      }
    };

    window.addEventListener('rw:theme-changed', handleThemeChanged);
    return () => {
      window.removeEventListener('rw:theme-changed', handleThemeChanged);
    };
  }, [applyStoredSettings]);

  // Auto schedule: re-evaluate periodically and when the tab becomes visible
  useEffect(() => {
    if (schedule !== 'auto') return;

    const evaluate = () => {
      const scheduledId = getScheduledThemeId();
      if (themeRef.current.id !== scheduledId) {
        applyThemeState(getThemeById(scheduledId), accentRef.current);
      }
    };

    evaluate();

    const interval = window.setInterval(
      evaluate,
      SCHEDULE_CHECK_INTERVAL_MS,
    );
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        evaluate();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [schedule, applyThemeState]);

  const contextValue = useMemo(
    () => ({
      theme,
      setThemeById,
      customAccent,
      setCustomAccent,
      schedule,
      setSchedule,
    }),
    [theme, setThemeById, customAccent, setCustomAccent, schedule, setSchedule],
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
