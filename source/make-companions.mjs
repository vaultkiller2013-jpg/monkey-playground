// Makes companion-model.js: the shapes of the five companions the coin shop sells (companion.js moves and draws them).
//   node source/make-companions.mjs
// Each animal is a set of soft lumps that melt into each other, one or more for every bone. This turns the lumps into one skin,
// paints it, and adds the hard parts: eyes, nose, mouth, whiskers, collar. +z is ahead, +y is up, and lengths are in metres.
import { writeFileSync } from 'node:fs';
import * as T from '../lib/three.core.min.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep, max, min, abs, hypot, exp, PI, sin, cos } = { ...T.MathUtils, ...Object.fromEntries(['max', 'min', 'abs', 'hypot', 'exp', 'PI', 'sin', 'cos'].map(k => [k, Math[k]])) };
const rgb = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; }, mix = (a, b, k) => a.map((n, i) => lerp(n, b[i], clamp(k, 0, 1)));

// ---- lumps
const cone = (bone, a, b, ra, rb, o = {}) => ({ bone, a, b, ra, rb, k: .02, ...o }), egg = (bone, c, r, o = {}) => ({ bone, c, r, k: .02, ...o });
const pair = f => [f(1, 'L'), f(-1, 'R')].flat();
function far(p, x, y, z) {
  if (p.c) { let a = x - p.c[0], b = y - p.c[1], c = z - p.c[2]; if (p.turn) { const m = p.m ??= new T.Matrix4().makeRotationFromEuler(new T.Euler(...p.turn, 'YXZ')).elements, q = [a * m[0] + b * m[1] + c * m[2], a * m[4] + b * m[5] + c * m[6], a * m[8] + b * m[9] + c * m[10]]; [a, b, c] = q; } const [r, s, t] = p.r, k0 = hypot(a / r, b / s, c / t), k1 = hypot(a / r / r, b / s / s, c / t / t); return k0 < 1e-6 ? -min(r, s, t) : k0 * (k0 - 1) / k1; }
  let X = x, Y = y, Z = z; if (p.flat) { const [n, s] = p.flat, d = ((x - p.a[0]) * n[0] + (y - p.a[1]) * n[1] + (z - p.a[2]) * n[2]) * (s - 1); X += n[0] * d; Y += n[1] * d; Z += n[2] * d; }
  const bx = p.b[0] - p.a[0], by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2], ax = X - p.a[0], ay = Y - p.a[1], az = Z - p.a[2], h = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz), 0, 1); return hypot(ax - bx * h, ay - by * h, az - bz * h) - lerp(p.ra, p.rb, h);
}
const field = list => (x, y, z) => { let d = 1; for (const p of list) { const q = far(p, x, y, z), k = p.k; if (p.cut) { const h = clamp(.5 - .5 * (d + q) / k, 0, 1); d = lerp(d, -q, h) + k * h * (1 - h); continue; } const h = clamp(.5 + .5 * (d - q) / k, 0, 1); d = lerp(d, q, h) - k * h * (1 - h); } return d; };

// ---- lumps to a skin: one point in every small box that the surface goes through (surface nets). The boxes are smaller where fine is
function steps(lo, hi, size) { const out = [lo]; while (out.at(-1) < hi) out.push(out.at(-1) + size(out.at(-1))); return out; }
function skin(list, cell, fine) {
  const f = field(list), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of list) for (let i = 0; i < 3; i++) for (const q of p.c ? [[p.c[i], max(...p.r)]] : [[p.a[i], p.ra], [p.b[i], p.rb]]) { lo[i] = min(lo[i], q[0] - q[1] - .02); hi[i] = max(hi[i], q[0] + q[1] + .02); }
  const ax = [0, 1, 2].map(i => steps(lo[i], hi[i], s => { for (const [n, a, b, k] of fine) if (n === i && s > a && s < b) return cell * k; return cell; })), [nx, ny, nz] = ax.map(a => a.length), V = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(ax[0][i], ax[1][j], ax[2][k]);
  const id = new Map(), pos = [], idx = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const c = [0, 1, 2, 3, 4, 5, 6, 7].map(n => V[at(i + (n & 1), j + (n >> 1 & 1), k + (n >> 2))]); if (c.every(n => n < 0) || c.every(n => n >= 0)) continue; let s = [0, 0, 0], m = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); m++; [0, 1, 2].forEach(q => { const g = [i, j, k][q], pa = ax[q][g + (a >> q & 1)], pb = ax[q][g + (b >> q & 1)]; s[q] += lerp(pa, pb, t); }); } id.set(at(i, j, k), pos.length / 3); pos.push(...s.map(n => n / m)); }
  const quad = (a, b, c, d, turn) => { [a, b, c, d] = [a, b, c, d].map(n => id.get(n)); turn ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = V[at(i, j, k)] < 0; if (o !== V[at(i + 1, j, k)] < 0) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !o); if (o !== V[at(i, j + 1, k)] < 0) quad(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !o); if (o !== V[at(i, j, k + 1)] < 0) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !o); }
  return { f, pos, idx };
}
const slope = (f, x, y, z, e = .0015) => [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)].map(n => n / (2 * e));
const onto = (f, p, n = 6) => { let [x, y, z] = p; for (let i = 0; i < n; i++) { const d = f(x, y, z), g = slope(f, x, y, z), l = max(.05, g[0] ** 2 + g[1] ** 2 + g[2] ** 2); x -= d * g[0] / l; y -= d * g[1] / l; z -= d * g[2] / l; } return [x, y, z]; };

