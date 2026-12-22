import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, LayoutAnimation, PanResponder, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { fonts, useTheme } from '../theme';

// Ten self-contained micro-interactions built on the core Animated API (no extra packages).
// Everything that can is driven natively (transform and opacity). Height is the one JS-driven value, used in two cards.

const useReducedMotion = () => {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub?.remove?.();
  }, []);
  return reduced;
};

const ND = Platform.OS !== 'web';
const ease = Easing.bezier(0.16, 1, 0.3, 1);
const timing = (v, to, ms, reduced, native = ND) => Animated.timing(v, { toValue: to, duration: reduced ? 0 : ms, easing: ease, useNativeDriver: native });
const spring = (v, to, reduced, native = ND) => (reduced
  ? Animated.timing(v, { toValue: to, duration: 0, useNativeDriver: native })
  : Animated.spring(v, { toValue: to, stiffness: 260, damping: 24, mass: 0.9, useNativeDriver: native }));

function Card({ n, title, hint, onReplay, children }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 28, borderTopWidth: 1, borderTopColor: t.ruleStrong, paddingTop: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 24, letterSpacing: 0.3 }}>{n}. {title}</Text>
        {onReplay && <Btn small title="Replay" onPress={onReplay} />}
      </View>
      <Text style={{ color: t.ink2, fontSize: 14, marginTop: 2, marginBottom: 12 }}>{hint}</Text>
      {children}
    </View>
  );
}

function Btn({ title, onPress, small, label }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label || title}
      style={({ pressed }) => ({ minHeight: small ? 36 : 44, minWidth: 44, paddingHorizontal: 14, borderWidth: 1, borderColor: t.ruleStrong, borderRadius: 4, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: t.field, fontWeight: '700', fontSize: 14 }}>{title}</Text>
    </Pressable>
  );
}

// 1. Dark mode wipe: a circle grows from the toggle and covers the old theme.
const PREVIEW = { light: { bg: '#eef2ec', ink: '#101a15' }, dark: { bg: '#0a110e', ink: '#e9efe9' } };
function DarkWipe() {
  const reduced = useReducedMotion();
  const [dark, setDark] = useState(false);
  const [inkDark, setInkDark] = useState(false);
  const [box, setBox] = useState({ w: 300, h: 140 });
  const [btn, setBtn] = useState({ x: 250, y: 20 });
  const scale = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const size = Math.hypot(box.w, box.h) * 2.1;
  const now = dark ? PREVIEW.dark : PREVIEW.light;
  const ink = (inkDark ? PREVIEW.dark : PREVIEW.light).ink;
  const next = dark ? PREVIEW.light : PREVIEW.dark;
  const toggle = () => {
    if (busy.current) return;
    busy.current = true;
    if (reduced) { setDark((d) => !d); setInkDark((d) => !d); busy.current = false; return; }
    // The text flips colour half way, as the circle passes behind it.
    const mid = setTimeout(() => setInkDark((d) => !d), 260);
    timing(scale, 1, 520, false).start(() => { clearTimeout(mid); setDark((d) => !d); setInkDark(!dark); scale.setValue(0); busy.current = false; });
  };
  return (
    <Card n={1} title="Dark mode wipe" hint="The new theme spreads out from the toggle, like ink.">
      <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ height: 140, overflow: 'hidden', backgroundColor: now.bg, borderWidth: 1, borderColor: '#8b9a8f55' }}>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, left: btn.x - size / 2, top: btn.y - size / 2, backgroundColor: next.bg, transform: [{ scale }] }} />
        <Text style={{ position: 'absolute', left: 16, top: 20, color: ink, fontFamily: fonts.display, fontSize: 34 }}>{dark ? 'Night match' : 'Day match'}</Text>
        <Text style={{ position: 'absolute', left: 16, top: 70, color: ink, opacity: 0.7, fontSize: 14 }}>Tap the toggle to switch.</Text>
        <Pressable onLayout={(e) => { const l = e.nativeEvent.layout; setBtn({ x: l.x + l.width / 2, y: l.y + l.height / 2 }); }} onPress={toggle} accessibilityRole="switch" accessibilityState={{ checked: dark }} accessibilityLabel="Dark theme"
          style={{ position: 'absolute', right: 12, top: 12, width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: ink, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: ink, fontWeight: '800', fontSize: 12 }}>{dark ? 'DARK' : 'LIGHT'}</Text>
        </Pressable>
      </View>
    </Card>
  );
}

