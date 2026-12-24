// Works out the light inside the facility by following rays from every surface, and saves it as facility-light.js.
// Run it after changing facility-plan.js:  npm i three three-mesh-bvh pngjs && node source/bake-facility.mjs
// Sector B has its own light: change sector-plan.js, then run  node source/bake-facility.mjs sector
// So does the coin shop: change shop-plan.js, then run  node source/bake-facility.mjs shop
// The lobby and the shop have a second light for Christmas (xmas-plan.js):  node source/bake-facility.mjs facility xmas  and  shop xmas
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs'; import os from 'node:os'; import { createRequire } from 'node:module';
const NOEL = globalThis.XMAS = process.argv.includes('xmas'), { coat, GLOWS, NIGHT } = await import(new URL('../xmas-plan.js', import.meta.url));
const req = createRequire(process.cwd() + '/'), { mesh } = await import(new URL('../facility-plan.js', import.meta.url)), WHAT = ['sector', 'shop'].includes(process.argv[2]) ? process.argv[2] : 'facility', { plan } = await import(new URL(`../${WHAT}-plan.js`, import.meta.url));
const load = n => req(n), T = await load('three'), P = plan(), [W, H] = P.size, N = W * H, RAYS = +(process.env.RAYS || 160); if (NOEL) { coat(P.patches, WHAT); P.lamps.push(...GLOWS[WHAT]); }
const SUN = NOEL ? NIGHT.sun : [1, .87, .63], SUND = new T.Vector3(12, 17, 8).normalize(), SKYC = NOEL ? NIGHT.sky : [.40, .47, .52], GROUND = NOEL ? NIGHT.ground : [.14, .16, .08], LAMP = [1, .92, .81].map(v => v * +(process.env.LAMP || 4.4)), BOUNCE = 5;
const AVG = { floor: [.70, .58, .44], tile: [.92, .92, .92], art: [.8, .8, .8], wood: [.85, .85, .85], ...(WHAT === 'sector' && { floor: [.6, .6, .6], conc: [.7, .7, .7], rust: [.6, .55, .5], art: [.5, .5, .5], brick: [.6, .6, .6], grate: [.4, .4, .4] }) };
const lin = P.patches.map(p => { const c = new T.Color(p.c), a = AVG[p.m] || [1, 1, 1]; return [c.r * a[0], c.g * a[1], c.b * a[2]]; });

