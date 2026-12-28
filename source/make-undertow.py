# Sculpts Undertow, the owner's own giant from the deep sea, the same way as make-siren.py does Mayday: a skinned low-poly mesh with baked textures.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-undertow.py undertow-model.js 18000
import sys, json, base64, io, numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
import fast_simplification, xatlas
from PIL import Image, ImageFilter
F = np.float32
A = lambda *p: np.array(p, F)

# ---- the skeleton: name, parent, where the joint is. Left is +x, and it looks along +z. The hands hang straight down with their palms to the back
SIDE = [('clav', 'chest', (.08, 1.60, .02)), ('arm', 'clav', (.33, 1.60, .0)), ('fore', 'arm', (.445, 1.08, -.04)), ('hand', 'fore', (.500, .55, .03)),
        ('fa1', 'hand', (.440, .400, .035)), ('fa2', 'fa1', (.408, .265, .045)), ('fb1', 'hand', (.503, .385, .038)), ('fb2', 'fb1', (.505, .235, .048)),
        ('fc1', 'hand', (.565, .400, .035)), ('fc2', 'fc1', (.600, .270, .045)), ('fd1', 'hand', (.440, .495, .045)), ('fd2', 'fd1', (.360, .410, .060)),
        ('thigh', 'hips', (.150, .98, -.06)), ('shin', 'thigh', (.195, .55, .05)), ('foot', 'shin', (.200, .15, -.07)), ('toe', 'foot', (.215, .050, .06))]
BONES = [('hips', None, (0, 1.00, -.06)), ('spine', 'hips', (0, 1.20, -.07)), ('chest', 'spine', (0, 1.44, -.03)), ('neck', 'chest', (0, 1.66, .06)), ('head', 'neck', (0, 1.80, .13)), ('jaw', 'head', (0, 1.755, .15))]
for s, m in (('L', 1), ('R', -1)):
    for n, p, (x, y, z) in SIDE: BONES.append((n + s, p if p in ('hips', 'chest') else p + s, (x * m, y, z)))
IDX = {b[0]: i for i, b in enumerate(BONES)}; J = {b[0]: A(*b[2]) for b in BONES}

