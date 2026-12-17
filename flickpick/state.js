// ─── FLICKPICK STATE MANAGEMENT ─────────────────────────────────────────────
// Centralized state mutations. All reads go through `state.seen[id]` etc.
// All writes go through the `State` object which handles normalization,
// deduplication, persistence, and change notification.

// User filter / preference defaults. New keys here are merged in on load.
const DEFAULT_SETTINGS = {
  ageLimit: null,            // years from current year, or null = no limit
  englishOnly: false,
  hideNoProviders: false,
  hideNoTrailer: false,
  onlyMyProviders: false,    // ignored unless myProviders.length > 0
  myProviders: [],           // TMDB provider names: ['Netflix', 'Disney Plus', ...]
  searchHideTagged: false,   // browse searches ("great sci-fi") leave out what's already on my lists
  preferNewer: true,         // recommendation rows put recent releases first and blend in what's out now
  minRating: 0,              // 0-100; hide discovery items below this %, 0 = no filter
  aiProvider: 'anthropic',   // 'anthropic' | 'openai' | 'google' | 'xai' | 'groq' | 'fal' | 'custom'
  customAi: { baseUrl: '', model: '' }, // OpenAI-compatible endpoint config when aiProvider==='custom'; not secret, syncs
  partnerCode: '',           // someone else's sync code — powers the "We Both Wanna Watch" row
  partnerName: '',           // optional label for that row ("You & Sam")
  togetherKeepSeen: true,    // shared row keeps shows I've already seen if they still want to watch ("I'd rewatch")
  updatedAt: 0,              // ms timestamp for cloud-sync merge (newest wins)
};

// API keys live OUTSIDE state.settings, in their own localStorage slot. This
// guarantees the cloud-sync payload (which serializes `state` only) never
// carries a key. Anyone who guesses a sync code can't ever read someone
// else's key. See plan §Security for the threat model.
const API_KEYS_LS_KEY = 'flickpick_api_keys_v1';

const ApiKeys = {
  get(provider) {
    try {
      const blob = JSON.parse(localStorage.getItem(API_KEYS_LS_KEY) || '{}') || {};
      return blob[provider] || '';
    } catch { return ''; }
  },
  set(provider, key) {
    let blob = {};
    try { blob = JSON.parse(localStorage.getItem(API_KEYS_LS_KEY) || '{}') || {}; } catch {}
    const trimmed = (key || '').trim();
    if (trimmed) blob[provider] = trimmed;
    else delete blob[provider];
    localStorage.setItem(API_KEYS_LS_KEY, JSON.stringify(blob));
  },
  clear(provider) { this.set(provider, ''); },
};

// Family passcode — unlocks the server-side AI key (see lib/recommend-core.js)
// for people who don't have an API key of their own. Like API keys, it lives
// in its own localStorage slot so cloud sync never carries it.
const FAMILY_CODE_LS_KEY = 'flickpick_family_code_v1';

const FamilyCode = {
  get() {
    try { return (localStorage.getItem(FAMILY_CODE_LS_KEY) || '').trim(); } catch { return ''; }
  },
  set(code) {
    const trimmed = (code || '').trim();
    try {
      if (trimmed) localStorage.setItem(FAMILY_CODE_LS_KEY, trimmed);
      else localStorage.removeItem(FAMILY_CODE_LS_KEY);
    } catch {}
  },
};

let state = {
  seen: {},   // id -> item (with rating, addedAt)
  want: {},   // id -> item (with addedAt)
  nope: {},   // id -> item
  removed: {},// id -> ms timestamp the user last REMOVED this item (see importData)
  settings: { ...DEFAULT_SETTINGS },
};

// How long a "removed" marker is kept. Long enough for every device to sync.
const REMOVED_TTL = 120 * 24 * 60 * 60 * 1000;

// ─── ITEM STORE ─────────────────────────────────────────────────────────────
// Registry of all items seen during this session, keyed by ID.
// Render functions register items here so toggle handlers can look them up
// by ID instead of parsing JSON from DOM attributes.
const itemStore = {};

function registerItem(item) {
  if (item && item.id) itemStore[item.id] = item;
}

function registerItems(items) {
  items.forEach(registerItem);
}

function getStoredItem(id) {
  return itemStore[id] || state.seen[id] || state.want[id] || state.nope[id];
}

// ─── NORMALIZATION ──────────────────────────────────────────────────────────
// Canonical id used as the dedupe key across local state and cloud-sync. We
// strip a trailing year suffix from the title BEFORE normalizing if it
// matches the `year` field — some sources return "Atomic Blonde (2017)" as
// the title while others return "Atomic Blonde" with year=2017. Without
// this strip, those produce different ids ("atomic-blonde-2017-2017" vs
// "atomic-blonde-2017") and silently coexist as duplicates after sync.
// _deduplicateCollection re-runs this normalizer on load, so existing
// duplicates collapse the next time the app reads from localStorage.
function normalizeId(title, year) {
  let cleanTitle = title || '';
  if (year) {
    const y = String(year).replace(/[^0-9]/g, '');
    if (y) {
      cleanTitle = cleanTitle
        .replace(new RegExp(`\\s*\\(${y}\\)\\s*$`), '')   // "Atomic Blonde (2017)"
        .replace(new RegExp(`\\s+${y}\\s*$`), '');        // "Atomic Blonde 2017"
    }
  }
  const base = cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return year ? `${base}-${year}` : base;
}

