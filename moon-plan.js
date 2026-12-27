// The map of Level 6, "Moonbase Echo": an abandoned base on the moon, reached after you have finished Level 5. This file only holds where everything is;
// moon.js draws it and runs the game in it. It lies far to the north-east, where nobody else can walk. u and w are metres from the middle: +u is east, +w is south.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;

export const O = { x: 420, z: -420, r: 47, edge: 74, lid: 26 };   // its middle, how far you can walk, how far it reaches, and how high you can get
const X = u => O.x + u, Z = w => O.z + w;
export const inMoon = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.edge + m;
export function keepIn(p) { const x = p.x - O.x, z = p.z - O.z, r = Math.hypot(x, z); p.y = Math.min(p.y, O.lid); if (r > O.r) { p.x = O.x + x * O.r / r; p.z = O.z + z * O.r / r; } }
export const PULL = .3;                                                                    // how much you weigh out there. Inside the base it is as at home

// ---- the places
export const HAB = { x: O.x, z: Z(34), r: 5.6, wall: 2.1, top: 4.3, door: 1.0, lock: 3.2, h: 2.3 };   // the glass dome in the south, where you arrive. r: to the middle of a wall. lock: how long the airlock is, h: how high. Its door looks north
export const PAD = { x: X(0), z: Z(-3), r: 6.4, y: .5 };                                 // the launch pad in the middle
export const ROCKET = { x: PAD.x, z: PAD.z, r: 1.55, foot: PAD.y + 1.7, nose: PAD.y + 11.2, deck: PAD.y + 9.3 }; // the rocket on it. foot: where its body begins, deck: the floor of the glass nose, where you sit
export const RACK = { x: PAD.x, z: PAD.z + 4.7, y: PAD.y };                                // the power cells go in here, in front of the rocket
export const GREEN = { x: X(-30), z: Z(8), r: 4.5, wall: 1.7, top: 3.5 };                  // the broken greenhouse in the west, open to the east and the south-west
export const SAUCER = { x: X(30), z: Z(6), r: 5.6 };                                       // what came down in the east
export const DISH = { x: X(-21), z: Z(-27), top: 7.4, r: 4.3 };                            // the big dish in the north-west. You leap up to it
export const CAVE = { x: X(24), z: Z(-26), w: 2.6, l: 6.2, h: 3.6, t: 1.5 };               // the crystal cave in the north-east, open at both ends
export const ROVER = { x: X(9.5), z: Z(20), turn: .7 };
export const LANDER = { x: X(-14), z: Z(-7), r: 1.35, y: 1.15, top: 2.55 };                  // what the first visitors left behind
export const PANELS = [[-19, 24], [-14.6, 26.2], [-10.2, 28.4]].map(([u, w]) => ({ x: X(u), z: Z(w) })); // solar panels, two by one and a half metres and a bit
export const LAIR = { x: X(2), z: Z(-31) };                                                // where Major Nobody waits
export const FLAG = { x: X(-9.5), z: Z(-10.5) };

