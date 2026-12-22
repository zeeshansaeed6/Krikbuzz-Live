import { useRef, useState, useEffect } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';

// Voice uses the browser's own speech recognition and speech synthesis (Chrome, Edge, Safari). No audio leaves the browser code we wrote.
const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

const SUGGESTIONS = ['Who is the top scorer?', 'How many sixes so far?', "What's the run rate?", 'Who took the most wickets?', 'How many wides?'];

export function AskTab({ matchId = 'demo' }) {
  const { token } = useAuth();
  const [question, setQuestion] = useState('');
  const [thread, setThread] = useState([]); // { question, answer?, error? }
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [thread]);

  async function ask(q) {
    const text = q.trim();
    if (!text || busy) return;
    setBusy(true);
    setQuestion('');
    setThread((t) => [...t, { question: text }]);
    try {
      const { answer } = await api(`/matches/${matchId}/ask`, { method: 'POST', token, body: { question: text } });
      setThread((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, answer } : x)));
      if (speak && 'speechSynthesis' in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(answer)); }
    } catch (e) {
      setThread((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, error: e.message } : x)));
    } finally {
      setBusy(false);
    }
  }

  function listen() {
    setVoiceError('');
    const rec = new Recognition();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onresult = (e) => ask(e.results[0][0].transcript);
    rec.onerror = (e) => setVoiceError(e.error === 'not-allowed' ? 'Allow the microphone to ask by voice.' : 'Could not hear that. Try again.');
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  }

  return (
    <section aria-label="Ask the match" className="flex h-[calc(100dvh-13rem)] min-h-80 flex-col rounded-card border border-line bg-surface lg:h-[32rem]">
      <div role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-3">
        {thread.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-sm text-muted">Ask anything the scorecard can answer. Answers come straight from the recorded balls.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => ask(s)} className="rounded-full border border-line bg-raised px-3 py-1.5 text-sm transition hover:border-accent active:scale-95">{s}</button>
              ))}
            </div>
          </div>
        ) : (
          thread.map((t, i) => (
            <div key={i} className="space-y-1.5">
              <p className="ml-auto w-fit max-w-[85%] rounded-xl bg-accent/15 px-3 py-1.5 text-sm">{t.question}</p>
              {t.answer ? <p className="max-w-[90%] rounded-xl bg-raised px-3 py-2 text-sm">{t.answer}</p>
                : t.error ? <p role="alert" className="max-w-[90%] rounded-xl border border-wicket/50 px-3 py-2 text-sm text-wicket">{t.error}</p>
                : <div className="skeleton h-9 w-40" aria-label="Thinking" />}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="flex gap-2 border-t border-line p-3">
        <label htmlFor="ask-q" className="sr-only">Your question</label>
        <input id="ask-q" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} autoComplete="off" placeholder="Ask about the match"
          className="min-w-0 flex-1 rounded-lg border border-line bg-night px-3 py-2.5 text-ink placeholder:text-muted/70 focus-visible:border-accent" />
        {Recognition && (
          <button type="button" onClick={listen} disabled={listening || busy} aria-pressed={listening} aria-label="Ask by voice"
            className={`rounded-lg border px-3 transition active:scale-95 disabled:opacity-60 ${listening ? 'border-wicket text-wicket' : 'border-line text-ink hover:border-accent'}`}>
            {listening ? 'Listening…' : 'Mic'}
          </button>
        )}
        <button disabled={busy || !question.trim()} className="rounded-lg bg-accent px-4 font-semibold text-night transition active:scale-95 disabled:opacity-50">Ask</button>
      </form>
      {(voiceError || Recognition) && (
        <div className="flex items-center justify-between gap-3 px-3 pb-3 text-xs text-muted">
          {voiceError ? <p role="alert" className="text-wicket">{voiceError}</p> : <span />}
          {'speechSynthesis' in window && (
            <label className="flex items-center gap-2"><input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} /> Read answers aloud</label>
          )}
        </div>
      )}
    </section>
  );
}
