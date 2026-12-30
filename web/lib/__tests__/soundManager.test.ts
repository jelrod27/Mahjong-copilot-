import { afterEach, expect, it, vi } from 'vitest';
import soundManager from '../soundManager';

afterEach(() => vi.unstubAllGlobals());

it('updates the effects output and silences both active and queued voices on mute', () => {
  const output = { gain: { value: 0 }, connect: vi.fn() };
  const stop = vi.fn();
  const oscillator = vi.fn(() => ({ frequency: {}, connect: vi.fn(), start: vi.fn(), stop }));
  vi.stubGlobal('AudioContext', class {
    currentTime = 1;
    createOscillator = oscillator;
    createGain = vi.fn(() => ({
      gain: { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    })).mockReturnValueOnce(output);
  });

  soundManager.playJackpot();
  expect(output.gain.value).toBeCloseTo(0.3);
  const scheduled = oscillator.mock.calls.length;
  expect(scheduled).toBeGreaterThan(1);
  soundManager.setVolume(1);
  expect(output.gain.value).toBeCloseTo(0.5);

  stop.mockClear();
  soundManager.setVolume(0);
  expect(output.gain.value).toBe(0);
  expect(stop).toHaveBeenCalledTimes(scheduled);
  soundManager.playFanTick(2);
  soundManager.play('tilePlace');
  expect(oscillator).toHaveBeenCalledTimes(scheduled);

  soundManager.setVolume(0.4);
  expect(output.gain.value).toBeCloseTo(0.2);
  soundManager.playFanTick(3);
  expect(oscillator).toHaveBeenCalledTimes(scheduled + 1);
});
