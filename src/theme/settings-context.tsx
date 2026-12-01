import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';

import { palettes, type Palette, type Scheme } from './colors';

export type ThemeMode = 'light' | 'dark' | 'system';

export type Settings = {
  themeMode: ThemeMode;
  /** Dark map while recording, whatever theme is picked */
  darkMapWhileRecording: boolean;
  /** Switch to dark at sunset (needs location — wired up in step 6) */
  darkAtSunset: boolean;
  /** Keep the screen awake during a ride */
  keepScreenOn: boolean;
};

const DEFAULTS: Settings = {
  themeMode: 'system',
  darkMapWhileRecording: true,
  darkAtSunset: false,
  keepScreenOn: true,
};

const STORAGE_KEY = 'mototrack.settings.v1';

type SettingsContextValue = {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  /** The scheme actually on screen once System is resolved */
  scheme: Scheme;
  colors: Palette;
  /** False until saved settings are read, so the app never flashes the wrong theme */
  ready: boolean;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setSettings({ ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) });
      })
      .catch(() => {
        // Corrupt or missing settings: fall back to defaults.
      })
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const scheme: Scheme =
    settings.themeMode === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : settings.themeMode;

  const value = useMemo(
    () => ({ settings, update, scheme, colors: palettes[scheme], ready }),
    [settings, update, scheme, ready],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}

/** Shortcut for components that only need colours. */
export function useTheme() {
  const { colors, scheme } = useSettings();
  return { colors, scheme };
}
