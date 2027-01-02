# Doomsday

Build a bunker, seal the hatch, see who makes it. Plain files, no build step: GitHub Pages serves this folder as it is.

## Where things live

| File | What's in it |
|---|---|
| `index.html` | The page itself, and the one `VERSION = '...'` line (in the head). Bump it on every push that changes the game. |
| `css/style.css` | All the styles. |
| `js/data.js` | Households, rooms, options and prices, help text, tuning numbers. Change words and numbers here. |
| `js/sim.js` | The survival simulation. No drawing and no page code, so the balance tools can run it too. |
| `js/state.js` | Game state, the camera and the bunker editor. |
| `js/draw.js` | Drawing the bunker, the yard, the people and their rigs. |
| `js/scenes.js` | The street scenes that pass by overhead. |
| `js/aid.js` | Helping people in the street scenes: the "how do you help?" question, the helper walking up, the conversation and the thank-you. |
| `js/voices.js` | What each character says when you follow them: their thoughts by stage and mood, what they miss, hopes, fears, lines about the people they love, and one secret. |
| `js/ui.js` | Panels, cards, buttons and the run flow (holds, questions, the report). |
| `js/boot.js` | Sound hookup, settings, saving, debug tools and start-up. |
| `sound.js`, `audio/` | The sound player and the sound list. |
| `art/` | All the painted art. Characters are in `art/p/ch/<name>/`, one folder of body parts per person. |
| `playtest/` | Balance tools that run `js/data.js` + `js/sim.js` in Node (`node playtest/viable.js index.html`). |

The files load in the order above and share one scope, so a name made in one file can be used in the next. `index.html` adds `?v=VERSION` to each file, so Update app always pulls the new copies.

To check whether a person is still in the bunker, use `HERE(p)` (alive and not away) or `HUM(p)` (the same, not the dog) from `js/sim.js` rather than writing the test out again.

## Act Two

Act Two (what happens after day 150) is designed but not built. The design doc is in `docs/act-two-design.md` (a snapshot), and the live, editable copy is "Doomsday: Act Two design": https://claude.ai/artifact/JKTAGicoiKXuCTCxL7Ez53. The only piece in the game is the "Act Two: coming soon" card at the end of the report (`act2Tease` in `js/ui.js`).
