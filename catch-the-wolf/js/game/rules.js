// Pure game rules: no DOM, no canvas. Everything here takes data in and
// returns data out, so it can be unit-tested and rebalanced from JSON.

import { randInt, pick, shuffle } from '../engine/util.js';
import { WOOL, tintPalette, colorDistance, registerWool, registerFace } from '../art/palette.js';
import { noteCatch, noteBought } from './achievements.js';

export const db = { game: null, tells: [], breeds: [], names: [], items: [], itemRules: {}, world: null, achievements: null, specialManifest: null };

export async function loadData(base = './data/', version = '') {
  const get = async (f) => {
    const res = await fetch(`${base}${f}?v=${version}`);
    if (!res.ok) throw new Error(`${f}: HTTP ${res.status}`);
    return res.json();
  };
  const [game, tells, breeds, items, world, achievements] = await Promise.all(['game', 'tells', 'breeds', 'items', 'world', 'achievements'].map((f) => get(`${f}.json`)));
  db.world = world;
  db.achievements = achievements;
  db.items = items.items;
  db.itemRules = { maxToys: items.maxToys ?? 6, maxFoodOut: items.maxFoodOut ?? 4 };
  db.game = game;
  db.tells = tells.tells;
  db.breeds = breeds.breeds;
  db.names = breeds.names;
  await loadSpecialBreeds(version);
  return db;
}

// The special sheep join the breed list: priced in data/specials.json, drawn from the
// pictures described by assets/special/manifest.json. They are never picked by tier
// (inRounds false); pickSpecial() decides when an owned one joins a flock.
async function loadSpecialBreeds(version) {
  try {
    const [man, prices] = await Promise.all([
      fetch(`./assets/special/manifest.json?v=${version}`).then((r) => { if (!r.ok) throw new Error('manifest'); return r.json(); }),
      fetch(`./data/specials.json?v=${version}`).then((r) => { if (!r.ok) throw new Error('specials'); return r.json(); }),
    ]);
    db.specialManifest = man;
    for (const [id, info] of Object.entries(prices.sheep)) {
      const m = man.sheep[id];
      if (!m) continue;
      registerWool(`sp-${id}`, m.woolHex);
      registerFace(`sp-${id}`, m.faceHex, m.muzzleHex);
      db.breeds.push({ id, name: m.name, price: info.price, special: true, inRounds: false, description: m.description, look: { special: id, wool: `sp-${id}`, face: `sp-${id}` } });
    }
  } catch (e) {
    console.warn('special sheep unavailable', e);   // the game still plays without them
  }
}

// --- special sheep in the flock ----------------------------------------------------
export const specialBreeds = () => db.breeds.filter((b) => b.special);
export function ownedSpecials(save) {
  const ids = new Set(specialBreeds().map((b) => b.id));
  return [...new Set(save.farm.map((a) => a.breed).filter((id) => ids.has(id)))];
}
// Which of the specials you own join this flock. Lightly weighted (game.json specials):
// each owned special has its own modest chance, less if it appeared in the last few rounds,
// and none that was in the round just before; at most `maxPerRound` at once.
// `recent` is the specials of the last rounds, newest first: [[ids], [ids], ...].
export function pickSpecials(owned, recent = [], rnd = Math.random) {
  const C = db.game.specials;
  if (!C || !owned.length) return [];
  const last = recent[0] || [], seen = recent.slice(0, C.memory ?? 4).flat();
  const picked = [];
  for (const id of shuffle([...owned])) {
    if (picked.length >= (C.maxPerRound ?? 3)) break;
    if (last.includes(id)) continue;
    if (rnd() < (C.each ?? 0.2) * (seen.includes(id) ? C.recentWeight ?? 0.5 : 1)) picked.push(id);
  }
  return picked;
}
export function noteSpecials(save, ids) {
  save.recentSpecials = [ids, ...(save.recentSpecials || [])].slice(0, db.game.specials?.memory ?? 4);
}

export function tierFor(streak) {
  let idx = 0;
  db.game.tiers.forEach((t, i) => { if (streak >= t.minStreak) idx = i; });
  return { index: idx, ...db.game.tiers[idx] };
}

export const breedById = (id) => db.breeds.find((b) => b.id === id);

