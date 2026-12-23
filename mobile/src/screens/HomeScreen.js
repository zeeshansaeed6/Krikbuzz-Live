import { Pressable, ScrollView, Text, View } from 'react-native';
import { TeamCrest } from '../components';
import { fonts, useTheme } from '../theme';

export function HomeScreen({ snap, info, user, onGuest, onLogin, onPredict, onTab, alerts }) {
  const t = useTheme();
  const idx = snap ? snap.innings.length - 1 : -1;
  const first = user?.name?.split(' ')[0];
  const status = snap?.result || (snap?.chase ? `Need ${snap.chase.need} from ${snap.chase.ballsLeft} balls` : 'First innings');
  const display = { fontFamily: fonts.display, color: t.ink };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
      <Text style={{ color: t.ink3, fontSize: 13 }}>{snap?.result ? 'Match complete' : 'Live now'}</Text>
      <Text style={[display, { fontSize: 56, lineHeight: 54, marginTop: 8, textTransform: 'uppercase' }]}>
        {user ? `Welcome back, ${first}.` : 'Every ball,\nas it happens.'}
      </Text>
      <Text style={{ color: t.ink2, fontSize: 16, lineHeight: 23, marginTop: 10 }}>
        Follow the match, predict the runs in each over, and ask questions about the match.
      </Text>

      {snap && info && idx >= 0 && (
        <Pressable onPress={onGuest} accessibilityLabel="Live score, open the match" style={{ marginTop: 24, borderTopWidth: 1, borderColor: t.ruleStrong, paddingTop: 14 }}>
          <Text style={{ color: t.ink3, fontSize: 12 }}>{info.title}</Text>
          <View style={{ marginTop: 8, gap: 8 }}>
            {info.teams.map((team, i) => {
              const inn = snap.innings[i];
              return (
                <View key={team.short} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <TeamCrest team={team} index={i} size={28} />
                  <Text style={{ flex: 1, color: t.ink, fontWeight: '600', fontSize: 15 }}>{team.name}</Text>
                  <Text style={[display, { fontSize: 34 }]}>{inn ? `${inn.runs}/${inn.wickets}` : '-'}</Text>
                </View>
              );
            })}
          </View>
          <Text style={[display, { fontSize: 24, marginTop: 12 }]}>{status}</Text>
        </Pressable>
      )}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 24, flexWrap: 'wrap' }}>
        <Pressable onPress={user ? onPredict : onLogin} accessibilityRole="button" style={{ height: 46, borderRadius: 4, backgroundColor: t.field, paddingHorizontal: 20, justifyContent: 'center' }}>
          <Text style={{ color: t.onField, fontWeight: '700', fontSize: 15 }}>{user ? 'Predict the next over' : 'Log in or sign up'}</Text>
        </Pressable>
        <Pressable onPress={onGuest} accessibilityRole="button" style={{ height: 46, borderRadius: 4, borderWidth: 1, borderColor: t.ruleStrong, paddingHorizontal: 20, justifyContent: 'center' }}>
          <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>{user ? 'Open the match' : 'Watch as guest'}</Text>
        </Pressable>
      </View>

      {alerts?.supported && (
        <Pressable onPress={alerts.toggle} accessibilityRole="switch" accessibilityState={{ checked: alerts.enabled }} accessibilityLabel="Wicket alerts" style={{ marginTop: 24, borderTopWidth: 1, borderColor: t.ruleStrong, paddingVertical: 14, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={[display, { fontSize: 24 }]}>Wicket alerts</Text>
            <Text style={{ color: t.ink2, fontSize: 14 }}>{alerts.denied ? 'Notifications are blocked. Allow them in the phone settings.' : 'A notification when a wicket falls while the app is open or in the background.'}</Text>
          </View>
          <Text style={{ color: alerts.enabled ? t.field : t.ink3, fontWeight: '700', fontSize: 14 }}>{alerts.enabled ? 'On' : 'Off'}</Text>
        </Pressable>
      )}

      <View style={{ marginTop: alerts?.supported ? 0 : 32 }}>
        {[['live', 'Live match', 'Ball by ball, key moments and runs by over'], ['predict', 'Predict', 'Call the runs in each over and climb the leaderboard'], ['ask', 'Ask', 'Questions about this match, answered from its data']].map(([key, name, line]) => (
          <Pressable key={key} onPress={() => onTab(key)} accessibilityRole="button" accessibilityLabel={`${name}. ${line}`} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: t.ruleStrong, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ flex: 1 }}>
              <Text style={[display, { fontSize: 24 }]}>{name}</Text>
              <Text style={{ color: t.ink2, fontSize: 14 }}>{line}</Text>
            </View>
            <Text style={{ color: t.field, fontSize: 22 }}>›</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}
