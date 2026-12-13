// ─── TYPO-TOLERANT TITLE MATCHING ───────────────────────────────────────────
// TMDB's search is literal: "severence" or "stranger thigns" returns nothing.
// These helpers work out what the user most likely meant by comparing the
// query to titles we already know about (their own lists + a dictionary of
// well-known titles from /api/tmdb-titles). Pure functions — no DOM, no
// network — so they can be unit-tested in Node.

// Lowercase, strip punctuation and accents, collapse whitespace, drop a
// leading article. Mirrors _normalizeQueryString in app.js.
function fuzzyNormalize(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an)\s+/, '');
}

// Edit distance where a swap of two neighbouring letters ("thigns" →
// "things") counts as ONE mistake, like an insert, delete or substitute.
// Bails out early (returns max + 1) once the distance must exceed `max`.
function editDistance(a, b, max) {
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  if (la === 0) return lb;
  if (lb === 0) return la;

  let prev2 = null;
  let prev = new Array(lb + 1);
  let cur = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cb = b.charCodeAt(j - 1);
      const cost = ca === cb ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1
          && ca === b.charCodeAt(j - 2)
          && a.charCodeAt(i - 2) === cb) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    const spare = prev2 || new Array(lb + 1);
    prev2 = prev;
    prev = cur;
    cur = spare;
  }
  return prev[lb];
}

// How many mistakes we forgive, by query length. Short queries get almost no
// slack — "lost" must not turn into "list".
function allowedTypos(len) {
  if (len < 4) return 0;
  if (len < 6) return 1;
  if (len < 12) return 2;
  return 3;
}

// Compare a normalized query to a normalized title. Returns the number of
// mistakes (0 = same), or -1 if they're too different to be a typo. Also
// accepts the query as a misspelled START of a longer title when the match
// ends on a word boundary ("avngers" ~ "avengers endgame").
function typoDistance(qNorm, tNorm) {
  const max = allowedTypos(qNorm.length);
  if (max === 0) return qNorm === tNorm ? 0 : -1;
  // Typos almost never hit the first letter; requiring it to match rules out
  // most false positives cheaply.
  if (qNorm[0] !== tNorm[0]) return -1;

  const full = editDistance(qNorm, tNorm, max);
  if (full <= max) return full;

  // Prefix case: compare against the leading words of the title that add up
  // to roughly the query's length.
  if (tNorm.length > qNorm.length + max) {
    const words = tNorm.split(' ');
    let head = '';
    for (const w of words) {
      head = head ? `${head} ${w}` : w;
      if (head.length >= qNorm.length - max) {
        if (head.length > qNorm.length + max) break;
        const d = editDistance(qNorm, head, max);
        // Slight penalty so a full-title match always beats a prefix match.
        if (d <= max) return d + 0.5;
      }
    }
  }
  return -1;
}

// Given the raw query and a list of candidate entries ({ title, weight? }),
// return the likeliest intended titles, best first. `weight` breaks ties —
// lower is better (0 = in the user's own lists, then dictionary rank).
// Returns [] when nothing is close enough, which is the signal that the
// query is a description ("spy shows") rather than a misspelled title.
function suggestTitles(query, entries, limit) {
  const qNorm = fuzzyNormalize(query);
  if (qNorm.length < 4) return [];
  const best = new Map(); // normalized title -> { title, dist, weight }
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e || !e.title) continue;
    const tNorm = e.norm || fuzzyNormalize(e.title);
    if (!tNorm) continue;
    const dist = typoDistance(qNorm, tNorm);
    if (dist < 0) continue;
    const weight = typeof e.weight === 'number' ? e.weight : i + 1;
    const prevBest = best.get(tNorm);
    if (!prevBest || dist < prevBest.dist || (dist === prevBest.dist && weight < prevBest.weight)) {
      best.set(tNorm, { title: e.title, dist, weight });
    }
  }
  const ranked = [...best.values()].sort((a, b) => a.dist - b.dist || a.weight - b.weight);
  if (ranked.length === 0) return [];
  // Keep only suggestions about as good as the best one, so one clear winner
  // doesn't drag weaker guesses along with it.
  const cutoff = ranked[0].dist + 0.5;
  return ranked.filter(r => r.dist <= cutoff).slice(0, limit || 3).map(r => r.title);
}

// True when the query reads like a description rather than a title — used to
// skip the "did you mean" step and go straight to thematic search.
function looksLikeDescription(query) {
  const q = ` ${fuzzyNormalize(query)} `;
  if (q.trim().split(' ').length > 5) return true;
  return /\s(shows?|movies?|films?|series|like|about|with|best|funny|scary|similar)\s/.test(q);
}
