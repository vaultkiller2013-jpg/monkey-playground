// The tractors: the red one of the admin cosmetics, and the green one with a roof for beta testers. createTractor() is how it looks: it hangs on the monkey that wears it and shows
// while that monkey is riding (monkey.ride). createRide() is your own: getting on and off, the pedals, the horn and the engine.
// How it bumps into things is in move() in game.js, and vr.js puts you on the seat in a headset.
import * as T from 'three';
import { kit } from './cosmetics.js';
import { JET } from './jet.js';
import { K } from './materials.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2, { clamp, lerp } = T.MathUtils, calm = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
export const SEAT = { y: .53, z: -.25 }, GIRTH = .46, TALL = 1.55, ROOFED = 1.8; // where a monkey sits, measured from the ground in the middle, and how much room the tractor takes, without a roof and with one
const WHEEL = { at: v(0, .855, .12), tilt: .85, r: .125 }; // the steering wheel
const BACK = { r: .36, w: .17, x: .4, z: -.32 }, FRONT = { r: .215, w: .11, x: .33, z: .5 };
const CREAM = 0xf7e6bd, IRON = 0x33363c, TYRE = 0x1b1a1c, RIM = 0xffc21f, CHROME = 0xd4dae0, PAINTS = { red: { PAINT: 0xc9281e, DARK: 0x8e1710 }, beta: { PAINT: 0x2fa043, DARK: 0x17602a, roof: true } };

