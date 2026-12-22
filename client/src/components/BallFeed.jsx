import { useState } from 'react';
import { BallMark } from './BallMark.jsx';
import { ballSentence } from '../lib/format.js';

export function BallFeedSkeleton() {
  return (
    <div className="panel divide-y divide-rule" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => <div key={i} className="px-4 py-3"><div className="skeleton h-8 w-full" /></div>)}
    </div>
  );
}

// Newest over first. Inside an over, newest ball first.
function groupByOver(balls) {
  const groups = [];
  for (const b of [...balls].reverse()) {
    const key = `${b.innings}-${b.over}`;
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) groups.push((g = { key, innings: b.innings, over: b.over, balls: [] }));
    g.balls.push(b);
  }
  return groups;
}

export function BallFeed({ balls, teams }) {
  const [all, setAll] = useState(false);
  if (!balls.length) return <p className="panel px-4 py-6 text-center text-ink-3">No balls bowled yet.</p>;
  const every = groupByOver(balls);
  const groups = all ? every : every.slice(0, 1);
  const newest = balls[balls.length - 1].seq;

  return (
    <div className="panel overflow-hidden">
      {groups.map((g) => {
        const latest = g.balls[0];
        const runs = g.balls.reduce((s, b) => s + b.runs, 0);
        const wickets = g.balls.filter((b) => b.wicket).length;
        return (
          <section key={g.key} aria-label={`Over ${g.over}, innings ${g.innings}`} className="border-b border-rule last:border-0">
            <header className="flex items-center justify-between bg-ground px-4 py-1.5 text-[13px]">
              <h3 className="text-[18px] font-bold">Over {g.over}</h3>
              <p className="num text-ink-2">
                {runs} run{runs === 1 ? '' : 's'}{wickets > 0 && `, ${wickets} wicket${wickets === 1 ? '' : 's'}`}
                <span className="ml-2 text-ink-3">{teams[g.innings - 1].short} {latest.totalRuns}/{latest.totalWickets}</span>
              </p>
            </header>
            <ol>
              {g.balls.map((b) => (
                <li key={b.seq} className={`flex items-start gap-3 border-t border-rule px-4 py-2.5 first:border-0 ${b.wicket ? 'bg-leather-tint' : ''} ${b.seq === newest ? '' : ''}`}>
                  <span className="num w-8 shrink-0 pt-1 text-[13px] text-ink-3">{b.label}</span>
                  <BallMark ball={b} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{ballSentence(b)}</p>
                    {b.commentary && <p className="mt-0.5 text-[14px] text-ink-2">{b.commentary}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {every.length > 1 && (
        <button onClick={() => setAll((a) => !a)} aria-expanded={all} className="w-full border-t border-rule px-4 py-3 text-[14px] font-semibold text-field hover:bg-field-tint">
          {all ? 'Show fewer overs' : `Show ${every.length - 1} earlier over${every.length - 1 === 1 ? '' : 's'}`}
        </button>
      )}
    </div>
  );
}
