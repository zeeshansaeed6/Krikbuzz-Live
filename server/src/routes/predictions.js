import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { leaderboard, myPredictions, nextOver, submitPrediction, PredictionError } from '../services/predictions.js';

export function predictionsRouter({ oversPerInnings }) {
  const router = Router({ mergeParams: true });

  router.post('/predictions', requireAuth, async (req, res) => {
    const { innings, over, bucket } = req.body || {};
    try {
      const p = await submitPrediction({ userId: req.user.id, matchId: req.params.id, innings, over, bucket, oversPerInnings });
      res.status(201).json({ prediction: { innings: p.innings, over: p.over, bucket: p.bucket } });
    } catch (err) {
      if (err instanceof PredictionError) return res.status(err.status).json({ error: err.message });
      throw err;
    }
  });

  // What the Predict tab needs: which over is open, and my recent predictions.
  router.get('/predictions/mine', requireAuth, async (req, res) => {
    const [next, predictions] = await Promise.all([nextOver(req.params.id, oversPerInnings), myPredictions(req.params.id, req.user.id)]);
    res.json({ next, predictions });
  });

  router.get('/leaderboard', async (req, res) => res.json({ leaderboard: await leaderboard(req.params.id) }));

  return router;
}
