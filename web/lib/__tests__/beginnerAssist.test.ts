import { describe, it, expect } from 'vitest';
import { resolveBeginnerAssist, isBeginnerAssistSetting } from '../beginnerAssist';
import { settingsReducer } from '@/store/reducers/settingsReducer';
import { SETTINGS_SET_BEGINNER_ASSIST } from '@/store/actions/settingsActions';

describe('resolving beginner assist', () => {
  it('follows the table when left on auto', () => {
    expect(resolveBeginnerAssist('auto', 'easy')).toBe(true);
    expect(resolveBeginnerAssist('auto', 'medium')).toBe(false);
    expect(resolveBeginnerAssist('auto', 'hard')).toBe(false);
  });

  it('overrules the table in both directions', () => {
    expect(resolveBeginnerAssist('off', 'easy')).toBe(false);
    expect(resolveBeginnerAssist('on', 'hard')).toBe(true);
  });

  it.each([
    ['auto', [true, false, false]],
    ['on', [true, true, true]],
    ['off', [false, false, false]],
  ] as const)('resolves %s across easy, medium and hard', (setting, expected) => {
    const levels = ['easy', 'medium', 'hard'] as const;
    expect(levels.map(level => resolveBeginnerAssist(setting, level))).toEqual(expected);
  });
});

describe('reading the stored setting', () => {
  it('accepts only the three known values', () => {
    expect(isBeginnerAssistSetting('auto')).toBe(true);
    expect(isBeginnerAssistSetting('on')).toBe(true);
    expect(isBeginnerAssistSetting('off')).toBe(true);
  });

  it('rejects anything else, including a value an older build might have written', () => {
    // The load path falls back to 'auto' on a false here, rather than trusting
    // an unknown string into the store.
    expect(isBeginnerAssistSetting('true')).toBe(false);
    expect(isBeginnerAssistSetting(true)).toBe(false);
    expect(isBeginnerAssistSetting(null)).toBe(false);
    expect(isBeginnerAssistSetting(undefined)).toBe(false);
    expect(isBeginnerAssistSetting('')).toBe(false);
  });
});

describe('the settings slice', () => {
  it('defaults to auto, so a fresh install defers to the table', () => {
    const state = settingsReducer(undefined, { type: '@@INIT' } as never);
    expect(state.beginnerAssist).toBe('auto');
  });

  it('stores an override', () => {
    for (const value of ['on', 'off', 'auto'] as const) {
      const state = settingsReducer(undefined, {
        type: SETTINGS_SET_BEGINNER_ASSIST,
        payload: value,
      } as never);
      expect(state.beginnerAssist).toBe(value);
    }
  });

  it('leaves the tutor toggle alone', () => {
    // Separate features that happen to share a name in the UI's history. One
    // must not move the other.
    const state = settingsReducer(undefined, {
      type: SETTINGS_SET_BEGINNER_ASSIST,
      payload: 'off',
    } as never);
    expect(state.showTutor).toBe(true);
  });
});
