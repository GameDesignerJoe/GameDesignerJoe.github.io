// ─── "WE BOTH WANNA WATCH" ──────────────────────────────────────────────────
// Link one other person's profile (by their sync code) and get a single
// shared row on Discover. Their lists are read-only and are NEVER shown as
// lists — the only thing that surfaces is this row:
//
//   1. shows on BOTH watchlists
//   2. fresh picks based on what you BOTH loved (TMDB, plus one AI batch
//      when AI is available), minus anything either of you has seen or noped
//   3. shows on their watchlist that are new to you
//   4. shows on your watchlist they haven't seen or noped
//
// Loaded before app.js; everything here runs later, at call time, so it can
// freely use app.js / state.js globals.

const TOGETHER_LS_KEY = 'flickpick_together_cache_v1';
const TOGETHER_REFRESH_MS = 2 * 60 * 1000;       // re-read partner's lists this often
const TOGETHER_RECS_TTL = 24 * 60 * 60 * 1000;   // shared picks are rebuilt daily
const TOGETHER_REC_SEEDS = 8;                    // shared-love titles we ask TMDB about
const TOGETHER_MINE_ONLY_MAX = 12;               // cap on tier 4 so it can't flood the row
const TOGETHER_AI_COUNT = 12;

const together = {
  code: '',          // partner code the data below belongs to
  lists: null,       // { seen, want, nope } — slimmed copy of the partner's lists
  index: null,       // lookup built from lists
  fetchedAt: 0,
  loading: false,
  error: '',
  recs: [],          // shared picks (tier 2)
  recsKey: '',
  recsAt: 0,
  recsLoading: false,
  aiDoneKey: '',     // recsKey the AI batch already ran for
  order: [],         // [{ item, tier }] — stable display order
};

function togetherPartnerCode() {
  return ((state.settings && state.settings.partnerCode) || '').trim().toLowerCase();
}

function togetherLabel() {
  const name = ((state.settings && state.settings.partnerName) || '').trim();
  // Always say who the row is shared with: their name if one was entered,
  // otherwise their sync code.
  return `We Both Wanna Watch (${name || togetherPartnerCode()})`;
}

// ─── PARTNER DATA ───────────────────────────────────────────────────────────
// Keep only what the shared row needs from the partner's saved items.
function _slimPartnerLists(remote) {
  const keep = ['title', 'year', 'type', 'genres', 'description', 'emoji', 'rating', 'language',
    'tmdbId', 'mediaType', 'posterPath', 'tmdbRating', 'tmdbVoteCount', 'addedAt', 'noRewatch'];
  // keepSeen = the partner's own "I'd rewatch" setting (on unless they turned it off).
  const out = { seen: {}, want: {}, nope: {}, keepSeen: !(remote && remote.settings && remote.settings.togetherKeepSeen === false) };
  for (const list of ['seen', 'want', 'nope']) {
    for (const raw of Object.values((remote && remote[list]) || {})) {
      if (!raw || !raw.title) continue;
      const item = {};
      for (const k of keep) if (raw[k] !== undefined && raw[k] !== null) item[k] = raw[k];
      item.id = normalizeId(item.title, item.year);
      out[list][item.id] = item;
    }
  }
  return out;
}

function _buildPartnerIndex(lists) {
  const byId = new Map();
  const byTitle = new Map();
  // want first so that, if a title somehow sits in two lists, the more
  // decisive ones (seen / nope) overwrite it.
  for (const list of ['want', 'seen', 'nope']) {
    for (const item of Object.values(lists[list])) {
      byId.set(item.id, list);
      const t = fuzzyNormalize(item.title);
      if (!t) continue;
      if (!byTitle.has(t)) byTitle.set(t, []);
      byTitle.get(t).push({ list, year: String(item.year || '') });
    }
  }
  return { byId, byTitle };
}

// Which of the partner's lists is this show in? 'want' | 'seen' | 'nope' | null.
// Matches by id, then by title when the years agree (or one is missing, or
// they're a year apart — sources disagree on premiere years).
function partnerStatus(item) {
  const idx = together.index;
  if (!idx || !item) return null;
  const direct = idx.byId.get(item.id) || idx.byId.get(normalizeId(item.title, item.year));
  if (direct) return direct;
  const entries = idx.byTitle.get(fuzzyNormalize(item.title));
  if (!entries) return null;
  const y = parseInt(item.year, 10);
  let found = null;
  for (const e of entries) {
    const ey = parseInt(e.year, 10);
    if (isNaN(y) || isNaN(ey) || Math.abs(y - ey) <= 1) found = e.list;
  }
  return found;
}

