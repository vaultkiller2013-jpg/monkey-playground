// What a round of Become the Monster is made of: the maps, the jobs, the twists, the monsters and what you earn. This file only decides; rounds.js runs the round.
// Whoever starts a round picks a map, a twist and a number (the seed), and from those three every player's game works out the very same jobs.
import { ARENAS, walkable } from './arena-plan.js';

const { max, min, hypot, round, floor } = Math, clamp = (n, a, b) => min(b, max(a, n));
// at: where the monkeys start. spots: where jobs can be, which are places you can walk to
export const MAPS = ARENAS.map(a => ({ id: a.id, name: a.name, in: a.in, at: a.start, den: a.den, a, get spots() { return walkable(a).spots; } }));

// The monsters, from the first one you get to the last. at: the level that unlocks it. speed: how fast it runs. tug: how many seconds it pulls before a head comes off. far: how much further it reaches
export const BEASTS = [
  { id: 'stoker', at: 1, name: 'THE STOKER', say: 'Slow and strong', speed: .98, tug: 1.35, far: 0 },
  { id: 'skull', at: 3, name: 'THE SKULL', say: 'Quick on all fours', speed: 1.06, tug: 1.3, far: 0 },
  { id: 'barker', at: 5, name: 'THE BARKER', say: 'Very long arms', speed: 1.03, tug: 1.15, far: .5 },
  { id: 'guard', at: 8, name: 'THE LIFEGUARD', say: 'Fast, with a quick grip', speed: 1.09, tug: 1, far: .2 },
  { id: 'flesh', at: 11, name: 'THE FLESH ONE', say: 'Big and very fast', speed: 1.14, tug: 1, far: .2 },
  { id: 'siren', at: 15, name: 'MAYDAY', say: 'The biggest of them all', speed: 1.13, tug: .8, far: .5 },
];
// Levels. Each one takes a little more than the one before. You get points for everything you do in a round
export const need = level => 80 + 30 * level;
export function levelOf(xp) { let level = 1, left = max(0, xp); while (level < 99 && left >= need(level)) { left -= need(level); level++; } return { level, left, need: need(level) }; }
export const HEAD = 12, SHOW = 9, VOTE = 30, HURRY = 8, BOTS = 3;                    // seconds the monkeys get to hide, how long the result stays, how long the vote takes, how long it still takes once everyone has voted, and how many plush monkeys you chase when you play alone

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
  { id: 'moon', name: 'Moon jump', say: 'Everyone falls slowly', gravity: .42 },
  { id: 'sugar', name: 'Sugar rush', say: 'Everyone is faster', speed: 1.25, beast: 1.22 },
  { id: 'fog', name: 'Thick fog', say: 'You cannot see far', see: .55, pay: 1.2 },
  { id: 'hungry', name: 'Hungry monster', say: 'The monster is faster', beast: 1.12, pay: 1.35 },
  { id: 'sleepy', name: 'Sleepy monster', say: 'The monster is slow, but time is short', beast: .85, time: .72 },
  { id: 'hurry', name: 'Hurry up', say: 'Much less time, more coins', time: .65, pay: 1.4 },
  { id: 'gold', name: 'Golden job', say: 'One place is worth three', gold: true },
].map(t => ({ ...PLAIN, ...t }));

export const MOST = 12; // places in one round

// The same number always gives the same row of random numbers, on every computer
export function dice(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Picks something that has not come up lately: the last ones are left out, as many as half of all there are
export function fresh(n, past, rnd = Math.random) { const out = new Set(past.slice(-floor(n / 2))), left = Array.from({ length: n }, (_, i) => i).filter(i => !out.has(i)); return left[floor(rnd() * left.length)]; }

// Everything about a round that follows from its map, twist and seed: its places with their jobs, and how long it takes
export function lay({ map, twist, seed }) {
  const M = MAPS[map], W = TWISTS[twist], rnd = dice(seed), pick = a => a.splice(floor(rnd() * a.length), 1)[0], kinds = JOBS.map((_, i) => i), tasks = [], jobs = [];
  const pool = [...M.spots], used = [];
  const spot = () => { let best = null, b = -1; for (let i = 0; i < 5 && pool.length; i++) { const s = pool[floor(rnd() * pool.length)], d = used.length ? min(...used.map(u => hypot(u.x - s.x, u.z - s.z))) : 9; if (d > b) { b = d; best = s; } } if (!best) return null; pool.splice(pool.indexOf(best), 1); used.push(best); return { x: best.x, y: best.y, z: best.z }; }; // the one of five that is furthest from the others
  for (let j = 0; j < 2; j++) {
    const kind = pick(kinds), J = JOBS[kind], n = J.n[0] + floor(rnd() * (J.n[1] - J.n[0] + 1)), job = { kind, tasks: [] };
    for (let i = 0; i < n && tasks.length < MOST; i++) { const at = spot(), to = J.pairs ? spot() : null; if (!at || J.pairs && !to) break; job.tasks.push(tasks.length); tasks.push({ kind, job: j, at, to, gold: false }); }
    if (job.tasks.length) jobs.push(job);
  }
  if (W.gold) tasks[floor(rnd() * tasks.length)].gold = true;
  // Time: the walk from place to place, nearest first, at an easy pace and with room for hiding
  let p = M.at, way = 0, stay = 0; const go = q => { way += hypot(q.x - p.x, q.z - p.z); p = q; }, left = [...tasks]; while (left.length) { left.sort((a, b) => hypot(a.at.x - p.x, a.at.z - p.z) - hypot(b.at.x - p.x, b.at.z - p.z)); const q = left.shift(); go(q.at); if (q.to) go(q.to); stay += JOBS[q.kind].stay ?? 0; }
  const limit = round(clamp((55 + way / 1.6 + stay * 1.5) * W.time, 75, 240) / 5) * 5; return { M, id: M.id, name: M.name, map, twist: W, tasks, jobs, limit, all: (1 << tasks.length) - 1 };
}

// Points and coins for a round. mine: the jobs you did (golden ones count three times). out: your head came off. rips: the heads you pulled off. here: the part of the round you were in it
export function earn({ monster, won, mine, out, rips, crowd, here, solo, twist, streak }) {
  if (here < .1 && !rips && !mine) return { xp: 0, coins: 0 }; const all = monster && crowd ? rips / crowd : 0, xp = 20 + (monster ? rips * 35 + all * 30 + (won ? 60 : 0) : mine * 14 + (out ? 0 : 40) + (won ? 40 : 0)), k = (solo ? .6 : 1) * twist.pay; return { xp: round(xp * k / 5) * 5, coins: min(300, round(xp * k * (solo ? .5 : 1) * (1 + .1 * min(5, streak)) * .8 / 5) * 5) };
}
export const FIRST = 100; // more coins for the first round you win each day
