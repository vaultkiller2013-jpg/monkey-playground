#!/usr/bin/env python3
"""Draws textures/surfaces.webp: sixteen grey surfaces in one picture, four by four, which materials.js puts on everything that has no picture of its own.
python3 source/make-surfaces.py textures/surfaces.webp   (needs numpy, scipy and pillow, takes a few seconds)
Every tile repeats without seams. Middle grey leaves a color as it is, darker and lighter change it. Grain runs from left to right. The light comes from above."""
import sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image

S = 512
rng = np.random.default_rng(1964)
Y, X = np.mgrid[0:S, 0:S].astype(np.float32)


def blur(a, sy, sx=None):
    return nd.gaussian_filter(a, (sy, sy if sx is None else sx), mode='wrap')


def noise(sy, sx=None):
    a = blur(rng.standard_normal((S, S)).astype(np.float32), sy, sx)
    return (a - a.mean()) / a.std()


def clouds(big=64, steps=5, fall=.6):
    out, k = 0, 1
    for i in range(steps):
        out = out + noise(big / 2 ** i) * k
        k *= fall
    return out / out.std()


def cells(n, jitter=1.0):
    """How far every dot is from the nearest and the second nearest of n x n points, and which one is nearest."""
    c = S / n
    gx, gy = np.meshgrid(np.arange(n), np.arange(n))
    px = (gx + .5 + (rng.random((n, n)) - .5) * jitter) * c
    py = (gy + .5 + (rng.random((n, n)) - .5) * jitter) * c
    pts = np.stack([px.ravel(), py.ravel()], 1)
    ids = np.arange(n * n)
    allp = np.concatenate([pts + [i * S, j * S] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    from scipy.spatial import cKDTree
    d, k = cKDTree(allp).query(np.stack([X.ravel(), Y.ravel()], 1), k=2)
    return d[:, 0].reshape(S, S) / c, d[:, 1].reshape(S, S) / c, np.tile(ids, 9)[k[:, 0]].reshape(S, S)


def relief(h, k=1.0):
    """Light from above on a height."""
    dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    dx = np.roll(h, -1, 1) - np.roll(h, 1, 1)
    return k * (dy + .35 * dx)


def strokes(n, length, width, angle, spread, lo=-1, hi=1):
    """Short lines, each drawn over the ones before it. Drawn four times as large would be smoother, but this is seen from a metre away."""
    from PIL import ImageDraw
    k = 2
    im = Image.new('F', (S * k, S * k), 0)
    d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y, a = rng.random() * S, rng.random() * S, angle + (rng.random() - .5) * spread
        l, w, v = rng.uniform(*length), rng.uniform(*width), rng.uniform(lo, hi)
        dx, dy = np.cos(a) * l / 2, np.sin(a) * l / 2
        for i in (-S, 0, S):
            for j in (-S, 0, S):
                if -l < x + i < S + l and -l < y + j < S + l:
                    d.line([((x + i - dx) * k, (y + j - dy) * k), ((x + i + dx) * k, (y + j + dy) * k)], fill=v, width=max(1, round(w * k)))
    a = np.asarray(im)
    return a.reshape(S, k, S, k).mean((1, 3))


def finish(a, contrast):
    a = (a - a.mean()) / a.std()
    a = np.tanh(a * .6) / .6          # no speck may be so bright or dark that it jumps out
    return np.clip(.5 + a * contrast, .02, .98)


def soil():
    d1, d2, i = cells(46)
    peb = np.clip(.55 - d1, 0, 1) * (rng.random(46 * 46)[i] > .72)
    h = clouds(40, 6, .7) * .9 + blur(peb, .8) * 7
    return finish(h + relief(h, 1.2), .13)


def wood():
    bend = noise(26, 120) * 9
    rings = np.sin((Y + bend + noise(60, 160) * 14) / S * 2 * np.pi * 9)
    fine = noise(.8, 40) * .8 + noise(1.6, 90) * .7
    yy = np.arange(S)[:, None]
    knots = np.zeros((S, S), np.float32)
    for x, y, r in ((120, 150, 15), (390, 372, 11)):
        dx, dy = (X - x + S / 2) % S - S / 2, (Y - y + S / 2) % S - S / 2
        q = np.hypot(dx * .55, dy)
        knots += np.exp(-(q / r) ** 2) * -3 + np.exp(-(q / (r * 2.6)) ** 2) * np.sin(q * .9) * .9
    pores = np.minimum(noise(.6, 9), -1.5) + 1.5
    h = rings * .55 + fine + knots + pores * 1.4
    return finish(h + relief(blur(h, .6), .9), .125)


def paint():
    peel = noise(2.2) * .22
    streak = noise(60, 5) * .35
    chips = clouds(16, 5, .72)
    edge = chips > 2.05
    bare = blur(edge.astype(np.float32), .7)
    scr = strokes(90, (30, 170), (.5, 1.1), 0, 6.28, -1, 1.4)
    h = peel + streak + clouds(90, 3) * .42 + scr * .5 - bare * 3.2
    return finish(h + relief(-bare, 2.4) + relief(peel, 1.2), .062)


def steel():
    h = noise(.55, 60) * .8 + noise(1.3, 150) * .5 + clouds(80, 3) * .5
    scr = strokes(70, (20, 140), (.5, 1), 0, 1.2, -1.2, 1.6)
    return finish(h + scr * .7, .075)


def cloth():
    n = 64
    u, w = X / S * n, Y / S * n
    over = ((np.floor(u) + np.floor(w)) % 2) == 0
    a = np.abs(np.sin(np.pi * u))
    b = np.abs(np.sin(np.pi * w))
    h = np.where(over, b ** .6 * (.75 + .25 * a), a ** .6 * (.75 + .25 * b) - .16)
    thread = rng.standard_normal(n)[np.floor(w).astype(int)] * .10 + rng.standard_normal(n)[np.floor(u).astype(int)] * .10
    folds = noise(70, 20) * .16 + clouds(90, 3) * .12
    return finish(h * 1.1 + thread + np.where(over, .06, 0) + folds, .092)


def plaster():
    h = clouds(24, 6, .72)
    pits = blur((rng.random((S, S)) > .9985).astype(np.float32), 1.3) * 9
    d1, d2, _ = cells(3)
    ridge = d2 - d1 + noise(7) * .018 + noise(20) * .03
    crack = np.exp(-(ridge / .007) ** 2) * (noise(40) > .35)
    return finish(h * .8 + relief(h, 1.1) - pits - blur(crack, .6) * 3.4 + clouds(110, 2) * .5, .085)


def plastic():
    skin = blur(rng.standard_normal((S, S)).astype(np.float32), 1.5)
    skin /= skin.std()
    scuff = strokes(60, (12, 70), (.5, 1), 0, 6.28, -.4, 1.2)
    return finish(relief(skin, .55) + clouds(100, 3) * .5 + scuff * .7, .034)


def stone():
    d1, d2, i = cells(7)
    face = rng.standard_normal(49)[i] * .45
    ridge = d2 - d1 + noise(6) * .03 + noise(16) * .05
    crack = np.exp(-(ridge / .022) ** 2)
    h = clouds(38, 7, .74) + face - crack * 1.6
    return finish(h + relief(blur(h, .7), 1.5), .135)


def bark():
    # grain from left to right: long plates with deep, dark furrows between them
    warp = noise(18, 46) * 7
    n = 13
    v = (Y + warp) / S * n
    k = np.floor(v).astype(int) % n
    shift = rng.random(n)[k] * S
    seg = np.sin(2 * np.pi * ((X + shift) / S * 3) + noise(10) * .8)
    t = np.abs((v % 1) - .5) * 2
    furrow = np.clip((t - .62) * 3.4, 0, 1) + np.clip(seg - .90, 0, 1) * 7 * (t < .9)
    furrow = blur(np.clip(furrow, 0, 1), 1.1)
    h = -furrow * 2.6 + rng.standard_normal(n)[k] * .25 + noise(.9, 12) * .42 + clouds(12, 4) * .38
    return finish(h + relief(blur(h, .8), 1.3), .17)


def leaf():
    a = strokes(5200, (16, 34), (1.6, 3.2), 1.571, 2.1, -1, 1)
    h = a + clouds(44, 3) * .35
    return finish(h + relief(a, .7), .155)


def road():
    d1, d2, i = cells(84)
    tone = rng.standard_normal(84 * 84)[i]
    grit = np.where(d1 < .42, tone * .9 + (.42 - d1) * 2.2, -.9)
    d3, d4, _ = cells(3)
    crack = np.exp(-((d4 - d3 + noise(8) * .02) / .006) ** 2) * (noise(50) > .1)
    return finish(blur(grit, .5) + clouds(90, 4) * .55 - blur(crack, .7) * 4, .11)


def wrap():
    # gift paper: little stars and dots, printed in rows
    n = 6
    c = S / n
    a = np.zeros((S, S), np.float32)
    row = np.floor(Y / c)
    u = ((X + (row % 2) * c / 2) % c) / c - .5
    w = (Y % c) / c - .5
    th, r = np.arctan2(u, -w), np.hypot(u, w)
    star = r < .20 * (.72 + .28 * np.cos(5 * th))
    dots = np.hypot(np.abs(u) - .5, w) < .065
    a[star] = 1.4
    a[dots] = 1
    creases = strokes(16, (60, 260), (.6, 1.2), 0, 6.28, -1, 1)
    return finish(blur(a, .6) + noise(70) * .13 + creases * .22, .085)


def litter():
    a = strokes(2600, (9, 24), (.8, 1.7), 0, 6.28, -.8, 1)
    d1, d2, i = cells(30)
    bits = (d1 < .26) * (rng.random(900)[i] > .55) * rng.standard_normal(900)[i]
    h = a * .8 + bits * .7 + clouds(30, 5, .7) * .75
    return finish(h + relief(blur(h, .6), .7), .14)


def snow():
    drift = np.sin((Y + noise(30, 60) * 20) / S * 2 * np.pi * 7) * .5
    h = drift + clouds(34, 5, .55) * .6
    grain = noise(.8) * .22
    return finish(relief(blur(h, 2), 9) + grain + clouds(70, 3) * .35, .055)


def knit():
    n = 26
    c = S / n
    u = (X / c) % 1
    side = np.where(u < .5, 1, -1)
    q = np.abs(u - .5) * 2
    v = ((Y / S * n * 1.0) + side * 0 + q * .85) % 1
    h = np.sin(np.pi * v) ** .7 * np.sin(np.pi * np.clip(q, .02, .98)) ** .5
    strands = np.sin((v * 5 + q * 2) * 2 * np.pi) * .07
    return finish(h + strands + noise(1.1) * .05 + clouds(90, 2) * .06, .13)


def straw():
    a = strokes(3400, (60, 190), (1.4, 3), 0, .34, -1, 1)
    return finish(a + relief(a, .5) + clouds(60, 3) * .2, .14)


TILES = [soil, wood, paint, steel, cloth, plaster, plastic, stone, bark, leaf, road, wrap, litter, snow, knit, straw]
sheet = np.zeros((S * 4, S * 4), np.uint8)
for n, f in enumerate(TILES):
    sheet[n // 4 * S:n // 4 * S + S, n % 4 * S:n % 4 * S + S] = np.round(f() * 255)
Image.fromarray(sheet).convert('RGB').save(sys.argv[1], quality=82, method=5)
