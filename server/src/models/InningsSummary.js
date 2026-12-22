import mongoose from 'mongoose';

const summarySchema = new mongoose.Schema({
  matchId: { type: String, required: true },
  loop: { type: Number, required: true },
  innings: { type: Number, required: true },
  headline: { type: String, required: true },
  highlights: { type: [String], required: true },
  source: { type: String, enum: ['ai', 'template'], required: true },
  createdAt: { type: Date, default: Date.now },
});
summarySchema.index({ matchId: 1, loop: 1, innings: 1 }, { unique: true });

export const InningsSummary = mongoose.model('InningsSummary', summarySchema);
export const summaryToJson = (s) => ({ loop: s.loop, innings: s.innings, headline: s.headline, highlights: s.highlights, source: s.source });
