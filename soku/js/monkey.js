// The monkey: an implicit surface (smoothly blended blobs) turned into one closed skinned
// mesh with a painted plush texture. No legs, long arms, three digits per hand.
import * as THREE from 'three';
import { patch } from './shade.js';

const SIZE = .78, S = [.17, -.265, .02], A = [.64, -.76837, 0], L1 = .48, L2 = .46;            // right shoulder, arm axis, bone lengths
const at = d => [S[0] + A[0] * d, S[1] + A[1] * d, S[2] + A[2] * d];
const E = at(L1), W = at(L1 + L2), Q = [-.76837, -.64, 0];                        // elbow, wrist, palm normal
const hp = (f, s, q = 0) => [W[0] + A[0] * f + Q[0] * q, W[1] + A[1] * f + Q[1] * q, W[2] + s]; // point in the hand: forward, side, palmward
const DIG = [ // three chunky digits: [knuckle, middle, tip, radius]
  [hp(.095, .034), hp(.15, .05, -.004), hp(.197, .06, .014), .029],
  [hp(.1, -.022), hp(.16, -.03, -.004), hp(.21, -.032, .014), .029],
  [hp(.03, -.045, .004), hp(.068, -.09, .002), hp(.102, -.116, .014), .027],
];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, a, b, c) => {
  x -= cx; y -= cy; z -= cz;
  const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
};
const cap = (x, y, z, a, b, ra, rb) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
};
const mouth = (x, y, z) => { // a slightly open, unimpressed mouth
  const c = -.083 - x * x * 3.2;
  return Math.max(Math.hypot((y - c) * 1, Math.max(Math.abs(x) - .042, 0)) - .0055, z + .1);
};
function sdf(X, y, z) {
  const x = Math.abs(X);
  // head
  let d = ell(x, y, z, 0, .035, .005, .152, .168, .15);
  d = smin(d, ell(x, y, z, 0, -.058, -.075, .104, .078, .098), .05);         // muzzle
  d = smin(d, cap(x, y, z, [0, .083, -.136], [.07, .07, -.118], .024, .022), .035); // brow ridge
  d = smin(d, ell(x, y, z, .078, -.02, -.098, .042, .04, .04), .04);         // cheeks
  d = smax(d, -ell(x, y, z, .052, .03, -.158, .037, .034, .036), .018);      // eye sockets
  d = smin(d, ell(x, y, z, 0, -.018, -.158, .03, .02, .018), .025);          // nose
  d = smax(d, -ell(x, y, z, .0125, -.022, -.178, .0055, .005, .012), .006);  // nostrils
  const ear = smax(ell(x, y, z, .165, .012, .012, .036, .05, .024), -ell(x, y, z, .176, .012, -.014, .024, .034, .018), .012);
  d = smin(d, ear, .02);
  d = smax(d, -mouth(X, y, z), .006);
  // trunk: wide shoulders, rounded off where legs would be
  // neck, shoulders and egg-shaped trunk flow into each other, rounded off where legs would be
  d = smin(d, cap(x, y, z, [0, -.08, .02], [0, -.25, .025], .096, .135), .09);
  let t = ell(x, y, z, 0, -.345, .02, .19, .17, .135);
  t = smin(t, ell(x, y, z, 0, -.47, .012, .168, .175, .138), .12);
  t = smin(t, cap(x, y, z, [0, -.215, .025], S, .085, .092), .1);
  d = smin(d, t, .09);
  // arm: one tapering tube with a full forearm
  let a = cap(x, y, z, S, E, .09, .068);
  a = smin(a, cap(x, y, z, E, at(L1 + .2), .068, .07), .06);
  a = smin(a, cap(x, y, z, at(L1 + .2), W, .07, .05), .05);
  // hand
  const hx = x - W[0], hy = y - W[1], f = hx * A[0] + hy * A[1], q = hx * Q[0] + hy * Q[1];
  let h = ell(f, z - S[2], q, .05, 0, 0, .075, .06, .034);
  for (const g of DIG) h = smin(h, Math.min(cap(x, y, z, g[0], g[1], g[3], g[3] * .93), cap(x, y, z, g[1], g[2], g[3] * .93, g[3] * .84)), .016);
  a = smin(a, h, .05);
  return smin(d, a, .1);
}
// 0 green fur, 1 grey fur, 2 dark
function region(X, y, z) {
  const x = Math.abs(X);
  if (ell(x, y, z, .0125, -.022, -.178, .0065, .006, .014) < .001) return 2;
  const f = (x - W[0]) * A[0] + (y - W[1]) * A[1];
  if (x > .3 && f > -.02) return 1;
  if (z < .02 && y > -.15) {
    const e = Math.hypot((x - .047) / .068, (y - .03) / .064), m = Math.hypot(x / .122, (y + .062) / .088);
    if (e < 1 || m < 1) return 1;
    if (x > .158 && z < 0 && Math.hypot((x - .176) / .024, (y - .012) / .034) < 1) return 1; // inner ear
  }
  if (z < -.03 && Math.hypot(x / .088, (y + .43) / (y > -.43 ? .125 : .145)) < 1) return 1; // chest patch
  return 0;
}

