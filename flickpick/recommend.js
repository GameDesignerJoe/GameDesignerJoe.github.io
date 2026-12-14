// ─── RECOMMEND A SHOW TO SOMEONE ────────────────────────────────────────────
// "Send to Rebecca": a button on a show's page drops that show into the
// inbox of the person linked in Settings → Watch Together. On their side it
// appears in a "Recommended To You" row at the top of Discover, which only
// exists while there's something in it. When they tag it Seen / Want / Nope
// the card leaves the row and the sender can see what they chose.
//
// Recommendations are only DISPLAYED from the person you've linked, so a
// stranger who guesses a sync code can't fill someone's row.
//
// Loaded before app.js; everything runs later, at call time.

const INBOX_LS_KEY = 'flickpick_inbox_v1';
const SENT_LS_KEY = 'flickpick_sent_v1';
const INBOX_REFRESH_MS = 2 * 60 * 1000;

const recs = {
  inbox: [],        // raw items sent to me
  inboxAt: 0,
  inboxLoading: false,
  sent: {},         // show id → { at, status, title } for what I sent my partner
  sentAt: 0,
};

function myOwnCode() {
  try { return (localStorage.getItem(SYNC_CODE_KEY) || '').trim().toLowerCase(); } catch { return ''; }
}

function partnerLabel() {
  const name = ((state.settings && state.settings.partnerName) || '').trim();
  return name || togetherPartnerCode();
}

(function restoreRecs() {
  try {
    const i = JSON.parse(localStorage.getItem(INBOX_LS_KEY) || 'null');
    if (i && Array.isArray(i.items)) recs.inbox = i.items;
    const s = JSON.parse(localStorage.getItem(SENT_LS_KEY) || 'null');
    if (s && typeof s === 'object') recs.sent = s;
  } catch {}
})();

function _saveRecs() {
  try {
    localStorage.setItem(INBOX_LS_KEY, JSON.stringify({ items: recs.inbox }));
    localStorage.setItem(SENT_LS_KEY, JSON.stringify(recs.sent));
  } catch {}
}

// ─── INBOX (their recommendations to me) ────────────────────────────────────
// Open recommendations from my linked partner, as displayable items.
function inboxOpenItems() {
  const partner = togetherPartnerCode();
  if (!partner) return [];
  const out = [];
  const seenIds = new Set();
  for (const r of recs.inbox) {
    if (!r || r.status || r.from !== partner || !r.item || !r.item.title) continue;
    const item = normalizeItem({ ...r.item });
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    item.recFrom = r.from;
    item.recNote = r.note || '';
    item.recId = r.id;
    out.push(item);
  }
  return out;
}

async function respondToRec(item, status) {
  const me = myOwnCode();
  if (!me) return;
  for (const r of recs.inbox) {
    if (r.id === item.recId && r.from === item.recFrom) { r.status = status; r.answeredAt = Date.now(); }
  }
  _saveRecs();
  try {
    await fetch('/api/inbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'respond', code: me, from: item.recFrom, id: item.recId, status }),
    });
  } catch (e) { /* kept locally; the row stays clear on this device */ }
}

// state.js calls this whenever a show is tagged, from anywhere in the app.
function onLibraryTagged(id, list) {
  const hit = inboxOpenItems().find(i => i.id === id);
  if (!hit) return;
  respondToRec(hit, list);
  // Let the tap finish painting before the card leaves the row.
  setTimeout(displayInboxCarousel, 350);
}

function displayInboxCarousel() {
  const section = document.getElementById('inbox-carousel');
  const track = document.getElementById('inbox-car-track');
  if (!section || !track) return;

  // Already tagged before it arrived? Answer for them and keep it out of the row.
  const open = [];
  for (const item of inboxOpenItems()) {
    const mine = findItemInState(item);
    if (mine) respondToRec(item, mine);
    else open.push(item);
  }
  if (open.length === 0) { section.style.display = 'none'; return; }
  section.style.display = '';

  const from = partnerLabel();
  const label = document.getElementById('inbox-car-label');
  if (label) label.textContent = `Recommended To You (from ${from})`;

  const cols = getCarouselPageSize();
  track.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  const s = carouselState.inbox;
  const lastPage = Math.max(0, Math.ceil(open.length / cols) - 1);
  if (s.page > lastPage) s.page = lastPage;
  const batch = open.slice(s.page * cols, s.page * cols + cols);

  track.innerHTML = batch.map(item => {
    let html = renderCarouselItem(item, true);
    if (item.recNote) {
      html = html.replace('<div class="carousel-item-trailer"',
        `<div class="rec-note">“${escapeHtml(item.recNote)}”</div><div class="carousel-item-trailer"`);
    }
    return html;
  }).join('');
  batch.forEach(item => {
    loadCarouselPoster(item);
    loadTrailerBtnFor(item.id, item.title, item.year);
  });
  const prev = document.getElementById('inbox-car-prev');
  const next = document.getElementById('inbox-car-next');
  if (prev) prev.disabled = s.page === 0;
  if (next) next.disabled = (s.page + 1) * cols >= open.length;
}

