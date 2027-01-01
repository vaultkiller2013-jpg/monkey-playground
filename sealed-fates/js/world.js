import * as THREE from 'three';
import { AGES } from './data.js';
import { G } from './state.js';
import { clamp, lerp, smooth, rng, noise, fbm, model, MAT } from './util.js';

export const SIZE = 540, N = 180, CELL = SIZE / N;
const H = new Float32Array((N + 1) * (N + 1)), Z = new Uint8Array(H.length);
export const altars = AGES.map((a, i) => a && { x: a.x, z: a.z, y: 0, i });

export function zoneAt(x, z) {
  const wx = x + noise(x / 30, z / 30) * 14, wz = z + noise(x / 30 + 40, z / 30) * 14; let b = 1, d = 1e9;
  for (let i = 1; i <= 7; i++) { const q = (wx - AGES[i].x) ** 2 + (wz - AGES[i].z) ** 2; if (q < d) { d = q; b = i; } }
  return b;
}
function rawHeight(x, z) {
  let w = 0, h = 0, amp = 0;
  for (let i = 1; i <= 7; i++) { const a = AGES[i], q = 1 / (((x - a.x) ** 2 + (z - a.z) ** 2) ** 1.6 + 400); w += q; h += a.h * q; amp += a.amp * q; }
  const edge = Math.hypot(x, z + 15) + noise(x / 45, z / 45) * 22, land = 1 - smooth(182, 232, edge);
  return lerp(-9, h / w + fbm(x / 46, z / 46) * amp / w, land);
}
function flatten(x, z, h) { // level ground for each boss arena
  for (let i = 1; i <= 7; i++) { const a = altars[i], d = Math.hypot(x - a.x, z - a.z); if (d < 30) h = lerp(a.y, h, smooth(17, 30, d)); }
  return h;
}
for (let i = 1; i <= 7; i++) altars[i].y = Math.max(2, rawHeight(altars[i].x, altars[i].z));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2; H[j * (N + 1) + i] = flatten(x, z, rawHeight(x, z)); Z[j * (N + 1) + i] = zoneAt(x, z); }

