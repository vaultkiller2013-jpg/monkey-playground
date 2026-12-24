// The Dream, as plain data: where it lies, the shape of its ground, and everything solid in it.
// It is hidden east of the jungle, out of reach on foot. The white portal in the lobby leads there (dream.js).
export const D = { x: 62, z: 14, r: 21, edge: 26 };                             // its middle, how far you can walk, and how far it reaches
export const POOL = { x0: 57.5, x1: 66.5, z0: 8, z1: 15, floor: -1.75, rim: .35, top: .07 }; // its water is as high as the river's
export const inDream = (x, z, m = 0) => Math.hypot(x - D.x, z - D.z) < D.edge + m;
export const inPool = (x, z) => x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1;
export const UNDONE = 72; // east of here nothing is finished yet
// The portals: where each stands, the way out of it (dx, dz), and how high the floor is
export const PORTAL = { half: .85, h: 2.2, side: 1.35 }, GATES = { lobby: { x: 7.95, z: 29.5, dx: -1, dz: 0 }, dream: { x: 62, z: 32.3, dx: 0, dz: -1 } };

const ease = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function hills(x, z) { // soft hills round a flat middle, higher and higher towards the horizon
  const r = Math.hypot(x - D.x, z - D.z), way = Math.hypot(Math.max(0, Math.abs(x - D.x) - 3), Math.max(0, 14 - z)), open = ease(way, 0, 6);
  const wave = Math.sin(x * .19 + Math.sin(z * .11) * 1.2) * Math.sin(z * .17 + 1), far = ease(r, 17, 50);
  return (wave * .5 + .25) * ease(r, 9, 17) * (z > 14 ? open : 1) + far * (5 + 3 * wave) + ease(r, 45, 90) * 5;
}
export const dreamGround = (x, z) => inPool(x, z) ? POOL.floor : hills(x, z);
export const keepIn = p => { const x = p.x - D.x, z = p.z - D.z, r = Math.hypot(x, z); if (r > D.r) { p.x = D.x + x * D.r / r; p.z = D.z + z * D.r / r; } };

// ---- the staircase that goes on in the air, up to a bed on a cloud
export const STAIRS = Array.from({ length: 6 }, (_, i) => ({ x: 48, z: 22.2 - i * .5, y: .27 * (i + 1) })), LANDING = { x: 48, z: 18.28, w: 2.2, d: 2.34, y: 1.62 };
export const SLABS = Array.from({ length: 8 }, (_, i) => ({ x: 48 + Math.sin(i * 1.5 + .6) * .55, z: 16.55 - i * 1.4, y: 2.1 + i * .52, w: 1.6, d: 1.12 }));
export const CLOUD = { x: 48, z: 3.2, y: 6.2 }, BED = { x: 48, z: 2.7 };
// Doors that lead nowhere: [x, z, turned by, how big, color]
export const DOORS = [[55, 2.6, .5, 1, 0xf6b3c8], [58.4, -1.2, -.35, 1.12, 0xa9d5f2], [67.8, 1.6, -.6, 1, 0xf8dd93], [70.2, 12.6, 1.3, .92, 0xc3b1ee], [52.8, 17.6, 1.9, 1, 0xa8e0c4]];
export const BIG = { x: 62.6, z: -2.6, w: 2.9, h: 5.4 }; // the huge door, not ready yet
export const LAMPS = [[58.9, 18.4], [65.1, 18.4], [59.2, 25.6], [55.4, 7.2], [68.6, 7]], TVS = [[53.4, 26.4, .9, .5], [54.5, 26.9, .7, .1], [53.8, 26.7, .62, .8, .74]]; // screens: x, z, size, turned by, how high up
export const BOARD = { x: 66, z: 24.2, turn: -.55 }, SIGN = { x: 71.2, z: 18.6, turn: -1.1 }, BLOCKS = [[74.6, 13, 1.2, 0], [76, 14.4, 1.2, 0], [75.3, 13.8, 1, 1.2], [74.4, 20.5, 1.5, 0], [77.6, 9.4, 2, 0]]; // the last: cubes nobody has painted
export const SLIDE = { x: 69, z: 27, top: 2 }, SWINGS = { x: 72.4, z: 23.4, h: 2.5, w: 3.4 };

