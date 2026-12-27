# Makes the sounds of the abilities from tones and noise, without any recordings: the pistol (shot1, shot2, reload1), Endless Night (void1) and the bonk stick (bonk1, bonk2).
# python3 source/make-ability-sounds.py sounds      needs numpy and ffmpeg
import subprocess, sys
import numpy as np

SR, out = 32000, sys.argv[1] if len(sys.argv) > 1 else 'sounds'
rng = np.random.default_rng(7)

def band(x, lo, hi, soft=.35):  # keeps what lies between two pitches
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6
    return np.fft.irfft(np.fft.rfft(x) / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft)), len(x))

def save(name, x, peak=.85):
    x = x / np.abs(x).max() * peak
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', f'{out}/{name}.mp3'], input=x.astype('<f4').tobytes(), check=True)

def clock(sec): return np.arange(int(sec * SR)) / SR
def noise(t): return rng.standard_normal(len(t))

def shot(sec, low):  # a short crack, a round thump under it, and the slide
    t = clock(sec); thump = np.sin(2 * np.pi * (low * t + 1.6 * (1 - np.exp(-t * 38)))) * np.exp(-t * 20)
    x = np.tanh(2.2 * band(noise(t), 300, 5200) * np.exp(-t * 42) + 1.6 * thump) + .22 * band(noise(t), 200, 1500) * np.exp(-t * 11)
    for at, k in [(.075, .16), (.12, .12)]: x += k * band(noise(t), 1800, 6000) * np.exp(-np.abs(t - at) * 260)
    return x * np.clip(t / .001, 0, 1) * np.clip((sec - t) / .08, 0, 1)

def reload():  # the magazine drops out, a new one goes in, and the slide snaps shut
    t = clock(1.3); x = np.zeros(len(t))
    for at, k, lo, hi, fast in [(.1, .5, 900, 3500, 90), (.62, .8, 500, 2600, 70), (.66, .5, 1500, 5000, 120), (1.08, .7, 1400, 5500, 80), (1.13, 1, 700, 4200, 65)]:
        d = np.clip(t - at, 0, None); x += k * band(noise(t), lo, hi) * np.exp(-d * fast) * (t >= at)
    return x

def void(sec):  # the air is sucked in, everything goes quiet, and a deep choir hangs over a bell far away
    t = clock(sec); pull = np.clip(t / 1.3, 0, 1) ** 2.2 * np.clip((1.65 - t) / .3, 0, 1); x = 1.1 * band(noise(t), 150, 1400) * pull
    x += .9 * np.sin(2 * np.pi * (120 * t - 22 * t ** 2)) * np.clip(t / .4, 0, 1) * np.clip((1.7 - t) / .4, 0, 1)
    here = np.clip((t - 1.5) / 1.2, 0, 1) * np.clip((sec - .2 - t) / 1.4, 0, 1)
    for f, k in [(41.2, 1), (61.7, .8), (82.4, .7), (123.5, .4), (185, .2), (247, .14)]:
        for off in (-.21, .17): x += .3 * k * np.sin(2 * np.pi * (f + off * f / 60) * t + 6 * rng.random()) * (1 + .25 * np.sin(2 * np.pi * .13 * t + f)) * here
    x += .10 * band(noise(t), 300, 900) * here * (.6 + .4 * np.sin(2 * np.pi * .21 * t))
    for at, f in [(1.7, 494), (3.1, 740), (4.7, 587), (6.3, 988)]:
        d = np.clip(t - at, 0, None); x += sum(.13 / (i + 1) * np.sin(2 * np.pi * f * r * d) * np.exp(-d * (1 + .7 * i)) for i, r in enumerate([1, 2.01, 2.76])) * np.clip(d / .03, 0, 1)
    return x * np.clip((sec - t) / .3, 0, 1)

def bonk(f):  # a hollow piece of wood on a hard head
    t = clock(.45); fall = f * (1 + .35 * np.exp(-t * 45)); ph = 2 * np.pi * np.cumsum(fall) / SR
    return (np.sin(ph) * np.exp(-t * 15) + .55 * np.sin(2.31 * ph) * np.exp(-t * 28) + .3 * np.sin(4.17 * ph) * np.exp(-t * 55) + .5 * band(noise(t), 500, 3500) * np.exp(-t * 150)) * np.clip((.45 - t) / .1, 0, 1)

