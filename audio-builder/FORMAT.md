# The sound list: `<game>/audio/audio.json`

One file per game says every sound the game needs: what to ask ElevenLabs for, what triggers it in the game,
which file plays, and how loud. Claude writes it (the `audio-pass` skill); the Audio Builder
(`/audio-builder/`) makes the files and balances them; the game's `sound.js` plays them by id.

```json
{
  "schema": 1,
  "game": "Doomsday",
  "folder": "doomsday",
  "about": "What the game sounds like, in a sentence or two (for whoever writes or rewrites prompts).",
  "suffix": {
    "sfx": "single isolated sound effect, close and clean, no music, no voices",
    "ui": "short clean interface sound for a mobile game, no music, no voices",
    "amb": "continuous ambience, close detail, no music, no melody, no voices",
    "music": "instrumental"
  },
  "mix": {
    "master": 1,
    "buses": { "music": 0.6, "sfx": 1, "amb": 0.6, "ui": 0.7, "vo": 1 },
    "duck": { "music": -10, "amb": -6 },
    "lowcut": { "amb": 120 }
  },
  "voices": { "announcer": { "voice_id": "", "name": "", "model": "eleven_multilingual_v2" } },
  "sounds": [
    {
      "id": "ui.tap",
      "kind": "ui",
      "prompt": "soft rubbery click of a chunky plastic button",
      "seconds": 0.5,
      "loop": false,
      "variants": 2,
      "trigger": "Any button press in the menus and panels",
      "hook": "index.html: the click listener on buttons",
      "files": ["ui.tap-1.ogg", "ui.tap-2.ogg"],
      "gain": 0,
      "norm": -2.4,
      "made": "2026-12-29T09:14"
    },
    { "id": "vo.alert", "kind": "vo", "voice": "announcer", "text": "This is not a test.", "trigger": "...", "files": [] }
  ]
}
```

## Fields

**Per sound**

| Field | What it is |
|---|---|
| `id` | What the code calls: `Sound.play('ui.tap')`. Lowercase, dots for groups (`ui.`, `sfx.`, `amb.`, `music.`, `vo.`, `sting.`). Never change an id once the game uses it. |
| `kind` | `ui`, `sfx`, `amb` (ambience loops), `music`, or `vo` (voice). Decides the channel it plays through, the ElevenLabs endpoint, and the loudness it is evened to. |
| `prompt` | What to ask ElevenLabs for (not `vo`). The kind's `suffix` is added to the end. Name what you would hear close up; avoid "wind", "distant", "far away", "deep", "spacious": they come out as a low rumble. |
| `suffix` | Optional. Replaces the kind's suffix for this one sound, e.g. `short musical sting, no voices` for stings, which are `sfx` but musical. |
| `seconds` | Length to make: 0.5-30 for ui/sfx/amb, 3-600 for music. Blank: ElevenLabs decides. |
| `loop` | `true` for anything that repeats (ambience, music, engine hums). |
| `variants` | How many versions to make. The game picks one at random each time, so repeated sounds (footsteps, taps) don't sound copied. Default 1. |
| `voice`, `text` | `vo` only: a key in `voices`, and the line to say. |
| `trigger` | In plain words, when the game plays it. This is what the Audio Builder shows, and what Claude reads to wire it up. |
| `hook` | Where in the code it is called (file and function). Empty means not wired yet. |
| `files` | The files in `<game>/audio/`, written by the builder. Empty means not made yet (the game stays silent for it). |
| `gain` | Your fine-tune in dB, from the builder's mixer. 0 is as made; -6 is about half as loud. |
| `norm` | Written by the builder: the dB that brings this sound to its kind's standard loudness. Don't edit by hand. |
| `jitter` | Optional: random pitch change per play (0.04 = 4%). ui and sfx default to 0.04. |
| `gap` | Optional: milliseconds before the same sound can play again (default 60). |
| `made`, `model` | Written by the builder. |

**Mix** (the builder's mixer writes these)

- `buses`: the volume of each channel: music, sfx, amb, ui, vo (0-1).
- `duck`: how far music and ambience drop (dB) while a voice line plays.
- `lowcut`: Hz cut from a channel (ambience at 120 Hz takes out the rumble that reads as traffic).

## What balance means here

1. **Evening:** every sound is brought to a standard loudness for its kind when it is made (`norm`), so a
   click is never louder than an explosion just because ElevenLabs made it hot.
2. **Channels:** music, effects, ambience, interface and voice each have one volume (`mix.buses`).
3. **Fine-tune:** each sound has its own `gain` on top.
4. **Ducking:** voice pushes music and ambience down while it plays.

Players get their own volume per channel on top of all of this (`Sound.setVolume`), saved on their device.

## Files

`<game>/audio/<id>.ogg` (or `<id>-1.ogg`, `<id>-2.ogg` for variants). Ogg Opus at 64 kbps from ElevenLabs
(`opus_48000_64`); music is MP3 (`mp3_44100_128`). The builder replaces a file in place when you keep a new take,
so the game's code never changes.
