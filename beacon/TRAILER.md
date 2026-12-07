# Welcome to Second Spring: the trailer

A trailer for the itch.io page, about 64 seconds. It is built in the game itself: a set of its own and a timeline of shots
locked to the music, so every take comes out the same and the shots can be tuned until they're right. The gameplay montage
in the middle is recorded from play (H hides the HUD) and cut in afterwards.

- **Script and set:** `trailer.json` (the set, the music, and each shot's camera keys, MUSE-8's path and its beats).
- **Played by:** trailer mode in `index.html` (search for TRAILER MODE). **Timeline:** `trailertool.js`.
- **Montage stills:** `docs/trailer-montage/`, one for each montage cut (see Montage below).

## Playing it

- **Debug > Trailer > play** plays it from the top. **editor** opens it held at the start with the timeline open.
- **`?trailer`** in the address plays it as soon as you tap Launch (`?trailer=20` from 0:20; add `&hold` to freeze the clock there).
- While it plays:
  - **Space** plays and holds (the music and sounds stop and carry on from the same second).
  - **←/→** step a tenth of a second (Shift: a whole second). **1 to 5** jump to a shot.
  - **S** shows or hides the shot notes (the box top left: the shot, the beat happening now, what's in it, what you should hear). Press it for a clean take.
  - **T** opens the timeline. **C** swaps the shot's camera for a free one. **Esc** closes the timeline, or ends the trailer.

## The timeline (T)

The whole trailer as tracks under a ruler: the shots; the cameras (gold for fixed, green for follow; a diamond moves smoothly
from the key before, a bar cuts to it); MUSE-8's path (blue dots); sounds (amber, click to hear); actions (lilac: look about,
hop, spin, dish, tune, bam; click to try); his lines (blue bars, as long as each stays on screen); and shot notes (hollow:
text for the notes box only). Hover anything for what it is. Below the tracks: + fixed camera, + follow camera, + sound,
+ action, + line, + shot note, + MUSE-8 point, each added at the playhead. While it is open the picture sits above it at 16 by 9, with black either side. Every
button shows its key.

- **Record a shot (R):** after a 3 2 1 you drive MUSE-8 yourself through the shot at the playhead, with the normal controls
  and camera, while the music runs. What you drive becomes that shot's path (a point every 0.3 s, facing the way you faced);
  hops (Space) and pings (Q) become actions and sounds at those moments. R stops and keeps it, Esc throws it away. The rest
  of the shot (cameras, sounds, lines) stays as it was.
- **His path on the ground (P):** with the timeline open, his path shows in the world as a line with a knot at each point,
  and a marker over it for each sound (amber), action (lilac) and line (blue). Click a knot to pick it: the timeline jumps
  there, and you can add a sound, action or line at that point. Drag a knot to move it.
- **Watch it free:** C (or the "shot camera" button) gives you a free camera while it plays. WASD moves, drag to look, Q and E go
  down and up, Shift is quick, the mouse wheel sets the speed, F turns to face him.
- **Scrub:** click or drag on the time ruler.
- **Fixed or follow:** a fixed camera stays where it is put; a follow camera rides along with him at the same offset. Switch a
  key between the two with its "type".
- **Move a camera:** click its key, fly the free camera to where you want it, press "put it where the free camera is" (for a
  follow camera, that sets its offset from him). "aim at
  MUSE-8" keeps it pointed at him; untick it to aim at a fixed spot. "cut to it" makes it a cut instead of a move. "lens" is the
  zoom (smaller is tighter). "look through it" jumps there with the shot's camera.
- **How long a camera holds:** drag its key along the track, or type the time. A camera holds (or moves) until the next key.
- **How long a shot runs:** drag the edge between two shots, or click the shot and type its length.
- **His sounds and lines:** click a sound to hear it (and to change it). Click a beat to change what it does (whistle, beeps, yippee, yelp, whatevs, whimper, say a line,
  ping, hop, spin, look left/right/up/ahead, dish up, tune, the owl), its line, and the screen text. "▶ try it" plays it now.
  Drag it to retime it. "+ sound or beat here" adds one at the playhead.
