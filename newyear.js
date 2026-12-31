/* A page from before version 117 cannot update itself. When it asks for this file, it gets the newest version instead (newest.js) */(()=>{try{const l=globalThis.location;if(!(globalThis.VERSION>=117)&&(l.hostname==='vaultkiller2013-jpg.github.io'||globalThis.__old)&&!(Date.now()-sessionStorage.getItem('monkey-old')<6e4)){sessionStorage.setItem('monkey-old',Date.now());l.replace(l.pathname+'?v='+Date.now())}}catch{}})();
// Everything that is only there around New Year: the clocktower in the clearing with its countdown and the ball that drops, the last snow
// melting in the sun, and at midnight the fireworks and confetti. newyear-plan.js has the switch and the clock. The tools come from xmas.js.
import { LITE } from './device.js';
import * as T from 'three';
import { plank, rod } from './shapes.js';
import { F, inFacility } from './facility-plan.js';
import { SHOP, inShop } from './shop-plan.js';
import { NYE, YEAR, SHOW, left, now, parts, night, snowLeft, melt, shade, bare, snowField } from './newyear-plan.js';
import { R, place, zone, finish, stick, ball, tube, garland, eaves, snowMonkey, star, gilt, Heap, WARM, time, createCarols as box } from './xmas.js';
import { K, as } from './materials.js';
import { NEWYEAR } from './music.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2, { lerp, clamp } = T.MathUtils, tint = new T.Color();
const CREAM = 0xf0e2c4, GOLD = 0xffc52e, COPPER = 0x3f8f7a, WOOD = 0x6b4526, WHITE = 0xf4f7ff, FONT = '"Lilita One", "Arial Black", sans-serif';
const PARTY = [0xffc52e, 0xe8ecf4, 0x2f6bff, 0xe0304c, 0x8a4fd0]; // gold, silver, blue, red, violet
export const TOWER = { x: .6, z: .4, half: 1.15, deck: 5.6, way: 2.3, wide: .56, head: 7.4, roof: 10.9, tip: 13.5, top: 17 }; // it stands where the giant tree stood. deck: the balcony. way: how far out the ramp runs
const BELL = v(TOWER.x, 0, TOWER.z + 1.62), SIDES = [0, 1, 2, 3].map(i => i * PI / 2);

