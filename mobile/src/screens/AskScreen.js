import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api } from '../api';
import { Button, Card } from '../components';
import { useTheme } from '../theme';

const SUGGESTIONS = ['Which teams are playing?', 'Who is batting?', 'What is the score?', 'Who is the top scorer?', 'How many sixes so far?', 'What is a googly?', 'Explain the LBW rule'];

export function AskScreen() {
  const t = useTheme();
  const [thread, setThread] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef(null);

  async function ask(q) {
    const text = q.trim();
    if (!text || busy) return;
    setBusy(true);
    setQuestion('');
    setThread((th) => [...th, { question: text }]);
    try {
      const { answer, source } = await api('/matches/demo/ask', { method: 'POST', body: { question: text } });
      setThread((th) => th.map((x, i) => (i === th.length - 1 ? { ...x, answer, general: source === 'cricket-ai' } : x)));
    } catch (e) {
      setThread((th) => th.map((x, i) => (i === th.length - 1 ? { ...x, error: e.message } : x)));
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        {thread.length === 0 ? (
          <View>
            <Text style={{ color: t.ink, fontSize: 18, fontWeight: '700' }}>Ask about the match or the game</Text>
            <Text style={{ color: t.ink2, marginTop: 4, marginBottom: 12 }}>Match figures come from the ball data. Other cricket questions are answered from general knowledge.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUGGESTIONS.map((s) => (
                <Pressable key={s} onPress={() => ask(s)} style={({ pressed }) => ({ borderWidth: 1, borderColor: t.rule, backgroundColor: t.paper, borderRadius: 0, paddingHorizontal: 12, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
                  <Text style={{ color: t.ink2, fontSize: 14 }}>{s}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : thread.map((x, i) => (
          <View key={i} style={{ gap: 6 }}>
            <View style={{ alignSelf: 'flex-end', backgroundColor: t.field, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8, maxWidth: '85%' }}>
              <Text style={{ color: t.onField, fontSize: 15 }}>{x.question}</Text>
            </View>
            <Card style={{ alignSelf: 'flex-start', padding: 12, maxWidth: '92%' }}>
              {x.answer ? (
                <>
                  <Text style={{ color: t.ink, fontSize: 15, lineHeight: 21 }}>{x.answer}</Text>
                  {x.general && <Text style={{ color: t.ink3, fontSize: 12, marginTop: 6 }}>General cricket knowledge, not from this match's data.</Text>}
                </>
              ) : x.error ? <Text style={{ color: t.leatherInk }}>{x.error}</Text> : <Text style={{ color: t.ink3 }}>Working on it...</Text>}
            </Card>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: t.rule, backgroundColor: t.paper }}>
        <TextInput value={question} onChangeText={setQuestion} onSubmitEditing={() => ask(question)} placeholder="Ask a question" placeholderTextColor={t.ink3} maxLength={200} returnKeyType="send"
          style={{ flex: 1, height: 46, borderWidth: 1, borderColor: t.ruleStrong, borderRadius: 4, paddingHorizontal: 12, color: t.ink, backgroundColor: t.paper, fontSize: 15 }} />
        <Button title="Ask" onPress={() => ask(question)} disabled={busy || !question.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}