# ---- shapes. Every one has a bone, a material and how softly it melts into what is already there
HIDE, BONE, IRON, EMBER, CLAW, MOUTH = range(6) # blubbery hide, seashell, coral, what glows, teeth and claws, and the dark inside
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
    # a walrus of a body: a round belly under a wide, sloping chest
    el('hips', (0, 1.00, -.06), (.215, .165, .185), k=.07); el('spine', (0, 1.19, .015), (.265, .215, .235), k=.09); el('chest', (0, 1.45, -.02), (.300, .225, .215), rot(.12), k=.10); el('chest', (0, 1.58, -.05), (.300, .130, .175), rot(.2), k=.09)
    for i in range(-4, 5): # long folds down its throat and belly, like a whale's
        x = i * .046; P = [(x * (1 + .35 * np.sin(np.pi * t)), 1.60 - .56 * t, .150 + .105 * np.sin(np.pi * (.22 + .70 * t)) - 2.0 * x * x) for t in np.linspace(0, 1, 8)]; tube('spine', P[3:], .013, .008, k=.012); tube('chest', P[:4], .010, .013, k=.012)
    # neck and a wide, flat toad of a head
    rc('neck', (0, 1.58, .0), (0, 1.77, .10), .185, .165, k=.10)
    H = lambda x, y, z: (x, 1.80 + y, .16 + z)
    el('head', H(0, .070, .010), (.215, .105, .200), rot(-.08), k=.05); el('head', H(0, .035, .130), (.200, .062, .120), k=.05)
    for s in (1, -1):
        el('head', H(s * .150, .115, .075), (.058, .052, .060), k=.035); el('head', H(s * .172, .125, .108), (.032, .032, .034), mat=EMBER, k=.004); tube('head', [H(s * .120, .165, .110), H(s * .170, .172, .112), H(s * .212, .140, .080)], .016, .013, k=.014) # small eyes, set far apart under heavy lids
        el('head', H(s * .040, .082, .222), (.012, .008, .016), mat=MOUTH, k=.006, cut=True) # nostrils
        for j in range(3): # feathery gills, three on each side
            y, z = .055 - j * .055, -.050 - j * .012; a = .42 - j * .42; P = [H(s * (.185 + .19 * t), y + (.19 * np.sin(a)) * t + .030 * t * t, z - .10 * t) for t in np.linspace(0, 1, 6)]; tube('head', P, .021, .009, mat=IRON, k=.012)
            for t in range(1, 6):
                for q in (1, -1): rc('head', P[t], tuple(A(*P[t]) + A(s * .022, q * (.050 - .005 * t), -.012)), .0085, .0055, mat=IRON, k=.005)
    # the lantern: a long stalk that bends over its brow, and a lamp in a cage of fins at the end
    S = [H(0, .150, .020), H(0, .270, .010), H(0, .375, .060), H(0, .420, .150), H(0, .395, .235), H(0, .335, .275)]; tube('head', S, .026, .013, k=.016); el('head', H(0, .283, .285), (.050, .054, .050), mat=EMBER, k=.004)
    for i in range(5): a = i / 5 * 2 * np.pi; q = (np.cos(a), np.sin(a)); tube('head', [H(q[0] * .012, .340, .280 + q[1] * .012), H(q[0] * .056, .305, .285 + q[1] * .056), H(q[0] * .060, .262, .285 + q[1] * .060), H(q[0] * .036, .212, .285 + q[1] * .036)], .0095, .0050, k=.005)
    # the jaw: wider than the head, and pushed forward, with teeth like glass needles
    jaw = lambda x, y, z: (x, 1.755 + y, .15 + z)
    el('head', H(0, -.015, .120), (.175, .034, .130), mat=MOUTH, k=.012, cut=True); el('jaw', jaw(0, -.070, .110), (.205, .052, .165), k=.03); el('jaw', jaw(0, -.026, .130), (.168, .030, .125), mat=MOUTH, k=.012)
    for s in (1, -1): rc('jaw', jaw(s * .190, .020, -.02), jaw(s * .196, -.045, .06), .036, .036, k=.03); tube('jaw', [jaw(s * .200, -.040, .06), jaw(s * .182, -.035, .16), jaw(s * .115, -.030, .245), jaw(0, -.028, .275)], .030, .032, k=.022)
    for i in range(13):
        a = (i - 6) / 6 * 1.35; x, z = np.sin(a) * .178, .075 + np.cos(a) * .185; L = .060 + .030 * abs(np.sin(i * 2.4)); rc('jaw', jaw(x, -.030, z), jaw(x * 1.03, -.030 + L, z + .012), .0115, .0022, mat=CLAW, k=.003)
        if i % 2: x, z = np.sin(a) * .165, .075 + np.cos(a) * .160; L = .040 + .022 * abs(np.sin(i * 1.7)); rc('head', H(x, .000, z - .01), H(x * .98, -L, z), .0100, .0020, mat=CLAW, k=.003)
    # seashells that settled on its back and shoulders, each a low cone with ribs
    def shell(bone, c, way, r, h):
        c, w = A(*c), A(*way); w = w / np.linalg.norm(w); u = np.cross(w, A(.3, 1, .2)); u /= np.linalg.norm(u); t = np.cross(w, u); rc(bone, tuple(c), tuple(c + w * h), r * .92, r * .16, mat=BONE, k=.010)
        for i in range(9): a = i / 9 * 2 * np.pi; o = u * np.cos(a) + t * np.sin(a); rc(bone, tuple(c + o * r * .96), tuple(c + w * h * 1.02 + o * r * .14), r * .115, r * .06, mat=BONE, k=.006)
    for s in (1, -1): shell('chest', (s * .175, 1.665, -.110), (s * .35, .75, -.55), .078, .085); shell('chest', (s * .215, 1.500, -.165), (s * .55, .15, -.85), .064, .070); shell('chest', (s * .085, 1.555, -.195), (s * .1, .35, -.95), .056, .062); shell('spine', (s * .130, 1.325, -.180), (s * .4, .0, -.95), .050, .055)
    shell('spine', (.02, 1.18, -.205), (.05, -.05, -1), .058, .060)
    # coral that grows out of its shoulders
    def coral(bone, p, d, l, r, n, seed):
        g = np.random.default_rng(seed); p, d = A(*p), A(*d); d = d / np.linalg.norm(d); e = p + d * l; rc(bone, tuple(p), tuple(e), r, r * .82, mat=IRON, k=.010)
        if n: [coral(bone, e, d + g.uniform(-.75, .75, 3) * A(1, .5, 1), l * .74, r * .80, n - 1, seed * 7 + i) for i in range(2 if n < 3 else 3)]
        else: el(bone, tuple(e), (r * 1.15,) * 3, mat=IRON, k=.004)
    coral('chest', (.270, 1.665, -.03), (.45, 1, -.15), .085, .023, 3, 3); coral('chest', (-.285, 1.650, -.05), (-.55, 1, -.1), .070, .021, 2, 5)
    for s, S in ((1, 'L'), (-1, 'R')):
        m = lambda *p: M(p, s)
        rc('clav' + S, m(.08, 1.61, .02), m(.30, 1.61, .01), .095, .105, k=.07)
        for i in range(5): t = i / 4; el('spine' if i > 1 else 'chest', m(.232 + .020 * np.sin(np.pi * t), 1.44 - .34 * t, .085 + .055 * np.sin(np.pi * t)), (.0165,) * 3, mat=EMBER, k=.003) # a row of lights along each side
        # long, heavy arms, thickest below the elbow
        el('arm' + S, m(.340, 1.585, .0), (.115, .125, .115), k=.07); rc('arm' + S, m(.335, 1.58, .0), m(.445, 1.10, -.035), .090, .066, k=.05)
        rc('fore' + S, m(.445, 1.08, -.035), m(.498, .60, .025), .068, .058, k=.04); el('fore' + S, m(.470, .86, .0), (.094, .175, .092), rot(-.08, 0, .10 * s), k=.04)
        P = [m(.515 + .085 * np.sin(np.pi * t), 1.02 - .42 * t, -.055 - .080 * np.sin(np.pi * t)) for t in np.linspace(0, 1, 7)]; tube('fore' + S, P, .015, .015, mat=IRON, k=.012); [rc('fore' + S, m(.49, 1.02 - .42 * t, -.03), P[i], .024, .009, k=.018) for i, t in enumerate(np.linspace(0, 1, 7))] # a fin
        for i in range(3): el('fore' + S, m(.540 + .012 * i, .97 - .11 * i, .055), (.0145,) * 3, mat=EMBER, k=.003)
        el('hand' + S, m(.503, .475, .032), (.088, .105, .040), k=.03)
        for f, (r0, r1) in {'fa': (.0275, .0215), 'fb': (.029, .022), 'fc': (.0275, .021), 'fd': (.028, .022)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + d * (.080 if f != 'fd' else .058) + A(0, 0, -.012); c = e + d * .062 + A(0, 0, -.026)
            rc('hand' + S, m(.502, .54, .03), tuple(a), .036, r0 * 1.05, k=.02); el(f + '1' + S, tuple(a), (r0 * 1.15,) * 3, k=.012); rc(f + '1' + S, tuple(a), tuple(b), r0, r1, k=.012); el(f + '2' + S, tuple(b), (r1 * 1.18,) * 3, k=.010); rc(f + '2' + S, tuple(b), tuple(e), r1, r1 * .82, k=.010); rc(f + '2' + S, tuple(e - d * .014), tuple(c), r1 * .78, .003, mat=CLAW, k=.005)
        for p, q in (('fa', 'fb'), ('fb', 'fc')): a, b, c, d = J[p + '1' + S], J[p + '2' + S], J[q + '1' + S], J[q + '2' + S]; [rc(p + '1' + S if t < .5 else q + '1' + S, tuple(a + (c - a) * t), tuple(a + (c - a) * t + ((b + (d - b) * t) - (a + (c - a) * t)) * (.72 - .5 * np.sin(np.pi * t))), .013, .009, k=.012) for t in (.3, .5, .7)] # webbed
        # short legs like tree stumps, and wide webbed feet
        rc('thigh' + S, m(.150, .98, -.05), m(.195, .57, .045), .135, .098, k=.06); rc('shin' + S, m(.195, .55, .045), m(.200, .19, -.055), .098, .076, k=.05); el('shin' + S, m(.198, .36, -.035), (.092, .13, .098), k=.04)
        el('foot' + S, m(.200, .13, -.075), (.072, .070, .076), k=.04); rc('foot' + S, m(.200, .11, -.05), m(.215, .060, .06), .070, .060, k=.04)
        for x in (-.070, 0, .070): rc('toe' + S, m(.215 + x * .6, .050, .06), m(.215 + x * 1.35, .034, .190), .042, .030, k=.03); rc('toe' + S, m(.215 + x * 1.35, .034, .185), m(.215 + x * 1.55, .008, .250), .020, .004, mat=CLAW, k=.006)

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
        D = D + hide * (.0022 * np.exp(-(c / .007) ** 2) - .0060 * (f - .47) - .0042 * (g - .44)) + mm[:, BONE] * (-.0035 * (f - .47) - .0016 * (g - .44) + .0009 * (np.exp(-(c / .0022) ** 2))) + mm[:, IRON] * (-.004 * (g - .44)) + mm[:, EMBER] * (-.012 * (g - .44)) + mm[:, CLAW] * (-.0012 * (n2(P * A(160, 30, 160)) - .5)); return (D, w, c, f, g)
    return (D, w) if mats else D

if __name__ == '__main__':
    out = sys.argv[1]; h = .0062; lo, hi = A(-.78, -.06, -.40), A(.78, 2.32, .62); n = np.ceil((hi - lo) / h).astype(int)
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
    blotch = np.clip((fbm(P * 7 + 3) - .47) * 3.0 + .45, 0, 1); hide = lerp((.012, .030, .070), (.028, .125, .165), blotch); spot = np.clip((n2(P * 19 + 2) - .66) * 9, 0, 1)[:, None]; hide = hide * (1 - spot * .7) + A(.10, .30, .32) * spot * .7 # deep blue, with paler freckles
    under = np.clip((P[:, 2] - .10 + .06 * (fb - .5)) / .10, 0, 1) * np.clip(1 - np.abs(P[:, 0]) / .30, 0, 1) ** .6 * np.clip((P[:, 1] - .98) / .10, 0, 1) * np.clip((1.76 - P[:, 1]) / .05, 0, 1); hide = hide * (1 - under[:, None]) + lerp((.30, .26, .20), (.56, .50, .38), gr + .2) * under[:, None] # a cream belly
    hide *= (1 - .30 * np.exp(-(c / .005) ** 2))[:, None]; bone = lerp((.30, .22, .19), (.74, .66, .55), (fb - .28) * 2. + (gr - .45)); iron = lerp((.42, .060, .075), (.86, .27, .20), (fb - .30) * 2.2 + (gr - .45)) # shell, and red coral
    ember = lerp((.55, .33, .08), (.95, .70, .28), (gr - .30) * 2.5); claw = lerp((.30, .30, .26), (.72, .74, .66), (n2(P * A(60, 6, 60)) - .15) * 1.3); mouth = lerp((.050, .010, .022), (.115, .024, .045), gr)
    for i, x in enumerate((hide, bone, iron, ember, claw, mouth)): col += w[:, i:i + 1] * x
    col *= (.18 + .82 * np.clip(ao, 0, 1) ** 1.15)[:, None]
    lamp = np.linalg.norm(P - A(0, 2.083, .445), axis=1) < .075; glow = w[:, EMBER] * np.where(lamp | (P[:, 1] > 1.80), 1., .80) # the lantern and its eyes, and fainter lights along its sides
    def image(x, blur=0):
        a = np.zeros((size, size) + x.shape[1:], F); a[yy, xx] = x; m = np.zeros((size, size), bool); m[yy, xx] = True
        from scipy.ndimage import distance_transform_edt
        ii = distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(ii)]
    enc = lambda im, q, **o: (lambda b: (im.save(b, 'WEBP', quality=q, method=6, **o), 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode())[1])(io.BytesIO())
    srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 1e-6, 1) ** (1 / 2.4) - .055)
    ci = Image.fromarray((np.clip(srgb(image(col)), 0, 1) * 255).astype(np.uint8)); ni = Image.fromarray((np.clip(image(N) * .5 + .5, 0, 1) * 255).astype(np.uint8)); gi = Image.fromarray((np.clip(image(glow), 0, 1) * 255).astype(np.uint8)).resize((size // 2,) * 2, Image.BOX).convert('RGB')
    lo2, hi2 = pos.min(0), pos.max(0); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); idx = ft.ravel().astype(np.uint16); assert len(pos) < 65536; pq = np.round((pos - lo2) / (hi2 - lo2) * 65535).astype(np.uint16); wq = np.round(w4[vm] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    data = dict(bones=[[b[0], par[i], *[round(float(x), 4) for x in b[2]]] for i, b in enumerate(BONES)], lo=[float(x) for x in lo2], hi=[float(x) for x in hi2], n=len(pos), pos=b64(pq), uv=b64(np.round((uv + 1) / 3 * 65535).astype(np.uint16)), nor=b64(np.zeros((len(pos), 3), np.int8)), bone=b64(q[vm].astype(np.uint8)), weight=b64(wq.astype(np.uint8)), idx=b64(idx), color=enc(ci, 82), normal=enc(ni, 84), glow=enc(gi, 80))
    s = '// Generated by source/make-undertow.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), {k: len(x) for k, x in data.items() if isinstance(x, str)}, 'tris', len(idx) // 3)
