import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { AuthForm } from '../AuthForm';
import { Button, Card, H2 } from '../components';
import { fonts, useTheme } from '../theme';

const BUCKETS = ['0-5', '6-10', '11+'];

function Leaderboard({ rows, me }) {
  const t = useTheme();
  return (
    <Card>
      <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 22, padding: 14, borderBottomWidth: 1, borderColor: t.rule }}>Leaderboard</Text>
      {rows.length === 0 ? <Text style={{ color: t.ink3, padding: 14 }}>No scores yet. Points are added when an over ends.</Text>
        : rows.map((r) => (
          <View key={r.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: t.rule, backgroundColor: r.userId === me ? t.fieldTint : 'transparent' }}>
            <Text style={{ width: 20, color: t.ink3 }}>{r.rank}</Text>
            <Text numberOfLines={1} style={{ flex: 1, color: t.ink }}>{r.name}{r.userId === me ? ' (you)' : ''}</Text>
            {r.streak >= 2 && <Text style={{ color: t.field, backgroundColor: t.fieldTint, borderRadius: 0, paddingHorizontal: 8, paddingVertical: 2, fontSize: 12, fontWeight: '700', overflow: 'hidden' }}>{r.streak} in a row</Text>}
            <Text style={{ color: t.ink, fontWeight: '700', fontSize: 17 }}>{r.points}</Text>
          </View>
        ))}
    </Card>
  );
}

function History({ rows, streak }) {
  const t = useTheme();
  const scored = rows.filter((r) => r.status === 'scored');
  const exact = scored.filter((r) => r.points >= 10).length;
  const points = scored.reduce((n, r) => n + r.points, 0);
  const stat = (label, value) => (
    <View style={{ flex: 1 }}>
      <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 32 }}>{value}</Text>
      <Text style={{ color: t.ink3, fontSize: 12 }}>{label}</Text>
    </View>
  );
  return (
    <Card>
      <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 22, padding: 14, paddingBottom: 4 }}>Your record</Text>
      <Text style={{ color: t.ink3, fontSize: 12, paddingHorizontal: 14 }}>{rows.length === 1 ? 'Your last prediction' : `Your last ${rows.length} predictions`}</Text>
      <View style={{ flexDirection: 'row', padding: 14 }}>
        {stat('Points', points)}
        {stat('Exact hits', scored.length ? `${exact}/${scored.length}` : '0')}
        {stat('In a row', streak || 0)}
      </View>
      {rows.map((r) => (
        <View key={`${r.loop}-${r.innings}-${r.over}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: t.rule }}>
          <Text style={{ flex: 1, color: t.ink, fontSize: 14 }}>Innings {r.innings}, over {r.over}</Text>
          <Text style={{ color: t.ink2, fontSize: 14 }}>You: {r.bucket}</Text>
          <Text style={{ width: 84, textAlign: 'right', color: r.status === 'scored' ? (r.points >= 10 ? t.field : t.ink2) : t.ink3, fontSize: 14, fontWeight: '600' }}>
            {r.status === 'scored' ? `${r.actualRuns} runs, +${r.points}` : 'Pending'}
          </Text>
        </View>
      ))}
    </Card>
  );
}

export function PredictScreen({ events, lastBall }) {
  const t = useTheme();
  const { token, user, logout } = useAuth();
  const [mine, setMine] = useState(null);
  const [board, setBoard] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadMine = useCallback(() => (token ? api('/matches/demo/predictions/mine', { token }).then(setMine).catch((e) => setError(e.message)) : null), [token]);
  const loadBoard = useCallback(() => api('/matches/demo/leaderboard').then((d) => setBoard(d.leaderboard)).catch(() => {}), []);

  useEffect(() => { loadBoard(); }, [loadBoard]);
  useEffect(() => { loadMine(); }, [loadMine, lastBall?.loop, lastBall?.innings, lastBall?.over]);
  const pushed = [...events].reverse().find((e) => e.type === 'leaderboard');
  useEffect(() => { if (pushed) { setBoard(pushed.leaderboard); loadMine(); } }, [pushed, loadMine]);

  async function pick(bucket) {
    setBusy(true);
    setError('');
    try {
      await api('/matches/demo/predictions', { method: 'POST', token, body: { innings: mine.next.innings, over: mine.next.over, bucket } });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      loadMine();
    }
  }

  const next = mine?.next;
  const already = next && mine.predictions.find((p) => p.innings === next.innings && p.over === next.over && p.loop === next.loop);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
      {!token ? <AuthForm /> : (
        <Card style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 12 }}>
            <H2>Runs in the next over</H2>
            <Text onPress={logout} style={{ color: t.field, fontWeight: '600' }}>Log out ({user?.name})</Text>
          </View>
          {!mine ? <Text style={{ color: t.ink3 }}>Loading...</Text> : !next ? (
            <Text style={{ color: t.ink3 }}>This is the last over of the match. Predictions open again when the next match starts.</Text>
          ) : (
            <>
              <Text style={{ color: t.ink3 }}>Innings {next.innings}, over {next.over}. {already ? `You picked ${already.bucket}.` : 'Closes when its first ball is bowled.'}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                {BUCKETS.map((b) => {
                  const chosen = already?.bucket === b;
                  return (
                    <View key={b} style={{ flex: 1 }}>
                      <Button title={b} onPress={() => pick(b)} disabled={busy || Boolean(already)} variant={chosen ? 'solid' : 'ghost'} />
                    </View>
                  );
                })}
              </View>
              <Text style={{ color: t.ink3, fontSize: 12, marginTop: 8 }}>10 points for the exact range, 3 for a neighbouring one.</Text>
            </>
          )}
          {error ? <Text style={{ color: t.leatherInk, marginTop: 8 }}>{error}</Text> : null}
        </Card>
      )}
      {token && mine?.predictions?.length > 0 && <History rows={mine.predictions} streak={board.find((r) => r.userId === user?.id)?.streak} />}
      <Leaderboard rows={board} me={user?.id} />
    </ScrollView>
  );
}
