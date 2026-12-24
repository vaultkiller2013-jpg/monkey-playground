# Sculpts the skull monster of Sector 2 out of simple shapes, the same way as make-monster.py does the Stoker: a skinned low-poly mesh with baked textures.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-skull.py skull-model.js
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
    # torso: starved, with a wide bony chest over a waist that is hardly there
    el('hips', (0, .985, -.12), (.135, .085, .095), k=.05)
    rc('spine', (0, 1.02, -.12), (0, 1.32, -.08), .072, .092, k=.06); el('chest', (0, 1.44, -.03), (.205, .215, .145), rot(.15), k=.08); el('chest', (0, 1.58, -.03), (.25, .085, .11), rot(.2), k=.08)
    el('spine', (0, 1.225, .075), (.125, .105, .075), rot(-.25), k=.05, cut=True) # the hollow under its ribs
    for i in range(12): t = i / 11; el('hips' if i < 2 else 'spine' if i < 6 else 'chest', (0, 1.0 + .70 * t, -.183 + .008 * np.sin(t * 3.1) + .050 * t ** 3), (.017, .021, .034), rot(-.35 + .8 * t), k=.022) # its spine shows
    for s, S in ((1, 'L'), (-1, 'R')):
        for i in range(6): # ribs
            y, w, d = 1.565 - i * .046, .192 - .006 * abs(i - 2) ** 1.6, .128 - .004 * i
            P = [(s * w * np.sin(a), y - .050 * (1 - np.cos(a * .9)) , -.035 - d * np.cos(a) * 1.02) for a in np.linspace(.35, 2.72, 9)]; tube('chest', P, .0135, .0105, k=.016)
        el('chest', M((.105, 1.535, .075), s), (.095, .062, .040), rot(.25, .35 * s, -.25 * s), k=.04); el('chest', M((.155, 1.52, -.13), s), (.085, .15, .035), rot(.15, -.35 * s, -.2 * s), k=.03) # breast and shoulder blade
        rc('clav' + S, M((.03, 1.615, .085), s), M((.31, 1.645, .035), s), .021, .027, k=.025); el('hips', M((.105, 1.005, -.095), s), (.042, .075, .075), rot(0, 0, -.35 * s), k=.03)
        rc('chest', M((.05, 1.66, -.03), s), M((.29, 1.615, .0), s), .045, .055, k=.05)
    # neck: long and stringy
    rc('neck', (0, 1.62, .02), (0, 1.80, .155), .062, .052, k=.05)
    for s in (1, -1): rc('neck', (s * .035, 1.63, .075), (s * .062, 1.81, .165), .016, .013, k=.012)
    rc('neck', (0, 1.66, .085), (0, 1.77, .175), .02, .018, k=.02)
    # the skull: round on top, with huge empty eyes and a face that runs down to a point
    H = lambda x, y, z: (x, 1.90 + y, .235 + z)
    el('head', H(0, .045, -.015), (.122, .125, .150), mat=BONE, k=.02); el('head', H(0, -.02, .065), (.108, .095, .090), mat=BONE, k=.05); el('head', H(0, -.085, .098), (.070, .055, .062), mat=BONE, k=.045)
    for s in (1, -1):
        tube('head', [H(s * .010, .050, .142), H(s * .050, .088, .128), H(s * .098, .066, .080), H(s * .112, .010, .040)], .017, .014, mat=BONE, k=.022) # brow
        tube('head', [H(s * .030, -.062, .142), H(s * .082, -.055, .108), H(s * .106, -.030, .055), H(s * .104, -.012, -.01)], .017, .013, mat=BONE, k=.018) # cheek
        el('head', H(s * .054, .006, .132), (.0475, .059, .088), rot(0, .30 * s, .45 * s), mat=MOUTH, k=.012, cut=True); el('head', H(s * .118, .035, -.01), (.022, .05, .06), k=.03, cut=True, mat=BONE)
        el('head', H(s * .0125, -.055, .165), (.0095, .024, .030), rot(0, 0, .30 * s), mat=MOUTH, k=.005, cut=True)
    el('head', H(0, -.140, .055), (.058, .032, .095), mat=MOUTH, k=.012, cut=True) # roof of the mouth
    # jaw: hangs open, long and narrow
    jaw = lambda x, y, z: (x, 1.795 + y, .235 + z)
    for s in (1, -1):
        rc('jaw', jaw(s * .092, .035, .0), jaw(s * .082, -.055, .025), .017, .019, mat=BONE, k=.015); tube('jaw', [jaw(s * .082, -.055, .025), jaw(s * .062, -.092, .085), jaw(s * .032, -.112, .128), jaw(0, -.116, .140)], .020, .023, mat=BONE, k=.018)
        rc('jaw', jaw(s * .088, .02, .012), jaw(s * .070, -.07, .05), .010, .010, mat=HIDE, k=.012) # a string of skin at the corner of its mouth
    el('jaw', jaw(0, -.098, .075), (.050, .014, .060), mat=MOUTH, k=.012)
    rc('neck', (0, 1.72, .175), (0, 1.755, .235), .036, .040, mat=MOUTH, k=.02)
    n = 9
    for i in range(n): # teeth like nails, longest at the corners
        a = (i - (n - 1) / 2) / ((n - 1) / 2) * 1.15; x, z = np.sin(a) * .058, .055 + np.cos(a) * .098; L = .040 + .010 * np.sin(i * 7.3) + (.034 if i in (2, 6) else 0) - (.008 if i in (0, 8) else 0); rc('head', H(x, -.112, z), H(x * .92, -.112 - L, z + .006), .0098, .0022, mat=CLAW, k=.003)
        if i not in (0, 8): xx, zz = np.sin(a) * .052, .040 + np.cos(a) * .096; L = .038 + .010 * np.sin(i * 4.1 + 2) + (.030 if i in (3, 5) else 0); rc('jaw', jaw(xx, -.088, zz), jaw(xx * .95, -.088 + L, zz + .004), .0092, .0022, mat=CLAW, k=.003)
    for s, S in ((1, 'L'), (-1, 'R')):
        m = lambda *p: M(p, s)
        # arms: far too long, thin at the top and heavy from the elbow down
        el('arm' + S, m(.335, 1.585, .015), (.064, .082, .066), k=.07); rc('arm' + S, m(.335, 1.58, .015), m(.49, 1.05, -.045), .050, .036, k=.035); el('arm' + S, m(.395, 1.36, .025), (.042, .15, .040), rot(.1, 0, .28 * s), k=.03); el('arm' + S, m(.425, 1.32, -.055), (.036, .15, .038), rot(.1, 0, .28 * s), k=.03)
        el('fore' + S, m(.495, 1.035, -.078), (.034, .046, .034), k=.022); rc('fore' + S, m(.49, 1.02, -.04), m(.572, .46, .02), .044, .036, k=.035); el('fore' + S, m(.524, .82, .000), (.073, .190, .068), rot(-.1, 0, .14 * s), k=.04); el('fore' + S, m(.500, .86, -.045), (.047, .16, .050), rot(-.1, 0, .14 * s), k=.03)
        rc('fore' + S, m(.545, .74, .035), m(.572, .45, .040), .016, .013, k=.014); el('fore' + S, m(.608, .465, .012), (.016, .022, .018), k=.014) # a tendon, and the knob of its wrist
        # hands: a flat palm, three fingers and a thumb, each ending in a claw
        el('hand' + S, m(.577, .345, .020), (.070, .105, .030), k=.025)
        for f, (r0, r1) in {'fa': (.0215, .0165), 'fb': (.0225, .017), 'fc': (.0210, .016), 'fd': (.0215, .017)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + d * (.085 if f != 'fd' else .06) + A(0, 0, -.012); c = e + d * .085 + A(0, 0, -.034)
            rc('hand' + S, m(.576, .43, .02), tuple(a), .027, r0 * 1.05, k=.02); rc('hand' + S, m(.576, .42, .040), tuple(a + A(0, 0, .010)), .008, .009, k=.012) # bones on the back of the hand
            el(f + '1' + S, tuple(a), (r0 * 1.25,) * 3, k=.012); rc(f + '1' + S, tuple(a), tuple(b), r0, r1, k=.012); el(f + '2' + S, tuple(b), (r1 * 1.34,) * 3, k=.010); rc(f + '2' + S, tuple(b), tuple(e), r1, r1 * .82, k=.010); rc(f + '2' + S, tuple(e - d * .016), tuple(c), r1 * .80, .0025, mat=CLAW, k=.006)
        # legs: thin, always bent
        rc('thigh' + S, m(.120, .95, -.105), m(.20, .57, .05), .070, .043, k=.045); el('thigh' + S, m(.155, .80, -.015), (.052, .15, .058), rot(-.42, 0, .2 * s), k=.04); el('shin' + S, m(.20, .555, .070), (.040, .046, .036), k=.022); rc('shin' + S, m(.20, .54, .05), m(.21, .175, -.14), .040, .025, k=.03); el('shin' + S, m(.205, .42, -.045), (.034, .11, .046), rot(.5), k=.03); rc('shin' + S, m(.202, .52, .055), m(.211, .19, -.115), .015, .013, k=.012)
        el('foot' + S, m(.21, .155, -.165), (.028, .036, .034), k=.02); rc('foot' + S, m(.21, .150, -.14), m(.225, .055, .04), .029, .033, k=.028)
        for i, x in enumerate((-.045, 0, .045)): rc('toe' + S, m(.225 + x * .6, .045, .04), m(.225 + x * 1.4, .030, .145), .023, .017, k=.013); rc('toe' + S, m(.225 + x * 1.4, .031, .14), m(.225 + x * 1.6, .005, .215), .014, .0025, mat=CLAW, k=.005)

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
    out = sys.argv[1]; h = .0066; lo, hi = A(-.80, -.09, -.36), A(.80, 2.12, .52); n = np.ceil((hi - lo) / h).astype(int)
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
    blotch = np.clip((fbm(P * 8 + 3) - .47) * 2.6 + .45 + (gr - .45) * 1.6, 0, 1); hide = lerp((.036, .037, .044), (.120, .122, .138), blotch); hide *= (1 - .35 * np.exp(-(c / .005) ** 2))[:, None]; hide *= lerp((1., 1., 1.), (.62, .60, .66), (n2(P * 3 + 5) - .45) * 3)
    bone = lerp((.105, .105, .108), (.30, .30, .295), (fb - .28) * 2.2 + (gr - .45)); soot = np.clip((n2(P * 13 + 3) - .40) * 2.4, 0, 1) * .85; bone = bone * (1 - soot[:, None]) + A(.045, .045, .052) * soot[:, None]; bone *= (1 - .3 * np.exp(-(c / .002) ** 2))[:, None]
    iron = ember = np.zeros((len(P), 3), F); claw = lerp((.16, .15, .14), (.44, .42, .37), (n2(P * A(60, 12, 60)) - .15) * 1.3); claw = np.where((P[:, 1:2] < 1.2), claw * .30, claw); mouth = lerp((.004, .003, .004), (.012, .009, .010), gr)
    for o in ops: # nothing at all in its eyes, its nose and the back of its mouth
        if o['cut'] and o['mat'] == MOUTH: k = np.clip((.007 - dist(o, P)) / .010, 0, 1)[:, None]; bone = bone * (1 - k) + .003 * k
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
    s = '// Generated by source/make-skull.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), {k: len(x) for k, x in data.items() if isinstance(x, str)}, 'tris', len(idx) // 3)
