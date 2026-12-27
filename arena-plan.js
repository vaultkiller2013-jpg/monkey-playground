// Become the Monster, as plain data: the theatre where everyone waits and votes, and the three maps. arena.js draws all of it and rounds.js runs the game in it.
// Every wall, crate and boardwalk is written down once, here, and both what you see and what stops you are made from it.
// All of it lies far away from the rest of the world, each place on its own. To add a map, write a function like yard() and add a line to ARENAS.
import { inHub, keepInHub, hubSolids } from './hub-plan.js';
import { inStudio, keepInStudio, studioSolids, frontSolids } from './studio-plan.js';
export const OPEN = false; // whether players can get in. While this is false the door in the lobby is boarded up; make it true to open the mode again
export const STAGE = { x: -300, z: 0, hx: 10.5, hz: 8, h: 5.2 };                                       // the theatre: its middle, half its size, and its height
export const HALF = 28;                                                                               // half of how wide a map is
const { min, max, abs, hypot, floor, PI, sin, cos } = Math;

// Collects what a place is made of. x, z are measured from its middle. tex, tint: how it looks (frames.js). k: how often the picture repeats in a metre
function kit(X, Z) {
  const K = { x: X, z: Z, boxes: [], posts: [], planks: [], rods: [], lamps: [], deco: [], high: [] };
  // a box from its middle, its foot, and its size. o: { tint, k, sound, low: a giant steps over it and cameras look over it, under: another look for its bottom, crate: with battens round its edges, ghost: solid but not drawn (something in deco is), air: drawn but not solid }
  K.box = (x, y, z, w, h, d, tex, o = {}) => { K.boxes.push({ x0: X + x - w / 2, x1: X + x + w / 2, y0: y, y1: y + h, z0: Z + z - d / 2, z1: Z + z + d / 2, tex, sound: o.sound ?? (tex === 'steel' || tex === 'rust' || tex === 'hazard' ? 'metal' : tex === 'oak' || tex === 'boards' ? 'wood' : 'wall'), ...o }); return K; };
  K.post = (x, z, r, top, tex, o = {}) => { K.posts.push({ x: X + x, z: Z + z, r, top, climbTo: 0, tex, ...o }); return K; };
  K.plank = (a, b, w, tex, o = {}) => { const p = q => [X + q[0], q[1], Z + q[2]]; K.planks.push([p(a), p(b), w, { t: .14, sound: tex === 'steel' || tex === 'hazard' ? 'metal' : 'wood', tex, ...o }]); return K; };
  K.rod = (a, b, r, tex, o = {}) => { K.rods.push([[X + a[0], a[1], Z + a[2]], [X + b[0], b[1], Z + b[2]], r, { tex, ...o }]); return K; };
  K.lamp = (x, y, z, c, p = 1) => { K.lamps.push({ x: X + x, y, z: Z + z, c, p }); return K; };
  K.add = (kind, x, z, o = {}) => { K.deco.push({ kind, x: X + x, z: Z + z, ...o }); return K; };
  K.up = (x, y, z) => { K.high.push({ x: X + x, y, z: Z + z }); return K; }; // a place for a job that is not on the ground
  return K;
}
const dice = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };

