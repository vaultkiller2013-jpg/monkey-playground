// The map of "Meltwater Falls", the part of the jungle down river: follow the river east until it takes you through the wooden gate.
// This file only holds where everything is; falls.js draws it and runs it. It lies far to the north-east, and is only drawn while you are there, so it does not slow the jungle down.
// u and w are metres from the middle: +u is east (the way the river flows), +w is south. The water is as high as the river in the jungle.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;

export const O = { x: 215, z: -300, u: 42.5, n: 27.2, s: 25.5, edge: 78, lid: 26 }; // its middle, how far you can walk to the east and west, north and south, how far it reaches, and how high you can get
export const SEA = -.35;
const X = u => O.x + u, Z = w => O.z + w;
export const inFalls = (x, z, m = 0) => Math.abs(x - O.x) < O.edge + m && Math.abs(z - O.z) < O.edge + m;
export function keepIn(p) { p.x = clamp(p.x, O.x - O.u, O.x + O.u); p.z = clamp(p.z, O.z - O.n, O.z + O.s); p.y = Math.min(p.y, O.lid); }

// ---- the places
export const LAKE = { x: X(6), z: Z(-1.5), a: 16, b: 11.5 };                                 // half its length and half its width
export const FALL = { x: X(6), z: Z(-12.5), w: 1.55, top: 9 };                               // the waterfall: half its width, and how high it starts
export const CAVE = { x0: X(2), x1: X(10), z0: Z(-21), z1: Z(-14.6), h: 3.2, in: 2.1, lip: 2.9 }; // behind the water. in: half the opening
export const CLIFF = { x0: X(-8), x1: X(20), z0: Z(-29), z1: Z(-12.5), h: 9 };
export const SHELF = { x0: X(-14), x1: X(-8), z0: Z(-29), z1: Z(-15), h: 4.5 };              // half way up
export const RAMPS = [ // the wooden ways up: from, to, how wide
  { a: [X(-23.5), .05, Z(-19)], b: [X(-13.95), 4.51, Z(-19)], w: 1.7 },
  { a: [X(-9), 4.5, Z(-15.3)], b: [X(-9), 9.01, Z(-25)], w: 1.7 },
];
export const TOPSTEP = { x0: X(-9.9), x1: X(-7.9), z0: Z(-27.4), z1: Z(-24.95), h: 9 };
export const BOARD = { x: X(12), z0: Z(-13.6), z1: Z(-9.4), y: 9.06, w: .8 };                // the diving board, over the deep part
export const CHEST = { x: X(8.6), z: Z(-19.7), y: .1 };
export const CABIN = { x: X(-9), z: Z(18), w: 2.6, d: 2.1, h: 2.5, door: .72, top: 2.05, y: .25, porch: 1.5 }; // its door looks north, to the lake
export const DOCK = { x: X(2), z0: Z(14.6), z1: Z(4.6), w: 1, y: .22 };
export const ROWBOAT = { x: X(3.9), z: Z(6.6), l: 1.35, w: .58 };
export const SPRING = { x: X(-24), z: Z(15), r: 3.1 };                                       // the hot spring
export const LOG = { a: [X(-19.4), .62, Z(-10.6)], b: [X(-17.8), .5, Z(6.4)], r: .42 };       // a fallen tree, the bridge
export const SHIP = { x0: X(15), x1: X(31.6), z: Z(9), w: 2.4, deck: .9, up: 3.35, slab0: X(17.6), slab1: X(27.6), house: [X(20), X(27.4), 1.6], wheel: { x: X(33.6), r: 1.75 }, bridge: [X(19.6), X(22.4), 1.25, 5.6], funnels: [[X(24.6), -.95], [X(24.6), .95]], horn: [X(21.9), 4.5, Z(9.75)] }; // the paddle steamer that ran aground
export const PLANK = { a: [X(19), .1, Z(15.6)], b: [X(19), .92, Z(11.35)], w: 1.1 };         // the gangplank
export const SNOWMAN = { x: X(-28), z: Z(-10.4) };
export const DOORS = {
  lobby: { x: X(-2.6), z: Z(20.4), dx: 0, dz: 1, half: .62 },                                // the way to the lobby, beside the cabin
  out: { x: -4.9, z: 29.5, dx: 1, dz: 0 },                                                   // where you come out in the lobby
};
export const MAP = { x: X(-30.2), z: Z(6.3), turn: Math.PI * .82 };                          // the map, on the south bank where you arrive
// The two ends of the way. from: past here the river takes you along. to: where you come out, and which way you look
export const DOWN = { from: 32.6, to: { x: X(-36), z: Z(-.6), yaw: Math.PI / 2 } };          // in the jungle, going east
export const UP = { from: X(-41.6), to: { x: 27.6, z: -14.1, yaw: -Math.PI / 2 } };          // here, going west. You come out on the bank, or the river would take you straight back
export const GATE = { x: 31.4, half: 4.7 };                                                  // two posts in the jungle with a board between them, over the river

