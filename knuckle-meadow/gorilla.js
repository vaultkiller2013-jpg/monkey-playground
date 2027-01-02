// The gorilla: sculpted from distance fields, then turned into a smooth cartoon mesh.
// Every part is its own node so the arms can be posed freely.
import * as THREE from 'three';

const { abs, min, max, sqrt, hypot, floor } = Math;
export const ARM = { upper: 0.46, fore: 0.46, shoulder: new THREE.Vector3(0.3, -0.27, 0.05) };

/* ---------- distance-field helpers ---------- */
export const ell = (x, y, z, c, r) => {
  const a = x - c[0], b = y - c[1], d = z - c[2];
  const k0 = hypot(a / r[0], b / r[1], d / r[2]);
  const k1 = hypot(a / (r[0] * r[0]), b / (r[1] * r[1]), d / (r[2] * r[2]));
  return k1 < 1e-6 ? -min(...r) : k0 * (k0 - 1) / k1;
};
export const cap = (x, y, z, a, b, r1, r2 = r1) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = max(0, min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
};
export const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const carve = (a, b, k) => -join(-a, b, k);

/* ---------- surface nets: distance field -> smooth mesh ---------- */
export const fade = (d, w = .007) => { const t = max(0, min(1, .5 - d / (2 * w))); return t * t * (3 - 2 * t); };   // 1 inside, 0 outside, soft edge
const oval = (x, y, cx, cy, rx, ry) => (hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry);

export function sculpt(f, lo, hi, cell, region) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++)
    v[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const id = new Map(), pts = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2, p = [0, 0, 0], q = [0, 0, 0], u = (ax + 1) % 3, w = (ax + 2) % 3;
      p[u] = q[u] = e & 1; p[w] = q[w] = (e >> 1) & 1; q[ax] = 1;
      const a = v[at(i + p[0], j + p[1], k + p[2])], b = v[at(i + q[0], j + q[1], k + q[2])];
      if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b);
      sx += p[0] + (q[0] - p[0]) * t; sy += p[1] + (q[1] - p[1]) * t; sz += p[2] + (q[2] - p[2]) * t; c++;
    }
    if (!c) continue;
    id.set(at(i, j, k), pts.length);
    pts.push([lo[0] + (i + sx / c) * cell, lo[1] + (j + sy / c) * cell, lo[2] + (k + sz / c) * cell]);
  }
  // Settle every point onto the true surface and take the normal from the field itself, so it shades smooth.
  const e = cell * .35, nor = [], skin = [], silver = [], ix = [], grad = p => {
    const g = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)], l = hypot(...g) || 1;
    return g.map(q => q / l);
  };
  for (const p of pts) {
    for (let r = 0; r < 3; r++) { const g = grad(p), d = max(-cell, min(cell, f(...p))) * .8; for (let i = 0; i < 3; i++) p[i] -= g[i] * d; }
    nor.push(...grad(p)); const w = region(...p); skin.push(w[0]); silver.push(w[1]);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = v[at(i, j, k)] < 0;
    for (let ax = 0; ax < 3; ax++) {
      const o = [0, 0, 0]; o[ax] = 1;
      if (a === (v[at(i + o[0], j + o[1], k + o[2])] < 0)) continue;
      const u = [0, 0, 0], w = [0, 0, 0]; u[(ax + 1) % 3] = 1; w[(ax + 2) % 3] = 1;
      const q = [id.get(at(i - u[0] - w[0], j - u[1] - w[1], k - u[2] - w[2])), id.get(at(i - w[0], j - w[1], k - w[2])), id.get(at(i, j, k)), id.get(at(i - u[0], j - u[1], k - u[2]))];
      if (q.some(x => x === undefined)) continue;
      if (!a) q.reverse();
      ix.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(nor.length), 3));
  g.setIndex(ix); g.userData = { skin, silver };
  return g;
}

