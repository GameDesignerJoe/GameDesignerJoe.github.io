// ─── RESILIENT JSON PARSING ──────────────────────────────────────────────────
// Claude sometimes returns JSON with trailing commas, unescaped quotes in
// values, smart quotes, control chars, or markdown fencing around it.
function parseClaudeJSON(raw) {
  // Step 1: strip markdown fences and trim
  let text = raw.replace(/```json\s*|```/g, '').trim();

  // Step 2: extract just the JSON object/array (ignore surrounding prose)
  const objMatch = text.match(/\{[\s\S]*\}/);
  if (!objMatch) throw new Error('No JSON object found in response');
  text = objMatch[0];

  // Step 3: basic cleanup — trailing commas, control chars
  function cleanup(s) {
    return s.replace(/,\s*([}\]])/g, '$1').replace(/[\x00-\x1f\x7f]/g, ' ');
  }

  // Attempt 1: try parsing with basic cleanup
  try { return JSON.parse(cleanup(text)); } catch {}

  // Attempt 2: fix unescaped quotes inside string values
  // Strategy: walk the string and rebuild with proper escaping
  try {
    let fixed = '';
    let i = 0;
    while (i < text.length) {
      // Skip whitespace and structural chars outside strings
      if (text[i] !== '"') {
        fixed += text[i++];
        continue;
      }
      // Found opening quote — scan for the value content
      fixed += '"';
      i++; // skip opening quote
      // Find the closing quote: it's the quote followed by a structural char
      // ( , } ] : ) or end of meaningful content
      let value = '';
      while (i < text.length) {
        if (text[i] === '"') {
          // Is this the real closing quote? Check what follows.
          const after = text.slice(i + 1).match(/^\s*([,}\]:])/);
          if (after || i === text.length - 1) {
            break; // real closing quote
          }
          // Unescaped interior quote — escape it
          value += '\\"';
          i++;
          continue;
        }
        if (text[i] === '\\') {
          value += text[i] + (text[i + 1] || '');
          i += 2;
          continue;
        }
        value += text[i++];
      }
      fixed += value + '"';
      if (i < text.length) i++; // skip closing quote
    }
    return JSON.parse(cleanup(fixed));
  } catch {}

  // Attempt 3: regex field extraction for known single-object schema
  try {
    const fields = {};
    const fieldPattern = /"(\w+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
    let m;
    while ((m = fieldPattern.exec(text)) !== null) {
      fields[m[1]] = m[2].replace(/\\"/g, '"');
    }
    // Also handle arrays: "similar": [...]
    const arrayPattern = /"(\w+)"\s*:\s*(\[[\s\S]*?\])\s*[,}]/g;
    while ((m = arrayPattern.exec(text)) !== null) {
      try { fields[m[1]] = JSON.parse(cleanup(m[2])); } catch {}
    }
    if (Object.keys(fields).length > 0) return fields;
  } catch {}

  throw new Error('Could not parse Claude response as JSON');
}

// ─── UI STATE (non-persisted) ────────────────────────────────────────────────
let currentFeatured = null;
let currentMultiSearch = null; // array of titles when in multi-search mode, else null
let shownIds = new Set();
const GRID_SIZE = 4;
const POOL_BUFFER = 8; // keep this many items buffered ahead of current page
const viewHistory = []; // stack of { featured, suggestionPool, suggestionPageIdx, shownIds } or { chooser: snapshot of chooserState }
let suggestionPool = [];     // flat array of suggestion items (grows as user pages)
let suggestionPageIdx = 0;
let poolFetching = false;
const SIMILAR_TMDB_STEPS = [['recommendations', 1], ['similar', 1], ['recommendations', 2], ['similar', 2], ['recommendations', 3], ['similar', 3]];
let poolTmdbStep = 0;        // how far through SIMILAR_TMDB_STEPS the current show's grid has walked
let poolAiFetches = 0;       // AI top-ups used for the current show (capped so filters can't cause a runaway)
const POOL_MAX_AI_FETCHES = 3;
let poolExhausted = false;   // true once a fill cycle adds zero new items — stops the recursive setTimeout

function resetSuggestionPool() {
  shownIds = new Set();
  suggestionPool = [];
  suggestionPageIdx = 0;
  poolFetching = false;
  poolExhausted = false;
  poolAiFetches = 0;
  poolTmdbStep = 0;
}

// ─── CHOOSER STATE (search disambiguation, bucketed by user state) ──────────
const CHOOSER_PAGE_SIZE = 4;
const CHOOSER_INITIAL_COUNT = 18;     // wider so library matches + new finds both fit
const CHOOSER_LOAD_MORE_COUNT = 12;
const CHOOSER_NEW_TARGET = 8;     // keep filling NEW FINDS until it has this many
const CHOOSER_MAX_FETCHES = 15;   // cap on lazy-load Claude calls per search
// Order matters — buckets render top-to-bottom in this order. NEW first so the
// user sees fresh discovery before their pre-saved watchlist.
const CHOOSER_BUCKETS = ['new', 'want', 'seen', 'nope'];
const CHOOSER_BUCKET_LABELS = {
  new: 'New Finds',
  want: 'From Your Watchlist',
  seen: 'Already Seen',
  nope: 'Not For You',
};
let chooserState = {
  query: '',
  pool: [],
  pages: { new: 0, want: 0, seen: 0, nope: 0 },
  fetching: false,
  exhausted: false,
  fetchCount: 0,
};

// ─── AI CLIENT (BYOK) ────────────────────────────────────────────────────────
// Single wrapper for every AI call site. Reads the user's API key from the
// dedicated localStorage slot (NEVER state.settings, so cloud-sync can't
// carry it). Throws NoAiKeyError if no key — callers decide whether to fall
// back to TMDB-only or surface a CTA.
class NoAiKeyError extends Error {
  constructor() { super('NO_AI_KEY'); this.code = 'NO_AI_KEY'; }
}

// True when the user has their OWN key for the selected provider.
function hasOwnAiKey() {
  const provider = state.settings?.aiProvider || 'anthropic';
  return !!ApiKeys.get(provider);
}

// Family mode: a shared passcode unlocks the server's key. When the server
// says "not today" (daily cap, provider rate limit, bad passcode) we pause
// family AI for a while and the app quietly runs in its no-AI mode.
const AI_PAUSE_LS_KEY = 'flickpick_ai_paused_until';
const AI_PAUSE_MS = 30 * 60 * 1000;
let _familyRejected = false; // bad passcode — stays off until the user changes it

function familyAiPaused() {
  try { return Date.now() < (parseInt(localStorage.getItem(AI_PAUSE_LS_KEY), 10) || 0); }
  catch { return false; }
}
function pauseFamilyAi() {
  const wasPaused = familyAiPaused();
  try { localStorage.setItem(AI_PAUSE_LS_KEY, String(Date.now() + AI_PAUSE_MS)); } catch {}
  if (!wasPaused) showToast('Smart picks are resting for a bit — everything else still works');
}
function resumeFamilyAi() {
  _familyRejected = false;
  try { localStorage.removeItem(AI_PAUSE_LS_KEY); } catch {}
}
function hasFamilyAi() {
  return !!FamilyCode.get() && !_familyRejected && !familyAiPaused();
}

// True when ANY AI path is usable right now. Every soft-AI surface gates on
// this, so a paused family code behaves exactly like having no key.
function hasAiKey() {
  return hasOwnAiKey() || hasFamilyAi();
}

// Show the "you need an API key" empty state. Hides loading/error/featured
// and chooser sections so it's the only visible affordance after a search.
function showAiKeyCta() {
  const ids = ['loading', 'error-state', 'featured-section', 'search-chooser-section'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
  const cta = document.getElementById('ai-cta-state');
  if (!cta) return;
  // Three flavours: family code is resting, family code was rejected, or
  // there's simply no key/passcode on this device yet.
  const titleEl = cta.querySelector('.ai-cta-title');
  const bodyEl = cta.querySelector('.ai-cta-body');
  const btnEl = cta.querySelector('.ai-cta-btn');
  const hasFamily = !!FamilyCode.get() && !hasOwnAiKey();
  if (hasFamily && !_familyRejected) {
    if (titleEl) titleEl.textContent = 'No exact match';
    if (bodyEl) bodyEl.innerHTML = 'Smart search is taking a short break, so only show and movie titles work right now. Check the spelling, or try again later for searches like <em>"spy shows"</em>.';
    if (btnEl) btnEl.style.display = 'none';
  } else if (hasFamily) {
    if (titleEl) titleEl.textContent = 'Check your family passcode';
    if (bodyEl) bodyEl.textContent = 'The passcode saved on this device wasn\'t accepted. Re-enter it in Settings to turn smart search back on.';
    if (btnEl) btnEl.style.display = '';
  } else {
    if (titleEl) titleEl.textContent = 'No exact match';
    if (bodyEl) bodyEl.innerHTML = 'Check the spelling of the title. To search by description, like <em>"spy shows"</em>, add a family passcode or an AI key in Settings.';
    if (btnEl) btnEl.style.display = '';
  }
  cta.style.display = 'block';
}

function hideAiKeyCta() {
  const cta = document.getElementById('ai-cta-state');
  if (cta) cta.style.display = 'none';
}

async function callAI({ messages, tier, max_tokens }) {
  const provider = state.settings?.aiProvider || 'anthropic';
  const apiKey = ApiKeys.get(provider);
  let body;
  let usingFamily = false;
  if (apiKey) {
    body = { provider, apiKey, messages, tier: tier || 'fast', max_tokens };
    // Custom provider needs the user-supplied base URL + model. These aren't
    // secrets; they live in state.settings (synced via cloud sync).
    if (provider === 'custom') body.custom = state.settings?.customAi || {};
  } else if (hasFamilyAi()) {
    usingFamily = true;
    body = { familyCode: FamilyCode.get(), messages, tier: tier || 'fast', max_tokens };
  } else {
    throw new NoAiKeyError();
  }
  const res = await fetch('/api/recommend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (usingFamily) {
      let code = '';
      try { code = JSON.parse(text).code || ''; } catch {}
      // Family failures degrade to no-AI mode instead of surfacing errors:
      // callers already know how to carry on when NoAiKeyError is thrown.
      if (code === 'FAMILY_BAD_PASSCODE') {
        _familyRejected = true;
        showToast('Family passcode wasn\'t accepted — check it in Settings');
        throw new NoAiKeyError();
      }
      if (code === 'FAMILY_LIMIT' || code === 'FAMILY_NOT_CONFIGURED') {
        pauseFamilyAi();
        throw new NoAiKeyError();
      }
    }
    throw new Error(`AI call failed (${res.status}): ${text || res.statusText}`);
  }
  const data = await res.json();
  recordAiSpend(usingFamily, data);
  return data;
}

// ─── AI SPEND ───────────────────────────────────────────────────────────────
// A running tally for Settings → Smart Features. Only some providers say
// what a request cost (xAI does, exactly; fal sometimes); for the rest we
// can only count calls. Kept per device, per calendar month.
const AI_SPEND_LS_KEY = 'flickpick_ai_spend_v1';

function _spendMonthTotal(d) {
  // The family key's month total comes from the server (everyone combined);
  // fall back to this device's own count if that's higher or all we have.
  const fam = d.family && d.family.month === d.month && typeof d.family.month_cost_usd === 'number' ? d.family.month_cost_usd : 0;
  const calls = d.own.calls + Math.max(d.mine.calls, (d.family && d.family.month === d.month && d.family.month_calls) || 0);
  const priced = d.own.priced + d.mine.priced + (fam > 0 ? 1 : 0);
  return { cost: d.own.cost + Math.max(fam, d.mine.cost), calls, priced };
}

function readAiSpend() {
  const month = new Date().toISOString().slice(0, 7);
  let d = null;
  try { d = JSON.parse(localStorage.getItem(AI_SPEND_LS_KEY) || 'null'); } catch {}
  if (!d || d.month !== month) {
    // New month: file last month's total under history, then start fresh.
    const history = (d && d.history) || {};
    if (d && d.month && d.own && d.mine) {
      const t = _spendMonthTotal(d);
      if (t.calls > 0) history[d.month] = { cost: t.cost, priced: t.priced > 0 };
    }
    d = { month, own: { calls: 0, cost: 0, priced: 0 }, mine: { calls: 0, cost: 0, priced: 0 }, family: null, history };
  }
  if (!d.history) d.history = {};
  return d;
}

function recordAiSpend(usingFamily, data) {
  try {
    const d = readAiSpend();
    const bucket = usingFamily ? d.mine : d.own; // "mine" = this device's share of the family key
    bucket.calls++;
    if (data && typeof data.cost_usd === 'number') { bucket.cost += data.cost_usd; bucket.priced++; }
    if (data && data.family) d.family = data.family; // everyone's usage, from the server
    localStorage.setItem(AI_SPEND_LS_KEY, JSON.stringify(d));
    renderAiSpend();
  } catch {}
}

function _money(n) {
  if (n > 0 && n < 0.01) return 'under 1¢';
  return `$${n.toFixed(2)}`;
}

// One line per month: "December  $0.45". Nothing else.
function renderAiSpend() {
  const el = document.getElementById('ai-spend');
  if (!el) return;
  const d = readAiSpend();
  const name = (m) => new Date(`${m}-15T12:00:00`).toLocaleString('en-US', { month: 'long', year: m.slice(0, 4) === d.month.slice(0, 4) ? undefined : 'numeric' });
  const row = (m, amount) => `<div class="spend-row"><span>${escapeHtml(name(m))}</span><strong>${amount}</strong></div>`;
  const now = _spendMonthTotal(d);
  let html = row(d.month, now.calls === 0 ? '$0.00' : (now.priced > 0 ? _money(now.cost) : 'not reported'));
  Object.keys(d.history).sort().reverse().slice(0, 11).forEach(m => {
    const h = d.history[m];
    html += row(m, h.priced ? _money(h.cost) : 'not reported');
  });
  el.innerHTML = html;
}

// ─── TMDB CACHE ─────────────────────────────────────────────────────────────
const posterCache = {};
const tmdbIdCache = {};
const ratingCache = {}; // cacheKey -> { rating: 0-100 int, voteCount: int } | null

// Vote-count threshold below which we hide the rating (low confidence).
const RATING_MIN_VOTES = 10;

// Several works often share a title ("Moonlight" is a Best Picture winner
// and also a TV series about a vampire). Pick the search result that matches
// on title AND, where we know them, year and movie-vs-show; the database's
// own order (roughly popularity) only breaks ties.
function pickTmdbMatch(results, title, year, type) {
  if (!Array.isArray(results) || results.length === 0) return null;
  const want = fuzzyNormalize(title || '');
  const wantYear = parseInt(year, 10);
  const wantType = /movie|film/i.test(type || '') ? 'movie' : (/tv|show|series/i.test(type || '') ? 'tv' : null);
  let best = null;
  let bestScore = -Infinity;
  results.forEach((r, idx) => {
    if (r.media_type && r.media_type !== 'movie' && r.media_type !== 'tv') return;
    let score = -idx * 0.01;
    if (fuzzyNormalize(r.title || r.name || '') === want) score += 4;
    const y = parseInt((r.release_date || r.first_air_date || '').slice(0, 4), 10);
    if (wantYear && y) score += y === wantYear ? 3 : (Math.abs(y - wantYear) === 1 ? 2 : -2);
    if (wantType && r.media_type) score += r.media_type === wantType ? 2 : -1;
    if (score > bestScore) { bestScore = score; best = r; }
  });
  return best || results[0];
}

async function fetchPoster(title, year) {
  const cacheKey = `${title}::${year || ''}`;
  if (posterCache[cacheKey] !== undefined) return posterCache[cacheKey];

  try {
    let tmdbUrl = `/api/tmdb?query=${encodeURIComponent(title)}`;
    if (year) tmdbUrl += `&year=${year}`;
    const res = await fetch(tmdbUrl);
    const data = await res.json();

    if (data.results && data.results.length > 0) {
      const known = getStoredItem(normalizeId(title, year));
      const match = pickTmdbMatch(data.results, title, year, known && (known.mediaType || known.type));

      // Cache TMDB ID + media type for trailer/provider lookups
      if (match.id && match.media_type) {
        tmdbIdCache[cacheKey] = { tmdbId: match.id, mediaType: match.media_type };
        persistTmdbRefToState(title, year, match.id, match.media_type, match.poster_path);
      }

      // Cache rating (0–100 int) + vote_count, alongside the poster.
      if (typeof match.vote_average === 'number' && ratingCache[cacheKey] === undefined) {
        const rating = Math.round(match.vote_average * 10);
        const voteCount = match.vote_count || 0;
        ratingCache[cacheKey] = { rating, voteCount };
        persistRatingToState(title, year, rating, voteCount);
      }

      // Capture original language so saved items pick it up the first time
      // they render through fetchPoster — used by the English-only filter.
      if (match.original_language) {
        persistLanguageToState(title, year, match.original_language);
      }

      if (match.poster_path) {
        const url = `https://image.tmdb.org/t/p/w342${match.poster_path}`;
        posterCache[cacheKey] = url;
        return url;
      }
    }
    posterCache[cacheKey] = null;
    return null;
  } catch (err) {
    console.warn('TMDB lookup failed:', err.message);
    // Don't cache failures — allow retries on network errors
    return null;
  }
}

// Remember each saved item's TMDB id, type and poster path on the item
// itself. With these stored, reopening the app doesn't have to re-search
// TMDB for every show just to find out which show it is — the single biggest
// source of "lots of little checks" as a library grows.
function persistTmdbRefToState(title, year, tmdbId, mediaType, posterPath) {
  const id = normalizeId(title, year);
  let dirty = false;
  for (const list of ['seen', 'want', 'nope']) {
    const item = state[list][id];
    if (!item) continue;
    if (item.tmdbId !== tmdbId || item.mediaType !== mediaType) {
      item.tmdbId = tmdbId;
      item.mediaType = mediaType;
      dirty = true;
    }
    if (posterPath && item.posterPath !== posterPath) {
      item.posterPath = posterPath;
      dirty = true;
    }
  }
  if (dirty) State._persist();
}

// Warm the in-memory TMDB caches from what's stored on saved items. Runs at
// startup and after a cloud sync. The poster is only primed when the rating
// is stored too — otherwise we'd skip the one fetch that fills the rating in.
function primeTmdbCachesFromItem(item) {
  if (!item || !item.title) return;
  const cacheKey = `${item.title}::${item.year || ''}`;
  if (item.tmdbId && item.mediaType && !tmdbIdCache[cacheKey]) {
    tmdbIdCache[cacheKey] = { tmdbId: item.tmdbId, mediaType: item.mediaType };
  }
  if (typeof item.tmdbRating === 'number' && ratingCache[cacheKey] === undefined) {
    ratingCache[cacheKey] = { rating: item.tmdbRating, voteCount: item.tmdbVoteCount || 0 };
  }
  if (item.posterPath && item.tmdbId && ratingCache[cacheKey] !== undefined
      && posterCache[cacheKey] === undefined) {
    posterCache[cacheKey] = `https://image.tmdb.org/t/p/w342${item.posterPath}`;
  }
}

function primeTmdbCachesFromState() {
  for (const list of ['seen', 'want', 'nope']) {
    for (const item of Object.values(state[list] || {})) primeTmdbCachesFromItem(item);
  }
}

// Copy the rating we already fetched onto an item before it's written to a
// local cache, so primeTmdbCachesFromItem can restore it without a lookup.
function stampRatingOnItem(item) {
  if (!item || typeof item.tmdbRating === 'number') return item;
  const entry = ratingCache[`${item.title}::${item.year || ''}`];
  if (entry) { item.tmdbRating = entry.rating; item.tmdbVoteCount = entry.voteCount; }
  return item;
}

// ─── RATING ──────────────────────────────────────────────────────────────────
// Rating data is read out of TMDB responses we already fetch (search,
// recommendations, similar). Returns { rating, voteCount } or null.
function getCachedRating(title, year) {
  return ratingCache[`${title}::${year || ''}`] || null;
}

// Persist the rating onto any saved state item that matches title+year.
// Lets "By Rating" sort work after a page reload without re-fetching every poster.
function persistRatingToState(title, year, rating, voteCount) {
  const id = normalizeId(title, year);
  let dirty = false;
  for (const list of ['seen', 'want', 'nope']) {
    const item = state[list][id];
    if (item && (item.tmdbRating !== rating || item.tmdbVoteCount !== voteCount)) {
      item.tmdbRating = rating;
      item.tmdbVoteCount = voteCount;
      dirty = true;
    }
  }
  if (dirty) State._persist();
}

// Persist the original_language onto any saved state item that matches title+year.
function persistLanguageToState(title, year, language) {
  const id = normalizeId(title, year);
  let dirty = false;
  for (const list of ['seen', 'want', 'nope']) {
    const item = state[list][id];
    if (item && item.language !== language) {
      item.language = language;
      dirty = true;
    }
  }
  if (dirty) State._persist();
}

// Persist provider list + trailer-availability flag onto saved state items
// so subsequent filter checks are synchronous. Survives reloads and rides on
// cloud sync, eliminating the slow "lazy-then-hide" wave on every page load.
function persistExtrasToState(title, year, providers, trailerKey) {
  const id = normalizeId(title, year);
  const providerNames = (providers || []).map(p => p.name).filter(Boolean);
  const hasTrailer = !!trailerKey;
  let dirty = false;
  for (const list of ['seen', 'want', 'nope']) {
    const item = state[list][id];
    if (!item) continue;
    const existing = item.providers || [];
    const sameLen = existing.length === providerNames.length;
    const sameSet = sameLen && existing.every(p => providerNames.includes(p));
    if (!sameSet || item.hasTrailer !== hasTrailer) {
      item.providers = providerNames;
      item.hasTrailer = hasTrailer;
      dirty = true;
    }
  }
  if (dirty) State._persist();
}

// Filter-time accessors. Return null when we genuinely don't know the answer
// (so callers default to "innocent until proven guilty"). Prefer item-level
// persisted data → in-memory extras cache → null.
function getItemProviders(item) {
  if (Array.isArray(item.providers)) return item.providers;
  const cacheKey = `${item.title}::${item.year || ''}`;
  const extras = tmdbExtrasCache[cacheKey];
  if (!extras) return null;
  return (extras.providers || []).map(p => p.name).filter(Boolean);
}

function getItemHasTrailer(item) {
  if (typeof item.hasTrailer === 'boolean') return item.hasTrailer;
  const cacheKey = `${item.title}::${item.year || ''}`;
  const extras = tmdbExtrasCache[cacheKey];
  if (!extras) return null;
  return !!extras.trailerKey;
}

// Sort key for "By Rating": prefer the persisted state value (instant on
// reload), fall back to the in-memory cache, fall back to -1 (sentinel sorts
// items without ratings to the bottom).
function getItemTmdbRating(item) {
  if (typeof item.tmdbRating === 'number'
      && (item.tmdbVoteCount || 0) >= RATING_MIN_VOTES
      && item.tmdbRating > 0) {
    return item.tmdbRating;
  }
  const entry = getCachedRating(item.title, item.year);
  return shouldShowRating(entry) ? entry.rating : -1;
}

// Rendering helpers — kept here so all surfaces format ratings the same way.
function ratingTier(rating) {
  if (rating >= 80) return 'high';
  if (rating >= 60) return 'mid';
  return 'low';
}

function shouldShowRating(entry) {
  return !!(entry && entry.rating > 0 && entry.voteCount >= RATING_MIN_VOTES);
}

function renderRatingHTML(entry, { withParens = false } = {}) {
  if (!shouldShowRating(entry)) return '';
  const text = withParens ? `(${entry.rating}%)` : `${entry.rating}%`;
  return `<span class="rating rating--${ratingTier(entry.rating)}">${text}</span>`;
}

// Async loader — populates DOM elements with `data-rating-id="${itemId}"`.
// Mirrors loadPosterFor's lifecycle. The card render leaves an empty slot;
// once TMDB resolves, we fill it. If the item never gets a TMDB hit (or its
// vote count is too low), the slot stays empty — no broken UI.
function loadRatingFor(itemId, title, year, { withParens = false } = {}) {
  fetchPoster(title, year).then(() => {
    const entry = getCachedRating(title, year);
    if (!shouldShowRating(entry)) return;
    const el = document.querySelector(`[data-rating-id="${itemId}"]`);
    if (!el) return;
    el.classList.add(`rating--${ratingTier(entry.rating)}`);
    el.textContent = withParens ? `(${entry.rating}%)` : `${entry.rating}%`;
  });
}

function getTmdbInfo(title, year) {
  return tmdbIdCache[`${title}::${year || ''}`] || null;
}

// TMDB-first search: hit /search/multi and return only TMDB results whose
// titles literally match the user's query (article-stripping, punctuation
// normalization, and "query: subtitle" handling). For "The Avengers" this
// returns the actual Avengers films + sequels; for "Mission Impossible" it
// returns "Mission: Impossible" (colon stripped); for "spy shows" it returns
// nothing because no titles literally match — Claude takes over.
function _normalizeQueryString(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')   // strip punctuation
    .replace(/\s+/g, ' ')           // collapse whitespace
    .trim()
    .replace(/^(the|a|an)\s+/, ''); // drop leading article
}

async function fetchTmdbExactHits(query) {
  const qRaw = (query || '').toLowerCase().trim();
  if (!qRaw) return [];
  const qNorm = _normalizeQueryString(qRaw);
  if (!qNorm) return [];

  try {
    const res = await fetch(`/api/tmdb?query=${encodeURIComponent(query)}`);
    if (!res.ok) return [];
    const data = await res.json();
    if (!data.results || data.results.length === 0) return [];

    const exact = data.results.filter(r => {
      if (r.media_type !== 'movie' && r.media_type !== 'tv') return false;
      if (!r.overview && !r.poster_path) return false;
      const tRaw = ((r.title || r.name || '')).toLowerCase().trim();
      if (!tRaw) return false;
      const tNorm = _normalizeQueryString(tRaw);
      if (!tNorm) return false;
      // Exact title match (after normalization).
      if (tNorm === qNorm) return true;
      // Or the query is the full prefix of a subtitled title — covers
      // "The Avengers" matching "The Avengers: Age of Ultron".
      if (tNorm.startsWith(qNorm + ' ')) return true;
      return false;
    });

    if (exact.length === 0) return [];

    // The database is full of obscure entries that share a famous title
    // (foreign TV specials, fan documentaries, unreleased rumours). They read
    // as duplicates, so keep only titles people have actually rated or that
    // are getting real attention. If nothing clears that bar the search was
    // for something obscure, so show everything.
    const known = exact.filter(r => (r.vote_count || 0) >= 10 || (r.popularity || 0) >= 5);
    if (known.length > 0) { exact.length = 0; exact.push(...known); }

    // Highest popularity first; cap so we never overwhelm the chooser.
    exact.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return exact.slice(0, CHOOSER_INITIAL_COUNT).map(tmdbResultToItem);
  } catch (err) {
    console.warn('TMDB exact search failed:', err.message);
    return [];
  }
}

// ─── "DID YOU MEAN" (typo-tolerant search) ──────────────────────────────────
// TMDB returns nothing for "severence" or "stranger thigns". When the literal
// search comes up empty we work out the intended title by comparing the
// query to (1) the user's own lists and (2) a dictionary of well-known
// titles from /api/tmdb-titles, then search TMDB for the corrected title.
// No AI needed. See fuzzy.js for the matching rules.
const TITLE_DICT_LS_KEY = 'flickpick_title_dict_v1';
const TITLE_DICT_TTL = 7 * 24 * 60 * 60 * 1000;
let _titleDict = null;        // [{ title, norm, weight }]
let _titleDictPromise = null;

function _buildTitleDict(rows) {
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const title = rows[i] && rows[i][0];
    if (!title) continue;
    const norm = fuzzyNormalize(title);
    if (norm) out.push({ title, norm, weight: i + 1 });
  }
  return out;
}

function loadTitleDictionary() {
  if (_titleDict) return Promise.resolve(_titleDict);
  if (_titleDictPromise) return _titleDictPromise;
  _titleDictPromise = (async () => {
    try {
      const stored = JSON.parse(localStorage.getItem(TITLE_DICT_LS_KEY) || 'null');
      if (stored && Array.isArray(stored.titles) && stored.titles.length
          && Date.now() - stored.ts < TITLE_DICT_TTL) {
        _titleDict = _buildTitleDict(stored.titles);
        return _titleDict;
      }
    } catch {}
    try {
      const res = await fetch('/api/tmdb-titles');
      if (!res.ok) throw new Error(`status ${res.status}`);
      const data = await res.json();
      const rows = Array.isArray(data.titles) ? data.titles : [];
      if (rows.length) {
        _titleDict = _buildTitleDict(rows);
        try { localStorage.setItem(TITLE_DICT_LS_KEY, JSON.stringify({ titles: rows, ts: Date.now() })); } catch {}
        return _titleDict;
      }
    } catch (err) {
      console.warn('Title dictionary unavailable:', err.message);
    }
    _titleDictPromise = null; // allow a retry on the next search
    return [];
  })();
  return _titleDictPromise;
}

function _libraryTitleEntries() {
  const out = [];
  for (const list of ['want', 'seen', 'nope']) {
    for (const item of Object.values(state[list] || {})) {
      if (item && item.title) out.push({ title: item.title, weight: 0 });
    }
  }
  return out;
}

