// xAI Grok adapter (console.x.ai — not Groq). OpenAI-compatible REST shape.
// xAI renames and retires model IDs fairly often, so each tier lists several
// candidates, newest first. The first one the API accepts is remembered for
// the life of this server instance. Response normalized to { content: [{ text }] }.
const CANDIDATES = {
  fast: ['grok-4-fast-non-reasoning', 'grok-4.7', 'grok-4.6', 'grok-3-mini'],
  smart: ['grok-4.7', 'grok-4.6', 'grok-4', 'grok-3'],
};
const working = {}; // tier → model id that last succeeded

export const xai = {
  id: 'xai',
  label: 'Grok (xAI)',
  models: { fast: CANDIDATES.fast[0], smart: CANDIDATES.smart[0] },
  async call(apiKey, { messages, tier, max_tokens }) {
    const t = CANDIDATES[tier] ? tier : 'fast';
    const order = working[t] ? [working[t], ...CANDIDATES[t].filter(m => m !== working[t])] : CANDIDATES[t];
    let lastErr = null;
    for (const model of order) {
      const res = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, messages, max_tokens: max_tokens || 1024 }),
      });
      if (res.ok) {
        working[t] = model;
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content || '';
        return { content: [{ text }] };
      }
      const body = await res.text();
      lastErr = new Error(`Grok ${res.status}: ${body}`);
      // Only a "no such model" answer is worth trying the next candidate for.
      // Bad key, no credit, rate limit: stop and report.
      const modelProblem = res.status === 404 || (res.status === 400 && /model/i.test(body));
      if (!modelProblem) break;
      if (working[t] === model) delete working[t];
    }
    throw lastErr;
  },
};
