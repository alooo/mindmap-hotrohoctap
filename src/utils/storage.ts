import { StudentProfile, StudyDeck, ThemeMode } from '../types';

const DECKS_KEY = 'mindpath_decks_v3';
const ACTIVE_DECK_KEY = 'mindpath_active_deck_v3';
const PROFILE_KEY = 'mindpath_profile_v3';
const THEME_KEY = 'mindpath_theme_v3';
const API_KEY_STORAGE = 'mindpath_openrouter_api_key_v1';

export const DEFAULT_PROFILE: StudentProfile = {
  name: 'Minh Anh',
  grade: 9,
  xp: 120,
  combo: 0,
  bestCombo: 2,
  pomodoroSessions: 1,
};

export function loadDecks(): StudyDeck[] | null {
  try {
    const raw = localStorage.getItem(DECKS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Basic schema guard for v3 decks
      if (parsed[0] && Array.isArray(parsed[0].branches) && Array.isArray(parsed[0].questions)) {
        return parsed;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDecks(decks: StudyDeck[]): void {
  try {
    localStorage.setItem(DECKS_KEY, JSON.stringify(decks));
  } catch (err) {
    console.error('Failed to save decks:', err);
  }
}

export function loadActiveDeckId(): string | null {
  return localStorage.getItem(ACTIVE_DECK_KEY);
}

export function saveActiveDeckId(id: string): void {
  localStorage.setItem(ACTIVE_DECK_KEY, id);
}

export function loadProfile(): StudentProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const merged = { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
    if (typeof merged.grade !== 'number' || merged.grade < 6 || merged.grade > 12) {
      merged.grade = 9;
    }
    return merged;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: StudentProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadTheme(): ThemeMode {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === 'dark' || stored === 'paper-dark' ? 'dark' : 'light';
}

export function saveTheme(theme: ThemeMode): void {
  localStorage.setItem(THEME_KEY, theme);
}

export function getApiKey(): string {
  const stored = localStorage.getItem(API_KEY_STORAGE);
  if (stored && stored.trim()) return stored.trim();
  const envKey = import.meta.env.VITE_OPENROUTER_API_KEY;
  return typeof envKey === 'string' ? envKey.trim() : '';
}

export function saveApiKey(key: string): void {
  const trimmed = key.trim();
  if (trimmed) {
    localStorage.setItem(API_KEY_STORAGE, trimmed);
  } else {
    localStorage.removeItem(API_KEY_STORAGE);
  }
}

export function exportAllDataToJson(decks: StudyDeck[], profile: StudentProfile): void {
  const payload = {
    app: 'MindPath AI',
    version: 3,
    exportedAt: new Date().toISOString(),
    profile,
    decks,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mindpath-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importAllDataFromJson(
  file: File
): Promise<{ decks: StudyDeck[]; profile?: StudentProfile }> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const decks: StudyDeck[] = Array.isArray(parsed) ? parsed : parsed?.decks;
  if (!Array.isArray(decks) || decks.length === 0 || !Array.isArray(decks[0]?.branches)) {
    throw new Error('Tệp JSON không đúng định dạng MindPath AI v3.');
  }
  return {
    decks,
    profile: parsed?.profile,
  };
}
