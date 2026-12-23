import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { InningsSummary } from '../src/models/InningsSummary.js';

// The summary writer replies with a summary that has no numbers, so it always passes the check.
const calls = [];
const summaryLlm = { enabled: true, generate: async (o) => { calls.push(o); return JSON.stringify({ headline: 'A tidy innings.', highlights: ['Steady start.', 'Tight bowling.', 'Late push.'] }); } };

let t;
before(async () => { t = await startTestServer({ summaryLlm }); });
after(() => t.stop());

const bowlToInningsEnd = async () => {
  let b;
  do b = await t.simulator.bowl(); while (!b.inningsEnd);
  await t.idle();
  return b;
};

test('with nobody connected an innings gets the template summary and no LLM call', async () => {
  const end = await bowlToInningsEnd();
  assert.equal(calls.length, 0);
  assert.equal((await InningsSummary.findOne({ matchId: 'demo', loop: end.loop, innings: end.innings })).source, 'template');
});

test('with a fan connected the summary is written by the LLM', async () => {
  const c = t.openSocket('matchId=demo');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  const end = await bowlToInningsEnd();
  assert.equal(calls.length, 1);
  assert.equal((await InningsSummary.findOne({ matchId: 'demo', loop: end.loop, innings: end.innings })).source, 'ai');
  c.ws.close();
});
