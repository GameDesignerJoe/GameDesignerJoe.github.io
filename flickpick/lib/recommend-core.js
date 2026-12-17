// Shared core for /api/recommend — used by the Vercel function and by
// dev-server.js so the two can't drift apart.
//
// Two ways to pay for an AI call:
//   1. BYOK   — the caller sends their own `apiKey` + `provider`.
//   2. Family — the caller sends a `familyCode` (a shared passcode). If it
//               matches FAMILY_PASSCODE, the server uses ITS key
//               (FAMILY_AI_KEY), subject to a shared daily cap.
//
// SECURITY: the request body can contain a user's API key or the family
// passcode. NEVER log the body, the key, or the passcode. Log counts and
// status codes only.
import crypto from 'node:crypto';
import { PROVIDERS } from '../providers/registry.js';

const MAX_TOKENS_CEILING = 4000;
const MAX_PROMPT_CHARS = 60000;

// ─── FAMILY CONFIG (all from env) ───────────────────────────────────────────
// FAMILY_PASSCODE     required to enable family mode; comma-separate several
// FAMILY_AI_KEY       the server-side key family calls are billed to
// FAMILY_AI_PROVIDER  optional: anthropic | openai | google | xai | groq | fal | custom
//                     (default: worked out from the key's prefix when it's a
//                     Grok, Groq, Claude or Gemini key; otherwise custom → any
//                     OpenAI-compatible endpoint)
// FAMILY_AI_BASE_URL  optional, custom only (default: Groq)
// FAMILY_AI_MODEL     optional, custom only (default: llama-3.3-70b-versatile)
// FAMILY_DAILY_LIMIT  optional: max family AI calls per day, all users
//                     combined (default 400)
// FAMILY_TZ           optional: timezone the daily cap resets in
// When FAMILY_AI_PROVIDER isn't set, work the provider out from the shape of
// the key, so pasting a Grok key "just works" instead of being sent to Groq.
// Only the public prefix is looked at. Unrecognised keys fall back to the
// custom endpoint (Groq by default).
function guessProvider(key) {
  const k = (key || '').trim();
  if (/^xai-/.test(k)) return 'xai';
  if (/^gsk_/.test(k)) return 'groq';
  if (/^sk-ant-/.test(k)) return 'anthropic';
  if (/^AIza/.test(k)) return 'google';
  return '';
}

function familyConfig() {
  const passcodes = (process.env.FAMILY_PASSCODE || '')
    .split(',').map(s => s.trim().toLowerCase()).filter(s => s.length >= 6);
  const limit = parseInt(process.env.FAMILY_DAILY_LIMIT || '', 10);
  return {
    passcodes,
    apiKey: (process.env.FAMILY_AI_KEY || '').trim(),
    provider: (process.env.FAMILY_AI_PROVIDER || guessProvider(process.env.FAMILY_AI_KEY) || 'custom').trim().toLowerCase(),
    custom: {
      baseUrl: (process.env.FAMILY_AI_BASE_URL || 'https://api.groq.com/openai/v1').trim(),
      model: (process.env.FAMILY_AI_MODEL || 'llama-3.3-70b-versatile').trim(),
    },
    dailyLimit: Number.isFinite(limit) && limit > 0 ? limit : 400,
    tz: process.env.FAMILY_TZ || 'America/Los_Angeles',
  };
}

function sha(s) { return crypto.createHash('sha256').update(s).digest(); }

function passcodeMatches(given, passcodes) {
  const g = sha(String(given || '').trim().toLowerCase());
  let ok = false;
  for (const p of passcodes) {
    // Compare hashes in constant time; check every entry so timing doesn't
    // reveal which (or whether any) passcode matched.
    if (crypto.timingSafeEqual(g, sha(p))) ok = true;
  }
  return ok;
}

function today(tz) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

// ─── DAILY USAGE COUNTER ────────────────────────────────────────────────────
// Kept in memory while this function instance is warm and mirrored to Vercel
// Blob so the count survives cold starts. It's a soft cap: two instances
// running at once can each allow a few extra calls. Good enough to stop a
// runaway loop or a leaked passcode from burning through the key.
const usage = { day: '', count: 0, cost: 0, costKnown: false };
let blobApi = null;

async function getBlobApi() {
  if (blobApi !== null) return blobApi;
  if (!process.env.BLOB_READ_WRITE_TOKEN) { blobApi = false; return blobApi; }
  try { blobApi = await import('@vercel/blob'); } catch { blobApi = false; }
  return blobApi;
}

