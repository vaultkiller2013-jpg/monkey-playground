// All sound is synthesised: palm slaps per surface, room hum, air rush, button beeps.
export class Sound {
  start() {
    if (this.x) { this.x.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const x = this.x = new C();
    this.out = x.createGain(); this.out.gain.value = .8; const c = x.createDynamicsCompressor(); this.out.connect(c).connect(x.destination);
    const n = this.noise = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = x.createBuffer(2, x.sampleRate * 2.2, x.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; }
    this.verb = x.createConvolver(); this.verb.buffer = ir; const vg = x.createGain(); vg.gain.value = .28; this.verb.connect(vg).connect(this.out);
    for (const [f, g] of [[50, .05], [100.6, .028], [151, .012]]) { const o = x.createOscillator(), a = x.createGain(); o.frequency.value = f; a.gain.value = g; o.connect(a).connect(this.out); o.start(); }
    const loop = (type, f, g) => { const s = x.createBufferSource(), b = x.createBiquadFilter(), a = x.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; a.gain.value = g; s.connect(b).connect(a).connect(this.out); s.start(); return a; };
    loop('lowpass', 160, .11); this.air = loop('bandpass', 620, 0);
  }
  burst(f, q, g, t, pan, type = 'bandpass') { const x = this.x, s = x.createBufferSource(), b = x.createBiquadFilter(), a = x.createGain(), p = x.createStereoPanner(), n = x.currentTime; s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(.0008, n + t); p.pan.value = pan; s.connect(b).connect(a).connect(p); p.connect(this.out); p.connect(this.verb); s.start(n, Math.random(), t + .02); }
  ring(f, g, t, pan) { const x = this.x, o = x.createOscillator(), a = x.createGain(), p = x.createStereoPanner(), n = x.currentTime; o.frequency.value = f; a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(.0005, n + t); p.pan.value = pan; o.connect(a).connect(p); p.connect(this.out); p.connect(this.verb); o.start(); o.stop(n + t); }
  slap(tag, k, pan) {
    if (!this.x) return; const r = .92 + Math.random() * .16; this.burst(210 * r, .8, .55 * k, .09, pan, 'lowpass'); this.burst(1500 * r, .9, .3 * k, .035, pan);
    if (tag === 'metal' || tag === 'grate') for (const [f, g] of [[187, .1], [431, .07], [947, .035], [1683, .018]]) this.ring(f * r, g * k, tag === 'grate' ? .5 : .32, pan); else if (tag === 'glass') this.ring(1240 * r, .05 * k, .25, pan); else this.ring(84 * r, .28 * k, .11, pan);
  }
  wind(v) { if (this.air) this.air.gain.setTargetAtTime(Math.min(.09, Math.max(0, v - 2.5) * .012), this.x.currentTime, .1); }
  beep(i) { if (this.x) { this.ring(440 * 2 ** ([0, 3, 5, 7, 10, 12][i] / 12), .12, .22, -.2); this.burst(2600, 1, .2, .03, 0); } }
}
