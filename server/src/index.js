import http from 'node:http';
import { config } from './config.js';
import { connectDb } from './db.js';
import { createApp } from './app.js';
import { seedAdmin } from './seedAdmin.js';
import { createSimulator } from './services/simulator.js';
import { createHub } from './services/hub.js';
import { createBus } from './services/bus.js';
import { createPush } from './services/push.js';
import { withBudget } from './llm/budget.js';
import { createGemini } from './llm/gemini.js';
import { wireBallEvents } from './services/wiring.js';
import { scorePending } from './services/predictions.js';
import { runMatchClock } from './services/clock.js';

await connectDb(config.mongoUri);
await seedAdmin(config);

const simulator = createSimulator({ intervalMs: config.ballIntervalMs, oversPerInnings: config.oversPerInnings });
await simulator.init();

const llm = withBudget(createGemini({ apiKey: config.geminiKey, model: config.geminiModel }), { perDay: config.llmDailyBudget, perMinute: config.llmPerMinute });
const commentaryLlm = withBudget(createGemini({ apiKey: config.geminiKey, model: config.commentaryModel }), { perDay: config.commentaryDailyBudget, perMinute: config.commentaryPerMinute });
const hub = createHub({ bus: await createBus(config.redisUrl) });
const push = createPush({ publicKey: config.vapidPublicKey, privateKey: config.vapidPrivateKey, subject: config.vapidSubject });
wireBallEvents({ simulator, hub, llm, commentaryLlm, push, timingLog: config.ballTimingLog ? console.log : null });
await scorePending('demo'); // catch up on any over that finished while the server was down
if (config.runSimulator) runMatchClock({ simulator, hub }); // one instance bowls, even while a deploy overlaps old and new

const server = http.createServer(createApp({ simulator, hub, llm, push }));
hub.attach(server);
server.listen(config.port, () => console.log(`Krikbuzz Live on :${config.port}`));
