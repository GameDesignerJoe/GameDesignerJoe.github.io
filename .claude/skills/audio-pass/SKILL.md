---
name: audio-pass
description: Give a game in this repo its sounds - write its sound list (audio/audio.json) with ElevenLabs prompts, add the shared sound.js player, and wire every sound to its trigger in the code. Use for "audio pass", "add sound", "hook up the sounds", or after Joe makes sounds in the Audio Builder.
---

# Audio pass

Every game's sound goes through one pipeline:

1. **You (Claude) write the list:** `<game>/audio/audio.json`, in the format in `audio-builder/FORMAT.md`.
2. **You wire it:** copy `audio-builder/sound.js` into the game folder, load it, and call `Sound.play('id')`
   (or `loop`, `stop`, `music`, `say`) at each trigger. Calls to sounds that have no file yet are silent, so wire
   everything at once, before any audio exists.
3. **Joe makes the sounds** in the Audio Builder (`https://gamedesignerjoe.github.io/audio-builder/`): pick the
   game, press **Put sounds in now**. It calls ElevenLabs, saves the files to `<game>/audio/`, fills in `files`,
   evens the loudness, and pushes to GitHub. He can then listen, regenerate, keep and rebalance there.

Run the pass again whenever the game grows: add only new rows, never rename an id the code already uses, and wire
the new ones.

## Writing the list

Read the whole game first: its code, README/design docs and LOOK.md. Then list what a player would expect to hear:

- **ui**: every kind of button and panel action (tap, confirm, back, error, toggle, purchase, unlock).
- **sfx**: every action and event that has a visual: placing, breaking, alarms, impacts, pickups, deaths, wins.
  Moments that already get a callout, popup, shake or zoom almost always want a sound.
- **sting** (kind `sfx`, id `sting.*`): short musical or dramatic hits for big moments (game over, a death, a record).
- **amb**: one loop per kind of place or state (outdoors, underground, a storm), `loop: true`, 20-30 s.
- **music**: one track per screen or mode (menu, play, results), `loop: true`, 60-120 s, `seconds` set.
- **vo**: only where the game has words a voice should say. Leave `voices.<name>.voice_id` empty; Joe picks the
  voice in the builder.

For each row: a stable `id`, `kind`, a `prompt` that names what you would hear close up (never "wind", "distant",
"far away", "deep", "spacious"), `seconds`, `loop`, `variants` (2-3 for anything frequent), a plain-words
`trigger`, and `hook` (where you wired it). Leave `files`, `norm`, `made` out: the builder writes them.
Keep the list to what the game really uses: a first pass of 25-45 sounds is plenty.

Set `mix` with sensible starting levels (music .6, sfx 1, amb .6, ui .7, vo 1; duck music -10, amb -6; lowcut amb 120)
and write `about` in a sentence or two.

## Wiring it

- Copy `audio-builder/sound.js` into the game folder (don't link across folders: each game stays self-contained).
  Load it before the game's script and call `Sound.init({ game: '<folder>' })` once at start-up.
- Find the one place each trigger happens and add the call there. Prefer existing choke points (the function that
  shows a callout, starts a mode, handles a tap) over sprinkling calls.
- Loops: start with `Sound.loop(id)` / `Sound.music(id)` when a mode or place begins, stop with `Sound.stop(id)` or
  `Sound.music(null)` when it ends. Pausing the game should not leave a loop running.
- Never let a sound call throw: `Sound` may be missing if the file failed to load, so guard calls with a tiny
  helper (`const sfx = (id, o) => window.Sound && Sound.play(id, o)`).
- Give the player a way to turn sound off (and ideally music and effects volumes) on the game's settings or menu,
  using `Sound.muted()` and `Sound.setVolume()`. Follow the game's LOOK.md.
- Record each `hook` in the list as you wire it.

## After Joe makes sounds

If he says he has made or replaced sounds, nothing needs wiring unless he added rows: the files are already in
place and named by id. If he added rows in the builder, wire their triggers and fill in `hook`.

Then bump the game's version, update its README, and update Ship It (`shipit/projects.json`) in the same push.

## Check the wiring survived

Other sessions edit games too, and a push built from an older copy of `index.html` silently drops the hooks
(this happened to Doomsday v0.36.0). After pushing, and whenever Joe says a game is silent, run
`git show origin/main:<game>/index.html | grep -c "sound.js\|sfx("`. Zero means the hooks are gone: re-apply
them to the current file (the `hook` field of each sound in `audio.json` says where each one goes).
The Audio Builder also shows a warning when a game's page doesn't load `sound.js`.
