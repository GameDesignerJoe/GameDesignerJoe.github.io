# Welcome to Second Spring — look

**In one line:** a sun-faded travel poster you can walk into — golden hour held forever,
flat paint, soft machines, nothing in a hurry.

> **The source of truth for numbers is `tuning.js`'s `look:` block**, not this file.
> Joe drives the in-game sliders (Esc → Debug → "tuning sliders", or `?lookui`) at the
> reference hour (`?tl=16.5`), presses **copy settings**, and the recipe goes into
> `tuning.js`. This document says what the look *is* and how to build *to* it. Don't
> transcribe slider values here; they move.

## References

- **`docs/key-art.png` — the north star.** A GPT paintover of a real game screenshot,
  blessed by Joe (Dec 2026). When a change is "done" is judged by standing at the gate
  at 16:30 (`?tl=16.5` is the default now) and comparing against this image. Match it
  before inventing.
- **`docs/key-art-night.png` — the same view at night.** Added by Joe (5 Dec 2026): the gate
  shot after dark. A deep navy sky full of small stars, the clouds as flat slate-violet cut-outs
  with no sunlit band, the land in dark green-grey, shadows still hard-edged, and the only warm
  light the little yellow windows in the town and the homes. The judge for the night, the way
  `key-art.png` is for 16:30.
- **`docs/key-art-noon.png` — the gate at noon.** Added by Joe (5 Dec 2026). The same view in
  full day: a lavender-blue sky warming to peach at the horizon, cream clouds with peach
  undersides, the meadow a flat olive-gold wash, soft violet shadows, the wheel's cabins in
  muted pastels.
- **`docs/key-art-dusk-water.png` — dusk by the lake.** Added by Joe (5 Dec 2026). Not the gate:
  MUSE-8 on the grass by a lake, the homes across the water. Shows how water works in the look:
  flat violet with broken bands of reflected peach sky, no shine or ripple detail. Also the
  near-tree recipe (two-tone trunks, a flat crown cut by the frame) and long violet shadows.
- **`docs/key-art-night-water.png` — the lake at night.** Added by Joe (5 Dec 2026). The dusk lake
  view after dark: a full moon low on the left with a soft halo, its light a broken column of pale
  gold bands across the dark navy water, the rest of the lake slate-violet bands. Clouds are flat
  slate with a lighter moonlit top edge. The homes' windows are the only warm light; the near
  trunks keep their two tones, darker.
- **`docs/key-art-dawn.png` — the gate at dawn.** Added by Joe (5 Dec 2026). Between the night
  and noon pieces: a deep violet sky with the last stars, a pink-orange band low on the
  horizon behind the trees, the land dark green-grey, lit windows still on in the homes.
- **Season: A Letter to the Future** — the feeling Joe is after: painterly calm,
  bicycle-pace melancholy. We take its *mood*, not its painterly texture work — our
  version is flatter, more "postcard resort".
- **The game itself at the gate, 16:30** — once a change lands, it IS the reference for
  everything beside it. New things must sit *in* this painting, not on top of it.

## Palette

The world is lit by a five-colour day palette (`tuning.js` → `look.pal`), so almost
nothing has a fixed on-screen colour. These are the *albedo families* props are painted
in — approximate hexes from the key art, for picking vertex colours:

| Role | Colour | Use |
|---|---|---|
| Cream | `#f0e6c8` | structures: the wheel, the gate, pillars, boards, MUSE-8's hull |
| Deep green | `#2a5234` | trim and lettering on cream: sign frames, caps, plinths |
| Olive-gold | `#aca245` → `#6b7030` | the meadow, trees; greens are always pushed toward gold (never pure green) |
| Salmon / peach | `#e89c7c` | warm shade: cloud undersides, lit dust, dusk faces |
| Violet | `#6b5a8c` | cool shade: cast shadows tint this way, far mountains |
| Poster blacktop | `#1d1f22` | roads: flat, near-black, hard edged, with a thin pale kerb |
| MUSE blue | `#2a6adf` glow | THE accent. Reserved for the drone's lens/trim and collected-site lamps. Nothing else gets to be this blue |
| Signal red | `#ff3b2a` | tiny blinking lamps only — a dot, never a flare |
| Natural wood | `#b07a4a` → `#7a4f2e` | residents' own homes only: the A-frame cabins. Bare timber, never painted. Light boards on the faces, the darker tone for stilts, beams and the deck's edge |
| Window warm | `#ffcf8a` glow | lit windows of homes people lived in. Warm and steady, never blinking; inside, it's what makes a cabin read as a home from across the trees |

**Painted versus bare (5 Dec 2026, Joe).** Everything the Companions built for residents
is painted cream and green. The residents' own homes are the one exception: bare,
natural wood with warm light inside, the kind of A-frame you'd rent for a weekend.
The contrast is the point: wood means a person lived here. Keep wood off Companion
things (signs, posts, the substation, the service side), and keep paint off the cabins
except for small touches of the families above (a green door, a cream window frame).
The same prop recipe applies: flat per-face colours, no wood-grain textures.