// Exact height of the drawn triangles, so nothing floats or sinks.
export function heightAt(x, z) {
  const u = clamp((x + SIZE / 2) / CELL, 0, N - .001), v = clamp((z + SIZE / 2) / CELL, 0, N - .001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * (N + 1) + i;
  const a = H[k], b = H[k + 1], c = H[k + N + 1], d = H[k + N + 2];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

const TREE = {
  oak: [['cyl', [.16, .26, 2.4, 8], 0x6b4a2f, [0, 1.2, 0]], ['ico', [1.35, 2], 0x4f8a35, [0, 3.1, 0]], ['ico', [.95, 1], 0x5f9c3e, [.8, 2.6, .3]], ['ico', [.85, 1], 0x447a30, [-.7, 2.7, -.4]]],
  amber: [['cyl', [.13, .2, 3.2, 8], 0xded2bd, [0, 1.6, 0]], ['ico', [1.15, 2], 0xe39a2d, [0, 3.9, 0], [0, 0, 0], [1, 1.3, 1]], ['ico', [.8, 1], 0xcf6f24, [.6, 3.1, .3]], ['ico', [.7, 1], 0xefb640, [-.6, 3.3, -.2]]],
  pine: [['cyl', [.14, .24, 1.6, 8], 0x5b3f2b, [0, .8, 0]], ['cone', [1.35, 2, 12], 0x3c5f38, [0, 2, 0]], ['cone', [1.05, 1.8, 12], 0x456b3e, [0, 3.1, 0]], ['cone', [.7, 1.5, 12], 0x507a47, [0, 4.1, 0]]],
  snowpine: [['cyl', [.14, .24, 1.6, 8], 0x54402f, [0, .8, 0]], ['cone', [1.35, 1.9, 12], 0x48695f, [0, 2, 0]], ['cone', [1.1, 1.6, 12], 0xe9f2f7, [0, 2.9, 0]], ['cone', [.7, 1.5, 12], 0xf7fbfd, [0, 4, 0]]],
  char: [['cyl', [.1, .28, 3.2, 8], 0x2a2423, [0, 1.6, 0], [0, 0, .08]], ['cyl', [.05, .1, 1.5, 8], 0x2a2423, [.5, 2.6, 0], [0, 0, -.9]], ['cyl', [.05, .1, 1.3, 8], 0x332a28, [-.5, 2.1, .1], [.2, 0, .9]], ['oct', [.13], 0xff6a2a, [.1, 1.3, .25]]],
  shroom: [['cyl', [.2, .34, 3, 8], 0xb9b3c9, [0, 1.5, 0]], ['cone', [1.8, 1, 12], 0x6a4d94, [0, 3.3, 0]], ['cyl', [1.5, 1.7, .15, 9], 0x58e0cf, [0, 2.8, 0]], ['ico', [.18, 0], 0x58e0cf, [.9, 3.4, .5]]],
  gold: [['cyl', [.15, .26, 2.8, 8], 0xf0e6d0, [0, 1.4, 0]], ['ico', [1.3, 2], 0xf3c94b, [0, 3.5, 0]], ['ico', [.9, 1], 0xffe08a, [.8, 3, .2]], ['ico', [.8, 1], 0xe0a935, [-.7, 3, -.3]]] };
let BUSH; const GEO = {
  rock: model([['dode', [.75, 0], 0x8b8b86, [0, .4, 0], [.3, .2, 0], [1.2, .9, 1]], ['dode', [.4, 0], 0x9b9a93, [.7, .2, .3]]]),
  ore: model([['dode', [.8, 0], 0x77736f, [0, .4, 0], [.2, .5, 0], [1.1, .9, 1]], ['oct', [.38], 0xffffff, [.25, 1, .1], [.2, 0, -.3], [.7, 1.6, .7]], ['oct', [.28], 0xffffff, [-.4, .85, .2], [0, .4, .5], [.7, 1.5, .7]], ['oct', [.25], 0xffffff, [0, .7, -.55], [-.6, 0, 0], [.7, 1.5, .7]]]),
  bush: model(BUSH = [['ico', [.55, 1], 0x3f7a3a, [0, .4, 0]], ['ico', [.4, 1], 0x4c8c44, [.4, .3, .2]], ...[[.3, .75, .3], [-.35, .6, .3], [0, .9, 0], [.5, .5, .5], [-.1, .5, .52], [.2, .6, -.45]].map(p => ['oct', [.09], 0xd8314a, p])]),
  reed: model([0, 1, 2, 3, 4, 5, 6].map(i => ['cone', [.05, 1 + (i % 3) * .2, 3], i % 2 ? 0xc8c06a : 0xa9ae58, [Math.cos(i) * .22, .5, Math.sin(i * 2) * .22], [Math.sin(i) * .25, 0, Math.cos(i * 3) * .25]])) };
for (const k in TREE) { GEO[k] = model(TREE[k]); GEO[k + '+'] = model(TREE[k], 2); } GEO['bush+'] = model(BUSH, 2);
export const KIND = { rock: { r: .8, hp: 5 }, ore: { r: .8, hp: 5 }, bush: { r: 0, hp: 1 }, reed: { r: 0, hp: 1 } };
for (const k in TREE) KIND[k] = { r: .3, hp: 5, tree: 1 };

export const nodes = [], root = new THREE.Group();
const inst = {}, dummy = new THREE.Object3D(), col = new THREE.Color();
{
  const R = rng(7341), far = (x, z, d) => altars.every(a => !a || Math.hypot(a.x - x, a.z - z) > d);
  const put = (type, x, z, tier) => { const y = heightAt(x, z); if (y < .7 || !far(x, z, 15) || Math.hypot(x - 12, z - 128) < 5) return; const k = KIND[type]; nodes.push({ type, x, y: y - .05, z, s: .8 + R() * .55, rot: R() * 6.3, tier, hp: k.hp, max: k.hp, r: k.r, dead: 0, shake: 0 }); };
  for (let n = 0; n < 5200; n++) {
    const x = (R() - .5) * 460, z = (R() - .5) * 460, t = zoneAt(x, z), q = R(), clump = noise(x / 22, z / 22);
    if (q < .55) { if (clump > -.25) put(AGES[t].tree, x, z, t); } else if (q < .68) put('rock', x, z, 1); else if (q < .78) put(t > 1 ? 'ore' : 'rock', x, z, t); else if (q < .87) put('bush', x, z, 1); else put('reed', x, z, 1);
  }
  for (const k in GEO) { const m = inst[k] = new THREE.InstancedMesh(GEO[k], MAT, 420); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = !/bush|reed/.test(k); root.add(m); }
}
export let near = []; let lx = 1e9, lz = 1e9; export const dirty = { v: true };
export function refresh(px, pz, force) { // only draw (and collide with) what is close
  if (!force && !dirty.v && Math.hypot(px - lx, pz - lz) < 5) return; lx = px; lz = pz; dirty.v = false;
  const D = G.vr ? 95 : 135, cnt = {}; near = [];
  for (const k in inst) cnt[k] = 0;
  for (const n of nodes) {
    if (n.dead) continue; const d = Math.hypot(n.x - px, n.z - pz); if (d > (n.r ? D : 45)) continue;
    if (d < 32) near.push(n); const ty = d < (G.vr ? 10 : 20) && inst[n.type + '+'] ? n.type + '+' : n.type, i = cnt[ty]; if (i >= 420) continue; cnt[ty]++; n.slot = i; n.im = inst[ty];
    dummy.position.set(n.x, n.y, n.z); dummy.rotation.set(0, n.rot, 0); dummy.scale.setScalar(n.s); dummy.updateMatrix(); n.im.setMatrixAt(i, dummy.matrix);
    if (n.type === 'ore') inst.ore.setColorAt(i, col.set(AGES[n.tier].tint));
  }
  for (const k in inst) { inst[k].count = cnt[k]; inst[k].instanceMatrix.needsUpdate = true; if (inst[k].instanceColor) inst[k].instanceColor.needsUpdate = true; }
  grassAt(px, pz);
}
export function shakeNodes() { for (const n of near) if (n.shake > 0 && !n.dead) { n.shake = Math.max(0, n.shake - .06); dummy.position.set(n.x, n.y, n.z); dummy.rotation.set(Math.sin(G.t * 45) * n.shake * .09, n.rot, 0); dummy.scale.setScalar(n.s); dummy.updateMatrix(); n.im.setMatrixAt(n.slot, dummy.matrix); n.im.instanceMatrix.needsUpdate = true; } }
export function regrow() { for (const n of nodes) if (n.dead && G.t > n.dead && Math.hypot(n.x - lx, n.z - lz) > 14 && !G.builds.some(b => Math.hypot(b.x - n.x, b.z - n.z) < 3.5)) { n.dead = 0; n.hp = n.max; dirty.v = true; } }

// Terrain, in chunks the camera can cull
{
  const C = 36, mat = MAT; const c = new THREE.Color(), c2 = new THREE.Color();
  for (let cj = 0; cj < N; cj += C) for (let ci = 0; ci < N; ci += C) {
    const P = [], K = [], I = []; let top = -99;
    for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) {
      const k = (cj + j) * (N + 1) + ci + i, x = (ci + i) * CELL - SIZE / 2, z = (cj + j) * CELL - SIZE / 2, h = H[k]; top = Math.max(top, h); P.push(x, h, z);
      c.set(AGES[Z[k]].ground); c.multiplyScalar(.9 + noise(x / 7, z / 7) * .13);
      const s = Math.abs(heightAt(x + 2, z) - heightAt(x - 2, z)) + Math.abs(heightAt(x, z + 2) - heightAt(x, z - 2)); c.lerp(c2.set(Z[k] === 4 ? 0x9aa9b5 : 0x77695a), smooth(3, 5.5, s));
      if (h < 1.5) c.lerp(c2.set(0xdccb97), smooth(1.5, .7, h) || (h < .7 ? 1 : 0)); K.push(c.r, c.g, c.b);
    }
    if (top < -4) continue;
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i, b = a + 1, d = a + C + 1, e = d + 1; I.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; root.add(m);
  }
}
const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x2f8a96, transparent: true, opacity: .82 })); root.add(water);

