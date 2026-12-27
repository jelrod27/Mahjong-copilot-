import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { newRoom } from '../room';
import { memoryStore, serveRoom, type Store } from '../store';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('MAHJONG_ROOM_COMPRESSION', undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function startHand() {
  const store = memoryStore();
  const { code, token, revision } = await serveRoom({ op: 'create', name: '小明' }, store);
  const seat = { code, token };
  const key = 'mahjong:rooms:v1:' + code;
  expect(await store.read(key)).toMatch(/^\{/);
  vi.stubEnv('MAHJONG_ROOM_COMPRESSION', '1');
  const hand = await serveRoom({ op: 'start', ...seat, revision }, store);
  expect(await store.read(key)).toMatch(/^gz1:/);
  return { store, seat, key, hand };
}

it('reads a compressed hand after disabling compression and writes the next change as JSON', async () => {
  const { store, seat, key, hand } = await startHand();
  vi.stubEnv('MAHJONG_ROOM_COMPRESSION', '0');
  const next = await serveRoom({ op: 'lock', ...seat, locked: true }, store);
  expect(next.game?.players[0].hand).toEqual(hand.game?.players[0].hand);
  expect(next.seats[0].name).toBe('小明');
  expect(await store.read(key)).toMatch(/^\{/);
});

it('skips unchanged polls even when the writer format changes', async () => {
  const { store, seat } = await startHand();
  const poll = { op: 'poll' as const, ...seat };
  await serveRoom(poll, store); // Normalise the freshly dealt game through its codec.
  vi.stubEnv('MAHJONG_ROOM_COMPRESSION', undefined);
  const swap = vi.spyOn(store, 'swap');
  await serveRoom(poll, store);
  expect(swap).not.toHaveBeenCalled();
});

it('retries a compressed snapshot conflict against the newer uncompressed value', async () => {
  const { store, seat, key } = await startHand();
  const previous = await store.read(key);
  const racing: Store = {
    ...store,
    async swap(...args) {
      if (args[1] === previous) {
        vi.stubEnv('MAHJONG_ROOM_COMPRESSION', undefined);
        await serveRoom({ op: 'lock', ...seat, locked: true }, store);
        vi.stubEnv('MAHJONG_ROOM_COMPRESSION', '1');
      }
      return store.swap(...args);
    },
  };
  const next = await serveRoom({ op: 'react', ...seat, reaction: 'Hello' }, racing);
  expect(next.locked).toBe(true);
  expect(next.seats[0].reaction).toBe('Hello');
  expect(await store.read(key)).toMatch(/^gz1:/);
});

it('keeps casual queue and assignment values as plain room codes', async () => {
  vi.stubEnv('MAHJONG_ROOM_COMPRESSION', '1');
  const store = memoryStore();
  const readPair = vi.spyOn(store, 'readPair');
  const request = { op: 'find' as const, name: 'Sam', ticket: crypto.randomUUID(), requestId: crypto.randomUUID() };
  const first = await serveRoom(request, store);
  expect(await store.readPair(...readPair.mock.calls[0])).toEqual([first.code, first.code]);
  expect((await serveRoom(request, store)).token).toBe(first.token);
});

// Valid JSON after expansion, so only the output bound prevents admission.
const padded = JSON.stringify(newRoom('ROOM0001', false, 0)).padEnd(10 * 1024 * 1024 + 1);

it.each([
  ['invalid gzip', 'gz1:AAAA'],
  ['malformed JSON', 'gz1:' + gzipSync('{').toString('base64')],
  ['oversized output', 'gz1:' + gzipSync(padded).toString('base64')],
])('rejects %s without overwriting the room', async (_, raw) => {
  const store = memoryStore();
  const key = 'mahjong:rooms:v1:ROOM0001';
  await store.swap(key, null, raw, 60);
  await expect(serveRoom({ op: 'join', code: 'ROOM0001', name: 'Lee' }, store)).rejects.toMatchObject({ status: 503 });
  expect(await store.read(key)).toBe(raw);
});
