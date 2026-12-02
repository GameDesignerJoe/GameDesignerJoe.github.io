---
name: look
description: Write and keep a game's LOOK.md, the one page that says how that game looks and feels (references, palette, fonts, icons, buttons and panels, motion, words), and check screens against it and against the AI-default list. Use when Joe asks to set up, lock or write the look for a game, when a game's checklist item "Lock the look", "Every screen follows LOOK.md", "Clear of AI defaults" or "Store-page test" is being worked, and BEFORE changing the UI of any game that has a LOOK.md.
---

# Look

Joe's complaint: UI Claude builds "looks very AI", and on his focused projects he redoes
a lot of it by hand. The cause is that nothing tells Claude what the game should look
like, so it falls back on its defaults (see `ai-defaults.md` next to this file). The fix
is a target for every game, written down early and read every time.

The model is Not All Will Survive's art direction in `not-all-survive/docs/BRIEF.md`:
a strict palette, one signal colour, line weight, where the light comes from, and the
rule that anything new has to sit *in* the painting, not on top of it. It is the least
generic-looking game in the repo because there was something to hit.

## Before any UI change to a game

If the game's folder has a `LOOK.md`, read it first and build to it. Use only its
colours, fonts and shapes. If the change needs something LOOK.md doesn't cover (a new
kind of screen, a control it never mentions), decide it in the spirit of the references
and add it to LOOK.md in the same commit, so the next session has it. Then run the
AI-default list over what you changed.

If there is no LOOK.md and the game is in Preproduction or later, say so before you
start, and offer to write one first.

## Writing a LOOK.md

1. **Start from what Joe already loves.** Ask for, or find, 2 to 3 references: games,
   screenshots, art, a poster, a place. Look at them. If the game already has a look
   he's happy with (some do: Tidy Adventures, Cartographer, Not All Will Survive), the
   game itself is a reference; screenshot it.
2. **Draft it from the references and the razor**, not from taste in general. Every
   line should be something you could point at in a reference.
3. **Show Joe one screen built to it** before calling it locked. A LOOK.md is proven by
   a screen that looks right, not by its words. That screen is the "one screen to final
   quality" item on the Preproduction checklist.
4. Save it as `LOOK.md` in the game's folder, or in its `docs/` folder if it has one.
   Link it in the game's Ship It entry: add it to `docs`.

### What goes in it (keep it to one page)

```markdown
# <Game> — look

**In one line:** <what it should feel like to look at, e.g. "a field journal left out in the rain">

## References
- <image or game> — <what to take from it>
- ...

## Palette
| Role | Colour | Use |
|---|---|---|
| Background | #... | |
| Ink / text | #... | |
| Accent | #... | the one thing the player should notice; never decorative |
...  (5 to 8 colours. Anything not listed is not used.)

## Type
- Display: <face>, used for <titles, numbers...>
- Text: <face>, sizes <...>
- Never: <e.g. system fonts, all caps>

## Shapes
- Corners: <e.g. square, torn paper, 2px>
- Panels: <how a panel looks, or "no panels: text sits on the world">
- Buttons: <how a button looks, pressed and disabled>
- Icons: <drawn / a set restyled to ... / none>

## Motion and feedback
- <how things enter and leave, what a tap does, what success and failure feel like>
- Sound pairs with: <...>

## Words
- Voice: <e.g. dry, first person, a field note>
- Instead of "Congratulations!": <what this game says>

## Not this
- <the AI defaults this game is most at risk of, from ai-defaults.md, by number>
```

## Checking screens (gate checks and reviews)

- **Every screen follows LOOK.md** (Production): take a phone screenshot of every
  screen, including menus, settings, win, lose, empty and loading states, and compare
  each with LOOK.md. Name what's off.
- **Clear of AI defaults** (Production): run `ai-defaults.md`. Report failing numbers
  with where they are. Tick only when none fail.
- **Store-page test** (Beta): put the game's best screenshot beside its references (an
  image side by side is fine). Ask: would this sit on a store page next to them without
  looking cheaper? This one is Joe's call: show him the side-by-side and let him tick it.
- **A new player gets through the first session without asking where to tap** (Alpha):
  only Joe can tick it, after watching someone. Help him by listing, from playing it
  yourself, every place a first-time player might stall.
