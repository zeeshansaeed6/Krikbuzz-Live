import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

let t;
before(async () => { t = await startTestServer({ askLimit: { max: 3, windowMs: 60_000 } }); });
after(() => t.stop());

// An empty body is refused with 400 after the limiter has counted it, so it never reaches the AI.
const ask = (headers = {}, body = {}) =>
  fetch(`${t.base}/api/matches/demo/ask`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }).then(async (r) => { await r.json(); return r.status; });
const burst = async (n, headers) => { const out = []; for (let i = 0; i < n; i++) out.push(await ask(typeof headers === 'function' ? headers(i) : headers)); return out; };

test('Ask allows 3 questions a minute per client and then answers 429', async () => {
  assert.deepEqual(await burst(5, { 'cf-connecting-ip': '203.0.113.10' }), [400, 400, 400, 429, 429]);
});

test('another client is counted separately', async () => {
  assert.deepEqual(await burst(4, { 'cf-connecting-ip': '203.0.113.11' }), [400, 400, 400, 429]);
  assert.equal(await ask({ 'cf-connecting-ip': '203.0.113.12' }), 400);
});

test('a fake X-Forwarded-For does not give a client a fresh allowance', async () => {
  const out = await burst(5, (i) => ({ 'cf-connecting-ip': '203.0.113.20', 'x-forwarded-for': `10.9.${i}.1, 198.51.100.${i}` }));
  assert.deepEqual(out, [400, 400, 400, 429, 429]);
});

test('a bad CF-Connecting-IP is ignored and the request is counted by its connection address', async () => {
  const out = await burst(4, { 'cf-connecting-ip': 'not-an-ip' });
  assert.deepEqual(out, [400, 400, 400, 429]);
  assert.equal(await ask({ 'cf-connecting-ip': '<script>' }), 429); // same bucket as above, not a fresh one
});

test('with TRUST_CLOUDFLARE_IP=false the header is ignored', async () => {
  process.env.TRUST_CLOUDFLARE_IP = 'false';
  try {
    const out = await burst(3, (i) => ({ 'cf-connecting-ip': `203.0.113.${100 + i}` })); // would be three fresh clients if trusted
    assert.equal(out.at(-1), 429); // the connection address bucket was already used up above
  } finally { delete process.env.TRUST_CLOUDFLARE_IP; }
});

test('a signed-in fan is counted by account, whatever address they use', async () => {
  const signup = await t.call('POST', '/api/auth/signup', { name: 'Fan', email: 'fan@example.com', password: 'Passw0rd!x' });
  const auth = { authorization: `Bearer ${signup.body.token}` };
  const out = await burst(4, (i) => ({ ...auth, 'cf-connecting-ip': `203.0.113.${200 + i}` }));
  assert.deepEqual(out, [400, 400, 400, 429]);
});

test('questions over 200 characters are refused before any AI call', async () => {
  const long = 'x'.repeat(201);
  const res = await fetch(`${t.base}/api/matches/demo/ask`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.50' }, body: JSON.stringify({ question: long }) });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /under 200 characters/);
});
