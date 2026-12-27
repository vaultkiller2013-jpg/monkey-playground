// Phantom Slash, an ability on the mod menu's third page. Three thin curved blades fly out one behind the other, very fast. They
// pass through players, who are knocked over, and leave cut marks on whatever stops them. The marks fade away.
// A slash is shared as sl (net.js). Every copy of the game flies it itself, and each player's own copy decides whether it was
// hit, by the same rules as the punch (punch.js). Nobody is ever cut: it only knocks you off your feet.
import * as T from 'three';
import { between } from './world.js';

const SPEED = 22, FAR = 18, WIDE = .85, REST = .55, SWIPE = .26, LEFT = 3; // metres a second, metres, how far from its middle it hits, seconds between slashes, seconds the arm swings, and seconds the marks stay
const BLADES = [[0, 0, 1], [.32, .5, .82], [-.28, 1, .7]], { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v(0, 1, 0); // each blade: turned by, how far behind the first, size

export function createSlash({ scene, sound, mods, punch, world }) {
  const S = { shots: [], rest: 0, rev: 0, sent: null, swipe: 0, arm: 1 }, seen = new Map(), pool = [], marks = [], a = v(), b = v(), eye = v(), X = v(), Y = v(), Z = v(), M = new T.Matrix4();
  // ---- a blade: a crescent, thick in the middle and sharp at both ends, with a bright front edge
  function crescent(thick, wide) {
    const at = [], col = [], n = 28, ring = i => { const u = i / n * 2 - 1, q = u * 1.05, t = (1 - u * u) ** .8, w = wide * t, h = thick * t, c = Math.cos(q), s = Math.sin(q); return [[c, s, 0], [c * (1 - w / 2), s * (1 - w / 2), h], [c * (1 - w), s * (1 - w), 0], [c * (1 - w / 2), s * (1 - w / 2), -h]]; }, tone = [[1, .97, .97], [.55, .02, .09], [.05, 0, .02], [.55, .02, .09]];
    for (let i = 0; i < n; i++) { const p = ring(i), q = ring(i + 1); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; for (const [r, j] of [[p, k], [q, k], [q, m], [p, k], [q, m], [p, m]]) { at.push(...r[j]); col.push(...tone[j]); } } }
    return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(at, 3)).setAttribute('color', new T.Float32BufferAttribute(col, 3));
  }
  const sharp = crescent(.018, .12), soft = crescent(.05, .24);
  function make() {
    const old = pool.pop(); if (old) return old; const core = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false, toneMapped: false }), glow = new T.MeshBasicMaterial({ color: 0x4a0012, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false, toneMapped: false });
    const parts = BLADES.map(() => { const g = new T.Group(); g.add(new T.Mesh(soft, glow), new T.Mesh(sharp, core)); g.visible = false; scene.add(g); return g; }); return { parts, core, glow };
  }
  const drop = s => { for (const g of s.set.parts) g.visible = false; pool.push(s.set); };

  // ---- cut marks: dark lines with a glowing middle that cools down
  const markPic = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'), im = g.createImageData(256, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 256; x++) { const u = x / 127.5 - 1, w = Math.max(0, 1 - u * u) * 9, d = Math.abs(y - 15.5), i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * clamp(w - d, 0, 1); } g.putImageData(im, 0, 0); return new T.CanvasTexture(c); })();
  const flat = new T.PlaneGeometry(1, 1), MARKS = 18;
  function scar(p, face, span, size, aside) { // face: which way the surface looks
    let m = marks.length < MARKS ? null : marks.reduce((x, y) => x.t > y.t ? x : y); if (!m) { m = { o: new T.Mesh(flat, new T.MeshBasicMaterial({ map: markPic, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), t: 0 }; scene.add(m.o); marks.push(m); }
    X.copy(span).addScaledVector(face, -span.dot(face)); if (X.lengthSq() < .01) X.set(face.y, face.z, face.x); X.normalize(); Y.crossVectors(face, X).normalize(); m.o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, face)); m.o.position.copy(p).addScaledVector(face, .012).addScaledVector(Y, aside); m.o.scale.set(size, .07, 1); m.o.visible = true; m.t = 0;
  }
  function facing(p, from, way, out) { // the surface that stopped it
    b.copy(p).addScaledVector(way, .3); const w = between(world.near.boxes.along(from, b), from, b, 0); if (w) { out.set(0, 0, 0)[w.axis] = w.side; p.lerpVectors(from, b, w.t); return out; }
    for (const c of world.near.posts.at(p.x, p.z)) if (p.y < c.top && Math.hypot(p.x - c.x, p.z - c.z) < c.r + .3) { out.set(p.x - c.x, 0, p.z - c.z).normalize(); p.x = c.x + out.x * c.r; p.z = c.z + out.z * c.r; return out; } return way.y < -.05 || p.y < .3 ? out.copy(UP) : out.copy(way).negate();
  }

  // ---- flying
  const spanOf = (way, roll, out) => { a.crossVectors(way, UP); if (a.lengthSq() < .01) a.set(1, 0, 0); a.normalize(); b.crossVectors(a, way).normalize(); return out.copy(a).multiplyScalar(Math.cos(roll)).addScaledVector(b, Math.sin(roll)); };
  function send(pos, way, roll, owner) { const s = { from: pos.clone(), pos: pos.clone(), way: way.clone().normalize(), roll, far: 0, end: 0, owner, hit: false, set: make() }; S.shots.push(s); sound.play('jump', { at: pos.toArray(), vol: .7 }); return s; }
  const face = v(), span = v(), spot = v();
  function run(s, dt, touch) {
    if (!s.end) for (let left = SPEED * dt; left > 1e-4 && !s.end; left -= .15) {
      const step = Math.min(left, .15), was = spot.copy(s.pos); s.pos.addScaledVector(s.way, step); s.far += step; touch(s); if (s.far > FAR) { s.end = 1e-3; break; }
      if (punch.solid(was, s.pos, .05)) { s.end = 1e-3; const p = s.pos.clone(), from = was.clone().addScaledVector(s.way, -.2); facing(p, from, s.way, face); BLADES.forEach(([turn, , size], i) => scar(p, face, spanOf(s.way, s.roll + turn * .4, span), 1.5 * size, [0, .2, -.18][i])); sound.play('clank', { at: p.toArray(), vol: .25 }); }
    } else s.end += dt;
    const gone = s.end ? 1 - smoothstep(s.end, 0, .16) : 1; BLADES.forEach(([turn, back, size], i) => {
      const g = s.set.parts[i], d = s.far - back; g.visible = d > 0 && gone > .01; if (!g.visible) return; const k = size * lerp(.45, 1.05, smoothstep(d, 0, 2.5)); spanOf(s.way, s.roll + turn, Y); Z.crossVectors(s.way, Y).normalize(); g.quaternion.setFromRotationMatrix(M.makeBasis(s.way, Y, Z)); g.position.copy(s.from).addScaledVector(s.way, d - k); g.scale.setScalar(k);
    });
    const near = smoothstep(s.pos.distanceTo(eye), .5, 1.6); s.set.core.opacity = gone * lerp(.1, 1, near); s.set.glow.opacity = gone * .4 * near; return s.end < .2; // see-through close to your eyes
  }

  // ---- your own. way: where it goes. roll: how the blades are turned
  const ready = () => mods.has('slash') && !mods.beast() && !punch.S.down && S.rest <= 0;
  function fire(arm, pos, way, roll = S.rev % 2 ? .6 : -.6) {
    if (!ready()) return false; S.rest = REST; S.arm = arm; S.swipe = SWIPE; S.rev = S.rev % 1e6 + 1; const s = send(pos, way, roll, ''), r = n => Math.round(n * 100) / 100; S.sent = { left: .7, note: [S.rev, ...s.pos.toArray().map(r), ...s.way.toArray().map(r), r(roll)] }; return true;
  }
  function pose(m, P, fwd, side) { // on a computer the arm swings across
    if (S.swipe <= 0 || (m.sx > 0 ? 0 : 1) !== S.arm) return; const k = smoothstep(1 - S.swipe / SWIPE, 0, .7), up = S.rev % 2 ? 1 : -1, across = lerp(-.25, .4, k) * m.sx; m.target.copy(P.pos).addScaledVector(side, across).addScaledVector(fwd, .42); m.target.y += P.h + .45 + up * lerp(.22, -.2, k); m.dir.copy(fwd).addScaledVector(side, m.sx * lerp(-.5, .7, k)).normalize(); m.nor.set(0, -1, 0); m.curl = 0;
  }

  // ---- everyone's. ok: whether you may be knocked over now. foes: monsters that can be staggered
  function update(dt, { others, P, ok, foes, head }) {
    eye.copy(head); if (S.rest > 0) S.rest -= dt; if (S.swipe > 0) S.swipe -= dt; if (S.sent && (S.sent.left -= dt) < 0) S.sent = null;
    for (const [id, o] of others) {
      const n = o.last?.sl, good = Array.isArray(n) && n.length === 8 && n.every(k => Number.isFinite(k) && Math.abs(k) < 1e7), q = seen.get(id); if (!q) { seen.set(id, { rev: good ? n[0] : 0, at: -1e9 }); continue; } if (!good || n[0] === q.rev) continue; q.rev = n[0]; if (performance.now() - q.at < REST * 700 || !o.monkey || o.hidden) continue; q.at = performance.now();
      const p = v(n[1], n[2], n[3]), w = v(n[4], n[5], n[6]); if (p.distanceTo(o.monkey.root.position) < 4 && w.lengthSq() > .01) send(p, w, n[7], id);
    }
    for (const id of seen.keys()) if (!others.has(id)) seen.delete(id);
    const touch = s => {
      if (s.hit) return; if (s.owner) { if (ok && Math.hypot(s.pos.x - P.pos.x, s.pos.z - P.pos.z) < WIDE && s.pos.y > P.pos.y - .4 && s.pos.y < P.pos.y + 1.4) { s.hit = true; if (punch.open(s.owner)) punch.knock(s.way.x, s.way.z, P); } return; }
      for (const m of foes) if (m?.hit && m.model?.root?.visible && Math.hypot(s.pos.x - m.pos.x, s.pos.z - m.pos.z) < WIDE + .3 && s.pos.y < m.pos.y + 2.8) { s.hit = true; m.hit(P.pos); }
    };
    S.shots = S.shots.filter(s => run(s, dt, touch) || (drop(s), false));
    for (const m of marks) if (m.o.visible) { m.t += dt; const hot = 1 - smoothstep(m.t, .1, 1.2); m.o.material.color.setRGB(.05 + .95 * hot, .03 + .25 * hot, .04 + .22 * hot); m.o.material.opacity = .85 * (1 - smoothstep(m.t, LEFT * .6, LEFT)); if (m.t > LEFT) m.o.visible = false; }
  }
  return { S, marks, ready, fire, pose, update, facing, share: () => S.sent?.note ?? null, FAR };
}
