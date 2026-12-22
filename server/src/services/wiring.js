import { leaderboard, scorePending } from './predictions.js';
import { Ball } from '../models/Ball.js';
import { battingTeam } from './matchData.js';
import { buildSummary, saveSummary } from './summary.js';
import { buildCommentary, createBudget, saveCommentary } from './commentary.js';

const overJustFinished = (b) => (b.legal && b.totalLegalBalls % 6 === 0) || b.inningsEnd;

// Connects the simulator's events to everything that reacts to a ball.
// Everything after the broadcast runs in the background: a slow job never delays the live feed.
export function wireBallEvents({ simulator, hub, llm, push, commentaryPerMinute = 8 }) {
  const budget = createBudget({ perMinute: commentaryPerMinute });
  const commentaryJobs = new Set(); // runs beside the chain: a slow LLM must not delay scoring jobs
  const MAX_IN_FLIGHT = 4; // beyond this, balls get the template line straight away
  let chain = Promise.resolve();
  const background = (job) => {
    chain = chain.then(job).catch((err) => console.error('background job failed:', err.message));
  };

  simulator.events.on('ball', (ball) => {
    hub.broadcast(ball.matchId, { type: 'ball', ...ball }); // 1. every fan gets the ball first

    const job = buildCommentary(ball, { llm: commentaryJobs.size >= MAX_IN_FLIGHT ? null : llm, budget })
      .then(async ({ text, source }) => {
        await saveCommentary(ball.matchId, ball.seq, text);
        hub.broadcast(ball.matchId, { type: 'commentary', seq: ball.seq, text, source });
      })
      .catch((err) => console.error('commentary failed:', err.message))
      .finally(() => commentaryJobs.delete(job));
    commentaryJobs.add(job);

    if (ball.wicket && push?.enabled) {
      const job = push.notifyWicket(ball)
        .catch((err) => console.error('wicket push failed:', err.message))
        .finally(() => commentaryJobs.delete(job));
      commentaryJobs.add(job);
    }

    if (ball.inningsEnd) {
      const job = (async () => {
        const balls = (await Ball.find({ matchId: ball.matchId, loop: ball.loop, innings: ball.innings }).sort({ seq: 1 })).map((b) => b.toObject());
        const summary = await saveSummary(ball.matchId, ball.loop, ball.innings, await buildSummary(balls, battingTeam(ball.innings).name, { llm }));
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
