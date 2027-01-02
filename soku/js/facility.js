// The spawn cube: a 16 x 16 x 16 metre containment hall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { World } from './physics.js';
import { patch, bakeField, bakeLight, SH } from './shade.js';
import { makeTextures, sign, wear } from './textures.js';

export const SWATCHES = ['#d8d0bf', '#a32018', '#2f5f9e', '#c98a16', '#5d3a78', '#3a3b42'];
const H = 8, TALL = 16, FONT = '"Saira Stencil One", Impact, sans-serif', BODY = '"Saira Semi Condensed", "Arial Narrow", sans-serif';

// a box with bevelled edges that catch the light: 44 triangles
function chamfer(w, h, d, b) {
  const H3 = [w / 2, h / 2, d / 2], P = [], N = [], v = (ax, s) => { // corner s, on the face along ax
    for (let i = 0; i < 3; i++) { P.push(s[i] * (H3[i] - (i === ax ? 0 : b))); N.push(i === ax ? s[i] : 0); } };
  const tri = (a, b2, c) => { // emit with outward winding
    const q = [a, b2, c].map(([ax, s]) => s.map((k, i) => k * (H3[i] - (i === ax ? 0 : b)))), u = q[1].map((k, i) => k - q[0][i]), t = q[2].map((k, i) => k - q[0][i]);
    const n = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]], m = q[0].map((k, i) => k + q[1][i] + q[2][i]);
    const out = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0; for (const [ax, s] of out ? [a, b2, c] : [a, c, b2]) v(ax, s);
  };
  const quad = (a, b2, c, e) => { tri(a, b2, c); tri(a, c, e); }, S = (i, a, j, e, k, f) => { const s = [0, 0, 0]; s[i] = a; s[j] = e; s[k] = f; return s; };
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = (i + 2) % 3;
    for (const a of [-1, 1]) { quad([i, S(i, a, j, -1, k, -1)], [i, S(i, a, j, 1, k, -1)], [i, S(i, a, j, 1, k, 1)], [i, S(i, a, j, -1, k, 1)]);
      for (const e of [-1, 1]) quad([i, S(i, a, j, e, k, -1)], [i, S(i, a, j, e, k, 1)], [j, S(i, a, j, e, k, 1)], [j, S(i, a, j, e, k, -1)]); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri([0, [x, y, z]], [1, [x, y, z]], [2, [x, y, z]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g;
}

export function buildFacility(renderer) {
  const scene = new THREE.Group(), world = new World(), T = makeTextures(), tick = [], batch = {};
  SH.uNoise.value = T.noise;
  const vec = (x, y, z) => ({ x, y, z });
  let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

  /* ---- materials ---- */
  const std = (o, p) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), p);
  const M = {
    concrete: std({ ...T.concrete, normalScale: new THREE.Vector2(.9, .9) }, { key: 'c', grime: .9 }),
    floor: std({ ...T.concrete, normalScale: new THREE.Vector2(.7, .7) }, { key: 'f', grime: .8, wet: true }),
    paint: std({ ...T.paint, metalness: .12 }, { key: 'p', grime: .85 }),
    metal: std({ ...T.metal, metalness: .92 }, { key: 'm', grime: .7 }),
    small: std({ ...T.metal, metalness: .85 }, { key: 'm', grime: .7 }),
    hazard: std({ map: T.hazard, normalMap: T.paint.normalMap, roughness: .6 }, { key: 'h', grime: .7 }),
    rubber: std({ roughness: .78, metalness: 0, normalMap: T.concrete.normalMap, normalScale: new THREE.Vector2(.3, .3) }, { key: 'r', grime: .4 }),
    grate: std({ ...T.metal, metalness: .8, alphaMap: T.grate, alphaTest: .5, side: THREE.DoubleSide }, { key: 'g', grime: .6 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  M.glow.toneMapped = false;

  /* ---- geometry collection: everything static is merged per material ---- */
  const Mx = new THREE.Matrix4(), col = new THREE.Color();
  function put(mat, g, m, color, scale = .5, keepUv = false) {
    g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m);
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
    col.set(color); if (mat === 'glow') col.multiplyScalar(color.boost || 1);
    for (let i = 0; i < p.count; i++) {
      c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
      if (!keepUv) {
        const f = i - i % 3, ax = Math.abs(n.getX(f)) + Math.abs(n.getX(f + 1)) + Math.abs(n.getX(f + 2)), ay = Math.abs(n.getY(f)) + Math.abs(n.getY(f + 1)) + Math.abs(n.getY(f + 2)), az = Math.abs(n.getZ(f)) + Math.abs(n.getZ(f + 1)) + Math.abs(n.getZ(f + 2));
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
        if (ay >= ax && ay >= az) { uv[i * 2] = X * scale; uv[i * 2 + 1] = Z * scale; } else if (ax >= az) { uv[i * 2] = Z * scale; uv[i * 2 + 1] = Y * scale; } else { uv[i * 2] = X * scale; uv[i * 2 + 1] = Y * scale; }
      } else { uv[i * 2] = g.attributes.uv.getX(i) * keepUv[0]; uv[i * 2 + 1] = g.attributes.uv.getY(i) * keepUv[1]; }
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', p); o.setAttribute('normal', n); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    (batch[mat] ||= []).push(o);
  }
  const TAG = { concrete: 'concrete', floor: 'concrete', rubber: 'rubber' };
  const euler = (rx, ry, rz) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  // o: {solid, bevel, rx, ry, rz, uv, tag}
  function box(mat, x, y, z, w, h, d, color = '#fff', o = {}) {
    const m = euler(o.rx || 0, o.ry || 0, o.rz || 0), b = Math.min(o.bevel ?? .02, w * .45, h * .45, d * .45);
    const g = b > .003 ? chamfer(w, h, d, b) : new THREE.BoxGeometry(w, h, d);
    put(mat, g, Mx.copy(m).setPosition(x, y, z), color, o.uv);
    if (o.solid !== false) { const e = m.elements, r = o.rx || o.ry || o.rz; world.box(vec(x, y, z), vec(w / 2, h / 2, d / 2), r ? [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]] : null, o.tag || TAG[mat] || 'metal'); }
  }
  const UP = new THREE.Vector3(0, 1, 0);
  function tube(mat, a, b, r, color = '#fff', o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
    Mx.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).setPosition(A.clone().add(B).multiplyScalar(.5));
    put(mat, new THREE.CylinderGeometry(o.r2 ?? r, r, l, o.seg || (r > .3 ? 36 : r > .08 ? 16 : r > .03 ? 9 : 6), 1, o.open), Mx, color, 1, o.grain === false ? false : [r * 6.28 * .5, l * .5]);
    if (o.solid !== false) world.capsule(vec(...a), vec(...b), r, 'metal');
  }
  function drum(mat, x, y, z, r, h, color, o = {}) { // upright cylinder, base at y
    put(mat, new THREE.CylinderGeometry(o.top ?? r, r, h, o.seg || 48), Mx.makeTranslation(x, y + h / 2, z), color, .5, o.flat ? false : [r * 3.1, h * .5]);
    if (o.solid !== false) world.cylinder(vec(x, y + h / 2, z), r, h / 2, o.tag || 'metal');
  }
  const ring = (mat, x, y, z, R, r, color, rot = [Math.PI / 2, 0, 0], o = {}) => put(mat, new THREE.TorusGeometry(R, r, o.seg || 10, o.n || 48, o.arc || Math.PI * 2), Mx.copy(euler(...rot)).setPosition(x, y, z), color, 1, [R * 3, r * 3]);
  const bolt = (x, y, z, axis, r = .022) => { const g = new THREE.CylinderGeometry(r, r * 1.1, .018, 6); Mx.identity(); if (axis === 'x') Mx.makeRotationZ(Math.PI / 2); if (axis === 'z') Mx.makeRotationX(Math.PI / 2); put('small', g, Mx.setPosition(x, y, z), '#8b8880'); };
  function cable(pts, r = .018, color = '#15130f') {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    put('rubber', new THREE.TubeGeometry(c, pts.length * 7, r, 6), Mx.identity(), color, 1);
  }
  const hang = (a, b, sag, r, color) => cable([a, [a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25 - sag * .75, a[2] * .75 + b[2] * .25], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75 - sag * .75, a[2] * .25 + b[2] * .75], b], r, color);
  // wall frames: u along the wall (viewer's right), y up, d out from the wall
  const WALL = { n: [u => [u, 0], 0, 1], e: [u => [0, u], -1, 0], s: [u => [-u, 0], 0, -1], w: [u => [0, -u], 1, 0] };
  const at = (w, u, y, d) => { const [f, nx, nz] = WALL[w], [x, z] = f(u); return [x + nx * (d - H), y, z + nz * (d - H)]; };
  const turn = { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 };
  const wbox = (w, mat, u, y, d, W, h, D, c, o) => { const p = at(w, u, y, d), s = w === 'e' || w === 'w'; box(mat, ...p, s ? D : W, h, s ? W : D, c, o); };
  const wtube = (w, mat, a, b, r, c, o) => tube(mat, at(w, ...a), at(w, ...b), r, c, o);
  const wbolt = (w, u, y, d, r) => bolt(...at(w, u, y, d), w === 'e' || w === 'w' ? 'x' : 'z', r);
  const decal = (tx, W, h, pos, rot, o = {}) => {
    const m = new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, ...o });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(W, h), patch(m, { key: 'd', grime: .7 })); q.position.set(...pos); q.rotation.set(...rot); q.receiveShadow = true; scene.add(q); return q;
  };
  const wdecal = (w, tx, W, h, u, y, d = .012, o) => decal(tx, W, h, at(w, u, y, d), [0, turn[w], 0], o);
  const text = (x, s, px, X, Y, c, f = FONT, a = 'center') => { x.font = `${px}px ${f}`; x.fillStyle = c; x.textAlign = a; x.textBaseline = 'middle'; x.fillText(s, X, Y); };
  const stencil = (s, c, W = 512, h = 256, px = 200, k = .5) => sign(W, h, x => { text(x, s, px, W / 2, h / 2 + px * .04, c); wear(x, W, h, k, s.length); });
  const plate = (bg, head, lines, hc = '#fff', lc = '#14110e') => sign(512, 384, (x, w, h) => {
    x.fillStyle = '#e9e5d8'; x.fillRect(0, 0, w, h); x.fillStyle = bg; x.fillRect(14, 14, w - 28, 116); text(x, head, 84, w / 2, 78, hc);
    lines.forEach((l, i) => text(x, l, 52, w / 2, 190 + i * 60, lc, BODY)); x.strokeStyle = '#14110e'; x.lineWidth = 6; x.strokeRect(7, 7, w - 14, h - 14);
  });
  const glow = (c, k) => { const q = new THREE.Color(c).multiplyScalar(k); q.boost = 1; return q; };
  const CREAM = '#a9a595', TEAL = '#2f5a55', RED = '#8c2f1c', DARK = '#3a3a3a', STEEL = '#8d8c88', YEL = '#d79a12';

  /* ================= shell ================= */
  world.box(vec(0, -1, 0), vec(H + 2, 1, H + 2), null, 'concrete'); world.box(vec(0, TALL + 1, 0), vec(H + 2, 1, H + 2), null, 'concrete');
  for (const s of [-1, 1]) { world.box(vec(s * (H + 1), 8, 0), vec(1, 9, H + 2), null, 'metal'); world.box(vec(0, 8, s * (H + 1)), vec(H + 2, 9, 1), null, 'metal'); }
  // floor slabs, leaving a drain trench along x at z = 4.6
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const t = rnd(.72, .95); box('floor', -6 + i * 4, -.1, -6 + j * 4, 3.985, .2, 3.985, new THREE.Color(t, t * .98, t * .94), { solid: false, bevel: .018, uv: .33 }); }
  box('rubber', 0, -.03, 0, 16, .02, 16, '#0c0b0a', { solid: false, bevel: 0 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const t = rnd(.4, .5); box('concrete', -6 + i * 4, TALL + .1, -6 + j * 4, 3.97, .2, 3.97, new THREE.Color(t, t, t), { solid: false, uv: .33 }); }

  // wall panels: a 2 m module with pressed, ribbed, louvred and bolted variants
  for (const w of 'nesw') for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const u = -7 + i * 2, y = 1 + j * 2, k = rnd(), c = new THREE.Color(j === 0 ? TEAL : CREAM).multiplyScalar(rnd(.82, 1.08));
    if (w === 'n' && Math.abs(u) < 3.2 && j < 3) continue;
    if (w === 'e' && i >= 2 && i <= 5 && j === 3) continue;
    wbox(w, 'paint', u, y, .03, 1.97, 1.97, .1, c, { solid: false, bevel: .03 });
    if (j === 0 || k < .26) for (let r = 0; r < 6; r++) wbox(w, 'paint', u - .75 + r * .3, y, .1, .13, 1.55, .07, c, { solid: false, bevel: .03 });
    else if (k < .42) { wbox(w, 'metal', u, y, .09, 1.3, 1.1, .06, DARK, { solid: false }); for (let r = 0; r < 9; r++) { const p = at(w, u, y - .44 + r * .11, .14), s = w === 'e' || w === 'w'; box('metal', ...p, s ? .02 : 1.16, .1, s ? 1.16 : .02, '#6d6c68', { solid: false, bevel: 0, rx: s ? 0 : (w === 'n' ? .6 : -.6), rz: s ? (w === 'w' ? -.6 : .6) : 0 }); } }
    else if (k < .7) { wbox(w, 'paint', u, y, .09, 1.5, 1.5, .05, c, { solid: false, bevel: .02 }); if (k < .5) wbox(w, 'small', u + .55, y, .15, .07, .3, .06, STEEL, { solid: false }); }
    for (const a of [-.88, .88]) for (const b of [-.88, 0, .88]) wbolt(w, u + a, y + b, .088);
  }
  // I-beam ribs, ring beams and corner columns in red oxide
  for (const w of 'nesw') {
    for (const u of [-4, 0, 4]) for (const [a, b] of (w === 'n' ? (u === 0 ? [[6.2, 16]] : [[0, 16]]) : w === 'e' && u === 0 ? [[0, 6], [8, 16]] : [[0, 16]])) {
      const y = (a + b) / 2, h = b - a; wbox(w, 'paint', u, y, .22, .07, h, .3, RED, { bevel: .01 }); wbox(w, 'paint', u, y, .39, .36, h, .05, RED, { bevel: .012 });
      for (let q = a + .4; q < b; q += .8) for (const s of [-.12, .12]) wbolt(w, u + s, q, .42, .026);
    }
    for (const y of [5.9, 10.9]) { if (!(w === 'e' && y < 6)) wbox(w, 'paint', 0, y, .24, 15.6, .07, .44, RED, { bevel: .01 }); for (const s of [-.17, .17]) wbox(w, 'paint', 0, y + s, .44, 15.6, .04, .06, RED, { solid: false, bevel: .01 }); }
    wbox(w, 'hazard', w === 'n' ? -5.5 : 0, 2.06, .13, w === 'n' ? 4.9 : 15.8, .14, .05, '#fff', { solid: false, bevel: .01 }); if (w === 'n') wbox(w, 'hazard', 5.5, 2.06, .13, 4.9, .14, .05, '#fff', { solid: false, bevel: .01 });
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { box('concrete', x * 7.65, 8, z * 7.65, .7, 16, .7, '#8f8b82', { bevel: .06 }); box('hazard', x * 7.65, .75, z * 7.65, .74, 1.4, .74, '#fff', { bevel: .05 }); }

  /* ================= blast door (north) ================= */
  wbox('n', 'concrete', 0, 5.75, .3, 7.2, .8, .9, '#837f76', { bevel: .05 });
  for (const s of [-1, 1]) { wbox('n', 'concrete', s * 3.2, 2.7, .3, .8, 5.4, .9, '#837f76', { bevel: .05 }); wbox('n', 'hazard', s * 2.72, 2.7, .5, .16, 5.3, .55, '#fff'); wbox('n', 'metal', s * 3.2, 3.2, .8, .34, .5, .14, DARK); wbox('n', 'glow', s * 3.2, 3.2, .88, .2, .32, .03, glow('#ff3314', 3), { solid: false }); }
  for (const s of [-1, 1]) {
    wbox('n', 'paint', s * 1.33, 2.66, .18, 2.62, 5.3, .3, '#6f7671', { bevel: .04 });
    for (const y of [.65, 1.95, 3.35, 4.65]) { wbox('n', 'paint', s * 1.45, y, .38, 2.2, 1.02, .14, '#7f877f', { bevel: .05 }); for (const a of [-1, 1]) for (const b of [-.4, .4]) wbolt('n', s * 1.45 + a, y + b, .46, .035); }
    wbox('n', 'hazard', s * 1.33, 2.66, .4, 2.5, .2, .12, '#fff');
    for (const y of [1.3, 4.0]) { wtube('n', 'metal', [s * .15, y, .55], [s * 2.5, y, .55], .07, STEEL); for (const q of [.5, 1.4, 2.3]) wbox('n', 'metal', s * q, y, .5, .2, .26, .22, DARK); }
  }
  const wheel = new THREE.Group(); // the lock wheel
  { const g = at('n', 0, 2.66, .72); wheel.position.set(...g); scene.add(wheel); const m = patch(new THREE.MeshStandardMaterial({ color: '#b8360f', ...T.paint }), { key: 'w', grime: .5 }); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.5, .05, 12, 48), m)); for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 10), m); q.rotation.z = i * Math.PI / 3; wheel.add(q); } const hub = new THREE.Mesh(new THREE.CylinderGeometry(.14, .17, .22, 24), m); hub.rotation.x = Math.PI / 2; wheel.add(hub); world.box(vec(g[0], g[1], g[2] - .05), vec(.5, .5, .12)); wheel.traverse(o => o.castShadow = true); }
  wdecal('n', stencil('03', '#e8e2d2', 512, 384, 400, .9), 1.7, 1.25, -1.45, 3.35, .458);
  wdecal('n', stencil('KEEP CLEAR', '#e0a010', 1024, 192, 150, .7), 2, .375, 1.45, 3.35, .458);
  wdecal('n', stencil('CONTAINMENT HALL', '#16130f', 1600, 200, 160, .6), 5.4, .68, 0, 5.75, .756);

  /* ================= spawn pad (centre) ================= */
  drum('concrete', 0, 0, 0, 2.3, .14, '#8b877e', { flat: true, tag: 'concrete', seg: 64 }); drum('metal', 0, .14, 0, 1.9, .1, '#6d6c69', { flat: true, seg: 64 });
  ring('glow', 0, .245, 0, 1.72, .025, glow('#ffd9a0', 2.6)); ring('paint', 0, .15, 0, 2.1, .05, YEL);
  put('grate', new THREE.CircleGeometry(1.55, 48), Mx.makeRotationX(-Math.PI / 2).setPosition(0, .262, 0), '#9a9994', 1.6);
  put('rubber', new THREE.CircleGeometry(1.55, 48), Mx.makeRotationX(-Math.PI / 2).setPosition(0, .243, 0), '#060606');
  ring('metal', 0, .25, 0, 1.56, .03, STEEL);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; bolt(Math.cos(a) * 1.83, .245, Math.sin(a) * 1.83, 'y', .035); }
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a), z = Math.sin(a); box('paint', x * 2.35, .3, z * 2.35, .5, .6, .36, YEL, { ry: -a, bevel: .05 }); box('glow', x * 2.35, .62, z * 2.35, .18, .05, .18, glow('#ffc27a', 3), { ry: -a, solid: false }); hang([x * 2.5, .25, z * 2.5], [x * 3.6, .03, z * 3.4], -.02, .035); }
  // the machine above the pad: a ring cradle on four chains with folded claws
  { const y = 7.2; ring('paint', 0, y, 0, 1.5, .16, YEL, [Math.PI / 2, 0, 0], { seg: 14, n: 64 }); ring('metal', 0, y - .22, 0, 1.3, .07, STEEL); ring('glow', 0, y - .18, 0, 1.48, .03, glow('#ffe2b8', 3));
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, b = (i + 1) / 20 * 6.283; world.capsule(vec(Math.cos(a) * 1.5, y, Math.sin(a) * 1.5), vec(Math.cos(b) * 1.5, y, Math.sin(b) * 1.5), .17); }
    drum('paint', 0, y + .5, 0, .55, 1.1, '#6f7671'); drum('metal', 0, y + .25, 0, .62, .25, DARK); drum('metal', 0, y + 1.6, 0, .2, 7.2, STEEL); for (let i = 0; i < 9; i++) ring('rubber', 0, y + 2 + i * .7, 0, .21, .04, '#1a1a1a', undefined, { n: 20 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, x = Math.cos(a), z = Math.sin(a); tube('metal', [x * .5, y + .8, z * .5], [x * 1.45, y + .05, z * 1.45], .07, STEEL); tube('paint', [x * 1.3, y - .1, z * 1.3], [x * 1.75, y - .95, z * 1.75], .075, RED); tube('metal', [x * 1.75, y - .95, z * 1.75], [x * 1.05, y - 1.75, z * 1.05], .055, STEEL); tube('metal', [x * 1.05, y - 1.75, z * 1.05], [x * .8, y - 1.68, z * .8], .03, DARK); hang([x * .5, y + 1.5, z * .5], [x * 1.7, y - .7, z * 1.7], .25, .03); } }

  /* ================= catwalk: west, south and east, at 5 m ================= */
  const deck = (x0, x1, z0, z1, y = 5) => {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    put('grate', new THREE.PlaneGeometry(w, d), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, y, z), '#a5a39d', 1.5); world.box(vec(x, y - .04, z), vec(w / 2, .04, d / 2), null, 'grate');
    for (const s of [-1, 1]) { box('paint', x, y - .1, z + s * d / 2, w, .22, .07, YEL); box('paint', x + s * w / 2, y - .1, z, .07, .22, d, YEL); }
    const n = Math.round(Math.max(w, d) / 1.6); for (let i = 1; i < n; i++) w > d ? box('metal', x0 + w * i / n, y - .1, z, .06, .14, d, DARK) : box('metal', x, y - .1, z0 + d * i / n, w, .14, .06, DARK);
  };
  const rail = (a, b) => { const [x0, z0] = a, [x1, z1] = b, n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5)); for (const h of [.5, .95]) tube('paint', [x0, 5 + h, z0], [x1, 5 + h, z1], .032, YEL); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; tube('paint', [x, 4.95, z], [x, 5.95, z], .032, YEL); } };
  deck(-7.95, -6.1, -4, 7.95); deck(-6.1, 6.1, 6.1, 7.95); deck(5.6, 7.95, -4, 7.95);
  rail([-6.1, -2.4], [-6.1, 6.1]); rail([-6.1, -4], [-7.6, -4]); rail([-6.1, 6.1], [-1.2, 6.1]); rail([1.2, 6.1], [5.6, 6.1]); rail([5.6, 6.1], [5.6, -2.4]); rail([5.6, -4], [7.6, -4]);
  for (const [x, z] of [[-6.1, -3.9], [-6.1, 2], [-3, 6.1], [3, 6.1], [5.6, 2], [5.6, -3.9]]) { const o = Math.abs(x) > 5 ? [Math.sign(x) * 7.9, 3.3, z] : [x, 3.3, 7.9]; tube('paint', [x, 4.85, z], o, .05, RED); }
  // ladder up to the gap in the west rail
  for (const s of [-.3, .3]) tube('paint', [-6, 0, -3.2 + s], [-6, 6, -3.2 + s], .035, YEL); world.box(vec(-6.02, 2.7, -3.2), vec(.02, 2.5, .3)); for (let y = .3; y < 5.9; y += .3) tube('metal', [-6, y, -3.5], [-6, y, -2.9], .02, STEEL);
  // crate stairs by the south gap
  const crate = (x, y, z, s, c, ry = 0) => { box('paint', x, y + s / 2, z, s, s, s, c, { ry, bevel: .03 }); const C = Math.cos(ry), Z = Math.sin(ry); for (const a of [-1, 1]) for (const b of [-1, 1]) { const lx = a * s * .47, lz = b * s * .47; box('metal', x + lx * C + lz * Z, y + s / 2, z - lx * Z + lz * C, s * .1, s * 1.02, s * .1, '#55534e', { ry, solid: false }); } for (const h of [.06, .94]) box('metal', x, y + s * h, z, s * 1.02, s * .09, s * 1.02, '#55534e', { ry, solid: false }); for (const q of [0, 1]) { const g = q ? [s * 1.03, .07, .1] : [.1, .07, s * 1.03]; box('small', x, y + s * .72, z, g[0], g[1], g[2], STEEL, { ry, solid: false }); } };
  crate(1.9, 0, 5.2, 1.1, '#5d6b45', .1); crate(3.1, 0, 5.3, 1.5, '#5d6b45', -.06); crate(3, 1.5, 5.4, 1.1, '#7a5230', .25); crate(4.7, 0, 5.1, 1.3, '#7a5230', .3); crate(4.3, 1.5, 6.2, 1, '#5d6b45', 0); crate(4.35, 0, 6.75, 1.5, '#4b5254', 0); crate(-3.6, 0, -6.3, 1.2, '#7a5230', .2); crate(-4.9, 0, -6.6, 1.1, '#4b5254', -.15); crate(-4.3, 1.2, -6.5, .9, '#5d6b45', .5);

  /* ================= control booth (east) ================= */
  { // a lit, glazed room set above the catwalk door line
    const glassM = patch(new THREE.MeshPhysicalMaterial({ color: '#b9cfc8', roughness: .08, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 2.2, depthWrite: false }), { key: 'glass' });
    wbox('e', 'rubber', 0, 7, .03, 8, 2, .02, '#1b1e1d', { solid: false });
    for (let i = 0; i < 5; i++) wbox('e', 'paint', -4 + i * 2, 7, .2, .14, 2, .34, '#4b5254'); for (const y of [6.02, 7.98]) wbox('e', 'paint', 0, y, .2, 8.1, .14, .36, '#4b5254');
    for (let i = 0; i < 4; i++) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.84), glassM); g.position.set(...at('e', -3 + i * 2, 7, .3)); g.rotation.y = turn.e; scene.add(g); wbox('e', 'glow', -3 + i * 2, 7.82, .12, 1.5, .05, .06, glow('#fff0d2', 2.6), { solid: false }); wbox('e', 'metal', -3 + i * 2, 6.25, .14, 1.7, .3, .2, DARK, { solid: false }); for (let k = 0; k < 9; k++) wbox('e', 'glow', -3.7 + i * 2 + k * .17, 6.34 + (k % 2) * .07, .25, .05, .03, .02, glow(['#ff5a28', '#ffd27a', '#9be8c9'][(k + i) % 3], 2.5), { solid: false, bevel: 0 }); }
    world.box(vec(...at('e', 0, 7, .15)), vec(.15, 1, 4), null, 'glass');
  }

  /* ================= specimen tanks and pipe wall (south) ================= */
  const liquid = [];
  for (const [i, u] of [-5.6, -3.9].entries()) {
    const [x, , z] = at('s', u, 0, 1.15), c = ['#ff8a2a', '#7ad0b4'][i];
    drum('metal', x, 0, z, .68, .5, DARK); drum('paint', x, .5, z, .62, .16, YEL); drum('metal', x, 2.9, z, .66, .45, DARK); drum('metal', x, 3.35, z, .4, .3, STEEL); tube('metal', [x, 3.6, z], [x, 4.8, z], .12, STEEL);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; tube('metal', [x + Math.cos(a) * .6, .6, z + Math.sin(a) * .6], [x + Math.cos(a) * .6, 2.95, z + Math.sin(a) * .6], .022, STEEL, { solid: false }); }
    world.cylinder(vec(x, 1.75, z), .56, 1.2, 'glass');
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(c) } },
      vertexShader: 'varying vec3 n,v,p; void main(){ p=position; vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-q.xyz; gl_Position=projectionMatrix*q; }',
      fragmentShader: `varying vec3 n,v,p; uniform float t; uniform vec3 c; float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
        void main(){ float f=abs(dot(normalize(n),normalize(v))); float a=atan(p.z,p.x)*4., b=0.; for(int i=0;i<3;i++){ float s=2.+float(i); vec2 q=vec2(a*s*.6,p.y*s*1.6-t*(.5+.25*float(i))); vec2 g=floor(q); vec2 o=vec2(h(g),h(g+7.))*.6+.2; float r=.04+.12*h(g+3.); float d=length(fract(q)-o); b+=step(.72,h(g+1.))*smoothstep(r,r*.7,d)*(.35+smoothstep(r*.5,r,d)); }
        float glow=.35+.65*smoothstep(-1.15,1.1,p.y); vec3 k=c*(.28+.9*glow*f)+b*c*1.6+pow(1.-f,3.)*vec3(.5); gl_FragColor=vec4(k, .42+.4*(1.-f));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
    const g = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 2.25, 48, 1, true), m); g.position.set(x, 1.78, z); scene.add(g); liquid.push(m);
    // something curled up inside
    const s = new THREE.Mesh(new THREE.SphereGeometry(.2, 24, 18), new THREE.MeshStandardMaterial({ color: '#2a1d12', roughness: .9, emissive: c, emissiveIntensity: .05 })); s.scale.set(.9, 1.5, .8); s.position.set(x, 1.65, z); const hd = new THREE.Mesh(new THREE.SphereGeometry(.15, 24, 18), s.material); hd.position.set(.02, .2, .13); s.add(hd); scene.add(s); tick.push(t => { s.position.y = 1.65 + Math.sin(t * .6 + i * 2) * .07; s.rotation.y = t * .12 + i; });
    const L = new THREE.PointLight(c, 5, 5, 2); L.position.set(x, 1.9, z - .9); scene.add(L);
  }
  for (const [u, r, c] of [[-1.9, .2, '#70706c'], [-1.35, .14, RED], [-.95, .1, YEL], [.95, .1, '#35645d'], [1.4, .16, '#70706c'], [6.7, .22, '#70706c'], [6.2, .1, RED]]) {
    wtube('s', r > .15 ? 'metal' : 'paint', [u, 0, .55 + r], [u, 16, .55 + r], r, c); for (const y of [.9, 3.3, 7.4, 9.8, 12.8]) { const [x, , z] = at('s', u, 0, .55 + r); drum('metal', x, y, z, r * 1.45, .07, DARK, { seg: 20 }); drum('metal', x, y + .09, z, r * 1.45, .07, DARK, { seg: 20 }); }
  }
  { const [x, y, z] = at('s', 1.4, 2.2, 1.02); ring('paint', x, y, z, .24, .028, '#b8360f', [0, 0, 0], { n: 32 }); for (let i = 0; i < 3; i++) { const a = i * 1.047; tube('paint', [x - Math.cos(a) * .24, y - Math.sin(a) * .24, z], [x + Math.cos(a) * .24, y + Math.sin(a) * .24, z], .016, '#b8360f', { solid: false }); } }
  for (const [u, y] of [[-1.9, 1.7], [-1.35, 1.9], [.95, 1.5]]) { const [x, , z] = at('s', u, 0, 1.02), g = new THREE.Mesh(new THREE.CircleGeometry(.13, 32), new THREE.MeshStandardMaterial({ roughness: .3, map: sign(128, 128, c => { c.fillStyle = '#eee9da'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#111'; c.lineWidth = 3; for (let i = 0; i < 11; i++) { const a = 2.3 + i * .47; c.beginPath(); c.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.stroke(); } c.strokeStyle = '#c22'; c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(u * 5) * 44, 64 + Math.sin(u * 5) * 44); c.stroke(); }) })); g.position.set(x, y, z - .005); g.rotation.y = Math.PI; scene.add(g); ring('metal', x, y, z, .14, .02, STEEL, [0, 0, 0], { n: 32 }); }

  /* ================= mirror and computer (west) ================= */
  const mirror = new Reflector(new THREE.PlaneGeometry(3, 2.5), { textureWidth: 1024, textureHeight: 854, color: 0xb9bdb8, multisample: 4 });
  mirror.position.set(...at('w', 1.1, 1.65, .42)); mirror.rotation.y = turn.w; scene.add(mirror); world.box(vec(...at('w', 1.1, 1.65, .2)), vec(.21, 1.3, 1.55), null, 'glass');
  wbox('w', 'metal', 1.1, 1.65, .2, 3.1, 2.6, .36, DARK, { solid: false });
  for (const s of [-1, 1]) { wbox('w', 'paint', 1.1 + s * 1.58, 1.65, .32, .14, 2.78, .34, YEL); wbox('w', 'paint', 1.1, 1.65 + s * 1.33, .32, 3.3, .14, .34, YEL); } wbox('w', 'glow', 1.1, 3.14, .5, 2.8, .07, .1, glow('#fff1d8', 3.2), { solid: false }); wbox('w', 'metal', 1.1, 3.19, .42, 3, .05, .36, DARK);
  const screens = [];
  const screenTex = document.createElement('canvas'); screenTex.width = 1024; screenTex.height = 512; const sc = screenTex.getContext('2d'), st = new THREE.CanvasTexture(screenTex); st.colorSpace = THREE.SRGBColorSpace;
  const crt = (w, u, y, d, W, h, q, tilt = 0) => { const g = new THREE.PlaneGeometry(W, h), a = g.attributes.uv; for (let i = 0; i < 4; i++) a.setXY(i, (q % 2 + a.getX(i)) / 2, (1 - (q >> 1) + a.getY(i)) / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: st, color: new THREE.Color(1.7, 1.7, 1.7) })); m.position.set(...at(w, u, y, d)); m.rotation.set(tilt, turn[w], 0, 'YXZ'); scene.add(m); screens.push(m); };
  // desk
  wbox('w', 'paint', 4.6, .45, .62, 2.3, .9, .9, '#4b5254', { bevel: .04 }); wbox('w', 'metal', 4.6, .93, .68, 2.44, .07, 1.06, STEEL); wbox('w', 'rubber', 4.6, 1.5, .38, 1.5, 1.05, .6, '#c9c1a6', { bevel: .06 }); wbox('w', 'rubber', 4.6, 1.54, .67, 1.26, .8, .06, '#1a1917', { bevel: .03, solid: false }); crt('w', 4.6, 1.54, .702, 1.16, .7, 0);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 13; k++) wbox('w', 'rubber', 4.02 + k * .07 + r * .012, 1.0, .82 + r * .07, .058, .035, .058, r === 1 && k === 12 ? RED : '#b7b09a', { solid: false, bevel: .01 });
  const buttons = SWATCHES.map((c, i) => { const p = at('w', 3.72 + i * .32, 1.02, 1.12), m = new THREE.Mesh(new THREE.CylinderGeometry(.1, .11, .08, 28), patch(new THREE.MeshStandardMaterial({ color: c, roughness: .3, emissive: c, emissiveIntensity: .35 }), { key: 'btn', ao: .4 })); m.position.set(...p); m.castShadow = true; scene.add(m); drum('metal', p[0], .96, p[2], .13, .04, DARK, { solid: false, seg: 28 }); return { mesh: m, pos: new THREE.Vector3(...p), y: p[1], color: c }; });
  wdecal('w', sign(1024, 160, x => { text(x, 'PUNCH A BUTTON TO DYE YOUR FUR', 62, 512, 80, '#efe9d8'); }), 2.1, .33, 4.6, .62, 1.076);
  // server racks
  for (const u of [-2.1, -1.25]) { wbox('w', 'metal', u, 1.15, .52, .8, 2.3, .8, '#2c2d2d', { bevel: .03 }); for (let k = 0; k < 10; k++) { wbox('w', 'metal', u, .25 + k * .205, .93, .7, .18, .03, k % 3 ? '#4a4a48' : '#77756e', { solid: false }); for (let q = 0; q < 5; q++) if (rnd() > .3) wbox('w', 'glow', u - .28 + q * .05, .25 + k * .205, .95, .022, .022, .012, glow(rnd() > .75 ? '#ff5a28' : '#a4efcf', 3), { solid: false, bevel: 0 }); } hang(at('w', u, 2.3, .5), at('w', u + .3, 4.8, .3), -.1, .03); }
  // wall monitors over the door side
  for (const [w, u, y, q] of [['n', -5.4, 3.5, 1], ['n', 5.4, 3.5, 2], ['s', 3, 7.6, 3]]) { wbox(w, 'metal', u, y, .36, 1.9, 1.15, .18, '#242424', { bevel: .04 }); crt(w, u, y, .455, 1.72, .98, q); wbox(w, 'metal', u, y, .22, .3, .3, .2, DARK); }

  /* ================= ceiling: trusses, crane rail, swing bars, fan ================= */
  for (const z of [-5.3, 0, 5.3]) { for (const y of [13.1, 14.1]) tube('paint', [-7.6, y, z], [7.6, y, z], .075, RED); for (let x = -7.5; x < 7.4; x += 1) tube('paint', [x, x % 2 ? 13.1 : 14.1, z], [x + 1, x % 2 ? 14.1 : 13.1, z], .035, RED, { solid: false }); }
  for (const x of [-5.2, 5.2]) { for (const s of [-.16, .16]) box('paint', x, 12.6 + s, 0, .34, .05, 15.4, YEL); box('paint', x, 12.6, 0, .06, .32, 15.4, YEL); }
  box('paint', 0, 12.2, -3, 10.7, .4, .4, YEL); box('paint', 2.6, 11.9, -3, .9, .5, .8, RED); tube('metal', [2.6, 11.7, -3], [2.6, 8.9, -3], .022, DARK); tube('metal', [2.72, 11.7, -3], [2.72, 8.9, -3], .022, DARK); box('paint', 2.66, 8.75, -3, .34, .42, .24, YEL); ring('metal', 2.66, 8.3, -3, .16, .045, STEEL, [0, 0, .8], { arc: 4.4, n: 24 });
  // monkey bars between the two catwalks
  for (let i = 0; i < 8; i++) { const z = -4.2 + i * 1.1; if (Math.abs(z) < .3) continue; tube('metal', [-5.8, 8.2, z], [-2.2, 8.2, z], .045, STEEL); tube('metal', [2.2, 8.2, z], [5.4, 8.2, z], .045, STEEL); }
  for (const x of [-5.8, -2.2, 2.2, 5.4]) { tube('paint', [x, 8.2, -4.4], [x, 8.2, 3.7], .06, RED); for (const z of [-4.2, 3.5]) tube('metal', [x, 8.2, z], [x, 13, z], .02, DARK); }
  for (const z of [-1, 1]) for (const [x, r, c] of [[-3.4, .2, '#70706c'], [3.7, .14, TEAL]]) tube('metal', [x + z * .5, 15.2, -7.8], [x + z * .5, 15.2, 7.8], r, c);
  for (let i = 0; i < 5; i++) { hang([-7.4, 10.4 - i * .1, -6 + i * 2.6], [-5.3, 12.4, -5 + i * 2.5], .5, .022); hang([7.4, 10.3, -5 + i * 2.6], [5.3, 12.4, -6 + i * 2.5], .6, .026, i % 2 ? '#15130f' : '#5c1d10'); }
  const fan = new THREE.Group(); fan.position.set(0, 15.55, 4); scene.add(fan); { const m = patch(new THREE.MeshStandardMaterial({ color: '#4a4a48', metalness: .8, roughness: .5 }), { key: 'fan' }); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.25, .03, .5), m); b.rotation.set(0, i / 6 * 6.283, 0, 'YXZ'); b.rotateX(.45); b.translateX(.75); b.castShadow = true; fan.add(b); } fan.add(new THREE.Mesh(new THREE.CylinderGeometry(.24, .28, .3, 24), m)); ring('paint', 0, 15.5, 4, 1.55, .12, YEL); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; tube('metal', [Math.cos(a) * 1.5, 15.25, 4 + Math.sin(a) * 1.5], [-Math.cos(a) * 1.5, 15.25, 4 - Math.sin(a) * 1.5], .02, DARK); } put('glow', new THREE.CircleGeometry(1.45, 40), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 15.95, 4), glow('#cfe0dc', 1.3)); }
  // hanging lamps
  const lamps = [[-3.6, 9.8, -4.6], [3.6, 9.8, -5.4], [-3.8, 9.8, 2.6], [3.8, 9.8, 2.8]];
  for (const [x, y, z] of lamps) { tube('rubber', [x, y + .4, z], [x, 13, z], .02, '#111'); put('paint', new THREE.CylinderGeometry(.16, .62, .42, 32, 1, true), Mx.makeTranslation(x, y + .2, z), TEAL, .5, [2, .4]); world.cylinder(vec(x, y + .2, z), .5, .2); M.paint.side = THREE.DoubleSide; put('glow', new THREE.CircleGeometry(.5, 32), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y + .06, z), glow('#ffe6bd', 4)); }
  const cone = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: .09 } },
    vertexShader: 'varying float y; varying vec3 n,v; void main(){ y=uv.y; vec4 q=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-q.xyz); gl_Position=projectionMatrix*q; }',
    fragmentShader: 'varying float y; varying vec3 n,v; uniform float k; void main(){ float f=pow(abs(dot(normalize(n),normalize(v))),2.2); gl_FragColor=vec4(vec3(1.,.86,.66)*f*pow(y,2.4)*k,1.); }' });
  for (const [x, y, z] of lamps) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.5, 2.6, 7, 40, 1, true), cone); c.position.set(x, y - 3.4, z); scene.add(c); }

  /* ================= floor clutter and paint ================= */
  for (const [x, z, c] of [[6.9, -6.7, '#b8360f'], [6.15, -6.9, '#35645d'], [6.9, -5.95, YEL], [-6.8, -6.8, '#35645d'], [-6.2, 5.6, '#b8360f']]) { drum('paint', x, 0, z, .31, .95, c, { seg: 32 }); for (const y of [.02, .32, .62, .93]) ring('paint', x, y, z, .315, .018, c, undefined, { n: 32, seg: 6 }); drum('metal', x + .14, .95, z, .05, .03, STEEL, { solid: false, seg: 14 }); }
  box('metal', 0, .004, 4.6, 5.2, .012, .62, '#1a1917', { solid: false, bevel: 0 }); put('grate', new THREE.PlaneGeometry(5.1, .54), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, .016, 4.6), '#8b8984', 2); for (const s of [-1, 1]) box('metal', 0, .012, 4.6 + s * .3, 5.2, .02, .05, STEEL, { solid: false });
  for (const [u, w] of [[2.2, 's'], [-6.6, 'e']]) { const [x, , z] = at(w, u, 0, .66); drum('paint', x, .55, z, .09, .5, '#b8360f', { seg: 20, solid: false }); drum('rubber', x, 1.05, z, .035, .1, '#111', { seg: 12, solid: false }); }
  // tool cart
  { const x = 4.6, z = -4.6; for (const y of [.3, .85]) box('paint', x, y, z, 1.1, .05, .65, '#b8360f', { ry: .5 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { const lx = a * .5, lz = b * .28, X = x + lx * Math.cos(.5) + lz * Math.sin(.5), Z = z - lx * Math.sin(.5) + lz * Math.cos(.5); tube('metal', [X, .1, Z], [X, .95, Z], .02, STEEL, { solid: false }); tube('rubber', [X - .02, .07, Z], [X + .02, .07, Z], .07, '#111', { solid: false }); } box('paint', x - .2, 1, z + .1, .42, .22, .22, '#4b5254', { ry: .3 }); tube('metal', [x + .1, .9, z], [x + .42, .9, z - .2], .018, STEEL, { solid: false }); tube('metal', [x + .05, .9, z - .15], [x + .36, .9, z - .28], .024, DARK, { solid: false }); }
  // cable reel
  { const x = -5, z = 4.6; for (const s of [-.32, .32]) drum('paint', x, .36 + s + .0, z, .62, .07, '#7a5230', { flat: true }); drum('rubber', x, .1, z, .44, .6, '#191715'); for (let i = 0; i < 7; i++) ring('rubber', x, .14 + i * .08, z, .45, .042, '#191715', undefined, { n: 30, seg: 6 }); cable([[x + .45, .2, z], [x + 1, .03, z - .3], [x + 1.5, .03, z + .2], [x + 2.2, .03, z - .5], [x + 2.6, .03, z - 1.9]], .04); }
  const F = -Math.PI / 2, flo = (tx, W, h, x, y, z, r = 0, o) => decal(tx, W, h, [x, y, z], [F, 0, r], o);
  flo(sign(1024, 1024, (x, w) => { x.translate(w / 2, w / 2); x.strokeStyle = '#dca018'; x.lineWidth = 26; x.beginPath(); x.arc(0, 0, 470, 0, 7); x.stroke(); x.lineWidth = 8; x.beginPath(); x.arc(0, 0, 432, 0, 7); x.stroke(); for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * Math.PI / 2); text(x, i % 2 ? 'SUBJECT ENTRY' : 'STAND CLEAR', 46, 0, -398, '#dca018'); x.restore(); } x.setTransform(1, 0, 0, 1, 0, 0); wear(x, w, w, 2.4, 3); }), 6.6, 6.6, 0, .004, 0);
  flo(sign(512, 512, (x, w) => { x.fillStyle = '#e8e2d2'; for (const k of [0, 150, 300]) { x.beginPath(); x.moveTo(256, 30 + k); x.lineTo(430, 190 + k); x.lineTo(430, 120 + k + 120); x.lineTo(256, 100 + k); x.lineTo(82, 240 + k); x.lineTo(82, 190 + k); x.fill(); } wear(x, w, w, 1.3, 5); }), 1.3, 1.3, 0, .005, -4.6);
  flo(stencil('B-16', '#e8e2d2', 512, 256, 220, 1.2), 1.7, .85, -4.6, .005, -2.2, .0);
  flo(sign(1024, 512, (x, w, h) => { const r = (a, b) => Math.abs(Math.sin(a * 91.7 + b * 13.1)); x.fillStyle = '#0a0706'; for (let i = 0; i < 46; i++) { x.globalAlpha = .16; x.beginPath(); x.ellipse(w * (.3 + .4 * r(i, 1)), h * (.3 + .4 * r(i, 2)), 30 + 150 * r(i, 3), 16 + 70 * r(i, 4), 0, 0, 7); x.fill(); } }), 3.4, 1.8, 4.4, .0055, -1.6, .4, { roughness: .12 });
  const skid = sign(512, 128, (x, w, h) => { x.strokeStyle = '#0b0a09'; for (let i = 0; i < 26; i++) { x.globalAlpha = .18; x.lineWidth = 3 + i % 5; x.beginPath(); x.moveTo(0, 20 + i * 3.6); x.bezierCurveTo(150, 10 + i * 4, 340, 40 + i * 2, w, 30 + i * 3); x.stroke(); } }); flo(skid, 3.2, .5, 2.6, .006, -4.4, .5); flo(skid, 2.6, .4, -3, .006, 3.2, -.9);
  wdecal('s', plate('#b8360f', 'DANGER', ['SPECIMENS BITE', 'DO NOT TAP GLASS', 'OR MAKE FACES']), 1, .75, -4.75, 4.1, .2);
  wdecal('e', plate('#dca018', 'CAUTION', ['WET FLOOR', 'PRIMATES DO NOT', 'READ SIGNS'], '#14110e'), 1, .75, 1, 3.3, .2); wdecal('e', plate('#2f5a55', 'NOTICE', ['HANDS ARE FEET', 'KEEP BOTH ON', 'THE FLOOR']), 1, .75, -3, 3.3, .2);
  wdecal('w', plate('#b8360f', 'NO EXIT', ['LAST ESCAPE', '12 DAYS AGO', 'DOOR 03 SEALED']), .9, .68, -5.6, 2.9, .2); wdecal('s', stencil('SECTOR B', '#16130f', 1024, 256, 210, .9), 3.6, .9, 0, 9.2, .2); wdecal('e', stencil('CONTROL', '#16130f', 1024, 256, 210, .7), 2.6, .65, 0, 8.7, .2); wdecal('w', stencil('B-16', '#16130f', 512, 256, 210, .8), 2, 1, 2, 7.6, .2);
  // claw marks beside the door: somebody tried
  wdecal('n', sign(512, 512, x => { for (let i = 0; i < 3; i++) { for (const [c, o, l] of [['#17130f', 0, 16], ['#b9b6ac', 6, 4]]) { x.strokeStyle = c; x.lineCap = 'round'; x.lineWidth = l; x.beginPath(); x.moveTo(110 + i * 110 + o, 40 + i * 14); x.quadraticCurveTo(170 + i * 100 + o, 260, 90 + i * 105 + o, 470 - i * 22); x.stroke(); } } }), .7, .7, 4.95, 1.55, .15, { metalness: .6 });

  /* ---- CCTV heads that follow the player ---- */
  const cams = [[-7.1, 4.3, -7.1], [7.1, 10.3, -7.1], [7.1, 10.3, 7.1]].map(p => { const g = new THREE.Group(), m = patch(new THREE.MeshStandardMaterial({ color: '#d5d0c0', roughness: .45 }), { key: 'cam', grime: .4 }); g.position.set(...p); const b = new THREE.Mesh(chamfer(.2, .2, .46, .03), m), l = new THREE.Mesh(new THREE.CylinderGeometry(.075, .085, .1, 24), new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: .1 })); l.rotation.x = Math.PI / 2; l.position.z = .26; const d = new THREE.Mesh(new THREE.SphereGeometry(.014, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .5, .2) })); d.position.set(.07, .07, .235); g.add(b, l, d); scene.add(g); b.castShadow = true; tube('metal', p, [p[0] * 1.05, p[1] + .25, p[2] * 1.05], .03, DARK); return g; });
  /* ---- rotating beacons either side of the door ---- */
  const beacons = [-1, 1].map(s => { const p = at('n', s * 3.2, 6.35, .5), g = new THREE.Group(); g.position.set(...p); drum('metal', p[0], 6.15, p[2], .16, .08, DARK, { solid: false }); const dome = new THREE.Mesh(new THREE.SphereGeometry(.13, 24, 14, 0, 6.3, 0, 1.6), new THREE.MeshStandardMaterial({ color: '#ff4a12', emissive: '#ff3300', emissiveIntensity: 1.6, roughness: .2, transparent: true, opacity: .85 })); dome.scale.y = 1.5; dome.position.y = -.12; g.add(dome);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(.75, 4.2, 24, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: cone.vertexShader, fragmentShader: cone.fragmentShader.replace('1.,.86,.66', '1.,.22,.05'), uniforms: { k: { value: .22 } } })); beam.rotation.x = -Math.PI / 2; beam.position.z = 2.1; g.add(beam); scene.add(g); return g; });
  const alarm = new THREE.PointLight('#ff3a10', 14, 9, 2); alarm.position.set(0, 5.6, -6); scene.add(alarm);

  /* ---- build merged meshes ---- */
  for (const k in batch) { const m = new THREE.Mesh(mergeGeometries(batch[k]), M[k]); m.castShadow = !['glow', 'small', 'floor'].includes(k); m.receiveShadow = k !== 'glow'; m.name = k; scene.add(m); }
  bakeField(world, vec(-8.3, -.3, -8.3), vec(8.3, 16.3, 8.3));

  /* ---- lights ---- */
  const key = new THREE.SpotLight('#ffe3bf', 900, 30, .78, .55, 2); key.position.set(1.6, 15.2, 3.2); key.target.position.set(0, 0, -.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 1.5; key.shadow.camera.far = 18; key.shadow.bias = -.0004; key.shadow.normalBias = .03; key.shadow.radius = 4; scene.add(key, key.target);
  for (const [x, y, z] of lamps) { const l = new THREE.PointLight('#ffd6a0', 42, 13, 2); l.position.set(x, y - .6, z); scene.add(l); }
  const ml = new THREE.PointLight('#fff0d8', 9, 6, 2); ml.position.set(...at('w', 1.1, 3, 1.5)); scene.add(ml);
  const padL = new THREE.PointLight('#ffcf90', .3, 4.5, 2); padL.position.set(0, .34, 0); scene.add(padL);
  scene.add(new THREE.HemisphereLight('#c9d6d2', '#6a5b4a', 1.15));

  scene.updateMatrixWorld(true); const lights = []; scene.traverse(o => { if (o.isPointLight || o.isSpotLight) lights.push(o); });
  bakeLight(lights);
  const lite = on => { for (const l of lights) l.visible = !on; };

  /* ---- air: dust and steam ---- */
  const dn = 420, dp = new Float32Array(dn * 3).map((_, i) => i % 3 === 1 ? rnd(0, 13) : rnd(-7.5, 7.5)), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dustM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'uniform float t; varying float a; void main(){ vec3 p=position; p.x+=sin(t*.13+p.y*3.)*.5; p.z+=cos(t*.11+p.x*2.)*.5; p.y=mod(p.y+t*.035,13.); vec4 q=modelViewMatrix*vec4(p,1.); a=.5+.5*sin(t+position.x*40.); gl_PointSize=clamp(9./-q.z,1.,4.); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.85,.65)*.28*a*smoothstep(.5,.1,d),1.); }' });
  const dust = new THREE.Points(dg, dustM); dust.frustumCulled = false; scene.add(dust);
  const puff = sign(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const steam = [[at('s', -1.9, 3.4, 1), [0, .35, -1]], [[-1.2, .05, 4.6], [0, 1, 0]], [[1.6, .05, 4.6], [0, 1, 0]]].flatMap(([p, d], j) => Array.from({ length: 9 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: '#c9c2b4', transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); return { s, p, d, o: i / 9 + j * .3, j }; }));
  tick.push((t) => { for (const q of steam) { const k = (t * (q.j ? .16 : .35) + q.o) % 1, b = q.j ? 1 : Math.max(0, Math.sin(t * .7)) ; q.s.position.set(q.p[0] + q.d[0] * k * 1.6 + Math.sin(q.o * 40 + k * 3) * .15 * k, q.p[1] + q.d[1] * k * 1.7, q.p[2] + q.d[2] * k * 1.6); q.s.scale.setScalar(.15 + k * 1.1); q.s.material.opacity = Math.sin(Math.PI * k) * .16 * b; q.s.material.rotation = q.o * 9 + k; } });

  /* ---- terminal screens ---- */
  const info = { hands: 0, speed: 0, top: 0, height: 0, color: SWATCHES[0] }; let nextDraw = 0;
  function drawScreens(t) {
    const pane = (i, bg, f) => { sc.save(); sc.translate(i % 2 * 512, (i >> 1) * 256); sc.beginPath(); sc.rect(0, 0, 512, 256); sc.clip(); sc.fillStyle = bg; sc.fillRect(0, 0, 512, 256); f(); sc.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 256; y += 4) sc.fillRect(0, y, 512, 1.5); sc.restore(); };
    const A = '#ffb04a', tx = (s, px, x, y, c = A, al = 'left') => text(sc, s, px, x, y, c, BODY, al);
    pane(0, '#1c0f04', () => { tx('FUR DYE STATION', 40, 24, 36); sc.fillStyle = A; sc.fillRect(24, 62, 464, 3); tx('Subject', 30, 24, 96); sc.fillStyle = info.color; sc.fillRect(190, 80, 298, 34); tx('Top speed', 30, 24, 140); tx(info.top.toFixed(1) + ' m/s', 30, 488, 140, A, 'right'); tx('Highest climb', 30, 24, 182); tx(info.high.toFixed(1) + ' m', 30, 488, 182, A, 'right'); tx((t * 2 | 0) % 2 ? 'Ready_' : 'Ready', 30, 24, 226); });
    pane(1, '#071412', () => { const c = '#8fe8cc'; tx('HEART RATE', 32, 20, 32, c); tx(String(88 + info.speed * 9 | 0), 72, 488, 52, c, 'right'); sc.strokeStyle = c; sc.lineWidth = 4; sc.beginPath(); for (let x = 0; x < 512; x += 3) { const p = (x / 150 + t * 1.3) % 1, y = p < .08 ? Math.sin(p / .08 * 3.14) * -18 : p > .2 && p < .24 ? 24 : p >= .24 && p < .3 ? -80 : p >= .3 && p < .34 ? 36 : 0; sc.lineTo(x, 170 + y); } sc.stroke(); });
    pane(2, '#1a0704', () => { const c = '#ff6a3c'; tx('DOOR 03', 56, 256, 50, c, 'center'); if ((t * 1.4 | 0) % 2) { sc.fillStyle = c; sc.fillRect(40, 92, 432, 84); tx('SEALED', 66, 256, 137, '#1a0704', 'center'); } else { sc.strokeStyle = c; sc.lineWidth = 5; sc.strokeRect(40, 92, 432, 84); tx('SEALED', 66, 256, 137, c, 'center'); } tx('Nobody in, nobody out', 32, 256, 216, c, 'center'); });
    pane(3, '#10130c', () => { const c = '#e9d79a'; tx('ALTITUDE', 32, 20, 32, c); tx(info.height.toFixed(1) + ' m', 64, 488, 46, c, 'right'); for (let i = 0; i < 16; i++) { sc.fillStyle = i < info.height ? c : '#33331f'; sc.fillRect(22 + i * 29.5, 236 - 20 - i * 7, 22, 20 + i * 7); } });
    st.needsUpdate = true;
  }
  function update(t, dt, pl) {
    for (const f of tick) f(t, dt); fan.rotation.y = t * 1.1; dustM.uniforms.t.value = t; for (const m of liquid) m.uniforms.t.value = t;
    wheel.rotation.z = Math.sin(t * .8) > .97 ? Math.sin(t * 40) * .03 : 0;
    beacons.forEach((b, i) => b.rotation.y = t * 2.6 * (i ? -1 : 1)); alarm.intensity = 9 + 7 * Math.sin(t * 5.2);
    for (const c of cams) { const o = c.quaternion.clone(); c.lookAt(pl.x, pl.y, pl.z); const q = c.quaternion.clone(); c.quaternion.copy(o).slerp(q, 1 - Math.exp(-3 * dt)); }
    if (t > nextDraw) { drawScreens(t); nextDraw = t + .12; }
  }
  info.high = 0;
  return { scene, world, update, lite, buttons, mirror, info, key };
}
