// The facility, as plain data: every surface, where it can be touched, and where its baked light is stored.
// The game (facility.js) and the light baker (source/bake-facility.mjs) both read this, so they always agree.
// After changing anything here, run the baker again.
export const F = { x0: -9, x1: 9, z0: 23, z1: 36, h: 3.4, wall: .3 };         // the room, in metres
export const DOOR = { x0: -2.6, x1: .6, h: 2.7 }, SKY = { x0: -1.1, x1: 2.7, z0: 28.1, z1: 30.9 }; // the way out, and the skylight
export const PORCH = { x0: -3.6, x1: 1.6, z0: 20.6 };
export const MIRROR = { x0: 1.22, x1: 2.68, y0: .08, y1: 2.04, z: 23.03 };                    // the glass, on the wall beside the door
export const VENT = { x0: -7.15, x1: -5.95, h: 1.3, z: 38.1, door: 36.14, in: 36.2, room: { x0: -8.7, x1: -4.4, z1: 41.3, h: 2.5 } }; // the staff vent in the back wall: the duct's width and height, where the duct ends, its shutter, and the room behind it
export const MENU = { x: -6.55, y: .56, z: 41.005, w: .98, h: .7 };                              // the mod menu's screen, on the far wall of that room
export const KEYPAD = { x: -7.76, y: .56, z: 35.93, w: .8, h: .5 };                             // the passcode keypad's front, beside the vent
export const TAGS = { x: -8.66, y: .52, z: 39.6, w: .8, h: .7 };                                // the board where you pick your tag, on the room's side wall
export const BANS = { x: -5.4, y: .7, z: 38.145, w: .92, h: .79 };                                // the owner's ban menu, on the room's near wall beside the way in
export const inVent = (x, z, m = 0) => z > F.z1 + F.wall - m && (z < VENT.z ? x > VENT.x0 - m && x < VENT.x1 + m : x > VENT.room.x0 - m && x < VENT.room.x1 + m && z < VENT.room.z1 + m); // everything past the lobby's wall
export const SECTOR_DOOR = { z0: 28.2, z1: 30.8, h: 2.56, x: -9.15 };                            // the way into Sector B, in the west wall. sector.js moves it
export const CLOCK = { x: .8, y: 2.46, z: 35.96 }, REELS = [-3.8, -3.25].flatMap(x => [1.25, .883].map(y => ({ x, y, z: 35.4 }))); // moving parts, added by facility.js
export const LIGHT = { width: 1024, range: 4 };                                // light texture width, and the brightness that pure white stands for
export const inFacility = (x, z, m = 0) => x > F.x0 - F.wall - m && x < F.x1 + F.wall + m && z > F.z0 - F.wall - m && z < F.z1 + F.wall + m || x > PORCH.x0 - m && x < PORCH.x1 + m && z > PORCH.z0 - m && z <= F.z0 || inVent(x, z, m);
// pictures drawn into one texture: x, y, width, height in pixels
export const ART = { size: 2048, safe: [0, 0, 1024, 512], name: [1024, 0, 1024, 256], jungle: [1024, 256, 512, 128], terminal: [1536, 256, 512, 128], notice: [0, 512, 1024, 512], vend: [1536, 384, 384, 768], locker: [1536, 1152, 256, 512], reels: [1792, 1152, 256, 512], swing: [0, 1024, 384, 512], team: [384, 1024, 384, 512], floor: [768, 1024, 512, 512], clock: [1280, 1024, 256, 256], gauge: [1280, 1280, 256, 256], crate: [0, 1536, 256, 256], arrow: [256, 1536, 512, 128], mirror: [768, 1536, 512, 128], vent: [256, 1664, 512, 128], mods: [256, 1792, 512, 128], club: [768, 1664, 384, 384] };
export const C = { white: 0xfaf8f3, cream: 0xf0dfc0, terra: 0xc4613a, mustard: 0xd99f38, brown: 0x5a3a24, oak: 0xc08a54, dark: 0x3a2c22, brass: 0xb78d48, steel: 0xb9ae9c, leaf: 0x4f8a35, roof: 0x8a5a42 };

const FINE = 1.7; // how sharp the baked light is

