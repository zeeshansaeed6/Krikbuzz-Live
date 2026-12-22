import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { ApiError } from './api';
import { API_URL } from './config';

let current = null;

// Reads an answer aloud through the server's /api/voice route (ElevenLabs, MP3).
export async function speak(text, token) {
  current?.remove();
  current = null;
  let res;
  try {
    res = await fetch(`${API_URL}/api/voice`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ text: text.slice(0, 300) }) });
  } catch {
    throw new ApiError('Cannot reach the server.', 0);
  }
  if (!res.ok) throw new ApiError((await res.json().catch(() => ({}))).error || 'Voice is unavailable right now', res.status);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let uri;
  if (Platform.OS === 'web') {
    uri = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  } else {
    const file = new File(Paths.cache, 'answer.mp3');
    file.create({ overwrite: true });
    file.write(bytes);
    uri = file.uri;
  }
  await setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  const player = createAudioPlayer(uri);
  current = player;
  player.addListener('playbackStatusUpdate', (s) => { if (s.didJustFinish) { player.remove(); if (current === player) current = null; } });
  player.play();
}
