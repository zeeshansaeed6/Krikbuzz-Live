import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, Reorder, animate, motion, useDragControls, useMotionValue, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { wipeTheme } from '../lib/themeWipe.js';

const SPRING = { type: 'spring', stiffness: 420, damping: 34 };
const SOFT = { type: 'spring', stiffness: 260, damping: 28 };
const btn = 'h-10 rounded-md border border-rule-strong bg-paper px-4 text-[14px] font-semibold text-ink hover:border-field hover:text-field disabled:opacity-40';
const solid = 'h-10 rounded-md bg-field px-4 text-[14px] font-semibold text-on-field hover:bg-field-deep';

// A labelled card. `onReplay` adds the replay button to interactions that only play once.
function Card({ title, hint, onReplay, children }) {
  return (
    <section className="panel flex min-h-[340px] min-w-0 flex-col px-5 pb-5 pt-4" aria-label={title}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[26px] font-bold leading-none">{title}</h2>
          <p className="mt-1.5 text-[14px] text-ink-2">{hint}</p>
        </div>
        {onReplay && <button onClick={onReplay} className={btn}>Replay</button>}
      </div>
      <div className="mt-4 flex flex-1 flex-col justify-center">{children}</div>
    </section>
  );
}

const PLAYERS = ['R. Menon', 'S. Kulkarni', 'C. Reddy', 'F. Qureshi', 'J. Malik', 'A. Verma'];
const initials = (n) => n.replace('.', '').split(' ').map((p) => p[0]).join('');
const HUES = ['var(--color-crest-a)', 'var(--color-crest-b)', '#0b7a6e', '#c62828', '#36443b', '#1b64c4'];

// 1. The new theme spreads out from the button like ink.
export function DarkWipe() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  const flip = (e) => wipeTheme(e, () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    setDark(next === 'dark');
  });
  return (
    <Card title="Dark mode wipe" hint="The new theme grows out of the button as a circle. Without View Transitions it switches at once.">
      <div className="flex items-center gap-4">
        <button onClick={flip} className={solid} aria-pressed={dark}>{dark ? 'Switch to light' : 'Switch to dark'}</button>
        <p className="text-[15px] text-ink-2">Now showing the {dark ? 'dark' : 'light'} theme.</p>
      </div>
    </Card>
  );
}

