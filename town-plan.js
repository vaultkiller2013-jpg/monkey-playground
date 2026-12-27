// The first place in dreamcore, as plain data: a huge valley of green hills with the same yellow house all over it, two water towers and six water pumps.
// Everything here says where things stand and what is solid. town.js draws it and runs the game in it. u and w are metres from its middle.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

import { moved } from './fast.js';
export const O = { x: 430, z: 0, r: 150, edge: 180, lid: 60, sky: 78 }; // its middle, how far you can walk, how far it reaches, how high you can get, and how high up you fall from
export const FALL = { on: false }; // while you fall out of the sky, there is no roof over the world
export const inTown = (x, z, m = 0) => Math.abs(x - O.x) < O.edge + m && Math.abs(z - O.z) < O.edge + m;
const X = u => O.x + u, Z = w => O.z + w;
let seed = 7331; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };

// ---- the places
export const LANDING = { x: X(0), z: Z(12), r: 5 };                 // where you come down
export const SPEAKER = { x: X(0), z: Z(-11), w: 2.3, d: 1.1, h: 5.2 };   // half its width and depth. It faces south, towards where you land
export const BOARD = { x: X(6.2), z: Z(-7.6), turn: -.35 };          // the map
export const HOME = { x: X(-13), z: Z(5), dx: 1, dz: 0 };            // the white portal back to the forest
export const DEEP = { x: X(18), z: Z(-116), dx: 0, dz: 1 };          // the door with the red question mark, on a hill in the north
export const TOWERS = [{ x: X(-80), z: Z(-66), name: 'west' }, { x: X(84), z: Z(64), name: 'east' }], TANK = { legs: 3.1, y: 11.5, h: 4.6, r: 4 }; // legs: how far out they stand. y: where the tank begins
export const PUMPS = [[-122, 14, 0], [-34, -128, 0], [-58, 104, 0], [66, -92, 1], [131, -6, 1], [34, 122, 1]].map(([u, w, tower]) => ({ x: X(u), z: Z(w), tower })); // tower: which of the two it fills
export const LAIR = { x: X(26), z: Z(-34) };

// Gravel paths from place to place, bent a little
const line = (...p) => { const out = []; for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i], l = Math.hypot(c - a, d - b), n = Math.max(2, Math.round(l / 5)), bow = Math.min(9, l * .12) * ((i % 2) * 2 - 1); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const t = k / n, s = Math.sin(t * Math.PI) * bow; out.push([X(a + (c - a) * t - (d - b) / l * s), Z(b + (d - b) * t + (c - a) / l * s)]); } } return out; };
export const PATHS = [
  line([0, 12], [2, 0], [10, -30], [6, -62], [16, -92], [18, -112]), line([2, 0], [-30, 2], [-62, -8], [-96, 6], [-119, 14]), line([-30, 2], [-52, -30], [-68, -54], [-76, -61]), line([6, -62], [-14, -92], [-32, -124]),
  line([10, -30], [44, -46], [58, -74], [65, -89]), line([2, 0], [36, 8], [72, -6], [104, -14], [128, -6]), line([36, 8], [58, 34], [76, 52], [81, 60]), line([0, 12], [4, 48], [20, 84], [33, 118]), line([4, 48], [-28, 66], [-54, 101]),
  line([-62, -8], [-72, 34], [-28, 66]), line([72, -6], [92, -44], [58, -74]), line([20, 84], [62, 92], [100, 96], [81, 68]),
];
const segment = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const far = (x, z) => { let m = 1e9; for (const p of PATHS) for (let i = 1; i < p.length; i++) m = Math.min(m, segment(x, z, p[i - 1], p[i])); return m; };

