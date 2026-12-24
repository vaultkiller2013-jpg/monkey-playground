// Everything that is only there at Christmas: the giant tree with its ramp, fairy lights, candy canes, snow monkeys, presents,
// the lobby's tree and fireplace, the gingerbread trim on the coin shop, falling snow, and Santa in the sky.
// It is all merged into a few pieces, one for each part of the map, so a headset draws it in a handful of steps. xmas-plan.js has the switch.
import { LITE } from './device.js';
import * as T from 'three';
import { plank, rod, createShapes } from './shapes.js';
import { F, inFacility } from './facility-plan.js';
import { SHOP, inShop } from './shop-plan.js';
import { S as SECTOR } from './sector-plan.js';
import { TREE, FIRE, RED, GREEN } from './xmas-plan.js';
import { perform, CAROL } from './music.js';
import { loudness } from './os.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v(0, 1, 0), PI = Math.PI, TAU = PI * 2, { lerp, clamp } = T.MathUtils;
let seed = 25; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; }, pick = a => a[Math.floor(R(0, a.length))];
const WHITE = 0xf4f7ff, GOLD = 0xffc52e, WOOD = 0x6b4526, LIGHTS = [0xff2a1c, 0x22e04a, 0xffb01c, 0x2f7bff, 0xff4fc0], WARM = [0xffb648];
export const GIANT = { x: .6, z: .4, h: 11.7, r: 3, deck: 10.4 }; // the giant tree in the clearing
const STAR = v(GIANT.x, 0, GIANT.z), MONKEYS = [[-5.4, 1.5, 1, 1.2, RED], [-6.3, 2.3, .62, 1, 0x2458b8], [4.4, 15.8, 1.05, -2.6, GREEN], [6.9, -.6, .95, -1.4, 0x7a2fa8], [7.8, -23, 1, -.9, RED]]; // the snow monkeys: x, z, size, the way they look, scarf

// ---- shapes are thrown on heaps, and every heap becomes one mesh
const tint = new T.Color(), m4 = new T.Matrix4();
class Heap {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  add(g, c, at) { // c: a color, or a function of the middle of each triangle
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, cs = [];
    for (let i = 0; i < p.count; i += 3) { if (typeof c === 'function') tint.set(c((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)); else tint.set(c); for (let j = 0; j < 3; j++) cs.push(tint.r, tint.g, tint.b); }
    if (at) g.applyMatrix4(at); for (const [to, from] of [[this.pos, p.array], [this.nor, n.array], [this.col, cs]]) for (const q of from) to.push(q); return this;
  }
  // Shiny things get a highlight that is painted on, so everything can share one simple material. room: also paints the light of
  // the lobby, which then matches the baked light there and costs nothing
  paint(gloss, room) { const n = this.nor, c = this.col; for (let i = 0; i < n.length; i += 3) { const k = room ? .66 + .2 * n[i + 1] - .1 * n[i] + .1 * n[i + 2] : 1, h = gloss ? Math.max(0, (room ? -.45 : .3) * n[i] + .75 * n[i + 1] + .48 * n[i + 2]) ** 14 * .55 : 0; c[i] = c[i] * k * (room ? 1.06 : 1) + h; c[i + 1] = c[i + 1] * k + h * .95; c[i + 2] = c[i + 2] * k * (room ? .9 : 1) + h * (room ? .8 : 1); } return this; }
  take(o) { for (const k of ['pos', 'nor', 'col']) { for (const q of o[k]) this[k].push(q); o[k] = []; } return this; }
  mesh(mat, cast) {
    const g = new T.BufferGeometry(), small = (a, k, C) => { const out = new C(a.length); for (let i = 0; i < a.length; i++) out[i] = Math.round(clamp(a[i], -1, 1) * k); return new T.BufferAttribute(out, 3, true); }; g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', small(this.nor, 32767, Int16Array)); g.setAttribute('color', small(this.col, 65535, Uint16Array)); this.pos = this.nor = this.col = []; const m = new T.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m;
  }
}
const place = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new T.Matrix4().compose(v(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), v(s, s, s));

// ---- fairy lights: every bulb is a tiny gem with a bright middle, and a soft glow around it. They twinkle on the graphics card
const time = { value: 0 }, party = { value: 0 }, eye = { value: v() };
const TWINKLE = 'uniform float uT,uParty;float glint(float p){float a=.62+.38*sin(uT*1.7+p*6.283);return mix(a,step(.5,fract(p*5.+uT*2.6))*1.9,uParty);}';
const lightMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uT: time, uParty: party }, vertexShader: `${TWINKLE}
  attribute vec3 hue;attribute vec4 at;attribute float wide;varying vec3 vC,vN;varying float vK;void main(){vec4 p=modelViewMatrix*vec4(at.xyz,1.);float far=-p.z,g=glint(at.w);vN=position;vK=wide;
    if(wide>0.){vC=hue*g*.36*(1.-smoothstep(18.,46.,far))*smoothstep(.5,4.,far);p.xy+=position.xy*wide*length(viewMatrix[0].xyz);p.z+=.06;gl_Position=far>46.?vec4(2.,2.,2.,1.):projectionMatrix*p;}
    else{vC=hue*g*(1.-.6*smoothstep(30.,90.,far));vN=normalMatrix*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(at.xyz+position,1.);}}`,
  fragmentShader: `varying vec3 vC,vN;varying float vK;void main(){if(vK>0.){float d=max(0.,1.-length(vN.xy));gl_FragColor=vec4(vC*d*d,0.);}else{float k=clamp(normalize(vN).z,0.,1.);gl_FragColor=vec4(vC*(.55+.75*k)+k*k*k*.45*(vC+.25),1.);}
  #include <colorspace_fragment>
  }` });
class Lights {
  constructor() { this.list = []; }
  add(x, y, z, c, s = .034, halo = s * 4.4) { this.list.push([x, y, z, c, s, halo, R()]); return this; }
  // A string between two points that hangs down in the middle
  string(a, b, sag, step = .42, hues = LIGHTS, s) { const l = a.distanceTo(b), n = Math.max(2, Math.round(l / step)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; this.add(lerp(a.x, b.x, t), lerp(a.y, b.y, t) - sag * 4 * t * (1 - t) - .04, lerp(a.z, b.z, t), hues[i % hues.length], s); } }
  meshes() {
    const gem = [[1, 0, 0], [-1, 0, 0], [0, 1.25, 0], [0, -1.25, 0], [0, 0, 1], [0, 0, -1]], gemF = [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5], card = [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], cardF = [0, 1, 2, 0, 2, 3], pos = [], at = [], hue = [], wide = [], idx = []; let n = 0; if (!this.list.length) return [];
    const box = new T.Box3(), put = ([x, y, z, c, s, h, p], shape, faces, k) => { tint.set(c); for (const q of shape) { pos.push(q[0] * s, q[1] * s, q[2] * s); at.push(x, y, z, p); hue.push(tint.r, tint.g, tint.b); wide.push(k); } for (const f of faces) idx.push(n + f); n += shape.length; };
    for (const q of this.list) { put(q, gem, gemF, 0); box.expandByPoint(v(q[0], q[1], q[2])); } for (const q of this.list) if (q[5]) put([q[0], q[1], q[2], q[3], 1, 0, q[6]], card, cardF, q[5]);
    const g = new T.BufferGeometry(); for (const [k, a, m] of [['position', pos, 3], ['at', at, 4], ['hue', hue, 3], ['wide', wide, 1]]) g.setAttribute(k, new T.Float32BufferAttribute(a, m)); g.setIndex(idx); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += .5; const m = new T.Mesh(g, lightMat); m.renderOrder = 4; this.list = []; return [m];
  }
}

// ---- one part of the map: matte things, shiny things and lights
const matte = new T.MeshLambertMaterial({ vertexColors: true }), flat = new T.MeshBasicMaterial({ vertexColors: true });
const zone = () => ({ m: new Heap(), s: new Heap(), l: new Lights() });
function finish(z, to, cast = true, room = false) { const m = z.m.paint(false, room).take(z.s.paint(true, room)).mesh(room ? flat : matte, cast); if (room) m.receiveShadow = false; const out = [m, ...z.l.meshes()]; to.add(...out); return out; }

