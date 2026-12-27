// Quake, an ability of the owner alone, after a man in a story who could make the whole world shake with his fists.
// Your body and fist start to vibrate until the ground trembles and small stones hop. Then you punch the air, and it cracks like a
// window: white cracks run out from your fist, the pieces fall out, and shockwaves fly on the way you punched and tear up the ground.
// Whoever they reach is thrown off their feet, by the same rules as the punch (punch.js). Nobody is hurt.
// powers.js runs it like the other powers. Nothing blinks, and in VR nothing here moves your view: there you feel it in the controller.
import * as T from 'three';

export const QUAKE = { charge: .7, least: .35, held: 8, far: 22, speed: 21, tail: 4, burst: .5, stay: 3.6, fast: 2.6 }; // seconds to charge, the least before a real punch counts in VR, how long a fist can stay charged, metres, metres a second, how deep the wave is, when the pieces fall out, how long the ground stays torn, and how fast a hand has to punch in VR (metres a second)
const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v(0, 1, 0), FRONT = v(0, 0, 1), rnd = (a = 1, b = -a) => b + Math.random() * (a - b);
const wide = d => .9 + d * .085, PALE = 0xdff4ff, SIZE = 1.75, END = '\n#include <colorspace_fragment>\n}';

// The broken window, one metre in radius: the cracks as thin bands, and the pieces of glass between them. It is the same every time, only turned
function shapes() {
  let seed = 11; const R = (a = 1, b = -a) => { seed = (seed * 16807) % 2147483647; return b + seed / 2147483647 * (a - b); }, N = 15, RINGS = [.13, .33, .61, 1], bowl = p => { p.z = -.16 * (p.x * p.x + p.y * p.y); return p; };
  const at = Array.from({ length: N }, (_, i) => { const u = (i + R(.3)) / N * Math.PI * 2; return RINGS.map((r, j) => { const w = u + R(.07), q = r * (1 + R([.3, .34, .27, .2][j])); return bowl(v(Math.cos(w) * q, Math.sin(w) * q)); }); });
  const mid = (p, q, k) => { const l = p.distanceTo(q) * k, m = p.clone().lerp(q, R(.62, .38)); m.x += R(l); m.y += R(l); return bowl(m); }, spoke = at.map(l => l.slice(1).map((p, j) => mid(l[j], p, .17))), arc = at.map((l, i) => l.map((p, j) => mid(p, at[(i + 1) % N][j], .06)));
  const pos = [], edge = [], idx = [], band = (p, q, w0, w1) => { const n = v(p.y - q.y, q.x - p.x).normalize(), o = pos.length / 3; for (const [c, w] of [[p, w0], [q, w1]]) for (const s of [-1, 1]) { pos.push(c.x + n.x * w * s, c.y + n.y * w * s, c.z); edge.push(s); } idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }, thick = p => .02 * (1 - .72 * Math.min(1, p.length()));
  const line = (...l) => { for (let i = 1; i < l.length; i++) band(l[i - 1], l[i], thick(l[i - 1]), thick(l[i])); };
  at.forEach((l, i) => { line(v(), l[0]); for (let j = 0; j < 3; j++) line(l[j], spoke[i][j], l[j + 1]); for (let j = 0; j < 4; j++) if (R(1, 0) < [1, .85, .66, .3][j]) line(l[j], arc[i][j], at[(i + 1) % N][j]);
    let p = l[3], u = Math.atan2(p.y, p.x); for (let n = 0, k = 2 + (i % 3); n < k; n++) { u += R(.2); const q = bowl(v(p.x + Math.cos(u) * .15, p.y + Math.sin(u) * .15)); band(p, q, .008 * (1 - n / k), .008 * (1 - (n + 1) / k)); if (n === 0) { const w = u + (i % 2 ? .8 : -.8); band(q, bowl(v(q.x + Math.cos(w) * .13, q.y + Math.sin(w) * .13)), .005, .0005); } p = q; } }); // thin ends that run on by themselves
  const cracks = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)).setAttribute('edge', new T.Float32BufferAttribute(edge, 1)).setIndex(idx);
  const P = [], C = [], K = []; const pane = l => { const c = l.reduce((s, p) => s.add(p), v()).divideScalar(l.length), k = [R(1, 0), R(1, 0), R(1, 0)]; l.forEach((p, i) => { for (const q of [c, p, l[(i + 1) % l.length]]) { P.push(q.x, q.y, q.z); C.push(c.x, c.y, c.z); K.push(...k); } }); };
  at.forEach((l, i) => { const n = at[(i + 1) % N], a = arc[i], s = spoke[i], t = spoke[(i + 1) % N]; pane([v(), l[0], a[0], n[0]]); for (let j = 0; j < 3; j++) pane([l[j], s[j], l[j + 1], a[j + 1], n[j + 1], t[j], n[j], a[j]]); });
  return { cracks, panes: new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(P, 3)).setAttribute('mid', new T.Float32BufferAttribute(C, 3)).setAttribute('luck', new T.Float32BufferAttribute(K, 3)) };
}

