// The river: how it looks, floating logs, splashes and ripples, and the physics of swimming.
import * as T from 'three';
import { WATER, riverZ, byRiver, ground } from './world.js';
import { inFalls, SPRING } from './falls-plan.js';
import { inPool, bed as poolBed, kindAt as poolKind, WADE, SWIM } from './pool-plan.js';
import { lift } from './shapes.js';
import { XMAS } from './xmas-plan.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp } = T.MathUtils, FLOW = .35;
const DEEP = new T.Color(0x1c6f78);
const poolDeep = (x, z) => { const k = poolKind(x, z); return k === WADE || k === SWIM ? WATER - poolBed(x, z) : -1; };
export const flowAt = (x, z) => inPool(x, z) || inFalls(x, z) && Math.hypot(x - SPRING.x, z - SPRING.z) < SPRING.r + 1 ? 0 : FLOW; // the still pool and the hot spring have no drift
export const deep = (x, z) => inPool(x, z) ? poolDeep(x, z) : inFalls(x, z) || byRiver(x, z) ? WATER - ground(x, z) : -1; // metres of water here, below 0 on land
export const inWater = p => p.y < WATER && deep(p.x, p.z) > .02;

export function buildWater(scene, world) {
  // ---- the surface: one strip that follows the river. Shallow water is clearer and has foam.
  const L = 130, W = 10, P = [], D = [], I = [];
  for (let i = 0; i <= L; i++) for (let j = 0; j <= W; j++) { const x = -78 + 156 * i / L, z = riverZ(x) + (j / W - .5) * 9.4; P.push(x, WATER, z); D.push(deep(x, z)); if (i < L && j < W) { const a = i * (W + 1) + j, b = a + W + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('depth', new T.Float32BufferAttribute(D, 1)); g.setIndex(I);
  const under = { value: 0 }, mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: world.time, uUnder: under, uFog: { value: scene.fog.color }, uNear: { value: new T.Vector2(scene.fog.near, scene.fog.far) } },
    vertexShader: 'attribute float depth;varying float vD;varying vec3 vW;void main(){vD=depth;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `varying float vD;varying vec3 vW;uniform float uT,uUnder;uniform vec3 uFog;uniform vec2 uNear;
    void main(){ vec3 to=cameraPosition-vW;float far=length(to);to/=far;vec2 p=vec2(vW.x-uT*${FLOW},vW.z);
      vec2 a=vec2(1.7,2.9),b=vec2(-2.3,1.9),c=vec2(5.1,-3.7),d=vec2(3.1,7.3);
      float A=dot(p,a)+uT*1.1+sin(p.y*1.3),B=dot(p,b)+uT*1.4+sin(p.x*.9),C=dot(p,c)+uT*2.3+sin(A)*.7,E=dot(p,d)-uT*1.9+sin(B)*.8;
      vec2 s=(a*cos(A)*.030+b*cos(B)*.030+c*cos(C)*.012+d*cos(E)*.010)*exp(-far*.035);
      vec3 n=normalize(vec3(-s.x,1.,-s.y));float f=pow(1.-clamp(abs(dot(n,to)),0.,1.),3.);
      vec3 sky=${XMAS ? 'mix(vec3(.08,.16,.40),vec3(.40,.42,.66),f)' : 'mix(vec3(.10,.36,.52),vec3(.45,.70,.78),f)'},col=${XMAS ? 'mix(vec3(.05,.17,.28),vec3(.01,.06,.16),' : 'mix(vec3(.03,.26,.25),vec3(.008,.13,.20),'}clamp(vD,0.,1.));
      col=mix(col,sky,.12+.6*f+dot(s,vec2(.8,.9)));float sun=max(dot(reflect(-to,n),normalize(vec3(.55,.75,.35))),0.);col+=vec3(1.,.9,.65)*(pow(sun,180.)*1.6+pow(sun,24.)*.12);
      float foam=smoothstep(.62,1.,sin(vD*16.-uT*1.6+sin(p.x*3.+p.y*2.)*1.6)*.5+.5)*(1.-smoothstep(.03,.34,vD));foam+=smoothstep(.985,1.,sin(A*.7)*sin(C*.45))*.35;
      ${XMAS ? 'foam+=(1.-smoothstep(.10,.42,vD+.07*sin(vW.x*5.+sin(vW.z*4.)*2.)))*.9;' : ''}col=mix(col,${XMAS ? 'vec3(.60,.72,.92)' : 'vec3(.86,.95,.93)'},clamp(foam,0.,1.)*.7);
      float al=mix(.62,.95,f)*smoothstep(0.,.35,vD)*(.75+.25*smoothstep(.3,1.4,vD))+foam*.5*smoothstep(0.,.04,vD);
      if(uUnder>.5){col=mix(vec3(.03,.24,.28),vec3(.35,.72,.74),pow(abs(dot(n,to)),3.));al=.72;}
      else col=mix(col,uFog,smoothstep(uNear.x,uNear.y,far));
      gl_FragColor=vec4(col,clamp(al,0.,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const surface = new T.Mesh(g, mat); surface.renderOrder = 1; scene.add(surface);

  // ---- splashes: a small pool of drops and rings that is reused
  const DROPS = 70, RINGS = 14, drops = new T.InstancedMesh(new T.IcosahedronGeometry(.019, 1), new T.MeshBasicMaterial({ color: 0xdff6f4, transparent: true, opacity: .85 }), DROPS), rings = new T.InstancedMesh(new T.RingGeometry(.91, 1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xe8fbf8, transparent: true, opacity: .3, depthWrite: false }), RINGS);
  const M = new T.Matrix4(), Z = new T.Matrix4().makeScale(0, 0, 0), ds = Array.from({ length: DROPS }, () => ({ p: v(), v: v(), t: 0, s: 1 })), rs = Array.from({ length: RINGS }, () => ({ x: 0, z: 0, t: 9, size: 1 })); let nd = 0, nr = 0, busy = true;
  for (const m of [drops, rings]) { m.frustumCulled = false; m.renderOrder = 2; scene.add(m); }
  function ripple(x, z, size = 1) { Object.assign(rs[nr++ % RINGS], { x, z, t: 0, size }); busy = true; }
  function splash(p, k) { // k: 0 a drip, 1 a cannonball
    ripple(p.x, p.z, .5 + k * 1.6); if (k > .4) ripple(p.x, p.z, .3 + k); const n = Math.round(4 + k * 30);
    for (let i = 0; i < n; i++) { const d = ds[nd++ % DROPS], a = Math.random() * 6.283, o = .3 + Math.random() * (.6 + k * 1.6); d.p.set(p.x + Math.cos(a) * .1 * k, WATER + .02, p.z + Math.sin(a) * .1 * k); d.v.set(Math.cos(a) * o, (1 + Math.random() * 1.6) * (.7 + k * 1.3), Math.sin(a) * o); d.t = 1.4; d.s = .4 + Math.random() * (.5 + k); }
  }
  function draw(dt) {
    if (!busy) return; busy = false;
    ds.forEach((d, i) => { if (d.t > 0) { d.t -= dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < WATER - .03) d.t = 0; } if (d.t > 0) { busy = true; M.makeScale(d.s, d.s, d.s).setPosition(d.p); } drops.setMatrixAt(i, d.t > 0 ? M : Z); });
    rs.forEach((r, i) => { r.t += dt; const live = r.t < 1.3; if (live) { busy = true; const s = r.size * (.15 + r.t * .8), y = 1; M.makeScale(s, y, s).setPosition(r.x + r.t * FLOW, WATER + .012 + i * .0004, r.z); } rings.setMatrixAt(i, live ? M : Z); }); 
    drops.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
  }
  // ---- logs bob, and sink a little under your weight
  const { logs } = world;
  function float(dt, P) {
    const t = world.time.value; for (const l of logs) { const s = l.s, m = l.m.position, on = Math.abs(P.pos.y - s.a.y - s.r) < .22 && Math.hypot(P.pos.x - m.x, P.pos.z - m.z) < 1.35 && P.mode === 'ground' ? 1 : 0; if (on && !l.load) ripple(m.x, m.z, 1.6); l.load = on;
      l.v = (l.v || 0) + ((-.12 * on - l.sink) * 40 - (l.v || 0) * 4) * Math.min(dt, .03); l.sink += l.v * Math.min(dt, .03); m.y = WATER + .03 + Math.sin(t * 1.1 + l.i * 2) * .03 + l.sink; lift(s, m.y); l.m.rotation.x = Math.sin(t * .8 + l.i) * .06; }
  }

  // ---- looking around under water
  const clear = scene.fog.color.clone(); mat.uniforms.uFog.value = clear; const S = { under: false, swim: false };
  function look(eye) {
    const now = inWater(eye); if (now) { scene.fog.color.copy(DEEP); scene.fog.near = 0; scene.fog.far = 13; } /* every frame, because follow() in game.js sets the fog for dry land every frame */ if (now === S.under) return; S.under = now; under.value = now ? 1 : 0; world.sky.visible = !now; scene.background = now ? DEEP : null;
  }

  // ---- watching the player for splashes
  const seen = [0, 1].map(() => ({ p: v(), wet: false, t: 0 })), me = { wet: false, t: 0 }; let onSplash = () => {};
  function watch(dt, P, hands, vrHead) {
    const feet = P.pos, wet = vrHead ? inWater(vrHead.clone().setY(vrHead.y - .25)) : P.mode === 'swim' || feet.y < WATER && deep(feet.x, feet.z) > .3; me.t -= dt;
    if (wet !== me.wet) { me.wet = wet; const fall = Math.abs(P.vel.y); if (me.t <= 0 && fall > .8) { const k = clamp(fall / 9, .15, 1); splash(feet, k); onSplash('splash', feet, k); me.t = .3; } }
    S.swim = wet; hands.forEach((h, i) => { const s = seen[i], q = h.pos, w = inWater(q), speed = q.distanceTo(s.p) / Math.max(dt, .001); s.t -= dt; if (w !== s.wet && speed > .7 && speed < 15 && s.t <= 0 && h.live !== false) { const k = clamp(speed / 9, .05, .35); splash(q, k); onSplash(w ? 'paddle' : 'drips', q, k); s.t = .22; } else if (w && speed > 1.3 && speed < 15 && s.t <= 0 && h.live !== false) { onSplash('paddle', q, clamp(speed / 30, .03, .16)); s.t = .5; } s.wet = w; s.p.copy(q); });
  }
  return { S, splash, look, spray: [drops, rings], set onSplash(f) { onSplash = f; }, update(dt, P, hands, eye, vrHead) { watch(dt, P, hands, vrHead); float(dt, P); draw(dt); look(eye); } };
}

// ---- swimming in VR. Runs after gravity and only changes the speed: the water holds you up and slows you down.
// Pulling a hand back or sweeping it out sends you where you look, and pressing it down lifts you.
// Reaching forward or up for the next stroke does nothing, so it never drags you back or under.
const FLOAT = .07, STROKE = { pull: 3.4, sweep: 1.2, lift: 2.2, top: 3.7 }, last = [v(), v()], held = [false, false], move = v(), step = v(), ahead = v(), side = v(), aim = v();
export function swimVR({ head, turned }, P, hands, dt, gravity, look) {
  const over = deep(head.x, head.z) > .3 ? WATER - head.y : -9, wet = clamp((over + .22) / (.22 - FLOAT), 0, 1);
  if (wet) {
    P.vel.y += clamp(over + FLOAT, 0, .5) * 7 * dt; const k = Math.exp(-dt * 1.05 * wet); P.vel.x = lerp(flowAt(head.x, head.z) * wet, P.vel.x, k); P.vel.z *= k; P.vel.y *= Math.exp(-dt * (2 + (P.vel.y < 0 ? 1.6 : 0)) * wet); P.vel.y += gravity * wet * dt; // cancels the gravity of the next frame
    if (Math.hypot(look.x, look.z) > .15) ahead.set(look.x, 0, look.z).normalize(); side.set(-ahead.z, 0, ahead.x); // side: to your right
    const tilt = Math.sign(look.y) * clamp((Math.abs(look.y) - .35) / .45, 0, 1) * .9; aim.copy(ahead).multiplyScalar(Math.sqrt(1 - tilt * tilt)); aim.y = tilt; // a small nod keeps you level, looking well down or up steers you there
  }
  hands.forEach((h, i) => {
    move.copy(h.pos).sub(head); const from = last[i], ok = held[i] && wet > 0 && h.live && !h.grip && !h.hold && !turned && h.pos.y < WATER + .05; held[i] = !!h.live; step.copy(move).sub(from);
    const d = step.length(), speed = d / dt;
    if (ok && speed > .15 && speed < 9) {
      const flat = (.6 + .4 * Math.abs(step.dot(h.nor)) / d) * Math.min(1, speed / .6), back = -step.dot(ahead), out = step.dot(side) * Math.sign(move.dot(side));
      P.vel.addScaledVector(aim, (Math.max(0, back) * STROKE.pull + (back > -.3 * d ? Math.max(0, out) * STROKE.sweep : 0)) * flat); P.vel.y += Math.max(0, -step.y) * STROKE.lift * flat;
    } from.copy(move);
  });
  if (wet) { const s = Math.hypot(P.vel.x, P.vel.z); if (s > STROKE.top) { P.vel.x *= STROKE.top / s; P.vel.z *= STROKE.top / s; } } return wet;
}

// ---- swimming with keys or touch. Returns true while in the water.
const REST = .66; // how deep the feet hang while floating
export function swimKeys(P, wish, dive, jump, dt) {
  const d = deep(P.pos.x, P.pos.z); if (P.mode !== 'swim') { if (d < REST + .08 || P.pos.y > WATER - REST + .1) return false; P.mode = 'swim'; }
  const k = 1 - Math.exp(-dt * 2.6); P.vel.x = lerp(P.vel.x, wish.x * 3.1 + flowAt(P.pos.x, P.pos.z), k); P.vel.z = lerp(P.vel.z, wish.z * 3.1, k);
  if (jump && P.pos.y > WATER - REST - .15) { P.mode = 'air'; P.vel.y = 4.9; return false; }
  const to = dive ? WATER - d + .1 : WATER - REST; P.vel.y += (clamp((to - P.pos.y) * 9, -7, 7) - P.vel.y * 3) * dt; if (d < REST) P.mode = 'ground'; return true;
}
