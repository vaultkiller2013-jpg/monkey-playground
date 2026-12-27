// Sector B, the dark factory behind the lobby's west door, as plain data: rooms, doorways, machines, lamps and what is solid.
// sector.js draws it and runs the game in it, and source/bake-facility.mjs works out its light. After changing anything here, run
//   node source/bake-facility.mjs sector
import { pack, SECTOR_DOOR as D } from './facility-plan.js';

export const LIGHT = { width: 512, range: 1.5 };
export const S = { x0: -51.4, x1: -9.3, z0: 27.2, z1: 61.4, top: 7.9 }; // everything it covers. It lies outside the jungle's edge
export const inSector = (x, z, m = 0) => x > S.x0 - m && x < S.x1 + Math.min(m, 0) && z > S.z0 - m && z < S.z1 + m;
const T = .4; // thickness of the walls. Neighbours stand exactly this far apart
export const ROOMS = {
  entry: { x0: -18, x1: -9.32, z0: 27.6, z1: 31.2, h: 3, name: 'ENTRY' },
  office: { x0: -30, x1: -18.4, z0: 27.6, z1: 31.2, h: 3, name: 'SECURITY' },
  wash: { x0: -36, x1: -30.4, z0: 27.6, z1: 31.2, h: 3, name: 'WASHROOM' },
  hall: { x0: -36, x1: -14, z0: 31.6, z1: 47, h: 7, name: 'FACTORY FLOOR' },
  boiler: { x0: -51, x1: -36.4, z0: 27.6, z1: 41, h: 5, name: 'BOILERS' },
  store: { x0: -36, x1: -14, z0: 47.4, z1: 61, h: 3, name: 'STORAGE' },
  crawl: { x0: -13.6, x1: -11.6, z0: 31.6, z1: 61, h: 1.5, name: 'CRAWLWAY' },
  gate: { x0: -51, x1: -36.4, z0: 41.4, z1: 52, h: 6, name: 'BIG DOOR' },
  vault: { x0: -51, x1: -36.4, z0: 52.8, z1: 61, h: 5.4, name: '???' },
};
// Doorways: [axis the wall runs along, from, to, where the wall starts, its thickness, height, the two rooms]
export const WAYS = [
  ['x', -17.4, -14.8, 31.2, T, 2.6, 'entry', 'hall'], ['x', -13.3, -11.9, 31.2, T, 1.4, 'entry', 'crawl'], ['z', 57, 58.6, -14, T, 1.4, 'store', 'crawl'],
  ['z', 28.6, 30, -18.4, T, 2.2, 'office', 'entry'], ['x', -21.5, -20.1, 31.2, T, 2.2, 'office', 'hall'], ['z', 28.7, 30, -30.4, T, 2.2, 'wash', 'office'], ['z', 28.7, 30, -36.4, T, 2.2, 'boiler', 'wash'],
  ['z', 35, 38, -36.4, T, 3.2, 'boiler', 'hall'], ['x', -24, -21.4, 47, T, 2.6, 'hall', 'store'], ['x', -34.6, -33, 47, T, 2.4, 'hall', 'store'], ['z', 42.5, 45.5, -36.4, T, 3.2, 'gate', 'hall'], ['x', -46, -44, 41, T, 2.6, 'boiler', 'gate'],
];
export const GATE = { x0: -46.9, x1: -40.5, h: 5, z: 52, d: .8 };                 // the huge door
export const LOCK = { x: -39.3, y: .62, z: 51.72 };                               // the box beside it that takes the key
export const KEYS = [ // where the key can be
  { x: -15.3, y: 3.2, z: 46, room: 'hall' }, { x: -28.8, y: 3.4, z: 33.9, room: 'hall' }, { x: -49.2, y: 3.1, z: 37.5, room: 'boiler' }, { x: -35.45, y: .52, z: 30.8, room: 'wash' }, { x: -34.9, y: .5, z: 60.2, room: 'store' }, { x: -15.2, y: .5, z: 48.4, room: 'store' },
];
export const FUSES = [1, 3, 4], fuseAt = (spot, i) => KEYS[(spot + FUSES[i]) % KEYS.length]; // the fuses lie in three of the places where the key is not
export const EYES = [[-12.6, .8, 53], [-35.5, .9, 48], [-50.3, 1.2, 40.3], [-14.6, 1, 33.2], [-50.3, 1.1, 42.4], [-34.8, 1, 56.6], [-30.9, 1, 46.5], [-14.6, 1, 46.5], [-19.2, 1, 31.95], [-36.9, 1.2, 28.1], [-43.6, 1.1, 28.1], [-23.6, 1, 60.5], [-14.5, 1, 43.6], [-35.6, 1, 36.2], [-26.6, 2.6, 31.95], [-50.4, 1.2, 32.3], [-47.2, 1.6, 41.8], [-29.4, 1.2, 31], [-14.4, 1.2, 52.8]]; // dark corners something may look at you from
export const STEAM = [[-38.2, 0, 29.2], [-47.2, 0, 39.6], [-30.8, 0, 41.6]];       // broken pipes
export const FLICKER = [[-25, 6.2, 39.5, 9], [-16.2, 2.9, 29.4, 5], [-23, 2.9, 54, 8]]; // lamps that fail: where, and how far their light reaches
export const BEACON = { x: -43.7, y: 5.5, z: 51.7 };                               // the turning light over the huge door
export const VAULT = { x: -43.7, z: 57.4 };