if (!isMainThread) {
  const { MeshBVH } = await load('three-mesh-bvh'), { k, n, direct, hits, ok } = workerData, pos = [], idx = [], tri = [], uv = [], kind = [];
  const M = mesh(P.patches); for (const m in M) { const o = M[m], b = pos.length / 3; pos.push(...o.pos); uv.push(...o.luv); idx.push(...o.idx.map(i => i + b)); for (let i = 0; i < o.idx.length; i += 3) { tri.push(o.id[o.idx[i]]); } } 
  for (const [a, y, z, A, Y, Z] of P.casts) { const b = pos.length / 3; for (let i = 0; i < 8; i++) { pos.push(i & 1 ? A : a, i & 2 ? Y : y, i & 4 ? Z : z); uv.push(0, 0); } for (const [m, n, o, p] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) { idx.push(b + m, b + n, b + o, b + m, b + o, b + p); tri.push(-2, -2); } }
  { const b = pos.length / 3; pos.push(-80, -.12, 80, 80, -.12, 80, 80, -.12, -80, -80, -.12, -80); uv.push(0, 0, 0, 0, 0, 0, 0, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); tri.push(-1, -1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const bvh = new MeshBVH(g, { indirect: true }), ray = new T.Ray(), I = g.index.array, A = g.attributes.position.array;
  const cast = far => bvh.raycastFirst(ray, T.DoubleSide, 0, far), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), nn = new T.Vector3(), o = new T.Vector3(), t1 = new T.Vector3(), t2 = new T.Vector3(), bar = new T.Vector3();
  const D = new Float32Array(direct), HT = new Int32Array(hits), OK = new Uint8Array(ok);
  P.patches.forEach((p, id) => {
    if (!p.at || id % n !== k) return; const [tw, th] = p.tex, soft = p.m === 'leaf';
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const u = i / (tw - 1), v = j / (th - 1), e = .004, q = (p.at[1] + j) * W + p.at[0] + i, at = (x, y) => p.f(p.vs && x === 1 ? 0 : x, y); a.set(...at(u, v));
      const U0 = Math.max(0, u - e), U1 = Math.min(1, u + e), V0 = Math.max(0, v - e), V1 = Math.min(1, v + e); t1.set(...at(U1, v)).sub(b.set(...at(U0, v))); t2.set(...at(u, V1)).sub(b.set(...at(u, V0))); nn.crossVectors(t1, t2); if (nn.length() < 1e-9) { if (p.vs && v > .95) nn.set(0, 1, 0); else continue; } nn.normalize(); if (soft && nn.y < 0) nn.negate();
      o.copy(a).addScaledVector(nn, .004); t1.set(Math.abs(nn.x) > .9 ? 0 : 1, Math.abs(nn.x) > .9 ? 1 : 0, 0).cross(nn).normalize(); t2.crossVectors(nn, t1); let back = 0, R = 0, G = 0, B = 0; const spin = Math.random();
      for (let r = 0; r < RAYS; r++) {
        const s = (r + Math.random()) / RAYS, f = (r * .61803399 + spin) % 1 * 6.28318, x = Math.sqrt(s); ray.origin.copy(o); ray.direction.copy(nn).multiplyScalar(Math.sqrt(1 - s)).addScaledVector(t1, x * Math.cos(f)).addScaledVector(t2, x * Math.sin(f)); const h = cast(Infinity); let to = -1;
        if (!h) { const y = Math.max(0, ray.direction.y); if (ray.direction.y > 0) { R += SKYC[0] * (1.2 - .4 * y); G += SKYC[1] * (1.1 - .2 * y); B += SKYC[2]; } }
        else { const f3 = h.faceIndex * 3, pid = tri[h.faceIndex]; if (pid === -2) { R += .16; G += .13; B += .09; } else if (pid < 0) { R += GROUND[0]; G += GROUND[1]; B += GROUND[2]; } else if (P.patches[pid].at) { const [i0, i1, i2] = [I[f3], I[f3 + 1], I[f3 + 2]]; if (h.face.normal.dot(ray.direction) > 0 && P.patches[pid].m !== 'leaf') back++; else { T.Triangle.getBarycoord(h.point, a.fromArray(A, i0 * 3), b.fromArray(A, i1 * 3), c.fromArray(A, i2 * 3), bar); const lu = uv[i0 * 2] * bar.x + uv[i1 * 2] * bar.y + uv[i2 * 2] * bar.z, lv = uv[i0 * 2 + 1] * bar.x + uv[i1 * 2 + 1] * bar.y + uv[i2 * 2 + 1] * bar.z; to = Math.min(H - 1, Math.floor(lv * H)) * W + Math.min(W - 1, Math.floor(lu * W)); } } }
        HT[q * RAYS + r] = to;
      }
      if (back > RAYS * .3) { HT.fill(-1, q * RAYS, q * RAYS + RAYS); continue; } OK[q] = 1; const w = 1 / RAYS; R *= w; G *= w; B *= w;
      const cs = nn.dot(SUND); if (cs > 0) { let s = 0; for (let r = 0; r < 6; r++) { ray.origin.copy(o); ray.direction.copy(SUND).add(b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.03)).normalize(); if (!cast(Infinity)) s++; } s *= cs / 6; R += SUN[0] * s; G += SUN[1] * s; B += SUN[2] * s; }
      for (const l of P.lamps) { b.set(l.x, l.y, l.z).sub(o); const d2 = b.lengthSq(); if (!l.all && b.dot(nn) < -.4 || d2 > 160) continue; let s = 0; const K = 8; for (let r = 0; r < K; r++) { const f = (r + Math.random()) / K * 6.28318, m = Math.sqrt(Math.random()) * l.r; ray.origin.copy(o); b.set(l.x + Math.cos(f) * m, l.y, l.z + Math.sin(f) * m).sub(o); const L = b.length(); ray.direction.copy(b).divideScalar(L); const cn = ray.direction.dot(nn), cl = l.all ? 1 : ray.direction.y; if (cn <= 0 || cl <= 0) continue; if (!cast(L - .01)) s += cn * (.45 + .55 * cl) / Math.max(.15, L * L); } s *= l.power / K; const c = l.c ?? LAMP; R += c[0] * s; G += c[1] * s; B += c[2] * s; }
      D[q * 3] = R; D[q * 3 + 1] = G; D[q * 3 + 2] = B;
    }
  }); parentPort.postMessage('done');
} else {
  const { PNG } = await load('pngjs'), sh = n => new SharedArrayBuffer(n), direct = sh(N * 12), hits = sh(N * RAYS * 4), ok = sh(N), n = os.cpus().length, t = Date.now(); new Int32Array(hits).fill(-1);
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((y, no) => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: { k, n, direct, hits, ok } }); w.on('message', y); w.on('error', no); }))); console.log('rays', (Date.now() - t) / 1000, 's', W, H);
  const D = new Float32Array(direct), HT = new Int32Array(hits), OK = new Uint8Array(ok), own = new Int32Array(N).fill(-1); P.patches.forEach((p, id) => { if (p.at) for (let j = 0; j < p.tex[1]; j++) for (let i = 0; i < p.tex[0]; i++) own[(p.at[1] + j) * W + p.at[0] + i] = id; });
  // smooth inside each surface, and fill in spots that are hidden inside something
  const tidy = L => P.patches.forEach(p => { if (!p.at) return; const [w, h] = p.tex, g = p.at, src = new Float32Array(w * h * 3); let good = Uint8Array.from({ length: w * h }, (_, i) => OK[(g[1] + (i / w | 0)) * W + g[0] + i % w]); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) src[i * 3 + c] = L[((g[1] + (i / w | 0)) * W + g[0] + i % w) * 3 + c];
    for (let pass = 0; pass < 60 && good.some(v => !v) && good.some(v => v); pass++) { const next = good.slice(); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; if (good[q]) continue; let s = [0, 0, 0], k = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= w || y >= h || !good[y * w + x]) continue; k++; for (let c = 0; c < 3; c++) s[c] += src[(y * w + x) * 3 + c]; } if (k) { for (let c = 0; c < 3; c++) src[q * 3 + c] = s[c] / k; next[q] = 1; } } good = next; }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let c = 0; c < 3; c++) { let s = 0, k = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= w || y >= h) continue; const m = (a ? 1 : 2) * (b ? 1 : 2); s += src[(y * w + x) * 3 + c] * m; k += m; } L[((g[1] + j) * W + g[0] + i) * 3 + c] = s / k; } });
  tidy(D); let L = D.slice(); for (let b = 0; b < BOUNCE; b++) { const X = new Float32Array(N * 3); for (let q = 0; q < N; q++) { if (own[q] < 0 || !OK[q]) continue; for (let r = 0; r < RAYS; r++) { const h = HT[q * RAYS + r]; if (h < 0 || own[h] < 0) continue; const a = lin[own[h]]; for (let c = 0; c < 3; c++) X[q * 3 + c] += L[h * 3 + c] * a[c]; } for (let c = 0; c < 3; c++) X[q * 3 + c] = D[q * 3 + c] + X[q * 3 + c] / RAYS; } tidy(X); L = X; }
  const png = new PNG({ width: W, height: H }), enc = v => { v = Math.min(1, Math.max(0, v / P.range)); return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); };
  for (let q = 0; q < N; q++) { for (let c = 0; c < 3; c++) png.data[q * 4 + c] = enc(L[q * 3 + c]); png.data[q * 4 + 3] = 255; }
  const mean = {}; for (let q = 0; q < N; q++) if (own[q] >= 0) { const m = P.patches[own[q]].m, a = mean[m] ??= [0, 0, 0, 0]; a[3]++; for (let c = 0; c < 3; c++) a[c] += L[q * 3 + c]; } for (const m in mean) console.log(m, mean[m].slice(0, 3).map(v => (v / mean[m][3]).toFixed(2)).join(' '));
  const buf = PNG.sync.write(png); writeFileSync(new URL(`../${WHAT}-light${NOEL ? '-xmas' : ''}.js`, import.meta.url), `// Made by source/bake-facility.mjs. Do not edit.\nexport default 'data:image/png;base64,${buf.toString('base64')}';\n`); console.log('saved', buf.length, (Date.now() - t) / 1000, 's');
}
