// The way out of Level 4 (carnival.js): the Ferris wheel takes you to the top, breaks off, rolls through the fence and down the mountain, into the snow of Level 5.
// This file says where the wheel is at every moment and draws the mountainside. The wheel's own place never changes: once it rolls, the carnival and the mountain are moved past it. So nobody in it is ever out of step with the others.
import * as T from 'three';
import { O, WHEEL } from './carnival-plan.js';
import { Pile, n3, boulder } from './hollow.js';

const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v(0, 1, 0);
let seed = 7793; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
export const HUB = { x: WHEEL.x, y: WHEEL.r + 2.2, z: WHEEL.z }, AIR = new T.Color(0x1d2c44); // the middle of the wheel while it stands, and the air out on the mountain
const ROLL = WHEEL.r + 1.45, EDGE = O.x + O.edge - .6, BERM = 1.55; // how far the wheel reaches with its cars, where the lot ends, and how high its bank is

// ---- the mountainside, east of the lot. d: metres past the edge, l: metres to the north of where the wheel falls
const steep = d => { if (d < 1.2) return 0; const cliff = -7 * smoothstep(d, 1.2, 7), s = Math.max(0, d - 5.5), e = Math.max(0, d - 100), f = Math.min(e, 30); return cliff - .7 * (Math.min(s, 94.5) + f - f * f / 60); }, hump = (d, a, h, w) => h * Math.exp(-(((d - a) / w) ** 2));
export function slope(d, l) { const off = smoothstep(Math.abs(l), 5, 13), wall = Math.max(0, Math.abs(l) - 15); return BERM + steep(d) + hump(d, 52, 2.6, 7) + hump(d, 82, 3, 7) + 4.6 * Math.exp(-(((d - 141) / 6) ** 2) - ((l - 3) / 9) ** 2) + (off * (2.6 * n3(d * .09, 3, l * .09) + 1.1 * n3(d * .24, 8, l * .24)) + .034 * wall ** 1.6) * smoothstep(d, 0, 20); }
const lot = x => clamp((Math.abs(x - O.x) - O.r) * .5, 0, 1.6), ground = x => x < EDGE ? lot(x) : slope(x - EDGE, 0);
export function floor(p) { const d = p.x - EDGE; return d < 0 ? Math.min(1.6, Math.max(0, (Math.hypot(p.x - O.x, p.z - O.z) - O.r) * .5)) : slope(d, WHEEL.z - p.z); }

// ---- the trip, worked out once: up and over the top, a jolt, a drop, and then as a big wheel rolls
export const START = 1, STALL = 7.4, SNAP = 9.4, TURN = .47; // when it starts to turn, when it stops with the first of you just over the top, when it breaks off, and how fast it turns (radians a second)
const rest = x => { let y = -1e9; for (let k = -12; k <= 12; k++) { const a = k / 12 * ROLL * .97; y = Math.max(y, ground(x + a) + Math.sqrt(ROLL * ROLL - a * a)); } return y; }; // how high the middle of the wheel is when it stands on the ground
const up = u => { const a = clamp(u - START, 0, 1.6), e = clamp(u - (STALL - 1.4), 0, 1.4); return -TURN * (a * a / 3.2 + Math.max(0, Math.min(u, STALL - 1.4) - START - 1.6) + e - e * e / 2.8); };
const STEP = 1 / 60, PATH = []; export const HITS = []; { let x = HUB.x, y = HUB.y, a = 0, b = 0, turn = up(99), last = -99; for (let i = 0; i < 1500 && x < EDGE + 128; i++) {
  if (i > 24) a += (x < EDGE ? 2.7 : 0) * STEP; b -= 9.8 * STEP; x += a * STEP; y += b * STEP; const g = rest(x), m = (rest(x + .5) - rest(x - .5)), k = Math.hypot(1, m), down = y <= g;
  if (down) { y = g; const along = (a + b * m) / k, into = (b - a * m) / k; if (into < -2 && i - last > 14) { HITS.push({ t: SNAP + i * STEP, k: Math.min(1, -into / 11) }); last = i; } const s = Math.min(along * (into < -2 ? .95 : .9995), 21), h = into < -2 ? Math.min(-into * .3, 3.6) : 0; a = (s - h * m) / k; b = (s * m + h) / k; }
  turn -= Math.hypot(a, down ? b : 0) / ROLL * STEP; PATH.push([x - HUB.x, y - HUB.y, turn, Math.hypot(a, b)]); } }
