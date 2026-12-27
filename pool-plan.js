// The flooded pool halls of dreamcore, as plain data: halls and basins under pale tiles, half under water. A pair of blue doors in the hallway leads here.
// Everything here says where things stand and what is solid. pool.js draws it and runs the game in it.
// The map is a grid of squares of 3 metres. Each is a wall, a dry deck, shallow water you wade through, or a deep basin you swim in.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), lerp = (a, b, t) => a + (b - a) * t;

import { moved } from './fast.js';
export const CELL = 3, N = 32, O = { x: 430, z: 300, r: CELL * N / 2 }; // the size of a square, how many there are each way, their middle, and how far they reach from it
export const X0 = O.x - O.r, Z0 = O.z - O.r;
export const inPool = (x, z, m = 0) => Math.abs(x - O.x) < O.r + m && Math.abs(z - O.z) < O.r + m;
export const FULL = -.15, EMPTY = -3.2; // where the water stands, and where it is once it has run out
export const DRY = 0, SHALLOW = -.75, DEEP = -2.6; // how high the floors are
export const WALL = '#', DECK = '.', WADE = '~', SWIM = 'O';

const grid = Array.from({ length: N }, () => Array(N).fill(WALL)), roof = Array.from({ length: N }, () => Array(N).fill(3.6)), light = Array.from({ length: N }, () => Array(N).fill(0));
const put = (what, x0, z0, x1, z1, h) => { for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { grid[j][i] = what; if (h) roof[j][i] = h; } }, sky = (x0, z0, x1, z1, dx = 2, dz = 2) => { for (let j = z0; j < z1; j += dz) for (let i = x0; i < x1; i += dx) light[j][i] = 1; };
// passages first, then the rooms over them
put(WADE, 9, 4, 13, 6); put(WADE, 19, 3, 23, 5); put(WADE, 4, 8, 6, 14); put(WADE, 4, 13, 9, 15); put(WADE, 15, 5, 17, 12); put(WADE, 26, 9, 28, 17); put(WADE, 23, 15, 28, 17); put(WADE, 28, 9, 30, 21);
put(WADE, 5, 18, 9, 20); put(WADE, 3, 23, 5, 27); put(WADE, 23, 20, 26, 22); put(WADE, 15, 21, 17, 26); put(WADE, 8, 28, 14, 30); put(WADE, 18, 28, 24, 30);
put(WADE, 1, 1, 10, 9, 5.4); put(SWIM, 3, 3, 8, 7); put(DECK, 1, 1, 3, 3);                                   // the north-west pool
put(WADE, 12, 1, 20, 6, 4.6); put(DECK, 12, 1, 14, 3); put(DECK, 18, 4, 20, 6);                               // the hall of pillars
put(WADE, 22, 1, 31, 10, 6.4); put(SWIM, 24, 3, 29, 8); put(DECK, 22, 8, 24, 10); put(DECK, 29, 1, 31, 3);    // the slide pool
put(WADE, 8, 11, 24, 22, 8.6); put(SWIM, 11, 14, 21, 19); put(DECK, 8, 11, 10, 13); put(DECK, 22, 20, 24, 22); put(DECK, 22, 11, 24, 12); put(DECK, 8, 20, 10, 22); // the great hall
put(WADE, 1, 15, 6, 24, 4.2); put(DECK, 1, 19, 3, 21);                                                       // the forest of pillars
put(WADE, 1, 25, 9, 31, 5.0); put(SWIM, 3, 27, 7, 30); put(DECK, 7, 25, 9, 27);                               // the south-west pool
put(WADE, 23, 20, 31, 31, 5.4); put(SWIM, 25, 23, 29, 28); put(DECK, 29, 29, 31, 31); put(DECK, 23, 20, 25, 21); // the south-east pool
put(WADE, 13, 25, 19, 30, 4.2); put(DECK, 13, 26, 19, 30); put(WADE, 13, 28, 14, 30); put(WADE, 18, 28, 19, 30); // where you come in
sky(4, 3, 8, 7); sky(13, 2, 20, 5, 3, 2); sky(24, 3, 30, 9); sky(10, 13, 23, 21, 3, 2); sky(2, 17, 6, 23, 2, 3); sky(3, 27, 8, 30); sky(25, 23, 30, 29); sky(15, 27, 18, 28); sky(27, 12, 28, 15, 1, 2); sky(15, 8, 16, 11, 1, 2); sky(10, 28, 11, 29); sky(20, 28, 21, 29);
export { grid, roof, light };
export const col = x => clamp(Math.floor((x - X0) / CELL), 0, N - 1), row = z => clamp(Math.floor((z - Z0) / CELL), 0, N - 1), kindAt = (x, z) => grid[row(z)][col(x)], roofAt = (x, z) => roof[row(z)][col(x)];
const LOW = { [WALL]: DRY, [DECK]: DRY, [WADE]: SHALLOW, [SWIM]: DEEP };
export const height = (x, z) => LOW[kindAt(x, z)], floorOfKind = k => LOW[k];
const at = (i, j) => [X0 + i * CELL, Z0 + j * CELL]; // the corner of a square