// 2. Number odometer: every digit is a 0-9 column that slides, so it never simply swaps.
const DIGIT_H = 56;
function Odometer() {
  const t = useTheme();
  const reduced = useReducedMotion();
  const [n, setN] = useState(184);
  const ys = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const digits = String(Math.min(9999, n)).padStart(4, '0').split('').map(Number);
  useEffect(() => { digits.forEach((d, i) => spring(ys[i], -d * DIGIT_H, reduced).start()); }, [n, reduced]);
  const add = (k) => setN((v) => Math.max(0, Math.min(9999, v + k)));
  return (
    <Card n={2} title="Number odometer" hint="Each digit rolls into place.">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityLabel={`Score ${n}`} accessibilityRole="text">
        {ys.map((y, i) => (
          <View key={i} style={{ height: DIGIT_H, width: 40, overflow: 'hidden', borderTopWidth: 3, borderTopColor: t.field }}>
            <Animated.View style={{ transform: [{ translateY: y }] }}>
              {Array.from({ length: 10 }, (_, d) => (
                <Text key={d} style={{ height: DIGIT_H, lineHeight: DIGIT_H, textAlign: 'center', color: t.ink, fontFamily: fonts.display, fontSize: 52 }}>{d}</Text>
              ))}
            </Animated.View>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <Btn title="+1" onPress={() => add(1)} /><Btn title="+6" onPress={() => add(6)} /><Btn title="+100" onPress={() => add(100)} /><Btn title="-50" onPress={() => add(-50)} />
      </View>
    </Card>
  );
}

// 3. Text scramble: random letters shuffle, then settle left to right.
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&';
const HEADLINES = ['WICKET FALLS', 'SIX OVER LONG ON', 'NEED 14 FROM 6', 'CHAMPIONS AT LAST'];
function Scramble() {
  const t = useTheme();
  const reduced = useReducedMotion();
  const [text, setText] = useState(HEADLINES[0]);
  const idx = useRef(0);
  const timer = useRef(null);
  const run = (target) => {
    clearInterval(timer.current);
    if (reduced) { setText(target); return; }
    let frame = 0;
    timer.current = setInterval(() => {
      frame += 1;
      setText(target.split('').map((c, i) => (c === ' ' || frame > i * 2 + 6 ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(''));
      if (frame > target.length * 2 + 8) { clearInterval(timer.current); setText(target); }
    }, 32);
  };
  useEffect(() => { run(HEADLINES[0]); return () => clearInterval(timer.current); }, []);
  return (
    <Card n={3} title="Text scramble" hint="Letters shuffle, then resolve into the headline." onReplay={() => run(HEADLINES[idx.current])}>
      <Text accessibilityLabel={HEADLINES[idx.current]} style={{ color: t.ink, fontFamily: fonts.display, fontSize: 40, lineHeight: 42, minHeight: 84 }}>{text}</Text>
      <Btn title="Next headline" onPress={() => { idx.current = (idx.current + 1) % HEADLINES.length; run(HEADLINES[idx.current]); }} />
    </Card>
  );
}

// 4. Drag lift: grab the handle. The row lifts, its shadow grows and the rows around it part.
const ROW_H = 60;
const NAMES = ['Powerplay', 'Middle overs', 'Slog overs', 'Super over'];
function DragRow({ id, index, count, shifts, onHover, onDrop, onStep }) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const props = useRef({ index, count });
  props.current = { index, count };
  const target = useRef(index);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { target.current = props.current.index; spring(lift, 1, reduced).start(); },
    onPanResponderMove: (_, g) => {
      y.setValue(g.dy);
      const to = Math.max(0, Math.min(props.current.count - 1, Math.round(props.current.index + g.dy / ROW_H)));
      if (to !== target.current) { target.current = to; onHover(id, props.current.index, to); }
    },
    onPanResponderRelease: () => {
      const to = target.current;
      spring(lift, 0, reduced).start();
      timing(y, (to - props.current.index) * ROW_H, 200, reduced).start(() => { onDrop(id, to); y.setValue(0); });
    },
  })).current;
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] });
  return (
    <Animated.View style={{ height: ROW_H, zIndex: 1, userSelect: 'none', transform: [{ translateY: Animated.add(y, shifts[id]) }, { scale }] }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 6, opacity: lift, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 12, backgroundColor: t.paper }} />
      <View style={{ flex: 1, marginBottom: 6, flexDirection: 'row', alignItems: 'center', backgroundColor: t.paper, borderWidth: 1, borderColor: t.ruleStrong }}>
        <View {...pan.panHandlers} accessibilityRole="adjustable" accessibilityLabel={`Reorder ${NAMES[id]}`} style={{ width: 52, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', ...(Platform.OS === 'web' ? { cursor: 'grab', touchAction: 'none' } : null) }}>
          <Text style={{ color: t.ink3, fontSize: 22 }}>≡</Text>
        </View>
        <Text style={{ flex: 1, color: t.ink, fontWeight: '600', fontSize: 16 }}>{NAMES[id]}</Text>
        <Btn small title="↑" label={`Move ${NAMES[id]} up`} onPress={() => onStep(id, -1)} />
        <View style={{ width: 4 }} />
        <Btn small title="↓" label={`Move ${NAMES[id]} down`} onPress={() => onStep(id, 1)} />
        <View style={{ width: 6 }} />
      </View>
    </Animated.View>
  );
}
function DragLift() {
  const reduced = useReducedMotion();
  const [order, setOrder] = useState([0, 1, 2, 3]);
  const shifts = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const orderRef = useRef(order);
  orderRef.current = order;
  // The pan responder is created once, so these must read the latest order from a ref.
  const onHover = (id, from, to) => orderRef.current.forEach((other, p) => {
    if (other === id) return;
    const s = to > from && p > from && p <= to ? -ROW_H : to < from && p >= to && p < from ? ROW_H : 0;
    spring(shifts[other], s, reduced).start();
  });
  const commit = (id, to) => {
    shifts.forEach((v) => v.setValue(0));
    setOrder((o) => { const a = o.filter((x) => x !== id); a.splice(to, 0, id); return a; });
  };
  const step = (id, d) => {
    const from = order.indexOf(id);
    const to = from + d;
    if (to < 0 || to >= order.length) return;
    if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.create(250, 'easeOut', 'opacity'));
    commit(id, to);
  };
  return (
    <Card n={4} title="Drag lift" hint="Drag the handle, or use the arrow buttons.">
      <View style={{ height: ROW_H * order.length }}>
        {order.map((id, i) => <DragRow key={id} id={id} index={i} count={order.length} shifts={shifts} onHover={onHover} onDrop={commit} onStep={step} />)}
      </View>
    </Card>
  );
}

