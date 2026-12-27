# Sculpts Rime, the yeti of Level 5, out of simple shapes, the same way as make-monster.py does the Stoker: the same skeleton, a skinned low-poly mesh with baked textures, and tufts of long fur.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-yeti.py yeti-model.js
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
HIDE, SKIN, HORN, EYE, CLAW, MOUTH = range(6) # white fur, blue-grey leather, horns, eyes, teeth and claws, and the dark inside
ops = []
def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(F)
def rc(bone, a, b, ra, rb, mat=HIDE, k=.05, cut=False): a, b = A(*a), A(*b); r = max(ra, rb); ops.append(dict(t='rc', a=a, b=b, ra=ra, rb=rb, bone=bone, mat=mat, k=k, cut=cut, lo=np.minimum(a, b) - r, hi=np.maximum(a, b) + r))
def el(bone, c, r, R=None, mat=HIDE, k=.05, cut=False): c, r = A(*c), A(*r); m = r.max() if R is not None else r; ops.append(dict(t='el', c=c, r=r, R=R, bone=bone, mat=mat, k=k, cut=cut, lo=c - m, hi=c + m))
def tube(bone, pts, r0, r1, **o):
    for i in range(len(pts) - 1): n = len(pts) - 1; rc(bone, pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n, **o)
def ring(bone, c, R, rad, r, n=14, **o):
    P = [tuple(A(*c) + R @ A(np.cos(a) * rad, 0, np.sin(a) * rad)) for a in np.linspace(0, 2 * np.pi, n + 1)]; tube(bone, P, r, r, **o)

