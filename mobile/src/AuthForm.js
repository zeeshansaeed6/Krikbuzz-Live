import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useAuth } from './auth';
import { Button, Card } from './components';
import { useTheme } from './theme';

export function AuthForm({ reason = 'You need an account to predict and to see your points.' }) {
  const t = useTheme();
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('signup');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const input = { height: 46, borderWidth: 1, borderColor: t.ruleStrong, borderRadius: 4, paddingHorizontal: 12, color: t.ink, backgroundColor: t.paper, fontSize: 15, marginTop: 4 };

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
    <Card style={{ padding: 16, backgroundColor: t.paper, borderWidth: 1, borderColor: t.ruleStrong, borderTopColor: t.ruleStrong }}>
      <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }}>{mode === 'signup' ? 'Create an account' : 'Log in'}</Text>
      <Text style={{ color: t.ink3, marginTop: 2 }}>{reason}</Text>
      {mode === 'signup' && (<><Text style={label}>Display name</Text><TextInput style={input} value={form.name} onChangeText={set('name')} maxLength={40} autoCapitalize="words" /></>)}
      <Text style={label}>Email</Text>
      <TextInput style={input} value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Text style={label}>Password</Text>
      <TextInput style={input} value={form.password} onChangeText={set('password')} secureTextEntry autoCapitalize="none" />
      {error ? <Text style={{ color: t.leatherInk, marginTop: 10 }}>{error}</Text> : null}
      <View style={{ marginTop: 14, gap: 8 }}>
        <Button title={mode === 'signup' ? 'Create account' : 'Log in'} onPress={submit} disabled={busy} />
        <Button variant="ghost" title={mode === 'signup' ? 'I already have an account' : 'Create a new account'} onPress={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError(''); }} />
      </View>
    </Card>
  );
}

