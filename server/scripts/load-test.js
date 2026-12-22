// 50 fans on the live link: does every ball reach every client, quickly, with no gaps?
//   BASE_URL=https://your-app.example node scripts/load-test.js [clients=50] [seconds=40]
// Some clients drop off halfway and reconnect with their last seq, to prove replay.
import WebSocket from 'ws';

const BASE = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const WS_BASE = BASE.replace(/^http/, 'ws');
const CLIENTS = Number(process.argv[2]) || 50;
const SECONDS = Number(process.argv[3]) || 40;
const LIMIT_MS = 1000;

// How far is our clock from the server's? Measured with a round trip, so latency numbers are real.
async function clockOffset() {
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const t0 = Date.now();
    const { now } = await (await fetch(`${BASE}/api/time`)).json();
    const t1 = Date.now();
    samples.push({ rtt: t1 - t0, offset: now - (t0 + t1) / 2 });
  }
  return samples.sort((a, b) => a.rtt - b.rtt)[0].offset; // the fastest round trip is the most accurate
}

const clients = [];
const firstSeen = new Map(); // seq -> earliest receive time (server clock) across clients

function connect(c) {
  c.ws = new WebSocket(`${WS_BASE}/ws?matchId=demo&since=${c.lastSeq}`);
  c.ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.type !== 'ball') return;
    const at = Date.now() + c.offset;
    if (c.got.has(m.seq)) c.dupes++;
    c.got.set(m.seq, { at, created: new Date(m.createdAt).getTime() });
    if (!firstSeen.has(m.seq) || firstSeen.get(m.seq) > at) firstSeen.set(m.seq, at);
    if (m.seq > c.lastSeq) c.lastSeq = m.seq;
  });
  c.ws.on('error', (e) => { c.errors.push(e.message); });
}

const offset = await clockOffset();
const snap = await (await fetch(`${BASE}/api/matches/demo/scorecard`)).json();
const startSeq = snap.lastSeq;
console.log(`Target ${BASE}  clients=${CLIENTS}  duration=${SECONDS}s  clock offset=${offset.toFixed(0)}ms  starting after seq ${startSeq}`);

for (let i = 0; i < CLIENTS; i++) {
  const c = { id: i, offset, lastSeq: startSeq, got: new Map(), dupes: 0, errors: [], drops: i % 5 === 0 };
  clients.push(c);
  connect(c);
}

if (clients.some((c) => c.drops)) {
  setTimeout(() => clients.filter((c) => c.drops).forEach((c) => c.ws.terminate()), (SECONDS * 1000) / 3);
  setTimeout(() => clients.filter((c) => c.drops).forEach((c) => connect(c)), (SECONDS * 2000) / 3); // reconnect with last seq
}

await new Promise((r) => setTimeout(r, SECONDS * 1000));
clients.forEach((c) => c.ws.close());

// ---- Judge the run ----
const lastSeq = Math.max(...clients.map((c) => c.lastSeq));
const seqs = Array.from({ length: lastSeq - startSeq }, (_, i) => startSeq + 1 + i);
let missing = 0, late = 0, worst = 0, spreadWorst = 0;
const latencies = [];
for (const c of clients) {
  for (const s of seqs) {
    const rec = c.got.get(s);
    if (!rec) { missing++; continue; }
    if (c.drops) continue; // reconnected clients get a replay, so only completeness counts for them
    const lat = rec.at - rec.created;
    latencies.push(lat);
    worst = Math.max(worst, lat);
    if (lat > LIMIT_MS) late++;
    spreadWorst = Math.max(spreadWorst, rec.at - firstSeen.get(s));
  }
}
latencies.sort((a, b) => a - b);
const pct = (p) => latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] ?? 0;
const dupes = clients.reduce((s, c) => s + c.dupes, 0);

console.log(`Balls bowled during the run: ${seqs.length} (seq ${seqs[0]}..${seqs.at(-1)})`);
console.log(`Missing deliveries (client x ball): ${missing}`);
console.log(`Duplicate deliveries: ${dupes}`);
console.log(`Latency from the ball being stored, steady clients: p50=${pct(0.5).toFixed(0)}ms p95=${pct(0.95).toFixed(0)}ms worst=${worst.toFixed(0)}ms`);
console.log(`Slowest client vs fastest client for one ball: ${spreadWorst.toFixed(0)}ms`);
console.log(`Deliveries over ${LIMIT_MS}ms: ${late}`);
console.log(`Reconnecting clients: ${clients.filter((c) => c.drops).length}, connection errors: ${clients.reduce((s, c) => s + c.errors.length, 0)}`);

const pass = seqs.length >= 3 && missing === 0 && late === 0 && dupes === 0;
console.log(pass ? 'PASS' : 'FAIL');
process.exit(pass ? 0 : 1);
