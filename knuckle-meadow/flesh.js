// What happens to a body before anything comes off: bruises, skin that splits and peels, holes that open onto real organs,
// joints that stretch and tear a bit at a time.
import * as THREE from 'three';
import { splitGeo, refine, balls } from './cut.js?v=13';
import { insideMaterial, setInside } from './inside.js?v=13';
import { ORGANS, organGeo, meat } from './organs.js?v=13';
import { small, SMALL, K } from './gorilla.js?v=13';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, abs, sin, cos, PI, hypot, random, exp, sqrt, atan2 } = Math;
const rnd = (a, b) => a + random() * (b - a), UP = V(0, 1, 0), Z = V(0, 0, 1), t1 = V(), t2 = V(), t3 = V(), inv = new THREE.Matrix4(), one = V(1, 1, 1), q1 = new THREE.Quaternion();
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), step01 = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** How early each stretch of skin round a joint gives way, 0 first to 1 last. */
const weak = a => .14 + .68 * (.5 + .27 * sin(a * 2 + 1.3) + .15 * sin(a * 5 + .4) + .08 * sin(a * 11 + 2));

export function makeFlesh(D) {
  const { scene, lite, sfx, spray, chip, shells, parts, caps, hold, gore1, plain, emit } = D, raw = meat('#a8332c', '#5e0d10', '#dba765', .62); raw.side = THREE.BackSide;
  const organMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .13 }), gutMat = meat('#cf7468', '#9c3a38', '#f0b9a0', .6);
  const dig = (sh, a) => { for (let i = 0; i < 30; i++) { const e = .006, f = sh.f(a.x, a.y, a.z); if (abs(f) < .0015) break; const n = grad(sh, a, t3); a.addScaledVector(n, -clamp(f, -.03, .03) * .8); } return a; };
  const grad = (sh, p, out, f = sh.fs || sh.f) => { const e = .007; return out.set(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize(); };

  /* ---------- organs: one set for every body, out of sight until something opens it up ---------- */
  const organs = [];
  /** host: the part they sit in (a torso or a head). */
  function fill(host, pre, own) {
    const gone = host.orgs = new Float32Array(9);
    ORGANS.forEach((O, i) => {
      if (!!O.head !== (host.kind === 'head')) return; const at = O.head ? V(...O.at) : small(V(...O.at)), sc = O.head ? 1 : SMALL.r, m = new THREE.Mesh(organGeo(i, lite), O.id === 'guts' ? gutMat : organMat); m.castShadow = m.receiveShadow = true;
      const home = host.skins[0].parent, stump = new THREE.Group(); stump.position.copy(at); stump.quaternion.setFromUnitVectors(Z, V(0, 0, -1)); home.add(stump); const node = new THREE.Group(); node.name = O.name; node.position.copy(at); node.scale.setScalar(sc); node.add(m); home.add(node); node.visible = false; const cap = new THREE.Group(); cap.position.z = .01; node.add(cap);
      const p = { id: pre + O.id, name: pre + O.id, kind: 'organ', organ: i, label: O.name, node, parent: home, home: at, homeQ: new THREE.Quaternion(), homeS: sc, skins: [m], stump, cap, on: true, buried: true, held: -1, v: V(), w: V(), still: 0, bleed: 0, t: 0, k: K * sc, need: .15, pts: [V(), V(0, O.r * .5, 0), V(0, -O.r * .5, 0)], rad: .1, aim: .05, com: V(), col: [[V(0, O.r * .3, 0), O.r * .62], [V(0, -O.r * .3, 0), O.r * .62]], I: .002, power: .3, dir: V(0, 0, -1), soak: null, small: O.r < .1, wr: O.r * .5, sr: .04, run2: .05, own, orgs: gone };
      if (O.id === 'guts') p.col = [-.06, 0, .06].map(x => [V(x, 0, 0), .05]); p.onBack = () => { p.buried = true; node.visible = false; gone[i] = 0; }; parts.push(p); organs.push(p); D.remember(p);
    });
  }
  const show = o => { if (!o.buried) return; o.buried = false; o.node.visible = true; o.orgs[o.organ] = 1; };
  /** Which organs does this opening reach? They turn from a picture on the wound into things you can take. */
  function expose(src, val) { const L = []; for (const o of organs) { if (!o.on || o.parent !== src) continue; const r = ORGANS[o.organ].r * .82; if (val(o.home.x, o.home.y, o.home.z) > -r * .55) { show(o); L.push(o); } } return L; }
  /** An organ drops out, thrown by v (world). */
  function eject(o, v) { if (!o.on || D.applying()) return; show(o); D.tearOff(o); o.held = -1; o.v.copy(v).add(V(rnd(-.4, .4), rnd(0, .6), rnd(-.4, .4))); o.w.set(rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)); o.still = 0; D.sync(o); }
  /** A cut went through: whatever lay right in its way slides out. */
  function onCut(src, host, n, d) { if (D.applying()) return; const w = V(); for (const o of organs) { if (!o.on || (o.parent !== src && o.parent !== host)) continue; const r = ORGANS[o.organ].r * .82, g = n.dot(o.home) - d; if (abs(g) > r * .7) continue; const s = o.parent === src ? 1 : -1; o.parent.updateWorldMatrix(true, false); w.copy(n).multiplyScalar(s).transformDirection(o.parent.matrixWorld); eject(o, w.multiplyScalar(.9).add(V(rnd(-.8, .8), .2, rnd(-.8, .8)))); } }

  /* ---------- opening a hole: H = {a, n, R[], D, q}. a: on the skin, n: outward, R: how far it reaches each way round, D: how deep, q: how steep ---------- */
  const r4 = x => Math.round(x * 1e4) / 1e4;
  function shape(H) {
    const n = H.n, u = V(1, 0, 0); if (abs(n.x) > .8) u.set(0, 1, 0); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u), N = H.R.length, mean = H.R.reduce((a, b) => a + b, 0) / N, { a, D: deep, q } = H;
    const R = th => { let t = (th / (PI * 2) % 1 + 1) % 1 * N; const i = t | 0; t -= i; return H.R[i % N] + (H.R[(i + 1) % N] - H.R[i % N]) * t; };
    return { u, w, mean, R, val: (x, y, z) => { x -= a.x; y -= a.y; z -= a.z; const h = x * n.x + y * n.y + z * n.z, px = x * u.x + y * u.y + z * u.z, py = x * w.x + y * w.y + z * w.z, s = hypot(px, py) / R(atan2(py, px)); return min(s < 1 ? h + deep * sqrt(1 - s ** q) : h - (s - 1) * .25, (1 - s) * mean * 3, .15 - h); } };
  }
  const bleeders = [];
  /** Take a bite out of a piece. o: {torn: ragged edge, id: keep what comes off as a loose piece with this id}. Returns what it opened. */
  function carve(sh, H, o = {}) {
    const m = sh.m, src = m.parent, p = sh.p; if (!src) return null; const S = shape(H), { val, mean } = S, near = mean * 1.7 + .02, close = (x, y, z) => hypot(x - H.a.x, y - H.a.y, z - H.a.z) < near + H.D * .6, f = sh.f, fs = sh.fs || f, cutAt = max(.006, min(.016, mean * .16)), kept = g => D.kept(g); let off = null;
    emit({ t: 'carve', p: p.id, a: H.a.toArray().map(r4), n: H.n.toArray().map(r4), R: H.R.map(r4), D: r4(H.D), q: H.q, k: o.torn ? 1 : 0, id: o.id });
    for (const c of [m, ...src.children.filter(c => c.userData.solid)]) {
      const g = refine(c.geometry, (x, y, z) => close(x, y, z) && abs(val(x, y, z)) < mean * .3 + .01, cutAt, 3), s = splitGeo(g, val); if (!s) { if (g !== c.geometry) g.dispose(); continue; }
      if (c === m) { off = s.far; const P = s.near.attributes.position, B = s.near.attributes.aB, C = s.near.attributes.aCut; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (!close(x, y, z)) continue; const v = -val(x, y, z), j = .5 + .5 * sin(x * 190 + y * 120) * sin(z * 170 - y * 90); if (v < .05) B.setX(i, max(B.getX(i), 1.05 - v * 17 * (.6 + j))); if (o.torn && v < .016) C.setX(i, max(C.getX(i), .78 - v * 24 * j)); } } else s.far.dispose();
      if (!kept(c.geometry)) c.geometry.dispose(); if (g !== c.geometry) g.dispose(); c.geometry = s.near; s.near.boundingSphere = null;
    }
    if (!off) return null;
    // the walls of the hole, showing whatever is at that depth
    const M = 36, rows = max(6, min(16, mean / .007 | 0)), P = [H.a.x - H.n.x * H.D, H.a.y - H.n.y * H.D, H.a.z - H.n.z * H.D], ix = []; for (let i = 1; i <= rows; i++) for (let j = 0; j < M; j++) { const s = 1 - (1 - i / rows) ** 1.25, th = j / M * PI * 2, R = S.R(th) * s, e = (1 - s ** 4) * (o.torn ? .007 : .0015) * (sin(th * 5 + i * 1.7) + sin(th * 9 - i * 2.3)), h = -H.D * sqrt(max(0, 1 - s ** H.q)) + e, x = cos(th) * R, y = sin(th) * R; P.push(H.a.x + S.u.x * x + S.w.x * y + H.n.x * h, H.a.y + S.u.y * x + S.w.y * y + H.n.y * h, H.a.z + S.u.z * x + S.w.z * y + H.n.z * h); const k = 1 + (i - 1) * M, n = (j + 1) % M; if (i === 1) ix.push(0, 1 + j, 1 + n); else ix.push(k - M + j, k + j, k + n, k - M + j, k + n, k - M + n); }
    for (let i = 1; i <= 5; i++) for (let j = 0; j < M; j++) { const th = j / M * PI * 2, R = S.R(th), h = i * .022, x = cos(th) * R, y = sin(th) * R, k = 1 + (rows + i - 1) * M, n = (j + 1) % M; P.push(H.a.x + S.u.x * x + S.w.x * y + H.n.x * h, H.a.y + S.u.y * x + S.w.y * y + H.n.y * h, H.a.z + S.u.z * x + S.w.z * y + H.n.z * h); ix.push(k - M + j, k + j, k + n, k - M + j, k + n, k - M + n); }   // where the body curves up round the hole, the wall goes on up to meet the skin
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g = refine(g, () => true, .014, 2); const c = splitGeo(g, (x, y, z) => f(x, y, z) - .0035); if (c) g = c.near; else if (f(P[0], P[1], P[2]) > 0) g = null;
    if (g) {
      const A = g.attributes.position, dp = new Float32Array(A.count); for (let i = 0; i < A.count; i++) dp[i] = max(0, -fs(A.getX(i), A.getY(i), A.getZ(i))); g.setAttribute('aD', new THREE.BufferAttribute(dp, 1)); g.computeVertexNormals();
      const mat = setInside(insideMaterial(gore1), D.KIND(p), p.axis, p.sk || [], b => { for (let i = 0; i <= 5; i++) if (t1.copy(b.a).lerp(b.b, i / 5).sub(H.a).length() < near + H.D) return true; return false; }, p.orgs), face = new THREE.Mesh(g, D.gore() ? mat : plain), G = new THREE.Group(), extra = new THREE.Group(); face.name = 'Inside'; face.receiveShadow = true; face.userData = { solid: true, mat }; src.add(face, G); G.add(extra); extra.visible = D.gore(); G.position.copy(H.a).addScaledVector(H.n, -H.D * .5); G.quaternion.setFromUnitVectors(Z, H.n);
      if (o.torn) for (let i = lite ? 4 : 8; i--;) { const th = random() * 7, R = S.R(th) * rnd(.55, .92), d = H.D * (.5 - sqrt(max(0, 1 - (R / S.R(th)) ** H.q))); const at = V(0, 0, 0).addScaledVector(S.u, cos(th) * R).addScaledVector(S.w, sin(th) * R).applyQuaternion(q1.copy(G.quaternion).invert()); at.z = d; if (f(...t1.copy(at).applyQuaternion(G.quaternion).add(G.position).toArray()) < -.002) extra.add(D.cord(at, mean * rnd(.3, .9), mean * rnd(.03, .06))); }
      caps.push({ G, face, extra, r: mean, mid: H.a.clone(), host: src });
    }
    sh.f = (x, y, z) => max(f(x, y, z), val(x, y, z)); (sh.open ||= []).push({ a: H.a.clone(), R: mean });
    src.updateWorldMatrix(true, false); const at = src.localToWorld(H.a.clone()), out = H.n.clone().transformDirection(src.matrixWorld), list = expose(src, val); if (D.gore()) { bleeders.push({ src, a: H.a.clone().addScaledVector(H.n, -H.D * .3), n: H.n.clone(), t: mean > .04 ? 4 : 2, r: mean }); if (bleeders.length > 8) bleeders.shift(); D.soak(m, H.a.clone().addScaledVector(H.n, 0), mean * 1.15, min(.5, mean * 4)); }
    if (o.id) loosen(sh, off, H, o.id, out); else off.dispose(); return { at, out, list, val };
  }
  /** Skin that came away: a limp, curled sheet with a raw underside. */
  function loosen(sh, g, H, id, out) {
    const src = sh.m.parent, p = sh.p, node = new THREE.Group(), P = g.attributes.position, u = V(); node.name = 'Skin'; src.matrixWorld.decompose(node.position, node.quaternion, node.scale); const s = node.scale.clone(), k = (s.x + s.y + s.z) / 3; node.scale.setScalar(1); scene.add(node);
    for (let i = 0; i < P.count; i++) { u.fromBufferAttribute(P, i).sub(H.a); const h = u.dot(H.n); t1.copy(u).addScaledVector(H.n, -h); const r2 = t1.lengthSq(); u.addScaledVector(H.n, r2 * 5).add(H.a).multiply(s); P.setXYZ(i, u.x, u.y, u.z); } g.computeVertexNormals(); g.boundingSphere = null;
    const m = new THREE.Mesh(g, sh.m.material), back = new THREE.Mesh(g, raw); m.castShadow = m.receiveShadow = true; m.frustumCulled = back.frustumCulled = false; node.add(m, back); const com = V(); for (let i = 0; i < P.count; i++) com.add(t1.fromBufferAttribute(P, i)); com.divideScalar(P.count || 1); const stump = new THREE.Group(), cap = new THREE.Group(); stump.position.copy(H.a); stump.quaternion.setFromUnitVectors(Z, H.n); src.add(stump); cap.position.copy(com); node.add(cap); caps.push({ G: stump, face: new THREE.Mesh(), extra: new THREE.Group(), r: .01, mid: H.a.clone(), host: src });
    const c = { id, name: 'skin', kind: 'chunk', label: 'skin', node, parent: src, on: false, dyn: true, own: p.own, remote: D.applying(), skins: [m], stump, cap, held: -1, v: out.clone().multiplyScalar(.7), w: V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)), still: 0, t: 0, k: 1, axis: UP, need: .3, rad: .14, aim: .08, com, pts: [com.clone()], col: balls(g).map(([l, r]) => [l, max(.012, min(r, .03))]), I: .003, small: true, wr: .03, sr: .02, bleed: 2, run2: .05, soak: null }; parts.push(c); D.sync(c); D.goo(c); return c;
  }
  const ragged = (r, n = 16, rough = .3) => { const a = random() * 9, b = random() * 9; return Array.from({ length: n }, (_, i) => { const t = i / n * PI * 2; return r * (1 + rough * (.45 * sin(t * 2 + a) + .35 * sin(t * 3 + b) + rnd(-.35, .35))); }); };
  /** Is the skin already broken here? */
  const broken = (sh, a, R) => { if (sh.open?.some(o => o.a.distanceTo(a) < o.R + R) || sh.holes?.some(h => h.a.distanceTo(a) < R)) return true; const P = sh.m.geometry.attributes.position, C = sh.m.geometry.attributes.aCut; let n = 0; for (let i = 0; i < P.count; i++) if (C.getX(i) > .45 && hypot(P.getX(i) - a.x, P.getY(i) - a.y, P.getZ(i) - a.z) < R && ++n > 5) return true; return false; };
  const deepFor = (p, r) => D.KIND(p) === 3 ? .1 : p.kind === 'head' || p.skull ? .03 : .022;
  /** A handful of skin comes off, and a torso opens right up. */
  function peel(sh, a, k) { const n = grad(sh, a, V()), r = D.KIND(sh.p) === 3 ? .085 : .05, H = { a: a.clone(), n, R: ragged(r), D: deepFor(sh.p), q: 4 }, id = D.newId(), C = carve(sh, H, { torn: true, id }); if (!C) return null; sfx('rip', 1); sfx('goo', 1); spray(C.at, C.out, lite ? 30 : 80, 1.6, .9, .006); D.extra().gibs(C.at, C.out, 2, 1.2); return parts.find(p => p.id === id); }

  /* ---------- the scalpel: draw a shape that closes on itself and that piece comes out ---------- */
  const trail = { sh: null, L: [] };
  function slice(sh, l) {
    const T = trail; if (T.sh !== sh || (T.L.length && T.L[T.L.length - 1].distanceTo(l) > .09)) { T.sh = sh; T.L = []; } const last = T.L[T.L.length - 1]; if (last && last.distanceTo(l) < .006) return; T.L.push(l.clone()); if (T.L.length > 260) T.L.shift(); let len = 0;
    for (let i = T.L.length - 2; i >= 0; i--) { len += T.L[i].distanceTo(T.L[i + 1]); if (len < .13 || T.L[i].distanceTo(l) > .02) continue; const L = T.L.slice(i); T.L = []; const c = V(); for (const p of L) c.add(p); c.divideScalar(L.length); dig(sh, c); const n = grad(sh, c, V()), S = shape({ a: c, n, R: [1], D: 1, q: 2 }), N = 24, R = new Array(N).fill(0); for (let j = 0; j < L.length; j++) for (let k = 0; k < 6; k++) { t1.lerpVectors(L[j], L[(j + 1) % L.length], k / 6).sub(c); const x = t1.dot(S.u), y = t1.dot(S.w), b = ((Math.round(atan2(y, x) / (PI * 2) * N) % N) + N) % N; R[b] = max(R[b], hypot(x, y)); }
      if (R.filter(Boolean).length < N * .6) return; for (let j = 0; j < N; j++) if (!R[j]) { let a = 1, b = 1; while (!R[(j - a + N) % N]) a++; while (!R[(j + b) % N]) b++; R[j] = (R[(j - a + N) % N] * b + R[(j + b) % N] * a) / (a + b); } const r = R.reduce((a, b) => a + b) / N; if (r < .02) return;
      const C = carve(sh, { a: c, n, R, D: D.KIND(sh.p) === 3 ? min(.13, .065 + r) : min(.035, .012 + r * .4), q: 6 }, { id: D.newId() }); if (C) { sfx('goo', 1); sfx('wet', 1); spray(C.at, C.out, lite ? 20 : 45, 1.1, .6, .005); } return; }
  }

  /* ---------- punches ---------- */
  function punch(sh, a, dir, pow) {                                          // a, dir: in the piece's own space
    const m = sh.m, p = sh.p, src = m.parent; if (!src) return; emit({ t: 'punch', p: p.id, a: a.toArray().map(r4), d: dir.toArray().map(r4), w: r4(pow) }); const P = m.geometry.attributes.position, A = m.geometry.attributes.aBr, C = m.geometry.attributes.aCut, R = .062 + .02 * pow; if (!A) return; let most = 0;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = hypot(x - a.x, y - a.y, z - a.z) * (1 + .25 * sin(x * 60 + y * 47) * sin(z * 52)); if (d > R) continue; const b = min(2.4, A.getX(i) + .4 * pow * (1 - (d / R) ** 2)); A.setX(i, b); most = max(most, b); const n = .5 + .5 * sin(x * 230 + y * 90) * sin(z * 210 - y * 120); if (b > 1.05) C.setX(i, max(C.getX(i), min(.95, (b - 1.05) * 1.3 * (.35 + n)))); }
    A.needsUpdate = C.needsUpdate = true; src.updateWorldMatrix(true, false); const w = src.localToWorld(a.clone()), o = dir.clone().transformDirection(src.matrixWorld).negate(); sfx('punch', .5 + pow * .4); if (most > .8) { sfx('wet', .6); spray(w, o, 4 + pow * 6, 1.3, .8, .0045); } D.shove(p, o, pow); 
    if (most > 1.75 && !sh.open?.some(q => q.a.distanceTo(a) < q.R + .012) && !D.applying()) { const n = grad(sh, a, V()), R = ragged(.03, 16, .5).map((r, i) => r * (1 + .6 * abs(cos(i / 16 * PI * 2 + 1)))); const C = carve(sh, { a: a.clone(), n, R, D: D.KIND(p) === 3 ? .03 : .016, q: 3 }, { torn: true }); if (C) { sfx('rip', .8); sfx('crunch', .5); spray(C.at, C.out, lite ? 20 : 45, 1.8, 1, .0055); D.extra().gibs(C.at, C.out, 2, 1.6); } }
    else if (most > 2.3 && !D.applying() && sh.open?.some(q => q.a.distanceTo(a) < q.R + .03)) D.extra().smash(sh, dig(sh, a.clone()), dir, .25 + pow * .35);
  }
  const was = [new Map(), new Map()], cool = [0, 0];
  /** Fists in VR: a quick hand that runs into somebody. */
  function fists(dt, hands, free) { for (let k = 0; k < 2; k++) { cool[k] -= dt; if (!free || hold[k] || cool[k] > 0) continue; const h = hands[k], v = h.v.length(); if (v < 1.7) continue; for (const sh of shells) { if (sh.safe || typeof sh.side === 'number' || !sh.p || sh.p.gone || !sh.m.parent?.parent) continue; sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); t1.copy(h.p).applyMatrix4(inv); if (t1.x < sh.lo[0] - .05 || t1.y < sh.lo[1] - .05 || t1.z < sh.lo[2] - .05 || t1.x > sh.hi[0] + .05 || t1.y > sh.hi[1] + .05 || t1.z > sh.hi[2] + .05 || sh.f(t1.x, t1.y, t1.z) > .05) continue; const d = h.v.clone().normalize().transformDirection(inv); if (d.dot(grad(sh, t1, t2)) > .1) continue; cool[k] = .24; punch(sh, dig(sh, t1.clone()), d, min(1.5, v / 3.4)); h.thud = min(1, v / 4); break; } } }

  /** A quick small wound: torn skin and blood, without opening the body up. */
  function nick(sh, a, r) { emit({ t: 'nick', p: sh.p.id, a: a.toArray().map(r4), r }); const g = sh.m.geometry, P = g.attributes.position, C = g.attributes.aCut, B = g.attributes.aB; if (!C) return; for (let i = 0; i < P.count; i++) { const d = hypot(P.getX(i) - a.x, P.getY(i) - a.y, P.getZ(i) - a.z); if (d > r * 2.6) continue; if (d < r * 1.3) C.setX(i, max(C.getX(i), .95 - d / r * .35)); B.setX(i, max(B.getX(i), 1.2 - d / r * .4)); } C.needsUpdate = B.needsUpdate = true; D.soak(sh.m, a, r * 1.3, .14); }

  /* ---------- joints that give way a bit at a time ---------- */
  /** Redden and split a ring of skin. at: middle, n: the joint's own axis, r: how wide, v: 0..1 how far it has torn. */
  function ring(m, at, n, r, v, seen) {
    const g = m.geometry, P = g.attributes.position, C = g.attributes.aCut, B = g.attributes.aB; if (!C) return; const u = V(1, 0, 0); if (abs(n.x) > .8) u.set(0, 1, 0); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u), W = max(.016, r * .24);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) - at.x, y = P.getY(i) - at.y, z = P.getZ(i) - at.z, h = x * n.x + y * n.y + z * n.z; if (abs(h) > W * 2) continue; const px = x * u.x + y * u.y + z * u.z, py = x * w.x + y * w.y + z * w.z, q = hypot(px, py); if (q > r * 1.7 || (seen && q < r * .55)) continue; const e = clamp((v - weak(atan2(py, px)) * .8) * 3.2 + .25), k = 1 - abs(h + .3 * W * sin(atan2(py, px) * 13)) / W; if (e <= 0) continue; if (k > 0) C.setX(i, max(C.getX(i), e * min(1, k * 1.7))); B.setX(i, max(B.getX(i), e * (1.15 - abs(h) / W * .6))); } C.needsUpdate = B.needsUpdate = true;
  }
  /** Mark how far a part has torn, on both sides of the joint. zx: tearing the arm partway along instead. */
  function strain(p, v, zx) {
    if (p.kind === 'organ') return; const s0 = D.shellOf(p); if (p.sever) { const o = p.seam?.(); if (o) ring(o.m, V(0, -o.at, 0), V(0, -1, 0), .085, v); return; }
    if (zx) { if (s0) ring(s0.m, V(Math.sign(p.axis.x) * zx * p.out, 0, 0), V(1, 0, 0), .09, v); return; }
    if (p.soak && p.soak.geometry?.attributes.aCut && p.stump) ring(p.soak, p.stump.position, t3.copy(p.dir).normalize().clone(), p.wr, v, true); const m = p.skins[0]; if (m?.geometry.attributes.aCut && !m.isSkinnedMesh) ring(m, p.cap.position, p.dir.clone().applyQuaternion(q1.copy(p.homeQ).invert()), p.wr, v);
  }
  const putBack = s => { if (s && s.g.attributes.position.array.length === s.base.length) { s.g.attributes.position.array.set(s.base); s.g.attributes.position.needsUpdate = true; } };
  /** Skin near the joint stays with the body and stretches; where it has given way it springs back. */
  function stretch(p, h) {
    const m = p.skins[0]; if (!m || m.isSkinnedMesh || p.kind === 'organ' || p.kind === 'eye' || p.sever) return; const g = m.geometry, P = g.attributes.position; let s = h.st; if (!s || s.g !== g) { putBack(s); s = h.st = { g, base: P.array.slice(), L: [] }; const B = s.base, zx = h.zone?.x;
      if (zx) { for (let i = 0; i < P.count; i++) { const t = (abs(B[i * 3]) - zx) / .15 + .5; if (t > 0) s.L.push([i, step01(t), 4 * clamp(t) * (1 - clamp(t))]); } s.zx = zx; }
      else { const d = p.dir.clone().applyQuaternion(q1.copy(p.homeQ).invert()), c = p.cap.position, W = p.wr * 1.5, u = V(1, 0, 0); if (abs(d.x) > .8) u.set(0, 1, 0); u.addScaledVector(d, -u.dot(d)).normalize(); const w = V().crossVectors(d, u); for (let i = 0; i < P.count; i++) { t1.set(B[i * 3] - c.x, B[i * 3 + 1] - c.y, B[i * 3 + 2] - c.z); const q = t1.dot(d), px = t1.dot(u), py = t1.dot(w); if (q < W && hypot(px, py) < p.wr * 1.5) s.L.push([i, (1 - max(0, q) / W) ** 1.4, weak(atan2(py, px))]); } } }
    const A = P.array, B = s.base, e = h.tear || 0; A.set(B); if (s.zx) { t1.copy(h.pull || t1.set(0, 0, 0)); for (const [i, w, bell] of s.L) { const k = i * 3, sq = 1 - bell * min(.45, t1.length() * 1.6); A[k] = B[k] + t1.x * w; A[k + 1] = B[k + 1] * sq + t1.y * w; A[k + 2] = B[k + 2] * sq + t1.z * w; } for (const c of parts) if (c.on && c.parent === p.node && c.kind === 'finger') c.node.position.copy(c.home).add(t1); }
    else { t1.copy(p.node.position).sub(p.home).applyQuaternion(t2q.copy(p.node.quaternion).invert()); for (const [i, w, th] of s.L) { const k = i * 3, f = w * (1 - 1.12 * step01((e - th) * 9)); A[k] = B[k] - t1.x * f; A[k + 1] = B[k + 1] - t1.y * f; A[k + 2] = B[k + 2] - t1.z * f; } }
    P.needsUpdate = true;
  }
  const t2q = new THREE.Quaternion();
  function slack(p, h) { if (!h?.st) return; putBack(h.st); if (h.st.zx) for (const c of parts) if (c.on && c.parent === p.node && c.kind === 'finger') c.node.position.copy(c.home); h.st = null; }

  /* ---------- two fistfuls of a body ---------- */
  /** A hand closes on bare skin. */
  function grip(k, sh, at) { const a = dig(sh, sh.m.worldToLocal(at.clone())); hold[k] = { part: sh.p, grab: a.clone(), skin: { sh, a, n: grad(sh, a, V()), open: broken(sh, a, .1) }, tug: 0, t: 0, creak: 0, tear: 0, zone: null, armed: true }; return sh.p; }
  const back = h => { if (h?.skin?.base) { putBack(h.skin); h.skin.base = null; } };
  function skins(dt, hands) {
    for (const h of hold) back(h); const [A, B] = hold; for (const h of hold) if (h?.skin && (!shells.includes(h.skin.sh) || h.skin.sh.p !== h.part || !h.part.on)) h.skin = null;
    if (A?.skin && B?.skin && A.skin.sh === B.skin.sh) {                     // both hands on it: pull it in half
      const sh = A.skin.sh; sh.m.updateWorldMatrix(true, false); const a = t1.copy(A.skin.a).applyMatrix4(sh.m.matrixWorld).clone(), b = t2.copy(B.skin.a).applyMatrix4(sh.m.matrixWorld).clone(), sep = max(0, hands[0].p.distanceTo(hands[1].p) - a.distanceTo(b)), n = B.skin.a.clone().sub(A.skin.a), up = A.along ? A.along === 'y' : abs(n.y) > abs(n.x) * 1.1; n.copy(up ? UP : V(1, 0, 0)); const mid = A.skin.a.clone().add(B.skin.a).multiplyScalar(.5); let d = n.dot(mid); if (!up) d = clamp(d, -.035, .035) || .004; else d = clamp(d, -.56, -.3);
      A.tug = B.tug = sep; const f = clamp((sep / .22 - .3) / .7, 0, 1.5); A.tear = B.tear = min(1, max(A.tear, B.tear) + dt * f * .75); const at = mid.clone().multiplyScalar(0).addScaledVector(n, d); if (!up) at.y = -.42; at.z = .04;
      if (f > 0 && (A.creak -= dt) < 0) { A.creak = .13; split(sh, n, d, A.tear); emit({ t: 'split', p: sh.p.id, n: n.toArray(), d: r4(d), v: r4(A.tear) }); sfx('stretch', 1); if (random() < .6) sfx('crunch', .4 + A.tear * .5); const w = sh.m.localToWorld(at.clone().setZ(-.12)); spray(w, V(0, 0, -1).transformDirection(sh.m.matrixWorld), 4 + A.tear * 10, 1, .8, .005); D.shove(sh.p, V(rnd(-1, 1), 0, rnd(-1, 1)), .25); }
      if (A.tear >= 1) { A.ripped = B.ripped = true; const keep = [A, B]; halve(sh, n, d); for (const h of keep) { h.skin = null; h.rel = null; } for (const i of [0, 1]) if (hold[i] && hold[i].part.on) { hold[i].part.held = -1; hold[i] = null; } } return;
    }
    hold.forEach((h, k) => {
      if (!h?.skin) return; const s = h.skin, sh = s.sh; sh.m.updateWorldMatrix(true, false); const at = t1.copy(s.a).applyMatrix4(sh.m.matrixWorld).clone(), pull = V().subVectors(hands[k].p, at), d = h.tug = pull.length(), f = clamp((d / .2 - .35) / .65, 0, 1.5); h.tear += dt * f * (s.open ? 1.5 : .5);
      const R = .1, g = sh.m.geometry, P = g.attributes.position; s.g = g; s.base = P.array.slice(); const l = pull.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(inv.copy(sh.m.matrixWorld).invert())).clampLength(0, .13); for (let i = 0; i < P.count; i++) { const r = hypot(s.base[i * 3] - s.a.x, s.base[i * 3 + 1] - s.a.y, s.base[i * 3 + 2] - s.a.z); if (r > R) continue; const w = (1 - (r / R) ** 2) ** 2; P.array[i * 3] += l.x * w; P.array[i * 3 + 1] += l.y * w; P.array[i * 3 + 2] += l.z * w; } P.needsUpdate = true;
      if (f > 0 && (h.creak -= dt) < 0) { h.creak = .14; sfx('stretch', min(1, .4 + f)); if (h.tear > .4) { const C = g.attributes.aCut, B = g.attributes.aB; for (let i = 0; i < C.count; i++) { const x = s.base[i * 3] - s.a.x, y = s.base[i * 3 + 1] - s.a.y, r = hypot(x, y, s.base[i * 3 + 2] - s.a.z), e = clamp((h.tear - weak(atan2(y, x)) * .8) * 2.5); if (e > 0 && abs(r - .078) < .016) { C.setX(i, max(C.getX(i), e * (1 - abs(r - .078) / .016))); B.setX(i, max(B.getX(i), e)); } } C.needsUpdate = B.needsUpdate = true; spray(at, s.n.clone().transformDirection(sh.m.matrixWorld), 4, .7, .5, .0045); } }
      if (h.tear >= 1) { back(h); const c = peel(sh, s.a, k); h.skin = null; h.ripped = true; if (c) { h.part = c; c.held = k; c.v.set(0, 0, 0); h.grab = c.com.clone(); h.rel = null; h.zone = null; } else hold[k] = null; }
    });
  }
  /** Skin and meat part along a line across a body. */
  function split(sh, n, d, v) { const g = sh.m.geometry, P = g.attributes.position, C = g.attributes.aCut, B = g.attributes.aB, e = V(n.y, n.x, 0); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = x * e.x + y * e.y, h = abs(n.x * x + n.y * y - d + .007 * sin(q * 90) + .004 * sin(q * 210 + z * 80)); if (h > .04) continue; const a = clamp((v - weak(q * 16 + z * 11) * .85) * 3 + .2), W = .008 + .016 * v; if (a <= 0) continue; if (h < W) C.setX(i, max(C.getX(i), a * (1.2 - h / W * .7))); B.setX(i, max(B.getX(i), a * (1.2 - h * 22))); } C.needsUpdate = B.needsUpdate = true; }
  /** Tear a whole body in two; pulled apart sideways, the head splits with it. */
  function halve(sh, n, d) {
    const p = sh.p, p2 = D.cutPiece(sh, n, d, 'tear'); if (!p2) return null; const o = V(); p2.stump.updateWorldMatrix(true, false); o.set(0, 0, 1).transformDirection(p2.stump.matrixWorld); p2.v.addScaledVector(o, 1.3); p2.v.y += .5; const at = V().setFromMatrixPosition(p2.stump.matrixWorld);
    if (abs(n.x) > .5) { const arm = p.arms?.[p2.com.x > 0 ? 1 : 0]; if (arm && !arm.gone) { const a = arm.sever('tear'); if (a) a.v.copy(p2.v); } const hd = parts.find(q => q.kind === 'head' && q.on && q.own === p.own), s = hd && D.shellOf(hd); if (s) { const h2 = D.cutPiece(s, n, clamp(d, -.02, .02), 'tear'); if (h2) { h2.v.copy(p2.v).multiplyScalar(1.2); D.extra().gibs(at, UP, 4, 2, 3); } } }
    for (const k of ['rip', 'crunch', 'goo', 'smash']) sfx(k, 1); spray(at, UP, lite ? 80 : 190, 2.6, 2, .0078); D.extra().gibs(at, UP, lite ? 7 : 14, 2.4); return p2;
  }

  function step(dt, hands, free) {
    fists(dt, hands, free); for (let i = bleeders.length; i--;) { const b = bleeders[i]; if ((b.t -= dt) < 0 || !b.src.parent) { bleeders.splice(i, 1); continue; } if (random() < dt * 34 * min(1, b.t) * (.3 + max(0, sin(b.t * 8)))) { b.src.updateWorldMatrix(true, false); spray(b.src.localToWorld(b.a.clone()), t1.copy(b.n).transformDirection(b.src.matrixWorld).clone(), b.r > .04 ? 5 : 2, .9, .35, .005); } }
    return 0;
  }
  const clear = () => { bleeders.length = 0; trail.L = []; for (const h of hold) if (h) { back(h); h.st = null; } };
  return { fill, organs, expose, eject, show, onCut, carve, peel, slice, punch, nick, strain, stretch, slack, grip, skins, split, halve, step, clear, ragged, dig, grad, shape };
}
