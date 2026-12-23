import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { authRouter } from './routes/auth.js';
import { createPush } from './services/push.js';
import { pushRouter } from './routes/push.js';
import { createModerator } from './services/moderation.js';
import { matchesRouter } from './routes/matches.js';
import { createVoice } from './services/voice.js';
import { voiceRouter } from './routes/voice.js';
import { originGuard, securityHeaders } from './middleware/security.js';
import { createMailer } from './services/mailer.js';
import { config } from './config.js';

const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

const defaultMailer = () => createMailer({ apiKey: config.resendApiKey, from: config.mailFrom, dailyCap: config.mailDailyCap });

export function createApp({ simulator, hub, llm, chatLimit, askLimit, authLimit, push = createPush(), voice = createVoice(), voiceLimit, mailer = defaultMailer(), appUrl = config.appUrl, resetLimits }) {
  const app = express();
  app.set('trust proxy', 1); // Render's router. Rate limits use clientIp(), not req.ip, because Cloudflare sits in front of it
  app.use(securityHeaders(clientDist));
  app.use('/api', originGuard);
  app.use(express.json({ limit: '10kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  // Lets a load-testing client work out its clock offset from the server's.
  app.get('/api/time', (_req, res) => res.json({ now: Date.now() }));
  app.use('/api/auth', authRouter({ rateLimit: authLimit, mailer, appUrl, resetLimits }));
  app.use('/api/push', pushRouter({ push }));
  app.use('/api/voice', voiceRouter({ voice, rateLimit: voiceLimit }));
  app.use('/api/matches', matchesRouter({ simulator, hub, moderate: createModerator({ llm }), chatLimit, llm, askLimit }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // In production this same server also serves the built client, so there is one live link.
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }
  // Express 5 forwards async errors here, so unexpected failures return JSON, not a hang.
  app.use((err, _req, res, _next) => {
    // Name, code and the top frames only: Mongo error messages can hold the values that were submitted.
    console.error('unhandled:', err.name, err.code ?? '', String(err.stack || '').split('\n').slice(1, 4).join(' | '));
    res.status(500).json({ error: 'Something went wrong' });
  });
  return app;
}
