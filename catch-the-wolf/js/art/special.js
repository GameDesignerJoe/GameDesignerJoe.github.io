// Special sheep: sheep drawn from layered pictures (assets/special, made by
// tools/build-special.py from art/special) instead of the procedural painters.
// Each is a fixed named breed (a Unicorn is always a Unicorn) that you buy in the
// shop and then meet in the hunt like any other sheep.
//
// A special sheep is a base picture of the whole sheep plus pieces: some sit behind
// it (wings, gills, a helmet rim) and some in front (hats, horns, a mane). The pieces
// move on their own (wings flap, a mane sways). The picture can't trot or blink, so
// the sheep waddles instead.
//
// Coordinates: the manifest places every picture on a 512px canvas; `unit` and
// `origin` map that canvas onto the game's sheep units (origin at the sheep's
// centre, 128 units tall), so a special sheep is the same size as every other.

import { paintSlips } from './slips.js';

let manifest = null;
let version = '';
let base = 'assets/special/';   // where the pictures are, relative to the page
const SLIP_ROOM = 80;         // extra canvas under a wolf's picture, in stored px
const loaded = new Map();     // id -> { files: Map(file -> Image) } once every picture is in
const loading = new Map();    // id -> Promise

export function setSpecialManifest(m, v = '', path = 'assets/special/') { manifest = m; version = v; base = path; }
export const specialManifest = () => manifest;
export const specialInfo = (id) => manifest?.sheep?.[id] || null;
export const isSpecial = (look) => !!(look && look.special && manifest?.sheep?.[look.special]);
export const specialReady = (id) => loaded.has(id);
export const specialIcon = (id) => `${base}${id}/${manifest.sheep[id].icon.file}?v=${version}`;

// Fetch every picture of one special sheep (once). Resolves when they're all in.
export function loadSpecial(id) {
  const sp = manifest?.sheep?.[id];
  if (!sp) return Promise.resolve(null);
  if (loaded.has(id)) return Promise.resolve(loaded.get(id));
  if (loading.has(id)) return loading.get(id);
  const files = [sp.base, ...sp.behind, ...sp.over].map((l) => l.file);
  const p = Promise.all(files.map((f) => new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok([f, img]);
    img.onerror = () => ok([f, null]);
    img.src = `${base}${id}/${f}?v=${version}`;
  }))).then((pairs) => {
    loading.delete(id);
    const set = { files: new Map(pairs.filter(([, img]) => img)) };
    if (set.files.size === files.length) loaded.set(id, set);   // a missing picture keeps the placeholder sheep
    return loaded.get(id) || null;
  });
  loading.set(id, p);
  return p;
}
export const loadSpecials = (ids) => Promise.all([...new Set(ids)].map(loadSpecial));

// A picture's rectangle in sheep units.
function rect(l) {
  const U = manifest.unit, o = manifest.origin;
  return { x: (l.x - o.x) * U, y: o.yUnit + (l.y - o.y) * U, w: l.w * U, h: l.h * U };
}

// Draw one piece with its own movement. t is seconds; ph desynchronises sheep.
function piece(ctx, img, l, t, ph) {
  const r = rect(l), m = l.motion;
  ctx.save();
  if (m) {
    const s = Math.sin(t * m.speed + ph);
    const cx = r.x + r.w / 2;
    const pivot = m.pivot === 'bottom' ? [cx, r.y + r.h]
      : m.pivot === 'inner' || m.type === 'flap' ? [cx < 0 ? r.x + r.w : r.x, r.y + r.h / 2]
      : [cx, r.y + r.h / 2];
    if (m.type === 'bob') ctx.translate(0, s * m.amp);
    else if (m.type === 'squish') { ctx.translate(cx, r.y + r.h); ctx.scale(1 - s * m.amp * 0.5, 1 + s * m.amp); ctx.translate(-cx, -(r.y + r.h)); }
    else {
      // wings and gills mirror each other; everything else swings the same way
      const sign = m.type === 'flap' && cx < 0 ? -1 : 1;
      ctx.translate(pivot[0], pivot[1]); ctx.rotate(sign * s * m.amp); ctx.translate(-pivot[0], -pivot[1]);
    }
  }
  ctx.drawImage(img, r.x, r.y, r.w, r.h);
  ctx.restore();
}

// The base picture with the wolf's slip painted on, cached per sheep. Drawn in
// stored-canvas pixels; the slips themselves are painted in sheep units.
function wolfBase(look, sp, set) {
  const key = Object.keys(look.tells).sort().map((k) => `${k}=${look.tells[k]}`).join(',');
  if (look._spec && look._specKey === key) return look._spec;
  const N = manifest.canvas, U = manifest.unit, o = manifest.origin;
  // a little taller than the sheep's canvas: a wolf tail trails out behind it
  const c = document.createElement('canvas'); c.width = N; c.height = N + SLIP_ROOM;
  const g = c.getContext('2d');
  const base = set.files.get(sp.base.file);
  g.drawImage(base, sp.base.x, sp.base.y, sp.base.w, sp.base.h);
  // the muzzle's colour, for a longer snout to match
  const px = g.getImageData(Math.round(o.x), Math.round(sp.base.y + 40), 1, 1).data;
  g.save();
  // stored px -> sheep units: x = (px - o.x) * U, y = yUnit + (py - o.y) * U
  g.translate(o.x, o.y - o.yUnit / U);
  g.scale(1 / U, 1 / U);
  paintSlips(g, look, { skin: `rgb(${px[0]},${px[1]},${px[2]})` });
  g.restore();
  look._spec = c; look._specKey = key;
  return c;
}

// Draw the whole special sheep at the origin, in sheep units. Returns false when
// its pictures aren't in yet (the caller then draws a plain placeholder sheep).
export function drawSpecialSheep(ctx, look, pose = {}) {
  const sp = specialInfo(look.special), set = loaded.get(look.special);
  if (!sp || !set) return false;
  const t = (pose.time ?? performance.now() / 1000), ph = pose.phase ?? (look.woolSeed || 0);
  const step = pose.step || 0, wag = pose.wag || 0;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // The picture can't trot: it waddles, rocking with each step and bobbing a little.
  const rock = step * 0.05 + wag * 0.03;
  ctx.rotate(rock);
  ctx.translate(0, -Math.abs(step) * 0.7);
  for (const l of sp.behind) piece(ctx, set.files.get(l.file), l, t, ph);
  if (look.tells && Object.keys(look.tells).length) {
    const c = wolfBase(look, sp, set), r = rect({ x: 0, y: 0, w: manifest.canvas, h: manifest.canvas + SLIP_ROOM });
    ctx.drawImage(c, r.x, r.y, r.w, r.h);
  } else {
    piece(ctx, set.files.get(sp.base.file), sp.base, t, ph);
  }
  for (const l of sp.over) piece(ctx, set.files.get(l.file), l, t, ph);
  ctx.restore();
  return true;
}
