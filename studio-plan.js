// The recording studio, as plain data: the room behind the film portal in the lobby. studio-room.js draws it, and film.js is the camera.
// To add a backdrop, put a wide picture in studio/ and add a line to SETS.
const { PI, abs, min, max, hypot, sin, cos } = Math;
export const STUDIO = { x: -300, z: 170, hx: 9, hz: 8, h: 5 };                                       // its middle, half its size, and its height
export const inStudio = (x, z, m = 0) => abs(x - STUDIO.x) < STUDIO.hx + 1 + m && abs(z - STUDIO.z) < STUDIO.hz + 1 + m;
const X = STUDIO.x, Z = STUDIO.z, small = { half: .78, h: 2.05, side: 2.05, square: true, frame: 'carnival' };
export const STUDIO_IN = { x: X, z: Z + 6, yaw: PI };                                                 // where you stand when you come in
export const STUDIO_BACK = { x: X, z: Z + STUDIO.hz - .34, dx: 0, dz: -1, ...small, a: 0x35b26a, b: 0xf4ffd8 }; // the way back to the lobby
export const STUDIO_DOOR = { x: 8.7, z: 33.28, dx: -1, dz: 0, ...small, a: 0xd6342a, b: 0xffd9a0 };   // the film portal, in the lobby's east wall
export const FRONT = { w: 2.8, h: 2.86 };                                                              // the black front round it. It covers the window behind the door
// Measured from the middle of the room, like everything below
export const ROUND = { z: -2.2, r: 5.4, half: .875, h: 4.2, floor: 5.42 };                             // the curved backdrop: the middle of its circle, how wide, how far it goes round on each side (radians), how high, and the size of the stage in front of it
export const SPOT = { x: 0, z: -3.1 }, LENS = { x: 0, y: .95, z: 1.42 };                              // the cross where you stand, and the big camera's lens
export const onStage = (x, z) => hypot(x - X, z - Z - ROUND.z) < ROUND.floor - .3 && z - Z < 1.2;
export const CONTROL = { x: -2.7, y: .66, z: 2.9, k: 1.25 }, SWITCHES = { x: 2.7, y: .66, z: 2.9, k: 1.25 };  // the camera's stand, and the one for the set
export const TV = { x: 8.93, y: 2.35, z: 1.5, w: 4.3, h: 2.42 }, REMOTE = { x: 7.45, y: .56, z: 1.5 }, LIVE = { x: 0, y: 3.35, z: 1.9, w: 2.5, h: 1.406 };

// id, name, the color of the floor in front of it. A backdrop without a picture is painted in studio-room.js
export const SETS = [['green', 'Green screen', 0x27c53f], ['white', 'White', 0xe9e7e2], ['curtain', 'Show time', 0x5c1418], ['jungle', 'Jungle', 0x657a41], ['sector', 'Sector B', 0x4a4b35], ['forest', 'Dark forest', 0x2c2820], ['blue', 'Blue screen', 0x2456e0], ['carnival', 'Carnival', 0x33291f], ['frost', 'Frostfall', 0x537a9a], ['dream', 'Dreamcore', 0x7bad65], ['space', 'Space', 0x55555f], ['sunset', 'Sunset', 0x8c4f58]];
export const PLAIN = ['green', 'blue'], PAINTED = [...PLAIN, 'white', 'curtain', 'space', 'sunset'];
// How the stage is lit. soft and ground: light from all around. key: the lamp in front, and where it hangs. room: how bright the rest is. wall: how bright the backdrop is. beams: the colors of the spotlights
export const LIGHTS = [
  { name: 'Studio', soft: 0xfff4e6, ground: 0x9a8a7a, power: 1.75, key: 0xffffff, much: 1.7, at: [2.2, 4.2, 2], room: 1, wall: 1, beams: [0xfff0d0, 0xfff0d0, 0xfff0d0] },
  { name: 'Warm', soft: 0xffd6a2, ground: 0x7a4426, power: 1.35, key: 0xffb050, much: 2.3, at: [-3, 2.6, 1.6], room: .72, wall: .92, beams: [0xffb050, 0xff8a3a, 0xffb050] },
  { name: 'Spooky', soft: 0x4a7088, ground: 0x16241e, power: .8, key: 0x74ffb4, much: 1.7, at: [.6, .15, 1.4], room: .34, wall: .72, beams: [0x2f7a5a, 0x3a58a0, 0x2f7a5a] },
  { name: 'Party', soft: 0xd2b4ff, ground: 0x5a2a80, power: 1.2, key: 0xff5ab8, much: 1.9, at: [2, 3.6, 1.6], room: .5, wall: .85, beams: [0xff3a9a, 0x3ac8ff, 0xffc23a], turn: true },
];

