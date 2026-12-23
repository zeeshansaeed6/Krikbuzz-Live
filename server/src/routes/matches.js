import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { matchInfo } from '../services/matchData.js';
import { predictionsRouter } from './predictions.js';
import { chatRouter } from './chat.js';
import { askRouter } from './ask.js';
import { ballCursor, getSnapshot, isKnownMatch } from '../services/matchService.js';
import { ballToJson } from '../models/Ball.js';

// Resolves when the socket can take more, or has closed. Listeners are removed so a long download adds none.
function drained(res) {
  return new Promise((resolve) => {
    const done = () => { res.off('drain', done); res.off('close', done); resolve(); };
    res.once('drain', done);
    res.once('close', done);
  });
}

// Writes {"balls":[...]} straight from the cursor in ~64 KB pieces and waits when the client is slow,
// so a full history never sits in memory. The first read happens before any bytes are sent, so a
// database error is still a clean 500.
async function streamBalls(res, cursor) {
  res.on('close', () => cursor.close().catch(() => {}));
  try {
    let doc = await cursor.next();
    res.type('application/json');
    res.write('{"balls":[');
    let pending = '';
    let first = true;
    while (doc) {
      pending += (first ? '' : ',') + JSON.stringify(ballToJson(doc));
      first = false;
      if (pending.length >= 65536) {
        if (!res.write(pending)) await drained(res);
        pending = '';
      }
      if (res.destroyed) return;
      doc = await cursor.next();
    }
    res.end(pending + ']}');
  } catch (err) {
    if (!res.headersSent) throw err;
    console.error('balls stream failed:', err.message);
    res.destroy(err); // a half-sent body must not look complete
  }
}

export function matchesRouter({ simulator, hub, moderate, chatLimit, llm, askLimit }) {
  const router = Router();
  const oversPerInnings = simulator.oversPerInnings;

  router.get('/', (_req, res) => res.json({ matches: [matchInfo(oversPerInnings)] }));

  router.use('/:id', (req, res, next) => (isKnownMatch(req.params.id) ? next() : res.status(404).json({ error: 'Match not found' })));

  router.get('/:id/balls', async (req, res) => {
    const since = req.query.since === undefined ? 0 : Number(req.query.since);
    if (!Number.isInteger(since) || since < 0) return res.status(400).json({ error: 'since must be a whole number, 0 or more' });
    await streamBalls(res, ballCursor(req.params.id, since));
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