// --- calendar -------------------------------------------------------------------
// Where a streak sits in the year: season, time of day, which set (day) of
// the season, and which of the time's rounds (each time lasts roundsPerTime).
export const roundsPerTime = () => Math.max(1, db.world.roundsPerTime || 1);
export const roundsPerDay = () => db.world.times.length * roundsPerTime();
export function calendarFor(streak) {
  const W = db.world, rpt = roundsPerTime(), perSet = roundsPerDay(), perSeason = perSet * W.setsPerSeason;
  const seasonIdx = Math.floor(streak / perSeason) % W.seasons.length;
  const within = streak % perSeason;
  const set = Math.floor(within / perSet);
  const slot = Math.floor((within % perSet) / rpt);
  const time = W.times[slot];
  const season = W.seasons[seasonIdx];
  const year = Math.floor(streak / (perSeason * W.seasons.length));
  return { season, time, set, year, slot, round: within % rpt };
}

// A small deterministic hash, for choices that must survive leaving and
// coming back (hungry round, weather) but change from run to run.
function hash2(a, b) {
  let h = (a * 2654435761 + b * 40503) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

// Special rounds, once a day each (game.json hungryWolf / wolfPack): which
// round of the day is decided by the run's seed and the day, so it can't be
// predicted from run to run but stays put if you leave and come back. The two
// never share a round.
function dayRounds(cfg) {
  const rpt = roundsPerTime();
  if (!cfg?.everyDay) return [];
  return (cfg.times || []).map((id) => db.world.times.findIndex((t) => t.id === id)).filter((i) => i >= 0)
    .flatMap((slot) => Array.from({ length: rpt }, (_, r) => slot * rpt + r));
}
function specialRounds(day, runSeed) {
  const hungryPool = dayRounds(db.game.hungryWolf);
  const hungry = hungryPool.length ? hungryPool[hash2(runSeed, day) % hungryPool.length] : -1;
  const packPool = dayRounds(db.game.wolfPack).filter((r) => r !== hungry);
  const pack = packPool.length ? packPool[hash2(runSeed + 101, day) % packPool.length] : -1;
  return { hungry, pack };
}
// 'hungry', 'pack' or null for this streak.
export function specialRound(streak, runSeed = 0) {
  const perDay = roundsPerDay(), sp = specialRounds(Math.floor(streak / perDay), runSeed), at = streak % perDay;
  return at === sp.hungry ? 'hungry' : at === sp.pack ? 'pack' : null;
}
export const isHungryRound = (streak, runSeed = 0) => specialRound(streak, runSeed) === 'hungry';

// Weather holds for the whole time of day, so a stretch of rounds feels like
// one dawn or one rainy noon rather than a reroll every catch.
export function pickWeather(cal, streak = 0, runSeed = 0) {
  const pool = cal.season.weather[Math.min(cal.set + cal.year, cal.season.weather.length - 1)];
  return pool[hash2(runSeed + 1, Math.floor(streak / roundsPerTime())) % pool.length];
}

// Hidden speed bonus: a flat extra pelt (game.json speedBonus) for a quick find,
// more time allowed at harder tiers. Returns { band: 'fast' | 'quick' | 'slow', bonus }.
export function speedBonus(streak, seconds) {
  const [fast, quick] = tierFor(streak).quick || [4, 8];
  const B = db.game.speedBonus || {};
  if (seconds <= fast) return { band: 'fast', bonus: B.fast ?? 0 };
  if (seconds <= quick) return { band: 'quick', bonus: B.quick ?? 0 };
  return { band: 'slow', bonus: 0 };
}
export const itemById = (id) => db.items.find((i) => i.id === id);

// Pick the wolf fur that contrasts most with the fleece, so an ear, tail or
// patch always reads: a black wolf under grey wool, a grey wolf otherwise.
function wolfFurFor(look) {
  return look.wool === 'ash' ? 'black' : 'grey';
}

function blocked(tell, look) {
  return (tell.notWith || []).some((rule) => {
    const [k, v] = rule.split(':');
    return v === undefined ? Boolean(look[k]) : look[k] === v;
  });
}

// A colour tell must leave the fake fleece clearly unlike every other breed
// in the flock, or it would just look like one more breed.
// Checked against every breed that can turn up in a round, not just this
// flock: players learn the breeds, so a fake that looks like a Rose Sheep reads
// as "a Rose Sheep", not as a slip.
function tintClash(t, wolfLook) {
  const strength = t.tells.tint;
  if (!strength) return false;
  const fake = tintPalette(WOOL[wolfLook.wool] || WOOL.cream, strength).base;
  const clearance = db.game.tintClearance ?? 50;
  const wools = new Set(db.breeds.filter((b) => b.inRounds).map((b) => b.look.wool));
  return [...wools].some((w) => w !== wolfLook.wool && colorDistance(fake, (WOOL[w] || WOOL.cream).base) < clearance);
}

// Can this tell be used on this wolf's costume in this flock?
const usable = (t, wolfLook, looks, opts) => !blocked(t, wolfLook) && !(opts.colorSafe && t.colorOnly) && !tintClash(t, wolfLook);

// Tells the generator may use: within the tier's subtlety band and readable
// on the wolf's costume.
export function eligibleTells(tier, wolfLook, looks, opts = {}) {
  const [lo, hi] = tier.subtlety;
  return db.tells.filter((t) => t.subtlety >= lo && t.subtlety <= hi && usable(t, wolfLook, looks, opts));
}

// Pick a tell: a group first (so the three patch variants count as one idea),
// then a variant within it.
function pickTell(tells) {
  const groups = new Map();
  for (const t of tells) {
    const g = t.group || t.id;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(t);
  }
  return pick(pick([...groups.values()]));
}

// One disguised wolf: a breed's costume plus one slip.
function makeWolf(tier, breeds, looks, opts) {
  const wb = pick(breeds);
  let tells = eligibleTells(tier, wb.look, looks, opts);
  if (!tells.length) tells = db.tells.filter((t) => usable(t, wb.look, looks, opts));
  if (!tells.length) tells = db.tells.filter((t) => !t.notWith && !t.tells.tint); // data blocks everything: safe fallback
  const tell = pickTell(tells);
  return { look: { ...wb.look, breed: wb.id, wolfFur: wolfFurFor(wb.look), tells: { ...tell.tells } }, isWolf: true, tell };
}

// Build one round. Returns { tier, sheep: [{ look, isWolf, tell? }], tell, pack? }.
// opts.colorSafe skips tells that are only a colour difference.
// opts.maxSheep caps the flock so sheep stay big enough to read on small screens.
// opts.pack: a Wolf Pack round, several wolves (each with its own slip) among fewer sheep.
export function makeRound(streak, opts = {}) {
  if (opts.pack) return makePackRound(streak, opts);
  const tier = tierFor(streak);
  // Prefer breeds with different wool, so "4 breeds" looks like 4.
  const special = opts.special !== undefined ? opts.special : pickSpecials(opts.owned || [], opts.recent || []);
  const breeds = roundBreeds(tier), sps = specialsFor(special);
  const looks = breeds.map((b) => ({ ...b.look }));
  // The wolf wears one breed's costume; tells are judged against that costume.
  const wolf = makeWolf(tier, [...breeds, ...sps], looks, opts);
  const count = Math.max(2, Math.min(randInt(tier.sheep[0], tier.sheep[1]), (opts.maxSheep ?? 99) - 1));
  const sheep = [];
  const slots = specialSlots(sps, count);
  for (let i = 0; i < count; i++) {
    const breed = slots[i] || breeds[i % breeds.length];
    sheep.push({ look: { ...breed.look, breed: breed.id }, isWolf: false });
  }
  sheep.push({ look: wolf.look, isWolf: true });
  shuffle(sheep);
  return { tier, sheep, tell: wolf.tell, specials: sps.map((b) => b.id), weather: pickWeather(calendarFor(streak), streak, opts.runSeed) };
}

// The regular breeds in this flock (a special sheep is added on top by specialFor).
function roundBreeds(tier) {
  const pool = db.breeds.filter((b) => b.inRounds && (b.minTier ?? 0) <= tier.index);
  const want = Math.max(1, tier.mixedBreeds || 1);
  const breeds = [];
  for (const b of shuffle([...pool])) if (breeds.length < want && !breeds.some((x) => x.look.wool === b.look.wool)) breeds.push(b);
  for (const b of pool) if (breeds.length < want && !breeds.includes(b)) breeds.push(b);
  return breeds;
}
// The picked specials' breeds (an id, a list of ids, or nothing). Each joins the flock as one
// sheep among the regular ones, or two when it is the only one in a big flock; they never fill
// the flock, and may also be the wolf's costume.
const specialsFor = (ids) => [].concat(ids || []).map((id) => db.breeds.find((b) => b.id === id && b.special)).filter(Boolean);
function specialSlots(sps, count) {
  const slots = sps.map((b) => b);
  if (sps.length === 1 && count >= 8) slots.push(sps[0]);
  return slots.slice(0, Math.max(0, count - 1));
}

function makePackRound(streak, opts) {
  const tier = tierFor(streak), P = db.game.wolfPack;
  const special = opts.special !== undefined ? opts.special : pickSpecials(opts.owned || [], opts.recent || []);
  const breeds = roundBreeds(tier), sps = specialsFor(special);
  const looks = breeds.map((b) => ({ ...b.look }));
  // More wolves at harder tiers; the flock shrinks to make room for them.
  const top = Math.max(1, db.game.tiers.length - 1);
  const room = (opts.maxSheep ?? 99) - 1;
  let wolves = Math.round(P.wolves[0] + (P.wolves[1] - P.wolves[0]) * (tier.index / top));
  wolves = Math.max(2, Math.min(wolves, room - 2));
  const flock = Math.max(2, Math.min(Math.round(randInt(tier.sheep[0], tier.sheep[1]) * (P.sheepShare ?? 0.6)), room - wolves));
  const sheep = [];
  const slots = specialSlots(sps, flock);
  for (let i = 0; i < flock; i++) {
    const breed = slots[i] || breeds[i % breeds.length];
    sheep.push({ look: { ...breed.look, breed: breed.id }, isWolf: false });
  }
  for (let i = 0; i < wolves; i++) sheep.push(makeWolf(tier, [...breeds, ...sps], looks, opts));
  shuffle(sheep);
  return { tier, sheep, tell: sheep.find((x) => x.isWolf).tell, pack: true, packSize: wolves, specials: sps.map((b) => b.id), weather: pickWeather(calendarFor(streak), streak, opts.runSeed) };
}

// A Wolf Pack wolf that isn't the last one: its pelts, but the streak only
// moves when the whole pack is caught (catchWolf on the last).
export function catchPackWolf(save, tell) {
  const gained = db.game.wolfPack?.peltsPerWolf ?? 1;
  noteCatch(save, tell, false);
  save.pelts += gained;
  save.wolvesCaught += 1;
  return { gained };
}

// --- outcomes ----------------------------------------------------------------
// Each mutates the save data and returns what the UI needs to show.

export function catchWolf(save, seconds = Infinity, tell = null) {
  const tier = tierFor(save.streak);
  const { band, bonus: extra } = speedBonus(save.streak, seconds);
  const gained = (tier.pelts ?? 1) + extra;
  noteCatch(save, tell, band === 'fast');
  save.pelts += gained;
  save.streak += 1;
  save.wolvesCaught += 1;
  const newRecord = save.streak > save.bestStreak && save.streak >= 3;
  save.bestStreak = Math.max(save.bestStreak, save.streak);
  const after = tierFor(save.streak);
  const promptShop = !save.shopPromptShown && save.pelts >= db.game.shopPromptAt;
  if (promptShop) save.shopPromptShown = true;
  const every = db.world.bonusEvery || roundsPerDay();
  const bonus = save.streak > 0 && save.streak % every === 0; // a Wolf Stampede is due
  const before = calendarFor(save.streak - 1), now = calendarFor(save.streak);
  const seasonUp = now.season.id !== before.season.id ? now.season : null;
  return { gained, extra, speed: band, tierUp: after.index > tier.index ? after : null, promptShop, newRecord, bonus, seasonUp };
}

export function mistake(save) {
  const m = db.game.mistake;
  const lostPelts = m.mode === 'classic' ? save.pelts : Math.min(save.pelts, m.peltCost ?? 0);
  const lostStreak = save.streak;
  save.pelts -= lostPelts;
  save.streak = 0;
  save.mistakes += 1;
  save.runSeed = Math.floor(Math.random() * 1e9); // a new run: the hungry wolf turns up at new times
  return { lostPelts, lostStreak };
}

export const hintCost = (save) => tierFor(save.streak).hintCost ?? db.game.hint.cost;
export function canHint(save) { return save.pelts >= hintCost(save); }
export function spendHint(save) {
  if (!canHint(save)) return false;
  save.pelts -= hintCost(save);
  return true;
}

// Shop.
export function buy(save, breedId) {
  const b = breedById(breedId);
  if (!b || b.price == null) return { ok: false, reason: 'unknown' };
  if (save.farm.length >= db.game.farmCap) return { ok: false, reason: 'full' };
  if (save.pelts < b.price) return { ok: false, reason: 'pelts', need: b.price - save.pelts };
  save.pelts -= b.price;
  const used = new Set(save.farm.map((s) => s.name));
  const free = db.names.filter((n) => !used.has(n));
  const name = free.length ? pick(free) : `${pick(db.names)} ${save.farm.length + 1}`;
  const animal = { uid: save.nextUid++, breed: b.id, name, x: 0.3 + Math.random() * 0.4, y: 0.35 + Math.random() * 0.3 };
  save.farm.push(animal);
  noteBought(save, b.id);
  return { ok: true, animal };
}

// Farm goodies. Food goes into the pantry (placed from the farm tray); toys go
// straight onto the farm, rolling in through the gate.
export function buyItem(save, id) {
  const it = itemById(id);
  if (!it) return { ok: false, reason: 'unknown' };
  if (it.kind === 'toy' && save.toys.length >= db.itemRules.maxToys) return { ok: false, reason: 'toys' };
  if (save.pelts < it.price) return { ok: false, reason: 'pelts', need: it.price - save.pelts };
  save.pelts -= it.price;
  if (it.kind === 'food') save.pantry[id] = (save.pantry[id] || 0) + 1;
  else save.toys.push({ uid: save.nextUid++, item: id, x: 0.5, y: 0.97, isNew: true });
  return { ok: true, item: it };
}

// Foods that can also be used on a hunt (items.json → lure), and spending one:
// the same pantry stock serves the farm and the hunt.
export const lureItems = () => db.items.filter((i) => i.kind === 'food' && i.lure);
export function spendFood(save, id) {
  if (!(save.pantry[id] > 0)) return false;
  save.pantry[id] -= 1;
  return true;
}

// Take one food out of the pantry and put it on the farm at (x, y) in 0..1 farm coords.
export function placeFood(save, id, x, y) {
  const it = itemById(id);
  if (!it || !(save.pantry[id] > 0)) return null;
  if (save.foods.length >= db.itemRules.maxFoodOut) return null;
  save.pantry[id] -= 1;
  const food = { uid: save.nextUid++, item: id, x, y, remaining: it.amount };
  save.foods.push(food);
  return food;
}

// Let a farm sheep go to a neighbour's farm, refunding part of its price.
export function releaseRefund(animal) {
  const b = breedById(animal?.breed);
  return Math.floor((b?.price ?? 0) * (db.game.releaseRefund ?? 0));
}
export function release(save, uid) {
  const animal = save.farm.find((s) => s.uid === uid);
  if (!animal) return 0;
  const refund = releaseRefund(animal);
  save.farm = save.farm.filter((s) => s.uid !== uid);
  save.pelts += refund;
  return refund;
}

// The round in progress is kept in the save so leaving (menu, shop, reload)
// can't reroll a hard flock for free.
export function storeRound(save, round, hinted) {
  save.round = { streak: save.streak, tellId: round.tell.id, tierIndex: round.tier.index, hinted, weather: round.weather, elapsed: 0, pack: !!round.pack, packSize: round.sheep.filter((x) => x.isWolf).length, sheep: saveSheep(round.sheep) };
}
// The flock as stored: a pack wolf keeps its own tell id.
export function saveSheep(list) {
  return list.map((s) => ({ look: s.look, isWolf: s.isWolf, ...(s.tell ? { tellId: s.tell.id } : {}) }));
}
export function restoreRound(save) {
  const r = save.round;
  if (!r || r.streak !== save.streak) return null;
  const tell = db.tells.find((t) => t.id === r.tellId);
  if (!tell || !Array.isArray(r.sheep) || !r.sheep.some((s) => s.isWolf)) return null;
  const sheep = r.sheep.map((s) => ({ look: { ...s.look }, isWolf: s.isWolf, ...(s.tellId ? { tell: db.tells.find((t) => t.id === s.tellId) || tell } : {}) }));
  return { round: { tier: tierFor(save.streak), tell, weather: r.weather, pack: !!r.pack, packSize: r.packSize || 1, sheep }, hinted: !!r.hinted, elapsed: r.elapsed || 0 };
}
export function clearRound(save) { delete save.round; }
