// The monkey: an implicit surface (smoothly blended blobs) turned into one skinned
// mesh, covered with shells of fur. No legs, long arms, three digits per hand.
import * as THREE from 'three';
import { patch } from './shade.js';

const S = [.2, -.29, .02], A = [.8, -.6, 0], L1 = .44, L2 = .42;            // right shoulder, arm axis, bone lengths
const at = d => [S[0] + A[0] * d, S[1] + A[1] * d, S[2] + A[2] * d];
const E = at(L1), W = at(L1 + L2), Q = [-.6, -.8, 0];                        // elbow, wrist, palm normal
const hp = (f, s, q = 0) => [W[0] + A[0] * f + Q[0] * q, W[1] + A[1] * f + Q[1] * q, W[2] + s]; // point in the hand: forward, side, palmward
const DIG = [ // three chunky digits: [knuckle, middle, tip, radius]
  [hp(.095, .034), hp(.165, .056, -.006), hp(.222, .068, .02), .028],
  [hp(.1, -.022), hp(.178, -.034, -.006), hp(.238, -.036, .02), .028],
  [hp(.03, -.045, .004), hp(.072, -.098, .002), hp(.112, -.128, .02), .026],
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
  d = smin(d, cap(x, y, z, [0, -.08, .03], [0, -.27, .03], .1, .118), .08);
  let t = ell(x, y, z, 0, -.33, .025, .215, .13, .135);
  t = smin(t, ell(x, y, z, 0, -.455, .01, .176, .175, .142), .09);
  t = smin(t, ell(x, y, z, .068, -.345, -.055, .09, .075, .05), .05);        // pecs
  d = smin(d, t, .06);
  // arm
  let a = cap(x, y, z, S, E, .088, .063);
  a = smin(a, cap(x, y, z, at(.12), at(.3), .07, .064), .05);
  a = smin(a, cap(x, y, z, E, at(L1 + .17), .06, .072), .05);                // heavy forearm
  a = smin(a, cap(x, y, z, at(L1 + .17), W, .072, .046), .04);
  // hand
  const hx = x - W[0], hy = y - W[1], f = hx * A[0] + hy * A[1], q = hx * Q[0] + hy * Q[1];
  let h = ell(f, z - S[2], q, .05, 0, 0, .075, .06, .034);
  for (const g of DIG) h = smin(h, Math.min(cap(x, y, z, g[0], g[1], g[3], g[3] * .93), cap(x, y, z, g[1], g[2], g[3] * .93, g[3] * .84)), .016);
  a = smin(a, h, .035);
  return smin(d, a, .05);
}
// 0 green fur, 1 grey fur, 2 dark
function region(X, y, z) {
  const x = Math.abs(X);
  if (ell(x, y, z, .0125, -.022, -.178, .0065, .006, .014) < .001) return 2;
  const f = (x - W[0]) * A[0] + (y - W[1]) * A[1];
  if (x > .3 && f > -.035) return 1;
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
  const lo = [-1.13, -.99, -.25], hi = [1.13, .25, .25];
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

// bones: 0 trunk, 1 head, then per side (left, right): upper arm, forearm, hand, fingers, thumb
const JOINT = [[0, -.35, 0], [0, -.06, .01]];
for (const s of [-1, 1]) for (const j of [S, E, W, hp(.085, .006), DIG[2][0]]) JOINT.push([s * j[0], j[1], j[2]]);
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function weights(X, y, z) {
  const x = Math.abs(X), o = X < 0 ? 2 : 7, f = (x - S[0]) * A[0] + (y - S[1]) * A[1];
  const off = Math.hypot(x - S[0] - A[0] * f, y - S[1] - A[1] * f, z - S[2]);
  const arm = sm(-.1, .13, f - Math.max(0, off - .09) * 1.5) * sm(.12, .2, x);
  const w = new Map(), put = (b, v) => v > .001 && w.set(b, (w.get(b) || 0) + v);
  const head = sm(-.21, -.12, y) * (1 - arm); put(1, head); put(0, 1 - arm - head);
  const fore = sm(L1 - .075, L1 + .075, f), hand = sm(L1 + L2 - .05, L1 + L2 + .03, f), g = f - L1 - L2;
  const th = sm(-.055, -.085, z - S[2]) * sm(.01, .04, g), fi = sm(.075, .115, g) * (1 - th);
  put(o, arm * (1 - fore)); put(o + 1, arm * (fore - hand)); put(o + 2, arm * hand * (1 - th - fi)); put(o + 3, arm * hand * fi); put(o + 4, arm * hand * th);
  const l = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0);
  while (l.length < 4) l.push([0, 0]);
  return [l.map(a => a[0]), l.map(a => a[1] / t)];
}

