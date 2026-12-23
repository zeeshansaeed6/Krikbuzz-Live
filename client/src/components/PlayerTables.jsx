const sr = (b) => (b.balls ? ((b.runs * 100) / b.balls).toFixed(1) : '-');
const econ = (b) => (b.legalBalls ? ((b.runs * 6) / b.legalBalls).toFixed(2) : '-');

function Table({ caption, head, children }) {
  return (
    <table className="num w-full text-[14px]">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-rule text-[12px] text-ink-3">
          {head.map((h, i) => <th key={h} scope="col" className={`py-1.5 font-medium ${i === 0 ? 'pl-4 text-left' : 'w-9 px-1 text-right last:pr-4 min-[360px]:w-10 min-[360px]:px-1.5'}`}>{h}</th>)}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

const Cell = ({ children, strong, first }) => (
  <td className={`py-1.5 ${first ? 'pl-4 text-left font-sans' : 'w-9 px-1 text-right last:pr-4 min-[360px]:w-10 min-[360px]:px-1.5'} ${strong ? 'font-semibold' : 'text-ink-2'}`}>{children}</td>
);

function Batting({ batters, captains }) {
  return (
    <Table caption="Batting" head={['Batter', 'R', 'B', '4s', '6s', 'SR']}>
      {batters.map((b) => (
        <tr key={b.name} className="border-b border-rule last:border-0">
          <Cell first strong={!b.out}>
            {/* The name, (c) and * stay on one line. Below 360px the name may break after the initial; (c) and * stay with the surname. */}
            <span className="min-[360px]:whitespace-nowrap">{b.name}{captains.includes(b.name) && '\u00a0(c)'}{!b.out && '\u00a0*'}</span>
            {b.out && <span className="ml-1.5 text-[12px] font-normal text-ink-3">{b.dismissal}</span>}
          </Cell>
          <Cell strong>{b.runs}</Cell><Cell>{b.balls}</Cell><Cell>{b.fours}</Cell><Cell>{b.sixes}</Cell><Cell>{sr(b)}</Cell>
        </tr>
      ))}
    </Table>
  );
}

function Bowling({ bowlers, captains }) {
  return (
    <Table caption="Bowling" head={['Bowler', 'O', 'R', 'W', 'Econ']}>
      {bowlers.map((b) => (
        <tr key={b.name} className="border-b border-rule last:border-0">
          <Cell first strong>{b.name}{captains.includes(b.name) && ' (c)'}</Cell><Cell>{b.overs}</Cell><Cell>{b.runs}</Cell><Cell strong>{b.wickets}</Cell><Cell>{econ(b)}</Cell>
        </tr>
      ))}
    </Table>
  );
}

// At the crease and the current bowler, with the whole innings one tap away.
export function PlayerTables({ innings, currentBowler, captains = [] }) {
  if (!innings) return null;
  const atCrease = innings.batters.filter((b) => !b.out);
  const bowling = innings.bowlers.filter((b) => b.name === currentBowler);
  return (
    <section aria-label="Scorecard" className="panel overflow-hidden">
      <Batting batters={atCrease} captains={captains} />
      <div className="border-t border-rule"><Bowling bowlers={bowling} captains={captains} /></div>
      <details className="border-t border-rule">
        <summary className="cursor-pointer px-4 py-2.5 text-[14px] font-medium text-field hover:bg-field-tint">Full scorecard</summary>
        <Batting batters={innings.batters} captains={captains} />
        <p className="border-t border-rule px-4 py-2 text-[14px] text-ink-2">Extras {innings.extras}</p>
        <div className="border-t border-rule"><Bowling bowlers={innings.bowlers} captains={captains} /></div>
      </details>
    </section>
  );
}
