// The owner's jet: a power in the owner menu (OWNED in mods.js). createJets() is how the jets look, yours and those of the others in the room: the plane, its fire, the
// white trails behind the wings and the ring in the air when it boosts. A monkey sits in one while monkey.ride.jet is set. How you fly it is in createRide() in tractor.js, and how it bumps
// into things is in move() in game.js. You sit on the same spot as on the tractor, so the hands and the seat in a headset work the same.
import * as T from 'three';
import { kit } from './cosmetics.js';
import { SEAT } from './tractor.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2, UP = v(0, 1, 0), { clamp, lerp, smoothstep } = T.MathUtils;
// Metres a second. Other players' games take anything over 40 for a jump to another place (TELEPORT in motion.js), so it stays below that. vr: calmer, as you really sit in it
export const JET = { top: 24, boost: 36, climb: 9, vr: { top: 17, boost: 28, climb: 6 }, level: 16, indoors: 6, back: 4, burn: 1.6, wait: 2.6, ceiling: 48, edge: 35 };
export const kmh = speed => Math.round(speed * 3.6 * 9.5 / 10) * 10; // what the screens say. A monkey is small, so its kilometres are too: the boost is about the speed of sound
const PIVOT = .66; // it banks around the monkey's middle
const BODY = 0x2b3140, DARK = 0x171a22, PANEL = 0x3c4457, GOLD = 0xffc21f, RED = 0xd8322a, STEEL = 0x8b93a1, GLOW = 0x5fe0ff, INK = 0x101117;
const HOLE = [-.56, .36], RIM = .8, NOZZLE = { x: .165, y: .55, z: -1.42, r: .135 }, HINGE = { x: .33, y: .5 }, GEAR = [[0, .92], [.3, -.5], [-.3, -.5]];

// The body: rings from the tail to the nose, each [z, half its width, up, down, middle]
const RINGS = [[-1.4, .3, .15, .14, .55], [-1.05, .34, .22, .2, .55], [-.75, .36, .34, .25, .54], [-.5, .37, .3, .27, .53], [0, .37, .28, .28, .52], [.4, .35, .29, .27, .52], [.8, .27, .22, .22, .5], [1.25, .165, .13, .14, .475], [1.65, .075, .055, .065, .45], [1.86, .008, .008, .008, .44]];
function ringAt(z) { let i = 0; while (i < RINGS.length - 2 && RINGS[i + 1][0] < z) i++; const p = RINGS[Math.max(0, i - 1)], a = RINGS[i], b = RINGS[i + 1], q = RINGS[Math.min(RINGS.length - 1, i + 2)], u = clamp((z - a[0]) / (b[0] - a[0]), 0, 1), d = b[0] - a[0]; return [1, 2, 3, 4].map(k => { const m0 = (b[k] - p[k]) / (b[0] - p[0]) * d, m1 = (q[k] - a[k]) / (q[0] - a[0]) * d, u2 = u * u, u3 = u2 * u; return Math.max(.004, (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1); }); }
const skin = (z, a, grow = 0) => { const [w, up, down, mid] = ringAt(z), s = Math.sin(a), c = -Math.cos(a), pow = (n, e) => Math.sign(n) * Math.abs(n) ** e; return [pow(s, .82) * (w + grow), mid + pow(c, .9) * ((c > 0 ? up : down) + grow), z]; }; // a: 0 is the belly, PI the top
// A smooth sheet: f(u, t) gives a point, both from 0 to 1. flip turns it inside out
function loft(k, f, n, m, c, kind = 's', flip = false) { const g = new T.BufferGeometry(), P = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push(...f(i / n, j / m)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; I.push(...(flip ? [a, d, b, b, d, e] : [a, b, d, b, e, d])); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return k.add(g, c, kind); }
const flat = (pts, d) => new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: d, bevelEnabled: true, bevelSize: d * .5, bevelThickness: d * .4, bevelSegments: 2 }).translate(0, 0, -d / 2), LIE = [PI / 2, 0, 0]; // plates: LIE makes the drawing's up the jet's front

