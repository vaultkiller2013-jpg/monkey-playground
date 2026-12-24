// The map of Level 3, the long road: a big forest of tall pines at night. This file only holds where everything is: pines.js draws it and runs the game in it.
// It lies far north of the jungle, where nobody can walk. u and w are metres from its middle, and w grows towards the south, where the road comes in.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const O = { x: 0, z: -300, r: 74, edge: 82, lid: 24 };       // its middle, how far you can walk, how far it reaches, and how high you can get
export const STOP = { x: O.x, z: O.z + 214, r: 9.5, edge: 15 };       // the truck stop at the far end of the road, where the ride starts
const X = u => O.x + u, Z = w => O.z + w;
export const GIANT = 3.3; // how much bigger than his model Mayday is here
export const inForest = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.edge + m;
export const atStop = (x, z, m = 0) => Math.hypot(x - STOP.x, z - STOP.z) < STOP.edge + m;
export const inPines = (x, z, m = 0) => inForest(x, z, m) || atStop(x, z, m);
export function keepIn(p) { const c = atStop(p.x, p.z, 4) ? STOP : O, x = p.x - c.x, z = p.z - c.z, r = Math.hypot(x, z); p.y = Math.min(p.y, O.lid); if (r > c.r) { p.x = c.x + x * c.r / r; p.z = c.z + z * c.r / r; } }

