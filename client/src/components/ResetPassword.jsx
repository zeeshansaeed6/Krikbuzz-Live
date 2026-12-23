import { useState } from 'react';
import { api } from '../lib/api.js';
import { inputClass, primaryButton } from './AuthForm.jsx';

// The token comes after "#" in the emailed link, so it is never sent to a server or kept in its logs.
// Read it once, then remove it from the address bar and the history.
const tokenFromLink = () => {
  const token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
  if (location.hash) history.replaceState(null, '', location.pathname);
  return token;
};

export function ResetPassword() {
  const [token] = useState(tokenFromLink);
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [state, setState] = useState(token ? 'form' : 'invalid'); // form | busy | done | invalid
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) return setError('The two passwords do not match.');
    setState('busy');
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, password: form.password } });
      setState('done');
    } catch (err) {
      setError(err.message);
      setState(err.status === 400 && /link/.test(err.message) ? 'invalid' : 'form');
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-ground px-4 py-10">
      <section className="panel w-[min(92vw,400px)] p-5" aria-labelledby="reset-title">
        <p className="text-[13px] font-semibold text-ink-3">Krikbuzz Live</p>
        <h1 id="reset-title" className="mt-1 text-[22px] font-bold leading-tight">
          {state === 'done' ? 'Password changed' : state === 'invalid' ? 'This link does not work' : 'Set a new password'}
        </h1>

        {state === 'done' && (
          <>
            <p role="status" className="mt-2 text-[14px] text-ink-2">Log in with your new password. You have been logged out on every other device.</p>
            <a href="/" className={`${primaryButton} mt-4 grid w-full place-items-center`}>Go to the match</a>
          </>
        )}

        {state === 'invalid' && (
          <>
            <p role="alert" className="mt-2 text-[14px] text-ink-2">{error || 'The link is incomplete.'} Reset links work once and expire after 15 minutes.</p>
            <a href="/" className={`${primaryButton} mt-4 grid w-full place-items-center`}>Ask for a new link</a>
            <p className="mt-2 text-[13px] text-ink-3">Open Log in, then "Forgot password?".</p>
          </>
        )}

        {(state === 'form' || state === 'busy') && (
          <form onSubmit={onSubmit}>
            <label className="mt-3 block text-[14px] font-medium">New password
              <input className={`${inputClass} mt-1 font-normal`} type="password" value={form.password} onChange={set('password')} autoComplete="new-password" minLength={8} maxLength={128} required autoFocus />
            </label>
            <p className="mt-1 text-[13px] text-ink-3">8 to 128 characters.</p>
            <label className="mt-3 block text-[14px] font-medium">Repeat the new password
              <input className={`${inputClass} mt-1 font-normal`} type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" minLength={8} maxLength={128} required />
            </label>
            {error && <p role="alert" className="mt-3 text-[14px] text-leather-ink">{error}</p>}
            <button disabled={state === 'busy'} className={`${primaryButton} mt-4 w-full`}>{state === 'busy' ? 'Saving' : 'Save new password'}</button>
          </form>
        )}
      </section>
    </main>
  );
}
