import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { AspectRatioMode, SurroundMode } from './qrRenderer';

export interface PlateRecord {
  plate: string;
  label?: string;
  updatedAt: number;
}

export type ThemeMode = 'dark' | 'light';

export interface AppSettings {
  autoMaxBrightness: boolean;
  aspectRatio: AspectRatioMode;
  surround: SurroundMode;
  exportWidth: number;
  exportHeight: number;
  showFloatingWidget: boolean;
  theme?: ThemeMode;
}

const KEYS = {
  favorites: 'kmb_qr_favorites_v1',
  history: 'kmb_qr_history_v1',
  settings: 'kmb_qr_settings_v1',
} as const;

export const DEFAULT_FAVORITES: PlateRecord[] = [
  { plate: 'AB1234', label: '預設測試車牌', updatedAt: Date.now() },
  { plate: 'VK8296', label: '九巴測試 A', updatedAt: Date.now() - 1000 },
  { plate: 'WA756', label: '九巴測試 B', updatedAt: Date.now() - 2000 },
];

export const DEFAULT_SETTINGS: AppSettings = {
  autoMaxBrightness: true,
  aspectRatio: '16:9',
  surround: 'white',
  exportWidth: 1280,
  exportHeight: 720,
  showFloatingWidget: false,
};

async function readRaw(key: string): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    const { value } = await Preferences.get({ key });
    return value;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function writeRaw(key: string, value: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Preferences.set({ key, value });
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export async function loadFavorites(): Promise<PlateRecord[]> {
  const raw = await readRaw(KEYS.favorites);
  if (!raw) return DEFAULT_FAVORITES;
  try {
    const parsed = JSON.parse(raw) as PlateRecord[];
    return Array.isArray(parsed) ? parsed : DEFAULT_FAVORITES;
  } catch {
    return DEFAULT_FAVORITES;
  }
}

export async function saveFavorites(items: PlateRecord[]): Promise<void> {
  await writeRaw(KEYS.favorites, JSON.stringify(items));
}

export async function loadHistory(): Promise<PlateRecord[]> {
  const raw = await readRaw(KEYS.history);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as PlateRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveHistory(items: PlateRecord[]): Promise<void> {
  await writeRaw(KEYS.history, JSON.stringify(items.slice(0, 50)));
}

export async function loadSettings(): Promise<AppSettings> {
  const raw = await readRaw(KEYS.settings);
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await writeRaw(KEYS.settings, JSON.stringify(settings));
}
