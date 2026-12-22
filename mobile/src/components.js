import { Pressable, Share, Text, View } from 'react-native';
import { ballKind, ballSentence, ballSymbol } from './format';
import { fonts, useTheme } from './theme';

export const num = { fontVariant: ['tabular-nums'] };

export function Card({ children, style }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: 'transparent', borderTopColor: t.ruleStrong, borderTopWidth: 1 }, style]}>{children}</View>;
}

export function TeamCrest({ team, index, size = 36 }) {
  const t = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: index === 0 ? t.crestA : t.crestB, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontFamily: fonts.display, fontSize: size * 0.4, letterSpacing: 0.5 }}>{team.short}</Text>
    </View>
  );
}

export function BallMark({ ball, size = 34 }) {
  const t = useTheme();
  const kind = ballKind(ball);
  const look = {
    wicket: { backgroundColor: t.leather, color: '#fff', borderRadius: size / 2 },
    six: { backgroundColor: t.field, color: t.onField, borderRadius: size / 2 },
    four: { borderColor: t.field, borderWidth: 2, color: t.field, borderRadius: size / 2 },
    extra: { borderColor: t.ink3, borderWidth: 1, borderStyle: 'dashed', color: t.ink2, borderRadius: 8 },
    plain: { color: ball.runs === 0 ? t.ink3 : t.ink },
  }[kind];
  const { color, ...box } = look;
  return (
    <View accessible accessibilityLabel={`Ball ${ball.label}: ${ballSymbol(ball)}`} style={[{ minWidth: size, height: size, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }, box]}>
      <Text style={[num, { color, fontWeight: '600', fontSize: ballSymbol(ball).length > 2 ? 11 : 15 }]}>{ballSymbol(ball)}</Text>
    </View>
  );
}

export function Chip({ label, value, hot }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'baseline', borderRadius: 0, borderWidth: 1, borderColor: hot ? t.leather : t.ruleStrong, backgroundColor: hot ? t.leatherTint : t.ground, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color: t.ink3, fontSize: 12 }}>{label}</Text>
      <Text style={[num, { color: hot ? t.leatherInk : t.ink2, fontWeight: '600', fontSize: 13 }]}>{value}</Text>
    </View>
  );
}

export function Button({ title, onPress, disabled, variant = 'solid' }) {
  const t = useTheme();
  const solid = variant === 'solid';
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => ({ height: 46, borderRadius: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: solid ? t.field : 'transparent', borderWidth: solid ? 0 : 1, borderColor: t.ruleStrong, opacity: disabled ? 0.5 : 1 })}>
      <Text style={{ color: solid ? t.onField : t.field, fontWeight: '700', fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

export const H2 = ({ children }) => {
  const t = useTheme();
  return <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 22, letterSpacing: 0.3, marginBottom: 8 }}>{children}</Text>;
};

export function Banner({ status, error, onRetry }) {
  const t = useTheme();
  if (status === 'live' || status === 'loading') return null;
  const text = status === 'error' ? error || 'Cannot reach the server.' : 'Reconnecting. Missed balls will load when it connects.';
  return (
    <View style={{ backgroundColor: status === 'error' ? t.leather : t.paper, borderBottomWidth: 1, borderColor: t.ruleStrong, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text style={{ color: status === 'error' ? '#fff' : t.ink, flex: 1, fontSize: 13 }}>{text}</Text>
      {status === 'error' && <Pressable onPress={onRetry}><Text style={{ color: status === 'error' ? '#fff' : t.field, fontWeight: '700' }}>Try again</Text></Pressable>}
    </View>
  );
}

// Opens the phone's share sheet with a one-line summary of a ball.
export function ShareButton({ ball, title }) {
  const t = useTheme();
  const share = () => Share.share({ message: `${ballSentence(ball)} (${ball.totalRuns}/${ball.totalWickets}, over ${ball.label}). ${title} on Krikbuzz Live.` }).catch(() => {});
  return (
    <Pressable onPress={share} accessibilityRole="button" accessibilityLabel={`Share: ${ballSentence(ball)}`} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ color: t.field, fontWeight: '700', fontSize: 12 }}>Share</Text>
    </Pressable>
  );
}