// Boxes, sloped planks and round rods that players can touch. y is measured from the ground under each thing.
export function dreamSolids() {
  const boxes = [], planks = [], rods = [], box = (x, y0, z, w, y1, d, sound = 'wood') => boxes.push({ x0: x - w / 2, x1: x + w / 2, y0, y1, z0: z - d / 2, z1: z + d / 2, sound }), g = hills;
  const { x0, x1, z0, z1, rim: r, floor: f, top: t } = POOL, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; for (const x of [x0 - r / 2, x1 + r / 2]) box(x, f, mz, r, t, z1 - z0 + 2 * r, 'tile'); for (const z of [z0 - r / 2, z1 + r / 2]) box(mx, f, z, x1 - x0, t, r, 'tile');
  const base = g(48, 20); for (const s of STAIRS) box(s.x, base - .5, s.z, 1.7, base + s.y, .52); box(LANDING.x, base - .5, LANDING.z, LANDING.w, base + LANDING.y, LANDING.d); for (const s of SLABS) box(s.x, base + s.y - .2, s.z, s.w, base + s.y, s.d);
  for (const [w, d] of [[4.9, 2.6], [2.6, 4.9], [4, 4]]) box(CLOUD.x, CLOUD.y - .55, CLOUD.z, w, CLOUD.y, d, 'rug'); box(BED.x, CLOUD.y, BED.z, 1.3, CLOUD.y + .5, 2, 'rug'); box(BED.x, CLOUD.y, BED.z - 1.04, 1.4, CLOUD.y + 1.05, .1);
  for (const s of [-1, 1]) box(LANDING.x + s * .56, base + LANDING.y, LANDING.z, .14, base + LANDING.y + 2.05, .14);
  for (const [x, z, a, k] of DOORS) for (const s of [-1, 1]) { const px = x + Math.cos(a) * s * .56 * k, pz = z - Math.sin(a) * s * .56 * k; box(px, g(x, z) - .3, pz, .15, g(x, z) + 2.05 * k, .15); }
  { const y = g(BIG.x, BIG.z); box(BIG.x, y - .4, BIG.z, BIG.w + .5, y + BIG.h + .25, .3); }
  for (const [x, z] of LAMPS) box(x, g(x, z) - .3, z, .16, g(x, z) + 3, .16, 'metal'); for (const [x, z, s, , up = 0] of TVS) box(x, g(x, z) - .1 + up, z, s, g(x, z) + up + s * .82, s * .85, 'metal');
  for (const o of [BOARD, SIGN]) for (const s of [-1, 1]) { const w = o === BOARD ? 1.45 : .6, x = o.x + Math.cos(o.turn) * s * w, z = o.z - Math.sin(o.turn) * s * w; box(x, g(o.x, o.z) - .4, z, .14, g(o.x, o.z) + (o === BOARD ? 2.7 : 1.5), .14); }
  for (const [x, z, s, up] of BLOCKS) box(x, g(75, 14) + up - (up ? 0 : 1), z, s, g(75, 14) + up + s, s, 'wall');
  { const { x, z, top } = SLIDE, y = g(x, z); box(x, y + top - .12, z, 1.1, y + top, 1.1); for (let i = 0; i < 6; i++) box(x + .62 + (5 - i) * .3, y - .3, z, .32, y + .3 + i * .29, .9); planks.push([[x - .5, y + top, z], [x - 3.4, g(x - 3.4, z) + .22, z], .8]); for (const s of [-1, 1]) rods.push([[x - .5, y + top + .62, z + s * .52], [x + .5, y + top + .62, z + s * .52], .05]); }
  { const { x, z, h, w } = SWINGS, y = g(x, z); rods.push([[x, y + h, z - w / 2], [x, y + h, z + w / 2], .07]); for (const s of [-1, 1]) for (const e of [-1, 1]) rods.push([[x, y + h, z + s * w / 2], [x + e * .8, y - .3, z + s * (w / 2 + .25)], .06]); }
  for (const k of ['lobby', 'dream']) { const q = GATES[k], y = k === 'dream' ? g(q.x, q.z) : 0; for (const s of [-1, 1]) box(q.x + q.dz * s * PORTAL.half, y - .1, q.z + q.dx * s * PORTAL.half, .24, y + PORTAL.side, .24, 'wall'); box(q.x, y + PORTAL.h - .12, q.z, q.dz ? 1 : .22, y + PORTAL.h + .1, q.dz ? .22 : 1, 'wall'); }
  return { boxes, planks, rods };
}
