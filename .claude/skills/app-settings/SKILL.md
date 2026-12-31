---
name: app-settings
description: Give an app in this repo its Settings option with the version number and an "Update app" button (the shared/app-update.js helper), and keep the version bumped. Use whenever a new app or game is created, when a Settings screen is added or changed, when Joe asks for a refresh or update button or a version number, and before pushing any change to an app that has a VERSION line.
---

# App settings: version number and Update app

Joe wants every app to have a **Settings** option that shows its **version number** and
has an **Update app** button, so he gets new versions on his phone without deleting and
re-adding the app. `shared/README.md` has the how and why; `shared/app-update.js` is the
code.

## New app or game

Build it in from the first commit, not at the end:

1. A single version line, `export const VERSION = '0.1.0';` (or `VERSION = '0.1.0'` in an
   inline script). Start at 0.1.0.
2. A Settings option (a screen, panel or menu, whatever suits the app) that shows
   `Version 0.1.0` from that constant and has a button labelled `Update app`.
3. The button calls `updateApp({ version, source, onStatus })` from
   `shared/app-update.js`, with `source` pointing at the file that holds the VERSION line.
   Show the status text in place of the version line while it runs, and put the version
   back after an offline message.
4. Style it in the app's own look: read its `LOOK.md` first (the `look` skill), reuse its
   existing buttons, sentence case, no emoji, no hint text. For an app with no Settings UI
   and no look yet, `mountUpdateControl()` gives plain markup to style.
5. Check it the way `catch-the-wolf/tools/steps-update.json` does: the version shows, the
   helper sees a newer version, the same version, and no connection, and a real tap reloads.

## Any change to an existing app

- **Bump `VERSION`** in the same push (patch for a fix, minor for a feature). Without
  that, Update app has nothing to compare and old code can pair with new data.
- If the app has no version line or no Update app button, say so and offer to add it. Don't
  add it unasked to an app you were only fixing.

## Not this

- A second copy of the version number (in the page title, a manifest, a README) that has
  to be bumped by hand. Show the constant; everything else reads it.
- Unregistering service workers or clearing all caches: the root service worker serves
  other apps too. The helper already drops only this app's files.
- A button that only calls `location.reload()`: the phone's cache can hand back the same
  old files.
