import express from 'express';
import { authRouter } from './routes/auth.js';
import { matchesRouter } from './routes/matches.js';

export function createApp({ simulator }) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter({ simulator }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  // Express 5 forwards async errors here, so unexpected failures return JSON, not a hang.
  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });
  return app;
}
