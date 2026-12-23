import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { startTestServer } from './helpers.js';
import { User } from '../src/models/User.js';
import { authRouter, FORGOT_RESPONSE } from '../src/routes/auth.js';
import { createMailer } from '../src/services/mailer.js';
import { config } from '../src/config.js';

// No real email is ever sent: the mailer is a fake that records what it was given.
const APP_URL = 'https://app.example.test';
const sent = [];
const mailer = { enabled: true, send: async (m) => { sent.push(m); return 'sent'; } };

let t;
before(async () => {
  t = await startTestServer({ mailer, appUrl: APP_URL, resetLimits: { perClient: { max: 1000, windowMs: 60_000 }, perEmail: { max: 1000, windowMs: 60_000 } } });
});
after(() => t.stop());

const until = async (fn, ms = 3000) => { const s = Date.now(); while (!(await fn())) { if (Date.now() - s > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 20)); } };
const signup = async (email) => (await t.call('POST', '/api/auth/signup', { email, password: 'first-pass-1', name: 'Fan' })).body;
const tokenFrom = (mail) => mail.text.match(/#token=([\w-]+)/)[1];
const requestReset = async (email) => {
  const before = sent.length;
  const r = await t.call('POST', '/api/auth/forgot-password', { email });
  await until(() => sent.length > before);
  return { response: r, mail: sent.at(-1) };
};
const me = (token) => t.call('GET', '/api/auth/me', null, token);

test('the answer is identical for an existing and an unknown email, and only the real account gets an email', async () => {
  await signup('known@example.test');
  const before = sent.length;
  const known = await t.call('POST', '/api/auth/forgot-password', { email: 'known@example.test' });
  const unknown = await t.call('POST', '/api/auth/forgot-password', { email: 'nobody@example.test' });
  assert.deepEqual([known.status, known.body], [202, FORGOT_RESPONSE]);
  assert.deepEqual([unknown.status, unknown.body], [202, FORGOT_RESPONSE]);
  await until(() => sent.length === before + 1);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(sent.length, before + 1);
  assert.equal(sent.at(-1).to, 'known@example.test');
});

test('the answer does not wait for the email: a stuck mail service cannot reveal that the account exists', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter({ mailer: { enabled: true, send: () => new Promise(() => {}) }, appUrl: APP_URL }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const started = Date.now();
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/forgot-password`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'known@example.test' }) });
  assert.equal(res.status, 202);
  assert.ok(Date.now() - started < 500);
  server.close();
});

test('only the hash of the token is stored, and the link uses APP_URL, not the Host header', async () => {
  await signup('hash@example.test');
  const before = sent.length;
  // A forged Host header must not end up in the link.
  await new Promise((resolve, reject) => {
    const req = http.request(`${t.base}/api/auth/forgot-password`, { method: 'POST', headers: { host: 'evil.example', 'content-type': 'application/json' } }, (res) => { res.resume(); res.on('end', resolve); });
    req.on('error', reject);
    req.end(JSON.stringify({ email: 'hash@example.test' }));
  });
  await until(() => sent.length > before);
  const mail = sent.at(-1);
  assert.ok(mail.text.includes(`${APP_URL}/reset-password#token=`));
  assert.ok(!mail.text.includes('evil.example'));
  const token = tokenFrom(mail);
  const user = await User.findOne({ email: 'hash@example.test' }).lean();
  assert.equal(user.resetTokenHash, crypto.createHash('sha256').update(token).digest('hex'));
  assert.ok(!JSON.stringify(user).includes(token));
  assert.ok(user.resetExpiresAt - Date.now() <= 15 * 60_000);
});

test('a reset sets the new password, works once, and logs out only that account', async () => {
  const victim = await signup('reset@example.test');
  const bystander = await signup('other@example.test');
  const secondDevice = (await t.call('POST', '/api/auth/login', { email: 'reset@example.test', password: 'first-pass-1' })).body.token;
  // A login token from before token versions existed still works for accounts that never reset.
  const legacy = jwt.sign({ sub: bystander.user.id, role: 'fan', name: 'Fan' }, config.jwtSecret, { expiresIn: '1h' });
  assert.equal((await me(legacy)).status, 200);

  const { mail } = await requestReset('reset@example.test');
  const token = tokenFrom(mail);
  assert.equal((await t.call('POST', '/api/auth/reset-password', { token, password: 'short' })).status, 400); // signup's rules
  const ok = await t.call('POST', '/api/auth/reset-password', { token, password: 'second-pass-2' });
  assert.deepEqual([ok.status, ok.body], [200, { ok: true }]);

  assert.equal((await t.call('POST', '/api/auth/login', { email: 'reset@example.test', password: 'first-pass-1' })).status, 401);
  const fresh = await t.call('POST', '/api/auth/login', { email: 'reset@example.test', password: 'second-pass-2' });
  assert.equal(fresh.status, 200);
  assert.deepEqual(Object.keys(fresh.body).sort(), ['token', 'user']); // login's response is unchanged
  assert.equal((await me(fresh.body.token)).status, 200);
  for (const old of [victim.token, secondDevice]) assert.equal((await me(old)).status, 401); // every older token of that account
  assert.equal((await me(bystander.token)).status, 200); // other accounts stay logged in
  assert.equal((await me(legacy)).status, 200);

  const again = await t.call('POST', '/api/auth/reset-password', { token, password: 'third-pass-3' }); // used once already
  assert.equal(again.status, 400);
});

test('a wrong or expired token is refused', async () => {
  await signup('expire@example.test');
  const { mail } = await requestReset('expire@example.test');
  const token = tokenFrom(mail);
  assert.equal((await t.call('POST', '/api/auth/reset-password', { token: token.slice(0, -2) + 'xx', password: 'second-pass-2' })).status, 400);
  assert.equal((await t.call('POST', '/api/auth/reset-password', { token: 'x'.repeat(43), password: 'second-pass-2' })).status, 400);
  await User.updateOne({ email: 'expire@example.test' }, { $set: { resetExpiresAt: new Date(Date.now() - 1000) } }); // 15 minutes later
  assert.equal((await t.call('POST', '/api/auth/reset-password', { token, password: 'second-pass-2' })).status, 400);
  assert.equal((await t.call('POST', '/api/auth/login', { email: 'expire@example.test', password: 'first-pass-1' })).status, 200);
});

test('a newer request replaces the older link, and the admin never gets a reset email', async () => {
  await signup('twice@example.test');
  const first = tokenFrom((await requestReset('twice@example.test')).mail);
  const second = tokenFrom((await requestReset('twice@example.test')).mail);
  assert.equal((await t.call('POST', '/api/auth/reset-password', { token: first, password: 'second-pass-2' })).status, 400);
  assert.equal((await t.call('POST', '/api/auth/reset-password', { token: second, password: 'second-pass-2' })).status, 200);

  await User.create({ email: 'boss@example.test', name: 'Admin', role: 'admin', passwordHash: 'x' });
  const before = sent.length;
  const r = await t.call('POST', '/api/auth/forgot-password', { email: 'boss@example.test' });
  assert.deepEqual(r.body, FORGOT_RESPONSE);
  await new Promise((res) => setTimeout(res, 150));
  assert.equal(sent.length, before);
});

test('rate limits: per client, and per email across clients', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter({ mailer, appUrl: APP_URL, resetLimits: { perClient: { max: 2, windowMs: 60_000 }, perEmail: { max: 3, windowMs: 60_000 } } }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const ask = (email, ip) => fetch(`http://127.0.0.1:${server.address().port}/api/auth/forgot-password`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify({ email }) });
  // One client, different emails: the third is refused.
  assert.deepEqual([(await ask('a@example.test', '203.0.113.1')).status, (await ask('b@example.test', '203.0.113.1')).status, (await ask('c@example.test', '203.0.113.1')).status], [202, 202, 429]);
  // One email, different clients: the fourth is refused.
  const codes = [];
  for (const ip of ['203.0.113.10', '203.0.113.11', '203.0.113.12', '203.0.113.13']) codes.push((await ask('target@example.test', ip)).status);
  assert.deepEqual(codes, [202, 202, 202, 429]);
  const limited = await ask('target@example.test', '203.0.113.14');
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  server.close();
});