// "I've seen it, but I'd watch it again with you." Each person has their own
// switch (Settings → Watch Together), on by default.
function myKeepSeen() {
  return !(state.settings && state.settings.togetherKeepSeen === false);
}
function partnerKeepSeen() {
  return !(together.lists && together.lists.keepSeen === false);
}

// The partner's saved copy of a show they've SEEN (to read their rating).
function _partnerSeenItem(item) {
  if (!together.lists) return null;
  const seen = together.lists.seen;
  if (seen[item.id]) return seen[item.id];
  const t = fuzzyNormalize(item.title);
  return Object.values(seen).find(p => fuzzyNormalize(p.title) === t) || null;
}

// A seen show is offered for a rewatch unless the person who saw it disliked it.
function _rewatchOk(mineSeen, theirsSeen) {
  if (mineSeen) {
    const mine = state.seen[mineSeen.id] || mineSeen;
    return myKeepSeen() && mine.rating !== 'disliked';
  }
  if (!partnerKeepSeen()) return false;
  return !(theirsSeen && theirsSeen.rating === 'disliked');
}

function _saveTogetherCache() {
  try {
    localStorage.setItem(TOGETHER_LS_KEY, JSON.stringify({
      code: together.code,
      lists: together.lists,
      fetchedAt: together.fetchedAt,
      recs: together.recs.map(stampRatingOnItem),
      recsKey: together.recsKey,
      recsAt: together.recsAt,
      aiDoneKey: together.aiDoneKey,
    }));
  } catch (e) {}
}

function _restoreTogetherCache(code) {
  try {
    const c = JSON.parse(localStorage.getItem(TOGETHER_LS_KEY) || 'null');
    if (!c || c.code !== code || !c.lists) return false;
    together.code = code;
    together.lists = c.lists;
    together.index = _buildPartnerIndex(c.lists);
    together.fetchedAt = c.fetchedAt || 0;
    together.recs = Array.isArray(c.recs) ? c.recs : [];
    together.recsKey = c.recsKey || '';
    together.recsAt = c.recsAt || 0;
    together.aiDoneKey = c.aiDoneKey || '';
    together.recs.forEach(primeTmdbCachesFromItem);
    Object.values(c.lists.want || {}).forEach(primeTmdbCachesFromItem);
    return true;
  } catch (e) {
    return false;
  }
}

function resetTogether() {
  together.code = '';
  together.lists = null;
  together.index = null;
  together.fetchedAt = 0;
  together.loading = false;
  together.error = '';
  together.recs = [];
  together.recsKey = '';
  together.recsAt = 0;
  together.recsLoading = false;
  together.aiDoneKey = '';
  together.order = [];
  try { localStorage.removeItem(TOGETHER_LS_KEY); } catch (e) {}
}

// Pull the partner's lists from cloud sync. Resolves true on success.
async function fetchPartnerLists(code) {
  together.loading = true;
  together.error = '';
  try {
    const res = await fetch(`/api/sync?code=${encodeURIComponent(code)}`);
    if (!res.ok) throw new Error(`Couldn't reach their profile (${res.status})`);
    const data = await res.json();
    if (togetherPartnerCode() !== code) return false; // unlinked/changed while loading
    if (!data.state) {
      together.error = 'No profile found for that code yet. They need to set a sync code and tap Sync first.';
      return false;
    }
    together.code = code;
    together.lists = _slimPartnerLists(data.state);
    together.index = _buildPartnerIndex(together.lists);
    together.fetchedAt = Date.now();
    _saveTogetherCache();
    return true;
  } catch (err) {
    together.error = err.message || 'Couldn\'t reach their profile.';
    return false;
  } finally {
    together.loading = false;
  }
}

// ─── SHARED PICKS (tier 2) ──────────────────────────────────────────────────
// Titles you BOTH rated well: both ❤️ first, then one ❤️ + one 👍.
function _sharedLoveSeeds() {
  if (!together.lists) return [];
  const score = (r) => (r === 'loved' ? 2 : r === 'liked' ? 1 : 0);
  const seeds = [];
  for (const mine of Object.values(state.seen)) {
    const a = score(mine.rating);
    if (!a) continue;
    if (partnerStatus(mine) !== 'seen') continue;
    const theirs = together.lists.seen[mine.id]
      || Object.values(together.lists.seen).find(p => fuzzyNormalize(p.title) === fuzzyNormalize(mine.title));
    const b = score(theirs && theirs.rating);
    if (!b || a + b < 3) continue;
    seeds.push({ item: mine, score: a + b });
  }
  seeds.sort((x, y) => y.score - x.score || (y.item.addedAt || 0) - (x.item.addedAt || 0));
  return seeds.map(s => s.item);
}

