// Your companion: a tiger, a floating goldfish, a baby elephant, a dog or a cat from the coin shop. It follows you everywhere, and
// only you can see it: nothing about it is ever sent to the other players (see `solo` in cosmetics.js).
// The shapes are in companion-model.js, which source/make-companions.mjs makes. It is loaded after the game has started.
import * as T from 'three';
import { LITE, HEADSET } from './device.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep } = T.MathUtils, PI = Math.PI, TAU = PI * 2, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const headset = HEADSET.test(navigator.userAgent), SHELLS = LITE ? 2 : headset ? 3 : 7;
// kind: how the shader paints it. fur: how long, in metres. back: how far behind you it walks. room: how close it stands. fast: when it runs instead of trots
const KINDS = {
  tiger: { kind: 0, fur: .0105, back: .95, room: .62, trot: 1.1, fast: 2.6, sit: [.165, -.56], tail: [.12, .3, .5, .55] },
  dog: { kind: 1, fur: .0125, back: .8, room: .5, trot: .8, fast: 2.1, sit: [.118, -.6], wag: 1, tail: [0, 0, 0, 0] },
  cat: { kind: 2, fur: .0075, back: .75, room: .45, trot: .7, fast: 1.8, sit: [.094, -.66], tail: [0, 0, .1, .15] },
  elephant: { kind: 3, fur: 0, back: 1.05, room: .72, trot: 9, fast: 99, tail: [0, 0, 0, 0] },
  goldfish: { kind: 4, fur: 0, fish: true, size: 1.25, room: .5 },
};
export const isCompanion = id => Object.hasOwn(KINDS, id);

