import type { SettingsState } from '@/store/actions/settingsActions';

const REDUX_SETTINGS_KEY = '16bit-mahjong-redux-settings';
const GAME_SETTINGS_KEY = '16bit-mahjong-settings';

// ── Redux settings persistence ──────────────────────────────────────────

export function saveSettings(settings: SettingsState): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem(REDUX_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // silently fail
  }
}

// ── Game-specific localStorage settings ─────────────────────────────────

export interface GamePreferences {
  turnTimer: number; // seconds (10, 20, 30, 0 = no limit)
  autoPass: boolean;
}

const defaultGamePrefs: GamePreferences = {
  turnTimer: 20,
  autoPass: false,
};

export function loadGamePreferences(): GamePreferences {
  try {
    if (typeof window === 'undefined') return defaultGamePrefs;
    const raw = localStorage.getItem(GAME_SETTINGS_KEY);
    if (!raw) return defaultGamePrefs;
    const prefs: GamePreferences = { ...defaultGamePrefs, ...JSON.parse(raw) };
    if (![0, 10, 20, 30].includes(prefs.turnTimer)) prefs.turnTimer = defaultGamePrefs.turnTimer;
    return prefs;
  } catch {
    return defaultGamePrefs;
  }
}

export function saveGamePreferences(prefs: GamePreferences): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem(GAME_SETTINGS_KEY, JSON.stringify(prefs));
  } catch {
    // silently fail
  }
}

export function clearGameStats(): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('16bit-mahjong-stats');
  } catch {
    // silently fail
  }
}
