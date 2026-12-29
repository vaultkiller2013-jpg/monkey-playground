// Being a monster: a mod turns a player into the Stoker, into the skull monster of Level 2 or into Mayday of Level 3. Everyone in the room sees them that way, and in the levels
// they catch monkeys by touching them. The monkey underneath goes on as before, it is only not drawn. As the Stoker in VR you still see your own hands, because they are
// what you walk on. As the skull monster or Mayday you really are it: its arms, hands and fingers are yours, and its head is where you look from.
// In the forest of Level 3 Mayday is as big as he should be. Everywhere else he is as big as the rooms allow, which is three times as tall as a monkey, and he ducks under what is lower.
import * as T from 'three';
import { inSector, WAYS } from './sector-plan.js';
import { inHollow } from './hollow-plan.js';
import { inTown, houseAt } from './town-plan.js';
import { inPool } from './pool-plan.js';
import { inPines, inForest, GIANT } from './pines-plan.js';
import { inCarnival } from './carnival-plan.js';
import { inFrost } from './frost-plan.js';
import { inDesert } from './desert-plan.js';
import { inFalls } from './falls-plan.js';
import { inSea } from './sea-plan.js';
import { inWaste } from './waste-plan.js';
import { inMoon } from './moon-plan.js';

const HUGE = kind => kind === 'siren' || kind === 'undertow'; // far too tall to push himself along by hand
const v = () => new T.Vector3(), near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const FITS = 1.45; // Mayday's size indoors: his model is 2.22 metres tall and the lobby is 3.4
export const SHIFTED = 1.8;
export const POOLGUARD = 1.5; // how big the lifeguard is when a player is him // how big the shifter is outdoors in dreamcore's valley, like the one who lives there
export const PACE = 1.2; // how much faster you run as a monster
const FUR = { stoker: ['#1b1715', '#5a5148'], skull: ['#4b4954', '#77737e'], flesh: ['#6e2a2c', '#d8d0bf'], siren: ['#3a2f28', '#6d7a66'], guard: ['#2a6b6e', '#d6e8e2'], barker: ['#2a1020', '#8a1026'], yeti: ['#dfe9f2', '#39465c'], nobody: ['#b9bcc4', '#2a1c3c'], undertow: ['#0f3a4c', '#c9b48c'] }; // the monkey underneath
export const NAMES = { stoker: 'the Stoker', skull: 'the skull monster', flesh: 'the flesh monkey', siren: 'Mayday', guard: 'the lifeguard', barker: 'the Barker', yeti: 'Rime', nobody: 'Major Nobody', undertow: 'Undertow' };
export const REAL = ['skull', 'siren', 'flesh', 'guard', 'barker', 'yeti', 'nobody', 'undertow']; // the ones whose body you have in VR

