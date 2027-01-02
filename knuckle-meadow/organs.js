// The organs, as solid shapes. The operating table and every body in the meadow use the same ones.
import * as THREE from 'three';
import { sculpt, ell, cap, join, carve } from './gorilla.js?v=11';
const { sin, abs, max, sqrt } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);

/* at: where it sits in the body (in the body's full-size space), b: half its box, r: roughly how big a ball it is */
export const ORGANS = [
  { id: 'heart', name: 'heart', c: '#a81c22', r: .06, at: [-.014, -.375, -.038], f: (x, y, z) => join(join(join(ell(x, y, z, [0, -.008, 0], [.04, .049, .037]), ell(x, y, z, [.014, .026, .004], [.034, .027, .03]), .025), cap(x, y, z, [-.008, .03, 0], [-.02, .067, .004], .0125, .0115), .012), cap(x, y, z, [.01, .03, .006], [.018, .062, .008], .0105, .0095), .01), b: [.06, .075, .05] },
  { id: 'lungL', name: 'left lung', c: '#d98a8a', r: .08, at: [.066, -.365, .012], f: (x, y, z) => carve(ell(x, y, z, [0, 0, 0], [.044, .088, .05]), ell(x, y, z, [-.045, -.02, -.02], [.026, .05, .034]), .02), b: [.055, .1, .06] },
  { id: 'lungR', name: 'right lung', c: '#d98a8a', r: .08, at: [-.072, -.365, .016], f: (x, y, z) => carve(ell(x, y, z, [0, 0, 0], [.044, .088, .05]), ell(x, y, z, [.045, -.02, -.02], [.022, .045, .034]), .02), b: [.055, .1, .06] },
  { id: 'liver', name: 'liver', c: '#6e1a1c', r: .07, at: [.034, -.505, -.014], f: (x, y, z) => join(ell(x, y, z, [.02, 0, 0], [.055, .036, .05]), ell(x, y, z, [-.03, .008, 0], [.04, .022, .036]), .03), b: [.085, .05, .06] },
  { id: 'stomach', name: 'stomach', c: '#e0a08a', r: .06, at: [-.062, -.525, -.02], f: (x, y, z) => join(join(ell(x, y, z, [-.005, 0, 0], [.034, .044, .032]), ell(x, y, z, [.02, -.024, 0], [.03, .018, .022]), .02), cap(x, y, z, [.006, .03, 0], [.014, .062, .004], .0095), .012), b: [.055, .075, .045] },
  ...[1, -1].map(s => ({ id: s > 0 ? 'kidL' : 'kidR', name: 'kidney', c: '#7c2520', r: .045, at: [s * .088, -.585, .095], f: (x, y, z) => carve(ell(x, y, z, [0, 0, 0], [.026, .043, .022]), ell(x, y, z, [-s * .03, 0, 0], [.014, .016, .03]), .012), b: [.035, .052, .03] })),
  { id: 'guts', name: 'guts', c: '#cf7468', r: .1, at: [0, -.655, -.012], b: [.11, .08, .07] },
  { id: 'brain', name: 'brain', head: true, c: '#d99c93', r: .12, at: [0, .078, .05], b: [.15, .13, .15], f: (x, y, z) => { const fo = abs(sin(x * 44 + 2.2 * sin(y * 38) + 1.7 * sin(z * 31)) + sin(y * 47 + 2.1 * sin(z * 40))); return ell(x, y, z, [0, 0, 0], [.125, .108, .122]) + .0075 * max(0, 1 - fo * 1.5) + .012 * max(0, 1 - abs(x) / .009) * (y > -.02 ? 1 : 0); } }
];
/** Blotches, veins and fat, or what a sick one looks like. */
export function paintOrgan(m, c, sick) {
  const P = m.geometry.attributes.position, C = m.geometry.attributes.color, a = new THREE.Color(c), b = new THREE.Color(sick ? '#5d6a1e' : '#4a0a0d'), d = new THREE.Color(sick ? '#17180b' : '#f0b9a8'), o = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) * 90, y = P.getY(i) * 90, z = P.getZ(i) * 90, n = .5 + .5 * sin(x + 2 * sin(y * .7)) * sin(y * 1.1 + 2 * sin(z)), q = .5 + .5 * sin(x * 2.3 + y) * sin(z * 2.1 - y); o.copy(a).lerp(b, sick ? .45 + .5 * n : n * .4); if (q > (sick ? .68 : .9)) o.lerp(d, sick ? .85 : .35); C.setXYZ(i, o.r, o.g, o.b); } C.needsUpdate = true;
}
const made = {};
export function organGeo(i, lite, fresh) {
  const S = ORGANS[i], key = i + (lite ? 'l' : ''); if (!fresh && made[key]) return made[key]; let g;
  if (S.id === 'guts') { const pts = []; for (let k = 0; k < 64; k++) { const t = k / 63, row = t * 3.99, r = row | 0, u = row - r, x = (r % 2 ? 1 - u : u) * 2 - 1, y = .052 - r * .035; pts.push(V(x * .082 * sqrt(max(.1, 1 - (y / .09) ** 2)), y + .012 * sin(k * 1.3), -.012 + .016 * sin(k * 2.1))); } for (let k = 0; k < 40; k++) { const t = k / 39, row = t * 2.99, r = row | 0, u = row - r, x = (r % 2 ? 1 - u : u) * 2 - 1; pts.push(V(-x * .07, -.045 + r * .035 + .01 * sin(k * 1.7), .03 + .012 * sin(k * 2.3))); } g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), lite ? 150 : 260, .0195, lite ? 6 : 8); }
  else { g = sculpt(S.f, S.b.map(v => -v), S.b, (S.head ? 1.5 : 1) * (lite ? .0075 : .0058), () => [0, 0]); paintOrgan({ geometry: g }, S.c, false); if (S.head) { const P = g.attributes.position, C = g.attributes.color, o = new THREE.Color(), lo = new THREE.Color('#6b1420'), hi = new THREE.Color('#dca59b'); for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), e = Math.hypot(x / .125, y / .108, z / .122); o.copy(lo).lerp(hi, Math.min(1, max(0, (e - .925) / .065))); C.setXYZ(k, o.r, o.g, o.b); } } }
  if (!fresh) made[key] = g; return g;
}