// Search TMDB for each corrected title and merge the results. If TMDB can't
// find a title that IS in the user's lists, fall back to the saved item.
async function _hitsForTitles(titles) {
  const perTitle = await Promise.all(titles.map(t => fetchTmdbExactHits(t)));
  const seenIds = new Set();
  const hits = [];
  perTitle.forEach((list, i) => {
    let found = list;
    if (found.length === 0) {
      const want = fuzzyNormalize(titles[i]);
      found = ['want', 'seen', 'nope']
        .flatMap(l => Object.values(state[l] || {}))
        .filter(item => fuzzyNormalize(item.title) === want);
    }
    for (const item of found) {
      if (!item || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      hits.push(item);
    }
  });
  return hits.slice(0, CHOOSER_INITIAL_COUNT);
}

// Last resort when the dictionary doesn't know the title: ask the AI what
// the user meant. One tiny call. Skipped for queries that read like a
// description ("spy shows") — those go to the thematic search instead.
async function aiCorrectTitle(query) {
  if (!hasAiKey() || looksLikeDescription(query)) return [];
  const prompt = `A user typed this into a movie/TV title search box: "${query}"
If it looks like a misspelled or half-remembered TITLE of a real movie or TV show, return the correct title(s).
If it is a description, genre or theme rather than a title, return an empty list.
Return ONLY JSON, no markdown: {"titles":["Exact Official Title"]}
At most 3 titles, most likely first.`;
  try {
    const data = await callAI({ tier: 'fast', max_tokens: 120, messages: [{ role: 'user', content: prompt }] });
    const parsed = parseClaudeJSON(data.content[0].text);
    const titles = Array.isArray(parsed?.titles) ? parsed.titles : [];
    return titles.filter(t => typeof t === 'string' && t.trim()).slice(0, 3);
  } catch (e) {
    return [];
  }
}

// Returns { hits, corrected } or null when the query doesn't look like a
// misspelled title.
async function findTypoHits(query) {
  if (typeof suggestTitles !== 'function') return null;
  // Don't hold a search hostage to a slow dictionary download.
  const dict = await Promise.race([
    loadTitleDictionary(),
    new Promise(resolve => setTimeout(() => resolve(_titleDict || []), 2500)),
  ]);
  let titles = suggestTitles(query, [..._libraryTitleEntries(), ...dict], 3);
  if (titles.length === 0) titles = await aiCorrectTitle(query);
  if (titles.length === 0) return null;
  const hits = await _hitsForTitles(titles);
  if (hits.length === 0) return null;
  return { hits, corrected: titles[0] };
}

function loadPosterFor(itemId, title, year) {
  fetchPoster(title, year).then(url => {
    // Fill rating slot — fetchPoster has populated ratingCache as a side effect.
    // Featured card uses parens; smaller cards use plain "87%".
    const ratingEl = document.querySelector(`[data-rating-id="${itemId}"]`);
    if (ratingEl) {
      const withParens = ratingEl.classList.contains('rating--featured') || ratingEl.classList.contains('rating--titled');
      loadRatingFor(itemId, title, year, { withParens });
    }
    if (!url) return;
    const el = document.querySelector(`[data-poster-id="${itemId}"]`);
    if (!el) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = title;
    const isFeatured = el.classList.contains('featured-poster-placeholder');
    img.className = isFeatured ? 'featured-poster' : 'similar-poster';
    if (!isFeatured) {
      img.style.cursor = 'pointer';
      // Copy data-action and data-id for delegated event handling
      if (el.dataset.action) img.setAttribute('data-action', el.dataset.action);
      if (el.dataset.id) img.setAttribute('data-id', el.dataset.id);
    }
    retryPosterLoad(img, title, year, 2);
    img.onload = () => {
      // Guard: element may have been removed by re-render during fetch
      if (el.parentNode) el.replaceWith(img);
    };
  });
}

function loadTrailerBtnFor(itemId, title, year) {
  fetchTmdbExtras(title, year).then(({ trailerKey }) => {
    if (!trailerKey) return;
    const el = document.querySelector(`[data-trailer-id="${itemId}"]`);
    if (el) el.style.display = '';
  });
}

// ─── TMDB EXTRAS (TRAILERS + PROVIDERS) ─────────────────────────────────────
const tmdbExtrasCache = {};

// localStorage persistence for tmdbExtrasCache (mirrors streamingCache).
// 7-day TTL is plenty for provider/trailer data, which changes slowly.
const TMDB_EXTRAS_CACHE_KEY = 'flickpick_tmdb_extras_cache';
const TMDB_EXTRAS_CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

(function loadTmdbExtrasCache() {
  try {
    const stored = JSON.parse(localStorage.getItem(TMDB_EXTRAS_CACHE_KEY) || '{}');
    const now = Date.now();
    for (const key in stored) {
      const entry = stored[key];
      if (entry && entry.data && now - entry.ts < TMDB_EXTRAS_CACHE_TTL) {
        tmdbExtrasCache[key] = entry.data;
      }
    }
  } catch (e) {}
})();

let _saveTmdbExtrasTimer = null;
function saveTmdbExtrasCache() {
  // Coalesce writes — many entries can arrive in quick succession.
  if (_saveTmdbExtrasTimer) return;
  _saveTmdbExtrasTimer = setTimeout(() => {
    _saveTmdbExtrasTimer = null;
    try {
      const wrapped = {};
      const ts = Date.now();
      for (const key in tmdbExtrasCache) {
        wrapped[key] = { data: tmdbExtrasCache[key], ts };
      }
      localStorage.setItem(TMDB_EXTRAS_CACHE_KEY, JSON.stringify(wrapped));
    } catch (e) {}
  }, 500);
}

// Throttle for TMDB extras requests — caps at 4 concurrent so we don't pummel
// the dev server / TMDB rate limits when the watchlist page loads ~65 rows.
function makeThrottle(maxConcurrent) {
  let active = 0;
  const queue = [];
  function tryRun() {
    while (active < maxConcurrent && queue.length > 0) {
      const { fn, resolve, reject } = queue.shift();
      active++;
      Promise.resolve().then(fn).then(resolve, reject).finally(() => {
        active--;
        tryRun();
      });
    }
  }
  return function throttle(fn) {
    return new Promise((resolve, reject) => {
      queue.push({ fn, resolve, reject });
      tryRun();
    });
  };
}
const _tmdbExtrasThrottle = makeThrottle(4);
const _streamingThrottle = makeThrottle(2);

async function fetchTmdbExtras(title, year) {
  const cacheKey = `${title}::${year || ''}`;
  if (tmdbExtrasCache[cacheKey]) return tmdbExtrasCache[cacheKey];

  // Ensure poster search has run (populates tmdbIdCache)
  await fetchPoster(title, year);
  const info = getTmdbInfo(title, year);
  if (!info) return { trailerKey: null, providers: [], watchLink: null };

  return _tmdbExtrasThrottle(async () => {
    // Re-check cache inside throttle — another waiter may have populated it.
    if (tmdbExtrasCache[cacheKey]) return tmdbExtrasCache[cacheKey];
    try {
      const res = await fetch(`/api/tmdb-details?id=${info.tmdbId}&type=${info.mediaType}`);
      const data = await res.json();

      let trailerKey = null;
      if (data.videos && data.videos.results) {
        const trailer = data.videos.results.find(v =>
          v.type === 'Trailer' && v.site === 'YouTube'
        ) || data.videos.results.find(v => v.site === 'YouTube');
        if (trailer) trailerKey = trailer.key;
      }

      let providers = [];
      let watchLink = null;
      if (data['watch/providers'] && data['watch/providers'].results) {
        const us = data['watch/providers'].results.US;
        if (us) {
          watchLink = us.link || null;
          if (us.flatrate) {
            providers = us.flatrate.map(p => ({
              name: p.provider_name,
              logo: `https://image.tmdb.org/t/p/w45${p.logo_path}`
            }));
          }
        }
      }

      const result = { trailerKey, providers, watchLink };
      tmdbExtrasCache[cacheKey] = result;
      saveTmdbExtrasCache();
      persistExtrasToState(title, year, providers, trailerKey);
      return result;
    } catch (err) {
      console.warn('TMDB extras fetch failed:', err.message);
      return { trailerKey: null, providers: [], watchLink: null };
    }
  });
}

// ─── STREAMING AVAILABILITY (DIRECT LINKS) ──────────────────────────────────
const streamingCache = {};
const STREAMING_CACHE_KEY = 'flickpick_streaming_cache';
const STREAMING_CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days

// Load persistent cache from localStorage on startup
(function loadStreamingCache() {
  try {
    const stored = localStorage.getItem(STREAMING_CACHE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      const now = Date.now();
      for (const key in parsed) {
        if (now - parsed[key].ts < STREAMING_CACHE_TTL) {
          streamingCache[key] = parsed[key];
        }
      }
    }
  } catch (e) {}
})();

function saveStreamingCache() {
  try { localStorage.setItem(STREAMING_CACHE_KEY, JSON.stringify(streamingCache)); } catch (e) {}
}

function checkStreamingBudget() {
  try {
    const stored = JSON.parse(localStorage.getItem('flickpick_streaming_budget') || '{}');
    const currentMonth = new Date().toISOString().slice(0, 7);
    if (stored.month !== currentMonth) return { month: currentMonth, count: 0 };
    return stored;
  } catch (e) { return { month: new Date().toISOString().slice(0, 7), count: 0 }; }
}

function incrementStreamingBudget() {
  const budget = checkStreamingBudget();
  budget.count++;
  localStorage.setItem('flickpick_streaming_budget', JSON.stringify(budget));
}

async function fetchStreamingLinks(title, year) {
  const cacheKey = `${title}::${year || ''}`;
  if (streamingCache[cacheKey] && streamingCache[cacheKey].data) {
    return streamingCache[cacheKey].data;
  }

  // Check budget
  const budget = checkStreamingBudget();
  if (budget.count >= 900) {
    console.warn('Streaming API monthly budget nearly exhausted, skipping');
    return null;
  }

  await fetchPoster(title, year);
  const info = getTmdbInfo(title, year);
  if (!info) return null;

  return _streamingThrottle(async () => {
    // Re-check cache inside throttle — another waiter may have populated it.
    if (streamingCache[cacheKey] && streamingCache[cacheKey].data !== undefined) {
      return streamingCache[cacheKey].data;
    }
    try {
      const res = await fetch(`/api/streaming?tmdbId=${info.tmdbId}&type=${info.mediaType}`);
      if (!res.ok) return null;
      const data = await res.json();

      const options = data.streamingOptions?.us || [];
      if (options.length === 0) {
        streamingCache[cacheKey] = { data: null, ts: Date.now() };
        saveStreamingCache();
        return null;
      }

      const typePriority = { subscription: 0, free: 1, addon: 2, rent: 3, buy: 4 };
      const byService = {};
      for (const opt of options) {
        const sid = opt.service.id;
        if (!byService[sid] || (typePriority[opt.type] || 99) < (typePriority[byService[sid].type] || 99)) {
          byService[sid] = opt;
        }
      }

      const result = Object.values(byService).map(opt => ({
        serviceId: opt.service.id,
        serviceName: opt.service.name,
        type: opt.type,
        link: opt.link,
        logoUrl: opt.service.imageSet?.darkThemeImage || null
      }));

      streamingCache[cacheKey] = { data: result, ts: Date.now() };
      saveStreamingCache();
      incrementStreamingBudget();
      return result;
    } catch (err) {
      console.warn('Streaming Availability fetch failed:', err.message);
      return null;
    }
  });
}

// ─── PROVIDER RENDERING ─────────────────────────────────────────────────────
const PROVIDER_ALIASES = {
  'amazon prime video': 'prime',
  'disney plus': 'disney',
  'disney+': 'disney',
  'hbo max': 'max',
  'paramount+': 'paramount',
  'paramount plus': 'paramount',
  'apple tv+': 'apple',
  'apple tv plus': 'apple',
  'peacock premium': 'peacock',
};

function renderProviders(providers, watchLink, streamingLinks) {
  // Build lookup: normalized name/alias → direct link
  const directLinks = {};
  if (streamingLinks) {
    for (const s of streamingLinks) {
      directLinks[s.serviceName.toLowerCase()] = s.link;
      directLinks[s.serviceId.toLowerCase()] = s.link;
    }
  }

  function findDirectLink(providerName) {
    const name = providerName.toLowerCase();
    if (directLinks[name]) return directLinks[name];
    const alias = PROVIDER_ALIASES[name];
    if (alias && directLinks[alias]) return directLinks[alias];
    return null;
  }

  let html = '<div class="watch-providers"><span class="providers-label">Watch on</span>';

  providers.forEach(p => {
    const href = findDirectLink(p.name) || watchLink || null;
    if (href) {
      html += `<a href="${href}" target="_blank" rel="noopener" class="provider-link" title="${p.name}">`;
      html += `<img class="provider-logo" src="${p.logo}" alt="${p.name}">`;
      html += `</a>`;
    } else {
      html += `<img class="provider-logo" src="${p.logo}" alt="${p.name}" title="${p.name}">`;
    }
  });

  // Render streaming services not in TMDB's list
  if (streamingLinks) {
    const tmdbNames = new Set(providers.map(p => p.name.toLowerCase()));
    const tmdbAliases = new Set();
    providers.forEach(p => {
      const alias = PROVIDER_ALIASES[p.name.toLowerCase()];
      if (alias) tmdbAliases.add(alias);
    });
    for (const s of streamingLinks) {
      if (!tmdbNames.has(s.serviceName.toLowerCase()) && !tmdbAliases.has(s.serviceId) && s.logoUrl) {
        html += `<a href="${s.link}" target="_blank" rel="noopener" class="provider-link" title="${s.serviceName}">`;
        html += `<img class="provider-logo" src="${s.logoUrl}" alt="${s.serviceName}">`;
        html += `</a>`;
      }
    }
  }

  html += '</div>';
  return html;
}

// ─── TRAILER MODAL ──────────────────────────────────────────────────────────
// Single persistent Escape handler — avoids listener accumulation
function _trailerEscHandler(e) {
  if (e.key === 'Escape') closeTrailerModal();
}

function openTrailerModal(youtubeKey) {
  closeTrailerModal(); // clean up any existing modal first

  const modal = document.createElement('div');
  modal.id = 'trailer-modal';
  modal.className = 'trailer-modal';
  modal.innerHTML = `
    <div class="trailer-modal-backdrop"></div>
    <div class="trailer-modal-content">
      <button class="trailer-modal-close" data-action="close-trailer">&times;</button>
      <iframe src="https://www.youtube.com/embed/${youtubeKey}?autoplay=1&rel=0"
        frameborder="0" allowfullscreen
        allow="autoplay; encrypted-media; picture-in-picture">
      </iframe>
    </div>
  `;
  document.body.appendChild(modal);
  modal.querySelector('.trailer-modal-backdrop').addEventListener('click', closeTrailerModal);
  document.addEventListener('keydown', _trailerEscHandler);
}

function closeTrailerModal() {
  const modal = document.getElementById('trailer-modal');
  if (modal) modal.remove();
  document.removeEventListener('keydown', _trailerEscHandler);
}

// ─── TRAILER MODE ───────────────────────────────────────────────────────────
// Auto-plays YouTube trailers from the user's lists. Uses the YT IFrame API
// so we get ENDED / error events for auto-advance. Errors and embed-disabled
// videos skip silently to the next item.
const trailerMode = {
  queue: [],            // upcoming items, each with .trailerKey resolved
  history: [],          // last ~30 played, used to avoid re-queueing
  current: null,        // currently-playing item (with .trailerKey)
  player: null,         // YT.Player instance
  playerReady: false,
  watchdogTimer: null,
  apiLoadPromise: null, // memoized YT API loader
  active: false,
  failedKeys: new Set(),
  consecutiveErrors: 0, // shutdown after 5 in a row
  firstPlayDone: false  // tracks whether mobile-autoplay unlock has been resolved
};
const TM_QUEUE_TARGET = 12;
const TM_REFILL_THRESHOLD = 3;
const TM_WATCHDOG_MS = 6000;
const TM_MAX_CONSECUTIVE_ERRORS = 5;
const TM_WATCHLIST_ONLY_KEY = 'flickpick_tm_watchlist_only';

function isTrailerWatchlistOnly() {
  const el = document.getElementById('tm-watchlist-only');
  if (el) return el.checked;
  try { return localStorage.getItem(TM_WATCHLIST_ONLY_KEY) === '1'; } catch (e) { return false; }
}

function initTrailerSourceToggle() {
  const el = document.getElementById('tm-watchlist-only');
  if (!el) return;
  try { el.checked = localStorage.getItem(TM_WATCHLIST_ONLY_KEY) === '1'; } catch (e) {}
  el.addEventListener('change', () => {
    try { localStorage.setItem(TM_WATCHLIST_ONLY_KEY, el.checked ? '1' : '0'); } catch (e) {}
  });
}

function loadYouTubeAPI() {
  if (trailerMode.apiLoadPromise) return trailerMode.apiLoadPromise;
  trailerMode.apiLoadPromise = new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) return resolve(window.YT);
    const prevHook = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevHook === 'function') { try { prevHook(); } catch (e) {} }
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = () => reject(new Error('Failed to load YouTube IFrame API'));
    document.head.appendChild(tag);
  });
  return trailerMode.apiLoadPromise;
}

// Pull all candidate items from the three sources into a single shuffled list.
// Skips items that are already seen / noped / queued / played, and items we
// already know have no trailer (hasTrailer === false from prior fetches).
function buildTrailerQueue(targetSize = TM_QUEUE_TARGET) {
  const watchlistOnly = isTrailerWatchlistOnly();
  const sources = watchlistOnly
    ? [Object.values(state.want)]
    : [
        Object.values(state.want),
        (recsCarousels.loved && recsCarousels.loved.state.pool) || []
      ];
  const inUse = new Set();
  for (const it of trailerMode.queue) inUse.add(it.id);
  for (const it of trailerMode.history) if (it) inUse.add(it.id);
  if (trailerMode.current) inUse.add(trailerMode.current.id);

  const seen = new Set();
  const candidates = [];
  for (const arr of sources) {
    for (const item of arr) {
      if (!item || !item.id) continue;
      if (seen.has(item.id) || inUse.has(item.id)) continue;
      if (state.seen[item.id] || state.nope[item.id]) continue;
      if (item.hasTrailer === false) continue;
      seen.add(item.id);
      candidates.push(item);
    }
  }

  // Fisher–Yates shuffle, then trim
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, targetSize);
}

// Resolve trailer keys for a batch of items. Returns a promise that resolves
// when AT LEAST ONE item has a key (so the user starts faster). Items
// continue resolving in the background; null-keyed items are dropped.
function resolveTrailerKeys(items) {
  return new Promise((resolve) => {
    if (items.length === 0) { resolve([]); return; }
    const resolved = [];
    let firstResolveFired = false;
    let pending = items.length;
    items.forEach(item => {
      fetchTmdbExtras(item.title, item.year).then(({ trailerKey }) => {
        pending--;
        if (trailerKey && !trailerMode.failedKeys.has(trailerKey)) {
          resolved.push({ ...item, trailerKey });
          if (!firstResolveFired) {
            firstResolveFired = true;
            // Yield a tick so a couple more can land for a fuller queue
            setTimeout(() => resolve(resolved.slice()), 250);
          }
        }
        if (pending === 0 && !firstResolveFired) resolve(resolved);
      }).catch(() => {
        pending--;
        if (pending === 0 && !firstResolveFired) resolve(resolved);
      });
    });
  });
}

function tmHasAnyCandidates() {
  return Object.keys(state.want).length > 0
    || ((recsCarousels.loved && recsCarousels.loved.state.pool && recsCarousels.loved.state.pool.length) > 0);
}

// Show or hide the whole trailer-mode-section based on whether there's
// anything to play. Called after discover renders. Also respects the
// discover-page sub-state — if the carousels are hidden (because the user
// drilled into a featured card), the trailer section hides too.
function updateTrailerModeVisibility() {
  const sec = document.getElementById('trailer-mode-section');
  if (!sec) return;
  const carousels = document.getElementById('discover-carousels');
  const carouselsHidden = carousels && carousels.style.display === 'none';
  sec.style.display = (!carouselsHidden && tmHasAnyCandidates()) ? 'block' : 'none';
}

// Force-hide the section AND stop any active playback. Call alongside
// document.getElementById('discover-carousels').style.display = 'none' so
// audio doesn't keep playing under a featured card.
function hideTrailerModeSection() {
  const sec = document.getElementById('trailer-mode-section');
  if (sec) sec.style.display = 'none';
  if (trailerMode.active) closeTrailerMode();
}

async function startTrailerMode() {
  const idleMsg = document.getElementById('tm-idle-msg');
  if (idleMsg) idleMsg.textContent = 'Loading trailers…';

  const candidates = buildTrailerQueue();
  if (candidates.length === 0) {
    if (idleMsg) {
      idleMsg.textContent = isTrailerWatchlistOnly()
        ? 'Your Watchlist is empty. Add shows or turn off Watchlist only.'
        : 'Add shows to your Watchlist or rate some loved to use trailer mode.';
    }
    return;
  }

  let resolved = [];
  try {
    resolved = await resolveTrailerKeys(candidates);
  } catch (e) {
    console.error('Trailer key resolution failed:', e);
  }

  if (resolved.length === 0) {
    if (idleMsg) idleMsg.textContent = 'Couldn’t find playable trailers right now. Try again later.';
    return;
  }

  trailerMode.queue = resolved;
  trailerMode.history = [];
  trailerMode.failedKeys = new Set();
  trailerMode.consecutiveErrors = 0;
  trailerMode.firstPlayDone = false;
  trailerMode.active = true;

  document.getElementById('tm-idle').style.display = 'none';
  document.getElementById('tm-active').style.display = 'block';
  if (idleMsg) idleMsg.textContent = '';

  const first = trailerMode.queue.shift();
  trailerMode.current = first;
  renderNowPlayingCard(first);
  renderUpNextCard(trailerMode.queue[0] || null);

  try {
    await initTrailerPlayer(first.trailerKey);
  } catch (e) {
    console.error('Trailer player init failed:', e);
    closeTrailerMode();
    if (idleMsg) idleMsg.textContent = 'Couldn’t start the player. Check your network and try again.';
  }
}

function initTrailerPlayer(firstKey) {
  return new Promise(async (resolve, reject) => {
    try {
      await loadYouTubeAPI();
    } catch (e) {
      reject(e);
      return;
    }
    try {
      trailerMode.player = new YT.Player('trailer-mode-iframe-host', {
        height: '100%',
        width: '100%',
        videoId: firstKey,
        playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onReady: () => {
            trailerMode.playerReady = true;
            armWatchdog();
            resolve();
          },
          onStateChange: handlePlayerStateChange,
          onError: handlePlayerError
        }
      });
    } catch (e) {
      reject(e);
    }
  });
}

function handlePlayerStateChange(e) {
  if (!window.YT) return;
  if (e.data === YT.PlayerState.PLAYING) {
    clearWatchdog();
    trailerMode.consecutiveErrors = 0;
    trailerMode.firstPlayDone = true;
    const overlay = document.getElementById('tm-unmute-overlay');
    if (overlay && trailerMode.player && !trailerMode.player.isMuted()) overlay.style.display = 'none';
  } else if (e.data === YT.PlayerState.ENDED) {
    advanceQueue('ended');
  }
}

function handlePlayerError(_e) {
  if (trailerMode.current && trailerMode.current.trailerKey) {
    trailerMode.failedKeys.add(trailerMode.current.trailerKey);
  }
  trailerMode.consecutiveErrors++;
  if (trailerMode.consecutiveErrors >= TM_MAX_CONSECUTIVE_ERRORS) {
    closeTrailerMode();
    showToast('Couldn’t load trailers from your lists right now.');
    return;
  }
  advanceQueue('error');
}

function armWatchdog() {
  clearWatchdog();
  trailerMode.watchdogTimer = setTimeout(() => {
    // If the very first video never started, try a muted-fallback before skipping.
    // Subsequent stuck videos are silent skips.
    if (!trailerMode.firstPlayDone && trailerMode.player && trailerMode.player.mute) {
      try {
        trailerMode.player.mute();
        trailerMode.player.playVideo();
        const overlay = document.getElementById('tm-unmute-overlay');
        if (overlay) overlay.style.display = 'block';
        trailerMode.firstPlayDone = true; // don't loop the fallback
        // Re-arm with a shorter timeout in case mute also fails
        trailerMode.watchdogTimer = setTimeout(() => advanceQueue('watchdog'), 4000);
        return;
      } catch (_e) {}
    }
    if (trailerMode.current && trailerMode.current.trailerKey) {
      trailerMode.failedKeys.add(trailerMode.current.trailerKey);
    }
    trailerMode.consecutiveErrors++;
    if (trailerMode.consecutiveErrors >= TM_MAX_CONSECUTIVE_ERRORS) {
      closeTrailerMode();
      return;
    }
    advanceQueue('watchdog');
  }, TM_WATCHDOG_MS);
}

function clearWatchdog() {
  if (trailerMode.watchdogTimer) {
    clearTimeout(trailerMode.watchdogTimer);
    trailerMode.watchdogTimer = null;
  }
}

function advanceQueue(_reason) {
  if (!trailerMode.active) return;
  clearWatchdog();
  if (trailerMode.current) {
    trailerMode.history.push(trailerMode.current);
    if (trailerMode.history.length > 30) trailerMode.history.shift();
  }
  if (trailerMode.queue.length < TM_REFILL_THRESHOLD) refillQueueAsync();

  const next = trailerMode.queue.shift();
  if (!next) {
    closeTrailerMode();
    const idleMsg = document.getElementById('tm-idle-msg');
    if (idleMsg) idleMsg.textContent = 'You’ve cleared the queue! Add more shows or come back later.';
    return;
  }
  trailerMode.current = next;
  renderNowPlayingCard(next);
  renderUpNextCard(trailerMode.queue[0] || null);
  if (trailerMode.player && trailerMode.playerReady) {
    try {
      trailerMode.player.loadVideoById(next.trailerKey);
      armWatchdog();
    } catch (e) {
      console.error('loadVideoById failed:', e);
      handlePlayerError(e);
    }
  }
}

function refillQueueAsync() {
  const candidates = buildTrailerQueue(8);
  if (candidates.length === 0) return;
  resolveTrailerKeys(candidates).then(resolved => {
    // Avoid duplicating ids that may have landed in the queue meanwhile
    const inQueue = new Set(trailerMode.queue.map(i => i.id));
    for (const item of resolved) {
      if (!inQueue.has(item.id)) trailerMode.queue.push(item);
    }
  }).catch(() => {});
}

function renderNowPlayingCard(item) {
  const el = document.getElementById('tm-now-playing');
  if (!el || !item) return;
  el.innerHTML = `
    <div class="tm-card-poster-placeholder" data-tm-poster="${item.id}">${item.emoji || genreEmoji(item.genres || '')}</div>
    <div class="tm-card-info">
      <div class="tm-card-caption">Now Playing</div>
      <div class="tm-card-title">${item.title}</div>
      <div class="tm-card-meta">${item.year || ''}${item.type ? ' · ' + item.type : ''}</div>
    </div>
  `;
  fetchPoster(item.title, item.year).then(url => {
    if (!url) return;
    const slot = document.querySelector(`[data-tm-poster="${item.id}"]`);
    if (!slot) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = item.title;
    img.className = 'tm-card-poster';
    img.onload = () => { if (slot.parentNode) slot.replaceWith(img); };
  });
}

function renderUpNextCard(item) {
  const el = document.getElementById('tm-up-next');
  if (!el) return;
  if (!item) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div class="tm-card-poster-placeholder" data-tm-up-poster="${item.id}">${item.emoji || genreEmoji(item.genres || '')}</div>
    <div class="tm-card-info">
      <div class="tm-card-caption">Up Next</div>
      <div class="tm-card-title">${item.title}</div>
      <div class="tm-card-meta">${item.year || ''}${item.type ? ' · ' + item.type : ''}</div>
    </div>
  `;
  fetchPoster(item.title, item.year).then(url => {
    if (!url) return;
    const slot = document.querySelector(`[data-tm-up-poster="${item.id}"]`);
    if (!slot) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = item.title;
    img.className = 'tm-card-poster';
    img.onload = () => { if (slot.parentNode) slot.replaceWith(img); };
  });
}

function tmUnmute() {
  if (trailerMode.player && trailerMode.player.unMute) {
    try { trailerMode.player.unMute(); } catch (_e) {}
  }
  const overlay = document.getElementById('tm-unmute-overlay');
  if (overlay) overlay.style.display = 'none';
}

function closeTrailerMode() {
  clearWatchdog();
  if (trailerMode.player && trailerMode.player.destroy) {
    try { trailerMode.player.destroy(); } catch (_e) {}
  }
  // Restore the host div so a fresh YT.Player can take it next time.
  const wrap = document.querySelector('.tm-player-wrap');
  if (wrap && !document.getElementById('trailer-mode-iframe-host')) {
    const host = document.createElement('div');
    host.id = 'trailer-mode-iframe-host';
    wrap.insertBefore(host, wrap.firstChild);
  }
  trailerMode.player = null;
  trailerMode.playerReady = false;
  trailerMode.current = null;
  trailerMode.queue = [];
  trailerMode.history = [];
  trailerMode.failedKeys = new Set();
  trailerMode.consecutiveErrors = 0;
  trailerMode.active = false;

  const active = document.getElementById('tm-active');
  const idle = document.getElementById('tm-idle');
  const overlay = document.getElementById('tm-unmute-overlay');
  if (active) active.style.display = 'none';
  if (idle) idle.style.display = 'flex';
  if (overlay) overlay.style.display = 'none';
}

// Pause when the tab is hidden; resume requires manual action.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && trailerMode.active && trailerMode.player && trailerMode.player.pauseVideo) {
    try { trailerMode.player.pauseVideo(); } catch (_e) {}
  }
});

function playTrailer(title, year, btn) {
  if (btn) btn.textContent = '⏳';
  fetchTmdbExtras(title, year).then(({ trailerKey }) => {
    if (trailerKey) {
      openTrailerModal(trailerKey);
    }
    if (btn) btn.textContent = '▶ Trailer';
  });
}

function loadFeaturedExtras(title, year) {
  Promise.all([
    fetchTmdbExtras(title, year),
    fetchStreamingLinks(title, year)
  ]).then(([{ trailerKey, providers, watchLink }, streamingLinks]) => {
    if (!trailerKey && providers.length === 0 && !streamingLinks) return;

    const actionsEl = document.querySelector('#featured-card .featured-actions');
    if (!actionsEl) return;

    let html = '<div class="featured-extras">';
    if (trailerKey) {
      html += `<button class="trailer-btn" data-action="open-trailer" data-key="${trailerKey}">&#9654; Watch Trailer</button>`;
    }
    if (providers.length > 0 || streamingLinks) {
      html += renderProviders(providers, watchLink, streamingLinks);
    }
    html += '</div>';

    actionsEl.insertAdjacentHTML('beforebegin', html);
  });
}

// A SHORT "don't suggest these" list for AI prompts. It used to be the whole
// library — with 1,000+ tagged shows that made every AI call enormous and
// slow (30 seconds or more). Duplicates are filtered in the app anyway, so
// the AI only needs a sample: the most recently tagged titles.
const AI_EXCLUDE_MAX = 60;
function getExclusionList() {
  const recent = [...Object.values(state.seen), ...Object.values(state.want), ...Object.values(state.nope)]
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
    .slice(0, AI_EXCLUDE_MAX)
    .map(i => i.title);
  if (recent.length === 0) return '';
  const list = recent.map(t => `- ${t}`).join('\n');
  return `\n\nThe user has already watched or saved a LOT, including most obvious picks — favour strong, less obvious titles. Do NOT include any of these:\n${list}`;
}

// Give up on a slow AI answer rather than leave loading cards spinning.
const AI_SIMILAR_TIMEOUT_MS = 12000;
function callAIWithTimeout(opts, ms = AI_SIMILAR_TIMEOUT_MS) {
  return Promise.race([
    callAI(opts),
    new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('AI took too long'), { code: 'AI_TIMEOUT' })), ms)),
  ]);
}

function getShownExclusion() {
  const titles = new Set();
  for (const id of shownIds) {
    const item = getStoredItem(id);
    if (item) titles.add(item.title);
  }
  for (const item of suggestionPool) {
    titles.add(item.title);
  }
  if (currentFeatured) titles.add(currentFeatured.title);
  if (titles.size === 0) return '';
  const list = [...titles].map(t => `- ${t}`).join('\n');
  return `\n\nAlso do NOT include these already-shown titles:\n${list}`;
}

function filterResults(items) {
  return State.filterOutKnown(items);
}

// ─── USER FILTER SETTINGS ───────────────────────────────────────────────────
// Curated list of TMDB provider names. The strings here MUST match TMDB's
// `provider_name` exactly so the matching filter compares like-for-like.
const CURATED_PROVIDERS = [
  'Netflix',
  'Hulu',
  'Disney Plus',
  'HBO Max',
  'Max',
  'Amazon Prime Video',
  'Apple TV Plus',
  'Paramount Plus',
  'Peacock',
  'Showtime',
  'Starz',
  'Crunchyroll',
];

function _settings() { return state.settings || {}; }

// TMDB keeps renaming services ("Paramount Plus" became "Paramount Plus
// Premium" / "Paramount Plus Essential", "Apple TV Plus" became "Apple TV",
// "Max" went back to "HBO Max", "Peacock" is "Peacock Premium"…). Comparing
// names exactly meant a picked service silently matched nothing. Each chip
// in Settings now matches a FAMILY of TMDB names instead.
// (Keep in sync with PROVIDER_FAMILIES in api/tmdb-on-my-services.js.)
const PROVIDER_FAMILIES = {
  'Netflix': /^netflix/i,
  'Hulu': /^hulu/i,
  'Disney Plus': /^disney\s?(plus|\+)/i,
  'HBO Max': /^(hbo\s)?max\b/i,
  'Max': /^(hbo\s)?max\b/i,
  'Amazon Prime Video': /^amazon prime video/i,
  'Apple TV Plus': /^apple tv(\s?(plus|\+))?$/i,
  'Paramount Plus': /^paramount\s?(plus|\+)/i,
  'Peacock': /^peacock/i,
  'Showtime': /showtime|^paramount\s?(plus|\+) premium/i,
  'Starz': /^starz/i,
  'Crunchyroll': /^crunchyroll/i,
};

function providerMatchesChip(chipName, tmdbName) {
  if (!chipName || !tmdbName) return false;
  if (chipName === tmdbName) return true;
  const re = PROVIDER_FAMILIES[chipName];
  return re ? re.test(tmdbName) : false;
}

// True if any of a show's providers belongs to any service the user picked.
function onAnyOfMyProviders(providerNames, myProviders) {
  return myProviders.some(chip => providerNames.some(p => providerMatchesChip(chip, p)));
}

// Synchronous filter checks (year, language) — data already on the item, no
// network needed.
function passesSyncFilters(item) {
  const s = _settings();

  if (s.ageLimit && item.year) {
    const yr = parseInt(item.year, 10);
    if (!isNaN(yr)) {
      const cutoff = new Date().getFullYear() - s.ageLimit + 1;
      if (yr < cutoff) return false;
    }
  }

  if (s.englishOnly) {
    const lang = (item.language || '').toLowerCase();
    if (lang && lang !== 'en') return false;
    // If language is missing, give the benefit of the doubt — passes the sync
    // gate. The async pass won't recheck (language is sync-only), so unknown-
    // language items stay visible. Acceptable trade-off.
  }

  return true;
}

// Async filter checks (providers, trailer, rating). Reads from item-level
// persisted data first (sync, instant on reload), falls back to in-memory
// extras cache, and finally returns true ("innocent until proven guilty") if
// we have no data yet — kickAsyncFilterCheck removes those items once data
// lands.
function passesAsyncFilters(item) {
  const s = _settings();
  const ratingActive = s.minRating > 0;
  const otherActive = s.hideNoProviders || s.hideNoTrailer || (s.onlyMyProviders && s.myProviders.length);
  if (!ratingActive && !otherActive) return true;

  // Rating gate (discovery filter — saved-list filters don't apply this).
  if (ratingActive) {
    const r = getItemTmdbRating(item);
    // -1 sentinel means we have no rating yet — innocent until proven guilty.
    if (r >= 0 && r < s.minRating) return false;
  }

  if (!otherActive) return true;

  const providers = getItemProviders(item);
  const hasTrailer = getItemHasTrailer(item);
  if (providers === null || hasTrailer === null) return true; // unknown — innocent

  if (s.hideNoTrailer && !hasTrailer) return false;
  if (s.hideNoProviders && providers.length === 0) return false;
  if (s.onlyMyProviders && s.myProviders && s.myProviders.length > 0) {
    if (!onAnyOfMyProviders(providers, s.myProviders)) return false;
  }
  return true;
}

function passesFilters(item) {
  return passesSyncFilters(item) && passesAsyncFilters(item);
}

// True if any async filter is enabled; when this is true we should kick the
// extras fetch to enable the second-pass check.
function anyAsyncFilterActive() {
  const s = _settings();
  return s.hideNoProviders || s.hideNoTrailer || s.minRating > 0 || (s.onlyMyProviders && s.myProviders && s.myProviders.length > 0);
}

// Watchlist-only filter: only the "can I actually watch this right now?"
// settings — provider availability and provider-match. Age, language, and
// trailer filters are discovery-time only; they shouldn't hide items the user
// has deliberately saved.
function passesWatchlistFilters(item) {
  const s = _settings();
  const wantsProviderCheck = s.hideNoProviders || (s.onlyMyProviders && s.myProviders && s.myProviders.length > 0);
  if (!wantsProviderCheck) return true;
  const providers = getItemProviders(item);
  if (providers === null) return true; // unknown — innocent until proven guilty
  if (s.hideNoProviders && providers.length === 0) return false;
  if (s.onlyMyProviders && s.myProviders && s.myProviders.length > 0) {
    if (!onAnyOfMyProviders(providers, s.myProviders)) return false;
  }
  return true;
}

function anyWatchlistFilterActive() {
  const s = _settings();
  return s.hideNoProviders || (s.onlyMyProviders && s.myProviders && s.myProviders.length > 0);
}

// Lazy-then-hide kick scoped to watchlist surfaces — only fires when a
// watchlist-relevant filter is active.
function kickWatchlistFilterCheck(item, surfaceCallback) {
  if (!anyWatchlistFilterActive()) return;
  const cacheKey = `${item.title}::${item.year || ''}`;
  if (tmdbExtrasCache[cacheKey]) return;
  fetchTmdbExtras(item.title, item.year).then(() => {
    if (!passesWatchlistFilters(item) && typeof surfaceCallback === 'function') {
      surfaceCallback();
    }
  });
}

// Debounce wrappers — when many extras resolve in quick succession (typical
// on first watchlist load), we'd otherwise re-render the whole list once per
// resolution and the user sees aggressive flicker. Coalesce to one render
// per ~300ms.
function _debounce(fn, ms) {
  let timer = null;
  return function debounced() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; fn(); }, ms);
  };
}
const debouncedFilterWatchlist = _debounce(() => {
  // Only re-render if the watchlist page is actually visible.
  if (document.getElementById('page-watchlist')?.classList.contains('active')) {
    filterWatchlist();
  }
}, 300);
const debouncedRenderWatchlistCarousel = _debounce(() => {
  // Always re-check: the row hides itself when the watchlist is empty, and
  // has to come back when the first show is added.
  renderWatchlistCarousel();
}, 300);

// Per-recs-carousel debouncer (each key keeps its own timer).
const _recsDebouncers = {};
function debouncedDisplayRecsCarousel(key) {
  if (!_recsDebouncers[key]) {
    _recsDebouncers[key] = _debounce(() => displayRecsCarousel(key), 300);
  }
  _recsDebouncers[key]();
}
const debouncedDisplaySuggestionPage = _debounce(() => {
  if (currentFeatured && document.getElementById('featured-section')?.style.display !== 'none') {
    displaySuggestionPage(suggestionPageIdx || 0);
  }
}, 300);
const debouncedRenderChooser = _debounce(() => {
  if (document.getElementById('search-chooser-section')?.style.display !== 'none') {
    renderChooser();
  }
}, 300);

// Lazy-then-hide: when an async filter is on, kick the data fetches for each
// rendered candidate. Once they resolve, re-evaluate the filter; if the item
// now fails, surfaceCallback re-renders the surface to drop it.
// Already-cached items resolve synchronously.
function kickAsyncFilterCheck(item, surfaceCallback) {
  if (!anyAsyncFilterActive()) return;
  const cacheKey = `${item.title}::${item.year || ''}`;
  const s = _settings();
  const needsExtras = (s.hideNoProviders || s.hideNoTrailer || (s.onlyMyProviders && s.myProviders.length))
                      && !tmdbExtrasCache[cacheKey];
  const needsRating = s.minRating > 0
                      && getItemTmdbRating(item) < 0
                      && ratingCache[cacheKey] === undefined;

  if (!needsExtras && !needsRating) return;

  const tasks = [];
  if (needsExtras) tasks.push(fetchTmdbExtras(item.title, item.year));
  // fetchPoster populates ratingCache as a side-effect; cheap if cached.
  if (needsRating) tasks.push(fetchPoster(item.title, item.year));

  Promise.all(tasks).then(() => {
    if (!passesAsyncFilters(item) && typeof surfaceCallback === 'function') {
      surfaceCallback();
    }
  });
}