// ---- the places
{ /* pillars stand on corners of the grid */ }
const PILLARS = []; const pillars = (x0, z0, x1, z1, dx, dz, r = .42) => { for (let j = z0; j <= z1; j += dz) for (let i = x0; i <= x1; i += dx) { const [x, z] = at(i, j); PILLARS.push({ x, z, r }); } };
pillars(14, 2, 18, 5, 2, 3, .36); pillars(2, 16, 5, 23, 1.5, 1.75, .30); pillars(10, 13, 22, 20, 4, 7, .62); pillars(2, 8, 9, 8, 7, 1, .4); pillars(23, 9, 30, 9, 7, 1, .4); pillars(24, 22, 30, 29, 6, 7, .4);
export const COLUMNS = PILLARS.filter(p => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => kindAt(p.x + a * .5, p.z + b * .5) === WADE)); COLUMNS.forEach(p => { p.top = roofAt(p.x + .1, p.z + .1); });
export const DOOR = { x: O.x, z: Z0 + 30 * CELL - .3, dx: 0, dz: -1 };  // the way back to the hallway
export const PLUGS = [[5.5, 5], [26.5, 5.5], [16, 16.5], [5, 28.5], [27, 25.5]].map(([i, j]) => { const [x, z] = at(i, j); return { x, z }; }); // in the middle of each basin
export const CHAIR = { x: X0 + 9 * CELL, z: Z0 + 12 * CELL, turn: Math.PI * .75 };    // his chair in the great hall. Nobody sits in it
export const LAIR = { x: X0 + 10.5 * CELL, z: Z0 + 20 * CELL };
export const ROUNDS = [[2, 8], [8.5, 2], [9, 5], [13, 5], [17, 2.5], [16, 8], [21, 4], [23.3, 2], [29.6, 8.6], [27, 12], [29, 15], [25, 16], [10.5, 13], [16, 12.7], [21.5, 13.2], [21.8, 19.5], [16, 20], [10.5, 19.6], [6.5, 14], [5, 10], [3, 17], [2, 22.3], [5, 19], [4, 25.5], [2, 26], [8, 28.7], [11, 29], [21, 29], [24, 28.6], [24, 22.4], [30, 22], [29.6, 26], [16, 23]].map(([i, j]) => { const [x, z] = at(i, j); return { x, z, y: 0 }; });

// ---- signs, each on a solid wall: [x and z in squares, which way it faces, how high, which picture]
export const SIGNS = [[14, 25, 0, 1, 2.0, 2], [5.5, 1, 0, 1, 1.6, 0], [26.5, 1, 0, 1, 1.6, 1], [12.5, 11, 0, 1, 2.3, 2], [8, 16.5, 1, 0, 1.7, 3], [31, 25.5, -1, 0, 1.7, 1]].map(([i, j, dx, dz, y, n]) => { const [x, z] = at(i, j); return { x: x + dx * .08, y, z: z + dz * .08, dx, dz, n }; });

