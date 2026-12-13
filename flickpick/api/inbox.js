// Recommendations between linked people ("Send to Rebecca").
//
// Each person has an inbox stored under their sync code. A sender drops a
// show into the recipient's inbox; the recipient's app reads it on open and
// shows it in a "Recommended To You" row. When they tag it Seen / Want /
// Nope, that answer is stored on the item so the sender can see it.
//
//   GET  /api/inbox?code=<me>                → { items } everything sent to me
//   GET  /api/inbox?code=<them>&from=<me>    → { items } what I sent them (with their answers)
//   POST /api/inbox { action:'send',    to, from, item, note }
//   POST /api/inbox { action:'respond', code, from, id, status }
//
// Same trust model as cloud sync: knowing a sync code is the only key. The
// app only DISPLAYS recommendations from someone the recipient has linked.
import { put, list } from '@vercel/blob';

const MAX_ITEMS = 60;
const KEEP_ANSWERED_MS = 45 * 24 * 60 * 60 * 1000;
const ITEM_FIELDS = ['title', 'year', 'type', 'genres', 'description', 'emoji', 'language',
  'tmdbId', 'mediaType', 'posterPath', 'tmdbRating', 'tmdbVoteCount'];

const validCode = (c) => typeof c === 'string' && /^[a-z0-9_\-]{2,40}$/i.test(c.trim());
const norm = (c) => c.trim().toLowerCase();
const blobKey = (code) => `flickpick-inbox/${norm(code)}.json`;
const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : v);

async function readInbox(code) {
  const { blobs } = await list({ prefix: blobKey(code) });
  if (!blobs.length) return [];
  const r = await fetch(`${blobs[0].url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) return [];
  const data = await r.json().catch(() => null);
  return Array.isArray(data && data.items) ? data.items : [];
}

async function writeInbox(code, items) {
  const cutoff = Date.now() - KEEP_ANSWERED_MS;
  // Answered items are kept a while so the sender can see the answer, then dropped.
  const kept = items.filter(i => !(i.status && (i.answeredAt || 0) < cutoff)).slice(-MAX_ITEMS);
  await put(blobKey(code), JSON.stringify({ items: kept }), {
    access: 'public', contentType: 'application/json',
    addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 0,
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(500).json({ error: 'Server missing BLOB_READ_WRITE_TOKEN env var' });
  }

  try {
    if (req.method === 'GET') {
      const { code, from } = req.query;
      if (!validCode(code)) return res.status(400).json({ error: 'Invalid code' });
      let items = await readInbox(code);
      if (from) {
        if (!validCode(from)) return res.status(400).json({ error: 'Invalid code' });
        items = items.filter(i => i.from === norm(from));
      }
      return res.status(200).json({ items });
    }

    if (req.method === 'POST') {
      const b = req.body || {};

      if (b.action === 'send') {
        if (!validCode(b.to) || !validCode(b.from)) return res.status(400).json({ error: 'Invalid code' });
        if (norm(b.to) === norm(b.from)) return res.status(400).json({ error: 'That\'s your own code' });
        const src = b.item || {};
        if (!src.title || typeof src.title !== 'string' || typeof b.id !== 'string' || !b.id) {
          return res.status(400).json({ error: 'Missing show' });
        }
        const item = {};
        for (const f of ITEM_FIELDS) {
          if (src[f] !== undefined && src[f] !== null) item[f] = clip(src[f], f === 'description' ? 600 : 160);
        }
        const items = await readInbox(b.to);
        const id = clip(b.id, 160);
        const from = norm(b.from);
        // Sending the same show again replaces the earlier one (and reopens it).
        const rest = items.filter(i => !(i.id === id && i.from === from));
        rest.push({ id, from, item, note: clip(b.note || '', 200), at: Date.now() });
        await writeInbox(b.to, rest);
        return res.status(200).json({ ok: true });
      }

      if (b.action === 'respond') {
        if (!validCode(b.code)) return res.status(400).json({ error: 'Invalid code' });
        if (!['want', 'seen', 'nope'].includes(b.status)) return res.status(400).json({ error: 'Invalid status' });
        const items = await readInbox(b.code);
        let changed = false;
        for (const i of items) {
          if (i.id === b.id && (!b.from || i.from === norm(String(b.from)))) {
            i.status = b.status; i.answeredAt = Date.now(); changed = true;
          }
        }
        if (changed) await writeInbox(b.code, items);
        return res.status(200).json({ ok: true, changed });
      }

      return res.status(400).json({ error: 'Unknown action' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Inbox error:', err.message);
    return res.status(500).json({ error: `Inbox failed: ${err.message || 'unknown'}` });
  }
}