// ─── DECIDE, THEN DISPLAY ───────────────────────────────────────────────────
// With a streaming/trailer/rating filter on, whether a show may be displayed
// isn't known until its details come back. Showing it first and yanking it
// a second later makes rows flicker. Instead a show is only displayed once
// its "verdict" is in; until then its slot is a loading card.
const _verdictTried = new Set();   // cacheKeys whose lookups finished (even if they failed)
const _verdictPending = new Map(); // cacheKey → Promise

function filterVerdictReady(item) {
  if (!anyAsyncFilterActive()) return true;
  const cacheKey = `${item.title}::${item.year || ''}`;
  if (_verdictTried.has(cacheKey)) return true; // looked it up; go with what we have
  const s = _settings();
  const needsExtras = s.hideNoProviders || s.hideNoTrailer || (s.onlyMyProviders && s.myProviders && s.myProviders.length);
  if (needsExtras && (getItemProviders(item) === null || getItemHasTrailer(item) === null)) return false;
  if (s.minRating > 0 && getItemTmdbRating(item) < 0 && ratingCache[cacheKey] === undefined) return false;
  return true;
}

// Fetch whatever a show's verdict needs. Resolves when the answer is in.
function ensureFilterVerdict(item, onDecided) {
  if (filterVerdictReady(item)) return Promise.resolve();
  const cacheKey = `${item.title}::${item.year || ''}`;
  let pending = _verdictPending.get(cacheKey);
  if (!pending) {
    const s = _settings();
    const tasks = [fetchPoster(item.title, item.year)];
    if (s.hideNoProviders || s.hideNoTrailer || (s.onlyMyProviders && s.myProviders && s.myProviders.length)) {
      tasks.push(fetchTmdbExtras(item.title, item.year));
    }
    pending = Promise.all(tasks).catch(() => {}).then(() => {
      _verdictTried.add(cacheKey);
      _verdictPending.delete(cacheKey);
    });
    _verdictPending.set(cacheKey, pending);
  }
  if (typeof onDecided === 'function') pending.then(onDecided);
  return pending;
}

// Re-render visible discovery surfaces in place — used when filters change so
// pools get re-evaluated against the new settings without re-fetching.
function refreshDiscoverFilters() {
  // Recs carousels (discover page). Filters changed, so what's shown and in
  // what order is decided afresh.
  for (const key of Object.keys(recsCarousels)) {
    _recs(key).state.frozen = [];
    if (document.getElementById(_recs(key).sectionId)?.style.display !== 'none') {
      displayRecsCarousel(key);
    }
  }
  // Shared "We Both Wanna Watch" row.
  if (document.getElementById('together-carousel')?.style.display !== 'none') {
    displayTogetherCarousel();
  }
  // Watchlist carousel (discover page) — provider filters apply here too.
  const wlSection = document.getElementById('watchlist-carousel');
  if (wlSection && wlSection.style.display !== 'none') {
    renderWatchlistCarousel();
  }
  // Similar grid (a featured card is showing)
  if (currentFeatured && document.getElementById('featured-section')?.style.display !== 'none') {
    displaySuggestionPage(suggestionPageIdx || 0);
  }
  // Chooser (a search is open)
  if (document.getElementById('search-chooser-section')?.style.display !== 'none') {
    renderChooser();
  }
  // Watchlist page (full list view) — only re-render if it's the active page.
  if (document.getElementById('page-watchlist')?.classList.contains('active')) {
    filterWatchlist();
  }
}

// ─── DISCOVER CAROUSELS ─────────────────────────────────────────────────────
const CAROUSEL_PAGE = 4;
const CAROUSEL_PAGE_MOBILE = 3;
const carouselState = {
  watchlist: { page: 0 },
  loved: { page: 0, items: [] },
  together: { page: 0 },
  inbox: { page: 0 },
  watching: { page: 0 },
};

// Recommendation-carousel constants — shared across all instances.
const RECS_TARGET_POOL = 20;            // keep this many available items in the pool
const RECS_AI_BATCH_SIZE = 12;          // shows requested per AI call (one call, many picks)
const RECS_MAX_CONSECUTIVE_FAILS = 2;   // give up the AI pump after this many batches in a row add nothing
const RECS_MAX_TOTAL_FETCHES = 8;       // hard cap on AI batches per session per row
const RECS_PAGES_AHEAD = 3;             // keep this many pages ready beyond the one on screen
const RECS_MORE_SEEDS = 6;              // seeds asked about per "get more" round
const RECS_MAX_DRY_ROUNDS = 3;          // stop digging after this many rounds in a row find nothing new
const SERVICES_MAX_PAGES = 5;           // how deep to page each streaming service's catalogue
const RECS_AI_SEED_SAMPLE = 20;         // how many of the user's titles we describe their taste with
const RECS_AI_EXCLUDE_MAX = 60;         // cap on the "don't suggest" list sent to the AI
const RECS_CACHE_LS_KEY = 'flickpick_recs_cache_v2';
const RECS_CACHE_TTL = 3 * 24 * 60 * 60 * 1000;
const RECS_CACHE_MAX_ITEMS = 160;
const RECS_TMDB_LOVED_SEEDS = 8;        // most-recent ❤️ shows we ask TMDB about
const RECS_TMDB_WANT_SEEDS = 6;         // most-recent watchlist shows we ask TMDB about
const RECS_SEED_TIMEOUT_MS = 15000;     // stop waiting on the movie database after this long
const RECS_PRIME_TIMEOUT_MS = 3000;     // longest the first paint waits for new releases / my-services picks
const RECS_SLOW_MS = 6000;              // after this long, loading cards say it's running slow
const RECS_TMDB_RECS_PER_ITEM = 20;     // TMDB returns up to this many recs per seed item

// Each entry drives one TMDB-seeded / Claude-fallback recommendation row on
// the discover page. Add a new key here + a matching <div class="carousel-section">
// in index.html and you've got a new "Based On Your X" row.
const recsCarousels = {
  // ONE "Picked For You" row, seeded by both what the user loved (❤️ in Seen)
  // and what's on their watchlist. (These used to be two separate rows; the
  // internal key stays 'loved' so saved row caches keep working.)
  loved: {
    label: 'Picked For You',
    sectionId: 'loved-carousel',
    trackId: 'loved-car-track',
    prevId: 'loved-car-prev',
    nextId: 'loved-car-next',
    getSeedItems: () => [
      ...Object.values(state.seen).filter(i => i.rating === 'loved'),
      ...Object.values(state.want),
    ],
    // Which seeds to ask TMDB about: the most recent of each kind, so neither
    // a long watchlist nor a long loved list crowds the other out.
    getTmdbSeeds: () => {
      const recent = (a, b) => (b.addedAt || 0) - (a.addedAt || 0);
      const loved = Object.values(state.seen).filter(i => i.rating === 'loved').sort(recent).slice(0, RECS_TMDB_LOVED_SEEDS);
      const want = Object.values(state.want).sort(recent).slice(0, RECS_TMDB_WANT_SEEDS);
      return [...loved, ...want];
    },
    // How the user's taste is described to the AI.
    tasteText: () => {
      const recent = (a, b) => (b.addedAt || 0) - (a.addedAt || 0);
      const fmt = (i) => `"${i.title}" (${i.type}, ${i.year})`;
      const sample = (items, n) => {
        const sorted = items.slice().sort(recent);
        const half = Math.ceil(n / 2);
        return [...sorted.slice(0, half), ...shuffleArray(sorted.slice(half)).slice(0, n - half)].map(fmt).join(', ');
      };
      const loved = sample(Object.values(state.seen).filter(i => i.rating === 'loved'), 14);
      const want = sample(Object.values(state.want), 8);
      return [
        loved ? `The user LOVED: ${loved}` : '',
        want ? `On their watchlist (wants to watch): ${want}` : '',
      ].filter(Boolean).join('\n');
    },
    emptyHTML: `<div style="grid-column:1/-1;text-align:center;padding:32px 16px;color:var(--muted)">
      <div style="font-size:1.5rem;margin-bottom:8px">❤️</div>
      <div>Rate shows in your <strong>Seen</strong> list with ❤️, or add some to your <strong>Watchlist</strong>, to get picks here.</div>
    </div>`,
    exhaustedMessage: 'No more fresh picks right now — rate more shows ❤️ or add to your Watchlist for new ones.',
    state: { restored: false, pool: [], tmdbQueue: [], inFlight: 0, seeding: 0, busySince: 0, allFetchedIds: new Set(), queriedSeeds: new Set(), rejectedTitles: [], seedToken: 0, consecutiveFails: 0, totalFetches: 0 },
  },
};

function _recs(key) { return recsCarousels[key]; }

function getCarouselPageSize() {
  return window.innerWidth <= 768 ? CAROUSEL_PAGE_MOBILE : CAROUSEL_PAGE;
}