UI: gold `#f4e2aa` text/accents on near-black `rgba(10,12,16,.84)` panels, body text
`#e8e2d0`.

## Decisions (5 Dec 2026, Joe)

These settle the questions the Art Direction Comparables doc left open (Google Drive, Beacon › Art Direction). That doc is background reading now, and this file is the art direction.

- **The world looks maintained.** The Companions have kept it up, waiting for the humans to come offline and return to the surface. Nothing cracked, grimy, rusted or overgrown on purpose. Nature can press in at the edges, but every built thing is clean and cared for.
- **One tone, several palettes.** Different sets of things can have their own palette: the Companions' cream and green, the residents' natural wood, the clubs and bands, the service side. Everything shares the same tone and mood: golden hour, flat paint, warm and a little wistful.
- **No colour arc.** The world isn't greyed out at the start and filled in as songs come back. That is too abstract. The look is the same from the first minute to the last.
- **No outlines**, not even on the big landmarks. Silhouette, colour and the haze do the job.

## Light (this is the style)

- **Two-value lighting.** Every surface is either *in light* or *in shadow* — one hard
  line, no gradient between. The line's position, the shadow's depth, and its violet
  tint are tuning values. If a new thing shades smoothly, it's wrong.
- **One hour.** The game currently boots with the clock pinned at 16:30 — the key art's
  hour. Everything is judged there first, other hours second.
- **Shadows are a colour, not a darkness.** They cool toward violet (`shadowTint`).
- **Distance is paint.** Fog + the "poster band" melt the far field into the horizon
  colour; the ground flattens into one olive-gold wash (`farFlat`, `gDetail`). Detail
  belongs near the camera (`nearDark` ring), flatness far away.
- **Distance has its own colour.** Near haze is the horizon's peach; from about 260 m things
  fade to a blue-violet (`distTint`), so mountains stand out against the sky.
- **Cast shadows are violet and hard.** The gate throws an exact shadow (`gateShadow`); the
  shaded side of built things leans violet (`builtViolet`).
- **Foreground grass is a few big blades, each gold or green** (`foreBlades`, `bladeTwo`). The two-tone stops about 16 m out (`bladeTwoReach`): past that the field is one calm wash, and depth there comes from movement, not from detail.
- **Built things are warm cream in the sun, never white** (`builtLight`, `builtWarm`), with a brighter sunward face (`builtHi`) and a darker, olive foot where they meet the grass (`builtFoot`).
- **Water is rippled and reflects the sky, leaned a little toward violet, with one path of light to the sun or moon that the ripples break up**: never drawn strokes, never drifting blobs (`waterPaint` 0, `waterTint`, `waterHue`, `waterBeam`, `waterFollow`). References: Joe's lake postcards, and `docs/key-art-dusk-water.png` for colour.
- **The sky climbs in flat bands, not a smooth blend** (`skyBands`).
- **Cast shadows are one soft violet on any ground**, and no wider than the thing that throws them (`castCol`, `castLen`).
  Never in the lane between the camera and MUSE-8.
- **No god rays, no bloom flares.** Pulled on purpose (Dec 2026). Lights in the world
  are small dots that blink; they never grow with distance or beam into the sky.

## Props — how to build anything new (READ THIS BEFORE MODELLING)

The style lives or dies here. Whether built in code (`GB` + `box/cyl/strut` + `flat()`)
or in Blender and dropped in as a GLB, every prop follows the same recipe:

1. **Flat colours, no textures.** Vertex colours (or per-face material colours in
   Blender), 2–4 colours per prop, all from the palette families above. No UV textures,
   no gradients painted into the mesh, no baked lighting or AO — the game's `lit()`
   does ALL shading, and baked shading fights the two-value light.
2. **Matte, always.** glTF defaults to metallic; set `metallicFactor 0`,
   `roughnessFactor ~.9` (the in-repo generators patch this — copy that). Nothing in
   Second Spring is shiny except MUSE-8's lens.
3. **Chunky beats fine.** The two-value light needs surfaces big enough to split into
   a lit side and a shadow side. Thick rims, fat spokes, big boxy cabins (the ferris
   wheel had to be rebuilt chunkier for exactly this). A member thinner than ~0.5 m
   reads as noise, not structure.
4. **Silhouette first.** Props are seen from 50–400 m across a flat field. If a detail
   doesn't change the outline or add a colour block, it's wasted triangles.
