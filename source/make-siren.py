# Sculpts Mayday, the siren monster of Level 3, the same way as make-skull.py does the skull monster: a skinned low-poly mesh with baked textures.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-siren.py siren-model.js 17000
import sys, json, base64, io, numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
import fast_simplification, xatlas
from PIL import Image, ImageFilter
F = np.float32
A = lambda *p: np.array(p, F)

# ---- the skeleton: name, parent, where the joint is. Left is +x, and it looks along +z. It is drawn 2.3 m tall here, and the game makes it more than three times as big
SIDE = [('clav', 'chest', (.05, 1.63, .0)), ('arm', 'clav', (.215, 1.64, -.01)), ('fore', 'arm', (.300, 1.10, -.045)), ('hand', 'fore', (.350, .565, .015)),
        ('fa1', 'hand', (.305, .435, .022)), ('fa2', 'fa1', (.280, .290, .034)), ('fb1', 'hand', (.352, .420, .024)), ('fb2', 'fb1', (.354, .260, .036)),
        ('fc1', 'hand', (.398, .435, .022)), ('fc2', 'fc1', (.426, .295, .034)), ('fd1', 'hand', (.302, .515, .035)), ('fd2', 'fd1', (.236, .435, .052)),
        ('thigh', 'hips', (.092, 1.10, -.04)), ('shin', 'thigh', (.118, .60, .035)), ('foot', 'shin', (.124, .125, -.045)), ('toe', 'foot', (.130, .035, .06))]
BONES = [('hips', None, (0, 1.14, -.05)), ('spine', 'hips', (0, 1.28, -.055)), ('chest', 'spine', (0, 1.46, -.035)), ('neck', 'chest', (0, 1.70, .0)), ('head', 'neck', (0, 1.97, .045)), ('jaw', 'head', (0, 1.985, .095))]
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

def bell(bone, a, b, ra, rb, th=.007, half=0, up=(0, 1, 0), mat=IRON, k=.006): a, b = A(*a), A(*b); ops.append(dict(t='bell', a=a, b=b, ra=ra, rb=rb, th=th, half=half, up=A(*up), bone=bone, mat=mat, k=k, cut=False, lo=np.minimum(a, b) - rb - .02, hi=np.maximum(a, b) + rb + .02))