function normalizeItem(item) {
  return { ...item, id: normalizeId(item.title, item.year) };
}

function normalizeItems(items) {
  return items.map(normalizeItem);
}

// Strip transient blurb field — only description gets persisted
function itemForState(item) {
  // blurb is transient; rec* fields describe a recommendation, not the show.
  const { blurb, recFrom, recNote, recId, fresh, popularity, ...rest } = item;
  return rest;
}

// ─── INTERNAL HELPERS ───────────────────────────────────────────────────────
function _deduplicateCollection(collection) {
  const normalized = {};
  for (const [oldId, item] of Object.entries(collection)) {
    const newId = normalizeId(item.title, item.year);
    if (!normalized[newId] || (item.addedAt || 0) > (normalized[newId].addedAt || 0)) {
      normalized[newId] = { ...item, id: newId };
    }
  }
  return normalized;
}

// ─── STATE OBJECT (all mutations go through here) ───────────────────────────
const State = {
  _persist() {
    localStorage.setItem('flickpick_state', JSON.stringify(state));
    updateWantCount();
    updateSeenCount();
  },

  // Called after the user ADDS something (a tag or a rating). app.js uses
  // it to schedule a quiet background cloud sync so other devices — and a
  // partner's "We Both Wanna Watch" row — see the change without waiting
  // for the next app launch.
  // Tell the rest of the app which list a show just went into (used to
  // answer a recommendation the moment its show is tagged).
  _tagged(id, list) {
    if (typeof onLibraryTagged === 'function') {
      try { onLibraryTagged(id, list); } catch {}
    }
  },

  _added() {
    if (typeof onLibraryAdded === 'function') {
      try { onLibraryAdded(); } catch {}
    }
  },

  load() {
    try {
      const s = localStorage.getItem('flickpick_state');
      if (s) {
        const parsed = JSON.parse(s);
        state.seen = _deduplicateCollection(parsed.seen || {});
        state.want = _deduplicateCollection(parsed.want || {});
        state.nope = _deduplicateCollection(parsed.nope || {});
        state.removed = (parsed.removed && typeof parsed.removed === 'object') ? parsed.removed : {};
        state.settings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
        for (const id in state.seen) {
          if (state.seen[id].rating === undefined) state.seen[id].rating = null;
        }
        localStorage.setItem('flickpick_state', JSON.stringify(state));
      }
    } catch(e) {
      console.error('Failed to load state:', e);
    }
  },

  // Remember that the user deliberately removed this item, so a later sync
  // doesn't bring the cloud's older copy of it back.
  _markRemoved(id) {
    if (!state.removed) state.removed = {};
    state.removed[id] = Date.now();
  },

  // ─── SEEN ───────────────────────────────────────────────────────────────
  addSeen(item) {
    const clean = itemForState(item);
    const nid = normalizeId(clean.title, clean.year);
    state.seen[nid] = { ...clean, id: nid, rating: null, addedAt: Date.now() };
    this._persist();
    this._added();
    this._tagged(nid, 'seen');
    return nid;
  },

  removeSeen(id) {
    const item = state.seen[id];
    if (!item) return null;
    delete state.seen[id];
    this._markRemoved(id);
    this._persist();
    return item;
  },

  // ─── WANT ───────────────────────────────────────────────────────────────
  addWant(item) {
    const clean = itemForState(item);
    const nid = normalizeId(clean.title, clean.year);
    state.want[nid] = { ...clean, id: nid, addedAt: Date.now() };
    this._persist();
    this._added();
    this._tagged(nid, 'want');
    return nid;
  },

  removeWant(id) {
    const item = state.want[id];
    if (!item) return null;
    delete state.want[id];
    this._markRemoved(id);
    this._persist();
    return item;
  },

  // Toggle the "currently watching" flag on a watchlist item. No-op if the
  // item isn't in want. Returns the new flag value (true/false), or null.
  toggleWatching(id) {
    if (!state.want[id]) return null;
    state.want[id].watching = !state.want[id].watching;
    this._persist();
    return !!state.want[id].watching;
  },

  // ─── NOPE ───────────────────────────────────────────────────────────────
  addNope(item) {
    const clean = itemForState(item);
    const nid = normalizeId(clean.title, clean.year);
    state.nope[nid] = { ...clean, id: nid, addedAt: Date.now() };
    // "Nope" and "want to watch" can't both be true: take it off the watchlist.
    // (A Seen record is kept — you can have watched something and still nope it.)
    delete state.want[nid];
    this._persist();
    this._added();
    this._tagged(nid, 'nope');
    return nid;
  },

  removeNope(id) {
    const item = state.nope[id];
    if (!item) return null;
    delete state.nope[id];
    this._markRemoved(id);
    this._persist();
    return item;
  },

  // "I've seen it and I don't want to watch it again": takes a show off the
  // shared row for both people without touching the Seen record or rating.
  setNoRewatch(id, on = true) {
    if (!state.seen[id]) return false;
    state.seen[id].noRewatch = !!on;
    state.seen[id].updatedAt = Date.now();
    this._persist();
    this._added();
    return true;
  },

  // ─── RATING ─────────────────────────────────────────────────────────────
  setRating(id, rating) {
    if (!state.seen[id]) return null;
    state.seen[id].rating = (state.seen[id].rating === rating) ? null : rating;
    state.seen[id].updatedAt = Date.now(); // so this edit wins when devices sync
    this._persist();
    if (state.seen[id].rating) this._added();
    return state.seen[id].rating;
  },

  // ─── IMPORT (smart merge: newest-wins across all lists) ─────────────────
  // For each show ID seen anywhere (local or remote, in any of seen/want/nope),
  // pick the version with the newest addedAt timestamp and place it in the
  // list that version came from. This guarantees:
  //   - a show only appears in ONE list after merge (no cross-list duplicates)
  //   - the most recent rating / addedAt wins (not just "remote always wins")
  //   - nope items (which lack addedAt) are treated as oldest, so seen/want
  //     usually win over a stale nope
  importData(imported) {
    if (!imported) return;
    const lists = ['seen', 'want', 'nope'];
    const allIds = new Set();
    for (const list of lists) {
      for (const id in (state[list] || {})) allIds.add(id);
      for (const id in (imported[list] || {})) allIds.add(id);
    }

    // Removal markers: newest wins per id, on both sides. An item copy that
    // was saved BEFORE its removal marker is stale and gets dropped — that's
    // what stops un-tagged shows from reappearing after a sync. A copy saved
    // AFTER the marker (the user re-added it) survives.
    const removed = {};
    const cutoff = Date.now() - REMOVED_TTL;
    for (const src of [state.removed, imported.removed]) {
      for (const [id, ts] of Object.entries(src || {})) {
        if (typeof ts === 'number' && ts > cutoff && ts > (removed[id] || 0)) removed[id] = ts;
      }
    }

    const merged = { seen: {}, want: {}, nope: {} };
    for (const id of allIds) {
      const candidates = [];
      for (const list of lists) {
        if (state[list] && state[list][id]) candidates.push({ list, item: state[list][id] });
        if (imported[list] && imported[list][id]) candidates.push({ list, item: imported[list][id] });
      }
      const stamp = (x) => Math.max(x.item.addedAt || 0, x.item.updatedAt || 0);
      candidates.sort((a, b) => stamp(b) - stamp(a));
      const winner = candidates[0];
      if (removed[id] && stamp(winner) < removed[id]) continue;
      merged[winner.list][id] = { ...winner.item, id };
    }
    state.removed = removed;

    state.seen = _deduplicateCollection(merged.seen);
    state.want = _deduplicateCollection(merged.want);
    state.nope = _deduplicateCollection(merged.nope);
    for (const id in state.seen) {
      if (state.seen[id].rating === undefined) state.seen[id].rating = null;
    }

    // Settings merge: newest updatedAt wins. Keep local if remote is older or
    // missing entirely (so an old client without settings doesn't wipe local).
    // Defensively strip apiKeys / apiKey from any imported settings — those
    // never belong in cloud-sync (they live in their own localStorage slot).
    const localStamp = (state.settings && state.settings.updatedAt) || 0;
    const remoteStamp = (imported.settings && imported.settings.updatedAt) || 0;
    if (imported.settings && remoteStamp > localStamp) {
      const { apiKeys: _drop1, apiKey: _drop2, ...safe } = imported.settings;
      state.settings = { ...DEFAULT_SETTINGS, ...safe };
    } else if (!state.settings) {
      state.settings = { ...DEFAULT_SETTINGS };
    }

    this._persist();
  },

  // ─── SETTINGS ───────────────────────────────────────────────────────────
  updateSettings(partial) {
    state.settings = { ...DEFAULT_SETTINGS, ...state.settings, ...partial, updatedAt: Date.now() };
    this._persist();
    return state.settings;
  },

  // ─── READ HELPERS ───────────────────────────────────────────────────────
  isKnown(id) {
    return !!state.seen[id] || !!state.want[id] || !!state.nope[id];
  },

  getAllExcludedTitles() {
    const titles = new Set();
    for (const item of Object.values(state.nope)) titles.add(item.title);
    for (const item of Object.values(state.seen)) titles.add(item.title);
    for (const item of Object.values(state.want)) titles.add(item.title);
    return titles;
  },

  filterOutKnown(items) {
    const existingTitles = new Set();
    for (const item of Object.values(state.seen)) existingTitles.add(item.title.toLowerCase());
    for (const item of Object.values(state.want)) existingTitles.add(item.title.toLowerCase());
    for (const item of Object.values(state.nope)) existingTitles.add(item.title.toLowerCase());
    return items.filter(item =>
      !state.nope[item.id] && !state.seen[item.id] && !state.want[item.id] &&
      !existingTitles.has(item.title.toLowerCase())
    );
  }
};
