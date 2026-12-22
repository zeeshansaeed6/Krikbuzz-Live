import { useRef, useState, useEffect } from 'react';
import { ScrambleText } from './motionFx.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { inputClass, primaryButton } from './AuthForm.jsx';

// Voice uses the browser's own speech recognition and speech synthesis (Chrome, Edge, Safari).
const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

const SUGGESTIONS = ['Which teams are playing?', 'Who is batting?', 'What is the score?', 'Who is the top scorer?', 'How many sixes so far?', 'How many balls are left?', 'What is a googly?', 'Explain the LBW rule'];

// The voice endpoint takes up to 300 characters, so cut at a sentence end.
const spoken = (text) => {
  if (text.length <= 300) return text;
  const cut = text.slice(0, 300);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.'));
  return end > 60 ? cut.slice(0, end + 1) : cut;
};

export function AskTab({ matchId = 'demo' }) {
  const { user } = useAuth();
  const [question, setQuestion] = useState('');
  const [thread, setThread] = useState([]); // { question, answer?, error? }
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const endRef = useRef(null);
  const audioRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [thread]);

  // Try the server voice first. Any failure falls back to the browser's own voice.
  async function say(text) {
    audioRef.current?.pause();
    speechSynthesis?.cancel();
    try {
      const res = await fetch('/api/voice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!res.ok) throw new Error('no server voice');
      const audio = new Audio(URL.createObjectURL(await res.blob()));
      audioRef.current = audio;
      await audio.play();
    } catch {
      if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    }
  }

  async function ask(q) {
    const text = q.trim();
    if (!text || busy) return;
    setBusy(true);
    setQuestion('');
    setThread((t) => [...t, { question: text }]);
    try {
      const { answer, source } = await api(`/matches/${matchId}/ask`, { method: 'POST', body: { question: text } });
      setThread((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, answer, general: source === 'cricket-ai' } : x)));
      if (speak) say(spoken(answer));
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
    <section aria-label="Ask the match" className="panel flex h-[calc(100dvh-14rem)] min-h-80 flex-col lg:h-[32rem]">
      <div role="log" aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {thread.length === 0 ? (
          <div>
            <p className="text-[14px] text-ink-3">Answers come from the balls recorded in this match.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}><button onClick={() => ask(s)} className="rounded-md border border-rule-strong px-3 py-1.5 text-[14px] hover:border-field hover:text-field">{s}</button></li>
              ))}
            </ul>
          </div>
        ) : (
          thread.map((t, i) => (
            <div key={i}>
              <p className="text-[14px] font-semibold">{t.question}</p>
              {t.answer ? (
                <>
                  <p className="mt-0.5 text-[14px] text-ink-2"><ScrambleText text={t.answer} animate={i === thread.length - 1} /></p>
                  {t.general && <p className="mt-1 text-[12px] text-ink-3">General cricket knowledge, not from this match's data.</p>}
                </>
              )
                : t.error ? <p role="alert" className="mt-0.5 text-[14px] text-leather-ink">{t.error}</p>
                : <div className="skeleton mt-1.5 h-4 w-48" aria-label="Working on it" />}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="flex gap-2 border-t border-rule p-3">
        <label htmlFor="ask-q" className="sr-only">Your question</label>
        <input id="ask-q" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} autoComplete="off" placeholder="Ask a question" className={`${inputClass} min-w-0 flex-1`} />
        {Recognition && (
          <button type="button" onClick={listen} disabled={listening || busy} aria-pressed={listening} aria-label="Ask by voice"
            className={`h-10 rounded-md border px-3 text-[14px] font-medium disabled:opacity-60 ${listening ? 'border-leather text-leather-ink' : 'border-rule-strong hover:border-field hover:text-field'}`}>
            {listening ? 'Listening' : 'Voice'}
          </button>
        )}
        <button disabled={busy || !question.trim()} className={primaryButton}>Ask</button>
      </form>
      {(voiceError || (Recognition && 'speechSynthesis' in window)) && (
        <div className="flex items-center justify-between gap-3 px-4 pb-3 text-[13px] text-ink-3">
          {voiceError ? <p role="alert" className="text-leather-ink">{voiceError}</p> : <span />}
          {'speechSynthesis' in window && (
            <label className="flex items-center gap-2"><input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} className="accent-field" /> Read answers aloud</label>
          )}
        </div>
      )}
    </section>
  );
}
