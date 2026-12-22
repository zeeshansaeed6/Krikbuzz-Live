import { useState } from 'react';
import { TeamCrest } from './TeamCrest.jsx';

// Flying balls: left and top in percent, size in px, and how long one drift takes.
const BALLS = [
  { x: 5, y: 5, s: 30, d: 7, red: true, m: true }, { x: 24, y: 3, s: 20, d: 9, red: false }, { x: 40, y: 12, s: 16, d: 6, red: true },
  { x: 54, y: 4, s: 28, d: 8, red: false, m: true }, { x: 68, y: 14, s: 18, d: 10, red: true }, { x: 82, y: 5, s: 34, d: 7.5, red: false, m: true },
  { x: 93, y: 22, s: 20, d: 9, red: true }, { x: 88, y: 36, s: 24, d: 6.5, red: false },
];

function Ball({ b, i }) {
  const fill = b.red ? 'var(--color-leather)' : '#f4efe6';
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`drift absolute drop-shadow-md ${b.m ? '' : 'max-sm:hidden'}`} style={{ left: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s, animationDuration: `${b.d}s`, animationDelay: `${-i * 0.9}s` }}>
      <circle cx="16" cy="16" r="15" fill={fill} />
      <path d="M5 8c5 3 5 13 0 16M27 8c-5 3-5 13 0 16" fill="none" stroke={b.red ? '#fff' : 'var(--color-leather)'} strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2.2" />
    </svg>
  );
}

// The top of the page: a sky full of cricket balls, what the app does, how to log in or carry on as a guest,
// and a glass card with the live score. Drop a licensed photo at /hero.jpg and it replaces the drawn sky.
export function Hero({ info, match, user, onLogin }) {
  const [photo, setPhoto] = useState(true);
  const idx = match ? match.innings.length - 1 : -1;
  const first = user?.name?.split(' ')[0];

  return (
    <section aria-label="Welcome" className="relative isolate overflow-hidden rounded-[22px] border border-rule" style={{ minHeight: 440 }}>
      <div className="absolute inset-0 -z-10 sky">
        <div className="cloud left-[8%] top-[14%] h-16 w-56" />
        <div className="cloud left-[44%] top-[6%] h-12 w-72" />
        <div className="cloud right-[6%] top-[26%] h-14 w-52" />
        {BALLS.map((b, i) => <Ball key={i} b={b} i={i} />)}
        <div className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-[#0f2a1c] via-[#1b5e3b]/85 to-transparent" />
        {photo && <img src="/hero.jpg" alt="" onError={() => setPhoto(false)} className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
      </div>

      <div className="relative flex min-h-[440px] flex-col justify-end gap-6 p-6 pt-24 sm:p-9 lg:flex-row lg:items-end lg:justify-between">
        <div className="hero-in max-w-xl text-white">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full glass px-3 py-1 text-[13px] font-medium">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
            {match?.result ? 'Match complete' : 'Live now'}
          </p>
          <h2 className="text-[40px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[56px]" style={{ textShadow: '0 2px 18px rgb(0 0 0 / 0.35)' }}>
            {user ? `Welcome back, ${first}.` : <>Every ball.<br />Live, with you.</>}
          </h2>
          <p className="mt-3 max-w-md text-[16px] leading-relaxed text-white/90">
            Follow the match ball by ball, predict each over against other fans, and ask anything about cricket.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {user ? (
              <a href="#fan-zone" className="inline-flex h-11 items-center rounded-full bg-white px-5 text-[15px] font-semibold text-field transition hover:bg-field-tint active:scale-[0.97]">Make a prediction</a>
            ) : (
              <button onClick={onLogin} className="h-11 rounded-full bg-white px-5 text-[15px] font-semibold text-field transition hover:bg-field-tint active:scale-[0.97]">Log in or sign up</button>
            )}
            <a href="#main" className="inline-flex h-11 items-center rounded-full glass px-5 text-[15px] font-semibold text-white transition hover:bg-white/35 active:scale-[0.97]">{user ? 'Watch the match' : 'Watch as guest'}</a>
          </div>
        </div>

        {match && info && idx >= 0 && (
          <a href="#main" className="hero-in glass block w-full rounded-[20px] p-4 text-white lg:w-[320px]" style={{ animationDelay: '0.12s' }} aria-label="Live score, jump to the match">
            <p className="text-[12px] text-white/80">{info.title}</p>
            <div className="mt-2 space-y-2">
              {info.teams.map((team, i) => {
                const inn = match.innings[i];
                return (
                  <div key={team.short} className="flex items-center gap-3">
                    <TeamCrest team={team} index={i} size="sm" />
                    <span className="flex-1 truncate text-[14px] font-semibold">{team.name}</span>
                    <span className="num text-[22px] font-extrabold tracking-[-0.03em]">{inn ? `${inn.runs}/${inn.wickets}` : '-'}</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 border-t border-white/25 pt-2.5 text-[13px] text-white/90">
              {match.result || (match.chase ? `Need ${match.chase.need} from ${match.chase.ballsLeft} balls` : 'First innings in progress')}
            </p>
          </a>
        )}
      </div>
    </section>
  );
}