let shapes = null; function make() { // made once and shared by every jet
  if (shapes) return shapes; const all = {}, piece = (name, f) => { const k = kit(); f(k); all[name] = k.done(); };
  piece('body', k => {
    const Z0 = RINGS[0][0], Z1 = RINGS.at(-1)[0], paint = (x, y, z) => z > 1.42 ? DARK : z > 1.36 ? GOLD : y < .4 ? DARK : BODY;
    const shell = (a, b, m, half) => loft(k, (u, t) => skin(lerp(a, b, t), (u * 2 - 1) * half), 44, m, paint); shell(Z0, HOLE[0], 18, PI); shell(HOLE[0], HOLE[1], 16, 2.42); shell(HOLE[1], Z1, 30, PI);
    loft(k, (u, t) => skin(lerp(...HOLE, t), (u * 2 - 1) * 2.42, -.012), 32, 6, INK, 'm', true); // the inside of the cockpit
    k.box(.56, .02, .92, 0, .36, -.1, INK); k.box(.6, .42, .03, 0, .6, HOLE[0] + .01, INK); k.box(.58, .4, .03, 0, .58, HOLE[1] - .01, INK);
    k.both(s => { const at = t => { const p = skin(lerp(...HOLE, t), 2.42); return [p[0] * s, p[1], p[2]]; }; for (let i = 0; i < 12; i++) k.bar(at(i / 12), at((i + 1) / 12), .016, GOLD, 's', 8); });
    // the tail, between and around the engines
    k.box(.5, .2, .02, 0, .55, Z0, DARK); for (const s of [1, -1]) { k.spin([[.12, -.12], [.15, -.08], [.158, .02], [.135, .16], [.125, .165], [.12, .1], [.11, -.1]], s * NOZZLE.x, NOZZLE.y, NOZZLE.z, STEEL, 's', [-PI / 2, 0, 0], 28); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; k.bar([s * NOZZLE.x + Math.sin(a) * .156, NOZZLE.y + Math.cos(a) * .156, NOZZLE.z + .03], [s * NOZZLE.x + Math.sin(a) * .134, NOZZLE.y + Math.cos(a) * .134, NOZZLE.z - .15], .007, DARK, 's', 5); } }
    // air intakes, with a gold lip
    k.both(s => { const o = new T.Shape(); o.moveTo(-.07, -.13); o.lineTo(.06, -.1); o.quadraticCurveTo(.08, -.09, .08, -.06); o.lineTo(.08, .1); o.quadraticCurveTo(.08, .14, .04, .14); o.lineTo(-.07, .14); const g = () => new T.ExtrudeGeometry(o, { depth: .95, bevelEnabled: false, curveSegments: 6 }), flip = q => { if (s < 0) { q.scale(-1, 1, 1); const p = q.attributes.position.array, n = q.attributes.normal.array; for (const a of [p, n]) for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) [a[i + 3 + j], a[i + 6 + j]] = [a[i + 6 + j], a[i + 3 + j]]; } return q; }; k.add(k.put(flip(g()), s * .38, .53, -.72), PANEL, 's'); k.add(k.put(flip(g().scale(1.1, 1.1, .045)), s * .38, .53, .21), GOLD, 's'); k.add(k.put(flip(g().scale(.86, .86, .05)), s * .38, .53, .213), INK); });
    // stripes, light strips that glow, and small lamps
    k.both(s => { const line = (a, z0, z1, t, c, kind) => { for (let i = 0; i < 10; i++) { const p = skin(lerp(z0, z1, i / 10), a, .004), q = skin(lerp(z0, z1, (i + 1) / 10), a, .004); k.bar([p[0] * s, p[1], p[2]], [q[0] * s, q[1], q[2]], t, c, kind, 6); } }; line(1.95, .42, 1.34, .009, GOLD, 's'); line(1.62, .5, 1.3, .007, GLOW, 'g'); line(2.75, -1.38, -.8, .007, GLOW, 'g'); });
    k.bar([0, .44, 1.84], [0, .44, 2.06], .007, STEEL, 's'); // the thin tube on the nose
    // two tail fins that lean outwards, with a crown on each, and the small wings at the back
    k.both(s => { const lean = g => g.applyMatrix4(new T.Matrix4().makeRotationZ(-s * .3)).translate(s * .27, .66, -.72), fin = (pts, d, x = 0) => lean(flat(pts, d).rotateY(-PI / 2).translate(x, 0, 0)); k.add(fin([[0, 0], [-.6, 0], [-.82, .56], [-.52, .56]], .022), BODY, 's'); k.add(fin([[-.755, .47], [-.79, .57], [-.51, .57], [-.565, .47]], .026), RED, 's'); k.add(fin([[-.3, .16], [-.5, .16], [-.52, .31], [-.45, .245], [-.4, .33], [-.35, .245], [-.28, .31]], .03), GOLD, 's'); k.add(k.put(flat([[.26 * s, -.95], [.26 * s, -1.4], [.78 * s, -1.56], [.78 * s, -1.4]], .02), 0, .52, 0, LIE), BODY, 's'); k.ball(.017, .017, .022, s * .78, .52, -1.47, s > 0 ? 0xff4a3a : 0x4aff7a, 'g', [], 10); });
    // the seat, the dashboard, the column of the stick
    k.add(k.put(flat([[-.13, 0], [.13, 0], [.15, .42], [.1, .72], [-.1, .72], [-.15, .42]], .04), 0, .47, -.5, [-.1, 0, 0]), RED, 'm'); k.box(.17, .1, .05, 0, 1.13, -.53, INK, 'm', [-.1, 0, 0]); k.box(.3, .05, .3, 0, .485, -.29, RED); k.both(s => k.bar([s * .06, .55, -.45], [s * .075, 1.05, -.505], .012, GOLD, 'm', 6));
    k.box(.5, .13, .1, 0, .765, .33, DARK, 's', [-.3, 0, 0]); k.both(s => { k.box(.1, .07, .012, s * .17, .785, .277, GLOW, 'g', [-.3, 0, 0]); k.box(.086, .056, .012, s * .17, .785, .274, 0x0d3442, 'm', [-.3, 0, 0]); for (let i = 0; i < 4; i++) k.box(.012, .012 + .01 * (i * 7 % 4), .012, s * .17 - .03 + i * .02, .78, .271, i % 2 ? GOLD : GLOW, 'g', [-.3, 0, 0]); for (let i = 0; i < 3; i++) k.ball(.009, .009, .009, s * .1, .74 + i * .025, .28 + i * .006, [RED, GOLD, 0x5dff7a][i], 'g', [], 8); });
    k.bar([0, .6, .27], [0, .855, .12], .016, STEEL, 's', 12);
  });
  piece('yoke', k => { const R = .125; k.both(s => { k.add(k.put(new T.TorusGeometry(R, .015, 8, 12, 1.5), 0, 0, 0, [0, 0, s > 0 ? -.55 : PI - .95]), INK, 's'); k.bar([0, 0, 0], [s * R, 0, 0], .011, STEEL, 's', 8); k.ball(.012, .012, .012, s * R * .8, R * .78, .012, RED, 'g', [], 8); }); k.box(.09, .06, .03, 0, 0, 0, DARK, 's'); k.box(.03, .012, .034, 0, 0, 0, GOLD, 's'); });
  // The canopy: a bubble of glass in a frame. The glass is a piece of its own, as you do not see your own from the inside
  const dome = (t, a, grow = 0) => { const q = Math.sin(clamp(t, .0001, 1) * PI) ** .5, w = .27 * q + grow, h = .71 * q + grow; return [Math.sin(a) * w, RIM - .02 + Math.cos(a) * h, lerp(-.66, .62, t)]; };
  piece('glass', k => { loft(k, (u, t) => dome(lerp(.02, .98, t), (u * 2 - 1) * PI / 2), 24, 20, 0x9fdcff, 'l'); });
  piece('frame', k => { for (const t of [.1, .8]) for (let i = 0; i < 18; i++) k.bar(dome(t, (i / 9 - 1) * PI / 2, .003), dome(t, ((i + 1) / 9 - 1) * PI / 2, .003), .011, DARK, 's', 6); });
  piece('wing', k => { // the left one, measured from its hinge
    k.add(k.put(flat([[0, .52], [0, -.82], [.98, -1.02], [1.03, -.72]], .03), 0, 0, 0, LIE), BODY, 's'); k.add(k.put(flat([[0, .535], [0, .49], [1.02, -.76], [1.04, -.71]], .034), 0, 0, 0, LIE), GOLD, 's'); k.add(k.put(flat([[.06, -.7], [.06, -.85], [.6, -.96], [.6, -.81]], .034), 0, 0, 0, LIE), PANEL, 's'); k.add(k.put(flat([[.5, .02], [.5, -.72], [.6, -.74], [.6, -.105]], .0335), 0, 0, 0, LIE), RED, 's');
    k.cyl(.022, .022, .52, 1.05, 0, -.86, DARK, 's', LIE, 14); k.cyl(.001, .022, .1, 1.05, 0, -.55, GOLD, 's', LIE, 14); k.ball(.016, .016, .02, 1.05, .0, -1.12, 0xff4a3a, 'g', [], 10);
    for (const [x, z] of [[.36, -.32], [.72, -.55]]) { k.box(.02, .07, .2, x, -.045, z, PANEL, 's'); k.add(k.put(new T.TorusGeometry(.2, .036, 10, 16, 1.7).rotateZ(-PI / 2 - .85).rotateY(PI / 2), x, .06, z), (a, b, c) => 0xffd92e, 's'); } // bananas instead of rockets
  });
  piece('gear', k => { k.bar([0, 0, 0], [0, -.25, 0], .014, STEEL, 's', 10); k.both(s => { k.cyl(.07, .07, .035, s * .03, -.25, 0, INK, 'm', [0, 0, PI / 2], 20); k.cyl(.035, .035, .04, s * .031, -.25, 0, STEEL, 's', [0, 0, PI / 2], 14); }); });
  return shapes = all;
}
// Fire: a soft cone, bright at the engine and gone at its end. It points to -z and is 1 long
let cone = null; const fire = () => { if (cone) return cone; const g = new T.CylinderGeometry(.12, 1, 1, 20, 10, true).translate(0, -.5, 0).rotateX(PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = clamp(-p.getZ(i), 0, 1), r = Math.sqrt(1 - t) * (1 + .6 * t * (1 - t)), l = Math.hypot(p.getX(i), p.getY(i)) || 1; p.setX(i, p.getX(i) / l * r); p.setY(i, p.getY(i) / l * r); c.fill((1 - t) ** 1.4, i * 3, i * 3 + 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return cone = g; };
const light = (color, opacity = 1, more) => new T.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false, ...more });

