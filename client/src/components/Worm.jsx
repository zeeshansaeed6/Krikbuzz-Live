import { useId } from 'react';

// The worm: runs against balls for each innings, with a dot where a wicket fell and the target as a dashed line.
// Both lines start at zero, so the chase reads against the first innings ball for ball.
const W = 640;
const H = 230;
const PAD = { l: 34, r: 14, t: 16, b: 26 };

function points(balls) {
  const pts = [[0, 0]];
  const wickets = [];
  for (const b of balls) {
    pts.push([b.totalLegalBalls, b.totalRuns]);
    if (b.wicket) wickets.push([b.totalLegalBalls, b.totalRuns]);
  }
  return { pts, wickets };
}

export function Worm({ match, info }) {
  const id = useId();
  const total = info.oversPerInnings * 6;
  const series = match.inningsBalls.map(points);
  if (!series.length) return null;
  const top = Math.max(20, match.target || 0, ...series.flatMap((s) => s.pts.map((p) => p[1])));
  const ceil = Math.ceil(top / 10) * 10;
  const x = (n) => PAD.l + (n / total) * (W - PAD.l - PAD.r);
  const y = (r) => H - PAD.b - (r / ceil) * (H - PAD.t - PAD.b);
  const colour = ['var(--color-team-a)', 'var(--color-team-b)'];
  const line = (pts) => pts.map(([n, r], i) => `${i ? 'L' : 'M'}${x(n).toFixed(1)} ${y(r).toFixed(1)}`).join(' ');
  const summary = series.map((s, i) => `${info.teams[i].name} ${s.pts.at(-1)[1]} runs, ${s.wickets.length} wickets`).join('. ');
  const yTicks = Array.from({ length: ceil / 10 + 1 }, (_, i) => i * 10).filter((_, i, a) => a.length <= 6 || i % 2 === 0);

  return (
    <section aria-label="Run progress" className="panel px-4 pb-3 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[22px] font-bold leading-none">Run progress</h2>
        <p className="flex gap-4 text-[13px] text-ink-2">
          {series.map((_, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              <span className="h-[3px] w-4 rounded" style={{ background: colour[i] }} aria-hidden="true" />{info.teams[i].short}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-leather" aria-hidden="true" />Wicket</span>
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="num mt-2 w-full">
        {yTicks.map((r) => (
          <g key={r}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(r)} y2={y(r)} stroke="var(--color-rule)" strokeWidth="1" />
            <text x={PAD.l - 6} y={y(r) + 4} textAnchor="end" fontSize="11" fill="var(--color-ink-3)">{r}</text>
          </g>
        ))}
        {Array.from({ length: info.oversPerInnings }, (_, o) => (
          <text key={o} x={x(o * 6 + 3)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-ink-3)">{o + 1}</text>
        ))}
        {Array.from({ length: info.oversPerInnings + 1 }, (_, o) => (
          <line key={o} x1={x(o * 6)} x2={x(o * 6)} y1={H - PAD.b} y2={H - PAD.b + 4} stroke="var(--color-rule-strong)" />
        ))}
        {match.target > 0 && (
          <g>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(match.target)} y2={y(match.target)} stroke="var(--color-ink-2)" strokeDasharray="5 5" strokeWidth="1.2" />
            <text x={W - PAD.r} y={y(match.target) - 5} textAnchor="end" fontSize="11" fill="var(--color-ink-2)">Target {match.target}</text>
          </g>
        )}
        <defs>
          <clipPath id={`${id}-c`}><rect x="0" y="0" width={W} height={H} /></clipPath>
        </defs>
        {series.map((s, i) => (
          <g key={i} clipPath={`url(#${id}-c)`}>
            <path d={line(s.pts)} fill="none" stroke={colour[i]} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
            {s.wickets.map(([n, r], k) => <circle key={k} cx={x(n)} cy={y(r)} r="4.5" fill="var(--color-leather)" stroke="var(--color-paper)" strokeWidth="1.5" />)}
            <circle cx={x(s.pts.at(-1)[0])} cy={y(s.pts.at(-1)[1])} r="3.5" fill={colour[i]} />
          </g>
        ))}
      </svg>
    </section>
  );
}
