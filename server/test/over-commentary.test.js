import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { Ball } from '../src/models/Ball.js';
import { templateLine } from '../src/services/commentary.js';

// Fake LLM: one plain line per delivery it is given, numbers left out so every line passes the check.
const calls = [];
const llm = {
  enabled: true,
  generate: async (o) => {
    calls.push(o);
    return JSON.stringify(JSON.parse(o.prompt).map((f) => `AI line for ${f.batter}.`));
  },
};

let t;
const askCalls = [];
const askLlm = { enabled: true, generate: async (o) => { askCalls.push(o); return 'ok'; } }; // Ask's model: commentary must not use it
before(async () => { t = await startTestServer({ llm: askLlm, commentaryLlm: llm }); });
after(() => t.stop());

const overEnded = (b) => (b.legal && b.totalLegalBalls % 6 === 0) || b.inningsEnd;
const bowlOver = async () => {
  const balls = [];
  do balls.push(await t.simulator.bowl()); while (!overEnded(balls.at(-1)));
  await t.idle();
  return balls;
};

test('with nobody watching, balls get template lines and the LLM is not called', async () => {
  const balls = await bowlOver();
  assert.equal(calls.length, 0);
  for (const b of balls) assert.equal((await Ball.findOne({ matchId: 'demo', seq: b.seq })).commentary, templateLine(b));
});

test('while a fan watches: template line at once, then one LLM call per over replaces every line', async () => {
  const c = t.openSocket('matchId=demo');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  const balls = await bowlOver();
  assert.equal(calls.length, 1);
  assert.equal(askCalls.length, 0);
  assert.equal(JSON.parse(calls[0].prompt).length, balls.length);

  await c.waitFor((m) => m.filter((x) => x.type === 'commentary' && x.source === 'ai').length === balls.length);
  for (const b of balls) {
    const mine = c.messages.filter((x) => x.type === 'commentary' && x.seq === b.seq);
    assert.deepEqual(mine.map((x) => x.source), ['template', 'ai']); // template first, AI replaces it
    assert.equal(mine[0].text, templateLine(b));
    assert.equal((await Ball.findOne({ matchId: 'demo', seq: b.seq })).commentary, `AI line for ${b.batter}.`);
  }
  c.ws.close();
});
