# Sound: how ambience is made and played

Ambience is designed in a Google Sheet, made with ElevenLabs, picked by ear, and mixed in the game.
Joe chooses what it should sound like (the sheet), which take wins (the audition page) and how loud
(the Sound tuner). Everything else is automatic.

Sheet: **Beacon - Sounds & Soundscapes**
https://docs.google.com/spreadsheets/d/1_2hnd2Ly_Q4WGAmKGgsS0Umuz-kwhXrjFd6mXey-rq0/edit
(Tabs: Sounds, Layers, Settings, How it works. The sheet must stay "Anyone with the link: Viewer" so
the tool can read it without signing in.)

## The loop

1. Edit a row in the sheet.
2. In the beacon folder: `python tools\make_sounds.py`. It opens http://localhost:8790/tools/sounds.html.
3. **Pull sheet**, then **make** on a row (or **Make all changed**). Only rows whose prompt, length, loop,
   influence or model changed cost credits; old takes are kept.
4. Listen (loops play looped, so you hear the seam), press **keep**. The take is finished into
   `audio/<id>.ogg` and `audio/sounds.json` is rewritten.
5. **Listen to a spot** on the same page mixes the Layers tab for a chosen place, time and weather,
   with the same rules the game uses. Reload the game to hear it there.

Other commands: `python tools\make_sounds.py make` (make every changed row, no page),
`python tools\make_sounds.py finish` (re-finish every kept take after changing a level or bitrate in Settings).

Needs ffmpeg on the PATH (`winget install ffmpeg`) and numpy. The ElevenLabs key is found in the
`ELEVENLABS_API_KEY` environment variable, `beacon/.env` (`ELEVENLABS_API_KEY=...`), the repo's `.env`, or
the repo's `.mcp.json`, in that order. It is never printed or written. `.env` is already git-ignored.

## What the tool does to a kept take

- **Loops (bed, point):** the last 0.75 s is folded over the start with an equal-power crossfade, so the
  end runs straight into the beginning. Beds stay stereo; points go mono.
- **One-shots:** silence trimmed off both ends (10 ms kept before, 150 ms after, 30 ms fade out), mono.
- **Loudness:** set to the Settings level (beds and points -24 LUFS, one-shots -20), never past -1 dB peak.
  Every file arrives at the same loudness, so all real mixing is done in the game.
- **Low cut:** beds and points lose everything below `lowcut` Hz (Settings, 120). That rumble is what made
  the first AI beds sound like a distant freeway.
- **Format:** Ogg Opus, 64 kbps stereo / 48 kbps mono. A 30 s bed is about 220 KB.
- **Checks** shown on each take (rough, to sort takes, not to decide): clipping, a seam that jumps or
  changes level, a steady tonal note that could fight the songs, rumble (far more low end than detail),
  a one-shot that starts late.

## Prompts

Name what you would hear within a few metres. "Wind", "distant", "far away", "deep", "spacious" and "hush"
make ElevenLabs produce a low wash that reads as traffic. Wind will be synthesised in the game from the gusts.

## The library (recorded sounds)

`library` on the Settings tab points at a folder of recorded sounds (unzip the Sonniss GDC bundles there:
royalty-free, commercial use, no credit needed). After a pull, every row on the audition page lists
the library files that best match its prompt, ready to **play**: the prompt's words (birds, crickets, waves...)
are matched against file names and the descriptions inside the WAV files, widened with the words libraries use
(chirp, songbird, AMBForst, WATRLap...). Files matching the most of the prompt's words come first (the words
before the colon, which say what the place is, count double); rarer words only break ties, and a word that
only appears in a folder name ("Moody Rain") counts for little. Each match shows the words it matched and how
many of the prompt's words that is (4/8). Files that mention traffic, roads, voices
or the city are pushed down unless the prompt asks for them, night recordings are kept off day rows, and beds
prefer long recordings, one-shots short ones. Each match shows the words it matched on. **search library** on a
row is a plain search for similar names. **play** streams a minute from the "from" point (the button fills while
it loads); **keep** uses a stretch (the row's Seconds) as the row's sound straight away; **add** puts it with
the row's takes to compare first. The library is re-read on every pull (only new files are opened;
the rest is remembered in `audio/takes/library_index.json`). Library takes are checked, kept and finished exactly like ElevenLabs takes, so a bed can
be a real field recording and a one-shot a real bird. Files stay where they are until added.