// ---- the water. shore: how many metres it is to the water's edge, below 0 in the water
export const riverW = u => u < 6 ? -1.5 + 2.6 * Math.sin((u + 10) * .13) * smooth(-u, 8, 18) : -4 + 2 * Math.sin((u - 20) * .12);
const melt = (a, b, k = 2.5) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); }; // the smaller one, without a corner where they meet
export function shore(x, z) {
  const u = x - O.x, w = z - O.z, a = (x - LAKE.x) / LAKE.a, b = (z - LAKE.z) / LAKE.b, r = Math.hypot(a, b), lake = r < 1e-3 ? -LAKE.b : (r - 1) * r / Math.hypot(a / LAKE.a, b / LAKE.b), river = Math.abs(w - riverW(u)) - 3.6;
  return Math.min(melt(Math.max(lake, -LAKE.b), river), Math.hypot(x - SPRING.x, z - SPRING.z) - SPRING.r);
}
const inLake = (x, z) => smooth(Math.hypot((x - LAKE.x) / (LAKE.a + 1), (z - LAKE.z) / (LAKE.b + 1)), 1.05, .75);

// ---- the ground: soft banks, flat under everything that was built, and hills all around
const offBox = (x, z, u0, w0, u1, w1) => Math.hypot(Math.max(0, X(u0) - x, x - X(u1)), Math.max(0, Z(w0) - z, z - Z(w1)));
export function height(x, z) {
  const u = x - O.x, w = z - O.z, s = shore(x, z); if (Math.max(Math.abs(u), Math.abs(w)) > O.edge) return 0;
  if (s < 0) return SEA - (1.3 + 2.1 * inLake(x, z) - (Math.hypot(x - SPRING.x, z - SPRING.z) < SPRING.r + 1 ? .35 : 0)) * smooth(-s, 0, 3 + inLake(x, z)) - .02;
  const flat = smooth(offBox(x, z, -12.5, 14, -5.5, 21), .4, 4) * smooth(offBox(x, z, -5, 18.6, 0, 22), .3, 3) * smooth(offBox(x, z, -8, -29, 20, -12), .5, 3) * smooth(offBox(x, z, -25, -21, -13, -14.5), .3, 3) * smooth(offBox(x, z, 14, 5, 36, 16), .5, 4) * smooth(offBox(x, z, 0, 13, 4, 16), .3, 3);
  const bumps = (.34 * Math.sin(u * .23 + 1.3 * Math.sin(w * .17)) * Math.sin(w * .21 + 1) + .10 * Math.sin(u * .7 + w * .5) + .42) * smooth(s, 1.2, 6) * flat;
  const out = Math.hypot(Math.max(0, Math.abs(u) - 41), Math.max(0, -26 - w, w - 24)), ring = 7.5 * smooth(out, 0, 26) * (.8 + .22 * Math.sin(u * .13 + w * .09) + .1 * Math.sin(u * .31 - w * .23)) * smooth(s, 1, 9);
  const north = 8.7 * smooth(-w, 27.4, 30) * smooth(u, -24, -12) * smooth(-u, -36, -22) * (1 - smooth(-w, 44, 74)); // behind the cliff the land is as high as its top
  return Math.max((SEA + .47) * smooth(s, 0, 1.3) + SEA * (1 - smooth(s, 0, 1.3)) + bumps + ring, north);
}

