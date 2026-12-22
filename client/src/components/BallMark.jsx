import { ballKind, ballSymbol } from '../lib/format.js';

// Drawn the way a scorer marks a scorebook: a dot, a bare number, a circled four,
// a solid six, a red wicket, a dashed box for extras.
const LOOK = {
  dot: 'text-ink-3',
  plain: 'text-ink',
  four: 'rounded-full border-2 border-field text-field',
  six: 'rounded-full bg-field text-on-field',
  wicket: 'rounded-full bg-leather text-white',
  extra: 'rounded-md border border-dashed border-ink-3 text-ink-2 text-[12px]',
};

export function BallMark({ ball, size = 'md' }) {
  const kind = ballKind(ball);
  const look = kind === 'plain' && ball.runs === 0 ? 'dot' : kind;
  const dims = size === 'lg' ? 'h-10 w-10 text-[18px]' : 'h-8 w-8 text-[15px]';
  return (
    <span
      role="img"
      aria-label={`Ball ${ball.label}: ${ballSymbol(ball)}`}
      className={`num inline-flex shrink-0 items-center justify-center font-semibold ${dims} ${LOOK[look]}`}
    >
      {ballSymbol(ball)}
    </span>
  );
}
