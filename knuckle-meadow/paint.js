// Finger painting: strokes of blood laid on the real triangles of the ground, trunks and rocks.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, random } = Math;

export function makePaint(scene, lite) {
  const MAX = lite ? 2500 : 5000, amount = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  const mat = new THREE.MeshStandardMaterial({ color: '#560205', roughness: .15, transparent: true, depthWrite: false });
  mat.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec3 aInk; varying vec3 vInk; varying vec2 vP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvInk = aInk; vP = position.xy * vec2(1., aInk.x);\n{ float l = length(mvPosition.xyz); mvPosition.xyz *= 1. - min(.5, (.006 + l * .0015) / l); gl_Position = projectionMatrix * mvPosition; }');   // nudge toward the eye so it never sinks into the surface
    s.fragmentShader = `varying vec3 vInk; varying vec2 vP;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); } float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vP; q.y -= clamp(q.y, -(vInk.x-1.)*.5, (vInk.x-1.)*.5); float d = length(q) * 2. + (n2(vP*5.+vInk.z)-.5)*.22, aa = fwidth(d) + .04;
        float streak = smoothstep(vInk.y-.25, vInk.y+.2, n2(vec2(vP.x*9.+vInk.z*3., vP.y*1.2+vInk.z))*.75 + .1);
        diffuseColor.a *= (1. - smoothstep(.92-aa, .92, d)) * (.1 + streak*.9); if (diffuseColor.a < .01) discard; diffuseColor.rgb *= .75 + .5*n2(vP*3.+vInk.z*2.);`);
  };
  const geo = new THREE.PlaneGeometry(1, 1), mesh = new THREE.InstancedMesh(geo, mat, MAX); geo.setAttribute('aInk', amount); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 1; scene.add(mesh);
  let next = 0, used = 0; const pens = new Map(), m = new THREE.Matrix4(), ex = V(), ey = V(), c = V();
  function lay(a, b, n, w, ink, far) { if (!far) api.onLay?.(a, b, n, w, ink);                                            // one rounded dab from a to b
    ey.subVectors(b, a); ey.addScaledVector(n, -ey.dot(n)); const len = ey.length(); if (len < 1e-4) { ey.set(1, 0, 0); if (Math.abs(n.x) > .8) ey.set(0, 0, 1); ey.addScaledVector(n, -ey.dot(n)); } ey.normalize(); ex.crossVectors(ey, n);
    c.addVectors(a, b).multiplyScalar(.5).addScaledVector(n, .003); m.makeBasis(ex.clone().multiplyScalar(w), ey.clone().multiplyScalar(len + w), n); m.setPosition(c); mesh.setMatrixAt(next, m); amount.setXYZ(next, (len + w) / w, ink, random() * 40);
    mesh.instanceMatrix.addUpdateRange(next * 16, 16); amount.addUpdateRange(next * 3, 3); mesh.instanceMatrix.needsUpdate = amount.needsUpdate = true; next = (next + 1) % MAX; used = min(MAX, used + 1); mesh.count = used;
  }

  /* nearby triangles, gathered again whenever you have moved */
  let tris = []; const mid = V(0, -999, 0), R = 2.3; const A = V(), B = V(), C = V(), q = V(), tri = new THREE.Triangle(), hitN = V(), hitP = V(); let sources = null;
  function gather(at) {
    if (mid.distanceTo(at) < .5) return; mid.copy(at); tris = [];
    sources ||= (() => { const o = []; scene.traverse(x => { if (x.userData.paint) { x.updateWorldMatrix(true, false); const g = x.geometry.index ? x.geometry.toNonIndexed() : x.geometry.clone(); g.applyMatrix4(x.matrixWorld); o.push(g.attributes.position.array); } }); return o; })();
    for (const P of sources) for (let i = 0; i < P.length; i += 9) {
      if (min(P[i], P[i + 3], P[i + 6]) > at.x + R || max(P[i], P[i + 3], P[i + 6]) < at.x - R || min(P[i + 2], P[i + 5], P[i + 8]) > at.z + R || max(P[i + 2], P[i + 5], P[i + 8]) < at.z - R || min(P[i + 1], P[i + 4], P[i + 7]) > at.y + R || max(P[i + 1], P[i + 4], P[i + 7]) < at.y - R) continue;
      const a = V(P[i], P[i + 1], P[i + 2]), b = V(P[i + 3], P[i + 4], P[i + 5]), d = V(P[i + 6], P[i + 7], P[i + 8]), n = V().crossVectors(b.clone().sub(a), d.clone().sub(a)); if (n.lengthSq() < 1e-12) continue; tris.push({ a, b, c: d, n: n.normalize() });
    }
  }
  /** Nearest surface to a point: within `out` metres in front of it, or up to .11 behind it. */
  function touch(p, out) {
    let best = .11, got = null; for (const t of tris) { const h = A.subVectors(p, t.a).dot(t.n); if (h > out || h < -.11) continue; tri.set(t.a, t.b, t.c).closestPointToPoint(p, q); const d = q.distanceTo(p); if (h > 0 && d > out + .012) continue; if (d < best) { best = d; got = t; hitP.copy(q); } }
    return got && { p: hitP, n: hitN.copy(got.n) };
  }
  const ray = new THREE.Ray();
  function aim(o, d, far) { let best = far, got = null; ray.set(o, d); for (const t of tris) { const h = ray.intersectTriangle(t.a, t.b, t.c, true, q); if (!h) continue; const l = q.distanceTo(o); if (l < best) { best = l; got = { p: q.clone(), n: t.n }; } } return got; }

  const api = {
    lay, mesh, gather, touch, aim, get count() { return used; },
    /** Returns metres drawn since the last call for this pen. */
    draw(pen, p, n, w, ink) {
      const s = pens.get(pen); if (!s || s.p.distanceTo(p) > .3 || s.n.dot(n) < .2) { pens.set(pen, { p: p.clone(), n: n.clone() }); lay(p, p, n, w, ink); return .01; }
      const l = s.p.distanceTo(p); if (l < .009) return 0; const steps = Math.ceil(l / .05), a = s.p.clone(), b = V(), u = V(); for (let i = 1; i <= steps; i++) { b.lerpVectors(s.p, p, i / steps); let f = n; if (steps > 1) { const t = touch(b, .05); if (t) { b.copy(t.p); f = u.copy(t.n); } } lay(a, b, f, w * (.92 + random() * .16), ink); a.copy(b); }
      s.p.copy(p); s.n.copy(n); return l;
    },
    lift(pen) { pens.delete(pen); }, clear() { next = used = mesh.count = 0; pens.clear(); }
  }; return api;
}
