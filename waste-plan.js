// The map of "The Wasteland", the dried-out desert behind the coin shop: go round the shop and through the gap in the red rocks.
// This file only holds where everything is; waste.js draws it and runs it. It lies far to the north, and is only drawn while you are there, so it does not slow the jungle down.
// u and w are metres from the middle: +u is east, +w is south. You come in from the south. The river runs from west to east, the plane lies north-east of it and the outlaws live north-west of it.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;

export const O = { x: 0, z: -640, u: 56, w: 42, edge: 96, lid: 24 }; // its middle, how far it goes to the east and west, and to the north and south, how far the ground is drawn, and how high you can get
const X = u => O.x + u, Z = w => O.z + w;
export const inWaste = (x, z, m = 0) => Math.abs(x - O.x) < O.edge + m && Math.abs(z - O.z) < O.edge + m;
const out = (u, w) => Math.pow(Math.pow(Math.abs(u) / O.u, 4) + Math.pow(Math.abs(w) / O.w, 4), .25), REACH = .965; // 1 at the foot of the dunes that go round it all
export function keepIn(p) { const u = p.x - O.x, w = p.z - O.z, e = out(u, w); if (e > REACH) { p.x = O.x + u * REACH / e; p.z = O.z + w * REACH / e; } p.y = Math.min(p.y, O.lid); }

// ---- the river. It dries up by the clock, so everyone in a room sees the same water: it sinks for DRY seconds, and then a flood from the mountains fills it again in FILL seconds
export const BANK = 6.2, FULL = -.34, LOW = -.95, DRY = 840, FILL = 60;
export const riverW = u => 13 + 4 * Math.sin(u * .07 + .6) + 2 * Math.sin(u * .16);
export const RIVER_GLSL = `(${O.z.toFixed(1)}+13.+4.*sin((vW.x-${O.x.toFixed(1)})*.07+.6)+2.*sin((vW.x-${O.x.toFixed(1)})*.16))`; // the same line for the graphics card
export const fromRiver = (x, z) => Math.abs(z - O.z - riverW(x - O.x));
export function level(now) { const t = now % (DRY + FILL); return t < DRY ? lerp(FULL, LOW, Math.pow(t / DRY, .8)) : lerp(LOW, FULL, smooth(t, DRY, DRY + FILL)); } // now: seconds
export const filling = now => now % (DRY + FILL) >= DRY;

// ---- the ways in and out
export const GATE = { x: 3.3, z: -40, half: 1.55, back: -42.7 };                       // in the jungle, behind the shop: two red rocks with a beam between them
export const DOWN = { to: { x: X(0), z: Z(34.5), yaw: Math.PI } };                       // where you come out here
export const UP = { from: Z(39), half: 3.4, to: { x: GATE.x, z: -37, yaw: 0 } };          // the way back, and where you come out behind the shop
export const ARCH = { x: X(0), z: Z(39.4), half: 2.5, back: Z(43.2) };
export const DOORS = { lobby: { x: X(9.5), z: Z(33), half: .62 }, out: { x: -4.9, z: 29.5, dx: 1, dz: 0 } }; // the green portal, and where it takes you
export const MAP = { x: X(-4.2), z: Z(31.2), turn: .5 };

// ---- the plane: "Monkey Air", a cargo plane with its wings on top. It came from the east, lost its tail and one wing, and slid until it stopped
export const PLANE = { x0: X(9), cab: X(11.5), wall: X(15.4), x1: X(29), z: Z(-17), r: 1.75, cy: 1.7, floor: .5, top: 3.45, door: [X(24), X(25.6)] }; // its nose is in the west and it is open in the east, where it broke
export const TAIL = { x0: X(34), x1: X(43.5), z: Z(-14.8), r: 1.72, cy: 1.62, floor: .42 };      // open in the west, and narrow at the end
export const tailR = t => TAIL.r * (1 - .72 * smooth(t, .3, 1.05));
export const noseR = x => { const t = clamp((x - PLANE.x0) / 4.6, 0, 1); return PLANE.r * Math.sqrt(Math.max(.0004, 1 - (1 - t) ** 2.3)); };
export const WING = { x: X(19.1), wide: 3.2, tip: [X(19.1), .03, Z(-31)], root: [X(19.1), 3.47, Z(-18.2)] }; // the wing that is left leans on the sand: walk up it onto the roof
export const TORN = { a: [X(11.5), .30, Z(-7.6)], b: [X(20.5), .52, Z(-5)], wide: 3 };           // the other one
export const ENGINE = { x: X(16.7), z: Z(-22.6), y: 2.0, r: .62, l: 1.6 };                       // on the wing
export const LOST = { x: X(35.5), z: Z(-7.4), r: .66 };                                          // and the one that fell off, which still burns
export const RADIO = { x: X(12.75), y: 1.42, z: Z(-17) };                                       // in the cockpit
export const CHEST = { x: X(40.4), z: TAIL.z, y: TAIL.floor };                                   // in the tail

