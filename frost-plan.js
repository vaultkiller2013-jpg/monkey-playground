// The map of Level 5, "Frostfall Pass": a snowed-in camp high in the mountains at night, reached after you have finished Level 4. This file only holds where everything is;
// frost.js draws it and runs the game in it. It lies far to the north-west, where nobody else can walk. u and w are metres from the middle: +u is east, +w is south.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const O = { x: -420, z: -420, r: 47, edge: 72, lid: 24 };   // its middle, how far you can walk, how far it reaches, and how high you can get
const X = u => O.x + u, Z = w => O.z + w;
export const inFrost = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.edge + m;
export function keepIn(p) { const x = p.x - O.x, z = p.z - O.z, r = Math.hypot(x, z); p.y = Math.min(p.y, O.lid); if (r > O.r) { p.x = O.x + x * O.r / r; p.z = O.z + z * O.r / r; } }

// ---- the places
export const CABIN = { x: O.x, z: Z(37), w: 3, d: 2.4, h: 2.7, door: .8, top: 2.15 };   // the warm cabin in the south, where you arrive. Rime cannot get in. The door looks north
export const LAKE = { x: X(2), z: Z(-3), r: 13 };                                        // the frozen lake in the middle. You slide on it
export const SHIP = { x: X(3), z: Z(-3), l: 6, w: 2, deck: 2.2 };                        // an old ship, frozen into it. l, w: half its length and width
export const PLANE = { x: X(-27), z: Z(9), turn: .45, r: 1.25 };                         // a crashed plane, in the west
export const CAVE = { x: X(28), z: Z(-10), w: 2.7, l: 6, h: 3.5, t: 1.3 };               // the ice cave in the east, open at both ends
export const PEAK = { x: X(-22), z: Z(-25), h: 6.4, top: 3.4, foot: 14 };                // the lookout hill in the north-west
export const STATION = { x: X(7), z: Z(-41), w: 3, d: 1.9, y: .5 };                      // the cable car station in the north. The cable car comes when all beacons burn
export const LAIR = { x: X(-5), z: Z(-29) };                                             // where Rime waits
const turned = (o, x, z) => { const c = Math.cos(o.turn), s = Math.sin(o.turn); return [o.x + x * c + z * s, o.z - x * s + z * c]; };

// The ground: gentle drifts, a hill, a flat place under everything that was built, and a rim that rises to the mountains
export const lakeEdge = (x, z) => { const a = Math.atan2(z - LAKE.z, x - LAKE.x); return Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r - .7 * Math.sin(a * 3 + 1) - .45 * Math.sin(a * 7); }; // how far outside the ice you are
export function height(x, z) {
  const u = x - O.x, w = z - O.z, r = Math.hypot(u, w), drift = .55 * Math.sin(u * .19 + Math.sin(w * .13) * 1.3) * Math.sin(w * .17 + .8) + .22 * Math.sin(u * .43 + w * .31) + .30;
  const flat = (o, a, b) => smooth(Math.hypot(x - o.x, z - o.z), a, b); let k = flat(CABIN, 5, 9.5) * smooth(lakeEdge(x, z), .2, 4.5) * flat(PLANE, 6, 11) * flat(STATION, 5, 9);
  { const dx = Math.max(0, Math.abs(x - CAVE.x) - CAVE.w - 1.6), dz = Math.max(0, Math.abs(z - CAVE.z) - CAVE.l - .8); k *= smooth(Math.hypot(dx, dz), .3, 4); }
  const hill = PEAK.h * (1 - smooth(Math.hypot(x - PEAK.x, z - PEAK.z), PEAK.top, PEAK.foot)), rim = Math.max(0, r - 45);
  return drift * k * (1 - smooth(hill, 3.5, PEAK.h)) + hill + 5.5 * (1 - Math.exp(-rim * rim * .006)) * (1 + .12 * Math.sin(Math.atan2(w, u) * 9));
}
export const onIce = (x, z) => lakeEdge(x, z) < 0;

