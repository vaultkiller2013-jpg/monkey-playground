# Sculpts the Barker, the ringmaster animatronic of Level 4's carnival, out of simple shapes (a signed distance field), then turns it into a low-poly skinned mesh with baked textures.
# It uses the same skeleton and the same pipeline as source/make-monster.py, so monster.js moves it the same way. Only its shape, its materials and its colours are its own.
#   pip install numpy scipy scikit-image fast-simplification xatlas pillow && python3 source/make-carnival.py carnival-model.js
import sys, json, base64, io, numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
import fast_simplification, xatlas
from PIL import Image, ImageFilter
F = np.float32
A = lambda *p: np.array(p, F)

# ---- the skeleton: the very same as the Stoker's, so the planting and the joints in monster.js are unchanged. Left is +x, and it looks along +z
SIDE = [('clav', 'chest', (.09, 1.70, .10)), ('arm', 'clav', (.40, 1.70, .08)), ('fore', 'arm', (.60, 1.16, -.02)), ('hand', 'fore', (.66, .60, .16)),
        ('fa1', 'hand', (.590, .455, .255)), ('fa2', 'fa1', (.575, .315, .315)), ('fb1', 'hand', (.640, .435, .275)), ('fb2', 'fb1', (.640, .285, .345)),
        ('fc1', 'hand', (.695, .440, .255)), ('fc2', 'fc1', (.710, .295, .310)), ('fd1', 'hand', (.600, .530, .270)), ('fd2', 'fd1', (.545, .445, .370)),
        ('thigh', 'hips', (.17, 1.00, -.16)), ('shin', 'thigh', (.25, .60, .06)), ('foot', 'shin', (.26, .19, -.17)), ('toe', 'foot', (.28, .055, .06))]
BONES = [('hips', None, (0, 1.05, -.18)), ('spine', 'hips', (0, 1.24, -.16)), ('chest', 'spine', (0, 1.46, -.07)), ('neck', 'chest', (0, 1.78, .17)), ('head', 'neck', (0, 1.88, .37)), ('jaw', 'head', (0, 1.845, .42))]
for s, m in (('L', 1), ('R', -1)):
    for n, p, (x, y, z) in SIDE: BONES.append((n + s, p if p in ('hips', 'chest') else p + s, (x * m, y, z)))
IDX = {b[0]: i for i, b in enumerate(BONES)}; J = {b[0]: A(*b[2]) for b in BONES}

# ---- shapes. Every one has a bone, a material and how softly it melts into what is already there
SUIT, WHITE, METAL, LAMP, TRIM, GRIN = range(6)   # the maroon coat, painted-white skin and gloves, brass and stilt steel, glowing bulbs, gold piping and teeth, the red grin and nose
ops = []
def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(F)
def rc(bone, a, b, ra, rb, mat=SUIT, k=.05, cut=False): a, b = A(*a), A(*b); r = max(ra, rb); ops.append(dict(t='rc', a=a, b=b, ra=ra, rb=rb, bone=bone, mat=mat, k=k, cut=cut, lo=np.minimum(a, b) - r, hi=np.maximum(a, b) + r))
def el(bone, c, r, R=None, mat=SUIT, k=.05, cut=False): c, r = A(*c), A(*r); m = r.max() if R is not None else r; ops.append(dict(t='el', c=c, r=r, R=R, bone=bone, mat=mat, k=k, cut=cut, lo=c - m, hi=c + m))
def tube(bone, pts, r0, r1, **o):
    for i in range(len(pts) - 1): n = len(pts) - 1; rc(bone, pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n, **o)
def ring(bone, c, R, rad, r, n=16, **o):
    P = [tuple(A(*c) + R @ A(np.cos(a) * rad, 0, np.sin(a) * rad)) for a in np.linspace(0, 2 * np.pi, n + 1)]; tube(bone, P, r, r, **o)