function _knownToEither(item) {
  return !!findItemInState(item) || !!partnerStatus(item);
}

async function _aiSharedPicks(sharedSeeds) {
  if (!hasAiKey() || !together.lists) return [];
  const fmt = (i) => `"${i.title}" (${i.type || 'title'}, ${i.year || '?'})`;
  const lovedBy = (items) => shuffleArray(items.filter(i => i.rating === 'loved')).slice(0, 12).map(fmt).join(', ');
  const shared = sharedSeeds.slice(0, 12).map(fmt).join(', ');
  const mine = lovedBy(Object.values(state.seen));
  const theirs = lovedBy(Object.values(together.lists.seen));
  if (!shared && (!mine || !theirs)) return [];

  const exclude = together.recs.slice(-30).map(i => `- ${i.title}`).join('\n');
  const prompt = `You are a film and TV expert picking something for two people to watch TOGETHER.
${shared ? `Both of them loved: ${shared}` : ''}
${mine ? `Person A's favourites: ${mine}` : ''}
${theirs ? `Person B's favourites: ${theirs}` : ''}
Recommend ${TOGETHER_AI_COUNT} shows or movies that sit where their tastes overlap — things BOTH would enjoy, not a compromise neither loves. They've each watched a lot, so favour strong but less obvious titles.
Return ONLY valid JSON, no markdown:
{"recs":[{"title":"Title","type":"TV Show or Movie","year":"2022","genres":"Comedy, Drama","emoji":"🎭","description":"Factual one-sentence synopsis.","blurb":"Short reason both would enjoy it."}]}
Real titles only.${exclude ? `\nDo NOT include:\n${exclude}` : ''}`;

  try {
    const data = await callAI({ tier: 'fast', max_tokens: 1800, messages: [{ role: 'user', content: prompt }] });
    const parsed = parseClaudeJSON(data.content[0].text);
    const raw = Array.isArray(parsed && parsed.recs) ? parsed.recs : [];
    return raw.filter(r => r && r.title).map(normalizeItem);
  } catch (e) {
    if (e.code !== 'NO_AI_KEY') console.warn('Shared picks AI error:', e.message);
    return [];
  }
}

// Build (or reuse) the shared picks, then repaint. Cheap to call repeatedly.
async function loadTogetherRecs() {
  if (!together.lists || together.recsLoading) return;
  let seeds = _sharedLoveSeeds();
  const sharedSeeds = seeds.slice();
  // No shared favourites yet → seed from what's on both watchlists instead.
  if (seeds.length === 0) {
    seeds = Object.values(state.want).filter(i => partnerStatus(i) === 'want');
  }
  seeds = seeds.slice(0, TOGETHER_REC_SEEDS);
  const key = `${together.code}|${seeds.map(i => i.id).sort().join(',')}`;
  const fresh = together.recsKey === key && Date.now() - together.recsAt < TOGETHER_RECS_TTL;
  const needTmdb = !fresh && seeds.length > 0;
  const needAi = hasAiKey() && together.aiDoneKey !== key;
  if (!needTmdb && !needAi) return;

  together.recsLoading = true;
  try {
    if (!fresh) { together.recs = []; together.recsKey = key; together.recsAt = Date.now(); }
    const have = new Set(together.recs.map(i => i.id));
    const add = (items) => {
      for (const item of items) {
        if (!item || !item.id || have.has(item.id) || _knownToEither(item)) continue;
        have.add(item.id);
        together.recs.push(item);
      }
    };

    if (needTmdb) {
      const per = await Promise.all(seeds.map(s =>
        fetchTmdbRecommendations(s, 20, 'recommendations').catch(() => null)));
      if (together.recsKey !== key) return;
      // Round-robin so one favourite doesn't dominate the picks.
      const merged = [];
      for (let i = 0, more = true; more; i++) {
        more = false;
        for (const list of per) {
          if (list && i < list.length) { merged.push(list[i]); more = true; }
        }
      }
      add(merged);
      rebuildTogetherOrder();
      displayTogetherCarousel();
    }

    if (needAi) {
      const picks = await _aiSharedPicks(sharedSeeds);
      if (together.recsKey !== key) return;
      // Only mark the AI batch as done if it actually ran (not paused/failed).
      if (picks.length > 0) together.aiDoneKey = key;
      add(picks);
    }
    _saveTogetherCache();
    rebuildTogetherOrder();
    displayTogetherCarousel();
  } finally {
    together.recsLoading = false;
  }
}

// ─── ORDER + DISPLAY ────────────────────────────────────────────────────────
function rebuildTogetherOrder() {
  if (!together.lists) { together.order = []; return; }
  const recent = (a, b) => (b.addedAt || 0) - (a.addedAt || 0);

  const both = [];
  const mineOnly = [];
  for (const item of Object.values(state.want)) {
    const theirs = partnerStatus(item);
    if (theirs === 'want') both.push(item);
    else if (theirs === null) mineOnly.push(item);
  }
  both.sort(recent);
  mineOnly.sort(recent);

  // Rewatches: one of you has seen it, the other still wants to.
  const rewatch = [];
  if (myKeepSeen()) {
    for (const item of Object.values(state.seen)) {
      if (partnerStatus(item) === 'want' && _rewatchOk(item, null)) rewatch.push(item);
    }
  }
  if (partnerKeepSeen()) {
    for (const item of Object.values(state.want)) {
      if (partnerStatus(item) === 'seen' && _rewatchOk(null, _partnerSeenItem(item))) rewatch.push(item);
    }
  }
  rewatch.sort(recent);

  const theirsOnly = Object.values(together.lists.want)
    .filter(item => !findItemInState(item))
    .sort(recent);

  const picks = preferNewerOrder(together.recs.filter(item => !_knownToEither(item)));

  const order = both.map(item => ({ item, tier: 'both' }));
  for (const item of rewatch) order.push({ item, tier: 'rewatch' });
  // Alternate shared picks with their-watchlist finds so neither buries the other.
  for (let i = 0; i < Math.max(picks.length, theirsOnly.length); i++) {
    if (picks[i]) order.push({ item: picks[i], tier: 'pick' });
    if (theirsOnly[i]) order.push({ item: theirsOnly[i], tier: 'theirs' });
  }
  for (const item of mineOnly.slice(0, TOGETHER_MINE_ONLY_MAX)) order.push({ item, tier: 'mine' });

  const seenIds = new Set();
  together.order = order.filter(e => (seenIds.has(e.item.id) ? false : (seenIds.add(e.item.id), true)));
}

// What's showable right now. Re-evaluated on every paint so tagging a card
// Seen/Nope drops it immediately without reshuffling the rest.
function getVisibleTogetherItems() {
  together.checking = false;
  const out = [];
  for (const e of together.order) {
    const verdict = _togetherVerdict(e);
    if (verdict === 'wait') { together.checking = true; break; } // fill in order, never mid-row
    if (verdict) out.push(e);
  }
  return out;
}

// Noped outright, or "seen it and wouldn't watch it again".
function _iNoped(item) {
  const id = state.nope[item.id] || state.seen[item.id] ? item.id : normalizeId(item.title, item.year);
  if (state.nope[id]) return true;
  return !!(state.seen[id] && state.seen[id].noRewatch);
}
function _theyNoped(item) {
  if (!together.lists) return false;
  if (together.lists.nope[item.id]) return true;
  const t = fuzzyNormalize(item.title);
  if (Object.values(together.lists.nope).some(p => fuzzyNormalize(p.title) === t && (!p.year || !item.year || Math.abs(parseInt(p.year, 10) - parseInt(item.year, 10)) <= 1))) return true;
  const seen = _partnerSeenItem(item);
  return !!(seen && seen.noRewatch);
}

// true = show, false = hide, 'wait' = a shared pick whose filter check isn't in yet.
function _togetherVerdict(e) {
  return (() => {
    // A Nope from EITHER person takes the show off the shared row for both.
    if (_iNoped(e.item) || _theyNoped(e.item)) return false;
    const mine = findItemInState(e.item);
    const theirs = partnerStatus(e.item);
    // Seen by one of you: stays only as a rewatch the other still wants.
    if (mine === 'seen') {
      if (theirs !== 'want' || !_rewatchOk(e.item, null)) return false;
    } else if (theirs === 'seen') {
      if (mine !== 'want' || !_rewatchOk(null, _partnerSeenItem(e.item))) return false;
    }
    if (e.tier !== 'pick') return passesWatchlistFilters(e.item);
    // Shared picks are discovery: only show one once its filter verdict is in
    // (no showing a card and then pulling it a second later).
    if (!filterVerdictReady(e.item)) {
      ensureFilterVerdict(e.item, debouncedDisplayTogether);
      return 'wait';
    }
    return passesFilters(e.item);
  })();
}

let _togetherRepaintTimer = null;
function debouncedDisplayTogether() {
  if (_togetherRepaintTimer) clearTimeout(_togetherRepaintTimer);
  _togetherRepaintTimer = setTimeout(() => { _togetherRepaintTimer = null; displayTogetherCarousel(); }, 300);
}

function _togetherMessage(html) {
  return `<div style="grid-column:1/-1;text-align:center;padding:24px 16px;color:var(--muted);font-size:13px">${html}</div>`;
}

function displayTogetherCarousel() {
  const section = document.getElementById('together-carousel');
  const track = document.getElementById('together-car-track');
  if (!section || !track) return;
  if (!togetherPartnerCode()) { section.style.display = 'none'; return; }
  section.style.display = '';
  const labelEl = document.getElementById('together-car-label');
  if (labelEl) labelEl.textContent = togetherLabel();

  const cols = getCarouselPageSize();
  track.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  const s = carouselState.together;
  const prevBtn = document.getElementById('together-car-prev');
  const nextBtn = document.getElementById('together-car-next');
  const setNav = (total) => {
    if (prevBtn) prevBtn.disabled = s.page === 0;
    if (nextBtn) nextBtn.disabled = (s.page + 1) * cols >= total;
  };

  if (!together.lists) {
    if (together.loading) {
      const ph = `<div class="carousel-item carousel-item-loading"><div class="carousel-item-placeholder"><div class="loading-spinner" style="width:24px;height:24px;margin:0 auto"></div></div><div class="carousel-item-title" style="color:var(--text-muted)">Loading...</div></div>`;
      track.innerHTML = Array(cols).fill(ph).join('');
    } else {
      track.innerHTML = _togetherMessage(escapeHtml(together.error || 'Couldn\'t load the shared row. Check the code in Settings.'));
    }
    setNav(0);
    return;
  }

  const visible = getVisibleTogetherItems();
  if (visible.length === 0) {
    track.innerHTML = _togetherMessage(together.checking
      ? 'Checking where it\'s streaming…'
      : together.recsLoading
      ? 'Finding shows you\'ll both like…'
      : 'Nothing overlaps yet. As you both add to your watchlists and rate what you\'ve seen with ❤️, shared picks show up here.');
    setNav(0);
    return;
  }

  const lastPage = Math.max(0, Math.ceil(visible.length / cols) - 1);
  if (s.page > lastPage) s.page = lastPage;
  const batch = visible.slice(s.page * cols, s.page * cols + cols);

  const waitCard = together.checking
    ? '<div class="carousel-item carousel-item-loading"><div class="carousel-item-placeholder"><div class="loading-spinner" style="width:24px;height:24px;margin:0 auto"></div></div><div class="carousel-item-title carousel-item-status">Checking where it\'s streaming…</div></div>'
    : '';
  track.innerHTML = batch.map(e => {
    let html = renderCarouselItem(e.item, true);
    const mine = findItemInState(e.item);
    const theirs = partnerStatus(e.item);
    let badge = '';
    if (mine === 'want' && theirs === 'want') badge = '<div class="together-badge" title="On both watchlists">Both ★</div>';
    // "Rewatch" only for the one who has seen it. For the one who hasn't,
    // it's simply a show you both want to watch.
    else if (mine === 'seen') badge = '<div class="together-badge" title="You\'ve seen it and would watch again">Rewatch ↻</div>';
    else if (theirs === 'seen') badge = '<div class="together-badge" title="You both want to watch this">Both ★</div>';
    if (badge) {
      html = html.replace('<div class="carousel-item-placeholder"', `${badge}<div class="carousel-item-placeholder"`);
    }
    return html;
  }).join('') + Array(Math.max(0, cols - batch.length)).fill(waitCard).join('');
  batch.forEach(e => {
    loadCarouselPoster(e.item);
    loadTrailerBtnFor(e.item.id, e.item.title, e.item.year);
  });
  setNav(visible.length);
}

// Entry point — called whenever Discover's rows are (re)initialised.
function renderTogetherCarousel() {
  const section = document.getElementById('together-carousel');
  if (!section) return;
  const code = togetherPartnerCode();
  if (!code) { section.style.display = 'none'; return; }

  if (together.code !== code || !together.lists) {
    // Different (or first) partner: start clean, then try the local copy.
    const keepError = together.error;
    together.lists = null; together.index = null; together.order = [];
    together.recs = []; together.recsKey = ''; together.aiDoneKey = '';
    together.code = code;
    together.error = keepError;
    _restoreTogetherCache(code);
  }

  if (together.lists) {
    rebuildTogetherOrder();
    displayTogetherCarousel();
    loadTogetherRecs();
  } else {
    displayTogetherCarousel();
  }

  const stale = Date.now() - together.fetchedAt > TOGETHER_REFRESH_MS;
  if (stale && !together.loading) {
    const hadLists = !!together.lists;
    fetchPartnerLists(code).then(ok => {
      if (togetherPartnerCode() !== code) return;
      if (ok) {
        rebuildTogetherOrder();
        loadTogetherRecs();
      } else if (hadLists) {
        // Keep showing the last good copy; try again on a later visit.
        together.error = '';
      }
      displayTogetherCarousel();
    });
    if (!hadLists) displayTogetherCarousel(); // show loading cards
  }
}

// Background check (app reopened, or every couple of minutes while it's
// open): re-read the partner's lists and repaint ONLY if something changed,
// so the row doesn't flicker for no reason.
function refreshTogetherQuietly() {
  const code = togetherPartnerCode();
  if (!code || together.loading || !together.lists || together.code !== code) return;
  if (Date.now() - together.fetchedAt < TOGETHER_REFRESH_MS) return;
  const before = JSON.stringify(together.lists);
  fetchPartnerLists(code).then(ok => {
    if (!ok) { together.error = ''; return; }
    if (JSON.stringify(together.lists) === before) return;
    rebuildTogetherOrder();
    displayTogetherCarousel();
    loadTogetherRecs();
  });
}

// ─── SETTINGS CARD ──────────────────────────────────────────────────────────
function setTogetherStatus(msg, kind) {
  const el = document.getElementById('partner-status');
  if (!el) return;
  el.textContent = msg || '';
  el.classList.remove('success', 'error');
  if (kind) el.classList.add(kind);
}

function renderTogetherSettings() {
  const codeEl = document.getElementById('partner-code-input');
  const nameEl = document.getElementById('partner-name-input');
  if (codeEl) codeEl.value = (state.settings && state.settings.partnerCode) || '';
  if (nameEl) nameEl.value = (state.settings && state.settings.partnerName) || '';
  const removeBtn = document.getElementById('partner-remove-btn');
  if (removeBtn) removeBtn.style.display = togetherPartnerCode() ? '' : 'none';
  setTogetherStatus('');
}

async function handleSavePartner() {
  const codeEl = document.getElementById('partner-code-input');
  const nameEl = document.getElementById('partner-name-input');
  const code = ((codeEl && codeEl.value) || '').trim().toLowerCase();
  const name = ((nameEl && nameEl.value) || '').trim().slice(0, 30);
  if (!code) { setTogetherStatus('Enter their sync code first', 'error'); return; }
  if (!/^[a-z0-9_\-]{2,40}$/.test(code)) {
    setTogetherStatus('Code: 2–40 letters, numbers, _ or -', 'error');
    return;
  }
  const myCode = (localStorage.getItem(SYNC_CODE_KEY) || '').toLowerCase();
  if (myCode && myCode === code) {
    setTogetherStatus('That\'s your own sync code — enter theirs.', 'error');
    return;
  }

  setTogetherStatus('Checking…');
  resetTogether();
  State.updateSettings({ partnerCode: code, partnerName: name });
  const ok = await fetchPartnerLists(code);
  if (!ok) {
    setTogetherStatus(together.error || 'Couldn\'t load that profile.', 'error');
    // Keep the code saved: the row will start working once they've synced.
  } else {
    rebuildTogetherOrder();
    const both = together.order.filter(e => e.tier === 'both').length;
    setTogetherStatus(`Linked ✓ — ${both} show${both === 1 ? '' : 's'} on both watchlists so far`, 'success');
    loadTogetherRecs();
  }
  const removeBtn = document.getElementById('partner-remove-btn');
  if (removeBtn) removeBtn.style.display = '';
  displayTogetherCarousel();
}

function handleRemovePartner() {
  resetTogether();
  State.updateSettings({ partnerCode: '', partnerName: '' });
  renderTogetherSettings();
  setTogetherStatus('Unlinked. Their lists were removed from this device.');
  displayTogetherCarousel();
}
