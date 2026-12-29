// The radio's three channels. Each song is original and is played by code: notes in, sound out, no recordings.
// A song is worked out once, a few bars at a time on the browser's own audio thread, and then loops without a seam.
import { XMAS } from './xmas-plan.js';

const SR = 32000, NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, freq = n => typeof n === 'number' ? n : 440 * 2 ** ((NOTE[n[0]] + 12 * (+n.at(-1) + 1) - 69) / 12);
const words = s => s.trim().split(/\s+/), lines = (...a) => a.map(words), chords = o => Object.fromEntries(Object.entries(o).map(([k, s]) => [k, words(s)]));

// Instruments. Times and lengths are in beats.
function band(ac, bpm, swing) {
  const beat = 60 / bpm, out = ac.createGain(), echo = ac.createDelay(2), back = ac.createGain(), wet = ac.createGain(); echo.delayTime.value = beat * .75; back.gain.value = .32; wet.gain.value = .5; echo.connect(back).connect(echo); echo.connect(wet).connect(out); out.connect(ac.destination);
  const hiss = ac.createBuffer(1, SR, SR), h = hiss.getChannelData(0); for (let i = 0; i < SR; i++) h[i] = Math.random() * 2 - 1;
  const at = b => (b + (Math.abs(b % 1 - .5) < .01 ? swing : 0)) * beat;
  const shape = (t, vol, a, fall, len, send) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); if (fall) g.gain.setTargetAtTime(0, t + a, fall); g.gain.setValueAtTime(fall ? vol * Math.exp(-(len - a) / fall) : vol, t + len); g.gain.linearRampToValueAtTime(0, t + len + .04); g.connect(out); if (send) { const s = ac.createGain(); s.gain.value = send; g.connect(s).connect(echo); } return g; };
  function tone(b, n, long, vol, { type = 'sine', a = .004, fall = 0, cut = 0, bend = 1, bendT = .03, send = 0, off = 0, wob = 0 } = {}) {
    const t = at(b), len = Math.max(a + .01, long * beat), o = ac.createOscillator(), f = freq(n); o.type = type; o.detune.value = off; o.frequency.setValueAtTime(f * bend, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f, t + bendT);
    if (wob) { const l = ac.createOscillator(), k = ac.createGain(); l.frequency.value = 5; k.gain.value = f * wob; l.connect(k).connect(o.frequency); l.start(t); l.stop(t + len + .05); }
    let end = o; if (cut) { const c = ac.createBiquadFilter(); c.type = 'lowpass'; c.frequency.value = cut; o.connect(c); end = c; } end.connect(shape(t, vol, a, fall, len, send)); o.start(t); o.stop(t + len + .05);
  }
  function puff(b, vol, fall, f, type = 'highpass', q = .7) { const t = at(b), s = ac.createBufferSource(), c = ac.createBiquadFilter(); s.buffer = hiss; c.type = type; c.frequency.value = f; c.Q.value = q; s.connect(c).connect(shape(t, vol, .002, fall, fall * 5, 0)); s.start(t, Math.random() * .4, fall * 6 + .05); }
  return {
    tone, puff, out,
    kick: (b, v = .8, f = 48) => tone(b, f, .5, v, { fall: .1, bend: 3, bendT: .05 }), snare: (b, v = .3) => { puff(b, v, .06, 1800, 'bandpass', .5); tone(b, 185, .2, v * .8, { fall: .05, bend: 1.4 }); }, hat: (b, v = .1) => puff(b, v, .02, 7000), shake: (b, v = .08) => puff(b, v, .025, 5200, 'bandpass', 1),
    conga: (b, f, v = .35) => tone(b, f, .4, v, { fall: .07, bend: 1.35, bendT: .02 }), block: (b, v = .12) => tone(b, 1250, .1, v, { fall: .018 }),
    marimba: (b, n, v = .3) => { const f = freq(n); tone(b, f, 1.2, v, { fall: .16, send: .25 }); tone(b, f * 4, .3, v * .28, { fall: .035 }); }, keys: (b, n, long, v = .1) => { const f = freq(n); tone(b, f, long, v, { type: 'triangle', a: .012, fall: 1.3, cut: 1500, off: -4 }); tone(b, f * 2, long, v * .3, { a: .006, fall: .5, off: 5 }); },
  };
}

