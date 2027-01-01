// Base building on a 3 m grid. Walls snap to cell edges and stack; fires, benches and torches go anywhere.
import * as THREE from 'three';
import { BUILDS } from './data.js';
import { G, canPay, pay, toast, save } from './state.js';
import { heightAt, root, dirty, altars } from './world.js';
import { model, MAT } from './util.js';
import { sfx } from './audio.js';
const W = 0x8a6238, W2 = 0x74502d, D = 0x5a3d24, S = 0x86827b, C = 3;
const logs = (x0, x1, y0, y1) => { const r = []; for (let y = y0 + .15, i = 0; y < y1; y += .3, i++) r.push(['cyl', [.155, .155, x1 - x0, 9], i % 2 ? W : W2, [(x0 + x1) / 2, y, 0], [0, 0, 1.5708]]); return r; };
const posts = [['cyl', [.19, .19, 3, 9], D, [-1.5, 1.5, 0]], ['cyl', [.19, .19, 3, 9], D, [1.5, 1.5, 0]]], planks = y => [0, 1, 2, 3, 4, 5].map(i => ['box', [3, .14, .48], i % 2 ? W : W2, [0, y, -1.25 + i * .5]]);
const stonesRing = Array.from({ length: 9 }, (_, i) => ['dode', [.17], i % 2 ? S : 0x6f6b66, [Math.cos(i * .698) * .55, .08, Math.sin(i * .698) * .55]]);
const GEO = {
  foundation: [...planks(-.07), ['box', [2.94, 3, 2.94], S, [0, -1.66, 0]]], floor: planks(-.07), wall: [...posts, ...logs(-1.5, 1.5, 0, 3)],
  doorway: [...posts, ...logs(-1.5, -.7, 0, 3), ...logs(.7, 1.5, 0, 3), ...logs(-.7, .7, 2.4, 3)], window: [...posts, ...logs(-1.5, 1.5, 0, 1.2), ...logs(-1.5, 1.5, 2.1, 3), ...logs(-1.5, -.6, 1.2, 2.1), ...logs(.6, 1.5, 1.2, 2.1)],
  stairs: Array.from({ length: 10 }, (_, i) => ['box', [2.6, .14, .34], i % 2 ? W : W2, [0, .3 * i + .22, -1.35 + i * .3]]).concat([['box', [.14, .2, 4.2], D, [1.2, 1.4, 0], [-.785, 0, 0]], ['box', [.14, .2, 4.2], D, [-1.2, 1.4, 0], [-.785, 0, 0]]]),
  roof: [['cone', [2.35, 1.7, 4], 0x9c8644, [0, .85, 0], [0, .785, 0]], ['cone', [2.05, 1.55, 4], 0xb39a50, [0, 1.05, 0], [0, .785, 0]], ['cyl', [.05, .09, .5, 8], D, [0, 1.95, 0]]],
  campfire: [...stonesRing, ['cyl', [.07, .08, .9, 8], D, [0, .14, 0], [1.3, .3, 0]], ['cyl', [.07, .08, .9, 8], W2, [0, .16, 0], [1.3, 1.4, 0]], ['cyl', [.07, .08, .9, 8], D, [0, .18, 0], [1.3, 2.5, 0]]],
  torch: [['cyl', [.04, .055, 1.5, 8], D, [0, .75, 0]], ['cyl', [.1, .06, .22, 9], 0x3b2a1c, [0, 1.5, 0]]],
  workbench: [['box', [1.9, .12, .9], W, [0, .88, 0]], ...[[-.8, .33], [.8, .33], [-.8, -.33], [.8, -.33]].map(([x, z]) => ['cyl', [.07, .08, .85, 8], D, [x, .43, z]]), ['cyl', [.035, .035, .6, 8], W2, [-.4, 1, 0], [1.57, 0, .4]], ['box', [.28, .12, .14], S, [-.3, 1.01, -.25]], ['cyl', [.16, .16, .1, 12], D, [.5, .99, .1]]],
  furnace: [['cyl', [.62, .82, 1.2, 12], S, [0, .6, 0]], ['cyl', [.32, .6, .6, 12], 0x716c66, [0, 1.5, 0]], ['cyl', [.25, .3, .5, 12], 0x5d5853, [0, 2, 0]], ['box', [.55, .5, .2], 0x1c1412, [0, .5, .68]], ['ico', [.2, 1], 0xff8a2a, [0, .42, .7]]],
  cradle: [['box', [1, .22, 2], W2, [0, .25, 0]], ['box', [.92, .16, 1.9], 0x9a8a70, [0, .42, 0]], ['box', [.94, .12, 1.25], 0x7d2c2a, [0, .5, .3]], ['ico', [.3, 2], 0xe6dcc6, [0, .54, -.7], [0, 0, 0], [1.2, .4, .7]], ['cyl', [.06, .07, .9, 8], D, [-.48, .45, -1]], ['cyl', [.06, .07, .9, 8], D, [.48, .45, -1]]] };