/* ---------- the sculpt itself (forward is -Z, origin is the middle of the head) ---------- */
export function headField(X, y, z) {
  const x = abs(X);
  let d = ell(x, y, z, [0, .065, .045], [.2, .185, .19]);
  d = join(d, ell(x, y, z, [.1, -.065, -.01], [.115, .1, .135]), .1);              // round cheeks
  d = join(d, ell(x, y, z, [0, -.075, -.14], [.14, .088, .11]), .06);              // big soft muzzle
  d = join(d, cap(x, y, z, [0, .115, -.13], [.09, .118, -.108], .036), .06);       // brow
  d = join(d, ell(x, y, z, [0, -.022, -.243], [.052, .03, .028]), .03);            // button nose
  let ear = ell(x, y, z, [.222, .055, .05], [.056, .066, .034]);
  ear = carve(ear, ell(x, y, z, [.23, .055, .012], [.034, .042, .024]), .02);
  d = join(d, ear, .025);
  d = join(d, cap(X, y, z, [0, .225, .03], [.012, .295, -.03], .055, .024), .05);  // tuft of hair
  d = join(d, cap(X, y, z, [-.03, .22, .06], [-.062, .272, .035], .045, .021), .04);
  return d;
}
export const headRegion = (X, y, z) => {
  const x = abs(X), mask = join(oval(x, y, .07, .06, .083, .08), oval(x, y, 0, -.078, .158, .1), .05);
  const ear = z < .045 ? fade(oval(x, y, .232, .055, .034, .044)) : 0;
  return [max(ear, z < .01 ? fade(mask) : 0), 0];
};
export function bodyField(X, y, z) {
  const x = abs(X);
  let d = ell(x, y, z, [0, -.41, .05], [.27, .24, .205]);                          // chest
  d = join(d, ell(x, y, z, [0, -.18, .06], [.15, .14, .135]), .14);                // neck
  d = join(d, ell(x, y, z, [.265, -.285, .05], [.135, .13, .13]), .12);            // shoulders
  return join(d, ell(x, y, z, [0, -.645, .03], [.245, .215, .215]), .16);          // round belly
}
export const bodyRegion = (X, y, z) => {
  const x = abs(X);
  return [z < 0 ? fade(join(oval(x, y, .075, -.4, .12, .1), oval(x, y, 0, -.6, .165, .175), .07), .024) : 0, z > .06 ? fade(oval(x, y, 0, -.47, .215, .2), .04) : 0];
};
// Arm pieces hang down -Y from their joint.
const upperField = (x, y, z) => join(cap(x, y, z, [0, 0, 0], [0, -ARM.upper, 0], .108, .09), ell(x, y, z, [0, -.16, 0], [.114, .16, .112]), .08);
const foreField = (x, y, z) => join(cap(x, y, z, [0, 0, 0], [0, -ARM.fore, 0], .09, .076), ell(x, y, z, [0, -.3, .005], [.122, .17, .118]), .08);
// Chunky cartoon hand: palm faces -Y, three fingers run along -Z, thumb to one side.
function handField(x, y, z) {
  let d = ell(x, y, z, [0, .014, .01], [.1, .056, .095]);
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * .064, len = [.135, .155, .13][i], mid = [a * 1.22, .026, -.06 - len * .5], tip = [a * 1.34, -.01, -.06 - len];
    d = join(d, min(cap(x, y, z, [a, .022, -.045], mid, .035, .0355), cap(x, y, z, mid, tip, .0355, .034)), .022);
  }
  return join(d, cap(x, y, z, [.06, .004, .015], [.132, -.004, -.055], .036, .033), .035);
}

/* ---------- build ---------- */
export const FURS = { Charcoal: '#4a4856', Cocoa: '#6b4330', Ember: '#c4512d', Honey: '#dc9a33', Moss: '#5f8a3a', Lagoon: '#2b87a3', Plum: '#7d4a9c', Snow: '#dfe3e6' };

