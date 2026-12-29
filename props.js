// Things you hold in your right hand that are only for show: the revolver, the M4A1, the sparkler and the party popper. They make light, smoke, sound
// and confetti, and nothing else: no bullet flies, nobody is hit, and no monster notices. That is why everybody who owns one may use it, unlike the pistol (pistol.js).
// It is shared as oy (net.js): [how often you used it, 1 for the trigger or 2 for the trick]. Every copy of the game plays the effect at the hand it sees.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from './device.js';

const { smoothstep, clamp } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2;
export const PROPS = { // rest: seconds between two uses, trick: seconds the trick takes, words: for the buttons on the page
  revolver: { rest: .42, trick: 1.1, words: ['Shoot (F)', 'Spin (R)'], muzzle: [.285, .078, 0] },
  m4a1: { rest: .5, trick: 1.5, words: ['Fire (F)', 'Reload (R)'], muzzle: [.47, .062, 0] },
  sparkler: { rest: 1.2, trick: 0, words: ['Burst (F)'], muzzle: [.33, 0, 0] },
  popper: { rest: 1.4, trick: 0, words: ['Pop (F)'], muzzle: [.16, .0, 0] },
};
const still = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;

// ---- the models. Each points along x, y is up, and the hand is round the grip at the middle
let glow; const glowing = () => glow ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#ffff'); r.addColorStop(.3, '#fff9'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const kits = new Map(); let M; const mats = () => M ??= Object.fromEntries(Object.entries({ steel: [0xb9c1c8, .28, .55], dark: [0x3a3f45, .5, .3], black: [0x1f2124, .7, .05], wood: [0x7a4320, .5, 0], brass: [0xe0ae48, .3, .6], gold: [0xffc21f, .35, .3], red: [0xe8325f, .5, 0], cream: [0xfff4dc, .7, 0], blue: [0x2f8fe8, .5, 0], tan: [0x6a6552, .8, 0] }).map(([k, [color, roughness, metalness]]) => [k, new T.MeshStandardMaterial({ color, roughness, metalness })]).concat([['hot', new T.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false })], ['lens', new T.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false })]]));
const cut = (pts, wide, r = .003) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: wide - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 2 }).translate(0, 0, r - wide / 2); };
const box = (w, h, d, x, y, z = 0, turn = 0) => new T.BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z), tube = (r, l, x, y, z = 0, r2 = r, n = 20) => new T.CylinderGeometry(r2, r, l, n).rotateZ(-PI / 2).translate(x, y, z), hoop = (r, t, x, y, arc = TAU, from = 0) => new T.TorusGeometry(r, t, 8, 24, arc).rotateZ(from).translate(x, y, 0);
const MAKE = {
  revolver: () => ({
    body: { steel: [tube(.0125, .15, .205, .078), tube(.0075, .115, .19, .056), cut([[-.03, .03], [.13, .03], [.13, .096], [.02, .1], [-.012, .088], [-.036, .055]], .024), hoop(.026, .0035, .055, .014, PI * 1.05, PI * .98)], dark: [box(.012, .012, .004, .268, .095), box(.012, .008, .008, -.004, .1), cut([[.05, .03], [.057, .03], [.06, .006], [.053, .004]], .006, .001), tube(.0065, .002, .2805, .078)], wood: [cut([[-.03, .056], [.018, .036], [.004, .004], [-.012, -.03], [-.022, -.066], [-.058, -.066], [-.062, -.05], [-.044, -.01], [-.044, .03]], .03, .007)], brass: [tube(.004, .034, -.018, .01, 0).rotateY(PI / 2).translate(-.018, 0, -.018), box(.036, .004, .031, -.04, -.0665)] },
    drum: { steel: [tube(.028, .058, 0, 0, 0, .028, 24)], black: Array.from({ length: 6 }, (_, i) => tube(.0065, .002, .0292, Math.cos(i / 6 * TAU) * .0175, Math.sin(i / 6 * TAU) * .0175)), brass: Array.from({ length: 6 }, (_, i) => tube(.0072, .003, -.0295, Math.cos(i / 6 * TAU) * .0175, Math.sin(i / 6 * TAU) * .0175)), dark: Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * TAU; return tube(.0055, .036, .012, Math.cos(a) * .0265, Math.sin(a) * .0265); }) },
    hammer: { dark: [cut([[-.004, -.004], [.008, -.004], [.004, .02], [-.018, .03], [-.02, .024], [-.006, .014]], .008, .0015)] },
  }),
  m4a1: () => ({
    body: { black: [cut([[-.075, .03], [.115, .03], [.115, .082], [-.075, .082]], .034), box(.32, .008, .022, .09, .0865), ...Array.from({ length: 13 }, (_, i) => box(.01, .006, .024, -.05 + i * .024, .0925)), cut([[-.002, .032], [.026, .032], [.01, -.052], [-.03, -.05]], .028, .005), cut([[-.225, .028], [-.225, .078], [-.19, .078], [-.165, .068], [-.165, .05], [-.2, .012], [-.225, .004]], .03, .004), hoop(.024, .003, .05, .022, PI, PI)], dark: [tube(.0125, .1, -.125, .062), cut([[.115, .036], [.29, .04], [.29, .084], [.115, .084]], .044, .008), ...Array.from({ length: 6 }, (_, i) => box(.014, .009, .046, .14 + i * .026, .06)), tube(.0085, .15, .36, .062), tube(.0125, .034, .447, .062), tube(.0035, .002, .4645, .062), cut([[.318, .066], [.336, .066], [.33, .108], [.324, .108]], .01, .001), box(.004, .02, .004, .055, .02), box(.03, .01, .012, -.076, .088)], steel: [box(.05, .014, .002, .03, .068, .0175), box(.006, .006, .003, -.03, .045, .018)], tan: [cut([[-.02, .096], [.05, .096], [.05, .102], [-.02, .102]], .02, .001), tube(.019, .062, .015, .122)], lens: [tube(.0145, .002, -.0168, .122), tube(.0145, .002, .0468, .122)] },
    clip: { dark: [cut([[.062, .036], [.102, .036], [.108, -.03], [.118, -.078], [.08, -.086], [.068, -.03]], .022, .003)], brass: [tube(.004, .03, .084, .04)] },
  }),
  sparkler: () => ({ body: { steel: [tube(.0028, .2, .02, 0, 0, .0028, 8)], dark: [tube(.0055, .2, .22, 0, 0, .0055, 8)], red: [tube(.008, .07, -.03, 0, 0, .008, 10)], hot: [new T.SphereGeometry(.011, 10, 8).translate(.325, 0, 0)] } }),
  popper: () => ({ body: { red: [tube(.016, .13, .075, 0, 0, .046, 28)], gold: [new T.TorusGeometry(.046, .005, 8, 28).rotateY(PI / 2).translate(.14, 0, 0), tube(.0175, .014, .014, 0), ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU, x = .04 + i % 3 * .032, r = .016 + (x - .01) / .13 * .03; return new T.SphereGeometry(.0065, 8, 6).translate(x, Math.cos(a) * r, Math.sin(a) * r); })], cream: [tube(.014, .05, -.015, 0, 0, .015)], blue: [new T.SphereGeometry(.042, 18, 8).scale(.3, 1, 1).translate(.137, 0, 0)], steel: [tube(.0015, .06, -.065, -.004, 0, .0015, 6), new T.TorusGeometry(.011, .002, 6, 14).translate(-.105, -.004, 0)] } }),
};
function kit(kind) { if (!kits.has(kind)) kits.set(kind, Object.fromEntries(Object.entries(MAKE[kind]()).map(([part, by]) => [part, Object.entries(by).map(([m, list]) => [mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; })), mats()[m]])]))); return kits.get(kind); }

