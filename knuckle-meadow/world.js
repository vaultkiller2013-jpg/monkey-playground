// The meadow: terrain, trees, rocks, grass, sky, and one distance function that says where solid things are.
import * as THREE from 'three';

const { min, max, hypot, abs, sin, cos, PI, floor, sqrt, atan2 } = Math;
let seed = 20;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const t = seed / 2147483647; return b === undefined ? t * a : a + t * (b - a); };
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
const noise = (x, y) => {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};

/* ---------- terrain ---------- */
export const SIZE = 168, RIM = 70, DUMMY = { x: -25, z: 21, yaw: -2.27 };   // where the practice dummy stands, facing the clearing
const N = 257, CELL = SIZE / (N - 1), H = new Float32Array(N * N);
const shape = (x, z) => {
  const r = hypot(x, z), calm = smooth(3, 22, r);
  const hills = (noise(x / 24 + 9, z / 24 + 4) - .45) * 5.2 + (noise(x / 9 + 3, z / 9) - .5) * 1.1;
  return hills * (.18 + .82 * calm) + smooth(54, 74, r) * (13 + noise(x / 7, z / 7) * 7);
};
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = shape(i * CELL - SIZE / 2, j * CELL - SIZE / 2);
export function height(x, z) {
  const u = max(0, min(N - 1.001, (x + SIZE / 2) / CELL)), v = max(0, min(N - 1.001, (z + SIZE / 2) / CELL));
  const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i;
  return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + N] * (1 - f) + H[k + N + 1] * f) * g;
}

/* ---------- solid things ---------- */
const solids = [];                       // each: {b:[x,y,z,r] bounding sphere, d:(x,y,z)=>distance, m:'wood'|'stone'}
function addSolid(x, y, z, r, d, m) { solids.push({ b: [x, y, z, r], d, m }); }
export function log(a, b, r1, r2, m = 'wood') {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L = bx * bx + by * by + bz * bz, [ax, ay, az] = a;
  addSolid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, sqrt(L) / 2 + max(r1, r2), (x, y, z) => {
    let px = x - ax, py = y - ay, pz = z - az; const t = max(0, min(1, (px * bx + py * by + pz * bz) / L)); px -= bx * t; py -= by * t; pz -= bz * t;
    return sqrt(px * px + py * py + pz * pz) - (r1 + (r2 - r1) * t);
  }, m);
}
export function drum(c, r, h) {                  // upright cylinder, c is its centre, h half height
  addSolid(c[0], c[1], c[2], hypot(r, h), (x, y, z) => {
    const a = hypot(x - c[0], z - c[2]) - r, b = abs(y - c[1]) - h;
    return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0));
  }, 'wood');
}
/** A flat box, turned by yaw. half: half its width, height and depth. */
export function slab(c, half, yaw) {
  const s = sin(yaw), k = cos(yaw); addSolid(c.x, c.y, c.z, hypot(...half), (x, y, z) => { const X = x - c.x, Zz = z - c.z, a = abs(X * k - Zz * s) - half[0], b = abs(y - c.y) - half[1], d = abs(X * s + Zz * k) - half[2]; return min(max(a, b, d), 0) + hypot(max(a, 0), max(b, 0), max(d, 0)); }, 'wood');
}
/** Where the operating table stands. buildWorld finds the spot. */
export const TABLE = { x: 0, z: 0, yaw: 0 };
/** The roulette table, the war board, and where the two teams start. buildWorld finds the spots. */
export const ROULETTE = { x: 0, z: 0, y: 0, yaw: 0, r: .62, top: .56 }, WAR = { x: 0, z: 0, yaw: 0 }, BASES = [{ x: 0, z: 0 }, { x: 0, z: 0 }], COVER = [];
function boulder(c, r, yaw) {
  const s = sin(yaw), k = cos(yaw);
  addSolid(c[0], c[1], c[2], max(...r), (x, y, z) => {
    const X = x - c[0], Zz = z - c[2], a = X * k - Zz * s, b = y - c[1], d = X * s + Zz * k;
    const k0 = hypot(a / r[0], b / r[1], d / r[2]), k1 = hypot(a / (r[0] * r[0]), b / (r[1] * r[1]), d / (r[2] * r[2]));
    return k1 < 1e-6 ? -1 : k0 * (k0 - 1) / k1;
  }, 'stone');
}
let near = solids;
export function focus(p, r) { near = []; for (const s of solids) { const b = s.b, x = p.x - b[0], y = p.y - b[1], z = p.z - b[2], q = b[3] + r; if (x * x + y * y + z * z < q * q) near.push(s); } return near; }
export const refocus = list => { near = list; };                             // the same, from a list kept earlier
let lastMat = 'grass';
export function sdf(x, y, z) {
  const e = .3, hx = height(x + e, z) - height(x - e, z), hz = height(x, z + e) - height(x, z - e);
  let d = (y - height(x, z)) / sqrt(1 + (hx * hx + hz * hz) / (4 * e * e));
  lastMat = 'grass';
  for (const s of near) { const b = s.b, X = x - b[0], Y = y - b[1], W = z - b[2], R = b[3] + max(d, 0); if (X * X + Y * Y + W * W > R * R) continue; const q = s.d(x, y, z); if (q < d) { d = q; lastMat = s.m; } }
  return d;
}
export const material = p => (sdf(p.x, p.y, p.z), lastMat);
export function normal(p, out) {
  const e = .01;
  return out.set(sdf(p.x + e, p.y, p.z) - sdf(p.x - e, p.y, p.z), sdf(p.x, p.y + e, p.z) - sdf(p.x, p.y - e, p.z), sdf(p.x, p.y, p.z + e) - sdf(p.x, p.y, p.z - e)).normalize();
}
/** March a ray; returns distance or -1. */
export function ray(o, d, far, r = 0) {
  let t = 0;
  for (let i = 0; i < 70 && t < far; i++) {
    const q = sdf(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t) - r;
    if (q < .012) return t;
    t += max(.015, q * .9);
  }
  return -1;
}
/** Height of the first surface below y. */
export function floorAt(x, y, z) {
  for (let i = 0; i < 24; i++) { const d = sdf(x, y, z); if (d < .012) break; y -= max(.012, d * .95); if (y < height(x, z)) return height(x, z); }
  return y;
}