// ---- steps: broad ones from the shallow water to a deck, and long ones down into each basin. [where the top edge is, which way it goes down, how long, how wide, from, to]
export const STEPS = [];
const steps = (i, j, dx, dz, down) => { const [x, z] = at(i, j); STEPS.push({ x, z, dx, dz, w: 1.8, run: down ? 3.9 : 1.7, y0: down ? SHALLOW : DRY, y1: down ? DEEP : SHALLOW, n: down ? 10 : 5 }); };
for (const [i, j, dx, dz] of [[3, 1.5, 1, 0], [1.6, 3, 0, 1], [14, 2, 1, 0], [18, 5, -1, 0], [23, 8, 0, -1], [30, 3, 0, 1], [10, 12, 1, 0], [9, 13, 0, 1], [22, 21, -1, 0], [23, 20, 0, -1], [22, 11.5, -1, 0], [10, 21, 1, 0], [9, 20, 0, -1], [1.5, 21, 0, 1], [2, 19, 0, -1], [8, 27, 0, 1], [7, 26, -1, 0], [29, 30, -1, 0], [30, 29, 0, -1], [24, 21, 0, 1], [14.5, 26, 0, -1], [17.5, 26, 0, -1], [16, 26, 0, -1], [14, 29, -1, 0], [18, 29, 1, 0]]) steps(i, j, dx, dz, false);
for (const [i, j, dx, dz] of [[4, 7, 0, -1], [7.4, 3, 0, 1], [24, 4, 1, 0], [28.4, 8, 0, -1], [11, 15, 1, 0], [21, 18, -1, 0], [16, 19, 0, -1], [3, 29.4, 1, 0], [6.4, 27, 0, 1], [25, 24, 1, 0], [28.4, 28, 0, -1]]) steps(i, j, dx, dz, true);

export const LIP = .45, stepY = (s, d) => lerp(s.y0, s.y1, clamp((d - LIP) / (s.run - LIP), 0, 1)); // the first bit is level with the edge, so your feet are up before your body meets the side of the deck

// ---- the monster keeps to the water, so every dry deck is safe
export const dry = (x, z) => { const k = kindAt(x, z); return k === DECK || k === WALL; };
export const beyond = (x, z) => [[-.75, 0], [.75, 0], [0, -.75], [0, .75]].some(([a, b]) => dry(x + a, z + b));
const soft = new Float32Array((N + 1) * (N + 1)); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { let s = 0, n = 0; for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const k = grid[j + b]?.[i + a]; if (k === WADE || k === SWIM) { s += LOW[k]; n++; } } soft[j * (N + 1) + i] = n ? s / n : SHALLOW; }
export function bed(x, z) { // the floor as he wades over it: a gentle slope where a basin begins
  const a = clamp((x - X0) / CELL, 0, N - .001), b = clamp((z - Z0) / CELL, 0, N - .001), i = Math.floor(a), j = Math.floor(b), k = j * (N + 1) + i, u = a - i, w = b - j; return lerp(lerp(soft[k], soft[k + 1], u), lerp(soft[k + N + 1], soft[k + N + 2], u), w);
}

