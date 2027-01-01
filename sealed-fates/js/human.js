// People: a sculpted body on a 16-bone skeleton, a finer head, hair and hands, and procedural animation.
import * as THREE from 'three';
import { P, mirror, sculpt } from './sculpt.js';
import { model, MAT, FLASH, clamp, lerp } from './util.js';
import { AGES } from './data.js';

export const RACES = {
  human:  { name: 'Human', rarity: 'common', odds: 0, tip: 'Steady. Hunger falls 15% slower.', gut: .85 },
  gnome:  { name: 'Gnome', rarity: 'common', odds: 32, tip: 'Small and crafty. 25% more from every hit when gathering.', size: .8, head: 1.18, gather: 1.25 },
  orc:    { name: 'Orc', rarity: 'common', odds: 24, tip: 'Built for it. +25 health.', hp: 25, size: 1.05, skins: [0x7d9457, 0x627a48, 0x94a26a], tusks: 1 },
  elf:    { name: 'Elf', rarity: 'rare', odds: 18, tip: 'Quick. Runs 10% faster and bows hit 15% harder.', speed: 1.1, bow: 1.15, size: 1.03, ears: 1 },
  beast:  { name: 'Beastkin', rarity: 'rare', odds: 14, tip: 'A hunter. +12% weapon damage.', dmg: 1.12, skins: [0xb98a5c, 0x8c6748, 0xd8c3a5], fur: 1 },
  ember:  { name: 'Emberkin', rarity: 'legendary', odds: 7, tip: 'Horned and fire-blooded. Spells hit 30% harder.', magic: 1.3, skins: [0xb5513c, 0x8b3c44, 0x6b4a63], horns: 1 },
  stone:  { name: 'Stoneborn', rarity: 'legendary', odds: 5, tip: 'Winged and heavy. Takes 20% less damage and glides when jumping.', def: .8, glide: 1, skins: [0x8d96a3, 0x6d7683, 0xa69f97], wings: 1, horns: 1 } };
export const SKINS = [0xf3cfb3, 0xe0ac85, 0xc68a5f, 0x9a6440, 0x6f452d, 0x4a2e20];
export const HAIRC = [0x2a1d18, 0x5a3825, 0x9a5b2e, 0xd8b26a, 0xe9e4da, 0xa8351f, 0x3b4a6b];
export const HAIRS = ['Short', 'Long', 'Tied', 'Curly', 'Bald'];
export const CLOTH = [0x2f5d50, 0x7a2f2f, 0x37507c, 0x6d5a34, 0x4d3b63, 0x3a3d42];
export const baseLook = () => ({ race: 'human', build: 0, skin: 1, hair: 0, hairc: 1, cloth: 0, beard: 0 });
export const skinOf = l => (RACES[l.race].skins || SKINS)[l.skin % (RACES[l.race].skins || SKINS).length];

const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
// Left is +X because people face +Z.
const J = [[0, .96, 0], [0, 1.1, 0], [0, 1.28, 0], [0, 1.5, -.01], [.175, 1.43, -.01], [.325, 1.2, -.02], [.45, .985, .01], [-.175, 1.43, -.01], [-.325, 1.2, -.02], [-.45, .985, .01], [.095, .93, 0], [.11, .5, .01], [.115, .085, -.02], [-.095, .93, 0], [-.11, .5, .01], [-.115, .085, -.02]];
const PAR = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14];
const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

