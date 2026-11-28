# Beacon (working title)

A little drone, a big quiet island, and ten radio stations still playing to nobody. Hot/cold
song hunting in full 3D, in the browser, on desktop and phone.

Live: https://gamedesignerjoe.github.io/beacon/

## What's in it

- One file, `index.html`, Three.js from a CDN, no build step. Everything tunable is in
  the `CONFIG` block at the top of the script.
- A lost Earth. An area about 6.4 km across, generated from a seed: hills, a river,
  ring mountains, dirt trails, forests, rocks, grass and flower patches.
- Sky and weather: a full day/night cycle (12 real minutes, night is a third of it), clear / overcast / rain /
  fog drifting on their own, cloud shadows, gusts that roll through the grass, a
  headlamp at night.
- An opening scene: the ship drops MUSE-8 off with orders to collect plants, and he
  tells you what he's going to collect instead. Plays once; replay from the title
  screen, or `?intro`. The lines are the `SCRIPT` list in the code.
- The drone hovers a couple of metres off the ground and moves through the space. It
  can't fly. The hover is a real spring, so he bounces when the ground jumps or falls
  away, and he bumps up and over small and medium rocks (`spring` and `damp` in CONFIG). Steep ground slows it to a crawl; trunks, big rocks and masts stop it.
  It chirps to itself. He drops like he has weight when the ground falls away (`gravity`).
  When a song plays he puts on a show: his lights take the
  song's colour, coloured spots wheel over the ground, a ring goes out on each beat,
  and six beams fan into the sky.
- The hunt: ten radio stations, each still broadcasting one song. Ping paints a cone
  on the ground that travels with the drone, pointing roughly at the nearest one; the cone narrows
  as you get closer. Near a station its song bleeds through as thin radio and you can
  see its red light. Hold to scan and the song plays.
- Ping has a recharge and the paint only lasts a few seconds. Each song found upgrades
  one, then the other, back and forth (`pingCooldown` and `pingShow` in CONFIG).
- Find all ten and the drone is beamed up, you get the list of songs, and you can drop
  into a new area: a new seed, ten more songs. Songs don't repeat until all have played.
- The show is timed to the song. `tools/analyze_songs.py` listens to every song ahead of
  time and writes `songs/beats.json` (every beat, every bar start, loud and quiet parts);
  the lights fire on those. Each song also has a `style` in the `SONGS` list: pop, rock,
  groove, anthem, dream or ballad. The styles are the `STYLES` table in the code. The
  current styles are a first guess from the audio. Re-run the tool after adding songs;
  a song with no beat data falls back to listening for the bass live.
- Every play is a different map: with nothing found yet, each load picks a new seed, and
  the seed also decides how hilly, wet and wooded it is and what time you land. Once
  you've found a song the area is kept, and the title screen offers Continue or a new one.
- Songs live in `songs/`. The list is the `SONGS` array near the top of the script:
  add a file, add a line at the end. Put `"off":1` on a line to take that song out of
  the playlist without deleting it.

## Controls

Desktop: WASD, mouse look, Shift boost, Space / C for a little hop or dip, Q ping,
hold E scan, X stops the song. T jumps time 3 hours, 1-4 pick weather, 0 hands
weather back.

Phone (landscape): left thumb moves, right thumb looks. Ping and Scan buttons on the
right. Tap the clock or the weather label to change them.

## URL switches (for looking at conditions)

`?t=18` hour, `?w=clear|overcast|rain|fog`, `?at=2` start beside station 2,
`?seed=123` a particular area, `?intro` replay the opening, `?reset` start over from area 1, `?demo` skip the title.

## How it maps to "Making Collectibles Count"

| Rule                    | Now                         | Open |
|---|---|---|
| Consistent location     | Always a mast on a hilltop  | Second collectible type with its own rule |
| Discoverability         | Ping cone on the ground, song bleed, mast light | A rabbit hole: chain one find into the next |
| Fictional justification | Dead transmitters still repeating | Fallen Earth where radio stations continued to broadcast even as humanity disappeared... what happened there anyways? |
| World building          | A new song, played at every mast/station | A different song per mast/station |
| Character attachment    | None yet | What does the drone want? | Is the drone powered by music? Does it just love music... lol, maybe it's a discoball trying to find music that can bounce off of it and have fun lighting and spins.
| Skillful mechanic       | Reading terrain for high ground | Scan could ask something of you |
| Appropriate reward      | The song, plus a better ping each time | Something the drone itself gains |
| Responsible quantity    | 10 | Sets per region |

## Not done

No real shadows, no Blender assets yet, no voices in the opening (subtitles and beeps
only). 6.4 km takes about 5 seconds to build on a desktop and is untested on a phone.
The opening and the light show have only been run in an automated test browser.
