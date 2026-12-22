import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { seedAdmin } from '../src/seedAdmin.js';

let t, fanToken, adminToken;
before(async () => {
  t = await startTestServer();
  await seedAdmin({ adminEmail: 'boss@example.com', adminPassword: 'adminpass1' });
  fanToken = (await t.call('POST', '/api/auth/signup', { email: 'f@x.com', password: 'secret1', name: 'Fan' })).body.token;
  adminToken = (await t.call('POST', '/api/auth/login', { email: 'boss@example.com', password: 'adminpass1' })).body.token;
});
after(() => t.stop());

test('GET /api/matches lists the demo match', async () => {
  const r = await t.call('GET', '/api/matches');
  assert.equal(r.body.matches[0].id, 'demo');
});

test('unknown match is 404', async () => {
  assert.equal((await t.call('GET', '/api/matches/nope/balls')).status, 404);
});

test('simulate is admin only', async () => {
  assert.equal((await t.call('POST', '/api/matches/demo/simulate')).status, 401);
  assert.equal((await t.call('POST', '/api/matches/demo/simulate', null, fanToken)).status, 403);
  const ok = await t.call('POST', '/api/matches/demo/simulate', null, adminToken);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.ball.seq, 1);
});

test('balls?since returns every ball after seq, in order', async () => {
  for (let i = 0; i < 9; i++) await t.simulator.bowl(); // seq 2..10
  const all = (await t.call('GET', '/api/matches/demo/balls?since=0')).body.balls;
  assert.deepEqual(all.map((b) => b.seq), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const tail = (await t.call('GET', '/api/matches/demo/balls?since=7')).body.balls;
  assert.deepEqual(tail.map((b) => b.seq), [8, 9, 10]);
  assert.deepEqual((await t.call('GET', '/api/matches/demo/balls?since=10')).body.balls, []);
  assert.equal((await t.call('GET', '/api/matches/demo/balls?since=abc')).status, 400);
});

test('scorecard snapshot matches the balls', async () => {
  const { body } = await t.call('GET', '/api/matches/demo/scorecard');
  const balls = (await t.call('GET', '/api/matches/demo/balls?since=0')).body.balls;
  const inn = body.innings[0];
  assert.equal(body.lastSeq, 10);
  assert.equal(inn.runs, balls.reduce((s, x) => s + x.runs, 0));
  assert.equal(inn.legalBalls, balls.filter((x) => x.legal).length);
  assert.deepEqual(body.balls.map((x) => x.seq), balls.map((x) => x.seq)); // current match run, oldest first
});