// ---- the village. face: 1 when the door looks south, -1 when it looks north. holes: [from, to, bottom, top] in each wall, measured from the floor
const T = .16, FL = .2; export const WALL = T, FLOOR = FL;
export const HOUSES = {
  saloon: { x0: X(-37), x1: X(-27), z0: Z(-23), z1: Z(-16), h: 2.7, face: 1, front: [[X(-35.9), X(-34.1), .85, 1.95], [X(-32.85), X(-31.15), 0, 2.15], [X(-29.9), X(-28.1), .85, 1.95]], back: [] },
  upstairs: { x0: X(-37), x1: X(-27), z0: Z(-23), z1: Z(-16), y: 3.05, h: 2.35, face: 1, front: [[X(-35.6), X(-34.4), .8, 1.7], [X(-32.6), X(-31.4), 0, 1.95], [X(-29.6), X(-28.4), .8, 1.7]], back: [[X(-33), X(-31), .8, 1.7]] },
  jail: { x0: X(-18.5), x1: X(-12.5), z0: Z(-22), z1: Z(-16), h: 2.8, face: 1, stone: true, front: [[X(-17.6), X(-16.4), 0, 2.1], [X(-14.7), X(-13.6), 1.2, 1.9]], back: [[X(-14.7), X(-13.2), 0, 1.6]] },
  store: { x0: X(-47), x1: X(-40), z0: Z(-22.5), z1: Z(-16), h: 2.9, face: 1, front: [[X(-46), X(-44.6), .85, 1.9], [X(-44.1), X(-42.9), 0, 2.1], [X(-42.4), X(-41), .85, 1.9]], back: [] },
};
export const OFFICE = { x0: X(-27), x1: X(-20), z0: Z(-8), z1: Z(-2.4), h: 2.9 };                // the sheriff left. Shut for good
export const STABLE = { x0: X(-45), x1: X(-36), z0: Z(-8), z1: Z(-2.4), h: 2.9 };                // open to the street
export const BALCONY = { x0: X(-37), x1: X(-26.2), z0: Z(-16), z1: Z(-14), y: 3.05 };
export const STAIRS = { a: [X(-19.6), .03, Z(-14.7)], b: [X(-26.2), 3.05, Z(-14.7)], wide: 1.3 };
export const TOWER = { x: X(-7), z: Z(-17), d: 1.6, h: 4.2, foot: Z(-5) };                      // the lookout, with the bell
export const BELL = { x: TOWER.x, y: TOWER.h + 1.75, z: TOWER.z - .95 };
export const PIANO = { x: X(-36.2), z: Z(-18.6) }, BAR = { x0: X(-34.6), x1: X(-29), z0: Z(-20.9), z1: Z(-20.2), h: 1.02 };
export const TABLES = [[-34.2, -17.9], [-29.2, -18]].map(([u, w]) => ({ x: X(u), z: Z(w), r: .55, h: .72 }));
export const WELL = { x: X(-31), z: Z(-11.4), r: .85 }, WAGON = { x: X(-15.5), z: Z(-10.2) }, PUMP = { x: X(-49), z: Z(-13), h: 6.4 }, FIRE = { x: X(-27), z: Z(-30.4) };
export const TENTS = [[-31.2, -31.4, .5], [-23.4, -32.4, -.5]].map(([u, w, turn]) => ({ x: X(u), z: Z(w), turn }));
export const BRIDGE = { x: X(-8), z0: Z(riverW(-8) - 6.8), z1: Z(riverW(-8) + 6.8), wide: 2.4, y: .42 }, BOAT = { x: X(17), z: Z(riverW(17) + 2.4), turn: 1.9 }, PIER = { x: X(6), z0: Z(riverW(6) + 1.4), z1: Z(riverW(6) + 8), y: .34 };