/* surface nets over the implicit surface */
function mesh(cell = .0105) {
  const lo = [-1.06, -1.25, -.25], hi = [1.06, .25, .25];
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1), [nx, ny, nz] = n, B = 6;
  const F = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = sdf(lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell);
    if (Math.abs(c) > cell * B * 1.25 + .03) { if (c < 0) for (let r = k; r < Math.min(nz, k + B); r++) for (let q = j; q < Math.min(ny, j + B); q++) for (let p = i; p < Math.min(nx, i + B); p++) F[id(p, q, r)] = -1; continue; }
    for (let r = k; r < Math.min(nz, k + B); r++) for (let q = j; q < Math.min(ny, j + B); q++) for (let p = i; p < Math.min(nx, i + B); p++)
      F[id(p, q, r)] = sdf(lo[0] + p * cell, lo[1] + q * cell, lo[2] + r * cell);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = [];
    for (let c = 0; c < 8; c++) { const f = F[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(f); if (f < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, e = 0;
    for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) if (!(c & b) && (v[c] < 0) !== (v[c | b] < 0)) {
      const t = v[c] / (v[c] - v[c | b]); sx += (c & 1) + (b === 1 ? t : 0); sy += (c >> 1 & 1) + (b === 2 ? t : 0); sz += (c >> 2) + (b === 4 ? t : 0); e++;
    }
    vid[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / e) * cell, lo[1] + (j + sy / e) * cell, lo[2] + (k + sz / e) * cell);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    const quad = (o, a, b, c, d) => { if (s === o) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    quad(F[id(i + 1, j, k)] < 0, vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)]);
    quad(F[id(i, j + 1, k)] < 0, vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)]);
    quad(F[id(i, j, k + 1)] < 0, vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)]);
  }
  const N = [], h = .003;
  for (let i = 0; i < P.length; i += 3) for (let it = 0; it < 2; it++) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    let a = sdf(x + h, y, z) - sdf(x - h, y, z), b = sdf(x, y + h, z) - sdf(x, y - h, z), c = sdf(x, y, z + h) - sdf(x, y, z - h);
    const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    if (!it) { const d = Math.max(-cell, Math.min(cell, sdf(x, y, z))); P[i] -= a * d; P[i + 1] -= b * d; P[i + 2] -= c * d; } else N.push(a, b, c);
  }
  return { P, N, I };
}

// bones: 0 trunk, 1 head, then per side: shoulder, upper arm, elbow, forearm, wrist, hand, fingers, thumb.
// Shoulder, elbow and wrist are half-way bones: they turn half as far as the joint, so skin never pinches or tears.
const JOINT = [[0, -.35, 0], [0, -.1, .015]], SIDE = 8;
for (const s of [-1, 1]) for (const j of [S, S, E, E, W, W, hp(.085, .006), DIG[2][0]]) JOINT.push([s * j[0], j[1], j[2]]);
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function weights(X, y, z) {
  const x = Math.abs(X), o = X < 0 ? 2 : 2 + SIDE, f = (x - S[0]) * A[0] + (y - S[1]) * A[1], w = new Map();
  const put = (b, v) => v > .0005 && w.set(b, (w.get(b) || 0) + v);
  const chain = (t, a, mid, b, k) => { put(a, k * Math.max(0, 1 - 2 * t)); put(mid, k * (1 - Math.abs(2 * t - 1))); return k * Math.max(0, 2 * t - 1); };
  const head = sm(-.24, -.11, y) * sm(.24, .17, x); put(1, head);
  let k = chain(sm(-.15, .17, f + Math.max(0, x - S[0]) * .25) * sm(.03, .15, x), 0, o, o + 1, 1 - head);
  if (k) k = chain(sm(L1 - .12, L1 + .12, f), o + 1, o + 2, o + 3, k);
  if (k) {
    k = chain(sm(L1 + L2 - .2, L1 + L2 + .045, f), o + 3, o + 4, o + 5, k);
    const g = f - L1 - L2, th = sm(-.045, -.08, z - S[2]) * sm(.0, .05, g), fi = sm(.065, .12, g) * (1 - th);
    w.delete(o + 5); put(o + 5, k * (1 - th - fi)); put(o + 6, k * fi); put(o + 7, k * th);
  }
  const l = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0);
  while (l.length < 4) l.push([0, 0]);
  return [l.map(a => a[0]), l.map(a => a[1] / t)];
}