def build():
    M = lambda p, s: (p[0] * s, p[1], p[2])
    # ---- torso: a tall, thin tailcoat on a narrow frame
    el('hips', (0, 1.02, -.17), (.145, .13, .135), k=.05); rc('hips', (0, 1.00, -.17), (0, 1.12, -.16), .145, .125, k=.06)
    rc('spine', (0, 1.12, -.16), (0, 1.40, -.10), .125, .150, k=.07); el('chest', (0, 1.52, -.03), (.235, .255, .205), rot(.25), k=.08); el('chest', (0, 1.70, .02), (.215, .13, .17), rot(.3), k=.08)
    # the shirt front, white, with buttons and a bow tie
    el('chest', (0, 1.56, .14), (.085, .20, .055), rot(.2), mat=WHITE, k=.03)
    for y in (1.46, 1.55, 1.64): el('chest', (0, y, .19), (.016, .016, .016), mat=METAL, k=.004)
    for s in (1, -1): el('neck', (s * .05, 1.74, .18), (.045, .028, .035), rot(0, 0, .5 * s), mat=GRIN, k=.02)
    el('neck', (0, 1.74, .19), (.022, .022, .022), mat=GRIN, k=.01)
    # lapels of the coat, white piping down the front
    for s in (1, -1): tube('chest', [M((.03, 1.74, .16), s), M((.11, 1.60, .11), s), M((.07, 1.46, .06), s)], .018, .012, mat=TRIM, k=.01)
    # coat-tails hanging down the back
    for s in (1, -1): tube('hips', [M((.10, 1.30, -.17), s), M((.11, 1.00, -.22), s), M((.10, .66, -.20), s), M((.085, .40, -.14), s)], .07, .035, mat=SUIT, k=.04)
    el('hips', (0, .78, -.19), (.14, .34, .07), rot(-.15), mat=SUIT, k=.05)   # the back flap between the tails
    # gold piping and buttons down the coat
    for y in (1.28, 1.14): el('spine', (0, y, -.02), (.016,) * 3, mat=METAL, k=.004)
    for s in (1, -1): tube('chest', [M((.20, 1.68, .02), s), M((.17, 1.50, .02), s), M((.12, 1.34, .0), s)], .010, .008, mat=TRIM, k=.006)
    # ---- the ruff: a wide pleated white collar
    Rg = rot(.35 - 1.5708); c0 = A(0, 1.76, .14)
    for a in np.linspace(0, 2 * np.pi, 22, endpoint=False):
        p = c0 + Rg @ A(np.cos(a) * .17, 0, np.sin(a) * .17); el('neck', tuple(p), (.045, .028, .045), rot(0, a, 0), mat=WHITE, k=.02)
    rc('neck', (0, 1.72, .14), (0, 1.80, .20), .05, .045, mat=SUIT, k=.03)
    # ---- the neck and the head: a long neck up to a round painted head
    rc('neck', (0, 1.74, .16), (0, 1.86, .30), .05, .058, mat=WHITE, k=.05)
    H = lambda x, y, z: (x, 1.92 + y, .40 + z)
    el('head', H(0, .04, 0), (.135, .150, .140), mat=WHITE, k=.04); el('head', H(0, -.02, .10), (.105, .10, .105), mat=WHITE, k=.05)   # face and cheeks
    rc('head', H(0, -.07, .11), H(0, -.095, .14), .085, .07, mat=WHITE, k=.04)   # chin
    # the grin: a wide curved red mouth, turned up at the ends
    gm = [H(x, -.045 + .035 * (x / .11) ** 2, .145 + .012 * (1 - (x / .11) ** 2)) for x in np.linspace(-.11, .11, 9)]
    tube('head', gm, .022, .022, mat=GRIN, k=.012)
    el('head', H(0, -.055, .15), (.085, .030, .035), mat=GRIN, k=.012)
    # teeth: a neat row of blocky white teeth in the grin
    n = 9
    for i in range(n):
        x = (i - (n - 1) / 2) / ((n - 1) / 2) * .095; y = -.045 + .035 * (x / .11) ** 2
        el('head', H(x, y, .158), (.011, .018, .010), mat=TRIM, k=.003)
    # a round red nose, and hollow dark eye sockets with a bright bulb deep in each
    el('head', H(0, .01, .17), (.050, .050, .050), mat=GRIN, k=.012)
    for s in (1, -1):
        el('head', H(s * .062, .055, .12), (.050, .055, .045), rot(0, .2 * s, 0), mat=GRIN, k=.012, cut=True)   # the socket
        el('head', H(s * .062, .055, .105), (.032, .036, .030), mat=SUIT, k=.012, cut=True)
        el('head', H(s * .062, .055, .115), (.024, .024, .024), mat=LAMP, k=.004)   # the glowing eye
        tube('head', [H(s * .035, .125, .105), H(s * .075, .150, .098), H(s * .115, .135, .075)], .010, .008, mat=GRIN, k=.006)   # a painted eyebrow
        el('head', H(s * .105, -.02, .06), (.028, .036, .045), rot(0, .4 * s, 0), mat=GRIN, k=.012)   # a rouge cheek
    # ---- the top hat: a tall stovepipe with a band
    hb = A(*H(0, .17, -.02))
    el('head', tuple(hb + A(0, -.01, .02)), (.165, .025, .160), rot(.1), mat=SUIT, k=.012)   # the brim
    rc('head', tuple(hb + A(0, .01, .03)), tuple(hb + A(0, .34, -.04)), .115, .120, mat=SUIT, k=.02)   # the crown
    el('head', tuple(hb + A(0, .35, -.04)), (.122, .02, .125), mat=SUIT, k=.01)   # the top
    ring('head', tuple(hb + A(0, .055, .02)), rot(.1 - 1.5708), .124, .024, n=20, mat=GRIN, k=.006)   # a red band
    el('head', tuple(hb + A(.06, .055, .14)), (.03, .03, .012), mat=TRIM, k=.004)   # a little card tucked in the band
    # ---- arms: long and thin in maroon sleeves, down to big white gloves
    for s, S in ((1, 'L'), (-1, 'R')):
        m = lambda *p: M(p, s)
        el('clav' + S, m(.14, 1.73, .10), (.075, .07, .075), k=.05)
        rc('arm' + S, m(.18, 1.72, .08), m(.60, 1.18, -.02), .075, .052, k=.05); el('arm' + S, m(.56, 1.26, -.02), (.058, .07, .058), mat=TRIM, k=.02)   # a cuff-ish band at the elbow
        rc('fore' + S, m(.60, 1.16, -.02), m(.655, .64, .15), .052, .042, k=.04); el('fore' + S, m(.645, .70, .13), (.055, .05, .055), mat=WHITE, k=.02)   # the cuff before the glove
        # the glove: a round white hand with four fat fingers and a thumb, cartoon style
        el('hand' + S, m(.655, .56, .20), (.075, .085, .065), mat=WHITE, k=.03)
        for f, (r0, r1) in {'fa': (.030, .024), 'fb': (.032, .026), 'fc': (.030, .024), 'fd': (.030, .026)}.items():
            a, b = J[f + '1' + S], J[f + '2' + S]; d = (b - a) / np.linalg.norm(b - a); e = b + (d * .5 + A(0, -.35, -.1 if f != 'fd' else .25)) * .11
            rc('hand' + S, m(.655, .57, .19), tuple(a), .036, r0, mat=WHITE, k=.02); el(f + '1' + S, tuple(a), (r0 * 1.2,) * 3, mat=WHITE, k=.012); rc(f + '1' + S, tuple(a), tuple(b), r0, r1, mat=WHITE, k=.012); el(f + '2' + S, tuple(b), (r1 * 1.25,) * 3, mat=WHITE, k=.01); rc(f + '2' + S, tuple(b), tuple(e), r1, r1 * .9, mat=WHITE, k=.01)
        # ---- legs: thin steel stilts, with a hinge at the knee and a big round clown shoe
        rc('thigh' + S, m(.14, 1.02, -.16), m(.25, .62, .05), .045, .038, mat=METAL, k=.03); el('thigh' + S, m(.20, .82, -.05), (.05, .055, .05), mat=METAL, k=.02)
        el('shin' + S, m(.25, .60, .06), (.045, .045, .045), mat=METAL, k=.02); rc('shin' + S, m(.25, .60, .05), m(.26, .20, -.16), .038, .032, mat=METAL, k=.03)
        for h in (.0, .5, 1.0): el('shin' + S, m(.25, .20 + .40 * h, -.16 + .21 * h), (.012,) * 3, mat=TRIM, k=.004)   # bolts down the stilt
        # the shoe: a long rounded red-and-white clown shoe
        el('foot' + S, m(.26, .13, -.12), (.07, .07, .11), mat=GRIN, k=.03); rc('foot' + S, m(.26, .09, -.15), m(.27, .055, .22), .075, .085, mat=GRIN, k=.03)
        el('toe' + S, m(.28, .07, .22), (.09, .075, .07), mat=WHITE, k=.03)   # the white toe-cap
        el('foot' + S, m(.26, .20, -.16), (.055, .035, .06), mat=SUIT, k=.02)   # the ankle