// ---- 1. The Rust Yard: a freight yard at night, with containers to run between, a train you can hide in, and a warehouse with a catwalk round it
function yard(X, Z) {
  const K = kit(X, Z), H = HALF, CAN = [0xff8a52, 0x74b9dc, 0xd2d874, 0xd97b9a, 0xffcb62, 0x86cf9e];
  for (const s of [-1, 1]) { K.box(s * (H + .2), 0, 0, .4, 5, H * 2 + .8, 'steel', { tint: 0x6c7f88, k: .3 }); K.box(0, 0, s * (H + .2), H * 2, 5, .4, 'steel', { tint: 0x6c7f88, k: .3 }); }
  // containers: 2.5 wide and high, 6 long. turned: lies across. open: you can run through it. up: stands on another one
  const can = (x, z, i, { turned = false, open = false, up = 0 } = {}) => {
    const o = { tint: CAN[i % 6], k: .4, sound: 'metal' }, w = 2.5, l = 6, y = up * 2.5, b = (a, c, sy, sh, sw, sl) => turned ? K.box(x + c, y + sy, z + a, sl, sh, sw, 'steel', o) : K.box(x + a, y + sy, z + c, sw, sh, sl, 'steel', o);
    if (!open) b(0, 0, 0, w, w, l); else { b(-1.21, 0, 0, w, .08, l); b(1.21, 0, 0, w, .08, l); b(0, 0, w - .08, .08, w - .16, l); } K.add(open ? 'mouth' : 'ribs', x, z, { y, w, h: w, l, turned, tint: CAN[i % 6] });
  };
  can(20, -19, 0); can(20, -19, 3, { up: 1 }); can(24, -11, 1, { open: true }); can(16, -10, 2, { turned: true }); can(23, -2, 4); can(17, 2, 5, { open: true }); can(23.4, 6, 0, { turned: true }); can(16, 11, 1); can(16, 11, 2, { up: 1 }); can(23, 17, 3, { open: true }); can(12, 20, 4, { turned: true }); can(10, -22, 5, { turned: true, open: true });
  can(-3, -17, 1, { turned: true }); can(-6, 14, 2, { turned: true, open: true }); can(-6, 19.4, 0, { turned: true }); can(-23.5, 12, 4); can(-23.5, -14, 5, { open: true }); can(-20.6, -22, 3, { turned: true }); can(13.1, -1, 3);
  // the train: two boxcars with their doors open, and a flat wagon between them
  K.add('rails', -14.5, 0, { l: H * 2 }); K.add('rails', -20.5, 6, { l: 36 });
  const wagon = (z, i, flat) => {
    const x = -14.5, o = { tint: [0x8c4a34, 0x55606a, 0x6f6a3c][i], k: .45, sound: 'wood' }; K.box(x, .3, z, 2.9, .2, 8, 'oak', { k: .5, tint: 0x9a8a78 }); K.add('wheels', x, z, { l: 8 });
    if (flat) { K.box(x - .5, .5, z - 2.2, 1.4, 1.2, 1.4, 'oak', { crate: true }); K.box(x + .4, .5, z + 1.8, 1.6, .9, 2, 'oak', { tint: 0xd0b48c, crate: true }); } else {
      for (const s of [-1, 1]) { for (const e of [-1, 1]) K.box(x + s * 1.39, .5, z + e * 2.7, .12, 2.6, 2.6, 'oak', o); K.box(x, .5, z + s * 3.94, 2.66, 2.6, .12, 'oak', o); } K.box(x, 3.1, z, 3, .12, 8.1, 'steel', { tint: 0x5b5f60, k: .4 }); }
    for (const s of [-1, 1]) K.plank([x + s * 2.65, .02, z], [x + s * 1.4, .5, z], 1.5, 'hazard', { t: .08 });
  }; wagon(-17, 0); wagon(-6.5, 1, true); wagon(7, 2); for (const [x, z] of [[-14.5, 22.5], [-20.5, 24.4], [-20.5, -12.5]]) K.box(x, 0, z, 2.6, 1.1, .5, 'hazard', { k: 1 });
  // the warehouse
  const w = (x, y, z, a, b, c) => K.box(x, y, z, a, b, c, 'brick', { k: .5 }); for (const z of [-8, 6]) { w(-4.45, 0, z, 4.9, 4.4, .3); w(4.45, 0, z, 4.9, 4.4, .3); w(0, 3, z, 4, 1.4, .3); } w(-7.05, 0, -5.075, .3, 4.4, 6.15); w(-7.05, 0, 3.7, .3, 4.4, 4.9); w(-7.05, 3, -.35, .3, 1.4, 3.3); w(7.05, 0, -1, .3, 4.4, 14.3); K.box(0, 4.4, -1, 14.6, .2, 14.6, 'steel', { tint: 0x565c5e, k: .3 });
  K.box(0, 0, -1, 13.8, .03, 13.7, 'plaster', { tint: 0x67675f, k: .3 }); // a concrete floor
  for (const [x, z, n] of [[-4.2, -5, 3], [-4.2, 2.6, 3], [3.6, -4.6, 2], [3.4, 2.4, 3]]) { K.box(x, 0, z, 3.6, 2.1, .8, 'oak', { ghost: true }); K.add('rack', x, z, { w: 3.6, h: 2.1, l: .8, goods: 'boxes', top: n }); } K.box(.2, 0, -1.4, 1.2, 1, 1.2, 'oak', { crate: true }); K.box(1.3, 0, -.9, .8, .8, .8, 'oak', { crate: true }); K.box(.4, 1, -1.3, .8, .7, .8, 'oak', { crate: true });
  // the catwalk along its east side, a ramp at both ends, and a bridge to a container
  K.box(8.2, 2.36, -1, 1.7, .14, 14.6, 'hazard', { k: .8 }); K.plank([8.2, .02, 13.6], [8.2, 2.5, 6.2], 1.6, 'steel'); K.plank([8.2, .02, -15.6], [8.2, 2.5, -8.2], 1.6, 'steel'); K.box(10.445, 2.36, -1, 2.79, .14, 1.5, 'hazard', { k: .8 }); for (const z of [-7.6, -2.9, 1, 5.6]) K.post(8.95, z, .07, 2.36, 'steel'); for (const z of [-5.2, 3.4]) { K.box(9.02, 3.1, z, .06, .08, 5.2, 'steel', { sound: 'metal' }); K.add('stands', 9.02, z, { y: 2.5, h: .62, l: 5.2, n: 5 }); }
  K.up(8.2, 2.5, 4).up(8.2, 2.5, -6).up(13.1, 2.5, -1).up(-14.5, .5, 7).up(-14.5, .5, -17).up(-14.5, .5, -5);
  // small things, some of them stacked like stairs
  for (const [x, z, h] of [[18.2, 7.6, .8], [19.5, 8.2, .8], [14, 6.2, 1.3], [-1, 22.4, 1], [-10, -10, 1.2], [-10, 9.2, 1], [21.4, -14.6, 1], [5, 10.4, 1.1], [-19, 1, 1.2], [-18, 2.1, .8], [3, -12, .9], [11.6, 8.2, 1]]) K.box(x, 0, z, 1.1, h, 1.1, 'oak', { k: .9, crate: true });
  for (const [x, z] of [[10.8, 14.4], [11.5, 14.1], [11.1, 15], [-9.6, -13.2], [-9, -13.6], [-19.2, -7], [-19.8, -7.4], [19.8, 24], [20.4, 24.4], [4.8, 24.8], [-10.8, 24], [26, -24]]) K.post(x, z, .3, .92, 'rust', { climbTo: 0 });
  for (const [x, z] of [[-25, 25], [25, 24.6], [-25, -25], [25.6, -15.6], [-10.3, 0], [11.4, 3]]) { K.post(x, z, .16, 6.6, 'steel'); K.add('mast', x, z, { h: 6.6 }); K.lamp(x, 6.4, z, [1, .74, .42], 4.2); } K.lamp(0, 3.9, -1, [1, .82, .55], 2).lamp(-4.4, 3.9, -1, [1, .82, .55], 1.1).lamp(4.4, 3.9, -1, [1, .82, .55], 1.1).lamp(-14.5, 2.9, 7, [.5, .8, 1], .55).lamp(-14.5, 2.9, -17, [1, .4, .3], .5);
  K.add('puddle', 4, 17, { r: 2.2 }).add('puddle', -10.4, -5.4, { r: 1.6 }).add('puddle', 19.6, -5, { r: 1.5 }).add('puddle', 0, -21.5, { r: 2 });
  return Object.assign(K, { start: { x: X, z: Z + 24.4, yaw: PI }, den: { x: X, z: Z - 24.8, yaw: 0 }, floor: 'gravel', floorK: .62, floorTint: 0xffffff, floorSound: 'dirt', ambient: [.32, .34, .43], fog: [0x141a26, 8, 58], sky: [0x0b1020, 0x3a2b2e], moon: .5 });
}

