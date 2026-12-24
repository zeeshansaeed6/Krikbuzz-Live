import { useEffect, useRef, useState } from 'react';

const COLORS = ['#e0457b', '#f2a900', '#1f9d6b', '#2f6fdb', '#8b4fd6', '#ef5b2b'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// One burst: an outer ring in one colour and a smaller inner ring in another.
const burst = (list, x, y, scale) => {
  const outer = pick(COLORS), inner = pick(COLORS);
  for (let i = 0; i < 96; i++) {
    const ring = i < 64, a = (i / (ring ? 64 : 32)) * Math.PI * 2;
    const v = (ring ? 4.2 + Math.random() * 1.4 : 2 + Math.random()) * scale;
    list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: ring ? outer : inner, size: scale });
  }
};
const paintSparks = (g, list) => {
  g.lineCap = 'round';
  for (const s of list) {
    s.x += s.vx; s.y += s.vy; s.vx *= 0.965; s.vy = s.vy * 0.965 + 0.045 * s.size; s.life -= 0.011;
    if (s.life < 0.35 && Math.random() < 0.4) continue; // glitter as it dies
    g.globalAlpha = Math.max(0, Math.min(1, s.life * 1.4));
    g.strokeStyle = s.color; g.lineWidth = 3.4 * s.size;
    g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 4, s.y - s.vy * 4); g.stroke();
  }
  g.globalAlpha = 1;
  return list.filter((s) => s.life > 0);
};

