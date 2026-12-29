// Spotty the lizard. He scurries about the facility in short dashes, basks, and holds still when the baby monkey comes to pet
// him. The baby's game leads him too (baby.js), so everyone in a room sees the same lizard in the same place.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { F } from './facility-plan.js';

// ---- how he looks. Lengths are in metres, from the nose (0) back to the tip of the tail
const NAME = 'Spotty';
const LOOK = { // a stocky Gila monster: black with round orange spots, small yellow ones between them, rings on the tail, black feet and a pink tongue
  skin: 0x17130f, mark: 0xf0560f, dot: 0xffc531, eye: 0x080706, mouth: 0x8a3a46, tongue: 0xc9405f,
  //      from the nose, half width, half height, height of the middle
  shape: [[0, .001, .001, .112], [.004, .02, .016, .112], [.016, .034, .026, .113], [.045, .045, .034, .115], [.08, .053, .04, .115], [.11, .051, .04, .112], [.145, .043, .037, .106], [.2, .056, .05, .1], [.3, .064, .055, .098], [.38, .058, .05, .097], [.44, .045, .042, .096], [.5, .036, .035, .091], [.58, .028, .027, .081], [.66, .019, .018, .068], [.72, .01, .01, .058], [.745, .001, .001, .054]],
};
const LENGTH = LOOK.shape.at(-1)[0];
const BACK = .19, GAP = .055, JOINTS = 11, HIPS = 4; // the shoulders' distance from the nose, then joints every GAP metres; the hips are the fourth
const REST = [.085, .15, ...Array.from({ length: JOINTS }, (_, i) => BACK + i * GAP)], SPINE = REST.length; // bones 0 and 1 are head and neck
const UPPER = .06, LOWER = .064, ACT = { none: 0, bask: 1, petted: 2 };
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep } = T.MathUtils, Z = v(0, 0, 1), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const profile = s => { const P = LOOK.shape; let i = 1; while (i < P.length - 1 && P[i][0] < s) i++; const a = P[i - 1], b = P[i], t = clamp((s - a[0]) / (b[0] - a[0]), 0, 1), at = (p, k) => P[clamp(p, 0, P.length - 1)][k]; return [1, 2, 3].map(k => { const p0 = at(i - 2, k), p1 = a[k], p2 = b[k], p3 = at(i + 1, k); return Math.max(.0008, .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)); }); };

