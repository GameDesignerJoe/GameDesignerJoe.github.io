// Special sheep: real sheep whose body and head are pictures (assets/special, made by
// tools/build-special.py from art/special-rig) instead of the procedural painters.
// Each is a fixed named breed (a Unicorn is always a Unicorn) that you buy in the
// shop and then meet in the hunt like any other sheep.
//
// They use the same rig as every other sheep: the game's own legs, tail and eyes, a
// wool body, and a head that pivots on the neck, so they trot, turn their heads, blink,
// wag, lie down and sleep exactly alike. Accessories that aren't part of the head or body
// (wings, gills, a helmet rim) are separate pieces that move on their own.
//
// Coordinates: the manifest places every picture on a 512px canvas; `unit` and
// `origin` map that canvas onto the game's sheep units (origin at the sheep's
// centre, 128 units tall), so a special sheep is the same size as every other.

import { NECK, HEAD_SCALE } from './sheep.js';
import { paintHeadSlips, paintBodySlips } from './slips.js';

let manifest = null;
let version = '';
let base = 'assets/special/';   // where the pictures are, relative to the page
const loaded = new Map();      // id -> Map(file -> Image) once every picture is in
const loading = new Map();     // id -> Promise

export function setSpecialManifest(m, v = '', path = 'assets/special/') { manifest = m; version = v; base = path; }
export const specialManifest = () => manifest;
export const specialInfo = (id) => manifest?.sheep?.[id] || null;
export const isSpecial = (look) => !!(look && look.special && manifest?.sheep?.[look.special]);
export const specialReady = (look) => !!(look && loaded.has(look.special));
export const specialIcon = (id) => `${base}${id}/${manifest.sheep[id].icon.file}?v=${version}`;
export const specialEyes = (id) => manifest.sheep[id].eyes;

// Fetch every picture of one special sheep (once). Resolves when they're all in.
export function loadSpecial(id) {
  const sp = manifest?.sheep?.[id];
  if (!sp) return Promise.resolve(null);
  if (loaded.has(id)) return Promise.resolve(loaded.get(id));
  if (loading.has(id)) return loading.get(id);
  const files = [sp.body.file, sp.head.file, ...sp.pieces.map((p) => p.file)];
  const p = Promise.all(files.map((f) => new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok([f, img]);
    img.onerror = () => ok([f, null]);
    img.src = `${base}${id}/${f}?v=${version}`;
  }))).then((pairs) => {
    loading.delete(id);
    const set = new Map(pairs.filter(([, img]) => img));
    if (set.size === files.length) loaded.set(id, set);   // a missing picture keeps the placeholder sheep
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

// Draw one picture. `inHead` draws in the head's own frame (origin at the neck).
function picture(ctx, img, l, inHead, m, t, ph) {
  const r = rect(l);
  if (inHead) { r.x -= NECK.x; r.y -= NECK.y; }
  ctx.save();
  if (m) {
    const s = Math.sin(t * m.speed + ph);
    const cx = r.x + r.w / 2;
    if (m.type === 'bob') ctx.translate(0, s * m.amp);
    else {
      // the two wings (or gills) mirror each other, pivoting where they meet the sheep
      const sign = cx < 0 ? -1 : 1;
      const px = cx < 0 ? r.x + r.w : r.x, py = r.y + r.h / 2;
      ctx.translate(px, py); ctx.rotate(sign * s * m.amp); ctx.translate(-px, -py);
    }
  }
  ctx.drawImage(img, r.x, r.y, r.w, r.h);
  ctx.restore();
}

// Everything a special sheep draws, in the same order the procedural one does.
// `native` supplies the parts the game paints itself: legs(ctx), tail(ctx) and
// eyes(ctx, k) (k = the eye size here relative to a regular sheep's). The caller
// has already moved to the sheep's centre and rotated it.
// pose: { step, headAngle, headPush, eyes, wag, lie, phase, time }
export function drawSpecialSheep(ctx, look, pose, native) {
  const sp = specialInfo(look.special), set = loaded.get(look.special);
  if (!sp || !set) return false;
  const { headAngle = 0, headPush = 0, lie = 0, wag = 0 } = pose;
  const t = pose.time ?? performance.now() / 1000, ph = pose.phase ?? (look.woolSeed || 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (lie < 0.5) native.legs(ctx);
  ctx.save();
  ctx.translate(0, 40); ctx.rotate(wag * 0.35);
  native.tail(ctx);
  ctx.restore();

  const headFrame = (fn) => {
    ctx.save();
    ctx.translate(NECK.x, NECK.y - headPush * 6 + lie * 4);
    ctx.rotate(headAngle);
    const hs = 1 - headPush * 0.06;
    ctx.scale(hs, hs);
    fn();
    ctx.restore();
  };
  const pieces = (layer, attach) => {
    for (const p of sp.pieces) if (p.layer === layer && p.attach === attach) picture(ctx, set.get(p.file), p, attach === 'head', p.motion, t, ph);
  };

  pieces('behind', 'body');
  headFrame(() => pieces('behind', 'head'));
  picture(ctx, set.get(sp.body.file), sp.body, false);
  pieces('front', 'body');
  paintBodySlips(ctx, look);                 // a fur patch shows over any costume
  headFrame(() => {
    picture(ctx, set.get(sp.head.file), sp.head, true);
    pieces('front', 'head');
    ctx.save(); ctx.translate(-NECK.x, -NECK.y); paintHeadSlips(ctx, look, sp.muzzleHex); ctx.restore();
    native.eyes(ctx, sp.eyes.gap / 7.9, sp.eyes.x - NECK.x, sp.eyes.y - NECK.y);
  });
  ctx.restore();
  return true;
}

// Paint the eyes the way a regular sheep's are, sized and placed for a special's head.
// For the cached sprite and the uncached painter alike: (ctx, paintEyes, look, state, k, x, y).
export function paintSpecialEyes(ctx, paintEyes, look, state, k, x, y) {
  ctx.save();
  ctx.translate(x, y + 16 * k);
  ctx.scale(k, k);
  paintEyes(ctx, look, state);
  ctx.restore();
}