// 5. Avatar fan-out: the stack spreads on hover (web) or tap.
const FACES = [['RM', '#1b64c4'], ['JM', '#b86a00'], ['AK', '#0b7a6e'], ['SP', '#c62828'], ['LD', '#6b4a8f']];
function AvatarFan() {
  const t = useTheme();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const p = useRef(new Animated.Value(0)).current;
  const go = (o) => { setOpen(o); spring(p, o ? 1 : 0, reduced).start(); };
  return (
    <Card n={5} title="Avatar fan-out" hint="Hover (or tap) to spread the stack.">
      <Pressable onPress={() => go(!open)} onHoverIn={() => go(true)} onHoverOut={() => go(false)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel="Squad, 5 players"
        style={{ height: 64, width: 24 * 4 + 56 + 4 * 34 }}>
        {FACES.map(([ini, c], i) => (
          <Animated.View key={ini} style={{ position: 'absolute', left: i * 24, zIndex: 10 - i, width: 56, height: 56, borderRadius: 28, backgroundColor: c, borderWidth: 3, borderColor: t.ground, alignItems: 'center', justifyContent: 'center',
            transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, i * 34] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, i % 2 ? 6 : -2] }) }] }}>
            <Text style={{ color: '#fff', fontFamily: fonts.display, fontSize: 22 }}>{ini}</Text>
          </Animated.View>
        ))}
      </Pressable>
      <View style={{ marginTop: 10, alignSelf: 'flex-start' }}><Btn title={open ? 'Collapse' : 'Spread'} onPress={() => go(!open)} /></View>
    </Card>
  );
}

