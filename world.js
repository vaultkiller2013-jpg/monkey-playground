// The jungle clearing: ground, trees, stumps, rocks and grass, plus the shapes the player can touch.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 7; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const n2 = (x, z) => Math.sin(x * .9 + Math.sin(z * 1.3) * 1.2) * Math.sin(z * .8 + Math.sin(x * 1.1));
import { computerBoxes } from './computer.js';
import { inFacility } from './facility-plan.js';
import { radioBox } from './radio.js';
export const EDGE = 30;
const flat = (x, z) => { const dx = Math.max(0, Math.abs(x) - 9.3), dz = Math.max(0, 20.6 - z, z - 36.3); return T.MathUtils.smoothstep(Math.hypot(dx, dz), 1.2, 7); }; // 0 at the facility, 1 out in the jungle
export const ground = (x, z) => {
  const r = Math.hypot(x, z);
  return flat(x, z) * wild(x, z, r);
};
const wild = (x, z, r) => {
  return n2(x * .22, z * .22) * .55 * T.MathUtils.smoothstep(r, 3, 14) + T.MathUtils.smoothstep(r, 28, 52) * 4.2 + T.MathUtils.smoothstep(r, 26, 60) * n2(x * .1, z * .1) * 1.6;
};
const paint = (g, f) => {
  g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), k = new T.Color();
  for (let i = 0; i < p.count; i++) { f(k, p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); k.toArray(c, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
};
const weld = g => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-3); };
const rough = (g, amt, f) => { g = weld(g); // push points about without opening seams
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amt * (Math.sin(x * f + y * 2.1) * Math.cos(z * f + y * 1.3) + .5 * Math.sin((x + z) * f * 2.3)); p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals(); return g;
};

