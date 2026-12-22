// Shown once an innings has ended. The headline is always visible; the three highlights fold open.
export function InningsSummaries({ summaries, teams }) {
  if (!summaries.length) return null;
  return (
    <section aria-label="Innings summaries" className="space-y-2">
      {summaries.map((s) => (
        <details key={`${s.loop}-${s.innings}`} className="panel border-l-4 border-l-field">
          <summary className="cursor-pointer px-4 py-2.5">
            <span className="text-[15px] font-semibold">{teams?.[s.innings - 1]?.name}, innings summary</span>
            <span className="mt-0.5 block text-[14px] text-ink-2">{s.headline}</span>
          </summary>
          <ul className="list-disc space-y-1 px-4 pb-3 pl-9 text-[14px] marker:text-ink-3">
            {s.highlights.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </details>
      ))}
    </section>
  );
}