// 6. Toast stack: a compressed pile that expands on tap or hover.
const TOASTS = [['Wicket!', 'Menon c Malik b Singh'], ['Four', 'Cover drive, 4 runs'], ['Six', 'Over long on, 6 runs'], ['Over done', '11 runs, 1 wicket']];
const TOAST_H = 56;
function ToastStack() {
  const t = useTheme();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const p = useRef(new Animated.Value(0)).current;
  const h = useRef(new Animated.Value(TOAST_H + 24)).current;
  const go = (o) => { setOpen(o); spring(p, o ? 1 : 0, reduced).start(); timing(h, o ? TOASTS.length * (TOAST_H + 8) : TOAST_H + 24, 300, reduced, false).start(); };
  return (
    <Card n={6} title="Toast stack" hint="Alerts pile up, then expand on tap or hover.">
      <Pressable onPress={() => go(!open)} onHoverIn={() => go(true)} onHoverOut={() => go(false)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel="Notifications, 4">
        <Animated.View style={{ height: h }}>
          {TOASTS.map(([a, b], i) => (
            <Animated.View key={a} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: TOAST_H, zIndex: 10 - i, backgroundColor: t.paper, borderWidth: 1, borderColor: t.ruleStrong, borderLeftWidth: 4, borderLeftColor: i === 0 ? t.leather : t.field, paddingHorizontal: 14, justifyContent: 'center',
              opacity: p.interpolate({ inputRange: [0, 1], outputRange: [i > 2 ? 0 : 1 - i * 0.12, 1] }),
              transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [i * 9, i * (TOAST_H + 8)] }) }, { scale: p.interpolate({ inputRange: [0, 1], outputRange: [1 - i * 0.05, 1] }) }] }}>
              <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>{a}</Text>
              <Text style={{ color: t.ink2, fontSize: 13 }}>{b}</Text>
            </Animated.View>
          ))}
        </Animated.View>
      </Pressable>
      <View style={{ marginTop: 10, alignSelf: 'flex-start' }}><Btn title={open ? 'Collapse pile' : 'Expand pile'} onPress={() => go(!open)} /></View>
    </Card>
  );
}

