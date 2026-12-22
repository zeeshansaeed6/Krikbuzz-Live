import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeInnings, oversText, runRate, bucketFor, predictionPoints, overRuns, matchResult } from '../src/services/score.js';

let seq = 0;
const b = (o = {}) => ({
  seq: ++seq, over: 1, legal: true, batRuns: 0, extraRuns: 0, extraType: null, runs: 0, wicket: false,
  dismissal: null, batter: 'A', bowler: 'X', ...o,
});
const ball = (o) => b({ runs: (o.batRuns || 0) + (o.extraRuns || 0), ...o });

test('overs count legal balls only: wides and no-balls do not advance the over', () => {
  const inn = computeInnings([
    ball({ batRuns: 1 }),
    ball({ legal: false, extraType: 'wide', extraRuns: 1 }),
    ball({ legal: false, extraType: 'noball', extraRuns: 1, batRuns: 4 }),
    ball({ batRuns: 0 }),
  ]);
  assert.equal(inn.legalBalls, 2);
  assert.equal(inn.overs, '0.2');
  assert.equal(inn.runs, 7);
});

test('six legal balls make one over', () => {
  const inn = computeInnings(Array.from({ length: 6 }, () => ball({ batRuns: 1 })));
  assert.equal(inn.overs, '1.0');
  assert.equal(oversText(13), '2.1');
});

test('run rate is runs per over and 0 before the first legal ball', () => {
  assert.equal(runRate(0, 0), 0);
  assert.equal(runRate(10, 6), 10);
  assert.equal(runRate(7, 4), 10.5);
  assert.equal(runRate(20, 7), 17.14);
});

test('wickets, batter and bowler figures', () => {
  const inn = computeInnings([
    ball({ batRuns: 4 }),
    ball({ batRuns: 6 }),
    ball({ extraType: 'wide', legal: false, extraRuns: 1 }),
    ball({ extraType: 'bye', extraRuns: 2 }),
    ball({ wicket: true, dismissal: 'bowled' }),
  ]);
  assert.equal(inn.wickets, 1);
  assert.equal(inn.extras, 3);
  const a = inn.batters[0];
  assert.deepEqual([a.runs, a.balls, a.fours, a.sixes, a.out], [10, 4, 1, 1, true]); // wide is not a ball faced
  const x = inn.bowlers[0];
  assert.equal(x.runs, 11); // byes are not charged to the bowler
  assert.equal(x.wickets, 1);
  assert.equal(x.overs, '0.4');
});

test('run out is not credited to the bowler', () => {
  const inn = computeInnings([ball({ wicket: true, dismissal: 'run out' })]);
  assert.equal(inn.bowlers[0].wickets, 0);
  assert.equal(inn.wickets, 1);
});

test('buckets and prediction points', () => {
  assert.deepEqual([0, 5, 6, 10, 11, 20].map(bucketFor), ['0-5', '0-5', '6-10', '6-10', '11+', '11+']);
  assert.equal(predictionPoints('6-10', 8), 10);
  assert.equal(predictionPoints('0-5', 8), 3);
  assert.equal(predictionPoints('11+', 8), 3);
  assert.equal(predictionPoints('0-5', 12), 0);
  assert.equal(predictionPoints('11+', 2), 0);
});

test('overRuns sums everything bowled in that over', () => {
  assert.equal(overRuns([ball({ over: 2, batRuns: 4 }), ball({ over: 2, extraType: 'wide', legal: false, extraRuns: 1 }), ball({ over: 3, batRuns: 6 })], 2), 5);
});

test('match result', () => {
  const teams = [{ name: 'A' }, { name: 'B' }];
  assert.equal(matchResult({ runs: 50 }, { runs: 51, wickets: 3 }, teams), 'B won by 7 wickets');
  assert.equal(matchResult({ runs: 50 }, { runs: 40, wickets: 10 }, teams), 'A won by 10 runs');
  assert.equal(matchResult({ runs: 50 }, { runs: 50, wickets: 10 }, teams), 'Match tied');
});

import { deriveMatch, currentOverBalls } from '../src/services/score.js';

test('deriveMatch works out target, chase and result from balls', () => {
  const teams = [{ name: 'A' }, { name: 'B' }];
  const mk = (innings, n, runs, end) => Array.from({ length: n }, (_, i) =>
    ball({ innings, over: Math.floor(i / 6) + 1, batRuns: runs, inningsEnd: end && i === n - 1 }));
  const first = mk(1, 30, 1, true); // 30 runs
  const mid = deriveMatch([...first, ...mk(2, 6, 1, false)], teams, 5);
  assert.equal(mid.target, 31);
  assert.equal(mid.chase.need, 25);
  assert.equal(mid.chase.ballsLeft, 24);
  assert.equal(mid.result, null);
  const done = deriveMatch([...first, ...mk(2, 30, 2, true)], teams, 5);
  assert.equal(done.result, 'B won by 10 wickets');
  assert.equal(currentOverBalls(first).length, 6);
});

import { partnership } from '../src/services/score.js';

test('partnership counts runs and legal balls since the last wicket', () => {
  const balls = [b({ runs: 4 }), b({ runs: 0, wicket: true }), b({ runs: 1 }), b({ runs: 1, legal: false }), b({ runs: 2 })];
  assert.deepEqual(partnership(balls), { runs: 4, balls: 2 });
  assert.deepEqual(partnership([]), { runs: 0, balls: 0 });
});
