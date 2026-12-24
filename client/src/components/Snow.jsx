import { useEffect, useRef } from 'react';

export function Snow() {
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const c = ref.current, g = c.getContext('2d');
    const size = () => { c.width = window.innerWidth; c.height = window.innerHeight; };
    size();
    window.addEventListener('resize', size);
    const flakes = Array.from({ length: Math.min(90, Math.round(window.innerWidth / 14)) }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, p: Math.random() * 6 }));
    let id;
    const draw = (t) => {
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = document.documentElement.dataset.theme === 'dark' ? 'rgba(255,255,255,.75)' : 'rgba(84,128,184,.75)';
      for (const f of flakes) {
        f.y = (f.y + f.r * 0.00035) % 1;
        g.beginPath();
        g.arc(f.x * c.width + Math.sin(t / 1400 + f.p) * 14, f.y * c.height, f.r, 0, 7);
        g.fill();
      }
      id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', size); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30" />;
}

// The pile on top of a box. Move the pointer through it and one snowball forms under the cursor.
// The ball only moves with the cursor, grows as it is pushed, and drops when it reaches an end.
// The pile then slowly builds up again.
const N = 90;
const rest = (i) => (i === 0 || i === N ? 3 : 15 + Math.sin(i * 0.37) * 3 + Math.sin(i * 0.91) * 1.5);

export function SnowCap() {
  const ref = useRef(null);
  const air = useRef(null);
  useEffect(() => {
    const svg = ref.current, path = svg.firstChild, c = air.current, g = c.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; // then the pile just rests
    const depth = Array.from({ length: N + 1 }, (_, i) => rest(i) * (still ? 1 : 0.5));
    const size = () => { c.width = window.innerWidth; c.height = window.innerHeight; };
    let ball = null, held = false, last = null, dragged = 0, falling = [], id, then = performance.now();

    // Clears the snow under column "at".
    const scoop = (at, reach) => {
      for (let i = Math.max(0, Math.floor(at - reach)); i <= Math.min(N, Math.ceil(at + reach)); i++) {
        depth[i] = Math.min(depth[i], 1.5);
      }
    };
    const drop = (r, dir) => {
      falling.push({ x: r.left + ball.x, y: r.top + window.scrollY + 16 - ball.r, r: ball.r, turn: ball.turn, dir, vy: 0 });
      ball = null;
    };

    const push = (e) => {
      const r = svg.getBoundingClientRect();
      const x = e.clientX - r.left, from = last;
      if (e.clientY < r.top - 40 || e.clientY > r.bottom + 10) { last = null; held = false; dragged = 0; return; }
      last = x;
      if (from === null || x === from) return;
      const dx = x - from;
      if (!ball) {
        // A new ball starts only after a short drag on the snow, away from the two ends.
        dragged = x > 40 && x < r.width - 40 ? dragged + Math.abs(dx) : 0;
        if (dragged < 8) return;
        ball = { x, r: 4, turn: 0 };
        held = true;
        dragged = 0;
        return;
      }
      // A resting ball is picked up again only when the cursor touches or crosses it.
      if (!held) held = Math.abs(x - ball.x) <= ball.r + 8 || (from - ball.x) * (x - ball.x) <= 0;
      if (!held) return;
      const moved = x - ball.x;
      ball.x = x;
      ball.turn += moved / ball.r;
      ball.r = Math.min(30, ball.r + Math.abs(moved) * 0.05);
      scoop((x / r.width) * N, (ball.r / r.width) * N);
      if ((x < 14 && moved < 0) || (x > r.width - 14 && moved > 0)) drop(r, Math.sign(moved));
    };

    const paint = (x, y, r, turn) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      const night = document.documentElement.dataset.theme === 'dark';
      g.fillStyle = night ? '#f4f8fc' : '#dbe9f8';
      g.strokeStyle = '#8fb0d6';
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
      g.fillStyle = night ? '#c9d8ea' : '#b4cdea';
      for (const [a, b, s] of [[0.4, -0.3, 0.2], [-0.45, 0.25, 0.16], [0.1, 0.55, 0.12]]) { g.beginPath(); g.arc(a * r, b * r, s * r, 0, 7); g.fill(); }
      g.restore();
    };

    const tick = () => {
      const r = svg.getBoundingClientRect();
      g.clearRect(0, 0, c.width, c.height);
      if (ball) paint(r.left + ball.x, r.top + 16 - ball.r, ball.r, ball.turn);
      for (const b of falling) {
        b.vy += 0.35;
        b.y += b.vy;
        b.x += b.dir * 2.2;
        b.turn += b.dir * 0.12;
        paint(b.x, b.y - window.scrollY, b.r, b.turn);
      }
      falling = falling.filter((b) => b.y - window.scrollY < window.innerHeight + b.r);
      const now = performance.now(), back = ((now - then) / 1000) * 1.6; // about 8 s to full, at any frame rate
      then = now;
      depth.forEach((d, i) => { if (d < rest(i)) depth[i] = Math.min(rest(i), d + back); });
      path.setAttribute('d', `M0 28${depth.map((d, i) => `L${(i * 1200) / N} ${(24 - d).toFixed(1)}`).join('')}L1200 28Z`);
      id = requestAnimationFrame(tick);
    };

    size();
    tick();
    window.addEventListener('resize', size);
    if (!still) window.addEventListener('pointermove', push);
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', size); window.removeEventListener('pointermove', push); };
  }, []);
  return (
    <>
      <svg ref={ref} aria-hidden="true" viewBox="0 0 1200 28" preserveAspectRatio="none" className="snowcap"><path /></svg>
      <canvas ref={air} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40" />
    </>
  );
}
