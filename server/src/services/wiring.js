import { leaderboard, scorePending } from './predictions.js';

const overJustFinished = (b) => (b.legal && b.totalLegalBalls % 6 === 0) || b.inningsEnd;

// Connects the simulator's events to everything that reacts to a ball.
// Everything after the broadcast runs in the background: a slow job never delays the live feed.
export function wireBallEvents({ simulator, hub }) {
  let chain = Promise.resolve();
  const background = (job) => {
    chain = chain.then(job).catch((err) => console.error('background job failed:', err.message));
  };

  simulator.events.on('ball', (ball) => {
    hub.broadcast(ball.matchId, { type: 'ball', ...ball }); // 1. every fan gets the ball first

    if (overJustFinished(ball)) {
      background(async () => {
        if (await scorePending(ball.matchId)) hub.broadcast(ball.matchId, { type: 'leaderboard', leaderboard: await leaderboard(ball.matchId, 10) });
      });
    }
  });

  return { idle: () => chain }; // tests wait on this
}
