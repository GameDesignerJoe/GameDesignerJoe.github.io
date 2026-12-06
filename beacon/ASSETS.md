# Welcome to Second Spring: asset list

Everything in the world that should become a Blender model, in the order to build it.
Every model is built to `LOOK.md`'s prop recipe: flat colours from the palette families,
matte, chunky, silhouette first, Y-up, origin at ground centre, facing −Y in Blender,
one mesh, `.glb` into `assets/`. Judge each one in the game at the gate at 16:30
(`?tl=16.5`) against `docs/key-art.png`, not just in Blender.

**Status:** ✅ in the game · 🔨 being built · ⬜ not started (still built in code) · ♻️ needs a redo · 💭 idea, not designed yet

**What's made and what isn't.** Every row carries exactly one of those marks, and the mark is the truth: ✅ means its
`.glb` is in `assets/` and the game loads it; ⬜ means the game still builds it in code (or it doesn't exist yet).
To check, run `python tools/assets_status.py` from `beacon/`. It lists everything still to make, in order, and
flags any row whose mark doesn't match the files (a ✅ whose `.glb` is missing, or a `.glb` in `assets/` that no row
names). When a model ships, tick its row here in the same push. When the game gains a new thing built in code, add a
⬜ row for it to section 5.

## Done

| Asset | File | Notes |
|---|---|---|
| MUSE-8 | `muse8.glb` | The hero. ✅ 0.114.0, rebuilt to the turnaround drawing: `tools/blender/muse8.py` (38.9k tris, one mesh, 15 materials). The hull is a real shell over a dark core, so the panel seams, vents and glow slots are cut through it; a raised belt with slots and a vent; the big lens with a bronze bezel and domed glass in front; on the back a flat, matte taupe hatch with a rim, a ring line and three spokes from a hub, so the back never reads as a face. Its eye moves: the pupil (`MUSE8_pupil`) and two lids (`MUSE8_lidU`, `MUSE8_lidL`) are their own nodes, pivoting on the glass, so the game blinks him and has him glance about (`museEyeTick`). Two sets of lights (`GlowBlue`, `GlowBlue2`) the game can colour with `museGlow()`. A faint painted wear comes from the game's shader (Look > MUSE-8 wear). `?oldmuse` shows the first one (`muse8_test.glb`). |
| Arrival gate | `second_spring_gate.glb` | ✅ 0.120.1, slimmed: `tools/blender/gate.py` (8k tris, 844 KB; was 78k and 3.3 MB). The original is kept as `tools/blender/src/second_spring_gate_source.glb`; the script welds it, merges flat same-colour faces and collapses the green lettering and trim, leaving the cream and the colour border alone. Looks the same up close. The tagline is set again upright in Gill Sans, bigger and lifted clear of the lower trim (0.120.1). |
| The Kiss | `kiss.glb` | ✅ 0.116.0, rebuilt to Joe's cubist reference: `tools/blender/kiss.py` (1.6k tris). One block from the hips down, meeting the plinth whole (no legs or feet), hips about halfway up, lean rather than bulbous; his head bowed to hers, his arms round her back, hers round his neck. Sharp cuts, soft stone: one metaball form, reduced to about 900 triangles, then near-flat neighbours merged into big planes; each corner's normal is bent a third of the way toward its neighbours so the light rolls softly across the cuts. A low cream plinth (1.5 m, a green band and plaque) on a concrete step. The first Kiss is kept as `tools/blender/src/kiss_source.glb` (`?oldkiss`). |

## 1. Scenery repeated thousands of times (do first)

These cover most of the screen, so one model changes the whole map. They are drawn as
instances, tinted per biome by the instance colour, so **paint them in light, near-neutral
colours**: the `BIO` table multiplies them toward olive, gold, blue-green or autumn.
Each needs a **near** version and a **far low-detail** version (the game swaps between
them already). Loader: `TREE_GLB` at the top of the script, swapped in by `glbTree()` where
the trees are scattered. The GLB's vertex colours become `aCol` and sway is worked out from
height. The in-code trees are still built either way, because building them draws `rnd()`
and the map must not move. Each asset's Blender source lives in `tools/blender/`.