// short plush: thousands of soft downward strokes -> height, then a normal map. Tiles.
function plush() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = '#5a5a5a'; x.fillRect(0, 0, n, n); x.lineCap = 'round';
  let q = 5; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 15000; i++) {
    const X = R() * n, Y = R() * n, l = 9 + R() * 17, b = (R() - .5) * 8, v = 20 + R() * 225 | 0; x.strokeStyle = `rgba(${v},${v},${v},.62)`; x.lineWidth = 1.2 + R() * 1.8;
    for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { if (X + ox < -30 || X + ox > n + 30 || Y + oy < -30 || Y + oy > n + 30) continue; x.beginPath(); x.moveTo(X + ox, Y + oy); x.quadraticCurveTo(X + ox + b, Y + oy + l * .5, X + ox + b * .4, Y + oy + l); x.stroke(); }
  }
  const d = x.getImageData(0, 0, n, n), h = new Float32Array(n * n); for (let i = 0; i < h.length; i++) h[i] = d.data[i * 4] / 255;
  for (let y = 0; y < n; y++) for (let X = 0; X < n; X++) { const i = y * n + X; d.data[i * 4 + 1] = 128 + 190 * (h[y * n + (X + 1) % n] - h[y * n + (X + n - 1) % n]); d.data[i * 4 + 2] = 128 - 190 * (h[(y + 1) % n * n + X] - h[(y + n - 1) % n * n + X]); d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

const noise3 = /* glsl */`
  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

export function buildMonkey() {
  const { P, N, I } = mesh(.0092), n = P.length / 3, reg = new Float32Array(n), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; 
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) reg[i] += Math.min(1, region(x + a * .009, y + b * .009, z + c * .009)) / 27; // soft colour borders
    const [b, w] = weights(x, y, z); si.set(b, i * 4); sw.set(w, i * 4);
  }
  const geo = new THREE.BufferGeometry(); geo.setIndex(I);
  for (const [k, a] of Object.entries({ position: new THREE.Float32BufferAttribute(P, 3), normal: new THREE.Float32BufferAttribute(N, 3), region: new THREE.BufferAttribute(reg, 1), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4) })) geo.setAttribute(k, a);

  const U = { uFur: { value: new THREE.Color('#55c832') }, uHeadPos: { value: new THREE.Vector3() }, uPlush: { value: plush() } };
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: .82, metalness: 0, envMapIntensity: .6 }), { key: 'plush', ao: .8, body: true, before(s) {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        uniform vec3 uHeadPos; attribute float region; varying vec3 vRest; varying vec3 vRN; varying float vReg; bool own;
        float bi(float i){ return own && i == 1. ? 0. : i; }`)
      // seen through its own eyes the head folds down into a closed shoulder line, so there is never a hole to look into
      .replace('#include <beginnormal_vertex>', `own = distance(cameraPosition, uHeadPos) < .3;
        vec3 objectNormal = own && position.y > -.235 && abs(position.x) < .19 ? normalize(vec3(normal.x*.3, 1., normal.z*.3)) : normal;`)
      .replace('#include <skinbase_vertex>', THREE.ShaderChunk.skinbase_vertex.replace(/getBoneMatrix\( (skinIndex\.\w) \)/g, 'getBoneMatrix( bi($1) )'))
      .replace('#include <begin_vertex>', `vRest = position; vRN = normal; vReg = region; vec3 transformed = position;
        if (own && position.y > -.235 && abs(position.x) < .19) { transformed.y = -.235 + (position.y + .235)*.04; transformed.xz = vec2(0., .025) + (position.xz - vec2(0., .025))*min(1., .125/max(length(position.xz - vec2(0., .025)), .001)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec3 uFur; uniform sampler2D uPlush; varying vec3 vRest; varying vec3 vRN; varying float vReg; vec3 pTex; vec2 pBump; ${noise3}`)
      .replace('#include <color_fragment>', `
        vec3 tw = pow(abs(normalize(vRN)), vec3(5.)); tw /= tw.x+tw.y+tw.z;
        vec3 tx = texture2D(uPlush, vRest.zy*2.7).rgb, ty = texture2D(uPlush, vRest.xz*2.7).rgb, tz = texture2D(uPlush, vRest.xy*2.7 + .37).rgb;
        pTex = tx*tw.x + ty*tw.y + tz*tw.z;
        float nap = pTex.r, soft = n3(vRest*13.), edge = vReg + (nap-.45)*.5 + (n3(vRest*60.)-.5)*.25;
        float g = smoothstep(.36, .64, edge);
        vec3 green = uFur*mix(.38, 1.2, nap)*mix(.86, 1.1, soft); green = mix(green, green*vec3(1.22, 1.08, .8), smoothstep(.5, .75, nap));
        vec3 grey = vec3(.43, .44, .46)*mix(.45, 1.3, nap)*mix(.9, 1.08, soft);
        vec3 c = mix(green, grey, g);
        float mq = length(vec2(vRest.y+.083+vRest.x*vRest.x*3.2, max(abs(vRest.x)-.042, 0.)));
        float nq = length((vec3(abs(vRest.x), vRest.yz)-vec3(.0125, -.022, -.178))*vec3(1., 1.1, .4));
        if (vRest.z < -.1) c = mix(vec3(.012, .008, .008), c, smoothstep(.0062, .0088, mq)*smoothstep(.005, .0068, nq));
        diffuseColor.rgb = c;`)
      .replace('#include <normal_fragment_maps>', `{ vec2 b = pTex.gb*2.-1.; vec3 up = normalize((viewMatrix*vec4(0., 1., 0., 0.)).xyz), sx = cross(up, normal);
        if (length(sx) > .05) { sx = normalize(sx); normal = normalize(normal - (sx*b.x + cross(normal, sx)*b.y)*.5); } }`)
      .replace('#include <opaque_fragment>', `
        float rim = pow(1.-clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 3.);
        outgoingLight += diffuseColor.rgb*rim*.35*(.3+dot(reflectedLight.indirectDiffuse, vec3(1.)));
        #include <opaque_fragment>`);
  } });
  const bones = JOINT.map(j => { const b = new THREE.Bone(); b.position.set(...j); return b; });
  const group = new THREE.Group(); group.add(...bones); group.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);
  const skin = new THREE.SkinnedMesh(geo, mat); skin.frustumCulled = false; skin.bind(skel, new THREE.Matrix4()); group.add(skin);
  skin.castShadow = skin.receiveShadow = true;
  for (const b of bones) b.matrixAutoUpdate = false;

  /* eyes: big wet white balls, heavy lids, black pupils */
  const eyes = [], head = bones[1], J = JOINT[1];
  const white = new THREE.MeshPhysicalMaterial({ color: '#f4f2ec', roughness: .12, clearcoat: 1, clearcoatRoughness: .03 });
  const dark = new THREE.MeshPhysicalMaterial({ color: '#050505', roughness: .06, clearcoat: 1 });
  const lidM = new THREE.MeshStandardMaterial({ color: '#4a4b4d', roughness: .8, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const o = new THREE.Group(); o.position.set(s * .052 - J[0], .03 - J[1], -.122 - J[2]); o.scale.set(1.08, 1.1, .9);
    const ball = new THREE.Group(); ball.add(new THREE.Mesh(new THREE.SphereGeometry(.033, 32, 24), white));
    const pu = new THREE.Mesh(new THREE.SphereGeometry(.0335, 32, 16, 0, Math.PI * 2, 0, .5), dark); pu.rotation.x = -Math.PI / 2; ball.add(pu);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(.0362, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lidM);
    const low = lid.clone(); o.add(ball, lid, low); head.add(o); eyes.push({ o, ball, lid, low, s });
  }

  /* ---- posing ---- */
  const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion(), M = new THREE.Matrix4();
  const basis = (f, u, out) => { const z = f.clone().normalize(), x = v().crossVectors(u, z).normalize(), y = v().crossVectors(z, x); return out.setFromRotationMatrix(M.makeBasis(x, y, z)); };
  const rest = [-1, 1].map(s => basis(new THREE.Vector3(s * A[0], A[1], 0), new THREE.Vector3(-s * Q[0], -Q[1], 0), q()).invert());
  // place a bone: joint position, turn, and a stretch along the arm so over-reaching lengthens skin evenly
  const one = new THREE.Vector3(SIZE, SIZE, SIZE), SM = new THREE.Matrix4();
  const place = (b, pos, turn, s = 0, k = 1) => {
    const m = bones[b].matrix.compose(pos, turn, one);
    if (k !== 1) { const x = s * A[0], y = A[1], e = k - 1; m.multiply(SM.set(1 + e * x * x, e * x * y, 0, 0, e * x * y, 1 + e * y * y, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); }
    bones[b].matrixWorldNeedsUpdate = true; bones[b].position.copy(pos); bones[b].quaternion.copy(turn);
  };
  const handQ = [q(), q()], bodyQ = q(), t1 = v(), t2 = v(), curl = [0, 0], FORE = L1 * SIZE, AFT = L2 * SIZE; let blink = 2, first = true, bodyYaw = 0;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // st: {p, v, yaw, pitch, hands:[{pos,n,touch,grip,held}], mode}
  function pose(st, dt) {
    const p = t1.set(st.p.x + Math.sin(st.yaw) * .085, st.p.y - .02, st.p.z + Math.cos(st.yaw) * .085).clone(), k = first ? 1 : 1 - Math.exp(-10 * dt);
    bodyYaw = first ? st.yaw : bodyYaw + wrap(st.yaw - bodyYaw) * k;
    const cy = Math.cos(-bodyYaw), sy = Math.sin(-bodyYaw), fs = -(st.v.z * cy - st.v.x * sy * -1) ;
    const lean = st.mode === 'climb' ? .12 : THREE.MathUtils.clamp(fs * .035, -.15, .3) + (st.mode === 'run' ? .08 : 0);
    const want = q().setFromEuler(new THREE.Euler(-lean, bodyYaw, 0, 'YXZ')); bodyQ.slerp(want, k);
    if (first) bodyQ.copy(want);
    const J = (j, turn) => v().set(...JOINT[j]).multiplyScalar(SIZE).applyQuaternion(turn).add(p);
    place(0, J(0, bodyQ), bodyQ);
    const hq = q().setFromEuler(new THREE.Euler(st.pitch * (st.aims ? 1 : .75), st.yaw, st.roll || 0, 'YXZ'));
    place(1, J(1, bodyQ), hq);
    U.uHeadPos.value.set(st.p.x, st.p.y + .03, st.p.z);
    const fw = v().set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw));
    st.hands.forEach((h, i) => {
      const s = i ? 1 : -1, b = 2 + i * SIDE, n = v().set(h.n.x, h.n.y, h.n.z), pos = v().set(h.pos.x, h.pos.y, h.pos.z), contact = h.touch || h.grip;
      const sh = v().set(s * S[0], S[1], S[2]).multiplyScalar(SIZE).applyQuaternion(bodyQ).add(p), right = v().set(-fw.z, 0, fw.x), Yup = v().set(0, 1, 0);
      const reach = pos.clone().sub(sh).normalize();
      // back of the hand, and where the fingers point
      const up = v(), f = v();
      if (st.aims) { up.copy(st.aims[i].back); f.copy(st.aims[i].fwd); } else { up.copy(Yup).addScaledVector(reach, -.3); f.copy(fw).addScaledVector(reach, contact ? 0 : .8).addScaledVector(right, s * .08); }
      if (contact) { // flat on the surface, fingers forward on floors and upward on walls
        up.copy(n); const wall = 1 - Math.min(1, Math.abs(n.y) / .7);
        if (!st.aims) f.lerp(Yup, wall); else if (Math.abs(f.dot(n)) > .8) f.copy(wall > .3 ? Yup : fw);
      }
      up.normalize(); f.addScaledVector(up, -f.dot(up)); if (f.lengthSq() < .01) f.copy(fw).addScaledVector(up, -fw.dot(up)); f.normalize();
      // a wrist only bends so far sideways: pull the fingers back in line with the arm
      const arm = reach.clone().addScaledVector(up, -reach.dot(up));
      if (arm.lengthSq() > .06) { arm.normalize(); const ang = Math.atan2(v().crossVectors(arm, f).dot(up), arm.dot(f)), lim = THREE.MathUtils.clamp(ang, -.6, .6); if (Math.abs(ang) < 2.4) f.copy(arm).applyAxisAngle(up, lim); }
      handQ[i].slerp(basis(f, up, q()), first ? 1 : 1 - Math.exp(-(contact ? 28 : st.aims ? 40 : 14) * dt));
      const hf = v().set(0, 0, 1).applyQuaternion(handQ[i]), hu = v().set(0, 1, 0).applyQuaternion(handQ[i]);
      const wr = pos.clone().addScaledVector(hf, -.06).addScaledVector(hu, -.013);
      // two-bone arm; the elbow hangs down and back, only a little out
      const d = v().subVectors(wr, sh), L = d.length(), st2 = Math.max(1, L / (FORE + AFT - .003)), a = FORE * st2, c = AFT * st2; d.normalize();
      const pole = right.clone().multiplyScalar(s * .7).addScaledVector(fw, -.6).addScaledVector(Yup, -.35);
      pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-3) pole.copy(Yup).addScaledVector(d, -d.y); pole.normalize();
      const cs = THREE.MathUtils.clamp((a * a + L * L - c * c) / (2 * a * Math.max(L, .05)), -1, 1), sn = Math.sqrt(1 - cs * cs);
      const el = sh.clone().addScaledVector(d, cs * a).addScaledVector(pole, sn * a), ua = v().subVectors(el, sh).normalize(), fa = v().subVectors(wr, el).normalize();
      // swing each bone without twisting it; all the twist is shared out along the forearm
      const q0 = q().setFromUnitVectors(t2.set(s * A[0], A[1], 0).applyQuaternion(bodyQ), ua).multiply(bodyQ), q1 = q().setFromUnitVectors(ua, fa).multiply(q0), qh = handQ[i].clone().multiply(rest[i]);
      const half = (x, y) => x.clone().slerp(y, .5);
      place(b, sh, half(bodyQ, q0), s, 1); place(b + 1, sh, q0, s, st2); place(b + 2, el, half(q0, q1), s, st2); place(b + 3, el, q1, s, st2); place(b + 4, wr, half(q1, qh), s, 1); place(b + 5, wr, qh);
      curl[i] += ((h.held && h.grip ? .5 : contact ? 0 : h.held ? .1 : .32) - curl[i]) * (1 - Math.exp(-16 * dt));
      const rel = j => v().set(...JOINT[j]).sub(t2.set(...JOINT[b + 5])).multiplyScalar(SIZE).applyQuaternion(qh).add(wr);
      place(b + 6, rel(b + 6), q().setFromAxisAngle(v().crossVectors(hu, hf).normalize(), curl[i]).multiply(qh));
      place(b + 7, rel(b + 7), q().setFromAxisAngle(hf, curl[i] * s * .7).multiply(qh));
    });
    blink -= dt; if (blink < -.16) blink = 1.5 + Math.random() * 4;
    const shut = blink < 0 ? Math.sin(Math.PI * Math.min(1, -blink / .16)) : 0;
    for (const e of eyes) {
      e.ball.rotation.set(THREE.MathUtils.clamp(st.pitch * .3, -.3, .3) + .05, e.s * -.05 + (st.glance || 0), 0);
      e.lid.rotation.x = .5 - shut * .95; e.low.rotation.x = Math.PI - .62;
    }
    first = false;
  }
  for (const m of [white, dark, lidM]) m.onBeforeCompile = s => { // hidden from the camera that looks out of them
    s.uniforms.uHeadPos = U.uHeadPos;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHeadPos;')
      .replace('#include <color_fragment>', 'if (distance(cameraPosition, uHeadPos) < .3) discard;\n#include <color_fragment>');
  };
  return { group, pose, uniforms: U, skin, count: n, snap: () => { first = true; } };
}
