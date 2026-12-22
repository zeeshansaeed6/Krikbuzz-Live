import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';

export const inputClass = 'h-10 w-full rounded-md border border-rule-strong bg-paper px-3 text-[15px] text-ink placeholder:text-ink-3 focus-visible:border-field';
export const primaryButton = 'h-10 rounded-md bg-field px-4 text-[15px] font-semibold text-on-field hover:bg-field-deep disabled:opacity-50';

export function AuthForm({ reason }) {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('signup');
  const [form, setForm] = useState({ name: '', email: '', password: '', code: '' });
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await (mode === 'signup' ? signup(form) : login({ email: form.email, password: form.password, ...(form.code ? { code: form.code } : {}) }));
    } catch (err) {
      if (err.mfa) setNeedCode(true);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel p-4" aria-labelledby="auth-title">
      <h2 id="auth-title" className="text-[21px] font-bold leading-tight">{mode === 'signup' ? 'Create an account' : 'Log in'}</h2>
      <p className="mt-1 pr-8 text-[14px] text-ink-2">{reason}</p>

      {mode === 'signup' && (
        <label className="mt-3 block text-[14px] font-medium">Display name
          <input className={`${inputClass} mt-1 font-normal`} value={form.name} onChange={set('name')} autoComplete="nickname" maxLength={40} required />
        </label>
      )}
      <label className="mt-3 block text-[14px] font-medium">Email
        <input className={`${inputClass} mt-1 font-normal`} type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
      </label>
      <label className="mt-3 block text-[14px] font-medium">Password
        <input className={`${inputClass} mt-1 font-normal`} type="password" value={form.password} onChange={set('password')} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={8} maxLength={128} required />
      </label>

      {mode === 'login' && needCode && (
        <label className="mt-3 block text-[14px] font-medium">Authenticator code
          <input className={`${inputClass} mt-1 font-normal`} value={form.code} onChange={set('code')} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
        </label>
      )}

      {error && <p role="alert" className="mt-3 text-[14px] text-leather-ink">{error}</p>}

      <button disabled={busy} className={`${primaryButton} mt-4 w-full`}>{busy ? 'Please wait' : mode === 'signup' ? 'Create account' : 'Log in'}</button>
      <button type="button" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError(''); }} className="mt-3 w-full text-[14px] text-field underline-offset-2 hover:underline">
        {mode === 'signup' ? 'I already have an account' : 'Create an account instead'}
      </button>
    </form>
  );
}