// ---- one animal. bones: name, parent, place. paint(p, n, bone) gives [color, fur, rough]
function animal({ bones, lumps, cell, fine = [], paint, hard, soft = .012 }) {
  const names = bones.map(b => b[0]), B = n => { const i = names.indexOf(n); if (i < 0) throw Error('no bone ' + n); return i; }, S = skin(lumps, cell, fine), out = { pos: [], nor: [], tint: [], fuzz: [], si: [], sw: [], idx: S.idx.slice() }; const own = lumps.filter(p => !p.cut).map(p => ({ p, b: B(p.bone) }));
  for (let i = 0; i < S.pos.length; i += 3) {
    const p = onto(S.f, S.pos.slice(i, i + 3)), g = slope(S.f, ...p), l = hypot(...g) || 1, n = g.map(q => q / l), near = new Map(); for (const { p: q, b } of own) { const d = far(q, ...p); if (d < (near.get(b) ?? 1e9)) near.set(b, d); }
    const [a, b] = [...near].sort((x, y) => x[1] - y[1]), w = b ? 1 / (1 + exp(-(b[1] - a[1]) / soft)) : 1, [c, fur, rough] = paint(p, n, names[a[0]]); out.pos.push(...p); out.nor.push(...n); out.tint.push(...c, rough); out.fuzz.push(fur); out.si.push(a[0], b?.[0] ?? 0); out.sw.push(w);
  }
  // hard parts. c: a color, or a function of the place on the part before it was put where it belongs
  const add = (g, bone, c, rough = .5, m, two) => {
    const q = g.attributes.position, col = []; for (let i = 0; i < q.count; i++) col.push(typeof c === 'function' ? c(q.getX(i), q.getY(i), q.getZ(i), i) : typeof c === 'number' ? rgb(c) : c); if (m) g.applyMatrix4(m); g.computeVertexNormals(); const N = g.attributes.normal, put = s => { const o = out.pos.length / 3; for (let i = 0; i < q.count; i++) { out.pos.push(q.getX(i), q.getY(i), q.getZ(i)); out.nor.push(N.getX(i) * s, N.getY(i) * s, N.getZ(i) * s); out.tint.push(...col[i], rough); out.fuzz.push(0); if (Array.isArray(bone)) { const [a, b, w] = bone[0](i); out.si.push(B(a), B(b)); out.sw.push(w); } else { out.si.push(B(bone), 0); out.sw.push(1); } } const I = g.index?.array ?? Array.from({ length: q.count }, (_, i) => i); for (let i = 0; i < I.length; i += 3) out.idx.push(...(s > 0 ? [I[i], I[i + 1], I[i + 2]] : [I[i], I[i + 2], I[i + 1]]).map(n => n + o)); }; put(1); if (two) put(-1);
  };
  const place = (at, way = [0, 0, 1], s = [1, 1, 1]) => new T.Matrix4().compose(v(...at), new T.Quaternion().setFromUnitVectors(v(0, 0, 1), v(...way).normalize()), v(...s));
  const H = { add, place, f: S.f, onto: p => onto(S.f, p), normal: p => { const g = slope(S.f, ...p), l = hypot(...g); return g.map(q => q / l); },
    ball: (bone, at, r, c, rough, way) => add(new T.SphereGeometry(1, 14, 10), bone, c, rough, place(at, way, r)),
    line: (bone, pts, r, c, rough = .6, rows = 24) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => v(...p))), rows, r, 5), bone, c, rough),
    // an eye that looks along way: pupil, iris, a dark rim and a little white. slit: a cat's pupil
    eye(bone, at, r, way, iris, { pupil = .62, ring = 1.0, white = 0xf6f1e6, slit = 1 } = {}) {
      const rows = [0, .25, pupil * .7, pupil - .02, pupil + .02, (pupil + ring) / 2, ring - .05, ring + .01, ring + .09, ring + .12, 1.5, 1.9, 2.5, PI], n = 22, P = [], I = [], C = [], d = rgb(0x0b0807), ir = rgb(iris); rows.forEach((a, i) => { for (let j = 0; j <= n; j++) { const t = j / n * PI * 2, q = a <= pupil + .03 && slit < 1 ? lerp(1, slit, abs(sin(t)) < 2 ? 1 : 0) : 1; let x = sin(a) * cos(t), y = sin(a) * sin(t); if (q < 1) x *= q; P.push(x, y, Math.sqrt(max(0, 1 - x * x - y * y)) * (a > PI / 2 ? -1 : 1)); C.push(a < pupil ? d : a < ring ? mix(ir, ir.map(k => k * .45), (a - pupil) / (ring - pupil) * .9 - .1 + max(0, sin(t)) * .35) : a < ring + .1 ? d : rgb(white)); if (i && j < n) { const k = i * (n + 1) + j; I.push(k - n - 1, k, k - n, k - n, k, k + 1); } } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); const M = place(at, way, [r, r, r]); add(g, bone, (x, y, z, i) => C[i], .06, M); for (const [x, y, k] of [[.3, .42, .2], [-.28, -.3, .09]]) add(new T.CircleGeometry(k, 12), bone, 0xffffff, .3, new T.Matrix4().multiplyMatrices(M, place([x * 1.02, y * 1.02, Math.sqrt(1 - x * x - y * y) * 1.02], [x, y, Math.sqrt(1 - x * x - y * y)])));
    },
    whisker(bone, a, b, r, c) { const p = v(...a), q = v(...b), m = p.clone().add(q).multiplyScalar(.5); m.y += p.distanceTo(q) * .1; add(new T.TubeGeometry(new T.CatmullRomCurve3([p, m, q]), 5, r, 3), bone, c, .5); },
    ring(bone, at, R, t, tilt, c, rough, sx = 1) { add(new T.TorusGeometry(R, t, 8, 36).rotateX(PI / 2).scale(sx, 1.7, 1).rotateX(tilt).translate(...at), bone, c, rough); },
  };
  hard(H); return { bones: bones.map(([n, p, at]) => [n, p ? B(p) : -1, ...at]), ...out };
}

