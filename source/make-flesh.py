# Sculpts what the monkey in the dream's town turns into at night, the same way as make-skull.py: a skinned low-poly mesh with baked textures. Bare muscle like in an anatomy book, and arms of bone. No blood.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-flesh.py flesh-model.js 16000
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
    # torso: a barrel of bare muscle over a narrow waist
    el('hips', (0, .985, -.12), (.155, .100, .115), k=.05); rc('spine', (0, 1.02, -.12), (0, 1.30, -.08), .105, .125, k=.06)
    el('chest', (0, 1.44, -.03), (.245, .235, .175), rot(.15), k=.08); el('chest', (0, 1.60, -.02), (.29, .100, .130), rot(.2), k=.08)
    for i in range(12): t = i / 11; el('hips' if i < 2 else 'spine' if i < 6 else 'chest', (0, 1.0 + .70 * t, -.210 + .008 * np.sin(t * 3.1) + .060 * t ** 3), (.020, .024, .042), rot(-.35 + .8 * t), mat=BONE, k=.020) # its backbone shows
    for s, S in ((1, 'L'), (-1, 'R')):
        el('chest', M((.115, 1.535, .100), s), (.120, .085, .060), rot(.25, .35 * s, -.25 * s), k=.022) # breast
        for i in range(4): el('spine' if i > 1 else 'chest', M((.048, 1.335 - i * .072, .078 - .012 * i), s), (.043, .033, .036), rot(.05, .2 * s), k=.012) # stomach
        for i in range(4): rc('chest', M((.215 - .014 * i, 1.46 - .052 * i, -.045), s), M((.150 - .010 * i, 1.405 - .052 * i, .092), s), .026, .012, k=.014) # the muscles between its ribs
        el('chest', M((.165, 1.47, -.150), s), (.110, .190, .050), rot(.12, -.35 * s, -.25 * s), k=.028); rc('chest', M((.05, 1.70, -.04), s), M((.30, 1.62, .0), s), .060, .062, k=.04) # back and neck
        rc('clav' + S, M((.03, 1.625, .105), s), M((.31, 1.650, .040), s), .018, .024, mat=IRON, k=.018); el('hips', M((.105, 1.000, -.095), s), (.062, .085, .090), rot(0, 0, -.35 * s), k=.03); el('hips', M((.085, .96, -.19), s), (.075, .080, .060), k=.03)
    rc('neck', (0, 1.62, .02), (0, 1.80, .130), .092, .080, k=.05)
    for s in (1, -1): rc('neck', (s * .040, 1.63, .105), (s * .092, 1.82, .165), .024, .018, k=.014)
    # the head: still a monkey's, round, with big round ears and a pale face
    H = lambda x, y, z: (x, 1.90 + y, .215 + z)
    el('head', H(0, .070, -.030), (.168, .165, .172), k=.02); el('head', H(0, .025, .085), (.138, .118, .080), mat=IRON, k=.020); el('head', H(0, -.052, .118), (.104, .054, .078), mat=IRON, k=.035)
    for s in (1, -1):
        el('head', H(s * .185, .060, -.030), (.075, .088, .026), rot(0, .45 * s, 0), k=.018); el('head', H(s * .200, .060, -.008), (.050, .062, .024), rot(0, .45 * s, 0), mat=IRON, k=.008, cut=True) # ears
        tube('head', [H(s * .012, .098, .150), H(s * .060, .124, .138), H(s * .112, .092, .092), H(s * .128, .030, .050)], .020, .015, k=.018) # brow
        el('head', H(s * .060, .042, .160), (.047, .052, .070), rot(0, .30 * s, .15 * s), mat=MOUTH, k=.012, cut=True) # hollow eyes
        el('head', H(s * .016, -.020, .196), (.008, .012, .022), rot(0, 0, .4 * s), mat=MOUTH, k=.005, cut=True)
        for j in range(3): rc('head', H(s * (.055 + .022 * j), .150 - .012 * j, .09 - .05 * j), H(s * (.030 + .030 * j), .225 - .025 * j, -.04 - .03 * j), .020, .014, k=.012)
    el('head', H(0, -.120, .085), (.086, .036, .110), mat=MOUTH, k=.012, cut=True)
    # jaw: too wide, and full of teeth
    jaw = lambda x, y, z: (x, 1.795 + y, .215 + z)
    for s in (1, -1):
        rc('jaw', jaw(s * .118, .035, -.01), jaw(s * .108, -.050, .025), .026, .027, k=.018); tube('jaw', [jaw(s * .108, -.050, .025), jaw(s * .088, -.074, .100), jaw(s * .046, -.088, .160), jaw(0, -.092, .178)], .028, .030, mat=IRON, k=.022)
        rc('jaw', jaw(s * .122, .02, .010), jaw(s * .098, -.055, .06), .014, .014, k=.012)
    el('jaw', jaw(0, -.078, .085), (.082, .016, .085), mat=MOUTH, k=.012); rc('neck', (0, 1.70, .150), (0, 1.735, .215), .050, .055, mat=MOUTH, k=.02)
    n = 11
    for i in range(n): # a monkey's teeth, with four long ones
        a = (i - (n - 1) / 2) / ((n - 1) / 2) * 1.2; x, z = np.sin(a) * .082, .065 + np.cos(a) * .118; L = .028 + .004 * np.sin(i * 7.3) + (.020 if i in (3, 7) else 0); rc('head', H(x, -.092, z), H(x * .96, -.092 - L, z + .004), .0120, .0100 if i not in (3, 7) else .0025, mat=CLAW, k=.003)
        if i not in (0, n - 1): xx, zz = np.sin(a) * .076, 0.040 + np.cos(a) * .108; L = .020 + .003 * np.sin(i * 4.1 + 2) + (.012 if i in (2, 8) else 0); rc('jaw', jaw(xx, -.064, zz), jaw(xx * .97, -.064 + L, zz + .003), .0115, .0095 if i not in (2, 8) else .0025, mat=CLAW, k=.003)
    for s, S in ((1, 'L'), (-1, 'R')):
        m = lambda *p: M(p, s)
        # shoulders of muscle that end in torn sinews. From there down its arms are nothing but bone
        el('arm' + S, m(.335, 1.590, .015), (.098, .105, .098), k=.06); el('arm' + S, m(.375, 1.500, .012), (.060, .085, .062), rot(.0, 0, .28 * s), k=.03)
        for j in range(6): t = j / 6 * 6.283; q, r = np.cos(t), np.sin(t); L = .10 + .05 * np.sin(j * 2.7 + s); rc('arm' + S, m(.375 + q * .046, 1.485, .012 + r * .046), m(.375 + .28 * L + q * .020, 1.485 - .95 * L, .012 - .11 * L + r * .020), .017, .005, mat=IRON if j % 2 else HIDE, k=.012)
        rc('arm' + S, m(.365, 1.52, .005), m(.484, 1.075, -.045), .026, .024, mat=BONE, k=.010); el('arm' + S, m(.472, 1.070, -.044), (.026, .030, .030), mat=BONE, k=.014); el('arm' + S, m(.505, 1.062, -.044), (.026, .029, .030), mat=BONE, k=.014) # upper arm and its two knobs
        el('fore' + S, m(.494, 1.052, -.078), (.022, .042, .022), mat=BONE, k=.010) # elbow
        tube('fore' + S, [m(.478, 1.045, -.055), m(.478, .85, -.045), m(.520, .64, -.012), m(.556, .465, .016)], .021, .015, mat=BONE, k=.008); tube('fore' + S, [m(.512, 1.035, -.045), m(.555, .86, -.012), m(.578, .66, .016), m(.592, .465, .024)], .018, .021, mat=BONE, k=.008); el('fore' + S, m(.592, .468, .020), (.026, .024, .024), mat=BONE, k=.010)
        for x, y, z in ((.556, .425, .012), (.582, .428, .016), (.606, .420, .018), (.566, .402, .022), (.594, .398, .024)): el('hand' + S, m(x, y, z), (.0165, .0165, .0165), mat=BONE, k=.005) # the little bones of the wrist
        for f, (r0, r1) in {'fa': (.0165, .0135), 'fb': (.0170, .0140), 'fc': (.0165, .0135), 'fd': (.0165, .0135)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + d * (.085 if f != 'fd' else .06) + A(0, 0, -.012); c = e + d * .100 + A(0, 0, -.038); w = m(*{'fa': (.560, .395, .018), 'fb': (.580, .395, .022), 'fc': (.602, .392, .022), 'fd': (.552, .415, .020)}[f])
            rc('hand' + S, w, tuple(a), .013, .013, mat=BONE, k=.006); el(f + '1' + S, tuple(a), (r0 * 1.30,) * 3, mat=BONE, k=.008); rc(f + '1' + S, tuple(a), tuple(b), r0 * .74, r1 * .74, mat=BONE, k=.010); el(f + '2' + S, tuple(b), (r1 * 1.36,) * 3, mat=BONE, k=.008); rc(f + '2' + S, tuple(b), tuple(e), r1 * .74, r1 * .66, mat=BONE, k=.010); el(f + '2' + S, tuple(e), (r1 * 1.05,) * 3, mat=BONE, k=.006); rc(f + '2' + S, tuple(e), tuple(c), r1 * .85, .002, mat=CLAW, k=.005)
        # legs: thick with muscle
        rc('thigh' + S, m(.125, .95, -.105), m(.20, .57, .05), .098, .055, k=.045); el('thigh' + S, m(.165, .79, .005), (.074, .165, .074), rot(-.42, 0, .2 * s), k=.03); el('thigh' + S, m(.110, .77, -.040), (.050, .14, .062), rot(-.42, 0, .2 * s), k=.02); el('thigh' + S, m(.190, .76, -.050), (.050, .15, .058), rot(-.42, 0, .2 * s), k=.02)
        el('shin' + S, m(.20, .555, .080), (.040, .046, .034), mat=BONE, k=.018); rc('shin' + S, m(.20, .54, .05), m(.21, .175, -.14), .052, .030, k=.03); el('shin' + S, m(.185, .41, -.050), (.040, .125, .058), rot(.5), k=.018); el('shin' + S, m(.228, .42, -.050), (.038, .125, .054), rot(.5), k=.018); rc('shin' + S, m(.207, .30, -.125), m(.211, .165, -.185), .015, .013, mat=IRON, k=.012)
        el('foot' + S, m(.21, .150, -.165), (.034, .040, .040), k=.02); rc('foot' + S, m(.21, .145, -.14), m(.225, .055, .04), .036, .040, k=.028)
        for i, x in enumerate((-.050, 0, .050)): rc('toe' + S, m(.225 + x * .6, .045, .04), m(.225 + x * 1.4, .030, .145), .027, .021, k=.013); rc('toe' + S, m(.225 + x * 1.4, .031, .14), m(.225 + x * 1.6, .006, .205), .015, .003, mat=CLAW, k=.005)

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
        fib = np.abs(n2(P * A(78, 7, 78) + 2.2 * n1(P * 7)[:, None]) - .5) * 2 # strands along the limbs
        D = D + (hide + .5 * mm[:, IRON]) * (.0062 * (.5 - fib) - .0040 * (f - .47) - .0018 * (g - .44)) + mm[:, BONE] * (-.0040 * (f - .47) - .0016 * (g - .44) + .0010 * (np.exp(-(c / .0022) ** 2))) + mm[:, CLAW] * (-.0012 * (n2(P * A(160, 30, 160)) - .5)); return (D, w, c, f, g)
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
    fib = np.abs(n2(P * A(78, 7, 78) + 2.2 * n1(P * 7)[:, None]) - .5) * 2; band = np.clip((fbm(P * 6 + 3) - .47) * 2.4 + .5, 0, 1)
    hide = lerp((.115, .018, .018), (.40, .105, .085), .15 + .60 * (1 - fib) + .35 * (band - .5)); fat = np.clip((n2(P * A(34, 5, 34) + 9) - .66) * 5, 0, 1)[:, None] * .65; hide = hide * (1 - fat) + A(.50, .33, .25) * fat # strands, with pale threads between them
    bone = lerp((.34, .29, .21), (.70, .64, .50), (fb - .28) * 2.0 + (gr - .45)); stain = np.clip((n2(P * 11 + 3) - .50) * 2.0, 0, 1)[:, None] * .6; bone = bone * (1 - stain) + A(.24, .15, .09) * stain; bone *= (1 - .35 * np.exp(-(c / .002) ** 2))[:, None]
    iron = lerp((.36, .22, .19), (.60, .46, .40), .55 * (1 - fib) + .7 * (fb - .25)); ember = np.zeros((len(P), 3), F); claw = lerp((.46, .40, .28), (.80, .75, .60), (n2(P * A(60, 12, 60)) - .15) * 1.3); claw = np.where((P[:, 1:2] < 1.2), claw * .22, claw); mouth = lerp((.006, .003, .004), (.020, .008, .010), gr)
    for o in ops:
        if o['cut'] and o['mat'] == MOUTH: k = np.clip((.007 - dist(o, P)) / .010, 0, 1)[:, None]; iron = iron * (1 - k) + .004 * k; hide = hide * (1 - k) + .004 * k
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
    s = '// Generated by source/make-flesh.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), {k: len(x) for k, x in data.items() if isinstance(x, str)}, 'tris', len(idx) // 3)