function bodyGeo(l, armor, lod) {
  const f = l.build, sk = skinOf(l), c = CLOTH[l.cloth], c2 = shade(c, .72), tr = 0x474a52, bo = 0x35261d, m = armor ? AGES[armor].tint : 0, lth = armor ? shade(m, .62) : 0x6b4a30, sh = f ? .155 : .182, W = f ? .88 : 1;
  const list = [
    P([0, .97, 0], [0, 1.02, 0], f ? .135 : .128, .122, c, { s: [1.12, 1, .84], k: .06, bone: 0 }), P([0, 1.08, .005], [0, 1.14, .005], .116 * W, .118 * W, c, { s: [1.08, 1, .82], k: .07, bone: 1 }),
    P([0, 1.24, .005], [0, 1.34, 0], .135 * W, .14 * W, c, { s: [1.18, 1, .84], k: .07, bone: 2 }), P([-sh * .75, 1.41, -.015], [sh * .75, 1.41, -.015], .056, .056, c, { k: .06, bone: 2 }),
    P([0, 1.42, -.015], [0, 1.53, -.005], .062, .05, sk, { k: .035, bone: 3 }), P([0, 1.462, -.005], null, .07, null, c2, { k: .01, bone: 2, s: [1, .22, .95], pri: .004 }),
    P([0, 1.035, 0], [0, 1.035, 0], .142 * W, null, 0x3a281c, { s: [1.1, .17, .92], k: .008, bone: 0, pri: .006 }), P([0, 1.035, .125 * W], null, .024, null, armor ? m : 0xb58b3c, { s: [1.1, 1, .5], k: .004, bone: 0, pri: .01 }),
    P([0, .9, 0], [0, .82, 0], .152, .178, c2, { s: [1.1, .6, .86], k: .03, bone: 0, pri: .03 }) ];
  if (f) list.push(...mirror([P([.062, 1.295, .075], null, .062, null, c, { k: .05, bone: 2 })])); else list.push(...mirror([P([.065, 1.32, .065], null, .068, null, c, { k: .06, bone: 2, s: [1.15, .8, .8] })]));
  list.push(...mirror([
    P([sh, 1.425, -.01], [.325, 1.2, -.02], (.054) * W, .043 * W, c, { k: .03, bone: 4, boneR: 7 }), P([.2, 1.415, -.01], null, .056 * W, null, c, { k: .035, bone: 4, boneR: 7 }),
    P([.3, 1.235, -.02], [.33, 1.19, -.02], .054, .052, c2, { k: .01, bone: 4, boneR: 7 }),
    P([.325, 1.2, -.02], [.37, 1.125, -.012], .043, .047 * W, sk, { k: .02, bone: 5, boneR: 8 }), P([.37, 1.125, -.012], [.452, .98, .01], .046 * W, .031, sk, { k: .02, bone: 5, boneR: 8 }),
    P([.395, 1.08, -.005], [.437, 1.007, .005], .05, .043, lth, { k: .006, bone: 5, boneR: 8 }),
    P([.09, .92, 0], [.108, .52, .01], .086, .058, tr, { k: .04, bone: 10, boneR: 13 }), P([.108, .5, .015], [.114, .33, -.012], .057, .057, tr, { k: .03, bone: 11, boneR: 14 }), P([.113, .34, -.014], [.115, .1, -.02], .056, .04, bo, { k: .02, bone: 11, boneR: 14 }),
    P([.112, .4, -.005], [.112, .37, -.008], .066, .064, shade(bo, 1.5), { k: .008, bone: 11, boneR: 14 }),
    P([.115, .06, -.035], [.125, .042, .12], .047, .038, bo, { k: .03, bone: 12, boneR: 15 }), P([.116, .015, -.03], [.126, .014, .125], .046, .042, 0x1f1611, { k: .01, s: [1, .42, 1], bone: 12, boneR: 15 })]));
  if (armor) {
    list.push(P([0, 1.3, .02], [0, 1.2, .025], .135 * W, .115 * W, m, { s: [1.12, 1, .96], k: .012, bone: 2, pri: .02 }), P([0, 1.28, .145], null, .028, null, armor > 4 ? 0x8af5e6 : 0xc8321f, { s: [1, 1.5, .5], k: .004, bone: 2, pri: .034 }));
    list.push(...mirror([P([.205, 1.45, -.01], [.25, 1.385, -.01], .07, .06, m, { k: .012, bone: 4, boneR: 7 }), P([.112, .47, .035], [.114, .2, .01], .058, .046, m, { k: .012, bone: 11, boneR: 14 }), P([.1, .535, .04], null, .058, null, m, { k: .01, bone: 11, boneR: 14 })]));
    if (armor > 2) list.push(...mirror([P([.24, 1.48, -.01], [.3, 1.56 + armor * .008, -.03], .035, .008, shade(m, 1.2), { k: .02, bone: 4, boneR: 7 })]));
  }
  return sculpt(list, .0165 * lod, { skin: true, fuzz: .0035 });
}
function headGeo(l, lod) {
  const sk = skinOf(l), R = RACES[l.race], hc = HAIRC[l.hairc], lip = new THREE.Color(sk).lerp(new THREE.Color(0xa03a3a), .38).getHex(), f = l.build, blush = new THREE.Color(sk).lerp(new THREE.Color(0xc8553f), .16).getHex(), k = .02;
  const a = [
    P([0, -.02, -.022], [0, .07, -.02], .052, .05, sk, { k: .03 }), P([0, .168, -.012], null, .083, null, sk, { s: [.9, 1.12, 1.13], k: .03 }), P([0, .1, .02], [0, .07, .05], .056, f ? .026 : .034, sk, { s: [.95, 1, 1], k: .04 }),
    P([-.03, .172, .066], [.03, .172, .066], .018, .018, sk, { k: .025 }), P([0, .158, .084], [0, .124, .101], .007, .0125, sk, { k: .018 }), P([0, .05, .072], null, .016, null, sk, { k: .025 }),
    ...mirror([P([.041, .121, .05], null, .021, null, blush, { k: .035 }), P([.052, .085, .02], [.025, .06, .055], .02, .016, sk, { k: .03 }), P([.0095, .1185, .095], null, .0075, null, sk, { k: .01 })]),
    ...mirror([P([.031, .148, .1], null, .0165, null, sk, { k: .016, cut: 1, s: [1.25, .8, 1] })]),
    P([-.007, .0895, .082], [.007, .0895, .082], .0052, .0052, lip, { k: .005, pri: .0008 }), P([-.007, .0802, .0812], [.007, .0802, .0812], .006, .006, lip, { k: .005, pri: .0008 }),
    ...mirror([P([.007, .0895, .082], [.021, .0857, .0765], .0052, .002, lip, { k: .004, pri: .0008 }), P([.007, .0802, .0812], [.0195, .0842, .0765], .006, .002, lip, { k: .004, pri: .0008 }), P([0, .0852, .0935], [.021, .0856, .0815], .0024, .0014, shade(lip, .5), { k: .002, cut: 1 }),
      P([.0185, .1535, .0835], [.031, .1578, .0885], .005, .0056, sk, { k: .004 }), P([.031, .1578, .0885], [.0445, .1515, .078], .0056, .0042, sk, { k: .004 }), P([.02, .1425, .083], [.042, .1425, .078], .0042, .0036, sk, { k: .005 }),
      P([.0145, .1725, .0905], [.031, .1785, .0885], .0036, .0042, shade(hc, .8), { k: .002, pri: .0012 }), P([.031, .1785, .0885], [.0475, .1735, .0745], .0042, .0022, shade(hc, .8), { k: .002, pri: .0012 })])];
  if (R.ears) a.push(...mirror([P([.078, .14, -.002], [.135, .195, -.045], .018, .004, sk, { s: [.55, 1, 1], k: .012 })]));
  else if (!R.fur) a.push(...mirror([P([.08, .15, -.008], [.081, .125, -.002], .018, .012, sk, { s: [.5, 1, 1], k: .01 }), P([.09, .143, -.002], null, .009, null, sk, { k: .006, cut: 1 })]));
  if (R.fur) a.push(...mirror([P([.055, .235, -.02], [.082, .3, -.03], .03, .008, sk, { s: [1, 1, .6], k: .015 })]), P([0, .1, .075], [0, .09, .1], .027, .022, shade(sk, 1.25), { k: .03 }), P([0, .118, .116], null, .011, null, 0x2a1b18, { k: .006 }));
  if (R.tusks) a.push(...mirror([P([.022, .078, .083], [.026, .1, .092], .0045, .0012, 0xf2ead6, { k: .001 })]), P([0, .068, .04], null, .05, null, sk, { k: .03 }));
  if (R.horns) a.push(...mirror([P([.045, .23, .02], [.085, .285, -.005], .017, .013, 0x3a2f33, { k: .01 }), P([.085, .285, -.005], [.088, .35, -.05], .0125, .003, 0x2a2226, { k: .008 })]));
  return sculpt(a, .0052 * lod, { fuzz: .0008 });
}
function hairGeo(l, lod) {
  const c = HAIRC[l.hairc], a = [], h = l.hair, d = shade(c, .8), cap = (r, t) => { a.push(P([0, .18, -.02], null, r, null, c, { s: [.97, 1.1, 1.13], k: .02 }), P([0, t, .115], null, .092, null, c, { s: [.92, 1.05, 1], k: .012, cut: 1 }), P([0, .055, .0], null, .1, null, c, { s: [1, .7, 1], k: .02, cut: 1 })); };
  if (h !== 4) cap(.092, .125);
  if (h === 0) for (let i = 0; i < 9; i++) { const q = (i - 4) * .019; const u = Math.sqrt(1 - (q / .09) ** 2); a.push(P([q, .187 + .082 * u, -.01], [q * 1.02 + .016, .187 + .046 * u, .03 + .062 * u], .018, .007, i % 2 ? c : d, { k: .012 })); }
  if (h === 1) { for (let i = 0; i < 11; i++) { const q = lerp(-1.95, 1.95, i / 10), x = Math.sin(q) * .083, z = -Math.cos(q) * .088 - .02; a.push(P([x * .93, .185, z], [x * 1.2, -.07 - (i % 3) * .025, z * 1.05 - .012], .022, .008, i % 2 ? c : d, { k: .016 })); } a.push(...mirror([P([.012, .262, .025], [.073, .17, .05], .013, .011, c, { k: .012 })])); }
  if (h === 2) { a.push(P([0, .235, -.105], null, .042, null, d, { k: .015 }), P([0, .22, -.13], [0, .08, -.15], .028, .006, c, { k: .02 }), ...mirror([P([.012, .262, .025], [.07, .185, .045], .012, .008, c, { k: .012 })])); }
  if (h === 3) for (let i = 0; i < 46; i++) { const y = 1 - i / 46 * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), q = i * 2.4, x = Math.cos(q) * r, z = Math.sin(q) * r; if (z > .35 && y < .5) continue; a.push(P([x * .093, .185 + y * .1, z * .105 - .02], null, .026, null, i % 3 ? c : d, { k: .006 })); }
  if (l.beard || l.race === 'gnome' && !l.build) { a.push(...mirror([P([.066, .12, .03], [.03, .058, .062], .016, .02, d, { k: .015 }), P([.006, .1035, .096], [.03, .09, .082], .006, .004, c, { k: .005 })]), P([0, .055, .07], [0, l.beard === 2 || l.race === 'gnome' ? -.06 : .025, .075], .026, .008, c, { k: .018 })); }
  return a.length ? sculpt(a, .0062 * lod, { fuzz: .004 }) : null;
}
const eyeGeo = memo('eye', () => { const a = []; for (const s of [1, -1]) a.push(['ico', [.0128, 3], 0xf1ebe3, [s * .031, .149, .0752]], ['cyl', [.0062, .0062, .002, 14], 0x4d7f8f, [s * .0305, .149, .0872], [1.57, 0, 0]], ['cyl', [.003, .003, .002, 10], 0x0d0b0b, [s * .0305, .149, .0879], [1.57, 0, 0]], ['cyl', [.0012, .0012, .001, 6], 0xffffff, [s * .0305 + .002, .1512, .0892], [1.57, 0, 0]]); return model(a); });

