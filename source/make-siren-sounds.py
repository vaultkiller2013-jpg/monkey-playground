# Makes the sounds of Level 3 from tones and noise, without any recordings: Mayday's wail (wail1, wail2), the broken loudspeaker he breathes through (crackle1-3) and the truck (truck1, a loop).
# python3 source/make-siren-sounds.py sounds      needs numpy and ffmpeg
import subprocess, sys
import numpy as np

SR, out = 32000, sys.argv[1] if len(sys.argv) > 1 else 'sounds'
rng = np.random.default_rng(3)

def band(x, lo, hi, soft=.35):  # keeps what lies between two pitches
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6
    g = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))

def tone(pitch, shape):  # a buzzing tone whose pitch follows a curve; shape: how loud each overtone is
    ph = 2 * np.pi * np.cumsum(pitch) / SR
    return sum(a * np.sin(ph * (i + 1) + i) for i, a in enumerate(shape))

def save(name, x, peak=.85):
    x = x / np.abs(x).max() * peak
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', f'{out}/{name}.mp3'], input=x.astype('<f4').tobytes(), check=True)

def wail(sec, top, wobble):  # an old storm siren that winds up, hangs there and dies, with a throat inside it
    t = np.arange(int(sec * SR)) / SR; u = t / sec
    up = 1 - np.exp(-t * 2.2); fall = np.clip((u - .62) / .38, 0, 1) ** 1.5
    p = (95 + (top - 95) * up) * (1 - .62 * fall) * (1 + wobble * np.sin(2 * np.pi * 5.1 * t) * np.clip(u * 2, 0, 1))
    horn = tone(p, [1, .75, .6, .42, .36, .22, .18, .1]) + .8 * tone(p * 1.193, [1, .6, .5, .3, .24, .12])
    throat = tone(p * .25 * (1 + .03 * band(rng.standard_normal(len(t)), 1, 14) * 6), [1, .9, .8, .7, .6, .5, .4, .3]) * (.6 + .4 * np.sin(2 * np.pi * 23 * t))
    air = band(rng.standard_normal(len(t)), 500, 2600) * (.3 + .7 * fall)
    x = band(np.tanh((horn + .9 * throat) * 1.1), 240, 3000) + .25 * air
    return x * np.clip(t / .12, 0, 1) * np.clip((sec - t) / .7, 0, 1) ** 1.4

def crackle(sec, voice):  # static, and somebody's voice that is almost a word
    t = np.arange(int(sec * SR)) / SR; n = rng.standard_normal(len(t)); gate = np.clip(band(rng.standard_normal(len(t)), .5, 9) * 40 + .4, 0, 1)
    pops = np.zeros(len(t)); pops[rng.integers(0, len(t), int(sec * 26))] = rng.uniform(-9, 9, int(sec * 26))
    talk = tone(voice * (1 + .16 * np.sin(2 * np.pi * 2.3 * t) + .08 * np.sin(2 * np.pi * 6.1 * t)), [1] * 14)
    word = band(talk, 420, 900) * (.5 + .5 * np.sin(2 * np.pi * 3.7 * t)) + .8 * band(talk, 1300, 2100) * (.5 + .5 * np.sin(2 * np.pi * 2.9 * t + 1))
    x = band(np.tanh(.35 * n * gate + pops + .55 * word * gate), 420, 3200)
    return x * np.clip(t / .03, 0, 1) * np.clip((sec - t) / .15, 0, 1)

def truck(sec, extra=.4):  # an old engine. Everything in it fits the length exactly, so the loop has no seam
    n = int(sec * SR); t = np.arange(n) / SR; lit = lambda f: round(f * sec) / sec
    x = sum(a * np.sin(2 * np.pi * lit(f) * t + i * 1.7) for i, (f, a) in enumerate([(27, .9), (54, 1), (81, .55), (108, .5), (135, .28), (162, .25), (216, .16), (270, .1), (351, .06)]))
    x = np.tanh(x * (1 + .25 * np.sin(2 * np.pi * lit(6.75) * t))) + .55 * band(rng.standard_normal(n), 60, 420) + .10 * band(rng.standard_normal(n), 900, 2600) * (.6 + .4 * np.sin(2 * np.pi * lit(13.5) * t))
    return np.concatenate([x, x[:int(extra * SR)]])

save('wail1', wail(4.4, 330, .012)); save('wail2', wail(3.6, 392, .02))
for i, (s, v) in enumerate([(1.3, 92), (1.0, 118), (1.6, 80)]): save(f'crackle{i + 1}', crackle(s, v), .6)
save('truck1', truck(6), .7)
