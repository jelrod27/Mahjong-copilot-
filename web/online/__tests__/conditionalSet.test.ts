import { afterEach, expect, it, vi } from 'vitest';
import { roomStore } from '../store';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('creates and replaces single keys atomically with their expiry and reports conflicts', async () => {
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://store.invalid');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test');
  const commands: unknown[] = [];
  const replies = ['OK', null, 'OK', null];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    commands.push(JSON.parse(String(init.body)));
    return Response.json({ result: replies.shift() });
  });

  const store = roomStore();
  const previous = '{"revision":2,"name":"東"}';
  const next = '{"revision":2,"name":"東","waiting":true}';
  expect(await store.swap('queue', null, 'ROOM0001', 12)).toBe(true);
  expect(await store.swap('queue', null, 'ROOM0002', 12)).toBe(false);
  expect(await store.swap('room', previous, next, 691200)).toBe(true);
  expect(await store.swap('room', previous, 'stale', 691200)).toBe(false);
  expect(commands).toEqual([
    ['SET', 'queue', 'ROOM0001', 'NX', 'EX', 12],
    ['SET', 'queue', 'ROOM0002', 'NX', 'EX', 12],
    ['SET', 'room', next, 'IFEQ', previous, 'EX', 691200],
    ['SET', 'room', 'stale', 'IFEQ', previous, 'EX', 691200],
  ]);
});
