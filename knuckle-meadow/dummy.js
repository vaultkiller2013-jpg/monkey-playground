// The practice dummy: a T-posed copy of the gorilla you play as, mounted on a post.
// Arms, head (with the whole spine), fingers and eyes tear off, and a switchblade shaves it.
// It is a prop. It never moves by itself, reacts or feels anything; it only wobbles on its post.
import * as THREE from 'three';
import { K, sculpt, ell, cap, join, carve, bodyField, headField, bodyRegion, headRegion, addFace, skinTone, silverTone, SMALL, small } from './gorilla.js?v=13';
import { splitGeo, section, joinLoops, fillRim, refine, balls } from './cut.js?v=13';
import { insideMaterial, setInside } from './inside.js?v=13';
import { makeTools } from './tools.js?v=13';
import { makeFlesh } from './flesh.js?v=13';
import { makeGuns } from './guns.js?v=13';
import { sdf, normal, material, height, log, drum, DUMMY } from './world.js?v=13';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, abs, sin, cos, PI, hypot, random, exp, sqrt } = Math;
const rnd = (a, b) => a + random() * (b - a), pick = a => a[random() * a.length | 0], Z = V(0, 0, 1), UP = V(0, 1, 0), DOWN = V(0, -1, 0);
const t1 = V(), t2 = V(), t3 = V(), n1 = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), one = V(1, 1, 1);

/* ---------- body shapes: the gorilla's own, cut where the joints come apart ---------- */
const HY = 1.04; export const CUT = { x: .227, y: -.145 }, PALM = 1.005, KNUCKLE = PALM + .085;
const torsoF = (x, y, z) => max(bodyField(x, y, z), abs(x) - CUT.x, y - CUT.y);
export const headF = (X, y, z) => {
  const x = abs(X), d = join(headField(X, y, z), max(cap(x, y, z, [0, -.02, .05], [0, -.2, .06], .128), CUT.y - .004 - y), .03);
  return carve(d, ell(x, y, z, [.073, .056, -.15], [.05, .05, .056]), .012);
};
const thumbAt = [KNUCKLE - .068, 0, -.103], thumbDir = [.7, 0, -.714];
const armF = s => (X, y, z) => {                                              // runs outward from the shoulder along x
  const x = X * s;
  let d = join(ell(x, y, z, [.02, 0, 0], [.13, .112, .112]), cap(x, y, z, [0, 0, 0], [.46, 0, 0], .1, .088), .06);
  d = join(d, cap(x, y, z, [.46, 0, 0], [.92, 0, 0], .09, .076), .05); d = join(d, ell(x, y, z, [.76, 0, 0], [.17, .122, .118]), .08);
  d = max(join(d, ell(x, y, z, [PALM, .012, 0], [.112, .063, .116]), .04), x - KNUCKLE);
  const th = max(cap(x, y, z, [PALM - .03, .004, -.06], [thumbAt[0] + .03, 0, thumbAt[2] - .03], .041, .04), (x - thumbAt[0]) * thumbDir[0] + (z - thumbAt[2]) * thumbDir[2]);
  return max(join(d, th, .03), -x);
};
const fingerF = (s, L) => (x, y, z) => max(min(cap(x, y, z, [0, -.02, 0], [0, L * .5, 0], .0385, .0395), cap(x, y, z, [0, L * .5, 0], [s * .034, L, 0], .0395, .0375)), -y);