// ---- the things themselves
const box = (z, x, y, w, h, d, c, zz, ry = 0) => z.m.add(new T.BoxGeometry(w, h, d), c, place(x, y, zz, ry));
const stick = (heap, a, b, r, c, n = 6, r1 = r) => { const d = b.clone().sub(a), l = d.length(); heap.add(new T.CylinderGeometry(r1, r, l, n, 1).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.divideScalar(l))).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), c); };
const ball = (heap, x, y, z, r, c, k = 1, n = 12, ky = 1, kz = 1) => heap.add(new T.SphereGeometry(r, n, Math.ceil(n * .7)).scale(k, ky, kz), c, place(x, y, z));
// A tube along points. paint(t along in metres, u around 0 to 1) gives the color. wide(t) makes it thicker or thinner
function tube(heap, pts, r, paint, n = 10, wide = () => 1) {
  if (paint.twist) { const step = 1 / paint.twist / Math.max(6, n * .7), fine = [pts[0]]; for (let i = 1; i < pts.length; i++) { const k = Math.ceil(pts[i].distanceTo(pts[i - 1]) / step); for (let j = 1; j <= k; j++) fine.push(pts[i - 1].clone().lerp(pts[i], j / k)); } pts = fine; }
  const P = [], N = [], C = []; let along = 0, prev = null; const side = v(), up = v(), dir = v();
  pts.forEach((p, i) => { dir.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize(); if (!i) side.set(Math.abs(dir.x) > .9 ? 0 : 1, 0, Math.abs(dir.x) > .9 ? 1 : 0); side.addScaledVector(dir, -side.dot(dir)).normalize(); up.crossVectors(dir, side); if (i) along += p.distanceTo(pts[i - 1]);
    const ring = Array.from({ length: n + 1 }, (_, j) => { const a = (j / n - along * (paint.twist ?? 0)) * TAU, o = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); return [p.clone().addScaledVector(o, r * wide(along, j)), o]; });
    if (prev) for (let j = 0; j < n; j++) { tint.set(paint(along, (j + .5) / n)); for (const [q, o] of [prev[j], ring[j], prev[j + 1], prev[j + 1], ring[j], ring[j + 1]]) { P.push(q.x, q.y, q.z); N.push(o.x, o.y, o.z); C.push(tint.r, tint.g, tint.b); } } prev = ring; });
  // the triangles face outwards
  for (let i = 0; i < P.length; i += 9) { const a = v(P[i], P[i + 1], P[i + 2]), b = v(P[i + 3], P[i + 4], P[i + 5]).sub(a), c = v(P[i + 6], P[i + 7], P[i + 8]).sub(a); if (b.cross(c).dot(v(N[i], N[i + 1], N[i + 2])) < 0) for (const A of [P, N]) for (let k = 0; k < 3; k++) [A[i + 3 + k], A[i + 6 + k]] = [A[i + 6 + k], A[i + 3 + k]]; }
  for (const [to, from] of [[heap.pos, P], [heap.nor, N], [heap.col, C]]) for (const q of from) to.push(q);
}
const stripes = (pitch, a = 0xd3202c, b = WHITE) => Object.assign((s, u) => u < .5 ? a : b, { twist: 1 / pitch }); // the tube itself is twisted, so the edges of the stripes are clean
function cane(z, x, y, zz, h, ry = 0, r = h * .042) { // a candy cane, its hook to the side it faces
  const R1 = h * .16, pts = [], n = Math.ceil(h / .09); for (let i = 0; i <= n; i++) pts.push(v(0, (h - R1) * i / n, 0)); for (let i = 1; i <= 12; i++) { const a = i / 12 * PI * 1.08; pts.push(v(R1 - Math.cos(a) * R1, h - R1 + Math.sin(a) * R1, 0)); } const at = place(x, y, zz, ry); for (const p of pts) p.applyMatrix4(at); tube(z.s, pts, r, stripes(r * 6), h > 2 ? 14 : 8); ball(z.s, pts.at(-1).x, pts.at(-1).y, pts.at(-1).z, r * .98, WHITE, 1, 8); ball(z.m, x, y, zz, r * 2.6, WHITE, 1, 10, .5);
  return pts.at(-1);
}
const leafGreen = () => { const t = R(.7, 1.15); return tint.setRGB(.035 * t, .2 * t, .06 * t).getHex(); };
function garland(z, a, b, sag, r = .055, lights = LIGHTS) { const l = a.distanceTo(b), n = Math.max(4, Math.ceil(l / .14)), pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); return p; }); let k = 0; tube(z.m, pts, r, leafGreen, 5, (_, j) => (k++ + j) % 2 ? 1.35 : .7); if (lights) for (let i = 1; i < n; i += 3) z.l.add(pts[i].x + R(-1, 1) * r, pts[i].y - r * .9, pts[i].z + R(-1, 1) * r, lights[(i / 3 | 0) % lights.length], .022, .11); }
function bow(z, x, y, zz, s, ry, c = RED) { const at = place(x, y, zz, ry, s); for (const e of [-1, 1]) { z.s.add(new T.SphereGeometry(.5, 8, 5).scale(1, .62, .4).rotateZ(e * .35).translate(e * .48, .12, 0), c, at); z.s.add(new T.BoxGeometry(.26, .95, .08).rotateZ(e * .38).translate(e * .3, -.5, 0), c, at); } z.s.add(new T.SphereGeometry(.2, 6, 4), c, at); }
function wreath(z, x, y, zz, r, ry, lights = true) { const at = place(x, y, zz, ry), pts = Array.from({ length: 33 }, (_, i) => v(Math.cos(i / 32 * TAU) * r, Math.sin(i / 32 * TAU) * r, 0).applyMatrix4(at)); let k = 0; tube(z.m, pts, r * .24, leafGreen, 8, (_, j) => (k++ + j) % 2 ? 1.25 : .75); const f = v(Math.sin(ry), 0, Math.cos(ry)); for (let i = 0; i < 12; i++) { const p = pts[(i * 8 + 3) % 32].clone().addScaledVector(f, r * .24); if (i % 2 || !lights) ball(z.s, p.x, p.y, p.z, r * .075, RED, 1, 8); else z.l.add(p.x, p.y, p.z, LIGHTS[i / 2 % 5], r * .055, r * .3); } bow(z, x + f.x * r * .3, y - r * .95, zz + f.z * r * .3, r * .5, ry); }
const WRAPS = [[RED, GOLD], [0x1f7a3f, 0xf3f3f3], [0x2458b8, 0xf3f3f3], [0xf3efe4, RED], [0x7a2fa8, GOLD], [GOLD, RED], [0x1aa0a0, WHITE]];
function gift(z, x, y, zz, w, h, d, i = Math.floor(R(0, 7)), boxes, under = false) { // a present. It stays square to the map, because that is how solid things work
  const [c, k] = WRAPS[i % 7], b = Math.min(w, d) * .16, e = .008; z.s.add(new T.BoxGeometry(w, h, d), c, place(x, y + h / 2, zz)); z.s.add(new T.BoxGeometry(w + e * 2, h + e * 2, b), k, place(x, y + h / 2, zz)); z.s.add(new T.BoxGeometry(b, h + e * 2, d + e * 2), k, place(x, y + h / 2, zz)); const turn = R(-.6, .6); if (!under) bow(z, x, y + h + Math.min(w, d) * .1, zz, Math.min(w, d) * .42, turn, k); // under: something stands on it
  boxes?.push({ x0: x - w / 2, x1: x + w / 2, y0: y - .1, y1: y + h, z0: zz - d / 2, z1: zz + d / 2, sound: 'wood' });
}
// A Christmas tree: skirts of branches over each other, snow on the tips, baubles, a string of lights winding up, and tinsel
function fir(z, x, y0, zz, h, r, { tiers = 7, foot = h * .08, around = 30, bulbs = 90, baubles = 40, bulb = .03, snow = .5 } = {}) {
  stick(z.m, v(x, y0, zz), v(x, y0 + h * .6, zz), h * .032, WOOD, 9); const top = h * .985, radius = q => r * Math.max(0, 1 - (q - foot) / (top - foot)) ** .92, out = [];
  for (let k = 0; k < tiers; k++) {
    const a = foot + (top - foot) * (k / tiers) ** .94, b = Math.min(top, a + (top - foot) / tiers * 1.75), r0 = radius(a), turn = R(0, 6), P = [], q = (i, j) => { const t = j / 3, u = (i + turn) / around * TAU, w = i % 2 ? 1 : .82, rr = lerp(r0 * (1 + .04 * Math.sin(i * 7)) * w, r0 * .1, t ** .85), y = lerp(a - (i % 2 ? r0 * .13 : 0), b, t ** 1.12); return [Math.cos(u) * rr, y, Math.sin(u) * rr]; };
    for (let i = 0; i < around; i++) for (let j = 0; j < 3; j++) { const A = q(i, j), B = q(i + 1, j), C = q(i, j + 1), D = q(i + 1, j + 1); P.push(...A, ...C, ...B, ...B, ...C, ...D); } for (let i = 0; i < around; i++) P.push(...q(i, 0), ...q(i + 1, 0), 0, a + r0 * .16, 0); // and its dark underside
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); { const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < around * 18; i++) { const l = Math.hypot(p.getX(i), p.getZ(i)) || 1; n.setXYZ(i, n.getX(i) * .5 + p.getX(i) / l * .5, n.getY(i) * .5 + .32, n.getZ(i) * .5 + p.getZ(i) / l * .5); } }
    z.m.add(g, (X, Y, Z) => { const t = (Y - a) / (b - a), e = Math.hypot(X, Z) / r0, s = R(.75, 1.2); return R() < snow * (e > .62 ? .8 : .22) && t > -.05 ? tint.setRGB(.72 * s, .8 * s, .95 * s) : tint.setRGB(.02 * s, (.12 + .1 * e) * s, .05 * s); }, place(x, y0, zz)); out.push([a, r0]);
  }
  for (let i = 0; i < bulbs; i++) { const t = (i + .5) / bulbs, q = foot + (top - foot) * (1 - Math.sqrt(1 - t * .985)), a = Math.sqrt(t) * tiers * .9 * TAU * 1.1, rr = radius(q) * .99 + bulb; z.l.add(x + Math.cos(a) * rr, y0 + q, zz + Math.sin(a) * rr, LIGHTS[i % 5], bulb, bulb * 5.5); }
  for (let i = 0; i < baubles; i++) { const t = (i + .5) / baubles, q = foot + (top - foot) * (1 - Math.sqrt(1 - t * .93)), a = i * 2.39996 + 1, s = h * .0155 * R(.8, 1.35) * (h > 6 ? .62 : 1), rr = radius(q) * .97 + s * (h > 6 ? .1 : .6); ball(z.s, x + Math.cos(a) * rr, y0 + q - s, zz + Math.sin(a) * rr, s, [RED, GOLD, 0x2458b8, 0xdfe6f2, 0xc2309a][i % 5], 1, h > 6 ? 7 : 8); }
  { const pts = [], n = Math.ceil(tiers * 22); for (let i = 0; i <= n; i++) { const t = i / n, q = foot + (top - foot) * t * .94, a = t * tiers * .8 * TAU + 2, rr = radius(q) * 1.0 + .01; pts.push(v(x + Math.cos(a) * rr, y0 + q, zz + Math.sin(a) * rr)); } let k = 0; tube(z.s, pts, h * .0045, () => k++ % 3 ? GOLD : 0xfff0b0, 5, (_, j) => (k + j) % 2 ? 1.5 : .8); }
  return { radius, top: y0 + top };
}
function star(x, y, zz, r) { // ten facets on each side, light and dark gold
  const P = [], C = [], rim = i => { const a = i / 10 * TAU, q = i % 2 ? r * .45 : r; return [Math.sin(a) * q, Math.cos(a) * q, 0]; }; for (const e of [1, -1]) for (let i = 0; i < 10; i++) { const a = rim(i), b = rim(i + 1); P.push(0, 0, e * r * .3, ...(e > 0 ? b : a), ...(e > 0 ? a : b)); tint.set((i + (e > 0)) % 2 ? 0xffd24a : 0xe8921a); for (let k = 0; k < 3; k++) C.push(tint.r, tint.g, tint.b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return [g, new T.Matrix4().makeTranslation(x, y, zz)];
}
function snowMonkey(z, x, y, zz, s, ry, scarf = RED, colliders) { // a snowman, the way monkeys build them
  const at = place(x, y, zz, ry, s), b = (X, Y, Z, r, c, k = 1, n = 14, ky = 1, kz = 1, heap = z.m) => heap.add(new T.SphereGeometry(r, n, Math.ceil(n * .7)).scale(k, ky, kz).translate(X, Y, Z), c, at);
  b(0, .36, 0, .46, WHITE, 1, 16, .9); b(0, 1.0, 0, .33, WHITE, 1, 16); for (const e of [-1, 1]) { b(e * .33, 1.04, -.02, .115, WHITE, .6, 10); b(e * .125, 1.09, .27, .042, 0x16181d, 1, 8); z.m.add(new T.CylinderGeometry(.022, .034, .78, 6).rotateZ(e * -1.05).rotateY(e * -.35).translate(e * .66, .62, .12), 0x4d3220, at); for (const f of [-.5, .1, .6]) z.m.add(new T.CylinderGeometry(.011, .017, .19, 5).translate(0, .09, 0).rotateZ(e * (-1.35 + f)).translate(e * .97, .8, .24), 0x4d3220, at); }
  b(0, .93, .24, .16, 0xdfe6f4, 1.25, 12, .8, .7); z.s.add(new T.TorusGeometry(.13, .034, 6, 9, 1.9).rotateZ(-2.57).rotateY(-PI / 2).translate(0, 1.07, .43), 0xffd92e, at); for (const Y of [.3, .48, .64]) b(0, Y, .44 - Math.abs(Y - .4) * .28, .034, 0x16181d, 1, 7); // its nose is a banana
  z.m.add(new T.TorusGeometry(.27, .07, 8, 20).rotateX(PI / 2).translate(0, .73, 0), (X, Y, Z) => Math.floor((Math.atan2(Z, X) + 9) * 3) % 2 ? scarf : WHITE, at); z.m.add(new T.BoxGeometry(.13, .4, .05).rotateZ(.15).rotateX(-.18).translate(.16, .54, .36), scarf, at);
  hat(z.m, at.clone().multiply(place(0, .74, -.03, 0, 1.72)).multiply(new T.Matrix4().makeTranslation(0, -.55, 0))); colliders?.push({ x, z: zz, r: .42 * s, top: y + 1.3 * s, climbTo: 0 });
}
const gilt = g => { let i = 0; return () => { tint.fromBufferAttribute(g.attributes.color, i); i += 3; return tint; }; };
function hat(heap, at) { // a simple Santa hat, in the same place on the head as the one from the coin shop
  heap.add(new T.TorusGeometry(.155, .034, 6, 14).rotateX(PI / 2).translate(0, .83, .008), WHITE, at); let a = v(0, .82, .008), ra = .155; for (const [x, y, z, r] of [[.01, .93, 0, .12], [.06, 1.0, -.03, .085], [.13, 1.0, -.05, .05], [.19, .955, -.07, .02]]) { const b = v(x, y, z); const c = new Heap(); stick(c, a, b, ra, 0xd8322a, 9, r); for (let i = 0; i < c.pos.length; i += 3) { const p = v(c.pos[i], c.pos[i + 1], c.pos[i + 2]).applyMatrix4(at), n = v(c.nor[i], c.nor[i + 1], c.nor[i + 2]).transformDirection(at); heap.pos.push(p.x, p.y, p.z); heap.nor.push(n.x, n.y, n.z); heap.col.push(c.col[i], c.col[i + 1], c.col[i + 2]); } a = b; ra = r; } heap.add(new T.SphereGeometry(.042, 8, 6).translate(.2, .94, -.07), WHITE, at);
}
// Snow lying on the edge of a roof, hanging over it with icicles. From a to b, out is the way over the edge
function eaves(z, a, b, out, deep = .45, ice = true) {
  const l = a.distanceTo(b), n = Math.ceil(l / .16), P = [], at = (i, k) => { const t = i / n, p = a.clone().lerp(b, t), w = .5 + .5 * Math.sin(i * 1.3 + Math.sin(i * .7) * 2), fall = .05 + .13 * w; return [[-deep, .03], [-deep * .35, .1 + .03 * w], [.02, .09 + .02 * w], [.07, .02], [.065, -fall], [.015, -fall - .02]].map(([o, y]) => p.clone().addScaledVector(out, o).setY(p.y + y))[k]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const A = at(i, k), B = at(i + 1, k), C = at(i, k + 1), D = at(i + 1, k + 1); for (const q of [A, C, B, B, C, D]) P.push(q.x, q.y, q.z); }
  const g = new T.BufferGeometry(), flip = b.clone().sub(a).cross(UP).dot(out) < 0; if (flip) for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) [P[i + 3 + k], P[i + 6 + k]] = [P[i + 6 + k], P[i + 3 + k]]; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); z.m.add(g, WHITE);
  if (ice) for (let d = .2; d < l; d += R(.16, .5)) { const p = a.clone().lerp(b, d / l).addScaledVector(out, .035), h = R(.1, .34); z.s.add(new T.ConeGeometry(.018 + h * .05, h, 5).rotateX(PI), 0xbfe0ff, place(p.x, p.y - .1 - h / 2, p.z)); }
}

