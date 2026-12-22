import { WebSocketServer } from 'ws';
import { ballsSince as dbBallsSince, isKnownMatch } from './matchService.js';
import { createMemoryBus } from './bus.js';

const MAX_REPLAY = 20000; // a client further behind than this reloads the snapshot instead
const MAX_BACKLOG_BYTES = 1_000_000; // a client this far behind on receiving is dropped
const PING_MS = 25000;

export function createHub({ fetchBallsSince = dbBallsSince, bus = createMemoryBus() } = {}) {
  const rooms = new Map(); // matchId -> Set of clients
  const wss = new WebSocketServer({ noServer: true });

  const roomOf = (matchId) => rooms.get(matchId) || rooms.set(matchId, new Set()).get(matchId);

  // Send to every socket on THIS instance. Serialise once, then write the same string to each.
  function deliverLocal({ matchId, message }) {
    const text = JSON.stringify(message);
    for (const c of rooms.get(matchId) || []) {
      if (message.type === 'ball' && c.replaying) c.buffer.push(message); // held back until replay is done
      else deliver(c, text);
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
  //  2. send the stored balls after `since`
  //  3. flush the buffer, skipping seq already sent, then go live (no await between flush and going live)
  async function replay(c, since) {
    let cursor = since;
    let sent = 0;
    while (true) {
      const page = await fetchBallsSince(c.matchId, cursor);
      for (const b of page) sendBall(c, { type: 'ball', ...b });
      sent += page.length;
      if (!page.length || page.length < 5000) break;
      cursor = page.at(-1).seq;
      if (sent >= MAX_REPLAY) {
        deliver(c, JSON.stringify({ type: 'resync' }));
        break;
      }
    }
    for (const m of c.buffer.sort((a, b) => a.seq - b.seq)) sendBall(c, m);
    c.buffer = [];
    c.replaying = false;
    deliver(c, JSON.stringify({ type: 'synced', lastSeq: c.lastSent }));
  }

  async function onConnection(ws, req) {
    const url = new URL(req.url, 'http://x');
    const matchId = url.searchParams.get('matchId');
    if (!isKnownMatch(matchId)) return ws.close(4404, 'Unknown match');

    const sinceParam = url.searchParams.get('since');
    const since = sinceParam === null ? null : Number(sinceParam);
    if (since !== null && (!Number.isInteger(since) || since < 0)) return ws.close(4400, 'Bad since');

    const c = { ws, matchId, buffer: [], replaying: since !== null, lastSent: since ?? 0, alive: true };
    ws.on('pong', () => (c.alive = true));
    ws.on('error', () => {});
    ws.on('close', () => roomOf(matchId).delete(c));
    roomOf(matchId).add(c);

    if (since === null) return deliver(c, JSON.stringify({ type: 'synced', lastSeq: null })); // live only
    try {
      await replay(c, since);
    } catch (err) {
      console.error('replay failed:', err.message);
      ws.close(1011, 'Replay failed'); // client reconnects with its last seq and tries again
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
        if (new URL(req.url, 'http://x').pathname !== '/ws') return socket.destroy();
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
      });
    },
    close() {
      clearInterval(pinger);
      for (const room of rooms.values()) for (const c of room) c.ws.terminate();
      wss.close();
    },
  };
}
