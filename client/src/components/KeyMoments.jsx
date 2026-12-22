import { useRef } from 'react';
import { useCarouselDepth } from './motionFx.jsx';
import { BallMark } from './BallMark.jsx';
import { ballKind } from '../lib/format.js';

// The latest wickets, fours and sixes, newest first, so a fan who looked away sees what mattered.
export function KeyMoments({ balls }) {
  const moments = balls.filter((b) => ['wicket', 'four', 'six'].includes(ballKind(b))).slice(-8).reverse();
  const list = useRef(null);
  useCarouselDepth(list, moments.length);
  if (!moments.length) return null;
  return (
    <section aria-label="Key moments">
      <h2 className="mb-2 text-[21px] font-bold leading-tight">Key moments</h2>
      <ul ref={list} className={`flex snap-x snap-mandatory gap-3 overflow-x-auto py-2 ${moments.length > 2 ? '[padding-inline:calc(50%-105px)]' : ''}`}>
        {moments.map((b) => (
          <li key={b.seq} className="panel flex w-[210px] shrink-0 snap-center items-center gap-3 px-3 py-2.5">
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
