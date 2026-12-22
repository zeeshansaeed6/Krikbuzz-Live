import { useCallback, useEffect, useState } from 'react';
import { CheckDraw } from './motionFx.jsx';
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
  // Legal balls left before the next over begins, when the open over is in the same innings.
  const ballsLeft = last && next && next.innings === last.innings && !last.inningsEnd ? (6 - (last.totalLegalBalls % 6)) % 6 : null;
  const already = next && mine.predictions.find((p) => p.innings === next.innings && p.over === next.over && p.loop === next.loop);

  return (
    <div className="space-y-3">
      {!token ? (
        <AuthForm reason="You need an account to predict and to see your points." />
      ) : (
        <section aria-label="Predict the next over" className="panel p-4">
          <h2 className="text-[21px] font-bold leading-tight">Runs in the next over</h2>
          {!mine ? (
            <div className="skeleton mt-3 h-20" aria-label="Loading" />
          ) : !next ? (
            <p className="mt-1 text-[14px] text-ink-3">This is the last over of the match. Predictions open again when the next match starts.</p>
          ) : (
            <>
              <p className="mt-0.5 text-[14px] text-ink-3">
                Innings {next.innings}, over {next.over}. {already ? <span className="inline-flex items-center gap-1.5 font-semibold text-field"><CheckDraw className="h-5 w-5" />You picked {already.bucket}.</span> : 'Closes when its first ball is bowled.'}
              </p>
              {ballsLeft !== null && !already && (
                <p className="mt-0.5 text-[13px] font-medium text-field">
                  {ballsLeft === 0 ? 'The next ball starts this over.' : `${ballsLeft} ball${ballsLeft === 1 ? '' : 's'} left in the current over.`}
                </p>
              )}
              <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Runs in the over">
                {BUCKETS.map((b) => {
                  const chosen = already?.bucket === b;
                  return (
                    <button
                      key={b}
                      onClick={() => pick(b)}
                      disabled={busy || !!already}
                      aria-pressed={chosen}
                      className={`num h-16 rounded-md border text-[24px] font-semibold disabled:cursor-not-allowed ${
                        chosen ? 'border-field bg-field text-white' : already ? 'border-rule bg-ground text-ink-3' : 'border-rule-strong bg-paper hover:border-field hover:text-field'
                      }`}
                    >
                      {b}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[13px] text-ink-3">10 points for the right range, 3 for the range next to it. One pick per over.</p>
            </>
          )}
          {error && <p role="alert" className="mt-2 text-[14px] text-leather">{error}</p>}
        </section>
      )}

      {token && mine?.predictions.length > 0 && (
        <section aria-label="Your predictions" className="panel">
          <h2 className="border-b border-rule px-4 py-2.5 text-[21px] font-bold leading-tight">Your predictions</h2>
          <ul>
            {mine.predictions.map((p) => (
              <li key={`${p.loop}-${p.innings}-${p.over}`} className="flex items-center justify-between gap-2 border-b border-rule px-4 py-2 text-[14px] last:border-0">
                <span>Innings {p.innings}, over {p.over}: <b className="num">{p.bucket}</b></span>
                {p.status === 'scored'
                  ? <span className={`num ${p.points ? 'font-semibold text-field' : 'text-ink-3'}`}>{p.actualRuns} runs, +{p.points}</span>
                  : <span className="text-ink-3">Not scored yet</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Leaderboard rows={board || []} me={user?.id} loading={board === null} />
    </div>
  );
}
