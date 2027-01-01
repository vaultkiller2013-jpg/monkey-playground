// Smooth sculpting. Shapes are blended like clay (signed distances with a soft union), then meshed with surface nets.
// This is what keeps people and animals round instead of blocky.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';
// prim = { a, b, r, r2, c: colour, k: blend, s: [x,y,z] squash, bone, cut: true to carve }
export const P = (a, b, r, r2, c, o = {}) => ({ a, b: b || a, r, r2: r2 ?? r, c, k: .03, s: [1, 1, 1], bone: 0, ...o });
export const mirror = list => list.flatMap(p => [p, { ...p, a: [-p.a[0], p.a[1], p.a[2]], b: [-p.b[0], p.b[1], p.b[2]], bone: p.boneR ?? p.bone }]);
function dist(p, x, y, z) {
  const [ax, ay, az] = p.a, bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az, l = bx * bx + by * by + bz * bz;
  const t = l ? clamp(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / l, 0, 1) : 0, s = p.s;
  return (Math.hypot((x - ax - bx * t) / s[0], (y - ay - by * t) / s[1], (z - az - bz * t) / s[2]) - lerp(p.r, p.r2, t)) * Math.min(s[0], s[1], s[2]);
}
export function sculpt(prims, res, opt = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of prims) { p.lo = []; p.hi = []; for (let i = 0; i < 3; i++) { const R = Math.max(p.r, p.r2) * p.s[i]; p.lo[i] = Math.min(p.a[i], p.b[i]) - R; p.hi[i] = Math.max(p.a[i], p.b[i]) + R; if (!p.cut) { lo[i] = Math.min(lo[i], p.lo[i]); hi[i] = Math.max(hi[i], p.hi[i]); } } }
  for (let i = 0; i < 3; i++) { lo[i] -= res * 2.5; hi[i] += res * 2.5; }
  const nx = Math.ceil((hi[0] - lo[0]) / res) + 1, ny = Math.ceil((hi[1] - lo[1]) / res) + 1, nz = Math.ceil((hi[2] - lo[2]) / res) + 1, F = new Float32Array(nx * ny * nz).fill(1);
  const I = (i, j, k) => i + nx * (j + ny * k), cl = (v, m) => clamp(v, 0, m - 1);
  for (const p of prims) {
    const m = p.k + res * 2.5, b = [0, 1, 2].map(i => [cl(Math.floor((p.lo[i] - m - lo[i]) / res), [nx, ny, nz][i]), cl(Math.ceil((p.hi[i] + m - lo[i]) / res), [nx, ny, nz][i])]);
    for (let k = b[2][0]; k <= b[2][1]; k++) for (let j = b[1][0]; j <= b[1][1]; j++) for (let i = b[0][0]; i <= b[0][1]; i++) {
      let d = dist(p, lo[0] + i * res, lo[1] + j * res, lo[2] + k * res); const q = I(i, j, k), f = F[q];
      if (p.cut) { d = -d; const h = Math.max(p.k - Math.abs(f - d), 0) / p.k; F[q] = Math.max(f, d) + h * h * p.k * .25; } else { const h = Math.max(p.k - Math.abs(f - d), 0) / p.k; F[q] = Math.min(f, d) - h * h * p.k * .25; }
    }
  }
  const V = [], ids = new Int32Array(F.length).fill(-1), T = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0, neg = 0; const v = []; for (let c = 0; c < 8; c++) { v[c] = F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) neg++; }
    if (!neg || neg === 8) continue;
    for (let c = 0; c < 8; c++) for (const e of [1, 2, 4]) { if (c & e) continue; const a = v[c], b = v[c | e]; if (a < 0 === b < 0) continue; const t = a / (a - b); x += (c & 1) + (e === 1 ? t : 0); y += (c >> 1 & 1) + (e === 2 ? t : 0); z += (c >> 2) + (e === 4 ? t : 0); n++; }
    ids[I(i, j, k)] = V.length / 3; V.push(lo[0] + (i + x / n) * res, lo[1] + (j + y / n) * res, lo[2] + (k + z / n) * res);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? T.push(a, b, c, a, c, d) : T.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[I(i, j, k)] < 0;
    if (s !== F[I(i + 1, j, k)] < 0) quad(ids[I(i, j - 1, k - 1)], ids[I(i, j, k - 1)], ids[I(i, j, k)], ids[I(i, j - 1, k)], s);
    if (s !== F[I(i, j + 1, k)] < 0) quad(ids[I(i - 1, j, k - 1)], ids[I(i - 1, j, k)], ids[I(i, j, k)], ids[I(i, j, k - 1)], s);
    if (s !== F[I(i, j, k + 1)] < 0) quad(ids[I(i - 1, j - 1, k)], ids[I(i, j - 1, k)], ids[I(i, j, k)], ids[I(i - 1, j, k)], s);
  }
  const g = new THREE.BufferGeometry(), K = [], SI = [], SW = [], cols = prims.map(p => new THREE.Color(p.c ?? 0xffffff)), fuzz = opt.fuzz ?? .0015;
  for (let n = 0; n < V.length; n += 3) {
    let r = 0, gg = 0, b = 0, w = 0; const bw = {}; let best = 1e9; const ds = prims.map(p => { const d = p.cut ? 1e9 : dist(p, V[n], V[n + 1], V[n + 2]); best = Math.min(best, d); return d; }), cb = Math.min(...prims.map((p, i) => ds[i] - (p.pri || 0)));
    prims.forEach((p, i) => { if (ds[i] > best + .2) return; const q = Math.exp(-(ds[i] - (p.pri || 0) - cb) / fuzz); r += cols[i].r * q; gg += cols[i].g * q; b += cols[i].b * q; w += q; const e = Math.exp(-(ds[i] - best) / (opt.soft ?? .028)); bw[p.bone] = Math.max(bw[p.bone] || 0, e); });
    K.push(r / w, gg / w, b / w);
    if (opt.skin) { const top = Object.entries(bw).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((a, e) => a + e[1], 0); for (let i = 0; i < 4; i++) { SI.push(top[i] ? +top[i][0] : 0); SW.push(top[i] ? top[i][1] / sum : 0); } }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(T); g.computeVertexNormals();
  if (opt.skin) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); }
  return g;
}