function renderCarouselItem(item, showActions) {
  registerItem(item);
  const emoji = item.emoji || genreEmoji(item.genres || '');
  const safeTitle = item.title.replace(/"/g, '&quot;');

  let actionsHtml = '';
  if (showActions && item.id) {
    const seenActive = state.seen[item.id] ? 'active' : '';
    const wantActive = state.want[item.id] ? 'active' : '';
    const nopeActive = state.nope[item.id] ? 'active' : '';
    actionsHtml = `
      <div class="carousel-item-trailer" data-trailer-id="${item.id}" style="display:none">
        <button class="mini-trailer-btn" data-action="play-trailer" data-id="${item.id}">&#9654; Trailer</button>
      </div>
      <div class="carousel-item-actions">
        <button class="mini-btn mini-seen ${seenActive}" data-action="toggle-seen" data-id="${item.id}">
          Seen
        </button>
        <button class="mini-btn mini-want ${wantActive}" data-action="toggle-want" data-id="${item.id}">
          ${state.want[item.id] ? '★' : 'Want'}
        </button>
        <button class="mini-btn mini-nope ${nopeActive}" data-action="toggle-nope" data-id="${item.id}">
          ${state.nope[item.id] ? '✕' : 'Nope'}
        </button>
      </div>`;
  }

  // Rating sits inline after the title in parens "(87%)". Filled async by
  // loadRatingFor; if no rating ever arrives, the empty span collapses (display:none).
  const cachedRating = getCachedRating(item.title, item.year);
  const initialRatingHtml = shouldShowRating(cachedRating)
    ? `<span class="rating rating--titled rating--${ratingTier(cachedRating.rating)}" data-rating-id="${item.id}">(${cachedRating.rating}%)</span>`
    : `<span class="rating rating--titled" data-rating-id="${item.id}"></span>`;

  const isWatching = !!(state.want[item.id] && state.want[item.id].watching);
  const watchingBadge = isWatching
    ? `<div class="watching-badge" data-watching-badge="${item.id}">🍿</div>`
    : (item.inTheaters ? '<div class="theaters-badge" title="In theaters now">In theaters</div>' : '');

  return `
    <div class="carousel-item" data-action="load-item-direct" data-id="${item.id}">
      ${watchingBadge}
      <div class="carousel-item-placeholder" data-car-poster="${item.id || item.title}">
        ${emoji}
      </div>
      <div class="carousel-item-title" title="${safeTitle}">
        <span class="carousel-item-name">${item.title}</span>
        ${initialRatingHtml}
      </div>
      ${actionsHtml}
    </div>`;
}

function retryPosterLoad(img, title, year, retries) {
  if (retries <= 0) return;
  img.onerror = () => {
    // Clear cache so fetchPoster re-fetches from TMDB
    delete posterCache[`${title}::${year || ''}`];
    setTimeout(() => {
      fetchPoster(title, year).then(url => {
        if (url) { img.onerror = null; img.src = url; }
      });
    }, 2000);
  };
}

function loadCarouselPoster(item, selector) {
  fetchPoster(item.title, item.year).then(url => {
    // Fill rating slot now that fetchPoster has populated ratingCache as a side effect.
    // Carousel uses parens "(87%)" inline with title.
    if (item.id) loadRatingFor(item.id, item.title, item.year, { withParens: true });
    if (!url) return;
    const el = document.querySelector(`[data-car-poster="${item.id || item.title}"]`);
    if (!el) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = item.title;
    img.className = 'carousel-item-poster';
    retryPosterLoad(img, item.title, item.year, 2);
    img.onload = () => {
      // Guard: element may have been removed by re-render during fetch
      if (el.parentNode) el.replaceWith(img);
    };
  });
}

function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Everything flagged 🍿 "watching" on the watchlist, most recently added
// first. Hidden when nothing is flagged. Tapping a card jumps to it on the
// Watchlist page, same as the From Your Watchlist row.
function renderWatchingCarousel() {
  const section = document.getElementById('watching-carousel');
  const track = document.getElementById('watching-car-track');
  if (!section || !track) return;
  const items = Object.values(state.want).filter(i => i.watching)
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  if (items.length === 0) { section.style.display = 'none'; return; }
  section.style.display = '';
  const cols = getCarouselPageSize();
  const s = carouselState.watching;
  const lastPage = Math.max(0, Math.ceil(items.length / cols) - 1);
  if (s.page > lastPage) s.page = lastPage;
  const batch = items.slice(s.page * cols, s.page * cols + cols);
  track.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  track.innerHTML = batch.map(item => renderCarouselItem(item)).join('');
  batch.forEach(item => loadCarouselPoster(item));
  document.getElementById('watching-car-prev').disabled = s.page === 0;
  document.getElementById('watching-car-next').disabled = (s.page + 1) * cols >= items.length;
}

function renderWatchlistCarousel() {
  // Shows flagged "watching" have their own Currently Watching row.
  const allItems = Object.values(state.want).filter(i => !i.watching);
  const section = document.getElementById('watchlist-carousel');
  if (allItems.length === 0) { section.style.display = 'none'; return; }
  section.style.display = '';

  // Re-shuffle when the watchlist changes. The shuffle stays stable across
  // re-renders so paging back and forth doesn't reorder cards under the user.
  const wantKey = allItems.map(i => i.id).sort().join(',');
  if (!carouselState.watchlist.shuffled || carouselState.watchlist.wantKey !== wantKey) {
    carouselState.watchlist.shuffled = shuffleArray(allItems);
    carouselState.watchlist.wantKey = wantKey;
    carouselState.watchlist.page = 0;
  }

  // Apply provider filters at display time so changes to settings update the
  // carousel without invalidating the underlying shuffle order.
  const visible = carouselState.watchlist.shuffled.filter(passesWatchlistFilters);
  if (visible.length === 0) {
    section.style.display = 'none';
    return;
  }

  const pageSize = getCarouselPageSize();
  const s = carouselState.watchlist;
  // Clamp page in case the visible count shrank (filter just turned on).
  const lastPage = Math.max(0, Math.ceil(visible.length / pageSize) - 1);
  if (s.page > lastPage) s.page = lastPage;
  const start = s.page * pageSize;
  const batch = visible.slice(start, start + pageSize);
  const track = document.getElementById('wl-car-track');
  track.style.gridTemplateColumns = `repeat(${pageSize}, 1fr)`;
  track.innerHTML = batch.map(item => renderCarouselItem(item)).join('');
  batch.forEach(item => {
    loadCarouselPoster(item);
    // Lazy-then-hide: when extras resolve, if the item now fails the filter,
    // schedule a debounced carousel re-render so multiple resolutions coalesce.
    kickWatchlistFilterCheck(item, debouncedRenderWatchlistCarousel);
  });

  document.getElementById('wl-car-prev').disabled = s.page === 0;
  document.getElementById('wl-car-next').disabled = start + pageSize >= visible.length;
}

// ─── RECS CACHE (localStorage) ──────────────────────────────────────────────
// Each recs row remembers its pool between visits so the Discover page fills
// instantly on reopen instead of rebuilding from scratch.
function _readRecsCache() {
  try { return JSON.parse(localStorage.getItem(RECS_CACHE_LS_KEY) || '{}') || {}; }
  catch { return {}; }
}

function restoreRecsCache(key) {
  const cfg = _recs(key);
  if (cfg.state.restored) return;
  cfg.state.restored = true;
  const entry = _readRecsCache()[key];
  if (!entry || !Array.isArray(entry.pool) || Date.now() - (entry.ts || 0) > RECS_CACHE_TTL) return;
  for (const item of entry.pool) {
    if (!item || !item.id || !item.title) continue;
    if (State.isKnown(item.id) || cfg.state.allFetchedIds.has(item.id)) continue;
    cfg.state.allFetchedIds.add(item.id);
    cfg.state.pool.push(item);
    // Posters/ids/ratings ride along on TMDB-sourced items — warm the caches
    // so the restored cards paint without a network round-trip.
    primeTmdbCachesFromItem(item);
  }
  for (const id of (entry.queried || [])) cfg.state.queriedSeeds.add(id);
}

const saveRecsCache = _debounce(() => {
  try {
    const out = {};
    for (const [key, cfg] of Object.entries(recsCarousels)) {
      const pool = cfg.state.pool.filter(i => !State.isKnown(i.id)).slice(0, RECS_CACHE_MAX_ITEMS).map(stampRatingOnItem);
      if (pool.length === 0) continue;
      out[key] = { pool, queried: [...cfg.state.queriedSeeds], ts: Date.now() };
    }
    localStorage.setItem(RECS_CACHE_LS_KEY, JSON.stringify(out));
  } catch (e) {}
}, 800);

// One AI call that returns a BATCH of recommendations. This replaced a
// one-show-per-call loop that also sent the user's entire library as a
// "don't suggest" list — so every call got bigger and slower as the library
// grew, and most answers were thrown away as duplicates. Now:
//   - taste is described with a SAMPLE of seed titles (recent + random)
//   - the exclusion list is capped (pool + earlier misses + recent tags)
//   - duplicates are filtered here in the app, which is instant
// Returns an array of new items (possibly empty).
async function fetchRecBatch(key) {
  if (!hasAiKey()) return [];

  const cfg = _recs(key);
  const seedItems = cfg.getSeedItems();
  if (seedItems.length === 0) return [];

  const taste = cfg.tasteText();

  const exclude = [];
  const pushTitle = (t) => { if (t && exclude.length < RECS_AI_EXCLUDE_MAX && !exclude.includes(t)) exclude.push(t); };
  cfg.state.rejectedTitles.slice(-20).forEach(pushTitle);
  cfg.state.pool.slice(-20).forEach(i => pushTitle(i.title));
  [...Object.values(state.seen), ...Object.values(state.want), ...Object.values(state.nope)]
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
    .forEach(i => pushTitle(i.title));
  const excludeStr = exclude.length
    ? `\nThey already know these, so do NOT include them:\n${exclude.map(t => `- ${t}`).join('\n')}`
    : '';

  const prompt = `You are a film and TV expert.
${taste}
They have already watched a LOT, including most of the obvious picks — favour strong but less obvious titles.
Recommend ${RECS_AI_BATCH_SIZE} different shows or movies they'd enjoy. Return ONLY valid JSON, no markdown:
{"recs":[{"title":"Title","type":"TV Show or Movie","year":"2022","genres":"Comedy, Drama","emoji":"🎭","description":"Factual one-sentence synopsis.","blurb":"Short reason they'd enjoy it."}]}
Real titles only. Description must be factual, not a recommendation.${excludeStr}`;

  try {
    const data = await callAI({
      tier: 'fast',
      max_tokens: 1800,
      messages: [{ role: "user", content: prompt }],
    });
    if (!data.content || !data.content[0]) throw new Error('Bad response');
    const parsed = parseClaudeJSON(data.content[0].text);
    const raw = Array.isArray(parsed?.recs) ? parsed.recs : [];
    const fresh = [];
    for (const r of raw) {
      if (!r || !r.title) continue;
      const item = normalizeItem(r);
      // Dedupe locally — discard what we already have or the user already tagged.
      if (cfg.state.allFetchedIds.has(item.id) || State.isKnown(item.id) || findItemInState(item)) {
        cfg.state.rejectedTitles.push(item.title);
        continue;
      }
      cfg.state.allFetchedIds.add(item.id);
      fresh.push(item);
    }
    return fresh;
  } catch(e) {
    if (e.code === 'NO_AI_KEY') return [];
    console.error(`${key} rec batch error:`, e);
    return [];
  }
}

// Round-robin merge candidates from each seed item's recommendations so the
// carousel doesn't get dominated by recs from a single show.
function _roundRobinMergeRecs(perItemRecs) {
  const seen = new Set();
  const merged = [];
  let added = true;
  for (let idx = 0; added; idx++) {
    added = false;
    for (const recs of perItemRecs) {
      if (!recs || idx >= recs.length) continue;
      const item = recs[idx];
      if (seen.has(item.id) || State.isKnown(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
      added = true;
    }
  }
  return merged;
}

// Seed the carousel pool from BOTH TMDB /recommendations (collaborative-filtered)
// and TMDB /similar (genre/keyword-based). Different signals → broader pool.
// Fast (~1-2s), no Claude tokens.
async function seedRecsFromTmdb(seedItems) {
  if (!seedItems || seedItems.length === 0) return [];

  const recCalls = seedItems.map(item =>
    fetchTmdbRecommendations(item, RECS_TMDB_RECS_PER_ITEM, 'recommendations').catch(() => null)
  );
  const simCalls = seedItems.map(item =>
    fetchTmdbRecommendations(item, RECS_TMDB_RECS_PER_ITEM, 'similar').catch(() => null)
  );
  const perItemRecs = await Promise.all([...recCalls, ...simCalls]);
  return _roundRobinMergeRecs(perItemRecs);
}

// Drain ALL TMDB queue items into the visible pool, replacing loading
// placeholders in-place. Cheap — no API calls. The pool grows as deep as the
// queue allows so the user can paginate freely; the Claude pump only fires
// when the pool drops below RECS_TARGET_POOL after tagging.
function drainRecsQueueIntoPool(key) {
  const cfg = _recs(key);
  while (cfg.state.tmdbQueue.length > 0) {
    const next = cfg.state.tmdbQueue.shift();
    if (!next || !next.id) continue;
    if (State.isKnown(next.id) || cfg.state.allFetchedIds.has(next.id)) continue;
    cfg.state.allFetchedIds.add(next.id);
    cfg.state.pool.push(next);
  }
  saveRecsCache();
}

// Pump: drains TMDB queue first (instant), then falls back to Claude calls (slow)
// only if more items are still needed.
// Hide the carousel section entirely when it can't be filled to a usable
// count. Without an AI key, TMDB-only seeds are all we get; if there aren't
// enough to look like a carousel, hide the row instead of showing a stunted
// 1-2 item display or an "exhausted" message.
const RECS_MIN_VISIBLE = 3;
function maybeHideStuntedRecsSection(key) {
  const cfg = _recs(key);
  const available = getAvailableRecsItems(key);
  if (available.length < RECS_MIN_VISIBLE) {
    const section = document.getElementById(cfg.sectionId);
    if (section) section.style.display = 'none';
  }
}

// True if the discover page is the currently-active route. Used as a kill
// switch for background fill loops so navigating to Watchlist / Seen /
// Settings stops burning Claude calls.
function isDiscoverActive() {
  return document.getElementById('page-discover')?.classList.contains('active');
}

function recsPump(key) {
  const cfg = _recs(key);
  drainRecsQueueIntoPool(key);
  updateRecsNav(key);

  // KILL SWITCH 1: user navigated away from Discover. The carousels are
  // hidden behind another page; no point firing more Claude calls. They'll
  // resume naturally next time renderRecsCarousel runs (e.g., user comes
  // back to Discover and the seed list re-evaluates).
  if (!isDiscoverActive()) return;

  // Keep a few pages ready beyond the one on screen. The row only goes
  // looking for more as the user pages toward the end — so it can keep going
  // for a long time without firing a burst of requests up front.
  const cols = getCarouselPageSize();
  const target = Math.max(RECS_TARGET_POOL, (carouselState[key].page + RECS_PAGES_AHEAD) * cols);
  const available = getAvailableRecsItems(key);
  if (available.length >= target) {
    // Plenty to show. A part-filled last page shouldn't spin forever.
    cfg.state.dryRounds = 0;
    if (!recsBusy(key)) cleanRecsPlaceholders(key);
    return;
  }
  if (cfg.state.inFlight > 0) return; // a batch is already on its way
  if (cfg.state.seeding > 0) return;  // still hearing back from the movie database
  if (cfg.state.priming) return;      // first paint hasn't happened yet

  // Each round below that adds nothing usable counts as "dry". A few dry
  // rounds in a row means we've hit bottom for now; paging again retries.
  if (cfg.state.lastAvailable !== undefined && available.length <= cfg.state.lastAvailable) {
    cfg.state.dryRounds = (cfg.state.dryRounds || 0) + 1;
  } else {
    cfg.state.dryRounds = 0;
  }
  cfg.state.lastAvailable = available.length;
  if ((cfg.state.dryRounds || 0) >= RECS_MAX_DRY_ROUNDS) {
    cleanRecsPlaceholders(key);
    maybeHideStuntedRecsSection(key);
    return;
  }

  // 1) Ask the movie database about more of the user's shows. The first
  //    paint only used their most recent few; a big library has plenty more
  //    to draw recommendations from.
  const moreSeeds = nextRecsSeeds(key);
  if (moreSeeds.length > 0) {
    seedRecsBatch(key, moreSeeds);
    return;
  }

  // 2) Page deeper into what's on their streaming services.
  if (canLoadMoreServices(key)) {
    cfg.state.seeding++;
    markRecsBusy(key);
    displayRecsCarousel(key);
    addProviderPicks(key, (cfg.state.servicesPage || 1) + 1).catch(() => {}).then(() => {
      cfg.state.seeding = Math.max(0, cfg.state.seeding - 1);
      displayRecsCarousel(key);
      recsPump(key);
    });
    return;
  }

  // 3) AI picks, when available.
  if (!hasAiKey()) {
    cleanRecsPlaceholders(key);
    maybeHideStuntedRecsSection(key);
    return;
  }

  // KILL SWITCHES: a hard cap on AI batches per session, and a stop after
  // back-to-back batches that added nothing usable (the AI keeps proposing
  // things already in the library, or filters reject everything).
  if (cfg.state.totalFetches >= RECS_MAX_TOTAL_FETCHES
      || cfg.state.consecutiveFails >= RECS_MAX_CONSECUTIVE_FAILS) {
    cleanRecsPlaceholders(key);
    maybeHideStuntedRecsSection(key);
    return;
  }

  cfg.state.inFlight = 1;
  cfg.state.totalFetches++;
  markRecsBusy(key);
  const token = cfg.state.seedToken;
  fetchRecBatch(key).then(items => {
    cfg.state.inFlight = 0;
    if (token !== cfg.state.seedToken) return; // row was reset mid-flight
    // Filter-rejected items still join the pool so they're never re-proposed;
    // getAvailableRecsItems hides them from view.
    const accepted = items.filter(passesFilters);
    cfg.state.pool.push(...items);
    if (accepted.length > 0) cfg.state.consecutiveFails = 0;
    else cfg.state.consecutiveFails++;
    saveRecsCache();

    displayRecsCarousel(key);
    recsPump(key);
  });
}

function cleanRecsPlaceholders(key) {
  const cfg = _recs(key);
  if (!recsBusy(key)) cfg.state.busySince = 0;
  // The display function decides which loading cards are still honest.
  displayRecsCarousel(key);
}

function getAvailableRecsItems(key) {
  return preferNewerOrder(_recs(key).state.pool.filter(i => !State.isKnown(i.id) && passesFilters(i)));
}

// ─── PREFER NEWER ───────────────────────────────────────────────────────────
// With Settings → "Prefer newer shows" on (the default), rows lead with
// recent releases. It's a priority, not a filter: items are grouped into
// "this year or last", "last five years", "older" — in that order — and the
// original relevance order is kept inside each group.
function preferNewerOn() {
  return !(state.settings && state.settings.preferNewer === false);
}

function recencyTier(item) {
  // Airing/trending right now counts as new even when the show premiered
  // years ago (a returning series lists its first-season year).
  if (item && item.fresh) return 0;
  const y = parseInt(item && item.year, 10);
  if (isNaN(y)) return 2;
  const now = new Date().getFullYear();
  if (y >= now - 1) return 0;
  if (y >= now - 4) return 1;
  return 2;
}

function preferNewerOrder(items) {
  if (!preferNewerOn()) return items;
  const tiers = [[], [], []];
  for (const item of items) tiers[recencyTier(item)].push(item);
  return [...tiers[0], ...tiers[1], ...tiers[2]];
}

// What's out right now (trending, airing, in theaters) from /api/tmdb-fresh.
const FRESH_LS_KEY = 'flickpick_fresh_v1';
const FRESH_TTL = 6 * 60 * 60 * 1000;
const FRESH_PER_ROW = 14;
let _freshPromise = null;

function loadFreshItems() {
  if (_freshPromise) return _freshPromise;
  _freshPromise = (async () => {
    // Yield first: this can be called while the script is still loading,
    // before constants further down the file (TMDB_GENRES) exist.
    await new Promise(resolve => setTimeout(resolve, 0));
    let rows = null;
    try {
      const stored = JSON.parse(localStorage.getItem(FRESH_LS_KEY) || 'null');
      if (stored && Array.isArray(stored.items) && Date.now() - stored.ts < FRESH_TTL) rows = stored.items;
    } catch {}
    if (!rows) {
      try {
        const res = await fetch('/api/tmdb-fresh');
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data = await res.json();
        rows = Array.isArray(data.items) ? data.items : [];
        if (rows.length) {
          try { localStorage.setItem(FRESH_LS_KEY, JSON.stringify({ items: rows, ts: Date.now() })); } catch {}
        }
      } catch (err) {
        console.warn('Fresh titles unavailable:', err.message);
        _freshPromise = null; // retry next time
        return [];
      }
    }
    return rows.map(r => {
      const item = tmdbResultToItem(r);
      if (r._theaters) item.inTheaters = true;
      item.popularity = r.popularity || 0;
      return item;
    }).filter(i => i.title && i.year);
  })();
  return _freshPromise;
}

// The starter set: alternate "out right now" with "all-time favourites".
// Everything is marked fresh so the newer-first ordering leaves the mix alone.
async function loadStarterItems() {
  await new Promise(resolve => setTimeout(resolve, 0)); // see loadFreshItems
  let data = null;
  try {
    const res = await fetch('/api/tmdb-fresh?starter=2');
    if (res.ok) data = await res.json();
  } catch {}
  if (!data) return [];
  const conv = (rows) => (Array.isArray(rows) ? rows : []).map(r => {
    const item = tmdbResultToItem(r);
    if (r._theaters) item.inTheaters = true;
    item.fresh = true;
    return item;
  }).filter(i => i.title && i.year);
  // Only titles a newcomer has a fair chance of recognising: recent hits
  // (most-voted of the last two years) and all-time favourites. If the
  // recent-hits list is missing, fall back to what's out now, keeping only
  // widely rated English-language titles and no talk shows, news or soaps.
  const NOT_STARTER_GENRES = new Set([10767, 10763, 10766, 10764]);
  const knownFresh = (data.items || []).filter(r => (r.vote_count || 0) >= 500 && r.original_language === 'en'
    && !(r.genre_ids || []).some(g => NOT_STARTER_GENRES.has(g)))
    .sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0));
  const fresh = conv(Array.isArray(data.recentHits) && data.recentHits.length >= 6 ? data.recentHits : knownFresh);
  const classics = conv(data.classics);
  const out = [];
  const have = new Set();
  for (let i = 0; i < 30; i++) {
    for (const item of [fresh[i], classics[i]]) {
      if (item && !have.has(item.id)) { have.add(item.id); out.push(item); }
    }
  }
  return out;
}

// How well a title's genres match a set of the user's titles. 0 = nothing in
// common; higher = more of what they tend to pick.
function genreAffinity(item, weights) {
  const genres = (item.genres || '').split(',').map(g => g.trim()).filter(Boolean);
  if (genres.length === 0) return 0;
  let sum = 0;
  for (const g of genres) sum += weights[g] || 0;
  return sum / genres.length;
}

function genreWeights(seedItems) {
  const counts = {};
  let total = 0;
  for (const s of seedItems) {
    for (const g of (s.genres || '').split(',').map(x => x.trim()).filter(Boolean)) {
      counts[g] = (counts[g] || 0) + 1;
      total++;
    }
  }
  for (const g in counts) counts[g] /= (total || 1);
  return counts;
}

// Blend what's out now into a recs row, picked by taste. Runs once per row
// per session; a no-op when the setting is off.
async function addFreshToRecs(key) {
  const cfg = _recs(key);
  if (!preferNewerOn() || cfg.state.freshAdded) return;
  cfg.state.freshAdded = true;
  const token = cfg.state.seedToken;
  const fresh = await loadFreshItems();
  if (token !== cfg.state.seedToken || fresh.length === 0) return;

  const weights = genreWeights(cfg.getSeedItems());
  // Don't show the same new release in two rows.
  const elsewhere = new Set();
  for (const [otherKey, other] of Object.entries(recsCarousels)) {
    if (otherKey !== key) other.state.pool.forEach(i => { if (i.fresh) elsewhere.add(i.id); });
  }
  const picks = fresh
    .filter(i => !State.isKnown(i.id) && !findItemInState(i) && !cfg.state.allFetchedIds.has(i.id) && !elsewhere.has(i.id))
    .map(i => ({ item: i, score: genreAffinity(i, weights) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || b.item.popularity - a.item.popularity)
    .slice(0, FRESH_PER_ROW)
    .map(x => ({ ...x.item, fresh: true }));
  if (picks.length === 0) return;

  for (const item of picks) cfg.state.allFetchedIds.add(item.id);
  // Front of the pool, so within the "recent" group they lead.
  cfg.state.pool.unshift(...picks);
  saveRecsCache();
  if (!cfg.state.priming) displayRecsCarousel(key);
}

// ─── ON MY SERVICES ─────────────────────────────────────────────────────────
// Popular + recent titles on the streaming services picked in Settings →
// My Streaming Providers, matched to the user's taste and blended into the
// row. Without this, picking a service only FILTERED the row; it never went
// looking for what that service has.
const SERVICES_LS_KEY = 'flickpick_my_services_v1';
const SERVICES_TTL = 6 * 60 * 60 * 1000;
const SERVICES_PER_ROW = 30;
const _servicesPromises = {};

function myProvidersKey() {
  return ((state.settings && state.settings.myProviders) || []).slice().sort().join('|');
}

function loadMyServicesItems(page = 1) {
  const pkey = myProvidersKey();
  if (!pkey) return Promise.resolve([]);
  const ckey = `${pkey}#${page}`;
  if (_servicesPromises[ckey]) return _servicesPromises[ckey];
  _servicesPromises[ckey] = (async () => {
    await new Promise(resolve => setTimeout(resolve, 0)); // see loadFreshItems
    let rows = null;
    try {
      const stored = JSON.parse(localStorage.getItem(SERVICES_LS_KEY) || 'null');
      if (page === 1 && stored && stored.key === pkey && Array.isArray(stored.items) && Date.now() - stored.ts < SERVICES_TTL) rows = stored.items;
    } catch {}
    if (!rows) {
      try {
        const res = await fetch(`/api/tmdb-on-my-services?providers=${encodeURIComponent(pkey)}&page=${page}`);
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data = await res.json();
        rows = Array.isArray(data.items) ? data.items : [];
        if (rows.length && page === 1) {
          try { localStorage.setItem(SERVICES_LS_KEY, JSON.stringify({ key: pkey, items: rows, ts: Date.now() })); } catch {}
        }
      } catch (err) {
        console.warn('My-services titles unavailable:', err.message);
        delete _servicesPromises[ckey];
        return [];
      }
    }
    return rows.map(r => {
      const item = tmdbResultToItem(r);
      // We know it streams on these, so the "my providers" filter can pass it
      // without another lookup.
      item.providers = Array.isArray(r._providers) ? r._providers.slice() : [];
      item.popularity = r.popularity || 0;
      return item;
    }).filter(i => i.title && i.year && i.providers.length);
  })();
  return _servicesPromises[ckey];
}

function canLoadMoreServices(key) {
  const st = _recs(key).state;
  return !!myProvidersKey() && st.servicesKey === myProvidersKey()
    && !st.servicesDone && (st.servicesPage || 1) < SERVICES_MAX_PAGES;
}

// page 1 runs when the row opens (or the picked services change); later
// pages are pulled in by the pump as the user pages toward the end.
async function addProviderPicks(key, page = 1) {
  const cfg = _recs(key);
  const pkey = myProvidersKey();
  if (!pkey) return;
  if (page === 1) {
    if (cfg.state.servicesKey === pkey) return;
    cfg.state.servicesKey = pkey;
    cfg.state.servicesPage = 1;
    cfg.state.servicesDone = false;
  } else {
    cfg.state.servicesPage = page;
  }
  const items = await loadMyServicesItems(page);
  if (myProvidersKey() !== pkey) return;
  if (items.length === 0) { cfg.state.servicesDone = true; return; }

  const weights = genreWeights(cfg.getSeedItems());
  const picks = items
    .filter(i => !State.isKnown(i.id) && !findItemInState(i) && !cfg.state.allFetchedIds.has(i.id))
    .map(i => ({ item: i, score: genreAffinity(i, weights) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || b.item.popularity - a.item.popularity)
    .slice(0, SERVICES_PER_ROW)
    .map(x => x.item);
  if (picks.length === 0) return;

  for (const item of picks) cfg.state.allFetchedIds.add(item.id);
  if (page === 1) {
    // Ahead of the generic "similar to X" picks, behind what's brand new.
    const firstNotFresh = cfg.state.pool.findIndex(i => !i.fresh);
    cfg.state.pool.splice(firstNotFresh < 0 ? cfg.state.pool.length : firstNotFresh, 0, ...picks);
  } else {
    cfg.state.pool.push(...picks);
  }
  saveRecsCache();
  if (!cfg.state.priming) displayRecsCarousel(key);
}

async function renderRecsCarousel(key) {
  const cfg = _recs(key);
  const seedItems = cfg.getSeedItems();
  const section = document.getElementById(cfg.sectionId);
  if (!section) return;

  const labelEl = document.getElementById('loved-car-label');
  if (seedItems.length === 0) {
    // Brand-new (nothing loved, nothing on the watchlist): there's no taste
    // to go on yet, so offer a starter set to react to — what's new right
    // now mixed with all-time favourites. A few taps and real picks begin.
    section.style.display = '';
    if (labelEl) labelEl.textContent = 'Start Here: tap Seen, Want or Nope on a few';
    cfg.state.frozen = cfg.state.frozen || [];
    if (!cfg.state.starterLoaded) {
      cfg.state.starterLoaded = true;
      cfg.state.priming = true;
      displayRecsCarousel(key);
      loadStarterItems().then(items => {
        for (const item of items) {
          if (State.isKnown(item.id) || findItemInState(item) || cfg.state.allFetchedIds.has(item.id)) continue;
          cfg.state.allFetchedIds.add(item.id);
          cfg.state.pool.push(item);
        }
      }).catch(() => {}).then(() => {
        cfg.state.priming = false;
        displayRecsCarousel(key);
      });
    } else {
      displayRecsCarousel(key);
    }
    return;
  }
  if (labelEl) labelEl.textContent = cfg.label;
  section.style.display = '';

  restoreRecsCache(key);

  // Seeds that are no longer seeds (un-loved, or moved off the watchlist) are
  // simply forgotten. Their recommendations stay — still good picks — and the
  // row doesn't have to rebuild every time a watchlist show gets marked Seen.
  const seedIds = new Set(seedItems.map(i => i.id));
  for (const id of [...cfg.state.queriedSeeds]) {
    if (!seedIds.has(id)) cfg.state.queriedSeeds.delete(id);
  }

  // Only seeds we haven't asked TMDB about yet need fetching. Tagging one
  // new show costs two quick TMDB calls instead of rebuilding the whole row.
  const newSeeds = cfg.getTmdbSeeds().filter(i => !cfg.state.queriedSeeds.has(i.id));

  // Fresh start for the display order each time the row is (re)opened.
  cfg.state.frozen = [];
  const track0 = document.getElementById(cfg.trackId);
  if (track0) delete track0.dataset.sig;

  // New releases and "on my services" picks should LEAD the row, so hold the
  // first paint briefly until they're in (instant when cached; capped so a
  // slow network can't stall the row).
  const extras = [addFreshToRecs(key), addProviderPicks(key)];
  if (!cfg.state.primedOnce) {
    cfg.state.primedOnce = true;
    cfg.state.priming = true;
    markRecsBusy(key);
    Promise.race([
      Promise.all(extras).catch(() => {}),
      new Promise(resolve => setTimeout(resolve, RECS_PRIME_TIMEOUT_MS)),
    ]).then(() => {
      cfg.state.priming = false;
      displayRecsCarousel(key);
      recsPump(key);
    });
  }
  displayRecsCarousel(key);

  if (newSeeds.length === 0) {
    recsPump(key);
    return;
  }

  seedRecsBatch(key, newSeeds);
}

// Ask TMDB for recommendations based on a batch of the user's shows and
// feed the results into the row. Used for the first paint and again each
// time the row needs to dig deeper.
function seedRecsBatch(key, newSeeds) {
  const cfg = _recs(key);
  newSeeds.forEach(i => cfg.state.queriedSeeds.add(i.id));
  const token = cfg.state.seedToken;
  cfg.state.seeding++;
  markRecsBusy(key);
  displayRecsCarousel(key); // loading cards now say what we're waiting on
  // Don't wait forever on a slow or unreachable movie database.
  const seedOrTimeout = Promise.race([
    seedRecsFromTmdb(newSeeds),
    new Promise(resolve => setTimeout(() => resolve(null), RECS_SEED_TIMEOUT_MS)),
  ]);
  seedOrTimeout.then(seeded => {
    cfg.state.seeding = Math.max(0, cfg.state.seeding - 1);
    if (token !== cfg.state.seedToken) return; // row was reset while we fetched
    if (seeded === null) {
      // Timed out: let these seeds be retried on the next visit.
      newSeeds.forEach(i => cfg.state.queriedSeeds.delete(i.id));
      cfg.state.lastHiccup = 'The movie database isn\'t answering right now. Showing what we have.';
      seeded = [];
    } else {
      cfg.state.lastHiccup = '';
    }
    cfg.state.tmdbQueue.push(...seeded);
    drainRecsQueueIntoPool(key);
    displayRecsCarousel(key);
    // Pump last: it tops up via AI if needed, or clears leftover loading cards.
    recsPump(key);
  }).catch(err => {
    cfg.state.seeding = Math.max(0, cfg.state.seeding - 1);
    if (token !== cfg.state.seedToken) return;
    console.warn(`TMDB ${key} seed failed:`, err && err.message);
    cfg.state.lastHiccup = 'Couldn\'t reach the movie database. Showing what we have.';
    recsPump(key);
  });
}

// The next few of the user's shows we haven't asked TMDB about yet:
// loved first (most recent first), then watchlist.
function nextRecsSeeds(key) {
  const cfg = _recs(key);
  const recent = (a, b) => (b.addedAt || 0) - (a.addedAt || 0);
  const loved = Object.values(state.seen).filter(i => i.rating === 'loved').sort(recent);
  const want = Object.values(state.want).sort(recent);
  const out = [];
  // Two loved for every watchlist show: what they loved says more about taste.
  let li = 0, wi = 0;
  const take = (list, idx) => {
    while (idx < list.length && cfg.state.queriedSeeds.has(list[idx].id)) idx++;
    return idx;
  };
  while (out.length < RECS_MORE_SEEDS) {
    const before = out.length;
    for (let n = 0; n < 2 && out.length < RECS_MORE_SEEDS; n++) {
      li = take(loved, li);
      if (li < loved.length) out.push(loved[li++]);
    }
    wi = take(want, wi);
    if (wi < want.length && out.length < RECS_MORE_SEEDS) out.push(want[wi++]);
    if (out.length === before) break; // nothing left to ask about
  }
  return out;
}

// ─── ROW STATUS ─────────────────────────────────────────────────────────────
// What a recs row is waiting on right now, in plain words for the loading
// cards. "Busy" means a request is genuinely outstanding.
function recsBusy(key) {
  const st = _recs(key).state;
  return st.priming || st.seeding > 0 || st.inFlight > 0;
}

function markRecsBusy(key) {
  const st = _recs(key).state;
  if (!st.busySince) st.busySince = Date.now();
  // If we're still waiting after a while, repaint so the cards admit it.
  setTimeout(() => {
    if (recsBusy(key) && isDiscoverActive()) {
      const track = document.getElementById(_recs(key).trackId);
      if (track && track.querySelector('.carousel-item-loading')) displayRecsCarousel(key);
    }
  }, RECS_SLOW_MS + 200);
}

function recsStatusText(key) {
  const st = _recs(key).state;
  if (!recsBusy(key)) { st.busySince = 0; return ''; }
  const slow = st.busySince && Date.now() - st.busySince > RECS_SLOW_MS;
  if (st.priming) return 'Checking what\'s new…';
  if (st.seeding > 0) return slow ? 'Movie site is busy, still trying…' : 'Checking the movie database…';
  return slow ? 'Smart picks are taking a while…' : 'Sorting through movies…';
}

function recsLoadingCard(text) {
  return `<div class="carousel-item carousel-item-loading"><div class="carousel-item-placeholder"><div class="loading-spinner" style="width:24px;height:24px;margin:0 auto"></div></div><div class="carousel-item-title carousel-item-status">${text || 'Loading…'}</div></div>`;
}

// The row's cards, in display order, plus whether more are still being
// checked. Two rules keep it from flickering:
//   1. A show appears only once its filter verdict is in. We stop at the
//      first undecided show, so cards fill in left to right, never mid-row.
//   2. Shows already on screen keep their place ("frozen"); anything that
//      arrives later lines up after them instead of pushing in front.
function recsDisplayList(key) {
  const cfg = _recs(key);
  const st = cfg.state;
  const ideal = getAvailableRecsItems(key);
  const byId = new Map(ideal.map(i => [i.id, i]));
  const frozen = (st.frozen || []).filter(id => byId.has(id));
  const frozenSet = new Set(frozen);
  const ordered = [...frozen.map(id => byId.get(id)), ...ideal.filter(i => !frozenSet.has(i.id))];

  const shown = [];
  let checking = false;
  for (const item of ordered) {
    if (!filterVerdictReady(item)) { checking = true; break; }
    shown.push(item);
  }
  return { shown, ordered, checking };
}

function displayRecsCarousel(key) {
  const cfg = _recs(key);
  const cols = getCarouselPageSize();
  const track = document.getElementById(cfg.trackId);
  if (!track) return;
  track.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  const s = carouselState[key];

  // The starter set was showing and the user has now loved or wanted
  // something: there's taste to go on, so switch to real picks.
  if (cfg.state.starterLoaded && !cfg.state.priming && cfg.getSeedItems().length > 0) {
    cfg.state.starterLoaded = false;
    renderRecsCarousel(key);
    return;
  }

  // First paint waits a beat for "what's new" so new releases lead the row
  // instead of popping in ahead of cards that are already showing.
  if (cfg.state.priming) {
    track.innerHTML = Array(cols).fill(recsLoadingCard(recsStatusText(key))).join('');
    updateRecsNav(key);
    return;
  }

  const { shown, ordered, checking } = recsDisplayList(key);

  // Look up verdicts a few pages ahead so paging forward is ready too.
  const ahead = ordered.slice(shown.length, shown.length + cols * 3);
  ahead.forEach(item => ensureFilterVerdict(item, () => debouncedDisplayRecsCarousel(key)));

  // Nothing left to check and the page is past the end → step back.
  if (!checking && !recsBusy(key)) {
    const lastPage = Math.max(0, Math.ceil(shown.length / cols) - 1);
    if (s.page > lastPage) s.page = lastPage;
  }
  const start = s.page * cols;
  const batch = shown.slice(start, start + cols);
  cfg.state.frozen = shown.slice(0, start + cols).map(i => i.id);

  // Loading cards appear ONLY while something is actually in progress, and
  // they say what. An idle row with a part-filled page just shows its cards.
  const busy = recsBusy(key);
  const placeholder = checking
    ? recsLoadingCard('Checking where it\'s streaming…')
    : (busy ? recsLoadingCard(recsStatusText(key)) : '');

  let html = '';
  for (let i = 0; i < cols; i++) {
    if (batch[i]) html += renderCarouselItem(batch[i], true);
    else html += placeholder;
  }
  if (batch.length === 0 && !busy && !checking) {
    const why = cfg.state.lastHiccup
      || (cfg.state.pool.length > 0 && ordered.length === 0
        ? 'Everything we found is hidden by your filters. Loosen them in Settings to see more.'
        : cfg.exhaustedMessage);
    html = `<div style="grid-column:1/-1;text-align:center;padding:24px 16px;color:var(--muted);font-size:13px">${why}</div>`;
  }

  // Don't rebuild the row if nothing visible changed — rebuilding re-creates
  // the poster images, which is its own kind of flicker.
  const signature = `${cols}|${batch.map(i => `${i.id}:${State.isKnown(i.id) ? 1 : 0}`).join(',')}|${html.length}`;
  if (track.dataset.sig === signature && track.children.length > 0) {
    updateRecsNav(key);
    return;
  }
  track.dataset.sig = signature;

  track.innerHTML = html;
  batch.forEach(item => {
    loadCarouselPoster(item);
    loadTrailerBtnFor(item.id, item.title, item.year);
  });
  updateRecsNav(key);
}

function updateRecsNav(key) {
  const cfg = _recs(key);
  const cols = getCarouselPageSize();
  const s = carouselState[key];
  const prevBtn = document.getElementById(cfg.prevId);
  const nextBtn = document.getElementById(cfg.nextId);
  // Count everything that could still be shown (decided or not), so the
  // arrow doesn't flicker off while later shows are being checked.
  const total = cfg.state.priming ? 0 : getAvailableRecsItems(key).length;
  if (prevBtn) prevBtn.disabled = s.page === 0;
  if (nextBtn) nextBtn.disabled = (s.page + 1) * cols >= total;
}

// Triggered when the user toggles Seen/Want/Nope on a recs-carousel card.
// The item already moved into state.* so getAvailableRecsItems filters it out.
// Pump tops up; redisplay shows the next item.
function replaceRecsCard(key) {
  recsPump(key);
  displayRecsCarousel(key);
}

// Resolve which recs carousel a card belongs to (looks up by track ID ancestor).
// Returns the key or null if it isn't in any recs carousel.
function findRecsKeyForCard(cardEl) {
  for (const [key, cfg] of Object.entries(recsCarousels)) {
    if (cardEl.closest(`#${cfg.trackId}`)) return key;
  }
  return null;
}

function carouselPrev(type) {
  carouselState[type].page = Math.max(0, carouselState[type].page - 1);
  if (type === 'watchlist') renderWatchlistCarousel();
  else if (type === 'together') displayTogetherCarousel();
  else if (type === 'inbox') displayInboxCarousel();
  else if (type === 'watching') renderWatchingCarousel();
  else if (recsCarousels[type]) displayRecsCarousel(type);
}

function carouselNext(type) {
  carouselState[type].page++;
  if (type === 'watchlist') renderWatchlistCarousel();
  else if (type === 'together') displayTogetherCarousel();
  else if (type === 'inbox') displayInboxCarousel();
  else if (type === 'watching') renderWatchingCarousel();
  else if (recsCarousels[type]) {
    displayRecsCarousel(type);
    // Paging forward is the cue to go find more; give it a fresh run at it.
    const st = recsCarousels[type].state;
    st.dryRounds = 0;
    st.consecutiveFails = 0;
    st.lastAvailable = undefined;
    recsPump(type);
  }
}

function initDiscoverCarousels() {
  renderInboxCarousel();
  renderWatchingCarousel();
  renderWatchlistCarousel();
  renderTogetherCarousel();
  for (const key of Object.keys(recsCarousels)) {
    renderRecsCarousel(key);
  }
  // Poll for ~12s while pools fill in the background, then stop. The check
  // is cheap and only toggles a single style.display.
  let polls = 0;
  const tick = () => {
    updateTrailerModeVisibility();
    if (++polls < 24) setTimeout(tick, 500);
  };
  setTimeout(tick, 500);
}


// ─── SETTINGS / IMPORT / EXPORT ─────────────────────────────────────────────
function exportData() {
  const data = {
    version: 1,
    exportedAt: new Date().toISOString(),
    state: state
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wanna-watch-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Data exported!');
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(ev) {
    try {
      const data = JSON.parse(ev.target.result);
      const imported = data.state || data;
      if (!imported.seen && !imported.want && !imported.nope) {
        showToast('Invalid backup file');
        return;
      }
      State.importData(imported);
      showToast(`Imported ${Object.keys(imported.seen || {}).length} seen, ${Object.keys(imported.want || {}).length} watchlist items`);
      refreshCurrentPage();
    } catch(err) {
      showToast('Failed to read backup file');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

function refreshCurrentPage() {
  const activePage = document.querySelector('.page.active');
  if (!activePage) return;
  if (activePage.id === 'page-seen') renderSeenList();
  else if (activePage.id === 'page-watchlist') renderWatchlist();
  else initDiscoverCarousels();
}

// ─── CLOUD SYNC (Vercel Blob) ───────────────────────────────────────────────
const SYNC_CODE_KEY = 'flickpick_sync_code';

function setSyncStatus(msg, kind) {
  const el = document.getElementById('sync-status');
  if (!el) return;
  el.textContent = msg || '';
  el.classList.remove('success', 'error');
  if (kind) el.classList.add(kind);
}

function readSyncCode() {
  const input = document.getElementById('sync-code-input');
  const raw = (input && input.value || '').trim().toLowerCase();
  if (!raw) {
    setSyncStatus('Enter a sync code first', 'error');
    return null;
  }
  if (!/^[a-z0-9_\-]{2,40}$/.test(raw)) {
    setSyncStatus('Code: 2–40 letters, numbers, _ or -', 'error');
    return null;
  }
  localStorage.setItem(SYNC_CODE_KEY, raw);
  return raw;
}

async function readErrorMessage(res, fallback) {
  try {
    const data = await res.json();
    return data.error || data.details || fallback;
  } catch {
    return fallback;
  }
}

// Two-way sync: pull cloud state, smart-merge into local, push merged result
// back up. Works the same regardless of which device clicks first — the cloud
// always ends up with the union of all devices' data.
// `quiet` = background sync after the user tags something: uses the saved
// code, doesn't touch the status line, and doesn't repaint the page.
let _syncInFlight = false;
async function cloudSync({ quiet = false } = {}) {
  const code = quiet ? (localStorage.getItem(SYNC_CODE_KEY) || '') : readSyncCode();
  if (!code) return;
  if (_syncInFlight) return;
  _syncInFlight = true;
  const setSyncStatus = quiet ? () => {} : window.setSyncStatus;
  setSyncStatus('Syncing…');
  try {
    // 1. Pull remote and merge into local
    const getRes = await fetch(`/api/sync?code=${encodeURIComponent(code)}`);
    if (!getRes.ok) {
      const msg = await readErrorMessage(getRes, `Sync failed (${getRes.status})`);
      console.error('Sync read failed:', getRes.status, msg);
      setSyncStatus(msg, 'error');
      return;
    }
    const data = await getRes.json();
    if (data.state) {
      State.importData(data.state);
      primeTmdbCachesFromState();
      if (!quiet) refreshCurrentPage();
    }

    // 2. Push merged local state back up
    const putRes = await fetch('/api/sync', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, state }),
    });
    if (!putRes.ok) {
      const msg = await readErrorMessage(putRes, `Sync failed (${putRes.status})`);
      console.error('Sync write failed:', putRes.status, msg);
      setSyncStatus(msg, 'error');
      return;
    }

    const total = Object.keys(state.seen).length
                + Object.keys(state.want).length
                + Object.keys(state.nope).length;
    setSyncStatus(`Synced ${total} items ✓`, 'success');
  } catch (err) {
    console.error('Sync network error:', err);
    setSyncStatus('Sync failed (network)', 'error');
  } finally {
    _syncInFlight = false;
    updateProfileNudge();
  }
}

// Background sync shortly after the user tags or rates something (state.js
// calls this). Keeps other devices — and a linked partner's shared row —
// current without waiting for the next app launch. Waits for a quiet moment
// so a burst of tagging becomes one sync.
const AUTO_SYNC_DELAY_MS = 20000;
let _autoSyncTimer = null;
// ─── "MAKE A PROFILE" NUDGE ─────────────────────────────────────────────────
// Until a sync code is saved, everything lives only in this browser. Once the
// user has tagged anything, point them at Cloud Sync: a gold dot on the gear,
// a gold border on the Cloud Sync card. The pitch text under Cloud Sync is
// always there; it's gold until they've made a profile.
function updateProfileNudge() {
  const hasProfile = !!localStorage.getItem(SYNC_CODE_KEY);
  const hasTagged = ['seen', 'want', 'nope'].some(k => state[k] && Object.keys(state[k]).length > 0);
  const nudge = !hasProfile && hasTagged;
  const dot = document.getElementById('gear-dot');
  if (dot) dot.style.display = nudge ? '' : 'none';
  const card = document.getElementById('sync-card');
  if (card) card.classList.toggle('sync-nudge', nudge);
  const pitch = document.getElementById('sync-pitch');
  if (pitch) pitch.classList.toggle('sync-nudge-text', !hasProfile);
}
document.addEventListener('DOMContentLoaded', () => setTimeout(updateProfileNudge, 0));
if (document.readyState !== 'loading') setTimeout(updateProfileNudge, 0);
// A "set up smart features" button lands on Settings: open Advanced for it.
document.addEventListener('click', (e) => {
  if (!e.target.closest || !e.target.closest('.ai-cta-btn')) return;
  const adv = document.getElementById('settings-advanced');
  if (adv) { adv.open = true; setTimeout(() => adv.scrollIntoView({ block: 'start' }), 50); }
});

function onLibraryAdded() {
  updateProfileNudge();
  if (!localStorage.getItem(SYNC_CODE_KEY)) return;
  if (_autoSyncTimer) clearTimeout(_autoSyncTimer);
  _autoSyncTimer = setTimeout(() => {
    _autoSyncTimer = null;
    cloudSync({ quiet: true });
  }, AUTO_SYNC_DELAY_MS);
}

// The build this page was loaded as, so Settings can tell when a newer one
// is out.
let _loadedBuild = null;
function _versionText(data) {
  const parts = [];
  if (data.version) parts.push(`Version ${data.version}`);
  if (data.sha) parts.push(parts.length ? `(${data.sha})` : `Build ${data.sha}`);
  return parts.join(' ') || 'Version unknown';
}

async function initVersionFooter() {
  const el = document.getElementById('settings-version');
  const label = document.getElementById('app-version-label');
  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (!_loadedBuild) _loadedBuild = data;
    if (label) {
      const stale = !!(data.sha && _loadedBuild.sha && data.sha !== _loadedBuild.sha);
      label.textContent = stale ? `${_versionText(_loadedBuild)} · a newer version is ready` : _versionText(_loadedBuild);
      label.classList.toggle('is-stale', stale);
    }
    if (el) {
      let text = `Wanna Watch ${data.version ? 'v' + data.version : ''}${data.sha ? ' · ' + data.sha : ''}`;
      if (data.env && data.env !== 'production') text += ` (${data.env})`;
      el.textContent = text;
    }
  } catch {
    // Offline / dev server without endpoint — leave the labels alone.
  }
}

// Hard refresh: pull fresh copies of the page and every script and
// stylesheet past the browser's cache, then reload. Lists and settings live
// in storage, which this never touches.
async function refreshApp() {
  const btn = document.getElementById('refresh-app-btn');
  const status = document.getElementById('refresh-app-status');
  if (btn) { btn.disabled = true; btn.textContent = 'Refreshing…'; }
  if (status) status.textContent = '';
  try {
    const urls = new Set([location.pathname]);
    document.querySelectorAll('script[src], link[rel="stylesheet"][href]').forEach(n => {
      const u = new URL(n.src || n.href, location.href);
      if (u.origin === location.origin) urls.add(u.pathname + u.search);
    });
    await Promise.all([...urls].map(u => fetch(u, { cache: 'reload' }).catch(() => null)));
    if (window.caches && caches.keys) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.update().catch(() => null)));
    }
  } catch {}
  sessionStorage.setItem('flickpick_just_refreshed', '1');
  location.reload();
}

// After a refresh, land back on Settings and say which version is running.
document.addEventListener('DOMContentLoaded', () => {
  if (sessionStorage.getItem('flickpick_just_refreshed') !== '1') return;
  sessionStorage.removeItem('flickpick_just_refreshed');
  setTimeout(() => {
    const gear = document.getElementById('settings-btn');
    if (gear) gear.click();
    const status = document.getElementById('refresh-app-status');
    if (status) status.textContent = '✓ You have the newest version.';
    const card = document.getElementById('refresh-app-btn');
    if (card) card.scrollIntoView({ block: 'center' });
  }, 600);
});

function initSyncCodeInput() {
  const input = document.getElementById('sync-code-input');
  if (!input) return;
  const saved = localStorage.getItem(SYNC_CODE_KEY);
  if (saved) {
    input.value = saved;
    // Auto-sync on page load so other devices' changes show up without a click.
    // Slight delay so initial render finishes first; failures are silent (status
    // line just shows the error if the user opens the menu).
    setTimeout(() => cloudSync(), 600);
  }
}

function updateWantCount() {
  const count = Object.keys(state.want).length;
  const el = document.getElementById('want-count');
  el.textContent = `(${count})`;
  el.classList.toggle('visible', count > 0);
}

function updateSeenCount() {
  const count = Object.keys(state.seen).length;
  const el = document.getElementById('seen-count');
  el.textContent = `(${count})`;
  el.classList.toggle('visible', count > 0);
}

// ─── LOADING-STATE FLAVOR PHRASES ─────────────────────────────────────────────
// Cycle through these in the search loading state so the wait feels playful
// instead of stale. Cinema/video-store themed.
const LOADING_PHRASES = [
  'Checking the projection booth…',
  'Heading to Blockbuster…',
  'Browsing the new releases…',
  'Buttering the popcorn…',
  'Asking the usher…',
  'Cueing the trailers…',
  'Dimming the lights…',
  'Rewinding the VHS…',
  'Consulting the critics…',
  'Counting rotten tomatoes…',
  'Finding the perfect seat…',
  'Stay tuned…',
];
let _loadingPhraseTimer = null;

function startLoadingPhraseCycle() {
  const el = document.querySelector('#loading .loading-text');
  if (!el) return;
  // Random starting phrase so successive searches don't always begin the same.
  let idx = Math.floor(Math.random() * LOADING_PHRASES.length);
  el.textContent = LOADING_PHRASES[idx];
  if (_loadingPhraseTimer) clearInterval(_loadingPhraseTimer);
  _loadingPhraseTimer = setInterval(() => {
    idx = (idx + 1) % LOADING_PHRASES.length;
    el.textContent = LOADING_PHRASES[idx];
  }, 2200);
}

function stopLoadingPhraseCycle() {
  if (_loadingPhraseTimer) {
    clearInterval(_loadingPhraseTimer);
    _loadingPhraseTimer = null;
  }
}

// Watch #loading's display style — cycle when shown, stop when hidden.
// Avoids touching every show/hide call site (there are ~10 of them).
function initLoadingPhraseCycler() {
  const loadingEl = document.getElementById('loading');
  if (!loadingEl) return;
  const update = () => {
    const visible = loadingEl.style.display && loadingEl.style.display !== 'none';
    if (visible) {
      if (!_loadingPhraseTimer) startLoadingPhraseCycle();
    } else {
      stopLoadingPhraseCycle();
    }
  };
  new MutationObserver(update).observe(loadingEl, { attributes: true, attributeFilter: ['style'] });
}

State.load();
primeTmdbCachesFromState();
updateWantCount();
updateSeenCount();
initDiscoverCarousels();
initSyncCodeInput();
initVersionFooter();
initLoadingPhraseCycler();
initTrailerSourceToggle();
updateTrailerModeVisibility();
// Keep the shared rows current without a reload: check for new
// recommendations and for changes to a linked partner's lists whenever the
// app comes back into view, and every couple of minutes while it sits open.
function refreshSharedQuietly() {
  if (document.visibilityState !== 'visible') return;
  if (typeof renderInboxCarousel === 'function') renderInboxCarousel(true);
  if (typeof refreshTogetherQuietly === 'function') refreshTogetherQuietly();
}
document.addEventListener('visibilitychange', refreshSharedQuietly);
setInterval(refreshSharedQuietly, 60 * 1000);

// Fetch the "did you mean" title dictionary in the background so the first
// misspelled search doesn't have to wait for it.
setTimeout(() => { loadTitleDictionary(); }, 2500);

// ─── NAV ──────────────────────────────────────────────────────────────────────
function showPage(page) {
  if (page !== 'discover' && trailerMode.active) closeTrailerMode();
  clearWatchlistFocus();
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  if (page === 'watchlist') renderWatchlist();
  if (page === 'seen') renderSeenList();
  if (page === 'settings') renderSettingsPage();
  if (page === 'nope') renderNopeList();
  if (page === 'discover') updateTrailerModeVisibility();
}

// ─── SETTINGS PAGE ─────────────────────────────────────────────────────────
function renderSettingsPage() {
  const s = state.settings || {};
  initVersionFooter(); // re-check, so a newer version shows up here

  // Library stats — counts for Seen / Watchlist / Nope plus a combined
  // total next to the section heading. All three tiles are clickable and
  // route to their respective library pages.
  const seenCount = Object.keys(state.seen).length;
  const wantCount = Object.keys(state.want).length;
  const nopeCount = Object.keys(state.nope).length;
  const seenCountEl = document.getElementById('stat-seen-count');
  const wantCountEl = document.getElementById('stat-want-count');
  const nopeCountEl = document.getElementById('stat-nope-count');
  const libTotalEl = document.getElementById('stat-library-total');
  if (seenCountEl) seenCountEl.textContent = seenCount;
  if (wantCountEl) wantCountEl.textContent = wantCount;
  if (nopeCountEl) nopeCountEl.textContent = nopeCount;
  if (libTotalEl) libTotalEl.textContent = `(${seenCount + wantCount + nopeCount})`;

  // Filter controls — sync values from state.
  const ageEl = document.getElementById('setting-age-limit');
  if (ageEl) ageEl.value = s.ageLimit == null ? '' : String(s.ageLimit);

  for (const key of ['englishOnly', 'hideNoProviders', 'hideNoTrailer', 'onlyMyProviders', 'togetherKeepSeen', 'preferNewer']) {
    const el = document.querySelector(`[data-action="toggle-setting"][data-key="${key}"]`);
    if (el) el.checked = !!s[key];
  }

  const ratingEl = document.getElementById('setting-min-rating');
  const ratingValEl = document.getElementById('setting-min-rating-value');
  const minR = s.minRating || 0;
  if (ratingEl) ratingEl.value = String(minR);
  if (ratingValEl) ratingValEl.textContent = minR === 0 ? 'No filter' : `${minR}% or higher`;

  // Provider chip grid.
  const grid = document.getElementById('provider-grid');
  if (grid) {
    const selected = new Set(s.myProviders || []);
    grid.innerHTML = CURATED_PROVIDERS.map(name => {
      const cls = selected.has(name) ? 'provider-chip selected' : 'provider-chip';
      const safe = name.replace(/"/g, '&quot;');
      return `<div class="${cls}" data-action="toggle-provider" data-provider="${safe}">${name}</div>`;
    }).join('');
  }

  // AI Provider section.
  const aiProviderEl = document.getElementById('setting-ai-provider');
  const provider = s.aiProvider || 'anthropic';
  if (aiProviderEl) {
    // Mark options that already have a key configured with a ✓ so the user
    // can tell at a glance which providers are wired up.
    for (const opt of aiProviderEl.options) {
      const base = AI_PROVIDER_LABELS[opt.value] || opt.value;
      opt.textContent = ApiKeys.get(opt.value) ? `${base} ✓` : base;
    }
    aiProviderEl.value = provider;
  }
  const aiKeyEl = document.getElementById('setting-ai-key');
  const meta = AI_PROVIDER_META[provider] || AI_PROVIDER_META.anthropic;
  if (aiKeyEl) {
    aiKeyEl.value = ApiKeys.get(provider);
    aiKeyEl.placeholder = meta.placeholder;
    aiKeyEl.type = 'password'; // always re-mask on (re-)render
  }

  // Custom-provider extras: only visible when 'custom' is the active provider.
  const isCustom = provider === 'custom';
  const customBaseRow = document.getElementById('setting-custom-baseurl-row');
  const customModelRow = document.getElementById('setting-custom-model-row');
  if (customBaseRow) customBaseRow.style.display = isCustom ? '' : 'none';
  if (customModelRow) customModelRow.style.display = isCustom ? '' : 'none';
  if (isCustom) {
    const customBaseEl = document.getElementById('setting-custom-baseurl');
    const customModelEl = document.getElementById('setting-custom-model');
    const ca = s.customAi || {};
    if (customBaseEl) customBaseEl.value = ca.baseUrl || '';
    if (customModelEl) customModelEl.value = ca.model || '';
  }

  const helpLinkEl = document.getElementById('ai-provider-help-link');
  const helpHintEl = document.getElementById('ai-provider-help-hint');
  if (helpHintEl) {
    // Custom mode has a fundamentally different hint (no fixed console URL).
    helpHintEl.style.display = isCustom ? 'none' : '';
  }
  const customHintEl = document.getElementById('ai-provider-custom-hint');
  if (customHintEl) {
    customHintEl.style.display = isCustom ? '' : 'none';
  }
  if (helpLinkEl && !isCustom) {
    helpLinkEl.innerHTML = `<a href="${meta.consoleUrl}" target="_blank" rel="noopener">${meta.consoleLabel}</a>`;
  }
  const aiStatusEl = document.getElementById('ai-key-status');
  if (aiStatusEl) {
    aiStatusEl.textContent = '';
    aiStatusEl.classList.remove('success', 'error');
  }

  renderFamilySettings();
  renderTogetherSettings();
  renderAiSpend();
}

// ─── FAMILY PASSCODE HANDLERS ──────────────────────────────────────────────
function renderFamilySettings() {
  const el = document.getElementById('setting-family-code');
  if (el) { el.value = FamilyCode.get(); el.type = 'password'; }
  const statusEl = document.getElementById('family-code-status');
  if (statusEl) { statusEl.textContent = ''; statusEl.classList.remove('success', 'error'); }
}

function handleSetFamilyCode(value) {
  FamilyCode.set(value);
  resumeFamilyAi(); // a new passcode deserves a fresh try
  refreshDiscoverFilters();
  if (typeof initDiscoverCarousels === 'function') initDiscoverCarousels();
}

function handleClearFamilyCode() {
  FamilyCode.set('');
  resumeFamilyAi();
  renderFamilySettings();
  const statusEl = document.getElementById('family-code-status');
  if (statusEl) statusEl.textContent = 'Passcode removed.';
  refreshDiscoverFilters();
}

// Talks to the proxy directly (not via callAI) so it can say exactly what's
// wrong instead of silently dropping to no-AI mode.
async function handleTestFamilyCode() {
  const statusEl = document.getElementById('family-code-status');
  const inputEl = document.getElementById('setting-family-code');
  if (!statusEl) return;
  statusEl.classList.remove('success', 'error');
  if (inputEl && inputEl.value.trim() !== FamilyCode.get()) handleSetFamilyCode(inputEl.value);
  const code = FamilyCode.get();
  if (!code) {
    statusEl.textContent = 'Enter the passcode first.';
    statusEl.classList.add('error');
    return;
  }
  statusEl.textContent = 'Checking…';
  try {
    const res = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyCode: code, tier: 'fast', max_tokens: 10,
        messages: [{ role: 'user', content: 'Reply with just OK.' }],
      }),
    });
    if (res.ok) {
      resumeFamilyAi();
      try { recordAiSpend(true, await res.json()); } catch {}
      statusEl.textContent = '✓ You\'re in. Smart search and picks are on.';
      statusEl.classList.add('success');
      if (typeof initDiscoverCarousels === 'function') initDiscoverCarousels();
      return;
    }
    let data = {};
    try { data = await res.json(); } catch {}
    if (data.code === 'FAMILY_LIMIT') {
      statusEl.textContent = '✓ Passcode accepted. Smart features are resting right now and will come back on their own.';
      statusEl.classList.add('success');
    } else {
      statusEl.textContent = `✗ ${data.error || 'That didn\'t work. Try again.'}`;
      statusEl.classList.add('error');
    }
  } catch (e) {
    statusEl.textContent = '✗ Couldn\'t reach the server.';
    statusEl.classList.add('error');
  }
}

