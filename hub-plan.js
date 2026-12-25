// The game modes room, as plain data: the break room behind the gamemode portal in the lobby. Night Shift starts here (night.js), and night-room.js draws it.
// To add another game mode, give it a door in DOORS and tell portals.js where that door leads.
const { PI, abs, min, max } = Math;
export const HUB = { x: -300, z: 90, hx: 7, hz: 5.6, h: 3.4 };                                       // its middle, half its size, and its height
export const inHub = (x, z, m = 0) => abs(x - HUB.x) < HUB.hx + 1 + m && abs(z - HUB.z) < HUB.hz + 1 + m;
const X = HUB.x, Z = HUB.z, small = { half: .78, h: 2.05, side: 2.05, square: true, frame: 'carnival' };
export const HUB_IN = { x: X, z: Z + 3.5, yaw: PI };                                                  // where you stand when you come in
export const HUB_BACK = { x: X, z: Z + HUB.hz - .34, dx: 0, dz: -1, ...small, a: 0x35b26a, b: 0xf4ffd8 };   // the way back to the lobby
export const HUB_SHOW = { x: X + HUB.hx - .34, z: Z + 1.2, dx: -1, dz: 0, ...small, a: 0xc4182c, b: 0xffb36a }; // to Become the Monster. It is boarded up while OPEN in arena-plan.js is false
export const RING = 1, GO = { x: X - 4.9, z: Z - 3.5 }, CASH = { x: X + 4.9, z: Z - 3.5 };             // the rings on the floor: start a night, and take your coins
export const BOARD = { x: X, y: 1.98, z: Z - HUB.hz + .1, w: 5.6, h: 2.1 }, RULES = { x: X - HUB.hx + .06, y: 1.85, z: Z + .4, w: 2.9, h: 2.03 }, SIGN = { y: 2.35, w: 2.7, h: .84 };

// Furniture, measured from the middle of the room. A box: its middle, its foot and its size. ghost: solid, but drawn as something else in night-room.js
const box = (x, y, z, w, h, d, tex, o = {}) => ({ x0: X + x - w / 2, x1: X + x + w / 2, y0: y, y1: y + h, z0: Z + z - d / 2, z1: Z + z + d / 2, tex, sound: tex === 'steel' ? 'metal' : 'wood', ...o });
export const LOCKERS = Array.from({ length: 7 }, (_, i) => ({ x: -6.55 + i * .62, z: 5.3 }));
export const TABLE = { x: 4.2, z: 3.4 };
export const THINGS = [
  ...LOCKERS.map((l, i) => box(l.x, 0, l.z, .6, 2, .56, 'steel', { tint: [0x7fb0a8, 0x7fb0a8, 0xd8a24a, 0x7fb0a8, 0x7fb0a8, 0xc4614a, 0x7fb0a8][i], k: .5 })),
  box(-4.7, 0, 3.6, 2.6, .44, .42, 'oak', { k: .9 }),
  box(TABLE.x, .7, TABLE.z, 2.1, .07, 1, 'oak', { k: .8 }), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(TABLE.x + a * .92, 0, TABLE.z + b * .4, .08, .7, .08, 'steel', { tint: 0x55606a }))),
  box(TABLE.x, 0, TABLE.z - .95, 1.9, .42, .36, 'oak', { k: .9 }), box(TABLE.x, 0, TABLE.z + .95, 1.9, .42, .36, 'oak', { k: .9 }),
  box(6.5, 0, -1.2, .9, 2, 1.1, 'plaster', { tint: 0x2d5a8c, k: .6, sound: 'metal' }),                  // the drinks machine
];
export const LAMPS = [[-3.6, 3.05, -2, [1, .84, .58], 1.7], [3.6, 3.05, -2, [1, .84, .58], 1.7], [0, 3.05, 2.4, [1, .84, .58], 1.6], [-5, 3.05, 3.2, [1, .84, .58], .7], [4.2, 2.2, 3.4, [1, .84, .58], .9], [-4.9, .5, -3.5, [.3, 1, .5], .7], [4.9, .5, -3.5, [1, .8, .2], .7], [5.8, 1.3, -1.2, [.5, .85, 1], .5]];

export function hubSolids() {
  const S = HUB, w = (x0, x1, y0, y1, z0, z1) => ({ x0: X + x0, x1: X + x1, y0, y1, z0: Z + z0, z1: Z + z1, sound: 'wall' }), boxes = [w(-S.hx - .4, S.hx + .4, S.h, S.h + .4, -S.hz - .4, S.hz + .4)], posts = [];
  for (const s of [-1, 1]) { boxes.push(w(s < 0 ? -S.hx - .4 : S.hx, s < 0 ? -S.hx : S.hx + .4, 0, S.h, -S.hz, S.hz)); boxes.push(w(-S.hx, S.hx, 0, S.h, s < 0 ? -S.hz - .4 : S.hz, s < 0 ? -S.hz : S.hz + .4)); }
  for (const { tex, tint, k, ...b } of THINGS) boxes.push(b);
  for (const o of [HUB_BACK, HUB_SHOW]) for (const s of [-1, 1]) posts.push({ x: o.x + o.dz * s * (o.half + .2), z: o.z - o.dx * s * (o.half + .2), r: .13, top: o.h + .25, climbTo: 0 });
  return { boxes, posts };
}
export function keepInHub(p) { p.x = min(X + HUB.hx - .2, max(X - HUB.hx + .2, p.x)); p.z = min(Z + HUB.hz - .2, max(Z - HUB.hz + .2, p.z)); p.y = min(p.y, HUB.h - .6); }
