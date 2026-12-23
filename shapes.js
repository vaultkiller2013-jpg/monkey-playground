// Things you can stand on and grab that are not upright: sloped planks and round branches.
// A plank is a tilted box whose top runs from a to b. A branch is a rounded rod from a to b.
import * as T from 'three';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp } = T.MathUtils, UP = v(0, 1, 0);
const bounds = s => { // the upright box around it, to skip far things quickly
  const e = s.rod ? [s.r, s.r, s.r] : ['x', 'y', 'z'].map(k => s.ax.reduce((t, a, i) => t + Math.abs(a[k]) * s.h[i], 0)), lo = s.rod ? s.a.clone().min(s.b) : s.c, hi = s.rod ? s.a.clone().max(s.b) : s.c;
  s.x0 = lo.x - e[0]; s.y0 = lo.y - e[1]; s.z0 = lo.z - e[2]; s.x1 = hi.x + e[0]; s.y1 = hi.y + e[1]; s.z1 = hi.z + e[2]; return s;
};
export function plank(a, b, w, t = .09, more = {}) {
  const u = b.clone().sub(a), len = u.length(); u.divideScalar(len); const s = u.clone().cross(UP).normalize(), n = s.clone().cross(u);
  return bounds({ ax: [u, n, s], h: [len / 2 + .03, t / 2, w / 2], c: a.clone().add(b).multiplyScalar(.5).addScaledVector(n, -t / 2), len, ...more });
}
export const rod = (a, b, r, more = {}) => bounds({ rod: true, a: a.clone(), b: b.clone(), r, d: b.clone().sub(a), ...more });
export function lift(s, y) { const by = y - s.a.y; if (!by) return; s.a.y += by; s.b.y += by; s.y0 += by; s.y1 += by; } // floating logs go up and down

const rel = v(), nor = v(), q = [0, 0, 0], q2 = [0, 0, 0];
const local = (s, p, out) => { rel.copy(p).sub(s.c); for (let i = 0; i < 3; i++) out[i] = rel.dot(s.ax[i]); };
// How far p is from the surface. Leaves the way out in `nor`.
function away(s, p) {
  if (s.rod) { const t = clamp(rel.copy(p).sub(s.a).dot(s.d) / s.d.lengthSq(), 0, 1); nor.copy(p).sub(s.a).addScaledVector(s.d, -t); const d = nor.length(); if (d < 1e-6) nor.copy(UP); else nor.divideScalar(d); return d - s.r; }
  local(s, p, q); let far = 0, best = -1e9, k = 0; for (let i = 0; i < 3; i++) { const o = Math.abs(q[i]) - s.h[i]; if (o > 0) far += o * o; if (o > best) { best = o; k = i; } }
  if (!far) { nor.copy(s.ax[k]).multiplyScalar(q[k] < 0 ? -1 : 1); return best; }
  nor.set(0, 0, 0); for (let i = 0; i < 3; i++) { const o = q[i] - clamp(q[i], -s.h[i], s.h[i]); nor.addScaledVector(s.ax[i], o); } far = Math.sqrt(far); nor.divideScalar(far); return far;
}
const outside = (s, p, m) => p.x < s.x0 - m || p.x > s.x1 + m || p.y < s.y0 - m || p.y > s.y1 + m || p.z < s.z0 - m || p.z > s.z1 + m;

