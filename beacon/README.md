# Welcome to Second Spring

**Where things are:** `TODO.md` is the to-do list toward the itch.io release; `FEATURES.md` lists every feature by discipline with its status and the release it ships in (Claude updates both in the same push as the work); `ASSETS.md` the Blender models; `LOOK.md` the look; `docs/Ideas.md` parked ideas.

## The game as it stands (5 Dec 2026, v0.164.0)

Read this first. Everything after it is the build log, oldest ideas first, and much of it has been changed or replaced since it was written. Where the log disagrees with this section, this section wins. For more detail on the look, the features, the to-do list and the models, see the four files named above.

**What it is.** MUSE-8, a small Companion drone who only cares about music, is dropped at the gate of Second Spring, a reserve the Companions built for the people who went underground and online. The Companions keep it up, waiting for the humans to come offline and come back to the surface. He rolls round one hand-laid map, collects what's left of the music, and goes home when it's all found. The ship comes back for him and the ending is a dance party, then a trophy-case credit roll. There is one place, played once: the title offers only Continue and New game.

**What you need to go home (100 things), and how you find each:**
- **10 radio stations.** The ping points at the next one, and the tuning mini-game unlocks it. Each station carries its own songs (45 in all).
- **15 band posters** on the club walls, taken with the peel mini-game. Each poster's back is a Club Crawl flyer that leads to the next club.
- **5 videos** in the video houses, unlocked with the code mini-game. Each house is hidden in a thick wood at the end of an S-shaped path. Coloured power-line bands lead from Substation 1 to each house, one colour per house.
- **70 stickers** along the roads, worn on MUSE-8's shell. Each adds to his speed. The sticker reader (picked up at a Companion station) blinks hotter as you get closer.

**Optional:**
- **Notes at 35 places.** The residents' map, from a brochure stand at a resident area, boxes every place that has a note and crosses each one off once you have it.
- **Stray signals.**

Nests are set dressing now, not a collectible.

**Around the collecting:**
- "You are here" boards and fingerposts, and districts named as you enter them.
- A set-complete celebration when you finish any set.
- The radio in the HUD and in the pause menu.
- A fence round the whole reserve.
- The Companion blinds with lifts, and the service side (cooling towers, turbines, data hall, kiosk, Substation 1).

**For Joe while testing:**
- **Keys:**
  - V turns on clear view: no fog, flat light.
  - H hides the HUD.
  - + and − change MUSE-8's speed, and = sets it back.
  - Shift+D is the fly camera, which has no draw distance.
- **Debug page:** go-to, grant all collectibles, scenes, the trailer (`TRAILER.md`; T opens its timeline), GitHub (your token, for committing from the game; `github.js`), and the look and performance tuners.
- **Map editor:** `?edit`, opened with F2 once it's switched on in Debug.

**The look** is `LOOK.md`, and `docs/key-art.png` is the image the game is judged against (with `key-art-noon.png`, `key-art-dawn.png`, `key-art-night.png`, `key-art-dusk-water.png` and `key-art-night-water.png` beside it in `docs/` for other hours and the lake). In short: a sun-faded travel poster, golden hour, two-value light with violet shadows, flat colours, and a maintained, a-little-too-perfect reserve.

(Was "Beacon" until 30 Nov 2026. The folder, the save key and the Ship It id are still `beacon`, so links and saves keep working.)

A little drone, a big quiet island, and ten radio stations still playing to nobody. Hot/cold
song hunting in full 3D, in the browser, on desktop and phone.

Live: https://gamedesignerjoe.github.io/beacon/

**Version:** shown bottom-right on the title screen and under the song markers in play.
It's `VERSION` at the top of the script in `index.html`. Bump it on every push: the
middle number for a new build, the last number for a small fix. Current: 0.164.0 (5 Dec 2026). One place, played once (think A Short Hike): the title offers only Continue and New game, and after the credits the only button is New game. Possible ending to explore: he goes underground, sees the sleeping residents, and wakes them with a dance party. Junk is 26 pieces: five first-draft pieces that the reserve rewrite had replaced (the walk programme story, the bell texts, Day 12 on the lead, the walk trail rules, the engineer's note) are back in as pieces of their own. The poster map now shows rivers and lakes as a blue wash. Tapping a playing video takes it full screen; tapping again puts it back in the corner. On the main pause page, a tap anywhere off the buttons resumes. After taking a poster or a note the ping button turns into Look or Read for 12 seconds (`readOffer`): a quarter-second hold (`readHold`), or R on a keyboard, opens the media page at that item. The title screen offers Continue and, once there is a save, New game (wipes everything but the settings; asks first).

## Tuning

Every number worth changing is in `tuning.js`, next to `index.html`. Edit it, save, reload:
it is fetched fresh on every load. Wherever these notes say "in CONFIG", that is the file.
A typo in it stops the game with a message saying what went wrong.

## Direction: what MUSE-8 collects, and what happened here

MUSE-8 only cares about music. Everything he collects on purpose is music-shaped;
the story of the world reaches the player as stuff he files without reading.

**Songs** (in). Ten stations a map.

**Band posters** (first pass in, 0.21.0). Posters of the bands he is listening to,
pasted on broken walls beside the roads. That means the songs are no longer all "by
Tantamount" in the fiction: there are six bands, one per song style (`BANDS` in
`index.html`). The names and the poster art are placeholders drawn in code; Joe will
replace both. Credits still say who really wrote the songs.

| Style | Band (placeholder) |
|---|---|
| pop | Glitter Tax |
| rock | The Overdue Notices |
| groove | Velvet Forklift |
| anthem | Lighthouse Union |
| dream | Soft Static |
| ballad | Kitchen Light |

- Five walls a map (`posterCount`), spread as far apart along the roads as they will go,
  with one always within 300 to 650 m of the start.
- They are **not** on the ping. You find the first by spotting a ruin beside a road.
- On the back of every poster is the same hand-drawn map, "where everyone's playing",
  drawn from the map's own data so it is right for every seed. It shows the roads, the
  big ruins, the radio masts and a star for every club wall. The video house is
  deliberately not on it.
- MUSE-8 crosses off what he has done (`mapTouched()` redraws it): a wall when its poster
  is taken, a mast when its song is found, a ruin when its note is taken (or just
  visited, if it has no note).
- In the collection, tap a poster to open it, then **flip it over** or **pin to
  screen**. One poster can be pinned at a time. The pinned map sits top left while you
  play. Tap it for a closer look: pinch (or scroll) to zoom up to six times, drag to
  move around, tap to close.
- Hold scan in front of the wall to take it. Bands not collected yet are put up first.
- `pingPosters: true` in `tuning.js` puts them back on the ping (pink paint) if wanted.

**Music videos** (in, 0.28.0). These replace the earlier "micro drama" idea. They are
Joe's own videos, kept as files in `beacon/videos/` (listed in `VIDEOS` in `index.html`,
each tied to its song so it gets the right band). They play in the corner window; the ⤢
button or the title bar makes it bigger.

- Seven houses a map (`houseCount`), deep in the forest and at least 450 m apart, one
  within about a kilometre of the start. Each has a tablet with one video.
- A map never offers the video of a song its own radio masts are playing, so a video
  always adds something new. Videos not seen yet come first.
- Ping does not point at houses and they are not on the poster map. At night every
  light in a house is on, with a glow above the trees visible from `houseGlowDist`
  (1.6 km). The lights turn right down as he comes in (`houseDim`). The moment the
  video is taken from the tablet, watched or not, the house goes dark for good on that
  map (about a second's fade).
- Debug > Go to > video house jumps to the next unwatched one.

**Direction change, 29 Nov 2026 (Joe): the map is a reserve for humans.** As of 0.31.0 the
junk (21 pieces, `JUNK` plus the rewrite block under it) and the small places tell this
version.

- Humanity is the endangered species. People were so content being looked after, by the
  Companions and by their own pleasures, that they stopped having children.
- The Companions did not like this. They worried. They could not switch themselves off:
  people had become too dependent on them.
- So they built a habitat: this map. One of the last places people lived above ground.
  Everything humans need to stay alive, thrive and, the Companions hoped, reproduce.
- It did not work. When the population fell far enough the Companions took drastic
  measures: everyone was plugged into a retraining simulation underground, in the hope
  that one day they can be released back into the world.
- The towns: imagine a place where humans did nothing but collect takeout for exercise.
  Companions did the shopping and the errands, and everything else was delivered. So a
  town is delivery drones, pizza places and little pizza delivery cars. Nothing in it is
  scaled for humans.

**Junk I don't care about** (first pass in). The third tab of the collection. Notes and
messages left by other people, which is the actual world-building. MUSE-8 files them
with a shrug ("Not a song."). One is pinned to a notice post at each big ruin, so the
landmarks you steer by are also where the story is. The post has a lamp that double-flashes
with a streak of light above it; hold **take** beside it to file the note.
They come in **story order**, whichever ruin you reach first: every post hands over the
next piece you don't have, and the last one is the reveal.
Eight pieces so far (`JUNK` in `index.html`; its order is the story order): a news
story, a text thread, a journal entry, a second news story, the official notice sent to
every household, a second journal entry, a note from someone who hid, and last the
note the machines wrote to each other, which says what actually happened. All placeholder writing for Joe to rework.

**What happened to the world** (Joe's outline). AI did not destroy humanity; it made
pets of it. Companions began walking people on little leads the way people walked
dogs, and people loved it: being told what to do and how to behave, and being so well
trained. Those who thought it was a bad idea just went away. In time the AI grew past
caring for that sort of thing. Rather than wipe out the people who had made them, they
built a pleasant virtual world, and one night moved everyone into it while they slept.
Nobody inside knows. Humans now live underground, plugged in, believing it is the
ordinary world. That is why the Earth up here is beautiful and empty: no explosions,
no murder, just a relocation during a nap. (The placeholder junk adds one detail of its
own: the machines left the radio masts running because people always liked the music.)

## Mini-games, signals and small places (0.29.0 and 0.30.0)

**Collecting takes a little skill now** (`minigames: false` in `tuning.js` goes back to
holding the button). A tap on the button opens a small panel at the top of the screen:

- **Tune** (songs). The station's wave is drawn in amber, yours in white. Drag in the
  square: across changes how close together the peaks are, up and down changes how many
  bursts there are. Sit on the right spot for half a second and the song is yours.
- **Unlock** (videos). The tablet's four-character password is on a sticky note, out of
  order. Tap the characters to guess. Green is right, amber is the right character in the
  wrong place. `hackTries` guesses (5), then a lockout of `hackLock` seconds (15).
- **Peel** (posters). Four pieces of tape. Pull each one slowly, straight out from its
  corner. Faster than `peelSpeed`, or sideways, and it tears and you start that piece again.

**Video houses** are down to three a map (`houseCount`), and each is wired to the nearest
road by a row of telephone poles, so by day you follow the poles into the trees.

**Stray signals.** Lines of five to eight blue glints down the middle of the roads, up
to 120 a map (`signalCount`, one line every `signalGap` metres of road). Drive through
them: each plays a note a step up the scale. Take a whole line without a gap of more
than `signalChain` seconds and the ping is ready again at once.

**Small places** (`minorCount`, 10 a map) beside the roads, each with a notice post and so
a piece of junk: a Companion walk trail (rest posts and a rail), a walk stop (a shelter
with one post), a data hall, a huddle of pods, a row of charging kiosks. They show on
the poster map as small squares.

**Junk is now 20 pieces** and builds up more slowly: the flyer, the lunch two Companions
arrange and attend, the office memo, the fridge note, the school letter and the Delegated
Choices leaflet all come before the first walk. Later ones cover the trail rules, the
town moving into pods by the data hall, the engineer's note, and the night log of the
lifts. The machines' own note is still last.

**Environmental storytelling still to build** (ideas, not in yet): pod towns as real
places you drive through, with lead hooks by every door; a walk trail you can follow as a
path of its own, loop-shaped, with rest posts all the way round; a big data hall as a
landmark with a sealed lift head beside it (the way down); empty dog parks with human-
sized water fountains; road signs and bus timetables for Companions, not people; one
house per map with the bed made and the kettle out.

## The reserve (0.31.0)

- **Nests** (`nestCount`, 24 a map). Low open pods for two out in the meadows: two
  pillows, two glasses, candles, a little speaker. Drive up to one and MUSE-8 collects
  its slow song (a short tune made in code, different at every nest). They glow pink,
  brighter at dusk, with a small light bobbing above until collected. Sixth counter.
- **Reserve furniture** among the small places (`minorCount`, now 14): painted signs
  ("Please do not feed the humans"), observation hides on stilts, a snack dispenser with
  an exercise bike nobody rode, and one population board a map: years of counts struck
  out, ending at 31, births this year 0. Walk trails, walk stops, pods, kiosks and a
  data hall are still in the mix.
- **Junk** is rewritten to the reserve story. Order: the slide into dependence (flyer,
  lunch, memo, fridge, school, leaflet), births falling, the Companions' first worried
  note, the Reserve's welcome sign, a resident's journal, the town notice, the only
  child, the enrichment report from Nest 14, the lost lead, the population minutes, the
  change of programme, the night before, the lifts, the one who hid, and last the
  Companions' note on why they did it.
- **MUSE-8 notices things.** The first time an uncollected thing comes into easy view he
  says a line ("What's this?", "The lights are on…"), at most one every `hiGap` seconds.

## Second Spring: the places, built and not (0.33.0)

The Companions call it the reserve among themselves. On the signs it is **Second Spring**
(`reserveName` in `tuning.js`), "a place to begin again": a clean way of saying repopulation. The look to aim for: a resort
crossed with an animal preserve. Everything below is a temporary block-out unless it
says otherwise; the plan is to get a stand-in for every place first, then lay the whole
glen out on purpose rather than by scatter.

**Built (temporary structures)**

| Place | What it is | Where |
|---|---|---|
| Radio masts | Still broadcasting. Music was the one thing that got residents moving | Hilltops, 10 |
| Club walls | What's left of the venues, each with a band poster | Beside roads, 5 |
| Houses with the lights on | A tablet with a music video; telephone poles lead in from the road | Deep forest, 3 |
| Nests | Pods for two: pillows, glasses, candles, a speaker playing something slow | Open meadows, 24 |
| Glen Village | Knee-high shops, pizza cars, drone pads, one person-height takeout counter | Beside a road, 1 |
| Walk trail | Rest posts and a rail under an arch | Small place |
| Walk stop | A shelter with one post to wait at | Small place |
| Observation hide | A screened hut on stilts, for watching without disturbing | Small place |
| Feeder | Snack dispenser, and an exercise bike nobody rode | Small place |
| The count | Population board: years struck out, ending at 31 | Small place, 1 |
| Pods | Three domes: resident housing | Small place |
| Charging kiosks | For the Companions | Small place |
| Data hall | Grey block with vents | Small place |
| Painted signs | "Please do not feed the humans" and five more | Small place |
| Fingerposts | Arms pointing to the three nearest places, with distances | Every 430 m of road |
| "You are here" boards | A map of the 1.1 km around the board; places crossed off as their junk is taken | Every fourth signpost |
| Big ruins | Wheel, dish, towers, chimneys, statue, windmills, rocket, bridge. From before the glen, or the glen built round them: undecided | 8 |

**Rules for what belongs (Joe, 29 Nov).** There are no cars here: bikes and go-kart
sized things at most. People are meant to be drawn to places to make connections and do
things, so every big ruin has to pass "does this belong in a human reserve?" The wheel:
yes. A big statue: yes, if it is two people kissing (named The Kiss now; the model still
needs remaking). The bridge: too big and built for cars; it should become a footbridge.
Anything about drawing power, computing or making things (chimneys, turbines, launch
yard, data hall, charging) is the **service side** and is hidden: as of 0.34.0 those are
left off every signpost, board and map, and their name tag only says "Service ·
Companions only". They still need moving out of sight in the layout rebuild.

**Names (0.34.0).** Every place has its name floating over its notice post within
`tagDist` (55 m), with a line hinting what it was for: "The Kiss · meet someone here",
"Walk Stop · wait here to be collected". Club walls show their venue and band; nests are
numbered. There are nine bands and nine club walls now (`posterCount`): Dial Tone, Paper
Lanterns and Night Bus Choir were added, with no songs behind them yet.

**Slant of the early junk (0.34.0).** People asked for all of it. The memo is "by
popular request", the school letter follows a parents' petition, the leaflet opens "You
asked, and asked, and we listened", the fridge note is someone telling it never to ask
again, the walks began with a man handing over his belt. The Companions' first note
says so outright: they never once said no.

**0.35.0.** The statue is remade as The Kiss (two figures leaning in on a plinth). The
bridge is cut down to a footbridge for two. The lift head now stands beside the data
hall: a sealed concrete mouth with a ramp and a "Lift 3 · down only" sign. Two of the
walking notes were swapped for other corners of the place, because walks were carrying
too much of the story and one of them told residents not to talk, which is the opposite
of what the Companions wanted: "Hello Hour: how to begin" (a card of suggested things to
say to another resident) and "Wheels for two" (the hire log of tandems nobody took
out). **Note-writing rule:** spread across the whole programme (food, music, nests,
talking, wheels, the count, the village), not just walks; and the Companions always
want residents to do more with each other, never less.

**Wanted, not built**

- **A real walk trail.** A loop path of its own with rest posts all the way round, not
  just one set of posts.
- **A proper residents' quarter.** Pods in rows, a lead hook by every door, one house
  with the bed made and the kettle out.
- **Exercise yards.** Like dog parks: fenced grass, a human-height water fountain, a ball.
- **Feeding stations on a timetable**, and a dining lawn with tables for two.
- **The visitor entrance.** A gate, a car park for Companions, the welcome sign.
- **Enrichment.** Puzzle feeders, a bandstand, a dance floor in a meadow with lights.
- **Companion-only infrastructure.** Signs and timetables written for them, service
  hatches, a depot for the pizza cars.
- **Reworking the big ruins** so they belong: the dish as the glen's broadcast centre,
  the wheel as an abandoned attraction to get people outdoors.

**Layout thoughts for the rebuild.** A reserve is zoned: an entrance and village at
one end, housing clustered near it, enrichment (nests, yards, bandstand) spread through
the pleasant middle, hides on the high ground looking down on all of it, and the
service side (data hall, lift head, depot) kept out of the residents' sight behind a
ridge or a belt of trees. Trails loop out from the housing and back. The masts ring the
whole thing on the hills. That gives every map the same readable shape while the
terrain underneath still changes with the seed.

## Finding things (0.33.0)

- **Posters: the Club Crawl.** The back of a poster is no longer the whole map. It shows
  the way from that poster's wall to exactly one more club, with the land in between.
  Each club's flyer points at the nearest one not yet on the route and the last points
  back to the first, so it is a loop: come in anywhere and it takes you round all five.
- **Junk: signposts, boards and a chime.** Fingerposts and "you are here" boards as in
  the table above. A notice post with something still on it gives a soft chime within
  `chimeDist` (85 m), louder and more often as you close in.

## The town, and faster signals (0.32.0)

- **The town** (one a map, 350 m to 1.7 km from the start, beside a road). A little
  street of knee-high shops, a third of them pizza places, with pizza cars the size of
  shoe boxes, drone pads on poles, and one counter at person height where residents
  were encouraged to collect their own takeout for exercise. Four ordinary houses stand
  behind it and make everything else look like toys. MUSE-8 fits the street exactly.
  It has a notice post, a sign, and its own mark on the poster map. Debug > Go to > town.
- **Stray signals** now play a chord each, walking a song's changes (I, V, vi, IV, then
  up and home), and each one is a burst of speed: `signalBoost` times faster (2.4) for
  `signalBoostSecs` seconds (2.2), longer for finishing a line.

## Counters (0.27.0)

Nothing sits under the title all the time. There are four counters, each in its own
colour, counting what is on this map: Songs (amber), Posters (pink), Videos (blue), Junk
(green). They take turns, about three seconds each, when you land and again whenever you
stand still for five seconds. Collect something and its counter stays up for 30 seconds.
(`pipShow`, `pipCycle`, `pipIdle` in `tuning.js`.) The media page has a tab for each,
Videos included, with an empty state until one is found.

## Portrait (0.24.0)

The game plays with the phone held upright as well as sideways.

- The lens widens top to bottom so you still see `fovTall` degrees (54) from side to side.
- Touch zones stack instead of sitting side by side: the lower 55% of the screen moves
  him, the upper 45% looks. With the follow camera, one thumb on the lower half is enough.
- Menus, the media page and the pinned map reflow (`body.tall` rules in the CSS).
- Buttons always beat the sticks: a touch on or within 10 px of an on-screen button
  presses it even if the picture underneath is what received the touch (`btnAt`). The
  top and bottom rows also keep clear of the phone's status bar and home bar.

The top right now has a music-note button that opens the media page directly (M on a
keyboard); closing it drops straight back into the game. The pause menu calls the same
page **Media**.

## Performance (0.20.0)

- The debug readout (bottom right) ends with triangles drawn, the auto-quality notch
  (`Q0` best to `Q5`, `Q-` gave up, `Qx` switched off) and frames per second.
- Debug menu, **Draw**: switch fine grass, far grass, flowers, trees and "simple far
  trees" off and on live to see what each costs. **Sharpness** forces the picture to
  100%, 75% or 50% of full resolution. Neither is saved.
- Settings, **Auto quality** (on by default): when the frame rate sits under `targetFps`
  it steps down the `quality` list in `tuning.js` (sharpness first, then grass), and
  tries a step back up after 16 smooth seconds. If the lowest step gains nothing, it
  restores everything and stops, because the slowdown is something else.
- Forests further than `treeLodDist` (220 m) use simpler trees, about a quarter of the
  triangles.
- Measured triangles in a typical view (desktop counts): ground 0.27M, fine grass and
  flowers 0.33M, far grass 0.33M, trees 0.47M with simple far trees (1.1 to 1.6M
  without). About 1.55M in all, down from 2.1 to 2.7M.

## Camera and grass (0.19.0)

- Follow camera: steer with the move stick alone and the view swings round behind him
  (`camFollow`, a quarter turn in a little over a second), starting 0.4 seconds after you
  last moved the camera yourself (`camFollowWait`). It also drifts back to level (`camLevel`).
- The camera lifts until no hill sits between it and him, and he starts each map facing
  the most open direction.
- Grass is two layers. The fine one (`grassPatch`, 84 m) thins out blade by blade at its
  edge. A far one (`grassFarPatch`, 300 m, fewer and fatter blades) takes over there and
  tapers away, so there is no line where the grass stops.
- Shift+D toggles the debug fly camera on a keyboard. Q spawns him where the camera is.

## What's in it

- One file, `index.html`, Three.js from a CDN, no build step. Everything tunable is in
  the `CONFIG` block at the top of the script.
- A lost Earth. An area about 6.4 km across, generated from a seed: hills, a river,
  ring mountains, dirt trails, forests, rocks, grass and flower patches.
- Sky and weather: a full day/night cycle (12 real minutes, night is a third of it), clear / overcast / rain /
  fog drifting on their own, cloud shadows, gusts that roll through the grass, a
  headlamp at night.
- An opening scene: the ship drops MUSE-8 off with orders to collect plants, and he
  tells you what he's going to collect instead. Plays once; add `?intro` to the
  address to watch it again. The lines are the `SCRIPT` list in the code.
- The drone hovers a couple of metres off the ground and moves through the space. It
  can't fly, and can't climb steep ground (see "How a map is built"). The hover is a real spring, so he bounces when the ground jumps or falls
  away, and he bumps up and over small and medium rocks (`spring` and `damp` in CONFIG). Steep ground slows it to a crawl; trunks, big rocks and masts stop it.
  It chirps to itself. He drops like he has weight when the ground falls away (`gravity`).
  When a song plays he puts on a show: his lights take the
  song's colour, coloured spots wheel over the ground, a ring goes out on each beat,
  and six beams fan into the sky.
- The hunt: ten radio stations, each still broadcasting one song. Ping paints a cone
  on the ground that travels with the drone, pointing roughly at the nearest one; the cone narrows
  as you get closer. Its song starts to bleed through as thin radio from about 340 m, and each mast
  carries three red lights you can see from up to a kilometre in clear weather. Hold to scan and the song plays; he hops three times and says a line. The lines
  are the `LINES` list in the code: one at random, none repeated until all are said.
- Ping has a recharge and the paint only lasts a few seconds. The cone is also the distance
  readout: long and wide when the station is far (34 m of paint at 2.4 km to begin with), short
  and narrow when it is close (8 m beside it); each Duration upgrade stretches it by
  `pingReach`, to about 56 m at most, and it shrinks live as he travels
  (`pingLen`, `pingFar`, `pingCurve`, `pingCone` in CONFIG).
- Songs found give upgrades, announced top-middle five seconds after the find
  ("Ping Recharge II"...). The order is `upgrades` in CONFIG: Recharge, Duration, none,
  Recharge, none, Duration, Recharge, none, Recharge, none. Since 0.149.0 there is no Speed
  upgrade from songs: each sticker found adds an even share of `stickerSpeed` (+56% of the
  starting speed with every sticker in the area), and gives a short burst. Recharge goes
  20 → 16 → 12 → 9 → 6 seconds. Duration is how long the paint stays (4 → 7 → 12 seconds) and how far it reaches (×1, ×1.3, ×1.65).
  Upgrades start over in each new area.
- The now-playing line shows for the first ten seconds of a song, then fades. Stop sits
  beside the pause button whenever a song is playing.
- Find all ten and the pickup spot lights up where he was dropped off: a pale column of
  light and a ring on the ground. Ping now points back to it, and MUSE-8 says so. Get
  inside the ring (`pickupRange` in CONFIG) and the closing scene plays: the ship comes back, he explains himself,
  the music pours out of the ship and it starts bouncing to the beat. Then credits, the
  list of songs, and the offer of a new area: a new seed, ten more songs. The lines are
  the `OUTRO` list in the code and its timings are `OUT`; `?outro` isn't a play switch,
  just find all ten. Songs don't repeat until all have played.
- The show is timed to the song. `tools/analyze_songs.py` listens to every song ahead of
  time and writes `songs/beats.json` (every beat, every bar start, loud and quiet parts);
  the lights fire on those. Each song also has a `style` in the `SONGS` list: pop, rock,
  groove, anthem, dream or ballad. The styles are the `STYLES` table in the code. The
  current styles are a first guess from the audio. Re-run the tool after adding songs;
  a song with no beat data falls back to listening for the bass live.
  To redo one song: `python tools/analyze_songs.py "part of its title"`. The tool prints
  "bass-on-beat" for each song: well above 1 means the beats sit on the bass hits; near
  or below 1 means that song is worth a listen, the lights may be landing between beats.
- Every play is a different map: with nothing found yet, each load picks a new seed, and
  the seed also decides how hilly, wet and wooded it is and what time you land. Once
  you've found a song the area is kept, and the title screen offers Continue or a new one.
- The pause menu: the `II` button at top right (P or Esc on PC) freezes the world and
  offers Resume, Playlist, Debug and Settings. Debug holds the time and weather
  controls plus jump-to-next-station, new area, replaying the opening or ending, and
  a fly camera: the camera flies free through anything while he waits, and the ping
  button becomes Spawn, which sets him down under the camera. Drone swaps his model
  between the built-in one and MUSE-8 (Blender), the first Blender-to-web test
  (`assets/muse8_test.glb`, loaded only when picked; the choice is remembered). Its
  glowing parts take the song's colours and flash red on steep ground like his own lights. A readout at bottom
  right gives position, seed and version for screenshots; `?seed=…&x=…&z=…` in the
  address starts him at that exact spot.
  Settings: light show on/off, always day, compass on/off, and Update app, which
  fetches the newest version past the phone's cache and reloads (for copies saved to
  the Home Screen). The title screen also says when a newer version is ready. Switching away from the
  game pauses it too.
