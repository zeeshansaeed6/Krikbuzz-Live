import { useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { BallMark, Card, Chip, H2, TeamCrest, num } from '../components';
import { ballKind, ballSentence } from '../format';
import { fonts, useTheme } from '../theme';
import { ChatView } from './ChatView';
import { SummaryCard } from './SummaryCard';
import { ScorecardView } from './ScorecardView';

function TeamRow({ team, index, inn, batting }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: batting ? 1 : 0.8, borderTopWidth: 3, borderTopColor: batting ? (index === 0 ? t.teamA : t.teamB) : 'transparent', paddingTop: 8 }}>
      <TeamCrest team={team} index={index} size={batting ? 44 : 36} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontSize: 15, fontWeight: '600' }}>
          {team.name}{batting ? '  ' : ''}{batting && <Text style={{ color: t.field, fontSize: 11, fontWeight: '700' }}>BATTING</Text>}
        </Text>
        {inn && <Text style={[num, { color: t.ink3, fontSize: 13 }]}>{inn.overs} overs</Text>}
      </View>
      {inn ? (
        <Text style={[{ color: batting ? t.ink : t.ink2, fontFamily: fonts.display, fontSize: batting ? 56 : 32, lineHeight: batting ? 58 : 34 }]}>
          {inn.runs}<Text style={{ color: t.ink3 }}>/</Text>{inn.wickets}
        </Text>
      ) : <Text style={{ color: t.ink3 }}>Yet to bat</Text>}
    </View>
  );
}

function Scoreboard({ snap, info }) {
  const t = useTheme();
  const idx = snap.innings.length - 1;
  if (idx < 0) return <Card style={{ padding: 16 }}><Text style={{ color: t.ink3 }}>Waiting for the first ball.</Text></Card>;
  const inn = snap.innings[idx];
  const innBalls = snap.balls.filter((b) => b.innings === inn.innings);
  const lastOver = innBalls.length ? innBalls[innBalls.length - 1].over : 1;
  const thisOver = innBalls.filter((b) => b.over === lastOver);
  const total = info.oversPerInnings * 6;
  const chase = snap.chase;
  const done = Boolean(snap.result);
  const pct = chase ? Math.min(1, inn.runs / snap.target) : Math.min(1, inn.legalBalls / total);

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderColor: t.rule }}>
        <Text style={{ color: t.ink3, fontSize: 13 }}>{info.title}</Text>
        {done ? <Text style={{ color: t.ink2, fontWeight: '600', fontSize: 13 }}>Match complete</Text>
          : <View style={{ backgroundColor: t.leather, borderRadius: 0, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 12, letterSpacing: 1 }}>LIVE</Text></View>}
      </View>
      <View style={{ padding: 16, gap: 12 }}>
        {info.teams.map((team, i) => <TeamRow key={team.short} team={team} index={i} inn={snap.innings[i]} batting={i === idx && !done} />)}
      </View>
      <View style={{ borderTopWidth: 1, borderColor: t.rule, padding: 16 }}>
        <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 24, letterSpacing: 0.3 }}>
          {done ? snap.result : chase ? `Need ${chase.need} from ${chase.ballsLeft} ball${chase.ballsLeft === 1 ? '' : 's'}` : snap.target ? `Target ${snap.target}` : 'First innings'}
        </Text>
        {!done && (
          <>
            <View style={{ height: 6, backgroundColor: t.rule, marginTop: 8, overflow: 'hidden' }}>
              <View style={{ height: 6, width: `${pct * 100}%`, backgroundColor: chase ? t.teamB : t.teamA }} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {chase && <Chip label="Target" value={snap.target} />}
              <Chip label="Run rate" value={inn.runRate.toFixed(2)} />
              {chase ? <Chip label="Required" value={chase.requiredRate.toFixed(2)} hot={chase.requiredRate > inn.runRate + 2} />
                : <Chip label="Projected" value={Math.round(inn.runRate * info.oversPerInnings)} />}
            </View>
          </>
        )}
      </View>
      <View style={{ borderTopWidth: 1, borderColor: t.rule, paddingHorizontal: 16, paddingVertical: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
          <Text style={{ color: t.ink3, fontSize: 13, marginRight: 4 }}>Over {lastOver}</Text>
          {thisOver.map((b) => <BallMark key={b.seq} ball={b} size={38} />)}
        </ScrollView>
      </View>
    </Card>
  );
}

