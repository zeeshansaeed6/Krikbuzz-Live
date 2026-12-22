import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DIGITS = '0123456789';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const pool = (c) => (/\d/.test(c) ? DIGITS : /[a-z]/i.test(c) ? LETTERS : null);

// A departure board. Each character spins through random ones of its kind and lands on the real one.
// Only characters that changed spin. Screen readers get the plain text.
export function SplitFlap({ text, className = '' }) {
  const [shown, setShown] = useState(() => (reduced() ? text : text.replace(/[a-z0-9]/gi, ' ')));
  const prev = useRef('');
  useEffect(() => {
    if (reduced()) { setShown(text); return undefined; }
    const old = prev.current;
    prev.current = text;
    const target = [...text];
    const timers = target.map((c, i) => {
      if (c === old[i] || !pool(c)) { return setTimeout(() => setShown((s) => swap(s, i, c)), 0); }
      let n = 0;
      const steps = 5 + (i % 5) * 2;
      const id = setInterval(() => {
        n += 1;
        const p = pool(c);
        setShown((s) => swap(s, i, n >= steps ? c : p[Math.floor(Math.random() * p.length)]));
        if (n >= steps) clearInterval(id);
      }, 45);
      return id;
    });
    return () => timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
  }, [text]);

  const chars = [...text].map((c, i) => shown[i] ?? ' ');
  const words = [];
  let word = [];
  chars.forEach((c, i) => {
    if (text[i] === ' ') { words.push(word); word = []; } else word.push(c);
  });
  words.push(word);
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex flex-wrap gap-x-[0.3em] gap-y-1">
        {words.map((w, wi) => (
          <span key={wi} className="inline-flex gap-[0.06em]">
            {w.map((c, i) => <span key={i} className="flap">{c}</span>)}
          </span>
        ))}
      </span>
    </span>
  );
}

const swap = (s, i, c) => {
  const a = [...s];
  a[i] = c;
  return a.join('');
};

// Letters that move away from the pointer and spring back. The parent finds them by data-mag.
export function MagneticText({ text, className = '' }) {
  return (
    <span className={className} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} data-mag aria-hidden="true" className="mag">{c === ' ' ? '\u00a0' : c}</span>
      ))}
    </span>
  );
}

// One pointer listener on the hero: moves the flashlight and pushes the magnetic letters.
export function usePointerFx(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !window.matchMedia('(pointer: fine)').matches) return undefined;
    const letters = () => [...el.querySelectorAll('[data-mag]')];
    const move = (e) => {
      const box = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - box.left}px`);
      el.style.setProperty('--my', `${e.clientY - box.top}px`);
      el.style.setProperty('--light', '1');
      letters().forEach((l) => {
        const r = l.getBoundingClientRect();
        const dx = r.left + r.width / 2 - e.clientX;
        const dy = r.top + r.height / 2 - e.clientY;
        const d = Math.hypot(dx, dy);
        const push = d < 90 ? ((90 - d) / 90) * 26 : 0;
        l.style.transform = push ? `translate(${(dx / (d || 1)) * push}px, ${(dy / (d || 1)) * push}px)` : '';
      });
    };
    const leave = () => {
      el.style.setProperty('--light', '0');
      letters().forEach((l) => { l.style.transform = ''; });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [ref]);
}
