// Jordan, a cockatiel: grey, with a yellow face, orange cheeks, a crest and white on the wings. Jordan flies round and round low
// over the jungle. Whoever has the beta menu or the mod menu can whistle (mods.js): then Jordan comes down, through the door if need be, and
// sits on their shoulder until they let go. In a room everyone sees the same bird: the game that leads the baby (baby.js) says how
// far along the round Jordan is, and whoever has Jordan on the shoulder says so. Everything else each game works out by itself.
import * as T from 'three';
import { LITE } from './device.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { F, DOOR, inVent } from './facility-plan.js';
import { SHOP, WAY, inShop } from './shop-plan.js';
import { inSector, S as SECTOR } from './sector-plan.js';
import { ground } from './world.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep } = T.MathUtils, UP = v(0, 1, 0);
export const NAME = 'Jordan';
const SPEED = 5, LOW = 4.6, IN_SKY = 1.5, ON_YOU = .95, FAR = 75;                    // metres a second, metres above the ground, how big up there (so that you can see the bird) and on a shoulder, and from how far you see the bird
const ROUND = [[-1, 15.6], [9.9, 11], [14.7, 1.1], [11.6, -5.3], [9.7, -9], [7.3, -14.9], [-5.6, -19.3], [-10.2, -17], [-17.5, -10.3], [-17.7, -6.3], [-12.7, .3], [-13.2, 6.6], [-10.5, 11.5]]; // the way round: x, z
const SEAT = [-.2, .492, -.012], LYING = { x0: F.x0, x1: F.x1, z0: F.z0, z1: F.z1 };  // on the shoulder, measured on a monkey as it stands in the model file
const C = { grey: 0x7d8188, dark: 0x54575e, pale: 0x9da1a7, white: 0xf7f4ec, face: 0xf9e04d, crest: 0xe9d56a, cheek: 0xf26a1b, beak: 0x6b6a70, foot: 0x9a8584, eye: 0x0a0808 };

// ---- the model. +z is ahead and +y is the back; every part is one mesh, colored point by point
const tint = new T.Color(), paint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) tint.set(typeof f === 'function' ? f(p.getX(i), p.getY(i), p.getZ(i), i) : f).toArray(c, i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; };
const mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), clamp(k, 0, 1));
function loft(rings, n, color) { // a smooth body along z from rings of [z, y, half width, half height]
  const m = 24, pos = [], idx = [], line = k => new T.CatmullRomCurve3(rings.map(r => v(r[0], r[k], r[k + 1])), false, 'centripetal'); const a = line(1), b = line(2), p = v(), q = v();
  for (let i = 0; i <= m; i++) { a.getPoint(i / m, p); b.getPoint(i / m, q); for (let j = 0; j <= n; j++) { const t = j / n * Math.PI * 2; pos.push(Math.sin(t) * Math.max(0, q.y), p.y + Math.cos(t) * Math.max(0, q.z), p.x); } }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = i * (n + 1) + j; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal, S = g.attributes.position; // outwards, whichever way the rings run
  if (N.getX((m >> 1) * (n + 1) + (n >> 2)) * S.getX((m >> 1) * (n + 1) + (n >> 2)) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } return paint(g, color);
}
function feather(len, wide, color, bend = .1, m = 7) { // lies flat and points backwards from where it grows
  const pos = [], idx = []; for (let i = 0; i <= m; i++) { const t = i / m, w = wide / 2 * Math.min(1, .55 + t * 1.6) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 5))); for (const s of [-1, 0, 1]) pos.push(s * w, (s ? 0 : wide * .07) - bend * len * t * t, -len * t); }
  for (let i = 0; i < m; i++) for (let j = 0; j < 2; j++) { const k = i * 3 + j; idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return paint(g, (x, y, z) => { const t = -z / len; return typeof color === 'function' ? color(t, x / wide) : color; });
}
const ball = (rx, ry, rz, x, y, z, color, n = 14) => paint(new T.SphereGeometry(1, n, Math.round(n * .7)).scale(rx, ry, rz).translate(x, y, z), color);
const turned = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new T.Matrix4().compose(v(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), v(1, 1, 1)));
const rod = (a, b, r, color) => { const d = b.clone().sub(a), l = d.length(); return paint(new T.CylinderGeometry(r * .85, r, l, 8).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.divideScalar(l))).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), color); };
const flip = g => { g.scale(-1, 1, 1); const i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; return g; };

