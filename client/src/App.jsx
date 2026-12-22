import { useState } from 'react';
import { useMatch } from './hooks/useMatch.js';
import { useAuth } from './hooks/useAuth.jsx';
import { Scoreboard, ScoreboardSkeleton } from './components/Scoreboard.jsx';
import { BallFeed, BallFeedSkeleton } from './components/BallFeed.jsx';
import { InningsSummaries } from './components/InningsSummaries.jsx';
import { PlayerTables } from './components/PlayerTables.jsx';
import { ConnectionBanner } from './components/ConnectionBanner.jsx';
import { PredictTab } from './components/PredictTab.jsx';
import { ChatTab } from './components/ChatTab.jsx';
import { AlertsToggle } from './components/AlertsToggle.jsx';
import { AskTab } from './components/AskTab.jsx';
import { BottomNav, PanelTabs } from './components/Tabs.jsx';

export function App() {
  const { info, match, summaries, balls, status, error, events, reload } = useMatch();
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('live');
  const loading = !match && status !== 'error';
  const live = match?.innings.at(-1);
  // On desktop the side panel always shows something, so "live" falls back to predict.
  const panelTab = tab === 'live' ? 'predict' : tab;

  return (
    <div className="min-h-dvh bg-night pb-24 lg:pb-8">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-night">Skip to the match</a>
      <ConnectionBanner status={status} error={error} onRetry={reload} />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <h1 className="font-display text-2xl font-bold tracking-wide"><span className="text-accent">Krik</span>buzz Live</h1>
        <div className="flex items-start gap-3 text-sm text-muted">
          <AlertsToggle />
          {user && (
            <p className="flex items-center gap-3 py-1">
              <span className="max-w-24 truncate">{user.name}</span>
              <button onClick={logout} className="rounded border border-line px-2 py-1 hover:text-ink">Log out</button>
            </p>
          )}
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-4 px-4 lg:grid-cols-[1fr_380px]">
        <main id="main" tabIndex={-1} className={`space-y-3 ${tab === 'live' ? '' : 'hidden lg:block'}`}>
          <div className="sticky top-0 z-10 -mx-4 bg-night/95 px-4 pb-2 pt-1 backdrop-blur">
            {loading ? <ScoreboardSkeleton /> : match && <Scoreboard info={info} match={match} />}
          </div>
          {live && <PlayerTables innings={live} />}
          <InningsSummaries summaries={summaries} teams={info?.teams} />
          <h2 className="pt-2 text-lg font-semibold">Ball by ball</h2>
          {loading ? <BallFeedSkeleton /> : <BallFeed balls={balls} />}
        </main>

        <aside className={`${tab === 'live' ? 'hidden lg:block' : ''} lg:sticky lg:top-3 lg:self-start`} aria-label="Fan zone">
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
