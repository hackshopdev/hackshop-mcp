// Fixed-window, in-memory rate limits for the /api/ideas routes (the same
// approach as /api/projects) and the paid-generation routes (/api/diagram,
// /api/howto). Each serverless instance keeps its own counts, so these are a
// speed bump, not a guarantee: on Vercel, concurrent instances each get the
// full allowance, and a cold start resets the counts. A durable shared store
// (Upstash Redis / Vercel KV) is the real fix for the paid routes. For ideas,
// the database enforces the hard rules (5 ideas per user per 24 h, one vote
// and one report per user per idea).

export const HOUR_MS = 60 * 60 * 1000;

export interface RateLimiter {
  take(key: string, now?: number): boolean;
  remaining(key: string, now?: number): number;
  /** Milliseconds until `key`'s current window resets (0 if it has room now). */
  retryAfterMs(key: string, now?: number): number;
}

const MAX_KEYS = 10_000;

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  const prune = (now: number) => {
    if (buckets.size < MAX_KEYS) return;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  };

  return {
    take(key, now = Date.now()) {
      const current = buckets.get(key);
      if (!current || current.resetAt <= now) {
        prune(now);
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      if (current.count >= limit) return false;
      current.count += 1;
      return true;
    },
    remaining(key, now = Date.now()) {
      const current = buckets.get(key);
      if (!current || current.resetAt <= now) return limit;
      return Math.max(0, limit - current.count);
    },
    retryAfterMs(key, now = Date.now()) {
      const current = buckets.get(key);
      if (!current || current.resetAt <= now || current.count < limit) return 0;
      return current.resetAt - now;
    },
  };
}

const namedLimiters = new Map<string, RateLimiter>();

/**
 * One shared limiter per bucket name, so every module that names the same
 * bucket counts against the same window. The first caller's limit and window
 * win; later calls with the same name return that limiter.
 */
export function namedRateLimiter(name: string, limit: number, windowMs: number): RateLimiter {
  let limiter = namedLimiters.get(name);
  if (!limiter) {
    limiter = createRateLimiter(limit, windowMs);
    namedLimiters.set(name, limiter);
  }
  return limiter;
}

/** A positive integer from the environment, or `fallback` if unset/invalid. */
export function envLimit(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/** JSON 429 with a Retry-After header (whole seconds, at least 1). */
export function rateLimitedResponse(
  retryAfterMs: number,
  message = "Too many requests. Try again later.",
): Response {
  const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  return Response.json(
    { error: message, retry_after_seconds: seconds },
    { status: 429, headers: { "Retry-After": String(seconds) } },
  );
}

export interface PaidRouteLimits {
  /** Per-client-IP limiter. */
  perIp: RateLimiter;
  /** Optional limiter shared by every caller of the route (bill ceiling). */
  global?: RateLimiter;
}

const GLOBAL_KEY = "global";

/**
 * Charge one paid call against the per-IP and (optional) global limits.
 * Returns a 429 Response when either is exhausted, or null when the call may
 * proceed. The global window is checked before the per-IP one is charged, so a
 * request refused for the global ceiling does not use up the caller's quota.
 */
export function takePaidRouteSlot(
  limits: PaidRouteLimits,
  ip: string,
  now = Date.now(),
): Response | null {
  if (limits.global && limits.global.remaining(GLOBAL_KEY, now) <= 0) {
    return rateLimitedResponse(
      limits.global.retryAfterMs(GLOBAL_KEY, now),
      "This feature is at capacity right now. Try again later.",
    );
  }
  if (!limits.perIp.take(ip, now)) {
    return rateLimitedResponse(limits.perIp.retryAfterMs(ip, now));
  }
  limits.global?.take(GLOBAL_KEY, now);
  return null;
}

/** Limits per the spec: 200 votes per hour per user. */
export const VOTES_PER_HOUR = 200;
export const SUBMITS_PER_HOUR = 10;
export const REPORTS_PER_HOUR = 30;
export const HIDES_PER_HOUR = 30;
export const LIST_PER_10_MIN = 300;

/**
 * Paid-generation routes. Each cache miss is a billed model call
 * (gpt-image-2 for diagrams, Anthropic for how-to guides), so the limits are
 * conservative. The diagram global ceiling caps spend per instance per hour
 * across all IPs; override with HACKSHOP_DIAGRAM_GLOBAL_PER_HOUR.
 */
export const DIAGRAMS_PER_HOUR_PER_IP = 10;
export const DIAGRAMS_PER_HOUR_GLOBAL = 200;
export const HOWTOS_PER_HOUR_PER_IP = 30;

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";
}
