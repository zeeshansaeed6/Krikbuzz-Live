// Wraps the LLM with a daily call budget so a free-tier quota is never burned by the live feed.
// - Providers reset their daily quota at midnight Pacific time, so that is when the count restarts.
// - Commentary is optional, so it may only use `commentaryShare` of the day. Ask, moderation and
//   summaries can use the rest.
// - A 429 from the provider means the real quota is gone: stop calling for `cooldownMs`.
const dayOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(t);

export function withBudget(llm, { perDay = 400, commentaryShare = 0.5, cooldownMs = 30 * 60_000, now = Date.now } = {}) {
  let day = dayOf(now());
  let used = 0;
  let blockedUntil = 0;

  const roll = () => {
    const today = dayOf(now());
    if (today !== day) { day = today; used = 0; blockedUntil = 0; }
  };
  const canSpend = (low = false) => {
    roll();
    return llm.enabled && now() >= blockedUntil && used < (low ? perDay * commentaryShare : perDay);
  };

  return {
    // False once the budget is used or while cooling down, so callers skip the LLM quietly.
    get enabled() { return canSpend(); },
    canSpend,
    usage: () => { roll(); return { day, used, perDay, coolingDown: now() < blockedUntil }; },

    // `low: true` marks optional work (commentary).
    async generate({ low = false, ...options }) {
      if (!canSpend(low)) throw new Error('LLM daily budget used');
      used += 1;
      try {
        return await llm.generate(options);
      } catch (err) {
        if (/HTTP 429/.test(err.message)) blockedUntil = now() + cooldownMs;
        throw err;
      }
    },
  };
}
