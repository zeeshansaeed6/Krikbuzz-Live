import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useAuth } from './auth';
import { api } from './api';
import { Button, Card } from './components';
import { useTheme } from './theme';

export function AuthForm({ reason = 'You need an account to predict and to see your points.' }) {
  const t = useTheme();
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('signup');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentNote, setSentNote] = useState('');
  const switchTo = (next) => { setMode(next); setError(''); setSentNote(''); };
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const input = { height: 46, borderWidth: 1, borderColor: t.ruleStrong, borderRadius: 4, paddingHorizontal: 12, color: t.ink, backgroundColor: t.paper, fontSize: 15, marginTop: 4 };

  async function submit() {
    setBusy(true);
    setError('');
    try {
      if (mode === 'forgot') {
        const { message } = await api('/auth/forgot-password', { method: 'POST', body: { email: form.email } });
        return setSentNote(message);
      }
      await (mode === 'signup' ? signup(form) : login({ email: form.email, password: form.password }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const label = { color: t.ink2, fontSize: 13, fontWeight: '600', marginTop: 10 };
  if (mode === 'forgot') {
    return (
      <Card style={{ padding: 16, backgroundColor: t.paper, borderWidth: 1, borderColor: t.ruleStrong, borderTopColor: t.ruleStrong }}>
        <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }}>Reset your password</Text>
        {sentNote ? (
          <Text accessibilityLiveRegion="polite" style={{ color: t.ink2, marginTop: 6 }}>{sentNote} The link opens in your browser. Check your spam folder too.</Text>
        ) : (
          <>
            <Text style={{ color: t.ink3, marginTop: 2 }}>Enter the email you signed up with. We will send a link to set a new password.</Text>
            <Text style={label}>Email</Text>
            <TextInput style={input} value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            {error ? <Text style={{ color: t.leatherInk, marginTop: 10 }}>{error}</Text> : null}
          </>
        )}
        <View style={{ marginTop: 14, gap: 8 }}>
          {!sentNote && <Button title={busy ? 'Sending' : 'Send reset link'} onPress={submit} disabled={busy} />}
          <Button variant="ghost" title="Back to log in" onPress={() => switchTo('login')} />
        </View>
      </Card>
    );
  }
  return (
    <Card style={{ padding: 16, backgroundColor: t.paper, borderWidth: 1, borderColor: t.ruleStrong, borderTopColor: t.ruleStrong }}>
      <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }}>{mode === 'signup' ? 'Create an account' : 'Log in'}</Text>
      <Text style={{ color: t.ink3, marginTop: 2 }}>{reason}</Text>
      {mode === 'signup' && (<><Text style={label}>Display name</Text><TextInput style={input} value={form.name} onChangeText={set('name')} maxLength={40} autoCapitalize="words" /></>)}
      <Text style={label}>Email</Text>
      <TextInput style={input} value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Text style={label}>Password</Text>
      <TextInput style={input} value={form.password} onChangeText={set('password')} secureTextEntry autoCapitalize="none" />
      {mode === 'login' && <Button variant="ghost" title="Forgot password?" onPress={() => switchTo('forgot')} />}
      {error ? <Text style={{ color: t.leatherInk, marginTop: 10 }}>{error}</Text> : null}
      <View style={{ marginTop: 14, gap: 8 }}>
        <Button title={mode === 'signup' ? 'Create account' : 'Log in'} onPress={submit} disabled={busy} />
        <Button variant="ghost" title={mode === 'signup' ? 'I already have an account' : 'Create a new account'} onPress={() => switchTo(mode === 'signup' ? 'login' : 'signup')} />
      </View>
    </Card>
  );
}

