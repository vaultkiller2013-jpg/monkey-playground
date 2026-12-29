// The jungle clearing: ground, trees, stumps, rocks and grass, plus the shapes the player can touch.
import { createNear } from './fast.js';
import { LITE, HEADSET } from './device.js';
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const Matt = LITE || HEADSET.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches ? ({ roughness, ...o }) => new T.MeshLambertMaterial(o) : o => new T.MeshStandardMaterial(o); // leaves and grass fill the whole view and never shine, so smaller graphics chips get a simpler material for them
const mix = list => { let s = 11; for (let i = list.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1), t = list[i]; list[i] = list[j]; list[j] = t; } return list; }; // in no order, so that the first half of a list is a thinner version of the whole
let seed = 7; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const n2 = (x, z) => Math.sin(x * .9 + Math.sin(z * 1.3) * 1.2) * Math.sin(z * .8 + Math.sin(x * 1.1));
import { computerBoxes } from './computer.js';
import { inFacility } from './facility-plan.js';
import { inSector, S as SECTOR } from './sector-plan.js';
import { inDream, dreamGround, keepIn, dreamSolids } from './dream-plan.js';
import { inHollow, height, keepIn as inForest, solids as hollowSolids } from './hollow-plan.js';
import { inPines, height as pinesHeight, keepIn as inBigForest } from './pines-plan.js';
import { inCarnival, keepIn as inLotKeep } from './carnival-plan.js';
import { inFrost, height as frostHeight, keepIn as inPassKeep } from './frost-plan.js';
import { inDesert, height as desertHeight, keepIn as inDesertKeep } from './desert-plan.js';
import { inMoon, height as moonHeight, keepIn as onMoonKeep } from './moon-plan.js';
import { inFalls, height as fallsHeight, keepIn as inValley } from './falls-plan.js';
import { inSea, height as seaHeight, keepIn as inReef } from './sea-plan.js';
import { inWaste, height as wasteHeight, keepIn as inWasteland } from './waste-plan.js';
import { inPortals, keepIn as inHall, solids as portalSolids } from './portals-plan.js';
import { inArenas, keepIn as inShow, solids as arenaSolids } from './arena-plan.js';
import { radioBox } from './radio.js';
import { inShop, level } from './shop-plan.js';
import { plank, rod, createShapes } from './shapes.js';
import { buildCourse } from './forest.js';
import { XMAS } from './xmas-plan.js';
import { NYE, melt } from './newyear-plan.js';
import { detail, wear, wornMaterial, BARK, LEAF, STONE } from './surfaces.js';
export const EDGE = 36, MID = -8; // how far you can go, measured from the point x 0, z MID
export let WATER = -.35; export const SHORE = 3.7; export const setWater = y => { WATER = y; }; // the river's surface, and how far its edge is from its middle
export const riverZ = x => -18 + 1.8 * Math.sin(x * .13 + .4);
export const byRiver = (x, z) => Math.abs(z - riverZ(x)) < 5; // hollows further away can be lower than the river, but they are dry
const { smoothstep, lerp } = T.MathUtils;
// Trails people walk: past the training course, over the bridge and into the far forest.
const TRAILS = [[[-1.5, 16.6], [-6.4, 15.4]], [[-8.9, 9.4], [-9.8, 9.2], [-12.7, 11.2]], [[-10.4, 8.6], [-10.9, 5], [-11.2, 1.8]], [[3, -8.6], [3, -12.2]], [[3, -21.4], [1, -24], [-5.5, -27.5], [-8, -33]], [[3, -21.4], [3.3, -26]], [[3.2, -24.4], [8.9, -25.2], [9.3, -32.5], [5.5, -35.5], [3.3, -38], [3.3, -44]] /* round the shop to the wasteland */, [[3, -21.4], [12, -23.6], [16.4, -24.6], [18, -31]]];
const toTrail = (x, z) => { let m = 1e9; for (const t of TRAILS) for (let i = 1; i < t.length; i++) { const [a, b] = t[i - 1], dx = t[i][0] - a, dz = t[i][1] - b, u = T.MathUtils.clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - a - dx * u, z - b - dz * u)); } return m; };
// How far this spot is from the middle of a path, in metres.
export const offPath = (x, z) => Math.min(Math.abs(Math.hypot(x, z) - 9 - n2(x * .3, z * .3) * 1.5), z > 9 && z < 24 ? Math.abs(x + 1 + Math.sin(z * .5) * .35) - .4 : 1e9, toTrail(x + n2(x, z) * .2, z) + .1);
const flat = (x, z) => { const dx = Math.max(0, Math.abs(x) - 9.3), dz = Math.max(0, 20.6 - z, z - 41.6); const bx = Math.max(0, SECTOR.x0 - x, x - SECTOR.x1), bz = Math.max(0, SECTOR.z0 - z, z - SECTOR.z1); return T.MathUtils.smoothstep(Math.min(Math.hypot(dx, dz), Math.hypot(bx, bz)), 1.2, 7); }; // 0 at the facility and Sector B, 1 out in the jungle
const land = (x, z) => level(x, z, flat(x, z) * wild(x, z));
export const ground = (x, z) => inDream(x, z) ? dreamGround(x, z) : inHollow(x, z) ? height(x, z) : inPines(x, z) ? pinesHeight(x, z) : inFrost(x, z) ? frostHeight(x, z) : inDesert(x, z) ? desertHeight(x, z) : inMoon(x, z) ? moonHeight(x, z) : inFalls(x, z) ? fallsHeight(x, z) : inSea(x, z) ? seaHeight(x, z) : inWaste(x, z) ? wasteHeight(x, z) : inCarnival(x, z) || inPortals(x, z) || inArenas(x, z) ? 0 : land(x, z); // dreamcore lies under the hills in the east, where nobody can walk, Level 2 under those in the west, Level 3 far to the north, Level 4 (flat) far to the south-east, Level 5 far to the north-west and Level 6 far to the north-east
const wild = (x, z) => {
  const r = Math.hypot(x, z - MID), d = Math.abs(z - riverZ(x)), hills = n2(x * .22, z * .22) * .55 * smoothstep(Math.hypot(x, z), 3, 14) + smoothstep(r, 34, 58) * 4.2 + smoothstep(r, 32, 66) * n2(x * .1, z * .1) * 1.6;
  if (d > 9) return hills; const bank = lerp(.05, hills, smoothstep(d, 4.5, 9)); return lerp(-2, bank, smoothstep(d, .5, 5)); // the river bed
};
const paint = (g, f) => {
  g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), k = new T.Color();
  for (let i = 0; i < p.count; i++) { f(k, p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); k.toArray(c, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
};
const weld = g => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-3); };
const rough = (g, amt, f) => { g = weld(g); // push points about without opening seams
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amt * (Math.sin(x * f + y * 2.1) * Math.cos(z * f + y * 1.3) + .5 * Math.sin((x + z) * f * 2.3)); p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals(); return g;
};

