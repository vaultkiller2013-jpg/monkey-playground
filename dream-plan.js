// Dreamcore, as plain data: its three places, the doors between them, the shape of the ground, and everything solid.
// It is hidden east of the jungle, out of reach on foot. The white portal leads there, which is hidden in the dark forest of Level 2 (dream.js).
// The places lie on top of each other, far enough apart never to meet: the hill, a hallway above it, and a street above that.
import * as T from 'three';
import { CORNERS } from './hollow-plan.js';
import { inTown, height as townHeight, keepIn as inValley, surface as townSurface, solids as townSolids, HOME, DEEP, LANDING } from './town-plan.js';
import { inPool, height as poolHeight, keepIn as inPoolKeep, solids as poolSolids, START as POOL_START, DOOR as POOL_DOOR, FULL as POOL_FULL } from './pool-plan.js';
export const D = { x: 62, z: 14, r: 23, edge: 26 };              // their middle, how far you can walk, and how far they reach
export const inDream = (x, z, m = 0) => Math.hypot(x - D.x, z - D.z) < D.edge + m || inTown(x, z, m) || inPool(x, z, m); // town and the pool are so big they lie far away from the others
export const FLOOR = { hill: 0, hall: 20, street: 40 }, LID = { hill: 12, hall: 22.9, street: 52 }; // LID: nobody flies higher than this
export const placeAt = (y, x = 0, z = 0) => x > 200 ? (z > 200 ? 'pool' : 'town') : y > 32 ? 'street' : y > 16 ? 'hall' : 'hill';
export const HERE = { place: 'hall' };                            // where this player is. The ground follows it

const ease = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const PLAY = { x: 60, z: 0 }, PEAK = { x: 98, z: 74 };      // the playground, and the pointed hill far away
const wild = (x, z) => { // one big lawn: the door stands on a small rise and the playground on a wide, flat one
  const r = Math.hypot(x - D.x, z - D.z), play = ease(Math.hypot(x - PLAY.x, z - PLAY.z), 19, 8.5), door = ease(Math.hypot(x - 62, z - 30), 10, 1.7), wave = Math.sin(x * .13 + 1) * Math.sin(z * .12 + Math.sin(x * .07));
  const calm = 1 - Math.max(play, door), far = ease(r, 26, 80), p = Math.hypot((x - PEAK.x) / 1.15, z - PEAK.z);
  return play * 1.7 + door * 1.25 + wave * .35 * calm + far * (wave * 3.4 - 2.4) + 21 / (1 + (p / 13) ** 2.4) * ease(r, 26, 50) + ease(z, 52, 95) * 4;
};
// Small level spots, so that nothing stands with a foot in the air: [x, z, level this far, and sloping up to here]
const LEVEL = [[51.5, 6, 2.4, 6], [56.6, 18.4, 1.7, 4.5], [72, 6.5, 1.9, 5]].map(p => [...p, wild(p[0], p[1])]);
export function hills(x, z) { let h = wild(x, z); for (const [a, b, r0, r1, y] of LEVEL) { const d = Math.hypot(x - a, z - b); if (d < r1) h += (y - h) * ease(d, r1, r0); } return h; }
// ---- the street: part of a big circle. West houses stand inside it and east houses outside, all facing the road
export const ROAD = { x: -6, z: 14, r: 66, half: 4.2, front: 11, west: 13 / 55, east: 13 / 77 };
export const HOUSE = { w: 9, wing: 4.5, h: 2.7, back: -9, main: -2, pitch: .42, door: -3.2 }; // its own coordinates: the garage front is at z 0
export function houses() { // [x, z, way it faces, how many-th from the middle, side]
  const out = []; for (const side of [-1, 1]) { const step = side < 0 ? ROAD.west : ROAD.east, r = ROAD.r + side * ROAD.front, n = side < 0 ? 6 : 8; for (let i = -n; i <= n; i++) { const a = i * step, c = Math.cos(a), s = Math.sin(a); out.push({ x: ROAD.x + c * r, z: ROAD.z + s * r, dx: -side * c, dz: -side * s, i, side }); } } return out;
}
export const fromHouse = (h, x, z) => [h.x + h.dz * x + h.dx * z, h.z - h.dx * x + h.dz * z]; // a spot at the house, in the world

