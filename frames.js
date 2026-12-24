// The frames round the portals. Each is made of what it leads to: factory steel, old trees, pine logs, dreamcore's tiles, a circus, or the lobby.
// Their textures are painted here once, while the game loads, with the light and shadow of every bump already in them. That costs a headset nothing.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from './device.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep } = T.MathUtils, TAU = Math.PI * 2, SIZE = LITE ? 256 : 512;
let seed = 77; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };

// ---- textures. Every one repeats without a seam. paint(u, w) gives a color and a height for each spot, and the heights become light and shadow
const hash = (i, j, s) => { let n = Math.imul(i + 11, 374761393) + Math.imul(j + 7, 668265263) + Math.imul(s + 3, 1274126177); n = Math.imul(n ^ n >>> 13, 1103515245); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const mod = (a, n) => (a % n + n) % n;
const noise = (u, w, n, m, s = 0) => { const x = u * n, y = w * m, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), at = (c, d) => hash(mod(i + c, n), mod(j + d, m), s); return lerp(lerp(at(0, 0), at(1, 0), p), lerp(at(0, 1), at(1, 1), p), q); };
const cloud = (u, w, n, m, s = 0, o = 4) => { let t = 0, k = .5, sum = 0; for (let i = 0; i < o; i++) { t += noise(u, w, n << i, m << i, s + i) * k; sum += k; k *= .5; } return t / sum; };
const cells = (u, w, n, m, s = 0) => { const x = u * n, y = w * m, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0; for (let c = -1; c < 2; c++) for (let d = -1; d < 2; d++) { const p = mod(i + c, n), q = mod(j + d, m), e = Math.hypot(i + c + .15 + .7 * hash(p, q, s) - x, j + d + .15 + .7 * hash(p, q, s + 50) - y); if (e < a) { b = a; a = e; id = hash(p, q, s + 90); } else if (e < b) b = e; } return [a, b - a, id]; }; // stones: how far from the middle, how far from the next one, and which
const mix = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k), LOOKS = {
  steel(u, w) { // bolted plates with rust creeping out of the seams
    const x = u * 2 % 1, y = w * 2 % 1, edge = Math.min(x, 1 - x, y, 1 - y), n = cloud(u, w, 5, 5, 1), fine = cloud(u, w, 60, 60, 4, 2), bx = Math.min(Math.abs(x - .13), Math.abs(x - .87)), by = Math.min(Math.abs(y - .13), Math.abs(y - .87)), bolt = Math.hypot(bx, by), rust = clamp((n - .5) * 4 + smoothstep(.12 - edge, 0, .12) * .8 + smoothstep(.1 - bolt, 0, .1) * .5, 0, 1), scratch = smoothstep(noise(u + w * .25, w, 90, 4, 9), .82, .95);
    let c = mix([.42, .47, .47], [.52, .57, .56], fine); c = mix(c, mix([.36, .16, .07], [.62, .30, .12], fine), rust * .9); c = mix(c, [.72, .76, .75], scratch * .5 * (1 - rust)); if (edge < .018) c = [.09, .08, .08];
    return [...c, (edge < .02 ? 0 : 1) + (bolt < .05 ? Math.sqrt(1 - (bolt / .05) ** 2) * 1.6 : 0) + fine * .25 + rust * n * .5];
  },
  hazard(u, w) { const s = mod((u + w) * 4, 1), n = cloud(u, w, 9, 9, 21), worn = smoothstep(n, .56, .66), band = smoothstep(Math.abs(s - .5), .235, .265); return [...mix(mix([.10, .10, .10], [.93, .66, .08], band), [.40, .26, .17], worn * .85), 1 - worn * .7 + noise(u, w, 70, 70, 3) * .2]; },
  rust(u, w) { const n = cloud(u, w, 7, 7, 31), f = noise(u, w, 80, 80, 5); return [...mix(mix([.28, .12, .06], [.68, .33, .13], n), [.42, .47, .45], smoothstep(n, .62, .72)), n * 2 + f * .5]; },
  bark(u, w) { // old bark: deep, twisting cracks with moss in them
    const b = u + .05 * Math.sin(w * TAU) + .03 * cloud(u, w, 4, 4, 2), r = noise(b, w, 13, 3, 6), r2 = noise(b, w, 34, 5, 8), ridge = 1 - Math.abs(r * 2 - 1), h = ridge * .75 + r2 * .35, n = noise(u, w, 70, 70, 4), moss = smoothstep(cloud(u, w, 5, 5, 17), .54, .7);
    let c = mix([.10, .065, .045], [.42, .30, .20], clamp(h, 0, 1)); c = mix(c, [.50, .42, .33], smoothstep(h, .8, 1.05) * .6); c = mix(c, mix([.10, .20, .05], [.34, .50, .14], n), moss * .85); return [...c, h * 2.4 + n * .35 + moss * n * .8];
  },
  stone(u, w) { const [d, e, id] = cells(u, w, 5, 5, 3), n = cloud(u, w, 9, 9, 12), f = noise(u, w, 90, 90, 6), gap = smoothstep(e, .03, .16); let c = mix([.30, .32, .31], [.56, .57, .53], id * .6 + n * .4); c = mix(c, [.20, .33, .12], smoothstep(n, .55, .7) * .6); return [...mix([.07, .08, .06], c, gap), gap * 2.2 + (1 - d) * .8 + n + f * .3]; },
  log(u, w) { // pine bark: long, flaky plates with orange showing in the cracks
    const b = u + .025 * Math.sin(w * TAU * 2) + .03 * cloud(u, w, 5, 5, 19), [, e, id] = cells(b, w, 13, 4, 41), n = cloud(u, w, 14, 14, 13), gap = smoothstep(e, .0, .16), flake = noise(b, w, 26, 7, 7), f = noise(u, w, 80, 80, 9); return [...mix(mix([.20, .10, .05], [.38, .19, .08], n), mix(mix([.40, .27, .18], [.56, .40, .27], id * .6 + flake * .4), [.55, .50, .44], n * .6 + f * .15), gap), gap * 1.3 + flake * 1.1 + f * .35];
  },
  bone(u, w) { const [, e] = cells(u, w, 4, 4, 61), n = cloud(u, w, 8, 8, 27), f = noise(u, w, 70, 70, 5), crack = 1 - smoothstep(e, .0, .025); return [...mix(mix([.62, .56, .42], [.90, .85, .70], n), [.25, .19, .12], crack * .6 + smoothstep(n, .3, .1) * .5), 1 - crack + n + f * .2]; },
  puff(u, w) { const n = cloud(u, w, 4, 4, 33); return [...mix([.80, .88, .97], [1, 1, 1], smoothstep(n, .3, .6)), n * 1.5]; },
  ends(u, w) { const x = u - .5, y = w - .5, r = Math.hypot(x, y) * (1 + .05 * Math.sin(Math.atan2(y, x) * 3 + 1)), g = .5 + .5 * Math.sin(r * 105), crack = smoothstep(.02 - Math.abs(Math.sin(Math.atan2(y, x) * 2.5 + .7)) * r * .6, 0, .02) * smoothstep(r, .05, .1); return [...mix(mix([.62, .42, .22], [.87, .67, .40], g), [.22, .13, .07], Math.max(smoothstep(r, .43, .48), crack * .8)), g * .8 - crack * 2]; },
  dream(u, w) { // little bathroom tiles that a sky was painted on, with three missing colors
    const n = 12, x = u * n % 1, y = w * n % 1, i = Math.floor(u * n), j = Math.floor(w * n), e = Math.min(x, 1 - x, y, 1 - y), t = smoothstep(e, .03, .09), k = hash(i, j, 5), a = (i + .5) / n, b = (j + .5) / n, sky = smoothstep(cloud(a, b, 3, 3, 8, 3), .44, .6), n2 = noise(u, w, 40, 40, 3); let c = mix([.55, .77, .96], [.99, .99, 1], sky); if (k > .93) c = [.98, .73, .82]; else if (k > .88) c = [1, .90, .58]; else if (k > .84) c = [.70, .90, .78]; c = mix(c, [1, 1, 1], .12 * n2); return [...mix([.60, .66, .72], c, t), t * 1.7 + (k - .5) * .5 * t]; },
  tile(u, w) { // the lobby's glazed tiles, with a gold star on every other one
    const n = 4, x = u * n % 1 - .5, y = w * n % 1 - .5, i = Math.floor(u * n) + Math.floor(w * n), e = .5 - Math.max(Math.abs(x), Math.abs(y)), t = smoothstep(e, .02, .06), odd = i % 2, r = Math.abs(x) + Math.abs(y), s = Math.hypot(x, y), g = cloud(u, w, 8, 8, 9); let c = odd ? [.09, .40, .27] : [.95, .87, .70]; if (odd ? r < .3 && !(r < .2 && r > .15) : r > .8 || s < .07) c = odd ? [.93, .69, .24] : [.76, .35, .20]; c = mix(c, [1, 1, 1], g * .14); return [...mix([.35, .24, .17], c, t), t * 2 + smoothstep(e, .06, .13) * .6]; },
  oak(u, w) { const n = noise(u + .04 * Math.sin(w * TAU), w, 40, 3, 4), m = cloud(u, w, 9, 3, 8); return [...mix([.38, .22, .11], [.72, .47, .26], n * .55 + m * .45), n * .9]; },
  candy(u, w) { const s = mod(u + w * 3, 1), n = cloud(u, w, 10, 10, 15), worn = smoothstep(n, .60, .68), k = smoothstep(Math.abs(s - .5), .235, .265); return [...mix(mix([.80, .08, .09], [.95, .90, .80], k), [.42, .30, .20], worn * .8), 1 - worn * .8 + noise(u, w, 60, 60, 2) * .15]; },
  gold(u, w) { const n = cloud(u, w, 8, 8, 25), f = noise(u, w, 70, 70, 7); return [...mix([.50, .32, .08], [.98, .78, .32], n * .8 + f * .2), n * 1.4 + f * .3]; },
  paper(u, w) { // the portal room's wallpaper: gold stars and rings on deep green
    const n = 4, x = u * n % 1 - .5, y = (w * n + (Math.floor(u * n) % 2) * .5) % 1 - .5, r = Math.hypot(x, y), a = Math.atan2(y, x), star = r < .055 + .075 * Math.abs(Math.cos(a * 2)) ** 6, ringed = Math.abs(r - .24) < .008, dot = Math.hypot(Math.abs(x) - .5, y) < .025, weave = .5 + .25 * Math.sin(u * TAU * 128) + .25 * Math.sin(w * TAU * 128), m = cloud(u, w, 4, 4, 11); let c = mix([.10, .30, .28], [.17, .42, .37], m * .7 + weave * .3); if (star || ringed || dot) c = mix(c, [.86, .64, .26], ringed ? .55 : .85); return [...c, weave * .35 + (star || dot ? .7 : 0) + m * .6]; },
  night(u, w) { const m = cloud(u, w, 3, 3, 23), k = hash(Math.floor(u * 64), Math.floor(w * 64), 71), x = u * 64 % 1 - .5, y = w * 64 % 1 - .5, big = k > .994, s = k > .965 && (Math.abs(x) * Math.abs(y) < (big ? .012 : .006) && Math.hypot(x, y) < (big ? .5 : .28)); return [...(s ? [1, .86, .52] : mix([.030, .055, .130], [.085, .125, .270], m)), m * 1.2 + noise(u, w, 90, 90, 3) * .15]; },
}, kept = {};
export function texture(name) {
  if (kept[name]) return kept[name]; const S = SIZE, look = LOOKS[name], h = new Float32Array(S * S), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), I = g.createImageData(S, S), D = I.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = look((x + .5) / S, (y + .5) / S), i = y * S + x; h[i] = p[3]; D[i * 4] = p[0] * 255; D[i * 4 + 1] = p[1] * 255; D[i * 4 + 2] = p[2] * 255; D[i * 4 + 3] = 255; }
  const k = S / 512 * .38; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, at = (a, b) => h[mod(y + b, S) * S + mod(x + a, S)], s = clamp(1 + ((at(1, 0) - at(-1, 0)) + (at(0, 1) - at(0, -1))) * k + (h[i] - (at(3, 0) + at(-3, 0) + at(0, 3) + at(0, -3)) / 4) * .12, .35, 1.7); for (let j = 0; j < 3; j++) D[i * 4 + j] = clamp(D[i * 4 + j] * s, 0, 255); } // lit from the top left
  g.putImageData(I, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return kept[name] = t;
}

