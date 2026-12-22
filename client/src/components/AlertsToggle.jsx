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
    api('/push/key').then((d) => setKey(d.key)).catch(() => {}); // 503 = not set up on this server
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
      <button onClick={toggle} aria-pressed={on} className={`rounded border px-2 py-1 text-sm transition active:scale-95 ${on ? 'border-accent text-accent' : 'border-line text-muted hover:text-ink'}`}>
        {on ? 'Wicket alerts on' : 'Wicket alerts'}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-wicket">{error}</p>}
    </div>
  );
}
