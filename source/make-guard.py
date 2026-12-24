# Sculpts the Lifeguard of the flooded pool halls in dreamcore, the same way as make-flesh.py: a skinned low-poly mesh with baked textures.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-guard.py guard-model.js 15000
import sys, json, base64, io, numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
import fast_simplification, xatlas
from PIL import Image, ImageFilter
F = np.float32
A = lambda *p: np.array(p, F)

# ---- the skeleton: name, parent, where the joint is. Left is +x, and it looks along +z. The hands hang straight down with their palms to the back,
# so that monster.js can lay them flat on the ground or fit them to a player's own hands
SIDE = [('clav', 'chest', (.08, 1.60, .05)), ('arm', 'clav', (.335, 1.60, .02)), ('fore', 'arm', (.49, 1.03, -.05)), ('hand', 'fore', (.575, .43, .02)),
        ('fa1', 'hand', (.515, .275, .025)), ('fa2', 'fa1', (.480, .135, .035)), ('fb1', 'hand', (.578, .260, .028)), ('fb2', 'fb1', (.580, .105, .038)),
        ('fc1', 'hand', (.640, .275, .025)), ('fc2', 'fc1', (.678, .140, .035)), ('fd1', 'hand', (.512, .375, .035)), ('fd2', 'fd1', (.430, .285, .050)),
        ('thigh', 'hips', (.125, .95, -.11)), ('shin', 'thigh', (.20, .55, .06)), ('foot', 'shin', (.21, .165, -.15)), ('toe', 'foot', (.225, .05, .05))]
BONES = [('hips', None, (0, 1.00, -.12)), ('spine', 'hips', (0, 1.17, -.11)), ('chest', 'spine', (0, 1.38, -.05)), ('neck', 'chest', (0, 1.66, .06)), ('head', 'neck', (0, 1.80, .17)), ('jaw', 'head', (0, 1.795, .235))]
for s, m in (('L', 1), ('R', -1)):
    for n, p, (x, y, z) in SIDE: BONES.append((n + s, p if p in ('hips', 'chest') else p + s, (x * m, y, z)))
IDX = {b[0]: i for i, b in enumerate(BONES)}; J = {b[0]: A(*b[2]) for b in BONES}

