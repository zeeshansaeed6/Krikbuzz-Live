import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { startTestServer } from './helpers.js';
import { authRouter } from '../src/routes/auth.js';
import { originGuard } from '../src/middleware/security.js';
import { totp, verifyTotp } from '../src/services/totp.js';
import { seedAdmin } from '../src/seedAdmin.js';

let t;
before(async () => { t = await startTestServer(); });
after(() => t.stop());

const raw = (path, { method = 'GET', headers = {}, body } = {}) =>
  fetch(t.base + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });

test('login sets an HttpOnly, SameSite=Strict cookie and the cookie alone authenticates', async () => {
  await t.call('POST', '/api/auth/signup', { email: 'c@x.com', password: 'secret123', name: 'Cookie' });
  const res = await raw('/api/auth/login', { method: 'POST', body: { email: 'c@x.com', password: 'secret123' } });
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /kb_session=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  const me = await raw('/api/auth/me', { headers: { cookie: cookie.split(';')[0] } });
  assert.equal((await me.json()).user.email, 'c@x.com');
  const out = await raw('/api/auth/logout', { method: 'POST', headers: { cookie: cookie.split(';')[0] } });
  assert.match(out.headers.get('set-cookie'), /Max-Age=0/);
});

test('CSRF: a cookie request from another site is refused, same-site and bearer requests pass', async () => {
  const login = await raw('/api/auth/login', { method: 'POST', body: { email: 'c@x.com', password: 'secret123' } });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const post = (headers) => raw('/api/matches/demo/chat', { method: 'POST', headers, body: { text: 'hello' } });
  assert.equal((await post({ cookie, origin: 'https://evil.example' })).status, 403);
  assert.equal((await post({ cookie, 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await post({ cookie, origin: t.base })).status, 201);
});

test('security headers are set and the server does not announce Express', async () => {
  const res = await raw('/api/health');
  assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(res.headers.get('content-security-policy'), /object-src 'none'/);
  // The service worker caches the fonts, and its fetches are governed by connect-src.
  assert.match(res.headers.get('content-security-policy'), /connect-src[^;]*fonts\.googleapis\.com[^;]*fonts\.gstatic\.com/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('a token signed with another algorithm is rejected', async () => {
  const jwt = (await import('jsonwebtoken')).default;
  const { config } = await import('../src/config.js');
  const weak = jwt.sign({ sub: 'x', role: 'admin', name: 'x' }, config.jwtSecret, { algorithm: 'HS512' });
  assert.equal((await t.call('GET', '/api/auth/me', null, weak)).status, 401);
  assert.equal((await t.call('GET', '/api/auth/me', null, jwt.sign({ sub: 'x', role: 'admin' }, '', { algorithm: 'none' }))).status, 401);
});

test('login and signup are rate limited per address and per account', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter({ rateLimit: { max: 3, windowMs: 60_000 } }));
  const s = http.createServer(app);
  await new Promise((r) => s.listen(0, r));
  const url = `http://127.0.0.1:${s.address().port}/api/auth/login`;
  const go = () => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'nobody@x.com', password: 'wrongwrong' }) });
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await go()).status);
  assert.deepEqual(codes, [401, 401, 401, 429, 429]);
  assert.ok((await go()).headers.get('retry-after'));
  s.close();
});

test('short passwords are refused', async () => {
  assert.equal((await t.call('POST', '/api/auth/signup', { email: 'short@x.com', password: '1234567', name: 'S' })).status, 400);
});

test('admin MFA: when a TOTP secret is set the admin needs a valid code', async () => {
  await seedAdmin({ adminEmail: 'boss2@example.com', adminPassword: 'adminpass12' });
  const secret = 'JBSWY3DPEHPK3PXP';
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter({ adminTotpSecret: secret, rateLimit: { max: 100, windowMs: 60_000 } }));
  const s = http.createServer(app);
  await new Promise((r) => s.listen(0, r));
  const login = (code) => fetch(`http://127.0.0.1:${s.address().port}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'boss2@example.com', password: 'adminpass12', code }) });
  const none = await login();
  assert.equal(none.status, 401);
  assert.equal((await none.json()).mfa, true);
  assert.equal((await login('000000')).status, 401);
  assert.equal((await login(totp(secret))).status, 200);
  s.close();
});

test('totp matches the RFC 6238 test vector and tolerates one step of drift', () => {
  // RFC 6238 appendix B, SHA-1, secret "12345678901234567890" (base32 GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ), T=59s -> 94287082 (last 6: 287082)
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(totp(secret, 59_000), '287082');
  assert.ok(verifyTotp(secret, '287082', 59_000 + 30_000));
  assert.ok(!verifyTotp(secret, '287082', 59_000 + 90_000));
  assert.ok(!verifyTotp(secret, 'abcdef', 59_000));
});

test('originGuard lets safe methods and bearer requests through', () => {
  let passed = 0;
  const next = () => { passed += 1; };
  originGuard({ method: 'GET', headers: { origin: 'https://evil.example', host: 'a' } }, {}, next);
  originGuard({ method: 'POST', headers: { authorization: 'Bearer x', origin: 'https://evil.example', host: 'a' } }, {}, next);
  assert.equal(passed, 2);
});
