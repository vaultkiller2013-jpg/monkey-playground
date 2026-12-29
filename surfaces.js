// Detail for everything that grows or lies about in the jungle. One small texture holds three greys: bark in red, leaves in green, stone and soil in blue.
// It is drawn once while the game loads. Looking up one texture is cheaper in a headset than working out noise for every pixel, which the ground used to do.
import * as T from 'three';

export const BARK = 0, LEAF = 1, STONE = 2;
const SIZE = 512;
let tex = null;

export function detail() {
  if (tex) return tex;
  let seed = 11; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const sheet = draw => { const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }); draw(g); return g.getImageData(0, 0, SIZE, SIZE).data; };
  // everything near an edge is drawn again on the other side, so the texture repeats without seams
  const wrap = (x, y, r, f) => { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const X = x + i * SIZE, Y = y + j * SIZE; if (X > -r && X < SIZE + r && Y > -r && Y < SIZE + r) f(X, Y); } };
  const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  const bark = sheet(g => {
    g.fillStyle = grey(132); g.fillRect(0, 0, SIZE, SIZE); g.lineCap = 'round';
    for (let i = 0; i < 420; i++) { const x = R(0, SIZE), y = R(0, SIZE), l = R(50, 190), w = R(2, 9), b = R(-9, 9), c = i % 3 ? grey(Math.round(R(140, 205)), .5) : grey(Math.round(R(30, 80)), .75); wrap(x, y, 200, (X, Y) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(X, Y - l / 2); g.quadraticCurveTo(X + b, Y, X - b * .4, Y + l / 2); g.stroke(); }); }
  });
  const leaf = sheet(g => { // leaves lying over each other, the lowest ones darkest
    g.fillStyle = grey(42); g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 900; i++) { const k = i / 900, x = R(0, SIZE), y = R(0, SIZE), l = R(20, 34), w = l * R(.3, .42), a = R(0, 6.283), c = Math.round(58 + 128 * k + R(-20, 20)); wrap(x, y, 40, (X, Y) => { g.save(); g.translate(X, Y); g.rotate(a); g.fillStyle = grey(c); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 2, l, 0); g.quadraticCurveTo(0, w * 2, -l, 0); g.fill(); g.strokeStyle = grey(Math.min(255, c + 34), .7); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * .8, 0); g.stroke(); g.restore(); }); }
  });
  // stone and soil: soft patches down to fine grain
  const stone = new Float32Array(SIZE * SIZE); let sum = 0;
  for (const [n, k] of [[4, .34], [8, .26], [16, .18], [32, .12], [64, .10], [128, .10], [256, .10]]) {
    const at = Float32Array.from({ length: n * n }, () => R()), s = n / SIZE; sum += k;
    for (let y = 0; y < SIZE; y++) { const v = y * s, j = Math.floor(v), t = v - j, ty = t * t * (3 - 2 * t), a = j * n, b = (j + 1) % n * n; for (let x = 0; x < SIZE; x++) { const u = x * s, i = Math.floor(u), q = u - i, tx = q * q * (3 - 2 * q), o = (i + 1) % n, l = at[a + i] + (at[a + o] - at[a + i]) * tx, m = at[b + i] + (at[b + o] - at[b + i]) * tx; stone[y * SIZE + x] += k * (l + (m - l) * ty); } }
  }
  const out = new Uint8Array(SIZE * SIZE * 4); for (let i = 0; i < SIZE * SIZE; i++) { out[i * 4] = bark[i * 4]; out[i * 4 + 1] = leaf[i * 4]; out[i * 4 + 2] = Math.max(0, Math.min(255, ((stone[i] / sum - .5) * 1.7 + .5) * 255)); out[i * 4 + 3] = 255; }
  tex = new T.DataTexture(out, SIZE, SIZE, T.RGBAFormat); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapNearestFilter; tex.generateMipmaps = true; tex.needsUpdate = true; return tex;
}

const SCALE = [[.9, .42], [.62, .62], [.55, .55]]; // how often each repeats in a metre, across and up
// Says for every triangle of a shape where it sits on the texture, seen from the side it faces most. The shape has no index.
export function wear(g, kind) {
  const p = g.attributes.position, out = new Float32Array(p.count * 3), [su, sv] = SCALE[kind], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z), top = y > x && y > z;
    for (let j = i; j < i + 3; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j); out[j * 3] = (top || z >= x ? X : Z) * su; out[j * 3 + 1] = (top ? Z : Y) * sv; out[j * 3 + 2] = kind; }
  }
  g.setAttribute('worn', new T.BufferAttribute(out, 3)); return g;
}
// The colors come from the shape itself, and the texture makes them lighter and darker. Bark, leaves and stone do not shine, so the simpler light is enough and saves work for every pixel.
// snow: at Christmas it lies on everything that faces up.
// thaw: at New Year only a little of it is left.
export function wornMaterial({ snow: deep = false, thaw = false, ...options } = {}) {
  const snow = deep || thaw;
  const m = new T.MeshLambertMaterial({ vertexColors: true, ...options });
  m.onBeforeCompile = s => {
    s.uniforms.uDetail = { value: detail() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 worn;varying vec3 vWorn;' + (snow ? 'varying float vUp;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorn=worn;' + (snow ? 'vUp=normal.y;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDetail;varying vec3 vWorn;' + (snow ? 'varying float vUp;' : '')).replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 t=texture2D(uDetail,vWorn.xy).rgb;float k=vWorn.z<.5?t.r:vWorn.z<1.5?t.g:t.b;diffuseColor.rgb*=.38+1.28*k;${snow ? 'float w=smoothstep(' + (deep ? '.34,.6' : '.93,1.02') + ',vUp+(k-.5)*(vWorn.z>.5&&vWorn.z<1.5?1.5:.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.87,.98)*(.8+.3*k),w);' : ''}}`);
  };
  return m;
}