// ---- the ice that is left on the lake: flat pieces that float, and go down a little when you stand on them. k: half their size
export const FLOES = [[-7.6, -3.2, 1.15], [-4.4, -5.2, .95], [-1.4, -3.1, 1.3], [1.6, -6.2, 1.05], [4.6, -3.6, 1.2], [8.2, -5.2, 1.0], [11.4, -2.6, 1.3], [14.6, -4.8, 1.0], [15.2, -.6, 1.15], [13.2, 3.0, 1.05]].map(([u, w, k], i) => ({ x: X(u), z: Z(w), k, i }));

// ---- trees, rocks, flowers, sown the same way every time
let seed = 2027; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const free = (x, z, m) => shore(x, z) > 1.1 + m && offBox(x, z, -14.6, -30, 20.6, -12) > .4 + m && offBox(x, z, -24.6, -20.6, -13, -17.4) > .3 + m && offBox(x, z, -13, 13.4, -5, 21) > .6 + m && offBox(x, z, -5, 15.5, 0, 22) > .3 + m && offBox(x, z, .4, 9, 4.6, 17.5) > .3 + m && offBox(x, z, 13.6, 5, 37, 12.8) > .4 + m && offBox(x, z, 17.6, 11, 20.4, 17.5) > .3 + m && Math.hypot(x - SNOWMAN.x, z - SNOWMAN.z) > 1.6 + m && Math.hypot(x - MAP.x, z - MAP.z) > 2.4 + m && offBox(x, z, -21, -12.5, -16.5, 8) > .3 + m && Math.hypot(x - SPRING.x, z - SPRING.z) > SPRING.r + 1.6 + m && offBox(x, z, -40, -8, -31, 7) > m;
function sow(n, u1, w0, w1, gap, make, others = []) { const out = []; for (let i = 0; i < n * 60 && out.length < n; i++) { const x = X(R(-u1, u1)), z = Z(R(w0, w1)), o = make(x, z); if (!free(x, z, o.m) || [...out, ...others].some(p => Math.hypot(p.x - x, p.z - z) < gap + (p.m ?? 0) + o.m)) continue; out.push(o); } return out; }
export const PINES = sow(34, 40, -25, 23, 2.2, (x, z) => ({ x, z, r: R(.24, .34), h: R(6.5, 10.5), spin: R(0, 9), m: .5 }));
export const ROCKS = sow(20, 40, -25, 23, 1, (x, z) => { const r = R(.45, 1.1); return { x, z, r, h: r * R(.75, 1.25), spin: R(0, 9), m: r * .7 }; }, PINES);
export const FAR = (() => { const out = []; for (let i = 0; i < 1500 && out.length < 150; i++) { const x = X(R(-74, 74)), z = Z(R(-72, 68)), u = x - O.x, w = z - O.z; if (Math.abs(u) < 44.5 && w > -28.8 && w < 27.5 || shore(x, z) < 2.4 || out.some(p => Math.hypot(p.x - x, p.z - z) < 3)) continue; out.push({ x, z, r: .3, h: R(7, 13), spin: R(0, 9) }); } return out; })(); // outside, where nobody walks
export const CROWN = [[-5.5, -24, 6.5], [-2.8, -18.4, 5.6], [15.6, -23.4, 7], [18, -17.6, 5.4], [11.6, -25.4, 6.2]].map(([u, w, h], i) => ({ x: X(u), z: Z(w), r: .24, h, spin: i * 2, on: CLIFF.h })); // on top of the cliff

