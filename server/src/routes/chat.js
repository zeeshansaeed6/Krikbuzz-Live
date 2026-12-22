import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { ChatMessage, chatToJson } from '../models/ChatMessage.js';
import { createRateLimiter } from '../services/rateLimit.js';

const MAX_LENGTH = 280;

export function chatRouter({ hub, moderate, rateLimit = { max: 5, windowMs: 10000 } }) {
  const router = Router({ mergeParams: true });
  const limiter = createRateLimiter(rateLimit);
  setInterval(() => limiter.sweep(), 60000).unref();

  router.get('/chat', async (req, res) => {
    const rows = await ChatMessage.find({ matchId: req.params.id }).sort({ createdAt: -1 }).limit(50);
    res.json({ messages: rows.reverse().map(chatToJson) });
  });

  router.post('/chat', requireAuth, async (req, res) => {
    // Every attempt counts, even rejected ones, so spam cannot hammer the moderator.
    const waitMs = limiter.take(req.user.id);
    if (waitMs > 0) {
      res.set('Retry-After', String(Math.ceil(waitMs / 1000)));
      return res.status(429).json({ error: `Slow down: 5 messages per 10 seconds. Try again in ${Math.ceil(waitMs / 1000)}s.` });
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) return res.status(400).json({ error: 'Write a message first' });
    if (text.length > MAX_LENGTH) return res.status(400).json({ error: `Keep it under ${MAX_LENGTH} characters` });

    const verdict = await moderate(text);
    if (!verdict.allowed) return res.status(422).json({ error: 'Message blocked: please keep the chat friendly.' });

    const saved = await ChatMessage.create({ matchId: req.params.id, userId: req.user.id, name: req.user.name, text });
    const message = chatToJson(saved);
    hub.broadcast(req.params.id, { type: 'chat', message });
    res.status(201).json({ message });
  });

  return router;
}