export function createShapes(list) {
  // The map in squares of 4 m, each with the shapes within reach of it, so only a few are ever checked.
  const CELL = 4, REACH = 1.2, cells = new Map(), none = [], key = (i, j) => i * 1000 + j, cell = n => Math.floor(n / CELL), at = p => cells.get(key(cell(p.x), cell(p.z))) ?? none;
  for (const s of list) for (let i = cell(s.x0 - REACH); i <= cell(s.x1 + REACH); i++) for (let j = cell(s.z0 - REACH); j <= cell(s.z1 + REACH); j++) (cells.get(key(i, j)) ?? cells.set(key(i, j), []).get(key(i, j))).push(s);
  return {
    list,
    // Moves a ball out of everything it overlaps.
    push(p, r, vel) { let hit = false; for (const s of at(p)) { if (outside(s, p, r)) continue; const d = away(s, p); if (d >= r) continue; p.addScaledVector(nor, r - d); if (vel) { const n = vel.dot(nor); if (n < 0) vel.addScaledVector(nor, -n); } hit = true; } return hit; },
    // A hand of thickness `palm` on its way from the head: stops at the first plank face, so it never reaches through one.
    // A hand that already holds on keeps its hold up to `slack` further out.
    touch(head, p, palm, slack, face) {
      const m = palm + slack; let hit = false; for (const s of at(p)) {
        if (s.rod) { if (outside(s, p, m)) continue; const d = away(s, p); if (d >= m) continue; if (d < palm) p.addScaledVector(nor, palm - d); face.copy(nor); hit = true; continue; }
        if (Math.max(head.x, p.x) < s.x0 - m || Math.min(head.x, p.x) > s.x1 + m || Math.max(head.y, p.y) < s.y0 - m || Math.min(head.y, p.y) > s.y1 + m || Math.max(head.z, p.z) < s.z0 - m || Math.min(head.z, p.z) > s.z1 + m) continue;
        local(s, head, q2); local(s, p, q); let t0 = 0, t1 = 1, k = -1, side = 0, miss = false;
        for (let i = 0; i < 3; i++) { const h = s.h[i] + m, d = q[i] - q2[i]; if (Math.abs(d) < 1e-7) { if (Math.abs(q2[i]) > h) { miss = true; break; } continue; } const e = d > 0 ? -1 : 1, u = (e * h - q2[i]) / d; if (u > t0) { t0 = u; k = i; side = e; } t1 = Math.min(t1, (-e * h - q2[i]) / d); if (t0 > t1) { miss = true; break; } }
        if (miss || k < 0) continue; const by = side * (s.h[k] + palm) - q[k]; if (by * side > 0) p.addScaledVector(s.ax[k], by); face.copy(s.ax[k]).multiplyScalar(side); hit = true;
      } return hit;
    },
    // The highest top under y at this spot, or `h` when there is none. `on` tells you what you stand on.
    floor(x, z, y, h) {
      this.on = null; for (const s of cells.get(key(cell(x), cell(z))) ?? none) {
        if (s.y0 > y + .2 || s.y1 < h || x < s.x0 - .1 || x > s.x1 + .1 || z < s.z0 - .1 || z > s.z1 + .1) continue; let top;
        if (s.rod) { const l = s.d.x * s.d.x + s.d.z * s.d.z; if (l < s.d.y * s.d.y) continue; const t = clamp(((x - s.a.x) * s.d.x + (z - s.a.z) * s.d.z) / l, 0, 1); if (Math.hypot(x - s.a.x - s.d.x * t, z - s.a.z - s.d.z * t) > s.r + .09) continue; top = s.a.y + s.d.y * t + s.r; }
        else { const [u, n, w] = s.ax, dx = x - s.c.x, dz = z - s.c.z, dy = (s.h[1] - n.x * dx - n.z * dz) / n.y; if (Math.abs(dx * u.x + dy * u.y + dz * u.z) > s.h[0] + .04 || Math.abs(dx * w.x + dz * w.z) > s.h[2] + .04) continue; top = s.c.y + dy; }
        if (top > h && top < y + .16) { h = top; this.on = s; }
      } return h;
    },
    // An upright body with its feet at p. Pushes it sideways only, and tells you if its head bumped something.
    body(p, tall, r, vel) {
      let bump = false; const c = v(); for (const y of [.42, .68, tall - r + .04]) for (const s of at(p)) {
        c.set(p.x, p.y + y, p.z); if (outside(s, c, r)) continue; const d = away(s, c); if (d >= r) continue; if (nor.y > .7) continue; if (nor.y < -.6) { bump = true; continue; }
        const l = Math.hypot(nor.x, nor.z), x = nor.x / l, z = nor.z / l; p.x += x * (r - d); p.z += z * (r - d); const n = vel.x * x + vel.z * z; if (n < 0) { vel.x -= n * x; vel.z -= n * z; }
      } return bump;
    },
    near(p, m) { let best = m, hit = null; for (const s of at(p)) { if (outside(s, p, m)) continue; const d = away(s, p); if (d < best) { best = d; hit = s; } } return hit; },
  };
}