const FUR_V = /* glsl */`
  attribute float region; attribute float furLen;
  varying vec3 vRest; varying vec3 vRN; varying float vReg; varying float vH; varying float vHead;`;
const FUR_F = /* glsl */`
  uniform vec3 uFur; uniform vec3 uHeadPos;
  varying vec3 vRest; varying vec3 vRN; varying float vReg; varying float vH; varying float vHead;
  vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h33(i).x,h33(i+vec3(1,0,0)).x,f.x),mix(h33(i+vec3(0,1,0)).x,h33(i+vec3(1,1,0)).x,f.x),f.y),
               mix(mix(h33(i+vec3(0,0,1)).x,h33(i+vec3(1,0,1)).x,f.x),mix(h33(i+vec3(0,1,1)).x,h33(i+vec3(1,1,1)).x,f.x),f.y),f.z); }`;

function coatGeometry(cell) {
  const { P, N, I } = mesh(cell), n = P.length / 3, reg = new Float32Array(n), fl = new Float32Array(n), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], r = region(x, y, z), ax = Math.abs(x);
    reg[i] = r;
    const sock = sm(.034, .052, Math.hypot(ax - .052, y - .03, (z + .158) * .9)), dark = sm(.004, .02, mouth(x, y, z));
    const g = (ax - W[0]) * A[0] + (y - W[1]) * A[1], hand = ax > .3 ? sm(.06, -.06, g) : 1;
    const face = z < -.02 && y > -.16 ? sm(.1, .17, Math.hypot(ax * .9, y + .01)) : 1;
    fl[i] = r === 2 ? 0 : .0165 * sock * dark * (.2 + .8 * hand) * (.3 + .7 * face);
    const [b, w] = weights(x, y, z); si.set(b, i * 4); sw.set(w, i * 4);
  }
  const attrs = { position: new THREE.Float32BufferAttribute(P, 3), normal: new THREE.Float32BufferAttribute(N, 3),
    region: new THREE.BufferAttribute(reg, 1), furLen: new THREE.BufferAttribute(fl, 1),
    skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4) };
  return { attrs, I, n };
}