// ---- everything solid, in the shapes world.js uses. Each one follows what falls.js draws, so when you change one, change the other
export const floes = FLOES.map(f => ({ x0: f.x - f.k, x1: f.x + f.k, z0: f.z - f.k * .86, z1: f.z + f.k * .86, y0: SEA - .22, y1: SEA + .13, sound: 'rock' }));
export function solids() {
  const boxes = [...floes], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'wood') => boxes.push({ x0, x1, y0, y1, z0, z1, sound }), post = (x, z, r, top, climbTo = 0, more) => posts.push({ x, z, r, top, climbTo, ...more }), plank = (a, b, w, t = .1, sound = 'wood') => planks.push([a, b, w, { t, sound }]), rod = (a, b, r) => rods.push([a, b, r]);
  for (const [x0, y0, z0, x1, y1, z1] of cliffs()) box(x0, y0, z0, x1, y1, z1, 'rock'); for (const l of LEDGES) box(...l, 'rock');
  for (const r of RAMPS) plank(r.a, r.b, r.w); { const t = TOPSTEP; box(t.x0, t.h - .2, t.z0, t.x1, t.h, t.z1); } plank([BOARD.x, BOARD.y, BOARD.z0], [BOARD.x, BOARD.y + .08, BOARD.z1], BOARD.w, .08);
  box(CHEST.x - .48, CHEST.y, CHEST.z - .32, CHEST.x + .48, CHEST.y + .62, CHEST.z + .32);
  { const { x, z, w, d, h, door, top, y, porch } = CABIN, t = .16, n = z - d; box(x - w - t, -.3, n - porch, x + w + t, y, z + d + t); plank([x, .06, n - porch - 1], [x, y + .01, n - porch + .02], 1.8); box(x - w - t, y, n - t, x - w, y + h, z + d + t); box(x + w, y, n - t, x + w + t, y + h, z + d + t); box(x - w, y, z + d, x + w, y + h, z + d + t); box(x - w, y, n - t, x - door, y + h, n); box(x + door, y, n - t, x + w, y + h, n); box(x - door, y + top, n - t, x + door, y + h, n);
    for (const s of [-1, 1]) { plank(...slope(s)); post(x + s * (w - .05), n - porch + .15, .1, y + h - .1); } box(x + w - .75, y, z - .6, x + w, y + 1.3, z + .6, 'rock'); box(x - w, y, z + d - .75, x - w + 1.7, y + .45, z + d); }
  { const { x, z0, z1, w, y } = DOCK; box(x - w, y - .14, z1, x + w, y, z0); plank([x, .1, z0 + .9], [x, y + .01, z0 - .02], 2 * w); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) post(x + s * (w + .06), z1 + .3 + i * 3, .11, y + .5); }
  { const b = ROWBOAT; box(b.x - b.w, SEA - .15, b.z - b.l, b.x + b.w, SEA + .16, b.z + b.l); }
  rod(LOG.a, LOG.b, LOG.r);
  { const s = SHIP, z0 = s.z - s.w, z1 = s.z + s.w, d = s.deck; box(s.x0 + 1.4, -2.2, z0, s.x1, d, z1); box(s.x0, -2, s.z - 1.2, s.x0 + 1.4, d, s.z + 1.2);
    const [h0, h1, hw] = s.house, t = .12, U = s.up, wall = (x0, za, x1, zb) => { box(x0, d, za, x1, d + .85, zb); box(x0, d + 1.75, za, x1, U - .1, zb); }; for (const e of [-1, 1]) { const a = s.z + e * hw; wall(h0, Math.min(a, a + e * t), h1, Math.max(a, a + e * t)); for (let i = 0; i <= 5; i++) { const x = h0 + (h1 - h0) * i / 5; box(x - .1, d + .85, Math.min(a, a + e * t), x + .1, d + 1.75, Math.max(a, a + e * t)); } } // the saloon, with windows on both sides and an opening at each end
    for (const x of [h0, h1]) { for (const e of [-1, 1]) box(x - .06, d, Math.min(s.z + e * .7, s.z + e * hw), x + .06, U - .1, Math.max(s.z + e * .7, s.z + e * hw)); box(x - .06, d + 2, s.z - .7, x + .06, U - .1, s.z + .7); }
    box(s.slab0, U - .12, z0, s.slab1, U, z1); for (const x of [s.slab0 + .2, X(22.8), s.slab1 - .2]) for (const e of [-1, 1]) post(x, s.z + e * (s.w - .16), .07, U - .1); plank([X(31), d + .01, s.z + 1.4], [s.slab1 + .4, U - .1, s.z + 1.4], 1.3); plank([s.slab1 + .4, U - .1, s.z + 1.4], [s.slab1, U, s.z + 1.4], 1.3); // the stairs, less steep at the top, or your body bumps into the edge
    const [b0, b1, bw, top] = s.bridge; for (const e of [-1, 1]) { const a = s.z + e * bw; box(b0, U, Math.min(a, a + e * t), b1, U + .9, Math.max(a, a + e * t)); for (const x of [b0 + .06, b1 - .06]) box(x - .06, U + .9, a - .08, x + .06, top - .12, a + .08); } box(b0 - .1, U, s.z - bw, b0, U + .9, s.z + bw); box(b0 - .4, top - .14, s.z - bw - .35, b1 + .4, top, s.z + bw + .35); // the wheelhouse, open at the back
    for (const [x, w] of s.funnels) post(x, s.z + w, .36, 7.6); box(s.wheel.x - s.wheel.r * .8, -1, s.z - 1.7, s.wheel.x + s.wheel.r * .8, 1.7, s.z + 1.7); for (const e of [-1, 1]) { rod([s.x0 + 1.6, d + .62, s.z + e * (s.w - .08)], [X(18), d + .62, s.z + e * (s.w - .08)], .04); } plank(PLANK.a, PLANK.b, PLANK.w); }
  for (const p of PINES) post(p.x, p.z, p.r, 1e3, height(p.x, p.z) + p.h * .62); for (const p of CROWN) post(p.x, p.z, p.r, 1e3, p.on + p.h * .6);
  for (const r of ROCKS) post(r.x, r.z, r.r * .9, height(r.x, r.z) + r.h * .92); for (const r of stones()) post(r.x, r.z, r.r * .88, r.y + r.h * .92);
  post(SNOWMAN.x, SNOWMAN.z, .5, height(SNOWMAN.x, SNOWMAN.z) + .85);
  { const c = Math.cos(MAP.turn), s = Math.sin(MAP.turn); for (const e of [-1, -.5, 0, .5, 1]) post(MAP.x + c * e * .9, MAP.z - s * e * .9, .12, 2.6); }
  for (const s of [-1, 1]) post(DOORS.lobby.x + s * .82, DOORS.lobby.z, .13, 2.2);
  return { boxes, posts, planks, rods };
}
export const slope = s => { const { x, z, w, h, y } = CABIN; return [[x + s * (w + .55), y + h - .22, z - .5], [x, y + h + 1.15, z - .5], 6.1, .1]; }; // one half of the cabin's roof
// The cliff, as blocks with the cave left out: x0, y0, z0, x1, y1, z1
export function cliffs() { const c = CLIFF, v = CAVE, m = FALL.x, y = -2; return [[c.x0, y, c.z0, v.x0, c.h, c.z1], [v.x1, y, c.z0, c.x1, c.h, c.z1], [v.x0, y, v.z1, m - v.in, c.h, c.z1], [m + v.in, y, v.z1, v.x1, c.h, c.z1], [m - v.in, v.lip, v.z1, m + v.in, c.h, c.z1], [v.x0, v.h, v.z0, v.x1, c.h, v.z1], [v.x0, y, c.z0, v.x1, c.h, v.z0], [SHELF.x0, y, SHELF.z0, SHELF.x1, SHELF.h, SHELF.z1]]; }
// Small ledges on the front of the cliff and the shelf. In VR they are something to climb on
export const LEDGES = [[-7.2, 1.1, 1.5, .5], [-5.4, 2.5, 1.6, .6], [-7.0, 4.0, 1.5, .55], [-4.8, 5.4, 1.7, .6], [-6.6, 6.9, 1.5, .55], [-2.6, 7.6, 1.3, .45], [-.6, 3.6, 1.4, .45], [14.4, 1.3, 1.6, .6], [16.6, 2.8, 1.5, .55], [14.8, 4.3, 1.6, .6], [17.2, 5.7, 1.5, .55], [15.4, 7.2, 1.6, .6]].map(([u, y, w, d]) => [X(u), y - .45, CLIFF.z1, X(u + w), y, CLIFF.z1 + d]);
// Boulders with a place of their own: round the hot spring, at the foot of the cliff, and on both sides of the river where you arrive
export function stones() {
  const out = [], add = (u, w, r, h, y) => { const x = X(u), z = Z(w); out.push({ x, z, r, h, y: y ?? Math.max(height(x, z), -1.6) - .15, spin: u * 1.7 + w }); };
  for (let i = 0; i < 9; i++) { const a = .4 + i / 9 * TAU; if (i === 7) continue; add(SPRING.x - O.x + Math.cos(a) * (SPRING.r + .5), SPRING.z - O.z + Math.sin(a) * (SPRING.r + .5), .62 + .2 * Math.sin(i * 2.7), .7 + .25 * Math.sin(i * 1.9)); }
  for (const [u, w, r, h] of [[-37.5, -7.6, 1.9, 4.2], [-34.6, -9.2, 1.4, 2.4], [-37.6, 6.9, 1.9, 4.4], [-40.4, 7.8, 1.8, 3], [-40.8, -8, 1.7, 3.2], [2.7, -11.6, .8, 1.9], [9.6, -11.4, .9, 2.1], [-9.4, -11.8, 1.3, 1.7], [21.6, -12.6, 1.5, 2.6], [22.4, -16, 1.7, 3.4], [-15.4, -14.2, 1.1, 1.4], [-7.9, -12.1, 1.5, 5.4], [-5.9, -11.7, 1.0, 2.6], [19.6, -12.3, 1.8, 7], [17.4, -11.6, 1.1, 3.2], [-13.7, -14.9, 1.2, 3.6]]) add(u, w, r, h);
  for (const [u, w, r, h] of [[-6.7, -13.5, 1, 1.1], [-2.2, -13.2, .7, .7], [8.7, -13.2, .75, .9], [16.6, -13.4, 1.1, 1.3], [19.1, -15.2, 1, .9], [3.7, -15.5, .6, .6]]) add(u, w, r, h, CLIFF.h - .25);
  return out;
}
export const inHut = (x, z) => Math.abs(x - CABIN.x) < CABIN.w && Math.abs(z - CABIN.z) < CABIN.d;
export const inCave = (x, z) => x > CAVE.x0 && x < CAVE.x1 && z > CAVE.z0 && z < CLIFF.z1;
// How much snow is left on a spot, from 0 to 1: it stays longest in the shade of the cliff and under trees, and goes first by the water and the hot spring
export function snow(x, z) {
  const u = x - O.x, w = z - O.z, n = .5 + .30 * Math.sin(u * .41 + 1.7 * Math.sin(w * .29)) * Math.sin(w * .37 + 1.2 * Math.sin(u * .23)) + .20 * Math.sin(u * 1.13 + w * .9) * Math.sin(w * 1.31 - u * .4) + .08 * Math.sin(u * 3.1) * Math.sin(w * 2.7), s = shore(x, z);
  const far = Math.max(smooth(Math.abs(u), 40, 60), smooth(-w, 24, 34), smooth(w, 23, 46)); return clamp(smooth(n - .10 * smooth(w, -10, 14) + .35 * far, .42, .60) * smooth(s, .7, 2.6) * smooth(Math.hypot(x - SPRING.x, z - SPRING.z), SPRING.r + 1.5, SPRING.r + 5), 0, 1);
}
