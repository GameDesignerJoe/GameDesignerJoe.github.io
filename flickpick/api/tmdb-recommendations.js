export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { id, type } = req.query;
  if (!id || !type || !['tv', 'movie'].includes(type)) {
    return res.status(400).json({ error: 'Missing or invalid id/type parameter' });
  }

  const kind = req.query.kind === 'similar' ? 'similar' : 'recommendations';
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 5);

  try {
    const tmdbUrl = `https://api.themoviedb.org/3/${type}/${id}/${kind}?api_key=${process.env.TMDB_API_KEY}&language=en-US&page=${page}`;
    const tmdbRes = await fetch(tmdbUrl);
    const data = await tmdbRes.json();
    return res.status(200).json(data);
  } catch (err) {
    console.error('TMDB recommendations error:', err.message);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
