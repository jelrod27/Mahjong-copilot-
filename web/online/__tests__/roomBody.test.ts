import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/rooms/route';
import { resetRateLimits } from '@/lib/apiRateLimit';

beforeEach(() => {
  resetRateLimits();
  vi.stubEnv('UPSTASH_REDIS_REST_URL', undefined);
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', undefined);
});
afterEach(() => { vi.unstubAllEnvs(); });

function request(body: BodyInit, length?: string) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (length) headers.set('Content-Length', length);
  const init = { method: 'POST', body, headers, duplex: 'half' };
  return new Request('http://localhost/api/rooms', init);
}

it('accepts exactly 2048 bytes even when a UTF-8 character spans chunks', async () => {
  const bytes = new TextEncoder().encode(JSON.stringify({ op: 'create', name: '海' }));
  const split = bytes.indexOf(0xe6) + 1;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, split));
      controller.enqueue(bytes.slice(split));
      controller.enqueue(new Uint8Array(2048 - bytes.length).fill(32));
      controller.close();
    },
  });
  expect((await POST(request(body))).status).toBe(200);
});

it('counts multibyte input before parsing even with no content length', async () => {
  expect((await POST(request(JSON.stringify({ extra: '字'.repeat(1000) })))).status).toBe(413);
});

it('cancels an oversized stream without waiting for its end or trusting a small header', async () => {
  const cancel = vi.fn();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(2048));
      controller.enqueue(new Uint8Array(1));
    },
    cancel,
  });
  expect((await POST(request(body, '100'))).status).toBe(413);
  expect(cancel).toHaveBeenCalledOnce();
});
