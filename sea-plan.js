// The map of "The Deep", the ocean floor on the other side of the river: follow the river west until it takes you through the wooden gate.
// This file only holds where everything is; sea.js draws it and runs it. It lies far to the north-west, and is only drawn while you are there, so it does not slow the jungle down.
// There is water everywhere, but nobody swims: you walk on the sand and breathe as you do on land (deep() in water.js knows nothing of this place).
// u and w are metres from the middle: +u is east, where you come in, and +w is south.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;

export const O = { x: -195, z: -150, u: 44, w: 33, edge: 80, lid: 19 }; // its middle, how far it goes to the east and west, and to the north and south, how far it is drawn, and how high you can get
export const TOP = 25;                                                   // the surface of the sea, far above you
const X = u => O.x + u, Z = w => O.z + w;
export const inSea = (x, z, m = 0) => Math.abs(x - O.x) < O.edge + m && Math.abs(z - O.z) < O.edge + m;
const out = (u, w) => Math.pow(Math.pow(Math.abs(u) / O.u, 4) + Math.pow(Math.abs(w) / O.w, 4), .25), REACH = .965; // 1 at the foot of the reef that goes round it all
export function keepIn(p) { const u = p.x - O.x, w = p.z - O.z, e = out(u, w); if (e > REACH) { p.x = O.x + u * REACH / e; p.z = O.z + w * REACH / e; } p.y = Math.min(p.y, O.lid); }

// ---- the places
export const SHIP = { x0: X(-31), x1: X(-11), z: Z(-20.5), w: 2.9, h: 3.1, gap: [X(-22.4), X(-18.2)], deck: 3.1, stern: X(-17) }; // the wreck: its bow is in the west, the hole in its side looks south, and the deck that is left is over the stern
export const MAST = { a: [X(-4.6), .25, Z(-13.6)], b: [X(-13.4), 3.35, Z(-20.2)], r: .34 };              // it fell over the side: the way up to the deck
export const CHEST = { x: X(-12.6), z: Z(-20.5), y: .16 };
export const TEMPLE = { x: X(-19), z: Z(20), w: 6.2, d: 5, h: .7, step: .35 };                           // half its width and depth. One step goes all the way round
export const COLUMNS = [[-5, -3.9, 5.2], [-1.7, -3.9, 5.2], [1.7, -3.9, 5.2], [5, -3.9, 2.1], [-5, 3.9, 5.2], [-1.7, 3.9, 1.3], [1.7, 3.9, 3.3], [5, 3.9, 5.2]].map(([u, w, h]) => ({ x: TEMPLE.x + u, z: TEMPLE.z + w, h, r: .42 }));
export const LINTELS = [[0, 1], [1, 2]].map(l => l.map(i => COLUMNS[i]));                                // the stones that still lie across the tops
export const STACKS = [[2, -15.5, 1.7, 4.6], [-35.5, 1, 1.9, 6.2], [6.5, 15.5, 1.6, 5.4], [-4.5, 24.5, 1.8, 7.2], [29.5, -14, 1.7, 5]].map(([u, w, r, h]) => ({ x: X(u), z: Z(w), r, h })); // pillars of rock. A vent beside each blows you up to its top
export const VENTS = STACKS.map(s => { const a = Math.atan2(O.x - 2 - s.x, O.z - s.z) + .5, d = s.r + 1.35; return { x: s.x + Math.sin(a) * d, z: s.z + Math.cos(a) * d, r: .85, top: s.h + 1.5 }; });
export const CLAMS = [[-19, 20, TEMPLE.h], [13, -24, 0], [21, 24.5, 0]].map(([u, w, y], i) => ({ x: X(u), z: Z(w), on: y, turn: [Math.PI, .25, 3.5][i] })); // each has a pearl in it while it is open
export const DOORS = {
  lobby: { x: X(31.5), z: Z(11.4), dx: 0, dz: -1, half: .62 },                                           // the way to the lobby
  out: { x: -4.9, z: 29.5, dx: 1, dz: 0 },                                                               // where you come out in the lobby
};
export const MAP = { x: X(28.6), z: Z(-6.4), turn: 1.15 };
// The two ends of the way. from: past here the river takes you along. to: where you come out, and which way you look
export const DOWN = { from: -32.4, to: { x: X(35), z: Z(0), yaw: -Math.PI / 2 } };                       // in the jungle, going west
export const UP = { from: X(39.6), to: { x: -27.4, z: -12.2, yaw: Math.PI / 2 } };                       // here, going east. You come out on the bank, or you would be taken straight back
export const GATE = { x: -31.2, half: 4.7 };                                                             // two posts in the jungle with a board between them, over the river
export const ARCH = { x: X(39), half: 2.6, h: 3.6 };                                                     // here: a ring of coral round the way back