// Display labels for the AI provider dropdown — kept here so renderSettings
// can suffix a ✓ when the corresponding key slot is populated.
const AI_PROVIDER_LABELS = {
  anthropic: 'Claude (Anthropic)',
  openai: 'ChatGPT (OpenAI)',
  google: 'Gemini (Google)',
  xai: 'Grok (xAI)',
  groq: 'Groq (Llama)',
  fal: 'fal.ai (Claude)',
  custom: 'Custom (OpenAI-compatible)',
};

// Per-provider metadata for the Settings UI: what the key looks like (used
// as input placeholder) and where the user goes to get one. The 'custom'
// entry has no fixed console URL — the hint text changes shape entirely
// when the user selects it (see renderSettingsPage).
const AI_PROVIDER_META = {
  anthropic: { placeholder: 'sk-ant-...', consoleUrl: 'https://console.anthropic.com/', consoleLabel: 'console.anthropic.com' },
  openai:    { placeholder: 'sk-...',     consoleUrl: 'https://platform.openai.com/api-keys', consoleLabel: 'platform.openai.com' },
  google:    { placeholder: 'AIza...',    consoleUrl: 'https://aistudio.google.com/app/apikey', consoleLabel: 'aistudio.google.com' },
  xai:       { placeholder: 'xai-...',    consoleUrl: 'https://console.x.ai/', consoleLabel: 'console.x.ai' },
  groq:      { placeholder: 'gsk_...',    consoleUrl: 'https://console.groq.com/keys', consoleLabel: 'console.groq.com' },
  fal:       { placeholder: 'fal key (id:secret)', consoleUrl: 'https://fal.ai/dashboard/keys', consoleLabel: 'fal.ai/dashboard/keys' },
  custom:    { placeholder: 'API key for your custom endpoint' },
};

function handleToggleSetting(key, checked) {
  State.updateSettings({ [key]: !!checked });
  if (key === 'togetherKeepSeen' || key === 'preferNewer') rebuildTogetherOrder();
  if (key === 'preferNewer' && checked && typeof initDiscoverCarousels === 'function') initDiscoverCarousels();
  refreshDiscoverFilters();
  if (key === 'searchHideTagged') {
    const section = document.getElementById('search-chooser-section');
    if (section && section.style.display !== 'none') renderChooser();
  }
}

function handleSetAgeLimit(value) {
  const n = value === '' ? null : parseInt(value, 10);
  State.updateSettings({ ageLimit: isNaN(n) ? null : n });
  refreshDiscoverFilters();
}

function handleSetMinRating(value) {
  const n = parseInt(value, 10) || 0;
  // Update the visible label as the user drags, before committing on change.
  const lbl = document.getElementById('setting-min-rating-value');
  if (lbl) lbl.textContent = n === 0 ? 'No filter' : `${n}% or higher`;
  State.updateSettings({ minRating: n });
  refreshDiscoverFilters();
}

function handleToggleProvider(name) {
  const current = new Set(state.settings?.myProviders || []);
  if (current.has(name)) current.delete(name);
  else current.add(name);
  State.updateSettings({ myProviders: [...current] });
  // Re-render the grid in place to flip the .selected class without a full
  // page repaint.
  renderSettingsPage();
  refreshDiscoverFilters();
  // Go find what the newly picked services have (no-op if nothing changed).
  for (const key of Object.keys(recsCarousels)) addProviderPicks(key);
}

// ─── AI PROVIDER HANDLERS ──────────────────────────────────────────────────
function handleSetAiProvider(value) {
  State.updateSettings({ aiProvider: value });
  // Re-populate the key input from the new provider's slot.
  renderSettingsPage();
  refreshDiscoverFilters();
}

function handleSetAiKey(value) {
  let provider = state.settings?.aiProvider || 'anthropic';
  // Groq and Grok are easy to mix up. A Groq key (gsk_…) pasted while Grok
  // is selected gets filed under Groq, and the picker switches to match.
  if (provider === 'xai' && /^gsk_/.test((value || '').trim())) {
    provider = 'groq';
    State.updateSettings({ aiProvider: 'groq' });
    ApiKeys.set(provider, value);
    renderSettingsPage();
    showToast('That\'s a Groq key — switched the provider to Groq');
  }
  ApiKeys.set(provider, value);
  refreshAiProviderDropdownLabels();
  // Re-render visible discover surfaces so adding/removing a key re-evaluates
  // carousel visibility and "AI features available" gates.
  refreshDiscoverFilters();
  // Re-init carousels so any sections that were hidden under no-key get a
  // chance to populate now that AI fallback is available.
  if (typeof initDiscoverCarousels === 'function') initDiscoverCarousels();
}

function handleSetCustomBaseUrl(value) {
  const customAi = { ...(state.settings?.customAi || {}), baseUrl: (value || '').trim() };
  State.updateSettings({ customAi });
  refreshDiscoverFilters();
}

function handleSetCustomModel(value) {
  const customAi = { ...(state.settings?.customAi || {}), model: (value || '').trim() };
  State.updateSettings({ customAi });
  refreshDiscoverFilters();
}

// Updates only the option text on the AI provider <select> — used after a
// key is added/removed so the ✓ marker reflects current state without a
// full Settings re-render (which would clobber the in-flight input value).
function refreshAiProviderDropdownLabels() {
  const el = document.getElementById('setting-ai-provider');
  if (!el) return;
  for (const opt of el.options) {
    const base = AI_PROVIDER_LABELS[opt.value] || opt.value;
    opt.textContent = ApiKeys.get(opt.value) ? `${base} ✓` : base;
  }
}

function handleToggleKeyVisibility() {
  const el = document.getElementById('setting-ai-key');
  if (!el) return;
  el.type = el.type === 'password' ? 'text' : 'password';
}

function handleClearAiKey() {
  const provider = state.settings?.aiProvider || 'anthropic';
  ApiKeys.clear(provider);
  const inputEl = document.getElementById('setting-ai-key');
  if (inputEl) inputEl.value = '';
  const statusEl = document.getElementById('ai-key-status');
  if (statusEl) {
    statusEl.textContent = 'Key removed.';
    statusEl.classList.remove('success', 'error');
  }
  refreshAiProviderDropdownLabels();
  refreshDiscoverFilters();
}

async function handleTestAiKey() {
  const statusEl = document.getElementById('ai-key-status');
  if (!statusEl) return;
  statusEl.classList.remove('success', 'error');

  // Commit whatever's in the input first, in case the user clicked Test
  // before the input's change event fired (e.g., paste then immediately click).
  const inputEl = document.getElementById('setting-ai-key');
  if (inputEl && inputEl.value !== ApiKeys.get(state.settings?.aiProvider || 'anthropic')) {
    handleSetAiKey(inputEl.value);
  }

  if (!hasAiKey()) {
    statusEl.textContent = 'Enter a key first.';
    statusEl.classList.add('error');
    return;
  }
  statusEl.textContent = 'Testing…';
  try {
    const data = await callAI({
      tier: 'fast',
      max_tokens: 10,
      messages: [{ role: 'user', content: 'Reply with just OK.' }],
    });
    const text = data?.content?.[0]?.text || '';
    statusEl.textContent = text ? `✓ Connected. (${text.trim().slice(0, 30)})` : '✓ Connected.';
    statusEl.classList.add('success');
  } catch (e) {
    statusEl.textContent = `✗ ${e.message || 'Failed to reach AI provider.'}`;
    statusEl.classList.add('error');
  }
}

function resetDiscover() {
  showPage('discover');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.nav-btn').classList.add('active');
  document.getElementById('search-input').value = '';
  document.getElementById('featured-section').style.display = 'none';
  document.getElementById('search-chooser-section').style.display = 'none';
  document.getElementById('error-state').style.display = 'none';
  document.getElementById('loading').style.display = 'none';
  hideAiKeyCta();
  document.getElementById('discover-carousels').style.display = '';
  viewHistory.length = 0;
  currentFeatured = null;
  currentMultiSearch = null;
  resetChooserState();
  initDiscoverCarousels();
  updateTrailerModeVisibility();
}

// ─── SEARCH FOR SHOW (from Seen/Watchlist) ──────────────────────────────────
function searchForShow(title) {
  showPage('discover');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.nav-btn').classList.add('active'); // first nav-btn = Discover
  document.getElementById('search-input').value = title;
  doSearch();
}

// ─── CENTRAL EVENT DELEGATION ─────────────────────────────────────────────────
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;

  const action = el.dataset.action;
  const id = el.dataset.id;

  switch (action) {
    // ─── NAV ─────────────────────────────────────────────────────────
    case 'reset-discover':
      resetDiscover();
      break;
    case 'show-page':
      showPage(el.dataset.page);
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      if (el.classList.contains('nav-btn')) {
        el.classList.add('active');
      } else {
        // Internal link (e.g. a Library stats tile) — highlight the
        // matching nav button so the user has a normal sense of where
        // they are. Nope has no nav button of its own, so it falls back
        // to keeping the gear active (it's a sub-page of Settings).
        const targetPage = el.dataset.page === 'nope' ? 'settings' : el.dataset.page;
        const navBtn = document.querySelector(`.nav-btn[data-page="${targetPage}"]`);
        if (navBtn) navBtn.classList.add('active');
      }
      break;

    // ─── SETTINGS ────────────────────────────────────────────────────
    case 'export-data':
      exportData();
      break;
    case 'import-click':
      document.getElementById('import-file').click();
      break;
    case 'cloud-sync':
      cloudSync();
      break;
    case 'refresh-app':
      refreshApp();
      break;
    case 'toggle-provider':
      handleToggleProvider(el.dataset.provider);
      break;
    case 'toggle-key-visibility':
      handleToggleKeyVisibility();
      break;
    case 'test-ai-key':
      handleTestAiKey();
      break;
    case 'clear-ai-key':
      handleClearAiKey();
      break;
    case 'test-family-code':
      handleTestFamilyCode();
      break;
    case 'clear-family-code':
      handleClearFamilyCode();
      break;
    case 'toggle-family-visibility': {
      const fEl = document.getElementById('setting-family-code');
      if (fEl) fEl.type = fEl.type === 'password' ? 'text' : 'password';
      break;
    }
    case 'rec-open':
      handleRecOpen(id);
      break;
    case 'rec-send':
      handleRecSend(id, el);
      break;
    case 'search-beyond-filters':
      searchBeyondFilters();
      break;
    case 'search-results-more':
      searchResultsMore();
      break;
    case 'save-partner':
      handleSavePartner();
      break;
    case 'remove-partner':
      handleRemovePartner();
      break;

    // ─── SEARCH ──────────────────────────────────────────────────────
    case 'do-search':
      doSearch();
      break;
    case 'chooser-prev':
      chooserPrev(el.dataset.bucket);
      break;
    case 'chooser-next':
      chooserNext(el.dataset.bucket);
      break;

    // ─── CAROUSELS ───────────────────────────────────────────────────
    case 'carousel-prev':
      carouselPrev(el.dataset.type);
      break;
    case 'carousel-next':
      carouselNext(el.dataset.type);
      break;

    // ─── SIMILAR GRID NAV ────────────────────────────────────────────
    case 'similar-prev':
      similarPrev();
      break;
    case 'similar-next':
      similarNext();
      break;
    case 'go-back':
      goBack();
      break;

    // ─── ITEM NAVIGATION ─────────────────────────────────────────────
    case 'load-item':
      loadItem(id);
      break;
    case 'load-item-direct': {
      const item = getStoredItem(id);
      if (item) {
        // Watchlist carousel → land on that item in the watchlist list.
        // Other carousels → load the featured detail page.
        if (el.closest('#wl-car-track') || el.closest('#watching-car-track')) {
          navigateToWatchlistItem(item.id);
        } else {
          loadItemDirect(item);
        }
      }
      break;
    }

    // ─── TOGGLE ACTIONS ──────────────────────────────────────────────
    case 'toggle-seen':
      toggleSeen(id, el);
      break;
    case 'toggle-want':
      toggleWant(id, el);
      break;
    case 'toggle-nope':
      toggleNope(id, el);
      break;
    case 'toggle-watching':
      toggleWatching(id, el);
      break;

    // ─── RATING ──────────────────────────────────────────────────────
    case 'set-rating':
      setRating(id, el.dataset.rating, el);
      break;

    // ─── REMOVE ──────────────────────────────────────────────────────
    case 'remove-want':
      removeFromWant(id);
      break;
    case 'remove-seen':
      removeFromSeen(id);
      break;

    // ─── WATCHLIST → SEEN (with rating prompt) ───────────────────────
    case 'watchlist-mark-seen':
      markWatchlistSeen(id);
      break;
    case 'rating-modal-pick':
      pickRatingFromModal(id, el.dataset.rating);
      break;
    case 'rating-modal-close':
      closeRatingModal();
      break;

    // ─── NOPE PAGE ACTIONS ───────────────────────────────────────────
    case 'nope-mark-seen':
      moveNopeToSeen(id);
      break;
    case 'nope-mark-want':
      moveNopeToWant(id);
      break;
    case 'nope-remove':
      removeFromNope(id);
      break;

    // ─── TRAILERS ────────────────────────────────────────────────────
    case 'open-trailer':
      openTrailerModal(el.dataset.key);
      break;
    case 'close-trailer':
      closeTrailerModal();
      break;
    case 'play-trailer': {
      const item = getStoredItem(id);
      if (item) {
        el.textContent = '⏳';
        playTrailer(item.title, item.year, el);
      }
      break;
    }

    // ─── TRAILER MODE ────────────────────────────────────────────────
    case 'tm-play':
      startTrailerMode();
      break;
    case 'tm-close':
      closeTrailerMode();
      break;
    case 'tm-skip':
      advanceQueue('skip');
      break;
    case 'tm-seen':
      if (trailerMode.current) State.addSeen(trailerMode.current);
      advanceQueue('seen');
      break;
    case 'tm-want':
      if (trailerMode.current) State.addWant(trailerMode.current);
      advanceQueue('want');
      break;
    case 'tm-nope':
      if (trailerMode.current) State.addNope(trailerMode.current);
      advanceQueue('nope');
      break;
    case 'tm-unmute':
      tmUnmute();
      break;

    // ─── LOAD MORE ───────────────────────────────────────────────────
    case 'load-more-watchlist':
      loadMoreWatchlist();
      break;
    case 'load-more-filtered-watchlist':
      loadMoreFilteredWatchlist();
      break;
    case 'load-more-seen':
      loadMoreSeen();
      break;
    case 'load-more-nope':
      loadMoreNope();
      break;

    // ─── SEARCH TITLE ────────────────────────────────────────────────
    case 'search-title':
      searchForShow(el.dataset.title);
      break;
  }
});

// ─── SWIPE TO PAGE ───────────────────────────────────────────────────────────
// Swipe left/right on any row of cards to page it, same as tapping the row's
// arrows. Works for every carousel (Discover rows, search buckets) and the
// "You might also like" grid, because it simply presses that row's own
// prev/next button.
(function initSwipePaging() {
  const SWIPE_MIN_PX = 45;       // shorter than this is a tap or a wobble
  const SWIPE_MAX_MS = 700;      // slower than this is a drag, not a swipe
  let start = null;
  let suppressClickUntil = 0;

  function rowFor(target) {
    const track = target.closest && target.closest('.carousel-track, .similar-grid');
    if (!track) return null;
    const section = track.classList.contains('similar-grid')
      ? track.closest('.featured-section')
      : track.closest('.carousel-section');
    if (!section) return null;
    const find = (suffix) => [...section.querySelectorAll('.carousel-arrow')]
      .find(b => (b.dataset.action || '').endsWith(suffix));
    return { track, prev: find('-prev'), next: find('-next') };
  }

  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { start = null; return; }
    const row = rowFor(e.target);
    if (!row) { start = null; return; }
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY, at: Date.now(), row };
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (!start) return;
    const s = start;
    start = null;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Date.now() - s.at > SWIPE_MAX_MS) return;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    // A swipe must never also count as a tap on the card under the thumb.
    suppressClickUntil = Date.now() + 300;

    const btn = dx < 0 ? s.row.next : s.row.prev;
    if (!btn || btn.disabled) {
      // Nothing further that way — a small nudge so the swipe isn't ignored silently.
      if (s.row.track.animate) {
        s.row.track.animate(
          [{ transform: 'translateX(0)' }, { transform: `translateX(${dx < 0 ? -14 : 14}px)` }, { transform: 'translateX(0)' }],
          { duration: 220, easing: 'ease-out' });
      }
      return;
    }
    btn.click();
    // The row re-renders in place; slide the new cards in from the swipe side.
    const track = s.row.track.isConnected ? s.row.track : null;
    if (track && track.animate) {
      track.animate(
        [{ transform: `translateX(${dx < 0 ? 28 : -28}px)`, opacity: 0.35 }, { transform: 'translateX(0)', opacity: 1 }],
        { duration: 200, easing: 'ease-out' });
    }
  }, { passive: true });

  document.addEventListener('touchcancel', () => { start = null; }, { passive: true });

  // Capture phase: swallow the click a browser may synthesize after a swipe,
  // but let our own btn.click() (untrusted event) through.
  document.addEventListener('click', (e) => {
    if (e.isTrusted && Date.now() < suppressClickUntil) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
})();

// ─── INPUT / CHANGE EVENT DELEGATION ─────────────────────────────────────────
document.getElementById('search-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doSearch();
});
document.getElementById('import-file').addEventListener('change', importData);
document.getElementById('seen-search').addEventListener('input', filterSeenList);
document.getElementById('seen-sort').addEventListener('change', filterSeenList);
document.getElementById('watchlist-search').addEventListener('input', () => { clearWatchlistFocus(); filterWatchlist(); });
document.getElementById('watchlist-sort').addEventListener('change', () => { clearWatchlistFocus(); filterWatchlist(); });
document.getElementById('nope-search').addEventListener('input', filterNopeList);
document.getElementById('nope-sort').addEventListener('change', filterNopeList);

// Settings page: delegate change events for the filter toggles and age-limit
// select. Buttons + provider chips already handled via the click switch.
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'toggle-setting') {
    handleToggleSetting(el.dataset.key, el.checked);
  } else if (action === 'set-age-limit') {
    handleSetAgeLimit(el.value);
  } else if (action === 'set-min-rating') {
    handleSetMinRating(el.value);
  } else if (action === 'set-ai-provider') {
    handleSetAiProvider(el.value);
  } else if (action === 'set-ai-key') {
    // Listening to `change` (commit on blur / Enter), not `input`, so we
    // don't write to localStorage on every keystroke.
    handleSetAiKey(el.value);
  } else if (action === 'set-family-code') {
    handleSetFamilyCode(el.value);
  } else if (action === 'set-custom-baseurl') {
    handleSetCustomBaseUrl(el.value);
  } else if (action === 'set-custom-model') {
    handleSetCustomModel(el.value);
  }
});

// Range slider: live-update the label as the user drags, before commit.
// Only the visible value updates here — the full filter re-run happens on
// 'change' (above) so we don't thrash on every pixel of slider movement.
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-action="set-min-rating"]');
  if (!el) return;
  const n = parseInt(el.value, 10) || 0;
  const lbl = document.getElementById('setting-min-rating-value');
  if (lbl) lbl.textContent = n === 0 ? 'No filter' : `${n}% or higher`;
});

// ─── TOAST ───────────────────────────────────────────────────────────────────
let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ─── GENRE EMOJI ─────────────────────────────────────────────────────────────
function genreEmoji(genres) {
  const g = (genres || '').toLowerCase();
  if (g.includes('horror')) return '👻';
  if (g.includes('sci-fi') || g.includes('science fiction')) return '🚀';
  if (g.includes('comedy')) return '😂';
  if (g.includes('romance')) return '💕';
  if (g.includes('thriller') || g.includes('mystery')) return '🔍';
  if (g.includes('animation') || g.includes('anime')) return '✨';
  if (g.includes('crime')) return '🔫';
  if (g.includes('action') || g.includes('adventure')) return '⚡';
  if (g.includes('drama')) return '🎭';
  if (g.includes('documentary')) return '🎬';
  if (g.includes('fantasy')) return '🧙';
  return '🎞️';
}

// ─── TMDB GENRE ID → NAME MAPPING ────────────────────────────────────────────
const TMDB_GENRES = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
  80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
  14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction',
  10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western',
  10759: 'Action & Adventure', 10762: 'Kids', 10763: 'News',
  10764: 'Reality', 10765: 'Sci-Fi & Fantasy', 10766: 'Soap',
  10767: 'Talk', 10768: 'War & Politics'
};

function tmdbGenreIdsToString(genreIds) {
  if (!genreIds || !Array.isArray(genreIds)) return '';
  return genreIds.map(id => TMDB_GENRES[id]).filter(Boolean).join(', ');
}

function tmdbResultToItem(tmdbItem) {
  const isMovie = tmdbItem.media_type === 'movie' || (tmdbItem.title && !tmdbItem.name);
  const title = isMovie ? tmdbItem.title : tmdbItem.name;
  const year = (isMovie ? tmdbItem.release_date : tmdbItem.first_air_date || '').slice(0, 4);
  const genres = tmdbGenreIdsToString(tmdbItem.genre_ids);
  // Truncate to first 2 sentences so cards stay compact
  const raw = tmdbItem.overview || '';
  const sentences = raw.match(/[^.!?]+[.!?]+/g);
  const description = sentences ? sentences.slice(0, 2).join('').trim() : raw;
  const mediaType = isMovie ? 'movie' : 'tv';

  // Pre-cache TMDB ID, poster, and rating so subsequent lookups are instant
  const cacheKey = `${title}::${year}`;
  if (tmdbItem.id && !tmdbIdCache[cacheKey]) {
    tmdbIdCache[cacheKey] = { tmdbId: tmdbItem.id, mediaType };
  }
  if (tmdbItem.poster_path && !posterCache[cacheKey]) {
    posterCache[cacheKey] = `https://image.tmdb.org/t/p/w342${tmdbItem.poster_path}`;
  }
  if (typeof tmdbItem.vote_average === 'number' && ratingCache[cacheKey] === undefined) {
    const rating = Math.round(tmdbItem.vote_average * 10);
    const voteCount = tmdbItem.vote_count || 0;
    ratingCache[cacheKey] = { rating, voteCount };
    persistRatingToState(title, year, rating, voteCount);
  }

  return {
    id: normalizeId(title, year),
    title,
    type: isMovie ? 'Movie' : 'TV Show',
    year,
    genres,
    description,
    language: tmdbItem.original_language || null,
    // Carried onto the item so it's still known after the user saves it.
    tmdbId: tmdbItem.id || undefined,
    mediaType,
    posterPath: tmdbItem.poster_path || undefined,
  };
}

