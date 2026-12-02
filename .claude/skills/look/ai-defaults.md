# The AI-default list

These are the things Claude reaches for when nothing says what a game should look like.
Each one on its own can be a real choice. Together they are what makes a screen read as
"made by AI", and that gets a game a bad first impression.

A tell is fine **only if the game's LOOK.md chooses it on purpose** (a game whose whole
look is emoji, say). Otherwise it fails the check.

Each line is yes or no. Check from the code (CSS, HTML, strings) and from screenshots
of every screen on a phone.

## Type
1. **Default fonts.** `system-ui`, `-apple-system`, Inter, Roboto, Arial or Helvetica as
   the main face, with no display face that belongs to this game.
2. **One weight, one size scale.** Every heading bold, every label the same size; no
   contrast between a title and the text under it.

## Colour
3. **Generic gradients.** Purple to blue, teal to blue, pink to orange, used as a
   background or on buttons, not taken from the game's palette.
4. **Dark slate plus one neon accent.** `#0f172a`/`#1e293b`-style backgrounds with a
   teal, purple or cyan accent: the stock "app" look.
5. **Colours not in LOOK.md.** Any colour in the CSS that isn't in the palette.

## Shapes and layout
6. **Everything in a rounded card.** Content sits in boxes with the same radius and a
   soft drop shadow, panel inside panel.
7. **One radius everywhere.** Buttons, cards, inputs and modals all share 8, 12 or 16 px.
8. **Three stacked full-width buttons.** A modal or end screen whose answer is a column
   of big rounded buttons.
9. **Glass.** `backdrop-filter: blur` panels over the game for no reason the look gives.
10. **Centred everything.** Every screen a centred column; nothing anchored to the world
    of the game.

## Icons and decoration
11. **Emoji as icons or decoration.** 🎉 ✨ 🔥 🏆 ⚙️ in buttons, headings or messages.
12. **Generic icon sets.** Material Symbols, Heroicons or Lucide line icons dropped in
    as they come, not drawn or restyled for the game.

## Words
13. **Stock celebration copy.** "Congratulations!", "Great job!", "Well done!", "Oops!",
    "Let's go!", "Puzzle Complete!" with emoji either side.
14. **Title Case Button Labels** and headings in all caps with wide letter spacing, used
    by default rather than by choice.
15. **Explaining the UI in the UI.** Hint text that says what a button does because the
    button doesn't show it.

## Motion
16. **The same fade and scale on everything.** One `transition: all .2s` and a
    `scale(1.05)` hover on every button, nothing that moves the way this game would.
17. **Confetti.** A burst of confetti or a bounce on any success.

## How to report it

List the numbers that fail, with where (file and line, or which screen). "Clear of AI
defaults" is ticked only when none fail. When fixing, take each one back to LOOK.md:
what would this game use instead?
