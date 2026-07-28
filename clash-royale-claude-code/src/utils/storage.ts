import type { Difficulty } from '@/data/decks';

/**
 * localStorage-backed settings and record.
 *
 * Every access is wrapped because localStorage throws in private-browsing modes
 * on some browsers; the game must never crash over a preference.
 */

const KEY = 'clash-arena:v1';

export interface PersistedState {
  masterVolume: number;
  sfxVolume: number;
  muted: boolean;
  difficulty: Difficulty;
  wins: number;
  losses: number;
  draws: number;
}

export const DEFAULT_STATE: PersistedState = {
  masterVolume: 0.7,
  sfxVolume: 0.8,
  muted: false,
  difficulty: 'normal',
  wins: 0,
  losses: 0,
  draws: 0,
};

export function loadSettings(): PersistedState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    // Spread over defaults so a stored blob from an older version still loads.
    return { ...DEFAULT_STATE, ...parsed };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveSettings(state: PersistedState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable — settings simply won't persist this session.
  }
}