// Players stay in the clearing or inside the facility.
export const bound = p => { const r = Math.hypot(p.x, p.z); if (r > EDGE && !(p.z > 22 && inFacility(p.x, p.z, .5))) { p.x *= EDGE / r; p.z *= EDGE / r; } };
// Boxes: walls, ceiling and furniture. Pushes a ball at p out of them and returns the way it was pushed, or null.
const near = new T.Vector3(), away = new T.Vector3();
export function pushOut(boxes, p, r, vel) {
  let hit = false;
  for (const b of boxes) {
    if (p.x < b.x0 - r || p.x > b.x1 + r || p.y < b.y0 - r || p.y > b.y1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
    near.set(T.MathUtils.clamp(p.x, b.x0, b.x1), T.MathUtils.clamp(p.y, b.y0, b.y1), T.MathUtils.clamp(p.z, b.z0, b.z1)); away.copy(p).sub(near); let d = away.length(); if (d >= r) continue;
    if (d < 1e-6) { const s = [[p.x - b.x0, -1, 0, 0], [b.x1 - p.x, 1, 0, 0], [p.y - b.y0, 0, -1, 0], [b.y1 - p.y, 0, 1, 0], [p.z - b.z0, 0, 0, -1], [b.z1 - p.z, 0, 0, 1]].sort((m, n) => m[0] - n[0])[0]; away.set(s[1], s[2], s[3]); p.addScaledVector(away, s[0] + r); } else { away.divideScalar(d); p.addScaledVector(away, r - d); }
    if (vel) { const n = vel.dot(away); if (n < 0) vel.addScaledVector(away, -n); } hit = true;
  } return hit;
}
// The first box between two points, grown by m on every side: { t, axis, face, side }.
export function between(boxes, a, b, m) {
  let best = null; for (const o of boxes) {
    let t0 = 0, t1 = 1, axis = '', side = 0, miss = false;
    for (const k of ['x', 'y', 'z']) { const lo = o[k + '0'] - m, hi = o[k + '1'] + m, d = b[k] - a[k]; if (Math.abs(d) < 1e-7) { if (a[k] < lo || a[k] > hi) { miss = true; break; } continue; } let u = (lo - a[k]) / d, w = (hi - a[k]) / d, s = -1; if (u > w) { [u, w] = [w, u]; s = 1; } if (u > t0) { t0 = u; axis = k; side = s; } t1 = Math.min(t1, w); if (t0 > t1) { miss = true; break; } }
    if (!miss && axis && (!best || t0 < best.t)) best = { t: t0, axis, side, face: side < 0 ? o[axis + '0'] - m : o[axis + '1'] + m };
  } return best;
}

export function buildWorld(scene, facility) {
  const colliders = [], canopies = [], solid = [], leaves = [], leafAt = [];
  const at = (g, x, y, z, ry = 0) => g.applyMatrix4(new T.Matrix4().makeRotationY(ry).setPosition(x, y, z));
  // ground
  const gg = new T.PlaneGeometry(240, 240, 220, 220).rotateX(-Math.PI / 2), gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); gp.setY(i, ground(x, z) - (inFacility(x, z) ? .12 : 0)); }
  gg.computeVertexNormals(); const gc = new Float32Array(gp.count * 3), k = new T.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), t = .5 + .5 * n2(x * .5 + 3, z * .5), path = 1 - T.MathUtils.smoothstep(Math.abs(Math.hypot(x, z) - 9 - n2(x * .3, z * .3) * 1.5), .5, 1.5), way = (1 - T.MathUtils.smoothstep(Math.abs(x + 1 + Math.sin(z * .5) * .35), .9, 1.9)) * T.MathUtils.smoothstep(z, 8, 10) * (z < 24 ? 1 : 0);
    k.setRGB(.07 + .07 * t, .19 + .09 * t, .025).lerp(new T.Color(.27, .16, .075), Math.max(path, way) * .85); k.toArray(gc, i * 3);
  }
  gg.setAttribute('color', new T.BufferAttribute(gc, 3));
  const soil = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  soil.onBeforeCompile = s => { // fine speckle so the ground never looks flat up close
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vG;float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float fade=exp(-length(vViewPosition)*.07);diffuseColor.rgb*=.72+.3*vn(vG*2.3)+fade*(.5*vn(vG*vec2(26.,19.))+.4*vn(vG*71.)-.45)+.13;`);
  };
  const gm = new T.Mesh(gg, soil); gm.receiveShadow = true; gm.name = 'ground'; scene.add(gm);

  const bark = (k, x, y, z) => { const t = .5 + .5 * Math.sin(Math.atan2(z, x) * 14 + Math.sin(y * 3) * 1.5); k.setRGB(.20 + .13 * t, .11 + .08 * t, .055 + .04 * t); if (y < .5) k.lerp(new T.Color(.08, .2, .04), (.5 - y) * .8); };
  const trunk = (r, h) => rough(new T.CylinderGeometry(r * .94, r, h, 22, Math.ceil(h * 2.5)).translate(0, h / 2, 0), .04, 5);
  const roots = r => { const out = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + R(-.2, .2); out.push(paint(new T.ConeGeometry(r * .42, r * 1.7, 7).rotateZ(1.15).translate(r * .95, .06, 0).rotateY(a), bark)); } return out; };
  const leafy = (r, x, y, z, hue) => { const g = weld(new T.IcosahedronGeometry(r, 4)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), q = 1 + .13 * Math.sin(a * 5 / r) * Math.sin(b * 5 / r + 1) * Math.sin(c * 5 / r + 2) + .06 * Math.sin(a * 13 / r + b * 9 / r); p.setXYZ(i, a * q, b * q * .72, c * q); } g.computeVertexNormals();
    const far = Math.hypot(x, z) > 31, N = far ? 70 : 230, nn = g.attributes.normal; // loose leaves over the surface
    for (let i = 0; i < N; i++) { const j = Math.floor(R(0, p.count)); leafAt.push([x + p.getX(j) * 1.01, y + p.getY(j) * 1.01, z + p.getZ(j) * 1.01, nn.getX(j), nn.getY(j), nn.getZ(j), hue, far ? 1.9 : 1]); }
    return at(paint(g, (k, X, Y, Z, ny) => { const t = .5 + .5 * ny, m = .75 + .5 * Math.sin(X * 9) * Math.sin(Y * 11) * Math.sin(Z * 9 + 1); k.setRGB((.035 + .09 * t) * hue * m, (.10 + .19 * t) * m, .02 + .02 * t); }), x, y, z); };
  const tree = (x, z, r, h) => {
    const y = ground(x, z) - .1; const parts = [paint(trunk(r, h + 1), bark), ...roots(r)];
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(0, 1); parts.push(paint(new T.CylinderGeometry(.06, .16, 2, 8).translate(0, 1, 0).rotateZ(-1).rotateY(a).translate(0, h - .4, 0), bark)); }
    parts.forEach(g => solid.push(at(g, x, y, z)));
    const c = R(2.1, 2.7), hue = R(.8, 1.5); leaves.push(leafy(c, x, y + h + 1.5, z, hue));
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + R(); leaves.push(leafy(R(1.2, 1.8), x + Math.cos(a) * c * .85, y + h + R(.7, 1.6), z + Math.sin(a) * c * .85, hue)); }
    colliders.push({ x, z, r, top: 1e3, climbTo: y + h - 2.2 }); canopies.push({ x, y: y + h + 1.1, z, r: c * 1.75, ry: 1.75 });
  };
  const stump = (x, z, r, h) => {
    const y = ground(x, z) - .1; [paint(trunk(r, h + .1), bark), ...roots(r)].forEach(g => solid.push(at(g, x, y, z)));
    solid.push(at(paint(new T.CylinderGeometry(r * .97, r * .97, .06, 26, 1).translate(0, h + .1, 0), (k, a, b, c) => { const t = .5 + .5 * Math.sin(Math.hypot(a, c) * 60); k.setRGB(.62 + .1 * t, .42 + .1 * t, .22 + .06 * t); }), x, y, z));
    colliders.push({ x, z, r, wood: true, top: y + h + .13, climbTo: h > 1.5 ? 1e3 : 0 });
  };
  const rock = (x, z, r, h) => {
    const y = ground(x, z) - .12, g = weld(new T.CylinderGeometry(r * .9, r * 1.02, h, 30, 7).translate(0, h / 2, 0)), gp = g.attributes.position, ph = R(0, 9);
    for (let i = 0; i < gp.count; i++) { const X = gp.getX(i), Y = gp.getY(i), Z = gp.getZ(i), a = Math.atan2(Z, X), ed = Math.max(0, Y / h - .72) / .28, q = 1 + .06 * Math.sin(a * 3 + ph) + .05 * Math.sin(a * 5 + Y * 3 + ph) + .03 * Math.sin(a * 11 - Y * 7) - .10 * ed * ed; gp.setXYZ(i, X * q, Y + (ed ? 0 : .04 * Math.sin(a * 4 + ph)), Z * q); } g.computeVertexNormals();
    const p = paint(g, (k, a, b, c, ny) => { const t = .5 + .5 * n2(a * 5, c * 5 + b * 4); const s = .5 + .5 * Math.sin(b * 16 + a * 3 + Math.sin(c * 5)); k.setRGB(.14 + .07 * t + .04 * s, .15 + .07 * t + .04 * s, .15 + .07 * t + .035 * s); if (ny > .6) k.lerp(new T.Color(.09, .22, .04), .35 + .5 * t); });
    solid.push(at(p, x, y, z, R(0, 6))); colliders.push({ x, z, r: r * .96, top: y + h, climbTo: h > 1.5 ? 1e3 : 0 });
  };
  colliders.push(...facility.posts); const boxes = [...facility.boxes, ...computerBoxes, radioBox];
  tree(-4.6, -5.6, .42, 4.6); tree(5.4, -7.4, .5, 5.6); tree(8.6, 3.2, .45, 5); tree(-8.4, 4.6, .5, 5.2); tree(1.5, 11, .46, 5.4); tree(-13, -8, .55, 6); tree(14, -11, .5, 5.8); tree(-3, -15, .5, 6.2);
  stump(2.6, -3.6, .55, .6); stump(3.9, -5, .6, 1.25); stump(1.2, -7.6, .7, 3.1); stump(-1.6, -9.4, .75, 4.4); stump(-6.4, -.6, .6, .8); stump(6, 8, .7, 2.4);
  rock(-2.7, 4.2, .85, .7); rock(-4.4, 5.8, 1.1, 1.35); rock(11.5, -2.8, 1.5, 1.2); rock(13.2, -6, 1.3, 2.4); rock(-10.6, -2, 1.2, 1); rock(4.6, 13, 1.4, 1.5);
  for (let i = 0; i < 110; i++) { const a = i * 2.39996, r = 33.5 + i * .33 + R(-1, 1), x = Math.cos(a) * r, z = Math.sin(a) * r, y = ground(x, z) - .3, h = R(5, 9); if (Math.abs(x) < 14.5 && z > 17 && z < 42) continue; solid.push(at(paint(trunk(R(.35, .6), h), bark), x, y, z)); const hue = R(.7, 1.4); leaves.push(leafy(R(2.8, 4), x, y + h, z, hue), leafy(R(2, 3), x + R(-2, 2), y + h - R(.8, 2), z + R(-2, 2), hue)); }
  const mesh = (list, mat) => { const m = new T.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  mesh(solid, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); mesh(leaves, new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));

  { // canopy leaves
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, .07, .11, .02, 0, .26, -.03, 0, 0, 0, 0, .26, -.03, -.07, .11, .02], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .7 }), leafAt.length), M = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), n = new T.Vector3(), c = new T.Color();
    leafAt.forEach(([x, y, z, a, b, d, hue, big], i) => { n.set(a + R(-.5, .5), b + R(-.4, .4), d + R(-.5, .5)).normalize(); q.setFromUnitVectors(Z, n).multiply(q2.setFromAxisAngle(Z, R(0, 6.283))); const s = R(.8, 1.7) * big; M.compose(new T.Vector3(x, y, z), q, new T.Vector3(s, s, s)); m.setMatrixAt(i, M); const t = R(.7, 1.25); m.setColorAt(i, c.setRGB(.13 * hue * t, .33 * t, .04)); });
    m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
  // grass, ferns and flowers, swaying
  const time = { value: 0 }, sway = m => { m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 ip=instanceMatrix[3].xyz; transformed.x+=sin(uT*1.7+ip.x*.8+ip.z*.5)*.18*position.y*position.y*2.; transformed.z+=cos(uT*1.3+ip.z*.9)*.1*position.y*position.y*2.;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; // light both sides of a blade alike
    return m; };
  const tuft = (blades, w, h, lean) => { const P = [], N = [], C = []; for (let i = 0; i < blades; i++) { const a = i / blades * 6.283 + R(-.4, .4), c = Math.cos(a), s = Math.sin(a), hh = h * R(.7, 1.1), ox = c * .05, oz = s * .05, q = (t, e) => { const ww = w * (1 - t) * e, o = lean * t * t; P.push(ox + c * o - s * ww, hh * t, oz + s * o + c * ww); N.push(0, 1, 0); const b = .5 + .7 * t; C.push(b, b, b); }; q(0, -1); q(0, 1); q(.55, 1); q(0, -1); q(.55, 1); q(.55, -1); q(.55, -1); q(.55, 1); q(1, 0); } const g = new T.BufferGeometry(); [['position', P], ['normal', N], ['color', C]].forEach(([n, a]) => g.setAttribute(n, new T.Float32BufferAttribute(a, 3))); return g; };
  const scatter = (geo, count, hue, s0, s1, dMax, room = .14) => { // room: how far to stay from trunks, rocks and walls
    const m = new T.InstancedMesh(geo, sway(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 1 })), count), M = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(); let i = 0;
    while (i < count) { const a = R(0, 6.283), r = Math.sqrt(R()) * dMax, x = Math.cos(a) * r, z = Math.sin(a) * r, path = Math.abs(r - 9 - n2(x * .3, z * .3) * 1.5); if (path < 1.1 || inFacility(x, z, room + .1) || z > 9 && Math.abs(x + 1 + Math.sin(z * .5) * .35) < 1.3 || colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r + room)) continue; const s = R(s0, s1); M.compose(new T.Vector3(x, ground(x, z) - .02, z), q.setFromAxisAngle(new T.Vector3(0, 1, 0), R(0, 6)), new T.Vector3(s, s * R(.8, 1.2), s)); m.setMatrixAt(i, M); hue(c); m.setColorAt(i++, c); }
    m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
  };
  const grass = scatter(tuft(7, .011, .2, .1), 26000, c => c.setRGB(R(.09, .2), R(.27, .42), R(.02, .06)), .55, 1.25, 31);
  scatter(tuft(9, .05, .5, .5), 170, c => c.setRGB(R(.05, .1), R(.22, .34), R(.04, .08)), .7, 1.4, 31, .7);
  scatter(tuft(7, .035, .13, .13), 260, c => c.setHex([0xffd21f, 0xff6a4d, 0xffffff, 0xd66bff][Math.floor(R(0, 4))]), .6, 1.1, 27, .25);
  // sky
  const sky = new T.Mesh(new T.SphereGeometry(180, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.80,.93,.93),vec3(.23,.58,.86),pow(h,.55));float s=max(dot(n,normalize(vec3(.55,.75,.35))),0.);c+=vec3(1.,.85,.5)*(pow(s,350.)*1.5+pow(s,9.)*.2);
    vec2 p=n.xz/(n.y+.25)*2.2;float f=sin(p.x*1.7+sin(p.y*2.1))*sin(p.y*1.9+sin(p.x*1.3))+.4*sin(p.x*5.+p.y*3.)*sin(p.y*6.-p.x);c=mix(c,vec3(1.),smoothstep(.35,1.,f)*.75*smoothstep(.05,.3,n.y));gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }` })); scene.add(sky);
  return { colliders, canopies, boxes, facility, grass, time, sky };
}