// ---- the road, as points one metre apart from the truck stop to where it is blocked
const bend = [[0, 226], [0, 206], [-1, 188], [-9, 166], [-8, 142], [4, 118], [7, 96], [2, 76], [0, 60], [0, 44], [-3, 30], [-13, 17], [-28, 8], [-46, 3], [-64, 2], [-82, 1]];
export const ROAD = []; { // a smooth line through the bends
  const P = bend, at = (i, t) => [0, 1].map(k => { const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]].map(q => q[k]); return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); });
  let last = null, run = 0; for (let i = 0; i < P.length - 1; i++) for (let n = 0; n < 200; n++) { const q = at(i, n / 200); if (last) run += Math.hypot(q[0] - last[0], q[1] - last[1]); if (!last || run >= 1) { ROAD.push({ x: X(q[0]), z: Z(q[1]) }); run = last ? run - 1 : 0; } last = q; }
  ROAD.forEach((p, i) => { const a = ROAD[Math.max(0, i - 2)], b = ROAD[Math.min(ROAD.length - 1, i + 2)]; p.yaw = Math.atan2(b.x - a.x, b.z - a.z); });
}
export const WIDE = 2.9; // half the width of the road
export const offRoad = (x, z) => { let m = 1e9; for (let i = 0; i < ROAD.length; i += 2) { const d = (ROAD[i].x - x) ** 2 + (ROAD[i].z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
// Where the truck is after s metres: it keeps to the right-hand lane. yaw: which way it points
export function drive(s, out = {}) { const i = clamp(s, 0, ROAD.length - 1.001), k = Math.floor(i), a = ROAD[k], b = ROAD[k + 1], t = i - k, y = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * t; out.x = lerp(a.x, b.x, t) - Math.cos(y) * 1.45; out.z = lerp(a.z, b.z, t) + Math.sin(y) * 1.45; out.yaw = y; return out; }
const along = w => ROAD.findIndex(p => p.z <= Z(w));
export const TRIP = { from: along(209), to: along(46.5) }, START = drive(TRIP.from), PARK = drive(TRIP.to); // where the truck waits, and where it arrives
export const SEATS = [[.44, .80, .42], [-.44, .80, .42], [.46, 1.06, -1.0], [-.46, 1.06, -1.0]]; // in the truck: to its left, up and ahead. The first one drives
export const seatAt = (i, T = PARK) => { const [a, y, b] = SEATS[i], c = Math.cos(T.yaw), s = Math.sin(T.yaw); return { x: T.x + a * c + b * s, y, z: T.z - a * s + b * c }; };

// ---- the places
export const BUBBLE = { x: X(-4.2), z: Z(209.5), r: 1.75 };
export const GAS = { x: X(9.4), z: Z(46), half: 3.3, long: 4.6, h: 4.7, shop: { x0: X(14.6), x1: X(21.4), z0: Z(41.4), z1: Z(50.6), h: 3.3 } }; // the roof over the pumps, and the shop
export const PUMPS = [[9.4, 43.8], [9.4, 48.2]].map(([u, w]) => ({ x: X(u), z: Z(w) }));
export const RANGER = { x: X(-36), z: Z(-20), w: 3.6, d: 2.7, h: 2.8, door: .85, porch: 2, rise: 1.7, lap: .55 };   // half its width and depth. The door faces south
// Its roof: where the ridge is, how far the two slopes reach, how much higher the ridge is than the walls, and how far it sticks out over the side walls
export const roof = () => ({ mid: RANGER.z + (RANGER.porch - .3) / 2, reach: RANGER.d + RANGER.porch / 2 + RANGER.lap, rise: RANGER.rise, out: RANGER.w + .6 });
export const CAMP = { x: X(37), z: Z(-7), r: 7.2 };
export const TENTS = [[-4.3, -2.6, .9], [.4, -5.2, 0], [4.7, -1.8, -1.1]].map(([a, b, turn]) => ({ x: CAMP.x + a, z: CAMP.z + b, turn }));
export const TOWER = { x: X(-40), z: Z(-52), half: 1.7, y: 5, foot: X(-27.2) };                 // an old fire lookout. foot: where its ramp starts
export const CAMPER = { x: X(47), z: Z(-42), turn: .5, w: 1.15, l: 2.7, h: 2.3 };               // a camper somebody left in a hurry
export const LOGS = [[-50, 30, 0], [-55.6, 23.4, 0], [-45, 23, 1.57]].map(([u, w, turn]) => ({ x: X(u), z: Z(w), turn, l: 2.9, r: .36 })), YARD = { x: X(-50), z: Z(26) }; // the logging camp
export const MAST = { x: X(5), z: Z(-57), h: 15 }, LAIR = { x: X(-4), z: Z(-62) };             // the storm siren mast. He sleeps standing up beside it
export const CANS = [{ x: TOWER.x - .9, y: TOWER.y, z: TOWER.z + .6, name: 'lookout' }, { x: X(43.6), y: 0, z: Z(-40.4), name: 'camper' }, { x: X(-50.4), y: 0, z: Z(25.6), name: 'logging camp' }, { x: MAST.x + 1.3, y: 0, z: MAST.z + 1.5, name: 'siren mast' }]; // the gas cans to find
export const WRECK = { x: X(-60), z: Z(2) }; // what blocks the road
// Lamps: where, how strong, their color and how they burn: 0 steady, 1 like a fire, 2 failing, 3 slowly on and off
const WARM = [1, .60, .26], COLD = [.80, .95, 1], RED = [1, .16, .08], AMBER = [1, .55, .16];
const aside = (a, q) => [a * Math.cos(CAMPER.turn) + q * Math.sin(CAMPER.turn), q * Math.cos(CAMPER.turn) - a * Math.sin(CAMPER.turn)]; // from the middle of the camper
// The last three numbers: from the lamp to what it hangs on
export const LAMPS = [
  [GAS.x - 1.4, 4.3, GAS.z - 2.4, 2.3, COLD, 0, [0, .4, 0]], [GAS.x + 1.4, 4.3, GAS.z + 2.4, 2.3, COLD, 2, [0, .4, 0]], [GAS.shop.x0 - .35, 2.95, Z(46.85), 1.1, WARM, 0, [.36, .18, 0]], [X(5.6), 6.6, Z(38.4), 1.5, RED, 0],
  [RANGER.x + 1.7, 2.35, RANGER.z + RANGER.d + .7, 1.3, WARM, 0, [0, .46, 0]], [RANGER.x - .6, 2.4, RANGER.z - .3, 1.9, WARM, 0, [0, .41, 0]], [CAMP.x, .75, CAMP.z, 2.7, [1, .50, .16], 1], [CAMP.x - 4.6, 2.2, CAMP.z + 3.32, .8, WARM, 0, [0, .3, .28]], [CAMP.x + 4.6, 2.2, CAMP.z + 3.32, .8, WARM, 0, [0, .3, .28]],
  [TOWER.x, TOWER.y + 2.0, TOWER.z, 1.1, WARM, 0, [0, 1.1, 0]], [CAMPER.x + aside(-1.34, 1.0)[0], 1.95, CAMPER.z + aside(-1.34, 1.0)[1], 1, AMBER, 3, [aside(.2, 0)[0], .16, aside(.2, 0)[1]]], [YARD.x + 2.4, 2.35, YARD.z - .34, 1.1, WARM, 2, [0, .25, -.26]], [MAST.x, 3.2, MAST.z + .72, 1.4, RED, 3, [0, .22, -.26]], [WRECK.x, 1.22, WRECK.z + 2.3, 1, AMBER, 3],
  [STOP.x - 6.4, 3.75, STOP.z - 1.2, 1.9, WARM, 0, [-.6, .28, 0]], [STOP.x + 1.4, 2.2, STOP.z + 8.32, 1, WARM, 0, [0, .24, .28]], [X(-14.6), 4.6, Z(12.4), 1.7, WARM, 2, [-.45, .32, -.6]],
];
export const POLES = []; for (let i = 14; i < ROAD.length - 20; i += 27) { const p = ROAD[i], y = p.yaw; POLES.push({ x: p.x + Math.cos(y) * 4.7, z: p.z - Math.sin(y) * 4.7, yaw: y, h: 7.4 }); } // power poles beside the road. In the dark he looks just like one of them
// Doors between here and the rest of the game, like those of Level 2. to: where you come out
export const DOORS = {
  short: { x: -11.4, z: 27.68, dx: 0, dz: 1, half: .7, to: 'stop' }, home: { x: STOP.x, z: STOP.z + 9.4, dx: 0, dz: -1, half: .75, to: 'lobby', inside: true }, back: { x: GAS.shop.x0 - .02, z: Z(43.2), dx: -1, dz: 0, half: .7, to: 'stop', inside: true },
  stop: { x: STOP.x + .4, z: STOP.z + 6.2, dx: 0, dz: -1, half: 0 }, lobby: { x: -4.9, z: 29.5, dx: 1, dz: 0, half: 0 },
};
export const LAND = { x: PARK.x + 2.2, z: PARK.z + 1.2 }; // where you stand after the ride, and when he has eaten you

export const PATHS = [[[4, 44], [8, 30], [6, 12], [1, 0], [-2, -16]], [[1, 0], [-14, -8], [-26, -13], [-36, -14]], [[6, 12], [20, 4], [31, -4]], [[-36, -14], [-29, -30], [-26, -44], [-26, -52]], [[41, -12], [46, -24], [44, -36]], [[-13, 17], [-30, 20], [-44, 26]], [[-2, -16], [0, -34], [4, -52]], [[-26, -44], [-10, -40], [0, -34], [18, -38], [40, -38]], [[-44, 26], [-50, 8], [-44, -10], [-39.4, -14.4]], [[20, 4], [34, 22], [30, 40], [21, 54], [8, 54]]].map(p => p.map(([u, w]) => ({ x: X(u), z: Z(w) })));
export const offPath = (x, z) => { let m = 1e9; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const a = p[i - 1], dx = p[i].x - a.x, dz = p[i].z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)); } return m; };

