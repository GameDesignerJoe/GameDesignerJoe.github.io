/* The trailer's timeline (trailer mode, T). Shows the whole trailer as tracks under a ruler, and lets Joe change it while
   it plays: scrub, play and hold, fly a free camera to see what is going on, move camera keys (drag them along the
   timeline, or put one where the free camera is), change how long each shot runs, and place, time and swap MUSE-8's
   sounds and lines. Changes are kept in this browser at once (the slate says "edited"). Commit writes trailer.json
   straight to the repo on GitHub, with the token from Debug > GitHub (github.js); the site has it a minute or two later.
   Without a token it is Save when the game runs from the sound tool (python tools\make_sounds.py, then
   http://localhost:8790/), or Download anywhere else.

   Look: the game's (LOOK.md): near-black panel, cream text, gold for headings, amber for what is on, small square-cornered
   letter-spaced buttons, no rounded cards, nothing to resize, no scrollbars. */

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r2 = v => Math.round(v * 100) / 100;
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
// what a beat can make him do or say. Each has a word for the dropdown and its track label
const ACTIONS = [['', '(nothing: screen text only)'], ['whistle', 'whistle (beeps)'], ['beeps', 'hurried beeps'], ['yippee', 'yippee'], ['yelp', 'yelp + light show'], ['whatevs', 'whatevs'], ['whimper', 'whimper'],
  ['say', 'say a line'], ['owl', 'owl (the set)'], ['ping', 'ping toward a spot'], ['hop', 'hop'], ['spin', 'spin and hop'], ['lookLeft', 'look left'], ['lookRight', 'look right'], ['lookUp', 'look up'], ['lookAhead', 'look ahead'],
  ['dishUp', 'dish up'], ['tune', 'tune (static, move about)'], ['bam', 'bam (music in)']];

