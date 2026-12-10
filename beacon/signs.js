// Second Spring: painted signs for the clubs and the radio stations. Joe (Dec 2026): not road signs, cool places to go;
// have fun; each station built round its music. So every sign has its own personality and colours, and most carry neon:
// each painter draws twice, onto the board (what you see by day: the paint, the unlit tubes) and onto a glow layer (what
// lights at dusk: the tubes, the bulbs). The game lays the pair on a board in the model with signMat, which adds the glow
// as the light goes. The clubs' signs stand on their roofs; a smaller one over the door says who is on tonight.
// Out-of-palette colour is allowed here, on purpose: these are the bright spots in a green world. MUSE blue stays his.
// Shared by index.html and tools/signs.html (the preview sheet). Fonts are ones desktops and phones already have, with fallbacks.

const SCRIPT = '"Brush Script MT","Segoe Script","Snell Roundhand","Apple Chancery",cursive';
const BUBBLE = '"Arial Rounded MT Bold","Segoe UI Black","Arial Black",sans-serif';
const WEST = '"Playbill","Rockwell Extra Bold","Rockwell",Georgia,serif';
const COOPER = '"Cooper Black","Cooper Std","Georgia",serif';
const STENCIL = '"Stencil","Stencil Std",Impact,sans-serif';
const BLOCK = 'Impact,"Haettenschweiler","Arial Narrow Bold",sans-serif';
const WIDE = '"Arial Black","Segoe UI Black","Helvetica Neue",Arial,sans-serif';
const SERIF = 'Georgia,"Times New Roman",serif', MONO = 'Consolas,"Courier New",ui-monospace,monospace', TYPE = '"Courier New",Courier,monospace';
const DISPLAY = '"Futura","Century Gothic","Trebuchet MS",sans-serif', DECO = '"Broadway","Bernard MT Condensed","Rockwell Extra Bold",Georgia,serif';

function can(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// one painter's pen: b is the board, g the glow layer
function pen(W, H) {
  const B = can(W, H), G = can(W, H), b = B.getContext('2d'), g = G.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const P = { W, H, b, g, B, G };
  P.box = (x, y, w, h, col, glow) => { b.fillStyle = col; b.fillRect(x, y, w, h); if (glow) { g.fillStyle = glow; g.fillRect(x, y, w, h); } };
  P.text = (t, cx, cy, o) => {   // o: font, px, max, col, sp, style, glow (colour), line (outline colour), lw, rot, skew, shadow
    for (const [x, on] of [[b, true], [g, !!o.glow]]) { if (!on) continue; x.save();
      x.font = `${o.style || ''} ${o.px}px ${o.font}`; if ('letterSpacing' in x) x.letterSpacing = (o.sp || 0) + 'px';
      const k = Math.min(1, (o.max || 1e9) / x.measureText(t).width); x.translate(cx, cy); if (o.rot) x.rotate(o.rot); if (o.skew) x.transform(1, 0, o.skew, 1, 0, 0); x.scale(k, 1);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const dx = (o.sp || 0) / 2;
      if (x === b) { if (o.shadow) { x.fillStyle = o.shadow; x.fillText(t, dx + o.px * .05, o.px * .06); }
        if (o.line) { x.strokeStyle = o.line; x.lineWidth = o.lw || o.px * .12; x.strokeText(t, dx, 0); } x.fillStyle = o.col; x.fillText(t, dx, 0); }
      else { x.fillStyle = o.glow; x.fillText(t, dx, 0); }
      x.restore(); } };
  P.tube = (pts, col, w, glow, close) => {   // a neon tube along points
    for (const [x, c] of [[b, col], [g, glow]]) { if (!c) continue; x.save(); x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath();
      pts.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); if (close) x.closePath(); x.stroke(); x.restore(); } };
  P.ring = (cx, cy, r, col, w, glow, a0 = 0, a1 = 7) => { for (const [x, c] of [[b, col], [g, glow]]) { if (!c) continue; x.save(); x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke(); x.restore(); } };
  P.dot = (cx, cy, r, col, glow) => { for (const [x, c] of [[b, col], [g, glow]]) { if (!c) continue; x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); } };
  P.poly = (pts, col, glow) => { for (const [x, c] of [[b, col], [g, glow]]) { if (!c) continue; x.fillStyle = c; x.beginPath(); pts.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath(); x.fill(); } };
  P.bulbs = (inset, step, r, col = '#fff1c8', glow = '#ffcf6a') => {   // marquee bulbs round the edge
    for (let a = inset; a <= W - inset + .1; a += step) for (const y of [inset, H - inset]) P.dot(a, y, r, col, glow);
    for (let y = inset + step; y < H - inset - step / 2; y += step) for (const a of [inset, W - inset]) P.dot(a, y, r, col, glow); };
  P.stripes = (y, h, cols) => { const n = cols.length; cols.forEach((c, i) => P.box(0, y + i * h / n, W, h / n + 1, c)); };
  P.done = () => { const O = can(W, H), x = O.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);   // the glow: a soft halo under the sharp tubes
    x.filter = 'blur(10px)'; x.drawImage(G, 0, 0); x.filter = 'none'; x.globalCompositeOperation = 'lighter'; x.drawImage(G, 0, 0); return { base: B, glow: O }; };
  return P;
}
const star = (cx, cy, r, n = 5, k = .45) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, rr = i % 2 ? r * k : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });

