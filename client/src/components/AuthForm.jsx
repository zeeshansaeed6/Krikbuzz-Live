import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';

const field = 'mt-1 w-full rounded-lg border border-line bg-night px-3 py-2.5 text-ink placeholder:text-muted/70 focus-visible:border-accent';

export function AuthForm({ reason }) {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('signup');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await (mode === 'signup' ? signup(form) : login({ email: form.email, password: form.password }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-card border border-line bg-surface p-4" aria-labelledby="auth-title">
      <h2 id="auth-title" className="text-lg font-semibold">{mode === 'signup' ? 'Join the match' : 'Welcome back'}</h2>
      <p className="mt-1 text-sm text-muted">{reason}</p>

      {mode === 'signup' && (
        <label className="mt-3 block text-sm">Display name
          <input className={field} value={form.name} onChange={set('name')} autoComplete="nickname" maxLength={40} required />
        </label>
      )}
      <label className="mt-3 block text-sm">Email
        <input className={field} type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
      </label>
      <label className="mt-3 block text-sm">Password
        <input className={field} type="password" value={form.password} onChange={set('password')} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required />
      </label>

      {error && <p role="alert" className="mt-3 text-sm text-wicket">{error}</p>}

      <button disabled={busy} className="mt-4 w-full rounded-lg bg-accent py-2.5 font-semibold text-night transition active:scale-[0.97] disabled:opacity-60">
        {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'}
      </button>
      <button type="button" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError(''); }} className="mt-3 w-full text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
        {mode === 'signup' ? 'Already have an account? Log in' : 'New here? Create an account'}
      </button>
    </form>
  );
}
