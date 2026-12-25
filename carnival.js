// Level 4, "Hollowmire Carnival": an abandoned fairground at night, with the Barker in it (hunter.js decides what he does, monster.js moves him).
// You come in under the arch. The power is out. Throw the four switches — the generator, the merry-go-round, the Ferris wheel and the funhouse — to light the carnival,
// and the exit gate at the north opens. Everyone in a room shares the switches and the gate. The ticket booth and the funhouse are safe. This file draws it all and runs the game in it.
import * as T from 'three';
import { frame } from './frames.js';
import { O, inCarnival, inLot, height, keepIn, ARCH, TICKET, CAROUSEL, WHEEL, FUNHOUSE, GEN, TRAILER, EXIT, LAIR, BOOTHS, SWITCHES, ALL, PRIZE, LAMPS, POLES, STRINGS, HANG, FLAG, BOARD, PROPS, HORSES, STEP, onRide, DOORS, GATE, LAND, inTicket, inFunhouse, safe, beyond, solids, BLOCKS, ROUNDS, EYES } from './carnival-plan.js';
import { Pile, n3, sheet, block, beam, boulder, rough } from './hollow.js';
import { buildHunter, createHunter, dressBarker } from './hunter.js';
import { between } from './world.js';
import { swirl } from './portals.js';

export { PRIZE };
const F1 = '"Lilita One", Nunito, "Arial Black", sans-serif', F2 = 'Nunito, "Trebuchet MS", Verdana, sans-serif';
const AIR = new T.Color(0x0b0a14), NIGHT = [.34, .30, .50];   // the colour of the night air over the lot
const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v(0, 1, 0);
let seed = 7331; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };

// ---- colours. Painted wood with chipped stripes, dull canvas, rusted steel, bright trim
const FLATC = (r, g, b) => () => [r, g, b], DARK = FLATC(.03, .03, .035);
const WOOD = (r = .23, g = .15, b = .09) => { const t = R(.8, 1.12); return (x, y, z) => { const k = t * (.84 + .2 * Math.sin((x + z) * 11 + y * 17)); return [r * k, g * k, b * k]; }; };
const CANVAS = (r, g, b) => (x, y, z) => { const t = smoothstep(n3(x * 2.4, y * 2.4, z * 2.4), .1, .6) * .4; return [lerp(r, .1, t), lerp(g, .08, t), lerp(b, .06, t)]; };
const METAL = (r, g, b) => (x, y, z) => { const rust = smoothstep(n3(x * 3.5, y * 3.5, z * 3.5), .2, .55) * .6; return [lerp(r, .22, rust), lerp(g, .10, rust), lerp(b, .05, rust)]; };
const PAVE = (x, y, z) => { const t = .5 + .5 * n3(x * .8, 0, z * .8), crack = smoothstep(Math.abs(n3(x * .5, 3, z * .5)), 0, .04) * .4; return [(.07 + .03 * t) * crack, (.065 + .028 * t) * crack, (.075 + .03 * t) * crack]; };