// One of them, for one monkey. cosmetics.js hangs it on the right hand, and tick is called with the monkey's face
export function createProp(kind) {
  const root = new T.Group(), turn = new T.Group(), parts = {}, K = PROPS[kind]; root.add(turn); for (const [k, list] of Object.entries(kit(kind))) { const g = parts[k] = new T.Group(); for (const [geo, m] of list) { const o = new T.Mesh(geo, m); o.castShadow = true; g.add(o); } turn.add(g); }
  const flash = new T.Sprite(new T.SpriteMaterial({ map: glowing(), color: 0xffc46a, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending })); flash.position.set(...K.muzzle); flash.visible = false; turn.add(flash);
  const S = { kick: 0, shots: 0, trick: 0, burst: 0, hot: Math.random() * 9, drum: 0, drumTo: 0 }, pivot = v(.05, .018, 0); if (parts.drum) parts.drum.position.set(.072, .067, 0); if (parts.hammer) parts.hammer.position.set(-.022, .08, 0);
  const KICK = kind === 'revolver' ? .34 : .11;
  const api = { kind, root, S, muzzle: v(...K.muzzle), turn, onShot: null, // onShot: told about each flash, for the smoke and the sound
    use(trick) { if (trick) { if (K.trick) S.trick = K.trick; return; } S.trick = 0; if (kind === 'm4a1') S.shots = 3; else S.shots = 1; S.kick = 0; },
    tick(dt) {
      if (S.kick > 0) S.kick = Math.max(0, S.kick - dt); if (S.shots && S.kick <= 0) { S.shots--; S.kick = KICK; S.drumTo += TAU / 6; if (kind === 'sparkler') S.burst = 1; api.onShot?.(); } S.burst = Math.max(0, S.burst - dt / 1.1); S.trick = Math.max(0, S.trick - dt); S.hot += dt;
      const u = 1 - S.kick / KICK, gun = kind === 'revolver' || kind === 'm4a1', j = S.kick > 0 && gun ? u < .18 ? smoothstep(u, 0, .18) : (1 - smoothstep(u, .18, 1)) ** 1.4 : 0, w = K.trick ? 1 - S.trick / K.trick : 1; turn.position.set(0, 0, 0); turn.rotation.set(0, 0, 0);
      if (kind === 'revolver') { // the trick: round and round the finger, like in a western
        const a = S.trick > 0 ? smoothstep(w, 0, 1) * TAU * 3 : 0, z = .36 * j + a; turn.rotation.z = z; turn.position.copy(pivot).sub(b.copy(pivot).applyAxisAngle(Z, z)); S.drum += (S.drumTo + (S.trick > 0 ? w * TAU * 2 : 0) - S.drum) * Math.min(1, dt * 22); parts.drum.rotation.x = S.drum; parts.hammer.rotation.z = S.kick > 0 ? .9 * smoothstep(u, .35, .8) * (1 - smoothstep(u, .9, 1)) : 0;
      } else if (kind === 'm4a1') { turn.rotation.z = .05 * j + (S.trick > 0 ? .35 * smoothstep(w, 0, .2) * (1 - smoothstep(w, .8, 1)) : 0); turn.position.x = -.018 * j; const out = S.trick > 0 ? w < .5 ? smoothstep(w, .15, .35) : 1 - smoothstep(w, .5, .7) : 0; parts.clip.position.y = -.2 * out; parts.clip.visible = out < .96; }
      else if (kind === 'popper') turn.position.x = S.kick > 0 ? -.03 * (1 - u) : 0;
      if (kind === 'sparkler') { flash.visible = true; flash.scale.setScalar(.1 + (still ? 0 : .012 * Math.sin(S.hot * 9)) + .12 * S.burst); flash.material.opacity = .75; } else { flash.visible = S.kick > KICK * .5 && kind !== 'popper'; flash.scale.setScalar(kind === 'm4a1' ? .13 : .1 + .16 * u); flash.material.opacity = (still ? .25 : .6) * smoothstep(S.kick / KICK, .5, 1); }
    },
    free() { flash.material.dispose(); },
  }; return api;
}
const Z = v(0, 0, 1), b = v();