function shapes() {
  const body = [loft([[-.112, .006, .004, .004], [-.095, .005, .015, .013], [-.06, .002, .029, .028], [-.02, 0, .039, .038], [.02, -.002, .042, .041], [.05, .002, .036, .036], [.074, .008, .027, .028], [.094, .014, .021, .022], [.105, .016, .012, .012]], 26, (x, y, z) => mix(y > .012 ? C.grey : C.pale, C.dark, y > .02 ? .25 : 0).multiplyScalar(.94 + .1 * Math.sin(z * 420 + Math.sin(x * 260) * 1.6)))];
  const head = [], cheek = (x, y, z) => Math.hypot(y - .012, z - .008);
  head.push(paint(new T.SphereGeometry(1, 44, 32).scale(.0265, .0275, .0305).translate(0, .017, .013), (x, y, z) => { const c = cheek(x, y, z); if (c < .0105 && Math.abs(x) > .015) return mix(C.cheek, C.face, smoothstep(c, .0085, .0105) * .5); const back = smoothstep(-z + .004 - Math.max(0, y - .02) * .55, 0, .012); return mix(C.face, y < -.002 ? C.pale : C.grey, Math.max(back, smoothstep(-y, .001, .008))); }));
  head.push(ball(.007, .0105, .0085, 0, .0125, .0435, C.beak), ball(.0035, .008, .004, 0, .004, .0475, C.dark), ball(.0062, .0045, .004, 0, .0225, .0415, 0xb9a9a0));
  for (const s of [1, -1]) head.push(ball(.0056, .0056, .0056, s * .0208, .0225, .0262, C.white), ball(.0046, .0050, .0050, s * .0222, .0225, .0265, C.eye), ball(.0012, .0012, .0012, s * .0262, .0245, .0285, 0xffffff, 8));
  const crest = [[.034, .3], [.046, .52], [.06, .74], [.07, .95], [.062, 1.18], [.05, 1.42], [.036, 1.66]].flatMap(([len, a], i) => [turned(feather(len, .0085, t => mix(C.face, i > 3 ? C.pale : C.crest, t), -.32), (i % 2 ? .0022 : -.0022), 0, .009 - i * .0034, Math.PI / 2 - a * .62 + .12, 0, 0)]);
  const tail = [-4, -3, -2, -1, 1, 2, 3, 4, 0].map((k, i) => turned(feather(.175 - Math.abs(k) * .018, .017, (t, x) => mix(Math.abs(k) > 2 ? C.pale : C.dark, C.grey, .5 + .4 * Math.sin(t * 9)), .05), k * .0026, .001 * (4 - Math.abs(k)), 0, 0, k * .036));
  // one wing, stretched out towards +x: an inner half with the white patch and an outer half with the long feathers
  const inner = [turned(loft([[0, 0, .004, .004], [.02, 0, .012, .009], [.06, 0, .010, .007], [.105, 0, .007, .005]], 12, C.dark), 0, 0, 0, 0, Math.PI / 2)], outer = [turned(loft([[-.004, 0, .005, .005], [.03, 0, .0065, .005], [.075, 0, .003, .003], [.09, 0, .001, .001]], 10, C.dark), 0, 0, -.001, 0, Math.PI / 2 + .12)];
  for (let i = 0; i < 8; i++) inner.push(turned(feather(.092, .024, t => mix(C.dark, C.grey, 1 - t * .7)), .004 + i * .0138, -.0012 * (i % 2) - .001, -.002, 0, -.03));
  for (let i = 0; i < 8; i++) inner.push(turned(feather(.056, .022, t => i > 1 ? C.white : mix(C.grey, C.pale, t), .12), .004 + i * .0138, .004 + .001 * (i % 2), 0, 0, -.03));
  for (let i = 0; i < 7; i++) inner.push(turned(feather(.026, .022, t => mix(C.grey, C.pale, t * .6), .2), .008 + i * .0155, .0075, .004));
  for (let i = 0; i < 9; i++) { const k = i / 8; outer.push(turned(feather(lerp(.094, .136, Math.sin(k * 2.2)), .021, t => mix(C.grey, C.dark, .35 + t * .8), .04), .002 + k * .076, -.0011 * i, -.002 - k * .008, 0, -lerp(.04, 1.16, k))); if (i < 8) outer.push(turned(feather(.05, .02, t => i < 3 ? C.white : mix(C.grey, C.pale, t * .5), .1), .002 + k * .072, .004 - .0004 * i, 0, 0, -lerp(.04, 1.0, k))); }
  // the same wing folded against the body
  const shut = [loft([[-.115, -.002, .0015, .004], [-.08, -.001, .005, .011], [-.03, 0, .0085, .021], [.02, .001, .0095, .025], [.055, .003, .0075, .017], [.07, .004, .002, .005]], 16, (x, y, z) => y < .004 && y > -.019 && z > -.05 && z < .048 ? mix(C.white, C.pale, z < -.035 ? .5 : 0) : mix(C.grey, C.dark, z < -.04 ? .55 : .1 + .25 * Math.abs(Math.sin(z * 260 + y * 90))))];
  for (let i = 0; i < 4; i++) shut.push(turned(feather(.085, .014, t => mix(C.grey, C.dark, .4 + t * .6), .02), 0, .001 + i * .0022, -.07 - i * .004, 0, .06, 1.25));
  const legs = [1, -1].flatMap(s => [rod(v(s * .015, .058, -.004), v(s * .017, .008, .004), .0042, C.foot), ball(.012, .017, .013, s * .015, .055, -.003, C.pale), ...[[-.32, .025], [.22, .027], [2.8, .02], [-2.7, .018]].map(([a, l]) => rod(v(s * .017, .006, .004), v(s * .017 + Math.sin(a) * l, .003, .004 + Math.cos(a) * l), .0034, C.foot))]);
  const one = l => mergeGeometries(l.map(g => { for (const k in g.attributes) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
  return { body: one(body), head: one(head), crest: one(crest), tail: one(tail), inner: one(inner), outer: one(outer), shut: one(shut), legs: one(legs) };
}

export function birdBody() {
  const G = shapes(), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: T.DoubleSide, emissive: 0x22201c }), root = new T.Group(), body = new T.Group(), head = new T.Group(), crest = new T.Group(), tail = new T.Group(); root.name = 'jordan';
  const add = (to, g, shade) => { const m = new T.Mesh(g, mat); m.castShadow = !!shade && !LITE; to.add(m); return m; };
  root.rotation.order = 'YXZ'; root.add(body); add(body, G.body, 1); body.add(head, tail); head.position.set(0, .016, .094); add(head, G.head, 1); head.add(crest); crest.position.set(0, .041, .008); add(crest, G.crest); tail.position.set(0, .005, -.094); add(tail, G.tail, 1); const legs = add(root, G.legs);
  const wings = [1, -1].map(s => { const w = new T.Group(), o = new T.Group(), g = n => s > 0 ? G[n] : flip(G[n].clone()); w.position.set(s * .026, .022, .046); add(w, g('inner'), 1); o.position.set(s * .108, 0, 0); add(o, g('outer'), 1); w.add(o); const shut = new T.Group(); shut.position.set(s * .034, .006, .002); shut.rotation.set(0, s * .1, s * .22); add(shut, g('shut')); body.add(w, shut); return { s, w, o, shut }; });
  return { root, body, head, crest, tail, legs, wings, mat };
}

// The round, as a closed curve that goes over whatever stands in its way.
function round(world) {
  const flat = new T.CatmullRomCurve3(ROUND.map(([x, z]) => v(x, 0, z)), true, 'centripetal'), n = 240, ys = [], p = v(), raw = [];
  for (let i = 0; i < n; i++) {
    flat.getPointAt(i / n, p); raw.push([p.x, p.z]); const low = Math.max(ground(p.x, p.z), 0) + LOW; let y = low;
    for (const c of world.canopies) { const d = Math.hypot(p.x - c.x, p.z - c.z) / (c.r + .3); if (d < 1) y = Math.max(y, c.y + c.ry * Math.sqrt(1 - d * d) + .5); }
    for (let k = 0; k < 40 && world.shapes.near(p.set(p.x, y, p.z), .9); k++) y += .25; ys.push(y);
  }
  const top = ys.map((_, i) => { let m = 0; for (let j = -6; j <= 6; j++) m = Math.max(m, ys[(i + j + n) % n]); return m; }), soft = top.map((_, i) => { let s = 0; for (let j = -6; j <= 6; j++) s += top[(i + j + n) % n]; return s / 13; });
  const line = new T.CatmullRomCurve3(raw.filter((_, i) => i % 4 === 0).map(([x, z], i) => v(x, soft[i * 4], z)), true); line.arcLengthDivisions = 600; line.long = line.getLength(); return line;
}

export function createBird({ scene, world, baby, whereIs, roof, calm }) {
  const { root, body, head, crest, tail, legs, wings } = birdBody(), line = round(world), LONG = line.long; scene.add(root);
  const label = document.createElement('canvas'); label.width = 256; label.height = 72; const tag = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(label), depthWrite: false, toneMapped: false })); tag.material.map.colorSpace = T.SRGBColorSpace; tag.scale.set(.64, .18, 1); scene.add(tag);
  function write() { const g = label.getContext('2d'); g.clearRect(0, 0, 256, 72); g.font = 'bold 42px Nunito, Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(NAME).width + 40; g.fillStyle = '#17130fe0'; g.beginPath(); g.roundRect(128 - w / 2, 6, w, 60, 18); g.fill(); g.fillStyle = '#ffe25a'; g.fillText(NAME, 128, 38, 240); tag.material.map.needsUpdate = true; }

  // mode: 'sky' on the round, 'trip' between the round and a shoulder, 'sit' on a shoulder
  const B = { mode: 'sky', u: Math.random(), pos: v(), vel: v(), trip: null, who: null, perch: 0, size: IN_SKY, grow: 1, yaw: 0, tilt: 0, roll: 0, beat: 0, power: 1, t: 0, sitT: 0, look: 0, nod: 0, to: 0, dip: 0, wait: 0, sing: 6, proud: 0, bump: 0 };
  const R = { on: false, rev: 0, holder: null, wear: [], told: null, saidAt: -9, said: 0 };
  const m4 = new T.Matrix4(), shift = new T.Matrix4(), at = v(), at2 = v(), way = v(), was = v(), big = v(), seatQ = new T.Quaternion(), flyQ = new T.Quaternion(), eul = new T.Euler(0, 0, 0, 'YXZ'), seat = { pos: v(), fwd: v(0, 0, 1), scale: 1 };
  const wrap = u => u - Math.floor(u), along = (u, out) => line.getPointAt(wrap(u), out), ahead = (u, out) => line.getTangentAt(wrap(u), out);

  // Rooms with a way in from the jungle, and all other places
  const area = p => inVent(p.x, p.z) ? 'vent' : p.x > LYING.x0 && p.x < LYING.x1 && p.z > LYING.z0 && p.z < LYING.z1 && p.y < F.h ? 'lobby' : inShop(p.x, p.z) && p.y < SHOP.y + SHOP.h ? 'shop' : inSector(p.x, p.z) && p.y < SECTOR.top ? 'sector' : whereIs(p);
  const door = (DOOR.x0 + DOOR.x1) / 2, shopDoor = (WAY.x0 + WAY.x1) / 2, DOORS = { lobby: [v(door, 1.75, F.z0 - 3.2), v(door, 1.75, F.z0 + 1.2)], shop: [v(shopDoor, SHOP.y + 1.5, SHOP.z1 + 2.4), v(shopDoor, SHOP.y + 1.5, SHOP.z1 - .7)] };

  // ---- where the seat is. Everyone works this out from the pose of whoever has the bird, so only who that is has to be shared
  function findSeat(m, mine) {
    m.root.updateMatrixWorld(true); const wear = mine ? api.wear() : R.wear, right = !wear.includes('wrtb'), left = !wear.includes('zyvex'), eyes = mine && api.inside(); // little wrtb sits on the right, the lizard lies on the left. With both on, the head is free
    if (!right && !left && !eyes) { let y = .862; for (const q of m.bones.head.children) if (q.isMesh && m.worn?.list.includes(q)) { if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); y = Math.max(y, q.geometry.boundingBox.max.y - .01); } const p = m.restPos.head; m4.copy(m.bones.head.matrixWorld).multiply(shift.makeTranslation(-p.x, -p.y, -p.z)); at.set(0, y, -.01); }
    else { const p = m.restPos.chest, s = right || !left ? 1 : -1; if (eyes) m4.makeRotationY(m.root.rotation.y).setPosition(eyes).multiply(shift.makeTranslation(0, -.722, 0)); else m4.copy(m.bones.chest.matrixWorld).multiply(shift.makeTranslation(-p.x, -p.y, -p.z)); at.set(SEAT[0] * s, SEAT[1], SEAT[2] + (eyes ? .12 : 0)); if (eyes && !right && !left) at.x -= .13; } // in a headset the bird keeps to your eyes, like little wrtb
    m4.decompose(at2, seatQ, big); seat.pos.copy(at).applyMatrix4(m4); seat.scale = big.x; seat.fwd.set(0, 0, 1).applyQuaternion(seatQ); eul.set(0, Math.atan2(seat.fwd.x, seat.fwd.z), 0); flyQ.setFromEuler(eul); seatQ.slerp(flyQ, .65); // stays more upright than you
  }
  // ---- trips
  function leg() { // the next piece of the way
    const t = B.trip, last = !t.via.length; t.from.copy(B.pos); t.v0.copy(B.vel); t.t = 0; t.next = last ? null : t.via.shift(); goal(t, 0); t.last = clamp(t.from.distanceTo(t.to) / (last && t.end === 'sit' ? 5.5 : 6.5), last ? 1.1 : .3, 7);
  }
  function goal(t) {
    if (t.next) { t.to.copy(t.next); (t.via[0] ? way.copy(t.via[0]) : t.end === 'sit' ? way.copy(seat.pos) : along(B.u, way)).sub(t.from).normalize().multiplyScalar(4.5); t.v1.copy(way); if (t.dir) t.v1.set(0, 0, 4 * t.dir); }
    else if (t.end === 'sit') { t.to.copy(seat.pos); t.v1.copy(seat.fwd).multiplyScalar(.5).setY(-.9); }
    else if (t.end === 'gone') { t.to.copy(t.off); t.v1.copy(t.off).sub(t.from).normalize().multiplyScalar(4); }
    else { const left = Math.max(0, (t.last ?? 3) - t.t) * SPEED / LONG; along(B.u + left, t.to); ahead(B.u + left, t.v1).multiplyScalar(SPEED); }
  }
  function send(end) {
    const here = area(B.pos), t = B.trip = { end, via: [], from: v(), v0: v(), to: v(), v1: v(), t: 0, last: 3, next: null, off: v(), dir: 0 };
    if (end === 'sit') {
      const there = area(seat.pos); B.sitT = 0; if (here !== there || B.pos.distanceTo(seat.pos) > 120) {
        const inn = DOORS[there], out = DOORS[here]; if (here === '' && inn) { t.via = inn.map(p => p.clone()); t.dir = there === 'lobby' ? 1 : -1; } else if (there === '' && out) { t.via = [out[1].clone(), out[0].clone()]; t.dir = here === 'lobby' ? -1 : 1; }
        else { // no way for a bird from there to here: Jordan comes from close by, out of the dark or from above
          const top = roof(seat.pos.x, seat.pos.z, seat.pos.y), low = top < seat.pos.y + 9; at.copy(seat.fwd).setY(0).normalize().applyAxisAngle(UP, .5); B.pos.copy(seat.pos).addScaledVector(at, low ? 2 : 8); B.pos.y += low ? Math.min(1, Math.max(.2, top - seat.pos.y - .35)) : 5; B.vel.copy(at).multiplyScalar(-3); B.grow = .02;
        }
      }
    } else if (DOORS[here]) { t.via = [DOORS[here][1].clone(), DOORS[here][0].clone()]; t.dir = here === 'lobby' ? -1 : 1; }
    else if (here !== '') { t.end = 'gone'; const top = roof(B.pos.x, B.pos.z, B.pos.y); at.copy(seat.fwd).setY(0).normalize(); t.off.copy(B.pos).addScaledVector(at, 3); t.off.y += Math.min(4, Math.max(.2, top - B.pos.y - .4)); }
    B.mode = 'trip'; leg();
  }
  function travel(dt) {
    const t = B.trip; t.t += dt; goal(t); const T1 = t.last, e = clamp(t.t / T1, 0, 1), e2 = e * e, e3 = e2 * e; was.copy(B.pos);
    B.pos.copy(t.from).multiplyScalar(2 * e3 - 3 * e2 + 1).addScaledVector(t.v0, (e3 - 2 * e2 + e) * T1).addScaledVector(t.to, 3 * e2 - 2 * e3).addScaledVector(t.v1, (e3 - e2) * T1); at.copy(B.pos).sub(was).divideScalar(dt); B.vel.lerp(at.clampLength(0, 14), 1 - Math.exp(-dt * 20));
    if (t.end === 'gone') B.grow = Math.min(B.grow, clamp((T1 - t.t) / .35, .02, 1)); if (e < 1) return;
    if (t.next) leg(); else if (t.end === 'sit') { B.mode = 'sit'; B.trip = null; B.sitT = 0; B.proud = 1.6; B.dip = 1; B.sing = 2.5 + Math.random() * 3; api.say('tweet', seat.pos, .35); api.onSit(B.who); } else { B.mode = 'sky'; B.trip = null; if (t.end === 'gone') { along(B.u, B.pos); B.grow = .02; } }
  }

  const api = {
    root, B, line, mine: false, inside: () => null, wear: () => [], say() {}, onSit() {}, get holder() { return api.mine ? 'me' : R.holder; },
    call() { if (api.mine || R.holder) return false; api.mine = true; R.rev++; return true; }, free() { api.mine = false; },
    share() { if (B.t - R.saidAt > 1 || B.t < R.saidAt) { R.saidAt = B.t; R.said = Math.round(B.u * 1e4) / 1e4; } return { jh: api.mine ? R.rev : null, jr: baby.leading ? R.said : null }; },
    join() { Object.assign(R, { on: true, rev: api.mine ? 1 : 0, holder: null, told: null }); }, leave() { Object.assign(R, { on: false, holder: null, told: null }); },
    hear(peers, mineId, others) {
      let best = null; for (const [id, p] of peers) if (Number.isInteger(p.jh) && p.jh > 0 && p.jh < 1e6 && others.has(id) && (!best || p.jh > best.rev || p.jh === best.rev && id < best.id)) best = { id, rev: p.jh };
      if (best && api.mine) { if (best.rev > R.rev || best.rev === R.rev && best.id < mineId) api.mine = false; else best = null; } if (best) R.rev = Math.max(R.rev, best.rev); // two at once: the later one, then the smaller id
      const id = best?.id ?? null; if (id && id !== R.holder) { const m = baby.body(id); if (m && B.t > 1) api.say('call', m.root.position, .7); } R.holder = id; R.wear = id ? others.get(id).wear : [];
      const g = baby.leading ? null : peers.find(([id]) => id === baby.boss)?.[1].jr; if (Number.isFinite(g) && g >= 0 && g <= 1 && g !== R.told) { R.told = g; const off = wrap(g - B.u + .5) - .5; if (Math.abs(off) * LONG > 12 && B.mode === 'sky') B.grow = .02; B.bump = Math.abs(off) * LONG > 12 ? (B.u = g, 0) : off; }
    },
    update(dt, eye) {
      if (dt <= 0) return; dt = Math.min(dt, .1); const k = r => 1 - Math.exp(-dt * r); B.t += dt; const fix = B.bump * k(1.2); B.bump -= fix; B.u = wrap(B.u + dt * SPEED / LONG + fix); B.grow = Math.min(1, B.grow + dt * 3);
      const who = api.holder, m = who && baby.body(api.mine ? null : who); if (who && !m) { root.visible = tag.visible = false; B.who = null; return; } // whoever has the bird is not to be seen right now
      if (m) findSeat(m, api.mine); if (who !== B.who) { const had = B.who; B.who = who; if (who) send('sit'); else if (had) { if (B.mode === 'sit') { B.vel.copy(seat.fwd).multiplyScalar(1.5).setY(2.2); api.say('tweet', B.pos, .3); } send('sky'); } }
      if (B.mode === 'trip' && B.trip.end === 'sit' && B.pos.distanceTo(seat.pos) > 90) { B.vel.set(0, 0, 0); send('sit'); } // you went somewhere else meanwhile
      if (B.mode === 'sky') { was.copy(B.pos); along(B.u, B.pos); ahead(B.u, B.vel).multiplyScalar(SPEED); } else if (B.mode === 'trip') travel(dt); else { B.pos.copy(seat.pos); B.sitT += dt; }

      const away = eye.distanceTo(B.pos); api.eye = eye; root.visible = away < FAR && whereIs(B.pos) === whereIs(eye) && (!m || B.mode !== 'sit' || m.root.visible || api.mine && !!api.inside()); tag.visible = root.visible && B.mode !== 'sit' && away < 26 && B.grow > .9; if ((B.sing -= dt) < 0) { B.sing = 9 + Math.random() * 14; if (root.visible && away < 30) { api.say(Math.random() < .5 ? 'tweet' : 'trill', B.pos, B.mode === 'sit' ? .16 : .3); B.proud = 1.3; } } if (!root.visible) return;
      pose(dt, k);
    },
    test: { R, area, seat, send },
  };

  function pose(dt, k) {
    const sit = B.mode === 'sit', t = B.trip, left = t && t.end === 'sit' && !t.next ? t.last - t.t : 9, land = sit ? 1 : 1 - smoothstep(left, .12, .75), calmly = calm ? 0 : 1; B.perch = lerp(B.perch, sit || left < .16 ? 1 : 0, k(sit ? 14 : 9)); if (B.perch < .003) B.perch = 0;
    const want = t && t.end === 'sit' ? lerp(ON_YOU * seat.scale, IN_SKY, smoothstep(left, .1, 2)) : sit ? ON_YOU * seat.scale : IN_SKY; B.size += (want - B.size) * k(sit ? 20 : 2.5); root.scale.setScalar(B.size * B.grow);
    // which way: along the flight, leaning into the bends, and like whoever carries the bird once it sits
    if (!sit) { const flat = Math.hypot(B.vel.x, B.vel.z), to = flat > .3 ? Math.atan2(B.vel.x, B.vel.z) : B.yaw, d = Math.atan2(Math.sin(to - B.yaw), Math.cos(to - B.yaw)), step = d * k(7); B.yaw += step; B.roll = lerp(B.roll, clamp(-step / dt * .75, -.8, .8), k(4)); B.tilt = lerp(B.tilt, clamp(-Math.atan2(B.vel.y, Math.max(1.5, flat)), -.7, .6) * .8, k(6)); eul.set(0, B.yaw, B.roll * (1 - land)); flyQ.setFromEuler(eul); root.quaternion.copy(flyQ).slerp(seatQ, land); }
    else { root.quaternion.slerp(seatQ, k(18)); eul.setFromQuaternion(root.quaternion); B.yaw = eul.y; B.roll = B.tilt = 0; }
    root.position.copy(B.pos); if (sit && B.dip > 0) { B.dip = Math.max(0, B.dip - dt * 2.2); root.position.y -= Math.sin(B.dip * Math.PI) * .012 * calmly; }

    // wings: a few beats, then a glide, and hard work to brake before landing
    const climb = B.vel.y > .35 || B.mode === 'trip', beat = climb || Math.sin(B.t * .9) + Math.sin(B.t * .37 + 1) > -.35; B.power = lerp(B.power, sit ? 0 : beat ? 1 : .06, k(5)); B.beat += dt * Math.PI * 2 * lerp(4.2, 7, land); const open = 1 - smoothstep(B.perch, .25, .8), A = B.power * lerp(.62, .85, land), s = Math.sin(B.beat), c = Math.sin(B.beat - 1);
    for (const w of wings) { w.w.visible = open > .02; w.shut.visible = open < .98; w.shut.scale.setScalar(Math.max(.02, 1 - open)); w.w.scale.set(Math.max(.02, open), 1, lerp(.7, 1, open)); w.w.rotation.set(-.1 * c * A, w.s * (.1 * (1 - s) * A + .06), w.s * (.12 + A * s)); w.o.rotation.set(0, w.s * (.22 * (1 - c) * A + .05), w.s * (-.06 + A * .75 * c)); }
    const breath = sit ? Math.sin(B.t * 2.8) * .012 * calmly : 0, up = lerp(B.tilt - .5 * land, -.98 + breath, B.perch); body.rotation.x = up; body.position.set(0, lerp(-s * .012 * A, .083, B.perch), lerp(0, .004, B.perch)); legs.visible = B.perch > .1 || land > .1; legs.scale.set(1, Math.max(.1, Math.max(land, B.perch)), 1); legs.position.y = lerp(-.045, 0, B.perch);
    tail.scale.x = lerp(1 + land * .9 * (1 - B.perch), .5, B.perch); tail.rotation.x = lerp(.05 + land * .35 * (1 - B.perch), .16, B.perch);
    // the head stays level, and looks about in little jerks as birds do
    if ((B.wait -= dt) < 0) { B.wait = .5 + Math.random() * 2.2; B.to = calm ? 0 : sit ? (Math.random() * 2 - 1) * 1.15 : (Math.random() - .5) * .5; B.nodTo = calm ? 0 : (Math.random() - .5) * .35; } B.look = lerp(B.look, B.to, k(16)); B.nod = lerp(B.nod, B.nodTo ?? 0, k(16)); head.rotation.set(-up * lerp(.85, 1, B.perch) + B.nod * B.perch, B.look, 0, 'XYZ'); head.scale.setScalar(1.12);
    B.proud = Math.max(0, B.proud - dt); crest.rotation.x = lerp(-.62, .12, Math.max(smoothstep(B.proud, 0, .5), sit ? .35 : 0)); // flat in the wind, and up when Jordan is pleased
    tag.position.copy(B.pos); tag.position.y += .42; const z = clamp(tag.position.distanceTo(api.eye ?? tag.position) / 9, 1, 2.4); tag.scale.set(.64 * z, .18 * z, 1);
  }
  write(); document.fonts?.load?.('bold 42px Nunito').then(write).catch(() => {}); along(B.u, B.pos); return api;
}
