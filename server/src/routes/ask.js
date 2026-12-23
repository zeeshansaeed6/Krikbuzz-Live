import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { clientIp } from '../middleware/clientIp.js';
import { askTheMatch } from '../services/ask.js';
import { createRateLimiter } from '../services/rateLimit.js';

export function askRouter({ llm, oversPerInnings, rateLimit = { max: 10, windowMs: 60000 } }) {
  const router = Router({ mergeParams: true });
  const limiter = createRateLimiter(rateLimit);
  setInterval(() => limiter.sweep(), 60000).unref();

  // Reading match facts needs no login, but each fan (or IP) gets a small budget because every question may call the LLM.
  router.post('/ask', async (req, res) => {
    const header = req.headers.authorization || '';
    const user = header.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null;
    const waitMs = limiter.take(user?.id ?? clientIp(req));
    if (waitMs > 0) {
      res.set('Retry-After', String(Math.ceil(waitMs / 1000)));
      return res.status(429).json({ error: 'Too many questions. Try again in a few seconds.' });
    }
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question) return res.status(400).json({ error: 'Type a question first' });
    if (question.length > 200) return res.status(400).json({ error: 'Keep the question under 200 characters' });

    const { answer, query, source } = await askTheMatch({ question, llm, oversPerInnings, matchId: req.params.id });
    res.json({ answer, query, source });
  });

  return router;
}
