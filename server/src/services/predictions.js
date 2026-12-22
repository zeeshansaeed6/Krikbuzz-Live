import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';
import { User } from '../models/User.js';
import { BUCKETS, predictionPoints } from './score.js';

export class PredictionError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Where the match is now: the loop, innings and the last over that has started (0 = none yet).
export async function currentPosition(matchId) {
  const last = await Ball.findOne({ matchId }).sort({ seq: -1 });
  if (!last) return { loop: 1, innings: 1, over: 0 };
  if (!last.inningsEnd) return { loop: last.loop, innings: last.innings, over: last.over };
  return last.innings === 1 ? { loop: last.loop, innings: 2, over: 0 } : { loop: last.loop + 1, innings: 1, over: 0 };
}

// The next over that has not started: what the Predict tab offers.
export async function nextOver(matchId, oversPerInnings) {
  const pos = await currentPosition(matchId);
  if (pos.over + 1 <= oversPerInnings) return { loop: pos.loop, innings: pos.innings, over: pos.over + 1 };
  // During the last over of the first innings, the next over to open is over 1 of the second.
  if (pos.innings === 1) return { loop: pos.loop, innings: 2, over: 1 };
  return null; // last over of the match: the next match starts in a moment
}

export async function submitPrediction({ userId, matchId, innings, over, bucket, oversPerInnings }) {
  if (!BUCKETS.includes(bucket)) throw new PredictionError(400, 'bucket must be 0-5, 6-10 or 11+');
  if (![1, 2].includes(innings)) throw new PredictionError(400, 'innings must be 1 or 2');
  if (!Number.isInteger(over) || over < 1 || over > oversPerInnings) throw new PredictionError(400, `over must be a whole number from 1 to ${oversPerInnings}`);

  const pos = await currentPosition(matchId);
  const notStarted = innings > pos.innings || (innings === pos.innings && over > pos.over);
  if (!notStarted) throw new PredictionError(409, 'That over has already started, so predictions for it are locked');

  const key = { matchId, loop: pos.loop, innings, over };
  let prediction;
  try {
    prediction = await Prediction.create({ userId, bucket, ...key });
  } catch (err) {
    if (err.code === 11000) throw new PredictionError(409, 'You already predicted this over');
    throw err;
  }
  // A ball may have been stored between the check above and the insert. Check again: if the over
  // has started, the prediction came too late and is removed.
  if (await Ball.exists(key)) {
    await Prediction.deleteOne({ _id: prediction._id });
    throw new PredictionError(409, 'That over has already started, so predictions for it are locked');
  }
  return prediction;
}

// An over is finished when it has 6 legal balls, or its innings ended, or the match moved on.
async function overOutcome({ matchId, loop, innings, over }) {
  const balls = await Ball.find({ matchId, loop, innings, over }, 'runs legal');
  const legal = balls.filter((b) => b.legal).length;
  const inningsEnded = await Ball.exists({ matchId, loop, innings, inningsEnd: true });
  const laterLoop = await Ball.exists({ matchId, loop: { $gt: loop } });
  if (legal < 6 && !inningsEnded && !laterLoop) return null; // still being bowled
  return { runs: balls.reduce((s, b) => s + b.runs, 0), bowled: balls.length > 0 };
}

// Score every prediction whose over has finished. Safe to call any time, any number of times:
// the filter `scored: false` in the update means a prediction can only be scored once.
export async function scorePending(matchId) {
  const keys = await Prediction.aggregate([
    { $match: { matchId, scored: false } },
    { $group: { _id: { loop: '$loop', innings: '$innings', over: '$over' } } },
  ]);
  let scoredAny = false;
  for (const { _id } of keys) {
    const outcome = await overOutcome({ matchId, ..._id });
    if (!outcome) continue;
    const preds = await Prediction.find({ matchId, ..._id, scored: false });
    for (const p of preds) {
      // An over that was never bowled (the chase finished early) is void: nobody scores.
      const points = outcome.bowled ? predictionPoints(p.bucket, outcome.runs) : 0;
      const res = await Prediction.updateOne({ _id: p._id, scored: false }, { $set: { scored: true, points, actualRuns: outcome.runs } });
      scoredAny ||= res.modifiedCount === 1;
    }
  }
  return scoredAny;
}

// Predictions in a row that earned points, counting back from the latest scored one.
export function streakOf(pointsNewestFirst) {
  const miss = pointsNewestFirst.findIndex((p) => p === 0);
  return miss === -1 ? pointsNewestFirst.length : miss;
}

export async function leaderboard(matchId, limit = 20) {
  const rows = await Prediction.aggregate([
    { $match: { matchId, scored: true } },
    { $group: { _id: '$userId', points: { $sum: '$points' }, played: { $sum: 1 }, exact: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } } } },
    { $sort: { points: -1, exact: -1, _id: 1 } },
    { $limit: limit },
  ]);
  const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }, 'name');
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  return rows.map((r, i) => ({ rank: i + 1, userId: String(r._id), name: names.get(String(r._id)) ?? 'Fan', points: r.points, played: r.played, exact: r.exact }));
}

export async function myPredictions(matchId, userId, limit = 10) {
  const rows = await Prediction.find({ matchId, userId }).sort({ createdAt: -1 }).limit(limit);
  return rows.map((p) => ({
    loop: p.loop, innings: p.innings, over: p.over, bucket: p.bucket,
    status: p.scored ? 'scored' : 'pending', points: p.points, actualRuns: p.actualRuns,
  }));
}
