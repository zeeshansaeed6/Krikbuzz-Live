import { useEffect, useRef } from 'react';
import { AuthForm } from './AuthForm.jsx';

// A native <dialog> gives focus trapping, Escape to close and a backdrop for free.
export function AuthDialog({ open, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} className="m-auto w-[min(92vw,400px)] rounded-xl border border-ink/20 bg-paper p-0 text-ink shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <div className="relative">
        <button onClick={onClose} aria-label="Close" className="absolute right-2 top-2 z-10 grid h-9 w-9 place-items-center rounded-full text-ink-3 hover:bg-field-tint">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        {open && <AuthForm reason="Log in to predict overs, chat and climb the leaderboard. You can always watch as a guest." />}
      </div>
    </dialog>
  );
}
