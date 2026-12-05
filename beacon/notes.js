// Second Spring: the notes, drawn as the things they are (Joe, 4 Dec 2026).
// Every note MUSE-8 files is shown as its own object: Companion paperwork comes off a line printer (green-bar paper, tractor holes),
// text messages are a chat thread, an email thread is a mail window, a news story is a web page, a journal is a lined page in someone's
// hand, a scrap is a torn note, the child's drawing is crayon, a flyer is an advert and anything printed for residents is on the
// reserve's letterhead. Used for the pop-up when a note is taken and for the Junk tab in Media.
// noteType(j) picks the look from the note's kind; NOTE_TYPE pins one by id. Built with the DOM and textContent only: no note text is markup.

export const NOTE_TYPE = { rfid: 'printout' };
export function noteType(j) {
  if (NOTE_TYPE[j.id]) return NOTE_TYPE[j.id];
  const k = j.kind || '';
  if (/Text messages/i.test(k)) return 'chat';
  if (/Email/i.test(k)) return 'email';
  if (/^News/i.test(k)) return 'news';
  if (/drawing/i.test(k)) return 'kid';
  if (/journal/i.test(k)) return 'journal';
  if (/fridge|stone|taped/i.test(k)) return 'scrap';
  if (/^Flyer/i.test(k)) return 'flyer';
  if (/Letter home|Office memo|Sign at the gate|Town notice|Official notice|Card left/i.test(k)) return 'notice';
  return 'printout';   // everything the Companions wrote for each other
}
export const TYPE_NAME = { printout: 'Companion printout', chat: 'Text messages', email: 'Email', news: 'News site', journal: 'Journal', scrap: 'Note', kid: 'Drawing', flyer: 'Flyer', notice: 'Notice' };

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const paras = (b, cls) => b.split(/\n\n+/).map(t => el('p', cls, t));
const lines = b => b.split(/\n\n+/).map(t => t.replace(/^[—-]\s*/, '').trim()).filter(Boolean);
// a stable little number from the note's id, for things like the date or the job number
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

const SENDERS = { lunch: ['Dana’s Companion', 'Sam’s Companion'] };
const THREAD = { bell: 'Kez', texts: 'Ro' };

export function noteArt(j) {
  const type = noteType(j), w = el('div', 'nart n-' + type), h = hash(j.id);
  if (type === 'printout') {
    const holes = side => { const s = el('div', 'holes ' + side); return s; };
    w.append(holes('l'), holes('r'));
    const p = el('div', 'sheet');
    p.append(el('div', 'pfeed', `SECOND SPRING · COMPANION SERVICES        JOB ${String(1000 + h % 9000)}   PG 01`));
    p.append(el('div', 'pkind', (j.kind || '').toUpperCase()));
    p.append(el('div', 'ptitle', 'RE: ' + j.t.toUpperCase()));
    p.append(...paras(j.b.toUpperCase()));
    p.append(el('div', 'pend', '*** END OF PRINTOUT ***'));
    w.append(p);
  } else if (type === 'chat') {
    const bar = el('div', 'cbar'); bar.append(el('b', null, THREAD[j.id] || 'Messages'), el('span', null, 'text message')); w.append(bar);
    const box = el('div', 'cbody'); box.append(el('div', 'cday', 'Today ' + (8 + h % 12) + ':' + String(10 + h % 50).padStart(2, '0')));
    lines(j.b).forEach((t, i) => box.append(el('div', 'bub ' + (i % 2 ? 'me' : 'them'), t)));
    w.append(box);
  } else if (type === 'email') {
    const who = SENDERS[j.id] || ['Companion', 'Companion'];
    w.append(el('div', 'esub', j.t));
    lines(j.b).forEach((t, i) => { const m = el('div', 'emsg'); const hd = el('div', 'ehd'); hd.append(el('b', null, who[i % 2]), el('span', null, 'to ' + who[(i + 1) % 2])); m.append(hd, el('p', null, t)); w.append(m); });
  } else if (type === 'news') {
    const site = (j.kind.split('·')[1] || 'The Morning Ledger').trim();
    const top = el('div', 'nurl'); top.append(el('i'), el('span', null, site.toLowerCase().replace(/^the /, '').replace(/\s+/g, '') + '.news')); w.append(top);
    w.append(el('div', 'nmast', site));
    w.append(el('h3', 'nhead', j.t));
    w.append(el('div', 'nby', 'Staff reporter · ' + (3 + h % 25) + ' min ago'));
    const ps = paras(j.b); if (ps[0]) ps[0].className = 'nlede'; w.append(...ps);
  } else if (type === 'journal') {
    w.append(el('div', 'jdate', j.t));
    w.append(...paras(j.b));
  } else if (type === 'scrap') {
    w.classList.add(/fridge/i.test(j.kind) ? 's-fridge' : /stone/i.test(j.kind) ? 's-stone' : 's-tape');
    w.append(el('i', 'pin'));
    w.append(...paras(j.b));
  } else if (type === 'kid') {
    w.append(kidDrawing());
    w.append(...paras(j.b));
  } else if (type === 'flyer') {
    const ps = lines(j.b); w.append(el('div', 'fmark', ps.shift() || 'COMPANION'));
    const last = ps.pop(); w.append(...ps.map(t => el('p', null, t)));
    if (last) w.append(el('div', 'fcta', last));
  } else {   // notice: printed for residents, on the reserve's letterhead
    const lh = el('div', 'lhead'); lh.append(el('i'), el('b', null, 'SECOND SPRING'), el('span', null, 'a place to begin again')); w.append(lh);
    w.append(el('div', 'lkind', j.kind));
    w.append(el('h3', 'ltitle', j.t));
    w.append(...paras(j.b));
  }
  return w;
}

