// Version number and "Update app" for an app's Settings. Every app in this repo
// shows its version in Settings and has an Update app button (see README.md here).
//
// Why: an app saved to a phone's home screen keeps its files in the browser cache,
// GitHub Pages lets that cache hold them for ten minutes or more, and there is no
// store to download a new copy from. Update app asks the server for the newest
// version, fetches a fresh copy of every file the app loaded, and reloads.
//
// Each app keeps its version in one line, e.g. `export const VERSION = '1.8.0';`
// (any `VERSION = '...'` in a .js or .html file works). The running app knows its
// own VERSION; the newest one is read from the same file on the server, skipping
// the cache.

export const VERSION_PATTERN = /\bVERSION\s*=\s*['"]([0-9A-Za-z][0-9A-Za-z.+_-]*)['"]/;

// Big media is left alone by default: it rarely changes and would make Update app slow.
const SKIP_DEFAULT = /\.(mp3|m4a|ogg|wav|mp4|webm|mov)(\?|$)/i;

// -1, 0 or 1. Dotted numbers compare by number (1.10.0 is newer than 1.9.2);
// anything else compares as text.
export function compareVersions(a, b) {
  const pa = String(a).split(/[.+-]/), pb = String(b).split(/[.+-]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? '0', y = pb[i] ?? '0';
    const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
    const c = nx && ny ? Number(x) - Number(y) : x < y ? -1 : x > y ? 1 : 0;
    if (c) return c < 0 ? -1 : 1;
  }
  return 0;
}

// The newest version on the server, or null if the file has no VERSION line.
// Throws when the server can't be reached.
export async function fetchLatestVersion(source, pattern = VERSION_PATTERN) {
  const url = new URL(source, location.href);
  url.searchParams.set('_', Date.now());
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const m = (await res.text()).match(pattern);
  return m ? m[1] : null;
}

// Fetch a fresh copy of the page and every same-origin file it has loaded (code,
// data, images) straight from the server, so the next load can't use an old one.
// Also drops those files from any service worker cache. Returns { files, failed }.
export async function refetchAppFiles({ extraUrls = [], skip = SKIP_DEFAULT } = {}) {
  const urls = new Set([location.href.split('#')[0]]);
  for (const u of extraUrls) urls.add(new URL(u, location.href).href);
  for (const e of performance.getEntriesByType('resource')) {
    let u;
    try { u = new URL(e.name); } catch { continue; }
    if (u.origin === location.origin && !skip.test(u.pathname + u.search)) urls.add(u.href);
  }
  const list = [...urls];
  let next = 0, failed = 0;
  const worker = async () => {
    while (next < list.length) {
      try { await fetch(list[next++], { cache: 'reload' }); } catch { failed++; }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  if ('caches' in window) {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      await Promise.all(list.map((u) => cache.delete(u).catch(() => false)));
    }
  }
  if (navigator.serviceWorker?.getRegistrations) {
    (await navigator.serviceWorker.getRegistrations()).forEach((r) => r.update().catch(() => {}));
  }
  return { files: list.length, failed };
}

// The whole button: check, refetch, reload. `version` is the running version and
// `source` the file that holds the VERSION line, relative to the page. onStatus(text,
// state) is called with what to show the player; state is 'checking', 'updating' or
// 'offline'. Resolves { state: 'updated' | 'current' | 'offline', latest } (it only
// resolves after reload() was called, which in a browser means the page is going away).
export async function updateApp({ version, source, pattern, onStatus = () => {}, reload = () => location.reload(), extraUrls, skip } = {}) {
  onStatus('Checking…', 'checking');
  let latest = null;
  try {
    latest = await fetchLatestVersion(source, pattern);
  } catch {
    onStatus("Can't reach the server. Check your connection.", 'offline');
    return { state: 'offline', latest: null };
  }
  const newer = !!latest && compareVersions(latest, version) > 0;
  onStatus(newer ? `New version ${latest}. Updating…` : latest ? "You're on the latest version. Refreshing anyway…" : 'Refreshing…', 'updating');
  await refetchAppFiles({ extraUrls, skip });
  await new Promise((r) => setTimeout(r, 600)); // long enough to read the message
  reload();
  return { state: newer ? 'updated' : 'current', latest };
}

// For an app with no Settings UI of its own: puts "Version x" and an Update app
// button into `container`. Style it with .app-update, .app-update-version,
// .app-update-btn and .app-update-status. Apps with their own look should call
// updateApp() from their own button instead, so it matches.
export function mountUpdateControl(container, { version, source, ...opts }) {
  const root = document.createElement('div');
  root.className = 'app-update';
  root.innerHTML = '<p class="app-update-version"></p><button type="button" class="app-update-btn">Update app</button><p class="app-update-status" role="status" aria-live="polite"></p>';
  const label = root.querySelector('.app-update-version'), btn = root.querySelector('button'), status = root.querySelector('.app-update-status');
  label.textContent = `Version ${version}`;
  btn.onclick = async () => {
    btn.disabled = true;
    const r = await updateApp({ version, source, ...opts, onStatus: (t) => { status.textContent = t; } });
    if (r.state === 'offline') btn.disabled = false;
  };
  container.append(root);
  return root;
}
