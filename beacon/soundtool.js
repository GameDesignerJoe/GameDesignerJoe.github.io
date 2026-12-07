/* The map editor's Sound tool (World > sound, N): fix the soundscape where you hear it.
   It talks to tools/make_sounds.py, so it works when the editor is opened from the sound tool's own address
   (python tools\make_sounds.py, then http://localhost:8790/?edit). On the live site it says so and does nothing.

   - Listen where the camera is, as dawn/day/dusk/night and clear/overcast/rain/fog, without touching the editor's view.
   - Every layer, strongest here first, with how strongly it fits; solo one to hear it alone.
   - Change a layer's Where, volume, When, Weather, Every and sounds: heard at once, written back to the sheet.
   - For each of its sounds: try any take or any library match in the real mix, keep it, or make a new take.
   - Put a sound down by hand (the sheet's Placed tab), move it, size its reach, delete it.
   Look: the editor's own (dark panel, cream text, amber for what is on). */

import { parseWhere } from './ambience.js';

const TIMES = ['dawn', 'day', 'dusk', 'night'], WXS = ['clear', 'overcast', 'rain', 'fog'];
const AS_TIME = { dawn: { hour: 6.3, night: .5 }, day: { hour: 13, night: 0 }, dusk: { hour: 18.6, night: .5 }, night: { hour: 23, night: 1 } };
const AS_WX = { clear: { rain: 0, fog: 0, cover: .2 }, overcast: { rain: 0, fog: 0, cover: .95 }, rain: { rain: 1, fog: 0, cover: 1 }, fog: { rain: 0, fog: 1, cover: .6 } };
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = w => Math.round(w * 100) + '%';

