// The wolf's slips, painted onto a special sheep's picture. The picture is a flat
// image, so each slip is drawn on top of it where that feature sits, in the same
// ink style as the hand-painted sheep (and reusing their wolf painters). A sheep's
// pictures all share one head, tail and body, so the places below hold for every
// special sheep. Positions come from the 1024px masters (art/special): `at(x, y)`
// turns a master pixel into sheep units, the units the painters here draw in.
//
// Not shown on a special sheep: the colour shift (a flat picture can't be tinted
// cleanly), which tells.json blocks with notWith "special".

import { WOLF, WOOL, EYE } from './palette.js';
import { INK, INK_W, ellipse, inked } from './draw.js';
import { paintWolfTail, paintWolfEar } from './wolf.js';
import { paintPaw, paintFurPatch } from './sheep.js';

const K = 128 / 772;                                         // units per master px
const at = (x, y) => [(x - 512) * K, -69.5 + (y - 126) * K];
const EYES = [at(445, 243), at(578, 243)];                   // left, right
const R_EYE = 5.4;                                           // covers the picture's eye white

function eye(ctx, [x, y]) {
  const p = new Path2D(); ellipse(p, x, y, R_EYE, R_EYE);
  inked(ctx, p, EYE.wolf, INK_W * 0.8);
  ctx.fillStyle = EYE.pupil;
  ctx.beginPath(); ctx.ellipse(x, y, 1.15, 3.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 1.8, y - 2.2, 0.9, 0, Math.PI * 2); ctx.fill();
}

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

function brows(ctx) {
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const [side, [x, y]] of [[-1, EYES[0]], [1, EYES[1]]]) {
    ctx.beginPath(); ctx.moveTo(x - side * 8.5, y - 8.5); ctx.lineTo(x + side * 7.5, y - 3.2); ctx.stroke();
  }
}

function ear(ctx, side, f) {
  // a grey pointed ear laid over the picture's round one, pointing out and up
  const [x, y] = at(side < 0 ? 410 : 614, 318);
  ctx.save(); ctx.translate(x, y); ctx.rotate(side * 1.15); ctx.scale(1.5, 1.5);
  paintWolfEar(ctx, f);
  ctx.restore();
}

function tail(ctx, kind, f) {
  if (kind === 'tip') {
    const [x, y] = at(528, 842);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.95); paintWolfTail(ctx, f, 0.6); ctx.restore();
  } else {
    const [x, y] = at(512, 838);
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.3); paintWolfTail(ctx, f, 0.82); ctx.restore();
  }
}

export function paintSlips(ctx, look, env) {
  const t = look.tells || {};
  const f = WOLF[look.wolfFur] || WOLF.grey, wool = WOOL[look.wool] || WOOL.cream;
  if (t.tail) tail(ctx, t.tail, f);
  if (t.paws) for (const px of [418, 607]) { const [x, y] = at(px, 790); paintPaw(ctx, x * 1.1, y + 6.5, f); }
  if (t.patch) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';           // only ever on the sheep itself
    const body = new Path2D(); ellipse(body, 0, 8, 33, 40);
    paintFurPatch(ctx, body, t.patch, f, wool);
    ctx.restore();
  }
  if (t.ears || t.earL) ear(ctx, -1, f);
  if (t.ears || t.earR) ear(ctx, 1, f);
  if (t.muzzle) snout(ctx, env.skin);
  if (t.nose) nose(ctx);
  if (t.fang) fangs(ctx);
  if (t.eyes === 'wolf') EYES.forEach((e) => eye(ctx, e));
  else if (t.eyes === 'wolfL') eye(ctx, EYES[0]);
  if (t.brows) brows(ctx);
}