const when = x => SNAP + PATH.findIndex(p => p[0] + HUB.x >= x) * STEP;
export const FENCE = when(O.x + O.r - ROLL * .72), OVER = when(EDGE - 2), LANDED = SNAP + PATH.length * STEP, CRASHED = LANDED + 2.9; // when it goes through the fence, over the edge, into the snowdrift at the bottom, and when it lies still there
// Where the wheel is u seconds after the ride began: how far it has come, how far it has turned, and how fast it goes
export function rolling(u, out) { out.lean = 0; if (u < SNAP) { out.x = out.y = 0; out.v = 0; out.turn = up(u) + (u > STALL ? .016 * Math.sin((u - STALL) * 9) * Math.exp(-(u - STALL) * 1.3) : 0); return out; } const p = PATH[Math.min(PATH.length - 1, Math.floor((u - SNAP) / STEP))]; [out.x, out.y, out.turn, out.v] = p;
  if (u > LANDED) { const e = u - LANDED, k = 1 - Math.exp(-e / .42), go = p[3] * .42 * k, a = Math.max(0, e - .35), f = Math.min(1, a / 1.15) ** 2; out.x += go; out.y -= 2.3 * k; out.turn -= go / ROLL; out.v *= 1 - k; out.lean = -.42 * (f < 1 ? f : 1 - .13 * Math.abs(Math.sin((a - 1.15) * 7)) * Math.exp(-(a - 1.15) * 3.2)); } return out; } // it ploughs into the drift, sinks in and tips over
const CARS = WHEEL.cars, TAU = 6.2832; export const rim = (i, turn, out = v()) => { const a = i / CARS * TAU + turn; return out.set(HUB.x + Math.cos(a) * WHEEL.r, HUB.y + Math.sin(a) * WHEEL.r, HUB.z); };
export const seatOf = (k, turn, out) => { rim(7 - k, turn, out); out.y -= 1.32; out.z += .08; return out; }; // where the one in seat k sits. The first car is the one at the bottom, and the others are ahead of it

// Where something is that hangs at (x, y) from the middle of the wheel, now that the wheel leans. shift: how far the map has been moved
export function hang(at, shift, out) { const c = Math.cos(at.lean), s = Math.sin(at.lean), x = out.x - HUB.x, y = out.y - HUB.y, z = out.z - HUB.z; return out.set(HUB.x + x + at.x - shift.x, HUB.y + at.y - shift.y + (y + ROLL) * c - z * s - ROLL, HUB.z + (y + ROLL) * s + z * c); }