// ---- the giant tree: a ramp winds around it, up to a deck below the star
function giant(z, { shapes, colliders, boxes, ground, path }) {
  const { x, z: zz, h, r, deck } = GIANT, y0 = ground(x, zz) - .05, tree = fir(z, x, y0, zz, h, r, { tiers: 11, foot: .75, around: 44, bulbs: 420, baubles: 150, bulb: .05, snow: .42 }), D = y0 + deck; STAR.y = y0 + h + .5;
  for (let i = 0; i < 12; i++) { const q = .75 + i * .9; colliders.push({ x, z: zz, r: Math.max(.16, tree.radius(q + .45) * .9), top: y0 + q + .9, wood: true, climbTo: 0 }); }
  { const R0 = Math.max(.16, tree.radius(1.2) * .9), prof = [[1, -.25], [1, .3], [.95, .42], [.8, .58], [.4, .82], [0, .95]].map(([k, y]) => new T.Vector2(R0 * k, y)); z.m.add(new T.LatheGeometry(prof, 36), WHITE, place(x, y0, zz)); } // a drift of snow fills the space under the lowest branches, right where hands and heads are stopped
  // how far out the ramp runs at each height, and how steeply it has to climb to arrive at the deck after three turns
  const way = y => Math.max(tree.radius(y - y0) + .82, 1.55), T0 = .5, STEP = TAU / 24, N = 74, run = k => { const p = []; let y = y0 + .02; for (let i = 0; i <= N; i++) { p.push(y); y += k * way(y) * STEP; } return p; }; let lo = .05, hi = .6; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; run(m)[N] > D ? hi = m : lo = m; }
  const Y = run(lo), at = (i, off = 0, up = 0) => { const a = T0 + i * STEP, q = way(Y[i]) + off; return v(x + Math.sin(a) * q, Y[i] + up, zz + Math.cos(a) * q); }; Y[N] = D; Y[0] = Math.min(Y[0], ground(at(0).x, at(0).z) + .02);
  const W = .56, hexa = (p, col) => { const g = new T.BufferGeometry(), P = []; for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [6, 7, 3, 2], [5, 6, 2, 1], [7, 4, 0, 3]]) for (const i of [0, 1, 2, 0, 2, 3]) P.push(...p[f[i]].toArray()); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); z.m.add(g, col); };
  for (let i = 0; i < N; i++) {
    const a = at(i), b = at(i + 1), d = b.clone().sub(a).normalize().multiplyScalar(.07); shapes.push(plank(a.clone().sub(d), b.clone().add(d), W * 2)); // what you stand on
    for (let j = 0; j < 3; j++) { const t0 = (j + .05) / 3, t1 = (j + .95) / 3, q = (t, off, y) => at(i, off, y).lerp(at(i + 1, off, y), t), s = R(.8, 1.15), dn = -.07; hexa([q(t0, -W, 0), q(t0, W + R(0, .05), 0), q(t1, W + R(0, .05), 0), q(t1, -W, 0), q(t0, -W, dn), q(t0, W, dn), q(t1, W, dn), q(t1, -W, dn)], (X, Yy, Z) => R() < .3 ? tint.setRGB(.75, .82, .95) : tint.setRGB(.34 * s, .2 * s, .1 * s)); }
    if (i % 3 === 0) stick(z.m, at(i, W - .08, -.08), v(x + (at(i).x - x) * .2, Y[i] - .75, zz + (at(i).z - zz) * .2), .045, WOOD, 5);
    if (i % 2 === 0) { const p = at(i, W - .02, -.08), e = at(i, W - .02, .62); tube(z.s, [0, .25, .5, .75, 1].map(t => p.clone().lerp(e, t)), .036, stripes(.2), 5); ball(z.s, e.x, e.y + .03, e.z, .06, GOLD, 1, 6); if (i + 2 <= N) { const A = at(i, W - .02, .55), B = at(i + 2, W - .02, .55), M = A.clone().lerp(B, .5); M.y -= .06; const o = v(M.x - x, 0, M.z - zz).normalize().multiplyScalar((1 - Math.cos(STEP)) * way(Y[i])); M.add(o); let k = 0; tube(z.m, [A, M, B], .03, leafGreen, 6, (_, j) => (k++ + j) % 2 ? 1.4 : .8); for (const t of [.2, .5, .8]) { const l = t < .5 ? A.clone().lerp(M, t * 2) : M.clone().lerp(B, t * 2 - 1); z.l.add(l.x, l.y - .045, l.z, LIGHTS[(i + t * 10 | 0) % 5], .028); } shapes.push(rod(A, M, .035), rod(M, B, .035)); } }
  }
  // the deck, and the landing that leads onto it
  const a = T0 + N * STEP, f = v(Math.sin(a), 0, Math.cos(a)), s = v(f.z, 0, -f.x), c = v(x, D, zz); shapes.push(plank(c.clone().addScaledVector(f, -.78), c.clone().addScaledVector(f, .78), 1.56), plank(c.clone().addScaledVector(f, .4), c.clone().addScaledVector(f, 2.12), 1.12)); z.m.add(new T.CylinderGeometry(1.06, 1.02, .09, 24).translate(0, -.045, 0), (X, Yy, Z) => Math.floor((X * f.z - Z * f.x + 9) / .2) % 2 ? 0x7a4e2b : 0x6a4224, place(x, D, zz)); z.m.add(new T.BoxGeometry(1.12, .085, 1.4), (X, Yy, Z) => Math.floor((Z + 9) / .2) % 2 ? 0x7a4e2b : 0x6a4224, place(x + f.x * 1.42, D - .044, zz + f.z * 1.42, a));
  for (let i = 0; i < 9; i++) { const b = a + .62 + i * (TAU - 1.24) / 8, p = v(x + Math.sin(b) * 1.02, D, zz + Math.cos(b) * 1.02); tube(z.s, [0, .2, .4, .62].map(t => p.clone().setY(D + t)), .03, stripes(.18), 5); ball(z.s, p.x, D + .66, p.z, .05, GOLD, 1, 8); if (i) { const b0 = b - (TAU - 1.24) / 8, q = v(x + Math.sin(b0) * 1.02, D + .56, zz + Math.cos(b0) * 1.02); garland(z, q, p.clone().setY(D + .56), .05, .028); shapes.push(rod(q, p.clone().setY(D + .56), .03)); } }
  stick(z.s, v(x, D, zz), v(x, STAR.y - .3, zz), .045, GOLD, 7);
  // presents all around, big enough to climb. Never on the way to the ramp
  let n = 0; for (let i = 0; i < 26; i++) { const b = i / 26 * TAU + R(-.06, .06), away = Math.abs(Math.atan2(Math.sin(b - T0), Math.cos(b - T0))), q = R(4.75, 5.7), X = x + Math.sin(b) * q, Z = zz + Math.cos(b) * q, w = R(.5, 1.05), d = R(.5, 1.05); if (away < .62 || path(X, Z) < 1.2 || MONKEYS.some(m => Math.hypot(m[0] - X, m[1] - Z) < m[2] * 1.05 + Math.max(w, d) * .6) || colliders.some(o => o.r > .2 && Math.hypot(o.x - X, o.z - Z) < o.r + .95) || boxes.some(o => o.gift && X + w / 2 + .05 > o.x0 && X - w / 2 - .05 < o.x1 && Z + d / 2 + .05 > o.z0 && Z - d / 2 - .05 < o.z1)) continue; const y = ground(X, Z) - .06, hh = R(.4, .95); const two = hh < .7 && w > .7 && d > .7; gift(z, X, y, Z, w, hh, d, n++, boxes, two); boxes.at(-1).gift = true; if (two) { gift(z, X, y + hh, Z, w * .55, .34, d * .55, n++, boxes); boxes.at(-1).gift = true; } }
  return Array.from({ length: N + 1 }, (_, i) => at(i));
}