- **Snap** keeps dragged keys on the song's beats or bars (or off).
- **Saving:** every change is kept in this browser straight away (the shot notes say "edited"). **Commit** writes `trailer.json`
  straight to the repo on GitHub; the live site has it a minute or two later. It needs your token once, in **Debug > GitHub**
  (see below). Without a token the button is **Save** when the game is opened from the sound tool
  (`python tools\make_sounds.py`, then http://localhost:8790/), or **Download** anywhere else. "undo edits" goes back to the file.
- If `trailer.json` changes some other way while you have edits in the browser (Claude pushes a new version, say), your edits
  are set aside, not lost: they are kept in this browser as `beacon.trailer.edit.old`, and a message says so.

## GitHub (Debug > GitHub)

`github.js` commits from the game straight to the repo, with your own token. Make a **fine-grained token** on GitHub
(Settings > Developer settings > Fine-grained tokens): repository access **only GameDesignerJoe.github.io**, permission
**Contents: read and write**, and an expiry. Paste it into Debug > GitHub on your laptop. It is checked (who it belongs to, that it
can write to the repo) and kept in that browser only; it is only ever sent to api.github.com. **Forget the token** removes it.
If it is ever exposed, revoke it on GitHub and make a new one. Each commit lands on main on top of whatever else has been pushed,
so nothing anyone else pushed is overwritten. The map editor and the sound tool will use the same thing.
- The set (ground, trees, props) is built once a visit, so a change to `set` in the file needs a reload.

## The set

Outside the reserve's south fence, behind the arrival gate, around x -260 to 450, z 1460 to 2130. It is out of bounds in play.
In the map editor, fly to about x 0, z 1820 (south of the arrival gate) to find it.

**The ground and trees are in the map for real** (since 0.205.0): the mast's knoll, the thick pine wood along the path with its
dark pine floor, the cleared path and meadow, and the copses by the gate are baked into map.dat and map.trees.dat. Edit them in
the map editor like any other ground and trees (ground G, biome C, trees T), then save. `set.baked: true` in trailer.json tells
the trailer not to build those again; the `knolls`, `wood`, `copses` and `meadow` entries stay in the file as a record of how
they were made. Moving a camera no longer clears trees out of its way: thin them by hand in the editor.

**The props are still built by the trailer** when it runs, and only show while it plays: the mast (with a big board of the
station's sign on the tower), the fallen logs, the back gate in the fence (the front gate's arch with CLOSED UNTIL FURTHER
HUMANS hung under it) and the gap in the fence for it. The shore is to the south.

- **Darkness volume** (`set.dark`): while the camera is inside it, the light itself is turned down (`amount`), fading over
  `soft` metres at its edges. It covers the wood, so it is dark in there and opens up at the sun break.

## Music and sound

- **Sunlit Adventure** (0:38, 116.9 bpm, a bar every 2.05 s) starts on the bam at 0:26 and runs to the end; everything after
  the bam is timed in bars of it. Its beats are in `songs/beats.json`, so the light show lands on them.
- **Before the bam:** made-up music standing in for the orchestral bed. Foreboding in the wood (a low drone, a slow heartbeat,
  minor chords, a thin high note), opening out into warm major chords and a run of plucks at the sun break (`music.lift`).
- **His voice:** the whistle is a tune of his own blips and slides, and his lights blink with every note he makes (the whistle,
  beeps, yippee, yelp, whatevs, the ping). His two lines use the game's own text box and chatter.
- To try another song: put the mp3 in `songs/`, run `python tools\analyze_songs.py "part of its name"`, then in `trailer.json`
  change `music.file`, `music.from` (where in the file the bam is), `music.bpm` and `length`.

## The shot script

Times are from the start of the trailer; bars count from the bam.

### Shot 1: The wood (0:00.0 to 0:09.0)

**What's in it:** Late afternoon, deep shade under the pines. A narrow path, fallen logs, shafts of low sun behind him.

**Sound:** Foreboding music (made up for now). His beepy whistle, an owl, his whimper.

| Time | What happens |
|---|---|
| 0:00.0 | MUSE-8 rolls along the path toward us through the dark wood, whistling in beeps, his lights blinking with each note. |
| 0:03.2 | An owl hoots somewhere above. |
| 0:03.5 | He jumps, whimpers and backs off a step. |
| 0:04.3 | Looks left... |
| 0:05.0 | ...looks right. |
| 0:05.6 | A pause. |
| 0:06.0 | "Time to go." |
| 0:06.8 | Ping: the blue cone paints the ground, pointing ahead, toward the mast. |
| 0:07.3 | He hurries on, beeping. |

### Shot 2: The sun break (0:09.0 to 0:14.5)

**What's in it:** Weaving through the trunks, over a fallen log. Then the wood opens: golden light, and the radio mast on its knoll.

**Sound:** The music lifts as the light breaks. Hurried beeps, his "yippee".

| Time | What happens |
|---|---|
| 0:09.0 | Weaving between the trees, quick beeps. |
| 0:11.2 | Over a fallen log. |
| 0:12.2 | The sun breaks through. Ahead: the radio mast. |
| 0:13.3 | He bursts out of the trees with a "yippee". |

### Shot 3: Tuning in (0:14.5 to 0:32.2)

**What's in it:** The clearing, the mast on its knoll, the station logo on the tower, nobody about. He looks up, talks, climbs, and tunes in with a little dish.

**Sound:** His two lines. Static that comes and goes as he moves about. Then the song hits, loud: BAM. His yelp, on the beat.

| Time | What happens |
|---|---|
| 0:14.5 | He rolls into the clearing and stops at the foot of the knoll. |
| 0:15.4 | Looks up at the mast. |
| 0:15.8 | "Ah, that's where the signal was coming from." |
| 0:18.2 | Up the knoll he goes. |
| 0:20.2 | "Now I should be able to tune into the signal." |
| 0:22.4 | A little dish comes up out of him and scans. |
| 0:23.0 | Static. He moves about on the ground, forward, back, left, right, like the tuning game. The static comes and goes. |
| 0:26.0 (bar 1) | BAM: the music comes through, loud and strong. |
| 0:26.1 (bar 1) | He spins and hops, over the moon. |
| 0:29.9 (bar 2) | On the beat: a yelp, and the light show starts. |

### Shot 4: Away to explore, and the montage (0:32.2 to 0:50.6)

**What's in it:** Off the knoll and away down the hill, then along the water's edge at sunset, lights going. Then the gameplay montage (recorded in play, cut in).

**Sound:** The song.

| Time | What happens |
|---|---|
| 0:32.2 (bar 4) | He rolls off the knoll and away down the hill, light show going. |
| 0:36.3 (bar 6) | Along the water's edge: a disco ball rolling by the sea at sunset. |
| 0:40.4 (bar 7) | MONTAGE (recorded in play, cut in, two beats a cut): the lake at golden hour, the ping, tuning in at a mast, a light show, peeling a band poster, a sticker onto his shell, unlocking a video house, a music video in his window, rain at the Hall, the wheel at dusk. |

### Shot 5: Closed until further humans (0:50.6 to 1:04.4)

**What's in it:** The back gate in the reserve fence, an arch like the front one, with a board hung under it: CLOSED UNTIL FURTHER HUMANS. He looks, shrugs it off and rolls on into the reserve, a disco ball heading for the trees.

**Sound:** The song, to the end. His "whatevs".

| Time | What happens |
|---|---|
| 0:50.6 (bar 13) | He rolls up to the back gate in the fence. |
| 0:53.3 (bar 14) | Stops. Looks up at the board: CLOSED UNTIL FURTHER HUMANS. |
| 0:55.1 (bar 15) | A "whatevs" noise. |
| 0:56.8 (bar 16) | Back to the music: he rolls on, under the sign. |
| 0:58.9 (bar 17) | Under the sign and out the other side, lights blazing, off to explore. The camera follows him through the gate, the sign passing overhead. |
| 1:02.0 (bar 18) | He heads up into the trees and is gone. |

## Montage (0:40.4 to 0:50.6, five bars)

Recorded in play and cut in, a cut every two beats (about a second each), ten cuts. Stills of each are in `docs/trailer-montage/`, and until the real clips are in, the trailer shows the stills there (shot 4's `montage` in trailer.json: the files in order, and how many beats a cut; an .mp4 in the list plays as a clip).

| Cut | Beats | What | Still |
|---|---|---|---|
| 1 | 1-2 | Rolling by the big lake at golden hour | `01-lakeside.webp` |
| 2 | 3-4 | The ping: the blue cone painted round him at the welcome gate | `02-ping.webp` |
| 3 | 5-6 | Tuning in at a mast (the tuning game) | `03-tuning-in.webp` |
| 4 | 7-8 | A light show on a hill at dusk, beams up | `04-light-show.webp` |
| 5 | 9-10 | Peeling a band poster off a club wall | `05-poster-peel.webp` |
| 6 | 11-12 | A sticker going onto his shell | (record in play) |
| 7 | 13-14 | Unlocking a video house (the code game) | `07-video-unlock.webp` |
| 8 | 15-16 | A music video playing in his corner window | `08-music-video.webp` |
| 9 | 17-18 | Rain at the Hall | `09-rain-at-the-hall.webp` |
| 10 | 19-20 | The wheel at dusk, lights going, into the back gate | `10-wheel-at-dusk.webp` |

`extra-snowline.webp` is a spare (the snowline; it washes out, so it's worth a better take at dusk).

## Not done yet

- The real orchestral bed for the opening (the made-up music stands in).
- Higher fidelity on the set: light shafts in the wood, the fallen logs as Blender models, better grass in the close-ups.
- The props (mast, logs, back gate) as things you can move in the map editor.
- His sounds are first drafts made in code. The mast still shows KDAN's sign.
