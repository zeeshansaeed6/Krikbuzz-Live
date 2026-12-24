import { useEffect, useRef, useState } from 'react';
import { useMatch } from './hooks/useMatch.js';
import { useAuth } from './hooks/useAuth.jsx';
import { BallFeed, BallFeedSkeleton } from './components/BallFeed.jsx';
import { PlayerTables } from './components/PlayerTables.jsx';
import { KeyMoments } from './components/KeyMoments.jsx';
import { Performers } from './components/Performers.jsx';
import { MatchHero, MatchHeroSkeleton } from './components/MatchHero.jsx';
import { AuthDialog } from './components/AuthDialog.jsx';
import { Worm } from './components/Worm.jsx';
import { OverChart } from './components/OverChart.jsx';
import { InningsSummaries } from './components/InningsSummaries.jsx';
import { ConnectionBanner } from './components/ConnectionBanner.jsx';
import { PredictTab } from './components/PredictTab.jsx';
import { ChatTab } from './components/ChatTab.jsx';
import { AlertsToggle } from './components/AlertsToggle.jsx';
import { ThemeToggle } from './components/ThemeToggle.jsx';
import { GravityText } from './components/GravityText.jsx';
import { AskTab } from './components/AskTab.jsx';
import { BottomNav, PanelTabs } from './components/Tabs.jsx';
import { Snow, SnowCap } from './components/Snow.jsx';
import { NewYear } from './components/NewYear.jsx';

// Today's date on the visitor's device, rechecked so an open page changes at midnight.
// ?date=2027-01-01 previews another day.
const readDay = () => {
  const asked = new Date(`${new URLSearchParams(window.location.search).get('date')}T00:00`);
  return (Number.isNaN(asked.getTime()) ? new Date() : asked).toDateString();
};

export function App() {
  const { info, match, summaries, balls, status, error, events, reload } = useMatch();
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('live');
  const [loginOpen, setLoginOpen] = useState(false);
  const [day, setDay] = useState(readDay);
  useEffect(() => {
    const timer = setInterval(() => setDay(readDay()), 30000);
    return () => clearInterval(timer);
  }, []);
  const date = new Date(day);
  // Snow all December, New Year on 1 and 2 January, nothing the rest of the year.
  const season = date.getMonth() === 11 ? 'snow' : date.getMonth() === 0 && date.getDate() <= 2 ? 'newyear' : null;
  // On a phone the other tabs hide the scoreboard, so start each one at the top.
  const firstTab = useRef(true);
  useEffect(() => {
    if (firstTab.current) { firstTab.current = false; return; }
    if (window.matchMedia('(min-width: 1024px)').matches) return;
    window.scrollTo(0, 0);
  }, [tab]);
  const loading = !match && status !== 'error';
  const live = match?.innings.at(-1);
  useEffect(() => { if (user) setLoginOpen(false); }, [user]);
  const currentBowler = match?.inningsBalls.at(-1)?.at(-1)?.bowler;
  // On desktop the side panel always shows something, so "live" falls back to predict.
  const panelTab = tab === 'live' ? 'predict' : tab;

  return (
    <div className="min-h-dvh pb-24 lg:pb-10">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-field focus:px-3 focus:py-2 focus:text-on-field">Skip to the match</a>
      <ConnectionBanner status={status} error={error} onRetry={reload} />

      <header className="border-b border-rule bg-paper">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-3 min-[360px]:px-4">
          <h1 className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-[18px] font-bold leading-none tracking-[-0.01em] min-[360px]:text-[20px] min-[400px]:text-[24px] sm:text-[28px]">
            <svg viewBox="0 0 32 32" className="h-5 w-5 min-[360px]:h-6 min-[360px]:w-6 min-[400px]:h-7 min-[400px]:w-7" aria-hidden="true">
              <circle cx="16" cy="16" r="14" fill="var(--color-leather)" />
              <path d="M6 9c5 3 5 11 0 14M26 9c-5 3-5 11 0 14" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.2 2.4" />
            </svg>
            <span><GravityText text="Krikbuzz" /> <GravityText text="Live" className="font-semibold text-field" /></span>
          </h1>
          <div className="flex items-start gap-3 whitespace-nowrap pt-3 text-[14px] text-ink-2">
            <AlertsToggle />
            <ThemeToggle />
            {!user && (
              <button onClick={() => setLoginOpen(true)} className="h-9 rounded-md bg-field px-2.5 text-[14px] font-semibold text-on-field hover:bg-field-deep min-[360px]:px-3 min-[400px]:px-4">Log in</button>
            )}
            {user && (
              <p className="flex items-center gap-3 pt-1">
                <span className="hidden max-w-24 truncate sm:inline">{user.name}</span>
                <button onClick={logout} className="shrink-0 font-medium text-field hover:underline">Log out</button>
              </p>
            )}
          </div>
        </div>
      </header>

      <div className={`mx-auto mt-6 max-w-7xl px-4 ${tab === 'live' ? '' : 'hidden lg:block'}`}>
        <div className="snowbox">
        {season === 'snow' && <SnowCap />}
        {season === 'newyear' && <NewYear key={day} date={day} />}
        {loading ? <MatchHeroSkeleton /> : match && info && <MatchHero info={info} match={match} user={user} onLogin={() => setLoginOpen(true)} />}
        </div>
      </div>
      <AuthDialog open={loginOpen} onClose={() => setLoginOpen(false)} />

      <div className="mx-auto mt-4 grid max-w-7xl gap-4 px-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px]">
        <main id="main" tabIndex={-1} className={`grid items-start gap-4 xl:grid-cols-[340px_minmax(0,1fr)] ${tab === 'live' ? '' : 'hidden lg:grid'}`}>
          <div className="space-y-4 xl:order-first">
            {match && info && <Performers match={match} info={info} />}
            {live && <PlayerTables innings={live} currentBowler={currentBowler} captains={info?.teams.map((t) => t.captain) ?? []} />}
            {match && info && match.inningsBalls.length > 0 && <OverChart match={match} info={info} />}
            <InningsSummaries summaries={summaries} teams={info?.teams} />
          </div>
          <div className="min-w-0 space-y-4 max-xl:order-first">
            {match && info && match.inningsBalls.length > 0 && <Worm match={match} info={info} />}
            <KeyMoments balls={balls} />
            <h2 className="pt-1 font-display text-[24px] font-bold leading-tight">Ball by ball</h2>
            {loading ? <BallFeedSkeleton /> : <BallFeed balls={balls} teams={info.teams} />}
          </div>
        </main>

        <aside id="fan-zone" className={`${tab === 'live' ? 'hidden lg:block' : ''} lg:sticky lg:top-4 lg:self-start`} aria-label="Fan zone">
          <PanelTabs tab={panelTab} onChange={setTab} />
          {panelTab === 'predict' && <PredictTab balls={balls} events={events} />}
          {panelTab === 'chat' && <ChatTab events={events} />}
          {panelTab === 'ask' && <AskTab />}
        </aside>
      </div>
      {season === 'snow' && <Snow />}
      <BottomNav tab={tab} onChange={setTab} />
    </div>
  );
}
