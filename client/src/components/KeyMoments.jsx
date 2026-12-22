import { BallMark } from './BallMark.jsx';
import { ballKind } from '../lib/format.js';

// The latest wickets, fours and sixes, newest first, so a fan who looked away sees what mattered.
export function KeyMoments({ balls }) {
  const moments = balls.filter((b) => ['wicket', 'four', 'six'].includes(ballKind(b))).slice(-8).reverse();
  if (!moments.length) return null;
  return (
    <section aria-label="Key moments">
      <h2 className="mb-2 text-[21px] font-bold leading-tight">Key moments</h2>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
        {moments.map((b) => (
          <li key={b.seq} className="panel flex w-[210px] shrink-0 items-center gap-3 px-3 py-2.5">
            <BallMark ball={b} />
            <p className="min-w-0 text-[13px] leading-snug">
              <span className="num text-ink-3">{b.label}</span>
              <span className="block truncate font-medium">{b.wicket ? `${b.batter} ${b.dismissal}` : `${b.batter} hits ${b.batRuns === 6 ? 'a six' : 'a four'}`}</span>
              <span className="block truncate text-ink-3">off {b.bowler}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