const JAM = { chords: chords({ C: 'C3 E4 G4 C5', F: 'F2 F4 A4 C5', G: 'G2 D4 G4 B4', A: 'A2 E4 A4 C5' }), A: [...'CFCGCFGC'], B: [...'AFCGAFGG'],
  tuneA: lines('E5 . G5 . A5 G5 . E5', 'F5 . A5 . C6 A5 . F5', 'G5 . E5 G5 . E5 D5 C5', 'D5 . . B4 D5 . G5 .', 'E5 . G5 . A5 G5 . E5', 'F5 A5 . C6 . A5 G5 F5', 'G5 . F5 D5 . B4 D5 .', 'C5 . . E5 C5 . . .'),
  tuneB: lines('A5 . . C6 . A5 . G5', 'F5 . . A5 . G5 . F5', 'E5 . . G5 . E5 . D5', 'D5 . B4 . D5 . . .', 'A5 . C6 . D6 C6 . A5', 'C6 . A5 . F5 . A5 .', 'G5 . B5 . D6 . B5 .', 'G5 G5 . G5 . A5 B5 .') };
const VINES = { chords: chords({ F: 'F2 A3 C4 E4', E: 'E2 G3 B3 D4', D: 'D2 F3 A3 C4', C: 'C2 G3 B3 E4', A: 'A2 G3 C4 E4', G: 'G2 F3 C4 D4' }), A: [...'FEDCFEAG'],
  tune: lines('. . E5 . C5 . A4 .', 'B4 . . D5 . . G4 .', '. . F5 E5 . C5 . A4', 'G4 . . . . . E5 D5', 'C5 . . A4 . . C5 E5', 'G5 . E5 . D5 . B4 .', 'C5 . . . E5 . A4 .', 'D5 . . C5 . . . .') };
const ARCADE = { chords: chords({ A: 'A2 A4 C5 E5', F: 'F2 A4 C5 F5', C: 'C3 G4 C5 E5', G: 'G2 G4 B4 D5', D: 'D3 A4 D5 F5' }), A: [...'AFCG'], B: [...'DAFG'],
  tuneA: lines('A4 . C5 E5 . D5 C5 .', 'A4 . C5 F5 . E5 C5 .', 'G4 . C5 E5 . G5 E5 .', 'D5 . B4 D5 . B4 G4 .', 'A5 . G5 E5 . D5 E5 .', 'C5 . D5 F5 . E5 D5 C5', 'E5 . G5 . C6 . G5 .', 'B5 . A5 G5 . D5 B4 .'),
  tuneB: lines('D5 F5 A5 . F5 A5 D6 .', 'C6 . A5 . E5 . . .', 'F5 A5 C6 . A5 . F5 .', 'G5 . B5 . D6 . B5 G5') };
const each = (row, b, fn) => row.forEach((n, i) => { if (n !== '.') { let l = 1; while (i + l < row.length && row[i + l] === '.' && l < 3) l++; fn(b + i / 2, n, l / 2); } });

