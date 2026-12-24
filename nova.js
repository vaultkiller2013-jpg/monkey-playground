// Purple Nova, an ability on the mod menu's third page. A blue ball and a red ball grow in your hands, merge, and fly off as one
// big purple ball. It rolls through players, who are knocked over, and bursts on a wall, on the ground or far away.
// The start and the launch are shared as nv (net.js). Every copy of the game flies the ball itself, and each player's own copy
// decides whether it was hit, by the same rules as the punch (punch.js).
// Nothing here blinks: all light grows and fades smoothly, and the ball turns see-through close to your eyes, for players in VR.
import * as T from 'three';

const PULL = 1, MERGE = .4, SPEED = 10, FAR = 24, SIZE = .65, WIDE = 1.05, BURST = .8, REST = 2.5; // seconds growing and merging, metres a second, metres, how big it is, how far from its middle it hits, and seconds for the burst and between two novas
const BLUE = 0x2f7dff, RED = 0xff2a3d, PURPLE = 0x9a2bff, BITS = 36, { clamp, smoothstep, lerp } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export function createNova({ scene, sound, mods, punch, calm }) {
  const S = { cast: null, rest: 0, rev: 0 }, theirs = new Map(), pool = [], a = v(), b = v(), from = v(), eye = v();
  // ---- how it looks
  const glowPic = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffff'); r.addColorStop(.35, '#fff9'); r.addColorStop(.65, '#fff3'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const round = new T.IcosahedronGeometry(1, 5), VERT = 'varying vec3 n;varying vec3 e;varying vec3 o;void main(){o=position;vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-q.xyz);gl_Position=projectionMatrix*q;}';
  const FRAG = `uniform vec3 c;uniform float t;uniform float k;varying vec3 n;varying vec3 e;varying vec3 o;
void main(){float f=max(0.,dot(n,e));vec3 p=o;p.xz*=mat2(cos(t+p.y*2.4),-sin(t+p.y*2.4),sin(t+p.y*2.4),cos(t+p.y*2.4));float w=.5+.5*sin(p.x*7.+sin(p.y*5.+t*1.7)*1.6+sin(p.z*6.-t)*1.3);
vec3 col=mix(c*.55,c,w);col=mix(col,vec3(1.),smoothstep(.72,1.,f)*.55+pow(1.-f,3.)*.35);gl_FragColor=vec4(col,k*mix(.95,.55,pow(1.-f,2.)));}`;
  function ball(color) { const mat = new T.ShaderMaterial({ uniforms: { c: { value: new T.Color().setRGB(...[16, 8, 0].map(s => (color >> s & 255) / 255), T.LinearSRGBColorSpace) }, t: { value: 0 }, k: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }), core = new T.Mesh(round, mat), halo = new T.Sprite(new T.SpriteMaterial({ map: glowPic, color, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending })), g = new T.Group(); g.add(core, halo); g.visible = false; return { g, core, halo, mat }; }
  function make() {
    const set = pool.pop(); if (set) return set; const blue = ball(BLUE), red = ball(RED), both = ball(PURPLE), at = new Float32Array(BITS * 3), geo = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(at, 3)), bits = new T.Points(geo, new T.PointsMaterial({ map: glowPic, color: 0xc78bff, size: .09, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending })); bits.frustumCulled = false; bits.visible = false;
    scene.add(blue.g, red.g, both.g, bits); return { blue, red, both, bits, at, seeds: Array.from({ length: BITS }, () => [Math.random() * 6.28, Math.acos(Math.random() * 2 - 1), Math.random(), 1 + Math.random() * 2]) };
  }
  function put(q, p, size, k, t) { q.g.visible = size > .004 && k > .01; if (!q.g.visible) return; const near = smoothstep(p.distanceTo(eye), size * .8 + .1, size + 1.1); k *= lerp(.12, 1, near); q.g.position.copy(p); q.core.scale.setScalar(size); q.halo.scale.setScalar(size * 3.4); q.halo.material.opacity = .6 * k; q.mat.uniforms.k.value = k; q.mat.uniforms.t.value = t; }
  const hide = c => { if (!c?.set) return; for (const q of [c.set.blue, c.set.red, c.set.both]) q.g.visible = false; c.set.bits.visible = false; pool.push(c.set); c.set = null; };

  // ---- one nova, yours or someone else's. hands: where its left and right hand are now
  const begin = () => ({ t: 0, state: 'pull', pos: v(), way: v(0, 0, 1), far: 0, age: 0, set: make(), hit: false });
  const near = p => p.toArray().map(n => Math.round(n * 100) / 100);
  function launch(c, pos, way) { c.state = 'fly'; c.pos.copy(pos); c.way.copy(way).normalize(); c.age = 0; sound.play('laser', { at: pos.toArray(), vol: .45 }); sound.play('bang', { at: pos.toArray(), vol: .4 }); }
  function burst(c) { c.state = 'burst'; c.age = 0; sound.play('land', { at: c.pos.toArray(), vol: .7 }); sound.play('bang', { at: c.pos.toArray(), vol: .5 }); }
  function run(c, dt, hands, touch) { // returns false when it is over
    c.t += dt; c.age += dt; const s = c.set, spin = c.t * (calm ? .8 : 2.2);
    if (c.state === 'pull') {
      const grow = smoothstep(c.t, 0, PULL * .8), join = smoothstep(c.t, PULL, PULL + MERGE), size = .13 * grow, [l, r] = hands; from.copy(l).add(r).multiplyScalar(.5); a.copy(l).lerp(from, join); b.copy(r).lerp(from, join); if (join) { const turn = join * 5, w = l.distanceTo(r) * .5 * (1 - join); eye2.set(Math.cos(turn) * w, Math.sin(turn) * w, 0); a.y += eye2.y; b.y -= eye2.y; }
      put(s.blue, a, size, 1 - join * .9, spin); put(s.red, b, size, 1 - join * .9, -spin); put(s.both, from, .28 * join, join, spin); c.pos.copy(from); specks(s, from, .8 * grow, 1 - (c.t * .9 % 1), grow, c.t); return c.t < PULL + MERGE + 3; // the launch may arrive a little late
    }
    s.blue.g.visible = s.red.g.visible = false;
    if (c.state === 'fly') {
      for (let left = SPEED * dt; left > 1e-4 && c.state === 'fly'; left -= .15) { const step = Math.min(left, .15); a.copy(c.pos); c.pos.addScaledVector(c.way, step); c.far += step; touch(c); if (punch.solid(a, c.pos, .16) || c.far > FAR) burst(c); }
      put(s.both, c.pos, lerp(.28, SIZE, smoothstep(c.age, 0, .35)), 1, spin); specks(s, c.pos, 1.15, .75, 1, c.t); return true;
    }
    const k = c.age / BURST; put(s.both, c.pos, SIZE * (1 + 1.5 * smoothstep(k, 0, 1)), 1 - smoothstep(k, 0, 1), spin); specks(s, c.pos, 1 + 2 * k, 1, 1 - smoothstep(k, .1, 1), c.t); return k < 1;
  }
  const eye2 = v(); // a spare vector
  function specks(s, p, size, pull, k, t) { s.bits.visible = k > .01; s.bits.material.opacity = k * .9; s.seeds.forEach(([u, w, r, speed], i) => { const d = size * (.35 + .65 * ((r + pull) % 1)), q = u + t * speed; s.at[i * 3] = p.x + Math.cos(q) * Math.sin(w) * d; s.at[i * 3 + 1] = p.y + Math.cos(w) * d; s.at[i * 3 + 2] = p.z + Math.sin(q) * Math.sin(w) * d; }); s.bits.geometry.attributes.position.needsUpdate = true; }

  // ---- your own
  const ready = () => mods.has('nova') && !mods.has('stoker') && !punch.S.down && !S.cast && S.rest <= 0;
  function fire(arm = 1) { if (!ready()) return false; S.cast = Object.assign(begin(), { arm }); S.rev = S.rev % 1e6 + 1; sound.play('zap', { vol: .35 }); return true; }
  // On a computer both arms are held out while it grows, and pushed forward when it goes.
  function pose(m, P, fwd, side) {
    const c = S.cast; if (!c || c.state !== 'pull' && !(c.state === 'fly' && c.age < .35)) return; const join = smoothstep(c.t, PULL, PULL + MERGE), out = c.state === 'fly' ? 1 : 0;
    m.target.copy(P.pos).addScaledVector(side, m.sx * lerp(.36, .1, join)).addScaledVector(fwd, .3 + .12 * out); m.target.y += P.h + .46 + .05 * join; m.dir.copy(fwd).addScaledVector(side, m.sx * .25 * (1 - join)); m.dir.y += .35; m.dir.normalize(); m.nor.copy(side).multiplyScalar(-m.sx).addScaledVector(fwd, out); m.nor.y += .5 * (1 - join); m.nor.normalize(); m.curl = .25;
  }
  // The balls float just above each palm.
  const held = (arm, out) => out.copy(arm.target).addScaledVector(arm.dir, .13).addScaledVector(arm.nor, .17), L = v(), R = v();

  // ---- everyone's. ok: whether you may be knocked over now. aim: which way yours goes, from there
  function update(dt, { others, me, P, ok, sector, aim, head }) {
    eye.copy(head); if (S.rest > 0) S.rest -= dt;
    if (S.cast) {
      const c = S.cast; if (c.state === 'pull' && (punch.S.down || !ok || !mods.has('nova'))) { hide(c); S.cast = null; S.rest = REST; }
      else {
        if (c.state === 'pull' && c.t >= PULL + MERGE) launch(c, c.pos, aim(c));
        const m = sector?.hunter; if (!run(c, dt, [held(me.arms[0], L), held(me.arms[1], R)], c => { if (!c.hit && m?.model?.root?.visible && Math.hypot(c.pos.x - m.pos.x, c.pos.z - m.pos.z) < WIDE + .4 && c.pos.y < m.pos.y + 2.8) { c.hit = true; m.hit?.(P.pos); } })) { hide(c); S.cast = null; S.rest = REST; }
      }
    }
    for (const [id, o] of others) {
      const nv = o.last?.nv, q = theirs.get(id) ?? theirs.set(id, { rev: Array.isArray(nv) ? nv[0] : 0, at: -1e9, c: null }).get(id), good = Array.isArray(nv) && Number.isInteger(nv[0]) && o.monkey && !o.hidden;
      if (good && nv[0] !== q.rev && performance.now() - q.at > (REST + PULL) * 800) { q.rev = nv[0]; q.at = performance.now(); hide(q.c); q.c = begin(); sound.play('zap', { at: o.monkey.root.position.toArray(), vol: .35 }); }
      const c = q.c; if (!c) continue;
      if (c.state === 'pull' && good && nv[0] === q.rev && nv.length === 7 && nv.every(n => Number.isFinite(n) && Math.abs(n) < 100)) { a.set(nv[1], nv[2], nv[3]); b.set(nv[4], nv[5], nv[6]); if (a.distanceTo(o.monkey.root.position) < 4 && b.lengthSq() > .01) launch(c, a, b); else { hide(c); q.c = null; continue; } }
      if (!o.monkey) { hide(c); q.c = null; continue; }
      if (!run(c, dt, [held(o.monkey.arms[0], L), held(o.monkey.arms[1], R)], c => { if (c.hit || !ok || Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z) > WIDE || c.pos.y < P.pos.y - .5 || c.pos.y > P.pos.y + 1.5) return; c.hit = true; if (punch.open(id)) punch.knock(c.way.x, c.way.z, P); })) { hide(c); q.c = null; }
    }
    for (const [id, q] of theirs) if (!others.has(id)) { hide(q.c); theirs.delete(id); }
  }
  const share = () => !S.cast || S.cast.state === 'burst' ? null : S.cast.state === 'pull' ? [S.rev] : (S.cast.sent ??= [S.rev, ...near(S.cast.pos), ...near(S.cast.way)]);
  return { S, theirs, ready, fire, pose, update, share, FAR };
}