/** Eyes, lids, brows, mouth and nostrils, shared by the player and the dummy. */
export function addFace(head) {
  // Eyes: amber iris, dark pupil, a catch-light, and lids that can blink.
  const ball = (r, c, rough, em = 0) => new THREE.Mesh(new THREE.SphereGeometry(r, r > .02 ? 48 : 12, r > .02 ? 32 : 8), new THREE.MeshStandardMaterial({ color: c, roughness: rough, emissive: c, emissiveIntensity: em }));
  const eyes = [], lids = [], lidMat = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), browMat = new THREE.MeshStandardMaterial({ roughness: .8 });
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.name = s < 0 ? 'Eye_L' : 'Eye_R'; e.position.set(s * .073, .056, -.14); e.rotation.y = s * -.1; head.add(e);
    e.add(ball(.058, '#fffdf6', .25, .12));
    const iris = ball(.037, '#b5651d', .3, .12); iris.position.z = -.0255; e.add(iris);
    const pupil = ball(.027, '#140c0a', .15); pupil.position.z = -.0385; e.add(pupil);
    for (const [r, x, y] of [[.0095, .013, .016], [.005, -.011, -.011]]) { const g = ball(r, '#ffffff', .1, 1); g.position.set(x, y, -.0385 - sqrt(.027 * .027 - x * x - y * y)); e.add(g); }
    const lid = new THREE.Mesh(new THREE.SphereGeometry(.0655, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lidMat); lid.name = 'Lid'; lid.position.copy(e.position); lid.rotation.set(.72, 0, s * -.16); head.add(lid);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(.0165, .062, 6, 12), browMat); brow.name = 'Brow'; brow.position.set(s * .078, .145, -.152); brow.rotation.set(0, s * -.45, Math.PI / 2 + s * .2); head.add(brow);
    eyes.push(e); lids.push(lid);
  }
  // Mouth and nostrils are laid exactly on the sculpted surface.
  const onFace = (x, y) => { let z = -.4; for (let i = 0; i < 40; i++) z += headField(x, y, z) * .6; return new THREE.Vector3(x, y, z - .005); };
  const dark = new THREE.MeshStandardMaterial({ color: '#1d1214', roughness: .7 }), line = [];
  for (let i = -8; i <= 8; i++) { const t = i / 8; line.push(onFace(t * .096, -.118 + t * t * .036 + max(0, t) * .01)); }
  const mouth = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 32, .0058, 8), dark); mouth.name = 'Mouth'; head.add(mouth);
  for (const p of [line[0], line[16]]) { const end = new THREE.Mesh(new THREE.SphereGeometry(.0078, 10, 8), dark); end.position.copy(p); mouth.add(end); }
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(.0115, 12, 8), dark); n.name = 'Nostril'; n.scale.set(1.15, .8, .5); n.position.copy(onFace(s * .02, -.032)); n.position.z += .003; head.add(n); }
  return { eyes, lids, lidMat, browMat, ball };
}
export const skinTone = (base, out) => out.set('#dba47c').lerp(base, .14);
export const silverTone = (base, out) => { const l = base.getHSL({}).l; return out.copy(base).lerp(new THREE.Color(l > .7 ? '#8d98a5' : '#d3d6da'), .68); };

