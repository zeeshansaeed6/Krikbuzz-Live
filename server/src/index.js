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
// Summary calls go through both wrappers: they count against their own cap and the Ask model's day.
const summaryLlm = withBudget(llm, { perDay: config.summaryDailyBudget, perMinute: config.llmPerMinute });
const commentaryLlm = withBudget(createGemini({ apiKey: config.geminiKey, model: config.commentaryModel }), { perDay: config.commentaryDailyBudget, perMinute: config.commentaryPerMinute });
const hub = createHub({ bus: await createBus(config.redisUrl) });
const push = createPush({ publicKey: config.vapidPublicKey, privateKey: config.vapidPrivateKey, subject: config.vapidSubject });
wireBallEvents({ simulator, hub, llm, commentaryLlm, summaryLlm, push, timingLog: config.ballTimingLog ? console.log : null });
await scorePending('demo'); // catch up on any over that finished while the server was down
const clock = config.runSimulator ? runMatchClock({ simulator, hub }) : null; // one instance bowls, even while a deploy overlaps old and new

const server = http.createServer(createApp({ simulator, hub, llm, push }));
hub.attach(server);
server.listen(config.port, () => console.log(`Krikbuzz Live on :${config.port}`));

// Render sends SIGTERM before replacing this instance: hand over the match clock, send fans to the
// other instance, then exit.
let shuttingDown = false;
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal}: handing over the match clock and closing sockets`);
    await clock?.release().catch((err) => console.error('clock release failed:', err.message));
    hub.drain();
    server.close();
    setTimeout(() => process.exit(0), 1000).unref(); // let the close frames go out
  });
}
