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
  };
}