| # | Asset | Replaces | Count | Budget (near / far) | Status |
|---|---|---|---|---|---|
| 1 | Broadleaf tree: round lumpy crown on a short trunk, as in the key art | `broadleafGeo` / `broadleafLow` | thousands | 492 / 126 tris (the in-code one was ~420 / 108) | ✅ 0.68.0. Second pass: bigger and lopsided after Joe's first look ("a person standing with their arms at their side"). `broadleaf.glb` / `broadleaf_low.glb`, built by `tools/blender/broadleaf.py`. `?oldtrees` shows the old ones |
| 2 | Conifer: ragged tiers | `coniferGeo` / `coniferLow` | thousands (belts are 15,000/km²) | 132 / 46 tris (the in-code one was ~96 / 46) | ✅ 0.71.0. `conifer.glb` / `conifer_low.glb`, built by `tools/blender/conifer.py`: five off-centre tiers, ragged drooping skirts, a leaning tip, tier colours that don't step dark to light. `?oldtrees` shows the old ones |
| 3 | Boulder: a few big flat planes, as in the key art | `rockGeo` | `rockCount` | 30 tris (one version; rocks have no far model) | ✅ 0.73.0. `boulder.glb`, built by `tools/blender/boulder.py`: low, wide slab, broad tilted top, a shoulder ring so each side is two planes; colour by facet (light top, mid sides, two darker). With it loaded, rocks only tilt a little instead of tumbling any way up. `?oldtrees` swaps back to the old rock too |
| 4 | Birch: tall, thin, pale (the birch and aspen leaves) | broadleaf tinted tall | thousands | 450 / 98 tris | ✅ 0.75.0. Two colourways, `birch` (fresh yellow-green) and `aspen` (gold), each `.glb` + `_low.glb`, built by `tools/blender/birch.py`: white banded trunk, narrow upright lopsided crown. They carry their own colour and height, so the game takes the biome's tint and 1.7x stretch back off those trees (a tint turned white bark orange) |

## 2. Places repeated across the map

Built once, placed many times. Budget ≤ 3k tris each unless noted. Everything made for
people is at `humanScale: 2`.