// ---- light: a dark night, the lamps that are powered, and the headlamp Sector B already gives you. A faint moon, but no baked shadows
function lighting(U, mine) {
  return (mat, { own = 0 } = {}) => {
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uK: U.uK, uL: U.uL, uD: U.uD }, mine);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;').replace('#include <project_vertex>', `#include <project_vertex>
        {vec4 q=vec4(transformed,1.);vec3 n=normal;
        #ifdef USE_INSTANCING
        q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
        #endif
        vW=(modelMatrix*q).xyz;vN=normalize(mat3(modelMatrix)*n);}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW,vN;uniform vec3 uL[2],uD[2],uNight;uniform float uK[2];uniform vec4 uFire[${LAMPS.length}];uniform vec3 uHue[${LAMPS.length}];uniform float uFlick[${LAMPS.length}];uniform highp sampler2D uGrain;
        vec3 beam(vec3 at,vec3 way,float k,vec3 n){vec3 q=vW-at;float r=length(q);q/=r;float c=dot(q,way);return vec3(1.,.95,.86)*k*(.75*smoothstep(.72,.97,c)+.25*smoothstep(-.1,.85,c))*(.25+.75*max(dot(n,-q),0.))/(1.+.05*r*r);}`)
        .replace('#include <opaque_fragment>', `
        vec3 n=normalize(vN);
        #ifndef USE_MAP
        {vec2 g=abs(n.y)>.6?vW.xz*.6:vec2(vW.x+vW.z,vW.y)*.6;float t=texture2D(uGrain,g).r;diffuseColor.rgb*=.5+1.05*t;
          vec3 dx=dFdx(vW),dy=dFdy(vW),a=cross(dy,n),b=cross(n,dx);float d=dot(dx,a),far=exp(-distance(vW,cameraPosition)*.14);n=normalize(abs(d)*n-.05*far*sign(d)*(dFdx(t)*a+dFdy(t)*b));}
        #endif
        vec3 lit=uNight*(.085+.06*n.y)+uNight*max(dot(n,normalize(vec3(.3,.82,.45))),0.)*.62;
        for(int i=0;i<${LAMPS.length};i++){float w=uFire[i].w;if(w<=0.)continue;vec3 q=uFire[i].xyz-vW;float r2=dot(q,q);lit+=uHue[i]*w*uFlick[i]*(.3+.7*max(dot(n,q)/sqrt(r2),0.))*2.8/(1.+r2*.6/(w*w));}
        if(uK[0]>0.){lit+=beam(uL[0],uD[0],uK[0],n);vec3 q=vW-uL[0];lit+=vec3(.9,.95,1.)*uK[0]*.06/(1.+dot(q,q)*.35);}if(uK[1]>0.)lit+=beam(uL[1],uD[1],uK[1],n);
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
  { const k = 3.4, X = x => 256 + (x - O.x) * k, Y = z => 300 + (z - O.z) * k; g.fillStyle = '#241a30'; g.beginPath(); g.arc(256, 300, 150, 0, 7); g.fill();
    g.strokeStyle = '#4a3a60'; g.lineWidth = 10; g.beginPath(); g.moveTo(X(O.x), Y(ARCH.z)); g.lineTo(X(O.x), Y(EXIT.z)); g.stroke();
    const dot = (p, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(X(p.x), Y(p.z), r, 0, 7); g.fill(); }, tag = (s, p, dy, c) => { g.font = `800 15px ${F2}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#120a1a'; g.strokeText(s, X(p.x), Y(p.z) + dy); text(s, X(p.x), Y(p.z) + dy, 15, c, { f: F2 }); };
    SWITCHES.forEach(s => { dot(s, 11, '#ff3b2e'); text('⚡', X(s.x), Y(s.z) + 1, 15, '#fff'); }); dot(CAROUSEL, 9, '#c060ff'); dot(WHEEL, 9, '#40a0ff'); dot(TICKET, 8, '#40c060'); dot(FUNHOUSE, 9, '#40c060'); dot(EXIT, 10, '#ffd21f');
    tag('WHEEL', WHEEL, 22, '#8ac4ff'); tag('CAROUSEL', CAROUSEL, 22, '#d9a6ff'); tag('TICKETS', TICKET, -20, '#9fe0a8'); tag('FUNHOUSE', FUNHOUSE, 22, '#9fe0a8'); tag('EXIT', EXIT, -18, '#ffe9a8'); tag('IN', { x: O.x, z: ARCH.z }, 20, '#f0e6cc');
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
export async function buildCarnival(scene, sector, { renderer, coarse }) {
  const { U } = sector, group = new T.Group(), S0 = solids(); group.name = 'carnival'; group.visible = false; scene.add(group); const at = v(), M4 = new T.Matrix4();
  const grain = new T.CanvasTexture(sheet(256, 256, (g, w) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, w); for (let i = 0; i < 1400; i++) { const x = R(0, w), y = R(0, w), r = R(1.5, 8), l = Math.floor(R(40, 210)); g.fillStyle = `rgba(${l},${l},${l},.26)`; g.beginPath(); g.ellipse(x, y, r * .5, r, i, 0, 7); g.fill(); } })); grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.anisotropy = 4;
  const mine = { uGrain: { value: grain }, uNight: { value: v(...NIGHT) }, uFire: { value: LAMPS.map(([x, y, z, k]) => new T.Vector4(x, y, z, 0)) }, uHue: { value: LAMPS.map(([, , , , c]) => v(...c)) }, uFlick: { value: LAMPS.map(() => 1) } }, lit = lighting(U, mine);
  const woodM = lit(new T.MeshBasicMaterial({ vertexColors: true })), metalM = lit(new T.MeshBasicMaterial({ vertexColors: true })), tentM = lit(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  for (const m of [woodM, metalM, tentM]) m.color.setRGB(1, 1, 1);
  const piles = new Map(), pile = (kind, x, z) => { const k = kind + (Math.hypot(x - O.x, z - O.z) < 6 ? 'c' : Math.floor((Math.atan2(z - O.z, x - O.x) / 6.2832 + .5) * 5.999)); return piles.get(k) ?? piles.set(k, new Pile()).get(k); }, build = [];
  // shared decoration piles: cloth (pennants, awnings, flags) and wooden props (crates, barrels, hay)
  const deco = new Pile(), props = new Pile(), CREAM = [.86, .82, .72];
  const lb = (b, m, x0, y0, z0, x1, y1, z1, c) => b.add(block(x0, y0, z0, x1, y1, z1).applyMatrix4(m.clone()), c);
  // a wall in upright stripes. The colors sit in the corners of a shape, so every stripe is a shape of its own
  const striped = (b, m, x0, y0, z0, x1, y1, z1, c0, c1, w = .3) => { const long = x1 - x0 > z1 - z0, a = long ? x0 : z0, l = long ? x1 - x0 : z1 - z0, n = Math.max(2, Math.round(l / w)); for (let i = 0; i < n; i++) { const p = a + l * i / n, q = a + l * (i + 1) / n, c = i % 2 ? c1 : c0, g = long ? block(p, y0, z0, q, y1, z1) : block(x0, y0, p, x1, y1, q); b.add(m ? g.applyMatrix4(m) : g, () => c); } };
  const tri = (b, a, p, q, c) => { const g = new T.BufferGeometry().setFromPoints([v(a.x, a.y, a.z), v(p.x, p.y, p.z), v(q.x, q.y, q.z)]); g.computeVertexNormals(); b.add(g, typeof c === 'function' ? c : () => c); };
  const sagPt = (a, b, t, sag) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - sag * Math.sin(Math.PI * t), z: lerp(a.z, b.z, t) });
  // a string of triangular pennants (also doubles as a scalloped stall valance when short)
  const pennants = (a, b, n, drop, cols, sag = .5) => { for (let i = 0; i < n; i++) { const s0 = sagPt(a, b, i / n, sag), s1 = sagPt(a, b, (i + 1) / n, sag), ap = { x: (s0.x + s1.x) / 2, y: (s0.y + s1.y) / 2 - drop, z: (s0.z + s1.z) / 2 }, c = cols[i % cols.length]; tri(deco, s0, s1, ap, () => c); } };
  // a crate, a barrel and a hay bale, for set dressing at the edges of the lot
  const crate = (x, z, s, rot) => { const m = M4.makeRotationY(rot).setPosition(x, 0, z), w = WOOD(.3, .2, .11); lb(props, m, -s, 0, -s, s, s * 2, s, w); lb(props, m, -s, s * 2 - .06, -s, s, s * 2, s, WOOD(.24, .16, .09)); for (const e of [-1, 1]) { lb(props, m, -s - .02, s * .7, e * s - .02, s + .02, s * .78, e * s + .02, DARK); lb(props, m, e * s - .02, s * .7, -s - .02, e * s + .02, s * .78, s + .02, DARK); } };
  const barrel = (x, z) => { const b = pile('m', x, z); b.add(new T.CylinderGeometry(.42, .36, 1.3, 14).translate(x, .65, z), WOOD(.26, .17, .1)); for (const yy of [.3, .65, 1.0]) b.add(new T.CylinderGeometry(.44, .44, .07, 14).translate(x, yy, z), METAL(.3, .3, .32)); };
  const hay = (x, z, rot) => { const m = M4.makeRotationY(rot).setPosition(x, 0, z); lb(props, m, -.75, 0, -.5, .75, .9, .5, FLATC(.46, .4, .16)); for (let i = -2; i <= 2; i++) lb(props, m, -.75, .12, i * .2 - .02, .76, .78, i * .2 + .02, FLATC(.3, .26, .1)); };

  // ---- the paved ground, and a low fence of boards all round
  { const N = coarse ? 70 : 96, g = new T.PlaneGeometry(2 * O.edge, 2 * O.edge, N, N).rotateX(-Math.PI / 2).translate(O.x, 0, O.z), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x - O.x, z - O.z); p.setY(i, r > O.r ? Math.min(1.6, (r - O.r) * .5) : 0); } g.computeVertexNormals(); const m = new Pile().add(g, (x, y, z) => { if (!inLot(x, z)) return [.045, .05, .035]; const n = .5 + .5 * n3(x * .6, 1, z * .6), pud = smoothstep(n3(x * .4, 7, z * .4), -.5, -.22), pathT = 1 - smoothstep(Math.abs(x - O.x), 2.5, 6.5), k = (.72 + .5 * n) * (1 - .42 * pud); return [lerp(.072, .14, pathT) * k, lerp(.06, .115, pathT) * k, lerp(.046, .085, pathT) * k]; }).mesh(woodM); m.name = 'floor'; group.add(m); }
  { const n = 72, b = new Pile(); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), x = O.x + c * (O.r + .4), z = O.z + s * (O.r + .4); b.add(block(x - .12, 0, z - .12, x + .12, 2.4 + .3 * n3(c * 4, 0, s * 4), z + .12), WOOD(.18, .12, .08)); const e = (i + 1) / n * 6.2832, X1 = O.x + Math.cos(e) * (O.r + .4), Z1 = O.z + Math.sin(e) * (O.r + .4); for (const y of [.7, 1.75]) { const l = Math.hypot(X1 - x, Z1 - z); b.add(new T.BoxGeometry(l + .1, .22, .07).rotateZ(.05 * n3(c * 9, y, s * 9)).rotateY(-Math.atan2(Z1 - z, X1 - x)).translate((x + X1) / 2, y, (z + Z1) / 2), WOOD(.2, .13, .085)); } } group.add(b.mesh(woodM)); }

  // ---- the entrance arch, with a painted sign
  { const { x, z, w, h } = ARCH, b = pile('m', x, z); for (const s of [-1, 1]) b.add(block(x + s * w - .22, 0, z - .22, x + s * w + .22, h, z + .22), METAL(.4, .18, .14)); b.add(block(x - w - .3, h, z - .3, x + w + .3, h + .6, z + .3), METAL(.45, .2, .16)); for (let i = 0; i < 9; i++) b.add(block(x - w + 2 * w * i / 9, h + .6, z - .05, x - w + 2 * w * (i + .5) / 9, h + .9 + .25 * Math.sin(i), z + .05), () => [.6, .3, .1]); }

  // ---- the ticket booth (safe)
  { const { x, z, w, d, h } = TICKET, t = .12, b = pile('m', x, z); for (const [x0, z0, x1, z1] of [[x - w - t, z - d - t, x - w, z + d + t], [x + w, z - d - t, x + w + t, z + d + t], [x - w, z - d - t, x + w, z - d]]) striped(b, null, x0, 0, z0, x1, h, z1, [.72, .12, .14], [.86, .82, .74], .32); b.add(block(x - w, 1.5, z + d, x + w, h, z + d + t), () => [.5, .45, .4]); b.add(block(x - w - .4, h, z - d - .4, x + w + .4, h + .25, z + d + .4), METAL(.5, .2, .16)); b.add(block(x - w + .1, 1.1, z + d - .02, x + w - .1, 1.5, z + d + .05), DARK); }

  // ---- the merry-go-round: a round platform, a tented roof, and a ring of horses on poles
  { const { x, z, r, h } = CAROUSEL, b = pile('c', x, z), m = pile('cm', x, z); m.tube([v(x, 0, z), v(x, h + .4, z)], [.5, .3], 10, METAL(.6, .5, .3)); b.add(new T.CylinderGeometry(r, r, .16, 28).translate(x, .42, z), WOOD(.4, .22, .1)); b.add(new T.CylinderGeometry(r - .05, r - .05, .04, 28).translate(x, .5, z), () => [.62, .1, .12]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; m.tube([v(x + Math.cos(a) * (r - .3), .5, z + Math.sin(a) * (r - .3)), v(x + Math.cos(a) * (r - .3), h - .4, z + Math.sin(a) * (r - .3))], [.05, .05], 6, METAL(.7, .6, .35)); }
    const roof = new Pile(); for (let i = 0; i < 20; i++) { const a0 = i / 20 * 6.2832, a1 = (i + 1) / 20 * 6.2832, col = i % 2 ? [.82, .12, .14] : [.9, .86, .78], g = new T.BufferGeometry().setFromPoints([v(x, h + 1.3, z), v(x + Math.cos(a0) * (r + .3), h - .3, z + Math.sin(a0) * (r + .3)), v(x + Math.cos(a1) * (r + .3), h - .3, z + Math.sin(a1) * (r + .3))]); g.computeVertexNormals(); roof.add(g, () => col); } group.add(roof.mesh(tentM));
    // a scalloped valance hanging round the eave, and a finial on top
    for (let i = 0; i < 24; i++) { const a0 = i / 24 * 6.2832, a1 = (i + 1) / 24 * 6.2832, ea = aa => ({ x: x + Math.cos(aa) * (r + .3), y: h - .3, z: z + Math.sin(aa) * (r + .3) }); pennants(ea(a0), ea(a1), 1, .3, [[.82, .12, .14], CREAM], 0); }
    b.add(new T.CylinderGeometry(0, .3, .7, 12).translate(x, h + 1.3, z), () => [.95, .8, .25]); b.add(new T.SphereGeometry(.16, 12, 10).translate(x, h + 1.75, z), () => [.98, .85, .3]);
    // the galloping horses, each on its brass pole: body, neck, head, mane, tail, saddle and four legs
    const MANE = FLATC(.12, .08, .07), BODIES = [[.92, .88, .82], [.86, .72, .6], [.8, .82, .9]], SAD = [[.9, .2, .25], [.2, .45, .9], [.95, .78, .2], [.3, .8, .45]];
    for (let i = 0; i < CAROUSEL.horses; i++) { const { x: hx, z: hz, turn, up } = HORSES[i], bc = BODIES[i % 3], body = () => bc, m2 = M4.makeRotationY(turn).setPosition(hx, up, hz).clone();
      m.tube([v(hx, .5, hz), v(hx, h - .5, hz)], [.035, .035], 5, METAL(.85, .72, .35));
      lb(b, m2, -.5, 1.05, -.17, .5, 1.52, .17, body); lb(b, m2, .3, 1.38, -.14, .62, 2.02, .14, body); lb(b, m2, .5, 1.9, -.12, .92, 2.22, .12, body); lb(b, m2, .86, 1.86, -.1, 1.02, 2.06, .1, body);
      lb(b, m2, .3, 1.5, -.05, .64, 2.16, .05, MANE); lb(b, m2, -.6, 1.15, -.06, -.36, 1.62, .06, MANE);
      for (const sz of [-1, 1]) { lb(b, m2, .34, .5, sz * .12 - .05, .46, 1.12, sz * .12 + .05, body); lb(b, m2, -.46, .5, sz * .12 - .05, -.34, 1.12, sz * .12 + .05, body); b.add(new T.SphereGeometry(.07, 8, 6).applyMatrix4(m2.clone().multiply(M4.makeTranslation(.56, 2.24, sz * .07))), body); }
      lb(b, m2, -.18, 1.48, -.19, .22, 1.62, .19, () => SAD[i % 4]); } }

  // ---- the Ferris wheel: a big ring on two legs, with cars hanging from it
  let wheelM = null, spiralM = null; const spinDiscs = [];
  { const { x, z, r, cars } = WHEEL, cy = r + 2.2, W = new Pile(), WHITE = () => [.92, .92, .87], RED = () => [.86, .13, .15];
    // the A-frame: four splayed white legs with a cross-brace on each side, holding the hub
    for (const fz of [-1, 1]) { for (const s of [-1, 1]) W.tube([v(x + s * r * .6, 0, z + fz * 2.4), v(x, cy, z + fz * .35)], [.26, .12], 7, WHITE); W.tube([v(x - r * .34, cy * .52, z + fz * 1.45), v(x + r * .34, cy * .52, z + fz * 1.45)], [.08, .08], 5, WHITE); }
    W.add(new T.CylinderGeometry(.26, .26, 1.8, 16).rotateX(Math.PI / 2).translate(x, cy, z), RED);
    for (const f of [-1, 1]) W.add(new T.CylinderGeometry(.62, .62, .12, 20).rotateX(Math.PI / 2).translate(x, cy, z + f * .72), WHITE);
    // the two white rims, with a red spoke from the hub to each rim point
    for (const face of [-.6, .6]) for (let i = 0; i < cars; i++) { const a0 = i / cars * 6.2832, a1 = (i + 1) / cars * 6.2832; W.tube([v(x + Math.cos(a0) * r, cy + Math.sin(a0) * r, z + face), v(x + Math.cos(a1) * r, cy + Math.sin(a1) * r, z + face)], [.085, .085], 5, WHITE); W.tube([v(x, cy, z + face * .4), v(x + Math.cos(a0) * r, cy + Math.sin(a0) * r, z + face)], [.04, .055], 5, RED); }
    // an open gondola swinging from each rim point: floor, back wall and two end walls
    for (let i = 0; i < cars; i++) { const a = i / cars * 6.2832, px = x + Math.cos(a) * r, py = cy + Math.sin(a) * r, top = py - .4, flr = py - 1.45, col = [[.85, .15, .15], [.15, .4, .85], [.9, .75, .15], [.2, .7, .3], [.7, .2, .7]][i % 5];
      W.tube([v(px, py, z - .6), v(px, py, z + .6)], [.055, .055], 5, WHITE);
      for (const s of [-1, 1]) W.tube([v(px, py, z + s * .5), v(px, top, z + s * .5)], [.03, .03], 4, WHITE);
      W.add(block(px - .5, flr, z - .55, px + .5, flr + .12, z + .55), () => col);
      W.add(block(px - .5, flr, z - .55, px + .5, top, z - .45), () => col);
      W.add(block(px - .5, flr, z - .55, px - .4, top - .35, z + .55), () => col);
      W.add(block(px + .4, flr, z - .55, px + .5, top - .35, z + .55), () => col); }
    // the whole wheel is one bright unlit mesh so it reads white-and-red at night; its brightness tracks the Ferris-wheel switch
    wheelM = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); wheelM.color.setScalar(.25); const wheelMesh = W.mesh(wheelM); group.add(wheelMesh); build.push(wheelMesh);
    // a red-and-white spiral on the hub, a spinning disc on each face
    const spiralT = new T.CanvasTexture(sheet(128, 128, g => { g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#c21417'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k <= 170; k++) { const th = k / 170 * Math.PI * 7, rr = 4 + k / 170 * 58, px = 64 + Math.cos(th) * rr, py = 64 + Math.sin(th) * rr; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }));
    spiralM = new T.MeshBasicMaterial({ map: spiralT, fog: false }); spiralM.color.setScalar(.25); for (const f of [-1, 1]) { const d = new T.Mesh(new T.CircleGeometry(1.45, 30), spiralM); d.position.set(x, cy, z + f * .82); if (f < 0) d.rotation.y = Math.PI; group.add(d); spinDiscs.push(d); } }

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
  const KINDS = { ring: [.8, .3, .2], hoop: [.2, .5, .8], dart: [.7, .2, .5], duck: [.3, .7, .4], striker: [.8, .6, .1], bottle: [.5, .3, .7], cotton: [.9, .6, .7], popcorn: [.9, .8, .3] };
  for (const bo of BOOTHS) { const R0 = 1.1, H = 2.4, b = pile(Math.atan2(bo.z - O.z, bo.x - O.x) > 0 ? '1' : '2', bo.x, bo.z), col = KINDS[bo.kind] || [.6, .4, .3], m = M4.makeRotationY(bo.turn).setPosition(bo.x, 0, bo.z).clone();
    // the open front faces the midway (+z local). back wall, two side walls, a bold colored header, a counter and a back shelf of prizes
    striped(b, m, -R0, 0, -R0, R0, H, -R0 + .16, col, CREAM); striped(b, m, -R0, 0, -R0 + .16, -R0 + .16, H, R0, col, CREAM); striped(b, m, R0 - .16, 0, -R0 + .16, R0, H, R0, col, CREAM);
    lb(b, m, -R0 + .16, 1.98, R0 - .22, R0 - .16, H, R0, () => col);
    lb(b, m, -R0 + .08, .8, R0 - .42, R0 - .08, 1.0, R0 - .05, WOOD(.34, .22, .12)); lb(b, m, -R0 + .1, 0, R0 - .34, R0 - .08, .82, R0 - .12, () => col);
    lb(b, m, -R0 + .18, 1.42, -R0 + .16, R0 - .18, 1.54, -R0 + .62, WOOD(.3, .2, .1));
    for (let i = 0; i < 4; i++) { const px = -R0 + .3 + i * (2 * R0 - .6) / 3, pc = [[.95, .2, .25], [.2, .5, .95], [.98, .8, .2], [.3, .85, .4]][i]; b.add(new T.SphereGeometry(.17, 10, 8).applyMatrix4(m.clone().multiply(M4.makeTranslation(px, 1.72, -R0 + .4))), () => pc); }
    // two front corner posts and a striped awning sloping out over the counter
    for (const sx of [-1, 1]) lb(b, m, sx * (R0 - .06) - .05, 0, R0 - .12, sx * (R0 - .06) + .05, H, R0 - .02, WOOD(.3, .2, .1));
    const aw = new Pile(), bk = p => v(p.x, p.y, p.z), corners = [[-R0 - .34, H + .25, -R0 - .3], [R0 + .34, H + .25, -R0 - .3], [R0 + .34, H - .32, R0 + .7], [-R0 - .34, H - .32, R0 + .7]].map(([x, y, z]) => bk({ x, y, z }).applyMatrix4(m.clone()));
    for (let i = 0, n = 9; i < n; i++) { const p = (a, q, t) => corners[a].clone().lerp(corners[q], t), c = i % 2 ? CREAM : col, A = p(0, 1, i / n), B = p(0, 1, (i + 1) / n), C = p(3, 2, (i + 1) / n), D = p(3, 2, i / n); tri(aw, A, B, C, () => c); tri(aw, A, C, D, () => c); for (const q of [A, B, C, D]) q.y += .03; tri(aw, A, C, B, () => c); tri(aw, A, D, C, () => c); } /* the lining, and the top */ group.add(aw.mesh(tentM));
    // the scalloped valance hanging from the awning's front edge, and a pole-top sign nameplate
    pennants(corners[3], corners[2], 7, .33, [col, CREAM], .04);
    lb(b, m, -R0 - .3, H + .22, -R0 - .3, R0 + .3, H + .36, -R0 - .12, () => col); }

  // ---- the exit gate at the north: a barrier that lifts when the carnival is lit
  const gate = new T.Group(); { const p = new Pile(), { x, z, w, h } = EXIT; for (const s of [-1, 1]) p.add(block(x + s * w - .22 - x, 0, z - .22 - z, x + s * w + .22 - x, h, z + .22 - z), METAL(.4, .5, .4)); p.add(block(-w - .3, h, -.3, w + .3, h + .5, .3), METAL(.45, .55, .45)); gate.add(p.mesh(metalM)); gate.position.set(EXIT.x, 0, EXIT.z); group.add(gate);
    const bar = new Pile(); for (let i = 0; i < 6; i++) bar.add(block(-w + 2 * w * i / 6, 0, -.06, -w + 2 * w * (i + .5) / 6, h - .3, .06), () => i % 2 ? [.85, .82, .3] : [.1, .1, .1]); for (const y of [.12, h - .62]) bar.add(block(-w, y, -.09, w, y + .16, .09), METAL(.4, .42, .4)); const barM = bar.mesh(metalM); barM.position.set(EXIT.x, .2, EXIT.z); group.add(barM); gate.bar = barM; }
  const gateBox = { x0: EXIT.x - EXIT.w, x1: EXIT.x + EXIT.w, y0: 0, y1: EXIT.h, z0: EXIT.z - .18, z1: EXIT.z + .18, sound: 'metal' };

  // ---- the poles and strings of bulbs over the midway
  const strung = []; { const b = pile('m', O.x, O.z); for (const p of POLES) b.tube([v(p.x, 0, p.z), v(p.x, p.h, p.z)], [.08, .06], 6, WOOD(.2, .14, .1)); for (const w of HANG) b.tube(Array.from({ length: 13 }, (_, i) => { const k = i / 6 - 1; return v(O.x + 5.2 * k, 3.6 + .7 * k * k, O.z + w); }), Array(13).fill(.014), 4, DARK); } // and the wires that the lamps over the middle hang on
  const glowT = new T.CanvasTexture(sheet(64, 64, g => { const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(.3, '#ffffff66'); k.addColorStop(1, '#ffffff00'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); })), halo = (c, o, size, to = group) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowT, color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); to.add(s); return s; };
  for (const [a, b] of STRINGS) { const n = 7, hue = [0xff6a3a, 0xffd23a, 0x3affa0, 0x3a9aff, 0xff3a9a][strung.length % 5]; for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), y = a.h - Math.sin(Math.PI * t) * .7; strung.push({ x, y, z, hue: new T.Color(hue) }); } }
  { const { x, z, r } = WHEEL, cy = r + 2.2, n = 28; for (const f of [-.72, .72]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, hue = [0xffffff, 0xff2a2a][i % 2]; strung.push({ x: x + Math.cos(a) * r, y: cy + Math.sin(a) * r, z: z + f, hue: new T.Color(hue) }); } }
  // all the bulbs are drawn as one thing and all their glows as another, because hundreds of small things are what makes a headset lag
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(.05, 8, 6), new T.MeshBasicMaterial({ fog: false }), strung.length), glowG = new T.BufferGeometry(); strung.forEach((b, i) => { bulbs.setMatrixAt(i, M4.makeTranslation(b.x, b.y, b.z)); bulbs.setColorAt(i, b.hue); }); glowG.setAttribute('position', new T.Float32BufferAttribute(strung.flatMap(b => [b.x, b.y, b.z]), 3)); glowG.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(strung.length * 3), 3));
  const glows = new T.Points(glowG, new T.PointsMaterial({ map: glowT, size: .5, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); glows.visible = false; group.add(bulbs, glows);

  // ---- the lamps: a bulb on a little post, and a halo that only shows when it is powered
  const lamps = LAMPS.map(([x, y, z, k, c, burn, arm], i) => { const p = pile('m', x, z); p.tube(arm ? [v(x, y - .3, z), v(x, y, z), v(x + arm[0], y + arm[1], z + arm[2])] : [v(x, 0, z), v(x, y - .1, z)], arm ? [.04, .05, .03] : [.05, .04], 5, DARK); const f = new T.Mesh(new T.SphereGeometry(.07, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(...c), fog: false })); f.position.set(x + (arm ? arm[0] : 0), y + (arm ? arm[1] : 0), z + (arm ? arm[2] : 0)); group.add(f); const s = halo(new T.Color(...c), 0, .8 + k * .5); s.position.copy(f.position); return { x: f.position.x, y: f.position.y, z: f.position.z, k, c, burn, i, s, bulb: f, hue: new T.Color(...c), on: 0, zone: zoneOf(x, z) }; });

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
  // the doors in Sector B's entry, and the staff trailer sign
  const doorway = (d, to, pic) => { const g = new T.Group(), w = d.half * 2, h = 2.05; g.position.set(d.x, 0, d.z); g.rotation.y = Math.atan2(d.dx, d.dz); frame('carnival', { half: d.half, h, square: true }, g, { tone: .8, fog: true }); const m = new T.Mesh(face(pic, w, h), new T.MeshBasicMaterial({ map: artT, color: 0x9a8a70 })); m.position.set(0, h / 2, -.03); g.add(m); to.add(g); return g; };
  doorway(DOORS.short, sector.group, 'night'); sign('name', DOORS.short.x + DOORS.short.dx * .26, 2.5, DOORS.short.z + DOORS.short.dz * .26, Math.atan2(DOORS.short.dx, DOORS.short.dz), 1.5, .5, sector.group);
  sign('back', TRAILER.x + Math.sin(TRAILER.turn) * (TRAILER.l + .05), TRAILER.h - .3, TRAILER.z + Math.cos(TRAILER.turn) * (TRAILER.l + .05), TRAILER.turn, 1.0, .44);

  // ---- decoration: strings of pennants over the midway, a tall flag pole, and props scattered at the edges
  const X_ = u => O.x + u, Z_ = w => O.z + w, PENCOLS = [[.9, .22, .24], [.98, .82, .24], [.3, .8, .45], [.3, .55, .95], [.95, .5, .2]];
  for (let i = 2; i < POLES.length; i += 2) { const a = POLES[i - 2], b2 = POLES[i]; pennants({ x: a.x, y: a.h - .15, z: a.z }, { x: b2.x, y: b2.h - .15, z: b2.z }, 6, .34, PENCOLS, .55); pennants({ x: POLES[i - 1].x, y: a.h - .15, z: POLES[i - 1].z }, { x: (POLES[i + 1] || POLES[i - 1]).x, y: a.h - .15, z: (POLES[i + 1] || POLES[i - 1]).z }, 6, .34, PENCOLS, .55); }
  // a tall flag pole by the entrance with a tattered pennant, and pennant lines fanning from the arch
  { const fx = FLAG.x, fz = FLAG.z, fp = pile('m', fx, fz); fp.tube([v(fx, 0, fz), v(fx, 7, fz)], [.12, .08], 6, METAL(.5, .5, .52)); for (let i = 0; i < 3; i++) { const yy = 6.4 - i * .5; tri(deco, { x: fx, y: yy, z: fz }, { x: fx, y: yy - .45, z: fz }, { x: fx + 1.4 - i * .3, y: yy - .2 - i * .12, z: fz }, () => [.86, .14, .16]); } pennants({ x: ARCH.x - ARCH.w, y: ARCH.h + .4, z: ARCH.z }, { x: fx, y: 6.2, z: fz }, 8, .3, PENCOLS, .9); }
  // props: crates, barrels and hay bales tucked around the edges; kept clear of the midway and the rides
  for (const p of PROPS) if (p.kind === 'c') crate(p.x, p.z, p.s, p.turn); else if (p.kind === 'b') barrel(p.x, p.z); else hay(p.x, p.z, p.turn);
  // a few bare dead trees outside the fence, as silhouettes against the sky
  for (const a of [.6, 1.5, 2.5, 3.5, 4.4, 5.3]) { const tx = O.x + Math.cos(a) * R(50, 60), tz = O.z + Math.sin(a) * R(50, 60), tp = pile('m', tx, tz), hh = R(5, 8); tp.tube([v(tx, 0, tz), v(tx, hh, tz)], [.4, .14], 7, WOOD(.07, .06, .05)); for (let i = 0; i < 5; i++) { const ba = R(0, 6.28), bl = R(1.5, 3); tp.tube([v(tx, hh * R(.5, .8), tz), v(tx + Math.cos(ba) * bl, hh + R(0, 2), tz + Math.sin(ba) * bl)], [.1, .03], 4, WOOD(.07, .06, .05)); } }
  group.add(deco.mesh(tentM)); build.push(group.children.at(-1)); group.add(props.mesh(woodM)); build.push(group.children.at(-1));

  for (const [k, p] of piles) { const m = p.mesh(k[1] === 'm' || k.startsWith('wm') || k.startsWith('cm') || k.startsWith('wr') ? metalM : woodM); group.add(m); build.push(m); }

  // ---- the night sky over the lot: deep purple, a scatter of stars, a thin far glow
  const sky = new T.Mesh(new T.SphereGeometry(160, 20, 14), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    void main(){vec3 n=normalize(d);float u=max(n.y,0.);vec3 c=mix(vec3(.030,.016,.045),vec3(.015,.010,.030),pow(u,.5));c+=vec3(.12,.05,.02)*pow(1.-u,6.)*.6;vec3 g=floor(n*160.);float t=h(g);c+=vec3(.6,.6,.75)*step(.9972,t)*smoothstep(.05,.4,u)*(.3+.7*fract(t*813.));
    vec3 mo=normalize(vec3(-.55,.5,-.66));float md=dot(n,mo);float mk=smoothstep(.9972,.9988,md);c+=vec3(.86,.86,.78)*mk*(.8-.25*h(floor(n*220.)));c+=vec3(.5,.52,.64)*pow(max(md,0.),70.)*.22;gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }` })); group.add(sky);
  // ---- a low mist drifting over the lot, and faint dust hanging in the air
  const mistM = new T.SpriteMaterial({ map: glowT, color: 0x363048, transparent: true, opacity: .15, blending: T.AdditiveBlending, depthWrite: false, fog: false }), mist = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, rr = R(9, 34), s = new T.Sprite(mistM); s.position.set(O.x + Math.cos(a) * rr, R(.4, 1.2), O.z + Math.sin(a) * rr); s.scale.set(R(16, 26), R(7, 11), 1); group.add(s); mist.push(s); }
  { const n = 140, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = R(0, 6.28), rr = R(0, O.r); pos[i * 3] = O.x + Math.cos(a) * rr; pos[i * 3 + 1] = R(.5, 7); pos[i * 3 + 2] = O.z + Math.sin(a) * rr; } const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); group.add(new T.Points(dg, new T.PointsMaterial({ map: glowT, color: 0xbfae84, size: .14, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); }
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(.006,.004,.010,k);}', transparent: true, depthTest: false, depthWrite: false })); veil.frustumCulled = false; veil.renderOrder = 98; veil.visible = false; scene.add(veil);

  // ---- who lives here: the Barker, on the Stoker's skeleton with his own model, map and look
  const map = { area: { x0: O.x - O.r - 1, x1: O.x + O.r + 1, z0: O.z - O.r - 1, z1: O.z + O.r + 1, top: 12 }, lair: [LAIR.x, LAIR.z], rounds: ROUNDS, safe, block: beyond, posts: () => [...S0.posts.filter(p => p.top !== STEP), ...BLOCKS.map(b => ({ ...b, top: 9 }))], deck: 99, planks: false, height: (x, z) => onRide(x, z) ? STEP : 0, tight: () => false, keys: ['co', 'cg', 'cb'], crawls: false, pace: 1, hint: 'The Barker saw you! Hide in the ticket booth or the funhouse' };
  const H = await buildHunter(scene, { U, group, boxes: S0.boxes, planks: S0.planks, lamps3: sector.lamps3 }, { kind: 'barker', map, dress: dressBarker }); H.main.M.root.parent.remove(H.main.M.root, H.main.group); scene.add(H.main.M.root, H.main.group);
  // the Barker is lit by the nearest powered lamp, and by the thin night otherwise
  H.carny = (b, dt) => { const { M } = b, p = M.pos; b.sunT -= dt; if (b.sunT < 0) { b.sunT = .12; let near = null, d = 10; for (const l of lamps) { if (l.on < .1) continue; const q = Math.hypot(l.x - p.x, l.z - p.z); if (q < d) { d = q; near = l; } } b.suns[0].way.set(.3, .8, -.4).normalize(); b.suns[0].c.setRGB(...NIGHT).multiplyScalar(.22); if (near) { b.suns[1].way.set(near.x - p.x, near.y - p.y - .6, near.z - p.z).normalize(); b.suns[1].c.copy(near.hue).multiplyScalar(near.on * 2.2 / (1 + d * d * .4)); } else { b.suns[1].way.set(-.4, .5, -.6).normalize(); b.suns[1].c.setRGB(...NIGHT).multiplyScalar(.12); } } b.suns.forEach((s, i) => { const e = 1 - Math.exp(-dt * 7); M.look.uSun.value[i].lerp(s.way, e); M.look.uSunC.value[i].lerp(s.c, e); }); };

  const own = [group, sky, veil, H.veil, H.main.M.root, H.main.group];
  return { group, U, mine, H, gate, gateBox, lamps, switches, strung, bulbs, glows, sky, veil, board, uT, own, solids: S0, sector, grown: [], wheelM, spiralM, spinDiscs, mist };
}

