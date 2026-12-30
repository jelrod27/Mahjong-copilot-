/**
 * Simple retro sound manager using Web Audio API for generated sounds.
 * No external sound files needed — generates 8-bit style sounds programmatically.
 */

import { AppConstants } from '@/constants/appConstants';

type SoundName =
  | 'tilePlace'
  | 'tileDraw'
  | 'claim'
  | 'win'
  | 'winSelfDraw'
  | 'winLimitHand'
  | 'pass'
  | 'turnAlert'
  | 'kong'
  /** Action rejected (too early, not your turn, debounced). Must NOT sound
   *  like any affirmative cue — a false-success chime is worse than silence. */
  | 'invalid';

// The tile clack mixes a square wave with a click. Leave headroom when
// those voices overlap, even at the top of the slider.
const MAX_EFFECTS_GAIN = 0.5;

class SoundManager {
  private ctx: AudioContext | null = null;
  private volume = AppConstants.DEFAULT_SOUND_VOLUME / 100;
  private masterGain: GainNode | null = null;

  /** Track scheduled voices with their temporal windows for overlap-aware capping. */
  private activeVoices: { osc: OscillatorNode; startTime: number; endTime: number }[] = [];
  /** Max concurrent *playing* voices; creation order doesn't count. */
  private maxPolyphony = 4;
  /** Minimum gap (ms) between identical sound types to prevent spam. */
  private lastPlayTime: Record<string, number> = {};

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume * MAX_EFFECTS_GAIN;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  setVolume(level: number) {
    this.volume = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
    if (this.masterGain) this.masterGain.gain.value = this.volume * MAX_EFFECTS_GAIN;
    if (!this.volume) {
      // A quick unmute must not bring back a queued win or claim sound.
      for (const { osc } of this.activeVoices) osc.stop();
      this.activeVoices = [];
    }
  }

  /** Unlock during a gesture, before a room update arrives asynchronously. */
  resume() {
    if (!this.volume) return;
    const ctx = this.getContext();
    if (ctx?.state === 'suspended') void ctx.resume().catch(() => {});
  }

  private getMasterGain(): GainNode | null {
    if (!this.volume) return null;
    this.resume();
    return this.masterGain;
  }

  play(sound: SoundName) {
    const now = performance.now();
    const last = this.lastPlayTime[sound] ?? 0;
    // Debounce: ignore identical sounds within 80ms (rapid-fire spam)
    if (now - last < 80) return;
    const gain = this.getMasterGain();
    if (!gain) return;
    this.lastPlayTime[sound] = now;

    // Physical-feeling sounds get per-play pitch variance so no two tile
    // clacks are ever identical — the audio equivalent of real tiles.
    const vary = (freq: number) => freq * (0.93 + Math.random() * 0.14);

    switch (sound) {
      case 'tilePlace':
        this.playTone(gain, vary(800), 0.05 + Math.random() * 0.025, 'square');
        this.playTone(gain, vary(2400), 0.018, 'triangle', 0.004); // click transient
        break;
      case 'tileDraw':
        this.playTone(gain, vary(600), 0.08, 'triangle');
        this.playTone(gain, vary(900), 0.06, 'triangle', 0.05);
        break;
      case 'claim':
        this.playTone(gain, 500, 0.08, 'square');
        this.playTone(gain, 700, 0.08, 'square', 0.08);
        this.playTone(gain, 1000, 0.1, 'square', 0.16);
        break;
      case 'kong':
        this.playTone(gain, 250, 0.14, 'sawtooth');
        this.playTone(gain, 350, 0.12, 'sawtooth', 0.06);
        this.playTone(gain, 600, 0.12, 'square', 0.14);
        this.playTone(gain, 900, 0.14, 'square', 0.26);
        break;
      case 'win':
        this.playTone(gain, 523, 0.12, 'square');
        this.playTone(gain, 659, 0.12, 'square', 0.12);
        this.playTone(gain, 784, 0.12, 'square', 0.24);
        this.playTone(gain, 1047, 0.2, 'square', 0.36);
        break;
      case 'winSelfDraw':
        this.playTone(gain, 523, 0.12, 'square');
        this.playTone(gain, 659, 0.12, 'square', 0.12);
        this.playTone(gain, 784, 0.12, 'square', 0.24);
        this.playTone(gain, 1047, 0.16, 'square', 0.36);
        this.playTone(gain, 1568, 0.24, 'square', 0.5);
        break;
      case 'winLimitHand':
        this.playTone(gain, 196, 0.16, 'sawtooth');
        this.playTone(gain, 523, 0.12, 'square', 0.06);
        this.playTone(gain, 659, 0.12, 'square', 0.18);
        this.playTone(gain, 784, 0.12, 'square', 0.3);
        this.playTone(gain, 1047, 0.14, 'square', 0.42);
        this.playTone(gain, 1568, 0.18, 'square', 0.56);
        this.playTone(gain, 2093, 0.3, 'square', 0.74);
        break;
      case 'pass':
        this.playTone(gain, 300, 0.05, 'sine');
        break;
      case 'turnAlert':
        this.playTone(gain, 1200, 0.04, 'square');
        this.playTone(gain, 1200, 0.04, 'square', 0.08);
        break;
      case 'invalid':
        // Low descending double-blip — deliberately unlike 'pass' (300Hz sine)
        // and 'claim', so a rejection can never be mistaken for success.
        this.playTone(gain, 180, 0.06, 'square');
        this.playTone(gain, 120, 0.08, 'square', 0.07);
        break;
    }
  }