/* ---------- what is inside ---------- */
function fleshMaps() {
  const S = 512, a = document.createElement('canvas'), b = document.createElement('canvas'), line = (x, y, t, l, w, col, hc) => { for (const [q, s] of [[c, col], [h, hc]]) { q.strokeStyle = s; q.lineWidth = w; q.beginPath(); q.moveTo(x - cos(t) * l, y - sin(t) * l); q.quadraticCurveTo(x + rnd(-4, 4), y + rnd(-4, 4), x + cos(t) * l, y + sin(t) * l); q.stroke(); } }; a.width = a.height = b.width = b.height = S;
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
  for (let i = 0; i < 1500; i++) { const [x, y, t] = at(Math.sqrt(random()) * .82); line(x, y, t + rnd(-.5, .5), rnd(3, 13), rnd(.6, 1.7), pick(['rgba(214,84,70,.55)', 'rgba(60,2,6,.6)', 'rgba(236,160,140,.35)', 'rgba(120,10,14,.7)']), pick(['rgba(235,235,235,.5)', 'rgba(20,20,20,.55)'])); }   // torn fibres
  for (let i = 0; i < 26; i++) { let [x, y, t] = at(rnd(.1, .8)); for (let j = 0; j < 9; j++) { line(x, y, t, 6, rnd(1, 2.6), 'rgba(238,206,176,.6)', 'rgba(210,210,210,.5)'); x += cos(t) * 9; y += sin(t) * 9; t += rnd(-.5, .5); } }                                                // white fat marbling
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
const COS = [0, 1, 2, 3, 4, 5].map(j => cos(j / 6 * PI * 2)), SIN = [0, 1, 2, 3, 4, 5].map(j => sin(j / 6 * PI * 2));
const RINGS = 11, SIDES = 6, HALF = RINGS * SIDES, TONES = ['#8e0a0d', '#a3161a', '#74060a', '#b8342c', '#8e0a0d', '#c4604a'].map(c => new THREE.Color(c));
function gooSet(scene, mat, n) {
  const W = Math.floor(n / 2), SH = 8, sheetAt = n * 2 * HALF, total = sheetAt + W * SH * 4, g = new THREE.BufferGeometry(), P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3), ix = [];
  for (let h = 0; h < n * 2; h++) { for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const a = h * HALF + i * SIDES + j, b = h * HALF + i * SIDES + (j + 1) % SIDES; ix.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); } const c = TONES[(h >> 1) % TONES.length]; for (let i = 0; i < HALF; i++) C.set([c.r, c.g, c.b], (h * HALF + i) * 3); }
  for (let w = 0; w < W; w++) { const o = sheetAt + w * SH * 4; for (let i = 0; i < SH; i++) for (let c = 0; c < 4; c++) { const t = TONES[(w * 2 + c) % TONES.length]; C.set([t.r, t.g, t.b], (o + i * 4 + c) * 3); if (i < SH - 1 && c !== 1 && c < 3) { const a = o + i * 4 + c; ix.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(ix); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = true; mesh.visible = false; scene.add(mesh);
  const S = Array.from({ length: n }, () => ({ a: V(), b: V(), A: V(), B: V(), m: [V(), V()], v: [V(), V()] })), set = { mesh, on: false, part: null, age: 0 }, e1 = V(), e2 = V(), e3 = V(), e4 = V();
  /** r: wound radius. Ends are given in the local space of the stump and of the torn piece; a long rip strings its strands all along the rim. */
  set.start = (part, r, small) => {
    set.on = true; set.part = part; set.age = 0; set.small = small; mesh.visible = true; const ra = part.stump.userData.rim, rb = part.cap.userData.rim, rim = !small && ra?.length > 8 && rb?.length === ra.length ? ra : null, skin = part.name === 'skin'; r = min(r, .17);
    S.forEach((s, i) => {
      const a = random() * 7, q = sqrt(random()) * r * .85; if (rim && i % 5) { const k = ((i + random() * .8) / n * rim.length | 0) % rim.length, f = rnd(.55, .97); s.a.copy(ra[k]).multiplyScalar(f); s.b.copy(rb[k]).multiplyScalar(f); }
      else { s.a.set(cos(a) * q, sin(a) * q, 0); s.b.set(-cos(a) * q + rnd(-.3, .3) * r, sin(a) * q + rnd(-.3, .3) * r, 0); }
      s.use = !small || i < (skin ? 9 : 6); s.whole = true; s.web = !small && i % 3 === 2; s.at = rnd(.25, .7);
      s.r = r * (small ? rnd(.07, .18) : i % 4 ? rnd(.045, .11) : rnd(.15, .25)); s.snap = small ? rnd(.3, skin ? 1.3 : .95) : i % 6 ? rnd(.7, 2.1) : rnd(2.1, 3.3); s.sag = rnd(.1, .36); s.ph = random() * 9; s.hang = small ? rnd(.03, .12) : rnd(.08, .34); s.bead = random(); s.fat = rnd(.5, 1.5); s.drip = rnd(.2, 1.5); s.slow = rnd(2.2, 4.5);
    });
  };
  const tube = (h, f, rad) => {                                              // f(t, out): centre line, rad(t): thickness
    const c = t1, d = t2, u = n1, w = t3; for (let i = 0; i < RINGS; i++) {
      const t = i / (RINGS - 1); f(min(1, t + .04), d); f(max(0, t - .04), c); d.sub(c).normalize(); f(t, c); u.set(0, 0, 1); if (abs(d.z) > .9) u.set(1, 0, 0); w.crossVectors(d, u).normalize(); u.crossVectors(w, d); const r = rad(t);
      for (let j = 0; j < SIDES; j++) { const x = COS[j], y = SIN[j], k = (h * HALF + i * SIDES + j) * 3; const nx = u.x * x + w.x * y, ny = u.y * x + w.y * y, nz = u.z * x + w.z * y; N[k] = nx; N[k + 1] = ny; N[k + 2] = nz; P[k] = c.x + nx * r; P[k + 1] = c.y + ny * r; P[k + 2] = c.z + nz * r; }
    }
  };
  const on = (s, t, out) => out.lerpVectors(s.A, s.B, t).addScaledVector(UP, -s.drop * 4 * t * (1 - t)), lump = (t, at, w) => { const x = (t - at) / w; return exp(-x * x); };
  set.n = random() * 6 | 0; set.update = (dt, clock, burst, far) => {
    if (!set.on) return; set.age += dt; const p = set.part, rest = set.age > 2.5 && p.still > 25 && p.held < 0; set.owe = (set.owe || 0) + dt; if (++set.n % (far > 24 ? 6 : far > 12 ? 3 : rest ? 3 : 1)) return; dt = min(.05, set.owe); set.owe = 0; p.stump.updateWorldMatrix(true, false); p.cap.updateWorldMatrix(true, false);
    S.forEach((s, i) => {
      if (!s.use) { for (const h of [0, 1]) tube(i * 2 + h, (t, o) => o.copy(s.A.copy(s.a).applyMatrix4(p.stump.matrixWorld)), () => 0); return; }
      s.A.copy(s.a).applyMatrix4(p.stump.matrixWorld); s.B.copy(s.b).applyMatrix4(p.cap.matrixWorld);
      const o = S[i - 1]; if (s.web && o.whole && s.whole) on(o, s.at, s.A);  // some strands hang off their neighbour, like a web
      const L = s.A.distanceTo(s.B), pull = L / s.snap, thin = 1 / (1 + L * (set.small ? 9 : 3.1));
      if (s.whole) {                                                          // stretched like melted cheese: fat at both ends, a thread in between, with blobs creeping down it
        s.drop = min(L * s.sag * (1.25 - min(1, pull)), .5) + sin(clock * 9 + s.ph) * .006 * min(1, L * 3); const low = s.A.y > s.B.y ? 1 : -1; s.bead = (s.bead + dt * low * (.05 + .1 * s.fat) + 1) % 1; const fat = s.fat * min(1, L * 2.2) * (set.small ? .6 : .85), R = t => s.r * (thin + (1 - thin) * (t < .5 ? (1 - t * 2) ** 3.4 : (t * 2 - 1) ** 3.4) + fat * (.34 * lump(t, s.bead, .045) + .22 * lump(t, .5, .07)));
        tube(i * 2, (t, out) => on(s, t * .5, out), t => R(t * .5)); tube(i * 2 + 1, (t, out) => on(s, .5 + t * .5, out), t => R(.5 + t * .5));
        if (L > .15 && (s.drip -= dt) < 0) { s.drip = rnd(.5, 2.2); on(s, s.fat > 1 ? s.bead : .5, e1); burst(e1, set.small, true); }
        if (pull > 1 || (set.age > 14 && pull > .5)) { s.whole = false; on(s, .5, s.m[0]); s.m[1].copy(s.m[0]); s.v[0].subVectors(s.A, s.m[0]).multiplyScalar(4); s.v[1].subVectors(s.B, s.m[1]).multiplyScalar(4); burst(s.m[0], set.small); }
      } else for (const h of [0, 1]) {                                        // snapped: both ends recoil like rubber, then dangle and slowly creep longer, with a bead on the tip
        const e = h ? s.B : s.A, m = s.m[h], v = s.v[h], far = s.hang * (1 + min(1.4, set.age / 7)); v.y -= 9.8 * dt; t1.subVectors(m, e); const l = t1.length() || 1; if (l > far) v.addScaledVector(t1, -(l - far) / l * 150 * dt); v.multiplyScalar(exp(-s.slow * dt)); m.addScaledVector(v, dt);
        if (l > 1.1) m.lerpVectors(e, m, 1.1 / l); const mx = m.x, my = m.y, mz = m.z, r = s.r * .8, k = min(1, .25 / l + .35);
        tube(i * 2 + h, (t, out) => out.set(e.x + (mx - e.x) * t, e.y + (my - e.y) * t - .02 * sin(t * PI), e.z + (mz - e.z) * t), t => r * (((1 - t) ** 2.4 * .9 + .2) * k + .55 * lump(t, .9, .07)) * (t > .99 ? .05 : 1)); if (set.age < 12 && (s.drip -= dt) < 0) { s.drip = rnd(1, 4); burst(m, set.small, true); }
      }
    });
    for (let w = 0; w < W; w++) {                                             // thin skins between neighbours, which open up from the middle as they are pulled
      const a = S[w * 2], b = S[w * 2 + 1], o = sheetAt + w * SH * 4, far = a.A.distanceTo(b.A), L = a.A.distanceTo(a.B), ok = a.use && b.use && a.whole && b.whole && !b.web && far < .17 && L > .01, open = min(1, L / (a.snap * .55)), gap = open ** 1.4 * .5;
      for (let i = 0; i < SH; i++) { const t = i / (SH - 1); if (!ok) { for (let c = 0; c < 4; c++) P.set([a.A.x, a.A.y, a.A.z], (o + i * 4 + c) * 3); continue; } on(a, t, e1); on(b, t, e2); const hole = gap * sin(t * PI) ** .35 + (open > .25 ? .06 * sin(i * 2.7 + w) * open : 0), q = .5 - max(0, min(.5, hole)); e3.subVectors(e2, e1).normalize(); e4.subVectors(a.B, a.A).normalize().cross(e3).normalize(); for (let c = 0; c < 4; c++) { const k = [0, q, 1 - q, 1][c], m = (o + i * 4 + c) * 3; P[m] = e1.x + (e2.x - e1.x) * k; P[m + 1] = e1.y + (e2.y - e1.y) * k - .012 * sin(k * PI); P[m + 2] = e1.z + (e2.z - e1.z) * k; N[m] = e4.x; N[m + 1] = e4.y; N[m + 2] = e4.z; } }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; if (set.age > 40) set.stop();
  };
  set.stop = () => { set.on = false; mesh.visible = false; set.part = null; };
  return set;
}

export function makeDummy(scene, sfx0, lite) {
  const loud = { v: 1 }, sfx = (k, v = 1) => { if (v * loud.v > .03) sfx0(k, v * loud.v); };      // loud: how near the thing that is happening is
  const ground = height(DUMMY.x, DUMMY.z), root = new THREE.Group(); root.name = 'Dummy'; root.position.set(DUMMY.x, ground, DUMMY.z); root.rotation.y = DUMMY.yaw; root.scale.setScalar(K); scene.add(root); root.updateMatrixWorld(true);
  
  const wood = new THREE.MeshLambertMaterial({ color: '#8b623f' }), pole = new THREE.Mesh(new THREE.CylinderGeometry(.045, .052, .4, 12), wood), base = new THREE.Mesh(new THREE.CylinderGeometry(.34, .37, .07, 20), wood); pole.position.set(0, .16, .03); base.position.y = -.01; pole.castShadow = base.castShadow = base.receiveShadow = base.userData.paint = true; root.add(pole, base);

  /* Each vertex stores how bloody and how shaved it is; the shader breaks that up into smears, stubble and raw flesh. */
  const gore1 = { value: 1 }, skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
  skinMat.onBeforeCompile = s => {
    s.uniforms.uGore = gore1;
    s.vertexShader = 'attribute float aB, aCut, aBr; varying float vB, vCut, vBr; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vCut = aCut; vBr = aBr; vO = position; transformed += normal * min(aBr, 1.2) * .0065 * (1. - step(.1, aCut)); transformed -= normal * (smoothstep(.1,.25,aCut)*.0035 + smoothstep(.4,.75,aCut)*.0075);');
    s.fragmentShader = `uniform float uGore; varying float vB, vCut, vBr; varying vec3 vO;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bn = n3(vO*vec3(75.,9.,75.))*.62 + n3(vO*vec3(180.,50.,180.))*.28 + n3(vO*380.)*.1, soaked = vB > .01 ? smoothstep(bn-.05, bn+.07, vB*1.08)*uGore : 0., wet = soaked;
        if (vBr > .01) {                                                     // a bruise: yellow-green rim, purple, then nearly black with burst veins
          float b = vBr * (.72 + .56 * n3(vO*48.)), sp = smoothstep(.52,.7,n3(vO*210.)) * smoothstep(.3,.9,b), lum = dot(diffuseColor.rgb, vec3(.35,.5,.15));
          vec3 rim = vec3(.42,.30,.09), red = vec3(.36,.07,.085), pur = vec3(.095,.022,.105), blk = vec3(.03,.006,.028); vec3 bc = mix(rim, red, smoothstep(.1,.3,b)); bc = mix(bc, pur, smoothstep(.28,.62,b)); bc = mix(bc, blk, smoothstep(.8,1.5,b)); bc = mix(bc, vec3(.42,.02,.05), sp*.7);
          diffuseColor.rgb = mix(diffuseColor.rgb, bc * (.55 + lum * .9), smoothstep(.04,.4,b) * .88 * mix(.45, 1., uGore)); wet = max(wet, smoothstep(.9,1.3,b) * .5);
        }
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
  const [fm, fb] = fleshMaps(), fleshM = new THREE.MeshStandardMaterial({ map: fm, bumpMap: fb, bumpScale: 2.2, roughness: .2, side: THREE.DoubleSide });
  const gut = new THREE.MeshStandardMaterial({ color: '#8f1517', roughness: .17 }), sinew = new THREE.MeshStandardMaterial({ color: '#d3a08c', roughness: .25 }), bone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 });
  const BLOOD = new THREE.Color('#4a0206'), c = new THREE.Color(), furC = new THREE.Color('#4a4856'), skinC = new THREE.Color(), silC = new THREE.Color();

  const shells = [];                                                        // every skinned piece, with its own distance field so a blade can find it
  const cache = new Map(), skinMesh = (f, lo, hi, cell, region, mine, key) => {                      // key: sculpted once, then copied for every other gorilla
    const had = key && cache.get(key), g = had ? had.clone() : sculpt(f, lo, hi, cell, region), n = g.attributes.position.count; if (key && !had) cache.set(key, Object.assign(g.clone(), { userData: { ...g.userData } })); g.userData = { ...g.userData }; g.setAttribute('aB', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); for (const k of ['aCut', 'aBr']) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    const m = new THREE.Mesh(g, skinMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (!mine) shells.push({ m, f, f0: f, fs: f, lo, hi, kerfs: [] }); return m;
  };
  const tint = m => { const a = m.geometry.attributes.color, w = m.geometry.userData; for (let i = 0; i < a.count; i++) { c.copy(furC).lerp(silC, w.silver[i]).lerp(skinC, w.skin[i]); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; };
  const clean = m => { for (const k of ['aB', 'aCut', 'aBr']) { const a = m.geometry.attributes[k]; if (!a) continue; a.array.fill(0); a.needsUpdate = true; } };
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
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); return new THREE.Mesh(g, fleshM);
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
  const cells = lite ? [.025, .0175, .022, .015] : [.0175, .0135, .0165, .0125], A0 = -.254, AZ = .05;
  const torso = new THREE.Group(); torso.name = 'Torso'; torso.position.y = HY; root.add(torso);
  const torsoSkin = skinMesh(torsoF, [-.32, -.93, -.27], [.32, -.1, .33], cells[0], bodyRegion); torso.add(torsoSkin);
  const onSkin = (f, x, y) => { let z = -.5; for (let i = 0; i < 50; i++) z += f(x, y, z) * .6; return z; };
  const mark = new THREE.Mesh(new THREE.CircleGeometry(.045, 32), new THREE.MeshStandardMaterial({ roughness: .6, side: THREE.DoubleSide, map: (() => { const a = document.createElement('canvas'); a.width = a.height = 128; const x = a.getContext('2d'); for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#15171a' : '#ffcf26'; x.beginPath(); x.moveTo(64, 64); x.arc(64, 64, 64, i * PI / 2, (i + 1) * PI / 2); x.fill(); } const t = new THREE.CanvasTexture(a); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
  mark.position.set(0, -.54, onSkin(torsoF, 0, -.54) - .006); torso.add(mark);
  const parts = [], trims = [{ o: mark, m: torsoSkin, r: .07 }];
  function part(name, kind, parent, pos, skins, stump, capW, o) {
    const node = new THREE.Group(); node.name = name; node.position.copy(pos); if (o.quat) node.quaternion.copy(o.quat); parent.add(node); node.add(...skins);
    const p = { name, kind, node, parent, home: pos.clone(), homeQ: node.quaternion.clone(), skins, stump, cap: capW(node), on: true, held: -1, v: V(), w: V(), still: 0, bleed: 0, k: K, ...o }; p.id = p.name; parts.push(p); return p;
  }
  const pipe = (x, y, z, r) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, r * .28, 8, 18), sinew); t.position.set(x, y, z); return t; };
  const neckStump = wound(torso, V(0, CUT.y - .004, .058), UP, .124, 'neck'); neckStump.add(pipe(0, .06, .012, .025), pipe(.02, .025, .01, .014)); const hole = new THREE.Mesh(new THREE.CircleGeometry(.036, 20), new THREE.MeshBasicMaterial({ color: '#120001' })); hole.position.set(0, -.02, .012); neckStump.add(hole);
  const headSkin = skinMesh(headF, [-.33, -.25, -.33], [.33, .38, .3], cells[1], headRegion);
  const head = part('head', 'head', torso, V(), [headSkin], neckStump,
    n => { const g = wound(n, V(0, CUT.y, .058), V(0, -1, 0), .126, 'neck'); g.add(pipe(0, -.06, .012, .025)); return g; },
    { need: .3, pts: [V(0, .07, 0), V(0, -.05, -.08)], rad: .27, aim: .19, com: V(0, .03, 0), col: [[V(0, .065, .045), .18], [V(0, -.06, -.08), .125]], I: .02, power: 1, dir: UP, label: 'head', soak: torsoSkin, wr: .124, sr: .19 });
  const looks = addFace(head.node); head.node.traverse(x => { if (x.name === 'Brow') trims.push({ o: x, m: headSkin, r: .05 }); });
  const eyeParts = (looks, node, skin, pre, more) => { for (const [i, s] of [[0, -1], [1, 1]]) {
    const e = looks.eyes[i], dir = V(s * -.1 * -1, 0, -1).normalize(), kids = [...e.children], at = e.position.clone(), quat = e.quaternion.clone(); e.removeFromParent(); for (const k of kids) k.castShadow = false;
    const stump = wound(node, V(s * .073, .056, -.118), dir, .047, 'eye');
    const p = part(pre + (s < 0 ? 'eyeL' : 'eyeR'), 'eye', node, at, kids, stump,
      n => { const g = new THREE.Group(); g.position.z = .045; n.add(g); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(), V(.006, -.012, .05), V(-.015, -.045, .1), V(.009, -.095, .125), V(-.006, -.15, .135)]), 20, .01, 8), sinew)); for (let i = 0; i < 7; i++) g.add(cord(V(cos(i) * .024, sin(i) * .024, 0), rnd(.04, .1), .0045, gut)); const back = new THREE.Mesh(new THREE.SphereGeometry(.05, 18, 10), fleshM); back.scale.z = .45; back.position.z = -.012; g.add(back); return g; },
      { quat, need: .17, pts: [V(0, 0, -.03)], rad: .115, aim: .058, com: V(), col: [[V(), .057]], I: .0011, power: .28, dir: V(0, 0, -1), label: 'eye', soak: skin, small: true, wr: .045, sr: .06, run2: .2, ...more }); p.lid = looks.lids[i];
  } };
  eyeParts(looks, head.node, headSkin, '', {});
  const handSkin = (s, x) => { const t = max(0, min(1, (x * s - (PALM - .055)) / .024)); return t * t * (3 - 2 * t); };
  for (const s of [-1, 1]) {
    const at = V(s * CUT.x, A0, AZ), out = V(s, 0, 0), stump = wound(torso, at, out, .106, 'arm'), socket = snapped(.036, .04, .5); socket.position.set(0, .01, -.01); stump.add(socket);
    const arm = part(s < 0 ? 'armL' : 'armR', 'arm', torso, at, [skinMesh(armF(s), s > 0 ? [-.04, -.17, -.2] : [-1.13, -.17, -.2], s > 0 ? [1.13, .17, .17] : [.04, .17, .17], cells[2], x => [handSkin(s, x), 0])], stump,
      n => { const g = wound(n, V(), V(-s, 0, 0), .11, 'arm'), b = snapped(.03, .15, 1); b.position.set(0, .012, -.02); g.add(b); return g; },
      { need: .34, pts: [.16, .3, .45, .6, .75, .9, PALM].map(u => V(u * s, 0, 0)), rad: .17, aim: .1, com: V(s * .5, 0, 0), col: [[V(s * .06, 0, 0), .11], [V(s * .46, 0, 0), .09], [V(s * .28, 0, 0), .09], [V(s * .62, 0, 0), .1], [V(s * .8, 0, 0), .11], [V(s * PALM, 0, 0), .06]], I: .1, power: 1, dir: out, label: 'arm', out: s, soak: torsoSkin, wr: .106, sr: .16 });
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
  const chain = { on: false, out: false, seen: 0, count: NV, from: torso, p: null, n: Array.from({ length: NV + 1 }, () => ({ p: V(), o: V() })) }, tail = new THREE.Group(); tail.visible = false; scene.add(tail); for (let i = 0; i < 6; i++) tail.add(cord(V(rnd(-.01, .01), rnd(-.01, .01), 0), rnd(.07, .17), .0042, i % 2 ? gut : sinew)); const tailStump = new THREE.Group(), anchor = V(), axis = V(), back = V();
  function spineStep(dt, sfxOn) {
    if (!chain.on) return; const C = chain.n, NB = chain.count, head = chain.p; head.node.updateWorldMatrix(true, false); anchor.set(0, CUT.y + .03, .07).applyMatrix4(head.node.matrixWorld); const from = chain.from; from.updateWorldMatrix(true, false); const mouth = t3.set(0, CUT.y, .07).applyMatrix4(from.matrixWorld).clone(); axis.set(0, -1, 0).transformDirection(from.matrixWorld);
    const L = anchor.distanceTo(mouth), free = chain.out;
    const h = dt / 2; for (let s = 0; s < 2; s++) {
      for (let i = 1; i <= NV; i++) { const q = C[i], x = q.p.x, y = q.p.y, z = q.p.z; if (!free && i * GAP > L) { q.o.copy(q.p); q.p.copy(mouth).addScaledVector(axis, i * GAP - L); continue; } const d = .985; q.p.x += (x - q.o.x) * d; q.p.y += (y - q.o.y) * d - 9.8 * h * h; q.p.z += (z - q.o.z) * d; q.o.set(x, y, z); }
      for (let it = 0; it < 9; it++) { C[0].p.copy(anchor); for (let i = 1; i <= NV; i++) { const a = C[i - 1].p, b = C[i].p; t1.subVectors(b, a); const l = t1.length() || 1e-4, e = (l - GAP) / l; const held = j => j === 0 || (!free && j * GAP > L); const wa = held(i - 1) ? 0 : .5, wb = held(i) ? 0 : .5; if (wa + wb) { const k = e / (wa + wb); a.addScaledVector(t1, k * wa); b.addScaledVector(t1, -k * wb); } if (i > 1 && !held(i)) { const g = C[i - 2].p; t1.subVectors(b, g); const m = t1.length(); if (m < GAP * 1.86) b.addScaledVector(t1, (GAP * 1.86 - m) / (m || 1) * .35); } } }
      if (free) for (let i = 1; i <= NV; i++) { const q = C[i].p, d = sdf(q.x, q.y, q.z) - .028; if (d < 0) { normal(q, n1); q.addScaledVector(n1, -d); C[i].o.lerp(q, .5); } }
    }
    if (!free) {
      const seen = min(NV, Math.floor(L / GAP)); if (seen > chain.seen) { chain.seen = seen; if (sfxOn) { if (seen % 2) sfx('spine', .75); spray(mouth.clone(), UP, lite ? 5 : 9, 1.1, .55, .0062); } }
      if (L > NB * GAP) { chain.out = true; if (sfxOn) { sfx('rip', 1); spray(mouth.clone(), UP, lite ? 40 : 90, 3, 1, .0078); } }
    }
    back.set(0, 0, 1).transformDirection(head.node.matrixWorld);
    for (let i = 0; i < NV; i++) { const a = C[i].p, b = C[i + 1].p, y = t1.subVectors(a, b).normalize(), z = t2.copy(back).addScaledVector(y, -back.dot(y)); if (z.lengthSq() < .01) z.set(y.y, -y.x, 0); z.normalize(); back.copy(z); const x = t3.crossVectors(y, z), k = 1.12 - .3 * abs(i / NV - .55) - (i > NV - 4 ? (i - NV + 4) * .1 : 0); m1.makeBasis(x, y, z); m1.scale(n1.set(k * K, K, k * K)); m1.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); bones.setMatrixAt(i, m1); }
    bones.instanceMatrix.needsUpdate = true; bones.count = NB; tail.position.copy(C[NB].p); tail.quaternion.setFromUnitVectors(Z, t1.subVectors(C[NB].p, C[NB - 1].p).normalize()); tail.visible = chain.out && gore;
    if (gore && random() < dt * 9) spray(C[1 + random() * NV | 0].p.clone(), UP, 1, 0, .1, .0055);
  }
  function spineStart(p) { chain.p = p; chain.on = true; chain.out = false; chain.seen = 0; chain.from = p.stump.parent; const own = shells.find(s => s.m.parent === chain.from); let nb = 1; while (nb < NV && own && own.f(0, CUT.y - .01 - nb * GAP / K, .07) < .05) nb++; chain.count = max(3, nb); chain.from.updateWorldMatrix(true, false); chain.n.forEach((q, i) => { q.p.set(0, CUT.y - i * GAP / K, .07).applyMatrix4(chain.from.matrixWorld); q.o.copy(q.p); }); bones.visible = true; }

  /* ---------- blood ---------- */
  const wet = new THREE.MeshStandardMaterial({ color: '#7a0409', roughness: .12 }), ND = lite ? 170 : 420, NS = lite ? 110 : 220;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), wet, ND), D = Array.from({ length: ND }, () => ({ p: V(0, -99, 0), v: V(), r: 0 })); let di = 0; drops.frustumCulled = false; scene.add(drops);
  const splats = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ color: '#560205', roughness: .16, alphaMap: splatMap(), alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), NS), S = Array.from({ length: NS }, () => ({ p: V(0, -99, 0), q: new THREE.Quaternion(), r: 0, to: 0 })); let si = 0; splats.frustumCulled = false; splats.receiveShadow = true; scene.add(splats);
  const cheese = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, emissive: '#3a0002', emissiveIntensity: .45, side: THREE.DoubleSide }), NG = lite ? 4 : 7, goo = Array.from({ length: NG }, () => gooSet(scene, cheese, lite ? 11 : 22)); let gi = 0, clock = 0;
  const gooFor = p => goo.find(g => g.on && g.part === p), gooStart = p => { const g = goo.find(g => !g.on) || goo[gi = (gi + 1) % NG]; g.start(p, p.wr, p.small); return g; }, gooBurst = (p, small, drop) => { if (drop) return spray(p.clone(), DOWN, 1, .1, .03, small ? .005 : .0095); spray(p.clone(), UP, small ? 2 : 5, .3, .5, small ? .003 : .0055); if (random() < .5) sfx('stretch', small ? .2 : .45); };
  let gore = true, net = null, applying = false, made = 0; const emit = o => { if (net && !applying) net(o); };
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
  const razor = { id: 'razor', name: 'razor', kind: 'tool', node: razorNode, on: false, held: -1, pts: [V(0, 0, .1), V(0, 0, 0)], rad: .21, aim: .1, com: V(0, 0, .09), col: [[V(0, 0, .19), .018], [V(0, 0, 0), .018]], I: .004, v: V(), w: V(), still: 99, bleed: -99, t: 0, small: true, k: 1, label: 'switchblade', open: 0, need: 9 }, GRIP = razor.grip = new THREE.Matrix4().makeTranslation(0, .012, -.05);

  const tool = (name, label, node, o) => ({ id: name, name, label, kind: 'tool', node, on: false, held: -1, rad: .2, aim: .09, I: .006, v: V(), w: V(), still: 99, bleed: -99, t: 0, small: true, k: 1, need: 9, cut: null, plan: null, was: false, last: V(), cool: 0, heard: 0, fix: null, ...o });
  const spot2 = V(-.95, 0, -.85).applyMatrix4(root.matrixWorld), sy2 = height(spot2.x, spot2.z), top2 = sy2 + .52; drum([spot2.x, sy2 + .2, spot2.z], .25, .32); { const s = st.clone(), r = ring.clone(); s.position.set(spot2.x, top2 - .4, spot2.z); r.position.set(spot2.x, top2, spot2.z); scene.add(s, r); }
  const addStump = (x, z) => { const p = V(x, 0, z).applyMatrix4(root.matrixWorld), y = height(p.x, p.z), tp = y + .52, s = st.clone(), r = ring.clone(); drum([p.x, y + .2, p.z], .25, .32); s.position.set(p.x, tp - .4, p.z); r.position.set(p.x, tp, p.z); scene.add(s, r); return V(p.x, tp, p.z); };
  const black = new THREE.MeshStandardMaterial({ color: '#24262b', roughness: .45 }), sawNode = new THREE.Group(), knifeNode = new THREE.Group(); sawNode.name = 'Saw'; knifeNode.name = 'Knife'; scene.add(sawNode, knifeNode);
  { const ex = (pts, depth, m, hole) => { const s = new THREE.Shape(); pts.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); if (hole) { const h = new THREE.Path(); h.absellipse(...hole, 0, PI * 2, true); s.holes.push(h); } const thin = depth < .005, g = new THREE.ExtrudeGeometry(s, { depth, steps: 1, bevelEnabled: true, bevelThickness: thin ? .0008 : .005, bevelSize: thin ? .0012 : .005, bevelSegments: thin ? 1 : 3, curveSegments: 20 }); g.translate(0, 0, -depth / 2); g.rotateY(PI / 2); const q = new THREE.Mesh(g, m); q.castShadow = true; return q; };
    const oak = new THREE.MeshStandardMaterial({ color: '#b5702f', roughness: .5 }), rivet = (n, y, z, r = .006) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .034, 12).rotateZ(PI / 2), brass); q.position.set(0, y, z); n.add(q); };
    const edge = [[0, .042], [.40, .012], [.405, -.02]], T = 30; for (let i = 0; i < T; i++) { const a = .395 - i * (.385 / T), y = -.022 - .03 * (i / T); edge.push([a, y - .011], [a - .385 / T * .85, y]); } edge.push([0, -.052]);
    sawNode.add(ex(edge, .0022, steel), ex([[.03, .045], [-.01, .06], [-.1, .052], [-.135, .03], [-.14, -.03], [-.115, -.062], [-.03, -.064], [.02, -.05]], .02, oak, [-.064, -.004, .038, .03])); rivet(sawNode, .03, .0); rivet(sawNode, -.035, .0);
    knifeNode.add(ex([[0, .018], [.15, .017], [.235, -.004], [.215, -.021], [.14, -.036], [0, -.038]], .0026, steel), ex([[.006, .02], [-.015, .016], [-.115, .018], [-.135, .008], [-.13, -.016], [-.09, -.014], [-.015, -.017], [.006, -.036]], .018, black)); rivet(knifeNode, .001, .035, .004); rivet(knifeNode, .002, .085, .004); }
  const saw = tool('saw', 'saw', sawNode, { grip: new THREE.Matrix4().makeTranslation(0, .004, -.064), pts: [V(0, 0, .065), V(0, 0, -.05), V(0, 0, -.2)], com: V(0, 0, -.06), col: [[V(0, 0, .1), .03], [V(0, -.01, -.1), .02], [V(0, 0, -.38), .016]], e: [-.058, -.028, .02, .385], rate: .36, home: () => { sawNode.position.set(spot2.x, top2 + .018, spot2.z); sawNode.quaternion.setFromEuler(new THREE.Euler(0, DUMMY.yaw - .9, PI / 2, 'YXZ')); sawNode.position.add(V(.07, 0, .1).applyAxisAngle(UP, DUMMY.yaw)); } });
  const knife = tool('knife', 'knife', knifeNode, { grip: new THREE.Matrix4().makeTranslation(0, .006, -.066), pts: [V(0, 0, .065), V(0, 0, .02)], com: V(0, 0, .01), col: [[V(0, 0, .11), .018], [V(0, 0, -.1), .016], [V(0, 0, -.22), .01]], e: [-.038, -.03, .01, .2], rate: .17, home: () => { knifeNode.position.set(spot2.x, top2 + .17, spot2.z); knifeNode.quaternion.setFromEuler(new THREE.Euler(-PI / 2 + .12, DUMMY.yaw + .5, 0, 'YXZ')); knifeNode.position.add(V(-.1, 0, -.1).applyAxisAngle(UP, DUMMY.yaw)); } }), tools = [razor, saw, knife]; Object.assign(razor, { slide: true, edge: [-.016, -.02, BL - .03], R: .036, rate: 9, reach: BL });

  const razorHome = () => { for (const T of tools) { if (T.med) continue; T.remote = false; if (T === razor) continue; T.home(); T.still = 99; T.held = -1; T.cut = T.plan = null; T.was = false; sync(T); } razorNode.position.set(spot.x, top + .027, spot.z); razorNode.quaternion.setFromEuler(new THREE.Euler(0, DUMMY.yaw + .9, PI / 2, 'YXZ')); razor.still = 99; razor.held = -1; razor.open = 0; sync(razor); };

  /* skin that comes away in curls */
  const NC = lite ? 36 : 70, curlGeo = (() => { const g = new THREE.BufferGeometry(), P = [], ix = [], U = 9, W = 3; for (const side of [0, 1]) for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const a = i / U * 4.1, r = .0125 + a * .0024 - side * .0022, w = (j / W - .5) * .036 * (1 - .25 * sin(i * 2.1)); P.push(w, sin(a) * r, cos(a) * r); } for (const side of [0, 1]) for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = side * (U + 1) * (W + 1) + i * (W + 1) + j, b = a + W + 1; side ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
  const curls = new THREE.InstancedMesh(curlGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }), NC), Q = Array.from({ length: NC }, () => ({ p: V(0, -99, 0), v: V(), q: new THREE.Quaternion(), w: V(), s: 0, live: false })); let ci = 0, peeled = 0; curls.frustumCulled = false; curls.castShadow = true; scene.add(curls);
  const edge = Array.from({ length: 7 }, () => V()), inv = new THREE.Matrix4(), lp = V(); let bleedT = 0;
  /** Drag a razor or scalpel over any shell it touches. */
  function shave(dt, T) {
    const sv = T.sv ||= { on: false, last: V(), moved: 0 }; if (T.held < 0 || (T === razor && T.open < .95)) { sv.on = false; return 0; } const thin = T !== razor;
    T.node.updateWorldMatrix(true, false); edge.forEach((e, i) => e.set(0, T.edge[0], T.edge[1] - i / 6 * T.edge[2]).applyMatrix4(T.node.matrixWorld)); const mid = edge[3], step = sv.on ? min(.12, mid.distanceTo(sv.last)) : 0; sv.last.copy(mid); sv.on = true; if (step < .0012) return 0;
    let won = 0, deep = 0, hitAt = null;
    for (const sh of shells) {
      if (sh.side === T.held || sh.safe || sh.p?.gone || sh.p?.void) continue; sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); const hits = []; for (const e of edge) { lp.copy(e).applyMatrix4(inv); if (lp.x < sh.lo[0] || lp.y < sh.lo[1] || lp.z < sh.lo[2] || lp.x > sh.hi[0] || lp.y > sh.hi[1] || lp.z > sh.hi[2]) continue; const d = sh.f(lp.x, lp.y, lp.z); if (d < .016 && d > -.07) hits.push(lp.clone()); }
      if (!hits.length) continue; if (thin && sh.m.geometry.attributes.position.count < 45000) { const g0 = sh.m.geometry, g = refine(g0, (x, y, z) => hits.some(h => hypot(h.x - x, h.y - y, h.z - z) < .022), .0062, 3); if (g !== g0) { if (![...orig.values()].some(o => o.geo.includes(g0))) g0.dispose(); sh.m.geometry = g; } } const P = sh.m.geometry.attributes.position, C = sh.m.geometry.attributes.aCut, R = T.R; if (net && !applying) net({ t: 'shave', p: sh.p.id, h: hits.filter((_, i) => !(i % 2)).map(h => [+h.x.toFixed(4), +h.y.toFixed(4), +h.z.toFixed(4)]), s: +step.toFixed(4), k: thin ? 1 : 0 });
      for (let i = 0; i < P.count; i++) { let b = R; const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (const h of hits) { const dx = x - h.x, dy = y - h.y, dz = z - h.z; if (abs(dx) < b && abs(dy) < b && abs(dz) < b) b = min(b, sqrt(dx * dx + dy * dy + dz * dz)); } if (b >= R) continue; const was = C.getX(i), now = min(1, was + (1 - b / R) * step * T.rate); won += now - was; deep = max(deep, now); C.setX(i, now); }
      C.needsUpdate = true; hitAt = { sh, l: hits[hits.length >> 1] };
      for (const t of trims) if (t.m === sh.m && t.o.visible && hits.some(h => h.distanceTo(t.o.position) < t.r)) t.o.visible = false;
    }
    if (!hitAt) return 0; sfx('shave', min(1, .35 + step * 14)); sv.moved += step; if (thin) flesh.slice(hitAt.sh, hitAt.l); const at = hitAt.l.clone().applyMatrix4(hitAt.sh.m.matrixWorld);
    if (!thin && won > .02 && sv.moved > .034) { sv.moved = 0; const k = Q[ci = (ci + 1) % NC]; k.p.copy(edge[1 + random() * 5 | 0]); k.v.set(rnd(-.35, .35), rnd(.1, .6), rnd(-.35, .35)).addScaledVector(t1.set(0, 1, 0).transformDirection(T.node.matrixWorld), .5); k.q.setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))); k.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); k.s = rnd(.8, 1.7); k.live = true; }
    if (gore && deep > .46 && (bleedT -= dt) < 0) { bleedT = .1; soak(hitAt.sh.m, hitAt.l, thin ? .014 : .028, rnd(.05, thin ? .16 : .3)); spray(at, UP, 2, .1, .35, .004); }
    return step;
  }
  /** Where a look ray meets the dummy's skin, if it is within arm's reach. */
  function surface(o, d, from, far = 1.75, skip = null) {
    let best = null, bt = max(9, far / K); for (const sh of shells) { if (!sh.m.visible || typeof sh.side === 'number' || sh.p?.held >= 0 || sh.p?.gone || skip?.(sh)) continue; sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); const a = o.clone().applyMatrix4(inv), b = d.clone().transformDirection(inv); let t = 0, te = bt; for (let i = 0; i < 3; i++) { const u = 1 / (b.getComponent(i) || 1e-6), x = (sh.lo[i] - a.getComponent(i)) * u, y = (sh.hi[i] - a.getComponent(i)) * u; t = max(t, min(x, y)); te = min(te, max(x, y)); } if (te < t) continue; for (let i = 0; i < 90 && t < te; i++) { lp.copy(a).addScaledVector(b, t); const f = sh.f(lp.x, lp.y, lp.z); if (f < .002) { bt = t; const e = .006, n = V(sh.f(lp.x + e, lp.y, lp.z) - sh.f(lp.x - e, lp.y, lp.z), sh.f(lp.x, lp.y + e, lp.z) - sh.f(lp.x, lp.y - e, lp.z), sh.f(lp.x, lp.y, lp.z + e) - sh.f(lp.x, lp.y, lp.z - e)).normalize().transformDirection(sh.m.matrixWorld); best = { p: lp.clone().applyMatrix4(sh.m.matrixWorld), n, sh }; break; } t += max(.003, f * .8); } }
    return best && best.p.distanceTo(from) < far ? best : null;
  }
  /** Bare torso skin right at a hand. */
  function bare(w) { let best = null, d0 = .06; for (const sh of shells) { if (sh.safe || KIND(sh.p) !== 3 || sh.p.gone || !sh.m.parent?.parent) continue; sh.m.updateWorldMatrix(true, false); lp.copy(w).applyMatrix4(inv.copy(sh.m.matrixWorld).invert()); if (lp.x < sh.lo[0] - .06 || lp.y < sh.lo[1] - .06 || lp.z < sh.lo[2] - .06 || lp.x > sh.hi[0] + .06 || lp.y > sh.hi[1] + .06 || lp.z > sh.hi[2] + .06) continue; const d = sh.f(lp.x, lp.y, lp.z); if (d < d0) { d0 = d; best = { sh, p: w.clone() }; } } return best; }
  /** Hand pose (grip point and turn) that lays the blade flat on a spot. side: -1 left hand, 1 right. */
  function bladePose(hit, side, outP, outQ, T = razor) {
    const z = t1.crossVectors(hit.n, UP).multiplyScalar(-side); if (z.lengthSq() < .05) z.set(side * cos(DUMMY.yaw + PI), 0, -side * sin(DUMMY.yaw + PI)); z.normalize(); const y = t2.crossVectors(z, hit.n).normalize(); if (y.y < 0) y.negate(); y.multiplyScalar(.5).addScaledVector(hit.n, .87).normalize(); const x = t3.crossVectors(y, z).normalize(); y.crossVectors(z, x);
    m1.makeBasis(x, y, z); q1.setFromRotationMatrix(m1); const pos = V(0, -T.edge[0], T.mid || T.reach * .5).applyQuaternion(q1).add(hit.p).addScaledVector(z, .0); m1.compose(pos, q1, one).multiply(m2.copy(T.grip).invert()); m1.decompose(outP, outQ, t3);
  }
  /* ---------- tearing ---------- */
  const sway = { x: 0, z: 0, vx: 0, vz: 0 }, worldOf = (p, l, out) => out.copy(l).applyMatrix4(p.node.matrixWorld);
  const restOf = (p, out) => { p.parent.updateWorldMatrix(true, false); return out.compose(p.home, p.homeQ, p.limb || p.posed ? p.node.scale : one).premultiply(p.parent.matrixWorld); };
  const hold = [null, null];                                              // what each hand has: {part, grab (local point), rel, pulled}

  /** VR: the part nearest to a hand. */
  function near(k, pts) {
    let best = null, s0 = 1; root.updateWorldMatrix(true, true);
    for (const p of [...parts, ...tools]) { if (p.held >= 0 || p.buried || p.gone || p.void || (p.own === true && p.on && (p.side === k || (p.kind === 'finger' && !p.parent.parent)))) continue; p.node.updateWorldMatrix(true, false); for (const l of p.pts) { worldOf(p, l, t1); for (const h of pts) { const s = t1.distanceTo(h) / p.rad; if (s < s0) { s0 = s; best = { part: p, grab: l, s }; } } } }
    return best;
  }
  /** Mouse and touch: the part under the crosshair, if an arm can get to it. */
  function aimed(o, d, from) {
    let big = null, sb = 1, tiny = null, st = 1;
    for (const p of [...parts, ...tools]) { if (p.held >= 0 || p.buried || p.void || p.gone || (p.own === true && p.on)) continue; p.node.updateWorldMatrix(true, false); for (const l of p.pts) { worldOf(p, l, t1); if (t1.distanceTo(from) > 1.8) continue; t2.subVectors(t1, o); const a = t2.dot(d); if (a < 0) continue; const s = Math.sqrt(max(0, t2.lengthSq() - a * a)) / max(p.aim, a * (p.small ? .0125 : .02)); if (p.small ? s < st : s < sb) { const h = { part: p, grab: l }; if (p.small) { st = s; tiny = h; } else { sb = s; big = h; } } } }
    return tiny || big;
  }
  function take(k, h) { h.part.remote = false; if (!h.part.on || h.part.kind === 'tool') emit({ t: 'take', p: h.part.id }); hold[k] = { ...h, zone: h.part.on ? zoneOf(h.part, h.grab) : null, tug: 0, t: 0, creak: 0 }; if (h.part === razor) sfx('open', 1); h.part.held = k; h.part.still = 0; if (!h.part.on) { const p = h.part; p.v.set(0, 0, 0); p.w.set(0, 0, 0); hold[k].rel = null; } return h.part; }
  function rip(k) {
    const h0 = hold[k], p0 = h0.part; flesh.slack(p0, h0); p0.tear = 0; if (p0.sever || h0.zone?.x) {          // tear it at the nearest joint instead of at the root
      const gw = worldOf(p0, h0.grab, V()), p2 = p0.sever ? p0.sever('tear') : cutPiece(shellOf(p0), V(Math.sign(h0.grab.x), 0, 0), h0.zone.x, 'tear');
      if (p2) { p0.held = -1; if (!p0.limb) p0.spring = 1; if (hold[k] !== h0) hold[k] = h0; h0.part = p2; p2.held = k; h0.rel = null; p2.node.updateWorldMatrix(true, false); h0.grab = p2.node.worldToLocal(gw); h0.zone = null; if (!p0.own) { sway.vx += rnd(-1, 1); sway.vz += rnd(-1, 1); } return p2; }
    }
    const p = tearOff(hold[k].part); hold[k].rel = null; return p;
  }
  /** A whole part comes off at its joint. */
  function tearOff(p) {
    emit({ t: 'rip', p: p.id }); p.remote = applying; if (p.kind === 'head') spineStart(p); scene.attach(p.node); p.node.visible = true; p.buried = false; p.tear = 0; p.on = false; p.stump.visible = p.cap.visible = gore; p.bleed = p.small ? 3 : 6; p.t = 0; if (p.lid) p.lid.visible = false;
    p.stump.updateWorldMatrix(true, false); const at = V().setFromMatrixPosition(p.stump.matrixWorld), out = V(0, 0, 1).transformDirection(p.stump.matrixWorld);
    spray(at, out, p.small ? 20 : lite ? 80 : 170, p.small ? 1.5 : 2.9, p.small ? .7 : 1.25, p.small ? .0042 : .0075); if (gore) { if (p.soak) soak(p.soak, p.stump.position, p.sr, p.small ? .06 : .12); if (p.kind !== 'eye' && p.kind !== 'organ') soak(p.skins[0], t1.copy(p.cap.position), p.sr * .95, .01); if (!gooFor(p)) gooStart(p); }
    if (p.onRip) p.onRip(true);
    if (!p.own) sway.vx += out.z * -.5 + rnd(-1, 1) * (p.small ? .2 : 1.2); if (!p.own) sway.vz += rnd(-1, 1) * (p.small ? .2 : 1.2);
    if (p.organ === 7) extra.spill(p.stump.parent, p.stump.position, V(0, -.3, -1).normalize(), .05, p); if (p.kind === 'organ') { sfx('rip', .5); sfx('wet', 1); sfx('goo', 1); return p; }
    sfx(p.kind === 'eye' ? 'pop' : p.small ? 'snap' : 'rip', p.small ? .8 : 1); if (p.kind !== 'eye') sfx('crunch', p.small ? .6 : 1); chip(at, out, p.small ? 4 : lite ? 12 : 26, p.small ? .7 : 1.6); if (!p.small) sfx('goo', 1); return p;
  }
  function drop(k, vel) { const h = hold[k]; if (!h) return; hold[k] = null; h.part.held = -1; if (!h.part.on) emit({ t: 'drop', p: h.part.id }); if (h.part === chain.p) chain.out = true; if (h.part.on) { flesh.slack(h.part, h); if (h.skin?.base) h.skin.sh.m.geometry.attributes.position.array.set(h.skin.base), h.skin.sh.m.geometry.attributes.position.needsUpdate = true; } if (h.part.on) { h.part.spring = 1; return; } h.part.v.copy(vel).clampLength(0, 11); h.part.w.set(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)); h.part.still = 0; sync(h.part); }
  const sync = p => { p.c = (p.c || V()).copy(p.com).multiplyScalar(p.k).applyQuaternion(p.node.quaternion).add(p.node.position); };

  let bodyAt = null;                                                        // what is left of him, as balls in the world, so loose pieces slide off instead of falling through
  const findBody = () => { bodyAt = null; if (!parts.some(p => !p.on && !p.void && p.still <= 25)) return; torso.updateWorldMatrix(true, false); bodyAt = body.col.map(([l, r]) => { const v = t1.copy(l).applyMatrix4(torso.matrixWorld); return new THREE.Vector4(v.x, v.y, v.z, r * K); }); };
  const follow = (p, dt) => { if (!p.to) return; const k = 1 - exp(-20 * dt); p.node.position.lerp(p.to.p, k); p.node.quaternion.slerp(p.to.q, k); sync(p); };   // somebody else is moving this one
  function tumble(p, dt) {
    if (!p.c) sync(p);
    if (p.still > 25) return; const n = 2, h = dt / n; let hit = false;
    for (let i = 0; i < n; i++) {
      p.v.y -= 9.8 * h; p.c.addScaledVector(p.v, h); const a = p.w.length() * h; if (a > 1e-5) p.node.quaternion.premultiply(q1.setFromAxisAngle(t1.copy(p.w).normalize(), a)).normalize();
      for (const [l, r] of p.col) {
        const rw = t1.copy(l).sub(p.com).multiplyScalar(p.k).applyQuaternion(p.node.quaternion), w = t2.copy(rw).add(p.c); let d = sdf(w.x, w.y, w.z) - r * p.k, onHim = false; if (bodyAt && p.kind !== 'tool') for (const b of bodyAt) { const e = hypot(w.x - b.x, w.y - b.y, w.z - b.z) - b.w - r * p.k * .9; if (e < d) { d = e; onHim = b; } } if (d >= 0) continue; if (onHim) { d = max(d, -.012); n1.set(w.x - onHim.x, w.y - onHim.y, w.z - onHim.z).normalize(); } else normal(w, n1); hit = true;
        p.c.addScaledVector(n1, -d * .8); const u = V().crossVectors(p.w, rw).add(p.v), un = u.dot(n1); if (un >= 0) continue;
        if (un < -1.4) { sfx(p.kind === 'tool' ? 'clink' : 'wet', min(1, -un * .16) * (p.small ? .6 : 1)); if (gore && !onHim && p.kind !== 'tool' && p.bleed > -20) splat(w.addScaledVector(n1, d), n1, p.small ? .05 : rnd(.09, .18)); }
        const imp = (dir, j) => { p.v.addScaledVector(dir, j); p.w.addScaledVector(V().crossVectors(rw, dir), j / p.I); }, arm = dir => 1 + V().crossVectors(rw, dir).lengthSq() / p.I;
        const jn = -(1 + (un < -1 ? .22 : 0)) * un / arm(n1), ut = u.addScaledVector(n1, -un), l2 = ut.length(); imp(n1, jn); if (l2 > 1e-4) { ut.divideScalar(l2); imp(ut, -min((onHim ? .12 : .75) * jn, l2 / arm(ut))); }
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
    flesh.skins(dt, hands);
    for (let k = 0; k < 2; k++) {
      const h = hold[k]; if (!h || h.skin) continue; const p = h.part, hand = hands[k]; h.t += dt; if (p.kind === 'torso' && p.on) { hold[k] = null; p.held = -1; continue; }
      if (p.on) {
        restOf(p, m1); const rest = t1.copy(h.grab).applyMatrix4(m1), pull = t2.subVectors(hand.p, rest), d = h.tug = pull.length();
        if (h.armed === undefined) h.armed = false; if (d < p.need * .55 || h.t > .28) h.armed = true;           // a hand still on its way in is not a pull
        const joint = h.zone?.x || p.sever, hard = d / p.need; h.tear ??= p.tear || 0;                  // it gives way a bit at a time, and stays torn if you let go
        if (h.armed && hard > .45) { const was = h.tear * 8 | 0; h.tear = p.tear = min(1, h.tear + dt * (p.kind === 'organ' ? 2.6 : p.small ? 2.3 : 1.05) * min(1.7, (hard - .45) / .55)); if ((h.tear * 8 | 0) > was && !p.small) { flesh.strain(p, h.tear, h.zone?.x); emit({ t: 'strain', p: p.id, v: +h.tear.toFixed(3), z: h.zone?.x || 0 }); sfx('crunch', .35 + h.tear * .5); if (random() < .5) sfx('snap', .5); const at = worldOf(p, joint && !p.sever ? t3.set(h.zone.x * p.out, 0, 0) : p.cap.position, V()); spray(at, t3.copy(pull).normalize().negate().clone(), 6 + h.tear * 22, 1.1, .9, .0052); chip(at, UP, 2 + h.tear * 4 | 0, 1); } }
        if (h.tear >= 1) { rip(k); h.ripped = true; }
        else {
          if (h.tear > .1 && p.loosen && !p.open) { flesh.slack(p, h); p.loosen(); }
          const give = min(d, p.need * 1.3) * (p.small ? .5 : p.sever ? .1 + .2 * h.tear : joint ? .06 : .16 + .42 * h.tear); if (joint && !p.sever) { const e = V().copy(pull).normalize().multiplyScalar(min(d, p.need * 1.3) * (.12 + .5 * h.tear)); h.pull = e.applyQuaternion(q1.setFromRotationMatrix(m2.extractRotation(m1)).invert()).divideScalar(K); } m1.decompose(p.node.position, p.node.quaternion, t3); p.node.position.addScaledVector(pull.normalize(), give);
          const tilt = min(.5, d / p.need * .3); p.node.quaternion.premultiply(q1.setFromAxisAngle(t3.crossVectors(V().copy(p.dir).transformDirection(p.parent.matrixWorld), pull).normalize(), t3.lengthSq() > .1 ? tilt : 0));
          p.parent.updateWorldMatrix(true, false); m2.compose(p.node.position, p.node.quaternion, one).premultiply(m1.copy(p.parent.matrixWorld).invert()); m2.decompose(p.node.position, p.node.quaternion, t3);
          const f = d / p.need, inv = V().copy(pull).applyQuaternion(q1.copy(root.quaternion).invert()); if (!p.own) { sway.vx += inv.z * f * (p.small ? 1.5 : 9) * dt; sway.vz -= inv.x * f * (p.small ? 1.5 : 9) * dt; }
          flesh.stretch(p, h); p.stump.visible = p.cap.visible = gore && d > .02 && !joint; if ((h.creak -= dt) < 0 && f > .25) { h.creak = .16 - f * .08; sfx('stretch', f * (p.small ? .4 : 1)); if (f > .6) sfx('crunch', f * (p.small ? .2 : .4)); if (f > .5 && !joint) { p.cap.getWorldPosition(t3); spray(t3.clone(), V(0, -1, 0), p.small ? 1 : 5, .4, .5, p.small ? .003 : .0055); } }
          if (gore && d > .03 && h.armed && !joint && (p.small || h.tear > .3) && !gooFor(p)) { gooStart(p); if (!p.small) sfx('goo', .8); }
        }
      }
      if (!p.on) {                                                         // torn free, or picked up: ride along with the hand
        if (!h.rel && p.pen) { h.rel = p.pen; h.ease = 0; h.from = p.node.position.clone(); h.fromQ = p.node.quaternion.clone(); } if (!h.rel && p.kind === 'tool') { h.rel = p.handle ? m2.clone().identity() : mode.free ? p.grip.clone().multiply(m2.makeRotationZ(k ? PI / 2 : -PI / 2)) : p.grip; h.ease = 0;   /* in a real fist the edge faces down, away from the thumb */ h.from = p === razor ? null : p.node.position.clone(); } if (!h.rel) { m2.compose(hand.p, hand.q, one).invert(); h.rel = new THREE.Matrix4().compose(p.node.position, p.node.quaternion, one).premultiply(m2); h.ease = 0; }
        h.ease = min(1, h.ease + dt * 6); m2.compose(hand.p, hand.q, one).multiply(h.rel); m2.decompose(p.node.position, p.node.quaternion, t3);
        if (p.pen) { p.node.position.lerpVectors(h.from, t1.copy(p.node.position), h.ease); p.node.quaternion.copy(q1.copy(h.fromQ).slerp(p.node.quaternion, h.ease)); sync(p); continue; }
        if (p.handle) { p.node.quaternion.copy(kit.aimAt?.(k) || hand.q).multiply(q1.setFromAxisAngle(t1.set(1, 0, 0), p.kick * (p.small2 || .22))); p.node.position.copy(hand.p).sub(t1.copy(p.handle).applyQuaternion(p.node.quaternion)).add(t1.set(0, 0, p.kick * .05).applyQuaternion(p.node.quaternion)); } if (p.kind === 'tool') { if (h.from) { p.node.position.lerpVectors(h.from, t1.copy(p.node.position), h.ease); } sync(p); continue; } const at = t1.copy(h.grab).multiplyScalar(p.k).applyQuaternion(p.node.quaternion).add(p.node.position); p.node.position.addScaledVector(t2.subVectors(hand.p, at), h.ease); sync(p);
      }
    }
    razor.open += ((razor.held >= 0 ? 1 : 0) - razor.open) * min(1, dt * (razor.held >= 0 ? 16 : 5)); pivot.rotation.x = (1 - razor.open) * PI * .985; for (const T of tools) if (T.held < 0 && !T.void) T.remote ? follow(T, dt) : tumble(T, dt);
    const stroke = max(shave(dt, razor), shave(dt, extra.scalpel), work(dt), extra.step(dt), flesh.step(dt, hands, mode.free)); guns.step(dt); for (const g of goo) { if (g.on && g.part.on && g.part.held < 0) g.stop(); if (g.on) g.update(dt, clock, gooBurst, kit.eye ? kit.eye.distanceTo(g.part.node.position) : 0); }
    for (const p of parts) {
      if (p.on && p.held < 0 && p.spring > 0) { p.spring = max(0, p.spring - dt * 5); p.node.position.lerp(p.home, .35); p.node.quaternion.slerp(p.homeQ, .35); if (!p.spring) { p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); p.stump.visible = p.cap.visible = false; } }
      if (p.on || p.void) continue; if (p.held < 0) p.remote ? follow(p, dt) : tumble(p, dt);
      p.t += dt; if ((p.bleed -= dt) > 0 && gore) {                        // pulses that weaken, plus drips from the torn piece
        const beat = max(0, sin(p.t * 8.5)) ** 3, f = min(1, p.bleed / (p.small ? 3 : 6)); p.stump.updateWorldMatrix(true, false); const at = V().setFromMatrixPosition(p.stump.matrixWorld), out = V(0, 0, 1).transformDirection(p.stump.matrixWorld);
        if (random() < dt * 60 * beat * f) spray(at, out, p.small ? 1 : p.kind === 'head' || p.skull ? 15 : 8, (p.small ? .7 : p.kind === 'head' ? 3.1 : 2.2) * f + .2, .2, p.small ? .003 : .006);
        if (random() < dt * (p.small ? 5 : 16) * f) { p.cap.getWorldPosition(t1); spray(t1.clone(), V(0, -1, 0), 1, .2, .12, p.small ? .0035 : .0055); }
        if ((p.run = (p.run || 0) + dt) > .22) { p.run = 0; const g = 1 - f; if (p.soak) soak(p.soak, p.stump.position, p.sr * (1 + g * .25), (p.run2 || (p.small ? .15 : .8)) * g); if (!p.small) pool.to = min(1.1, pool.to + .04); }
      }
    }
    spineStep(dt, true); findBody();
    flyBits(dt);
    Q.forEach((k, i) => { if (k.live) { k.v.y -= 7 * dt; k.v.multiplyScalar(exp(-1.2 * dt)); k.p.addScaledVector(k.v, dt); const a = k.w.length() * dt; if (a) k.q.premultiply(q1.setFromAxisAngle(t1.copy(k.w).normalize(), a)); const d = sdf(k.p.x, k.p.y, k.p.z) - .014; if (d < 0) { normal(k.p, n1); k.p.addScaledVector(n1, -d); if (n1.y > .5) k.live = false; else k.v.addScaledVector(n1, max(0, -k.v.dot(n1))); } } m1.compose(k.p, k.q, t1.setScalar(k.s)); curls.setMatrixAt(i, m1); }); curls.instanceMatrix.needsUpdate = true;
    pool.r += (pool.to - pool.r) * dt * .5; pool.m.visible = gore && pool.r > .02; pool.m.scale.setScalar(max(.001, pool.r));
    D.forEach((b, i) => {
      if (b.r > 0) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const d = b.p.y < -50 ? 1 : sdf(b.p.x, b.p.y, b.p.z); if (d < .004) { normal(b.p, n1); if (random() < .12) sfx('drip', .25); if (random() < .75 && material(b.p) !== 'dummy') splat(b.p.addScaledVector(n1, -d), n1, b.r * rnd(4, 11)); b.r = 0; } }
      const v = b.v.length(), s = b.r; m1.compose(b.p, q1.setFromUnitVectors(Z, v > .01 ? t1.copy(b.v).divideScalar(v) : Z), t2.set(s, s, s * (1 + min(3.5, v * .9)))); drops.setMatrixAt(i, m1);
    }); drops.instanceMatrix.needsUpdate = true;
    S.forEach((s, i) => { if (s.r !== s.to) { s.r += (s.to - s.r) * min(1, dt * 9); if (abs(s.to - s.r) < .0005) s.r = s.to; } m1.compose(s.p, s.q, t1.set(s.r, s.r, s.r)); splats.setMatrixAt(i, m1); }); splats.instanceMatrix.needsUpdate = true; return stroke;
  }
  /* ---------- cutting and tearing anywhere ---------- */
  const A_ = V(0, CUT.y, .05), body = { id: 'torso', name: 'torso', kind: 'torso', label: 'body', node: torso, parent: root, skins: [torsoSkin], on: true, held: -1, k: K, pts: [], anchor: small(V(0, -.85, .03)), com: small(V(0, -.5, .05)), col: [[V(0, -.25, .05), .15], [V(0, -.41, .05), .21], [V(0, -.64, .03), .2], [V(.2, -.29, .05), .11], [V(-.2, -.29, .05), .11]].map(([v, r]) => [small(v), r * SMALL.r]), axis: UP };
  const bar = (a, b, r) => ({ a: V(...a), b: V(...b), r }); body.sk = [bar([0, -.1, .1], [0, -.5, .13], .034), bar([0, -.5, .13], [0, -.9, .1], .036), bar([.03, -.2, -.02], [.25, -.2, .03], .012), bar([-.03, -.2, -.02], [-.25, -.2, .03], .012), bar([0, -.25, -.11], [0, -.46, -.115], .018)];
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { let q = null; for (let j = 0; j <= 8; j++) { const a = j / 8 * PI * .9, w = [s * sin(a) * (.17 + .03 * sin(i * .6)), -.22 - i * .052 - j * .007, .05 + cos(a) * .15]; if (q) body.sk.push(bar(q, w, .0105)); q = w; } }
  for (const b of body.sk) { small(b.a); small(b.b); b.r *= SMALL.r; }
  head.anchor = A_; head.axis = UP; head.skull = true; head.sk = [bar([0, -.3, .07], [0, -.04, .06], .03)];
  for (const p of parts) { if (p.kind === 'arm') { const s = p.name === 'armL' ? -1 : 1; p.axis = V(1, 0, 0); p.sk = [bar([s * .02, .005, 0], [s * .455, 0, 0], .029), bar([s * .47, .012, .027], [s * .94, .006, .024], .018), bar([s * .47, -.008, -.027], [s * .94, .004, -.022], .0165), ...[-1, 0, 1].map(i => bar([s * .95, .01, i * .045], [s * KNUCKLE, .012, i * .072], .0115))]; } else if (p.kind === 'finger') { p.axis = UP; p.sk = [bar([0, -.01, 0], [0, .12, 0], .0115)]; } p.anchor ||= V(); }
  const plain = new THREE.MeshStandardMaterial({ color: '#b98a72', roughness: .9, side: THREE.DoubleSide }), caps = [], KIND = p => p.skull ? 2 : p.kind === 'torso' || p.torso ? 3 : 1;
  const flat = (n, d, r) => b => { const x = n.dot(b.a) - d, y = n.dot(b.b) - d; return x * y < 0 || min(abs(x), abs(y)) < b.r + r; };
  /** Close a rim: a face that shows the inside of the body there, plus splinters and strings if it was torn. Lives in the part's own space. */
  function dress(host, L, n, p, how, fs) {
    const tear = how === 'tear', F = fillRim(L, n, tear ? 1 : how === 'saw' ? .12 : 0, (x, y, z) => -fs(x, y, z)); if (!F) return null; const { g, c: mid, r } = F, d = n.dot(mid), iq = new THREE.Quaternion().setFromUnitVectors(Z, n);
    const mat = setInside(insideMaterial(gore1), KIND(p), p.axis, p.sk || [], flat(n, d, .03), p.orgs), face = new THREE.Mesh(g, gore ? mat : plain), G = new THREE.Group(), extra = new THREE.Group(); face.name = 'Inside'; face.receiveShadow = true; face.userData = { solid: true, mat, n: n.clone(), d }; host.add(face, G); G.position.copy(mid); G.quaternion.copy(iq); G.add(extra); extra.visible = gore; iq.invert();
    const put = (o, at, z = 0) => { o.position.copy(at).sub(mid).applyQuaternion(iq); o.position.z += z; o.castShadow = true; extra.add(o); return o; };
    if (tear) {
      for (const s of p.sk || []) { const a = n.dot(s.a) - d, b = n.dot(s.b) - d; if (a > 0 === b > 0) continue; const at = s.a.clone().lerp(s.b, a / (a - b)); if (fs(at.x, at.y, at.z) > -.004) continue; put(snapped(s.r * .97, rnd(.9, 1.9) * s.r + .012, 1.3), at, -.009); for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.ConeGeometry(s.r * .2, s.r * rnd(1.2, 2.4), 4).rotateX(PI / 2), bonePlain); put(q, at, s.r * .7); q.position.x += rnd(-1, 1) * s.r * 1.3; q.position.y += rnd(-1, 1) * s.r * 1.3; q.rotation.set(rnd(-.5, .5), rnd(-.5, .5), 0); } }
      for (let i = r < .05 ? 6 : 15; i--;) { const at = L[random() * L.length | 0].clone().lerp(mid, rnd(.08, .8)).sub(mid).applyQuaternion(iq); at.z -= .004; extra.add(cord(at, r * rnd(.35, 1.25), r * rnd(.018, .05), pick([gut, gut, sinew, fatty]))); }
    }
    const C = { G, face, extra, r, mid, host }; caps.push(C); return C;
  }
  const fatty = new THREE.MeshStandardMaterial({ color: '#d8a24c', roughness: .28 });
  /** Cut everything that hangs on a piece along with it: old cut faces, wounds, eyes, brows. Returns the rims of the solid ones. */
  function splitKids(p, src, host, m, m2, side, n, d) {
    const of = o => side(o.x, o.y, o.z) > 0, rims = [], gap = v => n.dot(v) - d, bs = new THREE.Sphere(), L = new THREE.Matrix4(), q = V();
    const meshCut = (c, M) => { const r = splitGeo(c.geometry, (x, y, z) => { q.set(x, y, z).applyMatrix4(M); return side(q.x, q.y, q.z); }); if (!r) return null; const mk = g => { const o = new THREE.Mesh(g, c.material); o.name = c.name; o.position.copy(c.position); o.quaternion.copy(c.quaternion); o.scale.copy(c.scale); o.castShadow = c.castShadow; o.receiveShadow = c.receiveShadow; o.userData = { ...c.userData }; return o; }; return { a: mk(r.near), b: mk(r.far), chains: r.chains }; };
    const where = (c, M) => { if (!c.geometry) return 0; if (!c.geometry.boundingSphere) c.geometry.computeBoundingSphere(); bs.copy(c.geometry.boundingSphere).applyMatrix4(M); const g = gap(bs.center); return g > bs.radius ? 1 : g < -bs.radius ? -1 : 0; };
    for (const c of [...src.children]) {
      if (c === m || c === m2 || c === host || c.isBone) continue; c.updateMatrix(); const cap0 = caps.find(x => x.face === c);
      if (c.isMesh) {
        const w = where(c, c.matrix); if (w > 0) { host.add(c); if (cap0) cap0.host = host; } else if (!w) { const r = meshCut(c, c.matrix); if (!r) { if (of(c.position)) host.add(c); continue; } src.remove(c); src.add(r.a); host.add(r.b); if (c.userData.solid) { rims.push(...r.chains); c.geometry.dispose(); if (cap0) { cap0.face = r.a; caps.push({ G: new THREE.Group(), face: r.b, extra: new THREE.Group(), r: cap0.r, mid: cap0.mid, host }); } else { caps.push({ G: new THREE.Group(), face: r.a, extra: new THREE.Group(), r: .03, mid: V(), host: src }, { G: new THREE.Group(), face: r.b, extra: new THREE.Group(), r: .03, mid: V(), host }); } } } continue;
      }
      const C = caps.find(x => x.G === c); if (C) { const s = of(c.position); if (s) host.add(c); for (const e of [...C.extra.children]) { L.multiplyMatrices(c.matrix, (e.updateMatrix(), e.matrix)); const w = where(e, L); if (!w || w > 0 !== s) { C.extra.remove(e); e.traverse(x => x.geometry?.dispose()); } } continue; }
      const eye = parts.find(x => x.node === c && x.kind === 'eye' && x.on); if (eye && abs(gap(c.position)) < .057) { const A = new THREE.Group(), B = new THREE.Group(); for (const o of [A, B]) { o.position.copy(c.position); o.quaternion.copy(c.quaternion); } for (const k of c.children) { if (!k.isMesh) continue; k.updateMatrix(); L.multiplyMatrices(c.matrix, k.matrix); const w = where(k, L), r = w ? null : meshCut(k, L); if (r) { A.add(r.a); B.add(r.b); } else (w > 0 || (!w && of(c.position)) ? B : A).add(k.clone()); } src.remove(c); src.add(A); host.add(B); eye.on = false; eye.void = true; eye.bleed = -99; continue; }
      const open = c === p.cap && c.visible; if (open) {                    // an old torn wound: both halves keep their share
        const B = new THREE.Group(), A = new THREE.Group(); for (const o of [A, B]) { o.position.copy(c.position); o.quaternion.copy(c.quaternion); } for (const k of c.children) { k.updateMatrix(); L.multiplyMatrices(c.matrix, k.matrix); const w = where(k, L), r = w || !k.isMesh ? null : (k.geometry.boundingSphere.radius > .05 ? meshCut(k, L) : null); if (r) { A.add(r.a); B.add(r.b); } else if (w) (w > 0 ? B : A).add(k.clone()); } src.remove(c); src.add(A); host.add(B); p.cap = of(c.position) ? B : A; continue;
      }
      if (of(c.position)) host.add(c); if (c.visible && abs(gap(c.position)) < .05 && parts.some(x => x.stump === c)) c.visible = false;
    } return rims;
  }
  const bonePlain = new THREE.MeshStandardMaterial({ color: '#e9dbb8', roughness: .4, side: THREE.DoubleSide }), shellOf = p => shells.find(s => s.p === p);
  const mean = g => { const a = g.attributes.position, v = V(); for (let i = 0; i < a.count; i++) { v.x += a.getX(i); v.y += a.getY(i); v.z += a.getZ(i); } return v.divideScalar(a.count); };
  /** Split a piece along the plane n.p = d (in its own space). The far side comes loose and is returned. how: tear, saw or chop. */
  function cutPiece(sh, n, d, how, fixed) {
    const p = sh?.p, m = sh?.m; if (!p || parts.reduce((n, q) => n + (q.dyn ? 1 : 0), 0) > (lite ? 70 : 120)) return null; n = n.clone();
    const src = m.parent, S = p.bake ? p.node.scale.clone() : src !== p.node ? src.scale.clone() : null, un = v => S && !p.bake ? v.clone().divide(S) : v;
    let flip; if (fixed) flip = false; else if (p.on || (p.held >= 0 && hold[p.held])) flip = n.dot(p.on ? p.anchor : un(hold[p.held].grab)) - d > 0; else { const a = m.geometry.attributes.position; let c = 0; for (let i = 0; i < a.count; i++) if (a.getX(i) * n.x + a.getY(i) * n.y + a.getZ(i) * n.z > d) c++; flip = c > a.count / 2; } if (flip) { n.negate(); d = -d; }
    const amp = how === 'tear' ? .013 : how === 'saw' ? .0022 : .0008, e1 = V(1, 0, 0); if (abs(n.x) > .8) e1.set(0, 1, 0); e1.cross(n).normalize(); const e2 = V().crossVectors(n, e1), ph = fixed ? fixed.ph : random() * 9, side = (x, y, z) => { const a = x * e1.x + y * e1.y + z * e1.z, b = x * e2.x + y * e2.y + z * e2.z; return n.x * x + n.y * y + n.z * z - d + amp * (sin(a * 95 + ph) * sin(b * 80 + ph) * .6 + sin(a * 210 + b * 130 + ph) * .5); };
    const cut = splitGeo(m.geometry, side); if (!cut || cut.near.index.count < 36 || cut.far.index.count < 36) return null; const of = o => side(o.x, o.y, o.z) > 0, f0 = sh.f, fs = sh.fs || sh.f0 || f0;
    const node = new THREE.Group(); node.name = p.name + '_cut'; src.updateWorldMatrix(true, false); src.matrixWorld.decompose(node.position, node.quaternion, node.scale); scene.add(node); let host = node; if (S) { node.scale.setScalar(1); host = new THREE.Group(); host.scale.copy(S); node.add(host); }
    const mk = v => S ? v.clone().multiply(S) : v.clone(), kept = orig.get(p); if (!kept?.geo.includes(m.geometry)) m.geometry.dispose(); m.geometry = cut.near; const m2 = new THREE.Mesh(cut.far, m.material); m2.castShadow = m2.receiveShadow = true; m2.frustumCulled = false; host.add(m2);
    const id = fixed ? fixed.id : (D0.tag || '') + ++made; emit({ t: 'cut', p: p.id, n: n.toArray(), d, how, ph, id });
    const p2 = { id, name: p.name + '+', kind: 'chunk', label: p.kind === 'limb' ? 'arm' : p.label, node, parent: src, on: false, dyn: true, own: p.own, remote: applying, skins: [m2], held: -1, v: V(), w: V(), still: 0, t: 0, k: S ? 1 : node.scale.x, sk: p.sk, skull: p.skull, torso: p.kind === 'torso' || p.torso, orgs: p.orgs, axis: p.axis, need: .3, rad: .17, aim: .1, soak: m, run2: .25 };
    const rims = splitKids(p, src, host, m, m2, side, n, d); if (src !== p.node) for (const c of [...p.node.children]) if (c !== src && of(un(c.position))) node.add(c);
    for (const q of parts) { if (q.parent === src && q.home && of(q.home)) q.parent = host; if (q.soak === m && q.stump?.parent === host) q.soak = m2; } for (const t of trims) if (t.m === m && of(t.o.position)) t.m = m2;
    const L = joinLoops([...cut.chains, ...rims]).sort((a, b) => b.length - a.length), back = n.clone().negate(), mk1 = (h, w) => L.map(l => dress(h, l, w, p, how, fs)).filter(Boolean).sort((a, b) => b.r - a.r), N1 = mk1(src, n), N2 = mk1(host, back); if (!N1.length) { const e = { G: new THREE.Group(), r: .02 }; e.G.position.copy(mean(cut.far)); src.add(e.G); N1.push(e); } if (!N2.length) { const e = { G: new THREE.Group(), r: .02 }; host.add(e.G); N2.push(e); } const r = N1[0].r, tornR = min(.055, .02 + r * .35), big = r * p.node.scale.x > .045; p2.stump = N1[0].G; p2.cap = N2[0].G; p2.small = !big; p2.wr = r; p2.sr = r * .92 + .008; p2.bleed = big ? 6 : 3;
    { const a = N1[0].G, b = N2[0].G, loc = (G, v) => v.clone().sub(G.position).applyQuaternion(G.quaternion.clone().invert()); if (L[0]?.length > 8 && L[0][0].isVector3) { a.userData.rim = L[0].map(v => loc(a, v)); b.userData.rim = L[0].map(v => loc(b, v)); } }
    sh.f = (x, y, z) => max(f0(x, y, z), side(x, y, z)); sh.kerfs = sh.kerfs.filter(k => !k.done && !of(k.mid)); shells.push({ m: m2, f: (x, y, z) => max(f0(x, y, z), -side(x, y, z)), fs, lo: sh.lo, hi: sh.hi, p: p2, dyn: true, kerfs: [] }); p2.host = host;
    const com = mean(cut.far); p2.com = mk(com); p2.col = balls(cut.far, S); p2.pts = p.pts.filter(v => of(un(v))).map(v => mk(un(v))); p2.pts.push(p2.com.clone(), ...p2.col.map(([l]) => l.clone())); cut.far.computeBoundingBox(); const size = cut.far.boundingBox.getSize(V()); p2.I = size.lengthSq() / 12 + .003;
    for (const q of parts) if (q.on && q.kind !== 'organ' && q.parent === host && q.node.parent === host) for (const [l, a] of q.col) p2.col.push([l.clone().applyQuaternion(q.homeQ).add(q.home), a]);
    p.pts = p.pts.filter(v => !of(un(v))); if (!p.on) { p.com = mk(mean(cut.near)); p.col = balls(cut.near, S); p.pts.push(p.com.clone(), ...p.col.map(([l]) => l.clone())); sync(p); } else { const left = p.col.filter(([l]) => !of(l)); if (left.length) p.col = left; }
    parts.push(p2); sync(p2); for (const j of [0, 1]) { const h = hold[j]; if (h && h.part === p && of(un(h.grab))) { h.part = p2; h.grab = mk(un(h.grab)); h.rel = null; h.zone = null; h.ripped = true; p2.held = j; p.held = -1; if (p.on && !p.limb) p.spring = 1; } }
    for (const q of [m, m2]) { const P = q.geometry.attributes.position, B = q.geometry.attributes.aB; for (let i = 0; i < P.count; i++) { const k = 1.12 - abs(n.x * P.getX(i) + n.y * P.getY(i) + n.z * P.getZ(i) - d) / (tornR * (how === 'tear' ? 1.15 : .7)); if (k > B.getX(i)) B.setX(i, k); } B.needsUpdate = true; } p.follow?.(node, p2);
    p2.stump.updateWorldMatrix(true, false); const at = V().setFromMatrixPosition(p2.stump.matrixWorld), out = V(0, 0, 1).transformDirection(p2.stump.matrixWorld); p2.v.copy(out).multiplyScalar(.45); p2.w.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (KIND(p) === 3 && r > .085) { const a = random() * 7; p2.v.x += cos(a) * 1.5; p2.v.z += sin(a) * 1.5; p2.w.set(sin(a) * 2.6, 0, -cos(a) * 2.6); }
    spray(at, out, big ? (lite ? 70 : 150) : 24, big ? 2.5 : 1.3, big ? 1.1 : .6, big ? .007 : .0042); chip(at, out, big ? (lite ? 12 : 28) : 5, 1.5); if (gore) gooStart(p2);
    sfx(how === 'tear' ? 'rip' : 'chop', big ? 1 : .6); sfx('crunch', 1); if (big) sfx('goo', .9); extra?.gibs(at, out, big ? (how === 'tear' ? 5 : 3) : 1, 1.6, p.skull && big ? 2 : 0);
    if (KIND(p) === 3 && r > .09 && abs(n.y) > .5 && N1[0].mid?.y < -.39 && extra) { const s = rnd(-.5, .5); extra.spill(src, N1[0].mid.clone().addScaledVector(n, -.004).add(V(s * r * .5, 0, -r * .74)), V(s, n.y * .4, -1).normalize(), r); } if (p.orgs) flesh.onCut(src, host, n, d); return p2;
  }
  const zoneOf = (p, l) => { if (p.kind !== 'arm') return null; const x = abs(l.x); return x > .95 ? { x: .93, label: 'hand' } : x > .5 ? { x: .47, label: 'forearm' } : { x: 0, label: 'whole arm' }; };

  /* everything goes back the way it was sculpted */
  const orig = new Map(), remember = p => orig.set(p, { own: p.own, parent: p.parent, soak: p.soak, kids: [...p.node.children], geo: p.skins.map(m => m.geometry), cap: p.cap, pts: p.pts, col: p.col, com: p.com }), trim0 = trims.map(t => t.m);
  function restore(mine) {
    for (const [p, o] of orig) { if (mine && o.own !== mine) continue; p.parent = o.parent; p.soak = o.soak; p.pts = o.pts; p.col = o.col; p.com = o.com; p.skins.forEach((m, i) => { if (m.geometry !== o.geo[i]) { m.geometry.dispose(); m.geometry = o.geo[i]; } }); p.cap = o.cap; if (p.void) { p.void = false; p.on = false; } for (const c of [...p.node.children]) if (!o.kids.includes(c)) p.node.remove(c); for (const c of o.kids) p.node.add(c); }
    for (let i = parts.length; i--;) { const p = parts[i]; if (!p.dyn || (mine && p.own !== mine)) continue; for (const j of [0, 1]) if (hold[j]?.part === p) hold[j] = null; for (const g of goo) if (g.part === p) g.stop(); scene.remove(p.node); for (const m of p.skins) m.geometry.dispose(); parts.splice(i, 1); }
    for (let i = shells.length; i--;) { const s = shells[i]; if (s.dyn) { if (!parts.includes(s.p)) shells.splice(i, 1); } else if (mine && s.p.own !== mine) continue; else { s.f = s.f0; s.kerfs = []; if (!mine && s.side === undefined) tint(s.m); } } if (!mine) { trims.forEach((t, i) => { t.m = trim0[i]; }); }
    for (let i = caps.length; i--;) { let g = caps[i].G; while (g.parent) g = g.parent; if (g !== scene) { caps[i].G.traverse(x => x.geometry?.dispose()); caps.splice(i, 1); } } for (const T of tools) T.cut = T.plan = null; for (const s of shells) { if (mine && s.p?.own !== mine) continue; s.holes = s.open = null; if (s.p) s.p.dmg = 0; } for (const p of parts) p.tear = 0; 
  }

  /* chips of bone and scraps of meat */
  const NBIT = lite ? 60 : 140, bitMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .3, flatShading: true }), NBIT), bits = Array.from({ length: NBIT }, () => ({ p: V(0, -99, 0), v: V(), q: new THREE.Quaternion(), w: V(), s: 0, a: V(1, 1, 1), live: false })); let bi = 0; bitMesh.frustumCulled = false; bitMesh.castShadow = true; for (let i = 0; i < NBIT; i++) bitMesh.setColorAt(i, c.set('#8d1214')); scene.add(bitMesh);
  function chip(at, out, n, speed) { if (!gore) return; for (let i = 0; i < n; i++) { const b = bits[bi = (bi + 1) % NBIT], bn = random() < .42; b.p.copy(at).add(t1.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(.025)); b.v.copy(out).multiplyScalar(speed * rnd(.2, 1)).add(t1.set(rnd(-1, 1), rnd(-.3, 1.3), rnd(-1, 1)).multiplyScalar(speed * .55)); b.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); b.s = bn ? rnd(.004, .0095) : rnd(.005, .013); if (bn) b.a.set(.45, rnd(1.2, 2.6), .5); else b.a.set(rnd(.7, 1.2), rnd(.5, .9), rnd(.7, 1.2)); b.live = true; bitMesh.setColorAt(bi, c.set(bn ? pick(['#efe2c0', '#d9c49a', '#e4c9ae']) : pick(['#8d1214', '#6d080c', '#a8302b', '#d08f55']))); } bitMesh.instanceColor.needsUpdate = true; }
  function flyBits(dt) { bits.forEach((b, i) => { if (b.live) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const a = b.w.length() * dt; if (a) b.q.premultiply(q1.setFromAxisAngle(t1.copy(b.w).normalize(), a)); const d = sdf(b.p.x, b.p.y, b.p.z) - b.s * .6; if (d < 0) { normal(b.p, n1); b.p.addScaledVector(n1, -d); const vn = b.v.dot(n1); if (vn < -.8) { b.v.addScaledVector(n1, -vn * 1.3).multiplyScalar(.5); b.w.multiplyScalar(.5); } else b.live = false; } } m1.compose(b.p, b.q, t1.copy(b.a).multiplyScalar(b.s)); bitMesh.setMatrixAt(i, m1); }); bitMesh.instanceMatrix.needsUpdate = true; }

  /* ---------- saw and knife ---------- */
  const D0 = { tag: '' }, mode = { free: false };                                             // free: real hands swing the blade (VR), so it bites whatever it meets
  const ax = V(), ay = V(), az = V(), mid0 = V(), at0 = V(), move = V(), M3 = new THREE.Matrix3(), E = Array.from({ length: 11 }, () => V());
  /** Begin (or reopen) a cut. N: across the blade, D: the way it bites, at: a point on the edge; all in world space. */
  function startCut(sh, N, D, at) {
    sh.m.updateWorldMatrix(true, false); M3.setFromMatrix4(sh.m.matrixWorld); const n = N.clone().applyMatrix3(M3.clone().transpose()).normalize(), dl = D.clone().applyMatrix3(M3.clone().invert()); dl.addScaledVector(n, -dl.dot(n)).normalize(); const a = sh.m.worldToLocal(at.clone()), d = n.dot(a);
    for (const k of sh.kerfs) if (!k.done && abs(k.n.dot(n)) > .9 && abs(k.n.dot(a) - k.d) < .03 && k.D.dot(dl) > .6) return k;
    const s = section(sh.m.geometry, n, d, dl); if (!s || s.hi - s.lo < .008) return null; const c = { sh, n, d, D: dl, lo: s.lo, hi: s.hi, mid: s.mid, depth: 0, shown: -1, done: false }; sh.kerfs.push(c); return c;
  }
  const worldCut = c => { c.sh.m.updateWorldMatrix(true, false); M3.setFromMatrix4(c.sh.m.matrixWorld); c.Dw = (c.Dw || V()).copy(c.D).applyMatrix3(M3); c.s = c.Dw.length(); c.Dw.divideScalar(c.s); c.Nw = (c.Nw || V()).copy(c.n).applyMatrix3(M3.clone().invert().transpose()).normalize(); return c; };
  function openKerf(c) {                                                     // show how far the cut has gone
    if (c.depth - c.shown < .006) return; c.shown = c.depth; emit({ t: 'kerf', p: c.sh.p.id, n: c.n.toArray(), d: c.d, D: c.D.toArray(), lo: c.lo, v: c.depth }); const g = c.sh.m.geometry, P = g.attributes.position, C = g.attributes.aCut, B = g.attributes.aB, w = .017;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = abs(c.n.x * x + c.n.y * y + c.n.z * z - c.d); if (q > .05) continue; const h = c.D.x * x + c.D.y * y + c.D.z * z - c.lo; if (h > c.depth + .012) continue; if (q < w) C.setX(i, max(C.getX(i), 1 - q / w * .35)); B.setX(i, max(B.getX(i), .95 - q * 11)); } C.needsUpdate = B.needsUpdate = true;
  }
  function work(dt) {
    let felt = 0; for (const T of [saw, knife, guns.chainsaw]) {
      T.fix = null; T.cool -= dt; if (T.held < 0) { T.cut = T.plan = null; T.was = T.seen = false; continue; }
      const M = T.node; M.updateWorldMatrix(true, false); ax.setFromMatrixColumn(M.matrixWorld, 0).normalize(); ay.setFromMatrixColumn(M.matrixWorld, 1).normalize(); az.setFromMatrixColumn(M.matrixWorld, 2).normalize(); const [y0, y1, a0, a1] = T.e; E.forEach((e, i) => e.set(0, y0 + (y1 - y0) * i / 10, -a0 - (a1 - a0) * i / 10).applyMatrix4(M.matrixWorld)); const mid = mid0.copy(E[5]);
      move.subVectors(mid, T.last); const stroke = T.motor ? dt * 1.25 : T.was ? min(.1, abs(move.dot(az))) : 0, down = T.was ? max(0, -move.dot(ay)) : 0; T.last.copy(mid); T.was = true; if (hold[T.held].ease < .9) continue;
      if (!T.cut && !T.plan && mode.free && stroke + down > .001) { let best = null, n0 = 0, at = null; for (const sh of shells) { if (!sh.p || sh.p.gone || sh.safe || sh.side === T.held || sh.p.held === T.held) continue; sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); let n = 0, h = null; for (let w = T.seen ? 0 : 3; w < 4 && !n; w++) for (let i = 0; i < 11; i++) { lp.copy(E[i]); if (w < 3) lp.lerpVectors(T.path[i], E[i], (w + 1) / 4); at0.copy(lp); lp.applyMatrix4(inv); if (lp.x < sh.lo[0] || lp.y < sh.lo[1] || lp.z < sh.lo[2] || lp.x > sh.hi[0] || lp.y > sh.hi[1] || lp.z > sh.hi[2]) continue; if (sh.f(lp.x, lp.y, lp.z) < .002) { n++; h ||= at0.clone(); } } if (n > n0) { n0 = n; best = sh; at = h; } } if (best) { T.cut = startCut(best, ax, V().copy(ay).negate(), at); if (T.cut) { T.hit = true; sfx(T === knife ? 'wet' : 'saw', .6); } } }
      T.path ||= E.map(() => V()); E.forEach((e, i) => T.path[i].copy(e)); T.seen = true;
      const c = T.cut; if (!c) continue; if (c.done || !shells.includes(c.sh)) { T.cut = null; continue; } worldCut(c); lp.copy(mid); c.sh.m.worldToLocal(lp); const front = c.D.dot(lp), off = c.n.dot(lp) - c.d;
      if (!T.plan && (abs(off) * c.s > .1 || abs(ax.dot(c.Nw)) < .6 || front < c.lo - .05 / c.s || lp.distanceTo(c.mid) * c.s > .48)) { T.cut = null; continue; }
      const press = front > c.lo + c.depth - .03 / c.s, v = down / dt, z = c.sh.m.localToWorld(c.mid.clone().addScaledVector(c.D, c.lo + c.depth - c.D.dot(c.mid))), was = c.depth;
      if (press) {
        c.depth += stroke * T.rate / c.s; T.heard += stroke;
        if (T === knife && v > 1 && T.cool < 0) { c.depth += min(.1, .02 + v * .022) / c.s; T.cool = .2; sfx('chop', min(1, .4 + v * .15)); spray(z, UP, lite ? 8 : 18, 1.3, .7, .005); chip(z, UP, 5, 1.1); felt = .1; }
        if (T.heard > .085) { T.heard = 0; sfx(T === saw ? 'saw' : T.motor ? 'wet' : 'shave', .9); if (T.motor) { spray(z, t1.copy(c.Dw).negate().clone(), lite ? 8 : 22, 2.4, 1, .0055); if (random() < .35) extra.gibs(z, t1.copy(c.Dw).negate().clone(), 1, 2); } if (random() < .5) sfx('crunch', .45); spray(z, t1.copy(c.Dw).negate().clone(), lite ? 3 : 7, .7, .5, .0045); chip(z, t1.copy(c.Dw).negate().clone(), 2, .8); }
        if (c.depth > was) { felt = max(felt, stroke); openKerf(c); }
      }
      // keep the blade in its groove, so you see and feel it bite
      const q = new THREE.Quaternion().setFromUnitVectors(ax, t1.copy(c.Nw).multiplyScalar(Math.sign(ax.dot(c.Nw)) || 1)), old = M.matrixWorld.clone(); M.quaternion.premultiply(q); M.position.sub(mid).applyQuaternion(q).add(mid).addScaledVector(c.Nw, -off * c.s * Math.sign(1)).addScaledVector(c.Dw, min(0, c.lo + c.depth + .004 - front) * c.s); M.updateMatrixWorld(true); T.fix = M.matrixWorld.clone().multiply(old.invert());
      if (c.depth >= (c.hi - c.lo) * .96) { c.done = true; T.cut = null; if (T.plan) T.plan.over = true; cutPiece(c.sh, c.n, c.d, T === knife ? 'chop' : 'saw'); if (!c.sh.p.own) { sway.vx += rnd(-.6, .6); sway.vz += rnd(-.6, .6); } felt = .1; }
    } return felt;
  }
  /** Mouse and touch: hold, and the hand saws or chops by itself where you first pointed. Returns false (nothing there), 'over', or true. */
  function toolPose(T, hit, from, look, roll, dt, outP, outQ) {
    if (T.e[3] && T.plan && (T.plan.over || !shells.includes(T.plan.cut.sh))) { T.plan = T.cut = null; return 'over'; }
    if (!T.e[3]) return extra.pose(T, hit, from, look, dt, outP, outQ, m2);
    if (!T.plan) {
      if (!hit) return false; const sh = hit.sh, N = sh.p.axis.clone().transformDirection(sh.m.matrixWorld), upright = abs(N.y) > .6, D = upright ? look.clone().setY(0).normalize() : V(0, -1, 0); if (upright) N.copy(UP); D.addScaledVector(N, -D.dot(N)).normalize(); N.applyAxisAngle(D, roll); const cut = startCut(sh, N, D, hit.p); if (!cut) return false; T.plan = { cut, t: 0 }; T.cut = null;
    }
    const P = T.plan, k = worldCut(P.cut); P.t += dt; const z = V().crossVectors(k.Nw, k.Dw), at = k.sh.m.localToWorld(k.mid.clone().addScaledVector(k.D, k.lo + k.depth - k.D.dot(k.mid))); if (z.dot(t1.subVectors(from, at)) < 0) z.negate(); const y = k.Dw.clone().negate(), x = V().crossVectors(y, z), [y0, y1, a0, a1] = T.e; m1.makeBasis(x, y, z); q1.setFromRotationMatrix(m1);
    if (T.motor) at.addScaledVector(z, sin(P.t * 41) * .003).addScaledVector(k.Dw, .012); else if (T === saw) at.addScaledVector(z, sin(P.t * 12) * .1).addScaledVector(k.Dw, .012); else { const u = P.t * 2.3 % 1; at.addScaledVector(k.Dw, .012 - .17 * (u < .6 ? sin(u / .6 * PI / 2) : max(0, 1 - (u - .6) / .16))); }
    if (!T.cut && T.was && T.last.distanceTo(at) < .2) T.cut = P.cut; const pos = at.sub(V(0, (y0 + y1) / 2, -(a0 + a1) / 2).applyQuaternion(q1)); m1.compose(pos, q1, one).multiply(m2.copy(T.grip).invert()); m1.decompose(outP, outQ, t3); return true;
  }
  /** Put parts back. mine: only the player's own fingers. */
  const mend = mine => { restore(mine); if (chain.on && (!mine || chain.p.own === mine)) { chain.on = false; bones.visible = tail.visible = false; } for (const p of parts) { if (mine && p.own !== mine) continue; p.remote = false; if (p.held >= 0 && hold[p.held]?.part === p) hold[p.held] = null; if (p.limb) { p.held = -1; p.spring = 0; p.onMend(); continue; } p.parent.add(p.node); p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); p.node.scale.setScalar(p.homeS || 1); p.onBack?.(); if (p.onRip) p.onRip(false); p.on = true; p.held = -1; p.bleed = 0; p.spring = 0; p.stump.visible = p.cap.visible = false; if (p.lid) p.lid.visible = true; } for (const g of goo) if (g.on && g.part.on) g.stop(); };
  function reset() {
    flesh.clear(); hold[0] = hold[1] = null; for (const b of bits) b.live = false, b.s = 0, b.p.y = -99; mend();
    for (const t of trims) t.o.visible = true; for (const g of goo) g.stop(); chain.on = false; bones.visible = tail.visible = false; for (const k of Q) { k.live = false; k.s = 0; k.p.y = -99; } razorHome();
    extra.clear(); flesh.clear(); guns.clear(); paint.forEach(clean); for (const b of D) { b.r = 0; b.p.y = -99; } for (const s of S) s.r = s.to = 0; pool.r = pool.to = 0;
  }
  function setFur(hex) {
    furC.set(hex); skinTone(furC, skinC); silverTone(furC, silC); for (const s of shells) if (s.side === undefined) tint(s.m); const l = furC.getHSL({}).l; looks.lidMat.color.copy(skinC).multiplyScalar(.86); looks.browMat.color.copy(furC).multiplyScalar(l > .7 ? .5 : .6);
    const a = curlGeo.attributes.color, half = a.count / 2; for (let i = 0; i < a.count; i++) { c.copy(i < half ? furC : c.set('#a3262a')); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true;
  }
  const bodies = [body]; let motorOn = null; const allTools = tools, eyeOut = (e, dir) => { const src = e.parent; e.on = false; scene.attach(e.node); e.stump.visible = e.cap.visible = gore; e.bleed = 3; e.t = 0; e.remote = applying; if (e.lid) e.lid.visible = false; src.updateWorldMatrix(true, false); e.v.copy(dir).transformDirection(src.matrixWorld).multiplyScalar(-1.6).add(V(rnd(-.6, .6), 1.2, rnd(-.6, .6))); e.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); e.still = 0; sync(e); sfx('pop', 1); emit({ t: 'pop', p: e.id, d: dir.toArray() }); };
  const extra = makeTools({ scene, lite, sfx, spray, splat, chip, shells, parts, caps, tool, hold, root, cutPiece, orig, steel, black, gore1, plain, addStump, emit, sway, KIND, gore: () => gore, popOut: eyeOut, balls: () => { torso.updateWorldMatrix(true, false); return body.col.map(([l, r]) => { const v = t1.copy(l).applyMatrix4(torso.matrixWorld); return new THREE.Vector4(v.x, v.y, v.z, r * K * .97); }); }, motor: (v, r) => motorOn?.(v, r), shove: (...a) => shove(...a), loud }); tools.push(...extra.tools);
  /** A knock: he sways, and a friend is pushed back. */
  function shove(p, o, w) { if (typeof p.own === 'string') return void (applying || kit.friendHit?.(o, w, p.kind === 'head', p.own)); if (p.own) return; sway.vx -= o.z * w * 1.6; sway.vz += o.x * w * 1.6; }
  const flesh = makeFlesh({ scene, lite, sfx, spray, chip, shells, parts, caps, hold, gore1, plain, emit, KIND, gore: () => gore, cutPiece, tearOff: p => tearOff(p), soak, sync, cord, shellOf, kept: g => [...orig.values()].some(o => o.geo.includes(g)), remember, newId: () => (D0.tag || '') + ++made, applying: () => applying, goo: p => { if (gore) gooStart(p); }, extra: () => extra, shove });
  const guns = makeGuns({ scene, lite, sfx, spray, chip, shells, parts, hold, tool, steel, black, addStump, emit, flesh, extra, KIND, cutPiece, tearOff: p => tearOff(p), sync, shove, surface, motor: (v, r, n) => motorOn?.(v, r, n), dust: (...a) => kit.dust?.(...a), loud, ear: p => kit.ear?.(p), spare: sh => kit.spare?.(sh), warHit: (...a) => kit.warHit?.(...a) }); tools.push(...guns.tools);
  for (const s of shells) s.p = [body, ...parts].find(p => p.skins.includes(s.m)); flesh.fill(body, '', undefined); flesh.fill(head, '', undefined); [body, ...parts].forEach(remember);
  setFur('#4a4856'); reset();
  const showBones = () => { bones.visible = chain.on; tail.visible = chain.on && chain.out && gore; };
  /** Is there fresh blood here? Fingertips use this to dip. side: the hand asking, whose own stumps don't count. */
  function bloodAt(w, side) {
    if (!gore) return false; for (const s of S) if (s.r > .012 && s.p.distanceTo(w) < s.r * .62 + .032) return true;
    if (pool.r > .05 && abs(w.y - pool.m.position.y) < .08 && hypot(w.x - pool.m.position.x, w.z - pool.m.position.z) < pool.r * .6) return true;
    for (const p of parts) { if (p.on || p.void || (p.own === true && p.side === side && p.held < 0)) continue; if (p.held !== side && p.cap.getWorldPosition(t1).distanceTo(w) < p.wr * p.k * .9 + .025) return true; if (!(p.own === true && p.side === side) && p.stump.getWorldPosition(t1).distanceTo(w) < p.wr * p.k * .9 + .025) return true; }
    if (chain.on && chain.n.some((q, i) => i && q.p.distanceTo(w) < .045)) return true; return false;
  }
  /** Fingers on the dummy's skin: reads blood off it, or (r > 0) smears blood onto it. Returns null when not touching. */
  function skinAt(w, r, pad = .03) {
    for (const sh of shells) {
      if (typeof sh.side === 'number' || !sh.m.parent?.parent) continue; sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); lp.copy(w).applyMatrix4(inv); const e = .05; if (lp.x < sh.lo[0] - e || lp.y < sh.lo[1] - e || lp.z < sh.lo[2] - e || lp.x > sh.hi[0] + e || lp.y > sh.hi[1] + e || lp.z > sh.hi[2] + e) continue;
      const d = sh.f(lp.x, lp.y, lp.z); if (abs(d) > pad) continue; const P = sh.m.geometry.attributes.position, B = sh.m.geometry.attributes.aB, R = r || .026; let most = 0, put = false;
      for (let i = 0; i < P.count; i++) { const q = hypot(P.getX(i) - lp.x, P.getY(i) - lp.y, P.getZ(i) - lp.z); if (q > R * 1.5) continue; const b = B.getX(i); most = max(most, b); if (r) { const k = min(1, (1.5 - q / R) * 1.6); if (k > b) { B.setX(i, k); put = true; } } }
      if (put) B.needsUpdate = true; return { blood: most, sh };
    }
    return null;
  }
  /* ---------- playing together: what the other player did to him happens here too ---------- */
  const byId = id => parts.find(p => p.id === id) || tools.find(t => t.id === id) || bodies.find(b => b.id === id), vec = a => Array.isArray(a) && a.length === 3 && a.every(x => Number.isFinite(x) && abs(x) < 500) ? V(...a) : null, num = (x, lo, hi) => Number.isFinite(x) ? max(lo, min(hi, x)) : lo;
  function apply(o, from = 0) {
    const p = byId(o.p), sh = p && p.kind !== 'tool' ? shellOf(p) : null; if (!p) return; applying = true; try {
      if (o.t === 'take') { for (const j of [0, 1]) if (hold[j]?.part === p) { hold[j] = null; p.held = -1; } p.remote = true; p.fheld = true; p.to = null; p.cut = p.plan = null; }
      else if (o.t === 'drop') { p.fheld = false; if (p === chain.p) chain.out = true; }
      else if (o.t === 'rip') { if (p.on && p.kind !== 'limb') { for (const j of [0, 1]) if (hold[j]?.part === p) hold[j] = null; p.held = -1; p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); p.parent.updateWorldMatrix(true, false); tearOff(p); p.fheld = true; } }
      else if (o.t === 'pop') { const d = vec(o.d); if (d && p.on && p.kind === 'eye') eyeOut(p, d); }
      else if (o.t === 'bang') { const a = vec(o.a), d = vec(o.d); if (a && d) guns.bang(p.model || 'pistol', a, d.normalize(), num(o.l, 0, 60)); }
      else if (o.t === 'nick') { const a = vec(o.a); if (a && sh) { flesh.nick(sh, a, num(o.r, .005, .05)); const w = sh.m.localToWorld(a.clone()), n = flesh.grad(sh, a, V()).transformDirection(sh.m.matrixWorld); spray(w, n, lite ? 8 : 18, 1.9, .8, .005); sfx('wet', .8); } }
      else if (o.t === 'strain') p.loosen?.(), flesh.strain(p, num(o.v, 0, 1), num(o.z, 0, 1));
      else if (!sh) return;
      else if (o.t === 'carve') { const a = vec(o.a), n = vec(o.n); if (a && n && Array.isArray(o.R) && o.R.length > 3 && o.R.length < 40) { const id = typeof o.id === 'string' ? o.id.slice(0, 12) : undefined; if (!id || !byId(id)) { const C = flesh.carve(sh, { a, n: n.normalize(), R: o.R.map(r => num(r, .004, .3)), D: num(o.D, .004, .2), q: num(o.q, 1, 8) }, { torn: !!o.k, id }); if (C) { sfx('goo', .8); spray(C.at, C.out, lite ? 15 : 35, 1.8, 1, .0055); } } } }
      else if (o.t === 'punch') { const a = vec(o.a), d = vec(o.d); if (a && d) flesh.punch(sh, a, d.normalize(), num(o.w, 0, 1.5)); }
      else if (o.t === 'split') { const n = vec(o.n); if (n) { flesh.split(sh, n.normalize(), num(o.d, -2, 2), num(o.v, 0, 1)); sfx('stretch', .8); } }
      else if (o.t === 'cut') { const n = vec(o.n); if (n && !byId(o.id)) { const q = cutPiece(sh, n.normalize(), num(o.d, -9, 9), ['tear', 'saw', 'chop'].includes(o.how) ? o.how : 'chop', { ph: num(o.ph, 0, 9), id: String(o.id).slice(0, 12) }); if (q) q.remote = true; } }
      else if (o.t === 'smash') { const a = vec(o.a), d = vec(o.d); if (a && d) extra.smash(sh, a, d.normalize(), num(o.w, 0, 1.5), true); }
      else if (o.t === 'bore') { const a = vec(o.a), d = vec(o.d); if (a && d && (sh.holes?.length || 0) < 40) { sfx('wet', .7); extra.bore(sh, a, d.normalize(), num(o.r, .004, .03)); } }
      else if (o.t === 'deep') { const H = sh.holes?.[o.i | 0]; if (H && !H.through) { extra.deepen(sh, H, num(o.v, H.depth, 1)); sfx('wet', .4); } }
      else if (o.t === 'kerf') { const n = vec(o.n), D = vec(o.D); if (n && D) { const c = { sh, n, D, d: num(o.d, -9, 9), lo: num(o.lo, -9, 9), depth: num(o.v, 0, 3), shown: -1 }; openKerf(c); sfx('saw', .6); if (gore) { const a = n.clone().multiplyScalar(c.d).addScaledVector(D, c.lo + c.depth); spray(sh.m.localToWorld(a), UP, 2, .5, .4, .004); } } }
      else if (o.t === 'shave' && Array.isArray(o.h)) { const P = sh.m.geometry.attributes.position, C = sh.m.geometry.attributes.aCut, T = o.k ? extra.scalpel : razor, H = o.h.slice(0, 7).map(vec).filter(Boolean), st = num(o.s, 0, .12); if (C) { for (let i = 0; i < P.count; i++) { let b = T.R * 1.25; for (const h of H) b = min(b, hypot(P.getX(i) - h.x, P.getY(i) - h.y, P.getZ(i) - h.z)); if (b < T.R * 1.25) C.setX(i, min(1, C.getX(i) + (1 - b / T.R / 1.25) * st * T.rate)); } C.needsUpdate = true; if (H[0]) { if (gore && random() < .2) soak(sh.m, H[0], .014, .1); } sfx('shave', .4); } }
    } finally { applying = false; if (p.remote) p.by = from; if (typeof o.id === 'string') { const q = byId(o.id); if (q?.remote) q.by = from; } }
  }
  const r4 = x => Math.round(x * 1e4) / 1e4, moving = () => { const L = []; for (const p of [...tools, ...parts]) { if (p.remote || p.void || p.gone || (p.on && p.kind !== 'tool')) continue; const live = p.held >= 0 || p.still <= 25; if (!live && p.told) continue; p.told = !live; L.push([p.id, ...p.node.position.toArray().map(r4), ...p.node.quaternion.toArray().map(r4)]); if (L.length > 30) break; } return L; };
  const moved = (L, from = 0) => { if (!Array.isArray(L)) return; for (const a of L.slice(0, 40)) { if (!Array.isArray(a) || a.length !== 8 || !a.slice(1).every(x => Number.isFinite(x) && abs(x) < 500)) continue; const p = byId(a[0]); if (!p || !p.remote || p.kind === 'torso' || (p.by !== undefined && p.by !== from)) continue; p.to ||= { p: V(), q: new THREE.Quaternion() }; p.to.p.set(a[1], a[2], a[3]); p.to.q.set(a[4], a[5], a[6], a[7]).normalize(); } };
  const kit = { cache, loud, later: extra.later, eyeParts, pipe, bodies, flesh, guns, bodySk: body.sk, apply, moving, moved, byId, scene, caps, soak, spray, splat, sfx, snapped, gut, sinew, fatty, steel, black, emit, KIND, gibs: extra.gibs, tool, cutTools: allTools, tumble, sync, set motor(f) { motorOn = f; }, shells, parts, cutPiece, remember, orig, skinMesh, skinMat, tint, clean, wound, snapped, part };
  return { kit, flesh, guns, mode, net: D0, extra, drill: extra.drill, scalpel: extra.scalpel, rocks: extra.rocks, setNet(f) { net = f; }, applying(f) { applying = true; try { f(); } finally { applying = false; } }, tools, saw, knife, cutPiece, toolPose, zoneOf, mend, bloodAt, skinAt, root, parts, razor, chain, goo, shells, splats: S, hold, near, aimed, surface, bare, bladePose, take, drop, update, reset, setFur, setGore(on) { gore = on; gore1.value = on ? 1 : 0; drops.visible = splats.visible = on; if (!on) for (const g of goo) g.stop(); for (const p of parts) if (!p.dyn) p.stump.visible = p.cap.visible = on && !p.on; for (const c of caps) { c.face.material = on ? c.face.userData.mat : plain; c.extra.visible = on; } for (const o of flesh.organs) if (o.on) o.node.visible = on && !o.buried; bitMesh.visible = on; extra.show(on); showBones(); } };
}
