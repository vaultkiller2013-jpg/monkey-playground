// little wrtb. A small monkey in the colors of Spotty the lizard: black, with slanted orange eyes, a wide red mouth, red stripes
// over his head and two orange stripes down his chest. He roams the facility. Whoever wears his perch (cosmetics.js) can pick
// him up, and he then rides on their right shoulder wherever they go. In a room the game that leads the baby (baby.js) leads him too.
import { LITE } from './device.js';
import * as T from 'three';
import { spawnMonkey } from './rig.js';
import { F } from './facility-plan.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp } = T.MathUtils, UP = v(0, 1, 0), DOWN = v(0, -1, 0);
export const NAME = 'little wrtb';
const SIZE = .32, HEAD = 1.45, ROOM = .5, REACH = 1.15;                          // against a grown monkey, his big head, the space he leaves around others, and how close you must be to pick him up
const SEAT = v(-.234, .488, -.012), HOLD = [v(-.132, .55, .075), v(-.3, .478, .085)]; // on the shoulder, measured on a monkey as it stands in the model file: where he sits, and where his hands hold on
const ACT = { none: 0, wave: 1, hop: 2, sit: 3 }, LONG = [0, 2.2, 1.3, 5];
const LOOK = { skin: 0x2b2521, mark: 0xe64f12, mouth: 0xd0161c, eye: 0xff6a18 }; // the lizard's orange, and his black a little lighter, because fur swallows light
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// His colors are worked out for every point from where it is on the model, so the edges stay sharp up close.
const PAINT = `
  float bar(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
  float ink(float d){float e=max(fwidth(d),.0012);return 1.-smoothstep(-e,e,d);}
  vec3 paint(vec3 p,out float glow){
    vec3 c=uSkinW;float x=abs(p.x),front=smoothstep(.02,.05,p.z);glow=0.;
    if(p.y>.545){
      float low=mix(.63,.782,front),s=max(min(x-.012,abs(x-.052)-.011),low+.25*x*front-p.y);c=mix(c,uMouthW,ink(s));
      float m=max(abs(p.y-.597-2.6*x*x)-.0165,x-.125);c=mix(c,uMouthW,ink(m)*front);
      vec2 a=vec2(.034,.694),b=vec2(.106,.752);float e=bar(vec2(x,p.y),a,b,.021*uOpen),in1=ink(e)*front*step(.02,uOpen);
      vec2 look=vec2(.07,.723)+vec2(uGaze.x*sign(p.x),uGaze.y);float pupil=ink(length((vec2(x,p.y)-look)*vec2(1.,.75))-.0095);
      c=mix(c,mix(uEyeW,vec3(.004),pupil),in1);glow=in1*(1.-pupil);
    }else c=mix(c,uMarkW,ink(max(abs(x-.044)-.0185,.285-p.y))*smoothstep(.0,.03,p.z));
    return c;}`;
