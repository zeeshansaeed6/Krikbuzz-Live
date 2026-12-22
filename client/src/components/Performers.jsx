import { TeamCrest } from './TeamCrest.jsx';

const best = (rows, value) => rows.reduce((top, r) => (!top || value(r) > value(top) ? r : top), null);

// Best batter and best bowler of the match so far, with the team each plays for.
export function Performers({ match, info }) {
  const batters = match.innings.flatMap((inn) => inn.batters.map((b) => ({ ...b, team: inn.innings - 1 })));
  const bowlers = match.innings.flatMap((inn) => inn.bowlers.map((b) => ({ ...b, team: 2 - inn.innings })));
  const bat = best(batters, (b) => b.runs);
  const bowl = best(bowlers, (b) => b.wickets * 100 - b.runs);
  if (!bat || bat.runs === 0) return null;

  const Card = ({ title, row, line }) => (
    <div className="panel flex items-center gap-3 px-3 py-3">
      <TeamCrest team={info.teams[row.team]} index={row.team} />
      <div className="min-w-0">
        <p className="text-[12px] text-ink-3">{title}</p>
        <p className="truncate text-[15px] font-semibold">{row.name}</p>
        <p className="num text-[13px] text-ink-2">{line}</p>
      </div>
    </div>
  );
  return (
    <section aria-label="Top performers" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
      <Card title="Top scorer" row={bat} line={`${bat.runs} off ${bat.balls}${bat.sixes || bat.fours ? `, ${bat.fours} fours, ${bat.sixes} sixes` : ''}`} />
      {bowl && <Card title="Best bowler" row={bowl} line={`${bowl.wickets}/${bowl.runs} in ${bowl.overs} overs`} />}
    </section>
  );
}
