// The map of the desert, "Dusty Flats": a short stop between Level 5 and Level 6. The cable car of Frostfall Pass comes down here, and a rocket flies on to the moon.
// This file only holds where everything is; desert.js draws it and runs the game in it. It lies far to the south-west, where nobody else can walk.
// u and w are metres from the middle: +u is east, +w is south.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;

export const O = { x: -420, z: 420, r: 45, edge: 84, far: 140, lid: 30 }; // its middle, how far you can walk, how far the dunes reach, how far away the cable car sets off, and how high you can get
const X = u => O.x + u, Z = w => O.z + w;
export const inDesert = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.far + m;
export function keepIn(p) { const x = p.x - O.x, z = p.z - O.z, r = Math.hypot(x, z); p.y = Math.min(p.y, O.lid); if (r > O.r) { p.x = O.x + x * O.r / r; p.z = O.z + z * O.r / r; } }

// ---- the places
export const STATION = { x: O.x, z: Z(37.5), w: 3, d: 1.9, y: .5 };                       // the cable car station in the south, where you arrive. Its ramp leads north
export const PAD = { x: O.x, z: Z(-7), r: 5.2, y: .4 };                                   // the launch pad in the middle
export const RAMPS = Array.from({ length: 8 }, (_, i) => [Math.sin(i * Math.PI / 4), Math.cos(i * Math.PI / 4)]); // a ramp on every side of the pad, so that you never bump into it
export const ROCKET = { x: PAD.x, z: PAD.z, r: 1.35, foot: PAD.y + 1.5, deck: PAD.y + 7.9, nose: PAD.y + 9.7 }; // foot: where its body begins, deck: the floor of the glass nose, where you sit
export const PUMP = { x: PAD.x - 1.9, z: PAD.z + 3.5, y: PAD.y };                         // the fuel goes in here
export const BUS = { x: X(-23), z: Z(13), l: 4.1, w: 1.15, h: 2.15 };                     // an old bus, half in the sand. l, w: half its length and width. Its open back looks east
export const BONES = { x: X(20), z: Z(20), l: 5.2, r: 1.9 };                              // what is left of something very big. Its back runs from west to east
export const TOWER = { x: X(-29), z: Z(-10), h: 4.2, d: 2.5, tank: 1.3, run: 9.5 };       // the water tower in the west. d: half its deck, run: how long the ramp up is
export const ARCH = { x: X(24), z: Z(-19), w: 3.7, h: 5.4 };                              // a stone arch in the north-east
export const POND = { x: X(3), z: Z(-34), r: 4.2 };                                       // the water hole in the north
export const SHACK = { x: X(-15), z: Z(-31), w: 1.9, d: 1.7, h: 2.4, door: .7, top: 2.05 }; // a miner's shack in the north-west. Its door looks south
export const ROCK = { x: X(34), z: Z(3), w: 3, d: 2.6, h: 3, run: 6.6 };                  // a flat rock in the east with a ramp of planks

// ---- the ground: soft dunes that flatten out under everything that was built, and a high ring of dunes round it all
const away = (o, x, z, a, b) => smooth(Math.hypot(x - o.x, z - o.z), a, b), offBox = (x, z, u0, w0, u1, w1) => Math.hypot(Math.max(0, X(u0) - x, x - X(u1)), Math.max(0, Z(w0) - z, z - Z(w1)));
export function height(x, z) {
  const u = x - O.x, w = z - O.z, r = Math.hypot(u, w); if (r > O.edge) return 0;
  const dune = .55 * Math.sin(u * .15 + Math.sin(w * .10) * 1.6) * Math.sin(w * .13 + 1.1) + .16 * Math.sin(u * .37 + w * .27) + .35;
  const flat = away(PAD, x, z, 6.6, 11) * away(POND, x, z, 6, 10) * away(SHACK, x, z, 3.4, 6.5) * away(ARCH, x, z, 5.4, 9) * away(BONES, x, z, 6.4, 10) * smooth(offBox(x, z, -4, 32, 9, 41), .5, 5) * smooth(offBox(x, z, -28, 11, -18, 15), .6, 4) * smooth(offBox(x, z, -32, -13, -25, -1), .4, 4) * smooth(offBox(x, z, 23.5, 0, 37.5, 6), .4, 4);
  const ring = 4.6 * smooth(r, 44, 58) * (1 - smooth(r, 62, 82)) * (.8 + .25 * Math.sin(Math.atan2(w, u) * 7) + .12 * Math.sin(Math.atan2(w, u) * 17 + 1)), basin = .42 * (1 - away(POND, x, z, POND.r * .45, POND.r + .7));
  return dune * flat * (1 - smooth(r, 60, 82)) + ring - basin;
}

