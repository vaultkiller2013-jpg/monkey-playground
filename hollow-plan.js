// The map of Level 2, the dark forest behind the vault of Sector B. This file only holds where everything is: hollow.js draws it and runs the game in it.
// It lies in the hills west of the jungle, where nobody can walk, inside a ring of cliffs. u and w are metres from its middle.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

export const O = { x: -62, z: -14, r: 21.8, edge: 25, lid: 9.5 }; // its middle, how far you can walk, how far it reaches, and how high you can get
export const inHollow = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.edge + m;
const X = u => O.x + u, Z = w => O.z + w;

// ---- the places
export const CABIN = { x: X(0), z: Z(18), w: 2.1, d: 1.7, h: 2.5, door: .75 };      // half its width and depth. The door faces the forest
export const GATE = { x: X(0), z: Z(-18.6), half: 1.9, h: 3.4 };                   // the way out, which the bells open
export const TOWER = { x: X(-12), z: Z(-7), half: 1.45, y: 3.4, foot: X(-4.4) };   // foot: where its ramp starts
export const RING = { x: X(12.5), z: Z(-4), r: 3.3 };
export const MINE = { x: X(-15.4), z0: Z(2.6), z1: Z(11.6), half: 1.15, h: 2.35 };
export const LAIR = { x: X(15), z: Z(9.5) };
export const DENS = [{ x: X(6.6), z: Z(8.2), dx: 0, dz: -1 }, { x: X(-4.6), z: Z(-12.4), dx: 1, dz: 0 }, { x: X(-5.6), z: Z(4.2), dx: 1, dz: 0 }]; // low stones to hide under. dx, dz: the open side
export const DEN = { half: .75, long: 1.05, h: 1.3, wall: .34 };
export const BELLS = [{ x: TOWER.x, y: TOWER.y + 1.1, z: TOWER.z, name: 'watchtower' }, { x: RING.x, y: 1.15, z: RING.z, name: 'stone circle' }, { x: MINE.x, y: 1.2, z: (MINE.z0 + MINE.z1) / 2, name: 'mine' }];
// The ghost lights. A bell sleeps until its light has been caught HOPS times: it flits from one spot to the next, and then into the bell. Another row of spots every visit
export const HOPS = 3, WISPS = [
  { name: 'blue', hue: 0x5ab4ff, spots: [[2.4, 12], [-8.4, .8], [6, -11.2], [-3, -6]] },
  { name: 'green', hue: 0x5dff9a, spots: [[9, 12.3], [-1, 1], [-8, -10.8], [9, -2.4]] },
  { name: 'pink', hue: 0xff7ad0, spots: [[-7, 13.6], [5.6, 1.4], [-.4, -9], [-12.6, 14.4]] },
].map(w => ({ ...w, spots: w.spots.map(([u, z]) => [X(u), Z(z)]) })); // one for each bell, in the same order
export const LANTERNS = [[CABIN.x, 2.0, CABIN.z - .2, 1.5], [CABIN.x + 1.15, 1.9, CABIN.z - CABIN.d - .35, 1], [MINE.x + .8, 1.9, MINE.z0 - .25, .75], [MINE.x + .8, 1.9, MINE.z1 + .25, .6]]; // warm lights: where and how strong
// The doors between here and the rest of the game. to: where you come out. dx, dz: the way out of each. half: how wide
export const DOORS = {
  vault: { x: -50.86, z: 56.9, dx: 1, dz: 0, half: .75, to: 'cabin' },
  cabin: { x: CABIN.x, z: CABIN.z + CABIN.d - .22, dx: 0, dz: -1, half: .7, to: 'lobby', inside: true }, gate: { x: GATE.x, z: GATE.z - 1.9, dx: 0, dz: 1, half: 1.6, to: 'lobby', inside: true },
  lobby: { x: -4.9, z: 29.5, dx: 1, dz: 0, half: 0 },
};
export const PATHS = [[[0, 16], [.4, 10], [-.6, 3], [.5, -4], [-.4, -10], [0, -18.4]], [[-.6, 3], [6, 1.4], [9.6, -2.6]], [[.5, -4], [-2.6, -6.6], [-5, -7]], [[.4, 10], [-6, 13.4], [-12.4, 14.4], [-15.4, 13]], [[-15.4, 1.6], [-12, .2], [-6, 1], [-.6, 3]], [[.4, 10], [4, 12.2], [11, 12.4], [15, 9.5]], [[-.4, -10], [6.5, -11.4], [12, -8]]].map(p => p.map(([u, w]) => [X(u), Z(w)]));
export const offWay = (x, z) => { let m = 1e9; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], dx = p[i][0] - a, dz = p[i][1] - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - a - dx * t, z - b - dz * t)); } return m; };

