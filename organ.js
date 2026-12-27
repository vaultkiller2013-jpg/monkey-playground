// The sound of the carnival: the old organ in the merry-go-round, with a tune of our own that is worked out from notes, as the radio does.
// Without power it drags and drones, as if somebody turned it by hand. With power it plays as it should.
import { perform } from './music.js';
import { loudness } from './os.js';
import { CAROUSEL, inCarnival } from './carnival-plan.js';

const CHORDS = { a: ['A2', 'A3', 'C4', 'E4'], d: ['D3', 'A3', 'D4', 'F4'], E: ['E2', 'G#3', 'B3', 'E4'], C: ['C3', 'G3', 'C4', 'E4'], G: ['G2', 'G3', 'B3', 'D4'], F: ['F2', 'A3', 'C4', 'F4'] }, ORDER = [...'aaEEEEaaaaddaEaaCCGGddEEaaddaEaa'];
const TUNE = `E5 . A5 | C6:2 A5 | G#5 . E5 | B5:3 | D6 . B5 | G#5:2 E5 | A5 . C6 | A5:3 | E5 . A5 | C6:2 E6 | D6 . A5 | F5:3 | E5 . A5 | B5 G#5 E5 | A5:3 | .:3 |
  G5 . C6 | E6:2 C6 | B5 . D6 | G5:3 | F5 . A5 | D6:2 F5 | E5 G#5 B5 | E6:3 | E6 D6 C6 | A5:2 E5 | F5 . A5 | D6:3 | C6 . A5 | B5 G#5 E5 | A5:3 | .:3`; // bar by bar, as note:beats. A dot is a rest
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pitch = s => 440 * 2 ** ((STEPS[s[0]] + (s[1] === '#' ? 1 : 0) + 12 * (+s.at(-1) + 1) - 69) / 12);
const tune = TUNE.split('|').map(bar => { let t = 0; return bar.trim().split(/\s+/).map(w => { const [n, l = 1] = w.split(':'), at = t; t += +l; return n === '.' ? null : [at, pitch(n), +l]; }).filter(Boolean); });
const pipe = (p, b, f, long, vol, off = 0) => { p.tone(b, f, long, vol, { type: 'square', a: .03, cut: 2400, wob: .009, off, send: .25 }); p.tone(b, f * 2, long, vol * .5, { type: 'triangle', a: .02, wob: .011, off: -off }); p.puff(b, vol * .16, .025, 3000, 'bandpass', 1); }; // and the breath of air as it opens
const WALTZ = { name: 'The merry-go-round', bpm: 138, beats: 3, bars: 32, swing: 0, bar(p, i, b) {
  const [low, ...high] = CHORDS[ORDER[i]].map(pitch); pipe(p, b, low, .8, .16); for (const t of [1, 2]) for (const [k, f] of high.entries()) pipe(p, b + t, f, .35, .045, k * 5 - 5); // one a little flat, one a little sharp
  for (const [t, f, l] of tune[i]) pipe(p, b + t, f, l * .88, .12, i % 4 === 3 ? -14 : 6); if (i > 15) p.tone(b, tune[i][0]?.[1] * 2 || low * 8, .5, .05, { fall: .12, send: .4 }); p.puff(b, .03, .03, 6500);
} };

export function createOrgan({ sound, me }) {
  let A = null, song = null, broken = false; const S = { on: false, rate: 0 };
  function wire(buffer) { const g = sound.graph, ac = sound.context, src = ac.createBufferSource(), low = ac.createBiquadFilter(), vol = ac.createGain(), pan = ac.createPanner(), wow = ac.createOscillator(), deep = ac.createGain(); pan.panningModel = 'equalpower'; pan.refDistance = 6; pan.rolloffFactor = 1.1; if (pan.positionX) { pan.positionX.value = CAROUSEL.x; pan.positionY.value = 2.4; pan.positionZ.value = CAROUSEL.z; } else pan.setPosition(CAROUSEL.x, 2.4, CAROUSEL.z); low.type = 'lowpass'; low.frequency.value = 500; vol.gain.value = 0; src.buffer = buffer; src.loop = true; src.playbackRate.value = .6; wow.frequency.value = .37; deep.gain.value = .035; wow.connect(deep).connect(src.playbackRate); src.connect(low).connect(vol).connect(pan).connect(g.sector ?? g.out); src.start(); wow.start(); A = { src, low, vol, deep }; }
  // power: the switch of the merry-go-round. fear: how near he is, from 0 to 1. The organ steps back then, so that you can hear him
  return { S, update(P, { power, fear }) {
    const ac = sound.context; if (broken || !sound.running || !sound.graph) return; const here = inCarnival(P.pos.x, P.pos.z);
    try {
      if (here && !song) song = perform(WALTZ).then(b => wire(b)).catch(e => { console.warn('No organ:', e); broken = true; }); S.on = here && !!A; if (!A) return; const now = ac.currentTime, set = (param, v, t) => param.setTargetAtTime(v, now, t); S.rate = power ? 1 : .6;
      set(A.vol.gain, here && me.sound ? (power ? .62 : .36) * (1 - .6 * fear) * loudness(me.music) : 0, .5); set(A.src.playbackRate, S.rate, 1.6); set(A.low.frequency, power ? 5200 : 620, 1.4); set(A.deep.gain, power ? .006 : .035, 1.5);
    } catch (e) { console.warn('No organ:', e); broken = true; }
  } };
}
