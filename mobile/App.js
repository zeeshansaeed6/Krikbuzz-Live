import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthForm } from './src/AuthForm';
import { AuthProvider, useAuth } from './src/auth';
import { Banner } from './src/components';
import { HomeScreen } from './src/screens/HomeScreen';
import { AskScreen } from './src/screens/AskScreen';
import { LiveScreen } from './src/screens/LiveScreen';
import { ShowcaseScreen } from './src/screens/ShowcaseScreen';
import { PredictScreen } from './src/screens/PredictScreen';
import { useFonts } from 'expo-font';
import { BigShouldersDisplay_800ExtraBold } from '@expo-google-fonts/big-shoulders-display';
import { SchibstedGrotesk_500Medium, SchibstedGrotesk_700Bold } from '@expo-google-fonts/schibsted-grotesk';
import { fonts, ThemeProvider, useTheme, useThemeMode } from './src/theme';
import { useMatch } from './src/useMatch';

const TABS = [['home', 'Home'], ['live', 'Live'], ['predict', 'Predict'], ['ask', 'Ask'], ['motion', 'Motion']];

function Shell() {
  const t = useTheme();
  const { mode, setMode } = useThemeMode();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('home');
  const [loginOpen, setLoginOpen] = useState(false);
  const { user, logout } = useAuth();
  useEffect(() => { if (user) setLoginOpen(false); }, [user]);
  const { snap, info, status, error, events, retry } = useMatch();
  const lastBall = snap?.balls?.[snap.balls.length - 1];

  return (
    <View style={{ flex: 1, backgroundColor: t.ground }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <View style={{ paddingTop: insets.top, backgroundColor: t.ground, borderBottomWidth: 1, borderColor: t.ruleStrong }}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
          <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 28, letterSpacing: 0.4 }}>KRIKBUZZ <Text style={{ color: t.field }}>LIVE</Text></Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => setMode(t.dark ? 'light' : 'dark')} onLongPress={() => setMode('system')} accessibilityRole="button"
            accessibilityLabel={`Theme: ${mode === 'system' ? 'automatic' : mode}. Tap to switch to ${t.dark ? 'light' : 'dark'}, long press for automatic`}
            style={{ height: 34, minWidth: 34, paddingHorizontal: 10, borderWidth: 1, borderColor: t.ruleStrong, borderRadius: 4, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: t.ink, fontWeight: '700', fontSize: 13 }}>{mode === 'system' ? 'Auto' : t.dark ? 'Dark' : 'Light'}</Text>
          </Pressable>
          {!user && (
            <Pressable onPress={() => setLoginOpen(true)} accessibilityRole="button" style={{ backgroundColor: t.field, borderRadius: 4, paddingHorizontal: 16, height: 34, justifyContent: 'center' }}>
              <Text style={{ color: t.onField, fontWeight: '700', fontSize: 14 }}>Log in</Text>
            </Pressable>
          )}
          {user && tab !== 'predict' && <Text onPress={logout} style={{ color: t.field, fontWeight: '600' }}>Log out</Text>}
          </View>
        </View>
      </View>
      <Banner status={status} error={error} onRetry={retry} />
      <View style={{ flex: 1 }}>
        {tab === 'home' && <HomeScreen snap={snap} info={info} user={user} onGuest={() => setTab('live')} onLogin={() => setLoginOpen(true)} onPredict={() => setTab('predict')} onTab={setTab} />}
        {tab === 'live' && <LiveScreen snap={snap} info={info} onRefresh={retry} />}
        {tab === 'predict' && <PredictScreen events={events} lastBall={lastBall} />}
        {tab === 'ask' && <AskScreen />}
        {tab === 'motion' && <ShowcaseScreen />}
      </View>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.ruleStrong, backgroundColor: t.ground, paddingBottom: Math.max(insets.bottom, 6) }}>
        {TABS.map(([key, label]) => (
          <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} style={{ flex: 1, alignItems: 'center', paddingVertical: 12 }}>
            <Text style={{ color: tab === key ? t.field : t.ink3, fontWeight: tab === key ? '700' : '500', fontSize: 14 }}>{label}</Text>
            <View style={{ height: 3, width: 24, marginTop: 6, backgroundColor: tab === key ? t.field : 'transparent' }} />
          </Pressable>
        ))}
      </View>

      <Modal visible={loginOpen} animationType="slide" transparent onRequestClose={() => setLoginOpen(false)}>
        <Pressable onPress={() => setLoginOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 16 }}>
          <Pressable onPress={() => {}}>
            <AuthForm reason="Log in to predict overs and climb the leaderboard. You can always watch as a guest." />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export default function App() {
  const [loaded] = useFonts({ BigShouldersDisplay_800ExtraBold, SchibstedGrotesk_500Medium, SchibstedGrotesk_700Bold });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