// ---- the smoke, the sparks and the confetti of everybody, and your own trigger
const BITS = LITE ? 120 : 260, PUFFS = 14, COLORS = [0xff4f8b, 0xffd21f, 0x35b6ff, 0x5fd35a, 0xb06cff, 0xffffff];
export function createProps({ scene, sound, calm }) {
  const S = { rev: 0, how: 0, rest: 0 }, seen = new Map(), at = v(), way = v(), q = new T.Quaternion(), m4 = new T.Matrix4(), size = v(), col = new T.Color();
  const bits = Array.from({ length: BITS }, () => ({ t: 1, life: 0, p: v(), w: v(), spin: v(), s: 0, drop: 0 })), sheet = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), BITS); sheet.frustumCulled = false; sheet.count = 0; sheet.visible = false; sheet.setColorAt(0, col); scene.add(sheet); let next = 0, busy = 0;
  const puffs = Array.from({ length: PUFFS }, () => { const o = new T.Sprite(new T.SpriteMaterial({ map: glowing(), color: 0xd9d6d0, transparent: true, depthWrite: false })); o.visible = false; scene.add(o); return { o, t: 9, way: v() }; });
  function bit(p, w, s, life, color, drop, drag = 1.6) { const i = next, o = bits[i]; next = (next + 1) % BITS; o.t = 0; o.life = life; o.p.copy(p); o.w.copy(w); o.s = s; o.drop = drop; o.drag = drag; o.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7); sheet.setColorAt(i, col.set(color)); sheet.instanceColor.needsUpdate = true; busy = 5; }
  const rnd = k => (Math.random() * 2 - 1) * k;
  function smoke(n, p, w) { for (let i = 0; i < n; i++) { const o = puffs.reduce((x, y) => x.t > y.t ? x : y); o.t = -i * .04; o.o.position.copy(p); o.way.copy(w).multiplyScalar(.5 + i * .35).add(b.set(rnd(.1), .25 + rnd(.1), rnd(.1))); } }
  function shot(prop, own) { // what one use looks and sounds like, at the hand that did it
    prop.turn.updateWorldMatrix(true, false); at.copy(prop.muzzle).applyMatrix4(prop.turn.matrixWorld); way.set(1, 0, 0).transformDirection(prop.turn.matrixWorld); const k = prop.kind, vol = own ? .5 : .42, pos = at.toArray();
    if (k === 'revolver') { sound.play('shot', { at: pos, vol, rate: .82 }); smoke(3, at, way); for (let i = 0; i < 9; i++) bit(at, b.copy(way).multiplyScalar(2.6 + Math.random() * 2).add(size.set(rnd(.7), rnd(.7), rnd(.7))), .012, .28, i % 2 ? 0xffd27a : 0xfff0c0, 2); }
    else if (k === 'm4a1') { sound.play('shot', { at: pos, vol: vol * .7, rate: 1.25 }); smoke(1, at, way); for (let i = 0; i < 4; i++) bit(at, b.copy(way).multiplyScalar(3 + Math.random() * 2).add(size.set(rnd(.5), rnd(.5), rnd(.5))), .01, .2, 0xffd27a, 2); size.set(.02, .08, .02).applyMatrix4(prop.turn.matrixWorld); bit(size, b.set(0, .2, 1).transformDirection(prop.turn.matrixWorld).multiplyScalar(1.4).setY(1.3), .02, .8, 0xe0ae48, 9, .2); }
    else if (k === 'popper') { sound.play('pop', { at: pos, vol: vol * 1.3 }); smoke(2, at, way); for (let i = 0; i < (LITE ? 34 : 60); i++) bit(at, b.copy(way).multiplyScalar(2.2 + Math.random() * 4).add(size.set(rnd(1.5), rnd(1.5) + .8, rnd(1.5))), .026 + Math.random() * .016, 2.2 + Math.random() * 1.4, COLORS[i % 6], 2.2, 2.6); }
    else { sound.play('poof', { at: pos, vol: vol * .6, rate: 1.5 }); for (let i = 0; i < (LITE ? 24 : 44); i++) bit(at, b.set(rnd(1), rnd(1), rnd(1)).normalize().multiplyScalar(1 + Math.random() * 2), .012, .5 + Math.random() * .5, i % 3 ? 0xffd97a : 0xffffff, 2.2, 2.4); }
  }
  const held = m => m?.worn?.live.find(o => o.kind), hook = (o, own) => { o.onShot ??= () => shot(o, own); };
  function sparks(o, dt) { o.S.spit = (o.S.spit ?? 0) - dt; if (o.S.spit > 0 || !o.root.visible) return; o.S.spit = LITE ? .09 : .045; o.turn.updateWorldMatrix(true, false); at.copy(o.muzzle).applyMatrix4(o.turn.matrixWorld); bit(at, b.set(rnd(1), rnd(1), rnd(1)).normalize().multiplyScalar(.5 + Math.random() * .7), .009, .22 + Math.random() * .22, Math.random() < .5 ? 0xffd97a : 0xffffff, 1.5, 1); }
  const api = {
    S, bits, sheet, held, get kind() { return api.mine?.kind ?? ''; }, mine: null, hidden: false,
    get ready() { return !!api.mine && !api.hidden; }, words: () => api.ready ? PROPS[api.mine.kind].words : null,
    use(trick = false) { const o = api.mine; if (!api.ready || S.rest > 0 || trick && !PROPS[o.kind].trick) return false; S.rest = trick ? PROPS[o.kind].trick : PROPS[o.kind].rest; S.rev = S.rev % 1e6 + 1; S.how = trick ? 2 : 1; hook(o, true); o.use(trick); if (trick) sound.play(o.kind === 'm4a1' ? 'reload' : 'slide', { vol: .35, rate: o.kind === 'm4a1' ? 1 : 1.6 }); return true; },
    share: () => api.ready ? [S.rev, S.how] : null, // nothing at all while it is put away, so that the others do not see it either
    // hidden: your hand is busy with something else
    update(dt, { me, others, hidden, eye }) {
      S.rest = Math.max(0, S.rest - dt); api.mine = held(me) ?? null; api.hidden = hidden; if (api.mine) { api.mine.root.visible = !hidden; if (api.mine.kind === 'sparkler' && !hidden) sparks(api.mine, dt); }
      for (const [id, o] of others) {
        const p = held(o.monkey); if (!p) { seen.delete(id); continue; } const n = o.last?.oy, ok = Array.isArray(n) && Number.isInteger(n[0]) && (n[1] === 1 || n[1] === 2 || n[1] === 0); p.root.visible = ok && !o.hidden; if (!ok || o.hidden) continue; const near = o.monkey.root.visible && o.monkey.root.position.distanceTo(eye) < 30; if (near && p.kind === 'sparkler') sparks(p, dt);
        const s = seen.get(id) ?? seen.set(id, { rev: n[0], at: -1e9 }).get(id); if (n[0] === s.rev) continue; s.rev = n[0]; const now = performance.now(); if (!near || !n[1] || now - s.at < PROPS[p.kind].rest * 700) continue; s.at = now; hook(p, false); p.use(n[1] === 2); // however fast somebody sends it, it plays at the pace of the game
      }
      for (const id of seen.keys()) if (!others.has(id)) seen.delete(id);
      if (busy > 0) { busy -= dt; sheet.visible = true; sheet.count = BITS; for (let i = 0; i < BITS; i++) { const o = bits[i]; if (o.t >= o.life) { m4.makeScale(0, 0, 0); } else { o.t += dt; const k = Math.exp(-dt * o.drag); o.w.multiplyScalar(k); o.w.y -= o.drop * dt; o.p.addScaledVector(o.w, dt); const e = o.s * (1 - smoothstep(o.t / o.life, .65, 1)); q.setFromEuler(E.set(o.spin.x * o.t, o.spin.y * o.t, o.spin.z * o.t)); m4.compose(o.p, q, size.set(e, e, e)); } sheet.setMatrixAt(i, m4); } sheet.instanceMatrix.needsUpdate = true; } else sheet.visible = false;
      for (const o of puffs) { o.t += dt; const on = o.t > 0 && o.t < .9; o.o.visible = on; if (!on) continue; o.o.position.addScaledVector(o.way, dt); o.way.multiplyScalar(Math.exp(-dt * 2)); o.o.scale.setScalar(.06 + .3 * o.t); o.o.material.opacity = (calm ? .2 : .34) * (1 - smoothstep(o.t, .1, .9)); }
    },
    // on a computer: the arm holds it out in front
    pose(m, P, fwd, side) {
      if (!api.ready) return; const k = api.mine.kind, up = k === 'sparkler' ? 1.1 : k === 'popper' ? .75 : .02, j = api.mine.S.kick > 0 && k !== 'sparkler' ? .05 : 0; m.dir.copy(fwd); m.dir.y += up; m.dir.normalize(); m.nor.copy(side).multiplyScalar(-m.sx); m.target.copy(P.pos).addScaledVector(side, m.sx * .22).addScaledVector(fwd, .38 - j); m.target.y += P.h + .4 + j * .5; m.curl = 1;
    },
  }; return api;
}
const E = new T.Euler();
