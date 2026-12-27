// The forest course: a training trail (pole, wall jump, ramps), decks up in the trees, a walkway and a bridge over the river.
import * as T from 'three';
import { plank, rod } from './shapes.js';
import { WATER, riverZ, ground } from './world.js';
import { K, surfaced } from './materials.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v(0, 1, 0), DECK = 1.3; // half as wide as a deck

export function buildCourse({ scene, tree, rock, solid, shapes, boxes, colliders, paint, R, ropes = [] }) {
  const wood = (dark = 0) => { const t = R(.82, 1.12) * (1 - dark * .4), o = R(0, 9); return (k, x, y, z) => { const g = t * (.88 + .16 * Math.sin((x + y) * 9 + z * 9 + o + Math.sin(x * 3 + z * 2) * 2)); k.setRGB(.36 * g, .225 * g, .115 * g); }; };
  const rope = k => k.setRGB(.42, .33, .19), m4 = new T.Matrix4(), x = v(), y = v(), z = v();
  const beam = (a, b, w, h, col = wood()) => { x.copy(b).sub(a); const l = x.length(); x.divideScalar(l); z.copy(x).cross(Math.abs(x.y) > .99 ? v(0, 0, 1) : UP).normalize(); y.copy(z).cross(x); solid.push(paint(new T.BoxGeometry(l, h, w).applyMatrix4(m4.makeBasis(x, y, z).setPosition(a.clone().add(b).multiplyScalar(.5))), col)); };
  const pole = (a, b, r, col = wood(1), n = 7) => { const d = b.clone().sub(a), l = d.length(); solid.push(paint(new T.CylinderGeometry(r * .92, r, l, n, 1).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.divideScalar(l))).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), col)); };
  // A sloped or flat run of boards from a to b.
  function boards(a, b, w, more) {
    const s = plank(a, b, w, .09, more), [u, n, side] = s.ax, count = Math.max(1, Math.round(s.len / .27)), step = s.len / count; shapes.push(s);
    for (let i = 0; i < count; i++) { const c = a.clone().addScaledVector(u, (i + .5) * step).addScaledVector(n, -.026), e = side.clone().multiplyScalar(w / 2 + R(-.02, .03)); const g = new T.BoxGeometry(step - .02, .05, 1).scale(1, 1, e.length() * 2); solid.push(paint(g.applyMatrix4(m4.makeBasis(u, n, side).setPosition(c)), wood())); }
    for (const e of [-1, 1]) { const o = side.clone().multiplyScalar(e * w * .36).addScaledVector(n, -.09); beam(a.clone().add(o), b.clone().add(o), .08, .08, wood(1)); } return s;
  }
  const mid = (a, b, t, sag = 0) => { const p = a.clone().lerp(b, t); p.y += sag * 4 * t * (1 - t); return p; };
  // A walkway in several straight pieces. sag below 0 hangs, above 0 arches. gap(t, side) leaves the rope out.
  function walkway(a, b, w, n, sag, gap = () => false) {
    const side = b.clone().sub(a).setY(0).normalize().cross(UP).multiplyScalar(w / 2 - .02);
    for (let i = 0; i < n; i++) {
      const p = mid(a, b, i / n, sag), q = mid(a, b, (i + 1) / n, sag); boards(p, q, w);
      for (const e of [-1, 1]) { const o = side.clone().multiplyScalar(e), p1 = p.clone().add(o), q1 = q.clone().add(o), hi = v(0, .55, 0), open = gap((i + .5) / n, e); pole(p1.clone().add(v(0, -.12, 0)), p1.clone().add(v(0, .6, 0)), .035); if (i === n - 1) pole(q1.clone().add(v(0, -.12, 0)), q1.clone().add(v(0, .6, 0)), .035); if (!open) { const r0 = p1.clone().add(hi), r1 = q1.clone().add(hi), m = mid(r0, r1, .5).add(v(0, -.05, 0)); pole(r0, m, .02, rope, 5); pole(m, r1, .02, rope, 5); shapes.push(rod(r0, m, .028), rod(m, r1, .028)); ropes.push([r0, m, r1]); } }
    }
  }
  // A deck around a trunk, with a hole on one side to climb up through. hole: which way it faces, as an angle.
  function deck(x, z, r, y, hole) {
    const f = v(Math.sin(hole), 0, Math.cos(hole)), s = v(f.z, 0, -f.x), at = (i, j) => v(x, y, z).addScaledVector(f, i).addScaledVector(s, j), c = (DECK + r) / 2, w = DECK - r;
    boards(at(-DECK, c), at(DECK, c), w); boards(at(-DECK, -c), at(DECK, -c), w); boards(at(-DECK, 0), at(-r, 0), r * 2);
    for (const i of [-1, 1]) for (const j of [-1, 1]) pole(at(i * r * .6, j * r * .6).add(v(0, -.95, 0)), at(i * DECK * .8, j * DECK * .8).add(v(0, -.13, 0)), .06);
  }
  const rim = (t, to) => { const dx = to.x - t.x, dz = to.z - t.z, a = Math.atan2(dx, dz) - t.hole, l = Math.hypot(dx, dz), k = DECK / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) - .04; return v(t.x + dx / l * k, t.y, t.z + dz / l * k); }; // where a ramp meets a deck
  const home = (x, z, r, h, up, hole, hue) => { const y = ground(x, z) + up; tree(x, z, r, h, { deck: up, hole }); deck(x, z, r, y, hole); const c = colliders[colliders.length - 1]; c.deck = y; c.hole = hole; return { x, y, z, hole }; };
  const foot = (x, z) => v(x, ground(x, z) + .02, z);

  // 1. The pole, next to a platform. A slide goes down the other side.
  { const g = ground(-7.6, 15.2), y = g + 2.3; solid.push(paint(new T.CylinderGeometry(.19, .2, 2.65, 14, 8).translate(-7.55, g + 1.2, 15.2), wood())); colliders.push({ x: -7.55, z: 15.2, r: .2, wood: true, top: g + 2.52, climbTo: 1e3 });
    boards(v(-7.78, y, 15.2), v(-10, y, 15.2), 2.2); for (const [a, b] of [[-7.95, 14.25], [-7.95, 16.15], [-9.85, 14.25], [-9.85, 16.15]]) { pole(v(a, g - .3, b), v(a, y - .1, b), .08); shapes.push(rod(v(a, g, b), v(a, y - .1, b), .08)); }
    boards(v(-8.9, y, 14.12), foot(-8.9, 9.6), 1.2); }
  // 2. The wall jump: two walls to bounce between, up to a platform.
  { const g = ground(-12.9, 13.5), wall = (x, top) => { boxes.push({ x0: x - .15, x1: x + .15, y0: g - .4, y1: g + top, z0: 12.2, z1: 14.8, sound: 'wood' }); const n = Math.ceil((top + .3) / .3), h = (top + .3) / n; for (let i = 0; i < n; i++) solid.push(paint(new T.BoxGeometry(.26, h - .02, 2.56).translate(x, g - .3 + (i + .5) * h, 13.5), wood())); for (const z of [12.27, 14.73]) solid.push(paint(new T.BoxGeometry(.3, top + .3, .14).translate(x, g + top / 2 - .15, z), wood(1))); };
    wall(-13.7, 2.9); wall(-12, 3.9); const y = g + 2.9; boards(v(-13.88, y, 13.5), v(-16.1, y, 13.5), 2.4); for (const [a, b] of [[-15.95, 12.45], [-15.95, 14.55]]) { pole(v(a, g - .4, b), v(a, y - .1, b), .08); shapes.push(rod(v(a, g, b), v(a, y - .1, b), .08)); } }
  // 3. Ramps up to the first trees, then over the river and down again.
  const A = home(-17.2, 1.6, .5, 6.6, 2, -Math.PI / 2), B = home(-13.4, -8.2, .55, 7.6, 3.5, Math.PI / 2 + .4), C = home(-11, -26.4, .6, 8.4, 4.3, Math.PI), D = home(-2, -31, .62, 9.4, 5, 0), E = home(8.4, -28, .55, 7.8, 3.2, Math.PI);
  boards(foot(-11.3, 1.7), rim(A, { x: -11.3, z: 1.7 }), 1.3);
  { const y = ground(-12.9, 13.5) + 2.9, a = v(-15.2, y, 12.32); boards(a, rim(A, a), .8); }
  const link = (P, Q, w, n, sag, gap) => walkway(rim(P, Q), rim(Q, P), w, n, sag, gap);
  link(A, B, 1.1, 3, -.15); link(B, C, 1.1, 8, -.45, (t, e) => t > .5 && t < .7 && e < 0); link(C, D, 1.1, 4, -.25); link(D, E, 1.1, 4, -.25);
  { const f = foot(16.2, -24.8); boards(f, rim(E, f), 1.2); }
  { const a = rim(B, C), b = rim(C, B), p = mid(a, b, .6, -.45); boards(p.clone().add(v(.5, -.01, 0)), p.clone().add(v(2.3, .06, .15)), .6); } // the diving board
  // The bridge.
  walkway(v(3, ground(3, -11.5) + .03, -11.5), v(3, ground(3, -21.9) + .03, -21.9), 1.6, 6, .85);
  for (const z of [riverZ(3) - 2.2, riverZ(3) + 2.2]) for (const x of [2.3, 3.7]) { pole(v(x, -2.1, z), v(x, .62, z), .1); shapes.push(rod(v(x, -2.1, z), v(x, .6, z), .1)); }
  // Rocks to swim to, and logs that float.
  rock(-4.4, riverZ(-4.4) + .3, 1, 2.35); rock(20.5, riverZ(20.5) - .4, 1.15, 2.4);
  const logs = [[10.6, 1.75, .25], [11.4, -.3, -.2], [10.8, -2.3, .1]].map(([x, off, a], i) => {
    const z = riverZ(x) + off, d = v(Math.cos(a), 0, Math.sin(a)), r = .27, s = rod(v(x, WATER, z).addScaledVector(d, -.95), v(x, WATER, z).addScaledVector(d, .95), r); shapes.push(s);
    const g = paint(new T.CylinderGeometry(r * .97, r, 2.4, 16, 6).rotateZ(Math.PI / 2).rotateY(-a), (k, X, Y, Z) => { const t = .5 + .5 * Math.sin(Math.atan2(Y, Z) * 9 + X * 3); k.setRGB(.24 + .12 * t, .14 + .08 * t, .07 + .04 * t); });
    const m = new T.Mesh(g, surfaced(new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { kind: K.bark })); m.position.set(x, WATER, z); m.castShadow = m.receiveShadow = true; scene.add(m); return { s, m, i, sink: 0, load: 0 };
  });

  signs(scene, (a, b) => pole(a, b, .05)); return { logs, deckTrees: [A, B, C, D, E] };
}

