/**
 * Lightweight in-memory sliding-window rate limiter for Next.js API routes.
 * Protects Gemini endpoints from accidental bursts or abuse on serverless hosts
 * without requiring external Redis infrastructure.
 */

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 1000;
const MIN_SWEEP_INTERVAL_MS = 5_000;
let lastSweepAt = 0;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

function sweepExpired(windowMs: number, now: number): void {
  if (now - lastSweepAt < Math.min(windowMs, MIN_SWEEP_INTERVAL_MS)) return;
  lastSweepAt = now;
  for (const [bucketKey, bucket] of buckets.entries()) {
    const recent = bucket.timestamps.filter(ts => now - ts < windowMs);
    if (recent.length === 0) {
      buckets.delete(bucketKey);
    } else {
      bucket.timestamps = recent;
    }
  }
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  now: number = Date.now(),
): RateLimitResult {
  const existing = buckets.get(key);

  if (!existing && buckets.size >= MAX_BUCKETS) {
    sweepExpired(windowMs, now);
    if (buckets.size >= MAX_BUCKETS) {
      // Capacity reached with active buckets — reject new keys rather than
      // evicting active entries (which would reset their allowances).
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.min(windowMs, MIN_SWEEP_INTERVAL_MS),
      };
    }
  }

  const recent = existing
    ? existing.timestamps.filter(ts => now - ts < windowMs)
    : [];

  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(0, windowMs - (now - oldest)),
    };
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterMs: 0,
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'local';
}

/** Clear all buckets (test helper). */
export function resetRateLimits(): void {
  buckets.clear();
  lastSweepAt = 0;
}
