import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildFakeState, dot, makePlayer } from '@/engine/__tests__/testHelpers';
import { PlayerAction, type GameState } from '@/models/GameState';
import { useTileVoiceCallouts, type TileVoicePreference } from '../useTileVoiceCallouts';

const speak = vi.fn();
const cancel = vi.fn();
const voice = { language: 'cantonese', volume: 35 } as const;
const start = buildFakeState(makePlayer({ id: 'rival', name: 'Lee', hand: [] }));
const discarded = {
  ...start,
  turnHistory: [
    { turnNumber: 1, action: PlayerAction.DISCARD, playerId: 'rival', tile: dot(3), timestamp: new Date() },
  ],
};

beforeEach(() => {
  vi.stubGlobal('speechSynthesis', { speak, cancel, getVoices: () => [{ lang: 'zh-Hant-HK' }] });
  vi.stubGlobal('SpeechSynthesisUtterance', class {
    constructor(public text: string) {}
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function table(game: GameState, preference: TileVoicePreference = voice) {
  return renderHook(({ game, preference }) => useTileVoiceCallouts(game, preference, 'viewer'), {
    initialProps: { game, preference },
  });
}

it('speaks a new public discard once at the chosen level despite repeated polls', () => {
  const { rerender } = table(start);
  rerender({ game: discarded, preference: voice });
  rerender({ game: { ...discarded }, preference: { ...voice, volume: 65 } });
  expect(speak).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    text: '三筒', lang: 'zh-Hant-HK', volume: 0.35,
  }));
});

it('does not replay the last discard when reconnecting to a hand', () => {
  table(discarded);
  expect(speak).not.toHaveBeenCalled();
});

it('keeps discards made while muted silent after unmuting', () => {
  const { rerender } = table(start, 'off');
  rerender({ game: discarded, preference: 'off' });
  rerender({ game: discarded, preference: voice });
  expect(speak).not.toHaveBeenCalled();
});

it('cancels speech in progress when muted', () => {
  const { rerender } = table(start);
  rerender({ game: discarded, preference: voice });
  expect(speak).toHaveBeenCalledOnce();
  cancel.mockClear();
  rerender({ game: discarded, preference: 'off' });
  expect(cancel).toHaveBeenCalledOnce();
});
