import {
  type Direction,
  type PersistedState,
  resolveOptions,
} from '../core/options';

const STORAGE_KEY = 'markwa:v1';
const THEME_KEY = 'markwa:theme';

export type ThemePreference = 'system' | 'light' | 'dark';

function isDirection(value: unknown): value is Direction {
  return value === 'md-to-wa' || value === 'wa-to-md';
}

export function loadState(): PersistedState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const record = parsed as Record<string, unknown>;
    if (record.v !== 1) return null;
    if (!isDirection(record.direction)) return null;
    if (typeof record.input !== 'string') return null;

    const options = resolveOptions(
      record.options && typeof record.options === 'object'
        ? (record.options as Record<string, unknown>)
        : undefined
    );

    return {
      v: 1,
      direction: record.direction,
      input: record.input,
      options,
    };
  } catch {
    return null;
  }
}

export function saveState(state: PersistedState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or security errors gracefully (REQ-9.2)
  }
}

export function clearSavedState(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadThemePreference(): ThemePreference {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'system';
    }
    const raw = window.localStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
    return 'system';
  } catch {
    return 'system';
  }
}

export function saveThemePreference(pref: ThemePreference): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Ignore storage errors
  }
}
