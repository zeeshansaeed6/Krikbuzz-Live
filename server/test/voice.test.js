import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVoice } from '../src/services/voice.js';
import express from 'express';
import { voiceRouter } from '../src/routes/voice.js';

test('voice service sends the key and returns the audio bytes', async () => {
  let seen;
  const fetchImpl = async (url, opts) => { seen = { url, opts }; return { ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer }; };
  const voice = createVoice({ apiKey: 'k', voiceId: 'v1', model: 'm', fetchImpl });
  assert.deepEqual([...(await voice.speak('hello'))], [1, 2, 3]);
  assert.match(seen.url, /text-to-speech\/v1/);
  assert.equal(seen.opts.headers['xi-api-key'], 'k');
  assert.equal(JSON.parse(seen.opts.body).text, 'hello');
});

test('voice service refuses without a key and on HTTP errors', async () => {
  await assert.rejects(createVoice({ apiKey: '' }).speak('x'), /not configured/);
  await assert.rejects(createVoice({ apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 401 }) }).speak('x'), /401/);
});

const serve = async (voice, rateLimit) => {
  const app = express();
  app.use(express.json());
  app.use('/api/voice', voiceRouter({ voice, rateLimit }));
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const post = (body) => fetch(`http://127.0.0.1:${server.address().port}/api/voice`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { post, close: () => server.close() };
};

test('voice route: 503 without a key, 400 on bad text, audio when it works, 502 on provider failure, 429 over budget', async () => {
  const off = await serve(createVoice({ apiKey: '' }));
  assert.equal((await off.post({ text: 'hi' })).status, 503);
  off.close();

  const on = await serve({ enabled: true, speak: async () => Buffer.from('mp3') }, { max: 3, windowMs: 60000 });
  assert.equal((await on.post({})).status, 400);
  assert.equal((await on.post({ text: 'x'.repeat(301) })).status, 400);
  const ok = await on.post({ text: 'hi' });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'audio/mpeg');
  assert.equal((await on.post({ text: 'hi' })).status, 429); // 4th call in the window
  on.close();

  const bad = await serve({ enabled: true, speak: async () => { throw new Error('boom'); } });
  assert.equal((await bad.post({ text: 'hi' })).status, 502);
  bad.close();
});

test('voice service sends the recording as a multipart file and returns the words', async () => {
  let seen;
  const fetchImpl = async (url, opts) => { seen = { url, opts }; return { ok: true, json: async () => ({ text: '  who is batting  ' }) }; };
  const voice = createVoice({ apiKey: 'k', fetchImpl });
  assert.equal(await voice.transcribe(Buffer.alloc(200), 'audio/mp4'), 'who is batting');
  assert.match(seen.url, /speech-to-text/);
  assert.equal(seen.opts.headers['xi-api-key'], 'k');
  assert.equal(seen.opts.body.get('model_id'), 'scribe_v1');
  assert.equal(seen.opts.body.get('file').type, 'audio/mp4');
  await assert.rejects(createVoice({ apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 402 }) }).transcribe(Buffer.alloc(200)), /402/);
});

test('transcribe route: 503 without a key, 400 for an empty recording, words back, 502 on failure, shares the rate limit', async () => {
  const send = async (voice, rateLimit, body = Buffer.alloc(500, 1)) => {
    const app = express();
    app.use(express.json());
    app.use('/api/voice', voiceRouter({ voice, rateLimit }));
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const post = (b) => fetch(`http://127.0.0.1:${server.address().port}/api/voice/transcribe`, { method: 'POST', headers: { 'content-type': 'audio/mp4' }, body: b });
    return { post, close: () => server.close() };
  };
  const off = await send(createVoice({ apiKey: '' }));
  assert.equal((await off.post(Buffer.alloc(500))).status, 503);
  off.close();

  const on = await send({ enabled: true, transcribe: async (audio, type) => `heard ${audio.length} ${type}` }, { max: 3, windowMs: 60000 });
  assert.equal((await on.post(Buffer.alloc(10))).status, 400);
  const ok = await on.post(Buffer.alloc(500));
  assert.deepEqual(await ok.json(), { text: 'heard 500 audio/mp4' });
  assert.equal((await on.post(Buffer.alloc(500))).status, 200);
  assert.equal((await on.post(Buffer.alloc(500))).status, 429); // 4th call in the window, empty recordings count too
  on.close();

  const bad = await send({ enabled: true, transcribe: async () => { throw new Error('boom'); } });
  assert.equal((await bad.post(Buffer.alloc(500))).status, 502);
  bad.close();

  const noPermission = await send({ enabled: true, transcribe: async () => { throw new Error('Transcribe HTTP 401'); } });
  const denied = await noPermission.post(Buffer.alloc(500));
  assert.equal(denied.status, 503);
  assert.match((await denied.json()).error, /not enabled/);
  noPermission.close();
});
