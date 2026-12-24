// Being the Stoker: a mod turns a player into it. Everyone in the room sees them that way, and in Sector B they catch monkeys by touching them.
// The monkey underneath goes on as before, it is only not drawn. In VR you still see your own hands, because they are what you walk on.
import * as T from 'three';
import { dressUp } from './hunter.js';
import { inSector, WAYS } from './sector-plan.js';

const v = () => new T.Vector3(), near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const PACE = 1.2; // how much faster you run as the Stoker

export function createSkins({ H, scene, sound, los, calm, floor }) {
  const bodies = new Map(), tmp = v(), S = { on: false, rev: 1, roar: 0 };
  const low = p => WAYS.some(([ax, a, b, q, t, h]) => h < 2.5 && (ax === 'x' ? p.x > a - .4 && p.x < b + .4 && Math.abs(p.z - q - t / 2) < 1 : p.z > a - .4 && p.z < b + .4 && Math.abs(p.x - q - t / 2) < 1)) || p.x > -13.7 && p.x < -11.5 && p.z > 31.2;
  function get(id) {
    let b = bodies.get(id); if (b) return b; b = H.body(scene); bodies.set(id, b); b.rev = 0; b.roar = 0; b.hold = 0; b.M.want.calm = calm; b.breath = 2;
    b.M.onStep = (p, speed, arm) => sound.play('monster_step', { at: [p.x, p.y, p.z], vol: (arm ? .3 : .5) + Math.min(.35, speed * .08), rate: arm ? 1.12 : 1, to: inSector(p.x, p.z) ? 'sector' : 'sfx', ref: 3 }); return b;
  }
  function drop(id) { const b = bodies.get(id); if (b) { bodies.delete(id); b.free(); } }
  // monkey: whose body it is. look: where they look. prey: monkeys it can reach for. show: whether it is drawn
  function pose(id, dt, { monkey, yaw, look, mouth, rev, show, ear, prey }) {
    const fresh = !bodies.has(id), b = get(id), { M } = b, w = M.want, p = monkey.root.position; if (fresh) { b.rev = rev; M.place(p.x, floor(p.x, p.z, p.y + .1), p.z, yaw); } if (rev !== b.rev) { b.rev = rev; b.roar = 1.3; sound.play('monster_roar', { at: [p.x, p.y + 1.6, p.z], vol: .75, to: inSector(p.x, p.z) ? 'sector' : 'sfx', ref: 4 }); }
    b.roar = Math.max(0, b.roar - dt); b.hold = Math.max(0, b.hold - dt); const got = prey.find(q => q.held && near(q.pos, p) < 2.6); if (got) { b.hold = .3; w.grab.copy(got.pos); w.grab.y += .5; }
    const under = floor(p.x, p.z, p.y + .2); M.pos.set(p.x, under + Math.max(0, p.y - under - .5), p.z); // a monkey's middle is half a metre up, or lower in VR
    M.yaw = yaw; const fast = M.speed > 3.7; w.four = fast ? 1 : 0; w.low = low(p) ? 1 : 0; w.jaw = Math.max(.08, mouth, b.roar > .2 ? 1 : 0, fast ? .4 : 0, b.hold > 0 ? .9 : 0); w.reach = b.hold > 0 ? 1 : 0; w.heat = b.roar > 0 || b.hold > 0 ? 1.35 : fast ? 1.15 : .75; w.look = b.hold > 0 ? w.grab : look;
    M.root.visible = show; M.update(Math.min(dt, .05)); dressUp(H, b, dt, ear, los); b.breath -= dt; if (b.breath < 0) { b.breath = 3.6 + Math.random() * 2; if (show || id === 'me') sound.play('monster_breath', { at: M.spot('head', tmp).toArray(), vol: .3, to: inSector(p.x, p.z) ? 'sector' : 'sfx', ref: 2 }); }
  }
  return { S, bodies, pose, drop, roar() { if (S.on && !S.roar) { S.rev = S.rev % 1e6 + 1; S.roar = 2.5; } }, keep(ids) { for (const id of bodies.keys()) if (!ids.has(id)) drop(id); } };
}