const usageBlobKey = (day) => `flickpick-family/usage-${day}.json`;

async function loadUsage(day) {
  if (usage.day === day) return;
  usage.day = day;
  usage.count = 0;
  usage.cost = 0;
  usage.costKnown = false;
  const api = await getBlobApi();
  if (!api) return;
  try {
    const { blobs } = await api.list({ prefix: usageBlobKey(day) });
    if (!blobs.length) return;
    const r = await fetch(`${blobs[0].url}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const data = await r.json();
    if (typeof data.count === 'number' && data.count > usage.count) usage.count = data.count;
    if (typeof data.cost === 'number' && data.cost > usage.cost) { usage.cost = data.cost; usage.costKnown = true; }
  } catch (err) {
    console.warn('Family usage read failed:', err.message);
  }
}

async function saveUsage() {
  const api = await getBlobApi();
  if (!api) return;
  try {
    await api.put(usageBlobKey(usage.day), JSON.stringify({ count: usage.count, cost: usage.costKnown ? usage.cost : undefined }), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 0,
    });
  } catch (err) {
    console.warn('Family usage write failed:', err.message);
  }
}

// ─── MONTHLY SPEND ──────────────────────────────────────────────────────────
// Running total for the calendar month, everyone on the passcode combined,
// so Settings can answer "what has this cost me this month?". Same
// memory-plus-Blob approach as the daily counter.
const monthUsage = { month: '', count: 0, cost: 0, costKnown: false };
const monthBlobKey = (month) => `flickpick-family/month-${month}.json`;

async function loadMonth(month) {
  if (monthUsage.month === month) return;
  monthUsage.month = month;
  monthUsage.count = 0;
  monthUsage.cost = 0;
  monthUsage.costKnown = false;
  const api = await getBlobApi();
  if (!api) return;
  try {
    const { blobs } = await api.list({ prefix: monthBlobKey(month) });
    if (!blobs.length) {
      // First call since monthly totals began: start from today's tally
      // (minus the call being counted right now) so today isn't lost.
      monthUsage.count = Math.max(0, usage.count - 1);
      if (usage.costKnown) { monthUsage.cost = usage.cost; monthUsage.costKnown = true; }
      return;
    }
    const r = await fetch(`${blobs[0].url}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const data = await r.json();
    if (typeof data.count === 'number') monthUsage.count = data.count;
    if (typeof data.cost === 'number') { monthUsage.cost = data.cost; monthUsage.costKnown = true; }
  } catch (err) {
    console.warn('Family month read failed:', err.message);
  }
}

async function saveMonth() {
  const api = await getBlobApi();
  if (!api) return;
  try {
    await api.put(monthBlobKey(monthUsage.month), JSON.stringify({ count: monthUsage.count, cost: monthUsage.costKnown ? monthUsage.cost : undefined }), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 0,
    });
  } catch (err) {
    console.warn('Family month write failed:', err.message);
  }
}

// Today's shared usage, safe to show anyone holding the passcode.
function familyTally(cfg) {
  return {
    day: usage.day,
    used: usage.count,
    limit: cfg.dailyLimit,
    cost_usd: usage.costKnown ? Math.round(usage.cost * 10000) / 10000 : null,
    month: monthUsage.month || null,
    month_calls: monthUsage.count,
    month_cost_usd: monthUsage.costKnown ? Math.round(monthUsage.cost * 10000) / 10000 : null,
  };
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function validMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return false;
  let total = 0;
  for (const m of messages) {
    if (!m || typeof m.content !== 'string' || typeof m.role !== 'string') return false;
    total += m.content.length;
  }
  return total <= MAX_PROMPT_CHARS;
}

