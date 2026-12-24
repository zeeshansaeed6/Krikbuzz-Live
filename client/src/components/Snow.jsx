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

// The pile on top of a box. Sweep the pointer through it and the snow gathers into a ball that
// rolls the way you pushed and drops off that side. The pile then slowly builds up again.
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
    let balls = [], last = null, id, then = performance.now();

    // Takes the snow under column "at" and returns how much was picked up.
    const scoop = (at, reach) => {
      let got = 0;
      for (let i = Math.max(0, Math.floor(at - reach)); i <= Math.min(N, Math.ceil(at + reach)); i++) {
        if (depth[i] > 1.5) { got += depth[i] - 1.5; depth[i] = 1.5; }
      }
      return got;
    };
    const grow = (ball, got) => { ball.r = Math.min(26, Math.sqrt(ball.r * ball.r + got * 1.6)); };

    const push = (e) => {
      const r = svg.getBoundingClientRect();
      const inside = e.clientY > r.top - 10 && e.clientY < r.bottom + 6 && e.clientX >= r.left && e.clientX <= r.right;
      const dx = last === null ? 0 : e.clientX - last;
      last = e.clientX;
      if (!inside || !dx) return;
      const at = ((e.clientX - r.left) / r.width) * N, dir = Math.sign(dx);
      let ball = balls.find((b) => !b.falling && b.dir === dir);
      if (!ball) balls.push((ball = { at, dir, r: 3, v: 0, turn: 0, falling: false }));
      ball.at = at + dir;
      ball.v = Math.max(2.5, Math.min(9, Math.abs(dx) * 0.5));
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
      const r = svg.getBoundingClientRect(), col = r.width / N;
      g.clearRect(0, 0, c.width, c.height);
      for (const b of balls) {
        if (!b.falling) {
          b.at += (b.dir * b.v) / col;
          b.v = Math.max(2, b.v * 0.99);
          b.turn += (b.dir * b.v) / b.r;
          grow(b, scoop(b.at, b.r / col));
          if (b.at < 0 || b.at > N) Object.assign(b, { falling: true, x: r.left + (b.at < 0 ? 0 : r.width), y: r.top + window.scrollY + 14 - b.r, vy: 0 });
          else paint(r.left + b.at * col, r.top + 16 - b.r, b.r, b.turn);
        }
        if (b.falling) {
          b.vy += 0.35;
          b.y += b.vy;
          b.x += b.dir * 2.2;
          b.turn += b.dir * 0.12;
          paint(b.x, b.y - window.scrollY, b.r, b.turn);
        }
      }
      balls = balls.filter((b) => !b.falling || b.y - window.scrollY < window.innerHeight + b.r);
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