def build():
    M = lambda p, s: (p[0] * s, p[1], p[2])
    # a barrel of a body under a hump of shoulders, heavier than the Stoker's
    el('hips', (0, 1.02, -.16), (.235, .19, .20), k=.07); rc('hips', (-.13, 1.0, -.16), (.13, 1.0, -.16), .15, .15, k=.06)
    rc('spine', (0, 1.10, -.15), (0, 1.38, -.09), .205, .245, k=.09); el('spine', (0, 1.20, .02), (.215, .20, .16), k=.09) # a round belly
    el('chest', (0, 1.55, -.02), (.375, .31, .30), rot(.35), k=.10); el('chest', (0, 1.77, -.09), (.36, .20, .25), rot(.5), k=.11)
    for s, S in ((1, 'L'), (-1, 'R')):
        el('chest', M((.24, 1.62, -.14), s), (.17, .25, .15), rot(.4, 0, -.3 * s), k=.07); el('chest', M((.13, 1.54, .16), s), (.15, .15, .10), rot(.25, 0, .15 * s), k=.09)
        rc('clav' + S, M((.10, 1.72, .12), s), M((.38, 1.73, .10), s), .085, .095, k=.07)
    # the head sits low between the shoulders: a heavy brow, a flat dark face and a wide jaw
    rc('neck', (0, 1.70, .06), (0, 1.86, .30), .175, .135, k=.09)
    H = lambda x, y, z: (x, 1.93 + y, .43 + z)
    el('head', H(0, .065, -.02), (.150, .150, .165), k=.05); rc('head', H(0, .19, -.06), H(0, .115, .06), .055, .075, k=.07) # a crest
    el('head', H(0, .015, .095), (.105, .098, .082), mat=SKIN, k=.03); el('head', H(0, -.038, .135), (.080, .048, .072), mat=SKIN, k=.04) # face and muzzle
    for s in (1, -1):
        tube('head', [H(s * .010, .078, .155), H(s * .052, .092, .152), H(s * .098, .070, .108), H(s * .122, .02, .05)], .030, .024, mat=SKIN, k=.022) # brow
        el('head', H(s * .052, .034, .160), (.034, .026, .040), rot(0, .3 * s, -.15 * s), mat=MOUTH, k=.012, cut=True)
        el('head', H(s * .050, .033, .134), (.0185, .0185, .0185), mat=EYE, k=.002)
        el('head', H(s * .080, -.012, .135), (.034, .028, .030), mat=SKIN, k=.03) # cheek
        el('head', H(s * .017, -.004, .204), (.0105, .010, .016), mat=MOUTH, k=.006, cut=True); el('head', H(s * .021, .000, .186), (.021, .017, .020), mat=SKIN, k=.016) # nose
        # two horns, curling back like a ram's
        P = []
        for t in np.linspace(0, 1, 11): a = t * 4.4; r = .125 * (1 - .28 * t); P.append(H(s * (.118 + .085 * t + .02 * np.sin(a)), .100 + .055 - r * np.cos(a) * .9 + .03, -.035 - r * np.sin(a)))
        for i in range(10): r0, r1 = .046 * (1 - .078 * i), .046 * (1 - .078 * (i + 1)); rc('head', P[i], P[i + 1], r0 * (1.08 if i % 2 else .98), r1, mat=HORN, k=.010)
        tube('head', [H(s * .120, .02, .04), H(s * .130, -.06, .05), H(s * .105, -.135, .075)], .044, .018, k=.04) # whiskers
    el('head', H(0, -.092, .115), (.066, .030, .115), mat=MOUTH, k=.012, cut=True)
    jaw = lambda x, y, z: (x, 1.795 + y, .43 + z)
    for s in (1, -1): rc('jaw', jaw(s * .108, .050, -.01), jaw(s * .098, -.040, .02), .030, .034, k=.02); tube('jaw', [jaw(s * .096, -.040, .02), jaw(s * .080, -.050, .10), jaw(s * .044, -.050, .165), jaw(0, -.048, .185)], .034, .036, mat=SKIN, k=.022)
    el('jaw', jaw(0, -.048, .09), (.070, .022, .095), mat=MOUTH, k=.02); tube('jaw', [jaw(0, -.075, .15), jaw(0, -.13, .14), jaw(0, -.20, .10)], .060, .016, k=.03) # and a beard
    n = 9
    for i in range(n):
        a = (i - 4) / 4 * 1.2; x, z = np.sin(a) * .064, .085 + np.cos(a) * .120; L = .022 + .006 * np.sin(i * 5); rc('head', H(x, -.066, z), H(x, -.066 - L, z + .004), .0115, .0070, mat=CLAW, k=.003)
        if i in (1, 7): rc('jaw', jaw(x, -.030, z - .005), jaw(x * 1.12, .052, z + .018), .0165, .0050, mat=CLAW, k=.004) # two tusks
        elif 0 < i < 8: rc('jaw', jaw(x * .95, -.030, z - .01), jaw(x * .95, -.004, z - .008), .0110, .0070, mat=CLAW, k=.003)
    for s, S in ((1, 'L'), (-1, 'R')): # arms like tree trunks, and big leather hands
        m = lambda *p: M(p, s)
        el('arm' + S, m(.415, 1.69, .06), (.160, .165, .160), k=.08); rc('arm' + S, m(.42, 1.64, .05), m(.60, 1.18, -.01), .130, .098, k=.06)
        rc('fore' + S, m(.60, 1.16, -.01), m(.655, .70, .13), .108, .092, k=.05); el('fore' + S, m(.640, .86, .08), (.112, .19, .112), rot(-.32, 0, .1 * s), k=.05)
        el('hand' + S, m(.652, .540, .200), (.080, .098, .060), rot(-.5, 0, .04 * s), mat=SKIN, k=.03); el('hand' + S, m(.660, .575, .155), (.075, .065, .050), k=.03)
        for f, (r0, r1) in {'fa': (.033, .029), 'fb': (.035, .030), 'fc': (.033, .028), 'fd': (.034, .029)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + (d * .7 + A(0, -.45, -.3 if f != 'fd' else .1)) * .095; c = e + (A(0, -.8, -.45) if f != 'fd' else A(-.2 * s, -.8, .35)) * .065
            rc('hand' + S, m(.65, .57, .18), tuple(a), .042, r0, mat=SKIN, k=.02); rc(f + '1' + S, tuple(a), tuple(b), r0 * 1.1, r1, mat=SKIN, k=.012); el(f + '2' + S, tuple(b), (r1 * 1.12,) * 3, mat=SKIN, k=.01); rc(f + '2' + S, tuple(b), tuple(e), r1, r1 * .9, mat=SKIN, k=.01); rc(f + '2' + S, tuple(e - d * .012), tuple(c), r1 * .75, .006, mat=CLAW, k=.006)
        rc('thigh' + S, m(.17, 1.0, -.15), m(.25, .62, .04), .165, .118, k=.06); rc('shin' + S, m(.25, .60, .04), m(.26, .22, -.15), .115, .088, k=.05); el('shin' + S, m(.258, .34, -.09), (.112, .15, .112), k=.05)
        el('foot' + S, m(.26, .16, -.17), (.082, .085, .088), k=.04); rc('foot' + S, m(.26, .115, -.15), m(.28, .070, .06), .080, .078, k=.04)
        for i, x in enumerate((-.062, 0, .062)): rc('toe' + S, m(.28 + x * .6, .058, .06), m(.28 + x * 1.3, .045, .165), .046, .038, mat=SKIN, k=.015); rc('toe' + S, m(.28 + x * 1.3, .045, .175), m(.28 + x * 1.45, .012, .235), .022, .006, mat=CLAW, k=.006)

build()
def dist(o, P):
    if o['t'] == 'rc': d = o['b'] - o['a']; t = np.clip(((P - o['a']) @ d) / max(1e-9, d @ d), 0, 1); return np.linalg.norm(P - o['a'] - t[:, None] * d, axis=1) - (o['ra'] + (o['rb'] - o['ra']) * t)
    q = P - o['c']; q = q @ o['R'] if o['R'] is not None else q; k0 = np.linalg.norm(q / o['r'], axis=1); k1 = np.linalg.norm(q / o['r'] ** 2, axis=1); return np.where(k0 < 1e-4, -o['r'].min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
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
        mm = w; hide = mm[:, HIDE]; f = fbm(P * 14); g = fbm(P * 55, 3)
        fib = n2(P * A(70, 9, 70) + 2.5 * n1(P * 8)[:, None]) # strands, hanging down
        D = D + hide * (-.013 * (fib - .5) - .012 * (f - .47)) + mm[:, SKIN] * (-.004 * (g - .44) - .003 * (f - .47)) + mm[:, HORN] * (.005 * np.sin(np.linalg.norm(P - A(0, 2.02, .38), axis=1) * 190) - .003 * (g - .44)) + mm[:, CLAW] * (-.0012 * (n2(P * A(160, 30, 160)) - .5)); return (D, w, fib, f, g)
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
    hide = lerp((.36, .43, .53), (.90, .94, .98), (c - .28) * 1.7 + (fb - .45) * .8); low = np.clip((.55 - P[:, 1]) * 1.6, 0, 1)[:, None] * .35; hide = hide * (1 - low) + A(.50, .60, .74) * low
    skin = lerp((.055, .080, .115), (.20, .27, .35), (fb - .28) * 1.8 + (gr - .45)); horn = lerp((.10, .085, .075), (.46, .40, .34), .5 + .5 * np.sin(np.linalg.norm(P - A(0, 2.02, .38), axis=1) * 190) * .7 + (gr - .45)); eyes = lerp((.55, .85, 1.), (.75, .95, 1.), gr); claw = lerp((.40, .38, .36), (.88, .86, .80), (n2(P * A(60, 12, 60)) - .2) * 1.3); mouth = lerp((.05, .02, .035), (.16, .05, .07), gr)
    for i, x in enumerate((hide, skin, horn, eyes, claw, mouth)): col += w[:, i:i + 1] * x
    col *= (.30 + .70 * np.clip(ao, 0, 1) ** 1.1)[:, None]; glow = np.zeros(len(P), F) # nothing in him glows. His eyes get their light in hunter.js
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
    def dens(p, n, b):
        name = BONES[b][0]
        if name == 'head': return (.9, .10) if n[2] < .55 else (0, 0)
        if name == 'jaw': return .8, .10
        if name.startswith('fore') or name.startswith('shin'): return .85, .17
        if name.startswith('arm') or name.startswith('clav') or name.startswith('thigh'): return .7, .14
        if name.startswith('foot') or name.startswith('hand'): return .6, .08
        return .75, .15 if n[2] < .3 else .11
    for i in cand:
        if mv[i, HIDE] < .7 or len(used) > 2300: continue
        p, nn = v2[i], gn[i]; k, L = dens(p, nn, top[i])
        if rng.random() > k: continue
        if used and np.min(np.linalg.norm(np.array(used) - p, axis=1)) < .020: continue
        used.append(p); L *= rng.uniform(.6, 1.35); back = BONES[top[i]][0] in ('chest', 'neck', 'head', 'spine'); flow = A(0, -.75, -.65) if back else A(0, -1, -.25); flow = flow + rng.normal(0, .30, 3).astype(F); flow -= nn * (flow @ nn) * .8; flow /= np.linalg.norm(flow); sidew = np.cross(flow, nn); sidew /= np.linalg.norm(sidew) + 1e-9; r = rng.uniform(.009, .017); base = len(hp); tone = rng.uniform(.80, 1.02); up = .55 if back else .3
        for j, (t, ww) in enumerate(((0, 1.), (.45, .8))):
            cen = p - nn * .006 + flow * L * t * (.75 + .25 * t) + nn * L * up * (t - .55 * t * t); no = nn - flow * .5 * t
            for a in (sidew, -sidew): hp.append(cen + a * r * ww); nq = a * .22 + nn; hn.append(nq / np.linalg.norm(nq)); hw.append(i); ht.append(tone * (.72 + .28 * t))
        hp.append(p + flow * L * .98 + nn * L * up * .42 - A(0, L * .10, 0)); hn.append(nn); hw.append(i); ht.append(tone * 1.08)
        hi_ += [base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4]
    nv = len(pos); hp = np.array(hp, F); hw = np.array(hw); print('tufts', len(used), len(hi_) // 3)
    allp = np.r_[pos, hp]; alluv = np.r_[uv, np.c_[np.full(len(hp), -1.), ht]].astype(F); alln = np.r_[np.zeros((nv, 3)), np.array(hn)]; src = np.r_[vm, hw]; idx = np.r_[ft.ravel(), np.array(hi_) + nv].astype(np.uint16); assert len(allp) < 65536
    lo2, hi2 = allp.min(0), allp.max(0); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); pq = np.round((allp - lo2) / (hi2 - lo2) * 65535).astype(np.uint16); wq = np.round(w4[src] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    data = dict(bones=[[b[0], par[i], *[round(float(x), 4) for x in b[2]]] for i, b in enumerate(BONES)], lo=[float(x) for x in lo2], hi=[float(x) for x in hi2], n=len(allp), pos=b64(pq), uv=b64(np.round((alluv + 1) / 3 * 65535).astype(np.uint16)), nor=b64(np.round(alln * 127).astype(np.int8)), bone=b64(q[src].astype(np.uint8)), weight=b64(wq.astype(np.uint8)), idx=b64(idx), color=enc(ci, 82), normal=enc(ni, 84), glow=enc(gi, 80))
    s = '// Generated by source/make-yeti.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), {k: len(x) for k, x in data.items() if isinstance(x, str)}, 'tris', len(idx) // 3)
