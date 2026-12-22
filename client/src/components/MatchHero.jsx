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
  <span className={`num inline-flex items-baseline gap-1.5 rounded border px-2 py-0.5 text-[14px] ${hot ? 'border-leather text-leather-ink' : 'border-rule text-ink-2'}`}>
    <span className="text-ink-3">{label}</span><b className="font-semibold">{value}</b>
  </span>
);

// One side of the scoreboard: crest, name, the score rolling like an odometer, overs. The batting side is full strength.
function Side({ team, index, inn, batting, align }) {
  const colour = index === 0 ? 'var(--color-team-a)' : 'var(--color-team-b)';
  return (
    <div className={`min-w-0 border-t-[3px] pt-3 ${batting ? '' : 'text-ink-3'} ${align === 'right' ? 'md:text-right' : ''}`} style={{ borderColor: batting ? colour : 'var(--color-rule)' }}>
      <div className={`flex items-center gap-2.5 ${align === 'right' ? 'md:flex-row-reverse' : ''}`}>
        <TeamCrest team={team} index={index} size="md" />
        <p className="min-w-0 truncate font-display text-[24px] font-bold leading-none sm:text-[28px]">{team.name}</p>
      </div>
      <p style={{ fontVariantNumeric: 'normal' }} className={`mt-3 font-display font-bold leading-none tracking-[-0.01em] ${batting ? 'text-[68px] sm:text-[96px]' : 'text-[48px] sm:text-[60px]'}`} aria-live={batting ? 'polite' : 'off'} aria-atomic="true">
        {inn ? <Odometer text={`${inn.runs}/${inn.wickets}`} /> : <span aria-label="Yet to bat">-</span>}
      </p>
      <p className="num mt-1.5 text-[14px] text-ink-2">
        {inn ? `${inn.overs} overs` : 'Yet to bat'}{batting && <span className="ml-2 rounded bg-field-tint px-1.5 py-0.5 text-[12px] font-semibold text-field">Batting</span>}
      </p>
    </div>
  );
}

// The scoreboard: one side each, the state of the chase between them, this over underneath.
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
    <section ref={ref} aria-label="Scoreboard" className="panel px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-sans text-[16px] font-semibold text-ink-2 sm:text-[18px]"><MagneticText text={info.title} /></h2>
        {match.result
          ? <span className="rounded bg-field-tint px-2 py-0.5 text-[13px] font-semibold text-field">Match complete</span>
          : <span className="rounded bg-leather px-2 py-0.5 text-[13px] font-bold text-white">LIVE</span>}
      </div>

      {inn ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-[1fr_minmax(0,1.15fr)_1fr] md:gap-x-8">
            <Side team={info.teams[0]} index={0} inn={match.innings[0]} batting={idx === 0 && !match.result} />
            <div className="order-last col-span-2 md:order-none md:col-span-1" aria-live="polite">
              <p className="font-display text-[28px] font-semibold leading-tight sm:text-[34px] md:text-center"><SplitFlap text={status} /></p>
              {!match.result && (
                <>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-rule" role="progressbar" aria-label={chase ? 'Runs scored towards the target' : 'Balls bowled in the innings'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
                    <div className="h-full rounded-full bg-field" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 md:justify-center">
                    {chase && <Chip label="Target" value={match.target} />}
                    <Chip label="Run rate" value={inn.runRate.toFixed(2)} />
                    {chase ? <Chip label="Required" value={chase.requiredRate.toFixed(2)} hot={chase.requiredRate > inn.runRate + 2} /> : <Chip label="Projected" value={Math.round(inn.runRate * info.oversPerInnings)} />}
                    {stand.balls > 0 && <Chip label="Partnership" value={`${stand.runs} (${stand.balls})`} />}
                  </div>
                </>
              )}
            </div>
            <Side team={info.teams[1]} index={1} inn={match.innings[1]} batting={idx === 1 && !match.result} align="right" />
          </div>

          <div className="mt-5 flex items-center gap-2 overflow-x-auto border-t border-rule pt-4" aria-label="This over">
            <span className="shrink-0 pr-1 text-[14px] text-ink-3">Over {thisOver[0]?.over}</span>
            {thisOver.map((b) => <BallMark key={b.seq} ball={b} size="lg" />)}
          </div>
        </>
      ) : (
        <p className="mt-6 text-ink-3">Waiting for the first ball.</p>
      )}

      <p className="mt-5 text-[15px] text-ink-2">
        {user
          ? <>Signed in as {user.name}. <a href="#fan-zone" className="font-semibold text-field underline underline-offset-2">Predict the next over</a></>
          : <>You are watching as a guest. <button onClick={onLogin} className="font-semibold text-field underline underline-offset-2">Log in</button> to predict overs, chat and join the leaderboard.</>}
      </p>
    </section>
  );
}