// the child's drawing: crayon, a kid in a triangle dress, Biscuit the Companion (a round one with an eye) and a red lead between them, a sun
function kidDrawing() {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 300 150'); s.setAttribute('class', 'kdraw');
  const path = (d, c, w = 4, f = 'none') => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('stroke', c); p.setAttribute('stroke-width', w); p.setAttribute('fill', f); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.append(p); };
  path('M252 30m-16 0a16 15 0 1 0 32 1a16 15 0 1 0-32-1', '#f2b705', 4, '#ffd84a');
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; path(`M${252 + Math.cos(a) * 22} ${30 + Math.sin(a) * 21}L${252 + Math.cos(a) * 31} ${30 + Math.sin(a) * 29}`, '#f2b705', 3); }
  path('M20 138C80 134 180 140 290 136', '#5aa83a', 6);
  path('M78 46m-14 0a14 15 0 1 0 28 1a14 15 0 1 0-28-1', '#c8702e', 4, '#f7c9a0');
  path('M72 44l1 1M84 44l1 1M72 52q6 5 12 0', '#3a2a20', 3);
  path('M78 62L56 112L101 111Z', '#d94a8c', 4, '#f59ac4'); path('M66 112L64 134M90 112L92 134', '#3a2a20', 4); path('M62 76L42 92M95 76L116 88', '#c8702e', 4);
  path('M116 88C140 70 160 112 186 92', '#e2332b', 4);
  path('M210 92m-26 0a26 25 0 1 0 52 1a26 25 0 1 0-52-1', '#8a7f6e', 4, '#efe4cc');
  path('M200 90m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0', '#244d9c', 4, '#6fa0ff');
  path('M210 118L206 134M222 116L228 132', '#8a7f6e', 3);
  return s;
}

