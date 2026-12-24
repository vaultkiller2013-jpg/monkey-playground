# Sculpts the monster of Sector B out of simple shapes (a signed distance field), then turns it into a low-poly skinned mesh with baked textures.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-monster.py monster-model.js
import sys, json, base64, io, numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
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
    # torso: a big hunched barrel on a thin waist
    el('hips', (0, 1.03, -.17), (.19, .15, .15)); rc('hips', (-.12, 1.0, -.16), (.12, 1.0, -.16), .12, .12)
    rc('spine', (0, 1.10, -.17), (0, 1.36, -.12), .115, .15, k=.07); el('chest', (0, 1.55, -.02), (.33, .30, .27), rot(.45), k=.09); el('chest', (0, 1.74, -.02), (.34, .16, .22), rot(.5), k=.1)
    for i in range(9): t = i / 8; p = (0, 1.06 + .80 * t, -.30 - .055 * np.sin(t * 3.1) + .30 * t ** 2.2); el('hips' if i < 2 else 'spine' if i < 4 else 'chest', p, (.032, .042, .060), rot(-.5 + 1.2 * t), k=.03) # knobs down its back
    for s, S in ((1, 'L'), (-1, 'R')):
        el('chest', M((.22, 1.60, -.14), s), (.15, .24, .12), rot(.4, 0, -.3 * s), k=.06); el('chest', M((.17, 1.80, .0), s), (.17, .10, .14), rot(.4, 0, -.25 * s), k=.07) # back and neck muscles
        rc('clav' + S, M((.10, 1.72, .16), s), M((.36, 1.735, .12), s), .045, .055, k=.05)
        el('spine', M((.12, 1.27, -.06), s), (.055, .15, .07), rot(.2, 0, .1 * s), k=.05); el('hips', M((.15, 1.06, -.12), s), (.06, .09, .09), k=.04)
    # the fire in its chest, behind a grate of ribs
    el('chest', (0, 1.50, .22), (.205, .205, .20), rot(.42), k=.02, cut=True)
    el('chest', (0, 1.50, .07), (.17, .17, .10), rot(.42), mat=EMBER, k=.02)
    rng = np.random.default_rng(4)
    for i in range(16): a, r = rng.uniform(0, 6.28), rng.uniform(0, .13); el('chest', (np.cos(a) * r, 1.50 + np.sin(a) * r * 1.2, .13 - np.sin(a) * r * .3), rng.uniform(.03, .055, 3), rot(*rng.uniform(0, 3, 3)), mat=EMBER, k=.012)
    Rg = rot(.42 - 1.5708); c0 = A(0, 1.50, .222) # a round boiler door, with the bars of its grate still in it
    ring('chest', c0, Rg, .232, .026, n=26, mat=IRON, k=.012); ring('chest', c0 + A(0, .006, .014), Rg, .205, .013, n=26, mat=IRON, k=.006)
    up, out = rot(.42) @ A(0, 1, 0), rot(.42) @ A(0, 0, 1)
    for i, x in enumerate((-.152, -.092, -.031, .031, .092, .152)):
        hh = np.sqrt(.215 ** 2 - x * x); P = [tuple(c0 + A(x + .012 * np.sin(i * 5 + t * 3) * (i in (1, 4)), 0, 0) + up * hh * t + out * (.034 * (1 - t * t) + .002)) for t in np.linspace(-1, 1, 7)]
        if i == 3: P = P[:3] # one is broken off
        tube('chest', P, .0135, .0125, mat=IRON, k=.006)
    for a in np.linspace(0, 2 * np.pi, 10, endpoint=False) + .3: el('chest', tuple(c0 + Rg @ A(np.cos(a) * .236, .0, np.sin(a) * .236) + out * .024), (.0125,) * 3, mat=IRON, k=.003) # rivets
    rc('chest', tuple(c0 + A(.25, 0, 0) + up * .06), tuple(c0 + A(.25, 0, 0) - up * .06), .022, .022, mat=IRON, k=.006) # its hinge
    # neck and head: an ape's skull burnt to ash, far too long
    rc('neck', (0, 1.70, .08), (0, 1.86, .32), .125, .085, k=.08)
    for s in (1, -1): rc('neck', (s * .09, 1.72, .15), (s * .055, 1.86, .34), .03, .026, k=.03)
    H = lambda x, y, z: (x, 1.93 + y, .44 + z)
    el('head', H(0, .055, .0), (.118, .118, .150), mat=BONE, k=.03); el('head', H(0, .01, .10), (.098, .085, .11), mat=BONE, k=.05); rc('head', H(0, -.035, .12), H(0, -.052, .215), .070, .055, mat=BONE, k=.05)
    tube('head', [H(0, .17, -.08), H(0, .182, -.01), H(0, .155, .06)], .016, .012, mat=BONE, k=.04)
    for s in (1, -1):
        tube('head', [H(s * .012, .070, .150), H(s * .055, .088, .142), H(s * .100, .066, .100), H(s * .118, .03, .055)], .026, .020, mat=BONE, k=.02) # brow
        tube('head', [H(s * .056, -.030, .150), H(s * .096, -.022, .112), H(s * .116, -.012, .050), H(s * .108, .0, -.02)], .019, .015, mat=BONE, k=.02) # cheek
        el('head', H(s * .053, .028, .150), (.041, .036, .062), rot(0, .35 * s, -.25 * s), mat=MOUTH, k=.012, cut=True); el('head', H(s * .105, .02, .0), (.03, .05, .06), k=.02, cut=True, mat=BONE)
        el('head', H(s * .050, .024, .118), (.0165, .0165, .0165), mat=EMBER, k=.002)
        el('head', H(s * .013, -.022, .258), (.0095, .021, .026), rot(0, 0, -.3 * s), mat=MOUTH, k=.006, cut=True)
    el('head', H(0, -.095, .13), (.062, .030, .13), mat=MOUTH, k=.012, cut=True) # roof of the mouth
    # jaw, hanging a little open
    jaw = lambda x, y, z: (x, 1.795 + y, .44 + z)
    for s in (1, -1):
        rc('jaw', jaw(s * .100, .055, -.01), jaw(s * .090, -.040, .02), .024, .026, mat=BONE, k=.02); tube('jaw', [jaw(s * .090, -.040, .02), jaw(s * .074, -.052, .11), jaw(s * .042, -.052, .19), jaw(0, -.050, .212)], .027, .030, mat=BONE, k=.02)
    el('jaw', jaw(0, -.050, .10), (.066, .020, .10), mat=MOUTH, k=.02)
    el('neck', (0, 1.775, .40), (.055, .045, .06), mat=EMBER, k=.02)
    n = 11
    for i in range(n): # teeth: big, blunt and uneven
        a = (i - (n - 1) / 2) / ((n - 1) / 2) * 1.28; x, z = np.sin(a) * .063, .105 + np.cos(a) * .148 - .02 * abs(np.sin(a)); L = .044 + .012 * np.sin(i * 7.3) + (.020 if i in (2, 8) else 0); rc('head', H(x, -.080, z), H(x * 1.03, -.080 - L, z + .008), .0125, .0070, mat=CLAW, k=.003)
        if i % 10 and i != 4: xx, zz = np.sin(a) * .060, .075 + np.cos(a) * .135 - .02 * abs(np.sin(a)); L = .040 + .012 * np.sin(i * 4.1 + 2) + (.022 if i in (3, 7) else 0); rc('jaw', jaw(xx, -.030, zz), jaw(xx * 1.03, -.030 + L, zz + .008), .0125, .0070, mat=CLAW, k=.003)
    # arms: very long, with heavy forearms and hands like rakes
    for s, S in ((1, 'L'), (-1, 'R')):
        m = lambda *p: M(p, s); j = lambda n: tuple(J[n + S])
        el('arm' + S, m(.41, 1.69, .07), (.125, .135, .125), k=.07); rc('arm' + S, m(.41, 1.66, .07), m(.60, 1.18, -.01), .088, .058, k=.05); el('arm' + S, m(.475, 1.44, .075), (.055, .15, .055), rot(.12, 0, .38 * s), k=.03); el('arm' + S, m(.535, 1.42, -.035), (.055, .16, .055), rot(.12, 0, .38 * s), k=.03)
        el('fore' + S, m(.605, 1.155, -.045), (.052, .058, .052), k=.03); rc('fore' + S, m(.60, 1.14, -.01), m(.655, .64, .15), .062, .042, k=.04); el('fore' + S, m(.645, 1.00, .05), (.066, .17, .070), rot(-.32, 0, .1 * s), k=.04); el('fore' + S, m(.59, .97, .035), (.045, .15, .052), rot(-.32, 0, .1 * s), k=.03)
        el('hand' + S, m(.650, .535, .205), (.068, .092, .050), rot(-.5, 0, .04 * s), k=.03)
        for f, (r0, r1) in {'fa': (.026, .021), 'fb': (.028, .022), 'fc': (.026, .020), 'fd': (.027, .022)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + (d * .62 + A(0, -.55, -.35 if f != 'fd' else .1)) * .115; c = e + (A(0, -.75, -.62) if f != 'fd' else A(-.2 * s, -.8, .35)) * .105
            rc('hand' + S, m(.65, .57, .18), tuple(a), .034, r0, k=.02); el(f + '1' + S, tuple(a), (r0 * 1.22,) * 3, k=.012); rc(f + '1' + S, tuple(a), tuple(b), r0, r1, k=.012); el(f + '2' + S, tuple(b), (r1 * 1.25,) * 3, k=.01); rc(f + '2' + S, tuple(b), tuple(e), r1, r1 * .85, k=.01); rc(f + '2' + S, tuple(e - d * .012), tuple(c), r1 * .72, .0035, mat=CLAW, k=.006)
        # legs: thin, bent the wrong way at the heel
        rc('thigh' + S, m(.16, 1.0, -.15), m(.25, .62, .05), .110, .068, k=.05); el('thigh' + S, m(.20, .86, -.02), (.075, .17, .085), rot(-.5, 0, .2 * s), k=.05); el('shin' + S, m(.25, .60, .075), (.058, .068, .055), k=.03); rc('shin' + S, m(.25, .58, .05), m(.26, .20, -.16), .062, .036, k=.04); el('shin' + S, m(.255, .46, -.06), (.05, .13, .065), rot(.55), k=.04)
        el('foot' + S, m(.26, .185, -.185), (.042, .050, .046), k=.03); rc('foot' + S, m(.26, .175, -.16), m(.28, .065, .05), .042, .046, k=.035)
        for i, x in enumerate((-.055, 0, .055)): rc('toe' + S, m(.28 + x * .6, .055, .05), m(.28 + x * 1.35, .036, .155), .032, .024, k=.015); rc('toe' + S, m(.28 + x * 1.35, .038, .15), m(.28 + x * 1.5, .006, .235), .018, .004, mat=CLAW, k=.006)
    # two old boiler pipes grow out of its back, and it wears one broken shackle
    for p, q, r in (((.15, 1.74, -.20), (.21, 2.16, -.40), .055), ((-.13, 1.72, -.22), (-.17, 1.99, -.37), .062)):
        a, b = A(*p), A(*q); d = (b - a) / np.linalg.norm(b - a); w = np.cross(d, A(1, 0, 0)); w /= np.linalg.norm(w); R = np.stack([np.cross(d, w), d, w], 1).astype(F); rc('chest', p, q, r, r, mat=IRON, k=.012); L = np.linalg.norm(b - a)
        for h in (.42, .98): ring('chest', a + d * L * h, R, r * 1.04, .014, mat=IRON, k=.004)
        rc('chest', tuple(a + d * L * .62), tuple(b + d * .14), r * .72, r * .72, mat=IRON, k=.004, cut=True); el('chest', tuple(a + d * L * .60), (r * .72,) * 3, mat=EMBER, k=.004)
    w, e = J['handL'], J['foreL']; d = (w - e) / np.linalg.norm(w - e); u = np.cross(d, A(1, 0, 0)); u /= np.linalg.norm(u); R = np.stack([np.cross(d, u), d, u], 1).astype(F)
    for h in (-.075, -.055, -.035): ring('foreL', w + d * h, R, .056, .013, mat=IRON, k=.004)
    c = w + d * -.055 + R @ A(0, 0, -.072)
    for i in range(6): # links of a chain
        cc = c + A(.004 * i, -.047 * i, -.012 - .003 * i); ring('foreL' if i < 2 else 'foreL', cc, rot(1.57, 1.57 * (i % 2)) , .020, .0062, n=8, mat=IRON, k=.001)
    # a collar with its number
    ring('neck', (0, 1.79, .20), rot(1.0), .138, .019, n=20, mat=IRON, k=.004)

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
def cracks(P): # how far from the nearest crack in the charred hide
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
        D = D + hide * (.011 * np.exp(-(c / .006) ** 2) - .010 * (f - .47) - .004 * (g - .44)) + mm[:, BONE] * (-.0035 * (f - .47) - .0016 * (g - .44) + .0025 * (np.exp(-(c / .0022) ** 2))) + mm[:, IRON] * (-.004 * (g - .44)) + mm[:, EMBER] * (-.012 * (g - .44)) + mm[:, CLAW] * (-.0012 * (n2(P * A(160, 30, 160)) - .5)); return (D, w, c, f, g)
    return (D, w) if mats else D

if __name__ == '__main__':
    out = sys.argv[1]; h = .0085; lo, hi = A(-.86, -.03, -.66), A(.86, 2.40, .84); n = np.ceil((hi - lo) / h).astype(int)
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
    hide = lerp((.016, .015, .016), (.095, .088, .086), (fb - .30) * 2.0 + (gr - .45) * 1.2); hide *= (1 - .8 * np.exp(-(c / .007) ** 2))[:, None]; dust = np.clip(g[:, 1], 0, 1) ** 2 * np.clip((fb - .40) * 3, 0, 1); hide = hide * (1 - dust[:, None] * .6) + A(.20, .19, .18) * dust[:, None] * .6
    bone = lerp((.27, .23, .185), (.70, .64, .53), (fb - .28) * 2.2 + (gr - .45)); soot = np.clip((n2(P * 11 + 3) - .36) * 2.6, 0, 1) * .85; bone = bone * (1 - soot[:, None]) + A(.09, .075, .07) * soot[:, None]; bone *= (1 - .55 * np.exp(-(c / .0025) ** 2))[:, None]
    iron = lerp((.05, .043, .040), (.25, .115, .05), (fb - .35) * 2.6); ember = lerp((.05, .02, .01), (.5, .2, .06), (gr - .30) * 2.5); claw = lerp((.30, .24, .17), (.82, .74, .56), (n2(P * A(60, 12, 60)) - .2) * 1.3); mouth = lerp((.05, .02, .02), (.12, .05, .04), gr)
    for i, x in enumerate((hide, bone, iron, ember, claw, mouth)): col += w[:, i:i + 1] * x
    col *= (.18 + .82 * np.clip(ao, 0, 1) ** 1.15)[:, None]
    heart = np.exp(-(np.linalg.norm((P - A(0, 1.50, .12)) * A(1, .8, 1), axis=1) / .30) ** 2) ; hid = np.exp(-(c / .0045) ** 2) * w[:, HIDE]; vein = np.clip((fbm(P * 5, 2) - .30) * 5, 0, 1)
    glow = w[:, EMBER] * np.clip(.35 + 1.5 * (gr - .30), 0, 1) + hid * np.clip(heart * 1.35 - .12 + .22 * vein, 0, 1) * .8 + w[:, MOUTH] * .05; eye = np.zeros(len(P), F)
    for s in (1, -1): eye = np.maximum(eye, (np.linalg.norm(P - A(s * .050, 1.954, .558), axis=1) < .0225).astype(F) * w[:, EMBER])
    glow = np.maximum(np.clip(glow, 0, 1) * (1 - eye), eye)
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
    n_front = lambda p: np.linalg.norm((p - A(0, 1.50, .24)) * A(1, 1, .6)) < .30 and p[2] > .08
    def dens(p, n, b):
        x, y, z = p; name = BONES[b][0]
        if name in ('chest', 'neck', 'spine') and (n[2] < .1 or name == 'neck' and n[1] > 0): return (1. if y > 1.5 else .5), .20 if y > 1.6 else .13
        if name.startswith('clav') or name.startswith('arm') and n[1] > -.5: return .6, .15
        if name.startswith('fore') and (n[2] < .35): return .8, .17
        if name == 'head' and n[2] < -.05 and y > 1.86: return .9, .15
        if name.startswith('thigh') and n[2] < -.2: return .3, .10
        if name == 'hips' and n[2] < -.25: return .5, .12
        return 0, 0
    for i in cand:
        if (mv[i, HIDE] < .8 or n_front(v2[i])) and BONES[top[i]][0] != 'head' or len(used) > 1900: continue
        p, nn = v2[i], gn[i]; k, L = dens(p, nn, top[i])
        if rng.random() > k: continue
        if used and np.min(np.linalg.norm(np.array(used) - p, axis=1)) < .015: continue
        used.append(p); L *= rng.uniform(.6, 1.35); back = BONES[top[i]][0] in ('chest', 'neck', 'head', 'spine'); flow = A(0, -.75, -.65) if back else A(0, -1, -.25); flow = flow + rng.normal(0, .30, 3).astype(F); flow -= nn * (flow @ nn) * .8; flow /= np.linalg.norm(flow); sidew = np.cross(flow, nn); sidew /= np.linalg.norm(sidew) + 1e-9; r = rng.uniform(.006, .0115); base = len(hp); tone = rng.uniform(.5, 1.3); up = .55 if back else .4
        for j, (t, ww) in enumerate(((0, 1.), (.45, .8))):
            cen = p - nn * .006 + flow * L * t * (.75 + .25 * t) + nn * L * up * (t - .55 * t * t); no = nn - flow * .5 * t
            for a in (sidew, -sidew): hp.append(cen + a * r * ww); nq = a * .75 + no * .6; hn.append(nq / np.linalg.norm(nq)); hw.append(i); ht.append(tone * (.35 + .65 * t))
        hp.append(p + flow * L * .98 + nn * L * up * .42 - A(0, L * .10, 0)); hn.append(nn); hw.append(i); ht.append(tone * 1.15)
        hi_ += [base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4]
    nv = len(pos); hp = np.array(hp, F); hw = np.array(hw); print('tufts', len(used), len(hi_) // 3)
    allp = np.r_[pos, hp]; alluv = np.r_[uv, np.c_[np.full(len(hp), -1.), ht]].astype(F); alln = np.r_[np.zeros((nv, 3)), np.array(hn)]; src = np.r_[vm, hw]; idx = np.r_[ft.ravel(), np.array(hi_) + nv].astype(np.uint16); assert len(allp) < 65536
    lo2, hi2 = allp.min(0), allp.max(0); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); pq = np.round((allp - lo2) / (hi2 - lo2) * 65535).astype(np.uint16); wq = np.round(w4[src] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    data = dict(bones=[[b[0], par[i], *[round(float(x), 4) for x in b[2]]] for i, b in enumerate(BONES)], lo=[float(x) for x in lo2], hi=[float(x) for x in hi2], n=len(allp), pos=b64(pq), uv=b64(np.round((alluv + 1) / 3 * 65535).astype(np.uint16)), nor=b64(np.round(alln * 127).astype(np.int8)), bone=b64(q[src].astype(np.uint8)), weight=b64(wq.astype(np.uint8)), idx=b64(idx), color=enc(ci, 82), normal=enc(ni, 84), glow=enc(gi, 80))
    s = '// Generated by source/make-monster.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), {k: len(x) for k, x in data.items() if isinstance(x, str)}, 'tris', len(idx) // 3)