// ======================= the clubs: a roof sign 4 : 1 (the venue) =======================
export const CLUB_W = 1024, CLUB_H = 256;
const CLUB = {
  // Glitter Tax at Harbor Hall: hot-pink script neon on plum, sparkles
  pop(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#3a1238'); P.box(10, 10, W - 20, H - 20, '#4d1a4a');
    for (const [x, y, r] of [[80, 60, 26], [W - 90, 70, 30], [150, 200, 16], [W - 170, 196, 18], [W / 2 + 330, 42, 14]]) P.poly(star(x, y, r, 4, .25), '#ffd6f2', '#ff8ce0');
    P.text(v, W / 2, H / 2 + 6, { font: SCRIPT, px: 150, max: W - 220, col: '#ffc2ec', glow: '#ff4fc4', line: '#2a0b28', lw: 6 }); },
  // The Overdue Notices at the Boiler Room: riveted black iron, flame-orange block letters
  rock(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#17130f'); P.box(0, 0, W, 16, '#5a2a14'); P.box(0, H - 16, W, 16, '#5a2a14');
    for (let x = 30; x < W; x += 64) { P.dot(x, 8, 4, '#a8562c'); P.dot(x, H - 8, 4, '#a8562c'); }
    P.text(v.toUpperCase(), W / 2, H / 2 + 6, { font: BLOCK, px: 176, max: W - 120, col: '#ff7a2a', glow: '#ff5a10', line: '#3a0d02', lw: 10, sp: 6, skew: -.08 }); },
  // Velvet Forklift at the Low Tide Social Club: 70s funk, stacked stripes and a fat rounded serif
  groove(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#f3d9a4'); P.stripes(H - 78, 66, ['#e2582c', '#f08a24', '#f5b833', '#7a3b1e']);
    P.text(v, W / 2, H / 2 - 28, { font: COOPER, px: 104, max: W - 90, col: '#7a3b1e', shadow: '#e2582c', glow: '#ffb347', sp: 1 }); },
  // Lighthouse Union at Riverside Fairground: a carnival marquee, red and gold, bulbs all round
  anthem(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#c8202c'); P.box(30, 30, W - 60, H - 60, '#f5c23a'); P.box(42, 42, W - 84, H - 84, '#c8202c'); P.bulbs(16, 36, 8);
    P.text(v.toUpperCase(), W / 2, H / 2 + 4, { font: DECO, px: 96, max: W - 140, col: '#fff3d0', glow: '#ffe08a', line: '#6a0c12', lw: 8, sp: 4 }); },
  // Soft Static at the Planetarium: night sky, a ringed planet, thin pastel neon
  dream(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#151a3d');
    for (let i = 0; i < 60; i++) P.dot((i * 397) % W, (i * 211) % H, i % 7 ? 1.6 : 3.2, '#e8e4ff', i % 5 ? null : '#b9b0ff');
    P.dot(110, H / 2, 46, '#c9a5ff', '#9d7bff'); P.ring(110, H / 2 + 4, 70, '#ffd6f2', 5, '#ff9ee0', 3.4, 6.1); P.ring(110, H / 2 + 4, 70, '#ffd6f2', 5, null, .2, 3.0);
    P.text(v.toUpperCase(), W / 2 + 70, H / 2 + 2, { font: DISPLAY, px: 84, max: W - 290, col: '#d9d2ff', glow: '#a99bff', sp: 16 }); },
  // Dial Tone at the Exchange: synthwave, a striped sun, a grid floor, chrome-ish letters
  synth(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#140a24');
    for (let i = 0; i < 6; i++) P.box(W / 2 - 130, 30 + i * 22, 260, 14, ['#ff4fa0', '#ff5f8c', '#ff7a6e', '#ff9a52', '#ffbc3e', '#ffd84a'][i]);
    for (let x = -10; x <= 10; x++) P.tube([[W / 2 + x * 30, 170], [W / 2 + x * 110, H]], '#7b2fbf', 3, '#c04bff');
    for (const y of [176, 196, 222, 252]) P.tube([[0, y], [W, y]], '#7b2fbf', 3, '#c04bff');
    P.text(v.toUpperCase(), W / 2, 118, { font: WIDE, px: 92, max: W - 80, col: '#f0f4ff', glow: '#3ff0d8', line: '#ff4fa0', lw: 5, sp: 10, skew: -.12 }); },
  // Paper Lanterns at the Orchard Stage: a plank sign under a string of glowing lanterns
  folk(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#2c3a26');
    for (let i = 0; i < 5; i++) P.box(30, 70 + i * 34, W - 60, 30, ['#a2763f', '#966b37', '#a87c44', '#8f6633', '#9c7140'][i]);
    P.tube(Array.from({ length: 21 }, (_, i) => [i * W / 20, 22 + Math.sin(i / 20 * Math.PI) * 20]), '#1b1b16', 3);
    for (let i = 1; i < 20; i += 2) { const x = i * W / 20, y = 34 + Math.sin(i / 20 * Math.PI) * 20; P.poly([[x - 13, y], [x + 13, y], [x + 16, y + 20], [x + 13, y + 38], [x - 13, y + 38], [x - 16, y + 20]], ['#f5a03a', '#e9584a', '#f7d35a'][i % 3], ['#ffb44a', '#ff6a50', '#ffe070'][i % 3]); }
    P.text(v, W / 2, 158, { font: SERIF, px: 92, max: W - 120, col: '#fff1d0', style: 'italic bold', glow: '#ffcf80', shadow: '#3a2810' }); },
  // Night Bus Choir at Depot 9: safety yellow, a black stencil, hazard stripes and a bus-stop roundel
  punk(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#f4d21c');
    for (let x = -60; x < W; x += 70) P.poly([[x, H], [x + 34, H], [x + 64, H - 30], [x + 30, H - 30]], '#111');
    P.dot(128, 112, 88, '#111'); P.dot(128, 112, 70, '#e8302a', '#ff3b2a'); P.text('9', 128, 116, { font: BLOCK, px: 130, col: '#f4d21c' });
    P.text(v.replace(/\s*9$/, '').toUpperCase(), 600, 92, { font: STENCIL, px: 140, max: 660, col: '#111', sp: 8, rot: -.03 });
    P.box(420, 166, 360, 34, '#f5f0e0'); P.text('STANDING ONLY', 600, 184, { font: TYPE, px: 28, col: '#111', style: 'bold', sp: 5 }); },
  // Low Strung Guitars at the Grange Hall: roadhouse boards, rope border, red barn letters with a cream line
  lowstrung(P, v) { const { W, H } = P; for (let i = 0; i < 4; i++) P.box(0, i * 64, W, 62, ['#6b3f22', '#5e371d', '#704326', '#633a1f'][i]);
    P.tube([[20, 20], [W - 20, 20], [W - 20, H - 20], [20, H - 20]], '#d8c08a', 7, null, true);
    P.text(v.toUpperCase(), W / 2, H / 2 + 6, { font: WEST, px: 140, max: W - 120, col: '#d63a2a', line: '#f2e2b8', lw: 10, sp: 4, glow: '#ff6a3a' }); },
  // Billy Boi at the Roller Rink: 80s pink and teal, a chrome script
  billyboi(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#1a1030');
    for (let x = 0; x < W; x += 40) for (let y = 0; y < H; y += 40) if (((x + y) / 40) % 2) P.box(x, y, 40, 40, '#24163f');
    P.tube([[30, 40], [W - 30, 40]], '#ff5fae', 8, '#ff3fa0'); P.tube([[30, H - 40], [W - 30, H - 40]], '#3fe0d0', 8, '#2fd8c8');
    P.text(v, W / 2, H / 2 + 4, { font: SCRIPT, px: 140, max: W - 120, col: '#ffffff', line: '#ff5fae', lw: 8, glow: '#ff8fd0', skew: -.15 }); },
  // Wrong Way Right at the Exit 9 Drive-In: a 50s drive-in, red and cream, a bulb-lined arrow
  wrongway(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#f2e6c8'); P.box(0, H - 70, W, 70, '#c42a2a');
    P.poly([[W - 250, 40], [W - 70, 40], [W - 70, 10], [W - 10, 80], [W - 70, 150], [W - 70, 120], [W - 250, 120]], '#c42a2a');
    for (let x = W - 235; x < W - 75; x += 26) P.dot(x, 80, 6, '#fff1c8', '#ffcf6a');
    P.text(v.replace(/\s*Drive-In$/, '').toUpperCase(), 330, 86, { font: DECO, px: 104, max: 560, col: '#c42a2a', line: '#5a0e0e', lw: 4, sp: 6, glow: '#ff5a4a' });
    P.text('Drive-In', W / 2, H - 35, { font: SCRIPT, px: 64, col: '#f2e6c8', glow: '#ffe7b0', sp: 2 }); },
  // The Whiskey Daughters at the Feed Store: honky-tonk, weathered boards, gold western letters, stars
  whiskey(P, v) { const { W, H } = P; for (let i = 0; i < 4; i++) P.box(0, i * 64, W, 62, ['#3b2416', '#33200f', '#402818', '#36210f'][i]);
    for (const x of [70, W - 70]) P.poly(star(x, H / 2, 44), '#e8b93c', '#ffcf55');
    P.text(v.toUpperCase(), W / 2, H / 2 + 6, { font: WEST, px: 150, max: W - 220, col: '#f0c14a', line: '#1e1008', lw: 10, shadow: '#7a2a14', sp: 6, glow: '#ffc94a' }); },
  // A-tom-ic at Sublevel 3: a bunker door underground, hazard chevrons, three neon orbits round a nucleus
  atomic(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#0b0d12'); P.box(0, 0, W, 22, '#e8c21c'); P.box(0, H - 22, W, 22, '#e8c21c');
    for (let x = -30; x < W; x += 44) for (const y of [0, H - 22]) P.poly([[x, y + 22], [x + 18, y + 22], [x + 40, y], [x + 22, y]], '#111');
    const cx = 150, cy = H / 2; ['#27e0ff', '#ff3fa4', '#b6ff3a'].forEach((c, i) => { P.b.save(); P.g.save(); for (const x of [P.b, P.g]) { x.translate(cx, cy); x.rotate(i * Math.PI / 3); x.scale(1, .34); }
      P.ring(0, 0, 100, c, 9, c); P.b.restore(); P.g.restore(); });
    P.dot(cx, cy, 18, '#fff4c0', '#ffe070');
    P.text('SUBLEVEL', 590, 98, { font: WIDE, px: 92, max: 560, col: '#e9f6ff', glow: '#27e0ff', sp: 18 });
    P.text('▼ 3 ▼', 590, 182, { font: WIDE, px: 70, col: '#b6ff3a', glow: '#b6ff3a', sp: 24 }); },
  // C-EK at the Substation: a high-voltage cabinet, lime circuit traces, an electric bolt through the name
  cek(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#0e1a14');
    for (let i = 0; i < 14; i++) { const y = 30 + (i * 53) % 200, x0 = (i * 157) % 300; P.tube([[x0, y], [x0 + 60, y], [x0 + 90, y + 24], [x0 + 200, y + 24]], '#1d4a30', 4, i % 3 ? null : '#38e07a'); P.dot(x0 + 200, y + 24, 7, '#2a6a44', i % 3 ? null : '#38e07a'); }
    P.poly([[W - 150, 18], [W - 210, 136], [W - 160, 136], [W - 200, 240], [W - 90, 100], [W - 142, 100], [W - 100, 18]], '#ffe23a', '#ffd400');
    P.text('THE SUBSTATION', W / 2 - 60, H / 2 - 10, { font: MONO, px: 84, max: W - 300, col: '#c8ffd8', glow: '#38e07a', style: 'bold', sp: 6 });
    P.box(250, 176, 340, 36, '#ffe23a'); P.text('NO RE-ENTRY', 420, 195, { font: TYPE, px: 26, col: '#111', style: 'bold', sp: 6 }); },
  // Quivering Beam at Car Park C: a night drive, two headlight beams fanning across violet, a big chrome C
  beam(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#1a1147'); P.box(0, H - 60, W, 60, '#0a0a12');
    for (let x = 20; x < W; x += 90) P.box(x, H - 34, 50, 8, '#ffe76a', '#ffe76a');
    for (const s of [-1, 1]) P.poly([[W / 2 + s * 30, H - 60], [W / 2 + s * 520, 10], [W / 2 + s * 520, 120]], 'rgba(255,231,106,.16)', 'rgba(255,231,106,.25)');
    const qx = W - 120; P.ring(qx, H / 2 - 20, 64, '#ffe76a', 20, '#ffe76a', .75, 5.53);
    P.text('CAR PARK', 420, H / 2 - 22, { font: WIDE, px: 110, max: 680, col: '#fff4c0', glow: '#ffd84a', line: '#7a3cff', lw: 6, sp: 10, skew: -.18 }); },
  // Cabbi Ibbac at the School Gym: a varsity pennant on the gym floor, yellow letters with a green line
  cabbi(P, v) { const { W, H } = P; for (let i = 0; i < 8; i++) P.box(0, i * 32, W, 31, ['#d9a35c', '#cf9a52', '#dcab66', '#c89048'][i % 4]);
    P.ring(W / 2, H + 60, 200, '#c42a2a', 8); P.tube([[0, H - 14], [W, H - 14]], '#c42a2a', 6);
    P.poly([[40, 30], [W - 120, 70], [W - 30, 118], [W - 120, 166], [40, 206]], '#2a5234'); P.poly([[40, 30], [90, 40], [90, 196], [40, 206]], '#f5f0e0');
    P.text('SCHOOL GYM', 480, 120, { font: BLOCK, px: 120, max: 640, col: '#ffd84d', line: '#11301c', lw: 10, sp: 10, glow: '#ffd84d' });
    for (const x of [W - 230, W - 190]) P.poly(star(x, 120, 14), '#ffd84d'); },
  // Complicit Hypocrite at the Annex: split black and white, the name inverted across the line, one orange eye
  complicit(P, v) { const { W, H } = P; P.box(0, 0, W / 2, H, '#111'); P.box(W / 2, 0, W / 2, H, '#f2efe6');
    const o = { font: WIDE, px: 112, max: W - 120, sp: 22 };
    for (const [x0, col] of [[0, '#f2efe6'], [W / 2, '#111']]) { P.b.save(); P.b.beginPath(); P.b.rect(x0, 0, W / 2, H); P.b.clip(); P.text('THE ANNEX', W / 2, H / 2 - 30, { ...o, col }); P.b.restore(); }
    P.text('THE ANNEX', W / 2, H / 2 - 30, { ...o, col: 'rgba(0,0,0,0)', glow: '#ff7b54' });
    P.poly([[W / 2 - 50, 205], [W / 2, 184], [W / 2 + 50, 205], [W / 2, 226]], '#ff7b54', '#ff7b54'); P.dot(W / 2, 205, 11, '#111');
    P.text('UPSTAIRS ↑', 220, 205, { font: TYPE, px: 34, col: '#f2efe6', style: 'bold', sp: 6 }); },
  // Kitchen Light in the back room at Odell's: a late-night diner window, oxblood and cream, a warm script and a coffee cup
  ballad(P, v) { const { W, H } = P; P.box(0, 0, W, H, '#5a1a1e'); P.box(14, 14, W - 28, H - 28, '#f0e2c0'); P.box(26, 26, W - 52, H - 52, '#5a1a1e');
    P.text("Odell's", W / 2 + 40, H / 2 - 4, { font: SCRIPT, px: 160, max: 620, col: '#ffcf80', glow: '#ffb44a', line: '#2a0a0c', lw: 6 });
    const cx = 150, cy = 150; P.poly([[cx - 50, cy - 40], [cx + 50, cy - 40], [cx + 38, cy + 30], [cx - 38, cy + 30]], '#f0e2c0', '#ffe2a8'); P.ring(cx + 54, cy - 12, 18, '#f0e2c0', 9, '#ffe2a8', -1.6, 1.6);
    for (const dx of [-22, 0, 22]) P.tube([[cx + dx, cy - 56], [cx + dx + 8, cy - 76], [cx + dx, cy - 96]], '#c8a878', 5, '#ffcf80');
    P.text('OPEN LATE · SEATED', W - 210, 200, { font: TYPE, px: 24, col: '#f0e2c0', style: 'bold', sp: 4, glow: '#ffe2a8' }); },
};
// the board over the door: who is on tonight, in the club's own colours [ground, ink, glow]
const DOOR = { pop: ['#3a1238', '#ffc2ec', '#ff4fc4'], rock: ['#17130f', '#ff7a2a', '#ff5a10'], groove: ['#7a3b1e', '#f5b833', '#ffb347'], anthem: ['#c8202c', '#fff3d0', '#ffe08a'],
  dream: ['#151a3d', '#d9d2ff', '#a99bff'], synth: ['#140a24', '#3ff0d8', '#3ff0d8'], folk: ['#2c3a26', '#ffd08a', '#ffcf80'], punk: ['#111111', '#f4d21c', null],
  lowstrung: ['#5e371d', '#f2e2b8', '#ff9a5a'], billyboi: ['#1a1030', '#ff8fd0', '#ff8fd0'], wrongway: ['#c42a2a', '#f2e6c8', '#ffe7b0'], whiskey: ['#33200f', '#f0c14a', '#ffc94a'],
  atomic: ['#0b0d12', '#b6ff3a', '#27e0ff'], cek: ['#0e1a14', '#c8ffd8', '#38e07a'], beam: ['#1a1147', '#fff4c0', '#ffd84a'], cabbi: ['#2a5234', '#ffd84d', '#ffd84d'],
  complicit: ['#111111', '#f2efe6', '#ff7b54'], ballad: ['#5a1a1e', '#ffcf80', '#ffb44a'] };