// ---- craters, natural and otherwise. r: to the rim, d: how deep
export const CRATERS = [[13, 9, 5.2, 1.1], [-15, 6, 4.6, 1.0], [30, 6, 9.4, 1.3], [-6, -19, 4.2, .9], [36, -11, 5, 1.1], [-35, -9, 5.6, 1.3], [12, -16, 3.4, .7], [-25, 34, 6, 1.2], [24, 28, 7, 1.6], [6, -42, 5, 1], [-38, 20, 4, .9], [15, 34, 2.6, .5], [-4.5, 15, 2.2, .4]].map(([u, w, r, d]) => ({ x: X(u), z: Z(w), r, d }));
const eight = (o, x, z) => { let m = -1e9; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; m = Math.max(m, (x - o.x) * Math.sin(a) + (z - o.z) * Math.cos(a)); } return m; }; // how far out you are, measured to the walls of a dome
const away = (o, x, z, a, b) => smooth(Math.hypot(x - o.x, z - o.z), a, b);
export function height(x, z) {
  const u = x - O.x, w = z - O.z, r = Math.hypot(u, w); let y = .5 * Math.sin(u * .16 + Math.sin(w * .11) * 1.4) * Math.sin(w * .15 + .6) + .16 * Math.sin(u * .41 + w * .33) + .06 * Math.sin(u * 1.1 - w * .9) + .25;
  for (const c of CRATERS) { const t = Math.hypot(x - c.x, z - c.z) / c.r; if (t < 1.7) y += t < 1 ? -c.d * (1 - t * t * t) + .30 * c.d * t ** 4 : .30 * c.d * (1 - smooth(t, 1, 1.7)); }
  let flat = away(PAD, x, z, 7.2, 10.5) * away(GREEN, x, z, 5.6, 8.5) * away(DISH, x, z, 4.4, 7.5) * away(LANDER, x, z, 2.4, 5) * away(ROVER, x, z, 2.4, 5); { const dx = Math.max(0, Math.abs(x - CAVE.x) - CAVE.w - 1.8), dz = Math.max(0, Math.abs(z - CAVE.z) - CAVE.l - .8); flat *= smooth(Math.hypot(dx, dz), .3, 4); } { const dx = Math.max(0, Math.abs(x - HAB.x) - 1.6), dz = Math.max(0, HAB.z - HAB.r - HAB.lock - 1.5 - z, z - HAB.z); flat *= away(HAB, x, z, 6.6, 10) * smooth(Math.hypot(dx, dz), .3, 4); }
  const rim = Math.max(0, r - 44.5), a = Math.atan2(w, u); return y * flat + 9 * (1 - Math.exp(-rim * rim * .010)) * (.8 + .2 * Math.sin(a * 7 + 1) + .12 * Math.sin(a * 17));
}
export const inHab = (x, z, m = 0) => eight(HAB, x, z) < HAB.r + m || Math.abs(x - HAB.x) < HAB.door + m && z < HAB.z && z > HAB.z - HAB.r - HAB.lock - m; // the dome and its airlock
export const inGreen = (x, z, m = 0) => eight(GREEN, x, z) < GREEN.r + m;
export const inCave = (x, z, m = 0) => Math.abs(x - CAVE.x) < CAVE.w + m && Math.abs(z - CAVE.z) < CAVE.l + m;
export const heavy = p => inHab(p.x, p.z) && p.y < HAB.top; // where the floor pulls you down as at home

// ---- the four power cells: where each one lies until somebody takes it. y: where it floats
export const CELLS = [
  { x: GREEN.x, z: GREEN.z, y: 1.35, name: 'green', at: 'the greenhouse', color: 0x59ff8a },
  { x: SAUCER.x, z: SAUCER.z, y: 0, name: 'saucer', at: 'the crash site', color: 0xff5ad0 },
  { x: DISH.x, z: DISH.z, y: DISH.top + 1.1, name: 'dish', at: 'the big dish', color: 0x4fc3ff },
  { x: CAVE.x, z: CAVE.z, y: 1.35, name: 'cave', at: 'the crystal cave', color: 0xffc23a },
];
SAUCER.y = height(SAUCER.x, SAUCER.z); CELLS[1].y = SAUCER.y + 3.75;
export const ALL = (1 << CELLS.length) - 1;
export const PRIZE = 1000;                          // coins for flying home, once a day
export const SLOTS = [-1.05, -.35, .35, 1.05].map(a => ({ x: RACK.x + a, y: RACK.y + 1.02, z: RACK.z + .05 }));

// ---- air. It runs out outside, and these fill you up again
export const AIR = 95, LOW = .3, FILL = 2.2;        // seconds a full tank lasts, when you are warned, and how far a tank reaches
export const TANKS = [[-3.6, -.5 + 6.5], [-25.0, 11.5], [24.2, 11.5], [-16.6, -30.5], [20.2, -18.0], [11.6, 22.6]].map(([u, w]) => ({ x: X(u), z: Z(w) }));
for (const t of TANKS) t.y = height(t.x, t.z);

