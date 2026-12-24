// Endless Night, an ability on the mod menu's third page: a short cutscene. A dark ball grows around whoever uses it, and everyone
// inside is taken to an endless night sky with a black hole for a few seconds. Afterwards the others are knocked over by the same
// rules as the punch (punch.js), and nobody is hurt. Players outside see the dark ball standing there.
// The start is shared as dm (net.js), and each player's own copy decides whether it was inside and plays the scene by itself.
// In VR nothing moves your view: you stand still and look around, and it only fades to black and back. Nothing here blinks.
import * as T from 'three';
import { between } from './world.js';
import { F1 } from './panel.js';

const R = 6, GROW = 1.2, DARK = .5, LONG = 7.6, BACK = .7, REST = 25, SPARE = 25; // metres, seconds the ball grows, fades to black, the scene lasts and it fades back, seconds between two, and seconds you cannot be taken again
const IN = GROW + DARK, OUT = IN + LONG, END = OUT + BACK, TURN = 2.6, HOLE = 9, FARAWAY = 25; // TURN: when the camera turns to the black hole. HOLE: the size of its outer ring
const { lerp, smoothstep, clamp } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rad = Math.PI / 180;

const NOISE = `float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return ns(p)*.5+ns(p*2.03+3.1)*.26+ns(p*4.1+7.7)*.15+ns(p*8.3+1.9)*.09;}`;
// The black hole is painted once into two pictures, so a headset has nothing to work out while you look at it. 1 is the outer ring.
const PAINT = `varying vec2 u;uniform float part;${NOISE}
void main(){vec2 p=(u*2.-1.)*1.5;float r=length(p),a=atan(p.y,p.x);vec3 blue=vec3(.30,.58,.95),pale=vec3(.80,.92,1.);
if(part<.5){float q=a+2.6*r;vec3 s=vec3(cos(q)*1.5,sin(q)*1.5,r*13.);float f=fb(s+fb(s*.7)*1.2),g=fb(vec3(cos(q)*4.,sin(q)*4.,r*42.));float band=smoothstep(.37,.45,r)*(1.-smoothstep(.62,.79,r));
float w=band*(smoothstep(.30,.72,f)*.95+smoothstep(.48,.75,g)*.55);vec3 c=mix(blue*.75,pale,smoothstep(.35,.95,w))*w;c+=pale*exp(-pow((r-.765-.012*sin(a*2.+1.))/.012,2.))*(.35+.35*sin(a+.6))*.8;gl_FragColor=vec4(c,1.);}
else{float edge=(r-.38)/.02,rim=exp(-edge*edge)*.95+exp(-max(0.,r-.38)/.045)*step(.375,r)*.45;float o=(r-1.)/.022,thick=.75+.25*sin(a*3.+fb(vec3(cos(a),sin(a),0.)*2.)*4.);float ring=exp(-o*o)*thick+exp(-abs(r-1.)/.075)*.5*thick+exp(-max(0.,r-1.)/.16)*step(1.,r)*.12;
float haze=smoothstep(.40,.95,r)*(1.-smoothstep(.95,1.02,r))*.05;vec3 c=pale*rim+mix(blue,pale,exp(-o*o)*.8)*ring+blue*haze;gl_FragColor=vec4(c*(1.-smoothstep(1.38,1.5,r)),1.);}}`;

