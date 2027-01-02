// Cutting anything anywhere: splits a closed mesh along a surface, and builds the raw cross-section that shows.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, abs, sin, cos, PI, hypot } = Math;

/** side(x, y, z) > 0 goes to `far`. Returns null when the cut misses. Chains are the rims it leaves, whole loops or open pieces of one. */
export function splitGeo(geo, side) {
  const names = Object.keys(geo.attributes).filter(n => n !== 'uv'), A = names.map(n => geo.attributes[n]), P = geo.attributes.position, N = P.count, S = new Float32Array(N), ud = geo.userData, W = ['skin', 'silver'].filter(k => ud[k]); let pos = 0;
  for (let i = 0; i < N; i++) { const s = side(P.getX(i), P.getY(i), P.getZ(i)); S[i] = abs(s) < 1e-6 ? 1e-6 : s; if (S[i] > 0) pos++; }
  if (!pos || pos === N) return null;
  const out = () => ({ a: A.map(() => []), w: W.map(() => []), ix: [], map: new Map(), n: 0 }), near = out(), far = out();
  const put = (o, key, i, j, t) => { let id = o.map.get(key); if (id !== undefined) return id; id = o.n++; o.map.set(key, id); A.forEach((at, q) => { const z = at.itemSize; for (let c = 0; c < z; c++) { const u = at.array[i * z + c]; o.a[q].push(j < 0 ? u : u + (at.array[j * z + c] - u) * t); } }); W.forEach((k, q) => { const u = ud[k][i]; o.w[q].push(j < 0 ? u : u + (ud[k][j] - u) * t); }); return id; };
  const vert = (o, i) => put(o, i, i, -1), edge = (o, i, j) => { if (i > j) [i, j] = [j, i]; return put(o, N + i * N + j, i, j, S[i] / (S[i] - S[j])); }, next = new Map(), rim = new Map(), into = new Set();
  const mark = (i, j) => { if (i > j) [i, j] = [j, i]; const k = i * N + j; if (!rim.has(k)) { const t = S[i] / (S[i] - S[j]); rim.set(k, V().fromBufferAttribute(P, i).lerp(V().fromBufferAttribute(P, j), t)); } return k; };
  const I = geo.index ? geo.index.array : Array.from({ length: N }, (_, i) => i); for (let q = 0; q < I.length; q += 3) {
    let a = I[q], b = I[q + 1], c = I[q + 2]; const sa = S[a] > 0, sb = S[b] > 0, sc = S[c] > 0;
    if (sa === sb && sb === sc) { const o = sa ? far : near; o.ix.push(vert(o, a), vert(o, b), vert(o, c)); continue; }
    if (sb !== sa && sb !== sc) [a, b, c] = [b, c, a]; else if (sc !== sa && sc !== sb) [a, b, c] = [c, a, b];      // a is alone on its side
    const one = S[a] > 0 ? far : near, two = S[a] > 0 ? near : far; one.ix.push(vert(one, a), edge(one, a, b), edge(one, a, c));
    const e = edge(two, a, b), f = edge(two, a, c), vb = vert(two, b), vc = vert(two, c); two.ix.push(e, vb, vc, e, vc, f);
    const m = mark(a, b), n = mark(a, c); if (S[a] > 0) { next.set(m, n); into.add(n); } else { next.set(n, m); into.add(m); }
  }
  const make = o => { const g = new THREE.BufferGeometry(); names.forEach((n, q) => g.setAttribute(n, new THREE.BufferAttribute(new A[q].array.constructor(o.a[q]), A[q].itemSize))); g.setIndex(o.ix); W.forEach((k, q) => { g.userData[k] = o.w[q]; }); return g; };
  const chains = [], walk = first => { const L = []; let k = first; for (let i = 0; i < 20000 && next.has(k); i++) { L.push(rim.get(k)); const n = next.get(k); next.delete(k); k = n; } if (k !== first) L.push(rim.get(k)); L.whole = k === first; if (L.length > 1) chains.push(L); };
  for (const k of [...next.keys()]) if (!into.has(k) && next.has(k)) walk(k); while (next.size) walk(next.keys().next().value);
  return { near: make(near), far: make(far), chains };
}

