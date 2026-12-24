// Pistol, an ability on the mod menu's third page. While it is on you hold it in your right hand and everyone sees it.
// A shot is a small bright streak. A player it hits is knocked over by the same rules as the punch (punch.js), and nobody is hurt.
// It is shared as gn (net.js): the number of the last shot while you hold it, and for a moment after each shot also where it went.
// Every copy of the game flies the shot itself, and each player's own copy decides whether it was hit.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SPEED = 45, FAR = 30, WIDE = .42, REST = .3, FULL = 12, LOAD = 1.3, KICK = .26, LEFT = 4; // metres a second, metres, how far from its middle it hits, seconds between shots, shots before a reload, seconds to reload, seconds the gun kicks, and seconds the marks stay
const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), MUZZLE = v(.205, .0815, 0);

export function createPistol({ scene, sound, mods, punch, slash, calm }) {
  const S = { shots: [], rest: 0, rev: 0, sent: null, left: FULL, load: 0, kick: 0, up: 0, way: v(0, 0, 1), gone: false }, held = new Map(), seen = new Map(), a = v(), b = v(), X = v(), Y = v(), Z = v(), M = new T.Matrix4(), eye = v();

  // ---- the gun. It points along x, y is up, and the hand is round the grip at the middle. Every part is joined up by material
  let kit = null; function parts() {
    if (kit) return kit; const mat = (color, roughness, metalness, o) => new T.MeshStandardMaterial({ color, roughness, metalness, ...o });
    const grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const px = x * 8 + (y % 2) * 4, py = y * 8; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(px + 4, py); g.lineTo(px + 7.4, py + 4); g.lineTo(px + 4, py + 8); g.lineTo(px + .6, py + 4); g.fill(); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(24, 24); return t; })();
    const words = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#f2f5f7'; g.font = '700 40px Nunito, Verdana, sans-serif'; g.textBaseline = 'middle'; g.fillText("ST. MONK'S  12", 8, 34, 496); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; })();
    const M = { steel: mat(0x8d959d, .4, .25), dark: mat(0x4d5359, .55, .1), frame: mat(0x5a5e63, .75, 0), grip: mat(0x4a4d51, .9, 0, { bumpMap: grain, bumpScale: 1.6 }), bright: mat(0xdfe5ea, .3, .35), brass: mat(0xd8a640, .3, .6), hole: new T.MeshBasicMaterial({ color: 0x030303 }), white: new T.MeshBasicMaterial({ color: 0xf4f4ec, toneMapped: false }), words: new T.MeshStandardMaterial({ map: words, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }) };
    const cut = (points, wide, round = .0025, holes = []) => { const s = new T.Shape(points.map(p => new T.Vector2(...p))); for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(...p)))); return new T.ExtrudeGeometry(s, { depth: wide - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, round - wide / 2); };
    const box = (w, h, d, x, y, z, turn = 0) => new T.BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z), tube = (r, l, x, y, z = 0, r2 = r) => new T.CylinderGeometry(r2, r, l, 24).rotateZ(-Math.PI / 2).translate(x, y, z), pin = (r, x, y, w) => new T.CylinderGeometry(r, r, w, 14).rotateX(Math.PI / 2).translate(x, y, 0), both = f => [-1, 1].flatMap(f), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
    const round = (list, r, n = 5) => list.flatMap(([x, y], i) => { const [px, py] = list[(i + list.length - 1) % list.length], [qx, qy] = list[(i + 1) % list.length], d1 = Math.hypot(px - x, py - y), d2 = Math.hypot(qx - x, qy - y), k = Math.min(r, d1 / 2, d2 / 2), a = [x + (px - x) / d1 * k, y + (py - y) / d1 * k], b = [x + (qx - x) / d2 * k, y + (qy - y) / d2 * k]; return Array.from({ length: n }, (_, j) => { const t = j / (n - 1); return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * x + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * y + t * t * b[1]]; }); });
    const ring = (list, r) => { const n = list.length, mid = list.reduce((m, p) => [m[0] + p[0] / n, m[1] + p[1] / n], [0, 0]); return list.map(([x, y]) => { const d = Math.hypot(x - mid[0], y - mid[1]); return [x + (mid[0] - x) / d * r, y + (mid[1] - y) / d * r]; }).reverse(); };
    const guard = round([[.108, .04], [.108, .014], [.098, -.007], [.036, -.007], [.02, .012], [.02, .04]], .016), stamp = [-1, 1].map(s => new T.PlaneGeometry(.075, .0094).rotateY(s < 0 ? Math.PI : 0).translate(.098, .079, s * .0203));
    const slab = z => cut(round([[-.064, .059], [.192, .059], [.192, .084], [.186, .1], [-.058, .1], [-.064, .094]], .004, 4), z, .003);
    const G = {
      slide: { steel: [slab(.04), box(.236, .006, .026, .062, .1005, 0), ...both(s => [box(.12, .004, .002, .125, .0635, s * .0198)])], dark: [...both(s => [...many(8, i => [box(.0026, .031, .0024, -.053 + i * .0062, .079, s * .0202, -.16)]), ...many(5, i => [box(.0026, .026, .0024, .16 + i * .0058, .078, s * .0202, -.16)])]), box(.012, .009, .019, -.05, .1065, 0), box(.006, .0095, .0045, .179, .107, 0), box(.003, .018, .02, -.0655, .078, 0)], bright: [box(.058, .018, .0022, .057, .0895, .0196), box(.052, .0024, .02, .057, .1032, .004), box(.02, .0045, .003, .018, .0905, .0205)], hole: [box(.05, .012, .001, .058, .0895, .0211)], white: [box(.0008, .005, .0035, .1756, .1085, 0), ...both(s => [box(.0008, .0052, .0036, -.0563, .107, s * .0064)])], words: stamp },
      barrel: { bright: [tube(.0092, .11, .144, .0815), box(.05, .017, .024, .056, .088, 0)], steel: [tube(.0058, .09, .148, .0655)], hole: [tube(.0062, .002, .1995, .0815)], dark: [new T.TorusGeometry(.0078, .0016, 8, 24).rotateY(Math.PI / 2).translate(.199, .0815, 0)] },
      frame: { frame: [cut(round([[-.06, .06], [.184, .06], [.184, .04], [.176, .034], [.03, .034], [.018, .02], [-.034, .02], [-.05, .038], [-.074, .048], [-.074, .054]], .006, 4), .034), cut(guard, .013, .002, [ring(guard, .0068)]), box(.05, .004, .026, .15, .0325, 0), ...both(s => [box(.07, .007, .002, .14, .047, s * .0172)])], grip: [cut(round([[.024, .032], [.014, -.004], [.017, -.012], [.01, -.026], [.012, -.034], [.004, -.05], [.004, -.064], [-.05, -.064], [-.044, -.03], [-.036, .0], [-.04, .024], [-.05, .036]], .007, 4), .035, .005)], dark: [cut(round([[.052, .036], [.063, .036], [.064, .02], [.057, .006], [.052, .008], [.054, .02]], .004, 4), .008, .0015), box(.0025, .02, .003, .0655, .021, 0, .12), ...many(4, i => [box(.006, .004, .028, .124 + i * .013, .0325, 0)]), ...both(s => [box(.034, .0062, .004, .012, .0525, s * .0185, .06), box(.011, .0055, .004, .083, .054, s * .0184)]), box(.011, .009, .038, .02, .026, 0)], steel: [pin(.0028, .034, .046, .0372), pin(.0028, -.03, .03, .0372), pin(.0026, .06, .05, .0372)] },
      clip: { steel: [cut([[.004, -.02], [0, -.072], [-.046, -.072], [-.038, -.02]], .024, .002)], hole: both(s => many(4, i => [pin(.0024, -.026 - i * .002, -.03 - i * .01, .0012).translate(0, 0, s * .0123)])), frame: [cut(round([[.013, -.063], [.013, -.074], [-.056, -.076], [-.052, -.063]], .004, 4), .037, .003)], brass: [tube(.0048, .02, -.012, -.0165), tube(.0042, .008, .001, -.0165, 0, .0015)] },
    };
    kit = {}; for (const k in G) kit[k] = Object.entries(G[k]).map(([m, list]) => [mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; })), M[m]]); kit.brass = [new T.CylinderGeometry(.0055, .0055, .02, 10), M.brass]; return kit;
  }
  function make() { const k = parts(), g = new T.Group(), part = list => { const q = new T.Group(); for (const [geo, m] of list) { const o = new T.Mesh(geo, m); o.castShadow = true; q.add(o); } g.add(q); return q; }, o = { g, slide: part(k.slide), barrel: part(k.barrel), frame: part(k.frame), clip: part(k.clip), kick: 0 }; o.puff = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffc877, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending })); o.puff.visible = false; o.puff.position.copy(MUZZLE); g.add(o.puff); scene.add(g); return o; }
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#ffff'); r.addColorStop(.3, '#fffa'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const jump = kick => { if (kick <= 0) return 0; const u = 1 - kick / KICK; return u < .16 ? smoothstep(u, 0, .16) : (1 - smoothstep(u, .16, 1)) ** 1.4; }, tip = new T.Quaternion(); // recoil: up at once, and slowly back down
  function show(key, monkey, on) { // in a monkey's right hand, held the same way as the owner's hammers
    let h = held.get(key); if (!on) { if (h) h.g.visible = false; return null; } if (!h) held.set(key, h = make()); const m = monkey.arms[1]; X.copy(m.dir).normalize(); Y.crossVectors(m.dir, m.nor); if (Y.lengthSq() < 1e-4) Y.set(0, 1, 0); Y.normalize(); Z.crossVectors(X, Y).normalize(); h.g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); h.g.position.copy(m.target).addScaledVector(X, .07).addScaledVector(m.nor, .035); { const j = jump(h.kick); if (j > 0) { h.g.quaternion.multiply(tip.setFromAxisAngle(UZ, .34 * j)); h.g.position.addScaledVector(X, -.045 * j).addScaledVector(Y, .012 * j); } } h.g.visible = true; h.g.updateMatrixWorld(true); return h;
  }
  function work(h, dt, load) { // the slide, the soft light at the front and the magazine
    h.kick = Math.max(0, h.kick - dt); const k = h.kick / KICK, empty = load > .22 ? 1 : load > 0 ? smoothstep(load, 0, .22) : 0; h.slide.position.x = -.048 * Math.max(k > .45 ? Math.sin((1 - k) / .55 * Math.PI) : 0, empty); h.barrel.rotation.z = -h.slide.position.x * .5; h.puff.visible = k > .55; h.puff.scale.setScalar(.04 + .2 * (1 - k)); h.puff.material.opacity = (calm ? .25 : .55) * smoothstep(k, .55, 1);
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
  function send(pos, way, owner, h) { let shot;
    const o = pool.pop() ?? new T.Mesh(streak, new T.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, fog: false, toneMapped: false, depthWrite: false })); scene.add(o); o.visible = false; S.shots.push(shot = { o, pos: pos.clone(), way: way.clone().normalize(), far: 0, owner, done: false }); sound.play('shot', { at: pos.toArray(), vol: owner ? .55 : .5 });
    if (h) { h.kick = KICK; const c = oldest(brass, 8, () => new T.Mesh(...parts().brass)); c.o.position.set(.05, .09, .02).applyMatrix4(h.g.matrixWorld); c.way.set(-.4, 1.6, 1.3).applyQuaternion(h.g.quaternion); c.o.quaternion.copy(h.g.quaternion); } return shot;
  }
  function run(s, dt, touch) {
    if (s.done) return false; for (let left = SPEED * dt; left > 1e-4 && !s.done; left -= .15) { const step = Math.min(left, .15); a.copy(s.pos); s.pos.addScaledVector(s.way, step); s.far += step; if (touch(s)) { s.done = true; strike(s.pos, a, s.way, true); } else if (s.far > FAR) s.done = true; else if (punch.solid(a, s.pos, .02)) { s.done = true; b.copy(a).addScaledVector(s.way, -.1); strike(s.pos, b.clone(), s.way); } }
    const long = Math.min(.7, s.far); s.o.visible = long > .05; s.o.position.copy(s.pos).addScaledVector(s.way, -long / 2); s.o.quaternion.setFromUnitVectors(UZ, s.way); s.o.scale.set(1, 1, long); s.o.material.opacity = .85 * smoothstep(s.pos.distanceTo(eye), .4, 1.5); return true;
  }

  // ---- your own
  const on = () => mods.has('pistol') && !mods.beast() && !S.gone, ready = () => on() && !punch.S.down && S.rest <= 0 && S.load <= 0, mine = () => held.get('me');
  const muzzle = out => { const h = mine(); return h?.g.visible ? out.copy(MUZZLE).applyMatrix4(h.g.matrixWorld) : null; };
  function fire(way, zone = 0, who = '') { // zone, who: in sandbox mode, the part of the player it was aimed at (toy.js)
    const h = mine(), from = muzzle(b); if (!ready() || !from) return false; const p = from.clone(); S.rest = REST; S.kick = KICK; S.up = .5; S.way.copy(way).normalize(); S.rev = S.rev % 1e6 + 1; Object.assign(send(p, S.way, '', h), { zone, who }); const r = n => Math.round(n * 1000) / 1000; S.sent = { left: .6, note: [S.rev, ...p.toArray().map(r), ...S.way.toArray().map(r), ...(who ? [zone, who] : [])] };
    if (--S.left <= 0) { S.load = LOAD; sound.play('reload', { vol: .5 }); } return true;
  }
  function pose(m, P, fwd, side) { // on a computer: the arm holds it out in front, follows the aim for a moment, and jumps with each shot
    if (!on()) return; const k = jump(S.kick), aim = clamp(S.up * 4, 0, 1), low = S.load > 0 ? smoothstep(S.load, 0, .25) * smoothstep(LOAD - S.load, 0, .2) : 0; m.dir.copy(fwd).lerp(S.way, aim * (S.way.dot(fwd) > .2 ? 1 : 0)).normalize(); m.dir.y += .42 * k - .1 * (1 - aim) + .35 * low; m.dir.normalize(); m.nor.copy(side).multiplyScalar(-m.sx); m.target.copy(P.pos).addScaledVector(side, m.sx * .2).addScaledVector(fwd, .4 - .1 * k - .1 * low); m.target.y += P.h + .43 + .045 * k - .04 * (1 - aim); m.curl = 1;
  }

  // ---- everyone's. ok: whether you may be knocked over now. off: your hand is not free. foes: monsters that can be staggered
  function update(dt, { me, net, others, P, ok, off, gone, onShot, foes, head }) {
    S.gone = !!gone; // that arm is missing, or busy pulling (toy.js)
   
    eye.copy(head); S.rest -= dt; S.up = Math.max(0, S.up - dt); S.kick = Math.max(0, S.kick - dt); if (S.load > 0 && (S.load -= dt) <= 0) S.left = FULL; if (S.sent && (S.sent.left -= dt) < 0) S.sent = null;
    const h = show('me', me, on() && !off && ok && !punch.S.down); if (h) work(h, dt, S.load);
    for (const [id, o] of others) {
      const n = o.last?.gn, has = Array.isArray(n) && Number.isInteger(n[0]) && o.monkey && !o.hidden && !o.stoker, q = seen.get(id) ?? seen.set(id, { rev: has ? n[0] : 0, at: -1e9 }).get(id), g = show(id, o.monkey ?? me, has && o.monkey.root.visible); if (g) work(g, dt, 0);
      if (!has || n.length !== 7 && n.length !== 9 || n[0] === q.rev) continue; q.rev = n[0]; if (performance.now() - q.at < REST * 600 || !n.slice(0, 7).every(k => Number.isFinite(k) && Math.abs(k) < 1e7)) continue; q.at = performance.now(); const p = v(n[1], n[2], n[3]), w = v(n[4], n[5], n[6]); if (p.distanceTo(o.monkey.root.position) < 4 && w.lengthSq() > .01) Object.assign(send(p, w, id, g), { zone: Number.isInteger(n[7]) ? n[7] : 0, who: typeof n[8] === 'string' ? n[8] : '' });
    }
    for (const id of seen.keys()) if (!others.has(id)) seen.delete(id); for (const [id, h] of held) if (id !== 'me' && !others.has(id)) { scene.remove(h.g); h.puff.material.dispose(); held.delete(id); }
    const at = (s, p, id) => Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < (s.who && s.who === id && (s.zone === 1 || s.zone === 2) ? .85 : WIDE) && s.pos.y > p.y - .25 && s.pos.y < p.y + 1.15;
    const touch = s => {
      if (s.owner && ok && at(s, P.pos, net)) { onShot('me', s.who === net ? s.zone : 3, s.pos, s.way); if (punch.open(s.owner)) punch.knock(s.way.x, s.way.z, P); return true; } for (const [id, o] of others) if (id !== s.owner && o.monkey && !o.hidden && !o.stoker && at(s, o.monkey.root.position, id)) { if (o.dummy && !s.owner) onShot(id, s.who === id ? s.zone : 3, s.pos, s.way); return true; }
      if (!s.owner) for (const m of foes) if (m?.hit && m.model?.root?.visible && Math.hypot(s.pos.x - m.pos.x, s.pos.z - m.pos.z) < .8 && s.pos.y < m.pos.y + 2.6) { m.hit(P.pos); return true; } return false;
    };
    S.shots = S.shots.filter(s => run(s, dt, touch) || (scene.remove(s.o), pool.push(s.o), false));
    for (const m of marks) if (m.o.visible) { m.t += dt; m.o.material.opacity = 1 - smoothstep(m.t, LEFT * .7, LEFT); if (m.t > LEFT) m.o.visible = false; }
    for (const d of dust) if (d.o.visible) { d.t += dt; d.o.position.addScaledVector(d.way, dt); d.o.scale.setScalar(lerp(.06, .34, smoothstep(d.t, 0, .5))); d.o.material.opacity = .4 * (1 - smoothstep(d.t, .05, .5)); if (d.t > .5) d.o.visible = false; }
    for (const c of brass) if (c.o.visible) { c.t += dt; c.way.y -= 9.8 * dt; a.copy(c.o.position); c.o.position.addScaledVector(c.way, dt); if (punch.solid(a, c.o.position, .01)) { c.way.multiplyScalar(.35); c.way.y = Math.abs(c.way.y); } c.o.rotateX(dt * 9 * Math.min(1, c.way.length())); if (c.t > 1.4) c.o.visible = false; }
  }
  return { S, held, marks, on, jolt: () => jump(S.kick), ready, fire, muzzle, pose, update, share: () => S.sent?.note ?? (on() ? [S.rev] : null), FAR };
}
