// Pistol, an ability on the mod menu's third page. While it is on you hold it in your right hand and everyone sees it.
// A shot is a small bright streak. A player it hits is knocked over by the same rules as the punch (punch.js), and nobody is hurt.
// It is shared as gn (net.js): the number of the last shot while you hold it, and for a moment after each shot also where it went.
// Every copy of the game flies the shot itself, and each player's own copy decides whether it was hit.
import * as T from 'three';

const SPEED = 45, FAR = 30, WIDE = .42, REST = .3, FULL = 12, LOAD = 1.3, KICK = .16, LEFT = 4; // metres a second, metres, how far from its middle it hits, seconds between shots, shots before a reload, seconds to reload, seconds the gun kicks, and seconds the marks stay
const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), MUZZLE = v(.2, .078, 0);

export function createPistol({ scene, sound, mods, punch, slash, calm }) {
  const S = { shots: [], rest: 0, rev: 0, sent: null, left: FULL, load: 0, kick: 0, up: 0, way: v(0, 0, 1) }, held = new Map(), seen = new Map(), a = v(), b = v(), X = v(), Y = v(), Z = v(), M = new T.Matrix4(), eye = v();

  // ---- the gun. It points along x, y is up, and the hand is round the grip at the middle
  let kit = null; function parts() {
    if (kit) return kit; const mat = (color, roughness, metalness) => new T.MeshStandardMaterial({ color, roughness, metalness }), steel = mat(0x26292d, .38, .55), body = mat(0x17191b, .78, 0), light = mat(0x9aa0a4, .3, .8), hole = new T.MeshBasicMaterial({ color: 0x020202 }), white = new T.MeshBasicMaterial({ color: 0xf2f2ea, toneMapped: false });
    const cut = (points, wide, round = .003) => { const s = new T.Shape(points.map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: wide - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: 2 }).translate(0, 0, round - wide / 2); }, box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
    const guard = new T.Shape([[.1, .042], [.1, .012], [.085, -.006], [.04, -.006], [.022, .01], [.022, .042]].map(p => new T.Vector2(...p))); guard.holes.push(new T.Path([[.03, .042], [.03, .013], [.043, .002], [.082, .002], [.092, .015], [.092, .042]].map(p => new T.Vector2(...p))));
    return kit = {
      slide: [[cut([[-.062, .058], [.19, .058], [.19, .088], [.184, .098], [-.058, .098], [-.062, .092]], .04), steel], [box(.05, .012, .003, .055, .088, .0195), light], ...[0, 1, 2, 3, 4].flatMap(i => [-1, 1].map(s => [box(.004, .026, .002, -.05 + i * .008, .078, s * .0202), body])), [box(.006, .008, .005, .178, .101, 0), body], [box(.002, .004, .003, .1745, .1025, 0), white], ...[-1, 1].flatMap(s => [[box(.008, .009, .007, -.052, .101, s * .008), body], [box(.002, .004, .003, -.0568, .102, s * .008), white]])],
      frame: [[cut([[-.058, .06], [.18, .06], [.18, .038], [.115, .034], [.03, .034], [.022, .02], [.008, -.062], [-.046, -.062], [-.034, .016], [-.05, .036], [-.064, .046]], .034), body], [new T.ExtrudeGeometry(guard, { depth: .012, bevelEnabled: false }).translate(0, 0, -.006), body], [cut([[.05, .036], [.06, .036], [.062, .018], [.056, .008], [.053, .02]], .008, .001), steel], [new T.CylinderGeometry(.0085, .0085, .07, 16).rotateZ(Math.PI / 2).translate(.159, .078, 0), light], [new T.CircleGeometry(.0058, 16).rotateY(Math.PI / 2).translate(.1945, .078, 0), hole], ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => [box(.034, .003, .002, -.012 - i * .003, 0 - i * .013, s * .0172).rotateZ(0), steel]))],
      clip: [[cut([[.006, -.02], [.002, -.072], [-.05, -.072], [-.04, -.02]], .026, .002), steel], [cut([[.012, -.066], [.011, -.076], [-.054, -.076], [-.05, -.066]], .036, .002), body]],
      brass: [new T.CylinderGeometry(.0055, .0055, .02, 8), mat(0xd8a640, .3, .7)],
    };
  }
  function make() { const k = parts(), g = new T.Group(), part = list => { const q = new T.Group(); for (const [geo, m] of list) { const o = new T.Mesh(geo, m); o.castShadow = true; q.add(o); } g.add(q); return q; }, o = { g, slide: part(k.slide), frame: part(k.frame), clip: part(k.clip), kick: 0 }; o.puff = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffc877, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending })); o.puff.visible = false; o.puff.position.copy(MUZZLE); g.add(o.puff); scene.add(g); return o; }
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#ffff'); r.addColorStop(.3, '#fffa'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  function show(key, monkey, on) { // in a monkey's right hand, held the same way as the owner's hammers
    let h = held.get(key); if (!on) { if (h) h.g.visible = false; return null; } if (!h) held.set(key, h = make()); const m = monkey.arms[1]; X.copy(m.dir).normalize(); Y.crossVectors(m.dir, m.nor); if (Y.lengthSq() < 1e-4) Y.set(0, 1, 0); Y.normalize(); Z.crossVectors(X, Y).normalize(); h.g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); h.g.position.copy(m.target).addScaledVector(X, .07).addScaledVector(m.nor, .035); h.g.visible = true; h.g.updateMatrixWorld(true); return h;
  }
  function work(h, dt, load) { // the slide, the soft light at the front and the magazine
    h.kick = Math.max(0, h.kick - dt); const k = h.kick / KICK, empty = load > .22 ? 1 : load > 0 ? smoothstep(load, 0, .22) : 0; h.slide.position.x = -.045 * Math.max(k > 0 ? Math.sin(Math.min(1, k * 1.15) * Math.PI) : 0, empty); h.puff.visible = k > .2; h.puff.scale.setScalar(.05 + .12 * k); h.puff.material.opacity = (calm ? .25 : .5) * k;
    const u = load > 0 ? 1 - load / LOAD : 1, out = u < .45 ? smoothstep(u, .05, .3) : 1 - smoothstep(u, .45, .52); h.clip.position.y = -.2 * out; h.clip.visible = out < .97;
  }

  // ---- shots, the marks they leave, the dust and the empty cases
  const streak = new T.CylinderGeometry(.008, .003, 1, 6).rotateX(Math.PI / 2), pool = [], marks = [], dust = [], brass = [];
  const markPic = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, '#000f'); r.addColorStop(.3, '#100c08e8'); r.addColorStop(.45, '#2a241c70'); r.addColorStop(1, '#2a241c00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const oldest = (list, most, build) => { let m = list.find(m => !m.o.visible) ?? (list.length < most ? null : list.reduce((x, y) => x.t > y.t ? x : y)); if (!m) { m = { o: build(), t: 0, way: v() }; scene.add(m.o); list.push(m); } m.t = 0; m.o.visible = true; return m; }, face = v(), UZ = v(0, 0, 1);
  function strike(p, from, way, body) {
    if (!body) { slash.facing(p, from, way, face); const m = oldest(marks, 24, () => new T.Mesh(new T.PlaneGeometry(.09, .09), new T.MeshBasicMaterial({ map: markPic, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))); m.o.position.copy(p).addScaledVector(face, .012); m.o.quaternion.setFromUnitVectors(UZ, face); sound.play('clank', { at: p.toArray(), vol: .18, rate: 1.5 }); } else { face.copy(way).negate(); sound.play('land', { at: p.toArray(), vol: .4 }); }
    const d = oldest(dust, 10, () => new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xd9d0c0, transparent: true, depthWrite: false }))); d.o.position.copy(p).addScaledVector(face, .05); d.way.copy(face).multiplyScalar(.35); d.way.y += .2;
  }
  function send(pos, way, owner, h) {
    const o = pool.pop() ?? new T.Mesh(streak, new T.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, fog: false, toneMapped: false, depthWrite: false })); scene.add(o); o.visible = false; S.shots.push({ o, pos: pos.clone(), way: way.clone().normalize(), far: 0, owner, done: false }); sound.play('shot', { at: pos.toArray(), vol: owner ? .55 : .5 });
    if (h) { h.kick = KICK; const c = oldest(brass, 8, () => new T.Mesh(...parts().brass)); c.o.position.set(.05, .09, .02).applyMatrix4(h.g.matrixWorld); c.way.set(-.4, 1.6, 1.3).applyQuaternion(h.g.quaternion); c.o.quaternion.copy(h.g.quaternion); }
  }
  function run(s, dt, touch) {
    if (s.done) return false; for (let left = SPEED * dt; left > 1e-4 && !s.done; left -= .15) { const step = Math.min(left, .15); a.copy(s.pos); s.pos.addScaledVector(s.way, step); s.far += step; if (touch(s)) { s.done = true; strike(s.pos, a, s.way, true); } else if (s.far > FAR) s.done = true; else if (punch.solid(a, s.pos, .02)) { s.done = true; b.copy(a).addScaledVector(s.way, -.1); strike(s.pos, b.clone(), s.way); } }
    const long = Math.min(.7, s.far); s.o.visible = long > .05; s.o.position.copy(s.pos).addScaledVector(s.way, -long / 2); s.o.quaternion.setFromUnitVectors(UZ, s.way); s.o.scale.set(1, 1, long); s.o.material.opacity = .85 * smoothstep(s.pos.distanceTo(eye), .4, 1.5); return true;
  }

  // ---- your own
  const on = () => mods.has('pistol') && !mods.beast(), ready = () => on() && !punch.S.down && S.rest <= 0 && S.load <= 0, mine = () => held.get('me');
  const muzzle = out => { const h = mine(); return h?.g.visible ? out.copy(MUZZLE).applyMatrix4(h.g.matrixWorld) : null; };
  function fire(way) {
    const h = mine(), from = muzzle(b); if (!ready() || !from) return false; const p = from.clone(); S.rest = REST; S.kick = KICK; S.up = .5; S.way.copy(way).normalize(); S.rev = S.rev % 1e6 + 1; send(p, S.way, '', h); const r = n => Math.round(n * 1000) / 1000; S.sent = { left: .6, note: [S.rev, ...p.toArray().map(r), ...S.way.toArray().map(r)] };
    if (--S.left <= 0) { S.load = LOAD; sound.play('reload', { vol: .5 }); } return true;
  }
  function pose(m, P, fwd, side) { // on a computer: the arm holds it out in front, follows the aim for a moment, and jumps with each shot
    if (!on()) return; const k = S.kick / KICK, aim = clamp(S.up * 4, 0, 1), low = S.load > 0 ? smoothstep(S.load, 0, .25) * smoothstep(LOAD - S.load, 0, .2) : 0; m.dir.copy(fwd).lerp(S.way, aim * (S.way.dot(fwd) > .2 ? 1 : 0)).normalize(); m.dir.y += .28 * k * k - .1 * (1 - aim) + .35 * low; m.dir.normalize(); m.nor.copy(side).multiplyScalar(-m.sx); m.target.copy(P.pos).addScaledVector(side, m.sx * .2).addScaledVector(fwd, .4 - .07 * k - .1 * low); m.target.y += P.h + .43 + .02 * k - .04 * (1 - aim); m.curl = 1;
  }

  // ---- everyone's. ok: whether you may be knocked over now. off: your hand is not free. foes: monsters that can be staggered
  function update(dt, { me, others, P, ok, off, foes, head }) {
    eye.copy(head); S.rest -= dt; S.up = Math.max(0, S.up - dt); S.kick = Math.max(0, S.kick - dt); if (S.load > 0 && (S.load -= dt) <= 0) S.left = FULL; if (S.sent && (S.sent.left -= dt) < 0) S.sent = null;
    const h = show('me', me, on() && !off && ok && !punch.S.down); if (h) work(h, dt, S.load);
    for (const [id, o] of others) {
      const n = o.last?.gn, has = Array.isArray(n) && Number.isInteger(n[0]) && o.monkey && !o.hidden && !o.stoker, q = seen.get(id) ?? seen.set(id, { rev: has ? n[0] : 0, at: -1e9 }).get(id), g = show(id, o.monkey ?? me, has && o.monkey.root.visible); if (g) work(g, dt, 0);
      if (!has || n.length !== 7 || n[0] === q.rev) continue; q.rev = n[0]; if (performance.now() - q.at < REST * 600 || !n.every(k => Number.isFinite(k) && Math.abs(k) < 1e7)) continue; q.at = performance.now(); const p = v(n[1], n[2], n[3]), w = v(n[4], n[5], n[6]); if (p.distanceTo(o.monkey.root.position) < 4 && w.lengthSq() > .01) send(p, w, id, g);
    }
    for (const id of seen.keys()) if (!others.has(id)) seen.delete(id); for (const [id, h] of held) if (id !== 'me' && !others.has(id)) { scene.remove(h.g); h.puff.material.dispose(); held.delete(id); }
    const at = (s, p) => Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < WIDE && s.pos.y > p.y - .25 && s.pos.y < p.y + 1.15;
    const touch = s => {
      if (s.owner && ok && at(s, P.pos)) { if (punch.open(s.owner)) punch.knock(s.way.x, s.way.z, P); return true; } for (const [id, o] of others) if (id !== s.owner && o.monkey && !o.hidden && !o.stoker && at(s, o.monkey.root.position)) return true;
      if (!s.owner) for (const m of foes) if (m?.hit && m.model?.root?.visible && Math.hypot(s.pos.x - m.pos.x, s.pos.z - m.pos.z) < .8 && s.pos.y < m.pos.y + 2.6) { m.hit(P.pos); return true; } return false;
    };
    S.shots = S.shots.filter(s => run(s, dt, touch) || (scene.remove(s.o), pool.push(s.o), false));
    for (const m of marks) if (m.o.visible) { m.t += dt; m.o.material.opacity = 1 - smoothstep(m.t, LEFT * .7, LEFT); if (m.t > LEFT) m.o.visible = false; }
    for (const d of dust) if (d.o.visible) { d.t += dt; d.o.position.addScaledVector(d.way, dt); d.o.scale.setScalar(lerp(.06, .34, smoothstep(d.t, 0, .5))); d.o.material.opacity = .4 * (1 - smoothstep(d.t, .05, .5)); if (d.t > .5) d.o.visible = false; }
    for (const c of brass) if (c.o.visible) { c.t += dt; c.way.y -= 9.8 * dt; a.copy(c.o.position); c.o.position.addScaledVector(c.way, dt); if (punch.solid(a, c.o.position, .01)) { c.way.multiplyScalar(.35); c.way.y = Math.abs(c.way.y); } c.o.rotateX(dt * 9 * Math.min(1, c.way.length())); if (c.t > 1.4) c.o.visible = false; }
  }
  return { S, held, marks, on, ready, fire, muzzle, pose, update, share: () => S.sent?.note ?? (on() ? [S.rev] : null), FAR };
}
