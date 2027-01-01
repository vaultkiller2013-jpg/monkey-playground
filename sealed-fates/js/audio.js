// All sound is synthesised, so there are no audio files to load.
import { G } from './state.js';
let ac, out, buf, wind;
export function startAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
    buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); wind = ac.createGain(); s.buffer = buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 320; wind.gain.value = .05; s.connect(f).connect(wind).connect(out); s.start();
  } catch { ac = null; }
}
function env(g, v, a, d) { const t = ac.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function tone(f0, f1, dur, type = 'sine', v = .2, delay = 0) {
  if (!ac || !G.opts.sound) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
}
function hiss(freq, dur, v = .3, type = 'bandpass') {
  if (!ac || !G.opts.sound) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = buf; f.type = type; f.frequency.value = freq; env(g, v, .005, dur); s.connect(f).connect(g).connect(out); s.start(0, Math.random() * .5); s.stop(ac.currentTime + dur + .1);
}
export const sfx = {
  chop: () => { hiss(900, .09, .5); tone(170, 80, .1, 'triangle', .3); }, clink: () => { tone(1500, 900, .12, 'triangle', .12); hiss(3000, .06, .25); },
  fell: () => { hiss(300, .5, .6, 'lowpass'); tone(90, 40, .4, 'triangle', .3); }, hit: () => { hiss(500, .1, .6); tone(140, 60, .12, 'square', .12); },
  hurt: () => tone(240, 90, .25, 'sawtooth', .16), swing: () => hiss(1400, .12, .12), step: () => hiss(420, .06, .07, 'lowpass'),
  get: () => tone(620, 930, .09, 'sine', .08), craft: () => { [523, 659, 784].forEach((f, i) => tone(f, f, .18, 'triangle', .14, i * .07)); }, place: () => { tone(120, 70, .15, 'triangle', .35); hiss(700, .08, .3); },
  no: () => tone(190, 150, .15, 'square', .06), eat: () => { hiss(1200, .06, .25); setTimeout(() => hiss(900, .07, .25), 130); }, cast: () => { tone(300, 900, .25, 'sawtooth', .07); hiss(2000, .25, .15); },
  boom: () => { hiss(200, .6, .9, 'lowpass'); tone(80, 30, .5, 'sine', .5); }, zap: () => { tone(1800, 120, .2, 'sawtooth', .14); hiss(4000, .15, .3); }, bow: () => tone(260, 130, .14, 'triangle', .25),
  roar: () => { tone(110, 45, 1.3, 'sawtooth', .3); tone(83, 38, 1.5, 'square', .12); hiss(260, 1.1, .5, 'lowpass'); },
  seal: () => { [196, 294, 392, 587, 784].forEach((f, i) => tone(f, f * 1.003, 1.8, 'triangle', .13, i * .16)); hiss(5000, .5, .3); }, death: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, f, 1.2, 'triangle', .14, i * .35)); } };
let next = 0;
export function music() { // sparse plucked notes: minor at night, major-ish by day, low pulse in a boss fight
  if (!ac || !G.opts.sound) { if (wind) wind.gain.value = 0; return; } wind.gain.value = .05; if (G.t < next) return;
  const fight = G.boss, night = G.night > .5, s = night || fight ? [0, 3, 5, 7, 10, 12] : [0, 2, 4, 7, 9, 12], n = s[Math.floor(Math.random() * s.length)], root = fight ? 73 : night ? 110 : 147;
  tone(root * 2 ** (n / 12), root * 2 ** (n / 12), fight ? .5 : 2.4, fight ? 'sawtooth' : 'triangle', fight ? .05 : .05);
  next = G.t + (fight ? .32 : 1 + Math.random() * 3);
}