function build() {
  const parts = []; // every point carries a mark: how much orange it may have, how much of that is bands, a number that makes each leg's pattern different, and how far down the leg it is
  // body, head and tail in one skin, each ring held by the two nearest bones
  { const R = 96, S = 28, pos = [], uv = [], col = [], si = [], sw = [], idx = [];
    for (let i = 0; i <= R; i++) { const s = LENGTH * (i / R) ** 1.25, [w, h, y] = profile(s); let b = 0; while (b < SPINE - 2 && REST[b + 1] < s) b++; const t = clamp((s - REST[b]) / (REST[b + 1] - REST[b]), 0, 1);
      for (let j = 0; j <= S; j++) { const a = j / S * Math.PI * 2, X = Math.sin(a), Y = -Math.cos(a), under = Y < 0 ? .78 : 1; pos.push(X * w, y + Y * h * under, -s); uv.push(j / S * 5, s * 17); si.push(b, b + 1, 0, 0); sw.push(1 - t, t, 0, 0);
        const face = smoothstep(s, .012, .05) * (s < .1 ? smoothstep(Y, -.25, .15) : 1); col.push(face * lerp(.72, 1, smoothstep(Y, -.8, -.2)), smoothstep(s, .44, .54), 0, 0); } }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const p = i * (S + 1) + j, q = p + S + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('mark', new T.Float32BufferAttribute(col, 4)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; for (let i = 0; i <= R; i++) { const a = i * (S + 1), b = a + S, m = v(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); } parts.push(g); } // close the seam under the belly
  const rigid = (g, bone, much) => { const n = g.attributes.position.count, C = new Float32Array(n * 4), I = new Uint16Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { C.set([much, 0, Math.floor((bone - SPINE) / 3) * 1.7 + 1, (bone - SPINE) % 3 === 1 ? UPPER : 0], i * 4); I[i * 4] = bone; W[i * 4] = 1; } g.setAttribute('mark', new T.BufferAttribute(C, 4)); g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4)); parts.push(g); };
  // legs: thigh, shin and a foot with four thick, blunt toes, all pointing along +z
  const limb = (r0, r1, l) => { const p = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; p.push(new T.Vector2(Math.max(1e-4, Math.sin(a) * r0), -Math.cos(a) * r0)); } for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; p.push(new T.Vector2(Math.max(1e-4, Math.cos(a) * r1), l + Math.sin(a) * r1)); } return new T.LatheGeometry(p, 12).rotateX(Math.PI / 2); };
  for (let i = 0; i < 4; i++) { const b = SPINE + i * 3, k = i > 1 ? 1.1 : 1, sx = i % 2 ? -1 : 1; rigid(limb(.031 * k, .024 * k, UPPER), b, 1); rigid(limb(.0222 * k, .019, LOWER), b + 1, 1);
    rigid(new T.SphereGeometry(1, 14, 10).scale(.023, .015, .025).translate(0, .012, .003), b + 2, 0); for (let j = 0; j < 4; j++) { const a = (j - 1.5) * .6 + sx * .12, L = .016 + (j === 1 || j === 2 ? .004 : 0); rigid(new T.CapsuleGeometry(.0085, L, 4, 9).rotateX(Math.PI / 2 + .12).translate(0, 0, L / 2 + .012).rotateY(a).translate(0, .0085, 0), b + 2, 0); rigid(new T.ConeGeometry(.0045, .013, 7).rotateX(Math.PI / 2 + .35).translate(0, -.002, L + .024).rotateY(a).translate(0, .0065, 0), b + 2, 0); } }
  return mergeGeometries(parts);
}
function scales() { // small bumps all over his skin
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#555'; g.fillRect(0, 0, 128, 128); for (let j = -1; j < 9; j++) for (let i = -1; i < 9; i++) { const x = i * 16 + (j % 2 ? 8 : 0) + 8, y = j * 16 + 8, k = g.createRadialGradient(x, y - 2, 1, x, y, 10); k.addColorStop(0, '#fff'); k.addColorStop(1, '#fff0'); g.fillStyle = k; g.beginPath(); g.ellipse(x, y, 8, 9, 0, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

// The spots are worked out for every pixel, so their edges stay sharp up close.
function hide(bump) {
  const m = new T.MeshStandardMaterial({ color: LOOK.skin, roughness: .72, bumpMap: bump, bumpScale: 1.1 }), mark = { value: new T.Color(LOOK.mark) }, dot = { value: new T.Color(LOOK.dot) };
  m.onBeforeCompile = s => { s.uniforms.uMark = mark; s.uniforms.uDot = dot; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mark;varying vec3 vMark,vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark=mark.xyz;vAt=position+vec3(0.,0.,mark.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMark,vAt;uniform vec3 uMark,uDot;float hs(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float spots(vec3 p,float r){vec3 b=floor(p-.5);float d=1.;for(int k=0;k<8;k++){vec3 c=b+vec3(k&1,(k>>1)&1,k>>2);float h=hs(c+3.7);d=min(d,length(p-c-.5-(vec3(h,fract(h*17.3),fract(h*57.1))-.5)*.5)-r*(.75+.25*fract(h*91.7)));}return -d;}`) // spots() is above 0 inside a spot. r is at most .75, or the spots get cut off
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q=vAt+vec3(vMark.z*.37+2.);float body=(1.-vMark.x)*.9,ring=(.5+.5*sin(vAt.z*118.)-.62)*.5,big=mix(spots(q*21.,.56),ring,vMark.y)-body,small=mix(spots(q*38.+9.,.36),-1.,vMark.y)-body;
      float e=max(fwidth(big),.012),f=max(fwidth(small),.012);diffuseColor.rgb=mix(diffuseColor.rgb,uDot,smoothstep(-f,f,small)*(1.-smoothstep(-.2,-.12,big)));diffuseColor.rgb=mix(diffuseColor.rgb,uMark*(.9+.2*ns(q*180.)),smoothstep(-e,e,big));`); };
  return m;
}

// His body, not posed yet. The one on the floor and the one on a shoulder (pet.js) are both made here, and share their shape and skin.
let shared; const hideAndShape = () => { if (!shared) { const bump = scales(); bump.repeat.set(3, 3); shared = [build(), hide(bump)]; } return shared; };
export function lizardBody() {
  const root = new T.Group(), bones = Array.from({ length: SPINE + 12 }, () => new T.Bone()), rest = REST.map(s => v(0, profile(s)[2], -s)); bones.forEach(b => root.add(b));
  const skin = new T.SkinnedMesh(...hideAndShape()); skin.frustumCulled = false; skin.receiveShadow = true; root.add(skin);
  skin.bind(new T.Skeleton(bones, bones.map((_, i) => i < SPINE ? new T.Matrix4().makeTranslation(0, -rest[i].y, -rest[i].z) : new T.Matrix4())), new T.Matrix4());
  const head = new T.Group(); head.position.copy(rest[0]).negate(); bones[0].add(head); const put = (g, c, o = {}, p = head) => { const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c, roughness: .35, ...o })); p.add(m); return m; };
  const eyes = [1, -1].map(sx => { // shiny black eyes, and a lid that comes down
    const e = new T.Group(); e.position.set(sx * .0375, .13, -.05); e.rotation.set(-.15, sx * 1.15, 0, 'YXZ'); head.add(e); put(new T.SphereGeometry(.0105, 20, 16), LOOK.eye, { roughness: .08 }, e); put(new T.SphereGeometry(.0019, 8, 6), 0xffffff, { emissive: 0xbbbbbb }, e).position.set(-.0025 * sx, .0045, .009);
    const lid = put(new T.SphereGeometry(.0118, 20, 10, 0, 6.2832, 0, 1.5708), 0x2a221b, { roughness: .7, side: T.DoubleSide }, e); return { e, lid }; });
  { const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24 - .5) * 2, s = .005 + .083 * Math.abs(a) ** 1.7, [w, h, y] = profile(s); pts.push(v(Math.sign(a) * w * .955, y - h * .25 + .005 * Math.abs(a) ** 5, -s + .0006)); } put(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, .0016, 5), LOOK.mouth, { roughness: .7 }); for (const sx of [1, -1]) put(new T.SphereGeometry(.0028, 8, 6), 0x5a4032, { roughness: .8 }).position.set(sx * .015, .121, -.0065); } // his mouth and two nostrils
  const tongue = new T.Group(); tongue.position.set(0, .106, -.008); head.add(tongue); { // wide and forked, bending down over his lip
    const S = new T.Shape(); S.moveTo(-.0065, 0); S.lineTo(.0065, 0); S.quadraticCurveTo(.0085, .022, .0065, .034); S.lineTo(.0062, .06); S.lineTo(.0012, .036); S.lineTo(-.0012, .036); S.lineTo(-.0062, .06); S.lineTo(-.0065, .034); S.quadraticCurveTo(-.0085, .022, -.0065, 0);
    const g = new T.ExtrudeGeometry(S, { depth: .0016, bevelEnabled: true, bevelSize: .0008, bevelThickness: .0008, bevelSegments: 2, curveSegments: 8 }).rotateX(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) - z * z * 9); } g.computeVertexNormals(); put(g, LOOK.tongue, { roughness: .3, side: T.DoubleSide }, tongue); }
  return { root, bones, rest, skin, eyes, tongue };
}
export { REST, SPINE, UPPER, LOWER };