// Returns { status, json }. Never throws.
export async function runRecommend(body) {
  const { provider, apiKey, familyCode, messages, tier, max_tokens, custom } = body || {};

  if (!validMessages(messages)) {
    return { status: 400, json: { error: 'Missing or invalid "messages" field' } };
  }
  const maxTokens = Math.min(parseInt(max_tokens, 10) || 1024, MAX_TOKENS_CEILING);

  // ─── BYOK ───────────────────────────────────────────────────────────────
  if (apiKey && typeof apiKey === 'string') {
    const adapter = provider && PROVIDERS[provider];
    if (!adapter) {
      return { status: 400, json: { error: `Unknown provider: ${provider || '(none)'}` } };
    }
    try {
      const response = await adapter.call(apiKey, {
        messages, tier: tier || 'fast', max_tokens: maxTokens,
        custom, // only consumed by the 'custom' adapter; ignored by others
      });
      return { status: 200, json: response };
    } catch (err) {
      // Log status and message only — never the full error object.
      console.error(`${provider} API error:`, err.message);
      return { status: 500, json: { error: err.message || 'Internal server error' } };
    }
  }

  // ─── FAMILY ─────────────────────────────────────────────────────────────
  if (familyCode && typeof familyCode === 'string') {
    const cfg = familyConfig();
    if (cfg.passcodes.length === 0 || !cfg.apiKey) {
      return { status: 503, json: { code: 'FAMILY_NOT_CONFIGURED', error: 'Family access isn\'t set up on this server yet.' } };
    }
    if (!passcodeMatches(familyCode, cfg.passcodes)) {
      await sleep(600); // slow down guessing
      return { status: 401, json: { code: 'FAMILY_BAD_PASSCODE', error: 'That family passcode isn\'t right.' } };
    }
    const adapter = PROVIDERS[cfg.provider];
    if (!adapter) {
      return { status: 503, json: { code: 'FAMILY_NOT_CONFIGURED', error: `Family access: unknown provider "${cfg.provider}".` } };
    }

    await loadUsage(today(cfg.tz));
    if (usage.count >= cfg.dailyLimit) {
      return { status: 429, json: { code: 'FAMILY_LIMIT', error: 'Smart features have hit today\'s limit. They\'ll be back tomorrow.', family: familyTally(cfg) } };
    }
    usage.count++;
    await loadMonth(usage.day.slice(0, 7));
    monthUsage.count++;

    try {
      // Save the new count while the AI call runs so it adds no wait.
      const response = await adapter.call(cfg.apiKey, {
        messages, tier: tier || 'fast', max_tokens: maxTokens, custom: cfg.custom,
      });
      // Add what this call cost (when the provider says) to today's tally.
      if (typeof response.cost_usd === 'number') {
        usage.cost += response.cost_usd; usage.costKnown = true;
        monthUsage.cost += response.cost_usd; monthUsage.costKnown = true;
      }
      await Promise.all([saveUsage(), saveMonth()]);
      return { status: 200, json: { ...response, family: familyTally(cfg) } };
    } catch (err) {
      const msg = err.message || '';
      console.error('Family AI error:', msg.slice(0, 300));
      // The provider's own rate limit (free tiers hit this) looks the same
      // to the app as our daily cap: smart features pause, the rest works.
      if (/\b429\b/.test(msg)) {
        return { status: 429, json: { code: 'FAMILY_LIMIT', error: 'Smart features are busy right now. Try again in a bit.' } };
      }
      // Don't pass upstream error text through — but do say what KIND of
      // failure it was, so whoever runs the server knows what to fix.
      const upstream = (msg.match(/\b([45]\d\d)\b/) || [])[1] || '';
      let hint = 'The AI service had a problem. Try again.';
      if (upstream === '401' || upstream === '403' || /invalid api key|incorrect api key|unauthorized/i.test(msg)) {
        // Name the provider the server is set to, since "right key, wrong
        // provider" is the usual cause (e.g. a Grok key while set to Groq).
        const using = cfg.provider === 'custom'
          ? `a custom endpoint (${cfg.custom.baseUrl.replace(/^https?:\/\//, '').split('/')[0]})`
          : (adapter.label || cfg.provider);
        hint = `Passcode accepted, but the server's key was rejected. The server is set to use ${using}. If the key is for a different provider, set FAMILY_AI_PROVIDER in Vercel (for example "xai" for Grok) and redeploy.`;
      } else if (upstream === '404' || /model/i.test(msg) && (upstream === '400')) {
        hint = 'Passcode accepted, but the AI provider didn\'t recognise the model. Check FAMILY_AI_MODEL / FAMILY_AI_PROVIDER in Vercel.';
      } else if (upstream) {
        hint = `Passcode accepted, but the AI provider returned an error (${upstream}). Try again shortly.`;
      }
      return { status: 502, json: { code: 'FAMILY_UPSTREAM', upstream, error: hint } };
    }
  }

  return { status: 400, json: { code: 'NO_AI_KEY', error: 'Missing API key. Add one in Settings → AI Provider.' } };
}
