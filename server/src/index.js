import { config } from './config.js';
import { connectDb } from './db.js';
import { createApp } from './app.js';
import { seedAdmin } from './seedAdmin.js';
import { createSimulator } from './services/simulator.js';

await connectDb(config.mongoUri);
await seedAdmin(config);

const simulator = createSimulator({ intervalMs: config.ballIntervalMs, oversPerInnings: config.oversPerInnings });
await simulator.init();
simulator.start();

createApp({ simulator }).listen(config.port, () => console.log(`Krikbuzz Live on :${config.port}`));