export function clubSign(key, band) {
  const P = pen(CLUB_W, CLUB_H), venue = band.venue.split(' · ')[0].replace(/^Back room at /, '');
  (CLUB[key] || CLUB.folk)(P, venue); return P.done();
}
export const DOOR_W = 1024, DOOR_H = 256;
export function doorSign(key, band) {
  const [bg, ink, glow] = DOOR[key] || DOOR.folk, P = pen(DOOR_W, DOOR_H), { W, H } = P;
  P.box(0, 0, W, H, bg); P.text('TONIGHT', W / 2, 46, { font: TYPE, px: 40, col: ink, style: 'bold', sp: 18, glow });
  P.text(band.name, W / 2, 138, { font: WIDE, px: 100, max: W - 80, col: ink, glow, sp: 3 });
  P.text((band.venue.split(' · ')[1] || '').toUpperCase(), W / 2, 220, { font: TYPE, px: 38, max: W - 100, col: ink, style: 'bold', sp: 6 }); return P.done();
}

// ======================= the radio stations: a board on the shack roof, 3 : 1 =======================
export const STN_W = 1024, STN_H = 344;
const fm = (P, st, x, y, col, glow, font = MONO) => P.text(st.freq + ' FM', x, y, { font, px: 44, col, glow, style: 'bold', sp: 4 });
const line = (P, st, y, col, font = SERIF, style = 'italic') => P.text(st.tag, P.W / 2, y, { font, px: 34, max: P.W - 120, col, style });
const STN = {
  // KHLR, stomp: a hoedown barn board, rope, lassos of neon
  KHLR(P, st) { const { W, H } = P; for (let i = 0; i < 5; i++) P.box(0, i * 69, W, 67, ['#9c2c1e', '#8e2718', '#a33020', '#952a1b', '#9a2d1e'][i]);
    P.tube([[16, 16], [W - 16, 16], [W - 16, H - 16], [16, H - 16]], '#f2e2b8', 8, null, true);
    P.text(st.id, W / 2, 130, { font: WEST, px: 190, max: W - 300, col: '#f7ecd0', line: '#3a0c06', lw: 10, sp: 10, glow: '#ffd98a' });
    P.ring(130, 150, 70, '#f2e2b8', 7, '#ffd98a'); P.ring(W - 130, 150, 70, '#f2e2b8', 7, '#ffd98a');
    fm(P, st, W / 2, 240, '#f2e2b8', '#ffd98a', WEST); line(P, st, 296, '#f7ecd0'); },
  // KHRT, ballads: a deep-red velvet board, a pink neon heart, a script
  KHRT(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#4a0f1e'); P.box(14, 14, W - 28, H - 28, '#5c1426');
    const hx = 170, hy = 140, r = 90, heart = []; for (let a = 0; a <= 6.3; a += .1) heart.push([hx + r * .9 * Math.pow(Math.sin(a), 3), hy - r * .75 * (.8125 * Math.cos(a) - .3125 * Math.cos(2 * a) - .125 * Math.cos(3 * a) - .0625 * Math.cos(4 * a))]);
    P.tube(heart, '#ff9ab8', 10, '#ff3f7a', true);
    P.text(st.id, 620, 140, { font: SCRIPT, px: 190, max: 640, col: '#ffd0dc', glow: '#ff6f9a', line: '#2a0610', lw: 6 });
    fm(P, st, 170, 290, '#ffd0dc', '#ff6f9a'); P.text(st.tag, 620, 280, { font: SERIF, px: 36, max: 640, col: '#ffd0dc', style: 'italic' }); },
  // KWRK, teen: varsity letters on a school-locker board, a pennant
  KWRK(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#1f3f8f'); for (let x = 0; x < W; x += 128) { P.box(x + 4, 0, 4, H, '#173377'); for (let y = 30; y < 90; y += 14) P.box(x + 40, y, 48, 6, '#173377'); }
    P.text(st.id, W / 2, 160, { font: DECO, px: 200, max: W - 160, col: '#f4c430', line: '#ffffff', lw: 14, sp: 12, shadow: '#0e1e4a', glow: '#ffd84a' });
    P.poly([[40, 34], [210, 66], [40, 98]], '#e23b3b'); P.text('GO!', 100, 66, { font: WIDE, px: 30, col: '#fff' });
    fm(P, st, W - 150, 60, '#ffffff', '#ffffff', WIDE); line(P, st, 296, '#ffffff', WIDE, ''); },
  // KDAN, dance pop: disco, a mirror ball, gold letters on purple
  KDAN(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#2b0f4a');
    for (let i = 0; i < 80; i++) P.dot((i * 571) % W, (i * 233) % H, 2, '#ffe9a0', i % 4 ? null : '#ffd84a');
    const cx = 160, cy = 140; P.dot(cx, cy, 92, '#bfc3d6'); for (let a = -80; a <= 80; a += 20) for (let b = -80; b <= 80; b += 20) if (a * a + b * b < 82 * 82) P.box(cx + a - 9, cy + b - 9, 17, 17, (a + b) % 40 ? '#e9ecf6' : '#8f93a8', (a * 3 + b) % 60 ? null : '#ffffff');
    P.text(st.id, 620, 140, { font: BLOCK, px: 210, max: 640, col: '#ffd84a', line: '#7a3dbf', lw: 10, sp: 14, glow: '#ffcf3a' });
    fm(P, st, 160, 290, '#ffe9a0', '#ffd84a'); P.text(st.tag, 620, 284, { font: WIDE, px: 36, max: 640, col: '#ffe9a0' }); },
  // KSOB, sad ballads: rain on a slate-blue board, typewriter letters, one teardrop
  KSOB(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#3d4a5c'); for (let i = 0; i < 70; i++) { const x = (i * 331) % W, y = (i * 173) % H; P.tube([[x, y], [x - 6, y + 22]], '#5a6a80', 2); }
    P.poly(Array.from({ length: 40 }, (_, i) => { const a = i / 39 * Math.PI * 2; return [150 + Math.sin(a) * 58 * (1 - Math.cos(a)) * .55, 150 - Math.cos(a) * 85]; }), '#a9c4e0', '#7fa8d8');
    P.text(st.id.toLowerCase(), 600, 136, { font: TYPE, px: 190, max: 660, col: '#e6edf5', style: 'bold', sp: 8, glow: '#9fc0e8' });
    fm(P, st, 150, 296, '#e6edf5', '#9fc0e8', TYPE); P.text(st.tag, 640, 280, { font: TYPE, px: 30, max: 600, col: '#c9d6e6' }); },
  // KPOP, pop: bubblegum, a comic starburst, fat bubble letters
  KPOP(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#ff7ab8'); for (let x = 0; x < W; x += 36) for (let y = 0; y < H; y += 36) P.dot(x + (y / 36 % 2) * 18, y, 6, '#ff92c6');
    P.poly(star(W / 2, H / 2 - 20, 190, 14, .78), '#ffe23a'); P.poly(star(W / 2, H / 2 - 20, 160, 14, .8), '#fff176');
    P.text(st.id, W / 2, 140, { font: BUBBLE, px: 190, max: 640, col: '#ffffff', line: '#e8247c', lw: 18, sp: 6, glow: '#ff7ad0', rot: -.04 });
    fm(P, st, 140, 54, '#ffffff', '#ffffff', BUBBLE); line(P, st, 300, '#5a0a33', BUBBLE, ''); },
  // KNRD, alternative: a green terminal, a cursor, glasses
  KNRD(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#0b120c'); for (let y = 0; y < H; y += 6) P.box(0, y, W, 2, '#101a11');
    P.text('> ' + st.id + '_', W / 2 - 60, 130, { font: MONO, px: 170, max: W - 260, col: '#7dff8a', glow: '#3dff5a', style: 'bold', sp: 8 });
    P.ring(W - 200, 130, 46, '#7dff8a', 8, '#3dff5a'); P.ring(W - 90, 130, 46, '#7dff8a', 8, '#3dff5a'); P.tube([[W - 154, 124], [W - 136, 124]], '#7dff8a', 8, '#3dff5a');
    P.text('freq=' + st.freq, W / 2, 232, { font: MONO, px: 40, col: '#7dff8a', glow: '#3dff5a' }); P.text('// ' + st.tag, W / 2, 292, { font: MONO, px: 32, max: W - 100, col: '#4fbf5a' }); },
  // KPMP, anthems: a stadium scoreboard, orange on black, speed lines
  KPMP(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#111'); P.box(0, 0, W, 50, '#ff6a1a'); P.box(0, H - 50, W, 50, '#ff6a1a');
    for (let i = 0; i < 7; i++) P.tube([[40, 96 + i * 24], [200 - i * 14, 96 + i * 24]], '#ff9a3a', 7, '#ff7a1a');
    P.text(st.id, 600, 172, { font: WIDE, px: 200, max: 700, col: '#ffffff', skew: -.25, sp: 6, glow: '#ffd0a0', line: '#ff6a1a', lw: 6 });
    P.text(st.freq + ' FM', 160, 25, { font: WIDE, px: 34, col: '#111', sp: 6 }); P.text(st.tag.toUpperCase(), W / 2, H - 25, { font: WIDE, px: 30, max: W - 80, col: '#111', sp: 4 }); },
  // KFNK, funk: an aubergine board, a gold-and-orange sunburst, a slap-bass line rippling through fat 70s letters
  KFNK(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#3a1450');
    for (let i = 0; i < 15; i++) { const a = -Math.PI + (i + .5) * Math.PI / 15; P.poly([[W / 2, H + 40], [W / 2 + Math.cos(a - .09) * 900, H + 40 + Math.sin(a - .09) * 900], [W / 2 + Math.cos(a + .09) * 900, H + 40 + Math.sin(a + .09) * 900]], i % 2 ? '#4d1c66' : '#431759'); }
    P.stripes(H - 52, 12, ['#e2582c', '#f08a24', '#f5b833']);
    const wave = []; for (let x = 20; x <= W - 20; x += 12) wave.push([x, 292 + Math.sin(x * .035) * 16]); P.tube(wave, '#ffb347', 7, '#ff8a2a');
    P.text(st.id, W / 2, 120, { font: BLOCK, px: 210, max: W - 200, col: '#ffd23a', shadow: '#e2582c', line: '#2a0a38', lw: 8, sp: 14, glow: '#ff9a3a' });
    fm(P, st, W / 2, 218, '#ffe7a8', '#ff9a3a'); P.text(st.tag, W / 2, 262, { font: SERIF, px: 32, max: W - 120, col: '#ffe7a8', style: 'italic' }); },
  // KLUP, techno on a loop: a cassette tape in warm retro orange
  KLUP(P, st) { const { W, H } = P; P.box(0, 0, W, H, '#f2e2c4'); P.stripes(0, 40, ['#e8572a', '#f08c2c', '#f5b52e']);
    P.box(60, 70, 300, 210, '#2a2a2a'); P.box(80, 90, 260, 70, '#f5ead2'); P.text('SIDE A', 210, 125, { font: TYPE, px: 30, col: '#2a2a2a', style: 'bold' });
    for (const x of [140, 280]) { P.ring(x, 220, 34, '#f5ead2', 10, '#ffb070'); for (let a = 0; a < 6; a++) P.tube([[x, 220], [x + Math.cos(a) * 24, 220 + Math.sin(a) * 24]], '#f5ead2', 4); }
    P.text(st.id, 680, 150, { font: COOPER, px: 180, max: 600, col: '#e8572a', shadow: '#7a2a10', glow: '#ff8a3a' });
    fm(P, st, 680, 250, '#2a2a2a', null, COOPER); P.text(st.tag, 680, 300, { font: SERIF, px: 32, max: 600, col: '#5a3a20', style: 'italic' }); },
};
export function stationSign(st) { const P = pen(STN_W, STN_H); (STN[st.id] || STN.KHLR)(P, st); return P.done(); }

