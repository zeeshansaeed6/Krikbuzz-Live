import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthForm } from './src/AuthForm';
import { AuthProvider, useAuth } from './src/auth';
import { Banner } from './src/components';
import { HomeScreen } from './src/screens/HomeScreen';
import { AskScreen } from './src/screens/AskScreen';
import { LiveScreen } from './src/screens/LiveScreen';
import { PredictScreen } from './src/screens/PredictScreen';
import { useTheme } from './src/theme';
import { useMatch } from './src/useMatch';

const TABS = [['home', 'Home'], ['live', 'Live'], ['predict', 'Predict'], ['ask', 'Ask']];

function Shell() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('home');
  const [loginOpen, setLoginOpen] = useState(false);
  const { user, logout } = useAuth();
  useEffect(() => { if (user) setLoginOpen(false); }, [user]);
  const { snap, info, status, error, events, retry } = useMatch();
  const lastBall = snap?.balls?.[snap.balls.length - 1];

  return (
    <View style={{ flex: 1, backgroundColor: t.ground }}>
      <StatusBar style={t.ground === '#0e1411' ? 'light' : 'dark'} />
      <View style={{ paddingTop: insets.top, backgroundColor: t.paper, borderBottomWidth: 1, borderColor: t.rule }}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
          <Text style={{ color: t.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 }}>Krikbuzz <Text style={{ color: t.field, fontWeight: '500' }}>Live</Text></Text>
          {!user && (
            <Pressable onPress={() => setLoginOpen(true)} accessibilityRole="button" style={({ pressed }) => ({ backgroundColor: t.field, borderRadius: 99, paddingHorizontal: 16, height: 34, justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Log in</Text>
            </Pressable>
          )}
          {user && tab !== 'predict' && <Text onPress={logout} style={{ color: t.field, fontWeight: '600' }}>Log out</Text>}
        </View>
      </View>
      <Banner status={status} error={error} onRetry={retry} />
      <View style={{ flex: 1 }}>
        {tab === 'home' && <HomeScreen snap={snap} info={info} user={user} onGuest={() => setTab('live')} onLogin={() => setLoginOpen(true)} onPredict={() => setTab('predict')} />}
        {tab === 'live' && <LiveScreen snap={snap} info={info} onRefresh={retry} />}
        {tab === 'predict' && <PredictScreen events={events} lastBall={lastBall} />}
        {tab === 'ask' && <AskScreen />}
      </View>
      <BlurView intensity={60} tint={t.ground === '#0e1411' ? 'dark' : 'light'} style={{ flexDirection: 'row', marginHorizontal: 16, marginBottom: Math.max(insets.bottom, 10), borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: t.rule, backgroundColor: t.ground === '#0e1411' ? 'rgba(22,30,25,0.85)' : 'rgba(255,255,255,0.85)' }}>
        {TABS.map(([key, label]) => (
          <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} style={{ flex: 1, alignItems: 'center', paddingVertical: 12 }}>
            <Text style={{ color: tab === key ? t.field : t.ink3, fontWeight: tab === key ? '700' : '500', fontSize: 14 }}>{label}</Text>
            <View style={{ height: 3, width: 24, borderRadius: 2, marginTop: 6, backgroundColor: tab === key ? t.field : 'transparent' }} />
          </Pressable>
        ))}
      </BlurView>

      <Modal visible={loginOpen} animationType="slide" transparent onRequestClose={() => setLoginOpen(false)}>
        <Pressable onPress={() => setLoginOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 16 }}>
          <Pressable onPress={() => {}}>
            <AuthForm reason="Log in to predict overs and climb the leaderboard. You can always watch as a guest." />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