// ---- the ground: ripples and soft dunes, flat under what was built, and a reef all round that goes up out of sight
const offBox = (u, w, u0, w0, u1, w1) => Math.hypot(Math.max(0, u0 - u, u - u1), Math.max(0, w0 - w, w - w1));
export function height(x, z) {
  const u = x - O.x, w = z - O.z; if (Math.max(Math.abs(u), Math.abs(w)) > O.edge) return 0; const e = out(u, w);
  const flat = smooth(offBox(u, w, -32, -24, -10, -17), .3, 5) * smooth(offBox(u, w, -26.5, 14, -11.5, 26), .3, 4) * smooth(offBox(u, w, 30, 10, 33, 13), .3, 3);
  const dunes = (.42 * Math.sin(u * .19 + 1.2 * Math.sin(w * .15)) * Math.sin(w * .23 + .8) + .16 * Math.sin(u * .47 - w * .39) + .3) * flat, door = 1 - smooth(Math.abs(w), 3, 9) * smooth(u, 20, 34) - (1 - smooth(u, 20, 34));
  const reef = (13 * smooth(e, .95, 1.42) + 4 * smooth(e, 1.2, 1.8)) * (.82 + .22 * Math.sin(u * .21 + w * .13) + .12 * Math.sin(u * .47 - w * .37)) * (1 - .8 * clamp(door, 0, 1) * (1 - smooth(e, 1.05, 1.5)));
  return dunes + reef + .9 * smooth(u, 24, 38);
}

// ---- where Undertow walks: once round the open sand in the middle, by the clock, so that everyone in a room sees it in the same spot
const LAP = { x: X(-3), z: Z(1.5), a: 25, b: 7.6 }, N = 240, POINTS = Array.from({ length: N + 1 }, (_, i) => { const a = i / N * TAU; return [LAP.x + LAP.a * Math.cos(a), LAP.z + LAP.b * Math.sin(a)]; }), LONG = [0]; for (let i = 1; i <= N; i++) LONG.push(LONG[i - 1] + Math.hypot(POINTS[i][0] - POINTS[i - 1][0], POINTS[i][1] - POINTS[i - 1][1]));
export const WALK = { round: 40, stand: 8, part: .59 }; // seconds of one turn, how many of them it stands still at the end, and how much of the lap it goes in the rest
export function lap(k, o = {}) { // the spot at a part of the lap, and the way it faces there
  const s = (k % 1 + 1) % 1 * LONG[N]; let i = 1, j = N; while (i < j) { const m = i + j >> 1; if (LONG[m] < s) i = m + 1; else j = m; } const t = (s - LONG[i - 1]) / (LONG[i] - LONG[i - 1]), a = POINTS[i - 1], b = POINTS[i]; o.x = a[0] + (b[0] - a[0]) * t; o.z = a[1] + (b[1] - a[1]) * t; o.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return o;
}
export function walk(now, o = {}) { // now: seconds. stand: how long it has stood still, or -1
  const n = Math.floor(now / WALK.round), t = now - n * WALK.round, go = WALK.round - WALK.stand, k = clamp(t / go, 0, 1), r = .06, e = k < r ? k * k / (2 * r) : k > 1 - r ? 1 - r - (1 - k) * (1 - k) / (2 * r) : k - r / 2; // it starts and stops softly
  o.stand = t > go ? t - go : -1; o.round = n; return lap((n * WALK.part) % 1 + WALK.part * e / (1 - r), o);
}