/** Joins open rims end to end, whichever way round each one runs, until every one of them is a loop. */
export function joinLoops(chains) {
  const loops = chains.filter(c => c.whole), open = chains.filter(c => !c.whole).map(c => [...c]);
  while (open.length) {
    const L = open.pop(); for (; ;) {
      const end = L[L.length - 1]; let best = end.distanceToSquared(L[0]), at = -1, turn = false; if (L.length < 4) best = 1e9;
      open.forEach((c, i) => { const a = end.distanceToSquared(c[0]), b = end.distanceToSquared(c[c.length - 1]); if (a < best) { best = a; at = i; turn = false; } if (b < best) { best = b; at = i; turn = true; } });
      if (at < 0) break; const c = open.splice(at, 1)[0]; if (turn) c.reverse(); L.push(...c);
    } loops.push(L);
  }
  return loops.map(L => L.filter((p, i) => p.distanceToSquared(L[(i + 1) % L.length]) > 1e-9)).filter(L => L.length > 4);
}

/** Splits long edges until none near `where` is longer than h. where(x, y, z) → true inside the area to refine. */
export function refine(geo, where, h, passes = 5) {
  const names = Object.keys(geo.attributes).filter(n => n !== 'uv'), at = names.map(n => [...geo.attributes[n].array]), sz = names.map(n => geo.attributes[n].itemSize), pi = names.indexOf('position'), P = at[pi], W = ['skin', 'silver'].filter(k => geo.userData[k]).map(k => [k, [...geo.userData[k]]]);
  let ix = [...geo.index.array], n = P.length / 3, did = false;
  for (let pass = 0; pass < passes; pass++) {
    const mids = new Map(), out = []; let any = false;
    const mid = (a, b) => { if (a > b) [a, b] = [b, a]; const key = a * 1e6 + b; let m = mids.get(key); if (m !== undefined) return m; const x = (P[a * 3] + P[b * 3]) / 2, y = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, z = (P[a * 3 + 2] + P[b * 3 + 2]) / 2; m = -1; if (hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) > h && where(x, y, z)) { m = n++; at.forEach((v, q) => { for (let c = 0; c < sz[q]; c++) v.push((v[a * sz[q] + c] + v[b * sz[q] + c]) / 2); }); for (const [, v] of W) v.push((v[a] + v[b]) / 2); any = true; } mids.set(key, m); return m; };
    for (let q = 0; q < ix.length; q += 3) {
      let [a, b, c] = [ix[q], ix[q + 1], ix[q + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a), k = (x >= 0) + (y >= 0) + (z >= 0);
      if (!k) { out.push(a, b, c); continue; } if (k === 3) { out.push(a, x, z, x, b, y, z, y, c, x, y, z); continue; }
      if (k === 1) { if (y >= 0) [a, b, c, x] = [b, c, a, y]; else if (z >= 0) [a, b, c, x] = [c, a, b, z]; out.push(a, x, c, x, b, c); continue; }
      if (x < 0) [a, b, c, x, y] = [b, c, a, y, z]; else if (y < 0) [a, b, c, x, y] = [c, a, b, z, x];   // now x and y are the split ones
      out.push(x, b, y, a, x, y, a, y, c);
    }
    ix = out; if (!any) break; did = true;
  }
  if (!did) return geo; const g = new THREE.BufferGeometry(); names.forEach((k, q) => g.setAttribute(k, new THREE.BufferAttribute(new geo.attributes[k].array.constructor(at[q]), sz[q]))); g.setIndex(ix); Object.assign(g.userData, geo.userData); for (const [k, v] of W) g.userData[k] = v; return g;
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

/** A lid over a rim of any shape. n points out of the piece, rough says how torn it is, deep(x, y, z) how far under the skin a point lies. */
export function fillRim(L, n, rough, deep) {
  const c = V(); for (const p of L) c.add(p); c.divideScalar(L.length); const u = V(1, 0, 0); if (abs(n.x) > .8) u.set(0, 1, 0); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u), q = V();
  const flat = L.map(p => new THREE.Vector2(q.copy(p).sub(c).dot(u), q.dot(w))), tris = THREE.ShapeUtils.triangulateShape(flat, []); if (!tris.length) return null; let area = 0, r = 0; const turn = THREE.ShapeUtils.isClockWise(flat);
  for (const [a, b, d] of tris) area += abs((flat[b].x - flat[a].x) * (flat[d].y - flat[a].y) - (flat[b].y - flat[a].y) * (flat[d].x - flat[a].x)) / 2; r = Math.sqrt(area / PI);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(p => [p.x, p.y, p.z]), 3)); g.setIndex(tris.flatMap(([a, b, d]) => turn ? [a, d, b] : [a, b, d])); g = refine(g, () => true, max(.007, min(.024, r / 5)), 7);
  const P = g.attributes.position, D = new Float32Array(P.count), M = L.length, S = new Float64Array(M * 5); let far = 0; for (let j = 0; j < M; j++) { const a = flat[j], b = flat[(j + 1) % M], dx = b.x - a.x, dy = b.y - a.y; S.set([a.x, a.y, dx, dy, 1 / (dx * dx + dy * dy || 1)], j * 5); far = max(far, abs(dx), abs(dy)); } far += .02;   // the rim as plain numbers: only how near the edge is matters, and only within 2 cm
  for (let i = 0; i < P.count; i++) {
    q.fromBufferAttribute(P, i); if (i >= M) {                                // dish the middle in a little, and tear it up if it was torn
      const x = q.clone().sub(c).dot(u), y = q.clone().sub(c).dot(w); let e = .0004; for (let j = 0; j < M * 5; j += 5) { const ex = x - S[j], ey = y - S[j + 1]; if (abs(ex) > far || abs(ey) > far) continue; const t = max(0, min(1, (ex * S[j + 2] + ey * S[j + 3]) * S[j + 4])), fx = ex - S[j + 2] * t, fy = ey - S[j + 3] * t, d = fx * fx + fy * fy; if (d < e) e = d; } e = Math.sqrt(e);
      const in_ = min(1, e / .018), lump = .55 + .45 * sin(x * 130 + 1) * sin(y * 115 + 2) + .3 * sin(x * 260 - y * 210); q.addScaledVector(n, -in_ * (.0012 + rough * .014 * max(0, lump))); P.setXYZ(i, q.x, q.y, q.z);
    } D[i] = deep(q.x, q.y, q.z);
  }
  g.setAttribute('aD', new THREE.BufferAttribute(D, 1)); g.computeVertexNormals(); return { g, c, r };
}

/** A few balls that fill a piece, for bumping into things. */
export function balls(geo, S) {
  geo.computeBoundingBox(); const s = geo.boundingBox.getSize(V()), lo = geo.boundingBox.min, k = s.x > s.y ? (s.x > s.z ? 0 : 2) : s.y > s.z ? 1 : 2, e = s.toArray(), thin = max(.014, min(...e)), n = max(1, min(6, Math.round(e[k] / (thin * .9)))), P = geo.attributes.position, B = Array.from({ length: n }, () => ({ lo: V(1e9, 1e9, 1e9), hi: V(-1e9, -1e9, -1e9), c: 0 })), q = V(), out = [];
  for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i); const b = B[min(n - 1, (q.getComponent(k) - lo.getComponent(k)) / (e[k] || 1) * n | 0)]; b.lo.min(q); b.hi.max(q); b.c++; }
  for (const b of B) if (b.c > 2) { const d = b.hi.clone().sub(b.lo).toArray(); d[k] = 9; const r = max(.01, min(...d) * .47), m = b.lo.add(b.hi).multiplyScalar(.5); if (S) m.multiply(S); out.push([m, r * (S ? S.x : 1)]); }
  return out.length ? out : [[geo.boundingBox.getCenter(V()), .014]];
}