// ---- 2. Blackwater: a drowned forest with boardwalks, huts and a lookout. The fog is thick, and the trees are easy to hide behind
function swamp(X, Z) {
  const K = kit(X, Z), H = HALF, r = dice(4711), taken = [];
  const deck = (x, z, w, d) => { K.box(x, 0, z, w, .14, d, 'boards', { k: .55 }); taken.push([x, z, max(w, d) / 2 + .6, w / 2 + .5, d / 2 + .5]); K.add('piles', x, z, { w, d }); };
  deck(0, 12.9, 1.8, 18.8); deck(0, -12.8, 1.8, 18.6); deck(-11.25, 0, 14.9, 1.8); deck(10.1, 0, 12.6, 1.8); deck(-17, -9.45, 1.7, 17.1); deck(-8.525, -17.15, 15.25, 1.7); deck(18.4, 9.525, 1.7, 15.05); deck(9.225, 16.2, 16.65, 1.7); // each one ends where a hut or another one begins
  // a hut: floor, walls with gaps for doors, windows that let light out, and a crooked roof. doors: which sides are open (n, e, s, w)
  const hut = (x, z, w, d, doors, tint) => {
    K.box(x, 0, z, w + .6, .15, d + .6, 'boards', { k: .5 }); taken.push([x, z, max(w, d) / 2 + 1, w / 2 + 1.1, d / 2 + 1.1]); const o = { tint, k: .55 }, h = 2.7, wall = (side, along, cx, cz, isX) => { const g = 1.9, b = (c, l, y, hh) => isX ? K.box(cx + c, y, cz, l, hh, .16, 'boards', o) : K.box(cx, y, cz + c, .16, hh, l, 'boards', o); if (doors.includes(side)) { const l = (along - g) / 2; b(-(g + l) / 2, l, .15, h); b((g + l) / 2, l, .15, h); b(0, g, 2.45, .4); } else { const q = (along - 1.3) / 2; b(-(1.3 + q) / 2, q, .15, h); b((1.3 + q) / 2, q, .15, h); b(0, 1.3, .15, 1); b(0, 1.3, 2.05, .8); } };
    wall('n', w, x, z - d / 2, true); wall('s', w, x, z + d / 2, true); wall('w', d, x - w / 2, z, false); wall('e', d, x + w / 2, z, false); K.box(x, 2.85, z, w + .9, .14, d + .9, 'boards', { tint: 0x5d4a3a, k: .5 }); K.add('roof', x, z, { w: w + 1.1, d: d + 1.1, y: 2.95 }); K.lamp(x, 2.35, z, [1, .68, .32], 2.2); K.add('lantern', x, z, { y: 2.55 });
  };
  hut(0, 0, 7, 6.4, 'nsew', 0x8d7a5e); hut(-17, -20.6, 6, 4.6, 'es', 0x6f7f6a); hut(19.4, -1, 5.4, 5.4, 'ws', 0x8a6a58); hut(-18.6, 15, 5, 5, 'en', 0x74685a);
  K.box(-1.8, .15, -1.4, 1.6, .75, .9, 'oak', { crate: true }).box(2.2, .15, 1.5, .9, 1, .9, 'oak', { crate: true }).box(-19, .15, -21.6, 1.4, .8, .8, 'oak', { crate: true }).box(20.9, .15, -2.6, 1.1, 1.3, 1.1, 'oak', { crate: true }).box(-20, .15, 16.4, 1.2, .9, 1.2, 'oak', { crate: true });
  // the lookout, with a long ramp up to it
  K.box(12, 2.46, -16, 4.6, .14, 4.6, 'boards', { k: .5 }); taken.push([12, -16, 3.6, 3.4, 3.4], [6.4, -16, 4, 4.4, 1.6]); for (const a of [-2.1, 2.1]) for (const b of [-2.1, 2.1]) K.post(12 + a, -16 + b, .13, 5, 'log', {}); K.box(12, 5, -16, 5.2, .12, 5.2, 'boards', { tint: 0x5d4a3a, k: .5 }); K.plank([2.6, .1, -16], [9.8, 2.6, -16], 1.6, 'boards'); K.box(12, 2.6, -18.2, 4.4, .75, .1, 'boards', { low: true }).box(14.2, 2.6, -16, .1, .75, 4.4, 'boards', { low: true }); K.lamp(12, 4.5, -16, [1, .7, .36], 1.4).add('lantern', 12, -16, { y: 4.75 });
  K.up(12, 2.6, -16);
  // hollow logs and stones across the water
  for (const [ax, az, bx, bz, q] of [[-9, 8, -4, 11.6, .42], [5, -7.6, 9.6, -9.8, .4], [-24, 3, -21, 8, .45], [8, 6, 13, 9.4, .38], [-9.4, -10.6, -5, -7.2, .4], [21, 19, 25, 14, .42], [22, -11, 19, -16, .4]]) { K.rod([ax, q * .75, az], [bx, q * .8, bz], q, 'bark'); taken.push([(ax + bx) / 2, (az + bz) / 2, 3.4, 3, 3]); }
  // trees: thick enough to stand behind. Every one is easy to hold on to
  const clear = (x, z, m) => !taken.some(([a, b, , w, d]) => abs(x - a) < w + m && abs(z - b) < d + m) && hypot(x, z - 24) > 3.4 && hypot(x, z + 24) > 3.4; let n = 0; for (let i = 0; i < 900 && n < 62; i++) { const a = r() * PI * 2, q = Math.sqrt(r()) * (H - 1.4), x = cos(a) * q, z = sin(a) * q, R = .28 + r() * .34; if (!clear(x, z, R) || K.posts.some(p => hypot(p.x - X - x, p.z - Z - z) < 2.9)) continue; K.post(x, z, R, 9, 'bark', { climbTo: 2.3, sound: 'bark' }); K.add('tree', x, z, { r: R, h: 7 + r() * 4, a: r() * 6, s: r() }); n++; }
  for (let i = 0, m = 0; i < 400 && m < 34; i++) { const a = r() * PI * 2, q = Math.sqrt(r()) * (H - 2), x = cos(a) * q, z = sin(a) * q; if (!clear(x, z, .5)) continue; K.add('reeds', x, z, { a: r() * 6, s: .8 + r() * .7 }); m++; } for (let i = 0, m = 0; i < 300 && m < 16; i++) { const a = r() * PI * 2, q = Math.sqrt(r()) * (H - 3), x = cos(a) * q, z = sin(a) * q; if (!clear(x, z, .3)) continue; K.add('shrooms', x, z, { a: r() * 6, s: .8 + r() * .8 }); if (m % 2) K.lamp(x, .3, z, [.2, 1, .75], .22); m++; }
  for (const [x, z, s] of [[-6, 20, 3.4], [7.6, -21, 3.6], [-22, -3, 3], [14, 21.6, 3], [-12, 6, 2.8], [23, 5, 3], [.4, 24.6, 4.4], [-.4, -24.6, 4.4], [-24, -14, 3], [6, 9, 2.6], [15, -8, 3]]) K.add('bank', x, z, { r: s }); K.box(6.6, 0, 21.4, 1.4, .55, 3.6, 'boards', { low: true, ghost: true }).add('boat', 6.6, 21.4, {});
  for (const [x, z] of [[1.3, 8], [-1.3, 18], [1.3, -11], [-8, 1.3], [9, -1.3], [-17.9, -13], [17.5, 13], [-12, -18.1], [5, 17.1]]) { K.post(x, z, .06, 1.9, 'log'); K.add('lantern', x, z, { y: 1.95 }); K.lamp(x, 1.8, z, [1, .66, .3], .8); }
  return Object.assign(K, { round: true, start: { x: X, z: Z + 24, yaw: PI }, den: { x: X, z: Z - 24, yaw: 0 }, floor: 'mud', floorK: .22, floorTint: 0x9fb09a, floorSound: 'dirt', ambient: [.17, .27, .28], fog: [0x15292b, 3, 34], sky: [0x0a1a1f, 0x2a4a48], moon: .75, water: .045 });
}

