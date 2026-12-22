import { currentOverBalls, partnership } from '@shared/score.js';
import { useRef } from 'react';
import { BallMark } from './BallMark.jsx';
import { MagneticText, SplitFlap, usePointerFx } from './heroFx.jsx';
import { Odometer } from './motionFx.jsx';
import { TeamCrest } from './TeamCrest.jsx';

export function MatchHeroSkeleton() {
  return (
    <div className="py-6" aria-hidden="true">
      <div className="skeleton h-5 w-48" />
      <div className="skeleton mt-6 h-20 w-full" />
      <div className="skeleton mt-4 h-12 w-full" />
    </div>
  );
}

const Chip = ({ label, value, hot }) => (
  <span className={`num inline-flex items-baseline gap-1.5 rounded border px-2 py-0.5 text-[14px] ${hot ? 'border-leather text-leather' : 'border-rule text-ink-2'}`}>
    <span className="text-ink-3">{label}</span><b className="font-semibold">{value}</b>
  </span>
);

function TeamRow({ team, index, inn, batting }) {
  return (
    <div className={`flex items-center gap-3 sm:gap-4 ${batting ? '' : 'text-ink-3'}`}>
      <TeamCrest team={team} index={index} size={batting ? 'lg' : 'md'} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[22px] font-bold leading-tight sm:text-[26px]">{team.name}</p>
        <p className="num text-[14px] text-ink-3">
          {inn ? `${inn.overs} overs` : 'Yet to bat'}{batting && <span className="ml-2 rounded bg-field-tint px-1.5 py-0.5 text-[12px] font-semibold text-field">Batting</span>}
        </p>
      </div>
      {inn && (
        <p className={`num font-display font-bold leading-none tracking-[-0.02em] ${batting ? 'text-[60px] sm:text-[84px]' : 'text-[36px] sm:text-[44px]'}`} aria-live={batting ? 'polite' : 'off'} aria-atomic="true">
          <Odometer text={`${inn.runs}/${inn.wickets}`} />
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
    <section ref={ref} aria-label="Scoreboard" className="border-b border-rule">
      <div className="py-6 sm:py-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-[22px] font-semibold text-ink-2"><MagneticText text={info.title} /></h2>
          {match.result
            ? <span className="rounded bg-field-tint px-2 py-0.5 text-[13px] font-semibold text-field">Match complete</span>
            : <span className="rounded bg-leather px-2 py-0.5 text-[13px] font-bold text-white">LIVE</span>}
        </div>

        {inn ? (
          <>
            <div className="mt-5 space-y-4">
              {info.teams.map((team, i) => (
                <TeamRow key={team.short} team={team} index={i} inn={match.innings[i]} batting={i === idx && !match.result} />
              ))}
            </div>

            <div className="mt-6 pt-2" aria-live="polite">
              <p className="font-display text-[26px] font-semibold leading-tight sm:text-[30px]"><SplitFlap text={status} /></p>
              {!match.result && (
                <>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-rule" role="progressbar" aria-label={chase ? 'Runs scored towards the target' : 'Balls bowled in the innings'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
                    <div className="h-full rounded-full bg-field" style={{ width: `${pct}%` }} />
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

            <div className="mt-5 flex items-center gap-2 overflow-x-auto" aria-label="This over">
              <span className="shrink-0 pr-1 text-[14px] text-ink-3">Over {thisOver[0]?.over}</span>
              {thisOver.map((b) => <BallMark key={b.seq} ball={b} size="lg" />)}
            </div>
          </>
        ) : (
          <p className="mt-6 text-ink-3">Waiting for the first ball.</p>
        )}

        <p className="mt-8 text-[15px] text-ink-2">
          {user
            ? <>Signed in as {user.name}. <a href="#fan-zone" className="font-semibold text-field underline underline-offset-2">Predict the next over</a></>
            : <>You are watching as a guest. <button onClick={onLogin} className="font-semibold text-field underline underline-offset-2">Log in</button> to predict overs, chat and join the leaderboard.</>}
        </p>
      </div>
    </section>
  );
}
