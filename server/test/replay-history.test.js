import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startTestServer } from './helpers.js';
import { Ball, ballToJson } from '../src/models/Ball.js';

const STORED = 32_000; // more than the old limits: 20,000 balls, and about 10,600 before the send backlog cut in
let t;
let nextSeq = STORED + 1;

const doc = (seq) => ({
  matchId: 'demo', seq, loop: Math.floor(seq / 60) + 1, innings: 1, over: (seq % 30) + 1, ball: (seq % 6) + 1, legal: true,
  runs: seq % 7, batRuns: seq % 7, batter: 'Arjun Mehta', bowler: 'Naveen Subramanian', totalRuns: seq, totalWickets: 0, totalLegalBalls: seq,
  commentary: 'Mehta works it away for a single.',
});

// What the simulator does for each ball: store it, then announce it.
async function bowlLive() {
  const saved = await Ball.create(doc(nextSeq++));
  t.hub.broadcast('demo', { type: 'ball', ...ballToJson(saved) });
}

before(async () => {
  t = await startTestServer();
  for (let i = 1; i <= STORED; i += 2000) await Ball.insertMany(Array.from({ length: Math.min(2000, STORED - i + 1) }, (_, k) => doc(i + k)));
});
after(() => t.stop());

const checkInOrder = (seqs, from, to) => {
  assert.equal(seqs.length, to - from + 1, `expected ${to - from + 1} balls, got ${seqs.length}`);
  seqs.forEach((s, i) => assert.equal(s, from + i, `ball ${i} should be seq ${from + i}`));
};

test('since=0 replays all 32,000 stored balls in order, over one connection, with live balls arriving meanwhile', async () => {
  const c = t.openSocket('matchId=demo&since=0');
  const closed = new Promise((r) => c.ws.on('close', (code) => r(code)));
  let live = 0;
  const bowling = setInterval(() => { live++; bowlLive(); }, 2); // a steady stream of live balls while the replay runs
  try {
    await c.waitFor((m) => m.some((x) => x.type === 'synced'), 60_000);
  } finally {
    clearInterval(bowling); // a failure here must not leave the timer running
  }
  await new Promise((r) => setTimeout(r, 200)); // let the last announcements land
  assert.ok(live > 5, `only ${live} live balls were bowled during the replay`);
  const syncedAt = c.messages.findIndex((x) => x.type === 'synced');
  assert.ok(c.messages.slice(0, syncedAt).filter((m) => m.type === 'ball').length >= STORED, 'the whole stored history came before "synced"');
  assert.equal(c.messages.some((m) => m.type === 'resync'), false);
  checkInOrder(c.balls().map((b) => b.seq), 1, nextSeq - 1);
  // and the connection is still live afterwards
  await bowlLive();
  await c.waitFor((m) => m.filter((x) => x.type === 'ball').at(-1)?.seq === nextSeq - 1);
  c.ws.close();
  assert.notEqual(await closed, 1011);
});

test('a client that stops reading is not cut off, and gets everything once it reads again', async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${new URL(t.base).port}/ws?matchId=demo&since=0`);
  const seqs = [];
  let closeCode = null;
  ws.on('close', (code) => (closeCode = code));
  ws.on('message', (d) => { const m = JSON.parse(d); if (m.type === 'ball') seqs.push(m.seq); });
  await new Promise((r) => ws.on('open', r));
  ws.pause(); // stop reading from the socket, like a very slow phone
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(closeCode, null, 'the server must not drop a replaying client for being slow');
  const whileStalled = seqs.length;
  assert.ok(whileStalled < STORED, 'the replay should be waiting on the client, not finished');
  ws.resume();
  const until = Date.now() + 60_000;
  while (seqs.length < nextSeq - 1 && Date.now() < until) await new Promise((r) => setTimeout(r, 25));
  checkInOrder(seqs, 1, nextSeq - 1);
  assert.equal(closeCode, null);
  ws.close();
});

test('a client that disconnects in the middle of a replay does not break the next one', async () => {
  const a = t.openSocket('matchId=demo&since=0');
  await a.waitFor((m) => m.length > 500, 30_000);
  a.ws.close();
  const b = t.openSocket(`matchId=demo&since=${nextSeq - 4}`);
  await b.waitFor((m) => m.some((x) => x.type === 'synced'));
  assert.deepEqual(b.balls().map((x) => x.seq), [nextSeq - 3, nextSeq - 2, nextSeq - 1]);
  b.ws.close();
});