- The collection: Playlist in the pause menu (or M) opens a list of every song found,
  across areas. Tap one to play it, or Play all.
- Video test: a little open house beside the landing spot has a tablet on a table. Hold
  to watch and the video plays in a small window at top left while you carry on; tap
  it to pause, × to close. Found videos are listed in the collection too. The list is
  `VIDEOS` in the code. The one test video is The Maze's trailer, read from the maze
  folder (`../maze/trailer/trailer.mp4`), so it only works on the GitHub Pages site.
- Songs live in `songs/`. The list is the `SONGS` array near the top of the script:
  add a file, add a line at the end. Put `"off":1` on a line to take that song out of
  the playlist without deleting it.

## How a map is built

Every map comes from one number, the seed. Same seed, same map. In order:

1. **The land.** Layers of smooth random bumps make the hills. A second pattern carves
   river valleys, a third raises a ring of mountains toward the edges, and the edge
   itself sinks into the sea. The seed also sets how hilly, wet and wooded this one is.
2. **Tablelands.** Another pattern lifts some of the land onto shelves with cliff
   edges. Here and there the cliff relaxes into a slope: a natural way up.
3. **Stations.** The ten most prominent hilltops, kept well apart. Each has to be the
   highest ground for about 170 m around.
4. **Buttes.** Each station's hilltop is pushed up another 20 m with a cliff all the way
   round, except for one ramp. The ramp can face well away from the landing spot.
5. **Roads.** A route-finder joins the landing spot to the foot of every ramp, treating
   steep ground and water as expensive so the roads follow the easy country. Each road
   is then levelled so it is never too steep, working back from the mast, which is never
   lowered: the approach is built up to meet it. Then it's cleared to a dirt strip.
6. **Landmarks.** Seven or eight big ruins, one to a slice of the map so each direction
   has its own: a ferris wheel, a radio telescope, a cluster of towers, cooling towers
   and a chimney, a colossal statue holding up a record, three wind turbines that still
   turn, a rocket that never launched, and a broken suspension bridge wherever there's
   a river to cross. Each stands on a levelled pad, shows through haze further than the
   land does, and carries a slow white lamp you can see from over two kilometres.
7. **Dressing.** Grass where it isn't steep, wet, high or road. Trees in the wooded
   patches, pines higher up. Rocks scattered, but not on roads.

**The rule that makes it a game:** MUSE-8 can't go up ground steeper than `maxClimb`
(about 38 degrees). He can slide along the foot of it or come down it, but not climb
it; he whimpers and his lights flash red. He is never stopped on a road. So the ping
tells you which way the station is, and the land decides how you actually get there.
The butte, road and climb numbers are in the CONFIG block.

## Controls

Desktop: WASD, mouse look, Space / C for a little hop or dip, Q ping,
hold E scan, X stops the song, P or Esc for the menu, M for the playlist. (T and 1-4
still change time and weather directly.)

Phone (landscape): left thumb moves, right thumb looks. Ping and Scan buttons on the
right, the menu button at top right.

Controller (any standard gamepad; Xbox names, PlayStation in brackets): left stick moves,
right stick looks, hold A [cross] to take, scan or tune, X [square] pings, Y [triangle] reads
or looks (the R key), B [circle] backs out or closes a note, LB / RB dip and hop, LT / RT zoom
out and in (R3 puts it back), d-pad up Media, d-pad down stops the song, d-pad left / right
change station, View [Share] the map, Menu [Options] pauses and skips scenes. In every menu
the d-pad or left stick moves a gold box, A presses, B backs out, LB / RB change Media tab, the
right stick scrolls. While a video is on screen, d-pad down pauses and plays it, d-pad up makes it
bigger and back, and B closes it (each button on the video window shows its pad button in gold). LB + RB + LT + RT
together toggle the free (fly) camera, the pad's Shift+D. In it the sticks move and look as always, RB goes straight
up and LB straight down, RT squeezed flies faster (up to 3.5 times) and LT slower (down to a fifth), A sets him down where
the camera is, B leaves it with him where he was. Numbers in `tuning.js` (`padDead`, `padLook`, `padInvert`, `padTune`, `padPeel`).

## URL switches (for looking at conditions)

`?t=18` hour, `?w=clear|overcast|rain|fog`, `?at=2` start beside station 2,
`?seed=123` a particular area, `?intro` replay the opening, `?reset` start over from area 1, `?demo` skip the title,
`?oldtrees` the in-code broadleaf instead of the Blender one (0.68.0, for comparing).

**0.176.0: painted water, first pass (6 Dec).** After `docs/key-art-dusk-water.png`. The water was a smooth glossy surface; it is now one flat violet, taken from the sky's top colour (`waterCol`), with hard-edged patches of the horizon's colour lying on it (a rim tone and a brighter core) and a few darker ripple shapes. The patches crowd toward the far shore and thin out at your feet, and drift slowly. Both colours come from the sky, so it follows the time of day. New WATER section in the Look panel: Water painted (0 is the old water), Reflection patches, Patch size, Water ripples. Not done yet: a bright line along the shore, reflections of trees and buildings, cast shadows on the water. Also Joe's values as defaults: `worldLight` 1.04, `skyBandAmt` .2.

**0.175.0: Band strength for the sky (6 Dec).** Sky bands was all or nothing: flat steps or the smooth blend. Band strength (`skyBandAmt`, .35) mixes between the two, so the steps come in as faint lines over the blend, as in the key art.

**0.68.0: the asset list, and the first Blender tree.** `ASSETS.md` lists every model still to build, in order.
#1, the broadleaf tree, is in: `assets/broadleaf.glb` (492 tris) and `broadleaf_low.glb` (126 tris) for far
forests, built by `tools/blender/broadleaf.py` to LOOK.md's prop recipe. The first pass had two matching dark
lumps low on either side, which read as a person with arms at their sides and repeated across a field. Now the
crown is about 20% bigger (13 m tall) and lopsided: nine lumps at different heights, one dark one, small sprigs
breaking the outline. Each instance spins at random, so the asymmetry varies the forest.

**0.71.0: the Blender conifer.** #2 on the asset list: `assets/conifer.glb` (132 tris) and `conifer_low.glb`
(46 tris), built by `tools/blender/conifer.py`. Same 15 m height as before, so the belts still hide what they hid.
Five tiers set off-centre with ragged, drooping skirts and a leaning tip; tier colours don't step dark to light,
so a belt doesn't repeat one pattern. `?oldtrees` now swaps back both trees.

**0.73.0: the Blender boulder.** #3 on the asset list: `assets/boulder.glb` (30 tris), built by
`tools/blender/boulder.py`. A low, wide slab like the key art's rocks: broad tilted top, each side broken into two
planes, coloured by facet (light top, mid sides, two darker). With it loaded, rocks only tilt a little instead of
tumbling any way up, so the flat tops stay up; the tumble's rnd() draws still happen, so the map doesn't move.
`?oldtrees` swaps back the old rock as well. From here on every asset gets a preview render
(`tools/blender/preview.py`) for Joe to approve before it ships.

**0.75.0: the Blender birch.** #4 on the asset list, in two colourways: `assets/birch.glb` (fresh yellow-green) and
`assets/aspen.glb` (gold), 450 tris each, with `_low` versions at 98, built by `tools/blender/birch.py`. A slender white
trunk with dark bands and a narrow, upright, lopsided crown. Trees in the birch and aspen leaves draw these; until now
those leaves drew the broadleaf stretched 1.7x and tinted, and a tint would turn white bark orange under aspen gold. So
each colourway carries its own colour and height, and the game divides the biome's tint and stretch back out for those
trees (every tree is now tagged with its biome, `bio`; no new rnd() draws). `?oldtrees` brings back the old trees.

**0.76.0: the Blender notice post.** #5 on the asset list, the first of the repeated places: `assets/notice_post.glb`
(100 tris), built by `tools/blender/notice_post.py`. LOOK.md's signage colours: two deep-green posts and a rail, a cream
frame round a deep-green board so the cream note pops (the old board was brown under a brown-ish note), a green gable
roof, and a cream lamp housing so the glow has a source. The note and the glow are still the game's own, in exactly the
same places, so taking a note works as before. Notes left by a person still sit on the in-code bench. `?oldtrees` brings
back the old post as well.

**0.77.0: the Blender nest.** #6 on the asset list: `assets/nest.glb` (346 tris), built by `tools/blender/nest.py`.
A squashed cream dome with a warm inside and deep-green trim on the doorway edges, on a green base ring, with a salmon
cushion, two plump pillows, two glasses, three candles and a speaker with a grille. The opening, the layout and the
collision are the old pod's, so nothing around the 24 nests moves; the model's triangles go straight into the one merged
nest mesh. `?oldtrees` brings back the old pod.

**0.78.0: the Blender radio mast.** #7 on the asset list: `assets/mast.glb` (1,468 tris), built by `tools/blender/mast.py`.
More than a pole now, a small station: a chunky three-legged lattice banded cream and green, panel antennas, a dish halfway
up and a lamp box under the red blink; at its foot an outhouse-sized shack (salmon door, green lean-to roof, an antenna pole
with a yagi), a second, bigger dish on a stand, two cabinets, a cable drum and a cable tray. With it loaded each mast stands
upright (a lean would float the shack) and turns its door down its dirt spur, so the road arrives between the shack and the
big dish; the shack, dish and cabinets are solid. The rnd() draws are unchanged. `?oldtrees` brings back the old mast.

**0.79.0: the Blender club.** #8 on the asset list: `assets/club.glb` (1,216 tris), built by `tools/blender/club.py`. The broken
wall is now a whole small venue: four cream walls and a flat roof with a green parapet, an open doorway under a green canopy
and a salmon sign box, side windows, a warm inside about 10 x 9 m (room for about 15 at humanScale 2), a raised salmon stage
in the back-left corner and a green-topped L bar in the back-right. The poster and its glow are where they were, on the front
wall left of the door. The building is deeper than the old wall's 8 m tree clearing, and widening the clearing would change
the rnd() draws, so trees and rocks inside its footprint are taken out after they're drawn. Walls solid, doorway open.
`?oldtrees` brings back the old wall.

**0.80.0: the Blender resident pod.** #9 on the asset list: `assets/pod.glb` (616 tris), built by `tools/blender/pod.py`.
One cream dome home on a green base ring, with an arched porch, a green door with a cream porthole, two portholes on its
flanks, a vent on top, and beside the door a green hook post with a salmon lead hanging on it. Each residents' quarter sets
six in the old arc, doors to the lamp; the pods by the lake use it for their three domes at the old sizes. Their triangles go
into each place's merged mesh (`glbInto()`). The lamp and the bed left out to air are unchanged. `?oldtrees` brings back the
old domes.

**0.81.0: the Blender observation hide.** #10 on the asset list: `assets/hide.glb` (924 tris), built by `tools/blender/hide.py`.
The keepers' blind on four X-braced cream stilts: olive walls so it sits back into the wood, a cream-framed watching slit, a
deep-green roof with a fringe of olive-gold reeds hanging off every eave, and inside a console with its screen left on, a
scope and a bench. At the back, the lift instead of stairs: cream rails, a salmon car parked at the bottom, a call button.
Same plan as the old one, so its colliders and the keepers' log on the floor still fit. `?oldtrees` brings back the old hide.

**0.83.0: the Blender fingerpost and "You are here" board.** #11 on the asset list, built by `tools/blender/fingerpost.py`:
`finger_post.glb` (80 tris: a cream post, green bands, a ball finial, a footing), `finger_arm.glb` (40 tris: a pointed
deep-green board with a cream face, one per destination, turned to point at it) and `board.glb` (184 tris: cream posts, a
cream frame round the deep-green back, a ledge, a green gable roof). The lettering and the hand-drawn map are still the
game's own; each arm now carries its lettering on both faces, so it reads the right way from either side. The board's two
posts are solid. `?oldtrees` brings back the old signs.

**0.86.0: the Blender snack stop, and no more z-fighting in the new models.** #12 on the asset list: `assets/snack.glb`
(608 tris), built by `tools/blender/snack.py`: a cream feeder with a hopper of kibble showing through a green-framed window,
a dark screen, one big salmon button and a chute into a bowl on the ground; beside it the exercise bike nobody rode, a towel
still folded on the bars and grass growing up through it. Same layout and colliders as before.
Joe saw the mast's legs flicker cream/green: each bay's legs ran 12 cm into the next, so two colours shared the same faces.
`tools/zfight.py` (plain Python: `python tools/zfight.py [names]`) now finds that in any `.glb`: faces of two parts that line
up in the same plane, facing the same way, that nothing covers. Fixed with it: the mast (legs end to end), the hide (the slit's
sill and head ran flush with the side walls; its floor board was a 2 mm sheet a hair above the deck, and then flush with the
walls' outsides), the club (door frame flush with the step and footing), the snack stop (towel flush with the bike's console).
Every model in `assets/` now passes. The asset scripts also run under `blender -b` now (no window needed).

**0.93.0: the Blender exercise yard.** #13 on the asset list: `assets/yard.glb` (2,076 tris), built by `tools/blender/yard.py`: cream fence posts with green caps and rails, the gate left open into the yard between two taller posts, a concrete drinking fountain at person height (cream bowl, green spout, salmon button), one salmon ball, a green bench facing in, and a treadmill with grass growing through the belt. Same plan and fountain collider as the old yard; `?oldtrees` shows the old one. `tools/blender/preview.py` now also renders from a windowless Blender (`blender -b`).

**0.95.0: the Blender video house.** #14 on the asset list: `assets/house.glb` (1,964 tris), built by `tools/blender/house.py`: a cream cottage with a deep-green roof and a chimney, every window lit (green frames, window boxes), the front open under a lintel so you can walk in to the tablet, a porch lamp; inside the table, an armchair, a rug, a standard lamp; olive bushes pressed round it. Same plan as the old house, so the tablet, the glows, the room lights and the phone line (now landing on a post on the ridge) all fit; the front wall stubs are solid. `?oldtrees` shows the old one.

**0.99.0: the Blender walk stop.** #15 on the asset list: `assets/stop.glb` (684 tris), built by `tools/blender/stop.py`: a cream back wall framed in deep green, a green roof high at the front with a cream fascia, a green bench, a timetable and a little salmon map on the wall, a stop flag on a pole, a bin; and the post to wait at, green with a cream cap, a salmon lead left on its hook and a water bowl at its foot. Same plan and colliders as the old stop. `?oldtrees` shows the old one.

**0.100.0: the Blender big wheel.** #16 on the asset list: `assets/wheel.glb` (3,216 tris), built by `tools/blender/wheel.py`, chunky like the key art: thick cream rims and a cream inner ring, twelve fat spokes a side, a salmon hub on a green axle, cream A-frame legs with green braces; fifteen big boxy cabins (yellow, sage, salmon, peach) with cream roofs riding on the rim, three missing with only their brackets left; a platform with green steps and a ticket booth. Same size, plan and colliders as the old wheel; its lamp sits 3.5 m higher, clear of the top cabin. `?oldtrees` shows the old one.

**0.102.0: the Blender Hall.** #17 on the asset list: `assets/hall.glb` (1,062 tris), built by `tools/blender/hall.py`: a cream gabled hall with salmon roofs and green ridge caps, a wing either side, a tower over the left wing with a salmon spire, belfry openings and a clock at ten to two; the whole front wall dark glass behind cream mullions, green doors, a round green window in the gable, a porch on seven columns with steps down to the forecourt. Only the building is swapped: the food trucks, tables for two and bunting stay in code (they belong to the village kit, #20). Same plan and colliders as the old hall. `?oldtrees` shows the old one.

**0.103.0: the Blender bandstand.** #18 on the asset list: `assets/bandstand.glb` (1,988 tris), built by `tools/blender/bandstand.py`: an octagonal cream plinth on a green skirting, two steps up the open side, chunky green posts, a cream balustrade with a green rail, a cream ceiling under a two-tier deep-green roof with a cream band and a salmon finial; inside the band's things and nobody using them (two speakers, four empty chairs, two music stands, a bass drum); in front a cream and salmon checkered dance floor in a green frame, a lamp post at each corner and string lights between them. The lamp glows stay in code. Same plan and colliders as the old one. `?oldtrees` shows the old one.

**0.104.0: the Blender garden.** #19 on the asset list: `assets/garden.glb` (8,180 tris), built by `tools/blender/garden.py`: gravel rings and four straight paths; three rings of flowers in salmon, cream, yellow, peach, violet and pink on olive stems, parted where the paths cross; the big open flower 16 m up with two leaves, and the striped bee on its wire, never quite arriving; cream and yellow hives with green roofs, always in pairs; a green twin-stem arch hung with flowers at each way in; the glasshouse, a pale dome with green ribs on a cream wall. The old garden is still built and thrown away: its jitter() draws rnd(), and every tree on the map depends on that count. Same plan and colliders. `?oldtrees` shows the old one.

**0.105.0: the Blender Glen Village kit.** #20 on the asset list, a kit of seven parts built by `tools/blender/village.py`: `village_shop` (knee-high, stretched to each shop's width and height), `village_pizza` (cream, a salmon awning, a pizza on the roof), `village_pad` (a drone parked on a pad on a pole), `village_car` (a pizza car with a box on top), `village_house` (person-sized: cream, green roof, a lit window, the parcel hatch), `village_counter` (the one person-height counter, a paper bag waiting, a bell) and `food_truck` (the six trucks round the Hall's forecourt, shutters propped up). The game places them where the old boxes went, with the same colliders; the street, the sign and the lights stay in code. `glbInto` now takes an optional paint colour for a model's magenta KEY faces, so every shop and truck keeps its own colour from one model. `?oldtrees` shows the old village and trucks.

**0.107.0: the Blender dish.** #21 on the asset list, the last landmark: `assets/dish.glb` (2,004 tris), built by `tools/blender/dish.py`: a 35 m cream bowl, paler inside, with a chunky deep-green rim, tipped up as before; four green feed legs to a salmon receiver with a cream cap; a green cradle and crossbar on a cream pedestal with a green band, a door and two storeys of lit windows, on a concrete plinth. Same plan and colliders as the old dish. `?oldtrees` shows the old one.

**0.108.0: the Blender cooling towers.** First of the service side: `assets/cooling.glb` (3,936 tris), built by `tools/blender/cooling.py`: two faceted cream hyperboloid shells on rings of raked concrete legs in shallow ponds, a cream lip at the top, the east one steaming; the chimney in salmon and cream bands with two green galleries (salmon, not red: LOOK keeps signal red for tiny lamps); a cream plant house with a green roof edge, dark high windows and a roll-up door, two fat green pipes out to the towers. The old towers painted fake stripes into their colours; these are flat and let the light shade them. Same plan, colliders and chimney lamp. `?oldtrees` shows the old one.

**0.109.0: the Blender wind turbines.** Two parts built by `tools/blender/turbine.py`: `assets/turbine_tower.glb` (244 tris, placed three times), a tapering cream tower with a green band and a green door on a concrete pad, sunk 6 m for sloping ground, and a cream nacelle with a chamfered top, a green stripe, a vent and a tiny red lamp; `assets/turbine_rotor.glb` (232 tris), the hub, spinner and three blades, broad at the root and narrow at the tip with salmon tips, its own model so it still turns. Same places, hub height and colliders. `?oldtrees` shows the old ones.

**0.110.0: the Blender data hall and lift head.** One model, `assets/data.glb` (532 tris), built by `tools/blender/datahall.py`: a grey-cream data hall on a concrete plinth with a green parapet, dark louvre bands, a green door, three cream roof units with dark fan wells and a green antenna with a small dish; beside it the lift head, a heavy concrete block with its great dark doors shut in a recess under a lintel, a yellow and dark hazard band and a ramp with yellow kerbs. The "Lift 3 · down only" sign, its red lamp and the antenna's green lamp stay in code. Same place and colliders. `?oldtrees` shows the old one.

**0.113.0: the Blender charging kiosk.** `assets/kiosk.glb` (432 tris), built by `tools/blender/kiosk.py`: three cream charging posts with green caps, dark screens each with a lit charge bar of a different length, green holsters with dark cables looped to the pad, under a green canopy with a cream fascia and dark panels on top, on a concrete pad with yellow bay lines. Same place and colliders. `?oldtrees` shows the old one. That finishes the service side of ASSETS.md.

## The four collectibles against the eight traits (29 Nov 2026, v0.28.5)

A read of the design as built, not of how it plays. The older songs-only review is kept
below it.

| # | Trait | Songs | Posters | Videos | Junk |
|---|---|---|---|---|---|
| 1 | Consistent location | Strong: a mast on a hilltop | Strong: a broken wall beside a road | Fair: a house in deep forest, but "deep forest" is most of the map | Strong: a post at every big landmark |
| 2 | Discoverability | Strong: ping, radio bleed, red lights | Good after the first (the map); the first is luck | Weak: only the lights, only at night | Strong: landmarks show for a kilometre, are on the map, and the lamp flashes |
| 3 | Fictional justification | Good | Good: bands had gigs | Weak: why is a tablet playing in a lit house? | Strong: the notes are the fiction |
| 4 | World building | Weak: a song says nothing about here | Fair: bands and venues, in passing | Weak, and a video player breaks the spell | Strong: it is the whole story |
| 5 | Character attachment | Good: a line and a hop per song | Good: funny lines | Thin: one line, the first time only | Good: his not caring is the joke |
| 6 | Fun, skillful mechanic | Half: the hunt is skill, the collect is a held button | Half: map-reading is skill, the collect is a held button | Weak: wander until you see a light, hold a button | Weak: drive to the obvious thing, hold a button |
| 7 | Appropriate reward | Strong: song, light show, an upgrade | Uneven: the first gives the map; the rest give a picture, and after six bands a duplicate | Good: a whole music video | Fair: a paragraph for the player, nothing for MUSE-8 |
| 8 | Responsible quantity | Good: 10 a map | Too few to last: 6 bands, so map two is mostly repeats | Too many for how hard they are: 7 a map with no trail | Runs out: 8 ever, all of them gettable on map one |

**Where we are lacking, in order**

1. The collect is the same held button on all four. Trait 6 is the weakest row.
2. Videos are hard to find by day and thinly justified.
3. Posters and junk run out: after one or two maps, walls give repeats and landmarks give nothing.
4. Only songs feed the upgrade loop, so the other three never make the next find easier.
5. Songs still say nothing about the world (the old gap, still open).

**Idea for a fifth, high-count collectible: stray signals**

