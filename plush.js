// The monkeys are plush toys, and this is how they come apart: cotton, springs and yarn, and nothing else is in there.
// Pulling off a head: only somebody who is a monster can, and only owners and admins can be one (mods.js). The further the head is pulled, the more
// stitches pop and the wider the seam opens. Let go early and it springs back. A head is sewn on again after a few seconds.
// The pistol never takes anything off. Each hit burns a small hole in the fur, with cotton coming out (the holes themselves are drawn in rig.js).
// Shared (net.js): hx: [number, 1 while the head is off, direction x, z, who pulled it], from whoever lost it. rp: [number, whose, 3 pulling, how far from 0 to 1],
// [number, whose, 1 holding it, arm] or [number, whose, 2 thrown, speed x, y, z], from the monster. Every player's own copy decides what happens to them.
import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { spawnMonkey, HOLES } from './rig.js';
import { drawTag } from './net.js';
import { inVent } from './facility-plan.js';
import { LITE } from './device.js';

const GROW = 6, BACK = .55, SAFE = 2, NEAR = 1.7, TUG = 1.7, FAR = .55, GRAB = .24, SEAM = 11, LIES = 20; // seconds without a head, seconds it takes to grow back, seconds nobody can pull it again, how close a monster must be on a computer, seconds it pulls, how far it pulls in VR and how close its hand must be, stitches in the neck, seconds a loose head lies around
const MEND = 35, R = .0135, NECK = .532; // seconds a hole stays, how big it is, and the height of the seam on the model
const TUFTS = LITE ? 130 : 320, COILS = LITE ? 14 : 34; // the most of each at a time. Each of the two kinds is one draw call
const DUMMY = { x: -7.72, z: 38.72, yaw: .75 }; // the practice dummy stands in the room behind the vent
const { lerp, clamp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a = 1, b = -a) => b + Math.random() * (a - b), UP = v(0, 1, 0);
const COTTON = [0, 1, 2], WISP = 3, FUR = 4, YARN = 5, SMOKE = 6, SPARK = 7, WHITE = [0xf2ede2, 0xe9e2d3, 0xdfd7c6], GOLD = 0xf2a81d; // the pictures in the sheet

