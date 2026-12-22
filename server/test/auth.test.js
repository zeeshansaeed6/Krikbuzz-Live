import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { seedAdmin } from '../src/seedAdmin.js';

let t;
before(async () => {
  t = await startTestServer();
  await seedAdmin({ adminEmail: 'boss@example.com', adminPassword: 'adminpass1' });
});
after(() => t.stop());

test('health', async () => {
  const r = await t.call('GET', '/api/health');
  assert.deepEqual(r.body, { status: 'ok' });
});

test('signup creates a fan and returns token + user without password', async () => {
  const r = await t.call('POST', '/api/auth/signup', { email: 'a@x.com', password: 'secret123', name: 'Asha' });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.equal(r.body.user.role, 'fan');
  assert.equal(r.body.user.passwordHash, undefined);
});

test('signup cannot pick its own role', async () => {
  const r = await t.call('POST', '/api/auth/signup', { email: 'sneaky@x.com', password: 'secret123', name: 'S', role: 'admin' });
  assert.equal(r.body.user.role, 'fan');
});

test('signup validates input and rejects duplicates', async () => {
  assert.equal((await t.call('POST', '/api/auth/signup', { email: 'bad', password: 'secret123', name: 'N' })).status, 400);
  assert.equal((await t.call('POST', '/api/auth/signup', { email: 'b@x.com', password: '123', name: 'N' })).status, 400);
  assert.equal((await t.call('POST', '/api/auth/signup', { email: 'a@x.com', password: 'secret123', name: 'Dup' })).status, 409);
});

test('login works, wrong password and unknown email give the same 401', async () => {
  const ok = await t.call('POST', '/api/auth/login', { email: 'a@x.com', password: 'secret123' });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  const bad = await t.call('POST', '/api/auth/login', { email: 'a@x.com', password: 'nope' });
  const none = await t.call('POST', '/api/auth/login', { email: 'zzz@x.com', password: 'nope' });
  assert.equal(bad.status, 401);
  assert.deepEqual(bad.body, none.body);
});

test('admin is seeded and can log in as admin', async () => {
  const r = await t.call('POST', '/api/auth/login', { email: 'boss@example.com', password: 'adminpass1' });
  assert.equal(r.body.user.role, 'admin');
});

test('bearer auth: /me needs a valid token', async () => {
  assert.equal((await t.call('GET', '/api/auth/me')).status, 401);
  assert.equal((await t.call('GET', '/api/auth/me', null, 'garbage')).status, 401);
  const { body } = await t.call('POST', '/api/auth/login', { email: 'a@x.com', password: 'secret123' });
  const me = await t.call('GET', '/api/auth/me', null, body.token);
  assert.equal(me.body.user.email, 'a@x.com');
});
