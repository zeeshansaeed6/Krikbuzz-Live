import { useState } from 'react';
import { useMatch } from './hooks/useMatch.js';
import { useAuth } from './hooks/useAuth.jsx';
import { Scoreboard, ScoreboardSkeleton } from './components/Scoreboard.jsx';
import { BallFeed, BallFeedSkeleton } from './components/BallFeed.jsx';
import { PlayerTables } from './components/PlayerTables.jsx';
import { OverChart } from './components/OverChart.jsx';
import { InningsSummaries } from './components/InningsSummaries.jsx';
import { ConnectionBanner } from './components/ConnectionBanner.jsx';
import { PredictTab } from './components/PredictTab.jsx';
import { ChatTab } from './components/ChatTab.jsx';
import { AlertsToggle } from './components/AlertsToggle.jsx';
import { ThemeToggle } from './components/ThemeToggle.jsx';
import { AskTab } from './components/AskTab.jsx';
import { BottomNav, PanelTabs } from './components/Tabs.jsx';

export function App() {
  const { info, match, summaries, balls, status, error, events, reload } = useMatch();
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('live');
  const loading = !match && status !== 'error';
  const live = match?.innings.at(-1);
  const currentBowler = match?.inningsBalls.at(-1)?.at(-1)?.bowler;
  // On desktop the side panel always shows something, so "live" falls back to predict.
  const panelTab = tab === 'live' ? 'predict' : tab;

  return (
    <div className="min-h-dvh pb-24 lg:pb-10">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-field focus:px-3 focus:py-2 focus:text-white">Skip to the match</a>
      <ConnectionBanner status={status} error={error} onRetry={reload} />

      <header className="border-b border-rule bg-paper">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <h1 className="text-[20px] font-bold tracking-[-0.02em]">Krikbuzz <span className="font-medium text-field">Live</span></h1>
          <div className="flex items-start gap-3 pt-3 text-[14px] text-ink-2">
            <AlertsToggle />
            <ThemeToggle />
            {user && (
              <p className="flex items-center gap-3 pt-1">
                <span className="max-w-24 truncate">{user.name}</span>
                <button onClick={logout} className="font-medium text-field hover:underline">Log out</button>
              </p>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto mt-4 grid max-w-6xl gap-6 px-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <main id="main" tabIndex={-1} className={`space-y-4 ${tab === 'live' ? '' : 'hidden lg:block'}`}>
          <div className="sticky top-0 z-10 -mx-4 bg-ground px-4 pb-2 pt-2">
            {loading ? <ScoreboardSkeleton /> : match && <Scoreboard info={info} match={match} />}
          </div>
          {live && <PlayerTables innings={live} currentBowler={currentBowler} captains={info?.teams.map((t) => t.captain) ?? []} />}
          {match && info && match.inningsBalls.length > 0 && <OverChart match={match} info={info} />}
          <InningsSummaries summaries={summaries} teams={info?.teams} />
          <h2 className="pt-1 text-[16px] font-semibold">Ball by ball</h2>
          {loading ? <BallFeedSkeleton /> : <BallFeed balls={balls} teams={info.teams} />}
        </main>

        <aside className={`${tab === 'live' ? 'hidden lg:block' : ''} lg:sticky lg:top-4 lg:self-start`} aria-label="Fan zone">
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
