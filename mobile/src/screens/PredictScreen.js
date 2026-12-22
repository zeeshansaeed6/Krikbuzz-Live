import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { Button, Card, H2 } from '../components';
import { useTheme } from '../theme';

const BUCKETS = ['0-5', '6-10', '11+'];

function AuthForm() {
  const t = useTheme();
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('signup');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const input = { height: 46, borderWidth: 1, borderColor: t.rule, borderRadius: 10, paddingHorizontal: 12, color: t.ink, backgroundColor: t.ground, fontSize: 15, marginTop: 4 };

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await (mode === 'signup' ? signup(form) : login({ email: form.email, password: form.password }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const label = { color: t.ink2, fontSize: 13, fontWeight: '600', marginTop: 10 };
  return (
    <Card style={{ padding: 16 }}>
      <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }}>{mode === 'signup' ? 'Create an account' : 'Log in'}</Text>
      <Text style={{ color: t.ink3, marginTop: 2 }}>You need an account to predict and to see your points.</Text>
      {mode === 'signup' && (<><Text style={label}>Display name</Text><TextInput style={input} value={form.name} onChangeText={set('name')} maxLength={40} autoCapitalize="words" /></>)}
      <Text style={label}>Email</Text>
      <TextInput style={input} value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Text style={label}>Password</Text>
      <TextInput style={input} value={form.password} onChangeText={set('password')} secureTextEntry autoCapitalize="none" />
      {error ? <Text style={{ color: t.leather, marginTop: 10 }}>{error}</Text> : null}
      <View style={{ marginTop: 14, gap: 8 }}>
        <Button title={mode === 'signup' ? 'Create account' : 'Log in'} onPress={submit} disabled={busy} />
        <Button variant="ghost" title={mode === 'signup' ? 'I already have an account' : 'Create a new account'} onPress={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError(''); }} />
      </View>
    </Card>
  );
}

function Leaderboard({ rows, me }) {
  const t = useTheme();
  return (
    <Card>
      <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15, padding: 14, borderBottomWidth: 1, borderColor: t.rule }}>Leaderboard</Text>
      {rows.length === 0 ? <Text style={{ color: t.ink3, padding: 14 }}>No scores yet. Points are added when an over ends.</Text>
        : rows.map((r) => (
          <View key={r.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: t.rule, backgroundColor: r.userId === me ? t.fieldTint : 'transparent' }}>
            <Text style={{ width: 20, color: t.ink3 }}>{r.rank}</Text>
            <Text numberOfLines={1} style={{ flex: 1, color: t.ink }}>{r.name}{r.userId === me ? ' (you)' : ''}</Text>
            {r.streak >= 2 && <Text style={{ color: t.field, backgroundColor: t.fieldTint, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, fontSize: 12, fontWeight: '700', overflow: 'hidden' }}>{r.streak} in a row</Text>}
            <Text style={{ color: t.ink, fontWeight: '700', fontSize: 17 }}>{r.points}</Text>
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
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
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
          {error ? <Text style={{ color: t.leather, marginTop: 8 }}>{error}</Text> : null}
        </Card>
      )}
      <Leaderboard rows={board} me={user?.id} />
    </ScrollView>
  );
}
