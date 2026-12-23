import { performance } from 'node:perf_hooks';
import { createLoopLag, msSince, round1 } from './timing.js';
import { leaderboard, scorePending } from './predictions.js';
import { Ball } from '../models/Ball.js';
import { battingTeam } from './matchData.js';
import { buildSummary, saveSummary } from './summary.js';
import { buildOverCommentary, saveCommentary, templateLine } from './commentary.js';

const overJustFinished = (b) => (b.legal && b.totalLegalBalls % 6 === 0) || b.inningsEnd;
const MAX_GROUP = 10; // an over full of wides still gets its AI lines in one call of sensible size

// Connects the simulator's events to everything that reacts to a ball.
// Everything after the broadcast runs in the background: a slow job never delays the live feed.
// `commentaryLlm` writes the per-over commentary; `summaryLlm` (Ask's model, with a cap of its own) writes innings summaries.
export function wireBallEvents({ simulator, hub, llm, commentaryLlm = llm, summaryLlm = llm, push, timingLog = null }) {
  const loopLag = createLoopLag();
  const commentaryJobs = new Set(); // runs beside the chain: a slow LLM must not delay scoring jobs
  const overSoFar = new Map(); // matchId -> [{ ball, saved }] for the over in progress
  let overCallBusy = false; // one AI commentary call at a time; while it runs, later overs keep their template lines
  let chain = Promise.resolve();
  const background = (job) => {
    chain = chain.then(job).catch((err) => console.error('background job failed:', err.message));
  };

  simulator.events.on('ball', (ball) => {
    // 1. every fan gets the ball first. `timing` lets a client tell where a late ball lost its time.
    const lag = loopLag.take();
    const sentAt = Date.now();
    const sendStart = performance.now();
    hub.broadcast(ball.matchId, { type: 'ball', ...ball, timing: { ...ball.timing, loopMaxMs: round1(lag.maxMs), loopP99Ms: round1(lag.p99Ms), sentAt } });
    if (timingLog) {
      const broadcastMs = round1(msSince(sendStart));
      timingLog(`ball seq=${ball.seq} save=${ball.timing?.saveMs}ms broadcast=${broadcastMs}ms loopMax=${round1(lag.maxMs)}ms loopP99=${round1(lag.p99Ms)}ms sinceCreated=${sentAt - new Date(ball.createdAt).getTime()}ms fans=${hub.clientCount(ball.matchId)}`);
    }

    // 2. every ball gets its template line at once
    const text = templateLine(ball);
    const saved = saveCommentary(ball.matchId, ball.seq, text)
      .then(() => hub.broadcast(ball.matchId, { type: 'commentary', seq: ball.seq, text, source: 'template' }))
      .catch((err) => console.error('commentary failed:', err.message))
      .finally(() => commentaryJobs.delete(saved));
    commentaryJobs.add(saved);

    // 3. at the end of each over one LLM call replaces the over's template lines with AI lines
    const over = [...(overSoFar.get(ball.matchId) ?? []), { ball, saved }];
    if (overJustFinished(ball) || over.length >= MAX_GROUP) {
      overSoFar.delete(ball.matchId);
      // shortcut: counts fans on this instance only; with Redis, fans on other instances do not count. Share the count through Redis if only those instances have viewers.
      if (hub.clientCount(ball.matchId) > 0 && !overCallBusy) {
        overCallBusy = true;
        const job = (async () => {
          const lines = await buildOverCommentary(over.map((o) => o.ball), { llm: commentaryLlm });
          await Promise.all(over.map((o) => o.saved)); // an AI line must land after its template line, never under it
          for (const { seq, text } of lines) {
            await saveCommentary(ball.matchId, seq, text);
            hub.broadcast(ball.matchId, { type: 'commentary', seq, text, source: 'ai' });
          }
        })()
          .catch((err) => console.error('over commentary failed:', err.message))
          .finally(() => { overCallBusy = false; commentaryJobs.delete(job); });
        commentaryJobs.add(job);
      }
    } else {
      overSoFar.set(ball.matchId, over);
    }

    if (ball.wicket && push?.enabled) {
      const job = push.notifyWicket(ball)
        .catch((err) => console.error('wicket push failed:', err.message))
        .finally(() => commentaryJobs.delete(job));
      commentaryJobs.add(job);
    }

    if (ball.inningsEnd) {
      // The AI writes the summary only for an audience; with nobody connected the template is used and no call is spent.
      const writer = hub.clientCount(ball.matchId) > 0 ? summaryLlm : null;
      const job = (async () => {
        const balls = (await Ball.find({ matchId: ball.matchId, loop: ball.loop, innings: ball.innings }).sort({ seq: 1 })).map((b) => b.toObject());
        const summary = await saveSummary(ball.matchId, ball.loop, ball.innings, await buildSummary(balls, battingTeam(ball.innings).name, { llm: writer }));
        hub.broadcast(ball.matchId, { type: 'summary', summary });
      })()
        .catch((err) => console.error('summary failed:', err.message))
        .finally(() => commentaryJobs.delete(job));
      commentaryJobs.add(job);
    }

    if (overJustFinished(ball)) {
      background(async () => {
        if (await scorePending(ball.matchId)) hub.broadcast(ball.matchId, { type: 'leaderboard', leaderboard: await leaderboard(ball.matchId, 10) });
      });
    }
  });

  return { idle: () => Promise.all([chain, ...commentaryJobs]) }; // tests wait on this
}