const GN = 1300, grass = new THREE.InstancedMesh(model([['cone', [.035, .42, 3], 0xffffff, [0, .2, 0]], ['cone', [.03, .34, 3], 0xe0e0e0, [.09, .16, .04], [0, 0, -.25]], ['cone', [.03, .3, 3], 0xf0f0f0, [-.08, .15, .03], [.2, 0, .25]]]), MAT, GN); grass.frustumCulled = false; root.add(grass);
const gr = rng(99), gp = Array.from({ length: GN }, () => [gr() * 44, gr() * 44, .7 + gr() * .9, gr() * 6]);
function grassAt(px, pz) { // a fixed pattern that tiles with the player, so tufts never pop sideways
  const max = G.vr ? 650 : GN; let n = 0;
  for (let i = 0; i < max; i++) { const [a, b, s, r] = gp[i], x = a + Math.round((px - a) / 44) * 44, z = b + Math.round((pz - b) / 44) * 44, y = heightAt(x, z), t = zoneAt(x, z); if (y < 1.3 || t === 5 && i % 3) continue; dummy.position.set(x, y - .03, z); dummy.rotation.set(0, r, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); grass.setMatrixAt(n, dummy.matrix); grass.setColorAt(n++, col.set(AGES[t].ground).multiplyScalar(1.18)); }
  grass.count = n; grass.instanceMatrix.needsUpdate = true; if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
}

