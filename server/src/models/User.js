import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    // Raised by a password reset. Tokens carry it as `tv`, so the user's older tokens stop working.
    tokenVersion: { type: Number, default: 0 },
    // A pending reset: only the SHA-256 of the token is stored, never the token itself.
    resetTokenHash: { type: String, index: true, sparse: true },
    resetExpiresAt: { type: Date },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
