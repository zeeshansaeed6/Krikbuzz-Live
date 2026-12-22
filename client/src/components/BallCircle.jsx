import { ballKind, ballSymbol } from '../lib/format.js';

const KIND = {
  plain: 'bg-raised text-ink border-line',
  extra: 'bg-transparent text-accent border-accent/60',
  four: 'bg-four/15 text-four border-four',
  six: 'bg-six/15 text-six border-six',
  wicket: 'bg-wicket text-night border-wicket',
};

export function BallCircle({ ball, size = 'md', fresh = false }) {
  const kind = ballKind(ball);
  const dims = size === 'lg' ? 'h-11 w-11 text-xl' : 'h-9 w-9 text-base';
  return (
    <span
      role="img"
      aria-label={`Ball ${ball.label}: ${ballSymbol(ball)}`}
      className={`num inline-flex shrink-0 items-center justify-center rounded-full border-2 font-semibold ${dims} ${KIND[kind]} ${fresh && kind !== 'plain' ? 'pop' : ''}`}
    >
      {ballSymbol(ball)}
    </span>
  );
}
