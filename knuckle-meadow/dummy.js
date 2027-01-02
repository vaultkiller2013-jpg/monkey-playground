// The practice dummy: a T-posed mannequin whose arms, head, fingers and eyes tear off when pulled.
// It is a prop. It never moves by itself, reacts or feels anything; it only wobbles on its stand.
import * as THREE from 'three';
import { sculpt, ell, cap, join, carve, fade } from './gorilla.js?v=4';
import { sdf, normal, material, height, log, DUMMY } from './world.js?v=4';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, abs, sin, cos, PI, hypot, random, exp } = Math;
const K = .8, rnd = (a, b) => a + random() * (b - a), pick = a => a[random() * a.length | 0], Z = V(0, 0, 1);
const t1 = V(), t2 = V(), t3 = V(), n1 = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), one = V(1, 1, 1);

/* ---------- body shapes: metres, feet at y 0, facing -Z ---------- */
const SH = [.19, 1.44], NECK = 1.55;
function torsoField(X, y, z) {
  const x = abs(X);
  let d = ell(x, y, z, [0, 1.3, .005], [.178, .19, .118]);
  d = join(d, ell(x, y, z, [.078, 1.355, -.07], [.09, .062, .05]), .035);
  d = join(d, ell(x, y, z, [0, 1.1, 0], [.14, .17, .1]), .09);
  d = join(d, ell(x, y, z, [0, .94, .01], [.165, .12, .118]), .08);
  d = join(d, cap(x, y, z, [0, 1.47, .012], [.2, 1.44, .005], .06, .064), .06);
  d = join(d, cap(x, y, z, [0, 1.45, .012], [0, 1.6, .005], .057, .053), .05);
  d = join(d, cap(x, y, z, [.088, .88, .005], [.1, .5, 0], .088, .06), .03);
  d = join(d, cap(x, y, z, [.1, .5, 0], [.1, .09, .012], .058, .038), .03);
  d = join(d, ell(x, y, z, [.1, .35, .025], [.056, .12, .055]), .03);
  d = join(d, ell(x, y, z, [.105, .035, -.05], [.046, .038, .125]), .03);
  if (y > 1.25) d = max(d, x - SH[0]);
  return max(d, y - NECK);
}
const armField = s => (X, y, z) => {
  const x = X * s;
  let d = ell(x, y, z, [.03, .004, 0], [.085, .07, .067]);
  d = join(d, cap(x, y, z, [0, 0, 0], [.27, 0, 0], .056, .045), .04);
  d = join(d, ell(x, y, z, [.15, .012, -.01], [.09, .05, .048]), .03);
  d = join(d, cap(x, y, z, [.27, 0, 0], [.53, 0, 0], .046, .03), .03);
  d = join(d, ell(x, y, z, [.35, .004, 0], [.09, .05, .048]), .03);
  d = join(d, ell(x, y, z, [.605, 0, 0], [.064, .021, .056]), .03);
  return max(d, -x);
};
function headField(X, y, z) {
  const x = abs(X);
  let d = ell(x, y, z, [0, .175, .02], [.088, .108, .104]);
  d = join(d, ell(x, y, z, [0, .085, -.022], [.066, .08, .08]), .05);
  d = join(d, cap(x, y, z, [0, -.03, .008], [0, .07, .012], .054, .053), .03);
  d = join(d, cap(x, y, z, [0, .172, -.082], [.045, .168, -.07], .014), .025);
  d = join(d, cap(x, y, z, [0, .148, -.094], [0, .106, -.116], .0095, .0155), .02);
  d = join(d, ell(x, y, z, [0, .063, -.092], [.027, .012, .014]), .012);
  d = carve(d, cap(x, y, z, [0, .063, -.112], [.026, .063, -.1], .0025), .006);
  d = join(d, ell(x, y, z, [.088, .125, .02], [.012, .032, .02]), .012);
  d = carve(d, ell(x, y, z, [.036, .138, -.09], [.021, .0165, .026]), .012);
  return max(d, -y);
}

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