// kinds: { stoker, skull, siren }, each as buildHunter makes them
export function createSkins({ kinds, scene, sound, los, calm, floor }) {
  const real = (id, kind) => REAL.includes(kind) || !!kind && S.embody(id), stands = (id, kind) => HUGE(kind) || S.embody(id); // embody(id): the monster of a round (rounds.js). It is really you in VR, whichever one it is, and it stands up and walks with the thumbstick
  const bodies = new Map(), tmp = v(), tmp2 = v(), eyes = v(), q = new T.Quaternion(), S = { on: '', rev: 1, roar: 0, size: 1, big: 1, tips: [null, null], roof: () => 1e9, rides: () => false, takes: new Map(), embody: () => false }; // big: how big you are, roof(x, z, y): the height of the ceiling above a spot, rides(id): sits in the truck, takes: what each monster reaches for now (plush.js), on: which monster you are, or ''
  const place = p => inSector(p.x, p.z) || inHollow(p.x, p.z) || inPines(p.x, p.z) || inCarnival(p.x, p.z) || inFrost(p.x, p.z) || inDesert(p.x, p.z) || inFalls(p.x, p.z) || inSea(p.x, p.z) || inWaste(p.x, p.z) || inMoon(p.x, p.z) ? 'sector' : 'sfx';
  const low = p => WAYS.some(([ax, a, b, q, t, h]) => h < 2.5 && (ax === 'x' ? p.x > a - .4 && p.x < b + .4 && Math.abs(p.z - q - t / 2) < 1 : p.z > a - .4 && p.z < b + .4 && Math.abs(p.x - q - t / 2) < 1)) || p.x > -13.7 && p.x < -11.5 && p.z > 31.2;
  function get(id, kind) {
    if (!kinds[kind]) return null; // a monster whose level failed to build: being it does nothing
    let b = bodies.get(id); if (b?.kind === kind) return b; if (b) drop(id); b = kinds[kind].body(scene); b.kind = kind; b.id = id; bodies.set(id, b); b.rev = 0; b.roar = 0; b.hold = 0; b.M.want.calm = calm; b.breath = 2;
    b.M.onStep = (p, speed, arm) => sound.play('monster_step', { at: [p.x, p.y, p.z], vol: (arm ? .3 : .5) + Math.min(.35, speed * .08), rate: (arm ? 1.12 : 1) * (1 - .28 * Math.min(1, (b.M.size - 1) / 2.3)), to: place(p), ref: 3 * b.M.size }); return b;
  }
  function drop(id) { const b = bodies.get(id); if (b) { bodies.delete(id); b.free(); } }
  // The skull monster on a player in a headset. The monkey under it already follows their head and hands, so the monster takes both from there
  function wear(b, monkey, me) {
    const { M } = b, head = monkey.bones.head; head.getWorldQuaternion(q); head.getWorldPosition(eyes); const yaw = monkey.root.rotation.y; eyes.x += Math.sin(yaw) * .13; eyes.z += Math.cos(yaw) * .13; eyes.y += .722 - monkey.restPos.head.y;
    M.wear({ eyes, turn: q, yaw, floor: floor(eyes.x, eyes.z, eyes.y - (stands(b.id, b.kind) ? .95 * M.size : .15)), arms: monkey.arms, size: me ? S.size : 1 }); b.inside = me;
  }
  // How big Mayday is here. In a duct that is too low even on all fours he squeezes himself through
  function sizeOf(id, p, y, kind) { if (S.rides(id)) return 1; if (kind === 'guard') { const h = S.roof(p.x, p.z, y) - y; return h / 1.36 < POOLGUARD ? Math.max(.9, Math.floor(h / 1.36 * 20) / 20) : POOLGUARD; } if (kind === 'flesh') { if (inTown(p.x, p.z) && !houseAt(p.x, p.z, .5)) return SHIFTED; } else if (inForest(p.x, p.z)) return GIANT; const h = S.roof(p.x, p.z, y) - y; return h / 1.36 < FITS ? Math.max(.7, Math.floor(h / 1.36 * 20) / 20) : FITS; }
  // Undertow, the owner's own, is as big as there is room for: a giant under the open sky anywhere. It grows slowly, and gets smaller in time to walk through a door
  function deepOf(b, p, y, dt) {
    let h = 1e9; for (let i = 0; i < 9; i++) { const u = i * Math.PI / 4, r = i ? 2.2 : 0; h = Math.min(h, S.roof(p.x + Math.cos(u) * r, p.z + Math.sin(u) * r, y) - y); } const to = h > 2.4 * GIANT ? GIANT : h / 1.36 < FITS ? Math.max(.7, Math.floor(h / 1.36 * 20) / 20) : Math.max(FITS, h / 2.45);
    if (b.deep === undefined) b.deep = Math.min(to, FITS); if (to < b.deep) { b.deep = Math.max(to, b.deep - dt * 9); b.still = 0; } else if ((b.still = (b.still ?? 1) + dt) > 1) b.deep = Math.min(to, b.deep + dt * 1.3); return b.deep;
  }
  // How far he has to bend to fit under the ceiling here and a step ahead: [low, four, sniff]
  function bend(k, p, y, yaw) { let h = 1e9; for (const d of [0, .28 * k, .5 * k]) h = Math.min(h, S.roof(p.x + Math.sin(yaw) * d, p.z + Math.cos(yaw) * d, y) - y); h = h / k - .04; return h > 2.2 ? [0, 0, 0] : h > 1.52 ? [T.MathUtils.clamp((2.2 - h) * 3.3, .4, 2.2), 0, 0] : [1, 1, h < 1.62 ? T.MathUtils.clamp((1.66 - h) * 1.7, 0, .7) : 0]; }
  // The claw of its pointer finger, measured from the wrist, so that it presses exactly where you see it
  const basis = new T.Matrix4(), bx = v(), by = v(), bz = v(), turned = a => { bx.copy(a.dir).normalize(); by.copy(a.nor).addScaledVector(bx, -a.nor.dot(bx)).normalize(); bz.crossVectors(bx, by); return basis.makeBasis(bx, by, bz).setPosition(a.target); };
  function tip(arm, a, out) { const t = S.tips[arm]; if (real('me', S.on) && t) out.copy(t).applyMatrix4(turned(a)); return out; }

  // kind: which monster. monkey: whose body it is. look: where they look. prey: monkeys it can reach for. show: whether it is drawn
  function pose(id, dt, { kind, monkey, yaw, look, mouth, rev, show, ear, prey }) {
    if (!kinds[kind]) return; // a monster whose level failed to build
    const fresh = bodies.get(id)?.kind !== kind, b = get(id, kind), { M } = b, worn = real(id, kind) && !!monkey.arms[0].curls, w = M.want, p = monkey.root.position, siren = HUGE(kind), tall = siren || (kind === 'flesh' || kind === 'guard') && !worn, ground = floor(p.x, p.z, stands(id, kind) && worn ? p.y + .6 - .95 * M.size : p.y + .2), full = kind === 'undertow' ? deepOf(b, p, ground, dt) : tall ? sizeOf(id, p, ground, kind) : 1; if (fresh && kind === 'flesh') { b.puff = 1; b.grow = 0; } b.grow = Math.min(1, (b.grow ?? 1) + dt / .7); b.puff = Math.max(0, (b.puff || 0) - dt / 1.4); const big = b.grow < 1 ? full * (.55 + .45 * b.grow * (2 - b.grow)) : full; /* the shifter grows out of the monkey */ if (id === 'me') S.big = big; if (M.size !== big) { if (Math.abs(M.size - big) > 1 && kind !== 'flesh') b.roar = 0; M.size = big; } if (fresh) { b.rev = kind === 'flesh' && rev > 1 ? 0 : rev; M.place(p.x, floor(p.x, p.z, p.y + .1), p.z, yaw); } if (rev !== b.rev) { b.rev = rev; b.roar = 1.3; sound.play(kind === 'siren' ? 'wail' : 'monster_roar', { at: [p.x, p.y + 1.6 * big, p.z], vol: .75, rate: kind === 'undertow' ? .62 : 1, to: place(p), ref: 4 * big }); }
    b.roar = Math.max(0, b.roar - dt); b.hold = Math.max(0, b.hold - dt); const got = prey.find(q => q.held && near(q.pos, p) < (big > 2 ? 6 : 2.6 * big)), take = S.takes.get(id); if (take) { b.hold = .15; w.grab.copy(take); } else if (got) { b.hold = .3; w.grab.copy(got.pos); w.grab.y += .5; }
    M.floor = real(id, kind) ? floor : null; const under = ground; if (worn) wear(b, monkey, id === 'me'); else { M.wear(null); b.inside = false; M.pos.set(p.x, under + Math.max(0, p.y - under - .5), p.z); M.yaw = yaw; } // a monkey's middle is half a metre up, or lower in VR
    const fast = M.speed > 3.7, crawl = kind === 'skull'; if (!worn) w.four = crawl ? b.roar > .3 || b.hold > 0 ? .3 : 1 : fast ? 1 : 0; w.low = kind === 'stoker' && low(p) ? 1 : 0; if (tall && !worn) { const [low, four, nose] = bend(big, p, under, yaw); w.four = kind === 'flesh' ? Math.max(four, fast ? 1 : b.roar > .3 ? 0 : .12) : four; w.low = low; const down = b.hold > 0 && big > 2 ? 1 - Math.min(1, Math.max(0, (w.grab.y - under - .8) / 2.5)) : 0; w.sniff = Math.max(nose, down); w.low = Math.max(w.low, down); } w.jaw = Math.max(.08, mouth, b.roar > .2 ? 1 : 0, fast ? .4 : 0, b.hold > 0 ? .9 : 0); w.reach = b.hold > 0 ? 1 : 0; w.heat = b.roar > 0 || b.hold > 0 ? 1.35 : fast ? 1.15 : .75; w.look = b.hold > 0 ? w.grab : look;
    M.root.visible = show; if (!worn) M.hide(false); M.update(Math.min(dt, .05)); if (worn && id === 'me') { monkey.arms.forEach((a, i) => { S.tips[i] = M.tip(i, S.tips[i] ?? v()).applyMatrix4(turned(a).invert()); }); M.hide(true); } kinds[kind].dress(kinds[kind], b, dt, ear, los); b.breath -= dt; if (b.breath < 0) { b.breath = 3.6 + Math.random() * 2; if (show || id === 'me') sound.play(kind === 'siren' ? 'crackle' : 'monster_breath', { at: M.spot('head', tmp).toArray(), vol: id === 'me' && worn ? .16 : .3, to: place(p), ref: 2 * big }); }
  }
  return { S, bodies, add(kind, H) { kinds[kind] = H; }, can: kind => !!kinds[kind], pose, drop, tip, fur: k => FUR[k], real, stands, roar() { if (S.on && !S.roar) { S.rev = S.rev % 1e6 + 1; S.roar = 2.5; } }, keep(ids) { for (const id of bodies.keys()) if (!ids.has(id)) drop(id); } };
}
