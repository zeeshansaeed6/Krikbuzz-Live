// Shown once an innings has ended: a headline and three highlights.
export function InningsSummaries({ summaries, teams }) {
  if (!summaries.length) return null;
  return (
    <section aria-label="Innings summaries" className="space-y-2">
      {summaries.map((s) => (
        <article key={`${s.loop}-${s.innings}`} className="rounded-card border border-accent/40 bg-surface p-4">
          <h2 className="text-lg font-semibold">{teams?.[s.innings - 1]?.name} innings summary</h2>
          <p className="mt-1 text-sm text-ink">{s.headline}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted marker:text-accent">
            {s.highlights.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </article>
      ))}
    </section>
  );
}