// ---- the tower: a ramp winds up to a balcony under the clocks, where the bell hangs
function tower(z, { shapes, boxes, ground }) {
  const { x, z: zz, half, deck, way, wide, head, roof, tip, top } = TOWER, y0 = ground(x, zz) - .1, D = y0 + deck, at = place(x, y0, zz), H = 1.4; BELL.y = D + 1.12;
  const block = (w, h, d, X, Y, Z, c, kind) => z.m.add(new T.BoxGeometry(w, h, d).translate(X, Y, Z), c, at, kind), solid = (h, a, b) => boxes.push({ x0: x - h, x1: x + h, y0: y0 + a, y1: y0 + b, z0: zz - h, z1: zz + h, sound: 'rock' });
  const brick = as(K.stone, (X, Y, Z) => { const row = Math.floor(Y / .19), s = Math.floor((X + Z + row % 2 * .19) / .38), t = .78 + .4 * Math.abs(Math.sin(row * 12.9 + s * 78.2) * 43.7 % 1); return tint.setRGB(.44 * t, .15 * t, .085 * t); });
  const wall = (h, a, b, n) => z.m.add(new T.BoxGeometry(h * 2, b - a, h * 2, n, Math.round((b - a) / .19), n).translate(0, (a + b) / 2, 0), brick, at);
  wall(half, 0, head, 12); solid(half, -.5, head);
  for (let y = .15, i = 0; y < head - .2; y += .31, i++) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const l = i % 2 ? .4 : .26, m = i % 2 ? .26 : .4; block(l, .29, m, a * (half + .03 - l / 2), y, b * (half + .03 - m / 2), CREAM, K.stone); } // corner stones
  for (const [y, h, e] of [[.16, .32, .07], [3.3, .16, .06], [head - .1, .2, .12]]) block((half + e) * 2, h, (half + e) * 2, 0, y, 0, CREAM, K.stone);
  // arched windows with a warm light behind them, and the door
  const arch = (w, h, d) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, PI, false); s.lineTo(-w / 2, 0); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }); };
  const on = (g, a, Y, c, kind, out = half) => z.m.add(g.translate(0, Y, out - .02).rotateY(a), c, at, kind);
  for (const a of SIDES) { for (const Y of a ? [1.2, 4.1] : [3.9]) { on(arch(.7, 1.25, .06), a, Y - .08, CREAM, K.stone); on(arch(.54, 1.1, .08), a, Y, 0x2a1a12, K.wood); on(arch(.46, 1.02, .09), a, Y + .02, 0xffcf6a, K.plastic); for (const X of [-.02, .02]) on(new T.BoxGeometry(.03, 1, .06).translate(X, .5, .05), a, Y + .04, WOOD, K.wood); on(new T.BoxGeometry(.5, .035, .06).translate(0, .5, .05), a, Y, WOOD, K.wood); } }
  on(arch(1.16, 1.98, .07), 0, 0, CREAM, K.stone); on(arch(.96, 1.86, .1), 0, 0, as(K.wood, X => Math.floor((X + 9) / .16) % 2 ? 0x7a4a26 : 0x6a3e1e), K.wood); for (const Y of [.45, 1.3]) on(new T.BoxGeometry(.9, .07, .03).translate(0, 0, .1), 0, Y, 0x2a2420, K.steel); ball(z.s, x + .3, y0 + .92, zz + half + .12, .05, GOLD, 1, 10);

  // the ramp, like the one around the old tree, and the balcony: the ramp goes on, wide and level, around the front
  const T0 = .75, END = TAU - 1.94, FLAT = 3.55, STEP = TAU / 26, up = END + TAU - T0, N0 = Math.round(up / STEP), N = N0 + Math.round(FLAT / STEP), step = i => i <= N0 ? T0 + i / N0 * up : END + TAU + (i - N0) / (N - N0) * FLAT, Y = i => i >= N0 ? D : lerp(ground(x + Math.sin(T0) * way, zz + Math.cos(T0) * way) + .02, D, i / N0), IN = -wide, OUT = i => wide + .42 * T.MathUtils.smoothstep(i, N0 - 1, N0 + 2);
  const spot = (i, off = 0, h = 0) => { const a = step(i), q = way + off; return v(x + Math.sin(a) * q, Y(i) + h, zz + Math.cos(a) * q); };
  const hexa = (p, col) => { const g = new T.BufferGeometry(), P = []; for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [6, 7, 3, 2], [5, 6, 2, 1], [7, 4, 0, 3]]) for (const i of [0, 1, 2, 0, 2, 3]) P.push(...p[f[i]].toArray()); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); z.m.add(g, col); };
  const rail = (a, b) => { tube(z.s, [a, b], .032, () => GOLD, 6); shapes.push(rod(a, b, .035)); };
  for (let i = 0; i < N; i++) {
    const o = OUT(i + .5), mid = (o + IN) / 2, a = spot(i, mid), b = spot(i + 1, mid), d = b.clone().sub(a).normalize().multiplyScalar(.09); shapes.push(plank(a.clone().sub(d), b.clone().add(d), o - IN)); // what you stand on
    for (let j = 0; j < 3; j++) { const t0 = (j + .04) / 3, t1 = (j + .96) / 3, q = (t, off, h) => spot(i, off, h).lerp(spot(i + 1, off, h), t), s = R(.85, 1.15), dn = -.08; hexa([q(t0, IN, 0), q(t0, o, 0), q(t1, o, 0), q(t1, IN, 0), q(t0, IN, dn), q(t0, o, dn), q(t1, o, dn), q(t1, IN, dn)], as(K.wood, () => tint.setRGB(.36 * s, .205 * s, .1 * s))); }
    if (i % 3 === 1 && !(Y(i) < 4 && Math.abs(step(i) - TAU) < .75)) { /* not across the board over the door */ const p = spot(i, o - .1, -.09), a = step(i), k = half / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))); stick(z.m, p, v(x + Math.sin(a) * k, p.y - .75, zz + Math.cos(a) * k), .05, WOOD, 5); }
    if (i % 2 === 0) { const p = spot(i, o - .04, -.08), e = spot(i, o - .04, .64); stick(z.m, p, e, .038, CREAM, 6); ball(z.s, e.x, e.y + .04, e.z, .06, GOLD, 1, 8); }
    rail(spot(i, OUT(i) - .04, .58), spot(i + 1, OUT(i + 1) - .04, .58)); { const l = spot(i + .5, o - .04, .5); z.l.add(l.x, l.y, l.z, WARM[0], .026); }
  }
  { const a = spot(N, IN, .58), b = spot(N, OUT(N) - .04, .58); rail(a, b); for (const p of [a, b]) { stick(z.m, p.clone().setY(D - .08), p, .038, CREAM, 6); ball(z.s, p.x, p.y + .05, p.z, .06, GOLD, 1, 8); } } // the balcony ends here

  // the head with a clock on each side
  z.m.add(new T.CylinderGeometry(H * 1.55, half * 1.5, .5, 4, 1).rotateY(PI / 4).translate(0, head + .2, 0), CREAM, at, K.stone); wall(H, head + .4, roof, 14); solid(H + .1, head, roof + .2);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { block(.3, roof - head - .4, .3, a * H, (roof + head + .4) / 2, b * H, CREAM, K.stone); z.s.add(new T.ConeGeometry(.17, .75, 8).translate(a * (H + .1), roof + .72, b * (H + .1)), GOLD, at); block(.34, .2, .34, a * (H + .1), roof + .3, b * (H + .1), CREAM, K.stone); ball(z.s, x + a * (H + .1), y0 + roof + 1.13, zz + b * (H + .1), .07, GOLD, 1, 8); }
  block(H * 2 + .5, .22, H * 2 + .5, 0, roof + .1, 0, CREAM, K.stone);
  for (const a of SIDES) { z.s.add(new T.TorusGeometry(1.1, .085, 10, 44).translate(0, CLOCKY, H + .05).rotateY(a), GOLD, at); z.s.add(new T.BoxGeometry(2.5, .74, .08).translate(0, SCREENY, H + .02).rotateY(a), GOLD, at); }
  { const prof = [[1.62, .2], [1.2, .75], [.78, 1.45], [.42, 2.1], [.16, tip - roof]].map(([r, y]) => new T.Vector2(r * 1.414, y)), g = new T.LatheGeometry(prof, 4).rotateY(PI / 4).toNonIndexed(); g.computeVertexNormals(); z.m.add(g.translate(0, roof, 0), COPPER, at, K.paint); }
  stick(z.s, v(x, y0 + tip - .1, zz), v(x, y0 + top + .3, zz), .045, GOLD, 8); ball(z.s, x, y0 + top + .34, zz, .09, GOLD, 1, 10); for (const h of [tip, top + .1]) z.s.add(new T.TorusGeometry(.13, .03, 6, 14).rotateX(PI / 2).translate(0, h, 0), GOLD, at);
  // the frame of the board over the door, and the arm that holds the bell
  z.s.add(new T.BoxGeometry(2.14, .66, .08).translate(0, BOARDY, half + .06), GOLD, at); stick(z.m, v(x, BELL.y + .36, zz + half), v(x, BELL.y + .36, BELL.z + .16), .045, 0x2a2420, 6); stick(z.m, v(x, BELL.y + .02, zz + half), v(x, BELL.y + .34, BELL.z - .1), .03, 0x2a2420, 6);
  return { y0, path: Array.from({ length: N + 1 }, (_, i) => spot(i)) };
}
const CLOCKY = 9.62, SCREENY = 8.12, BOARDY = 2.5;

