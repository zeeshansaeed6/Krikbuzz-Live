import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { createPush } from '../src/services/push.js';
import { PushSubscription } from '../src/models/PushSubscription.js';

const sent = [];
let failWith = null;
const sender = {
  setVapidDetails() {},
  async sendNotification(sub, payload) {
    if (failWith && sub.endpoint.includes(failWith.match)) throw Object.assign(new Error('gone'), { statusCode: failWith.code });
    sent.push({ endpoint: sub.endpoint, payload: JSON.parse(payload) });
  },
};
const push = createPush({ publicKey: 'PUB', privateKey: 'PRIV', subject: 'mailto:x@example.com', sender });
const sub = (name) => ({ endpoint: `https://push.example.com/${name}`, keys: { p256dh: 'p', auth: 'a' } });

let t;
before(async () => (t = await startTestServer({ push })));
after(() => t.stop());

test('push is off without keys', async () => {
  assert.equal(createPush({}).enabled, false);
  assert.equal(await createPush({}).notifyWicket({}), 0);
});

test('subscribe validates the subscription and stores it once', async () => {
  assert.equal((await t.call('GET', '/api/push/key')).body.key, 'PUB');
  assert.equal((await t.call('POST', '/api/push/subscribe', { subscription: { endpoint: 'http://insecure', keys: {} } })).status, 400);
  assert.equal((await t.call('POST', '/api/push/subscribe', { subscription: sub('a') })).status, 201);
  assert.equal((await t.call('POST', '/api/push/subscribe', { subscription: sub('a') })).status, 201);
  assert.equal((await t.call('POST', '/api/push/subscribe', { subscription: sub('b') })).status, 201);
  assert.equal(await PushSubscription.countDocuments(), 2);
});

test('a wicket sends one notification to every subscriber, and only wickets do', async () => {
  sent.length = 0;
  let wicket;
  for (let i = 0; i < 300 && !wicket; i++) {
    const b = await t.simulator.bowl();
    await t.idle();
    if (b.wicket) wicket = b;
  }
  assert.ok(wicket, 'the seeded match should contain a wicket');
  assert.equal(sent.length, 2 * 1); // 2 subscribers, 1 wicket so far
  assert.match(sent[0].payload.title, new RegExp(`WICKET! ${wicket.totalRuns}/${wicket.totalWickets}`));
  assert.ok(sent[0].payload.body.includes(wicket.batter));
});

test('subscriptions the push service reports gone are removed', async () => {
  failWith = { match: '/a', code: 410 };
  assert.equal(await push.notifyWicket({ totalRuns: 1, totalWickets: 1, batter: 'X', dismissal: 'bowled', bowler: 'Y', label: '0.1' }), 1);
  assert.equal(await PushSubscription.countDocuments(), 1);
  failWith = null;
});

test('unsubscribe removes it', async () => {
  await t.call('POST', '/api/push/unsubscribe', { endpoint: sub('b').endpoint });
  assert.equal(await PushSubscription.countDocuments(), 0);
});
