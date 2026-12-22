// Batters and bowlers of the innings currently being played.
export function PlayerTables({ innings }) {
  if (!innings) return null;
  return (
    <section aria-label="Scorecard" className="grid gap-3 rounded-card border border-line bg-surface p-3 text-sm sm:grid-cols-2">
      <table className="w-full">
        <caption className="pb-1 text-left text-xs text-muted">Batting</caption>
        <thead className="sr-only"><tr><th>Batter</th><th>Runs</th><th>Balls</th></tr></thead>
        <tbody>
          {innings.batters.slice(-4).map((b) => (
            <tr key={b.name} className={b.out ? 'text-muted' : ''}>
              <td className="py-0.5">{b.name}{b.out ? '' : ' *'}</td>
              <td className="num text-right font-semibold">{b.runs}</td>
              <td className="num w-12 text-right text-muted">({b.balls})</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full">
        <caption className="pb-1 text-left text-xs text-muted">Bowling</caption>
        <thead className="sr-only"><tr><th>Bowler</th><th>Overs</th><th>Runs and wickets</th></tr></thead>
        <tbody>
          {innings.bowlers.slice(-3).map((b) => (
            <tr key={b.name}>
              <td className="py-0.5">{b.name}</td>
              <td className="num text-right text-muted">{b.overs}</td>
              <td className="num w-14 text-right font-semibold">{b.wickets}-{b.runs}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