// ---- the ground: low hills, level where something is built, and a rim of steep hills all round
const ramp = { x: (TOWER.x + TOWER.foot) / 2, z: TOWER.z }, FLAT = [[X(12), Z(46), 12], [RANGER.x, RANGER.z + .8, 5.4], [CAMP.x, CAMP.z, 7.6], [TOWER.x, TOWER.z, 3], [ramp.x, ramp.z, 3], [ramp.x - 3.4, ramp.z, 3], [TOWER.foot, TOWER.z, 2.4], [CAMPER.x, CAMPER.z, 4], [YARD.x, YARD.z, 8], [MAST.x, MAST.z, 3], [STOP.x, STOP.z, 13]];
// The road is asked for very often, so how far away it is gets worked out once, on a grid
const CELL = 1, GX = X(-100), GZ = Z(-100), GW = 201, GH = 346, toRoad = new Float32Array(GW * GH).fill(99); for (const p of ROAD) for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const a = Math.round(p.x - GX) + i, b = Math.round(p.z - GZ) + j; if (a < 0 || b < 0 || a >= GW || b >= GH) continue; const d = Math.hypot(GX + a - p.x, GZ + b - p.z), k = b * GW + a; if (d < toRoad[k]) toRoad[k] = d; }
const roadNear = (x, z) => { const a = clamp((x - GX) / CELL, 0, GW - 1.01), b = clamp((z - GZ) / CELL, 0, GH - 1.01), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * GW + i; return lerp(lerp(toRoad[k], toRoad[k + 1], u), lerp(toRoad[k + GW], toRoad[k + GW + 1], u), v); };
export function height(x, z) {
  let k = smooth(roadNear(x, z), 3.4, 8.5); for (const [a, b, r] of FLAT) { if (!k) return 0; const d = Math.hypot(x - a, z - b) - r; if (d < 5) k *= smooth(d, 0, 5); } if (!k) return 0;
  const u = x - O.x, w = z - O.z, r = Math.hypot(u, w), out = w > 60 ? smooth(roadNear(x, z), 7, 9) : 1;
  return k * (.62 * Math.sin(u * .105 + 1) * Math.cos(w * .092) + .30 * Math.sin(u * .23 + w * .17) + .09 * Math.sin(u * .61 - w * .47) + out * (w > 86 ? 2.2 : 6.5 * smooth(r, 72, 92)));
}