export function createLizard({ scene, baby, calm }) {
  const { free, route, spot, nearest, open } = baby.nav;
  // ---- body
  const { root, bones, rest, eyes, tongue } = lizardBody(); scene.add(root);

  const label = document.createElement('canvas'); label.width = 512; label.height = 72; const tag = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(label), depthWrite: false, toneMapped: false })); tag.material.map.colorSpace = T.SRGBColorSpace; tag.scale.set(.8, .1125, 1); tag.renderOrder = 5; scene.add(tag);
  function write() { const g = label.getContext('2d'); g.clearRect(0, 0, 512, 72); g.font = 'bold 40px Nunito, Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(500, g.measureText(NAME).width + 36); g.fillStyle = '#245a24d8'; g.beginPath(); g.roundRect(256 - w / 2, 6, w, 60, 18); g.fill(); g.fillStyle = '#fff'; g.fillText(NAME, 256, 38, 470); tag.material.map.needsUpdate = true; }

  // ---- state. pos is where his shoulders are; the rest of the body trails behind along the way he came
  const home = spot(nearest(-5.5, 26.5)), S = { pos: v(home.x, 0, home.z), vel: v(), yaw: 1.2, path: [], rest: 1.5, speed: 1, act: ACT.none, actT: 0, actId: 0, hold: 0, tired: 6, t: 0, phase: 0, go: 0, look: 0, nod: 0, lid: 0, lick: 2, rise: 0, tagY: .3, dash: 0 };
  const chain = Array.from({ length: JOINTS }, () => v()), line = () => chain.forEach((p, i) => p.set(S.pos.x - Math.sin(S.yaw) * GAP * i, 0, S.pos.z - Math.cos(S.yaw) * GAP * i)); line();
  const feet = [0, 1, 2, 3].map(i => ({ sx: i % 2 ? -1 : 1, rear: i > 1, pair: i === 0 || i === 3 ? 0 : 1, pos: v(), from: v(), to: v(), u: 1, yaw: 0, set: false }));
  const act = k => { S.act = k; S.actT = 0; S.actId = (S.actId + 1) % 1000; if (k) S.path.length = 0; };
  const gap = p => { let d = 1e9; for (const i of [0, 3, 6, 9]) d = Math.min(d, Math.hypot(p.x - chain[i].x, p.z - chain[i].z)); return Math.min(d, Math.hypot(p.x - S.pos.x - Math.sin(S.yaw) * .13, p.z - S.pos.z - Math.cos(S.yaw) * .13)); };

  // ---- deciding what to do
  function wander(players) { for (let n = 0; n < 20; n++) { const c = Math.floor(Math.random() * open.length); if (!open[c]) continue; const p = spot(c), d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z); if (d < 1.2 || d > 6 || players.some(o => Math.hypot(o.x - p.x, o.z - p.z) < .8)) continue; S.path = route(S.pos, p, players) || []; S.speed = lerp(.8, 1.4, Math.random()); S.dash = lerp(.7, 2.2, Math.random()); return; } S.rest = 1; }
  function think(dt, players) {
    S.tired -= dt; S.vel.set(0, 0, 0); let who = null, d = 1e9; for (const p of players) { const q = gap(p) - (p.small ? 0 : .12); if (q < d) { d = q; who = p; } }
    if (S.act) S.actT += dt;
    if (S.hold > 0) { if ((S.hold -= dt) <= 0) { S.rest = .8; if (S.act === ACT.petted) act(ACT.none); } } // the baby is on his way, or here
    else {
      if (S.act === ACT.bask && S.actT > 7) { act(ACT.none); S.rest = .4; }
      if (!S.act) { if ((S.rest -= dt) > 0) { /* stand still and look about */ } else if (!S.path.length) { if (Math.random() < .12) act(ACT.bask); else wander(players); } else {
        const p = S.path[0], dx = p.x - S.pos.x, dz = p.z - S.pos.z, q = Math.hypot(dx, dz), want = Math.atan2(dx, dz), off = Math.abs(Math.atan2(Math.sin(want - S.yaw), Math.cos(want - S.yaw)));
        if (q < .05) { S.path.shift(); if (!S.path.length) S.rest = 1 + Math.random() * 3; } else { S.yaw = turn(S.yaw, want, 1 - Math.exp(-dt * 9)); const s = Math.min(q / dt, S.speed * clamp(1.2 - off, .12, 1)); move(dx / q * s * dt, dz / q * s * dt, dt); if ((S.dash -= s * dt) < 0) { S.dash = lerp(.7, 2.2, Math.random()); S.rest = lerp(.25, 1.1, Math.random()); } } } } // lizards stop and start
    }
    if (who && d < .3 && !(S.hold > 0 && who.small)) { // about to be stepped on: dart out of the way
      if (S.act) act(ACT.none); S.hold = 0; const a = Math.atan2(S.pos.x - who.x, S.pos.z - who.z), s = Math.min(2.6 * dt, .34 - d + .01); for (const o of [0, .6, -.6, 1.2, -1.2, 1.7, -1.7]) { const x = Math.sin(a + o) * s, z = Math.cos(a + o) * s; if (!free(S.pos.x + x, S.pos.z + z)) continue; S.yaw = turn(S.yaw, a + o, 1 - Math.exp(-dt * 10)); move(x, z, dt); S.path.length = 0; S.rest = .15; break; }
    }
  }
  const move = (x, z, dt) => { S.pos.x += x; S.pos.z += z; S.vel.x += x / dt; S.vel.z += z / dt; };

  // ---- posing
  const dir = v(), side = v(), a = v(), b = v(), c = v(), q = new T.Quaternion(), pts = Array.from({ length: SPINE }, () => v()), aim = (bone, from, to) => { bone.position.copy(from); bone.quaternion.setFromUnitVectors(Z, dir.copy(to).sub(from).normalize()); };
  const level = (bone, at, to, roll = 0) => { bone.position.copy(at); dir.copy(to).sub(at); bone.rotation.set(-Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), Math.atan2(dir.x, dir.z), roll, 'YXZ'); }; // faces the next point, belly down
  function pose(dt, players) {
    S.t += dt; const k = r => 1 - Math.exp(-dt * r), sp = Math.hypot(S.vel.x, S.vel.z), petted = S.act === ACT.petted, bask = S.act === ACT.bask; S.go = lerp(S.go, clamp(sp / .8, 0, 1), k(10)); S.phase += dt * (2 + sp * 13) * (S.go > .05 ? 1 : 0);
    chain[0].copy(S.pos).setY(0); let ax = -Math.sin(S.yaw), az = -Math.cos(S.yaw); // each joint is pulled along by the one in front, and can only bend so far
    for (let i = 1; i < JOINTS; i++) { const p = chain[i], o = chain[i - 1]; let dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const bend = Math.atan2(ax * dz - az * dx, ax * dx + az * dz), most = i === 1 ? .35 : .5; if (Math.abs(bend) > most) { const r = Math.sign(bend) * most, cs = Math.cos(r), sn = Math.sin(r); dx = ax * cs - az * sn; dz = az * cs + ax * sn; } p.set(o.x + dx * GAP, 0, o.z + dz * GAP); ax = dx; az = dz; }
    S.rise = lerp(S.rise, bask ? -.04 : petted ? .008 : S.go * .006 + (calm ? 0 : Math.sin(S.t * 2.3) * .0015), k(6));
    for (let i = 0; i < JOINTS; i++) { const o = chain[Math.max(0, i - 1)], n = chain[Math.min(JOINTS - 1, i + 1)], l = Math.hypot(o.x - n.x, o.z - n.z) || 1, tail = Math.max(0, i - HIPS) / (JOINTS - HIPS), wag = calm ? 0 : Math.sin(S.phase - i * .62) * (.012 + .03 * tail) * S.go + Math.sin(S.t * (petted ? 5 : 1.3) - i * .5) * .05 * tail * tail * (1 - S.go); pts[i + 2].set(chain[i].x + (o.z - n.z) / l * wag, Math.max(profile(REST[i + 2])[0] * .8 + .002, rest[i + 2].y + S.rise * (1 - tail)), chain[i].z - (o.x - n.x) / l * wag); }
    // head: looks at the baby while being petted, or at whoever is near
    let who = null, far = 2.6; for (const p of players) { const d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z); if (d < far) { far = d; who = p; } } const to = who ? Math.atan2(who.x - S.pos.x, who.z - S.pos.z) - S.yaw : 0, near = Math.atan2(Math.sin(to), Math.cos(to));
    S.look = lerp(S.look, bask ? .15 : petted ? clamp(near, -.5, .5) : who && Math.abs(near) < 1.8 && S.go < .4 ? clamp(near, -.8, .8) : calm ? 0 : Math.sin(S.t * .7) * .45 * (1 - S.go), k(petted ? 3 : 6)); S.nod = lerp(S.nod, petted ? .42 + (calm ? 0 : Math.sin(S.t * 2.2) * .07) : bask ? -.05 : .16 - S.go * .08, k(5));
    const n1 = S.yaw + S.look * .45, n2 = S.yaw + S.look, u = Math.sin(S.nod); pts[1].copy(pts[2]).add(a.set(Math.sin(n1) * .04, (rest[1].y - rest[2].y) + u * .02, Math.cos(n1) * .04)); pts[0].copy(pts[1]).add(a.set(Math.sin(n2) * .065, (rest[0].y - rest[1].y) + u * .045, Math.cos(n2) * .065));
    bones[0].position.copy(pts[0]); bones[0].rotation.set(-S.nod * .7, n2, petted ? Math.sin(S.t * 1.8) * .1 : 0, 'YXZ'); level(bones[1], pts[1], pts[0]); for (let i = 2; i < SPINE; i++) level(bones[i], pts[i], a.copy(pts[i - 1]).setY(pts[i].y + (i === SPINE - 1 ? 0 : (pts[i - 1].y - pts[i + 1].y) / 2 - (rest[i - 1].y - rest[i + 1].y) / 2)));
    // legs: two opposite feet step while the other two hold on
    for (const [i, f] of feet.entries()) {
      const bone = bones[f.rear ? 2 + HIPS : 2], yaw = bone.rotation.y, sn = Math.sin(yaw), cs = Math.cos(yaw), out = f.rear ? .1 : .098, on = f.rear ? .012 : .022; side.set(cs * f.sx, 0, -sn * f.sx); const hip = a.copy(bone.position).addScaledVector(side, f.rear ? .034 : .038); hip.y -= .012;
      const home2 = c.copy(bone.position).addScaledVector(side, out).add(b.set(sn * on, 0, cs * on)).setY(.003); if (!f.set || f.pos.distanceTo(home2) > .4) { f.pos.copy(home2); f.yaw = yaw; f.u = 1; f.set = true; }
      if (f.u >= 1 && f.pos.distanceTo(home2) > .035 + S.go * .012 && feet.every(o => o.pair === f.pair || o.u > .75)) { f.u = 0; f.from.copy(f.pos); } if (f.u < 1) { f.u = Math.min(1, f.u + dt / lerp(.16, .07, S.go)); f.to.copy(home2).addScaledVector(S.vel, .045); f.to.y = .003; const e = f.u * f.u * (3 - 2 * f.u); f.pos.lerpVectors(f.from, f.to, e); f.pos.y += Math.sin(e * Math.PI) * .022; f.yaw = turn(f.yaw, yaw + f.sx * (f.rear ? .75 : .45), e); }
      const [U, L, foot] = [0, 1, 2].map(j => bones[SPINE + i * 3 + j]), ankle = b.copy(f.pos).setY(f.pos.y + .02); let len = hip.distanceTo(ankle); dir.copy(ankle).sub(hip).normalize(); len = Math.min(len, (UPPER + LOWER) * .995); const x = (UPPER ** 2 + len ** 2 - LOWER ** 2) / (2 * len), h = Math.sqrt(Math.max(0, UPPER ** 2 - x * x)), pole = c.copy(side).multiplyScalar(.9).add(v(sn * (f.rear ? .5 : -.6), .5, cs * (f.rear ? .5 : -.6))); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const knee = pole.multiplyScalar(h).addScaledVector(dir, x).add(hip);
      aim(U, hip, knee); aim(L, knee, ankle); foot.position.copy(f.pos); foot.rotation.set(f.u < 1 ? Math.sin(f.u * Math.PI) * .5 : 0, f.yaw, 0, 'YXZ');
    }
    // eyes and tongue
    const blink = !calm && S.t % 4.3 < .16 ? 1 : 0; S.lid = lerp(S.lid, petted ? .86 : bask ? .95 : blink, k(petted || bask ? 5 : 40)); for (const { lid } of eyes) lid.rotation.x = lerp(-.75, 1.05, S.lid); // rolls the lid from the top of the eye down over the front
    S.lick -= dt; const flick = S.lick < 0 && S.go < .5 && !bask ? Math.sin(clamp(-S.lick / .42, 0, 1) * Math.PI) * (.8 + .2 * Math.sin(S.t * 60)) : 0; tongue.scale.z = (bask ? .35 : .62) + flick * .55; tongue.rotation.x = .3 - flick * .35; if (S.lick < -.42) S.lick = 1.5 + Math.random() * 4;
    S.tagY = lerp(S.tagY, S.hold > 0 || petted ? .72 : .34, k(4)); tag.position.set(chain[1].x, S.tagY, chain[1].z); // above the baby's own tag while they are together
  }

  const blob = { root: { position: v(), scale: { x: .3 } }, arms: [{ target: v() }, { target: v() }, { target: v() }] }; // where his shadow falls
  const api = {
    S, root, chain, blob, ACT,
    get ready() { return S.tired < 0 && !S.act && S.hold <= 0 || S.act === ACT.bask && S.tired < 0; }, // may the baby come over?
    middle: () => chain[2],
    side(from, out) { const p = chain[2], ax = chain[1].x - chain[3].x, az = chain[1].z - chain[3].z, l = Math.hypot(ax, az) || 1, s = (from.x - p.x) * az - (from.z - p.z) * ax > 0 ? 1 : -1; return out.set(p.x + az / l * s * .215, 0, p.z - ax / l * s * .215); }, // the place to stand beside him, on the side you come from
    stroke: (t, out) => { const u = clamp(t, 0, 1) * 2.6, i = Math.floor(u), p = pts[2 + i], n = pts[3 + i]; return out.lerpVectors(p, n, u - i).setY(lerp(p.y, n.y, u - i) + profile(lerp(REST[2 + i], REST[3 + i], u - i))[1]); }, // along his back, from the neck to the hips
    wait(on) { S.hold = on ? 9 : 0; S.path.length = 0; if (S.act) act(ACT.none); S.rest = 1; }, pet() { S.hold = 9; act(ACT.petted); }, done() { S.hold = 0; if (S.act) act(ACT.none); S.rest = .9; S.tired = 10 + Math.random() * 12; },
    share: () => [S.pos.x, S.pos.z, S.yaw, S.act, S.actId].map(n => Math.round(n * 1000) / 1000),
    update(dt, players, eye) {
      if (dt <= 0) return; const inside = players.filter(p => p.x > F.x0 && p.x < F.x1 && p.z > F.z0 && p.z < F.z1);
      if (baby.leading) { inside.push({ x: baby.B.pos.x, z: baby.B.pos.z, small: true }); think(dt, inside); }
      else { const g = baby.lizardAt; S.hold = 0; S.path.length = 0; S.actT += dt; if (g) { const x = S.pos.x, z = S.pos.z, far = Math.hypot(g[0] - x, g[1] - z) > 2.5, e = far ? 1 : 1 - Math.exp(-dt * 8); S.pos.x += (g[0] - x) * e; S.pos.z += (g[1] - z) * e; S.yaw = turn(S.yaw, g[2], 1 - Math.exp(-dt * 9)); S.vel.set((S.pos.x - x) / dt, 0, (S.pos.z - z) / dt).clampLength(0, 3); if (far) { S.yaw = g[2]; S.vel.set(0, 0, 0); line(); feet.forEach(f => f.set = false); } if (g[4] !== S.actId) S.actT = 0; S.act = g[3]; S.actId = g[4]; } else S.vel.set(0, 0, 0); inside.push({ x: baby.B.pos.x, z: baby.B.pos.z, small: true }); }
      const away = Math.hypot(eye.x - S.pos.x, eye.y, eye.z - S.pos.z); root.visible = away < 16; tag.visible = away < 7; pose(dt, inside); blob.root.position.copy(chain[2]); [0, 5, 8].forEach((j, i) => blob.arms[i].target.copy(chain[j]));
    },
  };
  write(); document.fonts?.load?.('bold 40px Nunito').then(write).catch(() => {}); return api;
}
