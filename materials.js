// What things are made of. One small picture (textures/surfaces.webp, drawn by source/make-surfaces.py) holds sixteen grey surfaces, from wood grain to knitted wool.
// Every part of a shape remembers its own surface, so a whole level still is a few draw calls, and a pixel looks up one spot in one texture, as it did before.
// The colors come from the shape itself. The surface makes them lighter and darker, and says how much it shines.
//   as(K.wood, color)            a color function for Pile (hollow.js) that knows what it is made of
//   mark(geometry, K.cloth)      says the same for a shape of its own
//   surfaced(material, options)  lets an ordinary material draw it
import * as T from 'three';
import { LITE, HEADSET } from './device.js';

export const K = { soil: 0, wood: 1, paint: 2, steel: 3, cloth: 4, plaster: 5, plastic: 6, stone: 7, bark: 8, leaf: 9, road: 10, wrap: 11, litter: 12, snow: 13, knit: 14, straw: 15 };
const N = 16, SIZE = 512;
// How often each one repeats in a metre, along the grain and across it, and how much it shines
const FIT = [[.35, .35, 0], [.5, 1.4, .1], [.6, .6, .4], [.6, 1, .8], [1.6, 1.6, 0], [.4, .4, 0], [2, 2, .5], [.45, .45, 0], [.45, .9, 0], [1.1, 1.1, 0], [.8, .8, .12], [1.6, 1.6, .7], [.5, .5, 0], [.3, .3, .1], [2.3, 2.3, 0], [.9, .9, 0]];
const GROUND = new Set([K.soil, K.litter, K.snow, K.road]); // these go on from one piece to the next, so they are never moved about

export const as = (kind, fn) => { fn.kind = kind; return fn; };

// Without the picture everything still works: it is plain, as if it had no surface
async function load() {
  const flat = () => new T.DataArrayTexture(new Uint8Array(N).fill(128), 1, 1, N);
  let tex; try {
    const img = new Image(); img.src = `./textures/surfaces.webp?v=${window.VERSION ?? 0}`; await Promise.race([img.decode(), new Promise((_, no) => setTimeout(() => no(new Error('too slow')), 15000))]);
    const c = document.createElement('canvas'); c.width = SIZE * 4; c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(SIZE * SIZE * N);
    for (let row = 0; row < 4; row++) { g.drawImage(img, 0, -row * SIZE); const d = g.getImageData(0, 0, SIZE * 4, SIZE).data; for (let y = 0; y < SIZE; y++) for (let k = 0; k < 4; k++) { let at = (y * SIZE * 4 + k * SIZE) * 4, to = ((row * 4 + k) * SIZE + SIZE - 1 - y) * SIZE; for (let x = 0; x < SIZE; x++, at += 4) out[to++] = d[at]; } }
    tex = new T.DataArrayTexture(out, SIZE, SIZE, N); tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; tex.magFilter = T.LinearFilter; tex.anisotropy = LITE || HEADSET.test(navigator.userAgent) ? 1 : 4; // sharper at a slant, but not on a headset, where it costs time
  } catch (e) { console.warn('No surfaces:', e); tex = flat(); }
  tex.format = T.RedFormat; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true; return tex;
}
export const uSurf = { value: await load() };

