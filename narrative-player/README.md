# Narrative Player (working title)

An incubation idea. Nothing is built yet. This is the write-up.

## The goal

Get game writers to see, and potentially hear, how their writing will play in their
game.

## The idea

A conversation player for game writers that reads a CSV file. You give it characters,
portraits and backgrounds, and it plays your dialogue back as conversation scenes.

It is in the spirit of the Ship Life conversation player, but follows a much simpler
format.

Anyone can open it in a browser, load their own CSV, and watch their conversations
play out. Nothing to install.

## Who it's for

Writers and narrative designers who want to see and hear their dialogue the way it
will feel in their game, before it is in the game.

## What it does

### Load and play

- Load a CSV file from the browser.
- See every conversation in the file as a list, and trigger any one of them.
- Play a conversation as a scene: background, characters, dialogue box.

### Use your own CSV as it is

- The writer doesn't reformat their file for us. We read theirs, show its column
  names, and they say which column is the conversation, which is the speaker and
  which is the line.
- Every other column in their file is ignored unless they point one at an optional
  setting (expression, background, branching and so on).

Ideas for making this smooth (suggestions):

- Guess the three columns from the header names and show the guess, so most
  writers only have to press OK.
- Show the first few rows as they'll be read, so a wrong pick is obvious at once.
- Remember the picks for that file's layout, so it is asked once and not on every
  load.
- If a file has no conversation column, treat the whole file as one conversation.

### Branching and choices

- Multiple choice: the player is offered options and picks one.
- Branching: a choice (or a line) can send the conversation somewhere else.

### Cast list

- A cast list that shows each name and gives that name a portrait.
- Characters, portraits and backgrounds are things the writer supplies.

### Voice

- Read lines aloud with the free text-to-speech that comes with the computer. It's
  bad, but it's free and it's already there.
- Would be nice to find another free option that streams as well.

### Make it look like your game

- Pick a UI style that sits closer to what you're actually making.
- Maybe customize color and font.
- Set the width of the dialogue box, so you can see how your lines really fit the
  box in your game.
- Portrait options:
  - no portrait
  - a portrait in the dialogue UI
  - a large character portrait, like Hades
- Optional rich text markup: bold, italics and so on.

### Expressive text

Like the recent expressive text prototype:

- Set the speed of individual lines.
- Set how each line is spelled out.
- Choose whether there is a sound as the text appears, and which kind: typing, pen
  writing, and so on.

## The CSV: a first sketch

Simple is the rule. Only three things are needed: conversation, speaker and line.
The writer picks which of their own columns those are, so the names below are what
each column is for, not headers they have to use. Everything after the first three
is optional.

| Column | What it's for | Needed? |
|---|---|---|
| `conversation` | Which conversation this row belongs to | Yes |
| `speaker` | Who says it. Matches a name on the cast list | Yes |
| `line` | The text | Yes |
| `id` | A label for this row, so other rows can jump to it | Only for branching |
| `goto` | Jump to this `id` after the line. Blank means carry on to the next row | Only for branching |
| `choice` | Marks the row as an option. Rows marked `choice` in a run are shown together as buttons | Only for choices |
| `expression` | Which portrait to use (happy, angry) | Optional |
| `background` | Change the background from this row on | Optional |
| `speed`, `reveal`, `sound` | Expressive text settings for this one line | Optional |

A choice is just a row whose `speaker` is the player, marked `choice`, with a `goto`
saying where that option leads. No scripting language, no node editor.

This is a draft to react to, not a decision.

## More feature ideas

Suggestions, not yet agreed. Roughly in order of how much they'd matter to a writer.

**Does my line fit?**
- A warning on any line that overflows the box or runs past a set number of lines.
  This is the one thing a spreadsheet can't tell a writer.
- A list of every line that doesn't fit, across the whole file.
- Preview at different screen sizes (phone, handheld, TV) with the box scaled to match.

**Reading it back**
- Click to advance or auto-advance, with rewind, skip, and jump to any line.
- Word count, line count and a rough spoken length for each conversation.
- Reload the CSV with one press and land back on the same line, so write, check,
  fix, check is fast.
- Read straight from a published Google Sheet link, so there's no export step.

**Branching**
- A simple map of a conversation's branches, showing where each choice leads.
- Flags for dead ends, rows nothing leads to, and `goto`s that point nowhere.
- A "play every path" mode so no branch goes unread.

**Characters**
- Expressions: more than one portrait per character, picked per line.
- A voice per character (pitch and speed of the built-in voice, at least).
- A text color or name-plate color per character.
- Speaker on the left or right, and more than one character on screen.
- Play a recorded audio file for a line when the writer has one, in place of the
  computer voice.

**Text effects**
- Inline tags inside a line: a pause, a shake, a wave, a color, a change of speed
  halfway through.

**Styles**
- Ready-made styles to start from: visual novel, classic RPG box, big portrait,
  subtitle only, speech bubble.
- Save a style as a small file and send it to a teammate, so a whole writing team
  previews in the same look.

**Review**
- Flag a line while watching and leave a short note, then export the list of flags.
- Record a scene as a video to drop into a review or a pitch.

**Translation**
- Extra columns for other languages and a switch between them, to see where longer
  translations break the box.

**Trust**
- Everything runs in the writer's browser. The script and images never leave their
  machine. For anyone writing on an unannounced game, this is the feature that lets
  them use it at all, and it should be said loudly on the front page.