const box = (x, y, z, w, h, d, tex, o = {}) => ({ x0: X + x - w / 2, x1: X + x + w / 2, y0: y, y1: y + h, z0: Z + z - d / 2, z1: Z + z + d / 2, tex, sound: tex === 'steel' ? 'metal' : 'wood', ...o });
export const DRAPES = [-1, 1].map(s => ({ x: s * 6.55, z: -5.86, w: 4.9 }));                          // black cloth left and right of the backdrop
export const CHAIR = { x: 1.25, z: 4.1 }, RACK = { x: -7.3, z: -4.5 };
export const THINGS = [
  box(5.05, 0, 1.5, .95, .42, 2.7, 'velvet', { tint: 0xb84a34, k: .8, sound: 'rug' }), box(4.62, .42, 1.5, .26, .44, 2.7, 'velvet', { tint: 0xa8402c, k: .8, sound: 'rug' }), ...[-1, 1].map(s => box(5.05, .42, 1.5 + s * 1.22, .95, .2, .26, 'velvet', { tint: 0xa8402c, k: .8, sound: 'rug' })), // the sofa in front of the big screen
  box(8.62, 0, 1.5, .62, .5, 3.6, 'oak', { tint: 0x9a7a5c, k: .8 }),                                    // under the big screen
  ...[-1, 1].map(s => box(8.55, 0, 1.5 + s * 2.35, .6, 1.5, .6, 'steel', { tint: 0x2a2d36, k: .5 })),   // two speakers
  box(-8.55, .7, -1.2, .8, .08, 2.6, 'oak', { k: .8 }), ...[-1, 1].map(s => box(-8.55, 0, -1.2 + s * 1.2, .7, .7, .1, 'oak', { k: .8 })), box(-7.55, 0, -1.2, .5, .44, .5, 'velvet', { tint: 0xd8a03a, k: .6, sound: 'rug' }), // the dressing table
  box(-8.4, 0, 4.4, .9, .8, .9, 'oak', { crate: true, k: .9 }), box(-8.45, 0, 5.5, .7, .6, .7, 'oak', { crate: true, k: .9, tint: 0xd8c0a0 }), box(-8.45, .8, 4.45, .55, .5, .55, 'oak', { crate: true, k: .9, tint: 0xe8c890 }),
  box(8.4, 0, 6.7, .9, .9, .9, 'steel', { tint: 0x3a4050, k: .6 }), box(7.4, 0, 6.95, .8, .55, .7, 'steel', { tint: 0x5a2a28, k: .6 }),
  box(CHAIR.x, .46, CHAIR.z, .52, .05, .46, 'velvet', { tint: 0x23262f, sound: 'rug' }),
];
export const LAMPS = [[-5, 4.4, 4.2, [1, .9, .74], 1.9], [5, 4.4, 4.2, [1, .9, .74], 1.9], [-5.6, 4.4, -1.8, [1, .9, .74], 1.6], [5.6, 4.4, -1.8, [1, .9, .74], 1.6], [0, 4.3, .4, [1, .95, .86], 2.2], [0, 4.3, 5.6, [1, .9, .74], 1.5], [-7.9, 1.75, -1.2, [1, .8, .5], 1], [7.7, 1.9, 1.5, [.55, .75, 1], .7], [0, 2.7, 7.1, [1, .25, .16], .5]];

export function studioSolids() {
  const S = STUDIO, w = (x0, x1, y0, y1, z0, z1) => ({ x0: X + x0, x1: X + x1, y0, y1, z0: Z + z0, z1: Z + z1, sound: 'wall' }), boxes = [w(-S.hx - .4, S.hx + .4, S.h, S.h + .4, -S.hz - .4, S.hz + .4)], posts = [];
  for (const s of [-1, 1]) { boxes.push(w(s < 0 ? -S.hx - .4 : S.hx, s < 0 ? -S.hx : S.hx + .4, 0, S.h, -S.hz, S.hz)); boxes.push(w(-S.hx, S.hx, 0, S.h, s < 0 ? -S.hz - .4 : S.hz, s < 0 ? -S.hz : S.hz + .4)); }
  for (const { tex, tint, k, crate, ...b } of THINGS) boxes.push(b);
  for (const d of DRAPES) boxes.push({ ...w(d.x - d.w / 2, d.x + d.w / 2, 0, S.h, d.z - .2, d.z), sound: 'rug' });
  for (let i = -7; i <= 7; i++) { const a = i / 7 * ROUND.half, r = ROUND.r + .42; posts.push({ x: X + sin(a) * r, z: Z + ROUND.z - cos(a) * r, r: .44, top: S.h, climbTo: 0 }); }   // the backdrop
  posts.push({ x: X + LENS.x, z: Z + 2.2, r: .24, top: 1.3, climbTo: 0 }); for (const p of [CONTROL, SWITCHES, REMOTE]) posts.push({ x: X + p.x, z: Z + p.z, r: .1, top: p.y, climbTo: 0 }); for (const s of [-1, 1]) posts.push({ x: X + s * 4.7, z: Z + .3, r: .1, top: 2.3, climbTo: 0 });
  for (const s of [-1, 1]) posts.push({ x: STUDIO_BACK.x + s * (small.half + .2), z: STUDIO_BACK.z, r: .13, top: small.h + .25, climbTo: 0 });
  return { boxes, posts };
}
// and its door in the lobby
export const frontSolids = () => ({ boxes: [{ x0: STUDIO_DOOR.x + .06, x1: 9, y0: 0, y1: FRONT.h, z0: STUDIO_DOOR.z - FRONT.w / 2, z1: STUDIO_DOOR.z + FRONT.w / 2, sound: 'wood' }], posts: [-1, 1].map(s => ({ x: STUDIO_DOOR.x, z: STUDIO_DOOR.z + s * (STUDIO_DOOR.half + .2), r: .13, top: STUDIO_DOOR.h + .25, climbTo: 0 })) });
export function keepInStudio(p) { p.x = min(X + STUDIO.hx - .2, max(X - STUDIO.hx + .2, p.x)); p.z = min(Z + STUDIO.hz - .2, max(Z - 5.86 + .2 - (abs(p.x - X) < 4.2 ? 1.6 : 0), p.z)); p.y = min(p.y, STUDIO.h - .6); }
