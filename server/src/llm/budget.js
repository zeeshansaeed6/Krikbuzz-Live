// Wraps one LLM model with its own call limits, so a free-tier quota is never burned by the live feed.
// Commentary and Ask/moderation each get their own wrapper (and their own model), so a 429 or a used-up
// day on one never pauses the other.
// - Providers reset their daily quota at midnight Pacific time, so that is when the count restarts.
// - `perMinute` keeps us under the provider's requests-per-minute limit.
// - A 429 from the provider means the real quota is gone: stop calling for `cooldownMs`.
const dayOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(t);

export function withBudget(llm, { perDay = 500, perMinute = 12, cooldownMs = 30 * 60_000, now = Date.now } = {}) {
  let day = dayOf(now());
  let used = 0;
  let blockedUntil = 0;
  const recent = []; // times of the calls made in the last minute

  const roll = () => {
    const today = dayOf(now());
    if (today !== day) { day = today; used = 0; blockedUntil = 0; }
    while (recent.length && recent[0] <= now() - 60_000) recent.shift();
  };
  const canSpend = () => {
    roll();
    return llm.enabled && now() >= blockedUntil && used < perDay && recent.length < perMinute;
  };

  return {
    // False once a limit is reached or while cooling down, so callers skip the LLM quietly.
    get enabled() { return canSpend(); },
    usage: () => { roll(); return { day, used, perDay, lastMinute: recent.length, perMinute, coolingDown: now() < blockedUntil }; },

    async generate(options) {
      if (!canSpend()) throw new Error('LLM budget used');
      used += 1;
      recent.push(now());
      try {
        return await llm.generate(options);
      } catch (err) {
        if (/HTTP 429/.test(err.message)) blockedUntil = now() + cooldownMs;
        throw err;
      }
    },
  };
}
