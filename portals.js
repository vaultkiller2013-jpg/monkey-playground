// The portal room: a hall with a portal to every level. Each one is chained up until you have got to that level by yourself.
// The way in is the portal in the lobby. portals-plan.js says where everything is, and frames.js makes the frames.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { O, A, SIDE, WALLS, LEVELS, HOME, LOBBY, ARRIVE, BOARD, BENCHES, inPortals } from './portals-plan.js';
import { frame, texture, lay, edge } from './frames.js';
import { NOISE, soft as cushion } from './dream.js';
import { F1, F2 } from './panel.js';
import { DOOR, BACK, OUTS } from './arena-plan.js';
import { XMAS } from './xmas-plan.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep } = T.MathUtils, TAU = Math.PI * 2, TOP = 4.7, MID = 1.485; // the ceiling you see, and where the padlock hangs
const M4 = (x, y, z, ry = 0, rx = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), turnOf = q => Math.atan2(q.dx, q.dz);

// ---- pictures: signs, the notes on locked portals, and the big board. x, y, width, height
const W = 2048, HH = 1024, PART = { ...Object.fromEntries(LEVELS.flatMap((l, i) => [['s' + i, [0, i * 128, 512, 128]], ['n' + i, [512, i * 192, 512, 192]]])), room: [0, 512, 512, 128], lobby: [0, 640, 512, 128], board: [1024, 0, 1024, 768] };
const INK = '#2b2118', CREAM = '#f7ead0', GOLD = '#f2b632', GREEN = '#1f6b45', RED = '#b8432c';
const STYLE = [['#3a4044', '#ffb34a', '#e9e4d6'], ['#24331f', '#9dffd6', '#dff0d8'], ['#5a3518', '#ffd27a', '#fff1d6'], ['#f4f8fc', '#4c7296', '#8a6fa8']];
function draw(g, got, pass) {
  const card = (k, c, r = 18, line = GOLD) => { const [x, y, w, h] = PART[k]; g.save(); g.translate(x, y); g.clearRect(0, 0, w, h); g.fillStyle = c; g.beginPath(); g.roundRect(0, 0, w, h, 0); g.fill(); g.strokeStyle = line; g.lineWidth = 6; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, r); g.stroke(); return [w, h]; };
  const text = (s, x, y, px, c, f = F1, max, al = 'center') => { g.font = `${f === F1 ? 400 : 800} ${px}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
  LEVELS.forEach((l, i) => {
    const [bg, a, b] = STYLE[i]; let [w, h] = card('s' + i, bg, 14, a); text(l.name, w / 2, 50, 60, a, F1, 460); text(l.what, w / 2, 97, 28, b, F2, 460); g.restore();
    [w, h] = card('n' + i, CREAM, 14, RED); g.fillStyle = RED; g.fillRect(16, 16, w - 32, 50); text('LOCKED', w / 2, 43, 38, CREAM); text(l.how[0], w / 2, 100, 31, INK, F2, 460); text(l.how[1], w / 2, 142, 31, INK, F2, 460); g.restore();
  });
  let [w] = card('room', GREEN, 14); text('PORTAL ROOM', w / 2, 66, 62, CREAM, F1, 460); g.restore(); [w] = card('lobby', GREEN, 14); text('BACK TO THE LOBBY', w / 2, 66, 48, CREAM, F1, 460); g.restore();
  [w] = card('board', '#143c33', 26); const n = got.filter(Boolean).length; text('PORTAL ROOM', w / 2, 82, 92, GOLD); text(n === LEVELS.length ? 'You found them all!' : `${n} of ${LEVELS.length} portals found. Get to a level once to unlock it`, w / 2, 154, 34, CREAM, F2, 940);
  LEVELS.forEach((l, i) => { const y = 200 + i * 132, on = got[i]; g.fillStyle = on ? '#1f6b45' : '#0e2a25'; g.beginPath(); g.roundRect(40, y, w - 80, 118, 18); g.fill(); g.strokeStyle = on ? GOLD : '#46645a'; g.lineWidth = 3; g.stroke();
    g.fillStyle = on ? GOLD : '#46645a'; g.beginPath(); g.arc(104, y + 59, 36, 0, 7); g.fill(); if (on) { g.strokeStyle = GREEN; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(86, y + 60); g.lineTo(100, y + 74); g.lineTo(124, y + 44); g.stroke(); } else { g.strokeStyle = '#0e2a25'; g.lineWidth = 7; g.beginPath(); g.arc(104, y + 52, 11, Math.PI, 0); g.stroke(); g.fillStyle = '#0e2a25'; g.fillRect(87, y + 52, 34, 26); }
    text(l.name, 164, y + 40, 48, on ? CREAM : '#c4d2ca', F1, 360, 'left'); text(l.what, 164, y + 86, 28, on ? '#cfe6d4' : '#8fa89d', F2, 360, 'left'); if (on) text('UNLOCKED', w - 210, y + 60, 46, GOLD, F1, 300); else { text(pass ? 'NOT FOUND YET, STAFF PASS' : l.how[0], w - 250, y + (pass ? 60 : 40), 28, CREAM, F2, 400); if (!pass) text(l.how[1], w - 250, y + 80, 28, CREAM, F2, 400); } }); g.restore();
}
function floorPicture(S) { // seen from above: polished stone chips, brass lines from the middle to every portal, and a compass
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / (A * 2.2), q = (x, z) => [S / 2 + x * k, S / 2 + z * k]; let s = 9; const R = (a, b) => { s = s * 16807 % 2147483647; return a + (b - a) * s / 2147483647; };
  g.fillStyle = '#cdbb98'; g.fillRect(0, 0, S, S); const ring = (r, c1) => { g.fillStyle = c1; g.beginPath(); g.arc(S / 2, S / 2, r * k, 0, 7); g.fill(); }, line = (r, w, c1 = '#c4933a') => { g.strokeStyle = c1; g.lineWidth = w * k; g.beginPath(); g.arc(S / 2, S / 2, r * k, 0, 7); g.stroke(); }; ring(5.1, '#2e6a55'); ring(4.7, '#d9c9a6'); ring(1.75, '#2e6a55');
  for (let i = 0; i < 26000; i++) { g.fillStyle = ['#8a5a3c55', '#ffffff55', '#5a4a3a44', '#c4613a44', '#2b4a4044', '#efe0c088'][i % 6]; const x = R(0, S), y = R(0, S), r = R(.006, .030) * k; g.beginPath(); g.ellipse(x, y, r, r * R(.5, 1), R(0, 3), 0, 7); g.fill(); }
  g.lineCap = 'butt'; for (const l of [...LEVELS, HOME]) { const [dx, dz] = [-l.dx, -l.dz], col = l.key ? '#' + new T.Color(l.a).getHexString() : '#2f9a5e'; for (const [w, c1] of [[.42, '#c4933a'], [.34, col], [.05, '#fff4d0']]) { g.strokeStyle = c1; g.lineWidth = w * k; g.beginPath(); g.moveTo(...q(dx * 1.6, dz * 1.6)); g.lineTo(...q(dx * (A - .75), dz * (A - .75))); g.stroke(); } }
  line(5.1, .05); line(4.7, .05); line(1.75, .07); ring(1.5, '#efe2c4'); line(1.5, .04); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? .75 : 1.42, b = .13; for (const e of [-1, 1]) { g.fillStyle = e < 0 ? '#1f5c46' : '#d9a23a'; g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(...q(Math.sin(a + e * b * 1.6) * r * .4, Math.cos(a + e * b * 1.6) * r * .4)); g.lineTo(...q(Math.sin(a) * r, Math.cos(a) * r)); g.fill(); } } ring(.2, '#c4613a'); line(.2, .04);
  g.strokeStyle = '#7a654566'; g.lineWidth = .012 * k; for (let i = -7; i <= 7; i++) { g.beginPath(); g.moveTo(...q(i, -8)); g.lineTo(...q(i, 8)); g.moveTo(...q(-8, i)); g.lineTo(...q(8, i)); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

// The light in an opening. open: 0 while it is locked, 1 when you can go through. pic: a look at the place behind it
const VERT = 'varying vec2 p;varying vec3 e;void main(){p=position.xy;vec4 w=modelMatrix*vec4(position,1.);e=(vec4(cameraPosition-w.xyz,0.)*modelMatrix).xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
export function swirl(o, uT, uSee, pic) {
  const s = new T.Shape(edge(o, .01).map(q => new T.Vector2(q.x, q.y))), u = { uT, uSee, uOpen: { value: 1 }, uFlash: { value: 0 }, uA: { value: new T.Color(o.a) }, uB: { value: new T.Color(o.b) }, uBox: { value: new T.Vector2(o.half, o.h) }, uPic: { value: null }, uHas: { value: 0 } };
  if (pic) new T.TextureLoader().load(new URL(`portals/${pic}.jpg?v=1`, import.meta.url).href, t => { t.colorSpace = T.SRGBColorSpace; u.uPic.value = t; u.uHas.value = 1; }, undefined, () => {}); // without it there is only the swirl
  const m = new T.Mesh(new T.ShapeGeometry(s), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: u, vertexShader: VERT, fragmentShader: `varying vec2 p;varying vec3 e;uniform float uT,uSee,uOpen,uFlash,uHas;uniform vec3 uA,uB;uniform vec2 uBox;uniform sampler2D uPic;${NOISE}
    void main(){vec2 c=(p-vec2(0.,uBox.y*.5))/vec2(uBox.x,uBox.y*.5);vec2 to=e.xy/max(abs(e.z),.3)*.14;float s=0.,T=uT*mix(.25,1.,uOpen);
      for(int i=0;i<3;i++){float k=float(i);vec2 q=c-to*(k+1.)*.6;float r=length(q),a=atan(q.y,q.x);float t=a+log(r+.12)*2.4-T*(.42-.08*k);s+=vn(vec2(cos(t),sin(t))*2.3+vec2(r*3.2+k*7.,T*.14+k*3.))*(.5-.1*k);}
      float r=length(c),rim=smoothstep(.45,1.05,max(abs(c.x),abs(c.y)));vec3 col=mix(uA*.55,uB,smoothstep(.42,.86,s+rim*.12));col+=uB*pow(s,5.)*.5;
      if(uHas>.5){vec2 w=c;float b=(s-.6)*.34*(.35+rim);w+=vec2(cos(s*9.),sin(s*9.))*b*.3-to*vec2(.9,.5);vec3 q=texture2D(uPic,clamp(w*.46*vec2(1.,1.)+.5,.004,.996)).rgb;q=q*1.25+uA*.05;float k=1.-smoothstep(.40,.98,r+(s-.6)*.9);col=mix(col,q,k*.94);}
      float g=dot(col,vec3(.3,.5,.2));vec3 shut=mix(vec3(.018,.024,.028),vec3(.10,.125,.13),smoothstep(.5,.95,s)*(1.-.5*rim));col=mix(shut+uA*.02,col,uOpen);col=mix(col,vec3(1.),uFlash);
      gl_FragColor=vec4(col,mix(1.,smoothstep(.6,1.7,length(e)),uSee));
      #include <colorspace_fragment>
    }` })); m.renderOrder = -.5; return { m, u };
}

export function buildPortals(scene, { lobby, calm, coarse, lite }) { // lobby: what the portal in the lobby is hung on
  const group = new T.Group(), uT = { value: 0 }, uSee = { value: 1 }, spots = []; group.position.set(O.x, 0, O.z); group.visible = false; scene.add(group);
  const local = q => ({ x: q.x - O.x, z: q.z - O.z }), glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(.35, '#ffffff70'); k.addColorStop(1, '#ffffff00'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const sheet = document.createElement('canvas'); sheet.width = W; sheet.height = HH; const art = new T.CanvasTexture(sheet); art.colorSpace = T.SRGBColorSpace; art.anisotropy = 8; const artM = new T.MeshBasicMaterial({ map: art, fog: false }), g2 = sheet.getContext('2d');
  const picture = (k, w, h, m) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv, [x, y, a, b] = PART[k]; for (let i = 0; i < 4; i++) u.setXY(i, (x + 2 + u.getX(i) * (a - 4)) / W, 1 - (y + 2 + (1 - u.getY(i)) * (b - 4)) / HH); return g.applyMatrix4(m); };

  // ---- the light in the room: a ring of lamps under the ceiling, worked out for every corner while the game loads
  const LAMPS = Array.from({ length: 8 }, (_, i) => v(Math.sin((i + .5) * TAU / 8) * 2.5, 4.05, Math.cos((i + .5) * TAU / 8) * 2.5)), d = v(), q = v(), n = v();
  const glowOf = (p, nn, y0 = 0) => { let l = .46 + .10 * nn.y; for (const L of LAMPS) { d.copy(L).sub(p); const r = d.lengthSq(); d.divideScalar(Math.sqrt(r)); l += Math.max(0, nn.dot(d) * .85 + .15) * 1.4 / (2.2 + r); } let edgeOf = 9; for (const w of WALLS) edgeOf = Math.min(edgeOf, A + p.x * w.dx + p.z * w.dz); if (Math.abs(nn.y) > .5) l *= .55 + .45 * smoothstep(edgeOf, -.1, 1.1); else l *= .62 + .38 * smoothstep(p.y - y0, 0, .7); return l; }, piles = {};
  function put(tex, g, m = null, tint = null) { // adds a shape, lit
    g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); const p = g.attributes.position, nn = g.attributes.normal, c = new Float32Array(p.count * 3), t = new T.Color(tint ?? 0xffffff); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); n.fromBufferAttribute(nn, i); const l = glowOf(q, n); c.set([t.r * l * 1.04, t.g * l, t.b * l * .93], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); const o = new T.BufferGeometry(); for (const k of ['position', 'uv', 'color']) o.setAttribute(k, g.attributes[k]); (piles[tex] ??= []).push(o);
  }
  // a flat piece, cut fine enough for the light. The texture is k times to the metre
  const sheetOf = (w, h, k, m, cut = .5) => { const g = new T.PlaneGeometry(w, h, Math.max(1, Math.ceil(w / cut)), Math.max(1, Math.ceil(h / cut))), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * k, u.getY(i) * h * k); return g.applyMatrix4(m); }, box = (w, h, dd, k, m) => lay(new T.BoxGeometry(w, h, dd, Math.ceil(w / .7), Math.ceil(h / .7), 1), k).applyMatrix4(m);
  { const g = new T.CircleGeometry(A / Math.cos(Math.PI / 8), 8, Math.PI / 8), f = new T.PlaneGeometry(A * 2.2, A * 2.2, 26, 26).rotateX(-Math.PI / 2), u = f.attributes.uv; g.dispose(); const p = f.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / (A * 2.2) + .5, .5 - p.getZ(i) / (A * 2.2)); piles.floor = []; put('floor', f); }
  for (const w of WALLS) {
    const a = turnOf(w), x = w.x - O.x, z = w.z - O.z, at = (u, y, out) => M4(x + w.dz * u + w.dx * out, y, z - w.dx * u + w.dz * out, a), S = SIDE;
    put('paper', sheetOf(S, TOP - .95, .42, at(0, (TOP + .95) / 2, 0))); put('tile', sheetOf(S, .95, .8, at(0, .475, .03))); put('oak', box(S, .07, .09, 1, at(0, .97, .02))); put('oak', box(S, .16, .07, 1, at(0, .08, .035))); put('gold', box(S, .02, .1, 1, at(0, 1.015, .02))); // paper over tiles, with an oak rail between
    put('oak', box(S, .26, .3, 1, at(0, TOP - .13, .12))); put('gold', box(S, .04, .34, 1, at(0, TOP - .28, .12)));
    const c = a + Math.PI / 8, r = A / Math.cos(Math.PI / 8) - .06, X = -Math.sin(c) * r, Z = -Math.cos(c) * r; put('oak', lay(new T.CylinderGeometry(.17, .17, TOP, 12, 8, true), .9).applyMatrix4(M4(X, TOP / 2, Z))); for (const [y, h, R] of [[.12, .24, .24], [.27, .05, .21], [1.0, .06, .2], [TOP - .34, .08, .22], [2.9, .04, .19]]) put(h > .2 ? 'tile' : 'gold', lay(new T.CylinderGeometry(R, R * 1.03, h, 14), 1).applyMatrix4(M4(X, y, Z)));
    put('oak', box(.2, .22, A - 1.2, 1, M4(-Math.sin(c) * (A / 2 + .9), TOP - .1, -Math.cos(c) * (A / 2 + .9), c))); // beams that meet at the ring of lamps
  }
  put('night', sheetOf(A * 2.2, A * 2.2, .16, M4(0, TOP, 0, 0, Math.PI / 2), .8), null, 0xffffff);
  for (const [R, r, t] of [[2.5, .13, 'oak'], [2.72, .035, 'gold'], [2.28, .035, 'gold']]) put(t, lay(new T.TorusGeometry(R, r, 8, 48).rotateX(Math.PI / 2), 1).applyMatrix4(M4(0, 4.22, 0))); for (let i = 0; i < 8; i++) { const a = (i + .5) * TAU / 8; put('gold', lay(new T.CylinderGeometry(.018, .018, .5, 6), 1).applyMatrix4(M4(Math.sin(a) * 2.5, 4.48, Math.cos(a) * 2.5))); put('gold', lay(new T.CylinderGeometry(.06, .17, .1, 14, 1, true), 1).applyMatrix4(M4(LAMPS[i].x, 4.06, LAMPS[i].z))); }
  const lampG = mergeGeometries(LAMPS.map(L => new T.SphereGeometry(.12, 12, 9).translate(L.x, L.y - .05, L.z))); group.add(new T.Mesh(lampG, new T.MeshBasicMaterial({ color: 0xfff0c8, fog: false, toneMapped: false }))); for (const L of LAMPS) spots.push([L.x, L.y - .06, L.z, 0xffd890, 1.1]);
  // ---- the board, straight ahead, and two benches with plants
  { const w = WALLS[BOARD.wall], m = M4(w.x - O.x + w.dx * .07, BOARD.y, w.z - O.z + w.dz * .07, turnOf(w)), f = (W2, H2, x, y) => put('oak', box(W2, H2, .12, 1, m.clone().multiply(M4(x, y, 0)))); f(BOARD.w + .24, .13, 0, BOARD.h / 2 + .06); f(BOARD.w + .24, .13, 0, -BOARD.h / 2 - .06); f(.13, BOARD.h, BOARD.w / 2 + .06, 0); f(.13, BOARD.h, -BOARD.w / 2 - .06, 0); for (const x of [-1, 1]) for (const y of [-1, 1]) put('gold', lay(new T.CylinderGeometry(.05, .05, .03, 12).rotateX(Math.PI / 2), 2).applyMatrix4(m.clone().multiply(M4(x * (BOARD.w / 2 + .06), y * (BOARD.h / 2 + .06), .07)))); group.add(new T.Mesh(picture('board', BOARD.w, BOARD.h, m.clone().multiply(M4(0, 0, .03))), artM)); }
  for (const b of BENCHES) {
    const m = M4(b.x - O.x, 0, b.z - O.z, turnOf(b)), on = (t, g, x, y, z, c) => put(t, lay(g, 1), m.clone().multiply(M4(x, y, z)), c); on('oak', new T.BoxGeometry(b.w, .07, .5, 4, 1, 1), 0, .33, 0); for (const x of [-.85, .85]) on('oak', new T.BoxGeometry(.09, .3, .42), x, .15, 0); on('paper', cushion(b.w - .06, .11, .48, .04), 0, .42, 0, 0xffd0a0);
    for (const s of [-1, 1]) { const x = s * 1.42; on('tile', new T.CylinderGeometry(.23, .17, .42, 16), x, .21, .06); on('gold', new T.TorusGeometry(.23, .02, 6, 20).rotateX(Math.PI / 2), x, .42, .06); on('bark', new T.CylinderGeometry(.21, .21, .02, 14), x, .41, .06);
      for (let i = 0; i < 13; i++) { const a = i * 2.4 + s, l = .62 - i * .018, tilt = .25 + i * .06, P = [], U = [], I = [], K = 6; for (let j = 0; j <= K; j++) { const t = j / K, r = l * Math.sin(tilt) * (t + .5 * t * t), y = l * (1.5 * Math.cos(tilt) * t - .8 * tilt * t * t), w2 = .055 * Math.sin(Math.PI * Math.min(1, t * .92 + .06)); for (const e of [-1, 1]) { P.push(Math.cos(a) * r - Math.sin(a) * w2 * e, y + Math.abs(e) * .01, Math.sin(a) * r + Math.cos(a) * w2 * e); U.push(e * .1, t * .5); } if (j < K) { const o = j * 2; I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } } let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g = g.toNonIndexed(); put('puff', g, m.clone().multiply(M4(x, .42, .06)), 0x4f9a35); } }
  }
  for (const k in piles) group.add(new T.Mesh(mergeGeometries(piles[k]), new T.MeshBasicMaterial({ map: k === 'floor' ? floorPicture(lite ? 1024 : 2048) : texture(k), vertexColors: true, fog: false, side: k === 'puff' ? T.DoubleSide : T.FrontSide })));

  // ---- the portals. shine: the light it throws on the floor and around itself
  const shine = (g, o, back = true) => { const make = (w, h, y, z, flat) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: glowT, color: new T.Color(o.a).lerp(new T.Color(o.b), .35), transparent: true, opacity: .4, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(0, y, z); if (flat) m.rotation.x = -Math.PI / 2; m.renderOrder = flat ? 1 : -.6; g.add(m); return m; }; return [make(o.half * 3.4, 3.4, .015, 1.0, true), ...(back ? [make(o.half * 4.4, o.h * 1.75, o.h * .5, -.2)] : [])]; };
  const links = (a, b) => { const l = a.distanceTo(b), k = Math.round(l / .105), out = [], up = v(0, 1, 0), dir = b.clone().sub(a).normalize(); for (let i = 0; i <= k; i++) out.push(lay(new T.TorusGeometry(.055, .017, 6, 10).scale(.72, 1.25, 1), 4).applyMatrix4(new T.Matrix4().compose(a.clone().lerp(b, i / k).add(v(0, 0, i % 2 ? .004 : 0)), new T.Quaternion().setFromUnitVectors(up, dir).multiply(new T.Quaternion().setFromAxisAngle(up, i % 2 ? Math.PI / 2 : 0)), v(1, 1, 1)))); return mergeGeometries(out.map(g => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) c.fill(.5 + .6 * Math.max(0, n.getY(i) * .6 + n.getZ(i) * .6), i * 3, i * 3 + 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; })); };
  const ironM = new T.MeshBasicMaterial({ map: texture('steel'), vertexColors: true, fog: false }), brassM = new T.MeshBasicMaterial({ map: texture('gold'), vertexColors: true, fog: false }), chainG = [[-1, 1], [1, -1]].map(([s], i) => links(v(-1.3, s > 0 ? 2.25 : .72, .19 + i * .05), v(1.3, s > 0 ? .72 : 2.25, .19 + i * .05)));
  const lockG = (() => { const parts = [cushion(.4, .34, .13, .04).translate(0, -.05, 0), new T.TorusGeometry(.125, .032, 8, 18, Math.PI).translate(0, .12, 0)].map(g => { g = lay(g, 2.5); const n = g.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) c.fill(.5 + .55 * Math.max(0, n.getY(i) * .5 + n.getZ(i) * .7), i * 3, i * 3 + 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; }), hole = [new T.CircleGeometry(.038, 14).translate(0, -.03, .068), new T.PlaneGeometry(.03, .1).translate(0, -.08, .068)].map(g => { g = g.toNonIndexed(); g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; }); return mergeGeometries([...parts, ...hole].map(g => { const o = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) o.setAttribute(k, g.attributes[k]); return o; })); })();
  const doors = LEVELS.map((l, i) => {
    const g = new T.Group(), p = local(l); g.position.set(p.x, 0, p.z); g.rotation.y = turnOf(l); group.add(g); frame(l.frame, l, g, { tone: .95 }); for (const b of g.userData.bulbs ?? []) { q.copy(b.p).applyEuler(g.rotation).add(g.position); spots.push([q.x, q.y, q.z, b.color, b.size * 1.5]); }
    const s = swirl(l, uT, uSee, l.key), glow = shine(g, l); g.add(s.m); const top = l.h + (l.square ? .98 : l.frame === 'dream' ? .52 : .66); g.add(new T.Mesh(mergeGeometries([picture('s' + i, 1.7, .425, M4(0, top, .2, 0, .08))]), artM)); const back = lay(new T.BoxGeometry(1.78, .5, .05), 1).applyMatrix4(M4(0, top, .165, 0, .08)); back.setAttribute('color', new T.BufferAttribute(new Float32Array(back.attributes.position.count * 3).fill(.75), 3)); g.add(new T.Mesh(back, new T.MeshBasicMaterial({ map: texture('oak'), vertexColors: true, fog: false })));
    const chain = [new T.Mesh(chainG[0], ironM), new T.Mesh(chainG[1], ironM), new T.Mesh(lockG, brassM)], lock = new T.Group(); chain[2].position.set(0, MID, .34); lock.add(...chain); g.add(lock); const note = new T.Mesh(picture('n' + i, 1.36, .51, M4(0, .82, .32, 0, -.1)), artM); g.add(note); return { l, g, s, glow, lock, chain, note, open: 0, fall: -1 };
  });
  { const g = new T.Group(), p = local(HOME); g.position.set(p.x, 0, p.z); g.rotation.y = turnOf(HOME); group.add(g); frame('home', HOME, g, { tone: .95 }); const s = swirl(HOME, uT, uSee, XMAS ? 'lobby-xmas' : 'lobby'); g.add(s.m); shine(g, HOME); g.add(new T.Mesh(picture('lobby', 1.7, .425, M4(0, HOME.h + .66, .1)), artM)); for (const b of g.userData.bulbs) { q.copy(b.p).applyEuler(g.rotation).add(g.position); spots.push([q.x, q.y, q.z, b.color, b.size * 1.5]); } }
  // the portal in the lobby
  const way = new T.Group(); way.position.set(LOBBY.x, 0, LOBBY.z); way.rotation.y = turnOf(LOBBY); lobby.add(way); frame('home', LOBBY, way, { tone: 1 }); way.add(swirl(LOBBY, uT, uSee, '').m); const wayGlow = shine(way, LOBBY, false); way.add(new T.Mesh(picture('room', 1.36, .34, M4(0, LOBBY.h + .43, .06)), artM)); { const b = lay(new T.BoxGeometry(1.42, .4, .05), 1).applyMatrix4(M4(0, LOBBY.h + .43, .03)); b.setAttribute('color', new T.BufferAttribute(new Float32Array(b.attributes.position.count * 3).fill(.8), 3)); way.add(new T.Mesh(b, new T.MeshBasicMaterial({ map: texture('oak'), vertexColors: true, fog: false }))); }

  // ---- glows round the lamps, and sparks that drift out of the portals: one thing to draw each
  const points = (list, size) => { const g = new T.BufferGeometry(), c = new T.Color(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(s => [s[0], s[1], s[2]]), 3)); g.setAttribute('color', new T.Float32BufferAttribute(list.flatMap(s => c.set(s[3]).toArray()), 3)); const m = new T.Points(g, new T.PointsMaterial({ map: glowT, size, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; group.add(m); return m; };
  points(spots.filter(s => s[4] >= 1), 1.3); points(spots.filter(s => s[4] < 1), .42); const EACH = coarse || lite ? 12 : 26, motes = points(LEVELS.flatMap(l => Array.from({ length: EACH }, () => [0, -9, 0, new T.Color(l.a).lerp(new T.Color(l.b), .5)])), .07); motes.home = LEVELS.flatMap((l, i) => Array.from({ length: EACH }, () => ({ i, x: (Math.random() * 2 - 1) * l.half, y: Math.random() * l.h, z: .4 + Math.random() * 1.3, k: Math.random() })));
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 }, c: { value: new T.Color() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;uniform vec3 c;void main(){gl_FragColor=vec4(c,k);}', transparent: true, depthTest: false, depthWrite: false })); veil.frustumCulled = false; veil.renderOrder = 100; veil.visible = false; scene.add(veil);
  return { group, own: [group, veil], doors, way, wayGlow, uT, uSee, veil, motes, calm, redraw(got, pass) { draw(g2, got, pass); art.needsUpdate = true; } };
}

// ---- the game in it. go(p, yaw): puts you somewhere. ways: how to get into each level. here(): which level you are in now
export function createPortals({ B, sound, staff, tell, go, ways, here }) {
  const OUT = .45, FADE = 1, KEY = 'monkey-portals', S = { in: false, gate: null, t: 0, got: {}, seen: {} }; let asked = 0, news = '', newsT = 0, shown = '', first = 0;
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, save = () => { try { localStorage.setItem(KEY, JSON.stringify({ got: S.got, seen: S.seen })); } catch { /* private window */ } };
  { let o = {}; try { o = JSON.parse(read(KEY)) || {}; } catch { /* start over */ } for (const l of LEVELS) { S.got[l.key] = o.got?.[l.key] === true; S.seen[l.key] = o.seen?.[l.key] === true; }
    const old = { level1: ['monkey-vault', 'monkey-level2'], level2: ['monkey-level2'], level3: ['monkey-level3', 'monkey-hollow'], dream: ['monkey-town', 'monkey-pool'] }; for (const k in old) if (old[k].some(read)) S.got[k] = true; } // what you did before there was a portal room counts
  const may = k => S.got[k] || staff.S.in, into = (d, p) => Math.abs((p.x - d.x) * d.dx + (p.z - d.z) * d.dz) < .3 && Math.abs((p.x - d.x) * d.dz - (p.z - d.z) * d.dx) < d.half - .1 && p.y < 1.6;
  function redraw() { const k = LEVELS.map(l => S.got[l.key] ? 1 : 0).join('') + staff.S.in; if (k === shown) return; shown = k; B.redraw(LEVELS.map(l => S.got[l.key]), staff.S.in); }
  function reach(k) { if (S.got[k]) return; S.got[k] = true; save(); news = k; newsT = 7; } // you got there. You are told a little later, because the level has something to say first
  document.fonts?.ready.then(() => { shown = ''; redraw(); }); redraw();

  function update(dt, { P, vr, held }) {
    if (!B.calm) B.uT.value += dt; const t = B.uT.value, was = S.in; S.in = inPortals(P.pos.x, P.pos.z); B.uSee.value = vr ? 0 : 1; B.group.visible = S.in; asked -= dt; const at = here(); if (at) reach(at);
    if (news && at && (newsT -= dt) <= 0) { const l = LEVELS.find(l => l.key === news); news = ''; sound.play('unlock', { vol: .5 }); tell(`${l.name[0] + l.name.slice(1).toLowerCase()} is unlocked in the portal room!`); }
    if (!S.gate && !held) for (const d of S.in ? [...LEVELS, HOME] : [LOBBY, DOOR, BACK, ...OUTS]) { // DOOR: into the theatre of Become the Monster. BACK and OUTS: from there, or from one of its maps, to the lobby again
      if (!into(d, P.pos)) continue; if (d.key && !may(d.key)) { if (asked <= 0) { asked = 3; sound.play('jingle', { vol: .6 }); sound.play('buzz', { vol: .25 }); tell(`Locked. ${d.how.join(' ')}`); const D = B.doors.find(D => D.l === d); D.shake = 1; } continue; }
      if (d.key === 'dream') { ways.dream(); break; } // it has a fade of its own
      S.gate = d; S.t = 0; B.veil.material.uniforms.c.value.set(d.b).multiplyScalar(d.key ? .25 : .8); sound.play('chime', { vol: .3, rate: d.key ? .5 : .7 }); break;
    }
    if (S.gate) { const past = S.t, d = S.gate; S.t += dt; if (past < OUT && S.t >= OUT) { S.t = OUT; if (d === LOBBY) go(v(ARRIVE.x, 0, ARRIVE.z), ARRIVE.yaw); else if (d === DOOR) ways.show(); else if (d === BACK || OUTS.includes(d)) ways.door(); else if (d === HOME) go(v(LOBBY.x + LOBBY.dx * 1.3, 0, LOBBY.z), turnOf(LOBBY)); else ways[d.key](); S.in = inPortals(P.pos.x, P.pos.z); B.group.visible = S.in; } else if (S.t >= OUT + FADE) S.gate = null; }
    const k = !S.gate ? 0 : S.t < OUT ? smoothstep(S.t, 0, OUT * .9) : 1 - smoothstep(S.t, OUT + .12, OUT + FADE); B.veil.visible = k > 0; B.veil.material.uniforms.k.value = k;
    if (!S.in) { first = 0; if (was) for (const D of B.doors) if (D.fall >= 0) D.fall = 9; return; }

    // ---- in the room
    redraw(); if (!was) { const n = LEVELS.filter(l => S.got[l.key]).length; tell(n === LEVELS.length ? 'Every portal is unlocked!' : `${n} of ${LEVELS.length} portals unlocked`); } first += dt;
    for (const D of B.doors) {
      const key = D.l.key, open = may(key); if (S.got[key] && !S.seen[key] && first > 1.2 && D.fall < 0) { S.seen[key] = true; save(); D.fall = 0; D.flash = 1; sound.play('unlock', { vol: .9 }); sound.play('clank', { vol: .6, rate: .8 }); sound.play('chime', { vol: .5 }); } // the first time you see it since you got there, its chains break
      const chained = !open || S.got[key] && !S.seen[key] && !staff.S.in || D.fall >= 0 && D.fall < 1.6; if (D.fall >= 0 && D.fall < 9) D.fall += dt; else if (!open) D.fall = -1; const f = Math.max(0, D.fall), free = open && !(chained && f === 0); D.lock.visible = chained; D.note.visible = !open;
      D.open += ((free ? 1 : 0) - D.open) * (1 - Math.exp(-dt * 2.5)); D.flash = Math.max(0, (D.flash || 0) - dt * .8); D.shake = Math.max(0, (D.shake || 0) - dt * 1.6); D.s.u.uOpen.value = D.open; D.s.u.uFlash.value = B.calm ? 0 : D.flash ** 2 * .6;
      if (D.lock.visible) { const drop = Math.min(4, 4.9 * f * f), w = B.calm ? 0 : Math.sin(D.shake * 34) * D.shake * .05; D.chain[0].position.set(-f * .5, -drop, f * .5); D.chain[0].rotation.z = f * .7 + w; D.chain[1].position.set(f * .5, -drop * .9, f * .5); D.chain[1].rotation.z = -f * .8 - w; D.chain[2].position.set(w, MID - drop * 1.1, .32 + f * .6); D.chain[2].rotation.z = w * 3 + f * 1.4; }
      const beat = B.calm ? 0 : .05 * Math.sin(t * 1.4 + D.l.wall); D.glow[0].material.opacity = (.42 + beat) * D.open + D.flash * .4; D.glow[1].material.opacity = (.40 + beat) * D.open + D.flash * .4;
    }
    const p = B.motes.geometry.attributes.position; B.motes.home.forEach((m, i) => { const D = B.doors[m.i], l = D.l; if (D.open < .5) { p.setXYZ(i, 0, -9, 0); return; } const u = ((B.calm ? 0 : t) * .11 + m.k) % 1, x = m.x * (1 - .35 * u), z = .1 + m.z * u, y = (m.y + u * .5) % l.h; p.setXYZ(i, l.x - O.x + l.dz * x + l.dx * z, y, l.z - O.z - l.dx * x + l.dz * z); }); p.needsUpdate = true;
  }
  function light({ soft, sun, fill, scene }) { soft.color.setHex(0xfff0d2); soft.groundColor.setHex(0x8a8f78); soft.intensity = 1.9; sun.intensity = 0; fill.intensity = .8; const f = scene.fog; f.color.setHex(0x0c1c1a); f.near = 30; f.far = 60; }
  const leave = () => { if (S.gate) return; S.gate = BACK; S.t = 0; B.veil.material.uniforms.c.value.set(BACK.b).multiplyScalar(.8); sound.play('chime', { vol: .3, rate: .7 }); }; // from Become the Monster to the lobby, from wherever you are
  return { S, update, light, reach, may, leave };
}
