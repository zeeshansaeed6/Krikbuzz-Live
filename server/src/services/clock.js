import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { ballStream } from './matchService.js';
import { MATCH_ID } from './matchData.js';

// Who runs the match clock. One document per match; the instance named in it bowls.
const Lease = mongoose.models.Lease || mongoose.model('Lease', new mongoose.Schema({ _id: String, holder: String, renewedAt: Date }, { versionKey: false }));

// Makes sure only one instance bowls, even while a deploy runs the old and new instance side by side.
// - A starting instance takes the clock (the newest instance is the one the host sends new fans to).
//   It waits `graceMs` before its first ball so the old instance has noticed and stopped.
// - An instance that lost the clock stops bowling and, until it shuts down, reads new balls from the
//   database and sends them to its own fans, so they never sit on a frozen match.
// - If the holder stops renewing for `staleMs` (it crashed), a waiting instance takes the clock back.
export function runMatchClock({ simulator, hub, matchId = MATCH_ID, renewMs = 2000, staleMs = 10_000, followMs = 500, graceMs = renewMs + 1000, id = randomUUID() }) {
  let leading = false;
  let followingSince = null; // set once this instance lost the clock: highest seq it has passed on
  let stopped = false;
  let busy = false;

  // `wait`: time for the previous holder to notice and stop. None when it is gone (released or quiet).
  const lead = (wait = graceMs) => {
    leading = true;
    followingSince = null;
    setTimeout(() => {
      if (stopped || !leading) return;
      simulator.reset(); // another instance may have bowled since this one loaded the match
      simulator.bowl().catch(log); // first ball now, not one interval later
      simulator.start();
    }, wait);
  };

  const follow = () => {
    leading = false;
    simulator.stop();
    followingSince = simulator.lastSeq();
  };

  async function tick() {
    const now = new Date();
    if (leading) {
      const { matchedCount } = await Lease.updateOne({ _id: matchId, holder: id }, { $set: { renewedAt: now } });
      if (!matchedCount) { console.log('match clock: another instance took over, following'); follow(); }
    } else {
      const { matchedCount } = await Lease.updateOne({ _id: matchId, renewedAt: { $lt: new Date(now - staleMs) } }, { $set: { holder: id, renewedAt: now } });
      if (matchedCount) { console.log('match clock: holder released the clock or went quiet, taking over'); lead(0); }
    }
  }

  // While following: pass on what the leading instance stored. The hub skips any ball a fan already has.
  async function followTick() {
    if (leading || followingSince === null || busy) return;
    busy = true;
    try {
      for await (const ball of ballStream(matchId, followingSince)) {
        if (leading) break;
        followingSince = ball.seq;
        hub.broadcast(matchId, { type: 'ball', ...ball });
      }
    } finally { busy = false; }
  }

  const log = (err) => console.error('match clock:', err.message);
  const ready = Lease.updateOne({ _id: matchId }, { $set: { holder: id, renewedAt: new Date() } }, { upsert: true }).then(() => lead());
  const timers = [
    setInterval(() => tick().catch(log), renewMs),
    setInterval(() => followTick().catch(log), followMs),
  ];
  timers.forEach((t) => t.unref());

  return {
    ready,
    isLeading: () => leading,
    stop() { stopped = true; timers.forEach(clearInterval); simulator.stop(); },
    // Shutting down: stop bowling and mark the clock free, so another instance takes it at its next
    // check instead of waiting `staleMs` for this one to go quiet.
    async release() {
      this.stop();
      if (leading) await Lease.updateOne({ _id: matchId, holder: id }, { $set: { renewedAt: new Date(0) } });
      leading = false;
    },
  };
}