// ---- outside
export function dressTrunk(z, c, y0, to, pitch = .75) { for (let y = y0 + .5, a = c.x; y < to; ) { const r = c.r * 1.02 + .035; z.l.add(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r, LIGHTS[Math.abs(Math.floor(a * 3.3)) % 5], .032); a += .3 / r; y += pitch * .3 / r / TAU; } }

export function buildXmas(scene, { colliders, canopies, boxes, shapes, ropes, ground, offPath, byRiver, WATER, blobs = [] }) {
  const group = new T.Group(); group.name = 'christmas'; scene.add(group); const mid = zone(), out = zone(), river = zone(), home = zone(), shop = zone(); let hall;
  const trees = colliders.filter(c => c.top === 1e3 && c.climbTo && c.climbTo < 1e3 && !inFacility(c.x, c.z));
  const clear = (x, z, r) => offPath(x, z) > .75 && !byRiver(x, z) && !inFacility(x, z, r) && !inShop(x, z, r) && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + r) && !boxes.some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) && !shapes.some(s => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r && s.y0 < ground(x, z) + 1.5);
  // Is there wood, leaves or a wall within m of this place? Decorations go where there is not
  const things = createShapes(shapes), probe = v(), inLeaves = (x, y, z, m) => blobs.some(b => { const h = b.r * 1.12 + m; return Math.abs(b.x - x) < h && Math.abs(b.z - z) < h && ((b.x - x) ** 2 + (b.z - z) ** 2) / h ** 2 + ((b.y - y) / (b.r * .8 + m)) ** 2 < 1; });
  const stuck = (x, y, z, m, leaves = true) => things.push(probe.set(x, y, z), m) || colliders.some(c => y - m < c.top && Math.hypot(c.x - x, c.z - z) < c.r + m) || boxes.some(b => x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m && z > b.z0 - m && z < b.z1 + m) || leaves && inLeaves(x, y, z, m);
  const keep = [], room = (x, z, r) => keep.push({ x, z, r }); // where no grass may grow
  const ramp = giant(mid, { shapes, colliders, boxes, ground, path: offPath });

  for (const q of ramp) if (q.y < ground(q.x, q.z) + 1) room(q.x, q.z, .72); for (const [x, z, s] of MONKEYS) room(x, z, s * .5); for (const b of boxes) if (b.gift) room((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2);
  // lights up the trunks, baubles under the leaves, and strings from tree to tree around the clearing
  for (const c of trees) if (Math.hypot(c.x, c.z + 8) < 27) { const z = c.z < -14 ? river : out; dressTrunk(z, c, ground(c.x, c.z), Math.min(c.climbTo, ground(c.x, c.z) + 6.5), c.z < -14 ? 1.05 : .8); }
  for (const c of canopies) { if (Math.hypot(c.x, c.z + 8) > 30) continue; const z = c.z < -14 ? river : out, n = 9; for (let i = 0; i < n; i++) { const a = i / n * TAU + c.x, q = R(.45, .8), l0 = R(.35, .8), s = R(.1, .17), x = c.x + Math.cos(a) * c.r * q, zz = c.z + Math.sin(a) * c.r * q, y = c.y - c.ry * Math.sqrt(1 - q * q) * .62, l = [l0, l0 + .3, l0 - .15, l0 + .6].find(l => !stuck(x, y - l - s, zz, s + .05) && !things.push(probe.set(x, y - l * .5, zz), .03)); if (!l) continue; stick(z.m, v(x, y, zz), v(x, y - l, zz), .008, 0xd9c98f, 3); ball(z.s, x, y - l - s, zz, s, [RED, GOLD, 0x2458b8, 0xdfe6f2, 0xc2309a][i % 5], 1, 8); } }
  const by = (x, z) => trees.reduce((b, c) => Math.hypot(c.x - x, c.z - z) < Math.hypot(b.x - x, b.z - z) ? c : b), LOOP = [[-8.4, 4.6], [-4.6, -5.6], [5.4, -7.4], [8.6, 3.2], [1.5, 11]].map(p => by(...p)), peg = (c, to, y) => { const d = v(to.x - c.x, 0, to.z - c.z).normalize(); return v(c.x + d.x * (c.r + .04), ground(c.x, c.z) + y, c.z + d.z * (c.r + .04)); };
  // A wire hangs as high and as low as it must to miss every branch
  const wire = (z, a, b, sag, step, hues) => {
    let best = null; for (const up of [0, .25, -.25, .5, -.5, .8, -.75, 1.1, 1.5]) for (const s of [sag, sag * .6, sag * 1.4]) { let n = Math.abs(up) * .2 + Math.abs(s - sag) * .1; for (let i = 1; i < 60; i++) { const t = i / 60; if (stuck(lerp(a.x, b.x, t), lerp(a.y, b.y, t) + up - s * 4 * t * (1 - t) - .03, lerp(a.z, b.z, t), .05)) n++; } if (!best || n < best[0]) best = [n, up, s]; } sag = best[2]; if (inFacility(b.x, b.z, .7)) a = a.clone().setY(a.y + best[1]); else { a = a.clone().setY(a.y + best[1]); b = b.clone().setY(b.y + best[1]); }
    z.l.string(a, b, sag, step, hues, .046); let p = a; for (let i = 1; i <= 10; i++) { const t = i / 10, q = a.clone().lerp(b, t); q.y -= sag * 4 * t * (1 - t); stick(z.m, p, q, .009, 0x1c2a1e, 3); p = q; } };
  LOOP.forEach((c, i) => { const d = LOOP[(i + 1) % LOOP.length]; wire(out, peg(c, d, 3.5), peg(d, c, 3.5), .7, .46); }); { const c = by(1.5, 11); wire(out, peg(c, { x: -3.4, z: 22.2 }, 3.4), v(-4.2, 3.62, 22.16), .5, .46); wire(out, peg(c, { x: 3.6, z: 22.2 }, 3.4), v(4.6, 3.62, 22.16), .5, .46); }
  // every rope of the walkways and the bridge
  for (const [a, m, b] of ropes) for (const [p, q] of [[a, m], [m, b]]) { const z = p.z > -10 ? out : river, n = Math.max(1, Math.round(p.distanceTo(q) / .4)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; z.l.add(lerp(p.x, q.x, t), lerp(p.y, q.y, t) - .045, lerp(p.z, q.z, t), LIGHTS[Math.floor(R(0, 5))], .03); } }

  // candy canes with lanterns along the paths, and a gate of two big ones in front of the porch
  let lamps = []; const lantern = (z, x, zz, ry) => { const y = ground(x, zz), p = cane(z, x, y, zz, 1.7, ry, .055); stick(z.m, p, v(p.x, p.y - .12, p.z), .008, 0x2a2018, 3); z.m.add(new T.CylinderGeometry(.075, .05, .03, 6), 0x2a2018, place(p.x, p.y - .13, p.z)); z.m.add(new T.CylinderGeometry(.05, .06, .025, 6), 0x2a2018, place(p.x, p.y - .3, p.z)); z.l.add(p.x, p.y - .21, p.z, 0xffa63a, .062, .6); lamps.push([p.x, p.z]); room(x, zz, .16); colliders.push({ x, z: zz, r: .07, top: y + 1.7, climbTo: 0 }); };
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = i % 2 ? 10.7 : 7.5, x = Math.sin(a) * q, z = Math.cos(a) * q; if (clear(x, z, .45) && !lamps.some(l => Math.hypot(l[0] - x, l[1] - z) < 3.4)) lantern(out, x, z, a + (i % 2 ? PI / 2 : -PI / 2)); }
  for (const [x, z, ry] of [[-3.1, 13.4, 0], [1.1, 13.9, PI], [1.55, -10.2, 0], [8.4, -22.2, 0]]) if (clear(x, z, .2) && !lamps.some(l => Math.hypot(l[0] - x, l[1] - z) < 1.6)) lantern(z < -14 ? river : out, x, z, ry);
  for (const [x, ry] of [[-3.95, 0], [1.95, PI]]) { const y = ground(x, 20.1), p = cane(home, x, y, 20.1, 3.8, ry, .13); room(x, 20.1, .36); colliders.push({ x, z: 20.1, r: .15, top: y + 3.1, climbTo: 0 }); bow(home, x, y + 2, 20.26, .42, 0); garland(home, p, v(-1, 3.32, 20.1), .1, .07); }
  // snow monkeys
  for (const [x, z, s, ry, c] of MONKEYS) snowMonkey(z < -14 ? river : out, x, ground(x, z) - .08, z, s, ry, c, colliders);
  // soft heaps of snow
  for (let i = 0, n = 0; i < 900 && n < 70; i++) { const a = R(0, TAU), q = Math.sqrt(R()) * 34, x = Math.cos(a) * q, z = -8 + Math.sin(a) * q; const r = R(.35, 1); if (!clear(x, z, r + .15) || keep.some(k => Math.hypot(k.x - x, k.z - z) < k.r + r + .1)) continue; n++; room(x, z, r); const g = new T.SphereGeometry(r, 10, 4, 0, TAU, 0, PI / 2).scale(1, R(.18, .34), R(.7, 1)); (z < -14 ? river : out).m.add(g, WHITE, place(x, ground(x, z) - .05, z, R(0, 6))); }

  // ---- the lobby's building from outside
  const e0 = F.x0 - .81, e1 = F.x1 + .81, f0 = F.z0 - .81, f1 = F.z1 + .81, top = F.h + .44; eaves(home, v(e0, top, f0), v(e1, top, f0), v(0, 0, -1)); eaves(home, v(e1, top, f0), v(e1, top, f1), v(1, 0, 0), .45, false); { const s = [0xff2a1c, 0x22e04a, 0xffb01c, 0x2f7bff]; for (let x = e0 + .2, i = 0; x < e1; x += .34, i++) if (Math.abs(x + 1) > 1.3) home.l.add(x, F.h - .1, f0 - .02, s[i % 4], .05); }
  for (const [a, b, c, d, y] of [[SECTOR.x0, -9.95, SECTOR.z0, SECTOR.z1, 3.3], [-36.4, -13.6, 31.2, 47.4, 7.4], [SECTOR.x0, -36, SECTOR.z0, SECTOR.z1, 6.4]]) home.m.add(new T.BoxGeometry(b - a + .16, .18, d - c + .16), 0xc4cfe8, place((a + b) / 2, y + .06, (c + d) / 2)); // Sector B's roofs
  for (const x of [-4.55, 2.2]) wreath(home, x, 1.95, F.z0 - F.wall - .1, .4, PI);

  // ---- the coin shop as a gingerbread house
  { const x0 = SHOP.x0 - .61, x1 = SHOP.x1 + .61, z1 = SHOP.z1 + .61, y = SHOP.y + SHOP.h + .3, zw = SHOP.z1 + SHOP.wall + .02, Y = SHOP.y, mx = (SHOP.x0 + SHOP.x1) / 2, icing = (pts, r = .028) => tube(shop.m, pts, r, () => WHITE, 7);
    eaves(shop, v(x0, y, z1), v(mx - 1.85, y, z1), v(0, 0, 1), .5, false); eaves(shop, v(mx - 1.85, y, z1), v(mx + 1.85, y, z1), v(0, 0, 1), .14 /* less snow under the sign */, false); eaves(shop, v(mx + 1.85, y, z1), v(x1, y, z1), v(0, 0, 1), .5, false); eaves(shop, v(x0, y, SHOP.z0 - .61), v(x0, y, z1), v(-1, 0, 0), .5, false); eaves(shop, v(x1, y, z1), v(x1, y, SHOP.z0 - .61), v(1, 0, 0), .5, false);
    for (let x = x0 + .3, i = 0; x < x1; x += .52, i++) if (Math.abs(x - mx) > 1.95) shop.s.add(new T.SphereGeometry(.15, 12, 6, 0, TAU, 0, PI / 2).scale(1, 1.25, 1), [0xe0303c, 0x35b04a, 0xffc52e, 0x8a4fd0, 0xff7ab8][i % 5], place(x, y + .1, z1 - .2)); // gumdrops
    const wave = (a, b, amp = .05, n = 26) => Array.from({ length: n * 3 + 1 }, (_, i) => { const t = i / n / 3, p = a.clone().lerp(b, t), up = Math.abs(Math.sin(t * PI * n / 2)) * amp; Math.abs(a.y - b.y) > .1 ? p.x += up : p.y += up; return p; });
    for (const [a, b, s, t] of [[.35, 1.45, .8, 1.95], [5.15, 6.25, .8, 1.95]]) { const p = .1; for (const [A, B] of [[v(a - p, Y + s - p, zw), v(b + p, Y + s - p, zw)], [v(a - p, Y + t + p, zw), v(b + p, Y + t + p, zw)], [v(a - p, Y + s - p, zw), v(a - p, Y + t + p, zw)], [v(b + p, Y + s - p, zw), v(b + p, Y + t + p, zw)]]) icing(wave(A, B, .035, 8)); wreath(shop, (a + b) / 2, Y + 2.28, zw + .05, .17, 0, false); }
    icing(wave(v(SHOP.x0 - .2, Y + .28, zw), v(1.62, Y + .28, zw), .09, 8)); icing(wave(v(4.98, Y + .28, zw), v(SHOP.x1 + .2, Y + .28, zw), .09, 8)); for (const x of [-.22, 6.82]) for (let q = .45; q < 2.5; q += .24) shop.s.add(new T.SphereGeometry(.065, 10, 5, 0, TAU, 0, PI / 2).rotateX(PI / 2), [0xe0303c, WHITE, 0x35b04a][Math.round(q / .24) % 3], place(x, Y + q, zw - .02));
    for (const [x, ry] of [[1.2, 0], [5.4, PI]]) { const z = -24.2, y = ground(x, z); cane(shop, x, y, z, 2.5, ry, .09); bow(shop, x, y + 1.35, z + .11, .3, 0); room(x, z, .3); colliders.push({ x, z, r: .11, top: y + 2.1, climbTo: 0 }); } for (const [x, c, d] of [[-.35, 0xe0303c, 0], [6.95, 0x35b04a, 1]]) { const p = v(x, ground(x, -24.9), -24.9); stick(shop.m, p, p.clone().setY(p.y + 1.35), .035, WHITE, 8); shop.s.add(new T.CylinderGeometry(.36, .36, .1, 28).rotateX(PI / 2), (X, Yy) => ((Math.atan2(Yy, X) / TAU * 3 + Math.hypot(X, Yy) * 4 + 9) % 1) < .5 ? c : WHITE, place(x, p.y + 1.62, -24.9)); shop.s.add(new T.TorusGeometry(.36, .055, 7, 28), (X, Yy) => ((Math.atan2(Yy, X) / TAU * 3 + 9.4) % 1) < .5 ? c : WHITE, place(x, p.y + 1.62, -24.9)); colliders.push({ x, z: -24.9, r: .08, top: p.y + 1.9, climbTo: 0 }); }
    for (let x = x0 + .15, i = 0; x < x1; x += .3, i++) shop.l.add(x, y - .33, z1 - .04, LIGHTS[i % 5], .042);
    // inside
    garland(shop, v(SHOP.x0 + .1, Y + 2.34, SHOP.z0 + .5), v(1.3, Y + 2.34, SHOP.z0 + .5), .12); garland(shop, v(1.3, Y + 2.34, SHOP.z0 + .5), v(5.3, Y + 2.34, SHOP.z0 + .5), .16); garland(shop, v(5.3, Y + 2.34, SHOP.z0 + .5), v(SHOP.x1 - .1, Y + 2.34, SHOP.z0 + .5), .12); for (const [a, b] of [[.05, 1.25], [1.35, 3.3], [3.3, 5.25], [5.35, 6.6]]) shop.l.string(v(a, Y + 2.38, SHOP.z1 - .1), v(b, Y + 2.38, SHOP.z1 - .1), .14, .2, LIGHTS, .024);
    fir(shop, 6.1, Y, -27.42, 1.5, .44, { tiers: 5, around: 20, bulbs: 46, baubles: 20, bulb: .02 }); const [g, at] = star(6.1, Y + 1.55, -27.42, .1); shop.s.add(g, gilt(g), at); boxes.push({ x0: 5.85, x1: 6.35, y0: Y, y1: Y + 1.2, z0: -27.67, z1: -27.17, sound: 'wood' }); gift(shop, 5.6, Y, -26.95, .3, .22, .26, 0); gift(shop, 6.5, Y, -26.84, .24, .3, .24, 1); }

  // ---- inside the lobby
  hall = zone(); const inside = new T.Group(); inside.name = 'christmas lobby'; scene.add(inside);
  fir(hall, TREE.x, 0, TREE.z, TREE.h - .12, TREE.r, { tiers: 8, around: 34, bulbs: 170, baubles: 64, bulb: .026, snow: .16, foot: .34 }); { const [g, at] = star(TREE.x, TREE.h - .02, TREE.z, .17); hall.s.add(g, gilt(g), at); hall.l.add(TREE.x, TREE.h - .02, TREE.z + .06, 0xffd060, .02, .5); } hall.m.add(new T.CylinderGeometry(.62, .7, .02, 28), (X, Y, Z) => Math.floor((Math.atan2(Z, X) + 9) * 3) % 2 ? RED : WHITE, place(TREE.x, .012, TREE.z)); colliders.push({ x: TREE.x, z: TREE.z, r: .62, top: 2.3, wood: true, climbTo: 0 });
  for (const [x, z, w, h, d, i] of [[6, 27.12, .5, .42, .46, 0], [6.1, 28.5, .56, .3, .5, 2], [6.75, 28.95, .4, .5, .4, 3], [7.5, 28.95, .52, .36, .44, 1], [8.3, 28.55, .4, .3, .5, 5], [7.4, 26.5, .54, .34, .42, 4], [8.2, 26.8, .44, .56, .44, 6], [4.75, 30.7, .4, .34, .4, 0], [-.95, 31.1, .42, .5, .42, 1], [-.9, 30.55, .34, .28, .34, 5]]) gift(hall, x, 0, z, w, h, d, i, boxes, x === 6); gift(hall, 5.98, .42, 27.12, .3, .24, .28, 5);
  { // the fireplace between the two windows
    const { x: X, z: Z, w, d } = FIRE, x0 = X - d, brick = (a, b, c) => { const row = Math.floor(b / .085), s = Math.floor((c + a + row % 2 * .1) / .2); const t = .8 + .35 * Math.abs(Math.sin(row * 12.9 + s * 78.2) * 43.7 % 1); return tint.setRGB(.36 * t, .1 * t, .07 * t); }, wall = (x0, x1, y0, y1, z0, z1) => { const nx = Math.max(1, Math.round((x1 - x0) / .2)), ny = Math.max(1, Math.round((y1 - y0) / .085)), nz = Math.max(1, Math.round((z1 - z0) / .2)); hall.m.add(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, nx, ny, nz).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), brick); };
    wall(x0, X, 0, 1.1, Z - w / 2, Z - .36); wall(x0, X, 0, 1.1, Z + .36, Z + w / 2); wall(x0, X, .82, 1.1, Z - .36, Z + .36); wall(X - .3, X, 1.18, F.h - .24, Z - .46, Z + .46); hall.m.add(new T.BoxGeometry(.04, .82, .72), 0x140c08, place(X - .03, .41, Z)); hall.m.add(new T.BoxGeometry(d - .06, .02, .72), 0x1c120c, place(X - d / 2, .012, Z)); hall.m.add(new T.BoxGeometry(d + .12, .08, w + .16), 0x7a4a28, place(X - d / 2 - .05, 1.14, Z)); hall.m.add(new T.BoxGeometry(.34, .05, w + .1), 0x6d6a68, place(x0 - .16, .025, Z)); for (const e of [-1, 1]) stick(hall.m, v(X - .3 + e * .07, .1, Z - .24), v(X - .3 - e * .07, .1 + .06 * (e + 1), Z + .24), .05, 0x4a2c18, 7);
    [[-.44, RED], [-.15, GREEN], [.15, 0x2458b8], [.44, RED]].forEach(([o, c]) => { const at = place(x0 - .1, 1.09, Z + o, -PI / 2); hall.m.add(new T.BoxGeometry(.12, .2, .06).translate(0, -.14, 0), c, at); hall.m.add(new T.BoxGeometry(.19, .1, .06).translate(.035, -.26, 0), c, at); hall.m.add(new T.BoxGeometry(.14, .06, .08).translate(0, -.03, 0), WHITE, at); });
    garland(hall, v(x0 + .06, 1.22, Z - w / 2), v(x0 + .06, 1.22, Z + w / 2), -.02, .05, WARM); for (const e of [-.64, -.54, .55, .64]) { const h = .12 + .08 * Math.abs(Math.sin(e * 40)); hall.m.add(new T.CylinderGeometry(.025, .027, h, 9), 0xf6ead0, place(X - .24, 1.18 + h / 2, Z + e)); hall.l.add(X - .24, 1.2 + h + .02, Z + e, 0xffa030, .016, .13); } wreath(hall, X - .38, 2, Z, .3, -PI / 2); boxes.push({ x0, x1: X + .02, y0: 0, y1: 1.18, z0: Z - w / 2, z1: Z + w / 2, sound: 'rock' }, { x0: X - .3, x1: X + .02, y0: 1.18, y1: F.h, z0: Z - .46, z1: Z + .46, sound: 'rock' });
  }
  for (const x of [-4, 5.6]) for (const z of [26.6, 32.4]) { const pts = Array.from({ length: 28 }, (_, i) => v(x, .905 + i * .08, z)); tube(hall.m, pts, .272, stripes(.62, 0xc4202c, 0xfff8f0), 20); } // the columns are candy canes
  for (const z of [26.6, 32.4]) for (const [a, b] of [[-8.9, -6.5], [-6.5, -4.3], [-3.7, -1.5], [-1.5, .8], [.8, 3], [3, 5.3], [5.9, 8.9]]) garland(hall, v(a, 3.15, z), v(b, 3.15, z), .16, .05); garland(hall, v(-2.8, 2.9, F.z0 + .16), v(-1, 2.8, F.z0 + .16), .07, .06); garland(hall, v(-1, 2.8, F.z0 + .16), v(.8, 2.9, F.z0 + .16), .07, .06); wreath(hall, 4.5, 2.96, F.z0 + .08, .24, 0); wreath(hall, -4.1, 1.75, F.z0 + .09, .3, 0);
  for (let i = 0; i < 7; i++) { const a = F.x0 + .15 + i * 2.53, b = a + 2.53; if (a < -3 || a > .5) hall.l.string(v(a, 2.8, F.z0 + .07), v(Math.min(b, 8.9), 2.8, F.z0 + .07), .13, .19, LIGHTS, .026); hall.l.string(v(a, 2.78, F.z1 - .22), v(Math.min(b, 8.9), 2.78, F.z1 - .22), .13, .19, LIGHTS, .026); } for (let i = 0; i < 5; i++) { const a = F.z0 + .2 + i * 2.5; for (const x of [F.x0 + .22, F.x1 - .07]) { if (x > 0 && i === 3) continue; hall.l.string(v(x, 2.84, a), v(x, 2.84, a + 2.5), .1, .19, LIGHTS, .026); } }
  for (let i = 0, n = 0; n < 16 && i < 200; i++) { // paper snowflakes on threads
    const x = R(-8, 8), z = R(23.8, 35), s = R(.12, .2), y = R(2.62, 2.9); if (Math.hypot(x - TREE.x, z - TREE.z) < 1.6 || Math.abs(z - 26.6) < .4 || Math.abs(z - 32.4) < .6 || Math.abs(x + 4) < .5 || Math.abs(x - 5.6) < .5 || x > -1.5 && x < 3 && z > 27.8 && z < 31.2) continue; n++; const at = place(x, y, z, R(0, 3), s); for (let k = 0; k < 6; k++) { const arm = g => hall.m.add(g.rotateZ(k * PI / 3), WHITE, at); arm(new T.BoxGeometry(.09, 1, .03).translate(0, .5, 0)); for (const e of [-1, 1]) arm(new T.BoxGeometry(.07, .36, .03).translate(0, .18, 0).rotateZ(e * .9).translate(0, .58, 0)); } stick(hall.m, v(x, y + s, z), v(x, F.h, z), .003, 0xd8d8d8, 3); }
  { const y = .362, x = 1.12, z = 29.22; hall.m.add(new T.CylinderGeometry(.12, .09, .018, 20), 0xf7f3ea, place(x, y + .009, z)); for (const [a, b, h] of [[-.04, .02, 0], [.045, .03, 0], [0, -.05, 0], [.01, .01, .02]]) hall.m.add(new T.CylinderGeometry(.043, .043, .018, 12), () => R() < .25 ? 0x3a2012 : 0xb87a3c, place(x + a, y + .027 + h, z + b)); } // cookies for Santa
  for (const q of hall.l.list) q[5] *= .5; /* a glow on white walls would look like fog */ finish(hall, inside, false, true); const lobby = inside;

  // the banner, with words on both sides, and the star, which lights itself
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 104; const g = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; const draw = () => { g.fillStyle = '#a81c28'; g.fillRect(0, 0, 1024, 104); g.fillStyle = '#fff6e4'; g.fillRect(0, 7, 1024, 5); g.fillRect(0, 92, 1024, 5); g.font = '400 66px "Lilita One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MERRY CHRISTMAS, MONKEYS!', 512, 56, 860); for (const x of [42, 982]) { g.save(); g.translate(x, 52); g.strokeStyle = '#fff6e4'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.moveTo(-9, 27); g.lineTo(0, 18); g.lineTo(9, 27); g.stroke(); } g.restore(); } tex.needsUpdate = true; }; draw(); document.fonts?.load('66px "Lilita One"').then(draw).catch(() => {});
    const m = new T.Mesh(new T.PlaneGeometry(4.3, .437), new T.MeshBasicMaterial({ map: tex, color: 0xdcd2c4 })); m.position.set(.8, 2.66, 32.42); lobby.add(m); const back = m.clone(); back.rotation.y = PI; back.position.z = 32.4; lobby.add(back); }
  const flame = new T.Mesh(new T.PlaneGeometry(.62, .56), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float uT;void main(){float x=(u.x-.5)*2.,t=uT*2.2,w=sin(u.y*9.-t*3.+x*2.)*.12+sin(u.y*17.-t*5.1)*.06,q=x+w*u.y;float h=.62+.2*sin(x*7.+t*1.7)+.13*sin(x*13.-t*2.9);float d=(1.-abs(q)*1.05)*h-u.y*.86;float k=smoothstep(0.,.36,d);vec3 c=mix(vec3(1.,.16,.01),vec3(1.,.74,.2),smoothstep(.08,.5,d));gl_FragColor=vec4(c*k*1.5,1.);\n#include <colorspace_fragment>\n}` })); flame.position.set(FIRE.x - .34, .36, FIRE.z); flame.rotation.y = -PI / 2; lobby.add(flame);
  const [sg] = star(0, 0, 0, .62), starM = new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); starM.position.copy(STAR); group.add(starM); mid.l.add(STAR.x, STAR.y, STAR.z, 0xffb040, .05, 1.5);
  for (const z of [mid, out, river, home, shop]) finish(z, group, z === mid && !LITE || z === home);

  // ---- falling snow. The flakes stay around you and are moved on the graphics card. None fall inside the buildings
  const FLAKES = 1500, SIZE = v(24, 13, 24), fp = [], fc = [], fi = []; for (let i = 0; i < FLAKES; i++) { const p = [Math.random(), Math.random(), Math.random()], s = Math.random(); for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { fp.push(...p); fc.push(...c, s); } const b = i * 4; fi.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('corner', new T.Float32BufferAttribute(fc, 3)); fg.setIndex(fi); const V3 = q => `vec3(${q.map(n => n.toFixed(2)).join()})`;
  const snow = new T.Mesh(fg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time, uEye: eye }, vertexShader: `uniform float uT;uniform vec3 uEye;attribute vec3 corner;varying vec2 u;varying float a;const vec3 S=${V3(SIZE.toArray())};
    bool under(vec3 p,vec3 lo,vec3 hi){return all(greaterThan(p,lo))&&all(lessThan(p,hi));}
    void main(){u=corner.xy;float s=corner.z;vec3 p=position*S;p.y-=uT*(.7+.6*s);p.x+=uT*.25+sin(uT*.7+s*40.)*.4;p.z+=cos(uT*.5+s*60.)*.4;p=mod(p-uEye,S)-S*.5+uEye;
      bool dry=under(p,${V3([F.x0 - .75, -1, F.z0 - .75])},${V3([F.x1 + .75, F.h + .4, F.z1 + 5.6])})||under(p,${V3([SHOP.x0 - .55, -1, SHOP.z0 - .55])},${V3([SHOP.x1 + .55, SHOP.h + .3, SHOP.z1 + .55])})||p.y<${WATER.toFixed(2)};
      vec4 m=viewMatrix*vec4(p,1.);float d=-m.z;a=(1.-smoothstep(8.,12.,d))*smoothstep(.35,1.1,d)*.9;m.xy+=corner.xy*(.014+.016*s)*length(viewMatrix[0].xyz);gl_Position=dry||a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m;}`, fragmentShader: 'varying vec2 u;varying float a;void main(){float d=1.-dot(u,u);if(d<=0.)discard;gl_FragColor=vec4(.93,.96,1.,a*min(1.,d*1.6));}' })); snow.frustumCulled = false; snow.renderOrder = 5; snow.name = 'snow'; scene.add(snow);

  // ---- Santa flies over now and then, at the same moment for everyone
  const sky = zone(); { const P = (x, y, z, s = 1, ry = 0) => place(x, y, z, ry, s); // it flies along +x
    const body = (x, side, lead) => { const at = P(x, 0, side * .55), h = sky.m, dot = (X, Y, Z, r, c, k = 1, ky = 1, kz = 1, heap = h) => heap.add(new T.SphereGeometry(r, 8, 6).scale(k, ky, kz).translate(X, Y, Z), c, at);
      h.add(new T.TorusGeometry(.17, .045, 6, 12).rotateX(PI / 2).rotateZ(-.6).translate(.5, .2, 0), 0xc4202c, at); dot(.68, .1, 0, .06, GOLD, 1, 1, 1, sky.s); dot(1.17, .62, 0, .115, 0xc99a6b, 1.1, .85); dot(-.68, .16, 0, .1, 0xf3e6d2, .8, 1.3); // collar and bell, muzzle, tail
      for (const e of [-1, 1]) { dot(1.08, .77, e * .145, .035, 0x140d08); dot(.8, .86, e * .22, .09, 0x8a5730, .5, .6, 1.3); h.add(new T.CylinderGeometry(.045, .045, .1, 6).rotateZ(.9).translate(1.02, -.55, e * .14), 0x20140c, at); h.add(new T.CylinderGeometry(.045, .045, .1, 6).rotateZ(.8).translate(-.51, -.56, e * .14), 0x20140c, at); }
      h.add(new T.CapsuleGeometry(.26, .75, 3, 9).rotateZ(PI / 2), 0x7b4a26, at); h.add(new T.CylinderGeometry(.13, .18, .62, 8).rotateZ(-.6).translate(.62, .38, 0), 0x7b4a26, at); h.add(new T.SphereGeometry(.2, 9, 7).scale(1.4, 1, .9).translate(.95, .68, 0), 0x8a5730, at); for (const e of [-1, 1]) { h.add(new T.CylinderGeometry(.04, .035, .75, 5).rotateZ(.9).translate(.72, -.32, e * .14), 0x5d3519, at); h.add(new T.CylinderGeometry(.035, .04, .75, 5).rotateZ(.8).translate(-.78, -.3, e * .14), 0x5d3519, at); h.add(new T.CylinderGeometry(.018, .028, .6, 5).rotateX(e * .5).rotateZ(.3).translate(.75, 1.05, e * .22), 0xd8c39a, at); h.add(new T.CylinderGeometry(.012, .018, .3, 4).rotateX(e * 1.2).translate(.7, 1.1, e * .32), 0xd8c39a, at); } sky.l.add(x + 1.24, .66, side * .55, lead ? 0xff2010 : 0x3a1a10, lead ? .09 : .05, lead ? .9 : 0); };
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) body(1.9 + i * 1.75, s, i === 3 && s === 1); for (const s of [-1, 1]) { stick(sky.m, v(.16, .53, s * .26), v(1.9, .3, s * .24), .015, 0xe0b030, 4); stick(sky.m, v(1.9, .3, s * .24), v(7.6, .3, s * .24), .015, 0xe0b030, 4); tube(sky.s, [v(-2.6, -.55, s * .5), v(-.2, -.55, s * .5), v(.35, -.4, s * .5), v(.6, 0, s * .5), v(.35, .25, s * .5)], .04, () => GOLD, 6); for (const x of [-2, -.6]) stick(sky.s, v(x, -.55, s * .5), v(x, -.2, s * .45), .03, GOLD, 5); }
    sky.s.add(new T.BoxGeometry(2.3, .55, 1), 0xb01c28, P(-1.25, 0, 0)); sky.s.add(new T.BoxGeometry(.18, 1, 1), 0xb01c28, P(-2.35, .35, 0)); sky.s.add(new T.BoxGeometry(2.34, .08, 1.06), GOLD, P(-1.25, .27, 0)); ball(sky.m, -1.72, .72, 0, .56, 0x7a4a24, 1, 14, 1, .86); sky.m.add(new T.CylinderGeometry(.4, .36, .26, 14, 1, true).translate(0, 1.27, 0), 0x8a5730, P(-1.72, 0, 0)); sky.m.add(new T.TorusGeometry(.4, .045, 6, 16).rotateX(PI / 2), 0x6a3f1e, P(-1.72, 1.4, 0)); sky.m.add(new T.CylinderGeometry(.38, .38, .02, 14), 0x3a2210, P(-1.72, 1.33, 0)); sky.s.add(new T.TorusGeometry(.375, .03, 6, 16).rotateX(PI / 2), GOLD, P(-1.72, 1.17, 0)); // an open sack
    for (const [x, z, w, h, i] of [[-1.88, .08, .28, .46, 0], [-1.55, .14, .24, .32, 2], [-1.62, -.17, .26, .4, 1]]) gift(sky, x, 1.34, z, w, h, w, i); sky.s.add(new T.BoxGeometry(.1, .42, 1), 0xb01c28, P(-.06, .3, 0).multiply(new T.Matrix4().makeRotationZ(-.35))); stick(sky.s, v(.02, .51, -.52), v(.02, .51, .52), .035, GOLD, 8); stick(sky.s, v(-2.35, .87, -.53), v(-2.35, .87, .53), .05, GOLD, 8);
    // his coat with its white trim, belt, mittens, a full beard and a moustache
    sky.m.add(new T.TorusGeometry(.375, .055, 7, 20).rotateX(PI / 2), 0xf6f7fb, P(-.55, .4, 0)); sky.m.add(new T.TorusGeometry(.405, .04, 6, 20).rotateX(PI / 2), 0x17120f, P(-.55, .58, 0)); sky.s.add(new T.BoxGeometry(.04, .13, .15), GOLD, P(-.11, .58, 0)); sky.m.add(new T.BoxGeometry(.045, .07, .08), 0x17120f, P(-.105, .58, 0)); ball(sky.m, -.24, .8, 0, .15, 0xffffff, .7, 10, 1.15, 1.05);
    for (const s of [-1, 1]) { ball(sky.m, .06, .565, s * .3, .105, 0xf6f7fb, .7, 9); ball(sky.m, .15, .535, s * .3, .095, 0x1f6b35, 1.15, 9); ball(sky.m, -.14, 1.085, s * .062, .06, 0xffffff, .7, 8, .6, 1.4); ball(sky.m, -.15, 1.262, s * .07, .035, 0xffffff, .6, 7, .6, 1.5); ball(sky.m, -.17, 1.13, s * .125, .035, 0xe79a86, .6, 7); } ball(sky.m, -.13, 1.14, 0, .035, 0xc9806a, 1, 7);
    
    ball(sky.m, -.55, .6, 0, .4, 0xc4202c, 1, 12, 1.05); ball(sky.m, -.5, 1.18, 0, .27, 0x7a4b2a, 1, 12, .9); ball(sky.m, -.3, 1.14, 0, .17, 0xe7cda4, .8, 10, 1, 1.2); ball(sky.m, -.32, .98, 0, .17, 0xffffff, .9, 10, 1, 1.2); for (const s of [-1, 1]) { ball(sky.m, -.145, 1.2, s * .065, .03, 0x1a1210, 1, 6); ball(sky.m, -.52, 1.22, s * .28, .09, 0xe7cda4, 1, 8); stick(sky.m, v(-.5, .8, s * .3), v(.1, .55, s * .3), .09, 0xc4202c, 9); } hat(sky.m, P(-.54, -.1, 0, 1.68, PI / 2)); for (let i = 0; i < 9; i++) sky.l.add(-2.4 + i * .28, .33, .54, LIGHTS[i % 5], .04), sky.l.add(-2.4 + i * .28, .33, -.54, LIGHTS[i % 5], .04); }
  const santa = new T.Group(); finish(sky, santa, false, true); santa.name = 'santa'; santa.visible = false; scene.add(santa);

  const S = { star: 0, santa: false, far: 1e9 }, near = v(); let every = 96, last = false;
  return {
    S, group, lobby, snow, santa, lamps, star: STAR, trees, ramp, keep,
    // P: the player. hands: where their hands are. head: their eyes. onStar and onSanta: what the game does then
    update(dt, { t, P, hands, head, calm, onStar, onSanta }) {
      time.value = calm ? 0 : t; eye.value.copy(head); S.star = Math.max(0, S.star - dt); party.value += ((S.star > 0 && !calm ? 1 : 0) - party.value) * Math.min(1, dt * 4); if (!calm) starM.rotation.y = t * .5; starM.scale.setScalar(1 + .25 * party.value);
      if (!S.star && Math.hypot(P.pos.x - STAR.x, P.pos.z - STAR.z) < 2.6 && P.pos.y > STAR.y - 3) { let hit = near.copy(P.pos).setY(P.pos.y + 1).distanceTo(STAR) < 1.15 || head.distanceTo(STAR) < .8; for (const h of hands) if (h.live !== false && h.pos.distanceTo(STAR) < .8) hit = true; if (hit) { S.star = 9; onStar(); } }
      const u = Date.now() / 1000 % every / 19, on = !calm && u < 1 && P.pos.z > -60 && P.pos.z < 70 && Math.abs(P.pos.x) < 60; santa.visible = on; if (on) { const a = lerp(-1.15, 1.15, u), X = Math.sin(a) * 62; santa.position.set(X, 21 + 5 * Math.sin(u * PI) + Math.sin(t * 2) * .3, -2 - Math.cos(a) * 14); santa.rotation.set(0, a * .35, Math.cos(u * PI) * .14 + Math.sin(t * 2.4) * .03); if (!last) onSanta(santa.position); } last = on;
    },
  };
}
// Sector B gets one sad little tree by its entrance. Somebody tried.
export function sadTree(to) { const z = zone(), x = -10.1, zz = 28.15, twig = (a, b, r) => stick(z.m, a, b, r, 0x2a1c12, 5, r * .5); twig(v(x, 0, zz), v(x + .06, 1.15, zz + .03), .035); for (let i = 0; i < 11; i++) { const y = .3 + i * .075, a = i * 2.4, l = .42 * (1 - y / 1.35); twig(v(x + y * .05, y, zz), v(x + Math.cos(a) * l, y - .06 - .1 * l, zz + Math.sin(a) * l), .012); if (i % 2) z.l.add(x + Math.cos(a) * l, y - .11 - .1 * l, zz + Math.sin(a) * l, i === 5 ? 0xffb030 : 0x8c0f08, .024, .15); } const m = z.m.mesh(new T.MeshBasicMaterial({ vertexColors: true, color: 0x8a8a8a }), false); m.receiveShadow = false; to.add(m, ...z.l.meshes()); }

