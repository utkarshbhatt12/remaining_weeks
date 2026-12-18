'use client';

import type React from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { type Theme, getThemeById, themes } from '../types/theme';
import { storageGet, storageSet } from '../utils/storage';

interface ThemeContextType {
  theme: Theme;
  setThemeById: (id: string) => void;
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

// Apply theme to document
const applyTheme = (theme: Theme) => {
  const root = document.documentElement;

  for (const key in theme.colors) {
    if (Object.prototype.hasOwnProperty.call(theme.colors, key)) {
      const value = theme.colors[key as keyof typeof theme.colors];
      root.style.setProperty(`--${key}`, value);
    }
  }

  // Set dark/light mode
  if (theme.type === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
};

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  children,
  defaultThemeId,
}) => {
  const [theme, setTheme] = useState<Theme>(() =>
    getThemeById(defaultThemeId || getDefaultThemeId()),
  );

  const setThemeById = useCallback((id: string) => {
    const newTheme = getThemeById(id);
    setTheme(newTheme);

    // Save theme preference to storage
    if (isExtensionContext) {
      storageSet({ themeId: id });
    }

    // Apply theme to document
    applyTheme(newTheme);
  }, []);

  // Listen for system theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = () => {
      // Only update if no theme is saved in storage
      if (isExtensionContext) {
        storageGet<{ themeId?: string }>(['themeId'], (result) => {
          if (!result.themeId) {
            setThemeById(getDefaultThemeId());
          }
        });
      } else {
        setThemeById(getDefaultThemeId());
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
  }, [setThemeById]);

  // Load theme from storage on mount
  useEffect(() => {
    if (isExtensionContext) {
      storageGet<{ themeId?: string }>(['themeId'], (result) => {
        setThemeById(result.themeId || getDefaultThemeId());
      });
    } else {
      setThemeById(getDefaultThemeId());
    }
  }, [setThemeById]);

  // Re-apply the stored theme when another part of the app (e.g. backup
  // import) updates the themeId in storage.
  useEffect(() => {
    const handleThemeChanged = () => {
      if (isExtensionContext) {
        storageGet<{ themeId?: string }>(['themeId'], (result) => {
          setThemeById(result.themeId || getDefaultThemeId());
        });
      } else {
        setThemeById(getDefaultThemeId());
      }
    };

    window.addEventListener('rw:theme-changed', handleThemeChanged);
    return () =>
      window.removeEventListener('rw:theme-changed', handleThemeChanged);
  }, [setThemeById]);

  const contextValue = useMemo(
    () => ({ theme, setThemeById }),
    [theme, setThemeById],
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
