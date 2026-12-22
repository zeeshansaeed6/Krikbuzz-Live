import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { TeamCrest, num } from '../components';
import { useTheme } from '../theme';

const SKY = { light: ['#5fa4c4', '#a9d0dc', '#dfe9e0'], dark: ['#14293d', '#2c5068', '#5b7a86'] };
// Left and top in percent of the sky, size, seconds per drift.
const BALLS = [
  { x: 6, y: 4, s: 30, d: 7000, red: true }, { x: 38, y: 2, s: 18, d: 9000, red: false }, { x: 62, y: 8, s: 26, d: 8000, red: true },
  { x: 84, y: 3, s: 34, d: 7500, red: false }, { x: 90, y: 24, s: 18, d: 9500, red: true },
];

function Ball({ b, delay, still }) {
  const t = useTheme();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: b.d / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true, delay }),
      Animated.timing(v, { toValue: 0, duration: b.d / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, b.d, delay, still]);
  return (
    <Animated.View style={{
      position: 'absolute', left: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s, borderRadius: b.s / 2,
      backgroundColor: b.red ? t.leather : '#f4efe6', borderWidth: 1.5, borderColor: b.red ? '#ffffff55' : '#b3262c66',
      shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4,
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '16deg'] }) }],
    }} />
  );
}

function Glass({ children, style }) {
  return (
    <View style={[{ borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.42)' }, style]}>
      <BlurView intensity={40} tint="light" style={{ padding: 16, backgroundColor: 'rgba(255,255,255,0.2)' }}>{children}</BlurView>
    </View>
  );
}

export function HomeScreen({ snap, info, user, onGuest, onLogin, onPredict }) {
  const t = useTheme();
  const sky = t.ground === '#0e1411' ? SKY.dark : SKY.light;
  const [still, setStill] = useState(false);
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((r) => { setStill(r); if (r) enter.setValue(1); });
    Animated.timing(enter, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter]);
  const rise = { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] };

  const idx = snap ? snap.innings.length - 1 : -1;
  const first = user?.name?.split(' ')[0];
  const shadow = { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 14, textShadowOffset: { width: 0, height: 2 } };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
      <View style={{ borderRadius: 24, overflow: 'hidden', minHeight: 540, justifyContent: 'flex-end' }}>
        <LinearGradient colors={sky} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="none">
          {BALLS.map((b, i) => <Ball key={i} b={b} delay={i * 400} still={still} />)}
        </View>
        <LinearGradient colors={['transparent', 'rgba(15,42,28,0.9)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' }} pointerEvents="none" />

        <Animated.View style={[{ padding: 20, paddingTop: 110 }, rise]}>
          <Glass style={{ alignSelf: 'flex-start', borderRadius: 99 }}>
            <Text style={{ color: '#fff', fontWeight: '600', fontSize: 13, marginVertical: -6, marginHorizontal: -6 }}>{snap?.result ? 'Match complete' : 'Live now'}</Text>
          </Glass>
          <Text style={[{ color: '#fff', fontSize: 44, fontWeight: '800', letterSpacing: -1.5, lineHeight: 46, marginTop: 14 }, shadow]}>
            {user ? `Welcome back, ${first}.` : 'Every ball.\nLive, with you.'}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 16, lineHeight: 23, marginTop: 10 }}>
            Follow the match ball by ball, predict each over against other fans, and ask anything about cricket.
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
            <Pressable onPress={user ? onPredict : onLogin} accessibilityRole="button" style={({ pressed }) => ({ height: 46, borderRadius: 99, backgroundColor: '#fff', paddingHorizontal: 20, justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Text style={{ color: t.field === '#349160' ? '#1b5e3b' : t.field, fontWeight: '700', fontSize: 15 }}>{user ? 'Make a prediction' : 'Log in or sign up'}</Text>
            </Pressable>
            <Pressable onPress={onGuest} accessibilityRole="button" style={({ pressed }) => ({ height: 46, borderRadius: 99, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)', backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 20, justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{user ? 'Watch the match' : 'Watch as guest'}</Text>
            </Pressable>
          </View>

          {snap && info && idx >= 0 && (
            <Pressable onPress={onGuest} accessibilityLabel="Live score, open the match">
              <Glass style={{ marginTop: 18 }}>
                <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12 }}>{info.title}</Text>
                <View style={{ marginTop: 8, gap: 8 }}>
                  {info.teams.map((team, i) => {
                    const inn = snap.innings[i];
                    return (
                      <View key={team.short} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <TeamCrest team={team} index={i} size={28} />
                        <Text style={{ flex: 1, color: '#fff', fontWeight: '600', fontSize: 14 }}>{team.name}</Text>
                        <Text style={[num, { color: '#fff', fontWeight: '800', fontSize: 22, letterSpacing: -0.8 }]}>{inn ? `${inn.runs}/${inn.wickets}` : '-'}</Text>
                      </View>
                    );
                  })}
                </View>
                <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13, marginTop: 10, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.25)', paddingTop: 8 }}>
                  {snap.result || (snap.chase ? `Need ${snap.chase.need} from ${snap.chase.ballsLeft} balls` : 'First innings in progress')}
                </Text>
              </Glass>
            </Pressable>
          )}
        </Animated.View>
      </View>
    </ScrollView>
  );
}
