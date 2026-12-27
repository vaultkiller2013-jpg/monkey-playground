// The keyboard in front of the computer. Keys are real shapes that a fingertip, a laser or a mouse can press,
// and the whole thing can be grabbed by its yellow bar and moved.
import * as T from 'three';
import { K, surfaced } from './materials.js';

const P = .05, TOP = .036, COLS = 10; // key spacing, height of the key tops, keys per row
const ROWS = [[...'1234567890'], [...'QWERTYUIOP'], [...'ASDFGHJKL', ['Backspace', '←', 1]], [...'ZXCVBNM', ['Enter', 'Enter', 3]], [['ArrowLeft', '◀', 1], ['ArrowRight', '▶', 1], [' ', 'Space', 8]]];
export const HOME = { x: -.12, y: .525, z: .425, tilt: .32 };

export function buildKeyboard(parent, onKey) {
  const root = new T.Group(); parent.add(root); const W = COLS * P + .04, D = ROWS.length * P + .035;
  const add = (g, c, x, y, z, o = {}) => { const m = new T.Mesh(g, surfaced(new T.MeshStandardMaterial({ color: c, roughness: .55, ...o }), { kind: K.plastic, size: 2.5 })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  const slab = (w, h, d, r) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); return new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1 }).translate(0, 0, -d / 2 + r); };
  const base = add(slab(W, .03, D, .009), 0xcfc5a8, 0, 0, 0); add(slab(W - .02, .006, D - .02, .002), 0x4b483f, 0, .015, 0);
  { // a wedge underneath, so it sits flat on the desk and nothing hangs in the air
    const c = Math.cos(HOME.tilt), n = Math.sin(HOME.tilt), at = (z, y) => [-(y - HOME.y) * n + (z - HOME.z) * c, (y - HOME.y) * c + (z - HOME.z) * n], DESK = .4595, B = -.014, s = new T.Shape(), back = at(.302, DESK), front = at(.55, DESK);
    s.moveTo(-back[0], back[1]); s.lineTo(-front[0], front[1]); s.lineTo(-front[0], B); s.lineTo(-back[0], B); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: W - .06, bevelEnabled: false }).translate(0, 0, -(W - .06) / 2).rotateY(Math.PI / 2); add(g, 0xaaa083, 0, 0, 0);
  }
  const handle = add(new T.CapsuleGeometry(.014, W * .62, 6, 14).rotateZ(Math.PI / 2), 0xffd21f, 0, .004, D / 2 + .035); for (const x of [-1, 1]) add(slab(.02, .014, .05, .004), 0x8a836c, x * W * .3, .002, D / 2 + .012);
  for (let i = -3; i < 4; i++) add(new T.TorusGeometry(.0145, .0022, 6, 16).rotateY(Math.PI / 2), 0xb8920a, i * .022, .004, D / 2 + .035);
  const keys = []; ROWS.forEach((row, r) => { let c = 0; for (const k of row) { const [code, label, n] = Array.isArray(k) ? k : [k, k, 1]; keys.push({ code, label, n, x: (c + n / 2 - COLS / 2) * P, z: (r + .5 - ROWS.length / 2) * P, w: n * P - .005, d: P - .005, sink: 0, lit: 0 }); c += n; } });
  const caps = new T.InstancedMesh(slab(1, 1, 1, .001).scale(1, 1, 1), new T.MeshStandardMaterial({ roughness: .6 }), keys.length); caps.geometry.dispose(); caps.geometry = new T.CylinderGeometry(.43 * Math.SQRT2, .5 * Math.SQRT2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); caps.geometry.computeVertexNormals(); caps.castShadow = caps.receiveShadow = true; root.add(caps);
  const M = new T.Matrix4(), C = new T.Color(), plain = k => k.code === 'Enter' ? 0x57b84f : k.code.length > 1 ? 0xb3aa8e : 0xeee7d2;
  const place = i => { const k = keys[i]; caps.setMatrixAt(i, M.makeScale(k.w, .018, k.d).setPosition(k.x, TOP - .009 - k.sink * .009, k.z)); caps.setColorAt(i, C.set(plain(k)).lerp(new T.Color(0xffd21f), k.lit)); }; keys.forEach((_, i) => place(i)); caps.computeBoundingSphere(); caps.computeBoundingBox();
  const cv = document.createElement('canvas'), S = 2048; cv.width = S; cv.height = Math.round(S * ROWS.length / COLS); { const g = cv.getContext('2d'), u = S / COLS / P; g.fillStyle = '#23211b'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const k of keys) { g.font = `bold ${k.label.length > 1 ? 66 : 112}px Tahoma, "DejaVu Sans", Verdana, Arial, sans-serif`; g.fillText(k.label, (k.x + COLS * P / 2) * u, (k.z + ROWS.length * P / 2) * u + 6); } }
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const legend = new T.Mesh(new T.PlaneGeometry(COLS * P, ROWS.length * P).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 })); legend.position.y = TOP + .0008; legend.receiveShadow = true; root.add(legend);

  const home = () => { root.position.set(HOME.x, HOME.y, HOME.z); root.rotation.set(HOME.tilt, 0, 0); root.updateMatrixWorld(true); }; home();
  const press = i => { const k = keys[i]; if (!k) return; k.sink = k.lit = 1; onKey(k.code); };
  const L = new T.Vector3(), prev = new Map();
  return {
    root, caps, handle, base, keys, home, press, solids: [caps, handle, base],
    find: code => keys.findIndex(k => k.code === (code.length === 1 ? code.toUpperCase() : code)),
    flash(code) { const k = keys[this.find(code)]; if (k) k.sink = k.lit = 1; },
    // A finger types by crossing the top of a key downward, and must lift again before the next press.
    touch(id, world) {
      root.worldToLocal(L.copy(world)); const p = prev.get(id) ?? { x: L.x, y: L.y, z: L.z, up: false }; let hit = -1;
      if (p.up && p.y > TOP && L.y <= TOP) { const t = (p.y - TOP) / (p.y - L.y), x = p.x + (L.x - p.x) * t, z = p.z + (L.z - p.z) * t; hit = keys.findIndex(k => Math.abs(x - k.x) <= k.w / 2 + .002 && Math.abs(z - k.z) <= k.d / 2 + .002); if (hit >= 0) press(hit); p.up = false; }
      if (L.y > TOP + .007) p.up = true; p.x = L.x; p.y = L.y; p.z = L.z; prev.set(id, p);
      const over = Math.abs(L.x) < W / 2 && Math.abs(L.z) < D / 2; if (over && L.y < TOP && L.y > -.05) { const k = keys.find(k => Math.abs(L.x - k.x) < k.w / 2 && Math.abs(L.z - k.z) < k.d / 2); if (k) k.sink = 1; } return hit >= 0;
    },
    lift: id => prev.delete(id),
    near(world, m) { root.worldToLocal(L.copy(world)); return Math.abs(L.x) < W / 2 + m && Math.abs(L.y) < .05 + m && Math.abs(L.z) < D / 2 + .05 + m; },
    update(dt) { let on = false; keys.forEach((k, i) => { if (!k.sink && !k.lit) return; k.sink = Math.max(0, k.sink - dt * 9); k.lit = Math.max(0, k.lit - dt * 4); place(i); on = true; }); if (on) caps.instanceMatrix.needsUpdate = caps.instanceColor.needsUpdate = true; },
  };
}
