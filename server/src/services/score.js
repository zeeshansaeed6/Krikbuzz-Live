// All scoring maths lives here, in pure functions, so it is easy to test.
// A "ball" is one stored delivery (see models/Ball.js).

export const oversText = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

const round2 = (n) => Math.round(n * 100) / 100;

// Runs per over so far. Only legal deliveries count towards overs.
export const runRate = (runs, legalBalls) => (legalBalls === 0 ? 0 : round2((runs * 6) / legalBalls));

// Totals for one innings from its balls (any order is fine, we sort by seq).
export function computeInnings(allBalls) {
  const balls = [...allBalls].sort((a, b) => a.seq - b.seq);
  const batters = new Map();
  const bowlers = new Map();
  let runs = 0, wickets = 0, legalBalls = 0, extras = 0;

  for (const b of balls) {
    runs += b.runs;
    extras += b.extraRuns;
    if (b.legal) legalBalls += 1;
    if (b.wicket) wickets += 1;

    const bat = batters.get(b.batter) || { name: b.batter, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: null };
    batters.set(b.batter, bat);
    if (b.extraType !== 'wide') bat.balls += 1; // a wide is not a ball faced
    bat.runs += b.batRuns;
    if (b.batRuns === 4) bat.fours += 1;
    if (b.batRuns === 6) bat.sixes += 1;
    if (b.wicket) { bat.out = true; bat.dismissal = b.dismissal; }

    const bowl = bowlers.get(b.bowler) || { name: b.bowler, legalBalls: 0, runs: 0, wickets: 0 };
    bowlers.set(b.bowler, bowl);
    if (b.legal) bowl.legalBalls += 1;
    // byes and leg byes are not charged to the bowler
    bowl.runs += b.extraType === 'bye' || b.extraType === 'legbye' ? 0 : b.runs;
    if (b.wicket && b.dismissal !== 'run out') bowl.wickets += 1;
  }

  return {
    runs,
    wickets,
    legalBalls,
    overs: oversText(legalBalls),
    runRate: runRate(runs, legalBalls),
    extras,
    batters: [...batters.values()],
    bowlers: [...bowlers.values()].map((x) => ({ ...x, overs: oversText(x.legalBalls) })),
  };
}

// Runs scored in one over (extras included).
export const overRuns = (balls, over) => balls.filter((b) => b.over === over).reduce((s, b) => s + b.runs, 0);

export const BUCKETS = ['0-5', '6-10', '11+'];
export const bucketFor = (runs) => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');

// Fans get 10 for the exact bucket, 3 for a neighbouring one, otherwise 0.
export function predictionPoints(predicted, actualRuns) {
  const gap = Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(bucketFor(actualRuns)));
  return gap === 0 ? 10 : gap === 1 ? 3 : 0;
}

export function matchResult(first, second, teams) {
  if (!first || !second) return null;
  const target = first.runs + 1;
  if (second.runs >= target) return `${teams[1].name} won by ${10 - second.wickets} wickets`;
  if (second.runs === first.runs) return 'Match tied';
  return `${teams[0].name} won by ${first.runs - second.runs} runs`;
}

// Runs and legal balls since the last wicket fell.
export function partnership(inningsBalls) {
  let runs = 0, balls = 0;
  for (let i = inningsBalls.length - 1; i >= 0 && !inningsBalls[i].wicket; i--) {
    runs += inningsBalls[i].runs;
    if (inningsBalls[i].legal) balls += 1;
  }
  return { runs, balls };
}

// The balls of the over that was bowled last (what the scoreboard shows as "this over").
export function currentOverBalls(inningsBalls) {
  const last = inningsBalls[inningsBalls.length - 1];
  return last ? inningsBalls.filter((b) => b.over === last.over) : [];
}

// Everything the scoreboard needs, worked out from the balls of ONE match run (one loop).
// Used by the server snapshot and by the browser, so both always agree.
export function deriveMatch(loopBalls, teams, oversPerInnings) {
  const innings = [1, 2]
    .map((n) => loopBalls.filter((b) => b.innings === n))
    .filter((balls) => balls.length)
    .map((balls) => ({ innings: balls[0].innings, ...computeInnings(balls), finished: balls[balls.length - 1].inningsEnd, balls }));
  const [first, second] = innings;
  const target = first?.finished ? first.runs + 1 : null;
  const ballsLeft = second ? oversPerInnings * 6 - second.legalBalls : 0;
  return {
    current: innings.length ? innings[innings.length - 1].innings : null,
    target,
    chase: second && !second.finished && target
      ? { need: target - second.runs, ballsLeft, requiredRate: runRate(target - second.runs, ballsLeft) }
      : null,
    result: second?.finished ? matchResult(first, second, teams) : null,
    innings: innings.map(({ balls, ...stats }) => stats),
    inningsBalls: innings.map((i) => i.balls),
  };
}
