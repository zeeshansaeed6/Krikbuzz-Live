import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { Ball } from '../src/models/Ball.js';
import { Prediction } from '../src/models/Prediction.js';

let t, tokens = {};
before(async () => {
  t = await startTestServer();
  for (const n of ['amy', 'ben', 'cal']) {
    tokens[n] = (await t.call('POST', '/api/auth/signup', { email: `${n}@x.com`, password: 'secret123', name: n })).body.token;
  }
});
after(() => t.stop());

const predict = (who, over, bucket, innings = 1) => t.call('POST', '/api/matches/demo/predictions', { innings, over, bucket }, tokens[who]);
const bowlUntil = async (fn) => { let b; do b = await t.simulator.bowl(); while (!fn(b)); return b; };
const overRuns = async (over, innings = 1, loop = 1) => (await Ball.find({ matchId: 'demo', loop, innings, over })).reduce((s, b) => s + b.runs, 0);
const board = async () => (await t.call('GET', '/api/matches/demo/leaderboard')).body.leaderboard;

test('needs login and validates input', async () => {
  assert.equal((await t.call('POST', '/api/matches/demo/predictions', { innings: 1, over: 1, bucket: '0-5' })).status, 401);
  assert.equal((await predict('amy', 1, 'lots')).status, 400);
  assert.equal((await predict('amy', 0, '0-5')).status, 400);
  assert.equal((await predict('amy', 99, '0-5')).status, 400);
  assert.equal((await predict('amy', 1, '0-5', 3)).status, 400);
});

test('predicting an open over works, a second prediction for it is refused', async () => {
  assert.equal((await predict('amy', 1, '6-10')).status, 201);
  const again = await predict('amy', 1, '0-5');
  assert.equal(again.status, 409);
  assert.match(again.body.error, /already predicted/);
  assert.equal((await predict('ben', 1, '0-5')).status, 201);
  assert.equal((await predict('cal', 1, '11+')).status, 201);
});

test('two simultaneous requests from the same fan make exactly one prediction', async () => {
  const results = await Promise.all([predict('amy', 3, '0-5'), predict('amy', 3, '6-10'), predict('amy', 3, '11+')]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
  assert.equal(await Prediction.countDocuments({ matchId: 'demo', over: 3 }), 1);
});

test('GET mine tells which over is open', async () => {
  const r = await t.call('GET', '/api/matches/demo/predictions/mine', null, tokens.amy);
  assert.deepEqual(r.body.next, { loop: 1, innings: 1, over: 1 });
  assert.equal(r.body.predictions.length, 2);
});

test('the over locks when its first ball is stored', async () => {
  await t.simulator.bowl(); // first delivery of over 1
  const late = await t.call('POST', '/api/matches/demo/predictions', { innings: 1, over: 1, bucket: '0-5' }, tokens.cal);
  assert.equal(late.status, 409);
  assert.match(late.body.error, /locked/);
  // over 2 is still open
  assert.equal((await predict('ben', 2, '6-10')).status, 201);
});

test('scoring: 10 for the right bucket, 3 for the next one, nothing otherwise; nobody is scored early', async () => {
  assert.deepEqual(await board(), []); // over 1 not finished yet
  await bowlUntil((b) => b.over === 2); // over 1 is now complete
  await t.idle();
  const runs = await overRuns(1);
  const bucket = runs <= 5 ? 0 : runs <= 10 ? 1 : 2;
  const expected = (guess) => (guess === bucket ? 10 : Math.abs(guess - bucket) === 1 ? 3 : 0);
  const rows = Object.fromEntries((await board()).map((r) => [r.name, r.points]));
  assert.equal(rows.amy, expected(1));
  assert.equal(rows.ben, expected(0));
  assert.equal(rows.cal, expected(2));
});

test('an over is never scored twice', async () => {
  const before = await board();
  const { scorePending } = await import('../src/services/predictions.js');
  await scorePending('demo');
  await scorePending('demo');
  assert.deepEqual(await board(), before);
});

test('leaderboard is sorted by points and pushed live over the websocket', async () => {
  const c = t.openSocket('matchId=demo');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  await bowlUntil((b) => b.over === 3); // finishes over 2 (ben predicted it)
  await t.idle();
  await c.waitFor((m) => m.some((x) => x.type === 'leaderboard'));
  const pushed = c.messages.find((x) => x.type === 'leaderboard').leaderboard;
  const points = pushed.map((r) => r.points);
  assert.deepEqual(points, [...points].sort((a, b) => b - a));
  assert.equal(pushed[0].rank, 1);
  c.ws.close();
});

test('a prediction for the second innings is scored after that over, with the right loop', async () => {
  await bowlUntil((b) => b.innings === 2 && b.over === 1);
  // first ball of innings 2 is stored, so over 2 of innings 2 is the next open one
  assert.equal((await predict('cal', 2, '0-5', 2)).status, 201);
  await bowlUntil((b) => b.innings === 2 && b.over === 3 || b.loop === 2);
  await t.idle();
  const p = await Prediction.findOne({ matchId: 'demo', innings: 2, over: 2 });
  assert.ok(p, 'prediction was stored');
  assert.equal(p.scored, true); // scored normally, or voided if the chase ended before that over
});

test('an over that never happens is voided: scored once with 0 points', async () => {
  const { scorePending } = await import('../src/services/predictions.js');
  const user = (await t.call('GET', '/api/auth/me', null, tokens.ben)).body.user;
  await bowlUntil((b) => b.loop === 2); // let loop 1 finish
  // over 6 does not exist in a 5-over innings
  await Prediction.create({ userId: user.id, matchId: 'demo', loop: 1, innings: 2, over: 6, bucket: '0-5' });
  assert.ok(!(await Ball.exists({ matchId: 'demo', loop: 1, innings: 2, over: 6 })));
  await scorePending('demo');
  const p = await Prediction.findOne({ matchId: 'demo', loop: 1, innings: 2, over: 6 });
  assert.equal(p.scored, true);
  assert.equal(p.points, 0);
});

test('during the last over of innings 1, the next open over is over 1 of innings 2', async () => {
  const { nextOver } = await import('../src/services/predictions.js');
  await bowlUntil((b) => b.loop === 3 && b.innings === 1 && b.over === 5);
  assert.deepEqual(await nextOver('demo', 5), { loop: 3, innings: 2, over: 1 });
});

import { streakOf } from '../src/services/predictions.js';

test('streak counts scoring predictions back from the latest', () => {
  assert.equal(streakOf([]), 0);
  assert.equal(streakOf([10, 3, 0, 10]), 2);
  assert.equal(streakOf([0, 10]), 0);
  assert.equal(streakOf([3, 3, 10]), 3);
});
