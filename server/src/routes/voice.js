import express, { Router } from 'express';
import { verifyToken } from '../middleware/auth.js';
import { clientIp } from '../middleware/clientIp.js';
import { createRateLimiter } from '../services/rateLimit.js';

// Turns a short answer into speech. Each fan (or IP) gets a small budget because every call is billed.
export function voiceRouter({ voice, rateLimit = { max: 10, windowMs: 60000 } }) {
  const router = Router();
  const limiter = createRateLimiter(rateLimit);
  setInterval(() => limiter.sweep(), 60000).unref();

  // Shared by both routes: voice must be set up and the caller must be inside their budget.
  const gate = (req, res) => {
    if (!voice.enabled) { res.status(503).json({ error: 'Voice is not set up' }); return false; }
    const header = req.headers.authorization || '';
    const user = header.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null;
    const waitMs = limiter.take(user?.id ?? clientIp(req));
    if (waitMs > 0) {
      res.set('Retry-After', String(Math.ceil(waitMs / 1000)));
      res.status(429).json({ error: 'Too many requests. Try again in a few seconds.' });
      return false;
    }
    return true;
  };

  // The phone records a short question and sends the raw audio. Returns { text }.
  router.post('/transcribe', express.raw({ type: () => true, limit: '2mb' }), async (req, res) => {
    if (!gate(req, res)) return;
    if (!Buffer.isBuffer(req.body) || req.body.length < 100) return res.status(400).json({ error: 'Nothing was recorded' });
    try {
      res.json({ text: await voice.transcribe(req.body, req.headers['content-type'] || 'audio/mp4') });
    } catch (e) {
      console.error('transcribe failed:', e.message);
      // 401 and 403 mean the provider key cannot do speech to text: say so instead of blaming the recording.
      if (/HTTP 40[13]/.test(e.message)) return res.status(503).json({ error: 'Voice input is not enabled for the server key' });
      res.status(502).json({ error: 'Could not understand the recording right now' });
    }
  });

  router.post('/', async (req, res) => {
    if (!gate(req, res)) return;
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
