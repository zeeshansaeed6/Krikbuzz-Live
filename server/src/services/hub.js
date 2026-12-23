import { WebSocketServer } from 'ws';
import { ballStream as dbBallStream, isKnownMatch } from './matchService.js';
import { createMemoryBus } from './bus.js';

const MAX_BACKLOG_BYTES = 1_000_000; // a live client this far behind on receiving is dropped; it reconnects and catches up
const REPLAY_ACK_EVERY = 200; // a replay waits for the socket to take what it has been given after this many balls
const MAX_LIVE_BUFFER = 2000; // live balls held back for one client while it replays; past this they are read from the database instead
const PING_MS = 25000;

export function createHub({ streamBalls = dbBallStream, bus = createMemoryBus() } = {}) {
  const rooms = new Map(); // matchId -> Set of clients
  const wss = new WebSocketServer({ noServer: true });

  let draining = false;
  const roomOf = (matchId) => rooms.get(matchId) || rooms.set(matchId, new Set()).get(matchId);

  // Send to every socket on THIS instance. Serialise once, then write the same string to each.
  function deliverLocal({ matchId, message }) {
    const text = JSON.stringify(message);
    for (const c of rooms.get(matchId) || []) {
      if (message.type !== 'ball') deliver(c, text);
      else if (c.replaying) {
        // Held back until the replay is done. If the replay is very slow this stops growing and the replay reads the rest from the database.
        if (c.buffer.length < MAX_LIVE_BUFFER) c.buffer.push(message);
        else c.overflow = true;
      } else if (message.seq <= c.lastSent) continue; // already has it (two instances can pass on the same ball)
      else if (c.lastSent && message.seq > c.lastSent + 1) {
        // A ball is missing (bowled on an instance this one did not hear from): send the missing ones from the database first.
        c.replaying = true;
        c.buffer = [message];
        runReplay(c);
      } else {
        c.lastSent = message.seq;
        deliver(c, text);
      }
    }
  }

  bus.subscribe(deliverLocal);
  // Publishing goes through the bus so fans on other instances get it too.
  const broadcast = (matchId, message) => bus.publish({ matchId, message });

  function deliver(c, text) {
    if (c.ws.readyState !== 1) return;
    if (c.ws.bufferedAmount > MAX_BACKLOG_BYTES) return c.ws.terminate(); // too slow; it will reconnect and catch up
    c.ws.send(text);
  }

  const sendBall = (c, ball) => {
    if (ball.seq <= c.lastSent) return; // never send a ball twice
    c.lastSent = ball.seq;
    deliver(c, JSON.stringify(ball));
  };

  // The reconnect algorithm. Order matters:
  //  1. join the room first, so every new live ball is caught in `buffer`
  //  2. stream every stored ball after `since`, waiting for the socket now and then so a slow client never makes us hold the history
  //  3. flush the buffer, then go live. Nothing awaits between the flush and going live.
  //     If the buffer overflowed or has a gap, read the database again from the last ball sent and repeat.
  // There is no limit on how far back `since` can be: one connection receives every ball after it, in order.
  const flushed = (ws, text) => new Promise((resolve, reject) => ws.send(text, (err) => (err ? reject(err) : resolve())));

  async function streamStored(c) {
    let sent = 0;
    for await (const ball of streamBalls(c.matchId, c.lastSent)) {
      if (c.ws.readyState !== 1) return; // client left: stop reading, the generator closes its cursor
      if (ball.seq <= c.lastSent) continue;
      c.lastSent = ball.seq;
      const text = JSON.stringify({ type: 'ball', ...ball });
      if (++sent % REPLAY_ACK_EVERY === 0) await flushed(c.ws, text);
      else c.ws.send(text);
    }
  }

  async function replay(c) {
    for (;;) {
      await streamStored(c);
      if (c.ws.readyState !== 1) return;
      const held = c.buffer.sort((a, b) => a.seq - b.seq).filter((m) => m.seq > c.lastSent);
      const complete = !c.overflow && held.every((m, i) => m.seq === c.lastSent + 1 + i);
      c.buffer = [];
      c.overflow = false;
      if (complete) {
        for (const m of held) sendBall(c, m);
        c.replaying = false;
        break;
      }
    }
    deliver(c, JSON.stringify({ type: 'synced', lastSeq: c.lastSent }));
  }

  async function onConnection(ws, req) {
    const url = new URL(req.url, 'http://x');
    const matchId = url.searchParams.get('matchId');
    if (!isKnownMatch(matchId)) return ws.close(4404, 'Unknown match');

    const sinceParam = url.searchParams.get('since');
    const since = sinceParam === null ? null : Number(sinceParam);
    if (since !== null && (!Number.isInteger(since) || since < 0)) return ws.close(4400, 'Bad since');

    const c = { ws, matchId, buffer: [], overflow: false, replaying: since !== null, lastSent: since ?? 0, alive: true };
    ws.on('pong', () => (c.alive = true));
    ws.on('error', () => {});
    ws.on('close', () => roomOf(matchId).delete(c));
    roomOf(matchId).add(c);

    if (since === null) return deliver(c, JSON.stringify({ type: 'synced', lastSeq: null })); // live only
    await runReplay(c);
  }

  async function runReplay(c) {
    try {
      await replay(c);
    } catch (err) {
      console.error('replay failed:', err.message);
      c.ws.close(1011, 'Replay failed'); // client reconnects with its last seq and tries again
    }
  }
  wss.on('connection', onConnection);

  // Dead connections (phone lost network) are found with ping/pong and cleaned up.
  const pinger = setInterval(() => {
    for (const room of rooms.values())
      for (const c of room) {
        if (!c.alive) { c.ws.terminate(); continue; }
        c.alive = false;
        c.ws.ping();
      }
  }, PING_MS);
  pinger.unref();

  return {
    broadcast,
    clientCount: (matchId) => rooms.get(matchId)?.size ?? 0,
    // Hook into the HTTP server: only /ws upgrades are accepted.
    attach(server) {
      server.on('upgrade', (req, socket, head) => {
        if (draining || new URL(req.url, 'http://x').pathname !== '/ws') return socket.destroy();
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
      });
    },
    // Server shutting down: refuse new sockets and ask every fan to reconnect now (1012 = service restart).
    // The fan's next connection lands on another instance and replays from its last seq.
    drain() {
      draining = true;
      for (const room of rooms.values()) for (const c of room) c.ws.close(1012, 'Server restarting');
    },
    close() {
      clearInterval(pinger);
      for (const room of rooms.values()) for (const c of room) c.ws.terminate();
      wss.close();
    },
  };
}