export function makeGorilla() {
  const root = new THREE.Group(); root.name = 'Gorilla';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 });
  // A soft bright edge where the surface turns away, like a cartoon render.
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6); outgoingLight += (diffuseColor.rgb * 1.1 + .05) * rim * .85;\n#include <opaque_fragment>'); };
  const geos = [];
  const part = (name, parent, geo) => {
    const g = new THREE.Group(); g.name = name; parent.add(g);
    const m = new THREE.Mesh(geo, mat); m.name = name + '_mesh'; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m);
    if (!geos.includes(geo)) geos.push(geo);
    return g;
  };
  const body = part('Body', root, sculpt(bodyField, [-.5, -.95, -.32], [.5, .06, .4], .032, bodyRegion));
  const head = part('Head', root, sculpt(headField, [-.33, -.25, -.33], [.33, .38, .3], .0135, headRegion));

  const { eyes, lids, lidMat, browMat, ball } = addFace(head);
  const upG = sculpt(upperField, [-.19, -.62, -.2], [.19, .17, .19], .03, () => [0, 0]);
  const foG = sculpt(foreField, [-.19, -.6, -.19], [.19, .15, .19], .03, () => [0, 0]);
  const haG = sculpt(handField, [-.16, -.09, -.29], [.2, .11, .15], .0135, (x, y, z) => [fade(z - .05, .012), 0]);
  const arms = [-1, 1].map(s => {
    const t = s < 0 ? '_L' : '_R';
    const upper = part('UpperArm' + t, root, upG), fore = part('Forearm' + t, root, foG), hand = part('Hand' + t, root, haG);
    hand.children[0].scale.x = -s * 1.12; hand.children[0].scale.y = hand.children[0].scale.z = 1.12;
    upper.rotation.order = 'YXZ';
    return { s, upper, fore, hand };
  });

  // A woven grass bracelet on the left wrist, with a little daisy.
  const band = new THREE.Group(); band.name = 'GrassBand'; band.position.set(0, -.37, .003);
  for (const [y, c] of [[.013, '#a4d63f'], [-.013, '#7dbb35']]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.116, .0165, 12, 36), new THREE.MeshStandardMaterial({ color: c, roughness: .8 })); t.rotation.x = Math.PI / 2; t.position.y = y; band.add(t); }
  for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI * 2, m = i === 6, p = ball(m ? .016 : .0155, m ? '#ffc928' : '#ffffff', .7); p.position.set(-.136, m ? 0 : Math.sin(a) * .024, m ? 0 : Math.cos(a) * .024); p.scale.x = m ? .8 : .5; band.add(p); }
  arms[0].fore.add(band);

  const c = new THREE.Color(), base = new THREE.Color(), silver = new THREE.Color(), skin = new THREE.Color();
  function setFur(hex) {
    base.set(hex); const l = base.getHSL({}).l;
    silver.copy(base).lerp(c.set(l > .7 ? '#8d98a5' : '#d3d6da'), .68);
    skin.set('#dba47c').lerp(base, .14);
    lidMat.color.copy(skin).multiplyScalar(.86); browMat.color.copy(base).multiplyScalar(l > .7 ? .5 : .6);
    for (const g of geos) {
      const a = g.attributes.color, w = g.userData;
      for (let i = 0; i < w.skin.length; i++) { c.copy(base).lerp(silver, w.silver[i]).lerp(skin, w.skin[i]); a.setXYZ(i, c.r, c.g, c.b); }
      a.needsUpdate = true;
    }
  }
  /** Red up the hands. Picking a fur colour washes them. */
  function bloody(k) {
    const a = haG.attributes.color, p = haG.attributes.position; c.set('#5e0206');
    for (let i = 0; i < a.count; i++) { const n = .5 + .5 * Math.sin(p.getX(i) * 70 + p.getZ(i) * 43) * Math.sin(p.getZ(i) * 61 - p.getX(i) * 29), t = min(1, k * n * (p.getZ(i) < -.03 ? 1.5 : .8)); base.fromBufferAttribute(a, i).lerp(c, t); a.setXYZ(i, base.r, base.g, base.b); }
    a.needsUpdate = true;
  }
  setFur(FURS.Charcoal);
  return { root, body, head, eyes, lids, arms, setFur, bloody };
}

/* ---------- two-bone arm pose, all in world space ---------- */
const S = new THREE.Vector3(), E = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
function aim(node, from, to, hint, len) {
  Y.subVectors(from, to); const d = Y.length(); Y.divideScalar(d || 1);
  Z.copy(hint).addScaledVector(Y, -hint.dot(Y)).normalize(); X.crossVectors(Y, Z);
  node.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  node.position.copy(from); node.scale.set(1, d / len, 1);
}
/** shoulder, wrist: world positions. pole: direction the elbow bends toward. */
export function poseArm(arm, shoulder, wrist, pole) {
  S.copy(shoulder); D.subVectors(wrist, S);
  const len = max(.05, D.length()), k = max(1, len / ((ARM.upper + ARM.fore) * .985)), a = ARM.upper * k, b = ARM.fore * k;
  D.divideScalar(len);
  const along = (a * a - b * b + len * len) / (2 * len), out = sqrt(max(0, a * a - along * along));
  P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  E.copy(S).addScaledVector(D, along).addScaledVector(P, out);
  aim(arm.upper, S, E, P, ARM.upper); aim(arm.fore, E, wrist, P, ARM.fore);
}
