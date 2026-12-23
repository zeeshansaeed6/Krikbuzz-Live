import { Ball, ballToJson } from '../models/Ball.js';
import { InningsSummary, summaryToJson } from '../models/InningsSummary.js';
import { deriveMatch } from './score.js';
import { matchInfo, MATCH_ID } from './matchData.js';

export const isKnownMatch = (id) => id === MATCH_ID;

// Every ball after `since`, oldest first, read from a database cursor so memory stays flat however long the history is.
export const ballCursor = (matchId, since) => Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean().batchSize(1000).cursor();

// The same balls as client-ready objects, one at a time. Closing the loop early closes the cursor.
export async function* ballStream(matchId, since) {
  const cursor = ballCursor(matchId, since);
  try {
    for (let doc = await cursor.next(); doc; doc = await cursor.next()) yield ballToJson(doc);
  } finally {
    await cursor.close().catch(() => {});
  }
}

// What a client needs to draw the screen: every ball of the current match run (at most
// two short innings, not the whole history) plus the derived scorecard.
export async function getSnapshot(matchId, oversPerInnings) {
  const last = await Ball.findOne({ matchId }).sort({ seq: -1 });
  const match = matchInfo(oversPerInnings);
  if (!last) return { match, lastSeq: 0, loop: null, balls: [], innings: [], current: null, target: null, chase: null, result: null, summaries: [] };
  const balls = (await Ball.find({ matchId, loop: last.loop }).sort({ seq: 1 })).map(ballToJson);
  const { inningsBalls, ...derived } = deriveMatch(balls, match.teams, oversPerInnings);
  const summaries = (await InningsSummary.find({ matchId, loop: last.loop }).sort({ innings: 1 })).map(summaryToJson);
  return { match, lastSeq: last.seq, loop: last.loop, balls, summaries, ...derived };
}