// walls(b): every piece of wall as [x0, y0, z0, x1, y1, z1], for what you bump into and for what you see
export function walls(b) {
  const l = [], y0 = b.y ?? FL, y1 = y0 + b.h, low = b.y === undefined ? -.6 : y0, along = (z0, z1, holes) => { let at = b.x0; const put = (a, c, p, q) => { if (c - a > .01 && q - p > .01) l.push([a, p, z0, c, q, z1]); }; for (const [a, c, p, q] of holes) { put(at, a, low, y1); put(a, c, low, y0 + p); put(a, c, y0 + q, y1); at = c; } put(at, b.x1, low, y1); };
  const front = b.face > 0 ? [b.z1 - T, b.z1] : [b.z0, b.z0 + T], back = b.face > 0 ? [b.z0, b.z0 + T] : [b.z1 - T, b.z1]; along(...front, b.front); along(...back, b.back); l.push([b.x0, low, b.z0 + T, b.x0 + T, y1, b.z1 - T], [b.x1 - T, low, b.z0 + T, b.x1, y1, b.z1 - T]); return l;
}
export const CELL = { x: X(-15.4), gap: [Z(-18.2), Z(-17.1)] };                                  // the bars in the jail, and the way in

// ---- the ground
const offBox = (u, w, u0, w0, u1, w1) => Math.hypot(Math.max(0, u0 - u, u - u1), Math.max(0, w0 - w, w - w1));
export function height(x, z) {
  const u = x - O.x, w = z - O.z; if (Math.max(Math.abs(u), Math.abs(w)) > O.edge) return 0; const e = out(u, w), d = Math.abs(w - riverW(u));
  const flat = smooth(offBox(u, w, -51, -25, -5, 0), .3, 6) * smooth(offBox(u, w, 6, -31, 45, -3), .3, 6) * smooth(offBox(u, w, -7, 30, 11, 44), .3, 5) * smooth(offBox(u, w, -33, -34, -21, -28), .3, 4);
  const dunes = (.45 * Math.sin(u * .13 + 1.3 * Math.sin(w * .11)) * Math.sin(w * .17 + .8) + .13 * Math.sin(u * .41 - w * .33) + .32) * flat, door = (1 - smooth(Math.abs(u), 3, 8)) * smooth(w, 26, 38);
  const ring = (7 * smooth(e, .95, 1.36) * (1 - .9 * smooth(e, 1.5, 2.05)) + .8 * smooth(e, 1, 1.2)) * (.8 + .2 * Math.sin(u * .19 + w * .11) + .13 * Math.sin(u * .43 - w * .31)) * (1 - .985 * door) * (1 - .8 * (1 - smooth(d, 6, 15)));
  const slide = smooth(u, 28, 32) * (1 - smooth(u, 50, 60)), s = Math.abs(w + 16 - .03 * (u - 30)), furrow = slide * (-.34 * (1 - smooth(s, 2.2, 3.4)) + .5 * smooth(s, 2.6, 3.7) * (1 - smooth(s, 3.9, 6))), heap = .9 * (1 - smooth(Math.hypot(u - 7.6, (w + 17) * .8), .4, 3.4)); // where it slid, and the sand it pushed up
  const land = dunes + ring + furrow + heap, bed = lerp(-1, -.52, smooth(u, -46, 46)) + .13 * Math.sin(u * .55 + 1) * Math.sin(w * .8);
  return lerp(bed, land, smooth(d, 1.3, BANK));
}