export const NOTE_CSS = `
.nart{position:relative;box-sizing:border-box;text-transform:none;letter-spacing:normal;text-shadow:none;color:#24231f;font:14px/1.5 Georgia,'Times New Roman',serif;text-align:left;white-space:normal}
.nart p{margin:0 0 .75em;white-space:pre-line}
.nart p:last-child{margin-bottom:0}
/* Companion printout: continuous line-printer paper, green bars two lines deep, tractor holes down both edges */
.n-printout{padding:0 34px;background:#f7f8f1;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.n-printout .sheet{padding:18px 6px 20px;background:repeating-linear-gradient(#f7f8f1 0 42px,#d8ead2 42px 84px);font:13px/21px Consolas,'Lucida Console','Courier New',monospace;letter-spacing:.04em;color:#22261f;text-shadow:0 0 .6px rgba(30,40,30,.55)}
.n-printout .sheet p{margin:0 0 21px}
.n-printout .pfeed{font-size:10px;letter-spacing:.08em;color:#55604f;white-space:pre;overflow:hidden;text-overflow:clip;margin-bottom:21px}
.n-printout .pkind{color:#55604f}
.n-printout .ptitle{font-weight:bold;margin-bottom:21px}
.n-printout .pend{text-align:center;color:#55604f;margin-top:21px}
.n-printout .holes{position:absolute;top:0;bottom:0;width:34px;background:radial-gradient(circle at 17px 10px,#2b2e2c 0 5px,transparent 5.6px) 0 0/34px 21px repeat-y}
.n-printout .holes.l{left:0;border-right:1px dashed #b7bdb2}
.n-printout .holes.r{right:0;border-left:1px dashed #b7bdb2}
/* text messages: a chat thread */
.n-chat{background:#f3f1ec;border-radius:22px;padding:0 0 14px;overflow:hidden;font:14px/1.4 -apple-system,'Segoe UI',Roboto,Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.45);border:6px solid #1c1d20}
.n-chat .cbar{background:#e6e3dc;padding:10px 14px 9px;text-align:center;border-bottom:1px solid #d5d1c8}
.n-chat .cbar b{display:block;font-size:15px}
.n-chat .cbar span{font-size:11px;color:#77746c}
.n-chat .cbody{display:flex;flex-direction:column;gap:6px;padding:10px 12px 0}
.n-chat .cday{text-align:center;font-size:11px;color:#8a867d;margin:2px 0 4px}
.n-chat .bub{max-width:78%;padding:7px 11px;border-radius:17px}
.n-chat .them{align-self:flex-start;background:#dedad2;border-bottom-left-radius:5px}
.n-chat .me{align-self:flex-end;background:#2f9e5b;color:#fff;border-bottom-right-radius:5px}
/* an email thread */
.n-email{background:#fbfaf7;font:14px/1.45 -apple-system,'Segoe UI',Roboto,Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.45);border-top:30px solid #d9d5cc;border-radius:6px;overflow:hidden}
.n-email .esub{font-weight:600;font-size:16px;padding:12px 16px 10px;border-bottom:1px solid #e2ded5}
.n-email .emsg{padding:10px 16px;border-bottom:1px solid #ece8df}
.n-email .ehd{display:flex;gap:8px;align-items:baseline;margin-bottom:4px}
.n-email .ehd b{font-size:13px}
.n-email .ehd span{font-size:11px;color:#8a867d}
.n-email .emsg p{margin:0}
/* a news site */
.n-news{background:#fff;padding:0 18px 18px;box-shadow:0 8px 24px rgba(0,0,0,.45);border-radius:6px;overflow:hidden}
.n-news .nurl{margin:0 -18px 14px;background:#e9e7e2;padding:7px 12px;font:11px/1 -apple-system,'Segoe UI',Arial,sans-serif;color:#66635c;display:flex;gap:8px;align-items:center}
.n-news .nurl i{width:9px;height:9px;border-radius:50%;background:#2f9e5b}
.n-news .nurl span{background:#fff;border-radius:10px;padding:4px 10px;flex:1}
.n-news .nmast{font:700 13px/1 Georgia,serif;letter-spacing:.18em;text-transform:uppercase;border-bottom:3px double #24231f;padding-bottom:8px;margin-bottom:12px}
.n-news .nhead{font:700 22px/1.15 Georgia,serif;margin:0 0 6px}
.n-news .nby{font:11px/1 -apple-system,'Segoe UI',Arial,sans-serif;color:#8a867d;margin-bottom:12px}
.n-news .nlede{font-size:16px;font-style:italic}
/* a journal page in someone's hand */
.n-journal{background:#fffdf4 repeating-linear-gradient(transparent 0 25px,#bcd3e8 25px 26px);background-position:0 8px;padding:12px 18px 20px 54px;font:19px/26px 'Segoe Print','Bradley Hand','Marker Felt','Comic Sans MS',cursive;color:#23306b;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.n-journal::before{content:'';position:absolute;left:40px;top:0;bottom:0;border-left:2px solid #e8a0a0}
.n-journal p{margin:0 0 26px}
.n-journal .jdate{font-size:15px;color:#6b6f8a;margin-bottom:26px;text-decoration:underline}
/* a scrap: torn, taped, stuck to a fridge or held down with a stone */
.n-scrap{background:#f6f0dc;padding:28px 20px 22px;font:18px/1.45 'Segoe Print','Bradley Hand','Marker Felt','Comic Sans MS',cursive;color:#2a2723;box-shadow:0 8px 24px rgba(0,0,0,.45);transform:rotate(-1.2deg);clip-path:polygon(0 2%,8% 0,22% 1.5%,37% 0,55% 1.6%,71% .3%,88% 1.8%,100% .4%,99% 98%,85% 100%,66% 98.4%,47% 100%,28% 98.2%,12% 100%,1% 98.6%)}
.n-scrap.s-fridge{background:#fff3a8}
.n-scrap.s-stone{background:#ece6d6;color:#3a3530}
.n-scrap .pin{position:absolute;left:50%;top:8px;transform:translateX(-50%);width:22px;height:22px;border-radius:50%;background:#d84a3a;box-shadow:inset -3px -3px 0 rgba(0,0,0,.2)}
.n-scrap.s-stone .pin{width:44px;height:16px;border-radius:50% 50% 45% 55%;background:#8b8578}
.n-scrap.s-tape .pin{width:70px;height:18px;border-radius:0;background:rgba(232,224,190,.85);box-shadow:none;transform:translateX(-50%) rotate(-3deg)}
/* the child's drawing */
.n-kid{background:#fff;padding:14px 18px 18px;font:20px/1.35 'Segoe Print','Comic Sans MS','Marker Felt',cursive;color:#2e5fb8;box-shadow:0 8px 24px rgba(0,0,0,.45);transform:rotate(.8deg)}
.n-kid .kdraw{display:block;width:100%;height:auto;margin-bottom:8px}
.n-kid p:nth-of-type(odd){color:#c0392b}
/* a flyer: an advert */
.n-flyer{background:#14304a;color:#f7f2e4;padding:20px 22px;font:15px/1.45 'Helvetica Neue',Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.45);border-radius:4px}
.n-flyer .fmark{font:900 34px/1 'Arial Black','Helvetica Neue',Arial,sans-serif;letter-spacing:.12em;color:#ffcf5a;margin-bottom:14px}
.n-flyer .fcta{margin-top:14px;background:#ffcf5a;color:#14304a;font-weight:700;padding:8px 12px;text-align:center}
/* printed for residents, on the reserve's letterhead */
.n-notice{background:#f4ecd6;padding:0 22px 22px;font:14px/1.5 Georgia,serif;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.n-notice .lhead{margin:0 -22px 14px;background:#2a5234;color:#f4ecd6;padding:10px 22px;display:flex;align-items:baseline;gap:10px}
.n-notice .lhead i{width:14px;height:7px;border-radius:14px 14px 0 0;background:#e89c7c;align-self:center}
.n-notice .lhead b{font:700 13px/1 Georgia,serif;letter-spacing:.2em}
.n-notice .lhead span{font-style:italic;font-size:12px;opacity:.85}
.n-notice .lkind{font:10px/1.3 Consolas,'Courier New',monospace;letter-spacing:.14em;text-transform:uppercase;color:#6b6450;margin-bottom:6px}
.n-notice .ltitle{font:700 19px/1.2 Georgia,serif;margin:0 0 12px;color:#1f3a2c}
`;
