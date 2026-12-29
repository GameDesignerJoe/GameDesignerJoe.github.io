/* sound.js — the shared sound player for GameDesignerJoe games.            SOUND_JS_VERSION 1
   Made by the Audio Builder (audio-builder/). Each game keeps its own copy next to its index.html, so a game never
   breaks because another changed; the builder says when a copy is older than this one.

   A game's sounds are listed in <game>/audio/audio.json (see audio-builder/FORMAT.md). The game only ever names a
   sound by its id; which file plays, how loud, and through which channel all come from that list, so a sound can
   be regenerated, swapped or rebalanced in the builder without touching the game's code.

     <script src="sound.js"></script>
     Sound.init({ game: 'doomsday' });           // loads audio/audio.json; audio starts on the first tap or key
     Sound.play('ui.tap');                       // a one-shot (a random variant, if it has several)
     Sound.loop('amb.bunker');  Sound.stop('amb.bunker', 2);   // a loop, and stopping it with a 2 s fade
     Sound.music('music.build');                 // crossfades to this track (null stops the music)
     Sound.say('vo.alert');                      // voice: music and ambience duck under it
     Sound.setVolume('music', .5); Sound.muted(true);   // the player's own settings, remembered on the device

   A sound with no file yet is silent, so code can call ids before their sounds exist. */