Files: `audio/takes/` holds every take and its notes (`index.json`); it is git-ignored and stays on the
computer. `audio/*.ogg` and `audio/sounds.json` are committed and are all the game needs.

## audio/sounds.json

```
{ "version": 1765012345,
  "sounds": { "bed_pine_day": { "file": "audio/bed_pine_day.ogg", "type": "bed", "loop": true,
                                "seconds": 29.25, "take": "ab489e2b_1.mp3", "hash": "ab489e2b",
                                "lufs": -24, "kept": "2026-12-05 21:42", "stale": false }, ... },
  "layers": [ { "name": "pine_under_day", "kind": "bed", "sounds": ["bed_pine_day"],
                "where": "pine & under trees", "terms": [{"t":"country","name":"pine"},{"t":"canopy"}],
                "volume": 0, "when": ["day","dawn","dusk"], "weather": ["any"], "every": null }, ... ] }
```

`stale: true` means the row was changed in the sheet after this take was kept (the old file still plays).
A layer can name a sound that has no file yet: skip it quietly.

## In the game: `ambience.js` (built in 0.185.0)

`ambience.js` plays `audio/sounds.json`; `ambProbe()` in `index.html` tells it where he is each tick. The
audition page's "Listen to a spot" (`weight()` in `tools/sounds.html`) uses the same weights. The sheet's
country words are mapped to the game's own: lakeside = lake, reeds = reed, evergreen = cedar (wild and belt
also exist). The Sound tuner is Debug > Tuning > sound; its read-out shows what is sounding where he is.
**Debug > Sound > sound map** (0.190.0) shows, live, what the ambience thinks of the spot (country, tree cover,
distances to water and roads, time, weather), every bed, scatter layer and point source playing and how strongly,
and labels in the world for point sources, where each scatter sound just played, and the nearest water and roads.
Use it when something plays where it shouldn't: if only the right layers are listed, the sound file itself is wrong.
Players' volumes are in Settings: **Music** (songs and videos) and **Sound FX** (everything else, ambience included).

## The editor's Sound tool (0.196.0)