const USUAL = [
  { name: 'Jungle Jam', bpm: 110, bars: 32, swing: .04, bar(p, i, b) {
    const part = i >> 3, j = i % 8, [low, ...high] = JAM.chords[(part === 1 ? JAM.B : JAM.A)[j]], f = freq(low), quiet = part === 3 && j < 4;
    for (const [t, k, v] of [[0, 1, .5], [1.5, 1, .34], [2, 1.5, .4], [3.5, 1, .34]]) p.tone(b + t, f * k, .7, v, { type: 'triangle', fall: .22, cut: 700 });
    if (!quiet) for (const t of [.5, 1.5, 2.5, 3.5]) for (const n of high) p.tone(b + t, n, .3, .055, { type: 'triangle', fall: .07 });
    p.kick(b, .55); p.kick(b + 2, .5); if (j % 2) p.kick(b + 3.5, .3); for (let s = 0; s < 16; s++) p.shake(b + s / 4, s % 4 === 2 ? .13 : .05);
    for (const [t, q] of [[.75, 330], [1, 330], [1.75, 247], [2.5, 330], [3, 247], [3.25, 330]]) p.conga(b + t, q, .22); for (const t of j % 2 ? [1, 2] : [0, 1.5, 3]) p.block(b + t, .09);
    if (part < 3) each((part === 1 ? JAM.tuneB : JAM.tuneA)[j], b, (t, n) => { p.marimba(t, n, .3); if (part === 2) p.marimba(t + .25, freq(n) / 2, .12); }); else [0, 1, 2, 1, 0, 2, 1, 2].forEach((h, s) => p.marimba(b + s / 2, high[h], .2)); } },
  { name: 'Slow Vines', bpm: 78, bars: 24, swing: .15, bar(p, i, b) {
    const j = i % 8, part = i >> 3, [low, ...high] = VINES.chords[VINES.A[j]]; high.forEach((n, k) => { p.keys(b + k * .03, n, 2.4, .13); p.keys(b + 2.5 + k * .02, n, 1.3, .08); });
    p.tone(b, low, 1.4, .42, { a: .015, fall: .7 }); p.tone(b + 1.75, low, .6, .26, { a: .015, fall: .4 }); p.tone(b + 2.5, freq(low) * 1.5, 1.2, .3, { a: .015, fall: .5 });
    if (part || j > 3) { p.kick(b, .5); p.kick(b + 2.5, .38); p.snare(b + 1, .16); p.snare(b + 3, .18); } for (let s = 0; s < 8; s++) p.hat(b + s / 2, s % 2 ? .035 : .055);
    each(VINES.tune[j], b, (t, n, l) => { if (part || j > 3) p.tone(t, part === 2 && j < 4 ? freq(n) * 2 : n, l + .4, part === 2 && j < 4 ? .09 : .17, { a: .02, fall: .6, send: .5, wob: .004 }); });
    for (let k = 0; k < 9; k++) p.puff(b + Math.random() * 4, .01 + Math.random() * .035, .003, 2500); } }, // dust on the record
  { name: 'Banana 64', bpm: 140, bars: 32, swing: 0, bar(p, i, b) {
    const part = i >> 3, j = i % 8, [low, ...high] = ARCADE.chords[(part === 2 ? ARCADE.B : ARCADE.A)[j % 4]], f = freq(low);
    for (let s = 0; s < 8; s++) p.tone(b + s / 2, f * (s % 2 ? 2 : 1), .42, .24, { type: 'triangle', fall: .25 }); for (let s = 0; s < 16; s++) p.tone(b + s / 4, high[[0, 1, 2, 1][s % 4]], .2, .035, { type: 'square', fall: .06, cut: 3500 });
    if (i > 3) { for (let s = 0; s < 4; s++) { p.kick(b + s, .5, 52); p.hat(b + s + .5, .09); } p.snare(b + 1, .22); p.snare(b + 3, .22); if (j === 7) for (const t of [3.25, 3.5, 3.75]) p.snare(b + t, .16); }
    if (part || j > 3) each((part === 2 ? ARCADE.tuneB[j % 4] : ARCADE.tuneA[j]), b, (t, n, l) => p.tone(t, part === 3 ? freq(n) * (j < 4 ? 1 : .5) : n, l * .85, .1, { type: 'square', a: .003, fall: .5, cut: 4200, send: .3, wob: .006 })); } },
];
const STEP = 4, TAIL = 3; // bars worked out at a time, and seconds left for notes to die away
export async function perform(song) {
  const beats = song.beats ?? 4, bar = beats * 60 / song.bpm, n = Math.round(song.bars * bar * SR), all = new Float32Array(n);
  for (let i = 0; i < song.bars; i += STEP) {
    const ac = new OfflineAudioContext(1, Math.ceil((STEP * bar + TAIL) * SR), SR), p = band(ac, song.bpm, song.swing); for (let k = 0; k < STEP; k++) song.bar(p, i + k, k * beats);
    const d = (await ac.startRendering()).getChannelData(0), from = Math.round(i * bar * SR); for (let k = 0, q = from % n; k < d.length; k++) { all[q] += d[k]; if (++q === n) q = 0; } await new Promise(r => setTimeout(r, 30));
  }
  const PART = 60000, rest = () => new Promise(r => setTimeout(r, 8)); let e = 0; for (let i = 0; i < n;) { for (const to = Math.min(n, i + PART); i < to; i++) e += all[i] * all[i]; await rest(); } const k = .17 / Math.sqrt(e / n); for (let i = 0; i < n;) { for (const to = Math.min(n, i + PART); i < to; i++) all[i] = Math.tanh(all[i] * k); await rest(); } // a piece at a time, so that the game never waits for a song. // the same loudness for every song, peaks rounded off
  const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: SR }); b.copyToChannel(all, 0); return b;
}

