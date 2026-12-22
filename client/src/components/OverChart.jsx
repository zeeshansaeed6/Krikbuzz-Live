// Runs in each over, one bar per over. The first innings is grey so the chase reads against it.
// A red dot above a bar marks a wicket in that over.
const CHART_H = 84;

function perOver(balls, overs) {
  return Array.from({ length: overs }, (_, i) => {
    const inOver = balls.filter((b) => b.over === i + 1);
    return {
      runs: inOver.reduce((s, b) => s + b.runs, 0),
      wickets: inOver.filter((b) => b.wicket).length,
      started: inOver.length > 0,
    };
  });
}

export function OverChart({ match, info }) {
  const overs = info.oversPerInnings;
  const series = match.inningsBalls.map((balls) => perOver(balls, overs));
  if (!series.length) return null;
  const top = Math.max(12, ...series.flat().map((o) => o.runs));
  const label = series
    .map((s, i) => `${info.teams[i].name}: ${s.filter((o) => o.started).map((o) => o.runs).join(', ')}`)
    .join('. ');

  return (
    <section aria-label="Runs per over" className="panel px-4 py-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[21px] font-bold leading-tight">Runs per over</h2>
        <p className="flex gap-3 text-[12px] text-ink-3">
          {series.map((_, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-[2px] ${i === 0 ? 'bg-rule-strong' : 'bg-field'}`} aria-hidden="true" />
              {info.teams[i].short}
            </span>
          ))}
        </p>
      </div>
      <div role="img" aria-label={label} className="num mt-3 grid border-b border-rule-strong" style={{ gridTemplateColumns: `repeat(${overs}, 1fr)` }}>
        {Array.from({ length: overs }, (_, o) => (
          <div key={o} className="flex items-end justify-center gap-1.5" style={{ height: CHART_H + 26 }}>
            {series.map((s, i) => {
              const bar = s[o];
              if (!bar.started) return null;
              return (
                <div key={i} className="flex w-[34%] max-w-8 flex-col items-center justify-end">
                  {bar.wickets > 0 && <span className="mb-0.5 h-2 w-2 rounded-full bg-leather" aria-hidden="true" />}
                  <span className="text-[12px] leading-4 text-ink-2">{bar.runs}</span>
                  <div className={`w-full rounded-t-[3px] ${i === 0 ? 'bg-rule-strong' : 'bg-field'}`}
                    style={{ height: Math.max(2, (bar.runs / top) * CHART_H) }} />
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="num grid pt-1 text-center text-[11px] text-ink-3" style={{ gridTemplateColumns: `repeat(${overs}, 1fr)` }} aria-hidden="true">
        {Array.from({ length: overs }, (_, o) => <span key={o}>{o + 1}</span>)}
      </div>
    </section>
  );
}
