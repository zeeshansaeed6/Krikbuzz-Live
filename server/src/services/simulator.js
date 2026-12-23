import { performance } from 'node:perf_hooks';
import { msSince, round1 } from './timing.js';
import { EventEmitter } from 'node:events';
import { Ball, ballToJson } from '../models/Ball.js';
import { battingTeam, bowlingTeam, MATCH_ID } from './matchData.js';

export function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Match state: always rebuilt from stored balls, so restarts resume cleanly ----

export const newState = (loop, innings, target = null) => ({
  loop, innings, target, runs: 0, wickets: 0, legalBalls: 0, striker: 0, nonStriker: 1, nextIn: 2,
});

// Runs the batters actually ran (decides who faces next).
const runsRun = (b) => (b.extraType === 'wide' ? b.extraRuns - 1 : b.extraType === 'bye' || b.extraType === 'legbye' ? b.extraRuns : b.batRuns);

// Update the state after one delivery. Used live and when replaying from the database.
export function applyBall(state, b) {
  const s = { ...state, runs: state.runs + b.runs, legalBalls: state.legalBalls + (b.legal ? 1 : 0), wickets: state.wickets + (b.wicket ? 1 : 0) };
  if (b.wicket) s.striker = s.nextIn++;
  if (runsRun(b) % 2 === 1) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  if (b.legal && s.legalBalls % 6 === 0) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  return s;
}

export const inningsOver = (s, oversPerInnings) =>
  s.legalBalls >= oversPerInnings * 6 || s.wickets >= 10 || (s.innings === 2 && s.runs >= s.target);

// ---- Making up a delivery ----

const RUN_TABLE = [[0.34, 0], [0.64, 1], [0.74, 2], [0.76, 3], [0.9, 4], [1, 6]];
const pickRuns = (rng) => RUN_TABLE.find(([p]) => rng() < p)[1];
const DISMISSALS = ['bowled', 'caught', 'caught', 'lbw', 'run out'];

export function makeDelivery(state, rng) {
  const r = rng();
  if (r < 0.04) return { legal: false, extraType: 'wide', batRuns: 0, extraRuns: rng() < 0.1 ? 5 : 1, wicket: false };
  if (r < 0.07) return { legal: false, extraType: 'noball', batRuns: pickRuns(rng), extraRuns: 1, wicket: false };
  if (r < 0.09) return { legal: true, extraType: 'bye', batRuns: 0, extraRuns: [1, 1, 2, 4][Math.floor(rng() * 4)], wicket: false };
  if (r < 0.11) return { legal: true, extraType: 'legbye', batRuns: 0, extraRuns: [1, 1, 2][Math.floor(rng() * 3)], wicket: false };
  if (rng() < 0.06) return { legal: true, extraType: null, batRuns: 0, extraRuns: 0, wicket: true, dismissal: DISMISSALS[Math.floor(rng() * DISMISSALS.length)] };
  return { legal: true, extraType: null, batRuns: pickRuns(rng), extraRuns: 0, wicket: false };
}

// ---- The simulator ----

export function createSimulator({ matchId = MATCH_ID, intervalMs = 2500, oversPerInnings = 5, rng = Math.random } = {}) {
  const events = new EventEmitter();
  let state = null;
  let seq = 0;
  let timer = null;
  let queue = Promise.resolve(); // bowl() calls run one at a time

  // Work out where the match is by replaying the stored balls of the current innings.
  async function init() {
    const last = await Ball.findOne({ matchId }).sort({ seq: -1 });
    if (!last) return void (state = newState(1, 1));
    seq = last.seq;
    const inningsBalls = await Ball.find({ matchId, loop: last.loop, innings: last.innings }).sort({ seq: 1 });
    let target = null;
    if (last.innings === 2) {
      const firstInnings = await Ball.findOne({ matchId, loop: last.loop, innings: 1 }).sort({ seq: -1 });
      target = firstInnings.totalRuns + 1;
    }
    state = inningsBalls.reduce(applyBall, newState(last.loop, last.innings, target));
    if (last.inningsEnd) state = nextInnings(state, last.totalRuns);
  }

  function nextInnings(s, finalRuns) {
    return s.innings === 1 ? newState(s.loop, 2, finalRuns + 1) : newState(s.loop + 1, 1);
  }

  async function bowlNow(attempt = 0) {
    if (!state) await init();
    const delivery = makeDelivery(state, rng);
    const legalBefore = state.legalBalls;
    const batters = battingTeam(state.innings).players;
    const bowlers = bowlingTeam(state.innings).players.slice(-5);
    const after = applyBall(state, { ...delivery, runs: delivery.batRuns + delivery.extraRuns });
    const over = Math.floor(legalBefore / 6) + 1;
    const doc = {
      matchId, seq: seq + 1, loop: state.loop, innings: state.innings, over,
      ball: (legalBefore % 6) + 1,
      legal: delivery.legal, batRuns: delivery.batRuns, extraRuns: delivery.extraRuns, extraType: delivery.extraType,
      runs: delivery.batRuns + delivery.extraRuns, wicket: delivery.wicket, dismissal: delivery.dismissal || null,
      batter: batters[state.striker], bowler: bowlers[(over - 1) % bowlers.length],
      totalRuns: after.runs, totalWickets: after.wickets, totalLegalBalls: after.legalBalls,
      inningsEnd: inningsOver(after, oversPerInnings),
    };
    // Save first. Only a stored ball is ever broadcast.
    let saved;
    const saveStart = performance.now();
    try {
      saved = await Ball.create(doc);
    } catch (err) {
      // Another instance bowled first (e.g. an admin "simulate" on a second server): the unique
      // index refused our seq. Reload the true state from the database and bowl again.
      if (err.code !== 11000 || attempt >= 3) throw err;
      state = null;
      return bowlNow(attempt + 1);
    }
    seq += 1;
    state = saved.inningsEnd ? nextInnings(after, after.runs) : after;
    const json = ballToJson(saved);
    events.emit('ball', { ...json, timing: { saveMs: round1(msSince(saveStart)) } }); // timing is for the live message only, never stored
    return json;
  }

  const bowl = () => (queue = queue.then(bowlNow, bowlNow));

  return {
    events,
    init,
    bowl,
    oversPerInnings,
    start() {
      if (timer) return;
      timer = setInterval(() => bowl().catch((e) => console.error('simulator error:', e.message)), intervalMs);
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
    // Forget the match state; the next ball reloads it from the database.
    reset() { const forget = () => { state = null; }; queue = queue.then(forget, forget); },
    lastSeq: () => seq,
  };
}
