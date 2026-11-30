import { describe, it, expect, beforeEach } from 'vitest';
import { checkRateLimit, getClientIp, resetRateLimits } from '../apiRateLimit';

describe('apiRateLimit', () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it('allows requests up to the limit within the window and blocks overflow', () => {
    const t0 = 1_000_000;
    expect(checkRateLimit('ip-1', 2, 10_000, t0)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterMs: 0,
    });
    expect(checkRateLimit('ip-1', 2, 10_000, t0 + 100)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterMs: 0,
    });

    const blocked = checkRateLimit('ip-1', 2, 10_000, t0 + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBe(9_800);

    // Once the window rolls past t0, requests succeed again
    const recovered = checkRateLimit('ip-1', 2, 10_000, t0 + 10_001);
    expect(recovered.allowed).toBe(true);
  });

  it('extracts client IP from x-forwarded-for or x-real-ip', () => {
    const req1 = new Request('http://localhost/api/coach', {
      headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' },
    });
    expect(getClientIp(req1)).toBe('203.0.113.5');

    const req2 = new Request('http://localhost/api/coach', {
      headers: { 'x-real-ip': '198.51.100.2' },
    });
    expect(getClientIp(req2)).toBe('198.51.100.2');

    const req3 = new Request('http://localhost/api/coach');
    expect(getClientIp(req3)).toBe('local');
  });
});