export function plan() {
  const patches = [], boxes = [], posts = [], glass = [], lamps = [];
  const casts = [[-2.12, 0, 35.05, -1.72, .4, 35.75], [-.88, 0, 35.05, -.48, .4, 35.75], [-2.16, .4, 35, -.44, .46, 35.8], [-1.6, .46, 35.25, -.8, 1.2, 35.75], [-2, .46, 35.2, -1.77, 1.08, 35.7]]; // the desk and computer, which only shade the room
  const patch = (m, c, seg, len, d, f, uv) => patches.push({ m, c, seg, tex: len.map(l => Math.max(2, Math.min(256, Math.ceil(l * d * FINE) + 1))), f, uv });
  const rect = (m, c, o, U, V, d, uv, seg = [1, 1]) => patch(m, c, seg, [Math.hypot(...U), Math.hypot(...V)], d, (u, v) => [0, 1, 2].map(i => o[i] + U[i] * u + V[i] * v), uv);
  const plants = []; // grown last, once everything they must not poke through is in place
  const solid = (x0, y0, z0, x1, y1, z1, shade = false, m = 'wood') => boxes.push({ x0, y0, z0, x1, y1, z1, shade, sound: { steel: 'metal', paint: 'metal', plaster: 'wall', ceil: 'wall' }[m] || m }); // shade: also blocks real sunlight, sound: what a hand on it sounds like
  // A box. `skip` leaves out hidden faces, `face` gives one face another look, `ghost` can be walked through.
  function box(x0, y0, z0, x1, y1, z1, o = {}) {
    const { m = 'paint', c = C.white, d = 5, skip = '', face = {}, ghost } = o, w = x1 - x0, h = y1 - y0, q = z1 - z0, side = (k, ...a) => { if (skip.includes(k)) return; const s = face[k] || {}; rect(s.m || m, s.c ?? c, a[0], a[1], a[2], s.d || d, a[3]); };
    side('e', [x1, y0, z1], [0, 0, -q], [0, h, 0], (u, v) => [z1 - q * u, y0 + h * v]); side('w', [x0, y0, z0], [0, 0, q], [0, h, 0], (u, v) => [z0 + q * u, y0 + h * v]);
    side('n', [x0, y0, z1], [w, 0, 0], [0, h, 0], (u, v) => [x0 + w * u, y0 + h * v]); side('s', [x1, y0, z0], [-w, 0, 0], [0, h, 0], (u, v) => [x1 - w * u, y0 + h * v]);
    side('t', [x0, y1, z1], [w, 0, 0], [0, 0, -q], (u, v) => [x0 + w * u, z1 - q * v]); side('b', [x0, y0, z0], [w, 0, 0], [0, 0, q], (u, v) => [x0 + w * u, z0 + q * v]);
    if (!ghost) solid(x0, y0, z0, x1, y1, z1, o.shade, m);
  }
  // A soft block with round corners r and a round top edge b. With r at half the width it is a cylinder.
  function soft(x, y0, z, w, h, q, o = {}) {
    const { m = 'paint', c = C.white, d = 6, r = .08, b = .05, ghost, k = 4 } = o, flat = Math.min(w, q) / 2 - b, up = h - b, arc = b * Math.PI / 2, L = up + arc + flat;
    const at = (u, v) => {
      let s = v * L, y, i; if (s < up) { y = s; i = 0; } else if (s < up + arc) { const a = (s - up) / b; y = up + Math.sin(a) * b; i = b - Math.cos(a) * b; } else { y = h; i = Math.min(b + s - up - arc, Math.min(w, q) / 2); }
      const R = Math.max(0, r - i), A = w / 2 - i - R, B = q / 2 - i - R, t = (u % 1) * 4, n = Math.floor(t), e = t - n, a = e < .2 ? 0 : (e - .2) / .8, th = (n + a) * Math.PI / 2, sg = [[1, 1], [1, -1], [-1, -1], [-1, 1]], p = sg[n], pn = sg[(n + 1) % 4], g = Math.min(1, e / .2); // straight side, then a corner
      return [x + (p[0] + (pn[0] - p[0]) * g) * A + Math.cos(th) * R, y0 + y, z + (p[1] + (pn[1] - p[1]) * g) * B - Math.sin(th) * R];
    };
    const vs = [0, up / L, ...(b ? [.33, .67, 1].map(a => (up + arc * a) / L) : []), 1], n = vs.length - 1;
    patches.push({ m, c, cloth: o.sound === 'rug' && c !== C.dark, seg: [4 * (k + 1), n], vs, tex: [Math.max(9, Math.min(120, Math.ceil(2 * (w + q) * d * FINE))), Math.max(6, Math.ceil(L * d * FINE) + 3)], f: at, uv: (u, v) => [u * 2 * (w + q), v * L] });
    if (!ghost) solid(x - w / 2, y0, z - q / 2, x + w / 2, y0 + h, z + q / 2, false, o.sound || (m === 'paint' ? 'wall' : m));
  }
  function pipe(a, b, r, c = C.terra, m = 'paint') {
    const D = b.map((v, i) => v - a[i]), L = Math.hypot(...D), t = D.map(v => v / L), p = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let n = cr(t, p); const ln = Math.hypot(...n); n = n.map(v => v / ln); const q = cr(t, n);
    patch(m, c, [8, 1], [Math.max(1, r * 6.3), L], 4, (u, v) => a.map((s, i) => s + D[i] * v + (n[i] * Math.cos(u * 6.28318) + q[i] * Math.sin(u * 6.28318)) * r), (u, v) => [u, v * L]);
  }
  // A picture on a wall. `to` is the way it faces.
  function pic(name, to, x, y, z, w, h, c = 0xcbb79a) {
    const k = ART[name], S = ART.size, uv = (u, v) => [(k[0] + 1 + (k[2] - 2) * u) / S, 1 - (k[1] + 1 + (k[3] - 2) * (1 - v)) / S], U = { e: [0, 0, -w], w: [0, 0, w], n: [w, 0, 0], s: [-w, 0, 0], t: [w, 0, 0] }[to], V = to === 't' ? [0, 0, -h] : [0, h, 0];
    rect('art', c, [x - U[0] / 2 - V[0] / 2, y - U[1] / 2 - V[1] / 2, z - U[2] / 2 - V[2] / 2], U, V, 6, uv);
  }
  const frame = (to, x, y, z, w, h, c = C.oak) => { const t = .05, g = .035, along = to === 'e' || to === 'w', s = to === 'e' || to === 'n' ? 1 : -1; for (const [a, b, p, q] of [[-w / 2 - t, w / 2 + t, h / 2, h / 2 + t], [-w / 2 - t, w / 2 + t, -h / 2 - t, -h / 2], [-w / 2 - t, -w / 2, -h / 2, h / 2], [w / 2, w / 2 + t, -h / 2, h / 2]]) { const d0 = Math.min(0, s * g), d1 = Math.max(0, s * g); along ? box(x + d0, y + p, z + a, x + d1, y + q, z + b, { m: 'wood', c, ghost: 1 }) : box(x + a, y + p, z + d0, x + b, y + q, z + d1, { m: 'wood', c, ghost: 1 }); } };
  const hang = (name, to, x, y, z, w, h) => { const s = { e: [.012, 0], w: [-.012, 0], n: [0, .012], s: [0, -.012] }[to]; pic(name, to, x + s[0], y, z + s[1], w, h); frame(to, x, y, z, w, h); };

  const { x0, x1, z0, z1, h: H, wall: W } = F, X0 = x0 - W, X1 = x1 + W, Z0 = z0 - W, Z1 = z1 + W, ROOF = H + .3;
  // ---- walls, built round their openings. holes: [from, to, sill, head]
  const winE = [[24.6, 27, 1, 2.6], [32, 34.4, 1, 2.6], [28.3, 30.7, 1, 2.6]].sort((a, b) => a[0] - b[0]), winS = [3.2, 7.4, 1, 2.6];
  function wall(axis, a0, a1, p0, p1, holes, inner) {
    const put = (a, b, y0, y1) => { if (b - a < .01 || y1 - y0 < .01) return; const o = { m: 'plaster', c: C.white, d: 5, skip: axis === 'x' ? 'tbew' : 'tbns', face: {}, shade: true }; const out = { e: 'w', w: 'e', n: 's', s: 'n' }[inner]; o.face[out] = { d: inner === 'n' ? 5 : 2.5, m: 'plaster', c: 0xf3e7d2 }; if (y0 > 0) o.skip = o.skip.replace('b', ''); if (y1 < H) o.skip = o.skip.replace('t', ''); const e = .001; axis === 'x' ? box(a - e, y0, p0, b + e, y1, p1, o) : box(p0, y0, a - e, p1, y1, b + e, o); }; // pieces overlap a hair so no light shows between them
    let at = a0; for (const [a, b, s, t] of holes) { put(at, a, -.6, H); put(a, b, -.6, s); put(a, b, t, H); at = b; for (const [q, k] of [[a, 1], [b, -1]]) axis === 'x' ? rect('plaster', C.white, [q, s, k > 0 ? p1 : p0], [0, 0, -k * (p1 - p0)], [0, t - s, 0], 5, (u, v) => [u * .3, v]) : rect('plaster', C.white, [k > 0 ? p0 : p1, s, q], [k * (p1 - p0), 0, 0], [0, t - s, 0], 5, (u, v) => [u * .3, v]); } put(at, a1, -.6, H);
  }
  wall('x', X0, X1, Z0, z0, [[DOOR.x0, DOOR.x1, -.6, DOOR.h], winS], 'n'); wall('x', X0, X1, z1, Z1, [[VENT.x0, VENT.x1, -.6, VENT.h]], 's'); wall('z', z0, z1, X0, x0, [[SECTOR_DOOR.z0, SECTOR_DOOR.z1, -.6, SECTOR_DOOR.h]], 'e'); wall('z', z0, z1, x1, X1, winE, 'w');
  for (const [a, b] of [[Z0, z0], [z1, Z1]]) { rect('plaster', 0xf3e7d2, [X1, -.6, b], [0, 0, a - b], [0, H + .6, 0], 2.5, (u, v) => [b - W * u, v * 4 - .6]); rect('plaster', 0xf3e7d2, [X0, -.6, a], [0, 0, b - a], [0, H + .6, 0], 2.5, (u, v) => [a + W * u, v * 4 - .6]); } // outside corners
  // ---- floor, ceiling and roof
  rect('floor', 0xffffff, [x0, 0, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], 7, (u, v) => [x0 + (x1 - x0) * u, z1 + (z0 - z1) * v]);
  box(PORCH.x0, -.6, PORCH.z0, PORCH.x1, 0, Z0, { m: 'floor', c: 0xe9d8bd, skip: 'bn', d: 4, ghost: 1 }); rect('floor', 0xe9d8bd, [DOOR.x0, 0, z0], [DOOR.x1 - DOOR.x0, 0, 0], [0, 0, -W], 6, (u, v) => [DOOR.x0 + 3.2 * u, z0 - W * v]);
  const over = .45, lid = (a, b, c, d, skip) => box(a, H, c, b, ROOF, d, { m: 'ceil', c: C.white, d: 5, skip, shade: true, face: { t: { m: 'paint', c: C.roof, d: 1.5 } } });
  lid(X0 - over, SKY.x0, Z0 - over, Z1 + over, ''); lid(SKY.x1, X1 + over, Z0 - over, Z1 + over, ''); lid(SKY.x0, SKY.x1, Z0 - over, SKY.z0, 'ew'); lid(SKY.x0, SKY.x1, SKY.z1, Z1 + over, 'ew');
  for (const [a, b, c, d] of [[X0 - over, X1 + over, Z0 - over - .06, Z0 - over], [X0 - over, X1 + over, Z1 + over, Z1 + over + .06], [X0 - over - .06, X0 - over, Z0 - over - .06, Z1 + over + .06], [X1 + over, X1 + over + .06, Z0 - over - .06, Z1 + over + .06]]) box(a, H - .06, c, b, ROOF + .14, d, { c: C.terra, d: 1.5 }); // roof edge
  // skylight: curb, bars, glass
  for (let i = 1; i < 4; i++) { const x = SKY.x0 + (SKY.x1 - SKY.x0) * i / 4; box(x - .03, H + .08, SKY.z0, x + .03, H + .16, SKY.z1, { c: C.brass, ghost: 1 }); } box(SKY.x0, H + .08, 29.47, SKY.x1, H + .16, 29.53, { c: C.brass, ghost: 1 });
  glass.push([[SKY.x0, H + .2, SKY.z0], [SKY.x1 - SKY.x0, 0, 0], [0, 0, SKY.z1 - SKY.z0]]); solid(SKY.x0, H + .06, SKY.z0, SKY.x1, ROOF, SKY.z1);
  for (const [a, b, c, d] of [[SKY.x0 - .1, SKY.x1 + .1, SKY.z0 - .1, SKY.z0], [SKY.x0 - .1, SKY.x1 + .1, SKY.z1, SKY.z1 + .1], [SKY.x0 - .1, SKY.x0, SKY.z0, SKY.z1], [SKY.x1, SKY.x1 + .1, SKY.z0, SKY.z1]]) box(a, H - .07, c, b, H, d, { m: 'wood', c: C.oak, skip: 't', ghost: 1 });
  // windows: frame, bars, sill
  const T = .06, win = (p, a, b, s, t, along) => { // p is the middle of the wall
    const bar = (a0, a1, y0, y1, k = T) => along === 'z' ? box(p - k / 2, y0, a0, p + k / 2, y1, a1, { m: 'wood', c: C.oak, ghost: 1, d: 4 }) : box(a0, y0, p - k / 2, a1, y1, p + k / 2, { m: 'wood', c: C.oak, ghost: 1, d: 4 });
    bar(a, b, s, s + T, .12); bar(a, b, t - T, t, .12); bar(a, a + T, s + T, t - T, .12); bar(b - T, b, s + T, t - T, .12); const n = Math.round((b - a) / .85); for (let i = 1; i < n; i++) { const c = a + (b - a) * i / n; bar(c - .02, c + .02, s + T, t - T, .05); } bar(a + T, b - T, t - .55, t - .51, .05);
    if (along === 'z') { glass.push([[p, s, a], [0, 0, b - a], [0, t - s, 0]]); solid(p - .1, s, a, p + .15, t, b); box(x1 - .14, s - .1, a - .1, x1 + .1, s + .012, b + .1, { m: 'wood', c: C.oak, skip: 'e' }); } else { glass.push([[a, s, p], [b - a, 0, 0], [0, t - s, 0]]); solid(a, s, p - .15, b, t, p + .1); box(a - .1, s - .1, z0 - .1, b + .1, s + .012, z0 + .14, { m: 'wood', c: C.oak, skip: 's' }); }
  };
  for (const [a, b, s, t] of winE) win(x1 + W / 2, a, b, s, t, 'z'); win(z0 - W / 2, winS[0], winS[1], winS[2], winS[3], 'x');
  // ---- glazed tile along the bottom of the walls, a terracotta stripe and a skirting board
  const dado = (to, p, a, b) => { for (const [y0, y1, t, m, c, skip] of [[.14, .84, .02, 'tile', C.cream, 'tb'], [.84, .9, .032, 'paint', C.terra, ''], [0, .14, .032, 'paint', C.brown, 'b']]) { const o = { m, c, ghost: 1, skip, d: 5 }; if (to === 'e') box(p, y0, a, p + t, y1, b, { ...o, skip: skip + 'w' }); if (to === 'w') box(p - t, y0, a, p, y1, b, { ...o, skip: skip + 'e' }); if (to === 'n') box(a, y0, p, b, y1, p + t, { ...o, skip: skip + 's' }); if (to === 's') box(a, y0, p - t, b, y1, p, { ...o, skip: skip + 'n' }); } };
  dado('n', z0, x0, DOOR.x0 - .16); dado('n', z0, DOOR.x1 + .16, MIRROR.x0 - .08); dado('n', z0, MIRROR.x1 + .08, x1); dado('s', z1, x0, VENT.x0 - .08); dado('s', z1, VENT.x1 + .08, x1); dado('e', x0, z0, 28.04); dado('e', x0, 30.96, z1); dado('w', x1, z0, z1);
  // ---- columns and beams
  for (const x of [-4, 5.6]) for (const z of [26.6, 32.4]) { soft(x, 0, z, .56, .9, .56, { r: .28, b: .03, c: C.mustard, ghost: 1, k: 8 }); soft(x, .9, z, .5, H - .9, .5, { r: .25, b: 0, m: 'plaster', c: C.white, ghost: 1, k: 8 }); soft(x, H - .34, z, .62, .12, .62, { r: .31, b: .02, c: C.brass, ghost: 1, k: 8 }); posts.push({ x, z, r: .27, top: ROOF, climbTo: 2 }); }
  for (const z of [26.6, 32.4]) box(x0, H - .22, z - .1, x1, H, z + .1, { m: 'wood', c: C.oak, skip: 'tew' });
  for (const x of [-4, 5.6]) for (const [a, b] of [[z0, 26.5], [26.7, 32.3], [32.5, z1]]) box(x - .1, H - .22, a, x + .1, H, b, { m: 'wood', c: C.oak, skip: 'tns' });
  // ---- lamps: round enamel drums with a warm glass
  for (const x of [-6.5, .8, 7.3]) for (const z of [24.8, 29.5, 34.2]) { if (x === .8 && z === 29.5) continue; soft(x, H - .07, z, .74, .07, .74, { r: .37, b: .02, c: C.brass, ghost: 1, k: 6 }); patches.push(disc(x, H - .15, z, .3)); pipeRing(x, H - .15, z); lamps.push({ x, y: H - .17, z, r: .3, power: 1 }); }
  for (const x of [-4.9, 1.9]) { soft(x, H - .05, Z0 - .24, .36, .05, .36, { r: .18, b: .01, c: C.brass, ghost: 1 }); patches.push(disc(x, H - .055, Z0 - .24, .15)); lamps.push({ x, y: H - .08, z: Z0 - .24, r: .14, power: .26 }); } // under the eaves
  function disc(x, y, z, r) { return { m: 'glow', c: 0xffe3b0, seg: [20, 1], tex: [2, 2], f: (u, v) => [x + Math.cos(u * 6.28318) * r * (1 - v), y, z + Math.sin(u * 6.28318) * r * (1 - v)], uv: () => [0, 0] }; }
  function pipeRing(x, y, z) { patches.push({ m: 'glow', c: 0xffd594, seg: [20, 1], tex: [2, 2], f: (u, v) => [x + Math.cos(u * 6.28318) * .3, y + v * .08, z - Math.sin(u * 6.28318) * .3], uv: () => [0, 0] }); }
  // ---- the way out to the jungle
  const dx = DOOR.x0, dX = DOOR.x1; for (const x of [dx - .16, dX - .015]) box(x, 0, Z0 - .05, x + .175, DOOR.h - .015, z0 + .05, { c: C.terra, skip: 'bt' }); box(dx - .16, DOOR.h - .015, Z0 - .05, dX + .16, DOOR.h + .16, z0 + .05, { c: C.terra });
  pic('jungle', 'n', (dx + dX) / 2, 3.02, z0 + .012, 1.24, .31); pic('name', 's', (dx + dX) / 2, 3.13, Z0 - .53 - .02, 2.3, .52); box((dx + dX) / 2 - 1.2, 2.84, Z0 - .54, (dx + dX) / 2 + 1.2, 3.42, Z0 - .5, { c: C.brown, ghost: 1 }); // porch sign
  for (const x of [PORCH.x0 + .2, PORCH.x1 - .2]) soft(x, 0, PORCH.z0 + .3, .34, .5, .34, { r: .17, b: .04, c: C.terra }), plant(x, .46, PORCH.z0 + .3, .5, 9, .17);
  pic('floor', 't', (dx + dX) / 2, .004, 25, 1.9, 1.9);
  // painted guide line from the computer to the door
  const line = (a, b, c, d, y = .003) => rect('paint', C.terra, [a, y, d], [b - a, 0, 0], [0, 0, c - d], 7, (u, v) => [u, v]); line(-2.12, -2, 26.1, 33.9); line(-2.12, -1, 33.9, 34.02); line(-2.12, -.94, 25.98, 26.1);
  // ---- plants
  function plant(x, y, z, s, n = 11, rim = 0) { plants.push([x, y, z, s, n, rim]); }
  function grow([x, y, z, s, n, rim]) {
    const free = f => { for (let i = 0; i <= 2; i++) for (let j = 1; j <= 12; j++) { const q = f(i / 2, j / 12); if (Math.hypot(q[0] - x, q[2] - z) < rim + .012 && q[1] < y + .035) return false; for (const b of boxes) if (q[0] > b.x0 - .02 && q[0] < b.x1 + .02 && q[1] > b.y0 - .02 && q[1] < b.y1 + .02 && q[2] > b.z0 - .02 && q[2] < b.z1 + .02 && !(Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z) < .02)) return false; } return true; };
    for (let i = 0; i < n; i++) {
      const tilt = .35 + .75 * (i / n), leaf = (a, k) => { const L = k * s * (1.15 - .35 * (i / n)), w = s * .15, dx = Math.cos(a), dz = Math.sin(a); return (u, v) => { const e = Math.sin(Math.PI * Math.pow(v, .7)) * w * (u - .5) * 2, r = L * Math.sin(tilt) * (v + .25 * v * v), h = L * (Math.cos(tilt) * v * 1.5 - .75 * tilt * v * v) + Math.abs(u - .5) * w * .7; return [x + dx * r - dz * e, y + h, z + dz * r + dx * e]; }; };
      let f = null; for (const k of [1, .85, .7, .55, .42]) { for (const t of [0, .2, -.2, .4, -.4, .6, -.6]) { const g = leaf(i * 2.39996 + x + t, k); if (free(g)) { f = g; break; } } if (f) break; } if (!f) continue; // turn or shorten a leaf until it has room
      patches.push({ m: 'leaf', c: i % 3 ? C.leaf : 0x6c9f3f, seg: [2, 5], tex: [2, 4], f, uv: (u, v) => [u, v] });
    }
  }
  const pot = (x, z, s = 1, c = C.terra) => { soft(x, 0, z, .46 * s, .42 * s, .46 * s, { r: .23 * s, b: .03, c }); soft(x, .385 * s, z, .52 * s, .07 * s, .52 * s, { r: .26 * s, b: .02, c, ghost: 1 }); plant(x, .42 * s, z, .85 * s, 14, .26 * s); };
  pot(-4.85, 35.3, 1.1); pot(8.45, 24.2, 1.1, C.mustard); pot(-8.35, 31.75, .9); pot(4, 27.5, .8, C.cream); pot(-3.55, 23.6, 1, C.mustard);
  // ---- lounge under the skylight
  const rug = (x, z, w, q, r, y, c) => patch('rug', c, [1, 40], [w, q], 7, (u, v) => { const t = (.5 - v) * q, k = Math.max(0, Math.abs(t) - (q / 2 - r)), half = w / 2 - r + Math.sqrt(Math.max(0, r * r - k * k)); return [x + (u - .5) * 2 * half, y, z + t]; }, (u, v) => { const t = (.5 - v) * q, k = Math.max(0, Math.abs(t) - (q / 2 - r)); return [(u - .5) * 2 * (w / 2 - r + Math.sqrt(Math.max(0, r * r - k * k))), t]; });
  rug(.8, 29.45, 4.9, 3.7, .5, .012, C.terra); rug(.8, 29.45, 4.5, 3.3, .36, .017, 0xecd2a4); rug(.8, 29.45, 4.2, 3, .28, .021, C.mustard); rug(.8, 29.45, 4.08, 2.88, .24, .025, 0xf0dcb6);
  function sofa(x, z, long, c, to) { // `to` is the way it faces: s or w
    const s = to === 's', at = (a, y, b, w, h, d, o) => s ? soft(x + a, y, z - b, w, h, d, { c, sound: 'rug', ...o }) : soft(x - b, y, z + a, d, h, w, { c, sound: 'rug', ...o });
    at(0, .06, 0, long, .2, .86, { b: .03, ghost: 1 }); at(0, .06, -.34, long, .68, .2, { r: .09, b: .08 }); for (const e of [-1, 1]) at(e * (long / 2 - .1), .06, .02, .2, .5, .84, { r: .09, b: .08 }); const n = Math.round((long - .4) / .8), w = (long - .4) / n; for (let i = 0; i < n; i++) at(-long / 2 + .2 + w * (i + .5), .25, .09, w - .015, .17, .68, { r: .07, b: .06 }); s ? solid(x - long / 2, 0, z - .43, x + long / 2, .42, z + .43, false, 'rug') : solid(x - .43, 0, z - long / 2, x + .43, .42, z + long / 2, false, 'rug');
    for (const e of [-1, 1]) for (const g of [-1, 1]) at(e * (long / 2 - .14), 0, g * .32, .06, .07, .06, { c: C.dark, r: .03, b: 0, ghost: 1, k: 2 });
  }
  sofa(.8, 31.05, 2.5, C.terra, 's'); sofa(3.05, 29.3, 1.8, C.mustard, 'w');
  soft(.8, .3, 29.35, 1.15, .06, .95, { r: .4, b: .02, m: 'wood', c: C.oak }); soft(.8, .02, 29.35, .3, .29, .3, { r: .15, b: 0, c: C.dark }); soft(1.1, .36, 29.5, .09, .1, .09, { r: .045, b: .01, c: C.cream, ghost: 1 }); box(.45, .36, 29.15, .73, .39, 29.36, { c: C.terra, ghost: 1 }); box(.48, .39, 29.17, .74, .415, 29.35, { c: C.cream, ghost: 1 });
  // ---- beside the computer: a tape cabinet, dials and the sign over the desk
  box(-4.1, 0, 35.42, -2.95, 1.86, z1, { c: 0xe5d6b8, skip: 'nb' }); for (const x of [-3.8, -3.25]) pic('reels', 's', x, 1, 35.408, .5, 1); box(-4.1, 1.62, 35.4, -2.95, 1.72, 35.42, { c: C.terra, ghost: 1 }); box(-4.1, 0, 35.4, -2.95, .1, 35.42, { c: C.brown, ghost: 1 });
  box(-2.25, 1.78, z1 - .06, -.35, 2.3, z1, { c: C.brown, skip: 'n', ghost: 1 }); pic('terminal', 's', -1.3, 2.04, z1 - .072, 1.8, .45);
  box(-.2, 1.2, z1 - .08, 1, 1.72, z1, { c: 0xdccaa8, skip: 'n', ghost: 1 }); for (const x of [.1, .4, .7]) pic('gauge', 's', x, 1.46, z1 - .09, .26, .26); pipe([.4, 1.72, z1 - .06], [.4, 3.1, z1 - .06], .025); pipe([-3.5, 1.86, z1 - .1], [-3.5, 3.1, z1 - .1], .04);
  // ---- back wall: notice board with a bench, water cooler, clock
  hang('notice', 's', 3.1, 1.72, z1, 2.3, 1.15); box(1.95, .4, 35.5, 4.25, .46, 35.94, { m: 'wood', c: C.oak }); for (const x of [2.15, 3.95]) box(x, 0, 35.55, x + .07, .4, 35.9, { c: C.brown, skip: 'tb' }); solid(1.95, 0, 35.5, 4.25, .46, 35.94);
  pic('clock', 's', .8, 2.46, z1 - .03, .5, .5); box(.6, 2.26, z1 - .025, 1, 2.66, z1, { c: C.brown, skip: 'n', ghost: 1 });
  soft(5.6, 0, 35.68, .36, 1, .36, { c: C.white, r: .05, b: .03 }); soft(5.6, 1, 35.68, .28, .4, .28, { r: .14, b: .07, c: 0xbfdde0 }); soft(5.6, .74, 35.48, .16, .03, .1, { r: .02, b: .005, c: C.terra, ghost: 1 }); hang('team', 's', 7.1, 1.75, z1, .9, 1.2);
  // bookcase
  { const a = 6.5, b = 8.4; box(a, 0, 35.62, b, .06, z1, { m: 'wood', c: C.oak, ghost: 1 }); box(a, .846, 35.62, b, .912, z1, { m: 'wood', c: C.oak, ghost: 1 }); box(a, .42, 35.62, b, .46, z1, { m: 'wood', c: C.oak, ghost: 1 }); for (const x of [a, 7.42, b - .06]) box(x, .06, 35.62, x + .06, .846, z1, { m: 'wood', c: C.oak, ghost: 1 }); solid(a, 0, 35.62, b, .912, z1); const cs = [C.terra, C.mustard, C.cream, C.brown, 0x7d8a5a, 0xa8482c]; let n = 0; for (const y of [.06, .46]) for (const [p, q] of [[a + .09, 7.36], [7.52, b - .12]]) for (let x = p; x < q;) { const w = .04 + (n * 7 % 5) * .009, h = .24 + (n * 5 % 4) * .025; if (n % 9 !== 7) box(x, y, 35.7, x + w - .004, y + h, 35.92, { c: cs[n * 4 % 6], d: 2, ghost: 1, skip: 'nb' }); x += w; n++; } }
  // ---- west wall: snack machine, the frame of the door to Sector B, lockers
  box(x0, 0, 24.9, -8.2, 1.95, 25.95, { c: C.terra, skip: 'wb' }); pic('vend', 'e', -8.188, .99, 25.425, .92, 1.84);
  box(x0, 0, 28.04, x0 + .1, 2.72, 28.2, { c: C.terra, skip: 'wb' }); box(x0, 0, 30.8, x0 + .1, 2.72, 30.96, { c: C.terra, skip: 'wb' }); box(x0, 2.56, 28.2, x0 + .1, 2.72, 30.8, { c: C.terra, skip: 'w' }); rect('floor', 0xe9d8bd, [X0, 0, 30.8], [W, 0, 0], [0, 0, -2.6], 6, (u, v) => [X0 + W * u, 30.8 - 2.6 * v]); casts.push([X0, 0, 28.2, X0 + .12, 2.56, 30.8]); // the shut door, for the light
  box(x0, 0, 32.6, -8.5, 1.9, 35.3, { c: 0xd9b27a, skip: 'wb' }); for (let i = 0; i < 6; i++) pic('locker', 'e', -8.488, .97, 32.825 + i * .45, .43, 1.8); hang('swing', 'e', x0, 1.75, 27, .9, 1.2);
  // ---- front wall: the safe zone board
  hang('safe', 'n', -6.3, 1.8, z0, 2.5, 1.25); box(-7.6, .4, 23.08, -5, .46, 23.52, { m: 'wood', c: C.oak }); for (const x of [-7.4, -5.27]) box(x, 0, 23.12, x + .07, .4, 23.48, { c: C.brown, skip: 'tb' }); solid(-7.6, 0, 23.08, -5, .46, 23.52);
  // ---- the mirror's frame. mirror.js puts the glass in
  { const { x0: a, x1: b, y0: s, y1: t, z } = MIRROR, k = .08; for (const [p, q, y, w] of [[a - k, a, 0, t + k], [b, b + k, 0, t + k], [a, b, 0, s], [a, b, t, t + k]]) box(p, y, z0, q, w, z0 + .07, { m: 'wood', c: C.oak, skip: y ? 's' : 'sb', ghost: 1 }); for (const [p, q, y, w] of [[a, a + .02, s, t], [b - .02, b, s, t], [a + .02, b - .02, s, s + .02], [a + .02, b - .02, t - .02, t]]) box(p, y, z0, q, w, z + .012, { c: C.brass, skip: 's', ghost: 1 }); solid(a - k, 0, z0, b + k, t + k, z0 + .045, false, 'metal'); hang('mirror', 'n', (a + b) / 2, 2.36, z0, 1.1, .275); }
  // ---- crates to climb on, by the window
  const crate = (x, y, z, s) => { box(x, y, z, x + s, y + s, z + s, { m: 'wood', c: 0xb07a45, skip: y ? '' : 'b', d: 6 }); const e = .01, m = [x + s / 2, y + s / 2, z + s / 2], k = s; pic('crate', 'e', x + s + e, m[1], m[2], k, k); pic('crate', 'w', x - e, m[1], m[2], k, k); pic('crate', 'n', m[0], m[1], z + s + e, k, k); pic('crate', 's', m[0], m[1], z - e, k, k); pic('crate', 't', m[0], y + s + e, m[2], k, k); };
  crate(6.55, 0, 23.35, .8); crate(5.55, 0, 23.4, .5); crate(6.75, .81, 23.45, .55); crate(7.5, 0, 23.3, .5);
  // ---- radiators under the east windows
  for (const z of [29.5, 33.2]) { for (let i = 0; i < 12; i++) soft(8.86, .14, z - .66 + i * .12, .13, .6, .085, { r: .04, b: .035, c: C.cream, ghost: 1, k: 2, d: 5 }); for (const e of [-.6, .6]) box(8.82, 0, z + e - .02, 8.9, .16, z + e + .02, { c: C.brass, skip: 'b', ghost: 1 }); solid(8.78, .1, z - .75, 9, .76, z + .75); pipe([8.86, 0, z + .74], [8.86, .3, z + .74], .018, C.brass); }
  // ---- pipes along the ceiling
  for (const [y, z, r, c] of [[3.02, 35.86, .055, C.terra], [2.86, 35.88, .04, C.brass]]) { pipe([x0, y, z], [x1, y, z], r, c); for (let x = -8; x < 9; x += 2) pipe([x, y, z], [x + .07, y, z], r + .018, C.brown); }
  for (const [y, x, r, c] of [[3.02, -8.86, .055, C.terra], [2.86, -8.88, .04, C.brass]]) { pipe([x, y, z0], [x, y, z1], r, c); for (let z = 24; z < 36; z += 2) pipe([x, y, z], [x, y, z + .07], r + .018, C.brown); }

  // ---- the staff vent: a steel duct behind a shutter (vent.js moves it), and a small den with the mod menu
  {
    const { x0: a, x1: b, h, z, room: { x0: p, x1: q, z1: e, h: t } } = VENT, w = .2, m = (a + b) / 2, out = { d: 1.5, c: 0xf3e7d2, m: 'plaster' }, duct = { m: 'steel', c: 0xd6cdbd, d: 5, shade: true };
    rect('steel', 0xc9bfae, [a, 0, z], [b - a, 0, 0], [0, 0, z1 - z], 6, (u, v) => [u * (b - a), v * (z - z1)]);
    box(a - w, -.2, Z1, a, h, z, { ...duct, skip: 'nsbt', face: { w: out } }); box(b, -.2, Z1, b + w, h, z, { ...duct, skip: 'nsbt', face: { e: out } }); box(a - w, h, Z1, b + w, h + w, z, { ...duct, skip: 'ns', face: { t: { d: 1.5, m: 'paint', c: C.roof }, e: out, w: out } });
    for (const y of [36.6, 37.1, 37.6, 38.02]) for (const [i, j, k, l] of [[a, a + .025, 0, h], [b - .025, b, 0, h], [a, b, h - .025, h], [a, b, 0, .008]]) box(i, k, y, j, l, y + .05, { c: C.steel, ghost: 1, skip: 'b' }); // seams
    soft(m, h - .03, 37.35, .24, .03, .24, { r: .12, b: .01, c: C.brass, ghost: 1 }); patches.push(disc(m, h - .034, 37.35, .1)); lamps.push({ x: m, y: h - .05, z: 37.35, r: .1, power: .07 });
    const inner = { m: 'plaster', c: C.white, d: 5, shade: true }; // the den
    for (const [i, j, k] of [[p - w, a, 0], [b, q + w, 0], [a, b, h]]) box(i, k ? k : -.2, z - w, j, t, z, { ...inner, skip: k ? 'tew' : 'tbew', face: { s: out } }); box(p - w, -.2, e, q + w, t, e + w, { ...inner, skip: 'tb', face: { n: out, e: out, w: out } }); box(p - w, -.2, z - w, p, t, e, { ...inner, skip: 'tbn', face: { w: out, s: out } }); box(q, -.2, z - w, q + w, t, e, { ...inner, skip: 'tbn', face: { e: out, s: out } });
    box(p - w - .1, t, z - w - .1, q + w + .1, t + w, e + w + .1, { m: 'ceil', c: C.white, d: 5, shade: true, face: { t: { m: 'paint', c: C.roof, d: 1.5 } } }); rect('floor', 0xffffff, [p, 0, e], [q - p, 0, 0], [0, 0, z - e], 7, (u, v) => [p + (q - p) * u, e + (z - e) * v]);
    for (const [i, j, k, l, g, y] of [[p, q, e - .032, e, .14, 0], [p, p + .032, z, e, .14, 0], [q - .032, q, z, e, .14, 0], [p, a, z, z + .032, .14, 0], [b, q, z, z + .032, .14, 0]]) box(i, y, k, j, g, l, { c: C.terra, ghost: 1, skip: 'b' });
    soft(m, t - .07, 39.7, .74, .07, .74, { r: .37, b: .02, c: C.brass, ghost: 1, k: 6 }); patches.push(disc(m, t - .15, 39.7, .3)); pipeRing(m, t - .15, 39.7); lamps.push({ x: m, y: t - .17, z: 39.7, r: .3, power: .55 });
    box(MENU.x - .62, 0, MENU.z + .015, MENU.x + .62, 1.04, e, { c: 0xe5d6b8, skip: 'nb', ghost: 1 }); box(MENU.x - .62, 0, MENU.z, MENU.x + .62, .09, MENU.z + .015, { c: C.brown, ghost: 1 }); box(MENU.x - .62, .97, MENU.z, MENU.x + .62, 1.04, MENU.z + .015, { c: C.terra, ghost: 1 }); boxes.push({ x0: MENU.x - .62, y0: 0, z0: MENU.z, x1: MENU.x + .62, y1: 1.04, z1: e, sound: 'metal', touch: true }); // touch: fingers may pass, so pressing never shoves you
    hang('mods', 's', m, 1.42, e, 1.5, .375); hang('club', 'e', p, 1.5, 39.6, 1, 1); rug(m, 39.6, 2, 2, .4, .012, C.terra); rug(m, 39.6, 1.8, 1.8, .32, .017, 0xf0dcb6); sofa(q - .47, 39.5, 1.8, C.mustard, 'w'); crate(p + .06, 0, 40.5, .7); crate(p + .06, 0, 38.2, .5); pot(q - .42, 40.88, .8);
    // its keypad, frame and sign in the lobby
    { const k = KEYPAD, f = .025; box(k.x - k.w / 2 - f, k.y - k.h / 2 - f, k.z, k.x + k.w / 2 + f, k.y + k.h / 2 + f, z1, { c: C.brass, skip: 'n', ghost: 1 }); boxes.push({ x0: k.x - k.w / 2 - f, y0: k.y - k.h / 2 - f, z0: k.z, x1: k.x + k.w / 2 + f, y1: k.y + k.h / 2 + f, z1, sound: 'metal', touch: true }); }
    for (const [i, j, k, l] of [[a - .08, a, 0, h + .08], [b, b + .08, 0, h + .08], [a, b, h, h + .08]]) box(i, k, z1 - .05, j, l, z1, { c: C.brass, skip: 'nb', ghost: 1 }); hang('vent', 's', m, h + .34, z1, 1.2, .3); boxes.push({ x0: a, y0: 0, z0: VENT.door - .05, x1: b, y1: h, z1: VENT.door + .05, sound: 'metal', vent: true }); // the shutter
  }

  plants.forEach(grow);

  return { patches, casts, boxes, posts, glass, lamps, size: pack(patches, LIGHT.width), range: LIGHT.range };
}
// Gives every surface its place in the light texture, S pixels wide. Returns the size of that texture.
export function pack(patches, S) {
  const order = patches.filter(p => p.m !== 'glow').sort((a, b) => b.tex[1] - a.tex[1]); let x = 0, y = 0, row = 0;
  for (const p of order) { if (x + p.tex[0] > S) { x = 0; y += row; row = 0; } p.at = [x, y]; x += p.tex[0]; row = Math.max(row, p.tex[1]); }
  const size = [S, y + row]; for (const p of patches) p.luv = p.at ? (u, v) => [(p.at[0] + .5 + u * (p.tex[0] - 1)) / size[0], (p.at[1] + .5 + v * (p.tex[1] - 1)) / size[1]] : () => [0, 0]; return size;
}
// Turns the surfaces into triangles: { position, uv, light uv, color index } per material.
export function mesh(patches) {
  const out = {}; patches.forEach((p, id) => {
    const o = out[p.m] ??= { pos: [], uv: [], luv: [], col: [], id: [], idx: [] }, [nu, nv] = p.seg, base = o.pos.length / 3, vs = p.vs || Array.from({ length: nv + 1 }, (_, i) => i / nv);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = vs[j], q = p.f(u === 1 && p.vs ? 0 : u, v); o.pos.push(...q); o.uv.push(...p.uv(u, v)); o.luv.push(...p.luv(u, v)); o.col.push(p.c); o.id.push(id); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; o.idx.push(a, b, d, a, d, c); }
  }); return out;
}
