// Contract tests: run against any running server.
//   BASE_URL=https://your-app.example npm run test:contract
// Read-only by default: it never creates accounts, predictions, chat messages or balls, so it is safe on the live site.
// The tests that write run only with CONTRACT_WRITES=true. Use that only against a server with a throwaway database
// (not one started with the production MONGODB_URI). Add ADMIN_EMAIL and ADMIN_PASSWORD to also test simulate.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const BASE = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const WS_BASE = BASE.replace(/^http/, 'ws');
const run = Date.now().toString(36);

const call = async (method, path, body, token) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
};
const signup = async (tag) => (await call('POST', '/api/auth/signup', { email: `${tag}-${run}@example.com`, password: 'secret123', name: `Tester ${tag}` })).body;

const WRITES = process.env.CONTRACT_WRITES === 'true';
const writes = { skip: WRITES ? false : 'writes data; set CONTRACT_WRITES=true against a throwaway database' };

let fan;
before(async () => { if (WRITES) fan = await signup('fan'); });

test('GET /api/health', async () => {
  const r = await call('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: 'ok' });
});

test('signup and login return { token, user }; wrong password is 401', writes, async () => {
  assert.ok(fan.token && fan.user.email);
  assert.equal(fan.user.role, 'fan');
  const login = await call('POST', '/api/auth/login', { email: fan.user.email, password: 'secret123' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token && login.body.user);
  assert.equal((await call('POST', '/api/auth/login', { email: fan.user.email, password: 'wrong' })).status, 401);
  assert.equal((await call('POST', '/api/auth/signup', { email: fan.user.email, password: 'secret123', name: 'dup' })).status, 409);
});

test('a fan cannot make themselves admin at signup', writes, async () => {
  const r = await call('POST', '/api/auth/signup', { email: `sneaky-${run}@example.com`, password: 'secret123', name: 'S', role: 'admin' });
  assert.equal(r.body.user.role, 'fan');
});

test('GET /api/matches lists the demo match', async () => {
  const r = await call('GET', '/api/matches');
  assert.equal(r.status, 200);
  assert.ok(r.body.matches.some((m) => m.id === 'demo'));
});

test('GET /balls?since returns every ball after seq, ascending', async () => {
  const snap = (await call('GET', '/api/matches/demo/scorecard')).body;
  const since = Math.max(0, snap.lastSeq - 5);
  const { balls } = (await call('GET', `/api/matches/demo/balls?since=${since}`)).body;
  assert.ok(balls.length >= snap.lastSeq - since); // everything after since, however long the server has been up
  assert.ok(balls.every((b) => b.seq > since));
  balls.forEach((b, i) => i && assert.equal(b.seq, balls[i - 1].seq + 1));
  assert.equal(typeof balls[0].runs, 'number');
});

test('the demo match keeps moving: a new ball at least every 3 seconds', async () => {
  const a = (await call('GET', '/api/matches/demo/scorecard')).body.lastSeq;
  await new Promise((r) => setTimeout(r, 3500));
  const b = (await call('GET', '/api/matches/demo/scorecard')).body.lastSeq;
  assert.ok(b >= a + 1, `seq went from ${a} to ${b}`);
});

function collect(query, { count, ms = 15000 }) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_BASE}/ws?${query}`);
    const balls = [];
    const timer = setTimeout(() => { ws.close(); reject(new Error(`only got ${balls.length}/${count} balls`)); }, ms);
    ws.on('message', (d) => {
      const m = JSON.parse(d);
      if (m.type === 'ball') balls.push(m);
      if (balls.length >= count) { clearTimeout(timer); ws.close(); resolve(balls); }
    });
    ws.on('error', reject);
  });
}

test('WebSocket: reconnect with since replays missed balls in order, then goes live', async () => {
  const snap = (await call('GET', '/api/matches/demo/scorecard')).body;
  const since = Math.max(0, snap.lastSeq - 4);
  const balls = await collect(`matchId=demo&since=${since}`, { count: 6 });
  assert.equal(balls[0].type, 'ball');
  assert.equal(balls[0].seq, since + 1);
  balls.forEach((b, i) => i && assert.equal(b.seq, balls[i - 1].seq + 1)); // no gap, no duplicate
  assert.ok(Number.isInteger(balls[0].seq));
});

test('predictions: login is required (read-only check)', async () => {
  assert.equal((await call('POST', '/api/matches/demo/predictions', { innings: 1, over: 1, bucket: '0-5' })).status, 401);
});

test('predictions: validates, accepts one per over, locks started overs', writes, async () => {
  assert.equal((await call('POST', '/api/matches/demo/predictions', { innings: 1, over: 1, bucket: '0-5' })).status, 401);
  assert.equal((await call('POST', '/api/matches/demo/predictions', { innings: 1, over: 1, bucket: '99' }, fan.token)).status, 400);

  const mine = (await call('GET', '/api/matches/demo/predictions/mine', null, fan.token)).body;
  if (mine.next) {
    const ok = await call('POST', '/api/matches/demo/predictions', { innings: mine.next.innings, over: mine.next.over, bucket: '6-10' }, fan.token);
    // 409 only if the over started between the two calls
    assert.ok([201, 409].includes(ok.status), `got ${ok.status}`);
    if (ok.status === 201) {
      const again = await call('POST', '/api/matches/demo/predictions', { innings: mine.next.innings, over: mine.next.over, bucket: '0-5' }, fan.token);
      assert.equal(again.status, 409);
    }
  }
  // the over being bowled right now has started, so it is locked
  const snap = (await call('GET', '/api/matches/demo/scorecard')).body;
  const last = snap.balls[snap.balls.length - 1];
  const late = await call('POST', '/api/matches/demo/predictions', { innings: last.innings, over: last.over, bucket: '0-5' }, fan.token);
  assert.ok(late.status >= 400 && late.status < 500, `locked over should be refused, got ${late.status}`);
});

test('GET /leaderboard returns a list', async () => {
  const r = await call('GET', '/api/matches/demo/leaderboard');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.body.leaderboard));
});

test('chat: login is required (read-only check)', async () => {
  assert.equal((await call('POST', '/api/matches/demo/chat', { text: 'hi' })).status, 401);
});

test('chat: posts a message; abuse is 422; the 6th message in 10 s is 429', writes, async () => {
  const user = await signup('chat');
  const ok = await call('POST', '/api/matches/demo/chat', { text: 'Brilliant over!' }, user.token);
  assert.equal(ok.status, 201);
  assert.equal((await call('POST', '/api/matches/demo/chat', { text: 'you are a stupid idiot' }, user.token)).status, 422);
  assert.equal((await call('POST', '/api/matches/demo/chat', { text: 'hi' })).status, 401);
  const codes = [];
  for (let i = 0; i < 4; i++) codes.push((await call('POST', '/api/matches/demo/chat', { text: `message ${i}` }, user.token)).status);
  assert.ok(codes.includes(429), `expected a 429 among ${codes}`);
});

test('ask: answers from stored data and refuses what it cannot know', async () => {
  const good = await call('POST', '/api/matches/demo/ask', { question: 'Who is the top scorer?' });
  assert.equal(good.status, 200);
  assert.equal(typeof good.body.answer, 'string');
  assert.match(good.body.answer, /\d/);
  const refused = await call('POST', '/api/matches/demo/ask', { question: 'Who will win the World Cup in 2030?' });
  assert.equal(refused.status, 200);
  assert.ok(!/\d/.test(refused.body.answer), 'a refusal must not contain made-up numbers: ' + refused.body.answer);
});

test('forgot password: an unknown email gets the same generic answer, and a made-up reset token is refused', async () => {
  const r = await call('POST', '/api/auth/forgot-password', { email: `nobody-${run}@example.com` }); // no account, so nothing is written or sent
  assert.equal(r.status, 202);
  assert.match(r.body.message, /If an account exists/);
  assert.equal((await call('POST', '/api/auth/forgot-password', { email: 'not-an-email' })).status, 400);
  const bad = await call('POST', '/api/auth/reset-password', { token: 'x'.repeat(43), password: 'long-enough-1' });
  assert.equal(bad.status, 400);
});

test('simulate is admin only', async () => {
  assert.equal((await call('POST', '/api/matches/demo/simulate')).status, 401);
  if (fan) assert.equal((await call('POST', '/api/matches/demo/simulate', null, fan.token)).status, 403);
});

test('simulate works for the admin (set ADMIN_EMAIL, ADMIN_PASSWORD and CONTRACT_WRITES=true to run)', { skip: !process.env.ADMIN_EMAIL || !WRITES }, async () => {
  const login = await call('POST', '/api/auth/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  assert.equal(login.body.user.role, 'admin');
  const r = await call('POST', '/api/matches/demo/simulate', null, login.body.token);
  assert.equal(r.status, 201);
  assert.ok(Number.isInteger(r.body.ball.seq));
});