// ---- the coins that lie about, and the gold in the river bed, which only shows when the water has gone down that far
const at = (u, w, y) => { const x = X(u), z = Z(w); return { x, z, y: y ?? height(x, z) + .55 }; };
export const COINS = [
  at(-8, 8, BRIDGE.y + .55), at(-8, 14, BRIDGE.y + .55), at(3, 24), at(-20, 22), at(20, 26), at(38, 24), at(-40, 20),            // on the way
  at(18, -17, 1.05), at(22, -16.6, 1.05), at(27, -17, 1.05), at(13.6, -17, 1.05), at(37, -14.8, .97), at(19.1, -24, 2.6), at(14.5, -17, 4), at(26, -17, 4), at(16, -6.3, 1), // the plane
  at(-32, -21.7, .8), at(-28.2, -17.2, .8), at(-35.5, -20.5, 3.65), at(-28.5, -21, 3.65), at(-36, -15, 3.65),                      // the saloon
  at(-13.9, -19, .8), at(-14, -24), at(-45.8, -21.2, .8), at(-41, -21.2, .8), at(-7.6, -16.6, TOWER.h + .55), at(-40.5, -4.5), at(-27, -34), at(-16, -33), at(4, -30), at(46, -26), // round the village, and far out
];
export const NUGGETS = [[-36, .6], [-28, -1.5], [-21, 1.2], [-13, -.6], [-2, 1.4], [4, -1.2], [12, .6], [22, -1], [31, .9], [40, -.3]].map(([u, d]) => { const x = X(u), z = Z(riverW(u) + d); return { x, z, y: height(x, z) + .1 }; });

// ---- dry bushes, dead trees, cactuses and rocks, sown the same way every time
let seed = 2207; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const free = (x, z, m) => { const u = x - O.x, w = z - O.z; return out(u, w) < 1.12 && offBox(u, w, -51, -25, -4.5, 0) > m && offBox(u, w, 6, -31, 45, -3) > m && offBox(u, w, -7, 28, 11.5, 46) > m && offBox(u, w, -33, -35, -21, -27) > m && Math.abs(w - riverW(u)) > BANK + .3 + m && offBox(u, w, -10.5, 0, -5.5, 30) > m && offBox(u, w, 3, 14, 9, 26) > m && !COINS.some(c => Math.hypot(c.x - x, c.z - z) < .6 + m); };
function sow(n, gap, make, others = []) { const l = []; for (let i = 0; i < n * 70 && l.length < n; i++) { const x = X(R(-60, 60)), z = Z(R(-46, 46)), o = make(x, z); if (!free(x, z, o.m) || [...l, ...others].some(p => Math.hypot(p.x - x, p.z - z) < gap + (p.m ?? 0) + o.m)) continue; l.push(o); } return l; }
export const TREES = [...sow(9, 5, (x, z) => ({ x, z, h: R(2.6, 4.2), spin: R(0, 6), m: .4 })), { x: X(-38.2), z: Z(-11.2), h: 3.4, spin: 1, m: .4 }, { x: X(1.5), z: Z(-9), h: 4.2, spin: 4, m: .4 }];
export const CACTI = sow(16, 4, (x, z) => ({ x, z, s: R(.7, 1.2), spin: R(0, 6), arms: Math.floor(R(0, 3.99)), m: .4 }), TREES);
export const ROCKS = sow(26, 1.6, (x, z) => { const r = R(.5, 1.7); return { x, z, r, h: r * R(.7, 1.2), spin: R(0, 9), m: r * .8 }; }, [...TREES, ...CACTI]);
export const BUSHES = sow(60, 1.1, (x, z) => ({ x, z, s: R(.6, 1.3), spin: R(0, 6), m: .1 }), [...TREES, ...CACTI, ...ROCKS]);
export const CLIFFS = [[-5.6, 40, 2.9, 5.4], [5.6, 40.2, 2.9, 5], [-6.6, 45, 3.4, 6.6], [6.8, 45.4, 3.5, 6.2]].map(([u, w, r, h], i) => ({ x: X(u), z: Z(w), r, h, spin: i * 2.3 })); // the red rocks on both sides of the way back
export const HOME = [[-2.9, -40.4, 1.5, 3.1], [2.9, -40.6, 1.5, 2.9], [-2.7, -43, 1.6, 3.7], [2.8, -43.1, 1.6, 3.5]].map(([a, z, r, h], i) => ({ x: GATE.x + a, z, r, h, spin: i * 1.7 + 1 })); // and those behind the shop