/* ---------- merged static geometry with a colour per facet ---------- */
function Batch() {
  const P = [], C = [], a = new THREE.Vector3(), c = new THREE.Color();
  return {
    add(geo, mtx, color, vary = .16) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
      for (let i = 0; i < p.count; i += 3) {
        c.set(Array.isArray(color) ? color[floor(rnd(color.length))] : color).multiplyScalar(1 - vary / 2 + rnd(vary));
        for (let k = 0; k < 3; k++) { a.fromBufferAttribute(p, i + k).applyMatrix4(mtx); P.push(a.x, a.y, a.z); C.push(c.r, c.g, c.b); }
      }
    },
    mesh(shadow = true) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.castShadow = shadow; m.receiveShadow = true; return m;
    }
  };
}
const up = new THREE.Vector3(0, 1, 0), I = new THREE.Matrix4();
const wobble = (g, amt) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (hash(p.getX(i) * 9.1 + p.getY(i) * 3.3, p.getZ(i) * 7.7 + p.getY(i)) - .5) * amt; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } return g; };
function tube(batch, a, b, r1, r2, color, seg = 9, rings = 1) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r2, r1, L, seg, rings);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .96 + hash(Math.round(p.getX(i) * 50), Math.round(p.getZ(i) * 50) + Math.round(p.getY(i) * 3)) * .08; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(up, B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1));
  batch.add(g, m, color, .22);
}
const BARK = ['#7a5236', '#6c472f', '#845a3b'], PALE = ['#c99a62', '#bd8d57', '#d3a66e'], STONE = ['#8e9498', '#9aa09f', '#83888f'], LEAF = [['#4f9e37', '#5fae3e', '#469034'], ['#79b83c', '#8ac545', '#6aa936'], ['#2f8a4b', '#3b9a55', '#2a7c45']];

