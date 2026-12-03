// weigh_models.mjs - the model weigh station for Second Spring.
//
//   node tools/weigh_models.mjs          (run from the beacon folder)
//
// Reads every .glb in assets/ and rules each one GOOD, WITHIN MARGIN or HEAVY against
// a budget for its role. Run it whenever a new model lands, before it goes into the game.
//
// The three roles, and the thinking:
//   forest - planted by the hundred (trees, boulders). Every triangle is paid hundreds of
//            times over, and every extra material means hundreds of extra draw calls.
//   prop   - placed a handful of times (clubs, pods, masts, posts, nests).
//   hero   - one of a kind (the Kiss, the gate sign). Can afford the most.
//
// WITHIN MARGIN means up to half again over budget: fine to ship, worth a look next pass.
// Tune the budgets freely - they are the review, written down.

const BUDGET = {           // per model:  triangles · pieces (draw calls per copy) · file KB
  forest: { tris: 4000,  pieces: 2, kb: 250 },
  prop:   { tris: 15000, pieces: 4, kb: 600 },
  hero:   { tris: 40000, pieces: 8, kb: 1500 },
};
const ROLE = {             // name them by file stem; anything unlisted counts as a prop
  aspen: 'forest', aspen_low: 'forest', birch: 'forest', birch_low: 'forest',
  broadleaf: 'forest', broadleaf_low: 'forest', conifer: 'forest', conifer_low: 'forest',
  boulder: 'forest',
  kiss: 'hero', gate_sign: 'hero',
};
const MARGIN = 1.5;

import { readFileSync, readdirSync } from 'fs';
import { join, basename } from 'path';

function readGlb(path) {   // a .glb is a 12-byte header then chunks; the first chunk is the scene as JSON
  const b = readFileSync(path);
  if (b.readUInt32LE(0) !== 0x46546C67) throw new Error('not a glb');
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
}

function weigh(path) {
  const g = readGlb(path), acc = g.accessors || [], prims = [];
  for (const m of g.meshes || []) for (const p of m.primitives || []) prims.push(p);
  let tris = 0;
  for (const p of prims) {
    const n = p.indices !== undefined ? acc[p.indices].count : (p.attributes?.POSITION !== undefined ? acc[p.attributes.POSITION].count : 0);
    tris += Math.floor(n / 3);
  }
  return { tris, pieces: prims.length, kb: Math.round(readFileSync(path).length / 1024),
    textures: (g.images || []).length, materials: (g.materials || []).length };
}

const dir = join(process.cwd(), 'assets');
const rows = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.glb')).sort()) {
  const name = basename(f, '.glb'), role = ROLE[name] || 'prop', b = BUDGET[role];
  let w; try { w = weigh(join(dir, f)); } catch (e) { rows.push({ name, role, verdict: 'UNREADABLE', note: e.message }); continue; }
  const overs = [];
  if (w.tris > b.tris * MARGIN) overs.push(`${w.tris.toLocaleString()} triangles (budget ${b.tris.toLocaleString()})`);
  if (w.pieces > b.pieces * MARGIN) overs.push(`${w.pieces} pieces (budget ${b.pieces})`);
  if (w.kb > b.kb * MARGIN) overs.push(`${w.kb} KB (budget ${b.kb})`);
  const margins = [];
  if (!overs.length) { if (w.tris > b.tris) margins.push(`${w.tris.toLocaleString()} triangles (budget ${b.tris.toLocaleString()})`);
    if (w.pieces > b.pieces) margins.push(`${w.pieces} pieces (budget ${b.pieces})`);
    if (w.kb > b.kb) margins.push(`${w.kb} KB (budget ${b.kb})`); }
  const verdict = overs.length ? 'HEAVY' : margins.length ? 'within margin' : 'good';
  const note = overs.concat(margins).join(', ') + (w.textures ? `${overs.length || margins.length ? ', and ' : ''}carries ${w.textures} texture(s) - this game paints with vertex colours` : '');
  rows.push({ name, role, verdict, w, note });
}

const pad = (s, n) => String(s).padEnd(n);
console.log(pad('MODEL', 18) + pad('ROLE', 8) + pad('TRIANGLES', 11) + pad('PIECES', 8) + pad('KB', 7) + 'VERDICT');
for (const r of rows) {
  const w = r.w || {};
  console.log(pad(r.name, 18) + pad(r.role, 8) + pad(w.tris?.toLocaleString() ?? '-', 11) + pad(w.pieces ?? '-', 8) + pad(w.kb ?? '-', 7)
    + r.verdict + (r.note ? '  - ' + r.note : ''));
}
const bad = rows.filter(r => r.verdict === 'HEAVY' || r.verdict === 'UNREADABLE').length,
      meh = rows.filter(r => r.verdict === 'within margin').length;
console.log(`\n${rows.length} models: ${rows.length - bad - meh} good · ${meh} within margin · ${bad} heavy${bad ? '  <- trim these before planting more of them' : ''}`);
process.exit(bad ? 1 : 0);   // heavy models fail the run, so this can gate a build one day