function coat(monkey) {
  const w = c => ({ value: new T.Color(c) }), own = { uSkinW: w(LOOK.skin), uMarkW: w(LOOK.mark), uMouthW: w(LOOK.mouth), uEyeW: w(LOOK.eye), uOpen: { value: 1 }, uGaze: { value: new T.Vector2() } };
  monkey.setColor('#ffffff', '#ffffff');
  for (const { material: m } of [monkey.mesh, ...monkey.shells]) {
    const fur = m.onBeforeCompile; m.customProgramCacheKey = () => 'wrtb';
    m.onBeforeCompile = s => { fur(s); Object.assign(s.uniforms, own);
      s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uSkinW,uMarkW,uMouthW,uEyeW;uniform float uOpen;uniform vec2 uGaze;${PAINT}\nvoid main() {`)
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat shine;vec3 hue=paint(vRest,shine);if(uH>0.&&shine>.3)discard;diffuseColor.rgb=hue*(vFur<-.5||shine>.3?1.:clamp(dot(diffuseColor.rgb,vec3(.333))*1.25,.45,1.25));')
        .replace('#include <opaque_fragment>', 'outgoingLight+=hue*shine*.55;\n#include <opaque_fragment>'); };
  }
  return own;
}

export function createWrtb({ scene, baby, shells, calm }) {
  const { free, route, spot, nearest, open } = baby.nav, monkey = spawnMonkey(shells), root = monkey.root, bone = monkey.bones, own = coat(monkey);
  monkey.setSize(SIZE); monkey.lighten(LITE ? .02 : .014); root.scale.setScalar(SIZE); bone.head.scale.setScalar(HEAD); monkey.mesh.castShadow = false; scene.add(root);
  { const nose = new T.Mesh(new T.SphereGeometry(1, 18, 12).scale(.021, .014, .012), new T.MeshStandardMaterial({ color: 0x050505, roughness: .18 })); nose.position.set(0, .656, .204).sub(monkey.restPos.head); bone.head.add(nose); }

  // ---- his name
  const label = document.createElement('canvas'); label.width = 384; label.height = 72; const tag = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(label), depthWrite: false, toneMapped: false })); tag.material.map.colorSpace = T.SRGBColorSpace; tag.scale.set(.64, .12, 1); scene.add(tag);
  function write() { const g = label.getContext('2d'); g.clearRect(0, 0, 384, 72); g.font = 'bold 40px Nunito, Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(370, g.measureText(NAME).width + 36); g.fillStyle = '#17130fe0'; g.beginPath(); g.roundRect(192 - w / 2, 6, w, 60, 18); g.fill(); g.fillStyle = '#ff8a3c'; g.fillText(NAME, 192, 38, 340); tag.material.map.needsUpdate = true; }

  // ---- state. B has the same names as the baby's, so that sound.js can listen to both
  const home = spot(nearest(2.6, 30)), B = { pos: v(home.x, 0, home.z), vel: v(), yaw: -1.8, path: [], rest: 2, speed: .7, act: ACT.none, actT: 0, actId: 0, t: 0, h: .115, lean: 0, roll: 0, look: 0, nod: 0, met: 3, wait: 0, hang: null, cheer: 0, up: 0, reach: 0 };
  const hands = monkey.arms.map(a => ({ a, sx: a.sx, pos: v(home.x + a.sx * .1, .02, home.z), from: v(), to: v(), dir: v(0, 0, 1), nor: v(0, -1, 0), dirTo: v(0, 0, 1), norTo: v(0, -1, 0), u: 1, dur: .2, up: false }));
  const act = k => { B.act = k; B.actT = 0; B.actId = (B.actId + 1) % 1000; if (k) B.path.length = 0; };
  const close = players => { let best = null, d = 1e9; for (const p of players) { const q = Math.hypot(p.x - B.pos.x, p.z - B.pos.z); if (q < d) { d = q; best = p; } } return best && { p: best, d }; };
  const facing = (p, dt, r) => { B.yaw = turn(B.yaw, Math.atan2(p.x - B.pos.x, p.z - B.pos.z), 1 - Math.exp(-dt * r)); };

  // ---- deciding what to do
  function wander(players) {
    for (let n = 0; n < 20; n++) {
      const c = Math.floor(Math.random() * open.length); if (!open[c]) continue; const p = spot(c), d = Math.hypot(p.x - B.pos.x, p.z - B.pos.z); if (d < 1.5 || d > 9 || players.some(o => Math.hypot(o.x - p.x, o.z - p.z) < ROOM + .2)) continue;
      B.path = route(B.pos, p, players) || []; B.speed = lerp(.5, 1.05, Math.random()); if (B.path.length) return;
    } B.rest = 1;
  }
  function think(dt, players) {
    const who = close(players); B.met -= dt; B.vel.set(0, 0, 0);
    if (who && who.p.perch && who.d < 1.5 && !B.act) { B.path.length = 0; B.rest = Math.max(B.rest, .6); if (who.d > .3) facing(who.p, dt, 6); } // he waits to be picked up
    else if (B.act) { if ((B.actT += dt) > LONG[B.act]) { B.act = ACT.none; B.rest = .4 + Math.random() * 1.5; } if (B.act !== ACT.sit && who && who.d < 4) facing(who.p, dt, 6); }
    else if (B.path.length) {
      const p = B.path[0], dx = p.x - B.pos.x, dz = p.z - B.pos.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), off = Math.abs(Math.atan2(Math.sin(want - B.yaw), Math.cos(want - B.yaw)));
      if (d < .06) B.path.shift(); else {
        B.yaw = turn(B.yaw, want, 1 - Math.exp(-dt * 7)); const s = Math.min(d / dt, B.speed * clamp(1.25 - off, .1, 1)), nx = B.pos.x + dx / d * s * dt, nz = B.pos.z + dz / d * s * dt;
        if (who && who.d < ROOM + .08 && Math.hypot(nx - who.p.x, nz - who.p.z) < who.d) { if ((B.wait += dt) > 1) { B.wait = 0; B.path.length = 0; B.rest = .1; } } else { B.wait = 0; B.vel.set((nx - B.pos.x) / dt, 0, (nz - B.pos.z) / dt); B.pos.x = nx; B.pos.z = nz; }
      }
      if (!B.path.length) B.rest = .5 + Math.random() * 2.5;
    } else if (who && !who.p.small && who.d < 1.7 && B.met < 0) { B.met = 14 + Math.random() * 12; act(Math.random() < .6 ? ACT.wave : ACT.hop); }
    else { if (who && who.d < 1.8) facing(who.p, dt, 3); if ((B.rest -= dt) < 0) Math.random() < .12 ? act(ACT.sit) : wander(players); }
    if (who && who.d < ROOM - .08) { // never stand inside anyone
      const a = Math.atan2(B.pos.x - who.p.x, B.pos.z - who.p.z), s = Math.min(3 * dt, ROOM - .08 - who.d); if (B.act === ACT.sit) B.act = ACT.none;
      for (const o of [0, .6, -.6, 1.2, -1.2, 1.7, -1.7]) { const x = B.pos.x + Math.sin(a + o) * s, z = B.pos.z + Math.cos(a + o) * s; if (!free(x, z)) continue; B.vel.set((x - B.pos.x) / dt, 0, (z - B.pos.z) / dt); B.pos.x = x; B.pos.z = z; B.path.length = 0; break; }
    }
  }

  // ---- body: he walks on his long arms like every monkey here
  const fwd = v(), side = v(), H = v(), old = v(), a1 = v(), a2 = v(), quat = new T.Quaternion(), q2 = new T.Quaternion(), big = v(), m4 = new T.Matrix4(); let lastStep = 0;
  function finish(dt) { // hands, eyes and mouth
    root.updateMatrixWorld(true); for (const h of hands) { h.a.target.copy(h.pos); h.a.dir.copy(h.dir); h.a.nor.copy(h.nor); } monkey.lid = -.25; monkey.solve(dt); monkey.face(dt);
    for (const s of ['L', 'R']) { bone['eye' + s].rotation.set(0, 0, 0); bone['lid' + s].rotation.x = -.35; } own.uGaze.value.set(monkey.gaze.x * .05, monkey.gaze.y * .05); // his eyes are painted on, so the paint looks about and blinks instead
    own.uOpen.value = monkey.blink < 0 && !calm ? 1 - Math.sin(-monkey.blink / .16 * Math.PI) : B.act === ACT.sit && !B.hang ? .55 : 1;
  }
  function pose(dt, players) {
    B.t += dt; const k = r => 1 - Math.exp(-dt * r), s = SIZE, sp = Math.hypot(B.vel.x, B.vel.z), fast = sp / s, age = B.act ? B.actT : 0, who = close(players);
    fwd.set(Math.sin(B.yaw), 0, Math.cos(B.yaw)); side.set(fwd.z, 0, -fwd.x);
    const hop = B.act === ACT.hop && age < 1.2 ? Math.abs(Math.sin(age / .4 * Math.PI)) : 0, wave = B.act === ACT.wave && age < 2, sit = B.act === ACT.sit && age < LONG[ACT.sit] - .3, please = !B.act && sp < .05 && !!who?.p.perch && who.d < 1.5, y = hop * (calm ? .04 : .14) + B.up;
    for (const [i, h] of hands.entries()) {
      const other = hands[1 - i], lifted = !!B.land || B.act === ACT.hop && age < 1.2 || wave && i === 1 || sit || please;
      if (lifted) { // both arms up means: pick me up
        h.up = true; h.u = 1; if (sit) H.copy(B.pos).addScaledVector(side, h.sx * .17 * s).addScaledVector(fwd, .34 * s).setY(s * .2); else H.copy(B.pos).addScaledVector(side, h.sx * (wave ? .5 + Math.sin(age * 11) * .1 : please ? .36 + (calm ? 0 : Math.sin(B.t * 7 + i) * .03) : .42) * s).addScaledVector(fwd, (please ? .3 : .16) * s).setY(y + s * (wave ? .86 : please ? .95 : .8));
        h.pos.lerp(H, k(12)); if (sit) { h.dirTo.copy(fwd).addScaledVector(side, -h.sx * .5); h.norTo.copy(side).multiplyScalar(-h.sx); } else { h.dirTo.set(0, 1, 0).addScaledVector(side, h.sx * .25); h.norTo.copy(fwd); } h.a.curl = sit ? .5 : .05;
      } else {
        const stride = clamp(.16 + fast * .1, .16, .5) * s, dur = clamp(.24 - fast * .022, .12, .24); H.copy(B.pos).addScaledVector(side, h.sx * .29 * s).addScaledVector(fwd, (.1 + fast * .012) * s); old.copy(h.pos).sub(H).setY(0);
        const off = old.length(), behind = sp > .07 ? -(old.x * B.vel.x + old.z * B.vel.z) / sp : off;
        if (h.up || h.u >= 1 && (behind > stride * .5 || off > stride + .12 * s) && (other.u > .62 || off > stride + .3 * s) && B.t - lastStep > dur * .5) { h.up = false; lastStep = B.t; h.from.copy(h.pos); h.u = 0; h.dur = dur; }
        if (h.u < 1) { h.to.copy(H).addScaledVector(B.vel, h.dur * (1 - h.u)); if (sp > .07) h.to.addScaledVector(B.vel, stride * .5 / sp); h.to.y = .032 * s + .004; h.dirTo.copy(fwd).addScaledVector(side, h.sx * .28); h.norTo.copy(DOWN); h.u = Math.min(1, h.u + dt / h.dur); const e = h.u * h.u * (3 - 2 * h.u); h.pos.lerpVectors(h.from, h.to, e); h.pos.y += Math.sin(e * Math.PI) * (.06 + Math.min(.12, fast * .04)) * s; }
        h.a.curl = h.u < 1 ? .5 * Math.sin(h.u * Math.PI) : 0;
      }
      h.dir.lerp(h.dirTo, k(16)).normalize(); h.nor.lerp(h.norTo, k(16)).normalize();
    }
    const [l, r] = hands, lift = h => h.u < 1 ? Math.sin(h.u * Math.PI) : 0, breath = calm ? 0 : Math.sin(B.t * 2.6) * .008;
    let hT = sit || please ? 0 : .115 + (lift(l) + lift(r)) * .035 + breath; if (!sit) for (const h of hands) if (h.u >= 1 && !h.up) { const d = Math.hypot(h.pos.x - B.pos.x - side.x * h.sx * .165 * s, h.pos.z - B.pos.z - side.z * h.sx * .165 * s) / s; hT = Math.min(hT, h.pos.y / s + Math.sqrt(Math.max(.1, .305 - d * d)) - .44); }
    B.h = lerp(B.h, Math.max(hT, .01), k(14)); B.lean = lerp(B.lean, sit ? -.12 : Math.min(.3, fast * .08), k(9)); B.roll = lerp(B.roll, (lift(l) - lift(r)) * -.17 + (wave ? .1 : 0), k(12));
    root.position.set(B.pos.x, y + B.h * s, B.pos.z); root.quaternion.setFromAxisAngle(UP, B.yaw); if (B.land && B.land.t < .3) root.quaternion.slerp(B.land.from, 1 - B.land.t / .3); bone.hips.rotation.set(B.lean * .75, 0, B.roll); bone.chest.rotation.set(B.lean * .35, 0, B.roll * .5);
    const see = who && who.d < 3.2, a = see ? Math.atan2(who.p.x - B.pos.x, who.p.z - B.pos.z) - B.yaw : 0, to = Math.atan2(Math.sin(a), Math.cos(a)), can = see && Math.abs(to) < 1.7;
    B.look = lerp(B.look, can ? clamp(to, -.95, .95) : calm ? 0 : Math.sin(B.t * .6) * .4, k(5)); B.nod = lerp(B.nod, can ? clamp(Math.atan2(who.p.eye - .3, Math.max(.4, who.d)), -.1, .55) : 0, k(5));
    bone.head.rotation.set(-B.lean * 1.05 - B.nod, B.look, -B.roll * 1.2 + (calm ? 0 : Math.sin(B.t * .9) * .06)); monkey.mouth = please ? .45 : hop ? .6 : 0; finish(dt); tag.position.set(B.pos.x, y + .56, B.pos.z);
  }

  // ---- on a shoulder. Everyone works this out from the pose of whoever carries him, so only who that is has to be shared
  function ride(dt, m, key) {
    const k = r => 1 - Math.exp(-dt * r), chest = m.bones.chest; m.root.updateMatrixWorld(true); m4.copy(chest.matrixWorld).multiply(a1From(m)); const eyes = api.mine && api.inside?.(), ahead = eyes ? .12 : 0; if (eyes) m4.makeRotationY(m.root.rotation.y).setPosition(eyes).multiply(shift.makeTranslation(0, -.722, 0)); /* in a headset your own body leans and trails behind your eyes, so there he keeps to your eyes, a little further forward, where a glance to the right finds him */ m4.decompose(a2, quat, big); const s = SIZE * big.x;
    if (B.hang?.key !== key) { B.hang = { key, t: 0, from: root.position.clone(), turn: root.quaternion.clone(), was: a2.clone(), sway: v(), wave: 4, waveT: 9 }; B.act = ACT.none; B.land = null; B.up = 0; B.path.length = 0; B.cheer++; for (const h of hands) { h.up = true; h.u = 1; } }
    const G = B.hang, e = clamp((G.t += dt) / .45, 0, 1), soft = e * e * (3 - 2 * e); B.t += dt; monkey.mouth = G.t < 1.2 ? .6 : 0; root.scale.setScalar(s);
    // he leans against the way you speed up
    old.copy(a2).sub(G.was).divideScalar(dt).clampLength(0, 6); G.was.copy(a2); H.copy(old).applyQuaternion(q2.copy(quat).invert()); G.sway.lerp(H, k(5)); const lean = calm ? 0 : clamp(-G.sway.z * .05, -.22, .22), tip = calm ? 0 : clamp(G.sway.x * .05, -.18, .18), breath = calm ? 0 : Math.sin(B.t * 2.4) * .004;
    a1.copy(SEAT).setZ(SEAT.z + ahead).applyMatrix4(m4); root.quaternion.copy(quat); root.position.copy(a1); if (e < 1) { root.position.lerpVectors(G.from, a1, soft); root.position.y += Math.sin(soft * Math.PI) * .18; root.quaternion.slerpQuaternions(G.turn, quat, soft); }
    bone.hips.rotation.set(lean, 0, tip + .14); bone.chest.rotation.set(lean * .5 + breath, 0, tip * .5);
    if ((G.wave -= dt) < 0) { G.wave = 9 + Math.random() * 12; G.waveT = 0; } G.waveT += dt; const wave = G.waveT < 1.8;
    B.look = lerp(B.look, wave ? -.35 : eyes ? .55 + (calm ? 0 : Math.sin(B.t * .45) * .6) : calm ? 0 : Math.sin(B.t * .55) * .5 + Math.sin(B.t * .23) * .3, k(4)); bone.head.rotation.set(-lean * 1.2 - .03, B.look, -tip - .13 + (calm ? 0 : Math.sin(B.t * .8) * .05));
    fwd.set(0, 0, 1).applyQuaternion(quat); side.set(1, 0, 0).applyQuaternion(quat); a2.set(0, 1, 0).applyQuaternion(quat);
    for (const [i, h] of hands.entries()) {
      if (wave && i) { H.copy(SEAT).add(old.set(-.15 + Math.sin(G.waveT * 11) * .03, .27, .06 + ahead)).applyMatrix4(m4); h.dirTo.copy(a2).addScaledVector(side, -.25).normalize(); h.norTo.copy(fwd); h.a.curl = 0; }
      else { H.copy(HOLD[i]).setZ(HOLD[i].z + ahead).applyMatrix4(m4); h.dirTo.copy(fwd).addScaledVector(a2, -.5).normalize(); h.norTo.copy(a2).negate().addScaledVector(fwd, -.4).normalize(); h.a.curl = .55; }
      if (G.t < .6 || wave || G.waveT < 2.4) h.pos.lerp(H, G.t < .6 ? k(16) : k(14)); else h.pos.copy(H); if (h.pos.distanceTo(H) > .6) h.pos.copy(H); h.dir.lerp(h.dirTo, k(18)).normalize(); h.nor.lerp(h.norTo, k(18)).normalize();
    }
    B.vel.set(0, 0, 0); finish(dt); B.yaw = Math.atan2(fwd.x, fwd.z);
  }
  const shift = new T.Matrix4(), a1From = m => { const p = m.restPos.chest; return shift.makeTranslation(-p.x, -p.y, -p.z); }; // from the chest bone to places on the standing model
  const indoors = p => p.x > F.x0 + .3 && p.x < F.x1 - .3 && p.z > F.z0 + .3 && p.z < F.z1 - .3 && p.y < 3;
  // Put down: he jumps to the floor beside you. Anywhere outside the facility he waves, and is back home a moment later.
  function jump() {
    const p = root.position; fwd.set(Math.sin(B.yaw), 0, Math.cos(B.yaw)); let x = p.x - fwd.z * .32 + fwd.x * .3, z = p.z + fwd.x * .32 + fwd.z * .3; const out = !indoors(p); if (!out && !free(x, z)) ({ x, z } = spot(nearest(x, z)));
    const floor = out ? baby.floor?.(x, z, p.y) ?? 0 : 0; B.land = { t: 0, x0: p.x, y0: p.y, z0: p.z, x, z, floor, out, from: root.quaternion.clone() }; B.hang = null; B.act = ACT.none; B.rest = .8; B.met = 6; B.pos.set(p.x, 0, p.z); B.up = p.y; root.scale.setScalar(SIZE); for (const h of hands) { h.up = true; h.u = 1; }
  }
  function fall(dt) {
    const L = B.land, last = .5, e = clamp((L.t += dt) / last, 0, 1); B.vel.set(0, 0, 0); B.pos.set(lerp(L.x0, L.x, e), 0, lerp(L.z0, L.z, e)); B.up = lerp(L.y0, L.floor, e * e) + Math.sin(e * Math.PI) * .12; if (e < 1) return;
    if (!L.out) { B.land = null; B.up = 0; return; } if (!L.waved) { L.waved = true; act(ACT.wave); } B.actT += dt; const left = last + 2 - L.t; root.scale.setScalar(SIZE * clamp(left / .3, .02, 1));
    if (left <= 0) { root.scale.setScalar(SIZE); B.land = null; B.up = 0; B.act = ACT.none; B.pos.set(home.x, 0, home.z); for (const h of hands) h.pos.copy(B.pos); api.onHome?.(); }
  }

  // ---- sharing him with a room: the leader sends where he walks, and whoever carries him says so
  const R = { on: false, rev: 0, goal: null, holder: null }, num = (n, m) => Number.isFinite(n) && Math.abs(n) <= m, eyeAt = v();
  const api = {
    monkey, B, mine: false, get held() { return api.mine || !!R.holder; },
    near: (p, d = REACH) => !api.held && !B.land && root.visible && Math.hypot(p.x - root.position.x, p.z - root.position.z) < d && Math.abs(p.y - root.position.y) < 1,
    middle: out => out.copy(root.position).addScaledVector(eyeAt.set(0, 1, 0).applyQuaternion(root.quaternion), .45 * root.scale.y),
    pick() { if (api.held || B.land) return false; api.mine = true; R.rev++; return true; }, drop() { api.mine = false; },
    share: () => ({ wh: api.mine ? R.rev : null, wr: baby.leading && !api.held && !B.land ? [B.pos.x, B.pos.z, B.yaw, B.act, B.actId].map(n => Math.round(n * 1000) / 1000) : null }),
    join() { Object.assign(R, { on: true, rev: api.mine ? 1 : 0, goal: null, holder: null }); }, leave() { Object.assign(R, { on: false, goal: null, holder: null }); },
    hear(peers, mineId, others) {
      let best = null; for (const [id, p] of peers) if (Number.isInteger(p.wh) && p.wh > 0 && p.wh < 1e6 && others.get(id)?.wear.includes('wrtb')) { if (!best || p.wh > best.rev || p.wh === best.rev && id < best.id) best = { id, rev: p.wh }; } // only someone with the perch on can carry him
      if (best && api.mine) { if (best.rev > R.rev || best.rev === R.rev && best.id < mineId) api.mine = false; else best = null; } if (best) R.rev = Math.max(R.rev, best.rev); R.holder = best?.id ?? null; // two at once: the later one, then the smaller id
      const g = peers.find(([id]) => id === baby.boss)?.[1].wr; R.goal = Array.isArray(g) && g.length === 5 && num(g[0], 9) && num(g[1], 36) && g[1] >= F.z0 && num(g[2], 1e3) && [0, 1, 2, 3].includes(g[3]) && Number.isInteger(g[4]) ? g : null;
    },
    // players: everyone he should notice, as { x, z, eye, perch }. perch: they have his perch on
    update(dt, players, eye) {
      if (dt <= 0) return; dt = Math.min(dt, .1);
      if (api.held) {
        const m = baby.body?.(api.mine ? null : R.holder); tag.visible = false; if (!m) { root.visible = false; return; } const away = eye.distanceTo(m.root.position); root.visible = away < 25 && (m.root.visible || api.mine && !!api.inside?.()); monkey.shells.forEach(q => q.visible = away < 5); ride(dt, m, api.mine ? 'me' : R.holder); return;
      }
      if (B.hang) jump(); const from = a1.copy(B.pos).clone(), inside = players.filter(p => p.x > F.x0 && p.x < F.x1 && p.z > F.z0 && p.z < F.z1); if (baby.monkey.root.visible && !baby.held) inside.push({ x: baby.B.pos.x, z: baby.B.pos.z, eye: .3, small: true });
      const g = baby.leading ? null : R.goal; if (B.land) fall(dt);
      else if (g) { // follow the leader's game
        const far = Math.hypot(g[0] - B.pos.x, g[1] - B.pos.z) > 2.5, e = far ? 1 : 1 - Math.exp(-dt * 7); B.path.length = 0; B.pos.x += (g[0] - B.pos.x) * e; B.pos.z += (g[1] - B.pos.z) * e; B.yaw = turn(B.yaw, g[2], 1 - Math.exp(-dt * 8)); if (g[4] !== B.actId) { B.actId = g[4]; B.act = g[3]; B.actT = 0; } else if (!g[3]) B.act = ACT.none; if (far) for (const h of hands) h.pos.copy(B.pos); B.vel.copy(B.pos).sub(from).divideScalar(dt).clampLength(0, 3); B.actT += dt;
      } else think(dt, inside);
      const away = eye.distanceTo(eyeAt.set(B.pos.x, B.up, B.pos.z)); root.visible = away < 18; tag.visible = away < 8 && !B.land; if (!root.visible) return; monkey.shells.forEach(m => m.visible = away < 5); pose(dt, inside);
    },
    dress(n) { monkey.shells.forEach(m => m.removeFromParent()); monkey.shells.length = Math.min(n, monkey.shells.length); monkey.shells.forEach(m => monkey.mesh.parent.add(m)); },
    test: { R, act, home },
  };
  write(); document.fonts?.load?.('bold 40px Nunito').then(write).catch(() => {});
  return api;
}