// ---- the doors: where each stands, the way out of it (dx, dz) and where it leads
export const HALL = { x0: 54.6, x1: 71.4, z0: 30.2, z1: 33.8, h: 3, door: 62 };
const home = { x: 49, z: 14, dx: 1, dz: 0 }, [hx, hz] = fromHouse(home, HOUSE.door, HOUSE.main + .1);
export const PORTAL = { half: .85, h: 2.2, side: 1.35 }, DOOR = { half: .55, h: 2.1 };
export const GATES = {
  forest: { ...CORNERS[0], place: '', to: 'sky', out: 1.7, half: .75 }, // it moves: see moveDoor
  sky: { ...LANDING, dx: 0, dz: -1, place: 'town', to: '', out: 0, half: 0, sky: true }, // nothing to walk into: you fall out of the sky here
  home: { ...HOME, place: 'town', to: 'forest', out: 2.4, half: .75 }, deep: { ...DEEP, place: 'town', to: 'white', out: 2.2, half: .5 },
  white: { x: HALL.x0 + .32, z: 32, dx: 1, dz: 0, place: 'hall', to: 'deep', out: 2.4, half: .75 },
  exit: { x: HALL.door, z: 30, dx: 0, dz: 1, place: 'hall', to: 'mystery', out: 1.7, half: .5 },
  mystery: { x: HALL.door, z: 30, dx: 0, dz: -1, place: 'hill', to: 'exit', out: 2, half: .5 },
  lawn: { x: 72, z: 6.5, dx: 0, dz: 1, place: 'hill', to: 'house', out: 2, half: .5 },
  house: { x: hx, z: hz, dx: 1, dz: 0, place: 'street', to: 'lawn', out: 2.2, half: .5 },
  dive: { x: HALL.x1 - .32, z: 32, dx: -1, dz: 0, place: 'hall', to: 'wet', out: 2.4, half: .9 }, // the two blue doors at the end of the hallway
  wet: { x: POOL_DOOR.x, z: POOL_DOOR.z, dx: POOL_DOOR.dx, dz: POOL_DOOR.dz, place: 'pool', to: 'dive', out: 2, half: .9 }, // the way back, at the south wall of the entry room
};
// The portal in the forest and what is solid about it, in whichever corner it is now. The ground is level there
export const ARCH = Array.from({ length: 5 }, () => ({ x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0, sound: 'wall', loose: true }));
export function moveDoor(i) {
  const q = Object.assign(GATES.forest, CORNERS[i]), put = (b, s, y0, y1, r) => { const x = q.x + q.dz * s, z = q.z - q.dx * s; Object.assign(b, { x0: x - r, x1: x + r, y0, y1, z0: z - r, z1: z + r }); };
  [-1, 1].forEach((s, k) => put(ARCH[k], s * PORTAL.half, -.1, PORTAL.side, .12)); [-.34, 0, .34].forEach((s, k) => put(ARCH[k + 2], s, PORTAL.h - .12, PORTAL.h + .1, .17));
}
moveDoor(0);
export const floorOf = (place, x, z) => place === 'town' ? townHeight(x, z) : place === 'pool' ? poolHeight(x, z) : place === 'hill' ? hills(x, z) : FLOOR[place] ?? 0;
export const dreamGround = (x, z) => inTown(x, z) ? townHeight(x, z) : inPool(x, z) ? poolHeight(x, z) : floorOf(HERE.place, x, z);
export function keepIn(p) {
  if (inTown(p.x, p.z)) { inValley(p); return; }
  if (inPool(p.x, p.z)) { inPoolKeep(p); return; }
  const k = HERE.place; p.y = Math.min(p.y, k === 'hall' ? LID.hall : LID[k]); if (k === 'hall') { p.x = Math.min(HALL.x1 - .2, Math.max(HALL.x0 + .2, p.x)); p.z = Math.min(HALL.z1 - .2, Math.max(29.4, p.z)); return; }
  const x = p.x - D.x, z = p.z - D.z, r = Math.hypot(x, z); if (r > D.r) { p.x = D.x + x * D.r / r; p.z = D.z + z * D.r / r; }
}
export function dreamSurface(p) { // what the floor sounds like
  if (inTown(p.x, p.z)) return townSurface(p);
  if (inPool(p.x, p.z)) return 'tile';
  if (p.y - dreamGround(p.x, p.z) > .1) return ''; if (HERE.place !== 'street') return HERE.place === 'hall' ? 'tile' : 'grass';
  return Math.abs(Math.hypot(p.x - ROAD.x, p.z - ROAD.z) - ROAD.r) < 6.1 ? 'rock' : 'grass';
}

