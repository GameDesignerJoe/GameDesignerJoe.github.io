/* Ambience for Welcome to Second Spring: plays audio/sounds.json, which tools/make_sounds.py writes from the
   "Beacon - Sounds & Soundscapes" sheet (see AUDIO.md). Joe designs the layers in the sheet; this only plays them.

   Every layer whose Where, When and Weather fit the spot plays at once, each at its own strength:
     bed      one loop, as loud as the layer's weight
     scatter  a random one of its sounds now and then, somewhere around him
     point    its loop on every placed thing of the "near" kind, louder as he gets close
   and every sound put down by hand (the sheet's Placed tab) plays from its own spot.
   The weights are the same rules as weight() in tools/sounds.html's "Listen to a spot", so the page and the game agree.

   The game hands in a probe() each tick (where he is, what is round him, time, weather) and owns the AudioContext.
   The map editor's Sound tool (soundtool.js) also uses: reload(), setLayer(), setPlaced(), preview(), solo(), weightOf(). */

const ALIAS = { lakeside: 'lake', reeds: 'reed', evergreen: 'cedar' };   // the sheet's words -> the game's country keys
const dB = v => Math.pow(10, v / 20);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ramp = (d, full, gone) => d <= full ? 1 : d >= gone ? 0 : 1 - (d - full) / (gone - full);
const fixTerms = terms => (terms || []).map(t => t.t === 'country' ? { ...t, name: ALIAS[t.name] || t.name } : t);