// ---- the coins that lie about. y: how high over the ground, or over what is there
const at = (u, w, y) => { const x = X(u), z = Z(w); return { x, z, y: y ?? height(x, z) + .55 }; }, S = STACKS;
export const COINS = [
  at(27, 0), at(24, 1.2), at(21, 0), at(14, 1.5), at(7, 2.2), at(0, 1.2), at(-7, 2), at(-14, 1), at(-21, 2.2),    // across the sand, where Undertow walks round and round
  at(11, -14), at(16, -18), at(20, -23.5), at(24.5, -19), at(9, -21), at(26, -26), at(17, -29),                    // in the kelp
  at(2, 17), at(10, 21), at(15, 16), at(16, 28), at(25, 18), at(28, 25), at(4, 28),                                 // in the coral
  at(-20.3, -20.5, .75), at(-25.5, -20.5, .75), at(-14.5, -21.3, SHIP.deck + .6), at(-13, -19.4, SHIP.deck + .6),    // in the wreck, and on its deck
  at(-22.5, 18, TEMPLE.h + .6), at(-15.5, 18, TEMPLE.h + .6), at(-22, 22.6, TEMPLE.h + .6), at(-16, 22.4, TEMPLE.h + .6), // in the temple
  at(-37, -9), at(-38, 9), at(-34, 15), ...S.map(s => ({ x: s.x, z: s.z, y: s.h + .6 })),                          // in the far west, and on top of the pillars
];

// ---- kelp, coral and rocks, sown the same way every time
let seed = 881; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const taken = [...STACKS.map(s => [s.x, s.z, s.r + .6]), ...VENTS.map(q => [q.x, q.z, 1.7]), ...CLAMS.map(q => [q.x, q.z, 1.9]), [MAP.x, MAP.z, 2.2], [DOORS.lobby.x, DOORS.lobby.z, 2], ...COINS.map(c => [c.x, c.z, .55])];
const free = (x, z, m) => { const u = x - O.x, w = z - O.z; return out(u, w) < .97 && offBox(u, w, -32.5, -25, -9, -15.5) > m && offBox(u, w, -26.5, 14, -11.5, 26) > m && !(u > 24 && Math.abs(w) < 5.5 + m) && Math.hypot((x - LAP.x) / (LAP.a + 4.5 + m), (z - LAP.z) / (LAP.b + 4.5 + m)) > 1 && offBox(u, w, -14, -21, -4, -13) > .5 + m && !taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + m); };
function sow(n, [u0, u1, w0, w1], gap, make, others = []) { const l = []; for (let i = 0; i < n * 70 && l.length < n; i++) { const x = X(R(u0, u1)), z = Z(R(w0, w1)), o = make(x, z); if (!free(x, z, o.m) || [...l, ...others].some(p => Math.hypot(p.x - x, p.z - z) < gap + (p.m ?? 0) + o.m)) continue; l.push(o); } return l; }
export const KELP = [...sow(46, [6, 33, -32, -11], 1.5, (x, z) => ({ x, z, h: R(8, 15), spin: R(0, 6), m: .2 })), ...sow(12, [-42, -30, 8, 28], 1.7, (x, z) => ({ x, z, h: R(7, 12), spin: R(0, 6), m: .2 }))];
export const CORALS = [...sow(44, [-3, 35, 11, 32], .55, (x, z) => { const r = R(.45, 1.15); return { x, z, r, kind: Math.floor(R(0, 5)), hue: Math.floor(R(0, 6)), spin: R(0, 6), m: r * .75 }; }), ...sow(20, [-42, 36, -32, 32], 2.5, (x, z) => { const r = R(.4, .9); return { x, z, r, kind: Math.floor(R(0, 5)), hue: Math.floor(R(0, 6)), spin: R(0, 6), m: r * .75 }; }, KELP)];
export const ROCKS = sow(26, [-43, 40, -32, 32], 1.2, (x, z) => { const r = R(.5, 1.5); return { x, z, r, h: r * R(.7, 1.3), spin: R(0, 9), m: r * .8 }; }, [...KELP, ...CORALS]);
export const tall = c => c.r * [.95, 1.7, .95, 1.9, 1.5][c.kind]; // how high a coral is. 0 brain, 1 tubes, 2 table, 3 fan, 4 antlers

