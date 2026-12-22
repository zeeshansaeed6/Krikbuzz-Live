import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { createSimulator, mulberry32 } from '../src/services/simulator.js';
import { Ball } from '../src/models/Ball.js';
import { computeInnings } from '../src/services/score.js';

let t;
before(async () => (t = await startTestServer()));
after(() => t.stop());

const allBalls = () => Ball.find({ matchId: 'demo' }).sort({ seq: 1 }).lean();

test('plays two full innings and loops, with seq strictly +1 each time', async () => {
  for (let i = 0; i < 260; i++) await t.simulator.bowl(); // more than one 5-over match
  const balls = await allBalls();
  balls.forEach((x, i) => assert.equal(x.seq, i + 1));

  assert.ok(balls.some((x) => x.loop === 2), 'match should have looped');
  const loop1 = balls.filter((x) => x.loop === 1);
  for (const innings of [1, 2]) {
    const inn = loop1.filter((x) => x.innings === innings);
    assert.equal(inn.filter((x) => x.inningsEnd).length, 1);
    assert.ok(inn.at(-1).inningsEnd);
    assert.ok(computeInnings(inn).legalBalls <= 30);
  }
});

test('stored totals match the scorecard maths, ball by ball', async () => {
  const balls = await allBalls();
  const inn = balls.filter((x) => x.loop === 1 && x.innings === 1);
  inn.forEach((x, i) => {
    const so_far = computeInnings(inn.slice(0, i + 1));
    assert.equal(x.totalRuns, so_far.runs);
    assert.equal(x.totalWickets, so_far.wickets);
    assert.equal(x.totalLegalBalls, so_far.legalBalls);
  });
});

test('no over holds more than 6 legal balls and ball slots stay 1-6', async () => {
  const balls = await allBalls();
  const key = (x) => `${x.loop}-${x.innings}-${x.over}`;
  const legalPerOver = {};
  for (const x of balls) {
    assert.ok(x.ball >= 1 && x.ball <= 6);
    if (x.legal) legalPerOver[key(x)] = (legalPerOver[key(x)] || 0) + 1;
  }
  assert.ok(Object.values(legalPerOver).every((n) => n <= 6));
});

test('second innings stops once the target is passed', async () => {
  const balls = await allBalls();
  for (const loop of [1, 2]) {
    const first = balls.filter((x) => x.loop === loop && x.innings === 1).at(-1);
    const second = balls.filter((x) => x.loop === loop && x.innings === 2);
    if (!second.length || !second.at(-1).inningsEnd) continue;
    const chasedDown = second.at(-1).totalRuns > first.totalRuns;
    if (chasedDown) assert.ok(second.slice(0, -1).every((x) => x.totalRuns <= first.totalRuns));
  }
});

test('a restarted simulator carries on from the database with the next seq', async () => {
  const before = await allBalls();
  const sim2 = createSimulator({ rng: mulberry32(99), oversPerInnings: 5 });
  await sim2.init();
  const next = await sim2.bowl();
  assert.equal(next.seq, before.at(-1).seq + 1);
  // mid-innings restart must keep the innings totals consistent
  await sim2.bowl(); await sim2.bowl();
  const sim3 = createSimulator({ rng: mulberry32(5), oversPerInnings: 5 });
  await sim3.init();
  const b3 = await sim3.bowl();
  const after = await allBalls();
  const inn = after.filter((x) => x.loop === b3.loop && x.innings === b3.innings);
  assert.equal(inn.at(-1).totalRuns, computeInnings(inn).runs);
  assert.equal(after.at(-1).seq, b3.seq);
});

test('concurrent bowl() calls never reuse a seq', async () => {
  await t.simulator.init(); // other simulators wrote to this DB in the test above
  const start = (await allBalls()).at(-1).seq;
  const out = await Promise.all([t.simulator.bowl(), t.simulator.bowl(), t.simulator.bowl()]);
  assert.deepEqual(out.map((x) => x.seq), [start + 1, start + 2, start + 3]);
});
