import { currentOverBalls, partnership } from '@shared/score.js';
import { BallMark } from './BallMark.jsx';
import { TeamCrest } from './TeamCrest.jsx';

export function ScoreboardSkeleton() {
  return (
    <div className="panel p-4" aria-hidden="true">
      <div className="skeleton h-4 w-40" />
      <div className="skeleton mt-4 h-14 w-full" />
      <div className="skeleton mt-4 h-10 w-full" />
    </div>
  );
}

function statusLine(match) {
  if (match.result) return match.result;
  if (match.chase) {
    const { need, ballsLeft } = match.chase;
    return `Need ${need} from ${ballsLeft} ball${ballsLeft === 1 ? '' : 's'}`;
  }
  return match.target ? `Target ${match.target}` : 'First innings';
}

const Chip = ({ label, value, tone }) => (
  <span className={`num inline-flex items-baseline gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] ${tone === 'hot' ? 'border-leather/40 bg-leather-tint text-leather' : 'border-rule bg-ground text-ink-2'}`}>
    <span className="text-ink-3">{label}</span><b className="font-semibold">{value}</b>
  </span>
);

// One team's line: crest, name, score. The batting side is large, the other is muted.
function TeamRow({ team, index, inn, batting, started }) {
  return (
    <div className={`flex items-center gap-3 ${batting ? '' : 'opacity-80'}`}>
      <TeamCrest team={team} index={index} size={batting ? 'lg' : 'md'} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">
          {team.name}
          {batting && <span className="ml-2 rounded bg-field-tint px-1.5 py-0.5 align-middle text-[11px] font-semibold text-field">Batting</span>}
        </p>
        {started && <p className="num text-[13px] text-ink-3">{inn.overs} overs</p>}
      </div>
      {started ? (
        <p key={`${inn.runs}-${inn.wickets}`} className={`num rise font-bold tracking-[-0.03em] ${batting ? 'text-[44px] leading-none' : 'text-[26px] leading-none text-ink-2'}`} aria-live={batting ? 'polite' : 'off'} aria-atomic="true">
          {inn.runs}<span className="text-ink-3">/</span>{inn.wickets}
        </p>
      ) : (
        <p className="text-[14px] text-ink-3">Yet to bat</p>
      )}
    </div>
  );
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
  const lastBall = thisOver[thisOver.length - 1];
  const stand = partnership(match.inningsBalls[idx]);
  const totalBalls = info.oversPerInnings * 6;
  const projected = Math.round(inn.runRate * info.oversPerInnings);
  const chase = match.chase;
  const pct = (n, of) => Math.min(100, Math.max(0, (n / of) * 100));

  return (
    <section aria-label="Scoreboard" className="panel overflow-hidden">
      <div className="mown flex items-center justify-between border-b border-rule px-4 py-2 text-[13px] text-ink-3">
        <span>{info.title}</span>
        {match.result ? (
          <span className="font-semibold text-ink-2">Match complete</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-leather px-2 py-0.5 text-[12px] font-semibold text-white">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
            Live
          </span>
        )}
      </div>

      <div className="space-y-3 px-4 py-4">
        {info.teams.map((team, i) => (
          <TeamRow key={team.short} team={team} index={i} inn={match.innings[i]} batting={i === idx && !match.result} started={Boolean(match.innings[i])} />
        ))}
      </div>

      <div className="border-t border-rule px-4 py-3" aria-live="polite">
        <p className="text-[15px] font-semibold">{statusLine(match)}</p>
        {chase ? (
          <>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-rule" role="progressbar" aria-label="Runs scored towards the target" aria-valuemin={0} aria-valuemax={match.target} aria-valuenow={inn.runs}>
              <div className="bar-fill h-full rounded-full bg-team-b" style={{ width: `${pct(inn.runs, match.target)}%` }} />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Chip label="Target" value={match.target} />
              <Chip label="Run rate" value={inn.runRate.toFixed(2)} />
              <Chip label="Required" value={chase.requiredRate.toFixed(2)} tone={chase.requiredRate > inn.runRate + 2 ? 'hot' : undefined} />
              {stand.balls > 0 && <Chip label="Partnership" value={`${stand.runs} (${stand.balls})`} />}
            </div>
          </>
        ) : !match.result ? (
          <>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-rule" role="progressbar" aria-label="Balls bowled in the innings" aria-valuemin={0} aria-valuemax={totalBalls} aria-valuenow={inn.legalBalls}>
              <div className="bar-fill h-full rounded-full bg-team-a" style={{ width: `${pct(inn.legalBalls, totalBalls)}%` }} />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Chip label="Run rate" value={inn.runRate.toFixed(2)} />
              <Chip label="Projected" value={projected} />
              {stand.balls > 0 && <Chip label="Partnership" value={`${stand.runs} (${stand.balls})`} />}
            </div>
          </>
        ) : (
          <p className="mt-0.5 text-[14px] text-ink-3">The next match starts in a moment.</p>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto border-t border-rule px-4 py-2.5" aria-label="This over">
        <span className="shrink-0 pr-1 text-[13px] text-ink-3">Over {lastBall.over}</span>
        {thisOver.map((b, i) => (
          <span key={b.seq} className={i === thisOver.length - 1 ? 'pop' : ''}><BallMark ball={b} size="lg" /></span>
        ))}
      </div>
    </section>
  );
}
