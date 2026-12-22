import { config } from '../config.js';

// Text to speech through ElevenLabs. The key stays on the server.
// Callers must cope with it throwing: the client falls back to the browser voice.
export function createVoice({ apiKey = config.elevenKey, voiceId = config.elevenVoiceId, model = config.elevenModel, fetchImpl = fetch } = {}) {
  return {
    enabled: Boolean(apiKey),

    // Returns MP3 bytes.
    async speak(text) {
      if (!apiKey) throw new Error('Voice not configured');
      const res = await fetchImpl(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_64`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'xi-api-key': apiKey },
        body: JSON.stringify({ text, model_id: model }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Voice HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    },

    // Speech to text for the mobile app (the browser uses its own recogniser). Returns the spoken words.
    async transcribe(audio, contentType = 'audio/mp4') {
      if (!apiKey) throw new Error('Voice not configured');
      const form = new FormData();
      form.append('model_id', 'scribe_v1');
      form.append('file', new Blob([audio], { type: contentType }), 'question');
      const res = await fetchImpl('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': apiKey }, body: form, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`Transcribe HTTP ${res.status}`);
      return String((await res.json()).text || '').trim();
    },
  };
}
