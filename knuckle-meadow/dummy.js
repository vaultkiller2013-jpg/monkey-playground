// The practice dummy: a T-posed copy of the gorilla you play as, mounted on a post.
// Arms, head (with the whole spine), fingers and eyes tear off, and a switchblade shaves it.
// It is a prop. It never moves by itself, reacts or feels anything; it only wobbles on its post.
import * as THREE from 'three';
import { K, sculpt, ell, cap, join, carve, bodyField, headField, bodyRegion, headRegion, addFace, skinTone, silverTone } from './gorilla.js?v=6';
import { sdf, normal, material, height, log, drum, DUMMY } from './world.js?v=6';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, abs, sin, cos, PI, hypot, random, exp, sqrt } = Math;
const rnd = (a, b) => a + random() * (b - a), pick = a => a[random() * a.length | 0], Z = V(0, 0, 1), UP = V(0, 1, 0);
const t1 = V(), t2 = V(), t3 = V(), n1 = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), one = V(1, 1, 1);

/* ---------- body shapes: the gorilla's own, cut where the joints come apart ---------- */
const HY = 1.04, CUT = { x: .27, y: -.145 }, PALM = 1.005, KNUCKLE = PALM + .085;
const torsoF = (x, y, z) => max(bodyField(x, y, z), abs(x) - CUT.x, y - CUT.y);
const headF = (X, y, z) => {
  const x = abs(X), d = join(headField(X, y, z), max(cap(x, y, z, [0, -.02, .05], [0, -.2, .06], .128), CUT.y - .004 - y), .03);
  return carve(d, ell(x, y, z, [.073, .056, -.15], [.05, .05, .056]), .012);
};
const thumbAt = [KNUCKLE - .068, 0, -.103], thumbDir = [.7, 0, -.714];
const armF = s => (X, y, z) => {                                              // runs outward from the shoulder along x
  const x = X * s;
  let d = join(ell(x, y, z, [.02, 0, 0], [.13, .129, .127]), cap(x, y, z, [0, 0, 0], [.46, 0, 0], .108, .09), .06);
  d = join(d, cap(x, y, z, [.46, 0, 0], [.92, 0, 0], .09, .076), .05); d = join(d, ell(x, y, z, [.76, 0, 0], [.17, .122, .118]), .08);
  d = max(join(d, ell(x, y, z, [PALM, .012, 0], [.112, .063, .116]), .04), x - KNUCKLE);
  const th = max(cap(x, y, z, [PALM - .03, .004, -.06], [thumbAt[0] + .03, 0, thumbAt[2] - .03], .041, .04), (x - thumbAt[0]) * thumbDir[0] + (z - thumbAt[2]) * thumbDir[2]);
  return max(join(d, th, .03), -x);
};
const fingerF = (s, L) => (x, y, z) => max(min(cap(x, y, z, [0, -.02, 0], [0, L * .5, 0], .0385, .0395), cap(x, y, z, [0, L * .5, 0], [s * .034, L, 0], .0395, .0375)), -y);

/* ---------- what is inside ---------- */
function fleshMaps() {
  const S = 512, a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = S;
  const c = a.getContext('2d'), h = b.getContext('2d'), C = S / 2;
  c.fillStyle = '#5c080a'; c.fillRect(0, 0, S, S); h.fillStyle = '#555'; h.fillRect(0, 0, S, S);
  const at = (r, n) => { const t = random() * PI * 2; return [C + cos(t) * r * C, C + sin(t) * r * C, t]; };
  for (let i = 0; i < 260; i++) {                                           // muscle bundles, cut across
    const [x, y, t] = at(Math.sqrt(random()) * .84), w = rnd(9, 30), e = w * rnd(.45, .9);
    const g = c.createRadialGradient(x - w * .2, y - e * .2, 1, x, y, w); g.addColorStop(0, pick(['#b32c2a', '#a11f20', '#8c1517', '#c04038'])); g.addColorStop(1, '#520609');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, w, e, t, 0, 7); c.fill(); c.strokeStyle = 'rgba(226,150,132,.34)'; c.lineWidth = 1.3; c.stroke();
    const k = h.createRadialGradient(x, y, 1, x, y, w); k.addColorStop(0, '#d8d8d8'); k.addColorStop(1, 'rgba(60,60,60,0)'); h.fillStyle = k; h.beginPath(); h.ellipse(x, y, w, e, t, 0, 7); h.fill();
    for (let j = 0; j < 7; j++) { c.fillStyle = pick(['rgba(70,4,8,.6)', 'rgba(232,120,104,.35)']); c.fillRect(x + rnd(-w, w) * .6, y + rnd(-e, e) * .6, 2, 2); }
  }
  for (let i = 0; i < 330; i++) { const [x, y] = at(rnd(.83, .94)), r = rnd(3, 9); c.fillStyle = pick(['#dcae58', '#e8c684', '#c98d3f', '#d99a55']); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); h.fillStyle = 'rgba(235,235,235,.7)'; h.beginPath(); h.arc(x, y, r * .7, 0, 7); h.fill(); }
  for (let i = 0; i < 9; i++) { const [x, y] = at(rnd(.3, .72)), r = rnd(5, 10); c.fillStyle = pick(['#d98a7c', '#8d93b8', '#d98a7c']); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#1d0204'; c.beginPath(); c.arc(x, y, r * .55, 0, 7); c.fill(); h.fillStyle = '#111'; h.beginPath(); h.arc(x, y, r * .6, 0, 7); h.fill(); }
  for (let i = 0; i < 46; i++) { const [x, y] = at(random()), r = rnd(14, 52), g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, 'rgba(94,2,7,.62)'); g.addColorStop(1, 'rgba(94,2,7,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.strokeStyle = '#4d0306'; c.lineWidth = S * .05; c.beginPath(); c.arc(C, C, C * .98, 0, 7); c.stroke();
  const A = new THREE.CanvasTexture(a), B = new THREE.CanvasTexture(b); A.colorSpace = THREE.SRGBColorSpace; A.anisotropy = 4; return [A, B];
}
function splatMap() {
  const S = 512, a = document.createElement('canvas'); a.width = a.height = S; const c = a.getContext('2d'), C = S / 2; c.fillStyle = '#fff'; c.beginPath();
  for (let i = 0; i <= 200; i++) { const t = i / 200 * PI * 2, r = C * (.52 + .1 * sin(t * 3 + 1) + .07 * sin(t * 7) + .05 * sin(t * 13 + 2)); c.lineTo(C + cos(t) * r, C + sin(t) * r); } c.fill();
  for (let i = 0; i < 20; i++) { const t = random() * 7, r = C * rnd(.66, .92); c.beginPath(); c.arc(C + cos(t) * r, C + sin(t) * r, rnd(4, 18), 0, 7); c.fill(); }
  return new THREE.CanvasTexture(a);
}


/* ---------- molten-cheese blood: strands that stretch, sag, thin out, snap and hang ---------- */
const RINGS = 9, SIDES = 6, HALF = RINGS * SIDES;
function gooSet(scene, mat, n) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 2 * HALF * 3), N = new Float32Array(n * 2 * HALF * 3), ix = [];
  for (let h = 0; h < n * 2; h++) for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const a = h * HALF + i * SIDES + j, b = h * HALF + i * SIDES + (j + 1) % SIDES; ix.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(ix); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = true; mesh.visible = false; scene.add(mesh);
  const S = Array.from({ length: n }, () => ({ a: V(), b: V(), A: V(), B: V(), m: [V(), V()], v: [V(), V()], tip: [0, 0] })), set = { mesh, on: false, part: null, age: 0 };
  /** big: wound radius. Ends are given in the local space of the stump and of the torn piece. */
  set.start = (part, r, small) => {
    set.on = true; set.part = part; set.age = 0; set.small = small; mesh.visible = true;
    S.forEach((s, i) => {
      const a = random() * 7, q = sqrt(random()) * r * .85; s.a.set(cos(a) * q, sin(a) * q, 0); s.b.set(-cos(a) * q + rnd(-.3, .3) * r, sin(a) * q + rnd(-.3, .3) * r, 0); s.use = !small || i < 5; s.whole = true; s.web = !small && i % 3 === 2; s.at = rnd(.25, .7);
      s.r = r * (small ? rnd(.07, .16) : i % 4 ? rnd(.05, .11) : rnd(.15, .23)); s.snap = (small ? rnd(.22, .6) : rnd(.55, 1.75)); s.sag = rnd(.06, .3); s.ph = random() * 9; s.hang = small ? rnd(.02, .07) : rnd(.06, .22);
    });
  };
  const tube = (h, f, rad) => {                                              // f(t, out): centre line, rad(t): thickness
    const c = t1, d = t2, u = n1, w = t3; for (let i = 0; i < RINGS; i++) {
      const t = i / (RINGS - 1); f(min(1, t + .04), d); f(max(0, t - .04), c); d.sub(c).normalize(); f(t, c); u.set(0, 0, 1); if (abs(d.z) > .9) u.set(1, 0, 0); w.crossVectors(d, u).normalize(); u.crossVectors(w, d); const r = rad(t);
      for (let j = 0; j < SIDES; j++) { const a = j / SIDES * PI * 2, x = cos(a), y = sin(a), k = (h * HALF + i * SIDES + j) * 3; const nx = u.x * x + w.x * y, ny = u.y * x + w.y * y, nz = u.z * x + w.z * y; N[k] = nx; N[k + 1] = ny; N[k + 2] = nz; P[k] = c.x + nx * r; P[k + 1] = c.y + ny * r; P[k + 2] = c.z + nz * r; }
    }
  };
  const on = (s, t, out) => out.lerpVectors(s.A, s.B, t).addScaledVector(UP, -s.drop * 4 * t * (1 - t));
  set.update = (dt, clock, burst) => {
    if (!set.on) return; set.age += dt; const p = set.part; p.stump.updateWorldMatrix(true, false); p.cap.updateWorldMatrix(true, false);
    S.forEach((s, i) => {
      if (!s.use) { for (const h of [0, 1]) tube(i * 2 + h, (t, o) => o.copy(s.A.copy(s.a).applyMatrix4(p.stump.matrixWorld)), () => 0); return; }
      s.A.copy(s.a).applyMatrix4(p.stump.matrixWorld); s.B.copy(s.b).applyMatrix4(p.cap.matrixWorld);
      const o = S[i - 1]; if (s.web && o.whole && s.whole) on(o, s.at, s.A);  // some strands hang off their neighbour, like a web
      const L = s.A.distanceTo(s.B), pull = L / s.snap, thin = 1 / (1 + L * (set.small ? 13 : 4.2));
      if (s.whole) {
        s.drop = min(L * s.sag * (1.15 - min(1, pull)), .35) + sin(clock * 9 + s.ph) * .006 * min(1, L * 3);
        tube(i * 2, (t, out) => on(s, t * .5, out), t => s.r * (thin + (1 - thin) * (1 - t) ** 3.2)); tube(i * 2 + 1, (t, out) => on(s, .5 + t * .5, out), t => s.r * (thin + (1 - thin) * t ** 3.2));
        if (pull > 1 || (set.age > 9 && pull > .5)) { s.whole = false; on(s, .5, s.m[0]); s.m[1].copy(s.m[0]); s.v[0].subVectors(s.A, s.m[0]).multiplyScalar(5); s.v[1].subVectors(s.B, s.m[1]).multiplyScalar(5); burst(s.m[0], set.small); }
      } else for (const h of [0, 1]) {                                        // snapped: both ends recoil, then dangle with a bead on the tip
        const e = h ? s.B : s.A, m = s.m[h], v = s.v[h]; v.y -= 9.8 * dt; t1.subVectors(m, e); const l = t1.length() || 1; if (l > s.hang) v.addScaledVector(t1, -(l - s.hang) / l * 190 * dt); v.multiplyScalar(exp(-5 * dt)); m.addScaledVector(v, dt);
        if (l > .9) m.lerpVectors(e, m, .9 / l); const mx = m.x, my = m.y, mz = m.z, r = s.r * .8;
        tube(i * 2 + h, (t, out) => out.set(e.x + (mx - e.x) * t, e.y + (my - e.y) * t - .02 * sin(t * PI), e.z + (mz - e.z) * t), t => r * ((1 - t) ** 2 * .9 + .2 + (t > .8 ? .34 * sin((t - .8) / .2 * PI) : 0)) * (t > .99 ? .05 : 1));
      }
    });
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  set.stop = () => { set.on = false; mesh.visible = false; set.part = null; };
  return set;
}