| # | Asset | Count | What it is | Status |
|---|---|---|---|---|
| 5 | Notice post with lamp | 34 | Post, pinned note, small double-flash lamp. The thing you steer to. | ✅ 0.76.0. `notice_post.glb` (100 tris), built by `tools/blender/notice_post.py`: two green posts, a cream frame round a deep-green board so the paper pops, a gable roof, a lamp housing under the glow. The paper and glow stay in code, in the same places. Notes left by a person sit on a bench instead; the bench is still the in-code one |
| 6 | Nest | 24 | A pod for two: pillows, glasses, candles, a speaker | ✅ 0.77.0. `nest.glb` (346 tris), built by `tools/blender/nest.py`: a squashed cream dome with a warm inside and deep-green trim on the doorway, a green base ring, a salmon cushion, plump pillows, two glasses, three candles, a speaker with a grille. Same opening and layout as the old pod; merged into the one nest mesh. `?oldtrees` shows the old one |
| 7 | Radio mast | 10 | Hilltop lattice. Keep it chunky (no member under ~0.5 m); one red blink lamp. Joe: more to it, a second dish and a small shack a person could go into ("an outhouse with a pole and some radio equipment") | ✅ 0.78.0, z-fighting legs fixed in 0.86.0. `mast.glb` (1,468 tris), built by `tools/blender/mast.py`: three-legged lattice banded cream and green, panel antennas, a dish halfway up, a lamp box under the red blink; an outhouse-sized shack (salmon door, green lean-to roof, yagi pole), a bigger dish on a stand, two cabinets, a cable drum, a cable tray. Stands upright and turns its door down the dirt spur; the shack, dish and cabinets are solid. `?oldtrees` shows the old one |
| 8 | Club | 9 | Was a broken venue wall the poster is pasted on. Joe: four walls and a roof, room for about 15 people, a little raised bandstand in one corner, a small bar in the other | ✅ 0.79.0. `club.glb` (1,216 tris), built by `tools/blender/club.py`: a flat-roofed cream venue, 11 x 10 m, green parapet coping and plinth, an open doorway with a canopy and a salmon sign box, side windows, a warm inside; a raised salmon stage back-left (speakers, mic, drums), a green-topped L bar back-right (bottle shelf, three stools). The poster and its glow stay where they were, on the front wall left of the door. Trees and rocks inside its footprint are taken out after they're drawn (the map doesn't move); the walls are solid, the doorway open. `?oldtrees` shows the old wall |
| 9 | Resident pod (a residents' quarter) | 6 | Domes; a lead hook by every door | ✅ 0.80.0. `pod.glb` (616 tris), built by `tools/blender/pod.py`: one cream dome home with a green base ring, an arched porch with a green door (cream porthole), two portholes, a vent on top, and a green hook post with a salmon lead hanging on it. Six per quarter in the old arc, doors to the lamp; also the three domes of the pods by the lake, sized as before. The lamp and the bed left out to air stay in code. `?oldtrees` shows the old domes |
| 10 | Observation hide | 6 | A screened hut on stilts | ✅ 0.81.0. `hide.glb` (924 tris), built by `tools/blender/hide.py`: four X-braced cream stilts, olive walls with a cream-framed watching slit, a deep-green roof with a fringe of olive-gold reeds, inside a console with a screen left on, a scope and a bench; at the back the lift (cream rails, a salmon car, a call button) instead of stairs. Same plan as the old one, so its colliders and the keepers' log inside still fit. `?oldtrees` shows the old hide |
| 11 | Fingerpost and "You are here" board | every 430 m | Painted cream and green, lettering stays in code | ✅ 0.83.0. Three models, built by `tools/blender/fingerpost.py`: `finger_post.glb` (80 tris: cream post, green bands, ball finial, footing), `finger_arm.glb` (40 tris: a pointed deep-green board with a cream face; one per destination, turned to point at it, the code's lettering on both faces now), `board.glb` (184 tris: cream posts, a cream frame round the deep-green back, a ledge, a green gable roof; the hand-drawn map is still the game's canvas). `?oldtrees` shows the old signs |
| 12 | Snack stop / feeder | 3 | Dispenser plus the exercise bike nobody rode | ✅ 0.86.0. `snack.glb` (608 tris), built by `tools/blender/snack.py`: a cream feeder with a hopper (kibble showing through a green-framed window), a green lid, a dark screen, one big salmon button, a chute into a green bowl on the ground; beside it a green exercise bike with a dark flywheel, a towel still folded on the bars, grass growing up through it. Same layout and colliders. `?oldtrees` shows the old one |
| 13 | Exercise yard | 3 | Fenced grass, a human-height fountain, one ball | ✅ 0.93.0. `yard.glb` (2,076 tris), built by `tools/blender/yard.py`: cream posts with green caps and rails, a cream-and-green gate left open into the yard (taller gate posts, a gravel apron), a concrete drinking fountain at person height (cream bowl, green spout, salmon button), one salmon ball, a green bench facing in, a treadmill with grass growing through the belt. Same plan and fountain collider as the old yard. `?oldtrees` shows the old one |
| 14 | Video house | 3 | A house in a thicket with every light on | ✅ 0.95.0. `house.glb` (1,964 tris), built by `tools/blender/house.py`: a cream cottage with a deep-green roof, a cream ridge cap and a concrete chimney, every window lit (green frames, window boxes of salmon and cream flowers), the front open under a lintel between two wall stubs, a porch lamp, a concrete plinth and step; inside the table the tablet sits on, a salmon armchair, a rug, a standard lamp, a cupboard; olive bushes pressed round it. World size, same plan as the old house, so the tablet, the glows, the room lights and the phone line (it lands on a little post on the ridge) all fit; the wall stubs are solid. `?oldtrees` shows the old one |
| 15 | Walk stop | 2 | A shelter with one post to wait at | ✅ 0.99.0. `stop.glb` (684 tris), built by `tools/blender/stop.py`: a cream back wall framed in deep green, a green roof high at the front with a cream fascia, a green bench, a timetable and a little map on the wall, a stop flag on a pole, a bin; and the post to wait at: green, a cream hook with a salmon lead left on it, a water bowl at its foot. Same plan and colliders as the old stop. `?oldtrees` shows the old one |

## 3. Landmarks (one each, ≤ 15k tris)

| # | Asset | What it is | Status |
|---|---|---|---|
| 16 | Big wheel | In the key art, at left: cream frame, fat spokes, boxy pastel cabins | ✅ 0.100.0. `wheel.glb` (3,216 tris), built by `tools/blender/wheel.py`: thick cream rims and a cream inner ring, twelve fat spokes a side, a salmon hub on a green axle, cream A-frame legs with green braces; fifteen big boxy cabins (yellow, sage, salmon, peach) with cream roofs and skirts riding on the rim, three missing with just their brackets left; a platform with green steps and a ticket booth. Same size, plan and colliders as the old wheel. `?oldtrees` shows the old one |
| 17 | The Hall | A stand-in now. In the key art: cream building with a small tower, behind the gate | ✅ 0.102.0. `hall.glb` (1,062 tris), built by `tools/blender/hall.py`: a cream gabled hall with salmon roofs and green ridge caps, a wing either side, a tower over the left wing with a salmon spire, belfry openings and a clock at ten to two; the whole front wall dark glass behind cream mullions, green doors, a round green window in the gable, a porch on seven columns with steps down to the forecourt. Only the building: the food trucks, tables and bunting stay in code (the village kit, #20). Same plan and colliders as the old hall. `?oldtrees` shows the old one |
| 18 | Bandstand | Beside the Hall | ✅ 0.103.0. `bandstand.glb` (1,988 tris), built by `tools/blender/bandstand.py`: an octagonal cream plinth on a green skirting with two steps up the open side, chunky green posts, a cream balustrade with a green rail, a cream ceiling under a two-tier deep-green roof with a cream band and a salmon finial; inside two speakers, four empty chairs, two music stands, a bass drum; in front a cream and salmon checkered dance floor in a green frame, a lamp post at each corner (their glows stay in code) and string lights between them. Same plan and colliders as the old one. `?oldtrees` shows the old one |
| 19 | The garden | Paired hives, twin-stem arches, one big open flower and a bee | ✅ 0.104.0. `garden.glb` (8,180 tris), built by `tools/blender/garden.py`: gravel rings and four straight paths; three rings of flowers (salmon, cream, yellow, peach, violet, pink on olive stems) parted where the paths cross; the big open flower 16 m up with two leaves, and the striped bee on a wire that never quite arrives; cream and yellow hives with green roofs in pairs on the diagonals; a green twin-stem arch hung with flowers at each way in; the glasshouse, a pale dome with green ribs on a cream wall. The old garden is still built and thrown away so the map's random stream (and every tree) stays put. Same plan and colliders. `?oldtrees` shows the old one |
| 20 | Glen Village kit | Knee-high shops, pizza cars, drone pads, food trucks, one person-height takeout counter. A kit of parts rather than one model | ✅ 0.105.0. Seven parts, built by `tools/blender/village.py` (one script, one `.glb` each): `village_shop` (72 tris, its walls painted in each shop's own colour by the game), `village_pizza` (172, cream with a salmon awning and a pizza on the roof), `village_pad` (216, a drone parked on a pad on a pole), `village_car` (172, a pizza car with a box on top), `village_house` (114, person-sized: cream, green roof, a lit window, the parcel hatch), `village_counter` (84, the one person-height counter: a paper bag waiting, a bell), `food_truck` (312, the Hall's trucks, each in its own paint, shutter propped up). Placed where the old boxes went, same colliders; the street, the sign and the lights stay in code. `glbInto` takes an optional paint colour for a model's magenta KEY faces. `?oldtrees` shows the old village and trucks |
| 21 | Dish | Broadcast centre on the east side | ✅ 0.107.0. `dish.glb` (2,004 tris), built by `tools/blender/dish.py`: a 35 m cream bowl, paler inside, with a chunky deep-green rim, tipped up towards +Z as before; four green feed legs to a salmon receiver with a cream cap; a green cradle and crossbar on a cream pedestal with a green band, a door and two storeys of lit windows, on a concrete plinth. Same plan and colliders as the old dish. `?oldtrees` shows the old one |
| 22 | The ship | The Companions' ship: drops MUSE-8 off in the opening, comes back for him at the end, and pours out the closing light show. Only ever seen in those two scenes, from the grass looking up, so it can spend its budget on silhouette | ✅ 0.130.0. From Joe's drawing ("Close Encounters of the fourth kind"). Built in code, not Blender, because nearly every part is a lamp the game drives (`index.html`, "the ship that drops him off"): a matte dark-violet stacked saucer ~134 m across, flat-faceted, about 3,500 triangles; two drums and a dome on top under a crown of seven spires with red tips; red windows round the upper drum, magenta bands, a pale window row round the rim; underneath, a big pale-blue ring round a red cross emblem (the drawing's back emblem, moved underneath because the camera only ever sees the ship from below). `shipLights` runs while it is out: forty rim lamps chase round, thirty-two coloured lamps underneath turn through the colours, the window bands breathe out of step, the tips blink, the ring pulses harder while the beam is on. The closing light show still takes over the rim lamps and ring (`ship.lamps`, `ship.strip`, `SHOW.src`). No engine pods any more. Could move the hull to Blender later if Joe wants to sculpt it |

## 4. Service side (hidden from residents; last)

Cooling towers, turbines, data hall, charging kiosk, lift head ("Lift 3 · down only").
Kept behind a planted bank, so seen least. The stand-ins can stay longest.

| Asset | Status |
|---|---|
| Cooling towers | ✅ 0.108.0. `cooling.glb` (3,936 tris), built by `tools/blender/cooling.py`: two faceted cream hyperboloid shells, each on a ring of raked concrete legs in a shallow pond, a cream lip at the top, the east one steaming; the chimney in salmon and cream bands with two green galleries; a cream plant house with a green roof edge, dark high windows and a roll-up door, two fat green pipes out to the towers on piers. Same plan, colliders and lamp as before. `?oldtrees` shows the old one |
| Turbines | ✅ 0.109.0. Two parts, built by `tools/blender/turbine.py`: `turbine_tower` (244 tris, placed three times) a tapering cream tower with a green band and a green door on a concrete pad, a cream nacelle with a chamfered top, a green stripe, a vent and a tiny red lamp; `turbine_rotor` (232 tris, still turning) a cream hub and spinner and three cream blades, broad at the root and narrow at the tip, with salmon tips. Same places, hub height and colliders as before. `?oldtrees` shows the old ones |
| Data hall | ✅ 0.110.0. Built by `tools/blender/datahall.py` as `data.glb` (532 tris, together with the lift head): a grey-cream hall on a concrete plinth with a green parapet, dark louvre bands front and back, a green door, three cream roof units with dark fan wells, a green antenna with a small dish (its green lamp stays in code). `?oldtrees` shows the old one |
| Charging kiosk | ✅ 0.113.0. Built by `tools/blender/kiosk.py` as `kiosk.glb` (432 tris): three cream charging posts with green caps, dark screens each with a lit charge bar (each a different length), a green holster and a dark cable looped to the pad, under a green canopy with a cream fascia and dark panels on top, on a concrete pad with yellow bay lines. Same place and colliders. `?oldtrees` shows the old one |
| Lift head ("Lift 3 · down only") | ✅ 0.110.0. In `data.glb` with the data hall: a heavy concrete block with a cap, great dark doors shut in a recess under a lintel, a yellow and dark hazard band, a ramp with yellow kerbs. The sign and its red lamp stay in code |

## 5. Still to make (built in code today)

Found by going through everything the game still builds in code (5 Dec 2026, v0.159.0). In order: the most-seen first.

| # | Asset | Count | What it is | Status |
|---|---|---|---|---|
| 35 | A-frame cabin (residence) | 50 to 100 | Joe (5 Dec): the residents' real homes, because the domed pods are too small to live in. The kind of place you'd rent on Airbnb: a steep A-frame in natural wood with warm light in the big front window, up on stilts among the trees, with a deck and steps. MUSE-8 can go inside, so it needs an interior (one open room, a loft, a stove, a bed for two) and a doorway he fits through. Placed through the woods, near the paths. Needs a far low-detail version, and both should be cheap, since there will be dozens on screen | ⬜ not started |
| 23 | Telephone pole | about 285 | The power lines from Substation 1 to the video houses, and the supply line behind the tree line. A white square pole, 10.5 m tall and 0.3 m thick, with a green crossbar and two insulators, on a small concrete footing with four green bolts. The rest stays in code and wraps flat round the pole like stickers: green tape at 0.6 m and 2 m and two more under the crossbar, the plain colour bands between the lower two, and the reserve's sticker at about 8 ft. So keep the pole's faces flat and clear from 0.5 m to 3 m. Needs a far low-detail version | ⬜ in code |
| 24 | Perimeter fence section | every few metres round the whole map | The fence that stops you rolling off the edge of the world. One section between posts, repeated; cream and green to match the reserve | ⬜ in code |
| 25 | Substation 1 | 1 | A fenced yard about 60 x 40 m: chain-link fence with a gate, three transformers with fins and insulators, a steel gantry the lines leave from. The sign's lettering and the five colour swatches stay in code | ⬜ in code |
| 26 | Sticker reader | 1, on MUSE-8 | Joe's turnaround: a low gunmetal collar with a lip and six bolts, a frosted cream dome. The light inside stays in code | ⬜ in code |
| 27 | Lift gate at the arrival gate | 1 | The grey box and arm beside the gate that counts people in ("Nobody is counted out"). Joe: model it, or take it out | ⬜ decide first |
| 28 | Reader kit | 10 | An open green case with the reader standing in it and the Companions' note tucked under; at the service side it sits on a green service cabinet | ⬜ in code |
| 29 | Brochure stand | 7 | A green rack on a post holding folded residents' maps, a green band across each | ⬜ in code |
| 30 | Quarter lamp post and table | 6 | The lamp post the pods' doors face, and the low table beside it | ⬜ in code |
| 31 | Walk-loop marker posts | along the walk loops | Short white posts with a rust plate, joined by a rail | ⬜ in code |
| 32 | Video house table and tablet | 5 | The table inside, with the tablet on it. The tablet's glowing screen stays in code | ⬜ in code |
| 33 | Video houses as the couples' homes | 5 | Joe (4 Dec): built out as homes where two residents moved in together, with their notes inside | 💭 not designed |
| 34 | Places the notes unlock | a few | Joe (5 Dec): inside the Hall, down the lift, and more, opened by a key code pieced together from notes | 💭 not designed |

## How one asset gets done

1. Build in Blender to the recipe, painting with per-face colours from the palette.
2. Look at it from 50 m and from 300 m in Blender. Does the outline still read? Does
   each big face split cleanly into light and shadow?
3. Render a preview with `tools/blender/preview.py` (copies at the game's size range, low warm
   sun, olive ground) and show it to Joe. He approves from the picture before anything ships.
4. Export `.glb`, check its triangle count and that it is matte (`metallicFactor 0`), and run
   `python tools/zfight.py <name>`: it finds faces of two parts that line up in the same plane (the mast's legs flickered
   cream/green in 0.78.0). Fix by ending parts flush instead of overlapping them, or by setting one a centimetre proud.
5. Wire it in with a fallback to the stand-in if the file fails to load, like the gate.
6. Check it in the game at `?tl=16.5` beside the key art, bump `VERSION`, and tick it off here.

## Trying a model before it is wired in

Any `.glb` can be dragged onto the map editor's view (`?edit`) to see it in the world at once, at any size, without
touching code. It is drawn with the same prop material as everything else. That is the quick check for step 6 above;
replacing a stand-in for good is still step 5.

