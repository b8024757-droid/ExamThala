import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ThemePreference } from '@/types/models';

const THEME_STORAGE_KEY = 'examthala-theme';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  hasExplicitPreference: boolean;
  setPreference: (next: ThemePreference) => void;
  applyDefaultPreference: (serverDefault: string | null | undefined) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredPreference(): { preference: ThemePreference; explicit: boolean } {
  if (typeof window === 'undefined') return { preference: 'light', explicit: false };
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return { preference: stored, explicit: true };
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return { preference: 'light', explicit: false };
}

function isThemePreference(value: string | null | undefined): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [initial] = useState(readStoredPreference);
  const [preference, setPreferenceState] = useState<ThemePreference>(initial.preference);
  const [hasExplicitPreference, setHasExplicitPreference] = useState<boolean>(initial.explicit);
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    setHasExplicitPreference(true);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Non-critical storage fallback
    }
  }, []);

  // Applies the backend default theme ONLY when the visitor has not explicitly
  // chosen their own theme preference in localStorage.
  const applyDefaultPreference = useCallback(
    (serverDefault: string | null | undefined) => {
      if (hasExplicitPreference) return;
      if (isThemePreference(serverDefault)) {
        setPreferenceState(serverDefault);
      }
    },
    [hasExplicitPreference]
  );

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setPreference(next);
  }, [resolvedTheme, setPreference]);

  return (
    <ThemeContext.Provider
      value={{
        preference,
        resolvedTheme,
        hasExplicitPreference,
        setPreference,
        applyDefaultPreference,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
