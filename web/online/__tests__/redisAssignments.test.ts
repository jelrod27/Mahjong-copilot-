import { afterEach, expect, it, vi } from 'vitest';
import { roomStore } from '../store';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('keeps a full room and a retry mapping in one batched Redis swap', async () => {
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://store.invalid');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test');
  const requests: [string, string, ...(string | number)[]][] = [];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return Response.json({ result: 1 });
  });

  const keys = ['east', 'south', 'west', 'north', 'retry'];
  const swapped = await roomStore().swap('room', 'before', 'after', 800, { code: 'ROOM0001', keys });
  expect(swapped).toBe(true);
  expect(requests).toEqual([
    ['EVAL', expect.any(String), 6, 'room', ...keys, 'before', 'after', 800, 'ROOM0001'],
  ]);
  // Each Redis call in the Lua script counts towards the monthly allowance.
  const calls = requests[0][1].matchAll(/redis\.call\('([A-Z]+)'/g);
  expect(Array.from(calls, match => match[1])).toEqual(['MGET', 'MSETEX']);
});