/* trailer.json as people read it, the same layout tools/make_sounds.py writes */
export function trailerText(T) {
  const one = v => JSON.stringify(v).replace(/,"/g, ', "').replace(/":/g, '": ').replace(/,(?=[\[{\d-])/g, ', '), out = ['{'];
  for (const k of Object.keys(T)) { if (k === 'shots') continue; const v = T[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && one(v).length > 100) { out.push(`  ${JSON.stringify(k)}: {`); const sub = Object.keys(v); sub.forEach((q, n) => out.push(`    ${JSON.stringify(q)}: ${one(v[q])}` + (n < sub.length - 1 ? ',' : ''))); out.push('  },'); }
    else out.push(`  ${JSON.stringify(k)}: ${one(v)},`); }
  out.push('  "shots": [');
  T.shots.forEach((sh, i) => { out.push('    {'); const ks = Object.keys(sh);
    ks.forEach((k, j) => { const v = sh[k], end = j < ks.length - 1 ? ',' : '';
      if (Array.isArray(v) && v.length && typeof v[0] === 'object' && !Array.isArray(v[0])) { out.push(`      ${JSON.stringify(k)}: [`); v.forEach((x, n) => out.push(`        ${one(x)}` + (n < v.length - 1 ? ',' : ''))); out.push('      ]' + end); }
      else out.push(`      ${JSON.stringify(k)}: ${one(v)}${end}`); });
    out.push('    }' + (i < T.shots.length - 1 ? ',' : '')); });
  out.push('  ]', '}'); return out.join('\n') + '\n'; }
const clean = T => JSON.parse(JSON.stringify(T, (k, v) => (k === 'bar' && typeof v === 'number') ? undefined : v));

export function createTrailerTool(o) {
  let el = null, sel = null, snap = 'beat', drag = null, note = '', lastT = -1;
  const T = () => { const c = o.cine(); return c && c.T; }, cine = () => o.cine();
  const local = location.port === '8790';
  function css() { const st = document.createElement('style'); st.textContent = `
    #trtool{position:fixed;left:0;right:0;bottom:0;z-index:40;background:rgba(10,12,16,.95);border-top:1px solid rgba(244,226,170,.35);color:#e8e2d0;font-size:12px;padding:8px 16px 10px;user-select:none;display:none}
    #trtool u{text-decoration:none;border:1px solid rgba(241,234,216,.4);padding:4px 8px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;white-space:nowrap;display:inline-block}
    #trtool u.on{border-color:#ffb454;color:#ffb454} #trtool u.off{opacity:.35;pointer-events:none} #trtool u:hover{border-color:#f4e2aa}
    #trtool .tthead{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px} #trtool .tthead b{color:#f4e2aa;font-weight:normal;letter-spacing:.2em;text-transform:uppercase;font-size:11px;margin-right:6px}
    #trtool .tttime{color:#f4e2aa;letter-spacing:.1em;min-width:16ch} #trtool .ttnote{opacity:.7;font-size:11px;margin-left:auto}
    #trtool .ttrow{display:flex;align-items:stretch;height:22px;margin-top:2px} #trtool .ttlab{width:92px;flex:none;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.65;align-self:center}
    #trtool .tttrack{position:relative;flex:1;background:rgba(255,255,255,.04);overflow:hidden} #trtool .ttruler{background:rgba(244,226,170,.08);cursor:ew-resize}
    #trtool .tick{position:absolute;top:0;bottom:0;border-left:1px solid rgba(244,226,170,.25);font-size:9px;padding-left:2px;opacity:.7;pointer-events:none}
    #trtool .bam{border-left:2px solid #ffb454;opacity:1;color:#ffb454}
    #trtool .head{position:absolute;top:0;bottom:0;width:0;border-left:2px solid #fff;pointer-events:none;z-index:3}
    #trtool .shot{position:absolute;top:2px;bottom:2px;background:rgba(244,226,170,.13);border-left:1px solid rgba(244,226,170,.5);font-size:10px;padding:3px 6px;white-space:nowrap;overflow:hidden;cursor:pointer;box-sizing:border-box}
    #trtool .shot.sel{background:rgba(255,180,84,.25)} #trtool .edge{position:absolute;top:0;bottom:0;width:7px;margin-left:-3px;cursor:col-resize;z-index:2}
    #trtool .mk{position:absolute;top:5px;width:10px;height:10px;margin-left:-5px;cursor:grab;z-index:2;box-sizing:border-box}
    #trtool .mk.cam{background:#f4e2aa;transform:rotate(45deg)} #trtool .mk.cam.cut{top:2px;height:16px;width:4px;margin-left:-2px;transform:none}
    #trtool .mk.mu{background:#7cc6ff;border-radius:50%} #trtool .mk.bt{background:#ffb454} #trtool .mk.bt.quiet{background:transparent;border:1px solid #ffb454}
    #trtool .mk.sel{outline:2px solid #fff;outline-offset:1px}
    #trtool .ln{position:absolute;top:2px;bottom:2px;background:rgba(124,198,255,.18);border-left:2px solid #7cc6ff;font-size:10px;padding:3px 6px;white-space:nowrap;overflow:hidden;cursor:grab;box-sizing:border-box;z-index:2} #trtool .ln.sel{outline:2px solid #fff}
    #trtool .lbl{position:absolute;top:4px;font-size:9px;opacity:.75;white-space:nowrap;pointer-events:none;margin-left:7px}
    #trtool .ttins{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px;min-height:26px}
    #trtool .ttins b{color:#f4e2aa;font-weight:normal;letter-spacing:.16em;text-transform:uppercase;font-size:10px}
    #trtool label{display:inline-flex;align-items:center;gap:5px;font-size:11px;opacity:.9}
    #trtool input,#trtool select{background:#0a0c10;color:#e8e2d0;border:1px solid rgba(241,234,216,.35);font:inherit;font-size:11px;padding:3px 5px;border-radius:0;outline:none}
    #trtool input[type=checkbox]{accent-color:#ffb454} #trtool input:focus,#trtool select:focus{border-color:#ffb454}
    #trtool .hint{opacity:.6;font-size:11px}
    body.trtool #subM{bottom:calc(var(--trtool-h, 190px) + 14px)} body.trtool #trtc{display:none}`;
    document.head.appendChild(st); }
  function build() { if (el) return; css(); el = document.createElement('div'); el.id = 'trtool'; document.body.appendChild(el);
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); }
  const isOpen = () => !!el && el.style.display === 'block';
  function toggle(v) { build(); const on = v ?? !isOpen(); el.style.display = on ? 'block' : 'none'; document.body.classList.toggle('trtool', on); render(); if (!on) o.resize && o.resize(); }
  /* the picture above the panel, as big as fits at 16 by 9, black either side */
  function fit() { if (!isOpen()) return; const ph = el.offsetHeight, ah = Math.max(120, innerHeight - ph), w = Math.min(innerWidth, ah * 16 / 9), h = w * 9 / 16, R = document.documentElement.style;
    R.setProperty('--trv-w', w + 'px'); R.setProperty('--trv-h', h + 'px'); R.setProperty('--trv-l', (innerWidth - w) / 2 + 'px'); R.setProperty('--trv-t', (ah - h) / 2 + 'px'); R.setProperty('--trtool-h', ph + 'px'); if (o.resize) o.resize(); }
  addEventListener('resize', () => fit());
  // time on the tracks
  const trackBox = () => el.querySelector('.ttruler').getBoundingClientRect();
  const x2t = x => { const b = trackBox(); return Math.max(0, Math.min(T().length, (x - b.left) / b.width * T().length)); };
  const pc = t => (t / T().length * 100).toFixed(3) + '%';
  function snapT(t) { const M = T().music, beat = 60 / (M.bpm || 120); if (snap === 'off') return r2(t); const g = snap === 'bar' ? beat * 4 : beat; return r2(M.at + Math.round((t - M.at) / g) * g); }
  const shotOf = t => o.shotAt(T(), t);
  // what is drawn
  function render() { if (!isOpen()) return; const tt = T(); if (!tt) { el.innerHTML = '<div class="hint">Start the trailer (Debug > Trailer) to use the timeline.</div>'; return; }
    const c = cine(), fly = !!o.fly(), L = tt.length, gh = o.github && o.github.ready();
    let h = `<div class="tthead"><b>Trailer timeline</b><u data-a="play" class="${c.hold ? '' : 'on'}">${c.hold ? '▶ play' : '❚❚ hold'} (space)</u><span class="tttime"></span>
      <u data-a="cam" class="${fly ? 'on' : ''}">${fly ? 'free camera' : 'shot camera'} (C)</u><u data-a="slates" class="${o.slates() ? 'on' : ''}" title="the notes box, top left: which shot, what is happening, what you should hear">shot notes (S)</u>
      <label>snap <select data-a="snap">${['off', 'beat', 'bar'].map(s => `<option ${s === snap ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      ${gh ? '<u data-a="commit" class="' + (o.edited() ? 'on' : '') + '">commit</u>' : '<u data-a="connect">connect GitHub</u>' + (local ? '<u data-a="save">save</u>' : '<u data-a="download">download</u>')}<u data-a="undo" class="${o.edited() ? '' : 'off'}">undo edits</u><u data-a="close">close (T)</u><span class="ttnote">${esc(note || (o.edited() ? 'edited: kept in this browser until you ' + (gh ? 'commit' : local ? 'save' : 'download') : ''))}</span></div>`;
    // ruler: seconds, and the bam
    let ticks = ''; for (let s = 0; s <= L; s += 5) ticks += `<div class="tick" style="left:${pc(s)}">${s}</div>`; ticks += `<div class="tick bam" style="left:${pc(tt.music.at)}">bam</div>`;
    h += `<div class="ttrow"><div class="ttlab">time</div><div class="tttrack ttruler" data-a="scrub">${ticks}<div class="head"></div></div></div>`;
    // shots, with their edges
    let shots = ''; tt.shots.forEach((sh, i) => { shots += `<div class="shot ${sel && sel.kind === 'shot' && sel.item === sh ? 'sel' : ''}" data-a="shot" data-i="${i}" style="left:${pc(sh.from)};width:${pc(sh.to - sh.from)}">${sh.n}. ${esc(sh.name)}</div>`; if (i) shots += `<div class="edge" data-a="edge" data-i="${i}" style="left:${pc(sh.from)}"></div>`; });
    h += `<div class="ttrow"><div class="ttlab">shots</div><div class="tttrack">${shots}<div class="head"></div></div></div>`;
    const pxs = Math.max(300, (el.clientWidth || innerWidth) - 124) / L;   // pixels a second, so labels only show where there is room for them
    const row = (lab, kind, key, cls, label, only = () => true) => { let m = '', lastX = -1e9; tt.shots.forEach((sh, si) => (sh[key] || []).forEach((k, ki) => { if (!only(k)) return; const s = sel && sel.item === k, lb = label(k) || '';
      m += `<div class="mk ${cls(k)} ${s ? 'sel' : ''}" data-a="mk" data-k="${kind}" data-s="${si}" data-i="${ki}" style="left:${pc(k.t)}" title="${esc(fmt(k.t) + '  ' + (lb || k.text || ''))}"></div>`;
      if (lb && k.t * pxs - lastX > lb.length * 6 + 14) { m += `<div class="lbl" style="left:${pc(k.t)}">${esc(lb)}</div>`; lastX = k.t * pxs; } }));
      return `<div class="ttrow"><div class="ttlab">${lab}</div><div class="tttrack">${m}<div class="head"></div></div></div>`; };
    h += row('cameras', 'cam', 'cam', k => 'cam' + (k.cut ? ' cut' : ''), () => '');
    h += row('MUSE-8 moves', 'muse', 'muse', () => 'mu', () => '');
    h += row('sounds', 'beat', 'beats', b => 'bt' + (b.do ? '' : ' quiet'), b => b.do || '', b => b.do !== 'say');
    { let m = ''; tt.shots.forEach((sh, si) => (sh.beats || []).forEach((b, ki) => { if (b.do !== 'say') return; const s = sel && sel.item === b;   /* his lines, as bars as long as they stay on screen */
        m += `<div class="ln ${s ? 'sel' : ''}" data-a="mk" data-k="beat" data-s="${si}" data-i="${ki}" style="left:${pc(b.t)};width:${pc(b.secs || 2.6)}" title="${esc(fmt(b.t) + '  ' + (b.line || ''))}">${esc(b.line || '')}</div>`; }));
      h += `<div class="ttrow"><div class="ttlab">his lines</div><div class="tttrack">${m}<div class="head"></div></div></div>`; }
    h += `<div class="ttins">${inspector()}</div>`;
    el.innerHTML = h; fit(); lastT = -1; tick(c.t); }
  function inspector() { const tt = T(), c = cine(), fly = !!o.fly();
    const num = (f, v, w = 7, st = .05) => `<input type="number" data-f="${f}" value="${v ?? ''}" step="${st}" style="width:${w}ch">`, txt = (f, v, w) => `<input type="text" data-f="${f}" value="${esc(v ?? '')}" style="width:${w}ch">`;
    const chk = (f, v, l) => `<label><input type="checkbox" data-f="${f}" ${v ? 'checked' : ''}>${l}</label>`;
    if (!sel) return `<span class="hint">Click a key to change it, drag it to retime it; drag a shot's edge to change how long it runs. Click a sound to hear it. Space plays and holds, ←/→ step, C free camera (WASD moves, hold the right or left button and drag to look, Q/E down/up, Shift quick, F faces him), S the shot notes, T closes this.</span>
      <u data-a="addcam">+ camera key here</u><u data-a="addbeat">+ sound or beat here</u><u data-a="addmuse">+ MUSE-8 key here</u>`;
    const k = sel.item;
    if (sel.kind === 'cam') { const muse = k.rel || k.l === 'muse' || !k.l;
      return `<b>camera key · shot ${sel.sh.n}</b><label>at ${num('t', k.t)}</label>${chk('cut', k.cut, 'cut to it')}<label>lens ${num('fov', k.fov ?? 62, 5, 1)}°</label>${chk('aim', muse, 'aim at MUSE-8')}
        ${k.rel ? '<span class="hint">rides along with him</span>' : ''}<u data-a="view" class="${fly ? '' : 'off'}" title="turn on the free camera (C), fly to where you want it, then press this">put it where the free camera is</u>
        <u data-a="lookfrom">look through it</u><u data-a="del">delete</u><u data-a="desel">done</u>`; }
    if (sel.kind === 'muse') return `<b>MUSE-8 key · shot ${sel.sh.n}</b><label>at ${num('t', k.t)}</label><label>x ${num('x', k.x, 8, .5)}</label><label>z ${num('z', k.z, 8, .5)}</label>${chk('keep', k.keep, 'keep facing (no turn)')}<label>face ${num('face', k.face, 5, 5)}°</label>
        <u data-a="here">move it to where he is now</u><u data-a="del">delete</u><u data-a="desel">done</u>`;
    if (sel.kind === 'beat') return `<b>${k.do === 'say' ? 'line' : 'sound / beat'} · shot ${sel.sh.n}</b><label>at ${num('t', k.t)}</label><label>does <select data-f="do">${ACTIONS.map(([v, l]) => `<option value="${v}" ${(k.do || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        ${k.do === 'say' ? `<label>line ${txt('line', k.line, 40)}</label><label>for ${num('secs', k.secs ?? 2.6, 5, .1)}s</label>` : ''}${k.do === 'ping' ? `<label>toward x ${num('ax', (k.at || [0, 0])[0], 7, 1)} z ${num('az', (k.at || [0, 0])[1], 7, 1)}</label>` : ''}
        <label>screen text ${txt('text', k.text, 54)}</label><u data-a="hear">▶ try it</u><u data-a="del">delete</u><u data-a="desel">done</u>`;
    if (sel.kind === 'shot') return `<b>shot ${k.n}</b><label>name ${txt('name', k.name, 26)}</label><label>from ${fmt(k.from)} for ${num('len', r2(k.to - k.from), 6)}s</label><label>hour ${num('hour', k.hour ?? tt.hour, 6, .05)}</label>
        <label>what's in it ${txt('what', k.what, 44)}</label><u data-a="go">go to it</u><u data-a="desel">done</u>`;
    return ''; }
  function tick(t) { if (!isOpen() || !T()) return; if (Math.abs(t - lastT) < .02) return; lastT = t; const p = pc(t); el.querySelectorAll('.head').forEach(h => h.style.left = p);
    const sp = el.querySelector('.tttime'); if (sp) { const M = T().music, c = cine(); sp.textContent = `${fmt(t)} / ${fmt(T().length)}` + (t >= M.at ? `  bar ${Math.floor((t - M.at) / M.bar) + 1}` : ''); } }
  // editing
  const changed = (msg = '') => { note = msg; o.keep(); render(); };
  const sortShot = sh => { for (const k of ['cam', 'muse', 'beats']) sh[k].sort((a, b) => a.t - b.t); };
  function itemAt(d) { const sh = T().shots[+d.s], key = { cam: 'cam', muse: 'muse', beat: 'beats' }[d.k]; return { kind: d.k, sh, item: sh[key][+d.i] }; }
  function down(e) { const a = e.target.closest('[data-a]'); if (!a) return; const act = a.dataset.a, tt = T(); if (!tt) return; const c = cine();
    if (act === 'scrub') { drag = { kind: 'scrub' }; o.seek(x2t(e.clientX)); return; }
    if (act === 'edge') { drag = { kind: 'edge', i: +a.dataset.i }; e.preventDefault(); return; }
    if (act === 'mk') { sel = itemAt(a.dataset); drag = { kind: 'mk', moved: false, x0: e.clientX }; render(); e.preventDefault(); return; }
    if (act === 'shot') { sel = { kind: 'shot', sh: tt.shots[+a.dataset.i], item: tt.shots[+a.dataset.i] }; render(); return; }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    click(act); }
  function move(e) { if (!drag || !T()) return; const t = x2t(e.clientX), tt = T();
    if (drag.kind === 'scrub') { o.seek(t); return; }
    if (drag.kind === 'edge') { const a = tt.shots[drag.i - 1], b = tt.shots[drag.i], v = Math.max(a.from + .3, Math.min(b.to - .3, snapT(t))); a.to = b.from = v; drag.moved = true; render(); return; }
    if (drag.kind === 'mk' && sel) { if (!drag.moved && Math.abs(e.clientX - drag.x0) < 3) return; drag.moved = true; sel.item.t = Math.max(sel.sh.from, Math.min(sel.sh.to, snapT(t))); render(); } }
  function up() { if (!drag) return; const d = drag; drag = null; if (d.kind === 'edge' && d.moved) changed('shot length changed');
    if (d.kind === 'mk' && sel) { if (d.moved) { sortShot(sel.sh); changed('moved to ' + fmt(sel.item.t)); } const c = cine(); if (c && c.hold) { o.seek(sel.item.t + .01); o.hold(true); } if (!d.moved && sel.kind === 'beat') o.sfx(sel.item); } }   // a click on a sound plays it
  function click(act) { const tt = T(), c = cine(), k = sel && sel.item;
    if (act === 'play') o.hold(!c.hold);
    else if (act === 'cam') o.flyOn(!o.fly());
    else if (act === 'slates') { o.setSlates(!o.slates()); render(); }
    else if (act === 'close') toggle(false);
    else if (act === 'desel') { sel = null; render(); }
    else if (act === 'undo') { o.forget(); note = 'back to trailer.json'; sel = null; o.reload(); }
    else if (act === 'download') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([trailerText(clean(tt))], { type: 'application/json' })); a.download = 'trailer.json'; a.click(); note = 'downloaded: put it in the beacon folder in place of trailer.json'; render(); }
    else if (act === 'save') { note = 'saving...'; render(); fetch('/api/trailer', { method: 'POST', body: JSON.stringify({ trailer: clean(tt) }) }).then(r => r.json()).then(d => { if (d.error) { note = 'not saved: ' + d.error; render(); } else { o.forget(); note = 'saved to trailer.json'; o.reload(); } }).catch(err => { note = 'not saved: ' + err.message; render(); }); }
    else if (act === 'connect') o.github.connect();
    else if (act === 'commit') { const txt = trailerText(clean(tt)); note = 'committing...'; render();
      o.github.commit([{ path: 'beacon/trailer.json', text: txt }], 'Beacon trailer: timeline edits\n\nCommitted from the trailer timeline in the game.')
        .then(r => { o.github.done(txt); note = r.same ? 'nothing new to commit' : `committed ${r.sha}: on the site in a minute or two`; render(); })
        .catch(err => { note = 'not committed: ' + err.message; render(); }); }
    else if (act === 'go' && k) o.seek(k.from);
    else if (act === 'lookfrom' && k) { if (o.fly()) o.flyOn(false); o.seek(k.t + .01); if (c.hold) o.hold(true); }
    else if (act === 'view' && k && o.fly()) { putCam(k); changed('camera key moved to the free camera'); }
    else if (act === 'here' && k) { k.x = r2(o.drone.position.x); k.z = r2(o.drone.position.z); changed(); }
    else if (act === 'hear' && k) o.sfx(k);
    else if (act === 'del' && k) { const key = { cam: 'cam', muse: 'muse', beat: 'beats' }[sel.kind]; const L = sel.sh[key]; L.splice(L.indexOf(k), 1); sel = null; changed('deleted'); }
    else if (act === 'addcam') { const sh = shotOf(c.t), k2 = { t: r2(c.t) }; putCam(k2, true); sh.cam.push(k2); sortShot(sh); sel = { kind: 'cam', sh, item: k2 }; changed('camera key added' + (o.fly() ? ' where the free camera is' : '')); }
    else if (act === 'addbeat') { const sh = shotOf(c.t), b = { t: r2(c.t), text: '', do: 'beeps' }; sh.beats.push(b); sortShot(sh); sel = { kind: 'beat', sh, item: b }; changed('beat added'); }
    else if (act === 'addmuse') { const sh = shotOf(c.t), m = { t: r2(c.t), x: r2(o.drone.position.x), z: r2(o.drone.position.z) }; sh.muse.push(m); sortShot(sh); sel = { kind: 'muse', sh, item: m }; changed('MUSE-8 key added'); } }
  // a camera key put where the camera is now (the free one, or the shot's own), looking the way it looks
  function putCam(k, fresh) { const cam = o.camera, p = cam.position, g = o.ground(p.x, p.z), d = new (o.V3().constructor)(); cam.getWorldDirection(d);
    k.p = [r2(p.x), r2(p.z), r2(p.y - g)]; const aimMuse = !fresh && (k.l === 'muse' || k.rel || !k.l); delete k.rel;
    if (aimMuse) { k.l = 'muse'; k.la = k.la || [0, .3]; } else { const q = p.clone().addScaledVector(d, 20); k.l = [r2(q.x), r2(q.z), r2(q.y - o.ground(q.x, q.z))]; delete k.la; }
    k.fov = Math.round(cam.fov); }
  // a value typed into the inspector
  function input(e) { const f = e.target.dataset.f; if (!f || !sel) return; const k = sel.item, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value, n = parseFloat(v);
    if (sel.kind === 'shot') { const tt = T(), i = tt.shots.indexOf(k);
      if (f === 'len' && n > .3) { const next = tt.shots[i + 1], to = r2(k.from + n); k.to = next ? Math.min(to, next.to - .3) : to; if (next) next.from = k.to; else tt.length = k.to; }
      else if (f === 'hour') k.hour = n; else k[f] = v; return changed(); }
    if (f === 't') { if (!isNaN(n)) { k.t = Math.max(sel.sh.from, Math.min(sel.sh.to, r2(n))); sortShot(sel.sh); } }
    else if (f === 'cut' || f === 'keep') { if (v) k[f] = true; else delete k[f]; }
    else if (f === 'aim') { if (v) { if (k.p) { k.l = 'muse'; k.la = k.la || [0, .3]; } } else if (k.p) { const q = o.drone.position; k.l = [r2(q.x), r2(q.z), 1]; delete k.la; } }
    else if (f === 'fov' || f === 'x' || f === 'z' || f === 'secs') { if (!isNaN(n)) k[f] = n; }
    else if (f === 'face') { if (v === '' || isNaN(n)) delete k.face; else k.face = n; }
    else if (f === 'ax' || f === 'az') { k.at = k.at || [0, 0]; if (!isNaN(n)) k.at[f === 'ax' ? 0 : 1] = n; }
    else if (f === 'do') { if (v) k.do = v; else delete k.do; if (v === 'say' && !k.line) k.line = '...'; }
    else k[f] = v;
    changed(); }
  addEventListener('change', e => { if (el && el.contains(e.target)) input(e); });
  return {
    open: isOpen, toggle, tick,
    refresh: () => render(),
    started: () => { sel = null; note = ''; render(); },
    ended: () => { if (el) { el.style.display = 'none'; document.body.classList.remove('trtool'); } },
  };
}
