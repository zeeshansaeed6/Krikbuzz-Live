export function ConnectionBanner({ status, error, onRetry }) {
  if (status === 'live' || status === 'loading') return null;
  const reconnecting = status === 'reconnecting';
  return (
    <div role="status" className={`px-4 py-2 text-center text-sm font-medium ${reconnecting ? 'bg-accent text-night' : 'bg-wicket text-night'}`}>
      {reconnecting ? 'Reconnecting… you will catch up on any balls you missed.' : error || 'Cannot load the match.'}
      {!reconnecting && <button onClick={onRetry} className="ml-3 rounded bg-night px-3 py-1 text-ink underline-offset-2 hover:underline">Try again</button>}
    </div>
  );
}
