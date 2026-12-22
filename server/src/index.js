import http from 'node:http';
import { config } from './config.js';
import { connectDb } from './db.js';
import { createApp } from './app.js';
import { seedAdmin } from './seedAdmin.js';
import { createSimulator } from './services/simulator.js';
import { createHub } from './services/hub.js';

await connectDb(config.mongoUri);
await seedAdmin(config);

const simulator = createSimulator({ intervalMs: config.ballIntervalMs, oversPerInnings: config.oversPerInnings });
await simulator.init();

const hub = createHub();
simulator.events.on('ball', (ball) => hub.broadcast(ball.matchId, { type: 'ball', ...ball }));
simulator.start();

const server = http.createServer(createApp({ simulator, hub }));
hub.attach(server);
server.listen(config.port, () => console.log(`Krikbuzz Live on :${config.port}`));