// Altars: a ring of standing stones around a wax-red seal
export const altarSeals = [];
for (let i = 1; i <= 7; i++) {
  const a = altars[i], parts = [['cyl', [2.1, 2.5, .5, 9], 0x6d6a66, [0, .2, 0]], ['cyl', [1.3, 1.5, .5, 9], 0x85817b, [0, .6, 0]]];
  for (let k = 0; k < 7; k++) { const q = k / 7 * 6.283; parts.push(['box', [1, 3.4, .6], k % 2 ? 0x77736e : 0x67635f, [Math.cos(q) * 13, 1.5, Math.sin(q) * 13], [0, -q + 1.57, (k % 3 - 1) * .07]]); }
  const m = new THREE.Mesh(model(parts), MAT); m.position.set(a.x, a.y, a.z); m.castShadow = m.receiveShadow = true; root.add(m);
  const s = new THREE.Mesh(model([['cyl', [.75, .75, .18, 14], 0xffffff], ['torus', [.78, .12, 5, 14], 0xdddddd, [0, 0, 0], [1.57, 0, 0]], ['oct', [.3], 0xffffff, [0, .12, 0], [0, 0, 0], [1, .5, 1]]]), new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xc8321f, emissive: 0x7a1408 })); s.position.set(a.x, a.y + 2, a.z); root.add(s); altarSeals[i] = s;
}
const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 90, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: .28, depthWrite: false, fog: false, side: THREE.DoubleSide })); root.add(beam);