def beam(sec):  # light is drawn in with a rising hum, and at one second it goes off as a long roar
    t = clock(sec); inn = np.clip(t / .9, 0, 1) ** 1.5 * np.clip((1.05 - t) / .1, 0, 1); ph = 2 * np.pi * np.cumsum(110 + 330 * np.clip(t, 0, 1) ** 2) / SR
    x = .5 * inn * (np.sin(ph) + .5 * np.sin(2.01 * ph) + .25 * np.sin(3.02 * ph)) + .35 * inn * band(noise(t), 700, 4500)
    d = np.clip(t - 1, 0, None); on = (t >= 1) * np.clip(d / .03, 0, 1) * np.clip((2.55 - t) / .35, 0, 1)
    return x + on * (np.tanh(2 * band(noise(t), 70, 1500)) * (.8 + .2 * np.sin(2 * np.pi * 17 * t)) + .7 * np.sin(2 * np.pi * (62 * t + .4 * np.sin(2 * np.pi * 6 * t))) + .25 * np.sin(2 * np.pi * 440 * t + 2 * np.sin(2 * np.pi * 31 * t)))

def thunder(sec):  # sparks gather, a sharp crack, and a rumble that rolls away
    t = clock(sec); d = np.clip(t - .22, 0, None); x = .25 * band(noise(t), 2500, 9000) * (rng.random(len(t)) > .93) * (t < .22) * (t / .22)
    return (x + (t >= .22) * (1.3 * band(noise(t), 500, 8000) * np.exp(-d * 32) + 1.1 * band(noise(t), 40, 260) * np.exp(-d * 3.6) * (1 + .5 * np.sin(2 * np.pi * 5 * t)) + .5 * band(noise(t), 200, 1500) * np.exp(-d * 9))) * np.clip((sec - t) / .3, 0, 1)

def ice(sec):  # it creaks, and then many small crystals ring as they shoot up
    t = clock(sec); x = .3 * band(noise(t), 1500, 7000) * np.clip(t / .3, 0, 1) * np.exp(-np.clip(t - .4, 0, None) * 2.6)
    for i in range(34):
        at, f = .25 + 1.05 * i / 34 + .03 * rng.random(), 1500 + 3800 * rng.random(); d = np.clip(t - at, 0, None); x += (t >= at) * (.17 * np.sin(2 * np.pi * f * d) * np.exp(-d * 26) + .12 * np.sin(2 * np.pi * f * 1.51 * d) * np.exp(-d * 40))
    return x * np.clip((sec - t) / .2, 0, 1)

def shatter(sec):  # a block of ice breaks, and the pieces fall
    t = clock(sec); x = 1.1 * band(noise(t), 900, 7500) * np.exp(-t * 26) + .5 * np.sin(2 * np.pi * 170 * t) * np.exp(-t * 24)
    for i in range(26):
        at, f = .02 + .7 * rng.random() ** 1.5, 2200 + 4200 * rng.random(); d = np.clip(t - at, 0, None); x += (t >= at) * .16 * np.sin(2 * np.pi * f * d) * np.exp(-d * 34)
    return x * np.clip((sec - t) / .1, 0, 1)

def poof(sec, f):  # a soft puff of smoke with a small pop in it
    t = clock(sec); return (band(noise(t), 180, 1800) * np.clip(t / .012, 0, 1) * np.exp(-t * 9) + .8 * np.sin(2 * np.pi * (f * t + 2.2 * (1 - np.exp(-t * 30)))) * np.exp(-t * 24)) * np.clip((sec - t) / .1, 0, 1)

def pop(f):  # a cork, for a stitch or a head of a plush toy
    t = clock(.22); ph = 2 * np.pi * np.cumsum(f * (1 + 1.6 * np.clip(t / .05, 0, 1))) / SR
    return (np.sin(ph) * np.exp(-t * 34) + .35 * band(noise(t), 600, 4000) * np.exp(-t * 120)) * np.clip((.22 - t) / .05, 0, 1)

def tear(sec):  # thread by thread, until a seam gives way
    t = clock(sec); x = band(noise(t), 900, 6000) * (.25 + .75 * (np.sin(2 * np.pi * (28 * t + 40 * t ** 2)) > .1)) * np.clip(t / .02, 0, 1)
    return x * np.clip((sec - t) / .06, 0, 1) * (.4 + .6 * t / sec)

def call(sec):  # someone whistles for a bird: a note that swoops up, and a longer one that falls
    t = clock(sec); f = np.interp(t, [0, .07, .26, .30, .44, .56, .80, .95], [1350, 1500, 2350, 2400, 1900, 2250, 1650, 1450]); ph = 2 * np.pi * np.cumsum(f * (1 + .006 * np.sin(2 * np.pi * 6 * t))) / SR
    loud = np.interp(t, [0, .03, .22, .29, .40, .45, .72, .95], [0, .9, 1, 0, 0, 1, .8, 0]); return (np.sin(ph) + .05 * np.sin(2 * ph) + .16 * band(noise(t), 1300, 3600)) * loud

