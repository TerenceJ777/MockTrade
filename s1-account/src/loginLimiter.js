/**
 * Slows down password guessing: after `maxFailures` wrong passwords for one username within
 * `windowMs`, further attempts are refused until the oldest failure leaves the window.
 * Kept in memory (per instance), which is enough for this project. At most `maxKeys` usernames are
 * remembered, so guessing at random names cannot use up the memory.
 */
export function createLoginLimiter({ maxFailures = 5, windowMs = 5 * 60_000, maxKeys = 10_000, now = () => Date.now() } = {}) {
  const failures = new Map(); // username -> timestamps of recent failures

  const recent = (key) => {
    const list = (failures.get(key) || []).filter((t) => now() - t < windowMs);
    if (list.length) failures.set(key, list);
    else failures.delete(key);
    return list;
  };

  // Called when full: forget usernames whose failures have all expired, then the oldest ones.
  const makeRoom = () => {
    for (const key of [...failures.keys()]) recent(key);
    for (const key of failures.keys()) {
      if (failures.size < maxKeys) break;
      failures.delete(key);
    }
  };

  return {
    /** Seconds until another attempt is allowed, or 0 if allowed now. */
    retryAfterSeconds(key) {
      const list = recent(key);
      if (list.length < maxFailures) return 0;
      return Math.max(1, Math.ceil((list[0] + windowMs - now()) / 1000));
    },
    recordFailure(key) {
      const list = [...recent(key), now()];
      if (!failures.has(key) && failures.size >= maxKeys) makeRoom();
      failures.set(key, list);
    },
    /** Takes back the latest failure, for an attempt that could not be checked at all. */
    forgetLatest(key) {
      const list = recent(key).slice(0, -1);
      if (list.length) failures.set(key, list);
      else failures.delete(key);
    },
    reset(key) {
      failures.delete(key);
    },
  };
}
