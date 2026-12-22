// The only place that talks to the LLM. Everything else calls llm.generate() and must cope with it throwing.
export function createGemini({ apiKey, model = 'gemini-3.5-flash-lite', fetchImpl = fetch } = {}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  return {
    enabled: Boolean(apiKey),

    // Returns the model's text. Throws on timeout, HTTP error, empty or blocked reply.
    async generate({ system, prompt, json = false, timeoutMs = 4000, temperature = 0.2, maxTokens = 300 }) {
      if (!apiKey) throw new Error('LLM not configured');
      const body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          ...(json ? { responseMimeType: 'application/json' } : {}),
          ...(model.includes('2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {}), // faster, cheaper
        },
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      };
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
      if (!text) throw new Error('LLM returned no text');
      return text;
    },
  };
}
