import { useEffect, useState } from 'react';

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return online;
}

export function ConnectionBanner({ status, error, onRetry }) {
  const online = useOnline();
  if (!online) return <div role="status" className="bg-wicket px-4 py-2 text-center text-sm font-medium text-night">You are offline. The score below is the last one we had; it updates when you are back.</div>;
  if (status === 'live' || status === 'loading') return null;
  const reconnecting = status === 'reconnecting';
  return (
    <div role="status" className={`px-4 py-2 text-center text-sm font-medium ${reconnecting ? 'bg-accent text-night' : 'bg-wicket text-night'}`}>
      {reconnecting ? 'Reconnecting… you will catch up on any balls you missed.' : error || 'Cannot load the match.'}
      {!reconnecting && <button onClick={onRetry} className="ml-3 rounded bg-night px-3 py-1 text-ink underline-offset-2 hover:underline">Try again</button>}
    </div>
  );
}
