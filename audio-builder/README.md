# Audio Builder

https://gamedesignerjoe.github.io/audio-builder/

Makes and balances the sounds for any game in this repo.

1. **Claude writes the list.** Ask for an "audio pass" on a game. Claude writes `<game>/audio/audio.json`
   (every sound, its ElevenLabs prompt and what triggers it), copies `sound.js` into the game and wires every
   sound to its trigger. Sounds without files are silent, so the game works before any audio exists.
2. **You press one button.** Open the builder, pick the game, press **Put sounds in now**. It makes every
   missing sound with ElevenLabs, evens their loudness, and pushes the files and the updated list to the game's
   `audio/` folder in one commit. The site updates a minute or two later.
3. **Come back any time.** Play any sound, change its prompt, make new takes, keep the one you like (saved
   straight to GitHub), set each sound's level, and balance the channels in **Mix**.

## Keys (once per browser)

Press **keys**:
- **ElevenLabs**: your API key.
- **GitHub**: a fine-grained token. On GitHub: Settings > Developer settings > Fine-grained tokens > Generate.
  Repository access: only `GameDesignerJoe.github.io`. Permissions: **Contents: Read and write**. Nothing else.

Both stay in this browser's storage and are never written to the repo.

## Files

- `index.html`: the builder
- `sound.js`: the player each game copies (its own version number; the builder warns when a game's copy is old)
- `FORMAT.md`: the `audio.json` format, and what the balance settings mean
- `LOOK.md`: how the builder looks
- `.claude/skills/audio-pass/`: how Claude writes a list and wires a game
