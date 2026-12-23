import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const toBytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// "Wicket alerts" button. Hidden when the browser or server does not support push.
export function AlertsToggle() {
  const [key, setKey] = useState(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');
  const supported = import.meta.env.PROD && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  useEffect(() => {
    if (!supported) return;
    api('/push/key').then((d) => setKey(d.key)).catch(() => {}); // 503 means not set up on this server
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setOn(Boolean(s)));
  }, [supported]);

  if (!supported || !key) return null;

  async function toggle() {
    setError('');
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await api('/push/unsubscribe', { method: 'POST', body: { endpoint: existing.endpoint } });
        await existing.unsubscribe();
        return setOn(false);
      }
      if ((await Notification.requestPermission()) !== 'granted') return setError('Allow notifications in your browser to get wicket alerts.');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
      await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
      setOn(true);
    } catch (e) {
      setError(e.message || 'Could not change wicket alerts.');
    }
  }

  return (
    <div className="text-right">
      <button onClick={toggle} aria-pressed={on}
        className={`h-8 rounded-md border px-2 text-[13px] font-medium min-[360px]:px-2.5 ${on ? 'border-field bg-field-tint text-field' : 'border-rule-strong text-ink-2 hover:border-field'}`}>
        {/* Below 360px a bell stands in for the word, which stays readable to screen readers. */}
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] min-[360px]:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" /></svg>
        <span className="max-[359px]:sr-only sm:hidden">{on ? 'Alerts on' : 'Alerts'}</span><span className="hidden sm:inline">{on ? 'Wicket alerts on' : 'Wicket alerts'}</span>
      </button>
      {error && <p role="alert" className="mt-1 text-[12px] text-leather-ink">{error}</p>}
    </div>
  );
}
