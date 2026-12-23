import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { wireBallEvents } from '../src/services/wiring.js';
import { Ball } from '../src/models/Ball.js';

let t;
before(async () => { t = await startTestServer(); });
after(() => t.stop());

test('a live ball carries its save time, event-loop delay and send time, and the log line says the same', async () => {
  const sent = [];
  const lines = [];
  wireBallEvents({ simulator: t.simulator, hub: { broadcast: (_id, msg) => sent.push(msg), clientCount: () => 3 }, timingLog: (l) => lines.push(l) });
  const before = Date.now();
  const ball = await t.simulator.bowl();
  const msg = sent.find((m) => m.type === 'ball');
  assert.equal(msg.seq, ball.seq);
  assert.ok(msg.timing.saveMs >= 0 && msg.timing.saveMs < 5000);
  assert.ok(msg.timing.loopMaxMs >= 0 && msg.timing.loopP99Ms >= 0);
  assert.ok(msg.timing.sentAt >= before && msg.timing.sentAt <= Date.now());
  assert.equal(lines.length, 1);
  assert.match(lines[0], new RegExp(`^ball seq=${ball.seq} save=[\\d.]+ms broadcast=[\\d.]+ms loopMax=[\\d.]+ms loopP99=[\\d.]+ms sinceCreated=\\d+ms fans=3$`));
});

test('timing is never stored and never appears in the REST history', async () => {
  const stored = await Ball.findOne({ matchId: 'demo' }).lean();
  assert.equal('timing' in stored, false);
  const rest = (await t.call('GET', '/api/matches/demo/scorecard')).body.balls[0];
  assert.equal('timing' in rest, false);
});

test('a socket sees the timing on a live ball only', async () => {
  const c = t.openSocket('matchId=demo');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  await t.simulator.bowl();
  await c.waitFor(() => c.balls().length === 1);
  assert.equal(typeof c.balls()[0].timing.sentAt, 'number');
  const replay = t.openSocket('matchId=demo&since=0');
  await replay.waitFor((m) => m.some((x) => x.type === 'synced'));
  assert.ok(replay.balls().length >= 2);
  assert.ok(replay.balls().every((b) => b.timing === undefined), 'replayed balls carry no timing');
  c.ws.close(); replay.ws.close();
});