async function fetchTmdbRecommendations(item, count = 4, kind = 'recommendations', page = 1) {
  await fetchPoster(item.title, item.year);
  const info = getTmdbInfo(item.title, item.year);
  if (!info) return null;

  try {
    const res = await fetch(`/api/tmdb-recommendations?id=${info.tmdbId}&type=${info.mediaType}&kind=${kind}&page=${page}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.results || data.results.length === 0) return null;

    const items = data.results
      .filter(r => r.overview && (r.title || r.name))
      .map(tmdbResultToItem);

    const filtered = filterResults(items).filter(i => !shownIds.has(i.id));
    return filtered.length > 0 ? filtered.slice(0, count) : null;
  } catch (err) {
    console.warn(`TMDB ${kind} failed:`, err.message);
    return null;
  }
}

async function fetchClaudeSimilar(title, type, year, count = 4) {
  // Soft-AI: callers always try fetchTmdbRecommendations first and only call
  // this if TMDB returned null. Without a key, return null so the caller
  // continues with whatever TMDB produced (or an empty grid).
  if (!hasAiKey()) return null;

  const prompt = `You are a film and TV expert for Flickpick.

The user just selected: "${title}" (${type}, ${year})

Return ONLY a JSON object with exactly this structure, no markdown:
{
  "similar": [
    {
      "id": "unique-slug",
      "title": "Title",
      "type": "TV Show" or "Movie",
      "year": "2022",
      "genres": "Comedy, Drama",
      "description": "1-2 sentence factual description of what this show/movie is about.",
      "blurb": "1 sentence about why a fan of the selected title would enjoy this.",
      "emoji": "single relevant emoji"
    }
  ]
}

Return exactly ${count} similar titles. Real, well-known titles only. Lowercase hyphenated ids.
IMPORTANT: "description" must be a factual synopsis — NOT a recommendation.
Put the recommendation reason in "blurb".` + getExclusionList();

  try {
    const data = await callAIWithTimeout({
      tier: 'fast',
      max_tokens: count <= 4 ? 1000 : 2500,
      messages: [{ role: "user", content: prompt }],
    });
    const result = parseClaudeJSON(data.content[0].text);
    return filterResults(normalizeItems(result.similar));
  } catch (e) {
    if (e.code === 'NO_AI_KEY' || e.code === 'AI_TIMEOUT') return null;
    throw e;
  }
}

// ─── MULTI-TITLE SEARCH ──────────────────────────────────────────────────────
async function fetchClaudeMultiSimilar(titles, count = 4) {
  const exclusion = getExclusionList() + getShownExclusion();
  const titleList = titles.map(t => `"${t}"`).join(', ');
  const prompt = `You are a film and TV expert for Flickpick.

The user listed these titles as reference points: ${titleList}.

Recommend ${count} shows or movies that share the COMMON themes, tone, pacing, and sensibilities of ALL of those titles together — not similar to just one. Find the through-line between them and surface titles that scratch that same itch.${exclusion}

Return ONLY a JSON object with exactly this structure, no markdown:
{
  "similar": [
    {
      "id": "unique-slug",
      "title": "Title",
      "type": "TV Show" or "Movie",
      "year": "2022",
      "genres": "Comedy, Drama",
      "description": "1-2 sentence factual synopsis of what this show/movie is about.",
      "blurb": "1 sentence about why a fan of those reference titles would enjoy this.",
      "emoji": "single relevant emoji"
    }
  ]
}

Return exactly ${count} titles. Real, well-known titles only. Lowercase hyphenated ids. Dig deep — surface lesser-known gems alongside the obvious picks. IMPORTANT: "description" must be a factual synopsis — NOT a recommendation. Put the recommendation reason in "blurb".`;

  // Hard-AI surface — no TMDB substitute for "common DNA across multiple
  // titles." If no key, propagate NoAiKeyError so the search caller can show
  // the CTA empty state.
  const data = await callAI({
    tier: 'fast',
    max_tokens: count <= 4 ? 1500 : 2800,
    messages: [{ role: "user", content: prompt }],
  });
  const result = parseClaudeJSON(data.content[0].text);
  return filterResults(normalizeItems(result.similar || []));
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderMultiSearchHeader(titles) {
  const list = titles.map(t => `<span class="multi-search-title">${escapeHtml(t)}</span>`).join('<span class="multi-search-sep">,</span> ');
  document.getElementById('featured-card').innerHTML = `
    <div class="multi-search-header">
      <div class="multi-search-label">Searched for shows like</div>
      <div class="multi-search-titles">${list}</div>
    </div>
  `;
}

async function doMultiSearch(titles) {
  currentFeatured = null;
  currentMultiSearch = titles;

  document.getElementById('featured-section').style.display = 'none';
  document.getElementById('error-state').style.display = 'none';
  hideAiKeyCta();
  document.getElementById('discover-carousels').style.display = 'none';
  hideTrailerModeSection();
  document.getElementById('loading').style.display = 'block';
  document.getElementById('search-btn').disabled = true;
  viewHistory.length = 0;
  updateBackButton();

  try {
    resetSuggestionPool();

    renderMultiSearchHeader(titles);

    document.getElementById('loading').style.display = 'none';
    document.getElementById('featured-section').style.display = 'block';

    const grid = document.getElementById('similar-grid');
    grid.innerHTML = Array(GRID_SIZE).fill(renderPlaceholderCard()).join('');

    const similar = await fetchClaudeMultiSimilar(titles, GRID_SIZE);
    renderSimilar(similar || []);
  } catch (e) {
    document.getElementById('loading').style.display = 'none';
    if (e.code === 'NO_AI_KEY') {
      showAiKeyCta();
    } else {
      console.error('Multi-search error:', e);
      document.getElementById('error-state').style.display = 'block';
    }
  }

  document.getElementById('search-btn').disabled = false;
}

// ─── SEARCH ──────────────────────────────────────────────────────────────────
async function doSearch() {
  const query = document.getElementById('search-input').value.trim();
  if (!query) return;

  // Multi-title search: comma-separated input → recommendations that thread
  // the common DNA of all listed titles.
  const titles = query.split(',').map(s => s.trim()).filter(Boolean);
  if (titles.length >= 2) {
    return doMultiSearch(titles);
  }

  currentMultiSearch = null;

  document.getElementById('featured-section').style.display = 'none';
  document.getElementById('error-state').style.display = 'none';
  hideAiKeyCta();
  document.getElementById('discover-carousels').style.display = 'none';
  hideTrailerModeSection();
  document.getElementById('search-chooser-section').style.display = 'none';
  document.getElementById('loading').style.display = 'block';
  document.getElementById('search-btn').disabled = true;
  viewHistory.length = 0;
  currentFeatured = null;
  resetChooserState();
  updateBackButton();

  try {
    // ─── TMDB-first ────────────────────────────────────────────────────────
    // For exact-title queries ("The Avengers", "The Fall Guy", "Daredevil")
    // TMDB returns the literal matches instantly. Skip Claude entirely when
    // we have a clear TMDB hit — Claude (especially Haiku) tends to drift
    // toward thematic recs even when the user typed a literal title.
    let tmdbHits = await fetchTmdbExactHits(query);

    // Nothing literal — maybe it's just misspelled. Work out the intended
    // title and search for that instead.
    if (tmdbHits.length === 0) {
      const fix = await findTypoHits(query);
      if (fix) {
        tmdbHits = fix.hits;
        if (fuzzyNormalize(fix.corrected) !== fuzzyNormalize(query)) {
          showToast(`Showing results for "${fix.corrected}"`);
        }
      }
    }

    if (tmdbHits.length > 0) {
      document.getElementById('loading').style.display = 'none';

      if (tmdbHits.length === 1) {
        // Single clear TMDB match: featured card directly.
        const item = tmdbHits[0];
        resetSuggestionPool();
        renderFeatured(item);
        document.getElementById('featured-section').style.display = 'block';

        const grid = document.getElementById('similar-grid');
        grid.innerHTML = Array(GRID_SIZE).fill(renderPlaceholderCard()).join('');

        let similar = await fetchTmdbRecommendations(item, GRID_SIZE);
        if (!similar) {
          similar = []; // the grid's filler digs deeper (database first, AI last)
        }
        renderSimilar(similar || []);
        document.getElementById('search-btn').disabled = false;
        return;
      }

      // Multiple TMDB hits → chooser. Items already on the user's
      // seen/nope lists are dropped (they're not "new finds"); items in
      // their watchlist are routed to the Watchlist bucket.
      tmdbHits.forEach(registerItem);
      chooserState.query = query;
      chooserState.pool = tmdbHits;
      chooserState.mode = 'title';
      chooserState.beyond = false;
      chooserState.dryRounds = 0;
      chooserState.limit = 0;
      chooserState.pages = { new: 0, want: 0, seen: 0, nope: 0 };
      chooserState.fetching = false;
      chooserState.exhausted = false;
      chooserState.fetchCount = 0;
      viewHistory.push(snapshotChooserState());
      updateBackButton();
      renderChooser();
      document.getElementById('search-btn').disabled = false;
      return;
    }

    // ─── Claude fallback ──────────────────────────────────────────────────
    // No TMDB title match — query is fuzzy ("spy shows") or descriptive
    // ("that show with the bear chef"). Hand off to Claude for thematic.
    const libraryContext = buildLibraryContextForSearch();
    const librarySection = libraryContext
      ? `\nThe user already has these titles in their lists. **Identify any that genuinely match the search and include them in your candidates list FIRST**, before adding fresh suggestions. Use the exact title and year as written here so it can be matched back to the user's records.\n\n${libraryContext}\n`
      : '';

    const prompt = `You are a film and TV expert assistant for a streaming recommendation app called Flickpick.

The user searched for: "${query}"
The search may contain spelling mistakes — work out what they meant.
${librarySection}
Return ONLY a JSON object (no markdown, no explanation) with this exact structure:
{
  "kind": "title" or "list" or "open",
  "complete": true or false,
  "roster": [],
  "candidates": [
    {
      "id": "unique-slug-no-spaces",
      "title": "Exact title",
      "type": "TV Show" or "Movie",
      "year": "2015",
      "genres": "Action, Drama",
      "description": "2-3 sentence description of what this show/movie is about.",
      "blurb": "One short phrase distinguishing THIS version from siblings (e.g. 'Charlie Cox Netflix series', 'Ben Affleck 2003 movie').",
      "emoji": "single relevant emoji"
    }
  ]
}

Return up to ${CHOOSER_INITIAL_COUNT} candidates. Order matters: list any matching items from the user's lists FIRST (sorted by relevance to the query), then fresh recommendations to fill the rest of the slots.

Each candidate must be a DISTINCT WORK (different productions — not different seasons of the same show).

- If the query unambiguously refers to one work (e.g. "Severance"), return 1 candidate.
- If multiple distinct works share the title (e.g. "Daredevil" → 2003 movie, 2015 Netflix series, 2025 Born Again, 1989 TV movie), return all major versions.
- If the query is fuzzy/descriptive or thematic (e.g. "Spy Movies", "that show with the bear chef", "shows like the Diplomat"), surface every relevant item from the user's lists you can find AND fresh suggestions, up to ${CHOOSER_INITIAL_COUNT} total.

"kind" says what sort of search this is:
- "title": they are looking for a particular work.
- "list": the query names a definite, factual set with a right answer (e.g. "Best Picture Academy Award winners", "Pixar movies", "James Bond films", "movies directed by Christopher Nolan", "Emmy winners for best drama"). For a "list", return ONLY true members of that set. Be exact: "Best Picture winners" means films that WON Best Picture, not nominees, not winners of other Oscars, not acclaimed dramas. Never pad with titles that are merely similar or also good. Order them the way a person would expect (award winners newest first; a series in release order).
- "open": a taste or theme with no fixed membership (e.g. "great sci-fi", "cozy mysteries"). Return the strongest matches first.
"complete" is true only if these candidates are everything there is (a "list" with nothing left to add).
"roster" is for a "list" search ONLY. Put EVERY member of the set in it, up to 150, in order, each as {"t":"Exact Title","y":"2016","k":"movie"} ("k" is "movie" or "tv"), and leave "candidates" as an empty array. Roster rules: only official members of exactly the set named. For an award, that means winners of that exact award only: no nominees, no other categories, no one-off or alternate awards from the same ceremony. Include the most recent members you know of. If you are not sure a title belongs, leave it out. For "title" and "open" searches leave "roster" empty.

${searchFilterHint()}
${_settings().searchHideTagged ? "For a descriptive or thematic query, the user only wants titles that are NOT already on their lists: do not return anything from their lists, only fresh suggestions." : ''}

Use real, well-known titles. The "id" must be lowercase with hyphens only. The "blurb" should be ≤6 words and help the user pick the right version.`;

    // Hard-AI fallback: TMDB-first already handled exact matches above. If
    // we're here, the query is fuzzy/thematic — Claude is the only path.
    // NoAiKeyError propagates to the outer catch which shows the CTA.
    const data = await callAI({
      // Fast tier: speed > polish for the bucketed chooser UX. Each provider
      // maps 'fast' to its cheap/quick model (Haiku, gpt-4o-mini, etc.).
      tier: 'fast',
      max_tokens: 4500,
      messages: [{ role: "user", content: prompt }],
    });

    const parsed = parseClaudeJSON(data.content[0].text);
    const rawCandidates = Array.isArray(parsed?.candidates) ? parsed.candidates : [];
    const candidates = rawCandidates.slice(0, CHOOSER_INITIAL_COUNT).map(normalizeItem);
    const searchKind = parsed?.kind === 'list' ? 'list' : 'open';
    const searchComplete = parsed?.complete === true;
    const searchRoster = searchKind === 'list' ? cleanRoster(parsed?.roster) : [];

    document.getElementById('loading').style.display = 'none';

    if (searchRoster.length >= 2) {
      // A factual list: the roster IS the result, in its order. Each title
      // is filled in from the movie database as the user scrolls.
      resetChooserState();
      chooserState.query = query;
      chooserState.mode = 'ai';
      chooserState.kind = 'list';
      chooserState.roster = searchRoster;
      viewHistory.push(snapshotChooserState());
      updateBackButton();
      renderChooser();
      loadMoreChooserCandidates();
    } else if (candidates.length === 0 && anySearchFilterActive()) {
      // Nothing came back, and filters were narrowing the search: say so and
      // offer the same search with the filters off, rather than a dead end.
      resetChooserState();
      chooserState.query = query;
      chooserState.mode = 'ai';
      chooserState.roster = null;
      chooserState.rosterPending = false;
      chooserState.loadError = false;
      chooserState.kind = searchKind;
      chooserState.exhausted = true;
      viewHistory.push(snapshotChooserState());
      renderChooser();
    } else if (candidates.length === 0) {
      document.getElementById('error-state').style.display = 'block';
    } else if (candidates.length === 1) {
      // Unambiguous match — render featured directly (today's UX).
      resetSuggestionPool();
      renderFeatured(candidates[0]);
      document.getElementById('featured-section').style.display = 'block';

      const grid = document.getElementById('similar-grid');
      grid.innerHTML = Array(GRID_SIZE).fill(renderPlaceholderCard()).join('');

      let similar = await fetchTmdbRecommendations(candidates[0], GRID_SIZE);
      if (!similar) {
        similar = []; // the grid's filler digs deeper (database first, AI last)
      }
      renderSimilar(similar || []);
    } else {
      // Ambiguous / fuzzy — show the bucketed chooser.
      candidates.forEach(registerItem);
      chooserState.query = query;
      chooserState.pool = candidates;
      chooserState.mode = 'ai';
      chooserState.roster = null;
      chooserState.rosterPending = false;
      chooserState.loadError = false;
      chooserState.kind = searchKind;
      chooserState.keepIds = new Set();
      chooserState.beyond = false;
      chooserState.dryRounds = 0;
      chooserState.limit = 0;
      chooserState.pages = { new: 0, want: 0, seen: 0, nope: 0 };
      chooserState.fetching = false;
      chooserState.exhausted = false;
      chooserState.fetchCount = 0;
      // Only believe "that's all of them" when it came back short of a full
      // batch; a full batch saying it's complete is the model being lazy.
      if (searchComplete && searchKind === 'list' && candidates.length < CHOOSER_INITIAL_COUNT) chooserState.exhausted = true;
      if (searchKind === 'list' && !chooserState.exhausted) fetchListRoster(query);
      // Push a chooser entry so the back button returns here from any picked item.
      viewHistory.push(snapshotChooserState());
      updateBackButton();
      renderChooser();
    }

  } catch(e) {
    document.getElementById('loading').style.display = 'none';
    if (e.code === 'NO_AI_KEY') {
      showAiKeyCta();
    } else {
      console.error('Search error:', e);
      document.getElementById('error-state').style.display = 'block';
    }
  }

  document.getElementById('search-btn').disabled = false;
}

// ─── SEARCH CHOOSER (disambiguation, bucketed by user state) ────────────────
// Robust state lookup: exact id first, then title+year fallback so items saved
// long ago (with slightly different id normalization) still match. Returns the
// list name ('want' / 'seen' / 'nope') the item is in, or null.
function findItemInState(item) {
  const id = item.id;
  if (state.want[id]) return 'want';
  if (state.seen[id]) return 'seen';
  if (state.nope[id]) return 'nope';

  // Try the canonical id we'd compute from this item's title+year. Catches
  // items saved with slightly different id-normalization than what Claude /
  // TMDB returned this time.
  const renormId = normalizeId(item.title, item.year);
  if (renormId !== id) {
    if (state.want[renormId]) return 'want';
    if (state.seen[renormId]) return 'seen';
    if (state.nope[renormId]) return 'nope';
  }

  const t = (item.title || '').toLowerCase().trim();
  const y = String(item.year || '');
  if (!t) return null;

  // Fallback 1: exact title+year match.
  for (const list of ['want', 'seen', 'nope']) {
    for (const sid in state[list]) {
      const s = state[list][sid];
      if ((s.title || '').toLowerCase().trim() === t && String(s.year || '') === y) {
        return list;
      }
    }
  }

  // Fallback 2: title-only match — only when at least one side is missing
  // a year. Don't collapse distinct works that share a title (e.g. the 2003
  // and 2015 "Daredevil") when both years are present and differ.
  if (t) {
    for (const list of ['want', 'seen', 'nope']) {
      for (const sid in state[list]) {
        const s = state[list][sid];
        const sTitle = (s.title || '').toLowerCase().trim();
        const sYear = String(s.year || '');
        if (sTitle === t && (!y || !sYear)) return list;
      }
    }
  }

  return null;
}

function bucketizeChooserPool(pool) {
  // Restored chooser: use the bucket layout captured when the user last saw
  // this view. Items that have since moved into the user's lists get re-routed,
  // but NEW items aren't re-filtered against current async-filter cache state.
  if (chooserState.bucketSnapshot) {
    const idToItem = {};
    for (const item of pool) idToItem[item.id] = item;
    const buckets = { new: [], want: [], seen: [], nope: [] };
    for (const bucketName of CHOOSER_BUCKETS) {
      const ids = chooserState.bucketSnapshot[bucketName] || [];
      for (const id of ids) {
        const item = idToItem[id];
        if (!item) continue;
        const list = findItemInState(item);
        // Always-current routing: items follow their current classification
        // regardless of which bucket they were in when the snapshot was taken.
        // The snapshot only dictates ORDERING / PRESENCE in the pool.
        if (list === 'seen') buckets.seen.push(item);
        else if (list === 'nope') buckets.nope.push(item);
        else if (list === 'want') buckets.want.push(item);
        else buckets.new.push(item);
      }
    }
    return buckets;
  }

  const buckets = { new: [], want: [], seen: [], nope: [] };
  for (const item of pool) {
    const list = findItemInState(item);
    // NEW FINDS is strictly unclassified items. Items already on a user list
    // surface in their own buckets so you can see "yes, the app knows about
    // this title" instead of getting silently swallowed.
    if (list === 'seen') buckets.seen.push(item);
    else if (list === 'nope') buckets.nope.push(item);
    else if (list === 'want') buckets.want.push(item);
    else if (passesFilters(item)) buckets.new.push(item);
  }
  return buckets;
}

function clampChooserPages(buckets) {
  for (const name of CHOOSER_BUCKETS) {
    const total = buckets[name].length;
    const maxPage = Math.max(0, Math.ceil(total / CHOOSER_PAGE_SIZE) - 1);
    if (chooserState.pages[name] > maxPage) chooserState.pages[name] = maxPage;
    if (chooserState.pages[name] < 0) chooserState.pages[name] = 0;
  }
}

// Carousel-style loading placeholder so chooser cards match the discover-page
// look (smaller cards with poster + Title (rating) + mini action row).
const CHOOSER_LOADING_CARD = `<div class="carousel-item carousel-item-loading"><div class="carousel-item-placeholder"><div class="loading-spinner" style="width:24px;height:24px;margin:0 auto"></div></div><div class="carousel-item-title" style="color:var(--text-muted)">Loading...</div></div>`;

function renderChooserBucket(name, items) {
  const section = document.getElementById(`chooser-bucket-${name}`);
  const grid = document.getElementById(`chooser-grid-${name}`);
  if (!section || !grid) return;

  const empty = document.getElementById(`chooser-empty-${name}`);
  const isNew = name === 'new';

  if (items.length === 0) {
    if (isNew && chooserState.pool.length > 0) {
      section.style.display = '';
      if (chooserState.fetching) {
        // Mid-lazy-load: show placeholders so user sees "more coming"
        grid.style.display = '';
        grid.innerHTML = Array(CHOOSER_PAGE_SIZE).fill(CHOOSER_LOADING_CARD).join('');
        if (empty) empty.style.display = 'none';
      } else {
        // No more incoming: show the empty hint
        grid.innerHTML = '';
        grid.style.display = 'none';
        if (empty) empty.style.display = '';
      }
    } else {
      section.style.display = 'none';
    }
    updateChooserArrows(name, 0);
    return;
  }

  section.style.display = '';
  grid.style.display = '';
  if (empty) empty.style.display = 'none';

  const page = chooserState.pages[name] || 0;
  const start = page * CHOOSER_PAGE_SIZE;
  const slice = items.slice(start, start + CHOOSER_PAGE_SIZE);
  // Carousel-item style cards matching the discover-page "Based On What You
  // Love" row: poster + Title (rating) + mini Trailer/Seen/Want/Nope row.
  let html = slice.map(item => renderCarouselItem(item, true)).join('');
  if (isNew && chooserState.fetching && slice.length < CHOOSER_PAGE_SIZE) {
    const pad = CHOOSER_PAGE_SIZE - slice.length;
    html += Array(pad).fill(CHOOSER_LOADING_CARD).join('');
  }
  grid.innerHTML = html;
  slice.forEach(item => {
    loadCarouselPoster(item);
    loadTrailerBtnFor(item.id, item.title, item.year);
    // Only the NEW bucket gets the lazy-then-hide async filter check; user-list
    // buckets always show their matches regardless of filter settings.
    if (isNew) kickAsyncFilterCheck(item, debouncedRenderChooser);
  });

  updateChooserArrows(name, items.length);
}

function updateChooserArrows(name, totalItems) {
  const section = document.getElementById(`chooser-bucket-${name}`);
  if (!section) return;
  const prev = section.querySelector(`[data-action="chooser-prev"][data-bucket="${name}"]`);
  const next = section.querySelector(`[data-action="chooser-next"][data-bucket="${name}"]`);
  const page = chooserState.pages[name] || 0;
  const lastPage = Math.max(0, Math.ceil(totalItems / CHOOSER_PAGE_SIZE) - 1);
  if (prev) prev.disabled = page <= 0;
  if (next) {
    // Allow Next on the last page of NEW if we can still lazy-load more.
    const canFetchMore = name === 'new' && !chooserState.exhausted && !chooserState.fetching;
    next.disabled = page >= lastPage && !canFetchMore;
  }
}

// ─── SEARCH RESULTS ─────────────────────────────────────────────────────────
// A search is a search: show EVERY match for what was typed, whether or not
// the user has seen it, and whatever their discovery filters say. Each card's
// Seen / Want / Nope buttons show where that title already stands. (This
// replaced a bucketed "New Finds / Already Seen…" view that ran matches
// through the discovery filters — so searching for an older film you hadn't
// tagged could show nothing at all.)
const SEARCH_RESULTS_STEP = 12;

// The filters currently narrowing a search, in the user's words.
function activeFilterNames() {
  const s = _settings();
  const out = [];
  if (s.ageLimit) out.push(`last ${s.ageLimit} year${s.ageLimit === 1 ? '' : 's'}`);
  if (s.minRating > 0) out.push(`rated ${s.minRating}% or better`);
  if (s.englishOnly) out.push('English only');
  if (s.onlyMyProviders && s.myProviders && s.myProviders.length > 0) out.push('on my providers');
  if (s.hideNoProviders) out.push('streaming somewhere');
  if (s.hideNoTrailer) out.push('has a trailer');
  return out;
}

function anySearchFilterActive() {
  const s = _settings();
  return !!(s.ageLimit || s.englishOnly || anyAsyncFilterActive());
}

// A plain-English line telling the AI what the user's filters allow, so a
// "great sci-fi" search with "last 5 years" set doesn't come back with a list
// of classics that then all get hidden.
function searchFilterHint() {
  const s = _settings();
  const parts = [];
  if (s.ageLimit) parts.push(`released in ${new Date().getFullYear() - s.ageLimit + 1} or later`);
  if (s.englishOnly) parts.push('English-language');
  if (s.minRating > 0) parts.push(`well reviewed (around ${s.minRating}% or better)`);
  if (s.onlyMyProviders && s.myProviders && s.myProviders.length > 0) parts.push(`streaming on ${s.myProviders.join(', ')}`);
  if (parts.length === 0) return '';
  return `The user's filters only allow titles that are: ${parts.join('; ')}. Apart from titles already on the user's lists, only return titles that fit. If you are running out of good matches that fit, return fewer (or none) rather than weaker ones.`;
}

// Two kinds of search share this view:
//  - 'title'  ("top gun"): every match, filters ignored.
//  - 'ai'     ("great sci-fi"): a browse. Respects the discovery filters
//    (things already on the user's lists always show), keeps loading as you
//    scroll, and at the end offers to search beyond the filters.
function chooserVisibleItems() {
  const seenIds = new Set();
  const all = chooserState.pool.filter(i => i && i.id && !seenIds.has(i.id) && seenIds.add(i.id));
  if (chooserState.mode !== 'ai') return { all, visible: all, waiting: 0 };
  // "New to me only": leave out what was already on the user's lists when it
  // turned up. Anything they tag from these results stays put (kept by id),
  // so cards don't vanish under their thumb.
  const hideTagged = !!_settings().searchHideTagged;
  if (!chooserState.keepIds) chooserState.keepIds = new Set();
  let waiting = 0;
  const visible = all.filter(item => {
    if (findItemInState(item)) {
      return !hideTagged || chooserState.keepIds.has(item.id);
    }
    chooserState.keepIds.add(item.id);
    if (chooserState.beyond) return true;
    if (!passesFilters(item)) return false;
    if (!filterVerdictReady(item)) {
      waiting++;
      ensureFilterVerdict(item, debouncedRenderChooser);
      return false;
    }
    return true;
  });
  return { all, visible, waiting };
}

function renderChooser() {
  document.getElementById('search-chooser-query').textContent = chooserState.query;
  const section = document.getElementById('search-chooser-section');
  const grid = document.getElementById('search-results-grid');
  const empty = document.getElementById('search-results-empty');
  const moreBtn = document.getElementById('search-results-more');
  const endBox = document.getElementById('search-results-end');
  const browse = chooserState.mode === 'ai';

  const { all, visible, waiting } = chooserVisibleItems();
  if (!chooserState.limit) chooserState.limit = SEARCH_RESULTS_STEP;
  const shown = browse ? visible : visible.slice(0, chooserState.limit);
  const busy = chooserState.fetching || waiting > 0 || (browse && !!chooserState.rosterPending);

  const cols = getCarouselPageSize();
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  // Skip the rebuild when the same cards are already up (keeps posters steady).
  const sig = `${cols}|${shown.map(i => i.id).join(',')}|${busy ? 1 : 0}`;
  if (grid.dataset.sig !== sig) {
    grid.dataset.sig = sig;
    grid.innerHTML = shown.map(item => renderCarouselItem(item, true)).join('')
      + (busy ? Array(cols).fill(CHOOSER_LOADING_CARD).join('') : '');
    shown.forEach(item => {
      loadCarouselPoster(item);
      loadTrailerBtnFor(item.id, item.title, item.year);
    });
  }
  grid.style.display = shown.length || busy ? '' : 'none';

  const canFetch = browse && !chooserState.exhausted && !chooserState.fetching && hasAiKey();
  const failed = browse && !!chooserState.loadError && canFetch;
  const hidden = visible.length - shown.length;
  const atEnd = !busy && !canFetch && hidden === 0;
  const filtered = browse && !chooserState.beyond && anySearchFilterActive();
  const hideTagged = browse && !!_settings().searchHideTagged;
  const taggedHidden = hideTagged ? all.filter(i => findItemInState(i) && !chooserState.keepIds.has(i.id)).length : 0;

  if (empty) {
    const nothing = !browse && shown.length === 0 && !busy;
    empty.style.display = nothing ? '' : 'none';
    empty.textContent = 'Nothing matched. Check the spelling, or try fewer words.';
  }
  if (moreBtn) {
    moreBtn.style.display = hidden > 0 || canFetch ? '' : 'none';
    moreBtn.textContent = hidden > 0 ? `Show ${Math.min(hidden, SEARCH_RESULTS_STEP)} more` : (failed ? 'Try again' : 'Load more');
  }
  if (endBox) {
    // End of a browse: say so, and if filters were narrowing it, offer to
    // run the same search with the filters off.
    endBox.style.display = browse && (atEnd || (failed && !busy)) ? '' : 'none';
    let endText;
    if (failed) {
      endText = "Couldn't load more just now.";
    } else if (filtered) {
      endText = `${shown.length ? "That's everything that fits" : 'Nothing fits'} your filters (${activeFilterNames().join(', ')}).`;
    } else {
      endText = shown.length ? "That's everything we could find for this search." : 'Nothing new turned up for this search.';
    }
    if (!failed && taggedHidden > 0) endText += ` ${taggedHidden} more ${taggedHidden === 1 ? 'is' : 'are'} already on your lists; untick the box above to see ${taggedHidden === 1 ? 'it' : 'them'}.`;
    document.getElementById('search-results-end-text').textContent = endText;
    document.getElementById('search-beyond-btn').style.display = filtered && !failed ? '' : 'none';
  }
  const newOnly = document.getElementById('search-new-only');
  if (newOnly) {
    newOnly.style.display = browse ? '' : 'none';
    document.getElementById('search-hide-tagged').checked = !!_settings().searchHideTagged;
  }
  section.style.display = 'block';
  document.getElementById('featured-section').style.display = 'none';
  // "More like <top hit>" only makes sense when the search was for a title.
  if (browse) {
    _searchSimilarFor = '';
    const sim = document.getElementById('search-similar');
    if (sim) sim.style.display = 'none';
  } else {
    renderSearchSimilar(all[0]);
  }
  maybeAutoLoadSearch();
}

function searchResultsMore() {
  if (chooserState.mode !== 'ai') {
    chooserState.limit = (chooserState.limit || SEARCH_RESULTS_STEP) + SEARCH_RESULTS_STEP;
    renderChooser();
    return;
  }
  chooserState.loadError = false;
  loadMoreChooserCandidates().then(renderChooser);
}

// Same search, filters off: reveal what the filters were hiding and carry on
// loading without telling the AI about them.
function searchBeyondFilters() {
  chooserState.beyond = true;
  chooserState.loadError = false;
  chooserState.exhausted = false;
  chooserState.fetchCount = 0;
  chooserState.dryRounds = 0;
  renderChooser();
}

// Keep a browse going: when the bottom of the results is on (or near) the
// screen and there's more to fetch, fetch it. Checked after each render and
// as the page scrolls.
let _autoLoadTimer = null;
function maybeAutoLoadSearch() {
  if (_autoLoadTimer) return;
  _autoLoadTimer = setTimeout(() => {
    _autoLoadTimer = null;
    if (chooserState.mode !== 'ai' || chooserState.exhausted || chooserState.fetching || chooserState.loadError || !hasAiKey()) return;
    const section = document.getElementById('search-chooser-section');
    const btn = document.getElementById('search-results-more');
    if (!section || section.style.display === 'none' || !btn || btn.offsetParent === null) return;
    if (btn.getBoundingClientRect().top > window.innerHeight + 700) return;
    loadMoreChooserCandidates().then(renderChooser);
  }, 250);
}
window.addEventListener('scroll', maybeAutoLoadSearch, { passive: true });

// "More like <top match>" under the results — database lookups only, so it
// works with no smart features set up. These ARE discovery, so they respect
// the filters and leave out what's already tagged; each is shown only once
// its filter check is in.
let _searchSimilarFor = '';
async function renderSearchSimilar(top) {
  const section = document.getElementById('search-similar');
  const grid = document.getElementById('search-similar-grid');
  if (!section || !grid) return;
  if (!top) { section.style.display = 'none'; _searchSimilarFor = ''; return; }
  const key = `${chooserState.query}|${top.id}`;
  if (_searchSimilarFor === key) return;
  _searchSimilarFor = key;
  section.style.display = 'none';
  try {
    const inResults = new Set(chooserState.pool.map(i => i.id));
    let found = [];
    for (const kind of ['recommendations', 'similar']) {
      const got = await fetchTmdbRecommendations(top, 20, kind);
      if (got) found.push(...got.filter(i => !inResults.has(i.id) && !found.some(f => f.id === i.id)));
      if (found.length >= 8) break;
    }
    if (_searchSimilarFor !== key) return;
    found = found.filter(passesFilters).slice(0, 12);
    await Promise.race([
      Promise.all(found.map(i => ensureFilterVerdict(i))),
      new Promise(resolve => setTimeout(resolve, 4000)),
    ]);
    if (_searchSimilarFor !== key) return;
    const cols = getCarouselPageSize();
    const picks = found.filter(i => filterVerdictReady(i) && passesFilters(i)).slice(0, cols * 2);
    if (picks.length === 0) return;
    picks.forEach(registerItem);
    document.getElementById('search-similar-label').textContent = `More like ${top.title}`;
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    grid.innerHTML = picks.map(item => renderCarouselItem(item, true)).join('');
    picks.forEach(item => { loadCarouselPoster(item); loadTrailerBtnFor(item.id, item.title, item.year); });
    section.style.display = '';
  } catch (e) { /* the results themselves are what matter */ }
}

function rebucketChooser() {
  renderChooser();
}

function chooserPrev(name) {
  if (chooserState.pages[name] > 0) chooserState.pages[name]--;
  const buckets = bucketizeChooserPool(chooserState.pool);
  renderChooserBucket(name, buckets[name]);
}

function chooserNext(name) {
  const buckets = bucketizeChooserPool(chooserState.pool);
  const total = buckets[name].length;
  const lastPage = Math.max(0, Math.ceil(total / CHOOSER_PAGE_SIZE) - 1);

  if (chooserState.pages[name] < lastPage) {
    chooserState.pages[name]++;
    renderChooserBucket(name, buckets[name]);
  } else if (name === 'new' && !chooserState.exhausted && !chooserState.fetching) {
    // Show placeholders, then fetch and re-render when ready.
    const grid = document.getElementById('chooser-grid-new');
    if (grid) grid.innerHTML = Array(CHOOSER_PAGE_SIZE).fill(CHOOSER_LOADING_CARD).join('');
    loadMoreChooserCandidates().then(() => {
      const fresh = bucketizeChooserPool(chooserState.pool);
      const newLast = Math.max(0, Math.ceil(fresh.new.length / CHOOSER_PAGE_SIZE) - 1);
      if (chooserState.pages.new < newLast) chooserState.pages.new++;
      renderChooserBucket('new', fresh.new);
    });
  }
}

// Fire-and-forget: kicks off lazy-load if the NEW bucket is below target.
function maybeLoadMoreChooserCandidates() {
  if (chooserState.exhausted || chooserState.fetching) return;
  const buckets = bucketizeChooserPool(chooserState.pool);
  if (buckets.new.length < CHOOSER_NEW_TARGET) {
    loadMoreChooserCandidates();
  }
}

// Build a list of items to exclude from Claude's next response: everything
// already in the chooser pool, plus everything the user has already classified
// (seen/want/nope). This makes lazy-load results land in NEW FINDS rather than
// re-surfacing items the user has already processed.
function buildChooserExclusion() {
  // Always skip what's already in the results. The user's own lists are only
  // skipped when they've asked for "new to me"; otherwise a search shows
  // everything that matches, with their Seen / Want / Nope lit.
  const items = [...chooserState.pool];
  // (For "new to me", name the most recent 150 so the AI steers away from
  // them; the full library would make every request huge and slow. Anything
  // that slips through is hidden on this side anyway. A factual list skips
  // this: its members are what they are.)
  if (_settings().searchHideTagged && chooserState.kind !== 'list') {
    const mine = [...Object.values(state.seen), ...Object.values(state.want), ...Object.values(state.nope)]
      .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)).slice(0, 150);
    items.push(...mine);
  }
  const seen = new Set();
  const out = [];
  for (const i of items) {
    if (i && i.id && i.title && !seen.has(i.id)) {
      seen.add(i.id);
      out.push(i);
    }
  }
  return out;
}

// Build a compact library context for the FIRST search prompt so Claude can
// identify items already on the user's lists that match the query (e.g.
// "Spy Movies" → surface their saved Pine Gap, Mission Impossible, etc.).
// Sorted by addedAt desc and capped to keep prompt size bounded — 100 most
// recent is plenty for relevance-driven matching, and keeps prompt small
// enough that Haiku can chew through it quickly.
const LIBRARY_CONTEXT_MAX = 100;
function buildLibraryContextForSearch() {
  const labelled = [];
  for (const i of Object.values(state.want)) labelled.push({ item: i, list: 'WATCHLIST' });
  for (const i of Object.values(state.seen)) labelled.push({ item: i, list: 'SEEN' });
  for (const i of Object.values(state.nope)) labelled.push({ item: i, list: 'NOPED' });

  // Most recent first — when capped, recently-added items survive (more relevant).
  labelled.sort((a, b) => (b.item.addedAt || 0) - (a.item.addedAt || 0));
  const capped = labelled.slice(0, LIBRARY_CONTEXT_MAX);

  const buckets = { WATCHLIST: [], SEEN: [], NOPED: [] };
  for (const { item, list } of capped) {
    if (item && item.title) {
      buckets[list].push(`- ${item.title}${item.year ? ` (${item.year})` : ''}`);
    }
  }

  const sections = [];
  if (buckets.WATCHLIST.length) sections.push(`WATCHLIST (saved for later):\n${buckets.WATCHLIST.join('\n')}`);
  if (buckets.SEEN.length) sections.push(`SEEN:\n${buckets.SEEN.join('\n')}`);
  if (buckets.NOPED.length) sections.push(`NOPED (rejected):\n${buckets.NOPED.join('\n')}`);
  return sections.join('\n\n');
}

// ─── LIST SEARCHES: THE ROSTER ──────────────────────────────────────────────
// For a factual list ("Best Picture winners") the AI is asked ONE more thing:
// the whole list as bare titles and years. That's quick to write and the kind
// of thing it knows cold. Everything else about each title (poster, rating,
// description, which "Moonlight" it is) then comes from the movie database,
// a dozen at a time as the user scrolls. No further AI calls, no drift.
function cleanRoster(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(e => e && typeof e.t === 'string' && e.t.trim())
    .map(e => ({ t: e.t.trim(), y: String(e.y || '').slice(0, 4), k: e.k === 'tv' ? 'tv' : 'movie' }));
}

async function fetchListRoster(query) {
  chooserState.roster = null;
  chooserState.rosterPending = true;
  const prompt = `A user of a movie/TV app searched for: "${query}"
This names a definite, factual set. List EVERY member of exactly that set, up to 150, in the order a person would expect (award winners newest first; a series in release order).
Only official members of exactly the set named. For an award, that means winners of that exact award only: no nominees, no other categories, no one-off or alternate awards from the same ceremony. Include the most recent members you know of. If you are not sure a title belongs, leave it out. Do not add titles that are merely similar or also good.
Return ONLY JSON, no markdown: {"titles":[{"t":"Exact Title","y":"2016","k":"movie"}]}
"k" is "movie" or "tv". Nothing else per entry.`;
  let roster = null;
  try {
    const data = await callAIWithTimeout({ tier: 'fast', max_tokens: 4000, messages: [{ role: 'user', content: prompt }] }, 30000);
    const parsed = parseClaudeJSON(data.content[0].text);
    roster = cleanRoster(parsed?.titles);
  } catch (err) {
    console.warn('List roster failed:', err.message);
  }
  if (chooserState.query !== query) return; // they've searched for something else since
  chooserState.rosterPending = false;
  if (roster && roster.length > 0) {
    chooserState.roster = roster;
    chooserState.exhausted = false;
    chooserState.loadError = false;
  }
  renderChooser();
}

// Look one roster entry up in the movie database.
async function resolveRosterEntry(entry) {
  try {
    const res = await fetch(`/api/tmdb?query=${encodeURIComponent(entry.t)}${entry.y ? `&year=${entry.y}` : ''}`);
    const data = await res.json();
    const match = pickTmdbMatch(data.results, entry.t, entry.y, entry.k);
    if (match && fuzzyNormalize(match.title || match.name || '') === fuzzyNormalize(entry.t)) return tmdbResultToItem(match);
  } catch {}
  // Not found there: still show it, with what the AI gave us.
  return normalizeItem({ title: entry.t, year: entry.y, type: entry.k === 'tv' ? 'TV Show' : 'Movie', genres: '', description: '' });
}

async function loadMoreFromRoster() {
  chooserState.fetching = true;
  renderChooser();
  try {
    const tkey = (title, year) => fuzzyNormalize(title || '');
    const have = new Set(chooserState.pool.map(i => tkey(i.title)));
    const batch = [];
    while (batch.length < CHOOSER_LOAD_MORE_COUNT && chooserState.roster.length > 0) {
      const entry = chooserState.roster.shift();
      if (have.has(tkey(entry.t))) continue;
      have.add(tkey(entry.t));
      batch.push(entry);
    }
    const items = (await Promise.all(batch.map(resolveRosterEntry))).filter(i => i && i.title);
    const ids = new Set(chooserState.pool.map(i => i.id));
    const additions = items.filter(i => !ids.has(i.id) && ids.add(i.id));
    additions.forEach(registerItem);
    chooserState.pool = chooserState.pool.concat(additions);
    if (chooserState.roster.length === 0) chooserState.exhausted = true;
  } catch (err) {
    console.warn('Roster load failed:', err.message);
    chooserState.loadError = true;
  } finally {
    chooserState.fetching = false;
  }
  renderChooser();
}

async function loadMoreChooserCandidates() {
  if (chooserState.kind === 'list' && chooserState.mode === 'ai' && !chooserState.fetching) {
    if (chooserState.rosterPending) return;              // the full list is on its way
    if (Array.isArray(chooserState.roster)) {
      if (chooserState.roster.length === 0) { chooserState.exhausted = true; renderChooser(); return; }
      return loadMoreFromRoster();
    }
  }
  if (chooserState.exhausted || chooserState.fetching || !chooserState.query) return;
  // Without an AI key we have no way to load more candidates beyond what
  // TMDB-first surfaced. Mark exhausted so pagination affordances disable.
  if (!hasAiKey()) {
    chooserState.exhausted = true;
    renderChooser();
    return;
  }
  if (chooserState.fetchCount >= CHOOSER_MAX_FETCHES) {
    chooserState.exhausted = true;
    renderChooser();
    return;
  }

  chooserState.fetching = true;
  chooserState.fetchCount++;
  // Re-render so arrows / loading affordances update.
  renderChooser();

  try {
    const exclude = buildChooserExclusion();
    // A factual list ("Best Picture winners") comes in bigger batches so the
    // whole set arrives in a few rounds.
    const isList = chooserState.kind === 'list';
    const moreCount = isList ? 20 : CHOOSER_LOAD_MORE_COUNT;
    const excludeText = exclude.map(i => `- ${i.title}${i.year ? ` (${i.year})` : ''}`).join('\n');

    const prompt = `You are a film and TV expert assistant for a streaming recommendation app called Flickpick.

The user searched for: "${chooserState.query}"

Already shown (do NOT return any of these again):
${excludeText}

Return ONLY a JSON object (no markdown, no explanation) with this exact structure:
{
  "candidates": [
    {
      "id": "unique-slug-no-spaces",
      "title": "Exact title",
      "type": "TV Show" or "Movie",
      "year": "2015",
      "genres": "Action, Drama",
      "description": "One sentence on what it is.",
      "blurb": "One short distinguishing phrase (≤6 words).",
      "emoji": "single relevant emoji"
    }
  ]
}

${chooserState.beyond ? '' : searchFilterHint()}

${isList
  ? `This search names a definite, factual set. Return up to ${moreCount} ADDITIONAL titles that are TRUE members of exactly that set and are NOT in the list above, continuing in the same order. Be exact about membership (winners are not nominees; one award category is not another). Do NOT pad with titles that are merely similar, related or also good. When every member has been listed, return an empty candidates array: stopping is the right answer.`
  : `Return up to ${moreCount} ADDITIONAL candidates that match the search just as well as the ones above and are NOT in the list above. Real titles only, strongest matches first. Stay on what was asked: do not drift into a broader or neighbouring category to fill the list. If the remaining matches would be weak, return fewer, or an empty candidates array.`}
The "id" must be lowercase with hyphens only.`;

    // Haiku for chooser lazy-load — same trade-off as the initial call.
    // No key → mark exhausted so pagination naturally stops.
    // Fast model, with a time limit: a slow or stuck call must end in a
    // "try again", never in spinners that go on forever.
    const data = await callAIWithTimeout({
      tier: 'fast',
      max_tokens: isList ? 3500 : 2500,
      messages: [{ role: 'user', content: prompt }],
    }, 30000);
    const parsed = parseClaudeJSON(data.content[0].text);
    const fresh = (Array.isArray(parsed?.candidates) ? parsed.candidates : []).map(normalizeItem);
    const existingIds = new Set(chooserState.pool.map(i => i.id));
    const tkey = (i) => `${fuzzyNormalize(i.title || '')}|${i.year || ''}`;
    const existingTitles = new Set(chooserState.pool.map(tkey));
    const additions = fresh.filter(i => i.title && !existingIds.has(i.id) && !existingTitles.has(tkey(i)) && existingTitles.add(tkey(i)));
    additions.forEach(registerItem);
    chooserState.pool = chooserState.pool.concat(additions);
    // If we're on a restored chooser (bucketSnapshot active), append new items
    // to the NEW snapshot so they actually surface — otherwise bucketize would
    // route by snapshot only and skip them.
    if (chooserState.bucketSnapshot) {
      for (const item of additions) chooserState.bucketSnapshot.new.push(item.id);
    }
    if (additions.length === 0) chooserState.exhausted = true;
    // Two rounds in a row with nothing new the user would actually see
    // (filtered out, or already on their lists with "new to me" on): the
    // well has run dry, so stop. A factual list is left to finish itself,
    // since its remaining members may simply all be ones they've seen.
    if (!isList) {
      const hideTagged = !!_settings().searchHideTagged;
      const fits = additions.filter(i => (chooserState.beyond || passesSyncFilters(i)) && !(hideTagged && findItemInState(i))).length;
      chooserState.dryRounds = fits === 0 ? (chooserState.dryRounds || 0) + 1 : 0;
      if (chooserState.dryRounds >= 2) chooserState.exhausted = true;
    }
  } catch (err) {
    console.warn('Chooser load-more failed:', err.message);
    // A failed or timed-out call isn't the end of the list. Stop loading on
    // our own and offer "Try again".
    if (err && err.code === 'NO_AI_KEY') chooserState.exhausted = true;
    else chooserState.loadError = true;
  } finally {
    chooserState.fetching = false;
  }

  // The next round is asked for by maybeAutoLoadSearch, only when the bottom
  // of the list is near the screen, so a search never fetches (and spends)
  // further ahead than the user has scrolled.
  renderChooser();
}