// ---- the models
let models = null, loading = null; const shapes = new Map(), ready = [];
export const loadCompanions = () => loading ??= import('./companion-model.js').then(m => { models = m.default; for (const f of ready.splice(0)) f(); return true; }).catch(e => { loading = null; console.warn('No companions:', e); return false; });
export const whenLoaded = f => { if (models) f(); else ready.push(f); };
function shape(id) {
  if (shapes.has(id)) return shapes.get(id); const m = models[id], raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, g = new T.BufferGeometry(), at = new Uint16Array(raw(m.pos)), pos = new Float32Array(m.n * 3), two = new Uint8Array(raw(m.si)), w = new Uint8Array(raw(m.sw)), nor = new Int8Array(raw(m.nor)), N = new Int8Array(m.n * 4), si = new Uint8Array(m.n * 4), sw = new Uint8Array(m.n * 4);
  for (let i = 0; i < m.n; i++) { for (let j = 0; j < 3; j++) { pos[i * 3 + j] = m.lo[j] + at[i * 3 + j] / 65535 * m.size; N[i * 4 + j] = nor[i * 3 + j]; } si[i * 4] = two[i * 2]; si[i * 4 + 1] = two[i * 2 + 1]; sw[i * 4] = w[i]; sw[i * 4 + 1] = 255 - w[i]; }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('tint', new T.BufferAttribute(new Uint8Array(raw(m.tint)), 4, true)); g.setAttribute('fuzz', new T.BufferAttribute(new Uint8Array(raw(m.fuzz)), 1, true)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(raw(m.idx)), 1)); g.computeBoundingSphere();
  shapes.set(id, g); return g;
}
// One shader for all five, so that it is made only once. The stripes, scales and wrinkles are worked out for every dot, and stay sharp up close
const paints = new Map(); function paint(id, h) { // h: 0 is the skin, and up to 1 are the layers of fur above it
  const key = id + h; if (paints.has(key)) return paints.get(key); const K = KINDS[id], m = new T.MeshStandardMaterial({ roughness: .9 }), own = { uKind: { value: K.kind }, uH: { value: h }, uFur: { value: K.fur } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, own); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint;attribute float fuzz;varying vec4 vTint;varying float vFuzz;varying vec3 vAt,vUp;uniform float uH,uFur;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint=tint;vFuzz=fuzz;vAt=position;vUp=normal;transformed+=(normal*uH+vec3(0.,-.42,-.3)*uH*uH)*uFur*fuzz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vTint;varying float vFuzz;varying vec3 vAt,vUp;uniform float uH,uFur;uniform int uKind;
      float hs(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float edge(float d){float e=max(fwidth(d),.03);return smoothstep(-e,e,d);}
      // stripes that go round the body, the legs, the tail and the head. k: how big the animal is, compared with the tiger
      float stripes(vec3 p,float k){p/=k;float x=abs(p.x),wob=(ns(p*vec3(9.,13.,9.)+7.)-.5)*2.,thin=ns(p*vec3(14.,22.,14.)+31.);float d;
        if(p.z>.315&&p.y>.42){ // the forehead has bars across it, and the cheeks have some too
          float up=p.y-.5,bar=sin((up*1.+x*.55)*165.+wob*1.1)-.45;float top=smoothstep(.532,.545,p.y)*(1.-smoothstep(.062,.075,x));float side=sin((p.z+up*.35)*175.+wob)-.35;d=max(mix(-1.,bar,top),mix(-1.,side,smoothstep(.055,.066,x)*smoothstep(.43,.46,p.y)*(1.-smoothstep(.41,.425,p.z))));return edge(d);}
        if(p.z<-.275){float s=sin((p.z*.75+p.y*.9)*78.+wob*.4)-.05;d=p.z<-.565&&p.y>.19?1.:s;return edge(d);}
        if(p.y<.245||x>.079&&p.y<.27){d=sin(p.y*105.+wob*1.6+p.z*14.)-.42-smoothstep(.1,.05,p.y)*2.;return edge(d);}
        float w=sin(p.z*92.+wob*2.1+p.y*7.)-.38-smoothstep(.36,.25,p.y)*.75+(thin-.5)*.9;float back=smoothstep(.425,.44,p.y+.03*wob)*.0;return edge(max(w,back));}`)
      .replace('#include <map_fragment>', `vec3 c=vTint.rgb*vTint.rgb;float isFur=step(.02,vFuzz);
      if(uKind==0&&isFur>.5&&vTint.b<.9)c=mix(c,vec3(.012,.008,.007),stripes(vAt,1.)*smoothstep(.02,.2,vFuzz)*.96);
      else if(uKind==2&&isFur>.5&&vTint.b<.93)c=mix(c,vec3(.035,.036,.042),stripes(vAt*vec3(1.6,1.72,1.72)+vec3(0.,.012,.03),1.)*.85*smoothstep(.1,.3,vFuzz));
      else if(uKind==3){vec3 q=mat3(.8,.36,-.48,0.,.8,.6,.6,-.48,.64)*vAt;float w=ns(q*vec3(70.,170.,70.)+ns(q*40.)*2.)*.6+ns(q.zxy*vec3(230.,90.,190.))*.4,f=ns(q*24.);if(vTint.a>.8){c*=.72+.38*w+.22*f;float ring=vAt.z>.32&&vAt.y<.4?smoothstep(.55,1.,sin((vAt.y-vAt.z*.25)*330.+f*3.)):0.;c*=1.-.3*ring;}}
      else if(uKind==4&&vFuzz>.5){vec2 q=vec2(vAt.z*118.,(vAt.y+vAt.x*.0)*98.);float row=floor(q.x);vec2 g=vec2(fract(q.x),fract(q.y+.5*mod(row,2.))-.5);float r=length(vec2(g.x*.95,g.y*1.15));c*=.78+.42*smoothstep(.62,.2,abs(r-.28))-.38*smoothstep(.5,.62,r)*step(.3,g.x);c+=vec3(.25,.16,.05)*smoothstep(.35,.0,length(g-vec2(.35,.1)));}
      if(uFur>0.&&isFur>.5){float clump=sin(vAt.z*95.+3.*sin(vAt.y*80.))*cos(vAt.y*120.+2.*sin(vAt.x*110.+vAt.z*60.));vec3 q=vAt*520.+clump*uH*uH*1.2,cell=floor(q);float n=hs(cell),far=smoothstep(.35,1.3,fwidth(q.x)+fwidth(q.y)+fwidth(q.z));
        if(uH>0.){if(n<mix(uH*.82+.1,uH*.95+.28,far*.5)||vFuzz<.12)discard;c*=.7+.46*uH+.26*(hs(cell+3.)-.5)*(1.-far)+.07*clump;}else c*=.74;}
      diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vTint.a;')
      .replace('#include <opaque_fragment>', 'if(uFur>0.&&vFuzz>.1)outgoingLight+=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),2.5)*.5;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'companion'; paints.set(key, m); return m;
}

// ---- one body, that can stand, walk, trot, run, sit and swim. The turntable in the shop has one too
export function companionBody(id, shells = SHELLS) {
  const M = models[id], K = KINDS[id], g = shape(id), root = new T.Group(), bones = M.bones.map(([name]) => Object.assign(new T.Bone(), { name })), rest = M.bones.map(b => v(...b.slice(2))), B = {}, R = {}; root.name = 'companion';
  M.bones.forEach(([name, p], i) => { B[name] = bones[i]; R[name] = rest[i]; bones[i].position.copy(rest[i]); if (p < 0) root.add(bones[i]); else { bones[i].position.sub(rest[p]); bones[p].add(bones[i]); } });
  const skeleton = new T.Skeleton(bones, rest.map(p => new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), layer = h => { const m = new T.SkinnedMesh(g, paint(id, h)); m.bind(skeleton, new T.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; root.add(m); return m; }, skin = layer(0); skin.castShadow = true;
  const fur = K.fur ? Array.from({ length: shells }, (_, i) => layer((i + 1) / shells)) : [], S = { t: Math.random() * 9, phase: 0, speed: 0, sit: 0, blink: 2, happy: 0, look: 0, nod: 0, lookTo: 0, nodTo: 0, ear: 0, earT: 2, earS: 1, turn: 0, wet: 0, trumpet: 0, trumpetT: 6 };
  const legs = K.fish ? [] : [['hind', 'L', 0], ['fore', 'L', .25], ['hind', 'R', .5], ['fore', 'R', .75]].map(([k, s, at], i) => { const [U, L, F] = ['U', 'L', 'F'].map(q => R[k + q + s]), a = q => Math.atan2(q.z, q.y), t = L.clone().sub(U), h = F.clone().sub(L), l1 = Math.hypot(t.y, t.z), l2 = Math.hypot(h.y, h.z), a1 = a(t), a2 = a(h); return { fore: k === 'fore', k, s, i, at, U: B[k + 'U' + s], L: B[k + 'L' + s], F: B[k + 'F' + s], u: U, f: F, l1, l2, a1, a2, bend: Math.sign(Math.sin(a2 - a1)) || 1 }; });
  const H = legs.length ? R.foreUL.y : 0, tail = [0, 1, 2, 3].map(i => B['tail' + i]).filter(Boolean), trunk = [0, 1, 2, 3].map(i => B['trunk' + i]).filter(Boolean), hip = v(), to = v();

  // Bends one leg so that its ankle is at (y, z), seen from the side. up: how far the part it hangs on is tipped forward
  function reach(l, y, z, up, foot, parent, out) {
    hip.copy(l.u).sub(parent.rest); { const c = Math.cos(up), s = Math.sin(up), a = hip.y * c - hip.z * s, b = hip.y * s + hip.z * c; hip.y = a + parent.y; hip.z = b + parent.z; } let dy = y - hip.y, dz = z - hip.z, d = Math.hypot(dy, dz); const most = (l.l1 + l.l2) * .998, D = clamp(d, Math.abs(l.l1 - l.l2) + .01, most), aim = Math.atan2(dz, dy);
    const open = Math.acos(clamp((l.l1 ** 2 + D ** 2 - l.l2 ** 2) / (2 * l.l1 * D), -1, 1)), a1 = aim - open * l.bend, kx = Math.cos(a1) * l.l1, kz = Math.sin(a1) * l.l1, a2 = Math.atan2(Math.sin(aim) * D - kz, Math.cos(aim) * D - kx), r1 = a1 - l.a1 - up, r2 = a2 - l.a2;
    l.U.rotation.set(r1, 0, out); l.L.rotation.x = r2 - r1 - up; l.F.rotation.set(foot - r2, 0, -out);
  }
  const P = { pelvis: { rest: R.pelvis, y: 0, z: 0 }, chest: { rest: R.chest, y: 0, z: 0 } };
  function walk(dt) {
    const sp = Math.abs(S.speed), k = r => 1 - Math.exp(-dt * r), trot = K.trot > 5 ? 0 : smoothstep(sp, K.trot * .7, K.trot * 1.15), run = smoothstep(sp, K.fast * .8, K.fast * 1.25), go = smoothstep(sp, .02, .16) * (1 - S.sit), swim = S.wet;
    const duty = lerp(lerp(.64, .5, trot), .34, run), stride = H * lerp(lerp(1.25, 2.1, trot), 3.6, run) * lerp(.55, 1, smoothstep(sp, 0, K.trot > 5 ? .8 : K.trot)); S.phase = (S.phase + dt * Math.min(sp / stride, 4.2) + (swim ? dt * 1.6 * swim : 0)) % 1;
    const wave = S.phase * TAU, breath = Math.sin(S.t * 2.2) * .003, bob = go * (Math.sin(wave * 2) * H * lerp(.012, .035, trot) * (1 - run) + run * Math.sin(wave + 2.2) * H * .1), gallop = run * go * Math.sin(wave + .6), hop = Math.abs(Math.sin(S.t * 9)) * .05 * H * clamp(S.happy, 0, 1) * (1 - S.sit) * (K.kind === 3 ? .4 : 1.6);
    // the body
    const sit = S.sit, [low, tip] = K.sit ?? [0, 0], up = gallop * .13 + sit * tip - swim * .12, bend = -gallop * .22 - sit * tip * .28; P.pelvis.y = R.pelvis.y + bob + breath + hop - low * sit; P.pelvis.z = R.pelvis.z - sit * low * .1; B.pelvis.position.set(0, P.pelvis.y, P.pelvis.z); B.pelvis.rotation.set(up, S.turn * -.12, go * Math.sin(wave) * .035);
    B.chest.rotation.set(bend, S.turn * .22, -go * Math.sin(wave) * .05); { const dy = R.chest.y - R.pelvis.y, dz = R.chest.z - R.pelvis.z, c = Math.cos(up), s = Math.sin(up); P.chest.y = P.pelvis.y + dy * c - dz * s; P.chest.z = P.pelvis.z + dy * s + dz * c; }
    // the head stays level, looks at you, and nods as it walks
    S.look += (S.lookTo - S.look) * k(5); S.nod += (S.nodTo - S.nod) * k(5); const tilt = up + bend, back = -tilt + go * Math.sin(wave * 2 + .8) * .035; B.neck.rotation.set(back * .45 - S.nod * .35, S.look * .4 + S.turn * .2, 0); B.head.rotation.set(back * .55 - S.nod * .65, S.look * .6, Math.sin(S.t * .9) * .03 + clamp(S.happy, 0, 1) * Math.sin(S.t * 3) * .1);
    // the legs. A foot on the ground goes back as fast as the animal goes forward, so it does not slide
    for (const l of legs) {
      const at = l.at + (l.i === 1 ? .25 * trot : l.i === 3 ? .25 * trot - .38 * run : l.i === 2 ? -.38 * run : 0), u = ((S.phase + at) % 1 + 1) % 1, half = stride * duty / 2 * go; let z = l.f.z, y = l.f.y, foot = 0; const swing = u > duty ? (u - duty) / (1 - duty) : -1;
      if (swing < 0) { z += lerp(half, -half, u / duty); const off = smoothstep(u / duty, .7, 1) * go; foot = off * .45; y += off * H * .035; } else { const e = swing * swing * (3 - 2 * swing); z += lerp(-half, half, e); y += Math.sin(swing * PI) * H * lerp(lerp(.16, .24, trot), .3, run) * go; foot = go * (lerp(.45, -.12, swing) + Math.sin(swing * PI) * lerp(.7, 1.1, trot)); }
      if (swim) { y += swim * H * (.25 + .14 * Math.sin((S.phase + l.at) * TAU)); z += swim * H * .16 * Math.cos((S.phase + l.at) * TAU); foot += swim * .5; }
      if (sit) if (l.fore) { z = lerp(z, l.f.z - low * .42, sit); } else { z = lerp(z, l.f.z + low * .62, sit); y = lerp(y, l.f.y * .92, sit); foot = lerp(foot, -.12, sit); }
      const over = l.fore ? P.chest : P.pelvis; reach(l, y, z, l.fore ? tilt : up, foot, over, (l.s === 'L' ? 1 : -1) * sit * (l.fore ? 0 : .16));
    }
    // the tail
    const glad = clamp(S.happy, 0, 1); tail.forEach((b, i) => { const q = K.tail[i]; if (K.wag) { const w = .16 + .3 * glad + .1 * (1 - go); b.rotation.set(-up * (i ? 0 : .8) + sit * (i ? .06 : -.5), Math.sin(S.t * (7 + 8 * glad) - i * .7) * w, 0); } else if (K.kind === 3) b.rotation.set(-up, 0, Math.sin(S.t * 2.3 - i * .6) * .22); else b.rotation.set((i ? 0 : -up * .7 + sit * -.15 + go * .12 + run * .75) + q * run * .15 + Math.sin(S.t * 1.1 - i * .8) * .05, Math.sin(S.t * 1.5 - i * .75) * (.11 + .1 * sit) + S.turn * .15, sit * (i ? .5 : .2)); });
    // the trunk swings, and sometimes goes up for a trumpet
    if (trunk.length) { if ((S.trumpetT -= dt) < 0) { S.trumpetT = 14 + Math.random() * 16; S.trumpet = 1.7; } S.trumpet = Math.max(0, S.trumpet - dt); const lift = Math.max(glad, Math.min(1, S.trumpet * 2.5, (1.7 - S.trumpet) * 4)); S.lift = lerp(S.lift ?? 0, S.trumpet > 0 || glad ? lift : 0, k(9)); trunk.forEach((b, i) => { b.rotation.set(lerp(Math.sin(S.t * 1.3 - i * .7) * .07 + go * Math.sin(wave * 2 - i) * .04, [-.75, -.5, -.45, -.4][i], S.lift), Math.sin(S.t * .9 - i * .6) * .09, 0); }); }
  }
  function swimAir(dt) { // the goldfish: a wave runs down its body, faster when it swims faster
    const quick = 1 + Math.min(2.2, Math.abs(S.speed) * 1.4) + S.happy; S.phase = (S.phase + dt * quick * .95) % 1000; const w = S.phase * TAU, big = .8 + Math.min(.7, Math.abs(S.speed) * .4); B.head.rotation.y = Math.sin(w + .6) * .07 * big + S.look * .3; ['tail0', 'tail1', 'tail2', 'tail3'].forEach((n, i) => { B[n].rotation.y = Math.sin(w - i * .85) * [.1, .2, .26, .5][i] * big - S.turn * .16; }); B.tail3.rotation.x = Math.sin(w * .5) * .12; B.top.rotation.z = Math.sin(w - .6) * .08;
    for (const [s, q] of [[1, 'L'], [-1, 'R']]) { B['fin' + q].rotation.set(Math.sin(S.t * 5.2 + (s > 0 ? 0 : .5)) * .3, s * (.15 + Math.sin(S.t * 5.2 + .8) * .35), s * Math.sin(S.t * 5.2) * .25); B['low' + q].rotation.set(Math.sin(S.t * 3.1) * .15, 0, s * Math.sin(S.t * 3.1 + 1) * .18); }
  }
  function tick(dt, still = false) {
    S.t += still ? 0 : dt; S.happy = Math.max(0, S.happy - dt); (K.fish ? swimAir : walk)(dt); const shut = (S.blink -= dt) < 0 ? Math.sin(Math.min(1, -S.blink / .17) * PI) : 0; if (S.blink < -.17) S.blink = 1.8 + Math.random() * 3.6; if (!K.fish) for (const s of ['L', 'R']) B['eye' + s].scale.y = 1 - .93 * Math.max(shut, S.happy > .3 && K.kind !== 1 ? 1 : 0);
    if (B.earL) { if ((S.earT -= dt) < -.35) { S.earT = 1.5 + Math.random() * 4; S.earS = Math.random() < .5 ? 1 : -1; } const flick = S.earT < 0 ? Math.sin(-S.earT / .35 * TAU) : 0, sp = Math.min(1, Math.abs(S.speed) / 2.5); for (const [s, q] of [[1, 'L'], [-1, 'R']]) K.kind === 3 ? B['ear' + q].rotation.set(0, s * (.12 + Math.sin(S.t * 1.9) * .24 + clamp(S.happy, 0, 1) * Math.sin(S.t * 9) * .25), 0) : K.kind === 1 ? B['ear' + q].rotation.set(0, 0, s * (sp * (.25 + .22 * Math.abs(Math.sin(S.phase * TAU))) + (S.earS === s ? flick * .14 : 0))) : B['ear' + q].rotation.set(-sp * .2, (S.earS === s ? flick * .4 : 0), 0); }
  }
  tick(0); return { id, K, root, S, tick, bones: B, fur, skin, height: H, head: out => B.head.getWorldPosition(out), free() { skeleton.dispose(); } };
}

// ---- following you
export function createCompanion({ scene, floorAt, water, calm }) {
  const root = new T.Group(); root.name = 'my companion'; root.visible = false; scene.add(root); const S = { id: '', want: '', pos: v(), yaw: 0, vel: v(), fall: 0, grow: 0, idle: 0, far: 0, high: 0, t: 0, out: false }, bodies = new Map(), trail = [], last = v(1e9), goal = v(), a = v(), b = v(), from = v(), look = v(); let body = null, side = 1;
  // where its soft shadow falls indoors (facility.js)
  const blob = { root: { position: v(), scale: { x: .4 } }, arms: [] };
  const bubbles = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshStandardMaterial({ color: 0xcdf3ff, roughness: .05, transparent: true, opacity: .42, depthWrite: false }), 10), air = Array.from({ length: 10 }, () => ({ at: v(), life: 0, size: 0 })), X = new T.Matrix4(); let airT = 0; bubbles.frustumCulled = false; root.add(bubbles); bubbles.visible = false;

  function take(id) { if (body) root.remove(body.root); body = null; S.id = id; if (!id) return; body = bodies.get(id); if (!body) bodies.set(id, body = companionBody(id)); root.add(body.root); S.grow = 0; S.fresh = true; body.S.happy = 1.6; }
  // Puts it next to you, for the first time or when it has lost you
  function appear(p, yaw) { const back = body.K.fish ? -.5 : .55; let x = p.x, z = p.z; for (const s of [side, -side, 0]) { const nx = p.x - Math.sin(yaw) * back + Math.cos(yaw) * s * .6, nz = p.z - Math.cos(yaw) * back - Math.sin(yaw) * s * .6; if (open(nx, nz, p.y)) { x = nx; z = nz; if (s) side = s; break; } } S.pos.set(x, body.K.fish ? p.y + .75 : ground(x, z, p.y), z); S.yaw = yaw; S.vel.set(0, 0, 0); S.fall = 0; S.grow = 0; S.far = S.high = 0; S.fresh = false; trail.length = 0; last.set(1e9, 0, 0); if (body.K.fish) for (const o of air) o.life = 0; }
  const swims = (x, z, y) => { const d = water.deep(x, z); return d > .12 && y < water.level() + .5 ? water.level() - body.height * .93 : -1e9; }, ground = (x, z, y) => { const f = floorAt(x, z, y + .1); return Math.max(f, swims(x, z, f)); }, open = (x, z, y) => !api.blocked(x, z, y, .17) && Math.abs(floorAt(x, z, y + .1) - y) < .6;

  function follow(dt, p, speed) { // on four feet: it walks where you walked, so it finds its way through every door
    if (last.distanceToSquared(p) > .04) { trail.push(p.clone()); last.copy(p); if (trail.length > 120) trail.shift(); }
    const K = body.K, d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z); let left = K.back; goal.copy(p); for (let i = trail.length - 1; i > 0; i--) { const q = trail[i], o = trail[i - 1], l = Math.hypot(q.x - o.x, q.z - o.z); if (l >= left) { goal.lerpVectors(q, o, left / l); break; } left -= l; goal.copy(o); }
    if (!trail.length || goal.distanceTo(p) < .05) goal.copy(S.pos); const gap = Math.hypot(goal.x - S.pos.x, goal.z - S.pos.z), stay = d < K.back + .3 && speed < .25;
    if (d > 1.6) { let best = -1, near = 1e9; trail.forEach((q, i) => { const l = Math.hypot(q.x - S.pos.x, q.z - S.pos.z) + Math.abs(q.y - S.pos.y); if (l < near) { near = l; best = i; } }); if (best >= 0 && best < trail.length - 1) goal.copy(trail[Math.min(trail.length - 1, best + 2)]); } // far behind: along the trail, not straight at you
    let want = stay || gap < .12 && d < 1.6 ? 0 : clamp(Math.max(speed * clamp(gap / .5, .3, 1.5), gap * 2), .25, Math.max(5, speed * 1.35)); let dx = goal.x - S.pos.x, dz = goal.z - S.pos.z; const was = S.yaw;
    if (d < K.room && speed < 3) { dx = S.pos.x - p.x; dz = S.pos.z - p.z; if (Math.hypot(dx, dz) < .02) dx = .1; want = Math.max(want, clamp((K.room - d) * 5, .3, 1.5)); S.shy = .25; } else S.shy = Math.max(0, (S.shy ?? 0) - dt); // makes room for you
    if (want) { const to = Math.atan2(dx, dz); let off = Math.atan2(Math.sin(to - S.yaw), Math.cos(to - S.yaw)); S.yaw += off * (1 - Math.exp(-dt * (5 + want * 1.6))); off = Math.abs(off); want *= clamp(1.35 - off * .75, .12, 1); }
    else if (S.idle > .6 && d > .2) { const to = Math.atan2(p.x - S.pos.x, p.z - S.pos.z), off = Math.abs(Math.atan2(Math.sin(to - S.yaw), Math.cos(to - S.yaw))); if (off > .75) S.facing = true; if (off < .2) S.facing = false; if (S.facing && body.S.sit < .1) S.yaw = turn(S.yaw, to, 1 - Math.exp(-dt * 2.6)); }
    const now = S.now = lerp(S.now ?? 0, want, 1 - Math.exp(-dt * (want > (S.now ?? 0) ? 7 : 10))), sx = Math.sin(S.yaw), sz = Math.cos(S.yaw); let nx = S.pos.x + sx * now * dt, nz = S.pos.z + sz * now * dt;
    if (d < 1.6 && api.blocked(nx, nz, S.pos.y, .13) && !api.blocked(S.pos.x, S.pos.z, S.pos.y, .13)) { if (!api.blocked(nx, S.pos.z, S.pos.y, .13)) nz = S.pos.z; else if (!api.blocked(S.pos.x, nz, S.pos.y, .13)) nx = S.pos.x; else { nx = S.pos.x; nz = S.pos.z; } } // close to you it does not walk through walls. Further off it is on your own trail
    from.copy(S.pos); S.pos.x = nx; S.pos.z = nz; const f = ground(nx, nz, S.pos.y + .14), drop = S.pos.y - f; if (drop > .3) { S.fall += 12 * dt; S.pos.y = Math.max(f, S.pos.y - S.fall * dt); } else { S.fall = 0; S.pos.y = lerp(S.pos.y, f, 1 - Math.exp(-dt * 16)); }
    const real = Math.hypot(nx - from.x, nz - from.z) / dt; body.S.speed = lerp(body.S.speed, real, 1 - Math.exp(-dt * 14)); body.S.turn = lerp(body.S.turn, clamp(Math.atan2(Math.sin(S.yaw - was), Math.cos(S.yaw - was)) / dt * .4, -1, 1), 1 - Math.exp(-dt * 6)); S.idle = real < .06 ? S.idle + dt : 0;
    const wet = swims(nx, nz, S.pos.y) > floorAt(nx, nz, S.pos.y + .1) - .001 ? 1 : 0; body.S.wet = lerp(body.S.wet, wet, 1 - Math.exp(-dt * 6)); body.S.sit = lerp(body.S.sit, K.sit && S.idle > 2.6 && !wet && !S.facing && d < 4 ? 1 : 0, 1 - Math.exp(-dt * (S.idle ? 5 : 11)));
    if (S.far > .9) appear(p, S.face); S.far = d > 9 || d > 2.4 && real < .1 ? S.far + (d > 14 ? 1 : dt) : 0;
  }
  function float(dt, p, eye, speed, vr) { // the goldfish keeps to your side at the height of your eyes, and swims a slow round there
    const way = S.face, ring = S.t * .5, near = vr ? .72 : .5, up = (vr ? eye.y - .1 : p.y + .92) + Math.sin(S.t * 1.3) * .045 * (calm ? .3 : 1); goal.set(p.x + Math.sin(way) * near - Math.cos(way) * side * -.52, up, p.z + Math.cos(way) * near + Math.sin(way) * side * -.52); if (!calm && speed < .4) { goal.x += Math.sin(ring) * .2; goal.z += Math.cos(ring) * .2; }
    if (api.blocked(goal.x, goal.z, goal.y - .2, .12) || api.blocked(S.pos.x, S.pos.z, S.pos.y - .2, .02)) goal.set(p.x + Math.sin(way) * .12, up + (vr ? .1 : .28), p.z + Math.cos(way) * .12); a.copy(goal).sub(S.pos); const d = a.length(); if (d > 7) { appear(p, way); return; }
    from.copy(S.pos); b.copy(a).multiplyScalar(3.2).clampLength(0, Math.max(3, speed * 1.8)); S.vel.lerp(b, 1 - Math.exp(-dt * 4)); S.pos.addScaledVector(S.vel, dt); const top = ground(S.pos.x, S.pos.z, S.pos.y) + .16; if (S.pos.y < top && top - S.pos.y < .5) S.pos.y = top; const go = Math.hypot(S.vel.x, S.vel.z), was = S.yaw;
    if (go > .07) S.yaw = turn(S.yaw, Math.atan2(S.vel.x, S.vel.z), 1 - Math.exp(-dt * 4.5)); body.S.speed = lerp(body.S.speed, S.vel.length(), 1 - Math.exp(-dt * 6)); body.S.turn = lerp(body.S.turn, clamp(Math.atan2(Math.sin(S.yaw - was), Math.cos(S.yaw - was)) / dt * .5, -1, 1), 1 - Math.exp(-dt * 6)); S.tip = lerp(S.tip ?? 0, clamp(-S.vel.y * .5, -.5, .5), 1 - Math.exp(-dt * 5));
    if ((airT -= dt) < 0) { airT = .5 + Math.random() * 1.3; const o = air.find(q => q.life <= 0); if (o) { o.life = 1.8; o.size = .005 + Math.random() * .007; o.at.set(Math.sin(S.yaw), -.02, Math.cos(S.yaw)).multiplyScalar(.13).add(S.pos); } }
    air.forEach((o, i) => { if (o.life > 0) { o.life -= dt; o.at.y += dt * .22; o.at.x += Math.sin(S.t * 5 + i) * dt * .03; } const s = o.life > 0 ? o.size * Math.min(1, (1.8 - o.life) * 6) * Math.min(1, o.life * 9) : 0; bubbles.setMatrixAt(i, X.makeScale(s, s, s).setPosition(o.at.x, o.at.y, o.at.z)); }); bubbles.instanceMatrix.needsUpdate = true;
  }

  let dummy = null; const api = {
    warm(on) { if (on && models && !dummy) root.add((dummy = companionBody('cat')).root); else if (!on && dummy) { root.remove(dummy.root); dummy = null; } }, // stands in the scene while the game makes everything ready, so that the first real one does not make it wait
    S, root, blob, get body() { return body; }, blocked: () => false,
    pet() { if (!body || !root.visible) return false; body.S.happy = 1.8; return true; },
    near: (p, r) => !!body && root.visible && body.head(look).distanceTo(p) < r + body.K.room * .16,
    hit(ray) { if (!body || !root.visible) return false; body.head(look); const r = body.K.fish ? .12 : body.height * .62; if (ray.ray.distanceSqToPoint(look) < r * r) return true; look.copy(S.pos); look.y += body.K.fish ? 0 : body.height * .8; return ray.ray.distanceSqToPoint(look) < r * r; },
    // id: what you have on. p: where you stand, yaw: the way you face, away: it waits out of sight
    update(dt, { id, p, yaw, eye, vr, away }) {
      if (dt <= 0) return; dt = Math.min(dt, .1); S.t += dt; S.want = id; if (id !== S.id && (!id || models)) { if (S.id && S.grow > 0) S.grow = Math.max(0, S.grow - dt * 5); if (!S.id || S.grow <= 0) take(id); } if (!body) { root.visible = false; return; }
      S.face = yaw; const gone = away || id !== S.id; if (away) { S.grow = Math.max(0, S.grow - dt * 5); S.fresh = true; if (S.grow <= 0) { root.visible = false; S.was = null; return; } }
      if (S.was && dt > 0) S.speed = lerp(S.speed ?? 0, Math.min(40, Math.hypot(p.x - S.was.x, p.z - S.was.z) / dt), 1 - Math.exp(-dt * 8)); (S.was ??= v()).copy(p); if (S.fresh && !away || S.pos.distanceTo(p) > 16) { appear(p, yaw); S.speed = 0; }
      if (!gone) { S.grow = Math.min(1, S.grow + dt * 3.2); body.K.fish ? float(dt, p, eye, S.speed, vr) : follow(dt, p, S.speed); const up = Math.abs(p.y - S.pos.y); S.high = !body.K.fish && up > .9 && S.speed < 6 && Math.abs(floorAt(p.x, p.z, p.y + .1) - p.y) < .1 ? S.high + dt : 0; if (S.high > 1) appear(p, yaw); } // you stand somewhere it cannot climb to
      const q = body.S, dx = eye.x - S.pos.x, dz = eye.z - S.pos.z, flat = Math.hypot(dx, dz), to = Math.atan2(Math.sin(Math.atan2(dx, dz) - S.yaw), Math.cos(Math.atan2(dx, dz) - S.yaw)), sees = Math.abs(to) < 2 && flat < 6 && q.speed < 1.2; q.lookTo = sees ? clamp(to, -.95, .95) : Math.sin(S.t * .5) * .3; q.nodTo = sees ? clamp(Math.atan2(eye.y - S.pos.y - body.height * 1.3, Math.max(.3, flat)), -.4, .6) : 0;
      const e = S.grow, pop = e < 1 ? e * (1 + .5 * Math.sin(e * PI)) : 1, r = body.root; r.scale.setScalar(Math.max(.001, pop) * (body.K.size ?? 1)); r.position.copy(S.pos); r.rotation.set(body.K.fish ? S.tip ?? 0 : 0, S.yaw, 0, 'YXZ'); body.tick(dt, calm && q.speed < .05); root.visible = true; bubbles.visible = !!body.K.fish;
      const far = eye.distanceTo(S.pos), n = far > (headset ? 4 : 8) ? 0 : body.fur.length; body.fur.forEach((m, i) => { m.visible = i < n; }); body.skin.castShadow = !LITE; blob.root.position.copy(S.pos); if (body.K.fish) blob.root.position.y -= .1; blob.root.scale.x = body.K.fish ? .2 : body.height * 1.35;
    },
  };
  return api;
}