// 7. Swipe actions: the row slides left and the buttons stretch out from behind it.
const ACTION_W = 84;
function SwipeActions() {
  const t = useTheme();
  const reduced = useReducedMotion();
  const x = useRef(new Animated.Value(0)).current;
  const base = useRef(0);
  const [done, setDone] = useState('');
  const settle = (to) => { base.current = to; spring(x, to, reduced).start(); };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (_, g) => x.setValue(Math.max(-ACTION_W * 2 - 30, Math.min(0, base.current + g.dx))),
    onPanResponderRelease: (_, g) => settle(base.current + g.dx < -ACTION_W ? -ACTION_W * 2 : 0),
  })).current;
  const act = (what) => { setDone(what); settle(0); };
  const reveal = x.interpolate({ inputRange: [-ACTION_W * 2, 0], outputRange: [0, 1], extrapolate: 'clamp' });
  const btn = (label, color, k) => (
    <Animated.View style={{ width: ACTION_W, transform: [{ translateX: reveal.interpolate({ inputRange: [0, 1], outputRange: [0, ACTION_W * k] }) }, { scaleX: reveal.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }] }}>
      <Pressable onPress={() => act(label)} accessibilityRole="button" style={{ height: 64, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
  return (
    <Card n={7} title="Swipe actions" hint="Swipe the row left, or press the button.">
      <View style={{ height: 64, overflow: 'hidden', backgroundColor: t.ruleStrong }}>
        <View style={{ position: 'absolute', right: 0, top: 0, flexDirection: 'row' }}>{btn('Archive', t.field, 1)}{btn('Delete', t.leather, 1)}</View>
        <Animated.View {...pan.panHandlers} style={{ height: 64, backgroundColor: t.paper, borderWidth: 1, borderColor: t.ruleStrong, justifyContent: 'center', paddingHorizontal: 14, transform: [{ translateX: x }] }}>
          <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>Over 14 summary</Text>
          <Text style={{ color: t.ink2, fontSize: 13 }}>{done ? `${done}d` : '9 runs, 1 wicket'}</Text>
        </Animated.View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <Btn title="Show actions" onPress={() => settle(-ACTION_W * 2)} /><Btn title="Hide" onPress={() => settle(0)} />
      </View>
    </Card>
  );
}

// 8. Checkmark draw: a ring closes segment by segment, then the tick draws itself.
const SIZE = 96;
const SEGMENTS = 44;
function CheckDraw() {
  const t = useTheme();
  const reduced = useReducedMotion();
  const ring = useRef(new Animated.Value(0)).current;
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;
  const play = () => {
    [ring, a, b].forEach((v) => v.setValue(0));
    Animated.sequence([timing(ring, 1, 420, reduced), timing(a, 1, 140, reduced), timing(b, 1, 200, reduced)]).start();
  };
  useEffect(play, [reduced]);
  const r = SIZE / 2 - 4;
  const len = (2 * Math.PI * r) / SEGMENTS + 1.5;
  const bar = (x0, y0, x1, y1, v) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    return <Animated.View key={`${x0}${y0}`} style={{ position: 'absolute', left: x0, top: y0 - 3, width: l, height: 6, borderRadius: 3, backgroundColor: t.field, transformOrigin: '0% 50%', transform: [{ rotate: `${Math.atan2(y1 - y0, x1 - x0)}rad` }, { scaleX: v }] }} />;
  };
  return (
    <Card n={8} title="Checkmark draw" hint="The ring closes, then the tick draws." onReplay={play}>
      <View accessible accessibilityLabel="Confirmed" style={{ width: SIZE, height: SIZE }}>
        {Array.from({ length: SEGMENTS }, (_, k) => {
          const ang = (-90 + (k * 360) / SEGMENTS) * (Math.PI / 180);
          const cx = SIZE / 2 + r * Math.cos(ang);
          const cy = SIZE / 2 + r * Math.sin(ang);
          return <Animated.View key={k} style={{ position: 'absolute', left: cx - len / 2, top: cy - 2.5, width: len, height: 5, borderRadius: 2, backgroundColor: t.field, opacity: ring.interpolate({ inputRange: [k / SEGMENTS, Math.min(1, (k + 1.5) / SEGMENTS)], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ rotate: `${ang + Math.PI / 2}rad` }] }} />;
        })}
        {bar(27, 50, 42, 65, a)}
        {bar(42, 65, 71, 33, b)}
      </View>
    </Card>
  );
}

// 9. Carousel depth: the centre card is full size, the neighbours shrink and fade.
const CARD_W = 190;
const GAP = 12;
const SLIDES = [['Wicket', '3 in 2 overs'], ['Six', 'Longest of the night'], ['Four', 'Cover drive'], ['Over', '14 off 6'], ['Chase', 'Need 22 from 18']];
function CarouselDepth() {
  const t = useTheme();
  const reduced = useReducedMotion();
  const [w, setW] = useState(320);
  const [cur, setCur] = useState(0);
  const sx = useRef(new Animated.Value(0)).current;
  const ref = useRef(null);
  const step = CARD_W + GAP;
  const go = (i) => { const k = Math.max(0, Math.min(SLIDES.length - 1, i)); setCur(k); ref.current?.scrollTo({ x: k * step, animated: !reduced }); };
  return (
    <Card n={9} title="Carousel depth" hint="Side cards shrink and fade; the centre one stays sharp.">
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Animated.ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" scrollEventThrottle={16}
          contentContainerStyle={{ paddingHorizontal: (w - CARD_W) / 2, paddingVertical: 12, gap: GAP }}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: sx } } }], { useNativeDriver: ND })}
          onMomentumScrollEnd={(e) => setCur(Math.round(e.nativeEvent.contentOffset.x / step))}>
          {SLIDES.map(([a, b], i) => {
            const range = [(i - 1) * step, i * step, (i + 1) * step];
            return (
              <Animated.View key={a} style={{ width: CARD_W, height: 120, backgroundColor: t.paper, borderWidth: 1, borderColor: t.ruleStrong, borderTopWidth: 3, borderTopColor: t.field, padding: 14, justifyContent: 'space-between',
                opacity: sx.interpolate({ inputRange: range, outputRange: [0.4, 1, 0.4], extrapolate: 'clamp' }),
                transform: [{ scale: sx.interpolate({ inputRange: range, outputRange: [0.8, 1, 0.8], extrapolate: 'clamp' }) }] }}>
                <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 34 }}>{a}</Text>
                <Text style={{ color: t.ink2, fontSize: 14 }}>{b}</Text>
              </Animated.View>
            );
          })}
        </Animated.ScrollView>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn title="Previous" onPress={() => go(cur - 1)} /><Btn title="Next" onPress={() => go(cur + 1)} />
      </View>
    </Card>
  );
}