// ======================= the Companions' promo stickers, 5 : 2 =======================
// Slapped on every club by the Residents' Programme: on the walls, by the door, and right across the band's poster.
// Each one is another try at getting two residents through the door together. Kind, literal, a little desperate.
// Plain paint, no neon: an office printed these. MUSE-8 has to peel the one on the poster off before he can take it.
export const PROMOS = [   // {band} and {venue} are filled in for the club the sticker is on
  ['TONIGHT: {band}', 'live at {venue} · free drinks and stimulants'],
  ['SAY HELLO, SAVE THE WORLD', 'one hello a night is all it takes'],
  ['IT’S GOOD TO CONNECT', 'it’s what keeps you human'],
  ['TWO FOR ONE', 'entry when you come as a pair'],
  ['TABLES FOR TWO', 'singles are seated together, for company'],
  ['PAIRING NIGHT', 'every night · bring someone, meet someone'],
  ['SLOW SONGS FROM 9', 'partners provided on request'],
  ['BRING A STRANGER', 'leave with a friend'],
  ['SECOND DRINK FREE', 'for the person you buy it for'],
  ['COUPLES DANCE FREE', 'solos are kindly asked to find a partner'],
  ['HELLO HOUR', 'say hello to the person beside you'],
  ['NO ONE DANCES ALONE', 'a Companion will pair you at the door'],
  ['SHARE A BOOTH', 'room for two · never for one'],
  ['DUETS ONLY', 'karaoke tonight · sign up as a pair'],
  ['STAY FOR THE SLOW ONE', 'the last dance is for two'],
  ['DANCE CLOSE', 'it’s good for you · Companion approved'],
];
const PROMO_INK = [['#e89c7c', '#fbf3dc', '#2a5234'], ['#2a5234', '#f6e7b4', '#e89c7c'], ['#f2c230', '#2a1f14', '#c8452f'], ['#fbf3dc', '#c8452f', '#2a5234']];   // [ground, big words, trim]
export const PROMO_W = 640, PROMO_H = 256;
const promoCache = {};
export function promoSticker(i, band) {
  i = ((i % PROMOS.length) + PROMOS.length) % PROMOS.length; const venue = band ? band.venue.split(' · ')[0].replace(/^Back room at /, '') : 'the club', name = band ? band.name : 'a band', key = i + '|' + name; if (promoCache[key]) return promoCache[key];
  const fill = t => t.replace('{band}', name.toUpperCase()).replace('{venue}', venue), [big, small] = PROMOS[i].map(fill), [bg, ink, trim] = PROMO_INK[i % PROMO_INK.length], c = can(PROMO_W, PROMO_H), x = c.getContext('2d'), W = PROMO_W, H = PROMO_H;
  x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = trim; x.lineWidth = 10; x.strokeRect(14, 14, W - 28, H - 28); x.lineWidth = 3; x.strokeRect(30, 30, W - 60, H - 60);
  const fit = (t, px, font, max) => { x.font = `${px}px ${font}`; return Math.min(1, max / x.measureText(t).width); };
  x.textAlign = 'center'; x.textBaseline = 'middle';
  { const k = fit(big, 92, WIDE, W - 110); x.save(); x.translate(W / 2, 116); x.scale(k, 1); x.lineJoin = 'round'; x.strokeStyle = trim; x.lineWidth = 12; x.strokeText(big, 0, 0); x.fillStyle = ink; x.fillText(big, 0, 0); x.restore(); }
  { const k = fit(small, 30, TYPE, W - 120); x.save(); x.translate(W / 2, 178); x.scale(k, 1); x.font = `bold 30px ${TYPE}`; x.fillStyle = trim; x.fillText(small, 0, 0); x.restore(); }
  x.font = `bold 17px ${TYPE}`; if ('letterSpacing' in x) x.letterSpacing = '4px'; x.fillStyle = trim; x.fillText('SECOND SPRING · RESIDENTS’ PROGRAMME', W / 2, 216);
  for (const dx of [-9, 9]) { x.beginPath(); x.arc(W / 2 + dx, 47, 10, 0, 7); x.lineWidth = 3; x.strokeStyle = trim; x.stroke(); }   // two rings, linked: the programme's mark
  x.globalAlpha = .07; x.fillStyle = '#000'; for (let k = 0; k < 900; k++) x.fillRect((k * 137) % W, (k * 59 + k * k) % H, 2, 2); x.globalAlpha = 1;   // a little grime
  return (promoCache[key] = c);
}