// Entry point — called whenever Discover's rows are (re)initialised, and
// quietly (no repaint unless something new arrived) when the app is reopened
// or has been sitting open for a couple of minutes.
function renderInboxCarousel(quiet) {
  if (!quiet) displayInboxCarousel();
  const me = myOwnCode();
  if (!me || !togetherPartnerCode()) return;
  if (!recs.inboxLoading && Date.now() - recs.inboxAt > INBOX_REFRESH_MS) {
    recs.inboxLoading = true;
    fetch(`/api/inbox?code=${encodeURIComponent(me)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && Array.isArray(data.items)) {
          // Keep answers given on this device that the server hasn't heard yet.
          const local = new Map(recs.inbox.filter(r => r.status).map(r => [`${r.from}|${r.id}`, r]));
          recs.inbox = data.items.map(r => {
            const mine = local.get(`${r.from}|${r.id}`);
            return (!r.status && mine && (mine.answeredAt || 0) >= (r.at || 0)) ? { ...r, status: mine.status, answeredAt: mine.answeredAt } : r;
          });
          recs.inboxAt = Date.now();
          const before = localStorage.getItem(INBOX_LS_KEY);
          _saveRecs();
          if (!quiet || localStorage.getItem(INBOX_LS_KEY) !== before) displayInboxCarousel();
        }
      })
      .catch(() => {})
      .finally(() => { recs.inboxLoading = false; });
  }
  refreshSentAnswers();
}

// ─── SENDING (my recommendations to them) ───────────────────────────────────
function sentLabelFor(id) {
  const s = recs.sent[id];
  const who = partnerLabel();
  if (!s) return `Send to ${who}`;
  if (s.status === 'want') return `${who} added it ★`;
  if (s.status === 'seen') return `${who} has seen it`;
  if (s.status === 'nope') return `${who} passed`;
  return `Sent to ${who} ✓`;
}

// The button + (hidden) note row for a show's page. Empty when nobody is linked.
function renderSendControls(item) {
  if (!togetherPartnerCode()) return '';
  const sentCls = recs.sent[item.id] ? ' sent' : '';
  return `<button class="btn-send${sentCls}" data-action="rec-open" data-id="${item.id}">${escapeHtml(sentLabelFor(item.id))}</button>`;
}

function renderSendRow(item) {
  if (!togetherPartnerCode()) return '';
  return `<div class="rec-send-row" id="rec-send-row" style="display:none">
      <input type="text" id="rec-note-input" class="rec-note-input" maxlength="200" placeholder="Add a note (optional)" autocomplete="off">
      <button class="btn-send" data-action="rec-send" data-id="${item.id}">Send</button>
    </div>`;
}

function handleRecOpen(id) {
  if (!myOwnCode()) {
    showToast('Set your own sync code in Settings first, so they know who it\'s from');
    return;
  }
  const row = document.getElementById('rec-send-row');
  if (!row) return;
  const showing = row.style.display !== 'none';
  row.style.display = showing ? 'none' : 'flex';
  if (!showing) {
    const input = document.getElementById('rec-note-input');
    if (input) input.focus();
  }
}

async function handleRecSend(id, btn) {
  const item = getStoredItem(id);
  const to = togetherPartnerCode();
  const from = myOwnCode();
  if (!item || !to || !from) return;
  const noteEl = document.getElementById('rec-note-input');
  const note = ((noteEl && noteEl.value) || '').trim();
  const info = getTmdbInfo(item.title, item.year) || {};
  const payload = {
    title: item.title, year: item.year, type: item.type, genres: item.genres,
    description: item.description, emoji: item.emoji, language: item.language,
    tmdbId: item.tmdbId || info.tmdbId, mediaType: item.mediaType || info.mediaType,
    posterPath: item.posterPath,
  };
  if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  try {
    const res = await fetch('/api/inbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', to, from, id: item.id, item: payload, note }),
    });
    if (!res.ok) throw new Error(await readErrorMessage(res, `Couldn't send (${res.status})`));
    recs.sent[item.id] = { at: Date.now(), status: '', title: item.title };
    _saveRecs();
    showToast(`Sent "${item.title}" to ${partnerLabel()}`);
    const row = document.getElementById('rec-send-row');
    if (row) row.style.display = 'none';
    const openBtn = document.querySelector(`[data-action="rec-open"][data-id="${CSS.escape(item.id)}"]`);
    if (openBtn) { openBtn.textContent = sentLabelFor(item.id); openBtn.classList.add('sent'); }
  } catch (e) {
    showToast(e.message || 'Couldn\'t send. Try again.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Send'; }
  }
}

// See what my partner did with the shows I sent, and say so once.
function refreshSentAnswers() {
  const me = myOwnCode();
  const to = togetherPartnerCode();
  if (!me || !to || Object.keys(recs.sent).length === 0) return;
  if (Date.now() - recs.sentAt < INBOX_REFRESH_MS) return;
  recs.sentAt = Date.now();
  fetch(`/api/inbox?code=${encodeURIComponent(to)}&from=${encodeURIComponent(me)}`)
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data || !Array.isArray(data.items)) return;
      const news = [];
      for (const r of data.items) {
        const s = recs.sent[r.id];
        if (!s || !r.status || s.status === r.status) continue;
        s.status = r.status;
        news.push(s.title || r.item?.title || 'a show');
      }
      if (news.length) {
        _saveRecs();
        const who = partnerLabel();
        showToast(news.length === 1 ? `${who} answered your recommendation: ${news[0]}` : `${who} answered ${news.length} of your recommendations`);
        const openBtn = document.querySelector('[data-action="rec-open"]');
        if (openBtn) openBtn.textContent = sentLabelFor(openBtn.dataset.id);
      }
    })
    .catch(() => {});
}
