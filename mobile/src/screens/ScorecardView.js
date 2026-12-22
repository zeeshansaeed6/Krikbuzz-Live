import { ScrollView, Text, View } from 'react-native';
import { H2, TeamCrest, num } from '../components';
import { fonts, useTheme } from '../theme';

const COL = { width: 44, textAlign: 'right' };

function Row({ cells, head, strong, dim }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: head ? 0 : 1, borderColor: t.rule }}>
      {cells.map((c, i) => (
        <Text key={i} numberOfLines={i === 0 ? 2 : 1} style={[i === 0 ? { flex: 1 } : [COL, num], { color: head ? t.ink3 : dim ? t.ink3 : t.ink, fontSize: head ? 12 : 14, fontWeight: strong && i === 1 ? '700' : '400' }]}>{c}</Text>
      ))}
    </View>
  );
}

// Fall of wickets, read straight from the ball log.
const wicketsOf = (balls, innings) => balls.filter((b) => b.innings === innings && b.wicket);

function Innings({ inn, team, index, balls }) {
  const t = useTheme();
  const falls = wicketsOf(balls, inn.innings);
  return (
    <View style={{ marginTop: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 3, borderTopColor: index === 0 ? t.teamA : t.teamB, paddingTop: 8 }}>
        <TeamCrest team={team} index={index} size={32} />
        <Text style={{ flex: 1, color: t.ink, fontFamily: fonts.display, fontSize: 26 }}>{team.name}</Text>
        <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 30 }}>{inn.runs}/{inn.wickets}</Text>
      </View>
      <Text style={[num, { color: t.ink3, fontSize: 13, marginBottom: 6 }]}>{inn.overs} overs, run rate {inn.runRate.toFixed(2)}, extras {inn.extras}</Text>

      <Row head cells={['Batter', 'R', 'B', '4s', '6s']} />
      {inn.batters.map((b) => (
        <View key={b.name}>
          <Row strong cells={[b.name + (b.out ? '' : '*'), b.runs, b.balls, b.fours, b.sixes]} />
          {b.out && <Text style={{ color: t.ink3, fontSize: 12, marginTop: -4, marginBottom: 6 }}>{b.dismissal}</Text>}
        </View>
      ))}

      <View style={{ height: 14 }} />
      <Row head cells={['Bowler', 'O', 'R', 'W']} />
      {inn.bowlers.map((b) => <Row key={b.name} strong cells={[b.name, b.overs, b.runs, b.wickets]} />)}

      {falls.length > 0 && (
        <View style={{ marginTop: 12 }}>
          <Text style={{ color: t.ink3, fontSize: 12 }}>Fall of wickets</Text>
          <Text style={[num, { color: t.ink2, fontSize: 14, lineHeight: 21 }]}>
            {falls.map((b) => `${b.totalRuns}/${b.totalWickets} (${b.batter}, ${b.label})`).join('   ')}
          </Text>
        </View>
      )}
    </View>
  );
}

export function ScorecardView({ snap, info }) {
  const t = useTheme();
  if (!snap.innings.length) return <Text style={{ color: t.ink3, padding: 16 }}>The scorecard appears after the first ball.</Text>;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <H2>{snap.result || (snap.chase ? `Need ${snap.chase.need} from ${snap.chase.ballsLeft} balls` : 'First innings')}</H2>
      {snap.innings.map((inn, i) => <Innings key={inn.innings} inn={inn} team={info.teams[i]} index={i} balls={snap.balls} />)}
    </ScrollView>
  );
}
