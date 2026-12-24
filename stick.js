// Bonk stick, an ability on the mod menu's third page. You hold a thick branch in your right hand, and one bonk sends a player flying,
// limp and head over heels (punch.js). On a computer F, a click or the button swings it. In VR you really swing it.
// It is shared as bk (net.js): the number of the last bonk while you hold it, and for a moment after a hit also who was hit and which
// way they go. As with the punch, every player's own copy decides to fall, by the same rules. In VR a hit player's view stays still.
import * as T from 'three';
import { label, F1 } from './panel.js';

const LONG = .66, REACH = 2.2, FAST = 2.5, REST = .45, SWING = .44, POW = .8; // how far the stick sticks out of the hand, how close a target must be on a computer, how fast a swing must be in VR, and seconds between bonks, for a swing and that the word stays
const { lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export function createStick({ scene, sound, mods, punch, calm }) {
  const S = { t: 0, rest: 0, rev: 0, sent: null, hits: 0, gone: false }, held = new Map(), seen = new Map(), pows = [], X = v(), Y = v(), Z = v(), M = new T.Matrix4(), a = v(), to = v(), now = v(), way = v();

  // ---- the stick: a bent branch, thin where you hold it and thick and knobbly at the end, with one leaf left on it
  let kit = null; function parts() {
    if (kit) return kit; const sides = 9, rows = 15, low = -.13, at = [], col = [], idx = [], bark = new T.Color(0x7a4f2c), dark = new T.Color(0x4f3019), wood = new T.Color(0xe2bd84), c = new T.Color(), bend = y => [.035 * Math.sin(y * 5.2), .02 * Math.sin(y * 7 + 1)];
    for (let i = 0; i <= rows; i++) { const u = i / rows, y = lerp(low, LONG, u), knot = .012 * Math.exp(-(((u - .52) / .05) ** 2)) + .016 * Math.exp(-(((u - .86) / .07) ** 2)), r = lerp(.018, .047, u ** 1.5) + knot, [bx, bz] = bend(y); for (let k = 0; k < sides; k++) { const q = k / sides * 2 * Math.PI, w = r * (1 + .13 * Math.sin(k * 2.4 + i * 1.7)); at.push(bx + Math.cos(q) * w, y, bz + Math.sin(q) * w); c.copy(bark).lerp(dark, .5 + .5 * Math.sin(k * 4.1 + i * 2.3)); col.push(c.r, c.g, c.b); if (i < rows) { const p = i * sides + k, n = i * sides + (k + 1) % sides; idx.push(p, p + sides, n, n, p + sides, n + sides); } } }
    const side = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(at, 3)).setAttribute('color', new T.Float32BufferAttribute(col, 3)); side.setIndex(idx); const flat = side.toNonIndexed(); flat.computeVertexNormals(); const [tx, tz] = bend(LONG), [ex, ez] = bend(low), [kx, kz] = bend(.33);
    return kit = [[flat, new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true })], [new T.CylinderGeometry(.036, .046, .012, sides).translate(tx, LONG + .004, tz), new T.MeshStandardMaterial({ color: wood, roughness: .8 })], [new T.CylinderGeometry(.015, .015, .008, sides).translate(ex, low - .002, ez), new T.MeshStandardMaterial({ color: wood, roughness: .8 })], [new T.CylinderGeometry(.006, .011, .1, 6).translate(0, .05, 0).rotateZ(-.9).translate(kx + .02, .33, kz), new T.MeshStandardMaterial({ color: dark, roughness: .9 })], [new T.SphereGeometry(1, 10, 6).scale(.045, .006, .022).rotateZ(.5).translate(kx + .135, .41, kz), new T.MeshStandardMaterial({ color: 0x5fae35, roughness: .7 })]];
  }
  function show(key, monkey, on) { // held the way the owner's hammers are: the arm points forward and the stick stands up from the fist
    let h = held.get(key); if (!on) { if (h) h.visible = false; return null; } if (!h) { h = new T.Group(); for (const p of parts()) { const m = new T.Mesh(...p); m.castShadow = true; h.add(m); } scene.add(h); held.set(key, h); }
    const m = monkey.arms[1]; X.copy(m.dir).normalize(); Y.crossVectors(m.dir, m.nor); if (Y.lengthSq() < 1e-4) Y.set(0, 1, 0); Y.normalize(); Z.crossVectors(X, Y).normalize(); h.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); h.position.copy(m.target).addScaledVector(X, .1).addScaledVector(m.nor, .03); h.visible = true; h.updateMatrixWorld(true); return h;
  }

  // ---- BONK!
  let word = null; function pow(p) { // the word pops up where it hit, grows and fades
    if (!word) { const c = document.createElement('canvas'); c.width = 512; c.height = 300; const g = c.getContext('2d'); g.translate(256, 150); g.beginPath(); for (let i = 0; i < 28; i++) { const q = i / 28 * 2 * Math.PI, k = i % 2 ? .74 : 1; g.lineTo(Math.cos(q) * 246 * k, Math.sin(q) * 142 * k); } g.closePath(); g.fillStyle = '#ffd21f'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#c4361a'; g.lineJoin = 'round'; g.stroke(); g.rotate(-.08); g.lineWidth = 16; g.strokeStyle = '#3a1408'; g.font = `400 120px ${F1}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('BONK!', 0, 6, 350); label(g, 'BONK!', 0, 6, `400 120px ${F1}`, '#fff', 350); word = new T.CanvasTexture(c); word.colorSpace = T.SRGBColorSpace; }
    let q = pows.find(q => !q.o.visible); if (!q) { q = { o: new T.Sprite(new T.SpriteMaterial({ map: word, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })), t: 0 }; q.o.renderOrder = 5; scene.add(q.o); pows.push(q); } q.t = 0; q.o.position.copy(p); q.o.visible = true; sound.play('bonk', { at: p.toArray(), vol: .9, ref: 2.5 }); sound.play('boing', { at: p.toArray(), vol: .3 });
  }

  // ---- your own
  const on = () => mods.has('stick') && !mods.beast() && !S.gone, ready = () => on() && !punch.S.down && S.t <= 0 && S.rest <= 0; let hit = false, was = null, tip = null;
  function swing() { if (!ready()) return false; S.t = SWING; hit = false; sound.play('jump', { vol: .4 }); return true; }
  function strike(id, p, x, z) { S.rest = REST; S.hits++; const d = Math.hypot(x, z) || 1, r = n => Math.round(n * 100) / 100; S.rev = S.rev % 1e6 + 1; S.sent = { left: 1.2, note: [S.rev, id, r(x / d), r(z / d)] }; a.copy(p); a.y += 1; pow(a); }
  function pose(m, P, fwd, side) { // on a computer: over the shoulder, and then down in front
    if (!on()) return; const k = S.t > 0 ? 1 - S.t / SWING : 0, down = k < .3 ? -.9 * smoothstep(k, 0, .3) : k < .52 ? lerp(-.9, 1, (k - .3) / .22) : 1 - smoothstep(k, .6, 1), tilt = -.15 - .95 * down, f = Math.max(0, down); m.dir.copy(fwd).multiplyScalar(Math.cos(tilt)); m.dir.y += Math.sin(tilt); m.nor.copy(side).multiplyScalar(-m.sx); m.nor.y += .35; m.nor.normalize(); m.target.copy(P.pos).addScaledVector(side, m.sx * lerp(.33, .14, f)).addScaledVector(fwd, .22 + .2 * f); m.target.y += P.h + .44 + .12 * Math.max(0, -down) - .1 * f; m.curl = 1;
  }

  // ---- everyone's. ok: whether you may be hit now. off: your hand is not free. vr: in VR, whether the hand is busy with something else, and how to buzz it
  function update(dt, { me, id: mine, others, P, ok, off, gone, foes, vr }) {
    S.gone = !!gone; // that arm is missing (toy.js)
    S.rest -= dt; if (S.sent && (S.sent.left -= dt) < 0) S.sent = null; const h = show('me', me, on() && !off && ok && !punch.S.down); if (!h) { S.t = 0; was = tip = null; }
    if (h && vr) { // the thick half of the stick has to really hit them
      let best = null; h.updateMatrixWorld(true); now.set(0, LONG * .85, 0).applyMatrix4(h.matrixWorld); if (was && dt > 0) { way.copy(now).sub(was).divideScalar(dt).sub(P.vel); const speed = way.length(); if (!vr.busy && speed > FAST && speed < 40 && S.rest <= 0) for (const y of [LONG, LONG * .7, LONG * .4]) { if (best) break; a.set(0, y, 0).applyMatrix4(h.matrixWorld); for (const [id, o] of others) if (o.monkey && !o.hidden && !o.stoker) { const p = o.monkey.root.position; if (Math.hypot(a.x - p.x, a.z - p.z) < .42 && a.y > p.y - .25 && a.y < p.y + 1.1) { best = [id, p]; break; } } if (!best) for (const m of foes) if (m?.hit && m.model?.root?.visible && Math.hypot(a.x - m.pos.x, a.z - m.pos.z) < .8 && a.y < m.pos.y + 2.6) { S.rest = REST; m.hit(P.pos); pow(a); vr.buzz(); return; } } }
      was = (was ?? v()).copy(now); if (best) { if (Math.hypot(way.x, way.z) < 1) way.copy(best[1]).sub(P.pos); strike(best[0], best[1], way.x, way.z); vr.buzz(); }
    } else if (h && S.t > 0) {
      S.t -= dt; if (!hit && S.t < SWING * .55) { hit = true; let best = null, near = REACH; // half way through, the nearest one in front
        for (const [id, o] of others) if (o.monkey && !o.hidden && !o.stoker) { to.copy(o.monkey.root.position).sub(P.pos); const up = Math.abs(to.y); to.y = 0; const d = to.length(); if (d < near && up < 1.2 && (d < .5 || (Math.sin(P.yaw) * to.x + Math.cos(P.yaw) * to.z) / d > .4)) { near = d; best = [id, o.monkey.root.position, to.x + Math.sin(P.yaw) * .5, to.z + Math.cos(P.yaw) * .5]; } }
        if (best) strike(...best); else for (const m of foes) if (m?.hit && m.model?.root?.visible && Math.hypot(P.pos.x - m.pos.x, P.pos.z - m.pos.z) < REACH) { S.rest = REST; m.hit(P.pos); pow(a.copy(m.pos).setY(m.pos.y + 1.6)); break; } }
    }
    for (const [id, o] of others) {
      const n = o.last?.bk, has = Array.isArray(n) && Number.isInteger(n[0]) && o.monkey && !o.hidden && !o.stoker, q = seen.get(id) ?? seen.set(id, { rev: has ? n[0] : 0, at: -1e9 }).get(id); show(id, o.monkey ?? me, has && o.monkey.root.visible);
      if (!has || n.length !== 4 || n[0] === q.rev) continue; q.rev = n[0]; if (performance.now() - q.at < REST * 600 || typeof n[1] !== 'string' || !Number.isFinite(n[2]) || !Number.isFinite(n[3]) || Math.hypot(n[2], n[3]) < .1) continue; q.at = performance.now();
      const p = n[1] === mine ? P.pos : others.get(n[1])?.monkey?.root.position; if (!p || p.distanceTo(o.monkey.root.position) > 5) continue; if (n[1] !== mine) { a.copy(p); a.y += 1; pow(a); continue; } if (!ok || !punch.open(id)) continue; a.copy(p); a.y += 1; pow(a); punch.knock(n[2], n[3], P, 1);
    }
    for (const id of seen.keys()) if (!others.has(id)) seen.delete(id); for (const [id, h] of held) if (id !== 'me' && !others.has(id)) { scene.remove(h); held.delete(id); }
    for (const q of pows) if (q.o.visible) { q.t += dt; const k = calm ? 1 : smoothstep(q.t, 0, .16), s = lerp(.25, .95, k); q.o.scale.set(s, s * .586, 1); q.o.position.y += dt * .35; q.o.material.opacity = smoothstep(q.t, 0, .08) * (1 - smoothstep(q.t, POW * .6, POW)); if (q.t > POW) q.o.visible = false; }
  }
  return { S, held, pows, on, ready, swing, pose, update, share: () => S.sent?.note ?? (on() ? [S.rev] : null) };
}
