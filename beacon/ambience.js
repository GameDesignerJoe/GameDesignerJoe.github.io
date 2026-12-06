/* Ambience for Welcome to Second Spring: plays audio/sounds.json, which tools/make_sounds.py writes from the
   "Beacon - Sounds & Soundscapes" sheet (see AUDIO.md). Joe designs the layers in the sheet; this only plays them.

   Every layer whose Where, When and Weather fit the spot plays at once, each at its own strength:
     bed      one loop, as loud as the layer's weight
     scatter  a random one of its sounds now and then, somewhere around him
     point    its loop on every placed thing of the "near" kind, louder as he gets close
   The weights are the same rules as weight() in tools/sounds.html's "Listen to a spot", so the page and the game agree.

   The game hands in a probe() each tick (where he is, what is round him, time, weather) and owns the AudioContext. */

const ALIAS = { lakeside: 'lake', reeds: 'reed', evergreen: 'cedar' };   // the sheet's words -> the game's country keys
const dB = v => Math.pow(10, v / 20);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ramp = (d, full, gone) => d <= full ? 1 : d >= gone ? 0 : 1 - (d - full) / (gone - full);

export function createAmbience(opt) {
  const { ctx, out, base = '', version = '' } = opt;
  const T = opt.tuning;   // live CONFIG: ambience, ambDuck, ambDuckMid, ambDuckRelease, ambFog, ambIndoor, ambFade, ambScatter, ambCanopyFull, ambPointReach
  const M = { sounds: {}, layers: [], ready: false, held: false, bufs: new Map(), beds: new Map(), points: new Map(), timers: new Map(), last: 0, info: [], dbg: { beds: [], points: [], shots: [] } };

  // the bus: every layer -> duck/indoor gain -> vocal dip -> fog/indoor low-pass -> master -> the game's out (which carries mute)
  const bus = ctx.createGain(), dip = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), master = ctx.createGain();
  dip.type = 'peaking'; dip.frequency.value = 1500; dip.Q.value = .8; dip.gain.value = 0;
  lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = .5;
  master.gain.value = 0; bus.connect(dip).connect(lp).connect(master).connect(out);
  const set = (p, v, tc) => p.setTargetAtTime(v, ctx.currentTime, tc);

  fetch(base + 'audio/sounds.json?v=' + encodeURIComponent(version), { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j) return; M.sounds = j.sounds || {}; M.layers = (j.layers || []).map(L => ({ ...L, terms: (L.terms || []).map(t => t.t === 'country' ? { ...t, name: ALIAS[t.name] || t.name } : t) }));
    M.ready = true; }).catch(() => {});

  function buffer(id) {   // decoded once, kept while in use; null until it has arrived
    const s = M.sounds[id]; if (!s) return null;
    let b = M.bufs.get(id);
    if (!b) { b = { buf: null, used: performance.now() }; M.bufs.set(id, b);
      fetch(base + s.file + '?v=' + encodeURIComponent(s.kept || '')).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(d => { b.buf = d; }).catch(() => { b.failed = true; }); }
    b.used = performance.now(); return b.buf;
  }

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
  function weight(L, P) {
    let w = timeW(P, L.when || ['any']) * wxW(P, L.weather || ['any']); if (!w) return 0;
    for (const t of L.terms) {
      if (t.t === 'country') w *= P.country === t.name ? 1 : 0;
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

  function bedOn(L, id) {
    const b = buffer(id); if (!b) return null;
    const g = ctx.createGain(); g.gain.value = 0; g.connect(bus);
    const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.connect(g); src.start(0, Math.random() * b.duration);
    return { g, src, zero: 0 };
  }
  function stop(n) { try { n.src.stop(); } catch (e) {} n.g.disconnect(); }

  function scatterTick(L, w, P) {   // one random sound from the list, placed 15-60 m round him, panned to where it is against the camera
    const ok = L.sounds.filter(id => M.sounds[id]); if (!ok.length) return;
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

  function tick(P) {   // P from the game's probe(); call every frame, it does the work a few times a second
    if (!M.ready) return;
    const now = performance.now(); if (now - M.last < 100) return; M.last = now;   // the game calls it about five times a second
    const fade = Math.max(.1, T.ambFade) / 3;   // setTargetAtTime reaches ~95% in 3 time constants
    // the bus: master, under the songs, indoors, in fog
    const song = !!P.song, ind = clamp(P.indoors, 0, 1);
    set(master.gain, M.held ? 0 : T.ambience, M.held ? .1 : .5);
    set(bus.gain, dB((song ? T.ambDuck : 0) + T.ambIndoor * ind), song ? .4 : Math.max(.1, T.ambDuckRelease) / 3);
    set(dip.gain, song ? T.ambDuckMid : 0, .4);
    set(lp.frequency, Math.min(20000 + (T.ambFog - 20000) * clamp(P.fog, 0, 1), 20000 + (1800 - 20000) * ind), .6);
    const live = new Set(), info = []; M.dbg.beds = []; M.dbg.points = [];
    for (const L of M.layers) {
      if (L.kind === 'point') { pointLayer(L, P, fade, live, info); continue; }
      const w = weight(L, P);
      if (L.kind === 'scatter') {
        let tm = M.timers.get(L.name); if (tm == null) { tm = now + 800 + Math.random() * 3000; M.timers.set(L.name, tm); }
        if (w > 0.02) info.push([L.name, w]);
        if (now >= tm) { const dawn = timeW(P, ['dawn']) > .3 ? 2 : 1;
          if (w > .02) scatterTick(L, w, P);
          M.timers.set(L.name, now + 1000 * (L.every || 10) * (.5 + Math.random()) / (Math.max(.05, T.ambScatter) * dawn)); }
        if (w > .02) for (const id of L.sounds) buffer(id);   // keep its sounds fetched while it can play
        continue;
      }
      const id = L.sounds[0]; if (!id || !M.sounds[id]) continue;
      let n = M.beds.get(L.name);
      if (w > .002 && !n) { n = bedOn(L, id); if (n) M.beds.set(L.name, n); }
      if (n) { set(n.g.gain, dB(L.volume) * w, fade); live.add(L.name); if (w > .002) { n.zero = 0; info.push([L.name, w]); M.dbg.beds.push({ name: L.name, id, w, vol: L.volume, where: L.where }); } else if (!n.zero) n.zero = now; else if (now - n.zero > 30000) { stop(n); M.beds.delete(L.name); } }
    }
    M.info = info;
    for (const [k, b] of M.bufs) if (now - b.used > 60000 && ![...M.beds.values(), ...M.points.values()].some(n => n.src.buffer === b.buf)) M.bufs.delete(k);   // forget what has not been needed for a minute
  }

  function pointLayer(L, P, fade, live, info) {   // its loop on each placed thing of the kind, panned and faded by distance
    const near = L.terms.find(t => t.t === 'near'); if (!near) return;
    const id = L.sounds[0]; if (!id || !M.sounds[id]) return;
    const others = L.terms.filter(t => t !== near), base = weight({ ...L, terms: others }, P);
    const reach = near.gone * T.ambPointReach;
    for (const pl of P.places(near.kind, reach + 30)) {
      const key = L.name + '@' + pl.i, d = Math.hypot(pl.x - P.x, pl.z - P.z), w = base * ramp(d, near.full, reach);
      let n = M.points.get(key);
      if (w > .002 && !n) { n = bedOn(L, id); if (n) { n.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (n.pan) { n.g.disconnect(); n.g.connect(n.pan).connect(bus); } M.points.set(key, n); } }
      if (!n) continue;
      set(n.g.gain, dB(L.volume) * w, fade / 2);
      if (n.pan && d > .5) set(n.pan.pan, clamp(((pl.x - P.x) * P.rx + (pl.z - P.z) * P.rz) / d, -1, 1) * clamp(d / 12, 0, .9), .15);
      if (w > .002) { n.zero = 0; info.push([L.name, w]); M.dbg.points.push({ name: L.name, id, x: pl.x, z: pl.z, w, reach, full: near.full }); } else if (!n.zero) n.zero = performance.now(); else if (performance.now() - n.zero > 20000) { stop(n); M.points.delete(key); }
    }
    for (const [key, n] of M.points) if (key.startsWith(L.name + '@') && !P.places(near.kind, reach + 30).some(pl => key === L.name + '@' + pl.i)) { set(n.g.gain, 0, fade / 2); if (!n.zero) n.zero = performance.now(); else if (performance.now() - n.zero > 20000) { stop(n); M.points.delete(key); } }
  }

  return {
    tick,
    hold(on) { M.held = !!on; set(master.gain, on ? 0 : T.ambience, .1); },   // the pause menu: silent, and everything picks up where it was
    playing: () => M.info.slice().sort((a, b) => b[1] - a[1]),                 // [layer, weight] now sounding, loudest first (for the debug read-out)
    debug: () => ({ beds: M.dbg.beds, points: M.dbg.points, shots: M.dbg.shots.filter(s => performance.now() - s.t < 6000),   // what the sound map draws
      scatters: M.layers.filter(L => L.kind === 'scatter').map(L => ({ name: L.name, sounds: L.sounds, next: Math.max(0, ((M.timers.get(L.name) || 0) - performance.now()) / 1000) })) }),
    get ready() { return M.ready; },
  };
}
