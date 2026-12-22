import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { matchInfo } from '../services/matchData.js';
import { predictionsRouter } from './predictions.js';
import { chatRouter } from './chat.js';
import { askRouter } from './ask.js';
import { ballsSince, getSnapshot, isKnownMatch } from '../services/matchService.js';

export function matchesRouter({ simulator, hub, moderate, chatLimit, llm, askLimit }) {
  const router = Router();
  const oversPerInnings = simulator.oversPerInnings;

  router.get('/', (_req, res) => res.json({ matches: [matchInfo(oversPerInnings)] }));

  router.use('/:id', (req, res, next) => (isKnownMatch(req.params.id) ? next() : res.status(404).json({ error: 'Match not found' })));

  router.get('/:id/balls', async (req, res) => {
    const since = req.query.since === undefined ? 0 : Number(req.query.since);
    if (!Number.isInteger(since) || since < 0) return res.status(400).json({ error: 'since must be a whole number, 0 or more' });
    res.json({ balls: await ballsSince(req.params.id, since) });
  });

  router.get('/:id/scorecard', async (req, res) => res.json(await getSnapshot(req.params.id, oversPerInnings)));

  // Admin only: bowl one extra ball right now.
  router.post('/:id/simulate', requireAuth, requireRole('admin'), async (_req, res) => {
    res.status(201).json({ ball: await simulator.bowl() });
  });

  router.use('/:id', predictionsRouter({ oversPerInnings }));
  router.use('/:id', askRouter({ llm, oversPerInnings, rateLimit: askLimit }));
  router.use('/:id', chatRouter({ hub, moderate, rateLimit: chatLimit }));

  return router;
}