- A sample CSV and a template to download, and plain-English messages when a row is
  wrong.

## The whole pipeline: written word to watching it play

The steps a writer goes through, and what the tool should do at each one beyond
loading and playing.

### Before the CSV: writing

- Paste plain script text ("MAYA: We're late.") and have it read as a conversation.
  Many writers draft in a doc, not a sheet.
- Open Excel files and Google Sheets directly, not only CSV.

### Play with zero art

- Most writers won't have portraits or backgrounds on day one. Every speaker gets
  an automatic stand-in (a colored silhouette with their name), and there are a few
  built-in backgrounds.
- A bare CSV should play as a scene in under a minute. Real art replaces the
  stand-ins as it turns up.

### Between text and screen: staging

- Rows that aren't dialogue: narration, a pause, a character entering or leaving, a
  fade, a sound or music cue. This is much of what makes it feel like a JRPG scene
  and not a slideshow.
- Stand-in words like {playerName} that fill in at play time.

### Fix it where you see it

- Watching is when a writer spots the bad line. Let them edit it right there in the
  dialogue box.
- Save the changes back out as their CSV, with the same columns it came in with.
  Without this, every fix means going back to the spreadsheet and reloading.

### Checking

- Catch speaker names that aren't on the cast list ("Maya" vs "Mya"), the most
  common spreadsheet slip.
- Load an older and a newer version of the file and play only the lines that
  changed.

### After watching: handing it on

- Save everything (cast, art, style, column picks) as one project file, so
  reopening is one click and a teammate gets the same setup.
- Export a scene as a single file someone else can open and watch, with no account
  and no CSV. This is how a writer shows a director.
- Export a recording script per character for voice actors, with line numbers.
- Export in a shape the game's engine can take, so the previewed text is the text
  that ships. This one changes what the tool is: it stops being a preview and
  becomes part of a studio's pipeline. A bigger product and a stronger reason to
  pay, so a later question.

## Charging for it

Joe may want his own domain for this and to charge for access behind a username and
password. How that should work:

### What has to change from the plain GitHub version

- **GitHub Pages can't lock a page.** Everything on it is public, and so is the code
  in the repo. A password box built into the page is only a curtain: anyone can read
  the files behind it.
- So a paid version can't live in this repo. It needs **a private repo** and **a
  host that can check a login before it hands over the page**.
- The tool itself stays the same. It still runs entirely in the browser, so there
  is no server holding anyone's scripts and almost nothing to run or pay for besides
  the login and the checkout.

### The pieces

1. **A domain.** Bought from a registrar, pointed at the host. A small yearly cost.
2. **A host for the private version.** A static-site host that deploys from the
   private repo, the same push-to-publish feel as now.
3. **Accounts and payment, bought not built.** A membership service that does sign
   up, log in, forgotten passwords, the checkout and the "is this person paid up"
   check in one. Joe should not write or store passwords himself, ever.
4. **A seller of record.** Pick a payment route where the service is the official
   seller and handles sales tax and VAT in each country. Selling software to
   strangers worldwide makes this matter early.
5. **The basics a paid site needs.** Terms, a privacy note, a refund line, a
   support email.

### How it would feel to a writer

1. They land on the public page: what it is, a demo conversation playing, the price.
2. They try the free version with their own CSV.
3. They pay, which makes their account.
4. They log in on the domain and get the full tool. Their login works on any
   machine.

### What to charge for

Keep a free version. Writers need to see their own lines playing before they'll pay,
and a free player is the best advert.

- **Free:** load a CSV, play conversations, the default look, the built-in voice.
- **Paid:** matching your own game (styles, fonts, box width, portrait modes),
  expressive text, branching tools, the fit warnings, screen-size preview, saved and
  shared styles, video export.

Pricing shape to decide later: a one-time price is the easiest sell to an individual
writer; a yearly price suits a tool that keeps growing; a team price (one payment,
several seats, shared styles) is where a studio would pay.

### Do it in steps

1. **Free on GitHub.** Build it, use it, get writers using it. Add the feedback
   button.
2. **Test whether anyone pays, cheaply.** Put it on itch.io as pay-what-you-want or
   with a small price. No domain, no accounts, nothing to build. This is already a
   step on the dev plan.
3. **Only then the domain and logins.** Move the full version to the private repo
   and the paid host, and leave the free version where it is, pointing at it.

### Honest catches

- Once the code has been public, it has been public. If this is likely to be sold,
  the paid features should be written in the private repo from the start and never
  pushed here.
- Anything that runs in a browser can be copied by someone determined, login or
  not. The login keeps honest people honest. That is normal and fine for a tool at
  this price.
- A better voice than the built-in one almost always costs money per line read. If
  that becomes a paid feature, it is the one part with a real running cost, and the
  price has to cover it.
- Which host, which membership service and what they cost should be checked at the
  time, since those change. And the terms, privacy and tax side is worth a check
  with someone qualified before taking money.

## Still to figure out

- A name. It will want one that works as a domain.
- The razor: the one line that says why this is cool.
- Whether the CSV sketch above is right.
- How images get in when the files are on the writer's machine (pick a folder, drag
  them in, or links).
- Which free voice option, if any, beats the built-in one.
- Free versus paid: where the line sits. A first pass is in `features.csv` (open
  `features.html` to see it laid out). Change a feature's `tier` cell to move it, or its `stage` cell
  (mvp, release, future) to change when it's built.
