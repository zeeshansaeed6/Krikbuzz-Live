import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { Ball } from '../src/models/Ball.js';
import { InningsSummary } from '../src/models/InningsSummary.js';
import { inningsFacts, templateSummary, buildSummary } from '../src/services/summary.js';
import { withBudget } from '../src/llm/budget.js';

let t, balls;
let llmReply;
const llm = { enabled: true, generate: async () => { if (llmReply === 'fail') throw new Error('down'); return JSON.stringify(llmReply); } };

before(async () => {
  t = await startTestServer({ llm });
  for (let i = 0; i < 40; i++) await t.simulator.bowl(); // more than a 5-over innings
  await t.idle();
  balls = (await Ball.find({ matchId: 'demo', loop: 1, innings: 1 }).sort({ seq: 1 })).map((b) => b.toObject());
});
after(() => t.stop());

test('facts come from the stored balls', () => {
  const f = inningsFacts(balls, 'Harbor Hawks');
  const last = balls.at(-1);
  assert.equal(f.total, `${last.totalRuns}/${last.totalWickets}`);
  assert.equal(f.fours, balls.filter((b) => b.batRuns === 4).length);
});

test('template summary has a headline and exactly 3 highlights', () => {
  const s = templateSummary(inningsFacts(balls, 'Harbor Hawks'));
  assert.equal(s.highlights.length, 3);
  assert.match(s.headline, /Harbor Hawks finished on \d+\/\d+/);
});

test('an LLM summary is used only if every number is in the facts', async () => {
  const f = inningsFacts(balls, 'Harbor Hawks');
  const good = { headline: `Harbor Hawks closed on ${f.total}.`, highlights: [`${f.topBatter.name} made ${f.topBatter.runs}.`, `${f.bestBowler.name} led the bowlers.`, `Over ${f.mostExpensiveOver.over} was the costliest.`] };
  llmReply = good;
  assert.equal((await buildSummary(balls, 'Harbor Hawks', { llm })).source, 'ai');
  llmReply = { ...good, highlights: [`${f.topBatter.name} made 987 runs.`, good.highlights[1], good.highlights[2]] };
  assert.equal((await buildSummary(balls, 'Harbor Hawks', { llm })).source, 'template');
  llmReply = { ...good, highlights: good.highlights.slice(0, 2) }; // wrong count
  assert.equal((await buildSummary(balls, 'Harbor Hawks', { llm })).source, 'template');
  llmReply = 'fail';
  assert.equal((await buildSummary(balls, 'Harbor Hawks', { llm })).source, 'template');
});

test('when an innings ends a summary is stored once and shows up in the scorecard', async () => {
  const stored = await InningsSummary.find({ matchId: 'demo', loop: 1, innings: 1 });
  assert.equal(stored.length, 1);
  assert.equal(stored[0].highlights.length, 3);
  const snap = (await t.call('GET', '/api/matches/demo/scorecard')).body;
  assert.ok(Array.isArray(snap.summaries));
});

test('the summary is pushed to connected fans when the innings ends', async () => {
  llmReply = 'fail';
  const c = t.openSocket('matchId=demo');
  await c.waitFor((m) => m.some((x) => x.type === 'synced'));
  let b;
  do b = await t.simulator.bowl(); while (!b.inningsEnd);
  await t.idle();
  await c.waitFor((m) => m.some((x) => x.type === 'summary'));
  const msg = c.messages.find((x) => x.type === 'summary').summary;
  assert.equal(msg.innings, b.innings);
  assert.equal(msg.highlights.length, 3);
  c.ws.close();
});

test('a 503 from Gemini is retried once; a second 503 or any other error gives the template', async () => {
  const f = inningsFacts(balls, 'Harbor Hawks');
  const good = JSON.stringify({ headline: `Harbor Hawks closed on ${f.total}.`, highlights: ['A steady start.', 'The bowlers kept it tight.', 'A late push.'] });
  const scripted = (...replies) => {
    const calls = [];
    return { calls, enabled: true, generate: async () => { const r = replies[calls.push(1) - 1]; if (r instanceof Error) throw r; return r; } };
  };
  const once503 = scripted(new Error('LLM HTTP 503'), good);
  assert.equal((await buildSummary(balls, 'Harbor Hawks', { llm: once503, retryDelayMs: 0 })).source, 'ai');
  assert.equal(once503.calls.length, 2);
  const twice503 = scripted(new Error('LLM HTTP 503'), new Error('LLM HTTP 503'));
  assert.equal((await buildSummary(balls, 'Harbor Hawks', { llm: twice503, retryDelayMs: 0 })).source, 'template');
  assert.equal(twice503.calls.length, 2);
  const other = scripted(new Error('LLM HTTP 500'), good);
  assert.equal((await buildSummary(balls, 'Harbor Hawks', { llm: other, retryDelayMs: 0 })).source, 'template');
  assert.equal(other.calls.length, 1); // only a 503 is retried
});

test('summaries have their own cap inside the Ask budget, so Ask keeps the rest', async () => {
  const inner = { enabled: true, generate: async () => 'ok' };
  const ask = withBudget(inner, { perDay: 5, perMinute: 100 });
  const summaries = withBudget(ask, { perDay: 2, perMinute: 100 }); // in production: 500 and 200, leaving Ask 300
  await summaries.generate({ prompt: 's1' });
  await summaries.generate({ prompt: 's2' });
  assert.equal(summaries.enabled, false); // summary cap reached
  assert.equal(ask.usage().used, 2); // summary calls count against the Ask model's day too
  for (let i = 0; i < 3; i++) await ask.generate({ prompt: `ask ${i}` }); // Ask still has its 3
  assert.equal(ask.enabled, false);
});