// ---- the countdown and the clocks are two pictures, used by everything that shows the time
function pictures() {
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return [c.getContext('2d'), t]; };
  const [g, count] = make(768, 192), [f, dial] = make(512, 512); let shown = '';
  function draw(s) { // only when something on it changes, once a second
    const p = parts(s), last = s > 0 && Math.ceil(s) <= 10, over = s <= 0, key = over ? 'new' + Math.floor(-s / 3) % 2 : p.join(); if (key === shown) return; shown = key;
    g.fillStyle = over ? '#5a0f2c' : '#0b1430'; g.fillRect(0, 0, 768, 192); g.strokeStyle = '#ffffff14'; g.lineWidth = 2; for (let x = 0; x < 768; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 192); g.stroke(); } g.textAlign = 'center'; g.textBaseline = 'middle';
    const say = (t, x, y, px, c, w) => { g.font = `400 ${px}px ${FONT}`; g.fillStyle = c; g.fillText(t, x, y, w); };
    if (over) { const a = key.endsWith('1'); say(a ? 'HAPPY NEW YEAR!' : String(YEAR), 384, 102, a ? 100 : 180, '#ffd84a', 730); } else if (last) say(String(Math.ceil(s)), 384, 104, 190, '#ffd84a', 700);
    else { say(`TIME UNTIL ${YEAR}`, 384, 26, 34, '#ffffff', 700); p.forEach((n, i) => { const x = 105 + i * 186; say(String(n).padStart(2, '0'), x, 100, 116, '#ffd84a', 160); say(['DAYS', 'HOURS', 'MIN', 'SEC'][i], x, 172, 28, '#cfe0ff', 160); if (i) say(':', x - 93, 94, 80, '#ffd84a'); }); } count.needsUpdate = true;
  }
  function face() { f.fillStyle = '#fbf4e2'; f.fillRect(0, 0, 512, 512); f.save(); f.translate(256, 256); f.textAlign = 'center'; f.textBaseline = 'middle'; f.strokeStyle = '#3a2418'; f.lineWidth = 5; f.beginPath(); f.arc(0, 0, 236, 0, TAU); f.stroke(); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, l = i % 5 ? 10 : 24; f.lineWidth = i % 5 ? 4 : 10; f.beginPath(); f.moveTo(Math.sin(a) * 232, Math.cos(a) * 232); f.lineTo(Math.sin(a) * (232 - l), Math.cos(a) * (232 - l)); f.stroke(); } f.font = `400 62px ${FONT}`; f.fillStyle = '#3a2418'; for (let i = 1; i < 13; i++) f.fillText(i, Math.sin(i / 12 * TAU) * 172, -Math.cos(i / 12 * TAU) * 172 + 3); f.fillStyle = '#c4613a'; f.font = `400 30px ${FONT}`; f.fillText("ST. MONK'S", 0, 74); f.restore(); dial.needsUpdate = true; }
  face(); draw(left()); document.fonts?.load(`62px "Lilita One"`).then(() => { face(); shown = ''; draw(left()); }).catch(() => {}); return { count, dial, draw };
}

