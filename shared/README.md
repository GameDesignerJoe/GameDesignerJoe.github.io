# Shared: version number and Update app

Every app in this repo has a **Settings** option that shows its **version number** and
has an **Update app** button. An app saved to a phone's home screen keeps its files in
the browser cache and there is no store to download a new copy from, so without this the
only way to get a new version is to delete the app and add it again.

`app-update.js` is the one implementation. Update app asks the server what the newest
version is, fetches a fresh copy of every file the app loaded (code, data, images),
drops them from any service worker cache, and reloads. If the phone is offline it says
so and leaves the app alone.

## Adding it to an app (new apps do this from the start)

1. **One version line.** Keep the app's version in a single line like
   `export const VERSION = '1.0.0';` (any `VERSION = '...'` works, in a `.js` or `.html`
   file). Show it from that same constant, never a second copy.
2. **Settings shows it and has the button.** Build the button in the app's own style
   (read its `LOOK.md` first) and call the helper:

   ```js
   import { updateApp } from '../../shared/app-update.js'; // path from the app's file to /shared

   button.onclick = async () => {
     button.disabled = true;
     const r = await updateApp({
       version: VERSION,                 // the running version
       source: 'js/main.js',             // the file with the VERSION line, relative to the page
       onStatus: (text) => { versionLine.textContent = text; }, // "Checking…", "New version 1.9.0. Updating…"
     });
     if (r.state === 'offline') button.disabled = false;
   };
   ```

   The label is **Update app** and the line above it reads **Version 1.9.0**. For an app
   with no Settings UI at all, `mountUpdateControl(container, { version, source })` adds a
   plain version line, button and status line you can style (`.app-update-*`).
3. **Bump `VERSION` on every push that changes the app.** That is what Update app
   compares, and it stops old code being paired with new data. Patch for fixes, minor for
   features.

The catch-the-wolf game is the worked example: `catch-the-wolf/js/scenes/settings.js`,
with its checks in `catch-the-wolf/tools/steps-update.json` (version shown, newer / same /
offline, the forced refetch, a real tap that reloads).

## Good to know

- Update app needs a connection. It does nothing useful for a copy bundled inside a
  native app (App Store or Play Store build): that gets its updates from the store.
- Audio and video files (`.mp3`, `.mp4`, ...) are skipped by default so it stays quick.
  Pass `skip` (a RegExp) to change that, or `extraUrls` for files the page didn't load yet.
- It never unregisters a service worker: the root one also serves other apps.
- It reads the version with `cache: 'no-store'`, so GitHub Pages' ten-minute cache can't
  hide a new release from the check itself. The new files show once the push has
  deployed, usually within a minute.
- Apps older than this rule don't have it yet. Add it when you next work on one.