// ---- shapes
// Lays a texture over a shape, seen from the side each triangle faces most. k: how often it repeats in a metre
export function lay(g, k = 1) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = v(), b = v(), c = v();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z); for (let j = i; j < i + 3; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j); uv.set(z >= x && z >= y ? [X * k, Y * k] : x >= y ? [Z * k, Y * k] : [X * k, Z * k], j * 2); } }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
// A thick line through points. r(t): how thick it is, bump(t, a): how much a spot sticks out. The texture runs along it
export function sweep(pts, r, { seg = 40, n = 10, bump = null, k = 1, flat = 1 } = {}) {
  const path = new T.CatmullRomCurve3(pts), long = path.getLength(), f = path.computeFrenetFrames(seg), rad = typeof r === 'function' ? r : () => r, P = [], N = [], U = [], I = [], round = Math.max(1, Math.round(rad(.5) * TAU * k)), q = v(), d = v();
  for (let i = 0; i <= seg; i++) { const t = i / seg; path.getPointAt(t, q); for (let j = 0; j <= n; j++) { const a = j % n / n * TAU, s = rad(t) * (1 + (bump ? bump(t, a) : 0)); d.copy(f.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)); N.push(d.x, d.y, d.z); P.push(q.x + d.x * s, q.y + d.y * s, q.z + d.z * s * flat); U.push(j / n * round, t * long * k); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g.toNonIndexed();
}
const box = (w, h, d, x, y, z, k = 1) => lay(new T.BoxGeometry(w, h, d).translate(x, y, z), k);
const rock = (r, x, y, z, sy = .8) => { let g = new T.IcosahedronGeometry(r, 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, o = R(0, 9); for (let i = 0; i < p.count; i++) { const X = p.getX(i) / r, Y = p.getY(i) / r, Z = p.getZ(i) / r, s = 1 + .16 * Math.sin(X * 3 + o) * Math.cos(Z * 3.4 + o) + .1 * Math.sin(Y * 5 + X * 4 + o * 2); p.setXYZ(i, X * r * s, Y * r * s * sy, Z * r * s); } g.computeVertexNormals(); return lay(g.translate(x, y, z), 1.6); };

// The edge of the opening, e further out: up one side, over the top and down the other
export function edge({ half: a, h, side, square }, e = 0, n = 24, foot = 0) {
  if (square) return [v(-a - e, foot), v(-a - e, h + e), v(a + e, h + e), v(a + e, foot)];
  const out = [v(-a - e, foot), v(-a - e, side * .5)]; for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n); out.push(v(Math.cos(t) * (a + e), side + Math.sin(t) * (h - side + e))); } return [...out, v(a + e, side * .5), v(a + e, foot)];
}
const ring = (o, e0, e1, z0, z1, k = 1, bevel = .012) => { const s = new T.Shape([...edge(o, e1), ...edge(o, e0).reverse()].map(p => new T.Vector2(p.x, p.y))); return lay(new T.ExtrudeGeometry(s, { depth: z1 - z0 - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, z0 + bevel), k); }; // a flat band round the opening
const along = (o, e, every, fn) => { const p = edge(o, e, 40), l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + p[i].distanceTo(p[i - 1])); const n = Math.max(2, Math.round(l.at(-1) / every)); for (let j = 0; j <= n; j++) { const at = clamp(l.at(-1) * j / n, .08, l.at(-1) - .08); let i = 1; while (l[i] < at) i++; const t = (at - l[i - 1]) / (l[i] - l[i - 1]); fn(p[i - 1].x + (p[i].x - p[i - 1].x) * t, p[i - 1].y + (p[i].y - p[i - 1].y) * t, j, n); } }; // something every so often along it
const rounded = (o, e, z, foot = -.04) => (o.square ? (() => { const [a, b, c, d] = edge(o, e, 0, foot), r = .1; return [a, a.clone().lerp(b, .5), v(b.x, b.y - r), v(b.x + r * .3, b.y - r * .3), v(b.x + r, b.y), v(0, b.y), v(c.x - r, c.y), v(c.x - r * .3, c.y - r * .3), v(c.x, c.y - r), d.clone().lerp(c, .5), d]; })() : edge(o, e, 14, foot)).map(p => v(p.x, p.y, z)); // the same for sweep()