export function createSoundTool(o) {
  // o: { box, scape(), startAudio(), probe(), flyTo(x, z), note(text) }
  const T = { st: null, sel: null, as: { time: 'now', wx: 'now' }, place: null, sug: {}, libq: {}, libHits: {}, saveT: null, msg: '', live: false, poll: null, hear: null, drawT: 0 };
  const box = o.box;
  const api = (path, body) => fetch(path, body === undefined ? { cache: 'no-store' } : { method: 'POST', body: JSON.stringify(body) }).then(async r => { const d = await r.json().catch(() => ({ error: 'no answer' })); if (!r.ok || d.error) throw new Error(d.error || r.status); return d; });

  async function refresh() {
    try { T.st = await api('/api/state'); T.live = true; } catch (e) { T.live = false; T.st = null; }
    if (T.live && !Object.keys(T.sug).length) api('/api/libsuggest').then(d => { T.sug = d.rows || {}; draw(true); }).catch(() => {});
    draw(true); watchJob();
  }
  function watchJob() { if (T.st && T.st.job.busy && !T.poll) T.poll = setInterval(async () => { await refresh(); if (!T.st || !T.st.job.busy) { clearInterval(T.poll); T.poll = null; } }, 1500); }
  const say = m => { T.msg = m; draw(true); };

  // what the ambience is told about time and weather while listening in the editor (the editor's own view stays noon and clear)
  function override(P) { if (!P) return P; const t = AS_TIME[T.as.time], w = AS_WX[T.as.wx]; return { ...P, ...(t || {}), ...(w || {}) }; }

  const live = () => { const sc = o.scape(); return sc && sc.ready ? sc : null; };   // the game's ambience, once it has loaded sounds.json
  const layers = () => (live() ? live().layers() : (T.st && T.st.layers) || []);
  const placed = () => (live() ? live().placed() : (T.st && T.st.placed) || []);
  const rowOf = id => T.st && T.st.rows.find(r => r.id === id);
  const cam = () => o.probe() || { x: 0, z: 0 };

  // ---- saving: heard at once, sent to the sheet a moment after the last change
  function saveLayer(L, fields) {
    const sc = o.scape(); const nl = { ...L, ...fields };
    if ('where' in fields) { const pw = parseWhere(fields.where); nl.terms = pw.terms; nl.bad = pw.bad; }
    if (sc) sc.setLayer(L.name, nl);
    queue('layers', L.name, { Layer: L.name, Kind: nl.kind, Sounds: nl.sounds.join(', '), Where: nl.where, 'Volume (dB)': nl.volume, When: nl.when.join(', '), Weather: nl.weather.join(', '), 'Every (s)': nl.every ?? '' });
    draw(true);
  }
  function savePlaced(p, fields, del) {
    const sc = o.scape(); const np = del ? null : { ...p, ...fields };
    if (sc) sc.setPlaced(p.name, np);
    queue('placed', p.name, del ? null : { Place: np.name, Sound: np.sound, X: Math.round(np.x * 10) / 10, Z: Math.round(np.z * 10) / 10, Full: np.full, Gone: np.gone, 'Volume (dB)': np.volume, When: (np.when || ['any']).join(', '), Weather: (np.weather || ['any']).join(', ') });
    if (del && T.sel && T.sel.placed === p.name) T.sel = null;
    draw(true);
  }
  const Q = new Map();
  function queue(tab, key, row) { Q.set(tab + '|' + key, { tab, key, row }); clearTimeout(T.saveT); T.msg = 'saving…'; T.saveT = setTimeout(flush, 900); }
  async function flush() { const all = [...Q.values()]; Q.clear(); let last = '';
    for (const e of all) { try { const d = await api('/api/edit', { tab: e.tab, key: e.key, row: e.row || {}, delete: !e.row }); T.st = d; last = d.saved; } catch (err) { last = 'not saved: ' + err.message; } }
    T.msg = last; draw(true); }

  // ---- trying and keeping
  async function tryIt(id, url, label) { const sc = o.scape(); if (!sc) return say('press Listen first');
    say('loading ' + label + '…'); try { await sc.preview(id, url); say('trying ' + label + ' as ' + id + ' (keep it, or go back to the kept one)'); } catch (e) { say('could not load that: ' + e.message); } }
  async function back(id) { const sc = o.scape(); if (sc) await sc.preview(id, null); say('back to the kept ' + id); }
  async function keepTake(id, file) { say('keeping ' + file + '…'); try { T.st = await api('/api/keep', { id, file }); await afterKeep(id); say('kept ' + file + ' as ' + id); } catch (e) { say('not kept: ' + e.message); } }
  async function keepLib(id, rel, start) { say('keeping ' + rel.split(/[\\/]/).pop() + '…'); try { T.st = await api('/api/libtake', { id, rel, start, keep: true }); await afterKeep(id); say('kept ' + rel.split(/[\\/]/).pop() + ' as ' + id); } catch (e) { say('not kept: ' + e.message); } }
  async function afterKeep(id) { const sc = o.scape(); if (sc) { await sc.preview(id, null); await sc.reload(); } }
  async function make(id) { try { T.st = await api('/api/make', { id, n: 1 }); say('making a take of ' + id + '…'); watchJob(); } catch (e) { say(e.message); } }
  function hearAlone(url, btn) { if (T.hear) { T.hear.pause(); const was = T.hear.src; T.hear = null; if (was.endsWith(url)) { btn.textContent = 'hear alone'; return; } }
    const a = new Audio(url); T.hear = a; btn.textContent = 'stop'; a.onended = () => { btn.textContent = 'hear alone'; T.hear = null; }; a.play().catch(() => {}); }

  // ---- placing by hand: the next click on the ground
  function ground(p) {
    if (!T.place) return false;
    const pl = placed();
    if (T.place.move) { const it = pl.find(x => x.name === T.place.move); if (it) savePlaced(it, { x: p.x, z: p.z }); T.place = null; o.note(); return true; }
    let n = 1; while (pl.some(x => x.name === 'placed_' + n)) n++;
    const snd = T.place.sound, np = { name: 'placed_' + n, sound: snd, x: p.x, z: p.z, full: 4, gone: 40, volume: -6, when: ['any'], weather: ['any'] };
    const sc = o.scape(); if (sc) sc.setPlaced(np.name, np);
    savePlaced(np, {}); T.sel = { placed: np.name }; T.place = null; o.note(); return true;
  }

  // ---- drawing the panel (the "here" strengths are redrawn twice a second; the rest only when something changes)
  function draw(full) {
    if (box.style.display === 'none' && !full) return;
    const sc = o.scape(), P = sc ? override(o.probe()) : null;
    if (!full && box.querySelectorAll('[data-sel]').length !== layers().length) full = true;   // the ambience has just loaded: draw it all
    if (!full) { // just the bars
      for (const el of box.querySelectorAll('[data-w]')) { const L = layers().find(x => x.name === el.dataset.w); const w = L && sc ? sc.weightOf(L) : 0; el.style.width = Math.round(Math.min(1, w) * 46) + 'px'; el.nextElementSibling.textContent = w > 0 ? pct(w) : ''; el.closest('.sl').classList.toggle('dim', !(w > 0)); }
      return;
    }
    const st = T.st; let h = '';
    if (!T.live) {
      h += `<p class="snote">The Sound tool needs the sound tool running on this computer. In the beacon folder run<br><b>python tools\\make_sounds.py</b><br>then open the editor from <b>http://localhost:8790/?edit</b>.</p><div class="sb"><u data-a="retry">check again</u></div>`;
      box.innerHTML = h; wire(); return; }
    const cr = st.key ? '' : ' · no ElevenLabs key';
    h += `<div class="sstat">${st.pulled ? 'sheet pulled ' + st.pulled : 'sheet not pulled'}${cr}${st.job.busy ? ' · making ' + (st.job.done + 1) + ' of ' + st.job.total : ''}<br>${esc(T.msg || '')}</div>`;
    h += `<div class="sb"><u data-a="listen" class="${sc ? 'on' : ''}">${sc ? 'listening' : 'listen'}</u><u data-a="pull">pull sheet</u><u data-a="map" class="tg ${o.mapOn() ? 'on' : ''}">sound map</u>${st.pending ? `<i>${st.pending} edit${st.pending > 1 ? 's' : ''} waiting for the sheet</i>` : ''}</div>`;
    if (!st.writeback) h += `<details class="swb" ${T.wbOpen ? 'open' : ''}><summary><b>Write-back to the sheet is not set up</b> · edits are kept here until it is</summary><div class="sb"><span>1</span><u data-a="wbcopy">copy the script</u></div><div class="sb"><span>2</span><i>in the sheet: Extensions &gt; Apps Script, paste over everything, save</i></div><div class="sb"><span>3</span><i>Deploy &gt; New deployment &gt; Web app · Execute as: Me · Who has access: Anyone</i></div><div class="sb"><span>4</span><input id="sndwb" placeholder="paste the web app address" size="26"><u data-a="wbset">connect</u></div></details>`;
    h += `<div class="sb"><span>hear as</span>${['now', ...TIMES].map(t => `<u data-as-t="${t}" class="${T.as.time === t ? 'on' : ''}">${t}</u>`).join('')}</div>`;
    h += `<div class="sb"><span></span>${['now', ...WXS].map(t => `<u data-as-w="${t}" class="${T.as.wx === t ? 'on' : ''}">${t}</u>`).join('')}</div>`;
    if (st.warnings.length) h += `<details class="swarn"><summary>${st.warnings.length} note${st.warnings.length > 1 ? 's' : ''} from the sheet</summary>${st.warnings.map(w => `<div>${esc(w)}</div>`).join('')}</details>`;
    // the list: layers strongest here first, then the placed sounds by distance
    const Ls = layers().map(L => ({ L, w: sc ? sc.weightOf(L) : 0 })).sort((a, b) => b.w - a.w), solo = sc && sc.soloed;
    h += '<div class="ssec">Layers · strongest here first</div>';
    for (const { L, w } of Ls) h += `<div class="sl ${w > 0 ? '' : 'dim'} ${T.sel && T.sel.layer === L.name ? 'sel' : ''}" data-sel="${esc(L.name)}"><i class="bar" data-w="${esc(L.name)}" style="width:${Math.round(Math.min(1, w) * 46)}px"></i><em>${w > 0 ? pct(w) : ''}</em><b>${esc(L.name)}</b><small>${L.kind}</small><u data-solo="${esc(L.name)}" class="${solo === L.name ? 'on' : ''}">solo</u></div>`;
    const c = cam(), Ps = placed().map(p => ({ p, d: Math.hypot(p.x - c.x, p.z - c.z) })).sort((a, b) => a.d - b.d);
    h += `<div class="ssec">Placed by hand</div>`;
    for (const { p, d } of Ps) h += `<div class="sl ${T.sel && T.sel.placed === p.name ? 'sel' : ''}" data-selp="${esc(p.name)}"><em>${Math.round(d)} m</em><b>${esc(p.name)}</b><small>${esc(p.sound)}</small><u data-solo="${esc(p.name)}" class="${solo === p.name ? 'on' : ''}">solo</u></div>`;
    const loops = st.rows.filter(r => r.type !== 'oneshot');
    h += `<div class="sb">${T.place && !T.place.move ? `<i>click the ground to place ${esc(T.place.sound)} · Esc gives up</i>` : `<u data-a="place">+ place a sound</u><select id="sndplace">${loops.map(r => `<option ${T.lastPlace === r.id ? 'selected' : ''}>${esc(r.id)}</option>`).join('')}</select>`}</div>`;
    // details of the selection
    if (T.sel && T.sel.layer) { const L = layers().find(x => x.name === T.sel.layer); if (L) h += layerHtml(L); }
    if (T.sel && T.sel.placed) { const p = placed().find(x => x.name === T.sel.placed); if (p) h += placedHtml(p, loops); }
    box.innerHTML = h; wire();
  }

  const chips = (key, all, on) => all.map(t => `<u data-${key}="${t}" class="${on.includes(t) ? 'on' : ''}">${t}</u>`).join('');
  function layerHtml(L) {
    const bad = L.bad && L.bad.length ? `<div class="swarn">not understood: ${esc(L.bad.join(', '))}</div>` : '';
    let h = `<div class="ssec">${esc(L.name)} · ${L.kind}</div><table class="sd">
      <tr><td>Where</td><td><input id="sndwhere" value="${esc(L.where)}" size="${Math.max(12, (L.where || '').length + 2)}" spellcheck="false">${bad}</td></tr>
      <tr><td>Volume</td><td><input type="range" id="sndvol" min="-30" max="6" step=".5" value="${L.volume}"><b id="sndvolv">${L.volume} dB</b></td></tr>
      <tr><td>When</td><td>${chips('when', ['any', ...TIMES], L.when)}</td></tr>
      <tr><td>Weather</td><td>${chips('wx', ['any', ...WXS], L.weather)}</td></tr>
      ${L.kind === 'scatter' ? `<tr><td>Every</td><td><input id="sndevery" value="${L.every ?? ''}" size="4"> s</td></tr>` : ''}
      <tr><td>Sounds</td><td><input id="sndsounds" value="${esc(L.sounds.join(', '))}" size="${Math.max(12, L.sounds.join(', ').length + 2)}" spellcheck="false"></td></tr></table>`;
    for (const id of L.sounds) h += soundHtml(id);
    return h;
  }
  function soundHtml(id) {
    const r = rowOf(id), sc = o.scape(); if (!r) return `<div class="ssnd"><b>${esc(id)}</b> is not on the Sounds tab</div>`;
    const trying = sc && sc.previewing(id), len = r.seconds || (r.type === 'oneshot' ? 4 : 30);
    let h = `<div class="ssnd"><div class="sh"><b>${esc(id)}</b><small>${r.type}${r.kept ? ' · kept ' + esc(r.kept.take) : ' · nothing kept yet'}</small></div>`;
    if (trying) h += `<div class="sb"><i>trying something else</i><u data-back="${esc(id)}">back to kept</u></div>`;
    if (r.kept) h += `<div class="sb"><u data-alone="/audio/${esc(id)}.ogg?v=${encodeURIComponent(r.kept.kept)}">hear alone</u></div>`;
    const takes = r.list.filter(t => t.current).slice(0, 6);
    if (takes.length) h += '<div class="sk">takes</div>' + takes.map(t => `<div class="st ${r.kept && r.kept.take === t.file ? 'kept' : ''} ${trying && trying.endsWith(t.url) ? 'try' : ''}"><span>${esc(t.file)}${t.qa && t.qa.flags.length ? ' · ' + esc(t.qa.flags[0].split(':')[0]) : ''}</span><u data-try="${esc(id)}" data-url="${esc(t.url)}" data-label="${esc(t.file)}">try here</u>${r.kept && r.kept.take === t.file ? '<i>kept</i>' : `<u data-keep="${esc(id)}" data-file="${esc(t.file)}">keep</u>`}</div>`).join('');
    h += `<div class="sb"><u data-make="${esc(id)}" ${T.st.job.busy || !T.st.key ? 'class="off"' : ''}>make a take · ${r.cost.toLocaleString()} cr</u></div>`;
    const lib = (T.libHits[id] || T.sug[id] || []).slice(0, 6);
    if (T.st.library) {
      h += `<div class="sk">library${T.libHits[id] ? ' · search' : ' · matches for the prompt'}</div>` + lib.map((f, i) => { const url = `/api/libclip?rel=${encodeURIComponent(f.rel)}&start=0&len=${len}`;
        return `<div class="st ${trying && trying.endsWith(url) ? 'try' : ''}"><span title="${esc(f.rel + (f.desc ? '\n' + f.desc : ''))}">${esc(f.rel.split(/[\\/]/).pop())}${f.secs ? ' · ' + Math.round(f.secs) + ' s' : ''}</span><u data-try="${esc(id)}" data-url="${esc(url)}" data-label="${esc(f.rel.split(/[\\/]/).pop())}">try here</u><u data-libkeep="${esc(id)}" data-rel="${esc(f.rel)}">keep</u></div>`; }).join('')
        + `<div class="sb"><input data-libq="${esc(id)}" value="${esc(T.libq[id] || '')}" placeholder="search the library" size="22" spellcheck="false"><u data-libgo="${esc(id)}">search</u></div>`;
    }
    return h + '</div>';
  }
  function placedHtml(p, loops) {
    return `<div class="ssec">${esc(p.name)} · placed</div><table class="sd">
      <tr><td>Sound</td><td><select id="sndpsound">${loops.map(r => `<option ${r.id === p.sound ? 'selected' : ''}>${esc(r.id)}</option>`).join('')}</select></td></tr>
      <tr><td>Full within</td><td><input type="range" id="sndpfull" min="0" max="60" step="1" value="${p.full}"><b>${p.full} m</b></td></tr>
      <tr><td>Gone by</td><td><input type="range" id="sndpgone" min="5" max="300" step="1" value="${p.gone}"><b>${p.gone} m</b></td></tr>
      <tr><td>Volume</td><td><input type="range" id="sndpvol" min="-30" max="6" step=".5" value="${p.volume}"><b>${p.volume} dB</b></td></tr>
      <tr><td>When</td><td>${chips('pwhen', ['any', ...TIMES], p.when || ['any'])}</td></tr>
      <tr><td>Weather</td><td>${chips('pwx', ['any', ...WXS], p.weather || ['any'])}</td></tr></table>
      <div class="sb"><u data-a="pfly">fly to it</u><u data-a="pmove" class="${T.place && T.place.move ? 'on' : ''}">${T.place && T.place.move ? 'click the ground…' : 'move it'}</u><u data-a="pdel" class="warn">delete</u></div>` + soundHtml(p.sound);
  }
  const toggle = (list, t) => t === 'any' ? ['any'] : (() => { const s = new Set(list.filter(x => x !== 'any')); s.has(t) ? s.delete(t) : s.add(t); return s.size ? [...s] : ['any']; })();

  function wire() {
    const on = (sel, ev, f) => box.querySelectorAll(sel).forEach(el => el.addEventListener(ev, e => f(el, e)));
    on('[data-a]', 'click', async el => { const a = el.dataset.a, sc = o.scape();
      if (a === 'retry') return refresh();
      if (a === 'listen') { o.startAudio(); setTimeout(() => draw(true), 400); return; }
      if (a === 'pull') { say('pulling…'); try { T.st = await api('/api/pull', {}); T.sug = {}; if (sc) await sc.reload(); say('pulled'); refresh(); } catch (e) { say('pull failed: ' + e.message); } return; }
      if (a === 'map') { o.mapToggle(); draw(true); return; }
      if (a === 'wbcopy') { try { const d = await api('/api/writeback'); await navigator.clipboard.writeText(d.script); say('script copied: paste it in the sheet (Extensions > Apps Script)'); } catch (e) { say('could not copy: ' + e.message); } return; }
      if (a === 'wbset') { try { T.st = await api('/api/writeback', { url: box.querySelector('#sndwb').value }); say(T.st.saved); } catch (e) { say(e.message); } return; }
      if (a === 'place') { const s = box.querySelector('#sndplace').value; T.lastPlace = s; T.place = { sound: s }; o.note('Sound: click the ground to put ' + s + ' there'); draw(true); return; }
      const p = T.sel && placed().find(x => x.name === T.sel.placed);
      if (a === 'pfly' && p) o.flyTo(p.x, p.z);
      if (a === 'pmove' && p) { T.place = { move: p.name }; o.note('Sound: click the ground to move ' + p.name); draw(true); }
      if (a === 'pdel' && p) { if (sc) sc.solo(null); savePlaced(p, {}, true); } });
    const wb = box.querySelector('details.swb'); if (wb) wb.addEventListener('toggle', () => { T.wbOpen = wb.open; });
    on('[data-as-t]', 'click', el => { T.as.time = el.dataset.asT; draw(true); });
    on('[data-as-w]', 'click', el => { T.as.wx = el.dataset.asW; draw(true); });
    on('[data-sel]', 'click', (el, e) => { if (e.target.dataset.solo) return; T.sel = { layer: el.dataset.sel }; draw(true); });
    on('[data-selp]', 'click', (el, e) => { if (e.target.dataset.solo) return; T.sel = { placed: el.dataset.selp }; draw(true); });
    on('[data-solo]', 'click', el => { const sc = o.scape(); if (!sc) return say('press Listen first'); sc.solo(sc.soloed === el.dataset.solo ? null : el.dataset.solo); draw(true); });
    const L = T.sel && T.sel.layer && layers().find(x => x.name === T.sel.layer);
    if (L) {
      const w = box.querySelector('#sndwhere'); if (w) w.addEventListener('change', () => saveLayer(L, { where: w.value.trim() }));
      const v = box.querySelector('#sndvol'); if (v) { v.addEventListener('input', () => { box.querySelector('#sndvolv').textContent = v.value + ' dB'; const sc = o.scape(); if (sc) sc.setLayer(L.name, { ...L, volume: +v.value }); }); v.addEventListener('change', () => saveLayer(L, { volume: +v.value })); }
      on('[data-when]', 'click', el => saveLayer(L, { when: toggle(L.when, el.dataset.when) }));
      on('[data-wx]', 'click', el => saveLayer(L, { weather: toggle(L.weather, el.dataset.wx) }));
      const ev = box.querySelector('#sndevery'); if (ev) ev.addEventListener('change', () => saveLayer(L, { every: +ev.value || 10 }));
      const ss = box.querySelector('#sndsounds'); if (ss) ss.addEventListener('change', () => saveLayer(L, { sounds: ss.value.split(',').map(x => x.trim()).filter(Boolean) }));
    }
    const p = T.sel && T.sel.placed && placed().find(x => x.name === T.sel.placed);
    if (p) {
      const ps = box.querySelector('#sndpsound'); if (ps) ps.addEventListener('change', () => savePlaced(p, { sound: ps.value }));
      for (const [id, k, u] of [['#sndpfull', 'full', ' m'], ['#sndpgone', 'gone', ' m'], ['#sndpvol', 'volume', ' dB']]) { const r = box.querySelector(id); if (!r) continue;
        r.addEventListener('input', () => { r.nextElementSibling.textContent = r.value + u; const sc = o.scape(); if (sc) sc.setPlaced(p.name, { ...p, [k]: +r.value }); });
        r.addEventListener('change', () => savePlaced(p, { [k]: +r.value })); }
      on('[data-pwhen]', 'click', el => savePlaced(p, { when: toggle(p.when || ['any'], el.dataset.pwhen) }));
      on('[data-pwx]', 'click', el => savePlaced(p, { weather: toggle(p.weather || ['any'], el.dataset.pwx) }));
    }
    on('[data-try]', 'click', el => tryIt(el.dataset.try, el.dataset.url, el.dataset.label).then(() => draw(true)));
    on('[data-back]', 'click', el => back(el.dataset.back).then(() => draw(true)));
    on('[data-keep]', 'click', el => keepTake(el.dataset.keep, el.dataset.file));
    on('[data-libkeep]', 'click', el => keepLib(el.dataset.libkeep, el.dataset.rel, 0));
    on('[data-make]', 'click', el => { if (!el.classList.contains('off')) make(el.dataset.make); });
    on('[data-alone]', 'click', el => hearAlone(el.dataset.alone, el));
    const libGo = async id => { const q = box.querySelector(`[data-libq="${id}"]`).value; T.libq[id] = q; if (!q.trim()) { delete T.libHits[id]; return draw(true); }
      try { const d = await api('/api/lib?q=' + encodeURIComponent(q) + '&id=' + encodeURIComponent(id)); T.libHits[id] = d.files; } catch (e) { say(e.message); } draw(true); };
    on('[data-libgo]', 'click', el => libGo(el.dataset.libgo));
    on('[data-libq]', 'keydown', (el, e) => { if (e.key === 'Enter') libGo(el.dataset.libq); });
  }

  setInterval(() => { if (box.offsetParent) draw(false); }, 500);
  return {
    open() { refresh(); },
    ground,
    override,
    cancel() { if (T.place) { T.place = null; o.note(); draw(true); return true; } return false; },
    placing: () => !!T.place,
  };
}