// ---- meteors: a shower comes once in ROUND seconds and lasts SHOWER seconds. It goes by the clock, so that everyone sees the same ones
export const ROUND = 82, SHOWER = 15, SOON = 6, FALL = 1.7, BLAST = 2.5, EVERY = .62; // SOON: how long before it you are warned. FALL: how long you see where one comes down. BLAST: how wide. EVERY: seconds between two
const dice = n => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
export function meteor(round, i) { // where number i of that shower comes down
  const a = dice(round * 31 + i * 7.3) * TAU, r = Math.sqrt(dice(round * 17 + i * 3.1 + 5)) * 41, x = O.x + Math.cos(a) * r, z = O.z + Math.sin(a) * r; return under(x, z, 1.5) || Math.hypot(x - PAD.x, z - PAD.z) < PAD.r + 1.5 ? null : { x, z, y: height(x, z), t: i * EVERY + dice(i + round) * .3, spin: a };
}
export const under = (x, z, m = 0) => inHab(x, z, m) || inGreen(x, z, m) || inCave(x, z, m); // a roof over your head
export const COUNT = Math.floor((SHOWER - FALL) / EVERY);

// ---- pads that throw you up
export const LIFTS = [[7.5, 7.5], [-15.2, -22.4], [21.5, 1.2], [15.5, -20.5], [-22, 4.5]].map(([u, w]) => ({ x: X(u), z: Z(w), r: .85 })); for (const l of LIFTS) l.y = height(l.x, l.z); export const THROW = 7.4;

export const DOORS = {
  home: { x: HAB.x, z: HAB.z + HAB.r - .42, dx: 0, dz: 1, half: .62 },               // the back of the dome: the way to the lobby
  lobby: { x: -4.9, z: 29.5, dx: 1, dz: 0 },                                         // where you come out in the lobby
};
export const LAND = { x: HAB.x + .2, z: HAB.z + 1.6, yaw: Math.PI };                       // where you stand when you arrive, and when you are caught or out of air
export const DOCK = { x: PAD.x + 3.1, z: PAD.z + .6, r: 1.6 };                           // stand here, under the rocket's hatch, to get in
export const SEATS = [0, 1, 2, 3].map(i => { const a = Math.PI + (i - 1.5) * .62; return { x: Math.sin(a) * .80, z: Math.cos(a) * .80 + .12 }; });

// ---- where Major Nobody cannot get you
export const safe = (x, z) => inHab(x, z, .15);
export const beyond = (x, z) => Math.hypot(x - O.x, z - O.z) > O.r - 1.2;

// Boulders, sown the same way every time
let seed = 1969; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const room = (x, z, m) => !inHab(x, z, 3 + m) && Math.hypot(x - PAD.x, z - PAD.z) > PAD.r + 3 + m && !inGreen(x, z, 2.4 + m) && Math.hypot(x - SAUCER.x, z - SAUCER.z) > 8 + m && Math.hypot(x - DISH.x, z - DISH.z) > 6 + m && !inCave(x, z, 3.2 + m) && Math.hypot(x - ROVER.x, z - ROVER.z) > 3.4 + m && Math.hypot(x - LANDER.x, z - LANDER.z) > 3.6 + m && Math.hypot(x - LAIR.x, z - LAIR.z) > 3 + m && PANELS.every(p => Math.hypot(x - p.x, z - p.z) > 3.4 + m) && [...TANKS, ...LIFTS].every(p => Math.hypot(x - p.x, z - p.z) > 1.8 + m) && Math.abs(x - O.x) + (z < O.z ? 9 : 0) > 2 + m && Math.hypot(x - FLAG.x, z - FLAG.z) > 1.5 + m;
export const ROCKS = []; for (let i = 0; i < 1500 && ROCKS.length < 46; i++) { const a = R(0, TAU), d = Math.sqrt(R(.02, 1)) * 45.5, x = O.x + Math.cos(a) * d, z = O.z + Math.sin(a) * d, r = R(.45, 1) ** 1.4 * 1.7; if (room(x, z, r * .7) && ROCKS.every(q => Math.hypot(q.x - x, q.z - z) > q.r + r + 1.1)) ROCKS.push({ x, z, r, h: r * R(.75, 1.3), spin: R(0, 9) }); }