const BUILD = {
  factory(o, put, glow) {
    put('steel', ring(o, .05, .32, -.15, .13, 1.5)); put('hazard', ring(o, 0, .06, -.17, .17, 1.5)); put('hazard', ring(o, .31, .35, -.16, .16, 1.5));
    along(o, .19, .27, (x, y) => put('rust', lay(new T.CylinderGeometry(.03, .036, .035, 6).rotateX(Math.PI / 2).translate(x, y, .145), 3)));
    for (const [e, z, r] of [[.43, -.02, .045], [.5, -.09, .03]]) { put('rust', sweep(rounded(o, e, z), r, { seg: 44, n: 8, k: 2 })); along(o, e, .8, (x, y) => put('steel', lay(new T.TorusGeometry(r + .008, .016, 6, 12).translate(x, y, z).applyMatrix4(new T.Matrix4()), 3))); }
    for (const s of [-1, 1]) { const x = s * (o.half + .24); put('steel', box(.5, .16, .42, x, .08, 0, 1.6)); put('hazard', box(.52, .04, .44, x, .18, 0, 2)); const y = o.h + (o.square ? .22 : .02), bx = s * (o.half + (o.square ? .2 : .06)); put('steel', lay(new T.CylinderGeometry(.075, .09, .06, 10).rotateX(Math.PI / 2).translate(bx, y, .14), 3)); glow(new T.SphereGeometry(.058, 12, 9).scale(1, 1, 1.25).translate(bx, y, .19), 0xff3a1c, .5); for (let i = 0; i < 3; i++) put('steel', lay(new T.TorusGeometry(.072, .007, 5, 14).rotateY(i * Math.PI / 3).translate(bx, y, .2), 3)); }
  },
  forest(o, put, glow) {
    const low = o.square ? .06 : .1, wob = s => (t, a) => .16 * Math.sin(a * 3 + t * 17 + s) + .10 * Math.sin(a * 5 - t * 31 + s * 2) + .08 * Math.sin(t * 40 + s);
    for (let s = 0; s < 3; s++) { const p = rounded(o, .13, 0, -.12).map((q, i, l) => { const a = i / (l.length - 1) * TAU * 1.7 + s * TAU / 3; return q.add(v(Math.sign(q.x || 1) * Math.cos(a) * low * .7, Math.cos(a) * low * .5, Math.sin(a) * low)); }); put('bark', sweep(p, t => (.085 + .05 * Math.abs(t * 2 - 1) ** 2) * (o.square ? .8 : 1), { seg: 64, n: 10, bump: wob(s), k: 1.5 })); } // three trunks grown round each other
    const thin = o.square ? .6 : 1; for (const s of [-1, 1]) { const x = s * (o.half + .14); for (let i = 0; i < 5; i++) { const a = [-.4, .5, 1.3, 2.3, 3.3][i], l = R(.35, .6) * thin, dx = s * Math.cos(a), dz = Math.sin(a) * (o.square ? .45 : 1); put('bark', sweep([v(x, .34, 0), v(x + dx * l * .3, .16, dz * l * .3), v(x + dx * l * .7, .05, dz * l * .7), v(x + dx * l, -.05, dz * l)], t => .085 * (1 - t * .8), { seg: 10, n: 7, bump: wob(i), k: 1.5 })); }
      if (!o.square) for (const [dx, z, r] of [[.42, .16, .17], [.26, .34, .12], [.6, -.02, .13]]) put('stone', rock(r, s * (o.half + dx), r * .45, z));
      for (const [y, l, up] of o.square ? [] : [[1.35, .4, .35], [2, .5, .5]]) { const b = [v(x, y, 0), v(x + s * l * .5, y + up * .3, .04), v(x + s * l * .8, y + up, .1)]; put('bark', sweep(b, t => .05 * (1 - t * .75), { seg: 8, n: 6, k: 2 })); put('bark', sweep([b[1], v(x + s * l, y + up * .45, -.02), v(x + s * l * 1.25, y + up * .4, .05)], t => .025 * (1 - t * .7), { seg: 6, n: 5, k: 2 })); }
      for (const [y, dz, r] of [[.42, .15, .06], [.56, .12, .042], [.5, .19, .034], [1.12, .15, .05], [1.22, .13, .032]]) { const X = x + R(-.05, .05); glow(new T.SphereGeometry(r, 10, 6, 0, TAU, 0, Math.PI / 2).scale(1, .75, 1).translate(X, y, dz), 0x58ffd0, .22); put('stone', lay(new T.CylinderGeometry(r * .25, r * .35, r * 1.1, 6).translate(X, y - r * .5, dz), 3)); } } // mushrooms
    if (!o.square) { const y = o.h + .24, z = .17; const ball = (r, x, Y, Z, sx = 1, sy = 1, sz = 1) => lay(new T.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y + Y, z + Z), 2); put('bone', ball(.23, 0, .05, -.03, 1, .98, 1)); put('bone', lay(new T.BoxGeometry(.24, .13, .2, 2, 1, 1).translate(0, y - .16, z + .07), 2)); for (const s of [-1, 1]) { put('bone', ball(.075, s * .13, -.06, .12)); put('bone', ball(.08, s * .085, .1, .135, 1.2, .5, .8)); glow(ball(.062, s * .088, .02, .165, 1, 1.05, .5), 0x070504, 0); glow(ball(.022, s * .088, .015, .2), 0xff5a30, .22); }
      glow(ball(.03, 0, -.07, .185, .7, 1.2, .5), 0x070504, 0); for (let i = 0; i < 6; i++) put('bone', lay(new T.BoxGeometry(.03, .07, .03).translate((i - 2.5) * .037, y - .235, z + .165), 2)); } // what lives there looks down at you
  },
  pines(o, put, glow) {
    const r = o.half < .8 ? .11 : .16, e = r + .01, top = o.h + e, plate = (t, a) => .05 * Math.sin(a * 4 + t * 9) + .04 * Math.sin(a * 7 - t * 23), log = (a, b, k, seg = 14) => { put('log', sweep([a, a.clone().lerp(b, .33), a.clone().lerp(b, .67), b], k, { seg, n: 14, bump: plate, k: 1.3 })); const d = b.clone().sub(a).normalize(), q = new T.Quaternion(); for (const [p, s] of [[a, -1], [b, 1]]) { q.setFromUnitVectors(v(0, 0, 1), d.clone().multiplyScalar(s)); put('ends', new T.CircleGeometry(k * 1.02, 18).applyQuaternion(q).translate(p.x + d.x * s * .004, p.y + d.y * s * .004, p.z + d.z * s * .004).toNonIndexed()); } };
    for (const s of [-1, 1]) { log(v(s * (o.half + e), -.05, 0), v(s * (o.half + e), top + r * 1.5, 0), r); if (r > .12) { log(v(s * (o.half + .52), 0, .05), v(s * (o.half + .34), top - .5, 0), r * .55, 8); for (const y of [top - .28, .5]) for (let i = 0; i < 3; i++) put('oak', lay(new T.TorusGeometry(r + .018, .018, 6, 16).rotateX(Math.PI / 2).translate(s * (o.half + e), y + i * .036, 0), 4)); } }
    log(v(-o.half - .55 * (r > .12 ? 1 : .55), top, r * .5), v(o.half + .55 * (r > .12 ? 1 : .55), top, r * .5), r * .95); if (r > .12) log(v(-o.half - .3, top + r * 1.85, 0), v(o.half + .3, top + r * 1.85, 0), r * .8);
    for (const s of [-1, 1]) for (const a of [-1, 1]) put('oak', lay(new T.TorusGeometry(r * 1.32, .017, 6, 18).rotateZ(a * .75).rotateY(.0).translate(s * (o.half + e), top, r * .3), 4)); // rope
    if (r > .12) { const x = o.half + .12, y = top - .52; put('rust', sweep([v(x, y + .5, .2), v(x, y + .42, .3), v(x, y + .2, .3)], .012, { seg: 8, n: 5, k: 3 })); put('rust', lay(new T.ConeGeometry(.12, .1, 12, 1, true).translate(x, y + .2, .3), 3)); glow(new T.SphereGeometry(.06, 12, 9).translate(x, y + .12, .3), 0xffa62e, .55); // the amber lamp you see between the trees
      const S = -o.half - .16, Y = 1.45; put('rust', lay(new T.CylinderGeometry(.02, .02, .3, 6).translate(S, Y - .3, .2), 3)); put('hazard', lay(new T.BoxGeometry(.34, .34, .02).rotateZ(Math.PI / 4).translate(S, Y, .2), 1.5)); // a road sign
      const H = top + r * 1.85 + .12, X = o.half + .14; put('rust', lay(new T.CylinderGeometry(.05, .19, .3, 16, 1, true).rotateX(-Math.PI / 2).translate(X, H + .1, .16), 2)); put('rust', lay(new T.CylinderGeometry(.19, .19, .02, 16, 1, true).rotateX(Math.PI / 2).translate(X, H + .1, .31), 2)); put('steel', lay(new T.CylinderGeometry(.085, .085, .16, 10).rotateX(Math.PI / 2).translate(X, H + .1, -.04), 3)); } // and a siren
  },
  dream(o, put) {
    const big = o.half > .8 && o.h > 2.1, r = big ? .15 : .11; put('dream', sweep(rounded(o, r - .02, 0, -.05), r, { seg: 72, n: 16, k: 1.1 })); if (big) put('dream', sweep(rounded(o, r * 2 + .03, -.06, -.05), .06, { seg: 60, n: 10, k: 1.4 }));
    for (const s of [-1, 1]) { const x = s * (o.half + r - .02), w = r * 3; put('dream', box(w, .1, w, x, .05, 0, 1.1)); put('dream', box(w * .84, .1, w * .84, x, .14, 0, 1.1)); for (const [dx, y, z, k] of big ? [[.24, .1, .16, .15], [.38, .08, .04, .13], [.12, .08, .25, .11], [.3, .2, .06, .1]] : []) put('puff', lay(new T.IcosahedronGeometry(k, 3).scale(1, .8, 1).translate(x + s * dx, y, z), 1.2)); } // a few clouds came down
  },
  home(o, put, glow) {
    const big = o.half > .8, e = big ? .27 : .15; put('tile', ring(o, .035, e, -.13, .11, big ? 1.6 : 2.4)); put('oak', ring(o, 0, .045, -.15, .15, 2)); put('gold', ring(o, e - .01, e + .035, -.14, .14, 2));
    for (const s of [-1, 1]) { const x = s * (o.half + e / 2 + .015); put('oak', box(e + .12, .14, .36, x, .07, 0, 2)); put('gold', box(e + .13, .025, .37, x, .15, 0, 2)); } along(o, e / 2 + .03, big ? .62 : .8, (x, y) => glow(new T.SphereGeometry(big ? .032 : .024, 8, 6).translate(x, y, .125), 0xffe9a8, .16));
    const y = o.h + e * .6, k = big ? 1 : .62, s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, q = (i % 2 ? .075 : .17) * k; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } put('gold', lay(new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 }).translate(0, y, .11), 2));
  },
  carnival(o, put, glow) {
    const r = .09, e = r + .01, top = o.h + e; for (const s of [-1, 1]) { put('candy', sweep([v(s * (o.half + e), -.02, 0), v(s * (o.half + e), top * .5, 0), v(s * (o.half + e), top, 0)], r, { seg: 12, n: 14, k: 1.6 })); put('gold', lay(new T.SphereGeometry(.12, 12, 9).translate(s * (o.half + e), top + .07, 0), 2)); put('gold', lay(new T.CylinderGeometry(.13, .15, .1, 14).translate(s * (o.half + e), .05, 0), 2)); }
    put('candy', box(o.half * 2 + .3, .15, .14, 0, top, 0, 1.6)); put('gold', box(o.half * 2 + .34, .025, .17, 0, top + .08, 0, 2)); for (let i = 0; i < 7; i++) glow(new T.SphereGeometry(.025, 8, 6).translate((i / 6 - .5) * o.half * 2, top, .085), i % 2 ? 0xff5a4a : 0xffe08a, .15);
  },
};

