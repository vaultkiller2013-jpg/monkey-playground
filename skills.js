// The special ability of each monster (skills-plan.js has the names and numbers):
//   the Stoker    a line of fire runs over the floor. Whoever steps in it hops, and is slow for a moment
//   the skull     a scream that makes the screen dark
//   Mayday        a ring of sound runs out over the ground. Jump over it, or it knocks you down
//   the Barker    vanishes in confetti and steps out of another cloud, on your other side
//   Rime          breathes ice. Whoever stands in it is in a block of ice for a moment (powers.js draws that)
//   Major Nobody  a ring where you stand, in which gravity turns over and throws you up. Step out of it
//   flesh monkey  a leap at the spot where you were
//   the lifeguard a wave that knocks you over
// Every one is announced first, and every one can be dodged. A wall protects you, and so does every place that is safe in the level.
// A monster in a level uses his while he chases you (hunter.js). A player who is the monster presses R, or X in VR: that is shared as ab, [number, direction x, z].
// Every copy of the game shows them by itself, and your own copy decides whether you were hit. In VR none of them ever moves your view, and nothing blinks.
import * as T from 'three';
import { between, ground, WATER } from './world.js';
import { deep } from './water.js';
import { buildDust } from './dust.js';
import { SKILLS, LEAP, stage } from './skills-plan.js';

const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a = 1, b = -a) => b + Math.random() * (a - b), pick = a => a[Math.random() * a.length | 0];
const READY = .4; // seconds a player who is a monster needs to get ready
const FIRE = { far: 12, speed: 10, stay: 2.4, wide: .75, slow: 2.6, pace: .5 }, DARK = { far: 15, secs: 5, most: .86 }, RING = { far: 17, speed: 9, high: .45, wide: .55 }, BREATH = { far: 8, speed: 13, wide: .5, secs: 1, ice: 2 }, WAVE = { far: 14, speed: 8.5, half: 1.9, high: 1.7 }, STEP = 8, SLAM = 2, WELL = { wide: 2.7, ahead: 4.5, secs: 1.1, up: 7, slow: 1.8 }; // distances in metres, speeds in metres a second
const PARTY = [0xff4d6d, 0xffd21f, 0x3ec6ff, 0x6fe08a, 0xc47bff, 0xffffff];

export function createSkills({ scene, sound, mods, punch, powers, world, floorAt, calm, coarse, skins, tell }) {
  const S = { rest: 0, rev: 0, way: v(0, 0, 1), dark: 0, most: 0, slow: 0, shown: 0, leap: 0 }, running = [], theirs = new Map(), told = new Map(), a = v(), b = v(), c = v(), few = calm ? .4 : 1; let dim = 0, me = null;
  const { dot, cloud, dust } = buildDust(scene), light = dust(dot, 380, true), smoke = dust(cloud, 180, false), bits = dust(dot, 160, false);
  const play = (name, p, vol, rate = 1, ref = 5) => sound.play(name, { at: [p.x, p.y + 1, p.z], vol, rate, ref, to: 'sector' }), often = (dt, n) => { n *= dt * few; return (n | 0) + (Math.random() < n % 1 ? 1 : 0); };
  const top = (p, y) => Math.max(floorAt(p.x, p.z, y), deep(p.x, p.z) > 0 ? WATER : -1e9); // the ground there, or the water on it

  // ---- the dark that the scream leaves. The middle stays a little clearer, except in a headset, where both eyes must see the same
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 }, even: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;uniform float even;varying vec2 u;void main(){gl_FragColor=vec4(.004,.004,.012,k*mix(mix(.80,1.12,smoothstep(.1,1.1,length(u))),.94,even));}', transparent: true, depthTest: false, depthWrite: false })); veil.frustumCulled = false; veil.renderOrder = 97; veil.visible = false; scene.add(veil);

  // ---- shapes. They are made now and only shown later, so that the first one does not make the game wait
  const pool = (n, make) => { const all = Array.from({ length: n }, make); for (const o of all) { o.visible = false; o.frustumCulled = false; scene.add(o); } return { all, take() { const o = all.find(o => !o.visible) ?? all[0]; o.visible = true; return o; } }; };
  const waves = pool(2, () => { // a wall of water with a crest that bends over
    const side = new T.CatmullRomCurve3([[-1.7, 0], [-1, .5], [-.45, 1.2], [.05, 1.62], [.5, 1.6], [.78, 1.3], [.62, 1.2], [.3, 1.1], [.12, .7], [.2, .25], [.5, 0]].map(([z, y]) => v(0, y, z))), N = 26, M = 22, at = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const u = i / N * 2 - 1, k = 1 - Math.abs(u) ** 3.2 * .86, p = side.getPoint(j / M); at.push(u * WAVE.half, p.y * k, p.z * (.35 + .65 * k) - (1 - k) * .5); uv.push(u, j / M); if (i && j) { const q = i * (M + 1) + j; idx.push(q, q - 1, q - M - 2, q, q - M - 2, q - M - 1); } }
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(at, 3)).setAttribute('uv', new T.Float32BufferAttribute(uv, 2)).setIndex(idx); g.computeVertexNormals();
    return new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 0 } }, transparent: true, side: T.DoubleSide, vertexShader: 'uniform float t;varying vec2 u;varying vec3 n;varying float d;void main(){u=uv;n=normalMatrix*normal;vec3 p=position;p.y*=1.+.05*sin(p.x*5.+t*7.);p.z+=.06*sin(p.x*3.7-t*5.)*p.y;vec4 q=modelViewMatrix*vec4(p,1.);d=length(q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: `uniform float t;uniform float k;varying vec2 u;varying vec3 n;varying float d;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float s=ns(vec2(u.x*9.,u.y*7.+t*3.5))*.6+ns(vec2(u.x*21.,u.y*15.+t*6.))*.4,crest=smoothstep(.26,.44,u.y)*(1.-smoothstep(.52,.66,u.y)),foot=smoothstep(.9,1.,u.y)+1.-smoothstep(0.,.07,u.y),f=smoothstep(.52,.72,s+crest*.42+foot*.3+abs(u.x)*abs(u.x)*.12);
