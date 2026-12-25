// What a round is made of: the maps, the jobs, the twists and the coins. This file only decides; rounds.js runs the round and draws it.
// Whoever starts a round picks a map, a twist and a number (the seed), and from those three every player's game works out the very same jobs.
import { DOORS as HOLLOW, ROUNDS as HOLLOW_WAY, inHollow, height as hollowHeight } from './hollow-plan.js';
import { LAND as PINES, ROUNDS as PINES_WAY, inForest, height as pinesHeight } from './pines-plan.js';
import { LAND as CARNY, ROUNDS as CARNY_WAY, inCarnival } from './carnival-plan.js';
import { START as POOL, ROUNDS as POOL_WAY, inPool, FULL } from './pool-plan.js';
import { SECTOR } from './hunter.js';
import { inSector } from './sector-plan.js';

const { max, min, hypot, round, floor } = Math, clamp = (n, a, b) => min(b, max(a, n));
// at: where you arrive. spots: where jobs can be, which are places the monster walks to, so they can always be reached. far: how far from the arrival a job may be
export const MAPS = [
  { id: 'sector', name: 'Sector B', in: (x, z) => inSector(x, z), at: { x: -11, z: 29.5, yaw: -Math.PI / 2 }, spots: SECTOR.rounds.filter(s => !s.y), far: 60, y: () => 0 },
  { id: 'hollow', name: 'The dark forest', in: (x, z) => inHollow(x, z), at: { x: HOLLOW.cabin.x + HOLLOW.cabin.dx * .75, z: HOLLOW.cabin.z + HOLLOW.cabin.dz * .75, yaw: Math.atan2(HOLLOW.cabin.dx, HOLLOW.cabin.dz) }, spots: HOLLOW_WAY, far: 60, y: hollowHeight },
  { id: 'pines', name: 'The long road', in: (x, z) => inForest(x, z), at: { x: PINES.x, z: PINES.z, yaw: Math.PI * .6 }, spots: PINES_WAY, far: 72, y: pinesHeight },
  { id: 'carnival', name: 'The carnival', in: (x, z) => inCarnival(x, z), at: { x: CARNY.x, z: CARNY.z, yaw: Math.PI }, spots: CARNY_WAY, far: 80, y: () => 0 },
  { id: 'pool', name: 'The endless pool', in: (x, z) => inPool(x, z), at: { x: POOL.x, z: POOL.z, yaw: Math.PI }, spots: POOL_WAY, far: 75, y: () => FULL },
];

// The jobs. n: how many places one needs. ordered: one after the other. stay: seconds you must stay there. pairs: bring it from the first place to the second
export const JOBS = [
  { id: 'gather', name: 'Collect the lost bananas', short: 'bananas', n: [3, 5], color: 0xffd21f },
  { id: 'relay', name: 'Light the beacons in order', short: 'beacons', n: [3, 4], color: 0xff7a2a, ordered: true },
  { id: 'hold', name: 'Stand in the circles until they fill', short: 'circles', n: [2, 2], color: 0x4fd0ff, stay: 6 },
  { id: 'carry', name: 'Bring the crates to their spot', short: 'crates', n: [1, 2], color: 0x7dff6a, pairs: true },
];

// Twists change how a round feels. speed, gravity: yours. beast: how fast the monster is. see: how far you see. time: how long you get. pay: what it is worth. gold: one job place is worth three
export const PLAIN = { speed: 1, gravity: 1, beast: 1, see: 1, time: 1, pay: 1, gold: false };
export const TWISTS = [
  { id: 'plain', name: 'Normal night', say: 'No tricks this time' },
  { id: 'moon', name: 'Moon jump', say: 'You fall slowly', gravity: .42 },
  { id: 'sugar', name: 'Sugar rush', say: 'You and the monster are faster', speed: 1.3, beast: 1.22 },
  { id: 'fog', name: 'Thick fog', say: 'You cannot see far', see: .5, pay: 1.2 },
  { id: 'hungry', name: 'Hungry monster', say: 'It is faster than usual', beast: 1.18, pay: 1.35 },
  { id: 'sleepy', name: 'Sleepy monster', say: 'It is slow, but so little time', beast: .75, time: .72 },
  { id: 'hurry', name: 'Hurry up', say: 'Much less time, more coins', time: .65, pay: 1.4 },
  { id: 'gold', name: 'Golden job', say: 'One place is worth three', gold: true },
].map(t => ({ ...PLAIN, ...t }));

