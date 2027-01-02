// The player's own hands: a palm, three fingers and a thumb that bend, and that can be pulled off like the dummy's.
import * as THREE from 'three';
import { ell, cap, join, fade, skinTone, upperField, foreField } from './gorilla.js?v=10';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, exp, sin, hypot } = Math, X = V(1, 0, 0);
export const HS = .88, JZ = -.078;                                          // hand size, and where the fingers start
const LEN = [.108, .135, .12, .088], RAD = [.034, .0365, .036, .035], smooth = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const INDEX = 2, THUMB = 3, ORDER = [2, 1, 0, 3];                     // finger next to the thumb, thumb, and which to lose first
const TJ = [.083, .0, -.012], TD = V(.66, -.1, -.74).normalize();            // thumb joint and direction (thumb on +x before mirroring)

const palmF = s => (x, y, z) => {                                           // palm faces -Y, fingers run along -Z
  const a = x * -s; let d = ell(a, y, z, [0, .014, .01], [.1, .056, .095]);
  for (let i = 0; i < 3; i++) { const c = (i - 1) * .066; d = join(d, cap(a, y, z, [c * .85, .014, -.01], [c, .016, JZ], .034, RAD[i]), .024); }
  d = max(d, JZ - z);
  const t = max(cap(a, y, z, [.03, .004, .03], TJ, .034, RAD[3]), (a - TJ[0]) * TD.x + (y - TJ[1]) * TD.y + (z - TJ[2]) * TD.z);
  return join(d, t, .03);
};

