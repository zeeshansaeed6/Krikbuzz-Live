import { useEffect, useState } from 'react';

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return online;
}

const bar = 'px-4 py-2 text-center text-[14px] font-medium';

export function ConnectionBanner({ status, error, onRetry }) {
  const online = useOnline();
  if (!online) return <div role="status" className={`${bar} bg-leather text-white`}>You are offline. This is the last score we received.</div>;
  if (status === 'live' || status === 'loading') return null;
  if (status === 'reconnecting') return <div role="status" className={`${bar} bg-ink text-paper`}>Reconnecting. Balls you missed will load when it connects.</div>;
  return (
    <div role="status" className={`${bar} bg-leather text-white`}>
      {error || 'The match could not be loaded.'}
      <button onClick={onRetry} className="ml-3 rounded border border-white/70 px-2.5 py-0.5 hover:bg-white/10">Try again</button>
    </div>
  );
}
