# GameDesignerJoe.github.io

Joe's personal portfolio site, served by GitHub Pages from `main`. Each app is a
self-contained folder at the repo root (`maze/`, `killcode/`, `meetMorse/`, …), and
`index.html` is the portfolio grid that links to them.

## Branching

**Work on `main` and push to `main`.** `main` *is* the live site — there is no build
or deploy step, so anything left on a feature branch simply isn't published. Don't
open pull requests for ordinary work here.

This holds even when a session is started with a feature branch pre-assigned (Claude
Code on the web does this by default): commit to `main` instead and say so. The only
reason to use a branch is if Joe asks for one by name in that conversation.

Before pushing, `git pull origin main` — Joe works from more than one machine.

## Portfolio grid

Adding or re-ordering an app on `index.html` has its own skill:
`.claude/skills/add-portfolio-entry/`. Use it rather than hand-editing the grid; it
covers the screenshot capture, the tile markup, and the CSS constraints that clip
silently (the 18-character grid title, most notably).

## The look of each game

Before changing any game's UI, read its `LOOK.md` (in the game's folder or its
`docs/`) and build to it: its colours, fonts and shapes only. If a game has no LOOK.md
yet, don't fall back on generic app defaults (system fonts, emoji icons, gradient
buttons, rounded cards everywhere): see `.claude/skills/look/`, which has the AI-default
list and how to write a LOOK.md.

## Settings: version number and Update app

Every app has a Settings option that shows its version number and has an **Update app**
button, so Joe can get a new version on his phone without deleting and re-adding the app.
New apps get it from the first commit, built with `shared/app-update.js` and styled in the
app's own look. Keep the version in one `VERSION = '...'` line and **bump it on every push
that changes the app**. If you touch an older app that lacks the button, say so and offer
to add it. See `shared/README.md` and the `app-settings` skill.

## Ship It!

`shipit/` is Joe's tracker for every app in this repo, and `shipit/projects.json`
is its source of truth. When you finish work on any app, update that app's entry
there in the same push (where he left off, as one sentence that replaces the old one; status; checklist items that are now true). The `ship-it`
skill and `shipit/README.md` have the details.
