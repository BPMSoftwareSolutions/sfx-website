// @ts-check
/**
 * Fixed-window, in-memory rate limiter. State is per process: with several App Service
 * instances each instance enforces its own window, which is fine for spam damping.
 * Memory is bounded by `maxKeys` (HTTP policy `limits.rateLimiterMaxKeys`); expired windows are swept
 * lazily (no timers).
 */

/**
 * @typedef {Object} RateLimitResult
 * @property {boolean} allowed
 * @property {number} count
 * @property {number} remaining
 * @property {number} retryAfterSeconds
 */

/**
 * @param {{max: number, windowMs: number, maxKeys: number, now?: () => number}} opts
 *   every limit is injected from contracted data (HTTP policy / env); there are no defaults in code
 */
export function createRateLimiter({ max, windowMs, maxKeys, now = Date.now }) {
  /** @type {Map<string, {count: number, resetAt: number}>} */
  const windows = new Map();

  function sweep() {
    const t = now();
    for (const [key, w] of windows) if (w.resetAt <= t) windows.delete(key);
    // Still too large: drop the oldest windows (Map preserves insertion order).
    while (windows.size > maxKeys) {
      const oldest = windows.keys().next().value;
      if (oldest === undefined) break;
      windows.delete(oldest);
    }
  }

  /** @param {string} key */
  function current(key) {
    const w = windows.get(key);
    if (!w || w.resetAt <= now()) return null;
    return w;
  }

  /** @param {{count: number, resetAt: number} | null} w @returns {RateLimitResult} */
  function result(w) {
    const count = w?.count ?? 0;
    return {
      allowed: count <= max,
      count,
      remaining: Math.max(0, max - count),
      retryAfterSeconds: w ? Math.max(1, Math.ceil((w.resetAt - now()) / 1000)) : 0,
    };
  }

  return {
    /** Record one event for `key` and report whether it is within the limit. @param {string} key */
    hit(key) {
      let w = current(key);
      if (!w) {
        if (windows.size >= maxKeys) sweep();
        w = { count: 0, resetAt: now() + windowMs };
        windows.delete(key);
        windows.set(key, w);
      }
      w.count += 1;
      return result(w);
    },
    /** True when `key` has already used up its budget (does not record an event). @param {string} key */
    isBlocked(key) {
      const w = current(key);
      return Boolean(w && w.count >= max);
    },
    /** @param {string} key */
    reset(key) {
      windows.delete(key);
    },
    size: () => windows.size,
  };
}