# ---- shapes. Every one has a bone, a material and how softly it melts into what is already there
HIDE, BONE, IRON, EMBER, CLAW, MOUTH = range(6)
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
    # torso: long, smooth and wet, with a swimmer's shoulders and a narrow waist, in red swimming trunks
    el('hips', (0, .985, -.12), (.150, .105, .112), mat=BONE, k=.05); rc('hips', (0, 1.055, -.12), (0, 1.075, -.118), .122, .122, mat=CLAW, k=.012); rc('spine', (0, 1.06, -.12), (0, 1.32, -.08), .104, .128, k=.07)
    el('chest', (0, 1.45, -.03), (.235, .225, .160), rot(.15), k=.08); el('chest', (0, 1.60, -.02), (.30, .092, .118), rot(.2), k=.08)
    for i in range(12): t = i / 11; el('hips' if i < 2 else 'spine' if i < 6 else 'chest', (0, 1.0 + .70 * t, -.196 + .060 * t ** 3), (.016, .022, .030), rot(-.35 + .8 * t), k=.034)
    for s, S in ((1, 'L'), (-1, 'R')):
        el('chest', M((.105, 1.525, .088), s), (.115, .075, .050), rot(.25, .35 * s, -.2 * s), k=.045)
        for i in range(4): rc('chest', M((.205 - .012 * i, 1.44 - .050 * i, -.045), s), M((.145 - .010 * i, 1.395 - .050 * i, .085), s), .018, .010, k=.030) # ribs under the skin
        el('chest', M((.150, 1.47, -.135), s), (.100, .170, .045), rot(.12, -.35 * s, -.25 * s), k=.05); rc('chest', M((.05, 1.70, -.04), s), M((.30, 1.62, .0), s), .052, .058, k=.05)
        rc('clav' + S, M((.03, 1.625, .098), s), M((.31, 1.645, .040), s), .014, .020, k=.03); el('hips', M((.085, .96, -.18), s), (.072, .078, .062), mat=BONE, k=.04)
    rc('neck', (0, 1.62, .02), (0, 1.80, .130), .078, .070, k=.06)
    tube('chest', [(.075, 1.70, .055), (.060, 1.60, .140), (.012, 1.500, .168)], .0065, .0065, mat=BONE, k=.004); tube('chest', [(-.075, 1.70, .055), (-.060, 1.60, .140), (-.012, 1.500, .168)], .0065, .0065, mat=BONE, k=.004)
    rc('chest', (-.022, 1.478, .172), (.022, 1.478, .172), .021, .021, mat=EMBER, k=.004); rc('chest', (.015, 1.488, .178), (.055, 1.492, .186), .010, .009, mat=EMBER, k=.004) # its whistle
    # the head: round, with a monkey's round ears, a white bathing cap, big round goggles and a smile that is a little too wide
    H = lambda x, y, z: (x, 1.90 + y, .215 + z)
    el('head', H(0, .062, -.030), (.160, .158, .165), k=.02); el('head', H(0, .020, .080), (.134, .112, .076), mat=IRON, k=.03); el('head', H(0, -.050, .115), (.112, .056, .078), mat=IRON, k=.035)
    el('head', H(0, .106, -.040), (.170, .132, .170), rot(-.32), mat=CLAW, k=.006) # the cap
    for s in (1, -1):
        el('head', H(s * .185, .045, -.030), (.066, .078, .024), rot(0, .45 * s, 0), k=.018); el('head', H(s * .198, .045, -.010), (.044, .054, .022), rot(0, .45 * s, 0), mat=IRON, k=.008, cut=True)
        el('head', H(s * .070, .050, .128), (.066, .066, .040), rot(0, .32 * s, 0), mat=MOUTH, k=.006); el('head', H(s * .073, .050, .148), (.054, .054, .034), rot(0, .32 * s, 0), mat=EMBER, k=.002) # goggles: a dark rim with a lens in it
        el('head', H(s * .014, -.022, .190), (.007, .010, .020), rot(0, 0, .4 * s), mat=MOUTH, k=.005, cut=True)
        tube('head', [H(s * .125, .052, .095), H(s * .168, .062, .0), H(s * .150, .080, -.120), H(0, .088, -.206)], .014, .014, mat=MOUTH, k=.004) # their strap
    rc('head', H(-.02, .058, .165), H(.02, .058, .165), .011, .011, mat=MOUTH, k=.006)
    el('head', H(0, -.112, .085), (.100, .034, .112), mat=MOUTH, k=.012, cut=True)
    jaw = lambda x, y, z: (x, 1.795 + y, .215 + z)
    for s in (1, -1):
        rc('jaw', jaw(s * .118, .035, -.01), jaw(s * .110, -.050, .025), .024, .026, k=.018); tube('jaw', [jaw(s * .110, -.050, .025), jaw(s * .094, -.070, .100), jaw(s * .050, -.082, .160), jaw(0, -.086, .178)], .028, .030, mat=IRON, k=.024)
        rc('jaw', jaw(s * .122, .02, .010), jaw(s * .100, -.050, .06), .013, .013, k=.012)
    el('jaw', jaw(0, -.074, .085), (.084, .016, .085), mat=MOUTH, k=.012); rc('neck', (0, 1.70, .150), (0, 1.735, .215), .046, .050, mat=MOUTH, k=.02)
    n = 13
    for i in range(n): # neat, even teeth
        a = (i - (n - 1) / 2) / ((n - 1) / 2) * 1.3; x, z = np.sin(a) * .094, .062 + np.cos(a) * .118; rc('head', H(x, -.088, z), H(x * .98, -.118, z + .003), .0122, .0112, mat=CLAW, k=.002)
        if i not in (0, n - 1): xx, zz = np.sin(a) * .086, .042 + np.cos(a) * .110; rc('jaw', jaw(xx, -.060, zz), jaw(xx * .98, -.034, zz + .003), .0115, .0105, mat=CLAW, k=.002)
    for s, S in ((1, 'L'), (-1, 'R')):
        m = lambda *p: M(p, s)
        el('arm' + S, m(.335, 1.590, .015), (.085, .092, .084), k=.06); rc('arm' + S, m(.350, 1.56, .012), m(.486, 1.055, -.046), .058, .040, k=.05); el('fore' + S, m(.490, 1.045, -.055), (.040, .046, .040), k=.03)
        rc('fore' + S, m(.490, 1.03, -.048), m(.572, .455, .018), .042, .026, k=.035); el('fore' + S, m(.518, .86, -.030), (.044, .115, .042), rot(0, 0, .14 * s), k=.04); rc('hand' + S, m(.570, .46, .018), m(.582, .385, .022), .029, .034, k=.025); el('hand' + S, m(.580, .345, .024), (.056, .066, .022), k=.028)
        tips = []
        for f, (r0, r1) in {'fa': (.0175, .0150), 'fb': (.0180, .0155), 'fc': (.0175, .0150), 'fd': (.0180, .0150)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + d * (.105 if f != 'fd' else .07) + A(0, 0, -.014); w = m(*{'fa': (.560, .375, .020), 'fb': (.580, .375, .022), 'fc': (.602, .372, .022), 'fd': (.552, .405, .020)}[f])
            rc('hand' + S, w, tuple(a), .018, r0, k=.016); rc(f + '1' + S, tuple(a), tuple(b), r0, r1, k=.012); rc(f + '2' + S, tuple(b), tuple(e), r1, .0130, k=.010); el(f + '2' + S, tuple(e), (.0185, .0185, .0165), mat=IRON, k=.012); tips.append((a, b)) # round soft finger ends, like a frog's
        for i in (0, 1): # skin between the fingers
            for t in (.15, .4, .65, .85): p, q = tips[i][0] + (tips[i][1] - tips[i][0]) * t, tips[i + 1][0] + (tips[i + 1][1] - tips[i + 1][0]) * t; rc(('fa', 'fb')[i] + '1' + S, tuple(p), tuple(q), .0070, .0070, mat=IRON, k=.010)
        rc('thigh' + S, m(.125, .95, -.105), m(.170, .74, -.02), .100, .086, mat=BONE, k=.045); rc('thigh' + S, m(.170, .755, -.025), m(.1705, .75, -.023), .092, .092, mat=CLAW, k=.006); rc('thigh' + S, m(.165, .78, -.03), m(.20, .57, .05), .074, .050, k=.03) # the trunks have a white hem
        el('shin' + S, m(.20, .555, .070), (.040, .046, .036), k=.03); rc('shin' + S, m(.20, .54, .05), m(.21, .175, -.14), .050, .028, k=.03); el('shin' + S, m(.206, .41, -.060), (.050, .120, .052), rot(.5), k=.035)
        el('foot' + S, m(.21, .150, -.165), (.032, .038, .038), k=.02); rc('foot' + S, m(.21, .145, -.14), m(.225, .055, .04), .034, .038, k=.028)
        for x in (-.060, -.020, .020, .060): rc('toe' + S, m(.225 + x * .5, .042, .04), m(.225 + x * 1.7, .022, .205), .020, .015, k=.012); el('toe' + S, m(.225 + x * 1.75, .022, .212), (.021, .015, .021), mat=IRON, k=.010) # long webbed feet
        for z in (.08, .12, .16): rc('toe' + S, m(.225 - .055 * (1 + z * 2.2), .018, z), m(.225 + .055 * (1 + z * 2.2), .018, z), .009, .009, mat=IRON, k=.012)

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
_c = np.random.default_rng(9).uniform((-1.1, -.1, -.9), (1.1, 2.6, 1.1), (5200, 3)).astype(F); cells = cKDTree(_c * A(1.25, .8, 1.25))
def cracks(P): # how far from the nearest crease in the hide
    Q = P + .035 * np.stack([n1(P * 9), n2(P * 9 + 4), n1(P * 9 + 9)], 1) ; d, _ = cells.query(Q * A(1.25, .8, 1.25), k=2, workers=-1); return (d[:, 1] - d[:, 0]).astype(F)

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
        mm = w; hide = mm[:, HIDE]; c = cracks(P); f = fbm(P * 14); g = fbm(P * 55, 3)
        D = D + (hide + .6 * mm[:, IRON]) * (-.0022 * (f - .47) - .0007 * (g - .44)) + mm[:, BONE] * (.0016 * np.sin(P[:, 1] * 60 + 5 * f) * .5 - .0010 * (g - .44)); return (D, w, c, f, g)
    return (D, w) if mats else D

if __name__ == '__main__':
    out = sys.argv[1]; h = .0066; lo, hi = A(-.80, -.09, -.40), A(.80, 2.24, .52); n = np.ceil((hi - lo) / h).astype(int)
    G = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i], dtype=F) for i in range(3)], indexing='ij'), -1).astype(F); V = np.full(tuple(n), .3, F)
    for o in ops: # the same as field(), a block at a time
        m = .06 + o['k']; a = np.maximum(((o['lo'] - m - lo) / h).astype(int), 0); b = np.minimum(((o['hi'] + m - lo) / h).astype(int) + 1, n); s = tuple(slice(a[i], b[i]) for i in range(3)); P = G[s].reshape(-1, 3); d = dist(o, P).reshape(V[s].shape).astype(F); V[s] = -smin(-V[s], d, o['k']) if o['cut'] else smin(V[s], d, o['k'])
    v, f, _, _ = marching_cubes(V, 0, spacing=(h,) * 3); v = v.astype(F) + lo; f = f[:, ::-1].astype(np.int32) if False else f.astype(np.int32)
    # drop loose bits inside
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    k, lab = connected_components(sp.coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(v),) * 2), directed=False); cnt = np.bincount(lab); keep = cnt[lab] > 60; f = f[keep[f[:, 0]]]
    print('full', len(v), len(f), 'parts', (cnt > 60).sum())
    target = int(sys.argv[2]) if len(sys.argv) > 2 else 15000; v2, f2 = fast_simplification.simplify(v, f, 1 - target / len(f), agg=3); v2 = v2.astype(F); f2 = f2.astype(np.uint32)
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
    f1 = np.clip((fb - .28) * 2.2, 0, 1); spots = np.clip((n2(P * 16 + 3) - .60) * 4, 0, 1)[:, None] * np.clip((P[:, 2:3] * -4 + .55), .1, 1) * .55
    hide = lerp((.20, .42, .43), (.42, .64, .61), f1); hide = hide * (1 - spots) + A(.12, .30, .35) * spots; hide = hide + (A(.60, .70, .62) - hide) * np.clip((P[:, 2:3] - .02) * 3, 0, .55) # pale in front, darker with spots on its back
    bone = lerp((.50, .030, .030), (.66, .055, .045), f1); iron = lerp((.60, .62, .54), (.78, .74, .64), f1); ember = np.where((P[:, 1:2] < 1.6), lerp((.70, .06, .04), (.80, .09, .06), f1), lerp((.010, .030, .045), (.030, .085, .115), f1)); claw = lerp((.76, .78, .74), (.88, .88, .83), f1); mouth = lerp((.010, .016, .022), (.022, .030, .040), gr)
    for o in ops:
        if o['cut'] and o['mat'] == MOUTH: k = np.clip((.007 - dist(o, P)) / .010, 0, 1)[:, None]; iron = iron * (1 - k) + .006 * k; hide = hide * (1 - k) + .006 * k
    for i, x in enumerate((hide, bone, iron, ember, claw, mouth)): col += w[:, i:i + 1] * x
    col *= (.18 + .82 * np.clip(ao, 0, 1) ** 1.15)[:, None]
    glow = np.zeros(len(P), F) # nothing burns in this one
    def image(x, blur=0):
        a = np.zeros((size, size) + x.shape[1:], F); a[yy, xx] = x; m = np.zeros((size, size), bool); m[yy, xx] = True
        from scipy.ndimage import distance_transform_edt
        ii = distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(ii)]
    enc = lambda im, q, **o: (lambda b: (im.save(b, 'WEBP', quality=q, method=6, **o), 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode())[1])(io.BytesIO())
    srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 1e-6, 1) ** (1 / 2.4) - .055)
    ci = Image.fromarray((np.clip(srgb(image(col)), 0, 1) * 255).astype(np.uint8)); ni = Image.fromarray((np.clip(image(N) * .5 + .5, 0, 1) * 255).astype(np.uint8)); gi = Image.fromarray((np.clip(image(glow), 0, 1) * 255).astype(np.uint8)).resize((16, 16), Image.BOX).convert('RGB')
    lo2, hi2 = pos.min(0), pos.max(0); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); idx = ft.ravel().astype(np.uint16); assert len(pos) < 65536; pq = np.round((pos - lo2) / (hi2 - lo2) * 65535).astype(np.uint16); wq = np.round(w4[vm] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    data = dict(bones=[[b[0], par[i], *[round(float(x), 4) for x in b[2]]] for i, b in enumerate(BONES)], lo=[float(x) for x in lo2], hi=[float(x) for x in hi2], n=len(pos), pos=b64(pq), uv=b64(np.round((uv + 1) / 3 * 65535).astype(np.uint16)), nor=b64(np.zeros((len(pos), 3), np.int8)), bone=b64(q[vm].astype(np.uint8)), weight=b64(wq.astype(np.uint8)), idx=b64(idx), color=enc(ci, 82), normal=enc(ni, 84), glow=enc(gi, 80))
    s = '// Generated by source/make-guard.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), {k: len(x) for k, x in data.items() if isinstance(x, str)}, 'tris', len(idx) // 3)
