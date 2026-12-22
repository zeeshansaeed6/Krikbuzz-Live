import { useEffect, useRef } from 'react';

const GRAVITY = 2400; // px per second squared
const BOUNCE = 0.55;
const LIMIT = 220; // sideways reach from home, in px
const LIMIT_Y = 40; // the header is short, so letters cannot fly far up

// Letters that drop in, bounce, and can be dragged and flicked. They settle back on their own baseline.
// Screen readers get the plain text. Under reduced motion the letters just sit there.
export function GravityText({ text, className = '' }) {
  const root = useRef(null);
  useEffect(() => {
    const el = root.current;
    const nodes = [...el.querySelectorAll('[data-g]')];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const s = nodes.map(() => ({ x: 0, y: -LIMIT_Y, vx: 0, vy: 0, held: false }));
    let raf = 0;
    let last = 0;

    const draw = () => nodes.forEach((n, i) => { n.style.transform = `translate(${s[i].x}px, ${s[i].y}px)`; });
    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      let moving = false;
      s.forEach((p) => {
        if (p.held) { moving = true; return; }
        p.vy += GRAVITY * dt;
        p.vx += -p.x * 14 * dt; // a weak pull back to the letter's own spot
        p.vx *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > 0) { p.y = 0; p.vy = -p.vy * BOUNCE; p.vx *= 0.8; }
        if (p.y < -LIMIT_Y) { p.y = -LIMIT_Y; p.vy = Math.abs(p.vy) * BOUNCE; }
        if (Math.abs(p.x) > LIMIT) { p.x = Math.sign(p.x) * LIMIT; p.vx = -p.vx * BOUNCE; }
        const rest = p.y === 0 && Math.abs(p.vy) < 30 && Math.abs(p.vx) < 5 && Math.abs(p.x) < 0.5;
        if (rest) { p.x = 0; p.vx = 0; p.vy = 0; } else moving = true;
      });
      draw();
      raf = moving ? requestAnimationFrame(step) : 0;
    };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };

    const cleanups = nodes.map((n, i) => {
      const p = s[i];
      let px = 0; let py = 0; let pt = 0;
      const down = (e) => {
        n.setPointerCapture(e.pointerId);
        p.held = true; p.vx = 0; p.vy = 0;
        px = e.clientX; py = e.clientY; pt = e.timeStamp;
        wake();
      };
      const move = (e) => {
        if (!p.held) return;
        const dt = Math.max(1, e.timeStamp - pt) / 1000;
        p.vx = (e.clientX - px) / dt;
        p.vy = (e.clientY - py) / dt;
        p.x = Math.max(-LIMIT, Math.min(LIMIT, p.x + e.clientX - px));
        p.y = Math.max(-LIMIT_Y, Math.min(0, p.y + e.clientY - py));
        px = e.clientX; py = e.clientY; pt = e.timeStamp;
        draw();
      };
      const up = () => {
        p.held = false;
        p.vx = Math.max(-1800, Math.min(1800, p.vx));
        p.vy = Math.max(-1800, Math.min(1800, p.vy));
        wake();
      };
      n.addEventListener('pointerdown', down);
      n.addEventListener('pointermove', move);
      n.addEventListener('pointerup', up);
      n.addEventListener('pointercancel', up);
      return () => {
        n.removeEventListener('pointerdown', down);
        n.removeEventListener('pointermove', move);
        n.removeEventListener('pointerup', up);
        n.removeEventListener('pointercancel', up);
      };
    });
    draw();
    wake();
    return () => { cancelAnimationFrame(raf); cleanups.forEach((c) => c()); };
  }, [text]);

  return (
    <span ref={root} className={className} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} data-g aria-hidden="true" className="inline-block cursor-grab touch-none select-none active:cursor-grabbing">{c === ' ' ? '\u00a0' : c}</span>
      ))}
    </span>
  );
}
