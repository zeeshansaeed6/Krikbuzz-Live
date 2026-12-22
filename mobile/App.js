import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth';
import { Banner, TeamCrest, num } from './src/components';
import { AskScreen } from './src/screens/AskScreen';
import { LiveScreen } from './src/screens/LiveScreen';
import { PredictScreen } from './src/screens/PredictScreen';
import { useTheme } from './src/theme';
import { useMatch } from './src/useMatch';

const TABS = [['live', 'Live'], ['predict', 'Predict'], ['ask', 'Ask']];

function Shell() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('live');
  const { snap, info, status, error, events, retry } = useMatch();
  const lastBall = snap?.balls?.[snap.balls.length - 1];

  return (
    <View style={{ flex: 1, backgroundColor: t.ground }}>
      <StatusBar style={t.ground === '#0e1411' ? 'light' : 'dark'} />
      <View style={{ paddingTop: insets.top, backgroundColor: t.paper, borderBottomWidth: 1, borderColor: t.rule }}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
          <Text style={{ color: t.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 }}>Krikbuzz <Text style={{ color: t.field, fontWeight: '500' }}>Live</Text></Text>
          {snap && info && snap.innings.length > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {snap.innings.map((inn, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <TeamCrest team={info.teams[i]} index={i} size={24} />
                  <Text style={[num, { color: t.ink, fontWeight: '700', fontSize: 14 }]}>{inn.runs}/{inn.wickets}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
      <Banner status={status} error={error} onRetry={retry} />
      <View style={{ flex: 1 }}>
        {tab === 'live' && <LiveScreen snap={snap} info={info} onRefresh={retry} />}
        {tab === 'predict' && <PredictScreen events={events} lastBall={lastBall} />}
        {tab === 'ask' && <AskScreen />}
      </View>
      <View style={{ flexDirection: 'row', backgroundColor: t.paper, borderTopWidth: 1, borderColor: t.rule, paddingBottom: insets.bottom }}>
        {TABS.map(([key, label]) => (
          <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} style={{ flex: 1, alignItems: 'center', paddingVertical: 12 }}>
            <Text style={{ color: tab === key ? t.field : t.ink3, fontWeight: tab === key ? '700' : '500', fontSize: 14 }}>{label}</Text>
            <View style={{ height: 3, width: 24, borderRadius: 2, marginTop: 6, backgroundColor: tab === key ? t.field : 'transparent' }} />
          </Pressable>
        ))}
      </View>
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