// ---- for shaders. SURF.vert and SURF.frag go to the top, SURF.move into the vertex shader's main
const f = x => x.toFixed(3);
export const SURF = {
  vert: '\nattribute vec4 surf;varying highp vec3 vKp;varying vec4 vKs;',
  move: '\nvKp=position;vKs=surf;',
  frag: `\nuniform highp sampler2DArray uSurf;varying highp vec3 vKp;varying vec4 vKs;
    const vec3 FIT[${N}]=vec3[${N}](${FIT.map(a => `vec3(${a.map(f)})`)});
    // a gleam: brightest where you look straight at a surface that carries your lamp's light back, and along its edges
    float GLEAM(vec3 eye,vec3 n){float c=clamp(dot(normalize(eye),n),0.,1.),e=1.-c,b=c*c;b*=b;b*=b;return 1.1*b*b+1.4*e*e*e;}
    // how light the surface is here, about .5 on average. as: another surface than its own, or -1. shine: how much it shines
    float surfOf(int as,float size,out float shine){int c=int(vKs.x+.5),k=as<0?c:as,way=int(vKs.y+.5);vec3 n=abs(cross(dFdx(vKp),dFdy(vKp)))*vec3(1.03,1.06,1.),fit=FIT[k];vec2 g=n.y>n.x&&n.y>n.z?vec2(vKp.x,vKp.z):n.x>n.z?vec2(vKp.z,vKp.y):vKp.xy;
      if(n.y>n.x&&n.y>n.z?way==2:way==1)g=g.yx;shine=fit.z;return texture(uSurf,vec3(g*fit.xy*size+vKs.zw*(1./256.),float(k))).r;}`,
};

// The four numbers a corner carries: the surface, which way the grain runs (0 x, 1 y, 2 z), and where on the picture this piece begins
export function pack(kind, x, y, z, at) { const way = x >= y && x >= z ? 0 : y >= z ? 1 : 2, h = GROUND.has(kind) ? 0 : Math.abs(Math.sin(at * 12.9898) * 43758.5453) % 1 * 65535 | 0; return (kind | way << 8 | (h & 255) << 16 | (h >> 8) << 24) >>> 0; }
export const packed = (list, spare = 0) => new T.BufferAttribute(new Uint8Array(Uint32Array.from(list, k => (k & 255) === 255 ? (k & 0xffffff00 | spare) >>> 0 : k).buffer), 4);
export function mark(g, kind) {
  g.computeBoundingBox(); const b = g.boundingBox, n = g.attributes.position.count; g.setAttribute('surf', packed(new Uint32Array(n).fill(pack(kind, b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, b.min.x + b.min.y * 3.1 + b.min.z * 7.7)))); return g;
}

// For an ordinary material. kind: for a shape that says nothing itself. size: how many times finer, for something that is drawn smaller or larger than it is. much: how strong
// These are numbers for the graphics card and not words in the shader, so that all of them share one shader and the game does not start any slower
export function surfaced(m, { kind = -1, size = 1, much = 1 } = {}) {
  const own = Object.hasOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : null, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null, how = { value: new T.Vector3(kind, size, 1.2 * much) };
  m.onBeforeCompile = function (s, r) {
    own?.call(this, s, r); s.uniforms.uSurf = uSurf; s.uniforms.uHow = how;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + SURF.vert).replace('#include <begin_vertex>', '#include <begin_vertex>' + SURF.move);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHow;' + SURF.frag).replace('#include <color_fragment>', '#include <color_fragment>\n{float shine,t=surfOf(int(uHow.x),uHow.y,shine);diffuseColor.rgb*=1.+uHow.z*(t-.5);}');
  };
  m.customProgramCacheKey = () => 'surf' + (own ? own.toString() + (key ? key.call(m) : '') : ''); return m;
}

// The lobby and the coin shop are built of patches (facility-plan.js). What one of them is made of follows from its paint, and from the sound it makes
const MADE = { 0x5a3a24: K.wood, 0xc08a54: K.wood, 0x3a2c22: K.plastic, 0xb78d48: K.steel, 0xb9ae9c: K.steel, 0x4f8a35: K.leaf };
export function patchKinds(patches, ids, pos) {
  const out = new Uint32Array(ids.length); for (let a = 0, b; a < ids.length; a = b) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (b = a; b < ids.length && ids[b] === ids[a]; b++) for (let i = 0; i < 3; i++) { const q = pos[b * 3 + i]; if (q < lo[i]) lo[i] = q; if (q > hi[i]) hi[i] = q; }
    const p = patches[ids[a]]; out.fill(pack(p.cloth ? K.cloth : p.c === 0xe9effc ? K.snow : MADE[p.was ?? p.c] ?? K.paint, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], lo[0] + lo[1] * 3.1 + lo[2] * 7.7), a, b);
  } return packed(out);
}