// ---- fires. The stove in the cabin and the campfire in front of it always burn. The four beacons are what you have to light
export const FIRES = [{ x: X(-2.2), y: .62, z: Z(35.8), name: 'stove' }, { x: X(4.2), y: 0, z: Z(29), name: 'campfire' }];
FIRES[1].y = height(FIRES[1].x, FIRES[1].z) + .3;
const plane = turned(PLANE, 3, 3.5);
export const BEACONS = [
  { x: X(6.6), z: SHIP.z, y: SHIP.deck, name: 'ship', at: 'the frozen ship' },
  { x: plane[0], z: plane[1], y: 0, name: 'plane', at: 'the crashed plane' },
  { x: CAVE.x, z: CAVE.z, y: 0, name: 'cave', at: 'the ice cave' },
  { x: PEAK.x, z: PEAK.z, y: PEAK.h, name: 'lookout', at: 'the lookout hill' },
].map(b => ({ ...b, fire: b.y + 1.12 }));          // fire: how high its flame is
export const ALL = (1 << BEACONS.length) - 1;
export const PRIZE = 750;                           // coins for getting out with the cable car, once a day
export const WARM = 3.6;                            // how far a fire keeps you warm, and Rime away

// ---- the rules, in seconds
export const TORCH = 36, STORMY = 2;                // how long a torch burns, and how much faster in a storm
export const COLD = 85, BLIZZARD = 1.8, HELD = .45; // how long you can stay out in the cold, how much faster you freeze in a storm, and how much slower with a torch in your hand
export const ROUND = 78, STORM = 18, SOON = 5;      // a storm comes once in this many seconds, how long it lasts, and how long before it you are warned

export const DOORS = {
  home: { x: CABIN.x, z: CABIN.z + CABIN.d - .22, dx: 0, dz: 1, half: .62 },        // the back of the cabin: the way to the lobby
  lobby: { x: -4.9, z: 29.5, dx: 1, dz: 0 },                                        // where you come out in the lobby
};
export const LAND = { x: CABIN.x + .3, z: CABIN.z - .5, yaw: Math.PI };                   // where you stand when you arrive, and when Rime or the cold got you
export const WRECK = { x: X(13), y: 1.2, z: Z(55), turn: .42, lean: -.30 };         // the Ferris wheel from Level 4, where it came down the mountain and stuck in the snow, out of reach
export const CAR = { x: X(10.6), y: .52, z: Z(36.4), yaw: -2.5, tip: -.34 };              // one of its cars lies in the camp
export const SPOTS = [[2.0, 1.1], [1.9, -.5], [3.3, .4], [3.4, 1.9]].map(([a, b]) => ({ x: CAR.x + a * Math.cos(CAR.yaw) + b * Math.sin(CAR.yaw), z: CAR.z - a * Math.sin(CAR.yaw) + b * Math.cos(CAR.yaw) })); // where those who sat in it get up
export const DOCK = { x: STATION.x, z: STATION.z - .7, r: 1.05 };                    // stand here to get into the cable car
export const CABLE = { from: [STATION.x, 5.15, STATION.z - .7], to: [X(46), 46, Z(-150)] }; // it hangs from here to there

// ---- where Rime cannot get you
export const inCabin = (x, z, m = 0) => Math.abs(x - CABIN.x) < CABIN.w + m && Math.abs(z - CABIN.z) < CABIN.d + m;
export const safe = (x, z) => inCabin(x, z, .15);
export const beyond = (x, z) => Math.hypot(x - O.x, z - O.z) > O.r - 1.2;
// by a fire that burns. bits: which beacons are lit
export function nearFire(p, bits) { for (const f of FIRES) if (Math.hypot(p.x - f.x, p.z - f.z) < WARM && Math.abs(p.y - f.y) < 2.6) return f; for (let i = 0; i < BEACONS.length; i++) { const b = BEACONS[i]; if (bits >> i & 1 && Math.hypot(p.x - b.x, p.z - b.z) < WARM && Math.abs(p.y - b.y) < 1.7) return b; } return null; }

// ---- the ways between the places, trodden into the snow. offWay: how far you are from the nearest
const WAYS = [[[0, 34], [1, 24], [2, 14], [3, 5]], [[1, 24], [-10, 19], [-21, 13]], [[1, 24], [14, 16], [24, 3], [28, -4]], [[28, -17], [21, -30], [9, -37]], [[-24, 1], [-24, -8], [-22, -20]], [[-20, -30], [-9, -35], [4, -38]], [[3, -16], [6, -28], [7, -38]]].map(l => l.map(([u, w]) => [X(u), Z(w)]));
export function offWay(x, z) { let m = 1e9; for (const l of WAYS) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], dx = l[i][0] - a, dz = l[i][1] - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - a - dx * t, z - b - dz * t)); } return m; }

