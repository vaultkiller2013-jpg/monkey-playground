// The staff vent: a shutter, a screen beside it and a sign. They are only there for the owner and the admins, by their player id (bans.js). Everyone else sees
// a plain piece of wall in front of them, and bumps into it. The owner types the passcode on a page of its own (#owner behind the address, game.js).
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VENT, KEYPAD as K, inVent } from './facility-plan.js';
import { screen, label, F1, F2 } from './panel.js';
import { TITLES } from './staff.js';
import { K as MADE, surfaced } from './materials.js';

const W = VENT.x1 - VENT.x0, CX = (VENT.x0 + VENT.x1) / 2;

export function buildVent({ facility, world, staff, sound, onOpen }) {
  const S = { open: false, k: 0, hidden: false, rank: '' }, box = world.boxes.find(b => b.vent), parts = [], col = new T.Color(), shut = [box.y0, box.y1];
  const bar = (w, h, d, x, y, z, c, tilt = 0) => { const g = new T.BoxGeometry(w, h, d).toNonIndexed().rotateX(tilt).translate(x, y, z), n = g.attributes.normal, a = []; for (let i = 0; i < n.count; i++) a.push(...col.set(c).multiplyScalar(.72 + .28 * n.getY(i)).toArray()); g.setAttribute('color', new T.Float32BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); };
  bar(W, VENT.h, .02, 0, VENT.h / 2, .02, 0x3a2c22); for (const x of [-1, 1]) bar(.06, VENT.h, .05, x * (W / 2 - .03), VENT.h / 2, 0, 0xb9ae9c); for (const y of [.03, VENT.h - .03]) bar(W, .06, .05, 0, y, 0, 0xb9ae9c); for (let i = 0; i < 11; i++) bar(W - .12, .012, .075, 0, .12 + i * .106, -.004, 0xd2c6b0, .6);
  const door = new T.Mesh(mergeGeometries(parts), surfaced(new T.MeshBasicMaterial({ vertexColors: true }), { kind: MADE.steel })); door.position.set(CX, 0, VENT.door); facility.group.add(door);

  // ---- the wall that hides it all. Its materials, colors and light are looked up on the real wall next to it, so that it is always lit the same
  const cover = new T.Group(), A = { x0: -8.5, x1: -5.66, z: 35.86, h: 1.96 }, block = { x0: A.x0, x1: A.x1, y0: -.1, y1: A.h, z0: A.z, z1: 36, sound: 'wall', touch: true }, solid = [block.y0, block.y1]; world.boxes.push(block); {
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, 1), 0, 1); facility.group.updateMatrixWorld(true); const at = (x, y) => { ray.ray.origin.set(x, y, 35.3); return ray.intersectObject(facility.group).find(h => h.point.z > 35.9 && h.uv1 && h.object.geometry.attributes.color); };
    const slab = (y0, y1, cut, dim, make) => { const lo = at(-5.62, y0 + .004), hi = at(-5.62, y1 - .004), on = at(-5.5, y0 + .004); if (!lo || !hi || !on || lo.object !== hi.object) return; const src = lo.object.geometry.attributes, du = (on.uv.x - lo.uv.x) / .12, g = new T.BufferGeometry(), far = cut[1] - cut[0], c = new T.Color().fromBufferAttribute(src.color, lo.face.a).multiplyScalar(dim), four = f => new Float32Array([f(0, 0), f(1, 0), f(1, 1), f(0, 1)].flat());
      g.setAttribute('position', new T.BufferAttribute(four((u, k) => make(cut[0] + far * u, k ? y1 : y0)), 3)); g.setAttribute('uv', new T.BufferAttribute(four((u, k) => [lo.uv.x + du * (cut[0] + far * u + 5.62), (k ? hi : lo).uv.y]), 2)); g.setAttribute('uv1', new T.BufferAttribute(four((u, k) => (k ? hi : lo).uv1.toArray()), 2)); g.setAttribute('color', new T.BufferAttribute(four(() => c.toArray()), 3)); if (src.surf) { const s = src.surf, n = s.itemSize, a = []; for (let i = 0; i < 4; i++) for (let j = 0; j < n; j++) a.push(s.getComponent(lo.face.a, j)); g.setAttribute('surf', new T.BufferAttribute(new s.array.constructor(a), n, s.normalized)); }
      g.setIndex([0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 2, 3]); cover.add(new T.Mesh(g, lo.object.material)); };
    const rows = [[0, .14], [.14, .84], [.84, .9], [.9, 1.3], [1.3, A.h - .06]]; for (const [a, b] of rows) { slab(a, b, [A.x0, A.x1], 1, (x, y) => [x, y, A.z]); slab(a, b, [A.z, 36], .86, (z, y) => [A.x1, y, z]); }
    const cap = new T.Mesh(new T.BoxGeometry(A.x1 - A.x0 + .03, .06, 36 - A.z + .03).translate((A.x0 + A.x1) / 2 + .015, A.h - .03, (A.z + 36) / 2 - .015), surfaced(new T.MeshBasicMaterial({ color: 0x9a6a3a }), { kind: MADE.wood })); cover.add(cap); facility.group.add(cover);
  }
  let seen = null; const reveal = ok => { if (ok === seen) return; seen = ok; cover.visible = !ok; pad.visible = door.visible = ok; [block.y0, block.y1] = ok ? [-99, -98] : solid; };

  // ---- the screen beside it, where the keypad used to be. It only says who you are
  const P = screen(800, 500, K.w, K.h, []), pad = P.mesh(); pad.position.set(K.x, K.y, K.z - .002); pad.rotation.y = Math.PI; facility.group.add(pad);
  function draw() {
    const { g } = P, title = TITLES[staff.S.rank]?.[0]; g.fillStyle = '#4a3a2e'; g.fillRect(0, 0, 800, 500); g.fillStyle = '#14301c'; g.fillRect(14, 14, 772, 472);
    label(g, title ? 'WELCOME,' : '', 400, 220, `400 70px ${F1}`, '#ffd21f', 740); label(g, title ?? '', 400, 320, `400 110px ${F1}`, '#8fdc7a', 740); label(g, 'Your player ID opens this vent', 400, 430, `800 34px ${F2}`, '#f7ecd4', 740); P.tex.needsUpdate = true;
  }
  reveal(false); draw(); document.fonts?.load?.('400 40px "Lilita One"').then(draw).catch(() => {});
  return {
    S, door, pad,
    // p: where you are. others: the other monkeys. Returns true when you are somewhere you may not be.
    update(dt, p, others) {
      const ok = staff.S.in; reveal(ok); if (ok && !S.open) { S.open = true; box.y0 = -99; box.y1 = -98; sound.play('clank', { at: [CX, .7, 36], vol: .4 }); draw(); onOpen?.(); }
      if (!ok && S.open) { S.open = false; [box.y0, box.y1] = shut; draw(); } // the owner took their perms
      if (staff.S.rank !== S.rank) { S.rank = staff.S.rank; draw(); }
      let show = ok; if (!show) for (const o of others) if (o.monkey && !o.hidden) { const q = o.monkey.root.position; if (q.z > 35.95 && q.z < 37 && Math.abs(q.x - CX) < W / 2 + .2) show = true; } // someone who may is going through: you see it open, but it stays solid for you
      S.k += ((show ? 1 : 0) - S.k) * (1 - Math.exp(-dt * 6)); door.position.x = CX - S.k * (W + .01);
      return !ok && p.y < VENT.room.h && p.z > VENT.in + .1 && inVent(p.x, p.z);
    },
  };
}