// ---- things on the hill, measured from the playground's middle: decks [x, z, width, depth, height, top of the posts], slides and rails
export const DECKS = [[0, 0, 1.7, 1.7, 1.9, 4], [2.75, 0, 1.6, 1.7, 1.3, 3.4], [-1.65, 0, 1.6, 1.5, 1.9, 3.75]], STEPS = { x: 2.75, z: .85, n: 8, run: .21, top: 1.3, w: 1.15 };
export const TUBE = { r: .72, at: [[-2.3, 1.93, 0], [-3.4, 1.86, .02], [-4.6, 1.55, .55], [-4.95, 1.18, 1.65], [-4.3, .82, 2.7], [-4.45, .48, 3.75], [-5.4, .24, 4.35]] }; // the middle of its floor
export const tubePath = () => new T.CatmullRomCurve3(TUBE.at.map(p => new T.Vector3(...p)));
export const WAVE = [[3.5, 1.3, 0], [4.3, .82, 0], [5, .7, 0], [5.8, .28, 0], [6.4, .2, 0]], SWINGS = { x: 51.5, z: 6, h: 2.5, w: 3.4 };
export const POSTS = [[6.7, -1.9, 2.1], [8, -1.9, 2.1]], PROPS = [[-3.35, .02, 1.84], [-4.93, 1.75, 1.13], [-4.42, 3.3, .6], [-5.2, 4.24, .25], [4.3, 0, .78], [5.8, 0, .24]]; // lone posts, and what holds the slides up: [x, z, how high]
export const BAR = [[6.7, 2.05, -1.9], [8, 2.05, -1.9]]; // a bar to swing from, between the two lone posts
export const SEATS = [-1, 1].map(() => ({ x0: 0, x1: 0, y0: -9, y1: -9, z0: 0, z1: 0, sound: 'wood', loose: true })); // the swings move, and dream.js moves these with them
export const TV = { x: 56.4, z: 17.4, turn: .25, s: .95 }, CHAIR = { x: 56.9, z: 19.6, turn: .25 };
export const BARS = [{ x: 56.7, z: 34.2, turn: Math.PI }, { x: 57.4, z: -5.2, turn: 0 }]; // road closed, at both ends of the street
export const ARMCHAIR = { x: 65.6, z: 30.85 };

