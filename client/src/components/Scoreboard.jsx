import { currentOverBalls } from '@shared/score.js';
import { BallCircle } from './BallCircle.jsx';

export function ScoreboardSkeleton() {
  return (
    <div className="rounded-card border border-line bg-surface p-4" aria-hidden="true">
      <div className="skeleton h-4 w-32" />
      <div className="skeleton mt-4 h-16 w-48" />
      <div className="skeleton mt-4 h-9 w-full" />
    </div>
  );
}

export function Scoreboard({ info, match }) {
  const idx = match.innings.length - 1;
  if (idx < 0) return <EmptyBoard info={info} />;
  const inn = match.innings[idx];
  const teamName = info.teams[inn.innings - 1].name;
  const thisOver = currentOverBalls(match.inningsBalls[idx]);
  const last = thisOver[thisOver.length - 1];

  return (
    <section aria-label="Scoreboard" className="rounded-card border border-line bg-surface p-4 shadow-lg shadow-black/30">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>{info.title}</span>
        <span className="flex items-center gap-1.5 font-medium text-accent">
          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" /> LIVE
        </span>
      </div>

      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <p className="text-base font-semibold text-ink">{teamName} <span className="font-normal text-muted">· innings {inn.innings}</span></p>
          <p className="num text-6xl font-bold leading-none tracking-tight text-ink" aria-live="polite" aria-atomic="true">
            {inn.runs}<span className="text-muted">/</span>{inn.wickets}
          </p>
        </div>
        <dl className="num grid grid-cols-2 gap-x-5 text-right text-ink">
          <div><dt className="text-xs font-sans text-muted">Overs</dt><dd className="text-2xl font-semibold">{inn.overs}<span className="text-base text-muted">/{info.oversPerInnings}</span></dd></div>
          <div><dt className="text-xs font-sans text-muted">Run rate</dt><dd className="text-2xl font-semibold">{inn.runRate.toFixed(2)}</dd></div>
        </dl>
      </div>

      <p className="mt-3 min-h-5 text-sm text-ink" aria-live="polite">
        {match.result ?? (match.chase
          ? `Need ${match.chase.need} from ${match.chase.ballsLeft} ball${match.chase.ballsLeft === 1 ? '' : 's'} · required rate ${match.chase.requiredRate.toFixed(2)}`
          : match.target ? `Target ${match.target}` : 'First innings')}
      </p>

      <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1" aria-label="This over">
        <span className="shrink-0 text-xs text-muted">Over {last ? last.over : 1}</span>
        {thisOver.map((b) => <BallCircle key={b.seq} ball={b} size="lg" fresh={b.seq === last.seq} />)}
      </div>
    </section>
  );
}

function EmptyBoard({ info }) {
  return (
    <section aria-label="Scoreboard" className="rounded-card border border-line bg-surface p-6 text-center">
      <p className="text-lg font-semibold">{info.title}</p>
      <p className="mt-1 text-muted">The first ball is about to be bowled.</p>
    </section>
  );
}