// ---- the outlaws. They look mean and do nothing
export const OUTLAWS = [
  { name: 'Barkeep Bo', x: X(-31.6), y: FL + .55, z: Z(-21.6), yaw: 0, fur: 0x6b3f22, skin: 0xd8a878, wear: ['bow', 'tache'], says: ['We have dust, warm dust, and dust with ice. We are out of ice.', 'Careful on the stairs. The last sheriff was not.', 'The river used to run right past my window!'] },
  { name: 'One-Eye Olga', x: X(-26), y: 0, z: Z(-28.8), yaw: Math.PI, fur: 0x2b2b30, skin: 0xb98a62, wear: ['cowboy', 'patch'], says: ['Sit down, stranger. Not there. That is my rock.', 'When the water sinks, there is gold in the mud. You did not hear it from me.', 'I had two eyes until I bet one at cards.'] },
  { name: 'Quick Nick', x: X(-8.05), y: TOWER.h, z: Z(-17.5), yaw: 0, fur: 0x9c4a1e, skin: 0xe0b48c, wear: ['cowboy', 'scarf'], says: ['I saw that plane come down. Loudest banana delivery ever!', 'Ring the bell if you see a sheriff. Or if you are bored.', 'Nobody sneaks up on Quick Nick! ...How did you get up here?'] },
  { name: 'Grandpa Grit', x: X(-29.2), y: 0, z: Z(-13.6), yaw: .5, fur: 0xb9b4a8, skin: 0xc79a74, wear: ['tache', 'cowboy'], says: ['When I was little you could swim in that river.', 'They say the captain left a chest in the tail of that plane.', 'This town has no law. We do have a bedtime.'] },
];

