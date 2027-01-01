import * as THREE from 'three';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function rng(seed) { // seeded, so the island is the same every visit
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v) * 2 - 1;
}
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 9, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 5) * .17;

// Low-poly model builder: a list of primitives becomes one vertex-coloured geometry (one draw call).
// part = [shape, [args], colour, [x,y,z], [rx,ry,rz], [sx,sy,sz]]
const SHAPES = { box: THREE.BoxGeometry, cone: THREE.ConeGeometry, cyl: THREE.CylinderGeometry, ico: THREE.IcosahedronGeometry, torus: THREE.TorusGeometry, oct: THREE.OctahedronGeometry, dode: THREE.DodecahedronGeometry };
export function model(parts, finer = 0) { // finer adds detail to leafy lumps for close-up copies
  const P = [], N = [], C = [], m = new THREE.Matrix4(), c = new THREE.Color();
  for (const part of parts) {
    if (part.isBufferGeometry) { const g = part.toNonIndexed(); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); C.push(...g.attributes.color.array); continue; }
    const [shape, args, col, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] = part;
    let g = new SHAPES[shape](...(finer && shape === 'ico' && args[1] ? [args[0], args[1] + finer] : args)); if (g.index) g = g.toNonIndexed();
    if (shape === 'ico' && args[1]) { // leafy lumps: push the surface around, then light it as one soft form
      const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + .11 * Math.sin(x * 5 + y * 3) * Math.cos(z * 5 - y * 4) + (finer ? .05 * Math.sin(x * 13 + z * 9) * Math.sin(y * 15 + x * 4) : 0); q.setXYZ(i, x * k, y * k, z * k); }
    }
    m.compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
    g.applyMatrix4(m); if (shape === 'oct' || shape === 'dode') g.computeVertexNormals(); c.set(col); // crystals and rocks keep hard facets, the rest stays round
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
export const FLASH = new THREE.MeshBasicMaterial({ color: 0xffffff });