function resetChooserState() {
  chooserState.query = '';
  chooserState.pool = [];
  chooserState.pages = { new: 0, want: 0, seen: 0, nope: 0 };
  chooserState.fetching = false;
  chooserState.exhausted = false;
  chooserState.fetchCount = 0;
  chooserState.bucketSnapshot = null;
  chooserState.keepIds = new Set();
  chooserState.kind = 'open';
  chooserState.roster = null;
  chooserState.rosterPending = false;
  chooserState.loadError = false;
  chooserState.mode = 'title';
  chooserState.beyond = false;
  chooserState.dryRounds = 0;
}

// Capture the current bucket layout (which item IDs are in which bucket) so
// back-navigation restores exactly what the user was seeing. Without this,
// async filter checks that resolve while the user is on the featured page can
// retroactively wipe items from the chooser pool, leaving an empty NEW bucket
// when they hit Back.
function snapshotChooserState() {
  const buckets = bucketizeChooserPool(chooserState.pool);
  return {
    chooser: true,
    query: chooserState.query,
    mode: chooserState.mode,
    beyond: chooserState.beyond,
    kind: chooserState.kind,
    roster: chooserState.roster ? [...chooserState.roster] : null,
    keepIds: new Set(chooserState.keepIds || []),
    limit: chooserState.limit,
    pool: [...chooserState.pool],
    pages: { ...chooserState.pages },
    exhausted: chooserState.exhausted,
    fetchCount: chooserState.fetchCount,
    bucketSnapshot: {
      new: buckets.new.map(i => i.id),
      want: buckets.want.map(i => i.id),
      seen: buckets.seen.map(i => i.id),
      nope: buckets.nope.map(i => i.id),
    },
  };
}

function restoreChooserState(snap) {
  chooserState.query = snap.query;
  chooserState.mode = snap.mode || 'title';
  chooserState.beyond = !!snap.beyond;
  chooserState.kind = snap.kind || 'open';
  chooserState.roster = snap.roster ? [...snap.roster] : null;
  chooserState.rosterPending = false;
  chooserState.keepIds = new Set(snap.keepIds || []);
  chooserState.limit = snap.limit || 0;
  chooserState.pool = [...snap.pool];
  chooserState.pages = { ...snap.pages };
  chooserState.fetching = false;
  chooserState.exhausted = !!snap.exhausted;
  chooserState.fetchCount = snap.fetchCount || 0;
  chooserState.bucketSnapshot = snap.bucketSnapshot || null;
  chooserState.pool.forEach(registerItem);
}

// ─── RENDER FEATURED ─────────────────────────────────────────────────────────
function renderFeatured(item) {
  registerItem(item);
  currentFeatured = item;
  currentMultiSearch = null;
  // Hide the chooser whenever we land on a featured card (e.g., user picked a candidate).
  const chooserSection = document.getElementById('search-chooser-section');
  if (chooserSection) chooserSection.style.display = 'none';
  const seenActive = state.seen[item.id] ? 'active' : '';
  const wantActive = state.want[item.id] ? 'active' : '';
  const nopeActive = state.nope[item.id] ? 'active' : '';
  const emoji = item.emoji || genreEmoji(item.genres);

  // Featured rating slot — included in the meta row, async-filled by loadPosterFor
  // (the rating--featured class signals parens "(87%)" formatting).
  const cachedRating = getCachedRating(item.title, item.year);
  const initialRatingHtml = shouldShowRating(cachedRating)
    ? `<span class="rating rating--featured rating--${ratingTier(cachedRating.rating)}" data-rating-id="${item.id}">(${cachedRating.rating}%)</span>`
    : `<span class="rating rating--featured" data-rating-id="${item.id}"></span>`;

  const isWatching = !!(state.want[item.id] && state.want[item.id].watching);
  const watchingBadge = isWatching ? `<div class="watching-badge" data-watching-badge="${item.id}">🍿</div>` : '';

  document.getElementById('featured-card').innerHTML = `
    ${watchingBadge}
    <div class="featured-poster-placeholder" data-poster-id="${item.id}">
      <span class="poster-emoji">${emoji}</span>
    </div>
    <div class="featured-info">
      <div class="featured-type">${item.type}</div>
      <div class="featured-title">${item.title}</div>
      <div class="featured-meta">
        <span>${item.year}</span>
        <span>${item.genres}</span>
        ${initialRatingHtml}
      </div>
      <div class="featured-desc">${item.description}</div>
      <div class="featured-actions">
        <button class="btn-seen ${seenActive}" data-action="toggle-seen" data-id="${item.id}">
          ${state.seen[item.id] ? '✓ Seen' : 'Mark Seen'}
        </button>
        <button class="btn-want ${wantActive}" data-action="toggle-want" data-id="${item.id}">
          ${state.want[item.id] ? '★ Saved' : '+ Watchlist'}
        </button>
        <button class="btn-nope ${nopeActive}" data-action="toggle-nope" data-id="${item.id}">
          ${state.nope[item.id] ? '✕ Noped' : 'Nope'}
        </button>
        ${renderSendControls(item)}
      </div>
      ${item.recNote ? `<div class="rec-note rec-note--featured">${escapeHtml(partnerLabel())} says: “${escapeHtml(item.recNote)}”</div>` : ''}
      ${renderSendRow(item)}
    </div>
  `;
  loadPosterFor(item.id, item.title, item.year);
  loadFeaturedExtras(item.title, item.year);
  updateBackButton();
}

// ─── RENDER SIMILAR ──────────────────────────────────────────────────────────
function renderSingleCard(item) {
  registerItem(item);
  const seenActive = state.seen[item.id] ? 'active' : '';
  const wantActive = state.want[item.id] ? 'active' : '';
  const nopeActive = state.nope[item.id] ? 'active' : '';
  const emoji = item.emoji || genreEmoji(item.genres);
  const subtitle = item.blurb || item.description;

  // Rating slot — flex-aligned right next to the title. The "rating--titled"
  // class signals to loadPosterFor that this surface uses parens "(87%)".
  const cachedRating = getCachedRating(item.title, item.year);
  const initialRatingHtml = shouldShowRating(cachedRating)
    ? `<span class="rating rating--titled rating--${ratingTier(cachedRating.rating)}" data-rating-id="${item.id}">(${cachedRating.rating}%)</span>`
    : `<span class="rating rating--titled" data-rating-id="${item.id}"></span>`;

  const isWatching = !!(state.want[item.id] && state.want[item.id].watching);
  const watchingBadge = isWatching ? `<div class="watching-badge" data-watching-badge="${item.id}">🍿</div>` : '';

  return `
    <div class="similar-card swapping-in" data-card-id="${item.id}">
      ${watchingBadge}
      <div class="similar-poster-placeholder" data-poster-id="${item.id}" data-action="load-item" data-id="${item.id}">
        ${emoji}
      </div>
      <div class="similar-body" data-action="load-item" data-id="${item.id}">
        <div class="similar-title-row">
          <span class="similar-title">${item.title}</span>
          ${initialRatingHtml}
        </div>
        <div class="similar-subtitle">${subtitle}</div>
      </div>
      <div class="similar-trailer" data-trailer-id="${item.id}" style="display:none">
        <button class="mini-trailer-btn" data-action="play-trailer" data-id="${item.id}">&#9654; Trailer</button>
      </div>
      <div class="similar-actions">
        <button class="mini-btn mini-seen ${seenActive}" data-action="toggle-seen" data-id="${item.id}">
          Seen
        </button>
        <button class="mini-btn mini-want ${wantActive}" data-action="toggle-want" data-id="${item.id}">
          ${state.want[item.id] ? '★' : 'Want'}
        </button>
        <button class="mini-btn mini-nope ${nopeActive}" data-action="toggle-nope" data-id="${item.id}">
          ${state.nope[item.id] ? '✕' : 'Nope'}
        </button>
      </div>
    </div>
  `;
}

function renderPlaceholderCard() {
  const text = poolAiFetches > 0 && poolFetching ? 'Sorting through movies…' : 'Finding more like this…';
  return `<div class="similar-card loading-placeholder"><div class="loading-spinner"></div><div class="loading-placeholder-text">${text}</div></div>`;
}

function renderSimilar(items) {
  items.forEach(item => shownIds.add(item.id));
  suggestionPool = [...items];
  suggestionPageIdx = 0;
  displaySuggestionPage(0);
  fillSuggestionPool();
}

// ─── SUGGESTION POOL & PAGINATION ───────────────────────────────────────────
function displaySuggestionPage(idx) {
  // Apply user filters before paginating so each page is up to GRID_SIZE
  // PASSING items, not gaps.
  // Decide-then-display: stop at the first show whose filter verdict isn't in
  // yet, so cards fill in order and never get swapped out after appearing.
  const passing = suggestionPool.filter(passesFilters);
  const filtered = [];
  let checking = false;
  for (const item of passing) {
    if (!filterVerdictReady(item)) { checking = true; break; }
    filtered.push(item);
  }
  passing.slice(filtered.length, filtered.length + GRID_SIZE * 3)
    .forEach(item => ensureFilterVerdict(item, debouncedDisplaySuggestionPage));
  // Checks came back and left this page short → go get more (or find out
  // there is no more, which is what turns the loading cards off).
  if (!checking && filtered.length < (idx + 1) * GRID_SIZE && !poolFetching && !poolExhausted
      && (currentFeatured || currentMultiSearch)) {
    setTimeout(() => fillSuggestionPool(), 0);
  }
  const start = idx * GRID_SIZE;
  const items = filtered.slice(start, start + GRID_SIZE);
  const grid = document.getElementById('similar-grid');

  // Spinning placeholders are only honest while we expect more items to land
  // (pool is mid-fetch or hasn't been declared exhausted yet). Once the pool
  // is settled and short, leave the gap empty rather than spin forever.
  const expectingMore = checking || poolFetching || !poolExhausted;
  const gap = Math.max(0, GRID_SIZE - items.length);

  // Filter-starved state: pool has items but the user's filters dropped them
  // all. Don't keep spinning forever — surface what's happening.
  const filterStarved = !expectingMore && suggestionPool.length > 0 && items.length === 0;
  if (filterStarved) {
    grid.innerHTML = `
      <div class="grid-empty-state">
        Your filters hid every recommendation TMDB returned for this show.
        <button class="grid-empty-cta" data-action="show-page" data-page="settings">Adjust filters</button>
      </div>`;
    updateSimilarArrows();
    return;
  }

  const placeholders = expectingMore && gap > 0
    ? Array(gap).fill(renderPlaceholderCard()).join('')
    : '';
  grid.innerHTML = items.map(item => renderSingleCard(item)).join('') + placeholders;
  items.forEach(item => {
    loadPosterFor(item.id, item.title, item.year);
    loadTrailerBtnFor(item.id, item.title, item.year);
  });
  updateSimilarArrows();
}

function updateSimilarArrows() {
  const prevBtn = document.getElementById('similar-prev');
  const nextBtn = document.getElementById('similar-next');
  if (!prevBtn || !nextBtn) return;
  prevBtn.disabled = suggestionPageIdx <= 0;
  // Next is always available when we have a featured item OR a multi-search active
  nextBtn.disabled = !currentFeatured && !currentMultiSearch;
}

function similarNext() {
  const nextStart = (suggestionPageIdx + 1) * GRID_SIZE;
  if (nextStart < suggestionPool.length) {
    suggestionPageIdx++;
    displaySuggestionPage(suggestionPageIdx);
    fillSuggestionPool(); // pre-fetch next batch as user pages forward
  } else {
    // No items ready — show placeholders, trigger fetch if needed, and wait
    suggestionPageIdx++;
    const grid = document.getElementById('similar-grid');
    grid.innerHTML = Array(GRID_SIZE).fill(renderPlaceholderCard()).join('');
    updateSimilarArrows();
    fillSuggestionPool();
    waitForPoolPage(suggestionPageIdx);
  }
  window.scrollTo({ top: document.getElementById('similar-grid').offsetTop - 80, behavior: 'smooth' });
}

function waitForPoolPage(targetIdx) {
  const check = setInterval(() => {
    const start = targetIdx * GRID_SIZE;
    if (start < suggestionPool.length) {
      clearInterval(check);
      if (suggestionPageIdx === targetIdx) {
        displaySuggestionPage(targetIdx);
      }
    }
  }, 200);
  setTimeout(() => clearInterval(check), 30000);
}

function similarPrev() {
  if (suggestionPageIdx > 0) {
    suggestionPageIdx--;
    displaySuggestionPage(suggestionPageIdx);
    window.scrollTo({ top: document.getElementById('similar-grid').offsetTop - 80, behavior: 'smooth' });
  }
}

async function fillSuggestionPool() {
  // Count only what can actually be shown. Counting everything fetched made
  // this stop early when filters had hidden most of it — the grid then sat
  // on loading cards forever, neither fetching more nor giving up.
  const buffer = suggestionPool.filter(passesFilters).length - (suggestionPageIdx * GRID_SIZE);
  if (buffer >= POOL_BUFFER || poolFetching) return;
  if (poolExhausted) return; // earlier cycle added nothing new — don't loop
  if (!currentFeatured && !currentMultiSearch) return;
  poolFetching = true;
  updateSimilarArrows();

  try {
    const needed = POOL_BUFFER - buffer;
    let newItems = null;

    if (currentMultiSearch) {
      // Multi-title pagination: refill via Claude with shared-DNA prompt.
      // No TMDB fallback exists for "common DNA across multiple titles" so
      // a NoAiKeyError here means we're out of new items.
      try {
        if (poolAiFetches++ >= POOL_MAX_AI_FETCHES + 2) throw new NoAiKeyError(); // enough for one search
        newItems = await fetchClaudeMultiSimilar(currentMultiSearch, Math.min(needed, 8));
      } catch (e) {
        if (e.code === 'NO_AI_KEY') { newItems = []; }
        else throw e;
      }
    } else {
      // Single-title: TMDB first — "recommended with this", then, once that
      // list is used up, "similar to this" (a different list of up to 20).
      // then deeper pages of each. With a big library most of page one is
      // already tagged, so we keep walking until something new turns up —
      // all quick database lookups, no AI.
      newItems = [];
      let tries = 0;
      while (newItems.length < needed && poolTmdbStep < SIMILAR_TMDB_STEPS.length && tries < SIMILAR_TMDB_STEPS.length) {
        const [kind, page] = SIMILAR_TMDB_STEPS[poolTmdbStep];
        const got = await fetchTmdbRecommendations(currentFeatured, needed - newItems.length, kind, page);
        if (got && got.length) {
          const have = new Set(newItems.map(i => i.id));
          newItems.push(...got.filter(i => !have.has(i.id)));
          // Stay on this page if it may hold more than we took this time.
          if (got.length < needed) poolTmdbStep++;
        } else {
          poolTmdbStep++;
        }
        tries++;
      }
    }

    // AI only once the database has nothing more to offer for this show.
    if (currentFeatured && (!newItems || newItems.length === 0) && poolTmdbStep >= SIMILAR_TMDB_STEPS.length
        && hasAiKey() && poolAiFetches < POOL_MAX_AI_FETCHES) {
      poolAiFetches++;
      // Fallback: Claude batch (single-title path only). Skip when no key —
      // pagination just stops with whatever TMDB delivered.
      const batchSize = Math.min(needed, 8);
      const exclusion = getExclusionList() + getShownExclusion();
      const prompt = `You are a film and TV expert for Flickpick.

The user is exploring titles similar to: "${currentFeatured.title}" (${currentFeatured.type}, ${currentFeatured.year})

They want MORE recommendations beyond what's already been shown.${exclusion}

Return ONLY a JSON object with exactly this structure, no markdown:
{
  "similar": [
    {
      "id": "unique-slug",
      "title": "Title",
      "type": "TV Show" or "Movie",
      "year": "2022",
      "genres": "Comedy, Drama",
      "description": "1-2 sentence factual description of what this show/movie is about.",
      "blurb": "1 sentence about why a fan of the explored title would enjoy this.",
      "emoji": "single relevant emoji"
    }
  ]
}

Return exactly ${batchSize} similar titles. Real, well-known titles only. Lowercase hyphenated ids. Dig deep — suggest lesser-known gems, not just the obvious picks. IMPORTANT: "description" must be a factual synopsis — NOT a recommendation. Put the recommendation reason in "blurb".`;

      try {
        const data = await callAIWithTimeout({
          tier: 'fast',
          max_tokens: batchSize <= 4 ? 1200 : 2500,
          messages: [{ role: "user", content: prompt }],
        });
        const result = parseClaudeJSON(data.content[0].text);
        newItems = filterResults(normalizeItems(Array.isArray(result.similar) ? result.similar : []));
      } catch (e) {
        if (e.code !== 'NO_AI_KEY' && e.code !== 'AI_TIMEOUT') throw e;
        newItems = [];
      }
    }

    let addedCount = 0;
    if (newItems) {
      const poolIds = new Set(suggestionPool.map(i => i.id));
      const deduped = newItems.filter(i => !poolIds.has(i.id) && !shownIds.has(i.id));
      deduped.forEach(item => shownIds.add(item.id));
      const prevLen = suggestionPool.length;
      suggestionPool.push(...deduped);
      addedCount = deduped.length;

      // Re-render current page if it had placeholder gaps that can now be filled
      if (deduped.length > 0) {
        const pageStart = suggestionPageIdx * GRID_SIZE;
        const pageEnd = pageStart + GRID_SIZE;
        if (prevLen < pageEnd && suggestionPool.length > prevLen) {
          displaySuggestionPage(suggestionPageIdx);
        }
      }
    }

    // No-progress guard: if this fill cycle added zero new items, mark the
    // pool exhausted so the setTimeout recursion below stops. Without this,
    // a finite TMDB rec set + no Claude fallback (no-key state) loops
    // forever hammering the same endpoint.
    if (addedCount === 0) poolExhausted = true; // (the database steps above are all used up by now)

    // Filter-starved guard: if the pool is full BUT no items pass user
    // filters, fetching more won't help — the user's filters are too tight.
    // Mark exhausted so the UI can surface the "adjust filters" empty state
    // instead of spinning forever.
    const passingCount = suggestionPool.filter(passesFilters).length;
    if (passingCount === 0 && suggestionPool.length >= POOL_BUFFER) {
      poolExhausted = true;
    }
  } catch(e) {
    console.error('Pool fill error:', e);
    poolExhausted = true; // don't retry-loop on errors either
  }

  poolFetching = false;
  // If we just exhausted the pool, repaint so any remaining spinning
  // placeholders get replaced with empty cells. Otherwise they spin forever.
  if (poolExhausted) displaySuggestionPage(suggestionPageIdx);
  updateSimilarArrows();

  // Keep filling if still below buffer target — use setTimeout to avoid
  // synchronous recursion which can cause double-fetches
  const remainingBuffer = suggestionPool.filter(passesFilters).length - (suggestionPageIdx * GRID_SIZE);
  if (!poolExhausted && remainingBuffer < POOL_BUFFER && (currentFeatured || currentMultiSearch)) {
    setTimeout(() => fillSuggestionPool(), 0);
  }
}

function replaceCard(card) {
  const cardId = card.getAttribute('data-card-id');
  const idx = suggestionPool.findIndex(i => i.id === cardId);
  if (idx !== -1) {
    suggestionPool.splice(idx, 1);
  }
  // Re-render current page — items shift down automatically
  card.classList.add('removing');
  setTimeout(() => {
    displaySuggestionPage(suggestionPageIdx);
    fillSuggestionPool();
  }, 300);
}

// ─── NAVIGATION HISTORY ─────────────────────────────────────────────────────
function updateBackButton() {
  const btn = document.getElementById('back-btn');
  // Always offer a way back from a show's page. With nothing earlier to
  // return to (the show was opened straight from the main page), Back goes
  // to the main page — on a phone there is no other way out.
  if (btn) btn.style.display = (viewHistory.length > 0 || currentFeatured) ? '' : 'none';
}