// 10. Delete collapse: the row folds away and the ones below close the gap.
const INITIAL = ['Menon c Malik b Singh', 'Khan lbw b Rao', 'Patel run out', 'Das b Ali', 'Sharma st Gill b Roy'];
const DEL_H = 52;
function DelRow({ label, onGone }) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const h = useRef(new Animated.Value(DEL_H)).current;
  const fold = useRef(new Animated.Value(1)).current;
  const remove = () => {
    Animated.parallel([timing(fold, 0, 260, reduced), timing(h, 0, 320, reduced, false)]).start(onGone);
  };
  return (
    <Animated.View style={{ height: h, overflow: 'hidden' }}>
      <Animated.View style={{ height: DEL_H, opacity: fold, transform: [{ scaleY: fold.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { translateX: fold.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }] }}>
        <View style={{ height: DEL_H - 6, flexDirection: 'row', alignItems: 'center', backgroundColor: t.paper, borderWidth: 1, borderColor: t.ruleStrong, paddingLeft: 14 }}>
          <Text style={{ flex: 1, color: t.ink, fontSize: 15 }}>{label}</Text>
          <Btn small title="Delete" label={`Delete ${label}`} onPress={remove} />
          <View style={{ width: 6 }} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}
function DeleteCollapse() {
  const [run, setRun] = useState(0);
  const [rows, setRows] = useState(INITIAL);
  return (
    <Card n={10} title="Delete collapse" hint="Delete a row; the list closes the gap." onReplay={() => { setRows(INITIAL); setRun((r) => r + 1); }}>
      {rows.map((r) => <DelRow key={`${run}${r}`} label={r} onGone={() => setRows((cur) => cur.filter((x) => x !== r))} />)}
      {rows.length === 0 && <Text style={{ fontSize: 14, color: '#8b9a8f', paddingVertical: 12 }}>All cleared. Press Replay.</Text>}
    </Card>
  );
}

export function ShowcaseScreen() {
  const t = useTheme();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 48, lineHeight: 48, textTransform: 'uppercase' }}>Ten interactions</Text>
      <Text style={{ color: t.ink2, fontSize: 15, marginTop: 6 }}>Small motions, each in its own card. Every one has a button or tap alternative and stops moving when Reduce Motion is on.</Text>
      <DarkWipe /><Odometer /><Scramble /><DragLift /><AvatarFan /><ToastStack /><SwipeActions /><CheckDraw /><CarouselDepth /><DeleteCollapse />
    </ScrollView>
  );
}
