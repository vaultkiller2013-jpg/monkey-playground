// The Stoker: what still feeds the boilers in Sector B. A burnt-out ape with a fire behind its ribs.
// This file draws it and moves it. Nothing here is a recorded animation: its feet and knuckles are planted on the floor and its joints are worked out from them,
// so it never slides, whatever way it turns. What it wants to do is decided in hunter.js. The model is made by source/make-monster.py.
// The skull monster of Sector 2 (source/make-skull.py) moves the same way with its own proportions, SKULL below, and it can be worn: a player in VR is its head and hands.
import * as T from 'three';

const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), ease = (dt, r) => 1 - Math.exp(-dt * r);
const X = v(1, 0, 0), Y = v(0, 1, 0), Z = v(0, 0, 1), TAU = Math.PI * 2;
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const picture = async (src, color) => { const i = new Image(); i.src = src; await i.decode(); const t = new T.Texture(i); t.flipY = false; if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };

// How each of them holds itself, in metres and radians, upright and on all fours. arm, leg: where hands and feet rest. hang: where the hands hang. palm: how the hand is turned; the skull monster lays it flat
const STOKER = { file: () => import('./monster-model.js'), arm: [[.50, .40], [.34, .86]], leg: [[.24, .02], [.27, -.10]], hips: [1.0, .86], back: [-.16, -.40], pitch: [.02, .62], stride: 1, wrist: .185, hang: [.58, .62, .20], palm: [.15, .55], flat: false, knee: .22, jaw: .62 };
const SKULL = { file: () => import('./skull-model.js'), arm: [[.46, .34], [.54, .56]], leg: [[.20, .02], [.34, -.20]], hips: [.92, .60], back: [-.12, -.46], pitch: [.10, 1.0], stride: .82, wrist: .072, hang: [.50, .50, .14], palm: [.05, -1.42], flat: true, knee: .62, jaw: .72 };
const MAYDAY = { file: () => import('./siren-model.js'), arm: [[.34, .24], [.40, .50]], leg: [[.13, .02], [.20, -.14]], hips: [1.07, .74], back: [-.05, -.30], pitch: [.05, .95], stride: .95, wrist: .06, hang: [.34, .60, .08], palm: [.05, -1.42], flat: true, knee: .22, jaw: .80, grasp: .19 }; // grasp: he closes his hands around what he grabs, this far from the wrist
const FLESH = { file: () => import('./flesh-model.js'), arm: [[.50, .36], [.56, .60]], leg: [[.20, .02], [.34, -.18]], hips: [.97, .64], back: [-.12, -.44], pitch: [.16, .95], stride: .88, wrist: .072, hang: [.52, .56, .16], palm: [.05, -1.42], flat: true, knee: .50, jaw: .78 };
const GUARD = { file: () => import('./guard-model.js'), arm: [[.50, .36], [.56, .60]], leg: [[.19, .02], [.32, -.18]], hips: [.98, .66], back: [-.12, -.42], pitch: [.05, .80], stride: 1.05, wrist: .072, hang: [.50, .54, .10], palm: [.05, -1.42], flat: true, knee: .30, jaw: .60 };
// The Barker of Level 4's carnival (source/make-carnival.py) stands on the same skeleton as the Stoker, so he is held and moved the same way
const BARKER = { file: () => import('./carnival-model.js'), arm: [[.50, .40], [.34, .86]], leg: [[.24, .02], [.27, -.10]], hips: [1.0, .86], back: [-.16, -.40], pitch: [.02, .62], stride: 1, wrist: .185, hang: [.58, .62, .20], palm: [.15, .55], flat: false, knee: .22, jaw: .62 };
// Rime, the yeti of Level 5 (source/make-yeti.py). hair: the color of his long fur
const YETI = { file: () => import('./yeti-model.js'), arm: [[.54, .38], [.42, .84]], leg: [[.25, .02], [.30, -.12]], hips: [1.0, .86], back: [-.12, -.38], pitch: [.04, .60], stride: 1.05, wrist: .165, hang: [.62, .60, .22], palm: [.15, .55], flat: false, knee: .24, jaw: .60, hair: [.80, .87, .96] };
// Major Nobody of Level 6 (source/make-nobody.py): an empty space suit. hair: the crystals that grow out of it. cold: its glow is violet instead of orange
const NOBODY = { ...YETI, file: () => import('./nobody-model.js'), hair: [.62, .30, 1.0], cold: 1 };
// Undertow, the owner's own giant from the deep sea (source/make-undertow.py): short legs, heavy arms and a lantern on a stalk
const UNDERTOW = { file: () => import('./undertow-model.js'), arm: [[.48, .30], [.50, .54]], leg: [[.19, .02], [.30, -.16]], hips: [.97, .66], back: [-.06, -.36], pitch: [.06, .85], stride: .85, wrist: .065, hang: [.52, .60, .12], palm: [.05, -1.42], flat: true, knee: .25, jaw: .62, grasp: .17 };
const KINDS = { stoker: STOKER, skull: SKULL, siren: MAYDAY, flesh: FLESH, guard: GUARD, barker: BARKER, yeti: YETI, nobody: NOBODY, undertow: UNDERTOW };