// ---- everything solid, in the shapes world.js uses. Each one follows what waste.js draws, so when you change one, change the other
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'wood') => boxes.push({ x0, y0, z0, x1, y1, z1, sound }), post = (x, z, r, top, climbTo = 0) => posts.push({ x, z, r, top, climbTo }), plank = (a, b, w, t = .1, sound = 'wood') => planks.push([a, b, w, { t, sound }]);
  { const p = PLANE, z = p.z, M = 'metal', side = (q, a, b, y0 = -1, y1 = 2.95) => box(a, y0, z + (q > 0 ? 1.5 : -1.8), b, y1, z + (q > 0 ? 1.8 : -1.5), M); // the body
    side(-1, p.cab, p.x1); side(1, p.cab, p.door[0]); side(1, p.door[1], p.x1); side(1, p.door[0], p.door[1], -1, p.floor - .02); side(1, p.door[0], p.door[1], 2.62, 2.95);
    box(p.x0 + .5, -1, z - 1.2, p.cab, 2.6, z + 1.2, M); box(p.cab, -.6, z - 1.5, p.x1, p.floor, z + 1.5, M); box(p.cab, 3.22, z - 1.15, p.x1, p.top, z + 1.15, M); for (const q of [-1, 1]) box(p.cab, 2.85, z + (q > 0 ? 1.05 : -1.65), p.x1, 3.22, z + (q > 0 ? 1.65 : -1.05), M);
    for (const q of [-1, 1]) box(p.wall - .06, p.floor, z + (q > 0 ? .55 : -1.5), p.wall + .06, 3.2, z + (q > 0 ? 1.5 : -.55), M); box(p.cab, p.floor, z - 1.4, X(12.85), 1.3, z + 1.4, M); for (const q of [-1, 1]) box(X(13.9), p.floor, z + q * .75 - .3, X(14.5), 1.0, z + q * .75 + .3, 'rug');
    for (const o of SEATS) box(o.x - .3, p.floor, o.z - .32, o.x + .3, p.floor + .48, o.z + .32, 'rug'); for (const o of CARGO) box(o.x - o.s, p.floor, o.z - o.s, o.x + o.s, p.floor + 2 * o.s, o.z + o.s);
    plank([X(31.9), .02 + height(X(31.9), z), z], [p.x1, p.floor, z], 2.3, .1, M); plank([(p.door[0] + p.door[1]) / 2, .03, z + 4.3], [(p.door[0] + p.door[1]) / 2, p.floor, z + 1.5], 1.3, .1, M); plank(WING.tip, WING.root, WING.wide, .3, M); plank(TORN.a, TORN.b, TORN.wide, .3, M);
    box(ENGINE.x - ENGINE.l, ENGINE.y - ENGINE.r, ENGINE.z - ENGINE.r, ENGINE.x + .6, ENGINE.y + ENGINE.r, ENGINE.z + ENGINE.r, M); post(LOST.x, LOST.z, LOST.r + .25, 1.1); }
  { const t = TAIL, n = 6, M = 'metal'; for (let i = 0; i < n; i++) { const a = lerp(t.x0, t.x1 - 1, i / n), b = lerp(t.x0, t.x1 - 1, (i + 1) / n), r = tailR((a + b) / 2 / (t.x1 - t.x0) - t.x0 / (t.x1 - t.x0)); for (const q of [-1, 1]) box(a, -1, t.z + (q > 0 ? r - .22 : -r), b, t.cy + r * .6, t.z + (q > 0 ? r : -r + .22), M); box(a, t.cy + r - .22, t.z - r * .7, b, t.cy + r, t.z + r * .7, M); } box(t.x0, -.6, t.z - 1.5, t.x1, t.floor, t.z + 1.5, M); box(X(41.2), 0, t.z - 1, t.x1, 1.8, t.z + 1, M); plank([X(31.8), height(X(31.8), t.z) + .02, t.z], [t.x0, t.floor, t.z], 2.2, .1, M); box(CHEST.x - .3, CHEST.y, CHEST.z - .46, CHEST.x + .3, CHEST.y + .62, CHEST.z + .46); }
  for (const b of Object.values(HOUSES)) { const S = b.stone ? 'rock' : 'wood'; for (const q of walls(b)) box(...q, S); const top = (b.y ?? FL) + b.h; box(b.x0 - .15, top, b.z0 - .15, b.x1 + .15, top + .15, b.z1 + .1, S); if (b.y === undefined) { box(b.x0, -.6, b.z0, b.x1, FL, b.z1, S); box(b.x0, -.4, b.z1, b.x1, FL - .04, b.z1 + (b === HOUSES.saloon ? 2 : 1.4)); { const m = (b.x0 + b.x1) / 2, e = b.z1 + (b === HOUSES.saloon ? 2 : 1.4); plank([m, .02, e + .8], [m, FL - .03, e - .05], b.x1 - b.x0, .08); } } }
  { const b = OFFICE; box(b.x0, -.5, b.z0, b.x1, b.h + .2, b.z1); const s = STABLE; box(s.x0, -.5, s.z1 - .16, s.x1, s.h, s.z1); for (const x of [s.x0, s.x1 - .16]) box(x, -.5, s.z0, x + .16, 1.3, s.z1); for (const x of [s.x0 + .1, (s.x0 + s.x1) / 2, s.x1 - .1]) post(x, s.z0 + .1, .1, s.h); box(s.x0 - .2, s.h, s.z0 - .3, s.x1 + .2, s.h + .14, s.z1 + .1); box(X(-44.4), -.2, Z(-4.4), X(-42.4), .9, Z(-2.8), 'rug'); box(X(-44.2), .9, Z(-4), X(-43), 1.6, Z(-2.9), 'rug'); }
  { const b = BALCONY; box(b.x0, b.y - .15, b.z0, b.x1, b.y, b.z1); for (let i = 0; i < 4; i++) post(lerp(b.x0 + .12, X(-27.2), i / 3), b.z1 - .12, .1, b.y); box(b.x0, b.y, b.z1 - .1, b.x1, b.y + .75, b.z1); box(b.x0, b.y, b.z0, b.x0 + .1, b.y + .75, b.z1); plank(STAIRS.a, STAIRS.b, STAIRS.wide); }
  { box(BAR.x0, FL, BAR.z0, BAR.x1, FL + BAR.h, BAR.z1); box(X(-34.6), FL, Z(-22.84), X(-29), FL + 2, Z(-22.5)); for (const t of TABLES) post(t.x, t.z, t.r, FL + t.h); box(PIANO.x - .32, FL, PIANO.z - .8, PIANO.x + .32, FL + 1.25, PIANO.z + .8); box(X(-29.4), 3.05, Z(-22.7), X(-27.4), 3.5, Z(-21.4), 'rug'); }
  { const c = CELL, j = HOUSES.jail; box(c.x - .05, FL, j.z0 + T, c.x + .05, FL + j.h, c.gap[0], 'metal'); box(c.x - .05, FL, c.gap[1], c.x + .05, FL + j.h, j.z1 - T, 'metal'); box(X(-18.2), FL, Z(-21.4), X(-17.2), FL + .75, Z(-19.8)); box(X(-46.4), FL, Z(-20.5), X(-42), FL + .95, Z(-19.8)); }
  { const t = TOWER; box(t.x - t.d, t.h - .14, t.z - t.d, t.x + t.d, t.h, t.z + t.d); for (const a of [-1, 1]) for (const b of [-1, 1]) post(t.x + a * (t.d - .15), t.z + b * (t.d - .15), .14, t.h + 2.4); for (const a of [-1, 1]) box(t.x + a * (t.d - .05) - .05, t.h, t.z - t.d, t.x + a * (t.d - .05) + .05, t.h + .7, t.z + t.d); box(t.x - t.d, t.h, t.z - t.d, t.x + t.d, t.h + .7, t.z - t.d + .1); box(t.x - t.d - .3, t.h + 2.4, t.z - t.d - .3, t.x + t.d + .3, t.h + 2.55, t.z + t.d + .3); plank([t.x, .03, t.foot], [t.x, t.h, t.z + t.d], 1.4); }
  { const b = BRIDGE; box(b.x - b.wide / 2, b.y - .16, b.z0, b.x + b.wide / 2, b.y, b.z1); for (const s of [-1, 1]) { const z = s < 0 ? b.z0 : b.z1, e = z + s * 1.7; plank([b.x, height(b.x, e) + .02, e], [b.x, b.y, z], b.wide); for (let i = 0; i < 5; i++) post(b.x + s * (b.wide / 2 + .06), lerp(b.z0 + .2, b.z1 - .2, i / 4), .07, b.y + .85); } }
  { const p = PIER; box(p.x - .7, p.y - .12, p.z0, p.x + .7, p.y, p.z1); }
  post(WELL.x, WELL.z, WELL.r, .85); { const g = WAGON; box(g.x - 1.5, .3, g.z - .8, g.x + 1.5, .85, g.z + .8); post(PUMP.x, PUMP.z, .5, PUMP.h, PUMP.h - .4); for (const t of TENTS) post(t.x, t.z, 1.0, 1.3); }
  for (const r of ROCKS) post(r.x, r.z, r.r * .9, height(r.x, r.z) + r.h * .92); for (const t of TREES) post(t.x, t.z, .2, height(t.x, t.z) + t.h, height(t.x, t.z) + t.h - .6); for (const c of CACTI) post(c.x, c.z, .27 * c.s, height(c.x, c.z) + 2.9 * c.s);
  for (const c of CLIFFS) post(c.x, c.z, c.r * 1.1, c.h); for (const c of HOME) post(c.x, c.z, c.r * 1.1, c.h + .2);
  { const c = Math.cos(MAP.turn), s = Math.sin(MAP.turn); for (const e of [-1, -.5, 0, .5, 1]) post(MAP.x + c * e * .9, MAP.z - s * e * .9, .12, height(MAP.x, MAP.z) + 2.6); for (const q of [-1, 1]) post(DOORS.lobby.x + q * .82, DOORS.lobby.z, .13, height(DOORS.lobby.x, DOORS.lobby.z) + 2.2); }
  return { boxes, posts, planks, rods };
}
export const SEATS = [0, 1, 2, 3].map(i => ({ x: X(16.8 + i * 1.5), z: PLANE.z - 1.0 }));       // along the north side
export const CARGO = [[20.6, .95, .42], [21.7, 1.0, .4], [22.8, .95, .36], [27.4, -.95, .45], [28.1, .95, .4]].map(([u, b, s]) => ({ x: X(u), z: PLANE.z + b, s }));
export const indoors = p => { const i = (b, y0, y1) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > y0 - .1 && p.y < y1; const h = HOUSES; return i(h.saloon, FL, 5.4) || i(h.jail, FL, 2.8) || i(h.store, FL, 2.9) || p.x > PLANE.cab && p.x < PLANE.x1 && Math.abs(p.z - PLANE.z) < 1.5 && p.y > .4 && p.y < 2.6 || p.x > TAIL.x0 && p.x < TAIL.x1 && Math.abs(p.z - TAIL.z) < 1.5 && p.y < 2; };
export const wet = (x, z, now) => { const y = level(now) - height(x, z); return fromRiver(x, z) < BANK && y > 0 ? y : 0; }; // metres of water here