// New Year: confetti that stays on the scoreboard and drifts down, and once a day
// crackers from the two bottom corners followed by a greeting.
export function NewYear({ date }) {
  const ref = useRef(null);
  const box = useRef(null);
  const [first] = useState(() => { if (new Date(date).getDate() === 1) return true; try { return localStorage.getItem('newyear-seen') !== date; } catch { return true; } });
  const [popup, setPopup] = useState(false);

  useEffect(() => {
    if (!first) return undefined;
    try { localStorage.setItem('newyear-seen', date); } catch { /* shown again next time */ }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setPopup(true); return undefined; }
    const show = setTimeout(() => setPopup(true), 1700);
    const hide = setTimeout(() => setPopup(false), 7500);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [first, date]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const c = ref.current, g = c.getContext('2d');
    const size = () => { c.width = window.innerWidth; c.height = window.innerHeight; };
    size();
    const bits = Array.from({ length: 620 }, () => ({ fx: Math.random(), lift: Math.random() * Math.random() * 20, round: Math.random() < 0.3, color: pick(COLORS), turn: Math.random() * 3, fly: null, wait: 0 }));
    const leaves = Array.from({ length: 45 }, () => ({ x: Math.random(), y: Math.random(), v: 0.5 + Math.random(), p: Math.random() * 6, color: pick(COLORS) }));
    let sparks = [], shots = [], sprays = [], id, last = null, start = 0, fired = 0;

    const move = (e) => {
      const r = box.current.getBoundingClientRect();
      const dx = last === null ? 0 : e.clientX - last;
      last = e.clientX;
      if (!dx) return;
      for (const b of bits) {
        if (b.fly || b.wait) continue;
        if (Math.abs(r.left + b.fx * r.width - e.clientX) < 26 && Math.abs(r.bottom - b.lift - e.clientY) < 30) {
          b.fly = { x: r.left + b.fx * r.width, y: r.bottom - b.lift, vx: dx * 0.12 + (Math.random() - 0.5) * 3, vy: -3 - Math.random() * 5 };
        }
      }
    };

    const leaf = (x, y, turn, color, round) => {
      g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = color;
      if (round) { g.beginPath(); g.arc(0, 0, 3.2, 0, 7); g.fill(); } else g.fillRect(-5, -2.5, 10, 5);
      g.restore();
    };

    // One cracker from each bottom corner, flying to a point in front of the viewer.
    const fire = (t, fromLeft) => {
      const x0 = fromLeft ? 0 : c.width;
      shots.push({ t, x0, y0: c.height, x1: c.width * (fromLeft ? 0.2 + Math.random() * 0.25 : 0.55 + Math.random() * 0.25), y1: c.height * (0.2 + Math.random() * 0.3), color: pick(COLORS) });
      for (let i = 0; i < 60; i++) sprays.push({ x: x0, y: c.height, vx: (fromLeft ? 1 : -1) * (3 + Math.random() * 11), vy: -(8 + Math.random() * 14), turn: Math.random() * 3, color: pick(COLORS) });
    };

    const draw = (t) => {
      start = start || t;
      g.clearRect(0, 0, c.width, c.height);
      if (first && fired < 4 && t - start > fired * 420) { fire(t, true); fire(t, false); fired++; }

      for (const k of shots) {
        const p = Math.min(1, (t - k.t) / 800), ease = 1 - (1 - p) ** 2;
        const x = k.x0 + (k.x1 - k.x0) * ease, y = k.y0 + (k.y1 - k.y0) * ease - Math.sin(p * Math.PI) * 60;
        g.strokeStyle = k.color; g.lineCap = 'round'; g.lineWidth = 2 + p * 5;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - (k.x1 - k.x0) * 0.06, y - (k.y1 - k.y0) * 0.06); g.stroke();
        if (p === 1) { k.done = true; burst(sparks, x, y, 1.5); }
      }
      shots = shots.filter((k) => !k.done);
      sparks = paintSparks(g, sparks);
      for (const f of sprays) { f.vy += 0.3; f.vx *= 0.98; f.vy *= 0.99; f.x += f.vx; f.y += f.vy; f.turn += 0.2; leaf(f.x, f.y, f.turn, f.color); }
      sprays = sprays.filter((f) => f.y < c.height + 20);

      for (const f of leaves) {
        f.y = (f.y + f.v * 0.0009) % 1;
        leaf(f.x * c.width + Math.sin(t / 900 + f.p) * 24, f.y * c.height, t / 600 + f.p, f.color);
      }

      const r = box.current.getBoundingClientRect();
      for (const b of bits) {
        if (b.wait) { if (t > b.wait) b.wait = 0; continue; }
        let x = r.left + b.fx * r.width, y = r.bottom - b.lift;
        if (b.fly) {
          const f = b.fly;
          f.vy += 0.22; f.vx *= 0.99; f.x += f.vx; f.y += f.vy; b.turn += 0.15;
          x = f.x; y = f.y;
          // Gone off the screen: it comes back to the scoreboard a few seconds later.
          if (y > c.height + 10) { b.fly = null; b.wait = t + 2000 + Math.random() * 6000; continue; }
        }
        leaf(x, y, b.turn, b.color, b.round);
      }
      id = requestAnimationFrame(draw);
    };

    id = requestAnimationFrame(draw);
    window.addEventListener('resize', size);
    window.addEventListener('pointermove', move);
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', size); window.removeEventListener('pointermove', move); };
  }, [first]);

  return (
    <>
      <div ref={box} className="newyear-edge h-0" />
      <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40" />
      {popup && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center px-4">
          <style>{'@keyframes ny-pop{0%{transform:scale(.2);opacity:0}70%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}'}</style>
          <div role="status" className="pointer-events-auto relative rounded-3xl px-7 py-9 sm:px-14 text-center font-display font-bold leading-none shadow-2xl"
            style={{ background: 'linear-gradient(160deg,#0b1030,#2a1a5e 60%,#7a2f86)', animation: 'ny-pop .6s ease-out both' }}>
            <button onClick={() => setPopup(false)} aria-label="Close" className="absolute right-3 top-2 text-[24px] text-white/80">×</button>
            <p className="text-[34px] text-white">Happy New Year</p>
            <p className="mt-2 bg-clip-text text-[112px] leading-[0.95] text-transparent" style={{ backgroundImage: 'linear-gradient(180deg,#fff3b0,#ffc531 55%,#e8860c)' }}>{new Date(date).getFullYear()}</p>
          </div>
        </div>
      )}
    </>
  );
}
