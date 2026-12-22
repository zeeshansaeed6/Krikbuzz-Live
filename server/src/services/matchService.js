import { Ball, ballToJson } from '../models/Ball.js';
import { computeInnings, matchResult, runRate } from './score.js';
import { matchInfo, MATCH_ID } from './matchData.js';

const RECENT_BALLS = 30;
const MAX_BALLS_PER_REQUEST = 5000;

export const isKnownMatch = (id) => id === MATCH_ID;

// Every ball after `since`, oldest first.
export async function ballsSince(matchId, since) {
  const balls = await Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).limit(MAX_BALLS_PER_REQUEST);
  return balls.map(ballToJson);
}

// What a client needs to draw the screen: both innings' scorecards plus the latest balls.
export async function getSnapshot(matchId, oversPerInnings) {
  const last = await Ball.findOne({ matchId }).sort({ seq: -1 });
  const base = { match: matchInfo(oversPerInnings), lastSeq: last?.seq ?? 0 };
  if (!last) return { ...base, loop: null, innings: [], current: null, target: null, result: null, recent: [] };

  const loopBalls = await Ball.find({ matchId, loop: last.loop }).sort({ seq: 1 });
  const byInnings = [1, 2]
    .map((n) => loopBalls.filter((b) => b.innings === n))
    .filter((balls) => balls.length)
    .map((balls) => ({ innings: balls[0].innings, ...computeInnings(balls.map(ballToJson)), finished: balls.at(-1).inningsEnd }));

  const [first, second] = byInnings;
  const target = first?.finished ? first.runs + 1 : null;
  const live = byInnings.at(-1);
  const result = second?.finished ? matchResult(first, second, base.match.teams) : null;
  const chase = second && !second.finished && target
    ? { need: target - second.runs, ballsLeft: oversPerInnings * 6 - second.legalBalls, requiredRate: runRate(target - second.runs, oversPerInnings * 6 - second.legalBalls) }
    : null;

  return {
    ...base,
    loop: last.loop,
    innings: byInnings,
    current: live.innings,
    target,
    chase,
    result,
    recent: loopBalls.slice(-RECENT_BALLS).reverse().map(ballToJson), // newest first
  };
}
