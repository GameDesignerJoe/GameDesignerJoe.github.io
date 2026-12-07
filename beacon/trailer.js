/* The trailer: its set and its shot script, as data. Trailer mode in index.html plays it (Debug > Trailer, or ?trailer).

   THE SET is a place of its own, just outside the reserve's south fence, around x 0 to 450, z 1600 to 1850 (behind the
   arrival gate, out of bounds in play). Trailer mode builds it the first time it runs: it raises the knoll, thickens the wood,
   cuts the path, clears the meadow, and puts up the mast, the logs and the back gate in the fence. Nothing here changes the
   game map: it is all done in memory, and the props are only shown while the trailer plays.

   THE SHOTS: five, back to back. Each has its own camera moves, MUSE-8's path and the beats that happen in it. Times are
   seconds from the start of the trailer. Every beat line shows on screen while the trailer plays (S hides the slates), and
   TRAILER.md in this folder is the same script written out.

   Positions are map metres: x runs west to east, z north to south (so a smaller z is further north, toward the reserve).
   A camera key: t (seconds), p [x, z, height above the ground] where the camera is, l [x, z, height] what it looks at,
     or l: 'muse' (with la: [ahead, up] to aim a little in front of or above him),
     or rel [back, up, side] to ride along with MUSE-8 (side + is his right), looking la [ahead, up] in front of him.
     cut: true jumps straight to this key instead of moving to it. fov: lens width in degrees (62 is the game's).
   A MUSE-8 key: t, x, z (he hovers at his usual height over the ground there). face: a fixed heading in degrees
     (0 north, 90 east) instead of the way he is moving. Two keys at the same spot hold him still between them.
   A beat: t, what happens (on screen as the beat line), and do: the action, if it is one trailer mode knows. */

const BAR = 60 / 116.9 * 4;    // one bar of Sunlit Adventure (116.9 bpm): 2.05 s
const BAM = 20;                 // the second the music hits
const bar = n => +(BAM + n * BAR).toFixed(2);   // the start of bar n after the bam (bar(0) is the bam itself)
const END = 58.3;               // the song is 38.8 s long and starts at the bam, so the trailer ends just before 20 + 38.5