// ---- the houses. All the same, turned one of four ways. Its own coordinates: the pointed side looks along +z and the door is in the middle of the +x side
export const HOUSE = { w: 3.6, d: 4.3, t: .18, floor: .1, room: 2.75, eave: 5.9, peak: 9.3, door: .75, top: 2.25 }; // half its width and depth, and how high things are
export const HOUSES = [];
{ // most stand beside a path, a few all alone
  const spots = [[X(0), Z(2), 15], [HOME.x, HOME.z, 9], [DEEP.x, DEEP.z, 15], ...TOWERS.map(t => [t.x, t.z, 27]), ...PUMPS.map(p => [p.x, p.z, 12]), [LAIR.x, LAIR.z, 9]];
  for (let i = 0; i < 40000 && HOUSES.length < 76; i++) {
    const a = R(0, 6.2832), d = Math.sqrt(R()) * 141, x = X(Math.cos(a) * d), z = Z(Math.sin(a) * d), f = far(x, z); if (f < 8.4 || f > (HOUSES.length < 60 ? 21 : 60) || spots.some(([p, q, r]) => Math.hypot(p - x, q - z) < r) || HOUSES.some(h => Math.hypot(h.x - x, h.z - z) < 17.5)) continue;
    let best = null, m = 1e9; for (const p of PATHS) for (const [q, s] of p) { const e = Math.hypot(q - x, s - z); if (e < m) { m = e; best = [q - x, s - z]; } } // the door looks towards the path
    const turn = Math.abs(best[0]) > Math.abs(best[1]) ? (best[0] > 0 ? 0 : 2) : best[1] > 0 ? 3 : 1; HOUSES.push({ x, z, turn, n: HOUSES.length, tone: R() });
  }
}
const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1]; // turn: quarter turns
export const fromHouse = (h, x, z) => [h.x + x * COS[h.turn] + z * SIN[h.turn], h.z - x * SIN[h.turn] + z * COS[h.turn]];
export const toHouse = (h, x, z) => { const p = x - h.x, q = z - h.z; return [p * COS[h.turn] - q * SIN[h.turn], p * SIN[h.turn] + q * COS[h.turn]]; };
const CELL = 24, hash = new Map(), key = (i, j) => i * 4096 + j; for (const h of HOUSES) { const i = Math.floor(h.x / CELL), j = Math.floor(h.z / CELL); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = key(i + a, j + b); (hash.get(k) ?? hash.set(k, []).get(k)).push(h); } }
const none = [], about = (x, z) => hash.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? none; // the houses that could be near this spot
export const houseAt = (x, z, m = 0) => { for (const h of about(x, z)) { const [a, b] = toHouse(h, x, z); if (Math.abs(a) < HOUSE.w + m && Math.abs(b) < HOUSE.d + m) return h; } return null; };

