// Beacon tuning: every number worth changing lives in this file.
//
// How to use it:
//   - Change a number, save, and reload the game. Nothing else to do.
//   - Text after // on a line is a note and is ignored.
//   - Keep the commas at the ends of lines, and keep [ ] and { } in pairs.
//     If the game shows "tuning.js has a mistake" on a dark screen, that is what went wrong:
//     the message says roughly where.
//   - Most used: speed and speedUp (how fast he is), upgrades (the reward order),
//     pingCooldown / pingShow / pingLen (ping), camFollow (the camera swinging behind him),
//     grassFarPatch (how far out the grass goes).
//
export default {
  seed: 7,
  // world
  // THE MAP IS FIXED NOW. Where things are (paths, homes, masts, clubs, nests, lakes, what grows where) is the PLAN block in index.html,
  // not the counts below: siteCount, landmarks, houseCount, posterCount, minorCount and nestCount no longer change anything.
  humanScale: 2,            // how much bigger than first built everything made for people is: nests, snack stations, yards, pods, the delivery village. 1 = the old toy size
  mapSeed: 512,             // there is one map now, laid out by hand (see PLAN in index.html). This number only changes the small bumps in the ground and where each tree stands
  worldSize: 4400,          // metres across, edge to edge, mountains and all
  // NOTE (0.48): the map is now loaded from map.json and map.dat. The map settings in this file (planScale, butte, road and signal numbers)
  // only take effect when the map is re-baked: open the game with ?edit&map=rules, press "save map files", and replace the two files.
  planScale: 2.2,           // THE SIZE OF THE PLACE. Metres on the ground for one unit on the plan sheet. 3.4 was the first build; 2.2 is 35% closer together. Everything moves with it
  terrainSeg: 1024,          // grid cells per side
  // sky + weather
  dayLengthSec: 720,        // real seconds for a full 24h
  nightShare: .33,          // how much of that is night (sunset to sunrise). The clock simply runs faster after dark
  startHour: 9.5,
  weatherHoldSec: [70, 130],// how long each weather lasts before drifting on
  weather: {                // cover 0-1, fog density, rain 0-1, wind 0-1, fog layer height (m)
    clear:    { cover: .40, fog: .0024, rain: 0, wind: .35, fogH: 150 },   // poster fog: the distance dissolves into the horizon band (was cover .28, fog .00105 / 260 before the Season look)
    overcast: { cover: .85, fog: .0020,  rain: 0, wind: .65, fogH: 200 },
    rain:     { cover: .97, fog: .0042,  rain: 1, wind: 1.0, fogH: 160 },
    fog:      { cover: .60, fog: .0150,  rain: 0, wind: .12, fogH: 38  },
  },
  // foliage
  grassPatch: 84, grassCount: 150000, grassCountMobile: 60000, bladeH: .78, bladeW: .078,
  // the far grass: a second, much wider layer of fewer, fatter blades that takes over where the fine grass thins out, so there is no visible edge
  grassFarPatch: 300, grassFarCount: 110000, grassFarCountMobile: 44000, grassFarWide: 4.2, grassFarTall: 1.25,
  flowerCount: 9000, treeCount: 51200, treeCountMobile: 28000, rockCount: 6000,
  drawDist: 1500,           // forests further than this aren't drawn
  treeLodDist: 200,         // forests further than this are drawn with simpler trees (about a quarter of the triangles)
  treeFarDist: 380,         // and further than this, as two crossed flat cards (2 to 16 triangles a tree; tools/blender/fartrees.py)
  rockDist: 700,            // boulders further than this aren't drawn (a 2 m rock at 700 m is under a pixel)
  outskirtKeep: .6,         // out in the ring of mountains the forest thins to this share of its trees at the rim (1 = keep them all)
  // auto quality: when the frame rate sits under the target, the game steps down this list one row at a time, and back up when it is smooth again
  targetFps: 60,
  qualityEvery: 2,          // seconds between checks
  quality: [                // [ sharpness, how much of the grass ]   1 = full
    [1, 1], [.85, 1], [.85, .7], [.7, .7], [.7, .5], [.6, .4],
  ],
  // drone
  runUp: 4,                              // seconds of holding full push before he reaches top speed. He starts at `speed` and builds to speed x run
  speed: 12.6, run: 1.24, accel: 3.5,   // metres a second at the start of an area, and what a full push multiplies it by. Top speed is speed x run (about 15.6 m/s). Joe set speed to 12.6 on 4 Dec
                                         // on a phone AND on a keyboard: a stick pushed all the way, or any held key, is a run. A gentle push is a walk. No sprint button
  // how he leans and sways. These, with speed, the camera and the tumble, are live sliders: Debug > Movement
  bank: .93,                             // how far he tips into a sideways move (.93 is about 53 degrees at full sideways speed; the old lean was .32; 0 = upright)
  bankYaw: .3,                           // how far his nose comes round into it at the same time (0 = he only tips)
  bankSnap: 10,                          // how quickly the tip arrives and leaves (higher is snappier; the old one was about 6)
  bankLead: .5,                          // how much of the tip follows the stick itself rather than his actual sideways speed: higher shows a tap sooner
  juke: 7,                               // how quickly he picks up and drops sideways speed. accel (2.6) is forwards and back; set this to 2.6 for the old drift
  speedUp: .1,                           // each speed upgrade adds this much of the starting speed: four of them is +40%
  hover: 1.1, hop: 2.2, dip: .9,   // height it floats at, and the little give on space / C
  spring: 42, damp: 4.6,           // how hard the hover pulls back to height, and how fast the bounce dies. Lower damp = bouncier
  // the fence round the reserve: the edge of where he can go. A rectangle with rounded corners, in map metres (x runs west to east, z north to south).
  // Everything on the map sits at least 160 m inside it. on: false removes the fence and the rule with it.
  fence: { on: true, x0: -1820, x1: 1680, z0: -1760, z1: 1600, round: 500,
    post: 4,                 // metres between posts
    height: 4.8,             // how tall the posts stand. His highest hop puts the top of him at about 4.25 m (hover 1.55 + hop 2.2 + his own half metre)
    boards: [1.22, 2.72, 4.22], board: .55,   // the middle of each board above the ground, and how wide a board is: 95 cm gaps, which he (1 m across) cannot pass
    see: 900 },              // runs of fence further than this from the camera are not drawn
  gravity: 34,                     // how fast he drops when the ground falls away. Higher = heavier
  halo: 1,                         // the soft glow around him while a song plays. 0 turns it off
  bedVolume: .5,                   // the always-on bed: his hum and the wind. 1 = how loud it used to be
  // ambience (ambience.js, AUDIO.md): the sheet's layers, mixed. Live sliders in Debug > Tuning > sound
  ambience: .7,                    // master volume of all the ambience. 0 = off
  ambDuck: -8,                     // dB the ambience drops while a song is playing
  ambDuckMid: -4,                  // dB dip around 1.5 kHz while a song plays, to keep out of the vocals
  ambDuckRelease: 3,               // seconds for the ambience to come back after a song stops
  ambFog: 2500,                    // Hz: in thick fog everything is muffled down to this
  ambIndoor: -10,                  // dB the outside drops when he is inside a club or a hide
  ambFade: 2.5,                    // seconds to fade between beds as he moves from one place to another
  ambScatter: 1,                   // how often the scatter sounds (birds, creaks) come. 2 = twice as often
  ambCanopyFull: .35,              // how thick the tree cover has to be to count as fully "under trees"
  ambPointReach: 1,                // stretches how far point sounds (mast wires...) carry. 1 = what the sheet says
  beatNudge: 0,                    // seconds. If the lights land late against the music, make this negative; early, positive
  camDist: 6.4, camUp: 1.5, fov: 62,
  zoomIn: .3,                      // mouse wheel or a two-finger pinch on the look side brings the camera in on MUSE-8: this is how close, as a share of camDist (.3 = about 2 m)
  fovTall: 54,                     // phone held upright: how many degrees you see from side to side (the lens widens top to bottom to make room)
  camFollow: 2.25,                 // how fast the camera swings round behind him when you steer with the move stick alone (0 = never). 1.4 is a quarter turn in a little over a second
  camFollowWait: .4,               // seconds after you last moved the camera yourself before it starts doing that
  camLevel: .35,                   // how fast it drifts back to looking level while you travel (0 = never)
  mouseSens: .0022, stickLook: [2.4, 1.5],
  // a controller (gamepad)
  padDead: .18,                    // how far a stick has to move before it counts (0 to 1). Raise it if a worn stick makes him creep
  padLook: [2.6, 1.6],             // how fast the right stick turns the view: side to side, up and down
  padInvert: false,                // true: push the right stick up to look down
  padTune: .55,                    // tuning mini-game: how fast the left stick moves the dot (a full push crosses the square in about two seconds)
  padPeel: 1.5,                    // peel mini-game: a full push pulls this many times peelSpeed, so anything past about two thirds tears
  // the hunt
  siteCount: 10,
  // getting around
  treeShade: .6,            // how much sun the shadow side of a tree or rock keeps (0: flat shadow, each shaded facet a dark hole; 1: no shadow side at all)
  stickerSize: .24,         // how big a sticker is on MUSE-8, in metres (he is 1 m across)
  tumbleSlope: .3,          // how steep a way down has to be before he tumbles down it (drop over run; .3 is about 17 degrees, .5 about 27). A sheer drop always does
  tumbleSpin: 7,            // how fast he goes head over heels (radians a second at a middling speed; 6.28 is one whole turn)
  weeGap: 7,                // seconds before he will shout "Wee!" again
  maxClimb: .78,            // steepest ground he can go up (rise over run: .78 is about 38 degrees; it was .6, about 31). Anything steeper, he has to find another way
  butte: { h: 20, top: 26, cliff: 20, ramp: 125, rampWidth: .42 },   // every station stands on one: height, flat top radius, how wide the cliff band is, ramp length, ramp width (radians each side)
  landmarks: 7,             // how many big ruins per map (there are eight kinds; the bridge only appears if there's a river to cross)
  roadGrade: .24,           // steepest a road is allowed to be; roads are cut into the ground to keep to it
  sightRange: 1000,         // how far off you can see a station's red lights (fog cuts this down)
  hearRange: 340,           // how far off its song starts to come through as radio
  scanRange: 14, scanSec: 2.6,
  hiGap: 9,                 // seconds at least between two of MUSE-8's "what's this?" lines as he comes up on things
  reserveName: 'Second Spring',   // what the Companions put on the signs. Among themselves they call it the reserve
  fingerGap: 430, boardEvery: 4, boardSpan: 1100,   // a signpost every so many metres of road; every Nth one is a "you are here" board instead; and how many metres across a board's map is
  tagDist: 55,              // unused since 0.136.0: the names that floated over places are gone
  chimeDist: 85,            // within this many metres, a notice post with something still on it can be heard
  nestCount: 24,            // nests out in the meadows, each with a slow song to collect by driving up to it
  nestClear: [34, 22, 13],  // metres a nest keeps from a paved road, any other road, a walking trail; nests too close step back as the map loads (5 Dec, Joe)
  minorCount: 18,           // small places beside the roads (walk trails, walk stops, data halls, pods, charging kiosks), each with a junk note
  signalClear: 75, signalMastClear: 190, signalPull: 9,   // signals keep this many metres from anything you would stop for, and this many from a mast. Within the last number of metres, one flies to you
  // THE LOOK (Season-style poster light — tuned in the Look Lab; ?look=0 in the address bar shows the old light)
  look: {
    twoValue: 1,            // 1 = every surface is either in light or in shadow, nothing in between (the look). 0 = the old soft light
    split: .43,             // where the light/shadow line falls on a surface (higher = more of the world sits in shadow; at .52 flat ground fell into shadow at golden hour)
    gold: .65,               // pushes the greens toward muted olive-gold like a sun-faded travel poster (0 = the old greens)
    shadowTint: [.80, .78, 1.22],   // what shadow does to colour: below 1 darkens, above 1 tints. This one cools shadows toward violet
    peach: .5,             // how far up the sky the warm horizon colour climbs (higher = more peach, less purple)
    cloudPeach: 0.3,        // how much of the horizon colour the painted clouds soak up
    cloudShade: 0.7,        // how strong the warm poster bands on the clouds' undersides are (0 = pure cream cut-outs)
    fogMul: .45,               // multiplies the weather's fog thickness (under 1 thinner, over 1 thicker)
    fogHMul: 1,             // multiplies how high the fog climbs (raise it and the haze swallows the mountains)
    band: 0.6,              // the poster band: how fully the far distance fades into the horizon colour
    // ---- colour balance: bends the whole palette (sky, fog, clouds, light, distance) together. 0 / 1 = untouched ----
    exposure: 1.0,            // overall brightness of every palette colour (.6 dim - 1.5 bright)
    sat: 1.3,               // overall colour saturation (.5 washed out - 2 vivid)
    sunWarm: -0.1,             // sunlight colour: + pushes orange, - pushes cool (range -1 to 1.5)
    skyPink: 1,               // the sky's top: 0 = the palette's violet, 1 = pink-mauve like the key art
    horShift: 0,          // horizon (and fog and far mountains): + pushes orange, - pushes pink (range -1 to 1)
    ambWarm: 0,             // the light shadows receive: + warm, - cool (range -1 to 1)
    cast: .92,              // cast shadows on the ground from trees, clubs and masts: how dark (0 none - 1 the sun fully gone)
    castLen: .9,              // how long they are (1 is true to where the sun is)
    flowerAmt: 0,         // the share of meadow flowers that are there at all (1 was the old confetti)
    flowerWarm: .85,        // how far their five colours are pulled to orange and gold, the key art's flecks (0 - 1)
    farSil: .8,             // far trees flatten into one silhouette colour (0 - 1)
    cloudSize: 3,           // the painted clouds, times this
    cloudLow: 0.7,           // how far every other cloud is brought down toward the horizon (0 - 1)
    builtShade: .38,        // how much sun the shaded side of a built thing keeps (0 was the old hard, dark cut)
    builtSoft: 0.1,          // how wide the line between lit and shaded is on built things (0 a knife edge)
    stain: .15,             // weather blotches on built things (1 was the old amount; it made cream paint look dirty)
    musePaint: .85,         // MUSE-8 lit as two flat values with no gloss, like the rest of the picture (0 the old smooth, shiny ball - 1)
    // soften, lift, cap, gradeS, gradeH: the finishing pass (Look > Finish). Any of them above 0 draws one extra full-screen step
    lift: .03,              // no pure black: the darkest tones are raised a little, the sun-faded poster quality (0 - .3)
    gradeS: 0,              // Shadow grade: the darks of the finished picture lean toward gradeSCol, brightness kept (0 - 1). Off at golden hour; the lever for dusk and night
    gradeSCol: [.42, .36, .62],   //   a violet
    gradeH: 0,              // Highlight grade: the lights lean toward gradeHCol (0 - 1)
    gradeHCol: [1, .86, .62],     //   a warm cream
    // ---- added 5 Dec to close on the key art (docs/look-before-after.png) ----
    skyTop: .6,              // the top of the sky goes to skyTopCol, the key art's dusty mauve (0 = the palette's own sky top with Sky pink and Sky softness on it)
    skyTopCol: [.67, .45, .56],
    distTint: .6,           // far things (mountains, far woods) fade to distTintCol and not to the horizon's peach (0 - 1). From about 260 m, full by 1300 m
    distTintCol: [.60, .50, .74],   // the key art's blue-violet distance
    builtViolet: .3,        // the shaded side of a built thing turns violet as well as dimmer (0 - 1)
    castCol: [.7, .64, .98],   // the colour a cast shadow turns the ground: the ground loses most of its own colour first, then is multiplied by this, so it is the same soft violet on grass, dirt and road
    castDark: .39,          // how much light the ground loses inside a cast shadow (0 none - .9 nearly black)
    castViolet: .9,         // how far a cast shadow leans to castCol's violet (0 is plain grey)
    museShade: 1,           // how much MUSE-8 darkens when he stands in a cast shadow (0 - 1)
    museCast: .8,           // how strong MUSE-8's own shadow on the ground is, against a tree's (0 - 1)
    museCastSoft: .45,     // how wide and soft its edge is; higher also fades it as he hovers higher (0 - 1)
    sunTurn: 0,             // Sun bearing: the sun's whole path turned round the compass, in degrees (-180 to 180). 0 = afternoon sun in the west-south-west
    gateShadow: 1,          // 1 = the gate throws an exact hard-edged shadow of its pillars and sign; 0 = the old soft smudge
    foreBlades: 2.2,        // about one grass blade in twenty, a few metres in front of the camera, stands this many times taller: the key art's big foreground blades (1 = off)
    bladeTwo: .45,          // near blades are each either sunlit gold or shaded green, not one tone (0 - 1)
    bladeTwoReach: 16,      // metres out to which the two-tone shows; beyond it the field is one calm wash
    builtLight: .86,        // how bright the sunlit side of built things is against the rest of the world (1 burned cream paint out to white)
    builtWarm: .6,          // the sunlit side of built things takes a warm cream (0 - 1)
    builtHi: .7,            // faces turned most squarely to the sun are a step brighter: the pale sunward edge of a pillar (0 - 1)
    builtFoot: .7,          // the bottom metre and a half of a built thing is darker and more olive (0 - 1)
    skyBands: 4,            // the sky is cut into this many flat steps from horizon to top (0 is the smooth blend)
    skyBandAmt: .2,         // how strongly the bands show over the smooth blend (0 none - 1 flat steps)
    waterPaint: .78,        // 0 the rippled, reflecting water (Joe's pick, 6 Dec); 1 one flat colour. Every water value below works on either
    waterTint: .1,          // leans the water toward waterHue, lights and darks kept (0 its own colour)
    waterHue: .19,          // which colour, round the wheel: 0 red, .33 green, .5 teal, .6 blue, .72 violet, .85 pink
    waterBright: 1,         // lightens or darkens the water as a whole
    waterCon: .82,          // under 1 flattens the water's lights and darks together, over 1 pushes them apart
    waterBeam: 1.02,        // the cone of light toward the sun or moon, broken up by the ripples (0 none; over 1 more solid)
    waterBeamW: 1.8,        // how wide it is
    waterFollow: .35,       // 1 the light starts from the camera and slides with every step; 0 it starts from the lake shore and stays put
    museWake: 1,            // MUSE-8's marks on water: rings when he hovers still, a V of wake when he moves (0 none)
    waterRip: 0,            // small flat ripple marks (0 none - 1)
    waterRipSize: 1,        // how big they are
    waterSheen: .2,         // the far water takes a touch of the horizon colour (0 none)
    waterPatch: 0,          // hard patches of sky colour (0 none - 1)
    waterSize: .58,         // how big those patches are
    waterCol: [.55, .62, 1],   // the water's own colour, as a multiple of the sky top's: darker and bluer
    grassHide: 1,   // the grass experiment: 1 = flat ground with the blades hidden in it, 0 = the normal field
    grassScreen: 25,   // metres from the camera the blades still stand (hidden grass)
    grassStir: 3,   // metres around MUSE-8 his wind lifts the blades (hidden grass)
    grassEdge: .32,   // tufts left standing along roads and bare ground (hidden grass)
    grassLight: 1.08,   // brightness of the meadow alone, ground and blades (1 = no change)
    grassGold: .5,   // pulls the meadow alone toward the key art field's golden olive (0 - 1.5)
    bladeTall: .45,   // how tall every blade stands, times this (1 = stock)
    bladeWide: .6,   // how wide every blade is, times this (1 = stock)
    grassCamo: .75,   // blades painted exactly as the ground under them (0 - 1); at 1 they show by outline only
    hillShade: .3,          // how dark the side of a hill facing away from the sun goes (1 was the old hard, near-black cut; 0 no shade at all)
    rockLevel: .8,          // rocks lit in level bands (top in sun, sides in shade) instead of a light per triangle (0 old - 1)
    rockWarm: .7,           // rocks and pale bark take the sun's orange on their lit side (0 off - 1.5)
    crownRound: 1,          // tree crowns lit as one round shape (1) or a light per facet, the old lumpy look (0)
    crownFlat: 0.7,         // how far a crown's leaf colours are pulled to its one average colour (0 - 1)
    worldLight: 1.3,          // how bright the lit world is (ground, trees, buildings) with the sky, fog and clouds left alone: brightness without exposure (.5 - 1.8)
    greenWarm: 1,            // the greens take on the sun: redder and less acid, toward the key art's olive-gold field (0 off - 1.5)
    skySoft: 0,              // takes the candy out of the sky and haze only (0 - 1)
    hazeTop: 0.35,             // haze over peaks: at 1 the distance haze ignores height, so far mountains fade into the horizon (0 - 1)
    // ---- grass & ground: how detailed vs flat the meadow reads ----
    bladeReach: 1.08,       // how far out the grass blades go before flat painted ground takes over (.3 close - 2.5 far)
    bladeDensity: 5.5,      // blades: 1 = the stock budget at reach 1; the game draws budget x density x reach-squared, capped at 6x. (Joe's 2 Dec recipe said 5.15 on the old relative scale; .82 is the same field on this absolute one)
    bladeBlend: 0,          // how softly the blades hand over to flat ground
    bladeCon: 1,            // blade-to-blade contrast: 1 = every blade draws its own line, 0 = the lines wash out into one tone
    grassMatch: 1,          // paints the blades with the ground's own grass colour: at 1, field and blades become one wash: 0 = full-height blades right to the edge, 1 = they thin and shrink from almost underfoot, so the edge never shows
    gDetail: .10,           // ground noise: 1 = full patchiness, lower = flat paint washes (the painterly lever)
    nearDark: 0,            // the darker ring of meadow right around the camera (negative brightens it; -1 to 1)
    farFlat: 0.72,           // the far field flattens into one lighter olive-gold like the key art (0 off - 1 fully)
    // The day cycle. Each row is a sun height, then five colours (r,g,b): sky top, horizon, sunlight, light-from-sky, light-from-ground.
    // The game blends between neighbouring rows as the sun moves. Horizon also colours the fog, so it does the most work.
    pal: [
      [-.30, [.010, .018, .050], [.030, .050, .095], [0, 0, 0],         [.045, .065, .120], [.020, .028, .040]],   // deep night
      [-.07, [.220, .160, .400], [.720, .400, .440], [0, 0, 0],         [.200, .160, .320], [.070, .060, .090]],   // dusk / first light: rose horizon under soft purple
      [ .06, [.620, .430, .650], [.970, .660, .440], [1.06, .58, .28],  [.370, .290, .500], [.170, .120, .100]],   // golden hour (the reference image): peach horizon climbing to purple
      [ .22, [.580, .440, .690], [.960, .660, .520], [1.08, .86, .62],  [.380, .340, .560], [.190, .160, .115]],   // morning / late afternoon: the Postcard
      [ .50, [.520, .450, .780], [.930, .760, .620], [1.10, 1.00, .85], [.420, .400, .600], [.215, .190, .135]],   // midday: soft lavender sky, warm peach horizon
    ],
  },
  // ATMOSPHERE. Each of these can be set to 0 to switch that effect off
  shade: .5,                // how dark it is under trees (0 none, 1 very)
  mist: .011, mistTop: 60,  // valley mist at dawn, dusk and night: how thick, and the height in metres it thins out by
  shafts: 0, shaftGrid: 0,   // god rays: pulled (Dec 2) - they fought the poster look. Put back by raising both (they were 1 and 12)
  moteCount: 520,           // specks of pollen drifting round the camera
  liftSecs: 3.2, tranceVol: .22,   // the lift in a Companions' blind: seconds to the top. And how loud their trance is up there (0 = silent)
  arrivalSecs: 50, arrivalVol: .2,   // the soft music when he first lands: how long, how loud (0 seconds = none)
  signalCount: 120, signalGap: 230, signalChain: 5,   // stray signals: how many a map at most, metres of road between one line and the next, and seconds allowed between two in a line before the chain breaks
  signalBoost: 2.4, signalBoostSecs: 2.2,   // each stray signal makes him this many times faster for this many seconds (a whole line: nearly twice as long)
  townCount: 1,             // (one town a map for now)
  minigames: true,          // false = collect everything by holding the button, the old way
  hackTries: 5, hackLock: 15,   // guesses at a tablet's password before it locks you out, and for how many seconds
  peelSpeed: 170,           // peeling tape off a poster faster than this tears it (higher = more forgiving)
  houseCount: 3,            // unused (see the note at the top): the map file has five houses, each with a music video on a tablet
  houseDim: .12,            // how bright the house lights stay once he is inside (1 = no dimming), so the room isn't washed out
  houseGlowDist: 1600,      // at night the video house's lights can be seen from this far (metres)
  houseRoadMax: 650,        // a video house is never further than this from a road, so its line of poles is a walk, not a trek
  poleMastGap: 260,         // power lines to a video house never leave the road within this many metres of a radio mast
  poleClimb: 5,             // how hard the line avoids hills when picking where to leave the road (0 = just the nearest bit of road)
  polePath: [3, 7],       // the footpath under the wires: solid dirt out to the first number of metres, faded out by the second
  areaDist: { songs: 160, posters: 90, videos: 110, junk: 70, nests: 80 },   // metres: this close to something you haven't collected, its counter shows in the top left
  pinMuse: true,   // draw MUSE-8 (a blue arrowhead) on the pinned Club Crawl map. false = the map only, like a paper one
  signRead: 9,   // metres: this close to a signpost or a 'you are here' board, the ping button says Read and shows it big
  humVol: .75,               // his motor: loudness (1 was the old level; Joe asked for a quarter less, 5 Dec)
  humHill: .35,              //   how much it climbs in pitch (and works louder) going up a slope, and drops going down
  humJuke: .1,               //   how far it bends up or down as he jukes left or right
  blinkBands: [               // the sticker reader, hot and cold: [nearer than this many metres, colour, seconds between blinks (0 = steady)]. Hard steps, no blending
    [23, '#ff2a1a', 0],        //   red, steady: within about seventy-five feet
    [50, '#ff8a1a', .25],      //   orange
    [100, '#ffd21a', .6],      //   yellow
    [190, '#2fd15a', 1.2],     //   green
    [350, '#2a7bff', 2.5],     //   blue
    [1e9, '#a64dff', 7]],      //   purple: almost never (ROY G BIV, red hot to violet cold)
  blinkAim: 30,              // the reader's 'this way' double blink: heading within this many degrees of the nearest sticker...
  blinkAimHold: .35,         //   ...for this many seconds gives a quick double blink in the band's colour...
  blinkAimGap: 10,           //   ...at most once every this many seconds in a band (a new band can give one straight away)
  blinkerAfter: 0,          // the sticker reader's kits appear once this many stickers have been found the hard way (0: from the start, Joe 4 Dec)
  stkOffer: 10,   // after picking up a sticker, the "add sticker" button stays this many seconds
  readOffer: 12, readHold: .25,   // after taking a poster or a note, the ping button says Read for this many seconds; holding it this long opens it
  songFetchNear: 1000,   // a mast's song is saved to the phone once he is this many metres off it (it starts to bleed through at twice hearRange)
  songKeep: 16,          // most songs kept saved on the phone at once: one ready per found station, the next song, and masts he is nearing
  tuneGiveUp: 30,        // seconds a song can keep failing to come in (tried again with longer gaps) before the station moves on to its next song
  radioPeek: 6,   // seconds the radio readout stays out after a new song, when "Radio always shown" is off in Settings
  subAt: [-1479, 691],   // where Joe wants Substation 1; it stands by the nearest blacktop road to this spot
  subScale: 1.9,         // the substation yard's size against the first build
  houseWood: 70,         // metres round each video house that are thick wood; the footpath turns into an S where it enters
  houseWoodGap: 4.5,       // metres between the extra trees planted in those woods
  poleStartClear: 300,   // metres round the start with no line poles (Joe, 5 Dec: too much, too distracting); the lines route round it
  supplyCorner: [-940, 1420],   // where the plain supply line turns from the substation to run east behind the main tree line to the cooling towers and turbines
  poleHallClear: 60,   // no line poles or routing within this many metres of the Hall: the lines keep to the road round its edge
  poleGap: 40,   // metres between power poles along the lines from Substation 1 to the video houses
  pipShow: 30, pipCycle: 2.8, pipIdle: 5,   // the counters top left: seconds one stays up after you collect that kind of thing; seconds each gets when they take turns; seconds of standing still before they take turns again
  posterCount: 9,           // broken walls with a band poster on them, per map, set beside the roads
  pingPosters: false,       // true = ping also points at the nearest uncollected poster (pink paint). Off: posters are found with the map on the back of one
  // ping and upgrades
  pingCooldown: [20, 16, 12, 9, 6],       // seconds between pings: start, then after each of the four Recharge upgrades
  pingShow: [4, 7, 12],                   // seconds the paint stays on the ground: start, then after each of the two Duration upgrades
  pingLen: [8, 34],                       // metres of ground painted at the start of an area: station right beside you, and 2.4 km away. Shrinks as you close in
  pingReach: [1, 1.3, 1.65],              // each Duration upgrade also stretches that: start, then after each of the two upgrades (so the longest cone ends up about 56 m)
  pingFar: 2400, pingCurve: .6,           // the distance that gives the longest cone, and how early it starts shrinking (1 = evenly, lower = most of the shrink saved for the last stretch)
  upgrades: ['recharge', 'duration', '', 'recharge', '', 'duration', 'recharge', '', 'recharge', ''],   // what each song found gives you, in order ('' = nothing yet). No speed here since 5 Dec: speed comes from stickers (stickerSpeed)
  stickerSpeed: .56,                      // every sticker in an area found adds this much of the starting speed, shared out evenly (so +56% with all of them, against +40% from the old four Speed upgrades)
  pickupRange: 9,                         // metres from where he was dropped off that counts as back at the pickup spot
  upgradeDelay: 5, playShow: 10,          // seconds after a find before the upgrade is announced; seconds the now-playing line stays up
  pingCone: [24, 150],                    // cone width in degrees: right beside a station, and 2.8 km away
  pingSpread: .95,                        // where in the cone the station really is. 0: always dead centre. 1: anywhere across the whole cone, edge to edge. It was .55 (the middle half), which gave the direction away (feedback, 13 Dec)
};
