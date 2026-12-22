import { useMatch } from './hooks/useMatch.js';
import { Scoreboard, ScoreboardSkeleton } from './components/Scoreboard.jsx';
import { BallFeed, BallFeedSkeleton } from './components/BallFeed.jsx';
import { PlayerTables } from './components/PlayerTables.jsx';
import { ConnectionBanner } from './components/ConnectionBanner.jsx';

export function App() {
  const { info, match, balls, status, error, reload } = useMatch();
  const loading = !match && status !== 'error';
  const live = match?.innings.at(-1);

  return (
    <div className="min-h-dvh bg-night pb-8">
      <ConnectionBanner status={status} error={error} onRetry={reload} />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <h1 className="font-display text-2xl font-bold tracking-wide"><span className="text-accent">Krik</span>buzz Live</h1>
      </header>
      <main className="mx-auto max-w-5xl space-y-3 px-4">
        <div className="sticky top-0 z-10 -mx-4 bg-night/95 px-4 pb-2 pt-1 backdrop-blur">
          {loading ? <ScoreboardSkeleton /> : match && <Scoreboard info={info} match={match} />}
        </div>
        {live && <PlayerTables innings={live} />}
        <h2 className="pt-2 text-lg font-semibold">Ball by ball</h2>
        {loading ? <BallFeedSkeleton /> : <BallFeed balls={balls} />}
      </main>
    </div>
  );
}
