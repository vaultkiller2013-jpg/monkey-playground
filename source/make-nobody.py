# Sculpts Major Nobody of Level 6, an empty space suit that walks by itself, out of simple shapes, the same way as make-yeti.py does Rime: the same skeleton, a skinned low-poly mesh with baked textures, and crystals instead of fur.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-nobody.py nobody-model.js
import sys, json, base64, io, numpy as np
from skimage.measure import marching_cubes
import fast_simplification, xatlas
from PIL import Image, ImageFilter
F = np.float32
A = lambda *p: np.array(p, F)

# ---- the skeleton: name, parent, where the joint is. Left is +x, and it looks along +z
SIDE = [('clav', 'chest', (.09, 1.70, .10)), ('arm', 'clav', (.40, 1.70, .08)), ('fore', 'arm', (.60, 1.16, -.02)), ('hand', 'fore', (.66, .60, .16)),
        ('fa1', 'hand', (.590, .455, .255)), ('fa2', 'fa1', (.575, .315, .315)), ('fb1', 'hand', (.640, .435, .275)), ('fb2', 'fb1', (.640, .285, .345)),
        ('fc1', 'hand', (.695, .440, .255)), ('fc2', 'fc1', (.710, .295, .310)), ('fd1', 'hand', (.600, .530, .270)), ('fd2', 'fd1', (.545, .445, .370)),
        ('thigh', 'hips', (.17, 1.00, -.16)), ('shin', 'thigh', (.25, .60, .06)), ('foot', 'shin', (.26, .19, -.17)), ('toe', 'foot', (.28, .055, .06))]
BONES = [('hips', None, (0, 1.05, -.18)), ('spine', 'hips', (0, 1.24, -.16)), ('chest', 'spine', (0, 1.46, -.07)), ('neck', 'chest', (0, 1.78, .17)), ('head', 'neck', (0, 1.88, .37)), ('jaw', 'head', (0, 1.845, .42))]
for s, m in (('L', 1), ('R', -1)):
    for n, p, (x, y, z) in SIDE: BONES.append((n + s, p if p in ('hips', 'chest') else p + s, (x * m, y, z)))
IDX = {b[0]: i for i, b in enumerate(BONES)}; J = {b[0]: A(*b[2]) for b in BONES}

# ---- shapes. Every one has a bone, a material and how softly it melts into what is already there
SUIT, HARD, RUBBER, VISOR, CRYSTAL, MOUTH = range(6) # white cloth, painted metal, gloves and boots, the golden visor, what grows out of it, and the dark inside
ops = []
def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(F)
def rc(bone, a, b, ra, rb, mat=SUIT, k=.05, cut=False): a, b = A(*a), A(*b); r = max(ra, rb); ops.append(dict(t='rc', a=a, b=b, ra=ra, rb=rb, bone=bone, mat=mat, k=k, cut=cut, lo=np.minimum(a, b) - r, hi=np.maximum(a, b) + r))
def el(bone, c, r, R=None, mat=SUIT, k=.05, cut=False): c, r = A(*c), A(*r); m = r.max() if R is not None else r; ops.append(dict(t='el', c=c, r=r, R=R, bone=bone, mat=mat, k=k, cut=cut, lo=c - m, hi=c + m))
def tube(bone, pts, r0, r1, **o):
    for i in range(len(pts) - 1): n = len(pts) - 1; rc(bone, pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n, **o)
def bx(bone, c, h, R=None, r=.02, mat=HARD, k=.012, cut=False): c, h = A(*c), A(*h); m = np.linalg.norm(h) + r; ops.append(dict(t='bx', c=c, h=h, r=r, R=R, bone=bone, mat=mat, k=k, cut=cut, lo=c - m, hi=c + m))
def ring(bone, c, R, rad, r, n=14, **o):
    P = [tuple(A(*c) + R @ A(np.cos(a) * rad, 0, np.sin(a) * rad)) for a in np.linspace(0, 2 * np.pi, n + 1)]; tube(bone, P, r, r, **o)

