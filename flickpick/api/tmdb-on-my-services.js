// "What's on the services I pay for?" — popular and recent titles on the
// streaming providers a user has picked in Settings. The client blends these
// into the Picked For You row, ranked by the user's taste, so choosing
// Paramount+ actually surfaces Paramount+ shows instead of only filtering.
//
//   GET /api/tmdb-on-my-services?providers=Netflix|Paramount Plus
//   → { items: [ <trimmed TMDB result> & { media_type, _providers: [name] } ] }
//
// Provider names are TMDB's own (same strings as CURATED_PROVIDERS in app.js);
// ids are looked up from TMDB rather than hard-coded, since they change.

const KEEP = ['id', 'title', 'name', 'release_date', 'first_air_date', 'overview', 'poster_path',
  'genre_ids', 'vote_average', 'vote_count', 'original_language', 'popularity'];
const MAX_PROVIDERS = 8;

// A picked service matches a FAMILY of TMDB provider names, because TMDB
// renames them ("Paramount Plus Premium", "Apple TV", "Peacock Premium"…).
// (Keep in sync with PROVIDER_FAMILIES in app.js.)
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
const MAX_IDS_PER_SERVICE = 6;

function idsFor(name, map) {
  const re = PROVIDER_FAMILIES[name];
  const ids = [];
  for (const [tmdbName, id] of map) {
    if (tmdbName === name.toLowerCase() || (re && re.test(tmdbName))) ids.push(id);
  }
  return ids.slice(0, MAX_IDS_PER_SERVICE);
}

let providerIds = null; // { at, tv: Map(nameLower → id), movie: Map }
const IDS_TTL = 24 * 60 * 60 * 1000;

async function tmdb(path, key) {
  const sep = path.includes('?') ? '&' : '?';
  const r = await fetch(`https://api.themoviedb.org/3/${path}${sep}api_key=${key}&language=en-US`);
  if (!r.ok) return null;
  return r.json();
}

async function loadProviderIds(key) {
  if (providerIds && Date.now() - providerIds.at < IDS_TTL) return providerIds;
  const [tv, movie] = await Promise.all([
    tmdb('watch/providers/tv?watch_region=US', key),
    tmdb('watch/providers/movie?watch_region=US', key),
  ]);
  const toMap = (data) => {
    const m = new Map();
    for (const p of (data && data.results) || []) {
      if (p.provider_name && p.provider_id) m.set(p.provider_name.toLowerCase(), p.provider_id);
    }
    return m;
  };
  const next = { at: Date.now(), tv: toMap(tv), movie: toMap(movie) };
  if (next.tv.size || next.movie.size) providerIds = next;
  return next;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.TMDB_API_KEY;
  if (!key) return res.status(500).json({ error: 'Server missing TMDB_API_KEY' });

  const names = String(req.query.providers || '')
    .split('|').map(s => s.trim()).filter(Boolean).slice(0, MAX_PROVIDERS);
  if (names.length === 0) return res.status(400).json({ error: 'Missing providers' });

  try {
    const ids = await loadProviderIds(key);
    const since = new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 10);
    const common = `watch_region=US&with_watch_monetization_types=flatrate&sort_by=popularity.desc&include_adult=false&page=${page}`;

    const jobs = [];
    for (const name of names) {
      // Several ids joined with | means "on any of these".
      const tvId = idsFor(name, ids.tv).join('|');
      const movieId = idsFor(name, ids.movie).join('|');
      // Recent first (last two years), then the service's all-time popular shows.
      if (tvId) {
        jobs.push({ name, type: 'tv', path: `discover/tv?with_watch_providers=${tvId}&${common}&first_air_date.gte=${since}` });
        jobs.push({ name, type: 'tv', path: `discover/tv?with_watch_providers=${tvId}&${common}` });
      }
      if (movieId) {
        jobs.push({ name, type: 'movie', path: `discover/movie?with_watch_providers=${movieId}&${common}&primary_release_date.gte=${since}` });
      }
    }

    const pages = await Promise.all(jobs.map(async (job) => {
      try {
        const data = await tmdb(job.path, key);
        return ((data && data.results) || []).map(row => ({ row, job }));
      } catch { return []; }
    }));

    const byKey = new Map();
    for (const { row, job } of pages.flat()) {
      if (!row.id || !(row.title || row.name) || !row.overview) continue;
      const k = `${job.type}:${row.id}`;
      let item = byKey.get(k);
      if (!item) {
        item = { media_type: job.type, _providers: [] };
        for (const f of KEEP) if (row[f] !== undefined && row[f] !== null) item[f] = row[f];
        byKey.set(k, item);
      }
      if (!item._providers.includes(job.name)) item._providers.push(job.name);
    }

    const unknown = names.filter(n => idsFor(n, ids.tv).length === 0 && idsFor(n, ids.movie).length === 0);
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    return res.status(200).json({ items: [...byKey.values()], unknownProviders: unknown, builtAt: new Date().toISOString() });
  } catch (err) {
    console.error('TMDB on-my-services error:', err.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