// ---- the fuel. Three cans are hidden in three of these places, others every time. y: how high above the ground or the floor there
export const HIDES = [
  { x: BUS.x - 2.6, z: BUS.z, y: .12, at: 'in the old bus' },
  { x: BONES.x + .6, z: BONES.z, y: .05, at: 'in the bones' },
  { x: TOWER.x - 1.9, z: TOWER.z - 1.9, y: TOWER.h, at: 'on the water tower' },
  { x: ARCH.x, z: ARCH.z - .3, y: .05, at: 'under the stone arch' },
  { x: POND.x + 5.4, z: POND.z - 1.6, y: .05, at: 'by the water hole' },
  { x: SHACK.x - 1.1, z: SHACK.z - .9, y: .1, at: 'in the shack' },
  { x: ROCK.x + 1.6, z: ROCK.z - 1.3, y: ROCK.h, at: 'on the flat rock' },
].map(h => ({ ...h, y: h.y + (h.y < .2 ? height(h.x, h.z) : 0) }));
export const CANS = 3, ALL = (1 << CANS) - 1, SEEDS = 1e6;
export const PRIZE = 250;                           // coins for flying off, once a day
const dice = n => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
export function hidden(seed) { const left = HIDES.map((_, i) => i), out = []; for (let i = 0; i < CANS; i++) out.push(left.splice(Math.floor(dice(seed * 1.37 + i * 11.3) * left.length), 1)[0]); return out; } // which places this time

// ---- the cable car, and what else you use
export const CABLE = { from: [STATION.x, 5.15, STATION.z + .7], to: [STATION.x, 50, Z(132)], floor: -4.43 }; // it hangs from here to there. floor: how far below the cable you stand
export const CAR_SEATS = [[-.45, -.25], [.45, -.25], [-.45, .38], [.45, .38]];
export const GLIDE = 10;                            // seconds from the first look at the desert to the station
export const LAND = { x: STATION.x, y: height(STATION.x, STATION.z - STATION.d - 3), z: STATION.z - STATION.d - 3, yaw: Math.PI };      // where you stand when you have got out
export const DOCK = { x: PAD.x + 2.9, z: PAD.z + 1.2, r: 1.4 };                           // stand here to get into the rocket
export const SEATS = [0, 1, 2, 3].map(i => { const a = Math.PI + (i - 1.5) * .62; return { x: Math.sin(a) * .72, z: Math.cos(a) * .72 + .34 }; });
export const DOORS = {
  home: { x: X(7), z: Z(39.2), dx: 0, dz: 1, half: .62 },                                 // the way to the lobby, beside the station
  lobby: { x: -4.9, z: 29.5, dx: 1, dz: 0 },                                              // where you come out in the lobby
};
export const BOARD = { x: X(-4.6), z: Z(32.6), turn: Math.PI * .84 };                     // the map and what to do, on your left as you come down the ramp

