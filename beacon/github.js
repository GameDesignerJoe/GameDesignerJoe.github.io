/* Commit straight from the game to GitHub (7 Dec, Joe): the trailer's timeline today, the map editor and the sound tool later.

   Joe pastes a fine-grained GitHub token into Debug > GitHub on his laptop's browser. It stays in that browser's storage
   (localStorage, under this site) and is only ever sent to api.github.com, in the Authorization header. It is never put in a
   URL, a file, the console or a commit. Forget removes it. Make the token for this one repo only, with "Contents: read and
   write" and an expiry; if it is ever exposed, revoke it on GitHub and make a new one.

   commitFiles([{ path, text | bytes }], message) puts any number of files into one commit on main, the way git would:
   blobs, a tree on top of main's, a commit, and main moved to it. If main moved on in the meantime (Joe pushed from another
   machine, or Claude did), it tries again on top of the new main, so nothing anyone else pushed is ever overwritten. */

export const GH = { owner: 'GameDesignerJoe', repo: 'GameDesignerJoe.github.io', branch: 'main', key: 'beacon.github.token' };
const API = 'https://api.github.com';
export const ghToken = () => { try { return localStorage.getItem(GH.key) || ''; } catch (e) { return ''; } };
export const ghReady = () => !!ghToken();
export function ghForget() { try { localStorage.removeItem(GH.key); localStorage.removeItem(GH.key + '.who'); } catch (e) {} }
export const ghWho = () => { try { return localStorage.getItem(GH.key + '.who') || ''; } catch (e) { return ''; } };

async function gh(path, opt = {}, token = ghToken()) {
  const r = await fetch(API + path, { ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } });
  const d = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(r.status === 401 ? 'GitHub turned the token down (wrong, revoked or expired)' : r.status === 403 || r.status === 404 ? "the token can't write to this repo (it needs Contents: read and write on " + GH.repo + ')' : (d.message || 'GitHub said ' + r.status)); e.status = r.status; throw e; }
  return d; }
const R = () => `/repos/${GH.owner}/${GH.repo}`;

/* check a token before keeping it: who it belongs to, and that it can write to the repo */
export async function ghConnect(token) {
  token = (token || '').trim(); if (!token) throw new Error('No token pasted.');
  const me = await gh('/user', {}, token).catch(() => null);
  const repo = await gh(R(), {}, token);
  if (!repo.permissions || !repo.permissions.push) throw new Error("the token can read the repo but can't write to it (it needs Contents: read and write)");
  localStorage.setItem(GH.key, token); localStorage.setItem(GH.key + '.who', me && me.login ? me.login : GH.owner);
  return ghWho(); }

const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };

/* files: [{ path: 'beacon/trailer.json', text: '...' } or { path, bytes: Uint8Array }]. Returns the new commit's short id */
export async function commitFiles(files, message) {
  if (!ghReady()) throw new Error('Not connected to GitHub (Debug > GitHub).');
  const blobs = [];
  for (const f of files) { const bytes = f.bytes || new TextEncoder().encode(f.text); const b = await gh(R() + '/git/blobs', { method: 'POST', body: JSON.stringify({ content: b64(bytes), encoding: 'base64' }) }); blobs.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha }); }
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await gh(R() + '/git/ref/heads/' + GH.branch), head = ref.object.sha, base = await gh(R() + '/git/commits/' + head);
    const tree = await gh(R() + '/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree: blobs }) });
    if (tree.sha === base.tree.sha) return { sha: head.slice(0, 7), same: true };   // nothing changed
    const c = await gh(R() + '/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: tree.sha, parents: [head] }) });
    try { await gh(R() + '/git/refs/heads/' + GH.branch, { method: 'PATCH', body: JSON.stringify({ sha: c.sha, force: false }) }); return { sha: c.sha.slice(0, 7) }; }
    catch (e) { if (e.status !== 422 || attempt === 2) throw e; }   // main moved on while we were busy: build again on top of it
  }
}

/* Debug > GitHub: paste the token, see who it is, forget it. Built in the game's look (LOOK.md) */
export function ghPanel(onChange = () => {}) {
  let el = document.getElementById('ghpanel');
  if (!el) { const st = document.createElement('style'); st.textContent = `
    #ghpanel{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;width:min(520px,92vw);background:rgba(10,12,16,.96);border:1px solid rgba(244,226,170,.4);color:#e8e2d0;font-size:12px;line-height:1.5;padding:16px 18px;display:none}
    #ghpanel b{display:block;color:#f4e2aa;font-weight:normal;letter-spacing:.2em;text-transform:uppercase;font-size:11px;margin-bottom:8px}
    #ghpanel p{margin:0 0 10px;opacity:.85} #ghpanel input{width:100%;box-sizing:border-box;background:#0a0c10;color:#e8e2d0;border:1px solid rgba(241,234,216,.35);font:inherit;padding:6px 8px;border-radius:0;outline:none;margin-bottom:10px} #ghpanel input:focus{border-color:#ffb454}
    #ghpanel u{text-decoration:none;border:1px solid rgba(241,234,216,.4);padding:4px 9px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;margin-right:8px;display:inline-block} #ghpanel u:hover{border-color:#f4e2aa}
    #ghpanel .ghmsg{min-height:1.5em;margin-top:10px;color:#ffb454}`;
    document.head.appendChild(st); el = document.createElement('div'); el.id = 'ghpanel'; document.body.appendChild(el);
    el.addEventListener('keydown', e => e.stopPropagation()); }
  const draw = msg => { const on = ghReady();
    el.innerHTML = `<b>GitHub</b>` + (on ? `<p>Connected as <span style="color:#f4e2aa">${ghWho()}</span>. Save in the trailer's timeline commits straight to ${GH.repo} on ${GH.branch}.</p><u data-g="forget">forget the token</u><u data-g="close">close</u>`
      : `<p>Paste a fine-grained token for ${GH.repo} with Contents: read and write. It stays in this browser only and is sent only to GitHub.</p><input type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_..."><u data-g="connect">connect</u><u data-g="close">close</u>`) + `<div class="ghmsg">${msg || ''}</div>`;
    const inp = el.querySelector('input'); if (inp) { inp.focus(); inp.addEventListener('keydown', e => { if (e.key === 'Enter') go('connect'); }); } };
  const go = async a => {
    if (a === 'close') { el.style.display = 'none'; return; }
    if (a === 'forget') { ghForget(); draw('Token forgotten.'); onChange(); return; }
    if (a === 'connect') { const inp = el.querySelector('input'), t = inp.value; inp.value = ''; draw('Checking...');
      try { const who = await ghConnect(t); draw('Connected as ' + who + '.'); onChange(); } catch (e) { draw('Not connected: ' + e.message); } } };
  el.onclick = e => { const g = e.target.closest('[data-g]'); if (g) go(g.dataset.g); };
  draw(); el.style.display = 'block'; }