// ---- Christmas carols for the radio and for the giant tree. The tunes are so old that they belong to everybody:
// Jingle Bells (James Pierpont, 1857), Deck the Halls (a Welsh tune from the 1500s), Silent Night (Franz Xaver Gruber, 1818)
// and O Christmas Tree (a German folk tune). The arrangements are our own and are played by the code above.
// A tune is written bar by bar, as note:beats. A dot is a rest, and a note without a number lasts one beat.
const pitch = s => { const o = +s.at(-1), sharp = s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0; return 440 * 2 ** ((NOTE[s[0]] + sharp + 12 * (o + 1) - 69) / 12); };
const tune = s => s.trim().split('|').map(bar => { let t = 0; return bar.trim().split(/\s+/).map(w => { const [n, l = 1] = w.split(':'), at = t; t += +l; return n === '.' ? null : [at, pitch(n), +l]; }).filter(Boolean); });
const TRIADS = { C: ['C3', 'E4', 'G4', 'C5'], F: ['F2', 'F4', 'A4', 'C5'], G: ['G2', 'D4', 'G4', 'B4'], D: ['D3', 'F#4', 'A4', 'D5'], g: ['G2', 'D4', 'G4', 'Bb4'], c: ['C3', 'E4', 'G4', 'Bb4'] }; // c: C7, g: G minor
const JINGLE = tune(`G4 E5 D5 C5 | G4:3 G4:.5 G4:.5 | G4 E5 D5 C5 | A4:4 | A4 F5 E5 D5 | B4:4 | G5 G5 F5 D5 | E5:4 |
  G4 E5 D5 C5 | G4:4 | G4 E5 D5 C5 | A4:3 A4 | A4 F5 E5 D5 | G5 G5 G5 G5 | A5 G5 F5 D5 | C5:2 G5:2 |
  E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | E5 D5 D5 E5 | D5:2 G5:2 |
  E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | G5 G5 F5 D5 | C5:4`), JINGLE_C = [...'CCCFFGGCCCCFFGGCCCCCFCDGCCCCFCGC'];
const DECK = tune(`G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 | G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 |
  D5:1.5 E5:.5 F5 D5 | E5:1.5 F5:.5 G5 D5 | E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6 | B5 A5 G5:2 | G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 | E5 D5 C5:2`), DECK_C = ['C', 'C', 'GC', 'GC', 'C', 'C', 'GC', 'GC', 'G', 'C', 'C', 'DG', 'C', 'C', 'FC', 'GC'];
const SILENT = tune(`G4:1.5 A4:.5 G4 | E4:3 | G4:1.5 A4:.5 G4 | E4:3 | D5:2 D5 | B4:3 | C5:2 C5 | G4:3 | A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 | A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 |
  D5:2 D5 | F5:1.5 D5:.5 B4 | C5:3 | E5:3 | C5:1.5 G4:.5 E4 | G4:1.5 F4:.5 D4 | C4:3 | .:3`), SILENT_C = [...'CCCCGGCCFFCCFFCCGGCCCGCC'];
