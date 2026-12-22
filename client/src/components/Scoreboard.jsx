import { currentOverBalls, partnership } from '@shared/score.js';
import { BallMark } from './BallMark.jsx';

export function ScoreboardSkeleton() {
  return (
    <div className="panel p-4" aria-hidden="true">
      <div className="skeleton h-4 w-40" />
      <div className="skeleton mt-4 h-14 w-44" />
      <div className="skeleton mt-4 h-10 w-full" />
    </div>
  );
}

function statusLine(match) {
  if (match.result) return match.result;
  if (match.chase) {
    const { need, ballsLeft, requiredRate } = match.chase;
    return `Need ${need} from ${ballsLeft} ball${ballsLeft === 1 ? '' : 's'}. Required rate ${requiredRate.toFixed(2)}.`;
  }
  return match.target ? `Target ${match.target}` : 'First innings';
}

export function Scoreboard({ info, match }) {
  const idx = match.innings.length - 1;
  if (idx < 0) {
    return (
      <section aria-label="Scoreboard" className="panel p-4">
        <p className="font-semibold">{info.title}</p>
        <p className="mt-1 text-ink-3">Waiting for the first ball.</p>
      </section>
    );
  }
  const inn = match.innings[idx];
  const thisOver = currentOverBalls(match.inningsBalls[idx]);
  const stand = partnership(match.inningsBalls[idx]);
  const lastBall = thisOver[thisOver.length - 1];

  return (
    <section aria-label="Scoreboard" className="panel">
      <div className="flex items-center justify-between px-4 pt-3 text-[13px] text-ink-3">
        <span>{info.title}</span>
        {match.result ? (
          <span className="font-semibold text-ink-2">Match complete</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 font-semibold text-leather">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-leather" aria-hidden="true" />
            Live
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-4 px-4 pb-3 pt-1.5">
        <div>
          <p className="text-[15px] font-semibold">
            {info.teams[inn.innings - 1].name}
            <span className="ml-2 font-normal text-ink-3">Innings {inn.innings}</span>
          </p>
          <p className="num mt-0.5 text-[56px] font-bold leading-none tracking-[-0.035em]" aria-live="polite" aria-atomic="true">
            {inn.runs}/{inn.wickets}
          </p>
        </div>
        <dl className="num grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 pb-1 text-right text-[14px]">
          <dt className="text-ink-3">Overs</dt>
          <dd className="font-semibold">{inn.overs} <span className="font-normal text-ink-3">/ {info.oversPerInnings}</span></dd>
          <dt className="text-ink-3">Run rate</dt>
          <dd className="font-semibold">{inn.runRate.toFixed(2)}</dd>
        </dl>
      </div>

      <div className="border-t border-rule px-4 py-2 text-[14px] text-ink-2" aria-live="polite">
        {idx === 1 && (
          <p className="num text-ink-3">{info.teams[0].name} {match.innings[0].runs}/{match.innings[0].wickets} ({match.innings[0].overs} overs)</p>
        )}
        <p>{statusLine(match)}</p>
        {!match.result && stand.balls > 0 && <p className="num text-ink-3">Partnership {stand.runs} ({stand.balls} ball{stand.balls === 1 ? '' : 's'})</p>}
        {match.result && <p className="text-ink-3">The next match starts in a moment.</p>}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto border-t border-rule px-4 py-2.5" aria-label="This over">
        <span className="shrink-0 pr-1 text-[13px] text-ink-3">Over {lastBall.over}</span>
        {thisOver.map((b) => <BallMark key={b.seq} ball={b} size="lg" />)}
      </div>
    </section>
  );
}
