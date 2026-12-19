# Welcome to Second Spring: feature list

Every feature in the game, by discipline, with where it stands and which release it ships in.
Claude keeps this current as we work. Any push that adds, changes or cuts a feature updates its row in the
same push. The day-to-day work lives in `TODO.md`, models in `ASSETS.md`, the look in `LOOK.md`, and the
history in `README.md`.

**Status:** ✅ in the game · 🔨 partly built · ⬜ not started · ✂️ cut · 💭 idea, not designed yet

**Release:** **itch** = in for the first release (itch.io, Release I) · **later** = a later update or the
phone stores · **cut** = out, and stays out · **?** = not decided yet (each one is a "Decide" item in `TODO.md`)

Last updated: 19 Dec 2026, v0.222.0. (Rows between 0.177 and 0.217 have not all been brought up to date: the stations, songs and editor rows are older than the game.)

---

## Design

| Feature | Status | Release | Notes |
|---|---|---|---|
| Core loop: roll MUSE-8 round one hand-laid map, collect, go home | ✅ | itch | Going home needs every station, poster, video and sticker (100 things) |
| Radio stations (10), found by ping, unlocked by the tuning mini-game | ✅ | itch | Each station carries songs; see Audio for the song count |
| Band posters (15) on club walls, taken with the peel mini-game | ✅ | itch | Dealt once per game; Club Crawl map on each poster's back leads to the next club |
| Videos (5) in the video houses, taken with the unlock mini-game | ✅ | itch | |
| Stickers (70) on MUSE-8's shell, along the roads | ✅ | itch | |
| Sticker reader: a blinker that leads to the nearest sticker | ✅ | itch | Picked up at a Companion station; hot/cold colour bands, "this way" double blink |
| Power lines: Substation 1 and colour-banded pole lines to each video house | ✅ | itch | The way to find every video. White poles dressed in green, with the reserve's sticker and plain colour bands (no numbers). Kept clear of the start and round the Hall's edge; a plain supply line runs behind the tree line from the cooling towers and turbines. The video list shows each video's line colour |
| Video houses hidden in thick woods, reached by an S-shaped path | ✅ | itch | |
| Residents' map: brochure stands at resident places, take one | ✅ | itch | Boxes and Xs at every place with a note |
| "You are here" boards and fingerposts | ✅ | itch | Boards tick places off as you visit them |
| Club Crawl flyers on the poster backs | ✅ | itch | |
| Notes (35 places), read in their own styles | ✅ | itch | Writing is placeholder: see Narrative |
| Stray signals | ✅ | cut | Still counted; decide whether they stay |
| Nests | ✅ | itch | Set dressing only; cut as a collectible |
| Mini-games: tune, unlock, peel | ✅ | itch | |
| Mini-games for station power: wire (turn pieces to join a broken line) and fuse (swap and turn fuses in a control box) | 🔨 | ? | 0.222.0. Built and playable in the mini-game yard; not yet placed at any station in the world |
| Station gates: getting a station working before it can be tuned (boat to the lake mast, Ferris wheel, broken lines, fuse boxes, boathouse code from a note) | 💭 | ? | Joe, 19 Dec: no inventory, reuse what's there (the unlock's code game for the boathouse) |
| Mini-game yard (Debug > Go to): one stand per mini-game to try them | ✅ | cut | 0.222.0. Debug only; goes with the Debug page |
| Ping, with the bar and button | ✅ | itch | Shown as rings, not a word. Hidden once every station is found, back at the end to point home |
| Set-complete celebration | ✅ | itch | Hops, spins, light show, beeps |
| Opening scene, and the ending with the ship's dance party and credits | ✅ | itch | When everything is found, the ship comes back and waits over the drop point. The credits are a trophy case of everything found |
| Districts named as you enter them | ✅ | itch | |
| Companion blinds with lifts | ✅ | itch | |
| Fixed, hand-laid map (the Flower) | ✅ | itch | To be replaced by Joe's new layout |
| Joe's new map layout | ⬜ | itch | Waiting on Joe's file or drawing |
| Fence round the whole map | ✅ | itch | 0.157.0 (`CONFIG.fence`); the model is still to make (ASSETS.md) |
| Time of day that moves | 🔨 | itch | The clock is frozen at the moment; try other times and decide |
| An upgrade tree: finds earn points, points buy tiered upgrades (speed, ping accuracy, sticker reader, more) | 💭 | ? | Joe, 13 Dec. Takes over from "a reward for each find" |
| Stations that take something to reach (on the wheel, out on the lake; things in the way between masts) | 💭 | ? | Joe, 9 to 10 Dec. Goes with the new map layout |
| "The one that got away": a hidden run of notebook notes from the one resident who stayed human, ending underground | 💭 | ? | Joe, 13 Dec |
| Ping: the station is anywhere across the cone, not near its middle | ✅ | itch | 0.218.0, `pingSpread` |
| "Perfect peel!" for a poster taken without a tear | ✅ | itch | 0.218.0 |
| The Hall's porch: he rides up the steps and onto it | ✅ | itch | 0.218.0. `PADS`: raised floors, usable for other buildings |
| Notes unlock new places: collect N notes, piece together a key code, get in (inside the Hall, down the lift, more) | 💭 | later | Joe, 5 Dec. Needs the places themselves designed and built |
| MUSE's Ultimate Playlist | 💭 | later | See `docs/Ideas.md` |

