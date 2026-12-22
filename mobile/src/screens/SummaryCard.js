import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { H2, num } from '../components';
import { fonts, useTheme } from '../theme';

const perOver = (balls, innings, count) => {
  const runs = Array(count).fill(null);
  balls.filter((b) => b.innings === innings).forEach((b) => { runs[b.over - 1] = (runs[b.over - 1] || 0) + b.runs; });
  return runs;
};

// Shown on the Live screen once the match has a result.
export function SummaryCard({ snap, info }) {
  const t = useTheme();
  const { token } = useAuth();
  const [mine, setMine] = useState(null);
  useEffect(() => { if (token) api('/matches/demo/predictions/mine', { token }).then(setMine).catch(() => setMine(null)); }, [token, snap.result]);

  const series = snap.innings.map((inn) => perOver(snap.balls, inn.innings, info.oversPerInnings));
  const max = Math.max(6, ...series.flat().map((r) => r || 0));
  const scored = (mine?.predictions || []).filter((p) => p.loop === snap.loop && p.status === 'scored');
  const points = scored.reduce((sum, p) => sum + p.points, 0);

  return (
    <View style={{ borderTopWidth: 3, borderTopColor: t.field, paddingTop: 10, marginBottom: 20 }} accessible accessibilityLabel={`Match summary. ${snap.result}`}>
      <Text style={{ color: t.ink3, fontSize: 13 }}>Match complete</Text>
      <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 34, lineHeight: 36 }}>{snap.result}</Text>

      <View style={{ marginTop: 14 }}>
        <H2>Runs by over</H2>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 84, gap: 10, borderBottomWidth: 1, borderColor: t.ruleStrong }}>
          {Array.from({ length: info.oversPerInnings }, (_, o) => (
            <View key={o} style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
              {series.map((s, i) => (
                <View key={i} style={{ flex: 1, height: s[o] == null ? 0 : Math.max(3, (s[o] / max) * 76), backgroundColor: i === 0 ? t.teamA : t.teamB }} />
              ))}
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          {Array.from({ length: info.oversPerInnings }, (_, o) => <Text key={o} style={[num, { flex: 1, textAlign: 'center', color: t.ink3, fontSize: 12 }]}>{o + 1}</Text>)}
        </View>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
          {info.teams.map((team, i) => (
            <View key={team.short} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 10, height: 10, backgroundColor: i === 0 ? t.teamA : t.teamB }} />
              <Text style={{ color: t.ink2, fontSize: 13 }}>{team.name}</Text>
            </View>
          ))}
        </View>
      </View>

      {snap.summaries?.map((s) => (
        <Text key={s.innings} style={{ color: t.ink2, fontSize: 14, marginTop: 10, lineHeight: 20 }}>{s.headline}</Text>
      ))}

      {token && (
        <Text style={{ color: t.ink, fontWeight: '600', fontSize: 15, marginTop: 12 }}>
          {scored.length ? `Your predictions: ${points} points from ${scored.length} scored over${scored.length === 1 ? '' : 's'}.` : 'You made no scored predictions in this match.'}
        </Text>
      )}
    </View>
  );
}
