import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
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

import { isAfterDark } from '@/utils/sun';

import { palettes, type Palette, type Scheme } from './colors';

export type ThemeMode = 'light' | 'dark' | 'system';

export type Settings = {
  themeMode: ThemeMode;
  /** Dark map while recording, whatever theme is picked */
  darkMapWhileRecording: boolean;
  /** Switch to dark between sunset and sunrise (uses the last known location) */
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

const STORAGE_KEY = 'serpantina.settings.v1';
/** Key used before the rename from MotoTrack; read once so saved settings carry over */
const LEGACY_STORAGE_KEY = 'mototrack.settings.v1';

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
      .then((raw) => raw ?? AsyncStorage.getItem(LEGACY_STORAGE_KEY))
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

  const afterDark = useAfterDark(settings.darkAtSunset);

  const chosen: Scheme =
    settings.themeMode === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : settings.themeMode;
  const scheme: Scheme = settings.darkAtSunset && afterDark ? 'dark' : chosen;

  const value = useMemo(
    () => ({ settings, update, scheme, colors: palettes[scheme], ready }),
    [settings, update, scheme, ready],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/**
 * Re-checks every minute whether the sun has set where you are.
 * Uses the last known position only if location is already allowed — it never asks.
 */
function useAfterDark(enabled: boolean): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let place: { lat: number; lng: number } | null = null;
    const check = () => alive && setDark(isAfterDark(new Date(), place));
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.granted) {
          const last = await Location.getLastKnownPositionAsync();
          if (last) place = { lat: last.coords.latitude, lng: last.coords.longitude };
        }
      } catch {
        // fall back to fixed evening hours
      }
      check();
    })();
    check();
    const id = setInterval(check, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [enabled]);
  return enabled && dark;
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