// Hands in "grip" space: a held rod runs along -Z, knuckles face -Y, back of the right hand is +X. Shared by VR and by bodies.
export function handGeo(skin, side, open, cuff = 0x6b4a30, lod = 1) {
  return memo(['hand', skin, side, open, cuff, lod].join(), () => {
    const a = [P([.03, .012, -.02], [.03, .016, .022], .024, .022, skin, { s: [.7, 1.25, 1], k: .018 }), P([.028, .04, .02], [.02, .1, .05], .023, .026, skin, { k: .02 }), P([.021, .088, .045], [.008, .17, .085], .033, .04, cuff, { k: .006 })];
    for (let i = 0; i < 4; i++) {
      const z = -.034 + i * .0215, L = [1, 1.1, 1.03, .85][i];
      if (open) a.push(P([.034, -.018, z], [.026, -.018 - .034 * L, z * 1.12], .0105, .0098, skin, { k: .008 }), P([.026, -.018 - .034 * L, z * 1.12], [.008, -.018 - .066 * L, z * 1.18], .0097, .0074, skin, { k: .004 }));
      else a.push(P([.034, -.014, z], [.014, -.036 * L, z], .0108, .0102, skin, { k: .006 }), P([.014, -.036 * L, z], [-.014, -.026 * L, z], .0102, .0094, skin, { k: .003 }), P([-.014, -.026 * L, z], [-.014, -.002, z], .0094, .0078, skin, { k: .003 }));
    }
    a.push(P([.026, .022, -.026], [.004, .03, -.05], .0135, .011, skin, { k: .014 }), open ? P([.004, .03, -.05], [-.016, .018, -.072], .011, .0082, skin, { k: .004 }) : P([.004, .03, -.05], [-.02, .01, -.05], .011, .0085, skin, { k: .004 }));
    if (side < 0) for (const p of a) { p.a = [-p.a[0], p.a[1], p.a[2]]; p.b = [-p.b[0], p.b[1], p.b[2]]; }
    return sculpt(a, .0052 * lod, { fuzz: .002 });
  });
}
const wingGeo = memo('wing', () => { // ribs plus a curved membrane, mirrored
  const parts = [], g0 = [];
  const tips = [[.34, .62, -.3], [.66, .36, -.36], [.74, -.02, -.34], [.58, -.34, -.26], [.3, -.52, -.14]], el = [.26, .5, -.2];
  for (const s of [1, -1]) { g0.push(P([s * .05, 0, -.1], [s * el[0], el[1], el[2]], .026, .02, 0x3f444e, { k: .01 })); tips.forEach(t => g0.push(P([s * el[0], el[1], el[2]], [s * t[0], t[1], t[2]], .015, .004, 0x3f444e, { k: .012 }))); }
  const bones = sculpt(g0, .014), V = [], I = [];
  for (const s of [1, -1]) { const b = V.length / 3, rim = tips.flatMap((t, i) => i ? [[0, 1, 2].map(k => ((t[k] + tips[i - 1][k]) / 2) * .8 + el[k] * .2), t] : [t]), pts = [el, ...rim, [.12, -.2, -.12], [.05, -.12, -.1], [.05, 0, -.1]]; pts.forEach(p => V.push(s * p[0], p[1], p[2])); for (let i = 1; i < pts.length - 1; i++) I.push(b, b + i, b + i + 1); }
  const skin = new THREE.BufferGeometry(); skin.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); skin.setIndex(I); skin.computeVertexNormals(); return { bones, skin };
});
const wingMat = new THREE.MeshLambertMaterial({ color: 0x565c69, side: THREE.DoubleSide });
const _e = new THREE.Euler();

