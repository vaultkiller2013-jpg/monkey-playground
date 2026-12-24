// For older headsets: leaves out what you would not see anyway.
// - Inside the lobby or the shop, the jungle is only drawn where a door, window or skylight lets you see it.
// - Things made of tiny parts, like garlands, leaves and the hats in the shop, are only drawn when you are not far from them.
import * as T from 'three';
import { F, DOOR, plan as lobby } from './facility-plan.js';
import { SHOP, WAY, plan as shop } from './shop-plan.js';

const FINE = .3, FAR = 24, TILE = 14; // metres: how small tiny parts are, from how far they are left out, and the size of the pieces that wide things are cut into
const SHADE = 8; // metres. Something just out of sight can still throw its shadow into view
const quad = ([o, u, w]) => { const a = new T.Vector3(...o), U = new T.Vector3(...u), V = new T.Vector3(...w); return [a, a.clone().add(U), a.clone().add(U).add(V), a.clone().add(V)]; };
const ROOMS = [
  { x0: F.x0, x1: F.x1, z0: F.z0, z1: F.z1, y0: -1, y1: F.h, open: () => [...lobby().glass, [[DOOR.x0, -.6, F.z0], [DOOR.x1 - DOOR.x0, 0, 0], [0, DOOR.h + .6, 0]]] },
  { x0: SHOP.x0, x1: SHOP.x1, z0: SHOP.z0, z1: SHOP.z1, y0: -1, y1: SHOP.y + SHOP.h, open: () => [...shop().glass, [[WAY.x0, SHOP.y - .5, SHOP.z1], [WAY.x1 - WAY.x0, 0, 0], [0, WAY.h + .5, 0]]] },
];

// The typical size of a mesh's triangles
function grain(g) {
  const p = g.attributes.position, n = (g.index ? g.index.count : p.count) / 3, all = [], q = [0, 1, 2].map(() => new T.Vector3()), step = Math.max(1, Math.floor(n / 200)); for (let t = 0; t < n; t += step) { q.forEach((v, j) => v.fromBufferAttribute(p, g.index ? g.index.getX(t * 3 + j) : t * 3 + j)); all.push(Math.max(q[0].distanceTo(q[1]), q[1].distanceTo(q[2]), q[2].distanceTo(q[0]))); }
  return all.sort((a, b) => a - b)[all.length >> 1] ?? 0;
}
// Cuts a wide mesh into square pieces, which are drawn instead of it
function cut(o) {
  const g = o.geometry, p = g.attributes.position, tiles = new Map(); for (let i = 0; i < p.count; i += 3) { const k = Math.floor(p.getX(i) / TILE) + ',' + Math.floor(p.getZ(i) / TILE); let l = tiles.get(k); if (!l) tiles.set(k, l = []); l.push(i, i + 1, i + 2); }
  o.layers.mask = 0; return [...tiles.values()].map(l => { const q = new T.BufferGeometry(), box = new T.Box3(), at = new T.Vector3(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(l); for (const i of l) box.expandByPoint(at.fromBufferAttribute(p, i)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new T.Sphere()); const m = new T.Mesh(q, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; o.add(m); return m; });
}

export function createCull(outside, inside) { // what stands in the jungle, and what stands inside the shop
  const S = { hidden: 0, far: FAR }, list = [], tiny = new Set(), ball = new T.Sphere(), eye = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), mid = new T.Vector3(), off = []; for (const r of ROOMS) r.holes = r.open().map(quad);
  const all = []; for (const [things, open] of [[outside, true], [inside, false]]) for (const t of things) t.traverse(o => { if (o.isMesh && o.frustumCulled) all.push([o, open]); });
  for (const [whole, open] of all) { const g = whole.geometry; if (!whole.isInstancedMesh && !g.boundingSphere) g.computeBoundingSphere(); const fine = grain(g) < FINE, wide = !whole.isInstancedMesh && !g.index && fine && g.boundingSphere.radius > 20; for (const o of wide ? cut(whole) : [whole]) { if (o.isInstancedMesh ? !o.boundingSphere : !o.geometry.boundingSphere) (o.isInstancedMesh ? o : o.geometry).computeBoundingSphere(); if (fine) tiny.add(o); if (open || fine) list.push([o, open]); } }
  const room = p => ROOMS.find(r => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1 && p.y > r.y0 && p.y < r.y1);
  function cones(p, holes) { // the four sides of what you see through each opening, or null when you are so close that you see nearly everything
    const out = []; for (const h of holes) {
      mid.copy(h[0]).add(h[2]).multiplyScalar(.5); const n = a.copy(h[1]).sub(h[0]).cross(b.copy(h[3]).sub(h[0])).normalize(); if (Math.abs(eye.copy(p).sub(h[0]).dot(n)) < .3) return null;
      out.push(h.map((c, i) => { const s = new T.Plane().setFromCoplanarPoints(p, c, h[(i + 1) % 4]); if (s.distanceToPoint(mid) < 0) s.negate(); return s; }));
    } return out;
  }
  // Call with the place of each eye. Hides what no eye can see, draws, and puts everything back.
  function around(eyes, draw) {
    S.hidden = 0; const r = eyes.length && room(eyes[0]), see = r ? eyes.map(p => room(p) === r ? cones(p, r.holes) : null) : [null], open = see.includes(null); if (!eyes.length) { draw(); return; }
    off.length = 0; for (const [o, out] of list) { if (!o.visible) continue; ball.copy(o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); const m = -ball.radius - .1 - (o.castShadow ? SHADE : 0); if (tiny.has(o) && ball.center.distanceTo(eyes[0]) - ball.radius > S.far || out && !open && !see.some(c => c.some(sides => sides.every(s => s.distanceToPoint(ball.center) > m)))) { o.visible = false; off.push(o); } }
    S.hidden = off.length; try { draw(); } finally { for (const o of off) o.visible = true; }
  }
  return { S, around };
}