// Trees and rocks, sown the same way every time. s: size
let seed = 515; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const room = (x, z, m) => offWay(x, z) > 1.5 + m && lakeEdge(x, z) > 1 + m && Math.hypot(x - CABIN.x, z - CABIN.z) > 5.5 + m && Math.hypot(x - FIRES[1].x, z - FIRES[1].z) > 3.5 && Math.hypot(x - PLANE.x, z - PLANE.z) > 8.5 + m && !(Math.abs(x - CAVE.x) < CAVE.w + 3 + m && Math.abs(z - CAVE.z) < CAVE.l + 3) && Math.hypot(x - PEAK.x, z - PEAK.z) > 6.5 && Math.hypot(x - STATION.x, z - STATION.z) > 6.5 + m && Math.hypot(x - LAIR.x, z - LAIR.z) > 4.5;
function sow(n, r1, gap, make) { const out = []; for (let i = 0; i < n * 30 && out.length < n; i++) { const a = R(0, 6.2832), r = Math.sqrt(R(.02, 1)) * r1, x = O.x + Math.cos(a) * r, z = O.z + Math.sin(a) * r, o = make(x, z); if (!room(x, z, o.m) || [...out, ...TREES].some(p => Math.hypot(p.x - x, p.z - z) < gap)) continue; out.push(o); } return out; }
export const TREES = []; TREES.push(...sow(64, 45.5, 3.4, (x, z) => ({ x, z, s: R(.75, 1.25), spin: R(0, 6), m: .2, r: .24 })).filter(t => Math.abs(t.x - CABIN.x) > 4 || Math.abs(t.z - Z(29)) > 7)); // none in the yard, where it would hide you from the camera as you step out
export const ROCKS = sow(26, 45, 2.6, (x, z) => { const r = R(.6, 1.5); return { x, z, r, h: r * R(.75, 1.35), spin: R(0, 9), m: r * .7 }; });