vec3 deepc=vec3(.02,.20,.30),lit=vec3(.10,.55,.62);float g=.35+.65*abs(normalize(n).y);vec3 col=mix(mix(deepc,lit,g*smoothstep(0.,.5,u.y)),vec3(.86,.97,1.),f);gl_FragColor=vec4(col,k*mix(.84,.97,f)*smoothstep(.3,1.3,d));
#include <colorspace_fragment>
}` }));
  });
  const SEG = 72, hoops = pool(6, () => { // a low, glowing fence that runs out over the ground and follows it up and down
    const at = new Float32Array((SEG + 1) * 6), uv = [], idx = []; for (let i = 0; i <= SEG; i++) { uv.push(i / SEG, 0, i / SEG, 1); if (i) { const q = i * 2; idx.push(q, q - 2, q - 1, q, q - 1, q + 1); } }
    const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(at, 3)).setAttribute('uv', new T.Float32BufferAttribute(uv, 2)).setIndex(idx);
    return new T.Mesh(g, new T.ShaderMaterial({ uniforms: { k: { value: 0 }, c: { value: new T.Color() } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 q=modelViewMatrix*vec4(position,1.);d=length(q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float k;uniform vec3 c;varying vec2 u;varying float d;void main(){float e=smoothstep(0.,.08,u.y)*pow(1.-u.y,1.6);gl_FragColor=vec4(mix(c,vec3(1.),e*.35),k*e*smoothstep(.2,1.4,d));\n#include <colorspace_fragment>\n}' }));
  });
  function hoop(o, p, r, high, k, color) { // each piece stands on the ground below it
    const at = o.geometry.attributes.position; for (let i = 0; i <= SEG; i++) { const u = i / SEG * 6.28319, x = p.x + Math.cos(u) * r, z = p.z + Math.sin(u) * r; let y = Math.max(ground(x, z), deep(x, z) > 0 ? WATER : -1e9); if (Math.abs(y - p.y) > 4) y = p.y; if (p.y - y > .6 && p.flat) y = p.y; at.setXYZ(i * 2, x, y + .02, z); at.setXYZ(i * 2 + 1, x, y + high, z); } at.needsUpdate = true; o.material.uniforms.k.value = k; o.material.uniforms.c.value.set(color); }

  // Is there nothing solid between here and you?
  const open = (from, P) => !between(world.boxes, a.set(from.x, from.y + .9, from.z), b.set(P.pos.x, P.pos.y + .5, P.pos.z), 0, true);
  const mouth = (k, out) => k.M?.() ? k.M().spot('head', out, 0, .02, .22) : out.copy(k.pos).setY(k.pos.y + 1.6);

  // ---- what each of them does. wind: getting ready, u from 0 to 1. go: it goes off. run: every picture after that, false when it is over. touch: does it get you now? hit: what that does to you
  const KIND = {
    stoker: {
      wind(k, dt) { mouth(k, c); c.y = lerp(c.y, k.pos.y + .3, .4); for (let n = often(dt, 45); n--;) light.add(a.copy(c).add(b.set(rnd(.5), rnd(.5), rnd(.5))), v(rnd(.5), rnd(1.6, .4), rnd(.5)), rnd(.2, .08) * k.big, pick([0xff7a1a, 0xffb040, 0xff4a10]), rnd(.6, .3));},
      go(k) { play('thunk', k.pos, .8, .7); play('beam', k.pos, .45, .6); k.path = []; let y = k.pos.y; a.copy(k.pos).setY(y + .5); for (let d = 1; d < FIRE.far; d += .45) { b.copy(k.pos).addScaledVector(k.way, d); const f = floorAt(b.x, b.z, y + .5); if (Math.abs(f - y) > 1.2 || deep(b.x, b.z) > .05) break; b.y = f + .5; if (between(world.boxes, a, b, .05)) break; y = f; a.copy(b); k.path.push({ d, p: v(b.x + rnd(.14), f, b.z + rnd(.14)) }); } k.end = k.path.at(-1)?.d ?? 0; },
      run(k, dt) { const now = k.t * FIRE.speed; for (const q of k.path) { if (q.d > now) break; const age = k.t - q.d / FIRE.speed; if (age > FIRE.stay) continue; const big = 1 - smoothstep(age, FIRE.stay * .55, FIRE.stay); if (!q.on) { q.on = true; if (!(k.path.indexOf(q) % 4)) play('crackle', q.p, .45, .8, 3); }
          for (let n = often(dt, 15 * big + (age < .25 ? 40 : 0)); n--;) light.add(a.copy(q.p).add(b.set(rnd(.36), rnd(.15, .02), rnd(.36))), v(rnd(.25), rnd(2, .9) * (.5 + .5 * big), rnd(.25)), rnd(.62, .3) * (.55 + .45 * big), pick([0xff6a14, 0xff9a2a, 0xff3d0a, 0xffc648]), rnd(.6, .32), { alpha: .8 }); if (Math.random() < dt * 1.1) smoke.add(a.copy(q.p).setY(q.p.y + .7), v(rnd(.2), rnd(1.1, .5), rnd(.2)), .5, 0x2a2422, 1.5, { grow: 1.6, alpha: .3 }); }
        return k.t < k.end / FIRE.speed + FIRE.stay; },
      touch(k, P) { const now = k.t * FIRE.speed; return k.path.some(q => q.d < now && k.t - q.d / FIRE.speed < FIRE.stay * .85 && Math.hypot(q.p.x - P.pos.x, q.p.z - P.pos.z) < FIRE.wide && P.pos.y > q.p.y - .4 && P.pos.y < q.p.y + .35); },
      hit(k, P, vr) { S.slow = FIRE.slow; play('steam', P.pos, .5, 1.3); sound.play('boing', { vol: .3, rate: 1.2 }); for (let i = 0; i < 6; i++) smoke.add(a.copy(P.pos).add(b.set(rnd(.25), .1, rnd(.25))), v(rnd(.6), rnd(1, .3), rnd(.6)), .3, 0x8a8078, .9, { grow: 1.4, alpha: .5 }); if (!vr && P.mode === 'ground') { P.vel.y = 3.6; P.mode = 'air'; } },
    },
    skull: {
      wind(k, dt) { mouth(k, c); for (let n = often(dt, 50); n--;) { const w = v(rnd(), rnd(), rnd()).normalize(); smoke.add(a.copy(c).addScaledVector(w, rnd(1.8, 1) * k.big), w.clone().multiplyScalar(-.3), rnd(.3, .15), 0x0a0a12, .55, { to: c.clone(), home: 5, alpha: .7 }); } }, // the dark is drawn into his mouth
      go(k) { play('monster_roar', k.pos, 1, .68, 9); play('wail', k.pos, .7, 1.5, 9); mouth(k, c); k.at = c.clone(); k.o = [0, 1, 2].map(() => hoops.take()); for (let i = 0; i < 46 * few; i++) { const u = rnd(6.28, 0); smoke.add(c, v(Math.sin(u) * rnd(9, 4), rnd(2, -1), Math.cos(u) * rnd(9, 4)), rnd(1.1, .6) * k.big, pick([0x05050c, 0x0d0b18, 0x15101f]), rnd(1.6, .9), { drag: 1.3, grow: 1.8, alpha: .75 }); } },
      run(k) { const p = k.pos; k.o.forEach((o, i) => { const r = Math.max(.1, k.t * 15 - i * 1.3); hoop(o, p, Math.min(r, DARK.far), 1.5, .5 * (1 - smoothstep(r, DARK.far * .4, DARK.far)) * (1 - i * .25), 0x6a5cff); }); if (k.t < 1.2) return true; for (const o of k.o) o.visible = false; return false; },
      touch(k, P) { const d = Math.hypot(P.pos.x - k.pos.x, P.pos.z - k.pos.z); return k.t < 1.1 && d < Math.min(DARK.far, k.t * 15) && Math.abs(P.pos.y - k.pos.y) < 6 && open(k.pos, P); },
      hit(k, P) { S.dark = DARK.secs; S.most = DARK.most * lerp(1, .85, smoothstep(P.pos.distanceTo(k.pos), 5, DARK.far)); sound.play('whisper', { vol: .6, rate: .7, to: 'sector' }); },
    },
    siren: {
      wind(k, dt, u) { mouth(k, c); for (let n = often(dt, 30); n--;) light.add(a.copy(c).add(b.set(rnd(.5), rnd(.5), rnd(.5)).multiplyScalar(k.big)), v(rnd(.4), rnd(.4), rnd(.4)), rnd(.24, .1) * k.big * (.5 + u), 0xff9a30, .45); if (!k.said) { k.said = true; play('siren', k.pos, .5, .55, 14); } },
      go(k) { play('wail', k.pos, 1, .7, 16); play('bang', k.pos, .7, .6, 12); k.o = [0, 1, 2].map(() => hoops.take()); k.pos.flat = k.pos.y > ground(k.pos.x, k.pos.z) + .6; for (let i = 0; i < 26 * few; i++) { const u = i / 26 * 6.28; smoke.add(a.copy(k.pos).add(b.set(Math.sin(u), .1, Math.cos(u))), v(Math.sin(u) * 5, rnd(.8, .2), Math.cos(u) * 5), .7, 0x9a8c78, 1.2, { drag: 2, grow: 1.7, alpha: .5 }); } },
      run(k, dt) { const far = k.big > 2 ? RING.far * 1.3 : RING.far, r = .6 + k.t * RING.speed, on = 1 - smoothstep(r, far * .75, far); k.r = r; k.far = far; k.o.forEach((o, i) => hoop(o, k.pos, Math.max(.1, r - i * .5), i ? .4 : .75, on * [1, .5, .28][i] * 1.3, i ? 0xff7a1a : 0xffb040)); for (let n = often(dt, 40 * on); n--;) { const u = rnd(6.28, 0); a.set(k.pos.x + Math.sin(u) * r, 0, k.pos.z + Math.cos(u) * r); a.y = floorAt(a.x, a.z, k.pos.y + 1) + .08; smoke.add(a, v(Math.sin(u) * 2, rnd(.9, .2), Math.cos(u) * 2), .3, 0xb8a88e, .8, { grow: 1.6, alpha: .4 }); } if (r < far) return true; for (const o of k.o) o.visible = false; return false; },
      touch(k, P) { const d = Math.hypot(P.pos.x - k.pos.x, P.pos.z - k.pos.z); if (Math.abs(d - k.r) > RING.wide || Math.abs(P.pos.y - k.pos.y) > 5) return false; if (P.pos.y - floorAt(P.pos.x, P.pos.z, P.pos.y + .1) > RING.high || P.pos.y - Math.max(ground(P.pos.x, P.pos.z), k.pos.y) > .9) { k.hit = true; return false; } return open(k.pos, P); }, // you jumped over it, or stand on something high
      hit(k, P) { punch.knock(P.pos.x - k.pos.x, P.pos.z - k.pos.z, P); },
    },
    barker: {
      wind(k, dt, u) { const e = k.to; if (e) for (let n = often(dt, 34 * (.4 + u)); n--;) { const w = rnd(6.28, 0); bits.add(a.set(e.x + Math.sin(w) * .7, e.y + rnd(.4, 0), e.z + Math.cos(w) * .7), v(Math.cos(w) * 1.2, rnd(2.4, 1), -Math.sin(w) * 1.2), rnd(.13, .07), pick(PARTY), .7); } if (!k.said) { k.said = true; play('giggle', k.pos, .6, .55); if (e) play('jingle', e, .7, 1.2, 4); } }, // confetti rises where he is going to be
      go(k) { burst(k.pos, k.big); play('poof', k.pos, .9, .9); if (k.to && !k.owner && !k.mine) { burst(k.to, k.big); play('poof', k.to, .9, .75); play('horn', k.to, .25, 1.3); k.there = true; } },
      run(k) { if (!k.there && k.at) { const p = k.at(); if (p && p.distanceTo(k.pos) > 1.6) { k.there = true; burst(p, k.big); play('poof', p, .9, .75); play('horn', p, .25, 1.3); } } return k.t < 1; },
      touch: () => false,
    },
    yeti: {
      wind(k, dt) { mouth(k, c); for (let n = often(dt, 46); n--;) { a.set(rnd(.9), rnd(.7), rnd(.9)).addScaledVector(k.way, 1.5).add(c); smoke.add(a, v(), rnd(.22, .1), 0xe8f6ff, .5, { to: c.clone(), home: 6, alpha: .6 }); } if (!k.said) { k.said = true; play('monster_breath', k.pos, .9, .6, 6); } }, // he breathes in
      go(k) { play('ice', k.pos, .8, .8); play('steam', k.pos, .9, .7, 6); k.side = v(k.way.z, 0, -k.way.x); },
      run(k, dt) { if (k.t < BREATH.secs) { mouth(k, c); const m = b.copy(c), out = 1 - smoothstep(k.t, BREATH.secs * .7, BREATH.secs); for (let n = often(dt, 120 * out); n--;) { const s = rnd(BREATH.wide), w = v().copy(k.way).multiplyScalar(Math.cos(s)).addScaledVector(k.side, Math.sin(s)); w.y = rnd(.12, -.28) - (m.y - k.pos.y - .8) / BREATH.far; smoke.add(a.copy(m), w.multiplyScalar(BREATH.speed * rnd(1.15, .8)), rnd(.42, .22) * k.big, pick([0xffffff, 0xd4efff, 0xaadcff]), rnd(.72, .45), { drag: .9, grow: 3.4, alpha: .5 }); } for (let n = often(dt, 45 * out); n--;) { const s = rnd(BREATH.wide), w = v().copy(k.way).multiplyScalar(Math.cos(s)).addScaledVector(k.side, Math.sin(s)).multiplyScalar(BREATH.speed); w.y = rnd(1, -2); light.add(m, w, rnd(.12, .05), 0x9fe0ff, .75, { pull: 2 }); } } return k.t < BREATH.secs + .4; },
      touch(k, P) { a.copy(P.pos).sub(k.pos); const up = a.y; a.y = 0; const d = a.length(); return k.t < BREATH.secs && d < Math.min(BREATH.far, .8 + k.t * BREATH.speed) && Math.abs(up) < 2.2 && (d < .9 || a.dot(k.way) / d > Math.cos(BREATH.wide)) && open(k.pos, P); },
      hit(k, P, vr) { powers.chill(k.way, BREATH.ice, me, P, vr); },
    },
    nobody: {
      wind(k, dt, u) { k.c ??= (k.to ?? v().copy(k.pos).addScaledVector(k.way, WELL.ahead)).clone(); if (!k.to) k.c.copy(k.pos).addScaledVector(k.way, WELL.ahead); k.c.y = floorAt(k.c.x, k.c.z, k.c.y + 1); if (!k.o) { k.o = [hoops.take(), hoops.take()]; play('whisper', k.c, .8, .5, 6); play('beam', k.c, .3, .5); } hoop(k.o[0], k.c, WELL.wide, .35, .35 + .4 * u, 0x5a18e0); hoop(k.o[1], k.c, Math.max(.05, WELL.wide * (1 - (k.t * 1.4) % 1)), .2, .4 * u, 0x8a40ff); for (let n = often(dt, 26 * u); n--;) { const w = rnd(6.28, 0), r = WELL.wide * Math.sqrt(rnd(1, 0)); light.add(a.set(k.c.x + Math.cos(w) * r, k.c.y + .05, k.c.z + Math.sin(w) * r), v(0, rnd(1.2, .3), 0), rnd(.10, .05), 0xb48aff, .8); } },
      go(k) { k.c ??= k.pos.clone().addScaledVector(k.way, WELL.ahead); k.o ??= [hoops.take(), hoops.take()]; play('beam', k.c, .9, .4, 8); play('bang', k.c, .5, .5, 7); for (let i = 0; i < 70 * few; i++) { const w = rnd(6.28, 0), r = WELL.wide * Math.sqrt(rnd(1, 0)); light.add(a.set(k.c.x + Math.cos(w) * r, k.c.y + rnd(.4, 0), k.c.z + Math.sin(w) * r), v(0, rnd(9, 3), 0), rnd(.18, .06), pick([0xb070ff, 0x7a3cff, 0xf0e0ff]), rnd(1.2, .6), { drag: .8 }); if (i % 4 === 0) smoke.add(a, v(rnd(.4), rnd(4, 1.5), rnd(.4)), .5, 0x6a5a86, 1.2, { drag: 1, grow: 1.6, alpha: .4 }); } },
      run(k, dt) { const u = k.t / WELL.secs, on = 1 - smoothstep(u, .5, 1); hoop(k.o[0], k.c, WELL.wide, .5 + 3.2 * smoothstep(u, 0, .4), .55 * on, 0x5a18e0); hoop(k.o[1], k.c, WELL.wide * (.2 + .7 * u), 2 * on, .4 * on, 0x8a40ff); if (u < 1) return true; for (const o of k.o) o.visible = false; return false; },
      touch(k, P) { return k.t < .35 && Math.hypot(P.pos.x - k.c.x, P.pos.z - k.c.z) < WELL.wide && Math.abs(P.pos.y - k.c.y) < 1.6; },
      hit(k, P, vr) { S.slow = WELL.slow; sound.play('boing', { vol: .4, rate: .6 }); if (vr) { S.dark = 1.6; S.most = .5; } else { P.tree = null; P.vel.y = WELL.up; P.mode = 'air'; } }, // in a headset you stay where you are: it only gets darker, and you are slow
    },
    flesh: {
      wind(k, dt, u) { if (k.to) { k.o ??= hoops.take(); hoop(k.o, k.to, lerp(2.6, 1.1, u), .3, .5 + .7 * u, 0xff2a20); } if (!k.said) { k.said = true; play('monster_growl', k.pos, .9, .7, 6); } for (let n = often(dt, 18); n--;) smoke.add(a.copy(k.pos).add(b.set(rnd(.8), .05, rnd(.8))), v(rnd(1), rnd(.5, .1), rnd(1)), .35, 0x8a6a5e, .7, { grow: 1.4, alpha: .4 }); }, // a red ring closes where he will land
      go(k) { play('monster_roar', k.pos, .8, 1.25, 6); play('jump', k.pos, .7, .6); puff(k.pos, 8); },
      run(k) { const land = k.mine || k.owner ? k.at?.() : k.to; if (k.o && k.t < LEAP) hoop(k.o, k.to, 1.1, .3, 1.2, 0xff2a20); if (!k.landed && (k.mine ? k.t > .3 && k.down() || k.t > 1.6 : k.t > (k.owner ? .85 : LEAP))) { k.landed = k.t; k.spot = (land ?? k.pos).clone(); play('bang', k.spot, .8, .7, 7); play('monster_step', k.spot, .9, .7, 7); puff(k.spot, 22); k.o ??= hoops.take(); } if (k.landed) { const e = (k.t - k.landed) / .5; hoop(k.o, k.spot, .4 + 2.2 * Math.min(e, 1), .4, 1.1 * (1 - e), 0xffb090); if (e >= 1) { k.o.visible = false; return false; } } return true; },
      touch(k, P) { return !!k.landed && !!k.owner && k.t - k.landed < .2 && Math.hypot(P.pos.x - k.spot.x, P.pos.z - k.spot.z) < SLAM && P.pos.y - k.spot.y < .9 && P.pos.y - k.spot.y > -1 && open(k.spot, P); }, // the one in the level has hands for that
      hit(k, P) { punch.knock(P.pos.x - k.spot.x, P.pos.z - k.spot.z, P); },
    },
    guard: {
      wind(k, dt, u) { if (!k.said) { k.said = true; play('whistle', k.pos, .8, .8, 8); play('rush', k.pos, .5); } const y = top(k.pos, k.pos.y + .5); for (let n = often(dt, 60 * (.3 + u)); n--;) { const s = rnd(1.8); a.set(k.pos.x + k.way.x * 1.2 + k.way.z * s, y + .1, k.pos.z + k.way.z * 1.2 - k.way.x * s); light.add(a, v(rnd(.4), rnd(3, 1) * (.4 + u), rnd(.4)), rnd(.16, .07), 0xbfefff, .5, { pull: 5, alpha: .8 }); } },
      go(k) { play('splash', k.pos, 1, .6, 9); play('splash', k.pos, .8, .85, 9); k.o = waves.take(); k.d = 1.2; k.y = top(k.pos, k.pos.y + .5); k.p = k.pos.clone(); k.stop = 0; },
      run(k, dt) {
        const o = k.o; if (!k.stop) { const was = a.set(k.p.x, k.y + .8, k.p.z).clone(); k.d += WAVE.speed * dt; k.p.copy(k.pos).addScaledVector(k.way, k.d); const y = top(k.p, k.y + .6); if (k.d > WAVE.far || y > k.y + .9 || between(world.boxes, was, b.set(k.p.x, k.y + .8, k.p.z).addScaledVector(k.way, .4), 0, true)) { k.stop = k.t; play('splash', k.p, .9, .8, 6); for (let i = 0; i < 26 * few; i++) light.add(a.copy(k.p).add(b.set(rnd(1.5), rnd(1.2, .1), rnd(1.5))), v(rnd(2.5), rnd(4, 1), rnd(2.5)), rnd(.22, .08), 0xcdf3ff, .8, { pull: 8, alpha: .8 }); } else k.y = lerp(k.y, y, 1 - Math.exp(-dt * 10)); }
        const up = smoothstep(k.t, 0, .3) * (k.stop ? 1 - smoothstep(k.t, k.stop, k.stop + .4) : 1); o.position.set(k.p.x, k.y - .06, k.p.z); o.rotation.y = Math.atan2(k.way.x, k.way.z); o.scale.set(.7 + .3 * up, Math.max(.01, up), 1); o.material.uniforms.t.value = k.t; o.material.uniforms.k.value = Math.min(1, up * 1.6);
        for (let n = often(dt, 70 * up); n--;) { const s = rnd(WAVE.half); a.set(k.p.x + k.way.z * s, k.y + (WAVE.high - .2) * up * (1 - Math.abs(s / WAVE.half) ** 3 * .8), k.p.z - k.way.x * s); light.add(a, v(k.way.x * rnd(8, 4), rnd(1.6, .2), k.way.z * rnd(8, 4)), rnd(.15, .06), 0xd8f6ff, .6, { pull: 7, alpha: .7 }); } for (let n = often(dt, 16 * up); n--;) { const s = rnd(WAVE.half); smoke.add(a.set(k.p.x + k.way.z * s, k.y + .15, k.p.z - k.way.x * s), v(rnd(.4), rnd(.5, .1), rnd(.4)), .5, 0xe6fbff, .9, { grow: 1.5, alpha: .4 }); }
        if (k.stop && k.t > k.stop + .45) { o.visible = false; return false; } return true;
      },
      touch(k, P) { if (k.stop || k.t < .12) return false; a.copy(P.pos).sub(k.p); const along = a.x * k.way.x + a.z * k.way.z, side = Math.abs(a.x * k.way.z - a.z * k.way.x); return along > -.7 && along < .9 && side < WAVE.half && P.pos.y > k.y - 1.6 && P.pos.y < k.y + 1.15 && open(k.pos, P); },
      hit(k, P) { punch.knock(k.way.x, k.way.z, P); sound.play('splash', { vol: .8 }); sound.play('glug', { vol: .4 }); },
    },
  };
  function burst(p, big) { for (let i = 0; i < 46 * few; i++) bits.add(a.copy(p).add(b.set(rnd(.4), rnd(1.9, .2) * big, rnd(.4))), v(rnd(2.8), rnd(3.6, .4), rnd(2.8)), rnd(.15, .07), pick(PARTY), rnd(1.6, .8), { pull: 4, drag: 1.2 }); for (let i = 0; i < 15; i++) smoke.add(a.copy(p).add(b.set(rnd(.4), rnd(1.9, .1) * big, rnd(.4))), v(rnd(1), rnd(.9, .1), rnd(1)), rnd(.9, .5) * big, pick([0xfff2f2, 0xd8c4d0, 0x8a1026]), rnd(1, .6), { drag: 2, grow: 1, alpha: .85 }); }
  function puff(p, n) { for (let i = 0; i < n; i++) { const u = rnd(6.28, 0); smoke.add(a.copy(p).add(b.set(Math.sin(u) * .5, .1, Math.cos(u) * .5)), v(Math.sin(u) * rnd(4, 1.5), rnd(1, .2), Math.cos(u) * rnd(4, 1.5)), .5, 0x9a8878, rnd(1, .6), { drag: 2.4, grow: 1.6, alpha: .5 }); } }

  // ---- one of them, from getting ready until it is over
  function add(kind, o) { const k = { kind, t: 0, on: false, wind: SKILLS[kind].wind, big: 1, way: v(0, 0, 1), hit: false, ...o }; running.push(k); return k; }
  function off(k, from, to) { if (k.on || k.over) return; k.on = true; k.t = 0; if (from) k.pos.copy(from); if (to) k.to = to.clone(); KIND[k.kind].go(k); }
  const hush = k => { k.over = true; for (const o of [k.o ?? []].flat()) o.visible = false; };
  // The monsters of the levels. mine(): you, if he can get you now
  stage.begin = (kind, { pos, way, to, M, mine }) => { const k = add(kind, { pos: pos.clone(), way: way.clone(), to: to?.clone(), M: () => M, big: M.size, prey: mine, wind: 1e9 }); if (mine() && (told.get(kind) ?? 0) < 2) { told.set(kind, (told.get(kind) ?? 0) + 1); tell(SKILLS[kind].hint); } return { go(from, w, to) { k.way.copy(w); off(k, from, to); }, aim(w) { k.way.copy(w); }, stop() { if (!k.on) hush(k); } }; };

  // ---- your own, when you are a monster. way: where you look
  const kind = () => SKILLS[skins.S.on] ? skins.S.on : '', body = id => skins.bodies.get(id)?.M;
  function fire(P, way, vr) { const what = kind(); if (!what || S.rest > 0 || punch.S.down) return false; S.rest = SKILLS[what].rest; S.rev = S.rev % 1e6 + 1; S.shown = 1.2; S.way.copy(way).setY(0); if (S.way.lengthSq() < 1e-4) S.way.set(0, 0, 1); S.way.normalize(); S.mine = add(what, { pos: P.pos.clone(), way: S.way.clone(), mine: true, vr, wind: READY, big: body('me')?.size ?? 1, M: () => body('me'), at: () => P.pos, down: () => P.mode === 'ground' }); return true; }
  // Where the Barker comes out: as far ahead as there is room
  function ahead(P, way) { let y = P.pos.y, d = 0; const from = v(P.pos.x, y + .6, P.pos.z), to = v(); for (; d < STEP; d += .25) { to.set(P.pos.x + way.x * (d + .25), 0, P.pos.z + way.z * (d + .25)); const f = floorAt(to.x, to.z, y + .5); to.y = Math.max(f, y - .15) + .6; if (punch.solid(from, to, .4)) break; y = to.y - .6; from.copy(to); } return from.setY(y); }

  // hunter: the monster of the level you are in, if any. jump(to): puts you down somewhere else. ok: whether something may happen to you now
  function update(dt, { P, monkey, others, ok, held, vr, hunter, jump }) {
    me = monkey; if (S.rest > 0) S.rest -= dt; if (S.shown > 0) S.shown -= dt; const safe = !!hunter?.S.present && !hunter.S.prey; // in a place where no monster can get you
    for (const [id, o] of others) { const n = o.last?.ab, good = Array.isArray(n) && n.length === 3 && Number.isInteger(n[0]) && n.every(x => Number.isFinite(x) && Math.abs(x) < 1e7), u = theirs.get(id); if (!u) { theirs.set(id, { rev: good ? n[0] : 0, at: -1e9 }); continue; } if (!good || n[0] === u.rev) continue; u.rev = n[0]; const now = performance.now(), l = Math.hypot(n[1], n[2]); if (!SKILLS[o.beast] || !o.monkey || o.hidden || l < .5 || now - u.at < SKILLS[o.beast].rest * 700) continue; u.at = now; const p = () => o.monkey?.root.position; add(o.beast, { pos: p().clone().setY(floorAt(p().x, p().z, p().y + .1)), way: v(n[1] / l, 0, n[2] / l), owner: id, wind: READY, big: body(id)?.size ?? 1, M: () => body(id), at: p }); }
    for (const id of theirs.keys()) if (!others.has(id)) theirs.delete(id);
    for (let i = running.length - 1; i >= 0; i--) {
      const k = running[i], D = KIND[k.kind]; if (k.over || k.owner && !others.get(k.owner)?.monkey || k.mine && !k.on && skins.S.on !== k.kind) { hush(k); running.splice(i, 1); continue; } k.t += dt;
      if (!k.on) { if (k.at) { k.pos.copy(k.at()); if (k.owner) k.pos.y = floorAt(k.pos.x, k.pos.z, k.pos.y + .1); } D.wind(k, dt, clamp(k.t / (k.wind > 9 ? SKILLS[k.kind].wind : k.wind), 0, 1)); if (k.t < k.wind) { if (k.t > 6) k.over = true; continue; } off(k);
        if (k.mine && k.kind === 'barker') jump(ahead(P, k.way), Math.atan2(k.way.x, k.way.z)); if (k.mine && k.kind === 'flesh' && !held) { P.tree = null; P.mode = 'air'; P.vel.set(k.way.x * 9.5, 5.8, k.way.z * 9.5); S.leap = .9; } }
      if (!D.run(k, dt)) { k.over = true; continue; } if (k.hit || k.mine || !ok || !D.touch(k, P)) continue;
      if (k.owner ? safe || !punch.open(k.owner) || powers.S.ice > 0 : !k.prey() || punch.S.down || punch.S.safe > 0 || powers.S.ice > 0) continue; k.hit = true; D.hit(k, P, vr);
    }
    if (S.leap > 0) { S.leap -= dt; if (P.mode === 'ground' && S.leap < .6) S.leap = 0; } if (S.slow > 0) { S.slow -= dt; if (Math.random() < dt * 9) smoke.add(a.copy(P.pos).add(b.set(rnd(.25), .06, rnd(.25))), v(rnd(.2), rnd(.8, .3), rnd(.2)), .16, 0x6a625c, .8, { grow: 1.5, alpha: .45 }); }
    if (held || skins.S.on) { S.slow = 0; S.dark = Math.min(S.dark, .4); } mods.S.slow = S.slow > 0 ? lerp(1, FIRE.pace, smoothstep(S.slow, 0, .5)) : 1;
    S.dark = Math.max(0, S.dark - dt); const blink = vr && S.mine?.kind === 'barker' && !S.mine.on && !S.mine.over; /* in a headset it goes dark for a moment before you stand somewhere else */ dim += ((blink ? 1.2 : S.dark > 0 ? S.most * smoothstep(S.dark, 0, 1.4) : 0) - dim) * (1 - Math.exp(-dt * (blink ? 12 : 5))); if (dim < .004) dim = 0; veil.visible = dim > 0; veil.material.uniforms.k.value = dim; veil.material.uniforms.even.value = vr ? 1 : 0;
    light.run(dt); smoke.run(dt); bits.run(dt);
  }
  return { S, running, fire, kind, update, get dim() { return dim; }, get text() { const what = kind(); return !what ? '' : S.rest > 0 ? coarse ? `${Math.ceil(S.rest)}` : `${SKILLS[what].name} in ${Math.ceil(S.rest)}` : SKILLS[what].name + (coarse ? '' : ' (R)'); }, share: () => ({ ab: S.shown > 0 && skins.S.on ? [S.rev, Math.round(S.way.x * 1000) / 1000, Math.round(S.way.z * 1000) / 1000] : null }), clear() { S.dark = S.slow = 0; } };
}
