import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from './api';
import { WS_URL } from './config';

// Loads the scorecard, then keeps it live. A WebSocket tells us when something happened and we
// fetch the scorecard again, so the numbers always come from the server's own working.
// status: 'loading' | 'live' | 'reconnecting' | 'error'
export function useMatch() {
  const [snap, setSnap] = useState(null);
  const [info, setInfo] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [events, setEvents] = useState([]);
  const lastSeq = useRef(0);
  const ws = useRef(null);
  const timers = useRef({ reload: null, retry: null, attempt: 0 });
  const closed = useRef(false);

  const load = useCallback(async () => {
    const s = await api('/matches/demo/scorecard');
    lastSeq.current = s.lastSeq;
    setSnap(s);
    setInfo(s.match);
    return s;
  }, []);

  const soon = useCallback(() => {
    clearTimeout(timers.current.reload);
    timers.current.reload = setTimeout(() => load().catch(() => {}), 120);
  }, [load]);

  const connect = useCallback(() => {
    if (closed.current) return;
    const socket = new WebSocket(`${WS_URL}/ws?matchId=demo&since=${lastSeq.current}`);
    ws.current = socket;
    socket.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'synced') { timers.current.attempt = 0; setStatus('live'); }
      else if (msg.type === 'ball' || msg.type === 'commentary' || msg.type === 'summary') soon();
      else setEvents((prev) => [...prev.slice(-49), msg]);
    };
    socket.onclose = (e) => {
      if (closed.current) return;
      setStatus('reconnecting');
      // 1012: the server is restarting and another one is ready; the random part spreads fans over a second.
      const wait = e.code === 1012 ? 250 + Math.floor(Math.random() * 750) : Math.min(1000 * 2 ** timers.current.attempt++, 8000);
      timers.current.retry = setTimeout(async () => {
        try { await load(); } catch { /* still offline, try again next time */ }
        connect();
      }, wait);
    };
  }, [load, soon]);

  useEffect(() => {
    closed.current = false;
    load().then(connect).catch((e) => { setError(e.message); setStatus('error'); });
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') load().catch(() => {}); });
    return () => {
      closed.current = true;
      sub.remove();
      clearTimeout(timers.current.reload);
      clearTimeout(timers.current.retry);
      ws.current?.close();
    };
  }, [load, connect]);

  const retry = useCallback(() => {
    setStatus('loading');
    setError('');
    load().then(connect).catch((e) => { setError(e.message); setStatus('error'); });
  }, [load, connect]);

  return { snap, info, status, error, events, retry };
}
