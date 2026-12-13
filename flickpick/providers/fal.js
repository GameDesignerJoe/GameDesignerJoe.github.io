// fal.ai adapter. fal exposes LLMs (Claude, GPT, Gemini, …) through an
// OpenAI-compatible endpoint powered by OpenRouter:
//   POST https://fal.run/openrouter/router/openai/v1/chat/completions
// Two differences from a plain OpenAI-compatible provider: the auth header
// is `Authorization: Key <FAL_KEY>` (not Bearer), and model ids carry a
// vendor prefix. Response normalized to { content: [{ text }] }.
// Docs: https://fal.ai/models/openrouter/router/openai/v1/chat/completions
export const fal = {
  id: 'fal',
  label: 'fal.ai (Claude)',
  models: {
    fast: 'anthropic/claude-haiku-4.5',
    smart: 'anthropic/claude-sonnet-4.5',
  },
  async call(apiKey, { messages, tier, max_tokens }) {
    const model = this.models[tier] || this.models.fast;
    const res = await fetch('https://fal.run/openrouter/router/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Key ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, max_tokens: max_tokens || 1024 }),
    });
    if (!res.ok) throw new Error(`fal.ai ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || '';
    if (!text) throw new Error('fal.ai returned an empty response');
    // fal's router passes through OpenRouter's usage, which can include the
    // request's cost in US dollars.
    const out = { content: [{ text }] };
    if (typeof data.usage?.cost === 'number' && data.usage.cost >= 0) out.cost_usd = data.usage.cost;
    return out;
  },
};
