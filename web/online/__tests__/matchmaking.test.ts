import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { memoryStore, serveRoom, type Store } from '../store';

const find = (ticket = crypto.randomUUID()) => ({
  op: 'find' as const, name: 'Guest', ticket, requestId: crypto.randomUUID(),
});

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('restores a fourth admission even when the server never receives the commit acknowledgement', async () => {
  const store = memoryStore();
  const first = await serveRoom(find(), store);
  await serveRoom(find(), store);
  await serveRoom(find(), store);
  const request = find();
  const interrupted: Store = {
    ...store,
    async swap(...args) {
      await store.swap(...args);
      throw new Error('connection lost');
    },
  };
  await expect(serveRoom(request, interrupted)).rejects.toThrow('connection lost');
  expect((await serveRoom(find(), store)).code).not.toBe(first.code);
  const recovered = await serveRoom(request, store);
  expect(recovered.code).toBe(first.code);
  expect(recovered.viewer).toBe(3);
  expect(recovered.phase).toBe('playing');
});

it('re-reads a conflicting assignment instead of publishing a second admission', async () => {
  const store = memoryStore();
  const request = find();
  const winner = await serveRoom(request, store);
  vi.advanceTimersByTime(13_000);
  const next = await serveRoom(find(), store);
  let stale = true;
  const racing: Store = {
    ...store,
    async readPair(first, second) {
      const pair = await store.readPair(first, second);
      if (stale) {
        stale = false;
        pair[0] = null;
      }
      return pair;
    },
  };
  expect((await serveRoom(request, racing)).token).toBe(winner.token);
  const view = await serveRoom({ op: 'poll', code: next.code, token: next.token }, store);
  expect(view.seats.filter(s => s.guestId)).toHaveLength(1);
});

it('recovers a lost response after the old two-minute deadline', async () => {
  const store = memoryStore();
  const request = find();
  const seat = await serveRoom(request, store);
  vi.advanceTimersByTime(121_000);
  expect((await serveRoom(request, store)).token).toBe(seat.token);
});

it('extends the original assignment with ongoing room activity', async () => {
  const store = memoryStore();
  const request = find();
  const seat = await serveRoom(request, store);
  const peer = await serveRoom(find(), store);
  vi.advanceTimersByTime(7 * 86_400_000);
  await serveRoom({ op: 'poll', code: peer.code, token: peer.token }, store);
  vi.advanceTimersByTime(2 * 86_400_000);
  expect((await serveRoom(request, store)).token).toBe(seat.token);
});

it('recovers both request IDs when duplicate tabs find the same lobby', async () => {
  const store = memoryStore();
  const first = find();
  const tab = find(first.ticket);
  const seat = await serveRoom(first, store);
  expect((await serveRoom(tab, store)).token).toBe(seat.token);
  vi.advanceTimersByTime(15_000);
  for (const request of [first, tab]) {
    const retry = await serveRoom(request, store);
    expect(retry.token).toBe(seat.token);
    expect(retry.humansAtDeal).toBe(1);
  }
});

it('does not reclaim a released seat with a stale request', async () => {
  const store = memoryStore();
  const request = find();
  const seat = await serveRoom(request, store);
  await serveRoom({ op: 'leave', code: seat.code, token: seat.token }, store);
  await expect(serveRoom(request, store)).rejects.toMatchObject({ status: 409 });
});