// ---- everything solid, in the shapes world.js uses. Each one follows what sea.js draws, so when you change one, change the other
export const hull = t => SHIP.w * Math.min(1, Math.pow(t * 3.2 + .015, .55)) * (1 - .22 * smooth(t, .8, 1)); // half the width of the wreck, from its bow (0) to its stern (1)
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound) => boxes.push({ x0, y0, z0, x1, y1, z1, sound }), post = (x, z, r, top) => posts.push({ x, z, r, top, climbTo: 0 });
  { const s = SHIP, n = 16; for (let i = 0; i < n; i++) { const x0 = s.x0 + (s.x1 - s.x0) * i / n, x1 = s.x0 + (s.x1 - s.x0) * (i + 1) / n, e = hull((i + .5) / n) * .94; for (const q of [-1, 1]) { if (q > 0 && x1 > s.gap[0] + .2 && x0 < s.gap[1] - .2) continue; box(x0, -1, s.z + q * e - .16, x1, s.h - (x1 < s.stern ? .5 + .4 * Math.sin(i * 2.1) : 0), s.z + q * e + .16, 'wood'); } }
    box(s.x1 - .2, -1, s.z - s.w * .78, s.x1 + .1, s.h + .6, s.z + s.w * .78, 'wood'); box(s.stern, s.deck - .16, s.z - s.w * .92, s.x1, s.deck, s.z + s.w * .92, 'wood'); box(CHEST.x - .3, CHEST.y - .2, CHEST.z - .46, CHEST.x + .3, CHEST.y + .62, CHEST.z + .46, 'wood'); }
  rods.push([MAST.a, MAST.b, MAST.r]);
  { const t = TEMPLE; box(t.x - t.w - .7, -1, t.z - t.d - .7, t.x + t.w + .7, t.step, t.z + t.d + .7, 'rock'); box(t.x - t.w, 0, t.z - t.d, t.x + t.w, t.h, t.z + t.d, 'rock'); for (const c of COLUMNS) post(c.x, c.z, c.r, t.h + c.h); for (const [a, b] of LINTELS) box(a.x - .5, t.h + a.h, a.z - .5, b.x + .5, t.h + a.h + .6, a.z + .5, 'rock'); }
  for (const s of STACKS) post(s.x, s.z, s.r * 1.1, s.h); for (const r of ROCKS) post(r.x, r.z, r.r * .9, height(r.x, r.z) + r.h * .92); for (const c of CORALS) if (c.kind !== 3) post(c.x, c.z, c.r * [.86, .6, .9, 0, .4][c.kind], height(c.x, c.z) + tall(c) * .93);
  for (const c of CLAMS) post(c.x, c.z, .8, (c.on || height(c.x, c.z)) + .34);
  { const c = Math.cos(MAP.turn), s = Math.sin(MAP.turn); for (const e of [-1, -.5, 0, .5, 1]) post(MAP.x + c * e * .9, MAP.z - s * e * .9, .12, height(MAP.x, MAP.z) + 2.6); }
  for (const s of [-1, 1]) { post(DOORS.lobby.x + s * .82, DOORS.lobby.z, .13, height(DOORS.lobby.x, DOORS.lobby.z) + 2.2); post(ARCH.x, O.z + s * ARCH.half, .5, height(ARCH.x, O.z + s * ARCH.half) + ARCH.h); }
  return { boxes, posts, planks, rods };
}
export const inHold = (x, z) => x > SHIP.stern && x < SHIP.x1 && Math.abs(z - SHIP.z) < SHIP.w; // under the deck of the wreck
