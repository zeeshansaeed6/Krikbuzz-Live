import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ballKind, ballSymbol } from './format';
import { useTheme } from './theme';

export const num = { fontVariant: ['tabular-nums'] };

export function Card({ children, style }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.paper, borderColor: t.rule, borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: 12 }, style]}>{children}</View>;
}

export function TeamCrest({ team, index, size = 36 }) {
  const t = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: index === 0 ? t.teamA : t.teamB, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.33, letterSpacing: 0.5 }}>{team.short}</Text>
    </View>
  );
}

export function BallMark({ ball, size = 34 }) {
  const t = useTheme();
  const kind = ballKind(ball);
  const look = {
    wicket: { backgroundColor: t.leather, color: '#fff', borderRadius: size / 2 },
    six: { backgroundColor: t.field, color: '#fff', borderRadius: size / 2 },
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
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'baseline', borderRadius: 99, borderWidth: 1, borderColor: hot ? t.leather : t.rule, backgroundColor: hot ? t.leatherTint : t.ground, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color: t.ink3, fontSize: 12 }}>{label}</Text>
      <Text style={[num, { color: hot ? t.leather : t.ink2, fontWeight: '600', fontSize: 13 }]}>{value}</Text>
    </View>
  );
}

export function Button({ title, onPress, disabled, variant = 'solid' }) {
  const t = useTheme();
  const solid = variant === 'solid';
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => ({ height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: solid ? t.field : 'transparent', borderWidth: solid ? 0 : 1, borderColor: t.rule, opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Text style={{ color: solid ? '#fff' : t.field, fontWeight: '600', fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

export const H2 = ({ children }) => {
  const t = useTheme();
  return <Text style={{ color: t.ink, fontSize: 16, fontWeight: '700', marginBottom: 8 }}>{children}</Text>;
};

export function Banner({ status, error, onRetry }) {
  const t = useTheme();
  if (status === 'live' || status === 'loading') return null;
  const text = status === 'error' ? error || 'Cannot reach the server.' : 'Reconnecting. Missed balls will load when it connects.';
  return (
    <View style={{ backgroundColor: status === 'error' ? t.leather : t.ink, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text style={{ color: '#fff', flex: 1, fontSize: 13 }}>{text}</Text>
      {status === 'error' && <Pressable onPress={onRetry}><Text style={{ color: '#fff', fontWeight: '700' }}>Try again</Text></Pressable>}
    </View>
  );
}