export function makeDummy(scene, sfx, lite) {
  const ground = height(DUMMY.x, DUMMY.z), root = new THREE.Group(); root.name = 'Dummy'; root.position.set(DUMMY.x, ground, DUMMY.z); root.rotation.y = DUMMY.yaw; root.scale.setScalar(K); scene.add(root);
  log([DUMMY.x, ground + .7 * K, DUMMY.z], [DUMMY.x, ground + 1.36 * K, DUMMY.z], .13 * K, .15 * K, 'dummy'); log([DUMMY.x, ground, DUMMY.z], [DUMMY.x, ground + .7 * K, DUMMY.z], .13 * K, .13 * K, 'dummy');
  const wood = new THREE.MeshLambertMaterial({ color: '#8b623f' }), pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .036, 1.36, 10), wood); pole.position.set(0, .68, .15); const base = new THREE.Mesh(new THREE.CylinderGeometry(.34, .37, .07, 20), wood); base.position.y = -.01; pole.castShadow = base.castShadow = base.receiveShadow = true; root.add(pole, base);

  // Each vertex only stores how soaked it is; the shader breaks that up into smears and runs.
  const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
  skinMat.onBeforeCompile = s => {
    s.vertexShader = 'attribute float aB; varying float vB; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vO = position;');
    s.fragmentShader = `varying float vB; varying vec3 vO;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat bn = n3(vO*vec3(95.,11.,95.))*.62 + n3(vO*vec3(210.,60.,210.))*.28 + n3(vO*420.)*.1, soaked = vB > .01 ? smoothstep(bn-.05, bn+.07, vB*1.08) : 0.; diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.42,.06,.045), min(vB*.45, .4)), vec3(.135,.002,.005)*(.7+bn*.9), soaked);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .17, soaked);');
  };
  const [fm, fb] = fleshMaps(), flesh = new THREE.MeshStandardMaterial({ map: fm, bumpMap: fb, bumpScale: 2.2, roughness: .2, side: THREE.DoubleSide });
  const gut = new THREE.MeshStandardMaterial({ color: '#8f1517', roughness: .17 }), sinew = new THREE.MeshStandardMaterial({ color: '#d3a08c', roughness: .25 }), bone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 });
  const SKIN = new THREE.Color('#d9a98a'), SHORTS = new THREE.Color('#39424e'), BLOOD = new THREE.Color('#4a0206'), c = new THREE.Color();

  const skinMesh = (f, lo, hi, cell, mask = () => 0) => {
    const g = sculpt(f, lo, hi, cell, (x, y, z) => [mask(x, y, z), 0]), w = g.userData.skin; g.userData = { mask: w };
    g.setAttribute('aB', new THREE.Float32BufferAttribute(new Float32Array(w.length), 1)); const m = new THREE.Mesh(g, skinMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  };
  const clean = m => { const a = m.geometry.attributes, w = m.geometry.userData.mask; for (let i = 0; i < a.color.count; i++) { const k = .96 + .05 * sin(a.position.getX(i) * 31 + a.position.getY(i) * 23); c.copy(SKIN).multiplyScalar(k).lerp(SHORTS, w[i]); a.color.setXYZ(i, c.r, c.g, c.b); } a.color.needsUpdate = true; a.aB.array.fill(0); a.aB.needsUpdate = true; };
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
  const spine = (n, r) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const v = snapped(r, .019, .12); v.position.z = i * .024; g.add(v); const s = snapped(r * .3, .026, .4); s.position.set(0, r * .8, i * .024 + .009); s.rotation.x = -1.2; g.add(s); const k = new THREE.Mesh(new THREE.CylinderGeometry(r * .86, r * .86, .008, 12).rotateX(PI / 2), sinew); k.position.z = i * .024 + .021; g.add(k); } return g; };

  /* build the parts */
  const torso = new THREE.Group(); torso.name = 'Torso'; root.add(torso);
  const torsoSkin = skinMesh(torsoField, [-.3, -.04, -.24], [.3, 1.62, .2], lite ? .027 : .02, (x, y, z) => fade(max(y - 1.0, .62 - y), .012)); torso.add(torsoSkin);
  const mark = new THREE.Mesh(new THREE.CircleGeometry(.05, 32), new THREE.MeshStandardMaterial({ roughness: .6, map: (() => { const a = document.createElement('canvas'); a.width = a.height = 128; const x = a.getContext('2d'); for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#15171a' : '#ffcf26'; x.beginPath(); x.moveTo(64, 64); x.arc(64, 64, 64, i * PI / 2, (i + 1) * PI / 2); x.fill(); } const t = new THREE.CanvasTexture(a); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
  mark.position.set(0, 1.225, -.1205); mark.rotation.set(0, PI, 0); torso.add(mark);
  const parts = [];
  function part(name, kind, parent, pos, skins, stump, capW, o) {
    const node = new THREE.Group(); node.name = name; node.position.copy(pos); node.rotation.set(0, 0, 0); if (o.quat) node.quaternion.copy(o.quat); parent.add(node); node.add(...skins);
    const p = { name, kind, node, parent, home: pos.clone(), homeQ: node.quaternion.clone(), skins, stump, cap: capW(node), on: true, held: -1, v: V(), w: V(), still: 0, bleed: 0, ...o }; parts.push(p); return p;
  }
  const headPos = V(0, NECK, 0), neckStump = wound(torso, headPos, V(0, 1, 0), .056, 'neck');
  neckStump.add(spine(1, .018).translateY(-.022).translateZ(-.008));
  const pipe = (y, r) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, r * .28, 8, 18), sinew); t.position.set(0, y, .008); return t; }; neckStump.add(pipe(.027, .0115), pipe(.008, .007));
  const head = part('head', 'head', root, headPos, [skinMesh(headField, [-.13, -.03, -.17], [.13, .32, .16], lite ? .012 : .0088)], neckStump,
    n => { const g = wound(n, V(0, 0, 0), V(0, -1, 0), .057, 'neck'), s = spine(4, .018); s.position.y = .02; g.add(s, pipe(-.026, .0115)); return g; },
    { need: .3, pts: [V(0, .15, 0), V(0, .07, -.03)], rad: .17, aim: .13, com: V(0, .14, 0), col: [[V(0, .175, .02), .1], [V(0, .07, -.03), .068], [V(0, 0, 0), .045]], I: .008, power: 1, dir: V(0, 1, 0), label: 'head', soak: torsoSkin });
  for (const s of [-1, 1]) {
    const at = V(s * .036, .138, -.0745), stump = wound(head.node, V(s * .036, .138, -.0795), V(0, 0, -1), .0195, 'eye');
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.0185, 32, 22), new THREE.MeshStandardMaterial({ color: '#f3ece2', roughness: .12 })), iris = new THREE.Mesh(new THREE.SphereGeometry(.0105, 36, 24), new THREE.MeshStandardMaterial({ color: '#4d7d94', roughness: .1 })), pup = new THREE.Mesh(new THREE.SphereGeometry(.006, 28, 18), new THREE.MeshStandardMaterial({ color: '#050505', roughness: .05 })); iris.position.z = -.0088; pup.position.z = -.0138;
    part(s < 0 ? 'eyeL' : 'eyeR', 'eye', head.node, at, [ball, iris, pup], stump,
      n => { const g = new THREE.Group(); g.position.z = .015; n.add(g); const nerve = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(.002, -.004, .018), V(-.005, -.016, .036), V(.003, -.034, .046), V(-.002, -.052, .05)]), 18, .0036, 7), sinew); g.add(nerve); for (let i = 0; i < 6; i++) { const q = cord(V(cos(i) * .008, sin(i) * .008, 0), rnd(.014, .034), .0016, gut); g.add(q); } const back = new THREE.Mesh(new THREE.SphereGeometry(.0165, 14, 8), flesh); back.scale.z = .5; back.position.z = -.006; g.add(back); return g; },
      { need: .13, pts: [V(0, 0, 0)], rad: .085, aim: .034, com: V(), col: [[V(0, 0, 0), .0185]], I: .00012, power: .28, dir: V(0, 0, -1), label: 'eye', soak: head.skins[0], small: true });
  }
  const fingerGeo = new THREE.LatheGeometry([[0, 0], [.0125, .0], [.0142, .01], [.0128, .025], [.0142, .038], [.0122, .052], [.013, .063], [.0115, .077], [.0075, .086], [0, .089]].map(p => new THREE.Vector2(...p)), 14);
  for (const s of [-1, 1]) {
    const at = V(s * SH[0], SH[1], 0), out = V(s, 0, 0), stump = wound(torso, at, out, .062, 'arm'); const socket = snapped(.017, .022, .5); socket.position.set(0, .01, -.006); stump.add(socket);
    const arm = part(s < 0 ? 'armL' : 'armR', 'arm', root, at, [skinMesh(armField(s), s > 0 ? [-.03, -.1, -.1] : [-.72, -.1, -.1], s > 0 ? [.72, .1, .1] : [.03, .1, .1], lite ? .015 : .0115)], stump,
      n => { const g = wound(n, V(0, 0, 0), V(-s, 0, 0), .064, 'arm'), b = snapped(.0155, .075, 1); b.position.set(0, .008, -.012); g.add(b); return g; },
      { need: .34, pts: [.12, .22, .32, .42, .52, .6].map(u => V(u * s, 0, 0)), rad: .13, aim: .085, com: V(s * .3, 0, 0), col: [[V(s * .05, 0, 0), .055], [V(s * .3, 0, 0), .045], [V(s * .6, 0, 0), .03]], I: .035, power: 1, dir: out, label: 'arm', soak: torsoSkin });
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4, pos = thumb ? V(s * .575, -.003, -.045) : V(s * .652, 0, (i - 1.5) * .0285), dir = thumb ? V(s * .62, 0, -.78).normalize() : V(s, 0, (i - 1.5) * .07).normalize(), L = thumb ? .84 : [.93, 1.06, 1, .8][i];
      const g = fingerGeo.clone().scale(thumb ? 1.16 : 1, L, thumb ? 1.16 : 1); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); g.userData.mask = new Float32Array(g.attributes.position.count); g.setAttribute('aB', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
      const m = new THREE.Mesh(g, skinMat), nail = new THREE.Mesh(new THREE.SphereGeometry(.0078, 10, 8).scale(1, 1.35, .35), new THREE.MeshStandardMaterial({ color: '#f0c9b6', roughness: .25 })); m.castShadow = true;
      const quat = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir); nail.position.copy(V(0, .0105, 0).applyQuaternion(quat.clone().invert())).add(V(0, .073 * L, 0)); nail.quaternion.setFromUnitVectors(Z, V(0, 1, 0).applyQuaternion(quat.clone().invert()));
      part(`finger${s < 0 ? 'L' : 'R'}${i}`, 'finger', arm.node, pos, [m, nail], wound(arm.node, pos.clone().addScaledVector(dir, i === 1 || i === 2 ? .015 : .002), dir, .0135, 'digit').add(snapped(.0042, .008, .8)),
        n => wound(n, V(0, .001, 0), V(0, -1, 0), .0135, 'digit').add(snapped(.0046, .019, 1.2)),
        { quat, need: .13, pts: [V(0, .05 * L, 0), V(0, .08 * L, 0)], rad: .08, aim: .03, com: V(0, .045, 0), col: [[V(0, .012, 0), .013], [V(0, .075 * L, 0), .012]], I: .0009, power: .22, dir, label: thumb ? 'thumb' : 'finger', soak: arm.skins[0], small: true });
    }
  }
  const paint = [torsoSkin, ...parts.filter(p => p.kind !== 'eye').map(p => p.skins[0])]; paint.forEach(clean);

  /* ---------- blood ---------- */
  const wet = new THREE.MeshStandardMaterial({ color: '#7a0409', roughness: .12 }), ND = lite ? 170 : 420, NS = lite ? 110 : 220;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), wet, ND), D = Array.from({ length: ND }, () => ({ p: V(0, -99, 0), v: V(), r: 0 })); let di = 0; drops.frustumCulled = false; scene.add(drops);
  const splats = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ color: '#560205', roughness: .16, alphaMap: splatMap(), alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), NS), S = Array.from({ length: NS }, () => ({ p: V(0, -99, 0), q: new THREE.Quaternion(), r: 0, to: 0 })); let si = 0; splats.frustumCulled = false; splats.receiveShadow = true; scene.add(splats);
  const ropes = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 7), i % 3 ? gut : sinew); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, a: V(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(.6), b: V(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(.6), snap: rnd(.45, 1) }; });
  let gore = true;
  const spray = (p, d, n, speed, spread, size) => { if (!gore) return; for (let i = 0; i < n; i++) { const b = D[di = (di + 1) % ND]; b.p.copy(p); b.v.copy(d).multiplyScalar(speed * rnd(.35, 1.15)).add(t3.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(spread)); b.r = size * rnd(.4, 1.25); } };
  const splat = (p, n, r) => { const s = S[si = (si + 1) % NS]; s.p.copy(p).addScaledVector(n, .006 + random() * .006); s.q.setFromUnitVectors(Z, n).multiply(q1.setFromAxisAngle(Z, random() * 7)); s.r = r * .4; s.to = r; };
  const pool = { r: 0, to: 0, m: new THREE.Mesh(new THREE.PlaneGeometry(2, 2), splats.material) }; pool.m.receiveShadow = true; pool.m.frustumCulled = false; pool.m.position.set(DUMMY.x, ground + .03, DUMMY.z); scene.add(pool.m);
  { const e = .6; n1.set(height(DUMMY.x - e, DUMMY.z) - height(DUMMY.x + e, DUMMY.z), 2 * e, height(DUMMY.x, DUMMY.z - e) - height(DUMMY.x, DUMMY.z + e)).normalize(); pool.m.quaternion.setFromUnitVectors(Z, n1); }

  /* ---------- tearing ---------- */
  const sway = { x: 0, z: 0, vx: 0, vz: 0 }, worldOf = (p, l, out) => out.copy(l).applyMatrix4(p.node.matrixWorld);
  const restOf = (p, out) => { p.parent.updateWorldMatrix(true, false); return out.compose(p.home, p.homeQ, one).premultiply(p.parent.matrixWorld); };
  const hold = [null, null];                                              // what each hand has: {part, grab (local point), rel, pulled}

  /** VR: the part nearest to a hand. */
  function near(k, pts) {
    let best = null, s0 = 1; root.updateWorldMatrix(true, true);
    for (const p of parts) { if (p.held >= 0) continue; if (!p.on) p.node.updateWorldMatrix(true, false); for (const l of p.pts) { worldOf(p, l, t1); for (const h of pts) { const s = t1.distanceTo(h) / p.rad; if (s < s0) { s0 = s; best = { part: p, grab: l }; } } } }
    return best;
  }
  /** Mouse and touch: the part under the crosshair, if an arm can get to it. */
  function aimed(o, d, from) {
    if (o.distanceTo(root.position) > 60) return null; let big = null, sb = 1, tiny = null, st = 1;
    for (const p of parts) { if (p.held >= 0) continue; for (const l of p.pts) { worldOf(p, l, t1); if (t1.distanceTo(from) > 1.65) continue; t2.subVectors(t1, o); const a = t2.dot(d); if (a < 0) continue; const s = Math.sqrt(max(0, t2.lengthSq() - a * a)) / max(p.aim, a * (p.small ? .0125 : .02)); if (p.small ? s < st : s < sb) { const h = { part: p, grab: l }; if (p.small) { st = s; tiny = h; } else { sb = s; big = h; } } } }
    return tiny || big;
  }
  function take(k, h) { hold[k] = { ...h, tug: 0, t: 0, creak: 0 }; h.part.held = k; h.part.still = 0; if (!h.part.on) { const p = h.part; p.v.set(0, 0, 0); p.w.set(0, 0, 0); hold[k].rel = null; } return h.part; }
  function rip(k) {
    const { part: p } = hold[k]; scene.attach(p.node); p.on = false; p.stump.visible = p.cap.visible = gore; p.bleed = p.small ? 3 : 6; p.t = 0; hold[k].rel = null;
    p.stump.updateWorldMatrix(true, false); const at = V().setFromMatrixPosition(p.stump.matrixWorld), out = V(0, 0, 1).transformDirection(p.stump.matrixWorld);
    spray(at, out, p.small ? 20 : lite ? 80 : 170, p.small ? 1.5 : 2.9, p.small ? .7 : 1.25, p.small ? .0042 : .0075); if (gore) { soak(p.soak, p.stump.position, p.small ? .03 : .085, p.small ? .05 : .1); if (p.kind !== 'eye') soak(p.skins[0], t1.copy(p.cap.position), p.small ? .024 : .09, .01); }
    sway.vx += out.z * -.5 + rnd(-1, 1) * (p.small ? .2 : 1.2); sway.vz += rnd(-1, 1) * (p.small ? .2 : 1.2);
    sfx(p.kind === 'eye' ? 'pop' : p.small ? 'snap' : 'rip', p.small ? .8 : 1);
    for (const r of ropes) r.m.visible = false; return p;
  }
  function drop(k, vel) { const h = hold[k]; if (!h) return; hold[k] = null; h.part.held = -1; for (const r of ropes) r.m.visible = false; if (h.part.on) { h.part.spring = 1; return; } h.part.v.copy(vel).clampLength(0, 11); h.part.w.set(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)); h.part.still = 0; sync(h.part); }
  const sync = p => { p.c = (p.c || V()).copy(p.com).multiplyScalar(K).applyQuaternion(p.node.quaternion).add(p.node.position); };

  function tumble(p, dt) {
    if (p.still > 25) return; const n = 2, h = dt / n; let hit = false;
    for (let i = 0; i < n; i++) {
      p.v.y -= 9.8 * h; p.c.addScaledVector(p.v, h); const a = p.w.length() * h; if (a > 1e-5) p.node.quaternion.premultiply(q1.setFromAxisAngle(t1.copy(p.w).normalize(), a)).normalize();
      for (const [l, r] of p.col) {
        const rw = t1.copy(l).sub(p.com).multiplyScalar(K).applyQuaternion(p.node.quaternion), w = t2.copy(rw).add(p.c), d = sdf(w.x, w.y, w.z) - r * K; if (d >= 0) continue; hit = true; normal(w, n1);
        p.c.addScaledVector(n1, -d * .8); const u = V().crossVectors(p.w, rw).add(p.v), un = u.dot(n1); if (un >= 0) continue;
        if (un < -1.4) { sfx('wet', min(1, -un * .16) * (p.small ? .4 : 1)); if (gore && p.bleed > -20) splat(w.addScaledVector(n1, d), n1, p.small ? .035 : rnd(.07, .15)); }
        const imp = (dir, j) => { p.v.addScaledVector(dir, j); p.w.addScaledVector(V().crossVectors(rw, dir), j / p.I); }, arm = dir => 1 + V().crossVectors(rw, dir).lengthSq() / p.I;
        const jn = -(1 + (un < -1 ? .22 : 0)) * un / arm(n1), ut = u.addScaledVector(n1, -un), l2 = ut.length(); imp(n1, jn); if (l2 > 1e-4) { ut.divideScalar(l2); imp(ut, -min(.75 * jn, l2 / arm(ut))); }
      }
    }
    p.w.clampLength(0, 22); if (hit) { p.w.multiplyScalar(exp(-4 * dt)); p.v.multiplyScalar(exp(-1.5 * dt)); } p.still = hit && p.v.length() < .12 && p.w.length() < .8 ? p.still + 1 : 0;
    p.node.position.copy(p.c).sub(t1.copy(p.com).multiplyScalar(K).applyQuaternion(p.node.quaternion));
  }

  /** hands: [{p: world position, q: world quaternion}] */
  function update(dt, hands) {
    sway.vx += (-sway.x * 90 - sway.vx * 5) * dt; sway.vz += (-sway.z * 90 - sway.vz * 5) * dt; sway.x += sway.vx * dt; sway.z += sway.vz * dt;
    root.rotation.set(max(-.22, min(.22, sway.x)), DUMMY.yaw, max(-.22, min(.22, sway.z)), 'YXZ'); root.updateWorldMatrix(true, true);
    let roped = false;
    for (let k = 0; k < 2; k++) {
      const h = hold[k]; if (!h) continue; const p = h.part, hand = hands[k]; h.t += dt;
      if (p.on) {
        restOf(p, m1); const rest = t1.copy(h.grab).applyMatrix4(m1), pull = t2.subVectors(hand.p, rest), d = h.tug = pull.length();
        if (h.armed === undefined) h.armed = false; if (d < p.need * .55 || h.t > .28) h.armed = true;           // a hand still on its way in is not a pull
        if (h.armed && d > p.need) { rip(k); h.ripped = true; }
        else {
          const give = min(d, p.need) * .5; m1.decompose(p.node.position, p.node.quaternion, t3); p.node.position.addScaledVector(pull.normalize(), give);
          const tilt = min(.5, d / p.need * .3); p.node.quaternion.premultiply(q1.setFromAxisAngle(t3.crossVectors(V().copy(p.dir).applyQuaternion(root.quaternion), pull).normalize(), t3.lengthSq() > .1 ? tilt : 0));
          p.parent.updateWorldMatrix(true, false); m2.compose(p.node.position, p.node.quaternion, V(K, K, K)).premultiply(m1.copy(p.parent.matrixWorld).invert()); m2.decompose(p.node.position, p.node.quaternion, t3);
          const f = d / p.need, inv = V().copy(pull).applyQuaternion(q1.copy(root.quaternion).invert()); sway.vx += inv.z * f * (p.small ? 1.5 : 9) * dt; sway.vz -= inv.x * f * (p.small ? 1.5 : 9) * dt;
          p.stump.visible = p.cap.visible = gore && d > .02; if ((h.creak -= dt) < 0 && f > .25) { h.creak = .16 - f * .08; sfx('stretch', f * (p.small ? .4 : 1)); if (f > .5) { p.cap.getWorldPosition(t3); spray(t3.clone(), V(0, -1, 0), p.small ? 1 : 5, .4, .5, p.small ? .003 : .0055); } }
          if (gore && !roped) { roped = true; p.node.updateWorldMatrix(true, true); const r = p.small ? .012 : .05; for (const e of ropes) { const A = V().copy(e.a).multiplyScalar(r).applyMatrix4(p.stump.matrixWorld), B = V().copy(e.b).multiplyScalar(r).applyMatrix4(p.cap.matrixWorld), L = A.distanceTo(B); e.m.visible = f < e.snap && d > .03; e.m.position.copy(A).add(B).multiplyScalar(.5); e.m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); const w = (p.small ? .0016 : .0058) * (1.25 - f * .8); e.m.scale.set(w, L, w); } }
        }
      }
      if (!p.on) {                                                         // torn free, or picked up: ride along with the hand
        if (!h.rel) { m2.compose(hand.p, hand.q, one).invert(); h.rel = new THREE.Matrix4().compose(p.node.position, p.node.quaternion, one).premultiply(m2); h.ease = 0; }
        h.ease = min(1, h.ease + dt * 6); m2.compose(hand.p, hand.q, one).multiply(h.rel); m2.decompose(p.node.position, p.node.quaternion, t3);
        const at = t1.copy(h.grab).multiplyScalar(K).applyQuaternion(p.node.quaternion).add(p.node.position); p.node.position.addScaledVector(t2.subVectors(hand.p, at), h.ease); sync(p);
      }
    }
    if (!roped) for (const r of ropes) r.m.visible = false;
    for (const p of parts) {
      if (p.on && p.held < 0 && p.spring > 0) { p.spring = max(0, p.spring - dt * 5); p.node.position.lerp(p.home, .35); p.node.quaternion.slerp(p.homeQ, .35); if (!p.spring) { p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); p.stump.visible = p.cap.visible = false; } }
      if (p.on) continue; if (p.held < 0) tumble(p, dt);
      p.t += dt; if ((p.bleed -= dt) > 0 && gore) {                        // pulses that weaken, plus drips from the torn piece
        const beat = max(0, sin(p.t * 8.5)) ** 3, f = min(1, p.bleed / (p.small ? 3 : 6)); p.stump.updateWorldMatrix(true, false); const at = V().setFromMatrixPosition(p.stump.matrixWorld), out = V(0, 0, 1).transformDirection(p.stump.matrixWorld);
        if (random() < dt * 60 * beat * f) spray(at, out, p.small ? 1 : 7, (p.small ? .7 : 2.1) * f + .2, .2, p.small ? .003 : .006);
        if (random() < dt * (p.small ? 5 : 16) * f) { p.cap.getWorldPosition(t1); spray(t1.clone(), V(0, -1, 0), 1, .2, .12, p.small ? .0035 : .0055); }
        if ((p.run = (p.run || 0) + dt) > .22) { p.run = 0; const g = 1 - f; if (p.soak) soak(p.soak, p.stump.position, (p.small ? .03 : .085) * (1 + g * .3), (p.small ? .07 : .75) * g); if (!p.small) pool.to = min(.95, pool.to + .035); }
      }
    }
    pool.r += (pool.to - pool.r) * dt * .5; pool.m.visible = gore && pool.r > .02; pool.m.scale.setScalar(max(.001, pool.r));
    D.forEach((b, i) => {
      if (b.r > 0) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const d = b.p.y < -50 ? 1 : sdf(b.p.x, b.p.y, b.p.z); if (d < .004) { normal(b.p, n1); if (random() < .12) sfx('drip', .25); if (random() < .75 && material(b.p) !== 'dummy') splat(b.p.addScaledVector(n1, -d), n1, b.r * rnd(4, 11)); b.r = 0; } }
      const v = b.v.length(), s = b.r; m1.compose(b.p, q1.setFromUnitVectors(Z, v > .01 ? t1.copy(b.v).divideScalar(v) : Z), t2.set(s, s, s * (1 + min(3.5, v * .9)))); drops.setMatrixAt(i, m1);
    }); drops.instanceMatrix.needsUpdate = true;
    S.forEach((s, i) => { if (s.r !== s.to) { s.r += (s.to - s.r) * min(1, dt * 9); if (abs(s.to - s.r) < .0005) s.r = s.to; } m1.compose(s.p, s.q, t1.set(s.r, s.r, s.r)); splats.setMatrixAt(i, m1); }); splats.instanceMatrix.needsUpdate = true;
  }
  function reset() {
    hold[0] = hold[1] = null; for (const p of parts) { p.parent.add(p.node); p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); p.node.scale.setScalar(1); p.on = true; p.held = -1; p.bleed = 0; p.spring = 0; p.stump.visible = p.cap.visible = false; }
    paint.forEach(clean); for (const b of D) { b.r = 0; b.p.y = -99; } for (const s of S) s.r = s.to = 0; pool.r = pool.to = 0; for (const r of ropes) r.m.visible = false;
  }
  reset();
  return { root, parts, splats: S, hold, near, aimed, take, drop, update, reset, setGore(on) { gore = on; drops.visible = splats.visible = on; if (!on) { paint.forEach(clean); for (const r of ropes) r.m.visible = false; } for (const p of parts) p.stump.visible = p.cap.visible = on && !p.on; } };
}
