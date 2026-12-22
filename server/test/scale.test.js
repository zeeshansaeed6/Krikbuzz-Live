import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import WebSocket from 'ws';
import { createApp } from '../src/app.js';
import { createHub } from '../src/services/hub.js';
import { createLinkedBuses } from '../src/services/bus.js';
import { createSimulator, mulberry32 } from '../src/services/simulator.js';
import { wireBallEvents } from '../src/services/wiring.js';
import { Ball } from '../src/models/Ball.js';

// Two server instances sharing one database and one message bus, like two Render instances with Redis.
let mem, instances;
async function startInstance(bus, seed) {
  const simulator = createSimulator({ rng: mulberry32(seed), oversPerInnings: 5 });
  const hub = createHub({ bus });
  wireBallEvents({ simulator, hub });
  const server = http.createServer(createApp({ simulator, hub }));
  hub.attach(server);
  await new Promise((r) => server.listen(0, r));
  return { simulator, hub, server, port: server.address().port };
}
const listen = (inst, query) => {
  const ws = new WebSocket(`ws://127.0.0.1:${inst.port}/ws?${query}`);
  const balls = [];
  ws.on('message', (d) => { const m = JSON.parse(d); if (m.type === 'ball') balls.push(m.seq); });
  return { ws, balls, ready: new Promise((r) => ws.on('message', function f(d) { if (JSON.parse(d).type === 'synced') { ws.off('message', f); r(); } })) };
};
const until = async (fn, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 20)); } };

before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  await Ball.init(); // the unique (matchId, seq) index must exist before two instances race to insert
  const [busA, busB] = createLinkedBuses(2);
  instances = [await startInstance(busA, 1), await startInstance(busB, 2)];
});
after(async () => {
  for (const i of instances) { i.hub.close(); i.server.close(); }
  await mongoose.disconnect();
  await mem.stop();
});

test('a ball bowled on instance A reaches fans connected to instance B', async () => {
  const [a, b] = instances;
  const onA = listen(a, 'matchId=demo');
  const onB = listen(b, 'matchId=demo');
  await Promise.all([onA.ready, onB.ready]);
  const ball = await a.simulator.bowl();
  await until(() => onA.balls.length === 1 && onB.balls.length === 1);
  assert.deepEqual([onA.balls[0], onB.balls[0]], [ball.seq, ball.seq]);
  onA.ws.close(); onB.ws.close();
});

test('two instances bowling at once never reuse a seq: the loser reloads state and retries', async () => {
  const [a, b] = instances;
  await Promise.all([a.simulator.bowl(), b.simulator.bowl(), a.simulator.bowl(), b.simulator.bowl()]);
  const seqs = (await Ball.find({ matchId: 'demo' }).sort({ seq: 1 })).map((x) => x.seq);
  seqs.forEach((s, i) => assert.equal(s, i + 1));
  assert.equal(seqs.length, 5);
});

test('reconnecting to the OTHER instance with the last seq still replays gaplessly', async () => {
  const [a, b] = instances;
  await a.simulator.bowl(); await a.simulator.bowl();
  const fan = listen(b, 'matchId=demo&since=2');
  await fan.ready;
  await a.simulator.bowl();
  await until(() => fan.balls.length === 5);
  assert.deepEqual(fan.balls, [3, 4, 5, 6, 7]);
  fan.ws.close();
});

test('real Redis: a message published by one bus reaches the other (set REDIS_URL to run)', { skip: !process.env.REDIS_URL }, async () => {
  const { createRedisBus } = await import('../src/services/bus.js');
  const a = await createRedisBus(process.env.REDIS_URL, 'krikbuzz:test');
  const b = await createRedisBus(process.env.REDIS_URL, 'krikbuzz:test');
  const got = [];
  b.subscribe((p) => got.push(p));
  a.publish({ matchId: 'demo', message: { type: 'ball', seq: 1 } });
  await until(() => got.length === 1);
  assert.equal(got[0].message.seq, 1);
  a.close(); b.close();
});
