# Welcome to Second Spring: the trailer

A trailer for the itch.io page, about 58 seconds. It is built in the game itself: a set of its own and a timeline of shots
locked to the music, so every take comes out the same and the shots can be tuned until they're right. The gameplay montage
in the middle is recorded from play (H hides the HUD) and cut in afterwards.

- **Script and set:** `trailer.js` (data: the set, the music, and each shot's camera, MUSE-8's path and its beats).
- **Played by:** trailer mode in `index.html` (search for TRAILER MODE).

## Playing it

- **Debug > Trailer > play** plays it from the top. **shot 1** to **5** start from that shot.
- **`?trailer`** in the address plays it as soon as you tap Launch (`?trailer=20` from 0:20; add `&hold` to freeze the clock there).
- While it plays: **1 to 5** jump to a shot, **S** shows or hides the slates, **Space** holds the clock, **Esc** or **Enter** ends it
  and puts MUSE-8 back where he was.
- The slates (top left) say which shot it is, the beat that is happening, what's in the shot and what you should hear.
  The time and bar are top right. Press S for a clean take to record.
- `trailer.js` is read afresh each time the trailer starts, so an edit to a shot shows on the next play without reloading.
  The set (ground, trees, props) is built once a visit, so a change to `set` needs a reload.

## The set

Outside the reserve's south fence, behind the arrival gate, around x 0 to 450, z 1600 to 1850. It is out of bounds in play.
The first time the trailer runs it raises the mast's knoll, thickens the wood with pines and paints its floor darker, cuts the
path, clears the meadow, and puts up the mast (with a big board of the station's sign on the tower), four fallen logs, and a
back gate in the fence: the front gate's arch with a board hung under it, CLOSED UNTIL FURTHER HUMANS. All of it is done in
memory; the map files don't change, and the props and the fence gap only show while the trailer plays.

## Music

**Sunlit Adventure** (0:38, 116.9 bpm, a bar every 2.05 s), made for the trailer. It starts on the bam at 0:20 and runs to the
end, so the trailer is 58 seconds; everything after the bam is timed in bars of it. Its beats are in `songs/beats.json`, so the
light show lands on them. Before the bam there is a stand-in pad where the light orchestral bed will go. To try another song:
put the mp3 in `songs/`, run `python tools\analyze_songs.py "part of its name"`, then in `trailer.js` change `music.file`,
`music.from` (where in the file the bam is), `BAR` (its bar length) and `END`.

## The shot script (first pass)

Times are from the start of the trailer; bars count from the bam.

### Shot 1: The wood (0:00.0 to 0:08.0)

**What's in it:** Late afternoon, deep shade under the pines. A narrow path, a fallen log, shafts of low sun behind him.

**Sound:** Light orchestral bed (to come; a stand-in pad for now), his whistle, an owl, his whimper.

| Time | What happens |
|---|---|
| 0:00.0 | MUSE-8 rolls along the path toward us through the dark wood, whistling. |
| 0:03.2 | An owl hoots somewhere above. |
| 0:03.5 | He jumps, whimpers and rolls back. |
| 0:04.3 | Looks left... |
| 0:05.0 | ...looks right. |
| 0:05.6 | A pause. |
| 0:06.1 | Then he hurries on, beeping. |

### Shot 2: The sun break (0:08.0 to 0:14.0)

**What's in it:** Weaving through the trunks, over a fallen log. Then the wood opens: golden light, and the radio mast on its knoll.

**Sound:** Orchestral bed builds, hurried beeps, his "yippee".

| Time | What happens |
|---|---|
| 0:08.0 | Weaving between the trees, quick beeps. |
| 0:10.2 | Over a fallen log. |
| 0:11.2 | The sun breaks through. Ahead: the radio mast. |
| 0:12.6 | He bursts out of the trees with a "yippee". |

### Shot 3: Tuning in (0:14.0 to 0:26.2)

**What's in it:** The mast on its knoll, the station logo on the tower, nobody about. A little dish rises out of him.

**Sound:** Static that comes and goes as he rocks. Then the song hits, loud: BAM. His yelp, on the beat.

| Time | What happens |
|---|---|
| 0:14.0 | He rolls up and halts in front of the mast. Abandoned, but the logo is still up. |
| 0:15.3 | A little dish comes up out of him and scans. |
| 0:16.0 | Static. He rocks forward, back, left, right, like the tuning game. The static comes and goes. |
| 0:20.0 (bar 1) | BAM: the music comes through, loud and strong. |
| 0:20.1 (bar 1) | He spins and hops, over the moon. |
| 0:23.9 (bar 2) | On the beat: a yelp, and the light show starts. |

### Shot 4: Down the hill, and the montage (0:26.2 to 0:44.6)

**What's in it:** Off the knoll and down through the meadow toward the fence, lights going. Then the gameplay montage (recorded in play, cut in).

**Sound:** The song.

| Time | What happens |
|---|---|
| 0:26.2 (bar 4) | He rolls off the knoll and away down the hill, light show going. |
| 0:34.4 (bar 7) | MONTAGE (recorded in play, quick cuts on the beat): different places, stickers onto his shell, a poster peeled, the ping on the ground, a music video in his window, tuning in at a mast. |

### Shot 5: Closed until further humans (0:44.6 to 0:58.3)

**What's in it:** The back gate in the reserve fence, an arch like the one at the front, a board hung under it: CLOSED UNTIL FURTHER HUMANS. The reserve beyond.

**Sound:** The song, to the end. His "whatevs".

| Time | What happens |
|---|---|
| 0:44.6 (bar 13) | He rolls up to the back gate in the fence. |
| 0:47.3 (bar 14) | Stops. Looks up at the board: CLOSED UNTIL FURTHER HUMANS. |
| 0:49.1 (bar 15) | A "whatevs" noise. |
| 0:50.8 (bar 16) | Back to the music: he rolls on, under the sign. |
| 0:52.9 (bar 17) | The camera pulls back to frame the sign, and him rolling off into the reserve, lights going, not a care in the world. |

## Not done yet

- The light orchestral bed for the opening (a synth pad stands in).
- Higher fidelity on the set: the wood's light shafts, the fallen logs as Blender models, better grass in the close-ups.
- MUSE-8's sounds are first drafts made in code (whistle, whimper, beeps, yippee, yelp, whatevs, the owl).
