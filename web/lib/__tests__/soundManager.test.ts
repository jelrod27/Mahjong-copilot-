import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

async function setupAudio() {
  // The default export caches its context and active voices across calls.
  vi.resetModules();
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

  const { default: soundManager } = await import('../soundManager');
  return { soundManager, output, oscillator, stop };
}

it('maps the default effects level to the original gain', async () => {
  const { soundManager, output } = await setupAudio();
  soundManager.resume();
  expect(output.gain.value).toBeCloseTo(0.3);
});

it('leaves headroom at maximum effects volume', async () => {
  const { soundManager, output } = await setupAudio();
  soundManager.resume();
  soundManager.setVolume(1);
  expect(output.gain.value).toBeCloseTo(0.5);
});

it('cancels active and queued jackpot voices on mute', async () => {
  const { soundManager, output, oscillator, stop } = await setupAudio();
  soundManager.playJackpot();
  const scheduled = oscillator.mock.calls.length;
  expect(scheduled).toBeGreaterThan(1);
  stop.mockClear();
  soundManager.setVolume(0);
  expect(output.gain.value).toBe(0);
  expect(stop).toHaveBeenCalledTimes(scheduled);
});

it('does not schedule new effects while muted', async () => {
  const { soundManager, oscillator } = await setupAudio();
  soundManager.setVolume(0);
  soundManager.playFanTick(2);
  soundManager.play('tilePlace');
  expect(oscillator).not.toHaveBeenCalled();
});

it('plays new effects at the selected level after unmuting', async () => {
  const { soundManager, output, oscillator } = await setupAudio();
  soundManager.resume();
  soundManager.setVolume(0);
  soundManager.setVolume(0.4);
  soundManager.playFanTick(3);
  expect(output.gain.value).toBeCloseTo(0.2);
  expect(oscillator).toHaveBeenCalledTimes(1);
});