// which ride a lamp belongs to, so a switch lights its own corner. -1 is the midway (lit by the main breaker)
function zoneOf(x, z) { if (Math.hypot(x - CAROUSEL.x, z - CAROUSEL.z) < CAROUSEL.r + 3) return 1; if (Math.hypot(x - WHEEL.x, z - WHEEL.z) < WHEEL.r + 4) return 2; if (Math.hypot(x - FUNHOUSE.x, z - FUNHOUSE.z) < FUNHOUSE.w + 5 && z < O.z - 10) return 3; return 0; }

// ---- the game in the carnival
export function createCarnival({ B, sector, sound, wallet, staff, calm, go, loud, speaking }) {
  const S = { in: false, bits: 0, rev: 0, lift: 0, goal: '', held: false, empty: 0, door: '', t: 0, fresh: false, paid: '', thrown: false, warned: false, been: false }, { U, H } = B, boxes = [...B.solids.boxes, B.gateBox], tmp = v(), at = v(), who = [], ghosts = [], others2 = new Map(), self = { id: '', pos: v(), vr: false, safe: false, lamp: false, voice: 0 }; let t = 0, asked = 0, hands2 = [];
  const tint = new T.Color(), OUT = .45, BACK = 1, MOST = 1e6, count = n => SWITCHES.reduce((a, _, i) => a + (n >> i & 1), 0), tell = text => sector.tell(text, true);
  const done3 = () => { try { return localStorage.getItem('monkey-level3') === '1'; } catch { return S.been3; } };
  const los = (a, b) => { if (between(boxes, a, b, 0)) return false; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1e-6; for (const p of B.solids.posts) { const u = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2, 0, 1); if (u > .02 && u < .98 && lerp(a.y, b.y, u) < p.top && Math.hypot(a.x + dx * u - p.x, a.z + dz * u - p.z) < p.r) return false; } return true; };
  const hunter = createHunter({ H, U, sound, calm, los, tell: text => tell(text) }), pulse = (k, ms = 40) => { for (const h of hands2) try { h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms)?.catch?.(() => {}); } catch { /* no rumble */ } }; hunter.S.thump = pulse;
  const goals = () => sector.skins.S.on ? 'You are the Barker. Catch the monkeys!' : S.bits === ALL ? 'The carnival is lit! Run to the EXIT gate' : `Throw the switches to light the carnival: ${count(S.bits)} of ${SWITCHES.length}`;
  function throwIt(i) { const sw = SWITCHES[i], g = B.switches[i]; if (S.in) { sound.play('clank', { at: [sw.x, sw.y, sw.z], vol: .8, rate: 1.1, to: 'sector', ref: 6 }); setTimeout(() => S.in && sound.play('unlock', { at: [sw.x, sw.y, sw.z], vol: .5, rate: 1, to: 'sector', ref: 6 }), 220); } if (hunter.S.host && S.in) hunter.lure({ x: sw.x, z: sw.z }); }
  function put(bits) { const was = S.bits; S.rev = S.rev % MOST + 1; S.bits = bits; news(was); }
  function news(was) { SWITCHES.forEach((_, i) => { if (S.bits >> i & 1 && !(was >> i & 1)) throwIt(i); }); if (S.in && S.bits !== was) { if (S.bits === ALL) { sound.play('horn', { at: [EXIT.x, 2, EXIT.z], vol: .7, rate: .9, to: 'sector', ref: 10 }); tell('The carnival is lit! The EXIT gate is open. RUN!'); } else if (S.bits) tell(`${count(S.bits)} of ${SWITCHES.length} switches. The Barker heard that!`); } }
  function prize() { const d = new Date().toDateString(); let had = false; try { had = localStorage.getItem('monkey-carnival') === d; if (!had) localStorage.setItem('monkey-carnival', d); } catch { had = S.paid === d; } if (had || S.paid === d) { tell('You got out of the carnival!'); return; } S.paid = d; wallet.add(PRIZE); sound.play('coin', { vol: .7 }); tell(`You got out of the carnival! +${PRIZE} coins`); }

  // ---- the doors. short: the lobby-side door in Sector B's entry (needs Level 3 done). home: the arch, the plain way back. exit: the lit gate, pays the prize. back: the staff trailer
  const may = (k, d) => { if (d.staff) return done3() || staff.S.in; if (k === 'short') return done3() || staff.S.in; if (d.locked) return S.bits === ALL; return true; };
  const into = (d, p) => Math.abs((p.x - d.x) * d.dx + (p.z - d.z) * d.dz) < .34 && Math.abs((p.x - d.x) * d.dz - (p.z - d.z) * d.dx) < d.half && p.y < 1.6;
  function doors(dt, P) {
    if (!S.door && !S.held) for (const [k, d] of Object.entries(DOORS)) { if (!d.half || !!d.inside !== S.in || !into(d, P.pos)) continue; if (!may(k, d)) { if (asked <= 0) { asked = 5; sound.play('buzz', { vol: .4 }); tell(d.locked ? 'The gate is locked. Light the carnival first!' : 'Finish Level 3 first to reach the carnival'); } continue; } S.door = k; S.t = 0; sound.play('creak', { vol: .5 }); break; }
    asked -= dt; if (S.door) { const was = S.t; S.t += dt; if (was < OUT && S.t >= OUT) { const k = S.door, d = DOORS[k], e = DOORS[d.to], far = d.to === 'lobby' ? 0 : .75; if (k === 'short') { S.been = true; } go(v(e.x + e.dx * far, 0, e.z + e.dz * far), Math.atan2(e.dx, e.dz)); S.in = !d.inside; if (k === 'exit') prize(); } if (S.t > OUT + BACK) S.door = ''; }
    const k = !S.door ? 0 : S.t < OUT ? smoothstep(S.t, 0, OUT * .9) : 1 - smoothstep(S.t, OUT + .12, OUT + BACK); B.veil.visible = k > 0; B.veil.material.uniforms.k.value = k;
  }
  function arrive() { /* placeholder to match the others' API; the carnival has no per-visit corner */ }

  function update(dt, { P, eye, way, hands, vr, others, me, ear }) {
    t += dt; const was = S.in; S.in = inCarnival(P.pos.x, P.pos.z); doors(dt, P); S.in = inCarnival(P.pos.x, P.pos.z);
    sector.S.wild = S.in; sector.S.foe = S.in ? hunter : null; hands2 = vr ? hands : []; const beast = !!sector.skins.S.on;
    who.length = ghosts.length = 0; const mates = [];
    if (S.in && !beast) { self.id = hunter.S.me; self.pos.copy(P.pos); self.vr = vr; self.voice = loud(); self.safe = safe(P.pos.x, P.pos.z); tmp.copy(hunter.pos).setY(1.2).sub(eye).normalize(); self.lamp = tmp.dot(way) > .9; who.push(self); }
    for (const [id, o] of others) if (o.monkey && !o.hidden && !o.stoker) { const p = o.monkey.root.position; if (!inCarnival(p.x, p.z)) continue; mates.push(o.monkey); let q = others2.get(id); if (!q) others2.set(id, q = { id, pos: v() }); q.pos.copy(p); q.vr = !!o.monkey.arms[0].curls; q.safe = safe(p.x, p.z); q.lamp = false; const n = o.last?.vl; q.voice = Number.isFinite(n) ? clamp(n / 100, 0, 1) : 0; who.push(q); }
    for (const g of sector.beasts) if (inCarnival(g.pos.x, g.pos.z)) ghosts.push(g);
    if (S.in && speaking() && !S.warned && !beast) { S.warned = true; tell('Your microphone is on. The Barker can hear you!'); }
    hunter.update(dt, { inside: S.in, visible: S.in, who, ear: eye, vr, me: S.in && !beast ? self : null, players: ghosts }); S.held = hunter.S.caught > 0 && !hunter.S.out; if (S.held) sector.S.held = true; if (S.in) sound.S.fear = beast ? 0 : hunter.S.fear;
    if (hunter.S.out && !S.thrown) { S.thrown = true; if (S.in) { go(v(LAND.x, 0, LAND.z), Math.PI); sound.play('land', { vol: .4 }); } } if (!hunter.S.caught && S.thrown) { S.thrown = false; if (S.in) tell('The Barker caught you! You are back at the gate'); }

    // ---- the switches and the exit gate
    const anyone = S.in || mates.length || ghosts.length; if ((S.bits || S.lift) && !anyone) { S.empty += dt; if (S.empty > 12) { put(0); S.empty = 0; } } else S.empty = 0;
    if (S.in && !beast) SWITCHES.forEach((sw, i) => { if (S.bits >> i & 1) return; tmp.set(sw.x, sw.y, sw.z); if (vr ? hands.some(h => h.live && h.pos.distanceTo(tmp) < .34) : Math.hypot(P.pos.x - sw.x, P.pos.z - sw.z) < 1.0 && Math.abs(P.pos.y + .5 - sw.y) < 1.2) { put(S.bits | 1 << i); pulse(.9, 140); } });
    const lift = S.bits === ALL ? EXIT.h - .25 : 0; if (S.lift !== lift) S.lift = lift > S.lift ? Math.min(lift, S.lift + dt * .9) : Math.max(lift, S.lift - dt * 2.5); if (B.gate.bar) B.gate.bar.position.y = .2 + S.lift; B.gateBox.y0 = S.lift; B.gateBox.y1 = EXIT.h;
    const goal = S.in ? goals() : ''; if (goal !== S.goal) { const first = !S.goal; S.goal = goal; if (goal && first && !S.thrown) tell(goal); else sector.say(); }
    B.group.visible = S.in; if (!S.in) return; if (!calm) B.uT.value += dt;

    // ---- light the lamps that are powered, and show the headlamp
    U.uK.value[0] = 2.3 * (calm ? 1 : 1 - .3 * hunter.S.fear * smoothstep(Math.sin(t * 3.1) + Math.sin(t * 7.7) * .6, .5, 1.6)); U.uL.value[0].copy(eye); U.uD.value[0].copy(way); U.uAll.value = 1; U.uQc.value.setScalar(0); U.uC.value.setScalar(0);
    mates.sort((a, b) => a.root.position.distanceToSquared(P.pos) - b.root.position.distanceToSquared(P.pos)); B.sector.lamps.forEach((s, i) => { const m = mates[i]; s.visible = !!m; if (m) { m.bones.head.getWorldPosition(s.position); const y = m.root.rotation.y + m.bones.head.rotation.y; tmp.set(Math.sin(y), -.08, Math.cos(y)).normalize(); s.position.addScaledVector(tmp, .2); s.position.y += .22; if (!i) { U.uL.value[1].copy(s.position); U.uD.value[1].copy(tmp); } } }); U.uK.value[1] = mates.length ? 2 : 0;

    // a lamp is on when its zone is powered: the midway by the main breaker (switch 0), each ride by its own switch
    const powered = z => z === 0 ? (S.bits & 1) : (S.bits >> z & 1);
    B.lamps.forEach((l, i) => { const want = powered(l.zone) ? 1 : 0; l.on += (want - l.on) * (1 - Math.exp(-dt * 3)); const flick = l.burn === 2 ? .7 + .3 * Math.sin(t * 13 + i) * Math.sin(t * 7 + i) : l.burn === 1 ? .85 + .15 * Math.sin(t * 20 + i) : l.burn === 3 ? .5 + .5 * smoothstep(Math.sin(t * 1.6 + i), -.2, .6) : 1; B.mine.uFire.value[i].set(l.x, l.y, l.z, l.on * l.k); B.mine.uFlick.value[i] = calm ? l.on : flick; l.s.material.opacity = .5 * l.on * (calm ? 1 : flick); l.s.visible = l.on > .01; l.bulb.material.color.copy(l.hue).multiplyScalar(.3 + 1.7 * l.on); });
    // the strings glow once the main breaker is on
    const mid = (S.bits & 1) ? 1 : 0; B.glows.visible = !!mid; if (mid !== S.strung) { S.strung = mid; B.strung.forEach((b, i) => B.bulbs.setColorAt(i, tint.copy(b.hue).multiplyScalar(.2 + 1.3 * mid))); B.bulbs.instanceColor.needsUpdate = true; } if (mid) { const c = B.glows.geometry.attributes.color; B.strung.forEach((b, i) => { const k = .4 * (calm ? 1 : .7 + .3 * Math.sin(t * 6 + i * .6)); c.setXYZ(i, b.hue.r * k, b.hue.g * k, b.hue.b * k); }); c.needsUpdate = true; }
    // the Ferris wheel blazes white-and-red when its own switch is thrown; its hub spiral always turns
    { const won = (S.bits >> 2 & 1) ? 1 : 0, aim = won ? (calm ? 1 : .92 + .08 * Math.sin(t * 7)) : .22, c = B.wheelM.color, k = c.r + (aim - c.r) * (1 - Math.exp(-dt * 4)); c.setScalar(k); B.spiralM.color.setScalar(won ? (calm ? 1 : .85 + .15 * Math.sin(t * 2.4)) : .24); for (const d of B.spinDiscs) d.rotation.z -= dt * 1.1; }
    if (B.mist) B.mist.forEach((s, i) => { s.position.x += Math.sin(t * .15 + i * 1.7) * dt * .22; s.position.z += Math.cos(t * .12 + i) * dt * .18; });
    // the switches: the lever stands up and the knob glows green once thrown
    B.switches.forEach((g, i) => { const on = S.bits >> i & 1; g.lever.rotation.x += ((on ? .7 : -.7) - g.lever.rotation.x) * (1 - Math.exp(-dt * 6)); g.knob.material.color.setHex(on ? 0x33ff66 : 0xff3322); g.halo.position.set(SWITCHES[i].x, SWITCHES[i].y + .1, SWITCHES[i].z); g.halo.material.color.setHex(on ? 0x33ff66 : 0xff3322); g.halo.material.opacity = on ? .3 : .34 + .16 * Math.sin(t * 3 + i * 2); g.halo.scale.setScalar(on ? .7 : 1.0 + .02 * Math.min(18, g.halo.position.distanceTo(eye))); });
    if (B.gate.bar) B.gate.bar.visible = S.lift < EXIT.h - .3; B.sky.position.copy(ear);
  }
  function light({ soft, sun, fill, scene }) { soft.color.setHex(0x9a7fc8); soft.groundColor.setHex(0x241a30); soft.intensity = .55; sun.intensity = 0; fill.intensity = .5; const f = scene.fog; f.color.copy(AIR); f.near = 3; f.far = 58; }
  function share() { return { cy: [S.rev, S.bits], ...hunter.share() }; }
  function hear(peers, me) { hunter.hear(peers, me); for (const [, p] of peers) { const q = p.cy; /* not cs, which is what someone wears */ if (!Array.isArray(q) || q.length !== 2 || !q.every(Number.isInteger) || q[0] < 0 || q[0] > MOST || q[1] < 0 || q[1] > ALL) continue; if (q[0] > S.rev || q[0] === S.rev && (q[1] | S.bits) !== S.bits) { const was = S.bits; S.bits = q[0] > S.rev ? q[1] : S.bits | q[1]; S.rev = q[0]; news(was); } } }
  return { S, hunter, update, light, share, hear, put, arrive, join() { S.rev = 0; S.bits = 0; }, leave() { hunter.leave(); }, thin() {}, test: { los, throwAll() { put(ALL); } } };
}