// ---- everything solid, in the shapes world.js uses. Each one follows what frost.js draws, so when you change one, change the other
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'wood') => boxes.push({ x0, x1, y0, y1, z0, z1, sound }), post = (x, z, r, top, climbTo = 0) => posts.push({ x, z, r, top, climbTo }), rod = (a, b, r) => rods.push([a, b, r]);
  // the cabin: four walls with a door in the north one, a roof you can stand on, the stove, a bunk and a barrel
  { const { x, z, w, d, h, door, top } = CABIN, t = .2, n = z - d; box(x - w - t, 0, n - t, x - w, h, z + d + t); box(x + w, 0, n - t, x + w + t, h, z + d + t); box(x - w, 0, z + d, x + w, h, z + d + t); box(x - w, 0, n - t, x - door, h, n); box(x + door, 0, n - t, x + w, h, n); box(x - door, top, n - t, x + door, h, n); box(x - w - t, h, n - t, x + w + t, h + .1, z + d + t);
    for (const s of [-1, 1]) planks.push([[x + s * (w + .75), h - .02, z], [x + s * .02, h + 1.55, z], 2 * d + 1.5, { t: .16 }]); { const f = FIRES[0]; box(f.x - .42, 0, f.z - .36, f.x + .42, 1.0, f.z + .36, 'metal'); rod([f.x, 1, f.z - .15], [f.x, 4.3, f.z - .15], .09); }
    box(x + w - .95, 0, z + .2, x + w, .55, z + d); post(x - w + .45, z + .9, .3, .75); }
  { const f = FIRES[1], g = f.y - .3; for (let i = 0; i < 3; i++) { const a = i * 2.1 + .5, c = Math.cos(a), s = Math.sin(a); rod([f.x + c * 2 - s * .7, g + .2, f.z + s * 2 + c * .7], [f.x + c * 2 + s * .7, g + .2, f.z + s * 2 - c * .7], .2); } post(f.x, f.z, .4, g + .22); }
  // the ship: a hull with a pointed bow and stern, rails, a wheelhouse, a mast you can climb and a gangplank up from the ice
  { const { x, z, l, w, deck } = SHIP; box(x - l, -.2, z - w, x + l, deck, z + w); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * .62, b = w * (1 - (i + 1) / 4.6); s > 0 ? box(x + l + a, -.2, z - b, x + l + a + .62, deck + .1 * i, z + b) : box(x - l - a - .62, -.2, z - b, x - l - a, deck, z + b); }
    const gap = x - 1.6; box(x - l, deck, z - w, x + l, deck + .55, z - w + .1); box(x - l, deck, z + w - .1, gap - .7, deck + .55, z + w); box(gap + .7, deck, z + w - .1, x + l, deck + .55, z + w);
    planks.push([[gap, .02, z + w + 5.2], [gap, deck + .02, z + w - .02], 1.25, { t: .1 }]); box(x - l + .2, deck, z - 1.25, x - l + 2.5, deck + 2.1, z + 1.25); box(x - l, deck + 2.1, z - 1.5, x - l + 2.8, deck + 2.25, z + 1.5); post(x + .6, z, .17, deck + 8.4, deck + 6.6); rod([x + .6, deck + 5.2, z - 2.6], [x + .6, deck + 5.2, z + 2.6], .09); box(x + 1.4, deck, z - 1.7, x + 2.2, deck + .7, z - .9); }
  // the plane: a long body, one wing you can walk up, one that broke off, and the tail
  { const at = (a, y, b) => { const [p, q] = turned(PLANE, a, b); return [p, y, q]; }; rod(at(-5.6, 1.25, 0), at(4.6, .95, 0), PLANE.r); planks.push([at(-.4, .12, 7.4), at(.1, 2.05, 1.1), 2, { t: .14, sound: 'metal' }], [at(4.6, .5, -7.6), at(6.6, .42, -3.2), 1.9, { t: .3, sound: 'metal' }]); rod(at(-5.5, 2, 0), at(-6.1, 4.1, 0), .22); planks.push([at(-5.6, 2.1, -2), at(-5.6, 2.1, 2), .9, { t: .1, sound: 'metal' }]); }
  // the ice cave: two thick walls and a roof
  { const { x, z, w, l, h, t } = CAVE; for (const s of [-1, 1]) box(s < 0 ? x - w - t : x + w, -.3, z - l, s < 0 ? x - w : x + w + t, h, z + l, 'rock'); box(x - w - t, h, z - l, x + w + t, h + .9, z + l, 'rock'); }
  // the station: a platform with a ramp, a roof on four posts, and the mast that holds the cable
  { const { x, z, w, d, y } = STATION; box(x - w, -.3, z - d, x + w, y, z + d); planks.push([[x, .02, z + d + 2.2], [x, y + .01, z + d - .02], 2.6, { t: .1 }]); for (const s of [-1, 1]) for (const e of [-1, 1]) post(x + s * (w - .15), z + e * (d - .15), .1, 4.1); box(x - w - .3, 4.1, z + .5, x + w + .3, 4.3, z + d + .3); post(x + w + .9, z - .7, .22, 6.2); }
  post(CAR.x, CAR.z, .62, CAR.y + .95);
  for (const b of BEACONS) post(b.x, b.z, .36, b.y + .86);
  for (const t of TREES) { const g = height(t.x, t.z); post(t.x, t.z, t.r * t.s, 1e3, g + 3.6 * t.s); } for (const r of ROCKS) post(r.x, r.z, r.r * .9, height(r.x, r.z) + r.h * .92, r.h > 1.5 ? 1e3 : 0);
  return { boxes, posts, planks, rods };
}
// For Rime's own map (hunter.js): what else he has to walk around, as round spots
export const BLOCKS = [...Array.from({ length: 9 }, (_, i) => { const [x, z] = turned(PLANE, -6 + i * 1.35, 0); return { x, z, r: 1.35 }; }), ...Array.from({ length: 5 }, (_, i) => { const [x, z] = turned(PLANE, -.3, 1.8 + i * 1.3); return { x, z, r: .95 }; }), ...[-7.2, -5.4, -3.6].map((w, i) => { const [x, z] = turned(PLANE, 4.8 + i * .85, w); return { x, z, r: 1 }; }), ...Array.from({ length: 5 }, (_, i) => ({ x: SHIP.x - 1.6, z: SHIP.z + SHIP.w + .6 + i, r: .8 })), { x: FIRES[1].x, z: FIRES[1].z, r: 1.2 }, { x: CAR.x, z: CAR.z, r: .9 }];
// Where he walks his rounds
export const ROUNDS = [[-5, -29], [3, -33], [13, -33], [22, -27], [28, -19], [28, -8], [26, 3], [16, 11], [6, 14], [2, 21], [-9, 18], [-18, 14], [-20, 2], [-13, -4], [-25, -10], [-22, -20], [-31, -22], [-12, -16], [-10, 6], [17, -14], [12, 24], [-30, 20], [35, 10], [1, -17]].map(([u, w]) => ({ x: X(u), z: Z(w), y: 0 }));