5. **Budgets:** landmark ≤ 15k tris, ordinary prop ≤ 3k. Smooth-shade organic lumps
   (tree crowns), flat-shade built things — visible facets on structures are fine and
   on-style; visible *triangles* on something meant to be smooth (MUSE's ball) are not.
6. **GLB pipeline:** Y-up, origin at ground centre, facing **−Y in Blender** (= +Z in
   game). One mesh preferred. Drop the file in `assets/` — the loader computes normals
   if they're missing and merges it like any landmark. Same filename = drop-in swap
   (`muse8_test.glb`, `second_spring_gate.glb`).
7. **In-code builders: respect the rnd() stream.** Geometry builders draw from the
   map's seeded random stream. Adding or removing a `rnd()` call moves every tree on
   the map. Use fixed constants, `jitterH()`, or a private hash (see `grassLayer`'s
   headroom fill) for new variation.

## Getting pictures that match (ChatGPT image prompt)

Attach `docs/key-art.png` as the style reference and change only the Subject line. For a model sheet to build from in Blender, add the last line.

```
Create a 16:9 illustration in exactly the style of the attached key art for the game Welcome to Second Spring.
Subject: [what you want].
Style: a sun-faded 1960s national-park travel poster you could walk into. Flat painted shapes, no outlines, no textures, no brush grain, nothing photoreal. Chunky, simple forms with clean silhouettes, like low-poly shapes painted flat. Everything matte.
Light: golden hour, about 4:30 in the afternoon. Two-value lighting only: every surface is either in warm light or in shadow, with one hard edge between them and no soft gradient. Shadows are a cool violet colour, not darkness, and fall long across the ground.
Sky: soft lilac-mauve at the top, fading to warm peach and salmon at the horizon. A few long, low clouds with flat undersides and long sharp points at each end, cream on top where the sun catches them, salmon underneath.
Land: an olive-gold meadow, with greens always pushed toward gold, never pure green. Tall pointed grass blades in the foreground with a few small orange leaf flecks. A line of round, simple trees on short trunks in the middle distance. Layered blue-violet mountains with soft snowcaps far back, melting into the haze at the horizon.
Built things: cream-painted structures with deep-green trim and a few pastel touches (salmon, butter yellow, sage). Tidy, paired, a little too perfect, cared for, and nobody around.
Palette: cream #f0e6c8, deep green #2a5234, olive-gold #aca245 to #6b7030, salmon and peach #e89c7c, violet shadow #6b5a8c, near-black road #1d1f22. Blue (#2a6adf) only ever on MUSE-8, the drone.
Mood: calm, warm and a little wistful. A cheerful place, beautifully lit, with no one in it.
Avoid: people, words other than painted signs, outlines, lens flare, god rays, bloom, glossy or metallic surfaces, realistic fluffy clouds, neon greens, grime, cracks or decay.
(For a model sheet:) Show it alone on a plain cream background in front, side, back and three-quarter views, same light, same palette.
```

For a resident's cabin, swap the Built things line for: "a steep A-frame cabin in bare natural wood on stilts, warm light glowing in the big front window, a green door".

## Sky and clouds

Clouds are **hand-painted canvas cut-outs** on billboards, built to the key art's
anatomy: one billowing mass (never a row of balls) whose top is a few broad, shallow
swells climbing to a crest near one end; a level underside; both ends run out to long
sharp points; a broad cream band along the whole top where the sun catches it, flat
salmon below; a thin sliver or two trailing underneath. Long and low (4:1). They take
the horizon colour, hold still when the clock is pinned, and are drawn at the very back
of the picture so the land always covers them. Never volumetric,
never white-fluffy, never clipped straight at an edge.

## UI

- Monospace, uppercase, letter-spaced labels; gold on near-black; thin 1px gold-tinted
  borders; square corners.
- Panels size themselves to their content — **never a box Joe has to resize, never a
  visible scrollbar** (his standing rule). Long panels fold into sections instead.
- Menus back out one level at a time (Esc / backdrop click); clicks on dead space
  inside a panel do nothing.
- Subtitles: italic serif on a dark strip with a gold tick — the one deliberately
  bookish voice in the UI.

## Words

- MUSE-8 is a Companion; posted notes are written Companion-to-Companion (warm,
  observant, a little formal — never jokey mascot-speak).
- Signage is painted: "WELCOME TO SECOND SPRING — *a place to begin again*" sets the
  register. Title case for place names, lowercase for asides.

## Not this (from `.claude/skills/look/ai-defaults.md`, by number)

- **3** generic gradients (the sky earns its gradient; UI never does) · **6/7** rounded
  cards with soft shadows everywhere · **11** emoji as icons · **12** stock icon sets ·
  **17** confetti.
- 3D-specific: no textures, no PBR shine, no realistic clouds, no god rays, no pure
  `#00ff00`-family greens, no light that grows with distance, no smooth three-point
  shading. When in doubt: would it print on a 1960s national-park poster?

---
*Status (5 Dec 2026): the decisions above are settled. Being tuned — Joe is converging the game on `docs/key-art.png` recipe by
recipe. This doc describes the system; `tuning.js` holds today's values. Still open:
grass may get a rethink, clouds judged close but not 1:1.*
