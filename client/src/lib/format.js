// Short text shown inside a ball circle, e.g. "4", "W", "Wd", "1Nb".
export function ballSymbol(b) {
  if (b.wicket) return 'W';
  if (b.extraType === 'wide') return b.extraRuns > 1 ? `${b.extraRuns}Wd` : 'Wd';
  if (b.extraType === 'noball') return b.batRuns ? `${b.runs}Nb` : 'Nb';
  if (b.extraType === 'bye') return `${b.extraRuns}B`;
  if (b.extraType === 'legbye') return `${b.extraRuns}Lb`;
  return b.runs === 0 ? '•' : String(b.runs);
}

// Which colour family a ball belongs to.
export const ballKind = (b) => (b.wicket ? 'wicket' : b.batRuns === 6 ? 'six' : b.batRuns === 4 ? 'four' : b.extraType ? 'extra' : 'plain');

export function ballSentence(b) {
  const who = `${b.bowler} to ${b.batter}`;
  if (b.wicket) return `${who}, OUT, ${b.dismissal}`;
  if (b.extraType === 'wide') return `${who}, wide${b.extraRuns > 1 ? `, ${b.extraRuns} runs` : ''}`;
  if (b.extraType === 'noball') return `${who}, no-ball${b.batRuns ? `, ${b.batRuns} off the bat` : ''}`;
  if (b.extraType === 'bye') return `${who}, ${b.extraRuns} bye${b.extraRuns > 1 ? 's' : ''}`;
  if (b.extraType === 'legbye') return `${who}, ${b.extraRuns} leg bye${b.extraRuns > 1 ? 's' : ''}`;
  if (b.batRuns === 6) return `${who}, SIX`;
  if (b.batRuns === 4) return `${who}, FOUR`;
  return `${who}, ${b.runs === 0 ? 'no run' : b.runs === 1 ? '1 run' : `${b.runs} runs`}`;
}