// ---- cactuses, rocks and dry bushes, sown the same way every time
let seed = 733; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const room = (x, z, m) => Math.hypot(x - PAD.x, z - PAD.z) > 8.5 + m && Math.hypot(x - POND.x, z - POND.z) > 7 + m && Math.hypot(x - SHACK.x, z - SHACK.z) > 4.6 + m && Math.hypot(x - ARCH.x, z - ARCH.z) > 6.4 + m && Math.hypot(x - BONES.x, z - BONES.z) > 7.4 + m && offBox(x, z, -5, 27, 10, 45) > 1 + m && offBox(x, z, -30, 10, -14, 16) > 1 + m && offBox(x, z, -33, -14, -24, 1) > 1 + m && offBox(x, z, 21, -1, 38, 7) > 1 + m && Math.abs(x - O.x) > (z > PAD.z ? 2.2 + m : 0);
function sow(n, r1, gap, make, others = []) { const out = []; for (let i = 0; i < n * 40 && out.length < n; i++) { const a = R(0, TAU), r = Math.sqrt(R(.02, 1)) * r1, x = O.x + Math.cos(a) * r, z = O.z + Math.sin(a) * r, o = make(x, z); if (!room(x, z, o.m) || Math.hypot(x - PAD.x - 7, z - PAD.z - 9) < 3 /* the launch is filmed from there */ || [...out, ...others].some(p => Math.hypot(p.x - x, p.z - z) < gap)) continue; out.push(o); } return out; }
export const CACTI = sow(34, 52, 4.2, (x, z) => ({ x, z, s: R(.75, 1.35), spin: R(0, TAU), arms: Math.floor(R(0, 3.99)), m: .4 }));
export const STONES = sow(26, 50, 3, (x, z) => { const r = R(.45, 1.35); return { x, z, r, h: r * R(.7, 1.2), spin: R(0, 9), m: r * .7 }; }, CACTI);
export const BUSHES = sow(70, 56, 1.6, (x, z) => ({ x, z, s: R(.6, 1.3), spin: R(0, TAU), m: .1 }), [...CACTI, ...STONES]);
export const PALMS = [[-4.9, 1.2, 4.6, 2.6], [-2.6, -4.7, 5.6, 4.2], [4.7, -3.0, 5.1, .8], [5.6, 1.7, 3.9, -.4]].map(([a, b, h, lean]) => ({ x: POND.x + a, z: POND.z + b, h, lean }));