// ---- signs along the trail, all on one picture
const SIGNS = [ // title, two lines, arrow, where, and the point it faces
  ['TRAINING TRAIL', 'Follow the path this way.', 'River and forest: straight on.', 'left', [-3.6, 17.9], [-1, 21]],
  ['1. CLIMB THE POLE', 'Grab it, pull down, then', 'reach up with the other hand.', '', [-6.2, 16.6], [-3, 16.2]],
  ['2. WALL JUMP', 'Jump between the walls. Push', 'off one wall to reach the other.', '', [-11.1, 11.5], [-9.6, 9.4]],
  ['3. UP TO THE TREES', 'Run up the ramp. The walkways', 'go all the way over the river.', '', [-9.9, 2.9], [-9.6, 6]],
  ['4. BRIDGE', 'The coin shop and the far', 'forest are on the other side.', '', [4.5, -10.6], [3.4, -7]],
  ['5. SWIM', 'Pull the water back with your', 'hands. Look where you want to go.', '', [.9, -11.5], [2, -7]],
];
function signs(scene, post) {
  const c = document.createElement('canvas'), W = 512, H = 320; c.width = W * 2; c.height = H * 3; const g = c.getContext('2d'), tex = new T.CanvasTexture(c), P = [], U = [], N = [], w = .5, h = .3125;
  const draw = () => { SIGNS.forEach(([title, one, two, arrow], i) => { const x = i % 2 * W, y = Math.floor(i / 2) * H, text = (s, yy, px, col, f) => { g.font = `${px}px ${f}`; g.fillStyle = col; g.fillText(s, x + W / 2, y + yy, W - 60); }; g.fillStyle = '#6d4526'; g.fillRect(x, y, W, H); g.fillStyle = '#f7ecd4'; g.beginPath(); g.roundRect(x + 16, y + 16, W - 32, H - 32, 18); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; text(title, 84, 58, '#c4613a', '"Lilita One", "Arial Black", sans-serif'); text(one, 158, 33, '#4a2f1e', 'Nunito, "Trebuchet MS", sans-serif'); text(two, 204, 33, '#4a2f1e', 'Nunito, "Trebuchet MS", sans-serif'); g.fillStyle = '#5d8a3c'; g.beginPath(); if (arrow === 'left') for (const [a, b] of [[150, 262], [200, 234], [200, 252], [360, 252], [360, 272], [200, 272], [200, 290]]) g.lineTo(x + a, y + b); else g.roundRect(x + 176, y + 252, 160, 10, 5); g.fill(); }); tex.needsUpdate = true; };
  draw(); document.fonts?.ready.then(draw); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  SIGNS.forEach(([, , , , [x, z], to], i) => {
    const y = ground(x, z), f = v(to[0] - x, 0, to[1] - z).normalize(), s = v(f.z, 0, -f.x), at = (a, b, o) => v(x, y + .82 + b * h, z).addScaledVector(s, a * w).addScaledVector(f, o), quad = (o, d) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(...at(a * d, b, o)); N.push(f.x * d, 0, f.z * d); U.push((i % 2 + (d > 0 ? .5 + a / 2 : .01)) / 2, 1 - (Math.floor(i / 2) + (d > 0 ? .5 - b / 2 : .01)) / 3); } };
    quad(.056, 1); quad(.052, -1); for (const a of [-.7, .7]) post(at(a, -3.2, 0), at(a, 1.12, 0));
  });
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ map: tex, roughness: .85 })); m.receiveShadow = true; scene.add(m);
}
