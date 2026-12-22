import { BallCircle } from './BallCircle.jsx';
import { ballSentence } from '../lib/format.js';

export function BallFeedSkeleton() {
  return (
    <div className="space-y-2" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-14 w-full" />)}
    </div>
  );
}

export function BallFeed({ balls }) {
  if (!balls.length) return <p className="rounded-card border border-dashed border-line p-6 text-center text-muted">No balls yet. They show up here the moment they are bowled.</p>;
  const newest = [...balls].reverse().slice(0, 40);
  return (
    <ol aria-label="Ball by ball" className="space-y-2">
      {newest.map((b, i) => (
        <li key={b.seq} className={`flex items-center gap-3 rounded-card border border-line bg-surface px-3 py-2.5 ${i === 0 ? 'slide-in' : ''}`}>
          <span className="num w-9 shrink-0 text-center text-sm text-muted">{b.label}</span>
          <BallCircle ball={b} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{ballSentence(b)}</p>
            {b.commentary && <p className="text-sm text-muted">{b.commentary}</p>}
          </div>
          <span className="num shrink-0 text-sm text-muted">{b.totalRuns}/{b.totalWickets}</span>
        </li>
      ))}
    </ol>
  );
}