/* The sheet's Where, read the same way as make_sounds.py's parse_where: terms joined with &. */
export function parseWhere(text) {
  const terms = [], bad = [];
  for (const raw of String(text || 'everywhere').toLowerCase().split('&').map(t => t.trim()).filter(Boolean)) {
    const m = raw.match(/^(.+?)\s+(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$/);
    if (m) { const name = m[1].trim(), a = +m[2], b = +m[3];
      if (name === 'water') terms.push({ t: 'water', full: a, gone: b });
      else if (['paved road', 'dirt road', 'road'].includes(name)) terms.push({ t: 'road', surface: name.includes(' ') ? name.split(' ')[0] : 'any', full: a, gone: b });
      else if (name === 'height') terms.push({ t: 'height', from: a, to: b });
      else if (name.startsWith('near ')) terms.push({ t: 'near', kind: name.slice(5).trim(), full: a, gone: b });
      else bad.push(raw); }
    else if (raw.startsWith('in ')) terms.push({ t: 'district', name: raw.slice(3).trim() });
    else if (raw === 'under trees' || raw === 'canopy') terms.push({ t: 'canopy' });
    else if (raw === 'open sky' || raw === 'open') terms.push({ t: 'open' });
    else if (['everywhere', 'any', 'all'].includes(raw)) terms.push({ t: 'all' });
    else terms.push({ t: 'country', name: raw });
  }
  return { terms: fixTerms(terms), bad };
}

export function createAmbience(opt) {
  const { ctx, out, base = '', version = '' } = opt;
  const T = opt.tuning;   // live CONFIG: ambience, ambDuck, ambDuckMid, ambDuckRelease, ambFog, ambIndoor, ambFade, ambScatter, ambCanopyFull, ambPointReach
  const M = { sounds: {}, layers: [], placed: [], ready: false, held: false, bufs: new Map(), beds: new Map(), points: new Map(), timers: new Map(),
    last: 0, info: [], solo: null, prev: new Map(), P: null, dbg: { beds: [], points: [], shots: [] } };

  // the bus: every layer -> duck/indoor gain -> vocal dip -> fog/indoor low-pass -> master -> the game's out (which carries mute)
  const bus = ctx.createGain(), dip = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), master = ctx.createGain();
  dip.type = 'peaking'; dip.frequency.value = 1500; dip.Q.value = .8; dip.gain.value = 0;
  lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = .5;
  master.gain.value = 0; bus.connect(dip).connect(lp).connect(master).connect(out);
  const set = (p, v, tc) => p.setTargetAtTime(v, ctx.currentTime, tc);

  function load(j) {   // a fresh sounds.json: layers swap at once; a sound kept anew is fetched again and its loops restart
    const old = M.sounds; M.sounds = j.sounds || {};
    M.layers = (j.layers || []).map(L => ({ ...L, terms: fixTerms(L.terms) }));
    M.placed = j.placed || [];
    for (const [id, s] of Object.entries(M.sounds)) if (old[id] && old[id].kept !== s.kept) forget(id);
    for (const id of Object.keys(old)) if (!M.sounds[id]) forget(id);
    M.ready = true;
  }
  const fetchJson = () => fetch(base + 'audio/sounds.json?v=' + encodeURIComponent(version) + '&t=' + Date.now(), { cache: 'no-cache' }).then(r => r.ok ? r.json() : null);
  fetchJson().then(j => { if (j) load(j); }).catch(() => {});

  function forget(id) {   // drop a sound's decoded copy and stop anything playing it, so the next tick starts it fresh
    M.bufs.delete(id);
    for (const [k, n] of M.beds) if (n.id === id) { stop(n); M.beds.delete(k); }
    for (const [k, n] of M.points) if (n.id === id) { stop(n); M.points.delete(k); }
  }
  function buffer(id) {   // decoded once, kept while in use; null until it has arrived. A preview (the editor trying a take) wins
    const pv = M.prev.get(id); if (pv) return pv.buf;
    const s = M.sounds[id]; if (!s) return null;
    let b = M.bufs.get(id);
    if (!b) { b = { buf: null, used: performance.now() }; M.bufs.set(id, b);
      fetch(base + s.file + '?v=' + encodeURIComponent(s.kept || '')).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(d => { b.buf = d; }).catch(() => { b.failed = true; }); }
    b.used = performance.now(); return b.buf;
  }
  const known = id => !!(M.sounds[id] || M.prev.has(id));

  function timeW(P, list) {   // dawn and dusk are the twilight either side of the day, day is everything not night
    const night = clamp(P.night, 0, 1), tw = 4 * night * (1 - night), am = P.hour < 12;
    const w = { day: 1 - night, night, dawn: am ? tw : 0, dusk: am ? 0 : tw, any: 1 };
    let s = 0; for (const t of list) s += w[t] ?? 0; return clamp(s, 0, 1);
  }
  function wxW(P, list) {
    const rain = clamp(P.rain, 0, 1), fog = clamp(P.fog, 0, 1), over = clamp((P.cover - .55) / .3, 0, 1) * (1 - rain) * (1 - fog);
    const w = { rain, fog, overcast: over, clear: clamp(1 - rain - fog - over, 0, 1), any: 1 };
    let s = 0; for (const t of list) s += w[t] ?? 0; return clamp(s, 0, 1);
  }
  function weight(L, P, noSolo) {
    if (!noSolo && M.solo && L.name !== M.solo) return 0;
    let w = timeW(P, L.when || ['any']) * wxW(P, L.weather || ['any']); if (!w) return 0;
    for (const t of L.terms || []) {
      if (t.t === 'country') w *= P.country === t.name ? 1 : 0;
      else if (t.t === 'district') w *= (P.district || '').toLowerCase() === t.name ? 1 : 0;
      else if (t.t === 'canopy') w *= P.canopy;
      else if (t.t === 'open') w *= 1 - P.canopy;
      else if (t.t === 'water') w *= ramp(P.water, t.full, t.gone);
      else if (t.t === 'road') w *= ramp(t.surface === 'dirt' ? P.dirt : t.surface === 'paved' ? P.paved : Math.min(P.dirt, P.paved), t.full, t.gone);
      else if (t.t === 'near') w *= ramp(P.near(t.kind, t.gone), t.full, t.gone * T.ambPointReach);   // a point layer is placed per thing below; this is for a bed that asks "near x"
      else if (t.t === 'height') w *= P.height >= t.from && P.height <= t.to ? 1 : 0;
      if (!w) return 0;
    }
    return w;
  }

  function loopOn(id, panned) {
    const b = buffer(id); if (!b) return null;
    const g = ctx.createGain(); g.gain.value = 0;
    const pan = panned && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) g.connect(pan).connect(bus); else g.connect(bus);
    const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.connect(g); src.start(0, Math.random() * b.duration);
    return { g, src, pan, id, zero: 0 };
  }
  function stop(n) { try { n.src.stop(); } catch (e) {} n.g.disconnect(); if (n.pan) n.pan.disconnect(); }

  function scatterTick(L, w, P) {   // one random sound from the list, placed 15-60 m round him, panned to where it is against the camera
    const ok = L.sounds.filter(known); if (!ok.length) return;
    const id = ok[(Math.random() * ok.length) | 0], b = buffer(id); if (!b) return;
    const a = Math.random() * Math.PI * 2, d = 15 + Math.random() * 45, dx = Math.cos(a), dz = Math.sin(a);
    const src = ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = 1 + (Math.random() - .5) * .12;
    const g = ctx.createGain(); g.gain.value = dB(L.volume - Math.random() * 6) * w * (15 / d) ** .5;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = clamp(dx * P.rx + dz * P.rz, -1, 1) * .85; src.connect(g).connect(pan).connect(bus); } else src.connect(g).connect(bus);
    src.start(); src.onended = () => { g.disconnect(); if (pan) pan.disconnect(); };
    M.dbg.shots.push({ name: L.name, id, x: P.x + dx * d, z: P.z + dz * d, t: performance.now(), len: b.duration });   // for the debug sound map
    if (M.dbg.shots.length > 24) M.dbg.shots.shift();
  }

  // one loop on a spot in the world: louder as he nears it, panned to where it is
  function spot(key, name, id, x, z, base, full, gone, vol, P, fade, info) {
    const d = Math.hypot(x - P.x, z - P.z), w = base * ramp(d, full, gone);
    let n = M.points.get(key);
    if (w > .002 && !n) { n = loopOn(id, true); if (n) M.points.set(key, n); }
    if (!n) return;
    n.seen = true; set(n.g.gain, dB(vol) * w, fade / 2);
    if (n.pan && d > .5) set(n.pan.pan, clamp(((x - P.x) * P.rx + (z - P.z) * P.rz) / d, -1, 1) * clamp(d / 12, 0, .9), .15);
    if (w > .002) { n.zero = 0; info.push([name, w]); M.dbg.points.push({ name, id, x, z, w, reach: gone, full }); }
    else if (!n.zero) n.zero = performance.now();
  }

  function tick(P) {   // P from the game's probe(); the game calls it about five times a second
    if (!M.ready) return;
    const now = performance.now(); if (now - M.last < 100) return; M.last = now; M.P = P;
    const fade = Math.max(.1, T.ambFade) / 3;   // setTargetAtTime reaches ~95% in 3 time constants
    // the bus: master, under the songs, indoors, in fog
    const song = !!P.song, ind = clamp(P.indoors, 0, 1);
    set(master.gain, M.held ? 0 : T.ambience, M.held ? .1 : .5);
    set(bus.gain, dB((song ? T.ambDuck : 0) + T.ambIndoor * ind), song ? .4 : Math.max(.1, T.ambDuckRelease) / 3);
    set(dip.gain, song ? T.ambDuckMid : 0, .4);
    set(lp.frequency, Math.min(20000 + (T.ambFog - 20000) * clamp(P.fog, 0, 1), 20000 + (1800 - 20000) * ind), .6);
    const info = []; M.dbg.beds = []; M.dbg.points = [];
    for (const n of M.points.values()) n.seen = false;
    for (const L of M.layers) {
      if (L.kind === 'point') {   // its loop on each placed thing of the kind
        const near = L.terms.find(t => t.t === 'near'), id = L.sounds[0]; if (!near || !id || !known(id)) continue;
        const base = weight({ ...L, terms: L.terms.filter(t => t !== near) }, P), reach = near.gone * T.ambPointReach;
        for (const pl of P.places(near.kind, reach + 30)) spot(L.name + '@' + pl.i, L.name, id, pl.x, pl.z, base, near.full, reach, L.volume, P, fade, info);
        continue;
      }
      const w = weight(L, P);
      if (L.kind === 'scatter') {
        let tm = M.timers.get(L.name); if (tm == null) { tm = now + 800 + Math.random() * 3000; M.timers.set(L.name, tm); }
        if (w > .02) info.push([L.name, w]);
        if (now >= tm) { const dawn = timeW(P, ['dawn']) > .3 ? 2 : 1;
          if (w > .02) scatterTick(L, w, P);
          M.timers.set(L.name, now + 1000 * (L.every || 10) * (.5 + Math.random()) / (Math.max(.05, T.ambScatter) * dawn)); }
        if (w > .02) for (const id of L.sounds) if (known(id)) buffer(id);   // keep its sounds fetched while it can play
        continue;
      }
      const id = L.sounds[0]; if (!id || !known(id)) continue;
      let n = M.beds.get(L.name);
      if (n && n.id !== id) { stop(n); M.beds.delete(L.name); n = null; }   // the layer was given another sound
      if (w > .002 && !n) { n = loopOn(id, false); if (n) M.beds.set(L.name, n); }
      if (n) { set(n.g.gain, dB(L.volume) * w, fade);
        if (w > .002) { n.zero = 0; info.push([L.name, w]); M.dbg.beds.push({ name: L.name, id, w, vol: L.volume, where: L.where }); }
        else if (!n.zero) n.zero = now; else if (now - n.zero > 30000) { stop(n); M.beds.delete(L.name); } }
    }
    for (const p of M.placed) {   // sounds put down by hand in the editor
      if (!p.sound || !known(p.sound) || (M.solo && M.solo !== p.name)) continue;
      const base = timeW(P, p.when || ['any']) * wxW(P, p.weather || ['any']);
      spot('placed:' + p.name, p.name, p.sound, p.x, p.z, base, p.full ?? 4, (p.gone ?? 40) * T.ambPointReach, p.volume ?? -6, P, fade, info);
    }
    for (const [key, n] of M.points) {   // anything no longer near (or deleted) fades, then is let go
      if (!n.seen) { set(n.g.gain, 0, fade / 2); if (!n.zero) n.zero = now; }
      if (n.zero && now - n.zero > 20000) { stop(n); M.points.delete(key); }
    }
    for (const [k, n] of M.beds) if (!M.layers.some(L => L.name === k)) { set(n.g.gain, 0, fade); if (!n.zero) n.zero = now; else if (now - n.zero > 5000) { stop(n); M.beds.delete(k); } }
    M.info = info;
    for (const [k, b] of M.bufs) if (now - b.used > 60000 && ![...M.beds.values(), ...M.points.values()].some(n => n.src.buffer === b.buf)) M.bufs.delete(k);   // forget what has not been needed for a minute
  }

  return {
    tick,
    hold(on) { M.held = !!on; set(master.gain, on ? 0 : T.ambience, .1); },   // the pause menu: silent, and everything picks up where it was
    playing: () => M.info.slice().sort((a, b) => b[1] - a[1]),                 // [layer, weight] now sounding, loudest first (for the debug read-out)
    debug: () => ({ beds: M.dbg.beds, points: M.dbg.points, shots: M.dbg.shots.filter(s => performance.now() - s.t < 6000),   // what the sound map draws
      scatters: M.layers.filter(L => L.kind === 'scatter').map(L => ({ name: L.name, sounds: L.sounds, next: Math.max(0, ((M.timers.get(L.name) || 0) - performance.now()) / 1000) })) }),
    get ready() { return M.ready; },
    // ---- for the map editor's Sound tool ----
    layers: () => M.layers, placed: () => M.placed, sounds: () => M.sounds,
    weightOf: L => M.P ? weight(L, M.P, true) : 0,                 // how strongly a layer fits where the camera is (solo ignored)
    reload: () => fetchJson().then(j => { if (j) load(j); return !!j; }),
    setLayer(name, L) { const i = M.layers.findIndex(x => x.name === name), v = L && { ...L, terms: fixTerms(L.terms) };   // a live change before the sheet has it
      if (i < 0 && v) M.layers.push(v); else if (v) M.layers[i] = v; else if (i >= 0) M.layers.splice(i, 1); },
    setPlaced(name, p) { const i = M.placed.findIndex(x => x.name === name);
      if (i < 0 && p) M.placed.push(p); else if (p) M.placed[i] = p; else if (i >= 0) M.placed.splice(i, 1); },
    solo(name) { M.solo = name || null; },
    get soloed() { return M.solo; },
    /* hear a take or a library clip in place of a sound, in the real mix; url null puts the kept one back */
    preview(id, url) {
      if (!url) { if (M.prev.delete(id)) forget(id); return Promise.resolve(true); }
      return fetch(url).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(buf => { forget(id); M.prev.set(id, { buf, url }); return true; });
    },
    previewing: id => M.prev.has(id) ? M.prev.get(id).url : null,
    clearPreviews() { for (const id of [...M.prev.keys()]) { M.prev.delete(id); forget(id); } },
  };
}
