// What you hold. Tools run along -Z with the working edge towards -Y, which matches a VR controller grip.
import * as THREE from 'three';
import { model, MAT } from './util.js';
import { P as S, sculpt } from './sculpt.js';
import { AGES } from './data.js';
const wood = 0x6b4629, wrap = 0x3a281c, X = [1.5708, 0, 0], cache = {};
const SHAPE = {
  axe: t => [['cyl', [.016, .019, .62, 10], wood, [0, 0, -.2], X], ['cyl', [.022, .022, .13, 10], wrap, [0, 0, 0], X], sculpt([S([0, .035, -.46], [0, -.02, -.46], .034, .03, t, { k: .02 }), S([0, -.02, -.46], [0, -.1, -.4], .026, .016, t, { s: [.5, 1, 1], k: .03 }), S([0, -.02, -.46], [0, -.1, -.525], .026, .016, t, { s: [.5, 1, 1], k: .03 }), S([0, -.06, -.46], [0, -.12, -.46], .03, .022, t, { s: [.4, 1, 1], k: .03 }), S([0, -.115, -.385], [0, -.132, -.46], .013, .013, 0xf2f2ee, { s: [.45, 1, 1], k: .012 }), S([0, -.132, -.46], [0, -.115, -.54], .013, .013, 0xf2f2ee, { s: [.45, 1, 1], k: .012 })], .0075)],
  pick: t => [['cyl', [.016, .019, .66, 10], wood, [0, 0, -.22], X], ['cyl', [.022, .022, .13, 10], wrap, [0, 0, 0], X], ['cyl', [.03, .03, .07, 10], t, [0, 0, -.5], X], ['cone', [.028, .27, 9], t, [0, -.14, -.475], [Math.PI - .18, 0, 0]], ['cone', [.028, .24, 9], t, [0, .125, -.478], [.18, 0, 0]]],
  sword: t => [['cyl', [.015, .017, .2, 10], wrap, [0, 0, 0], X], ['ico', [.03, 2], 0xb58b3c, [0, 0, .115]], ['cyl', [.014, .014, .22, 10], 0xb58b3c, [0, 0, -.11]], ['ico', [.022, 1], 0xc8321f, [0, 0, -.11], [0, 0, 0], [1.2, 1.2, 1]], ['cyl', [.033, .037, .72, 4], t, [0, 0, -.48], [1.5708, 0, 0], [.34, 1, 1]], ['cone', [.033, .13, 4], t, [0, 0, -.905], [-1.5708, 0, 0], [.34, 1, 1]]],
  cooked: () => [['cyl', [.014, .016, .2, 8], 0xefe6d4, [0, 0, 0], X], ['ico', [.07, 2], 0x8f4f26, [0, 0, -.15], [0, 0, 0], [.85, .85, 1.2]]], bandage: () => [['cyl', [.04, .04, .07, 14], 0xefe7d8, [0, -.02, -.06], [0, 0, 1.57]], ['box', [.073, .03, .012], 0xc8321f, [0, -.02, -.1]]] };
export function toolGeo(kind, tier = 1) { return cache[kind + tier] ??= SHAPE[kind] ? model(SHAPE[kind](AGES[tier].tint)) : null; }
export class Bow { // grip at the origin, arrow flies along -Z, string on the +Z side
  constructor() {
    this.root = new THREE.Group(); this.limbs = new THREE.Mesh(new THREE.BufferGeometry(), MAT); this.root.add(this.limbs);
    this.sg = new THREE.BufferGeometry(); this.sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, .6, .2, 0, 0, .2, 0, -.6, .2]), 3)); const string = new THREE.Line(this.sg, new THREE.LineBasicMaterial({ color: 0xf2eadc })); string.frustumCulled = false; this.root.add(string);
    this.arrow = new THREE.Mesh(model([['cyl', [.006, .006, .74, 7], 0xc9a671, [0, 0, -.37], X], ['cone', [.016, .06, 8], 0xd8dde2, [0, 0, -.76], [-1.5708, 0, 0]], ['box', [.05, .003, .09], 0xc8321f, [0, 0, -.06]]]), MAT); this.root.add(this.arrow); this.set(1); this.pull(0);
  }
  set(t) { if (t === this.t) return; this.t = t; const q = []; for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const a = i / 7, b = (i + 1) / 7, f = u => [0, s * u * .6, u * u * .2], [, y0, z0] = f(a), [, y1, z1] = f(b); q.push(['cyl', [.017 - a * .009, .017 - a * .009, Math.hypot(y1 - y0, z1 - z0) * 1.15, 8], i < 2 ? wrap : AGES[t].tint, [0, (y0 + y1) / 2, (z0 + z1) / 2], [Math.atan2(z1 - z0, y1 - y0), 0, 0]]); } this.limbs.geometry = model(q); }
  pull(k, nocked) { this.sg.attributes.position.setZ(1, .2 + k * .45); this.sg.attributes.position.needsUpdate = true; this.arrow.visible = !!nocked; this.arrow.position.z = .2 + k * .45; }
}
