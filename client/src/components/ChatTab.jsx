import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { AuthForm } from './AuthForm.jsx';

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
    <section aria-label="Fan chat" className="flex h-[calc(100dvh-13rem)] min-h-80 flex-col rounded-card border border-line bg-surface lg:h-[32rem]">
      <div role="log" aria-live="polite" aria-label="Chat messages" className="flex-1 space-y-2 overflow-y-auto p-3">
        {history === null ? (
          <div className="space-y-2" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-10" />)}</div>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">It is quiet in here. Say something about that last over.</p>
        ) : (
          messages.map((m) => (
            <p key={m.id} className={`max-w-[90%] rounded-xl px-3 py-1.5 text-sm ${m.userId === user?.id ? 'ml-auto bg-accent/15' : 'bg-raised'}`}>
              <b className="mr-1.5 text-accent">{m.name}</b>
              <span className="break-words">{m.text}</span>
            </p>
          ))
        )}
        <div ref={endRef} />
      </div>

      {token ? (
        <form onSubmit={send} className="border-t border-line p-3">
          {error && <p role="alert" className="mb-2 text-sm text-wicket">{error}</p>}
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="chat-text">Message</label>
            <input id="chat-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={280} autoComplete="off" placeholder="Say something about the match"
              className="min-w-0 flex-1 rounded-lg border border-line bg-night px-3 py-2.5 text-ink placeholder:text-muted/70 focus-visible:border-accent" />
            <button disabled={busy || !text.trim()} className="rounded-lg bg-accent px-4 font-semibold text-night transition active:scale-95 disabled:opacity-50">Send</button>
          </div>
        </form>
      ) : (
        <div className="border-t border-line p-3"><AuthForm reason="Log in to join the chat." /></div>
      )}
    </section>
  );
}
