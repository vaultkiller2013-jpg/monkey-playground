// All sound is recorded (see sounds/CREDITS.md). To swap one, replace the file and keep its name. assets/startup.wav plays when the little computer starts.
const A = new URL('./', import.meta.url).href; let ctx, main, wet, music, started = false, mute = false; const raw = {}, buf = {}, beds = {};
const SETS = { tile: 4, grass: 4, wood: 3, rug: 3, rock: 3, metal: 2, splash: 3, paddle: 4, drip: 3, glug: 2, pop: 2, chime: 1, creak: 2, land: 2, jump: 1, unlock: 1, thunk: 1, tick: 1 };
const BEDS = ['lap', 'drops', 'pour', 'birds', 'birds2', 'wind', 'crickets', 'fire', 'fire2', 'clock', 'wash', 'spin', 'fill'];
const FEEL = { grass: 'grass', bark: 'wood', wood: 'wood', cozy: 'wood', pink: 'wood', seat: 'wood', chrome: 'metal', stone: 'rock', brick: 'rock', roof: 'rock', rug: 'rug', fabric: 'rug', sage: 'rug', curtain: 'rug', cloth: 'rug', glass: 'tick' };
const fetched = u => raw[u] ??= fetch(A + u).then(r => r.arrayBuffer());
fetched('assets/startup.wav'); fetched('assets/music.ogg');
const load = u => buf[u] ??= fetched(u).then(b => ctx.decodeAudioData(b.slice(0)));
const ready = {}; const get = n => { const u = `sounds/${n}.mp3`; if (ready[u]) return ready[u]; load(u).then(b => { ready[u] = b; }).catch(() => {}); };
const any = n => n + (1 + Math.floor(Math.random() * SETS[n]));
function init() { if (ctx) return; ctx = new (window.AudioContext || window.webkitAudioContext)(); main = ctx.createGain(); main.gain.value = mute ? 0 : 1; const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; main.connect(c).connect(ctx.destination);
  const n = Math.round(ctx.sampleRate * 4.2), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * (1 - t) ** 3.2 * Math.min(1, t * 200); } } // the echo of an empty hall
  const v = ctx.createConvolver(); v.buffer = b; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; wet = ctx.createGain(); wet.gain.value = .4; wet.connect(v).connect(lp).connect(main);
  for (const s in SETS) for (let i = 1; i <= SETS[s]; i++) get(s + i); }