// Players stay in the clearing or inside the facility.
export const bound = p => { if (inDream(p.x, p.z)) { keepIn(p); return; } if (inHollow(p.x, p.z, .5)) { inForest(p); return; } /* no wider: the jungle's west side comes within 27 metres of its middle */ if (inPines(p.x, p.z, 4)) { inBigForest(p); return; } if (inCarnival(p.x, p.z, 4)) { inLotKeep(p); return; } if (inFrost(p.x, p.z, 4)) { inPassKeep(p); return; } if (inDesert(p.x, p.z, 4)) { inDesertKeep(p); return; } if (inMoon(p.x, p.z, 4)) { onMoonKeep(p); return; } if (inFalls(p.x, p.z, 4)) { inValley(p); return; } if (inSea(p.x, p.z, 4)) { inReef(p); return; } if (inWaste(p.x, p.z, 4)) { inWasteland(p); return; } if (inPortals(p.x, p.z, 2)) { inHall(p); return; } if (inArenas(p.x, p.z, 2)) { inShow(p); return; } const z = p.z - MID, r = Math.hypot(p.x, z), inside = m => r <= EDGE || p.z > 22 && inFacility(p.x, p.z, m) || p.y < SECTOR.top && inSector(p.x, p.z, m); if (inside(0)) { roof.x = p.x; roof.z = p.z; } else if (!inside(.5)) { if (r > EDGE + 1 && p.y > 2.4 && Math.hypot(p.x - roof.x, p.z - roof.z) < 1.5) { p.x = roof.x; p.z = roof.z; } /* flying off a roof: you stop at its edge */ else { p.x *= EDGE / r; p.z = MID + z * EDGE / r; } } };
const roof = { x: 0, z: 0 };
// Boxes: walls, ceiling and furniture. Pushes a ball at p out of them and returns the way it was pushed, or null.
const near = new T.Vector3(), away = new T.Vector3();
export function pushOut(boxes, p, r, vel) {
  let hit = false;
  for (const b of boxes) {
    if (p.x < b.x0 - r || p.x > b.x1 + r || p.y < b.y0 - r || p.y > b.y1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
    near.set(T.MathUtils.clamp(p.x, b.x0, b.x1), T.MathUtils.clamp(p.y, b.y0, b.y1), T.MathUtils.clamp(p.z, b.z0, b.z1)); away.copy(p).sub(near); let d = away.length(); if (d >= r) continue;
    if (d < 1e-6) { const s = [[p.x - b.x0, -1, 0, 0], [b.x1 - p.x, 1, 0, 0], [p.y - b.y0, 0, -1, 0], [b.y1 - p.y, 0, 1, 0], [p.z - b.z0, 0, 0, -1], [b.z1 - p.z, 0, 0, 1]].sort((m, n) => m[0] - n[0])[0]; away.set(s[1], s[2], s[3]); p.addScaledVector(away, s[0] + r); } else { away.divideScalar(d); p.addScaledVector(away, r - d); }
    if (vel) { const n = vel.dot(away); if (n < 0) vel.addScaledVector(away, -n); } hit = true;
  } return hit;
}
// The first box between two points, grown by m on every side: { t, axis, face, side }.
const AXES = 'xyz', lows = [0, 0, 0], highs = [0, 0, 0], starts = [0, 0, 0], ways = [0, 0, 0];
export function between(boxes, a, b, m, over = false) { // over: look over low things, like fences
  const ax = a.x, ay = a.y, az = a.z, bx = b.x, by = b.y, bz = b.z, x0 = Math.min(ax, bx) - m, x1 = Math.max(ax, bx) + m, y0 = Math.min(ay, by) - m, y1 = Math.max(ay, by) + m, z0 = Math.min(az, bz) - m, z1 = Math.max(az, bz) + m;
  let best = null, first = 1e9, which = 0, side = 0; starts[0] = ax; starts[1] = ay; starts[2] = az; ways[0] = bx - ax; ways[1] = by - ay; ways[2] = bz - az;
  for (const o of boxes) {
    if (o.x0 > x1 || o.x1 < x0 || o.z0 > z1 || o.z1 < z0 || o.y0 > y1 || o.y1 < y0 || over && o.low) continue; // nowhere near the line
    lows[0] = o.x0 - m; lows[1] = o.y0 - m; lows[2] = o.z0 - m; highs[0] = o.x1 + m; highs[1] = o.y1 + m; highs[2] = o.z1 + m; let t0 = 0, t1 = 1, axis = -1, s0 = 0, miss = false;
    for (let k = 0; k < 3; k++) {
      const d = ways[k], at = starts[k]; if (Math.abs(d) < 1e-7) { if (at < lows[k] || at > highs[k]) { miss = true; break; } continue; }
      const back = d < 0, u = ((back ? highs[k] : lows[k]) - at) / d, w = ((back ? lows[k] : highs[k]) - at) / d; if (u > t0) { t0 = u; axis = k; s0 = back ? 1 : -1; } if (w < t1) t1 = w; if (t0 > t1) { miss = true; break; }
    }
    if (!miss && axis >= 0 && t0 < first) { first = t0; best = o; which = axis; side = s0; }
  } if (!best) return null; const k = AXES[which]; return { t: first, axis: k, side, face: side < 0 ? best[k + '0'] - m : best[k + '1'] + m };
}

export function buildWorld(scene, facility, sector, hollow, pines, christmas = null, carnival = null, pass = null, luna, dunes, valley, reef, waste) {
  const before = new Set(scene.children); // christmas: xmas.js or newyear.js, or null for the normal jungle. carnival, pass: Level 4 and Level 5, or null if they failed to build
  const colliders = [], canopies = [], shapes = [], solid = [], leaves = [], leafAt = [], thick = [];
  // In a headset, leaves and grass far from you are fewer: most of them would be smaller than a dot on the screen
  const far = (m, eye) => { if (!eye) return 1; const b = m.boundingSphere, d = Math.hypot(eye.x - b.center.x, eye.z - b.center.z) - b.radius; return d < 1 ? 1 : Math.max(.4, 1 - (d - 1) * .06); }, thin = eye => { for (const m of thick) m.count = Math.round(m.userData.full * far(m, eye)); grass.thin(eye); };
  const shuffle = m => { const n = m.userData.full = m.count, o = mix(Array.from({ length: n }, (_, i) => i)), a = m.instanceMatrix.array.slice(), c = m.instanceColor.array.slice(); o.forEach((k, i) => { m.instanceMatrix.array.set(a.subarray(k * 16, k * 16 + 16), i * 16); m.instanceColor.array.set(c.subarray(k * 3, k * 3 + 3), i * 3); }); };
  const at = (g, x, y, z, ry = 0) => g.applyMatrix4(new T.Matrix4().makeRotationY(ry).setPosition(x, y, z));
  // ground
  const N = 148, line = (i, mid) => { const t = i / N * 2 - 1, a = Math.abs(t); return mid + Math.sign(t) * (a < .82 ? a * 56 : 45.9 + ((a - .82) / .18) ** 2 * 74 + (a - .82) * 30); }; // fine where you walk, coarse far away
  const gg = new T.PlaneGeometry(1, 1, N, N).rotateX(-Math.PI / 2), gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) { gp.setX(i, line(i % (N + 1), 0)); gp.setZ(i, line(Math.floor(i / (N + 1)), MID)); }
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); gp.setY(i, land(x, z) - (inFacility(x, z) || inShop(x, z) ? .12 : inSector(x, z, 1) ? .6 : 0)); }
  gg.computeVertexNormals(); const gc = new Float32Array(gp.count * 3), k = new T.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), t = .5 + .5 * n2(x * .5 + 3, z * .5), way = 1 - smoothstep(offPath(x, z), .5, 1.5), sand = 1 - smoothstep(gp.getY(i), WATER + .02, WATER + .3);
    k.setRGB(.07 + .07 * t, .19 + .09 * t, .025).lerp(new T.Color(.27, .16, .075), way * .85); if (sand && Math.abs(z - riverZ(x)) < 6) k.lerp(new T.Color(.30 + .08 * t, .24 + .06 * t, .14), sand); if (XMAS) { const deep = Math.abs(z - riverZ(x)) < 6 ? sand : 0, lit = Math.exp(-(((x - .6) ** 2 + (z - .4) ** 2) / 34)); k.setRGB(.62 + .09 * t, .72 + .08 * t, .90 + .05 * t).lerp(new T.Color(.50, .55, .68), way * .75).lerp(new T.Color(.26, .33, .43), deep * .8).lerp(new T.Color(1.25, .86, .56), lit * .5); } /* snow, trodden paths, and the glow of the giant tree */ k.toArray(gc, i * 3);
  }
  gg.setAttribute('color', new T.BufferAttribute(gc, 3));
  const soil = new T.MeshLambertMaterial({ vertexColors: true });
  soil.onBeforeCompile = s => { // fine speckle so the ground never looks flat up close
    s.uniforms.uDetail = { value: detail() }; s.uniforms.uMelt = melt; // at New Year the last snow lies in patches, wet at the edges (newyear.js says where)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vG;${NYE ? 'attribute float snow;varying float vSnow;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvG=position.xz;${NYE ? 'vSnow=snow;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uDetail;varying vec2 vG;${NYE ? 'uniform float uMelt;varying float vSnow;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${XMAS ? 'float a=texture2D(uDetail,vG*.11).b,b=texture2D(uDetail,vG*1.7).b;diffuseColor.rgb*=.72+.22*a+.2*b;diffuseColor.rgb+=step(.93,texture2D(uDetail,vG*5.3).b*(.75+.5*b))*.35;' : 'diffuseColor.rgb*=(.5+.5*texture2D(uDetail,vG*.11).b)*(.45+1.1*texture2D(uDetail,vG*1.7).b)+.1;'}
      ${NYE ? 'float g1=texture2D(uDetail,vG*1.7).b,q=vSnow+(texture2D(uDetail,vG*.31).b-.5)*.34+(g1-.5)*.1-(1.03-uMelt);diffuseColor.rgb*=1.-.5*smoothstep(-.2,-.01,q);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.78,.90)*(.74+.26*smoothstep(0.,.16,q))*(.86+.24*g1),smoothstep(0.,.035,q));' : ''}`);
  };
  const gm = LITE ? new T.Group() : new T.Mesh(gg, soil); gm.receiveShadow = true; gm.name = 'ground'; scene.add(gm);
  if (LITE) { // in 25 pieces, so that an older headset only draws the ones in view
    const ix = gg.index.array, parts = Array.from({ length: 25 }, () => []), of = i => Math.min(4, Math.floor(i / (N / 5))); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const k = (r * N + c) * 6, l = parts[of(r) * 5 + of(c)]; for (let j = 0; j < 6; j++) l.push(ix[k + j]); }
    for (const l of parts) { const g = new T.BufferGeometry(), box = new T.Box3(), p = new T.Vector3(); for (const n in gg.attributes) g.setAttribute(n, gg.attributes[n]); g.setIndex(l); for (const i of l) box.expandByPoint(p.fromBufferAttribute(gp, i)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new T.Sphere()); const m = new T.Mesh(g, soil); m.receiveShadow = true; gm.add(m); }
  }

  const bark = (k, x, y, z) => { const t = .5 + .5 * Math.sin(Math.atan2(z, x) * 14 + Math.sin(y * 3) * 1.5); k.setRGB(.20 + .13 * t, .11 + .08 * t, .055 + .04 * t); if (y < .5) k.lerp(new T.Color(.08, .2, .04), (.5 - y) * .8); };
  const trunk = (r, h) => rough(new T.CylinderGeometry(r * .94, r, h, 22, Math.ceil(h * 2.5)).translate(0, h / 2, 0), .04, 5);
  const roots = r => { const out = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + R(-.2, .2); out.push(paint(new T.ConeGeometry(r * .42, r * 1.7, 7).rotateZ(1.15).translate(r * .95, .06, 0).rotateY(a), bark)); } return out; };
  const blobs = [], leafy = (r, x, y, z, hue, fine = 0) => { blobs.push({ x, y, z, r }); const far = Math.hypot(x, z - MID) > 38, g = weld(new T.IcosahedronGeometry(r, LITE ? fine || far ? 1 : 2 : fine || (far || XMAS ? 2 : 3))), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), q = 1 + .13 * Math.sin(a * 5 / r) * Math.sin(b * 5 / r + 1) * Math.sin(c * 5 / r + 2) + .06 * Math.sin(a * 13 / r + b * 9 / r); p.setXYZ(i, a * q, b * q * .72, c * q); } g.computeVertexNormals();
    const N = fine ? 80 : far ? 46 : 190, nn = g.attributes.normal; // loose leaves over the surface
    for (let i = 0; i < N; i++) { const j = Math.floor(R(0, p.count)); leafAt.push([x + p.getX(j) * 1.01, y + p.getY(j) * 1.01, z + p.getZ(j) * 1.01, nn.getX(j), nn.getY(j), nn.getZ(j), hue, far ? 2.3 : fine ? .62 : 1.1]); }
    return at(paint(g, (k, X, Y, Z, ny) => { const t = .5 + .5 * ny, m = .75 + .5 * Math.sin(X * 9) * Math.sin(Y * 11) * Math.sin(Z * 9 + 1); k.setRGB((.035 + .09 * t) * hue * m, (.10 + .19 * t) * m, .02 + .02 * t); }), x, y, z); };
  // A branch you can hold and stand on: thick at the trunk, bent upwards, with leaves past the end.
  const branch = (x, y, z, a, r, len, thick, hue) => {
    if (y < 4.2) { const at = [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4].find(t => ![[len * .55, 0, .3], [len + .35, 0, 1.35], [len * .75, .8, 1.1], [len * .75, -.8, 1.1]].some(([d, o, m]) => inShop(x + Math.sin(a + t) * (r + d) + Math.sin(a + t + o) * (o ? .7 : 0), z + Math.cos(a + t) * (r + d) + Math.cos(a + t + o) * (o ? .7 : 0), m))); a += at ?? 0; } // a branch beside the coin shop turns away from it
    const dx = Math.sin(a), dz = Math.cos(a), p = (d, up) => new T.Vector3(x + dx * d, y + up, z + dz * d), q = [p(r * .6, 0), p(r + len * .55, len * .1), p(r + len, len * .3)], up = new T.Vector3(0, 1, 0), wood = (k, X, Y, Z) => { const t = .5 + .5 * Math.sin((X + Z) * 7 + Y * 23); k.setRGB(.20 + .13 * t, .11 + .08 * t, .055 + .04 * t); };
    const limb = (u, w, r0, r1, n = 9) => { if (LITE) n = 6; const d = w.clone().sub(u), l = d.length(); solid.push(paint(new T.CylinderGeometry(r1, r0, l, n, 2).applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d.divideScalar(l))).translate((u.x + w.x) / 2, (u.y + w.y) / 2, (u.z + w.z) / 2), wood)); };
    limb(q[0], q[1], thick * 1.35, thick); limb(q[1], q[2], thick, thick * .75); shapes.push(rod(q[0], q[1], thick * 1.05), rod(q[1], q[2], thick * .9));
    const side = R(.5, .8) * (R() < .5 ? -1 : 1), t = p(r + len * .75, len * .2), e = t.clone().add(new T.Vector3(Math.sin(a + side) * .7, .35, Math.cos(a + side) * .7)), f = p(r + len + .35, len * .3 + .4); limb(t, e, thick * .55, thick * .25, 6); limb(q[2], f, thick * .7, thick * .3, 6);
    leaves.push(leafy(R(.5, .68), f.x, f.y + .15, f.z, hue, 2), leafy(R(.36, .5), e.x, e.y + .1, e.z, hue, 2));
  };
  const tree = (x, z, r, h, { deck = 0, hole = 0 } = {}) => {
    const y = ground(x, z) - .1; const parts = [paint(trunk(r, h + 1), bark), ...roots(r)], hue = R(.8, 1.5);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(0, 1); parts.push(paint(new T.CylinderGeometry(.06, .16, 2, 8).translate(0, 1, 0).rotateZ(-1).rotateY(a).translate(0, h - .4, 0), bark)); }
    parts.forEach(g => solid.push(at(g, x, y, z)));
    // branches wind around the trunk like stairs, an easy reach apart, and leave room around a deck
    let a = R(0, 6.283); for (let b = 1.05; b < h - .7; b += .72) { a += 2.1 + R(-.25, .25); if (deck && b > deck - .75 && b < deck + 1.35) continue; if (deck && b < deck) a = hole + (Math.sin(b * 40) > 0 ? .75 : -.75); branch(x, y + b, z, a, r, deck && b < deck ? R(.7, .9) : R(1.25, 1.9) * (b > h - 1.6 ? .8 : 1), R(.085, .115), hue); }
    const c = R(2.1, 2.7); leaves.push(leafy(c, x, y + h + 1.5, z, hue));
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + R(); leaves.push(leafy(R(1.2, 1.8), x + Math.cos(a) * c * .85, y + h + R(.7, 1.6), z + Math.sin(a) * c * .85, hue)); }
    colliders.push({ x, z, r, top: 1e3, climbTo: y + h - 1.7 }); canopies.push({ x, y: y + h + 1.1, z, r: c * 1.75, ry: 1.75 });
  };
  const stump = (x, z, r, h) => {
    const y = ground(x, z) - .1; [paint(trunk(r, h + .1), bark), ...roots(r)].forEach(g => solid.push(at(g, x, y, z)));
    solid.push(at(paint(new T.CylinderGeometry(r * .97, r * .97, .06, 26, 1).translate(0, h + .1, 0), (k, a, b, c) => { const t = .5 + .5 * Math.sin(Math.hypot(a, c) * 60); k.setRGB(.62 + .1 * t, .42 + .1 * t, .22 + .06 * t); }), x, y, z));
    colliders.push({ x, z, r, wood: true, top: y + h + .13, climbTo: h > 1.5 ? 1e3 : 0 });
  };
  const rock = (x, z, r, h) => {
    const y = ground(x, z) - .12, g = weld(new T.CylinderGeometry(r * .9, r * 1.02, h, 30, 7).translate(0, h / 2, 0)), gp = g.attributes.position, ph = R(0, 9);
    for (let i = 0; i < gp.count; i++) { const X = gp.getX(i), Y = gp.getY(i), Z = gp.getZ(i), a = Math.atan2(Z, X), ed = Math.max(0, Y / h - .72) / .28, q = 1 + .06 * Math.sin(a * 3 + ph) + .05 * Math.sin(a * 5 + Y * 3 + ph) + .03 * Math.sin(a * 11 - Y * 7) - .10 * ed * ed; gp.setXYZ(i, X * q, Y + (ed ? 0 : .04 * Math.sin(a * 4 + ph)), Z * q); } g.computeVertexNormals();
    const p = paint(g, (k, a, b, c, ny) => { const t = .5 + .5 * n2(a * 5, c * 5 + b * 4); const s = .5 + .5 * Math.sin(b * 16 + a * 3 + Math.sin(c * 5)); k.setRGB(.14 + .07 * t + .04 * s, .15 + .07 * t + .04 * s, .15 + .07 * t + .035 * s); if (ny > .6) k.lerp(new T.Color(.09, .22, .04), .35 + .5 * t); });
    solid.push(at(p, x, y, z, R(0, 6))); colliders.push({ x, z, r: r * .96, top: y + h, climbTo: h > 1.5 ? 1e3 : 0 });
  };
  colliders.push(...facility.posts, ...sector.posts); const boxes = [...facility.boxes, ...computerBoxes, radioBox, ...sector.boxes]; for (const [a, b, w] of sector.planks) shapes.push(plank(new T.Vector3(...a), new T.Vector3(...b), w));
  { const o = dreamSolids(), p = a => new T.Vector3(...a); boxes.push(...o.boxes); colliders.push(...o.posts); for (const [a, b, w, more = {}] of o.planks) shapes.push(plank(p(a), p(b), w, more.t, more)); for (const [a, b, r] of o.rods) shapes.push(rod(p(a), p(b), r)); }
  { const o = hollow.solids, p = a => new T.Vector3(...a); boxes.push(...o.boxes, hollow.gateBox); colliders.push(...o.posts); for (const [a, b, w] of o.planks) shapes.push(plank(p(a), p(b), w)); for (const [a, b, r] of o.rods) shapes.push(rod(p(a), p(b), r)); }
  { const o = pines.solids, p = a => new T.Vector3(...a); boxes.push(...o.boxes); colliders.push(...o.posts); for (const [a, b, w, more = {}] of o.planks) shapes.push(plank(p(a), p(b), w, more.t, more)); for (const [a, b, r] of o.rods) shapes.push(rod(p(a), p(b), r)); } // Level 3. Its trees come and go with you, see pines.js
  { const o = portalSolids(), p = a => new T.Vector3(...a); boxes.push(...o.boxes); colliders.push(...o.posts); for (const [a, b, w, more] of o.planks) shapes.push(plank(p(a), p(b), w, more.t, more)); } // the portal room
  { const o = arenaSolids(), p = a => new T.Vector3(...a); boxes.push(...o.boxes); colliders.push(...o.posts); for (const [a, b, w, more] of o.planks) shapes.push(plank(p(a), p(b), w, more.t, more)); for (const [a, b, r, more] of o.rods) shapes.push(rod(p(a), p(b), r, more)); } // the theatre and the maps of Become the Monster
  if (carnival) { const o = carnival.solids, p = a => new T.Vector3(...a); boxes.push(...o.boxes, carnival.gateBox); colliders.push(...o.posts); for (const [a, b, w, more = {}] of o.planks) shapes.push(plank(p(a), p(b), w, more.t, more)); for (const [a, b, r] of o.rods) shapes.push(rod(p(a), p(b), r)); } // Level 4, the carnival
  if (pass) { const o = pass.solids, p = a => new T.Vector3(...a); boxes.push(...o.boxes); colliders.push(...o.posts); for (const [a, b, w, more = {}] of o.planks) shapes.push(plank(p(a), p(b), w, more.t, more)); for (const [a, b, r] of o.rods) shapes.push(rod(p(a), p(b), r)); } // Level 5, the snowy mountain pass
  for (const o of [luna?.solids, dunes?.solids, valley?.solids, reef?.solids, waste?.solids]) if (o) { const p = a => new T.Vector3(...a); boxes.push(...o.boxes); colliders.push(...o.posts); for (const [a, b, w, more = {}] of o.planks) shapes.push(plank(p(a), p(b), w, more.t, more)); for (const [a, b, r] of o.rods) shapes.push(rod(p(a), p(b), r)); } // Level 6, the moon base, the desert before it, Meltwater Falls down river, the ocean floor up river, and the wasteland behind the shop
  tree(-4.6, -5.6, .42, 4.6); tree(5.4, -7.4, .5, 5.6); tree(8.6, 3.2, .45, 5); tree(-8.4, 4.6, .5, 5.2); tree(1.5, 11, .46, 5.4); tree(14.5, -10.6, .5, 5.8); tree(-5.4, -12.4, .5, 6.2);
  stump(2.6, -3.6, .55, .6); stump(3.9, -5, .6, 1.25); stump(1.2, -7.6, .7, 3.1); stump(-1.6, -9.4, .75, 4.4); stump(-6.4, -.6, .6, .8); stump(6, 8, .7, 2.4);
  rock(-2.7, 4.2, .85, .7); rock(-4.4, 5.8, 1.1, 1.35); rock(11.5, -2.8, 1.5, 1.2); rock(13.2, -6, 1.3, 2.4); rock(-10.6, -2, 1.2, 1); rock(4.6, 13, 1.4, 1.5);
  // the far forest over the river, and a few more trees on this side
  tree(17, -31.5, .55, 7.6); tree(22.5, -25.5, .5, 6.8); tree(-20, -28, .6, 8.2); tree(9.6, -40.4, .6, 8.4); tree(-9.4, -37.4, .55, 7.4); tree(12.4, -37, .5, 7); tree(20.5, -4, .5, 6.4); tree(19, 7.5, .55, 6.8); tree(-23, -6.5, .5, 6.6);
  rock(-15.5, -33, 1.3, 1.1); rock(-1.5, -28.3, .9, .8); rock(21, -31, 1.4, 1.7); rock(-24.5, 6, 1.4, 2); stump(-6, -24.2, .6, 1); stump(12.6, -30.4, .65, 1.6);
  const ropes = [], course = buildCourse({ scene, tree, rock, solid, shapes, boxes, colliders, paint, R, ropes });
  for (let i = 0; i < 120; i++) { const a = i * 2.39996, r = 39.5 + i * .3 + R(-1, 1), x = Math.cos(a) * r, z = MID + Math.sin(a) * r, y = land(x, z) - .3, h = R(5, 9); if (Math.abs(x) < 14.5 && z > 17 && z < 42 || inSector(x, z, 4.5) || Math.abs(z - riverZ(x)) < 6.5) continue; solid.push(at(paint(new T.CylinderGeometry(.42, R(.45, .6), h, 9, 2).translate(0, h / 2, 0), bark), x, y, z)); const hue = R(.7, 1.4); leaves.push(leafy(R(2.8, 4), x, y + h, z, hue), leafy(R(2, 3), x + R(-2, 2), y + h - R(.8, 2), z + R(-2, 2), hue)); }
  // Split into pieces of the map, so a headset only draws the ones in view. Far trees cast no shadows.
  const piece = (x, z) => { const far = Math.hypot(x, z - MID) > 38; return far ? 'f' + Math.floor((Math.atan2(z - MID, x) / 6.2832 + .5) * 7.999) : 'n' + (x < -9 ? 0 : x < 6 ? 1 : 2) + (z < -18 ? 0 : z < 1 ? 1 : 2); };
  const sort = (list, where) => { const m = new Map(); for (const o of list) { const k = piece(...where(o)); (m.get(k) ?? m.set(k, []).get(k)).push(o); } return m; }, middle = g => { g.computeBoundingBox(); const b = g.boundingBox; return [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2]; };
  for (const g of leaves) wear(g, LEAF); for (const g of solid) { const c = g.attributes.color; let r = 0, b = 0; for (let i = 0; i < c.count; i += 7) { r += c.getX(i); b += c.getZ(i); } wear(g, r > b * 1.5 ? BARK : STONE); } // stone is grey, wood is brown
  const stuff = wornMaterial({ snow: XMAS, thaw: NYE }); for (const [k, list] of sort([...solid, ...leaves], middle)) { const m = new T.Mesh(mergeGeometries(list), stuff); m.castShadow = k[0] === 'n'; m.receiveShadow = true; scene.add(m); }

  { // canopy leaves
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, .07, .11, .02, 0, .26, -.03, 0, 0, 0, 0, .26, -.03, -.07, .11, .02], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const mat = Matt({ side: T.DoubleSide, roughness: .7 }), M = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), n = new T.Vector3(), c = new T.Color();
    for (const list of sort(leafAt.filter((l, i) => !((XMAS || LITE) && i % 2) && !(XMAS && LITE && i % 4) && !(l[1] < 3 && inShop(l[0], l[2], .3))), l => [l[0], l[2]]).values()) { const m = new T.InstancedMesh(g, mat, list.length); list.forEach(([x, y, z, a, b, d, hue, big], i) => { n.set(a + R(-.5, .5), b + R(-.4, .4), d + R(-.5, .5)).normalize(); q.setFromUnitVectors(Z, n).multiply(q2.setFromAxisAngle(Z, R(0, 6.283))); const s = R(.8, 1.7) * big; M.compose(new T.Vector3(x, y, z), q, new T.Vector3(s, s, s)); m.setMatrixAt(i, M); const t = R(.7, 1.25); if (XMAS && (b > .25 || t < .82)) c.setRGB(.62 * t, .7 * t, .84 * t); else if (XMAS) c.setRGB(.05 * hue * t, .2 * t, .08); else c.setRGB(.13 * hue * t, .33 * t, .04); m.setColorAt(i, c); });
    m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); shuffle(m); thick.push(m); }
  }
  const noel = christmas?.build(scene, { colliders, canopies, boxes, shapes, ropes, ground, offPath, byRiver, WATER, blobs }) ?? null, taken = noel?.keep ?? [];
  // grass, ferns and flowers, swaying
  const time = { value: 0 }, sway = m => { m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 ip=instanceMatrix[3].xyz; transformed.x+=sin(uT*1.7+ip.x*.8+ip.z*.5)*.18*position.y*position.y*2.; transformed.z+=cos(uT*1.3+ip.z*.9)*.1*position.y*position.y*2.;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; // light both sides of a blade alike
    return m; };
  const tuft = (blades, w, h, lean) => { const P = [], N = [], C = []; for (let i = 0; i < blades; i++) { const a = i / blades * 6.283 + R(-.4, .4), c = Math.cos(a), s = Math.sin(a), hh = h * R(.7, 1.1), ox = c * .05, oz = s * .05, q = (t, e) => { const ww = w * (1 - t) * e, o = lean * t * t; P.push(ox + c * o - s * ww, hh * t, oz + s * o + c * ww); N.push(0, 1, 0); const b = .5 + .7 * t; C.push(b, b, b); }; q(0, -1); q(0, 1); q(.55, 1); q(0, -1); q(.55, 1); q(.55, -1); q(.55, -1); q(.55, 1); q(1, 0); } const g = new T.BufferGeometry(); [['position', P], ['normal', N], ['color', C]].forEach(([n, a]) => g.setAttribute(n, new T.Float32BufferAttribute(a, 3))); return g; };
  const scatter = (geo, count, hue, s0, s1, dMax, room = .14, wet = false, split = false) => { // room: how far to stay from trunks, rocks and walls. wet: along the river's edge
    const mat = sway(Matt({ vertexColors: true, side: T.DoubleSide, roughness: 1 })), M = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), all = [];
    while (all.length < count) { const a = R(0, 6.283), r = Math.sqrt(R()) * dMax, x = Math.cos(a) * r, z = MID + Math.sin(a) * r; if (wet && Math.abs(z - riverZ(x)) > 5) continue; const y = ground(x, z); if (offPath(x, z) < 1 || inFacility(x, z, room + .1) || inSector(x, z, room + .1) || inShop(x, z, room + .2) || inShop(x, z - 1.3, room + .15) || (wet ? y > WATER + .12 || y < WATER - .3 : byRiver(x, z) && y < WATER + .16) || taken.some(o => Math.abs(o.x - x) < o.r + room && Math.hypot(o.x - x, o.z - z) < o.r + room) || colliders.some(o => Math.abs(o.x - x) < o.r + room && Math.hypot(o.x - x, o.z - z) < o.r + room)) continue; const s = R(s0, s1); M.compose(new T.Vector3(x, y - .02, z), q.setFromAxisAngle(new T.Vector3(0, 1, 0), R(0, 6)), new T.Vector3(s, s * R(.8, 1.2), s)); hue(c); all.push([x, z, M.clone(), c.clone()]); }
    const parts = (split ? [...sort(all, o => o).values()].map(mix) : [all]).map(list => { const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { m.setMatrixAt(i, o[2]); m.setColorAt(i, o[3]); }); m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; }), full = parts.map(m => m.count); let now = count;
    return { get count() { return now; }, set count(n) { now = Math.min(n, count); parts.forEach((m, i) => m.count = Math.round(full[i] * now / count)); }, thin(eye) { parts.forEach((m, i) => m.count = Math.round(full[i] * Math.min(now / count, far(m, eye)))); } }; // fewer everywhere at once
  };
  const frost = c => { const t = R(.35, .8); return c.setRGB(t * .82, t * .92, t); }, grass = scatter(tuft(7, .011, .2, .1), XMAS ? 5000 : 26000, c => XMAS ? frost(c) : c.setRGB(R(.09, .2), R(.27, .42), R(.02, .06)), .55, 1.25, 37, .14, false, true);
  scatter(tuft(9, .05, .5, .5), 260, c => XMAS ? frost(c) : c.setRGB(R(.05, .1), R(.22, .34), R(.04, .08)), .7, 1.4, 37, .7);
  scatter(tuft(8, .014, .62, .16), 420, c => XMAS ? frost(c) : c.setRGB(R(.10, .18), R(.26, .36), R(.05, .09)), .7, 1.5, 36, .1, true); // reeds
  scatter(tuft(7, .035, .13, .13), 420, c => c.setHex((XMAS ? [0xd81e2c, 0xc21426, 0xff5a4d, 0xfff0e8] : [0xffd21f, 0xff6a4d, 0xffffff, 0xd66bff])[Math.floor(R(0, 4))]), .6, 1.1, 35, .25);
  // sky
  const sky = new T.Mesh(new T.SphereGeometry(180, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uDetail: { value: detail() }, uNight: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: XMAS ? NIGHT : NYE ? DUSK : SUNNY })); scene.add(sky);
  return { colliders, canopies, boxes, thin, near: { boxes: createNear(boxes), posts: createNear(colliders), leaves: createNear(canopies) }, shapes: createShapes(shapes), logs: course.logs, facility, grass, time, sky, noel, outside: scene.children.filter(o => !before.has(o) && o !== sky && o !== noel?.lobby) }; // outside: everything that stands in the jungle
}
// Christmas Eve: the last pink of the evening, a big moon, stars and northern lights
const NIGHT = `uniform sampler2D uDetail;varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.36,.30,.50),vec3(.045,.075,.22),pow(h,.42));c+=vec3(.55,.22,.20)*pow(max(0.,1.-h*3.2),2.)*(.35+.65*max(0.,-n.x));
    vec3 m=normalize(vec3(.55,.75,.35));float s=max(dot(n,m),0.);c+=vec3(.55,.66,.95)*(pow(s,60.)*.30+pow(s,8.)*.12);vec2 p=n.xz/(n.y+.22);float a=texture2D(uDetail,p*.31).b;
    float w=p.x*.9+sin(p.y*1.7)*.35+(texture2D(uDetail,p*.06).b-.5)*1.6,r=exp(-pow((p.y+.95+w*.32)*3.6,2.))*(.45+.55*texture2D(uDetail,vec2(w*.55,.3)).b)*smoothstep(.06,.3,n.y);c+=mix(vec3(.05,.85,.45),vec3(.45,.2,.9),smoothstep(.25,.8,n.y))*r*.55;
    vec3 q=n*95.,f=fract(q)-.5,i=floor(q);float z=fract(sin(dot(i,vec3(12.99,78.23,37.72)))*43758.5);c+=vec3(.9,.95,1.)*step(.985,z)*smoothstep(.34,.05,length(f))*smoothstep(.02,.25,n.y)*(.5+.5*fract(z*77.));
    float moon=smoothstep(.99755,.9978,s);c=mix(c,vec3(1.,.98,.9)*(.82+.25*texture2D(uDetail,n.xz*3.1).b),moon);gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`;
const SUNNY = `uniform sampler2D uDetail;varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.80,.93,.93),vec3(.23,.58,.86),pow(h,.55));float s=max(dot(n,normalize(vec3(.55,.75,.35))),0.);c+=vec3(1.,.85,.5)*(pow(s,350.)*1.5+pow(s,9.)*.2);
    vec2 p=n.xz/(n.y+.22);float a=texture2D(uDetail,p*.085).b,b=texture2D(uDetail,p*.31+a*.12).b,f=smoothstep(.47,.78,a*.72+b*.34),up=smoothstep(.03,.24,n.y);c=mix(c,mix(vec3(.74,.83,.90),vec3(1.,.985,.95),smoothstep(.1,.85,f)*.6+.4*b),f*.88*up);gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`;
// New Year's Eve: the sunny sky, which turns into the starry one just before midnight
const DUSK = (() => { const cut = (s, name) => s.slice(s.indexOf('void main')).replace('void main()', 'vec3 ' + name + '()').replace(/gl_FragColor=vec4\(c,1\.\);[^}]*/, 'return c;'); return `uniform sampler2D uDetail;uniform float uNight;varying vec3 d;${cut(SUNNY, 'day')}\n${cut(NIGHT, 'stars')}\nvoid main(){vec3 c=uNight<=0.?day():uNight>=1.?stars()*.5:mix(day(),stars()*.5,uNight)+vec3(.75,.28,.05)*uNight*(1.-uNight)*2.*pow(1.-max(normalize(d).y,0.),4.);gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`; })();