/** Wet meat: blotches, fibres and bits of fat worked out from the position, so nothing needs a texture. */
export function meat(base, deep, fat, much) {
  const m = new THREE.MeshStandardMaterial({ color: base, roughness: .3 }); m.onBeforeCompile = s => {
    s.uniforms.uDeep = { value: new THREE.Color(deep) }; s.uniforms.uFat = { value: new THREE.Color(fat) }; s.uniforms.uMuch = { value: much }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMp; uniform vec3 uDeep, uFat; uniform float uMuch;
      float mh(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float mn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(mh(i), mh(i + vec3(1,0,0)), f.x), mix(mh(i + vec3(0,1,0)), mh(i + vec3(1,1,0)), f.x), f.y), mix(mix(mh(i + vec3(0,0,1)), mh(i + vec3(1,0,1)), f.x), mix(mh(i + vec3(0,1,1)), mh(i + vec3(1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float mA = mn(vMp * 55.) * .6 + mn(vMp * 130.) * .4, mF = mn(vec3(vMp.x * 420., vMp.y * 60., vMp.z * 420.)), mB = mn(vMp * 34. + 9.) * .65 + mn(vMp * 95.) * .35;
      diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, smoothstep(.35, .75, mA) * .75); diffuseColor.rgb *= .78 + .44 * mF; diffuseColor.rgb = mix(diffuseColor.rgb, uFat, smoothstep(uMuch, uMuch + .09, mB) * .8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.12, .42, mA);'); }; m.customProgramCacheKey = () => 'meat'; return m;
}
