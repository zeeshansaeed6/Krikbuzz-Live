import mongoose from 'mongoose';

const subSchema = new mongoose.Schema({
  endpoint: { type: String, required: true, unique: true },
  keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
  createdAt: { type: Date, default: Date.now },
});

export const PushSubscription = mongoose.model('PushSubscription', subSchema);
