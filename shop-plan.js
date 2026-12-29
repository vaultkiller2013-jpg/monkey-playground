// The coin shop across the bridge, as plain data, in the same style as the facility: every surface, what is solid, and its lamps.
// shop.js draws it, and source/bake-facility.mjs works out its light. After changing anything in plan(), run
//   node source/bake-facility.mjs shop
import { C, pack } from './facility-plan.js';

export const LIGHT = { width: 512, range: 4 };
export const SHOP = { x0: -.1, x1: 6.7, z0: -31.2, z1: -26, y: -.04, h: 2.6, wall: .25 }; // the inside. y is the floor
export const DOLL = { x: 3.3, z: -29.55 }; // the turning monkey that shows how things look
const y = SHOP.y + .6, z = SHOP.z0 + .3, SKY = { x0: 2.35, x1: 4.25, z0: -30.2, z1: -28.8 }, DOOR = { x0: 1.9, x1: 4.7, h: 2.2 };
export const BOARDS = { // screens you can press. ry: which way they face
  shop: { x: 1.3, y, z, w: 1.1, h: .76, ry: 0 },
  closet: { x: 5.3, y, z, w: 1.1, h: .76, ry: 0 },
  tree: { x: 3.3, y: SHOP.y + .72, z: SHOP.z0 + .16, w: 1.32, h: .912, ry: 0 }, // the tech tree (tech.js), on the wall behind the turntable
  coins: { x: -7.53, y: .56, z: 41.19, w: .6, h: .6, ry: Math.PI }, // in the room behind the vent
};
// pictures drawn into one texture: x, y, width, height in pixels
export const ART = { size: 2048, name: [0, 0, 1536, 320], shop: [0, 320, 768, 192], closet: [768, 320, 768, 192], bundles: [0, 512, 2048, 860], hats: [0, 1372, 2048, 56], side: [0, 1428, 1024, 56], coin: [0, 1536, 512, 512], daily: [512, 1536, 384, 512], skins: [896, 1536, 384, 512], out: [1280, 1536, 512, 128] };
export const SHELF = { y: SHOP.y + 1.66, z: SHOP.z0 + .2, side: SHOP.y + .74 }; // the hat shelf, and the counter along the right wall
const gap = (x, z) => Math.hypot(Math.max(0, SHOP.x0 - x, x - SHOP.x1), Math.max(0, SHOP.z0 - z, z - SHOP.z1));
export const WAY = DOOR; // the doorway, for cull.js
export const inShop = (x, z, m = 0) => gap(x, z) < SHOP.wall + m;
export const level = (x, z, h) => { const t = Math.min(1, Math.max(0, (gap(x, z) - .4) / 1.6)); return SHOP.y - .06 + (h - SHOP.y + .06) * t * t * (3 - 2 * t); }; // flat ground under it, blending into the hills

