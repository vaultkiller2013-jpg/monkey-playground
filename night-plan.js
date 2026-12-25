// What a night of Night Shift is made of: the maps, the monsters, the twists, the jobs, the loot and what it all pays. This file only decides; night.js runs the night.
// Whoever starts a night picks a map, a twist, a monster and a number (the seed). From those every player's game works out the very same jobs and loot.
// The maps are the ones that Become the Monster had (arena-plan.js).
import { ARENAS, HALF, walkable } from './arena-plan.js';
import { dice, PLAIN } from './rounds-plan.js';

const { max, min, hypot, round, floor, abs } = Math, clamp = (n, a, b) => min(b, max(a, n));
export const PREP = 9, OVER = 60, WAITS = [20, 5];        // seconds before the monster wakes up, how long overtime lasts, and the countdown in the room: while someone is still thinking about it, and when everyone stands in the ring
export const MOST_POT = 2000, KEEP = .25, BONUS = 50;     // the most coins you can have at risk, what is left of them when it catches you, and more for the first time you cash out each day
export const pays = n => n < 6 ? [1, 1, 1.3, 1.6, 2, 2.5][n] : min(4, 2.5 + (n - 5) * .3); // how much more night n pays

// kind: its model (monster.js). pace: how fast it is. all: it always runs on all fours
export const BEASTS = [
  { id: 'stoker', name: 'The Stoker', pace: .95 }, { id: 'skull', name: 'The Skull', pace: 1, all: true }, { id: 'barker', name: 'The Barker', pace: 1 },
  { id: 'guard', name: 'The Lifeguard', pace: 1.02 }, { id: 'flesh', name: 'The Flesh One', pace: .98 },
];
// speed, gravity: yours. beast: how fast it is. see: how far you see. time: how long you get. pay: what it is worth. dark: only your own lamp shines. rich: everything you find counts double
export const TWISTS = [
  { id: 'plain', name: 'Quiet night', say: 'No tricks tonight' },
  { id: 'dark', name: 'Lights out', say: 'The power is gone. Use your lamp', dark: true, pay: 1.25 },
  { id: 'moon', name: 'Low gravity', say: 'Everyone falls slowly', gravity: .42 },
  { id: 'sugar', name: 'Sugar rush', say: 'You are faster, and so is it', speed: 1.25, beast: 1.2 },
  { id: 'fog', name: 'Thick fog', say: 'You cannot see far', see: .55, pay: 1.2 },
  { id: 'hungry', name: 'Hungry monster', say: 'It runs faster tonight', beast: 1.1, pay: 1.35 },
  { id: 'sleepy', name: 'Sleepy monster', say: 'It is slow, but time is short', beast: .82, time: .75 },
  { id: 'rich', name: 'Payday', say: 'All loot is worth double', rich: true },
  { id: 'rush', name: 'Rush job', say: 'Much less time, more coins', time: .7, pay: 1.4 },
].map(t => ({ ...PLAIN, dark: false, rich: false, ...t }));

// The jobs. n: how many places one needs. ordered: one after the other. stay: seconds you must stay there. pairs: bring it from the first place to the second. loud: the monster comes to look
export const JOBS = [
  { id: 'trash', name: 'Pick up the trash', short: 'trash', n: [3, 4], color: 0x9fe05a },
  { id: 'lamps', name: 'Light the lanterns in order', short: 'lanterns', n: [3, 3], color: 0xff9a3a, ordered: true },
  { id: 'slime', name: 'Scrub the slime', short: 'slime', n: [2, 2], color: 0x4fe08a, stay: 3 },
  { id: 'valve', name: 'Close the valves', short: 'valves', n: [2, 2], color: 0xff5a4a, stay: 2, loud: true },
  { id: 'fuse', name: 'Bring the fuse to the fuse box', short: 'fuse', n: [1, 1], color: 0xffe04a, pairs: true, hold: 'Take the fuse to the fuse box' },
  { id: 'pizza', name: 'Deliver the pizza', short: 'pizza', n: [1, 2], color: 0xff7ab0, pairs: true, hold: 'Take the pizza to the table' },
];
// Loot, by how many there are in a night and what each is worth
export const LOOT = [{ id: 'bag', n: 7, worth: 4 }, { id: 'gem', n: 4, worth: 9 }, { id: 'gold', n: 1, worth: 25, loud: true }];
export const MOST = 12, LOOTS = LOOT.reduce((a, l) => a + l.n, 0), WAGE = 3; // places in one night, pieces of loot, and coins for each place you finish

