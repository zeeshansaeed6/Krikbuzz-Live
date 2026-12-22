import { Pressable, ScrollView, Text, View } from 'react-native';
import { TeamCrest, num } from '../components';
import { useTheme } from '../theme';

const display = { fontWeight: '800', letterSpacing: -0.5 };

export function HomeScreen({ snap, info, user, onGuest, onLogin, onPredict }) {
  const t = useTheme();
  const idx = snap ? snap.innings.length - 1 : -1;
  const first = user?.name?.split(' ')[0];
  const status = snap?.result || (snap?.chase ? `Need ${snap.chase.need} from ${snap.chase.ballsLeft} balls` : 'First innings');

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
      <View style={{ backgroundColor: '#0c1a13', borderRadius: 8, padding: 20 }}>
        <Text style={{ color: '#c4c0b2', fontSize: 13 }}>{snap?.result ? 'Match complete' : 'Live now'}</Text>
        <Text style={[display, { color: '#f1eee4', fontSize: 40, lineHeight: 42, marginTop: 8 }]}>
          {user ? `Welcome back, ${first}.` : 'Every ball,\nas it happens.'}
        </Text>
        <Text style={{ color: '#c4c0b2', fontSize: 16, lineHeight: 23, marginTop: 10 }}>
          Follow the match, predict the runs in each over, and ask any cricket question.
        </Text>

        {snap && info && idx >= 0 && (
          <Pressable onPress={onGuest} accessibilityLabel="Live score, open the match" style={{ marginTop: 20, borderTopWidth: 1, borderColor: '#2a3a31', paddingTop: 14 }}>
            <Text style={{ color: '#97937f', fontSize: 12 }}>{info.title}</Text>
            <View style={{ marginTop: 8, gap: 8 }}>
              {info.teams.map((team, i) => {
                const inn = snap.innings[i];
                return (
                  <View key={team.short} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <TeamCrest team={team} index={i} size={28} />
                    <Text style={{ flex: 1, color: '#f1eee4', fontWeight: '600', fontSize: 15 }}>{team.name}</Text>
                    <Text style={[num, display, { color: '#f1eee4', fontSize: 26 }]}>{inn ? `${inn.runs}/${inn.wickets}` : '-'}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={[display, { color: '#f1eee4', fontSize: 20, marginTop: 12 }]}>{status}</Text>
          </Pressable>
        )}

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
          <Pressable onPress={user ? onPredict : onLogin} accessibilityRole="button" style={{ height: 46, borderRadius: 6, backgroundColor: '#f1eee4', paddingHorizontal: 20, justifyContent: 'center' }}>
            <Text style={{ color: '#17553a', fontWeight: '700', fontSize: 15 }}>{user ? 'Predict the next over' : 'Log in or sign up'}</Text>
          </Pressable>
          <Pressable onPress={onGuest} accessibilityRole="button" style={{ height: 46, borderRadius: 6, borderWidth: 1, borderColor: '#4a5a50', paddingHorizontal: 20, justifyContent: 'center' }}>
            <Text style={{ color: '#f1eee4', fontWeight: '700', fontSize: 15 }}>{user ? 'Open the match' : 'Watch as guest'}</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