export function createQuake({ scene, light, smoke, ring, play, punch, floorAt, calm, slow, eye }) {
  const a = v(), b = v(), c = v(), m4 = new T.Matrix4(), q = new T.Quaternion(), hidden = (o, order = 0) => { o.visible = false; o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; }, many = (n, f) => { for (let i = 0; i < Math.ceil(n * slow); i++) f(i); };
  const pool = (list, make) => { let x = list.find(x => !x.busy); if (!x) list.push(x = make()); x.busy = true; x.t = 0; return x; }, mat = (uniforms, vertexShader, fragmentShader, more) => new T.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader, fragmentShader: fragmentShader + END, transparent: true, depthWrite: false, side: T.DoubleSide, ...more });

  // ---- the crack in the air. down is where the ground is, seen from the crack
  const { cracks, panes } = shapes(), windows = [];
  const makeWindow = () => ({
    lines: hidden(new T.Mesh(cracks, mat({ grow: 0, k: 0 }, 'attribute float edge;varying float e;varying float r;varying float d;void main(){e=edge;r=length(position.xy);vec4 p=modelViewMatrix*vec4(position,1.);d=length(p.xyz);gl_Position=projectionMatrix*p;}',
      'uniform float grow;uniform float k;varying float e;varying float r;varying float d;void main(){if(r>grow)discard;float w=abs(e),core=1.-smoothstep(.3,.62,w);vec3 col=mix(vec3(.10,.24,.42),vec3(1.),core);float a=mix(.6*(1.-smoothstep(.6,1.,w)),1.,core)*k*smoothstep(.25,.8,d);gl_FragColor=vec4(col,a);')), 4),
    glass: hidden(new T.Mesh(panes, mat({ grow: 0, k: 0, s: 0, down: v(0, -1, 0) }, `attribute vec3 mid;attribute vec3 luck;uniform float s;uniform vec3 down;varying vec3 l;varying float r;varying float d;varying float g;varying float f;
vec3 spin(vec3 p,vec3 x,float u){return p*cos(u)+cross(x,p)*sin(u)+x*dot(x,p)*(1.-cos(u));}
void main(){l=luck;r=length(mid.xy);float t=max(0.,s-r*.16-luck.x*.07);vec3 x=normalize(luck-.5+vec3(.01)),tilt=normalize(vec3((luck.xy-.5)*.7,1.));float u=t*(4.+7.*luck.z);
vec3 p=mid+spin(position-mid,x,u)*(1.-.25*min(t,1.))+vec3(mid.xy*(.7+luck.y)*t,(1.1+2.2*luck.x)*t)+down*(2.4*t*t);f=1.-smoothstep(.45,1.,t);vec4 q=modelViewMatrix*vec4(p,1.);d=length(q.xyz);vec3 n=normalize(normalMatrix*spin(tilt,x,u));g=abs(dot(n,normalize(q.xyz)));gl_Position=projectionMatrix*q;}`,
      'uniform float grow;uniform float k;varying vec3 l;varying float r;varying float d;varying float g;varying float f;void main(){if(r>grow)discard;float shine=pow(g,26.);vec3 col=mix(vec3(.62,.82,.96),vec3(1.),clamp(shine+l.y*.4,0.,1.));float a=(.08+.3*l.x*l.x*l.x+.6*shine*l.z+.25*pow(1.-g,3.))*k*f*smoothstep(.25,.9,d);gl_FragColor=vec4(col,a);')), 3),
  });
  function smash(p, way, size, turn, late = 0) { const w = pool(windows, makeWindow); w.t = -late; w.size = size; for (const o of [w.lines, w.glass]) { o.position.copy(p); o.quaternion.setFromUnitVectors(FRONT, way).multiply(q.setFromAxisAngle(FRONT, turn)); } w.glass.material.uniforms.down.value.set(0, -1, 0).applyQuaternion(w.glass.quaternion.clone().invert()); return w; }
  function glass(w, dt) {
    w.t += dt; const t = Math.max(w.t, 0), grow = 1.5 * (1 - (1 - clamp(t / .2, 0, 1)) ** 3), s = Math.max(0, t - QUAKE.burst), L = w.lines.material.uniforms, G = w.glass.material.uniforms, shiver = calm ? 0 : .012 * Math.sin(t * 95) * (1 - smoothstep(t, 0, QUAKE.burst));
    L.grow.value = G.grow.value = grow; L.k.value = 1 - smoothstep(s, .02, .32); G.k.value = 1; G.s.value = s; for (const o of [w.lines, w.glass]) { o.scale.setScalar(w.size * (1 + shiver)); o.visible = w.t > 0; } w.lines.visible &&= s < .34; if (s > 1.35) w.busy = w.lines.visible = w.glass.visible = false;
  }

  // ---- shells of shaken air: round the fist and the body while they vibrate, and cut from a ball as the wave that flies
  const HAZE = ['uniform float t;varying vec3 n;varying vec3 e;varying vec3 o;varying float d;void main(){o=position;vec4 p=modelViewMatrix*vec4(position*(1.+.012*sin(position.y*24.+t*60.)),1.);n=normalMatrix*normal;e=-p.xyz;d=length(p.xyz);gl_Position=projectionMatrix*p;}', 'uniform float t;uniform float k;uniform float cap;varying vec3 n;varying vec3 e;varying vec3 o;varying float d;void main(){float f=1.-abs(dot(normalize(n),normalize(e))),z=acos(clamp(o.z,-1.,1.));float w=.5+.5*sin(z*30.-t*22.);float a=mix(pow(f,2.6)*.95+.04,(.12+.5*pow(f,1.6))*(.45+.55*w)*(1.-smoothstep(.72,1.,z/1.15))*(.35+.65*smoothstep(.0,.7,z)),cap);gl_FragColor=vec4(mix(vec3(.66,.86,1.),vec3(1.),f),a*k*smoothstep(.3,1.3,d));'];
  const ball = new T.SphereGeometry(1, 40, 26), cap = new T.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, 1.15).rotateX(Math.PI / 2), airs = [], makeAir = shape => hidden(new T.Mesh(shape, mat({ t: 0, k: 0, cap: +(shape === cap) }, ...HAZE)), 2);
  const breath = p => { const x = pool(airs, () => ({ o: makeAir(ball) })); x.o.position.copy(p); x.life = .55; };
  const sets = [], makeSet = () => ({ fist: makeAir(ball), waves: [0, 1, 2].map(() => makeAir(cap)) }), hush = x => { if (x) { x.busy = false; for (const o of [x.fist, ...x.waves]) o.visible = false; } };

  // ---- torn ground: jagged lines that run along under the wave
  const tears = []; const tearMat = () => mat({ front: 0, k: 1 }, 'attribute float edge;attribute float far;varying float e;varying float f;varying float d;void main(){e=edge;f=far;vec4 p=modelViewMatrix*vec4(position,1.);d=length(p.xyz);gl_Position=projectionMatrix*p;}', 'uniform float front;uniform float k;varying float e;varying float f;varying float d;void main(){if(f>front)discard;float w=abs(e);vec3 col=mix(vec3(.018,.014,.013),vec3(.30,.27,.24),smoothstep(.45,.8,w));gl_FragColor=vec4(col,k*(1.-smoothstep(.72,1.,w))*.92);', { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  function tear(k) {
    const side = b.crossVectors(UP, k.flat).normalize().clone(), pos = [], edge = [], far = [], idx = []; k.path = []; let y = k.foot;
    for (let d = 0; d <= k.far; d += .5) { const f = floorAt(k.pos.x + k.flat.x * d, k.pos.z + k.flat.z * d, y + .5); if (f < y - 1.4) break; y = f; k.path.push([d, f]); } const most = k.path.at(-1)?.[0] ?? 0;
    const run = (d, s, drift, w, length) => { const o = pos.length / 3; let n = 0; for (const stop = Math.min(d + length, most); d < stop; d += rnd(.55, .25), n++) { const u = 1 - (d / stop) ** 3, x = k.pos.x + k.flat.x * d + side.x * s, z = k.pos.z + k.flat.z * d + side.z * s, f = k.path[Math.min(k.path.length - 1, Math.round(d * 2))][1], y = floorAt(x, z, f + .4); if (Math.abs(y - f) > .6) break; const h = w * u * rnd(1.25, .7) + .004; for (const e of [-1, 1]) { pos.push(x + side.x * h * e, y + .025, z + side.z * h * e); edge.push(e); far.push(d); } if (n) idx.push(o + n * 2 - 2, o + n * 2 - 1, o + n * 2, o + n * 2, o + n * 2 - 1, o + n * 2 + 1); if (w > .06 && Math.random() < .38) twigs.push([d, s, Math.sign(rnd()) * rnd(.42, .2)]); s = clamp(s + drift + rnd(.2), -wide(d), wide(d)); } }, twigs = [];
    run(.4, 0, 0, .085, 99); run(.9, -.3, -.035, .065, 99); run(.9, .3, .035, .065, 99); for (const [d, s, w] of twigs) run(d, s, w, .035, rnd(2.4, 1.1)); if (!idx.length) return;
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)).setAttribute('edge', new T.Float32BufferAttribute(edge, 1)).setAttribute('far', new T.Float32BufferAttribute(far, 1)).setIndex(idx), x = pool(tears, () => ({ o: hidden(new T.Mesh(g, tearMat())) })); if (x.o.geometry !== g) { x.o.geometry.dispose(); x.o.geometry = g; } x.o.visible = true; x.far = k.far;
  }

  // ---- small stones that hop on trembling ground and fly up when the wave comes by. They shrink away close to your eyes
  const MOST = 70, stones = [], rocks = hidden(new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: 0x81766a, roughness: 1, flatShading: true }), MOST)); rocks.count = 0; rocks.castShadow = true;
  const stone = (x, z, y, vel, size) => { const f = floorAt(x, z, y + .4); if (Math.abs(f - y) > .7) return; if (stones.length >= MOST) stones.shift(); stones.push({ p: v(x, f + size, z), v: vel, s: size, q: new T.Quaternion().random(), w: v(rnd(), rnd(), rnd()).normalize(), spin: rnd(11, 4), t: 0, life: rnd(1.7, 1) }); };
  const dusty = (p, n, push, size) => many(n, () => smoke.add(a.copy(p).add(b.set(rnd(.5), rnd(.2, 0), rnd(.5))), v(rnd(push), rnd(1.5, .3), rnd(push)), size * rnd(1.2, .8), Math.random() < .5 ? 0xcdbfae : 0xe6ddd0, rnd(1.3, .8), { grow: 1.8, drag: 1.6, alpha: .27 }));

  function tick(dt) { // what goes on after the punch is over
    for (const w of windows) if (w.busy) glass(w, dt);
    for (const x of airs) if (x.busy) { x.t += dt; const u = x.t / x.life, M = x.o.material.uniforms; x.o.visible = u < 1; x.o.scale.setScalar(lerp(.3, 1.35, 1 - (1 - Math.min(u, 1)) ** 2)); M.t.value = calm ? 0 : x.t; M.k.value = .5 * smoothstep(u, 0, .2) * (1 - smoothstep(u, .3, 1)); if (u >= 1) x.busy = false; }
    for (const x of tears) if (x.busy) { x.t += dt; const M = x.o.material.uniforms; M.front.value = x.t * QUAKE.speed; M.k.value = 1 - smoothstep(x.t, QUAKE.stay - 1.2, QUAKE.stay); if (x.t > QUAKE.stay) x.busy = x.o.visible = false; }
    let n = 0; for (let i = stones.length - 1; i >= 0; i--) { const e = stones[i]; e.t += dt; if (e.t > e.life) { stones.splice(i, 1); continue; } e.v.y -= 9.8 * dt; e.p.addScaledVector(e.v, dt); if (e.v.y < 0) { const f = floorAt(e.p.x, e.p.z, e.p.y + .3) + e.s * .7; if (e.p.y < f) { e.p.y = f; e.v.multiplyScalar(.45); e.v.y *= -.7; e.spin *= .4; } } e.q.premultiply(q.setFromAxisAngle(e.w, e.spin * dt)); rocks.setMatrixAt(n++, m4.compose(e.p, e.q, a.setScalar(e.s * (1 - smoothstep(e.t, e.life - .35, e.life)) * smoothstep(e.p.distanceTo(eye), .5, 1.6) + .001))); }
    if (n || rocks.count) { rocks.count = n; rocks.visible = n > 0; rocks.instanceMatrix.needsUpdate = true; }
  }

  // One of each from the start, so that the graphics card has them ready before the first punch (prewarm in game.js)
  windows.push(makeWindow()); airs.push({ o: makeAir(ball) }); sets.push(makeSet()); tears.push({ o: hidden(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(9, 3)).setAttribute('edge', new T.Float32BufferAttribute(3, 1)).setAttribute('far', new T.Float32BufferAttribute(3, 1)), tearMat())) });

  const knuckles = (m, arm, out) => out.copy(m.arms[arm].target).addScaledVector(m.arms[arm].dir, .1);
  return {
    knuckles, tick, windows, tears, stones,
    start(k) { k.x = pool(sets, makeSet); k.at = k.pos.clone(); k.beat = 0; k.foot = k.pos.y; k.live = 0; play('quake', k.pos, .8); },
    // The fist and the body vibrate. mk: the monkey whose fist it is
    run(k, dt, mk) {
      const { x } = k, F = x.fist.material.uniforms; if (!k.stage) {
        const g = smoothstep(k.t, 0, QUAKE.charge), r = mk.root.position; knuckles(mk, k.arm, k.at); k.foot = floorAt(r.x, r.z, r.y + .3); x.fist.visible = true; x.fist.position.copy(k.at); x.fist.scale.setScalar(lerp(.1, .3, g) * (calm ? 1 : 1 + .07 * Math.sin(k.t * 80))); F.t.value = calm ? 0 : k.t; F.k.value = g;
        if ((k.beat -= dt) < 0) { k.beat = .24; breath(a.copy(r).setY(r.y + .45)); ring(a.copy(r).setY(k.foot), 0x6f9dbd, 1.4 + 1.6 * g, .6); many(3 + 4 * g, () => { const u = rnd(Math.PI), d = rnd(2.2, .5); stone(r.x + Math.sin(u) * d, r.z + Math.cos(u) * d, k.foot, v(rnd(.3), lerp(1, 2.5, g) * rnd(1.1, .6), rnd(.3)), rnd(.045, .018)); }); if (k.mine) k.pulse?.(.25 + .5 * g, 90); }
        if (Math.random() < dt * 34 * slow) { const w = v(rnd(), rnd(), rnd()).normalize(); light.add(b.copy(k.at).addScaledVector(w, .16), w.multiplyScalar(rnd(1.6, .7)), rnd(.09, .04), PALE, .35, { drag: 3 }); }
        return k.t < QUAKE.held + 1;
      }
      const t = k.t - k.t1, front = t * QUAKE.speed; F.k.value = 1 - smoothstep(t, 0, .25); x.fist.visible = t < .25; x.fist.scale.setScalar(.3 + t * 3);
      x.waves.forEach((o, i) => { const d = front - i * 1.7, M = o.material.uniforms; o.visible = d > 0 && d < k.far + 1.5; if (!o.visible) return; o.position.copy(k.pos).addScaledVector(k.way, Math.min(d, k.far) - wide(d) * .75); o.quaternion.setFromUnitVectors(FRONT, k.way); o.scale.setScalar(wide(d) * 1.12); M.t.value = calm ? 0 : k.t; M.k.value = [1, .7, .45][i] * smoothstep(d, 0, 1.2) * (1 - smoothstep(d, k.far * (k.wall ? .98 : .72), k.far + 1.5)); });
      for (; k.live < Math.min(front, k.far); k.live += .8) { const p = k.path[Math.round(k.live * 2)]; if (!p) continue; c.copy(k.pos).addScaledVector(k.flat, k.live).setY(p[1]); if (Math.abs(k.pos.y + k.way.y * k.live - p[1]) > 2.6) continue; dusty(c, 2, 1.1, .55); const w = wide(k.live); many(3, () => stone(c.x + rnd(w), c.z + rnd(w), c.y, v(rnd(1.4), rnd(4.2, 1.8), rnd(1.4)).addScaledVector(k.flat, rnd(2.6, .6)), rnd(.075, .025))); } // dust and stones come up as it passes
      if (k.wall && !k.landed && front >= k.far) { k.landed = true; c.copy(k.pos).addScaledVector(k.way, k.far); play('bang', c, .6); dusty(c, 9, 1.8, .8); smash(a.copy(c).addScaledVector(k.way, -.12), k.way, .95, rnd(3)); }
      return front < QUAKE.far + QUAKE.tail; // a wall stops the wave, but a monster you can still see past a tree is not safe from it: see strikes
    },
    // The punch itself. far: how far the way is free, and wall: whether something stops it there
    shoot(k, far, wall) {
      k.far = far; k.wall = wall; k.flat = k.way.clone().setY(0); if (k.flat.lengthSq() < .01) k.flat.set(0, 0, 1); k.flat.normalize(); if (k.stage && k.foot > k.pos.y) k.foot = k.pos.y; play('crack', k.pos, 1);
      smash(a.copy(k.pos).addScaledVector(k.way, Math.min(k.vr ? .85 : .3, far * .6)), k.way, SIZE, rnd(3)); if (far > 6) for (const [d, s] of [[.28, .75], [.58, .95]]) smash(a.copy(k.pos).addScaledVector(k.way, far * d).addScaledVector(b.crossVectors(UP, k.flat), rnd(.5)), k.way, s, rnd(3), far * d / QUAKE.speed); // the air goes on cracking along the way
      tear(k); ring(a.copy(k.pos).setY(k.foot), 0x9cc4de, 4.2, .7); dusty(a.copy(k.pos).setY(k.foot), 8, 2.2, .7); many(12, () => stone(k.pos.x + rnd(.8), k.pos.z + rnd(.8), k.foot, v(rnd(2.4), rnd(4.6, 2), rnd(2.4)), rnd(.08, .03)));
      many(26, () => { const w = v(rnd(), rnd(), rnd()).normalize(); light.add(k.pos, w.multiplyScalar(rnd(6, 2)).addScaledVector(k.way, 3), rnd(.11, .04), PALE, .5, { drag: 3 }); }); if (k.mine) k.pulse?.(1, 320);
    },
    touch(k, p) { if (!k.stage) return false; const front = (k.t - k.t1) * QUAKE.speed; a.copy(p).setY(p.y + .4).sub(k.pos); const d = a.dot(k.way); return d > 0 && d < Math.min(front, k.far + .4) && d > front - QUAKE.tail && a.addScaledVector(k.way, -d).length() < wide(d); },
    // Does it reach a monster that stands at p now? They are big, so any part of them will do. size: 1 is a monster of two metres
    strikes(k, p, size) {
      if (!k.stage) return false; const front = (k.t - k.t1) * QUAKE.speed, foot = p.y, x = p.x - k.pos.x, z = p.z - k.pos.z, d = x * k.flat.x + z * k.flat.z, side = Math.abs(x * k.flat.z - z * k.flat.x), y = k.pos.y + k.way.y * d, r = wide(Math.max(d, 0));
      if (d < -.4 * size || d > Math.min(front, QUAKE.far) || side > r + .45 * size || y + r < foot || y - r > foot + 2.1 * size) return false; if (d <= k.far + .5) return true;
      a.copy(k.pos).addScaledVector(k.way, .1); return [.5, 1.3, 1.9].some(h => !punch.solid(a, b.set(p.x, foot + h * size, p.z), .03));
    },
    end(k) { hush(k.x); },
    // How much the ground shakes under p, 0 to 1. Only for the camera outside VR
    shake(k, p) { const near = 1 - smoothstep(p.distanceTo(k.pos), 4, 24), t = k.stage ? k.t - k.t1 : 0; return near * (k.stage ? 1 - smoothstep(t, .1, 1.1) : .22 * smoothstep(k.t, 0, QUAKE.charge)); },
    // Outside VR the right arm winds up, and then hits the air
    pose(k, m, P, fwd, side) {
      const mine = (m.sx > 0 ? 0 : 1) === k.arm, t = k.stage ? k.t - k.t1 : 0, hit = k.stage ? smoothstep(t, 0, .06) : 0, g = smoothstep(k.t, 0, .2) * (1 - smoothstep(t, .55, .9)); if (g <= 0) return; const shiver = k.stage || calm ? 0 : .012 * smoothstep(k.t, 0, QUAKE.charge);
      if (mine) { a.copy(P.pos).addScaledVector(side, m.sx * lerp(.36, .1, hit)).addScaledVector(fwd, lerp(-.3, .62, hit)); a.y += P.h + lerp(.36, .42, hit) + (k.stage ? k.way.y * .4 * hit : 0); m.dir.lerp(b.copy(fwd).setY(k.stage ? k.way.y : .1).normalize(), g).normalize(); m.nor.lerp(b.set(0, -1, 0), g).normalize(); m.curl = lerp(m.curl, 1.7, g); if (m.curls) m.curls = [1, 1, 1, .6]; }
      else { a.copy(P.pos).addScaledVector(side, m.sx * .34).addScaledVector(fwd, lerp(.34, -.1, hit)); a.y += lerp(.3, .12, hit) + P.h * .4; m.curl = lerp(m.curl, 1.2, g); }
      a.x += shiver * Math.sin(k.t * 83); a.y += shiver * Math.sin(k.t * 97 + 1); m.target.lerp(a, g);
    },
  };
}