// ---- everything solid, in the shapes world.js uses. Each one follows what desert.js draws, so when you change one, change the other
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'wood') => boxes.push({ x0, x1, y0, y1, z0, z1, sound }), post = (x, z, r, top, climbTo = 0) => posts.push({ x, z, r, top, climbTo }), plank = (a, b, w, t = .1, sound = 'wood') => planks.push([a, b, w, { t, sound }]), rod = (a, b, r) => rods.push([a, b, r]);
  // the station: a platform with a ramp, a roof on four posts, and the mast that holds the cable
  { const { x, z, w, d, y } = STATION; box(x - w, -.3, z - d, x + w, y, z + d); plank([x, .02, z - d - 2.2], [x, y + .01, z - d + .02], 2.6); for (const s of [-1, 1]) for (const e of [-1, 1]) post(x + s * (w - .15), z + e * (d - .15), .1, 4.1); box(x - w - .3, 4.1, z - d - .3, x + w + .3, 4.3, z - .3); post(x - w - .9, z + .7, .22, 6.2); }
  // the pad with its four ramps, the rocket, its legs and the pump
  { const { x, z, r, y } = PAD, k = r * .924; box(x - k, -.4, z - k * .42, x + k, y, z + k * .42, 'rock'); box(x - k * .42, -.4, z - k, x + k * .42, y, z + k, 'rock'); box(x - k * .75, -.4, z - k * .75, x + k * .75, y, z + k * .75, 'rock'); for (const [dx, dz] of RAMPS) plank([x + dx * (k + 1.5), .02, z + dz * (k + 1.5)], [x + dx * (k - .02), y + .01, z + dz * (k - .02)], 3.5, .1);
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI; rod([x + Math.sin(a) * 2.35, y + .1, z + Math.cos(a) * 2.35], [x + Math.sin(a) * 1.3, y + 3, z + Math.cos(a) * 1.3], .13); } post(x, z, ROCKET.r, ROCKET.nose + 1); box(PUMP.x - .36, y, PUMP.z - .3, PUMP.x + .36, y + 1.55, PUMP.z + .3, 'metal'); }
  { const { x, z, l, w, h } = BUS, g = .1, t = .12; for (const s of [-1, 1]) box(x - l, -.3, s < 0 ? z - w - t : z + w, x + l, h, s < 0 ? z - w : z + w + t, 'metal'); box(x - l - t, -.3, z - w - t, x - l, h, z + w + t, 'metal'); box(x - l - t, h, z - w - t, x + l, h + .14, z + w + t, 'metal'); box(x - l, -.3, z - w, x + l, g, z + w, 'metal'); box(x - l - 1.2, -.3, z - w * .9, x - l - t, 1.05, z + w * .9, 'metal'); }
  { const { x, z, l, r } = BONES; for (let i = 0; i < 8; i++) { const [a, k] = rib(i), at = (e, s) => { const c = e * 1.45; return [x + a + e * .25, .15 + (r + .55) * k * Math.cos(c), z + s * r * k * 1.12 * Math.sin(c)]; }; for (const s of [-1, 1]) for (const e of [0, .5]) rod(at(e, s), at(e + .5, s), .1); } rod([x - l + .2, 2.3, z], [x + l - .6, 2.0, z], .16); post(x - l - 2.1, z, .95, 1.25); rod([x + l - .6, 2, z], [x + l + 3, .15, z + .8], .1); }
  { const { x, z, h, d, tank, run } = TOWER; box(x - d, h - .2, z - d, x + d, h, z + d); for (const s of [-1, 1]) for (const e of [-1, 1]) post(x + s * (d - .3), z + e * (d - .3), .14, h - .2, h - .9); post(x, z, tank, h + 2.9); plank([x + d + .6, .02, z + run - 1.4], [x + d + .6, h + .01, z - 1.4], 1.25); box(x + d, h - .2, z - 2.5, x + d + 1.25, h, z - 1.35); }
  { const { x, z, w, h } = ARCH; for (const s of [-1, 1]) post(x + s * w, z, 1.6, 4.2, 0); box(x - w - .7, h - .5, z - 1, x + w + .7, h + 1.1, z + 1, 'rock'); }
  { const { x, z, w, d, h, door, top } = SHACK, t = .14, s = z + d; box(x - w - t, 0, z - d - t, x - w, h, s + t); box(x + w, 0, z - d - t, x + w + t, h, s + t); box(x - w, 0, z - d - t, x + w, h, z - d); box(x - w, 0, s, x - door, h, s + t); box(x + door, 0, s, x + w, h, s + t); box(x - door, top, s, x + door, h, s + t); plank([x, h + .75, z - d - .5], [x, h + .12, s + .7], 2 * w + .9, .1); box(x + w - .8, 0, z - d, x + w, .8, z + .3); }
  { const { x, z, w, d, h, run } = ROCK; box(x - w, -.3, z - d, x + w, h, z + d, 'rock'); plank([x - w - run, .02, z], [x - w + .02, h + .01, z], 1.5); }
  for (const p of PALMS) { const y = height(p.x, p.z); post(p.x, p.z, .2, y + p.h, y + p.h - .9); }
  for (const c of CACTI) post(c.x, c.z, .3 * c.s, height(c.x, c.z) + 2.9 * c.s); for (const r of STONES) post(r.x, r.z, r.r * .9, height(r.x, r.z) + r.h * .92);
  { const c = Math.cos(BOARD.turn), s = Math.sin(BOARD.turn); for (const e of [-1, -.5, 0, .5, 1]) post(BOARD.x + c * e * .9, BOARD.z - s * e * .9, .12, 2.6); }
  for (const s of [-1, 1]) post(DOORS.home.x + s * .82, DOORS.home.z, .13, 2.2);
  return { boxes, posts, planks, rods };
}
export function rib(i) { const t = i / 7; return [-BONES.l + .9 + t * (2 * BONES.l - 2.4), .62 + .38 * Math.sin(Math.PI * (.18 + .74 * t))]; } // where a rib is along the back, and how big it is
// a roof over your head: shade, for the sound
export const under = (x, z) => Math.abs(x - SHACK.x) < SHACK.w && Math.abs(z - SHACK.z) < SHACK.d || Math.abs(x - BUS.x) < BUS.l && Math.abs(z - BUS.z) < BUS.w;