  /**
   * Rising-pitch tick for the fan-row reveal on the win screen. Each step
   * climbs a semitone-ish so a big hand audibly escalates as fans stack.
   */
  playFanTick(step: number) {
    const gain = this.getMasterGain();
    if (!gain) return;
    const freq = 660 * Math.pow(2, Math.min(step, 14) / 12);
    this.playTone(gain, freq, 0.05, 'square');
  }

  /** Jackpot cascade for limit-hand wins: a descending-then-ascending shower. */
  playJackpot() {
    const gain = this.getMasterGain();
    if (!gain) return;
    const notes = [1568, 1318, 1047, 784, 1047, 1318, 1568, 2093, 2637];
    notes.forEach((freq, i) => {
      this.playTone(gain, freq, 0.09, 'square', i * 0.07);
    });
    this.playTone(gain, 131, 0.6, 'sawtooth', 0.1); // low rumble under the shower
  }

  private playTone(
    masterGain: GainNode,
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    delay: number = 0,
  ) {
    const ctx = this.ctx;
    if (!ctx) return;

    const startTime = ctx.currentTime + delay;
    const endTime = startTime + duration + 0.01;

    this.activeVoices = this.activeVoices.filter(v => v.endTime > ctx!.currentTime);
    // Cap genuinely simultaneous voices, but never evict a note that hasn't
    // started yet — sequential fanfares/cascades schedule their whole run up
    // front and must survive intact.
    const playingNow = this.activeVoices.filter(v => v.startTime <= ctx!.currentTime);
    while (playingNow.length >= this.maxPolyphony) {
      const oldest = playingNow.shift()!;
      try { oldest.osc.stop(); } catch { /* already stopped */ }
      this.activeVoices.splice(this.activeVoices.indexOf(oldest), 1);
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = 1; // Per-voice unity; master handles overall volume.

    // Envelope: quick attack, quick decay
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(1, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);

    this.activeVoices.push({ osc, startTime, endTime });

    osc.onended = () => {
      const idx = this.activeVoices.findIndex(v => v.osc === osc);
      if (idx >= 0) this.activeVoices.splice(idx, 1);
      try {
        gain.disconnect();
        osc.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    };
  }
}

const soundManager = new SoundManager();
export default soundManager;