// ---- four legs and a tail. Joints are given once, and the other side mirrors them
const legs = ({ fore, hind }) => pair((s, S) => [...['U', 'L', 'F'].map((k, i) => [`fore${k}${S}`, i ? `fore${'UL'[i - 1]}${S}` : 'chest', [s * fore[i][0], fore[i][1], fore[i][2]]]), ...['U', 'L', 'F'].map((k, i) => [`hind${k}${S}`, i ? `hind${'UL'[i - 1]}${S}` : 'pelvis', [s * hind[i][0], hind[i][1], hind[i][2]]])]);
const m = (s, p) => [s * p[0], p[1], p[2]], tails = pts => pts.slice(0, -1).map((p, i) => [`tail${i}`, i ? `tail${i - 1}` : 'pelvis', p]), tailLumps = (pts, r) => pts.slice(0, -1).map((p, i) => cone(`tail${i}`, p, pts[i + 1], r[i], r[i + 1], { k: .012 }));
const legLumps = (J, R, paw, k = .03) => pair(s => ['fore', 'hind'].flatMap(n => { const [a, b, c] = J[n], r = R[n], S = s > 0 ? 'L' : 'R', p = paw[n]; return [cone(`${n}U${S}`, m(s, a), m(s, b), r[0], r[1], { k: n === 'hind' ? .045 : k }), cone(`${n}L${S}`, m(s, b), m(s, c), r[1], r[2], { k: .02 }), cone(`${n}F${S}`, m(s, c), m(s, p.heel), r[2], p.r, { k: .012 }), egg(`${n}F${S}`, m(s, p.at), p.size, { k: .014 }), ...(p.toes ?? []).map(([x, z, q]) => egg(`${n}F${S}`, [s * p.at[0] + x, q * .92, p.at[2] + z], [q, q * .9, q * 1.25], { k: .005 }))]; }));