// ---- the fall, as you see it in a headset: your car has come off and falls beside the wheel, straight and evenly, because a seat that goes round with the wheel would make you sick. Also worked out once
export const CUT = SNAP + 1.3, FALL = FENCE - .3, BESIDE = 9, LOOK = Math.PI / 2 + .42; // when it cuts away from the top, where in the trip it goes on, how far beside the wheel you fall, and which way you look
const CAR = (() => { const T0 = FALL - 2, n = Math.ceil((CRASHED + 2 - T0) / STEP), xs = [], ys = [], w = {}; for (let i = 0; i < n; i++) { const u = T0 + i * STEP; rolling(Math.max(SNAP, u), w); const x = HUB.x + w.x - 9; let y = -1e9; for (let k = -3; k <= 3; k++) y = Math.max(y, x + k < EDGE ? ground(x + k) : slope(x + k - EDGE, -BESIDE)); xs.push(x); ys.push(y); }
  const G = Array.from({ length: 81 }, (_, i) => Math.exp(-(((i - 40) / 24) ** 2))), sum = G.reduce((a, b) => a + b), soft = (a, i) => { let s = 0; for (let k = 0; k < 81; k++) s += G[k] * a[clamp(i + k - 40, 0, n - 1)]; return s / sum; };
  return { T0, at: xs.map((_, i) => { const u = T0 + i * STEP, x = soft(xs, i), e = smoothstep(u, LANDED - .9, LANDED + .8), y = soft(ys, i) + lerp(5 + 8 * (1 - smoothstep(u, FALL - .4, OVER + 1.2)), .2, e); return [x, lerp(y, slope(x - EDGE, -BESIDE) + .2, smoothstep(u, LANDED + .3, LANDED + 1.2))]; }) }; })();
export function falling(u, out) { const f = clamp((u - CAR.T0) / STEP, 0, CAR.at.length - 1.001), i = Math.floor(f), a = CAR.at[i], b = CAR.at[i + 1]; return out.set(lerp(a[0], b[0], f - i), lerp(a[1], b[1], f - i), HUB.z + BESIDE); }

