// Cutting anything anywhere: splits a closed mesh along a surface, and builds the raw cross-section that shows.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, abs, sin, cos, PI, hypot } = Math;

/** side(x, y, z) > 0 goes to `far`. Returns null when the cut misses. Loops are the rims, in order. */
export function splitGeo(geo, side) {
  const names = Object.keys(geo.attributes).filter(n => n !== 'uv'), A = names.map(n => geo.attributes[n]), P = geo.attributes.position, N = P.count, S = new Float32Array(N), ud = geo.userData, W = ['skin', 'silver'].filter(k => ud[k]); let pos = 0;
  for (let i = 0; i < N; i++) { const s = side(P.getX(i), P.getY(i), P.getZ(i)); S[i] = abs(s) < 1e-6 ? 1e-6 : s; if (S[i] > 0) pos++; }
  if (!pos || pos === N) return null;
  const out = () => ({ a: A.map(() => []), w: W.map(() => []), ix: [], map: new Map(), n: 0 }), near = out(), far = out();
  const put = (o, key, i, j, t) => { let id = o.map.get(key); if (id !== undefined) return id; id = o.n++; o.map.set(key, id); A.forEach((at, q) => { const z = at.itemSize; for (let c = 0; c < z; c++) { const u = at.array[i * z + c]; o.a[q].push(j < 0 ? u : u + (at.array[j * z + c] - u) * t); } }); W.forEach((k, q) => { const u = ud[k][i]; o.w[q].push(j < 0 ? u : u + (ud[k][j] - u) * t); }); return id; };
  const vert = (o, i) => put(o, i, i, -1), edge = (o, i, j) => { if (i > j) [i, j] = [j, i]; return put(o, N + i * N + j, i, j, S[i] / (S[i] - S[j])); }, next = new Map(), rim = new Map();
  const mark = (i, j) => { if (i > j) [i, j] = [j, i]; const k = i * N + j; if (!rim.has(k)) { const t = S[i] / (S[i] - S[j]); rim.set(k, V().fromBufferAttribute(P, i).lerp(V().fromBufferAttribute(P, j), t)); } return k; };
  const I = geo.index.array; for (let q = 0; q < I.length; q += 3) {
    let a = I[q], b = I[q + 1], c = I[q + 2]; const sa = S[a] > 0, sb = S[b] > 0, sc = S[c] > 0;
    if (sa === sb && sb === sc) { const o = sa ? far : near; o.ix.push(vert(o, a), vert(o, b), vert(o, c)); continue; }
    if (sb !== sa && sb !== sc) [a, b, c] = [b, c, a]; else if (sc !== sa && sc !== sb) [a, b, c] = [c, a, b];      // a is alone on its side
    const one = S[a] > 0 ? far : near, two = S[a] > 0 ? near : far; one.ix.push(vert(one, a), edge(one, a, b), edge(one, a, c));
    const e = edge(two, a, b), f = edge(two, a, c), vb = vert(two, b), vc = vert(two, c); two.ix.push(e, vb, vc, e, vc, f);
    const m = mark(a, b), n = mark(a, c); if (S[a] > 0) next.set(m, n); else next.set(n, m);
  }
  const make = o => { const g = new THREE.BufferGeometry(); names.forEach((n, q) => g.setAttribute(n, new THREE.BufferAttribute(new A[q].array.constructor(o.a[q]), A[q].itemSize))); g.setIndex(o.ix); W.forEach((k, q) => { g.userData[k] = o.w[q]; }); return g; };
  const loops = []; while (next.size) { const L = [], first = next.keys().next().value; let k = first; for (let i = 0; i < 4000 && next.has(k); i++) { L.push(rim.get(k)); const n = next.get(k); next.delete(k); k = n; } if (L.length > 5) loops.push(L); }
  return loops.length ? { near: make(near), far: make(far), loops } : null;
}

/** Where a plane crosses a mesh, measured along D. */
export function section(geo, n, d, D) {
  const P = geo.attributes.position.array, I = geo.index.array; let lo = 1e9, hi = -1e9, c = 0; const mid = V();
  for (let q = 0; q < I.length; q += 3) for (let e = 0; e < 3; e++) {
    const a = I[q + e] * 3, b = I[q + (e + 1) % 3] * 3, s = P[a] * n.x + P[a + 1] * n.y + P[a + 2] * n.z - d, t = P[b] * n.x + P[b + 1] * n.y + P[b + 2] * n.z - d; if (s > 0 === t > 0) continue;
    const u = s / (s - t), x = P[a] + (P[b] - P[a]) * u, y = P[a + 1] + (P[b + 1] - P[a + 1]) * u, z = P[a + 2] + (P[b + 2] - P[a + 2]) * u, h = x * D.x + y * D.y + z * D.z; lo = min(lo, h); hi = max(hi, h); mid.x += x; mid.y += y; mid.z += z; c++;
  }
  return c ? { lo, hi, mid: mid.divideScalar(c) } : null;
}

/** Raw meat across a rim. n points out of the piece. rough: how torn it is. */
export function meat(L, n, rough) {
  const R = 9, M = L.length, c = V(); for (const p of L) c.add(p); c.divideScalar(M); const u = V(1, 0, 0); if (abs(n.x) > .8) u.set(0, 1, 0); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u), P = [], U = [], ix = [], q = V(); let r = 0; for (const p of L) r += p.distanceTo(c); r /= M;
  for (let i = 0; i <= R; i++) for (let j = 0; j < M; j++) {
    const t = i / R, p = L[j]; q.copy(p).sub(c); const a = Math.atan2(q.dot(w), q.dot(u)), x = q.dot(u) * t, y = q.dot(w) * t; q.multiplyScalar(t).add(c);
    const lump = sin(x / r * 9 + 1) * sin(y / r * 8) * .5 + sin(x / r * 21 + y / r * 13) * .28 + sin(x / r * 37 - y / r * 31) * .16, hold = 1 - t ** 6; q.addScaledVector(n, hold * r * (lump * (.05 + rough * .13) - .03 - (t > .8 && t < .97 ? .05 : 0)));
    P.push(q.x, q.y, q.z); U.push(.5 + cos(a) * t * .49, .5 + sin(a) * t * .49); if (i < R) { const k = (j + 1) % M, A = i * M + j, B = i * M + k; ix.push(A, A + M, B, B, A + M, B + M); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); return { g, c, r };
}