function goBack() {
  if (viewHistory.length === 0) {
    resetDiscover();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const prev = viewHistory.pop();

  if (prev.chooser) {
    currentFeatured = null;
    resetSuggestionPool();
    restoreChooserState(prev);
    document.getElementById('featured-section').style.display = 'none';
    renderChooser();
    updateBackButton();
    // Back to the results where you left them, not the top of the list.
    const y = prev.scrollY || 0;
    window.scrollTo(0, y);
    requestAnimationFrame(() => window.scrollTo(0, y));
    return;
  }

  currentFeatured = prev.featured;
  suggestionPool = prev.suggestionPool || [];
  suggestionPageIdx = prev.suggestionPageIdx || 0;
  shownIds = prev.shownIds;

  renderFeatured(prev.featured);
  displaySuggestionPage(suggestionPageIdx);

  // Also refresh the featured card buttons
  const featuredActions = document.querySelector('.featured-actions');
  if (featuredActions && prev.featured) {
    const id = prev.featured.id;
    const seenBtn = featuredActions.querySelector('.btn-seen');
    const wantBtn = featuredActions.querySelector('.btn-want');
    const nopeBtn = featuredActions.querySelector('.btn-nope');
    if (seenBtn) {
      seenBtn.classList.toggle('active', !!state.seen[id]);
      seenBtn.textContent = state.seen[id] ? '\u2713 Seen' : 'Mark Seen';
    }
    if (wantBtn) {
      wantBtn.classList.toggle('active', !!state.want[id]);
      wantBtn.textContent = state.want[id] ? '\u2605 Saved' : '+ Watchlist';
    }
    if (nopeBtn) {
      nopeBtn.classList.toggle('active', !!state.nope[id]);
      nopeBtn.textContent = state.nope[id] ? '\u2715 Noped' : 'Nope';
    }
  }

  updateBackButton();
  scrollPageTop();
}

// Jump to the top of the page, now and again once the new view has laid out.
// (A smooth scroll started before the page's content is swapped gets cut off
// part-way on phones, leaving a show's page open half-way down.)
function scrollPageTop() {
  window.scrollTo(0, 0);
  requestAnimationFrame(() => window.scrollTo(0, 0));
  setTimeout(() => window.scrollTo(0, 0), 150);
}

// Opening a show from the search results: remember the results as they are
// right now (everything loaded so far, and how far down the user was) so
// Back returns to the same spot.
function refreshChooserSnapshot() {
  const section = document.getElementById('search-chooser-section');
  if (!section || section.style.display === 'none') return;
  const last = viewHistory[viewHistory.length - 1];
  if (!last || !last.chooser) return;
  const snap = snapshotChooserState();
  snap.scrollY = window.scrollY;
  viewHistory[viewHistory.length - 1] = snap;
}

// ─── LOAD ITEM DIRECTLY (from carousel / external) ──────────────────────────
async function loadItemDirect(item) {
  item = normalizeItem(item);
  refreshChooserSnapshot();
  // Switch to discover page and show featured section
  showPage('discover');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.nav-btn').classList.add('active');
  document.getElementById('discover-carousels').style.display = 'none';
  hideTrailerModeSection();

  // Save history if we have a current item
  if (currentFeatured) {
    viewHistory.push({
      featured: currentFeatured,
      suggestionPool: [...suggestionPool],
      suggestionPageIdx: suggestionPageIdx,
      shownIds: new Set(shownIds)
    });
  }

  scrollPageTop();

  renderFeatured(item);
  updateBackButton();
  document.getElementById('featured-section').style.display = 'block';
  document.getElementById('loading').style.display = 'none';

  const grid = document.getElementById('similar-grid');
  grid.innerHTML = Array(GRID_SIZE).fill(renderPlaceholderCard()).join('');

  // Fetch similar items — try TMDB first, fall back to Claude
  try {
    let similar = await fetchTmdbRecommendations(item, GRID_SIZE);
    if (!similar) {
      similar = []; // the grid's filler digs deeper (database first, AI last)
    }

    resetSuggestionPool();
    renderSimilar(similar);
  } catch(e) {
    console.error('Load item error:', e);
    grid.innerHTML = '';
  }
}

// ─── LOAD ITEM AS FEATURED ───────────────────────────────────────────────────
async function loadItem(itemId) {
  const foundItem = getStoredItem(itemId);
  if (!foundItem) return;
  refreshChooserSnapshot();

  // Save current state to history before navigating
  if (currentFeatured) {
    viewHistory.push({
      featured: currentFeatured,
      suggestionPool: [...suggestionPool],
      suggestionPageIdx: suggestionPageIdx,
      shownIds: new Set(shownIds)
    });
  }

  // Scroll to top
  scrollPageTop();

  // Show featured card immediately
  renderFeatured(foundItem);
  updateBackButton();
  document.getElementById('featured-section').style.display = 'block';
  document.getElementById('loading').style.display = 'none';

  // Show placeholder cards while suggestions load
  const grid = document.getElementById('similar-grid');
  grid.innerHTML = Array(GRID_SIZE).fill(renderPlaceholderCard()).join('');

  // Fetch new similar items — try TMDB first, fall back to Claude
  try {
    let similar = await fetchTmdbRecommendations(foundItem, GRID_SIZE);
    if (!similar) {
      similar = []; // the grid's filler digs deeper (database first, AI last)
    }

    resetSuggestionPool();
    renderSimilar(similar);
  } catch(e) {
    console.error('Load similar error:', e);
    grid.innerHTML = '';
  }
}

// ─── TOGGLE SEEN ─────────────────────────────────────────────────────────────
function toggleSeen(id, btn) {
  const item = getStoredItem(id);
  if (!item) return;
  const isMini = btn.classList.contains('mini-btn');
  const nid = normalizeId(item.title, item.year);
  const wasSet = !!state.seen[nid];

  if (wasSet) {
    State.removeSeen(nid);
    btn.classList.remove('active');
    btn.textContent = isMini ? 'Seen' : 'Mark Seen';
    showToast(`Removed "${item.title}" from seen`);
  } else {
    State.addSeen(item);
    btn.classList.add('active');
    btn.textContent = isMini ? 'Seen' : '✓ Seen';
    showToast(`Marked "${item.title}" as seen`);
  }

  if (!isMini) return;
  if (btn.closest('.chooser-bucket')) { rebucketChooser(); return; }
  if (!wasSet) {
    const card = btn.closest('.similar-card');
    if (card) { replaceCard(card); return; }
    const carCard = btn.closest('.carousel-item');
    if (carCard) {
      const recsKey = findRecsKeyForCard(carCard);
      if (recsKey) replaceRecsCard(recsKey);
      else if (carCard.closest('#together-car-track')) displayTogetherCarousel();
      return;
    }
  }
}

// ─── TOGGLE NOPE ─────────────────────────────────────────────────────────────
function toggleNope(id, btn) {
  const item = getStoredItem(id);
  if (!item) return;
  const isMini = btn.classList.contains('mini-btn');
  const nid = normalizeId(item.title, item.year);
  const wasSet = !!state.nope[nid];

  // In the shared row, Nope on something you've already SEEN means "I
  // wouldn't watch it again": it leaves the shared row for both of you, and
  // your Seen record and rating stay as they are.
  if (!wasSet && state.seen[nid] && btn.closest('#together-car-track')) {
    State.setNoRewatch(nid, true);
    showToast(`Took "${item.title}" off your shared list`);
    displayTogetherCarousel();
    return;
  }

  if (wasSet) {
    State.removeNope(nid);
    btn.classList.remove('active');
    btn.textContent = isMini ? 'Nope' : 'Nope';
    showToast(`Removed "${item.title}" from nope list`);
  } else {
    State.addNope(item);
    btn.classList.add('active');
    btn.textContent = isMini ? '✕' : '✕ Noped';
    showToast(`"${item.title}" noped`);
    // Nope takes it off the watchlist, so the Want button beside it resets too.
    const wantBtn = btn.parentElement && btn.parentElement.querySelector('[data-action="toggle-want"]');
    if (wantBtn) {
      wantBtn.classList.remove('active');
      wantBtn.textContent = wantBtn.classList.contains('mini-btn') ? 'Want' : '+ Watchlist';
    }
    if (typeof debouncedRenderWatchlistCarousel === 'function') debouncedRenderWatchlistCarousel();
  }

  if (!isMini) return;
  if (btn.closest('.chooser-bucket')) { rebucketChooser(); return; }
  if (!wasSet) {
    const card = btn.closest('.similar-card');
    if (card) { replaceCard(card); return; }
    const carCard = btn.closest('.carousel-item');
    if (carCard) {
      const recsKey = findRecsKeyForCard(carCard);
      if (recsKey) replaceRecsCard(recsKey);
      else if (carCard.closest('#together-car-track')) displayTogetherCarousel();
      return;
    }
  }
}

// ─── TOGGLE WANT ─────────────────────────────────────────────────────────────
function toggleWant(id, btn) {
  const item = getStoredItem(id);
  if (!item) return;
  const isMini = btn.classList.contains('mini-btn');
  const nid = normalizeId(item.title, item.year);
  const wasSet = !!state.want[nid];

  if (wasSet) {
    State.removeWant(nid);
    btn.classList.remove('active');
    btn.textContent = isMini ? 'Want' : '+ Watchlist';
    showToast(`Removed "${item.title}" from watchlist`);
  } else {
    if (state.nope[nid]) {
      State.removeNope(nid);
      const nopeBtn = btn.parentElement && btn.parentElement.querySelector('[data-action="toggle-nope"]');
      if (nopeBtn) { nopeBtn.classList.remove('active'); nopeBtn.textContent = 'Nope'; }
    }
    if (state.seen[nid] && state.seen[nid].noRewatch) State.setNoRewatch(nid, false);
    State.addWant(item);
    btn.classList.add('active');
    btn.textContent = isMini ? '★' : '★ Saved';
    showToast(`Added "${item.title}" to watchlist`);
  }

  // First show on the watchlist: bring the (hidden) watchlist row back.
  const wlSection = document.getElementById('watchlist-carousel');
  if (wlSection && wlSection.style.display === 'none') debouncedRenderWatchlistCarousel();
  renderWatchingCarousel();

  if (!isMini) return;
  if (btn.closest('.chooser-bucket')) { rebucketChooser(); return; }
  if (!wasSet) {
    const card = btn.closest('.similar-card');
    if (card) { replaceCard(card); return; }
    const carCard = btn.closest('.carousel-item');
    if (carCard) {
      const recsKey = findRecsKeyForCard(carCard);
      if (recsKey) replaceRecsCard(recsKey);
      else if (carCard.closest('#together-car-track')) displayTogetherCarousel();
      return;
    }
  }
}

// ─── TOGGLE WATCHING (only on items already in want) ────────────────────────
// Flips a "currently watching" flag on a watchlist item. Inserts/removes the
// 🍿 badge in every currently-rendered card for this item, and updates the
// in-card toggle button.
function toggleWatching(id, btn) {
  const isOn = State.toggleWatching(id);
  if (isOn === null) return;
  if (btn) btn.classList.toggle('active', isOn);
  syncWatchingBadge(id, isOn);
  renderWatchingCarousel();
  if (typeof debouncedRenderWatchlistCarousel === 'function') {
    debouncedRenderWatchlistCarousel();
  }
}

// Insert/remove the 🍿 badge across every visible card representing this item.
// Cards we add badges to: .watchlist-card (id=wl-${id}), .carousel-item /
// .similar-card with data-id=id, and the featured-card if it's currently the
// shown item.
function syncWatchingBadge(id, isOn) {
  const cards = [];
  const wlCard = document.getElementById(`wl-${id}`);
  if (wlCard) cards.push(wlCard);
  document.querySelectorAll(`.carousel-item[data-id="${id}"], .similar-card[data-card-id="${id}"]`).forEach(c => cards.push(c));
  if (currentFeatured && currentFeatured.id === id) {
    const fc = document.getElementById('featured-card');
    if (fc) cards.push(fc);
  }

  for (const card of cards) {
    const existing = card.querySelector(`.watching-badge[data-watching-badge="${id}"]`);
    if (isOn && !existing) {
      const badge = document.createElement('div');
      badge.className = 'watching-badge';
      badge.setAttribute('data-watching-badge', id);
      badge.textContent = '🍿';
      card.insertBefore(badge, card.firstChild);
    } else if (!isOn && existing) {
      existing.remove();
    }
  }
}

// ─── WATCHLIST PAGE ───────────────────────────────────────────────────────────
const WATCHLIST_PAGE_SIZE = 10;
let watchlistShown = 0;

function renderWatchlistCard(item) {
  const emoji = item.emoji || genreEmoji(item.genres);
  const cardId = `wl-${item.id}`;
  registerItem(item);

  const cachedRating = getCachedRating(item.title, item.year);
  const initialRatingHtml = shouldShowRating(cachedRating)
    ? `<span class="rating rating--titled rating--${ratingTier(cachedRating.rating)}" data-rating-id="wlrate-${item.id}">(${cachedRating.rating}%)</span>`
    : `<span class="rating rating--titled" data-rating-id="wlrate-${item.id}"></span>`;

  const isWatching = !!(state.want[item.id] && state.want[item.id].watching);
  const watchingBtnActive = isWatching ? ' active' : '';
  const watchingBadge = isWatching ? `<div class="watching-badge" data-watching-badge="${item.id}">🍿</div>` : '';

  return `
    <div class="watchlist-card" id="${cardId}">
      ${watchingBadge}
      <div class="watchlist-poster-placeholder clickable-title" data-wl-poster="${item.id}" data-action="load-item-direct" data-id="${item.id}">
        ${emoji}
      </div>
      <div class="watchlist-info">
        <div class="watchlist-header">
          <div class="watchlist-title-row">
            <span class="watchlist-title clickable-title" data-action="load-item-direct" data-id="${item.id}">${item.title}</span>
            ${initialRatingHtml}
          </div>
          <div class="watchlist-type">${item.type}</div>
        </div>
        <div class="watchlist-meta">${item.year} · ${item.genres}</div>
        <div class="watchlist-desc">${item.description || ''}</div>
        <div class="watchlist-extras" data-wl-extras="${item.id}"></div>
        <div class="watchlist-actions">
          <button class="btn-watching${watchingBtnActive}" data-action="toggle-watching" data-id="${item.id}" title="Currently watching">🍿 Watching</button>
          <button class="btn-mark-seen" data-action="watchlist-mark-seen" data-id="${item.id}" title="Mark as seen">✓ Seen</button>
          <button class="btn-remove" data-action="remove-want" data-id="${item.id}">Remove</button>
        </div>
      </div>
    </div>`;
}

function loadWatchlistExtras(item) {
  // Load poster + rating (rating slot uses unique wlrate- prefix to avoid colliding
  // with the same item rendered elsewhere on the page).
  fetchPoster(item.title, item.year).then(url => {
    loadRatingFor(`wlrate-${item.id}`, item.title, item.year, { withParens: true });
    if (!url) return;
    const el = document.querySelector(`[data-wl-poster="${item.id}"]`);
    if (!el) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = item.title;
    img.className = 'watchlist-poster clickable-title';
    img.setAttribute('data-action', 'load-item-direct');
    img.setAttribute('data-id', item.id);
    img.style.cursor = 'pointer';
    retryPosterLoad(img, item.title, item.year, 2);
    img.onload = () => { if (el.parentNode) el.replaceWith(img); };
  });

  // Load trailer + providers + streaming links in parallel
  Promise.all([
    fetchTmdbExtras(item.title, item.year),
    fetchStreamingLinks(item.title, item.year)
  ]).then(([{ trailerKey, providers, watchLink }, streamingLinks]) => {
    // After provider data lands, re-check the watchlist filter; if this item
    // now fails (no providers / not on user's services), schedule a debounced
    // re-render so we coalesce many simultaneous resolutions into one paint.
    if (anyWatchlistFilterActive() && !passesWatchlistFilters(item)) {
      debouncedFilterWatchlist();
      return;
    }
    const extrasEl = document.querySelector(`[data-wl-extras="${item.id}"]`);
    if (!extrasEl) return;
    if (!trailerKey && providers.length === 0 && !streamingLinks) return;

    let html = '';
    if (trailerKey) {
      html += `<button class="mini-trailer-btn" data-action="open-trailer" data-key="${trailerKey}">&#9654; Trailer</button>`;
    }
    if (providers.length > 0 || streamingLinks) {
      html += renderProviders(providers, watchLink, streamingLinks);
    }
    extrasEl.innerHTML = html;
  });
}

// When set, the next renderWatchlist will include enough pages to make
// this item's card present in the DOM. Used by the watchlist carousel's
// click handler so the post-render scrollIntoView actually finds the card.
let pendingScrollToWatchlistId = null;
// The show the user jumped to from Discover. Outlives the initial scroll so
// late repaints keep it in view; cleared as soon as they scroll, search,
// sort or leave the page.
let watchlistFocusId = null;
function clearWatchlistFocus() { watchlistFocusId = null; }

function renderWatchlist() {
  const items = Object.values(state.want).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  const sub = document.getElementById('watchlist-subheading');
  const container = document.getElementById('want-list-container');

  const controls = document.getElementById('watchlist-controls');

  sub.textContent = items.length === 0
    ? 'Nothing saved yet'
    : `${items.length} title${items.length === 1 ? '' : 's'} saved`;

  if (items.length === 0) {
    controls.style.display = 'none';
    container.innerHTML = `
      <div class="want-empty">
        <div class="want-empty-icon">🎬</div>
        <div class="want-empty-text">Search for a show on the Discover page and tap <strong>Watchlist</strong> to save it here for later.</div>
      </div>`;
    watchlistShown = 0;
    return;
  }

  controls.style.display = 'flex';
  // Reset search/sort on fresh render
  document.getElementById('watchlist-search').value = '';
  document.getElementById('watchlist-sort').value = 'newest';

  // First batch size — normally WATCHLIST_PAGE_SIZE, but if we have a pending
  // scroll target, expand to include that item so it actually exists in the DOM.
  let initialCount = WATCHLIST_PAGE_SIZE;
  if (pendingScrollToWatchlistId) {
    const idx = items.findIndex(i => i.id === pendingScrollToWatchlistId);
    if (idx >= 0 && idx + 1 > initialCount) {
      // Round up to the nearest page so Load More math stays clean.
      initialCount = Math.ceil((idx + 1) / WATCHLIST_PAGE_SIZE) * WATCHLIST_PAGE_SIZE;
    }
  }

  watchlistShown = 0;
  const batch = items.slice(0, initialCount);
  watchlistShown = batch.length;

  let html = `<div class="watchlist-grid" id="watchlist-grid">`;
  html += batch.map(item => renderWatchlistCard(item)).join('');
  html += `</div>`;

  if (items.length > watchlistShown) {
    html += `<button class="btn-load-more" id="wl-load-more" data-action="load-more-watchlist">Load More (${items.length - watchlistShown} remaining)</button>`;
  }

  container.innerHTML = html;

  // Async load posters + extras for visible cards
  batch.forEach(item => loadWatchlistExtras(item));
}

// Navigate to the watchlist page and center the viewport on a specific
// item's card. Used when the user clicks an item in the discover-page
// "From Your Watchlist" carousel — they expect to land on that show in
// their saved list, not just the top of the watchlist.
//
// Tricky bit: the watchlist renders cards immediately but their posters,
// trailer buttons, and provider icons stream in over the next 1-2s, each
// causing layout shift in the cards ABOVE the target. So a single
// scrollIntoView at click time aims at a moving target — by the time it
// settles, the actual card has drifted further down. We chase it until
// the position stabilizes (or 2.4s, whichever first).
function navigateToWatchlistItem(id) {
  pendingScrollToWatchlistId = id;
  showPage('watchlist'); // (clears any previous focus)
  watchlistFocusId = id;
  window.addEventListener('wheel', clearWatchlistFocus, { passive: true, once: true });
  window.addEventListener('touchmove', clearWatchlistFocus, { passive: true, once: true });
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const navBtn = document.getElementById('watchlist-nav-btn');
  if (navBtn) navBtn.classList.add('active');

  setTimeout(() => {
    let card = document.getElementById('wl-' + id);
    if (!card) { pendingScrollToWatchlistId = null; return; }

    // Initial smooth scroll for the user-perceived "we got there" feel.
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('highlight-flash');

    // Chase loop: re-scroll using 'auto' (instant) whenever the card's
    // offsetTop changes from the prior tick. Stop when it's stable for 2
    // ticks or after 12 ticks (~2.4s), whichever first. Abort if the user
    // takes over scrolling — wheel / touchmove signals manual control.
    let lastTop = card.offsetTop;
    let stable = 0;
    let ticks = 0;
    let aborted = false;
    const onUserScroll = () => { aborted = true; };
    window.addEventListener('wheel', onUserScroll, { passive: true, once: true });
    window.addEventListener('touchmove', onUserScroll, { passive: true, once: true });

    const interval = setInterval(() => {
      ticks++;
      if (aborted) { cleanup(); return; }
      if (!card.isConnected) {
        // The list was repainted under us; pick up the new card.
        const fresh = document.getElementById('wl-' + id);
        if (!fresh) { cleanup(); return; }
        card = fresh;
        lastTop = -1;
      }
      const currentTop = card.offsetTop;
      if (currentTop === lastTop) {
        stable++;
      } else {
        stable = 0;
        lastTop = currentTop;
        card.scrollIntoView({ behavior: 'auto', block: 'center' });
      }
      if (stable >= 2 || ticks >= 12) cleanup();
    }, 200);

    function cleanup() {
      clearInterval(interval);
      window.removeEventListener('wheel', onUserScroll);
      window.removeEventListener('touchmove', onUserScroll);
      pendingScrollToWatchlistId = null;
      // Let the flash linger a bit after we stop chasing.
      setTimeout(() => card.classList.remove('highlight-flash'), 600);
    }
  }, 60);
}

function loadMoreWatchlist() {
  const items = Object.values(state.want).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  const grid = document.getElementById('watchlist-grid');
  if (!grid) return;

  const batch = items.slice(watchlistShown, watchlistShown + WATCHLIST_PAGE_SIZE);
  watchlistShown += batch.length;

  batch.forEach(item => {
    grid.insertAdjacentHTML('beforeend', renderWatchlistCard(item));
    loadWatchlistExtras(item);
  });

  const loadMoreBtn = document.getElementById('wl-load-more');
  if (watchlistShown >= items.length) {
    if (loadMoreBtn) loadMoreBtn.remove();
  } else if (loadMoreBtn) {
    loadMoreBtn.textContent = `Load More (${items.length - watchlistShown} remaining)`;
  }
}

function removeFromWant(id) {
  const item = State.removeWant(id);
  if (!item) return;
  const el = document.getElementById('wl-' + id);
  if (el) { el.style.transition = 'all 0.3s'; el.style.opacity = '0'; el.style.transform = 'scale(0.95)'; setTimeout(() => el.remove(), 300); }
  showToast(`Removed "${item.title}"`);
  const remaining = Object.keys(state.want).length;
  document.getElementById('watchlist-subheading').textContent =
    remaining === 0 ? 'Nothing saved yet' : `${remaining} title${remaining === 1 ? '' : 's'} saved`;
  if (remaining === 0) setTimeout(() => renderWatchlist(), 350);
}

// Move a watchlist item into Seen, then prompt for a rating. Triggered by
// the ✓ Seen button on each watchlist card.
function markWatchlistSeen(id) {
  const item = state.want[id] || getStoredItem(id);
  if (!item) return;
  State.addSeen(item);
  State.removeWant(id);
  const seenId = normalizeId(item.title, item.year);

  const el = document.getElementById('wl-' + id);
  if (el) {
    el.style.transition = 'all 0.3s';
    el.style.opacity = '0';
    el.style.transform = 'scale(0.95)';
    setTimeout(() => el.remove(), 300);
  }
  const remaining = Object.keys(state.want).length;
  const sub = document.getElementById('watchlist-subheading');
  if (sub) {
    sub.textContent = remaining === 0
      ? 'Nothing saved yet'
      : `${remaining} title${remaining === 1 ? '' : 's'} saved`;
  }
  if (remaining === 0) setTimeout(() => renderWatchlist(), 350);

  openRatingModal(seenId, item.title);
}

// ─── RATING MODAL ────────────────────────────────────────────────────────────
function _ratingModalEscHandler(e) {
  if (e.key === 'Escape') closeRatingModal();
}

function openRatingModal(id, title) {
  closeRatingModal();
  const safeTitle = String(title).replace(/"/g, '&quot;');
  const modal = document.createElement('div');
  modal.id = 'rating-modal';
  modal.className = 'rating-modal';
  modal.innerHTML = `
    <div class="rating-modal-backdrop" data-action="rating-modal-close"></div>
    <div class="rating-modal-content">
      <div class="rating-modal-title">Rate "${safeTitle}"?</div>
      <div class="rating-modal-emojis">
        <button class="rating-modal-btn" data-action="rating-modal-pick" data-id="${id}" data-rating="loved" title="Loved">❤️</button>
        <button class="rating-modal-btn" data-action="rating-modal-pick" data-id="${id}" data-rating="liked" title="Liked">👍</button>
        <button class="rating-modal-btn" data-action="rating-modal-pick" data-id="${id}" data-rating="meh" title="Meh">😐</button>
        <button class="rating-modal-btn" data-action="rating-modal-pick" data-id="${id}" data-rating="disliked" title="Disliked">👎</button>
      </div>
      <button class="rating-modal-cancel" data-action="rating-modal-close">Cancel</button>
    </div>
  `;
  document.body.appendChild(modal);
  document.addEventListener('keydown', _ratingModalEscHandler);
}

function closeRatingModal() {
  const modal = document.getElementById('rating-modal');
  if (modal) modal.remove();
  document.removeEventListener('keydown', _ratingModalEscHandler);
}

function pickRatingFromModal(id, rating) {
  if (id && rating) State.setRating(id, rating);
  closeRatingModal();
}

function getFilteredWatchlist() {
  const query = (document.getElementById('watchlist-search').value || '').trim().toLowerCase();
  const sortBy = document.getElementById('watchlist-sort').value;
  let items = Object.values(state.want);

  // Apply provider filters — "what can I actually watch right now?".
  // Honors Hide-no-providers and Only-my-providers from the settings page.
  items = items.filter(passesWatchlistFilters);

  // Filter by search query — search title, genres, type, year (not description to avoid matching recommendation blurbs)
  if (query) {
    items = items.filter(item =>
      item.title.toLowerCase().includes(query) ||
      (item.genres || '').toLowerCase().includes(query) ||
      (item.type || '').toLowerCase().includes(query) ||
      (item.year || '').toLowerCase().includes(query)
    );
  }

  // Sort
  switch (sortBy) {
    case 'newest': items.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)); break;
    case 'oldest': items.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0)); break;
    case 'title-az': items.sort((a, b) => a.title.localeCompare(b.title)); break;
    case 'title-za': items.sort((a, b) => b.title.localeCompare(a.title)); break;
    case 'type': items.sort((a, b) => (a.type || '').localeCompare(b.type || '') || a.title.localeCompare(b.title)); break;
    case 'rating': items.sort((a, b) => getItemTmdbRating(b) - getItemTmdbRating(a) || a.title.localeCompare(b.title)); break;
    case 'watching':
      // Currently-watching items at the top, then newest-first within each group
      items.sort((a, b) => {
        const aw = a.watching ? 1 : 0;
        const bw = b.watching ? 1 : 0;
        if (aw !== bw) return bw - aw;
        return (b.addedAt || 0) - (a.addedAt || 0);
      });
      break;
  }
  return items;
}

function filterWatchlist() {
  const items = getFilteredWatchlist();
  const container = document.getElementById('want-list-container');
  const totalAll = Object.keys(state.want).length;

  if (items.length === 0) {
    const query = document.getElementById('watchlist-search').value.trim();
    container.innerHTML = `
      <div class="want-empty">
        <div class="want-empty-icon">🔍</div>
        <div class="want-empty-text">No matches for "${query}"</div>
      </div>`;
    return;
  }

  // Keep at least as many rows as were already showing. This re-render also
  // fires on its own a moment after the page opens (when a provider filter
  // drops a show); collapsing back to the first page then would make a show
  // the user just jumped to disappear from under them.
  let count = Math.max(WATCHLIST_PAGE_SIZE, watchlistShown);
  if (watchlistFocusId) {
    const idx = items.findIndex(i => i.id === watchlistFocusId);
    if (idx >= 0) count = Math.max(count, Math.ceil((idx + 1) / WATCHLIST_PAGE_SIZE) * WATCHLIST_PAGE_SIZE);
  }
  const batch = items.slice(0, count);
  watchlistShown = batch.length;

  let html = `<div class="watchlist-grid" id="watchlist-grid">`;
  html += batch.map(item => renderWatchlistCard(item)).join('');
  html += `</div>`;

  if (items.length > watchlistShown) {
    html += `<button class="btn-load-more" id="wl-load-more" data-action="load-more-filtered-watchlist">Load More (${items.length - watchlistShown} remaining)</button>`;
  }

  container.innerHTML = html;
  batch.forEach(item => loadWatchlistExtras(item));

  // Still pointing the user at a show they tapped on Discover? Put it back
  // in the middle of the screen after the repaint.
  if (watchlistFocusId) {
    const card = document.getElementById('wl-' + watchlistFocusId);
    if (card) {
      card.scrollIntoView({ behavior: 'auto', block: 'center' });
      card.classList.add('highlight-flash');
      setTimeout(() => card.classList.remove('highlight-flash'), 1500);
    }
  }
}

function loadMoreFilteredWatchlist() {
  const items = getFilteredWatchlist();
  const grid = document.getElementById('watchlist-grid');
  if (!grid) return;

  const batch = items.slice(watchlistShown, watchlistShown + WATCHLIST_PAGE_SIZE);
  watchlistShown += batch.length;

  batch.forEach(item => {
    grid.insertAdjacentHTML('beforeend', renderWatchlistCard(item));
    loadWatchlistExtras(item);
  });

  const loadMoreBtn = document.getElementById('wl-load-more');
  if (watchlistShown >= items.length) {
    if (loadMoreBtn) loadMoreBtn.remove();
  } else if (loadMoreBtn) {
    loadMoreBtn.textContent = `Load More (${items.length - watchlistShown} remaining)`;
  }
}

// ─── SEEN PAGE ───────────────────────────────────────────────────────────────
const SEEN_PAGE_SIZE = 10;
let seenShown = 0;

function renderSeenCard(item) {
  const emoji = item.emoji || genreEmoji(item.genres);
  const cardId = `seen-${item.id}`;
  const r = item.rating;
  registerItem(item);

  const cachedRating = getCachedRating(item.title, item.year);
  const initialRatingHtml = shouldShowRating(cachedRating)
    ? `<span class="rating rating--titled rating--${ratingTier(cachedRating.rating)}" data-rating-id="seenrate-${item.id}">(${cachedRating.rating}%)</span>`
    : `<span class="rating rating--titled" data-rating-id="seenrate-${item.id}"></span>`;

  return `
    <div class="watchlist-card" id="${cardId}">
      <div class="watchlist-poster-placeholder clickable-title" data-seen-poster="${item.id}" data-action="load-item-direct" data-id="${item.id}">
        ${emoji}
      </div>
      <div class="watchlist-info">
        <div class="watchlist-header">
          <div class="watchlist-title-row">
            <span class="watchlist-title clickable-title" data-action="load-item-direct" data-id="${item.id}">${item.title}</span>
            ${initialRatingHtml}
          </div>
          <div class="watchlist-type">${item.type}</div>
        </div>
        <div class="watchlist-meta">${item.year} · ${item.genres}</div>
        <div class="watchlist-desc">${item.description || ''}</div>
        <div class="watchlist-extras" data-seen-extras="${item.id}"></div>
        <div class="seen-rating-row">
          <button class="rating-btn ${r === 'loved' ? 'active-loved' : ''}" data-action="set-rating" data-id="${item.id}" data-rating="loved" title="Loved">❤️</button>
          <button class="rating-btn ${r === 'liked' ? 'active-liked' : ''}" data-action="set-rating" data-id="${item.id}" data-rating="liked" title="Liked">👍</button>
          <button class="rating-btn ${r === 'meh' ? 'active-meh' : ''}" data-action="set-rating" data-id="${item.id}" data-rating="meh" title="Meh">😐</button>
          <button class="rating-btn ${r === 'disliked' ? 'active-disliked' : ''}" data-action="set-rating" data-id="${item.id}" data-rating="disliked" title="Disliked">👎</button>
        </div>
        <div class="watchlist-actions">
          <button class="btn-remove" data-action="remove-seen" data-id="${item.id}">Remove</button>
        </div>
      </div>
    </div>`;
}

function loadSeenExtras(item) {
  fetchPoster(item.title, item.year).then(url => {
    loadRatingFor(`seenrate-${item.id}`, item.title, item.year, { withParens: true });
    if (!url) return;
    const el = document.querySelector(`[data-seen-poster="${item.id}"]`);
    if (!el) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = item.title;
    img.className = 'watchlist-poster clickable-title';
    img.setAttribute('data-action', 'load-item-direct');
    img.setAttribute('data-id', item.id);
    img.style.cursor = 'pointer';
    retryPosterLoad(img, item.title, item.year, 2);
    img.onload = () => { if (el.parentNode) el.replaceWith(img); };
  });

  Promise.all([
    fetchTmdbExtras(item.title, item.year),
    fetchStreamingLinks(item.title, item.year)
  ]).then(([{ trailerKey, providers, watchLink }, streamingLinks]) => {
    const extrasEl = document.querySelector(`[data-seen-extras="${item.id}"]`);
    if (!extrasEl) return;
    if (!trailerKey && providers.length === 0 && !streamingLinks) return;

    let html = '';
    if (trailerKey) {
      html += `<button class="mini-trailer-btn" data-action="open-trailer" data-key="${trailerKey}">&#9654; Trailer</button>`;
    }
    if (providers.length > 0 || streamingLinks) {
      html += renderProviders(providers, watchLink, streamingLinks);
    }
    extrasEl.innerHTML = html;
  });
}

const RATING_ORDER = { loved: 0, liked: 1, meh: 2, disliked: 3 };

function getFilteredSeenList() {
  const query = (document.getElementById('seen-search').value || '').trim().toLowerCase();
  const sortBy = document.getElementById('seen-sort').value;
  let items = Object.values(state.seen);

  if (query) {
    items = items.filter(item =>
      item.title.toLowerCase().includes(query) ||
      (item.genres || '').toLowerCase().includes(query) ||
      (item.type || '').toLowerCase().includes(query) ||
      (item.year || '').toLowerCase().includes(query) ||
      (item.rating || '').toLowerCase().includes(query)
    );
  }

  switch (sortBy) {
    case 'newest': items.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)); break;
    case 'oldest': items.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0)); break;
    case 'title-az': items.sort((a, b) => a.title.localeCompare(b.title)); break;
    case 'title-za': items.sort((a, b) => b.title.localeCompare(a.title)); break;
    case 'type': items.sort((a, b) => (a.type || '').localeCompare(b.type || '') || a.title.localeCompare(b.title)); break;
    case 'rating': items.sort((a, b) => getItemTmdbRating(b) - getItemTmdbRating(a) || a.title.localeCompare(b.title)); break;
    case 'my-rating': items.sort((a, b) => (RATING_ORDER[a.rating] ?? 99) - (RATING_ORDER[b.rating] ?? 99) || a.title.localeCompare(b.title)); break;
  }
  return items;
}

function renderSeenList() {
  const allItems = Object.values(state.seen);
  const sub = document.getElementById('seen-subheading');
  const container = document.getElementById('seen-list-container');
  const controls = document.getElementById('seen-controls');

  sub.textContent = allItems.length === 0
    ? 'Nothing marked as seen yet'
    : `${allItems.length} title${allItems.length === 1 ? '' : 's'} seen`;

  if (allItems.length === 0) {
    controls.style.display = 'none';
    container.innerHTML = `
      <div class="want-empty">
        <div class="want-empty-icon">👀</div>
        <div class="want-empty-text">Search for a show on the Discover page and tap <strong>Seen</strong> to start tracking what you've watched. Rate them with ❤️ to unlock personalized recommendations!</div>
      </div>`;
    seenShown = 0;
    return;
  }

  controls.style.display = 'flex';
  document.getElementById('seen-search').value = '';
  document.getElementById('seen-sort').value = 'newest';

  const items = getFilteredSeenList();
  seenShown = 0;
  const batch = items.slice(0, SEEN_PAGE_SIZE);
  seenShown = batch.length;

  let html = `<div class="watchlist-grid" id="seen-grid">`;
  html += batch.map(item => renderSeenCard(item)).join('');
  html += `</div>`;

  if (items.length > seenShown) {
    html += `<button class="btn-load-more" id="seen-load-more" data-action="load-more-seen">Load More (${items.length - seenShown} remaining)</button>`;
  }

  container.innerHTML = html;
  batch.forEach(item => loadSeenExtras(item));
}

function filterSeenList() {
  const items = getFilteredSeenList();
  const container = document.getElementById('seen-list-container');

  if (items.length === 0) {
    const query = document.getElementById('seen-search').value.trim();
    container.innerHTML = `
      <div class="want-empty">
        <div class="want-empty-icon">🔍</div>
        <div class="want-empty-text">No matches for "${query}"</div>
      </div>`;
    return;
  }

  seenShown = 0;
  const batch = items.slice(0, SEEN_PAGE_SIZE);
  seenShown = batch.length;

  let html = `<div class="watchlist-grid" id="seen-grid">`;
  html += batch.map(item => renderSeenCard(item)).join('');
  html += `</div>`;

  if (items.length > seenShown) {
    html += `<button class="btn-load-more" id="seen-load-more" data-action="load-more-seen">Load More (${items.length - seenShown} remaining)</button>`;
  }

  container.innerHTML = html;
  batch.forEach(item => loadSeenExtras(item));
}

function loadMoreSeen() {
  const items = getFilteredSeenList();
  const grid = document.getElementById('seen-grid');
  if (!grid) return;

  const batch = items.slice(seenShown, seenShown + SEEN_PAGE_SIZE);
  seenShown += batch.length;

  batch.forEach(item => {
    grid.insertAdjacentHTML('beforeend', renderSeenCard(item));
    loadSeenExtras(item);
  });

  const loadMoreBtn = document.getElementById('seen-load-more');
  if (seenShown >= items.length) {
    if (loadMoreBtn) loadMoreBtn.remove();
  } else if (loadMoreBtn) {
    loadMoreBtn.textContent = `Load More (${items.length - seenShown} remaining)`;
  }
}

// ─── NOPE PAGE ───────────────────────────────────────────────────────────────
// Mirrors Seen — same paginated grid, same card layout — but the action row
// has three move-buttons (Seen / Watchlist / Remove from Nope) instead of
// rating buttons. The Nope page is the only place the user can see and
// manage their Nope'd items; entry is via the Library stats tile in Settings.
const NOPE_PAGE_SIZE = 10;
let nopeShown = 0;

function renderNopeCard(item) {
  const emoji = item.emoji || genreEmoji(item.genres);
  const cardId = `nope-${item.id}`;
  registerItem(item);

  const cachedRating = getCachedRating(item.title, item.year);
  const initialRatingHtml = shouldShowRating(cachedRating)
    ? `<span class="rating rating--titled rating--${ratingTier(cachedRating.rating)}" data-rating-id="noperate-${item.id}">(${cachedRating.rating}%)</span>`
    : `<span class="rating rating--titled" data-rating-id="noperate-${item.id}"></span>`;

  return `
    <div class="watchlist-card" id="${cardId}">
      <div class="watchlist-poster-placeholder clickable-title" data-nope-poster="${item.id}" data-action="load-item-direct" data-id="${item.id}">
        ${emoji}
      </div>
      <div class="watchlist-info">
        <div class="watchlist-header">
          <div class="watchlist-title-row">
            <span class="watchlist-title clickable-title" data-action="load-item-direct" data-id="${item.id}">${item.title}</span>
            ${initialRatingHtml}
          </div>
          <div class="watchlist-type">${item.type}</div>
        </div>
        <div class="watchlist-meta">${item.year} · ${item.genres}</div>
        <div class="watchlist-desc">${item.description || ''}</div>
        <div class="watchlist-extras" data-nope-extras="${item.id}"></div>
        <div class="watchlist-actions nope-actions">
          <button class="btn-watching" data-action="nope-mark-seen" data-id="${item.id}" title="Move to Seen">Mark Seen</button>
          <button class="btn-watching" data-action="nope-mark-want" data-id="${item.id}" title="Move to Watchlist">+ Watchlist</button>
          <button class="btn-remove" data-action="nope-remove" data-id="${item.id}" title="Remove from Nope (will be eligible for recommendations again)">Remove from Nope</button>
        </div>
      </div>
    </div>`;
}

function loadNopeExtras(item) {
  fetchPoster(item.title, item.year).then(url => {
    loadRatingFor(`noperate-${item.id}`, item.title, item.year, { withParens: true });
    if (!url) return;
    const el = document.querySelector(`[data-nope-poster="${item.id}"]`);
    if (!el) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = item.title;
    img.className = 'watchlist-poster clickable-title';
    img.setAttribute('data-action', 'load-item-direct');
    img.setAttribute('data-id', item.id);
    img.style.cursor = 'pointer';
    retryPosterLoad(img, item.title, item.year, 2);
    img.onload = () => { if (el.parentNode) el.replaceWith(img); };
  });

  Promise.all([
    fetchTmdbExtras(item.title, item.year),
    fetchStreamingLinks(item.title, item.year)
  ]).then(([{ trailerKey, providers, watchLink }, streamingLinks]) => {
    const extrasEl = document.querySelector(`[data-nope-extras="${item.id}"]`);
    if (!extrasEl) return;
    if (!trailerKey && providers.length === 0 && !streamingLinks) return;

    let html = '';
    if (trailerKey) {
      html += `<button class="mini-trailer-btn" data-action="open-trailer" data-key="${trailerKey}">&#9654; Trailer</button>`;
    }
    if (providers.length > 0 || streamingLinks) {
      html += renderProviders(providers, watchLink, streamingLinks);
    }
    extrasEl.innerHTML = html;
  });
}

function getFilteredNopeList() {
  const query = (document.getElementById('nope-search')?.value || '').trim().toLowerCase();
  const sortBy = document.getElementById('nope-sort')?.value || 'newest';
  let items = Object.values(state.nope);

  if (query) {
    items = items.filter(item =>
      item.title.toLowerCase().includes(query) ||
      (item.genres || '').toLowerCase().includes(query) ||
      (item.type || '').toLowerCase().includes(query) ||
      (item.year || '').toLowerCase().includes(query)
    );
  }

  switch (sortBy) {
    case 'newest':   items.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)); break;
    case 'oldest':   items.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0)); break;
    case 'title-az': items.sort((a, b) => a.title.localeCompare(b.title)); break;
    case 'title-za': items.sort((a, b) => b.title.localeCompare(a.title)); break;
    case 'type':     items.sort((a, b) => (a.type || '').localeCompare(b.type || '') || a.title.localeCompare(b.title)); break;
    case 'rating':   items.sort((a, b) => getItemTmdbRating(b) - getItemTmdbRating(a) || a.title.localeCompare(b.title)); break;
  }
  return items;
}

function renderNopeList() {
  const allItems = Object.values(state.nope);
  const sub = document.getElementById('nope-subheading');
  const container = document.getElementById('nope-list-container');
  const controls = document.getElementById('nope-controls');

  sub.textContent = allItems.length === 0
    ? 'Nothing noped yet'
    : `${allItems.length} title${allItems.length === 1 ? '' : 's'} noped`;

  if (allItems.length === 0) {
    controls.style.display = 'none';
    container.innerHTML = `
      <div class="want-empty">
        <div class="want-empty-icon">✕</div>
        <div class="want-empty-text">Shows you've tapped <strong>Nope</strong> on will appear here. They're hidden from recommendations until you remove them from this list.</div>
      </div>`;
    nopeShown = 0;
    return;
  }

  controls.style.display = 'flex';
  document.getElementById('nope-search').value = '';
  document.getElementById('nope-sort').value = 'newest';

  const items = getFilteredNopeList();
  nopeShown = 0;
  const batch = items.slice(0, NOPE_PAGE_SIZE);
  nopeShown = batch.length;

  let html = `<div class="watchlist-grid" id="nope-grid">`;
  html += batch.map(item => renderNopeCard(item)).join('');
  html += `</div>`;

  if (items.length > nopeShown) {
    html += `<button class="btn-load-more" id="nope-load-more" data-action="load-more-nope">Load More (${items.length - nopeShown} remaining)</button>`;
  }

  container.innerHTML = html;
  batch.forEach(item => loadNopeExtras(item));
}

function filterNopeList() {
  const items = getFilteredNopeList();
  const container = document.getElementById('nope-list-container');

  if (items.length === 0) {
    const query = document.getElementById('nope-search').value.trim();
    container.innerHTML = `
      <div class="want-empty">
        <div class="want-empty-icon">🔍</div>
        <div class="want-empty-text">No matches for "${query}"</div>
      </div>`;
    return;
  }

  nopeShown = 0;
  const batch = items.slice(0, NOPE_PAGE_SIZE);
  nopeShown = batch.length;

  let html = `<div class="watchlist-grid" id="nope-grid">`;
  html += batch.map(item => renderNopeCard(item)).join('');
  html += `</div>`;

  if (items.length > nopeShown) {
    html += `<button class="btn-load-more" id="nope-load-more" data-action="load-more-nope">Load More (${items.length - nopeShown} remaining)</button>`;
  }

  container.innerHTML = html;
  batch.forEach(item => loadNopeExtras(item));
}

function loadMoreNope() {
  const items = getFilteredNopeList();
  const grid = document.getElementById('nope-grid');
  if (!grid) return;

  const batch = items.slice(nopeShown, nopeShown + NOPE_PAGE_SIZE);
  nopeShown += batch.length;

  batch.forEach(item => {
    grid.insertAdjacentHTML('beforeend', renderNopeCard(item));
    loadNopeExtras(item);
  });

  const loadMoreBtn = document.getElementById('nope-load-more');
  if (nopeShown >= items.length) {
    if (loadMoreBtn) loadMoreBtn.remove();
  } else if (loadMoreBtn) {
    loadMoreBtn.textContent = `Load More (${items.length - nopeShown} remaining)`;
  }
}

// Move handlers — Nope items get migrated to Seen / Want, or removed
// outright (which makes them eligible for recommendations again). Each
// transition triggers a list re-render so the card disappears in place.
function moveNopeToSeen(id) {
  const item = state.nope[id];
  if (!item) return;
  State.removeNope(id);
  State.addSeen(item);
  showToast(`Moved "${item.title}" to Seen`);
  renderNopeList();
}

function moveNopeToWant(id) {
  const item = state.nope[id];
  if (!item) return;
  State.removeNope(id);
  State.addWant(item);
  showToast(`Moved "${item.title}" to Watchlist`);
  renderNopeList();
}

function removeFromNope(id) {
  const item = state.nope[id];
  if (!item) return;
  State.removeNope(id);
  showToast(`Removed "${item.title}" from Nope`);
  renderNopeList();
}

function setRating(id, rating, btn) {
  const newRating = State.setRating(id, rating);
  if (newRating === null && !state.seen[id]) return;
  const row = btn.closest('.seen-rating-row');
  row.querySelectorAll('.rating-btn').forEach(b => {
    b.classList.remove('active-loved', 'active-liked', 'active-meh', 'active-disliked');
  });
  if (newRating) {
    btn.classList.add('active-' + newRating);
  }
}

function removeFromSeen(id) {
  const item = State.removeSeen(id);
  if (!item) return;
  const el = document.getElementById('seen-' + id);
  if (el) { el.style.transition = 'all 0.3s'; el.style.opacity = '0'; el.style.transform = 'scale(0.95)'; setTimeout(() => el.remove(), 300); }
  showToast(`Removed "${item.title}" from seen`);
  const remaining = Object.keys(state.seen).length;
  document.getElementById('seen-subheading').textContent =
    remaining === 0 ? 'Nothing marked as seen yet' : `${remaining} title${remaining === 1 ? '' : 's'} seen`;
  if (remaining === 0) setTimeout(() => renderSeenList(), 350);
}
