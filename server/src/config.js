import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// .env lives at the repo root so client and server share one file.
dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });

export const config = {
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminTotpSecret: process.env.ADMIN_TOTP_SECRET || '', // base32; when set, the admin must also give a 6-digit code
  geminiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  elevenKey: process.env.ELEVENLABS_API_KEY || '',
  elevenVoiceId: process.env.ELEVENLABS_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb',
  elevenModel: process.env.ELEVENLABS_MODEL || 'eleven_flash_v2_5',
  // Ask, moderation and summaries use GEMINI_MODEL; commentary has its own model and its own limits.
  llmDailyBudget: Number(process.env.LLM_DAILY_BUDGET) || 500,
  llmPerMinute: Number(process.env.LLM_PER_MIN) || 12,
  // Innings summaries share the Ask model but have their own cap, so Ask and moderation always keep at least 300 calls a day.
  // Never more than the Ask budget minus 300, whatever SUMMARY_LLM_DAILY_BUDGET says (default: exactly that, 200).
  summaryDailyBudget: Math.max(0, Math.min(Number(process.env.SUMMARY_LLM_DAILY_BUDGET) || Infinity, (Number(process.env.LLM_DAILY_BUDGET) || 500) - 300)),
  commentaryModel: process.env.GEMINI_COMMENTARY_MODEL || 'gemini-3.1-flash-lite',
  commentaryDailyBudget: Number(process.env.COMMENTARY_LLM_DAILY_BUDGET) || 500,
  commentaryPerMinute: Number(process.env.COMMENTARY_LLM_PER_MIN) || 12,
  // One log line per ball with the save, broadcast and event-loop timings. On by default in production.
  ballTimingLog: process.env.BALL_TIMING_LOG ? process.env.BALL_TIMING_LOG === 'true' : process.env.NODE_ENV === 'production',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || '',
  redisUrl: process.env.REDIS_URL || '',
  runSimulator: process.env.RUN_SIMULATOR !== 'false',
  ballIntervalMs: Number(process.env.BALL_INTERVAL_MS) || 2500,
  oversPerInnings: Number(process.env.OVERS_PER_INNINGS) || 5,
  // Password reset email. Links are built from APP_URL, never from the request's Host header.
  appUrl: (process.env.APP_URL || '').replace(/\/+$/, ''),
  resendApiKey: process.env.RESEND_API_KEY || '',
  mailFrom: process.env.MAIL_FROM || '',
  mailDailyCap: Math.min(Number(process.env.MAIL_DAILY_CAP) || 80, 99), // below Resend's free 100 a day
};

if (process.env.NODE_ENV === 'production' && (process.env.JWT_SECRET || '').length < 32) throw new Error('JWT_SECRET is required in production and must be at least 32 characters');