// ==== the tiger
function tiger() {
  const J = { fore: [[.062, .315, .195], [.066, .195, .172], [.066, .072, .192]], hind: [[.056, .325, -.185], [.072, .2, -.128], [.068, .098, -.232]] }, tail = [[0, .355, -.27], [0, .275, -.35], [0, .2, -.42], [0, .172, -.51], [0, .215, -.585]], toes = [[-.021, .03, .0135], [-.007, .038, .0145], [.008, .038, .0145], [.022, .03, .0135]];
  const O = rgb(0xe8791a), D = rgb(0xc65a0c), W = rgb(0xfff3e0), INK = rgb(0x140d0a), PINK = rgb(0xd98a7c);
  return animal({ cell: .0145, fine: [[2, .3, .56, .62], [1, .41, .62, .68]],
    bones: [['pelvis', null, [0, .33, -.17]], ['chest', 'pelvis', [0, .345, .02]], ['neck', 'chest', [0, .39, .2]], ['head', 'neck', [0, .465, .315]], ...pair((s, S) => [[`ear${S}`, 'head', [s * .062, .565, .352]], [`eye${S}`, 'head', [s * .037, .509, .436]]]), ...tails(tail), ...legs(J), ['jaw', 'head', [0, .455, .4]]],
    lumps: [egg('chest', [0, .335, .15], [.082, .102, .125]), egg('chest', [0, .325, .02], [.08, .092, .14], { k: .05 }), egg('pelvis', [0, .33, -.13], [.078, .092, .13], { k: .05 }), cone('neck', [0, .375, .2], [0, .455, .3], .078, .07, { k: .05 }),
      egg('head', [0, .497, .362], [.084, .078, .08], { k: .03 }), ...pair(s => [egg('head', [s * .052, .468, .372], [.043, .046, .045], { k: .025 }), egg('head', [s * .02, .467, .454], [.027, .022, .027], { k: .012 }), egg('head', [s * .035, .529, .42], [.026, .013, .022], { k: .014 }), egg('head', [s * .039, .508, .449], [.019, .017, .016], { k: .008, cut: true })]),
      cone('head', [0, .512, .4], [0, .49, .458], .03, .018, { k: .02 }), egg('jaw', [0, .444, .437], [.023, .015, .026], { k: .012 }), ...pair((s, S) => [egg(`ear${S}`, [s * .064, .573, .35], [.031, .032, .013], { turn: [-.15, s * .35, -s * .35], k: .014 }), egg(`ear${S}`, [s * .066, .577, .366], [.02, .021, .01], { turn: [-.15, s * .35, -s * .35], k: .006, cut: true })]),
      ...tailLumps(tail, [.026, .021, .019, .019, .02]), ...legLumps(J, { fore: [.053, .036, .027], hind: [.068, .04, .023] }, { fore: { heel: [.066, .034, .197], r: .027, at: [.066, .024, .217], size: [.031, .023, .034], toes }, hind: { heel: [.068, .032, -.21], r: .024, at: [.068, .022, -.187], size: [.029, .021, .036], toes } })],
    paint(p, n, b) {
      const [x, y, z] = p, X = abs(x); let c = mix(O, D, smoothstep(y, .36, .44) * .5 * (b === 'chest' || b === 'pelvis')), w = 0, fur = 1, rough = .9;
      if (/chest|pelvis|neck/.test(b)) w = smoothstep(-n[1], .25, .7) * smoothstep(.36 - y, 0, .05) + (b === 'neck' || z > .2 ? smoothstep(n[2] - n[1] * .4, .55, .95) * smoothstep(.46 - y, 0, .04) : 0);
      if (/fore|hind/.test(b)) w = smoothstep(-n[0] * Math.sign(x), .2, .8) * .85 + smoothstep(.06 - y, 0, .03) * .55; if (b.startsWith('tail')) w = smoothstep(-n[1], .5, .9) * .5;
      if (b === 'head' || b === 'jaw' || /eye/.test(b)) { w = max(smoothstep(.478 - y, -.012, .012) * smoothstep(z, .36, .4), smoothstep(.024 - hypot((X - .036) * .8, y - .537, (z - .43) * .4), 0, .006), smoothstep(.034 - hypot(X - .066, y - .478, (z - .4) * .7), 0, .012), 1 - smoothstep(y, .425, .45)); fur = z > .465 ? .06 : z > .43 ? .25 : .7; const e = hypot(X - .0375, y - .508, (z - .436) * .8); if (z > .4 && e < .0225) { c = mix(INK, c, smoothstep(e, .0185, .0225)); w *= smoothstep(e, .019, .0225); fur = .05; } }
      if (b.startsWith('ear')) { const inner = n[2] > .25 && hypot(X - .066, y - .577) < .023; w = 0; if (inner) { c = mix(PINK, W, .35); fur = .3; } else if (n[2] < .2) c = hypot(X - .066, y - .578) < .013 ? W : INK; }
      c = mix(c, W, w); if (/F[LR]$/.test(b) && n[1] < -.75) { c = INK; fur = 0; } return [c, fur, rough];
    },
    hard(H) {
      pair((s, S) => { H.eye(`eye${S}`, [s * .0365, .507, .4315], .0158, [s * .16, .02, 1], 0xe0a21c, { pupil: .66, ring: 1.2, white: 0x1a100a }); for (let i = 0; i < 5; i++) { const a = H.onto([s * (.026 + i * .0035), .467 - (i % 3) * .006, .472 - i * .004]); H.whisker('head', a, [s * (.1 + i * .008), .474 - i * .011, .475 - i * .012], .0007, 0xfffaf0); } return []; });
      H.ball('head', [0, .4855, .4745], [.0135, .0095, .009], 0xd0786e, .3); for (const s of [1, -1]) H.ball('head', [s * .006, .4825, .4815], [.003, .0022, .002], 0x2a0f0c, .5);
      const q = [[0, .478, .485], [0, .466, .485]].map(H.onto); H.line('head', q, .0014, 0x1c0f0b, .6, 4); for (const s of [1, -1]) H.line('head', [[0, .4655, .485], [s * .009, .4585, .483], [s * .02, .4575, .476], [s * .03, .463, .464], [s * .036, .4715, .452]].map(H.onto), .0015, 0x1c0f0b);
    } });
}
// ==== the dog, a golden retriever puppy with a red collar
function dog() {
  const J = { fore: [[.05, .225, .13], [.053, .138, .112], [.053, .055, .128]], hind: [[.044, .23, -.13], [.056, .145, -.088], [.052, .072, -.162]] }, tail = [[0, .262, -.185], [0, .3, -.24], [0, .345, -.275], [0, .385, -.285], [0, .42, -.27]], toes = [[-.015, .021, .0095], [-.005, .027, .0102], [.005, .027, .0102], [.015, .021, .0095]];
  const G = rgb(0xd99a45), D = rgb(0xb06c25), L = rgb(0xf8dfae), INK = rgb(0x17100c);
  return animal({ cell: .0115, fine: [[2, .19, .42, .72], [1, .28, .46, .72]],
    bones: [['pelvis', null, [0, .235, -.12]], ['chest', 'pelvis', [0, .245, .01]], ['neck', 'chest', [0, .285, .13]], ['head', 'neck', [0, .35, .205]], ...pair((s, S) => [[`ear${S}`, 'head', [s * .054, .402, .215]], [`eye${S}`, 'head', [s * .0265, .383, .281]]]), ...tails(tail), ...legs(J), ['jaw', 'head', [0, .345, .27]]],
    lumps: [egg('chest', [0, .235, .105], [.064, .08, .092]), egg('chest', [0, .232, .01], [.058, .066, .1], { k: .04 }), egg('pelvis', [0, .238, -.095], [.056, .066, .09], { k: .04 }), cone('neck', [0, .265, .135], [0, .335, .195], .056, .05, { k: .04 }), egg('chest', [0, .235, .175], [.036, .045, .03], { k: .03 }),
      egg('head', [0, .378, .226], [.064, .06, .062], { k: .025 }), ...pair(s => [egg('head', [s * .036, .355, .236], [.033, .034, .036], { k: .02 }), egg('head', [s * .024, .403, .262], [.017, .01, .013], { k: .014 }), egg('head', [s * .028, .3835, .289], [.0135, .0125, .011], { k: .006, cut: true }), egg('head', [s * .012, .35, .317], [.019, .0165, .025], { k: .012 })]),
      cone('head', [0, .366, .265], [0, .36, .32], .031, .0195, { k: .022 }), cone('jaw', [0, .337, .265], [0, .336, .314], .019, .0125, { k: .008 }), ...pair((s, S) => [cone(`ear${S}`, [s * .056, .41, .215], [s * .082, .362, .222], .017, .027, { k: .012, flat: [[s * .93, .32, .15], 2.3] }), cone(`ear${S}`, [s * .082, .362, .222], [s * .083, .325, .23], .027, .017, { k: .012, flat: [[s, .02, .12], 2.6] })]),
      ...tailLumps(tail, [.017, .021, .023, .02, .009]), ...legLumps(J, { fore: [.039, .026, .0195], hind: [.05, .029, .0165] }, { fore: { heel: [.053, .026, .131], r: .0195, at: [.053, .0175, .144], size: [.0225, .0165, .024], toes }, hind: { heel: [.052, .025, -.146], r: .017, at: [.052, .0165, -.13], size: [.021, .0155, .026], toes } }, .025)],
    paint(p, n, b) {
      const [x, y, z] = p, X = abs(x); let c = G, w = 0, fur = 1, rough = .92; if (/chest|pelvis|neck/.test(b)) { c = mix(G, D, smoothstep(n[1], .5, 1) * .35); w = max(smoothstep(-n[1], .1, .7), smoothstep(n[2], .45, .9) * smoothstep(.33 - y, 0, .04)); }
      if (/fore|hind/.test(b)) w = smoothstep(.09 - y, -.02, .06) * .8 + smoothstep(-n[0] * Math.sign(x), .2, .8) * .4; if (b.startsWith('tail')) w = smoothstep(-n[1] - n[2] * .6, .1, .9) * .85;
      if (b === 'head' || b === 'jaw') { w = max(smoothstep(z, .275, .3) * .85, smoothstep(.35 - y, 0, .02) * .85, smoothstep(.012 - X, 0, .008) * smoothstep(z, .24, .28) * .7); fur = z > .3 ? .05 : z > .275 ? .2 : .7; const e = hypot(X - .0272, y - .3835, (z - .283) * .8); if (z > .25 && e < .0165) { c = mix(INK, c, smoothstep(e, .0138, .0165)); w *= smoothstep(e, .014, .0165); fur = .05; } }
      if (b.startsWith('ear')) { c = mix(G, D, .55 + .45 * smoothstep(.39 - y, 0, .05)); if (n[0] * Math.sign(x) < -.4) c = mix(D, rgb(0xd08d78), .5); fur = .8; } c = mix(c, L, w); { const d = abs((y - .305) * .82 + (z - .168) * -.0 + (z - .168) * .57 * 1); if (/chest|neck|head/.test(b) && z > .08 && d < .012) fur = min(fur, .02 + d * 8); } if (/F[LR]$/.test(b) && n[1] < -.75) { c = INK; fur = 0; } return [c, fur, rough];
    },
    hard(H) {
      pair((s, S) => { H.eye(`eye${S}`, [s * .0268, .3832, .2795], .0132, [s * .3, .02, 1], 0x5a2f12, { pupil: .72, ring: 1.2, white: 0x120b07 }); return []; });
      H.ball('head', [0, .3725, .3375], [.0125, .0095, .009], 0x120d0c, .18); for (const s of [1, -1]) H.ball('head', [s * .0052, .369, .3445], [.0028, .0022, .0022], 0x000000, .6);
      H.line('head', [[0, .364, .345], [0, .35, .345]].map(H.onto), .0011, 0x20120c, .6, 4); for (const s of [1, -1]) H.line('head', [[0, .3495, .345], [s * .009, .3425, .34], [s * .02, .342, .324], [s * .029, .349, .303], [s * .034, .358, .288]].map(H.onto), .0013, 0x20120c);
      const t = new T.SphereGeometry(1, 16, 10); H.add(t, 'jaw', (x, y) => abs(x) < .12 ? rgb(0xc94f60) : rgb(0xf0798a), .3, new T.Matrix4().compose(v(0, .3355, .3285), new T.Quaternion().setFromEuler(new T.Euler(.62, 0, 0)), v(.0105, .0032, .02))); // his tongue hangs out a little
      H.ring('neck', [0, .305, .168], .0605, .0056, .608, 0xd8262c, .45, .98); H.ball('neck', [0, .262, .226], [.0105, .0125, .0035], 0xffc83a, .2, [0, -.2, 1]); H.ball('neck', [0, .2755, .2225], [.004, .004, .004], 0xd9d9df, .25);
    } });
}
// ==== the cat: a grey tabby with white socks, green eyes and a blue collar
function cat() {
  const J = { fore: [[.034, .175, .1], [.036, .108, .088], [.036, .042, .1]], hind: [[.032, .18, -.1], [.041, .115, -.066], [.038, .056, -.128]] }, tail = [[0, .2, -.145], [0, .235, -.195], [0, .285, -.225], [0, .335, -.225], [0, .375, -.195]], toes = [[-.0105, .0145, .0066], [-.0036, .0185, .0071], [.0036, .0185, .0071], [.0105, .0145, .0066]];
  const G = rgb(0x8b8e93), D = rgb(0x5d6066), W = rgb(0xfbf7f0), INK = rgb(0x141214), PINK = rgb(0xe7a3a0);
  return animal({ cell: .0092, fine: [[2, .15, .32, .7], [1, .22, .37, .7]],
    bones: [['pelvis', null, [0, .185, -.095]], ['chest', 'pelvis', [0, .19, .005]], ['neck', 'chest', [0, .215, .1]], ['head', 'neck', [0, .262, .155]], ...pair((s, S) => [[`ear${S}`, 'head', [s * .033, .313, .17]], [`eye${S}`, 'head', [s * .0205, .2835, .2145]]]), ...tails(tail), ...legs(J)],
    lumps: [egg('chest', [0, .182, .078], [.043, .055, .068]), egg('chest', [0, .18, .005], [.042, .05, .08], { k: .03 }), egg('pelvis', [0, .184, -.073], [.042, .051, .07], { k: .03 }), cone('neck', [0, .2, .1], [0, .25, .148], .039, .037, { k: .03 }),
      egg('head', [0, .279, .175], [.05, .045, .044], { k: .018 }), ...pair(s => [egg('head', [s * .028, .266, .184], [.025, .024, .026], { k: .014 }), egg('head', [s * .0095, .2645, .2165], [.0135, .0105, .0125], { k: .007 }), egg('head', [s * .0215, .284, .2215], [.0125, .0115, .0095], { k: .005, cut: true })]),
      cone('head', [0, .285, .195], [0, .274, .218], .0135, .008, { k: .012 }), egg('head', [0, .2535, .209], [.0125, .0085, .0125], { k: .007 }), ...pair((s, S) => [cone(`ear${S}`, [s * .0315, .311, .17], [s * .0425, .348, .164], .0215, .0035, { k: .008, flat: [[s * .22, .1, .97], 2.4] }), cone(`ear${S}`, [s * .0325, .312, .181], [s * .042, .34, .1735], .0135, .002, { k: .003, cut: true, flat: [[s * .22, .1, .97], 2] })]),
      ...tailLumps(tail, [.0135, .0125, .0125, .0125, .0115]), ...legLumps(J, { fore: [.028, .0185, .0135], hind: [.037, .021, .0118] }, { fore: { heel: [.036, .019, .102], r: .0135, at: [.036, .0125, .111], size: [.0155, .0118, .0165], toes }, hind: { heel: [.038, .018, -.117], r: .012, at: [.038, .012, -.104], size: [.0148, .0112, .0185], toes } }, .018)],
    paint(p, n, b) {
      const [x, y, z] = p, X = abs(x); let c = G, w = 0, fur = 1, rough = .92; if (/chest|pelvis|neck/.test(b)) { c = mix(G, D, smoothstep(n[1], .6, 1) * .7); w = max(smoothstep(-n[1], .35, .8), smoothstep(n[2], .5, .85) * smoothstep(.245 - y, 0, .02)); }
      if (/fore|hind/.test(b)) w = 1 - smoothstep(y, .048, .058); if (b.startsWith('tail')) w = b === 'tail3' ? smoothstep(y, .352, .36) : 0;
      if (b === 'head' || /eye/.test(b)) { w = max(smoothstep(.2745 - y, -.002, .006) * smoothstep(z, .185, .2), smoothstep(.008 - X, 0, .005) * smoothstep(z, .2, .21) * smoothstep(.3 - y, 0, .01), 1 - smoothstep(y, .243, .252)); fur = z > .217 ? .05 : z > .205 ? .2 : .7; const e = hypot(X - .021, y - .2838, (z - .215) * .8); if (z > .19 && e < .0158) { c = mix(INK, c, smoothstep(e, .0133, .0158)); w *= smoothstep(e, .0135, .0158); fur = .05; } }
      if (b.startsWith('ear')) { if (n[2] > .3 && hypot(0, X - .0365 - (y - .325) * .28) < .011 && y > .312) { c = PINK; fur = .2; } else c = mix(G, D, .5); } c = mix(c, W, w); { const d = abs((y - .2325) * .92 + (z - .131) * .39); if (/chest|neck|head/.test(b) && z > .07 && d < .009) fur = min(fur, .02 + d * 11); } if (/F[LR]$/.test(b) && n[1] < -.75) { c = PINK; fur = 0; } return [c, fur, rough];
    },
    hard(H) {
      pair((s, S) => { H.eye(`eye${S}`, [s * .0208, .2836, .2115], .0123, [s * .28, 0, 1], 0x8fd23c, { pupil: .55, ring: 1.22, white: 0x141014, slit: .62 }); for (let i = 0; i < 4; i++) H.whisker('head', H.onto([s * (.014 + i * .002), .267 - i * .003, .228 - i * .002]), [s * (.063 + i * .003), .277 - i * .0095, .222 - i * .004], .00048, 0xffffff); return []; });
      H.ball('head', [0, .2742, .2275], [.0058, .0042, .004], 0xe58f8f, .3); H.line('head', [[0, .271, .233], [0, .2645, .233]].map(H.onto), .0008, 0x33201f, .6, 4); for (const s of [1, -1]) H.line('head', [[0, .264, .233], [s * .006, .2602, .23], [s * .013, .2603, .225], [s * .018, .2635, .218]].map(H.onto), .00085, 0x33201f);
      H.ring('neck', [0, .2325, .131], .0445, .004, .4, 0x2f7de0, .4, .98); H.ball('neck', [0, .2075, .1755], [.0088, .0088, .0088], 0xffc83a, .18); H.ball('neck', [0, .204, .183], [.0045, .0014, .002], 0x2a1c08, .5);
    } });
}
// ==== the baby elephant
function elephant() {
  const J = { fore: [[.078, .29, .135], [.082, .175, .125], [.082, .075, .13]], hind: [[.072, .29, -.135], [.08, .18, -.115], [.078, .08, -.14]] }, tail = [[0, .36, -.215], [0, .3, -.245], [0, .235, -.25], [0, .175, -.245], [0, .15, -.243]], trunk = [[0, .405, .335], [0, .335, .372], [0, .265, .382], [0, .2, .392], [0, .165, .425]];
  const G = rgb(0x8d8f9b), D = rgb(0x666875), L = rgb(0xb0adb4), PINK = rgb(0xe0a3a0), NAIL = rgb(0xe9ddcb), foot = (x, z) => ({ heel: [x, .05, z], r: .047, at: [x, .024, z + .006], size: [.05, .026, .052] });
  return animal({ cell: .0158, soft: .017, fine: [[2, .13, .27, .5], [2, .27, .46, .8], [1, .3, .56, .8]],
    bones: [['pelvis', null, [0, .32, -.13]], ['chest', 'pelvis', [0, .33, .02]], ['neck', 'chest', [0, .38, .15]], ['head', 'neck', [0, .42, .2]], ...pair((s, S) => [[`ear${S}`, 'head', [s * .085, .455, .215]], [`eye${S}`, 'head', [s * .069, .442, .315]]]), ...tails(tail), ...legs(J), ...trunk.slice(0, 4).map((p, i) => [`trunk${i}`, i ? `trunk${i - 1}` : 'head', p])],
    lumps: [egg('chest', [0, .32, .08], [.112, .125, .125]), egg('chest', [0, .315, 0], [.115, .125, .14], { k: .06 }), egg('pelvis', [0, .32, -.1], [.106, .12, .12], { k: .06 }), cone('neck', [0, .36, .13], [0, .41, .2], .092, .088, { k: .05 }),
      egg('head', [0, .445, .245], [.092, .092, .09], { k: .035 }), ...pair(s => [egg('head', [s * .036, .497, .235], [.05, .046, .056], { k: .03 }), egg('head', [s * .046, .4, .275], [.044, .042, .045], { k: .03 }), egg('head', [s * .061, .458, .308], [.02, .012, .018], { k: .014 })]), cone('head', [0, .43, .295], trunk[0], .056, .044, { k: .035 }), cone('head', [0, .372, .26], [0, .345, .31], .034, .016, { k: .02 }),
      ...trunk.slice(0, 4).map((p, i) => cone(`trunk${i}`, p, trunk[i + 1], [.043, .034, .028, .024][i], [.034, .028, .024, .021][i], { k: .014 })), egg('trunk3', [0, .166, .441], [.012, .012, .01], { k: .008, cut: true }),
      ...pair((s, S) => [egg(`ear${S}`, [s * .148, .435, .2], [.082, .088, .0155], { turn: [0, s * .42, s * .1], k: .016 }), egg(`ear${S}`, [s * .152, .36, .197], [.05, .052, .0145], { turn: [0, s * .42, s * .25], k: .03 })]),
      ...tailLumps(tail, [.018, .013, .0105, .0095, .0095]), ...legLumps(J, { fore: [.062, .053, .047], hind: [.07, .054, .046] }, { fore: foot(.082, .134), hind: foot(.078, -.136) }, .035)],
    paint(p, n, b) {
      const [x, y, z] = p, X = abs(x); let c = mix(G, D, smoothstep(n[1], .3, 1) * .25), w = smoothstep(-n[1], .3, .9) * .5, rough = .88; if (b.startsWith('ear')) { if (n[2] > .1) c = mix(c, PINK, .75 * smoothstep(X, .1, .15)); w = 0; } if (b.startsWith('trunk')) w = max(w, smoothstep(z, .42, .44) * .5);
      if (b === 'head') { w = max(w, smoothstep(.024 - hypot((X - .07) * .7, y - .443, (z - .315) * .7), 0, .01) * -.6); if (y < .365 && z > .25) c = mix(c, PINK, .5); } c = w < 0 ? mix(c, D, -w) : mix(c, L, w); if (b === 'tail3') c = mix(c, D, .6); if (/F[LR]$/.test(b) && n[1] < -.75) c = D; return [c, 0, rough];
    },
    hard(H) {
      pair((s, S) => { const a = H.onto([s * .08, .443, .322]), n = H.normal(a), at = a.map((q, i) => q - n[i] * .0065); H.eye(`eye${S}`, at, .0165, [n[0], n[1] * .5, n[2] + .25], 0x6b3c18, { pupil: .7, ring: 1.12, white: 0x2c2a30 }); for (let i = 0; i < 4; i++) H.whisker(`eye${S}`, [at[0] + n[0] * .012 + s * (i - 1.5) * -.003, at[1] + .0135, at[2] + n[2] * .012 + (i - 1.5) * .005], [at[0] + n[0] * .03 + s * (i - 1.5) * -.005, at[1] + .022, at[2] + n[2] * .03 + (i - 1.5) * .009], .0009, 0x1c1a1e);
        for (const [k, x0, z0] of [['fore', .082, .134], ['hind', .078, -.136]]) for (const a of [-.75, 0, .75]) H.ball(`${k}F${S}`, [s * x0 + sin(a) * .045, .017, z0 + .008 + cos(a) * .047], [.0125, .013, .006], NAIL, .4, [sin(a), .15, cos(a)]); return []; });
      for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .006 + i * .0026, q = H.onto([sin(a) * r, .55, .235 + cos(a) * r]); H.whisker('head', [q[0], q[1] - .003, q[2]], [q[0] * 1.7, q[1] + .03 + (i % 3) * .006, q[2] + cos(a) * .012 - .008], .0009, 0x3a3238); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; H.whisker('tail3', [sin(a) * .006, .148, -.243 + cos(a) * .006], [sin(a) * .017, .098 - (i % 3) * .006, -.243 + cos(a) * .015], .0016, 0x2a262c); }
      for (const s of [1, -1]) H.line('head', [[s * .012, .36, .335], [s * .038, .366, .318], [s * .062, .385, .298]].map(H.onto), .0018, 0x3b3640);
    } });
}
// ==== the goldfish. It swims in the air: tail0 to tail2 bend the body, and the fins are thin sheets on bones of their own
function goldfish() {
  const OR = rgb(0xff7a10), DP = rgb(0xe04a06), GO = rgb(0xffc04a), PALE = rgb(0xffe9c0);
  return animal({ cell: .0072, soft: .02, fine: [[2, .05, .14, .8]],
    bones: [['pelvis', null, [0, 0, .02]], ['head', 'pelvis', [0, 0, .05]], ['tail0', 'pelvis', [0, 0, -.02]], ['tail1', 'tail0', [0, .002, -.06]], ['tail2', 'tail1', [0, .003, -.095]], ['tail3', 'tail2', [0, .003, -.15]], ['top', 'pelvis', [0, .05, .01]], ...pair((s, S) => [[`fin${S}`, 'pelvis', [s * .036, -.016, .042]], [`low${S}`, 'pelvis', [s * .018, -.045, .0]], [`eye${S}`, 'head', [s * .032, .014, .083]]])],
    lumps: [egg('pelvis', [0, 0, .015], [.043, .056, .07], { k: .03 }), egg('head', [0, 0, .068], [.034, .038, .042], { k: .03 }), egg('tail0', [0, .002, -.04], [.028, .036, .045], { k: .03 }), cone('tail1', [0, .003, -.065], [0, .003, -.092], .02, .013, { k: .02 }), cone('tail2', [0, .003, -.092], [0, .003, -.108], .013, .012, { k: .015 }), egg('head', [0, -.006, .105], [.0135, .012, .012], { k: .012 }), egg('head', [0, -.006, .118], [.006, .0045, .008], { k: .004, cut: true }), ...pair(s => egg('head', [s * .031, .014, .082], [.011, .0145, .0145], { k: .008 }))],
    paint(p, n, b) { const [x, y, z] = p; let c = mix(OR, DP, smoothstep(y, .01, .05)); c = mix(c, GO, smoothstep(-y, -.005, .022)); c = mix(c, PALE, smoothstep(-y, .018, .045)); if (z > .095) c = mix(c, PALE, smoothstep(z, .1, .114) * .5); if (z > .108 && hypot(x, y + .006) < .006) c = rgb(0x8a2c14); return [c, z > .058 ? 0 : 1, .32]; }, // here fur says where the scales are
    hard(H) {
      pair((s, S) => { H.eye(`eye${S}`, [s * .0345, .0145, .0835], .0118, [s, .06, .42], 0xffd86a, { pupil: .78, ring: 1.12, white: 0xfff0cc }); return []; });
      const fin = (f, bone, n = 14, m2 = 10) => { const P = [], I = [], C = [], tw = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m2; j++) { const u = i / n, t = j / m2; P.push(...f(u, t)); tw.push(t); const ray = .5 + .5 * cos(u * PI * 2 * 7); C.push(mix(mix(OR, GO, t * .8 + ray * .15), PALE, smoothstep(t, .55, 1) * .75)); if (i < n && j < m2) { const k = i * (m2 + 1) + j; I.push(k, k + 1, k + m2 + 1, k + 1, k + m2 + 2, k + m2 + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); H.add(g, Array.isArray(bone) ? [i => [bone[0], bone[1], 1 - smoothstep(tw[i], .15, .9)]] : bone, (x, y, z, i) => C[i], .35, null, true); };
      for (const s of [1, -1]) fin((u, t) => { const a = lerp(.12, 1.15, u) * s, l = t * (.13 + .035 * sin(u * PI * .9 + .5) + .008 * cos(u * PI * 14)), fold = .012 * sin(u * 9 + s) * t; return [fold + s * .012 * t * t, .003 + sin(a) * l * .92 + s * .006 * (1 - t), -.1 - cos(a) * l - .012 * t * t * u]; }, ['tail2', 'tail3'], 28, 12); // the tail has two wide halves
      fin((u, t) => { const z = lerp(.045, -.05, u), h = .052 * Math.pow(sin(min(1, u * 1.15 + .12) * PI), .6) + .012 * u; return [.004 * sin(u * 12) * t, .05 - max(0, abs(z - .01) - .01) ** 2 * 7 - .006 + h * t, z - .035 * t]; }, 'top', 24, 7);
      pair((s, S) => { fin((u, t) => { const a = lerp(-.5, .75, u), l = t * .058; return [s * (.034 + l * .72), -.016 - sin(a) * l * .8 - .012 * t, .044 - cos(a) * l * .75 + .01 * (1 - u)]; }, `fin${S}`, 14, 6); fin((u, t) => { const a = lerp(.3, 1.3, u), l = t * .05; return [s * (.017 + l * .35), -.043 - sin(a) * l, .008 - u * .02 - cos(a) * l]; }, `low${S}`, 12, 6); return []; });
      fin((u, t) => { const l = t * .042 * (1 - u * .35); return [0, -.03 + u * .013 - l * .8, -.04 - u * .025 - l * .7]; }, 'tail1', 10, 6);
      for (const s of [1, -1]) H.line('head', Array.from({ length: 7 }, (_, i) => { const a = lerp(-1, 1, i / 6); return H.onto([s * .05, sin(a) * .034, .066 - cos(a) * .014]); }), .0011, 0xc84408, .4);
    } });
}

// ---- small numbers, so that the file stays small
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), only = process.argv[2], out = {};
for (const [id, make] of Object.entries({ tiger, goldfish, elephant, dog, cat })) {
  if (only && only !== id) continue; const a = make(), n = a.fuzz.length, lo = [0, 1, 2].map(i => a.pos.reduce((q, p, j) => j % 3 === i ? min(q, p) : q, 1e9)), hi = [0, 1, 2].map(i => a.pos.reduce((q, p, j) => j % 3 === i ? max(q, p) : q, -1e9)), size = max(...hi.map((h, i) => h - lo[i])), byte = q => clamp(Math.round(q * 255), 0, 255); if (n > 65535) throw Error('too many points');
  out[id] = { n, lo: lo.map(q => +q.toFixed(5)), size: +size.toFixed(5), bones: a.bones.map(b => b.map(q => typeof q === 'number' ? +q.toFixed(4) : q)), pos: b64(Uint16Array.from(a.pos, (p, i) => Math.round((p - lo[i % 3]) / size * 65535))), nor: b64(Int8Array.from(a.nor, q => Math.round(q * 127))), tint: b64(Uint8Array.from(a.tint, (q, i) => i % 4 === 3 ? byte(q) : byte(Math.sqrt(max(0, q))))), fuzz: b64(Uint8Array.from(a.fuzz, byte)), si: b64(Uint8Array.from(a.si)), sw: b64(Uint8Array.from(a.sw, byte)), idx: b64(Uint16Array.from(a.idx)) };
  console.log(id, n, 'points', a.idx.length / 3, 'triangles');
}
const text = `// Made by source/make-companions.mjs. Do not edit\nexport default ${JSON.stringify(out)};\n`; writeFileSync(new URL('../companion-model.js', import.meta.url), text); console.log((text.length / 1024).toFixed(0), 'KB');