// Returns a function that makes one: the one that hunts, and one for every player who is the Stoker. They share the shape and the pictures.
export async function buildMonster(U, kind = 'stoker') {
  const { default: D } = await KINDS[kind].file(), g = new T.BufferGeometry(), n = D.n, arr = (k, C) => new C(bytes(D[k]).buffer), q = arr('pos', Uint16Array), pos = new Float32Array(n * 3), uq = arr('uv', Uint16Array), uv = new Float32Array(n * 2);
  for (let i = 0; i < n * 3; i++) pos[i] = D.lo[i % 3] + q[i] / 65535 * (D.hi[i % 3] - D.lo[i % 3]); for (let i = 0; i < n * 2; i++) uv[i] = uq[i] / 65535 * 3 - 1;
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('normal', new T.BufferAttribute(arr('nor', Int8Array), 3, true)); g.setAttribute('skinIndex', new T.BufferAttribute(arr('bone', Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(arr('weight', Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(arr('idx', Uint16Array), 1));
  const [color, normal, glow] = await Promise.all([picture(D.color, true), picture(D.normal), picture(D.glow)]);
  return () => {
  const mine = { uQ: { value: v(0, -9, 0) }, uQc: { value: new T.Color(0) }, uN: { value: normal }, uE: { value: glow }, uHeat: { value: 1 }, uEye: { value: 1 }, uSun: { value: [v(0, 1, 0), v(0, 1, 0)] }, uSunC: { value: [new T.Color(0), new T.Color(0)] }, uShow: { value: 1 }, uCold: { value: KINDS[kind].cold ?? 0 }, uHair: { value: new T.Color(...(KINDS[kind].hair ?? [.060, .050, .048])) } };
  const mat = new T.MeshBasicMaterial({ map: color, side: T.DoubleSide });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, mine);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying mat3 vTurn;varying vec3 vHair;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vTurn=mat3(modelMatrix)*mat3(skinMatrix);vHair=vec3(normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;varying mat3 vTurn;varying vec3 vHair;uniform sampler2D uN,uE;uniform vec3 uL[2],uD[2],uP,uC,uSun[2],uSunC[2],uQ,uQc;uniform float uK[2],uAll,uHeat,uEye,uShow,uCold;uniform vec3 uHair;
      vec3 beam(vec3 at,vec3 way,float k,vec3 n,vec3 e,float shine){vec3 q=vW-at;float r=length(q);q/=r;float c=dot(q,way),l=max(dot(n,-q)*.85+.15,0.);return vec3(1.,.92,.76)*k*(.72*smoothstep(.7,.96,c)+.28*smoothstep(-.1,.85,c))*(l+shine*pow(max(dot(n,normalize(e-q)),0.),24.))/(1.+.05*r*r);}`)
      .replace('#include <map_fragment>', `
      bool hair=vMapUv.x<-.5;vec4 tx=texture2D(map,vMapUv);vec3 n,skin=tx.rgb;float hot=0.;
      if(hair){skin=uHair*vMapUv.y*vMapUv.y;n=vHair;if(!gl_FrontFacing&&uHair.r<.5)n=-n;}else{n=texture2D(uN,vMapUv).xyz*2.-1.;hot=texture2D(uE,vMapUv).r;}
      n=normalize(vTurn*n);diffuseColor.rgb=skin;`)
      .replace('#include <opaque_fragment>', `
      vec3 e=normalize(cameraPosition-vW);float gloss=hair?.5:.18+.5*smoothstep(.25,.7,skin.r);vec3 lit=vec3(.010,.013,.017);
      for(int i=0;i<2;i++){if(uK[i]>0.){lit+=beam(uL[i],uD[i],uK[i],n,e,gloss);if(i==0){vec3 q=vW-uL[0];lit+=vec3(.9,.95,1.)*uK[0]*.085/(1.+dot(q,q)*.35);}}lit+=uSunC[i]*(max(dot(n,uSun[i])*.75+.25,0.)+gloss*.6*pow(max(dot(n,normalize(e+uSun[i])),0.),20.))*uAll;}
      {vec3 q=uP-vW;float r2=dot(q,q);lit+=uC*(.2+.8*max(dot(n,q)/sqrt(r2),0.))/(1.+r2*.35);}
      {vec3 q=uQ-vW;float r2=dot(q,q);lit+=uQc*max(dot(n,q)/sqrt(r2),0.)/(1.+r2*5.)*1.6;}
      float edge=pow(1.-abs(dot(n,e)),3.);lit+=vec3(.05,.065,.08)*edge*(.4+uAll);
      outgoingLight=skin*lit;float eye=smoothstep(.93,.99,hot),fire=hot*(1.-eye);vec3 g=mix(vec3(.75,.06,.008),vec3(1.7,.72,.16),fire*fire*min(uHeat,1.3))*fire*uHeat*1.3+vec3(2.2,1.25,.42)*eye*uEye;outgoingLight+=mix(g,vec3(g.g*1.05,g.b*1.6,g.r),uCold);if(hair)outgoingLight+=skin*uCold*(.10+.22*uHeat);
      outgoingLight*=uShow;
      #include <opaque_fragment>`);
  }; mat.customProgramCacheKey = () => 'stoker';
  const root = new T.Group(), bones = [], B = {}; for (const [name, p, x, y, z] of D.bones) { const b = new T.Bone(), rest = v(x, y, z); b.name = name; b.rest = rest; b.up1 = p < 0 ? null : bones[p]; b.off = p < 0 ? rest.clone() : rest.clone().sub(bones[p].rest); b.position.copy(b.off); (p < 0 ? root : bones[p]).add(b); b.want = Q(); b.at = rest.clone(); bones.push(b); B[name] = b; }
  root.updateMatrixWorld(true); const m = new T.SkinnedMesh(g, mat); m.frustumCulled = false; m.bind(new T.Skeleton(bones), new T.Matrix4()); root.add(m); root.visible = false; root.name = kind;
  return new Stoker(root, bones, B, mine, m, KINDS[kind]);
  };
}

// A joint chain's turn: takes the direction a bone has in the model to the direction it should have, with the bend to the wanted side.
const FINGERS = ['fa', 'fb', 'fc', 'fd'], _e = new T.Euler(), _a = v(), _b = v(), _c = v(), _m = new T.Matrix4(), _q = Q(), frame = (out, dir, side) => { _a.copy(dir).normalize(); _b.copy(side).addScaledVector(_a, -side.dot(_a)); if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); _b.normalize(); _c.crossVectors(_a, _b); return out.setFromRotationMatrix(_m.makeBasis(_a, _b, _c)); };

class Stoker {
  constructor(root, bones, B, look, mesh, shape) {
    Object.assign(this, { root, bones, B, look, mesh, shape }); this.worn = null; this.size = 1; this.floor = null; /* size: everything below happens in the size of the model, and only the result is made bigger, so a giant takes long, slow steps */ this.pos = v(); this.yaw = 0; this.speed = 0; this.t = Math.random() * 9; this.last = null; this.turnV = 0; this.phase = 0; this.onStep = null;
    // how it holds itself. Each eases towards what is wanted: four: 0 upright, 1 on all fours. low: ducks. reach: 0 to 1 arms towards `grab`. tall: stretches up. sniff: nose to the floor
    this.want = { four: 0, low: 0, reach: 0, tall: 0, sniff: 0, jaw: .1, heat: .6, look: null, grab: v(), sway: 1, calm: false }; this.now = { four: 0, low: 0, reach: 0, tall: 0, sniff: 0, jaw: .1, heat: .6 }; this.lookAt = v(0, 1.5, 3); this.headQ = Q(); this.tilt = 0; this.tiltTo = 0; this.tiltT = 2;
    this.limbs = [['thighL', 'shinL', 'footL', 'toeL', 1, 0], ['thighR', 'shinR', 'footR', 'toeR', -1, 0], ['armL', 'foreL', 'handL', null, 1, 1], ['armR', 'foreR', 'handR', null, -1, 1]].map(([a, b, c, d, s, arm]) => { const A = B[a], E = B[b], C = B[c]; return { A, E, C, D: d && B[d], s, arm, l1: E.off.length(), l2: C.off.length(), pole: arm ? v(s * .45, .1, -1) : v(s * .22, .1, 1), knee: v(s * shape.knee, .1, 1), foot: v(), from: v(), to: v(), up: 0, u: 1, air: false, swing: v() }; });
    for (const l of this.limbs) { l.r1 = frame(Q(), l.E.off, l.pole).invert(); l.r2 = frame(Q(), l.C.off, l.pole).invert(); }
  }
  place(x, y, z, yaw) { this.pos.set(x, y, z); this.yaw = yaw; this.last = null; this.speed = 0; for (const l of this.limbs) l.fresh = true; }
  home(l, out, k) { const n = this.now, f = n.four; const [a, b] = l.arm ? this.shape.arm : this.shape.leg; out.set(l.s * lerp(a[0], b[0], f), 0, lerp(a[1], b[1], f)); out.applyAxisAngle(Y, this.yaw).add(this.pos); return out; }
  under(p) { const k = this.size; return this.floor ? this.floor(p.x * k, p.z * k, this.pos.y * k) / k : this.pos.y; } // uneven ground: every foot finds its own height
  update(dt) {
    if (dt <= 0) return; const { B, now: n, want: w, shape: G, worn: W, size } = this; this.pos.divideScalar(size); if (this.was !== size) { this.was = size; this.last = null; for (const l of this.limbs) l.fresh = true; } this.t += dt; for (const k in n) n[k] += (w[k] - n[k]) * ease(dt, { jaw: 9, heat: 3, reach: 9, four: 5 }[k] ?? 4);
    if (!this.last) { this.last = this.pos.clone(); this.lastYaw = this.yaw; } const vel = this.vel ??= v(), go = _a.copy(this.pos).sub(this.last).divideScalar(dt); if (go.length() > 14) { go.set(0, 0, 0); for (const l of this.limbs) l.fresh = true; } vel.lerp(go, ease(dt, 12)); this.last.copy(this.pos); const dy = Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw)); this.lastYaw = this.yaw; this.turnV += (dy / dt - this.turnV) * ease(dt, 8);
    const sp = this.speed = Math.hypot(vel.x, vel.z), f = n.four, run = smoothstep(sp, 2.6, 4.6), stride = lerp(lerp(1.15, 1.9, smoothstep(sp, .8, 2.6)), 2.5 + clamp(sp - 4, 0, 3) * .3, run * f) * G.stride, rate = Math.max(sp / stride, Math.min(1.1, Math.abs(this.turnV) * .38)), idle = sp < .06 && Math.abs(this.turnV) < .25; const H = v();
    // ---- feet and knuckles. Each has its moment in the cycle to lift, swing over and be put down again
    if (!idle) this.phase = (this.phase + rate * dt) % 1; const duty = lerp(.64, .42, run), offs = [0, lerp(.5, .16, run * f), lerp(.55, .5, run * f), lerp(.05, .66, run * f)]; let down = 0;
    this.limbs.forEach((l, i) => {
      if (l.fresh) { this.home(l, l.foot); l.from.copy(l.foot); l.to.copy(l.foot); l.air = false; l.fresh = false; } this.home(l, H); const off = Math.hypot(l.foot.x - H.x, l.foot.z - H.z); let u = (this.phase + offs[i]) % 1, lift = u > duty;
      if (idle && !l.air && off > .14 && !this.limbs.some(o => o.air && o.arm === l.arm)) l.solo = l.air = true, l.k = 0, l.from.copy(l.foot); else if (!idle && lift && !l.air) { l.air = true; l.solo = false; l.from.copy(l.foot); l.k = 0; }
      if (l.air) { l.k = l.solo || idle ? l.k + dt / .38 : Math.max(l.k, (u - duty) / (1 - duty)); if (!l.solo && !lift && !idle) l.k = 1; const ahead = duty / Math.max(rate, .01) * .5; H.x += clamp(vel.x * ahead, -1, 1) * (l.solo ? 0 : 1); H.z += clamp(vel.z * ahead, -1, 1) * (l.solo ? 0 : 1); const k = clamp(l.k, 0, 1), e = k * k * (3 - 2 * k); l.foot.lerpVectors(l.from, H, e); l.up = Math.sin(Math.PI * k) * lerp(.14, .26, run) * (l.arm ? .8 : 1); l.pitch = Math.sin(Math.PI * Math.min(1, k * 1.2)) * .9; l.foot.y = this.under(l.foot); if (k >= 1) { l.air = false; l.up = 0; l.pitch = 0; if (!l.arm || f > .5) this.onStep?.(size === 1 ? l.foot : l.foot.clone().multiplyScalar(size), sp * size, l.arm); } } else { l.pitch = 0; l.up = 0; if (off > 1.3) l.fresh = true; }
      l.foot.y += (this.under(l.foot) - l.foot.y) * ease(dt, 14); if (!l.air) down++;
    });
    // ---- the body, in the model's own space: x to its left, z ahead
    const breath = Math.sin(this.t * (1.5 + run * 5)), ph = this.phase * TAU, bob = lerp(Math.cos(ph * 2) * .022, Math.sin(ph + .6) * .085, run * f) * Math.min(1, sp * 1.4), sway = Math.sin(ph) * (1 - f * .7) * Math.min(1, sp), flex = Math.sin(ph + .3) * run * f;
    this.sag = (this.sag ?? 0) + ((sp - (this.sp1 ?? 0)) / dt * .012 - (this.sag ?? 0)) * ease(dt, 6); this.sp1 = sp; const lean = clamp(this.sag, -.18, .2) + sp * .025 * (1 - f), sniff = n.sniff, tall = n.tall, low = n.low * (1 - f);
    const hips = this.hips ??= v(); hips.set(-sway * .045, lerp(...G.hips, f) - low * .20 - sniff * (G.flat ? .16 : .24) + tall * .05 + bob + breath * .006, lerp(...G.back, f) - tall * .02);
    const pitch = lerp(...G.pitch, f) + (W?.lean ?? 0) + low * .32 + sniff * .72 - tall * .42 + lean, roll = clamp(-this.turnV * .05 * (.4 + sp * .3), -.2, .2), E = this.E ??= new T.Euler(), q0 = this.q0 ??= Q(), set = (b, x, y, z) => b.want.setFromEuler(E.set(x, y, z, 'YXZ'));
    set(B.hips, pitch * .45 + flex * .16, sway * .12, roll + sway * .05); set(B.spine, pitch * .78 - flex * .06, sway * .02, roll - sway * .03); set(B.chest, pitch - flex * .20 + breath * .018, -sway * .13, roll - sway * .05);
    for (const b of [B.hips, B.spine, B.chest]) this.fk(b, hips);
    set(B.neck, pitch * .55 + breath * .01 - tall * .1 + sniff * .35, -sway * .05, 0); this.fk(B.neck); if (W) { this.fk(B.head); H.copy(W.head).divideScalar(size).sub(this.pos).applyAxisAngle(Y, -this.yaw).sub(B.head.at); hips.add(H); for (const b of [B.hips, B.spine, B.chest]) this.fk(b, hips); this.fk(B.neck); } // worn: the whole body hangs from the player's head
    // ---- the head follows what it looks at, a little late, and tips to one side as if it listens
    if (!w.look) H.set(Math.sin(this.t * .55) * 1.6 * w.sway, lerp(1.35, .1, sniff), lerp(3, 1.6, sniff)).applyAxisAngle(Y, this.yaw).add(this.pos); else H.copy(w.look).divideScalar(size); this.lookAt.lerp(H, ease(dt, w.look ? 7 : 3)); this.tiltT -= dt; if (this.tiltT < 0) { this.tiltT = 1.4 + Math.random() * 3; this.tiltTo = (Math.random() - .5) * (sp > 2 ? .2 : .75); } this.tilt += (this.tiltTo - this.tilt) * ease(dt, w.calm ? 3 : 9);
    B.head.at.copy(B.head.off).applyQuaternion(B.neck.want).add(B.neck.at); H.copy(this.lookAt).sub(this.pos).applyAxisAngle(Y, -this.yaw).sub(B.head.at); const ya = clamp(Math.atan2(H.x, H.z), -1.75, 1.75), pi = clamp(-Math.atan2(H.y, Math.hypot(H.x, H.z)), -1.1, .9); q0.setFromEuler(E.set(pi - .05 - n.jaw * .22, ya, this.tilt, 'YXZ')); this.headQ.slerp(q0, ease(dt, 11)); B.head.want.copy(this.headQ); this.fk(B.head);
    if (W) { B.head.want.copy(W.turn).premultiply(q0.setFromAxisAngle(Y, -this.yaw)); this.fk(B.head); } else if (Math.abs(ya) > .5) B.neck.want.premultiply(q0.setFromAxisAngle(Y, ya * .35)); this.fk(B.neck); this.fk(B.head); B.jaw.want.copy(B.head.want).multiply(q0.setFromAxisAngle(X, clamp(n.jaw + (sp > 2 ? .06 * Math.sin(this.t * 13) : .015 * breath), -.05, 1) * G.jaw - .12)); this.fk(B.jaw);
    // ---- arms and legs
    for (const l of this.limbs) {
      const S = l.s < 0 ? 'R' : 'L'; if (l.arm) { const c = B['clav' + S]; c.want.copy(B.chest.want).multiply(q0.setFromAxisAngle(Z, l.s * (.03 * breath + n.reach * .2 + tall * .3))); this.fk(c); } this.fk(l.A);
      const T1 = l.swing; H.copy(l.foot); H.y += l.up; H.sub(this.pos).applyAxisAngle(Y, -this.yaw); const hand = W && l.arm ? W.arms[l.s > 0 ? 0 : 1] : null;
      if (hand) H.copy(hand.target).divideScalar(size).sub(this.pos).applyAxisAngle(Y, -this.yaw); else if (l.arm) { // knuckles on the floor, hanging at its sides, or out for you
        H.y += G.wrist; const sw = Math.sin(ph + (l.s > 0 ? 0 : Math.PI)) * Math.min(1, sp * .8) * .26, hang = _c.set(l.s * (G.hang[0] + .02 * breath), G.hang[1] - low * .16 + tall * .5 - sniff * .1 + Math.abs(sw) * .12, G.hang[2] + sw + pitch * .35); if (sniff) hang.lerp(H, sniff * .9); H.lerpVectors(hang.clone(), H.clone(), smoothstep(f, .25, .85));
        if (n.reach > .01) { const g = w.grab.clone().divideScalar(size).sub(this.pos).applyAxisAngle(Y, -this.yaw); g.x += l.s * (G.grasp ? .10 : .17); g.y += .02; g.z -= G.grasp ?? 0; H.lerp(g, n.reach); } if (tall > .01) H.lerp(hang.set(l.s * .34, 2.75 + .14 * Math.sin(this.t * 2.6 + l.s), .5), tall * .95);
      } else { const p = l.pitch; H.y += l.D.rest.y; T1.copy(l.C.rest).sub(l.D.rest).applyAxisAngle(X, p * .8 + run * .15); H.add(T1); }
      // two bones and a target
      const a = l.A.at, d = _c.copy(H).sub(a), far = d.length(), grow = hand ? clamp(far / ((l.l1 + l.l2) * .995), 1, 2.6) : 1, l1 = l.l1 * grow, l2 = l.l2 * grow, L = clamp(far, .15, (l1 + l2) * .995), dir = d.normalize().clone(), pole = (G.flat ? l.knee : l.pole).clone(); if (hand) pole.set(l.s * .75, .2, -.6); else if (l.arm) pole.set(l.s * lerp(.5, .75, f), .1 + n.reach * -.8, lerp(-1, -.55, f)); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const ca = clamp((l1 ** 2 + L * L - l2 ** 2) / (2 * l1 * L), -1, 1), el = a.clone().addScaledVector(dir, l1 * ca).addScaledVector(pole, l1 * Math.sqrt(1 - ca * ca)), end = a.clone().addScaledVector(dir, L);
      l.A.want.copy(frame(_q, el.clone().sub(a), pole)).multiply(l.r1); this.fk(l.E); l.E.at.copy(el); l.E.want.copy(frame(_q, end.clone().sub(el), pole)).multiply(l.r2); this.fk(l.C); l.C.at.copy(end); if (l.arm) { l.E.position.copy(l.E.off).multiplyScalar(grow); l.C.position.copy(l.C.off).multiplyScalar(grow); }
      if (hand) { this.grip(l, hand, S); continue; }
      if (l.arm && G.flat) { q0.setFromEuler(E.set(lerp(lerp(...G.palm, smoothstep(f, .3, .9)), -1.45, n.reach) - tall * 1.4 + l.up * 2.6, l.s * .30 * f, 0, 'YXZ')); l.C.want.copy(q0).slerp(l.E.want, .3 * (1 - f)); } else if (l.arm) { q0.setFromEuler(E.set(lerp(.15, .55, f) - n.reach * 1.5 - tall * 1.9 - l.up * 2, 0, l.s * .05)); l.C.want.copy(q0).slerp(l.E.want, .35 * (1 - f)); } else l.C.want.setFromAxisAngle(X, l.pitch * .8 + run * .15);
      this.fk(l.C); l.C.at.copy(end); if (l.D) { l.D.want.setFromAxisAngle(X, l.pitch * .25); this.fk(l.D); }
      else if (G.flat) { const down = f * (1 - n.reach) * (1 - Math.min(1, l.up * 6)), open = n.reach; for (const k of FINGERS) { const i = FINGERS.indexOf(k), wig = .09 * Math.sin(this.t * 1.7 + i * 1.3 + l.s), c1 = lerp(lerp(.20 + wig, G.grasp ? .62 : -.10 + wig * .6, open), -.20, down), c2 = lerp(lerp(.42 + wig, G.grasp ? .95 : .42 + wig, open), .40, down); this.finger(k + '1' + S, l.C, c1, (i === 3 ? -1.4 : i - 1) * .10 * l.s * (open + down)); this.finger(k + '2' + S, B[k + '1' + S], c2, 0); } }
      else for (const k of FINGERS) { const i = FINGERS.indexOf(k), wig = .10 * Math.sin(this.t * 2.1 + i * 1.3 + l.s), c1 = lerp(.12 + wig, .55, f) - n.reach * .75 - tall * .4 + l.up, c2 = lerp(.35 + wig, .1, f) - n.reach * .2, f1 = B[k + '1' + S], f2 = B[k + '2' + S]; f1.want.copy(l.C.want).multiply(q0.setFromEuler(E.set(-c1 * .0 + (f > .5 ? -.2 : c1 * .5), 0, (i - 1) * .10 * l.s * n.reach))); this.fk(f1); f2.want.copy(f1.want).multiply(q0.setFromAxisAngle(X, c2)); this.fk(f2); }
    }
    for (const b of this.bones) { if (b.up1) b.quaternion.copy(_q.copy(b.up1.want).invert().multiply(b.want)); else { b.quaternion.copy(b.want); b.position.copy(b.at); } }
    this.root.position.copy(this.pos.multiplyScalar(size)); this.root.scale.setScalar(size); this.root.rotation.y = this.yaw; this.root.updateMatrixWorld(true); const h = n.heat; this.look.uHeat.value = h * (.86 + .14 * breath) + .05 * Math.sin(this.t * 7.3); this.look.uEye.value = .55 + h * .6; this.down = down;
  }
  finger(name, on, bend, side) { const b = this.B[name]; b.want.copy(on.want).multiply(_q.setFromEuler(_e.set(bend, 0, side))); this.fk(b); }
  // A worn hand: turned like the player's own, with every finger bent as far as theirs. dir: where the fingers point, nor: where the palm looks
  grip(l, h, S) {
    const c = l.C.want; _a.copy(h.dir).normalize(); _b.copy(h.nor).addScaledVector(_a, -h.nor.dot(_a)).normalize(); _c.crossVectors(_a, _b); c.setFromRotationMatrix(_m.makeBasis(_c, _a.negate(), _b.negate())).premultiply(_q.setFromAxisAngle(Y, -this.yaw)); this.fk(l.C); l.C.at.copy(h.target).divideScalar(this.size).sub(this.pos).applyAxisAngle(Y, -this.yaw); l.C.scale.setScalar(this.worn.size ?? 1);
    const b = h.bend, bends = [b[2], b[1], b[0], b[3]]; FINGERS.forEach((k, i) => { const u = bends[i]; this.finger(k + '1' + S, l.C, i === 3 ? u * .7 : u * 1.25 - .06, i === 3 ? -l.s * u * .5 : 0); this.finger(k + '2' + S, this.B[k + '1' + S], u * 1.45 + .12, 0); });
  }
  tip(arm, out) { return this.spot('fa2' + (arm ? 'R' : 'L'), out, 0, -.165, -.03); } // the claw of its pointer finger
  // Puts it on a player: head is where their eyes are, turn which way they look, arms their two hands. Without a player it goes back to moving by itself.
  wear(o) {
    if (!o) { if (this.worn) { this.worn = null; for (const l of this.limbs) { l.fresh = true; if (l.arm) l.C.scale.setScalar(1); } this.hide(false); } return; }
    const W = this.worn ??= { head: v(), turn: Q(), arms: null, lean: 0, size: 1 }, k = this.size, high = (o.eyes.y - o.floor) / k, f = 1 - smoothstep(high, 1.15, 1.75); this.want.four = f; W.lean = clamp(1.05 - high, 0, .5) * .9; W.turn.copy(o.turn); W.arms = o.arms; W.size = o.size ?? 1; W.head.set(0, -.10 * k, -.17 * k).applyQuaternion(o.turn).add(o.eyes);
    const back = lerp(.10, .34, this.now.four) * k; this.pos.set(W.head.x - Math.sin(o.yaw) * back, Math.max(o.floor, o.eyes.y - 1.85 * k), W.head.z - Math.cos(o.yaw) * back); this.yaw = o.yaw;
  }
  hide(head) { const k = head ? .001 : 1; if (this.B.head.scale.x !== k) { this.B.head.scale.setScalar(k); this.root.updateMatrixWorld(true); } } // you never see your own head from the inside
  fk(b, at) { if (at && !b.up1) b.at.copy(at); else b.at.copy(b.off).applyQuaternion(b.up1.want).add(b.up1.at); }
  spot(name, out, x = 0, y = 0, z = 0) { return out.set(x, y, z).applyMatrix4(this.B[name].matrixWorld); } // a point on a bone, in the world
}

// Mayday lifts whoever it catches up to its horn and swallows them. Where the monkey is t seconds after it was caught at `from`; the hands follow it
export const MEAL = { lift: [.55, 1.8], gulp: [2.2, 2.75] };
export function meal(M, t, from, out) {
  const k = M.size, a = smoothstep(t, ...MEAL.lift), b = smoothstep(t, ...MEAL.gulp), ahead = lerp(.80, .20, b) * k; out.set(M.pos.x + Math.sin(M.yaw) * ahead, M.pos.y + lerp(1.86, 1.94, b) * k - .5, M.pos.z + Math.cos(M.yaw) * ahead);
  const y = lerp(from.y, out.y, a), side = a * a; out.set(lerp(from.x, out.x, side), y, lerp(from.z, out.z, side)); return out;
}