/** who: true for the player, 'fr' for the friend playing along. */
export function makeHands(ape, dummy, lite, who = true) {
  const pre = who === true ? 'my' : 'fr', whose = who === true ? 'your' : "friend's";
  const { skinMesh, skinMat, tint, clean, wound, snapped, part } = dummy.kit, skins = [], cell = lite ? .0135 : .0105;
  const bend = skinMat.clone(); bend.onBeforeCompile = skinMat.onBeforeCompile;
  const all = () => [1, 0];
  const hands = [-1, 1].map((s, k) => {
    const hand = ape.arms[k].hand; hand.scale.setScalar(HS);
    const palm = skinMesh(palmF(s), [-.16, -.08, JZ - .03], [.16, .1, .14], cell * 1.15, (x, y, z) => [fade(z - .05, .012), 0], true); palm.name = hand.name + '_palm'; hand.add(palm); skins.push(palm);
    const digits = [0, 1, 2, 3].map(i => {
      const L = LEN[i], r = RAD[i], thumb = i === THUMB, pos = thumb ? V(-s * TJ[0], TJ[1], TJ[2]) : V(-s * (i - 1) * .066, .016, JZ), dir = thumb ? V(-s * TD.x, TD.y, TD.z) : V(-s * (i - 1) * .07, 0, -1).normalize();
      const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), dir, V(thumb ? -s * -.45 : 0, 1, 0)));
      const made = skinMesh((x, y, z) => cap(x, y, z, [0, 0, 0], [0, -.002, -L], r, r * .93), [-.06, -.06, -L - .055], [.06, .06, .055], cell, all, true), g = made.geometry, P = g.attributes.position, n = P.count;
      // two knuckles inside the finger, with soft weights so it bends like rubber
      const A = -L * .42, B = -L * .76, id = new Uint16Array(n * 4), w = new Float32Array(n * 4), base = P.array.slice(), cut = base.slice();
      for (let v = 0; v < n; v++) { const z = P.getZ(v), a = smooth(A + .02, A - .02, z), b = smooth(B + .016, B - .016, z); id.set([0, 1, 2, 0], v * 4); w.set([1 - a, a * (1 - b), a * b, 0], v * 4); cut[v * 3 + 2] = min(.01, cut[v * 3 + 2]); }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(id, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
      const m = new THREE.SkinnedMesh(g, bend), b0 = new THREE.Bone(), b1 = new THREE.Bone(), b2 = new THREE.Bone(); m.name = `${hand.name}_digit${i}`; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; b1.position.z = A; b2.position.z = B - A; b0.add(b1); b1.add(b2); m.add(b0); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton([b0, b1, b2])); skins.push(m);
      const stump = wound(hand, pos.clone().addScaledVector(dir, -.002), dir, r * .98, 'digit').add(snapped(.0115, .024, .8)); stump.visible = false;
      const p = part(`${pre}${k ? 'R' : 'L'}${i}`, 'finger', hand, pos, [m], stump, q => { const c = wound(q, V(0, 0, .008), V(0, 0, 1), r, 'digit').add(snapped(.012, .05, 1.2)); c.visible = false; return c; },
        { quat, need: .13, pts: [V(0, 0, -L * .3), V(0, 0, -L * .9)], rad: .085, aim: .042, com: V(0, 0, -L * .5), col: [[V(0, 0, -.02), r], [V(0, 0, -L), r]], I: .004, power: .22, dir, label: thumb ? whose + ' thumb' : whose + ' finger', soak: palm, small: true, wr: r, sr: .055, run2: .04, own: who, side: k, k: HS });
      p.pen = new THREE.Matrix4().compose(V(0, -.005, -.1), new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), V(0, .34, .94).normalize()), V(1, 1, 1));
      p.onRip = off => { P.array.set(off ? cut : base); P.needsUpdate = true; if (!off) { clean(m); p.wet = p.shown = 0; } };
      return Object.assign(p, { m, b1, b2, L, r, curl: 0, wet: 0, shown: 0, tip: V() });
    });
    return { s, k, palm, digits, want: [0, 0, 0, 0], gone: 0 };
  });
  const limbs = hands.map(h => growArm(h));

  const fur = new THREE.Color(), base = new THREE.Color(), skin = new THREE.Color(), c = new THREE.Color();
  function setFur(hex) { base.set(hex); skinTone(base, skin); for (const m of [...skins, ...dummy.parts.filter(p => p.dyn && p.own === who).flatMap(p => p.skins)]) { const a = m.geometry.attributes.color, w = m.geometry.userData.skin; for (let i = 0; i < a.count; i++) { c.copy(base).lerp(skin, w[i]); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; } }
  /* ---------- the arm behind the hand: a forearm and an upper arm that can come off at the wrist, elbow or shoulder, or wherever a blade goes ---------- */
  function growArm(h) {
    const { k, s } = h, arm = ape.arms[k], H = arm.hand, ghost = new THREE.Group(), kit = dummy.kit, bone = (x, z, r, a, b) => ({ a: V(x, a, z), b: V(x, b, z), r }), none = () => [0, 0], Y = V(0, 1, 0), away = { H, ghost };
    const make = (name, node, f, hi, cutAt, label, sk, pts) => {
      const c = lite ? .025 : .0185, lo = [-.19, -.62, -.2], m = skinMesh(f, lo, hi, c, none, true); m.name = node.name + '_skin'; node.add(m); skins.push(m); const sh = { m, f, f0: f, lo, hi, kerfs: [], side: who === true ? k : 'fr' };
      const p = { name: `${pre}${k ? 'R' : 'L'}${name}`, kind: 'limb', limb: true, bake: true, own: who, side: k, label, node, parent: ape.root, home: V(), homeQ: new THREE.Quaternion(), skins: [m], soak: m, stump: new THREE.Group(), cap: new THREE.Group(), on: true, held: -1, v: V(), w: V(), still: 0, bleed: 0, t: 0, k: 1, need: .22, pts, rad: .13, aim: .08, anchor: V(), com: V(0, -.25, 0), col: [0, .12, .24, .36, .46].map(y => [V(0, -y, 0), .085]), I: .05, dir: V(0, -1, 0), axis: Y, sk, wr: .08, sr: .12 };
      p.cutAt = cutAt; p.id = p.name; sh.fs = f; sh.p = p; kit.shells.push(sh); kit.parts.push(p); p.onMend = () => { p.gone = false; }; return Object.assign(p, { sh });
    };
    const upper = make('upper', arm.upper, upperField, [.19, .17, .19], .07, whose + ' whole arm', [bone(0, 0, .028, -.01, -.45)], [V(0, -.1, 0), V(0, -.2, 0), V(0, -.3, 0)]);
    const fore = make('fore', arm.fore, foreField, [.19, .15, .19], .425, whose + ' forearm', [bone(.026, .01, .0175, -.01, -.46), bone(-.026, -.008, .016, -.01, -.46)], [V(0, -.12, 0), V(0, -.22, 0), V(0, -.32, 0)]);
    const hand = { ...fore, name: `${pre}${k ? 'R' : 'L'}hand`, id: `${pre}${k ? 'R' : 'L'}hand`, label: whose + ' hand', node: H, home: V(), homeQ: new THREE.Quaternion(), skins: [h.palm], soak: h.palm, stump: new THREE.Group(), cap: new THREE.Group(), v: V(), w: V(), pts: [V(0, .01, .04), V(0, .01, -.02)], rad: .1, bake: false, sh: null }; kit.parts.push(hand);
    upper.sever = how => kit.cutPiece(upper.sh, V(0, -1, 0), upper.cutAt, how);                       // leave a stub at the shoulder
    fore.sever = how => kit.cutPiece(upper.sh, V(0, -1, 0), .41, how);
    hand.sever = how => kit.cutPiece(fore.sh, V(0, -1, 0), fore.cutAt, how);
    const join2 = (n2, p2, obj, pts, r) => { n2.updateWorldMatrix(true, false); obj.updateWorldMatrix(true, false); for (const v of pts) { const w = n2.worldToLocal(obj.localToWorld(v.clone())); p2.col.push([w, r]); p2.pts.push(w.clone()); } n2.attach(obj); };
    const takeHand = (n2, p2) => { if (hand.gone) return; hand.gone = true; ghost.position.copy(H.position); ghost.quaternion.copy(H.quaternion); join2(n2, p2, H, [V(0, .01, .04), V(0, .01, -.07)], .05); arm.hand = ghost; for (const d of h.digits) if (d.on) p2.col.push([p2.node.worldToLocal(d.node.localToWorld(V(0, 0, -d.L))), .032]); };
    fore.follow = (n2, p2) => { takeHand(n2, p2); p2.label = whose + ' hand'; fore.short = true; h.gone = max(h.gone, 1); };
    upper.follow = (n2, p2) => {
      if (!fore.gone) { fore.gone = true; const F = arm.fore, G = new THREE.Group(); F.updateWorldMatrix(true, false); F.matrixWorld.decompose(G.position, G.quaternion, G.scale); ape.root.add(G); for (const c of [...F.children]) G.add(c); for (const q of kit.parts) if (q.dyn && q.stump.parent === G) q.parent = G; join2(n2, p2, G, [V(0, -.08, 0), V(0, -.24, 0), V(0, -.4, 0)], .08); }
      takeHand(n2, p2); upper.gone = true; p2.label = whose + ' arm'; h.gone = 2;
    };
    hand.onMend = () => { hand.gone = false; fore.short = false; h.gone = 0; arm.hand = H; ape.root.add(H); H.scale.setScalar(HS); H.position.copy(ghost.position); }; for (const p of [upper, fore, hand]) kit.remember(p);
    return { upper, fore, hand, away };
  }
  /** The arms move every frame, so a limb's resting place is wherever it was just posed. */
  const sync = () => { for (const L of limbs) for (const p of [L.upper, L.fore, L.hand]) if (!p.gone) { p.home.copy(p.node.position); p.homeQ.copy(p.node.quaternion); p.spring = 0; } };
  const wash = () => { skins.forEach(clean); for (const h of hands) for (const d of h.digits) d.wet = d.shown = 0; };
  /** Red up one hand after a rip. */
  function bloody(k, amt) { const H = hands[k]; for (const m of [H.palm, ...H.digits.map(d => d.m)]) { const B = m.geometry.attributes.aB, P = m.geometry.attributes.position; for (let i = 0; i < B.count; i++) { const n = .5 + .5 * sin(P.getX(i) * 70 + P.getZ(i) * 43) * sin(P.getZ(i) * 61 - P.getX(i) * 29), v = min(.9, amt * n * (P.getY(i) < .02 ? 1.3 : .6) * (m === H.palm && P.getZ(i) > .05 ? .4 : 1)); if (v > B.getX(i)) B.setX(i, v); } B.needsUpdate = true; } }
  /** Colour a fingertip to match how much blood is left on it. */
  function dipped(d) { if (Math.abs(d.shown - d.wet) < .12 && !(d.wet === 0 && d.shown > 0)) return; const drop = d.wet < d.shown; d.shown = d.wet; const B = d.m.geometry.attributes.aB, P = d.m.geometry.attributes.position, v = d.wet > 0 ? .5 + .6 * d.wet : .38; for (let i = 0; i < B.count; i++) { const t = smooth(-d.L * .45, -d.L * .7, P.getZ(i)) * v; if (t > 0 && (drop || t > B.getX(i))) B.setX(i, t); } B.needsUpdate = true; }

  /** want: how far each finger curls, 0 open to 1 fist. */
  function pose(dt, clock) {
    for (const h of hands) h.digits.forEach((d, i) => {
      d.curl += (h.want[i] - d.curl) * (1 - exp(-22 * dt)); if (!d.on || d.held >= 0 || d.spring > 0) { const t = d.held >= 0 && !d.on ? .15 : d.on ? 0 : .3; d.b1.rotation.x += (-t - d.b1.rotation.x) * .15; d.b2.rotation.x = d.b1.rotation.x * .7; return; }
      const c = d.curl, th = i === THUMB; d.node.quaternion.copy(d.homeQ).multiply(q.setFromAxisAngle(X, th ? -.55 * c : -.05 - 1.12 * c)); d.b1.rotation.x = -(th ? .05 + .8 * c : .1 + 1.5 * c); d.b2.rotation.x = -(th ? .05 + .7 * c : .06 + .95 * c);
    });
  }
  const q = new THREE.Quaternion();
  /** World position of each fingertip (or of the torn end of a loose finger). */
  const tip = d => d.b2.updateWorldMatrix(true, false) || d.tip.set(0, -.006, -d.L * .24 - d.r * .6).applyMatrix4(d.b2.matrixWorld);
  return { hands, limbs, sync, gone: k => hands[k].gone, pose, setFur, wash, bloody, dipped, tip, skins };
}