// ---- small things that move on the graphics card: every speck is a square that turns to you
const cards = (n, fill) => { const P = [], C = [], X = [], I = []; for (let i = 0; i < n; i++) { const [p, x] = fill(i); for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...p); C.push(...c); X.push(...x); } const b = i * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('corner', new T.Float32BufferAttribute(C, 2)); g.setAttribute('more', new T.Float32BufferAttribute(X, 4)); g.setIndex(I); return g; };
const SLOTS = 12, EACH = LITE ? 80 : 170, EVERY = .4, RISE = 1.3, V3 = q => `vec3(${q.map(n => n.toFixed(2)).join()})`;
function fireworks() {
  const g = cards(SLOTS * EACH, i => { const u = Math.random() * 2 - 1, a = Math.random() * TAU, k = Math.sqrt(1 - u * u); return [[Math.cos(a) * k, u, Math.sin(a) * k], [Math.floor(i / EACH), Math.random(), (i % EACH) / EACH, Math.random()]]; });
  const U = { uNow: { value: 0 }, uAt: { value: Array.from({ length: SLOTS }, () => new T.Vector4(0, 0, 0, -99)) }, uHue: { value: Array.from({ length: SLOTS }, () => new T.Vector4()) } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: U, vertexShader: `uniform float uNow;uniform vec4 uAt[${SLOTS}],uHue[${SLOTS}];attribute vec2 corner;attribute vec4 more;varying vec2 u;varying vec3 c;
    void main(){int s=int(more.x+.5);vec4 at=uAt[s],hue=uHue[s];float age=uNow-at.w,a=age-${RISE.toFixed(2)},size=.3,f;vec3 p=at.xyz;u=corner;
      if(a<0.){float k=clamp(age/${RISE.toFixed(2)}-more.z*.22,0.,1.);p.y=mix(1.,at.y,1.-(1.-k)*(1.-k));f=more.z<.3&&age>0.?1.-more.z*3.:0.;c=vec3(1.,.75,.35)*f;size=.2;}
      else{float ring=step(1.5,hue.w)*step(hue.w,2.5),willow=step(2.5,hue.w);vec3 d=position;d.y*=mix(1.,.12,ring);d=mix(d*(.55+.45*more.y),normalize(d),max(ring,step(hue.w,.5)*.85));
        p+=d*(ring>.5?11.:9.)*(1.-exp(-2.3*a))+vec3(0.,-(.7+1.2*willow)*a*a,0.);float life=mix(2.1,2.8,willow);f=(1.-smoothstep(life*.45,life,a+more.w*.4))*(1.-.45*step(1.1,a)*step(.5,fract(more.y*7.+uNow*3.)));c=mix(hue.rgb,more.w>.72?vec3(1.,.95,.8):hue.rgb,.85)*f*1.6+vec3(1.,.9,.7)*.22*exp(-a*8.);size=.2+.22*more.y;}
      vec4 m=viewMatrix*vec4(p,1.);m.xy+=corner*size*(1.+max(0.,-m.z-25.)*.012);gl_Position=f<=.003?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
  fragmentShader: 'varying vec2 u;varying vec3 c;void main(){float d=max(0.,1.-dot(u,u));gl_FragColor=vec4(c*(d*d*.55+pow(d,6.)*.6),1.);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; m.name = 'fireworks';
  const h = (n, k) => { const s = Math.sin(n * 91.7 + k * 47.3) * 43758.5453; return s - Math.floor(s); }, HUES = [[1, .42, .05], [1, .05, .07], [.06, .2, 1], [.08, .85, .16], [.48, .08, 1], [1, .1, .35], [1, .16, .02]], was = new Array(SLOTS).fill(-1), popped = new Array(SLOTS).fill(true);
  // Which rocket flies when follows from the time alone, so all players see the same fireworks. t: seconds since midnight
  return { mesh: m, update(t, calm, onBurst) { const live = t > 0 && t < SHOW + 3; m.visible = live; if (!live) return; U.uNow.value = t; const n = Math.floor(t / EVERY); for (let k = Math.max(0, n - SLOTS + 1); k <= n; k++) { const s = k % SLOTS; if (was[s] !== k) { was[s] = k; const at = k * EVERY, busy = at < 45 || at % 60 > 45 || at > SHOW - 30, go = at < SHOW && (!calm || k % 4 === 0) && (busy || k % 3 === 0), a = h(k, 1) * TAU, q = k % 5 ? 26 + h(k, 2) * 26 : 9 + h(k, 2) * 8, hue = HUES[Math.floor(h(k, 5) * HUES.length)]; U.uAt.value[s].set(TOWER.x + Math.sin(a) * q, 25 + h(k, 3) * 13, TOWER.z + Math.cos(a) * q, go ? at : -99); U.uHue.value[s].set(...hue, Math.floor(h(k, 4) * 4)); popped[s] = !go; } if (!popped[s] && t > k * EVERY + RISE) { popped[s] = true; if (t < k * EVERY + RISE + .5) onBurst(U.uAt.value[s]); } } } };
}
function confetti() { // around you, wherever you are. The amount goes from 0 to 1
  const S = v(16, 8, 16), g = cards(LITE ? 350 : 800, () => [[Math.random(), Math.random(), Math.random()], [Math.random(), Math.random(), Math.floor(Math.random() * 5), Math.random()]]), U = { uT: { value: 0 }, uEye: { value: v() }, uOn: { value: 0 }, uHue: { value: PARTY.map(c => new T.Color(c)) } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: U, vertexShader: `uniform float uT,uOn;uniform vec3 uEye,uHue[5];attribute vec2 corner;attribute vec4 more;varying vec4 c;const vec3 S=${V3(S.toArray())};
    void main(){vec3 p=position*S;p.y-=uT*(.75+.5*more.x);p.x+=sin(uT*1.3+more.y*40.)*.35;p.z+=cos(uT*1.1+more.x*60.)*.35;p=mod(p-uEye,S)-S*.5+uEye;float a=uT*(2.+3.*more.w)+more.x*30.,b=uT*1.1+more.y*20.,k=cos(a);vec2 q=corner*vec2(.035*k,.022);q=mat2(cos(b),sin(b),-sin(b),cos(b))*q;vec4 m=viewMatrix*vec4(p,1.);float d=-m.z;
      c=vec4(uHue[int(more.z+.5)]*(.72+.4*abs(k)),(1.-smoothstep(6.,8.,d))*smoothstep(.4,1.,d));m.xy+=q*length(viewMatrix[0].xyz);gl_Position=more.y>uOn||c.a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m;}`, fragmentShader: 'varying vec4 c;void main(){gl_FragColor=c;\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; m.name = 'confetti'; return { mesh: m, U };
}
function dripping(list) { // [x, y from, z, y to]: drops that let go of icicles, roofs and leaves
  const g = cards(list.length, i => { const [x, y, z, to] = list[i]; return [[x, y, z], [y - to, Math.random(), .28 + Math.random() * .45, 0]]; }), m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time }, vertexShader: `uniform float uT;attribute vec2 corner;attribute vec4 more;varying vec2 u;varying float a;void main(){float t=fract(uT*more.z+more.y)/more.z,f=max(0.,t-.5),y=4.9*f*f;u=corner;vec4 m=viewMatrix*vec4(position-vec3(0.,y,0.),1.);a=y<more.x?(1.-smoothstep(12.,16.,-m.z)):0.;m.xy+=corner*vec2(.011,.018+.035*min(1.,f*2.))*min(1.,t*3.);gl_Position=a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m;}`, fragmentShader: 'varying vec2 u;varying float a;void main(){float d=1.-dot(u,u);if(d<=0.)discard;gl_FragColor=vec4(.80,.92,1.,a*(.45+.5*d));}' })); g.computeBoundingSphere(); m.renderOrder = 4; m.name = 'drips'; return m;
}
const dusk = { value: 0 };
function puddles(list, ground) { // [x, z, r, how much longer than wide]: melted snow that mirrors the sky, with rings where drops fall
  const P = [], A = [], I = []; for (const [x, z, r, l = 1, turn = 0] of list) { const n = P.length / 3, c = Math.cos(turn), s = Math.sin(turn), add = (q, k) => { const a = k / 24 * TAU, w = q * r * (1 + .16 * Math.sin(a * 3 + x) + .09 * Math.sin(a * 5 + z)), X = Math.cos(a) * w * l, Z = Math.sin(a) * w, px = x + X * c - Z * s, pz = z + X * s + Z * c; P.push(px, ground(px, pz) + .018, pz); A.push(q); }; add(0, 0); for (let j = 1; j < 4; j++) for (let k = 0; k < 24; k++) add(j / 3, k); for (let k = 0; k < 24; k++) { const b = (k + 1) % 24; I.push(n, n + 1 + b, n + 1 + k); for (let j = 0; j < 2; j++) { const o = n + 1 + j * 24; I.push(o + k, o + b, o + 24 + k, o + b, o + 24 + b, o + 24 + k); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(A, 1)); g.setIndex(I); const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uT: time, uNight: dusk }, vertexShader: 'attribute float edge;varying float e;varying vec3 w;void main(){e=edge;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uT,uNight;varying float e;varying vec3 w;
    void main(){vec3 to=cameraPosition-w;float far=length(to);to/=far;vec2 q=w.xz*1.6,i=floor(q),f=fract(q)-.5;float h=fract(sin(dot(i,vec2(12.99,78.23)))*43758.5),t=fract(uT*.45+h),d=length(f-(h-.5)*.4),r=sin((d-t*.6)*46.)*exp(-pow((d-t*.6)*11.,2.))*(1.-t)*step(d,.5)*(1.-smoothstep(5.,14.,far));
      vec3 n=normalize(vec3((d>0.?f/d:vec2(0.))*r*.35+vec2(sin(q.x*2.+uT*.6),cos(q.y*2.3+uT*.5))*.012,1.).xzy);float k=pow(1.-clamp(dot(n,to),0.,1.),3.);vec3 day=mix(vec3(.10,.09,.07),vec3(.56,.78,.92),.25+.75*k),dark=mix(vec3(.02,.025,.05),vec3(.20,.20,.38),.2+.8*k);vec3 c=mix(day,dark,uNight);
      float s=max(dot(reflect(-to,n),normalize(vec3(.55,.75,.35))),0.);c+=mix(vec3(1.,.9,.65),vec3(.5,.6,.9),uNight)*(pow(s,260.)*1.8+pow(s,24.)*.14);gl_FragColor=vec4(c,(.62+.35*k)*(1.-smoothstep(.72,1.,e)));
      #include <colorspace_fragment>
    }` })); m.renderOrder = 1; m.name = 'puddles'; return m;
}