// ---- everything solid. Only what is near you is handed to the rest of the game
const box = (x0, y0, z0, x1, y1, z1, sound = 'tile') => ({ x0, y0, z0, x1, y1, z1, sound });
function merge(key, make) { // squares of the same sort become a few big boxes
  const out = [], done = new Set(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = key(i, j); if (k === null || done.has(j * N + i)) continue; let w = 1, h = 1; const same = (a, b) => a < N && b < N && !done.has(b * N + a) && key(a, b) === k; while (same(i + w, j)) w++; grow: while (j + h < N) { for (let a = i; a < i + w; a++) if (!same(a, j + h)) break grow; h++; } for (let b = j; b < j + h; b++) for (let a = i; a < i + w; a++) done.add(b * N + a); const [x0, z0] = at(i, j), [x1, z1] = at(i + w, j + h); out.push(make(k, x0, z0, x1, z1)); } return out;
}
export const WALLS = merge((i, j) => grid[j][i] === WALL ? 1 : null, (_, x0, z0, x1, z1) => box(x0, DEEP - 1, z0, x1, 10, z1, 'wall')); // what nobody can look through
const PARTS = [...WALLS, ...merge((i, j) => grid[j][i] === DECK ? 1 : null, (_, x0, z0, x1, z1) => box(x0, DEEP - 1, z0, x1, DRY, z1)), ...merge((i, j) => grid[j][i] === WADE ? 1 : null, (_, x0, z0, x1, z1) => box(x0, DEEP - 1, z0, x1, SHALLOW, z1)), ...merge((i, j) => grid[j][i] === WALL ? null : roof[j][i], (h, x0, z0, x1, z1) => box(x0, h, z0, x1, h + 2, z1, 'wall'))];
{ const c = CHAIR; PARTS.push(box(c.x - .5, DRY, c.z - .5, c.x + .5, 2.1, c.z + .5, 'wood')); }
export const POOL = Array.from({ length: 44 }, () => box(0, -99, 0, 0, -99, 0));
const last = { x: 1e9, z: 1e9 }; export function bring(x, z) {
  if (Math.hypot(x - last.x, z - last.z) < 1.5) return; last.x = x; last.z = z; if (inPool(x, z)) moved(); const far = b => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)), l = inPool(x, z) ? PARTS.map(b => [far(b), b]).filter(q => q[0] < 13).sort((a, b) => a[0] - b[0]) : [];
  POOL.forEach((b, i) => { if (!l[i]) { b.y0 = b.y1 = -99; return; } const { x0, y0, z0, x1, y1, z1, sound } = l[i][1]; Object.assign(b, { x0, y0, z0, x1, y1, z1, sound }); });
}
export function solids() {
  const on = (s, d) => [s.x + s.dx * d, stepY(s, d) + .02, s.z + s.dz * d], planks = STEPS.flatMap(s => [[on(s, -.25), on(s, LIP), s.w, { t: .3 }], [on(s, LIP), on(s, s.run), s.w, { t: .3 }]]), posts = COLUMNS.map(p => ({ x: p.x, z: p.z, r: p.r, top: p.top, climbTo: 0 }));
  return { boxes: POOL, posts, planks };
}
export function keepIn(p) { p.x = clamp(p.x, X0 + 2, X0 + CELL * N - 2); p.z = clamp(p.z, Z0 + 2, Z0 + CELL * N - 2); p.y = Math.min(p.y, roofAt(p.x, p.z) - .1); }
export const surface = () => 'tile';

// ---- the lifeguard's world, for hunter.js. He wades the water and never climbs onto the dry decks
export const POOL_MAP = {
  area: { x0: X0, x1: X0 + CELL * N, z0: Z0, z1: Z0 + CELL * N, top: 9 }, cell: .6, girth: [.5, .95],
  lair: [LAIR.x, LAIR.z], rounds: ROUNDS,
  safe: (x, z) => dry(x, z),                 // on a dry deck he cannot reach you
  block: (x, z) => kindAt(x, z) === WALL,    // and he keeps out of the walls
  posts: () => COLUMNS.map(p => ({ x: p.x, z: p.z, r: p.r })),
  deck: 99, planks: false, height: (x, z) => bed(x, z), tight: () => false,
  keys: ['lo', 'lg', 'lb'], pace: .92, haste: 1.5, leaves: true,
  mild: () => 0, hint: 'The lifeguard saw you! Climb out onto the dry tiles',
  voice: { monster_growl: 'whistle', monster_roar: 'whistle', monster_catch: 'splash', monster_step: 'paddle' }, // his whistle, a big splash when he grabs you, and wading steps
  tune: { sight: 22, ears: 16, tired: 20, seen: 90, wide: 1.5 },
};
export const START = { x: X0 + 16 * CELL, z: Z0 + 28 * CELL }; // in the shallow entry room, where you come in and go back when caught