// ---- a music box in the giant tree. It plays carols from notes, as the radio does
export function createCarols({ sound, me }) {
  let A = null, song = null, broken = false; const S = { on: false };
  return { S, update(P) {
    const g = sound.graph, ac = sound.context; if (broken || !sound.running || !g) return; const d = Math.hypot(P.pos.x - GIANT.x, P.pos.z - GIANT.z), mix = sound.S.mix, want = mix && mix.jungle > .3 && d < 32;
    try {
      if (!want) { if (A) A.vol.gain.setTargetAtTime(0, ac.currentTime, .3); S.on = false; return; } song ??= perform(CAROL).then(b => { const vol = ac.createGain(), pan = ac.createPanner(), src = ac.createBufferSource(); vol.gain.value = 0; pan.panningModel = 'equalpower'; pan.refDistance = 5; pan.rolloffFactor = 1.5; if (pan.positionX) { pan.positionX.value = GIANT.x; pan.positionY.value = 3; pan.positionZ.value = GIANT.z; } else pan.setPosition(GIANT.x, 3, GIANT.z); src.buffer = b; src.loop = true; src.connect(vol).connect(pan).connect(g.out); src.start(0, Date.now() / 1000 % b.duration); A = { vol }; }).catch(() => { broken = true; });
      if (A) { S.on = true; A.vol.gain.setTargetAtTime(me.sound ? .5 * loudness(me.music) : 0, ac.currentTime, .3); }
    } catch { broken = true; }
  } };
}
