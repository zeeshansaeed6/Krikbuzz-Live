import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { AuthForm } from '../AuthForm';
import { Button } from '../components';
import { useTheme } from '../theme';

export function ChatView({ events }) {
  const t = useTheme();
  const { token, user } = useAuth();
  const [history, setHistory] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef(null);

  useEffect(() => { api('/matches/demo/chat').then((d) => setHistory(d.messages)).catch((e) => { setError(e.message); setHistory([]); }); }, []);

  // History plus anything pushed over the socket, without duplicates.
  const messages = useMemo(() => {
    const seen = new Set((history || []).map((m) => m.id));
    return [...(history || []), ...events.filter((e) => e.type === 'chat' && !seen.has(e.message.id)).map((e) => e.message)];
  }, [history, events]);

  useEffect(() => { setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50); }, [messages.length]);

  async function send() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/matches/demo/chat', { method: 'POST', token, body: { text: body } });
      setText('');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <FlatList ref={list} data={messages} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={{ color: t.ink3, textAlign: 'center', paddingVertical: 24 }}>{history === null ? 'Loading...' : 'No messages yet.'}</Text>}
        renderItem={({ item: m }) => (
          <Text style={{ color: t.ink2, fontSize: 15, lineHeight: 21 }}>
            <Text style={{ color: m.userId === user?.id ? t.field : t.ink, fontWeight: '700' }}>{m.name}  </Text>{m.text}
          </Text>
        )} />
      {token ? (
        <View style={{ borderTopWidth: 1, borderColor: t.ruleStrong, backgroundColor: t.paper, padding: 12 }}>
          {error ? <Text accessibilityRole="alert" style={{ color: t.leatherInk, marginBottom: 8 }}>{error}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder="Write a message" placeholderTextColor={t.ink3} maxLength={280} returnKeyType="send" accessibilityLabel="Message"
              style={{ flex: 1, height: 46, borderWidth: 1, borderColor: t.ruleStrong, borderRadius: 4, paddingHorizontal: 12, color: t.ink, backgroundColor: t.paper, fontSize: 15 }} />
            <Button title="Send" onPress={send} disabled={busy || !text.trim()} />
          </View>
        </View>
      ) : (
        <View style={{ borderTopWidth: 1, borderColor: t.ruleStrong, padding: 12, backgroundColor: t.paper }}><AuthForm reason="Log in to send messages." /></View>
      )}
    </KeyboardAvoidingView>
  );
}