// The white portal to dreamcore is hidden in one of these four corners, another one each time (hollow.js picks it). dx, dz: the way out of it
export const CORNERS = [[16.83, -11.35, -.559, -.829], [-11.35, -16.83, -.656, .755], [12.5, 16, .375, -.927], [-9.39, 17.66, -.035, -.999]].map(([u, w, dx, dz]) => ({ x: X(u), z: Z(w), dx, dz })); // north-east, north-west, south-east, south-west

// ---- the ground: gentle bumps, level where something is built
const FLAT = [[CABIN.x, CABIN.z, 3], [GATE.x, GATE.z, 3.2], [TOWER.x, TOWER.z, 2.2], [TOWER.foot, TOWER.z, 1], [(TOWER.x + TOWER.foot) / 2, TOWER.z, 2], [RING.x, RING.z, 2], [MINE.x, MINE.z0, 1.6], [MINE.x, (MINE.z0 + MINE.z1) / 2, 3], [MINE.x, MINE.z1, 1.6], ...DENS.map(d => [d.x, d.z, 1.6]), ...CORNERS.map(c => [c.x, c.z, 2.2])];
export function height(x, z) {
  const u = x - O.x, w = z - O.z; let k = 1; for (const [a, b, r] of FLAT) k = Math.min(k, clamp((Math.hypot(x - a, z - b) - r) / 2.2, 0, 1)); if (!k) return 0;
  return k * k * (3 - 2 * k) * (.15 * Math.sin(u * .37 + 1) * Math.cos(w * .31) + .08 * Math.sin(u * .83 + w * .52) + .04 * Math.sin(u * 1.7 - w * 1.3));
}
export function keepIn(p) { const x = p.x - O.x, z = p.z - O.z, r = Math.hypot(x, z); p.y = Math.min(p.y, O.lid); if (r > O.r) { p.x = O.x + x * O.r / r; p.z = O.z + z * O.r / r; } }

// ---- where the monster cannot get you
const within = (p, x, z, m) => { const a = p.dx ? DEN.long : DEN.half, b = p.dx ? DEN.half : DEN.long; return Math.abs(x - p.x) < a + m && Math.abs(z - p.z) < b + m; };
export const inCabin = (x, z, m = 0) => Math.abs(x - CABIN.x) < CABIN.w + m && Math.abs(z - CABIN.z) < CABIN.d + m;
export const inDen = (x, z, m = 0) => DENS.some(d => within(d, x, z, m));
export const safe = (x, z) => inCabin(x, z, .12) || inDen(x, z, .08) || z < GATE.z - .1 && Math.abs(x - GATE.x) < GATE.half + .3 ;
export const beyond = (x, z) => Math.hypot(x - O.x, z - O.z) > O.r - .5; // too near the cliffs for its shoulders