export const TRAILER = {
  // the music: Sunlit Adventure (0:38), made for the trailer, starting on the bam. from: where in the file the bam is
  // (its first downbeat), in seconds. To try another song, change file, from and BAR above, and the beat times follow
  music: { file: 'Beacon - Trailer - Sunlit Adventure.mp3', title: 'Sunlit Adventure', style: 'pop', from: .32, at: BAM, bar: BAR, fade: END - 1.6 },
  length: END,                  // the last frame: the song runs out here (it fades to black over the second before)
  hour: 16.55,                  // late afternoon; each shot can set its own (golden hour is about 16.6 to 17.2)
  station: 'KDAN',              // whose logo is on the mast (KDAN plays Wrong Way Right); change it for Sunlit Adventure's station

  set: {
    knolls: [{ x: 205, z: 1812, r: 62, h: 7 }],                            // the mast's little hill: raised by h metres, rounded off over r
    mast: { x: 205, z: 1812, face: 270, logo: { w: 7.5, y: 10.5 } },      // face: the way the shack door looks (270 = west, toward the wood); logo: a big board of the station's sign on the tower
    path: [[-60, 1823], [-20, 1821], [0, 1818], [40, 1818], [60, 1822], [78, 1815], [100, 1819], [122, 1815], [150, 1813]],   // through the wood, west to east
    pathClear: 3.4,             // no tree within this many metres of the path
    wood: { belt: 32, x0: -70, x1: 118, perHa: 520, pines: .92, floor: 'pine' },   // extra trees either side of the path, this many metres out, between x0 and x1, about this many a hectare; pines: the share that are conifers; floor: the country painted under them (darker ground, thin grass)
    meadow: { x0: 122, x1: 300, z0: 1745, z1: 1880 },                       // cleared of trees: the open ground the sun breaks onto
    logs: [{ x: 78, z: 1815, len: 7, r: .55, turn: 82 }, { x: 58, z: 1828, len: 6, r: .45, turn: 20 }, { x: 28, z: 1810, len: 5, r: .4, turn: -35 }, { x: 104, z: 1825, len: 8, r: .6, turn: 60 }],
    gate: { x: 420, z: 1600, gap: 12.5, sign: ['CLOSED UNTIL', 'FURTHER HUMANS', 'thank you for your patience'] },   // the back gate in the south fence, and the board hung under its arch
  },

  shots: [
    { n: 1, name: 'The wood', from: 0, to: 8, hour: 16.45,
      what: 'Late afternoon, deep shade under the pines. A narrow path, a fallen log, shafts of low sun behind him.',
      sound: 'Light orchestral bed (to come; a stand-in pad for now), his whistle, an owl, his whimper.',
      beats: [
        { t: 0, text: 'MUSE-8 rolls along the path toward us through the dark wood, whistling.', do: 'whistle' },
        { t: 3.2, text: 'An owl hoots somewhere above.', do: 'owl' },
        { t: 3.55, text: 'He jumps, whimpers and rolls back.', do: 'whimper' },
        { t: 4.3, text: 'Looks left...', do: 'lookLeft' },
        { t: 4.95, text: '...looks right.', do: 'lookRight' },
        { t: 5.6, text: 'A pause.', do: 'lookAhead' },
        { t: 6.1, text: 'Then he hurries on, beeping.', do: 'beeps' } ],
      muse: [{ t: 0, x: -12, z: 1821 }, { t: 3.5, x: -2, z: 1819 }, { t: 3.95, x: -4.6, z: 1819.4, face: 95 }, { t: 6.0, x: -4.6, z: 1819.4, face: 95 }, { t: 7.0, x: 9, z: 1817 }, { t: 8, x: 27, z: 1816 }],
      cam: [{ t: 0, p: [5, 1816.8, 1.35], l: 'muse', la: [0, .3], fov: 50 }, { t: 3.4, p: [4.2, 1817, 1.3], l: 'muse', la: [0, .3], fov: 50 },
        { t: 3.45, cut: true, p: [-1.4, 1817.6, 1.05], l: 'muse', la: [0, .1], fov: 42 }, { t: 6.1, p: [-1.3, 1817.5, 1.05], l: 'muse', la: [0, .1], fov: 42 },
        { t: 6.6, p: [-1.0, 1816.9, 1.1], l: 'muse', la: [2, .2], fov: 50 }, { t: 8, p: [1.5, 1816.4, 1.2], l: 'muse', la: [3, .2], fov: 56 }] },

    { n: 2, name: 'The sun break', from: 8, to: 14, hour: 16.6,
      what: 'Weaving through the trunks, over a fallen log. Then the wood opens: golden light, and the radio mast on its knoll.',
      sound: 'Orchestral bed builds, hurried beeps, his "yippee".',
      beats: [
        { t: 8, text: 'Weaving between the trees, quick beeps.', do: 'beeps' },
        { t: 10.15, text: 'Over a fallen log.', do: 'hop' },
        { t: 11.2, text: 'The sun breaks through. Ahead: the radio mast.' },
        { t: 12.6, text: 'He bursts out of the trees with a "yippee".', do: 'yippee' } ],
      muse: [{ t: 8, x: 46, z: 1819 }, { t: 9.2, x: 62, z: 1822 }, { t: 10.35, x: 78, z: 1815 }, { t: 11.5, x: 100, z: 1819 }, { t: 12.5, x: 122, z: 1815 }, { t: 13.3, x: 138, z: 1814 }, { t: 14, x: 150, z: 1813 }],
      cam: [{ t: 8, rel: [3.6, 1.05, .9], la: [10, .4], fov: 56 }, { t: 11.2, rel: [3.8, 1.3, .8], la: [30, 3], fov: 56 },
        { t: 11.6, cut: true, p: [114, 1817.5, 1.4], l: 'muse', la: [8, 1.5], fov: 54 }, { t: 14, p: [119, 1816.5, 1.8], l: [205, 1812, 9], fov: 50 }] },

    { n: 3, name: 'Tuning in', from: 14, to: bar(3), hour: 16.7,
      what: 'The mast on its knoll, the station logo on the tower, nobody about. A little dish rises out of him.',
      sound: 'Static that comes and goes as he rocks. Then the song hits, loud: BAM. His yelp, on the beat.',
      beats: [
        { t: 14, text: 'He rolls up and halts in front of the mast. Abandoned, but the logo is still up.' },
        { t: 15.3, text: 'A little dish comes up out of him and scans.', do: 'dishUp' },
        { t: 16, text: 'Static. He rocks forward, back, left, right, like the tuning game. The static comes and goes.', do: 'tune' },
        { t: BAM, text: 'BAM: the music comes through, loud and strong.', do: 'bam' },
        { t: BAM + .15, text: 'He spins and hops, over the moon.', do: 'spin' },
        { t: bar(2) - .2, text: 'On the beat: a yelp, and the light show starts.', do: 'yelp' } ],
      muse: [{ t: 14, x: 168, z: 1813 }, { t: 15.1, x: 186, z: 1812.5 }, { t: bar(3), x: 186, z: 1812.5 }],
      cam: [{ t: 14, p: [152, 1822, 1.6], l: [200, 1812, 8], fov: 50 }, { t: 15.6, p: [156, 1821, 1.7], l: [198, 1812, 7], fov: 50 },
        { t: 16.6, cut: true, p: [182.6, 1809.6, .7], l: 'muse', la: [0, .15], fov: 40 }, { t: BAM, p: [182.9, 1809.4, .75], l: 'muse', la: [0, .15], fov: 40 },
        { t: BAM + .02, cut: true, p: [179.5, 1806.5, .9], l: 'muse', la: [0, .6], fov: 52 }, { t: bar(2) - .25, p: [180, 1806, 1], l: 'muse', la: [0, .6], fov: 52 },
        { t: bar(2) - .2, cut: true, p: [174, 1817, .5], l: 'muse', la: [0, 4], fov: 60 }, { t: bar(3), p: [172, 1818, .7], l: 'muse', la: [0, 5], fov: 60 }] },

    { n: 4, name: 'Down the hill, and the montage', from: bar(3), to: bar(12), hour: 16.75,
      what: 'Off the knoll and down through the meadow toward the fence, lights going. Then the gameplay montage (recorded in play, cut in).',
      sound: 'The song.',
      beats: [
        { t: bar(3), text: 'He rolls off the knoll and away down the hill, light show going.' },
        { t: bar(7), text: 'MONTAGE (recorded in play, quick cuts on the beat): different places, stickers onto his shell, a poster peeled, the ping on the ground, a music video in his window, tuning in at a mast.', card: true } ],
      muse: [{ t: bar(3), x: 186, z: 1812.5 }, { t: bar(3) + 1.2, x: 194, z: 1799 }, { t: bar(5), x: 222, z: 1770 }, { t: bar(7), x: 262, z: 1735 }],
      cam: [{ t: bar(3), p: [214, 1788, 1.5], l: 'muse', la: [0, .6], fov: 50 }, { t: bar(5), p: [228, 1780, 1.6], l: 'muse', la: [0, .6], fov: 50 },
        { t: bar(5) + .02, cut: true, rel: [4.5, 1.2, -2.2], la: [8, .2], fov: 58 }, { t: bar(7), rel: [4.2, 1.1, -2], la: [8, .2], fov: 58 }] },

    { n: 5, name: 'Closed until further humans', from: bar(12), to: END, hour: 16.8,
      what: 'The back gate in the reserve fence, an arch like the one at the front, a board hung under it: CLOSED UNTIL FURTHER HUMANS. The reserve beyond.',
      sound: 'The song, to the end. His "whatevs".',
      beats: [
        { t: bar(12), text: 'He rolls up to the back gate in the fence.' },
        { t: bar(13) + .6, text: 'Stops. Looks up at the board: CLOSED UNTIL FURTHER HUMANS.', do: 'lookUp' },
        { t: bar(14) + .4, text: 'A "whatevs" noise.', do: 'whatevs' },
        { t: bar(15), text: 'Back to the music: he rolls on, under the sign.', do: 'lookAhead' },
        { t: bar(16), text: 'The camera pulls back to frame the sign, and him rolling off into the reserve, lights going, not a care in the world.' } ],
      muse: [{ t: bar(12), x: 416, z: 1642 }, { t: bar(13) + .3, x: 420, z: 1624 }, { t: bar(15), x: 420, z: 1624, face: 0 }, { t: bar(16) + .6, x: 420, z: 1594 }, { t: bar(17) + .5, x: 421, z: 1568 }, { t: END, x: 425, z: 1536 }],
      cam: [{ t: bar(12), p: [419, 1614, 1.4], l: 'muse', la: [0, .7], fov: 34 }, { t: bar(13) + .5, p: [418.5, 1611, 1.4], l: 'muse', la: [0, .9], fov: 40 },
        { t: bar(13) + .55, cut: true, p: [421.5, 1633, 1.0], l: [420, 1600, 10], fov: 52 }, { t: bar(16), p: [421.5, 1634, 1.1], l: [420, 1600, 9.5], fov: 52 },
        { t: END - 1.2, p: [422, 1676, 17], l: [424, 1560, 3], fov: 52 }] },
  ],
};