const shapes = {}; // made once for each paint and shared by every tractor
function make(paint) {
  if (shapes[paint]) return shapes[paint]; const { PAINT, DARK, roof } = PAINTS[paint], all = {}, piece = (name, f) => { const k = kit(K.paint); f(k); all[name] = k.done(); };
  piece('body', k => {
    k.box(.2, .17, .95, 0, .335, .06, IRON); k.box(.27, .2, .36, 0, .35, -.3, IRON); k.cyl(.05, .05, .72, 0, BACK.r, BACK.z, IRON, 's', [0, 0, PI / 2], 16); k.box(.5, .05, .06, 0, FRONT.r + .03, FRONT.z, IRON); k.box(.08, .1, .12, 0, .28, FRONT.z, IRON); // frame and axles
    k.both(s => { k.cyl(.028, .028, .14, s * .255, FRONT.r + .03, FRONT.z, CHROME, 's', [], 12); });
    // the hood: a round top on straight sides, with cream stripes, vents and a grille
    const hood = new T.Shape(); hood.moveTo(-.155, 0); hood.lineTo(-.155, .2); hood.quadraticCurveTo(-.15, .3, -.06, .315); hood.lineTo(.06, .315); hood.quadraticCurveTo(.15, .3, .155, .2); hood.lineTo(.155, 0); k.add(k.put(new T.ExtrudeGeometry(hood, { depth: .54, bevelEnabled: true, bevelSize: .016, bevelThickness: .02, bevelSegments: 3, curveSegments: 10 }), 0, .43, .2), PAINT, 's');
    k.both(s => { k.box(.008, .034, .5, s * .173, .6, .47, CREAM, 's'); for (let i = 0; i < 6; i++) k.box(.01, .085, .016, s * .171, .515, .34 + i * .045, INKY, 'm', [.35, 0, 0]); k.box(.035, .04, .5, s * .13, .425, .45, DARK); });
    k.box(.25, .22, .02, 0, .565, .765, IRON); for (let i = 0; i < 7; i++) k.box(.012, .2, .018, -.09 + i * .03, .565, .776, CHROME, 's'); k.add(k.put(new T.TorusGeometry(.13, .014, 8, 4, TAU).rotateZ(PI / 4).scale(1.32, 1.22, 1), 0, .565, .776), CHROME, 's');
    k.both(s => { k.bar([s * .16, .62, .7], [s * .215, .645, .715], .011, IRON); k.cyl(.052, .036, .07, s * .225, .66, .73, PAINT, 's', [PI / 2, 0, 0], 22); k.add(k.put(new T.TorusGeometry(.05, .008, 8, 24), s * .225, .66, .767), CHROME, 's'); k.ball(.044, .044, .016, s * .225, .66, .766, 0xfff3c4, 'g'); });
    // exhaust pipe with a flap, air cleaner, fuel cap
    k.cyl(.022, .022, .26, .085, .84, .48, CHROME, 's', [], 16); k.cyl(.034, .034, .14, .085, .86, .48, IRON, 's', [], 18); k.cyl(.02, .02, .06, .085, .985, .474, CHROME, 's', [-.25, 0, 0], 14); k.cyl(.027, .027, .006, .085, 1.018, .452, CHROME, 's', [.5, 0, 0], 14); k.cyl(.018, .018, .1, -.085, .78, .38, IRON, 's', [], 12); k.ball(.034, .026, .034, -.085, .84, .38, IRON, 's'); k.cyl(.026, .026, .02, 0, .755, .27, CHROME, 's', [], 16);
    { const g = new T.TorusGeometry(.055, .015, 8, 14, 2.1); k.add(k.put(g, 0, .79, .68, [0, PI / 2, PI + .5]), RIM, 's'); k.cyl(.007, .007, .05, 0, .755, .68, CHROME, 's', [], 8); } // a golden banana on the hood
    // dashboard and steering column
    k.box(.27, .16, .035, 0, .7, .185, DARK, 's', [-.3, 0, 0]); for (const [x, c] of [[-.07, CREAM], [0, CREAM], [.07, CREAM]]) { k.cyl(.026, .026, .012, x, .735, .158, CHROME, 's', [PI / 2 - .3, 0, 0], 18); k.cyl(.021, .021, .014, x, .736, .156, c, 'm', [PI / 2 - .3, 0, 0], 18); k.box(.003, .016, .003, x + .004, .739, .147, PAINT, 'm', [-.3, 0, .6]); } k.bar([0, .66, .25], WHEEL.at.toArray(), .014, IRON, 's', 12);
    // floor boards, pedals, gear stick
    k.both(s => { k.box(.17, .022, .4, s * .19, .3, .04, DARK); for (let i = 0; i < 5; i++) k.box(.15, .008, .012, s * .19, .314, -.11 + i * .07, IRON); k.box(.05, .012, .06, s * .15, .37, .17, CHROME, 's', [-.7, 0, 0]); k.bar([s * .15, .31, .2], [s * .15, .365, .175], .008, IRON); }); k.bar([.1, .4, .02], [.125, .56, .06], .008, CHROME, 's'); k.ball(.02, .02, .02, .125, .57, .062, INKY, 's', [], 14);
    // the seat: a dished pan on a spring, with a low back
    k.spin([[0, 0], [.1, .004], [.15, .03], [.162, .04], [.155, .052], [.1, .022], [0, .016]], 0, SEAT.y - .02, SEAT.z, CREAM, 's'); k.sheet((u, t) => { const a = u * 1.15; return [Math.sin(a) * (.158 + .012 * t), SEAT.y + .02 + t * .13, SEAT.z - Math.cos(a) * (.15 + .025 * t)]; }, CREAM, 0xd9c08c, 16, 4); for (let i = 0; i < 4; i++) k.ring(.04, .009, 0, .455 + i * .017, SEAT.z, CHROME, 's');
    // fenders over the back wheels, with lamps
    k.both(s => { const R = BACK.r + .05, n = 14, a0 = -.35, a1 = 2.5, at = (i, r) => { const a = lerp(a0, a1, i / n); return [BACK.z + Math.cos(a) * r, BACK.r + Math.sin(a) * r]; }; for (let i = 0; i < n; i++) { const [z0, y0] = at(i, R), [z1, y1] = at(i + 1, R), l = Math.hypot(z1 - z0, y1 - y0); k.box(.2, .016, l + .008, s * BACK.x, (y0 + y1) / 2, (z0 + z1) / 2, PAINT, 's', [-Math.atan2(y1 - y0, z1 - z0), 0, 0]); k.box(.014, .05, l + .008, s * (BACK.x - .1), (y0 + y1) / 2 - .012, (z0 + z1) / 2, DARK, 's', [-Math.atan2(y1 - y0, z1 - z0), 0, 0]); } k.box(.16, .13, .02, s * .24, .5, -.45, DARK, 's'); k.ball(.026, .026, .014, s * BACK.x, .62, -.668, 0xff3a24, 'g'); k.cyl(.034, .034, .014, s * BACK.x, .62, -.66, CHROME, 's', [PI / 2, 0, 0], 18); });
    k.box(.06, .035, .2, 0, .25, -.56, IRON); k.add(k.put(new T.TorusGeometry(.032, .011, 8, 18).rotateX(PI / 2), 0, .25, -.68), IRON); // the hitch
  });
  const tyre = (name, { r, w }, lugs) => piece(name, k => {
    const h = w / 2, turn = [0, 0, PI / 2]; k.spin([[r * .62, -h * .8], [r * .74, -h], [r * .9, -h * .96], [r * .955, -h * .7], [r * .96, 0], [r * .955, h * .7], [r * .9, h * .96], [r * .74, h], [r * .62, h * .8]], 0, 0, 0, TYRE, 'm', turn, 36);
    for (let i = 0; i < lugs; i++) k.both(s => { const a = (i + (s > 0 ? 0 : .5)) / lugs * TAU, g = new T.BoxGeometry(w * .54, r * .07, r * .09).rotateY(s * .55).translate(s * w * .23, r * .965, 0).rotateX(a); k.add(g, 0x242226); }); // the tread
    k.cyl(r * .63, r * .63, w * .5, 0, 0, 0, RIM, 's', turn, 30); k.both(s => { k.add(k.put(new T.TorusGeometry(r * .62, r * .035, 8, 32).rotateY(PI / 2), s * w * .36, 0, 0), RIM, 's'); k.cyl(r * .2, r * .24, w * .2, s * w * .3, 0, 0, PAINT, 's', [0, 0, -s * PI / 2], 20); k.cyl(r * .1, r * .1, w * .16, s * w * .42, 0, 0, CHROME, 's', turn, 14); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.cyl(r * .035, r * .035, w * .1, s * w * .3, Math.sin(a) * r * .33, Math.cos(a) * r * .33, CHROME, 's', turn, 8); k.ball(.004 + r * .03, r * .1, r * .055, s * w * .252, Math.sin(a + .52) * r * .47, Math.cos(a + .52) * r * .47, DARK, 'm', [-a - .52, 0, 0], 12); } });
  });
  tyre('back', BACK, 14); tyre('front', FRONT, 12);
  piece('wheel', k => { k.add(new T.TorusGeometry(WHEEL.r, .013, 10, 36), INKY, 's'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI / 2; k.bar([0, 0, -.012], [Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, 0], .007, CHROME, 's'); } k.cyl(.026, .026, .022, 0, 0, -.008, PAINT, 's', [PI / 2, 0, 0], 20); });
  if (roof) piece('roof', k => {
    const HALF = .43, Z0 = -.56, Z1 = .38, LOW = 1.65, N = 7, top = u => LOW + .075 * (1 - u * u), stripe = x => Math.floor((x / HALF + 1) / 2 * N) % 2 ? CREAM : PAINT, flap = w => [[-w, .012], ...Array.from({ length: 11 }, (_, i) => { const a = PI + i / 10 * PI; return [Math.cos(a) * w, Math.sin(a) * .05]; }), [w, .012]]; // striped cloth over a frame, with a scalloped edge
    k.both(s => { k.bar([s * .33, .73, -.42], [s * .33, LOW + .02, -.42], .014, CHROME, 's', 14); k.bar([s * .17, .6, .25], [s * .215, .82, .22], .014, CHROME, 's', 14); k.bar([s * .215, .82, .22], [s * .33, LOW + .02, .24], .014, CHROME, 's', 14); k.ball(.0145, .0145, .0145, s * .215, .82, .22, CHROME, 's', [], 12); k.cyl(.026, .026, .012, s * .33, .77, -.42, IRON, 's', [], 16); k.bar([s * .33, LOW + .02, -.42], [s * .33, LOW + .02, .24], .01, CHROME, 's'); });
    for (const z of [-.42, .24]) k.bar([-.33, LOW + .02, z], [.33, LOW + .02, z], .01, CHROME, 's'); k.sheet((u, t) => [u * HALF, top(u), lerp(Z0, Z1, t)], stripe, 0xe9dcb8, N * 4, 4);
    for (let i = 0; i < N; i++) { const x = ((i + .5) / N * 2 - 1) * HALF; for (const z of [Z0, Z1]) k.cut(flap(HALF / N), .006, x, top(x / HALF) - .004, z, stripe(x), 'm', [0, 0, -Math.atan(.15 * x / HALF / HALF)]); k.both(s => k.cut(flap((Z1 - Z0) / N / 2), .006, s * HALF, LOW, lerp(Z0, Z1, (i + .5) / N), i % 2 ? CREAM : PAINT, 'm', [0, PI / 2, 0])); }
    k.both(s => { for (const z of [Z0, Z1]) k.ball(.02, .02, .02, s * HALF, LOW + .008, z, RIM, 's', [], 14); k.cyl(.04, .03, .05, s * .27, top(.63) + .02, Z1 + .02, IRON, 's', [PI / 2, 0, 0], 20); k.ball(.034, .034, .014, s * .27, top(.63) + .02, Z1 + .046, 0xfff3c4, 'g'); }); // gold knobs, and two work lights
    for (const [z, s] of [[Z1 + .025, 1], [Z0 - .025, -1]]) k.box(.3, .1, .022, 0, LOW + .055, z - s * .003, DARK, 's');
  });
  return shapes[paint] = all;
}
// The wings of the owner's tractor, made for the left side (x is outwards) and mirrored for the other. Feathers lie in rows on an
// arm of two bones: in is the part on the fender, out hinges at its end.
const JOINT = .62; function feathers() {
  if (shapes.wings) return shapes.wings; const { PAINT, DARK } = PAINTS.red, all = {}, piece = (name, f) => { const k = kit(K.leaf); f(k); all[name] = k.done(); };
  const feather = (k, x, y, z, a, l, w, c) => { const s = Math.sin(a), q = Math.cos(a); k.ball(w / 2, .008, l / 2, x + s * l / 2, y, z - q * l / 2, c, 'm', [.05, -a, 0], 10); k.bar([x, y + .007, z], [x + s * l * .9, y + .004, z - q * l * .9], .0035, 0xd8c9a0, 's', 4); };
  const row = (k, n, from, to, a0, a1, l0, l1, w, y, c) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0; feather(k, lerp(from[0], to[0], u), y - i * .0012, lerp(from[1], to[1], u), lerp(a0, a1, u), lerp(l0, l1, u), w, typeof c === 'function' ? c(i) : c); } };
  piece('in', k => { k.ball(.05, .05, .05, 0, 0, 0, RIM, 's'); k.bar([0, -.09, 0], [0, 0, 0], .022, CHROME, 's', 12); k.bar([0, 0, 0], [JOINT, 0, .1], .026, 0xfff8ec, 's', 12); row(k, 7, [.05, .02], [JOINT, .1], -.04, .1, .56, .64, .125, -.014, WHITE); row(k, 7, [.04, .02], [JOINT, .1], 0, .1, .34, .38, .115, .004, PAINT); row(k, 7, [.03, .03], [JOINT, .11], 0, .1, .17, .19, .1, .02, RIM); });
  piece('out', k => { k.ball(.036, .036, .036, 0, 0, 0, RIM, 's'); k.bar([0, 0, 0], [.52, 0, -.03], .021, 0xfff8ec, 's', 12); k.bar([.52, 0, -.03], [.74, 0, -.12], .014, 0xfff8ec, 's', 10); row(k, 10, [.03, 0], [.72, -.11], .12, 1.32, .66, .72, .13, -.014, WHITE); row(k, 8, [.03, 0], [.6, -.06], .12, 1.05, .4, .4, .11, .004, i => i > 5 ? DARK : PAINT); row(k, 7, [.02, .01], [.52, -.02], .1, .8, .19, .18, .1, .02, RIM); });
  return shapes.wings = all;
}
const WHITE = 0xfffaf0;
let sign = null; function betaSign() { // the word on the front and the back of the roof
  if (sign) return sign; const c = document.createElement('canvas'); c.width = 384; c.height = 120; const g = c.getContext('2d'), tex = new T.CanvasTexture(c), draw = () => { g.fillStyle = '#17602a'; g.fillRect(0, 0, 384, 120); g.fillStyle = '#7fd4ff'; g.beginPath(); g.roundRect(9, 9, 366, 102, 26); g.fill(); g.fillStyle = '#12324a'; g.font = '400 88px "Lilita One", Nunito, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BETA', 192, 65, 340); tex.needsUpdate = true; };
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; draw(); document.fonts?.load?.('400 40px "Lilita One"').then(draw).catch(() => {}); return sign = [new T.PlaneGeometry(.288, .09), new T.MeshStandardMaterial({ map: tex, roughness: .5 })];
}
const INKY = 0x141316, SMOKE = new T.SphereGeometry(1, 10, 8);