export const GATHER = 15, SHOW = 12; // seconds before a round starts, and how long the result stays
export const MOST = 12; // places in one round

// The same number always gives the same row of random numbers, on every computer
export function dice(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Picks something that has not come up lately: the last ones are left out, as many as half of all there are
export function fresh(n, past, rnd = Math.random) { const out = new Set(past.slice(-floor(n / 2))), left = Array.from({ length: n }, (_, i) => i).filter(i => !out.has(i)); return left[floor(rnd() * left.length)]; }

// A new round. past: { maps, twists }, the ones before, newest last. can: which maps there are
export function choose(past, rnd = Math.random, can = () => true) {
  const maps = MAPS.map((_, i) => i).filter(i => can(MAPS[i])), old = past.maps.map(i => maps.indexOf(i)).filter(i => i >= 0);
  return { map: maps[fresh(maps.length, old, rnd)], twist: fresh(TWISTS.length, past.twists, rnd), seed: 1 + floor(rnd() * 2147483646) };
}

// Everything about a round that follows from its map, twist and seed: its places with their jobs, and how long it takes
export function lay({ map, twist, seed }) {
  const M = MAPS[map], W = TWISTS[twist], rnd = dice(seed), pick = a => a.splice(floor(rnd() * a.length), 1)[0], kinds = JOBS.map((_, i) => i), tasks = [], jobs = [];
  const pool = M.spots.filter(s => { const d = hypot(s.x - M.at.x, s.z - M.at.z); return d > 5 && d < M.far; }), used = [];
  const spot = () => { let best = null, b = -1; for (let i = 0; i < 5 && pool.length; i++) { const s = pool[floor(rnd() * pool.length)], d = used.length ? min(...used.map(u => hypot(u.x - s.x, u.z - s.z))) : 9; if (d > b) { b = d; best = s; } } if (!best) return null; pool.splice(pool.indexOf(best), 1); used.push(best); return { x: best.x, z: best.z }; }; // the one of five that is furthest from the others
  for (let j = 0; j < 2; j++) {
    const kind = pick(kinds), J = JOBS[kind], n = J.n[0] + floor(rnd() * (J.n[1] - J.n[0] + 1)), job = { kind, tasks: [] };
    for (let i = 0; i < n && tasks.length < MOST; i++) { const at = spot(), to = J.pairs ? spot() : null; if (!at || J.pairs && !to) break; job.tasks.push(tasks.length); tasks.push({ kind, job: j, at, to, gold: false }); }
    if (job.tasks.length) jobs.push(job);
  }
  if (W.gold) tasks[floor(rnd() * tasks.length)].gold = true;
  // Time: the walk from place to place, nearest first, at an easy pace and with room for detours and a monster
  let p = M.at, way = 0, stay = 0; const go = q => { way += hypot(q.x - p.x, q.z - p.z); p = q; }, left = [...tasks]; while (left.length) { left.sort((a, b) => hypot(a.at.x - p.x, a.at.z - p.z) - hypot(b.at.x - p.x, b.at.z - p.z)); const q = left.shift(); go(q.at); if (q.to) go(q.to); stay += JOBS[q.kind].stay ?? 0; }
  const limit = round(clamp((45 + way / 1.5 + stay * 1.5) * W.time, 60, 360) / 5) * 5; return { ...M, map, twist: W, tasks, jobs, limit, all: (1 << tasks.length) - 1 };
}

// Coins. mine: the places you did (golden ones count three times). done: all that were done. left: the part of the time that was left. here: the part of the round you were in it. streak: rounds won in a row before this one
export function pay({ mine, done, total, won, left, here, streak, twist }) {
  if (!done || here <= 0) return 0; const team = done / total, sum = (mine * 9 + team * 40 + (won ? 40 + 30 * clamp(left, 0, 1) : 0)) * twist.pay * (1 + .1 * min(5, streak)) * clamp(here, 0, 1); return min(300, round(sum / 5) * 5);
}
export const FIRST = 100; // more for the first round you win each day
