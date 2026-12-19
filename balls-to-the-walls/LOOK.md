# Balls to the Walls — look

**In one line:** a hand-painted toy siege at golden hour: warm peach stone under a purple sky, everything a little chunky and comic.

## References
- `refs/ref1.jpg` (battlements at sunset): the whole mood. Purple-blue sky, peach and pink clouds, misty mountains, lilac haze over water, warm sunset light raking across stone. The horizon in the game is cut from this painting (`backdrop.jpg`).
- `refs/ref2.jpg` (castle gate): stone colour and how it's lit, red-and-gold heraldry, round towers with red cone roofs, ivy and pink flowers softening hard walls.
- `refs/ref3.jpg` (stone wall): the brick surface. Big uneven stones, peach to amber, soft mottling, thin dark joints. In the game: `stone.jpg` (yours, softened to peach) and `stone_red.jpg` (the enemy's).
- `refs/ref4.jpg` (king statue): characters are carved-stone toys: blocky, chunky, peach-stone skin with a red cape and gold trim.
- `refs/ref5.jpg` (cannon): props have a dark ink outline, flat cel colour, purple-grey iron, orange wood.
- `title.jpg`: the title screen and the tone: slapstick, the king is the joke.

## Palette
| Role | Colour | Use |
|---|---|---|
| Sky high | #3e4c9c | top of the sky dome |
| Haze | #9a8cc4 | fog, the far ground, mist |
| Sunset | #ffb57a | the sun's light, highlights, cloud edges |
| Stone (yours) | #e8b07a | bricks, towers, keep |
| Stone (enemy) | #c9604a | the enemy's bricks are the same stone, redder |
| Grass | #93b05a | warm green, never blue-green or neon |
| Water | #3e4f9c | the moat: deep evening blue |
| You | #2f3f8f | your flag, your king's robe, your cannon band |
| Enemy | #b8382c | their flag, robe and cannon band |
| Gold | #e7a83a | crowns, trim, the highlight on a win |
| Ink | #2b1e12 | outlines, text, panel borders |
| Parchment | #f4e7c6 | HUD panels and buttons |

Stone is peach and amber, **never grey**. Blue means you and red means them, everywhere.

## Light
- One low sunset sun from behind the enemy fort (warm orange), with a violet sky fill. Shadows are long and cool.
- Lilac fog from about 70 units out, so the far fort and the field fade into the painted mountains.
- No tone mapping; colours as painted.

## Type
- Display: the title lettering (chunky bevelled serif with a red shadow) is art, not a font. In-game numbers (timer, brick count) are heavy white with an ink outline and drop shadow.
- Text: Alegreya Sans, 12 to 17 px; labels in sentence case.
- Never: system fonts, all caps with wide letter spacing.

## Shapes
- The world: chunky blocks with soft edges; nothing thin or spindly.
- Panels: parchment with a 2 px ink border and a hard 3 px ink drop shadow (no blur). Used only for the tool bar, buttons and short messages.
- Buttons: parchment, or red for the one main action (Done building), or gold for Play / Play again. Pressed = the shadow goes away.
- Icons: simple filled silhouettes in ink (plus, minus, crown, cannon, tower). Later: cut-outs of the painted cannon and king.

## Motion and feedback
- Bricks drop in and land with a stone clack; damage throws dust and chunks.
- Health bars only over things that can take hits, green to gold to red.
- Win and lose are stingers (brass fanfare, falling horn), not confetti.
- Sound pairs with: lute, recorder, drone and tabor; stone and iron effects.

## Words
- Voice: short, plain, a little cheeky. "The enemy king falls!", "A falling brick crushed your king!"
- Instead of "Congratulations!": "Victory!" with what happened, e.g. "You toppled the enemy king in round 2."

## Not this
- 3 (generic gradients), 6 (everything in rounded cards), 9 (glass), 11 (emoji), 13 (stock celebration copy), 17 (confetti) from `ai-defaults.md`.
- Grey stone, neon colours, a plain flat sky, or a bare white UI.
