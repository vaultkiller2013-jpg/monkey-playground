// The owner's kick hammer and ban hammer. One hit on another monkey kicks or bans them.
// Everyone sees the hammer, but it only does something in the owner's hand: the kick itself is a signed order (bans.js).
// Computer: F, a click or the Swing button. VR: hold the right trigger (or pinch) and swing; clicking the right stick puts it away.
import * as T from 'three';
import { label, F1 } from './panel.js';
import { K, surfaced } from './materials.js';

export const KINDS = ['kick', 'ban'], NAMES = { kick: 'Kick hammer', ban: 'Ban hammer' };
const LOOK = { kick: ['KICK', '#2f7fd6', 0x2f7fd6], ban: ['BAN', '#d02f2f', 0xd02f2f] }, HEAD = .4, REACH = 2, FAST = 2, REST = .9, SWING = .42; // how high the head sits, how close a target must be on the computer, how fast a swing must be in VR, and seconds between hits
const v = () => new T.Vector3();

export function createHammers({ scene, sound, bans, onHit, onChange }) {
  const S = { kind: '', last: 'kick', t: 0, rest: 0 }, parts = {}, held = new Map(), X = v(), Y = v(), Z = v(), M = new T.Matrix4();
  function make(kind) {
    parts.stick ??= [new T.CylinderGeometry(.016, .02, .56, 10), surfaced(new T.MeshStandardMaterial({ color: 0x8a5a34, roughness: .7 }), { kind: K.wood, size: 3 })]; parts.head ??= new T.BoxGeometry(.3, .16, .16); parts.band ??= [new T.BoxGeometry(.035, .175, .175), surfaced(new T.MeshStandardMaterial({ color: 0xffd21f, roughness: .4, metalness: .3 }), { kind: K.steel, size: 3 })];
    if (!parts[kind]) { const [word, css, color] = LOOK[kind], c = document.createElement('canvas'); c.width = 256; c.height = 136; const g = c.getContext('2d'); g.fillStyle = css; g.fillRect(0, 0, 256, 136); label(g, word, 128, 74, `400 84px ${F1}`, '#fff', 170); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const side = surfaced(new T.MeshStandardMaterial({ color, roughness: .5 }), { kind: K.paint, size: 3 }), face = new T.MeshStandardMaterial({ map, roughness: .5 }); parts[kind] = [side, side, side, side, face, face]; }
    const g = new T.Group(), stick = new T.Mesh(...parts.stick), head = new T.Mesh(parts.head, parts[kind]); stick.position.y = .16; head.position.y = HEAD; g.add(stick, head); for (const s of [-1, 1]) { const b = new T.Mesh(...parts.band); b.position.set(s * .14, HEAD, 0); g.add(b); } g.traverse(o => { o.castShadow = o.isMesh; }); return g;
  }
  // The hammer in a monkey's right hand: the handle runs through the fist, and the head strikes the way the arm points.
  function show(key, monkey, kind) {
    let h = held.get(key); if (h && h.kind !== kind) { scene.remove(h.mesh); held.delete(key); h = null; } if (!kind) return null; if (!h) { held.set(key, h = { kind, mesh: make(kind) }); scene.add(h.mesh); }
    const a = monkey.arms[1]; X.copy(a.dir).normalize(); Y.crossVectors(a.dir, a.nor); if (Y.lengthSq() < 1e-4) Y.set(0, 1, 0); Y.normalize(); Z.crossVectors(X, Y).normalize(); h.mesh.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); h.mesh.position.copy(a.target).addScaledVector(X, .11).addScaledVector(a.nor, .03); h.mesh.visible = monkey.root.visible; return h;
  }
  function take(kind) { S.kind = bans.isOwner() ? kind : ''; if (S.kind) S.last = kind; S.t = 0; was = null; sound.play('tick', { vol: .5 }); onChange(); }
  function swing() { if (!S.kind || S.t > 0 || S.rest > 0) return; S.t = SWING; hit = false; sound.play('jump', { vol: .3 }); }
  function strike(id, at) { S.rest = REST; sound.play('clank', { at: [at.x, at.y + .5, at.z], vol: .5 }); onHit(S.kind, id); }

  // On a computer the hammer arm is posed here, held up and then brought down in front.
  function pose(a, P, fwd, side, sx) {
    const k = S.t > 0 ? 1 - S.t / SWING : 0, down = k < .25 ? -.9 * k / .25 : k < .5 ? -.9 + 1.9 * (k - .25) / .25 : 1 - (k - .5) / .5, tilt = -.2 - down; // radians up from level
    a.dir.copy(fwd).multiplyScalar(Math.cos(tilt)); a.dir.y += Math.sin(tilt); a.nor.copy(side).multiplyScalar(-sx); a.nor.y += .7; a.nor.normalize(); a.target.copy(P.pos).addScaledVector(side, sx * .33).addScaledVector(fwd, .2 + .16 * Math.max(0, down)); a.target.y += P.h + .42 - .16 * Math.max(0, down); a.curl = 1;
  }
  let was = null, hit = false; const now = v(), to = v(), move = v();
  function update(dt, { monkey, others, P, vr }) {
    if (S.kind && !bans.isOwner()) take(''); if (S.rest > 0) S.rest -= dt; const mine = show('me', monkey, S.kind), seen = new Set(['me']);
    for (const [id, o] of others) { seen.add(id); show(id, o.monkey ?? monkey, o.monkey && !o.hidden ? KINDS[o.hammer - 1] : ''); } for (const [id, h] of held) if (!seen.has(id)) { scene.remove(h.mesh); held.delete(id); }
    if (!mine) return; mine.mesh.visible = true;
    if (vr) { // the head of the hammer has to really hit them
      mine.mesh.updateMatrixWorld(true); now.set(0, HEAD, 0).applyMatrix4(mine.mesh.matrixWorld); const speed = was && dt > 0 ? now.distanceTo(was) / dt : 0; was = (was ?? v()).copy(now); if (!vr.armed || speed < FAST || speed > 40 || S.rest > 0) return;
      for (const [id, o] of others) if (o.monkey && !o.hidden) { const p = o.monkey.root.position; if (Math.hypot(now.x - p.x, now.z - p.z) < .42 && now.y > p.y - .25 && now.y < p.y + 1.05) { strike(id, p); vr.buzz(); return; } } return;
    }
    if (S.t <= 0) return; S.t -= dt; if (hit || S.t > SWING * .5) return; hit = true; let best = null, near = REACH; // half way through the swing, the nearest one in front
    for (const [id, o] of others) if (o.monkey && !o.hidden) { to.copy(o.monkey.root.position).sub(P.pos); const up = Math.abs(to.y); to.y = 0; const d = to.length(); if (d < near && up < 1.2 && (d < .5 || move.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)).dot(to) / d > .4)) { near = d; best = [id, o.monkey.root.position]; } }
    if (best) strike(...best);
  }
  return { S, take, swing, pose, update, toggle: () => take(S.kind ? '' : S.last), code: () => KINDS.indexOf(S.kind) + 1 };
}
