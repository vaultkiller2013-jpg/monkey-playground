// Every surface is painted in code: height fields become colour, normal and roughness maps.
import * as THREE from 'three';
const N = 512;
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; }
function noise(freq, oct, seed) { // tileable fractal noise, 0..1
  const out = new Float32Array(N * N); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++, freq *= 2, amp *= .5) {
    const r = rng(seed + o * 77), g = new Float32Array(freq * freq).map(r); tot += amp;
    for (let y = 0; y < N; y++) {
      const fy = y / N * freq, iy = fy | 0; let ty = fy - iy; ty = ty * ty * (3 - 2 * ty); const a = iy * freq, b = (iy + 1) % freq * freq;
      for (let x = 0; x < N; x++) {
        const fx = x / N * freq, ix = fx | 0; let tx = fx - ix; tx = tx * tx * (3 - 2 * tx); const jx = (ix + 1) % freq;
        const p = g[a + ix] + (g[a + jx] - g[a + ix]) * tx, q = g[b + ix] + (g[b + jx] - g[b + ix]) * tx;
        out[y * N + x] += (p + (q - p) * ty) * amp;
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
function pixels(fn) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); fn(d.data); x.putImageData(d, 0, 0); return c; }
const gray = (d, i, v) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.max(0, Math.min(255, v * 255)); d[i * 4 + 3] = 255; };
function normal(h, k) {
  return tex(pixels(d => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * k, dy = (h[(y + 1) % N * N + x] - h[(y + N - 1) % N * N + x]) * k, l = Math.hypot(dx, dy, 1);
    d[i * 4] = (-dx / l * .5 + .5) * 255; d[i * 4 + 1] = (dy / l * .5 + .5) * 255; d[i * 4 + 2] = (1 / l * .5 + .5) * 255; d[i * 4 + 3] = 255; } }));
}
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makeTextures() {
  const big = noise(4, 6, 11), fine = noise(32, 4, 23), mid = noise(8, 5, 5), T = {};
  T.noise = tex(pixels(d => { for (let i = 0; i < N * N; i++) { d[i * 4] = big[i] * 255; d[i * 4 + 1] = fine[i] * 255; d[i * 4 + 2] = mid[i] * 255; d[i * 4 + 3] = 255; } }));
  // poured concrete with pits
  const ch = new Float32Array(N * N), r = rng(4);
  for (let i = 0; i < ch.length; i++) ch[i] = big[i] * .35 + fine[i] * .3;
  for (let k = 0; k < 420; k++) { const cx = r() * N, cy = r() * N, R = 1 + r() * r() * 5; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const l = Math.hypot(x, y); if (l < R) ch[((cy + y + N | 0) % N) * N + (cx + x + N | 0) % N] -= .22 * (1 - l / R); } }
  T.concrete = { map: tex(pixels(d => ch.forEach((v, i) => gray(d, i, .52 + v * .62))), true), normalMap: normal(ch, 4), roughnessMap: tex(pixels(d => ch.forEach((v, i) => gray(d, i, .72 + v * .4)))) };
  // painted steel: orange-peel paint, chips down to dark metal
  const ph = new Float32Array(N * N), chip = new Float32Array(N * N);
  for (let i = 0; i < ph.length; i++) { chip[i] = ss(.685, .71, big[i] * .45 + fine[i] * .62); ph[i] = fine[i] * .06 - chip[i] * .1 + mid[i] * .05; }
  T.paint = { map: tex(pixels(d => ph.forEach((v, i) => gray(d, i, (.86 + mid[i] * .2) * (1 - chip[i] * .72)))), true), normalMap: normal(ph, 7), roughnessMap: tex(pixels(d => ph.forEach((v, i) => gray(d, i, .38 + fine[i] * .22 + mid[i] * .18 + chip[i] * .15)))) };
  // brushed, scratched bare metal
  const mh = new Float32Array(N * N), line = new Float32Array(N).map(() => 0), lr = rng(9); for (let y = 0; y < N; y++) line[y] = lr();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) mh[y * N + x] = line[y] * .1 + fine[y * N + x] * .12 + mid[y * N + x] * .2;
  for (let k = 0; k < 90; k++) { let x = r() * N, y = r() * N; const a = r() * 6.3, l = 10 + r() * 90; for (let i = 0; i < l; i++) { x += Math.cos(a); y += Math.sin(a); mh[((y + 2 * N | 0) % N) * N + (x + 2 * N | 0) % N] += .12; } }
  T.metal = { map: tex(pixels(d => mh.forEach((v, i) => gray(d, i, .62 + v * .8))), true), normalMap: normal(mh, 2.2), roughnessMap: tex(pixels(d => mh.forEach((v, i) => gray(d, i, .3 + mid[i] * .42 + line[i / N | 0] * .08)))) };
  // hazard stripes, worn
  T.hazard = tex(pixels(d => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, s = (x + y) % 256 < 128, w = ss(.6, .68, big[i] * .5 + fine[i] * .55), k = .85 + mid[i] * .25;
    const c = s ? [222, 158, 12] : [24, 23, 22]; for (let j = 0; j < 3; j++) d[i * 4 + j] = Math.min(255, (c[j] * (1 - w) + 70 * w) * k); d[i * 4 + 3] = 255; } }), true);
  // open steel grating
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const g = gc.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 9, 256); for (let i = 0; i < 2; i++) g.fillRect(0, i * 128, 256, 12);
  T.grate = tex(gc);
  return T;
}

/* painted signs and stencils */
export function sign(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function wear(x, w, h, amt = .5, seed = 1) { // scuffs rubbed out of the paint
  const r = rng(seed * 991 + 7); x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260 * amt; i++) { x.globalAlpha = .25 + r() * .6; x.beginPath(); x.ellipse(r() * w, r() * h, r() * r() * w * .035 + 1, r() * 3 + .6, r() * 3.1, 0, 7); x.fill(); }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
}
