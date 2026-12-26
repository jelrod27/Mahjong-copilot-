import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  saveGame,
  loadGame,
  clearSavedGame,
  canResume,
} from '../matchStorage';
import StorageService from '../storageService';
import { MatchState } from '@/models/MatchState';
import { initializeMatch } from '@/engine/matchManager';
import { WindTile } from '@/models/Tile';

const KEY = 'mahjong_match_in_progress';

function createMockMatch(overrides: Partial<MatchState> = {}): MatchState {
  return {
    mode: 'quick',
    difficulty: 'easy',
    currentRound: WindTile.EAST,
    handNumber: 1,
    totalHandsPlayed: 0,
    initialDealerIndex: 0,
    currentDealerIndex: 0,
    initialDealerHasRotated: false,
    playerScores: [500, 0, 0, 0],
    startingScore: 500,
    handResults: [],
    currentHand: null,
    phase: 'playing',
    playerNames: ['You', 'West AI', 'North AI', 'East AI'],
    humanPlayerId: 'human-player',
    ...overrides,
  };
}

describe('storageService', () => {
  it('canResume returns false when empty', () => {
    expect(canResume()).toBe(false);
  });

  it('keeps solo play available when the browser denies access to localStorage', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('Storage blocked', 'SecurityError'); },
    });
    try {
      expect(canResume()).toBe(false);
      expect(loadGame()).toBeNull();
      expect(() => saveGame(createMockMatch(), null)).not.toThrow();
      expect(() => clearSavedGame()).not.toThrow();
    } finally {
      Object.defineProperty(window, 'localStorage', original);
    }
  });

  it('canResume returns false for a finished match', () => {
    const match = createMockMatch({ phase: 'finished' });
    saveGame(match, null);
    expect(canResume()).toBe(false);
  });

  it('canResume returns true for an in-progress match', () => {
    const match = createMockMatch({ phase: 'playing' });
    saveGame(match, null);
    expect(canResume()).toBe(true);
  });

  it('saves and loads a match round-trip', () => {
    const match = createMockMatch({ handNumber: 3, playerScores: [620, 480, 480, 420] });
    saveGame(match, null);
    expect(localStorage.getItem(KEY)).not.toBeNull();

    const loaded = loadGame();
    expect(loaded).not.toBeNull();
    expect(loaded!.match).not.toBeNull();
    expect(loaded!.match!.handNumber).toBe(3);
    expect(loaded!.match!.playerScores).toEqual([620, 480, 480, 420]);
    expect(loaded!.match!.phase).toBe('playing');
    expect(loaded!.match!.difficulty).toBe('easy');
    expect(loaded!.match!.mode).toBe('quick');
  });

  it('cleared storage removes everything', () => {
    saveGame(createMockMatch(), null);
    clearSavedGame();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(loadGame()).toBeNull();
  });

  it('loadGame handles corrupted JSON gracefully', () => {
    localStorage.setItem(KEY, 'not-json');
    expect(loadGame()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('loadGame handles version mismatch gracefully', () => {
    saveGame(createMockMatch(), null);
    expect(loadGame()?.match?.phase).toBe('playing');
    const valid = JSON.parse(localStorage.getItem(KEY)!);
    localStorage.setItem(KEY, JSON.stringify({ ...valid, version: 999 }));
    expect(loadGame()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('restores the game date and dealt tiles after a save', () => {
    const match = initializeMatch({
      mode: 'quick', difficulty: 'easy', humanPlayerId: 'player-0',
      playerNames: ['You', 'West AI', 'North AI', 'East AI'], seed: 'storage-roundtrip',
    });
    const game = match.currentHand!;
    saveGame(match, game);

    const loaded = loadGame()!;
    expect(loaded.match!.currentRound).toBe(WindTile.EAST);
    expect(loaded.game!.id).toBe(game.id);
    expect(loaded.game!.createdAt).toBeInstanceOf(Date);
    expect(loaded.game!.createdAt).toEqual(game.createdAt);
    expect(game.players[0].hand.length).toBeGreaterThan(0);
    expect(loaded.game!.players[0].hand).toEqual(game.players[0].hand);
  });
});

describe('StorageService.clear() selective key removal', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('removes app-owned keys with known prefixes', async () => {
    localStorage.setItem('16bit-mahjong-settings', '{}');
    localStorage.setItem('16bit-mahjong-stats', '{}');
    localStorage.setItem('16bit-mahjong-redux-settings', '{}');
    localStorage.setItem('16bit-mahjong-practice', '{}');
    localStorage.setItem('@mahjong_completed_lessons', '[]');
    localStorage.setItem('mahjong_match_in_progress', '{}');
    localStorage.setItem('progress_user123', '{}');
    localStorage.setItem('game_abc', '{}');
    localStorage.setItem('current_game_id', 'abc');

    await StorageService.clear();

    expect(localStorage.getItem('16bit-mahjong-settings')).toBeNull();
    expect(localStorage.getItem('16bit-mahjong-stats')).toBeNull();
    expect(localStorage.getItem('16bit-mahjong-redux-settings')).toBeNull();
    expect(localStorage.getItem('16bit-mahjong-practice')).toBeNull();
    expect(localStorage.getItem('@mahjong_completed_lessons')).toBeNull();
    expect(localStorage.getItem('mahjong_match_in_progress')).toBeNull();
    expect(localStorage.getItem('progress_user123')).toBeNull();
    expect(localStorage.getItem('game_abc')).toBeNull();
    expect(localStorage.getItem('current_game_id')).toBeNull();
  });

  it('preserves keys that do not belong to the app', async () => {
    localStorage.setItem('other-app-data', 'precious');
    localStorage.setItem('auth-token', 'secret');
    localStorage.setItem('16bit-mahjong-stats', '{}');

    await StorageService.clear();

    expect(localStorage.getItem('other-app-data')).toBe('precious');
    expect(localStorage.getItem('auth-token')).toBe('secret');
    expect(localStorage.getItem('16bit-mahjong-stats')).toBeNull();
  });

  it('handles empty localStorage without error', async () => {
    await expect(StorageService.clear()).resolves.toBeUndefined();
    expect(localStorage.length).toBe(0);
  });
});
