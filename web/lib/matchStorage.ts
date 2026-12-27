/**
 * Persistent storage for in-progress matches.
 * Uses localStorage so the player can close the browser and resume later.
 */
import { MatchState, matchStateFromJson } from '@/models/MatchState';
import { GameState, gameStateFromJson } from '@/models/GameState';
import {
  validateSavedGamePayload,
  readPresentationLog,
  isSupportedSaveVersion,
  isObject,
  SAVE_VERSION,
  PresentationLog,
} from './savedGameValidator';

const MATCH_KEY = 'mahjong_match_in_progress';
export type MatchSaveSlot = 'solo' | 'daily' | `parlour-${number}`;

function keyFor(slot: MatchSaveSlot): string {
  // Keep the original key for existing solo saves and backwards compatibility.
  return slot === 'solo' ? MATCH_KEY : `${MATCH_KEY}:${slot}`;
}

export interface SavedGame {
  match: MatchState | null;
  game: GameState | null;
  savedAt: string;
  version: number;
  /** Present only when the stored payload carried a well-formed log. Never written by saveGame yet. */
  presentationLog?: PresentationLog;
}

/**
 * Bring a stored payload up to SAVE_VERSION so a player mid-match keeps their game
 * across a format change. Null when the version is unknown — a newer build wrote it,
 * or it is not a save at all — and the caller discards it.
 */
function migrateSavedPayload(parsed: unknown): Record<string, unknown> | null {
  if (!isObject(parsed)) return null;
  const payload = parsed;

  switch (payload['version']) {
    case SAVE_VERSION:
      return payload;
    // v1 → v2: the presentation log added in v2 is optional, so an absent key
    // is already a valid v2 payload and nothing needs moving.
    case 1:
      return { ...payload, version: SAVE_VERSION };
    default:
      return null;
  }
}

/**
 * Write a migrated payload back so the record on disk stops being legacy. Called only
 * after the payload validated, and swallows its own errors: a failed write leaves the
 * original save readable, so a full quota must never cost the player their match.
 */
function persistMigration(migrated: Record<string, unknown>, slot: MatchSaveSlot): void {
  try {
    localStorage.setItem(keyFor(slot), JSON.stringify(migrated));
  } catch {
    // Quota exceeded or private mode — the in-memory migration still stands.
  }
}

function isBrowser(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    // Some browsers throw SecurityError on the storage getter itself.
    return false;
  }
}

export function saveGame(match: MatchState | null, game: GameState | null, slot: MatchSaveSlot = 'solo'): void {
  if (!isBrowser()) return;
  try {
    const payload: SavedGame = {
      match: match?.phase === 'playing' && game ? { ...match, currentHand: game } : match,
      game,
      savedAt: new Date().toISOString(),
      version: SAVE_VERSION,
    };
    localStorage.setItem(keyFor(slot), JSON.stringify(payload));
  } catch {
    // Storage quota exceeded or private mode — silently ignore.
  }
}

function decodeSave(migrated: Record<string, unknown>): SavedGame | null {
  if (!validateSavedGamePayload(migrated).ok) return null;
  try {
    const rawMatch = migrated['match'];
    const rawGame = migrated['game'];
    const match = rawMatch ? matchStateFromJson(rawMatch as Record<string, any>) : null;
    const game = rawGame
      ? gameStateFromJson(rawGame as Record<string, any>)
      : match?.currentHand ?? null;

    // Read defensively: nothing reads savedAt, so a missing one may not cost a match.
    const savedAt = migrated['savedAt'];

    return {
      match,
      game,
      savedAt: typeof savedAt === 'string' ? savedAt : '',
      version: SAVE_VERSION,
      presentationLog: readPresentationLog(migrated),
    };
  } catch {
    return null;
  }
}

/**
 * Read the stored save. `persist` writes a migrated payload back, which only the
 * resume path wants — a screen merely asking whether a save exists should not pay
 * for a full serialise and write.
 */
function readSavedGame(persist: boolean, slot: MatchSaveSlot): SavedGame | null | 'blocked' {
  if (typeof window === 'undefined') return null;
  let raw: string | null;
  try {
    raw = localStorage.getItem(keyFor(slot));
  } catch {
    // A blocked read says nothing about the saved match's integrity.
    return 'blocked';
  }
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);

    // Gate the version as stored — an unrecognised version never reaches the
    // migrator, and the shape rules below are only ever applied to a payload the
    // migrator has brought up to the current format.
    if (!isObject(parsed) || !isSupportedSaveVersion(parsed)) {
      clearSavedGame(slot);
      return null;
    }

    const migrated = migrateSavedPayload(parsed);
    if (!migrated) {
      clearSavedGame(slot);
      return null;
    }

    const saved = decodeSave(migrated);
    if (saved) {
      if (persist && migrated !== parsed) persistMigration(migrated, slot);
      return saved;
    }

    // Earlier writers could leave the opening deal in currentHand. Prefer
    // the live game and fall back to that older snapshot only if necessary.
    const match = migrated.match;
    if (isObject(match) && (match.phase === 'playing' || match.phase === 'betweenHands')) {
      const candidates = [migrated.game, match.currentHand].filter(isObject);
      // A lost recap must not cost the player the already-settled match.
      const betweenHands = match.phase === 'betweenHands';
      for (const game of betweenHands ? [...candidates, null] : candidates) {
        const repaired = { ...migrated, game, match: { ...match, currentHand: betweenHands ? null : game } };
        const restored = decodeSave(repaired);
        if (restored) {
          if (persist) persistMigration(repaired, slot);
          return restored;
        }
      }
    }
    clearSavedGame(slot);
    return null;
  } catch {
    clearSavedGame(slot);
    return null;
  }
}

export function loadGame(slot: MatchSaveSlot = 'solo', onBlocked?: () => void): SavedGame | null {
  const saved = readSavedGame(true, slot);
  if (saved !== 'blocked') return saved;
  // Retry a transient read once before switching this table to in-memory play.
  const retry = readSavedGame(true, slot);
  if (retry !== 'blocked') return retry;
  onBlocked?.();
  return null;
}

export function clearSavedGame(slot: MatchSaveSlot = 'solo'): void {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem(keyFor(slot));
  } catch {
    // ignore
  }
}

/** An unreadable slot must not be offered for resume or silently overwritten. */
export function soloSaveStatus(): 'blocked' | 'active' | 'empty' {
  const saved = readSavedGame(false, 'solo');
  if (saved === 'blocked') return 'blocked';
  return saved?.match && saved.match.phase !== 'finished' ? 'active' : 'empty';
}

export function canResume(): boolean {
  return soloSaveStatus() === 'active';
}