def quake(sec):  # something huge starts to vibrate: a deep, beating rumble that swells, with stones that rattle on it
    t = clock(sec); swell = np.clip(t / .75, 0, 1) ** 1.6 * np.clip((sec - t) / .45, 0, 1); beat = .62 + .38 * np.sin(2 * np.pi * (15 * t + 6 * t ** 2))
    low = np.sin(2 * np.pi * (44 * t + 9 * t ** 2)) + .6 * np.sin(2 * np.pi * (88 * t + 18 * t ** 2) + 1.3 * np.sin(2 * np.pi * 31 * t)); return (.8 * low + 1.5 * band(noise(t), 45, 240) + .3 * band(noise(t), 900, 3600) * (rng.random(len(t)) > .9)) * swell * beat

def crack(sec):  # the air breaks like a window: one hard snap, a boom under it, and the pieces that ring as they fall
    t = clock(sec); x = 1.5 * band(noise(t), 700, 11000) * np.exp(-t * 34) + 1.5 * np.sin(2 * np.pi * (38 * t + 3.4 * (1 - np.exp(-t * 11)))) * np.exp(-t * 2.6) + 1.1 * band(noise(t), 35, 210) * np.exp(-t * 2.4)
    for at in (.045, .08, .13, .2): d = np.clip(t - at, 0, None); x += (t >= at) * .6 * band(noise(t), 1300, 9000) * np.exp(-d * 70)  # it runs on
    for i in range(46): at, f = .42 + .95 * rng.random() ** 1.4, 1900 + 5200 * rng.random(); d = np.clip(t - at, 0, None); x += (t >= at) * .085 * (np.sin(2 * np.pi * f * d) + .5 * np.sin(2 * np.pi * f * 2.32 * d)) * np.exp(-d * 24)
    return np.tanh(1.3 * x) * np.clip((sec - t) / .4, 0, 1)

save('call1', call(1.0), .6)
save('beam1', beam(2.6)); save('thunder1', thunder(1.7)); save('ice1', ice(1.7), .7); save('shatter1', shatter(1)); save('poof1', poof(.6, 150)); save('poof2', poof(.65, 125))
save('shot1', shot(.5, 95)); save('shot2', shot(.55, 82)); save('reload1', reload(), .5); save('void1', void(9.8), .8); save('bonk1', bonk(330)); save('bonk2', bonk(395))
save('pop1', pop(260)); save('pop2', pop(330)); save('tear1', tear(.34)); save('tear2', tear(.42))
save('quake1', quake(1.9), .8); save('crack1', crack(2.6), .9)

def jet(sec, extra=.4):  # a jet engine: a deep roar, hot air that rushes, and a thin whine on top. The noise is folded over its own end, so the loop has no seam
    n, x = int(sec * SR), int(1.0 * SR); t = clock(sec + 1.0); air = 1.3 * band(noise(t), 50, 320) + .75 * band(noise(t), 300, 1500) + .22 * band(noise(t), 2200, 7000); k = np.linspace(0, 1, x) ** .5
    loop = air[:n].copy(); loop[:x] = air[:x] * k + air[n:n + x] * k[::-1]; c = clock(sec); w = lambda f: np.sin(2 * np.pi * round(f * sec) / sec * c)
    loop = loop / np.abs(loop).max() + .035 * w(1480) + .02 * w(2220) * (1 + .3 * w(3)) + .09 * w(74); return np.concatenate([loop, loop[:int(extra * SR)]])

def boom(sec):  # the boost: a double bang like a plane that breaks the sound barrier, and a roar that rolls away
    t = clock(sec); x = 0
    for at, k in ((.0, 1), (.11, .8)): d = np.clip(t - at, 0, None); x = x + (t >= at) * k * (1.5 * np.sin(2 * np.pi * (36 * d + 3 * (1 - np.exp(-d * 16)))) * np.exp(-d * 6) + .9 * band(noise(t), 120, 3500) * np.exp(-d * 26))
    return np.tanh(1.4 * (x + .8 * band(noise(t), 60, 700) * np.clip(t / .1, 0, 1) * np.exp(-t * 1.9))) * np.clip((sec - t) / .5, 0, 1)

save('jet1', jet(6), .7); save('boom1', boom(2.4), .9)
