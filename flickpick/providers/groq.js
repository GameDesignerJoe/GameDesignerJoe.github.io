// Groq adapter (groq.com — fast open-model hosting; not to be confused with
// xAI's Grok). OpenAI-compatible /chat/completions with Bearer auth.
// Llama 3.3 70B is quick enough on Groq to serve both tiers. Response
// normalized to { content: [{ text }] }.
export const groq = {
  id: 'groq',
  label: 'Groq (Llama)',
  models: {
    fast: 'llama-3.3-70b-versatile',
    smart: 'llama-3.3-70b-versatile',
  },
  async call(apiKey, { messages, tier, max_tokens }) {
    const model = this.models[tier] || this.models.fast;
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, max_tokens: max_tokens || 1024 }),
    });
    if (!res.ok) throw new Error(`Groq ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || '';
    return { content: [{ text }] };
  },
};
