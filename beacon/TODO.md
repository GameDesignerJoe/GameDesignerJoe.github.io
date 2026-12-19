# Welcome to Second Spring: to-do

The game's own to-do list, most important first. The goal is the itch.io release. Gate: **Preproduction**
(the game plays start to finish and the fun is found; the feature list isn't locked yet).

Every feature and its release flag is in `FEATURES.md`. Claude ticks items here as work lands, in the same
push, and adds what the work turns up.

## Now
- [ ] Play the two new mini-games (wire, fuse) in the mini-game yard (Debug > Go to) and say what to change: board size, how hard, how they look
- [ ] Station gates: decide which stations get which gate (boat to the lake mast, Ferris wheel, broken line from a generator, fuse box, boathouse code from a nearby note), then place them
- [ ] Start using the editor in earnest to see what it does and doesn’t do. 
- [ ] Do preparing for layout of Second Spring
- [ ] Make successful edits in the trailer video to see how it is working. 

- [ ] Lock the itch.io feature list: go through `FEATURES.md` and settle every **?**
- [x] Decide: is MUSE's Ultimate Playlist in for itch.io, or after? (`docs/Ideas.md`)
- [ ] Design notes unlocking new places: how many notes per key code, which places (inside the Hall, down the lift, more), and whether it's in for itch.io
- [ ] Write the cut list: what's out, and stays out
- [x] Lock the look: `LOOK.md` is in the folder, with Joe's decisions of 5 Dec (maintained world, a palette per set, no colour arc, no outlines)
- [ ] Decide where the game is hosted and how the music fits: smaller audio files, songs kept out of Git, files stored elsewhere, or itch.io serving the release build. Pick one before adding songs
- [ ] Decide how many songs each station needs and where they come from, then get them, at least double on most stations
- [ ] Build Joe's new map layout (needs his file or drawing)
- [x] Put a fence round the whole map so you can't roll off the edge of the world (0.157.0; the model is on ASSETS.md)
- [ ] The lift gate at the entrance: a Blender model of it, or remove it
- [x] Frame rate pass: get the FPS and the picture quality up together, on the phone and the PC
- [ ] Try other times of day and decide whether the clock runs again
- [ ] Blender model of the sticker reader
- [ ] A-frame cabins: model (natural wood, warm light, on stilts, enterable), then place 50 to 100 across the woods
- [ ] A proper trailer for the itch.io page. First pass of trailer mode is in (0.197.0, `TRAILER.md`): Sunlit Adventure is in (0.198.0) and the timeline (0.199.0); next, the orchestral bed, Joe's notes on the five shots, then record the montage in play
- [ ] Rewrite the placeholder notes (35 places) in Joe's voice
- [ ] Decide whether the Companion radio inserts are in; if so, record them in ElevenLabs and wire them in
- [ ] Decide whether the stray signals stay
- [ ] Decide which testing keys stay for players (V clear view, H hide HUD, + / − speed)
- [ ] Build one screen to final quality, good enough for a store page
- [ ] Play the map start to finish on the phone and report how it feels
- [ ] Check each song's light-show style and fix the wrong ones

## From the feedback sheet (10 to 13 Dec)

Joe's notes on 0.211 to 0.217, read from the sheet on 13 Dec. Row numbers are the sheet's. Built in 0.218.0 by Claude overnight; **every one still needs Joe's phone**, the test browser can't stand in for it.

- [x] (42) Phone reboots the game when a sticker is put on MUSE-8: sticker fitting spread over frames, the Stickers picture redrawn only on change. Likeliest cause fixed, not proven: try it on the phone
- [x] (51) Dead stations after the phone sleeps: the sound checks itself, wakes on a tap, and rebuilds itself if waking fails. Needs a real sleep-and-wake on the phone; the log (feedback form) now says what it did
- [x] (43) Stuck on the Hall's steps: he rides up the steps onto the porch
- [x] (40) Opening scene, upright phone: MUSE-8's line sits just under the ship's
- [x] (39) MUSE-8's remark on a note comes after the note is closed, with a sad little sound
- [x] (44) "Add sticker" button when one is picked up
- [x] (45) "Perfect peel!" for a poster taken without a tear
- [x] (46) "Oh! A video!" at the first video
- [x] (49) Ping: the station can be anywhere in the cone, not near its middle (`pingSpread` in tuning.js; 0 puts it back dead centre)
- [ ] (41) Notes short enough not to scroll. On Joe's phone held upright (440 x 894) 15 of the 35 scroll; on a small phone 28; held sideways, all of them. A note of about 80 words or fewer fits upright. Longest first, with how many times the card's height each is: The Hall: this week (1.6), Doors, and parcels (1.5), Before you go in (1.4), Line colours (1.3), Me and Biscuit (1.3), Re: the numbers, How a garden works, The ball (1.2 each), Re: the humans, Delegated Choices, This station gives two, Dancing nightly, The night before, Did you sign up, Two on one bench (1.1 each). Left for the rewrite in Joe's voice (below), with 80 words as the limit; say if Claude should trim the placeholders now instead
- [ ] Older rows the notes don't settle, to look at in play: (2) the flashing lights half as bright (which lights?), (6) grass pushing through props (fixed for floors in 0.91; props not checked)

- [x] (52) Peel celebration never seen: the result now shows in the peel window before it closes (0.219.2). Joe's four logged peels all counted a tear; if a peel he thinks was clean says "1 tear", the tear test is too strict (`peelSpeed` in tuning.js)
- [x] (53) Readout gone from the phone: Debug > Camera says "position readout: on / off" in words (0.219.2). Not a confirmed bug; reopen if it is on and still not showing

### Big ideas, Joe to cook on (not started, on purpose)

- **Getting to a station should take something** (13, 38, 47). Eight of the ten masts are still on the outer ring, 1.5 to 2.5 km from the Hall, and a ping walks you straight to each one inside a song. Joe's read: less a distance problem than nothing to deal with on the way. Ideas so far: stations in places that need solving (on the big wheel, which needs its power back; out on the lake, by a raft whose key is locked away). Goes with the new map layout
- **An upgrade tree** (50, and 22's sticker finder). Finds earn points, points buy upgrades with tiers: speed, ping accuracy, the sticker reader. Wants a couple more. Replaces "a reward the drone gains for each find" in the backlog. `pingSpread` is the number a ping-accuracy upgrade would turn down
- **The one that got away** (48). One resident who stayed human: six or so notes in a dotted-grid notebook, hidden, not left out. Scathing about the Companions' music and socials, and about nobody noticing. He finds a way underground, hints at it, and is gone. Ties to "notes unlock new places"
- **Pictures in place of words on the action button** (35): take, tune, watch, peel, unlock. The mini-games read those words, so they change first

## From the feedback sheet (5 Dec)

Joe's playtest on 0.152 to 0.159. Ticked as each one ships.

- [x] MUSE-8's light beams do more than point up: sweep down, spin, other show moves
- [x] Top bar with the compass less in the way: lighter background, 20% shorter
- [x] Video list shows each video's power-line colour, so you can see which lines are done
- [x] MUSE-8 by the exercise ball: "Dad? Is that you?" then "Just kidding."
- [x] Radio readout and place name flush to the left edge, no gap between them and the panels
- [x] Nests set back from roads, blacktop most of all
- [x] You can pick things up (notes and the rest) while a video plays
- [x] The moment everything is found: fade to the mothership coming back and hovering over the start, MUSE-8: "Looks like my ride's here." Before any video or station plays
- [x] Pin the brochure map
- [x] Notes menu, and every Media screen, works on a phone in portrait and landscape
- [x] Feedback form sits at the top of the screen on a phone, clear of the keyboard
- [x] Touch move stick and look pad aren't drawn on screen
- [x] A window frame round the video, as if MUSE-8 is playing it on his own screen; a ping button that shows rings, not the word; other text buttons that could be icons
- [x] Notes that scroll always open at the top
- [x] The ending: camera stops clipping trees and the big wheel, stays on the ship to the end, then fade and credits. Credits become a trophy case: stations, posters, videos, the bands with their logos, then every song found

- [ ] Feedback follow-up: turn the action button's words (take, tune, watch, peel, unlock) into pictures; the mini-games read those words, so they need reworking first

## Later gates

- **Production:** no placeholder art or text left; every screen follows LOOK.md and is clear of AI defaults
- **Alpha:** someone else plays it; a new player gets through the first session without asking where to tap
- **Beta:** take out the Debug page (grant-all included); app icon and home-screen install; works offline
- **Release I, itch.io:** the page (thumbnail, a 10-second GIF, a short pitch); the web build uploaded; free, pay what you want, or a minimum price

## Backlog

- Real object shadows
- A reward the drone gains for each find (now the upgrade tree, under Big ideas)
- Voices for the ship and MUSE-8 in the opening