export function createDomain({ scene, renderer, sound, mods, punch, world, calm }) {
  const S = { run: null, rest: 0, spare: 0, rev: 0, sent: null, k: 0 }, orbs = new Map(), a = v(), b = v(), H = v(0, 0, 1), side = v();
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(.004,.006,.016,k);}', transparent: true, depthTest: false, depthWrite: false })); veil.frustumCulled = false; veil.renderOrder = 99; veil.visible = false; scene.add(veil);

  // ---- the ball that everyone sees from outside
  const orbShape = new T.SphereGeometry(1, 48, 32);
  function orb(at) {
    const o = new T.Mesh(orbShape, new T.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec3 n,e,o;void main(){o=position;vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: `uniform float t,k;varying vec3 n,e,o;${NOISE}void main(){float f=1.-abs(dot(normalize(n),normalize(e)));float m=ns(o*3.+vec3(0.,t*.12,0.))*ns(o*7.-t*.05);vec3 c=vec3(.004,.007,.02)+vec3(.10,.2,.42)*m*.5+vec3(.45,.72,1.)*pow(f,5.)*.9;gl_FragColor=vec4(c,k);}`, transparent: true, side: T.DoubleSide })); o.position.copy(at); o.scale.setScalar(.01); scene.add(o); return { o, at: at.clone(), t: 0 };
  }
  function grow(q, dt) { q.t += dt; const s = lerp(.15, R, 1 - (1 - clamp(q.t / GROW, 0, 1)) ** 3), end = smoothstep(q.t, OUT, END); q.o.scale.setScalar(Math.max(.01, s * (1 - .25 * end))); q.o.material.uniforms.k.value = smoothstep(q.t, 0, .3) * .985 * (1 - end); q.o.material.uniforms.t.value = calm ? 0 : q.t; return q.t < END; }
  const pop = q => { scene.remove(q.o); q.o.material.dispose(); };

  // ---- the place itself. It is only made when somebody uses it for the first time
  let V = null; function build() {
    if (V) return V; const root = new T.Group(), sky = new T.Group(); root.name = 'domain'; root.visible = false; scene.add(root); root.add(sky);
    const flat = o => ({ transparent: true, depthWrite: false, fog: false, toneMapped: false, ...o }), aim = (m, az, el, d) => { m.position.set(Math.sin(az * rad) * Math.cos(el * rad), Math.sin(el * rad), Math.cos(az * rad) * Math.cos(el * rad)).multiplyScalar(d); m.lookAt(0, 0, 0); return m; }; // az: degrees from the black hole
    { // a nearly black sky with a little blue mist beside the hole
      const g = new T.SphereGeometry(60, 48, 32), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).normalize(); const near = Math.exp(-(((Math.atan2(a.x, a.z) / rad - 0) / 62) ** 2) - ((a.y - .2) / .42) ** 2), wave = .5 + .5 * Math.sin(a.x * 9 + 2 * Math.sin(a.y * 11) + a.z * 4), k = near * (.35 + .65 * wave); c.set([.0006 + .006 * k, .0012 + .018 * k, .0045 + .042 * k], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = -9; sky.add(m);
    }
    { const n = 620, at = new Float32Array(n * 3), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set(Math.random() * 2 - 1, Math.random() * 1.3 - .3, Math.random() * 2 - 1).normalize().multiplyScalar(50); at.set(a.toArray(), i * 3); const k = .12 + .88 * Math.random() ** 4; col.set([k * .82, k * .92, k], i * 3); } const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(at, 3)).setAttribute('color', new T.BufferAttribute(col, 3)); sky.add(new T.Points(g, new T.PointsMaterial(flat({ size: .5, vertexColors: true, map: dot(), blending: T.AdditiveBlending })))); sky.children.at(-1).renderOrder = -8; }
    const xr = renderer.xr.enabled, was = renderer.getRenderTarget(), quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { part: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: PAINT, depthTest: false })), shot = new T.Scene(), eye = new T.Camera(); quad.frustumCulled = false; shot.add(quad); renderer.xr.enabled = false;
    const pics = [0, 1].map(i => { const t = new T.WebGLRenderTarget(1024, 1024, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false }); quad.material.uniforms.part.value = i; renderer.setRenderTarget(t); renderer.render(shot, eye); return t.texture; }); renderer.setRenderTarget(was); renderer.xr.enabled = xr; quad.geometry.dispose(); quad.material.dispose();
    const show = (tex, order, d) => { const m = new T.Mesh(new T.PlaneGeometry(HOLE * 3, HOLE * 3), new T.ShaderMaterial({ uniforms: { map: { value: tex }, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(map,u).rgb*k,1.);}', blending: T.AdditiveBlending, transparent: true, depthWrite: false })); m.renderOrder = order; m.position.z = d; return m; };
    const hole = new T.Group(), swirl = show(pics[0], -7, -.6), disc = new T.Mesh(new T.CircleGeometry(HOLE * .385, 64), new T.MeshBasicMaterial({ color: 0x000001, fog: false, toneMapped: false, depthWrite: false, transparent: true })), rings = show(pics[1], -5, 0); disc.renderOrder = -6; disc.position.z = -.3; hole.add(swirl, disc, rings); sky.add(hole); aim(hole, 0, 17, FARAWAY);
    const words = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#eaf4ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 92px ${F1}`; try { g.letterSpacing = '10px'; } catch { /* closer together then */ } g.fillText('ENDLESS', 261, 112, 470); g.fillText('NIGHT', 261, 214, 470); const t = new T.CanvasTexture(c); t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(4.6, 2.875), new T.MeshBasicMaterial(flat({ map: t, opacity: 0 }))); m.position.z = .2; m.renderOrder = -2; hole.add(m); return m; })();
    // ink: white and black splashes that open slowly
    const inks = [ink(3), ink(11), ink(29)], glow = dot(), splashes = []; const splash = (pic, az, el, size, turn, at, white = true, shine = false, d = 20) => { const g = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(flat({ map: inks[pic], color: white ? 0xf4f8ff : 0x000001 }))); m.rotation.z = turn; m.renderOrder = white ? -3 : -4; g.add(m); if (shine) { const s = new T.Mesh(new T.PlaneGeometry(1.5, 1.2), new T.MeshBasicMaterial(flat({ map: glow, color: 0xbfe0ff, blending: T.AdditiveBlending }))); s.renderOrder = -4; g.add(s); } aim(g, az, el, d); sky.add(g); splashes.push({ g, m, size, at, shine }); };
    splash(0, 13, 15, 5.2, .6, TURN + 1.1, false); splash(1, -9, 9, 6, 2.1, TURN + 1.4, false); // black, over the ring
    splash(1, -34, 21, 11, -.5, TURN + .9); splash(2, -30, 3, 10, .3, TURN + 1.5, true, true); splash(0, -17, -4, 8, 1.4, TURN + 1.9, true, true); splash(2, 34, 31, 6, 2.6, TURN + 1.7); splash(0, 47, 8, 7, 4, TURN + 2.2, true, true); splash(1, 72, 20, 9, 1, 1.2); splash(0, -78, 15, 11, 2, .9); splash(2, 176, 24, 12, .4, .5); splash(1, 146, 11, 11, 3, .8, true, true); splash(0, -146, 13, 13, 5, 1.1, true, true); splash(2, 112, 28, 8, 2, 1.5);
    // dark still water to stand on, with slow rings round everybody's place and a pale path towards the hole
    const water = new T.Mesh(new T.CircleGeometry(34, 48).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { t: { value: 0 }, who: { value: Array.from({ length: 6 }, () => v(0, 0, -999)) } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t;uniform vec3 who[6];varying vec3 p;void main(){float d=length(p.xz),s=0.;for(int i=0;i<6;i++){float q=length(p.xz-who[i].xz);float w=fract(q*.55-t*.22+float(i)*.37);s+=exp(-pow((w-.5)/.05,2.))*exp(-q*.85)*.55+exp(-pow((q-.42)/.03,2.))*.14;}float path=exp(-pow(p.x/(1.6+max(0.,p.z)*.30),2.))*smoothstep(-2.,14.,p.z)*(.6+.4*sin(p.z*3.+sin(p.x*1.7+t*.5)*1.4+t*.4));vec3 c=vec3(.006,.011,.03)+vec3(.62,.82,1.)*s+vec3(.22,.40,.66)*path*.5;gl_FragColor=vec4(c,1.-smoothstep(13.,33.,d));}', transparent: true, depthWrite: false })); water.renderOrder = -1; root.add(water);
    return V = { root, sky, hole, swirl, rings, words, splashes, water, disc };
  }
  function dot() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#ffff'); r.addColorStop(.35, '#fff8'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
  function ink(seed) { // a splash of ink: a lumpy blot, fingers that end in drops, and a spray
    let n = seed * 7919 % 2147483647; const q = () => (n = n * 48271 % 2147483647) / 2147483647, c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), blob = (x, y, r) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40 * 2 * Math.PI, k = r * (1 + .13 * Math.sin(u * 3 + r) + .09 * Math.sin(u * 7 + x) + .05 * Math.sin(u * 13 + y)); g.lineTo(x + Math.cos(u) * k, y + Math.sin(u) * k); } g.fill(); }; g.fillStyle = '#fff'; g.translate(256, 256); const lean = q() * 6.28;
    for (let i = 0; i < 7; i++) { const d = (i - 3) * 27; blob(Math.cos(lean) * d + (q() - .5) * 44, Math.sin(lean) * d + (q() - .5) * 44, 24 + q() * 34); }
    for (let i = 0; i < 26; i++) { const u = lean + (q() < .5 ? 0 : Math.PI) + (q() - .5) * 2.4, l = 90 + q() * 120, w = 2 + q() * 7, x = Math.cos(u), y = Math.sin(u); g.beginPath(); g.moveTo(x * 30 - y * w * 2, y * 30 + x * w * 2); g.quadraticCurveTo(x * l * .6 - y * w * .4, y * l * .6 + x * w * .4, x * l, y * l); g.quadraticCurveTo(x * l * .6 + y * w * .4, y * l * .6 - x * w * .4, x * 30 + y * w * 2, y * 30 - x * w * 2); g.fill(); if (q() < .6) blob(x * l, y * l, w * (.8 + q())); }
    for (let i = 0; i < 90; i++) { const u = lean + (q() < .5 ? 0 : Math.PI) + (q() - .5) * 2.8, l = 110 + q() * 138, r = .8 + 6 * q() ** 3; g.save(); g.translate(Math.cos(u) * l, Math.sin(u) * l); g.rotate(u); g.beginPath(); g.ellipse(0, 0, Math.min(r * (1 + 3 * q()), 248 - l + r), r, 0, 0, 7); g.fill(); g.restore(); } const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
  }

  // ---- the scene. face: which way you look when it begins, and the black hole is put there
  const filming = () => !!S.run?.inside && S.run.t >= IN && S.run.t < OUT, still = () => !!S.run && S.run.t < OUT && (S.run.inside || !S.run.owner);
  function open(P, face) { const q = build(); H.copy(face).setY(0); if (H.lengthSq() < .01) H.set(0, 0, 1); H.normalize(); side.set(H.z, 0, -H.x); q.root.position.copy(P.pos); q.root.rotation.y = Math.atan2(H.x, H.z); q.sky.position.y = 1; }
  function scenery(t, P, others) {
    const q = V, u = calm ? 0 : t; q.swirl.rotation.z = u * .11; q.hole.scale.setScalar(lerp(.8, 1, smoothstep(t, 0, LONG * .8))); for (const s of q.splashes) { const k = smoothstep(t, s.at, s.at + .9); s.g.visible = k > .01; s.g.scale.setScalar(s.size * (.45 + .55 * (1 - (1 - k) ** 3) + .02 * Math.max(0, t - s.at))); s.m.material.opacity = k; if (s.shine) s.g.children[1].material.opacity = .5 * k; }
    q.words.material.opacity = smoothstep(t, TURN + .5, TURN + 1.6) * (1 - smoothstep(t, LONG - 1.4, LONG - .5)); q.water.material.uniforms.t.value = u; q.root.position.y = lerp(q.root.position.y, P.pos.y, .2); const who = q.water.material.uniforms.who.value; let i = 0; for (const p of [P.pos, ...guests(others).map(o => o.monkey.root.position)]) if (i < 6) q.root.worldToLocal(who[i++].copy(p)); for (; i < 6; i++) who[i].set(0, 0, -999);
  }
  const guests = others => S.run ? [...others.values()].filter(o => o.monkey && !o.hidden && !o.stoker && Math.hypot(o.monkey.root.position.x - S.run.at.x, o.monkey.root.position.z - S.run.at.z) < R + .5) : [];
  function close() { if (V) V.root.visible = false; S.run = null; }

  // ---- your own
  const ready = () => mods.has('domain') && !mods.beast() && !punch.S.down && !S.run && S.rest <= 0;
  function fire(P) { if (!ready()) return false; S.rest = REST; S.rev = S.rev % 1e6 + 1; S.run = { t: 0, at: P.pos.clone(), owner: '', inside: true, hits: 0 }; orbs.set('me', orb(P.pos)); S.sent = { left: 1.6, note: [S.rev, ...P.pos.toArray().map(n => Math.round(n * 100) / 100)] }; sound.play('void', { vol: .8 }); return true; }
  function pose(m, P, fwd, sx) { // on a computer: one hand held up before the face, two fingers high, and the other one low
    if (!S.run || S.run.owner || S.run.t > OUT) return; const k = smoothstep(S.run.t, 0, .35), right = m.sx < 0; a.copy(P.pos).addScaledVector(sx, m.sx * (right ? .2 : .26)).addScaledVector(fwd, right ? .36 : .28); a.y += P.h + (right ? .5 : .3); m.target.lerp(a, k); b.copy(fwd).multiplyScalar(right ? .12 : .6); b.y = right ? 1 : .35; m.dir.lerp(b.normalize(), k).normalize(); b.copy(sx).multiplyScalar(-m.sx); m.nor.lerp(b, k).normalize(); m.curl = right ? .3 : .8;
  }

  // ---- everyone's. ok: whether you may be taken now. face: which way you look. foes: monsters that can be staggered
  function update(dt, { others, P, ok, foes, face, vr }) {
    S.rest -= dt; S.spare -= dt; if (S.sent && (S.sent.left -= dt) < 0) S.sent = null;
    for (const [id, o] of others) {
      const n = o.last?.dm, good = Array.isArray(n) && n.length === 4 && n.every(k => Number.isFinite(k) && Math.abs(k) < 1e7), q = seen.get(id); if (!q) { seen.set(id, { rev: good ? n[0] : 0, at: -1e9 }); continue; } if (!good || n[0] === q.rev) continue; q.rev = n[0]; if (performance.now() - q.at < REST * 800 || !o.monkey || o.hidden || o.stoker) continue; q.at = performance.now(); a.set(n[1], n[2], n[3]); if (a.distanceTo(o.monkey.root.position) > 4) continue;
      const old = orbs.get(id); if (old) pop(old); orbs.set(id, orb(a)); const d = a.distanceTo(P.pos); sound.play('jump', { at: a.toArray(), vol: .7, rate: .5 }); if (!S.run && ok && d < R && S.spare <= 0 && punch.open(id)) S.run = { t: 0, at: a.clone(), owner: id, inside: false, hits: 0 };
    }
    for (const id of seen.keys()) if (!others.has(id)) seen.delete(id); for (const [id, q] of orbs) if (!grow(q, dt)) { pop(q); orbs.delete(id); }
    const r = S.run; if (r) {
      const was = r.t; r.t += dt; const gone = !ok || punch.S.down || r.owner && !others.has(r.owner);
      if (r.owner && was < GROW && r.t >= GROW && !gone) { if (P.pos.distanceTo(r.at) < R && punch.open(r.owner)) { r.inside = true; S.spare = SPARE + END; sound.play('void', { vol: .8 }); } else close(); } // those who ran out in time are not taken
      if (S.run) {
        if (gone && r.t < OUT) { if (r.t < IN) { close(); } else { r.t = OUT; r.quiet = true; } }
        if (S.run && was < IN && r.t >= IN && r.inside) open(P, face);
        if (!r.owner && r.t < OUT && (r.hits -= dt) < 0) { r.hits = .4; for (const m of foes) if (m?.hit && m.model?.root?.visible && Math.hypot(r.at.x - m.pos.x, r.at.z - m.pos.z) < R + 1) m.hit(P.pos); } // a monster in there stands still too
        if (S.run && r.inside && was < OUT && r.t >= OUT) { V.root.visible = false; if (r.owner && !r.quiet && ok) { punch.S.safe = 0; if (punch.open(r.owner)) punch.knock(P.pos.x - r.at.x, P.pos.z - r.at.z, P); } }
        if (S.run && r.t >= END) close();
      }
    }
    if (still()) punch.S.safe = Math.max(punch.S.safe, .3); const t = S.run?.inside ? S.run.t : -1; if (filming()) scenery(t - IN, P, others);
    S.k = t < 0 ? 0 : t < IN ? smoothstep(t, GROW, IN) : t < OUT ? Math.max(1 - smoothstep(t, IN, IN + .7), smoothstep(t, OUT - DARK, OUT)) : 1 - smoothstep(t, OUT, END); veil.visible = S.k > .002; veil.material.uniforms.k.value = S.k;
  }
  const seen = new Map();

  // ---- the camera, on a computer or a phone. Never in a headset
  const eye = v(), to = v();
  function film(cam, P) {
    const r = S.run; if (!r || !still() || !r.inside) return false; const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), base = P.pos.y;
    if (r.t < IN) { if (r.owner) return false; const k = smoothstep(r.t, 0, .5); eye.set(P.pos.x + fx * 1.45 + fz * .5, base + .75, P.pos.z + fz * 1.45 - fx * .5); to.set(P.pos.x, base + .72, P.pos.z); a.copy(P.pos).setY(base + .8); const h = between(world.boxes, a, eye, .12); if (h) { if (h.t < .45) return false; eye.lerpVectors(a, eye.clone(), h.t); } const q = cam.quaternion.clone(); eye.lerpVectors(cam.position, eye, k); cam.position.copy(eye); cam.lookAt(to); cam.quaternion.slerpQuaternions(q, cam.quaternion.clone(), k); return true; } // the hand sign
    const t = r.t - IN, u = calm ? .5 : t / LONG; if (t < TURN) { const s = calm ? .5 : t / TURN; eye.copy(P.pos).addScaledVector(H, 2.2 + .4 * s).addScaledVector(side, lerp(-.9, -.4, s)); eye.y = base + lerp(.42, .6, s); to.copy(P.pos); to.y = base + .85; } // everyone's faces in its light
    else { eye.copy(P.pos).addScaledVector(H, -lerp(2.3, 4.2, u)).addScaledVector(side, lerp(1.1, .45, u)); eye.y = base + lerp(.75, 1.25, u); to.copy(P.pos).addScaledVector(H, 12); to.y = base + 1 + (cam.aspect < .8 ? 2.2 : 2.7); } // and then what they see
    cam.position.copy(eye); cam.lookAt(to); return true;
  }

  // ---- drawing it: nothing of the world is drawn, only the sky, the water and the players who are in there
  const white = new T.Color(0xffffff);
  function light({ soft, sun, fill }, P) { soft.color.setHex(0x8fb4ff); soft.groundColor.setHex(0x1a2a4a); soft.intensity = .55; sun.intensity = 0; fill.color.setHex(0xbfdcff); fill.intensity = 2.3; fill.position.copy(P.pos).addScaledVector(H, 9); fill.position.y += 5; fill.target.position.copy(P.pos); scene.fog.color.setHex(0x02040a); scene.fog.near = 30; scene.fog.far = 90; }
  function draw(render, { cam, lights, P, me, others, vr }) {
    light(lights, P); const keep = new Set([V.root, veil, lights.soft, lights.sun, lights.fill, lights.sun.target, lights.fill.target, me.root, ...guests(others).map(o => o.monkey.root)]); for (let o = cam; o; o = o.parent) keep.add(o); const off = scene.children.filter(o => o.visible && !keep.has(o)), body = me.root.visible; for (const o of off) o.visible = false; if (!vr) me.root.visible = true; V.root.visible = true;
    render(); for (const o of off) o.visible = true; me.root.visible = body; lights.fill.color.copy(white);
  }
  return { S, orbs, ready, fire, pose, update, film, draw, still, filming, share: () => S.sent?.note ?? null, R };
}
