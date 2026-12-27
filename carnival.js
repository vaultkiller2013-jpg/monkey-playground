// Level 4, "Hollowmire Carnival": an abandoned fairground at night, with the Barker in it (hunter.js decides what he does, monster.js moves him).
// You come in under the arch. The power is out. Throw the four switches — the generator, the merry-go-round, the Ferris wheel and the funhouse — to light the carnival,
// and the Ferris wheel takes everyone up, breaks off and rolls down the mountain into Level 5 (wheel.js). The exit gate at the north, which opens too, is the quiet way back to the lobby.
// You come here in the truck of Level 3, which parks beside the arch. Everyone in a room shares the switches and the gate. The ticket booth and the funhouse are safe. This file draws it all and runs the game in it.
import * as T from 'three';
import { frame } from './frames.js';
import { O, PARKED, inLane, inCarnival, inLot, height, keepIn, ARCH, TICKET, CAROUSEL, WHEEL, FUNHOUSE, GEN, TRAILER, EXIT, LAIR, BOOTHS, SWITCHES, ALL, PRIZE, LAMPS, POLES, STRINGS, HANG, FLAG, BOARD, PROPS, HORSES, TOPS, SIDES, STALL as BOOTH, FENCE as POSTS, roofAt, STEP, onRide, DOORS, GATE, LAND, inTicket, inFunhouse, safe, beyond, solids, BLOCKS, ROUNDS, EYES } from './carnival-plan.js';
import { Pile, n3, sheet, block, beam, boulder, rough } from './hollow.js';
import { K, as, SURF, uSurf } from './materials.js';
import { buildHunter, createHunter, dressBarker } from './hunter.js';
import { between } from './world.js';
import { swirl } from './portals.js';
import { seatAt } from './pines-plan.js';
import { createCrew, buildCount, FULL } from './crew.js';
import { breakable } from './roadblock.js';
import { HUB, START, STALL, SNAP, FENCE, OVER, LANDED, HITS, rolling, rim, seatOf, floor, hang, falling, CUT, FALL, LOOK, CRASHED, buildMountain, AIR as OUTSIDE } from './wheel.js';

export { PRIZE };
const F1 = '"Lilita One", Nunito, "Arial Black", sans-serif', F2 = 'Nunito, "Trebuchet MS", Verdana, sans-serif';
const AIR = new T.Color(0x0b0a14), NIGHT = [.34, .30, .50];   // the colour of the night air over the lot
const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v(0, 1, 0);
let seed = 7331; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };

// ---- colours. Painted wood with chipped stripes, dull canvas, rusted steel, bright trim
const FLATC = (r, g, b, kind = K.paint) => as(kind, () => [r, g, b]), DARK = FLATC(.03, .03, .035);
const WOOD = (r = .23, g = .15, b = .09) => { const t = R(.8, 1.12); return as(K.wood, (x, y, z) => { const k = t * (.92 + .1 * Math.sin((x + z) * 11 + y * 17)); return [r * k, g * k, b * k]; }); };
const CANVAS = (r, g, b) => as(K.cloth, (x, y, z) => { const t = smoothstep(n3(x * 2.4, y * 2.4, z * 2.4), .1, .6) * .4; return [lerp(r, .1, t), lerp(g, .08, t), lerp(b, .06, t)]; });
const METAL = (r, g, b) => as(K.paint, (x, y, z) => { const rust = smoothstep(n3(x * 3.5, y * 3.5, z * 3.5), .2, .55) * .6; return [lerp(r, .22, rust), lerp(g, .10, rust), lerp(b, .05, rust)]; });
const PAVE = (x, y, z) => { const t = .5 + .5 * n3(x * .8, 0, z * .8), crack = smoothstep(Math.abs(n3(x * .5, 3, z * .5)), 0, .04) * .4; return [(.07 + .03 * t) * crack, (.065 + .028 * t) * crack, (.075 + .03 * t) * crack]; };

// ---- light: a dark night, the lamps that are powered, and the headlamp Sector B already gives you. A faint moon, but no baked shadows
function lighting(U, mine) {
  return (mat, { own = 0 } = {}) => {
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uK: U.uK, uL: U.uL, uD: U.uD, uSurf }, mine);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW,vN;uniform vec3 uShift;${SURF.vert}`).replace('#include <project_vertex>', `#include <project_vertex>${SURF.move}
        {vec4 q=vec4(transformed,1.);vec3 n=normal;
        #ifdef USE_INSTANCING
        q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
        #endif
        vW=(modelMatrix*q).xyz+uShift;vN=normalize(mat3(modelMatrix)*n);}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${SURF.frag}
        varying vec3 vW,vN;uniform vec3 uShift,uL[2],uD[2],uNight;uniform float uK[2];uniform vec4 uFire[${LAMPS.length}];uniform vec3 uHue[${LAMPS.length}];uniform float uFlick[${LAMPS.length}];
        vec3 beam(vec3 at,vec3 way,float k,vec3 n){vec3 q=vW-at;float r=length(q);q/=r;float c=dot(q,way);return vec3(1.,.95,.86)*k*(.75*smoothstep(.72,.97,c)+.25*smoothstep(-.1,.85,c))*(.25+.75*max(dot(n,-q),0.))/(1.+.05*r*r);}`)
        .replace('#include <opaque_fragment>', `
        vec3 n=normalize(vN);float shine=0.;
        #ifndef USE_MAP
        diffuseColor.rgb*=.4+1.2*surfOf(-1,1.,shine);
        #endif
        vec3 lit=uNight*(.085+.06*n.y)+uNight*max(dot(n,normalize(vec3(.3,.82,.45))),0.)*.62;
        for(int i=0;i<${LAMPS.length};i++){float w=uFire[i].w;if(w<=0.)continue;vec3 q=uFire[i].xyz-vW;float r2=dot(q,q);if(r2>w*w*320.)continue;lit+=uHue[i]*w*uFlick[i]*(.3+.7*max(dot(n,q)/sqrt(r2),0.))*2.8/(1.+r2*.6/(w*w));}
        lit/=1.+.42*max(lit.r,max(lit.g,lit.b)); // bright light keeps its color, so that red cloth beside a lamp stays red
        if(uK[0]>0.){lit+=beam(uL[0],uD[0],uK[0],n);vec3 q=vW-uL[0];lit+=vec3(.9,.95,1.)*uK[0]*.06/(1.+dot(q,q)*.35);}if(uK[1]>0.)lit+=beam(uL[1],uD[1],uK[1],n);
        if(shine>0.)lit*=1.+shine*GLEAM(cameraPosition+uShift-vW,n);
        outgoingLight=diffuseColor.rgb*(lit+${own.toFixed(3)});
        #include <opaque_fragment>`);
    }; mat.customProgramCacheKey = () => 'carnival' + own; return mat;
  };
}

// ---- the pictures on the signs and the map board
const PART = { goal: [0, 0, 512, 512], name: [512, 0, 512, 170], ticket: [512, 170, 256, 110], back: [768, 170, 256, 110], funhouse: [512, 280, 256, 110], exit: [768, 280, 256, 110], lobby: [512, 390, 256, 110], lit: [768, 390, 256, 110], night: [0, 512, 512, 512], glow: [512, 512, 512, 512] };
function art(g) {
  const text = (s, x, y, px, c, o = {}) => { g.font = `${o.f ? 800 : 400} ${px}px ${o.f || F1}`; g.fillStyle = c; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, o.max); };
  const slab = (k, c, rim, m = 7) => { const [x, y, w, h] = PART[k]; g.fillStyle = rim; g.fillRect(x, y, w, h); g.fillStyle = c; g.fillRect(x + m, y + m, w - 2 * m, h - 2 * m); };
  const label = (k, c, rim, a, b, ink) => { slab(k, c, rim); const [x, y, w, h] = PART[k]; text(a, x + w / 2, y + h * (b ? .38 : .54), h * (b ? .42 : .5), ink, { max: w - 26 }); if (b) text(b, x + w / 2, y + h * .76, h * .2, ink, { f: F2, max: w - 26 }); };
  // the goal board, with a little map of the lot
  slab('goal', '#1a0f24', '#d4a017', 16); text('LEVEL 4', 256, 52, 56, '#ffcf3a'); text('LIGHT THE CARNIVAL · 4 SWITCHES', 256, 92, 22, '#f0e6cc', { f: F2, max: 450 });
  { const k = 136 / O.r, X = x => 256 + (x - O.x) * k, Y = z => 300 + (z - O.z) * k; g.fillStyle = '#241a30'; g.beginPath(); g.arc(256, 300, 150, 0, 7); g.fill();
    g.strokeStyle = '#4a3a60'; g.lineWidth = 10; g.beginPath(); g.moveTo(X(O.x), Y(ARCH.z)); g.lineTo(X(O.x), Y(EXIT.z)); g.stroke();
    const dot = (p, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(X(p.x), Y(p.z), r, 0, 7); g.fill(); }, tag = (s, p, dy, c) => { g.font = `800 15px ${F2}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#120a1a'; g.strokeText(s, X(p.x), Y(p.z) + dy); text(s, X(p.x), Y(p.z) + dy, 15, c, { f: F2 }); };
    SWITCHES.forEach(s => { dot(s, 11, '#ff3b2e'); text('⚡', X(s.x), Y(s.z) + 1, 15, '#fff'); }); dot(CAROUSEL, 9, '#c060ff'); dot(WHEEL, 9, '#40a0ff'); dot(TICKET, 8, '#40c060'); dot(FUNHOUSE, 9, '#40c060'); dot(EXIT, 10, '#ffd21f'); for (const o of TOPS) dot(o, 9, '#ff8a5a');
    tag('WHEEL', WHEEL, 22, '#8ac4ff'); tag('CAROUSEL', CAROUSEL, 22, '#d9a6ff'); tag('TICKETS', { x: O.x + 11, z: TICKET.z }, 14, '#9fe0a8'); tag('FUNHOUSE', FUNHOUSE, 22, '#9fe0a8'); tag('EXIT', EXIT, -18, '#ffe9a8'); for (const o of TOPS) tag('BIG TOP', { x: O.x + Math.sign(o.x - O.x) * 37, z: o.z }, o.z > O.z ? 20 : -18, '#ffc2a0'); tag('IN', { x: O.x, z: ARCH.z }, 20, '#f0e6cc');
    text('RED: A SWITCH', 256, 458, 20, '#ff6a5a', { f: F2, max: 300 }); text('GREEN IS SAFE', 256, 480, 20, '#6ad07a', { f: F2, max: 300 }); }
  label('name', '#2a0f30', '#ffcf3a', 'LEVEL 4', 'HOLLOWMIRE CARNIVAL', '#ffcf3a');
  label('ticket', '#7a1020', '#ffe29a', 'TICKETS', 'SAFE INSIDE', '#ffe9a8'); label('back', '#3a2a10', '#e8dcb8', 'STAFF ONLY', 'WAY BACK', '#e8dcb8');
  label('funhouse', '#10402a', '#9fe0a8', 'FUN HOUSE', 'SAFE INSIDE', '#d6ffdf'); label('exit', '#10402a', '#ffd21f', 'EXIT', 'WHEN IT IS LIT', '#ffe9a8');
  label('lobby', '#10402a', '#ffd21f', 'BACK TO', 'THE LOBBY', '#ffe9a8'); label('lit', '#10402a', '#ffd21f', 'EXIT OPEN', 'RUN!', '#ffe9a8');
  { const [x, y, w, h] = PART.night; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, '#0a0814'); k.addColorStop(.6, '#1a1230'); k.addColorStop(1, '#070510'); g.fillStyle = k; g.fillRect(x, y, w, h);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,220,160,${R(.2, .8)})`; g.beginPath(); g.arc(x + R(0, w), y + R(0, h * .7), R(.6, 2), 0, 7); g.fill(); }
    g.strokeStyle = '#2a1f3a'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { const cx = x + R(40, w - 40), cy = y + h - R(10, 80); g.beginPath(); g.arc(cx, cy, R(40, 90), Math.PI, 0); g.stroke(); } g.restore(); }
  { const [x, y, w, h] = PART.glow, k = g.createRadialGradient(x + w / 2, y + h / 2, 20, x + w / 2, y + h / 2, 240); k.addColorStop(0, '#fff6d8'); k.addColorStop(.5, '#ffd27a'); k.addColorStop(1, '#c86a2a'); g.fillStyle = k; g.fillRect(x, y, w, h); }
}