// 2. Each digit is a column that rolls to its number. It never just swaps.
function Digit({ d }) {
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden" aria-hidden="true">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col" initial={{ y: 0 }} animate={{ y: `${-d * 10}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <span key={n} className="block h-[1em] text-center leading-none">{n}</span>)}
      </motion.span>
    </span>
  );
}
export function Odometer() {
  const [n, setN] = useState(184);
  const digits = String(n).split('');
  return (
    <Card title="Number odometer" hint="Each digit rolls into place. Carrying into a new digit adds a column that rolls up from zero." onReplay={() => setN(Math.floor(Math.random() * 900) + 100)}>
      <p role="status" aria-label={`${n} runs`} className="num flex justify-center font-display text-[96px] font-bold leading-none">
        {digits.map((d, i) => <Digit key={`${digits.length - i}`} d={Number(d)} />)}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button className={btn} onClick={() => setN((v) => v + 1)}>Add 1</button>
        <button className={btn} onClick={() => setN((v) => v + 6)}>Add 6</button>
        <button className={btn} onClick={() => setN((v) => Math.max(0, v - 10))}>Take 10</button>
        <button className={btn} onClick={() => setN(995)}>Near 1000</button>
      </div>
    </Card>
  );
}

// 3. Letters shuffle, then settle left to right into the headline.
const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&<>/=';
export function Scramble() {
  const text = 'Every ball, as it happens';
  const calm = useReducedMotion();
  const [shown, setShown] = useState(text);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (calm) { setShown(text); return undefined; }
    const start = performance.now();
    const total = 1100;
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / total);
      const settled = Math.floor(t * text.length);
      setShown([...text].map((c, i) => (i < settled || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(''));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, calm]);
  return (
    <Card title="Text scramble" hint="Random characters shuffle, then resolve into the real words." onReplay={() => setRun((r) => r + 1)}>
      <p className="font-display text-[44px] font-bold leading-none sm:text-[54px]" aria-label={text}>
        <span aria-hidden="true" className="num">{shown}</span>
      </p>
    </Card>
  );
}

// 4. A dragged row lifts and its shadow grows. The others part around it. Arrow buttons do the same without dragging.
function Row({ name, index, count, onMove }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={name} dragListener={false} dragControls={controls} transition={SPRING}
      whileDrag={{ scale: 1.03, boxShadow: '0 18px 36px -12px rgb(0 0 0 / 0.45), 0 4px 10px rgb(0 0 0 / 0.2)', zIndex: 5 }}
      className="relative flex select-none items-center gap-3 rounded-md border border-rule bg-paper px-3 py-2.5">
      <button onPointerDown={(e) => controls.start(e)} aria-label={`Drag ${name}`} className="grid h-9 w-7 cursor-grab touch-none place-items-center text-ink-3 active:cursor-grabbing">
        <svg viewBox="0 0 12 18" className="h-4 w-3" fill="currentColor" aria-hidden="true">{[3, 9, 15].flatMap((y) => [3, 9].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" />))}</svg>
      </button>
      <span className="num w-5 text-[13px] text-ink-3">{index + 1}</span>
      <span className="flex-1 text-[15px] font-medium">{name}</span>
      <button className="grid h-9 w-9 place-items-center rounded text-ink-2 hover:text-field disabled:opacity-30" disabled={index === 0} onClick={() => onMove(index, -1)} aria-label={`Move ${name} up`}>
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10l5-5 5 5" /></svg>
      </button>
      <button className="grid h-9 w-9 place-items-center rounded text-ink-2 hover:text-field disabled:opacity-30" disabled={index === count - 1} onClick={() => onMove(index, 1)} aria-label={`Move ${name} down`}>
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6l5 5 5-5" /></svg>
      </button>
    </Reorder.Item>
  );
}
export function DragLift() {
  const [order, setOrder] = useState(PLAYERS.slice(0, 5));
  const move = (i, d) => setOrder((o) => { const a = [...o]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; });
  return (
    <Card title="Drag lift" hint="Grab the handle: the row lifts, its shadow deepens and the list opens a gap. Use the arrows to reorder without dragging.">
      <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-2">
        {order.map((name, i) => <Row key={name} name={name} index={i} count={order.length} onMove={move} />)}
      </Reorder.Group>
      <p className="sr-only" aria-live="polite">Batting order: {order.join(', ')}</p>
    </Card>
  );
}

// 5. Overlapped faces spread apart on hover, focus or tap.
export function AvatarFan() {
  const [open, setOpen] = useState(false);
  return (
    <Card title="Avatar fan-out" hint="Hover, focus or tap the stack and the faces spread apart.">
      <div className="flex flex-col items-start gap-4">
        <button onClick={() => setOpen((o) => !o)} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
          aria-expanded={open} aria-label="Batting squad" className="flex rounded-full p-1">
          {PLAYERS.map((name, i) => (
            <motion.span key={name} title={name} className="num grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-paper text-[15px] font-bold text-white"
              style={{ background: HUES[i], zIndex: PLAYERS.length - i }}
              animate={{ x: open ? i * 10 : i * -14, rotate: open ? (i - 2.5) * 3 : 0 }} transition={SPRING}>
              {initials(name)}
            </motion.span>
          ))}
        </button>
        <motion.p className="text-[15px] text-ink-2" animate={{ opacity: open ? 1 : 0.6 }}>{open ? PLAYERS.join(', ') : '6 in the squad'}</motion.p>
      </div>
    </Card>
  );
}

// 6. Notifications pile up compressed, then open out on hover, focus or tap.
const ALERTS = ['Wicket: R. Menon c Sethi b Gill', 'FOUR: F. Qureshi hits a four', 'Over 3 done: 9 runs, 1 wicket', 'SIX: A. Verma hits a six', 'Wicket: J. Malik run out'];
export function ToastStack() {
  const [items, setItems] = useState(ALERTS.slice(0, 3).map((t, i) => ({ id: i, text: t })));
  const [open, setOpen] = useState(false);
  const next = useRef(3);
  const add = () => { const id = next.current++; setItems((l) => [{ id, text: ALERTS[id % ALERTS.length] }, ...l].slice(0, 5)); };
  const H = 56;
  const height = open ? items.length * (H + 8) : H + Math.min(items.length - 1, 2) * 10;
  return (
    <Card title="Toast stack" hint="Alerts compress into a pile. Hover, focus or tap the pile to open it out.">
      <div className="flex flex-wrap gap-2">
        <button className={solid} onClick={add}>New alert</button>
        <button className={btn} onClick={() => setItems([])} disabled={!items.length}>Clear</button>
        <button className={btn} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? 'Collapse' : 'Expand'}</button>
      </div>
      <motion.div className="relative mt-4" animate={{ height }} transition={SOFT} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)}>
        <AnimatePresence initial={false}>
          {items.map((t, i) => (
            <motion.div key={t.id} layout="position" initial={{ opacity: 0, y: -24, scale: 0.96 }}
              animate={{ opacity: open ? 1 : Math.max(0.35, 1 - i * 0.22), y: open ? i * (H + 8) : i * 10, scale: open ? 1 : 1 - i * 0.04 }}
              exit={{ opacity: 0, scale: 0.9 }} transition={SPRING} style={{ zIndex: 10 - i, height: H, transformOrigin: 'top center' }}
              className="absolute inset-x-0 top-0 flex items-center gap-3 rounded-md border border-rule-strong bg-paper px-4 text-[14px] shadow-[0_6px_16px_-8px_rgb(0_0_0/0.4)]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-field" aria-hidden="true" />{t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {!items.length && <p className="text-[15px] text-ink-3">No alerts. Add one.</p>}
    </Card>
  );
}

// 7. The row slides and the actions slide out from underneath it. The buttons do the same without a swipe.
function SwipeRow({ name }) {
  const x = useMotionValue(0);
  const [open, setOpen] = useState(false);
  const ACTIONS = 176;
  const first = useTransform(x, [-ACTIONS, 0], [0, 44]);
  const second = useTransform(x, [-ACTIONS, 0], [0, 88]);
  const fade = useTransform(x, [-ACTIONS, -30, 0], [1, 0.6, 0]);
  const snap = (to) => { setOpen(to !== 0); animate(x, to, SPRING); };
  return (
    <div className="relative overflow-hidden rounded-md border border-rule">
      <motion.div className="absolute inset-y-0 right-0 flex" style={{ width: ACTIONS, opacity: fade }} aria-hidden={!open}>
        <motion.button style={{ x: first }} tabIndex={open ? 0 : -1} className="flex-1 bg-crest-a text-[14px] font-semibold text-white" onClick={() => snap(0)}>Flag</motion.button>
        <motion.button style={{ x: second }} tabIndex={open ? 0 : -1} className="flex-1 bg-leather text-[14px] font-semibold text-white" onClick={() => snap(0)}>Archive</motion.button>
      </motion.div>
      <motion.div drag="x" dragConstraints={{ left: -ACTIONS, right: 0 }} dragElastic={0.12} style={{ x, touchAction: 'pan-y' }}
        onDragEnd={(_, info) => snap(info.offset.x < -60 || info.velocity.x < -400 ? -ACTIONS : 0)}
        className="relative flex items-center justify-between gap-3 bg-paper px-4 py-3">
        <span className="text-[15px] font-medium">{name}</span>
        <button className="rounded px-2 py-1 text-[13px] font-semibold text-field hover:underline" aria-expanded={open} onClick={() => snap(open ? 0 : -ACTIONS)}>{open ? 'Hide actions' : 'Actions'}</button>
      </motion.div>
    </div>
  );
}
export function SwipeActions() {
  return (
    <Card title="Swipe actions" hint="Swipe a row left, or use its Actions button. The buttons stretch out from behind it.">
      <div className="space-y-2">{['Over 3 summary', 'Wicket at 3.4', 'Partnership of 19'].map((n) => <SwipeRow key={n} name={n} />)}</div>
    </Card>
  );
}

// 8. The circle closes, then the tick draws itself.
export function CheckDraw() {
  const [run, setRun] = useState(0);
  return (
    <Card title="Checkmark draw" hint="The circle closes first, then the tick draws itself." onReplay={() => setRun((r) => r + 1)}>
      <div className="flex items-center justify-center gap-5" key={run}>
        <svg viewBox="0 0 64 64" className="h-28 w-28 text-field" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Prediction saved">
          <motion.circle cx="32" cy="32" r="27" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} />
          <motion.path d="M19 33l9 9 17-19" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.45, ease: [0.22, 1, 0.36, 1] }} />
        </svg>
        <motion.p className="font-display text-[34px] font-bold leading-none" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7, duration: 0.3 }}>You picked 6-10</motion.p>
      </div>
    </Card>
  );
}

// 9. Cards away from the middle shrink and blur. The centred card stays sharp.
const MOMENTS = [['W', '0.1', 'J. Malik caught'], ['4', '1.2', 'F. Qureshi hits a four'], ['6', '2.3', 'A. Verma hits a six'], ['W', '2.4', 'A. Verma lbw'], ['4', '3.1', 'R. Menon hits a four'], ['6', '3.5', 'C. Reddy hits a six']];
function Slide({ item, scroller }) {
  const ref = useRef(null);
  const { scrollX } = useScroll({ container: scroller });
  // 0 when the card is centred in the scroller, 1 when it is a half-width away or more.
  const away = useTransform(scrollX, (sx) => {
    const el = ref.current;
    const box = scroller.current;
    if (!el || !box) return 0;
    return Math.min(1, Math.abs(el.offsetLeft + el.offsetWidth / 2 - sx - box.clientWidth / 2) / (box.clientWidth / 2));
  });
  const scale = useTransform(away, (v) => 1 - v * 0.2);
  const opacity = useTransform(away, (v) => 1 - v * 0.55);
  const filter = useTransform(away, (v) => `blur(${(v * 3).toFixed(2)}px)`);
  useEffect(() => { scrollX.set(scroller.current.scrollLeft + 0.001); }, [scrollX, scroller]); // first reading once the cards are laid out
  const [kind, label, text] = item;
  return (
    <motion.li ref={ref} style={{ scale, opacity, filter }} className="flex h-40 w-[190px] shrink-0 snap-center flex-col justify-between rounded-md border border-rule-strong bg-paper p-4">
      <span className={`grid h-11 w-11 place-items-center rounded-full text-[18px] font-bold ${kind === 'W' ? 'bg-leather text-white' : 'bg-field text-on-field'}`}>{kind}</span>
      <p><span className="num text-[13px] text-ink-3">{label}</span><span className="block text-[16px] font-semibold leading-snug">{text}</span></p>
    </motion.li>
  );
}
export function CarouselDepth() {
  const scroller = useRef(null);
  const by = (d) => scroller.current?.scrollBy({ left: d * 202, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return (
    <Card title="Carousel depth" hint="Scroll, drag, or use the arrows. The card in the middle stays sharp; its neighbours shrink and blur.">
      <ul ref={scroller} tabIndex={0} aria-label="Key moments" onKeyDown={(e) => { if (e.key === 'ArrowRight') by(1); if (e.key === 'ArrowLeft') by(-1); }}
        className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto py-3 [padding-inline:calc(50%-95px)] [scrollbar-width:none]">
        {MOMENTS.map((m) => <Slide key={m[1]} item={m} scroller={scroller} />)}
      </ul>
      <div className="mt-2 flex justify-center gap-2">
        <button className={btn} onClick={() => by(-1)} aria-label="Previous moment">Previous</button>
        <button className={btn} onClick={() => by(1)} aria-label="Next moment">Next</button>
      </div>
    </Card>
  );
}

// 10. The deleted row folds away and the list closes the gap.
const INITIAL = ['Over 1: 8 runs', 'Over 2: 5 runs', 'Over 3: 9 runs', 'Over 4: 1 run', 'Over 5: 4 runs'];
export function DeleteCollapse() {
  const [rows, setRows] = useState(INITIAL);
  return (
    <Card title="Delete collapse" hint="Remove a row. It folds away and the rows below glide up to close the gap." onReplay={() => setRows(INITIAL)}>
      <ul className="relative space-y-2">
        <AnimatePresence initial={false} mode="popLayout">
          {rows.map((r) => (
            <motion.li key={r} layout transition={SPRING} style={{ transformOrigin: 'top center' }}
              exit={{ opacity: 0, scaleY: 0.2, rotateX: -70 }}
              className="flex items-center justify-between rounded-md border border-rule bg-paper px-4 py-2.5">
              <span className="text-[15px] font-medium">{r}</span>
              <button className="h-9 rounded px-2 text-[13px] font-semibold text-leather-ink hover:underline" onClick={() => setRows((l) => l.filter((x) => x !== r))} aria-label={`Delete ${r}`}>Delete</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {!rows.length && <p className="text-[15px] text-ink-3">Nothing left. Press Replay to bring the rows back.</p>}
    </Card>
  );
}
