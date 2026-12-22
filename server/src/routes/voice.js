import { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { createRateLimiter } from '../services/rateLimit.js';

// Turns a short answer into speech. Each fan (or IP) gets a small budget because every call is billed.
export function voiceRouter({ voice, rateLimit = { max: 10, windowMs: 60000 } }) {
  const router = Router();
  const limiter = createRateLimiter(rateLimit);
  setInterval(() => limiter.sweep(), 60000).unref();

  router.post('/', async (req, res) => {
    if (!voice.enabled) return res.status(503).json({ error: 'Voice is not set up' });
    const header = req.headers.authorization || '';
    const user = header.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null;
    const waitMs = limiter.take(user?.id ?? req.ip);
    if (waitMs > 0) {
      res.set('Retry-After', String(Math.ceil(waitMs / 1000)));
      return res.status(429).json({ error: 'Too many requests. Try again in a few seconds.' });
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) return res.status(400).json({ error: 'Nothing to read' });
    if (text.length > 300) return res.status(400).json({ error: 'Keep it under 300 characters' });
    try {
      const audio = await voice.speak(text);
      res.type('audio/mpeg').send(audio);
    } catch (e) {
      console.error('voice failed:', e.message);
      res.status(502).json({ error: 'Voice is unavailable right now' });
    }
  });

  return router;
}