// Cotton, strands, fur, yarn, smoke and sparks, drawn thread by thread into one picture
function picture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); let seed = 11; const ran = (a = 1, b = 0) => b + (a - b) * ((seed = seed * 16807 % 2147483647) / 2147483647); g.lineCap = 'round';
  const cell = (i, f) => { g.save(); g.translate(i % 4 * 256 + 128, (i >> 2) * 256 + 128); g.beginPath(); g.rect(-127, -127, 254, 254); g.clip(); f(); g.restore(); };
  const fog = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.55, `rgba(255,255,255,${a * .55})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const fibre = (x, y, u, long, bend, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 9; i++) { u += bend * ran(1.4, .2); x += Math.cos(u) * long / 9; y += Math.sin(u) * long / 9; g.lineTo(x, y); } g.stroke(); };
  for (const i of COTTON) cell(i, () => {
    const lumps = Array.from({ length: 6 + i }, () => { const u = ran(6.3), d = ran(42, 8); return [Math.cos(u) * d * (1 + i * .22), Math.sin(u) * d * .85, ran(46, 27)]; }); for (const [x, y, r] of lumps) fog(x, y, r * 1.35, .85);
    for (let n = 0; n < 1100; n++) { const [x, y, r] = lumps[ran(lumps.length) | 0], u = ran(6.3), d = r * Math.sqrt(ran()), px = x + Math.cos(u) * d, py = y + Math.sin(u) * d, light = clamp(.84 - (py - y) / r * .24 - ran(.13), 0, 1), k = light * 255 | 0; fibre(px, py, ran(6.3), ran(46, 14), ran(.55, -.55), ran(1.5, .5), `rgba(${k},${k - 2},${k - 8},${ran(.5, .16)})`); }
    for (let n = 0; n < 90; n++) { const [x, y, r] = lumps[ran(lumps.length) | 0], u = Math.atan2(y, x) + ran(1.2, -1.2); fibre(x + Math.cos(u) * r * .8, y + Math.sin(u) * r * .8, u, ran(44, 18), ran(.4, -.4), .8, `rgba(255,253,246,${ran(.55, .2)})`); } // loose ends round the outside
  });
  cell(WISP, () => { for (let n = 0; n < 260; n++) fibre(ran(-20, -110), ran(9, -9) * 1.6, ran(.12, -.12), ran(190, 60), ran(.05, -.05), ran(1.4, .5), `rgba(255,253,246,${ran(.4, .12)})`); });
  cell(FUR, () => { for (let n = 0; n < 420; n++) { const u = ran(6.3), k = ran(255, 130) | 0; fibre(Math.cos(u) * ran(20), Math.sin(u) * ran(20), u, ran(88, 40), ran(.16, -.16), ran(2.2, .8), `rgba(${k},${k},${k},${ran(.9, .4)})`); } });
  cell(YARN, () => { for (const [w, k] of [[17, 120], [12, 235]]) { g.strokeStyle = `rgb(${k},${k},${k})`; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60, u = t * 9; g.lineTo(-88 + 172 * t + Math.cos(u) * 22, Math.sin(u) * 40 * (1 - .3 * t)); } g.stroke(); } });
  cell(SMOKE, () => { for (let n = 0; n < 9; n++) fog(ran(40, -40), ran(40, -40), ran(70, 45), .2); }); cell(SPARK, () => { fog(0, 0, 90, 1); fog(0, 0, 40, 1); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
class Coil extends T.Curve { constructor(turns, r, end) { super(); this.turns = turns; this.r = r; this.end = end; } getPoint(t, out = v()) { const u = t * this.turns * 2 * Math.PI, r = this.r * (1 - this.end * smoothstep(Math.abs(t - .5), .44, .5)); return out.set(Math.cos(u) * r, t, Math.sin(u) * r); } } // one unit long

export function createPlush({ scene, sound, mods, staff, punch, world, floorAt, skins, calm, shells, muted, me: look }) {
  const S = { rev: 0, off: 0, safe: 0, last: null, pull: null, held: null, rip: null, ripRev: 0, hint: '' }, views = new Map(), loose = [], a = v(), b = v(), c = v(), q = new T.Quaternion(), m4 = new T.Matrix4(), tint = new T.Color(); let all = new Map(), mine = null, P = null, eye = v();
  const may = () => !!mods.beast() && (staff.S.in || mods.round.on), GRIP = { tug: TUG, far: 0, stay: false }, extras = new Map(); // a monster, and an owner or admin. In a round of Become the Monster its monster may too, whoever it is. GRIP: how that monster pulls. extras: the plush monkeys of a practice round (rounds.js)

  // ---- cotton and everything else that is soft: flat pictures that always face you, lit like the rest of the place
  const tufts = (() => {
    const g = new T.PlaneGeometry(1, 1), at = new T.InstancedBufferAttribute(new Float32Array(TUFTS * 4), 4); at.setUsage(T.DynamicDrawUsage); g.setAttribute('aBit', at);
    const m = new T.MeshLambertMaterial({ map: picture(), transparent: true, depthWrite: false }); m.onBeforeCompile = s => { // aBit: picture, turn, how solid, how much longer than wide
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBit;varying vec2 vBit;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(uv+vec2(mod(aBit.x,4.),1.-floor(aBit.x/4.)))*vec2(.25,.5);vBit=vec2(aBit.x,aBit.z);')
        .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal=normalize((viewMatrix*vec4(0.,.8,0.,0.)).xyz/length(viewMatrix[0].xyz)+vec3(position.xy*1.1,.6));')
        .replace('#include <project_vertex>', 'vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);{float s=sin(aBit.y),k=cos(aBit.y);vec2 q=position.xy*vec2(aBit.w,1.);mvPosition.xy+=vec2(k*q.x-s*q.y,s*q.x+k*q.y)*length(instanceMatrix[0].xyz)*length(viewMatrix[0].xyz);}vBit.y*=smoothstep(.12,.45,-mvPosition.z/length(viewMatrix[0].xyz));gl_Position=projectionMatrix*mvPosition;') // cotton right in front of your eyes fades, so it never fills the view;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBit;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a*=vBit.y;if(diffuseColor.a<.02)discard;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vBit.x>6.5)totalEmissiveRadiance+=diffuseColor.rgb*2.5;');
    }; const mesh = new T.InstancedMesh(g, m, TUFTS); mesh.setColorAt(0, tint.set(0xffffff)); return { mesh, at, list: [], most: TUFTS };
  })();
  const steel = new T.MeshStandardMaterial({ color: 0xc4ccd4, roughness: .28, metalness: .55 }), coilGeo = new T.TubeGeometry(new Coil(6, .3, .8), LITE ? 54 : 80, .042, LITE ? 4 : 5), coils = { mesh: new T.InstancedMesh(coilGeo, steel, COILS), list: [], most: COILS };
  for (const B of [tufts, coils]) { B.mesh.frustumCulled = false; B.mesh.count = 0; B.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(B.mesh); } tufts.mesh.renderOrder = 2; coils.mesh.castShadow = !LITE;

  let boxes = [], boxAt = v(1e9); function around(p) { if (boxAt.distanceTo(p) < 2) return; boxAt.copy(p); boxes = world.boxes.filter(o => !o.plate && !o.touch && p.x > o.x0 - 7 && p.x < o.x1 + 7 && p.z > o.z0 - 7 && p.z < o.z1 + 7 && p.y > o.y0 - 5 && p.y < o.y1 + 5 && o.y1 - o.y0 > .12); } // the walls near what just came apart
  function put(B, o) { if (B.list.length >= B.most) { let i = B.list.findIndex(p => !p.on); B.list.splice(i < 0 ? 0 : i, 1); } const p = { t: 0, life: 4, size: .05, drag: 0, pull: 9.8, bounce: .3, alpha: 1, long: 1, turn: rnd(3), spin: 0, floor: -1e9, look: 0, still: false, ...o }; p.v ??= v(); B.list.push(p); return p; }
  const soft = (kind, at, vel, size, color, o) => put(tufts, { kind, p: at.clone(), v: vel, size, color: new T.Color(color), ...o });
  const cotton = (at, vel, size, o) => soft(COTTON[Math.random() * 3 | 0], at, vel, size, WHITE[Math.random() * 3 | 0], { pull: 2.6, drag: 2.1, bounce: .12, life: rnd(15, 9), spin: rnd(2), ...o });
  const spring = (at, vel, size, o) => put(coils, { p: at.clone(), v: vel, size, q: new T.Quaternion().setFromEuler(new T.Euler(rnd(3), rnd(3), rnd(3))), w: v(rnd(14), rnd(14), rnd(14)), bounce: .74, life: rnd(12, 8), wob: 1, long: 1, ...o });
  const many = (n, f) => { n = Math.max(1, Math.round(n * (LITE ? .5 : 1))); for (let i = 0; i < n; i++) f(i); }, burst = (way, out, up) => v(rnd(out) + way.x * out * .7, rnd(up, up * .15), rnd(out) + way.z * out * .7), snd = (name, at, vol, rate = 1) => sound.play(name, { at: at.toArray(), vol, rate });

  function fly(p, dt, r) { // falls, and bounces off the floor and the walls. Returns how hard it hit something
    p.v.y -= p.pull * dt; if (p.drag) p.v.multiplyScalar(Math.exp(-p.drag * dt)); const x = p.p.x, y = p.p.y, z = p.p.z; p.p.addScaledVector(p.v, dt); let hit = 0;
    if ((p.look -= dt) < 0) { p.look = .12; p.floor = floorAt(p.p.x, p.p.z, y + .05); }
    for (const o of boxes) { if (p.p.x < o.x0 - r || p.p.x > o.x1 + r || p.p.z < o.z0 - r || p.p.z > o.z1 + r || p.p.y < o.y0 || p.p.y > o.y1) continue; if (x <= o.x0 - r || x >= o.x1 + r) { p.p.x = x; hit = Math.abs(p.v.x); p.v.x *= -p.bounce; } else if (z <= o.z0 - r || z >= o.z1 + r) { p.p.z = z; hit = Math.abs(p.v.z); p.v.z *= -p.bounce; } else if (y >= o.y1) { p.floor = Math.max(p.floor, o.y1); } }
    if (p.p.y < p.floor + r) { p.p.y = p.floor + r; hit = Math.max(hit, -p.v.y); p.v.y = -p.v.y * p.bounce; p.v.x *= .72; p.v.z *= .72; if (p.v.y < .35) { p.v.y = 0; p.v.x *= .6; p.v.z *= .6; if (Math.hypot(p.v.x, p.v.z) < .08) p.still = true; } } return hit;
  }
  let boings = 0; function bits(dt) {
    boings = Math.max(0, boings - dt); const run = P ? Math.hypot(P.vel.x, P.vel.z) : 0;
    for (const B of [tufts, coils]) {
      if (!B.list.length) { B.mesh.count = 0; B.mesh.visible = false; continue; } B.list = B.list.filter(p => (p.t += dt) < p.life && !p.gone); let i = 0; for (const p of B.list) {
        const wait = smoothstep(p.t, p.life - 1.2, p.life), s = Math.max(1e-4, p.size * lerp(.35, 1, smoothstep(p.t, 0, .12)) * (p.grow ? 1 + p.grow * p.t : 1) * (B === coils ? 1 - wait : 1));
        if (p.on) { if (!p.on(p)) { p.gone = true; continue; } } else if (!p.still) { const hit = fly(p, dt, p.size * (B === coils ? .3 : .32)); if (B === coils && hit > .9) { p.wob = Math.min(1, hit / 4); p.w.set(rnd(12), rnd(12), rnd(12)).multiplyScalar(p.wob); if (!boings) { boings = .09; snd('boing', p.p, .1 + .14 * p.wob, rnd(2.1, 1.5)); } } }
        else if (run > 1 && Math.abs(p.p.x - P.pos.x) < .4 && Math.abs(p.p.z - P.pos.z) < .4 && Math.abs(p.p.y - P.pos.y) < .4) { p.still = false; p.v.set(P.vel.x * .35 + rnd(.4), rnd(1.4, .5), P.vel.z * .35 + rnd(.4)); } // running through it stirs it up
        if (B === coils) { if (p.still) p.w.multiplyScalar(Math.exp(-dt * 9)); const w = p.w.length(); if (w > .05) p.q.premultiply(q.setFromAxisAngle(a.copy(p.w).divideScalar(w), w * dt)); p.wob *= Math.exp(-dt * 3.5); const st = p.long * (1 + (calm ? .1 : .45) * p.wob * Math.sin(p.t * 38)); B.mesh.setMatrixAt(i, m4.compose(a.set(0, -.5 * s * st, 0).applyQuaternion(p.q).add(p.p), p.q, b.set(s, s * st, s))); }
        else { if (!p.still && !p.on) p.turn += p.spin * dt; B.mesh.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(p.p)); B.at.setXYZW(i, p.kind, p.turn, p.alpha * (1 - wait) * (p.fade ? 1 - p.t / p.life : 1), p.long); B.mesh.setColorAt(i, p.color); } i++;
      } B.mesh.count = i; B.mesh.visible = i > 0; B.mesh.instanceMatrix.needsUpdate = true; if (B.at) { B.at.needsUpdate = true; B.mesh.instanceColor.needsUpdate = true; }
    }
  }

  // ---- the head, cut out of the monkey's own model, so it has its fur and its color
  const cuts = new WeakMap(), inHead = name => /^(head|eye|lid)/i.test(name);
  function cut(m) {
    const full = m.full ?? m.mesh.geometry; let k = cuts.get(full); if (k) return k; const g = new T.BufferGeometry(), si = full.attributes.skinIndex, sw = full.attributes.skinWeight, pos = full.attributes.position, inside = new Uint8Array(si.count), yes = m.mesh.skeleton.bones.map(o => inHead(o.name)), idx = [], box = new T.Box3();
    for (let i = 0; i < si.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (yes[si.getComponent(i, j)]) w += sw.getComponent(i, j); if (w > .5) { inside[i] = 1; box.expandByPoint(a.fromBufferAttribute(pos, i)); } }
    const ix = full.index; for (let i = 0; i < ix.count; i += 3) { const x = ix.getX(i), y = ix.getX(i + 1), z = ix.getX(i + 2); if (inside[x] + inside[y] + inside[z] > 1) idx.push(x, y, z); } for (const n in full.attributes) if (!n.startsWith('skin')) g.setAttribute(n, full.attributes[n]); g.setIndex(idx); g.boundingSphere = box.getBoundingSphere(new T.Sphere()); k = { g, mid: box.getCenter(v()) }; cuts.set(full, k); return k;
  }
  const middle = (m, out) => { const h = m.bones.head; return out.copy(cut(m).mid).sub(m.restPos.head).applyQuaternion(h.getWorldQuaternion(q)).add(c.setFromMatrixPosition(h.matrixWorld)); };

  // ---- the end of a neck: a frayed edge of cloth, a heap of cotton, and a spring that still bobs
  const heap = (() => { const s = new T.IcosahedronGeometry(1, LITE ? 3 : 5); s.deleteAttribute('normal'); s.deleteAttribute('uv'); const g = mergeVertices(s), p = g.attributes.position; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const k = 1 + .1 * Math.sin(a.x * 6 + 1) * Math.cos(a.z * 5) + .07 * Math.sin(a.y * 9 + a.x * 7); p.setXYZ(i, a.x * k, a.y * k, a.z * k); } g.computeVertexNormals(); return g; })();
  const wool = new T.MeshLambertMaterial({ color: 0xf4eddd }), frill = (() => { const pos = [], idx = [], n = 90; for (let i = 0; i <= n; i++) { const u = i % n / n * 2 * Math.PI, h = .008 + .005 * Math.sin(u * 7) + .004 * Math.sin(u * 17 + 1) + (i % 2 ? .005 : 0), o = .01 + .005 * Math.sin(u * 5 + 2); pos.push(Math.sin(u) * .078, -.014, Math.cos(u) * .074, Math.sin(u) * (.078 + o), h, Math.cos(u) * (.074 + o)); if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
  function plug(m) {
    const g = new T.Group(), cloth = new T.MeshLambertMaterial({ side: T.DoubleSide }), fur = m.uniforms.uKeep.value ? cloth.color.set(0x2a7a24) : cloth.color.setRGB(...m.uniforms.uFur.value.toArray().map(n => Math.min(.9, n * .85 + .01))); void fur;
    const w = new T.Mesh(heap, wool); w.scale.set(.074, .036, .07); const s = new T.Mesh(coilGeo, steel); s.scale.set(.062, .11, .062); s.position.set(.012, .012, 0); const e = new T.Mesh(frill, cloth); w.castShadow = s.castShadow = true; g.add(w, s, e); g.userData = { cloth, s, wob: 1, t: 0 }; return g;
  }
  const bob = (g, dt) => { const u = g.userData; u.t += dt; u.wob *= Math.exp(-dt * 1.1); const k = calm ? 0 : u.wob; u.s.scale.y = .11 * (1 + .4 * k * Math.sin(u.t * 24)); u.s.rotation.set(.25 * k * Math.sin(u.t * 17), 0, .15 + .3 * k * Math.cos(u.t * 14)); };
  function fuzz(g, n) { many(n, i => { const u = i * 2.4, f = Math.sqrt((i + .5) / n), o = v(Math.sin(u) * .062 * f, .012 + .036 * Math.sqrt(1 - f * f), Math.cos(u) * .058 * f); soft(COTTON[i % 3], v(), v(), rnd(.1, .07), WHITE[i % 3], { life: 1e9, on: p => { if (!g.parent || !g.userData.cloth) return false; p.alpha = g.visible && (!g.parent.isGroup || g.parent.visible) ? .95 : 0; g.updateWorldMatrix(true, false); p.p.copy(o).applyMatrix4(g.matrixWorld); return true; } }); }); } // tufts that stay on it
  const bin = g => { g.userData.cloth?.dispose(); g.userData.cloth = null; g.removeFromParent(); };

  function come(who, view, way, by) { // the head comes off
    const m = who.monkey, at = middle(m, v()), neck = m.bones.head.getWorldPosition(v()), k = cut(m), fur = who.fur ?? '#2fa82a'; around(at); m.root.getWorldQuaternion(q);
    const g = new T.Group(), skin = new T.Group(); for (const s of [m.mesh, ...m.shells.filter((_, i) => i % 2 === 1)]) { const x = new T.Mesh(k.g, s.material); x.castShadow = s === m.mesh; skin.add(x); } skin.position.copy(k.mid).negate(); g.add(skin); g.position.copy(at); g.quaternion.copy(q); scene.add(g);
    const end = plug(m); end.position.set(0, NECK + .012, .008).sub(k.mid); end.rotation.x = Math.PI; g.add(end); fuzz(end, 14); loose.push({ g, end, r: .15, p: g.position, v: v(way.x * 1.7 + rnd(.5), 2.9, way.z * 1.7 + rnd(.5)), w: v(rnd(5), rnd(5), rnd(5)), t: 0, by, pull: 9.8, bounce: .42, floor: -1e9, look: 0, leak: 1.6 }); if (loose.length > (LITE ? 3 : 6)) lose(0);
    many(95, () => cotton(a.copy(neck).add(c.set(rnd(.07), rnd(.07), rnd(.07))), burst(way, 1.9, 3.4), rnd(.19, .07))); many(26, () => soft(WISP, neck, burst(way, 1.5, 2.4), rnd(.24, .13), WHITE[0], { pull: .9, drag: 2.4, bounce: 0, life: rnd(8, 5), spin: rnd(1.5) }));
    many(18, () => soft(FUR, neck, burst(way, 1.6, 2.6), rnd(.055, .03), fur, { pull: 2, drag: 2.2, bounce: 0, life: rnd(9, 5), spin: rnd(3) })); many(10, () => soft(YARN, neck, burst(way, 1.7, 3), rnd(.06, .04), GOLD, { pull: 6, drag: .8, bounce: .2, life: rnd(12, 8), spin: rnd(8) })); many(15, () => spring(neck, burst(way, 2.3, 4.6), rnd(.085, .045), { long: rnd(1.5, .9) }));
    snd('tear', at, .75); snd('pop', at, .7, .85); snd('boing', at, .45); if (view.stump) bin(view.stump); view.stump = plug(m); scene.add(view.stump); fuzz(view.stump, 14); view.k = 0; view.gone = true;
  }
  function lose(i) { const [p] = loose.splice(i, 1); bin(p.end); p.g.removeFromParent(); }

  // ---- which state each monkey is in. grown: 1 when its head is on
  const view = id => views.get(id) ?? views.set(id, { rev: null, gone: false, grown: 1, stump: null, k: 0, holes: [], sewn: SEAM, stitch: 0 }).get(id), rest = (m, out) => out.copy(m.restPos.head).sub(m.restPos.chest);
  function wear(who, w, dt, own) { // own: your own body in VR, whose head is never drawn
    const m = who.monkey, h = m.bones.head, u = m.uniforms; if (w.gone) { w.grown = 0; u.uRip.value = .0005; } else if (w.grown < 1) { if (!w.grown) { const at = h.getWorldPosition(a); snd('pop', at, .45, 1.2); snd('boing', at, .2, 1.3); w.stitch = 9; } w.grown = Math.min(1, w.grown + dt / BACK); if (w.grown === 1) u.uRip.value = 0; }
    const g = w.grown; if (g < 1 || w.set) { if (!own) { h.scale.setScalar(w.gone ? .002 : g >= 1 ? 1 : Math.max(.002, 1 + 2.2 * (g - 1) ** 3 + 1.2 * (g - 1) ** 2)); h.updateMatrixWorld(true); } w.set = g < 1; }
    if (w.stitch > 0) w.stitch = Math.max(0, w.stitch - dt); u.uSewn.value = w.gone ? 0 : smoothstep(w.stitch, 0, 1.5);
    const s = w.stump; if (!s) return; if (!w.gone) { bin(s); w.stump = null; return; } s.visible = m.root.visible && !own; m.bones.chest.getWorldQuaternion(s.quaternion); s.position.set(0, NECK - .016 - m.restPos.chest.y, .004).applyMatrix4(m.bones.chest.matrixWorld); bob(s, dt);
  }

  // ---- a head that is being pulled. Every stitch that pops makes the tear wider, and springs and strands of cotton stretch across it
  const yarn = new T.CylinderGeometry(.0042, .0042, 1, 6), yarnMat = new T.MeshLambertMaterial({ color: GOLD }), order = Array.from({ length: SEAM }, (_, i) => i * 4 % SEAM), foot = v(), top = v(), long = v(), lean = v(), chestQ = new T.Quaternion(), headQ = new T.Quaternion(), p1 = v(), p2 = v();
  const neckGeo = new T.TubeGeometry(new Coil(9, .5, .5), LITE ? 80 : 130, .05, LITE ? 4 : 5); { const p = neckGeo.attributes.position, tube = LITE ? 5 : 6; for (let i = 0; i < p.count; i += tube) { let y = 0; for (let j = 0; j < tube - 1; j++) y += p.getY(i + j) / (tube - 1); for (let j = 0; j < tube; j++) p.setY(i + j, y + (p.getY(i + j) - y) * .22); } } // the wire is flattened, because pulling it long makes it thick again
  function makeNeck() { const g = new T.Group(), add = (geo, mat) => { const o = new T.Mesh(geo, mat); o.frustumCulled = false; g.add(o); return o; }; scene.add(g); return { g, ends: [add(heap, wool), add(heap, wool)], coils: Array.from({ length: 3 }, () => add(neckGeo, steel)), yarns: Array.from({ length: SEAM }, () => add(yarn, yarnMat)) }; }
  const span = (o, from, to, wide) => { b.copy(to).sub(from); const d = b.length() || 1e-4; o.quaternion.setFromUnitVectors(UP, b.divideScalar(d)); o.scale.set(wide, d, wide); return d; };
  function strands(id, w) { many(34, i => { const lane = rnd(.05), side = rnd(.05), t0 = rnd(.95, .05), first = Math.random() < .5 ? 0 : 1; soft(i % 3 ? COTTON[i % 3] : WISP, v(), v(), i % 3 ? rnd(.12, .075) : rnd(.2, .13), WHITE[i % 3], { turn: i % 3 ? rnd(3) : Math.PI / 2 + rnd(.25), life: 1e9, on: p => { if (!w.strain || views.get(id) !== w) return false; const apart = smoothstep(w.k, .45, .95), t = first ? 1 - (1 - t0) * (1 - .35 * apart) : t0 * (1 - .35 * apart); p.p.copy(w.foot).lerp(w.top, t); p.p.x += lane * (1 - .4 * apart); p.p.z += side * (1 - .4 * apart); p.alpha = w.seen ? smoothstep(w.k, .06, .25) : 0; return true; } }); }); }
  function strain(id, who, w, dt, own) { // w.pull: { k, from } while somebody pulls
    const m = who.monkey, u = w.pull; w.pull = null; if (u && !w.gone) { w.k = lerp(w.k, u.k, 1 - Math.exp(-dt * 14)); (w.from ??= v()).copy(u.from); w.tense = true; } else if (w.k) { if (w.tense && w.k > .2 && !w.gone) { snd('boing', middle(m, a), .4, 1.3); w.stitch = 6; } w.tense = false; w.k = w.gone ? 0 : w.k * Math.exp(-dt * 11); if (w.k < .004) w.k = 0; }
    if (!w.k || own || !m.root.visible) { if (w.strain) { w.strain = false; rest(m, m.bones.head.position); if (!w.gone) m.uniforms.uRip.value = 0; w.neck.g.visible = false; } if (!w.k) { w.sewn = SEAM; w.step = 0; } return; }
    const { k } = w, N = w.neck ??= makeNeck(), head = m.bones.head, chest = m.bones.chest; if (!w.strain) { w.strain = true; w.foot ??= v(); w.top ??= v(); around(chest.getWorldPosition(a)); strands(id, w); } w.seen = true; N.g.visible = true;
    const at = middle(m, v()); chest.getWorldQuaternion(chestQ); lean.copy(w.from).sub(at).setY(0); if (lean.lengthSq() > 1e-6) lean.normalize(); lean.multiplyScalar(.5).add(UP).normalize().applyQuaternion(q.copy(chestQ).invert()); rest(m, head.position).addScaledVector(lean, .34 * k); if (!calm) head.position.x += Math.sin((w.age = (w.age ?? 0) + dt) * 31) * .006 * k; head.updateMatrixWorld(true); m.uniforms.uRip.value = Math.max(.0005, smoothstep(k, .06, .85));
    head.getWorldQuaternion(headQ); foot.set(0, .512 - m.restPos.chest.y, .004).applyMatrix4(chest.matrixWorld); top.set(0, .562 - m.restPos.head.y, .012).applyMatrix4(head.matrixWorld); w.foot.copy(foot); w.top.copy(top); long.copy(top).sub(foot);
    N.ends.forEach((o, i) => { o.position.copy(i ? top : foot); o.quaternion.copy(i ? headQ : chestQ); o.scale.set(.074, .022 + .02 * k, .07); }); N.coils.forEach((o, i) => { const t = i * 2.1 + .5; p1.set(Math.sin(t) * .034, 0, Math.cos(t) * .034).applyQuaternion(chestQ).add(foot); p2.set(Math.sin(t + .3) * .034, 0, Math.cos(t + .3) * .034).applyQuaternion(headQ).add(top); o.visible = i < 3 - 1.6 * smoothstep(k, .7, .95); o.position.copy(p1); span(o, p1, p2, .046); });
    const left = Math.max(0, Math.ceil(SEAM * (1 - smoothstep(k, .05, .92)))); N.yarns.forEach((o, i) => { const on = order.indexOf(i) < left, t = i / SEAM * 2 * Math.PI; p1.set(Math.sin(t) * .106, -.004, Math.cos(t) * .098).applyQuaternion(chestQ).add(foot); p2.set(Math.sin(t + .22) * .106, .004, Math.cos(t + .22) * .106).applyQuaternion(headQ).add(top); if (!on && w.sewn > left && order.indexOf(i) < w.sewn) { soft(YARN, p1.clone().lerp(p2, .5), burst(v(), 1.1, 1.8), .05, GOLD, { pull: 5, drag: 1, life: 6, spin: rnd(8) }); cotton(p1, burst(v(), .8, 1.3), rnd(.07, .04)); snd('pop', p1, .35, rnd(1.9, 1.5)); } o.visible = on; if (on) { span(o, p1, p2, 1); o.position.copy(p1).lerp(p2, .5); } }); w.sewn = left;
    const step = Math.floor(k * 4); if (step > (w.step ?? 0)) snd('tear', at, .25 + .1 * step, 1.35 - .1 * step); w.step = step; if (Math.random() < dt * 16 * k) cotton(a.copy(foot).addScaledVector(long, Math.random()), burst(v(), .6, .9), rnd(.09, .045), { life: 7 });
  }

  // ---- the holes a shot burns
  const picks = new WeakMap(), ray = [], O = v(), D = v(); function spot(m, from, way, headless) { // where on the plush, as it was modelled, a line comes in. Bones move the points, so the line is taken to each bone instead
    const g = m.full ?? m.mesh.geometry, sk = m.mesh.skeleton; let k = picks.get(g); if (!k) { const p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, f = g.attributes._fur, list = []; for (let i = 0; i < p.count; i++) { if (f.getX(i) < -.5) continue; let best = 0; for (let j = 1; j < 4; j++) if (sw.getComponent(i, j) > sw.getComponent(i, best)) best = j; list.push(p.getX(i), p.getY(i), p.getZ(i), si.getComponent(i, best)); } picks.set(g, k = new Float32Array(list)); }
    sk.bones.forEach((o, i) => { m4.multiplyMatrices(o.matrixWorld, sk.boneInverses[i]).multiply(m.mesh.bindMatrix); if (headless && inHead(o.name) || Math.abs(m4.determinant()) < 1e-6) { ray[i] = null; return; } m4.invert(); O.copy(from).applyMatrix4(m4); D.copy(from).add(way).applyMatrix4(m4).sub(O).normalize(); ray[i] = [O.x, O.y, O.z, D.x, D.y, D.z]; });
    let best = -1, score = 1e9, wide = 0; for (let i = 0; i < k.length; i += 4) { const r = ray[k[i + 3]]; if (!r) continue; const x = k[i] - r[0], y = k[i + 1] - r[1], z = k[i + 2] - r[2], t = x * r[3] + y * r[4] + z * r[5]; if (t < 0) continue; const off = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)), s = t + (off < .014 ? 0 : 50 * (off - .014) + 1); if (s < score) { score = s; best = i; wide = off; } } // the first point the line touches, or else the nearest one
    if (best < 0) return null; const i = k[best + 3], at = v(k[best], k[best + 1], k[best + 2]); return { at, wide, bone: sk.bones[i], local: at.clone().applyMatrix4(m.mesh.bindMatrix).applyMatrix4(sk.boneInverses[i]) };
  }
  function hit(id, m, from, way) {
    const w = view(id), s = spot(m, a.copy(from).addScaledVector(way, -.6), way, w.gone); if (!s || s.wide > .08) return; const h = { ...s, t: 0, r: R * rnd(1.2, .85) }; w.holes.push(h); if (w.holes.length > HOLES) w.holes.shift().t = 1e9;
    const at = s.local.clone().applyMatrix4(s.bone.matrixWorld), out = v().copy(way).negate(), fur = '#' + (m.uniforms.uKeep.value ? '2fa82a' : tint.setRGB(...m.uniforms.uFur.value.toArray()).getHexString()); around(at);
    many(3, i => { const o = v(rnd(.007), rnd(.007), rnd(.007)); soft(COTTON[i % 3], at, v(), rnd(.034, .022), i ? WHITE[i % 3] : 0x5a4a3c, { life: 1e9, on: p => { if (h.t > MEND - 2 || views.get(id) !== w || !w.holes.includes(h)) return false; p.alpha = m.root.visible && !(w.gone && inHead(s.bone.name)) ? .95 : 0; p.p.copy(s.local).applyMatrix4(s.bone.matrixWorld).addScaledVector(out, .004).add(o); return true; } }); }); // cotton that sticks out of it
    many(9, () => cotton(at, burst(out, .75, 1.1), rnd(.085, .035), { life: rnd(9, 5) })); many(5, () => soft(FUR, at, burst(out, .9, 1.1), rnd(.035, .02), fur, { pull: 2.2, drag: 2.4, life: rnd(4, 2.5), spin: rnd(4) })); many(6, () => soft(SPARK, at, burst(out, 1.2, 1.5), rnd(.016, .008), 0xff7a1c, { pull: 3, drag: 1.5, life: rnd(.8, .35), fade: true })); snd('pop', at, .35, .65); snd('crackle', at, .22, 1.3); shade(w, m, 0);
  }
  // Where a line really touches somebody's plush, arms and hands too: { id, at, far }, the nearest first, or null
  function touches(from, way, far, but) {
    let best = null; const test = (id, m) => { if (!m?.root.visible || id === but) return; const p = m.root.position, t = clamp((p.x - from.x) * way.x + (p.y + .4 - from.y) * way.y + (p.z - from.z) * way.z, 0, far); if (Math.hypot(from.x + way.x * t - p.x, from.y + way.y * t - p.y - .4, from.z + way.z * t - p.z) > 1.3) return; const s = spot(m, from, way, view(id).gone); if (!s || s.wide > .02) return; const at = s.local.clone().applyMatrix4(s.bone.matrixWorld), d = at.distanceTo(from); if (d < far && (!best || d < best.far)) best = { id, at, far: d }; };
    for (const [id, o] of all) if (!o.hidden && !o.stoker) test(id, o.monkey); if (but && !mods.beast()) test('me', mine); return best;
  }
  function shade(w, m, dt) { // tells the fur where the holes are, and lets them smoke and go out
    if (!w.holes.length && !m.uniforms.uHits.value) return; for (const h of w.holes) h.t += dt; if (w.holes.some(h => h.t > MEND)) w.holes = w.holes.filter(h => h.t <= MEND); const u = m.uniforms; u.uHits.value = w.holes.length;
    w.holes.forEach((h, i) => { u.uHole.value[i].set(h.at.x, h.at.y, h.at.z, h.r * smoothstep(h.t, -.04, .05) * (1 - smoothstep(h.t, MEND - 2, MEND))); u.uHeat.value[i] = Math.max(0, 1 - h.t / 2.6) ** 1.5; if (h.t < 2.4 && m.root.visible && Math.random() < dt * 7 && !(w.gone && inHead(h.bone.name))) soft(SMOKE, a.copy(h.local).applyMatrix4(h.bone.matrixWorld), v(rnd(.05), rnd(.3, .18), rnd(.05)), .045, 0x4b4642, { pull: -.1, drag: .6, life: 1.5, grow: 1.6, alpha: .28, fade: true, spin: rnd(.8) }); });
  }
  function restore(id) { const w = views.get(id); if (!w) return; if (w.stump) bin(w.stump); if (w.neck) w.neck.g.removeFromParent(); views.delete(id); }

  // ---- your own head
  let allowed = () => true; const open = id => allowed(id) && S.off <= 0 && S.safe <= 0 && !mods.beast() && !muted(id);
  function taken(way, by) { const d = Math.hypot(way.x, way.z) || 1, r = n => Math.round(n * 100) / 100; S.off = GROW; S.rev = S.rev % 1e6 + 1; S.last = [S.rev, 1, r(way.x / d), r(way.z / d), by]; api.onLost?.(); }

  // ---- the practice dummy, which only you see
  const X = { monkey: null, last: {}, name: 'DUMMY', fur: '#ffb02e', skin: '#f3dfb4', wear: [], hidden: false, dummy: true, off: 0, wob: 0, way: v(0, 0, 1) }, there = () => staff.S.in && inVent(P.pos.x, P.pos.z, .3) && P.pos.z > 37;
  function stand(dt) {
    if (!there()) { if (X.monkey) X.monkey.root.visible = X.tag.visible = false; return; } if (!X.monkey) { const m = X.monkey = spawnMonkey(shells); m.setColor(X.fur, X.skin); m.lighten(LITE ? .02 : 0); scene.add(m.root); X.tag = new T.Sprite(new T.SpriteMaterial({ depthWrite: false, toneMapped: false })); X.tag.scale.set(.96, .3, 1); X.tag.center.set(.5, .3); X.tag.position.set(DUMMY.x, 1.32, DUMMY.z); scene.add(X.tag); drawTag(X.tag, X); }
    const m = X.monkey, r = m.root; r.visible = X.tag.visible = true; if (X.off > 0) X.off -= dt; X.wob *= Math.exp(-dt * 2.2); X.t = (X.t ?? 0) + dt; const w = calm ? 0 : Math.sin(X.t * 13) * .35 * X.wob, s = Math.sin(DUMMY.yaw), k = Math.cos(DUMMY.yaw); r.position.set(DUMMY.x, .2, DUMMY.z); r.rotation.set(0, DUMMY.yaw, 0); m.bones.hips.rotation.set(w * (X.way.x * s + X.way.z * k), 0, -w * (X.way.x * k - X.way.z * s)); r.updateMatrixWorld(true);
    m.arms.forEach(o => { a.copy(o.rest); a.x += o.sx * .1; a.y += .1; a.z += .05; r.localToWorld(o.target.copy(a)); o.dir.set(o.sx * .75, -.6, .2).normalize().applyQuaternion(r.quaternion); o.nor.copy(o.palm).applyQuaternion(r.quaternion); o.curl = .15; }); m.solve(dt); m.face(dt);
  }

  // ---- pulling, as a monster
  const reach = () => NEAR + (skins.S.big - 1) * .9 + (mods.round.on ? GRIP.far : 0), whole = (id, o) => o?.monkey && !o.hidden && !o.stoker && o.monkey.root.visible && !view(id).gone && view(id).grown >= 1; // a bigger monster reaches further
  function nearest() { let best = null, d0 = reach(); for (const [id, o] of all) if (whole(id, o)) { const p = o.monkey.root.position, d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (d < d0 && Math.abs(p.y - P.pos.y) < 1.2 + skins.S.big * .3 + (mods.round.on ? .9 : 0)) { d0 = d; best = id; } } return best; }
  function done(id, arm) { const o = all.get(id); if (!o?.monkey) return false; const way = middle(o.monkey, v()).sub(P.pos).setY(0).normalize(); if (o.bot) { o.rip(); come(o, view(id), way, 'me'); } else if (o.dummy) { X.off = GROW; X.wob = 1; X.way.copy(way); come(X, view('dummy'), way, 'me'); } S.ripRev = S.ripRev % 1e6 + 1; S.held = { id, arm, rev: S.ripRev, t: 0 }; S.rip = o.dummy ? null : { note: [S.ripRev, id, 1, arm], left: GROW }; return true; }
  function use() { // T, or its button: hold it to pull, and press it again to throw. Returns whether it did something
    if (!P || !may() || punch.S.down) return false; if (S.held) { toss(v(Math.sin(P.yaw) * 6, 3, Math.cos(P.yaw) * 6)); return true; } if (S.pull) return true; const id = nearest(); if (!id) return false; const p = all.get(id).monkey.root.position; P.yaw = Math.atan2(p.x - P.pos.x, p.z - P.pos.z); S.pull = { id, k: 0, arm: 1 }; sound.play('creak', { vol: .3, rate: 1.6 }); return true;
  }
  const release = () => { if (S.pull && !S.pull.vr) S.pull = null; }; // let go before it came off
  function toss(vel) { const h = S.held; if (!h) return; S.held = null; const r = n => Math.round(n * 10) / 10; if (S.rip) { S.rip.note = [h.rev, h.id, 2, r(vel.x), r(vel.y), r(vel.z)]; S.rip.left = .9; } for (const p of loose) if (p.by === 'me') { p.by = null; p.v.copy(vel); p.w.set(rnd(9), rnd(9), rnd(9)); p.still = false; around(p.p); } sound.play('jump', { vol: .3 }); }
  function grip(id, arm, out) { const M = skins.bodies.get(id)?.M; if (!M || arm.curls) { out.copy(arm.target); if (id === 'me') skins.tip(S.held.arm, arm, out); return out.addScaledVector(arm.nor, .05); } const k = M.size; return out.set(M.pos.x + Math.sin(M.yaw) * .62 * k, M.pos.y + 1.05 * k, M.pos.z + Math.cos(M.yaw) * .62 * k); } // in its claw in VR, else in front of its chest
  function takes() { const out = skins.S.takes; out.clear(); if (S.pull) { const o = all.get(S.pull.id); if (o?.monkey) out.set('me', middle(o.monkey, v())); } for (const [id, w] of views) if (w.puller && all.get(id)?.monkey) out.set(w.puller, middle(all.get(id).monkey, v())); for (const p of loose) if (p.by != null) out.set(p.by, p.p); }
  const claw = v(); function hands(list, feel) { // in VR: squeeze next to a head, and pull it away
    const beast = may(); for (const h of list) {
      const shut = h.live && !h.hold && !h.baby && h.curls[0] > (h.fist ? .4 : .65), fresh = shut && !h.fist, arm = h.side === 'left' ? 0 : 1; h.fist = shut; if (S.held?.arm === arm) { (h.go ??= v()).lerp(a.copy(h.pos).sub(h.old ?? h.pos).divideScalar(Math.max(h.dt || .014, .005)), .4); (h.old ??= v()).copy(h.pos); if (!shut) { toss(h.go.clone().multiplyScalar(1.3).clampLength(0, 12)); h.tug = null; } continue; }
      h.old = h.go = null; if (!shut) { if (h.tug) { h.tug = null; if (S.pull?.arm === arm) S.pull = null; } continue; }
      if (fresh && !S.held && beast) { let near = GRAB * (1 + .6 * skins.S.big); skins.tip(arm, mine.arms[arm], claw.copy(h.pos)); for (const [id, o] of all) { if (!whole(id, o)) continue; const p = middle(o.monkey, a), d = Math.min(p.distanceTo(h.pos), p.distanceTo(claw)); if (d < near) { near = d; h.tug = { id, off: h.pos.clone().sub(o.monkey.root.position) }; } } if (h.tug) { feel(arm); snd('creak', h.pos, .3, 1.6); } }
      const u = h.tug, o = u && all.get(u.id); if (!o?.monkey || !beast) { h.tug = null; continue; } if (S.pull && S.pull.arm !== arm) continue; const far = Math.max(0, a.copy(h.pos).sub(o.monkey.root.position).distanceTo(u.off) - .04) / FAR; if (far >= 1) { h.tug = S.pull = null; if (done(u.id, arm)) feel(arm); continue; } S.pull = { id: u.id, k: far, arm, vr: true }; const notch = Math.floor(far * 8); if (notch > (u.notch ?? 0)) feel(arm); u.notch = notch;
    }
  }

  // ---- everyone's. ok: whether something may happen to you now
  const num = (n, m) => Number.isFinite(n) && Math.abs(n) <= m, self = { monkey: null };
  function update(dt, { me, others, net, P: p0, ok, vr, vrHands, feel, eye: e }) {
    P = p0; mine = me; eye = e; self.monkey = me; self.fur = look.fur; if (GRIP.stay) { if (S.off > 0) S.off = GROW; } else if (S.off > 0 && (S.off -= dt) <= 0) S.safe = SAFE; else if (S.safe > 0) S.safe -= dt; if (S.rip && (S.rip.left -= dt) < 0) S.rip = null; stand(dt); all = others; if (X.monkey?.root.visible) { all = new Map(others); all.set('dummy', X); } if (extras.size) { if (all === others) all = new Map(others); for (const [id, o] of extras) all.set(id, o); } for (const w of views.values()) w.puller = null;
    for (const [id, o] of others) { // what the monsters do
      const n = o.last?.rp, w = view(id), good = Array.isArray(n) && Number.isInteger(n[0]) && typeof n[1] === 'string'; if (w.ripped === undefined) { w.ripped = good ? n[0] : 0; if (good && n[2] !== 3) continue; } if (!good || !o.stoker || !o.monkey) continue; const to = n[1] === net ? 'me' : n[1], t = to === 'me' ? self : others.get(to); if (!t?.monkey || t.stoker || o.monkey.root.position.distanceTo(t.monkey.root.position) > 6.5) continue;
      if (n[2] === 3) { if (num(n[3], 1) && (to !== 'me' || ok && open(id))) { const x = view(to); x.pull = { k: clamp(n[3], 0, 1), from: v().copy(o.monkey.root.position) }; x.puller = id; } } else if (n[0] !== w.ripped) { w.ripped = n[0]; if (to === 'me' && n[2] === 1 && ok && open(id)) taken(a.copy(P.pos).sub(o.monkey.root.position), id); }
    }
    const w0 = view('me'); if (S.last && S.last[0] !== w0.rev) { w0.rev = S.last[0]; come(self, w0, v(S.last[2], 0, S.last[3]), S.last[4] || null); if (vr) { feel?.(0); feel?.(1); } } w0.gone = S.off > 0;
    for (const [id, o] of others) { const n = o.last?.hx, w = view(id); if (!o.monkey) continue; const good = Array.isArray(n) && Number.isInteger(n[0]) && num(n[2], 1.01) && num(n[3], 1.01) && !o.hidden && !o.stoker; w.gone = good && n[1] === 1; if (w.rev === null) { w.rev = good ? n[0] : 0; if (w.gone && !w.stump) { w.stump = plug(o.monkey); scene.add(w.stump); fuzz(w.stump, 14); } } else if (good && n[0] !== w.rev) { w.rev = n[0]; come(o, w, v(n[2], 0, n[3]), n[4] === net ? 'me' : typeof n[4] === 'string' && others.has(n[4]) ? n[4] : null); } }
    if (S.pull) { const u = S.pull, o = all.get(u.id); if (!whole(u.id, o) || punch.S.down || !ok || !may() || o.monkey.root.position.distanceTo(P.pos) > reach() + 1.4) S.pull = null; else if (!u.vr && (u.k += dt / (mods.round.on ? GRIP.tug : TUG)) >= 1) { S.pull = null; done(u.id, 1); } } if (vr && ok) { for (const h of vrHands) h.dt = dt; hands(vrHands, feel); }
    if (S.held && ((S.held.t += dt) > GROW - .3 || punch.S.down || !ok || !may())) toss(v(0, 1, 0)); if (S.pull) view(S.pull.id).pull = { k: S.pull.k, from: v().copy(P.pos) };
    if (X.monkey) view('dummy').gone = X.off > 0; const each = (id, o, own) => { const w = view(id); wear(o, w, dt, own); strain(id, o, w, dt, own); shade(w, o.monkey, dt); }; each('me', self, vr); if (X.monkey) each('dummy', X); for (const [id, o] of extras) { view(id).gone = o.off; each(id, o); } for (const [id, o] of others) if (o.monkey) each(id, o); for (const id of [...views.keys()]) if (id !== 'me' && id !== 'dummy' && !others.has(id) && !extras.has(id)) restore(id); takes();
    for (let i = loose.length - 1; i >= 0; i--) { // loose heads
      const p = loose[i]; p.t += dt; bob(p.end, dt); if (p.t > LIES) { lose(i); continue; } p.g.scale.setScalar(Math.max(.001, 1 - smoothstep(p.t, LIES - 1, LIES))); if (p.by != null) { let arm = null; if (p.by === 'me') { if (S.held) arm = me.arms[S.held.arm]; else if (p.t > .5) p.by = null; } else { const o = others.get(p.by), n = o?.last?.rp; if (Array.isArray(n) && n[2] === 1 && o.monkey) arm = o.monkey.arms[n[3] === 0 ? 0 : 1]; else { if (Array.isArray(n) && n[2] === 2 && n.length === 6 && [3, 4, 5].every(k => num(n[k], 13))) { p.v.set(n[3], n[4], n[5]); around(p.p); } p.by = null; } } if (arm) { p.p.lerp(grip(p.by, arm, b), 1 - Math.exp(-dt * 25)); p.v.set(0, 1, 0); p.still = false; if (Math.random() < dt * 5) cotton(p.end.getWorldPosition(a), v(rnd(.2), 0, rnd(.2)), rnd(.05, .03), { life: 5 }); continue; } }
      if (p.still) continue; const hard = fly(p, dt, p.r); if (hard > 1.2) { snd('land', p.p, Math.min(.35, hard * .08), 1.4); p.end.userData.wob = 1; p.w.multiplyScalar(.6); many(3, () => cotton(p.end.getWorldPosition(a), burst(v(), .7, 1.2), rnd(.07, .035), { life: 7 })); } if (p.p.y < p.floor + p.r + .01) p.w.multiplyScalar(Math.exp(-dt * 3)); const s = p.w.length(); if (s > .05) p.g.quaternion.premultiply(q.setFromAxisAngle(a.copy(p.w).divideScalar(s), s * dt));
    }
    bits(dt); S.hint = !may() ? '' : S.held ? 'Throw (T)' : S.pull ? 'Keep holding (T)' : nearest() ? 'Hold to pull (T)' : '';
  }

  // Made at once, so that the graphics card can get everything ready while the game loads
  const sample = m => { const k = cut(m), g = new T.Group(), end = plug(m), neck = makeNeck().g; for (const s of [m.mesh, ...m.shells.slice(1, 2)]) g.add(new T.Mesh(k.g, s.material)); g.add(end, neck); g.visible = false; scene.add(g); return () => { bin(end); g.removeFromParent(); }; };
  const api = { S, X, extras, set allow(f) { allowed = f; }, set(tug, far) { GRIP.tug = tug; GRIP.far = far; }, stay(on) { if (GRIP.stay === on) return; GRIP.stay = on; if (!on && S.off > 0) S.off = .01; }, views, loose, tufts, coils, use, release, hit, touches, update, middle, view, sample, targets: others => X.monkey?.root.visible ? new Map([...others, ['dummy', X]]) : others, share: () => S.last ? [S.last[0], S.off > 0 ? 1 : 0, ...S.last.slice(2)] : null, ripping: () => S.rip?.note ?? (S.pull && S.pull.id !== 'dummy' && !extras.has(S.pull.id) ? [S.ripRev, S.pull.id, 3, Math.round(S.pull.k * 50) / 50] : null) }; return api;
}
