// The radio on the lounge table: an on/off button and three channels. Press the buttons with a fingertip in VR, click or
// tap them, or use the buttons that appear when you stand close. In a room everyone hears the same channel.
import * as T from 'three';
import { SONGS, perform } from './music.js';
import { loudness } from './os.js';
import { XMAS } from './xmas-plan.js';
import { K, surfaced } from './materials.js';

const AT = { x: .7, y: .36, z: 29.6 }, W = .56, H = .3, D = .16, FACE = D / 2, OUT = .016; // where it stands, its size, and how far the buttons stick out
export const radioBox = { x0: AT.x - W / 2, x1: AT.x + W / 2, y0: AT.y, y1: AT.y + H, z0: AT.z - D / 2, z1: AT.z + D / 2, sound: 'wood', touch: true }; // touch: hands pass, so pressing a button never shoves you
const BUTTONS = [0, 1, 2, 3].map(i => ({ x: .004 + i * .072, y: .085, w: .062, h: .066 })); // on/off, then the channels

export function buildRadio({ scene, me, sound, click, calm }) {
  const S = { on: XMAS, ch: 0, rev: 0, loading: false }, root = new T.Group(); root.position.set(AT.x, AT.y, AT.z); scene.add(root);
  const mat = (color, o = {}, kind = K.plastic) => surfaced(new T.MeshStandardMaterial({ color, roughness: .55, ...o }), { kind, size: 3 }), add = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); root.add(o); return o; };
  const slab = (w, h, d, r) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r, c = Math.min(a, b, r * 1.5); s.moveTo(-a + c, -b); s.lineTo(a - c, -b); s.quadraticCurveTo(a, -b, a, -b + c); s.lineTo(a, b - c); s.quadraticCurveTo(a, b, a - c, b); s.lineTo(-a + c, b); s.quadraticCurveTo(-a, b, -a, b - c); s.lineTo(-a, -b + c); s.quadraticCurveTo(-a, -b, -a + c, -b); return new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 5 }).translate(0, 0, -d / 2 + r); };
  const wood = mat(0x9a5a30, {}, K.wood), cream = mat(0xefe0bf), brass = mat(0xb78d48, { roughness: .35, metalness: .4 }, K.steel), dark = mat(0x33271e);
  add(slab(W, H - .014, D - .01, .014), wood, 0, H / 2 + .007, -.005); add(slab(W - .036, H - .05, .012, .004), cream, 0, H / 2 + .007, FACE - .006); for (const x of [-.2, .2]) add(new T.BoxGeometry(.07, .014, D - .04), dark, x, .007, 0);
  for (const x of [-.17, .17]) add(new T.CylinderGeometry(.009, .009, .04, 10), brass, x, H + .015, 0); add(new T.CapsuleGeometry(.012, .34, 4, 12).rotateZ(Math.PI / 2), dark, 0, H + .04, 0); // handle
  add(new T.CylinderGeometry(.0025, .004, .36, 8).translate(0, .18, 0).rotateZ(-.5), brass, .22, H - .01, -.05); add(new T.SphereGeometry(.007, 10, 8), brass, .22 + Math.sin(.5) * .36, H - .01 + Math.cos(.5) * .36, -.05); // aerial
  add(new T.TorusGeometry(.098, .007, 8, 40), brass, -.15, .157, FACE + .002); const cone = add(new T.CircleGeometry(.096, 40), dark, -.15, .157, FACE + .002); for (const r of [.026, .05, .074]) add(new T.TorusGeometry(r, .0028, 6, 36), brass, -.15, .157, FACE + .005); const cap = add(new T.SphereGeometry(.016, 14, 8), brass, -.15, .157, FACE); // speaker
  { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 8, 32, 32, 32); k.addColorStop(0, '#000a'); k.addColorStop(1, '#0000'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); add(new T.PlaneGeometry(W * 1.25, D * 1.9).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 0, .002, 0); } // its shadow on the table

  // the lit dial and the buttons' labels are small pictures
  const picture = (w, h, pw, ph, x, y, z, parent = root) => { const c = document.createElement('canvas'); c.width = pw; c.height = ph; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.position.set(x, y, z); parent.add(m); return { g: c.getContext('2d'), t, pw, ph }; };
  add(slab(.284, .108, .01, .003), brass, .112, .197, FACE); const dial = picture(.268, .092, 548, 184, .112, .197, FACE + .0056);
  const caps = BUTTONS.map((b, i) => { const o = add(slab(b.w, b.h, .024, .004), mat(i ? 0xd99f38 : 0xc4613a), b.x, b.y, FACE + OUT - .012), p = picture(b.w - .012, b.h - .012, 100, 108, 0, 0, .0122, o); o.userData.i = i; p.sink = 0; p.cap = o; return p; });
  function draw() {
    const { g, t, pw, ph } = dial, k = g.createLinearGradient(0, 0, 0, ph); k.addColorStop(0, S.on ? '#ffe9b0' : '#4a4030'); k.addColorStop(1, S.on ? '#ffc25e' : '#352d22'); g.fillStyle = k; g.fillRect(0, 0, pw, ph); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = S.on ? '#4a2208' : '#8f8165';
    g.font = '400 58px "Lilita One", Nunito, "Arial Black", sans-serif'; g.fillText(S.on ? S.loading ? 'Tuning…' : SONGS[S.ch].name : 'Off', pw / 2, 60, pw - 30); for (let i = 0; i <= 20; i++) g.fillRect(44 + i * 23, 112, 3, i % 5 ? 16 : 28); g.font = '800 26px Nunito, Verdana, sans-serif'; if (S.on) { g.fillStyle = '#d92b2b'; g.fillRect(44 + (S.ch * 7.5 + 2.5) * 23 - 3, 102, 8, 66); } t.needsUpdate = true;
    caps.forEach((p, i) => { const { g } = p, lit = i ? S.on && S.ch === i - 1 : S.on; g.clearRect(0, 0, 100, 108); g.strokeStyle = g.fillStyle = lit ? '#fff' : '#3a2010'; g.lineWidth = 9; g.lineCap = 'round'; if (i) { g.font = '400 74px "Lilita One", Nunito, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i, 50, 58); } else { g.beginPath(); g.arc(50, 58, 27, -.95, Math.PI + .95); g.stroke(); g.beginPath(); g.moveTo(50, 20); g.lineTo(50, 52); g.stroke(); } p.t.needsUpdate = true; p.cap.material.emissive.set(lit ? 0xff3a00 : 0); p.cap.material.color.set(lit ? 0xc4501c : i ? 0xd99f38 : 0x8a4a36); p.cap.material.emissiveIntensity = .35; });
  }
  const notes = calm ? [] : [0, 1, 2].map(i => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = '52px "Segoe UI Symbol", "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ['#ffd21f', '#ff8a5c', '#7fe08a'][i]; g.fillText(i % 2 ? '♫' : '♪', 32, 34); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); s.visible = false; root.add(s); return s; });

  // ---- music
  const songs = []; let A = null, src = null, tuned = '', time = 0, turn = 0;
  const fetchSong = i => songs[i] ??= perform(SONGS[i]).catch(err => { songs[i] = null; throw err; });
  function wire() { // radio sound: a small box, so little deep bass or sparkle
    const ac = sound.context, gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, lowcut = ac.createBiquadFilter(), top = ac.createBiquadFilter(), box = ac.createBiquadFilter(), pan = ac.createPanner(), vol = gain(0), music = gain(0), fuzz = gain(0);
    lowcut.type = 'highpass'; lowcut.frequency.value = 130; top.type = 'lowpass'; top.frequency.value = 7000; box.type = 'peaking'; box.frequency.value = 1100; box.Q.value = .8; box.gain.value = 3; pan.panningModel = 'equalpower'; pan.refDistance = 1.5; pan.rolloffFactor = .85;
    if (pan.positionX) { pan.positionX.value = AT.x; pan.positionY.value = AT.y + .16; pan.positionZ.value = AT.z + .1; } else pan.setPosition(AT.x, AT.y + .16, AT.z + .1);
    music.connect(lowcut); fuzz.connect(lowcut); lowcut.connect(box).connect(top).connect(vol).connect(pan).connect(sound.graph.out); const hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (.6 + .4 * Math.sin(i / 900)); A = { ac, vol, music, fuzz, top, hiss };
  }
  function tune() { // static between channels, then the song, at the same place for everyone
    const want = S.on ? 'ch' + S.ch : 'off'; if (want === tuned) return; tuned = want; const mine = ++turn, t = A.ac.currentTime; src?.stop(t + .05); src = null; A.fuzz.gain.cancelScheduledValues(t); if (!S.on) { A.fuzz.gain.setTargetAtTime(0, t, .02); S.loading = false; draw(); return; }
    const h = A.ac.createBufferSource(); h.buffer = A.hiss; h.loop = true; h.connect(A.fuzz); h.start(); A.fuzz.gain.setTargetAtTime(.07, t, .01); S.loading = !songs[S.ch]?.done; draw(); const ch = S.ch;
    const quiet = () => { const n = A.ac.currentTime; if (mine === turn) A.fuzz.gain.setTargetAtTime(0, n, .05); h.stop(n + .4); };
    Promise.all([fetchSong(ch), new Promise(r => setTimeout(r, 380))]).then(([b]) => { songs[ch].done = true; quiet(); if (mine !== turn) return; const n = A.ac.currentTime; src = A.ac.createBufferSource(); src.buffer = b; src.loop = true; src.connect(A.music); A.music.gain.cancelScheduledValues(n); A.music.gain.setValueAtTime(0, n); A.music.gain.linearRampToValueAtTime(1, n + .25); src.start(n, Date.now() / 1000 % b.duration); S.loading = false; draw();
      const next = SONGS.findIndex((_, i) => !songs[i]); if (next >= 0) fetchSong(next).then(() => { songs[next].done = true; }).catch(() => {}); // have another channel ready
    }).catch(err => { console.warn('The radio could not play:', err); quiet(); if (mine === turn) { S.loading = false; draw(); } });
  }

  function set(on, ch) { S.on = on; S.ch = ch; api.onChange?.(); draw(); }
  const L = new T.Vector3(), tips = new Map();
  const api = {
    S, root, caps: caps.map(p => p.cap), names: SONGS.map(s => s.name),
    press(i) { caps[i].sink = 1; click(); S.rev++; if (i) set(true, i - 1); else set(!S.on, S.ch); },
    away: p => Math.hypot(p.x - AT.x, p.z - AT.z),
    touch(id, world) { // a fingertip presses by going through the front of a button, and must come back out before the next press
      root.worldToLocal(L.copy(world)); const z = L.z - FACE - OUT, i = BUTTONS.findIndex(b => Math.abs(L.x - b.x) < b.w / 2 + .004 && Math.abs(L.y - b.y) < b.h / 2 + .004), was = tips.get(id); if (z > .012) tips.set(id, true); else if (z < 0) tips.set(id, false);
      if (i >= 0 && z < 0 && z > -.12) { caps[i].sink = Math.max(caps[i].sink, .8); if (was) { api.press(i); return true; } } return false;
    },
    // shared with a room like the baby's name: whoever pressed last decides
    join() { S.rev = S.on && S.rev ? 1 : 0; } /* a radio that plays by itself at Christmas does not decide for the room */, share: () => ({ m: S.rev ? [S.on ? S.ch + 1 : 0, S.rev] : null }),
    hear(peers) { for (const [, p] of peers) { const m = p.m; if (!Array.isArray(m) || !Number.isInteger(m[0]) || m[0] < 0 || m[0] > SONGS.length || !Number.isInteger(m[1]) || m[1] < 1 || m[1] > 1e6) continue; if (m[1] > S.rev || m[1] === S.rev && m[0] > (S.on ? S.ch + 1 : 0)) { S.rev = m[1]; set(m[0] > 0, m[0] ? m[0] - 1 : S.ch); } } },
    update(dt) {
      time += dt; caps.forEach((p, i) => { p.sink = Math.max(0, p.sink - dt * 5); p.cap.position.z = FACE + OUT - .012 - .01 * Math.min(1, p.sink); }); const going = S.on && !S.loading && me.sound && me.music > 0, beat = Date.now() / 60000 * SONGS[S.ch].bpm % 1, k = going && !calm ? (1 - beat) ** 2 : 0; cap.scale.setScalar(1 + .3 * k); cone.scale.setScalar(1 - .04 * k);
      notes.forEach((s, i) => { const u = (time * .42 + i / 3) % 1; s.visible = going; s.position.set(-.15 + Math.sin(time * 1.6 + i * 2.1) * .07 + i * .05, .34 + u * .42, .06); s.scale.setScalar(.075 * Math.min(1, u * 6)); s.material.opacity = Math.min(1, (1 - u) * 2); });
      if (!sound.running) return; try { if (!A) wire(); tune(); const now = A.ac.currentTime; A.vol.gain.setTargetAtTime(me.sound ? .85 * loudness(me.music) : 0, now, .06); A.top.frequency.setTargetAtTime(700 * 10 ** (sound.S.mix?.lobby ? Math.min(1, sound.S.mix.lobby * 1.5) : 0), now, .2); } catch (err) { if (!api.broken) console.warn('The radio stopped:', err); api.broken = true; }
    },
  };
  draw(); document.fonts?.load?.('400 58px "Lilita One"').then(draw).catch(() => {}); return api;
}