// One frame for an opening { half, h, side, square }. It stands on y 0 and faces +z. to: the group it goes into. tone: how much light there is
// Returns tone(k), to make it darker or lighter later
export function frame(kind, opening, to, { tone = 1, fog = false } = {}) {
  seed = 77; const o = { side: opening.h, ...opening }, piles = {}, bulbs = [], own = [], c = new T.Color(), put = (tex, g) => (piles[tex] ??= []).push(g);
  BUILD[kind](o, put, (g, color, size) => { bulbs.push([g.index ? g.toNonIndexed() : g, color, size]); });
  for (const name in piles) {
    const g = mergeGeometries(piles[name].map(g => { const q = new T.BufferGeometry(); g = g.index ? g.toNonIndexed() : g; for (const k of ['position', 'normal', 'uv']) q.setAttribute(k, g.attributes[k]); return q; })), p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i), out = Math.abs(p.getX(i)) - o.half, lit = .42 + .30 * Math.max(0, y) + .34 * Math.max(0, z) + .16 * Math.max(0, -x * .6 + y * .4), low = .55 + .45 * smoothstep(p.getY(i), -.02, .5), shine = out < .05 && p.getY(i) < o.h ? Math.max(0, -x * Math.sign(p.getX(i))) * .35 : 0; col.fill(Math.min(1.25, (lit + shine) * low * 1.12), i * 3, i * 3 + 3); } // from the front and above, darker by the floor, and some of the portal's own light on the inside
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('normal'); const m = new T.MeshBasicMaterial({ map: texture(name), vertexColors: true, side: T.DoubleSide, fog }); own.push([m, 1]); to.add(new T.Mesh(g, m));
  }
  if (bulbs.length) { const g = mergeGeometries(bulbs.map(([g, color]) => { const q = new T.BufferGeometry(); q.setAttribute('position', g.attributes.position); const a = new Float32Array(g.attributes.position.count * 3); c.set(color); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); q.setAttribute('color', new T.BufferAttribute(a, 3)); return q; })), m = new T.MeshBasicMaterial({ vertexColors: true, fog, toneMapped: false }); own.push([m, .35]); to.add(new T.Mesh(g, m));
    const at = bulbs.map(([g, color, size]) => { g.computeBoundingSphere(); return { p: g.boundingSphere.center, color, size }; }); to.userData.bulbs = at; }
  const set = k => { for (const [m, keep] of own) m.color.setScalar(Math.max(k, keep === 1 ? 0 : k > .1 ? keep : k)); }; set(tone); return { tone: set };
}
