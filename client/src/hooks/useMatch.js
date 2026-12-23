import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { deriveMatch } from '@shared/score.js';

const MATCH_ID = 'demo';
// 1012: the server is restarting and another one is ready, so come back almost at once. The random part
// spreads thousands of fans over a second instead of all reconnecting in the same instant.
const reconnectDelay = (code, attempt) => (code === 1012 ? 250 + Math.floor(Math.random() * 750) : Math.min(1000 * 2 ** attempt, 8000));
const wsUrl = (since) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?matchId=${MATCH_ID}&since=${since}`;

// Loads the scorecard once, then keeps it live over a WebSocket.
// status: 'loading' | 'live' | 'reconnecting' | 'error'
export function useMatch() {
  const [snapshot, setSnapshot] = useState(null);
  const [balls, setBalls] = useState([]); // balls of the current match run, oldest first
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [summaries, setSummaries] = useState([]);
  const [commentary, setCommentary] = useState({}); // seq -> line, arrives after the ball itself
  const [events, setEvents] = useState([]); // extra live messages (commentary, chat...) for other tabs
  const lastSeq = useRef(0);
  const socket = useRef(null);
  const retry = useRef({ timer: null, attempt: 0 });
  const closed = useRef(false);
  const needSnapshot = useRef(false); // set when replay cannot be trusted (gap or resync)

  const loadSnapshot = useCallback(async () => {
    const snap = await api(`/matches/${MATCH_ID}/scorecard`);
    lastSeq.current = snap.lastSeq;
    setSnapshot(snap);
    setBalls(snap.balls);
    setSummaries(snap.summaries || []);
    return snap;
  }, []);

  const addBall = useCallback((ball) => {
    if (ball.seq <= lastSeq.current) return; // already have it
    if (ball.seq > lastSeq.current + 1) {
      // A gap should not happen (the server replays), but if it does, start again from a fresh snapshot.
      needSnapshot.current = true;
      socket.current?.close();
      return;
    }
    lastSeq.current = ball.seq;
    const { type, ...clean } = ball;
    setBalls((prev) => (prev.length && prev[prev.length - 1].loop !== clean.loop ? [clean] : [...prev, clean]));
  }, []);

  const connect = useCallback(() => {
    if (closed.current) return;
    const ws = new WebSocket(wsUrl(lastSeq.current)); // always reconnect with the last seq we have
    socket.current = ws;
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'ball') addBall(msg);
      else if (msg.type === 'summary') setSummaries((prev) => [...prev.filter((x) => !(x.loop === msg.summary.loop && x.innings === msg.summary.innings)), msg.summary]);
      else if (msg.type === 'commentary') setCommentary((prev) => ({ ...prev, [msg.seq]: msg.text }));
      else if (msg.type === 'synced') { retry.current.attempt = 0; setStatus('live'); }
      else if (msg.type === 'resync') { needSnapshot.current = true; ws.close(); }
      else setEvents((prev) => [...prev.slice(-99), msg]);
    };
    ws.onclose = async (e) => {
      if (closed.current) return;
      setStatus('reconnecting');
      const wait = reconnectDelay(e.code, retry.current.attempt++);
      retry.current.timer = setTimeout(async () => {
        // Normally the server replays what we missed (we send our last seq). Only a gap or "resync" needs a fresh snapshot.
        if (needSnapshot.current) {
          try { await loadSnapshot(); needSnapshot.current = false; } catch { /* offline: try again next time */ }
        }
        connect();
      }, wait);
    };
  }, [addBall, loadSnapshot]);

  useEffect(() => {
    closed.current = false;
    loadSnapshot().then(connect).catch((e) => { setError(e.message); setStatus('error'); });
    return () => {
      closed.current = true;
      clearTimeout(retry.current.timer);
      socket.current?.close();
    };
  }, [loadSnapshot, connect]);

  const reload = () => { setStatus('loading'); setError(''); loadSnapshot().then(connect).catch((e) => { setError(e.message); setStatus('error'); }); };

  const match = useMemo(
    () => (snapshot ? deriveMatch(balls, snapshot.match.teams, snapshot.match.oversPerInnings) : null),
    [balls, snapshot]
  );

  // Commentary can arrive before or after its ball is on screen, so it is merged at render time.
  const withCommentary = useMemo(() => balls.map((b) => (b.commentary || !commentary[b.seq] ? b : { ...b, commentary: commentary[b.seq] })), [balls, commentary]);

  const loop = balls[balls.length - 1]?.loop;
  const loopSummaries = useMemo(() => summaries.filter((x) => x.loop === loop).sort((a, b) => a.innings - b.innings), [summaries, loop]);

  return { info: snapshot?.match, match, summaries: loopSummaries, balls: withCommentary, status, error, events, reload };
}
