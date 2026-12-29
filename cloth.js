// Real clothes for the monkeys: jerseys, suits, vests and sashes. A piece of cloth is the monkey's own body, a little bigger, so it bends the way the body
// does. What it looks like is painted on a canvas, front on the left half and back on the right, and wherever nothing is painted there is no cloth.
import * as T from 'three';
import { LITE } from './device.js';

const WIDE = .5, LOW = -.03, HIGH = .57; // the part of the body that the canvas covers, in metres: from -WIDE to WIDE, and up from LOW to HIGH
const W = LITE ? 1024 : 2048, S = W / 4 / WIDE, H = Math.round((HIGH - LOW) * S), bodies = new Map();

// The body without its head and hands, blown up by puff metres
function body(monkey, puff) {
  if (bodies.has(puff)) return bodies.get(puff); monkey.full ??= monkey.mesh.geometry; const cell = LITE ? .022 : .013, g = monkey.thin(cell), p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index;
  const head = monkey.mesh.skeleton.bones.findIndex(b => b.name === 'head'), heady = i => { let w = 0; for (let j = 0; j < 4; j++) if (si.getComponent(i, j) === head) w += sw.getComponent(i, j); return w; };
  const at = new Map(), pos = [], from = [], tri = []; const point = i => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(n => Math.round(n * 1e4)).join(); if (!at.has(k)) { at.set(k, from.length); from.push(i); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } return at.get(k); };
  for (let i = 0; i < idx.count; i += 3) { const t = [0, 1, 2].map(j => idx.getX(i + j)); if (t.some(j => p.getY(j) > .56 || Math.abs(p.getX(j)) > WIDE || heady(j) > .6)) continue; const q = t.map(point); if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) tri.push(...q); }
  const whole = new T.BufferGeometry(); whole.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); whole.setIndex(tri); whole.computeVertexNormals(); const n = whole.attributes.normal; // one normal for each place, so that no gaps open when it grows
  const out = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [] }, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i < tri.length; i += 3) {
    a.fromArray(pos, tri[i] * 3); b.fromArray(pos, tri[i + 1] * 3).sub(a); c.fromArray(pos, tri[i + 2] * 3).sub(a); const front = b.cross(c).z >= 0;
    for (let j = 0; j < 3; j++) { const k = tri[i + j], x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2], o = from[k]; out.position.push(x + n.getX(k) * puff, y + n.getY(k) * puff, z + n.getZ(k) * puff); out.normal.push(n.getX(k), n.getY(k), n.getZ(k)); out.uv.push(front ? .25 + x / WIDE / 4 : .75 - x / WIDE / 4, (y - LOW) / (HIGH - LOW)); for (let q = 0; q < 4; q++) { out.skinIndex.push(si.getComponent(o, q)); out.skinWeight.push(sw.getComponent(o, q)); } }
  }
  const geo = new T.BufferGeometry(); for (const k of ['position', 'normal']) geo.setAttribute(k, new T.Float32BufferAttribute(out[k], 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(out.uv, 2)); geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(out.skinIndex, 4)); geo.setAttribute('skinWeight', new T.Float32BufferAttribute(out.skinWeight, 4)); geo.boundingSphere = new T.Sphere(new T.Vector3(0, .3, 0), 1);
  bodies.set(puff, geo); return geo;
}

// What a painter gets: x goes to the right as you look at it, y goes up, both in metres on the body
const brush = (g, back) => { const X = x => W * (back ? .75 : .25) + x * S, Y = y => H - (y - LOW) * S; return {
  g, back, S, X, Y, path(pts) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); }, fill(pts, c) { this.path(pts); g.fillStyle = c; g.fill(); }, line(pts, w, c) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.lineWidth = w * S; g.strokeStyle = c; g.lineJoin = g.lineCap = 'round'; g.stroke(); }, dot(x, y, r, c) { g.beginPath(); g.arc(X(x), Y(y), r * S, 0, 7); g.fillStyle = c; g.fill(); },
  text(s, x, y, size, c, { font = '"Lilita One", Nunito, "Arial Black", sans-serif', edge, wide = .24, turn = 0 } = {}) { g.save(); g.translate(X(x), Y(y)); g.rotate(-turn); g.font = `400 ${size * S}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (edge) { g.lineJoin = 'round'; g.lineWidth = size * S * .16; g.strokeStyle = edge; g.strokeText(s, 0, 0, wide * S); } g.fillStyle = c; g.fillText(s, 0, 0, wide * S); g.restore(); },
}; };
const ARM = [.165, .44], D = [.645, -.764], N = [.764, .645];
export const onArm = (s, l, w) => [s * (ARM[0] + D[0] * l + N[0] * w), ARM[1] + D[1] * l + N[1] * w]; // l metres down the arm of side s, w metres out from its middle
export const band = (s, l0, l1, w = .13) => [onArm(s, l0, w), onArm(s, l1, w), onArm(s, l1, -w), onArm(s, l0, -w)]; // a piece of a sleeve
// The outline of a shirt: hem is its lower edge, sleeve how long the arms are, neck how deep it is open in front
export function shirt(b, color, { hem = .1, sleeve = .17, neck = .05, top = .535, wide = .11 } = {}) {
  const g = b.g, d = b.back ? .012 : neck; b.fill([[-.215, hem], [.215, hem], [.215, .565], [wide, .565], [wide * .82, top - d * .45], [0, top - d], [-wide * .82, top - d * .45], [-wide, .565], [-.215, .565]], color); if (sleeve > 0) for (const s of [1, -1]) b.fill(band(s, -.07, sleeve), color); g.globalCompositeOperation = 'source-atop'; // from here on, paint only lands on the cloth
}

const pics = new Map(); // the painted canvases, shared by everybody who wears the same
function picture(key, paint) {
  let p = pics.get(key); if (!p) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: false }); for (const back of [false, true]) { g.save(); g.beginPath(); g.rect(back ? W / 2 : 0, 0, W / 2, H); g.clip(); g.globalCompositeOperation = 'source-over'; paint(brush(g, back)); g.restore(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; pics.set(key, p = { t, n: 0 }); }
  p.n++; return { map: p.t, free() { if (--p.n <= 0) { p.t.dispose(); pics.delete(key); } } };
}
// Puts a piece of cloth on a monkey. Returns what cosmetics.js keeps in worn.live
export function wearCloth(monkey, key, { puff = .018, rough = .85, paint }) {
  const pic = picture(key, paint), mat = new T.MeshStandardMaterial({ map: pic.map, alphaTest: .5, roughness: rough, side: T.DoubleSide, shadowSide: T.BackSide }), m = new T.SkinnedMesh(body(monkey, puff), mat); m.bind(monkey.mesh.skeleton, monkey.mesh.bindMatrix); m.frustumCulled = false; m.receiveShadow = true; monkey.mesh.parent.add(m);
  return { root: m, tick() {}, free() { m.removeFromParent(); mat.dispose(); pic.free(); } };
}
