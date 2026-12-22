import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { blockedByWords, createModerator } from '../src/services/moderation.js';
import { createRateLimiter } from '../src/services/rateLimit.js';
import { createGemini } from '../src/llm/gemini.js';

// A fake LLM we control: flags any message containing "LLMBLOCK", can be switched to fail.
const fakeLlm = { enabled: true, fail: false, calls: 0,
  async generate({ prompt }) {
    this.calls++;
    if (this.fail) throw new Error('LLM down');
    return JSON.stringify({ abusive: prompt.includes('LLMBLOCK') });
  } };

let t, tok = {};
before(async () => {
  t = await startTestServer({ llm: fakeLlm });
  for (const n of ['amy', 'ben', 'cal', 'dev']) tok[n] = (await t.call('POST', '/api/auth/signup', { email: `${n}@x.com`, password: 'secret123', name: n })).body.token;
});
after(() => t.stop());
const say = (who, text) => t.call('POST', '/api/matches/demo/chat', { text }, tok[who]);

test('word check catches obvious abuse and obfuscation, and leaves normal talk alone', () => {
  for (const bad of ['you idiot', 'f u c k this', 'sh!t umpire', 'what a b1tch', 'kill yourself', 'tu chutiya hai', 'ASSHOLE', 'you are idiots']) assert.equal(blockedByWords(bad), true, bad);
  for (const ok of ['What a shot!', 'Pakistan have played well', 'class innings', 'Hawks will win this', 'terrible bowling, needs to improve', 'grape juice', 'Scunthorpe']) assert.equal(blockedByWords(ok), false, ok);
});

test('chat needs login', async () => {
  assert.equal((await t.call('POST', '/api/matches/demo/chat', { text: 'hi' })).status, 401);
});

test('a normal message is stored, returned, and pushed to everyone watching', async () => {
  const c = t.openSocket('matchId=demo');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  const r = await say('amy', 'Great over!');
  assert.equal(r.status, 201);
  assert.equal(r.body.message.name, 'amy');
  await c.waitFor((m) => m.some((x) => x.type === 'chat'));
  assert.equal(c.messages.find((x) => x.type === 'chat').message.text, 'Great over!');
  const history = await t.call('GET', '/api/matches/demo/chat');
  assert.equal(history.body.messages.at(-1).text, 'Great over!');
  c.ws.close();
});

test('abusive text is blocked with 422 and never stored or broadcast', async () => {
  const c = t.openSocket('matchId=demo');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  assert.equal((await say('ben', 'you stupid idiot')).status, 422); // word list
  assert.equal((await say('ben', 'LLMBLOCK nasty but no listed words')).status, 422); // LLM
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(c.messages.filter((x) => x.type === 'chat').length, 0);
  assert.ok(!(await t.call('GET', '/api/matches/demo/chat')).body.messages.some((m) => /idiot|LLMBLOCK/.test(m.text)));
  c.ws.close();
});

test('if the LLM fails, the word check still decides: abuse blocked, normal text allowed', async () => {
  fakeLlm.fail = true;
  assert.equal((await say('cal', 'what an asshole')).status, 422);
  assert.equal((await say('cal', 'fair play to the bowler')).status, 201);
  fakeLlm.fail = false;
});

test('blocked words never reach the LLM', async () => {
  const before = fakeLlm.calls;
  await say('dev', 'fuck off');
  assert.equal(fakeLlm.calls, before);
});

test('5 messages per 10 seconds: the 6th gets 429 with Retry-After; other users are unaffected', async () => {
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await say('dev', `msg ${i}`)).status);
  // dev already used one slot above ("fuck off" counts as an attempt)
  assert.ok(codes.includes(429), codes.join());
  const res = await fetch(`${t.base}/api/matches/demo/chat`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tok.dev}` }, body: JSON.stringify({ text: 'again' }) });
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get('retry-after')) >= 1);
  assert.equal((await say('amy', 'still fine')).status, 201);
});

test('validation: empty and too long', async () => {
  assert.equal((await say('amy', '   ')).status, 400);
  assert.equal((await say('amy', 'a'.repeat(281))).status, 400);
});

test('rate limiter window slides', () => {
  let now = 0;
  const rl = createRateLimiter({ max: 2, windowMs: 1000, now: () => now });
  assert.equal(rl.take('u'), 0);
  assert.equal(rl.take('u'), 0);
  assert.ok(rl.take('u') > 0);
  now = 1001;
  assert.equal(rl.take('u'), 0);
});

test('moderator without an LLM key still blocks by words', async () => {
  const m = createModerator({ llm: createGemini({}) });
  assert.equal((await m('you moron')).allowed, false);
  assert.equal((await m('nice catch')).allowed, true);
});

test('gemini client: sends the key as a header, parses text, throws on failure', async () => {
  let seen;
  const ok = createGemini({ apiKey: 'K', fetchImpl: async (url, init) => { seen = { url, init }; return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: ' hi ' }] } }] }) }; } });
  assert.equal(await ok.generate({ prompt: 'x' }), 'hi');
  assert.equal(seen.init.headers['x-goog-api-key'], 'K');
  assert.ok(!seen.url.includes('K'), 'key must not be in the URL');
  const bad = createGemini({ apiKey: 'K', fetchImpl: async () => ({ ok: false, status: 429 }) });
  await assert.rejects(bad.generate({ prompt: 'x' }), /429/);
  await assert.rejects(createGemini({}).generate({ prompt: 'x' }), /not configured/);
});