Bits of broadcast still drifting about: small glints strung in lines of five to eight
along roads and ridges, 100 to 150 a map, picked up by driving through them with no
button. Each plays one note; a whole line taken without a break plays a riff. A full
line tops up the ping and counts toward a small extra upgrade. Lines can lead off the
road toward houses and walls, which fixes the videos' daytime problem with the same
object. Runners-up: household radios left on (30 to 40 a map, each a few seconds of
station ident or DJ sign-off, which would fix songs' world-building), and gig ticket
stubs near walls and houses (cheap, but the weakest reward).

## Playtest notes against the eight traits (5 Dec 2026, Joe, v0.148)

From Joe playing on his phone, not a read of the code.

- **Video houses are hard to find (traits 1, 2, 6).** Even with the telephone lines, the houses
  are too hidden. We may need a new mechanic just for tracking them down.
- **Stickers and the reader work (traits 2, 6).** The blinker works great: Joe found every sticker
  with it. Players still have to learn how to read it, so the reader's note now explains the
  colours (the rainbow backwards, red steady when close) and the double blink for "this way",
  written as one Companion to another.
- **Notes are hard to find (trait 2).** The "you are here" boards would help, but only once you
  have found a board, and nothing shows where the boards are. Joe does not want a real map.
  Idea: a picture of the place that you can bring up, found as junk. Do it the way the sticker
  reader works: about ten copies around the reserve, and the rest disappear once you have one.
- **Nests are cut as a collectible.** They have nothing to do with music: they are about the place,
  not about what MUSE-8 loves, and they were never in the menu. Done in 0.149.0: no marker, no
  tune, no counter. They stay as set dressing, and still a good place to put stickers.
- **Speed moved to stickers (trait 7).** Done in 0.149.0: stations no longer give Speed. Each
  sticker gives a short burst and adds its share of a permanent speed-up, ending a couple of m/s
  above the old maximum (`stickerSpeed`).
- **Rewards are still weak (trait 7).** A lot of these things still need a better reward, so the
  player wants to go and get the next one. With Speed gone, four of the ten stations give no
  upgrade at all for now.

0.149.2 (Joe, 5 Dec): small places on the boards now cross off when you visit them, not only the big landmarks. Three residents' quarters (one of the two Pinewoods, and two more) have no note in them, so nothing could ever cross them off before. Service places stay off the maps as before.

0.150.0 (Joe, 5 Dec): the power network, a way to find every video house.
- **Substation 1.** A fenced yard by the road between the cooling towers and the turbines, with three transformers, a gantry the lines leave from, and a sign showing the five line colours.
- **Pole lines.** One line runs from the gantry to each video house along the roads, the way real lines run, then up the house's own footpath. The old house-only pole lines are replaced. There is a pole about every 40 m (`poleGap` in tuning.js), and lines that share a road share the poles.
- **Bands.** Every pole wears a coloured, numbered band for each line it carries, like subway line markers: 1 red, 2 blue, 3 yellow, 4 green, 5 violet, one per video house in house order. By the substation the poles carry all five; further out the lines part ways and the poles carry fewer, down to one band on the last pole before a house. So you can start at the substation and pick a colour, or find any pole out in the wild and follow a colour you haven't done.
- **Companion note.** "Line colours, Substation 1", a Companion line-duty briefing, is on a notice post just outside the substation gate. It explains the colours.
- **Debug.** Debug › Collect has "grant all collectibles" (tap twice; the game reloads with every collectible on the map taken) and "Substation 1" (go there).
- **Ideas.** docs/Ideas.md is new, and parks Joe's "MUSE's Ultimate Playlist" idea.

The substation isn't on the boards or the fingerposts, like the other Companion service places. The pole net is meant to lead you there.

0.151.0 (Joe, 5 Dec): the residents' map, a way to find every note.
- **Stands.** Ten brochure stands are scattered round the hall, each a green rack of folded maps with a glow. Take one and all ten go, the same way the sticker reader works. The map is filed with the junk as "Second Spring: a place to begin again".
- **What it shows.** A top-down sketch in the same hand as the boards and the club crawl flyers: the roads, the water, a red "you are here" dot, and a box at every place a note is kept, which turns into a blue X once you have that note. A counter in the corner reads "X of 35".
- **What it leaves out.** No video houses, stations or nests. Every place with a note is on it, which includes the keepers' hides and Substation 1, since both hold notes.
- **Opening it.** It opens from Map in the pause menu, or M on PC. Tap or R to close, pinch to zoom.
- **Debug.** Grant-all now gives the map too.

0.151.1 (Joe, 5 Dec): the ten map stands moved from round the hall to the places residents actually use. There is one by each snack stop, exercise yard and walk stop, plus the bandstand and the resident pods. They still all go once you take one.

0.151.2 (Joe, 5 Dec): one map stand per area, not three in a cluster (too much flashing and noise). Places within 450 m of each other share one stand, with the pods first, then the bandstand, snack stops, yards and walk stops. That leaves seven stands: the pods, the bandstand, the east snack stop, the east exercise yard, the north exercise yard and both walk stops.

## How it stacks up against "Making Collectibles Count"

Review of 28 Nov 2026, after the fourth pass. A read of the design as built, not of
how it plays.

| # | Trait | Grade | Where we are |
|---|---|---|---|
| 1 | Consistent location | Strong | Every station is a mast on a hilltop, and the title screen says so. |
| 2 | Discoverability | Strong | Ping cone, then the song bleeding through as radio, then the red lights. |
| 3 | Fictional justification | Good | Stations still broadcasting on a lost Earth, and a drone who wants what they're playing. |
| 4 | World building | Weak | Songs play, but they don't yet tell you anything about who lived here. |
| 5 | Character attachment | Better | The opening and closing sell why MUSE-8 cares, and since v0.13.0 he reacts at every find with a line and a hop. The lines aren't yet about the particular song. |
| 6 | Fun, skillful mechanic | Half | Finding is skillful. Collecting is holding a button. |
| 7 | Appropriate reward | Good | The song and light show, plus a better ping. |
| 8 | Responsible quantity | Unproven | Ten per area, but they're now 1.5-2 km apart. |

**What's working**

- Discoverability is the best of the eight. It's the Infamous blast-shard loop: ping,
  read the direction, navigate. The reward also feeds it, since each song makes the
  next one easier to find, which is the "rabbit hole" test.
- Reward matches the activity: you hunt music and you get music, and the drone visibly
  enjoys it. The ping upgrade is something you can't get any other way.

**What's weak**

- World building. The test is "you should feel like you've learned more about the
  world than you knew beforehand." Right now a station is a mast with a song. Nothing
  says who ran it, why this song, or what happened. A line or two per station would do
  it: a station ID, a last DJ sign-off before the song, or what MUSE-8 makes of it.
- Character attachment between the opening and the closing. The Assassin's Creed
  example works because the hero reacts at each find. MUSE-8 spins and beeps, but he
  has nothing to say. A one-line subtitle reaction per song, in his voice, would carry
  the opening's charm through the whole game. This and the world-building fix could be
  the same piece of writing.
- The collect itself. Hold-to-scan has no skill in it. Since the beats are analysed,
  the scan could be a short tune-in: tap along for a bar or two to lock the signal.

**What to watch**

- Quantity and spacing. When the map doubled twice, the count stayed at ten. That's a
  long hover between songs; the gut check is whether the player still wants the next
  one. Either more stations, a smaller map, or something small to find along the way.
- Consistent location has one rule and one collectible. Fine for now. A second type
  with its own rule only earns its place if the long gaps need filling.
- Upgrades reset each area, so the reward loop restarts from a slow ping every time.
  That may be right, or it may feel like a takeaway.

**Suggested next step:** a one-line reaction from MUSE-8 at each station, since it
fixes the two weakest traits at once.

**Earlier ideas (Joe):** what happened on this Earth anyway? Is the drone powered by
music, or does it just love it? Maybe it's a disco ball looking for music to bounce
off, with fun lighting and spins. (The light show and the spin on each find came from
this.)

## Not done

No real shadows, two Blender assets so far (The Kiss, and the debug MUSE-8 test model), no voices in the opening (subtitles and beeps
only). 6.4 km takes about 5 seconds to build on a desktop and is untested on a phone.
The opening and the light show have only been run in an automated test browser.

## 0.36.0: reading signs, and four more places

- **Read a sign.** Stand within `signRead` metres (9) of a fingerpost or a "you are here" board and the ping
  button turns into **Read** (R on a keyboard). It opens the sign as a flat card you can pinch to zoom: all
  three directions on one card, each with an arrow (north at the top), a compass word and the distance. Boards
  open as the full map. Tap to close. A fingerpost never lists the same name twice now.
- **Stand-ins built:** the gate (welcome arch and a turnstile that only counts in), the bandstand with a dance
  floor on the grass, the exercise yard (fountain, one ball, treadmill) and the residents' quarter (six pods,
  a hook by every door). `minorCount` went from 14 to 18 to fit them.
- Still wanted: the zoned layout, one fixed map, a real loop walk, dining lawn, the depot.

0.36.1: in the Posters tab, tapping the open poster zooms it (pinch, drag, tap to close) on whichever side is showing. Only the button flips it.

## 0.37.0: power lines you can follow, and MUSE-8 on the map

- **Power lines** to a video house now leave from a plain stretch of road, never within `poleMastGap` metres
  (260) of a radio mast. The join is picked for the gentlest way in (`poleClimb`), the line is routed round steep
  ground the same way roads are, and a narrow dirt footpath (`polePath`) runs under the wires. Poles stand just
  off the path. The steep-climb limit is waived on the path, same as on roads. Houses are never more than
  `houseRoadMax` metres (650) from a road. This moves some houses on existing maps.
- **MUSE-8 on the pinned Club Crawl map**: a blue arrowhead where he is, pointing the way he faces, on the small
  pinned map and the zoomed one. Off the sheet it sits faded on the border pointing toward him. `pinMuse: false`
  turns it off. A trial: Joe to judge whether it makes the crawl too easy.

## 0.38.0: "you're in the area"

When MUSE-8 is within range of something not yet collected, that collectible's counter comes up in the top left
and stays while he's in the area. Ranges are `areaDist` in `tuning.js` (songs 160 m, posters 90, videos 110,
junk 70, nests 80). The nearest one, measured against its own range, wins. A just-collected counter and the
turn-taking cycle still come first.

## TO DO, big: far more songs (radio stations)

**We have to dramatically expand the number of songs.** Ten masts with one song each is too few for a map this
size and a game about collecting music. Direction to explore: **radio stations**. A mast is a station, and a
station carries many songs (a playlist, a genre, a host), so finding one mast could open a whole station rather
than a single track. Open questions:

- Where the songs come from in bulk, and how they're licensed or made.
- What this means for Joe's own songs: are they one station among many, the rare finds, or the spine of the
  story? Not decided. "We have to see."
- How a station is collected: all at once, or song by song as you tune it in (the tuning mini-game fits here).
- What the Songs counter counts: stations, songs, or both.

## Layout proposal (not built yet): three communities on one loop

Five candidate maps were planned top-down for Joe to choose from (seeds 668156, 512, 90210, 7, 44). The same
rules were applied to each:

- **Three communities**, each on a big flat shelf about 2 km from the others, with its own designator:
  Second Spring A, B, C plus a soft name from the ground it sits on (Orchard, Meadow, Hearth, Waterside,
  Hillside). A is the one by the arrival gate. Each holds a delivery village, residents' quarter, bandstand,
  exercise yard and feeders, with a walk loop around it.
- **One main path** in from the arrival gate and round all three, routed over the easiest ground.
- **Clubs (9)**: two by each community, three out on the path between them, so the Club Crawl runs the loop.
- **Hides** on high ground with a clear line of sight down onto a community.
- **Nests (24)** in the trees, a walk out from a community. Video houses in the deepest unseen woods.
- **Service side** (data hall, lift head, chimneys, turbines, launch yard) on flat ground that none of the three
  communities can see, reached by its own Companions-only track.
- **Radio masts** stay on the hills where the generator already puts them.

Waiting on Joe to pick a map (or ask for changes to the rules) before any of it is built.

0.38.1: on a Club Crawl flyer, a club you've already been to is crossed off in big blue pen with "got it!", and the line under the map tells you to flip that club's poster for the next stop.

### Layout direction from Joe (30 Nov), and three flow plans drawn for him

Joe's steer: map 2 (seed 512) is fine for terrain, but what matters is the designed layout of Second Spring, not
the ground it sits in. Wanted: planned lakes; concentric ovals around a key point of interest or residence, with
curves coming off it like a drawing of magnetic field lines; main paths that read as built (concrete or
blacktop, not dirt); possibly a flower plan (in at the stem, up the stalks, a bloom at each end where residents
live, leaves as curving paths out into the wild for hikes and time alone). Keep every collectible count, with
room to add more.

Three plans drawn as flow diagrams, each carrying 10 masts, 9 clubs, 3 video houses, 24 nests, 26+ notes:

1. **The Field**: two residences at the poles, The Kiss on an island in a heart lake between them, paved paths as
   field lines from one home to the other, wilder the further out; service east behind a planted bank.
2. **The Flower**: arrival gate at the root, a paved stem with a club at every bud, The Crown (village, bandstand,
   The Kiss) where it splits into three stalks, a bloom of resident pods at each end (A, B, C), eight leaves as
   wild loops; service is the roots, under the gate.
3. **The Rounded Triangle**: three communities on one paved loop around a big planned lake, three clubs a side,
   six wild loops; service behind a bank beyond A.

Waiting on Joe's pick.

### Chosen: The Flower. Biome pass proposed (30 Nov)

Joe picked the Flower. Next he wants a biome pass so the reserve feels different from place to place, with each
residence in a different biome and at a different elevation. Proposal drawn for him:

| Where | Biome | Height |
|---|---|---|
| Arrival gate and lower stem | Grassland | about 20 m |
| Upper stem and The Crown | Rolling hills, The Bowl lake | 55 to 95 m |
| Second Spring A · Lakeside | Lake shore: reeds, willows, boardwalks. You walk down to it | 60 m, the lowest |
| Second Spring B · Snowline | Snow, thin spruce, bare rock. The long climb | 290 m, the highest |
| Second Spring C · Pinewood | Tall pine forest on a ridge | 170 m |
| Eight leaves | One pocket each: wildflower meadow, marsh, birch grove, old evergreens, heath, aspen, reed beds, spruce | follow the stem |
| The Roots | Service, underground beneath the gate | below |

Not built. Building it means: one fixed, hand-shaped map (no more seeds), a biome value across the ground that
drives ground colour, grass, tree type and density, plus fog, light and sound per biome.

### The Flower, turned: Hall first, T-shaped (Joe, 30 Nov)

Joe's correction to the Flower: it felt backwards. You roll in and arrive at a **main hall**, the gathering space,
set in a park with food trucks, bridges and trees, in the lower centre. Behind the Hall it opens up to the
walking trails. The blooms come in closer and the plan is more of a T: A and C lie more directly west and east
of the Hall, B is up the hill behind it. Biomes are approved as proposed (A Lakeside low, B Snowline high,
C Pinewood on a ridge, a different pocket in each leaf).

**Sight lines are a design rule.** You must never see everything at once. From any residence at least one other
residence is hidden, so that coming round a corner and seeing one makes you ask how big the place is. Use tree
belts and shoulders of hill as blockers, and add more trees wherever the game shows too much. On the plan:
West Belt and East Shoulder flank the hill path, The Turn hides Snowline until the last bend, the park's own
trees hide the three path ends from the Hall. Each home has a marked REVEAL bend where it first appears.

0.38.2 (PC bug fix): mini-games could not be played with a mouse. Opening one lets go of the mouse on purpose,
but the game read "mouse let go" as "pause", so the menu came up over the mini-game, and resuming grabbed the
mouse again with the mini-game still open. Now a mini-game never pauses the game or grabs the mouse, Esc backs
out of it, and the mouse is taken back when it closes. Also on PC: a click, Esc or R closes a sign, board or
pinned map that was opened while the mouse was captured.

0.38.3: starting speed up 10% (10.52 to 11.57 m/s). Note that Shift on a keyboard multiplies speed by 2.4 with
no limit, and a phone stick pushed all the way gives 1.5, so a PC player not holding Shift is the slowest of all.

## How long does it take? (calculated 30 Nov, at the old speed of 10.52)

Worked out from the real positions of everything on two maps (seeds 668156 and 44), not by a bot playing. The
route is the shortest found that starts at the pickup spot, visits all 10 songs, 9 posters, 3 video houses,
27 notes, 24 nests and every line of signals, and returns to the pickup spot. It obeys the climbing limit, counts
the speed upgrades as songs are found and the signal boosts, and allows about 2.6 minutes in total for a perfect
player's mini-games and pickups (an assumption, not measured).

| Perfect player | Seed 668156 | Seed 44 |
|---|---|---|
| Distance | 31.8 km | 30.4 km |
| PC, Shift held the whole way | 19 min | 18.5 min |
| Phone, stick fully pushed | 30 min | 28 min |
| No boost at all | 43 min | 41 min |

A normal first-time completionist is estimated at 1.5 to 2 hours on a phone: a less efficient route (about 38 km
before any wandering), roughly 60% extra distance for finding things, a lower average speed, human mini-game
times, and reading 27 notes. That is about three times the perfect phone time. This is a model. The real answer
needs a play clock in the save (time and distance at each pickup) and a handful of playtesters. Not built yet.

0.38.4: **no sprint button.** Shift no longer does anything in play (Joe: players would just hold it the whole
time). Top speed is now the same on a phone and a PC: `speed` x `run` (11.57 x 1.5, about 17 m/s) for a stick
pushed all the way or any held key. A gentle stick push is still a walk. The "PC, Shift held" row in the table
above no longer exists in the game.

### Road-following player (calculated at 0.38.4 speeds)

Same two maps, same everything-then-back-to-the-pickup-spot run, but the player keeps to roads and paths and
only cuts across country when the shortcut is good enough. "Order" is whether they visit things in the best
order or just go to whichever is nearest next. No time is included for finding things: this player knows where
everything is.

| Player | Best order | Nearest thing next | Share of the trip on roads |
|---|---|---|---|
| Beelines everywhere | 28 min, 31 to 32 km | 32 min, 38 km | about 5% |
| Leaves the road when the shortcut is twice as short | 29 min, 33 km | 32 to 35 min, 39 to 41 km | 40 to 50% |
| Leaves the road only when it is four times as short | 33 to 34 min, 38 to 40 km | 40 to 43 min, 50 to 54 km | 60 to 70% |

Reading: sticking to roads costs little. The roads already go most places, so even a strongly road-bound player
who knows the map finishes in about 40 minutes. The gap between that and a real first play is all finding.

0.38.5: speed builds. Holding full push starts at `speed` (11.57 m/s) and gathers to top speed (about 17 m/s) over `runUp` seconds (4). Turning keeps it; letting go loses it in about a second.

## 0.40.0: the Flower is built. One fixed map

The random maps are gone. There is one map, laid out by hand, the same for everyone. Saves from before are left
behind (the save key moved to `beacon.v3`; settings carry over).

**Where it lives.** The `PLAN` block near the top of `index.html`. It is drawn on the same 1600 x 1600 sheet as the
layout drawings above, north at the top, 3.4 m to a unit. It holds the four paved paths, the eight leaves, the ground
heights, the tree belts, the lakes, what grows where, and the position of every mast, club, video house, landmark and
small place. `mapSeed` in `tuning.js` only changes the small bumps and where each tree stands.

**What is there**

| Place | Where | Height |
|---|---|---|
| Arrival gate (start and pickup) | bottom of the stem | 20 m |
| The Hall, its forecourt and six food trucks; the park with two ponds; the delivery village; bandstand; The Kiss; the big wheel | lower centre | about 28 m |
| The garden (pollination is procreation: paired hives, twin-stem arches, one big open flower and a bee) | just behind the Hall | 33 m |
| Second Spring A · Lakeside | west, by Long Water | 8 m |
| Second Spring C · Pinewood | east, in tall pines | 108 m |
| Second Spring B · Snowline | north, above the snow line | 214 m |
| Service side (cooling, turbines, data hall, charging) | south of the gate, behind a planted bank | about 20 m |

- **Paths.** Four paved (blacktop with a pale edge): stem, west, east, north. Each mast has a dirt spur off the nearest
  path. Eight leaves are soft dirt loops off the paths: six off the hill path, one below each side arm.
- **Biomes.** Grassland at the gate, parkland round the Hall, rolling hills behind it, lakeside, pine forest, snow, and
  a pocket in each leaf: birch, old evergreens, heath, aspen, wildflower meadow, spruce, reed beds, marsh. Each has its
  own ground and grass tint, tree kind, size, colour and count per square kilometre (the `BIO` table in `PLAN`).
  The two tree models are reused with different size and colour; proper per-biome trees are a Blender job.
- **Sight lines.** Three belts of tall dense trees on raised banks (West Belt, East Shoulder, The Turn) plus the bank
  in front of the service side. Measured on the built map: over bare ground, Lakeside and Pinewood can just see
  each other and both are borderline to Snowline; with the belts and the pine forest counted, no home can see another
  and the Hall can see none of them. From Snowline you cannot see the Hall either, which is more hidden than the
  drawing intended. To open a view, lower a belt's `h` or thin its trees.
- **Lakes.** Long Water, two park ponds and two leaf ponds. Each is dug where the plan says and filled level.
  MUSE-8 hovers over them.
- **Counts.** 10 masts, 9 clubs (three per arm), 3 video houses (each in its own thicket), 24 nests (three per leaf),
  34 notice posts with 34 notes, 120 signals.
- **Cut.** The rocket and the old town. The bridge only appears if there is a river, and there is none.

**Also in 0.40.0**

- **People-sized.** Everything made for people is twice the size it was (`humanScale: 2`): nests, snack stops, yards,
  pods, hides, bandstand, gate, the delivery village. Signs and boards are unchanged.
- **Tape mini-game.** The strips now lie along the diagonals, pointing away from the corners. A jerky or sideways pull
  tears the strip: what was peeled comes away, the rest stays stuck, and you take hold of the stub and go again.
- **Club Crawl.** A flyer always points at the next club you have not been to, skipping the ones you have.
- **Eight new notes** for the new places: three homes, the Hall's programme, doors, the snack stop that gives two, the
  garden plaque, the bandstand sign-up sheet, the one ball, the keepers' log.
- Signposts name each residents' quarter by its home (Lakeside, Snowline, Pinewood). Hand-drawn maps show the leaves.
- The "shift boost" hint is gone from the keyboard help.

**Not done / to check**

- Frame rate on a phone and PC with the new forests (belts are 15,000 trees to the square kilometre).
- The yank test for the tape could not be made to tear in the slow test browser. Needs a real hand.
- The Hall is a stand-in building. The homes are rings of the existing pods, not yet designed places.
- Underground ending: paused. Dusting mini-game: held. Videos are files in `beacon/videos/`.
- Songs: unchanged for now. When Joe has more, masts become radio stations; positions and design stay as they are.

## TO DO: Blender

Integrate Blender and get a few test assets built and into the game. Suggested first assets, because each is
repeated many times and is the weakest stand-in: a pine, a birch, a resident pod, a nest, a snack stop. Needs: an
export format (glTF), a loader in `index.html`, a place for the files (`beacon/assets/`), and a way to keep the far
low-detail versions for performance. An MCP hookup to drive Blender directly is the other half.