// Everything about a night that follows from its map, twist, seed and number
export function lay({ map, twist, seed, n }) {
  const A = ARENAS[map], W = TWISTS[twist], rnd = dice(seed), pick = a => a.splice(floor(rnd() * a.length), 1)[0], kinds = JOBS.map((_, i) => i), tasks = [], jobs = [], pool = [...walkable(A).spots], used = [];
  const spot = tries => { let best = null, b = -1; for (let i = 0; i < tries && pool.length; i++) { const s = pool[floor(rnd() * pool.length)], d = used.length ? min(...used.map(u => hypot(u.x - s.x, u.z - s.z))) : 9; if (d > b) { b = d; best = s; } } if (!best) return null; pool.splice(pool.indexOf(best), 1); used.push(best); return { x: best.x, y: best.y, z: best.z }; }; // the one of a few that is furthest from the others
  for (let j = 0; j < (n < 3 ? 2 : 3); j++) {
    const kind = pick(kinds), J = JOBS[kind], many = J.n[0] + floor(rnd() * (J.n[1] - J.n[0] + 1)), job = { kind, tasks: [] };
    for (let i = 0; i < many && tasks.length < MOST; i++) { const at = spot(5), to = J.pairs ? spot(5) : null; if (!at || J.pairs && !to) break; job.tasks.push(tasks.length); tasks.push({ kind, job: j, at, to }); }
    if (job.tasks.length) jobs.push(job);
  }
  const loot = LOOT.flatMap((l, kind) => Array.from({ length: l.n }, () => ({ kind, at: spot(3), worth: l.worth * (W.rich ? 2 : 1) }))).filter(l => l.at), exit = rnd() < .5 ? 0 : 1; // the way out: behind you, or on the far side behind the monster
  // Time: the walk from place to place, nearest first, at an easy pace and with room for hiding and looking around
  let p = A.start, way = 0, stay = 0; const go = q => { way += hypot(q.x - p.x, q.z - p.z); p = q; }, left = [...tasks]; while (left.length) { left.sort((a, b) => hypot(a.at.x - p.x, a.at.z - p.z) - hypot(b.at.x - p.x, b.at.z - p.z)); const q = left.shift(); go(q.at); if (q.to) go(q.to); stay += JOBS[q.kind].stay ?? 0; } go(A.outs[exit]);
  return { A, map, twist: W, tasks, jobs, loot, exit: A.outs[exit], limit: round(clamp((75 + way / 1.5 + stay * 1.5) * W.time, 90, 270) / 5) * 5, all: (1 << tasks.length) - 1 };
}
const count = n => { let c = 0; for (; n; n &= n - 1) c++; return c; };
export const haul = (L, n, done, loot) => floor((count(done & L.all) * WAGE + L.loot.reduce((a, l, i) => a + (loot >> i & 1 ? l.worth : 0), 0)) * pays(n) * L.twist.pay); // what the crew has made so far

// ---- where a monster can walk on a map: the ground with its low decks, the upper floor, and the ramps between the two (buildPaths in hunter.js)
const flat = b => !b.air && b.y1 <= .5 && min(b.x1 - b.x0, b.z1 - b.z0) > 1.6 && !b.ghost;            // boardwalks, hut floors and wagons: it stands on these
const near = (b, x, z) => hypot(max(b.x0 - x, 0, x - b.x1), max(b.z0 - z, 0, z - b.z1));
export function terrain(a) {
  const floors = a.boxes.filter(flat), steps = a.planks.filter(([p, q]) => max(p[1], q[1]) < .6), ramps = a.planks.filter(([p, q]) => abs(p[1] - q[1]) > 2).map(([p, q, w]) => ({ p: p[1] < q[1] ? p : q, q: p[1] < q[1] ? q : p, w })), deck = max(...ramps.map(r => r.q[1]));
  const height = (x, z) => { let y = 0; for (const b of floors) { const d = near(b, x, z); if (d < .35) y = max(y, b.y1 * (1 - d / .35)); } for (const [p, q, w] of steps) { const dx = q[0] - p[0], dz = q[2] - p[2], l = hypot(dx, dz), t = ((x - p[0]) * dx + (z - p[2]) * dz) / l, o = abs((x - p[0]) * dz - (z - p[2]) * dx) / l; if (t > 0 && t < l && o < w / 2) y = max(y, p[1] + (q[1] - p[1]) * t / l); } return y; };
  const under = ramps.map(({ p, q, w }) => { const k = min(1, 1.9 / q[1]), x = p[0] + (q[0] - p[0]) * k, z = p[2] + (q[2] - p[2]) * k, wide = p[0] === q[0] ? [w / 2, 0] : [0, w / 2]; return { x0: min(p[0], x) - wide[0], x1: max(p[0], x) + wide[0], z0: min(p[2], z) - wide[1], z1: max(p[2], z) + wide[1], y0: 0, y1: 1 }; }); // it cannot walk through the low end of a ramp
  const logs = a.rods.flatMap(([p, q, r]) => { const n = Math.ceil(hypot(q[0] - p[0], q[2] - p[2]) / .4); return Array.from({ length: n + 1 }, (_, i) => ({ x: p[0] + (q[0] - p[0]) * i / n, z: p[2] + (q[2] - p[2]) * i / n, r, top: 1 })); });
  const off = (d, p, q) => { const l = hypot(q[0] - p[0], q[2] - p[2]); return { x: p[0] - (q[0] - p[0]) / l * d, z: p[2] - (q[2] - p[2]) / l * d }; };
  const out = a.round ? (x, z) => hypot(x - a.x, z - a.z) > HALF - 1 : (x, z) => abs(x - a.x) > a.wx - .4 || abs(z - a.z) > HALF - .4;
  return { area: { x0: a.x - HALF, x1: a.x + HALF, z0: a.z - HALF, z1: a.z + HALF, top: 9 }, lair: [a.den.x, a.den.z], safe: out, block: () => false, height, deck, planks: true, ramps: ramps.map(({ p, q }) => [off(.75, p, q), off(.7, q, p)]), decks: b => abs(b.y1 - deck) < .01, posts: () => [...a.posts, ...logs], tight: () => false, solids: [...a.boxes.filter(b => !b.air && !flat(b)), ...under], rounds: walkable(a).spots.filter((s, i) => s.y > 1 || i % 3 === 0) };
}
