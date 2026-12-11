import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  dailyDateKey, dailySeed, finishDailyAttempt, dailyChallenge, challengeLink, sharedOutcome, getDailyState, recordDailyResult, buildShareText,
} from '../dailyHand';

const KEY = '16bit-mahjong-daily';
const T0 = new Date('2026-06-10T15:00:00Z');

beforeEach(() => {
  window.localStorage.removeItem(KEY);
});

describe('daily seed', () => {
  it('derives a UTC date key so every player gets the same hand', () => {
    expect(dailyDateKey(T0)).toBe('2026-06-10');
    // Late evening in any local zone still maps to the same UTC key
    expect(dailyDateKey(new Date('2026-06-10T23:59:59Z'))).toBe('2026-06-10');
  });

  it('builds the seed from the date key', () => {
    expect(dailySeed(T0)).toBe('daily-2026-06-10');
  });
});

describe('streaks reward showing up', () => {
  it('extends the streak on consecutive days regardless of outcome', () => {
    recordDailyResult({ outcome: 'loss', fan: 0, points: 0, scoreChange: -64 }, new Date('2026-06-08T12:00:00Z'));
    recordDailyResult({ outcome: 'draw', fan: 0, points: 0, scoreChange: 0 }, new Date('2026-06-09T12:00:00Z'));
    const state = recordDailyResult({ outcome: 'win', fan: 4, points: 128, scoreChange: 256 }, T0);
    expect(state.streak).toBe(3);
    expect(state.bestStreak).toBe(3);
  });

  it('missing a day resets the count but keeps the best', () => {
    recordDailyResult({ outcome: 'win', fan: 3, points: 64, scoreChange: 128 }, new Date('2026-06-05T12:00:00Z'));
    recordDailyResult({ outcome: 'win', fan: 3, points: 64, scoreChange: 128 }, new Date('2026-06-06T12:00:00Z'));
    // skip the 7th
    const state = recordDailyResult({ outcome: 'win', fan: 3, points: 64, scoreChange: 128 }, new Date('2026-06-08T12:00:00Z'));
    expect(state.streak).toBe(1);
    expect(state.bestStreak).toBe(2);
  });

  it('an unplayed today keeps yesterday-anchored streak alive', () => {
    recordDailyResult({ outcome: 'win', fan: 3, points: 64, scoreChange: 128 }, new Date('2026-06-09T12:00:00Z'));
    const state = getDailyState(T0);
    expect(state.playedToday).toBe(false);
    expect(state.streak).toBe(1);
  });

  it('first play of the day wins; replays do not overwrite', () => {
    recordDailyResult({ outcome: 'win', fan: 6, points: 512, scoreChange: 1024 }, T0);
    const state = recordDailyResult({ outcome: 'loss', fan: 0, points: 0, scoreChange: -64 }, T0);
    expect(state.todayResult?.outcome).toBe('win');
    expect(state.todayResult?.fan).toBe(6);
  });
});

describe('share card', () => {
  function winShareText(): string {
    recordDailyResult({ outcome: 'win', fan: 6, points: 512, scoreChange: 1024 }, T0);
    return buildShareText(getDailyState(T0));
  }

  it('carries the date and result line', () => {
    const text = winShareText();
    expect(text).toContain('Daily Hand 2026-06-10');
    expect(text).toContain('WIN  +6 faan (512 pts)');
  });

  it('renders the faan bar', () => {
    expect(winShareText()).toContain('FAAN [######....] 6/10');
  });

  it('carries the streak', () => {
    expect(winShareText()).toContain('Streak: 1 day');
  });

  it('contains only printable ASCII (no emoji)', () => {
    recordDailyResult({ outcome: 'win', fan: 6, points: 512, scoreChange: 1024 }, T0);
    const text = buildShareText(getDailyState(T0));
    expect([...text].every(c => c === '\n' || (c.charCodeAt(0) >= 32 && c.charCodeAt(0) < 127))).toBe(true);
  });
});

describe('dated challenges', () => {
  it('only replays real, past UTC dates', () => {
    expect(dailyChallenge('2026-06-09', T0)).toEqual({ date: '2026-06-09', replay: true });
    for (const date of [null, '2026-06-10', '2026-06-11', '2026-02-31', 'nonsense']) {
      expect(dailyChallenge(date, T0)).toEqual({ date: '2026-06-10', replay: false });
    }
  });

  it('still shows the attempt when storage rejects a write', () => {
    const blocked = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => { throw new Error('Full'); });
    try {
      const result = { outcome: 'draw', fan: 0, points: 0, scoreChange: 0 } as const;
      expect(finishDailyAttempt(dailyChallenge(null, T0), result)).toMatchObject({ unsaved: true, todayResult: result });
      expect(getDailyState(T0).playedToday).toBe(false);
    } finally {
      blocked.mockRestore();
    }
  });

  it('keeps the first result and shows the second tab its own attempt', () => {
    const tabA = dailyChallenge(null, T0);
    const tabB = dailyChallenge(null, T0);
    const loss = { outcome: 'loss', fan: 0, points: 0, scoreChange: -32 } as const;
    const draw = { ...loss, outcome: 'draw', scoreChange: 0 } as const;
    expect(finishDailyAttempt(tabA, loss).replay).toBe(false);
    expect(finishDailyAttempt(tabB, draw)).toMatchObject({ replay: true, todayResult: draw });
    expect(getDailyState(T0).todayResult).toEqual(loss);
  });

  it('treats a second run on the same day as unscored', () => {
    recordDailyResult({ outcome: 'loss', fan: 0, points: 0, scoreChange: -64 }, T0);
    expect(dailyChallenge('2026-06-10', T0)).toEqual({ date: '2026-06-10', replay: true });
    expect(getDailyState(T0).todayResult?.outcome).toBe('loss');
  });

  it.each([0, 4, 10, 11, 13, 19])('round trips a self-reported %i-faan win', fan => {
    const points = 8 * 2 ** Math.min(fan, 10);
    const state = recordDailyResult({ outcome: 'win', fan, points, scoreChange: points * 2 }, T0);
    const link = new URL(challengeLink(state, 'https://16bitmahjong.co'));
    expect(link.searchParams.get('date')).toBe('2026-06-10');
    expect(sharedOutcome(link.searchParams.get('friend'))).toBe(`win · ${fan} faan`);
    expect(buildShareText(state)).toContain(link.toString());
  });

  it('rejects malformed and out-of-range shared results', () => {
    for (const value of [null, 'win-999', 'win-20', 'win-04', 'win--1', 'win-1.5', 'win-13x']) {
      expect(sharedOutcome(value)).toBeNull();
    }
  });
});