const hit = (n, g, o = {}) => { if (!ctx || g < .004) return; const b = get(n); if (!b) return; const s = ctx.createBufferSource(), a = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() - .5) * (o.vary ?? .12)); a.gain.value = g; p.pan.value = Math.max(-1, Math.min(1, o.pan ?? 0)); s.connect(a).connect(p); if (!o.far) p.connect(main); const w = ctx.createGain(); w.gain.value = o.echo ?? 1; p.connect(w).connect(wet); s.start(ctx.currentTime + (o.at ?? 0)); };
/* a loop that fades to a loudness; it only starts once it is needed */
const bed = (n, g, pan = 0, rate = 1) => { if (!ctx) return; let b = beds[n]; if (!b) { if (g < .002) return; b = beds[n] = { a: null }; load(`sounds/${n}.ogg`).then(q => { const s = ctx.createBufferSource(); s.buffer = q; s.loop = true; b.s = s; b.a = ctx.createGain(); b.a.gain.value = 0; b.p = ctx.createStereoPanner(); s.connect(b.a).connect(b.p).connect(main); const w = ctx.createGain(); w.gain.value = .35; b.p.connect(w).connect(wet); s.start(0, Math.random() * q.duration); }).catch(() => {}); } if (!b.a) return; const t = ctx.currentTime; b.a.gain.setTargetAtTime(g, t, b.fast ?? .7); b.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, .1); b.s.playbackRate.setTargetAtTime(rate, t, .5); };
const file = async (n, o = {}) => { const b = await load(n), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = !!o.loop; g.gain.value = o.g ?? 1; s.connect(g).connect(main); s.start(); return { s, g: g.gain, d: b.duration }; };
let nextChime = 50, road = null;
export const sound = {
  /* the night road has its own music, and one sting */
  dread() { fetched('assets/road.ogg'); fetched('assets/sting.ogg'); }, async road() { if (!ctx || road) return; road = {}; try { road = await file('assets/road.ogg', { loop: true, g: 0 }); } catch { road = null; } }, sting() { if (ctx) file('assets/sting.ogg', { g: .85 }).catch(() => {}); },
  get running() { return ctx?.state === 'running'; },
  /* the little computer starting up. Returns how long the sound lasts */
  async startup() { init(); await ctx.resume().catch(() => {}); if (ctx.state !== 'running' || started) return 0; started = true; try { return (await file('assets/startup.wav', { g: .9 })).d; } catch { return 0; } },
  wake() { init(); ctx.resume().catch(() => {}); },
  async music() { if (!ctx || music) return; music = {}; try { music = await file('assets/music.ogg', { loop: true, g: 0 }); music.g.setTargetAtTime(.30, ctx.currentTime, 3); } catch { music = null; } },
  setMute(m) { mute = m; if (main) main.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, .05); },
  /* what you hear just by standing there. near: [name, loudness, pan, speed] for things with a position */
  place(where, z, under, t, near = [], hush = 1) { if (!ctx || ctx.state !== 'running') return; const on = Object.fromEntries(near.map(([n, ...q]) => [n, q])), pools = /^p\d/.test(z), out = where === 'world' && z === 'out', B = { lap: pools ? .30 : z === 'hall' ? .22 : 0, drops: pools ? .34 : z === 'hall' ? .20 : z.startsWith('cor') ? .07 : 0, birds: out ? .26 : z === 'hall' ? .04 : 0, wind: out ? .07 : where === 'laundry' ? .20 : z === 'tower' ? .06 : where === 'house' && z === 'out' ? .06 : 0, birds2: where === 'house' ? (z === 'out' ? .26 : .07) : 0, crickets: where === 'house' ? (z === 'out' ? .07 : .02) : where === 'ruin' ? .035 : 0 };
    for (const n of BEDS) { const q = on[n] ?? [B[n] ?? 0]; bed(n, q[0] * (under ? .25 : 1), q[1] ?? 0, q[2] ?? 1); } wet.gain.setTargetAtTime(pools ? .95 : z === 'hall' || z.startsWith('cor') ? .75 : z === 'tower' ? .6 : where === 'ruin' ? (z === 'room' ? .35 : .22) : z === 'room' ? .10 : .07, ctx.currentTime, .6); music?.g?.setTargetAtTime((under ? .07 : where === 'house' ? .22 : where === 'ruin' ? .15 : where === 'hilltop' ? .20 : where === 'road' ? 0 : .28) * hush, ctx.currentTime, .4); music?.s?.playbackRate.setTargetAtTime(where === 'ruin' ? .70 : where === 'hilltop' ? .85 : 1, ctx.currentTime, 1.5);
    road?.g?.setTargetAtTime(where === 'road' ? .75 : 0, ctx.currentTime, where === 'road' ? 1.6 : .8); if (where === 'road') road?.s ?? sound.road();
    if (t > nextChime) { nextChime = t + 70 + Math.random() * 60; if (where === 'world') { hit('chime1', .05, { rate: .62, vary: 0, echo: 3.5, far: 1, pan: .5 }); } } if (pools && Math.random() < .004) hit(any('drip'), .25, { pan: Math.random() * 1.6 - .8, echo: 2 }); if (under && Math.random() < .012) hit(any('glug'), .16, { rate: .8 }); },
  tap(i, mat, k) { const s = FEEL[mat] ?? 'tile', pan = i === 0 ? -.4 : i === 1 ? .4 : 0; if (i === 2) { hit(any('land'), .55 * k); hit(any(s), .5 * k); return; } hit(any(s), (s === 'grass' ? .9 : .75) * (.25 + k * .75), { pan, rate: mat === 'glass' ? .7 : mat === 'white' ? .85 : 1 }); if (k > .75) hit(any('land'), .22 * k, { pan }); },
  splash(k, hand) { hit(any(hand && k < .5 ? 'paddle' : 'splash'), .35 + .6 * k); if (k > .5) hit(any('glug'), .3 * k, { at: .18 }); },
  paddle(k, pan) { hit(any('paddle'), .5 * k, { pan }); },
  pop(r, k = 1) { hit(any('pop'), .55 * k, { rate: 1.5 - Math.min(.75, r * 1.3), vary: .25 }); },
  orb(n) { hit('pop1', .6, { rate: .8 }); hit('chime1', .30, { rate: [.8, .9, 1, 1.2, 1.35][n] ?? 1, vary: 0, echo: 2 }); hit('drip1', .4, { at: .12, rate: .8, echo: 2 }); },
  near(d, pan) { hit('chime1', .09 * Math.max(0, 1 - d / 26), { rate: 1.2, vary: .02, echo: 2.2, pan }); },
  burst() { hit('pop1', 1, { rate: .34, vary: 0, echo: 2 }); hit('pop2', .9, { rate: .5, at: .05, echo: 2 }); hit('splash2', .8, { rate: .7, at: .06, echo: 1.6 }); for (let i = 0; i < 9; i++) hit(any('pop'), .28, { at: .15 + i * .09 * (1 + Math.random()), rate: 1 + Math.random(), pan: Math.random() * 2 - 1, echo: 2 }); hit('chime1', .3, { rate: .6, at: .3, vary: 0, echo: 3 }); },
  one(n, g = 1, o) { hit(SETS[n] ? any(n) : n, g, o); } };