(function () {
  const VERSION = 1;
  const KINDS = { ui: 'ui', sfx: 'sfx', amb: 'amb', music: 'music', vo: 'vo' };          // kind -> channel (bus)
  const TARGET = { ui: -20, sfx: -18, amb: -26, music: -18, vo: -17 };                   // loudness each kind is evened to (LUFS-ish)
  const dB = v => Math.pow(10, (v || 0) / 20);
  const S = window.Sound = { version: VERSION, list: null, ready: false };
  let ctx = null, master, buses = {}, base = 'audio/', key = 'sound', prefs = { muted: false, vol: {} };
  const bufs = new Map(), loops = new Map(), last = new Map(), byId = new Map();
  let music = null, duckN = 0, pending = [];

  function loadPrefs() { try { Object.assign(prefs, JSON.parse(localStorage.getItem(key) || '{}')); } catch (e) {} }
  function savePrefs() { try { localStorage.setItem(key, JSON.stringify(prefs)); } catch (e) {} }

  S.init = async function (o = {}) {
    base = (o.base || 'audio/').replace(/\/?$/, '/'); key = 'sound.' + (o.game || location.pathname); loadPrefs();
    if (o.resolve) S.resolve = o.resolve;   // the builder: (sound, file) -> a URL or a Promise of the file's bytes
    if (o.list) S.use(o.list);
    else try {
      const r = await fetch(base + 'audio.json?v=' + (o.version || Date.now()), { cache: 'no-cache' });
      if (r.ok) S.use(await r.json());
    } catch (e) { /* no list: every call stays silent */ }
    const unlock = () => { start(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : ctx.resume(); });
    return S;
  };
  S.use = function (list) {   // a fresh audio.json (the builder calls this when it changes something)
    const old = S.list; S.list = list; byId.clear();
    for (const s of list.sounds || []) byId.set(s.id, s);
    if (old) for (const s of list.sounds || []) { const o = (old.sounds || []).find(x => x.id === s.id); if (o && (JSON.stringify(o.files) !== JSON.stringify(s.files) || o.made !== s.made)) forget(s.id); }
    S.ready = true; if (ctx) mix();
  };

  function start() {
    if (ctx) return;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ctx = new C(); master = ctx.createGain(); master.connect(ctx.destination);
    for (const b of ['music', 'sfx', 'amb', 'ui', 'vo']) {
      const g = ctx.createGain(), d = ctx.createGain(), f = ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 10; g.connect(d).connect(f).connect(master); buses[b] = { g, d, f };
    }
    mix(); for (const p of pending.splice(0)) p();
  }
  function mix() {   // the builder's mix (audio.json) times the player's own settings
    if (!ctx) return;
    const m = (S.list && S.list.mix) || {}, bv = m.buses || {}, lc = m.lowcut || {};
    master.gain.setTargetAtTime(prefs.muted ? 0 : (m.master ?? 1) * (prefs.vol.master ?? 1), ctx.currentTime, .05);
    for (const [b, n] of Object.entries(buses)) {
      n.g.gain.setTargetAtTime((bv[b] ?? 1) * curve(prefs.vol[b] ?? 1), ctx.currentTime, .05);
      n.f.frequency.value = lc[b] || 10;
    }
  }
  const curve = v => Math.max(0, Math.min(1, v)) ** 2;   // a settings slider to a volume: halfway sounds about half as loud
  const busOf = s => buses[KINDS[s.kind] || 'sfx'];
  const gainOf = s => dB((s.gain || 0) + (s.norm || 0));

  function forget(id) { for (const k of [...bufs.keys()]) if (k.startsWith(id + '|')) bufs.delete(k); }
  function buffer(s, file) {   // decoded once; a missing file is remembered as missing
    const k = s.id + '|' + file; if (bufs.has(k)) return bufs.get(k);
    const src = S.resolve ? S.resolve(s, file) : base + file + '?v=' + encodeURIComponent(s.made || '');
    const p = (typeof src === 'string' ? fetch(src).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }) : Promise.resolve(src))
      .then(a => { if (!a) throw 0; return ctx.decodeAudioData(a.slice ? a.slice(0) : a); }).then(b => { trimPad(b); return b; }).catch(() => null);
    bufs.set(k, p); return p;
  }
  function trimPad(b) {   // where the sound really starts and ends (encoders pad a few ms of silence), so loops meet without a gap
    const d = b.getChannelData(0), n = d.length, lim = Math.min(n >> 2, Math.round(b.sampleRate * .08)), th = 1e-4;
    let a = 0; while (a < lim && Math.abs(d[a]) < th) a++;
    let z = n - 1; while (z > n - lim && Math.abs(d[z]) < th) z--;
    b._a = a / b.sampleRate; b._z = (z + 1) / b.sampleRate;
  }
  const pick = s => { const f = s.files || []; return f.length ? f[(Math.random() * f.length) | 0] : null; };
  function later(fn) { if (ctx) fn(); else pending.push(fn); }

  S.has = id => { const s = byId.get(id); return !!(s && s.files && s.files.length); };
  S.play = function (id, o = {}) {
    const s = byId.get(id); if (!s || !s.files || !s.files.length) return null;
    const now = performance.now(); if (now - (last.get(id) || 0) < (s.gap ?? 60)) return null; last.set(id, now);   // no machine-gunning
    if (!ctx) return null;
    const file = pick(s), out = { stop() { this.dead = true; try { this.src && this.src.stop(); } catch (e) {} } };
    buffer(s, file).then(b => {
      if (!b || out.dead) return;
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = b; src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - .5) * 2 * (s.jitter ?? (s.kind === 'sfx' || s.kind === 'ui' ? .04 : 0)));
      g.gain.value = gainOf(s) * (o.volume ?? 1);
      let n = g; if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); n = p; }
      src.connect(g); n.connect(busOf(s).g); src.start(0, b._a || 0); out.src = src;
      if (s.kind === 'vo') { duck(1); src.onended = () => duck(-1); }
    });
    return out;
  };
  S.cue = S.play;
  S.loop = function (id, o = {}) {   // starts a loop if it isn't running; fades in over o.fade seconds
    const s = byId.get(id); if (!s || !s.files || !s.files.length) return;
    if (loops.has(id)) { const L = loops.get(id); if (L.g && ctx) L.g.gain.setTargetAtTime(gainOf(s) * (o.volume ?? 1), ctx.currentTime, (o.fade ?? 1) / 3); return; }
    loops.set(id, { g: null, src: null });
    later(() => buffer(s, pick(s)).then(b => {
      const L = loops.get(id); if (!b || !L || L.dead) { if (L && !L.g) loops.delete(id); return; }
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = b; src.loop = true; src.loopStart = b._a || 0; src.loopEnd = b._z || b.duration;
      g.gain.value = 0; g.gain.setTargetAtTime(gainOf(s) * (o.volume ?? 1), ctx.currentTime, (o.fade ?? 1) / 3);
      src.connect(g).connect(busOf(s).g); src.start(0, (b._a || 0) + (o.random === false ? 0 : Math.random() * (src.loopEnd - src.loopStart)));
      L.g = g; L.src = src;
    }));
  };
  S.stop = function (id, fade = .5) {
    const L = loops.get(id); if (!L) return; loops.delete(id); L.dead = true;
    if (L.g) { L.g.gain.setTargetAtTime(0, ctx.currentTime, Math.max(.01, fade) / 3); setTimeout(() => { try { L.src.stop(); } catch (e) {} }, fade * 1000 + 200); }
  };
  S.stopAll = function (fade = .5) { for (const id of [...loops.keys()]) S.stop(id, fade); S.music(null, fade); };
  S.music = function (id, fade = 2) {   // one music track at a time, crossfaded
    if (music === id) return;
    if (music) S.stop(music, fade);
    music = id || null; if (id) S.loop(id, { fade, random: false });
  };
  S.say = function (id, o) { return S.play(id, o); };
  function duck(n) {   // voice playing: music and ambience step down by the mix's duck amounts
    if (!ctx) return; duckN = Math.max(0, duckN + n);
    const dk = (S.list && S.list.mix && S.list.mix.duck) || {};
    for (const b of ['music', 'amb']) buses[b].d.gain.setTargetAtTime(duckN ? dB(dk[b] ?? -8) : 1, ctx.currentTime, duckN ? .08 : .6);
  }

  // the player's own settings (a game can put these on its settings screen)
  S.setVolume = (bus, v) => { prefs.vol[bus] = v; savePrefs(); mix(); };
  S.volume = bus => prefs.vol[bus] ?? 1;
  S.muted = on => { if (on !== undefined) { prefs.muted = !!on; savePrefs(); mix(); } return prefs.muted; };
  S.target = TARGET; S.kinds = KINDS;
  S.start = () => { start(); if (ctx && ctx.state === 'suspended') ctx.resume(); };   // the builder: start sound from a click
  S.forget = id => forget(id);
  S.playing = id => loops.has(id) || music === id;
  S.context = () => ctx;
})();
