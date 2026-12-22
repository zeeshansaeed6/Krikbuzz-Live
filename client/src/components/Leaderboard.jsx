export function Leaderboard({ rows, me, loading }) {
  return (
    <section aria-label="Leaderboard" className="rounded-card border border-line bg-surface p-3">
      <h2 className="mb-2 text-lg font-semibold">Leaderboard</h2>
      {loading ? (
        <div className="space-y-2" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-8" />)}</div>
      ) : rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">No scores yet. Predict an over and points land here when it ends.</p>
      ) : (
        <ol className="space-y-1">
          {rows.map((r) => (
            <li key={r.userId} className={`flex items-center gap-3 rounded-lg px-2 py-1.5 ${r.userId === me ? 'bg-accent/15 text-accent' : ''}`} aria-current={r.userId === me ? 'true' : undefined}>
              <span className="num w-6 text-center text-lg text-muted">{r.rank}</span>
              <span className="min-w-0 flex-1 truncate">{r.name}{r.userId === me && ' (you)'}</span>
              <span className="num text-xl font-semibold">{r.points}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