// ---- 3. The Night Mall: closed for years, but the signs are still on. Two floors, two escalators, and shops that all connect at the back
export const SHOPS = [['TOYS', '#ff7ac8'], ['ARCADE', '#7af0ff'], ['SHOES', '#ffe27a'], ['NOODLES', '#ff9a6a'], ['RECORDS', '#b79aff'], ['PETS', '#9affb0'], ['CAKES', '#ffb8d8'], ['CAMPING', '#a8e07a']];
function mall(X, Z) {
  const K = kit(X, Z), H = HALF, W = 24, UP = 3.2, wall = { k: .35, tint: 0xe9e2ee }, pink = 0xf3cfdc, mint = 0xc9e8dc;
  for (const s of [-1, 1]) { K.box(s * (W + .2), 0, 0, .4, 6.6, H * 2 + .8, 'plaster', wall); K.box(0, 0, s * (H + .2), W * 2, 6.6, .4, 'plaster', wall); } K.box(0, 6.6, 0, W * 2 + .8, .3, H * 2 + .8, 'plaster', { k: .3, tint: 0xb9b4cc, sound: 'wall' });
  for (const s of [-1, 1]) {
    K.box(s * 16.5, UP - .22, 0, 15, .22, H * 2, 'mall', { k: .25, tint: s < 0 ? 0xffe6ee : 0xe4f6f0, sound: 'tile', under: 'plaster' }); // the upper floor
    const front = 12.1; for (let i = 0; i < 4; i++) { // four shops on each side
      const z = -21 + i * 14, id = (s < 0 ? 0 : 4) + i, tint = s < 0 ? pink : mint; K.box(s * front, 0, z - 4.6, .2, UP - .22, 4.8, 'plaster', { tint, k: .4 }); K.box(s * front, 0, z + 5.6, .2, UP - .22, 2.8, 'plaster', { tint, k: .4 }); K.box(s * front, 2.5, z + 1, .2, .48, 6.4, 'plaster', { tint, k: .4 }); K.box(s * front, 0, z + 3, .1, .5, 2.4, 'plaster', { tint, k: .4, low: true }); K.add('glass', s * front, z + 3, { l: 2.4 });
      K.add('sign', s * (front - .13), z + 1, { id, y: 2.74, side: s }); K.lamp(s * (front - 1), 2.5, z + 1, [[1, .45, .78], [.45, .92, 1], [1, .86, .45], [1, .58, .36], [.70, .58, 1], [.55, 1, .68], [1, .7, .84], [.66, .92, .5]][id], 1.7); K.lamp(s * 18, 2.6, z, [1, .9, .8], [.8, .3, .7, .45][i]);
      if (i < 3) { K.box(s * 16.1, 0, z + 7, 7.8, UP - .22, .2, 'plaster', { tint: 0xf1ecf4, k: .4 }); K.box(s * 23.3, 0, z + 7, 1.4, UP - .22, .2, 'plaster', { tint: 0xf1ecf4, k: .4 }); K.box(s * 21.3, 2.5, z + 7, 2.6, .48, .2, 'plaster', { tint: 0xf1ecf4, k: .4 }); } // with a way through at the back
      const m = x => s * x; if (id === 0) { K.box(m(17), 0, z - 3, 1.4, 1.4, 1.4, 'candy', { k: 1 }); K.box(m(18.5), 0, z - 3.4, 1.1, .8, 1.1, 'tile', { k: 1 }); K.box(m(16), 0, z + 4, 3, 1.5, .8, 'oak', { ghost: true }).add('rack', m(16), z + 4, { w: 3, h: 1.5, l: .8, goods: 'toys', tint: 0xffd76a }); K.add('blocks', m(20), z + 1, {}); } else if (id === 1) for (const [x, q] of [[15, -4.4], [16.4, -4.4], [17.8, -4.4], [15, 4.6], [16.4, 4.6], [17.8, 4.6], [22.8, -1], [22.8, .6]]) { K.box(m(x), 0, z + q, .9, 1.7, .9, 'plaster', { tint: 0x3a3458 }); K.add('arcade', m(x), z + q, { face: q > 1 && x < 20 ? PI : x > 20 ? -s * PI / 2 : 0, c: (x * 10 + q * 7) | 0 }); }
      else if (id === 2 || id === 7) for (const q of [-4, -.6, 3.2]) { K.box(m(17), 0, z + q, 4.4, 1.45, .7, 'oak', { ghost: true }).add('rack', m(17), z + q, { w: 4.4, h: 1.45, l: .7, goods: id === 2 ? 'shoes' : 'camp', tint: id === 2 ? 0xe7d3bf : 0xb8a27c }); if (id === 7 && q === -.6) K.box(m(21.3), 0, z + .2, 1.5, 1.2, 1.7, 'oak', { ghost: true, low: true }).add('tent', m(21.3), z + .2, {}); } else if (id === 3 || id === 6) { K.box(m(18), 0, z - 3.6, 5, 1.05, .9, 'tile', { k: .8 }).add('food', m(18), z - 3.6, { y: 1.05, w: 5, cakes: id === 6 }); for (const [x, q] of [[15.4, .6], [18.6, 1.4], [16.6, 4.4]]) { K.post(m(x), z + q, .55, .8, 'oak', { ghost: true }).add('table', m(x), z + q, { cakes: id === 6 }); } } else if (id === 4) for (const x of [15, 17.6, 20.2]) K.box(m(x), 0, z - 1.6, .8, 1.15, 5, 'oak', { ghost: true }).add('bin', m(x), z - 1.6, { w: .8, l: 5 }); else { K.box(m(17), 0, z - 4.6, 5.6, 1.6, 1.2, 'plaster', { ghost: true }).add('tanks', m(17), z - 4.6, { w: 5.6 }); K.box(m(16), 0, z + 3.8, 2.6, .8, 1.6, 'oak', { ghost: true }).add('baskets', m(16), z + 3.8, {}); }
    }
    // the railing upstairs, with gaps at the escalator and the bridges
    const gaps = [[-15.4, -12.6], [12.6, 15.4], s < 0 ? [-3.4, -1.6] : [1.6, 3.4]].sort((a, b) => a[0] - b[0]); let z0 = -H; for (const [a, b] of [...gaps, [H, H]]) { if (a - z0 > .2) { K.box(s * 9.08, UP, (z0 + a) / 2, .1, .95, a - z0, 'glassy', { low: true, tint: 0xbfe4f0, sound: 'metal' }); K.box(s * 9.08, UP + .95, (z0 + a) / 2, .16, .07, a - z0, 'gold', { low: true, sound: 'metal' }); } z0 = b; }
    const d = -s, zt = s * 2.5; K.box(s * 8.1, UP - .22, zt, 1.8, .22, 1.8, 'mall', { k: .25, sound: 'tile', under: 'plaster' }); K.plank([s * 8.1, .02, zt - s * 8.5], [s * 8.1, UP, zt - s * .85], 1.5, 'steel', { sound: 'metal' }); K.add('escalator', s * 8.1, zt, { s }); void d; // the escalators, which stopped long ago
    for (const z of [-24.6, -10.6, 3.4, 17.4]) K.post(s * 9.4, z, .28, UP - .22, 'plaster', { tint: 0xfaf4ff }); for (const z of [-22, -8, 6, 21]) { K.box(s * 15, UP, z, 1.2, .65, 2.6, 'plaster', { tint: 0xcfe0ea, low: true, sound: 'wall' }); K.add('plant', s * 15, z, { y: UP + .6, s: 1.1 }); } K.box(s * 19, UP, -14.6, 3.6, 2, 2.4, 'plaster', { tint: s < 0 ? 0xffc9a8 : 0xb8c8ff }).add('stall', s * 19 - s * 1.8, -14.6, { y: UP, l: 2.4, s }); K.box(s * 19.6, UP, 13, 2.4, 2, 3.4, 'plaster', { tint: s < 0 ? 0xb9f0d0 : 0xffe08a }).add('stall', s * 19.6 - s * 1.2, 13, { y: UP, l: 3.4, s });
    K.up(s * 17, UP, 0).up(s * 12, UP, -18).up(s * 12, UP, 18).up(s * 22, UP, 22);
  }
  for (const z of [-14, 14]) { K.box(0, UP - .22, z, 18, .22, 2.8, 'mall', { k: .25, sound: 'tile', under: 'plaster' }); for (const e of [-1.35, 1.35]) K.box(0, UP, z + e, 18, .9, .1, 'glassy', { low: true, tint: 0xbfe4f0, sound: 'metal' }); }
  K.post(0, 0, 2.5, .62, 'plaster', { tint: 0xd8cfe8 }).add('fountain', 0, 0, { r: 2.5 }); for (const [x, z] of [[-4.6, 8.4], [4.6, -8.4], [4.2, 9.4], [-4.2, -9.4], [0, 19], [0, -18.6]]) { K.box(x, 0, z, 1.7, .6, 1.7, 'plaster', { tint: 0xe7c9d8 }); K.add('plant', x, z, { y: .55, s: 1.5 }); } for (const [x, z] of [[0, 6], [0, -6], [-4.4, 20], [4.4, -20]]) K.box(x, 0, z, 2, .45, .6, 'oak', { ghost: true, low: true }).add('bench', x, z, {});
  K.box(4.6, 0, 18.4, 2, 2.1, 2, 'candy', { k: .5 }).add('kiosk', 4.6, 18.4, {}); K.lamp(0, 5.6, 0, [.55, .66, 1], 1.7).lamp(0, 5.6, -20, [.55, .64, 1], 1.1).lamp(0, 5.6, 20, [.55, .64, 1], 1.1); for (const s of [-1, 1]) for (const z of [-21, -7, 7, 21]) K.lamp(s * 16, 6, z, [1, .8, .9], .5);
  return Object.assign(K, { start: { x: X, z: Z + 25.4, yaw: PI }, den: { x: X, z: Z - 25.4, yaw: 0 }, wx: W, floor: 'mall', floorK: .36, floorTint: 0xffffff, floorSound: 'tile', ambient: [.15, .135, .235], fog: [0x221c38, 14, 74], sky: [0x120e24, 0x2a2350], moon: 0 });
}