export function buildMonkey({ shells = 18 } = {}) {
  const fine = coatGeometry(.0105), rough = coatGeometry(.0165); // the rough one is for headsets
  const fill = (g, { attrs, I }) => { for (const k in attrs) g.setAttribute(k, attrs[k]); g.setIndex(I); return g; };
  const base = fill(new THREE.BufferGeometry(), fine), fur = fill(new THREE.InstancedBufferGeometry(), fine), baseLo = fill(new THREE.BufferGeometry(), rough), furLo = fill(new THREE.InstancedBufferGeometry(), rough);
  const quality = (lite, n) => { skin.geometry = lite ? baseLo : base; coat.geometry = lite ? furLo : fur; fur.instanceCount = furLo.instanceCount = U.uShells.value = n; };
  fur.instanceCount = shells;

  const U = { uFur: { value: new THREE.Color('#55c832') }, uHeadPos: { value: new THREE.Vector3() }, uMove: { value: new THREE.Vector3() }, uShells: { value: shells } };
  const material = shell => {
    const m = new THREE.MeshStandardMaterial({ roughness: .88, metalness: 0, envMapIntensity: .55 });
    return patch(m, { key: shell ? 'shell' : 'skin', ao: .8, body: true, before(s) {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uShells; uniform vec3 uMove;${FUR_V}`)
        .replace('#include <begin_vertex>', `
          vH = ${shell ? '(float(gl_InstanceID)+1.)/uShells' : '0.'};
          vRest = position; vRN = normal; vReg = region;
          vHead = (skinIndex.x==1.?skinWeight.x:0.)+(skinIndex.y==1.?skinWeight.y:0.)+(skinIndex.z==1.?skinWeight.z:0.);
          vec3 swirl = vec3(sin(position.y*23.+position.z*17.), -1.1, sin(position.x*21.+position.y*13.)*.8) + uMove;
          vec3 comb = swirl - normal*dot(swirl,normal);
          vec3 transformed = position + normal*furLen*vH + comb*furLen*vH*vH*.55;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FUR_F}`)
        .replace('#include <color_fragment>', `
          // the first-person camera sits inside the head, so the head is skipped for it only
          if ((vHead > .02 || (vRest.y > -.31 && abs(vRest.x) < .2)) && distance(cameraPosition, uHeadPos) < .34) discard;
          vec3 cp = vRest*265., ci = floor(cp), rnd = h33(ci), dv = cp - (ci+.25+.5*rnd);
          float strand = length(dv - vRN*dot(dv,vRN));
          float tuft = n3(vRest*46.), broad = n3(vRest*11.+4.);
          float hh = (.45+.55*rnd.z)*(.62+.55*tuft);
          ${shell ? 'if (vReg > 1.2 || vH > hh || strand > mix(.78,.16,vH/hh)) discard;' : ''}
          float g = smoothstep(.28,.72, vReg + (rnd.x-.5)*.55);
          vec3 green = uFur*mix(.62,1.18,tuft)*mix(.82,1.12,broad);
          green = mix(green, green*vec3(1.35,1.16,.75), rnd.y*.35);
          vec3 grey = vec3(.5,.51,.52)*mix(.72,1.2,tuft)*mix(.9,1.1,rnd.y);
          vec3 c = mix(green, grey, g);
          c *= mix(.34, 1.28, ${shell ? 'vH' : 'clamp(1.-vReg*.0,0.,1.)*.12'});
          float mq = length(vec2(vRest.y+.083+vRest.x*vRest.x*3.2, max(abs(vRest.x)-.042,0.)));
          if (vReg > 1.2 || (vRest.z < -.1 && mq < .0078)) c = vec3(.012,.008,.008);
          diffuseColor.rgb = c;`)
        .replace('#include <opaque_fragment>', `
          float rim = pow(1.-clamp(dot(normalize(vNormal), normalize(vViewPosition)),0.,1.), 2.6);
          outgoingLight += diffuseColor.rgb*rim*${shell ? 'vH*.55' : '.05'}*(.3+dot(reflectedLight.indirectDiffuse,vec3(1.)));
          #include <opaque_fragment>`);
    } });
  };
  const bones = JOINT.map(j => { const b = new THREE.Bone(); b.position.set(...j); return b; });
  const group = new THREE.Group(); group.add(...bones); group.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);
  const skin = new THREE.SkinnedMesh(base, material(false)), coat = new THREE.SkinnedMesh(fur, material(true));
  for (const m of [skin, coat]) { m.frustumCulled = false; m.bind(skel, new THREE.Matrix4()); group.add(m); }
  skin.castShadow = true; skin.receiveShadow = coat.receiveShadow = true;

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
  const rest = [-1, 1].map(s => ({
    arm: basis(new THREE.Vector3(s * A[0], A[1], 0), new THREE.Vector3(0, 0, 1), q()).invert(),
    hand: basis(new THREE.Vector3(s * A[0], A[1], 0), new THREE.Vector3(-s * Q[0], -Q[1], 0), q()).invert(),
  }));
  const handQ = [q(), q()], bodyQ = q(), t1 = v(), t2 = v(), curl = [0, 0]; let blink = 2, first = true, bodyYaw = 0;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // st: {p, v, yaw, pitch, hands:[{pos,n,touch,grip,held}], mode}
  function pose(st, dt) {
    const p = t1.set(st.p.x + Math.sin(st.yaw) * .09, st.p.y, st.p.z + Math.cos(st.yaw) * .09).clone(), k = first ? 1 : 1 - Math.exp(-10 * dt);
    bodyYaw = first ? st.yaw : bodyYaw + wrap(st.yaw - bodyYaw) * k;
    const cy = Math.cos(-bodyYaw), sy = Math.sin(-bodyYaw), fs = -(st.v.z * cy - st.v.x * sy * -1) ;
    const lean = st.mode === 'climb' ? .12 : THREE.MathUtils.clamp(fs * .035, -.15, .3) + (st.mode === 'run' ? .08 : 0);
    const want = q().setFromEuler(new THREE.Euler(-lean, bodyYaw, 0, 'YXZ')); bodyQ.slerp(want, k);
    if (first) bodyQ.copy(want);
    bones[0].position.set(...JOINT[0]).applyQuaternion(bodyQ).add(p); bones[0].quaternion.copy(bodyQ);
    const hq = q().setFromEuler(new THREE.Euler(st.pitch * (st.quats ? 1 : .75), st.yaw, st.roll || 0, 'YXZ'));
    bones[1].position.set(...JOINT[1]).applyQuaternion(hq).add(p); bones[1].quaternion.copy(hq);
    U.uHeadPos.value.set(st.p.x, st.p.y + .03, st.p.z);
    const fw = v().set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw));
    st.hands.forEach((h, i) => {
      const s = i ? 1 : -1, b = i ? 7 : 2, n = v().set(h.n.x, h.n.y, h.n.z), pos = v().set(h.pos.x, h.pos.y, h.pos.z);
      const sh = v().set(s * S[0], S[1], S[2]).applyQuaternion(bodyQ).add(p), right = v().set(-fw.z, 0, fw.x);
      const reach = pos.clone().sub(sh), contact = h.touch || h.grip;
      // palm lies on the surface; digits point forward, or up when the surface is a wall
      const up = contact ? n.clone() : v().set(0, 1, 0).addScaledVector(reach.clone().normalize(), -.3);
      let f = contact && Math.abs(n.y) < .6 ? v().set(0, 1, 0).addScaledVector(right, s * .25) : fw.clone().addScaledVector(right, s * .32).addScaledVector(v().copy(reach).normalize(), contact ? .15 : .8);
      if (st.quats) { // open hand as tracked: fingers run along the grip's -Y, palm faces inward
        const g = st.quats[i], tf = v().set(0, -1, 0).applyQuaternion(g), tu = v().set(s, 0, 0).applyQuaternion(g);
        if (!contact) { up.copy(tu); f.copy(tf); } else if (Math.abs(tf.dot(n)) < .85) f.copy(tf);
      }
      up.normalize(); f.addScaledVector(up, -f.dot(up)); if (f.lengthSq() < .01) f.copy(right); f.normalize();
      const hw = basis(f, up, q()); handQ[i].slerp(hw, first ? 1 : 1 - Math.exp(-(contact ? 28 : 14) * dt));
      const hf = v().set(0, 0, 1).applyQuaternion(handQ[i]), hu = v().set(0, 1, 0).applyQuaternion(handQ[i]);
      const wr = pos.clone().addScaledVector(hf, -.07).addScaledVector(hu, -.014);
      // two-bone arm, elbow out to the side and back
      const d = v().subVectors(wr, sh), L = d.length(), st2 = Math.max(1, L / (L1 + L2 - .004)), a = L1 * st2, c = L2 * st2; d.normalize();
      const pole = right.clone().multiplyScalar(s).addScaledVector(fw, -.55).addScaledVector(v().set(0, 1, 0), st.mode === 'climb' ? -.5 : .15);
      pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-3) pole.set(0, 1, 0).addScaledVector(d, -d.y); pole.normalize();
      const cs = THREE.MathUtils.clamp((a * a + L * L - c * c) / (2 * a * Math.max(L, .05)), -1, 1), sn = Math.sqrt(1 - cs * cs);
      const el = sh.clone().addScaledVector(d, cs * a).addScaledVector(pole, sn * a), back = pole.clone().negate().addScaledVector(d, .001);
      bones[b].position.copy(sh); basis(v().subVectors(el, sh), back, bones[b].quaternion).multiply(rest[i].arm);
      bones[b + 1].position.copy(el); basis(v().subVectors(wr, el), back, bones[b + 1].quaternion);
      // let the forearm twist halfway with the hand
      const ax = v().subVectors(wr, el).normalize(), side = v().crossVectors(hu, hf).multiplyScalar(s); side.addScaledVector(ax, -side.dot(ax));
      if (side.lengthSq() > .02) basis(ax, side.normalize().multiplyScalar(-s * s).lerp(back, .35), bones[b + 1].quaternion);
      bones[b + 1].quaternion.multiply(rest[i].arm);
      bones[b + 2].position.copy(wr); bones[b + 2].quaternion.copy(handQ[i]).multiply(rest[i].hand);
      curl[i] += ((h.held && h.grip ? .55 : contact ? 0 : h.held ? .1 : .42) - curl[i]) * (1 - Math.exp(-16 * dt));
      const rel = j => t2.set(...JOINT[j]).sub(v().set(...JOINT[b + 2])).applyQuaternion(bones[b + 2].quaternion).add(wr);
      const cu = q().setFromAxisAngle(v().crossVectors(hu, hf).normalize(), curl[i]);
      bones[b + 3].position.copy(rel(b + 3)); bones[b + 3].quaternion.copy(cu).multiply(bones[b + 2].quaternion);
      bones[b + 4].position.copy(rel(b + 4)); bones[b + 4].quaternion.copy(q().setFromAxisAngle(hf, curl[i] * s * .8)).multiply(bones[b + 2].quaternion);
    });
    U.uMove.value.lerp(t2.set(-st.v.x, -st.v.y * .8, -st.v.z).applyQuaternion(bodyQ.clone().invert()).multiplyScalar(.3).clampLength(0, 2), k);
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
      .replace('#include <color_fragment>', 'if (distance(cameraPosition, uHeadPos) < .34) discard;\n#include <color_fragment>');
  };
  return { group, pose, uniforms: U, coat, skin, quality, count: fine.n, snap: () => { first = true; } };
}