build()
def dist(o, P):
    if o['t'] == 'rc': d = o['b'] - o['a']; t = np.clip(((P - o['a']) @ d) / max(1e-9, d @ d), 0, 1); return np.linalg.norm(P - o['a'] - t[:, None] * d, axis=1) - (o['ra'] + (o['rb'] - o['ra']) * t)
    q = P - o['c']; q = q @ o['R'] if o['R'] is not None else q; k0 = np.linalg.norm(q / o['r'], axis=1); k1 = np.linalg.norm(q / o['r'] ** 2, axis=1); return np.where(k0 < 1e-4, -o['r'].min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25

class Noise:  # smooth value noise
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
        if o['cut']: D[i] = -smin(-D[i], d, o['k'])
        else: D[i] = smin(D[i], d, o['k'])
        if mats:
            if not o['cut']: best[i, o['mat']] = np.minimum(best[i, o['mat']], d)
            else:
                best[i] = np.maximum(best[i], -d[:, None])
                if o['mat'] == GRIN: best[i, GRIN] = np.minimum(best[i, GRIN], np.abs(d) + .001)
    if mats:
        w = np.exp(-(best - best.min(1, keepdims=True)) / .0035); w /= w.sum(1, keepdims=True)
    if detail:
        mm = w; f = fbm(P * 14); g = fbm(P * 55, 3)
        D = D + mm[:, SUIT] * (-.0030 * (f - .47) - .0016 * (g - .44)) + mm[:, WHITE] * (-.0012 * (g - .45)) + mm[:, METAL] * (-.0018 * (g - .44)) + mm[:, TRIM] * (-.0010 * (g - .44)); return (D, w, f, g)
    return (D, w) if mats else D

if __name__ == '__main__':
    out = sys.argv[1]; h = .0085; lo, hi = A(-.86, -.03, -.62), A(.86, 2.62, .82); n = np.ceil((hi - lo) / h).astype(int)
    G = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i], dtype=F) for i in range(3)], indexing='ij'), -1).astype(F); V = np.full(tuple(n), .3, F)
    for o in ops:
        m = .06 + o['k']; a = np.maximum(((o['lo'] - m - lo) / h).astype(int), 0); b = np.minimum(((o['hi'] + m - lo) / h).astype(int) + 1, n); s = tuple(slice(a[i], b[i]) for i in range(3)); P = G[s].reshape(-1, 3); d = dist(o, P).reshape(V[s].shape).astype(F); V[s] = -smin(-V[s], d, o['k']) if o['cut'] else smin(V[s], d, o['k'])
    v, f, _, _ = marching_cubes(V, 0, spacing=(h,) * 3); v = v.astype(F) + lo; f = f.astype(np.int32)
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    k, lab = connected_components(sp.coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(v),) * 2), directed=False); cnt = np.bincount(lab); keep = cnt[lab] > 60; f = f[keep[f[:, 0]]]
    print('full', len(v), len(f), 'parts', (cnt > 60).sum())
    target = int(sys.argv[2]) if len(sys.argv) > 2 else 14000; v2, f2 = fast_simplification.simplify(v, f, 1 - target / len(f), agg=3); v2 = v2.astype(F); f2 = f2.astype(np.uint32)
    e1, e2 = v2[f2[:, 1]] - v2[f2[:, 0]], v2[f2[:, 2]] - v2[f2[:, 0]]; fn = np.cross(e1, e2); ce = v2[f2].mean(1); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    if (field(ce + fn * .004) - field(ce - fn * .004)).mean() < 0: f2 = f2[:, ::-1].copy()
    print('low', len(v2), len(f2))
    B = np.full((len(v2), len(BONES)), 9., F)
    for o in ops:
        if not o['cut']: B[:, IDX[o['bone']]] = np.minimum(B[:, IDX[o['bone']]], dist(o, v2))
    par = [IDX[b[1]] if b[1] else -1 for b in BONES]; hop = np.full((len(BONES),) * 2, 9); np.fill_diagonal(hop, 0)
    for i, p in enumerate(par):
        if p >= 0: hop[i, p] = hop[p, i] = 1
    for _ in range(3): hop = np.minimum(hop, (hop[:, :, None] + hop[None]).min(1))
    top = B.argmin(1); W = np.exp(-(B - B.min(1, keepdims=True)) / .022) * (hop[top] <= 2)
    W[:, IDX['jaw']] *= np.where((top == IDX['jaw']), 1, 0); W[top == IDX['jaw']] = np.eye(len(BONES))[IDX['jaw']]
    E = sp.coo_matrix((np.ones(len(f2) * 6), (np.r_[f2[:, 0], f2[:, 1], f2[:, 2], f2[:, 1], f2[:, 2], f2[:, 0]], np.r_[f2[:, 1], f2[:, 2], f2[:, 0], f2[:, 0], f2[:, 1], f2[:, 2]])), shape=(len(v2),) * 2).tocsr(); E.data[:] = 1; E = sp.diags(1 / np.maximum(1, np.asarray(E.sum(1)).ravel())) @ E
    rigid = np.isin(top, [IDX['jaw'], IDX['head']]); W /= W.sum(1, keepdims=True)
    for _ in range(4): S = E @ W; W = np.where(rigid[:, None], W, .5 * W + .5 * S)
    q = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, q, 1); w4 /= w4.sum(1, keepdims=True)
    size = 1024; at = xatlas.Atlas(); at.add_mesh(v2, f2); po = xatlas.PackOptions(); po.resolution = size; po.padding = 3; po.bilinear = True; at.generate(pack_options=po); vm, ft, uv = at[0]; pos = v2[vm]; print('atlas', at.width, at.height, len(vm), 'charts', at.chart_count, 'use', at.utilization)
    uvp = uv * size - .5; T3 = np.full((size, size), -1, np.int32); Pt = np.zeros((size, size, 3), F); tri = uvp[ft]
    for i, t in enumerate(tri):
        x0, y0 = np.floor(t.min(0) - 1).astype(int); x1, y1 = np.ceil(t.max(0) + 1).astype(int); x0, y0 = max(x0, 0), max(y0, 0); X, Y = np.meshgrid(np.arange(x0, min(x1, size - 1) + 1), np.arange(y0, min(y1, size - 1) + 1)); a, b, c = t; den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9: continue
        u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den; vv = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den; ww = 1 - u - vv; ok = (u > -.02) & (vv > -.02) & (ww > -.02); p = pos[ft[i]]
        Pt[Y[ok], X[ok]] = u[ok][:, None] * p[0] + vv[ok][:, None] * p[1] + ww[ok][:, None] * p[2]; T3[Y[ok], X[ok]] = i
    yy, xx = np.where(T3 >= 0); P = Pt[yy, xx]; e = .0016
    def grad(P, e): return np.stack([field(P + A(*(e * (i == 0), e * (i == 1), e * (i == 2))), True, True)[0] - field(P - A(*(e * (i == 0), e * (i == 1), e * (i == 2))), True, True)[0] for i in range(3)], 1)
    for _ in range(2):
        d = field(P); g = np.stack([field(P + a) - field(P - a) for a in (A(.003, 0, 0), A(0, .003, 0), A(0, 0, .003))], 1); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; P = P - np.clip(d, -.012, .012)[:, None] * g
    D, w, fb, gr = field(P, True, True); N = grad(P, e); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    ao = np.ones(len(P), F)
    for s, k in ((.02, .9), (.05, .9), (.11, .8), (.2, .6)): ao *= 1 - k * np.clip((s - field(P + g * s)) / s, 0, 1) * .62
    col = np.zeros((len(P), 3), F); L = lambda a, b, t: A(*a) + (A(*b) - A(*a)) * np.clip(t, 0, 1)[:, None]
    suit = L((.20, .030, .055), (.42, .07, .12), (fb - .35) * 2.2 + (gr - .45))        # deep maroon velvet
    white = L((.60, .60, .66), (.90, .90, .94), (fb - .30) * 2.0); grime = np.clip((n2(P * 9 + 2) - .5) * 2, 0, 1) * .35; white = white * (1 - grime[:, None]) + A(.32, .30, .26) * grime[:, None]
    metal = L((.10, .085, .07), (.42, .40, .40), (fb - .35) * 2.6)                      # dull steel / brass
    lamp = L((.5, .4, .2), (1.0, .85, .55), (gr - .30) * 2.5)                            # the bulbs
    trim = L((.42, .30, .07), (.85, .66, .18), (n2(P * A(60, 12, 60)) - .2) * 1.3)       # gold piping and teeth
    grin = L((.45, .05, .05), (.86, .10, .10), gr)                                       # red paint
    for i, x in enumerate((suit, white, metal, lamp, trim, grin)): col += w[:, i:i + 1] * x
    col *= (.20 + .80 * np.clip(ao, 0, 1) ** 1.15)[:, None]
    # what glows: the eyes brightest, the grin a little, the shirt-front buttons a touch
    glow = w[:, LAMP] * .9; eye = np.zeros(len(P), F)
    for s in (1, -1): eye = np.maximum(eye, (np.linalg.norm(P - A(s * .062, 1.975, .515), axis=1) < .030).astype(F) * np.clip(w[:, LAMP] * 2, 0, 1))
    glow = np.maximum(np.clip(glow + w[:, GRIN] * .10, 0, 1), eye)
    def image(x):
        a = np.zeros((size, size) + x.shape[1:], F); a[yy, xx] = x; m = np.zeros((size, size), bool); m[yy, xx] = True
        from scipy.ndimage import distance_transform_edt
        ii = distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(ii)]
    enc = lambda im, q, **o: (lambda b: (im.save(b, 'WEBP', quality=q, method=6, **o), 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode())[1])(io.BytesIO())
    srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 1e-6, 1) ** (1 / 2.4) - .055)
    ci = Image.fromarray((np.clip(srgb(image(col)), 0, 1) * 255).astype(np.uint8)); ni = Image.fromarray((np.clip(image(N) * .5 + .5, 0, 1) * 255).astype(np.uint8)); gi = Image.fromarray((np.clip(image(glow), 0, 1) * 255).astype(np.uint8)).resize((size // 2,) * 2, Image.BOX).convert('RGB')
    nv = len(pos); allp = pos; alluv = uv.astype(F); alln = np.zeros((nv, 3)); src = vm; idx = ft.ravel().astype(np.uint16); assert len(allp) < 65536
    lo2, hi2 = allp.min(0), allp.max(0); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); pq = np.round((allp - lo2) / (hi2 - lo2) * 65535).astype(np.uint16); wq = np.round(w4[src] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    data = dict(bones=[[b[0], par[i], *[round(float(x), 4) for x in b[2]]] for i, b in enumerate(BONES)], lo=[float(x) for x in lo2], hi=[float(x) for x in hi2], n=len(allp), pos=b64(pq), uv=b64(np.round((alluv + 1) / 3 * 65535).astype(np.uint16)), nor=b64(np.round(alln * 127).astype(np.int8)), bone=b64(q[src].astype(np.uint8)), weight=b64(wq.astype(np.uint8)), idx=b64(idx), color=enc(ci, 82), normal=enc(ni, 84), glow=enc(gi, 80))
    s = '// Generated by source/make-carnival.py. Do not edit.\nexport default ' + json.dumps(data) + ';\n'; open(out, 'w').write(s); print('bytes', len(s), 'tris', len(idx) // 3)
