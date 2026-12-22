import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { AuthForm } from './AuthForm.jsx';
import { Leaderboard } from './Leaderboard.jsx';

const BUCKETS = ['0-5', '6-10', '11+'];

export function PredictTab({ matchId = 'demo', balls, events }) {
  const { token, user } = useAuth();
  const [mine, setMine] = useState(null);
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const last = balls[balls.length - 1];

  const loadMine = useCallback(() => token && api(`/matches/${matchId}/predictions/mine`, { token }).then(setMine).catch((e) => setError(e.message)), [token, matchId]);
  const loadBoard = useCallback(() => api(`/matches/${matchId}/leaderboard`).then((d) => setBoard(d.leaderboard)).catch(() => setBoard([])), [matchId]);

  useEffect(() => { loadBoard(); }, [loadBoard]);
  // The open over changes whenever a new over starts, so look again then.
  useEffect(() => { loadMine(); }, [loadMine, last?.loop, last?.innings, last?.over]);
  // A pushed leaderboard also means some over was just scored.
  const pushed = [...events].reverse().find((e) => e.type === 'leaderboard');
  useEffect(() => { if (pushed) { setBoard(pushed.leaderboard); loadMine(); } }, [pushed, loadMine]);

  async function pick(bucket) {
    setBusy(true);
    setError('');
    try {
      await api(`/matches/${matchId}/predictions`, { method: 'POST', token, body: { innings: mine.next.innings, over: mine.next.over, bucket } });
      await loadMine();
    } catch (e) {
      setError(e.message);
      loadMine();
    } finally {
      setBusy(false);
    }
  }

  const next = mine?.next;
  const already = next && mine.predictions.find((p) => p.innings === next.innings && p.over === next.over && p.loop === next.loop);

  return (
    <div className="space-y-3">
      {!token ? (
        <AuthForm reason="Log in to predict how many runs the next over will bring." />
      ) : (
        <section aria-label="Predict the next over" className="rounded-card border border-line bg-surface p-4">
          <h2 className="text-lg font-semibold">Predict the next over</h2>
          {!mine ? (
            <div className="skeleton mt-3 h-24" aria-label="Loading" />
          ) : !next ? (
            <p className="mt-2 text-sm text-muted">The last over is being bowled. The next one opens in a moment.</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">Innings {next.innings}, over {next.over}. {already ? 'Locked in.' : 'Open until its first ball is bowled.'}</p>
              <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Runs in the over">
                {BUCKETS.map((b) => (
                  <button
                    key={b}
                    onClick={() => pick(b)}
                    disabled={busy || !!already}
                    aria-pressed={already?.bucket === b}
                    className={`num rounded-xl border-2 py-5 text-3xl font-semibold transition active:scale-[0.96] disabled:cursor-not-allowed ${
                      already?.bucket === b ? 'border-accent bg-accent text-night' : already ? 'border-line bg-night text-muted' : 'border-line bg-raised text-ink hover:border-accent'
                    }`}
                  >
                    {b}
                    <span className="block font-sans text-xs font-normal opacity-80">runs</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">10 points for the right bucket, 3 for the one next to it.</p>
            </>
          )}
          {error && <p role="alert" className="mt-2 text-sm text-wicket">{error}</p>}
        </section>
      )}

      {token && mine?.predictions.length > 0 && (
        <section aria-label="Your predictions" className="rounded-card border border-line bg-surface p-3">
          <h2 className="mb-2 text-lg font-semibold">Your predictions</h2>
          <ul className="space-y-1.5 text-sm">
            {mine.predictions.map((p) => (
              <li key={`${p.loop}-${p.innings}-${p.over}`} className="flex items-center justify-between gap-2">
                <span>Innings {p.innings}, over {p.over}: <b className="num">{p.bucket}</b></span>
                {p.status === 'scored'
                  ? <span className={p.points ? 'text-ok' : 'text-muted'}>{p.actualRuns} runs · +{p.points}</span>
                  : <span className="text-muted">waiting for the over</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Leaderboard rows={board || []} me={user?.id} loading={board === null} />
    </div>
  );
}