export const ART = { size: 1024, enter: [0, 0, 512, 256], goal: [512, 0, 512, 512], keyhere: [0, 256, 256, 256], keep: [256, 256, 256, 128], quiet: [256, 384, 256, 128], hazard: [0, 512, 512, 64], dial: [0, 576, 128, 128], broken: [128, 576, 384, 256], furnace: [512, 512, 256, 256], screen: [768, 512, 256, 192], win: [768, 704, 256, 256], scratch: [512, 768, 256, 256], label: [0, 832, 256, 128], co: [256, 832, 256, 128], shelf: [0, 704, 128, 128] };
export const C = { conc: 0x8c8a80, low: 0x4d5a50, floor: 0x777468, ceil: 0x55544d, rust: 0x9a5f3c, steel: 0x7d8582, dark: 0x33363a, green: 0x5d7a62, yellow: 0xc9972e, red: 0x9c3a28, crate: 0x8c6238, white: 0xd8d8cc, cream: 0xe6d3a4, gold: 0xf2b632 };
const WARM = [4.4, 3.4, 2.1], SICK = [2.9, 4.2, 2.8], RED = [5, .55, .3], FIRE = [5.4, 2, .5], COLD = [2.2, 3.4, 4.2];

export function plan() {
  const patches = [], boxes = [], posts = [], planks = [], lamps = [], glass = [];
  const casts = [[-9.3, 0, D.z0, -9.1, D.h, D.z1], [GATE.x0, 0, 52.3, GATE.x1, GATE.h, 52.5]]; // the shut doors, for the light
  const patch = (m, c, seg, len, d, f, uv) => patches.push({ m, c, seg, tex: len.map(l => Math.max(2, Math.min(200, Math.ceil(l * d) + 1))), f, uv });
  const rect = (m, c, o, U, V, d, uv) => patch(m, c, [1, 1], [Math.hypot(...U), Math.hypot(...V)], d, (u, v) => [0, 1, 2].map(i => o[i] + U[i] * u + V[i] * v), uv);
  const solid = (x0, y0, z0, x1, y1, z1, sound = 'metal') => boxes.push({ x0, y0, z0, x1, y1, z1, sound });
  const SOUND = { conc: 'rock', wood: 'wood', tile: 'tile', brick: 'rock' };
  // A box. skip: faces that are never seen. ghost: nothing touches it.
  function box(x0, y0, z0, x1, y1, z1, o = {}) {
    const { m = 'steel', c = C.steel, d = 2.5, skip = '', ghost, face = {} } = o, w = x1 - x0, h = y1 - y0, q = z1 - z0, side = (k, a, U, V, uv) => { if (!skip.includes(k)) rect(face[k]?.m ?? m, face[k]?.c ?? c, a, U, V, d, uv); };
    side('e', [x1, y0, z1], [0, 0, -q], [0, h, 0], (u, v) => [z1 - q * u, y0 + h * v]); side('w', [x0, y0, z0], [0, 0, q], [0, h, 0], (u, v) => [z0 + q * u, y0 + h * v]); side('n', [x0, y0, z1], [w, 0, 0], [0, h, 0], (u, v) => [x0 + w * u, y0 + h * v]); side('s', [x1, y0, z0], [-w, 0, 0], [0, h, 0], (u, v) => [x1 - w * u, y0 + h * v]);
    side('t', [x0, y1, z1], [w, 0, 0], [0, 0, -q], (u, v) => [x0 + w * u, z1 - q * v]); side('b', [x0, y0, z0], [w, 0, 0], [0, 0, q], (u, v) => [x0 + w * u, z0 + q * v]);
    if (!ghost) solid(x0, y0, z0, x1, y1, z1, SOUND[m]);
  }
  function pipe(a, b, r, c = C.rust, m = 'rust', n = 9, d = 2.5) {
    const V = b.map((v, i) => v - a[i]), L = Math.hypot(...V), t = V.map(v => v / L), p = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let k = cr(t, p); const l = Math.hypot(...k); k = k.map(v => v / l); const q = cr(t, k);
    patch(m, c, [n, 1], [Math.max(1, r * 6.3), L], d, (u, v) => a.map((s, i) => s + V[i] * v + (k[i] * Math.cos(u * 6.28318) + q[i] * Math.sin(u * 6.28318)) * r), (u, v) => [u * Math.max(.4, r * 6.3), v * L]);
  }
  const lid = (x, y, z, r, c, m = 'rust', up = 1, n = 20) => patch(m, c, [n, 1], [r * 2, r], 2.5, (u, v) => [x + Math.cos(u * 6.28318) * r * (1 - v), y + v * .12 * up * Math.min(1, r), z - Math.sin(u * 6.28318) * r * (1 - v)], (u, v) => [Math.cos(u * 6.28318) * r * (1 - v), Math.sin(u * 6.28318) * r * (1 - v)]);
  const flange = (a, b, r, c = C.dark) => pipe(a, b, r, c, 'steel');
  function pic(name, to, x, y, z, w, h, c = 0xffffff, m = 'art') { // m 'lume': it glows by itself
    const k = ART[name], A = ART.size, uv = (u, v) => [(k[0] + 1 + (k[2] - 2) * u) / A, 1 - (k[1] + 1 + (k[3] - 2) * (1 - v)) / A], U = { e: [0, 0, -w], w: [0, 0, w], n: [w, 0, 0], s: [-w, 0, 0], t: [w, 0, 0], r: [0, 0, -w] }[to], V = to === 't' ? [0, 0, -h] : to === 'r' ? [-h, 0, 0] : [0, h, 0]; rect(m, c, [x - U[0] / 2 - V[0] / 2, y - U[1] / 2 - V[1] / 2, z - U[2] / 2 - V[2] / 2], U, V, 4, uv);
  }
  const glow = (x, y, z, r, c) => patches.push({ m: 'glow', c, seg: [14, 1], tex: [2, 2], f: (u, v) => [x + Math.cos(u * 6.28318) * r * (1 - v), y, z + Math.sin(u * 6.28318) * r * (1 - v)], uv: () => [0, 0] });
  // Lamps hang from the ceiling and shine down.
  function lamp(x, y, z, power, light, c, top, r = .22) { lamps.push({ x, y: y - .02, z, r, power: power * 5, c: light }); glow(x, y, z, r, c); patch('steel', C.dark, [14, 1], [1.4, .4], 2, (u, v) => { const R = (r + .05) * (1 - v * .75); return [x + Math.cos(u * 6.28318) * R, y - .03 + v * .22, z - Math.sin(u * 6.28318) * R]; }, (u, v) => [u, v]); if (top - y > .25) pipe([x, y + .18, z], [x, top, z], .012, C.dark, 'steel', 4, 1); }

  // ---- rooms: every wall is cut round its doorways, then painted darker along the bottom
  const LOOK = { entry: ['conc', C.conc, C.low], office: ['conc', 0x8f9084, C.low], wash: ['tile', 0xa9b0a2, 0x8fa398], hall: ['conc', 0x858074, 0x6b4a32], boiler: ['brick', 0x8b5f4c, 0x6e4a3c], store: ['conc', 0x77777a, 0x4b505c], crawl: ['conc', 0x66645c, 0x66645c], gate: ['conc', 0x87857c, 0x55504a], vault: ['conc', 0xd9c594, 0xb98a45] };
  for (const k in ROOMS) {
    const { x0, x1, z0, z1, h } = ROOMS[k], [m, hi, lo] = LOOK[k], cut = Math.min(1.1, h);
    const holes = side => WAYS.flatMap(([ax, a, b, p, t, H, r, s]) => r !== k && s !== k ? [] : { x: ax === 'z' && (side === 'x0' ? Math.abs(p + t - x0) < .01 : Math.abs(p - x1) < .01), z: ax === 'x' && (side === 'z0' ? Math.abs(p + t - z0) < .01 : Math.abs(p - z1) < .01) }[side[0]] ? [[a, b, H]] : []);
    for (const side of ['x0', 'x1', 'z0', 'z1']) {
      const along = side[0] === 'x' ? [z0, z1] : [x0, x1], list = holes(side); if (k === 'entry' && side === 'x1') list.push([D.z0, D.z1, D.h]); if (k === 'gate' && side === 'z1' || k === 'vault' && side === 'z0') list.push([GATE.x0, GATE.x1, GATE.h]); list.sort((a, b) => a[0] - b[0]);
      const at = ROOMS[k][side], face = (a, b, y0, y1, c) => { if (b - a < .01 || y1 - y0 < .01) return; const L = b - a, H = y1 - y0, uv = q => (u, v) => [q(u), y0 + H * v]; if (side === 'x0') rect(m, c, [at, y0, b], [0, 0, -L], [0, H, 0], 2.6, uv(u => b - L * u)); if (side === 'x1') rect(m, c, [at, y0, a], [0, 0, L], [0, H, 0], 2.6, uv(u => a + L * u)); if (side === 'z0') rect(m, c, [a, y0, at], [L, 0, 0], [0, H, 0], 2.6, uv(u => a + L * u)); if (side === 'z1') rect(m, c, [b, y0, at], [-L, 0, 0], [0, H, 0], 2.6, uv(u => b - L * u)); };
      const wall = (a, b, y0) => { face(a, b, y0, Math.max(y0, cut), lo); face(a, b, Math.max(y0, cut), h, hi); if (k === 'entry' && side === 'x1' || b - a < .01) return; const e = a === along[0] ? T : 0, f = b === along[1] ? T : 0, t = k === 'gate' && side === 'z1' || k === 'vault' && side === 'z0' ? GATE.d : T, s = side[1] === '0' ? [at - t, at] : [at, at + t]; side[0] === 'x' ? solid(s[0], y0, a - e, s[1], h + T, b + f, SOUND[m]) : solid(a - e, y0, s[0], b + f, h + T, s[1], SOUND[m]); };
      let from = along[0]; for (const [a, b, H] of list) { wall(from, a, 0); wall(a, b, H); from = b; } wall(from, along[1], 0);
    }
    const f = k === 'wash' ? ['tile', 0x7d877c] : ['floor', k === 'vault' ? 0xb79a66 : C.floor], W = x1 - x0, Q = z1 - z0; rect(f[0], f[1], [x0, 0, z1], [W, 0, 0], [0, 0, -Q], 3, (u, v) => [x0 + W * u, z1 - Q * v]); rect(m === 'brick' || m === 'tile' ? 'conc' : m, C.ceil, [x0, h, z0], [W, 0, 0], [0, 0, Q], 2, (u, v) => [x0 + W * u, z0 + Q * v]); solid(x0 - T, h, z0 - T, x1 + (k === 'entry' ? 0 : T), h + T, z1 + T, 'rock');
  }
  for (const [ax, a, b, p, t, h] of [...WAYS, ['x', GATE.x0, GATE.x1, GATE.z, GATE.d, GATE.h]]) { // the inside of each doorway, and a steel frame round it
    const o = { c: 0x6a6860, m: 'conc' }, X = ax === 'x', P = (u, y, w) => X ? [u, y, w] : [w, y, u], L = b - a; for (const [q, k] of [[a, 1], [b, -1]]) rect(o.m, o.c, P(q, 0, X === k > 0 ? p + t : p), X ? [0, 0, -k * t] : [k * t, 0, 0], [0, h, 0], 3, (u, v) => [u * t, v * h]);
    rect('floor', C.floor, X ? [a, 0, p + t] : [p, 0, b], X ? [L, 0, 0] : [t, 0, 0], X ? [0, 0, -t] : [0, 0, -L], 3, (u, v) => [u * (X ? L : t), v * (X ? t : L)]); rect(o.m, o.c, X ? [a, h, p] : [p, h, a], X ? [L, 0, 0] : [t, 0, 0], X ? [0, 0, t] : [0, 0, L], 3, (u, v) => [u * (X ? L : t), v * (X ? t : L)]);
    if (h === GATE.h) continue; const g = .035, w = .12, c = h < 1.6 ? C.red : C.yellow; for (const [q, r] of [[p - g, p + .02], [p + t - .02, p + t + g]]) for (const [i, j, y0, y1] of [[a - w, a + .012, 0, h + w], [b - .012, b + w, 0, h + w], [a + .012, b - .012, h - .012, h + w]]) X ? box(i, y0, q, j, y1, r, { m: 'rust', c, ghost: 1, skip: 'b' }) : box(q, y0, i, r, y1, j, { m: 'rust', c, ghost: 1, skip: 'b' });
  }

  // ---- things to put in rooms
  const crate = (x, y, z, s, c = C.crate) => box(x, y, z, x + s, y + s, z + s, { m: 'wood', c, skip: y ? '' : 'b', d: 3 });
  const drum = (x, z, c = C.rust, h = .88) => { pipe([x, 0, z], [x, h, z], .29, c, 'rust', 14, 3); for (const y of [.28, .58]) pipe([x, y, z], [x, y + .03, z], .305, c, 'rust', 14, 1.5); lid(x, h, z, .29, c); posts.push({ x, z, r: .29, top: h, climbTo: 0, wood: true }); };
  const tank = (x, z, r, h, c) => { pipe([x, 0, z], [x, h, z], r, c, 'rust', 26); lid(x, h, z, r, c, 'rust', 1, 26); for (const y of [.12, h * .5, h - .18]) pipe([x, y, z], [x, y + .1, z], r + .035, C.dark, 'rust', 26, 1.5); posts.push({ x, z, r, top: h, climbTo: 1e3 }); };
  const rail = (ax, a, b, p, y) => { const P = (u, h) => ax === 'x' ? [u, y + h, p] : [p, y + h, u]; for (const h of [.42, .84]) pipe(P(a, h), P(b, h), .022, C.yellow, 'rust', 6, 1.5); for (let n = Math.max(1, Math.round((b - a) / 1.4)), i = 0; i <= n; i++) { const u = a + (b - a) * i / n; pipe(P(u, 0), P(u, .84), .022, C.yellow, 'rust', 6, 1.5); } ax === 'x' ? solid(a, y, p - .03, b, y + .87, p + .03) : solid(p - .03, y, a, p + .03, y + .87, b); };
  const deck = (x0, x1, z0, z1, y) => { box(x0, y - .1, z0, x1, y, z1, { m: 'rust', c: 0x6e6a62, d: 3, face: { t: { m: 'grate', c: 0x8f938e } } }); };
  const leg = (x, z, y) => box(x - .06, 0, z - .06, x + .06, y, z + .06, { m: 'rust', c: C.dark, skip: 'tb', d: 1.5 });
  const run = (y, z, x0, x1, r, c) => { pipe([x0, y, z], [x1, y, z], r, c); for (let x = x0 + 1; x < x1; x += 2.6) pipe([x, y, z], [x + .09, y, z], r + .025, C.dark, 'steel', 9, 1); };
  const runZ = (y, x, z0, z1, r, c) => { pipe([x, y, z0], [x, y, z1], r, c); for (let z = z0 + 1; z < z1; z += 2.6) pipe([x, y, z], [x, y, z + .09], r + .025, C.dark, 'steel', 9, 1); };
  const sign = (name, to, x, y, z, w, h) => { const s = { e: [.02, 0], w: [-.02, 0], n: [0, .02], s: [0, -.02] }[to]; pic(name, to, x + s[0], y, z + s[1], w, h); };

  // ---- entry: the last warm lamp, then the dark
  lamp(-11.6, 2.85, 29.4, .34, WARM, 0xffd9a0, 3); lamp(-16.2, 2.85, 29.4, .2, RED, 0xff5a3a, 3);
  sign('goal', 's', -14.05, 1.62, 31.2, 1.25, 1.25); sign('enter', 's', -10.6, 1.75, 31.2, 1.7, .85); sign('scratch', 'e', -18, 1.05, 30.6, .8, .8); pic('hazard', 'r', -11.2, .012, 29.4, 2.6, .32);
  run(2.72, 27.8, -18, -9.32, .07, C.rust); run(2.55, 27.76, -18, -9.32, .04, C.green); drum(-10, 31.0 - .15, C.green); drum(-17.6, 28.05, C.rust); crate(-14.35, 0, 30.55, .6);
  // ---- security office
  lamp(-24, 2.8, 29.4, .16, SICK, 0xb8e8b0, 3); box(-26.6, .62, 27.6, -22.6, .7, 28.5, { m: 'steel', c: C.green }); for (const x of [-26.5, -24.65, -22.75]) box(x, 0, 27.7, x + .08, .62, 28.4, { c: C.dark, skip: 'tb' });
  for (let i = 0; i < 4; i++) { const x = -26.35 + i * .95; box(x, .7, 27.7, x + .75, 1.28, 28.2, { m: 'conc', c: 0x9a9172, skip: 'b', d: 4 }); pic('screen', 'n', x + .33, 1.01, 28.212, .56, .42, i === 2 ? 0x445544 : 0xffffff, 'lume'); } for (let i = 0; i < 3; i++) box(-26 + i * 1.05, 1.28, 27.68, -25.2 + i * 1.05, 1.8, 28.1, { m: 'conc', c: 0x857d64, d: 4 }), i === 1 || pic('screen', 'n', -25.6 + i * 1.05, 1.54, 28.112, .54, .38, 0xffffff, 'lume');
  for (let i = 0; i < 5; i++) box(-29.95, 0, 30 - .02 + i * .24, -29.55, 1.9, 30.2 + i * .24, { c: i % 2 ? C.low : C.green, skip: 'bw', d: 2 }); sign('keyhere', 'n', -28.4, 1.35, 27.6, 1.5, 1.5); crate(-19.2, 0, 30.5, .55); drum(-22.4, 30.8);
  soft(-24.9, 29.1); function soft(x, z) { pipe([x, 0, z], [x, .4, z], .04, C.dark, 'steel', 6); lid(x, .4, z, .24, 0x4a2f28, 'steel'); pipe([x, .36, z], [x, .4, z], .24, 0x4a2f28, 'steel', 12); posts.push({ x, z, r: .22, top: .46, climbTo: 0 }); } // a stool
  // ---- washroom
  lamp(-33.2, 2.85, 29.2, .12, COLD, 0xa8d8f0, 3); for (let i = 0; i < 4; i++) { const x = -35.2 + i * 1.15; box(x, .5, 27.6, x + .72, .68, 28.05, { m: 'tile', c: C.white, skip: 's', d: 4 }); pipe([x + .36, 0, 27.72], [x + .36, .5, 27.72], .04, C.steel, 'steel', 7); pipe([x + .36, .68, 27.7], [x + .36, .86, 27.7], .02, C.steel, 'steel', 6); } sign('broken', 'n', -33.2, 1.45, 27.6, 3.6, .95);
  for (let i = 0; i < 4; i++) { const x = -35.98 + i * 1.12; if (i) box(x, .12, 30.35, x + .05, 1.75, 31.2, { c: C.low, skip: 'n' }); if (i < 3) { box(x + .28, 0, 30.72, x + .78, .42, 31.2, { m: 'tile', c: C.white, skip: 'bn', d: 4 }); if (i === 1) box(x + .1, .12, 30.3, x + 1.05, 1.6, 30.34, { c: C.low }); } } sign('quiet', 's', -31.6, 1.5, 31.2, .9, .45);
  // ---- the factory floor: a stopped conveyor under three presses, tanks, and catwalks above
  lamp(-25, 6.1, 39.5, 1.5, SICK, 0xc4f0b8, 7, .3); lamp(-34.6, 3.6, 40.2, .1, RED, 0xff5a3a, 3.8, .12); lamp(-22.7, 2.84, 46.6, .06, RED, 0xff5a3a, 3.1, .1); lamp(-15.2, 5.6, 34.6, .3, WARM, 0xffc98a, 7);
  box(-33, .72, 38.6, -17, .88, 40, { m: 'steel', c: 0x3b3a36, d: 2.5 }); for (const z of [38.52, 40]) box(-33.1, .6, z, -16.9, .96, z + .08, { m: 'rust', c: C.yellow }); for (let x = -32.6; x < -17; x += 2.2) for (const z of [38.7, 39.8]) leg(x, z, .72); for (let x = -32.8; x < -17; x += .8) pipe([x, .8, 38.6], [x, .8, 40], .085, C.dark, 'steel', 7, 1);
  for (const x of [-30, -22.9, -19.4]) { for (const z of [38.05, 40.15]) box(x - .4, 0, z, x + .4, 2.35, z + .4, { m: 'rust', c: C.green, skip: 'bt' }); box(x - .75, 2.35, 38.0, x + .75, 3.5, 40.6, { m: 'rust', c: C.green }); box(x - .5, 1.75, 38.75, x + .5, 2.35, 39.85, { m: 'steel', c: C.steel, skip: 't' }); pic('hazard', 's', x, 2.45, 37.985, 1.5, .18); pic('hazard', 'n', x, 2.45, 40.615, 1.5, .18); pic('dial', 's', x, 3, 37.985, .5, .5); pipe([x, 3.5, 39.3], [x, 7, 39.3], .13, C.rust); }
  for (const [x, s] of [[-28.2, .5], [-27.3, .42], [-22.8, .55], [-18.4, .5]]) crate(x, .88, 39.1, s); // still waiting on the belt
  tank(-32.5, 33.9, 1.35, 3.4, C.rust); tank(-28.8, 33.9, 1.35, 3.4, 0x7a7f70); crate(-31.05, 0, 32.1, .75); crate(-27.1, 0, 32, 1); crate(-27.1, 1, 32.1, .8); crate(-26, 0, 32.2, .8); pipe([-32.5, 3.4, 33.9], [-32.5, 7, 33.9], .16, C.rust); pipe([-28.8, 2.9, 32.5], [-28.8, 2.9, 31.6], .14, C.rust);
  deck(-35.9, -14.1, 45.5, 46.95, 3.2); deck(-26, -24.6, 33.2, 45.5, 3.2); deck(-18.6, -14.1, 43.4, 45.5, 3.2); planks.push([[-32.4, 0, 44.75], [-26, 3.2, 44.75], 1.3]); // the ramp up
  { const a = [-32.4, 0], b = [-26, 3.2], n = 14; for (let i = 0; i < n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = b[1] * i / n, w = (b[0] - a[0]) / n; rect('grate', 0x8f938e, [x, y + .02, 45.4], [w, b[1] / n, 0], [0, 0, -1.3], 3, (u, v) => [x + u * w, 45.4 - 1.3 * v]); rect('rust', C.dark, [x, y + .015, 44.1], [w, b[1] / n, 0], [0, 0, 1.3], 2, (u, v) => [x + u * w, v]); box(x - .03, y, 44.1, x + .03, y + .05, 45.4, { m: 'rust', c: C.yellow, ghost: 1, skip: 'b', d: 1 }); } for (const z of [44.08, 45.42]) { pipe([a[0], .84, z], [b[0], 4.04, z], .022, C.yellow, 'rust', 6, 1); pipe([a[0], 0, z], [b[0], 3.17, z], .06, C.dark, 'rust', 6, 1); for (let i = 0; i <= 4; i++) { const x = a[0] + 6.4 * i / 4, y = 3.2 * i / 4; pipe([x, y, z], [x, y + .84, z], .022, C.yellow, 'rust', 6, 1); } } }
  rail('x', -35.9, -26.05, 45.5, 3.2); rail('x', -24.6, -18.6, 45.5, 3.2); rail('z', 33.2, 44.05, -26, 3.2); rail('z', 33.2, 45.5, -24.6, 3.2); rail('x', -26, -24.6, 33.2, 3.2); rail('x', -18.6, -14.1, 43.4, 3.2); rail('z', 43.4, 45.5, -18.6, 3.2);
  for (const [x, z] of [[-35.7, 45.6], [-31, 46.8], [-27.2, 46.8], [-19.4, 46.8], [-25.9, 41.9], [-24.7, 41.9], [-25.9, 36.6], [-24.7, 36.6], [-25.9, 33.3], [-24.7, 33.3], [-18.5, 43.5], [-14.3, 43.5]]) leg(x, z, 3.1);
  box(-17.8, 3.2, 46.3, -15.8, 3.9, 46.9, { c: C.green, skip: 'bn' }); pic('dial', 's', -17.3, 3.62, 46.285, .36, .36); pic('dial', 's', -16.8, 3.62, 46.285, .36, .36); pic('screen', 's', -16.25, 3.62, 46.285, .44, .33, 0xffffff, 'lume'); box(-15.6, 3.2, 46.6, -14.9, 3.3, 46.9, { c: C.dark });
  for (const [x, z] of [[-20.5, 34.5], [-20.5, 43.4]]) { box(x - .3, 0, z - .3, x + .3, 7, z + .3, { m: 'rust', c: 0x6b5a4a, skip: 'tb' }); pic('hazard', 'n', x, 1, z + .315, .6, .2); pic('hazard', 's', x, 1, z - .315, .6, .2); }
  for (const z of [35, 39.3, 43.2]) box(-36, 6.55, z - .14, -14, 6.95, z + .14, { m: 'rust', c: 0x5a4a3e, skip: 'ew', ghost: 1 }); run(5.6, 31.95, -36, -14, .16, C.rust); run(5.15, 31.85, -36, -14, .08, C.green); runZ(5.9, -14.3, 31.6, 47, .14, C.rust);
  for (let i = 0; i < 9; i++) { const x = -34 + i * 2.2; pipe([x, 7, 36.6], [x, 5 - (i % 3) * .5, 36.6], .014, C.dark, 'steel', 4, 1); const y = 5 - (i % 3) * .5; pipe([x, y, 36.6], [x + .12, y - .2, 36.6], .02, C.steel, 'steel', 5, 2); pipe([x + .12, y - .2, 36.6], [x - .05, y - .3, 36.6], .02, C.steel, 'steel', 5, 2); } // empty hooks
  crate(-16, 0, 40.8, 1); crate(-15, 0, 41, .85); crate(-15.9, 1, 41, .7); crate(-17.9, 0, 32, 1.1); drum(-14.6, 36.4); drum(-14.5, 37.1, C.green); drum(-15.1, 36.8, C.red); drum(-34.9, 34.2, C.green); crate(-35.7, 0, 39.3, .9); sign('co', 'w', -14, 2.7, 39.4, 3, 1.5); sign('keep', 'n', -23, 1.2, 31.6, 1.2, .6); pic('label', 'n', -32.5, 1.75, 35.285, 1, .5);
  // ---- boilers
  lamp(-43.6, 4.4, 34.4, .3, FIRE, 0xff9a4a, 5); for (const [i, z] of [30.6, 34.05, 37.5].entries()) { tank(-49.2, z, 1.25, 3.1, i === 1 ? 0x6f5a4a : C.rust); box(-48.05, .3, z - .5, -47.85, 1.2, z + .5, { m: 'rust', c: C.dark, skip: 'w' }); pic('furnace', 'e', -47.835, .75, z, .72, .72, 0xffffff, 'lume'); lamps.push({ x: -47.3, y: 1.3, z, r: .2, power: .2, c: FIRE }); pic('dial', 'e', -47.93, 1.9, z, .4, .4); pipe([-49.2, 3.1, z], [-49.2, 5, z], .22, C.rust); if (i !== 2) pipe([-49.2, 2.6, z + 1.2], [-49.2, 2.6, z + 2.25], .14, C.rust); }
  run(4.4, 27.95, -51, -36.4, .18, C.rust); run(3.95, 27.85, -51, -36.4, .09, C.red); runZ(4.3, -36.75, 27.6, 41, .13, C.rust); runZ(.35, -45.4, 28.6, 33, .22, C.rust); solid(-45.62, .13, 28.6, -45.18, .57, 33); runZ(.35, -45.4, 35.4, 39.8, .22, C.rust); solid(-45.62, .13, 35.4, -45.18, .57, 39.8);
  for (const z of [28.6, 33, 35.4, 39.8]) box(-45.72, 0, z - .22, -45.08, .7, z + .22, { m: 'conc', c: 0x77756c, skip: 'b' });
  for (const [x, z] of [[-41.8, 31.2], [-41.8, 38.2]]) { box(x - 1.1, 0, z - .7, x + 1.1, .3, z + .7, { m: 'conc', c: C.floor, skip: 'b' }); box(x - .9, .3, z - .5, x + .3, 1.35, z + .5, { m: 'rust', c: C.green, skip: 'b' }); pipe([x + .3, .85, z], [x + .95, .85, z], .36, C.steel, 'steel', 14); solid(x + .3, .3, z - .36, x + .95, 1.21, z + .36); pipe([x - .3, 1.35, z], [x - .3, 5, z], .11, C.rust); pic('dial', 's', x - .55, .95, z - .515, .4, .4); } pic('label', 's', -41.6, .75, 37.685, .7, .35); drum(-37, 40.5, C.red); drum(-37.05, 39.8); crate(-38.2, 0, 33.2, .9); crate(-39.0, 0, 33.4, .6);
  // ---- storage: rows of racks with something behind every one
  lamp(-23, 2.8, 54, .42, COLD, 0xbfe0f0, 3); lamp(-34, 2.8, 48.6, .05, RED, 0xff5a3a, 3, .1);
  let n = 3; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647, goods = [C.crate, 0x6f5236, C.green, C.rust, 0xa89468, C.low];
  const rack = (x0, x1, z) => { const q = .72; for (const x of [x0, x1 - .06]) for (const w of [z, z + q - .06]) box(x, 0, w, x + .06, 2.5, w + .06, { m: 'rust', c: 0x3f5a78, ghost: 1, skip: 'b', d: 1.5 }); for (const y of [.14, .94, 1.74]) { box(x0, y, z, x1, y + .05, z + q, { m: 'rust', c: 0x7a6a5a, ghost: 1 }); for (let x = x0 + .1; x < x1 - .4;) { const w = .3 + rnd() * .5, h = .25 + rnd() * .42; if (x + w > x1 - .08) break; if (rnd() > .14) box(x, y + .05, z + .06 + rnd() * .1, x + w, y + .05 + h, z + q - .08, { m: rnd() < .6 ? 'wood' : 'rust', c: goods[Math.floor(rnd() * 6)], ghost: 1, skip: 'b', d: 2.2 }); x += w + .05; } } solid(x0, 0, z, x1, 2.5, z + q, 'metal'); };
  rack(-32.2, -26, 49.4); rack(-24.6, -20.6, 49.4); rack(-18.8, -14.05, 49.6); rack(-35.95, -31, 52); rack(-29.6, -24.8, 52); rack(-21, -16.2, 52); rack(-34, -28.4, 54.7); rack(-26.6, -21.8, 54.7); rack(-19.6, -15.8, 54.9); rack(-35.95, -32.6, 57.4); rack(-30.8, -25, 57.4); rack(-23.2, -18, 57.4);
  crate(-35.4, 0, 59.9, .5, 0x6f5236); crate(-15.5, 0, 48.1, .5, 0x6f5236); crate(-25.6, 0, 60, .9); crate(-24.6, 0, 60.2, .6); drum(-19.4, 60.4); drum(-18.7, 60.5, C.red); sign('scratch', 's', -30, .9, 61, 1.1, 1.1); sign('quiet', 'e', -36, 1.2, 54.2, 1, .5); run(2.75, 60.7, -36, -14, .1, C.rust);
  // ---- the crawlway: low, long and barely lit
  lamp(-12.6, 1.44, 45.5, .04, RED, 0xff5a3a, 1.5, .08); runZ(1.28, -13.42, 31.6, 56.5, .07, C.rust); pipe([-13.42, 1.28, 56.5], [-13.6, 1.28, 56.5], .07, C.rust); box(-13.52, 1.18, 56.42, -13.32, 1.38, 56.62, { c: C.dark, ghost: 1 }); runZ(.2, -11.75, 31.6, 61, .09, C.green); for (let z = 34; z < 60; z += 3.2) { for (const x of [-13.6, -11.68]) box(x, 0, z, x + .08, 1.5, z + .12, { m: 'rust', c: C.dark, ghost: 1, skip: 'tb' }); box(-13.52, 1.42, z, -11.68, 1.5, z + .12, { m: 'rust', c: C.dark, ghost: 1, skip: 'tew' }); } sign('scratch', 's', -12.6, .75, 61, .9, .9); drum(-12.16, 39.5, C.rust, .6);
  // ---- the huge door's hall
  lamp(-43.7, 5, 47, .32, COLD, 0xbfe0f0, 6); lamp(-39.3, 2.6, 51.45, .1, WARM, 0xffd9a0, 2.8, .1); const { x0: a, x1: b, h: gh, z: gz } = GATE;
  for (const [i, j, y0, y1] of [[a - .5, a, 0, gh + .5], [b, b + .5, 0, gh + .5], [a, b, gh, gh + .5]]) box(i, y0, gz - .14, j, y1, gz, { m: 'rust', c: C.yellow, skip: 'nb', ghost: 1 }); for (const x of [a - .25, b + .25]) for (let y = .4; y < 5; y += 1.1) pic('hazard', 's', x, y, gz - .15, .5, .1); pic('hazard', 't', -43.7, .012, 50.6, 7, .5);
  box(LOCK.x - .3, .2, LOCK.z, LOCK.x + .3, 1.15, gz, { c: C.dark, skip: 'n' }); pipe([LOCK.x, 1.15, 51.86], [LOCK.x, 6, 51.86], .05, C.yellow); for (const x of [-49.6, -37.6]) { box(x - .35, 0, 45.6, x + .35, 6, 46.3, { m: 'conc', c: 0x77756c, skip: 'tb' }); pic('hazard', 's', x, 1, 45.585, .7, .2); }
  crate(-50.6, 0, 50.6, 1); crate(-49.5, 0, 50.9, .8); crate(-50.5, 1, 50.8, .7); drum(-38, 42, C.green); drum(-50.4, 42, C.red); run(5.4, 41.8, -51, -36.4, .16, C.rust); runZ(5.2, -50.6, 41.4, 52, .12, C.green);
  // ---- behind the huge door: the lost banana vault
  lamp(-47.6, 5.1, 57, .6, WARM, 0xffe3b0, 5.4, .3); lamp(-39.8, 5.1, 57, .6, WARM, 0xffe3b0, 5.4, .3); pipe([VAULT.x, 0, VAULT.z], [VAULT.x, .5, VAULT.z], 1.1, C.cream, 'conc', 24); lid(VAULT.x, .5, VAULT.z, 1.1, C.cream, 'conc', .01, 24); posts.push({ x: VAULT.x, z: VAULT.z, r: 1.1, top: .5, climbTo: 0 }); sign('win', 's', VAULT.x, 3, 61, 2.6, 2.6);
  for (const [x, z, s] of [[-50.7, 59.6, 1.1], [-49.5, 59.9, .9], [-50.6, 58.4, .9], [-38, 59.7, 1.1], [-39.1, 60, .8], [-37.7, 58.6, .8]]) crate(x, 0, z, s, 0xb58a4c); crate(-50.5, 1.1, 59.8, .8, 0xb58a4c); crate(-37.8, 1.1, 59.9, .7, 0xb58a4c);

  // ---- outside: an old brick factory you can see from the jungle
  const out = (x0, x1, z0, z1, h, skip) => box(x0, -.8, z0, x1, h, z1, { m: 'ext', c: 0xc08a72, d: 1.2, ghost: 1, skip: 'b' + skip, face: { t: { c: 0x4a4540 } } });
  out(S.x0, -9.32, S.z0, S.z1, 3.3, 'e'); out(-36.4, -13.6, 31.2, 47.4, 7.4, ''); out(S.x0, -36, S.z0, S.z1, 6.4, ''); box(-11.2, -.8, 31.6, -9.6, 3.28, 61.4, { m: 'ext', c: 0xc08a72, d: 1, ghost: 1, skip: 'nwbt' });
  for (const [x, y, w, h] of [[-13.2, 1.9, 1.8, 1], [-17.5, 1.9, 1.8, 1], [-24, 1.9, 2.4, 1], [-31, 1.9, 1.8, 1], [-40, 4.2, 2, 1.8], [-44, 4.2, 2, 1.8], [-48, 4.2, 2, 1.8]]) box(x - w / 2, y - h / 2, 27.15, x + w / 2, y + h / 2, 27.2, { m: 'ext', c: 0x191c1e, d: 1, ghost: 1, skip: 'n' });
  for (const x of [-34, -29.5, -25, -20.5, -16]) box(x - 1, 4.4, 31.12, x + 1, 6.4, 31.2, { m: 'ext', c: 0x191c1e, d: 1, ghost: 1, skip: 'n' }); pipe([-46, 6.4, 33], [-46, 15, 33], .9, 0x7a4c3c, 'ext', 16, 1); pipe([-42, 6.4, 36], [-42, 12.5, 36], .7, 0x7a4c3c, 'ext', 16, 1);

  return { patches, casts, boxes, posts, planks, lamps, glass, size: pack(patches, LIGHT.width), range: LIGHT.range };
}