// ---- drawing the mountainside
export function buildMountain({ group, glow, coarse }) {
  const side = new T.Group(); side.visible = false; group.add(side); const uAt = { value: v() }, SNOW = [.70, .76, .84], ROCK = (x, y, z) => { const t = .6 + .5 * n3(x * .7, y * .7, z * .7); return [.13 * t, .135 * t, .15 * t]; };
  // moonlight, and the light of the wheel itself. shift: the map moves, so the light is worked out in the map's own space
  const lit = (mat) => { mat.onBeforeCompile = s => { s.uniforms.uAt = uAt; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;').replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 q=vec4(transformed,1.);vec3 n=normal;
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
      #endif
      vW=(modelMatrix*q).xyz;vN=normalize(mat3(modelMatrix)*n);}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;uniform vec3 uAt;').replace('#include <opaque_fragment>', `
      vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 q=uAt-vW;float r2=dot(q,q),sn=smoothstep(.3,.6,diffuseColor.r);
      vec3 lit=vec3(.36,.50,.80)*(.17+.09*n.y+.62*max(dot(n,normalize(vec3(-.42,.62,.62))),0.))+vec3(1.,.62,.46)*(.35+.65*max(dot(n,q)/sqrt(r2),0.))*1.1/(1.+max(r2-90.,0.)*.006);
      outgoingLight=diffuseColor.rgb*lit;
      #include <opaque_fragment>`); }; mat.customProgramCacheKey = () => 'mountain'; return mat; }, snowM = lit(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  const at = (d, l) => ({ x: EDGE + d, z: HUB.z - l }), M = new T.Matrix4(), q = new T.Quaternion();
  { const nd = coarse ? 56 : 78, nl = coarse ? 36 : 52, D = 190, L = 96, l0 = j => { const l = j / nl * 2 - 1; return Math.sign(l) * Math.abs(l) ** 1.4; }, pos = [], idx = []; for (let i = 0; i <= nd; i++) for (let j = 0; j <= nl; j++) { const d = i ? D * ((i - 1) / (nd - 1)) ** 1.35 : -26, b = l0(j) * L, p = at(d, b); pos.push(p.x, slope(Math.max(0, d), b) - .06, p.z); if (i && j && (i > 1 || Math.abs(HUB.z - O.z - L * (l0(j) + l0(j - 1)) / 2) > O.edge - 1)) { const a = (i - 1) * (nl + 1) + j - 1, c = a + nl + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(nl * 20) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
    side.add(new Pile().add(g, (x, y, z, ny) => { const k = smoothstep(ny + .12 * n3(x * .4, y * .4, z * .4), .60, .74) * smoothstep(x - EDGE + 3 * n3(x * .3, 1, z * .3) + 2 * n3(x, 1, z), -1, 5), r = ROCK(x, y, z), t = .9 + .14 * n3(x * .3, 0, z * .3); return [0, 1, 2].map(i => lerp(r[i], SNOW[i] * t, k)); }).mesh(snowM)); }
  { const p = new Pile(); for (let i = 0; i < 44; i++) { const d = R(6, 124), l = (i % 2 ? 1 : -1) * R(6.5, 40), r = R(.8, 3), c = at(d, l); p.add(boulder(c.x, slope(d, l) - r * .25, c.z, r, r * R(.8, 1.3), R(0, 9)), (x, y, z, ny) => { const k = smoothstep(ny, .35, .7), t = ROCK(x, y, z); return [0, 1, 2].map(i => lerp(t[i], SNOW[i], k)); }); } side.add(p.mesh(snowM)); }
  { const p = new Pile(), tiers = 5, n = 9; p.tube([v(0, -.8, 0), v(0, 1.6, 0)], [.22, .17], 6, () => [.09, .065, .05]); for (let i = 0; i < tiers; i++) { const y = 1.1 + i * 1.15, r = 2.0 * (1 - i / (tiers + .6)), g = new T.ConeGeometry(r, 1.9, n, 2, true), a = g.attributes.position; for (let k = 0; k < a.count; k++) if (a.getY(k) < -.9 && k % 2) a.setXYZ(k, a.getX(k) * .72, a.getY(k) + .22, a.getZ(k) * .72); g.computeVertexNormals(); p.add(g.rotateY(i).translate(0, y + .95, 0), (x, yy) => { const s = smoothstep(yy - y, .35, .9); return [lerp(.03, .66, s), lerp(.075, .72, s), lerp(.07, .80, s)]; }); }
    const trees = []; for (let i = 0; i < 900 && trees.length < (coarse ? 90 : 140); i++) { const d = R(9, 160), near = R() < .5, l = near ? -R(47, 74) : R(6.5, 60);  /* none between you and the camera */ if (trees.some(t => Math.hypot(t.d - d, t.l - l) < 3)) continue; trees.push({ d, l }); } const m = new T.InstancedMesh(p.mesh(snowM).geometry, snowM, trees.length); trees.forEach((t, i) => { const c = at(t.d, t.l), s = R(1, 2.1); m.setMatrixAt(i, M.compose(v(c.x, slope(t.d, t.l), c.z), q.setFromAxisAngle(UP, R(0, 6)), v(s, s * R(.95, 1.2), s))); }); m.frustumCulled = false; side.add(m); }
  // Peaks all around, always as far away as the sky
  const peaks = (() => { const N = 96, pos = [], idx = []; for (let j = 0; j < 4; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, k = i % N, h = 16 + 26 * Math.abs(n3(k * .37, 4, 1)) + 20 * Math.max(0, n3(k * .11, 9, 2)) + (k % 2 ? 5 : 0), y = [-110, -34, .45 * h - 12, h][j], r = [148, 148, 141 + 8 * n3(k * .8, j, 5), 154][j]; pos.push(Math.cos(a) * r, y + (j === 2 ? 9 * n3(k * .6, 2, 2) : 0), Math.sin(a) * r); if (i && j) { const b = (j - 1) * (N + 1) + i - 1, c = b + N + 1; idx.push(b, c, b + 1, b + 1, c, c + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); const n = f.attributes.normal, p = f.attributes.position, c = [], lo = v(AIR.r, AIR.g, AIR.b); for (let i = 0; i < p.count; i++) { const s = Math.abs(n.getX(i) * .5 + n.getZ(i) * .62 + n.getY(i) * .5), k = smoothstep(p.getY(i), -30, 34), b = .035 + .16 * s; c.push(lerp(lo.x, b * .62, k), lerp(lo.y, b * .82, k), lerp(lo.z, b * 1.22, k)); } f.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(f, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })); m.frustumCulled = false; side.add(m); return m; })();
  // Snow in the air, and the snow the wheel throws up
  const N = coarse ? 260 : 520, fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); const flakes = new T.Points(fg, new T.PointsMaterial({ map: glow, color: 0xdfeaf8, size: .11, transparent: true, opacity: .8, depthWrite: false, fog: false })); flakes.frustumCulled = false; side.add(flakes); const homes = Array.from({ length: N }, () => [R(0, 40), R(0, 24), R(0, 40)]);
  const cloud = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(.45, '#ffffffc0'); k.addColorStop(1, '#ffffff00'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const puffs = Array.from({ length: 48 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: cloud, color: 0xd2deef, transparent: true, opacity: 0, depthWrite: false })); s.life = 1; s.vel = v(); side.add(s); return s; }); let next = 0, puffT = 0;
  const wrap = (a, n) => ((a % n) + n) % n;

  // p: where the wheel is (rolling), eye: where you look from, in the map's own space. Without p it is all put away
  function update(dt, t, p, eye, calm, crash, car) { // crash: seconds since it hit the drift. car: where your own car hits the snow, if you fall in one
    side.visible = !!p; if (!p) { for (const s of puffs) { s.life = 1; s.material.opacity = 0; } return; }
    const d = HUB.x + p.x - EDGE, show = smoothstep(d, -24, 4), low = HUB.y + p.y - ROLL; uAt.value.set(HUB.x + p.x - (p.sx ?? p.x), HUB.y + p.y - (p.sy ?? p.y), HUB.z); peaks.position.set(eye.x, Math.min(0, eye.y + 40), eye.z); peaks.material.color.setScalar(lerp(.2, 1, show)); flakes.material.opacity = .8 * show;
    const a = fg.attributes.position; homes.forEach(([x, y, z], i) => a.setXYZ(i, eye.x + wrap(x + (calm ? 0 : t * .8) - eye.x, 40) - 20, eye.y + wrap(y - (calm ? 0 : t * 1.4) - eye.y, 24) - 12, eye.z + wrap(z - eye.z, 40) - 20)); a.needsUpdate = true;
    puffT -= dt; if (!(crash > 0) && d > 2 && puffT < 0 && !calm && low - ground(HUB.x + p.x) < 2.2) { puffT = .05; const s = puffs[next = (next + 1) % puffs.length]; s.life = s.big = 0; s.position.set(HUB.x + p.x - R(0, 4), low + 1, HUB.z + R(-1.4, 1.4)); s.vel.set(p.v * .25, R(2, 5) - p.v * .12, R(-3, 3)); }
    if (crash > 0 && crash < 1.9 && puffT < 0) { puffT = .016; const two = car && next % 2, big = crash < .8 || crash > 1.45, s = puffs[next = (next + 1) % puffs.length]; if (big) { s.life = 0; s.big = two ? .5 : 1; s.position.set(two ? car.x + R(1, 4) : HUB.x + p.x + R(-7, 9), two ? car.y + .2 : low + R(1, 4), two ? car.z + R(-3, 3) : HUB.z + R(-3, 5) - (crash > 1.4 ? 5 : 0)); s.vel.set(R(-7, 12), R(6, 17) * (two ? .35 : 1), R(-9, 11)); } }
    for (const s of puffs) if (s.life < 1) { s.life = Math.min(1, s.life + dt * 1.1); if (s.big) s.vel.y -= 13 * dt * s.big; s.position.addScaledVector(s.vel, dt); s.scale.setScalar((2.2 + 8 * s.life) * (1 + .5 * (s.big || 0))); s.material.opacity = (s.big ? .8 : .3) * (1 - s.life); }
  }
  return { side, update };
}
