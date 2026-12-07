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
// what a beat can make him do. Sounds are noises; actions are things he does; 'say' is a line; a beat with neither is a shot note
const SOUNDS = ['whistle', 'beeps', 'yippee', 'yelp', 'whatevs', 'whimper', 'owl', 'ping'], MOVES = ['lookLeft', 'lookRight', 'lookUp', 'lookAhead', 'hop', 'spin', 'dishUp', 'tune', 'bam'], SOUND_DO = new Set(SOUNDS);
const DO_NAME = { whistle: 'whistle', beeps: 'hurried beeps', yippee: 'yippee', yelp: 'yelp (starts the light show)', whatevs: 'whatevs', whimper: 'whimper', owl: 'owl (the set)', ping: 'ping toward a spot',
  lookLeft: 'look left', lookRight: 'look right', lookUp: 'look up', lookAhead: 'look ahead', hop: 'hop', spin: 'spin and hop', dishUp: 'dish up', tune: 'tune (static, moves about)', bam: 'bam (music in)', say: 'say a line' };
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
  let el = null, sel = null, snap = 'beat', drag = null, note = '', lastT = -1, showPath = true;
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
    #trtool .mk.mu{background:#7cc6ff;border-radius:50%} #trtool .mk.bt{background:#ffb454} #trtool .mk.bt.act{background:#c9a6ff} #trtool .mk.bt.quiet{background:transparent;border:1px solid #f4e2aa} #trtool .mk.cam.fol{background:#9fe0b0}
    #trtool,#trtool *{cursor:default} #trtool u,#trtool .mk,#trtool .shot,#trtool .ln,#trtool select{cursor:pointer} #trtool .edge{cursor:col-resize} #trtool .ttruler{cursor:ew-resize}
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
  const TIP = {
    play: 'Play from the playhead, or hold it still (Space)', path: 'Show his path on the ground (P): a line with a knot at each point. Click a knot to pick it and add things there; drag it to move it',
    rec: 'Record this shot (R): after a 3 2 1 you drive MUSE-8 yourself with the normal controls while the music runs. What you drive becomes the shot\'s path; your hops and pings are kept too. R stops and keeps it, Esc throws it away', addhere: 'Add this at this point\'s moment', cam: 'Swap between the shot\'s own camera and a free camera you fly yourself (C). Free: WASD moves, drag with a mouse button held to look, Q/E down and up, Shift quick, F faces him',
    slates: 'Show or hide the shot notes, the box top left: which shot, what is happening, what you should hear (S). Hide them for a clean take', snap: 'Dragged keys land on the song\'s beats or bars, or anywhere (off)',
    commit: 'Write trailer.json straight to the repo on GitHub with your token. The site has it a minute or two later', connect: 'Connect GitHub (your token), so Commit can write trailer.json to the repo',
    save: 'Write trailer.json in the beacon folder (the sound tool\'s server)', download: 'Download trailer.json, to put in the beacon folder in place of the old one', undo: 'Throw away your edits and go back to trailer.json as it is on the site', close: 'Close the timeline (T). The trailer carries on',
    scrub: 'Click or drag to move the playhead', shots: 'The five shots. Click one to rename it or change its length; drag the edge between two to change where one ends and the next starts',
    cameras: 'Camera keys. A diamond moves smoothly from the key before; a bar cuts straight to it. Click one to change it, drag it to change when it happens', muse: 'Where MUSE-8 is at each moment. He rolls smoothly from dot to dot. Click one to change it, drag to retime',
    sounds: 'His noises and the set\'s (whistle, beeps, yippee, the owl...). Click one to hear it', actions: 'Things he does: look about, hop, spin, the dish, tuning, the bam. Click one to try it',
    lines: 'What he says, in the text box. Each bar is as long as the line stays on screen', notes: 'Text for the shot notes only: what is happening at this moment. No sound, no action',
    addcam: 'Add a camera that stays where it is put, at the playhead. With the free camera on it goes where the free camera is', addfollow: 'Add a camera that rides along with him, at the playhead. With the free camera on, it keeps the free camera\'s offset from him',
    addsound: 'Add one of his noises at the playhead', addaction: 'Add something for him to do at the playhead', addline: 'Add a line for him to say at the playhead', addnote: 'Add a shot note at the playhead', addmuse: 'Add a point on his path at the playhead, where he is now',
    view: 'Move this camera to where the free camera is (turn on the free camera with C and fly there first)', lookfrom: 'Turn off the free camera and see the shot through this key', del: 'Delete this key', desel: 'Done with this key',
    here: 'Move this point to where he is right now', hear: 'Play or do this now', go: 'Jump to the start of this shot' };
  const tip = k => TIP[k] ? ` title="${esc(TIP[k])}"` : '';
  const btn = (a, label, cls = '') => `<u data-a="${a}" class="${cls}"${tip(a)}>${label}</u>`;
  const kindOf = b => b.do === 'say' ? 'lines' : !b.do ? 'notes' : SOUND_DO.has(b.do) ? 'sounds' : 'actions';
  function render() { if (!isOpen()) return; const tt = T(); if (!tt) { el.innerHTML = '<div class="hint">Start the trailer (Debug > Trailer) to use the timeline.</div>'; return; }
    const c = cine(), fly = !!o.fly(), L = tt.length, gh = o.github && o.github.ready();
    let h = `<div class="tthead"><b>Trailer timeline</b>${btn('play', (c.hold ? '▶ play' : '❚❚ hold') + ' (space)', c.hold ? '' : 'on')}<span class="tttime"></span>
      ${btn('cam', (fly ? 'free camera' : 'shot camera') + ' (C)', fly ? 'on' : '')}${btn('slates', 'shot notes (S)', o.slates() ? 'on' : '')}${btn('path', 'path (P)', showPath ? 'on' : '')}${btn('rec', '● record shot ' + o.shotAt(tt, c.t).n + ' (R)')}
      <label${tip('snap')}>snap <select data-a="snap">${['off', 'beat', 'bar'].map(s => `<option ${s === snap ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      ${gh ? btn('commit', 'commit', o.edited() ? 'on' : '') : btn('connect', 'connect GitHub') + (local ? btn('save', 'save') : btn('download', 'download'))}${btn('undo', 'undo edits', o.edited() ? '' : 'off')}${btn('close', 'close (T)')}<span class="ttnote">${esc(note || (o.edited() ? 'edited: kept in this browser until you ' + (gh ? 'commit' : local ? 'save' : 'download') : ''))}</span></div>`;
    // ruler: seconds, and the bam
    let ticks = ''; for (let s = 0; s <= L; s += 5) ticks += `<div class="tick" style="left:${pc(s)}">${s}</div>`; ticks += `<div class="tick bam" style="left:${pc(tt.music.at)}">bam</div>`;
    const lab = (k, text) => `<div class="ttlab"${tip(k)}>${text}</div>`;
    h += `<div class="ttrow">${lab('scrub', 'time')}<div class="tttrack ttruler" data-a="scrub"${tip('scrub')}>${ticks}<div class="head"></div></div></div>`;
    // shots, with their edges
    let shots = ''; tt.shots.forEach((sh, i) => { shots += `<div class="shot ${sel && sel.kind === 'shot' && sel.item === sh ? 'sel' : ''}" data-a="shot" data-i="${i}" style="left:${pc(sh.from)};width:${pc(sh.to - sh.from)}" title="${esc(sh.n + '. ' + sh.name + ' (' + fmt(sh.from) + ' to ' + fmt(sh.to) + ')')}">${sh.n}. ${esc(sh.name)}</div>`; if (i) shots += `<div class="edge" data-a="edge" data-i="${i}" style="left:${pc(sh.from)}" title="Drag to change where shot ${i} ends and shot ${i + 1} starts"></div>`; });
    h += `<div class="ttrow">${lab('shots', 'shots')}<div class="tttrack">${shots}<div class="head"></div></div></div>`;
    const pxs = Math.max(300, (el.clientWidth || innerWidth) - 124) / L;   // pixels a second, so labels only show where there is room for them
    const row = (tk, text, kind, key, cls, label, only = () => true, desc = () => '') => { let m = '', lastX = -1e9; tt.shots.forEach((sh, si) => (sh[key] || []).forEach((k, ki) => { if (!only(k)) return; const s = sel && sel.item === k, lb = label(k) || '';
      m += `<div class="mk ${cls(k)} ${s ? 'sel' : ''}" data-a="mk" data-k="${kind}" data-s="${si}" data-i="${ki}" style="left:${pc(k.t)}" title="${esc(fmt(k.t) + '  ' + (desc(k) || lb || k.text || ''))}"></div>`;
      if (lb && k.t * pxs - lastX > lb.length * 6 + 14) { m += `<div class="lbl" style="left:${pc(k.t)}">${esc(lb)}</div>`; lastX = k.t * pxs; } }));
      return `<div class="ttrow">${lab(tk, text)}<div class="tttrack">${m}<div class="head"></div></div></div>`; };
    h += row('cameras', 'cameras', 'cam', 'cam', k => 'cam' + (k.cut ? ' cut' : '') + (k.rel ? ' fol' : ''), () => '', () => true, k => (k.rel ? 'follow camera' : 'fixed camera') + (k.cut ? ', cut' : ', moves from the last key'));
    h += row('muse', 'MUSE-8 path', 'muse', 'muse', () => 'mu', () => '', () => true, k => `x ${k.x}, z ${k.z}` + (k.keep ? ', no turn' : ''));
    h += row('sounds', 'sounds', 'beat', 'beats', () => 'bt', b => b.do, b => kindOf(b) === 'sounds', b => (DO_NAME[b.do] || b.do) + ': click to hear');
    h += row('actions', 'actions', 'beat', 'beats', () => 'bt act', b => DO_NAME[b.do] || b.do, b => kindOf(b) === 'actions', b => (DO_NAME[b.do] || b.do) + ': click to try');
    { let m = ''; tt.shots.forEach((sh, si) => (sh.beats || []).forEach((b, ki) => { if (b.do !== 'say') return; const s = sel && sel.item === b;   /* his lines, as bars as long as they stay on screen */
        m += `<div class="ln ${s ? 'sel' : ''}" data-a="mk" data-k="beat" data-s="${si}" data-i="${ki}" style="left:${pc(b.t)};width:${pc(b.secs || 2.6)}" title="${esc(fmt(b.t) + '  ' + (b.line || ''))}">${esc(b.line || '')}</div>`; }));
      h += `<div class="ttrow">${lab('lines', 'his lines')}<div class="tttrack">${m}<div class="head"></div></div></div>`; }
    h += row('notes', 'shot notes', 'beat', 'beats', () => 'bt quiet', () => '', b => kindOf(b) === 'notes', b => b.text || '');
    h += `<div class="ttins">${inspector()}</div>`;
    el.innerHTML = h; fit(); lastT = -1; pathDirty = true; tick(c.t); }
  function inspector() { const tt = T(), c = cine(), fly = !!o.fly();
    const num = (f, v, w = 7, st = .05, t = '') => `<input type="number" data-f="${f}" value="${v ?? ''}" step="${st}" style="width:${w}ch"${t ? ` title="${esc(t)}"` : ''}>`, txt = (f, v, w, t = '') => `<input type="text" data-f="${f}" value="${esc(v ?? '')}" style="width:${w}ch"${t ? ` title="${esc(t)}"` : ''}>`;
    const chk = (f, v, l, t = '') => `<label${t ? ` title="${esc(t)}"` : ''}><input type="checkbox" data-f="${f}" ${v ? 'checked' : ''}>${l}</label>`;
    if (!sel) return `<span class="hint">Click anything to change it; drag it along to retime it. Hover for what each thing is.</span>
      ${btn('addcam', '+ fixed camera')}${btn('addfollow', '+ follow camera')}${btn('addsound', '+ sound')}${btn('addaction', '+ action')}${btn('addline', '+ line')}${btn('addnote', '+ shot note')}${btn('addmuse', '+ MUSE-8 point')}`;
    const k = sel.item, at = num('t', k.t, 7, .05, 'When it happens, in seconds from the start');
    if (sel.kind === 'cam') { const muse = k.rel || k.l === 'muse' || !k.l;
      return `<b>${k.rel ? 'follow' : 'fixed'} camera · shot ${sel.sh.n}</b><label>at ${at}</label>
        <label title="Fixed: stays where it is put. Follow: rides along with him at the same offset">type <select data-f="type"><option value="fixed" ${k.rel ? '' : 'selected'}>fixed</option><option value="follow" ${k.rel ? 'selected' : ''}>follows him</option></select></label>
        ${chk('cut', k.cut, 'cut to it', 'Cut straight to this camera instead of moving smoothly from the one before')}<label title="How wide the lens is: smaller is tighter (zoomed in)">lens ${num('fov', k.fov ?? 62, 5, 1)}°</label>${k.rel ? '' : chk('aim', muse, 'aim at MUSE-8', 'Keep the camera pointed at him; untick to aim at a fixed spot')}
        ${btn('view', 'put it where the free camera is', fly ? '' : 'off')}${btn('lookfrom', 'look through it')}${btn('del', 'delete')}${btn('desel', 'done')}`; }
    if (sel.kind === 'muse') return `<b>MUSE-8 point · shot ${sel.sh.n}</b><label>at ${at}</label><label title="East to west, in map metres">x ${num('x', k.x, 8, .5)}</label><label title="North to south, in map metres">z ${num('z', k.z, 8, .5)}</label>${chk('keep', k.keep, 'no turn', 'Getting to this point he keeps facing the way he was, like a step back')}<label title="Face a fixed way here, in degrees (0 north, 90 east). Leave empty to face the way he rolls">face ${num('face', k.face, 5, 5)}°</label>
        <span class="hint">at this point:</span><u data-a="atsound" title="Add one of his noises at this point">+ sound</u><u data-a="ataction" title="Add something for him to do at this point (look about, hop, spin...)">+ action</u><u data-a="atline" title="Add a line for him to say at this point">+ line</u>
        ${btn('here', 'move it to where he is now')}${btn('del', 'delete')}${btn('desel', 'done')}`;
    if (sel.kind === 'beat') { const kd = kindOf(k), opts = kd === 'sounds' ? SOUNDS : kd === 'actions' ? MOVES : [];
      const head = kd === 'lines' ? 'line' : kd === 'notes' ? 'shot note' : kd === 'sounds' ? 'sound' : 'action';
      return `<b>${head} · shot ${sel.sh.n}</b><label>at ${at}</label>${opts.length ? `<label title="Which ${head}">${head} <select data-f="do">${opts.map(v => `<option value="${v}" ${k.do === v ? 'selected' : ''}>${DO_NAME[v]}</option>`).join('')}</select></label>` : ''}
        ${kd === 'lines' ? `<label>says ${txt('line', k.line, 44, 'What he says, in the text box')}</label><label title="How long the line stays on screen">for ${num('secs', k.secs ?? 2.6, 5, .1)}s</label>` : ''}${k.do === 'ping' ? `<label title="Where the ping points, in map metres">toward x ${num('ax', (k.at || [0, 0])[0], 7, 1)} z ${num('az', (k.at || [0, 0])[1], 7, 1)}</label>` : ''}
        <label>shot note ${txt('text', k.text, kd === 'lines' ? 30 : 54, 'What the shot notes box says from here on')}</label>${kd === 'notes' ? '' : btn('hear', kd === 'actions' ? '▶ try it' : '▶ hear it')}${btn('del', 'delete')}${btn('desel', 'done')}`; }
    if (sel.kind === 'shot') return `<b>shot ${k.n}</b><label>name ${txt('name', k.name, 26)}</label><label title="How long the shot runs; the next shot starts when it ends">from ${fmt(k.from)} for ${num('len', r2(k.to - k.from), 6)}s</label><label title="Time of day in this shot (16.5 is golden hour)">hour ${num('hour', k.hour ?? tt.hour, 6, .05)}</label>
        <label>what's in it ${txt('what', k.what, 44)}</label>${btn('go', 'go to it')}${btn('desel', 'done')}`;
    return ''; }
  function tick(t) { pathTick(); if (!isOpen() || !T()) return; if (Math.abs(t - lastT) < .02) return; lastT = t; const p = pc(t); el.querySelectorAll('.head').forEach(h => h.style.left = p);
    const sp = el.querySelector('.tttime'); if (sp) { const M = T().music, c = cine(); sp.textContent = `${fmt(t)} / ${fmt(T().length)}` + (t >= M.at ? `  bar ${Math.floor((t - M.at) / M.bar) + 1}` : ''); } }
  // editing
  const changed = (msg = '') => { note = msg; o.keep(); render(); };
  let pathDirty = true;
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
    else if (act === 'view' && k && o.fly()) { if (k.rel) toFollow(k, o.camera.position); else putCam(k); changed('camera moved to where the free camera is'); }
    else if (act === 'here' && k) { k.x = r2(o.drone.position.x); k.z = r2(o.drone.position.z); changed(); }
    else if (act === 'hear' && k) o.sfx(k);
    else if (act === 'del' && k) { const key = { cam: 'cam', muse: 'muse', beat: 'beats' }[sel.kind]; const L = sel.sh[key]; L.splice(L.indexOf(k), 1); sel = null; changed('deleted'); }
    else if (act === 'addcam') { const sh = shotOf(c.t), k2 = { t: r2(c.t) }; putCam(k2, true); sh.cam.push(k2); sortShot(sh); sel = { kind: 'cam', sh, item: k2 }; changed('camera key added' + (o.fly() ? ' where the free camera is' : '')); }
    else if (act === 'addfollow') { const sh = shotOf(c.t), k2 = { t: r2(c.t), fov: 56 }; toFollow(k2, o.fly() ? o.camera.position : null); sh.cam.push(k2); sortShot(sh); sel = { kind: 'cam', sh, item: k2 }; changed('follow camera added'); }
    else if (act === 'path') { showPath = !showPath; render(); }
    else if (act === 'rec') o.record(shotOf(c.t));
    else if (['atsound', 'ataction', 'atline'].includes(act) && k) { const sh = sel.sh, b = { t: k.t, text: '' }; if (act === 'atsound') b.do = 'beeps'; else if (act === 'ataction') b.do = 'lookLeft'; else { b.do = 'say'; b.line = '...'; b.secs = 2.6; }
      sh.beats.push(b); sortShot(sh); sel = { kind: 'beat', sh, item: b }; changed(act.slice(2) + ' added at that point'); }
    else if (['addsound', 'addaction', 'addline', 'addnote'].includes(act)) { const sh = shotOf(c.t), b = { t: r2(c.t), text: '' };
      if (act === 'addsound') b.do = 'beeps'; else if (act === 'addaction') b.do = 'hop'; else if (act === 'addline') { b.do = 'say'; b.line = '...'; b.secs = 2.6; } else b.text = 'What happens here.';
      sh.beats.push(b); sortShot(sh); sel = { kind: 'beat', sh, item: b }; changed(act.slice(3) + ' added'); }
    else if (act === 'addmuse') { const sh = shotOf(c.t), m = { t: r2(c.t), x: r2(o.drone.position.x), z: r2(o.drone.position.z) }; sh.muse.push(m); sortShot(sh); sel = { kind: 'muse', sh, item: m }; changed('MUSE-8 key added'); } }
  // a camera key put where the camera is now (the free one, or the shot's own), looking the way it looks
  function putCam(k, fresh) { const cam = o.camera, p = cam.position, g = o.ground(p.x, p.z), d = new (o.V3().constructor)(); cam.getWorldDirection(d);
    k.p = [r2(p.x), r2(p.z), r2(p.y - g)]; const aimMuse = !fresh && (k.l === 'muse' || k.rel || !k.l); delete k.rel;
    if (aimMuse) { k.l = 'muse'; k.la = k.la || [0, .3]; } else { const q = p.clone().addScaledVector(d, 20); k.l = [r2(q.x), r2(q.z), r2(q.y - o.ground(q.x, q.z))]; delete k.la; }
    k.fov = Math.round(cam.fov); }
  /* a follow camera's offset from him: back, up and to his right, from a point in the world (or a sensible one) */
  function toFollow(k, pos) { const m = o.drone.position, yaw = (cine() && cine().yaw) || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    if (pos) { const dx = pos.x - m.x, dz = pos.z - m.z; k.rel = [r2(-(dx * fx + dz * fz)), r2(pos.y - m.y), r2(dx * rx + dz * rz)]; } else k.rel = k.rel || [4, 1.2, .8];
    k.la = [8, .4]; delete k.p; delete k.l; }
  function toFixed(k) { const m = o.drone.position, yaw = (cine() && cine().yaw) || 0, [bk, up, sd] = k.rel || [4, 1.2, 0], x = m.x + Math.sin(yaw) * bk + Math.cos(yaw) * sd, z = m.z + Math.cos(yaw) * bk - Math.sin(yaw) * sd;
    k.p = [r2(x), r2(z), r2(m.y + up - o.ground(x, z))]; k.l = 'muse'; k.la = [0, .3]; delete k.rel; }
  // a value typed into the inspector
  function input(e) { const f = e.target.dataset.f; if (!f || !sel) return; const k = sel.item, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value, n = parseFloat(v);
    if (sel.kind === 'shot') { const tt = T(), i = tt.shots.indexOf(k);
      if (f === 'len' && n > .3) { const next = tt.shots[i + 1], to = r2(k.from + n); k.to = next ? Math.min(to, next.to - .3) : to; if (next) next.from = k.to; else tt.length = k.to; }
      else if (f === 'hour') k.hour = n; else k[f] = v; return changed(); }
    if (f === 't') { if (!isNaN(n)) { k.t = Math.max(sel.sh.from, Math.min(sel.sh.to, r2(n))); sortShot(sel.sh); } }
    else if (f === 'type') { if (v === 'follow' && !k.rel) toFollow(k, null); else if (v === 'fixed' && k.rel) toFixed(k); }
    else if (f === 'cut' || f === 'keep') { if (v) k[f] = true; else delete k[f]; }
    else if (f === 'aim') { if (v) { if (k.p) { k.l = 'muse'; k.la = k.la || [0, .3]; } } else if (k.p) { const q = o.drone.position; k.l = [r2(q.x), r2(q.z), 1]; delete k.la; } }
    else if (f === 'fov' || f === 'x' || f === 'z' || f === 'secs') { if (!isNaN(n)) k[f] = n; }
    else if (f === 'face') { if (v === '' || isNaN(n)) delete k.face; else k.face = n; }
    else if (f === 'ax' || f === 'az') { k.at = k.at || [0, 0]; if (!isNaN(n)) k.at[f === 'ax' ? 0 : 1] = n; }
    else if (f === 'do') { if (v) k.do = v; else delete k.do; if (v === 'say' && !k.line) k.line = '...'; }
    else k[f] = v;
    changed(); }
  addEventListener('change', e => { if (el && el.contains(e.target)) input(e); });
  /* HIS PATH ON THE GROUND (P): a line along where he goes in each shot (brighter in the shot at the playhead), a knot at each
     point of it, and a marker over the path for each sound (amber), action (lilac) and line (blue). Drawn through the grass so it
     is always seen. Click a knot or a marker to pick it (the timeline jumps to it); drag a knot to move that point along the ground */
  const P = { grp: null, pick: [], ray: null, drag: null };
  const KIND_COL = { sounds: 0xffb454, actions: 0xc9a6ff, lines: 0x7cc6ff };
  function pathBuild() { const TH = o.THREE, tt = T(); if (!TH || !tt) return;
    if (!P.grp) { P.grp = new TH.Group(); P.grp.renderOrder = 999; o.scene.add(P.grp); P.ray = new TH.Raycaster(); P.knot = new TH.SphereGeometry(.32, 10, 8); P.dia = new TH.OctahedronGeometry(.3); }
    for (const ch of [...P.grp.children]) { P.grp.remove(ch); if (ch.geometry !== P.knot && ch.geometry !== P.dia) ch.geometry.dispose(); ch.material.dispose(); }
    P.pick = []; const c = cine(), cur = o.shotAt(tt, c.t), mat = (col, op = 1) => new TH.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthTest: false, depthWrite: false });
    for (const sh of tt.shots) { const K = sh.muse || []; if (!K.length) continue; const on = sh === cur, pts = [];
      for (let t = K[0].t; t <= K[K.length - 1].t + 1e-6; t += .1) { const q = o.path(K, t); pts.push(new TH.Vector3(q.x, o.ground(q.x, q.z) + .35, q.z)); }
      if (pts.length > 1) { const ln = new TH.Line(new TH.BufferGeometry().setFromPoints(pts), new TH.LineBasicMaterial({ color: on ? 0x7cc6ff : 0x4a6a80, transparent: true, opacity: on ? .95 : .5, depthTest: false })); ln.renderOrder = 999; P.grp.add(ln); }
      K.forEach((k, i) => { const m = new TH.Mesh(P.knot, mat(sel && sel.item === k ? 0xffffff : on ? 0x7cc6ff : 0x4a6a80, on ? 1 : .6)); m.position.set(k.x, o.ground(k.x, k.z) + .35, k.z); m.renderOrder = 1000; m.userData = { kind: 'muse', sh, item: k }; P.grp.add(m); P.pick.push(m); });
      for (const b of sh.beats || []) { const kd = kindOf(b); if (!KIND_COL[kd] || b.t < K[0].t - .01) continue; const q = o.path(K, Math.min(b.t, K[K.length - 1].t)), m = new TH.Mesh(P.dia, mat(sel && sel.item === b ? 0xffffff : KIND_COL[kd], on ? 1 : .55));
        m.position.set(q.x, o.ground(q.x, q.z) + 1.5, q.z); m.renderOrder = 1000; m.userData = { kind: 'beat', sh, item: b }; P.grp.add(m); P.pick.push(m); } }
    pathDirty = false; }
  function pathTick() { const on = isOpen() && showPath && T() && !o.recording(); if (P.grp) P.grp.visible = !!on; if (!on) return; if (pathDirty || (P.shot !== o.shotAt(T(), cine().t))) { P.shot = o.shotAt(T(), cine().t); pathBuild(); }
    const cp = o.camera.position; for (const m of P.pick) m.scale.setScalar(Math.max(1, cp.distanceTo(m.position) * .025)); }   // knots stay a clickable size however far off
  function pathHit(e) { if (!P.grp || !P.grp.visible) return null; const r = o.canvas.getBoundingClientRect(), TH = o.THREE; P.ray.setFromCamera(new TH.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), o.camera);
    const h = P.ray.intersectObjects(P.pick, false)[0]; return h ? h.object : null; }
  if (o.canvas) { o.canvas.addEventListener('pointerdown', e => { const m = pathHit(e); if (!m) return; e.stopImmediatePropagation(); e.preventDefault(); const u = m.userData; sel = { kind: u.kind, sh: u.sh, item: u.item };
      const c = cine(); if (c && c.hold) { o.seek(u.item.t + .01); o.hold(true); } if (u.kind === 'beat') o.sfx(u.item);
      if (u.kind === 'muse') P.drag = { k: u.item, y: m.position.y, moved: false }; render(); }, true);
    addEventListener('pointermove', e => { const d = P.drag; if (!d) return; const TH = o.THREE, r = o.canvas.getBoundingClientRect(); P.ray.setFromCamera(new TH.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), o.camera);
      const hit = new TH.Vector3(); if (P.ray.ray.intersectPlane(new TH.Plane(new TH.Vector3(0, 1, 0), -d.y), hit)) { d.k.x = r2(hit.x); d.k.z = r2(hit.z); d.moved = true; pathBuild(); } });
    addEventListener('pointerup', () => { const d = P.drag; if (!d) return; P.drag = null; if (d.moved) { changed('point moved'); const c = cine(); if (c && c.hold) { o.seek(d.k.t + .01); o.hold(true); } } }); }
  return {
    open: isOpen, toggle, tick,
    refresh: () => render(),
    recorded: (n, b) => { note = n < 0 ? 'recording thrown away' : `recorded: ${n} points` + (b ? `, ${b} hops and pings` : ''); pathDirty = true; render(); },
    started: () => { sel = null; note = ''; render(); },
    ended: () => { if (el) { el.style.display = 'none'; document.body.classList.remove('trtool'); } },
  };
}
