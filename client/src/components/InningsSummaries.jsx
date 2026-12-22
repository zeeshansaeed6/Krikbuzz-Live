// Shown once an innings has ended: a headline and three highlights.
export function InningsSummaries({ summaries, teams }) {
  if (!summaries.length) return null;
  return (
    <section aria-label="Innings summaries" className="space-y-3">
      {summaries.map((s) => (
        <article key={`${s.loop}-${s.innings}`} className="panel border-l-4 border-l-field p-4">
          <h2 className="text-[15px] font-semibold">{teams?.[s.innings - 1]?.name}, innings summary</h2>
          <p className="mt-1 text-[14px] text-ink-2">{s.headline}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] marker:text-ink-3">
            {s.highlights.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </article>
      ))}
    </section>
  );
}
