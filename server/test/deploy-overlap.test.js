import { test, before, after } from 'node:test';
import http from 'node:http';
import WebSocket from 'ws';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { createHub } from '../src/services/hub.js';
import { createMemoryBus } from '../src/services/bus.js';
import { createSimulator, mulberry32 } from '../src/services/simulator.js';
import { runMatchClock } from '../src/services/clock.js';

// A deploy runs the old and the new instance side by side for a while, each with its own sockets
// and no shared message bus. These tests play that out on one database.
let t;
before(async () => { t = await startTestServer(); });
after(() => t.stop());

const until = async (fn, ms = 5000) => { const s = Date.now(); while (!fn()) { if (Date.now() - s > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 20)); } };
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

test('a fan whose instance missed balls gets them from the database, in order, before the next live ball', async () => {
  const c = t.openSocket('matchId=demo&since=0');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  const first = await t.simulator.bowl();
  await c.waitFor(() => c.balls().length === 1);

  const otherInstance = createSimulator({ rng: mulberry32(3) }); // stores balls, broadcasts nothing here
  await otherInstance.bowl();
  await otherInstance.bowl();
  const next = await t.simulator.bowl(); // this instance reloads and bowls after the other one's balls

  await c.waitFor(() => c.balls().length === 4);
  assert.deepEqual(c.balls().map((b) => b.seq), range(first.seq, next.seq));
  c.ws.close();
});

test('deploy overlap: the new instance takes the clock, the old one stops bowling and keeps its fans up to date', async () => {
  const make = (name, seed) => {
    const bus = createMemoryBus();
    const hub = createHub({ bus });
    const simulator = createSimulator({ intervalMs: 100, rng: mulberry32(seed) });
    const bowled = [];
    const sent = []; // every ball this instance sends to its own fans
    bus.subscribe(({ message }) => message.type === 'ball' && sent.push(message.seq));
    simulator.events.on('ball', (b) => { bowled.push(b.seq); hub.broadcast('demo', { type: 'ball', ...b }); });
    return { name, hub, simulator, bowled, sent };
  };
  const timing = { renewMs: 100, followMs: 50, graceMs: 250, staleMs: 400 };
  const old = make('old', 11);
  const fresh = make('new', 12);

  await old.simulator.init();
  const oldClock = runMatchClock({ simulator: old.simulator, hub: old.hub, id: 'old', ...timing });
  await oldClock.ready;
  await until(() => old.bowled.length >= 3);

  await fresh.simulator.init();
  const newClock = runMatchClock({ simulator: fresh.simulator, hub: fresh.hub, id: 'new', ...timing });
  await newClock.ready;
  await until(() => fresh.bowled.length >= 5);

  assert.equal(oldClock.isLeading(), false);
  assert.ok(Math.max(...old.bowled) < Math.min(...fresh.bowled), 'both instances bowled at the same time');
  const lastNew = fresh.bowled.at(-1);
  await until(() => old.sent.includes(lastNew)); // fans still on the old instance get the new instance's balls
  const upTo = old.sent.slice(0, old.sent.indexOf(lastNew) + 1);
  assert.deepEqual(upTo, range(old.bowled[0], lastNew)); // every ball once, in order, no gap

  // The new instance dies without handing over: the old one takes the clock back once it goes quiet.
  newClock.stop();
  const before = old.bowled.length;
  await until(() => old.bowled.length > before, 3000);
  assert.equal(oldClock.isLeading(), true);
  oldClock.stop();
  old.hub.close();
  fresh.hub.close();
});

test('shutdown: the clock holder hands over at once, fans get 1012 and continue on the other instance with nothing missed', async () => {
  const make = async (seed) => {
    const hub = createHub({ bus: createMemoryBus() });
    const simulator = createSimulator({ intervalMs: 200, rng: mulberry32(seed) });
    simulator.events.on('ball', (b) => hub.broadcast('demo', { type: 'ball', ...b }));
    const server = http.createServer();
    hub.attach(server);
    await new Promise((r) => server.listen(0, r));
    await simulator.init();
    return { hub, simulator, server, url: `ws://127.0.0.1:${server.address().port}/ws?matchId=demo` };
  };
  // staleMs is a minute: a handover that waited for the holder to go quiet would time this test out
  const timing = { renewMs: 100, followMs: 50, graceMs: 250, staleMs: 60_000 };
  const other = await make(21);
  const otherClock = runMatchClock({ simulator: other.simulator, hub: other.hub, id: 'other', ...timing });
  await otherClock.ready;
  const holder = await make(22);
  const holderClock = runMatchClock({ simulator: holder.simulator, hub: holder.hub, id: 'holder', ...timing });
  await holderClock.ready;
  await until(() => holderClock.isLeading() && !otherClock.isLeading());

  // A fan on the instance that holds the clock. It reconnects to the other instance, like a fan behind Render's router.
  const seqs = [];
  const closes = [];
  let ws = new WebSocket(`${holder.url}&since=0`);
  const listen = (sock) => sock.on('message', (d) => { const m = JSON.parse(d); if (m.type === 'ball' && !seqs.includes(m.seq)) seqs.push(m.seq); });
  listen(ws);
  ws.on('close', (code) => {
    closes.push(code);
    ws = new WebSocket(`${other.url}&since=${seqs.at(-1)}`);
    listen(ws);
  });
  await until(() => seqs.length >= 5);

  const stoppedAt = Date.now();
  await holderClock.release();
  holder.hub.drain();
  await until(() => closes.length === 1);
  assert.equal(closes[0], 1012);
  await assert.rejects(new Promise((resolve, reject) => { const late = new WebSocket(holder.url); late.on('open', resolve); late.on('error', reject); }));

  const lastBefore = seqs.at(-1);
  await until(() => otherClock.isLeading() && seqs.at(-1) >= lastBefore + 3, 3000);
  assert.ok(Date.now() - stoppedAt < 3000, 'the other instance took over without waiting for the clock to go stale');
  assert.deepEqual(seqs, range(seqs[0], seqs.at(-1))); // every ball once, in order

  ws.close();
  otherClock.stop();
  for (const i of [other, holder]) { i.hub.close(); i.server.close(); }
});
