// Dead weight: the whole gorilla tips over and its arms go limp. Also small helpers for drawing many gorillas cheaply.
import * as THREE from 'three';
import { poseArm, ARM, K } from './gorilla.js?v=13';
import { height } from './world.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), down = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2), { min, max, exp, random } = Math;

/** ape.root normally sits at the origin and its pieces are placed in the world; while it is down the root itself tumbles and the pieces ride along. */
export function makeRag(ape, hands, kit) {
  const R = ape.root, T = { node: R, kind: 'corpse', com: V(0, -.3, 0), k: 1, I: .05, v: V(), w: V(), still: 0, bleed: -99, small: false, col: [] }, H = [0, 1].map(() => ({ p: V(), v: V() })), sh = V(), wr = V(), w = V(), pole = V(), inv = new THREE.Quaternion();
  const rag = {
    on: false, t: 0, at: T.node.position,
    start(v) {
      if (rag.on) return; rag.on = true; rag.t = 0; const at = ape.body.position.clone(), all = new Set([...R.children, ape.head, ape.body, ...ape.arms.flatMap(a => [a.upper, a.fore, a.hand])]); ape.arms.forEach((a, k) => { H[k].p.copy(a.hand.position); H[k].v.copy(v); });
      for (const n of all) n.position.sub(at); R.position.copy(at); R.quaternion.identity(); T.col = [[V(0, .03, 0), .16], ...hands.trunk.body.col.map(([l, r]) => [l.clone().multiplyScalar(K).applyQuaternion(ape.body.quaternion), r * K])]; T.v.copy(v).clampLength(0, 5); T.w.set(v.z * 1.5 + random() - .5, random() * 3 - 1.5, -v.x * 1.5 + random() - .5); T.still = 0; kit.sync(T); R.updateMatrixWorld(true); hands.sync();
    },
    step(dt) {
      if (!rag.on) return; rag.t += dt; if (T.still > 25 && rag.t > 2.5) return; kit.tumble(T, dt); R.updateMatrixWorld(true); inv.copy(R.quaternion).invert();
      ape.arms.forEach((a, k) => {
        sh.copy(ARM.shoulder); sh.x *= a.s; sh.applyQuaternion(ape.body.quaternion).add(ape.body.position); const q = H[k]; w.copy(sh); R.localToWorld(w); q.v.y -= 9.8 * dt; q.v.multiplyScalar(exp(-1.5 * dt)); wr.copy(q.p); q.p.addScaledVector(q.v, dt); const fl = height(q.p.x, q.p.z) + .05; if (q.p.y < fl) q.p.y = fl; const d = q.p.distanceTo(w); if (d > .74) q.p.sub(w).multiplyScalar(.74 / d).add(w); q.v.subVectors(q.p, wr).divideScalar(dt).clampLength(0, 8);
        wr.copy(q.p); R.worldToLocal(wr); pole.set(a.s * .5, -.3, .8).applyQuaternion(ape.body.quaternion); poseArm(a, sh, wr, pole.normalize()); a.hand.quaternion.copy(a.fore.quaternion).multiply(down); a.hand.position.copy(wr).add(w.set(0, -.02, -.06).applyQuaternion(a.hand.quaternion));
      }); hands.sync();
    },
    stop() { rag.on = false; R.position.set(0, 0, 0); R.quaternion.identity(); R.updateMatrixWorld(true); }
  }; return rag;
}

/** Everything under a node as one mesh with a colour per point. skip(mesh): leave it alone. */
export function merged(node, skip = () => false, mat) {
  const P = [], N = [], C = [], ix = [], v = V(), n3 = new THREE.Matrix3(), m = new THREE.Matrix4(), inv = new THREE.Matrix4(); node.updateWorldMatrix(true, true); inv.copy(node.matrixWorld).invert(); const took = [];
  node.traverse(o => { if (!o.isMesh || skip(o)) return; took.push(o); m.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m); const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, b = P.length / 3, mt = Array.isArray(o.material) ? o.material[0] : o.material, c = mt.color; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); } if (g.index) for (const i of g.index.array) ix.push(b + i); else for (let i = 0; i < p.count; i++) ix.push(b + i); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); const out = new THREE.Mesh(g, mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45 })); out.took = took; return out;
}
