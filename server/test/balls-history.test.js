import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { Ball } from '../src/models/Ball.js';

const TOTAL = 12_345; // more than two pages of 5,000
let t;

before(async () => {
  t = await startTestServer();
  const docs = Array.from({ length: TOTAL }, (_, i) => ({
    matchId: 'demo', seq: i + 1, loop: Math.floor(i / 60) + 1, innings: 1, over: (i % 30) + 1, ball: (i % 6) + 1, legal: true,
    runs: i % 7, batRuns: i % 7, batter: 'A. Batter', bowler: 'B. Bowler', totalRuns: i, totalWickets: 0, totalLegalBalls: i,
  }));
  for (let i = 0; i < docs.length; i += 2000) await Ball.insertMany(docs.slice(i, i + 2000));
});
after(() => t.stop());

// Reads the body as it arrives, so the test can see that it came in several pieces.
async function fetchBalls(query) {
  const res = await fetch(`${t.base}/api/matches/demo/balls?${query}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let pieces = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pieces++;
    text += decoder.decode(value, { stream: true });
  }
  return { res, pieces, bytes: Buffer.byteLength(text), balls: JSON.parse(text).balls };
}

test('since=0 returns every ball, in order, with no gaps or duplicates', async () => {
  const { res, balls } = await fetchBalls('since=0');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.equal(balls.length, TOTAL);
  balls.forEach((b, i) => assert.equal(b.seq, i + 1));
  assert.equal(new Set(balls.map((b) => b.seq)).size, TOTAL);
  assert.equal(balls[0].label, '0.1'); // same shape the clients already read
  assert.equal(typeof balls[0].createdAt, 'string');
});

test('a middle since returns exactly the tail', async () => {
  const { balls } = await fetchBalls('since=5000');
  assert.equal(balls.length, TOTAL - 5000);
  assert.equal(balls[0].seq, 5001);
  assert.equal(balls.at(-1).seq, TOTAL);
  assert.equal((await fetchBalls(`since=${TOTAL}`)).balls.length, 0);
});

test('the body is streamed in several pieces, not built in one go', async () => {
  const { pieces, bytes } = await fetchBalls('since=0');
  assert.ok(pieces > 5, `expected several chunks, got ${pieces}`);
  assert.ok(bytes > 1_000_000, 'the full history is a large body');
});

test('bad since values are still refused', async () => {
  for (const bad of ['since=abc', 'since=-1', 'since=1.5']) {
    const res = await fetch(`${t.base}/api/matches/demo/balls?${bad}`);
    assert.equal(res.status, 400, bad);
    await res.json();
  }
  assert.equal((await fetch(`${t.base}/api/matches/nope/balls`)).status, 404);
});

test('a client that hangs up mid-download does not break the next request', async () => {
  const res = await fetch(`${t.base}/api/matches/demo/balls?since=0`);
  const reader = res.body.getReader();
  await reader.read();
  await reader.cancel();
  const { balls } = await fetchBalls('since=12000');
  assert.equal(balls.length, TOTAL - 12000);
});