// A dome with eight sides: { a: the way out through each side, open: no wall there }
export const sides = (o, open = []) => Array.from({ length: 8 }, (_, i) => ({ i, dx: Math.sin(i * TAU / 8), dz: Math.cos(i * TAU / 8), open: open.includes(i) })); // 0 is south, 2 east, 4 north, 6 west
export const HAB_OPEN = [4], GREEN_OPEN = [2, 7];
export const STEPS = [[3.6, 1.6, 1.5], [2.2, -3.2, 2.9], [-3.1, -2.2, 4.4], [-3.4, 2.2, 5.8]].map(([a, b, y]) => ({ x: DISH.x + a, z: DISH.z + b, y, r: .95 })); // the round platforms up to the dish

// ---- everything solid, in the shapes world.js uses. Each one follows what moon.js draws, so when you change one, change the other
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'metal') => boxes.push({ x0, x1, y0, y1, z0, z1, sound }), post = (x, z, r, top, climbTo = 0) => posts.push({ x, z, r, top, climbTo }), plank = (a, b, w, t = .14, sound = 'metal') => planks.push([a, b, w, { t, sound }]);
  // a dome: upright walls, sloped panes above them, and a lid
  const dome = (o, open) => { const half = o.r * Math.tan(Math.PI / 8) + .06, inner = o.r * .42; for (const s of sides(o, open)) { const at = (k, y, e) => [o.x + s.dx * k - s.dz * e, y, o.z + s.dz * k + s.dx * e]; if (!s.open) plank(at(o.r + .09, o.wall, -half), at(o.r + .09, o.wall, half), .18, o.wall + .2); plank(at(o.r + .1, o.wall, 0), at(inner, o.top, 0), half * 2, .14); } box(o.x - inner, o.top - .12, o.z - inner, o.x + inner, o.top + .02, o.z + inner); };
  dome(HAB, HAB_OPEN); { const { x, z, r, door, lock, h, wall } = HAB, n = z - r, half = r * Math.tan(Math.PI / 8) + .06; for (const s of [-1, 1]) { box(s < 0 ? x - half : x + door, 0, n - .18, s < 0 ? x - door : x + half, wall, n); box(s < 0 ? x - door - .2 : x + door, 0, n - lock, s < 0 ? x - door : x + door + .2, h, n); } box(x - door - .2, h, n - lock, x + door + .2, h + .16, n); // the wall beside the airlock, and the airlock
    box(x - 4.7, 0, z + 1.2, x - 3.7, .55, z + 3.1, 'wood'); box(x + 3.5, 0, z - 2.7, x + 4.8, .85, z - 1.2); box(x + 3.6, 0, z + 1.1, x + 4.8, .8, z + 2.7); post(x - 3.9, z - 1.9, .42, 1.6); } // a bunk, a desk, a bed of plants and an air tank
  dome(GREEN, GREEN_OPEN); post(GREEN.x, GREEN.z, .62, .85); for (const [a, b] of [[-2.6, 1.3], [-1.3, -2.9], [1.7, 2.6]]) box(GREEN.x + a - .9, 0, GREEN.z + b - .45, GREEN.x + a + .9, .7, GREEN.z + b + .45);
  // the pad with its ramp, the rocket, its fins, the rack and the tower with the hatch
  { const { x, z, r, y } = PAD, k = r * .924; box(x - k, -.4, z - k * .42, x + k, y, z + k * .42, 'rock'); box(x - k * .42, -.4, z - k, x + k * .42, y, z + k, 'rock'); box(x - k * .75, -.4, z - k * .75, x + k * .75, y, z + k * .75, 'rock'); for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) plank([x + dx * (k + 1.7), .02, z + dz * (k + 1.7)], [x + dx * (k - .02), y + .01, z + dz * (k - .02)], 2.8, .1, 'rock');
    for (let i = 0; i < 4; i++) { const a = (i + .5) * TAU / 4; rods.push([[x + Math.sin(a) * 2.7, y + .1, z + Math.cos(a) * 2.7], [x + Math.sin(a) * 1.5, y + 3.4, z + Math.cos(a) * 1.5], .13]); } post(x, z, ROCKET.r, ROCKET.nose + 1.4); box(RACK.x - 1.5, y, RACK.z - .3, RACK.x + 1.5, y + .95, RACK.z + .3); }
  // the saucer: a wide round plate, a hull above it and a broken dome on top
  { const { x, z, y, r } = SAUCER; post(x, z, r, y + 1.25); post(x, z, r * .72, y + 1.95); post(x, z, r * .42, y + 2.65); }
  // the dish on its tower
  { const { x, z, top, r } = DISH; post(x, z, .8, top); for (const s of STEPS) { post(s.x, s.z, .16, s.y); box(s.x - s.r * .8, s.y - .18, s.z - s.r * .8, s.x + s.r * .8, s.y, s.z + s.r * .8); } for (let i = 0; i < 8; i++) { const a = i * TAU / 8, at = (k, h) => [x + Math.sin(a) * k, h, z + Math.cos(a) * k]; plank(at(r, top + 1.15), at(.5, top + .06), 2 * r * Math.tan(Math.PI / 8), .1); } }
  // the cave: two thick walls and a roof
  { const { x, z, w, l, h, t } = CAVE; for (const s of [-1, 1]) box(s < 0 ? x - w - t : x + w, -.4, z - l, s < 0 ? x - w : x + w + t, h, z + l, 'rock'); box(x - w - t, h, z - l, x + w + t, h + 1, z + l, 'rock'); }
  { const c = Math.cos(ROVER.turn), s = Math.sin(ROVER.turn), y = height(ROVER.x, ROVER.z), at = (a, h, b) => [ROVER.x + a * c + b * s, y + h, ROVER.z - a * s + b * c]; plank(at(0, .95, -1.6), at(0, .95, 1.6), 1.7, .5); plank(at(0, 1.45, -1.5), at(0, 1.45, -.9), 1.5, .5); for (const a of [-.95, .95]) for (const b of [-1.15, 0, 1.15]) { const p = at(a, 0, b); post(p[0], p[2], .36, y + .8); } }
  { const { x, z, r, y, top } = LANDER, g = height(x, z); post(x, z, r, g + top); for (let i = 0; i < 4; i++) { const a = (i + .5) * TAU / 4; rods.push([[x + Math.sin(a) * 1.2, g + y + .5, z + Math.cos(a) * 1.2], [x + Math.sin(a) * 2.4, g + .1, z + Math.cos(a) * 2.4], .08]); } }
  for (const p of PANELS) { const g = height(p.x, p.z); plank([p.x - .75, g + 1.0, p.z + .9], [p.x + .75, g + 2.2, p.z - .9], 3.0, .08); post(p.x, p.z, .1, g + 1.5); }
  for (const t of TANKS) post(t.x, t.z, .3, t.y + 1.5); post(FLAG.x, FLAG.z, .04, height(FLAG.x, FLAG.z) + 2);
  for (const r of ROCKS) post(r.x, r.z, r.r * .9, height(r.x, r.z) + r.h * .92, r.h > 1.5 ? 1e3 : 0);
  return { boxes, posts, planks, rods };
}
// For Major Nobody's own map (hunter.js): what else he has to walk around, as round spots
const ringOf = (o, r, open) => sides(o, open).flatMap(s => s.open ? [] : [-1.6, -.8, 0, .8, 1.6].map(e => ({ x: o.x + s.dx * r - s.dz * e, z: o.z + s.dz * r + s.dx * e, r: .3 })));
export const BLOCKS = [...ringOf(GREEN, GREEN.r, GREEN_OPEN), ...[-1.1, 0, 1.1].map(b => ({ x: ROVER.x + b * Math.sin(ROVER.turn), z: ROVER.z + b * Math.cos(ROVER.turn), r: 1.1 })), { x: LANDER.x, z: LANDER.z, r: 2.3 }, ...PANELS.map(p => ({ ...p, r: 1.2 })), { x: DISH.x, z: DISH.z, r: 1.2 }];
// Where he walks his rounds
export const ROUNDS = [[2, -31], [-8, -30], [-14, -20], [-28, -20], [-37, -10], [-33, 0], [-24, 13], [-30, 8], [-18, 17], [-8, 20], [3, 19], [14, 26], [22, 18], [38, 14], [38, -3], [24, -4], [24, -16], [24, -26], [24, -36], [12, -34], [9, -13], [-9, 0], [10, 3], [-34, 26], [32, -20]].map(([u, w]) => ({ x: X(u), z: Z(w), y: 0 }));