const N = 34, EVERY = .028; // a trail: how many points, and the seconds between two
function createTrail() {
  const g = new T.BufferGeometry(), P = new Float32Array(N * 6), C = new Float32Array(N * 8).fill(1), I = []; for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 4));
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); mesh.frustumCulled = false; const pts = Array.from({ length: N }, () => ({ p: v(), k: 0 })); let t = 0;
  return { mesh, clear(p) { for (const q of pts) { q.p.copy(p); q.k = 0; } }, add(dt, p, k, side) { pts[0].p.copy(p); pts[0].k = k; if ((t += dt) >= EVERY) { t %= EVERY; const last = pts.pop(); last.p.copy(p); last.k = k; pts.unshift(last); } pts.forEach((q, i) => { const w = .012 + .05 * i / N, a = q.k * (1 - i / (N - 1)) * Math.min(1, i / 3) * .6; for (const s of [0, 1]) { const o = i * 6 + s * 3, e = s ? w : -w; P[o] = q.p.x + side.x * e; P[o + 1] = q.p.y; P[o + 2] = q.p.z + side.z * e; C[i * 8 + s * 4 + 3] = a; } }); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; mesh.visible = pts.some(q => q.k > .01); }, free() { g.dispose(); mesh.material.dispose(); } };
}

// floor(x, z, y): how high the ground is. tight(x, z, y): a place with narrow doors, where the wings fold up
export function createJets({ scene, floor, tight, sound, calm }) {
  const live = new Map(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), e1 = new T.Euler(), S = { inside: false, ready: 1 };
  // the small screen in your own cockpit
  const dash = document.createElement('canvas'); dash.width = 160; dash.height = 96; const pen = dash.getContext('2d'), dashTex = new T.CanvasTexture(dash); dashTex.colorSpace = T.SRGBColorSpace; let said = ''; const say = (speed, ready) => { const n = kmh(speed), key = n + ready; if (key === said) return; said = key; pen.fillStyle = '#08202a'; pen.fillRect(0, 0, 160, 96); pen.textAlign = 'center'; pen.fillStyle = '#5fe0ff'; pen.font = '800 46px Nunito, sans-serif'; pen.fillText(String(n), 80, 48); pen.font = '800 18px Nunito, sans-serif'; pen.fillText('KM/H', 80, 68); pen.fillStyle = ready > 0 ? '#ffc21f' : '#3c4457'; pen.fillText('BOOST', 80, 89); dashTex.needsUpdate = true; }; say(0, 1);
  const screen = [new T.PlaneGeometry(.17, .1), new T.MeshBasicMaterial({ map: dashTex, toneMapped: false })];
  function create() {
    const all = make(), root = new T.Group(), tilt = new T.Group(), hull = new T.Group(), group = name => { const g = new T.Group(); for (const [geo, mat] of all[name]) { const m = new T.Mesh(geo, mat); m.castShadow = !mat.transparent && !mat.isMeshBasicMaterial; m.receiveShadow = m.castShadow; g.add(m); } return g; };
    root.add(tilt); tilt.position.y = PIVOT; tilt.add(hull); hull.position.y = -PIVOT; hull.add(group('body'), group('frame')); const glass = group('glass'), yoke = group('yoke'), post = new T.Group(); hull.add(glass); post.position.set(0, .855, .12); post.rotation.x = .85; post.add(yoke); hull.add(post); const dial = new T.Mesh(...screen); dial.position.set(0, .802, .262); dial.rotation.set(-.3, PI, 0, 'YXZ'); dial.visible = false; hull.add(dial);
    const wings = [1, -1].map(s => { const w = group('wing'); w.position.set(s * HINGE.x, HINGE.y, 0); w.scale.x = s; hull.add(w); return { w, s }; }), gear = GEAR.map(([x, z]) => { const g = group('gear'); g.position.set(x, .32, z); hull.add(g); return g; });
    const outer = light(0xff7a22, .75), inner = light(0xbfe9ff, .9), hot = light(0xffb060, 1), flames = [1, -1].flatMap(s => [[outer, 1], [inner, .5]].map(([m, k]) => { const f = new T.Mesh(fire(), m); f.position.set(s * NOZZLE.x, NOZZLE.y, NOZZLE.z - .06); hull.add(f); return { f, k }; })), disc = new T.CircleGeometry(.115, 24).rotateY(PI); for (const s of [1, -1]) { const m = new T.Mesh(disc, hot); m.position.set(s * NOZZLE.x, NOZZLE.y, NOZZLE.z + .02); hull.add(m); }
    const trails = [createTrail(), createTrail()], ring = new T.Mesh(new T.TorusGeometry(1, .03, 8, 48), light(0xe8f6ff, 0, { fog: true })), haze = new T.Mesh(new T.CylinderGeometry(1, .55, .8, 40, 1, true).rotateX(-PI / 2), light(0xdcefff, 0, { side: T.DoubleSide })); ring.visible = haze.visible = false; root.visible = false;
    return { root, tilt, glass, yoke, dial, wings, gear, flames, mats: [outer, inner, hot], disc, trails, ring, haze, at: v(), was: v(), v: 0, vy: 0, t: 0, gas: 0, pitch: 0, roll: 0, steer: 0, fold: 0, legs: 1, boom: 9, burn: 0, count: null, seen: false };
  }
  function drop(monkey, j) { live.delete(monkey); j.root.removeFromParent(); j.ring.removeFromParent(); j.haze.removeFromParent(); for (const t of j.trails) t.mesh.removeFromParent(); j.root.visible = false; j.seen = false; if (spare.length < 2) { spare.push(j); return; } for (const m of j.mats) m.dispose(); j.disc.dispose(); for (const t of j.trails) t.free(); for (const m of [j.ring, j.haze]) { m.geometry.dispose(); m.material.dispose(); } }
  const spare = [create()], side = v(), tip = v();
  // warm: puts one in front of the camera's shaders before the game starts, so that nothing has to be made while you play
  const first = spare[0], parts = [first.root, first.ring, first.haze, ...first.trails.map(t => t.mesh)]; scene.add(...parts);
  function pose(j, monkey, dt, mine) {
    const r = monkey.ride, body = monkey.root, yaw = r.yaw ?? body.rotation.y, sn = Math.sin(yaw), cs = Math.cos(yaw), at = j.at, ease = k => j.seen ? 1 - Math.exp(-dt * k) : 1; if (r.at) at.copy(r.at); else { at.copy(body.position); at.x -= sn * SEAT.z; at.z -= cs * SEAT.z; at.y -= SEAT.y; }
    const fresh = !j.seen || j.was.distanceTo(at) > 6; if (fresh) { j.was.copy(at); j.v = j.vy = 0; } if (dt > 0) { j.v += (((at.x - j.was.x) * sn + (at.z - j.was.z) * cs) / dt - j.v) * (1 - Math.exp(-dt * 10)); j.vy += (clamp((at.y - j.was.y) / dt, -14, 14) - j.vy) * (1 - Math.exp(-dt * 7)); } j.was.copy(at); r.v = j.v; j.t += dt;
    if (j.count === null || fresh && !j.seen) j.count = r.count ?? 0; if ((r.count ?? 0) !== j.count) { j.count = r.count; j.boom = 0; j.burn = JET.burn; for (const m of [j.ring, j.haze]) { m.position.set(at.x + sn * .4, at.y + .55, at.z + cs * .4); m.rotation.set(0, yaw, 0); } sound.play('boom', { ...(mine ? {} : { at: [at.x, at.y + .5, at.z], ref: 9 }), vol: mine ? .55 : .8 }); }
    const seat = r.yaw !== null && r.at === undefined || r.calm, high = at.y - (floor(at.x, at.z, at.y + .3) ?? 0), fly = smoothstep(high, .1, 1.2), quick = clamp(Math.abs(j.v) / JET.top, 0, 1.4); j.burn = Math.max(0, j.burn - dt);
    j.steer += ((r.steer ?? 0) - j.steer) * ease(8); j.roll += (j.steer * fly * (seat ? .13 : .25 + .75 * Math.min(1, quick)) - j.roll) * ease(5); j.pitch += (-clamp(j.vy * (seat ? .015 : .05), -.45, .45) * fly - j.pitch) * ease(5); r.lean = seat ? null : j; // r.lean: the pilot leans with it (animate() in game.js)
    side.copy(at).sub(body.position).applyAxisAngle(UP, -body.rotation.y); j.root.position.copy(side); j.root.rotation.set(0, yaw - body.rotation.y, 0); j.tilt.rotation.set(j.pitch, 0, j.roll); j.tilt.position.y = PIVOT + (calm || seat ? 0 : Math.sin(j.t * 1.7) * .018 * fly * (1 - Math.min(1, quick))); j.yoke.rotation.z = j.steer * 1.3;
    j.fold += ((tight(at.x, at.z, at.y) ? 1 : 0) - j.fold) * ease(5); for (const { w, s } of j.wings) w.rotation.z = s * (1.32 * j.fold + .03); j.legs += ((high < 1.1 ? 1 : 0) - j.legs) * ease(4); for (const [i, g] of j.gear.entries()) { g.visible = j.legs > .03; g.rotation.x = (1 - j.legs) * (i ? 1.5 : -1.5); g.position.y = .32 + (1 - j.legs) * .1; }
    // the fire. It breathes a little, but never blinks
    const push = clamp(.16 + quick * .75, 0, 1.1) + (j.burn > 0 ? .95 * Math.min(1, j.burn * 3) : 0); j.gas += (push - j.gas) * ease(9); const wave = calm ? 1 : 1 + Math.sin(j.t * 31) * .035 + Math.sin(j.t * 19) * .03; for (const { f, k } of j.flames) f.scale.set(.115 * (.6 + .5 * k), .115 * (.6 + .5 * k), (.12 + j.gas * 1.05) * k * wave); j.mats[0].color.setHex(0xff7a22).lerp(BLUE, clamp((j.gas - 1) * .9, 0, .75)); j.mats[2].opacity = clamp(.35 + j.gas * .5, 0, 1);
    j.glass.visible = !(mine && S.inside); j.dial.visible = !!mine; if (mine) say(Math.abs(j.v), S.ready);
    // the trails behind the wings
    for (const [i, t] of j.trails.entries()) { const s = i ? -1 : 1; tip.set(s * (HINGE.x + 1.05), HINGE.y - PIVOT, -1.1).applyEuler(e1.set(j.pitch, 0, j.roll)).applyAxisAngle(UP, yaw).add(at); tip.y += PIVOT; side.set(cs, 0, -sn); if (fresh) t.clear(tip); t.add(dt, tip, j.fold > .3 ? 0 : smoothstep(Math.abs(j.v), 9, 20) * (calm ? .6 : 1), side); }
    // the ring in the air when it boosts
    j.boom += dt; const u = j.boom / .75, on = u < 1; j.ring.visible = j.haze.visible = on; if (on) { const o = 1 - (1 - u) ** 3; j.ring.scale.setScalar(.5 + o * 2.6); j.ring.material.opacity = (calm ? .2 : .5) * (1 - u) ** 1.5; j.haze.scale.set(.5 + o * 1.7, .5 + o * 1.7, .6 + o * 1.6); j.haze.material.opacity = (calm ? .1 : .3) * (1 - u) ** 2; }
    j.root.visible = j.seen = true;
  }
  return {
    S, live,
    // monkeys: everyone you can see, you first
    update(dt, me, monkeys) {
      for (const [m, j] of live) if (!m.ride?.jet || !monkeys.includes(m)) drop(m, j);
      for (const m of monkeys) { if (!m.ride?.jet) continue; let j = live.get(m); if (!j) { j = spare.pop() ?? create(); j.seen = false; j.count = null; j.boom = 9; j.burn = 0; j.legs = 1; m.root.add(j.root); scene.add(j.ring, j.haze, ...j.trails.map(t => t.mesh)); live.set(m, j); } pose(j, m, dt, m === me); }
    },
    warmed() { for (const p of parts) if (!live.size) p.removeFromParent(); },
    // Turns a point and two directions with the jet: they are worked out for one that flies level
    turn(r, at, yaw, p, ...ways) { const j = r.lean; if (!j) return; q1.setFromAxisAngle(UP, yaw); q2.setFromEuler(e1.set(j.pitch, 0, j.roll)); q2.premultiply(q1).multiply(q1.invert()); p.sub(at); p.y -= PIVOT; p.applyQuaternion(q2); p.y += PIVOT; p.add(at); for (const w of ways) w.applyQuaternion(q2); },
  };
}
const BLUE = new T.Color(0x3f8cff);