def build():
    M = lambda p, s: (p[0] * s, p[1], p[2])
    # torso: a starved, narrow cage of ribs over a waist that is hardly there
    el('hips', (0, 1.125, -.05), (.098, .070, .070), k=.05); rc('spine', (0, 1.14, -.055), (0, 1.40, -.05), .046, .056, k=.05)
    el('chest', (0, 1.50, -.02), (.135, .165, .098), rot(.10), k=.07); el('chest', (0, 1.615, -.02), (.165, .055, .075), rot(.1), k=.06); el('spine', (0, 1.325, .055), (.095, .095, .062), rot(-.2), k=.04, cut=True)
    for i in range(12): t = i / 11; el('hips' if i < 2 else 'spine' if i < 6 else 'chest', (0, 1.13 + .56 * t, -.105 - .010 * np.sin(t * 3.1)), (.012, .017, .026), rot(-.25 + .5 * t), k=.016)
    for s, S in ((1, 'L'), (-1, 'R')):
        for i in range(7): y, w, d = 1.610 - i * .040, .134 - .0035 * abs(i - 2) ** 1.6, .094 - .003 * i; P = [(s * w * np.sin(a), y - .045 * (1 - np.cos(a * .9)), -.022 - d * np.cos(a) * 1.04) for a in np.linspace(.35, 2.70, 9)]; tube('chest', P, .0098, .0075, k=.010)
        rc('clav' + S, M((.02, 1.655, .045), s), M((.205, 1.665, .005), s), .015, .020, k=.02); rc('chest', M((.03, 1.67, -.03), s), M((.18, 1.65, -.015), s), .030, .036, k=.04); el('hips', M((.080, 1.135, -.04), s), (.030, .062, .052), rot(0, 0, -.35 * s), k=.025); el('chest', M((.095, 1.56, -.095), s), (.055, .11, .022), rot(.1, -.35 * s, -.15 * s), k=.022)
    # the broken power pole it grew around, with its crossarm, glass insulators and torn wires
    rc('chest', (0, 1.40, -.135), (.012, 2.03, -.150), .036, .031, mat=CLAW, k=.012); rc('chest', (.012, 2.03, -.150), (.022, 2.075, -.153), .020, .004, mat=CLAW, k=.012)
    rc('chest', (-.335, 1.765, -.160), (.300, 1.800, -.160), .020, .020, mat=CLAW, k=.008); rc('chest', (.300, 1.800, -.160), (.345, 1.806, -.158), .012, .003, mat=CLAW, k=.008)
    for s in (-1, 1): rc('chest', (s * .19, 1.782 + s * .010, -.158), (0, 1.62, -.150), .008, .008, mat=IRON, k=.006)
    for x in (-.30, -.17, .16, .27): y = 1.783 + x * .055; rc('chest', (x, y, -.16), (x, y + .055, -.16), .008, .008, mat=IRON, k=.004); el('chest', (x, y + .062, -.16), (.018, .016, .018), mat=BONE, k=.004); el('chest', (x, y + .084, -.16), (.013, .016, .013), mat=BONE, k=.004)
    for x, l, b in ((-.30, .52, .05), (.27, .36, -.03), (-.17, .24, -.02)): y = 1.783 + x * .055; tube('chest', [(x, y + .05, -.175), (x + b * .5, y - l * .35, -.205), (x + b, y - l * .7, -.200), (x + b * .6, y - l, -.185)], .0068, .0055, mat=MOUTH, k=.004)
    # neck: a bent pipe with wires wound round it
    tube('neck', [(0, 1.66, -.01), (.006, 1.78, .012), (-.006, 1.88, .018), (0, 1.99, .045)], .034, .026, mat=IRON, k=.02)
    for j in range(3): tube('neck', [(np.cos(a + j * 2.1) * (.036 - .006 * u), 1.66 + .31 * u, -.006 + .05 * u + np.sin(a + j * 2.1) * (.036 - .006 * u)) for u, a in ((u, u * 5) for u in np.linspace(0, 1, 9))], .0085, .0075, mat=MOUTH if j else HIDE, k=.006)
    el('neck', (0, 1.70, .0), (.055, .045, .050), k=.04)
    # the head: one big horn that is its mouth and opens like jaws, and two smaller ones that listen
    up = (0, .995, .10); el('head', (0, 2.000, .045), (.050, .055, .062), mat=IRON, k=.02); bell('head', (0, 2.000, .070), (0, 1.978, .385), .036, .158, half=1, up=up); bell('jaw', (0, 2.000, .070), (0, 1.978, .385), .036, .158, half=-1, up=up)
    for s in (1, -1): rc('jaw', (s * .045, 1.985, .075), (s * .070, 1.968, .20), .011, .009, mat=IRON, k=.008); el('head', (s * .052, 1.990, .085), (.014, .024, .024), mat=IRON, k=.006) # its hinges
    el('head', (0, 2.000, .092), (.030, .030, .020), mat=EMBER, k=.006)
    for i in range(13): # teeth all round the rim, pointing in
        a = (i + .5) / 13 * np.pi; c, q = np.cos(a), np.sin(a)
        for sg, bone in ((1, 'head'), (-1, 'jaw')): r = .147; L = .046 + .014 * np.sin(i * 5.3 + sg) + (.022 if i in (3, 9) else 0); rc(bone, (c * r, 1.980 + sg * q * r, .368), (c * (r - L), 1.980 + sg * q * (r - L), .372 - .010 * np.sin(i * 3.)), .0095, .0018, mat=BONE, k=.004)
    tube('head', [(.02, 2.03, .035), (.075, 2.085, .02), (.115, 2.110, .010)], .018, .018, mat=IRON, k=.012); bell('head', (.105, 2.103, .012), (.285, 2.205, -.015), .020, .092, th=.0065)
    tube('head', [(-.02, 2.02, .030), (-.070, 2.040, -.01), (-.095, 2.045, -.035)], .016, .016, mat=IRON, k=.012); bell('head', (-.088, 2.044, -.028), (-.225, 2.085, -.165), .018, .074, th=.0065)
    rc('head', (.0, 2.04, .03), (-.012, 2.115, .025), .012, .010, mat=IRON, k=.010); el('head', (-.013, 2.128, .025), (.030, .010, .030), mat=IRON, k=.004); el('head', (-.013, 2.152, .025), (.021, .026, .021), mat=EMBER, k=.003) # a warning lamp
    for s, S in ((1, 'L'), (-1, 'R')):
        m = lambda *p: M(p, s)
        # arms: they hang down to its shins
        el('arm' + S, m(.215, 1.635, -.01), (.040, .052, .042), k=.05); rc('arm' + S, m(.215, 1.63, -.01), m(.300, 1.115, -.042), .031, .022, k=.025); el('arm' + S, m(.250, 1.43, .000), (.026, .13, .028), rot(.05, 0, .16 * s), k=.02); rc('arm' + S, m(.240, 1.60, -.030), m(.308, 1.11, -.062), .010, .010, mat=MOUTH, k=.006)
        el('fore' + S, m(.302, 1.100, -.055), (.025, .034, .026), k=.016); rc('fore' + S, m(.300, 1.09, -.042), m(.349, .590, .012), .027, .020, k=.022); el('fore' + S, m(.318, .92, -.012), (.038, .15, .038), rot(-.1, 0, .10 * s), k=.025); rc('fore' + S, m(.330, .88, .018), m(.350, .58, .030), .009, .008, k=.008)
        el('hand' + S, m(.351, .505, .016), (.047, .080, .022), k=.018)
        for f, (r0, r1) in {'fa': (.0150, .0115), 'fb': (.0155, .012), 'fc': (.0150, .0112), 'fd': (.0155, .012)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + d * (.100 if f != 'fd' else .07) + A(0, 0, -.012); c = e + d * .080 + A(0, 0, -.030)
            rc('hand' + S, m(.350, .56, .016), tuple(a), .018, r0 * 1.05, k=.014); el(f + '1' + S, tuple(a), (r0 * 1.25,) * 3, k=.008); rc(f + '1' + S, tuple(a), tuple(b), r0, r1, k=.008); el(f + '2' + S, tuple(b), (r1 * 1.38,) * 3, k=.007); rc(f + '2' + S, tuple(b), tuple(e), r1, r1 * .82, k=.007); rc(f + '2' + S, tuple(e - d * .014), tuple(c), r1 * .82, .002, mat=IRON, k=.004)
        # legs: as long as posts
        rc('thigh' + S, m(.090, 1.10, -.04), m(.118, .615, .030), .045, .027, k=.035); el('thigh' + S, m(.104, .90, -.010), (.036, .16, .040), rot(-.12), k=.03); el('shin' + S, m(.118, .600, .042), (.028, .036, .026), k=.016); rc('shin' + S, m(.118, .59, .030), m(.124, .135, -.043), .027, .018, k=.022); el('shin' + S, m(.120, .45, -.012), (.025, .11, .032), rot(.15), k=.02); rc('shin' + S, m(.112, .56, .050), m(.120, .15, -.022), .008, .008, mat=MOUTH, k=.005)
        el('foot' + S, m(.124, .115, -.052), (.022, .030, .026), k=.016); rc('foot' + S, m(.124, .110, -.040), m(.130, .040, .045), .021, .024, k=.02)
        for x in (-.034, 0, .034): rc('toe' + S, m(.130 + x * .6, .034, .045), m(.130 + x * 1.5, .022, .140), .017, .012, k=.010); rc('toe' + S, m(.130 + x * 1.5, .022, .135), m(.130 + x * 1.7, .004, .195), .010, .002, mat=IRON, k=.004)

build()
def dist(o, P):
    if o['t'] == 'bell': # a thin flaring horn. half: only what lies above (1) or below (-1) its middle
        d = o['b'] - o['a']; L = np.linalg.norm(d); d = d / L; q = P - o['a']; s = q @ d; t = np.clip(s / L, 0, 1); rho = np.linalg.norm(q - s[:, None] * d, axis=1); r = o['ra'] + (o['rb'] - o['ra']) * (.25 * t + .75 * t ** 2.2); th = o['th'] * (1 + .8 * np.exp(-((1 - t) * L / .012) ** 2)); g = np.maximum((np.abs(rho - r) * .86 - th), np.maximum(-s, s - L)); return np.maximum(g, .004 - o['half'] * (q @ o['up'])) if o['half'] else g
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
    out = sys.argv[1]; h = .0052; lo, hi = A(-.52, -.06, -.30), A(.52, 2.32, .48); n = np.ceil((hi - lo) / h).astype(int)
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
    grain = n2(P * A(70, 5, 70)); blotch = np.clip((fbm(P * 8 + 3) - .47) * 2.4 + .40 + (grain - .5) * 1.1, 0, 1); hide = lerp((.030, .024, .021), (.150, .108, .080), blotch) # like old tarred timber
    hide *= (1 - .45 * np.exp(-(c / .005) ** 2))[:, None]; bone = lerp((.26, .25, .19), (.62, .60, .48), (fb - .28) * 2. + (gr - .45))
    chip = np.clip((fbm(P * 17 + 9) - .455) * 14 + (gr - .45) * 5, 0, 1)[:, None]; rust = lerp((.070, .026, .012), (.235, .095, .034), (gr - .2) * 1.5); paint = lerp((.135, .165, .125), (.27, .30, .225), fb); iron = rust * (1 - chip) + paint * chip # peeling green paint over rust
    ember = lerp((.20, .07, .02), (.6, .28, .08), (gr - .30) * 2.5); claw = lerp((.055, .045, .038), (.20, .165, .13), (n2(P * A(60, 6, 60)) - .15) * 1.3); mouth = lerp((.010, .010, .011), (.030, .029, .030), gr)
    h = P - A(0, 2.0, .07); t = np.clip(h[:, 2] / .315, 0, 1); inner = (h[:, 2] > 0) & (h[:, 2] < .30) & (np.hypot(h[:, 0], h[:, 1] + .022 * t) < .036 + .122 * (.25 * t + .75 * t ** 2.2)); iron = iron * np.where(inner, .05 + .50 * t ** 3, 1.)[:, None] # the horn gets darker the deeper you look
    for i, x in enumerate((hide, bone, iron, ember, claw, mouth)): col += w[:, i:i + 1] * x
    col *= (.18 + .82 * np.clip(ao, 0, 1) ** 1.15)[:, None]
    glow = w[:, EMBER] * np.where(P[:, 1] > 2.10, 1., .62 + .3 * (gr - .4)); deep = inner & (h[:, 2] < .20); glow = np.maximum(glow, deep * np.clip(1 - h[:, 2] / .20, 0, 1) ** 1.6 * .55) # the lamp on top, and something hot deep in its throat
    def image(x, blur=0):
        a = np.zeros((size, size) + x.shape[1:], F); a[yy, xx] = x; m = np.zeros((size, size), bool); m[yy, xx] = True
        from scipy.ndimage import distance_transform_edt
        ii = distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(ii)]
    enc = lambda im, q, **o: (lambda b: (im.save(b, 'WEBP', quality=q, method=6, **o), 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode())[1])(io.BytesIO())
    srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 1e-6, 1) ** (1 / 2.4) - .055)
    ci = Image.fromarray((np.clip(srgb(image(col)), 0, 1) * 255).astype(np.uint8)); ni = Image.fromarray((np.clip(image(N) * .5 + .5, 0, 1) * 255).astype(np.uint8)); gi = Image.fromarray((np.clip(image(glow), 0, 1) * 255).astype(np.uint8)).resize((size // 2,) * 2, Image.BOX).convert('RGB')
    lo2, hi2 = pos.min(0), pos.max(0); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); idx = ft.ravel().astype(np.uint16); assert len(pos) < 65536; pq = np.round((pos - lo2) / (hi2 - lo2) * 65535).astype(np.uint16); wq = np.round(w4[vm] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    data = dict(bones=[[b[0], par[i], *[round(float(x), 4) for x in b[2]]] for i, b in enumerate(BONES)], lo=[float(x) for x in lo2], hi=[float(x) for x in hi2], n=len(pos), pos=b64(pq), uv=b64(np.round((uv + 1) / 3 * 65535).astype(np.uint16)), nor=b64(np.zeros((len(pos), 3), np.int8)), bone=b64(q[vm].astype(np.uint8)), weight=b64(wq.astype(np.uint8)), idx=b64(idx), color=enc(ci, 82), normal=enc(ni, 84), glow=enc(gi, 80))
    s = '// Generated by source/make-siren.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), {k: len(x) for k, x in data.items() if isinstance(x, str)}, 'tris', len(idx) // 3)