test('the mailer keeps a daily cap below the free quota and sends through Resend only while under it', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200 }; };
  const day = new Date('2031-01-02T10:00:00Z'); // a day of its own in the shared counter
  const m = createMailer({ apiKey: 're_test_key', from: 'Krikbuzz <no-reply@mail.example.test>', dailyCap: 2, fetchImpl, now: () => day });
  const results = [];
  for (let i = 0; i < 3; i++) results.push(await m.send({ to: `fan${i}@example.test`, subject: 's', text: 't', html: 'h' }));
  assert.deepEqual(results, ['sent', 'sent', 'capped']);
  assert.equal(calls.length, 2); // the capped email never reached Resend
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].init.headers.authorization, 'Bearer re_test_key');
  assert.deepEqual(JSON.parse(calls[0].init.body).to, ['fan0@example.test']);
  assert.equal(await createMailer({}).send({ to: 'x@example.test' }), 'off');
});

test('reset tokens and links never appear in the server logs', async () => {
  const seen = [];
  const original = { log: console.log, warn: console.warn, error: console.error, info: console.info };
  for (const k of Object.keys(original)) console[k] = (...a) => { seen.push(a.map(String).join(' ')); };
  try {
    await signup('logs@example.test');
    const { mail } = await requestReset('logs@example.test');
    const token = tokenFrom(mail);
    await t.call('POST', '/api/auth/reset-password', { token: token + 'x', password: 'second-pass-2' });
    await t.call('POST', '/api/auth/reset-password', { token, password: 'second-pass-2' });
    const failing = express();
    failing.use(express.json());
    failing.use('/api/auth', authRouter({ mailer: { enabled: true, send: async () => { throw new Error('Resend HTTP 422'); } }, appUrl: APP_URL }));
    const s = http.createServer(failing);
    await new Promise((r) => s.listen(0, r));
    await fetch(`http://127.0.0.1:${s.address().port}/api/auth/forgot-password`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'logs@example.test' }) });
    await new Promise((r) => setTimeout(r, 200));
    s.close();
    const all = seen.join('\n');
    assert.ok(!all.includes(token), 'a reset token was logged');
    assert.ok(!all.includes('#token='), 'a reset link was logged');
    assert.ok(all.includes('password reset email failed: Resend HTTP 422')); // the failure itself is logged, without the link
  } finally {
    Object.assign(console, original);
  }
});