export class Human {
  constructor(look, armor = 0, lod = 1) { this.lod = lod; this.root = new THREE.Group(); this.phase = 0; this.swing = 1; this.set(look, armor); }
  set(look, armor = 0) {
    const key = JSON.stringify(look) + armor; if (key === this.key) return; this.key = key; this.root.clear();
    const R = RACES[look.race], sk = skinOf(look), L = this.lod, b = this.b = J.map(() => new THREE.Bone());
    J.forEach((p, i) => { const q = PAR[i] < 0 ? [0, 0, 0] : J[PAR[i]]; b[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (i) b[PAR[i]].add(b[i]); });
    this.parts = []; const add = (g, par, m = MAT) => { const o = new THREE.Mesh(g, m); o.castShadow = true; par.add(o); this.parts.push(o); return o; };
    const body = new THREE.SkinnedMesh(memo('b' + [skinOf(look), look.build, look.cloth, armor, L], () => bodyGeo(look, armor, L)), MAT); body.castShadow = true; body.frustumCulled = false; body.add(b[0]); body.updateMatrixWorld(true); body.bind(new THREE.Skeleton(b)); this.root.add(body); this.parts.push(body);
    this.head = new THREE.Group(); b[3].add(this.head); this.head.scale.setScalar(R.head || 1);
    add(memo('h' + [look.race, sk, look.hairc, look.build, L], () => headGeo(look, L)), this.head); add(eyeGeo, this.head); const hg = memo('hr' + [look.hair, look.hairc, look.beard, look.race === 'gnome', look.build, L], () => hairGeo(look, L)); if (hg) add(hg, this.head);
    const cuff = armor ? shade(AGES[armor].tint, .62) : 0x6b4a30;
    this.grip = new THREE.Group(); this.gripL = new THREE.Group(); b[9].add(this.grip); b[6].add(this.gripL); this.grip.position.set(-.035, -.07, .012); this.gripL.position.set(.035, -.07, .012); this.grip.rotation.set(.35, Math.PI, .5); this.gripL.rotation.set(.35, Math.PI, -.5);
    add(handGeo(sk, 1, false, cuff, L), this.grip); add(handGeo(sk, -1, true, cuff, L), this.gripL); this.tool = new THREE.Group(); this.grip.add(this.tool); this.bow = new THREE.Group(); this.gripL.add(this.bow);
    if (R.wings) { const w = this.wing = new THREE.Group(); w.position.set(0, .1, 0); add(wingGeo.bones, w); add(wingGeo.skin, w, wingMat); b[2].add(w); } else this.wing = null;
    this.root.scale.setScalar(R.size || 1); this.mats = this.parts.map(p => p.material);
  }
  flash(on) { if (on !== this.fl) { this.fl = on; this.parts.forEach((p, i) => { p.material = on ? FLASH : this.mats[i]; }); } }
  attack() { this.swing = 0; }
  // speed in m/s along the facing direction; s.air, s.cast, s.draw, s.lookUp are 0..1-ish
  update(dt, speed = 0, s = {}) {
    const b = this.b, run = clamp(Math.abs(speed) / 6.5, 0, 1), mv = clamp(Math.abs(speed) / 1.6, 0, 1); this.phase += dt * (3 + Math.abs(speed) * 1.55) * (speed < 0 ? -1 : 1); this.t = (this.t || 0) + dt;
    const p = this.phase, sn = Math.sin(p), A = lerp(.42, .85, run) * mv, br = Math.sin(this.t * 1.7), set = (i, x, y = 0, z = 0) => { const q = 1 - Math.exp(-dt * 18); b[i].rotation.x += (x - b[i].rotation.x) * q; b[i].rotation.y += (y - b[i].rotation.y) * q; b[i].rotation.z += (z - b[i].rotation.z) * q; };
    const knee = o => Math.max(0, Math.sin(p + o)) * lerp(.7, 1.45, run) * mv;
    if (s.air) { set(10, -.7); set(11, 1); set(13, .15); set(14, .6); } else { set(10, -sn * A); set(11, knee(Math.PI * 1.45) + .05); set(13, sn * A); set(14, knee(Math.PI * .45) + .05); }
    set(12, -b[10].rotation.x * .25); set(15, -b[13].rotation.x * .25);
    b[0].position.y = J[0][1] - Math.abs(Math.cos(p)) * .035 * mv - (s.low || 0) * .35; set(0, run * .1, sn * .1 * mv, 0); set(1, run * .08 + br * .012, -sn * .08 * mv); set(2, br * .018, -sn * .1 * mv); set(3, -run * .15 - (s.lookUp || 0) * .5, (s.lookY || 0), 0);
    set(4, sn * A * .9 - run * .2, 0, -.5); set(5, -lerp(.18, 1.25, run * mv)); const hold = s.hold ? -.45 : 0; set(7, -sn * A * .9 - run * .2 + hold, 0, .5); set(8, -lerp(.18, 1.25, run * mv) + hold * .9);
    if (this.swing < 1) { this.swing += dt * 2.6; const q = this.swing, up = q < .3 ? q / .3 : 1 - clamp((q - .3) / .3, 0, 1); b[7].rotation.x = lerp(-.7, -2.6, up); b[7].rotation.z = .35; b[8].rotation.x = lerp(-.15, -1.2, up); b[2].rotation.y = lerp(-.35, .45, 1 - up) * (q < .8 ? 1 : 0); b[1].rotation.x = lerp(.25, -.08, up); }
    if (s.cast) { b[4].rotation.x = -1.5; b[5].rotation.x = -.1; } if (s.draw) { b[4].rotation.set(-1.5, 0, -.25); b[5].rotation.x = 0; b[7].rotation.set(-1.45, 0, .2); b[8].rotation.x = -2 * s.draw; b[2].rotation.y = -.5; b[3].rotation.y = .5; }
    if (this.wing) this.wing.rotation.x = Math.sin(this.t * (s.air ? 9 : 1.5)) * (s.air ? .35 : .05);
  }
}