export function makeDummy(scene, sfx, lite) {
  const ground = height(DUMMY.x, DUMMY.z), root = new THREE.Group(); root.name = 'Dummy'; root.position.set(DUMMY.x, ground, DUMMY.z); root.rotation.y = DUMMY.yaw; root.scale.setScalar(K); scene.add(root); root.updateMatrixWorld(true);
  log([DUMMY.x, ground + (HY - .66) * K, DUMMY.z], [DUMMY.x, ground + (HY - .42) * K, DUMMY.z], .2 * K, .22 * K, 'dummy'); log([DUMMY.x, ground, DUMMY.z], [DUMMY.x, ground + .25, DUMMY.z], .045, .045);
  const wood = new THREE.MeshLambertMaterial({ color: '#8b623f' }), pole = new THREE.Mesh(new THREE.CylinderGeometry(.045, .052, .4, 12), wood), base = new THREE.Mesh(new THREE.CylinderGeometry(.34, .37, .07, 20), wood); pole.position.set(0, .16, .03); base.position.y = -.01; pole.castShadow = base.castShadow = base.receiveShadow = base.userData.paint = true; root.add(pole, base);

  /* Each vertex stores how bloody and how shaved it is; the shader breaks that up into smears, stubble and raw flesh. */
  const gore1 = { value: 1 }, skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
  skinMat.onBeforeCompile = s => {
    s.uniforms.uGore = gore1;
    s.vertexShader = 'attribute float aB, aCut; varying float vB, vCut; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vCut = aCut; vO = position; transformed -= normal * (smoothstep(.1,.25,aCut)*.0035 + smoothstep(.4,.75,aCut)*.0075);');
    s.fragmentShader = `uniform float uGore; varying float vB, vCut; varying vec3 vO;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bn = n3(vO*vec3(75.,9.,75.))*.62 + n3(vO*vec3(180.,50.,180.))*.28 + n3(vO*380.)*.1, soaked = vB > .01 ? smoothstep(bn-.05, bn+.07, vB*1.08)*uGore : 0., wet = soaked;
        if (vCut > .02) {
          float edge = (n3(vO*130.)-.5)*.13 + (n3(vO*420.)-.5)*.06, c = min(vCut, mix(.38, 1., uGore)) + edge;
          vec3 bare = vec3(.72,.34,.24) * (.9 + .16*n3(vO*55.)); bare = mix(bare, vec3(.55,.09,.08), .55*n3(vO*26.)*uGore); bare *= 1. - .5*smoothstep(.8,.9,n3(vO*900.));
          float fib = n3(vO*vec3(46.,300.,300.)) * .6 + n3(vO*vec3(24.,130.,130.)) * .4;
          vec3 fat = mix(vec3(.80,.50,.20), vec3(.86,.33,.24), n3(vO*240.)), meat = mix(vec3(.115,.004,.007), vec3(.46,.035,.03), smoothstep(.25,.75,fib)); meat = mix(meat, vec3(.72,.36,.30), smoothstep(.78,.9,fib)*.55);
          float a = smoothstep(.13,.2,c), b = smoothstep(.43,.48,c), d = smoothstep(.55,.64,c);
          vec3 cutc = mix(mix(bare, fat, b), meat, d); cutc = mix(cutc, vec3(.16,.003,.006), (smoothstep(.40,.44,c)-smoothstep(.46,.5,c))*.9);
          diffuseColor.rgb = mix(diffuseColor.rgb, cutc, a); wet = max(wet*(1.-d*.5), b*.95); soaked *= 1. - d*.72;
        }
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.42,.06,.045), min(vB*.45, .4)*uGore*step(vCut,.3)), vec3(.135,.002,.005)*(.7+bn*.9), soaked);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .17, wet);')
      .replace('#include <opaque_fragment>', 'float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6); outgoingLight += (diffuseColor.rgb * 1.1 + .05) * rim * .85 * (1.-wet);\n#include <opaque_fragment>');
  };
  const [fm, fb] = fleshMaps(), flesh = new THREE.MeshStandardMaterial({ map: fm, bumpMap: fb, bumpScale: 2.2, roughness: .2, side: THREE.DoubleSide });
  const gut = new THREE.MeshStandardMaterial({ color: '#8f1517', roughness: .17 }), sinew = new THREE.MeshStandardMaterial({ color: '#d3a08c', roughness: .25 }), bone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 });
  const BLOOD = new THREE.Color('#4a0206'), c = new THREE.Color(), furC = new THREE.Color('#4a4856'), skinC = new THREE.Color(), silC = new THREE.Color();

  const shells = [];                                                        // every skinned piece, with its own distance field so a blade can find it
  const skinMesh = (f, lo, hi, cell, region, mine) => {
    const g = sculpt(f, lo, hi, cell, region), n = g.attributes.position.count; g.setAttribute('aB', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aCut', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    const m = new THREE.Mesh(g, skinMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (!mine) shells.push({ m, f, lo, hi }); return m;
  };
  const tint = m => { const a = m.geometry.attributes.color, w = m.geometry.userData; for (let i = 0; i < a.count; i++) { c.copy(furC).lerp(silC, w.silver[i]).lerp(skinC, w.skin[i]); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; };
  const clean = m => { for (const k of ['aB', 'aCut']) { const a = m.geometry.attributes[k]; a.array.fill(0); a.needsUpdate = true; } };
  /** Soak the surface round a wound, with runs that creep downward. */
  const soak = (m, p, r, run) => {
    const P = m.geometry.attributes.position, B = m.geometry.attributes.aB;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) - p.x, y = P.getY(i) - p.y, z = P.getZ(i) - p.z, side = hypot(x, z) / (r * 1.7);
      let k = min(1.1, 1.75 - hypot(x, y, z) / r); if (y < 0 && run > 0) k = max(k, max(0, 1 - side * side) * min(.9, 1.1 + y / run));
      if (k > B.getX(i)) B.setX(i, k);
    }
    B.needsUpdate = true;
  };

  /* wound faces: +Z points out of the body */
  function face(r) {
    const R = 11, S = 44, P = [], U = [], ix = [], seed = random() * 9;
    for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) {
      const t = i / R, a = j / S * PI * 2, jag = .5 + .5 * sin(a * 5 + seed) * sin(a * 11 + seed * 2), edge = i === R ? 1 + jag * .16 : 1, rad = r * t * edge;
      P.push(cos(a) * rad, sin(a) * rad, i === R ? r * (.05 + jag * .42) : r * (.12 * sin(a * 3 + t * 9 + seed) * sin(t * 7) - .16 * (1 - t) + rnd(-.03, .03))); U.push(.5 + cos(a) * t * .5, .5 + sin(a) * t * .5);
      if (i < R) { const n = (j + 1) % S, A = i * S + j, B = i * S + n; ix.push(A, A + S, B, B, A + S, B + S); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); return new THREE.Mesh(g, flesh);
  }
  function snapped(r, len, splinter = .6) {
    const g = new THREE.CylinderGeometry(r * .92, r, len, 12, 4), p = g.attributes.position, C = [], k = V();
    for (let i = 0; i < p.count; i++) { k.fromBufferAttribute(p, i); const t = k.y / len + .5, a = Math.atan2(k.z, k.x), in_ = hypot(k.x, k.z) < r * .3; if (t > .99) p.setY(i, k.y + (in_ ? -r * .9 : r * splinter * (sin(a * 3) + sin(a * 5 + 1)) * .8)); c.set(in_ ? '#6b0b0d' : '#efe3c4').lerp(BLOOD, in_ ? 0 : max(0, .95 - t * 1.25)); C.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.translate(0, len / 2, 0); g.rotateX(PI / 2); g.computeVertexNormals(); return new THREE.Mesh(g, bone);
  }
  const cord = (from, len, r, mat, drop = 1) => { const p = [from.clone()]; let d = V(rnd(-.4, .4), rnd(-.4, .4), 1); for (let i = 1; i < 5; i++) { d.add(V(rnd(-.5, .5), rnd(-.5, .5) - .25 * drop, rnd(-.35, .1))).normalize(); p.push(p[i - 1].clone().addScaledVector(d, len / 4)); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 10, r, 6), mat); const e = new THREE.Mesh(new THREE.SphereGeometry(r * 1.25, 6, 5), mat); e.position.copy(p[4]); m.add(e); return m; };
  function wound(parent, at, dir, r, kind) {
    const g = new THREE.Group(); g.position.copy(at); g.quaternion.setFromUnitVectors(Z, dir); parent.add(g); g.add(face(r));
    const shreds = { arm: 9, neck: 11, digit: 2, eye: 2 }[kind]; for (let i = 0; i < shreds; i++) { const a = random() * 7, q = r * rnd(.35, .9); g.add(cord(V(cos(a) * q, sin(a) * q, 0), r * rnd(.5, 1.5), r * rnd(.025, .07), i % 3 ? gut : sinew)); }
    return g;
  }

  /* build the parts */
  const cells = lite ? [.025, .0175, .022, .015] : [.0175, .0135, .0165, .0125], A0 = -.285, AZ = .05;
  const torso = new THREE.Group(); torso.name = 'Torso'; torso.position.y = HY; root.add(torso);
  const torsoSkin = skinMesh(torsoF, [-.32, -.93, -.27], [.32, -.1, .33], cells[0], bodyRegion); torso.add(torsoSkin);
  const onSkin = (f, x, y) => { let z = -.5; for (let i = 0; i < 50; i++) z += f(x, y, z) * .6; return z; };
  const mark = new THREE.Mesh(new THREE.CircleGeometry(.045, 32), new THREE.MeshStandardMaterial({ roughness: .6, side: THREE.DoubleSide, map: (() => { const a = document.createElement('canvas'); a.width = a.height = 128; const x = a.getContext('2d'); for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#15171a' : '#ffcf26'; x.beginPath(); x.moveTo(64, 64); x.arc(64, 64, 64, i * PI / 2, (i + 1) * PI / 2); x.fill(); } const t = new THREE.CanvasTexture(a); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
  mark.position.set(0, -.64, onSkin(torsoF, 0, -.64) - .006); torso.add(mark);
  const parts = [], trims = [{ o: mark, m: torsoSkin, r: .07 }];
  function part(name, kind, parent, pos, skins, stump, capW, o) {
    const node = new THREE.Group(); node.name = name; node.position.copy(pos); if (o.quat) node.quaternion.copy(o.quat); parent.add(node); node.add(...skins);
    const p = { name, kind, node, parent, home: pos.clone(), homeQ: node.quaternion.clone(), skins, stump, cap: capW(node), on: true, held: -1, v: V(), w: V(), still: 0, bleed: 0, k: K, ...o }; parts.push(p); return p;
  }
  const pipe = (x, y, z, r) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, r * .28, 8, 18), sinew); t.position.set(x, y, z); return t; };
  const neckStump = wound(torso, V(0, CUT.y - .004, .058), UP, .124, 'neck'); neckStump.add(pipe(0, .06, .012, .025), pipe(.02, .025, .01, .014)); const hole = new THREE.Mesh(new THREE.CircleGeometry(.036, 20), new THREE.MeshBasicMaterial({ color: '#120001' })); hole.position.set(0, -.02, .012); neckStump.add(hole);
  const headSkin = skinMesh(headF, [-.33, -.25, -.33], [.33, .38, .3], cells[1], headRegion);
  const head = part('head', 'head', torso, V(), [headSkin], neckStump,
    n => { const g = wound(n, V(0, CUT.y, .058), V(0, -1, 0), .126, 'neck'); g.add(pipe(0, -.06, .012, .025)); return g; },
    { need: .3, pts: [V(0, .07, 0), V(0, -.05, -.08)], rad: .27, aim: .19, com: V(0, .03, 0), col: [[V(0, .065, .045), .18], [V(0, -.06, -.08), .125]], I: .02, power: 1, dir: UP, label: 'head', soak: torsoSkin, wr: .124, sr: .19 });
  const looks = addFace(head.node); head.node.traverse(x => { if (x.name === 'Brow') trims.push({ o: x, m: headSkin, r: .05 }); });
  for (const [i, s] of [[0, -1], [1, 1]]) {
    const e = looks.eyes[i], dir = V(s * -.1 * -1, 0, -1).normalize(), kids = [...e.children], at = e.position.clone(), quat = e.quaternion.clone(); e.removeFromParent(); for (const k of kids) k.castShadow = false;
    const stump = wound(head.node, V(s * .073, .056, -.118), dir, .047, 'eye');
    const p = part(s < 0 ? 'eyeL' : 'eyeR', 'eye', head.node, at, kids, stump,
      n => { const g = new THREE.Group(); g.position.z = .045; n.add(g); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(), V(.006, -.012, .05), V(-.015, -.045, .1), V(.009, -.095, .125), V(-.006, -.15, .135)]), 20, .01, 8), sinew)); for (let i = 0; i < 7; i++) g.add(cord(V(cos(i) * .024, sin(i) * .024, 0), rnd(.04, .1), .0045, gut)); const back = new THREE.Mesh(new THREE.SphereGeometry(.05, 18, 10), flesh); back.scale.z = .45; back.position.z = -.012; g.add(back); return g; },
      { quat, need: .17, pts: [V(0, 0, -.03)], rad: .115, aim: .058, com: V(), col: [[V(), .057]], I: .0011, power: .28, dir: V(0, 0, -1), label: 'eye', soak: headSkin, small: true, wr: .045, sr: .06, run2: .2 }); p.lid = looks.lids[i];
  }
  const handSkin = (s, x) => { const t = max(0, min(1, (x * s - (PALM - .055)) / .024)); return t * t * (3 - 2 * t); };
  for (const s of [-1, 1]) {
    const at = V(s * CUT.x, A0, AZ), out = V(s, 0, 0), stump = wound(torso, at, out, .124, 'arm'), socket = snapped(.036, .04, .5); socket.position.set(0, .01, -.01); stump.add(socket);
    const arm = part(s < 0 ? 'armL' : 'armR', 'arm', torso, at, [skinMesh(armF(s), s > 0 ? [-.04, -.17, -.2] : [-1.13, -.17, -.2], s > 0 ? [1.13, .17, .17] : [.04, .17, .17], cells[2], x => [handSkin(s, x), 0])], stump,
      n => { const g = wound(n, V(), V(-s, 0, 0), .126, 'arm'), b = snapped(.03, .15, 1); b.position.set(0, .012, -.02); g.add(b); return g; },
      { need: .34, pts: [.16, .3, .45, .6, .75, .9, PALM].map(u => V(u * s, 0, 0)), rad: .17, aim: .1, com: V(s * .5, 0, 0), col: [[V(s * .06, 0, 0), .11], [V(s * .46, 0, 0), .09], [V(s * .8, 0, 0), .11], [V(s * PALM, 0, 0), .06]], I: .1, power: 1, dir: out, label: 'arm', soak: torsoSkin, wr: .124, sr: .18 });
    for (let i = 0; i < 4; i++) {
      const thumb = i === 3, pos = thumb ? V(s * thumbAt[0], thumbAt[1], thumbAt[2]) : V(s * KNUCKLE, .012, (i - 1) * .073), dir = thumb ? V(s * thumbDir[0], 0, thumbDir[2]).normalize() : V(s, 0, (i - 1) * .1).normalize(), L = thumb ? .085 : [.13, .15, .125][i];
      const m = skinMesh(fingerF(s, L), [-.1, -.03, -.06], [.1, L + .07, .06], cells[3], () => [1, 0]), quat = new THREE.Quaternion().setFromUnitVectors(UP, dir);
      part(`finger${s < 0 ? 'L' : 'R'}${i}`, 'finger', arm.node, pos, [m], wound(arm.node, pos, dir, .037, 'digit').add(snapped(.0115, .022, .8)),
        n => wound(n, V(0, .002, 0), V(0, -1, 0), .038, 'digit').add(snapped(.012, .05, 1.2)),
        { quat, need: .17, pts: [V(0, L * .4, 0), V(0, L * .9, 0)], rad: .1, aim: .042, com: V(0, L * .5, 0), col: [[V(0, .035, 0), .036], [V(s * .03, L, 0), .036]], I: .004, power: .22, dir, label: thumb ? 'thumb' : 'finger', soak: arm.skins[0], small: true, wr: .037, sr: .05, run2: .14 });
    }
  }
  const paint = shells.map(s => s.m);
  for (const p of parts) if (p.kind === 'finger') p.pen = new THREE.Matrix4().compose(V(0, -.005, -.1), new THREE.Quaternion().setFromUnitVectors(UP, V(0, .34, .94).normalize()), one);   // held like a pen, torn end forward

  /* ---------- the spine: a hanging chain that slides out of the neck behind the head ---------- */
  const NV = 17, GAP = .038 * K, TOTAL = NV * GAP, vertebra = (() => {
    const P = [], N = [], C = [], k = V(), add = (g, x, y, z, rx, rz, col) => { const q = (g.index ? g.toNonIndexed() : g).applyMatrix4(m1.makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z)); q.computeVertexNormals(); const a = q.attributes.position; for (let i = 0; i < a.count; i++) { k.fromBufferAttribute(a, i); P.push(k.x, k.y, k.z); N.push(q.attributes.normal.getX(i), q.attributes.normal.getY(i), q.attributes.normal.getZ(i)); const f = .5 + .5 * sin(k.x * 190 + k.y * 130) * sin(k.z * 170 - k.y * 90); c.set(col).lerp(BLOOD, f > .62 ? .85 : f * .35); C.push(c.r, c.g, c.b); } };
    add(new THREE.CylinderGeometry(.027, .027, .024, 14), 0, 0, 0, 0, 0, '#efe3c4'); add(new THREE.CylinderGeometry(.0225, .0225, .016, 12), 0, -.019, 0, 0, 0, '#a5453c');      // body and disc
    add(new THREE.ConeGeometry(.0105, .062, 7), 0, -.008, .046, 1.95, 0, '#e6d6b0'); for (const s of [-1, 1]) { add(new THREE.ConeGeometry(.0095, .05, 7), s * .04, .002, .012, 0, s * -1.5, '#e6d6b0'); add(new THREE.SphereGeometry(.0095, 8, 6), s * .022, -.004, .02, 0, 0, '#8a1214'); }
    add(new THREE.ConeGeometry(.006, .045, 5), .016, -.026, -.017, 2.8, .2, '#7d0d10'); add(new THREE.ConeGeometry(.005, .036, 5), -.02, -.024, .008, 3, -.3, '#a51c1c');
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
  })();
  const bones = new THREE.InstancedMesh(vertebra, bone, NV); bones.frustumCulled = false; bones.castShadow = true; bones.visible = false; scene.add(bones);
  const chain = { on: false, out: false, seen: 0, n: Array.from({ length: NV + 1 }, () => ({ p: V(), o: V() })) }, tail = new THREE.Group(); tail.visible = false; scene.add(tail); for (let i = 0; i < 6; i++) tail.add(cord(V(rnd(-.01, .01), rnd(-.01, .01), 0), rnd(.07, .17), .0042, i % 2 ? gut : sinew)); const tailStump = new THREE.Group(), anchor = V(), axis = V(), back = V();
  function spineStep(dt, sfxOn) {
    if (!chain.on) return; const C = chain.n; head.node.updateWorldMatrix(true, false); anchor.set(0, CUT.y + .03, .07).applyMatrix4(head.node.matrixWorld); torso.updateWorldMatrix(true, false); const mouth = t3.set(0, CUT.y, .07).applyMatrix4(torso.matrixWorld).clone(); axis.set(0, -1, 0).transformDirection(torso.matrixWorld);
    const L = anchor.distanceTo(mouth), free = chain.out;
    const h = dt / 2; for (let s = 0; s < 2; s++) {
      for (let i = 1; i <= NV; i++) { const q = C[i], x = q.p.x, y = q.p.y, z = q.p.z; if (!free && i * GAP > L) { q.o.copy(q.p); q.p.copy(mouth).addScaledVector(axis, i * GAP - L); continue; } const d = .985; q.p.x += (x - q.o.x) * d; q.p.y += (y - q.o.y) * d - 9.8 * h * h; q.p.z += (z - q.o.z) * d; q.o.set(x, y, z); }
      for (let it = 0; it < 9; it++) { C[0].p.copy(anchor); for (let i = 1; i <= NV; i++) { const a = C[i - 1].p, b = C[i].p; t1.subVectors(b, a); const l = t1.length() || 1e-4, e = (l - GAP) / l; const held = j => j === 0 || (!free && j * GAP > L); const wa = held(i - 1) ? 0 : .5, wb = held(i) ? 0 : .5; if (wa + wb) { const k = e / (wa + wb); a.addScaledVector(t1, k * wa); b.addScaledVector(t1, -k * wb); } if (i > 1 && !held(i)) { const g = C[i - 2].p; t1.subVectors(b, g); const m = t1.length(); if (m < GAP * 1.86) b.addScaledVector(t1, (GAP * 1.86 - m) / (m || 1) * .35); } } }
      if (free) for (let i = 1; i <= NV; i++) { const q = C[i].p, d = sdf(q.x, q.y, q.z) - .028; if (d < 0) { normal(q, n1); q.addScaledVector(n1, -d); C[i].o.lerp(q, .5); } }
    }
    if (!free) {
      const seen = min(NV, Math.floor(L / GAP)); if (seen > chain.seen) { chain.seen = seen; if (sfxOn) { if (seen % 2) sfx('spine', .75); spray(mouth.clone(), UP, lite ? 5 : 9, 1.1, .55, .0062); } }
      if (L > TOTAL) { chain.out = true; if (sfxOn) { sfx('rip', 1); spray(mouth.clone(), UP, lite ? 40 : 90, 3, 1, .0078); } }
    }
    back.set(0, 0, 1).transformDirection(head.node.matrixWorld);
    for (let i = 0; i < NV; i++) { const a = C[i].p, b = C[i + 1].p, y = t1.subVectors(a, b).normalize(), z = t2.copy(back).addScaledVector(y, -back.dot(y)); if (z.lengthSq() < .01) z.set(y.y, -y.x, 0); z.normalize(); back.copy(z); const x = t3.crossVectors(y, z), k = 1.12 - .3 * abs(i / NV - .55) - (i > NV - 4 ? (i - NV + 4) * .1 : 0); m1.makeBasis(x, y, z); m1.scale(n1.set(k * K, K, k * K)); m1.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); bones.setMatrixAt(i, m1); }
    bones.instanceMatrix.needsUpdate = true; tail.position.copy(C[NV].p); tail.quaternion.setFromUnitVectors(Z, t1.subVectors(C[NV].p, C[NV - 1].p).normalize()); tail.visible = chain.out && gore;
    if (gore && random() < dt * 9) spray(C[1 + random() * NV | 0].p.clone(), UP, 1, 0, .1, .0055);
  }
  function spineStart() { chain.on = true; chain.out = false; chain.seen = 0; torso.updateWorldMatrix(true, false); chain.n.forEach((q, i) => { q.p.set(0, CUT.y - i * GAP, .07).applyMatrix4(torso.matrixWorld); q.o.copy(q.p); }); bones.visible = true; }

  /* ---------- blood ---------- */
  const wet = new THREE.MeshStandardMaterial({ color: '#7a0409', roughness: .12 }), ND = lite ? 170 : 420, NS = lite ? 110 : 220;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), wet, ND), D = Array.from({ length: ND }, () => ({ p: V(0, -99, 0), v: V(), r: 0 })); let di = 0; drops.frustumCulled = false; scene.add(drops);
  const splats = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ color: '#560205', roughness: .16, alphaMap: splatMap(), alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), NS), S = Array.from({ length: NS }, () => ({ p: V(0, -99, 0), q: new THREE.Quaternion(), r: 0, to: 0 })); let si = 0; splats.frustumCulled = false; splats.receiveShadow = true; scene.add(splats);
  const cheese = new THREE.MeshStandardMaterial({ color: '#8e0a0d', roughness: .07, emissive: '#3a0002', emissiveIntensity: .5 }), goo = [0, 1, 2].map(() => gooSet(scene, cheese, lite ? 9 : 15)); let gi = 0, clock = 0;
  const gooFor = p => goo.find(g => g.on && g.part === p), gooStart = p => { const g = goo[gi = (gi + 1) % 3]; g.start(p, p.wr, p.small); return g; }, gooBurst = (p, small) => { spray(p.clone(), UP, small ? 2 : 5, .3, .5, small ? .003 : .0055); if (random() < .5) sfx('stretch', small ? .2 : .45); };
  let gore = true;
  const spray = (p, d, n, speed, spread, size) => { if (!gore) return; for (let i = 0; i < n; i++) { const b = D[di = (di + 1) % ND]; b.p.copy(p); b.v.copy(d).multiplyScalar(speed * rnd(.35, 1.15)).add(t3.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(spread)); b.r = size * rnd(.4, 1.25); } };
  const splat = (p, n, r) => { const s = S[si = (si + 1) % NS]; s.p.copy(p).addScaledVector(n, .006 + random() * .006); s.q.setFromUnitVectors(Z, n).multiply(q1.setFromAxisAngle(Z, random() * 7)); s.r = r * .4; s.to = r; };
  const pool = { r: 0, to: 0, m: new THREE.Mesh(new THREE.PlaneGeometry(2, 2), splats.material) }; pool.m.receiveShadow = true; pool.m.frustumCulled = false; pool.m.position.set(DUMMY.x, ground + .03, DUMMY.z); scene.add(pool.m);
  { const e = .6; n1.set(height(DUMMY.x - e, DUMMY.z) - height(DUMMY.x + e, DUMMY.z), 2 * e, height(DUMMY.x, DUMMY.z - e) - height(DUMMY.x, DUMMY.z + e)).normalize(); pool.m.quaternion.setFromUnitVectors(Z, n1); }

  /* ---------- the switchblade, waiting on a stump beside the dummy ---------- */
  const spot = V(.95, 0, -.85).applyMatrix4(root.matrixWorld), sy = height(spot.x, spot.z), top = sy + .52; drum([spot.x, sy + .2, spot.z], .25, .32); const st = new THREE.Mesh(new THREE.CylinderGeometry(.25, .28, .8, 14), wood); st.position.set(spot.x, top - .4, spot.z); const ring = new THREE.Mesh(new THREE.CylinderGeometry(.225, .225, .012, 14), new THREE.MeshLambertMaterial({ color: '#c99a62' })); ring.position.set(spot.x, top, spot.z); st.castShadow = st.receiveShadow = ring.receiveShadow = st.userData.paint = ring.userData.paint = true; scene.add(st, ring);
  const BL = .17, razorNode = new THREE.Group(); razorNode.name = 'Switchblade'; scene.add(razorNode); const steel = new THREE.MeshStandardMaterial({ color: '#dfe6ec', metalness: .55, roughness: .16, emissive: '#8fa0ad', emissiveIntensity: .18 }), brass = new THREE.MeshStandardMaterial({ color: '#d8a63e', metalness: .4, roughness: .3 }), grip = new THREE.MeshStandardMaterial({ color: '#8c1420', roughness: .28 });
  const pivot = new THREE.Group(); razorNode.add(pivot);                     // handle along +Z, open blade along -Z, edge toward -Y
  { const e = { bevelEnabled: true, bevelThickness: .005, bevelSize: .005, bevelSegments: 3, steps: 1 }, shape = p => { const s = new THREE.Shape(); p.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); return s; }, side = (pts, depth, m, o = e) => { const g = new THREE.ExtrudeGeometry(shape(pts), { depth, ...o }); g.translate(0, 0, -depth / 2); g.rotateY(PI / 2); const q = new THREE.Mesh(g, m); q.castShadow = true; return q; };
    razorNode.add(side([[-.004, -.017], [-.19, -.021], [-.205, -.006], [-.19, .015], [-.004, .017]], .016, grip), side([[.004, -.018], [-.022, -.019], [-.022, .0185], [.004, .018]], .02, brass), side([[-.178, -.021], [-.207, -.007], [-.178, .0155]], .02, brass)); const pin = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .036, 12).rotateZ(PI / 2), brass), stud = pin.clone(); stud.position.z = .05; stud.scale.setScalar(.8); razorNode.add(pin, stud);
    const bl = side([[0, .011], [BL - .03, .012], [BL, -.012], [BL - .012, -.017], [0, -.014]], .0022, steel, { bevelEnabled: true, bevelThickness: .001, bevelSize: .003, bevelSegments: 1 }); pivot.add(bl); }
  const razor = { name: 'razor', kind: 'tool', node: razorNode, on: false, held: -1, pts: [V(0, 0, .1), V(0, 0, 0)], rad: .21, aim: .1, com: V(0, 0, .09), col: [[V(0, 0, .19), .018], [V(0, 0, 0), .018]], I: .004, v: V(), w: V(), still: 99, bleed: -99, t: 0, small: true, k: 1, label: 'switchblade', open: 0, need: 9 }, GRIP = new THREE.Matrix4().makeTranslation(0, .012, -.05);
  const razorHome = () => { razorNode.position.set(spot.x, top + .027, spot.z); razorNode.quaternion.setFromEuler(new THREE.Euler(0, DUMMY.yaw + .9, PI / 2, 'YXZ')); razor.still = 99; razor.held = -1; razor.open = 0; sync(razor); };

  /* skin that comes away in curls */
  const NC = lite ? 36 : 70, curlGeo = (() => { const g = new THREE.BufferGeometry(), P = [], ix = [], U = 9, W = 3; for (const side of [0, 1]) for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const a = i / U * 4.1, r = .0125 + a * .0024 - side * .0022, w = (j / W - .5) * .036 * (1 - .25 * sin(i * 2.1)); P.push(w, sin(a) * r, cos(a) * r); } for (const side of [0, 1]) for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = side * (U + 1) * (W + 1) + i * (W + 1) + j, b = a + W + 1; side ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
  const curls = new THREE.InstancedMesh(curlGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }), NC), Q = Array.from({ length: NC }, () => ({ p: V(0, -99, 0), v: V(), q: new THREE.Quaternion(), w: V(), s: 0, live: false })); let ci = 0, peeled = 0; curls.frustumCulled = false; curls.castShadow = true; scene.add(curls);
  const edge = Array.from({ length: 7 }, () => V()), lastBlade = V(), inv = new THREE.Matrix4(), lp = V(); let wasOn = false, bleedT = 0, moved = 0;
  /** Drag the blade over any shell it touches. */
  function shave(dt) {
    if (razor.open < .95 || razor.held < 0) { wasOn = false; return; }
    razorNode.updateWorldMatrix(true, false); edge.forEach((e, i) => e.set(0, -.016, -.02 - i / 6 * (BL - .03)).applyMatrix4(razorNode.matrixWorld)); const mid = edge[3], step = wasOn ? min(.12, mid.distanceTo(lastBlade)) : 0; lastBlade.copy(mid); wasOn = true; if (step < .0012) return;
    let won = 0, deep = 0, hitAt = null;
    for (const sh of shells) {
      sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); const hits = []; for (const e of edge) { lp.copy(e).applyMatrix4(inv); if (lp.x < sh.lo[0] || lp.y < sh.lo[1] || lp.z < sh.lo[2] || lp.x > sh.hi[0] || lp.y > sh.hi[1] || lp.z > sh.hi[2]) continue; const d = sh.f(lp.x, lp.y, lp.z); if (d < .016 && d > -.07) hits.push(lp.clone()); }
      if (!hits.length) continue; const P = sh.m.geometry.attributes.position, C = sh.m.geometry.attributes.aCut, R = .036;
      for (let i = 0; i < P.count; i++) { let b = R; const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (const h of hits) { const dx = x - h.x, dy = y - h.y, dz = z - h.z; if (abs(dx) < b && abs(dy) < b && abs(dz) < b) b = min(b, sqrt(dx * dx + dy * dy + dz * dz)); } if (b >= R) continue; const was = C.getX(i), now = min(1, was + (1 - b / R) * step * 9); won += now - was; deep = max(deep, now); C.setX(i, now); }
      C.needsUpdate = true; hitAt = { sh, l: hits[hits.length >> 1] };
      for (const t of trims) if (t.m === sh.m && t.o.visible && hits.some(h => h.distanceTo(t.o.position) < t.r)) t.o.visible = false;
    }
    if (!hitAt) return; sfx('shave', min(1, .35 + step * 14)); moved += step; const at = hitAt.l.clone().applyMatrix4(hitAt.sh.m.matrixWorld);
    if (won > .02 && moved > .034) { moved = 0; const k = Q[ci = (ci + 1) % NC]; k.p.copy(edge[1 + random() * 5 | 0]); k.v.set(rnd(-.35, .35), rnd(.1, .6), rnd(-.35, .35)).addScaledVector(t1.set(0, 1, 0).transformDirection(razorNode.matrixWorld), .5); k.q.setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))); k.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); k.s = rnd(.8, 1.7); k.live = true; }
    if (gore && deep > .46 && (bleedT -= dt) < 0) { bleedT = .1; soak(hitAt.sh.m, hitAt.l, .028, rnd(.08, .3)); spray(at, UP, 2, .1, .35, .004); }
    return step;
  }
  /** Where a look ray meets the dummy's skin, if it is within arm's reach. */
  function surface(o, d, from) {
    let best = null, bt = 9; for (const sh of shells) { if (!sh.m.visible) continue; sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); const a = o.clone().applyMatrix4(inv), b = d.clone().transformDirection(inv); let t = 0; for (let i = 0; i < 3; i++) { const u = 1 / (b.getComponent(i) || 1e-6), x = (sh.lo[i] - a.getComponent(i)) * u, y = (sh.hi[i] - a.getComponent(i)) * u; t = max(t, min(x, y)); } for (let i = 0; i < 70 && t < bt; i++) { lp.copy(a).addScaledVector(b, t); const f = sh.f(lp.x, lp.y, lp.z); if (f < .002) { bt = t; const e = .006, n = V(sh.f(lp.x + e, lp.y, lp.z) - sh.f(lp.x - e, lp.y, lp.z), sh.f(lp.x, lp.y + e, lp.z) - sh.f(lp.x, lp.y - e, lp.z), sh.f(lp.x, lp.y, lp.z + e) - sh.f(lp.x, lp.y, lp.z - e)).normalize().transformDirection(sh.m.matrixWorld); best = { p: lp.clone().applyMatrix4(sh.m.matrixWorld), n }; break; } t += max(.003, f * .8); } }
    return best && best.p.distanceTo(from) < 1.75 ? best : null;
  }
  /** Hand pose (grip point and turn) that lays the blade flat on a spot. side: -1 left hand, 1 right. */
  function bladePose(hit, side, outP, outQ) {
    const z = t1.crossVectors(hit.n, UP).multiplyScalar(-side); if (z.lengthSq() < .05) z.set(side * cos(DUMMY.yaw + PI), 0, -side * sin(DUMMY.yaw + PI)); z.normalize(); const y = t2.crossVectors(z, hit.n).normalize(); if (y.y < 0) y.negate(); y.multiplyScalar(.5).addScaledVector(hit.n, .87).normalize(); const x = t3.crossVectors(y, z).normalize(); y.crossVectors(z, x);
    m1.makeBasis(x, y, z); q1.setFromRotationMatrix(m1); const pos = V(0, .016, BL * .5).applyQuaternion(q1).add(hit.p).addScaledVector(z, .0); m1.compose(pos, q1, one).multiply(m2.copy(GRIP).invert()); m1.decompose(outP, outQ, t3);
  }
  /* ---------- tearing ---------- */
  const sway = { x: 0, z: 0, vx: 0, vz: 0 }, worldOf = (p, l, out) => out.copy(l).applyMatrix4(p.node.matrixWorld);
  const restOf = (p, out) => { p.parent.updateWorldMatrix(true, false); return out.compose(p.home, p.homeQ, one).premultiply(p.parent.matrixWorld); };
  const hold = [null, null];                                              // what each hand has: {part, grab (local point), rel, pulled}

  /** VR: the part nearest to a hand. */
  function near(k, pts) {
    let best = null, s0 = 1; root.updateWorldMatrix(true, true);
    for (const p of [...parts, razor]) { if (p.held >= 0 || (p.own && p.on && p.side === k)) continue; if (!p.on || p.own) p.node.updateWorldMatrix(true, false); for (const l of p.pts) { worldOf(p, l, t1); for (const h of pts) { const s = t1.distanceTo(h) / p.rad; if (s < s0) { s0 = s; best = { part: p, grab: l }; } } } }
    return best;
  }
  /** Mouse and touch: the part under the crosshair, if an arm can get to it. */
  function aimed(o, d, from) {
    if (o.distanceTo(root.position) > 60) return null; let big = null, sb = 1, tiny = null, st = 1;
    for (const p of [...parts, razor]) { if (p.held >= 0 || (p.own && p.on)) continue; if (!p.on) p.node.updateWorldMatrix(true, false); for (const l of p.pts) { worldOf(p, l, t1); if (t1.distanceTo(from) > 1.8) continue; t2.subVectors(t1, o); const a = t2.dot(d); if (a < 0) continue; const s = Math.sqrt(max(0, t2.lengthSq() - a * a)) / max(p.aim, a * (p.small ? .0125 : .02)); if (p.small ? s < st : s < sb) { const h = { part: p, grab: l }; if (p.small) { st = s; tiny = h; } else { sb = s; big = h; } } } }
    return tiny || big;
  }
  function take(k, h) { hold[k] = { ...h, tug: 0, t: 0, creak: 0 }; if (h.part === razor) sfx('open', 1); h.part.held = k; h.part.still = 0; if (!h.part.on) { const p = h.part; p.v.set(0, 0, 0); p.w.set(0, 0, 0); hold[k].rel = null; } return h.part; }
  function rip(k) {
    const { part: p } = hold[k]; if (p === head) spineStart(); scene.attach(p.node); p.on = false; p.stump.visible = p.cap.visible = gore; p.bleed = p.small ? 3 : 6; p.t = 0; hold[k].rel = null; if (p.lid) p.lid.visible = false;
    p.stump.updateWorldMatrix(true, false); const at = V().setFromMatrixPosition(p.stump.matrixWorld), out = V(0, 0, 1).transformDirection(p.stump.matrixWorld);
    spray(at, out, p.small ? 20 : lite ? 80 : 170, p.small ? 1.5 : 2.9, p.small ? .7 : 1.25, p.small ? .0042 : .0075); if (gore) { soak(p.soak, p.stump.position, p.sr, p.small ? .06 : .12); if (p.kind !== 'eye') soak(p.skins[0], t1.copy(p.cap.position), p.sr * .95, .01); if (!gooFor(p)) gooStart(p); }
    if (p.onRip) p.onRip(true);
    if (!p.own) sway.vx += out.z * -.5 + rnd(-1, 1) * (p.small ? .2 : 1.2); if (!p.own) sway.vz += rnd(-1, 1) * (p.small ? .2 : 1.2);
    sfx(p.kind === 'eye' ? 'pop' : p.small ? 'snap' : 'rip', p.small ? .8 : 1); if (!p.small) sfx('goo', 1); return p;
  }
  function drop(k, vel) { const h = hold[k]; if (!h) return; hold[k] = null; h.part.held = -1; if (h.part === head) chain.out = true; if (h.part.on) { h.part.spring = 1; return; } h.part.v.copy(vel).clampLength(0, 11); h.part.w.set(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)); h.part.still = 0; sync(h.part); }
  const sync = p => { p.c = (p.c || V()).copy(p.com).multiplyScalar(p.k).applyQuaternion(p.node.quaternion).add(p.node.position); };

  function tumble(p, dt) {
    if (p.still > 25) return; const n = 2, h = dt / n; let hit = false;
    for (let i = 0; i < n; i++) {
      p.v.y -= 9.8 * h; p.c.addScaledVector(p.v, h); const a = p.w.length() * h; if (a > 1e-5) p.node.quaternion.premultiply(q1.setFromAxisAngle(t1.copy(p.w).normalize(), a)).normalize();
      for (const [l, r] of p.col) {
        const rw = t1.copy(l).sub(p.com).multiplyScalar(p.k).applyQuaternion(p.node.quaternion), w = t2.copy(rw).add(p.c), d = sdf(w.x, w.y, w.z) - r * p.k; if (d >= 0) continue; hit = true; normal(w, n1);
        p.c.addScaledVector(n1, -d * .8); const u = V().crossVectors(p.w, rw).add(p.v), un = u.dot(n1); if (un >= 0) continue;
        if (un < -1.4) { sfx(p === razor ? 'clink' : 'wet', min(1, -un * .16) * (p.small ? .6 : 1)); if (gore && p !== razor && p.bleed > -20) splat(w.addScaledVector(n1, d), n1, p.small ? .05 : rnd(.09, .18)); }
        const imp = (dir, j) => { p.v.addScaledVector(dir, j); p.w.addScaledVector(V().crossVectors(rw, dir), j / p.I); }, arm = dir => 1 + V().crossVectors(rw, dir).lengthSq() / p.I;
        const jn = -(1 + (un < -1 ? .22 : 0)) * un / arm(n1), ut = u.addScaledVector(n1, -un), l2 = ut.length(); imp(n1, jn); if (l2 > 1e-4) { ut.divideScalar(l2); imp(ut, -min(.75 * jn, l2 / arm(ut))); }
      }
    }
    p.w.clampLength(0, 22); if (hit) { p.w.multiplyScalar(exp(-4 * dt)); p.v.multiplyScalar(exp(-1.5 * dt)); } p.still = hit && p.v.length() < .12 && p.w.length() < .8 ? p.still + 1 : 0;
    p.node.position.copy(p.c).sub(t1.copy(p.com).multiplyScalar(p.k).applyQuaternion(p.node.quaternion));
  }

  /** hands: [{p: world position, q: world quaternion}] */
  function update(dt, hands) {
    clock += dt;
    sway.vx += (-sway.x * 90 - sway.vx * 5) * dt; sway.vz += (-sway.z * 90 - sway.vz * 5) * dt; sway.x += sway.vx * dt; sway.z += sway.vz * dt;
    root.rotation.set(max(-.22, min(.22, sway.x)), DUMMY.yaw, max(-.22, min(.22, sway.z)), 'YXZ'); root.updateWorldMatrix(true, true);
    for (let k = 0; k < 2; k++) {
      const h = hold[k]; if (!h) continue; const p = h.part, hand = hands[k]; h.t += dt;
      if (p.on) {
        restOf(p, m1); const rest = t1.copy(h.grab).applyMatrix4(m1), pull = t2.subVectors(hand.p, rest), d = h.tug = pull.length();
        if (h.armed === undefined) h.armed = false; if (d < p.need * .55 || h.t > .28) h.armed = true;           // a hand still on its way in is not a pull
        if (h.armed && d > p.need) { rip(k); h.ripped = true; }
        else {
          const give = min(d, p.need) * .5; m1.decompose(p.node.position, p.node.quaternion, t3); p.node.position.addScaledVector(pull.normalize(), give);
          const tilt = min(.5, d / p.need * .3); p.node.quaternion.premultiply(q1.setFromAxisAngle(t3.crossVectors(V().copy(p.dir).transformDirection(p.parent.matrixWorld), pull).normalize(), t3.lengthSq() > .1 ? tilt : 0));
          p.parent.updateWorldMatrix(true, false); m2.compose(p.node.position, p.node.quaternion, one).premultiply(m1.copy(p.parent.matrixWorld).invert()); m2.decompose(p.node.position, p.node.quaternion, t3);
          const f = d / p.need, inv = V().copy(pull).applyQuaternion(q1.copy(root.quaternion).invert()); if (!p.own) { sway.vx += inv.z * f * (p.small ? 1.5 : 9) * dt; sway.vz -= inv.x * f * (p.small ? 1.5 : 9) * dt; }
          p.stump.visible = p.cap.visible = gore && d > .02; if ((h.creak -= dt) < 0 && f > .25) { h.creak = .16 - f * .08; sfx('stretch', f * (p.small ? .4 : 1)); if (f > .5) { p.cap.getWorldPosition(t3); spray(t3.clone(), V(0, -1, 0), p.small ? 1 : 5, .4, .5, p.small ? .003 : .0055); } }
          if (gore && d > .03 && h.armed && !gooFor(p)) { gooStart(p); if (!p.small) sfx('goo', .8); }
        }
      }
      if (!p.on) {                                                         // torn free, or picked up: ride along with the hand
        if (!h.rel && p.pen) { h.rel = p.pen; h.ease = 0; h.from = p.node.position.clone(); h.fromQ = p.node.quaternion.clone(); } if (!h.rel && p === razor) { h.rel = GRIP; h.ease = 0; } if (!h.rel) { m2.compose(hand.p, hand.q, one).invert(); h.rel = new THREE.Matrix4().compose(p.node.position, p.node.quaternion, one).premultiply(m2); h.ease = 0; }
        h.ease = min(1, h.ease + dt * 6); m2.compose(hand.p, hand.q, one).multiply(h.rel); m2.decompose(p.node.position, p.node.quaternion, t3);
        if (p.pen) { p.node.position.lerpVectors(h.from, t1.copy(p.node.position), h.ease); p.node.quaternion.copy(q1.copy(h.fromQ).slerp(p.node.quaternion, h.ease)); sync(p); continue; }
        if (p === razor) { if (h.from) { p.node.position.lerpVectors(h.from, t1.copy(p.node.position), h.ease); } sync(p); continue; } const at = t1.copy(h.grab).multiplyScalar(p.k).applyQuaternion(p.node.quaternion).add(p.node.position); p.node.position.addScaledVector(t2.subVectors(hand.p, at), h.ease); sync(p);
      }
    }
    razor.open += ((razor.held >= 0 ? 1 : 0) - razor.open) * min(1, dt * (razor.held >= 0 ? 16 : 5)); pivot.rotation.x = (1 - razor.open) * PI * .985; if (razor.held < 0) tumble(razor, dt);
    const stroke = shave(dt); for (const g of goo) { if (g.on && g.part.on && g.part.held < 0) g.stop(); g.update(dt, clock, gooBurst); }
    for (const p of parts) {
      if (p.on && p.held < 0 && p.spring > 0) { p.spring = max(0, p.spring - dt * 5); p.node.position.lerp(p.home, .35); p.node.quaternion.slerp(p.homeQ, .35); if (!p.spring) { p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); p.stump.visible = p.cap.visible = false; } }
      if (p.on) continue; if (p.held < 0) tumble(p, dt);
      p.t += dt; if ((p.bleed -= dt) > 0 && gore) {                        // pulses that weaken, plus drips from the torn piece
        const beat = max(0, sin(p.t * 8.5)) ** 3, f = min(1, p.bleed / (p.small ? 3 : 6)); p.stump.updateWorldMatrix(true, false); const at = V().setFromMatrixPosition(p.stump.matrixWorld), out = V(0, 0, 1).transformDirection(p.stump.matrixWorld);
        if (random() < dt * 60 * beat * f) spray(at, out, p.small ? 1 : 7, (p.small ? .7 : 2.1) * f + .2, .2, p.small ? .003 : .006);
        if (random() < dt * (p.small ? 5 : 16) * f) { p.cap.getWorldPosition(t1); spray(t1.clone(), V(0, -1, 0), 1, .2, .12, p.small ? .0035 : .0055); }
        if ((p.run = (p.run || 0) + dt) > .22) { p.run = 0; const g = 1 - f; if (p.soak) soak(p.soak, p.stump.position, p.sr * (1 + g * .25), (p.run2 || (p.small ? .15 : .8)) * g); if (!p.small) pool.to = min(1.1, pool.to + .04); }
      }
    }
    spineStep(dt, true);
    Q.forEach((k, i) => { if (k.live) { k.v.y -= 7 * dt; k.v.multiplyScalar(exp(-1.2 * dt)); k.p.addScaledVector(k.v, dt); const a = k.w.length() * dt; if (a) k.q.premultiply(q1.setFromAxisAngle(t1.copy(k.w).normalize(), a)); const d = sdf(k.p.x, k.p.y, k.p.z) - .014; if (d < 0) { normal(k.p, n1); k.p.addScaledVector(n1, -d); if (n1.y > .5) k.live = false; else k.v.addScaledVector(n1, max(0, -k.v.dot(n1))); } } m1.compose(k.p, k.q, t1.setScalar(k.s)); curls.setMatrixAt(i, m1); }); curls.instanceMatrix.needsUpdate = true;
    pool.r += (pool.to - pool.r) * dt * .5; pool.m.visible = gore && pool.r > .02; pool.m.scale.setScalar(max(.001, pool.r));
    D.forEach((b, i) => {
      if (b.r > 0) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const d = b.p.y < -50 ? 1 : sdf(b.p.x, b.p.y, b.p.z); if (d < .004) { normal(b.p, n1); if (random() < .12) sfx('drip', .25); if (random() < .75 && material(b.p) !== 'dummy') splat(b.p.addScaledVector(n1, -d), n1, b.r * rnd(4, 11)); b.r = 0; } }
      const v = b.v.length(), s = b.r; m1.compose(b.p, q1.setFromUnitVectors(Z, v > .01 ? t1.copy(b.v).divideScalar(v) : Z), t2.set(s, s, s * (1 + min(3.5, v * .9)))); drops.setMatrixAt(i, m1);
    }); drops.instanceMatrix.needsUpdate = true;
    S.forEach((s, i) => { if (s.r !== s.to) { s.r += (s.to - s.r) * min(1, dt * 9); if (abs(s.to - s.r) < .0005) s.r = s.to; } m1.compose(s.p, s.q, t1.set(s.r, s.r, s.r)); splats.setMatrixAt(i, m1); }); splats.instanceMatrix.needsUpdate = true; return stroke;
  }
  /** Put parts back. mine: only the player's own fingers. */
  const mend = mine => { for (const p of parts) { if (mine && !p.own) continue; if (p.held >= 0 && hold[p.held]?.part === p) hold[p.held] = null; p.parent.add(p.node); p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); p.node.scale.setScalar(1); if (p.onRip) p.onRip(false); p.on = true; p.held = -1; p.bleed = 0; p.spring = 0; p.stump.visible = p.cap.visible = false; if (p.lid) p.lid.visible = true; } for (const g of goo) if (g.on && g.part.on) g.stop(); };
  function reset() {
    hold[0] = hold[1] = null; mend();
    for (const t of trims) t.o.visible = true; for (const g of goo) g.stop(); chain.on = false; bones.visible = tail.visible = false; for (const k of Q) { k.live = false; k.s = 0; k.p.y = -99; } razorHome();
    paint.forEach(clean); for (const b of D) { b.r = 0; b.p.y = -99; } for (const s of S) s.r = s.to = 0; pool.r = pool.to = 0;
  }
  function setFur(hex) {
    furC.set(hex); skinTone(furC, skinC); silverTone(furC, silC); paint.forEach(tint); const l = furC.getHSL({}).l; looks.lidMat.color.copy(skinC).multiplyScalar(.86); looks.browMat.color.copy(furC).multiplyScalar(l > .7 ? .5 : .6);
    const a = curlGeo.attributes.color, half = a.count / 2; for (let i = 0; i < a.count; i++) { c.copy(i < half ? furC : c.set('#a3262a')); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true;
  }
  setFur('#4a4856'); reset();
  const showBones = () => { bones.visible = chain.on; tail.visible = chain.on && chain.out && gore; };
  /** Is there fresh blood here? Fingertips use this to dip. side: the hand asking, whose own stumps don't count. */
  function bloodAt(w, side) {
    if (!gore) return false; for (const s of S) if (s.r > .012 && s.p.distanceTo(w) < s.r * .62 + .032) return true;
    if (pool.r > .05 && abs(w.y - pool.m.position.y) < .08 && hypot(w.x - pool.m.position.x, w.z - pool.m.position.z) < pool.r * .6) return true;
    for (const p of parts) { if (p.on || (p.own && p.side === side && p.held < 0)) continue; if (p.held !== side && p.cap.getWorldPosition(t1).distanceTo(w) < p.wr * p.k * .9 + .025) return true; if (!(p.own && p.side === side) && p.stump.getWorldPosition(t1).distanceTo(w) < p.wr * p.k * .9 + .025) return true; }
    if (chain.on && chain.n.some((q, i) => i && q.p.distanceTo(w) < .045)) return true; return false;
  }
  /** Fingers on the dummy's skin: reads blood off it, or (r > 0) smears blood onto it. Returns null when not touching. */
  function skinAt(w, r, pad = .03) {
    if (w.distanceTo(root.position) > 3) return null; for (const sh of shells) {
      if (sh.m.parent.parent === null) continue; sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); lp.copy(w).applyMatrix4(inv); const e = .05; if (lp.x < sh.lo[0] - e || lp.y < sh.lo[1] - e || lp.z < sh.lo[2] - e || lp.x > sh.hi[0] + e || lp.y > sh.hi[1] + e || lp.z > sh.hi[2] + e) continue;
      const d = sh.f(lp.x, lp.y, lp.z); if (abs(d) > pad) continue; const P = sh.m.geometry.attributes.position, B = sh.m.geometry.attributes.aB, R = r || .026; let most = 0, put = false;
      for (let i = 0; i < P.count; i++) { const q = hypot(P.getX(i) - lp.x, P.getY(i) - lp.y, P.getZ(i) - lp.z); if (q > R * 1.5) continue; const b = B.getX(i); most = max(most, b); if (r) { const k = min(1, (1.5 - q / R) * 1.6); if (k > b) { B.setX(i, k); put = true; } } }
      if (put) B.needsUpdate = true; return { blood: most, sh };
    }
    return null;
  }
  const kit = { skinMesh, skinMat, tint, clean, wound, snapped, part };
  return { kit, mend, bloodAt, skinAt, root, parts, razor, chain, goo, shells, splats: S, hold, near, aimed, surface, bladePose, take, drop, update, reset, setFur, setGore(on) { gore = on; gore1.value = on ? 1 : 0; drops.visible = splats.visible = on; if (!on) for (const g of goo) g.stop(); for (const p of parts) p.stump.visible = p.cap.visible = on && !p.on; showBones(); } };
}