const TANNE_A = 'F4:.75 F4:.25 F4:1.5 G4:.5 | A4:.75 A4:.25 A4:1.5 A4:.5 | G4:.5 A4:.5 Bb4 E4 | G4 F4 .:.5 ', TANNE = tune(`${TANNE_A}C4:.5 | ${TANNE_A}C5:.5 | C5:.5 A4:.5 D5:1.5 C5:.5 | C5:.5 Bb4:.5 Bb4:1.5 Bb4:.5 | Bb4:.5 G4:.5 C5:1.5 Bb4:.5 | Bb4:.5 A4:.5 A4:1.5 C4:.5 | ${TANNE_A}C4:.5`), TANNE_C = [...'FFcFFFcFFccFFFcF'];
const bells = (p, b, f, v = .2) => { p.tone(b, f, 2.2, v, { fall: .55, send: .35 }); p.tone(b, f * 2.76, .8, v * .28, { fall: .16 }); p.tone(b, f * 5.4, .3, v * .12, { fall: .05 }); }; // struck bars of metal ring in these ratios
const jingles = (p, b, v = .05) => { p.puff(b, v, .035, 7800); p.tone(b, 5200, .2, v * .16, { fall: .04 }); p.tone(b, 6900, .2, v * .12, { fall: .03 }); };
const CAROLS = [
  { name: 'Jingle Bells', bpm: 184, bars: 32, swing: 0, bar(p, i, b) { const [low, ...high] = TRIADS[JINGLE_C[i]].map(pitch), chorus = i > 15; for (const [t, k] of [[0, 1], [2, .75]]) p.tone(b + t, low * k, .9, .4, { type: 'triangle', fall: .22, cut: 700 }); for (const t of [1, 3]) for (const f of high) p.tone(b + t, f, .4, .07, { type: 'triangle', fall: .09 }); for (let s = 0; s < 4; s++) jingles(p, b + s, s % 2 ? .1 : .16); if (chorus) { p.kick(b, .5); p.kick(b + 2, .42); p.snare(b + 1, .13); p.snare(b + 3, .15); for (let s = 0; s < 4; s++) jingles(p, b + s + .5, .07); } for (const [t, f] of JINGLE[i]) { p.marimba(b + t, f, .3); if (chorus) bells(p, b + t, f * 2, .09); } } },
  { name: 'Deck the Halls', bpm: 150, bars: 32, swing: 0, bar(p, i, b) { const j = i % 16, two = i > 15, c = DECK_C[j]; [c[0], c.at(-1)].forEach((k, h) => { const [low, ...high] = TRIADS[k].map(pitch); p.tone(b + h * 2, low, 1.2, .38, { type: 'triangle', fall: .3, cut: 700 }); for (const f of high) p.keys(b + h * 2 + 1, f, .7, .06); }); if (two) for (let s = 0; s < 4; s++) jingles(p, b + s, s % 2 ? .13 : .07); if (two && j % 2 === 0) p.kick(b, .4); for (const [t, f, l] of DECK[j]) { bells(p, b + t, f, .17); if (two) p.tone(b + t, f / 2, l, .11, { type: 'triangle', a: .02, fall: .7, cut: 1800 }); } } },
  { name: 'Silent Night', bpm: 84, beats: 3, bars: 24, swing: 0, bar(p, i, b) { const [low, ...high] = TRIADS[SILENT_C[i]].map(pitch); p.tone(b, low, 2.6, .34, { a: .03, fall: 1.2 }); [0, 1, 2, 1, 2, 1].forEach((h, s) => p.keys(b + s / 2, high[h], 1.1, .075)); for (const [t, f, l] of SILENT[i]) { p.tone(b + t, f * 2, l + .3, .13, { a: .03, fall: 1, send: .5, wob: .004 }); bells(p, b + t, f * 2, .06); } } },
];
export const CAROL = { name: 'O Christmas Tree', bpm: 92, beats: 3, bars: 16, swing: 0, bar(p, i, b) { const [low, ...high] = TRIADS[TANNE_C[i]].map(pitch); bells(p, b, low * 2, .1); bells(p, b + 1, high[1], .05); bells(p, b + 2, high[2], .05); for (const [t, f] of TANNE[i]) { bells(p, b + t, f * 2, .2); bells(p, b + t, f * 4, .05); } } };
// Auld Lang Syne, an old Scottish tune, for New Year (newyear.js)
const AULD = tune(`F4:1.5 F4:.5 F4 A4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 F4:.5 A4 C5 | D5:3 D5 | C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4 | F4:3 D5 |
  C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 D5 | C5:1.5 A4:.5 A4 C5 | D5:3 D5 | C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4 | F4:3 C4`), AULD_C = ['F', 'c', 'F', 'B', 'F', 'c', 'Bc', 'F', 'F', 'c', 'F', 'B', 'F', 'c', 'Bc', 'F'], FLAT = { ...TRIADS, B: ['Bb2', 'D4', 'F4', 'Bb4'] };
export const NEWYEAR = { name: 'Auld Lang Syne', bpm: 88, bars: 16, swing: 0, bar(p, i, b) { const c = AULD_C[i]; [c[0], c.at(-1)].forEach((k, h) => { const [low, ...high] = FLAT[k].map(pitch); p.tone(b + h * 2, low, 1.8, .3, { a: .02, fall: .9 }); high.forEach((f, n) => p.keys(b + h * 2 + n * .04, f, 1.7, .055)); }); for (const [t, f] of AULD[i]) { bells(p, b + t, f * 2, .2); bells(p, b + t, f, .06); } } };
export const SONGS = XMAS ? CAROLS : USUAL;