// ---- build everything in the lot. Returns what createCarnival needs
export async function buildCarnival(scene, sector, { renderer, coarse, cab }) {
  const { U } = sector, group = new T.Group(), S0 = solids(); group.name = 'carnival'; group.visible = false; scene.add(group); const at = v(), M4 = new T.Matrix4();
  const mine = { uShift: { value: v() }, uNight: { value: v(...NIGHT) }, uFire: { value: LAMPS.map(([x, y, z, k]) => new T.Vector4(x, y, z, 0)) }, uHue: { value: LAMPS.map(([, , , , c]) => v(...c)) }, uFlick: { value: LAMPS.map(() => 1) } }, lit = lighting(U, mine);
  const woodM = lit(new T.MeshBasicMaterial({ vertexColors: true })), metalM = lit(new T.MeshBasicMaterial({ vertexColors: true })), tentM = lit(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  woodM.userData.kind = K.wood; metalM.userData.kind = K.paint; tentM.userData.kind = K.cloth;
  const piles = new Map(), pile = (kind, x, z) => { const k = kind + (Math.hypot(x - O.x, z - O.z) < 6 ? 'c' : Math.floor((Math.atan2(z - O.z, x - O.x) / 6.2832 + .5) * 5.999)); return piles.get(k) ?? piles.set(k, new Pile()).get(k); }, build = [];
  // shared decoration piles: cloth (pennants, awnings, flags) and wooden props (crates, barrels, hay)
  const deco = new Pile(), props = new Pile(), CREAM = [.86, .82, .72];
  const lb = (b, m, x0, y0, z0, x1, y1, z1, c) => b.add(block(x0, y0, z0, x1, y1, z1).applyMatrix4(m.clone()), c);
  // a wall in upright stripes. The colors sit in the corners of a shape, so every stripe is a shape of its own
  const striped = (b, m, x0, y0, z0, x1, y1, z1, c0, c1, w = .3) => { const long = x1 - x0 > z1 - z0, a = long ? x0 : z0, l = long ? x1 - x0 : z1 - z0, n = Math.max(2, Math.round(l / w)); for (let i = 0; i < n; i++) { const p = a + l * i / n, q = a + l * (i + 1) / n, c = i % 2 ? c1 : c0, g = long ? block(p, y0, z0, q, y1, z1) : block(x0, y0, p, x1, y1, q); b.add(m ? g.applyMatrix4(m) : g, () => c); } };
  const beamAt = (b, p, q, w, c) => b.add(beam(p, q, w, w), c);
  const tri = (b, a, p, q, c) => { const g = new T.BufferGeometry().setFromPoints([v(a.x, a.y, a.z), v(p.x, p.y, p.z), v(q.x, q.y, q.z)]); g.computeVertexNormals(); b.add(g, typeof c === 'function' ? c : () => c); };
  const sagPt = (a, b, t, sag) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - sag * Math.sin(Math.PI * t), z: lerp(a.z, b.z, t) });
  // a string of triangular pennants (also doubles as a scalloped stall valance when short)
  const pennants = (a, b, n, drop, cols, sag = .5) => { for (let i = 0; i < n; i++) { const s0 = sagPt(a, b, i / n, sag), s1 = sagPt(a, b, (i + 1) / n, sag), ap = { x: (s0.x + s1.x) / 2, y: (s0.y + s1.y) / 2 - drop, z: (s0.z + s1.z) / 2 }, c = cols[i % cols.length]; tri(deco, s0, s1, ap, () => c); } };
  // a crate, a barrel and a hay bale, for set dressing at the edges of the lot
  const crate = (x, z, s, rot) => { const m = M4.makeRotationY(rot).setPosition(x, 0, z), w = WOOD(.3, .2, .11); lb(props, m, -s, 0, -s, s, s * 2, s, w); lb(props, m, -s, s * 2 - .06, -s, s, s * 2, s, WOOD(.24, .16, .09)); for (const e of [-1, 1]) { lb(props, m, -s - .02, s * .7, e * s - .02, s + .02, s * .78, e * s + .02, DARK); lb(props, m, e * s - .02, s * .7, -s - .02, e * s + .02, s * .78, s + .02, DARK); } };
  const barrel = (x, z) => { const b = pile('m', x, z); b.add(new T.CylinderGeometry(.42, .36, 1.3, 14).translate(x, .65, z), WOOD(.26, .17, .1)); for (const yy of [.3, .65, 1.0]) b.add(new T.CylinderGeometry(.44, .44, .07, 14).translate(x, yy, z), METAL(.3, .3, .32)); };
  const hay = (x, z, rot) => { const m = M4.makeRotationY(rot).setPosition(x, 0, z); lb(props, m, -.75, 0, -.5, .75, .9, .5, FLATC(.46, .4, .16, K.straw)); for (let i = -2; i <= 2; i++) lb(props, m, -.75, .12, i * .2 - .02, .76, .78, i * .2 + .02, FLATC(.3, .26, .1, K.straw)); };

  // ---- the paved ground: trodden dirt and gravel with straw and puddles, and a low fence of boards all round
  const dirtT = new T.CanvasTexture(sheet(512, 512, (g, w) => { g.fillStyle = '#39301f'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 2600; i++) { const l = 24 + R(0, 74) | 0; g.fillStyle = `rgba(${l},${l * .86 | 0},${l * .6 | 0},.4)`; g.beginPath(); g.ellipse(R(0, w), R(0, w), R(3, 13), R(2, 9), R(0, 6), 0, 7); g.fill(); }
    for (let i = 0; i < 950; i++) { const l = 48 + R(0, 78) | 0; g.fillStyle = `rgb(${l},${l - 10},${l - 24})`; g.beginPath(); g.ellipse(R(0, w), R(0, w), R(1.3, 5.5), R(1, 4.5), R(0, 6), 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) { const x = R(0, w), y = R(0, w), a = R(0, 6), len = R(7, 20); g.strokeStyle = `rgba(${165 + R(0, 60) | 0},${140 + R(0, 40) | 0},80,.45)`; g.lineWidth = R(.6, 1.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); }
    for (let i = 0; i < 46; i++) { g.strokeStyle = 'rgba(14,11,8,.5)'; g.lineWidth = R(.5, 1.4); g.beginPath(); let x = R(0, w), y = R(0, w); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += R(-30, 30); y += R(-30, 30); g.lineTo(x, y); } g.stroke(); } }));
  dirtT.wrapS = dirtT.wrapT = T.RepeatWrapping; dirtT.anisotropy = 8;
  const groundM = lit(new T.MeshBasicMaterial({ map: dirtT, vertexColors: true })); groundM.color.setRGB(1, 1, 1);
  { const N = coarse ? 72 : 96, g = new T.PlaneGeometry(2 * O.edge, 2 * O.edge, N, N).rotateX(-Math.PI / 2).translate(O.x, 0, O.z), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x - O.x, z - O.z); p.setY(i, r > O.r ? Math.min(1.6, (r - O.r) * .5) * (z > O.z ? smoothstep(Math.abs(x - PARKED.x), 2.6, 5.5) : 1) : 0); } g.computeVertexNormals(); const uv = g.attributes.uv, c = new Float32Array(p.count * 3), shade = (x, z) => { if (!inLot(x, z)) return [.42, .44, .36]; const n = .62 + .5 * n3(x * .6, 1, z * .6), pud = smoothstep(n3(x * .4, 7, z * .4), -.5, -.22), pathT = 1 - smoothstep(Math.abs(x - O.x), 2.5, 6.5), k = clamp(n * (1 - .5 * pud), .3, 1.1); return [lerp(.6, .92, pathT) * k, lerp(.58, .88, pathT) * k, lerp(.54, .8, pathT) * k * (1 + .3 * pud)]; }; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); uv.setXY(i, x / 3.6, z / 3.6); c.set(shade(x, z), i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.Mesh(g, groundM); m.name = 'floor'; group.add(m); }
  const fenceG = new T.Group(), loose = []; fenceG.position.set(O.x + O.r + .4, 0, WHEEL.z); fenceG.rotation.y = Math.PI / 2; group.add(fenceG); // the part that the wheel breaks through is in pieces
  { const n = POSTS, b = new Pile(), add = (g, x, y, z, ry, c) => { if (Math.abs(z - WHEEL.z) < 5.4 && x > O.x + O.r - 10) { const m = new Pile().add(g, c).mesh(woodM); m.position.set(WHEEL.z - z, y, x - fenceG.position.x); m.rotation.y = ry - Math.PI / 2; fenceG.add(m); loose.push(m); } else b.add(g.rotateY(ry).translate(x, y, z), c); };
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), x = O.x + c * (O.r + .4), z = O.z + s * (O.r + .4), h = 2.4 + .3 * n3(c * 4, 0, s * 4), e = (i + 1) / n * 6.2832, X1 = O.x + Math.cos(e) * (O.r + .4), Z1 = O.z + Math.sin(e) * (O.r + .4), l = Math.hypot(X1 - x, Z1 - z); if (!inLane(x, z)) add(new T.BoxGeometry(.24, h, .24), x, h / 2, z, 0, WOOD(.18, .12, .08)); if (inLane(x, z) || inLane(X1, Z1)) continue;
      for (const y of [.7, 1.75]) add(new T.BoxGeometry(l + .1, .22, .07).rotateZ(.05 * n3(c * 9, y, s * 9)), (x + X1) / 2, y, (z + Z1) / 2, -Math.atan2(Z1 - z, X1 - x), WOOD(.2, .13, .085)); } group.add(b.mesh(woodM)); }
  const fence = breakable(fenceG, loose, woodM, 40, 4);
  // the truck you came in
  const truck = cab ? new T.Group() : null; if (cab) { truck.add(new T.Mesh(cab.body, tentM)); truck.wheels = [-1, 1].flatMap(s => [-1.5, 1.55].map(z => { const w = new T.Mesh(cab.wheel, tentM); w.position.set(s * .84, .41, z); truck.add(w); return w; })); truck.position.set(PARKED.x, 0, PARKED.z); truck.rotation.y = PARKED.yaw; group.add(truck); }

  // ---- the entrance arch, with a painted sign
  { const { x, z, w, h } = ARCH, b = pile('m', x, z); for (const s of [-1, 1]) b.add(block(x + s * w - .22, 0, z - .22, x + s * w + .22, h, z + .22), METAL(.4, .18, .14)); b.add(block(x - w - .3, h, z - .3, x + w + .3, h + .6, z + .3), METAL(.45, .2, .16)); for (let i = 0; i < 9; i++) b.add(block(x - w + 2 * w * i / 9, h + .6, z - .05, x - w + 2 * w * (i + .5) / 9, h + .9 + .25 * Math.sin(i), z + .05), () => [.6, .3, .1]); }

  // ---- the ticket booth (safe)
  { const { x, z, w, d, h } = TICKET, t = .12, b = pile('m', x, z); for (const [x0, z0, x1, z1] of [[x - w - t, z - d - t, x - w, z + d + t], [x + w, z - d - t, x + w + t, z + d + t], [x - w, z - d - t, x + w, z - d]]) striped(b, null, x0, 0, z0, x1, h, z1, [.72, .12, .14], [.86, .82, .74], .32); b.add(block(x - w, 1.5, z + d, x + w, h, z + d + t), () => [.5, .45, .4]); b.add(block(x - w - .4, h, z - d - .4, x + w + .4, h + .25, z + d + .4), METAL(.5, .2, .16)); b.add(block(x - w + .1, 1.1, z + d - .02, x + w - .1, 1.5, z + d + .05), DARK); }

  // ---- the merry-go-round: a round platform, a tented roof, and a ring of horses on poles
  { const { x, z, r, h } = CAROUSEL, b = pile('c', x, z), m = pile('cm', x, z); m.tube([v(x, 0, z), v(x, h + .4, z)], [.5, .3], 10, METAL(.6, .5, .3)); b.add(new T.CylinderGeometry(r, r, .5, 40).translate(x, .25, z), WOOD(.4, .22, .1)); b.add(new T.CylinderGeometry(r - .05, r - .05, .04, 40).translate(x, .5, z), () => [.62, .1, .12]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; m.tube([v(x + Math.cos(a) * (r - .3), .5, z + Math.sin(a) * (r - .3)), v(x + Math.cos(a) * (r - .3), h - .4, z + Math.sin(a) * (r - .3))], [.05, .05], 6, METAL(.7, .6, .35)); }
    // a mirrored centre drum with gold ribs and painted red/cream panels, with gold hoops top and bottom
    { const dn = 16, rr = .95, y0 = .55, y1 = h + .15; for (let i = 0; i < dn; i++) { const a = i / dn * 6.2832, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, mm = M4.makeRotationY(-a + Math.PI / 2).setPosition(px, 0, pz).clone(), col = i % 2 ? [.88, .1, .12] : [.97, .95, .88]; lb(b, mm, -.2, y0, -.03, .2, y1, .03, () => col); if (i % 2) b.add(new T.CylinderGeometry(.12, .12, .02, 14).rotateX(Math.PI / 2).applyMatrix4(mm.clone().multiply(M4.makeTranslation(0, (y0 + y1) / 2, .035))), () => [.82, .87, .97]); m.tube([v(px, y0, pz), v(px, y1, pz)], [.03, .03], 5, METAL(.92, .76, .34)); } for (const yy of [y0 - .03, y1 + .02]) b.add(new T.CylinderGeometry(rr + .06, rr + .06, .09, dn).translate(x, yy, z), METAL(.92, .76, .34)); }
    const roof = deco; for (let i = 0; i < 20; i++) { const a0 = i / 20 * 6.2832, a1 = (i + 1) / 20 * 6.2832, col = i % 2 ? [.9, .1, .12] : [.93, .87, .74], g = new T.BufferGeometry().setFromPoints([v(x, h + 1.4, z), v(x + Math.cos(a0) * (r + .3), h - .3, z + Math.sin(a0) * (r + .3)), v(x + Math.cos(a1) * (r + .3), h - .3, z + Math.sin(a1) * (r + .3))]); g.computeVertexNormals(); roof.add(g, () => col); }
    // a gold hoop round the eave
    b.add(new T.CylinderGeometry(r + .33, r + .33, .16, 40, 1, true).translate(x, h - .26, z), METAL(.92, .76, .34));
    // painted boards round the eave: red, gold and cream, with a mirror on every other one
    for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * 6.2832, mm = M4.makeRotationY(-a + Math.PI / 2).setPosition(x + Math.cos(a) * (r + .3), h - .1, z + Math.sin(a) * (r + .3)).clone(), hw = (r + .3) * Math.tan(Math.PI / 20), c = [[.8, .07, .09], [.93, .86, .7]][i % 2]; lb(b, mm, -hw, -.1, -.04, hw, .5, .04, () => c); lb(b, mm, -hw, .5, -.06, hw, .58, .06, METAL(.92, .72, .28)); b.add(new T.SphereGeometry(.17, 10, 6).scale(1, 1, .3).applyMatrix4(mm.clone().multiply(M4.makeTranslation(0, .2, .05))), i % 2 ? () => [.85, .62, .2] : () => [.75, .83, .95]); }
    // a scalloped valance hanging round the eave, and a finial on top
    for (let i = 0; i < 24; i++) { const a0 = i / 24 * 6.2832, a1 = (i + 1) / 24 * 6.2832, ea = aa => ({ x: x + Math.cos(aa) * (r + .3), y: h - .3, z: z + Math.sin(aa) * (r + .3) }); pennants(ea(a0), ea(a1), 1, .3, [[.82, .12, .14], CREAM], 0); }
    b.add(new T.CylinderGeometry(0, .3, .7, 12).translate(x, h + 1.3, z), () => [.95, .8, .25]); b.add(new T.SphereGeometry(.16, 12, 10).translate(x, h + 1.75, z), () => [.98, .85, .3]);
    // the galloping horses, each on its twisted brass pole. Rounded bodies, arched necks, flying manes and tails, and legs caught in mid-gallop
    const COATS = [[.93, .9, .84], [.36, .18, .09], [.13, .12, .14], [.78, .62, .4], [.62, .64, .7]], MANES = [[.85, .68, .3], [.08, .05, .04], [.8, .78, .74], [.95, .9, .8], [.16, .15, .19]], SAD = [[.8, .06, .1], [.08, .25, .75], [.1, .5, .24], [.48, .12, .6]], GOLD = [.92, .7, .24], FAR = coarse ? [8, 6] : [12, 9];
    for (let i = 0; i < CAROUSEL.horses; i++) { const { x: hx, z: hz, turn, up } = HORSES[i], coat = () => COATS[i % 5], hair = () => MANES[i % 5], sad = () => SAD[i % 4], gold = () => GOLD, m2 = M4.makeRotationY(turn).setPosition(hx, up, hz).clone(), n = coarse ? 5 : 7;
      const egg = (px, py, pz, rx, ry, rz, tilt, c) => b.add(new T.SphereGeometry(1, ...(Math.max(rx, ry, rz) > .23 ? FAR : [7, 5])).scale(rx, ry, rz).rotateZ(tilt).translate(px, py, pz).applyMatrix4(m2), c), limb = (pts, rs, c, k = n) => b.tube(pts.map(p => v(...p).applyMatrix4(m2)), rs, k, c);
      m.tube([v(hx, .5, hz), v(hx, h - .1, hz)], [.035, .035], 6, METAL(.88, .7, .3));
      egg(0, 1.28, 0, .5, .25, .2, 0, coat); egg(.3, 1.33, 0, .25, .27, .19, .3, coat); egg(-.34, 1.33, 0, .26, .26, .21, 0, coat); // barrel, chest and rump
      limb([[.36, 1.38, 0], [.53, 1.62, 0], [.62, 1.86, 0], [.7, 2.0, 0]], [.19, .145, .11, .09], coat); egg(.76, 1.98, 0, .16, .115, .095, -.5, coat); limb([[.78, 1.97, 0], [.9, 1.86, 0], [.98, 1.79, 0]], [.09, .068, .06], coat); // neck, cheeks and muzzle
      for (const e of [-1, 1]) { limb([[.66, 2.05, e * .055], [.65, 2.13, e * .065], [.66, 2.2, e * .06]], [.035, .03, .004], coat, 5); egg(.83, 2.0, e * .083, .02, .022, .014, 0, DARK); egg(.99, 1.8, e * .042, .014, .012, .012, 0, DARK);
        const f = e > 0; limb(f ? [[.34, 1.22, .11], [.58, 1.08, .12], [.52, .84, .12], [.5, .76, .12]] : [[.34, 1.22, -.11], [.44, .98, -.12], [.66, .8, -.12], [.72, .73, -.12]], [.1, .062, .042, .048], coat); limb(f ? [[-.4, 1.24, .12], [-.46, .98, .13], [-.62, .74, .13], [-.66, .64, .13]] : [[-.4, 1.24, -.12], [-.36, .96, -.13], [-.5, .74, -.13], [-.5, .62, -.13]], [.13, .075, .044, .05], coat);
        for (const [q, w] of f ? [[.5, .72], [-.68, .6]] : [[.74, .69], [-.5, .58]]) egg(q, w, e * .125, .062, .05, .055, 0, gold); // gilded hooves
        limb([[.98, 1.86, e * .06], [.84, 1.88, e * .1], [.68, 2.02, e * .085]], [.012, .012, .012], gold, 4); limb([[.84, 1.88, e * .1], [.5, 1.7, e * .16], [.16, 1.62, e * .06]], [.01, .01, .01], sad, 4); } // bridle and reins
      for (let k = 0; k < 6; k++) { const t = k / 5, px = lerp(.66, .3, t), py = lerp(2.12, 1.62, t); limb([[px, py, 0], [px - .13, py - .02, (k % 2 ? .05 : -.05)], [px - .2, py - .16, (k % 2 ? .1 : -.1)]], [.06, .05, .006], hair, 5); }
      limb([[-.56, 1.42, 0], [-.72, 1.46, 0], [-.84, 1.26, .02], [-.86, .98, 0], [-.94, .84, -.02]], [.045, .075, .085, .06, .006], hair);
      egg(-.03, 1.47, 0, .29, .085, .205, 0, sad); egg(-.25, 1.56, 0, .055, .1, .15, .3, gold); egg(.17, 1.56, 0, .045, .08, .06, -.3, gold); for (const e of [-1, 1]) { egg(-.03, 1.33, e * .19, .24, .19, .035, 0, sad); egg(-.03, 1.33, e * .222, .09, .075, .012, 0, gold); } } }

  // ---- the Ferris wheel: a big ring on two legs, with cars hanging from it
  let wheelM = null, spiralM = null, wheelG = null, rotor = null, cars10 = null; const spinDiscs = [];
  { const { x, z, r, cars } = WHEEL, cy = r + 2.2, W = new Pile(), L = new Pile(), C = new Pile(), WHITE = () => [.92, .92, .87], RED = () => [.86, .13, .15];
    // the A-frame: four splayed white legs with a cross-brace on each side, holding the hub
    for (const fz of [-1, 1]) { for (const s of [-1, 1]) L.tube([v(x + s * r * .6, 0, z + fz * 2.4), v(x, cy, z + fz * .35)], [.26, .12], 7, WHITE); L.tube([v(x - r * .34, cy * .52, z + fz * 1.45), v(x + r * .34, cy * .52, z + fz * 1.45)], [.08, .08], 5, WHITE); }
    W.add(new T.CylinderGeometry(.26, .26, 1.8, 16).rotateX(Math.PI / 2).translate(x, cy, z), RED);
    for (const f of [-1, 1]) W.add(new T.CylinderGeometry(.62, .62, .12, 20).rotateX(Math.PI / 2).translate(x, cy, z + f * .72), WHITE);
    // the two white rims, with a red spoke from the hub to each rim point
    for (const face of [-.6, .6]) for (let i = 0; i < cars; i++) { const a0 = i / cars * 6.2832, a1 = (i + 1) / cars * 6.2832; W.tube([v(x + Math.cos(a0) * r, cy + Math.sin(a0) * r, z + face), v(x + Math.cos(a1) * r, cy + Math.sin(a1) * r, z + face)], [.085, .085], 5, WHITE); W.tube([v(x, cy, z + face * .4), v(x + Math.cos(a0) * r, cy + Math.sin(a0) * r, z + face)], [.04, .055], 5, RED); }
    // an open gondola hanging from each rim point: floor, back wall and two end walls. All ten are one mesh, drawn ten times
    { C.tube([v(0, 0, -.6), v(0, 0, .6)], [.055, .055], 5, WHITE); for (const s of [-1, 1]) C.tube([v(0, 0, s * .5), v(0, -.4, s * .5)], [.03, .03], 4, WHITE); const c = () => [1, 1, 1]; C.add(block(-.5, -1.45, -.55, .5, -1.33, .55), c); C.add(block(-.5, -1.45, -.55, .5, -.4, -.45), c); C.add(block(-.5, -1.45, -.55, -.4, -.75, .55), c); C.add(block(.4, -1.45, -.55, .5, -.75, .55), c); }
    // the whole wheel is one bright unlit mesh so it reads white-and-red at night; its brightness tracks the Ferris-wheel switch
    wheelM = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); wheelM.color.setScalar(.25); const legs = L.mesh(wheelM); group.add(legs); build.push(legs); wheelG = new T.Group(); wheelG.position.set(x, cy, z); group.add(wheelG); rotor = new T.Group(); wheelG.add(rotor); const ring = W.mesh(wheelM); ring.geometry.translate(-x, -cy, -z); rotor.add(ring); // the wheel itself can turn, and come off
    cars10 = new T.InstancedMesh(C.mesh(wheelM).geometry, wheelM, cars); cars10.frustumCulled = false; for (let i = 0; i < cars; i++) { const a = i / cars * 6.2832; cars10.setMatrixAt(i, M4.makeTranslation(Math.cos(a) * r, Math.sin(a) * r, 0)); cars10.setColorAt(i, new T.Color(...[[.85, .15, .15], [.15, .4, .85], [.9, .75, .15], [.2, .7, .3], [.7, .2, .7]][i % 5])); } wheelG.add(cars10); wheelG.ring = ring.geometry;
    // a red-and-white spiral on the hub, a spinning disc on each face
    const spiralT = new T.CanvasTexture(sheet(128, 128, g => { g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#c21417'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k <= 170; k++) { const th = k / 170 * Math.PI * 7, rr = 4 + k / 170 * 58, px = 64 + Math.cos(th) * rr, py = 64 + Math.sin(th) * rr; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }));
    spiralM = new T.MeshBasicMaterial({ map: spiralT, fog: false }); spiralM.color.setScalar(.25); for (const f of [-1, 1]) { const d = new T.Mesh(new T.CircleGeometry(1.45, 30), spiralM); d.position.set(0, 0, f * .82); if (f < 0) d.rotation.y = Math.PI; wheelG.add(d); spinDiscs.push(d); } }

  // ---- the funhouse (safe inside): a big striped box with a crooked face over the door
  { const { x, z, w, d, h, door } = FUNHOUSE, t = .2, b = pile('5', x, z), zf = z + d + t, stp = [[.34, .1, .44], [.70, .20, .48], .8];
    for (const [x0, z0, x1, z1] of [[x - w - t, z - d - t, x - w, z + d + t], [x + w, z - d - t, x + w + t, z + d + t], [x - w, z - d - t, x + w, z - d]]) striped(b, null, x0, 0, z0, x1, h, z1, ...stp);
    striped(b, null, x - w, 0, z + d, x - door, h, z + d + t, ...stp); striped(b, null, x + door, 0, z + d, x + w, h, z + d + t, ...stp); striped(b, null, x - door, 2.6, z + d, x + door, h, z + d + t, ...stp);
    // inside: a checkered floor, crooked mirrors in golden frames, benches to catch your breath on and a big jack-in-the-box
    { const n = pile('5i', x, z), flat = (a, q, u, y, o, c) => n.add(new T.PlaneGeometry(a, q).rotateX(-Math.PI / 2).translate(x + u, y, z + o), () => c), gold = METAL(.8, .6, .2); for (let i = 0; i < 14; i++) for (let j = 0; j < 11; j++) flat(1, 1, i - w + .5, .012, j - d + .5, (i + j) % 2 ? [.62, .58, .5] : [.2, .08, .26]);
      for (let i = 0; i < 5; i++) { const u = -5.2 + i * 2.6, H = 2.5 + (i % 2) * .5, W = .75; n.add(block(x + u - W, .35, z - d + .01, x + u + W, .35 + H, z - d + .05), () => [.52, .62, .72]); for (let k = 0; k < 6; k++) n.add(block(x + u - W + .06 + k * .11, .6 + k * .3, z - d + .05, x + u - W + .5 + k * .11, .64 + k * .3, z - d + .055), () => [.8, .88, .95]); for (const e of [-1, 1]) { n.add(block(x + u + e * W - .06, .28, z - d, x + u + e * W + .06, .42 + H, z - d + .1), gold); n.add(new T.SphereGeometry(.11, 10, 8).translate(x + u + e * W, .46 + H, z - d + .06), gold); } for (const y of [.28, .35 + H]) n.add(block(x + u - W, y, z - d, x + u + W, y + .1, z - d + .1), gold); }
      for (const e of [-1, 1]) { const u = e * (w - .45); n.add(block(x + u - .3, .38, z - 2, x + u + .3, .46, z + 2), WOOD(.4, .26, .14)); for (const o of [-1.7, 1.7]) n.add(block(x + u - .24, 0, z + o - .06, x + u + .24, .38, z + o + .06), WOOD(.28, .18, .1)); for (let i = 0; i < 4; i++) { const o = -3 + i * 2, c = [[.95, .3, .2], [.98, .75, .15], [.3, .55, .95], [.3, .8, .45]][i]; n.add(new T.CylinderGeometry(.5, .5, .06, 24).rotateZ(Math.PI / 2).translate(x + e * (w - .04), 2.6, z + o), () => c); n.add(new T.CylinderGeometry(.27, .27, .08, 20).rotateZ(Math.PI / 2).translate(x + e * (w - .05), 2.6, z + o), () => [.92, .88, .8]); } }
      const jx = x + 4.6, jz = z - 3.2; n.add(block(jx - .6, .02, jz - .6, jx + .6, 1.1, jz + .6), () => [.2, .45, .85]); for (const y of [.02, 1.0]) for (const e of [-1, 1]) { n.add(block(jx - .64, y, jz + e * .6 - .04, jx + .64, y + .12, jz + e * .6 + .04), gold); n.add(block(jx + e * .6 - .04, y, jz - .6, jx + e * .6 + .04, y + .12, jz + .6), gold); } n.tube(Array.from({ length: 41 }, (_, i) => v(jx + Math.cos(i * .785) * .2, 1.05 + i * .02, jz + Math.sin(i * .785) * .2)), Array(41).fill(.03), 5, METAL(.7, .7, .72)); n.add(new T.SphereGeometry(.36, 18, 14).translate(jx, 2.1, jz), () => [.92, .86, .78]); n.add(new T.SphereGeometry(.09, 10, 8).translate(jx, 2.1, jz + .36), () => [.9, .15, .15]); for (const e of [-1, 1]) { n.add(new T.SphereGeometry(.05, 8, 6).translate(jx + e * .13, 2.2, jz + .32), () => [.05, .04, .08]); n.add(new T.SphereGeometry(.2, 10, 8).translate(jx + e * .36, 2.22, jz), () => [.95, .4, .15]); } n.add(new T.ConeGeometry(.24, .55, 14).translate(jx, 2.64, jz), () => [.75, .2, .5]); }
    b.add(block(x - w - t, h, z - d - t, x + w + t, h + .28, z + d + t), METAL(.45, .2, .4));
    // the clown face: a grinning red mouth round the door, white teeth, big eyes, a round nose and a mop of wild hair
    const red = () => [.86, .12, .14], wht = () => [.94, .92, .88];
    b.add(block(x - door - .34, 0, zf - .02, x - door, 2.72, zf + .14), red); b.add(block(x + door, 0, zf - .02, x + door + .34, 2.72, zf + .14), red); b.add(block(x - door - .34, 0, zf - .02, x + door + .34, .05, zf + .14), red);
    b.add(new T.TorusGeometry(door + .34, .22, 10, 22, Math.PI).translate(x, 2.6, zf + .06), red);
    for (let i = 0; i < 5; i++) { const tx = x - door + .22 + i * (2 * door - .44) / 4; b.add(block(tx - .11, 2.0, zf + .04, tx + .11, 2.45, zf + .16), wht); }
    for (const sx of [-1, 1]) { b.add(new T.SphereGeometry(.5, 16, 12).translate(x + sx * 1.35, 3.7, zf + .1), wht); b.add(new T.SphereGeometry(.2, 12, 10).translate(x + sx * 1.35, 3.7, zf + .55), () => [.08, .06, .12]); b.add(new T.TorusGeometry(.5, .1, 8, 16, Math.PI).rotateZ(.25 * sx).translate(x + sx * 1.35, 4.28, zf + .1), red); }
    b.add(new T.SphereGeometry(.42, 16, 12).translate(x, 3.02, zf + .35), () => [.95, .18, .2]);
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const hc = [[.95, .3, .2], [.98, .6, .15], [.3, .55, .95]][i % 3]; b.add(new T.SphereGeometry(.42 - i * .05, 12, 10).translate(x + sx * (w * .5 + i * .34), h + .12 + .26 * (i % 2), zf - .22 - i * .12), () => hc); } }

  // ---- the generator shed and the staff trailer
  { const { x, z, w, d, h } = GEN, b = pile('m', x, z); b.add(rough(x - w, 0, z - d, x + w, h, z + d, .05), METAL(.35, .4, .35)); b.add(block(x - w - .1, h, z - d - .1, x + w + .1, h + .12, z + d + .1), METAL(.3, .32, .3)); b.add(new T.CylinderGeometry(.12, .12, 1.2, 8).translate(x + w - .3, h + .6, z), DARK); }
  { const { x, z, turn, w, l, h } = TRAILER, c = Math.cos(turn), s = Math.sin(turn), b = pile('4', x, z), m = M4.makeRotationY(turn).setPosition(x, 0, z).clone(); b.add(block(-w, .3, -l, w, h, l).applyMatrix4(m), CANVAS(.5, .48, .42)); b.add(block(-w - .02, 1.0, -l - .02, w + .02, 1.3, l + .02).applyMatrix4(m.clone()), () => [.2, .3, .35]); for (const s2 of [-1, 1]) b.add(new T.CylinderGeometry(.32, .32, .2, 14).rotateZ(Math.PI / 2).translate(s2 * (w - .04), .32, -.3).applyMatrix4(m.clone()), DARK); b.add(block(-.5, .4, l, .5, 2.05, l + .03).applyMatrix4(m), DARK);
    const T1 = METAL(.34, .34, .36), put = (x0, y0, z0, x1, y1, z1, c) => b.add(block(x0, y0, z0, x1, y1, z1).applyMatrix4(m), c); put(-w + .15, .18, -l + .1, w - .15, .3, l - .1, T1); for (const e of [-1, 1]) { b.add(new T.CylinderGeometry(.32, .32, .2, 14).rotateZ(Math.PI / 2).translate(e * (w - .04), .32, .42).applyMatrix4(m), DARK); for (const q of [-1, 1]) put(e * .9 - .05, 0, q * (l - .35) - .05, e * .9 + .05, .2, q * (l - .35) + .05, T1); put(e * (w + .01) - .02, .3, -.72, e * (w + .01) + .02, .74, .84, T1); for (const z0 of [-2.5, -.9, 1.2]) { put(e * (w + .02) - .02, 1.45, z0, e * (w + .02) + .02, 2.1, z0 + 1.1, T1); put(e * (w + .035) - .02, 1.51, z0 + .06, e * (w + .035) + .02, 2.04, z0 + 1.04, () => [.05, .07, .1]); } } // wheels in pairs, feet at the corners, and windows
    put(-.45, .02, l + .02, .45, .2, l + .4, WOOD(.3, .2, .12)); put(-w - .04, h - .04, -l - .04, w + .04, h + .06, l + .04, T1); put(-.07, .2, -l - 1, .07, .3, -l, T1); put(-.05, 0, -l - .95, .05, .22, -l - .85, T1); }

  // ---- the booths along the midway: open-fronted prize stalls with a counter, a shelf of prizes and a scalloped awning
  const KINDS = { ring: [.92, .16, .14], hoop: [.12, .42, .88], dart: [.85, .12, .5], duck: [.14, .72, .4], striker: [.95, .58, .08], bottle: [.5, .22, .82], cotton: [.96, .46, .66], popcorn: [.98, .82, .18] };
  for (const bo of BOOTHS) { const R0 = BOOTH.R, H = BOOTH.H, b = pile(Math.atan2(bo.z - O.z, bo.x - O.x) > 0 ? '1' : '2', bo.x, bo.z), col = KINDS[bo.kind] || [.6, .4, .3], m = M4.makeRotationY(bo.turn).setPosition(bo.x, 0, bo.z).clone();
    // the open front faces the midway (+z local). back wall, two side walls, a bold colored header, a counter and a back shelf of prizes
    striped(b, m, -R0, 0, -R0, R0, H, -R0 + .16, col, CREAM); striped(b, m, -R0, 0, -R0 + .16, -R0 + .16, H, R0, col, CREAM); striped(b, m, R0 - .16, 0, -R0 + .16, R0, H, R0, col, CREAM);
    lb(b, m, -R0 + .16, 2.05, R0 - .22, R0 - .16, H, R0, () => col);
    lb(b, m, -R0 + .08, .8, R0 - .42, R0 - .08, 1.0, R0 - .05, WOOD(.34, .22, .12)); lb(b, m, -R0 + .1, 0, R0 - .34, R0 - .08, .82, R0 - .12, () => col);
    lb(b, m, -R0 + .18, 1.42, -R0 + .16, R0 - .18, 1.54, -R0 + .62, WOOD(.3, .2, .1));
    for (let i = 0; i < 4; i++) { const px = -R0 + .3 + i * (2 * R0 - .6) / 3, pc = [[.95, .2, .25], [.2, .5, .95], [.98, .8, .2], [.3, .85, .4]][i]; b.add(new T.SphereGeometry(.17, 10, 8).applyMatrix4(m.clone().multiply(M4.makeTranslation(px, 1.72, -R0 + .4))), () => pc); }
    // two front corner posts and a striped awning sloping out over the counter
    for (const sx of [-1, 1]) lb(b, m, sx * (R0 - .06) - .05, 0, R0 - .12, sx * (R0 - .06) + .05, H, R0 - .02, WOOD(.3, .2, .1));
const E = R0 + BOOTH.eave, L = (px, py, pz) => v(px, py, pz).applyMatrix4(m), quad = (A, B, C, D, c) => { tri(deco, A, B, C, c); tri(deco, A, C, D, c); };
    // a peaked roof of striped canvas on four hips that sag like cloth, a flap over the counter, a scalloped edge all round, and a pennant on the peak
    for (let q = 0; q < 4; q++) { const cs = [1, 0, -1, 0][q], sn = [0, 1, 0, -1][q], at = (j, k) => { const w = E * k, d = E * k; return L(j * w * cs + d * sn, H + (BOOTH.top - H) * (1 - k) ** 1.35, d * cs - j * w * sn); };
      for (let i = 0; i < 8; i++) { const j0 = i / 4 - 1, j1 = (i + 1) / 4 - 1, c = i % 2 ? CREAM : col; for (const [k0, k1] of [[1, .6], [.6, .28], [.28, .02]]) quad(at(j0, k0), at(j1, k0), at(j1, k1), at(j0, k1), c); }
      if (q) pennants(at(-1, 1), at(1, 1), 7, .28, [CREAM, col], 0); beamAt(b, at(-1, 1), at(1, 1), .07, WOOD(.34, .22, .12)); }
    for (let i = 0; i < 8; i++) { const a0 = (i / 4 - 1) * E, a1 = ((i + 1) / 4 - 1) * E; quad(L(a0, H - .35, E + .8), L(a1, H - .35, E + .8), L(a1, H, E), L(a0, H, E), i % 2 ? CREAM : col); } pennants(L(-E, H - .35, E + .8), L(E, H - .35, E + .8), 9, .3, [col, CREAM], 0);
    for (const e of [-1, 1]) b.tube([L(e * E * .97, 1.0, R0 - .1), L(e * E * .97, H - .36, E + .78)], [.025, .025], 5, METAL(.7, .6, .3)); b.tube([L(0, BOOTH.top - .1, 0), L(0, BOOTH.top + .8, 0)], [.03, .02], 5, METAL(.8, .65, .3)); { const y = BOOTH.top + .78; tri(deco, L(0, y, 0), L(0, y - .34, 0), L(.62, y - .17, 0), col); } }

  // ---- the big tops: striped canvas walls with tied-back doorways, a roof that swoops up to the king pole, guy ropes on stakes, and a circus ring with benches inside
  for (const o of TOPS) { const { x, z, r, h, top, door, hue } = o, s = r * Math.tan(Math.PI / 8), b = pile('t', x, z), W = [.9, .84, .7], RIM = r + .5, N = 48, put = (A, B, C, D, c) => { tri(deco, A, B, C, c); tri(deco, A, C, D, c); };
    const oct = (a, R) => { const f = ((a % (Math.PI / 4)) + Math.PI / 4 + Math.PI / 8) % (Math.PI / 4) - Math.PI / 8, d = R / Math.cos(f); return [x + Math.cos(a) * d, z + Math.sin(a) * d]; }, up = (a, k) => { const [px, pz] = oct(a, RIM * k); return v(px, roofAt(o, k), pz); };
    for (let i = 0; i < N; i++) { const a0 = i / N * 6.28319, a1 = (i + 1) / N * 6.28319, c = i % 2 ? W : hue; for (const [p, q] of [[1, .8], [.8, .58], [.58, .36], [.36, .17], [.17, .02]]) put(up(a0, p), up(a1, p), up(a1, q), up(a0, q), c); { const A = up(a0, 1), B = up(a1, 1); put(A, B, v(B.x, h - .32, B.z), v(A.x, h - .32, A.z), c); tri(deco, v(A.x, h - .32, A.z), v(B.x, h - .32, B.z), v((A.x + B.x) / 2, h - .62, (A.z + B.z) / 2), c); } }
    // the walls, side by side: each is a row of stripes, bellied a little like cloth
    for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, nx = Math.cos(a), nz = Math.sin(a), at = (t, y) => { const e = .1 * Math.sin((t / s) * 9) * (y > 0 && y < h ? 1 : .4); return v(x + nx * (r + e) - nz * t, y, z + nz * (r + e) + nx * t); }, open = q === 0 || q === 4, n = 12; for (let i = 0; i < n; i++) { const t0 = (i / n * 2 - 1) * s, t1 = ((i + 1) / n * 2 - 1) * s, c = i % 2 ? W : hue, mid = Math.abs((t0 + t1) / 2) < door; if (open && mid) { put(at(t0, 2.6), at(t1, 2.6), at(t1, h), at(t0, h), c); continue; } for (const [y0, y1] of [[0, h * .5], [h * .5, h]]) put(at(t0, y0), at(t1, y0), at(t1, y1), at(t0, y1), c); }
      if (open) for (const e of [-1, 1]) { b.tube([at(e * door, 0), at(e * door, 2.7)], [.07, .07], 6, METAL(.9, .7, .28)); const A = at(e * door, 2.6), B = at(e * (door - 1.1), 2.6), C = at(e * (door - .12), 1.25), D = at(e * (door - .3), .05); tri(deco, A, B, C, hue); tri(deco, A, C, at(e * door, 0), hue); tri(deco, C, D, at(e * door, 0), hue); } }
    b.tube([v(x, 0, z), v(x, top + 1.5, z)], [.16, .07], 8, WOOD(.42, .28, .15)); b.add(new T.SphereGeometry(.17, 10, 8).translate(x, top + 1.5, z), () => [.95, .75, .25]); tri(deco, v(x, top + 1.35, z), v(x, top + .65, z), v(x + 1.5, top + 1, z), hue);
    for (const e of [-1, 1]) for (const q of [-1, 1]) b.tube([v(x + e * 3.7, 0, z + q * 3.7), v(x + e * 3.7, roofAt(o, 5.24 / RIM) - .08, z + q * 3.7)], [.08, .06], 6, WOOD(.36, .24, .13));
    for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, A = up(a, 1), B = v(x + Math.cos(a) * (r / Math.cos(Math.PI / 8) + 2.3), .1, z + Math.sin(a) * (r / Math.cos(Math.PI / 8) + 2.3)); b.tube([A, B], [.018, .018], 4, FLATC(.5, .44, .32)); b.tube([v(B.x, -.1, B.z), v(B.x, .3, B.z)], [.05, .04], 5, WOOD(.3, .2, .12)); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, mm = M4.makeRotationY(-a).setPosition(x + Math.cos(a) * 3.1, 0, z + Math.sin(a) * 3.1).clone(); lb(b, mm, -.13, 0, -.42, .13, .24, .42, i % 2 ? () => W : () => hue); } b.add(new T.CylinderGeometry(3, 3, .03, 28).translate(x, .03, z), (X, Y, Z) => { const t = .8 + .3 * n3(X * 3, 1, Z * 3); return [.5 * t, .36 * t, .18 * t]; });
    for (const e of [-1, 1]) for (const k of [0, 1]) { const z0 = z + e * (5.7 + k * .9), z1 = z + e * (6.6 + k * .9); b.add(block(x - 2.6, 0, Math.min(z0, z1), x + 2.6, .38 + k * .45, Math.max(z0, z1)), WOOD(.26, .17, .1)); b.add(block(x - 2.65, .38 + k * .45, Math.min(z0, z1), x + 2.65, .45 + k * .45, Math.max(z0, z1)), () => hue); } }

  // ---- the small round sideshow tents, laced shut
  for (const o of SIDES) { const { x, z, r, h, top } = o, hue = [0, [.5, .1, .62], [.05, .45, .3], [.9, .42, .04]][o.hue], W = [.9, .84, .7], N = 20, b = pile('m', x, z), R1 = r + .25, at = (i, k) => { const a = i / N * 6.2832; return v(x + Math.cos(a) * R1 * k, h + (top - h) * (1 - k) ** 1.4, z + Math.sin(a) * R1 * k); };
    for (let i = 0; i < N; i++) { const c = i % 2 ? W : hue, put = (A, B, C, D) => { tri(deco, A, B, C, c); tri(deco, A, C, D, c); }, lo = (j, y) => { const a = j / N * 6.2832; return v(x + Math.cos(a) * r, y, z + Math.sin(a) * r); }; put(lo(i, 0), lo(i + 1, 0), lo(i + 1, h), lo(i, h)); for (const [p, q] of [[1, .62], [.62, .3], [.3, .02]]) put(at(i, p), at(i + 1, p), at(i + 1, q), at(i, q)); pennants(at(i, 1), at(i + 1, 1), 1, .32, [c], 0); }
    b.tube([v(x, h, z), v(x, top + .9, z)], [.05, .03], 5, METAL(.8, .65, .3)); tri(deco, v(x, top + .88, z), v(x, top + .48, z), v(x + .8, top + .68, z), hue); { const a = Math.atan2(O.z - z, O.x - x), mm = M4.makeRotationY(-a + Math.PI / 2).setPosition(x + Math.cos(a) * (r + .03), 0, z + Math.sin(a) * (r + .03)).clone(); lb(b, mm, -.03, 0, -.03, .03, h - .3, .05, DARK); for (let k = 0; k < 7; k++) lb(b, mm, -.17, .25 + k * .28, -.02, .17, .29 + k * .28, .06, FLATC(.75, .6, .3)); } }

  // ---- the exit gate at the north: a barrier that lifts when the carnival is lit
  const gate = new T.Group(); { const p = new Pile(), { x, z, w, h } = EXIT; for (const s of [-1, 1]) p.add(block(x + s * w - .22 - x, 0, z - .22 - z, x + s * w + .22 - x, h, z + .22 - z), METAL(.4, .5, .4)); p.add(block(-w - .3, h, -.3, w + .3, h + .5, .3), METAL(.45, .55, .45)); gate.add(p.mesh(metalM)); gate.position.set(EXIT.x, 0, EXIT.z); group.add(gate);
    const bar = new Pile(); for (let i = 0; i < 6; i++) bar.add(block(-w + 2 * w * i / 6, 0, -.06, -w + 2 * w * (i + .5) / 6, h - .3, .06), () => i % 2 ? [.85, .82, .3] : [.1, .1, .1]); for (const y of [.12, h - .62]) bar.add(block(-w, y, -.09, w, y + .16, .09), METAL(.4, .42, .4)); const barM = bar.mesh(metalM); barM.position.set(EXIT.x, .2, EXIT.z); group.add(barM); gate.bar = barM; }
  const gateBox = { x0: EXIT.x - EXIT.w, x1: EXIT.x + EXIT.w, y0: 0, y1: EXIT.h, z0: EXIT.z - .18, z1: EXIT.z + .18, sound: 'metal' };

  // ---- the poles and strings of bulbs over the midway
  const strung = []; { const b = pile('m', O.x, O.z); for (const p of POLES) b.tube([v(p.x, 0, p.z), v(p.x, p.h, p.z)], [.08, .06], 6, WOOD(.2, .14, .1)); for (const w of HANG) b.tube(Array.from({ length: 13 }, (_, i) => { const k = i / 6 - 1; return v(O.x + 5.2 * k, 3.6 + .7 * k * k, O.z + w); }), Array(13).fill(.014), 4, DARK); } // and the wires that the lamps over the middle hang on
  const glowT = new T.CanvasTexture(sheet(64, 64, g => { const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(.3, '#ffffff66'); k.addColorStop(1, '#ffffff00'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); })), halo = (c, o, size, to = group) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowT, color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); to.add(s); return s; };
  for (const [a, b] of STRINGS) { const n = 7, hue = [0xff6a3a, 0xffd23a, 0x3affa0, 0x3a9aff, 0xff3a9a][strung.length % 5]; for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), y = a.h - Math.sin(Math.PI * t) * .7; strung.push({ x, y, z, hue: new T.Color(hue) }); } }
  const round = []; { const { r } = WHEEL, n = 28; for (const f of [-.72, .72]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, hue = [0xffffff, 0xff2a2a][i % 2]; round.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: f, hue: new T.Color(hue) }); } } // those on the wheel turn with it
  // all the bulbs are drawn as one thing and all their glows as another, because hundreds of small things are what makes a headset lag
  const shine = (list, to) => { const bulbs = new T.InstancedMesh(new T.SphereGeometry(.05, 8, 6), new T.MeshBasicMaterial({ fog: false }), list.length), g = new T.BufferGeometry(); list.forEach((b, i) => { bulbs.setMatrixAt(i, M4.makeTranslation(b.x, b.y, b.z)); bulbs.setColorAt(i, b.hue); }); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(b => [b.x, b.y, b.z]), 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(list.length * 3), 3));
    const glows = new T.Points(g, new T.PointsMaterial({ map: glowT, size: .5, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); glows.visible = false; to.add(bulbs, glows); return { list, bulbs, glows }; }, lights = [shine(strung, group), shine(round, rotor)];
  const count = buildCount(); count.position.set(WHEEL.x, 3.5, WHEEL.z + 3.4); count.visible = false; group.add(count);
  const mountain = buildMountain({ group, glow: glowT, coarse });

  // ---- the lamps: a bulb on a little post, and a halo that only shows when it is powered
  const lamps = LAMPS.map(([x, y, z, k, c, burn, arm], i) => { const p = pile('m', x, z); p.tube(arm ? [v(x, y - .3, z), v(x, y, z), v(x + arm[0], y + arm[1], z + arm[2])] : [v(x, 0, z), v(x, y - .1, z)], arm ? [.04, .05, .03] : [.05, .04], 5, DARK); const f = { position: v() }; f.position.set(x + (arm ? arm[0] : 0), y + (arm ? arm[1] : 0), z + (arm ? arm[2] : 0)); const s = halo(new T.Color(...c), 0, .8 + k * .5); s.position.copy(f.position); return { x: f.position.x, y: f.position.y, z: f.position.z, k, c, burn, i, s, hue: new T.Color(...c), on: 0, zone: zoneOf(x, z) }; });
  const glass = new T.InstancedMesh(new T.SphereGeometry(.07, 10, 8), new T.MeshBasicMaterial({ fog: false }), lamps.length); lamps.forEach((l, i) => { glass.setMatrixAt(i, M4.makeTranslation(l.x, l.y, l.z)); glass.setColorAt(i, l.hue); }); group.add(glass); // all their bulbs are drawn as one

  // ---- the four switches, each a big lever on a box. Throw them to light the carnival
  const switches = SWITCHES.map((sw, i) => { const g = new T.Group(), p = new Pile(); p.add(block(-.22, 0, -.16, .22, .55, .16), METAL(.4, .42, .4)); p.add(new T.BoxGeometry(.3, .22, .22).translate(0, .62, 0), () => [.1, .1, .12]); if (sw.foot) { p.add(block(-.13, .62 - sw.y, -.1, .13, 0, .1), METAL(.3, .3, .32)); p.add(block(-.22, .62 - sw.y, -.16, .22, .7 - sw.y, .16), METAL(.3, .3, .32)); } g.add(p.mesh(metalM)); const lever = new T.Mesh(new T.CylinderGeometry(.03, .04, .42, 8), new T.MeshBasicMaterial({ color: 0xcc2222 })); lever.geometry.translate(0, .21, 0); lever.position.set(0, .62, 0); lever.rotation.x = -.7; g.add(lever); const knob = new T.Mesh(new T.SphereGeometry(.06, 10, 8), new T.MeshBasicMaterial({ color: 0xff3322, fog: false })); lever.add(knob); knob.position.y = .42; g.position.set(sw.x, sw.y - .62, sw.z); group.add(g); return { g, lever, knob, halo: halo(0xff3322, .5, .9) }; });

  // ---- signs on the buildings and a board by the entrance
  const artT = new T.CanvasTexture(sheet(1024, 1024, art)); artT.colorSpace = T.SRGBColorSpace; artT.anisotropy = 8;
  const face = (k, w, h) => { const g = new T.PlaneGeometry(w, h), [x, y, W, H] = PART[k], u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (x + 2 + u.getX(i) * (W - 4)) / 1024, 1 - (y + 2 + (1 - u.getY(i)) * (H - 4)) / 1024); return g; };
  const signM = new T.MeshBasicMaterial({ map: artT, fog: false }), sign = (k, x, y, z, ry, w, h, to = group) => { const m = new T.Mesh(face(k, w, h), signM); m.position.set(x, y, z); m.rotation.y = ry; to.add(m); return m; };
  const board = sign('goal', BOARD.x + Math.sin(BOARD.turn) * .02, BOARD.y, BOARD.z + Math.cos(BOARD.turn) * .02, BOARD.turn, BOARD.size, BOARD.size); { const p = new Pile(), m = M4.makeRotationY(BOARD.turn).setPosition(BOARD.x, 0, BOARD.z).clone(), k = BOARD.size / 2; lb(p, m, -k, BOARD.y - k, -.07, k, BOARD.y + k, .01, WOOD(.3, .2, .12)); for (const s of [-1, 1]) lb(p, m, s * (k - .1) - .05, 0, -.13, s * (k - .1) + .05, BOARD.y + k, -.05, WOOD(.24, .16, .1)); group.add(p.mesh(woodM)); } // the notice board stands on two legs
  for (const [z, ry] of [[.33, 0], [-.33, Math.PI]]) sign('name', ARCH.x, ARCH.h + .7, ARCH.z + z, ry, 3.8, 1.26);
  sign('ticket', TICKET.x, TICKET.h + .55, TICKET.z + TICKET.d + .42, 0, 1.3, .56); sign('funhouse', FUNHOUSE.x, FUNHOUSE.h - .1, FUNHOUSE.z + FUNHOUSE.d + .25, 0, 2.2, .94); sign('exit', EXIT.x, EXIT.h + .55, EXIT.z + .33, 0, 1.6, .8);
  // the two doors to the lobby, one under the arch and one behind the exit gate. You see where they go
  const uT = { value: 0 }; for (const [d, back] of [[DOORS.home, 1], [DOORS.exit, 0]]) { const g = new T.Group(), o = { half: d.half, h: GATE, side: GATE, square: true, a: back ? 0x35b26a : 0xd4a017, b: 0xf4ffd8 }; g.position.set(d.x, 0, d.z); g.rotation.y = back ? Math.PI : 0; frame('carnival', o, g, { tone: .8, fog: true }); g.add(swirl(o, uT, { value: 1 }, 'lobby').m); const s = new T.Mesh(face('lobby', 1.3, .56), signM); s.position.set(0, GATE + .55, .1); g.add(s); group.add(g); }
  // the staff trailer sign
  sign('back', TRAILER.x + Math.sin(TRAILER.turn) * (TRAILER.l + .05), TRAILER.h - .3, TRAILER.z + Math.cos(TRAILER.turn) * (TRAILER.l + .05), TRAILER.turn, 1.0, .44);

  // ---- decoration: strings of pennants over the midway, a tall flag pole, and props scattered at the edges
  const X_ = u => O.x + u, Z_ = w => O.z + w, PENCOLS = [[.9, .22, .24], [.98, .82, .24], [.3, .8, .45], [.3, .55, .95], [.95, .5, .2]];
  for (let i = 2; i < POLES.length; i += 2) { const a = POLES[i - 2], b2 = POLES[i]; pennants({ x: a.x, y: a.h - .15, z: a.z }, { x: b2.x, y: b2.h - .15, z: b2.z }, 6, .34, PENCOLS, .55); pennants({ x: POLES[i - 1].x, y: a.h - .15, z: POLES[i - 1].z }, { x: (POLES[i + 1] || POLES[i - 1]).x, y: a.h - .15, z: (POLES[i + 1] || POLES[i - 1]).z }, 6, .34, PENCOLS, .55); }
  // a tall flag pole by the entrance with a tattered pennant, and pennant lines fanning from the arch
  { const fx = FLAG.x, fz = FLAG.z, fp = pile('m', fx, fz); fp.tube([v(fx, 0, fz), v(fx, 7, fz)], [.12, .08], 6, METAL(.5, .5, .52)); for (let i = 0; i < 3; i++) { const yy = 6.4 - i * .5; tri(deco, { x: fx, y: yy, z: fz }, { x: fx, y: yy - .45, z: fz }, { x: fx + 1.4 - i * .3, y: yy - .2 - i * .12, z: fz }, () => [.86, .14, .16]); } pennants({ x: ARCH.x - ARCH.w, y: ARCH.h + .4, z: ARCH.z }, { x: fx, y: 6.2, z: fz }, 8, .3, PENCOLS, .9); }
  // props: crates, barrels and hay bales tucked around the edges; kept clear of the midway and the rides
  for (const p of PROPS) if (p.kind === 'c') crate(p.x, p.z, p.s, p.turn); else if (p.kind === 'b') barrel(p.x, p.z); else hay(p.x, p.z, p.turn);
  // a few bare dead trees outside the fence, as silhouettes against the sky
  for (const a of [.6, 1.5, 2.5, 3.5, 4.4, 5.3]) { const tx = O.x + Math.cos(a) * R(O.edge + 4, O.edge + 14), tz = O.z + Math.sin(a) * R(O.edge + 4, O.edge + 14), tp = pile('m', tx, tz), hh = R(5, 8); tp.tube([v(tx, 0, tz), v(tx, hh, tz)], [.4, .14], 7, WOOD(.07, .06, .05)); for (let i = 0; i < 5; i++) { const ba = R(0, 6.28), bl = R(1.5, 3); tp.tube([v(tx, hh * R(.5, .8), tz), v(tx + Math.cos(ba) * bl, hh + R(0, 2), tz + Math.sin(ba) * bl)], [.1, .03], 4, WOOD(.07, .06, .05)); } }
  // weeds growing through the dirt, puddles, and torn bills on the fence, so the lot looks lived-in and full
  const Q = new T.Quaternion();
  { const tuft = new Pile(), gcol = () => { const t = R(.7, 1.15); return [.15 * t, .19 * t, .08 * t]; }; for (let k = 0; k < 5; k++) { const a = R(0, 6.28), lean = R(.08, .34), h = R(.3, .64), x0 = Math.cos(a) * .03, z0 = Math.sin(a) * .03, tx = Math.cos(a) * lean, tz = Math.sin(a) * lean; tri(tuft, { x: x0 - .035, y: 0, z: z0 }, { x: x0 + .035, y: 0, z: z0 }, { x: tx, y: h, z: tz }, gcol); }
    const tg = tuft.mesh(woodM).geometry, N = coarse ? 200 : 420, weeds = new T.InstancedMesh(tg, woodM, N); let c = 0; for (let i = 0; i < N * 4 && c < N; i++) { const a = R(0, 6.28), rr = 6 + (O.r - 7) * Math.sqrt(R()), x = O.x + Math.cos(a) * rr, z = O.z + Math.sin(a) * rr; if (!inLot(x, z, -.6) || inLane(x, z, .5)) continue; if (Math.abs(x - O.x) < 2.2 && z < Z_(48)) continue; if (Math.hypot(x - CAROUSEL.x, z - CAROUSEL.z) < CAROUSEL.r + .4 || Math.hypot(x - WHEEL.x, z - WHEEL.z) < 3.5 || TOPS.some(o => Math.hypot(x - o.x, z - o.z) < o.r + .9)) continue; const s = R(.7, 1.6); weeds.setMatrixAt(c++, M4.compose(v(x, 0, z), Q.setFromAxisAngle(UP, R(0, 6.28)), v(s, s * R(.8, 1.35), s))); } weeds.count = c; weeds.frustumCulled = false; group.add(weeds); }
  { const sp = [], ix = []; for (let i = 0, n = 0; i < 200 && n < 14; i++) { const a = R(0, 6.28), rr = R(4, O.r - 8), x = O.x + Math.cos(a) * rr, z = O.z + Math.sin(a) * rr, w = R(.7, 1.7), near = (o, d) => Math.hypot(x - o.x, z - o.z) < d + w; if (inLane(x, z, 2) || near(CAROUSEL, CAROUSEL.r) || near(FUNHOUSE, 9) || near(TICKET, 2) || near(GEN, 2) || TOPS.some(o => near(o, o.r + 1)) || SIDES.some(o => near(o, o.r)) || BOOTHS.some(o => near(o, 2.6))) continue; const b = sp.length / 3, m = 22, q = R(0, 6); sp.push(x, .022, z); for (let k = 0; k < m; k++) { const e = k / m * 6.2832, d = w * (1 + .22 * Math.sin(e * 2 + q) + .13 * Math.sin(e * 5 + q * 2)); sp.push(x + Math.cos(e) * d * 1.3, .022, z + Math.sin(e) * d); ix.push(b, b + 1 + (k + 1) % m, b + 1 + k); } n++; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); g.setIndex(ix); const pool = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x232238, transparent: true, opacity: .72, depthWrite: false })); pool.name = 'puddles'; group.add(pool); } // still water that shows the night sky
  { const cols = [[.85, .15, .15], [.2, .4, .85], [.9, .75, .15], [.2, .7, .35], [.75, .2, .6]]; for (let i = 0, n = 0; i < 60 && n < 16; i++) { const a = R(0, 6.28), x = O.x + Math.cos(a) * (O.r - .25), z = O.z + Math.sin(a) * (O.r - .25); if (inLane(x, z, 1) || (Math.abs(x - ARCH.x) < ARCH.w + 1 && z > O.z) || (Math.abs(x - EXIT.x) < EXIT.w + 1 && z < O.z)) continue; const m = M4.makeRotationY(Math.atan2(O.x - x, O.z - z) + R(-.2, .2)).setPosition(x, R(.95, 1.7), z).clone(), col = cols[n % 5], w = R(.32, .5), h = R(.5, .72); lb(props, m, -w - .04, -h - .04, 0, w + .04, h + .04, .02, () => CREAM); lb(props, m, -w, -h, .02, w, h, .04, () => col); lb(props, m, -w, h * .28, .04, w, h * .46, .05, () => CREAM); lb(props, m, -w, -h * .22, .04, w, -h * .04, .05, () => CREAM); n++; } }
  group.add(deco.mesh(tentM)); build.push(group.children.at(-1)); group.add(props.mesh(woodM)); build.push(group.children.at(-1));

  for (const [k, p] of piles) { const m = p.mesh(k[1] === 'm' || k.startsWith('wm') || k.startsWith('cm') || k.startsWith('wr') ? metalM : woodM); group.add(m); build.push(m); }

  // ---- the night sky over the lot: deep purple, a scatter of stars, a thin far glow
  const lone = new T.InstancedMesh(cars10.geometry, wheelM, 1); lone.setMatrixAt(0, M4.makeTranslation(0, 1.32, -.08)); lone.setColorAt(0, new T.Color(1, 1, 1)); lone.frustumCulled = false; lone.visible = false; group.add(lone); // the car you fall in, in a headset
  const sky = new T.Mesh(new T.SphereGeometry(160, 20, 14), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    void main(){vec3 n=normalize(d);float u=max(n.y,0.);vec3 c=mix(vec3(.030,.016,.045),vec3(.015,.010,.030),pow(u,.5));c+=vec3(.12,.05,.02)*pow(1.-u,6.)*.6;vec3 g=floor(n*160.);float t=h(g);c+=vec3(.6,.6,.75)*step(.9972,t)*smoothstep(.05,.4,u)*(.3+.7*fract(t*813.));
    vec3 mo=normalize(vec3(-.55,.5,-.66));float md=dot(n,mo);float mk=smoothstep(.9972,.9988,md);c+=vec3(.86,.86,.78)*mk*(.8-.25*h(floor(n*220.)));c+=vec3(.5,.52,.64)*pow(max(md,0.),70.)*.22;gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }` })); sky.renderOrder = -9; group.add(sky); // drawn first, so that nothing far away is behind it
  // ---- a low mist drifting over the lot, and faint dust hanging in the air
  const mistM = new T.SpriteMaterial({ map: glowT, color: 0x363048, transparent: true, opacity: .15, blending: T.AdditiveBlending, depthWrite: false, fog: false }), mist = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, rr = R(9, O.r - 6), s = new T.Sprite(mistM); s.position.set(O.x + Math.cos(a) * rr, R(.4, 1.2), O.z + Math.sin(a) * rr); s.scale.set(R(16, 26), R(7, 11), 1); group.add(s); mist.push(s); }
  { const n = 140, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = R(0, 6.28), rr = R(0, O.r); pos[i * 3] = O.x + Math.cos(a) * rr; pos[i * 3 + 1] = R(.5, 7); pos[i * 3 + 2] = O.z + Math.sin(a) * rr; } const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); group.add(new T.Points(dg, new T.PointsMaterial({ map: glowT, color: 0xbfae84, size: .14, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); }
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 }, rim: { value: 0 }, c: { value: v(.006, .004, .010) } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}', fragmentShader: 'varying vec2 p;uniform float k,rim;uniform vec3 c;void main(){gl_FragColor=vec4(c,max(k,rim*smoothstep(.45,.95,length(p))));}', transparent: true, depthTest: false, depthWrite: false })); veil.frustumCulled = false; veil.renderOrder = 98; veil.visible = false; scene.add(veil);

  // ---- who lives here: the Barker, on the Stoker's skeleton with his own model, map and look
  const map = { area: { x0: O.x - O.r - 1, x1: O.x + O.r + 1, z0: O.z - O.r - 1, z1: O.z + O.r + 1, top: 12 }, lair: [LAIR.x, LAIR.z], rounds: ROUNDS, safe, block: beyond, posts: () => [...S0.posts.filter(p => p.top !== STEP), ...BLOCKS.map(b => ({ ...b, top: 9 }))], deck: 99, planks: false, height: (x, z) => onRide(x, z) ? STEP : 0, tight: () => false, keys: ['co', 'cg', 'cb'], crawls: false, pace: 1, hint: 'The Barker saw you! Hide in the ticket booth or the funhouse' };
  const H = await buildHunter(scene, { U, group, boxes: S0.boxes, planks: S0.planks, lamps3: sector.lamps3 }, { kind: 'barker', map, dress: dressBarker }); H.main.M.root.parent.remove(H.main.M.root, H.main.group); scene.add(H.main.M.root, H.main.group);
  // the Barker is lit by the nearest powered lamp, and by the thin night otherwise
  H.carny = (b, dt) => { const { M } = b, p = M.pos; b.sunT -= dt; if (b.sunT < 0) { b.sunT = .12; let near = null, d = 10; for (const l of lamps) { if (l.on < .1) continue; const q = Math.hypot(l.x - p.x, l.z - p.z); if (q < d) { d = q; near = l; } } b.suns[0].way.set(.3, .8, -.4).normalize(); b.suns[0].c.setRGB(...NIGHT).multiplyScalar(.22); if (near) { b.suns[1].way.set(near.x - p.x, near.y - p.y - .6, near.z - p.z).normalize(); b.suns[1].c.copy(near.hue).multiplyScalar(near.on * 2.2 / (1 + d * d * .4)); } else { b.suns[1].way.set(-.4, .5, -.6).normalize(); b.suns[1].c.setRGB(...NIGHT).multiplyScalar(.12); } } b.suns.forEach((s, i) => { const e = 1 - Math.exp(-dt * 7); M.look.uSun.value[i].lerp(s.way, e); M.look.uSunC.value[i].lerp(s.c, e); }); };

  const own = [group, sky, veil, H.veil, H.main.M.root, H.main.group];
  return { group, U, mine, H, gate, gateBox, lamps, glass, switches, lights, sky, wheelG, rotor, cars: cars10, loose: lone, fence, truck, count, mountain, wreck: { ring: wheelG.ring, car: cars10.geometry }, veil, board, uT, own, solids: S0, sector, grown: [], wheelM, spiralM, spinDiscs, mist };
}

// which ride a lamp belongs to, so a switch lights its own corner. -1 is the midway (lit by the main breaker)
function zoneOf(x, z) { if (Math.hypot(x - CAROUSEL.x, z - CAROUSEL.z) < CAROUSEL.r + 3) return 1; if (Math.hypot(x - WHEEL.x, z - WHEEL.z) < WHEEL.r + 4) return 2; if (Math.hypot(x - FUNHOUSE.x, z - FUNHOUSE.z) < FUNHOUSE.w + 5 && z < O.z - 10) return 3; return 0; }

// ---- the game in the carnival
export function createCarnival({ B, sector, sound, wallet, staff, calm, go, loud, speaking, done = () => {}, onward }) { // done: you got out. onward(seat): the wheel has crashed, on to Level 5
  const S = { in: false, bits: 0, rev: 0, lift: 0, goal: '', held: false, empty: 0, door: '', t: 0, fresh: false, paid: '', thrown: false, warned: false, been: false, seat: null, ride: null, after: 0, steer: 0 }, { U, H } = B, boxes = [...B.solids.boxes, B.gateBox], tmp = v(), at = v(), who = [], ghosts = [], others2 = new Map(), self = { id: '', pos: v(), vr: false, safe: false, lamp: false, voice: 0 }; let t = 0, asked = 0, hands2 = [];
  const tint = new T.Color(), OUT = .45, BACK = 1, MOST = 1e6, count = n => SWITCHES.reduce((a, _, i) => a + (n >> i & 1), 0), tell = text => sector.tell(text, true);
  const done3 = () => { try { return localStorage.getItem('monkey-level3') === '1'; } catch { return S.been3; } };
  const los = (a, b) => { if (between(boxes, a, b, 0)) return false; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1e-6; for (const p of B.solids.posts) { const u = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2, 0, 1); if (u > .02 && u < .98 && lerp(a.y, b.y, u) < p.top && Math.hypot(a.x + dx * u - p.x, a.z + dz * u - p.z) < p.r) return false; } return true; };
  const hunter = createHunter({ H, U, sound, calm, los, tell: text => tell(text) }), pulse = (k, ms = 40) => { for (const h of hands2) try { h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms)?.catch?.(() => {}); } catch { /* no rumble */ } }; hunter.S.thump = pulse;
  const goals = () => sector.skins.S.on ? 'You are the Barker. Catch the monkeys!' : S.ride ? S.ride.kind === 1 ? 'Hold on! Here is the carnival' : S.ride.u > LANDED ? 'CRASH!' : S.ride.u > SNAP ? 'The wheel broke off! HOLD ON!' : S.ride.u > STALL ? 'What was that noise?' : 'Enjoy the view!' : S.bits === ALL ? crew.goal || 'The carnival is lit! Ride the Ferris wheel' : `Throw the switches to light the carnival: ${count(S.bits)} of ${SWITCHES.length}`;
  function throwIt(i) { const sw = SWITCHES[i], g = B.switches[i]; if (S.in) { sound.play('clank', { at: [sw.x, sw.y, sw.z], vol: .8, rate: 1.1, to: 'sector', ref: 6 }); setTimeout(() => S.in && sound.play('unlock', { at: [sw.x, sw.y, sw.z], vol: .5, rate: 1, to: 'sector', ref: 6 }), 220); } if (hunter.S.host && S.in) hunter.lure({ x: sw.x, z: sw.z }); }
  function put(bits) { const was = S.bits; S.rev = S.rev % MOST + 1; S.bits = bits; news(was); }
  function news(was) { SWITCHES.forEach((_, i) => { if (S.bits >> i & 1 && !(was >> i & 1)) throwIt(i); }); if (S.in && S.bits !== was) { if (S.bits === ALL) { sound.play('horn', { at: [WHEEL.x, 2, WHEEL.z], vol: .7, rate: .9, to: 'sector', ref: 10 }); tell('The carnival is lit! Get to the Ferris wheel. RUN!'); } else if (S.bits) tell(`${count(S.bits)} of ${SWITCHES.length} switches. The Barker heard that!`); } }
  function prize(wheel) { done(); const how = wheel ? 'You crashed into the snow!' : 'You got out of the carnival!'; const d = new Date().toDateString(); let had = false; try { had = localStorage.getItem('monkey-carnival') === d; if (!had) localStorage.setItem('monkey-carnival', d); } catch { had = S.paid === d; } if (had || S.paid === d) { tell(how); return; } S.paid = d; wallet.add(PRIZE); sound.play('coin', { vol: .7 }); tell(`${how} +${PRIZE} coins${wheel ? '' : '. Next: Level 5'}`); }

  // ---- the doors. The way in is the portal room. home: the arch, the plain way back. exit: the lit gate, pays the prize. back: the staff trailer
  const may = (k, d) => { if (d.staff) return done3() || staff.S.in; if (d.locked) return S.bits === ALL; return true; };
  const into = (d, p) => Math.abs((p.x - d.x) * d.dx + (p.z - d.z) * d.dz) < .34 && Math.abs((p.x - d.x) * d.dz - (p.z - d.z) * d.dx) < d.half && p.y < 1.6;
  function doors(dt, P) {
    if (!S.door && !S.held) for (const [k, d] of Object.entries(DOORS)) { if (!d.half || !!d.inside !== S.in || !into(d, P.pos)) continue; if (!may(k, d)) { if (asked <= 0) { asked = 5; sound.play('buzz', { vol: .4 }); tell(d.locked ? 'The gate is locked. Light the carnival first!' : 'Finish Level 3 first to reach the carnival'); } continue; } S.door = k; S.t = 0; sound.play('creak', { vol: .5 }); break; }
    asked -= dt; if (S.door) { const was = S.t; S.t += dt; if (was < OUT && S.t >= OUT) { const k = S.door, d = DOORS[k], e = DOORS[d.to], far = d.to === 'lobby' ? 0 : .75; go(v(e.x + e.dx * far, 0, e.z + e.dz * far), Math.atan2(e.dx, e.dz)); S.in = !d.inside; if (k === 'exit') prize(); } if (S.t > OUT + BACK) S.door = ''; }
    const k = !S.door ? 0 : S.t < OUT ? smoothstep(S.t, 0, OUT * .9) : 1 - smoothstep(S.t, OUT + .12, OUT + BACK); return k;
  }
  // ---- the rides. 1: the truck comes in from the road and parks. 2: the Ferris wheel. Those in one ride sit where they really are, so everyone sees them there; only when the wheel has come off, the map moves instead of them
  const atWheel = p => Math.hypot(p.x - WHEEL.x, p.z - WHEEL.z - 2.4) < 3.3 && p.y < 2.5, crew = createCrew({ at: atWheel, here: p => inCarnival(p.x, p.z), keys: ['cl', 'cc'], board: (seat, list) => begin(2, seat, list), noun: 'Ferris wheel', step: 'Ride the wheel' });
  const IN = .5, DRIVE = 3.6, theirs = new Map(), wheelAt = { x: 0, y: 0, turn: 0, v: 0, lean: 0 }, carAt = v(), hue = new T.Color(), truckAt = { x: PARKED.x, z: PARKED.z, yaw: PARKED.yaw }, shift = v();
  function begin(kind, seat, list) { if (S.ride || seat < 0) return; S.ride = { kind, seat, t: 0, u: -1, crew: new Set(list), shake: 0, n: 0 }; if (kind === 2) sound.play('chime', { vol: .3 }); }
  function drive(seat, list) { begin(1, seat, list); parkAt(0); const q = seatAt(seat, truckAt); S.seat = { pos: v(q.x, q.y, q.z), yaw: PARKED.yaw, driver: seat === 0, ride: true }; go(S.seat.pos, PARKED.yaw); S.in = true; return true; } // from Level 3
  const parkAt = u => { const k = 1 - clamp(u / DRIVE, 0, 1); truckAt.z = lerp(PARKED.z, PARKED.from, k * k); truckAt.v = 2 * k * (PARKED.from - PARKED.z) / DRIVE; };
  function riding(dt, P, vr) {
    const r = S.ride; if (!r) return 0; const was = r.u, past = s => was < s && r.u >= s, play = (n, o) => sound.play(n, { at: S.seat?.pos.toArray(), to: 'sector', ref: 8, ...o }); r.t += dt; r.shake = Math.max(0, r.shake - dt * 1.8);
    if (r.kind === 1) {
      r.u = r.t; parkAt(r.u); const q = seatAt(r.seat, truckAt); S.seat.pos.set(q.x, q.y, q.z); if (past(DRIVE - .5)) play('creak', { vol: .5, rate: 1.4 }); if (past(DRIVE + .1)) play('clank', { vol: .5, rate: .8 });
      if (r.u > DRIVE + .5) { S.ride = S.seat = null; go(v(PARKED.x + (r.seat % 2 ? 1 : -1) * 1.9, 0, PARKED.z - 1.2 + (r.seat > 1 ? 2 : 0)), Math.PI); tell(goals()); } return 0;
    }
    if (!r.on && r.t < IN) { S.seat ??= { pos: P.pos.clone(), yaw: P.yaw, still: true }; return smoothstep(r.t, 0, IN * .9); }
    if (!r.on) { r.on = true; r.soft = calm; r.vr = vr && !calm; r.cut = SNAP + .25; r.end = r.soft ? r.cut + 2 : CRASHED; S.seat = { pos: seatOf(r.seat, 0, v()), yaw: 0, ride: true }; go(S.seat.pos, 0); }
    r.u = r.t - IN; if (!r.soft && !r.fell && r.u >= CUT) { r.fell = true; r.t += FALL - CUT; r.u += FALL - CUT; if (r.vr) { S.seat.yaw = LOOK; S.seat.n = 1; falling(r.u, carAt); S.seat.pos.set(HUB.x - 4, HUB.y, carAt.z); go(S.seat.pos, LOOK); } play('snow', { vol: .7, rate: .7 }); } // the cut, to where you fall
    rolling(r.u, wheelAt); if (r.vr && r.fell) { falling(r.u, carAt); shift.set(carAt.x - S.seat.pos.x, carAt.y - S.seat.pos.y, 0); } else { shift.set(r.u > SNAP ? wheelAt.x : 0, r.u > SNAP ? wheelAt.y : 0, 0); hang(wheelAt, shift, seatOf(r.seat, wheelAt.turn, S.seat.pos)); }
    if (past(START)) play('clank', { vol: .6, rate: .6 }); for (const k of [2.6, 4.4, 6]) if (past(k)) play('creak', { vol: .3, rate: .6 });
    if (past(STALL)) { r.shake = .5; play('bang', { vol: .6, rate: .6 }); play('groan', { vol: .6, rate: .7 }); pulse(.6, 150); } if (past(STALL + 1)) { play('creak', { vol: .8, rate: .45 }); play('zap', { vol: .6 }); }
    if (past(SNAP)) { r.shake = 1; play('bang', { vol: 1, rate: .7 }); play('tear', { vol: .9, rate: .5 }); play('shatter', { vol: .6, rate: .6 }); pulse(1, 300); }
    if (past(SNAP + .5)) { r.shake = .8; play('bang', { vol: .9, rate: .5 }); pulse(.8, 200); } if (past(FENCE) && !r.soft) { r.shake = .7; play('bang', { vol: .8, rate: 1 }); play('tear', { vol: .8, rate: .8 }); }
    if (!r.soft && past(LANDED)) { r.shake = 1.6; play('bang', { vol: 1, rate: .45 }); play('poof', { vol: 1, rate: .5 }); play('shatter', { vol: .7, rate: .5 }); play('snow', { vol: 1, rate: .4 }); pulse(1, 400); } if (!r.soft && past(LANDED + .7)) play('groan', { vol: .9, rate: .5 }); if (!r.soft && past(LANDED + 1.5)) { r.shake = 1; play('bang', { vol: .9, rate: .6 }); play('poof', { vol: .8, rate: .7 }); pulse(.7, 200); } // the wheel hits the drift, leans, and falls into it
    while (!r.soft && r.n < HITS.length && r.u >= HITS[r.n].t) { const k = HITS[r.n++].k; r.shake = Math.max(r.shake, k); play('bang', { vol: .4 + .5 * k, rate: .55 }); play('snow', { vol: .8, rate: .5 }); }
    if (r.soft && past(r.end - .12)) { play('bang', { vol: .9, rate: .5 }); play('poof', { vol: .9, rate: .5 }); pulse(1, 300); }
    if (r.u >= r.end) { S.ride = S.seat = null; S.after = 1; S.white = !r.soft; if (!onward?.(r.seat)) { const e = DOORS.lobby; go(v(e.x, 0, e.z), Math.atan2(e.dx, e.dz)); } prize(true); S.in = inCarnival(P.pos.x, P.pos.z); return 1; }
    return Math.max(1 - smoothstep(r.t, IN + .1, IN + .9), r.soft ? smoothstep(r.u, r.cut - .4, r.cut) : Math.max(smoothstep(r.u, r.end - .5, r.end - .05), r.vr ? r.fell ? 1 - smoothstep(r.u, FALL + .1, FALL + .6) : smoothstep(r.u, CUT - .2, CUT - .02) : 0));
  }
  // Where the truck and the wheel are for you to see: by your own ride, or by that of somebody else
  const M4 = new T.Matrix4(), hung = v(), none = v(); function stage(dt, ear) {
    const mine = S.ride; let one = null, two = null; for (const q of theirs.values()) { q.u += dt; if (q.kind === 1) one = q; else if (q.kind === 2) two = q; }
    if (mine?.kind !== 1) parkAt(one ? one.u : 99); if (B.truck) { B.truck.position.z = truckAt.z; for (const w of B.truck.wheels) w.rotation.x = (PARKED.z - truckAt.z) / -.4; }
    const u = mine?.kind === 2 ? mine.u : two ? two.u : -1; rolling(u < 0 ? 0 : u, wheelAt); if (u < 0) wheelAt.turn = 0; const off = u > SNAP, away = off && mine?.kind === 2, fell = away && mine.vr && mine.fell; if (!away) shift.set(0, 0, 0); wheelAt.sx = shift.x; wheelAt.sy = shift.y;
    B.group.position.copy(shift).negate(); B.mine.uShift.value.copy(shift); hang(wheelAt, none, B.wheelG.position.copy(HUB)); B.wheelG.rotation.x = wheelAt.lean; const lost = fell ? (WHEEL.cars + 7 - mine.seat) % WHEEL.cars : -1; B.loose.visible = fell; if (fell) { if (!mine.dyed) { mine.dyed = true; B.cars.getColorAt(lost, hue); B.loose.setColorAt(0, hue); B.loose.instanceColor.needsUpdate = true; } B.loose.position.copy(S.seat.pos).add(shift); B.loose.rotation.y = S.seat.yaw; } B.rotor.rotation.z = wheelAt.turn; if (u !== S.wasU) { S.wasU = u; for (let i = 0; i < WHEEL.cars; i++) { rim(i, wheelAt.turn, hung).sub(HUB); const sway = calm || u < 0 ? 0 : (off ? .22 : .04) * Math.sin(t * 2.6 + i * 1.3); B.cars.setMatrixAt(i, i === lost ? M4.makeScale(0, 0, 0) : M4.makeRotationZ(sway).setPosition(hung)); } B.cars.instanceMatrix.needsUpdate = true; }
    if (u > FENCE) { if (!B.fence.S.broken) B.fence.smash(11); } else B.fence.mend(); B.fence.update(dt); B.mountain.update(dt, t, away || mine?.on && mine.u < .08 ? wheelAt : null, /* also for a moment while it is still dark, so that it does not stutter when the wheel breaks off */ tmp.copy(ear).add(shift), calm, u - LANDED, fell ? carAt : null); S.off = away; S.air = away ? smoothstep(u, FENCE - .5, OVER + 1) : 0;
  }
  // The camera on a computer or a phone
  const CLOSE = OVER + 2, BELOW = LANDED - 2, CRASH = rolling(CRASHED, {});
  const camAt = v(), lookAt = v(); function film(cam) {
    const r = S.ride; if (!r || !S.seat || S.seat.still) return; const wide = cam.aspect < .8 ? 1.5 : 1; if (r.kind === 1) { cam.position.set(PARKED.x + 5.4 * wide, 2.3, PARKED.z - 6.5 * wide); cam.lookAt(truckAt.x, 1, truckAt.z - .6); return; }
    const u = r.u, q = S.seat.pos, a = smoothstep(u, 1.2, 5), b = smoothstep(u, STALL - .2, STALL + 1.2), c = smoothstep(u, SNAP + .15, SNAP + 1.7), d = 0;
    camAt.set(lerp(q.x + 1.5, q.x + 4.6, a), lerp(q.y + 1.1, q.y + 2.6, a), q.z + lerp(4.2, 8.5, a) * wide); camAt.lerp(at.set(q.x + 1.2, q.y + 1.3, q.z + 3.6 * wide), b * (1 - c)); lookAt.set(q.x, q.y + .5, q.z).lerp(HUB, .16 * a * (1 - b));
    camAt.lerp(at.set(HUB.x - lerp(9, 17, S.air || 0), HUB.y + lerp(1, 7, S.air || 0), HUB.z + 31 * wide), c * (1 - .35 * d)); lookAt.lerp(at.set(HUB.x + 3, HUB.y - 2.5, HUB.z), c);
    if (r.fell && !r.vr) { // three pictures: over the edge, you in your car, and the crash
      if (u > CLOSE && u <= BELOW) { camAt.set(q.x + 2.3, q.y + 1.3, q.z + 3.7 * wide); lookAt.set(q.x - .2, q.y + .45, q.z); }
      if (u > BELOW) { at.set(HUB.x + CRASH.x + 15, 0, HUB.z + 21 * wide); at.y = floor(at) + 3.2; camAt.copy(at).sub(shift); lookAt.set(HUB.x, HUB.y - lerp(4, 2, smoothstep(u, BELOW, LANDED)), HUB.z); }
    }
    at.copy(camAt).add(shift); if (S.off) camAt.y = Math.max(camAt.y, floor(at) + (u > CLOSE && u <= BELOW ? .7 : 2) - shift.y); if (!calm && r.shake) { camAt.y += Math.sin(t * 67) * .16 * r.shake; camAt.x += Math.sin(t * 59) * .12 * r.shake; } cam.position.copy(camAt); cam.lookAt(lookAt);
  }
  // The hands of somebody in a ride. sx: 1 left, -1 right
  function grip(i, sx, out, dir, nor) {
    const q = S.seat, r = S.ride, c = Math.cos(q.yaw), n = Math.sin(q.yaw), put = (a, y, b) => out.set(q.pos.x + a * c + b * n, q.pos.y + y, q.pos.z - a * n + b * c); nor.set(0, -1, 0);
    if (q.driver) { put(sx * .16, .41, .37); dir.set(n, .45, c); } else if (r?.kind === 2 && r.u > SNAP && !r.soft) { const w = t * 9 + i * 1.7 + r.seat; put(sx * (.30 + .06 * Math.sin(w)), .9 + .06 * Math.cos(w), .06); dir.set(-sx * .1, 1, 0); nor.set(n, 0, c); } else if (r?.kind === 2) { put(sx * .36, .52, .22); dir.set(n, -.1, c); } else { put(sx * .20, .16, .26); dir.set(n, -.2, c); }
  }
  function arrive() { /* placeholder to match the others' API; the carnival has no per-visit corner */ }

  function update(dt, { P, eye, way, hands, vr, others, me, ear }) {
    t += dt; const was = S.in; S.in = inCarnival(P.pos.x, P.pos.z); let dark = doors(dt, P); S.in = inCarnival(P.pos.x, P.pos.z); dark = Math.max(dark, riding(dt, P, vr)); if (S.after > 0) { S.after = Math.max(0, S.after - dt * .7); dark = Math.max(dark, smoothstep(S.after, 0, .9)); }
    { const q = B.veil.material.uniforms, r = S.ride; q.k.value = dark; q.rim.value = r?.on && r.vr ? .7 * smoothstep(r.u, SNAP - .3, SNAP + .5) * (1 - smoothstep(r.u, LANDED + .3, LANDED + 1.2)) : 0; B.veil.visible = dark > 0 || q.rim.value > 0; if (S.after > 0 && S.white || r?.on && !r.soft && r.u > LANDED + 1.3) q.c.value.set(.52, .60, .72); else q.c.value.set(.006, .004, .010); }
    sector.S.wild ||= S.in; if (S.in) sector.S.foe = hunter; hands2 = vr ? hands : []; const beast = !!sector.skins.S.on;
    who.length = ghosts.length = 0; const mates = [];
    if (S.in && !beast) { self.id = hunter.S.me; self.pos.copy(P.pos); self.vr = vr; self.voice = loud(); self.safe = !!S.ride || crew.S.in || safe(P.pos.x, P.pos.z); tmp.copy(hunter.pos).setY(1.2).sub(eye).normalize(); self.lamp = tmp.dot(way) > .9; who.push(self); }
    for (const [id, o] of others) { const r = theirs.get(id); if (!r) { o.sit = null; continue; } if (r.kind === 1) { const q = seatAt(r.seat, truckAt); r.at.set(q.x, q.y, q.z); } else hang(wheelAt, shift, seatOf(r.seat, wheelAt.turn, r.at)); o.sit = r.kind === 2 && r.u < .1 ? null : r.at; }
    for (const [id, o] of others) if (o.monkey && !o.hidden && !o.stoker) { const p = o.monkey.root.position; if (!inCarnival(p.x, p.z)) continue; const away = theirs.get(id); if (S.off && !S.ride?.crew.has(id) || !S.off && away?.kind === 2 && away.u > SNAP) { o.monkey.root.visible = false; if (o.tag) o.tag.visible = false; } mates.push(o.monkey); let q = others2.get(id); if (!q) others2.set(id, q = { id, pos: v() }); q.pos.copy(p); q.vr = !!o.monkey.arms[0].curls; q.safe = safe(p.x, p.z) || !!away || S.bits === ALL && atWheel(p); q.lamp = false; const n = o.last?.vl; q.voice = Number.isFinite(n) ? clamp(n / 100, 0, 1) : 0; who.push(q); }
    for (const g of sector.beasts) if (inCarnival(g.pos.x, g.pos.z)) ghosts.push(g);
    if (S.in && speaking() && !S.warned && !beast) { S.warned = true; tell('Your microphone is on. The Barker can hear you!'); }
    crew.update(dt, { open: S.in && S.bits === ALL && !S.ride, mine: !beast && !S.held && !S.door, me: hunter.S.me, others, riding: id => theirs.has(id), P }); B.count.visible = crew.S.open; if (crew.S.open && B.count.post(crew.S.text) && crew.S.tick) sound.play('tick', { vol: .5 });
    hunter.update(dt, { inside: S.in, visible: S.in && !S.off, who, ear: eye, vr, me: S.in && !beast ? self : null, players: ghosts }); S.held = hunter.S.caught > 0 && !hunter.S.out || !!S.seat; if (S.held) sector.S.held = true; if (S.in) sound.S.fear = beast || S.ride ? 0 : hunter.S.fear;
    if (hunter.S.out && !S.thrown) { S.thrown = true; if (S.in) { go(v(LAND.x, 0, LAND.z), Math.PI); sound.play('land', { vol: .4 }); } } if (!hunter.S.caught && S.thrown) { S.thrown = false; if (S.in) tell('The Barker caught you! You are back at the gate'); }

    // ---- the switches and the exit gate
    const anyone = S.in || mates.length || ghosts.length; if ((S.bits || S.lift) && !anyone) { S.empty += dt; if (S.empty > 12) { put(0); S.empty = 0; } } else S.empty = 0;
    if (S.in && !beast && !S.ride) SWITCHES.forEach((sw, i) => { if (S.bits >> i & 1) return; tmp.set(sw.x, sw.y, sw.z); if (vr ? hands.some(h => h.live && h.pos.distanceTo(tmp) < .34) : Math.hypot(P.pos.x - sw.x, P.pos.z - sw.z) < 1.0 && Math.abs(P.pos.y + .5 - sw.y) < 1.2) { put(S.bits | 1 << i); pulse(.9, 140); } });
    const lift = S.bits === ALL ? EXIT.h - .25 : 0; if (S.lift !== lift) S.lift = lift > S.lift ? Math.min(lift, S.lift + dt * .9) : Math.max(lift, S.lift - dt * 2.5); if (B.gate.bar) B.gate.bar.position.y = .2 + S.lift; B.gateBox.y0 = S.lift; B.gateBox.y1 = EXIT.h;
    const goal = S.in ? goals() : ''; if (goal !== S.goal) { const first = !S.goal; S.goal = goal; if (goal && first && !S.thrown) tell(goal); else sector.say(); }
    B.group.visible = S.in; if (S.in) stage(dt, ear); if (!S.in) { S.off = false; return; } if (S.ride?.kind === 1) sound.S.truck = clamp(truckAt.v / 9, .12, 1); if (!calm) B.uT.value += dt;

    // ---- light the lamps that are powered, and show the headlamp
    U.uK.value[0] = 2.3 * (calm ? 1 : 1 - .3 * hunter.S.fear * smoothstep(Math.sin(t * 3.1) + Math.sin(t * 7.7) * .6, .5, 1.6)); U.uL.value[0].copy(eye).add(shift); U.uD.value[0].copy(way); if (S.ride?.kind === 1) { U.uL.value[0].set(truckAt.x, .95, truckAt.z - 2.5); U.uD.value[0].set(0, -.035, -1).normalize(); U.uK.value[0] = 9; } U.uAll.value = 1; U.uQc.value.setScalar(0); U.uC.value.setScalar(0);
    mates.sort((a, b) => a.root.position.distanceToSquared(P.pos) - b.root.position.distanceToSquared(P.pos)); B.sector.lamps.forEach((s, i) => { const m = mates[i]; s.visible = !!m; if (m) { m.bones.head.getWorldPosition(s.position); const y = m.root.rotation.y + m.bones.head.rotation.y; tmp.set(Math.sin(y), -.08, Math.cos(y)).normalize(); s.position.addScaledVector(tmp, .2); s.position.y += .22; if (!i) { U.uL.value[1].copy(s.position).add(shift); U.uD.value[1].copy(tmp); } } }); U.uK.value[1] = mates.length ? 2 : 0;

    // a lamp is on when its zone is powered: the midway by the main breaker (switch 0), each ride by its own switch
    const powered = z => z === 0 ? (S.bits & 1) : (S.bits >> z & 1);
    B.lamps.forEach((l, i) => { const want = powered(l.zone) ? 1 : 0; l.on += (want - l.on) * (1 - Math.exp(-dt * 3)); const flick = l.burn === 2 ? .7 + .3 * Math.sin(t * 13 + i) * Math.sin(t * 7 + i) : l.burn === 1 ? .85 + .15 * Math.sin(t * 20 + i) : l.burn === 3 ? .5 + .5 * smoothstep(Math.sin(t * 1.6 + i), -.2, .6) : 1; B.mine.uFire.value[i].set(l.x, l.y, l.z, l.on * l.k); B.mine.uFlick.value[i] = calm ? l.on : flick; l.s.material.opacity = .5 * l.on * (calm ? 1 : flick); l.s.visible = l.on > .01; B.glass.setColorAt(i, tint.copy(l.hue).multiplyScalar(.3 + 1.7 * l.on)); if (Math.abs(want - l.on) > .001) B.glass.instanceColor.needsUpdate = true; });
    // the strings glow once the main breaker is on
    const mid = (S.bits & 1) ? 1 : 0, lit = S.ride?.kind === 2 && S.ride.u > STALL && !calm ? .35 + .65 * (Math.sin(t * 31) * Math.sin(t * 13) > -.1 ? 1 : 0) : 1, fresh = mid !== S.strung; S.strung = mid; for (const q of B.lights) { q.glows.visible = !!mid; if (fresh) { q.list.forEach((b, i) => q.bulbs.setColorAt(i, tint.copy(b.hue).multiplyScalar(.2 + 1.3 * mid))); q.bulbs.instanceColor.needsUpdate = true; } if (mid) { const c = q.glows.geometry.attributes.color, w = q === B.lights[1] ? lit : 1; q.list.forEach((b, i) => { const k = .4 * w * (calm ? 1 : .7 + .3 * Math.sin(t * 6 + i * .6)); c.setXYZ(i, b.hue.r * k, b.hue.g * k, b.hue.b * k); }); c.needsUpdate = true; } }
    // the Ferris wheel blazes white-and-red when its own switch is thrown; its hub spiral always turns
    { const won = (S.bits >> 2 & 1) ? 1 : 0, aim = won ? (calm ? 1 : .92 + .08 * Math.sin(t * 7)) : .22, c = B.wheelM.color, k = c.r + (aim - c.r) * (1 - Math.exp(-dt * 4)); c.setScalar(k); B.spiralM.color.setScalar(won ? (calm ? 1 : .85 + .15 * Math.sin(t * 2.4)) : .24); for (const d of B.spinDiscs) d.rotation.z -= dt * 1.1; }
    if (B.mist) B.mist.forEach((s, i) => { s.position.x += Math.sin(t * .15 + i * 1.7) * dt * .22; s.position.z += Math.cos(t * .12 + i) * dt * .18; });
    // the switches: the lever stands up and the knob glows green once thrown
    B.switches.forEach((g, i) => { const on = S.bits >> i & 1; g.lever.rotation.x += ((on ? .7 : -.7) - g.lever.rotation.x) * (1 - Math.exp(-dt * 6)); g.knob.material.color.setHex(on ? 0x33ff66 : 0xff3322); g.halo.position.set(SWITCHES[i].x, SWITCHES[i].y + .1, SWITCHES[i].z); g.halo.material.color.setHex(on ? 0x33ff66 : 0xff3322); g.halo.material.opacity = on ? .3 : .34 + .16 * Math.sin(t * 3 + i * 2); g.halo.scale.setScalar(on ? .7 : 1.0 + .02 * Math.min(18, g.halo.position.distanceTo(tmp.copy(eye).add(shift)))); });
    if (B.gate.bar) B.gate.bar.visible = S.lift < EXIT.h - .3; B.sky.position.copy(ear).add(shift);
  }
  function light({ soft, sun, fill, scene }) { soft.color.setHex(0x9a7fc8); soft.groundColor.setHex(0x241a30); soft.intensity = .55; sun.intensity = 0; fill.intensity = .5; const f = scene.fog; const k = S.air || 0; f.color.copy(AIR).lerp(OUTSIDE, k); f.near = lerp(3, 40, k); f.far = lerp(58, 210, k); }
  function share() { return { cy: [S.rev, S.bits], cr: S.ride ? [S.ride.kind, Math.round(Math.max(0, S.ride.u) * 10), S.ride.seat] : null, ...crew.share(), ...hunter.share() }; }
  function hear(peers, me) { hunter.hear(peers, me); crew.hear(peers, me); const ids = new Set(); for (const [id, p] of peers) { const q = p.cr; if (!Array.isArray(q) || q.length !== 3 || !Number.isInteger(q[2]) || q[2] < 0 || q[2] >= FULL || q[0] !== 1 && q[0] !== 2 || !Number.isInteger(q[1]) || q[1] < 0 || q[1] > 999) continue; ids.add(id); const h = theirs.get(id), u = q[1] / 10; if (!h || h.kind !== q[0] || Math.abs(h.u - u) > .5) theirs.set(id, { kind: q[0], u, seat: q[2], at: h?.at ?? v() }); } for (const id of theirs.keys()) if (!ids.has(id)) theirs.delete(id);
    for (const [, p] of peers) { const q = p.cy; /* not cs, which is what someone wears */ if (!Array.isArray(q) || q.length !== 2 || !q.every(Number.isInteger) || q[0] < 0 || q[0] > MOST || q[1] < 0 || q[1] > ALL) continue; if (q[0] > S.rev || q[0] === S.rev && (q[1] | S.bits) !== S.bits) { const was = S.bits; S.bits = q[0] > S.rev ? q[1] : S.bits | q[1]; S.rev = q[0]; news(was); } } }
  return { S, hunter, update, light, share, hear, put, arrive, drive, begin, film, grip, join() { S.rev = 0; S.bits = 0; }, leave() { hunter.leave(); theirs.clear(); }, thin() {}, test: { los, throwAll() { put(ALL); } } };
}
