# Catch the Wolf: look

**In one line:** a sticker-book farm seen from straight above: fat navy outlines, flat bright colour, a hard shadow under everything, and one red thing that means the wolf.

## References
- The hunt screen, `look/hunt.png`: sheep as fluffy cloud-lobed shapes with a ring of navy ink, a cool soft shadow falling down-right, bright meadow behind. The UI sits on top in the same ink.
- The miss panel, `look/miss-panel.png`: the one panel pattern (cream, thick ink border, hard offset shadow) and the one sticker-text pattern (white text, ink stroke, drop shadow).
- The farm, `look/farm.png`, and the shop, `look/shop.png`: how a full screen of world and chunky buttons holds together.
- The reference sheet, tileset and wolves the sprite code was matched to (named in `js/art/draw.js`, `ground.js`, `wolf.js`). Not in the repo. **Joe to add the images here.**

## Palette
| Role | Colour | Use |
|---|---|---|
| Ink | `#262a3b` | Every outline, all text, the hard shadows. Never pure black. |
| Cream | `#fff7e4`, shade `#f3e3bd` | Panels, chips, the default button. |
| Wolf red (the signal) | `#ee5b3f`, dark `#b8381f` | The wolf and danger only: Play and Hunt buttons, the ring round a missed wolf, the "at risk" badge. Never decoration. |
| Pelt gold | `#f7c548`, dark `#c98f17` | Pelts, money, the Shop, goodies. |
| Go green | `#6cc644`, dark `#3f8a22` | Safe and forward: Farm, Done, owned counts. |
| Sky | `#69b7e6`, dark `#2f7fb3` | Sniff and help only. |
| Wolf slate | `#7a8aa6` | Wolf fur and the "Wolf" in the logo. |
| Disabled grey | `#c9ccd6`, dark `#8e93a3` | Off switches and disabled buttons. |

The world has its own palette that follows the season: meadow `#7cc242` (spring), dry `#9cc23f` (summer), `#a5a447` (fall), snow `#eef3f8` (winter), with matching trees and bushes in `js/art/ground.js`. Time of day tints the world with a multiply colour (`world.json`). Wool colours live in `js/art/palette.js`. The UI never changes with the season. Anything not listed here is not used.

## Type
- Display: Lilita One, for titles, buttons, numbers and banners. Sentence case.
- Text: Nunito 700 to 900, 17px in panels, 12 to 15px for small print. Tiny uppercase labels (11 to 12px, light tracking) only on chip and stat captions.
- Banner text: cream or pale yellow with a 7px ink stroke and a hard drop shadow, so it reads on any scene.
- Never: system fonts as the main face, light weights, wide-tracked all caps headings.

## Shapes
- Outline: 3 to 4px ink on every UI element. Sprites use 3.2 units of ink at standard sheep size.
- Depth is a hard bottom edge, not blur: buttons carry an inset shade strip and a 5px ink shadow, chips 4px, panels 8px.
- Corners: round to fit the size. Pills for chips and switches, 14 to 22px for buttons by size, 26px for panels, a circle for round icon buttons.
- Panels: cream, one at a time, centred over the dimmed world. Nothing sits in a panel inside a panel.
- Sliders (volume): the same ink-outlined pill as a switch, filled green up to the thumb, with a round white thumb and a hard shadow under it.
- Buttons: sink 4px when pressed and the shadow closes up. Disabled is desaturated and dimmed. Focus is a 4px white ring.
- Icons: drawn in the game's own ink style (`js/art/icons.js`: pelt, heart, goodies), never emoji and never a stock icon set.
- Light comes from up-left: highlights up-left, shade and shadow down-right.

## Motion and feedback
- Things arrive with an overshoot: sheep pop in, banners scale from 0.6 to 1.08 then settle and drift away, the pelt chip bumps when it earns.
- A catch: wool bursts off, star sparkles, the flock hops, a pelt arcs and spins into the counter, the wolf howls and bolts.
- A miss: a red ring round the real wolf, the clicked sheep shakes its head, then the wolf unmasks and a panel shows the slip.
- The world is never still: sheep wander, wind and rain move, fireflies at night. Reduced motion is respected.
- Sound pairs with: baa, poof, howl and coin, all made in code. The sound plan is still open in Ship It!.

## Words
- Voice: a farmyard pun, short, plain nouns (pelts, flock, farm, Sniff).
- Instead of "Congratulations!": say what happened. "Gotcha!", "Lightning fast!", "Pack cleared!", "Streak of 50!".
- Examples: "Baa-d luck!", "Sheep, come eat!", "Hunt again", "Say goodbye?".
- Sentence case for every button and heading. A button shows what it does; no hint text explaining it.

## Not this
- 11, emoji as icons: it is the most likely slip here and already happens (see below).
- 13, stock celebration copy, and 15, explaining the UI in the UI.
- 17, confetti: success is wool and sparkles, which belong to the world.
- 3 and 4, generic gradients or dark slate with a neon accent; 9, glass blur; 6, cards inside cards.

## Gaps today
Where the game breaks its own look. Fix these before ticking "Every screen follows LOOK.md" and "Clear of AI defaults".
- **Emoji as icons (11):** time and weather icons in `data/world.json`; the 🍖 and 🐺 tags and the 👃 on Sniff in `js/scenes/play.js`; 🏆 on the title screen and in Settings; the 🔥, medals and family icons in `data/achievements.json`; the ⚙ gear in `title.js`, `play.js` and `farm.js`. Replace each with a drawn ink icon.
- **Stock copy (13):** "Congratulations!" on the shop prompt and "Let's hunt!" on the how-to button, both in `js/scenes/play.js`.
- **Explaining the UI (15):** the "Tip: spend pelts in the shop..." line on the miss panel.
