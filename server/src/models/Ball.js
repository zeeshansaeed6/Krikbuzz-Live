import mongoose from 'mongoose';

// One delivery. `seq` only ever goes up for a match, across loops and restarts.
const ballSchema = new mongoose.Schema({
  matchId: { type: String, required: true },
  seq: { type: Number, required: true },
  loop: { type: Number, required: true }, // which replay of the demo match
  innings: { type: Number, required: true }, // 1 or 2
  over: { type: Number, required: true }, // 1-based
  ball: { type: Number, required: true }, // slot in the over, 1-6 (a wide shows the slot it was bowled in)
  legal: { type: Boolean, required: true }, // false for wides and no-balls
  batRuns: { type: Number, default: 0 },
  extraRuns: { type: Number, default: 0 },
  extraType: { type: String, enum: ['wide', 'noball', 'bye', 'legbye', null], default: null },
  runs: { type: Number, required: true }, // batRuns + extraRuns
  wicket: { type: Boolean, default: false },
  dismissal: { type: String, default: null },
  batter: { type: String, required: true },
  bowler: { type: String, required: true },
  // innings totals after this ball, so any client can show "correct to the ball"
  totalRuns: Number,
  totalWickets: Number,
  totalLegalBalls: Number,
  inningsEnd: { type: Boolean, default: false },
  commentary: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
});

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, loop: 1, innings: 1, over: 1 });

export const Ball = mongoose.model('Ball', ballSchema);

// What clients receive.
export const ballToJson = (b) => ({
  matchId: b.matchId,
  seq: b.seq,
  loop: b.loop,
  innings: b.innings,
  over: b.over,
  ball: b.ball,
  label: `${b.over - 1}.${b.ball}`,
  legal: b.legal,
  batRuns: b.batRuns,
  extraRuns: b.extraRuns,
  extraType: b.extraType,
  runs: b.runs,
  wicket: b.wicket,
  dismissal: b.dismissal,
  batter: b.batter,
  bowler: b.bowler,
  totalRuns: b.totalRuns,
  totalWickets: b.totalWickets,
  totalLegalBalls: b.totalLegalBalls,
  inningsEnd: b.inningsEnd,
  commentary: b.commentary,
  createdAt: b.createdAt,
});
