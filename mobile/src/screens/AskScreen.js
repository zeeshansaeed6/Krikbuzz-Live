import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { speak, transcribe } from '../voice';
import { Button, Card } from '../components';
import { fonts, useTheme } from '../theme';

const SUGGESTIONS = ['Which teams are playing?', 'Who is batting?', 'What is the score?', 'Who is the top scorer?', 'How many sixes so far?', 'What is a googly?', 'Explain the LBW rule'];

export function AskScreen() {
  const t = useTheme();
  const [thread, setThread] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef(null);
  const { token } = useAuth();
  const [voice, setVoice] = useState({ index: -1, state: '' });
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [mic, setMic] = useState({ state: 'idle', message: '' }); // idle | recording | working

  // Tap once to start, tap again to stop. The words go straight into the question.
  async function toggleMic() {
    if (mic.state === 'working') return;
    if (mic.state === 'recording') {
      setMic({ state: 'working', message: 'Understanding...' });
      try {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
        const words = await transcribe(recorder.uri, token);
        if (!words) { setMic({ state: 'idle', message: "Didn't catch that. Try again." }); return; }
        setMic({ state: 'idle', message: '' });
        ask(words);
      } catch (e) {
        setMic({ state: 'idle', message: e.message });
      }
      return;
    }
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) { setMic({ state: 'idle', message: 'Allow the microphone in the phone settings to speak.' }); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setMic({ state: 'recording', message: 'Listening... tap again when you finish.' });
    } catch (e) {
      setMic({ state: 'idle', message: 'The microphone is not available.' });
    }
  }

  async function listen(index, text) {
    setVoice({ index, state: 'loading' });
    try {
      await speak(text, token);
      setVoice({ index, state: 'playing' });
    } catch (e) {
      setVoice({ index, state: e.message });
    }
  }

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
            <Text style={{ color: t.ink, fontFamily: fonts.display, fontSize: 28, letterSpacing: 0.3 }}>Ask about the match or the game</Text>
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
                  <Pressable onPress={() => listen(i, x.answer)} disabled={voice.index === i && voice.state === 'loading'} accessibilityRole="button" accessibilityLabel="Read the answer aloud" hitSlop={8} style={{ marginTop: 8, alignSelf: 'flex-start' }}>
                    <Text style={{ color: t.field, fontWeight: '700', fontSize: 13 }}>{voice.index === i && voice.state === 'loading' ? 'Loading voice...' : 'Listen'}</Text>
                  </Pressable>
                  {voice.index === i && voice.state && voice.state !== 'loading' && voice.state !== 'playing' ? <Text style={{ color: t.ink3, fontSize: 12, marginTop: 4 }}>{voice.state}</Text> : null}
                </>
              ) : x.error ? <Text style={{ color: t.leatherInk }}>{x.error}</Text> : <Text style={{ color: t.ink3 }}>Working on it...</Text>}
            </Card>
          </View>
        ))}
      </ScrollView>
      {mic.message ? <Text accessibilityLiveRegion="polite" style={{ color: mic.state === 'idle' ? t.leatherInk : t.ink2, fontSize: 13, paddingHorizontal: 12, paddingTop: 8, backgroundColor: t.paper }}>{mic.message}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: t.rule, backgroundColor: t.paper }}>
        <Pressable onPress={toggleMic} accessibilityRole="button" accessibilityLabel={mic.state === 'recording' ? 'Stop and ask' : 'Speak your question'} accessibilityState={{ busy: mic.state === 'working' }}
          style={{ width: 46, height: 46, borderWidth: 1, borderColor: mic.state === 'recording' ? t.leather : t.ruleStrong, backgroundColor: mic.state === 'recording' ? t.leather : t.paper, borderRadius: 4, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: mic.state === 'recording' ? '#fff' : t.field, fontWeight: '700', fontSize: 12 }}>{mic.state === 'recording' ? 'Stop' : mic.state === 'working' ? '...' : 'Mic'}</Text>
        </Pressable>
        <TextInput value={question} onChangeText={setQuestion} onSubmitEditing={() => ask(question)} placeholder="Ask a question" placeholderTextColor={t.ink3} maxLength={200} returnKeyType="send"
          style={{ flex: 1, height: 46, borderWidth: 1, borderColor: t.ruleStrong, borderRadius: 4, paddingHorizontal: 12, color: t.ink, backgroundColor: t.paper, fontSize: 15 }} />
        <Button title="Ask" onPress={() => ask(question)} disabled={busy || !question.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}