// The maps you can vote for. pads: see STAGE below
export const ARENAS = [
  { id: 'yard', name: 'The Rust Yard', what: 'Containers, a dead train and a warehouse', x: -430, z: -160, make: yard },
  { id: 'swamp', name: 'Blackwater', what: 'Boardwalks and huts in thick fog', x: -430, z: 0, make: swamp },
  { id: 'mall', name: 'The Night Mall', what: 'Two floors of shops that never closed', x: -430, z: 160, make: mall },
].map(a => {
  const K = a.make(a.x, a.z), wx = K.wx ?? HALF, far = K.round ? HALF - 1.1 : HALF - .34; K.outs = [K.start, K.den].map((p, i) => ({ x: p.x, z: a.z + (i ? -far : far), dx: 0, dz: i ? 1 : -1, half: .78, h: 2.05, side: 2.05, square: true, frame: 'carnival', a: 0x35b26a, b: 0xf4ffd8 })); // the ways back to the lobby, one behind the monkeys and one behind the monster
  for (const o of K.outs) for (const s of [-1, 1]) K.posts.push({ x: o.x + s * (o.half + .2), z: o.z, r: .13, top: o.h + .25, climbTo: 0, ghost: true });
  return { ...a, ...K, wx, in: (x, z) => abs(x - a.x) < wx + 3 && abs(z - a.z) < HALF + 3 };
});
export const OUTS = ARENAS.flatMap(a => a.outs);