// ---- the ground: hills on a grid of squares, so that feet stand exactly on what is drawn
export const STEP = 2.5, HALF = 74, SIDE = HALF * 2 + 1; // the size of a square, and how many there are to each side of the middle
const HILLS = [[-80, -66, 64, 21], [84, 64, 62, 19], [18, -116, 36, 10], [-112, 74, 44, 12], [112, -92, 46, 13], [-20, 126, 40, 9], [46, 26, 34, 6], [-46, 36, 36, 7], [-12, -50, 32, 5], [122, 22, 36, 8], [-128, -26, 34, 8], [40, -62, 30, 5], [44, 106, 32, 7]];
const PADS = [[LANDING.x, Z(0), 14, 10], [HOME.x, HOME.z, 4, 7], [DEEP.x, DEEP.z, 4, 9], ...TOWERS.map(t => [t.x, t.z, 5.6, 9]), ...PUMPS.map(p => [p.x, p.z, 3.4, 7]), ...HOUSES.map(h => [h.x, h.z, 7.6, 7])]; // level spots: [x, z, level this far, sloping for this much more]
const wild = (x, z) => { const u = x - O.x, w = z - O.z, r = Math.hypot(u, w); let h = 2 * Math.sin(u * .043 + 1) * Math.cos(w * .047) + .9 * Math.sin(u * .081 + w * .067) + .35 * Math.sin(u * .17 - w * .13); for (const [a, b, s, up] of HILLS) h += up * smooth(Math.hypot(u - a, w - b), s, 0); return h + 17 * smooth(r, 146, 196) + 5 * smooth(r, 146, 180) * Math.sin(Math.atan2(w, u) * 9) * Math.cos(Math.atan2(w, u) * 5 + 1); };
export const GRID = new Float32Array(SIDE * SIDE);
{ const pads = PADS.map(([x, z, r, s]) => [x, z, r, s, wild(x, z)]); for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const x = X((i - HALF) * STEP), z = Z((j - HALF) * STEP); let sum = 0, all = 0, most = 0; for (const [a, b, r, s, y] of pads) { const d = Math.hypot(x - a, z - b); if (d > r + s) continue; const k = smooth(d, r + s, r), q = k / Math.max(.002, 1.002 - k); sum += q * y; all += q; most = Math.max(most, k); } const h = wild(x, z); GRID[j * SIDE + i] = most ? lerp(h, sum / all, most) : h; } }
export const outer = wild; // the hills far away, where nobody comes
export function height(x, z) { // on the two triangles of each square
  const a = clamp((x - O.x) / STEP + HALF, 0, SIDE - 1.001), b = clamp((z - O.z) / STEP + HALF, 0, SIDE - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, w = b - j, k = j * SIDE + i, A = GRID[k], B = GRID[k + SIDE], C = GRID[k + SIDE + 1], D = GRID[k + 1];
  return u + w < 1 ? A + (D - A) * u + (B - A) * w : C + (B - C) * (1 - u) + (D - C) * (1 - w);
}
for (const h of HOUSES) h.y = height(h.x, h.z); { const even = h => [[-4, -5], [4, -5], [4, 5], [-4, 5], [5.5, 0], [4.4, 0]].every(p => Math.abs(height(...fromHouse(h, ...p)) - h.y) < .13);
  const good = h => { let up = -9, down = 9, step = 0; for (let i = 0; i < 32; i++) { const a = i / 16 * Math.PI, e = height(h.x + Math.cos(a) * 9.5, h.z + Math.sin(a) * 9.5) - h.y; up = Math.max(up, e); down = Math.min(down, e); } for (let x = 4; x < 9; x += .25) step = Math.max(step, Math.abs(height(...fromHouse(h, x, 0)) - h.y)); return up - down < 4.6 && step < .6; }; // not half buried in a hill or hanging over a drop, and easy to walk into
  const ok = HOUSES.filter(h => even(h) && good(h)); HOUSES.splice(0, HOUSES.length, ...ok); ok.forEach((h, i) => h.n = i); for (const l of hash.values()) for (let i = l.length; i--;) if (!ok.includes(l[i])) l.splice(i, 1); } // every house stands level
for (const o of [...TOWERS, ...PUMPS, SPEAKER, BOARD, HOME, DEEP, LANDING, LAIR]) o.y = height(o.x, o.z);
const paths = new Float32Array(SIDE * SIDE * 4).fill(13); export const FINE = SIDE * 2; // how far it is to the nearest path, up to 13 m, twice as fine as the ground
for (const p of PATHS) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], to = (n, o) => ((n - o) / STEP + HALF) * 2, r = 26 / STEP, i0 = Math.max(0, Math.floor(Math.min(to(a[0], O.x), to(b[0], O.x)) - r)), i1 = Math.min(FINE - 1, Math.ceil(Math.max(to(a[0], O.x), to(b[0], O.x)) + r)), j0 = Math.max(0, Math.floor(Math.min(to(a[1], O.z), to(b[1], O.z)) - r)), j1 = Math.min(FINE - 1, Math.ceil(Math.max(to(a[1], O.z), to(b[1], O.z)) + r)); for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) paths[j * FINE + k] = Math.min(paths[j * FINE + k], segment(X((k / 2 - HALF) * STEP), Z((j / 2 - HALF) * STEP), a, b)); }
export const PATHMAP = paths;
export const offPath = (x, z) => { const n = SIDE * 2, a = clamp(((x - O.x) / STEP + HALF) * 2, 0, n - 1.001), b = clamp(((z - O.z) / STEP + HALF) * 2, 0, n - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, w = b - j, k = j * n + i; return lerp(lerp(paths[k], paths[k + 1], u), lerp(paths[k + n], paths[k + n + 1], u), w); };
export function keepIn(p) { const x = p.x - O.x, z = p.z - O.z, r = Math.hypot(x, z); if (!FALL.on) p.y = Math.min(p.y, O.lid); if (r > O.r) { p.x = O.x + x * O.r / r; p.z = O.z + z * O.r / r; } }

// White picket fences beside some of the houses, as pieces of 2.4 m that follow the ground: [x, z, which way it runs]
export const FENCES = []; export const PIECE = 2.4;
const clear = (mine, x, z) => !FENCES.some(f => f.of !== mine && Math.hypot(f.x - x, f.z - z) < 2.4) && !about(x, z).some(h => { const [a, b] = toHouse(h, x, z); return a > HOUSE.w && a < HOUSE.w + 5 && Math.abs(b) < 1.9; }); // never through another fence, and never in front of a door
for (const h of HOUSES) { const all = R() < .22; for (const [s, from, to] of [[-1, 0, 5], [1, 0, 5]]) if (all || R() < .72) for (let i = from; i < to - (all ? 0 : Math.floor(R(0, 3))); i++) { const [x, z] = fromHouse(h, s * (HOUSE.w + .25 + PIECE * (i + .5)), HOUSE.d - .5), [a, b] = fromHouse(h, s, 0), dx = a - h.x, dz = b - h.z; const ok = [-.5, 0, .5].every(k => { const p = x + dx * PIECE * k, q = z + dz * PIECE * k; return offPath(p, q) > 1.7 && !houseAt(p, q, .2) && clear(h, p, q) && !PADS.slice(0, 11).some(([e, f, r]) => Math.hypot(e - p, f - q) < r) && Math.hypot(p - O.x, q - O.z) < 149; }); if (!ok) break; FENCES.push({ x, z, dx, dz, of: h }); } }

// ---- where the monster cannot get you: in any house, and before you have landed
export const safe = (x, z) => !!houseAt(x, z, -.05);
const LEGS = TOWERS.flatMap(t => Array.from({ length: 6 }, (_, i) => ({ x: t.x + Math.cos(i / 6 * 6.2832 + .26) * TANK.legs, z: t.z + Math.sin(i / 6 * 6.2832 + .26) * TANK.legs, y: t.y })));
export { LEGS };
const ROUND = [...PUMPS.map(p => [p.x, p.z, 1.5]), [HOME.x, HOME.z, 1.3], [DEEP.x, DEEP.z, 1.2], [BOARD.x, BOARD.z, 1.4], ...LEGS.map(l => [l.x, l.z, .75])];
export const beyond = (x, z) => Math.hypot(x - O.x, z - O.z) > O.r - 3 || !!houseAt(x, z, .95) || Math.abs(x - SPEAKER.x) < SPEAKER.w + .9 && Math.abs(z - SPEAKER.z) < SPEAKER.d + .9 || ROUND.some(([a, b, r]) => Math.hypot(a - x, b - z) < r);
export const ROUNDS = [[26, -34], [10, -30], [6, -62], [16, -92], [-14, -92], [-28, -112], [44, -46], [58, -72], [92, -44], [104, -14], [122, -14], [72, -6], [36, 8], [58, 34], [74, 48], [100, 92], [62, 92], [20, 84], [30, 110], [4, 48], [-28, 66], [-50, 94], [-72, 34], [-62, -8], [-96, 6], [-112, 12], [-52, -30], [-66, -52], [-30, 4], [18, 12], [-100, 60], [110, -70], [-90, -100], [0, 24]].map(([u, w]) => ({ x: X(u), z: Z(w), y: 0 }));

// ---- everything solid. What belongs to houses is moved to whichever are near you, so the rest of the game never has to go through all of them
const box = (x0, y0, z0, x1, y1, z1, sound = 'wood') => ({ x0, y0, z0, x1, y1, z1, sound }), H = HOUSE;
const PARTS = [ // of one house, in its own coordinates
  box(-H.w, -.8, -H.d, H.w, H.floor, H.d), box(-H.w, H.floor, -H.d, -H.w + H.t, H.room, H.d, 'wall'), box(-H.w, H.floor, -H.d, H.w, H.room, -H.d + H.t, 'wall'), box(-H.w, H.floor, H.d - H.t, H.w, H.room, H.d, 'wall'), box(H.w - H.t, H.floor, -H.d, H.w, H.room, -H.door, 'wall'), box(H.w - H.t, H.floor, H.door, H.w, H.room, H.d, 'wall'),
  box(H.w - H.t, H.top, -H.door, H.w, H.room, H.door, 'wall'), box(-H.w, H.room, -H.d, H.w, H.eave, H.d, 'wall'), box(-H.w * .62, H.eave, -H.d, H.w * .62, H.eave + 1.25, H.d), box(-H.w * .28, H.eave + 1.25, -H.d, H.w * .28, H.eave + 2.4, H.d),
  box(-3.25, H.floor, -1.2, -2.45, .52, 1.0, 'rug'), box(-3.35, H.floor, -1.2, -3.1, .95, 1.0, 'rug'), box(1.2, H.floor, -3.95, 2.6, .78, -3.25), box(-2.2, H.floor, 3.1, -1.2, .62, 3.9), // a couch, a table and what the television stands on
];
const RAILS = FENCES.flatMap(f => [-1, 0, 1].map(k => { const l = PIECE / 3, x = f.x + f.dx * l * k, z = f.z + f.dz * l * k, y = height(x, z), a = Math.abs(f.dx) * l / 2 + .05, b = Math.abs(f.dz) * l / 2 + .05; return { ...box(x - a, y - .6, z - b, x + a, y + .94, z + b), x, z }; })); // three for each piece of fence, so that they follow the hill
const POSTS = Array.from({ length: 48 }, () => ({ ...box(0, -99, 0, 0, -99, 0), low: true })); // low: the camera looks over it
export const NEAR = 5, POOL = Array.from({ length: NEAR * PARTS.length }, () => box(0, -99, 0, 0, -99, 0));
const last = { x: 1e9, z: 1e9 }; export function bring(x, z) { // puts them around this spot
  if (Math.hypot(x - last.x, z - last.z) < 2) return; last.x = x; last.z = z; if (inTown(x, z)) moved(); const list = inTown(x, z) ? HOUSES.map(h => [Math.hypot(h.x - x, h.z - z), h]).sort((a, b) => a[0] - b[0]).slice(0, NEAR) : [];
  { const l = inTown(x, z) ? RAILS.map(r => [Math.hypot(r.x - x, r.z - z), r]).filter(q => q[0] < 9).sort((a, b) => a[0] - b[0]) : []; POSTS.forEach((b, i) => { if (!l[i]) { b.y0 = b.y1 = -99; return; } const { x0, x1, y0, y1, z0, z1 } = l[i][1]; Object.assign(b, { x0, x1, y0, y1, z0, z1 }); }); }
  for (let n = 0; n < NEAR; n++) PARTS.forEach((p, i) => { const b = POOL[n * PARTS.length + i], h = list[n]?.[0] < 24 ? list[n][1] : null; if (!h) { b.y0 = b.y1 = -99; return; } const [a, c] = fromHouse(h, p.x0, p.z0), [d, e] = fromHouse(h, p.x1, p.z1); Object.assign(b, { x0: Math.min(a, d), x1: Math.max(a, d), z0: Math.min(c, e), z1: Math.max(c, e), y0: h.y + p.y0, y1: h.y + p.y1, sound: p.sound }); });
}
export const WALLS = HOUSES.map(h => { const s = h.turn % 2, a = s ? H.d : H.w, b = s ? H.w : H.d; return box(h.x - a, h.y - 1, h.z - b, h.x + a, h.y + H.peak - 1, h.z + b); }); // what it cannot look through
export function solids() {
  const boxes = [...POOL, ...POSTS], posts = [], planks = [], rods = [], { x, y, z, w, d, h } = SPEAKER;
  { const tilt = Math.atan2(H.peak - H.eave, H.w), c = Math.cos(tilt), s = Math.sin(tilt), half = (Math.hypot(H.w, H.peak - H.eave) + .38) / 2, mx = (H.w + .285) / 2, my = (H.eave + H.peak) / 2 - .014; for (const q of HOUSES) for (const k of [-1, 1]) { const end = t => { const [a, b] = fromHouse(q, k * (mx + s * .07 + c * t), 0); return [a, q.y + my + c * .07 - s * t, b]; }; planks.push([end(half), end(-half - .1), 2 * H.d + .8, { t: .14 }]); } } // the roofs, exactly as they are drawn
  boxes.push(box(x - w, y - .5, z - d, x + w, y + h, z + d), box(BOARD.x - 1.3, y + .7, BOARD.z - .12, BOARD.x + 1.3, y + 2.5, BOARD.z + .12));
  for (const l of LEGS) posts.push({ x: l.x, z: l.z, r: .16, top: l.y + TANK.y + .4, climbTo: l.y + TANK.y - 1.4 }); for (const t of TOWERS) { boxes.push(box(t.x - TANK.r * .8, t.y + TANK.y, t.z - TANK.r * .8, t.x + TANK.r * .8, t.y + TANK.y + TANK.h, t.z + TANK.r * .8, 'metal')); posts.push({ x: t.x, z: t.z, r: .42, top: t.y + TANK.y, climbTo: 0 }); }
  for (const p of PUMPS) { boxes.push(box(p.x - 1.15, p.y - .4, p.z - 1.15, p.x + 1.15, p.y + .1, p.z + 1.15, 'rock')); posts.push({ x: p.x, z: p.z, r: .34, top: p.y + 1.25, climbTo: 0 }); }
  for (const s of [-1, 1]) boxes.push(box(HOME.x - .12, HOME.y - .2, HOME.z + s * .85 - .12, HOME.x + .12, HOME.y + 1.4, HOME.z + s * .85 + .12, 'wall'), box(DEEP.x + s * .63 - .08, DEEP.y - .3, DEEP.z - .08, DEEP.x + s * .63 + .08, DEEP.y + 2.2, DEEP.z + .08));
  boxes.push(box(HOME.x - .11, HOME.y + 2.08, HOME.z - .5, HOME.x + .11, HOME.y + 2.3, HOME.z + .5, 'wall'), box(DEEP.x - .7, DEEP.y + 2.1, DEEP.z - .09, DEEP.x + .7, DEEP.y + 2.25, DEEP.z + .09));
  return { boxes, posts, planks, rods };
}
export function surface(p) { // what the floor sounds like
  if (p.y - height(p.x, p.z) > .3 && !houseAt(p.x, p.z)) return ''; if (houseAt(p.x, p.z)) return p.y - height(p.x, p.z) < .22 ? 'wood' : ''; return offPath(p.x, p.z) < 1.4 ? 'dirt' : 'grass';
}
