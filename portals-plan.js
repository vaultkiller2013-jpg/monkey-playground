// The portal room, as plain data: where it is, where each portal stands and leads, and what is solid.
// It is an eight-sided hall far away from everything else. A portal in the lobby leads there, and portals.js draws it and runs it.
// To add a portal, add a line to LEVELS with a free wall, a frame in frames.js, and a picture in portals/.
export const O = { x: -200, z: 200 }, A = 6.6, H = 4.4, SIDE = 2 * A * Math.tan(Math.PI / 8); // the middle, how far each wall is from it, how high the solid ceiling is, and how wide a wall is
export const inPortals = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < 9 + m;
const N = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return [Math.sin(a), Math.cos(a)]; });     // the way out through each wall. 0 is the south one, with the way back
export const WALLS = N.map(([x, z]) => ({ x: O.x + x * A, z: O.z + z * A, dx: -x, dz: -z }));                         // the middle of each wall, and the way it faces
const OFF = .34, onWall = i => { const w = WALLS[i]; return { x: w.x + w.dx * OFF, z: w.z + w.dz * OFF, dx: w.dx, dz: w.dz }; };

// The opening of a portal: half its width, its height, and where the round top begins. square: it has none
export const OPEN = { half: 1.15, h: 2.85, side: 1.75 }, SMALL = { half: .78, h: 2.05, side: 1.3 };
export const BOARD = { x: O.x, z: O.z + .5, y: .80, w: 1.8, h: 1.35, tilt: .62 }; // the board, on a stand in the middle, leaning back
// key: how it is remembered. how: what to do to unlock it. a, b: the two colors of its light
export const LEVELS = [
  { key: 'level1', wall: 6, frame: 'factory', name: 'LEVEL 1', what: 'Sector B', how: ['Go through the striped door', 'in the lobby'], a: 0xff7a1c, b: 0xffd08a },
  { key: 'level2', wall: 5, frame: 'forest', name: 'LEVEL 2', what: 'The dark forest', how: ['Open the vault in Level 1 and', 'go through the wooden door'], a: 0x1fae8e, b: 0xa6ffdc },
  { key: 'level3', wall: 3, frame: 'pines', name: 'LEVEL 3', what: 'The long road', how: ['Wake and ring the bells in Level 2', 'and leave through the gate'], a: 0xe09a1e, b: 0xfff0a8 },
  { key: 'level4', wall: 2, frame: 'carnival', name: 'LEVEL 4', what: 'Hollowmire Carnival', how: ['Finish Level 3: fill the truck', 'with gas and drive away'], a: 0xb01838, b: 0xffd27a },
  { key: 'level5', wall: 1, frame: 'ice', name: 'LEVEL 5', what: 'Frostfall Pass', how: ['Finish Level 4: win the 3 tickets', 'and ride the Ferris wheel'], a: 0x2f8ff0, b: 0xe4fbff },
  { key: 'level6', wall: 4, frame: 'moon', name: 'LEVEL 6', what: 'Moonbase Echo', how: ['Finish Level 5: light the beacons', 'and ride the cable car'], a: 0x6a3cff, b: 0xe6dcff },
  { key: 'dream', wall: 7, frame: 'dream', name: 'DREAMCORE', what: 'Work in progress', how: ['Find the white portal hidden', 'in the forest of Level 2'], a: 0x9cc4f2, b: 0xffffff },
].map(l => ({ ...l, ...onWall(l.wall), ...OPEN, square: ['pines', 'carnival', 'ice'].includes(l.frame) }));
export const HOME = { ...onWall(0), ...OPEN, frame: 'home', a: 0x35b26a, b: 0xf4ffd8 };             // back to the lobby
export const NOTICE = { x: -14, y: 1.65, z: 27.62, w: 2.2, h: .55 };                                // a sign in Sector B's entry, where the doors to the other levels used to be
export const LOBBY = { x: -8.7, z: 27.0, dx: 1, dz: 0, ...SMALL, frame: 'home', a: 0x8a5cf0, b: 0xe6d4ff }; // the portal in the lobby, in the west wall between the snack machine and Sector B
export const ARRIVE = { x: O.x, z: O.z + A - 2.1, yaw: Math.PI };                                  // where you stand when you come in
export const BENCHES = [].map(i => ({ ...WALLS[i], x: WALLS[i].x + WALLS[i].dx * .42, z: WALLS[i].z + WALLS[i].dz * .42, w: 2.1 }));

// What stops you. Walls are upright planks, because they stand at an angle. Portal frames are round posts
export function solids() {
  const boxes = [{ x0: O.x - 9, x1: O.x + 9, y0: H, y1: H + .5, z0: O.z - 9, z1: O.z + 9, sound: 'wall' }], planks = [], posts = [];
  for (const w of WALLS) { const x = w.x - w.dx * .2, z = w.z - w.dz * .2, k = SIDE / 2 + .2; planks.push([[x - w.dz * k, H, z + w.dx * k], [x + w.dz * k, H, z - w.dx * k], .4, { t: H + .4, sound: 'wall' }]); }
  { const b = BOARD, s = Math.sin(b.tilt) * (b.h / 2 + .08), c = Math.cos(b.tilt) * (b.h / 2 + .08); planks.push([[b.x, b.y - c, b.z + s], [b.x, b.y + c, b.z - s], b.w + .2, { t: .1, sound: 'wood' }]); boxes.push({ x0: b.x - .3, x1: b.x + .3, y0: 0, y1: b.y - .1, z0: b.z - .28, z1: b.z + .2, sound: 'wood' }); }
  for (const b of BENCHES) { const k = b.w / 2; planks.push([[b.x - b.dz * k, .46, b.z + b.dx * k], [b.x + b.dz * k, .46, b.z - b.dx * k], .5, { t: .46, sound: 'wood' }]); }
  for (const q of [...LEVELS, HOME]) for (const s of [-1, 1]) posts.push({ x: q.x + q.dz * s * (q.half + .2), z: q.z - q.dx * s * (q.half + .2), r: .22, top: q.h + .25, climbTo: 0 });
  for (const s of [-1, 1]) posts.push({ x: LOBBY.x, z: LOBBY.z + s * (LOBBY.half + .13), r: .13, top: LOBBY.h + .2, climbTo: 0 });
  return { boxes, planks, posts };
}
// Nobody gets out through a wall, whatever pushes them
export function keepIn(p) { p.y = Math.min(p.y, H - .5); for (const [x, z] of N) { const out = (p.x - O.x) * x + (p.z - O.z) * z - A + .2; if (out > 0) { p.x -= x * out; p.z -= z * out; } } }
