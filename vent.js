// The staff vent: a keypad beside it, and a shutter that opens for good once you have typed the passcode on this device.
// While you are near the keypad other players cannot see you (net.js sends them nothing), so nobody can copy your fingers.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VENT, KEYPAD as K, inVent } from './facility-plan.js';
import { screen, label, slab, F1, F2 } from './panel.js';
import { cleanPass, TITLES } from './staff.js';
import { K as MADE, surfaced } from './materials.js';

const W = VENT.x1 - VENT.x0, CX = (VENT.x0 + VENT.x1) / 2, HIDE = 1.5, SHOW = 1.8; // how close to the keypad you vanish, and how far away you come back
const KEYS = [...['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].flatMap((r, j) => [...r].map((c, i) => ({ k: c, x: 14 + i * 77.5, y: 128 + j * 92, w: 72, h: 84 }))), { k: 'del', x: 14 + 9 * 77.5, y: 312, w: 72, h: 84 }, { k: 'ok', x: 14 + 7 * 77.5, y: 404, w: 227, h: 84 }];

export function buildVent({ facility, world, staff, sound, onOpen }) {
  const S = { open: false, k: 0, hidden: false, pass: '', rank: '' }, box = world.boxes.find(b => b.vent), parts = [], col = new T.Color(), shut = [box.y0, box.y1];
  const bar = (w, h, d, x, y, z, c, tilt = 0) => { const g = new T.BoxGeometry(w, h, d).toNonIndexed().rotateX(tilt).translate(x, y, z), n = g.attributes.normal, a = []; for (let i = 0; i < n.count; i++) a.push(...col.set(c).multiplyScalar(.72 + .28 * n.getY(i)).toArray()); g.setAttribute('color', new T.Float32BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); };
  bar(W, VENT.h, .02, 0, VENT.h / 2, .02, 0x3a2c22); for (const x of [-1, 1]) bar(.06, VENT.h, .05, x * (W / 2 - .03), VENT.h / 2, 0, 0xb9ae9c); for (const y of [.03, VENT.h - .03]) bar(W, .06, .05, 0, y, 0, 0xb9ae9c); for (let i = 0; i < 11; i++) bar(W - .12, .012, .075, 0, .12 + i * .106, -.004, 0xd2c6b0, .6);
  const door = new T.Mesh(mergeGeometries(parts), surfaced(new T.MeshBasicMaterial({ vertexColors: true }), { kind: MADE.steel })); door.position.set(CX, 0, VENT.door); facility.group.add(door);

  // ---- the keypad. It shows dots, never the letters
  const P = screen(800, 500, K.w, K.h, KEYS), pad = P.mesh(); pad.position.set(K.x, K.y, K.z - .002); pad.rotation.y = Math.PI; facility.group.add(pad); let lit = '', litT = 0;
  function draw() {
    const { g } = P, { busy, error } = staff.S, title = TITLES[staff.S.rank]?.[0]; g.fillStyle = '#4a3a2e'; g.fillRect(0, 0, 800, 500); g.fillStyle = '#14301c'; g.fillRect(14, 14, 772, 100);
    label(g, busy ? 'CHECKING…' : error || (S.pass ? '•'.repeat(S.pass.length) : title ? 'WELCOME, ' + title : 'ENTER PASSCODE'), 400, 48, `400 44px ${F1}`, title && !S.pass && !error ? '#8fdc7a' : error ? '#ff8a6a' : '#ffd21f', 740); label(g, S.hidden ? 'Hidden: other players can\'t see you here' : 'Come closer', 400, 92, `800 24px ${F2}`, '#f7ecd4', 740);
    for (const b of KEYS) { slab(g, b, lit === b.k ? '#ffd21f' : b.k === 'ok' ? '#5d8a3c' : b.k === 'del' ? '#c4613a' : '#f7ecd4', 12); label(g, { del: '←', ok: 'ENTER' }[b.k] ?? b.k, b.x + b.w / 2, b.y + b.h / 2 + 2, `400 ${b.k === 'ok' ? 38 : 44}px ${F1}`, b.k === 'ok' || b.k === 'del' ? '#fff8e6' : '#4a2f1e'); } P.tex.needsUpdate = true;
  }
  async function press(k) {
    lit = k; litT = .15; sound.play('tick', { vol: .5 }); if (staff.S.busy) { draw(); return; }
    if (k === 'ok') { const pass = S.pass; S.pass = ''; if (pass) { const wait = staff.signIn(pass); draw(); const ok = await wait; sound.play(ok ? 'chime' : 'buzz', { vol: ok ? .4 : .5 }); } } else { staff.S.error = ''; S.pass = k === 'del' ? S.pass.slice(0, -1) : cleanPass(S.pass + k); } draw();
  }
  draw(); document.fonts?.load?.('400 40px "Lilita One"').then(draw).catch(() => {});
  const away = p => Math.hypot(p.x - K.x, p.z - K.z);
  return {
    S, door, pad, away, press, key: hit => KEYS[P.hit(hit.uv)]?.k, touch(id, tip) { const b = KEYS[P.touch(id, pad, 1, tip)]; if (b) press(b.k); return !!b; },
    // p: where you are. others: the other monkeys. Returns true when you are somewhere you may not be.
    update(dt, p, others) {
      const ok = staff.S.in, d = away(p); if (ok && !S.open) { S.open = true; box.y0 = -99; box.y1 = -98; sound.play('clank', { at: [CX, .7, 36], vol: .4 }); draw(); onOpen?.(); }
      if (!ok && S.open) { S.open = false; [box.y0, box.y1] = shut; draw(); } // the owner took their perms
      const hide = d < (S.hidden ? SHOW : HIDE); if (hide !== S.hidden) { S.hidden = hide; if (!hide) { S.pass = ''; staff.S.error = ''; } draw(); } if (lit && (litT -= dt) < 0) { lit = ''; draw(); }
      if (staff.S.rank !== S.rank) { S.rank = staff.S.rank; draw(); }
      let show = ok; if (!show) for (const o of others) if (o.monkey && !o.hidden) { const q = o.monkey.root.position; if (q.z > 35.95 && q.z < 37 && Math.abs(q.x - CX) < W / 2 + .2) show = true; } // someone who may is going through: you see it open, but it stays solid for you
      S.k += ((show ? 1 : 0) - S.k) * (1 - Math.exp(-dt * 6)); door.position.x = CX - S.k * (W + .01);
      return !ok && p.y < VENT.room.h && p.z > VENT.in + .1 && inVent(p.x, p.z);
    },
  };
}
