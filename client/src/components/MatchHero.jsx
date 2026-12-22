import { currentOverBalls, partnership } from '@shared/score.js';
import { useRef } from 'react';
import { BallMark } from './BallMark.jsx';
import { MagneticText, SplitFlap, usePointerFx } from './heroFx.jsx';
import { TeamCrest } from './TeamCrest.jsx';

export function MatchHeroSkeleton() {
  return (
    <div className="hero-ground rounded-lg p-6" aria-hidden="true">
      <div className="h-5 w-48 rounded bg-white/15" />
      <div className="mt-6 h-20 w-full rounded bg-white/10" />
      <div className="mt-4 h-12 w-full rounded bg-white/10" />
    </div>
  );
}

// An aerial view of the ground drawn with lines: boundary, the 30-yard circle, the pitch and its creases.
function Ground({ lit }) {
  return (
    <svg viewBox="0 0 800 520" aria-hidden="true" className={`pointer-events-none absolute -right-[12%] top-1/2 h-[135%] -translate-y-1/2 ${lit ? 'ground-lit' : 'opacity-[0.07]'}`} fill="none" stroke="#eef2f9" strokeWidth="2">
      <ellipse cx="400" cy="260" rx="385" ry="245" />
      <ellipse cx="400" cy="260" rx="230" ry="148" strokeDasharray="6 8" />
      <rect x="384" y="150" width="32" height="220" />
      <path d="M372 178h56M372 342h56M384 168h32M384 352h32" />
      <circle cx="400" cy="155" r="3" fill="#eef2f9" /><circle cx="400" cy="365" r="3" fill="#eef2f9" />
    </svg>
  );
}

const Chip = ({ label, value, hot }) => (
  <span className={`num inline-flex items-baseline gap-1.5 rounded-md border px-2.5 py-1 text-[14px] ${hot ? 'border-leather bg-leather/20 text-[#ffb3b0]' : 'border-white/20 text-white/85'}`}>
    <span className="text-white/60">{label}</span><b className="font-semibold">{value}</b>
  </span>
);

function TeamRow({ team, index, inn, batting }) {
  return (
    <div className={`flex items-center gap-3 sm:gap-4 ${batting ? '' : 'opacity-75'}`}>
      <TeamCrest team={team} index={index} size={batting ? 'lg' : 'md'} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[22px] font-bold leading-tight sm:text-[26px]">{team.name}</p>
        <p className="num text-[14px] text-white/65">
          {inn ? `${inn.overs} overs` : 'Yet to bat'}{batting && <span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 text-[12px] font-semibold text-white">Batting</span>}
        </p>
      </div>
      {inn && (
        <p className={`num font-display font-bold leading-none tracking-[-0.02em] ${batting ? 'text-[60px] sm:text-[84px]' : 'text-[36px] sm:text-[44px]'}`} aria-live={batting ? 'polite' : 'off'} aria-atomic="true">
          <SplitFlap text={`${inn.runs}/${inn.wickets}`} />
        </p>
      )}
    </div>
  );
}

// The page opens on the match itself: both scores, the chase, this over, and how to log in.
export function MatchHero({ info, match, user, onLogin }) {
  const idx = match.innings.length - 1;
  const inn = idx >= 0 ? match.innings[idx] : null;
  const chase = match.chase;
  const stand = inn ? partnership(match.inningsBalls[idx]) : { balls: 0, runs: 0 };
  const thisOver = inn ? currentOverBalls(match.inningsBalls[idx]) : [];
  const total = info.oversPerInnings * 6;
  const pct = inn ? Math.min(100, (chase ? inn.runs / match.target : inn.legalBalls / total) * 100) : 0;
  const status = match.result || (chase ? `Need ${chase.need} from ${chase.ballsLeft} ball${chase.ballsLeft === 1 ? '' : 's'}` : match.target ? `Target ${match.target}` : 'First innings');

  const ref = useRef(null);
  usePointerFx(ref);
  return (
    <section ref={ref} aria-label="Scoreboard" className="night hero-ground relative isolate overflow-hidden rounded-lg">
      <Ground />
      <Ground lit />
      <div className="relative p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-[22px] font-semibold text-white/85"><MagneticText text={info.title} /></h2>
          {match.result
            ? <span className="rounded bg-white/15 px-2 py-0.5 text-[13px] font-semibold">Match complete</span>
            : <span className="rounded bg-leather px-2 py-0.5 text-[13px] font-bold text-white">LIVE</span>}
        </div>

        {inn ? (
          <>
            <div className="mt-5 space-y-4">
              {info.teams.map((team, i) => (
                <TeamRow key={team.short} team={team} index={i} inn={match.innings[i]} batting={i === idx && !match.result} />
              ))}
            </div>

            <div className="mt-6 border-t border-white/20 pt-4" aria-live="polite">
              <p className="font-display text-[26px] font-semibold leading-tight sm:text-[30px]"><SplitFlap text={status} /></p>
              {!match.result && (
                <>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-label={chase ? 'Runs scored towards the target' : 'Balls bowled in the innings'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
                    <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {chase && <Chip label="Target" value={match.target} />}
                    <Chip label="Run rate" value={inn.runRate.toFixed(2)} />
                    {chase ? <Chip label="Required" value={chase.requiredRate.toFixed(2)} hot={chase.requiredRate > inn.runRate + 2} /> : <Chip label="Projected" value={Math.round(inn.runRate * info.oversPerInnings)} />}
                    {stand.balls > 0 && <Chip label="Partnership" value={`${stand.runs} (${stand.balls})`} />}
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-white/20 pt-3" aria-label="This over">
              <span className="shrink-0 pr-1 text-[14px] text-white/65">Over {thisOver[0]?.over}</span>
              {thisOver.map((b) => <BallMark key={b.seq} ball={b} size="lg" />)}
            </div>
          </>
        ) : (
          <p className="mt-6 text-white/70">Waiting for the first ball.</p>
        )}

        <div className="glass mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-3">
          <p className="max-w-md text-[15px] text-white/90">
            {user ? `Signed in as ${user.name}. Pick the runs in the next over on the right.` : 'You are watching as a guest. Log in to predict overs, chat and join the leaderboard.'}
          </p>
          {user
            ? <a href="#fan-zone" className="inline-flex h-10 items-center rounded-md bg-white px-4 text-[15px] font-semibold text-[#0f348f] hover:bg-[#e6edfb]">Predict the next over</a>
            : <button onClick={onLogin} className="h-10 rounded-md bg-white px-4 text-[15px] font-semibold text-[#0f348f] hover:bg-[#e6edfb]">Log in</button>}
        </div>
      </div>
    </section>
  );
}