// ---- where he cannot get you
export const inRanger = (x, z, m = 0) => Math.abs(x - RANGER.x) < RANGER.w + m && z > RANGER.z - RANGER.d - m && z < RANGER.z + RANGER.d + RANGER.porch + m;
export const inCamp = (x, z, m = 0) => Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + m;
export const safe = (x, z) => inRanger(x, z, .15) || inCamp(x, z, .1) || !inForest(x, z);
export const beyond = (x, z) => Math.hypot(x - O.x, z - O.z) > O.r - 1.5;
export const underRoof = (x, z) => Math.abs(x - GAS.x) < GAS.half + 1.6 && Math.abs(z - GAS.z) < GAS.long + 1.6; // he has to crawl here

// ---- trees and rocks. The same for everyone, so they come from a fixed row of numbers
let seed = 9157; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const rect = (x, z, c, a, b, m) => Math.abs(x - c.x) < a + m && Math.abs(z - c.z) < b + m;
const built = (x, z, m) => rect(x, z, { x: X(11), z: Z(46) }, 13, 9, m) || inRanger(x, z, m + 1.2) || inCamp(x, z, m + 1) || Math.hypot(x - TOWER.x, z - TOWER.z) < 3.2 + m || rect(x, z, ramp, 7.4, 1.2, m) || Math.hypot(x - CAMPER.x, z - CAMPER.z) < 4.6 + m || Math.hypot(x - YARD.x, z - YARD.z) < 8 + m || Math.hypot(x - MAST.x, z - MAST.z) < 4.5 + m || Math.hypot(x - LAIR.x, z - LAIR.z) < 3 + m || atStop(x, z, m - 3.5);
export const TREES = [], ROCKS = [], FALLEN = [], hash = new Map(), slot = (x, z) => Math.floor(x / 4) * 4096 + Math.floor(z / 4);
const put = o => { const k = slot(o.x, o.z); (hash.get(k) ?? hash.set(k, []).get(k)).push(o); }, close = (x, z, m) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of hash.get(slot(x + i * 4, z + j * 4)) ?? []) if (Math.hypot(o.x - x, o.z - z) < m + (o.gap ?? 0)) return true; return false; };
for (let i = 0; i < 4000 && FALLEN.length < 16; i++) { const a = R(0, 6.283), d = Math.sqrt(R()) * 70, x = X(Math.cos(a) * d), z = Z(Math.sin(a) * d), way = R(0, 3.14), l = R(2.6, 4.6), r = R(.26, .40), ends = [-1, -.6, -.2, .2, .6, 1].map(k => [x + Math.cos(way) * l * k, z + Math.sin(way) * l * k]); if (ends.some(([p, q]) => built(p, q, .6) || offPath(p, q) < 1.4 || roadNear(p, q) < 5 || close(p, q, 3))) continue; const o = { x, z, way, l, r, ends }; FALLEN.push(o); for (const [p, q] of ends) put({ x: p, z: q, gap: .3 }); }
for (let i = 0; i < 6000 && ROCKS.length < 46; i++) { const a = R(0, 6.283), d = Math.sqrt(R()) * 73, x = X(Math.cos(a) * d), z = Z(Math.sin(a) * d), r = R(.6, 1.7); if (built(x, z, r) || offPath(x, z) < r + 1 || roadNear(x, z) < r + 4.2 || close(x, z, r + 2.2)) continue; const o = { x, z, r, h: r * R(.8, 1.5), spin: R(0, 6), gap: r }; ROCKS.push(o); put(o); }
for (let i = 0; i < 26000 && TREES.length < 1350; i++) { const a = R(0, 6.283), d = Math.sqrt(R()) * 90, x = X(Math.cos(a) * d), z = Z(Math.sin(a) * d), r = R(.24, .56), rim = d > O.r + 1; if (built(x, z, .8) || offPath(x, z) < 1.7 + r || roadNear(x, z) < 5 + r || close(x, z, rim ? 2.6 : 3.7)) continue; const o = { x, z, r, h: R(16, 21) + r * 10, spin: R(0, 6.283), lean: [R(-.03, .03), R(-.03, .03)], seed: Math.floor(R(1, 1e6)), rim }; TREES.push(o); put(o); }
for (let i = 0; i < 9000 && TREES.length < 1660; i++) { const p = ROAD[Math.floor(R(0, 150))], side = R() < .5 ? -1 : 1, d = 5.2 + 17 * R() ** 1.5, x = p.x + Math.cos(p.yaw) * d * side, z = p.z - Math.sin(p.yaw) * d * side, r = R(.24, .5); if (z < Z(74) || roadNear(x, z) < 5 + r || atStop(x, z, -4) || close(x, z, 2.7)) continue; const o = { x, z, r, h: R(15, 20) + r * 9, spin: R(0, 6.283), lean: [R(-.03, .03), R(-.03, .03)], seed: Math.floor(R(1, 1e6)), rim: true }; TREES.push(o); put(o); } // beside the road on the way in
for (let i = 0; i < 900 && TREES.length < 1725; i++) { const a = R(0, 6.283), d = 12.2 + 15 * R() ** 1.4, x = STOP.x + Math.cos(a) * d, z = STOP.z + Math.sin(a) * d, r = R(.26, .5); if (z < STOP.z - 3 || roadNear(x, z) < 4.6 + r || close(x, z, 2.7)) continue; const o = { x, z, r, h: R(15, 20) + r * 9, spin: R(0, 6.283), lean: [R(-.03, .03), R(-.03, .03)], seed: Math.floor(R(1, 1e6)), rim: true }; TREES.push(o); put(o); } // and around the truck stop
// Nothing grows through the power lines, the log across the road, the lookout's roof or the parking lot
export const lane = (x, z) => { let m = 1e9; for (let i = 1; i < POLES.length; i++) { const a = POLES[i - 1], dx = POLES[i].x - a.x, dz = POLES[i].z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)); } return m; };
for (let i = TREES.length - 1; i >= 0; i--) { const t = TREES[i]; if (lane(t.x, t.z) > 1.9 + t.r && !rect(t.x, t.z, { x: WRECK.x - 4, z: WRECK.z }, .8, 8.4, t.r * 2) && Math.hypot(t.x - TOWER.x, t.z - TOWER.z) > 5.6 && !rect(t.x, t.z, { x: STOP.x - 5.5, z: STOP.z - 2 }, 3.9, 7, t.r * 3.4)) continue; TREES.splice(i, 1); const k = hash.get(slot(t.x, t.z)); k.splice(k.indexOf(t), 1); }
export const near = (x, z, r, fn) => { for (let i = Math.floor((x - r) / 4); i <= Math.floor((x + r) / 4); i++) for (let j = Math.floor((z - r) / 4); j <= Math.floor((z + r) / 4); j++) for (const o of hash.get(i * 4096 + j) ?? []) fn(o); };

