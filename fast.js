// Keeps the game fast in a big world.
// - Asks "what is near here?" once per spot, instead of going through every wall and trunk of every level again and again.
// - Leaves out the work of placing things that are hidden, or that have not moved since the last picture.
import * as T from 'three';

const CELL = 4, REACH = 1.2, WIDE = 4.2, MANY = 600; // metres: the size of a square, and how far around it things are kept in its short and its long list. More squares than MANY are forgotten

// list: boxes (x0, x1, z0, z1) or round posts (x, z, r). Things marked `loose` or `plate` can be moved sideways later, so they are in every square. Heights may always change.
let moves = 0; export const moved = () => { moves++; }; // call it after moving many solid things at once, like the walls of the houses near you
export function createNear(list) {
  let count = -1, last = null, known = -1; const short = new Map(), long = new Map(), cell = n => Math.floor(n / CELL);
  const forget = () => { short.clear(); long.clear(); count = list.length; last = list[count - 1]; known = moves; };
  function make(i, j, m) {
    const x0 = i * CELL - m, x1 = x0 + CELL + 2 * m, z0 = j * CELL - m, z1 = z0 + CELL + 2 * m, out = [];
    for (const o of list) if (o.loose || o.plate || (o.r === undefined ? o.x1 >= x0 && o.x0 <= x1 && o.z1 >= z0 && o.z0 <= z1 : o.x + o.r >= x0 && o.x - o.r <= x1 && o.z + o.r >= z0 && o.z - o.r <= z1)) out.push(o);
    return out;
  }
  // Everything that could be within r metres of this spot, in the same order as the whole list
  function at(x, z, r = REACH) {
    if (list.length !== count || known !== moves || list[count - 1] !== last) forget(); if (!(r <= WIDE)) return list;
    const near = r <= REACH, cells = near ? short : long, i = cell(x), j = cell(z), k = i * 65536 + j; let l = cells.get(k); if (l) return l;
    if (cells.size > MANY) cells.clear(); cells.set(k, l = make(i, j, near ? REACH : WIDE)); return l;
  }
  return { list, at, forget, along: (a, b, m = 0) => at(a.x, a.z, Math.max(Math.abs(b.x - a.x), Math.abs(b.z - a.z)) + m) }; // along: what could be between two spots
}

// Three.js works out the place of every object again for every picture, also of the thousands in levels you are not in.
const big = o => { let n = 0, body = false; o.traverse(c => { n++; body ||= !!c.isSkinnedMesh; }); return n > 12 && !body; }; // others may ask where the head or hand of a hidden body is, so bodies always keep up
export function restful(scene) {
  const P = T.Object3D.prototype, whole = P.updateMatrixWorld;
  P.updateMatrix = function () {
    const p = this.position, q = this.quaternion, s = this.scale, w = this._was; if (w) {
      if (w.p === this.parent && w.x === p.x && w.y === p.y && w.z === p.z && w.a === q._x && w.b === q._y && w.c === q._z && w.d === q._w && w.i === s.x && w.j === s.y && w.k === s.z) return;
      w.p = this.parent; w.x = p.x; w.y = p.y; w.z = p.z; w.a = q._x; w.b = q._y; w.c = q._z; w.d = q._w; w.i = s.x; w.j = s.y; w.k = s.z;
    } else this._was = { p: this.parent, x: p.x, y: p.y, z: p.z, a: q._x, b: q._y, c: q._z, d: q._w, i: s.x, j: s.y, k: s.z };
    this.matrix.compose(p, q, s); this.matrixWorldNeedsUpdate = true;
  };
  scene.matrixAutoUpdate = false; scene.updateMatrixWorld = function (force) { // the scene itself never moves
    if (force) { whole.call(this, force); return; }
    for (const c of this.children) if (c.visible || !(c._rests ??= big(c))) c.updateMatrixWorld(false); else c.matrixWorldNeedsUpdate = true; // a hidden level catches up as soon as it shows
  };
}