export function buildWorld(scene, { blades }) {
  const wood = Batch(), leaves = Batch(), stone = Batch(), spots = [[DUMMY.x, DUMMY.z, 3]];
  const free = (x, z, r) => spots.every(s => hypot(s[0] - x, s[1] - z) > s[2] + r);

  function tree(x, z, r, h, hub) {
    const y = height(x, z), top = [x + rnd(-.5, .5) * (hub ? .3 : 1), y + h, z + rnd(-.5, .5) * (hub ? .3 : 1)], lf = LEAF[floor(rnd(3))];
    spots.push([x, z, r + 1.2]);
    log([x, y - .6, z], top, r, r * .62); tube(wood, [x, y - .6, z], top, r, r * .62, BARK, 11, 5);
    for (let i = 0; i < 6; i++) {                                           // roots
      const a = i / 6 * PI * 2 + rnd(.5), e = [x + cos(a) * r * 2.1, 0, z + sin(a) * r * 2.1]; e[1] = height(e[0], e[2]) - .12;
      const s = [x + cos(a) * r * .55, y + r * 1.1, z + sin(a) * r * .55]; log(s, e, r * .34, r * .14); tube(wood, s, e, r * .34, r * .14, BARK, 6);
    }
    const blob = (c, s) => leaves.add(wobble(new THREE.IcosahedronGeometry(1, 2), .22), new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromAxisAngle(up, rnd(6)), new THREE.Vector3(s, s * .72, s)), lf, .2);
    const nB = hub ? 2 : 3 + floor(rnd(2)), a0 = rnd(6);
    for (let i = 0; i < nB; i++) {                                          // branches to swing from
      const t = hub ? .74 + i * .1 : .34 + i * .16, a = a0 + i * 2.3, len = rnd(1.7, 2.6) + r, by = y + h * t, cx = x + (top[0] - x) * t, cz = z + (top[2] - z) * t;
      const e = [cx + cos(a) * len, by + rnd(.3, .9), cz + sin(a) * len]; log([cx, by, cz], e, r * .36, .11); tube(wood, [cx, by, cz], e, r * .36, .11, BARK, 7);
      blob([e[0], e[1] + .45, e[2]], rnd(.7, 1.05));
    }
    const R = hub ? 3.1 : 1.7 + r * 1.5;
    blob([top[0], top[1] + R * .2, top[2]], R);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + rnd(.6); blob([top[0] + cos(a) * R * .8, top[1] + rnd(-.5, .5), top[2] + sin(a) * R * .8], R * rnd(.5, .72)); }
  }

  // Five lookout trees ring the clearing, joined by log bridges.
  const hubs = [0, 1, 2, 3, 4].map(i => { const a = -PI / 2 + .62 + i * PI * 2 / 5; return { x: cos(a) * 12.5, z: sin(a) * 12.5, deck: [2.3, 3.4, 4.6, 5.8, 3.9][i] }; });
  for (const t of hubs) {
    tree(t.x, t.z, .72, 11 + rnd(1.5), true);
    // The platform sits on the outer side, so the inner face of the trunk stays clear to climb.
    t.y = height(t.x, t.z) + t.deck; const k = 1 + 1.75 / 12.5, tx = t.x, tz = t.z; t.x *= k; t.z *= k;
    drum([t.x, t.y, t.z], 2.3, .11);
    for (let i = 0; i < 12; i++) {                                          // planks
      const w = 4.6 / 12, px = -2.3 + w * (i + .5), L = 2 * sqrt(2.3 * 2.3 - px * px * .93);
      wood.add(new THREE.BoxGeometry(w * .93, .22, L), new THREE.Matrix4().makeTranslation(t.x + px, t.y, t.z), PALE, .2);
    }
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4, s = [tx, t.y - 1.9, tz], e = [t.x + cos(a) * 1.9, t.y - .15, t.z + sin(a) * 1.9]; log(s, e, .1, .1); tube(wood, s, e, .1, .1, BARK, 6); }
  }
  for (let i = 0; i < 4; i++) {
    const a = hubs[i], b = hubs[i + 1], L = hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    const p = [a.x + ux * 2, a.y - .08, a.z + uz * 2], q = [b.x - ux * 2, b.y - .08, b.z - uz * 2]; log(p, q, .2, .2); tube(wood, p, q, .2, .2, PALE, 9, 6);
  }
  for (let i = 0; i < 400 && spots.length < 36; i++) { const a = rnd(PI * 2), d = rnd(21, 60), x = cos(a) * d, z = sin(a) * d; if (free(x, z, 4)) tree(x, z, rnd(.34, .58), rnd(6, 10), false); }

  const rock = (x, z, s) => {
    const r = [s * rnd(.85, 1.3), s * rnd(.65, 1), s * rnd(.85, 1.3)], y = height(x, z) + r[1] * .25, a = rnd(6); boulder([x, y, z], r, a); spots.push([x, z, s * .8]);
    stone.add(wobble(new THREE.IcosahedronGeometry(1.01, 2), .07), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, a), new THREE.Vector3(...r)), STONE, .16);
  };
  rock(-4.6, -5.2, 1.15); rock(-5.9, -3.9, .7); rock(5.4, 3.2, .85);
  for (let i = 0; i < 300 && i < 90; i++) { const a = rnd(PI * 2), d = rnd(17, 62), x = cos(a) * d, z = sin(a) * d, s = rnd() < .25 ? rnd(1.6, 2.7) : rnd(.45, 1.2); if (free(x, z, s + .6)) rock(x, z, s); }
  for (let i = 0; i < 14; i++) {                                            // stumps and fallen logs
    const a = rnd(PI * 2), d = i < 3 ? rnd(5, 8) : rnd(18, 50), x = cos(a) * d, z = sin(a) * d; if (!free(x, z, 1.6)) continue; spots.push([x, z, 1.1]);
    const y = height(x, z);
    if (i % 2) { const r = rnd(.38, .6), h = rnd(.5, 1.1); drum([x, y + h / 2 - .2, z], r, h / 2 + .2); tube(wood, [x, y - .4, z], [x, y + h, z], r * 1.06, r, BARK, 11, 2); wood.add(new THREE.CylinderGeometry(r * .9, r * .9, .03, 11), new THREE.Matrix4().makeTranslation(x, y + h, z), PALE); }
    else { const b = rnd(6), L = rnd(1.6, 2.4), r = rnd(.28, .42), p = [x - cos(b) * L, 0, z - sin(b) * L], q = [x + cos(b) * L, 0, z + sin(b) * L]; p[1] = height(p[0], p[2]) + r * .7; q[1] = height(q[0], q[2]) + r * .7; log(p, q, r, r * .85); tube(wood, p, q, r, r * .85, BARK, 10, 4); }
  }
  {                                                                         // a level, open spot for the operating table, not far from the dummy
    let best = 1e9; for (let d = 6.5; d < 15; d += .5) for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2, x = DUMMY.x + cos(a) * d, z = DUMMY.z + sin(a) * d; if (hypot(x, z) < 15 || hypot(x, z) > 48 || !free(x, z, 2.1)) continue; let lo = 99, hi = -99; for (let j = 0; j < 8; j++) { const y = height(x + cos(j * .785) * 1.6, z + sin(j * .785) * 1.6); lo = min(lo, y); hi = max(hi, y); } const s = (hi - lo) * 9 + d * .25 + hypot(x, z) * .12; if (s < best) { best = s; TABLE.x = x; TABLE.z = z; } }
    TABLE.yaw = atan2(TABLE.x, TABLE.z); spots.push([TABLE.x, TABLE.z, 2.5]);
  }
  {                                                                         // the roulette table, the war board, two bases and something to hide behind
    const flat = (x, z, r) => { let lo = 99, hi = -99; for (let j = 0; j < 8; j++) { const y = height(x + cos(j * .785) * r, z + sin(j * .785) * r); lo = min(lo, y); hi = max(hi, y); } return hi - lo; };
    const find = (to, d0, d1, r, want) => { let best = 1e9; for (let d = d0; d <= d1; d += .5) for (let i = 0; i < 48; i++) { const a = i / 48 * PI * 2, x = cos(a) * d, z = sin(a) * d; if (!free(x, z, r) || hypot(x - 1.95, z - .55) < r + .9 || hypot(x + 3.1, z - 1.1) < r + .4) continue; const s = flat(x, z, r * .8) * 9 + hypot(x - want[0], z - want[1]) * .35; if (s < best) { best = s; to.x = x; to.z = z; } } };
    find(ROULETTE, 5, 10, 2, [-5, 6]); ROULETTE.yaw = atan2(ROULETTE.x, ROULETTE.z); spots.push([ROULETTE.x, ROULETTE.z, 2]);
    { const { x, z, r, top } = ROULETTE, y = ROULETTE.y = height(x, z); drum([x, y + top - .05, z], r, .05); drum([x, y + .2, z], .17, .35); wood.add(new THREE.CylinderGeometry(.13, .2, top, 11), new THREE.Matrix4().makeTranslation(x, y + top / 2 - .03, z), BARK, .2); wood.add(new THREE.CylinderGeometry(r, r * .95, .1, 24), new THREE.Matrix4().makeTranslation(x, y + top - .05, z), PALE, .1); }
    spots.push([ROULETTE.x, ROULETTE.z, 4.6]); find(WAR, 4, 9, .8, [5, 7]); spots.pop(); WAR.yaw = atan2(-WAR.x, 2.5 - WAR.z); spots.push([WAR.x, WAR.z, .9]);
    let best = 1e9, dir = 0; for (let i = 0; i < 36; i++) { const a = i / 36 * PI; let s = 0; for (const k of [1, -1]) { const x = cos(a) * 25 * k, z = sin(a) * 25 * k; s += flat(x, z, 2.5) * 3 + (free(x, z, 1.5) ? 0 : 6) + (hypot(x - DUMMY.x, z - DUMMY.z) < 14 ? 9 : 0) + (hypot(x - TABLE.x, z - TABLE.z) < 8 ? 9 : 0); } if (s < best) { best = s; dir = a; } }
    BASES.forEach((b, i) => { const k = i ? -1 : 1; b.x = cos(dir) * 25 * k; b.z = sin(dir) * 25 * k; b.yaw = atan2(b.x, b.z); spots.push([b.x, b.z, 1.6]); });
    const c = cos(dir), s = sin(dir); for (const [u, v, long] of [[19.5, -3, 1], [19.5, 3, 1], [-19.5, -3, 1], [-19.5, 3, 1], [14.5, 0, 1], [-14.5, 0, 1], [8, 6.5, 0], [-8, -6.5, 0], [8, -6.5, 0], [-8, 6.5, 0], [0, 7.5, 1], [0, -7.5, 1], [14, 9, 0], [-14, -9, 0], [14, -9, 0], [-14, 9, 0]]) {
      const x = c * u - s * v, z = s * u + c * v, half = long ? [.14, .5, 1.25] : [.5, .5, .5]; if (!free(x, z, long ? 1 : .6)) continue; const y = height(x, z) + .36, yaw = -dir; spots.push([x, z, long ? 1 : .7]); COVER.push({ x, z }); slab({ x, y, z }, half, yaw);
      const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), put = (w, h, d, a, b, e, col) => wood.add(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeTranslation(a, b, e).premultiply(m), col, .2);
      if (long) { for (let i = 0; i < 4; i++) put(.16, .235, 2.5, 0, -.375 + i * .25, 0, PALE); for (const e of [-1, 0, 1]) put(.28, 1.02, .14, 0, .01, e * 1.1, BARK); }
      else { put(.96, .96, .96, 0, 0, 0, PALE); for (const a of [-1, 1]) for (const e of [-1, 1]) { put(.12, 1.02, .12, a * .46, 0, e * .46, BARK); put(1, .12, .1, 0, a * .46, e * .47, BARK); put(.1, .12, 1, a * .47, e * .46, 0, BARK); } }
    }
  }
  {                                                                         // signpost by the start, pointing the way
    const x = -3.1, z = 1.1, y = height(x, z); log([x, y, z], [x, y + 2.1, z], .07, .06); tube(wood, [x, y - .3, z], [x, y + 2.2, z], .07, .055, BARK, 8);
    for (const [name, to, h, ink] of [['DUMMY', DUMMY, 1.22, '#4a1410'], ['SURGERY', TABLE, .84, '#123f5c'], ['ROULETTE', ROULETTE, 1.6, '#3b1450'], ['WAR', WAR, 1.98, '#3c3a10']]) {
      const a = atan2(-(to.z - z), to.x - x), m = new THREE.Matrix4(), s = new THREE.Shape([[-.35, -.15], [.5, -.15], [.72, 0], [.5, .15], [-.35, .15]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }).translate(0, 0, .05); m.makeRotationY(a).setPosition(x, y + h, z); wood.add(g, m, PALE, .06);
      const c = document.createElement('canvas'); c.width = 256; c.height = 72; const k = c.getContext('2d'); k.fillStyle = ink; k.font = `${name.length > 7 ? 44 : name.length > 5 ? 50 : 60}px "Lilita One", Impact, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(name, 128, 40);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      for (const f of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.78, .22), new THREE.MeshLambertMaterial({ map: t, transparent: true })); p.position.set(.06, 0, f > 0 ? .104 : .046); if (f < 0) p.rotation.y = PI; p.updateMatrix(); p.applyMatrix4(m); scene.add(p); }
    } spots.push([x, z, .3]);
  }
  for (const m of [wood.mesh(), stone.mesh()]) { m.userData.paint = true; scene.add(m); } scene.add(leaves.mesh());

  /* ground mesh, tinted to match the grass */
  const low = new THREE.Color('#4f9330'), high = new THREE.Color('#9cc544'), dirt = new THREE.Color('#9a7448'), cliff = new THREE.Color('#8f958c'), c = new THREE.Color();
  const info = (x, z) => {
    const slope = hypot(height(x + .5, z) - height(x - .5, z), height(x, z + .5) - height(x, z - .5));
    let bare = smooth(.95, 1.5, slope), path = 0;
    for (const s of spots) { const d = hypot(s[0] - x, s[1] - z); if (d < s[2] + .5) path = max(path, 1 - smooth(s[2] * .45, s[2] + .5, d)); }
    return { hue: min(1, max(0, noise(x / 11, z / 11) * .75 + noise(x / 2.7 + 50, z / 2.7) * .45 - .1)), bare, path };
  };
  const g = new THREE.PlaneGeometry(SIZE, SIZE, N - 1, N - 1).rotateX(-PI / 2), p = g.attributes.position, col = new Float32Array(N * N * 3), tex = new Uint16Array(N * N * 4), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < N * N; i++) {
    const x = p.getX(i), z = p.getZ(i), q = info(x, z); p.setY(i, H[i]);
    c.copy(low).lerp(high, q.hue).lerp(dirt, q.path * .8).lerp(cliff, q.bare); col.set([c.r * .86, c.g * .86, c.b * .86], i * 3);
    tex.set([half(H[i]), half(max(0, 1 - q.path * 1.1) * (1 - q.bare)), half(q.hue), half(1)], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); ground.receiveShadow = true; ground.userData.paint = true; scene.add(ground);

  /* grass: one patch of blades that wraps around the player forever */
  const map = new THREE.DataTexture(tex, N, N, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  const U = { uMap: { value: map }, uTime: { value: 0 }, uMid: { value: new THREE.Vector3() }, uPush: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -99, 0, .5)) }, uLow: { value: low }, uHigh: { value: high } };
  const T = blades > 50000 ? 52 : 38, gg = new THREE.InstancedBufferGeometry(), W = .034;
  gg.setAttribute('position', new THREE.Float32BufferAttribute([-W, 0, 0, W, 0, 0, -W * .8, .4, 0, W * .8, .4, 0, -W * .5, .74, 0, W * .5, .74, 0, 0, 1, 0], 3));
  gg.setAttribute('normal', new THREE.Float32BufferAttribute(Array(7).fill([0, 1, 0]).flat(), 3));
  gg.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
  const o = new Float32Array(blades * 4); for (let i = 0; i < o.length; i++) o[i] = Math.random();
  gg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(o, 4)); gg.instanceCount = blades;
  const gm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  gm.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `attribute vec4 aSeed; uniform sampler2D uMap; uniform float uTime; uniform vec3 uMid; uniform vec4 uPush[3]; varying vec2 vG;\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3((aSeed.z-.5)*.5, 1., (aSeed.w-.5)*.5));')
      .replace('#include <begin_vertex>', `
        vec2 w = uMid.xz + mod(aSeed.xy*${T.toFixed(1)} - uMid.xz + ${(T / 2).toFixed(1)}, ${T.toFixed(1)}) - ${(T / 2).toFixed(1)};
        vec4 m = texture2D(uMap, ((w/${SIZE.toFixed(1)}+.5)*${(N - 1).toFixed(1)}+.5)/${N.toFixed(1)});
        float far = distance(w, uMid.xz), show = m.g * (1.-smoothstep(${(T * .3).toFixed(1)}, ${(T * .49).toFixed(1)}, far));
        float tall = (.17 + .3*aSeed.z*aSeed.z + .12*m.b) * show, t = position.y, an = aSeed.w*6.283;
        if (show < .15) tall = 0.;
        tall *= smoothstep(.5, 1.7, distance(vec3(w.x, m.r+.3, w.y), cameraPosition));
        vec3 side = vec3(cos(an), 0., sin(an)), lean = vec3(-side.z, 0., side.x) * (aSeed.z-.3) * .5;
        float gust = sin(w.x*.35 + w.y*.22 + uTime*1.5) * .5 + sin(w.x*1.3 - w.y*.9 + uTime*2.9) * .22;
        lean += vec3(.8, 0., .45) * gust * .5;
        float squash = 1.;
        for (int i=0;i<3;i++) { vec3 d = vec3(w.x, m.r + .15, w.y) - uPush[i].xyz; float k = 1.-smoothstep(0., uPush[i].w, length(d)); lean += normalize(vec3(d.x,0.,d.z)+1e-4) * k * 2.2; squash -= k*.45; }
        vec3 transformed = vec3(w.x, m.r - .02, w.y) + side * position.x * (1. + far*.05) * step(.01, tall) + (vec3(0., max(.3, squash), 0.)*t + lean*t*t) * tall;
        vG = vec2(t, clamp(m.b + (aSeed.w-.5)*.35, 0., 1.));`);
    s.fragmentShader = `uniform vec3 uLow, uHigh; varying vec2 vG;\n` + s.fragmentShader.replace('#include <color_fragment>',
      `vec3 gc = mix(uLow, uHigh, vG.y); diffuseColor.rgb = mix(gc*.74, gc*1.22 + vec3(.05,.05,.0), vG.x);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const grass = new THREE.Mesh(gg, gm); grass.frustumCulled = false; grass.receiveShadow = true; scene.add(grass);

  /* wild flowers */
  const nF = 900, fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.045, 0).scale(1, .6, 1), new THREE.MeshLambertMaterial({ flatShading: true }), nF), fc = ['#ffffff', '#ffd84a', '#ff7eb0', '#ffffff', '#b28bff'];
  for (let i = 0; i < nF; i++) {
    const k = floor(i / 15), a = hash(k, 3) * PI * 2, d = 4 + hash(k, 8) * 52, x = cos(a) * d + rnd(-1.8, 1.8), z = sin(a) * d + rnd(-1.8, 1.8), s = free(x, z, 0) ? rnd(.7, 1.4) : 0;
    fl.setMatrixAt(i, I.clone().makeScale(s, s, s).setPosition(x, height(x, z) + rnd(.26, .42), z)); fl.setColorAt(i, c.set(fc[floor(hash(k, 5) * 5)]));
  }
  fl.frustumCulled = false; scene.add(fl);

  /* sky */
  const sun = new THREE.Vector3(.52, .62, .58).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: U.uTime, uSun: { value: sun } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float uTime; uniform vec3 uSun;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
        vec3 c=mix(vec3(.72,.88,.93), vec3(.13,.43,.80), pow(y,.55));
        float s=max(dot(v,uSun),0.); c+=vec3(1.,.82,.5)*(pow(s,7.)*.16+pow(s,900.)*3.);
        vec2 p=v.xz/(y+.16)*1.5+uTime*.008; float f=n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*9.)*.08;
        c=mix(c, vec3(1.,.985,.95), smoothstep(.5,.72,f)*smoothstep(.02,.22,y)*.9);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  scene.fog = new THREE.Fog('#bfe0ea', 38, 190);

  return { uniforms: U, sky, sun, grass: gg, blades };
}
