# Makes the two Christmas sounds that are not recordings: steps in fresh snow and a shake of sleigh bells.
# Run it from the game's folder:  python3 source/make-christmas-sounds.py   (needs numpy and ffmpeg)
import subprocess
import numpy as np

SR = 32000
rng = np.random.default_rng(25)


def save(name, x, peak):
    x = np.tanh(x / np.abs(x).max() * 1.2)
    x = (x / np.abs(x).max() * peak * 32767).astype('<i2')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', f'sounds/{name}.mp3'], input=x.tobytes(), check=True)


def band(x, lo, hi):
    f = np.fft.rfft(x)
    q = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(f / (1 + (lo / np.maximum(q, 1)) ** 4) / (1 + (q / hi) ** 4), len(x))


# Snow: many tiny grains breaking, thick at first and then dying away, over a soft thump
for i in range(4):
    n = int(SR * (.30 + .05 * i % .1))
    t = np.arange(n) / SR
    x = np.zeros(n)
    long = rng.uniform(.13, .19)
    for _ in range(420):
        at = int(min(n - 200, max(0, rng.beta(1.6, 3.2) * long * 1.6 * SR)))
        size = int(rng.uniform(25, 150))
        x[at:at + size] += rng.standard_normal(size) * np.hanning(size) * rng.exponential(1) * np.exp(-at / SR / long)
    press = rng.standard_normal(n) * np.sin(np.pi * np.clip(t / long, 0, 1)) ** 1.5
    thump = np.sin(2 * np.pi * rng.uniform(85, 110) * t) * np.exp(-t * 38) * (1 - np.exp(-t * 400))
    y = band(x, 900, 5200) * 1.0 + band(press, 350, 1500) * .5
    y = y / np.abs(y).max() + thump * .5
    y[-600:] *= np.linspace(1, 0, 600)
    save(f'snow{i + 1}', y, .8)

# Sleigh bells: a strap of little bells, shaken in time
for i, beats in enumerate([5, 7]):
    n = int(SR * (beats * .23 + .7))
    x = np.zeros(n)
    bells = [(rng.uniform(2600, 5200), rng.uniform(0, 6.28)) for _ in range(16)]
    for b in range(beats):
        for j, (f, ph) in enumerate(bells):
            for bounce in range(3):
                at = int(SR * (.02 + b * .23 + rng.uniform(0, .035) + bounce * rng.uniform(.03, .06)))
                m = min(n - at, int(SR * .45))
                t = np.arange(m) / SR
                a = rng.uniform(.4, 1) * (1 if b % 2 == 0 else .6) * .55 ** bounce
                x[at:at + m] += a * np.exp(-t * rng.uniform(13, 20)) * (np.sin(2 * np.pi * f * t + ph) + .5 * np.sin(2 * np.pi * f * 1.52 * t) + .3 * np.sin(2 * np.pi * f * 2.21 * t)) * (1 - np.exp(-t * 3000))
    x[-3000:] *= np.linspace(1, 0, 3000)
    save(f'sleigh{i + 1}', x, .7)
