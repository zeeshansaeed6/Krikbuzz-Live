import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { AuthForm, inputClass, primaryButton } from './AuthForm.jsx';

export function ChatTab({ matchId = 'demo', events }) {
  const { token, user } = useAuth();
  const [history, setHistory] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    api(`/matches/${matchId}/chat`).then((d) => setHistory(d.messages)).catch((e) => { setError(e.message); setHistory([]); });
  }, [matchId]);

  // History plus anything pushed over the socket, without duplicates.
  const messages = useMemo(() => {
    const seen = new Set((history || []).map((m) => m.id));
    return [...(history || []), ...events.filter((e) => e.type === 'chat' && !seen.has(e.message.id)).map((e) => e.message)];
  }, [history, events]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await api(`/matches/${matchId}/chat`, { method: 'POST', token, body: { text } });
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Fan chat" className="panel flex h-[calc(100dvh-14rem)] min-h-80 flex-col lg:h-[32rem]">
      <div role="log" aria-live="polite" aria-label="Chat messages" className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {history === null ? (
          <div className="space-y-2" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-9" />)}</div>
        ) : messages.length === 0 ? (
          <p className="py-6 text-center text-[14px] text-ink-3">No messages yet.</p>
        ) : (
          messages.map((m) => (
            <p key={m.id} className="text-[14px]">
              <b className={`mr-1.5 ${m.userId === user?.id ? 'text-field' : 'text-ink'}`}>{m.name}</b>
              <span className="break-words text-ink-2">{m.text}</span>
            </p>
          ))
        )}
        <div ref={endRef} />
      </div>

      {token ? (
        <form onSubmit={send} className="border-t border-rule p-3">
          {error && <p role="alert" className="mb-2 text-[14px] text-leather">{error}</p>}
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="chat-text">Message</label>
            <input id="chat-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={280} autoComplete="off" placeholder="Write a message" className={`${inputClass} min-w-0 flex-1`} />
            <button disabled={busy || !text.trim()} className={primaryButton}>Send</button>
          </div>
        </form>
      ) : (
        <div className="border-t border-rule p-3"><AuthForm reason="Log in to send messages." /></div>
      )}
    </section>
  );
}
