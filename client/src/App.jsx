import { useEffect, useState } from 'react';
import { useMatch } from './hooks/useMatch.js';
import { useAuth } from './hooks/useAuth.jsx';
import { BallFeed, BallFeedSkeleton } from './components/BallFeed.jsx';
import { PlayerTables } from './components/PlayerTables.jsx';
import { KeyMoments } from './components/KeyMoments.jsx';
import { Performers } from './components/Performers.jsx';
import { MatchHero, MatchHeroSkeleton } from './components/MatchHero.jsx';
import { AuthDialog } from './components/AuthDialog.jsx';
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

export function App() {
  const { info, match, summaries, balls, status, error, events, reload } = useMatch();
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('live');
  const [loginOpen, setLoginOpen] = useState(false);
  const loading = !match && status !== 'error';
  const live = match?.innings.at(-1);
  useEffect(() => { if (user) setLoginOpen(false); }, [user]);
  const currentBowler = match?.inningsBalls.at(-1)?.at(-1)?.bowler;
  // On desktop the side panel always shows something, so "live" falls back to predict.
  const panelTab = tab === 'live' ? 'predict' : tab;

  return (
    <div className="min-h-dvh pb-24 lg:pb-10">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-field focus:px-3 focus:py-2 focus:text-white">Skip to the match</a>
      <ConnectionBanner status={status} error={error} onRetry={reload} />

      <header className="border-b border-rule bg-paper">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <h1 className="flex items-center gap-2 font-display text-[28px] font-bold leading-none tracking-[-0.01em]">
            <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
              <circle cx="16" cy="16" r="14" fill="var(--color-leather)" />
              <path d="M6 9c5 3 5 11 0 14M26 9c-5 3-5 11 0 14" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.2 2.4" />
            </svg>
            <span><GravityText text="Krikbuzz" /> <GravityText text="Live" className="font-semibold text-field" /></span>
          </h1>
          <div className="flex items-start gap-3 pt-3 text-[14px] text-ink-2">
            <AlertsToggle />
            <ThemeToggle />
            {!user && (
              <button onClick={() => setLoginOpen(true)} className="h-9 rounded-md bg-field px-4 text-[14px] font-semibold text-white hover:bg-field-deep">Log in</button>
            )}
            {user && (
              <p className="flex items-center gap-3 pt-1">
                <span className="max-w-24 truncate">{user.name}</span>
                <button onClick={logout} className="font-medium text-field hover:underline">Log out</button>
              </p>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto mt-4 max-w-6xl px-4">
        {loading ? <MatchHeroSkeleton /> : match && info && <MatchHero info={info} match={match} user={user} onLogin={() => setLoginOpen(true)} />}
      </div>
      <AuthDialog open={loginOpen} onClose={() => setLoginOpen(false)} />

      <div className="mx-auto mt-4 grid max-w-6xl gap-6 px-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px]">
        <main id="main" tabIndex={-1} className={`space-y-4 ${tab === 'live' ? '' : 'hidden lg:block'}`}>
          {match && info && <Performers match={match} info={info} />}
          <KeyMoments balls={balls} />
          {live && <PlayerTables innings={live} currentBowler={currentBowler} captains={info?.teams.map((t) => t.captain) ?? []} />}
          {match && info && match.inningsBalls.length > 0 && <OverChart match={match} info={info} />}
          <InningsSummaries summaries={summaries} teams={info?.teams} />
          <h2 className="pt-1 text-[21px] font-bold leading-tight">Ball by ball</h2>
          {loading ? <BallFeedSkeleton /> : <BallFeed balls={balls} teams={info.teams} />}
        </main>

        <aside id="fan-zone" className={`${tab === 'live' ? 'hidden lg:block' : ''} lg:sticky lg:top-4 lg:self-start`} aria-label="Fan zone">
          <PanelTabs tab={panelTab} onChange={setTab} />
          {panelTab === 'predict' && <PredictTab balls={balls} events={events} />}
          {panelTab === 'chat' && <ChatTab events={events} />}
          {panelTab === 'ask' && <AskTab />}
        </aside>
      </div>
      <BottomNav tab={tab} onChange={setTab} />
    </div>
  );
}