function KeyMoments({ balls }) {
  const t = useTheme();
  const moments = balls.filter((b) => ['wicket', 'four', 'six'].includes(ballKind(b))).slice(-8).reverse();
  if (!moments.length) return null;
  return (
    <View style={{ marginTop: 16 }}>
      <H2>Key moments</H2>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {moments.map((b) => (
          <Card key={b.seq} style={{ width: 210, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
            <BallMark ball={b} />
            <View style={{ flex: 1 }}>
              <Text style={[num, { color: t.ink3, fontSize: 12 }]}>{b.label}</Text>
              <Text numberOfLines={1} style={{ color: t.ink, fontWeight: '600', fontSize: 13 }}>{b.wicket ? `${b.batter} ${b.dismissal}` : `${b.batter} hits ${b.batRuns === 6 ? 'a six' : 'a four'}`}</Text>
              <Text numberOfLines={1} style={{ color: t.ink3, fontSize: 12 }}>off {b.bowler}</Text>
            </View>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

function RunsByOver({ snap, info }) {
  const t = useTheme();
  const inn = snap.innings.length;
  const overs = {};
  snap.balls.filter((b) => b.innings === inn).forEach((b) => {
    const o = overs[b.over] || (overs[b.over] = { runs: 0, wickets: 0 });
    o.runs += b.runs; if (b.wicket) o.wickets += 1;
  });
  const list = Array.from({ length: info.oversPerInnings }, (_, i) => overs[i + 1]);
  const max = Math.max(6, ...list.map((o) => o?.runs || 0));
  if (!Object.keys(overs).length) return null;
  return (
    <View style={{ marginTop: 16 }} accessible accessibilityLabel={`Runs by over: ${list.map((o, i) => (o ? `over ${i + 1}, ${o.runs}` : '')).filter(Boolean).join('; ')}`}>
      <H2>Runs by over</H2>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 96, gap: 8, borderBottomWidth: 1, borderColor: t.ruleStrong }}>
        {list.map((o, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
            {o && <Text style={[num, { color: t.ink2, fontSize: 12, marginBottom: 2 }]}>{o.runs}</Text>}
            <View style={{ width: '100%', height: o ? Math.max(3, (o.runs / max) * 64) : 0, backgroundColor: o?.wickets ? t.leather : t.teamA }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        {list.map((_, i) => <Text key={i} style={[num, { flex: 1, textAlign: 'center', color: t.ink3, fontSize: 12 }]}>{i + 1}</Text>)}
      </View>
    </View>
  );
}

function Performers({ snap, info }) {
  const t = useTheme();
  const batters = snap.innings.flatMap((i) => i.batters.map((b) => ({ ...b, team: i.innings - 1 })));
  const top = batters.reduce((a, b) => (!a || b.runs > a.runs ? b : a), null);
  if (!top || top.runs === 0) return null;
  const bowlers = snap.innings.flatMap((i) => i.bowlers.map((b) => ({ ...b, team: 2 - i.innings })));
  const bowl = bowlers.reduce((a, b) => (!a || b.wickets * 100 - b.runs > a.wickets * 100 - a.runs ? b : a), null);
  const row = (title, r, line) => (
    <Card style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
      <TeamCrest team={info.teams[r.team]} index={r.team} size={32} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink3, fontSize: 11 }}>{title}</Text>
        <Text numberOfLines={1} style={{ color: t.ink, fontWeight: '600', fontSize: 14 }}>{r.name}</Text>
        <Text style={[num, { color: t.ink2, fontSize: 12 }]}>{line}</Text>
      </View>
    </Card>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
      {row('Top scorer', top, `${top.runs} off ${top.balls}`)}
      {bowl && row('Best bowler', bowl, `${bowl.wickets}/${bowl.runs}`)}
    </View>
  );
}

function LiveFeed({ snap, info, onRefresh }) {
  const t = useTheme();
  const feed = [...snap.balls].reverse().slice(0, 60);
  return (
    <FlatList
      data={feed}
      keyExtractor={(b) => String(b.seq)}
      onRefresh={onRefresh}
      refreshing={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      ListHeaderComponent={
        <View>
          {snap.result && <SummaryCard snap={snap} info={info} />}
          <Scoreboard snap={snap} info={info} />
          <Performers snap={snap} info={info} />
          <RunsByOver snap={snap} info={info} />
          <KeyMoments balls={snap.balls} />
          <View style={{ marginTop: 20 }}><H2>Ball by ball</H2></View>
        </View>
      }
      ListEmptyComponent={<Text style={{ color: t.ink3 }}>No balls bowled yet.</Text>}
      renderItem={({ item: b }) => (
        <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderColor: t.rule, backgroundColor: b.wicket ? t.leatherTint : 'transparent', paddingHorizontal: b.wicket ? 8 : 0 }}>
          <Text style={[num, { width: 30, color: t.ink3, fontSize: 13, paddingTop: 8 }]}>{b.label}</Text>
          <BallMark ball={b} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.ink, fontWeight: '600', fontSize: 14 }}>{ballSentence(b)}</Text>
            {b.commentary ? <Text style={{ color: t.ink2, fontSize: 14, marginTop: 2 }}>{b.commentary}</Text> : null}
          </View>
        </View>
      )}
    />
  );
}

const VIEWS = [['live', 'Live'], ['card', 'Scorecard'], ['chat', 'Chat']];

// Segmented control above the match views, so the bottom tabs stay at four.
function Segmented({ value, onChange }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: t.ruleStrong }}>
      {VIEWS.map(([key, label]) => (
        <Pressable key={key} onPress={() => onChange(key)} accessibilityRole="tab" accessibilityState={{ selected: value === key }} style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: value === key ? t.field : 'transparent' }}>
          <Text style={{ color: value === key ? t.field : t.ink3, fontWeight: value === key ? '700' : '500', fontSize: 14 }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function LiveScreen({ snap, info, events, onRefresh }) {
  const [view, setView] = useState('live');
  if (!snap || !info) return <View style={{ padding: 16 }}><Card style={{ height: 220 }} /></View>;
  return (
    <View style={{ flex: 1 }}>
      <Segmented value={view} onChange={setView} />
      {view === 'live' && <LiveFeed snap={snap} info={info} onRefresh={onRefresh} />}
      {view === 'card' && <ScorecardView snap={snap} info={info} />}
      {view === 'chat' && <ChatView events={events} />}
    </View>
  );
}
