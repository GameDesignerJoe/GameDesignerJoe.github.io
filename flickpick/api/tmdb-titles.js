// Dictionary of well-known movie + TV titles, used client-side for
// "did you mean" spelling correction (see fuzzy.js). TMDB's own search has
// no typo tolerance, so the client compares a misspelled query against this
// list to work out the intended title, then searches TMDB for that.
//
// Built from the most-voted movies and shows of all time plus what's
// trending/popular right now. Cached hard at the edge (the list barely
// changes day to day) so TMDB is only hit about once a day.
//
// Response: { titles: [[title, year, 'm' | 't'], ...], builtAt }

const DISCOVER_PAGES = 20; // 20 results per page → ~400 movies + ~400 shows
const FRESH_PAGES = 3;

let memo = null; // { at, payload } — reused while this function instance is warm
const MEMO_TTL = 12 * 60 * 60 * 1000;

async function fetchPage(path, key) {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`https://api.themoviedb.org/3/${path}${sep}api_key=${key}&language=en-US&include_adult=false`);
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.results) ? data.results : [];
}

// Run fetches in small batches so we stay well under TMDB's rate limit.
async function fetchAll(paths, key, batchSize = 12) {
  const out = [];
  for (let i = 0; i < paths.length; i += batchSize) {
    const batch = paths.slice(i, i + batchSize);
    const results = await Promise.all(batch.map(p => fetchPage(p.path, key).then(
      rows => rows.map(r => ({ ...r, _type: p.type })),
      () => []
    )));
    for (const rows of results) out.push(...rows);
  }
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const key = process.env.TMDB_API_KEY;
  if (!key) return res.status(500).json({ error: 'Server missing TMDB_API_KEY' });

  if (memo && Date.now() - memo.at < MEMO_TTL) {
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json(memo.payload);
  }

  try {
    const paths = [];
    // Fresh first, so brand-new shows rank ahead of older ones on ties.
    for (let p = 1; p <= FRESH_PAGES; p++) {
      paths.push({ path: `trending/all/week?page=${p}`, type: null });
      paths.push({ path: `tv/popular?page=${p}`, type: 't' });
      paths.push({ path: `movie/popular?page=${p}`, type: 'm' });
    }
    for (let p = 1; p <= DISCOVER_PAGES; p++) {
      paths.push({ path: `discover/tv?sort_by=vote_count.desc&page=${p}`, type: 't' });
      paths.push({ path: `discover/movie?sort_by=vote_count.desc&page=${p}`, type: 'm' });
    }

    const rows = await fetchAll(paths, key);
    const seen = new Set();
    const titles = [];
    for (const r of rows) {
      const type = r._type || (r.media_type === 'movie' ? 'm' : r.media_type === 'tv' ? 't' : null);
      if (!type) continue; // people, etc.
      const title = type === 'm' ? r.title : r.name;
      if (!title) continue;
      const year = ((type === 'm' ? r.release_date : r.first_air_date) || '').slice(0, 4);
      const dedupe = `${title.toLowerCase()}::${year}::${type}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      titles.push([title, year, type]);
    }

    if (titles.length === 0) {
      // TMDB hiccup — don't let the edge cache an empty dictionary for a day.
      res.setHeader('Cache-Control', 'no-store');
      return res.status(502).json({ error: 'TMDB returned no titles' });
    }

    const payload = { titles, builtAt: new Date().toISOString() };
    memo = { at: Date.now(), payload };
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json(payload);
  } catch (err) {
    console.error('TMDB titles error:', err.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