// Boxes, sloped planks and round rods that players can touch
export function dreamSolids() {
  const boxes = [], planks = [], rods = [], box = (x, y0, z, w, y1, d, sound = 'wood') => boxes.push({ x0: x - w / 2, x1: x + w / 2, y0, y1, z0: z - d / 2, z1: z + d / 2, sound });
  const arch = (q, y) => { for (const s of [-1, 1]) box(q.x + q.dz * s * PORTAL.half, y - .1, q.z + q.dx * s * PORTAL.half, .24, y + PORTAL.side, .24, 'wall'); box(q.x, y + PORTAL.h - .12, q.z, q.dz ? 1 : .22, y + PORTAL.h + .1, q.dz ? .22 : 1, 'wall'); }; arch(GATES.white, FLOOR.hall); boxes.push(...ARCH);
  { // the hallway: walls with one doorway in them, and a shut door at the end
    const { x0, x1, z0, z1, h, door } = HALL, y = FLOOR.hall, m = (x0 + x1) / 2, w = x1 - x0; box(m, y - .4, 31, w + 1, y, 7, 'tile'); box(m, y + h, 32, w + 1, y + h + .3, 5, 'wall'); box(m, y, z1 + .15, w + 1, y + h, .3, 'wall'); for (const [x, s] of [[x0, -1], [x1, 1]]) box(x + s * .15, y, 32, .3, y + h, 4.4, 'wall');
    for (const [a, b] of [[x0, door - DOOR.half], [door + DOOR.half, x1]]) box((a + b) / 2, y, z0 - .1, b - a, y + h, .2, 'wall'); box(door, y + DOOR.h, z0 - .1, 1.2, y + h, .2, 'wall'); const { x, z } = ARMCHAIR; box(x, y, z + .05, .95, y + .44, .8, 'rug'); box(x, y, z - .32, 1, y + .84, .2, 'rug'); for (const s of [-1, 1]) box(x + s * .46, y, z + .02, .16, y + .64, .8, 'rug');
  }
  for (const k of ['mystery', 'lawn']) { const q = GATES[k], y = hills(q.x, q.z); for (const s of [-1, 1]) box(q.x + s * (DOOR.half + .08), y - .3, q.z, .15, y + DOOR.h + .1, .16); box(q.x, y + DOOR.h, q.z, 1.4, y + DOOR.h + .15, .18); }
  { // the playground
    const { x: X, z: Z } = PLAY, y = hills(X, Z), p = ([a, b, c]) => [X + a, y + b, Z + c], rail = (a, b, r = .035) => rods.push([p(a), p(b), r]);
    for (const [x, z, w, d, h, top] of DECKS) { box(X + x, y + h - .12, Z + z, w, y + h, d); for (const a of [-1, 1]) for (const b of [-1, 1]) box(X + x + a * w / 2, y - .3, Z + z + b * d / 2, .11, y + top, .11, 'metal'); box(X + x, y + top, Z + z, w + .2, y + top + .12, d + .2); if (h !== 1.9 || x === 0) for (const [k, u] of [[1.05, .36], [.6, .56]]) box(X + x, y + top, Z + z, w * k, y + top + u, d * k); }
    planks.push([p([.8, 1.9, 0]), p([1.14, 1.9, 0]), 1.4], [p([1.14, 1.9, 0]), p([1.95, 1.3, 0]), 1.4]); for (const s of [-1, 1]) { rail([.85, 2.55, s * .72], [1.95, 1.95, s * .72]); rail([-2.4, 2.5, s * .75], [-.85, 2.5, s * .75]); } for (const [x0, x1, z, h] of [[-.85, .85, -.85, 1.9], [1.95, 3.55, -.85, 1.3]]) { rail([x0, h + .32, z], [x1, h + .32, z]); rail([x0, h + .64, z], [x1, h + .64, z]); } box(X, y + 1.9, Z + .85, 1.6, y + 2.75, .08);
    { const q = (h, z) => p([STEPS.x, h, z]), end = STEPS.z + STEPS.n * STEPS.run; planks.push([q(STEPS.top, .8), q(STEPS.top, 1.1), STEPS.w], [q(STEPS.top, 1.1), q(0, end + .12), STEPS.w]); } for (const s of [-1, 1]) rail([STEPS.x + s * .62, 2, .9], [STEPS.x + s * .62, .85, 2.5]);
    for (let i = 1; i < WAVE.length; i++) planks.push([p(WAVE[i - 1]), p(WAVE[i]), .75]);
    const path = tubePath(), N = 16; for (let i = 0; i < N; i++) { // the tube: a floor, a ceiling and a wall on each side, in short pieces that overlap, so that nobody slips out at a bend
      const a = path.getPointAt(i / N), b = path.getPointAt((i + 1) / N), l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, more = .12 / a.distanceTo(b), q = (o, h, u) => p([a.x + (b.x - a.x) * u + nx * o, a.y + (b.y - a.y) * u + h, a.z + (b.z - a.z) * u + nz * o]);
      planks.push([q(0, 0, 0), q(0, 0, 1), 1], [q(0, 1.44, 0), q(0, 1.44, 1), .9, { t: .06 }]); for (const s of [-1, 1]) planks.push([q(.7 * s, 1.2, -more * (i > 0)), q(.7 * s, 1.2, 1 + more * (i < N - 1)), .12, { t: 1.1 }]); }
  }
  for (const [a, b, h] of POSTS) box(PLAY.x + a, hills(PLAY.x + a, PLAY.z + b) - .3, PLAY.z + b, .1, hills(PLAY.x, PLAY.z) + h, .1, 'metal'); for (const [a, b, h] of PROPS) box(PLAY.x + a, hills(PLAY.x + a, PLAY.z + b) - .3, PLAY.z + b, .1, hills(PLAY.x, PLAY.z) + h - .06, .1, 'metal'); boxes.push(...SEATS); { const y = hills(PLAY.x, PLAY.z); rods.push([...BAR.map(([a, b, c]) => [PLAY.x + a, y + b, PLAY.z + c]), .04]); }
  { const { x, z, h, w } = SWINGS, y = hills(x, z); rods.push([[x, y + h, z - w / 2], [x, y + h, z + w / 2], .06]); for (const s of [-1, 1]) for (const e of [-1, 1]) rods.push([[x, y + h, z + s * w / 2], [x + e * .8, y - .3, z + s * (w / 2 + .25)], .05]); }
  { const y = hills(TV.x, TV.z); box(TV.x, y - .1, TV.z, .9, y + .78, .75, 'metal'); const c = hills(CHAIR.x, CHAIR.z); box(CHAIR.x, c - .1, CHAIR.z, .46, c + .44, .46); box(CHAIR.x + Math.sin(CHAIR.turn) * .2, c + .4, CHAIR.z + .21, .44, c + .92, .08); }
  { // the street: houses you can climb on, mailboxes, lamps and the barriers
    const y = FLOOR.street, H = HOUSE, up = H.h + (H.main - H.back) / 2 * H.pitch, wing = H.h + H.wing / 2 * H.pitch, mid = (H.main + H.back) / 2;
    for (const h of houses()) { if (Math.hypot(h.x - D.x, h.z - D.z) > D.r + 11) continue; const p = (x, k, z) => { const [a, b] = fromHouse(h, x, z); return [a, y + k, b]; }, wall = { t: H.h, sound: 'wall' }, roof = { t: .16 };
      planks.push([p(-H.w / 2, H.h, mid), p(H.w / 2, H.h, mid), H.main - H.back, wall], [p(0, H.h, -1), p(H.w / 2, H.h, -1), 2, wall]); for (const [z, e] of [[H.main, .35], [H.back, -.35]]) planks.push([p(0, H.h - .35 * H.pitch + .1, z + e), p(0, up + .1, mid), H.w + .7, roof]);
      for (const s of [0, 1]) planks.push([p(s ? H.w / 2 + .35 : -.35, H.h - .35 * H.pitch + .1, -1.4), p(H.w / 4, wing + .1, -1.4), 3.5, roof]); { const [a, b] = fromHouse(h, -4.1, 4.4); box(a, y, b, .16, y + 1.15, .16, 'metal'); } }
    for (const { x, z } of BARS) box(x, y, z, 3, y + 1.15, .3); }
  const town = townSolids(); boxes.push(...town.boxes); planks.push(...town.planks); const pool = poolSolids(); boxes.push(...pool.boxes); planks.push(...pool.planks); return { boxes, planks, rods, posts: [...town.posts, ...pool.posts] };
}