let floor = null; export const setFloor = f => { floor = f; }; // (x, z, y): how high the ground is, so that it leans on a slope
export function createTractor(paint = 'red') {
  const all = make(paint), root = new T.Group(), rock = new T.Group(), group = name => { const g = new T.Group(); for (const [geo, mat] of all[name]) { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = !mat.isMeshBasicMaterial; g.add(m); } return g; };
  rock.add(group('body')); if (all.roof) { rock.add(group('roof')); for (const s of [1, -1]) { const m = new T.Mesh(...betaSign()); m.position.set(0, 1.705, s > 0 ? .4145 : -.5945); m.rotation.y = s > 0 ? 0 : PI; rock.add(m); } } root.add(rock); const wheel = group('wheel'), column = new T.Group(); column.position.copy(WHEEL.at); column.rotation.x = WHEEL.tilt; column.add(wheel); rock.add(column);
  const wheels = [[BACK, 'back'], [FRONT, 'front']].flatMap(([k, name]) => [1, -1].map(s => { const hub = new T.Group(), spin = group(name); hub.position.set(s * k.x, k.r, k.z); hub.add(spin); rock.add(hub); return { hub, spin, r: k.r, front: name === 'front' }; }));
  const puffs = calm ? [] : [0, 1, 2, 3].map(i => { const m = new T.Mesh(SMOKE, new T.MeshBasicMaterial({ color: 0xcfcac2, transparent: true, opacity: 0, depthWrite: false })); m.position.set(.085, 1.03, .45); rock.add(m); return { m, u: i / 4 }; });
  const at = v(), was = v(), q = v(), S = { t: 0, v: 0, vy: 0, steer: 0, pitch: 0, roll: 0, seen: false, open: 0, beat: 0 };
  let wings = null; const grow = () => { const all = feathers(), part = name => { const g = new T.Group(); for (const [geo, mat] of all[name]) { const m = new T.Mesh(geo, mat); m.castShadow = true; g.add(m); } return g; }; wings = [1, -1].map(s => { const side = new T.Group(), arm = part('in'), tip = part('out'); tip.position.set(JOINT, 0, .1); arm.add(tip); side.add(arm); side.position.set(s * .43, .84, -.2); side.scale.x = s; rock.add(side); return { side, arm, tip, s }; }); }; // made the first time they are needed
  function flap(dt, r) {
    S.open = clamp(S.open + (r.wings ? dt / .9 : -dt / .6), 0, 1); if (!wings) { if (!r.wings) return; grow(); } const o = S.open, on = o > .01, big = o * o * (3 - 2 * o) + (r.wings ? Math.sin(o * PI) * .12 : 0); for (const w of wings) w.side.visible = on; if (!on) { S.beat = 0; return; } // they pop out a little too big, and then settle
    const up = clamp(S.vy / 2.5, -1, 1), was = S.beat; S.beat += dt * (1 + Math.max(0, up) * .7) * (calm ? .5 : 1.15); if (Math.floor(S.beat) > Math.floor(was)) r.beat = (r.beat ?? 0) + 1; const size = (calm ? .12 : .34 + .14 * Math.max(0, up)) * (up < -.4 ? .35 : 1), a = S.beat * TAU; // slower and stiller while it glides down
    for (const w of wings) { w.side.scale.set(w.s * big, big, big); w.arm.rotation.set(0, (1 - o) * .9, .12 + (1 - o) * .9 + Math.sin(a) * size); w.tip.rotation.set(0, (1 - o) * 1.9, -.1 + Math.sin(a - .95) * size * .8); }
  }
  function tick(dt, monkey) {
    const r = monkey?.ride?.jet ? null : monkey?.ride; root.visible = !!r; if (!r) { S.seen = false; S.open = 0; return; } const body = monkey.root, yaw = r.yaw ?? body.rotation.y, sn = Math.sin(yaw), cs = Math.cos(yaw);
    if (r.at) at.copy(r.at); else { at.copy(body.position); at.x -= sn * SEAT.z; at.z -= cs * SEAT.z; at.y -= SEAT.y; } let h = null; if (floor && !r.flat) { h = floor(at.x, at.z, at.y + .3); if (!r.at && !r.wings && Math.abs(h - at.y) < .45) at.y = h; }
    if (!S.seen || was.distanceTo(at) > 3) { was.copy(at); S.v = S.vy = 0; } if (dt > 0) S.v += (((at.x - was.x) * sn + (at.z - was.z) * cs) / dt - S.v) * (1 - Math.exp(-dt * 12)); if (dt > 0) S.vy += (clamp((at.y - was.y) / dt, -6, 6) - S.vy) * (1 - Math.exp(-dt * 6)); was.copy(at); r.v = S.v; S.t += dt; flap(dt, r); const e = S.seen ? 1 - Math.exp(-dt * 9) : 1; S.seen = true;
    let pitch = 0, roll = 0; if (h !== null && Math.abs(h - at.y) < .3) { const f = (x, z) => clamp(floor(at.x + cs * x + sn * z, at.z - sn * x + cs * z, at.y + .3) - at.y, -.3, .3); pitch = -Math.atan2(f(0, .5) - f(0, -.32), .82); roll = Math.atan2(f(.36, 0) - f(-.36, 0), .72); } else if (S.open > 0) { pitch = clamp(-S.vy * .05, -.16, .16) * S.open; roll = (r.steer ?? 0) * clamp(Math.abs(S.v) / 5, 0, 1) * .16 * S.open; } S.pitch += (clamp(pitch, -.32, .32) - S.pitch) * e; S.roll += (clamp(roll, -.25, .25) - S.roll) * e; S.steer += ((r.steer ?? 0) - S.steer) * (1 - Math.exp(-dt * 10));
    q.copy(at).sub(body.position).applyAxisAngle(UP, -body.rotation.y); root.position.copy(q); root.rotation.set(S.pitch, yaw - body.rotation.y, S.roll, 'YXZ'); const shake = calm ? 0 : Math.sin(S.t * 46) * .0022; rock.position.y = shake;
    for (const w of wheels) { w.spin.rotation.x += S.v * dt / w.r; if (w.front) w.hub.rotation.y = -S.steer * .5; } wheel.rotation.z = S.steer * 1.3;
    for (const p of puffs) { p.u = (p.u + dt * (.55 + Math.min(1, Math.abs(S.v) * .2))) % 1; const u = p.u; p.m.position.set(.085 + Math.sin(u * 5 + p.m.id) * .03, 1.03 + u * .5, .45 - u * (.12 + S.v * .06)); p.m.scale.setScalar(.018 + u * .075); p.m.material.opacity = .42 * Math.sin(Math.min(1, u * 4) * PI / 2) * (1 - u); }
  }
  root.visible = false; return { root, tick, free() { for (const p of puffs) p.m.material.dispose(); } };
}
const UP = v(0, 1, 0), turned = new T.Matrix4().makeRotationX(WHEEL.tilt);
// Where a hand holds the steering wheel. at: the tractor's place on the ground. sx: 1 left, -1 right
export function grip(at, yaw, steer, sx, out, dir, nor) {
  const a = (sx > 0 ? .12 : PI - .12) + steer * 1.3; out.set(Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, 0).applyMatrix4(turned).add(WHEEL.at); out.y += .03; out.z -= .085; out.x += sx * .035; dir.set(-sx * .25, .12, .95); nor.set(-sx * .35, -.9, .1); for (const p of [out, dir, nor]) p.applyAxisAngle(UP, yaw); out.add(at); dir.normalize(); nor.normalize();
}

