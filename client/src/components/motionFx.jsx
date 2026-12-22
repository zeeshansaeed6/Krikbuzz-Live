import { useEffect, useRef, useState } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Each digit is a column of 0 to 9 that rolls to the right number. Other characters stay put.
export function Odometer({ text }) {
  const [live, setLive] = useState(reduced());
  useEffect(() => { const id = requestAnimationFrame(() => setLive(true)); return () => cancelAnimationFrame(id); }, []);
  return (
    <span aria-label={text} className="inline-flex">
      {[...text].map((c, i) => (/\d/.test(c)
        ? (
          <span key={i} aria-hidden="true" className="inline-block h-[1.1em] overflow-hidden leading-[1.1]">
            <span className="odo-col flex flex-col" style={{ transform: `translateY(${live ? -Number(c) * 1.1 : 0}em)` }}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <span key={d} className="block h-[1.1em]">{d}</span>)}
            </span>
          </span>
        )
        : <span key={i} aria-hidden="true" className="inline-block leading-[1.1]">{c}</span>))}
    </span>
  );
}

const GLYPHS = '01{}<>/=+*#%&';

// Letters start as code and settle, left to right, into the real text. Whitespace never scrambles.
export function ScrambleText({ text, animate = true }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (!animate || reduced()) { setShown(text); return undefined; }
    const start = performance.now();
    const total = Math.min(900, 250 + text.length * 6);
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / total);
      const settled = Math.floor(t * text.length);
      setShown([...text].map((c, i) => (i < settled || /\s/.test(c) ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(''));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, animate]);
  return <span><span className="sr-only">{text}</span><span aria-hidden="true">{shown}</span></span>;
}

// A circle that closes, then a tick that draws itself.
export function CheckDraw({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle className="check-circle" cx="12" cy="12" r="9.5" pathLength="1" />
      <path className="check-tick" d="M7.5 12.5l3 3 6-6.5" pathLength="1" />
    </svg>
  );
}

// Cards away from the centre shrink and blur; the one in the middle stays sharp.
export function useCarouselDepth(ref, dep) {
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || el.children.length < 3) return undefined; // with two cards or fewer there is no middle to favour
    const apply = () => {
      const box = el.getBoundingClientRect();
      const mid = box.left + box.width / 2;
      [...el.children].forEach((c) => {
        const r = c.getBoundingClientRect();
        const d = Math.min(1, Math.abs(r.left + r.width / 2 - mid) / (box.width / 2));
        c.style.transform = `scale(${1 - d * 0.1})`;
        c.style.filter = `blur(${(d * 2.2).toFixed(2)}px)`;
        c.style.opacity = String(1 - d * 0.35);
      });
    };
    apply();
    el.addEventListener('scroll', apply, { passive: true });
    window.addEventListener('resize', apply);
    return () => { el.removeEventListener('scroll', apply); window.removeEventListener('resize', apply); };
  }, [ref, dep]);
}