const inst = {}, geo = {}, d = new THREE.Object3D();
for (const k in GEO) { geo[k] = model(GEO[k]); const m = inst[k] = new THREE.InstancedMesh(geo[k], MAT, 300); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; root.add(m); }
const flame = new THREE.InstancedMesh(model([['cone', [.22, .75, 9], 0xff7a1f, [0, .35, 0]], ['cone', [.13, .5, 9], 0xffd45a, [0, .3, 0]]]), new THREE.MeshBasicMaterial({ vertexColors: true }), 120); flame.frustumCulled = false; root.add(flame);
const graveMesh = new THREE.InstancedMesh(model([['cyl', [.38, .38, .16, 16], 0x8b8a90, [0, .75, 0], [1.57, 0, 0]], ['box', [.76, .8, .16], 0x8b8a90, [0, .35, 0]], ['ico', [.6, 2], 0x6b5136, [0, 0, .7], [0, 0, 0], [.9, .3, 1.4]]]), MAT, 40); graveMesh.frustumCulled = false; root.add(graveMesh);
export const ghost = new THREE.Mesh(geo.wall, new THREE.MeshBasicMaterial({ color: 0x66e0b0, transparent: true, opacity: .45, depthWrite: false })); ghost.visible = false;
export const lights = [new THREE.PointLight(0xff9a4a, 0, 16, 1.6), new THREE.PointLight(0xff9a4a, 0, 16, 1.6)];
let fires = [], boxes = [], flats = [];
const put = (m, i, x, y, z, r, s = 1) => { d.position.set(x, y, z); d.rotation.set(0, r, 0); d.scale.set(s, s, s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); };
export function rebuild() {
  const n = {}; for (const k in inst) n[k] = 0; fires = []; boxes = []; flats = [];
  for (const b of G.builds) {
    if (n[b.k] >= 300) continue; put(inst[b.k], n[b.k]++, b.x, b.y, b.z, b.r); if (b.k === 'campfire') fires.push({ x: b.x, y: b.y + .15, z: b.z, s: 1 }); if (b.k === 'torch') fires.push({ x: b.x, y: b.y + 1.55, z: b.z, s: .5 });
    const alongX = Math.abs(Math.cos(b.r)) > .7, box = (o, w, y0, y1) => { const cx = b.x + (alongX ? o : 0), cz = b.z + (alongX ? 0 : o); boxes.push(alongX ? [cx - w, cx + w, cz - .2, cz + .2, b.y + y0, b.y + y1] : [cx - .2, cx + .2, cz - w, cz + w, b.y + y0, b.y + y1]); };
    if (b.k === 'wall' || b.k === 'window') box(0, 1.5, 0, 3); if (b.k === 'doorway') { box(-1.1, .42, 0, 3); box(1.1, .42, 0, 3); box(0, 1.5, 2.4, 3); }
    if (b.k === 'workbench' || b.k === 'furnace') boxes.push([b.x - .8, b.x + .8, b.z - .6, b.z + .6, b.y, b.y + 1.2]); if (b.k === 'foundation') boxes.push([b.x - 1.45, b.x + 1.45, b.z - 1.45, b.z + 1.45, b.y - 3, b.y - .55]);
    if (b.k === 'foundation' || b.k === 'floor') flats.push({ x: b.x, z: b.z, y: b.y }); if (b.k === 'stairs') flats.push({ x: b.x, z: b.z, y: b.y, r: b.r });
  }
  for (const k in inst) { inst[k].count = n[k]; inst[k].instanceMatrix.needsUpdate = true; }
  graveMesh.count = Math.min(40, G.graves.length); G.graves.slice(0, 40).forEach((g, i) => put(graveMesh, i, g.x, heightAt(g.x, g.z), g.z, 0)); graveMesh.instanceMatrix.needsUpdate = true; dirty.v = true;
}
export function floorAt(x, z, feet) { // highest thing you can stand on without climbing more than a step
  let y = heightAt(x, z);
  for (const f of flats) { const dx = x - f.x, dz = z - f.z; if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) continue; let h = f.y; if (f.r !== undefined) h += THREE.MathUtils.clamp((dx * Math.sin(f.r) + dz * Math.cos(f.r) + 1.5) / 3, 0, 1) * 3; if (h > y && h < feet + .75) y = h; }
  return y;
}
export function collide(p, r, feet) {
  for (const b of boxes) { if (feet > b[5] - .1 || feet + 1.6 < b[4]) continue; const cx = Math.max(b[0], Math.min(b[1], p.x)), cz = Math.max(b[2], Math.min(b[3], p.z)), dx = p.x - cx, dz = p.z - cz, q = Math.hypot(dx, dz); if (q >= r) continue; if (q > 1e-4) { p.x += dx / q * (r - q); p.z += dz / q * (r - q); } else { const e = [[p.x - b[0], -1, 0], [b[1] - p.x, 1, 0], [p.z - b[2], 0, -1], [b[3] - p.z, 0, 1]].sort((a, c) => a[0] - c[0])[0]; p.x += e[1] * (e[0] + r); p.z += e[2] * (e[0] + r); } }
}
export const blocked = (x, y, z) => boxes.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3] && y > b[4] && y < b[5]);
export const nearFire = (x, z, r) => fires.some(f => Math.hypot(f.x - x, f.z - z) < r);
export const nearKind = (k, x, z, r = 4.5) => G.builds.find(b => b.k === k && Math.hypot(b.x - x, b.z - z) < r);
export function updateFires(pos) {
  flame.count = Math.min(120, fires.length); fires.slice(0, 120).forEach((f, i) => { d.position.set(f.x, f.y, f.z); d.rotation.set(0, G.t * 2 + i, Math.sin(G.t * 9 + i) * .1); d.scale.set(f.s, f.s * (1 + Math.sin(G.t * 13 + i * 2) * .18), f.s); d.updateMatrix(); flame.setMatrixAt(i, d.matrix); }); flame.instanceMatrix.needsUpdate = true;
  const close = fires.map(f => [Math.hypot(f.x - pos.x, f.z - pos.z), f]).filter(f => f[0] < 30).sort((a, b) => a[0] - b[0]);
  lights.forEach((l, i) => { const f = close[i]; l.intensity = f && !(G.vr && i) ? (22 + Math.sin(G.t * 11 + i) * 4) * (f[1].s > .6 ? 1 : .6) : 0; if (f) l.position.set(f[1].x, f[1].y + .9, f[1].z); });
}
const at = (k, x, z, y) => G.builds.find(b => b.k === k && Math.abs(b.x - x) < .1 && Math.abs(b.z - z) < .1 && Math.abs(b.y - y) < .2), anyOf = (ks, x, z, y) => ks.some(k => at(k, x, z, y));
function baseOf(cx, cz) { return G.builds.find(b => b.k === 'foundation' && b.x === cx && b.z === cz); }
// Where would this piece go if aimed at (x, z)? null means it can't.
export function plan(k, x, z, yaw, feet) {
  if (altars.some(a => a && Math.hypot(a.x - x, a.z - z) < 17)) return { bad: 'Too close to an altar' };
  if (BUILDS[k].free) { const y = floorAt(x, z, feet + 1); return y < .5 ? { bad: 'Not in the water' } : { k, x, z, y, r: yaw }; }
  const cx = Math.round(x / C) * C, cz = Math.round(z / C) * C, r90 = Math.round(yaw / (Math.PI / 2)) * Math.PI / 2;
  if (k === 'foundation') {
    if (baseOf(cx, cz)) return { bad: 'There is a foundation here' }; let top = -99; for (const i of [-1.5, 0, 1.5]) for (const j of [-1.5, 0, 1.5]) top = Math.max(top, heightAt(cx + i, cz + j));
    const nb = [[C, 0], [-C, 0], [0, C], [0, -C]].map(o => baseOf(cx + o[0], cz + o[1])).find(Boolean); if (nb && nb.y > top - .25 && nb.y - top < 2.4) top = nb.y - .12; if (top < .5) return { bad: 'Not in the water' }; return { k, x: cx, z: cz, y: top + .12, r: 0 };
  }
  let base = baseOf(cx, cz); if (!base) return { bad: 'Needs a foundation' };
  if (k === 'wall' || k === 'doorway' || k === 'window') {
    const dx = x - cx, dz = z - cz, alongZ = Math.abs(dx) > Math.abs(dz), wx = alongZ ? cx + Math.sign(dx) * 1.5 : cx, wz = alongZ ? cz : cz + (Math.sign(dz) || 1) * 1.5;
    for (let l = 0; l < 3; l++) { const y = base.y + l * 3; if (!anyOf(['wall', 'doorway', 'window'], wx, wz, y)) return { k, x: wx, z: wz, y, r: alongZ ? Math.PI / 2 : 0 }; } return { bad: 'Three levels is the limit' };
  }
  if (k === 'stairs') { for (let l = 0; l < 3; l++) { const y = base.y + l * 3; if (l && !at('floor', cx, cz, y)) break; if (!at('stairs', cx, cz, y)) return { k, x: cx, z: cz, y, r: r90 }; } return { bad: 'No room for stairs' }; }
  for (let l = 1; l <= 3; l++) { const y = base.y + l * 3; if (anyOf(['floor', 'roof'], cx, cz, y)) continue; const held = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(o => anyOf(['wall', 'doorway', 'window'], cx + o[0], cz + o[1], y - 3)) || [[C, 0], [-C, 0], [0, C], [0, -C]].some(o => at('floor', cx + o[0], cz + o[1], y)); return held ? { k, x: cx, z: cz, y, r: 0 } : { bad: 'Needs a wall to rest on' }; }
  return { bad: 'Three levels is the limit' };
}
export function showGhost(pl) { ghost.visible = !!pl && !pl.bad; if (ghost.visible) { ghost.geometry = geo[pl.k]; ghost.position.set(pl.x, pl.y + .01, pl.z); ghost.rotation.y = pl.r; ghost.material.color.set(canPay(BUILDS[pl.k].cost) ? 0x66e0b0 : 0xe2402a); } }
export function place(pl) {
  if (!pl || pl.bad) { toast(pl?.bad || 'Aim at the ground'); sfx.no(); return false; } if (!canPay(BUILDS[pl.k].cost)) { toast('Not enough materials'); sfx.no(); return false; }
  pay(BUILDS[pl.k].cost); G.builds.push({ k: pl.k, x: pl.x, y: pl.y, z: pl.z, r: pl.r }); rebuild(); sfx.place(); save(); return true;
}
export function demolish(x, y, z) {
  const b = G.builds.map(b => [Math.hypot(b.x - x, (b.y + (/wall|door|window|stairs/.test(b.k) ? 1.5 : .2) - y) * .8, b.z - z), b]).filter(e => e[0] < 2.4).sort((a, c) => a[0] - c[0])[0]; if (!b) { toast('Nothing to take down here'); return; }
  G.builds.splice(G.builds.indexOf(b[1]), 1); for (const [k, n] of Object.entries(BUILDS[b[1].k].cost)) G.life.inv[k] = (G.life.inv[k] || 0) + Math.ceil(n / 2); rebuild(); sfx.fell(); save();
}