const FINE = 1.6; // how sharp the baked light is
export function plan() { // heights in here are measured from the shop's floor
  const patches = [], boxes = [], posts = [], glass = [], lamps = [], TAU = Math.PI * 2;
  const casts = [];
  const patch = (m, c, seg, len, d, f, uv) => patches.push({ m, c, seg, tex: len.map(l => Math.max(2, Math.min(200, Math.ceil(l * d * FINE) + 1))), f, uv });
  const rect = (m, c, o, U, V, d, uv, seg = [1, 1]) => patch(m, c, seg, [Math.hypot(...U), Math.hypot(...V)], d, (u, v) => [0, 1, 2].map(i => o[i] + U[i] * u + V[i] * v), uv);
  const solid = (x0, y0, z0, x1, y1, z1, shade = false, m = 'wood', more) => boxes.push({ x0, y0, z0, x1, y1, z1, shade, sound: { steel: 'metal', paint: 'metal', plaster: 'wall', ceil: 'wall', floor: 'tile' }[m] || m, ...more });
  // The next few build the same shapes as in facility-plan.js.
  function box(x0, y0, z0, x1, y1, z1, o = {}) {
    const { m = 'paint', c = C.white, d = 5, skip = '', face = {}, ghost } = o, w = x1 - x0, h = y1 - y0, q = z1 - z0, side = (k, a, b, e, uv) => { if (skip.includes(k)) return; const s = face[k] || {}; rect(s.m || m, s.c ?? c, a, b, e, s.d || d, uv); };
    side('e', [x1, y0, z1], [0, 0, -q], [0, h, 0], (u, v) => [z1 - q * u, y0 + h * v]); side('w', [x0, y0, z0], [0, 0, q], [0, h, 0], (u, v) => [z0 + q * u, y0 + h * v]); side('n', [x0, y0, z1], [w, 0, 0], [0, h, 0], (u, v) => [x0 + w * u, y0 + h * v]); side('s', [x1, y0, z0], [-w, 0, 0], [0, h, 0], (u, v) => [x1 - w * u, y0 + h * v]);
    side('t', [x0, y1, z1], [w, 0, 0], [0, 0, -q], (u, v) => [x0 + w * u, z1 - q * v]); side('b', [x0, y0, z0], [w, 0, 0], [0, 0, q], (u, v) => [x0 + w * u, z0 + q * v]); if (!ghost) solid(x0, y0, z0, x1, y1, z1, o.shade, m);
  }
  function soft(x, y0, z, w, h, q, o = {}) { // a block with round corners r and a round top edge b
    const { m = 'paint', c = C.white, d = 6, r = .08, b = .05, ghost, k = 4 } = o, flat = Math.min(w, q) / 2 - b, up = h - b, arc = b * Math.PI / 2, L = up + arc + flat;
    const at = (u, v) => { let s = v * L, y, i; if (s < up) { y = s; i = 0; } else if (s < up + arc) { const a = (s - up) / b; y = up + Math.sin(a) * b; i = b - Math.cos(a) * b; } else { y = h; i = Math.min(b + s - up - arc, Math.min(w, q) / 2); } const R = Math.max(0, r - i), A = w / 2 - i - R, B = q / 2 - i - R, t = (u % 1) * 4, n = Math.floor(t), e = t - n, a = e < .2 ? 0 : (e - .2) / .8, th = (n + a) * Math.PI / 2, sg = [[1, 1], [1, -1], [-1, -1], [-1, 1]], p = sg[n], pn = sg[(n + 1) % 4], g = Math.min(1, e / .2); return [x + (p[0] + (pn[0] - p[0]) * g) * A + Math.cos(th) * R, y0 + y, z + (p[1] + (pn[1] - p[1]) * g) * B - Math.sin(th) * R]; };
    const vs = [0, up / L, ...(b ? [.33, .67, 1].map(a => (up + arc * a) / L) : []), 1], n = vs.length - 1; patches.push({ m, c, cloth: o.sound === 'rug' && c !== C.dark, seg: [4 * (k + 1), n], vs, tex: [Math.max(9, Math.min(100, Math.ceil(2 * (w + q) * d * FINE))), Math.max(6, Math.ceil(L * d * FINE) + 3)], f: at, uv: (u, v) => [u * 2 * (w + q), v * L] }); if (!ghost) solid(x - w / 2, y0, z - q / 2, x + w / 2, y0 + h, z + q / 2, false, o.sound || (m === 'paint' ? 'wall' : m));
  }
  function pipe(a, b, r, c = C.terra) { // along x, y or z
    const D = b.map((v, i) => v - a[i]), k = D.findIndex(v => Math.abs(v) > 1e-6), s = Math.sign(D[k]), p = (k + 1) % 3, q = (k + 2) % 3; patch('paint', c, [8, 1], [Math.max(1, r * 6.3), Math.abs(D[k])], 4, (u, v) => { const o = a.map((n, i) => n + D[i] * v); o[p] -= Math.sin(u * TAU) * r; o[q] += Math.cos(u * TAU) * r * s; return o; }, (u, v) => [u, v]);
  }
  function pic(name, to, x, y, z, w, h, c = 0xd8c6aa) { const k = ART[name], S = ART.size, uv = (u, v) => [(k[0] + 1 + (k[2] - 2) * u) / S, 1 - (k[1] + 1 + (k[3] - 2) * (1 - v)) / S], U = { e: [0, 0, -w], w: [0, 0, w], n: [w, 0, 0], s: [-w, 0, 0], t: [w, 0, 0] }[to], V = to === 't' ? [0, 0, -h] : [0, h, 0]; rect('art', c, [x - U[0] / 2 - V[0] / 2, y - U[1] / 2 - V[1] / 2, z - U[2] / 2 - V[2] / 2], U, V, 6, uv); }
  const hang = (name, to, x, y, z, w, h) => { const t = .05, g = .035, along = to === 'e' || to === 'w', s = to === 'e' || to === 'n' ? 1 : -1; pic(name, to, x + (along ? s * .012 : 0), y, z + (along ? 0 : s * .012), w, h); for (const [a, b, p, q] of [[-w / 2 - t, w / 2 + t, h / 2, h / 2 + t], [-w / 2 - t, w / 2 + t, -h / 2 - t, -h / 2], [-w / 2 - t, -w / 2, -h / 2, h / 2], [w / 2, w / 2 + t, -h / 2, h / 2]]) { const d0 = Math.min(0, s * g), d1 = Math.max(0, s * g); along ? box(x + d0, y + p, z + a, x + d1, y + q, z + b, { m: 'wood', c: C.oak, ghost: 1 }) : box(x + a, y + p, z + d0, x + b, y + q, z + d1, { m: 'wood', c: C.oak, ghost: 1 }); } };
  const disc = (x, y, z, r) => patches.push({ m: 'glow', c: 0xffe3b0, seg: [20, 1], tex: [2, 2], f: (u, v) => [x + Math.cos(u * TAU) * r * (1 - v), y, z + Math.sin(u * TAU) * r * (1 - v)], uv: () => [0, 0] }, { m: 'glow', c: 0xffd594, seg: [20, 1], tex: [2, 2], f: (u, v) => [x + Math.cos(u * TAU) * r, y + v * .07, z - Math.sin(u * TAU) * r], uv: () => [0, 0] });
  const rug = (x, z, w, q, r, y, c) => patch('rug', c, [1, 32], [w, q], 7, (u, v) => { const t = (.5 - v) * q, k = Math.max(0, Math.abs(t) - (q / 2 - r)), half = w / 2 - r + Math.sqrt(Math.max(0, r * r - k * k)); return [x + (u - .5) * 2 * half, y, z + t]; }, (u, v) => { const t = (.5 - v) * q, k = Math.max(0, Math.abs(t) - (q / 2 - r)); return [(u - .5) * 2 * (w / 2 - r + Math.sqrt(Math.max(0, r * r - k * k))), t]; });

  const { x0, x1, z0, z1, h: H, wall: W } = SHOP, X0 = x0 - W, X1 = x1 + W, Z0 = z0 - W, Z1 = z1 + W, ROOF = H + .2, MX = (x0 + x1) / 2, winF = [[.35, 1.45, .8, 1.95], [5.15, 6.25, .8, 1.95]], winE = [-28.1, -26.8, 1.05, 2.05];
  // ---- walls, built round their openings
  function wall(axis, a0, a1, p0, p1, holes, inner) {
    const put = (a, b, y0, y1) => { if (b - a < .01 || y1 - y0 < .01) return; const out = { e: 'w', w: 'e', n: 's', s: 'n' }[inner], o = { m: 'plaster', c: C.white, d: 5, skip: axis === 'x' ? 'ew' : 'ns', shade: true, face: { [out]: { d: inner === 's' ? 5 : 2, c: 0xf3e7d2 } } }, e = .001; if (y0 <= 0) o.skip += 'b'; if (y1 >= H) o.skip += 't'; axis === 'x' ? box(a - e, y0, p0, b + e, y1, p1, o) : box(p0, y0, a - e, p1, y1, b + e, o); };
    let at = a0; for (const [a, b, s, t] of holes) { put(at, a, -.5, H); put(a, b, -.5, s); put(a, b, t, H); at = b; for (const [q, k] of [[a, 1], [b, -1]]) axis === 'x' ? rect('plaster', C.white, [q, s, k > 0 ? p1 : p0], [0, 0, -k * (p1 - p0)], [0, t - s, 0], 5, (u, v) => [u * .3, v]) : rect('plaster', C.white, [k > 0 ? p0 : p1, s, q], [k * (p1 - p0), 0, 0], [0, t - s, 0], 5, (u, v) => [u * .3, v]); } put(at, a1, -.5, H);
  }
  wall('x', X0, X1, Z0, z0, [], 'n'); wall('x', X0, X1, z1, Z1, [winF[0], [DOOR.x0, DOOR.x1, -.5, DOOR.h], winF[1]], 's'); wall('z', z0, z1, X0, x0, [], 'e'); wall('z', z0, z1, x1, X1, [winE], 'w');
  for (const [a, b] of [[Z0, z0], [z1, Z1]]) { rect('plaster', 0xf3e7d2, [X1, -.5, b], [0, 0, a - b], [0, H + .5, 0], 2.5, (u, v) => [b - W * u, v * 3 - .5]); rect('plaster', 0xf3e7d2, [X0, -.5, a], [0, 0, b - a], [0, H + .5, 0], 2.5, (u, v) => [a + W * u, v * 3 - .5]); }
  // ---- floor, step, ceiling with a skylight, and roof
  rect('floor', 0xffffff, [x0, 0, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], 7, (u, v) => [x0 + (x1 - x0) * u, z1 + (z0 - z1) * v]); rect('floor', 0xe9d8bd, [DOOR.x0, 0, Z1], [DOOR.x1 - DOOR.x0, 0, 0], [0, 0, -W], 6, (u, v) => [DOOR.x0 + 2.8 * u, Z1 - W * v]); solid(X0, -.5, Z0, X1, 0, Z1, false, 'floor');
  box(DOOR.x0 - .7, -.5, Z1, DOOR.x1 + .7, 0, Z1 + 1.1, { m: 'floor', c: 0xe9d8bd, skip: 'bs', d: 4 });
  const over = .3, lid = (a, b, c, d, skip) => box(a, H, c, b, ROOF, d, { m: 'ceil', c: C.white, d: 5, skip, shade: true, face: { t: { m: 'paint', c: C.roof, d: 1.5 } } }); lid(X0 - over, SKY.x0, Z0 - over, Z1 + over, ''); lid(SKY.x1, X1 + over, Z0 - over, Z1 + over, ''); lid(SKY.x0, SKY.x1, Z0 - over, SKY.z0, 'ew'); lid(SKY.x0, SKY.x1, SKY.z1, Z1 + over, 'ew');
  for (const [a, b, c, d] of [[X0 - over, X1 + over, Z0 - over - .06, Z0 - over], [X0 - over, X1 + over, Z1 + over, Z1 + over + .06], [X0 - over - .06, X0 - over, Z0 - over - .06, Z1 + over + .06], [X1 + over, X1 + over + .06, Z0 - over - .06, Z1 + over + .06]]) box(a, H - .06, c, b, ROOF + .1, d, { c: C.terra, d: 1.5 });
  for (const x of [SKY.x0 + .63, SKY.x0 + 1.27]) box(x - .025, H + .05, SKY.z0, x + .025, H + .12, SKY.z1, { c: C.brass, ghost: 1 }); box(SKY.x0, H + .05, -29.525, SKY.x1, H + .12, -29.475, { c: C.brass, ghost: 1 }); glass.push([[SKY.x0, H + .15, SKY.z0], [SKY.x1 - SKY.x0, 0, 0], [0, 0, SKY.z1 - SKY.z0]]); solid(SKY.x0, H + .04, SKY.z0, SKY.x1, ROOF, SKY.z1, false, 'metal');
  for (const [a, b, c, d] of [[SKY.x0 - .09, SKY.x1 + .09, SKY.z0 - .09, SKY.z0], [SKY.x0 - .09, SKY.x1 + .09, SKY.z1, SKY.z1 + .09], [SKY.x0 - .09, SKY.x0, SKY.z0, SKY.z1], [SKY.x1, SKY.x1 + .09, SKY.z0, SKY.z1]]) box(a, H - .06, c, b, H, d, { m: 'wood', c: C.oak, skip: 't', ghost: 1 });
  // ---- windows and the doorway
  const win = (p, [a, b, s, t], along) => { const bar = (a0, a1, y0, y1, k) => along === 'z' ? box(p - k / 2, y0, a0, p + k / 2, y1, a1, { m: 'wood', c: C.oak, ghost: 1, d: 4 }) : box(a0, y0, p - k / 2, a1, y1, p + k / 2, { m: 'wood', c: C.oak, ghost: 1, d: 4 }), q = .055; bar(a, b, s, s + q, .11); bar(a, b, t - q, t, .11); bar(a, a + q, s + q, t - q, .11); bar(b - q, b, s + q, t - q, .11); bar((a + b) / 2 - .018, (a + b) / 2 + .018, s + q, t - q, .045); bar(a + q, b - q, t - .4, t - .365, .045); if (along === 'z') { glass.push([[p, s, a], [0, 0, b - a], [0, t - s, 0]]); solid(p - .1, s, a, p + .1, t, b); box(x1 - .12, s - .08, a - .08, x1 + .08, s + .012, b + .08, { m: 'wood', c: C.oak, skip: 'e' }); } else { glass.push([[a, s, p], [b - a, 0, 0], [0, t - s, 0]]); solid(a, s, p - .1, b, t, p + .1); box(a - .08, s - .08, z1 - .12, b + .08, s + .012, z1 + .08, { m: 'wood', c: C.oak, skip: 'n' }); } };
  for (const w of winF) win(z1 + W / 2, w, 'x'); win(x1 + W / 2, winE, 'z');
  for (const x of [DOOR.x0 - .14, DOOR.x1 - .015]) box(x, 0, z1 - .05, x + .155, DOOR.h - .015, Z1 + .05, { c: C.terra, skip: 'bt' }); box(DOOR.x0 - .14, DOOR.h - .015, z1 - .05, DOOR.x1 + .14, DOOR.h + .14, Z1 + .05, { c: C.terra });
  // ---- tile, stripe and skirting along the walls
  const dado = (to, p, a, b) => { for (const [y0, y1, t, m, c, skip] of [[.12, .72, .02, 'tile', C.cream, 'tb'], [.72, .775, .032, 'paint', C.terra, ''], [0, .12, .032, 'paint', C.brown, 'b']]) { const o = { m, c, ghost: 1, d: 5 }, s = skip + { e: 'w', w: 'e', n: 's', s: 'n' }[to]; if (to === 'e') box(p, y0, a, p + t, y1, b, { ...o, skip: s }); if (to === 'w') box(p - t, y0, a, p, y1, b, { ...o, skip: s }); if (to === 'n') box(a, y0, p, b, y1, p + t, { ...o, skip: s }); if (to === 's') box(a, y0, p - t, b, y1, p, { ...o, skip: s }); } };
  dado('n', z0, x0, x1); dado('s', z1, x0, DOOR.x0 - .14); dado('s', z1, DOOR.x1 + .14, x1); dado('e', x0, z0, z1); dado('w', x1, z0, z1);
  // ---- beams, pipes and lamps
  for (const x of [1.3, 5.3]) box(x - .08, H - .16, z0, x + .08, H, z1, { m: 'wood', c: C.oak, skip: 'tns', ghost: 1 }); for (const [a, b] of [[x0, 1.22], [1.38, 5.22], [5.38, x1]]) box(a, H - .16, -27.68, b, H, -27.52, { m: 'wood', c: C.oak, skip: 'tew', ghost: 1 });
  for (const [y, z, r, c] of [[H - .24, z0 + .1, .045, C.terra], [H - .36, z0 + .08, .032, C.brass]]) { pipe([x0, y, z], [x1, y, z], r, c); for (let x = .4; x < x1; x += 1.45) pipe([x, y, z], [x + .06, y, z], r + .014, C.brown); }
  for (const [x, z] of [[.6, -29.3], [6, -29.3], [2.6, -26.8], [4, -26.8]]) { soft(x, H - .06, z, .56, .06, .56, { r: .28, b: .02, c: C.brass, ghost: 1, k: 6 }); disc(x, H - .13, z, .22); lamps.push({ x, y: H - .15, z, r: .22, power: .5 }); }
  for (const x of [DOOR.x0 - .45, DOOR.x1 + .45]) { soft(x, H - .05, Z1 + .16, .26, .05, .26, { r: .13, b: .01, c: C.brass, ghost: 1 }); lamps.push({ x, y: H - .08, z: Z1 + .16, r: .1, power: .16 }); }
  // ---- the signs outside and over the door
  box(MX - 1.75, ROOF + .02, Z1 + .02, MX + 1.75, ROOF + .76, Z1 + .16, { c: C.brown }); pic('name', 'n', MX, ROOF + .39, Z1 + .172, 3.3, .6875); hang('out', 's', MX, DOOR.h + .25, z1, .92, .2);
  // ---- the two machines with the screens, each with its sign
  for (const k of ['shop', 'closet']) { const b = BOARDS[k], l = b.x - .62, r = b.x + .62; box(l, 0, z0, r, 1.06, b.z - .012, { c: 0xe5d6b8, skip: 'sb', ghost: 1 }); box(l, 0, b.z - .012, r, .1, b.z, { c: C.brown, ghost: 1 }); box(l, .985, b.z - .012, r, 1.06, b.z, { c: C.terra, ghost: 1 }); solid(l, 0, z0, r, 1.06, b.z, false, 'paint', { touch: true }); box(b.x - .56, 1.15, z0, b.x + .56, 1.47, z0 + .06, { c: C.brown, skip: 's', ghost: 1 }); pic(k, 'n', b.x, 1.31, z0 + .072, 1.06, .265); }
  // ---- the hat shelf, and the counter along the right wall
  { const y = SHELF.y - SHOP.y; box(x0, y - .05, z0, x1, y, z0 + .4, { m: 'wood', c: C.oak, skip: 'ews' }); pic('hats', 'n', MX, y - .075, z0 + .412, x1 - x0 - .04, .17); for (let x = .6; x < x1; x += 1.8) box(x, y - .24, z0 + .02, x + .05, y - .05, z0 + .3, { c: C.brass, skip: 'ts', ghost: 1 }); }
  { const t = SHELF.side - SHOP.y, a = -30.6, b = -28.3; box(x1 - .5, 0, a, x1, t - .05, b, { c: 0xe5d6b8, skip: 'eb', face: { t: { d: 1 } } }); box(x1 - .56, t - .05, a - .04, x1, t, b + .04, { m: 'wood', c: C.oak, skip: 'e' }); pic('side', 'w', x1 - .512, t - .17, (a + b) / 2, b - a - .04, .15); for (const z of [-30.03, -29.45, -28.87]) box(x1 - .508, .1, z - .008, x1 - .5, .5, z + .008, { c: C.brown, ghost: 1, skip: 'eb' }); box(x1 - .51, 0, a, x1 - .5, .08, b, { c: C.brown, ghost: 1, skip: 'eb' }); }
  hang('daily', 'w', x1, 1.62, -29.0, .66, .88); hang('skins', 'w', x1, 1.62, -30.1, .66, .88);
  // ---- the bundles board, with a sofa under it
  hang('bundles', 'e', x0, 1.6, -28.7, 2.95, 1.24);
  { const x = x0 + .46, z = -28.7, long = 2.1, at = (a, y, b, w, h, d, o) => soft(x + b, y, z + a, d, h, w, { c: C.mustard, sound: 'rug', ...o }); at(0, .06, 0, long, .2, .82, { b: .03, ghost: 1 }); at(0, .06, -.32, long, .6, .18, { r: .08, b: .07 }); for (const e of [-1, 1]) at(e * (long / 2 - .1), .06, .02, .2, .46, .8, { r: .09, b: .08 }); for (const e of [-1, 1]) at(e * .425, .25, .08, .835, .16, .66, { r: .07, b: .06 }); solid(x - .41, 0, z - long / 2, x + .41, .41, z + long / 2, false, 'rug'); for (const e of [-1, 1]) for (const g of [-1, 1]) at(e * (long / 2 - .14), 0, g * .3, .06, .07, .06, { c: C.dark, r: .03, b: 0, ghost: 1, k: 2 }); }
  // ---- the turntable on its rug, and a painted line in from the door
  rug(DOLL.x, DOLL.z + .15, 2.5, 2.2, .4, .012, C.terra); rug(DOLL.x, DOLL.z + .15, 2.26, 1.96, .3, .017, 0xf0dcb6); soft(DOLL.x, 0, DOLL.z, .96, .13, .96, { r: .48, b: .03, c: C.brass, ghost: 1, k: 8 }); soft(DOLL.x, .13, DOLL.z, .82, .03, .82, { r: .41, b: .01, c: C.terra, ghost: 1, k: 8 }); posts.push({ x: DOLL.x, z: DOLL.z, r: .47, top: .16, wood: true, climbTo: 0 }, { x: DOLL.x, z: DOLL.z, r: .16, top: 1.05, climbTo: 0 });
  pic('coin', 't', MX, .005, -27.05, 1.35, 1.35); rect('paint', C.terra, [MX - .05, .003, -27.75], [.1, 0, 0], [0, 0, -.45], 7, (u, v) => [u, v]);
  // ---- plants
  const leaves = (x, y, z, s, n) => { for (let i = 0; i < n; i++) { const a = i * 2.39996 + x, tilt = .3 + .6 * i / n, L = s * (1.1 - .3 * i / n), w = s * .15, dx = Math.cos(a), dz = Math.sin(a), room = Math.min(1, ...(z < z1 ? [[x - x0, -dx], [x1 - x, dx], [z - z0, -dz], [z1 - z, dz]] : [[z - Z1, -dz]]).map(([q, d]) => d > .01 ? (q - .05) / d / (L * Math.sin(tilt) * 1.25) : 1)); patches.push({ m: 'leaf', c: i % 3 ? C.leaf : 0x6c9f3f, seg: [2, 5], tex: [2, 4], uv: (u, v) => [u, v], f: (u, v) => { const e = Math.sin(Math.PI * Math.pow(v, .7)) * w * (u - .5) * 2 * Math.min(1, room + .3), r = L * Math.sin(tilt) * (v + .25 * v * v) * room, h = L * (Math.cos(tilt) * v * 1.5 - .75 * tilt * v * v) + Math.abs(u - .5) * w * .7; return [x + dx * r - dz * e, y + h, z + dz * r + dx * e]; } }); } };
  const pot = (x, z, s, c) => { soft(x, 0, z, .46 * s, .42 * s, .46 * s, { r: .23 * s, b: .03, c }); soft(x, .385 * s, z, .52 * s, .07 * s, .52 * s, { r: .26 * s, b: .02, c, ghost: 1 }); leaves(x, .42 * s, z, .8 * s, 13); };
  pot(x0 + .36, z1 - .36, .95, C.terra); pot(x1 - .36, z1 - .36, .95, C.mustard); pot(DOOR.x0 - .42, Z1 + .42, .8, C.terra); pot(DOOR.x1 + .42, Z1 + .42, .8, C.terra);

  // lift everything to the shop's own height
  const Y = SHOP.y; for (const p of patches) { const f = p.f; p.f = (u, v) => { const q = f(u, v); q[1] += Y; return q; }; } for (const b of boxes) { b.y0 += Y; b.y1 += Y; } for (const p of posts) p.top += Y; for (const l of lamps) l.y += Y; for (const g of glass) g[0][1] += Y;
  return { patches, casts, boxes, posts, glass, lamps, size: pack(patches, LIGHT.width), range: LIGHT.range };
}