// ---- trees and rocks. The same for everyone, so they come from a fixed row of numbers
let seed = 4211; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const built = (x, z, m) => inCabin(x, z, m + .5) || inDen(x, z, m + .5) || Math.hypot(x - TOWER.x, z - TOWER.z) < 2.3 + m || Math.abs(z - TOWER.z) < 1 + m && x > TOWER.x && x < TOWER.foot + .8 || Math.hypot(x - RING.x, z - RING.z) < RING.r + .9 + m || Math.abs(x - MINE.x) < MINE.half + 1.1 + m && z > MINE.z0 - 1 && z < MINE.z1 + 1 || Math.abs(x - GATE.x) < 6 && z < GATE.z + 1.5 || Math.hypot(x - LAIR.x, z - LAIR.z) < 2.6 + m;
export const TREES = [], ROCKS = [], LOGS = [];
for (let i = 0; i < 9000 && ROCKS.length < 13; i++) { const a = R(0, 6.283), d = Math.sqrt(R()) * 20.5, x = X(Math.cos(a) * d), z = Z(Math.sin(a) * d), r = R(.5, 1.15); if (built(x, z, r) || offWay(x, z) < r + .9 || ROCKS.some(q => Math.hypot(q.x - x, q.z - z) < 5)) continue; ROCKS.push({ x, z, r, h: r * R(.75, 1.5), spin: R(0, 6) }); }
for (let i = 0; i < 9000 && LOGS.length < 5; i++) { const a = R(0, 6.283), d = Math.sqrt(R()) * 18, x = X(Math.cos(a) * d), z = Z(Math.sin(a) * d), way = R(0, 3.14), l = R(1.3, 2), r = R(.2, .28), ends = [-1, -.5, 0, .5, 1].map(k => [x + Math.cos(way) * l * k, z + Math.sin(way) * l * k]); if (ends.some(([p, q]) => built(p, q, .5) || offWay(p, q) < .8 || ROCKS.some(o => Math.hypot(o.x - p, o.z - q) < o.r + .6)) || LOGS.some(q => Math.hypot(q.x - x, q.z - z) < 6)) continue; LOGS.push({ x, z, way, l, r, ends }); }
for (let i = 0; i < 30000 && TREES.length < 140; i++) { const a = R(0, 6.283), d = Math.sqrt(R()) * 21.4, x = X(Math.cos(a) * d), z = Z(Math.sin(a) * d), r = R(.17, .4), fir = R() < .4; if (built(x, z, .5) || offWay(x, z) < 1.05 + r || TREES.some(q => Math.hypot(q.x - x, q.z - z) < 1.35 + (r + q.r)) || ROCKS.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r + .5) || LOGS.some(q => q.ends.some(([p, s]) => Math.hypot(p - x, s - z) < .9))) continue; TREES.push({ x, z, r, fir, h: fir ? R(7, 10.5) : R(5.5, 8.5), spin: R(0, 6.283), lean: R(-.06, .06), seed: Math.floor(R(1, 1e6)) }); }
export const STONES = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283 + .5; return { x: RING.x + Math.cos(a) * RING.r, z: RING.z + Math.sin(a) * RING.r, r: .42, h: [2.3, 1.7, 2.6, 2.1, 1.3, 2.5, 1.9][i], a }; });
// where something may look at you from
export const EYES = [[-18.5, 1.1, -3], [17.5, 1, 3], [-8, .9, 15.5], [9.5, 1.3, -14.5], [-9, 1, -16], [18.6, 1.2, -9], [-18.8, .9, -10], [4.5, 1.1, 3.6], [-9.5, .9, 7.5], [10.4, 1.2, 15.4], [3.6, .9, -14.2]].map(([u, y, w]) => [X(u), y, Z(w)]);
export const ROUNDS = [[15, 9.5], [9, 12.3], [2.4, 12], [0, 7], [-7, 13.6], [-12.6, 14.4], [-15.4, 7], [-13.4, .4], [-8.4, .8], [-1, 1], [5.6, 1.4], [9, -2.4], [12.5, -5.8], [11.4, -8.8], [6, -11.2], [-.4, -9], [0, -15.4], [-3, -6], [-8, -10.8], [-14.6, -10.6], [-8, -4.4], [17, 0]].map(([u, w]) => ({ x: X(u), z: Z(w), y: 0 }));