// ---- your own
const TOP = { plain: 4.6, fast: 7, back: 2.3, level: 5.2, air: 7 }; // metres a second. air: with wings. level: no faster than this where a monster could chase you
export const cleanRide = r => Array.isArray(r) && (r.length === 3 || r.length === 4 && (r[3] === 1 || r[3] === 2)) && (r[0] === null || Number.isFinite(r[0])) && Number.isFinite(r[1]) && Number.isInteger(r[2]) ? [r[0] === null ? null : r[0] % TAU, clamp(r[1], -1, 1), r[2], r[3] ?? 0] : null; // what another player says about theirs. The last number: 1 is a tractor with wings, and 2 is the owner's jet, where the third number counts the boosts
export function createRide({ P, monkey, sound, may, why, inLevel, onChange, mayFly, limit }) {
  const S = { on: false, n: 0, yaw: 0, steer: 0, speed: 0, horn: 0, gas: 0, wings: false, rise: 0, soft: false, leave: false, jet: false, burn: 0, wait: 0 }; let hornAt = -1e9;
  function set(on, jet = false) {
    if (on === S.on) return false; if (on && !may(jet)) { why(jet); return false; } S.on = on; if (on) S.jet = jet; S.burn = S.wait = 0; S.wings = S.soft = S.leave = false; if (on) { S.n++; S.yaw = P.yaw; S.speed = S.steer = S.gas = 0; P.vel.x = P.vel.z = 0; if (P.mode === 'climb') P.mode = 'air'; P.tree = null; monkey.ride = { yaw: S.yaw, steer: 0, at: P.pos, jet, count: S.horn }; if (jet) S.rise = .8; sound.play('clank', { vol: .35, rate: 1.3 }); } else { monkey.ride = null; sound.play('thunk', { vol: .3 }); } onChange(); S.jet = on && jet; return true;
  }
  // The wings, which only the owner has. rise: it lifts off by itself for a moment. soft: with the wings away it glides down. leave: you get off as soon as it has landed
  function wings(on = !S.wings) {
    if (!S.on || S.jet || on === S.wings || on && !mayFly()) return false; S.wings = monkey.ride.wings = on; S.leave = false; S.rise = on ? 1 : 0; S.soft = !on; sound.play('poof', { vol: .4, rate: on ? 1.1 : .85 }); sound.play('rustle', { vol: .45, rate: .7 }); onChange(); return true;
  }
  function toggle() { if (!S.on || P.mode !== 'air' || !S.wings && !S.soft) return set(!S.on); wings(false); S.leave = true; return true; }
  // The jet: it speeds up and slows down smoothly, and turns wide when it is fast. limit() in game.js says how fast it may go here, and which way to turn before the edge of the map
  function fly(dt, gas, steer, slow) {
    const k = slow ? JET.vr : JET, { most, turn } = limit(slow); S.wait = Math.max(0, S.wait - dt); S.burn = Math.max(0, S.burn - dt); const top = Math.min(most, S.burn > 0 ? k.boost : k.top), want = S.burn > 0 ? top : gas < 0 ? gas * (S.speed > 1 ? 0 : JET.back) : gas * top, rate = (S.speed > want ? S.speed > most ? 60 : gas < 0 ? 34 : 9 : S.burn > 0 ? 42 : 17) * dt; S.speed += clamp(want - S.speed, -rate, rate); S.gas = S.burn > 0 ? 1 : Math.abs(gas);
    S.steer += (clamp(steer + turn, -1, 1) - S.steer) * (1 - Math.exp(-dt * 6)); S.yaw -= S.steer * (slow ? .9 : 2.1) * dt; P.vel.x = Math.sin(S.yaw) * S.speed; P.vel.z = Math.cos(S.yaw) * S.speed; monkey.ride.yaw = S.yaw; monkey.ride.steer = S.steer; monkey.ride.calm = slow;
  }
  function boost() { if (!S.jet || S.wait > 0) return false; S.burn = JET.burn; S.wait = JET.burn + JET.wait; S.horn = S.horn % 1e6 + 1; monkey.ride.count = S.horn; return true; }
  const honk = p => sound.play('horn', { at: [p.x, p.y + .7, p.z], vol: .45, rate: 1.25, ref: 5 });
  return {
    S, set, honk, wings, toggle, boost, off: () => set(false), horn() { const now = performance.now(); if (!S.on || S.jet || now - hornAt < 900) return; hornAt = now; S.horn = S.horn % 1e6 + 1; honk(P.pos); },
    // gas and steer go from -1 to 1. slow: how sharply it turns in a headset
    drive(dt, gas, steer, fast, pace, slow) {
      if (S.jet) { fly(dt, gas, steer, slow); return; }
      const top = gas < 0 ? TOP.back : (inLevel() ? Math.min(TOP.level, fast ? TOP.fast : TOP.plain) : S.wings ? TOP.air : fast ? TOP.fast : TOP.plain) * pace, want = gas * top, rate = (Math.abs(want) < Math.abs(S.speed) || want * S.speed < 0 ? 8 : 4.2) * pace * dt; S.speed += clamp(want - S.speed, -rate, rate); S.gas = Math.abs(gas);
      S.steer += (clamp(steer, -1, 1) - S.steer) * (1 - Math.exp(-dt * 7)); S.yaw -= S.steer * (slow ? .9 : 1.9) * (S.wings ? clamp(Math.abs(S.speed) / 1.6, .6, 1) : clamp(Math.abs(S.speed) / 1.6, 0, 1) * Math.sign(S.speed)) * dt; /* in the air it also turns on the spot */ P.vel.x = Math.sin(S.yaw) * S.speed; P.vel.z = Math.cos(S.yaw) * S.speed; monkey.ride.yaw = S.yaw; monkey.ride.steer = S.steer;
    },
    bumped() { S.speed = P.vel.x * Math.sin(S.yaw) + P.vel.z * Math.cos(S.yaw); }, // walls take the speed away
    share: vr => S.on ? [vr ? Math.round(S.yaw % TAU * 1000) / 1000 : null, Math.round(S.steer * 20) / 20, S.horn, ...(S.jet ? [2] : S.wings ? [1] : [])] : null,
  };
}