// Sky, sun, and the seven seals hanging in the north
export const sun = new THREE.DirectionalLight(0xffffff, 2.4), hemi = new THREE.HemisphereLight(0xcfe4ff, 0x6b5f45, 1.1), fog = new THREE.Fog(0x9fc4d8, 30, 150);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
const skyU = { top: { value: new THREE.Color() }, low: { value: fog.color }, sd: { value: new THREE.Vector3() }, night: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,low,sd;uniform float night;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
  void main(){vec3 n=normalize(d);vec3 c=mix(low,top,smoothstep(0.,.55,n.y));float s=max(dot(n,sd),0.);c+=vec3(1.,.75,.45)*(pow(s,350.)*2.+pow(s,8.)*.22)*(1.-night);float m=max(dot(n,-sd),0.);c+=vec3(.8,.88,1.)*smoothstep(.9985,.9989,m)*night;vec3 g=floor(n*130.);c+=step(.9975,h(g))*night*smoothstep(.02,.3,n.y)*.8;gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` })); sky.renderOrder = -2; sky.frustumCulled = false;
const ring = new THREE.Group(), stones = []; { const g = model([['cyl', [9, 9, 3, 12], 0xffffff, [0, 0, 0], [1.57, 0, 0]], ['oct', [5], 0xffffff, [0, 0, 1.5], [0, 0, 0], [1, 1, .5]]]); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffffff, fog: false, transparent: true, opacity: .9 })); const q = Math.PI / 2 - i / 7 * 6.283; m.position.set(Math.cos(q) * 52, Math.sin(q) * 52, 0); ring.add(m); stones.push(m); } const t = new THREE.Mesh(new THREE.TorusGeometry(52, 1, 5, 56), new THREE.MeshBasicMaterial({ color: 0xf3e6d2, fog: false, transparent: true, opacity: .5 })); ring.add(t); ring.renderOrder = -1; }
export const skyRoot = new THREE.Group(); skyRoot.add(sky, ring); ring.position.set(0, 165, -315); ring.lookAt(0, 0, 0);
const day = { top: new THREE.Color(0x3f86c4), low: new THREE.Color(0xb4d6e0) }, dusk = { top: new THREE.Color(0x574a86), low: new THREE.Color(0xf09a68) }, ngt = { top: new THREE.Color(0x0a1230), low: new THREE.Color(0x22304f) };
export function updateSky(pos) {
  const a = (G.time - .25) * 6.283, el = Math.sin(a), n = G.night = 1 - smooth(-.12, .16, el), du = clamp(1 - Math.abs(el) / .3, 0, 1) * .75;
  skyU.sd.value.set(Math.cos(a), el, .35).normalize(); skyU.night.value = n;
  skyU.top.value.copy(day.top).lerp(ngt.top, n).lerp(dusk.top, du * .7); fog.color.copy(day.low).lerp(ngt.low, n).lerp(dusk.low, du * (1 - n * .6));
  const z = zoneAt(pos.x, pos.z); if (z === 5) fog.color.lerp(col.set(0x6a4038), .45 * (1 - n * .6)); if (z === 6) fog.color.lerp(col.set(0x4a7a78), .4 * (1 - n * .6));
  fog.far = G.vr ? 105 : 150; fog.near = lerp(45, 14, n);
  const L = sun.position.copy(skyU.sd.value); if (el < 0) L.negate(); L.y = Math.max(L.y, .25); L.multiplyScalar(80).add(pos); sun.target.position.copy(pos);
  sun.intensity = lerp(2.5, .75, n) * (1 - du * .3); sun.color.set(0xfff2dc).lerp(col.set(0x9db8ff), n).lerp(col.set(0xffa070), du * .6); hemi.intensity = lerp(1.35, .75, n);
  skyRoot.position.copy(pos); const age = G.life?.age || 1, done = G.life?.won ? 7 : age - 1;
  stones.forEach((m, i) => { m.material.color.set(i < done ? 0xffc44d : i === done ? 0xe2402a : 0x8d8a92); m.scale.setScalar(i === done ? 1 + Math.sin(G.t * 2) * .08 : 1); });
  for (let i = 1; i <= 7; i++) { const s = altarSeals[i]; s.visible = i > done; s.rotation.y = G.t * .5; s.position.y = altars[i].y + 2 + Math.sin(G.t + i) * .12; }
  const t = altars[Math.min(age, 7)]; beam.visible = !G.life?.won; beam.position.set(t.x, t.y + 46, t.z); water.position.y = Math.sin(G.t * .5) * .06;
}