// ---- the theatre. pads: spots on the floor. Standing on one picks what its poster shows
export const MODES = [{ id: 'one', name: '1 MONSTER', what: 'One player is the monster' }]; // the game modes you can vote for. Only one so far
const wallPad = (x, z, dx, dz) => ({ x: STAGE.x + x, z: STAGE.z + z, dx, dz, px: STAGE.x + x + dx * 1.55, pz: STAGE.z + z + dz * 1.55 }); // on the wall, and the spot in front of it
export const PAD = .85;
export const PADS = [
  ...ARENAS.map((a, i) => ({ kind: 'map', i, ...wallPad(-10.36, -4.6 + i * 4.6, 1, 0), w: 2.9, h: 2.5, y: 2.05 })),
  { kind: 'mode', i: 0, ...wallPad(0, -7.86, 0, 1), w: 2.2, h: 1.25, y: 1.2 },
  ...Array.from({ length: 6 }, (_, i) => ({ kind: 'beast', i, ...wallPad(10.36, -5.75 + i * 2.3, -1, 0), w: 1.7, h: 2.5, y: 1.85 })),
];
export const CLOCK = { x: STAGE.x, y: 3.35, z: STAGE.z - 7.84, w: 6.2, h: 2.5 };
export const WAIT = { x: STAGE.x, z: STAGE.z + 4.4, yaw: PI };                                         // where you stand when you come in
const round = { half: 1.15, h: 2.6, side: 2.6 }, small = { half: .78, h: 2.05, side: 2.05 };
export const BACK = { x: STAGE.x, z: STAGE.z + 7.66, dx: 0, dz: -1, ...round, square: true, frame: 'carnival', a: 0x35b26a, b: 0xf4ffd8 };   // the way back to the lobby
export const DOOR = { x: 8.7, z: 26.3, dx: -1, dz: 0, ...small, square: true, frame: 'carnival', a: 0x5b2bd8, b: 0xb79bff };                 // the gamemode portal, in the lobby's east wall. It leads to the game modes room (hub-plan.js)
export const FACADE = { w: 3.7, h: 2.86 };                                                               // the red theatre front round it. It covers the window behind the door, from edge to edge
export const inStage = (x, z, m = 0) => abs(x - STAGE.x) < STAGE.hx + 1 + m && abs(z - STAGE.z) < STAGE.hz + 1 + m;
export const arenaAt = (x, z) => x > -330 ? -1 : ARENAS.findIndex(a => a.in(x, z));
export const inArenas = (x, z, m = 0) => x < -280 && (inStage(x, z, m) || inHub(x, z, m) || inStudio(x, z, m) || arenaAt(x, z) >= 0); // the game modes room (hub-plan.js) and the recording studio (studio-plan.js) belong to them too
export const spotName = (x, z) => inStage(x, z) ? 'show' : inHub(x, z) ? 'showhub' : inStudio(x, z) ? 'showfilm' : 'show' + arenaAt(x, z);                      // which of these places it is

