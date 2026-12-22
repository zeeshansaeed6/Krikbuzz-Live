import { config } from './config.js';
import { connectDb } from './db.js';
import { createApp } from './app.js';
import { seedAdmin } from './seedAdmin.js';

await connectDb(config.mongoUri);
await seedAdmin(config);
createApp().listen(config.port, () => console.log(`Krikbuzz Live on :${config.port}`));