## Engineering

| Feature | Status | Release | Notes |
|---|---|---|---|
| Single-file web game, Three.js, no build step | ✅ | itch | |
| Save and continue (per map) | ✅ | itch | |
| Phone controls (stick, buttons) and PC keys | ✅ | itch | |
| Controller (gamepad): play, every menu, all three mini-games, video controls, free cam chord, prompts in pad buttons, rumble | ✅ | itch | 0.170.0, video controls and free cam 0.177.0. Not the sticker placing in Media, the editor or the tuners. Needs a try with a real pad |
| Map editor (`?edit`): objects, content, terrain, paint, paths, trees, rocks, districts | ✅ | itch | A dev tool; not shown to players |
| Baked map files (map.json, map.dat) | ✅ | itch | |
| Adaptive sharpness and frame-rate readout | ✅ | itch | |
| Performance tuner (render scale, smoothing, sharpen, grass, distances) | ✅ | itch | Debug › Tuning. Computer defaults are Joe's laptop settings |
| Testing keys: V clear view, H hide the HUD, + / − / = speed, Shift+D fly camera (no draw distance) | ✅ | cut | For Joe's testing and trailer shots; decide which stay for players |
| Frame rate and quality pass | ⬜ | itch | Get the FPS and the picture quality up together |
| Real object shadows | ⬜ | later | |
| Hosting: where the build and the music live | ⬜ | itch | The Git history is about 766 MB, the songs about 194 MB. Pick an option before adding songs |
| Debug page (go to, grant all, scenes, look panel) | ✅ | cut | Comes out for Beta |
| Feedback button to the Google Form | ✅ | itch | |
| Sound that mends itself after the phone sleeps (wake on a tap, rebuild if that fails) | 🔨 | itch | 0.218.0. Built and tried in a test browser; needs a real phone |
| Works offline, installs to the home screen | ⬜ | later | Beta gate |

## Art

| Feature | Status | Release | Notes |
|---|---|---|---|
| The look: LOOK.md, key art match, poster light, violet shadows | ✅ | itch | Decided 5 Dec: the world looks maintained; one tone with a palette per set of things; no colour arc; no outlines |
| Sky, clouds and fog to the key art | ✅ | itch | |
| Grass, trees and rocks by biome | ✅ | itch | |
| Station light show, six styles, timed to the beat | ✅ | itch | Check each song's style |
| Promo stickers on the clubs and posters | ✅ | itch | |
| MUSE-8's light beams perform to the beat (fan, sweep, scissor, lighthouse, fountain, wave) | ✅ | itch | |
| One screen at store-page quality | ⬜ | itch | |

## Assets (Blender)

