/**
 * Deterministic RNG for the engine.
 *
 * Every game carries a seed; the wall shuffle and all AI randomness derive
 * from it, so a (seed, action-sequence) pair fully determines a game. This
 * powers replays, seeded puzzles, and the Daily Hand.
 */

export type Rng = () => number;

/** 32-bit string hash (FNV-1a). */
function hashString(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 — small, fast, good-enough PRNG returning [0, 1). */
export function createRng(seed: string): Rng {
  let a = hashString(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Stateless deterministic noise in [0, 1) from arbitrary parts.
 * Lets pure functions (AI decisions) use stable pseudo-randomness without
 * threading an RNG instance: same inputs always produce the same value.
 */
export function deterministicNoise(...parts: (string | number)[]): number {
  // JSON encoding keeps tuples unambiguous (['a|b','c'] vs ['a','b|c'])
  return createRng(JSON.stringify(parts))();
}

/** Fisher-Yates shuffle in place, driven by the given RNG. */
export function shuffleInPlace<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generate a fresh random seed. The single sanctioned non-deterministic
 * call site in the engine: used only when the caller does not supply a seed.
 *
 * Cryptographically random rather than `Math.random()` + a timestamp, which is
 * guessable by anyone who knows roughly when a hand began — fine for solo,
 * not for competitive integrity, since the seed determines the entire shuffle.
 * See plans/spikes/replay-format-design.md §4.
 *
 * Uses the `crypto` global rather than an import so this module stays
 * dependency-free and runs unchanged in browsers, Workers and Node.
 *
 * Node needs >= 19 for that global: Node 18 exposes Web Crypto only behind
 * `--experimental-global-webcrypto`, so `crypto` is undefined there and every
 * unseeded `initializeGame` would throw. `package.json` declares >= 20.9.0,
 * which is what Next 16 requires anyway, so the floor is real rather than
 * aspirational. Do not lower it without giving this a Node-compatible source.
 *
 * KNOWN BOUND, and it is lower than "cryptographically seeded" suggests:
 * `createRng` collapses whatever it is given to 32 bits (`hashString`), and
 * mulberry32 carries a 32-bit state, so at most 2^32 distinct shuffles are
 * reachable out of 144!. An adversary who observes a few discards can brute
 * force that space offline and recover the rest of the wall. This change moves
 * the attack from "guess roughly when the hand started" to "search 2^32", which
 * is a real improvement but not a guarantee.
 *
 * Widening the state is deliberately NOT done here: every seed maps to a
 * different shuffle under a wider RNG, which would change the Daily Hand for a
 * given date, invalidate saved games mid-match, and break every test that pins
 * an outcome to a seed. If competitive play ever needs the full space, it needs
 * its own plan with a migration for those three.
 */
export function randomSeed(): string {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  return `${buf[0].toString(36)}-${buf[1].toString(36)}`;
}

/**
 * Online deals store all 143 Fisher-Yates choices as the replay seed. They
 * never pass through the legacy 32-bit hash. Solo deals keep their exact
 * historical shuffle, including the Daily Hand and in-progress saves.
 */
export function wallRng(seed: string): Rng {
  if (!/^room-v1:[0-9a-f]{286}$/.test(seed)) return createRng(seed);
  let remaining = 144;
  return () => {
    const offset = 8 + (144 - remaining) * 2;
    const index = parseInt(seed.slice(offset, offset + 2), 16);
    if (remaining < 2 || index >= remaining) throw new Error('Invalid wall replay');
    return (index + 0.5) / remaining--;
  };
}
