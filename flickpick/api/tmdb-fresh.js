// "What's out right now" — this week's trending movies + shows, movies
// currently in theaters, and shows currently airing. The client blends these
// into the recommendation rows (ranked by the user's taste) when "Prefer
// newer shows" is on, so the rows aren't limited to TMDB's "similar to X"
// lists, which lean toward older, established titles.
//
// Cached at the edge for a few hours. Response:
//   { items: [ <trimmed TMDB result> & { media_type, _theaters? } ], builtAt }

let memo = null;
const MEMO_TTL = 3 * 60 * 60 * 1000;

const SOURCES = [
  { path: 'trending/all/week?page=1' },
  { path: 'trending/all/week?page=2' },
  { path: 'trending/all/day?page=1' },
  { path: 'movie/now_playing?region=US&page=1', type: 'movie', theaters: true },
  { path: 'movie/now_playing?region=US&page=2', type: 'movie', theaters: true },
  { path: 'tv/on_the_air?page=1', type: 'tv' },
  { path: 'tv/on_the_air?page=2', type: 'tv' },
];

const KEEP = ['id', 'title', 'name', 'release_date', 'first_air_date', 'overview', 'poster_path',
  'genre_ids', 'vote_average', 'vote_count', 'original_language', 'popularity'];

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.TMDB_API_KEY;
  if (!key) return res.status(500).json({ error: 'Server missing TMDB_API_KEY' });

  const cacheHeader = 'public, s-maxage=10800, stale-while-revalidate=86400';
  if (memo && Date.now() - memo.at < MEMO_TTL) {
    res.setHeader('Cache-Control', cacheHeader);
    return res.status(200).json(memo.payload);
  }

  try {
    const pages = await Promise.all(SOURCES.map(async (src) => {
      try {
        const sep = src.path.includes('?') ? '&' : '?';
        const r = await fetch(`https://api.themoviedb.org/3/${src.path}${sep}api_key=${key}&language=en-US&include_adult=false`);
        if (!r.ok) return [];
        const data = await r.json();
        return (data.results || []).map(row => ({ row, src }));
      } catch { return []; }
    }));

    const byKey = new Map();
    for (const { row, src } of pages.flat()) {
      const mediaType = src.type || row.media_type;
      if (mediaType !== 'movie' && mediaType !== 'tv') continue; // people, etc.
      if (!row.id || !(row.title || row.name) || !row.overview) continue;
      const k = `${mediaType}:${row.id}`;
      let item = byKey.get(k);
      if (!item) {
        item = { media_type: mediaType };
        for (const f of KEEP) if (row[f] !== undefined && row[f] !== null) item[f] = row[f];
        byKey.set(k, item);
      }
      if (src.theaters) item._theaters = true;
    }
    const items = [...byKey.values()];

    // All-time favourites, for the starter set a brand-new user sees: the
    // most-voted movies and shows ever (a decent stand-in for "everyone
    // knows these").
    const classicPages = await Promise.all([['movie', 'discover/movie?sort_by=vote_count.desc&page=1'], ['tv', 'discover/tv?sort_by=vote_count.desc&page=1']]
      .map(async ([type, path]) => {
        try {
          const r = await fetch(`https://api.themoviedb.org/3/${path}&api_key=${key}&language=en-US&include_adult=false`);
          if (!r.ok) return [];
          const data = await r.json();
          return (data.results || []).filter(row => row.id && (row.title || row.name) && row.overview).map(row => {
            const item = { media_type: type };
            for (const f of KEEP) if (row[f] !== undefined && row[f] !== null) item[f] = row[f];
            return item;
          });
        } catch { return []; }
      }));
    const classics = [];
    for (let i = 0; i < 20; i++) {
      for (const list of classicPages) if (list[i]) classics.push(list[i]);
    }

    if (items.length === 0) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(502).json({ error: 'TMDB returned nothing' });
    }
    // Recent hits: the most-voted movies and shows of the last two years.
    // "New" in the sense people mean it (things everyone's been talking
    // about), unlike the raw trending lists, which are full of daily soaps
    // and talk shows from around the world.
    const since = new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const recentPages = await Promise.all([
      ['movie', `discover/movie?sort_by=vote_count.desc&primary_release_date.gte=${since}&page=1`],
      ['tv', `discover/tv?sort_by=vote_count.desc&first_air_date.gte=${since}&without_genres=10767,10763,10766,10764&page=1`],
    ].map(async ([type, path]) => {
      try {
        const r = await fetch(`https://api.themoviedb.org/3/${path}&api_key=${key}&language=en-US&include_adult=false`);
        if (!r.ok) return [];
        const data = await r.json();
        return (data.results || []).filter(row => row.id && (row.title || row.name) && row.overview).map(row => {
          const item = { media_type: type };
          for (const f of KEEP) if (row[f] !== undefined && row[f] !== null) item[f] = row[f];
          return item;
        });
      } catch { return []; }
    }));
    const recentHits = [];
    for (let i = 0; i < 20; i++) {
      for (const list of recentPages) if (list[i]) recentHits.push(list[i]);
    }

    const payload = { items, classics, recentHits, builtAt: new Date().toISOString() };
    memo = { at: Date.now(), payload };
    res.setHeader('Cache-Control', cacheHeader);
    return res.status(200).json(payload);
  } catch (err) {
    console.error('TMDB fresh error:', err.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