Run the sound tool, open `http://localhost:8790/?edit`, press **N** (World > sound). Listen where the camera is,
hear it as any time or weather, see every layer's strength there, solo one, change it (heard at once, written to
the sheet), try any take or library match in the real mix, keep it, make a new take, and place sounds by hand
(the sheet's **Placed** tab: Place, Sound, X, Z, Full, Gone, Volume (dB), When, Weather). `soundtool.js` is the
panel; `ambience.js` gained `reload()`, `setLayer()`, `setPlaced()`, `preview()`, `solo()` and `weightOf()`.

Where can also say **in <district>** (districts are drawn in the editor, B).

**Write-back:** the sheet is read through its share link, so writing needs `tools/sheet_writeback.gs`, a small
Apps Script web app attached to the sheet, set up once from the Sound tab. Its token is made on the computer and
kept in `audio/takes/writeback.json` (never committed). Edits made before it is set up, or while it can't be
reached, wait in `audio/takes/sheet_pending.json`, are laid over every pull, and are sent when they can be.

### Each frame (or every ~0.2 s), work out where MUSE-8 is

| Context | Where it comes from |
|---|---|
| `country` | the country type of his square in `map.dat` (the `BIO` names: grass, park, hills, lakeside, pine, snow, birch, evergreen, heath, aspen, meadow, spruce, reeds, marsh, thicket). Use the game's real names; if they differ, map them here and in `COUNTRIES` in `make_sounds.py`. |
| `canopy` 0..1 | tree cover around him: trees from the tree cells within ~25 m, as a fraction of a dense wood (tune the "full" count in the Sound tuner). Smooth it over about a second. |
| `water` m | distance to the nearest lake shore (lake level from `map.dat`); search outwards a few cells, cap at 200 m. |
| `road` m, `surface` | distance to the nearest paved path / dirt track line in `map.json` (paths are already polylines). |
| `near <kind>` m | distance to the nearest placed thing of that kind in `map.json` (mast, club, turbine, cooling, data, kiosk, nest, house, landmark ids...). |
| `height` m | ground height under him. |
| `time` | dawn / day / dusk / night from the day clock, with ~30 s overlaps so day and night beds crossfade. |
| `weather` | clear / overcast / rain / fog from the weather system, crossfading as the weather drifts. |

### A layer's weight

0 if `time` is not in `when` (unless `any`) or `weather` not in `weather` (unless `any`). Otherwise the
product of its terms: country 1/0; `canopy` = canopy; `open` = 1 - canopy; distances use a ramp (1 at or
inside `full`, 0 at or beyond `gone`, straight line between); `height` 1 inside from..to. Several layers
play at once; that is how "under pines, by water, at night, in rain" becomes four layers.

- **bed:** one looping `AudioBufferSourceNode` (`loop = true`, start at a random offset) into a gain of
  `dB(volume) * weight`, eased with `setTargetAtTime` (bed fade, ~2 s). Stop and free a bed whose weight
  has been 0 for a while; decode it again when it is next needed.
- **scatter:** every `every * (0.5..1.5)` seconds (half that at dawn), if weight > 0, play one of its
  sounds at random: ±6% pitch, up to -6 dB random, placed 15-60 m from him in a random direction
  (a `PannerNode` or three's `PositionalAudio`).
- **point:** a looping `PositionalAudio` on every placed thing of the `near` kind, made only while he is
  within `gone` metres of it; its gain is `dB(volume)` and the term's ramp sets the distance falloff.

### The mix (all in the Sound tuner, Debug > Tuning > Sound, with LOOK_TIPS lines)

- **Ambience bus:** every layer goes through one gain (master ambience) and one filter chain.
- **Under the songs:** while a station is playing, the bus drops by `duckDb` (default -8 dB) and a gentle
  mid dip (`duckMid`, ~1.5 kHz, -4 dB) keeps it out of the vocals; it comes back over `duckRelease`
  (~3 s) between songs and while tuning in.
- **Fog:** a low-pass on the bus, from open (20 kHz) down to `fogCut` (~2.5 kHz) as fog thickens.
- **Indoors:** inside a club, beds drop by `indoorDb` and low-pass a little.
- Sliders also for bed fade time, scatter density, canopy "full" tree count, point falloff.
  Same panel rules as Looks/Movement: typed numbers, eye to switch a row off, Copy to `tuning.js`.

### Phones and loading

- Start audio only after the first tap (the title screen already needs one).
- A decoded 30 s stereo bed is about 11 MB of memory. Keep decoded only the layers with weight > 0 plus
  those whose weight is rising, the weather layers, and the points within range.
- Load `audio/sounds.json` with the rest of the map. If it is missing, the game is silent as before.

### Later

- An editor Sound tool: paint which bed plays where the country type is wrong, drop or move extra point
  sources, a Show overlay with each source's range ring. Saved into `map.json` like props.
- Wind made in code, following the gusts (filtered noise, no file), and rain hiss if needed.
- Recorded birds in place of AI birds if the AI ones sound fake up close.
- Audition page: replace each library match's "from" box with a thin waveform strip. Click where to start;
  play and keep start there. One-shot files full of separate calls would show each call as a bump. (Joe, 5 Dec)