export const EYES = [[-24, 1.4, 34], [22, 1.5, 24], [30, 1.3, -26], [-16, 1.5, -26], [-52, 1.3, -12], [16, 1.6, -20], [-8, 1.4, 8], [52, 1.5, 12], [-30, 1.5, -44], [24, 1.4, -50], [-20, 1.5, 50], [40, 1.4, 34], [-44, 1.4, 44], [12, 1.5, -8]].map(([u, y, w]) => [X(u), y, Z(w)]);
export const ROUNDS = [[-4, -62], [4, -50], [0, -34], [18, -38], [38, -36], [52, -36], [46, -22], [26, -20], [14, -6], [2, 0], [-14, -8], [-28, -10], [-46, -8], [-50, 8], [-44, 22], [-30, 20], [-14, 18], [6, 14], [20, 6], [34, 20], [32, 38], [22, 56], [3, 56], [2, 34], [-20, 40], [-34, 44], [-26, -46], [-44, -44], [-56, -30], [24, -58], [58, 4], [48, 28], [10, 68]].map(([u, w]) => ({ x: X(u), z: Z(w), y: 0 }));

// ---- everything solid, in the shapes world.js uses. The trees are kept apart: only those around you are ever checked
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'wood', more) => boxes.push({ x0, x1, y0, y1, z0, z1, sound, ...more });
  { const { x, z, half, long, h, shop: s } = GAS; box(x - half, h, z - long, x + half, h + .5, z + long, 'metal'); for (const p of PUMPS) { box(p.x - .3, 0, p.z - .4, p.x + .3, 1.55, p.z + .4, 'metal'); for (const e of [-1, 1]) posts.push({ x: p.x, z: p.z + e * .75, r: .1, top: h, climbTo: h - 1.2 }); } box(s.x0, 0, s.z0, s.x1, s.h + .4, s.z1, 'wall'); }
  { const { x, z, w, d, h, door, porch } = RANGER, t = .18; box(x - w - t, 0, z - d - t, x - w, h, z + d + t); box(x + w, 0, z - d - t, x + w + t, h, z + d + t); box(x - w, 0, z - d - t, x + w, h, z - d); box(x - w, 0, z + d, x - door, h, z + d + t); box(x + door, 0, z + d, x + w, h, z + d + t); box(x - door, 2.15, z + d, x + door, h, z + d + t); const { mid, reach, rise, out } = roof(); box(x - w - t, h, mid - reach + .3, x + w + t, h + .1, mid + reach - .3);
    for (const s of [-1, 1]) { planks.push([[x, h + rise + .1, mid], [x, h + .1, mid + s * reach], out * 2, { t: .1 }]); for (const k of [0, 1, 2]) box(x + s * (w + t / 2) - t / 2, h + k * rise * .27, mid - reach * (.72 - k * .27), x + s * (w + t / 2) + t / 2, h + (k + 1) * rise * .27, mid + reach * (.72 - k * .27)); }
    for (const s of [-1, 1]) box(x + s * (w - .1) - .09, 0, z + d + porch - .1, x + s * (w - .1) + .09, h, z + d + porch + .08); box(x - w, 0, z - d, x - w + .8, .78, z + .4); box(x + w - 1, 0, z - d, x + w, .5, z - .4); box(x - .9, 0, z - d, x + .7, .8, z - d + .6); }
  for (const t of TENTS) { const c = Math.cos(t.turn), s = Math.sin(t.turn); for (const e of [-1, 1]) planks.push([[t.x + c * e * 1.0 - s * 1.2, .02, t.z - s * e * 1.0 - c * 1.2], [t.x + c * e * .04 - s * 1.2, 1.35, t.z - s * e * .04 - c * 1.2], .06]); }
  for (const a of [.5, 2.1, 3.7, 5.3]) { const x = CAMP.x + Math.cos(a) * 2.5, z = CAMP.z + Math.sin(a) * 2.5, p = -Math.sin(a), q = Math.cos(a); rods.push([[x - p * .8, .24, z - q * .8], [x + p * .8, .24, z + q * .8], .22]); } posts.push({ x: CAMP.x, z: CAMP.z, r: .55, top: .25, climbTo: 0 });
  { const { x, z, half, y, foot } = TOWER; for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * (half - .1) - .11, 0, z + b * (half - .1) - .11, x + a * (half - .1) + .11, y + 2.3, z + b * (half - .1) + .11); box(x - half, y - .12, z - half, x + half, y, z + half); box(x - half - .3, y + 2.3, z - half - .3, x + half + .3, y + 2.44, z + half + .3);
    for (const b of [-1, 1]) box(x - half, y, z + b * (half - .05) - .05, x + half, y + .55, z + b * (half - .05) + .05); box(x - half, y, z - half, x - half + .1, y + .55, z + half); planks.push([[foot, .02, z], [x + half - .02, y, z], 1.3]); }
  { const { x, z, turn, w, l, h } = CAMPER, c = Math.cos(turn), s = Math.sin(turn); planks.push([[x - s * l, h, z - c * l], [x + s * l, h, z + c * l], w * 2, { t: h - .15 }]); }
  for (const p of LOGS) { const c = Math.cos(p.turn), s = Math.sin(p.turn); for (const [a, y] of [[-.74, .36], [0, .36], [.74, .36], [-.37, 1.0], [.37, 1.0], [0, 1.64]]) rods.push([[p.x + c * a - s * p.l, y, p.z - s * a - c * p.l], [p.x + c * a + s * p.l, y, p.z - s * a + c * p.l], p.r]); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) posts.push({ x: MAST.x + a * .55, z: MAST.z + b * .55, r: .1, top: MAST.h, climbTo: 5 });
  box(WRECK.x - .3, 0, WRECK.z - 3.4, WRECK.x + .3, 1.1, WRECK.z + 3.4, 'metal');
  for (const T of [START, PARK]) { const c = Math.cos(T.yaw), s = Math.sin(T.yaw); planks.push([[T.x - s * 2.4, .98, T.z - c * 2.4], [T.x + s * 2.35, .98, T.z + c * 2.35], 1.8, { t: .72, sound: 'metal' }]); }
  { const { x, z } = DOORS.home; for (const s of [-1, 1]) box(x + s * .93 - .1, 0, z - .1, x + s * .93 + .1, 2.3, z + .2); }
  posts.push({ x: X(-15.05), z: Z(11.8), r: .1, top: 5.2, climbTo: 0 }); // the street lamp
  for (const p of POLES) if (inPines(p.x, p.z)) posts.push({ x: p.x, z: p.z, r: .17, top: p.h, climbTo: 4.6, wood: true });
  for (const o of FALLEN) { const a = o.ends[0], b = o.ends[5]; rods.push([[a[0], height(a[0], a[1]) + o.r * .75, a[1]], [b[0], height(b[0], b[1]) + o.r * .75, b[1]], o.r]); }
  const trees = [...TREES.filter(t => !t.rim || atStop(t.x, t.z, 3)).map(t => ({ x: t.x, z: t.z, r: t.r, top: 1e3, climbTo: height(t.x, t.z) + 5 })), ...ROCKS.map(q => ({ x: q.x, z: q.z, r: q.r * .92, top: height(q.x, q.z) + q.h, climbTo: 0 }))];
  return { boxes, posts, planks, rods, trees };
}
// For his own map (hunter.js): what else he has to walk around, as round spots
export const BLOCKS = [...LOGS.flatMap(p => [-2.4, -1.2, 0, 1.2, 2.4].map(k => ({ x: p.x + Math.sin(p.turn) * k, z: p.z + Math.cos(p.turn) * k, r: 1.1 }))), ...[-1.8, -.6, .6, 1.8].map(k => ({ x: CAMPER.x + Math.sin(CAMPER.turn) * k, z: CAMPER.z + Math.cos(CAMPER.turn) * k, r: 1.1 })), ...Array.from({ length: 13 }, (_, i) => ({ x: TOWER.foot - i, z: TOWER.z, r: .7 })), ...[-1.6, 0, 1.6].map(k => ({ x: PARK.x + Math.sin(PARK.yaw) * k, z: PARK.z + Math.cos(PARK.yaw) * k, r: .9 })), { x: MAST.x, z: MAST.z, r: .8 }];
