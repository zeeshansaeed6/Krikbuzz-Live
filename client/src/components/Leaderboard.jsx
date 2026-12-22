export function Leaderboard({ rows, me, loading }) {
  return (
    <section aria-label="Leaderboard" className="panel">
      <h2 className="border-b border-rule px-4 py-2.5 text-[21px] font-bold leading-tight">Leaderboard</h2>
      {loading ? (
        <div className="space-y-2 p-4" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-6" />)}</div>
      ) : rows.length === 0 ? (
        <p className="px-4 py-5 text-[14px] text-ink-3">No scores yet. Points are added when an over ends.</p>
      ) : (
        <ol>
          {rows.map((r) => (
            <li key={r.userId} aria-current={r.userId === me ? 'true' : undefined}
              className={`flex items-center gap-3 border-b border-rule px-4 py-2 last:border-0 ${r.userId === me ? 'bg-field-tint' : ''}`}>
              <span className="num w-5 text-[14px] text-ink-3">{r.rank}</span>
              <span className="min-w-0 flex-1 truncate">{r.name}{r.userId === me && ' (you)'}</span>
              {r.streak >= 2 && (
                <span className="num rounded bg-field-tint px-2 py-0.5 text-[12px] font-semibold text-field" title={`${r.streak} predictions in a row earned points`}>
                  {r.streak} in a row
                </span>
              )}
              <span className="num text-[17px] font-semibold">{r.points}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
