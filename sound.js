// Everything you hear outside the computer's own beeps: the background noise of each area, and the sounds of moving.
// Every sound is worked out here in code, nothing is sampled. sound.update() watches the game and plays what fits.
import { F, DOOR, inFacility } from './facility-plan.js';
import { inSector, ROOMS, STEAM } from './sector-plan.js';
import { ground, offPath, riverZ, byRiver, WATER as RIVER } from './world.js';
import { loudness } from './os.js';

const SR = 32000, TAU = Math.PI * 2, { sin, cos, exp, random, min, max, hypot, floor } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), smooth = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, R = (a, b) => a + (b - a) * random(), pick = a => a[floor(random() * a.length)];

// ---- making sounds
const noise = () => random() * 2 - 1;
function filter(type, f, q = .7) { // low, high or band pass
  const w = TAU * f / SR, c = cos(w), al = sin(w) / (2 * q), a0 = 1 + al, b0 = type === 'low' ? (1 - c) / 2 : type === 'high' ? (1 + c) / 2 : al, b1 = type === 'low' ? 1 - c : type === 'high' ? -1 - c : 0, b2 = type === 'band' ? -al : b0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
const wrap = chans => { const b = new AudioBuffer({ length: chans[0].length, numberOfChannels: chans.length, sampleRate: SR }); chans.forEach((d, i) => b.copyToChannel(d, i)); return b; };
const level = (d, to) => { let m = 1e-9; for (const x of d) m = max(m, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] *= to / m; return d; };
// One sound: make() returns a function from seconds to a sample. The end fades, so nothing clicks.
const shot = (sec, make) => { const n = floor(sec * SR), d = new Float32Array(n), f = make(); for (let i = 0; i < n; i++) d[i] = f(i / SR) * min(1, (n - i) / 400); return wrap([level(d, .9)]); };
// A loop: the end is blended into the start. Steady hums must be whole numbers of Hz to stay seamless.
const loop = (sec, make, chans = 1) => wrap(Array.from({ length: chans }, (_, c) => { const n = sec * SR, m = SR / 2, f = make(c), d = new Float32Array(n), tail = new Float32Array(m); for (let i = 0; i < n; i++) d[i] = f(i / SR); for (let i = 0; i < m; i++) tail[i] = f((n + i) / SR); for (let i = 0; i < m; i++) d[i] = d[i] * i / m + tail[i] * (1 - i / m); return level(d, .9); }));
const ring = (modes, t) => { let s = 0; for (const [f, a, d] of modes) s += a * sin(TAU * f * t) * exp(-t / d); return s; }; // struck things: pitch, loudness, how long it rings
const pat = (band, q, d, body, crackle = 0) => () => { const f = filter('band', band * R(.9, 1.1), q), k = R(.92, 1.08), modes = body.map(([p, a, l]) => [p * k * R(.98, 1.02), a, l]); let g = 1; return t => { if (crackle && random() < .012) g = R(0, 1.6); return f(noise()) * (crackle ? g : 1) * min(1, t / .002) * exp(-t / d) * 2.4 + ring(modes, t) * min(1, t / .0015); }; };
const sweep = (f0, f1, len, q, curve) => () => { let l = 0, b = 0; return t => { const k = t / len, f = f0 + (f1 - f0) * k, w = 2 * sin(Math.PI * f / SR); l += w * b; b += w * (noise() - l - q * b); return b * curve(k); }; }; // moving air
const voice = (len, pitch, curve, tones = [[1, 1]]) => () => { let ph = 0; return t => { const k = t / len; ph += TAU * pitch(k, t) / SR; let s = 0; for (const [n, a] of tones) s += a * sin(ph * n); return s * curve(k, t); }; }; // animals and birds
const hump = k => k < 0 || k > 1 ? 0 : sin(Math.PI * k), notes = (list) => (k, t) => { for (const [a, l] of list) if (t >= a && t < a + l) return hump((t - a) / l); return 0; };

const thud = (f, a, d) => [f, a, d], MAKE = {
  tile: [4, () => shot(.16, pat(1500, .8, .014, [thud(105, .8, .035), [430, .35, .02], [910, .16, .014]]))],
  rug: [3, () => shot(.18, pat(420, .6, .035, [thud(82, .8, .045)]))],
  wood: [4, () => shot(.24, pat(1100, .8, .012, [thud(120, .5, .04), [214, .7, .05], [468, .4, .035], [835, .18, .02]]))],
  metal: [3, () => shot(.5, pat(1900, .8, .01, [thud(130, .7, .05), [287, .35, .12], [713, .22, .14], [1310, .1, .1], [2090, .05, .07]]))],
  wall: [3, () => shot(.2, pat(850, .7, .02, [thud(135, 1, .04), [260, .3, .025]]))],
  grass: [5, () => shot(.24, pat(3300, .5, .055, [thud(88, .3, .04)], 1))],
  dirt: [4, () => shot(.2, pat(900, .5, .035, [thud(92, .7, .045)], 1))],
  bark: [4, () => shot(.26, pat(1700, .6, .05, [thud(150, .5, .04), [305, .4, .03]], 1))],
  rock: [4, () => shot(.16, pat(2300, .8, .012, [thud(115, .5, .03), [690, .22, .018], [1480, .12, .012]]))],
  splash: [3, () => shot(1, () => { const f = filter('band', 900, .5), h = filter('high', 2600, .6), pops = Array.from({ length: 9 }, () => [R(.1, .75), R(420, 1100), R(.03, .07)]); return t => { const n = noise(); let s = f(n) * 2.2 * min(1, t / .006) * exp(-t / .13) + h(n) * .8 * min(1, t / .02) * exp(-t / .24); for (const [a, p, l] of pops) if (t >= a) s += .22 * sin(TAU * p * (t - a) * (1 + (t - a) * 6)) * exp(-(t - a) / l); return s; }; })],
  paddle: [4, () => shot(.42, () => { const f = filter('band', R(560, 900), .8), p = R(260, 420); return t => f(noise()) * 2 * hump(min(1, t / .36)) ** 1.5 + .3 * sin(TAU * p * t * (1 + t * 3)) * hump(t / .2); })],
  stream: [1, () => loop(8, c => { const f = filter('band', 1100, .4), l = filter('low', 420, .7), b = Array.from({ length: 34 }, () => [R(.1, 7.6), R(320, 980), R(.04, .11)]); return t => { let s = f(noise()) * .55 * (1 + .25 * sin(TAU * t / 2 + c)) + l(noise()) * .7; for (const [a, p, d] of b) if (t >= a && t < a + d * 5) s += .16 * sin(TAU * p * (t - a) * (1 + (t - a) * 3)) * exp(-(t - a) / d); return s; }; })],
  land: [3, () => shot(.32, pat(260, .6, .06, [thud(62, 1, .09), [104, .5, .05]]))],
  jump: [3, () => shot(.32, sweep(380, 1250, .32, .7, hump))],
  drip: [3, () => { const f = R(900, 1300); return shot(.25, voice(.25, k => f * (1 + k * 1.2), (k, t) => min(1, t / .003) * exp(-t / .035))); }],
  glug: [2, () => shot(1.1, () => { const pops = Array.from({ length: 6 }, (_, i) => [i * .16 + R(0, .05), R(170, 260), .12]), v = pops.map(([a, f, l]) => [a, l, voice(l, k => f * (1 + k * .9), hump)()]); return t => { let s = 0; for (const [a, l, q] of v) if (t >= a && t < a + l) s += q(t - a); return s; }; })],
  clank: [3, () => { const f = R(170, 240); return shot(1.6, () => t => ring([[f, .8, .3], [f * 2.76, .4, .35], [f * 5.4, .14, .2]], t) * min(1, t / .004) + (t > .23 ? .5 * ring([[f * 1.02, .7, .25], [f * 2.8, .3, .3]], t - .23) : 0)); }],
  tick: [2, () => shot(.05, pat(2600, 2, .004, [[1750, .3, .006]]))],
  reel: [2, () => shot(1.4, () => { const f = filter('band', 1300, 3); return t => f(noise()) * hump(t / 1.4) * (.35 + .65 * (sin(TAU * 13 * t) > .2 ? 1 : 0)) + .1 * sin(TAU * 240 * t) * hump(t / 1.4); })],
  coin: [1, () => shot(.9, () => t => [[0, 987.77], [.085, 1318.5]].reduce((s, [a, f]) => t < a ? s : s + ring([[f, .42, .22], [f * 2, .12, .12], [f * 3, .05, .06]], t - a) * min(1, (t - a) / .003), 0))],
  chime: [1, () => shot(3.4, () => t => [[0, 523.25], [.55, 659.25], [1.1, 783.99]].reduce((s, [a, f]) => t < a ? s : s + ring([[f, .5, .7], [f * 2, .12, .4], [f * 3, .04, .2]], t - a) * min(1, (t - a) / .01), 0))],
  // birds, from small and quick to slow whistles
  trill: [2, () => { const f = R(3300, 4100); return shot(1.1, voice(1.1, (k, t) => f + 420 * sin(TAU * 17 * t) - 500 * k, k => hump(k) ** .6)); }],
  tweet: [3, () => { const f = R(2600, 3400), list = [[0, .11], [.17, .09], [.3, .16], [.52, .1]].slice(0, floor(R(2, 5))); return shot(.7, voice(.7, (k, t) => f * (1 + .22 * sin(t * 31)), notes(list))); }],
  whistle: [3, () => { const f = R(1500, 2100), g = R(.78, 1.3); return shot(1.2, voice(1.2, (k, t) => t < .5 ? f : f * g * (1 - .06 * (t - .6)), notes([[0, .42], [.6, .55]]), [[1, 1], [2, .07]])); }],
  chirrup: [2, () => { const f = R(2900, 3600); return shot(.9, voice(.9, (k, t) => f * (1.25 - .45 * (t * 9 % 1)), (k, t) => hump(t * 9 % 1) * hump(k) ** .4)); }],
  coo: [2, () => { const f = R(430, 540); return shot(1.7, voice(1.7, (k, t) => f * (1 + .05 * sin(t * 9)), notes([[0, .28], [.4, .5], [1.05, .55]]), [[1, 1], [2, .1]])); }],
  knock: [2, () => shot(.9, () => { const gap = R(.055, .07); return t => { const n = floor(t / gap); return n < 10 ? ring([[620, .6, .012], [1240, .3, .008], [310, .4, .015]], t - n * gap) * (1 - n * .06) : 0; }; })],
  frog: [2, () => { const f = R(260, 340); return shot(.8, voice(.8, k => f * (1 + .15 * k), (k, t) => hump(k) * (.5 + .5 * sin(TAU * 26 * t)) ** 2, [[1, 1], [2, .5], [3, .3], [5, .1]])); }],
  hoot: [2, () => { const f = R(330, 400), n = floor(R(3, 6)); return shot(n * .34 + .1, voice(n * .34, (k, t) => f * (1 + .35 * hump(t / .34 % 1) + .05 * floor(t / .34)), (k, t) => hump(min(1, (t / .34 % 1) * 1.35)) * (.5 + .5 * k), [[1, 1], [2, .35], [3, .14], [4, .05]])); }], // a far-off troop
  rustle: [3, () => shot(1.3, () => { const f = filter('band', 3000, .5); let g = 0, to = 0; return t => { if (random() < .002) to = random() ** 2; g += (to - g) * .01; return f(noise()) * g * hump(t / 1.3); }; })],
  // the mod menu's soundboard
  horn: [1, () => { const one = (a, l) => voice(l, k => 466 * (1 - .03 * exp(-k * 30)), (k, t) => min(1, t / .012) * min(1, (l - t) / .04), [[1, 1], [1.5, .8], [2, .7], [3, .6], [4, .4], [5, .3], [7, .15]])(), hits = [[0, .16], [.2, .16], [.4, .95]].map(([a, l]) => [a, l, one(a, l)]); return shot(1.4, () => t => { let s = 0; for (const [a, l, f] of hits) if (t >= a && t < a + l) s += Math.tanh(f(t - a) * .8); return s; }); }],
  buzz: [1, () => shot(.45, voice(.45, () => 150, k => min(1, k * 30) * min(1, (1 - k) * 12), [[1, 1], [3, .5], [5, .35], [7, .2]]))],
  boing: [2, () => shot(.9, voice(.9, (k, t) => 190 * (1 + .5 * k) * (1 + .32 * sin(TAU * 13 * t) * (1 - k)), (k, t) => min(1, t / .004) * exp(-t / .28), [[1, 1], [2, .5], [3, .3], [4, .15]]))],
  toot: [3, () => { const f = R(75, 115), l = R(.5, .95); return shot(l, () => { let ph = 0, w = 0; return t => { const k = t / l; w += (noise() - w) * .02; ph += f * (1 + w * 2.4 + .35 * sin(k * 5)) / SR; const x = ph % 1; return Math.tanh((x < .3 ? 1 - x * 5 : -.4) * 2 + noise() * .15) * hump(min(1, k * .9 + .08)); }; }); }],
  trombone: [1, () => shot(2.7, voice(2.7, (k, t) => t < .5 ? 294 : t < 1 ? 277 : t < 1.5 ? 262 : 247 * (1 + .03 * sin(TAU * 5.5 * t)) * (1 - .05 * (t - 1.5)), (k, t) => (t < 1.5 ? hump(min(1, (t % .5) / .44)) ** .4 : hump(min(1, (t - 1.5) / 1.15)) ** .5), [[1, 1], [2, .75], [3, .6], [4, .4], [5, .25], [6, .15]]))],
  laser: [2, () => shot(.38, voice(.38, k => 2600 * exp(-k * 3.4) + 120, k => (1 - k) ** 1.5, [[1, 1], [3, .33], [5, .2]]))],
  rimshot: [1, () => shot(1.7, () => { const c = filter('high', 5200, .6), b = filter('band', 1900, .7); return t => { const n = noise(), drum = (a, f) => t < a ? 0 : (ring([[f, 1, .09], [f * 1.6, .4, .05]], t - a) + b(n) * .5 * exp(-(t - a) / .03)); return drum(0, 190) + drum(.17, 140) + (t < .42 ? 0 : c(n) * 1.5 * exp(-(t - .42) / .35) + ring([[95, .9, .1]], t - .42)); }; })],
  siren: [1, () => shot(2.4, voice(2.4, (k, t) => 700 + 330 * sin(TAU * t / 1.2 - 1.57), k => min(1, k * 20) * min(1, (1 - k) * 12), [[1, 1], [2, .4], [3, .35], [5, .15]]))],
  // the baby monkey: hello, a giggle, and a sleepy sigh
  hello: [3, () => { const f = R(620, 700), up = R(1.25, 1.5); return shot(.62, voice(.62, (k, t) => t < .26 ? f * (1 + .2 * t / .26) : f * up * (1.12 - .5 * (t - .26)), notes([[0, .22], [.26, .34]]), [[1, 1], [2, .5], [3, .22], [4, .1]])); }],
  giggle: [3, () => { const f = R(820, 940); return shot(.95, voice(.95, (k, t) => f * (1.2 - .25 * k) * (1.12 - .3 * (t / .14 % 1)), (k, t) => hump(min(1, (t / .14 % 1) * 1.5)) * (1 - .6 * k), [[1, 1], [2, .45], [3, .2], [5, .06]])); }],
  sigh: [2, () => shot(.9, voice(.9, k => 640 - 210 * k, k => hump(k ** .6), [[1, 1], [2, .3], [3, .08]]))],
  // Sector B: spooky, never sudden and never very loud
  slide: [2, () => shot(1, () => { const f = filter('band', 420, 1.2), l = filter('low', 130, .8); return t => (f(noise()) * .6 + l(noise()) * 1.6) * min(1, t / .08) * min(1, (1 - t) / .2) + ring([[92, .8, .1], [231, .3, .08]], max(0, t - .82)) * (t > .82 ? 1 : 0); })],
  grind: [1, () => shot(7, () => { const f = filter('band', 210, 2), l = filter('low', 80, .8), h = filter('band', 1450, 6); return t => (l(noise()) * 2.4 + f(noise()) * (.7 + .3 * sin(TAU * 5 * t)) + h(noise()) * .5 * max(0, sin(TAU * .37 * t)) ** 3) * min(1, t / .5) * min(1, (7 - t) / .9) + (t > 6.2 ? 1.4 * ring([[58, 1, .22], [121, .5, .3]], t - 6.2) : 0); })],
  unlock: [1, () => shot(1.4, () => t => [[0, 420], [.14, 610], [.34, 180]].reduce((s, [a, f]) => t < a ? s : s + ring([[f, .5, .07], [f * 2.7, .25, .05], [f * .5, .4, .12]], t - a) * min(1, (t - a) / .003), 0))],
  thunk: [2, () => shot(1.6, () => { const l = filter('low', 160, .7); return t => ring([[52, 1, .3], [97, .4, .2]], t) * min(1, t / .012) + l(noise()) * .7 * exp(-t / .3) * min(1, t / .03); })],
  zap: [3, () => shot(.5, () => { const f = filter('band', 3100, 1.2); let g = 0; return t => { if (random() < .004) g = random(); g *= .996; return f(noise()) * g + .12 * sin(TAU * 120 * t) * (sin(TAU * 60 * t) > .4 ? 1 : 0) * hump(t / .5); }; })],
  jingle: [3, () => { const n = Array.from({ length: 6 }, (_, i) => [i * .07 + R(0, .04), R(2300, 4200), R(.08, .2)]); return shot(.9, () => t => n.reduce((s, [a, f, d]) => t < a ? s : s + ring([[f, .3, d], [f * 1.51, .16, d * .7]], t - a) * min(1, (t - a) / .002), 0)); }],
  groan: [3, () => { const f = R(58, 86), b = R(1.1, 1.5); return shot(3.6, voice(3.6, (k, t) => f * (1 + (b - 1) * hump(k)) * (1 + .02 * sin(TAU * 3 * t)), k => hump(k ** .7) ** 1.4, [[1, 1], [2, .6], [3, .45], [5, .3], [7, .22], [11, .1]])); }], // old metal bending
  creak: [3, () => { const f = R(300, 480); return shot(1.8, () => { let ph = 0; return t => { const k = t / 1.8; ph += f * (.6 + .5 * hump(k) + .05 * sin(t * 40)) * .1 / SR; const x = ph % 1; return ring([[f * 2, .5, .012], [f * 3.3, .3, .01]], x / (f * .06)) * hump(k); }; }); }],
  bang: [3, () => { const f = R(80, 130); return shot(2.2, () => { const l = filter('low', 420, .7); return t => ring([[f, 1, .35], [f * 2.3, .5, .3], [f * 3.9, .25, .2]], t) * min(1, t / .02) + l(noise()) * exp(-t / .12) * min(1, t / .02); }); }],
  scurry: [3, () => { const gap = R(.07, .1); return shot(1.1, () => { const f = filter('band', 1200, .8); return t => { const n = floor(t / gap), u = t - n * gap; return n > 10 ? 0 : (ring([[170, .8, .02]], u) + f(noise()) * exp(-u / .012)) * min(1, u / .002) * (1 - n * .085); }; }); }], // little feet running off
  whisper: [3, () => shot(1.9, () => { const a = filter('band', R(1500, 2100), 3), b = filter('band', R(2900, 3700), 4), s = Array.from({ length: 5 }, (_, i) => [i * .34 + R(0, .1), R(.16, .3)]); return t => { let e = 0; for (const [q, l] of s) if (t >= q && t < q + l) e = hump((t - q) / l); return (a(noise()) + .6 * b(noise())) * e; }; })],
  dread: [1, () => loop(12, c => { const f = filter('low', 120, .8), h = filter('band', 520, 2); return t => f(noise()) * 1.5 + h(noise()) * .22 * (.5 + .5 * sin(TAU * t / 6 + c * 2)) + .3 * sin(TAU * 41 * t) * (.6 + .4 * sin(TAU * t / 4)) + .2 * sin(TAU * (43 + c) * t) + .07 * sin(TAU * 87 * t) * (.5 + .5 * sin(TAU * t / 12 + c)); }, 2)],
  steam: [1, () => loop(4, () => { const f = filter('high', 2600, .6); return t => f(noise()) * (.75 + .25 * sin(TAU * t / 2)); })],
  // the beds that play all the time in each area
  wind: [1, () => loop(12, c => { const f = filter('low', 420, .6), h = filter('band', 2900, .4), o = c * .9; return t => { const g = .5 + .25 * sin(t * TAU / 6 + o) + .2 * sin(t * TAU / 4 + 1 + o); return f(noise()) * (.35 + g) + h(noise()) * g * g * .5; }; }, 2)],
  bugs: [1, () => loop(6, c => { const a = [4180, 4420][c], b = [5100, 4870][c]; return t => sin(TAU * a * t) * (.5 + .5 * sin(TAU * 38 * t)) ** 3 * (.55 + .45 * sin(TAU * t / 3 + c * 2)) + .7 * sin(TAU * b * t) * hump((t * 1.5 + c * .5) % 1 * 3) * (.5 + .5 * sin(TAU * 30 * t)); }, 2)],
  room: [1, () => loop(8, () => { const f = filter('low', 190, .6), h = filter('band', 700, .4); return t => f(noise()) * 1.5 + h(noise()) * .4 + .09 * sin(TAU * 60 * t) + .12 * sin(TAU * 120 * t) + .03 * sin(TAU * 240 * t); }, 2)],
  cooler: [1, () => loop(4, () => { const f = filter('band', 330, 1); return t => f(noise()) * .5 + (.3 * sin(TAU * 100 * t) + .2 * sin(TAU * 200 * t) + .09 * sin(TAU * 300 * t)) * (1 + .15 * sin(TAU * 7 * t)); })],
  fan: [1, () => loop(4, () => { const f = filter('band', 1000, .7); return t => f(noise()) * (1 + .12 * sin(TAU * 11 * t)) + .05 * sin(TAU * 180 * t) + .012 * sin(TAU * 2200 * t); })],
  rush: [1, () => loop(4, () => { const f = filter('band', 620, .5); return t => f(noise()) * (1 + .25 * sin(TAU * t * 1.25)); })],
};

// Things in the lobby that make a noise of their own: [loop, where, loudness]
const MACHINES = [['cooler', [-8.2, .9, 25.4], .3], ['fan', [-.72, .8, 35.4], .13]], CLOCK = [.8, 2.46, 35.9], TAPE = [-3.5, 1.2, 35.4], WATER = [5.6, 1.2, 35.6];
const DOORWAY = [(DOOR.x0 + DOOR.x1) / 2, 1.3, F.z0], LOUD = { tile: .5, rug: .55, wood: .5, metal: .4, wall: .5, grass: .42, dirt: .5, bark: .5, rock: .45 };

// What is at this spot: tells a hand on tile from one on grass.
export function surface(p, world) {
  if (inSector(p.x, p.z)) { for (const b of world.boxes) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .14) return b.sound || 'metal'; if (world.shapes.near(p, .16)) return 'metal'; if (p.y > .1) return 'metal'; return p.z < 31.4 && p.x < ROOMS.office.x0 && p.x > ROOMS.boiler.x1 ? 'tile' : 'rock'; }
  const s = p.y > ground(p.x, p.z) + .08 && world.shapes.near(p, .16); if (s) return s.rod ? 'bark' : 'wood';
  if (!inFacility(p.x, p.z, .1)) for (const b of world.boxes) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'wood';
  for (const c of world.colliders) if (hypot(p.x - c.x, p.z - c.z) < c.r + .13 && p.y < c.top + .12 && (p.y > ground(p.x, p.z) + .1 || p.y > c.top - .1)) return inFacility(p.x, p.z) ? 'wall' : c.wood || c.top >= 1e3 ? 'bark' : 'rock';
  if (inFacility(p.x, p.z, .1)) {
    if (p.y < .09) return Math.abs(p.x - .8) < 2.45 && Math.abs(p.z - 29.45) < 1.85 ? 'rug' : 'tile';
    let best = 'wood', d = .15; for (const b of world.boxes) { const q = hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)); if (q < d) { d = q; best = b.pc ? 'metal' : b.sound || 'wood'; } } return best;
  }
  return offPath(p.x, p.z) < 1 || byRiver(p.x, p.z) && p.y < RIVER + .12 ? 'dirt' : 'grass';
}
// How much of each area is heard here, blending through the open door. `clear` is 1 outdoors and falls the deeper you are inside.
export function areaMix(p) {
  if (inSector(p.x, p.z)) return { lobby: .3 * (1 - smooth(-9.3 - p.x, 0, 5)), jungle: 0, clear: 0, sector: .4 + .6 * smooth(-9.3 - p.x, 0, 3) };
  const inside = inFacility(p.x, p.z) && p.z > F.z0, d = hypot(max(0, DOOR.x0 - p.x, p.x - DOOR.x1), p.z - F.z0);
  return inside ? { lobby: .55 + .45 * smooth(d, 0, 3), jungle: .1 + .62 * (1 - smooth(d, 0, 8)), clear: 1 - smooth(d, -1, 7), sector: 0 } : { lobby: .55 * (1 - smooth(d, 0, 6)), jungle: .72 + .28 * smooth(d, 0, 4), clear: 1, sector: 0 };
}