export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], S = STAGE, b = (x0, x1, y0, y1, z0, z1, sound, more) => boxes.push({ x0: S.x + x0, x1: S.x + x1, y0, y1, z0: S.z + z0, z1: S.z + z1, sound, ...more });
  b(-S.hx - .4, S.hx + .4, S.h, S.h + .4, -S.hz - .4, S.hz + .4, 'wall'); for (const s of [-1, 1]) { b(s < 0 ? -S.hx - .4 : S.hx, s < 0 ? -S.hx : S.hx + .4, 0, S.h, -S.hz, S.hz, 'wood'); b(-S.hx, S.hx, 0, S.h, s < 0 ? -S.hz - .4 : S.hz, s < 0 ? -S.hz : S.hz + .4, 'wood'); }
  boxes.push({ x0: DOOR.x + .06, x1: 9, y0: 0, y1: FACADE.h, z0: DOOR.z - FACADE.w / 2, z1: DOOR.z + FACADE.w / 2, sound: 'wood' });
  for (const q of BENCHES) b(q.x - q.w / 2, q.x + q.w / 2, 0, .46, q.z - .27, q.z + .27, 'wood');
  for (const o of [BACK, DOOR]) for (const s of [-1, 1]) posts.push({ x: o.x + o.dz * s * (o.half + .2), z: o.z - o.dx * s * (o.half + .2), r: o === DOOR ? .13 : .22, top: o.h + .25, climbTo: 0 });
  for (const a of ARENAS) { for (const q of a.boxes) if (!q.air) { const { tex, tint, k, ghost, under, crate, ...o } = q; boxes.push(o); } for (const { tex, tint, ghost, ...o } of a.posts) posts.push(o); planks.push(...a.planks.map(([p, q, w, { tex, tint, ...o }]) => [p, q, w, o])); rods.push(...a.rods); }
  for (const q of [hubSolids(), studioSolids(), frontSolids()]) { boxes.push(...q.boxes); posts.push(...q.posts); } return { boxes, posts, planks, rods };
}
export const BENCHES = [{ x: -3.4, z: 7.3, w: 2.2 }, { x: 3.4, z: 7.3, w: 2.2 }, { x: -7.6, z: 7.3, w: 2.2 }, { x: 7.6, z: 7.3, w: 2.2 }];
// Nobody gets out, whatever pushes them
export function keepIn(p) {
  if (inStage(p.x, p.z, 2)) { p.x = min(STAGE.x + STAGE.hx - .2, max(STAGE.x - STAGE.hx + .2, p.x)); p.z = min(STAGE.z + STAGE.hz - .2, max(STAGE.z - STAGE.hz + .2, p.z)); p.y = min(p.y, STAGE.h - .6); return; }
  if (inHub(p.x, p.z, 2)) { keepInHub(p); return; } if (inStudio(p.x, p.z, 2)) { keepInStudio(p); return; } const a = ARENAS[arenaAt(p.x, p.z)]; if (!a) return; if (a.round) { const d = hypot(p.x - a.x, p.z - a.z), R = HALF - .6; if (d > R) { p.x = a.x + (p.x - a.x) * R / d; p.z = a.z + (p.z - a.z) * R / d; } return; } p.x = min(a.x + a.wx - .2, max(a.x - a.wx + .2, p.x)); p.z = min(a.z + HALF - .2, max(a.z - HALF + .2, p.z));
}

