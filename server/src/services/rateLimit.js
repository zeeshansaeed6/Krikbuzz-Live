// Sliding window: at most `max` hits per `windowMs` per key. In memory, so it is per server instance.
// shortcut: with more than one instance, move the counters to Redis.
export function createRateLimiter({ max, windowMs, now = Date.now }) {
  const hits = new Map(); // key -> timestamps
  return {
    // Returns 0 if allowed, otherwise the milliseconds until the next try is allowed.
    take(key) {
      const t = now();
      const recent = (hits.get(key) || []).filter((x) => t - x < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return windowMs - (t - recent[0]);
      }
      recent.push(t);
      hits.set(key, recent);
      return 0;
    },
    // Forget keys that have been quiet, so the map does not grow forever.
    sweep() {
      const t = now();
      for (const [k, v] of hits) if (!v.some((x) => t - x < windowMs)) hits.delete(k);
    },
  };
}