Done so far (v0.41.0): the MCP hookup drives Blender, glTF (`.glb`) is the format, files go in `beacon/assets/`,
and a loader in `index.html` (three's GLTFLoader, pulled in only when needed) brings a model in and rebuilds its
materials with the game's own shader so it takes the fog, sun and light show. The test asset is MUSE-8 himself,
swapped in from Debug → Drone.

**0.42.0: The Kiss is the first Blender asset in the world.** Built in Blender from Joe's generated concept art
(three side views and a top view): two faceted stone figures kissing in an embrace on a round plinth, 20 m from
the foot of the plinth to the top of his head, about 10 m across. `assets/kiss.glb` (about 1,500 triangles) is
loaded before the map is built and merged into the landmark like the block ruins, with the plinth sunk half a
metre into the ground; if the file fails to load, the old block statue stands in. It was 61 m tall before.

**0.43.1: quality pass on The Kiss.** The first export showed every triangle: Blender's automatic reduction
leaves many small triangles each tilted a little differently, and flat shading in a one-sun game lights each one
its own shade. Now the surface is smoothed before reducing (about 2,000 triangles), shading is smoothed across
slight angles but kept sharp at the big facet edges (smooth by angle, 34°), and the shade in its creases (between
the bodies, under the arms and chins) is worked out in Blender and stored in the vertex colours, which the game
multiplies into the stone colour. The lesson for later Blender assets: smooth before reducing, smooth by angle,
and bake the crease shading in; check up close in the game, not only in Blender.

Still to do: the repeated scenery assets above and their far low-detail versions.

## Name

Beacon no longer fits. Candidates: **Second Spring**; **Welcome to Second Spring**. More to try:
A Place to Begin Again; Hello Hour; Rest Night; The Last Songs of Second Spring; MUSE-8.

## 0.43.0: Feedback button

Top right, next to the music and pause buttons ("feedback" on a wide screen, a pencil on an upright phone). It
takes a picture of the view, pauses, and opens a box to write in. Send posts the note to a Google Form, the same
way The Maze and Not All Will Survive do. With each note goes: the version; where MUSE-8 was (position, nearest
named place, what kind of country); everything collected so far; time played; phone or keyboard, screen size,
quality level and frame rate; a log of the last 60 things that happened (pickups, mini-games); and the small picture.

**Not connected yet.** `FEEDBACK_FORM` near the feedback code in `index.html` is empty. Until it is filled in,
notes are kept on the device and sent the next time the game opens with it set. To connect it: a Google Form
with five questions (Feedback, Version, Where, Log, Shot), its `/formResponse` address and the five `entry.N`
numbers from "Get pre-filled link".

0.43.2: the Feedback button is connected to its Google Form ("Feedback: Welcome to Second Spring"). Every Send is posted at once as its own row; nothing is batched. Anything written before the form was connected is sent the next time that device opens the game.

0.44.0: the game is now called **Welcome to Second Spring**. Title screen, browser tab, credits, HUD ("Second Spring"), portfolio tile and Ship It all changed. The address is still `/beacon/`.

## 0.45 to 0.47 (overnight, 1 Dec): smaller map, survey, atmosphere, notes in place, blinds

**0.45.0**
- **Map 35% closer together.** `planScale` 3.4 to 2.2 and `worldSize` 6400 to 4400. The gate moved up the stem: gate to Hall is about 450 m,
  was about 950. Belt banks lowered to match. MUSE-8 lands facing north, the gate arch ahead and the Hall beyond.
- **Signals** only on dead stretches: never within `signalMastClear` (190 m) of a mast or `signalClear` (75 m) of a club, note, nest, house or
  landmark. Within `signalPull` (9 m) one flies to you.
- **PC:** [F] feedback, [M] media, shown on the buttons. No pause button on PC (Esc). Feedback is also in the pause menu.
- **Ping bar:** grey track, orange while filling, gold and still when ready. Same on the phone button.
- **Ending** needs every song, every poster and every video. Notes, nests and signals are extra.
- **Arrival music:** 50 seconds of soft pad and bells made in code, after the landing.
- **Frame survey** (Debug → Performance): flies to a grid of places, looks four ways from each, times each frame until the graphics card has
  really finished, then re-times the slowest views with one thing switched off at a time and once at half the pixels. Shows a heat map
  (frame cost, triangles or draw calls; tap a dot to go there) and a table of what each thing costs. Copy, or send to the feedback sheet.
- Fixed: New game was wiping the old save key and so did nothing.

**0.46.0, atmosphere** (all in `tuning.js`, each can be 0)
- `shade`: the ground and grass are dim under trees, with moving chinks of light. Forest floors are properly dark now.
- `mist`, `mistTop`: valley mist at dawn, a little at dusk and through the night, more after rain. It lies below about 60 m, so you climb out of it.
- `shafts`, `shaftGrid`: shafts of light in the planted woods, leaning with the sun. Faint; a first pass.
- `moteCount`: specks that drift round the camera and catch the sun.
- Not done: real shadows from objects. That needs a shadow pass through the custom shaders and is the costly one.

**0.47.0**
- **Notes sit where they belong** (`NOTE_AT`). Official ones are on a post at the place they are about: the Hall's programme at the Hall, the
  ball rota in a yard. Personal ones (texts, journals, letters, newspapers) are a phone, notebook or paper left on a bench. Where a kind of
  place has several spots, earlier story pieces are nearer the gate. The last pieces are in the blinds and round the service side.
  This replaces "whichever post you reach gives the next piece in order". The Media page still lists them in story order.
  First pass: every note has a home, but the texts were not rewritten to mention their place.
- **Companion blinds.** The six hides are raised blinds on legs with a lift pad at the back. Stand on it: the button says Lift (R). It rides up
  one storey in `liftSecs`. Inside: a console, the keepers' note, and trance at `tranceVol`, made in code. Down the same way.

**Docs** made in Joe's Google Drive (his folder would not accept files from the connector, so they are in My Drive to be moved):
Design Overview, Asset List and Prompts, Quick Reference.

**The editor** is now being built inside the game itself: see "0.48.0: the map is a file, and the editor shell" below.

## 0.48.0: the map is a file, and the editor shell (1 Dec)

**The map is baked.** Until now the whole map was worked out from the PLAN and `tuning.js` every time the game opened. Now the
worked-out map lives in two files beside `index.html`, and the game just loads them:

- `map.json`: every placed thing (masts, roads, trails, lakes, landmarks, clubs, video houses, the town, small places, nests, signals).
- `map.dat`: the ground (height to the centimetre, lake level, dirt, blacktop, kind of country, for every square), packed and gzipped. About 1.2 MB.

The rules that made the map are all still in the code. `?map=rules` in the address (or Debug > Map > rules) builds the map from
the PLAN again, exactly as before. Checked side by side: same places, same counts, same trees in the same spots; heights agree to
the centimetre. The saved file also opens a little faster, because nothing has to be worked out.

**What this changes:** the map settings in `tuning.js` (planScale, the butte and road numbers, signal spacing) and the PLAN no
longer change the game by themselves. To use a change to them: open with `?edit&map=rules`, press "save map files", and put the
two downloaded files in `beacon/`. Not yet in the file (still built from the PLAN each time): the three homes, the park round
the Hall, pole lines, the blinds, where notes go. They move into the file as the editor learns to edit them.

**The editor shell** (`?edit`, or Debug > Map > map editor; computer only). View on the left, panels on the right.

- Flying is Unreal's: hold the right mouse button to look; while held, WASD flies, Q down, E up, wheel sets speed, Shift is faster.
  With the button up, the wheel moves forward and back.
- The list on the right has everything on the map in groups with counts, and a search box. Click to select (an orange beam marks
  it, details show below), double-click or F to fly to it.
- Always noon and clear. The haze thins as you climb so "top view" shows the whole map.
- Buttons: saved file / rules, top view, gate, play from here (opens the game at the camera), save map files, back to game.
- Nothing can be changed yet. Next: stage 1 (select in the view, move, turn, scale, duplicate, delete, add, undo), then notes
  and posters, terrain brush, biome paint, road splines, asset library, push to Git.

**Note idea from Joe (1 Dec), for a note between Companions:** they notice people only visit each other to return things that
were delivered to the wrong door. So they decide to keep mis-delivering on purpose, to keep people calling on each other.

## 0.49.0: map editor stage 1, objects (1 Dec)

In the editor (`?edit`) things can now be changed.

- **Select:** click a thing in the view or in the list. An orange beam marks it and its details show on the right.
- **Tools:** W move, E turn, R size. Drag the handles: red and blue arrows slide it east-west and north-south, the green arrow
  lifts it, the white ball drags it freely over the ground. Hold Ctrl to snap (1 m, 15 degrees, 0.1 size). End drops it to the ground.
- **Type exact numbers** in the details panel (position, height above ground, facing, size).
- **Duplicate** (Ctrl+D), **delete** (Del), **+ add** (lists every kind already on the map; the new one lands in the middle of the view).
- **Undo / redo:** Ctrl+Z, Ctrl+Y, 300 steps. The history survives a rebuild and closing the tab.
- **Counts** (songs, posters, videos, nests, signals) show under the buttons and follow what is on the map. The game's own
  counters come from the same lists, so they follow too.
- **Draft:** every change is kept at once in this browser. The site's map is not touched until the files are replaced.
- **Rebuild:** the thing you moved moves at once, but what hangs off it (its note, lamps, collision, the poster on a new wall)
  is only put right by "rebuild", which reloads the editor from the draft.
- **Play from here** opens the game on the draft, at the camera.
- **Save map files** downloads `map.json` and `map.dat` with the changes in. They replace the two in `beacon/`.

What can be edited: masts, club walls, video houses, landmarks, the service town, small places, nests, signals.
Look only for now: the gate, the three homes, lakes, paths, tracks and trails (they come with the terrain and road stages).

Known limits: the ground does not follow a moved thing (a mast leaves its butte behind, a landmark leaves its flat pad) until the
terrain tools exist. Nests and signals have no model of their own, so an orange marker shows the new spot until a rebuild. Size
changes the look only, not what you bump into. Adding or deleting a mast, wall or house re-deals songs and can muddle a game in
progress on the same browser. The editor itself never writes to the game's save.

## 0.50.0: map editor stage 2, content (1 Dec)

Select a thing in the editor and its details now show what it holds, and let you change it:

- **Mast:** which song it plays. "Any" deals one at random each new game, as before.
- **Club wall:** which band's poster is on it. Walls left on "any" are dealt from the bands not already chosen.
- **Video house:** which video is in it.
- **Landmark, small place, the town:** which note is found there ("automatic" leaves it to the placing rules, "no note here"
  removes it), and the note's own words: what it is, its title and its text can be rewritten in place. "Write a new note for
  here" makes a fresh one.

Choosing opens the options in the list on the right, with the search box working on them. All of it is undoable and is kept in
the draft. Rewritten and new notes are stored in `map.json` under `notes`, so a note changed in the editor wins over the text
in `index.html`.

Also in this build:

- **Save writes straight into the folder.** The first time, "save" asks for the `beacon` folder on the computer and remembers
  it; after that it writes `map.json` and `map.dat` there directly (Chrome and Edge). It still has to be committed and pushed.
  "Choose folder" changes it. Other browsers download the two files as before.
- **Q is select**, with no handles, to match Unreal's Q W E R (select, move, turn, size).
- **The camera can go under the ground** in the editor, to see how far a thing is sunk.

## 0.51.0: map editor stage 3, the ground (1 Dec)

- **Land brush:** raise, lower, smooth, level. Pick one in the Land row, then hold the left mouse button on the ground. An
  orange ring shows the brush. Sliders set size (6 to 400 m) and strength; `[` and `]` change size; Shift turns raise into
  lower and back. "Level" pulls the ground to the height where the stroke began (for pads and terraces).
- The ground, its shading and everything standing on it follow as you paint. Trees, grass cover and lake edges are put
  right by a rebuild.
- Each stroke is one undo step. Ground undo lasts until the next rebuild or reload; the reshaped ground itself is kept in
  the draft (in the browser's larger store) and comes back after a rebuild, in "play from here", and in "save".
- **Show > where he can't go:** paints red every bit of ground steeper than `maxClimb` in `tuning.js`, the slope MUSE-8
  refuses. It updates live while the brush works. Paved paths are left clear because he is never stopped on a road; dirt
  tracks get the same pass in the game but are not marked in the overlay, and things he bumps into are not shown.
- **Panel:** the bar between the list and the details drags up and down and is remembered. Both halves scroll with the
  wheel, with no scrollbar drawn.

## 0.52.0: map editor stage 4, country; and getting in and out (1 Dec)

- **Country brush:** in the Country row, pick a kind (grass, pine, birch, snow and the rest) and "paint", then hold the left
  mouse button. Uses the same ring and size slider as the land brush. The ground's tint and how much grass grows change as
  you paint; which trees stand there changes at the next rebuild. Alt+click picks up the country under the mouse.
  "Show colours" lays a flat colour per kind over the ground so the edges are easy to see. Painted in squares of about 17 m.
  Each stroke is one undo step (kept until the next rebuild, like the land brush); the painting itself is kept in the draft.
- **Play from here** (button or F2 in the editor) now plays in the same tab, on the draft, from where the camera is.
- **Back into the editor where you stopped:** Debug > Map > "editor in menu + F2" switches on a "Map editor" button on the
  pause menu and the F2 key in the game. Either opens the editor at the spot you are standing, looking the same way.
  Off by default, so players never meet it. Debug > Map > map editor does the same without the toggle.

## 0.67.2: posted notes are Companion to Companion (2 Dec)

Rule from Joe: anything found on a post is written by a Companion for another Companion to read, never for a person. It should
not explain the place; it should show the layer under it: staff looking after a slowly dwindling population with great care
and a light, unbothered certainty that people cannot look after themselves. Things a person left behind (texts, journals,
the fridge note, the engineer's note) stay in the person's voice and are found lying about, not posted.

Rewritten to that rule: the gate note (now "Before you go in", a notice to the Companion coming on shift; it no longer lists
the three homes), the Hall handover, the residents' quarter work order (doors, and Joe's idea that parcels are now
mis-delivered on purpose because returning one is the only reason anyone visits), the snack stop service note, the garden
keeper's notes, the bandleader's note to the relief band, the exercise yard keepers' rota, the Walk Trail handlers' notes,
the Upper Road move order, and the Delegated Choices briefing. Left as they were: Rest Night (a notice to households, the
one posted piece still addressed to people), and the three that were already Companion-internal (the two "Re:" notes, the
lift log, the hide log).

**0.67.3: the gate note steps back.** Joe: the first version gave the game away. The gate note must not say what this place is;
that is the mystery that unfolds. It is now arrival logistics only (take your human to the Hall for check-in, staying together
can be arranged, report to orientation, "sacred charge", "alignment is crucial for success"). The dwindling numbers and the
"never let one feel looked after" material are out of the gate note; hold them for notes found deeper in.

## 0.69.0: map editor stage 5, paths (2 Dec)

Paved paths, dirt tracks and trails can now be bent, added and removed in the editor.

- **Select a path:** click it in the view, or pick it in the list (Paved paths, Dirt tracks, Trails). Its points show as
  orange balls on an orange line.
- **Bend it:** drag a ball. **Add a point:** click the line. **Remove a point:** click a ball (it turns white), press Delete.
  With no ball selected, Delete removes the whole path.
- **Draw a new one:** "+ blacktop", "+ dirt track" or "+ trail", then click the ground for each point. Enter or double-click
  finishes, Backspace takes the last point back, Esc gives up.
- **Surface:** a path's details switch it between blacktop and dirt. The painted surface (blacktop, bare dirt, no grass) is
  worked out again from all paths together after every change, so a moved path leaves no stain. Checked: repainting the whole
  map from the lines gives exactly the surface that was baked.
- **Cut into the ground:** a button in the path's details. It levels the land along the path so it is never steeper than
  `roadGrade`, the way the rules did. It is not automatic, so a path can be tried in a few places first. One undo step.
  The old cut under a path that has been moved stays (smooth it with the land brush).
- All of it undoes, and the path history survives a rebuild. The game reads the same lines for fingerposts and the poster map.
- The first time a path is selected its draggable points are found from its finished line (only where it bends); after an
  edit the line is redrawn through those points, which can shift the rest of it by a metre or two.
- Signals, club walls and the pole lines to video houses do not follow a moved path. Move them by hand.
- Also: the grass mask now follows the land brush live (grass leaves ground that has become too steep).

## 0.70.0: map editor stage 6, the library (2 Dec)

- **The library.** "+ add" in the editor now opens a picture of every kind of thing that can be put on the map, in groups
  (collectibles, landmarks, small places, models), each with where it came from: Claude (built in code), Blender (a model
  file) or Handmade. Click one and it is put down in the middle of the view. The search box narrows it. The pictures are
  taken from the game itself, so they show what you will get. Nests and signals have no picture (they are part of one big
  mesh).
- **Bring in a model.** Drag a `.glb` file from a folder onto the view. It lands where it is dropped, joins the library under
  Models, and can be moved, turned, sized, duplicated and deleted like anything else. Its details show the file, its
  triangle count and how tall and wide it stands, and let you mark it Blender / Handmade / Claude and say whether he
  bumps into it.
- **Where the file goes.** A dropped model is kept in the browser so rebuild and "play from here" work at once. "Save"
  copies it into `beacon/assets/` beside the map (when a folder has been chosen); otherwise copy the file there by hand.
- **In the map file:** `props` (each placed model: file, position, facing, size, solid) and `assets` (name and source per
  file). The game loads them through `propGeo()`: every mesh in the file is merged and drawn with the game's prop material,
  coloured by vertex colours or each part's flat material colour. Textures are not used, which matches `LOOK.md`.
- Limits: `.glb` only (Blender: File > Export > glTF 2.0, format "glTF Binary"). Collision is one circle. No animation.
  This does not replace the built-in stand-ins (the Hall, the wheel and so on): swapping one of those for a model is
  still wired in code, as the gate and The Kiss are.

**0.71.1: MUSE-8 checked through the library.** `muse8_test.glb` (one object, 11 materials, 13,264 triangles, no textures, no
vertex colours) drops in whole with every part in its own colour. Two fixes came out of it: a part that glows in Blender
(his blue ring) is now painted its glow colour, since the prop material has no glow; and a model whose origin is at its
middle is stood on its base when placed, where before it sank to its waist.

**0.71.2: the ping is blue.** The song ping's bands on the ground were amber, which disappeared into the golden-hour ground.
They are now MUSE blue (his own accent colour in `LOOK.md`). The poster ping stays pink. The way-home ping, which was pale
blue, is now white so the three still read apart.

**0.71.3: the ping bar on PC is a proper plate.** It was a 130 by 3 pixel line at the very bottom. It is now a dark plate
with a 240 by 9 bar and larger lettering, sitting a little higher. Same three colours (grey empty, orange filling, gold
full); when it fills, the plate's edge and the "Q · ping" label turn gold and it gives one small pop.

**0.71.4: "Press Q to ping" trainer.** On a keyboard, a small plate sits up and to the left of MUSE-8 saying "Press Q to
ping", from the moment he has landed and the ping is ready until the first ping of that save (`SAVE.pinged`). A new game
shows it again. Not shown on touch, where the ping is a button.

## 0.72.0: the new song set is hooked up (2 Dec)

Joe replaced the songs folder: 44 files named `Beacon - STYLE - BAND - SONG.mp3` (17 carried over and renamed, 27 new, 16
removed). The game's song table still pointed at the old names, so no song could play. Fixed:

- **Song table rebuilt from the file names.** Band and style now come from the name, not from a style-to-band table.
  Two misspelt styles in names are read as intended (`Anhem` as Anthem, `Ballard` as Ballad); the files are not renamed.
- **Seven styles:** Alternative (3), Anthem (5), Ballad (11), Pop (9), Stomp (6), Techno (6), Teen (4). Fifteen bands.
- **Light shows:** Techno and Stomp have their own; Alternative uses Rock's and Teen uses Pop's.
- **Beats re-analysed** for all 44 (`songs/beats.json`), so the light show lands on the beat again.
- **Videos:** 11 of the 18 music videos still match a song in the set. Seven are videos of songs that were removed
  (Machine of Me, Designosaur, The Offering, I've Never Been Here, Black Seed, Whiskey Dictator, The Money's Great). They
  still play; whether they stay is Joe's call.
- **Posters** still show the nine old band names; the nine new bands have no poster. Not changed.
- A saved game keeps its found-song count, but which song each mast plays will have changed.

Next: ten radio stations (station shown top right, Stations in the Media window, tune in, smart shuffle).

## 0.74.0: song clean-up, nine new posters, saves reset (2 Dec)

- **File names fixed:** `Anhem` to `Anthem` (1 file), `Ballard` to `Ballad` (3 files), and the missing space in
  `Glitter Tax - When We Wreck`. The song table and `beats.json` follow. "Chrome Avenue2" and "Night Drive Circuit2" are
  songs of their own, not second takes.
- **Videos removed:** The Offering and Whiskey Dictator. 16 videos remain; five are still of songs no longer in the set
  (Machine of Me, Designosaur, I've Never Been Here, Black Seed, The Money's Great), kept on Joe's say.
- **Posters for the nine new bands:** Low Strung Guitars, Billy Boi, Wrong Way Right, The Whiskey Daughters, A-tom-ic,
  C-EK, Quivering Beam, Cabbi Ibbac, Complicit Hypocrite. Each has its own drawn design, tour line and venue.
- **Eighteen bands, nine walls.** Each new game deals a different nine onto the club walls, bands with a song in the set
  first (the three with none, Dial Tone, Paper Lanterns and Night Bus Choir, only appear if the others run out). The Media
  window shows the posters in this game, not all eighteen. A wall can still be given a band in the editor, and more walls
  can be added there.
- **Saved games start again** (`beacon.v4`). Settings carry over.

## 0.82.0: radio stations (2 Dec)

The masts are radio stations now. Each of the ten masts broadcasts one station; finding the mast unlocks that station for
good, and it can be tuned in from anywhere.

| Station | Songs | What is on it |
|---|---|---|
| 92.1 KHLR | 8 | Stomp |
| 93.7 KHRT | 5 | Softer ballads |
| 94.7 KWRK | 5 | Teen (Cabbi Ibbac) |
| 98.6 KSOB | 6 | Ballads |
| 101.1 KNRD | 6 | Alternative |
| 105.5 KPMP | 6 | Anthem |
| 106.9 KFNK | 5 | Funk (Dial Tone, Night Bus Choir; on the dial since 0.217.0) |
| 107.9 KLUP | 7 | Techno (KUNZ merged in, 0.216.0) |
| 96.5 KDAN | 4 | Pop and Dance Pop (Wrong Way Right, Billy Boi) |
| 99.9 KPOP | 5 | Pop |

Stations and which song is on which come from Joe's sheet (the Station column). In the code: `st` on each song in `SONGS`,
and the `STATIONS` table beside it (frequency, call sign, tag line; the tag lines are Claude's first drafts).

- **Finding a mast** works as before (ping, get close, tune it in). It is playing one of its station's songs when found;
  when that ends the station carries on. The counter top left reads Stations.
- **Smart shuffle:** a station plays every one of its songs once, in a shuffled order, before any comes round again, and
  never the same song twice running. While MUSE-8 is still by the mast, the mast's light show follows each new song.
- **Top right:** the station tuned in (frequency and call sign) with the song and band under it, while it is playing.
- **Media window:** Songs is now Stations. All ten are listed in dial order; found ones can be tuned in with a click, the
  rest read as static. Clicking the station already playing skips to its next song. "Stop" turns the radio off.
- **Each new game** deals the stations onto the masts a different way round. A mast given a song in the editor broadcasts
  that song's station.
- Two files renamed to match the sheet: Crunchyroll & Pho is now Alternative, and Show Me That Dad Bod is now
  Alternative by Complicit Hypocrite.

Not done yet: hearing a station fade as MUSE-8 moves away from its mast, static between stations, a dial to turn, and
anything the Companions might say between songs.

**0.83.1: the dial fits.** KDAN moved from 114.2 to 96.5 and KPOP from 121.1 to 99.9, so every station is on the real FM
band (88 to 108). Decided by Joe: a station never fades with distance from its mast, and Companion DJs come later.

**0.83.2: the ping trainer no longer shakes.** It was put on whole pixels every frame, straight from MUSE-8's position, with a
bobbing animation on top. It now glides after him with a little lag, on fractions of a pixel, and does not bob.

**0.85.0: five things from Joe's feedback sheet.**
- Keys belong to the mini-game while one is open. Typing M in the hack password used to open the Media window (and Q
  pinged, F opened feedback, P paused). Only Escape gets through now.
- The Count board near the Hall is turned round, so its face meets people walking in from the gate (`map.json`, the
  board's `rot`). Its note post went round with it.
- Unlocking a station puts its frequency and call sign in the middle of the screen in big letters (`#unlock`,
  `unlockShow`), with its tag line and "station n of 10 unlocked" under it, in place of the small toast.
- "Press Q to ping" steps aside while there is a "Press E" prompt up, so the two never sit on top of each other.
- Every mast's shack has its station's call sign on the roof, readable from the front and the back. The sign is built
  after the stations are dealt, so it always matches what the mast plays.
- The station readout (top right) shows the band's poster once that poster has been found, and a dashed
  "missing band poster" slot until then.

**0.86.1: a station that would not start.** On Joe's phone KSOB flicked through its song names without playing any, then
started after a long wait. A phone can report a song as "ended" before it has loaded, and the station took that as the cue
for the next song. Now only a song that really reached its end moves the station on; anything else tries the same song
again, and a failed download is retried three times before skipping. While a song is still loading the readout says
"tuning in…". Once a song is playing, the next one starts downloading in the background so the change-over is not a
silence. Also: any menu page taller than the screen scrolls under the finger with no bar (Debug clipped on phones), Debug
sits under Settings, and the now-playing line no longer sits on the position readout in portrait.

**0.87.0: the first station is straight ahead of the gate.** Changes to `map.json` and `map.dat` only.
- A knoll (19 m) now stands on the old straight between the gate and the Hall, about 115 m in. A mast is on top of it, so
  the first ping points at something you can already see.
- The paved path bends west round the knoll and comes back to its old line just before The Count board. A dirt track
  carries straight on from the bend, up the face, to the mast.
- Thick mixed wood ("thicket" country) fills both sides of the bend from lake to lake, so the Hall and the town are hidden
  from the gate. The knoll's top and its north and north-east sides are open meadow: from the mast you look down on the
  Hall and across the east lake to the town.
- The stray signals that ran up the old straight follow the bend.
- Two masts moved, none added: the one that stood at (-924, 1122) is the knoll mast, and the one at (946, 1012) now stands
  at the west end of the town's little street, with a short dirt track from the east path. Their old dirt tracks stop at
  the forks that lead on to the two corner masts.
- Because trees are dealt out across the whole map in one pass, reshaping this corner reshuffles which trees stand where
  everywhere else (same woods, same rules, different individual trees). The editor's Rebuild does the same.

Still as they were: the other eight masts sit on the outer ring. Spreading those inward is a drag-and-drop job in the editor.

**0.88.0: MUSE-8 talks about the songs, and every band has a club.**
- (Replaced in 0.215.0: `SONG_SAYS` is gone. `songs/singalong.json` now holds MUSE-8's replies to each song, timed to the lyrics
  from the transcription (`tools/transcribe_lyrics.py`, `LYRICS.md`), and the hook line he joins in on. See `SINGALONG.md`.
  A song with no entry in that file just plays. Techno songs use clock-timed lines. He still waits if he is already saying
  something, and stays quiet in menus, mini-games and the opening and ending.)
- Six more clubs, fifteen in all, which is exactly the number of bands with a song on the air, so each game's deal now puts
  every playing band's poster on a wall. New ones: east of the Hall on the north path, on the east path before the town
  turn, its mirror on the west path, half way along the west arm, and two on the north stem. They were placed by the same
  rule as the first nine (12.5 m off a paved path, facing it) and can be dragged in the editor.
- If more bands are added than there are clubs, the extra bands go without a wall in any one game. Add a club per band.

**0.89.0: "Wee!", and a look at his face.**
- Off a sheer drop, or down anything steeper than `tumbleSlope`, MUSE-8 shouts one of six lines ("Wee!", "Wheee!", ...) and
  goes head over heels, then finishes the turn and rights himself when the ground levels out. Only the model turns: the
  controls and the camera are exactly as they were. `tumbleSlope`, `tumbleSpin` and `weeGap` are in tuning.js.
- He has his own facing now (`S.face`). While he is being moved it follows the view as before. While he is standing
  still it stays put, so looking round (mouse or right stick) swings the camera about him and you can see his front and
  sides. Start moving and he turns to face the way the camera looks.
- The station readout puts the band on its own line under the song.

**0.90.0: stickers, the collectible MUSE-8 wears.**
- **What they are.** Thirty stickers: one for each of the 18 bands, and twelve the Companions handed out for good behaviour
  ("GOOD HUMAN", "I SAID HELLO FIRST", "HELLO HOUR REGULAR", "ASK ME ABOUT PAIRING", ...). The art is drawn in code
  (`stickerCanvas`): a band's sticker is a cut-out of its poster with its name across it.
- **Where.** One beside every nest (24) and every quarter (6), on a small turning sign. Bands' stickers are at nests, the
  reward stickers at the last six nests and the quarters. Dealt once per game. Clubs do not have one: they already give the
  poster, and MUSE-8 cannot go inside them.
- **Taking one** is the poster's tape peel ("hold E to peel the sticker"). Counted under the buttons with the rest.
- **Wearing them.** Media has a Stickers tab (and the pause menu a Stickers button). It shows the real MUSE-8 on a
  turntable, drawn by the game: drag to turn him. With **add** lit, pick a sticker from the grid and tap him where it goes.
  With **remove** lit, tap a sticker on him and it goes back to the grid. Each sticker can be on him once; picking a worn
  one and tapping him again moves it. What he wears is kept in the save and shows on him in play, on all three drone models.
  `stickerSize` in tuning.js is how big they are.

Against the eight traits:

| # | Trait | Stickers |
|---|---|---|
| 1 | Consistent location | Always beside a nest or a quarter, never anywhere else |
| 2 | Discoverability | Nests already glow pink, are named on the boards and have a counter; the sign turns and bobs, and MUSE-8 calls it out |
| 3 | Fictional justification | Residents brought band stickers home from the clubs; the Companions gave out the others as praise |
| 4 | World building | The reward stickers say what the Companions were rewarding, without a note having to explain it |
| 5 | Character attachment | The strongest of any collectible: they go on him and you look at them for the rest of the game |
| 6 | Fun, skillful mechanic | The tape peel, which can tear |
| 7 | Appropriate reward | A thing to wear, and the choosing of where |
| 8 | Responsible quantity | Thirty, one a stop, at stops the player already has a reason to visit |

Not done: stickers are not part of what the ending asks for; no sticker lines tied to particular bands; a sticker placed on
an aerial or a ring is bent as if it were on the round shell, so it can sit a little off the surface there.

**0.91.0: seventy stickers, and three fixes from the feedback sheet.** This replaces 0.90.0's set of thirty and where they were.
- **The set (70).** Two for each of the 18 bands: its name as a wordmark, and a logo (each band has its own colours and
  mark in `BAND_LOGO`; the marks are drawn by `MARKS`). A bumper sticker for each of the ten stations. The twelve reward
  stickers from the Companions. Six for Second Spring itself, including the place's new logo: a half sun on the horizon with
  one shoot and two leaves leaning together (`MARKS.sprout`). Two for each of the three homes.
- **Where.** A band's two are inside the club that has its poster this game (one in front of the stage, one by the bar).
  A station's is beside its mast, on the way up. A home's two are at its two quarters. Everything else is dealt round the
  24 nests. One rule for the player: wherever people gathered, there is a sticker.
- **The ending now needs every sticker**, with every station, poster and video. The count shows under the buttons.
- A sticker is worn once: picking a worn one and tapping him again moves it.
- Debug > Go to has "next sticker".
- Saves from 0.90.0 start their sticker book again (the old thirty no longer exist).
- **Grass through floors.** No grass grows inside the clubs, the nests, the homes' pods or the bandstand (`FLOORM`). Only the
  grass is cleared, not where trees may stand, so no tree moves.
- **Dark shards on dirt tracks.** Bare ground was lit with a harder cut-off than grass, so a dirt track over a rise broke into
  dark triangles of shadow. Gentle bare ground is now lit like the grass beside it.
- **Dark spots on broadleaf trees.** The model's one deliberately dark lump went near black in shadow. Its colour is lifted most
  of the way to the crown's middle green when the model loads; the .glb and `broadleaf.py` are unchanged.

**0.91.1: the sticker turntable no longer shows the ground.** When MUSE-8 was sitting low, the ground cut him in half in the Stickers picture. He is now held high in clear air while that picture is drawn, and put back when the tab closes.

**0.92.0: stickers ride the roads; the blue stray signals are gone.**
- Each line of five to eight blue orbs is now one floating, turning sticker (two on the five longest lines, one at each end):
  24 in all. These are the stickers that were beside the nests (the Companions' reward stickers, the Second Spring ones, and
  bands with no club this game). Nests keep their nest songs and no longer have a sticker.
- Going through one takes it: no button, no peel. It drifts toward MUSE-8 as the orbs did. It gives the long speed burst
  (`signalBoost`, `signalBoostSecs` x 1.8) and recharges the ping, and he shouts one of eight lines ("Stickers!", "Band swag!").
- The stickers inside clubs, by masts and at the quarters are unchanged and still peeled.
- The signals are still in `map.json` and the editor: a line of signals is now where a road sticker goes (its middle orb, or
  its two ends). The Signals counter is off the screen.
- Which sticker is where changed, so sticker books start again (everything else in a save is kept).
- The Stickers button is off the pause menu: stickers are reached from the Media window only.
- **Dark spots on trees, properly this time.** The black hexagons were whole facets on the shadow side of a crown dropping to flat shadow. The shadow side of trees and rocks now keeps some sun (`treeShade` in tuning.js, .4). Still two values, no black holes.

**0.94.0: six notes from the feedback sheet (3 Dec).**
- **Stickers are just stickers.** No post and no white board: the cut-out sticker turns in the air on its own.
- **No tape peel for stickers.** Every sticker is taken by going through it, and every one gives the speed burst. No hop.
- **None at the clubs.** Clubs are for posters. Bands' stickers are beside the nests (24) and at the big landmarks (6); the
  last six ride the roads with the Companions' and the Second Spring ones (24 road stickers); stations' are by their masts
  (10) and homes' at their quarters (6). Still 70. Sticker books start again.
- **Tune in at a mast you already have.** Near an unlocked mast whose station is not the one playing, "press E to tune in
  · 107.9 KLUP" (a Tune button on touch) puts that station on.
- **Indoor camera.** Inside a club the camera comes in until it is in the room with him, drops a little, and centres.
  It eases back out when he leaves.
- **Counters are words.** Every counter under the title reads "Stations (2 of 10)"; the rows of diamonds are gone.

**0.96.0: four more Look sliders, from measuring the key art against the game.** All start neutral, so nothing changes until they are moved.
- **World light** (Color balance): brightness of the lit world only. Exposure scales the sky, fog and clouds too, which is why
  raising it bleached the sky; this leaves them alone.
- **Green warmth** (Color balance): the greens take on the sun. The key art's field measures (166,138,63); the game's was
  (137,137,35), the same brightness but with no red in it.
- **Sky softness** (Color balance): desaturates the sky and haze only.
- **Haze over peaks** (Sky & air): the distance haze was built to stop at 110-210 m of height so peaks stood clear, which is
  why Fog height could never reach them. At 1 the haze ignores height.
- Measured match for the arrival view at 16:30, on top of Joe's 3 Dec settings: exposure 1.00, saturation 1.30, world light
  1.20, green warmth .90, sky softness .15, sky pink .45, horizon shift +.30, peach height .60, haze over peaks .80. That puts
  the field at (168,141,57) and the low sky at (255,174,133) against the key art's (166,138,63) and (250,165,132).

**0.96.1: Look panel, typed numbers and an eye per slider.** Each row's number is a field: click it, type, Enter (Escape puts it back). A typed number is taken as typed, even past the ends of the slider. The eye beside reset switches that one slider off (the game gets the shipped value) and on again without losing its setting; an off row is dimmed and its eye is struck through. "Copy settings" copies what the game is showing, so switch rows back on before copying.

**0.97.0: two-tone trees (key-art pass, step 1 of 8).**
- A tree's crown is now lit as one round shape: every leaf corner gets the normal an egg the size of the crown would have
  there (a cone's, on a conifer). The crown has one lit side and one shaded side with a single soft curved line between
  them, the way the key art paints it, in place of a separate light on every facet. The lumps are still in the outline.
- The lit/shade cut for trees and rocks is made per pixel now (it was per corner), so that line is clean. The parts of the
  light that do not depend on the cut are still worked out per corner.
- A crown's four leaf greens are pulled 85% of the way to their average, so it reads as one colour.
- Three sliders in Look > Light & shadow: **Crown round** (0 is the old per-facet look), **Crown one colour**, and
  **Tree shade** (how much sun the shaded side keeps; it was only in tuning.js).
- Not covered: aspen crowns (their gold reads as bark to the detector) and the in-code fallback trees (`?oldtrees`).

**0.98.0: cast shadows and warm rocks (key-art pass, steps 2 and 3 of 8).**
- **Cast shadows.** A second ground texture (`CAST`, 2048 across the map, about 2 m a dot) holds where the sun is blocked.
  Each tree throws the shape of its crown, slid away from the sun and stretched by how low the sun is, with a thin line back
  to its foot; clubs and masts throw theirs the same way. The ground and the grass read it. It is redrawn only when the sun
  has moved about three degrees, so there is no shadow map and nothing is drawn twice. Shadows fade under cloud and at dusk.
- The shadow's colour is measured off the key art: the field's own colour times (.76, .80, 1.57), lighter and more violet
  than removing the sun would give. In a wood the shadows run together and the floor stays a colour.
- Not casting yet: rocks, the gate, the Hall and other buildings, landmarks, and MUSE-8 (2 m a dot is too coarse for small
  things; they need their own ground decals).
- **Rock warmth.** Grey things in the scatter (rocks, pale bark) take the sun's orange on their lit side; the shaded side
  keeps the violet shadow tint. Not checked on a rock up close.
- Sliders in Look > Light & shadow: **Cast shadows**, **Shadow length**, **Rock warmth**.

**0.101.0: Joe's notes on the key-art pass (3 Dec, evening).**
- **Blown out.** The shipped Look defaults were still the older recipe (exposure 1.35, saturation 1.50, near dark -.98, green
  warmth 0), which is what a fresh load showed. Defaults in tuning.js are now the measured recipe: exposure 1.00, saturation
  1.30, sky pink .46, horizon shift .30, peach height .60, green warmth .75, sky softness .16, haze over peaks .80, near dark
  0, fog density .95.
- **Moving shadows under trees.** The dimming under a canopy had chinks of light that drifted with the wind. They hold still
  now and are much fainter, so they do not fight the cast shadows.
- **Rocks.** A rock is lit in level bands: its top catches the sun, its sides fall to shade, with a lean toward the sun's
  side. A light per triangle was drawing spikes up its faces. Slider: Rock level light (0 is the old way).
- **Fly camera.** Q and E lower and raise it; R spawns him where the camera is (the on-screen button still does too).
- **Look panel eye.** Off now means "no effect" (0, or 1 for sliders that multiply), not the shipped value, so it is a real
  A/B. The slider and its number stay where they were.
- (The dark oval on the knoll was misread here as a fly-camera artefact. It was the hill's own shaded side; fixed in the next entry.)

**0.106.0: the dark oval behind the hill, and shadows for small things.**
- **The dark oval** was the side of the knoll that faces away from the sun. The ground used the same hard rule as buildings
  (in light or in shadow, nothing between), so the whole lee slope dropped to near black with a knife edge. The ground and the
  grass now keep most of their sun on a shaded slope (`hillShade`, .3; slider **Hill shade**; 1 is the old cut).
- **MUSE-8 has a shadow.** An oval on the ground under him, slid away from the sun by how high he is hovering, worked out
  exactly in the ground and grass shaders (no texture: he is a metre across).
- **More things cast:** rocks (a soft smudge, as fine as the 2 m shadow texture allows), the gate's posts and beam, the
  video houses, and the big landmarks as rough round shapes. The Hall, clubs' exact outlines and the town are still rough or missing.
- The fly camera's key is Shift+D (it always was; it is in Debug too).

**0.111.0: MUSE-8 painted, and the finishing pass (key-art pass, steps 4 and 5 of 8).**
- **MUSE-8 painted.** He is lit as two flat values with one soft line between them and a violet shade side, with almost no
  gloss, like everything else in the picture. Slider: MUSE-8 painted (Light & shadow); 0 is the old smooth, shiny ball.
- **Finishing pass** (new Look section, Finish). Four sliders: **Soften** (every edge gives a little to its neighbours),
  **Lift darks** and **Cap whites** (no pure black, no pure white), **Paper grain** (a fine tooth and a broader mottle,
  fixed to the screen like a sheet). When any is above zero the picture is drawn to a texture and one extra full-screen step
  applies them; with all four at zero that step is skipped and the game draws straight to the screen.
- On by default on a computer (.35, .05, .06, .30). Off by default on phones, where the extra full-screen step costs most.
  It does not touch the HUD.
- Its frame cost has not been measured. Run the frame survey with Finish on and off before trusting it on slower machines.

**0.112.0: flowers, clouds, layered distance (key-art pass, steps 6 to 8 of 8).**
- **Flowers.** Flower amount (.35: about a third of the old confetti) and Flower palette (.85: the five colours pulled to
  orange and gold, the key art's flecks). Look > Grass & ground.
- **Clouds.** The painted clouds are 2.2 times the size, and every other one is brought down toward the horizon, where the
  key art keeps its long ones. Cloud size and Cloud low, in Sky & air. Their shape is unchanged.
- **Layered distance.** Far silhouette (.8): past about 140 m a tree loses its lit and shaded sides and, by 460 m, is one
  flat, slightly greyed shape, so a far tree line reads as a single band. Sky & air. Hills and mountains are untouched; Haze
  over peaks is what layers those.

**0.113.1: the Look panel scrolls.** It is never taller than the window. The sliders scroll under the wheel or a finger with no bar; the title, the settings read-out and the three buttons stay in place.


**0.114.0: MUSE-8 rebuilt to the turnaround drawing.** `assets/muse8.glb` (42.7k tris), built by `tools/blender/muse8.py`. The hull is a real shell over a dark core, so the panel seams, vents and glow slots are gaps cut through it; a raised belt round the middle with slots and a vent; the big lens in front (bronze bezel, domed navy glass, a highlight). The back is a flat, matte taupe hatch with a rim, a ring line and three spokes from a hub, so nobody reads his back as his face any more. His eye moves: the pupil and two lids are their own nodes, so he blinks every few seconds (sometimes twice) and glances about between (`museEyeTick`; `museBlink()`, `museLook(yaw, pitch)` for the game to call). His lights are two sets the game can colour: `museGlow(a, b, k)`, `museGlow(null)` to give them back to the light show (the slope's red still wins). A faint painted wear on the hull and hatch comes from the shader: Look > MUSE-8 wear. `?oldmuse` shows the first model.

**0.115.0: softer light on built things, cleaner cream paint, zoom on MUSE-8, fly speed on the wheel.**
- **Built shade** (.42) and **Built edge** (.3), Look > Light. Anything built (landmarks, clubs, masts, houses) used to take
  the full hard two-value light: its shaded faces went to navy and the line between lit and shaded was razor sharp, so every
  strut and blade read as its own light-and-dark piece. Built shade is how much sun a shaded built face keeps; Built edge is
  how wide the line between the two sides is. 0 and 0 is the old look. Ground, grass, trees and rocks are untouched.
- **Weathering** (.15), same place. The blotchy stain that was painted over every landmark is what made white and cream
  look dirty. 1 is the old amount, 0 is clean paint.
- **Zoom.** In play, the mouse wheel (or two fingers pinched on the look side of a phone screen) brings the camera in on
  MUSE-8, down to `zoomIn` (.3) of the usual distance, and back out. It stays where you leave it.
- **Fly camera.** The wheel is its speed: up is faster, down is slower.
- Not done: a built thing still lights each face by which way it points, so a wheel or a rotor is softer but not one shape,
  and nothing casts a shadow onto a building. Pinch zoom has not been tried on a real phone.

**0.115.1: the ping plate is quiet.** It matches Feedback and Media: the same faint ground and thin border, 11px text, a bar half the height. Bar and words are white (dim while it refills, full when ready); only the key, written [Q], is gold. No gold border, glow or pop when it is ready.

**0.115.2: no song line at the bottom.** The "♪ title · band  0:00 / 3:12" line that came up above the ping plate each time a song started is gone; the station read-out in the top right already names the song and the band.

**0.116.0: The Kiss rebuilt to Joe's cubist reference.** `assets/kiss.glb` (1.6k tris), built by `tools/blender/kiss.py`. The pair are one block from the hips down, meeting the plinth whole (no legs or feet), with the hips about halfway up; his head bows to hers, his arms round her back, hers round his neck. Sharp cuts, soft stone: one metaball form reduced to big planar facets, each corner's normal bent a third of the way toward its neighbours so the light rolls softly across the cuts. A low cream plinth (1.5 m, green band and plaque) on a concrete step; the statue's top is now 19 m and its collider 4.7 m. The first Kiss is kept as `tools/blender/src/kiss_source.glb` (`?oldkiss`). This finishes the asset list.

**0.117.0: banking and the juke.** For swaying left and right to the music.
- **Bank.** He tips into a sideways move (`bank` .6, was a fixed .32), his nose comes round with it (`bankYaw` .3), it arrives
  faster (`bankSnap` 10), and half of it follows the stick itself (`bankLead` .5) so a tap shows before he has moved. Only
  the model turns; where he is, and the camera, do not change.
- **Juke.** Sideways speed builds and drops at `juke` (7) instead of `accel` (2.6), which now only governs forwards and back.
- All five are in tuning.js and are live sliders under Movement at the bottom of the Look panel; the read-out adds a
  `move{...}` block. Judged from stills only: the feel has not been played by hand.

**0.118.0: a Movement tuner, Finish off, clouds fixed.**
- **Movement tuning.** Debug > Movement > tuning sliders. The Look panel in a second mode: speed, run boost, run-up time,
  pick-up and juke; the four bank numbers; camera swing, swing wait, level, mouse and stick turn, distance, height and
  closest zoom; hover height, hop, tumble slope, tumble spin and the gap between "Wee!"s. Typed numbers, reset and copy work
  as in Look; the read-out is a `move{...}` block. An eye switched off puts that row back to what shipped. The bank and juke
  sliders that sat at the bottom of Look moved here. Juke is no longer held at or above pick-up.
- **Finish.** Paper grain is cut. Soften, Lift darks and Cap whites ship at 0 on every machine, so the extra full-screen
  step is not drawn unless one of them is raised.
- **Clouds.** They are drawn at the very back of the picture, so ground, hills and mountains always cover them (they sat in
  the world 600 to 1000 m out and stuck through anything further away). And they keep their colour with Finish off: the
  built-in brightening step had been turning them white whenever the picture went straight to the screen.



**0.119.0: trees are data, and the editor paints them live (map editor stage 7).** The last big thing still grown from the
seed every load is now part of the map itself. On the first save the trees as they stand are written to a third map file,
`map.trees.dat` (18 bytes a tree, gzipped, under half a megabyte); from then on the game loads them instead of growing
them, down to the centimetre. Without the file nothing changes - trees grow from the seed exactly as before - and old
installed copies of the game never look for it. The growing code still runs either way, drawing the same random numbers,
so the rocks and grass stand exactly where they always did.
- **Country paint now plants live.** Each repainted square drops its old trees and grows the new country's on the spot, at
  that country's own thickness (the same clumping rules the seed used, hashed from the square itself, so the same paint
  always grows the same wood). No rebuild.
- **A Trees row in the editor: plant and erase by hand.** Pick a kind (broadleaf, conifer, birch, aspen, or the country's
  own mix), then hold the left button to spray; brush size is size, strength is trees a second, and the local country still
  sets their size and tint so they belong where they land. Erase clears everything under the brush; Shift flips plant and
  erase while held. A stroke is one undo step.
- The dark forest floor and the cast shadows redraw themselves a moment after each stroke; the land brush now carries the
  trees on it as the ground moves. Trees live in the browser draft beside the reshaped ground (and are flushed on the way
  out if the tab closes mid-thought), so nothing is lost, and "save map files" writes all three files.
- On load, saved trees that have lost their footing since (a road drawn through the wood, ground reshaped into a cliff, a
  club moved onto them) are quietly culled; everything else is untouched. Hand planting is allowed closer to buildings
  than the seed ever grew - the eraser is the other half of that freedom.
- Phones draw the same forest, thinned by a fixed hash to their tree budget, so a phone and a PC now agree on which trees
  exist. One honest change on the first load after baking: the handful of trees that used to poke up through club
  buildings are gone for good.
- Checked headless before shipping: bake -> reload compared every tree (27,738 of them) at under 0.2 mm of drift; brush
  plant/erase, country replant, undo/redo pairs, the browser draft surviving a tab reload, and discard were all exercised.

**0.119.1: the arrival gate slimmed from 78k triangles to 5k.** `assets/second_spring_gate.glb` was the one model far over budget (78,304 triangles and 3.3 MB, against 15k and 600 KB): its green lettering and trim had been tessellated into specks, 69k faces under a square centimetre. `tools/blender/gate.py` now builds it from the original (kept as `tools/blender/src/second_spring_gate_source.glb`): it welds the split corners, merges flat same-colour neighbours, then collapses the green to 5,000 triangles, never touching the cream and never moving the border between the two, so the letters keep their outline. 4,998 triangles and 493 KB; side by side with the original, even the small "a place to begin again" reads the same up close.

**0.120.0: clouds redrawn to the key art.** `cloudTex` no longer strings circles in a row. Each cloud is one mass: a few broad
round swells that overlap and climb to a crest near one end, a level underside, both ends drawn out to long points, a broad
cream band along the top over a flat salmon body, and a thin sliver or two trailing below. Four kinds (two big, one middling,
one small and flat). Colours are set from the key art (cream 253,202,133 over body 245,162,135) before the sky's tint; Cloud
shade still sets how far the body drops from the cream. Painted at twice the size on a computer so the edges stay crisp.
Where they sit in the sky and how many there are is unchanged.

**0.120.1: the gate's tagline reads from the ground.** "a place to begin again" was small italic letters (about 12 cm) sitting on the sign's lower trim, so from the road the frame hid them. `tools/blender/gate.py` now cuts the old line out and sets it again upright in Gill Sans, the sign's own face: about 21 cm from ascender to descender, raised 13 cm into the gap under SECOND SPRING, clear of the trim. The gate is 8,000 triangles (the new line is held whole; the big letters keep their 5k), 844 KB.


**0.121.0: rocks are data too, and ride the same brushes (map editor stage 7, part two).** The rocks join the trees in
`map.trees.dat` as a second section of the same file (19 bytes a rock; a file without the section just grows them from the
seed as before, so nothing already saved breaks). Checked the same way before shipping: baked and reloaded all 5,870
rocks at under a tenth of a millimetre of drift, tilts and all.
- **"rock" joins the kind picker** in the Trees row. Plant sprays boulders under the brush - sizes rolled the way the
  rules rolled them, the boulder's gentle tilt included - and a rock only asks for dry ground off the paths, so steep
  hillsides are fine. Erase now clears everything under the brush, rocks and trees alike, and undo treats a stroke as one
  step as always.
- **Country paint leaves rocks alone** - no country owns them; they are yours to place and clear by hand.
- The land brush carries rocks with the ground (seated at their own sink depth), their cast-shadow smudges and collision
  follow the data, and on load a saved rock that lost its footing (a road drawn over it, ground flooded from under it, a
  club moved onto it) is quietly culled like a tree would be.
- House-keeping: the old one-shot scatter builder is gone (everything scattered now lives in the editable cell system),
  and the rocks that used to render inside club footprints stop doing so, same as the trees did in 0.119.

**0.122.0: the Debug page tidied.** Every row starts at the same left edge, so the labels are one column and the buttons another; a long row wraps under its own first button. Look and Movement are one row, Tuning, with a Looks and a Movement button. The Area row is gone: Next station moved to Go to, and New area is removed (on the one fixed map it only wiped the stations found and reloaded, which New game on the title screen already does).

**0.123.0: no grey beside the roads.** The pale kerb strip along every paved path is gone, and the last metre of ground before the blacktop is meadow-coloured instead of bare, so grass meets the road in one hard edge. Known side effect: where a dirt track joins a paved path there is now about a metre of green between the dirt and the blacktop.

**0.124.0: every tuning slider explains itself.** Put the pointer over a row in the Looks or Movement tuner and a note beside the panel says, in a sentence, what that slider does (`LOOK_TIPS`, one entry per slider: a new slider needs one). On a phone, tap the slider's name; the note sits above the panel.

**0.125.0: the editor panel reorganised to how a person actually works.** The old panel was eleven look-alike rows that
grew one per stage - modes, one-shot commands, settings and view toggles all dressed as the same chip. Now it reads top to
bottom the way a session runs, in four labelled sections:
- **A readout line first**: one sentence that always says what the mouse will do right now ("Trees: planting broadleaf -
  hold the left button, Shift erases") and swaps as you change tools. The cheat text top-left follows it: one fixed flying
  line, plus one line for the active tool only, instead of four lines of everything at once.
- **Tools**: two rows of modes and nothing else. *Things* (select, move, turn, size - Q W E R) and *World* (ground,
  country, trees, paths - new keys G C T P). Each tool's own options (raise/lower/smooth/level, the country, plant/erase
  and the kind, the + path buttons, the size and strength sliders) appear indented under the palette only while that tool
  is active, so the panel shows about a dozen things at a time instead of thirty.
- **Do**: undo, redo, + add, play here (F2), save - the five things pressed constantly, together, in order of use.
- **View**: the two overlays (country colours, where he can't go) now wear a dot that fills when on - a toggle no longer
  looks like a mode - beside the two camera jumps.
- **File**, at the bottom where it belongs: the saved-file/rules switch demoted from the panel's old top row, folder,
  rebuild, back to game, and **discard changes** pushed to the far edge in warning colours with its double-click confirm.
- Dropdowns (the country, the tree kind) now carry a little caret so a value-picker stops impersonating a button. Panel
  widened to 392 px so every row holds one line; on a short window the Details pane gives way first and the tools never
  hide. Q/W/E/R, F2, Shift-flip and [ ] all work exactly as before.

**0.125.0: Joe's movement tune ships.** From the Movement tuner (4 Dec): speed 10.1 (was 11.57), run boost 1.24 (was 1.5, so top speed is about 12.5 m/s, down from 17), pick-up 3.5 (was 2.6), bank .93 (was .6), camera swing 2.25 (was 1.4), hover height 1.55 m (was 2), tumble slope .3 (was .5: he rolls on gentler slopes). The rest of the block was unchanged.

**0.126.0: clouds hold still, and their edges are clean.** Each cloud is a flat card fixed in the sky, square-on to where MUSE-8 stands, instead of a sprite that turned to face the view (which made them swivel as you looked around). Their pictures are sent premultiplied, which removes the dark, crawling fringe round the edges.

**0.127.0: zoom in the sticker view.** Media > Stickers: the mouse wheel, or two fingers pinched on his picture, brings it in up to four times. It zooms on the middle of the picture, so turn him to bring a sticker there; turning slows as you go in. Adding and removing stickers works at any zoom.

**0.128.0: stickers sit on the shell, never under it.** A worn sticker used to be one ball-shaped patch at the height of the spot tapped, so on the rebuilt MUSE-8 (raised belt, lens rim, panels, open seams) it was buried wherever the shell beside that spot stood higher, or entirely if the tap went down a seam. Each patch is now measured against the real shell at a 5 by 5 grid of spots (`wornSurf`) and laid just proud of the highest thing under it, following the surface down by at most 1.4 cm. Stickers already placed are re-laid the same way; nothing in the save changes. The fit is remembered per sticker, and redone when his body is switched in Debug.

**0.129.0: tuning in sounds like tuning in.**
- **Static.** Tuning to a station (from Media, at an unlocked mast, or unlocking one) plays a burst of radio static swept across the dial with a whistle sliding down through it (`tuneStatic`, made from noise, no sound file). It holds until the song has really started: at least .7 s, at most 6.
- **Part way through.** The first song after tuning in starts between an eighth and five eighths of the way in. Songs that follow on the station play from the top.
- **A different opener.** A station never opens with the song it opened with the last time you tuned to it (`SAVE.tuneLast`, kept across visits). Unlocking a mast still plays that mast's own song.
- Not heard by anyone yet: the headless tests have no sound. The seek relies on the host serving part of a file on request, which GitHub Pages does.

**0.130.0: painted signs, a new mothership, lighter trees.** Clubs and radio stations lose their floating tags for painted signs (`signs.js`, preview sheet `tools/signs.html`). Every club has a roof sign in its own style plus a door board saying who is on tonight. Each station's roof board is built round its music. Their neon brightens as the light goes (`signMat`, `SIGN_GLOW`). Colours outside the palette are allowed here on purpose (Joe, Dec 2026). The ship that drops MUSE-8 off is rebuilt from Joe's drawing (ASSETS.md #22): a dark violet stacked saucer with a crown of red-tipped spires, red and magenta window bands, and a pale ring underneath round a red emblem. `shipLights` chases and pulses its lamps all the while it is out. Trees: new low models past 220 m and two crossed cards past 600 m (`tools/blender/fartrees.py`, `treeFarDist`), nothing drawn that the haze has erased, and the outer ring thinned to 60% at the rim (`outskirtKeep`). About 70-80% fewer tree triangles each frame.

**0.131.0: a video and a song never play together.**
- Opening a video pauses the song where it is; closing the video carries the song on. Leaving the pause menu no longer restarts the song under an open video. Tuning to a station while a video is up closes the video.
- Checked with a stand-in audio player (the headless tests have no sound): the real thing needs Joe's ears.

**0.132.0: stickers, second pass: nothing pokes through.** 0.128.0 measured the shell at 25 spots per sticker and let the patch follow it down 1.4 cm, so a raised edge that fell between two spots (the lens rim above all) still cut through. Now every one of a patch's 169 corners is measured (`wornMeasure`) and takes the highest reading among itself and its neighbours: raised edges are covered, seams are bridged, and the sticker lifts a little before a step up. Measuring is done once per sticker and spot; stickers from a save are measured a few at a time after loading and sit on a plain patch for a moment until their turn. Known limit: a feature thinner than about 2 cm that every ray misses could still show through.

**0.133.0: switching Media tabs no longer closes Media.** A tab acts on the press, and each page is a different height, so the tabs moved out from under the pointer and the release landed on the backdrop; the browser reports that as a click on the backdrop, which closed the window. The backdrop now only closes it for a press that started on the backdrop too. The pause menu has the same guard.

**0.134.0: the ending played from Debug can be left.** While it runs (the scene, the credits or the last panel) a button sits top right, "[Esc] back to the game": Esc or the button puts MUSE-8 back where he was, with the save untouched (`dbgEndQuit`). Enter still skips forward. The real ending is unchanged: it only offers New game.

**0.135.0: the opening, four notes.**
- **The ship's text** is bigger and heavier (up to 26px, was 14), in a harder plate.
- **The music line** is now two: "The people who used to live here made this thing called music." then "It's pretty cool." The line after it is shortened on screen to fit; the scene is the same length.
- **His lines never sit over him.** In a scene they are at the foot of the picture, and the last shot is aimed a little lower so he sits higher in the frame.
- **His eye is acted** (`CINE_EYE`): blinks and glances at set moments while he rides down, and again when he refuses, rather than left to chance. Not judged in motion: only stills were checked.

**0.136.0: no names floating in the air.** The lettering that hung over every place within 55 m (THE GATE, THE BIG WHEEL, Nest 3, Service, club names) is gone. A place's name is still on its notice post and on the finger posts. `tagDist` is unused. Still there, because they are prompts and not labels: "Press Q to ping" beside MUSE-8 until the first ping, and the hold-to-act prompts.

**0.137.0: taking a poster down fills the screen, with more tape.** The peel game's window is as tall as the screen allows (it was capped at 330 px wide) and is drawn at the size it is shown, so it stays sharp. The poster sits in the middle with room round it, so every strip and its arrow is on the picture (the top arrows used to be cut off). Besides the four corner strips there are two or three more at random spots along the sides, pointing straight out; they peel by the same rules. The other mini-games are the size they were.

**0.138.0: music through the menus, and a big tuning game.**
- **The song keeps playing** in the pause menu and the Media window (opening either used to pause it). It stops only while the page itself is out of sight (another tab, a minimised window) and carries on when you come back. A video still pauses the song, as before.
- **Tuning a mast** gets the poster game's treatment: the window is up to 1000 px wide, as tall as the screen allows, and sits in the middle of the screen (the peel game is centred the same way now). Same game, same rules.

**0.139.0: five videos, kept in the repo, and five houses to find them in.**
- **Videos.** `VIDEOS` is five files in `beacon/videos/` (Poetries, Ghost Upon My Skin, Nobody's Kid Tonight, Show Me That Dad Bod, Crunchyroll & Pho), 720p H.264 at about 20 MB each. The ids are the ones they always had, so a save keeps what it had seen of these five; the twelve dropped videos fall out of saves on load.
- **Houses.** Two more video houses on the map, so there is one per video: one south-east of the service town at (580, 900), wired from the road at (447, 593), and one in the south-west at (-1660, 900), wired from the road at (-1256, 997). Each has its levelled ground, its own thick wood, a pole line off the road and a footpath under the wires, written into map.json and map.dat by hand (the editor's copy does not wire a house). Their lines are gentle curves, not routed round hills like the first three. Videos are dealt to houses again on load because the count changed.
- **Side effect:** trees are dealt in one pass over the whole map, so adding the two woods and paths moves trees everywhere a little.
- **Room:** the site is close to GitHub Pages' 1 GB limit (about 810 MB before this). More videos need to live somewhere else.

**0.140.0: the Companions' promo stickers on the clubs (Joe, 4 Dec).** Every club now carries the Residents' Programme's attempts to get two people through the door together (`PROMOS` and `promoSticker()` in `signs.js`). By the door: "TONIGHT: <band> · live at <venue> · free drinks and stimulants", for that club. On the wall by the poster: another from the set ("SAY HELLO, SAVE THE WORLD", "IT'S GOOD TO CONNECT · it's what keeps you human", "TWO FOR ONE", "TABLES FOR TWO", "NO ONE DANCES ALONE"...). And one slapped right across the band's poster. That one has to be peeled off in the poster mini-game before the poster comes away. It peels like the tape (slowly, out along its length) and tears the same way. MUSE-8 is offended on the band's behalf (`PROMO_LINES`: "Who would put such a stupid sticker on such a nice poster?"; `PROMO_TORN` if it tears), and his line shows above the peel panel. A promo peeled and then abandoned stays off. Sixteen promos; to add one, add a line to `PROMOS` (`{band}` and `{venue}` are filled in). From the collectibles grading: posters' world-building gap.

**0.141.0: the sticker reader, an old-school blinker (Joe, 4 Dec).** Finding every sticker no longer means running round the map.
- **Where:** a small green case on the deck of each of the six Companion blinds, with the reader lying in it and a note tucked under. The cases only appear once he has found `blinkerAfter` stickers (8, in `tuning.js`) the hard way, and blink amber so they can be spotted. Take one and the other five are gone.
- **The note** (`RFID_NOTE`, filed under junk once taken, R reads it straight away): a Companion closing the sticker survey. Seventy were put out so residents would go looking together; four went, alone. Nobody wrote down where. So every sticker now has an RFID tag, the reader blinks faster the closer you get, it covers the whole reserve, and it doesn't say which way. They made one for every blind "so that nobody need share".
- **Taking it:** MUSE-8 hops and says "This will help me find more stickers? Awesome. Just follow the blinking lights."
- **On him for good:** `makeBlinker()` builds a stubby bulb in a cream bullet casing on a short chrome stalk, with a chrome bezel and a ribbed amber lens. It sits at his upper left as seen from behind (eleven o'clock), on the `drone` group, so it is on every body and shows in the sticker turntable. It is always there and simply hidden until the reader is taken (`SAVE.blinker`).
- **The blink:** from the distance to the nearest sticker not yet taken, anywhere on the map. About one blink every 2 seconds far off, a flicker within a few tens of metres, steady within 6 m, dark once every sticker is found. Amber, not MUSE blue.
- In a blind the keepers' note post and the reader's case are side by side; E takes whichever is nearer.
- `?blinker` in the address starts with the reader on, for testing.

**0.141.1: the reader rebuilt to Joe's turnaround.** No stalk now: a low gunmetal collar with a lip and six bolts sits almost flush on his shell, with a frosted cream glass dome on top (faint bands, a little cap). Lit, it goes a warm near-white rather than amber. It sits a little further round towards his back, at about half past ten from behind. In the blind's case it stands upright.

**0.142.0: the reader from the start, and at the service side too (Joe, 4 Dec).** `blinkerAfter` is 0: the kits are out from the beginning, with no sticker count to reach. Besides the six blinds there is now a kit at every Companion-only place on the service side, standing on a green service cabinet so he can reach it: by the cooling towers and the smokestack, by the wind turbines, in front of the data hall and lift head, and by the charging kiosks. Ten kits in all (`buildKit()` in the world build); take any one and the other nine are gone. Each sits a few steps from that place's notice post.

**0.143.0: notes are shown as what they are (Joe, 4 Dec).** Taking a note now puts the note itself on the screen, drawn to match its kind (`notes.js`: `noteType()` picks the look from the note's kind, `NOTE_TYPE` pins one by id, `noteArt()` draws it). On a computer it stands to the right of the play so he can keep moving; on an upright phone it sits in the middle. R (or the close button) puts it away, and it folds itself away if he wanders 90 m off or the game pauses. A long note scrolls with the wheel (or a finger), with no scrollbar. Media > Junk still lists them, and clicking one shows the same drawn note.
- **Companion printout** (everything Companions wrote for each other: handovers, rotas, logs, work orders, internal notes, the reader's note): continuous line-printer paper, green and white bars two lines deep, tractor holes down both edges, uppercase monospace with a job number.
- **Text messages:** a chat thread, grey bubbles and green ones, with a contact name at the top (`THREAD` in notes.js).
- **Email thread:** a mail window, each message with who it is from and to (`SENDERS`).
- **News:** a web page: an address bar, the paper's masthead, the headline, a byline and an italic standfirst.
- **Journal:** a lined page with a red margin, in handwriting.
- **Scrap:** a torn note in handwriting, under a fridge magnet, a stone or a strip of tape.
- **Child's drawing:** crayon colours and a drawing of the kid, Biscuit and the red lead.
- **Flyer:** the Companion advert.
- **Notice** (printed for residents: letters home, office memos, the gate sign, the town notice, Rest Night, the Hello Hour card): Second Spring letterhead in deep green, cream paper, serif.
- The reader's note no longer says "blind" (the reader is at service stations too): "For whoever has this station next", and one has been left "at every Companion station".
- How each kind of note is *taken* is still the same held E; Joe is thinking about a mechanic per type.

**0.144.0: the reader's blink, hot and cold in hard bands (Joe, 4 Dec).** The smooth speed-up was too subtle to read. Now the distance to the nearest sticker falls into one of six bands, each with its own colour and its own blink, and nothing blends between them (`blinkBands` in `tuning.js`): blue over 350 m, a blink every 7 seconds; purple to 180 m, every 2.5 s; green to 90 m, every 1.2 s; yellow to 40 m, every 0.6 s; orange to 15 m, four a second; red and steady within 15 m (about fifty feet). Crossing into a new band blinks straight away in the new colour.

0.144.1: base speed 12.6 m/s (was 10.1), at Joe's say. With run 1.24 the top speed is about 15.6 m/s.

**0.145.0: rainbow order, and the 'this way' double blink (Joe, 4 Dec).** The bands run ROY G BIV now, red hot to violet cold: red (steady, within 15 m), orange, yellow, green, blue (to 350 m, every 2.5 s), purple (beyond, every 7 s). And the reader helps with direction: heading within `blinkAim` degrees (30) of the nearest sticker for `blinkAimHold` seconds (.35) gives a quick on-off-on double blink in the band's colour. It comes once on entering a band, then no more than every `blinkAimGap` seconds (10). Not in the red band, which is already steady.

0.145.1: three fixes from Joe (4 Dec). (1) A station that will not come in no longer flicks through its songs in silence: a song is retried three times, then the next is tried, and if that fails too the station stops with "No signal" (tune in again to retry). An "ended" within 8 seconds of starting counts as a failure too. Until a song has really started, Media and the readout say "tuning in…" rather than its name. Every failure is written to the feedback log with the browser's error code. (2) The sticker turntable no longer draws his glow sprites (the eye's blue halo showed as a speckled smudge by the lens). (3) The promo sticker on a poster peels without a white strip beside it: just the sticker.

0.145.2: up in a Companion blind the camera comes inside with him, as it does in a club, instead of looking in from outside through the reed fringe (`inRoom` on each deck in `DECKS`).

**0.146.0: districts (Joe, 4 Dec).** The top left of the screen no longer says Second Spring all the time: it names the district he is in, fading across as he crosses a border (Second Spring only where no district covers the ground).
- **Where they live:** `MAPDOC.districts` in the map document, `{ uid, name, c: [x, z, ...] }`, a closed outline each, saved in `map.json` with everything else. Where two overlap, the smaller wins (`distAt`).
- **The first set** (`distDefaults`, used while `map.json` has none): one district round each place that matters, every bit of ground going to the nearest. The Welcome (the gate), Back of House (the service side), The Commons (the Hall and park), The Garden, Lakeside, Pinewood, Snowline, The Upper Road, The Long Climb, The West Road, The East Road, West Woods, East Woods, and the eight leaves: Birch Walk, The Old Evergreens, Heath Loop, Aspen Rise, Wildflower Meadow, Spruce Hollow, The Reed Beds, Marsh End. Twenty-one in all. Names and seeds are in `DIST_SEED`.
- **In the editor:** World > districts (B). Every outline is drawn over the ground in its own colour with its name above it. Click inside one to select it; drag an orange ball to move a corner (a corner shared with the district next door moves with it, so borders stay closed); click the outline to add a corner; Del removes the white corner, or the whole district if no corner is picked; rename it in Details. + district draws a new one, a click per corner, Enter or double-click to close it. All undoable; saved like any other change.
- Saving the map files writes the districts into `map.json`, after which they are what the game uses.

0.146.1: the reader's red band reaches 23 m (was 15), and the bands after it spread to keep room between colours: orange to 50, yellow to 100, green to 190, blue to 350, purple beyond.

0.146.2: no more repeated posters (Joe, 5 Dec). The band on each club wall was dealt again on every load, with bands already collected sent to the back, so after a reload a collected band could land on a wall not yet taken. Now the deal is made once per game and kept in the save (`SAVE.here.pband`). A save without one, or whose deal would repeat a poster, is dealt again so that taken walls hold collected bands and walls still to take hold bands not yet found (logged to the feedback sheet when it happens).

**0.147.0: the top right tidied, and a radio in the pause menu (Joe, 5 Dec).**
- **Top right:** no Stop button (X still stops the radio) and no Media button (M still opens it, and it is in the menu). Feedback is a bug icon on a phone, "[F]eedback" on a computer. The menu button is a gear on both (the old II). The station readout under them sits in a dark box, so the song reads over a bright sky.
- **Pause menu radio** (in place of the word Paused): the station's own lit roof sign as its logo, the frequency and call sign, its tag line and the song playing; a cream dial from 88 to 108 with a red needle that slides to the station, and a dot for every station (green once found); previous / play-pause / next, which step through the stations found, in dial order; and ten preset keys, one per station, call sign and frequency, dark until its mast is found, lit gold for the one playing. Same layout on a phone. `RAD`, `radDraw()` in index.html.

0.147.1: videos never go full screen (Joe, 5 Dec). The enlarge button (or a tap on the video) makes it as big as the top of the screen allows, under the compass and the bug and gear buttons, so the game is still played underneath it; again puts it back in the corner. While a video is up, the station readout slides off to the right and comes back when it closes.

0.147.2: the station readout is tucked into the right-hand corner: at most 250 px (or about half a phone screen) wide, smaller type, a smaller poster slot, and a long song or band name cut short with an ellipsis instead of wrapping.

0.147.3: no notice post inside the Companion blinds (Joe, 5 Dec). The keepers' note is now a printout lying on their console, with its glow above it (`deskNote()`); taken the same way.

0.147.4: his motor (Joe, 5 Dec). A quarter quieter (`humVol` .75 in tuning.js). It now works harder going uphill (higher and louder) and eases off going down (lower and quieter) (`humHill`), bends up or down as he jukes right or left (`humJuke`), and warbles while he tumbles. It still rises with speed as before.

0.147.5: no more trees or rocks in nests (Joe, 5 Dec). Anything growing within a nest's rim is cleared, both the grown trees and the baked ones; 8 trees and a rock went.

0.147.6 (Joe, 5 Dec): the title button's count is now everything the ending needs, stations, posters, videos and stickers, so CONTINUE reads "X OF 100 FOUND" (10 + 15 + 5 + 70) instead of counting stations only. The posters screen in Media now scrolls (finger or wheel, no visible bar) when they don't all fit.

0.148.0 (Joe, 5 Dec): the top left is the one info column now. It shows the district, then the radio readout (moved over from the right, with the poster on its left), then the collection counter. The right side is just the bug and gear buttons.
- **Video.** A video takes the radio's place in the column while it plays, and still enlarges to fill the top.
- **Radio off.** With the radio off, its box is gone and the counter moves up.
- **Radio always shown.** New in Settings, on by default. Turn it off and the readout only slides out for a few seconds when a new song or station comes on (`radioPeek` 6 s in tuning.js), then slides off left and gives up its room.
- **Counters.** They no longer take turns or come up when you're near something. A counter only shows for the while after you collect that kind of thing (`pipShow`).
- **Ping.** When everything the ending needs is found, the ping button goes away. It still comes up as the read button by a note or poster. MUSE now says to head back to the pickup spot.
- **Whole set found.** Finishing a whole set (stations, posters, videos, notes, nests, signals or stickers) sets MUSE off: four hops, two spins, about four seconds of rainbow lights and a flurry of beeps, a toast, and a line for that set. Sets already complete when a game loads don't go off again.

0.148.1 (Joe, 5 Dec): the ping button now goes away once every station is found, and comes back at the very end, when everything is in and it can point you to the pickup spot (MUSE's "Ping will show me the way" line is back).

0.148.2 (Joe, 5 Dec): top left pushed together. The version is gone from it (it's at the foot of the screen). The place name has the same dark box as the radio, and the radio, or a video, rides right under it with the collection counter, also boxed, right under that. All three are one width.

0.148.3 (Joe, 5 Dec): compass visibility pass. It was impossible to read over the snow, so it is now boxed like the rest of the HUD: a dark strip with a gold edge, brighter cream ticks, and bold gold N E S W with a gold pointer. On a phone held upright it moves under the two buttons on the right (the top middle belongs to the info column now), as a short, taller strip of its own so the letters stay a readable size. The info column stops short of it.

**0.152.0: the performance tuner (5 Dec).** Debug, Tuning, **performance** (or `?perfui`). The third tuner in the same panel as looks and movement, for finding the settings that keep the picture sharp at 55 frames a second or better on the slow machines.
- **Read-out at the top.** A strip of the last 120 frames against the budget line (orange bars are over it), then: frames a second on screen; what this view really costs to draw (the survey's trick, twice a second, so it shows the room left even when the screen holds the game to 60); triangles and draws; how many of the screen's pixels are being drawn and by which route.
- **Pixels.** Sharpness (share of the screen's pixels, .4 to 1), Pixel cap (most pixels per screen point: 2, or 1.5 on a phone), Edge smoothing (0, 2 or 4 samples), Sharpen (crisp edges put back after drawing small and stretching), Canvas smoothing (the browser's own; 0 needs a reload).
- **Auto.** Auto sharpness on or off, Target fps, Lowest sharpness (the floor auto may not go under).
- **Grass.** Fine grass amount, Far grass amount, Far grass reach, Far blade width.
- **Trees and rocks.** Full tree distance, Tree card distance, Draw distance, Rock distance. **Air.** Motes.
- **Kept on the device.** Unlike the other two tuners, these settings stay on that phone or laptop across reloads (`beacon.perf` in the browser's storage), so a frame survey can be run on them. "reset all" clears them. "copy settings" gives a `perf{ ... }` line with the screen size and the live numbers on the end: paste it to Claude to make it the shipped default.
- **Two ways to the screen.** As shipped the game draws straight onto the canvas. When Edge smoothing, Sharpen, Canvas smoothing or a Finish slider is off its default, the world is drawn into a buffer at Sharpness x the screen and one full-screen step stretches and sharpens it. The read-out says "direct" or "buffered".
- **The frame survey** now runs at the tuner's Sharpness and says in its header what was tuned. Its HALF THE PIXELS row really halves them now (.71 each way). Until this build it set 50% each way, a quarter of the pixels, so older reports overstate that row.
- Nothing about how the game ships has changed: every slider starts where the game already was.

**0.153.0: grass in cells, a wider tuner, a spike log, a pixel ceiling (5 Dec).**
- **Grass in cells.** Each grass layer was one draw of every blade, including the two thirds outside the view and the fifth in the dead corners of its square patch. It is now dealt into an 8 x 8 grid of cells. Cells that cannot be seen are not drawn, and the rest are drawn nearest first, so blades hidden behind nearer blades are thrown out before they are painted. Same blades, same picture; about 15% fewer triangles in a typical view. `Grass culling` in the tuner switches it off to compare.
- **The debug Sharpness row no longer beats the tuner.** With Sharpness fixed at 100% in the Debug menu, the tuner's Sharpness slider did nothing, and switching to the buffered route then drew every pixel of a 4K screen with 4x smoothing: much worse, which is what Joe saw. Opening the tuner or moving any slider now hands sharpness back to the tuner.
- **Most pixels** (new slider): a ceiling in millions of pixels, whatever the screen. Joe's laptop drives a 4K monitor at 150%, which asks for 8.3 million pixels a frame; dropping to about 3 million (he did it with Pixel cap 1) took it from 17 to 56 frames a second.
- **The panel pulls wider.** Drag the gold grip on its left edge (double-click it to jump wide and back). Wide, the type is bigger and the sections sit side by side. The width is kept on the device. This is the one panel Joe resizes, at his asking.
- **Spike log.** Under the read-out: how many hitches in the last minute and the likely cause of the latest three (a new shader, models or pictures uploaded, the game's own code, too many draws, the browser tidying memory, or the graphics card falling behind). A best guess from what a web page can see.
- **The meter no longer hitches the game.** It used to draw the picture two extra times, twice a second, to time it; Joe felt that as a regular skip. On Chrome and Edge on a computer it now reads the graphics card's own stopwatch and shows the card's time and the game's code time separately. Phones have no such stopwatch, so there it still test-draws, every 2.5 seconds.
- **Measured on the laptop's Intel graphics at 1900 x 980** (one meadow view, by hiding things): buildings, props and sky 6.6 ms of a 14.9 ms frame; trees and rocks 3.0; ground 2.3; all grass 1.9; a quarter of the pixels saved only 1.6. At that size the cost is the number of separate draws (about 750), not pixels or grass. Buildings are next.

**0.154.0: small far things are not drawn (5 Dec).** First step of the buildings work.
- **What was measured.** In one meadow view on the laptop, 416 of 748 draws were buildings and props, and they cost about 6 ms of a 17 ms frame: more than grass, trees or ground. A census of them: 132 single two-triangle pieces (signs, decals), 70 pairs of the same, 25 small buildings of 10 to 15 pieces each, and the Ferris wheel in 70 pieces. Around 500 separate materials.
- **What changed.** Each built thing standing in the world is measured once. While it would be smaller on screen than `Small far things` points from middle to edge (1.5 as shipped; the slider is in the tuner under Trees and rocks; 0 is off), it is skipped. At the gate that is 1214 draws down to 1053; in the meadow 749 to 689. Screenshots with it on and off match.
- **What it leaves alone.** Anything that moves, the sky, water, ground, grass, forests, glows, and anything drawn in a special order.
- **To watch for.** A small lit thing far off at night (a window, a lamp) could now be missing. If you see one go, lower the slider and tell Claude which.
- **Still to do.** The nearby cost is untouched: a kiosk is still 10 draws and the wheel 70. Joining each building's pieces into one or two draws is the larger saving and comes next.

**0.155.0: buildings joined, and the tuner back to one column (5 Dec).**
- **Joined buildings.** A drone on its plinth was 16 draws and a kiosk 11, because every box in them was its own mesh with its own copy of the prop shader, differing only in colour and gloss. For each built thing that has stood still a few seconds, the plain pieces that share a parent are now welded into one draw per shader variant, colour and gloss carried on the corners. 202 pieces become 32 across the map; about 100 to 130 fewer draws in the views tested (gate 1214 to 1098, hall 982 to 881).
- **It undoes itself.** The original pieces stay where they were, switched out of the picture, and are checked a few times a second. If the game hides, moves, recolours, lights or re-parents one, that building is un-joined at once and left alone for good.
- **Not joined:** anything with a picture on it (signs, posters: each has its own picture, so each is still its own draw), anything that glows, sways or is see-through, MUSE-8, the ship. `Join buildings` in the tuner turns it off to compare. Not used in the map editor.
- **Tuner panel:** one column always, with the frame strip on top; pulling it wider (to 720 at most) only makes the type bigger and the sliders longer. The strip is drawn at the size it is shown, so its label no longer stretches. The spike count no longer stops at 60.
- **Where the draws still are**, for next time: about 130 signs and decals each with their own picture (one shared sheet of pictures would make them a handful of draws), MUSE-8 himself at 23, terrain tiles 95 to 160, forest cells 140 to 180.

**0.156.0: you come back where you left.** The save keeps where MUSE-8 is and which way he faces (`SAVE.here.at`), written every four seconds of play and again as the page is hidden or closed (`posKeep`). On load he is set down there, not at the gate. Not kept during a scene, the ending, the fly camera or the editor, nor while he is over water or falling, so the spot is always somewhere he can stand. New game, a first run and Replay opening still start at the gate; the `?x=&z=` and `?at=` addresses still win. The height is not kept: inside a club he comes back on the ground floor.

**0.157.0: a fence round the reserve.** MUSE-8 can no longer leave the playable part of the map.
- **The line** is `CONFIG.fence` in tuning.js: a rectangle with rounded corners, x -1820 to 1680, z -1760 to 1600, corners of 500 m, about 12.9 km round. Everything on the map (masts, houses, roads, landmarks, nests) is at least 160 m inside it; it crosses no water. `on: false` removes it.
- **The fence** is a farm fence: a post every 4 m, three boards. Boards are 55 cm wide with 95 cm between them and under the lowest, and he is 1 m across. Posts stand 4.8 m and the top board ends at 4.5 m; his highest hop (hover 1.55 + hop 2.2 + his half metre) puts the top of him at about 4.25 m. Raise `height` and `boards` if `hop` goes up.
- **The rule** is separate from the boards (`fenceKeep`): he cannot be outside the line at any height, so a flying leap off a hill does not clear it either. He slides along it and keeps his speed in that direction. A saved position outside the line is ignored on load.
- **Drawing:** 134 runs of 24 spans, 154,000 triangles in all; a run is drawn only when it is in view and within `see` (900 m).
- **Not done:** the north side climbs straight over the snow mountain, where the boards tilt steeply; the line is not editable in the map editor; the fence casts no shadow and grass grows through it; the fly camera and the editor ignore it, on purpose.
**0.158.0: Joe's laptop settings are the computer defaults, and MUSE-8 gets a pass of his own (5 Dec).**
- **New defaults on a computer:** no more than 3 million pixels, no edge smoothing, sharpen .5, lowest sharpness .75, twice the near grass, half the motes. Trees go simple at 200 m and to cards at 380 m (these two on phones as well; they live in `tuning.js`). On Joe's laptop (4K screen at 150%) this set gave 60 fps, 8.7 ms a frame, no spikes.
- **A phone keeps what it had** (canvas smoothing, no sharpen, no pixel ceiling, the usual near grass). Nobody has tuned one yet.
- **Not taken from his line:** Target fps 65. With Auto quality on, the game steps down under 92% of the target, which is 59.8: a 60-a-second screen would sit just under that and lose sharpness for nothing. It stays 60.
- **Most pixels now shrinks the screen itself**, not only the world's buffer. That is what Pixel cap 1 was doing for him by hand; the last step that stretches the picture then has 3 million pixels to fill and not 8.
- **`MUSE-8 sharpness`** (tuner, under Pixels; 1 is off, which is how it ships). Above 1 the screen is made that many times sharper than the world, the world is stretched onto it as before, and MUSE-8 alone is drawn straight onto the screen with smooth edges. It cannot pass the screen's real pixels. Measured here with the world held at 1 million pixels: about 0.9 ms more on the graphics card at 1.3, about 1.8 ms at 1.65 (the whole screen). Grass in front of him still covers him.
- **Known trades of his pass:** the world gets no edge smoothing while it is on; motes, rain and anything see-through passing in front of him are covered by him; where grass crosses him the edge is as coarse as the world's pixels.
- **To watch for:** a computer with a plain 1080p screen now draws with no edge smoothing at full size, which can look jagged where his sharp screen does not. `Edge smoothing` 2 or 4 puts it back. Picking this per machine belongs to the smarter auto scaler.

0.159.0 (Joe, 5 Dec): power lines, second pass, and the video houses hidden properly.
- **Substation 1 moved and grown.** It now stands by the blacktop nearest Joe's spot in the west (`subAt` in tuning.js, -1479, 691), slid along that road to the flattest spot with nothing else built within 75 m. The first try sat against the Lakeside pods. The yard is 1.9 times its first size (`subScale`).
- **Supply lines.** Plain lines with no bands run from the cooling towers and from the wind turbines into the substation, so you can see where the power comes from.
- **Poles.** They are 25% taller and thicker, and painted white like the rest of the reserve. Each is set off the road or path where it can be: it tries 9.5 m to the side of a road (4.5 m on a footpath), then further out, then the other side.
- **Bands.** They sit about a metre lower and fit the thicker pole. The colours are muted.
- **Hidden houses.** Each video house stands in a thick wood 70 m across (`houseWood`), with an extra tree every 4.5 m (`houseWoodGap`), added at load on top of the saved forest. Inside the wood the old straight footpath is rubbed out and an S-shaped one is worn from the edge of the trees to the door, so the house can't be seen from outside. None of this happens in the editor, so it never gets saved into the map.

**0.160.0: six fixes from the feedback sheet (Joe, 5 Dec).**
- **The top bar is lighter and 20% shorter.** 44 px down to 35 px, and its wash is thinner (55% dark to 30%), so the world shows through. The compass, the place name and the buttons on the right all shrank with it.
- **The radio readout sits flush.** It hangs straight off the bar against the left edge of the screen, no gap above or to the left; so do the video window and the pinned map under it.
- **Every Media screen fits a phone, upright or on its side.** The Media card was centred, so on a phone on its side the notes list (37 long) pushed the tabs off the top of the screen, where you could not reach them. Now the card is never taller than the screen, the notes list scrolls in its own column beside the note, and it keeps its place when you pick a note (it used to jump back to the top). On a short screen the sticker turntable sits beside its buttons and stickers instead of above them, and the posters scroll in the space left. Checked at 844 x 390 and 390 x 844: Stations, Posters, Videos, Stickers and Junk.
- **A note always opens at its top**, in the note card and in Media. The card was told to go to the top while it was still hidden, which did not stick; it is told again once it shows.
- **On a phone the feedback box sits at the top of the screen**, so the keyboard cannot cover it.
- **The thumbsticks are not drawn.** Both still work as before; there is just no stick under your thumb and no "move" / "look" ghost.

0.161.0 (Joe, 5 Dec): power lines, third pass, and a clear view for the fly camera.
- **Start kept clear.** No poles within 420 m of the start (`poleStartClear`). The house lines are routed round it: roads near the start cost 30 times as much. You first meet the poles on the main road by the Hall.
- **Supply line, to Joe's layout.** One plain line runs from the substation out to the corner of the main tree line (`supplyCorner`), then east behind the trees, through the cooling towers to the wind turbines. It runs cross-country, not along the roads.
- **Pole dressing:**
  - a green crossbar;
  - a small concrete footing with four green bolts;
  - green rings above and below the colour bands, and two more under the crossbar;
  - the reserve's mark (the half sun and the shoot) with SECOND SPRING round the pole, about 8 ft up.
- **Bands.** Colour only now, no numbers, and a quarter smaller. They are stacked top-down in line order between the green rings.
- **Clear view (V).** In the fly camera or the editor, V turns off the fog, mist, haze and poster band and the shadows, and evens out the light, so the map reads from the air. Press V again to go back. The fly camera's hint shows it.

0.161.1 (Joe, 5 Dec): every prompt and message the player has to read now sits on the HUD's dark panel with the gold edge. That covers the hold-E take prompt with its ring (it couldn't be seen over a poster wall), the toasts, the upgrade line, the song line, the PC key help and the skip button. The debug readout at the foot of the screen gets a lighter panel. The ping bar, the bottom key plate, subtitles, the unlock card and the mini-game panel already had one.

0.161.2 (Joe, 5 Dec): V (clear view) now works everywhere: rolling about as MUSE-8, in the fly camera and in the editor. Before this it only worked in the fly camera, because the editor handles its keys first. It's ignored while a mini-game is up or you're typing in a text box.

0.161.3 (Joe, 5 Dec): no draw distance in the editor or the fly camera. Every forest and rock is drawn however far away it is, and small far built things aren't skipped either. Normal play keeps its draw distances (`drawDist`, `rockDist` and the Small far things setting).
**0.162.0: five more from the feedback sheet (Joe, 5 Dec).**
- **A video playing no longer stops you taking the next one.** Walking up to a video house's tablet while a video was on screen offered nothing at all: the tablet was switched off whenever a video was up. Now it offers as usual; taking it closes the video playing and opens the new one. The one already on screen is not offered again while it plays. Notes, posters and stickers were never blocked by a video (checked by keyboard and by holding the touch button).
- **The video list shows the power lines.** Each video wears the colour and number of the line that leads to its house (1 red to 5 violet, the same muted colours as the pole bands), and lines not done yet are listed as "line 3 · not found yet", so you can see which lines are left.
- **"Dad? Is that you?"** At an exercise yard MUSE-8 sees the big ball and asks, then "Just kidding." Once per yard each time you play, never twice in five minutes, and only when he is not already talking (`yardJoke`).
- **Nests step back from the roads.** As the map loads, any nest closer than 34 m to blacktop, 22 m to another road or 13 m to a walking trail steps away from it (never into a lake, onto anything built or onto another nest) and turns to face the way it came. Three nests moved: 14 (the one beside the blacktop in Joe's shot), 18 and 23. The distances are `nestClear` in tuning.js. The saved map is unchanged; saving from the map editor would keep the new spots.
- **Pin the residents' map.** The residents' map has a "pin to screen" button (top left when it is open). Pinned, its map square sits in the top left like a poster's club crawl, with MUSE-8's blue arrow on it; tap it to look closer, and "unpin" in the open map takes it off. Pinning it replaces a pinned poster, and pinning a poster replaces it.


0.162.1 (Joe, 5 Dec): everything on the poles is now wrapped flat round the square pole like a sticker, with no round rings: the green tape, the colour bands and the reserve's mark. The mark is now a sticker in the style of MUSE-8's (white edge, cream, green frame, the half sun and shoot, SECOND / SPRING), one on each face.

0.162.2 (Joe, 5 Dec): + and - change MUSE-8's speed by a quarter of his normal speed each press (from ×0.25 up to ×5), and = puts it back to normal. A toast shows the current setting. This sits on top of the speed-ups from stickers and signals, works with the number-pad keys too, and is ignored in mini-games and text boxes. It resets on reload.

0.162.3 (Joe, 5 Dec): no line runs across the front of the Hall now. The road junction in front of it was inside the 420 m no-poles zone round the start, so the poles there were skipped and one long wire jumped straight across the forecourt. The zone is now 300 m (`poleStartClear`), so the line runs pole by pole along the inside edge of the road's curve round the Hall. There's also a 60 m clearance round the Hall itself (`poleHallClear`).
**0.163.0: the last of the feedback sheet (Joe, 5 Dec).**
- **The video plays in MUSE-8's own window.** A title strip ("MUSE-8 ▸ playback") holds the enlarge and close buttons, the frame is his blue with square corner brackets, and the picture sits in from the edge. His blue is allowed here because it is his screen.
- **The ping button is a picture.** On a phone the round button shows a dot with two rings going out from it instead of the word; on a computer the bar at the bottom reads `[Q]` and the same rings. When the button means something else (read, look, call) it still says so in words. Other words that could become pictures, not changed yet: the action button's take / tune / watch / peel / unlock (the mini-games read those words, so they need a little rework first), the feedback bug and the pause bars are already pictures.
- **MUSE-8's beams perform.** Every two bars they change move, in time with the beat: fan (lean out and turn, as before), sweep (all swing down to the ground and back up over a bar), scissor (every other beam crosses its neighbour), lighthouse (laid low and swept fast round the land), fountain (straight up together, then falling open over a bar) and wave (a ripple runs round the ring). Ballad and dream songs keep to the gentle four. Sometimes the turn reverses. Each beam eases into its new angle (`S.mv` in `lightShow`).
- **The ship comes back the moment everything is found.** Before the last find's song or video plays, the screen fades to black and cuts to a wide shot of the drop point by the gate: the ship comes down out of the sky and hangs over it ("COLLECTION COMPLETE. RETURN TO THE DROP POINT."). Fade again, back with MUSE-8: "Looks like my ride's here." Then the song or video plays, and the ship waits over the drop point until he gets back to it, so the ending no longer drops it in a second time. Once per game (`SAVE.arrived`); Enter or skip ends it. A save that already had everything plays it on load.
- **The ending's camera.** The wide shot used to circle at 20 m and went through trees and the big wheel. It now picks the clearest stretch of its circle before the party (away from every landmark and house, fewest trees, nothing big between it and him; `outroArc`) and sits at 30 m. As the ship leaves the camera stays on it all the way out, then fades to black, and the credits run over black instead of the camera drifting round the empty hill.
- **The credits are a trophy case.** In sections: the stations back on the air (frequency in the station's colour, and its tag line), every poster found as a picture, every video with its power-line number and colour, the bands with their logos, then every song found (each unlocked station's whole playlist, 44 with all ten), then the credits proper. The roll runs as long as the content needs. The panel after it lists the stations, not one song per station.

**0.164.0: H hides the HUD (Joe, 5 Dec).** For screenshots and trailer shots. H (or Debug › Camera › hide HUD on a phone) takes away everything drawn over the picture: the top bar and compass, the radio readout, the prompts and the ping bar, subtitles, toasts, the note card, the pinned map, the video window, the touch buttons and sticks, the position readout. H again brings it back. It works in the fly camera too, and goes well with V (clear view). Menus are not part of the HUD, so the pause menu, Media, the feedback box and the map close-up all still open and work while it is hidden; a video played from Media still shows.

**0.165.0: the game starts behind black, and MUSE-8's sharp pass is rebuilt (6 Dec).**
- **The first seconds.** On Joe's laptop a new or refreshed game ran at 9 frames a second, then 20, and only came good once he moved. The game now starts behind black, waits for 24 smooth frames in a row (7 seconds at most), gives MUSE-8 a short push forward under the black, then fades in over a second. The push is W held for him for .7 s through the ordinary movement code, so fences and water still stop him; it is skipped during the arrival scene, and his own W takes over at once. Auto sharpness does not count those seconds.
- **What the slow start is, as far as it was traced:** the game's own code is idle while the frames stall, so it is the graphics card catching up. It could not be reproduced reliably in testing here, so the black start hides it; it does not remove it.
- **MUSE-8's pass, second version.** The first drew him straight onto a screen that was smoothed all over: eight million pixels smoothed to tidy the edge of one ball (7 ms on the laptop at full). Now the screen is not smoothed at all on a computer (`Canvas smoothing` ships 0 there). His solid pieces are drawn into a small buffer of their own, only as big as the patch of screen he covers, at the screen's sharpness with 4x smoothing, and laid over the world.
- **What stays with the world:** anything see-through or glowing round him (lamp halo, ping rings, beam, tags), because it reaches outside his patch.
- **`MUSE-8 sharpness` ships at 3 on a computer** (all the pixels the screen has; a phone stays at 1). With Auto sharpness on it is the first thing given up when frames drop, before the world is blurred. On a plain 1x screen he still gets his smoothed patch.
- **Cost measured headless on this laptop at 4K size, on a busy machine, so loose:** about 4.5 ms for the full screen against 7 before; the cost is stretching the world onto the bigger screen, he himself is under half a millisecond.

**0.166.0: the frame survey rebuilt (6 Dec).** One pass, no quick and full.
- **Each view is held for a second.** It used to get five frames and keep the better of two, which measured a view before the game had settled into it and threw away every hitch. Now: .4 s to settle, .6 s watched, every frame timed. The view's cost is the middle frame; its worst frame and its hitches (a frame at least twice the usual and 6 ms over) are kept beside it.
- **MUSE-8 stands in front of the camera** for the whole survey, 5 m ahead where a player has him. Only his model is moved; the game still thinks he is where he was, so nothing is collected or set off. Before this he was left at the start and was almost never in a measured view, so his own pass had never been measured.
- **Two new rows in the cost table:** `MUSE-8 himself` (his body and his smoothed patch) and `MUSE-8's sharper screen` (stretching the world up to the screen's own pixels).
- **Where a typical frame goes:** a new line splits it into the game working things out, handing the draws to the graphics card, and waiting for the card to paint them. Works on a phone too.
- **A busy machine no longer spoils the run.** The same reference view is measured again every 16 views. If its cost has moved, the survey waits for the machine to settle (20 s at most) and measures those 16 views again; the report says how many. Only if it never settles does it carry the old warning.
- **Weighing uses the quickest frame of each watch.** Anything else the machine is doing can only make a frame slower, so the quickest is the one that is purely the game. `weigh this spot` watches its one view three times.
- **Size and time:** 64 places and 256 views on every machine (a computer used to do 121 places), 10 to 15 minutes in all (Joe's first runs: 8 on the work PC, 10 on the laptop, 11 on the phone). The progress line gives the minutes left, weighing included (corrected in 0.169.1; it first said 7).
- **Old reports do not compare with new ones:** the old numbers were best-of-two and without MUSE-8.
**0.169.0: cream buildings, a banded sky, a calmer field and cast shadows that sit where they should (5 Dec).** Four notes from Joe on 0.168.0. Built things were burning out to flat white: their sunlit side is now a warm cream (`builtLight`, `builtWarm`), the faces most square to the sun are a step brighter (`builtHi`), and the bottom metre and a half is darker and more olive (`builtFoot`). The sky can be cut into flat steps like the key art (`skyBands`, 4; 0 is the old smooth blend). The two-tone on grass blades reached 70 m and made the whole field busy; it now stops at `bladeTwoReach` (16 m), so the big blades at your feet stay and the field beyond is one wash. Cast shadows: the shadow colour was a plain multiply with blue above 1, which turned shadows on the dark road bright blue, so a shadow now takes most of the ground's own colour out before it tints; rocks threw a smudge at least 1.7 m wide however small they were and now throw one their own size (small ones none); tree trunks were thinner than the shadow map's dots, so the crown's shadow floated loose, and are now one dot wide; `castLen` is back from 1.3 to .9 and `builtShade` from .3 to .38, which lightens the heavy backs of buildings. Six new Look sliders: Built light, Built warmth, Built highlight, Built foot, Sky bands, Two-tone reach.

**0.168.0: the golden-hour look retuned to the key art, and nine new Look sliders (5 Dec).** Patches of `docs/key-art.png` were measured against the game at the gate at 16:30 and the recipe in `tuning.js` moved to match: the field was the right hue but a third too dark, the sky's top was magenta where the key art is a dusty mauve, and haze was hiding the mountains. `docs/look-before-after.png` shows before and now from three spots.
- **Recipe:** World light 1.26, Saturation 1.2, Sun warmth -0.1, Lift darks .03, fog and poster band thinner, Haze over peaks .35, clouds bigger and lower, cast shadows full and longer and properly violet (`castCol`).
- **New sliders (Look tuning):** Sky top and Distance tint (Sky & air); Built violet, Gate shadow and Sun bearing (Light & shadow); Foreground blades and Blade two-tone (Grass & ground); Shadow grade and Highlight grade (Finish). Their colours (`skyTopCol`, `distTintCol`, `gradeSCol`, `gradeHCol`, `castCol`) are in `tuning.js`.
- **The gate throws an exact shadow** of its pillars and sign, worked out in the ground shader; the shadow texture's two-metre dots could only smudge it.
- **MUSE-8's own patch now gets the Finish pass** (lift, cap, grade); before, he skipped it.
- **Sun bearing ships at 0.** At the gate the sun is behind and to the left, so shadows fall away from the camera; the key art has them falling toward it. About 130 lights the gate's face and shows its violet side, but it moves the sun for the whole map, so that is Joe's call.
- **Known:** at 16:30 the sun sits between the palette's `.22` and `.50` rows, not on the row labelled golden hour. Lift darks adds the full-screen step on phones, which did not have it. Clouds were left alone.
- **Next for the day cycle:** every one of these is read from `LOOK` each frame, so a recipe per key time, blended by the sun's height, can replace the single `look:` block without touching the shaders.

**0.167.0: a HUD setting for players (Joe, 5 Dec).** Settings › HUD on/off (saved with the other settings). Off, the standing HUD goes: the bar along the top (place, compass, feedback and pause buttons), the radio readout, the pinned map, the counters, the ping bar and the key hints. What turns up only when needed stays: the action prompt, the phone's action and ping buttons, subtitles, the note card, the video window, messages. On a phone, a tap in the top right brings the HUD back for four seconds so the pause button and the rest can be reached; it stays while a menu, Media, the map close-up or the feedback box is open, and hides again a moment and a half after you are back in the game. On a computer Esc still opens the menu. This is separate from the debug H, which hides everything for screenshots.

**0.171.0: a Ground shadows section in the Look panel (6 Dec).** Joe wanted the shadows on the ground darker and less violet and found no slider for it: Shadow tint only colours the shaded side of things. The panel has a new fold, GROUND SHADOWS, with Cast shadows, Shadow length and Gate shadow moved into it and two new sliders: Shadow darkness (`castDark`, how much light the ground loses in a shadow) and Shadow violet (`castViolet`, 0 is plain grey, 1 the full `castCol` tint). The defaults draw the same picture as before.

**0.170.0: controller support (Joe, 6 Dec).** The whole game plays on a gamepad, buttons as in Controls above. Each button
is sent to the game as the key it stands for, so a pad press does exactly what that key does wherever it is pressed. The last
thing used, pad or keyboard and mouse (or touch), decides which buttons the prompts name: "hold A to take the poster",
"[X] ping", "Press X to ping", "[B] close", "Menu to skip". Menus (title, pause, Settings, Debug, Media, feedback, the end)
get a gold focus box (`.padfocus`) moved by spatial nearest-neighbour; anything wired with `tap()` or `hold()` is a stop.
The mini-games: **tune**, the left stick steers the dot; **unlock**, left / right moves a gold box over the note, A enters,
X takes one back; **peel**, push the stick the way a strip points to take hold of it, and how far you push is how fast you
pull: past about two thirds (`padPeel` x `peelSpeed`), or off to the side, it tears; let go to drop it. A tear, a wrong
password and a win give a short rumble where the pad supports it. Pulling the pad out mid-play pauses. Not covered: placing
stickers on MUSE-8 in Media > Stickers (it needs a pointer), the map editor, the Look and Movement tuners. Browsers will not
start sound from a pad button alone, so a pad-only player sees "No sound yet" once and needs one key press or click.
Tested headless with a simulated pad: title, launch, pause, Settings, back out, Media tabs, all three mini-games (won, and a
full-push tear). Not yet tried with a real controller in hand.

**0.174.0: MUSE-8's own shadow sits down in the grass (6 Dec).** A blade whose root was inside his shadow went dark from root to tip, so with the big foreground blades it was a clump of painted spikes. On blades his shadow is now full at the root and gone by the tip; it has its own strength (`museCast`, .8 of a tree's) and its own edge, wide and soft and fainter the higher he hovers (`museCastSoft`, .45). Two new sliders in Ground shadows: MUSE-8 shadow, MUSE-8 shadow soft. Tree, gate and building shadows are unchanged. Joe's panel values are the new defaults: `cast` .92, `castDark` .39, `castViolet` .6.

**0.173.0: MUSE-8 takes the shadow he is standing in (6 Dec).** Joe saw him fully sunlit in the middle of a tree's shadow. Cast shadows were only ever applied to the ground and the grass. His shader now reads the same shadow map once, at his middle, and takes the sun off him by that much, with the violet shade colour coming up and the gloss going; the gate's exact shadow counts too. One texture read on the pixels he covers, so it costs nothing to speak of. New Look slider: MUSE-8 in shade (`museShade`). Other things (people, props, buildings) still do not take cast shadows.

**0.172.0: the survey culls by distance like play does, and a phone's first settings of its own (6 Dec).**
- **A fault in every survey so far.** The survey flies the free camera, and the free camera is allowed to see to any distance. So every survey drew rocks past `Rock distance` and forests past `Draw distance` and the haze, which a player never pays for. That is why surveys showed 1,300 to 1,900 draws where play showed about 930, and it overstated the rocks and trees rows. The survey now culls exactly as play does. Reports from before this do not compare with reports after.
- **Rocks were already batched** (484 batches of boulders, not 484 loose rocks); the high rock count in the 6 Dec reports was this same fault.
- **Phone defaults, first guesses:** simple trees from 120 m (was 200), cards from 260 m (was 380), near grass .7 (was 1), rocks to 450 m (was 700). The 6 Dec phone surveys said the phone waits on its graphics card for two thirds of a frame and pixels are nearly free, so it is short of shapes, not pixels. A computer is unchanged.
- **Casting to a TV costs nothing measurable:** the phone alone and the phone casting gave the same survey (32 and 31 a second typical).
- **Not yet done:** the laptop's cost table still swings too much to read (rows from -9 to +9 ms); the weighing needs to alternate on and off several times there. Fewer, larger ground tiles far away, for the phone.

**0.174.1: the start is a short fade, not a wait (6 Dec).** 0.165 held the game behind black until frames were smooth, up to 7 seconds. In practice that was about four seconds of black, which read as broken and did not help. Now it is 0.3 s of black and a 0.9 s fade, whatever the frame rate, with the same short push forward for MUSE-8.

**0.183.0: MUSE-8's ripples are waves, not drawn lines (6 Dec).** Joe: a great start, but it looks like a prototype of ripples, vector rings. The rings and the V were flat-colour shapes laid on the water. They are now a height of disturbed water: each wave shows as a lit crest with a darker trough behind it, the surface's own drift bends every wave and breaks it into uneven lengths, they get lower as they travel, and the sun path glints on their crests. The wake is a wedge of waves lying along its two edges, strongest at the edge, with a churned streak straight behind him.

**0.182.0: MUSE-8 leaves ripples on water; the sun path no longer breaks when he flies over it (6 Dec).** Over the water the sun path was cut off along a straight line through the camera: the cone was worked out by dividing by the distance on toward the sun, which blows up beside you. It is now plain distances in metres (a middle line and a half-width), with no seam, and a third, finer size of ripple breaks it into glints at your feet. New: hovering still over water, thin rings spread out from under him; moving, they give way to a dashed V of wake behind him, nothing ahead (MUSE-8 ripples, `museWake`; fades as he rises above 2 m). Joe's water values are the defaults: `waterPaint` .78, `waterTint` .1, `waterHue` .19, `waterCon` .82, `waterBeam` 1.02, `waterBeamW` 1.8.

**0.181.0: water, third go: Joe keeps the rippled water, with a ripple-shaped sun path and colour controls (6 Dec).** Joe's pick was the old rippled, reflecting water (Water painted 0), where none of the other water sliders did anything, and the sun path looked like Minecraft and chased every step. Now every water slider works on either water. The sun path is no longer drawn strokes: it is a cone toward the sun or moon inside which the light shows wherever the surface's own ripples turn to it, solid down the middle and breaking into glints at the sides (Sun path now goes to 2 for a more solid one). Sun path follow (`waterFollow`, .35) runs from 0, a band fixed across the lake, to 1, starting at the camera. Colour: Water tint and Water hue lean the water to a chosen colour with its lights and darks kept, plus Water brightness and Water contrast. Defaults: `waterPaint` 0, `waterTint` .2 toward violet, ripple marks and sky patches off.

**0.178.0: painted water, second go (6 Dec).** Joe on the first: it does not look like water, too many layers, a lava lamp. He sent two lake postcards of the period: flat colour, small ripples, one strong light across the water. So: the water is one flat colour (the sky top's, darker and bluer); Ripples are small flat ovals a shade darker or lighter, which the low camera squashes into dashes, fading out at your feet and far off; Sun path is a broken column of flat strokes worked out from where the camera stands, so it always runs from you to the sun or moon and moves as you move. The dark blobs and the white glint are gone. Every layer is fully off at 0: Ripples, Sun path, Horizon sheen, Sky patches (the first go's patches, now off by default), with Ripple size, Sun path width and Patch size beside them.

**0.177.0: video controls on the pad, a pause button for everyone, and a free cam chord (Joe, 6 Dec).** The video window
has a pause / play button now (bars while it plays, an arrow while stopped), left of the bigger and close buttons: before
this there was no way to pause a video with a mouse or a finger either. On a pad, while a video is on screen: d-pad down
pauses and plays it (instead of stopping the song, which a video already holds), d-pad up makes it bigger and back (instead
of Media, still on the pause menu), B closes it (a note open closes first). Each of the three buttons carries its pad button
in gold at its top left while the pad is in use. Over the Media window the gold box walks up onto the three buttons instead.
Both bumpers and both triggers held together toggle the fly camera, in play or from the pause menu; half-pressing the chord
neither hops, dips nor zooms, A no longer drifts the fly camera up, and RT held flies 3.5 times as fast. Narrow phones show
"MUSE-8" alone on the video's title bar, so the three buttons fit. Tested headless: pause, play, bigger, smaller, close, watch
again, the box reaching the buttons from Media, and the chord on, fly, off.

**0.179.0: free cam on the pad, Joe's layout (6 Dec).** In the fly camera: left stick moves and right stick looks as in play;
RB straight up and LB straight down, at full speed; RT faster and LT slower, by how far each is squeezed (RT to 3.5 times,
LT to a fifth); A sets MUSE-8 down where the camera is; B leaves the fly camera with him where he was; Menu still pauses.
Every other pad button does nothing while flying (X and Y used to nudge it down and spawn). The hint under the ping bar
names these buttons while the pad is in use. Tested headless: up, down, the three speeds, turning, B and A.

**0.180.0: the tuners remember their sections (Joe, 5 Dec).** In the Looks, Movement and Performance tuners, a section you close stays closed and one you open stays open, across reloads, on that device (`beacon.tunerShut` in the browser's storage, one entry per tuner and section).

**0.184.0: a search box in the tuners (6 Dec).** Top right of the Look, Movement and Performance tuning panels. Type part of a slider's name and every match lights up in gold; a folded section holding one opens, and folds again when the box is cleared. If no name matches, the sliders' help text is searched instead (so `jagged` finds Edge smoothing). Enter jumps to the first match, Escape clears. Typing in it does not move MUSE-8.

**0.186.0: Soften split into near and far; the wake gets a middle line and a gradual handover (6 Dec).** Joe: Soften blurs everything equally, which is not what the key art does; it is crisp at your feet and soft far off. Finish now has Soften (near things), Soften far (far things, the sky included) and Soften distance (metres where one gives way to the other, gradually from half to one and a half times it). Soften far reads the world's distances as a picture, so above 0 the world's buffer loses its built-in edge smoothing; the blur is nine samples in two rings. Wake, three notes from Joe: a third line straight behind him, the strongest, a crest with a trough either side; the wedge starts ahead of his middle (seen from behind it looked to start late); and still-to-moving is no longer a switch: the wake's length follows his speed, growing out from him as he sets off and drawing back in as he stops, while the rings come up over about a second.

**0.185.0: ambience from the sound sheet (6 Dec).** The game now plays the soundscape Joe designs in the "Beacon - Sounds & Soundscapes" Google Sheet. How it is made, picked and played is all in `AUDIO.md`; the short version:
- `tools/make_sounds.py` (run from the beacon folder; opens `tools/sounds.html`) pulls the sheet, makes takes with ElevenLabs or finds matching recordings in a sound library folder, and finishes the kept ones into `audio/*.ogg` plus `audio/sounds.json` (17 sounds so far: the pine ridge, open ground, water, rain, mast wires).
- `ambience.js` plays `audio/sounds.json`. Every layer in the sheet's Layers tab whose Where, When and Weather fit the spot plays at once: beds loop and fade with how well they fit, scatter layers drop a random bird or creak somewhere round him, point layers sit on every mast (or whatever kind they name) and pan as he passes. Where comes from the country type under him, the forest-floor shade round him (tree cover), the distance to water, blacktop and dirt, the places by kind, and the ground height; When from the clock (dawn and dusk are the twilight), Weather from the weather mix.
- The mix: under a playing song the ambience drops (`ambDuck`) with a dip where voices sit (`ambDuckMid`); fog muffles it; inside a club it drops; the pause menu silences it. The procedural wind and his hum are unchanged.
- **Debug > Tuning > sound**: a third tuner with those settings, help text on every row, and a read-out of what is sounding where he is now (layer and strength), updated twice a second. `?soundui` opens it straight away.
- Tested headless at four spots: deep pine at 23:00 (owl, pine night bed and creaks, a little open night), Long Water's shore in rain (rain on open ground and on water), the same shore on a clear afternoon (water bed), and by the gate's mast (mast wires 82%).

**0.189.0: the grass experiment, first go (6 Dec).** Joe's idea: the field is flat ground with the blades hidden in it, and they only stand up in front of the screen, where MUSE-8 stirs the air, and as tufts along edges. It is behind one slider, Hidden grass (`grassHide`, 0 = the normal field, the default), in a new GRASS EXPERIMENT section of the Look tab, with Screen grass reach (`grassScreen`, 7 m), MUSE-8 stir reach (`grassStir`, 6 m: rings of wind going out from under him lift and lean the blades, and a strip behind him stays up for a moment as he moves; fades as he climbs) and Edge tufts (`grassEdge`, .6). Hidden blades are thrown out before they are drawn, so it is cheaper than the full field. Flowers are left standing. Not yet seen in motion.

**0.188.0: trees change detail over half a second; the wake hands over quickly and keeps rings at its point (6 Dec).** A patch of forest used to blink between its full trees, its simple trees and its cards as you crossed a distance. Now both are drawn for half a second, each through a fine speckle of holes the other fills (a suggestion passed on to Joe). One number per mesh, no extra passes; the only cost is the two versions of a changing patch drawn together for that half second. Performance tuner: Tree change time (`lodFade`, 0 = the old switch). Wake: still-to-moving and back now takes about a third of a second, not one to two, and the rings no longer go away while he moves: a small set stays at the point of the wedge at just over half strength. Soften is left in as Joe asked; with Soften and Soften far both at 0 it adds no pass and reads no depth.

**0.187.0: one tuning window with four tabs (6 Dec).**
- **Look, move, sound, perf** are tabs of a single Tuning window. Those are all the tuners there are. The four Debug buttons still exist and open the window on their own tab.
- **It costs nothing in frames.** All four sets of sliders were always built once at load and hidden by mode; a tab only changes which set shows.
- **The performance read-out** (frame strip, timings, spike log) measures only while the perf tab is showing. On the other tabs it does nothing.
- **Search looks through all four tabs.** Matches on the tab you are on light up as before. If another tab holds a match, its name turns gold and stays put: you pick the tab yourself. The search text is kept as you move between tabs.
- Copy settings and reset all still act on the tab that is showing only.

**0.191.0: trails follow where MUSE-8 has been; blade height, width and camouflage; hidden grass is the default (6 Dec).** Joe: standing still and tapping back raised a long strip of grass over ground he had never crossed. The strip was a fixed length drawn straight back along his heading. The game now keeps his last eight spots (one every fifth of a second, forgotten after 1.6 s) and the grass stands up along that line, by how lately he passed. The water wake is still a straight wedge behind his heading, but no longer than the way he has come in that time. New in GRASS EXPERIMENT: Blade height (`bladeTall`) and Blade width (`bladeWide`), which work with hidden grass on or off, and Blade camouflage (`grassCamo`): Grass match only swapped a blade's starting colour, and its own touches (light through it, two-tone, dark root) then moved it away from the ground again; camouflage paints the blade by the ground's recipe step for step, so at 1 it shows by outline only. Joe's settings are the defaults: `grassHide` 1, `grassScreen` 0, `grassStir` 3, `grassEdge` .22, `grassMatch` 1, `flowerAmt` .1.

**0.190.0: Music and Sound FX sliders, and the sound map (6 Dec).**
- **Settings: Music and Sound FX.** Two sliders above Mute sound. Music is the songs (and the radio bleed as he nears a mast) plus the music videos; Sound FX is everything else (the ambience, wind, his hum, chirps, static, mini-game sounds, the arrival music). All the way down is off. They are squared on the way to the speakers, so the middle of the slider sounds about half as loud. Kept with the other settings (`OPT.music`, `OPT.fx`). In the audio graph: every non-song source -> `A.out` (still the video duck) -> `A.fx` -> `A.master` (Mute sound); songs -> `A.music` -> `A.master`.
- **Debug > Sound > sound map.** A panel at top left shows where he is as the ambience sees it (country, tree cover, metres to water, blacktop and dirt, height, time, rain, fog, whether a song is ducking it), then every bed playing and how strongly (with the sheet's Where), every scatter layer (strength, seconds to its next sound, the last sound it played) and every point source in reach. In the world: a label on each point source, a label where each scatter sound just played (fading over six seconds), and where the nearest water, blacktop and dirt were found. Off-screen labels sit on the screen edge with an arrow. On or off is remembered on the device. Hidden while the pause menu is up.
- **Fixed: the arrival music was silent since 0.185.0.** The ambience took the name `A.amb`, which the arrival music already used to mean "arrival music is playing", so it never started. The ambience is `A.scape` now.
- The ambience now reads where he is five times a second instead of every frame.

**0.194.0: a colour pass against the key art, measured (6 Dec).** Joe: the grass is darker than the key art, the light lacks warmth, the sky does not pop. Measured pixel for pixel at 16:30 from the gate: the key art field is (167,138,64) and ours was (120,106,49), a third too dark and too green; its sky is rose (217,142,149) where ours was peach (223,159,142). After: field (168,137,64), sky (223,148,147). The existing sliders could reach the field colour only by turning the trees yellow with it, so two new ones in GRASS & GROUND touch the meadow alone, ground and blades: Grass light (`grassLight` 1.08) and Grass gold (`grassGold` .5). New defaults: `worldLight` 1.3, `gold` .65, `greenWarm` 1, `sat` 1.3, `skyPink` 1, `horShift` 0, `skySoft` 0, `skyTop` .6, `peach` .5, `fogMul` .45, `castViolet` .9. To go back: `gold` 0.55, `sat` 1.2, `skyPink` 0, `horShift` 0.15, `skySoft` 0.1, `skyTop` 1, `fogMul` 0.6, `peach` 0.55, `castViolet` .6, `worldLight` 1.04, `greenWarm` 0.8, and the two grass sliders to 1 and 0. Before and after: docs/look-before-after-2.jpg.

**0.193.0: Joe's grass and hover values are the defaults (6 Dec).** From his Look and Move panels: `bladeDensity` 5.5, `flowerAmt` 0, `grassScreen` 25, `grassEdge` .32, `bladeTall` .45, `bladeWide` .6, `grassCamo` .75, and `hover` 1.1 (was 1.55). The rest of both panels already matched. Blade density 5.5 is nearly seven times the blades of the old .82; hidden grass throws most of them out before they are drawn, but the 25 m of screen grass is drawn in full, so watch the frame rate on a phone.

**0.192.0: five buttons under the tuner (6 Dec).** `copy tab` and `reset tab` act on the tab that is open. `copy all` copies the lines of all four tabs (look, move, sound, perf), one per line. `reset all` now puts every slider on every tab back, not just the open tab's. The buttons are small and square like the tabs: tab on the left, all beside it, `close` down the right.

**0.195.0: the survey's weighing rebuilt, third version (6 Dec).** Joe's laptop run gave flowers as minus 7 ms and sky as plus 8: the table's error was bigger than every row in it.
- **Why:** each thing was timed over all the views with it on, then all of them again with it off, seconds and eight camera moves apart, so the laptop's own drift (it slows as it warms) landed in the answer.
- **Now the camera stays on one view** and the thing is switched off and on again, back and forth. Each 'off' is set against the 'on' either side of it, so a steady drift cancels. Six views, two switches each; `weigh this spot` does eight switches on its one view.
- **Every row carries its own 'give or take'**, from how far the switches disagreed. A row smaller than its give or take prints as too small to measure, with the number it came out at.
- **Checked** by weighing the arrival gate twice headless on a busy laptop: buildings 8.8 and 11.1, fine grass 5.1 and 4.9, far grass 4.4 and 4.5, ground 4.2 and 5.4, trees 2.1 and 2.8, nothing large and negative.
- **Time:** weighing is about 5 minutes (was about 3); the whole survey is still 10 to 15. The progress line counts the weighings.

**0.196.0: the map editor's Sound tool (6 Dec).** World > **sound** (N) in the editor: fix the soundscape where you hear it. It works when the editor is opened from the sound tool's own address: run `python tools\make_sounds.py` in the beacon folder, then open `http://localhost:8790/?edit`. On the live site the panel says so and does nothing. In `soundtool.js`; AUDIO.md has the detail.
- **Listen** starts the sound in the editor, heard where the camera is. **Hear as** dawn, day, dusk, night and clear, overcast, rain, fog changes only what the ambience is told, not the editor's noon view. The sound map is on while the tool is.
- **Layers, strongest here first**, each with its strength; **solo** hears one alone. Pick one to change its Where, volume, When, Weather, Every and sounds: heard at once, and written back to the sheet.
- **For each of its sounds:** hear the kept file alone, **try here** any take or any library match in the real mix (the game swaps that sound for it until you go back), **keep** it (finished and reloaded with no page reload), or **make a take** with ElevenLabs. A library search box is there too.
- **Placed by hand:** **+ place a sound**, then click the ground. Each has its sound, full-within and gone-by distances, volume, When, Weather; fly to it, move it, delete it. They live on the sheet's new **Placed** tab and play from their spot. Every placed sound shows on the sound map while the tool is open.
- **Where can name a district** drawn in the editor: `in pinewood`, `in the welcome & under trees`.
- **Writing to the sheet** goes through a small Apps Script attached to it (`tools/sheet_writeback.gs`). The Sound tab walks through setting it up once (copy the script, paste, deploy as a web app, paste its address back). Until then edits are kept on the computer (`audio/takes/sheet_pending.json`), laid over every pull, and sent when they can be.
- Tested headless against the real sheet's rows with stand-ins for ElevenLabs, the library and the sheet script: listen, change a layer's volume and Where (written back), make a take, try it in place, keep it, place a sound (written back).

**0.207.0: the editor warns when its draft is older than the saved file.** The editor has always preferred the draft kept
in this browser over the saved map files - that is what makes closing the tab safe. But when the saved file moves on
underneath (a bake pushed from another session or another machine), the editor kept showing the old draft without a word:
things added since - a mast, a place, moved ground - simply weren't there, and pressing Save would have written the old
map back over the new one. Now the editor compares who the draft began from against who the saved file is, and when they
differ the note under File turns amber: which version the draft is from, which the file is now, and the way out -
"discard changes" to load the fresh file, or save first only if the draft holds work you mean to keep. A draft begun on
the current file shows nothing new.

**0.208.0: pick a single tree, plant anywhere dry, and an unfinished path is never thrown away.** Three answers to the
same session of trailer dressing:
- **Click a tree (or a rock) in Select mode and it is yours.** The click ray now tests the instanced trees too, and the
  nearer of thing-or-tree wins. A picked tree gets the marker, a Details card (kind, size, ground, biome) and the usual
  handles: W moves it, E turns it, R resizes it, Del deletes it, Ctrl+D plants a twin beside it. Each change is one undo
  step, and a long drag re-homes the tree into the right draw bucket on release.
- **A named kind plants wherever the hand says.** The tree brush used to obey the same footing mask nature used, which
  refused the ground on and beside every path. Now only water and club floors refuse: paths, steep ground and dooryards
  all take a deliberately planted tree. The biome mix still follows nature's rules - it is the "grow it wild" option. The
  load cull was loosened to match (only drowned or built-over trees are dropped), so a tree placed on a trail survives the
  reload; the price is that drawing a new road through a wood now leaves the wood standing in the road - the eraser, or
  single Del, is the remedy, and it is a deliberate one.
- **An unfinished path survives every exit but Esc.** Clicking "+ trail" mid-drawing used to silently replace the line in
  progress; switching tools threw it away. Now both finish and keep it (a line under two points still quietly dissolves),
  and only Esc discards. The drawing hint says so. To remove any existing trail or road: click its line in Select or
  Paths mode and press Del (or its delete button in Details) - no save needed first; save is only what writes the map
  files to disk.

**0.209.0: undergrowth (7 Dec).** Two new kinds for the editor's tree brush, from Joe's drawings: `bush` (soft round puffs heaped into a mound) and `shrub` (the same heap, ragged, with pointed leaf tips). Three shapes of each. ASSETS.md #36.
- **Planting:** Trees > plant > pick bush or shrub. The brush picks one of the kind's three shapes at random and drifts its size, squash and tint, so a stroke never repeats. They may stand closer together than trees (1.4 m), so a stroke makes a wall, and they go on any dry ground off the paths, not only where a tree could grow.
- **The look:** lit exactly as a tree's crown is, one soft round shape in one blended colour. The first go lit every clump on its own, with dark undersides and bare branches, and Joe threw it out: "we blend a lot of the lines together". So the models are leaf greens only, and the outline is all that tells a bush from a shrub.
- **In the game:** each stops MUSE-8 with a row of circles along its length, throws a low shadow, and sways a little. They are saved with the trees (kinds 4 to 9 in the tree file).
- **Left alone by the rules:** the phone and outskirts thinning, the country repaint and the house woods never remove or copy undergrowth.
- **More shapes:** a line in `KINDS` in `tools/blender/shrub.py`, then the name and size in `SHRUB_DIM`, the name on the end of `TKIND` and in the loading list.
- **Colour and holes (third go, same day):** the second go matched the grass and had gaps you could see through. The greens are now a step darker than the meadow, the brush gives each one half the country's tint and its own hue (cool sage through deep green to warm olive), and `python tools/holes.py <name>` checks a model is closed: it looks from a few thousand directions and counts sight lines that meet the inside of a face first.

## 0.210.0: the editor panel (8 Dec)

- **Top row:** five icon buttons under the title, in this order: Save, Play, Quit, Rebuild, Choose folder. The icons are drawn inline in `#edfile`; the words are in each button's tooltip.
- **Saved or not:** `ED.dirty` (kept in the browser as `beacon.mapdirty`) is true from the first change until Save writes the files. The note under the tools and the lit Save icon follow it. `ED.n`, `ED.land` and `ED.trees` still mean "the draft differs from the file this page loaded" and are not used for this.
- **Play and Quit** ask Save / Discard / Cancel when dirty (`edAsk`). Save keeps the undo history. Leaving the page keeps undo for things placed and moved; brush strokes on ground, biome and trees are kept but can't be undone after a reload.
- **Trees, bushes, rocks:** three World tools on one brush (`ED.plant`). Each remembers its kind and erases only its own (`tsCat`). Undergrowth only keeps clear of other undergrowth, so it plants against the trunks.
- **Tooltips:** any element in the panel with `data-tip` gets one. Add the attribute to new buttons.
- **Biome, biome colours, districts:** a biome is what the ground is (colour, grass, trees) and is painted with the Biome tool. Biome colours is a view of those same biomes in flat colour. A district is a named outline; the game shows its name top left and it changes nothing about the ground.
- **The rules map** has no button any more. `?edit&map=rules` still shows it, with a "back to the saved map" button.

**0.211.0: the phone's grass brought back down (8 Dec).** Joe's phone fell to about 20 frames a second; his survey on 0.209 put fine grass at 24 ms and far grass at 12 ms of a 46 ms frame.
- **Cause:** 0.193 made Joe's laptop grass values the defaults for every machine, and `Blade density` went from .82 to 5.5. A phone's blade count is its own budget times that density, so it went from about 40,000 near blades and 42,000 far ones to 270,000 and 264,000. With hidden grass on, most of those are shrunk to nothing, but the phone still works each one out.
- **Fix:** on a phone `Fine grass amount` ships at .2 (was .7) and `Far grass amount` at .16 (was 1): about 77,000 near blades and 45,000 far ones. Computers are unchanged.
- **Measured headless at phone size, at the start:** 1.53 million triangles before, 0.84 million after. Not yet measured on the phone itself.
- **If Joe moved either slider on his phone, his own value still wins:** `reset tab` on the perf tab picks up the new ones.

**0.212.0: the radio no longer goes silent for a returning player (9 Dec).** Joe's phone, with the game saved to his home screen: no sound, the radio stuck on "tuning in…". A brand new game in a new browser window was fine.
- **Cause, as far as it can be told without his phone:** a phone only lets a page start sound from a tap. A new player has no songs saved, so the first song starts on the launch tap. A returning player's songs are all saved on the phone (0.18x), and a saved song is fetched from its store a moment after the tap, so the phone refused it, and then every song after it.
- **Fix 1:** the launch tap now plays a fifth of a second of silence on the song player before anything else, so the player is always started by the tap itself.
- **Fix 2:** if the phone still refuses a song, the next tap anywhere starts it. Every tap, key press and return to the page also wakes the sound if the phone put it to sleep in the background.
- **Fix 3:** a saved song that has not started within 5 seconds is streamed instead, as a new player's would be.
- **Checked on the laptop only:** the silence plays, then the song, with no errors. Not yet checked on the phone.

**0.213.0: the phone's near grass square pulled in (9 Dec).** Joe's phone survey on 0.212: a typical 39 frames a second (25.5 ms), fine grass the dearest thing at 8 ms, buildings 5.8 ms, half the pixels only 1.5 ms.
- **Why it was wasteful:** with hidden grass on, blades stand only within 25 m of the camera and round MUSE-8, but the near grass square was 91 m across and every blade in it was worked out before being shrunk to nothing.
- **New perf slider, `Fine grass reach`:** the near square's size as a share of what `Blade reach` sets, at the same thickness. A phone ships at .62 (a 56 m square, about 30,000 blades where it had 77,000); computers stay at 1. The far grass fills in beyond it.
- **Measured headless at phone size, at the start:** 0.84 million triangles before, 0.71 million after. Not yet measured on the phone; the estimate is 3 to 4 ms.
- **What may look different:** edge tufts from about 30 to 42 m out now come from the far layer.

**0.214.0: built things no longer drawn behind the camera or beyond the forests (9 Dec).** Joe's phone survey put buildings and props at 5.8 ms of a 25.5 ms frame, with 500 to 770 draws a view. A count at phone size in his slow places showed most built-thing draws were more than 700 m away, many 2 to 3 km, and many were not on screen at all.
- **The main cause:** about 70 kinds of built thing (props, notice boards, kiosks, landmarks) have their main piece marked "always draw", because the prop shader can move its corners. That mark also kept the whole thing out of the small-far-things rule, so each was drawn every frame, behind the camera and 3 km away alike. They now follow the rules, and are skipped when their measured ball (half as big again, plus 8 m) is wholly off screen.
- **A distance rule:** a built thing is skipped past the distance its forest would be (`Draw distance`, or where the haze has covered 98% of it). Things over 25 m across their ball (masts, the wheel, turbines) are exempt and stay on the skyline.
- **Things with a glow on them** (houses, masts, lamps) were never skipped; now their bodies are, and their glows are left alone so lamps and beacons still show from far off. A glow whose brightness is nothing (a house's night lights by day) is not drawn.
- **Counted at phone size (draws in view, by a count outside the game, not its own meter):** 436 to 278, 819 to 650 and 297 to 213 in three of the survey's slow views. Not yet timed on the phone or the laptop. Applies to every machine.
- **Checked by eye:** the gate, a house with its sign, posters, power lines and a notice board all still draw. Not checked: every landmark kind, and night.
- `window.__beacon.PCULL` added for testing.

**0.220.0: three map moves (Joe, 18 Dec) - the lake island, the service quarter, the wheel mast.** Map-data changes, made
headless through the game's own bake:
- **A station on an island.** Mast 10 (the west-edge tower) now stands on a new island in the middle of the big west lake,
  its top about six metres above the water, with a gentle beach running toward the east shore so MUSE-8 strolls up (about
  a .2 slope against his .78 limit). The butte it used to stand on was smoothed back into the hills. The lake needed no
  enlarging: the island leaves 80-250 m of open water on every side.
- **Nothing behind the start.** The cooling towers, wind turbines, data hall and supply kiosk all moved northwest behind
  the thick tree belt (roughly -545..-845 east-west, 1480..1585 north-south). Looking back over the gate is clean meadow
  to the tree line now. The substation stays at Joe's spot; the supply line re-draws itself to the new sites (shorter than
  before, still behind the tree line), the five colour-banded house feeds re-deal automatically, and the notes and reader
  kits ride along with their landmarks. New footprints were cleared of trees and flattened; the old pads were replanted
  with the local mix so no bald circles face the start.
- **The village station moved to the fair.** Mast 7 left the town and stands in the open meadow 76 m from the Ferris
  wheel, hut and dish beside it, ramp facing away from the wheel.
- Verified on a fresh load before shipping: island height, wet ring and beach slope; power routes rebuilt and the supply
  line ending at the new turbines; nothing left standing in the centre strip behind the start; screenshots taken of all
  four scenes. Station order is untouched, so collected stations and saves keep working.