export function createSound({ me, world, water }) {
  const bank = {}, S = { area: 'lobby', mix: null, log: [], count: 0 }; let ac = null, N = null, dead = false, heard = null;
  // Sounds are made in small pieces while the game loads, so nothing stutters.
  const jobs = Object.entries(MAKE).sort(([, a], [, b]) => a[0] - b[0]).flatMap(([k, [n, f]]) => Array.from({ length: n }, () => [k, f]));
  (function work() { const j = jobs.shift(); if (!j) return; try { (bank[j[0]] ??= []).push(j[1]()); } catch { dead = true; return; } setTimeout(work, 12); })();

  function gain(v, to) { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  function place(pos, to, ref = 1.2, far = 1.3) { const p = ac.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = far; move(p, pos); p.connect(to); return p; }
  const move = (p, [x, y, z]) => { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); };
  const ease = (param, v, t = .25) => param.setTargetAtTime(v, ac.currentTime, t);
  // Browsers only allow sound after a click, a key or a tap.
  function start() {
    if (dead) return; try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); const limit = ac.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 5; limit.connect(ac.destination);
        const master = gain(0, limit), sfx = gain(1, master), lobby = gain(0, master), muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 900; muffle.connect(master);
        const jungle = gain(0, muffle), echo = ac.createConvolver(), n = floor(ac.sampleRate * .9), ir = ac.createBuffer(2, n, ac.sampleRate); // the lobby's short, warm echo
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (noise() - l) * (.55 - .4 * t); d[i] = l * exp(-t * 6.5); } } echo.buffer = ir; const wet = gain(0, echo); echo.connect(master); sfx.connect(wet); lobby.connect(wet); const sector = gain(0, master), send = gain(.5); { const hall = ac.createConvolver(), m = floor(ac.sampleRate * 2.4), big = ac.createBuffer(2, m, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = big.getChannelData(c); let l = 0; for (let i = 0; i < m; i++) { const t = i / m; l += (noise() - l) * (.4 - .32 * t); d[i] = l * exp(-t * 5); } } hall.buffer = big; sector.connect(send); send.connect(hall); hall.connect(master); } /* the factory's long, hollow echo */ N = { master, sfx, lobby, jungle, sector, muffle, wet, out: limit, beds: {} };
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
    } catch { dead = true; ac = null; }
  }
  for (const e of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) addEventListener(e, start, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });

  function bed(key, name, vol, to) { if (N.beds[key] || !bank[name]) return N.beds[key]; const s = ac.createBufferSource(), g = gain(vol, to); s.buffer = bank[name][0]; s.loop = true; s.connect(g); s.start(0, random() * 3); return N.beds[key] = g; }
  // play('wood', { at: [x, y, z], vol, rate, to: 'sfx' | 'lobby' | 'jungle', ref }). Without `at` it comes from you.
  function play(name, { at, vol = 1, rate = 1, to = 'sfx', ref } = {}) {
    if (!N || ac.state !== 'running' || !me.sound || !bank[name] || vol < .004 || S.live > 28) return; const s = ac.createBufferSource(), g = gain(vol), out = N[to]; s.buffer = pick(bank[name]); s.playbackRate.value = rate * R(.94, 1.06); s.connect(g); const p = at ? place(at, out, ref) : null; g.connect(p ?? out); S.live = (S.live || 0) + 1; s.onended = () => { S.live--; g.disconnect(); p?.disconnect(); }; s.start();
    S.count++; S.log.push([name, +vol.toFixed(2), to]); if (S.log.length > 60) S.log.shift();
  }
  // A hand, or a whole monkey, touching something. force is about 0 to 1.
  const touch = (p, force, vol = 1, rate = 1) => { const k = surface(p, world); play(k, { at: [p.x, p.y, p.z], vol: LOUD[k] * (.25 + .75 * clamp(force, 0, 1)) * vol, rate: (1.08 - .16 * force) * rate }); };
  const land = (p, speed) => { const k = clamp((speed - 1) / 7, 0, 1); play('land', { at: [p.x, p.y, p.z], vol: .2 + .6 * k, rate: 1.1 - .2 * k }); touch(p, .5 + k * .5); };

  // ---- now and then: [area, seconds between, what happens]
  const around = (a, b, lo, hi, P) => { const t = R(0, TAU), d = R(a, b); return [P.x + sin(t) * d, R(lo, hi), min(P.z + cos(t) * d, 19)]; }; // jungle animals never sit in the building
  const far = P => { const t = R(0, TAU), d = R(6, 14); return [P.x + sin(t) * d, R(.3, 4), P.z + cos(t) * d]; }; // somewhere in the dark
  const EVENTS = [
    ['jungle', 1.5, 5, P => play(pick(['trill', 'tweet', 'tweet', 'whistle', 'chirrup']), { at: around(7, 20, 4, 8, P), vol: R(.1, .24), rate: R(.85, 1.12), to: 'jungle', ref: 5 })],
    ['jungle', 9, 22, P => play('coo', { at: around(10, 20, 4, 7, P), vol: .3, to: 'jungle', ref: 5 })], ['jungle', 14, 34, P => play('knock', { at: around(12, 22, 3, 6, P), vol: .3, to: 'jungle', ref: 5 })],
    ['jungle', 8, 20, P => play('frog', { at: around(8, 18, 0, .4, P), vol: .16, to: 'jungle', ref: 4 })], ['jungle', 28, 60, P => play('hoot', { at: around(24, 34, 4, 8, P), vol: .55, to: 'jungle', ref: 7 })], ['jungle', 6, 15, P => play('rustle', { at: around(4, 10, 2, 5, P), vol: .3, to: 'jungle', ref: 4 })],
    ['lobby', 1, 1, () => play('tick', { at: CLOCK, vol: .13, to: 'lobby' })], ['lobby', 7, 16, () => play('reel', { at: TAPE, vol: .22, to: 'lobby' })], ['lobby', 18, 40, () => play('glug', { at: WATER, vol: .4, to: 'lobby' })],
    ['lobby', 20, 45, () => play('clank', { at: [R(-8, 8), 3, 35.8], vol: .13, to: 'lobby', ref: 2 })], ['lobby', 9, 24, () => play('drip', { at: [-8.8, 2.9, R(25, 35)], vol: .16, to: 'lobby' })], ['lobby', 70, 130, () => play('chime', { at: [.8, 3.3, 29.5], vol: .11, to: 'lobby', ref: 3 })],
    ['sector', 14, 32, P => play('groan', { at: far(P), vol: .4, to: 'sector', ref: 4 })], ['sector', 18, 45, P => play('bang', { at: far(P), vol: .3, to: 'sector', ref: 3 })], ['sector', 9, 24, P => play('creak', { at: far(P), vol: .3, to: 'sector', ref: 3 })], ['sector', 3, 9, P => play('drip', { at: far(P), vol: .3, to: 'sector', ref: 3 })], ['sector', 30, 70, P => play('scurry', { at: far(P), vol: .35, to: 'sector', ref: 3 })],
  ].map(([area, a, b, go]) => ({ area, a, b, go, t: a === b ? a : R(a * .3, b * .6) }));

  // ---- watching the players
  const mine = [0, 1].map(() => ({ u: 1, x: 0, y: 0, z: 0, v: 0, grip: false, t: 0 })), body = { mode: '', vy: 0, air: 0, push: 0 }, theirs = new WeakMap();
  function self(dt, P, hands, vr) {
    const on = vr.S.on, sp = hypot(P.vel.x, P.vel.y, P.vel.z); let held = 0;
    (on ? vr.hands : hands).forEach((h, i) => {
      const m = mine[i], q = h.pos; m.t -= dt;
      if (on) { const g = !!h.touch; if (g && !m.grip && m.t <= 0) { touch(h.touch, m.v / 5); m.t = .09; } if (g) held++; m.grip = g; m.v = m.v * .4 + .6 * min(12, hypot(q.x - m.x, q.y - m.y, q.z - m.z) / dt); }
      else { if ((h.mode === 'ground' || h.mode === 'climb') && m.u < 1 && (h.u >= 1 || h.u < m.u)) touch(q, h.mode === 'climb' ? .45 : .12 + sp * .11); m.u = h.u; m.grip = false; } m.x = q.x; m.y = q.y; m.z = q.z;
    });
    body.push -= dt; const flying = on ? !held && P.mode === 'air' : P.mode === 'air';
    if (on ? !held && body.held && sp > 1.8 && body.push < 0 : P.mode === 'air' && body.mode && body.mode !== 'air' && P.vel.y > 2) { play('jump', { vol: clamp(sp / 9, .15, .6) * .5, rate: .85 + sp * .04 }); body.push = .3; }
    if (P.mode === 'ground' && body.mode === 'air' && body.air > .12 && body.vy < -1) land(P.pos, -body.vy);
    body.air = flying ? body.air + dt : 0; body.mode = P.mode; body.vy = P.vel.y; body.held = held;
    ease(N.beds.rush.gain, me.sound ? clamp((sp - 3.5) / 6, 0, 1) ** 1.4 * .3 * (P.mode === 'climb' ? 0 : flying ? 1 : .5) : 0, .08);
  }
  // Other monkeys arrive as poses, so a hand that was moving and has stopped by something solid has just touched it.
  function other(dt, m, floorAt, size = 1) { // size: the baby's small steps are slower, lighter and higher
    let o = theirs.get(m); if (!o) theirs.set(m, o = m.arms.map(a => ({ x: a.target.x, y: a.target.y, z: a.target.z, v: 0, fast: 0, t: 0 })));
    m.arms.forEach((a, i) => { const h = o[i], q = a.target, v = hypot(q.x - h.x, q.y - h.y, q.z - h.z) / dt; h.v += (min(v, 12) - h.v) * min(1, dt * 30); h.x = q.x; h.y = q.y; h.z = q.z; h.t -= dt; if (h.v > .9 * size) h.fast = max(h.fast, h.v);
      if (h.fast && h.v < .4 * size) { if (h.t <= 0 && (q.y - floorAt(q.x, q.z, q.y) < .1 * size || size === 1 && world.colliders.some(c => q.y < c.top && hypot(q.x - c.x, q.z - c.z) < c.r + .12))) { touch(q, h.fast / 8, size < 1 ? .45 : .9, 2 - size); h.t = .1; } h.fast = 0; } });
  }

  if (water) water.onSplash = (kind, p, k) => { const drip = kind === 'drips'; play(drip ? 'drip' : kind, { at: [p.x, p.y, p.z], vol: drip ? .1 : kind === 'splash' ? .2 + .6 * k : .1 + .7 * k, rate: kind === 'splash' ? 1.25 - .4 * k : 1 }); };
  let mood = null;
  function little(dt, baby, floorAt) { // he only makes a sound where he is close enough to be seen
    const B = baby.B; if (!baby.monkey.root.visible) { mood = B.actId; return; } other(dt, baby.monkey, floorAt, .4);
    if (B.actId !== mood) { if (mood !== null && B.act) play([, 'hello', 'giggle', 'sigh'][B.act], { at: [B.pos.x, .35, B.pos.z], vol: B.act === 3 ? .12 : .22 }); mood = B.actId; }
  }

  function update(dt, { P, hands, vr, cam, baby, others, floorAt }) {
    const mix = S.mix = areaMix(P.pos); S.area = mix.sector ? 'sector' : mix.lobby > mix.jungle ? 'lobby' : 'jungle'; if (!N || dt <= 0 || ac.state !== 'running') return;
    try {
      const loud = me.sound ? loudness(me.volume) : 0; if (heard !== loud) { heard = loud; ease(N.master.gain, loud, .06); }
      bed('room', 'room', .2, N.lobby); bed('wind', 'wind', .3, N.jungle); bed('bugs', 'bugs', .022, N.jungle); if (!N.beds.rush && !bed('rush', 'rush', 0, N.master)) return;
      for (const [k, at, vol] of MACHINES) if (!N.beds[k] && bank[k]) bed(k, k, vol, place(at, N.lobby, .9, 1.6));
      if (mix.sector) { bed('dread', 'dread', .34, N.sector); STEAM.forEach((p, i) => { if (!N.beds['steam' + i] && bank.steam) bed('steam' + i, 'steam', .1, place([p[0], .4, p[2]], N.sector, .8, 1.8)); }); } ease(N.sector.gain, mix.sector, .4); ease(N.lobby.gain, mix.lobby); ease(N.jungle.gain, mix.jungle); ease(N.muffle.frequency, water?.S.under ? 420 : 650 * 26 ** mix.clear, water?.S.under ? .05 : .25);
      { const at = [clamp(P.pos.x, -40, 40), RIVER, riverZ(P.pos.x)]; if (!N.beds.stream) { if (bank.stream) { N.river = place(at, N.jungle, 2.6, 1.7); bed('stream', 'stream', .5, N.river); } } else move(N.river, at); } // the river is heard from its nearest point ease(N.wet.gain, .32 * smooth(mix.lobby, .5, 1));
      // your ears: at the monkey, facing the way you look
      const L = ac.listener, e = cam.matrixWorld.elements, head = vr.S.on ? vr.S.head : P.pos, y = head.y + (vr.S.on ? 0 : .7);
      if (L.positionX) { L.positionX.value = head.x; L.positionY.value = y; L.positionZ.value = head.z; L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6]; } else { L.setPosition(head.x, y, head.z); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
      for (const q of EVENTS) { if (mix[q.area] < .2) continue; q.t -= dt; if (q.t <= 0) { q.t = R(q.a, q.b); q.go(P.pos); } }
      self(dt, P, hands, vr); for (const o of others) if (o.monkey) other(dt, o.monkey, floorAt); if (baby) little(dt, baby, floorAt);
    } catch (err) { dead = true; N = null; console.warn('Sound stopped:', err); } // never let sound stop the game
  }
  return { S, update, play, touch, start, bank, get ready() { return !jobs.length; }, get running() { return !!N && ac?.state === 'running'; }, get graph() { return N; }, get context() { return ac; } };
}