// ---- everything solid, in the shapes world.js uses
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'wood', more) => boxes.push({ x0, x1, y0, y1, z0, z1, sound, ...more });
  { const { x, z, w, d, h, door } = CABIN, t = .16; box(x - w - t, 0, z - d - t, x - w, h, z + d + t); box(x + w, 0, z - d - t, x + w + t, h, z + d + t); box(x - w, 0, z + d, x + w, h, z + d + t); box(x - w, 0, z - d - t, x - door, h, z - d); box(x + door, 0, z - d - t, x + w, h, z - d); box(x - door, 2.05, z - d - t, x + door, h, z - d); box(x - w - .35, h, z - d - .5, x + w + .35, h + .14, z + d + .35); }
  { const { x, z, half, h } = GATE; for (const s of [-1, 1]) { const a = x + s * half, b = x + s * 7.5; box(Math.min(a, b), 0, z - 6, Math.max(a, b), 5, z + .4, 'rock'); } box(x - half, h, z - 6, x + half, 5, z + .4, 'rock'); }
  { const { x, z, half, y, foot } = TOWER; for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * (half - .1) - .1, 0, z + b * (half - .1) - .1, x + a * (half - .1) + .1, y + 2.2, z + b * (half - .1) + .1); box(x - half, y - .12, z - half, x + half, y, z + half); box(x - half - .25, y + 2.2, z - half - .25, x + half + .25, y + 2.34, z + half + .25);
    for (const b of [-1, 1]) box(x - half, y, z + b * (half - .05) - .05, x + half, y + .55, z + b * (half - .05) + .05); box(x - half, y, z - half, x - half + .1, y + .55, z + half); planks.push([[foot, .02, z], [x + half - .02, y, z], 1.15]); }
  { const { x, z0, z1, half, h } = MINE; for (const s of [-1, 1]) box(s < 0 ? x - half - .9 : x + half, 0, z0, s < 0 ? x - half : x + half + .9, h + .7, z1, 'rock'); box(x - half, h, z0, x + half, h + .7, z1, 'rock'); }
  for (const { x, z, dx, dz } of DENS) { const { half: a, long: l, h, wall: t } = DEN, put = (p0, y0, q0, p1, y1, q1) => dx ? box(x + Math.min(p0 * dx, p1 * dx), y0, z + q0, x + Math.max(p0 * dx, p1 * dx), y1, z + q1, 'rock') : box(x + q0, y0, z + Math.min(p0 * dz, p1 * dz), x + q1, y1, z + Math.max(p0 * dz, p1 * dz), 'rock'); put(-l, 0, -a - t, l, h, -a); put(-l, 0, a, l, h, a + t); put(-l - t, 0, -a - t, -l, h, a + t); put(-l - t - .1, h, -a - t - .1, l + .15, h + .38, a + t + .1); } // p: towards the open side
  for (const s of STONES) posts.push({ x: s.x, z: s.z, r: s.r, top: s.h, climbTo: 0 }); for (const s of [-1, 1]) posts.push({ x: RING.x + s * .75, z: RING.z, r: .07, top: 1.75, climbTo: 0, wood: true });
  for (const t of TREES) posts.push({ x: t.x, z: t.z, r: t.r, top: 1e3, climbTo: height(t.x, t.z) + 3.4 }); for (const q of ROCKS) posts.push({ x: q.x, z: q.z, r: q.r * .92, top: height(q.x, q.z) + q.h, climbTo: 0 });
  for (const l of LOGS) { const [a, b] = [l.ends[0], l.ends[4]], y = p => height(p[0], p[1]) + l.r * .8; rods.push([[a[0], y(a), a[1]], [b[0], y(b), b[1]], l.r]); }
  return { boxes, posts, planks, rods };
}
// For the monster's own map (hunter.js): what else it has to walk around, as round spots
export const BLOCKS = [...LOGS.flatMap(l => l.ends.map(([x, z]) => ({ x, z, r: l.r }))), ...Array.from({ length: 10 }, (_, i) => ({ x: TOWER.foot - i * .7 + .1, z: TOWER.z, r: .6 })), ...CORNERS.map(({ x, z }) => ({ x, z, r: .8 }))];
