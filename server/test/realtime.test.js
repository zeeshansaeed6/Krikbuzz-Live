import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { ballsSince } from '../src/services/matchService.js';

// Hooks that let a test bowl balls in the middle of a replay (client already joined the room).
let beforeRead = null; // runs before the DB read: new balls end up in the read AND in the buffer
let afterRead = null; // runs after the DB read: new balls are only in the buffer
let t;
before(async () => {
  t = await startTestServer({
    hubOptions: {
      fetchBallsSince: async (matchId, since) => {
        if (beforeRead) await beforeRead();
        const balls = await ballsSince(matchId, since);
        if (afterRead) await afterRead();
        return balls;
      },
    },
  });
  for (let i = 0; i < 10; i++) await t.simulator.bowl(); // seq 1..10 already stored
});
after(() => t.stop());

const roomEmpty = async () => {
  for (let i = 0; i < 50 && t.hub.clientCount('demo') > 0; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal(t.hub.clientCount('demo'), 0);
};
// Run a hook once, on the first replay read only.
const once = (fn) => { let fired = false; return async () => { if (!fired) { fired = true; await fn(); } }; };

const seqs = (c) => c.balls().map((b) => b.seq);

test('rejects unknown match and bad since', async () => {
  for (const q of ['matchId=nope', 'matchId=demo&since=abc']) {
    const c = t.openSocket(q);
    await new Promise((r) => c.ws.on('close', r));
  }
});

test('a live-only client (no since) gets new balls with increasing seq', async () => {
  const c = t.openSocket('matchId=demo');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  await t.simulator.bowl();
  await t.simulator.bowl();
  await c.waitFor(() => c.balls().length === 2);
  assert.deepEqual(seqs(c), [11, 12]);
  assert.equal(c.balls()[0].type, 'ball');
  c.ws.close();
});

test('reconnect with since gets every missed ball in order, then live ones', async () => {
  const c = t.openSocket('matchId=demo&since=7');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  assert.deepEqual(seqs(c), [8, 9, 10, 11, 12]);
  await t.simulator.bowl();
  await c.waitFor(() => c.balls().length === 6);
  assert.deepEqual(seqs(c), [8, 9, 10, 11, 12, 13]);
  c.ws.close();
});

test('balls stored after the replay read are buffered, then sent once, in order', async () => {
  afterRead = once(async () => { await t.simulator.bowl(); await t.simulator.bowl(); }); // seq 14, 15
  const c = t.openSocket('matchId=demo&since=11');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  afterRead = null;
  assert.deepEqual(seqs(c), [12, 13, 14, 15]);
  c.ws.close();
});

test('a ball that is both in the DB read and in the buffer is delivered once', async () => {
  beforeRead = once(async () => { await t.simulator.bowl(); await t.simulator.bowl(); }); // seq 16, 17
  const c = t.openSocket('matchId=demo&since=13');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  beforeRead = null;
  assert.deepEqual(seqs(c), [14, 15, 16, 17]);
  await t.simulator.bowl();
  await c.waitFor(() => c.balls().length === 5);
  assert.deepEqual(seqs(c), [14, 15, 16, 17, 18]);
  c.ws.close();
});

test('every connected fan of the match receives each ball', async () => {
  await roomEmpty();
  const clients = Array.from({ length: 10 }, () => t.openSocket('matchId=demo'));
  await Promise.all(clients.map((c) => c.waitFor((m) => m.some((x) => x.type === 'synced'))));
  assert.equal(t.hub.clientCount('demo'), 10);
  const { seq } = await t.simulator.bowl();
  await Promise.all(clients.map((c) => c.waitFor(() => c.balls().length === 1)));
  assert.ok(clients.every((c) => c.balls()[0].seq === seq));
  clients.forEach((c) => c.ws.close());
});

test('closed sockets are removed from the room', async () => {
  await roomEmpty();
});
