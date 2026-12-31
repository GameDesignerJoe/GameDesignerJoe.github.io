// The wolf's slips that a picture sheep needs drawn for it. A special sheep is built on
// the same rig as every other, so its tail, paws, wolf eyes and scowl come from the
// regular painters. What's left are the head features that sit in the head picture (ears,
// a longer snout, a black nose, fangs), drawn over the head where each sits, and the fur
// patch, drawn on the body. A sheep's pictures share one head and body shape, so the
// places below hold for every special sheep. Positions come from the 1024px masters:
// `at(x, y)` turns a master pixel into sheep units, the units the painters here draw in.
//
// Not shown on a special sheep: the colour shift (a flat picture can't be tinted
// cleanly), which tells.json blocks with notWith "special".

import { WOLF, WOOL } from './palette.js';
import { INK, INK_W, ellipse, inked } from './draw.js';
import { paintWolfEar } from './wolf.js';
import { paintFurPatch } from './sheep.js';

const K = 128 / 772;                                         // units per master px
const at = (x, y) => [(x - 512) * K, -69.5 + (y - 126) * K];
function snout(ctx, skin) {
  // A longer, narrower muzzle reaching past the picture's own, with a black nose.
  const [cx, tip] = [at(510, 0)[0], at(0, 62)[1]];
  const base = at(0, 214)[1];
  const p = new Path2D();
  p.moveTo(cx - 11.5, base); p.lineTo(cx - 8.6, tip + 5); p.quadraticCurveTo(cx - 6, tip - 1, cx, tip - 1);
  p.quadraticCurveTo(cx + 6, tip - 1, cx + 8.6, tip + 5); p.lineTo(cx + 11.5, base); p.closePath();
  inked(ctx, p, skin, INK_W);
  ctx.fillStyle = '#1c1f2b';
  ctx.beginPath(); ctx.ellipse(cx, tip + 4.5, 4.4, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7;
  ctx.beginPath(); ctx.ellipse(cx - 1.4, tip + 3.4, 1.3, 0.8, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
}

function nose(ctx) {
  const [x, y] = at(510, 160);
  ctx.fillStyle = '#1c1f2b'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(x, y, 6.6, 4.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.65;
  ctx.beginPath(); ctx.ellipse(x - 2, y - 1.4, 1.9, 1.1, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
}

function fangs(ctx) {
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  for (const px of [488, 536]) {
    const [x, y] = at(px, 258);
    ctx.beginPath(); ctx.moveTo(x - 2.5, y); ctx.lineTo(x, y + 6.5); ctx.lineTo(x + 2.5, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function ear(ctx, side, f) {
  // a grey pointed ear laid over the picture's round one, pointing out and up
  const [x, y] = at(side < 0 ? 410 : 614, 318);
  ctx.save(); ctx.translate(x, y); ctx.rotate(side * 1.15); ctx.scale(1.5, 1.5);
  paintWolfEar(ctx, f);
  ctx.restore();
}

export function paintHeadSlips(ctx, look, muzzleHex = '#f1cfc0') {
  const t = look.tells || {};
  if (!(t.ears || t.earL || t.earR || t.muzzle || t.nose || t.fang)) return;
  const f = WOLF[look.wolfFur] || WOLF.grey;
  if (t.ears || t.earL) ear(ctx, -1, f);
  if (t.ears || t.earR) ear(ctx, 1, f);
  if (t.muzzle) snout(ctx, muzzleHex);
  if (t.nose) nose(ctx);
  if (t.fang) fangs(ctx);
}

export function paintBodySlips(ctx, look) {
  const t = look.tells || {};
  if (!t.patch) return;
  const f = WOLF[look.wolfFur] || WOLF.grey, wool = WOOL[look.wool] || WOOL.cream;
  ctx.save();
  const body = new Path2D(); ellipse(body, 0, 4, 36, 41);
  ctx.clip(body);                                            // only ever on the fleece
  paintFurPatch(ctx, body, t.patch, f, wool);
  ctx.restore();
}