export function build(scene, { colliders, canopies, boxes, shapes, ropes, ground, offPath, byRiver }) {
  const group = new T.Group(); group.name = 'new year'; scene.add(group); const mid = zone(), out = zone(), home = zone(), shop = zone(), keep = [], room = (x, z, r) => keep.push({ x, z, r }), drops = [], pools = [];
  const trees = colliders.filter(c => c.top === 1e3 && c.climbTo && c.climbTo < 1e3 && !inFacility(c.x, c.z)), clear = (x, z, r) => !byRiver(x, z) && !inFacility(x, z, r) && !inShop(x, z, r) && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + r) && !boxes.some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) && !shapes.some(s => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r && s.y0 < ground(x, z) + 1.5) && !keep.some(k => Math.hypot(k.x - x, k.z - z) < k.r + r);
  const { y0, path } = tower(mid, { shapes, boxes, ground }); room(TOWER.x, TOWER.z, 1.7); for (const q of path) if (q.y < ground(q.x, q.z) + 1) room(q.x, q.z, .72);

  // ---- the year in big gold numbers with bulbs, in front of the tower
  { const seg = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'gfabcd' }, w = .58, h = 1.36, L = { a: [0, h, w, h], b: [w, h, w, h / 2], c: [w, h / 2, w, 0], d: [0, 0, w, 0], e: [0, 0, 0, h / 2], f: [0, h / 2, 0, h], g: [0, h / 2, w, h / 2] }, Z = 6.3, y = ground(.6, Z) + .28;
    [...String(YEAR)].forEach((n, i) => { const x0 = .6 - 1.84 + i * 1.03; for (const s of seg[n]) { const [a, b, c, d] = L[s], p = v(x0 + a, y + b, Z), q = v(x0 + c, y + d, Z); tube(out.s, [p, q], .115, () => GOLD, 8); for (const e of [p, q]) ball(out.s, e.x, e.y, e.z, .118, GOLD, 1, 10); const m = Math.round(p.distanceTo(q) / .17); for (let k = 0; k <= m; k++) for (const o of [.12, -.12]) out.l.add(lerp(p.x, q.x, k / m), lerp(p.y, q.y, k / m), Z + o, WARM[0], .024, .12); } });
    out.m.add(new T.BoxGeometry(4.4, .3, .6), CREAM, place(.6, y - .25, Z), K.stone); boxes.push({ x0: -1.4, x1: 2.6, y0: y - .5, y1: y + h + .1, z0: Z - .14, z1: Z + .14, sound: 'metal', low: true }, { x0: -1.6, x1: 2.8, y0: y - .5, y1: y - .1, z0: Z - .3, z1: Z + .3, sound: 'rock', low: true }); room(.6, Z, 1); room(-.8, Z, .9); room(2, Z, .9); }

  // ---- strings of golden bulbs from tree to tree and along every rope
  const by = (x, z) => trees.reduce((b, c) => Math.hypot(c.x - x, c.z - z) < Math.hypot(b.x - x, b.z - z) ? c : b), LOOP = [[-8.4, 4.6], [-4.6, -5.6], [5.4, -7.4], [8.6, 3.2], [1.5, 11]].map(p => by(...p)), peg = (c, to, y) => { const d = v(to.x - c.x, 0, to.z - c.z).normalize(); return v(c.x + d.x * (c.r + .04), ground(c.x, c.z) + y, c.z + d.z * (c.r + .04)); };
  const wire = (a, b, sag) => { out.l.string(a, b, sag, .5, [WARM[0], 0xfff0c8], .046); let p = a; for (let i = 1; i <= 10; i++) { const t = i / 10, q = a.clone().lerp(b, t); q.y -= sag * 4 * t * (1 - t); stick(out.m, p, q, .009, 0x1c2a1e, 3); p = q; } };
  LOOP.forEach((c, i) => { const d = LOOP[(i + 1) % LOOP.length]; wire(peg(c, d, 3.9), peg(d, c, 3.9), .5); }); { const c = by(1.5, 11); wire(peg(c, { x: -3.4, z: 22.2 }, 3.4), v(-4.2, 3.62, 22.16), .5); wire(peg(c, { x: 3.6, z: 22.2 }, 3.4), v(4.6, 3.62, 22.16), .5); }
  for (const [a, m, b] of ropes) for (const [p, q] of [[a, m], [m, b]]) { const n = Math.max(1, Math.round(p.distanceTo(q) / .6)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; out.l.add(lerp(p.x, q.x, t), lerp(p.y, q.y, t) - .045, lerp(p.z, q.z, t), WARM[0], .026); } }

  // ---- what is left of Christmas: slumped snow monkeys, heaps of slush, puddles, and snow sliding off the roofs
  const slump = (z, x, zz, s, ry, c, k) => { const t = zone(), y = ground(x, zz); snowMonkey(t, 0, 0, 0, s, ry, c); for (const h of [t.m, t.s]) for (let i = 0; i < h.pos.length; i += 3) { const Y = h.pos[i + 1], w = 1 + .55 * (1 - k) * Math.max(0, 1 - Y / s); h.pos[i] = h.pos[i] * w + .14 * (1 - k) * Y * Y + x; h.pos[i + 1] = Y * k + y - .08; h.pos[i + 2] = h.pos[i + 2] * w + zz; } z.m.take(t.m); z.s.take(t.s); colliders.push({ x, z: zz, r: .46 * s, top: y + 1.2 * s * k, climbTo: 0 }); pools.push([x + .1, zz + .1, s * .95, 1.2, x]); room(x, zz, s * .8); };
  slump(out, -5.4, 1.5, 1, 1.2, 0xb3202c, .62); slump(out, -6.3, 2.4, .62, 1, 0x2458b8, .8); slump(out, 4.4, 15.8, 1.05, -2.6, 0x2c7a45, .5); slump(out, 7.8, -23, 1, -.9, 0xb3202c, .7);
  for (let i = 0, n = 0; i < 900 && n < 26; i++) { const a = R(0, TAU), q = Math.sqrt(R()) * 30, x = Math.cos(a) * q, z = -6 + Math.sin(a) * q, r = R(.3, .8); if (offPath(x, z) < .9 || snowField(x, z) < .5 || !clear(x, z, r + .1)) continue; n++; room(x, z, r * .8); out.m.add(new T.SphereGeometry(r, 12, 5, 0, TAU, 0, PI / 2).scale(1, R(.16, .3), R(.7, 1)), WHITE, place(x, ground(x, z) - .05, z, R(0, 6))); if (n % 2) pools.push([x + r * .7, z + r * .5, r * .75, 1.3, R(0, 3)]); }
  for (let i = 0, n = 0; i < 600 && n < 14; i++) { const a = R(0, TAU), q = 3.5 + Math.sqrt(R()) * 20, x = Math.cos(a) * q, z = Math.sin(a) * q, r = R(.35, .85); if (z < -11 || !clear(x, z, r)) continue; n++; pools.push([x, z, r, R(1, 1.6), R(0, 3)]); room(x, z, r * .7); }
  const e0 = F.x0 - .81, e1 = F.x1 + .81, f0 = F.z0 - .81, top = F.h + .44, roof = (z, a, b, dir, ice, floor) => { eaves(z, a, b, dir, .38, ice); const l = a.distanceTo(b); for (let d = .15; d < l; d += R(.3, .7)) { const p = a.clone().lerp(b, d / l).addScaledVector(dir, .035); drops.push([p.x, p.y - .2, p.z, floor ?? ground(p.x, p.z)]); } };
  for (const [a, b] of [[e0, -6.9], [-5.6, -3.9], [2.2, 4.4], [5.6, 8.3]]) roof(home, v(a, top, f0), v(b, top, f0), v(0, 0, -1), true); for (const [a, b] of [[f0 + 1, 27], [29.5, 33]]) roof(home, v(e1, top, a), v(e1, top, b), v(1, 0, 0), true); for (const x of [-7.6, -4.9, 3.3, 7]) pools.push([x, f0 - .1, .55, 1.7]);
  for (let x = e0 + .2, i = 0; x < e1; x += .4, i++) if (Math.abs(x + 1) > 1.3) home.l.add(x, F.h - .1, f0 - .02, i % 3 ? WARM[0] : 0xfff0c8, .05);
  { const sx0 = SHOP.x0 - .61, sx1 = SHOP.x1 + .61, z1 = SHOP.z1 + .61, y = SHOP.y + SHOP.h + .3; roof(shop, v(sx0, y, z1), v(sx0 + 1.3, y, z1), v(0, 0, 1), true); roof(shop, v(sx1 - 1.5, y, z1), v(sx1, y, z1), v(0, 0, 1), true); roof(shop, v(sx0, y, SHOP.z0 + .4), v(sx0, y, z1 - .5), v(-1, 0, 0), true); for (let x = sx0 + .15; x < sx1; x += .32) shop.l.add(x, y - .33, z1 - .04, WARM[0], .042); }
  for (const c of canopies) if (Math.hypot(c.x, c.z + 4) < 22) for (let i = 0; i < 5; i++) { const a = R(0, TAU), q = c.r * R(.4, .9), x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q; if (!inFacility(x, z, .6) && !inShop(x, z, .6)) drops.push([x, c.y - c.ry * .75, z, Math.max(ground(x, z), -.35)]); }
  // where the last snow lies on the ground: long in the shade of the trees, not at the tower and not where everybody walks
  for (const c of trees) shade.push([c.x - 1.1, c.z - .8, 2.1]); bare.push([TOWER.x, TOWER.z, 2.6], [.6, 6.3, 1.4], [-1, 20, 2.2]); for (const [x, z, r] of pools) bare.push([x, z, r * .8]);
  { const g = scene.getObjectByName('ground'), all = g.isMesh ? [g.geometry] : g.children.map(m => m.geometry), p = all[0].attributes.position, s = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); s[i] = byRiver(x, z) && p.getY(i) < 0 ? 0 : snowField(x, z) - .22 * (1 - T.MathUtils.smoothstep(offPath(x, z), .3, 1.4)); } const a = new T.BufferAttribute(s, 1); for (const q of all) q.setAttribute('snow', a); }

  // ---- the lobby: the countdown over the lounge, balloons, garlands and lights
  const hall = zone(), lobby = new T.Group(); lobby.name = 'new year lobby'; scene.add(lobby); const BX = .8, BZ = 32.42, BY = 2.68, BW = 2.5;
  hall.s.add(new T.BoxGeometry(BW + .12, .7, .06), GOLD, place(BX, BY, BZ)); for (const e of [-1, 1]) stick(hall.s, v(BX + e, BY + .3, BZ), v(BX + e, F.h, BZ), .012, GOLD, 5);
  const bunch = (x, y, z, n, spread = .3) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = spread * Math.sqrt((i + .3) / n), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, Yy = y + R(-.22, .22), c = [0xffc52e, 0xf1f3f8, 0x23283a][i % 3], r = R(.13, .17); hall.s.add(new T.SphereGeometry(r, 14, 10).scale(1, 1.18, 1), c, place(X, Yy, Z)); hall.s.add(new T.ConeGeometry(.025, .04, 6), c, place(X, Yy - r * 1.2, Z)); stick(hall.m, v(X, Yy - r * 1.22, Z), v(x, .06, z), .0035, 0xe8e2d2, 3); } ball(hall.s, x, .07, z, .08, GOLD, 1, 10); };
  bunch(8.2, 2.1, 28.9, 9, .42); bunch(8.45, 2, 35.3, 7, .3); /* beside the portals in the east wall, never in front of them */ bunch(-4.6, 2.1, 24.2, 6, .3); bunch(3.4, 2.1, 24, 6, .3);
  for (const z of [26.6, 32.4]) for (const [a, b] of [[-8.9, -6.5], [-6.5, -4.3], [-3.7, -1.5], [-1.5, .8], [.8, 3], [3, 5.3], [5.9, 8.9]]) { const n = 22, A = v(a, 3.15, z), B = v(b, 3.15, z), pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = A.clone().lerp(B, t); p.y -= .16 * 4 * t * (1 - t); return p; }); let k = 0; tube(hall.s, pts, .038, () => k++ % 3 ? GOLD : 0xfff0b0, 6, (_, j) => (k + j) % 2 ? 1.4 : .7); }
  for (let i = 0; i < 7; i++) { const a = F.x0 + .15 + i * 2.53, b = Math.min(a + 2.53, 8.9); if (a < -3 || a > .5) hall.l.string(v(a, 2.8, F.z0 + .07), v(b, 2.8, F.z0 + .07), .13, .22, WARM, .026); hall.l.string(v(a, 2.78, F.z1 - .22), v(b, 2.78, F.z1 - .22), .13, .22, WARM, .026); }
  for (const q of hall.l.list) q[5] *= .5; finish(hall, lobby, false, true);

  // ---- the screens, the clocks and their hands, the bell and the ball
  const pics = pictures(), quad = (list, uv) => { const P = [], U = [], I = []; list.forEach(([x, y, z, w, h, a], i) => { const c = Math.cos(a), s = Math.sin(a); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + p * w / 2 * c, y + q * h / 2, z - p * w / 2 * s); U.push((p + 1) / 2, (q + 1) / 2); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
  const lit = map => new T.MeshBasicMaterial({ map, toneMapped: false }), side = (y, w, h, o) => SIDES.map(a => [TOWER.x + Math.sin(a) * o, y0 + y, TOWER.z + Math.cos(a) * o, w, h, a]);
  group.add(new T.Mesh(quad([...side(SCREENY, 2.36, .6, 1.47), [TOWER.x, y0 + BOARDY, TOWER.z + TOWER.half + .11, 2, .5, 0]]), lit(pics.count))); lobby.add(new T.Mesh(quad([[BX, BY, BZ + .035, BW, .625, 0], [BX, BY, BZ - .035, BW, .625, PI]]), lit(pics.count)));
  { const P = [], U = [], I = []; SIDES.forEach((a, k) => { const n = k * 41, c = Math.cos(a), s = Math.sin(a), put = (p, q) => { P.push(TOWER.x + s * 1.43 + p * 1.08 * c, y0 + CLOCKY + q * 1.08, TOWER.z + c * 1.43 - p * 1.08 * s); U.push(.5 + p / 2, .5 + q / 2); }; put(0, 0); for (let i = 0; i < 40; i++) { put(Math.cos(i / 40 * TAU), Math.sin(i / 40 * TAU)); I.push(n, n + 1 + i, n + 1 + (i + 1) % 40); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); group.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: pics.dial, color: 0xf4ecd8 }))); }
  const hands = new T.InstancedMesh(new T.BoxGeometry(1, 1, .03).translate(0, .42, 0), new T.MeshBasicMaterial({ color: 0x2a1a12 }), 12), M = new T.Matrix4(), E = new T.Euler(0, 0, 0, 'YXZ'), Q = new T.Quaternion(), at = v(), size = v(); { const c = v(TOWER.x, y0 + CLOCKY, TOWER.z); hands.boundingSphere = new T.Sphere(c, 3); hands.boundingBox = new T.Box3(c.clone().subScalar(3), c.clone().addScalar(3)); } hands.count = 12; group.add(hands);
  function tell() { const s = now() / 1000 - 6 * 3600, turn = [s / 43200, s / 3600, s / 60]; SIDES.forEach((a, k) => turn.forEach((t, i) => { const o = 1.46 + i * .022; E.set(0, a, -(t % 1) * TAU); Q.setFromEuler(E); at.set(TOWER.x + Math.sin(a) * o, y0 + CLOCKY, TOWER.z + Math.cos(a) * o); size.set([.11, .07, .025][i], [.62, .92, .98][i], 1); hands.setMatrixAt(k * 3 + i, M.compose(at, Q, size)); })); hands.instanceMatrix.needsUpdate = true; } // the time in US Central
  const shiny = new T.MeshLambertMaterial({ color: 0xffc040, emissive: 0x5a3400, flatShading: false }), bell = new T.Group(); bell.position.set(BELL.x, BELL.y + .33, BELL.z); { const prof = [[0, 0], [.07, 0], [.12, -.05], [.145, -.2], [.19, -.34], [.24, -.4], [.225, -.415], [.12, -.3], [0, -.28]].map(([r, y]) => new T.Vector2(r, y)).reverse(), m = new T.Mesh(new T.LatheGeometry(prof, 22), shiny), c = new T.Mesh(new T.SphereGeometry(.05, 10, 8).translate(0, -.42, 0), shiny); m.castShadow = true; bell.add(m, c); } group.add(bell);
  const orb = new T.Group(); { const h = zone(), g = new T.IcosahedronGeometry(.52, 2); h.s.add(g, () => PARTY[R() < .5 ? 0 : R() < .6 ? 1 : Math.floor(R(0, 5))], undefined, K.plastic); for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + .5) / 46, r = Math.sqrt(1 - y * y), a = i * 2.39996; h.l.add(Math.cos(a) * r * .54, y * .54, Math.sin(a) * r * .54, i % 3 ? WARM[0] : 0xffffff, .035, .3); } finish(h, orb, false, true); } orb.position.set(TOWER.x, 0, TOWER.z); orb.name = 'the ball'; group.add(orb);

  for (const z of [mid, out, home, shop]) finish(z, group, z === mid || z === out && !LITE); group.add(dripping(drops), puddles(pools, ground)); const rockets = fireworks(), paper = confetti(); scene.add(rockets.mesh, paper.mesh); // both are placed around you, not in a part of the map

  const S = { night: night(left()), left: left(), bell: 0, party: 0 }, near = v(), say = [[3600, 'One hour until the new year!'], [600, 'Ten minutes until the new year! Come to the clocktower'], [60, 'One minute! The ball drops at the clocktower']]; let was = S.left, sec = null, tolled = 12, tollT = 0;
  return {
    S, group, lobby, keep, bell: BELL, tower: TOWER, y0, path, pools, song: NEWYEAR,
    // Every picture, wherever you are. news(title, text, short): tells the player. count(n): each of the last ten seconds
    tick({ news, count }) {
      const s = S.left = left(); S.night = night(s); melt.value = snowLeft(s); dusk.value = S.night; const passed = t => was > t && s <= t && was - s < 20;
      for (const [t, text] of say) if (passed(t)) news('NEW YEAR\'S EVE', text); if (passed(0)) { news(`HAPPY NEW YEAR!`, `Happy New Year ${YEAR}, monkeys!`); tolled = 0; tollT = .2; } const n = Math.ceil(s); if (n !== sec) { if (n > 0 && n <= 10 && sec !== null) count(n); sec = n; } was = s;
    },
    update(dt, { t, P, hands: hold, head, calm, play }) {
      const s = S.left; time.value = calm ? 0 : t; pics.draw(s); tell(); // the ball comes down in the last minute, and stays down
      orb.position.y = y0 + lerp(TOWER.tip + .75, TOWER.top - .5, clamp(s / 60, 0, 1)); if (!calm) orb.rotation.y = t * .5; orb.scale.setScalar(s <= 0 && s > -SHOW && !calm ? 1.25 + .08 * Math.sin(t * 3) : 1);
      rockets.update(-s, calm, p => play('boom', { at: [p.x, p.y, p.z], vol: .3 + .2 * Math.random(), rate: 1.1 + Math.random() * .5, to: 'jungle', ref: 18 })); if (tolled < 12 && (tollT -= dt) < 0) { tolled++; tollT = 1.9; play('chime', { at: [TOWER.x, y0 + CLOCKY, TOWER.z], vol: .8, rate: .42, ref: 14 }); }
      S.bell = Math.max(0, S.bell - dt); bell.rotation.x = calm ? 0 : Math.sin(S.bell * 7) * .11 * S.bell; if (S.bell < 3.5 && Math.hypot(P.pos.x - BELL.x, P.pos.z - BELL.z) < 2 && Math.abs(P.pos.y - BELL.y) < 2) { let hit = head.distanceTo(BELL) < .5 || near.copy(P.pos).setY(P.pos.y + .75).distanceTo(BELL) < .95; for (const h of hold) if (h.live !== false && h.pos.distanceTo(BELL) < .42) hit = true; if (hit) { S.bell = 5; S.party = 7; play('chime', { at: BELL.toArray(), vol: .9, rate: .6, ref: 8 }); play('pop', { vol: .4 }); } }
      S.party = Math.max(0, S.party - dt); const want = s <= 0 && s > -120 ? 1 : s <= 0 && s > -SHOW ? .35 : S.party > 0 ? .45 : 0, U = paper.U; U.uOn.value += (want - U.uOn.value) * Math.min(1, dt * 1.5); paper.mesh.visible = !calm && U.uOn.value > .01; U.uT.value = t; U.uEye.value.copy(head);
    },
    away() { rockets.mesh.visible = paper.mesh.visible = false; }, // you are in a level
  };
}
export const createCarols = o => box({ ...o, song: NEWYEAR }); // Auld Lang Syne from the tower
