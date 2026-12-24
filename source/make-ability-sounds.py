# Makes the sounds of three abilities from tones and noise, without any recordings: the pistol (shot1, shot2, reload1), Endless Night (void1) and the bonk stick (bonk1, bonk2), and for sandbox mode a pop, a tear and a splat.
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

def pop(f):  # a cork
    t = clock(.22); ph = 2 * np.pi * np.cumsum(f * (1 + 1.6 * np.clip(t / .05, 0, 1))) / SR
    return (np.sin(ph) * np.exp(-t * 34) + .35 * band(noise(t), 600, 4000) * np.exp(-t * 120)) * np.clip((.22 - t) / .05, 0, 1)

def tear(sec):  # thread by thread, until a seam gives way
    t = clock(sec); x = band(noise(t), 900, 6000) * (.25 + .75 * (np.sin(2 * np.pi * (28 * t + 40 * t ** 2)) > .1)) * np.clip(t / .02, 0, 1)
    return x * np.clip((sec - t) / .06, 0, 1) * (.4 + .6 * t / sec)

def splat(f):  # something wet and heavy hits the floor
    t = clock(.5); x = 1.2 * band(noise(t), 180, 1500) * np.exp(-t * 17) + np.sin(2 * np.pi * np.cumsum(f * np.exp(-t * 9)) / SR) * np.exp(-t * 16)
    for at in (.07, .12, .19, .27): x += .3 * band(noise(t), 700, 3200) * np.exp(-np.clip(t - at, 0, None) * 70) * (t >= at)
    return x * np.clip((.5 - t) / .1, 0, 1)

save('shot1', shot(.5, 95)); save('shot2', shot(.55, 82)); save('reload1', reload(), .5); save('void1', void(9.8), .8); save('bonk1', bonk(330)); save('bonk2', bonk(395))
save('pop1', pop(260)); save('pop2', pop(330)); save('tear1', tear(.34)); save('tear2', tear(.42)); save('splat1', splat(170)); save('splat2', splat(130))