def build():
    M = lambda p, s: (p[0] * s, p[1], p[2])
    # a stuffed suit: a soft belly with folds in it under a hard chest, with a control box on it and a big life support pack behind
    el('hips', (0, 1.02, -.16), (.215, .17, .19), k=.06); rc('hips', (-.12, .98, -.16), (.12, .98, -.16), .14, .14, k=.05); ring('hips', (0, 1.10, -.155), rot(.08), .195, .026, mat=HARD, k=.012)
    for i in range(5): y = 1.15 + i * .055; ring('spine', (0, y, -.150 + .012 * i), rot(.12), .160 + .012 * i, .040, k=.030)
    rc('spine', (0, 1.12, -.15), (0, 1.38, -.09), .17, .20, k=.05)
    bx('chest', (0, 1.58, -.03), (.215, .150, .135), rot(.28), r=.10, mat=HARD, k=.05); el('chest', (0, 1.74, -.02), (.33, .16, .22), rot(.4), k=.06)
    bx('chest', (0, 1.505, .225), (.115, .070, .034), rot(.24), r=.014, mat=RUBBER, k=.008)
    for i, x in enumerate((-.078, -.028, .022)): rc('chest', (x, 1.535, .262), (x, 1.531, .282), .016, .014, mat=HARD, k=.003)
    bx('chest', (.080, 1.522, .262), (.022, .026, .008), rot(.24), r=.004, mat=CRYSTAL, k=.002)
    bx('chest', (0, 1.62, -.345), (.215, .270, .095), rot(.18), r=.035, mat=HARD, k=.015); bx('chest', (0, 1.86, -.315), (.15, .045, .07), rot(.18), r=.03, mat=RUBBER, k=.01)
    for x in (-.11, .11): rc('chest', (x, 1.40, -.480), (x, 1.80, -.415), .052, .052, mat=RUBBER, k=.010)
    rc('chest', (.17, 1.86, -.33), (.20, 2.30, -.42), .010, .006, mat=RUBBER, k=.004); el('chest', (.20, 2.30, -.42), (.020, .020, .020), mat=CRYSTAL, k=.002)
    for s in (1, -1): tube('chest', [(s * .20, 1.44, -.33), (s * .315, 1.38, -.16), (s * .285, 1.42, .06), (s * .155, 1.47, .205)], .027, .024, mat=RUBBER, k=.008) # hoses
    tube('hips', [(-.17, 1.06, -.26), (-.27, .90, -.33), (-.23, .72, -.38), (-.29, .56, -.34), (-.25, .44, -.42)], .021, .019, mat=RUBBER, k=.008) # a torn line that hangs down
    for s, S in ((1, 'L'), (-1, 'R')): rc('clav' + S, M((.12, 1.73, .08), s), M((.38, 1.72, .09), s), .105, .120, k=.06)
    # a round helmet. Its visor is broken, crystals grow out of it, and below the crack it opens like a mouth
    H = lambda x, y, z: (x, 1.93 + y, .43 + z)
    rc('neck', (0, 1.74, .10), (0, 1.84, .28), .135, .130, mat=RUBBER, k=.03); ring('neck', (0, 1.800, .245), rot(.75), .175, .030, mat=HARD, k=.012)
    el('head', H(0, .030, -.030), (.205, .210, .205), mat=HARD, k=.02)
    el('head', H(0, .040, .050), (.172, .138, .152), mat=VISOR, k=.006)
    P = [H(.178 * np.cos(a), .042 + .142 * np.sin(a), .088 - .055 * abs(np.cos(a)) ** 2) for a in np.linspace(-.35, np.pi + .35, 15)]; tube('head', P, .021, .021, mat=HARD, k=.006) # the rim
    for s in (1, -1): rc('head', H(s * .185, .02, -.02), H(s * .232, .02, -.02), .062, .054, mat=RUBBER, k=.008); rc('head', H(s * .232, .02, -.02), H(s * .243, .02, -.02), .030, .026, mat=CRYSTAL, k=.004) # lamps at his ears
    bx('head', H(0, .222, .030), (.055, .018, .040), rot(-.2), r=.010, mat=RUBBER, k=.008)
    el('head', H(0, -.066, .120), (.150, .040, .130), mat=MOUTH, k=.010, cut=True); el('head', H(.082, .098, .175), (.052, .046, .080), rot(0, .3, .5), mat=MOUTH, k=.006, cut=True)
    for x, y, z, dx, dy, dz, L, r in ((.080, .085, .120, .35, .55, .75, .17, .024), (.105, .070, .115, .75, .15, .65, .12, .019), (.055, .100, .125, -.10, .75, .65, .13, .018), (.115, .110, .080, .80, .60, .25, .15, .020), (.070, .055, .135, .20, -.10, 1.0, .09, .014)):
        d = A(dx, dy, dz); d /= np.linalg.norm(d); p = A(*H(x, y, z)); rc('head', tuple(p), tuple(p + d * L * .55), r, r * .92, mat=CRYSTAL, k=.004); rc('head', tuple(p + d * L * .55), tuple(p + d * L), r * .92, .002, mat=CRYSTAL, k=.002)
    jaw = lambda x, y, z: (x, 1.795 + y, .43 + z)
    for s in (1, -1): tube('jaw', [jaw(s * .165, .058, -.02), jaw(s * .160, .000, .04), jaw(s * .110, -.022, .128), jaw(s * .050, -.030, .168), jaw(0, -.032, .176)], .036, .040, mat=HARD, k=.018)
    el('jaw', jaw(0, -.032, .070), (.130, .026, .110), mat=MOUTH, k=.012)
    for i in range(9):
        a = (i - 4) / 4 * 1.25; x, z = np.sin(a) * .138, .030 + np.cos(a) * .142; L = .040 + .022 * abs(np.sin(i * 2.3)); rc('head', H(x, -.030, z), H(x * .96, -.038 - L, z + .006), .0150, .0025, mat=CRYSTAL, k=.003)
        if 0 < i < 8: x2 = np.sin(a + .16) * .124; rc('jaw', jaw(x2, -.012, z - .012), jaw(x2, .022 + L * .45, z - .006), .0135, .0025, mat=CRYSTAL, k=.003)
    for s, S in ((1, 'L'), (-1, 'R')): # long, stuffed arms with folds at the elbows, and gloves
        m = lambda *p: M(p, s)
        el('arm' + S, m(.415, 1.69, .06), (.135, .140, .135), k=.05); rc('arm' + S, m(.42, 1.64, .05), m(.595, 1.20, -.01), .108, .090, k=.03)
        for i in range(3): t = .16 + i * .10; p = A(*m(.42, 1.64, .05)) * (1 - t) + A(*m(.595, 1.20, -.01)) * t; ring('arm' + S, tuple(p), rot(.13, 0, .38 * s), .086, .028, n=10, k=.020)
        for i in range(4): t = i / 3; ring(('arm' if i < 2 else 'fore') + S, m(.588 + .020 * t, 1.215 - .115 * t, -.012 + .022 * t), rot(.1 - .35 * t, 0, .25 * s), .066, .032, n=10, mat=RUBBER, k=.012)
        rc('fore' + S, m(.608, 1.10, .005), m(.652, .735, .118), .092, .082, k=.03); ring('fore' + S, m(.655, .700, .130), rot(-.30, 0, .1 * s), .074, .024, n=12, mat=HARD, k=.008)
        el('hand' + S, m(.654, .570, .185), (.082, .108, .064), rot(-.5, 0, .04 * s), mat=RUBBER, k=.025)
        for f, (r0, r1) in {'fa': (.034, .031), 'fb': (.036, .032), 'fc': (.034, .030), 'fd': (.035, .031)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + (d * .7 + A(0, -.45, -.3 if f != 'fd' else .1)) * .095; c = e + (A(0, -.8, -.45) if f != 'fd' else A(-.2 * s, -.8, .35)) * .085
            rc('hand' + S, m(.65, .57, .18), tuple(a), .044, r0, mat=RUBBER, k=.02); rc(f + '1' + S, tuple(a), tuple(b), r0 * 1.05, r1, mat=RUBBER, k=.010); el(f + '2' + S, tuple(b), (r1 * 1.12,) * 3, mat=RUBBER, k=.008); rc(f + '2' + S, tuple(b), tuple(e), r1, r1 * .85, mat=RUBBER, k=.008); rc(f + '2' + S, tuple(e - d * .012), tuple(c), r1 * .72, .003, mat=CRYSTAL, k=.004) # the gloves have burst at the tips
        rc('thigh' + S, m(.17, 1.0, -.15), m(.25, .64, .035), .142, .112, k=.05)
        for i in range(4): t = i / 3; ring(('thigh' if i < 2 else 'shin') + S, m(.248 + .006 * t, .655 - .10 * t, .040 - .030 * t), rot(-.35 + .75 * t, 0, 0), .084, .034, n=10, mat=RUBBER, k=.012)
        rc('shin' + S, m(.254, .53, .005), m(.26, .27, -.130), .112, .104, k=.03); ring('shin' + S, m(.26, .245, -.145), rot(.45), .096, .024, n=12, mat=HARD, k=.008)
        el('foot' + S, m(.26, .160, -.165), (.098, .100, .105), mat=RUBBER, k=.03); rc('foot' + S, m(.26, .105, -.16), m(.28, .085, .06), .094, .086, mat=RUBBER, k=.03); bx('foot' + S, m(.268, .026, -.065), (.082, .012, .165), r=.014, mat=HARD, k=.004)
        rc('toe' + S, m(.25, .078, .07), m(.31, .078, .07), .074, .072, mat=RUBBER, k=.02); bx('toe' + S, m(.28, .026, .115), (.076, .012, .040), r=.014, mat=HARD, k=.004)

build()
def dist(o, P):
    if o['t'] == 'rc': d = o['b'] - o['a']; t = np.clip(((P - o['a']) @ d) / max(1e-9, d @ d), 0, 1); return np.linalg.norm(P - o['a'] - t[:, None] * d, axis=1) - (o['ra'] + (o['rb'] - o['ra']) * t)
    q = P - o['c']; q = q @ o['R'] if o['R'] is not None else q
    if o['t'] == 'bx': d = np.abs(q) - o['h']; return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - o['r']
    k0 = np.linalg.norm(q / o['r'], axis=1); k1 = np.linalg.norm(q / o['r'] ** 2, axis=1); return np.where(k0 < 1e-4, -o['r'].min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25

class Noise: # smooth value noise
    def __init__(s, seed): s.g = np.random.default_rng(seed).random((32, 32, 32)).astype(F)
    def __call__(s, P):
        i = np.floor(P).astype(int); f = (P - i).astype(F); f = f * f * (3 - 2 * f); r = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1): r = r + s.g[(i[:, 0] + a) % 32, (i[:, 1] + b) % 32, (i[:, 2] + c) % 32] * np.where(a, f[:, 0], 1 - f[:, 0]) * np.where(b, f[:, 1], 1 - f[:, 1]) * np.where(c, f[:, 2], 1 - f[:, 2])
        return r
n1, n2 = Noise(1), Noise(2); fbm = lambda P, o=4: sum(n1(P * 2 ** i + i * 7.1) * .5 ** (i + 1) for i in range(o))

def field(P, detail=False, mats=False):
    D = np.full(len(P), .3, F); W = np.zeros((len(P), 6), F) if mats else None; best = np.full((len(P), 6), .3, F) if mats else None
    for o in ops:
        m = .10 + o['k']; i = np.where(((P > o['lo'] - m) & (P < o['hi'] + m)).all(1))[0]
        if not len(i): continue
        d = dist(o, P[i]).astype(F)
        if o['cut']: D[i] = -smin(-D[i], d, o['k']) if True else 0
        else: D[i] = smin(D[i], d, o['k'])
        if mats:
            if not o['cut']: best[i, o['mat']] = np.minimum(best[i, o['mat']], np.abs(d) if False else d)
            else:
                best[i] = np.maximum(best[i], -d[:, None])
                if o['mat'] == MOUTH: best[i, MOUTH] = np.minimum(best[i, MOUTH], np.abs(d) + .001)
    if mats:
        w = np.exp(-(best - best.min(1, keepdims=True)) / .0035); w /= w.sum(1, keepdims=True)
    if detail:
        mm = w; suit = mm[:, SUIT]; f = fbm(P * 14); g = fbm(P * 55, 3)
        fib = .5 + .25 * np.sin(P[:, 1] * 95 + 5 * n1(P * 7)) + .25 * (n2(P * A(22, 60, 22)) * 2 - 1) # creases that go round
        D = D + suit * (-.007 * (fib - .5) - .010 * (f - .47) - .0012 * (g - .44)) + mm[:, RUBBER] * (-.003 * (g - .44) - .004 * (f - .47)) + mm[:, HARD] * (.004 * np.clip(f - .56, 0, 1)) + mm[:, CRYSTAL] * (-.004 * np.abs(n2(P * 48) - .5)); return (D, w, fib, f, g)
    return (D, w) if mats else D

if __name__ == '__main__':
    out = sys.argv[1]; h = .0085; lo, hi = A(-.90, -.03, -.66), A(.90, 2.46, .84); n = np.ceil((hi - lo) / h).astype(int)
    G = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i], dtype=F) for i in range(3)], indexing='ij'), -1).astype(F); V = np.full(tuple(n), .3, F)
    for o in ops: # the same as field(), a block at a time
        m = .06 + o['k']; a = np.maximum(((o['lo'] - m - lo) / h).astype(int), 0); b = np.minimum(((o['hi'] + m - lo) / h).astype(int) + 1, n); s = tuple(slice(a[i], b[i]) for i in range(3)); P = G[s].reshape(-1, 3); d = dist(o, P).reshape(V[s].shape).astype(F); V[s] = -smin(-V[s], d, o['k']) if o['cut'] else smin(V[s], d, o['k'])
    v, f, _, _ = marching_cubes(V, 0, spacing=(h,) * 3); v = v.astype(F) + lo; f = f[:, ::-1].astype(np.int32) if False else f.astype(np.int32)
    # drop loose bits inside
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    k, lab = connected_components(sp.coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(v),) * 2), directed=False); cnt = np.bincount(lab); keep = cnt[lab] > 60; f = f[keep[f[:, 0]]]
    print('full', len(v), len(f), 'parts', (cnt > 60).sum())
    target = int(sys.argv[2]) if len(sys.argv) > 2 else 13000; v2, f2 = fast_simplification.simplify(v, f, 1 - target / len(f), agg=3); v2 = v2.astype(F); f2 = f2.astype(np.uint32)
    e1, e2 = v2[f2[:, 1]] - v2[f2[:, 0]], v2[f2[:, 2]] - v2[f2[:, 0]]; fn = np.cross(e1, e2); ce = v2[f2].mean(1); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    if (field(ce + fn * .004) - field(ce - fn * .004)).mean() < 0: f2 = f2[:, ::-1].copy()
    print('low', len(v2), len(f2))
    # skin: the bones whose shapes are nearest
    B = np.full((len(v2), len(BONES)), 9., F)
    for o in ops:
        if not o['cut']: B[:, IDX[o['bone']]] = np.minimum(B[:, IDX[o['bone']]], dist(o, v2))
    par = [IDX[b[1]] if b[1] else -1 for b in BONES]; hop = np.full((len(BONES),) * 2, 9); np.fill_diagonal(hop, 0)
    for i, p in enumerate(par):
        if p >= 0: hop[i, p] = hop[p, i] = 1
    for _ in range(3): hop = np.minimum(hop, (hop[:, :, None] + hop[None]).min(1))
    top = B.argmin(1); W = np.exp(-(B - B.min(1, keepdims=True)) / .022) * (hop[top] <= 2)
    W[:, IDX['jaw']] *= np.where((top == IDX['jaw']) , 1, 0); W[top == IDX['jaw']] = np.eye(len(BONES))[IDX['jaw']]
    E = sp.coo_matrix((np.ones(len(f2) * 6), (np.r_[f2[:, 0], f2[:, 1], f2[:, 2], f2[:, 1], f2[:, 2], f2[:, 0]], np.r_[f2[:, 1], f2[:, 2], f2[:, 0], f2[:, 0], f2[:, 1], f2[:, 2]])), shape=(len(v2),) * 2).tocsr(); E.data[:] = 1; E = sp.diags(1 / np.maximum(1, np.asarray(E.sum(1)).ravel())) @ E
    rigid = np.isin(top, [IDX['jaw'], IDX['head']]); W /= W.sum(1, keepdims=True)
    for _ in range(4): S = E @ W; W = np.where(rigid[:, None], W, .5 * W + .5 * S)
    q = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, q, 1); w4 /= w4.sum(1, keepdims=True)
    # unwrap, then bake colour, bumps and glow straight from the sculpture
    size = 1024; at = xatlas.Atlas(); at.add_mesh(v2, f2); po = xatlas.PackOptions(); po.resolution = size; po.padding = 3; po.bilinear = True; at.generate(pack_options=po); vm, ft, uv = at[0]; pos = v2[vm]; print('atlas', at.width, at.height, len(vm), 'charts', at.chart_count, 'use', at.utilization)
    from skimage.draw import polygon
    uvp = uv * size - .5; T3 = np.full((size, size), -1, np.int32); Pt = np.zeros((size, size, 3), F); tri = uvp[ft]
    for i, t in enumerate(tri):
        x0, y0 = np.floor(t.min(0) - 1).astype(int); x1, y1 = np.ceil(t.max(0) + 1).astype(int); x0, y0 = max(x0, 0), max(y0, 0); X, Y = np.meshgrid(np.arange(x0, min(x1, size - 1) + 1), np.arange(y0, min(y1, size - 1) + 1)); a, b, c = t; den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9: continue
        u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den; vv = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den; ww = 1 - u - vv; ok = (u > -.02) & (vv > -.02) & (ww > -.02); p = pos[ft[i]]
        Pt[Y[ok], X[ok]] = u[ok][:, None] * p[0] + vv[ok][:, None] * p[1] + ww[ok][:, None] * p[2]; T3[Y[ok], X[ok]] = i
    yy, xx = np.where(T3 >= 0); P = Pt[yy, xx]; e = .0016
    def grad(P, e): return np.stack([field(P + A(*(e * (i == 0), e * (i == 1), e * (i == 2))), True, True)[0] - field(P - A(*(e * (i == 0), e * (i == 1), e * (i == 2))), True, True)[0] for i in range(3)], 1)
    for _ in range(2): # slide each point onto the real surface
        d = field(P); g = np.stack([field(P + a) - field(P - a) for a in (A(.003, 0, 0), A(0, .003, 0), A(0, 0, .003))], 1); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; P = P - np.clip(d, -.012, .012)[:, None] * g
    D, w, c, fb, gr = field(P, True, True); N = grad(P, e); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    ao = np.ones(len(P), F)
    for s, k in ((.02, .9), (.05, .9), (.11, .8), (.2, .6)): ao *= 1 - k * np.clip((s - field(P + g * s)) / s, 0, 1) * .62
    col = np.zeros((len(P), 3), F); lerp = lambda a, b, t: A(*a) + (A(*b) - A(*a)) * np.clip(t, 0, 1)[:, None]
    suit = lerp((.30, .30, .31), (.78, .78, .76), (c - .15) * .9 + (fb - .40) * 1.1); X = np.abs(P[:, 0]); dust = np.clip((.75 - P[:, 1]) * 1.4 + (fb - .5) * 1.6, 0, 1)[:, None]
    band = ((X > .34) & (P[:, 1] > 1.33) & (P[:, 1] < 1.42)) | ((X > .10) & (P[:, 1] > .80) & (P[:, 1] < .87) & (X < .42)); suit = np.where(band[:, None], lerp((.35, .07, .02), (.85, .22, .04), (fb - .25) * 2), suit); suit = suit * (1 - .55 * dust) + A(.17, .165, .16) * .55 * dust
    chip = np.clip((fb - .56) * 14, 0, 1)[:, None]; hard = lerp((.52, .52, .52), (.84, .84, .82), (fb - .30) * 1.8 + (gr - .45)) * (1 - chip) + A(.13, .125, .12) * chip
    stripe = (P[:, 1] > 1.6) & (np.abs(P[:, 0]) < .030) & (P[:, 2] > .15) & (P[:, 1] > 2.0); hard = np.where(stripe[:, None], A(.80, .18, .04) * (1 - chip) + A(.13, .125, .12) * chip, hard)
    rubber = lerp((.030, .032, .038), (.13, .135, .15), (fb - .28) * 1.8 + (gr - .45)); rubber = rubber * (1 - .4 * dust) + A(.17, .165, .16) * .4 * dust
    crack = np.clip(1 - np.abs(np.sin(P[:, 0] * 41 + 9 * n1(P * 9)) * np.sin(P[:, 1] * 37 + 9 * n2(P * 8))) * 9, 0, 1); visor = lerp((.10, .045, .010), (.62, .34, .07), (P[:, 1] - 1.86) * 3.2 + (fb - .45)) * (1 - .8 * crack[:, None]) + A(.55, .30, .9) * .45 * crack[:, None]
    crystal = lerp((.20, .05, .42), (.80, .52, 1.), (n2(P * 30) - .15) * 1.3); mouth = lerp((.012, .006, .020), (.07, .02, .11), gr)
    for i, x in enumerate((suit, hard, rubber, visor, crystal, mouth)): col += w[:, i:i + 1] * x
    col *= (.30 + .70 * np.clip(ao, 0, 1) ** 1.1)[:, None]; glow = (w[:, CRYSTAL] * (.30 + .50 * n2(P * 30)) + w[:, MOUTH] * .22 + w[:, VISOR] * crack * .5).astype(F)
    def image(x, blur=0):
        a = np.zeros((size, size) + x.shape[1:], F); a[yy, xx] = x; m = np.zeros((size, size), bool); m[yy, xx] = True
        from scipy.ndimage import distance_transform_edt
        ii = distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(ii)]
    enc = lambda im, q, **o: (lambda b: (im.save(b, 'WEBP', quality=q, method=6, **o), 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode())[1])(io.BytesIO())
    srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 1e-6, 1) ** (1 / 2.4) - .055)
    ci = Image.fromarray((np.clip(srgb(image(col)), 0, 1) * 255).astype(np.uint8)); ni = Image.fromarray((np.clip(image(N) * .5 + .5, 0, 1) * 255).astype(np.uint8)); gi = Image.fromarray((np.clip(image(glow), 0, 1) * 255).astype(np.uint8)).resize((size // 2,) * 2, Image.BOX).convert('RGB')
    # clumps of matted hair: thin bent spikes, two sides each
    rng = np.random.default_rng(12); hp, hi_, hw, hb, ht, hn = [], [], [], [], [], []
    cand = rng.permutation(len(v2)); gn = np.stack([field(v2 + a) - field(v2 - a) for a in (A(.004, 0, 0), A(0, .004, 0), A(0, 0, .004))], 1); gn /= np.linalg.norm(gn, axis=1, keepdims=True) + 1e-9; _, mv = field(v2, mats=True); used = []
    for i in cand: # crystals that have grown through the suit, most of them on one shoulder and down that arm
        if mv[i, SUIT] < .7 and mv[i, HARD] < .7 or len(used) > 150: continue
        p, nn = v2[i], gn[i]; name = BONES[top[i]][0]; near = np.linalg.norm(p - A(.36, 1.80, .02))
        if name in ('head', 'jaw', 'neck') or rng.random() > (.9 if near < .20 else .30 if p[0] > .30 and p[1] > .7 else .02): continue
        if used and np.min(np.linalg.norm(np.array(used) - p, axis=1)) < .026: continue
        used.append(p); L = rng.uniform(.05, .11) + max(0, .20 - near) * rng.uniform(.3, .9); d = nn + rng.normal(0, .35, 3).astype(F) + A(0, .25, 0); d /= np.linalg.norm(d); q0 = np.cross(d, A(.3, .2, .9)); q0 /= np.linalg.norm(q0); q1 = np.cross(d, q0); r = L * rng.uniform(.13, .20); tone = rng.uniform(.75, 1.05)
        for s0 in range(5): # five flat sides
            a0, a1 = s0 * 1.2566, (s0 + 1) * 1.2566; o0, o1 = q0 * np.cos(a0) + q1 * np.sin(a0), q0 * np.cos(a1) + q1 * np.sin(a1); base = len(hp); no = (o0 + o1) / np.linalg.norm(o0 + o1); t = tone * rng.uniform(.75, 1.1)
            for x in (p - d * .01 + o0 * r, p - d * .01 + o1 * r, p + d * L * .7 + o0 * r * .85, p + d * L * .7 + o1 * r * .85, p + d * L): hp.append(x); hn.append(no); hw.append(i); ht.append(t)
            hi_ += [base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4]
    nv = len(pos); hp = np.array(hp, F); hw = np.array(hw); print('tufts', len(used), len(hi_) // 3)
    allp = np.r_[pos, hp]; alluv = np.r_[uv, np.c_[np.full(len(hp), -1.), ht]].astype(F); alln = np.r_[np.zeros((nv, 3)), np.array(hn)]; src = np.r_[vm, hw]; idx = np.r_[ft.ravel(), np.array(hi_) + nv].astype(np.uint16); assert len(allp) < 65536
    lo2, hi2 = allp.min(0), allp.max(0); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); pq = np.round((allp - lo2) / (hi2 - lo2) * 65535).astype(np.uint16); wq = np.round(w4[src] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    data = dict(bones=[[b[0], par[i], *[round(float(x), 4) for x in b[2]]] for i, b in enumerate(BONES)], lo=[float(x) for x in lo2], hi=[float(x) for x in hi2], n=len(allp), pos=b64(pq), uv=b64(np.round((alluv + 1) / 3 * 65535).astype(np.uint16)), nor=b64(np.round(alln * 127).astype(np.int8)), bone=b64(q[src].astype(np.uint8)), weight=b64(wq.astype(np.uint8)), idx=b64(idx), color=enc(ci, 82), normal=enc(ni, 84), glow=enc(gi, 80))
    s = '// Generated by source/make-nobody.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), {k: len(x) for k, x in data.items() if isinstance(x, str)}, 'tris', len(idx) // 3)
