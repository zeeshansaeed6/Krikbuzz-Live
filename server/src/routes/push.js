import { Router } from 'express';

export function pushRouter({ push }) {
  const router = Router();
  router.get('/key', (_req, res) => (push.enabled ? res.json({ key: push.publicKey }) : res.status(503).json({ error: 'Notifications are not set up on this server' })));

  router.post('/subscribe', async (req, res) => {
    if (!push.enabled) return res.status(503).json({ error: 'Notifications are not set up on this server' });
    if (!(await push.subscribe(req.body?.subscription))) return res.status(400).json({ error: 'Invalid subscription' });
    res.status(201).json({ ok: true });
  });

  router.post('/unsubscribe', async (req, res) => {
    if (typeof req.body?.endpoint === 'string') await push.unsubscribe(req.body.endpoint);
    res.json({ ok: true });
  });
  return router;
}
