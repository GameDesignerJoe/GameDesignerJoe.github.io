// AI proxy. All logic lives in lib/recommend-core.js (shared with
// dev-server.js).
//
// SECURITY: this endpoint receives a user's API key or the family passcode
// in the request body. We MUST NOT log/persist the body or any field that
// might contain them. Never reference `req.body` anywhere but the single
// hand-off below, and never console.log it. Vercel's function logs have
// retention; an accidental body dump leaks every user's key.
import { runRecommend } from '../lib/recommend-core.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const { status, json } = await runRecommend(req.body);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(json);
}