// ---- where you can walk on the ground of a map, in squares of half a metre. Jobs and the practice monkeys use it
const CELL = .5; export function walkable(a) {
  if (a.grid) return a.grid; const n = HALF * 2 / CELL, X0 = a.x - HALF, Z0 = a.z - HALF, shut = new Uint8Array(n * n), m = .3, at = (x, z) => floor((z - Z0) / CELL) * n + floor((x - X0) / CELL), mark = (x0, x1, z0, z1, f) => { for (let j = max(0, floor((z0 - Z0) / CELL)); j <= min(n - 1, floor((z1 - Z0) / CELL)); j++) for (let i = max(0, floor((x0 - X0) / CELL)); i <= min(n - 1, floor((x1 - X0) / CELL)); i++) if (f(X0 + (i + .5) * CELL, Z0 + (j + .5) * CELL)) shut[j * n + i] = 1; };
  for (const b of a.boxes) if (!b.air && b.y0 < 1.15 && b.y1 > .2) mark(b.x0 - m, b.x1 + m, b.z0 - m, b.z1 + m, (x, z) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m); for (const p of a.posts) if (p.top > .2) mark(p.x - p.r - m, p.x + p.r + m, p.z - p.r - m, p.z + p.r + m, (x, z) => hypot(x - p.x, z - p.z) < p.r + m);
  for (const [p, q, w] of a.planks) mark(min(p[0], q[0]) - w, max(p[0], q[0]) + w, min(p[2], q[2]) - w, max(p[2], q[2]) + w, (x, z) => { const dx = q[0] - p[0], dz = q[2] - p[2], l = hypot(dx, dz), t = ((x - p[0]) * dx + (z - p[2]) * dz) / l, o = abs((x - p[0]) * dz - (z - p[2]) * dx) / l; return t > -.3 && t < l + .3 && o < w / 2 + m; }); for (const [p, q, r] of a.rods) mark(min(p[0], q[0]) - r - m, max(p[0], q[0]) + r + m, min(p[2], q[2]) - r - m, max(p[2], q[2]) + r + m, (x, z) => { const dx = q[0] - p[0], dz = q[2] - p[2], t = min(1, max(0, ((x - p[0]) * dx + (z - p[2]) * dz) / (dx * dx + dz * dz))); return hypot(x - p[0] - dx * t, z - p[2] - dz * t) < r + m; });
  if (a.round) mark(X0, X0 + HALF * 2, Z0, Z0 + HALF * 2, (x, z) => hypot(x - a.x, z - a.z) > HALF - 1); else mark(X0, X0 + HALF * 2, Z0, Z0 + HALF * 2, (x, z) => abs(x - a.x) > a.wx - .5 || abs(z - a.z) > HALF - .5);
  // how far every square is from one place, counted in steps over the ground
  const steps = (x, z) => { const D = new Int16Array(n * n).fill(-1), Q = new Int32Array(n * n); let h = 0, t = 0; const s = at(x, z); D[s] = 0; Q[t++] = s; while (h < t) { const c = Q[h++], i = c % n; for (const d of [i ? -1 : 0, i < n - 1 ? 1 : 0, -n, n]) { const e = c + d; if (!d || e < 0 || e >= n * n || shut[e] || D[e] >= 0) continue; D[e] = D[c] + 1; Q[t++] = e; } } return D; }, D0 = steps(a.start.x, a.start.z);
  const open = (x, z) => { const c = at(x, z); return c >= 0 && c < n * n && D0[c] >= 0; }, wide = (x, z) => [-.6, 0, .6].every(i => [-.6, 0, .6].every(j => open(x + i, z + j))), spots = [], r = dice(99);
  for (let z = Z0 + 2; z < Z0 + HALF * 2 - 1; z += 3.6) for (let x = X0 + 2; x < X0 + HALF * 2 - 1; x += 3.6) for (let t = 0; t < 4; t++) { const px = x + r() * 2.6, pz = z + r() * 2.6; if (wide(px, pz) && hypot(px - a.start.x, pz - a.start.z) > 7 && hypot(px - a.den.x, pz - a.den.z) > 8) { spots.push({ x: px, z: pz, y: 0 }); break; } }
  return a.grid = { n, steps, open, spots: [...spots, ...a.high], cell: at, next(D, x, z) { const c = at(x, z), i = c % n; let best = c, b = D[c] < 0 ? 1e9 : D[c]; for (const dz of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { if (i + dx < 0 || i + dx >= n) continue; const e = c + dz * n + dx; if (e < 0 || e >= n * n || D[e] < 0) continue; if (dx && dz && (D[c + dx] < 0 || D[c + dz * n] < 0)) continue; if (D[e] < b) { b = D[e]; best = e; } } return { x: X0 + (best % n + .5) * CELL, z: Z0 + (floor(best / n) + .5) * CELL, left: b }; } };
}