The full list, with what's made and what isn't, is `ASSETS.md`; `python tools/assets_status.py` prints it. 30 of 43 made (5 Dec). Still to make, most-seen first:

| Asset | Status | Release | Notes |
|---|---|---|---|
| A-frame cabins, the residents' homes (enterable) | ⬜ | itch | 50 to 100 across the woods; replaces the pods as where people live |
| Telephone pole | ⬜ | itch | About 270 of them; bands stay in code |
| Perimeter fence section | ⬜ | itch | |
| Substation 1 | ⬜ | itch | |
| Sticker reader | ⬜ | itch | To Joe's turnaround |
| Lift gate at the arrival gate | ⬜ | itch | Model it, or remove it |
| Reader kit, brochure stand, quarter lamp post, walk-loop posts, video house tablet | ⬜ | later | Small, few of each |
| Far low-detail versions of the repeated scenery | 🔨 | itch | |

## Audio

| Feature | Status | Release | Notes |
|---|---|---|---|
| Songs: 45 across 10 stations | 🔨 | itch | At least double on most stations. Depends on hosting |
| Radio in the HUD and the pause menu, presets, "No signal" | ✅ | itch | |
| MUSE-8 motor hum that follows hills, jukes and tumbles | ✅ | itch | |
| UI beeps and MUSE-8 sounds | ✅ | itch | |
| Companion radio inserts (29, script in `docs/Radio Inserts.md`) | ⬜ | itch | Record in ElevenLabs, then wire in |
| Voices for the ship and MUSE-8 in the opening | 💭 | later | From the backlog |

## Narrative and writing

| Feature | Status | Release | Notes |
|---|---|---|---|
| MUSE-8's lines (subtitles) | ✅ | itch | |
| The 35 notes, in their styles (printouts, chats, news, journals, kid notes…) | 🔨 | itch | Placeholder writing; Joe to rewrite in his voice |
| Companion notes: line colours, sticker reader, residents' map | ✅ | itch | |
| Band, club and station names | ✅ | itch | |

## UI and UX

| Feature | Status | Release | Notes |
|---|---|---|---|
| Info column, top left: place, radio or video, counter | ✅ | itch | |
| Boxed compass | ✅ | itch | Under the buttons on an upright phone |
| Pause menu: radio, Media, Map, Settings | ✅ | itch | |
| Video plays in MUSE-8's own window | ✅ | itch | Pause / play, bigger and close buttons (pause added 0.177.0) |
| Every prompt and message on the dark HUD panel | ✅ | itch | |
| Media: stations, posters, videos, stickers, junk | ✅ | itch | |
| Settings, including "Radio always shown" | ✅ | itch | |
| Title screen with the "X of 100 found" count | ✅ | itch | |
| Read and take prompts | ✅ | itch | |
| "Add sticker" button for ten seconds after picking one up | ✅ | itch | 0.218.0. Its own button, so the ping is never held up |
| Action button words (take, tune, watch, peel, unlock) as pictures | ⬜ | itch | From the feedback sheet; the mini-games read those words, so they need reworking first |

## Polish and finish

| Feature | Status | Release | Notes |
|---|---|---|---|
| No placeholder art or text left | ⬜ | itch | Production gate |
| Every screen follows LOOK.md, clear of AI defaults | ⬜ | itch | Production gate |
| Someone else has played it | ⬜ | itch | Alpha gate |
| Debug text and dev shortcuts removed | ⬜ | itch | Beta gate |
| App icon, tab icon, link preview | ⬜ | itch | Beta gate |
| Trailer | 🔨 | itch | Trailer mode (0.197.0): its own set outside the south fence and five shots on a timeline locked to the music, slates on screen; Debug > Trailer or ?trailer. Script in `TRAILER.md`, data in `trailer.json`. Runs to Sunlit Adventure; a timeline (T) edits it in the game (0.199.0). Waiting on the orchestral bed; the montage is recorded in play (stills in `docs/trailer-montage/`) |
| itch.io page: thumbnail, 10-second GIF, short pitch | ⬜ | itch | Release I |
| Price on itch.io: free, pay what you want, or a minimum | ⬜ | itch | Release I |
