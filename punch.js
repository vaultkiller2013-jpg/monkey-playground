// Slingshot punch, the first ability on the mod menu's third page. An arm stretches out like rubber with a fist that grows on the way.
// It snaps back when it hits the ground, a wall or its full length. A player it hits is knocked over, goes limp and gets up again.
// The hit is shared as pn (net.js) and every player's own copy decides to fall, so it never moves anyone against the rules below.
// In VR a knocked player's view stays still and only dims, because being thrown about in a headset makes people sick.
import * as T from 'three';
import { between } from './world.js';

const REACH = 7, OUT = 15, BACK = 22, WIND = .1, REST = .25; // metres, metres a second out and back, the pull before it, and seconds between punches
const DOWN = 1.7, UP = .8, SAFE = 1.5, LIMP = 1.5, SPIN = 8; // seconds on the floor, seconds to get up, seconds nobody can knock you again, how far a limp body tips over, and how fast a flung one turns
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep } = T.MathUtils;

export function createPunch({ scene, sound, mods, world, ground, floorAt, muted }) {
  const S = { fist: null, rest: 0, rev: 0, hit: null, down: null, safe: 0 }, a = v(), b = v(), dir = v();
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(.03,.02,.06,k);}', transparent: true, depthTest: false, depthWrite: false })); veil.frustumCulled = false; veil.renderOrder = 98; veil.visible = false; scene.add(veil);
  const ready = () => mods.has('punch') && !mods.beast() && !S.down && !S.fist && S.rest <= 0;

  // ---- the punch. arm: 0 left, 1 right. way: where it goes
  function fire(arm, from, way, wind = WIND) { if (!ready()) return false; S.fist = { arm, way: way.clone().normalize(), pos: from.clone(), far: 0, wind, stop: 0, back: false }; sound.play('jump', { vol: .5 }); return true; }
  // The nearest player close to where you aim, so that you do not have to be exact. Returns where to aim, or null.
  function assist(from, way, others, spread, reach = REACH) {
    let best = null, most = Math.cos(spread); for (const o of others.values()) { if (!o.monkey || o.hidden || o.stoker) continue; a.copy(o.monkey.root.position); a.y += .35; a.sub(from); const d = a.length(); if (d > reach + .5) continue; const k = a.dot(way) / d; if (k > most) { most = k; best = a.clone(); } } return best;
  }
  function solid(from, to, r = .06) { // what a fist, or a ball of size r, ran into, or null. Stops `to` there
    const w = between(world.near.boxes.along(from, to, r), from, to, r - .01); if (w) { to.lerpVectors(from, to.clone(), clamp(w.t, 0, 1)); return 'wall'; } const g = ground(to.x, to.z) + r + .01; if (to.y < g) { to.y = g; return 'ground'; }
    for (const c of world.near.posts.at(to.x, to.z, r + .1)) if (to.y < c.top && Math.hypot(to.x - c.x, to.z - c.z) < c.r + r) return 'wall'; return world.shapes.near(to, r + .01) ? 'wall' : null;
  }
  function land(f, kind) { f.back = true; f.stop = .07; if (kind) sound.play(kind, { at: f.pos.toArray(), vol: .6 }); }
  function fly(dt, home, { others, sector, P }) {
    const f = S.fist; if (f.wind > 0) { f.wind -= dt; f.pos.copy(home).addScaledVector(f.way, -.12); return; } if (!f.far) f.pos.copy(home); if (f.pos.distanceTo(home) > REACH * 2) { S.fist = null; S.rest = REST; return; } // you went through a door meanwhile
    if (f.stop > 0) { f.stop -= dt; return; }
    if (f.back) { const d = f.pos.distanceTo(home), step = BACK * dt; if (d <= step + .05) { S.fist = null; S.rest = REST; return; } f.pos.lerp(home, step / d); return; }
    for (let left = OUT * dt; left > 1e-4 && !f.back; left -= .08) {
      a.copy(f.pos); f.pos.addScaledVector(f.way, Math.min(left, .08)); f.far += Math.min(left, .08);
      for (const [id, o] of others) if (o.monkey && !o.hidden && !o.stoker) { const p = o.monkey.root.position; if (Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < .4 && f.pos.y > p.y - .25 && f.pos.y < p.y + 1.05) { S.rev = S.rev % 1e6 + 1; S.hit = { id, x: f.way.x, z: f.way.z, left: 1.2 }; land(f, 'land'); sound.play('boing', { at: f.pos.toArray(), vol: .35 }); return f; } }
      const m = sector?.foe, r = m?.model?.root; if (r?.visible && m.hit && Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z) < .9 && f.pos.y < m.pos.y + 2.4) { m.hit(P.pos); land(f, 'land'); return f; }
      const hit = solid(a, f.pos); if (hit) land(f, hit === 'ground' ? 'land' : 'wall'); else if (f.far > REACH) land(f);
    }
  }
  // Puts a monkey's arm where the fist is. m: that arm
  function reach(i, m) { const f = S.fist; if (f?.arm !== i) { m.most = undefined; return false; } m.stretch = true; m.most = 40; m.target.copy(f.pos).addScaledVector(f.way, -.11); m.dir.copy(f.way); if (Math.abs(f.way.y) < .95) m.nor.set(0, -1, 0); m.curl = 1.7; if (m.curls) m.curls = [1, 1, 1, .6]; return true; }

  // ---- being hit
  const open = id => !S.down && S.safe <= 0 && !mods.beast() && !muted(id); // whether this player can knock you over now
  const seen = new Map();
  function listen(others, me, ok, P) {
    for (const [id, o] of others) {
      const pn = o.last?.pn, was = seen.get(id); if (!Array.isArray(pn) || !Number.isInteger(pn[0])) { if (!seen.has(id)) seen.set(id, 0); continue; } if (pn[0] === was) continue; seen.set(id, pn[0]); if (was === undefined || typeof pn[1] !== 'string') continue;
      const p = o.monkey?.root.position; if (!p) continue; if (pn[1] !== me) { const q = others.get(pn[1])?.monkey?.root.position; if (q) sound.play('land', { at: [q.x, q.y + .4, q.z], vol: .5 }); continue; }
      if (ok && open(id) && p.distanceTo(P.pos) < REACH + 4 && Number.isFinite(pn[2]) && Number.isFinite(pn[3])) knock(pn[2], pn[3], P);
    }
    for (const id of seen.keys()) if (!others.has(id)) seen.delete(id);
  }
  // fling: 1 sends you flying through the air as well, head over heels, and you bounce once before you lie still
  function knock(x, z, P, fling = 0) { const d = Math.hypot(x, z) || 1; S.fist = null; S.down = { t: 0, x: x / d, z: z / d, tilt: 0, spin: 0, loll: 0, hands: null, fresh: true, fling, air: 0, hops: 0 }; P.tree = null; P.fly = false; P.kick = 0; sound.play('land', { vol: .6 }); sound.play('boing', { vol: .3 }); }
  function shove(P, calm) { const s = S.down; if (!s?.fresh) return; s.fresh = false; const k = calm ? .4 : 1, [far, up] = s.fling ? [8.5, 7.2] : [5, 3.6]; P.vel.set(s.x * far * k, up * k, s.z * far * k); P.mode = 'air'; if (s.fling && !calm) { s.air = 1e-6; P.yaw = Math.atan2(s.x, s.z) + (Math.sin(P.yaw) * s.x + Math.cos(P.yaw) * s.z < 0 ? Math.PI : 0); } } // outside VR you are also thrown back

  function tumble(s, P, dt) { // in the air after a fling
    s.air += dt; s.t = Math.min(s.t, .6); if (s.air < .1 || P.mode === 'air' && s.air < 4) return; sound.play('land', { vol: .5 }); if (P.mode === 'ground' && s.hops++ < 1) { P.vel.set(P.vel.x * .5, 3.4, P.vel.z * .5); P.mode = 'air'; s.air = 1e-6; return; }
    s.air = 0; s.tilt -= Math.round((s.tilt - LIMP) / (2 * Math.PI)) * 2 * Math.PI; s.spin = 0; // it falls over onto the side that is nearest
  }
  // The limp body: it tips over like a sprung post and bounces, and each arm hangs from its shoulder and drags.
  const fwd = v(), side = v(), at = v();
  function flop(monkey, P, dt) {
    const s = S.down, B = monkey.bones, r = monkey.root, up = smoothstep(s.t, DOWN, DOWN + UP); dt = Math.min(dt, .034);
    if (s.air) { s.tilt += SPIN * dt; s.spin = SPIN; } else { s.spin += ((LIMP * (1 - up) - s.tilt) * (up ? 90 : 55) - s.spin * (up ? 17 : 6)) * dt; s.tilt = clamp(s.tilt + s.spin * dt, s.fling ? -2 : -.2, s.fling ? 5 : 1.75); if (s.tilt >= 1.6 && s.tilt < 1.9 && s.spin > 0) s.spin *= -.35; } s.loll += (clamp(-s.spin * .12, -.7, .7) - s.loll) * (1 - Math.exp(-dt * 9));
    fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)); side.set(fwd.z, 0, -fwd.x); const f = fwd.x * s.x + fwd.z * s.z, l = side.x * s.x + side.z * s.z, k = clamp(s.tilt / LIMP, 0, 1), hang = 1 - up;
    r.position.copy(P.pos); r.position.y += lerp(.115, .2 - monkey.restPos.hips.y, k); r.rotation.set(0, P.yaw, 0); B.hips.rotation.set(s.tilt * f, 0, -s.tilt * l); B.chest.rotation.set((s.loll * .5 + .12 * k) * f, 0, -(s.loll * .5 + .12 * k) * l); B.head.rotation.set((s.loll + .3 * hang * k) * (f || .3), .35 * k * hang, -s.loll * l); monkey.lid += ((hang > .4 ? .95 : -.1) - monkey.lid) * (1 - Math.exp(-dt * 12)); r.updateMatrixWorld(true);
    s.hands ??= monkey.arms.map(m => ({ p: m.target.clone(), q: m.target.clone() }));
    monkey.arms.forEach((m, i) => {
      const h = s.hands[i], long = (m.l1 + m.l2) * .96; m.upper.getWorldPosition(at); a.copy(h.p).sub(h.q).clampLength(0, .25).multiplyScalar(.965); h.q.copy(h.p); h.p.add(a); h.p.y -= 11 * dt * dt; if (up) h.p.lerp(b.copy(P.pos).addScaledVector(side, m.sx * .3).addScaledVector(fwd, .12).setY(P.pos.y + .04), 1 - Math.exp(-dt * 10 * up));
      a.copy(h.p).sub(at); if (a.length() > long) h.p.copy(at).add(a.setLength(long)); const g = floorAt(h.p.x, h.p.z, P.pos.y + .4) + .05; if (h.p.y < g) { h.p.y = g; h.q.lerp(h.p, .35); }
      m.stretch = false; m.most = undefined; m.target.copy(h.p); m.dir.copy(h.p).sub(at).normalize(); m.nor.set(0, -1, 0); if (Math.abs(m.dir.y) > .9) m.nor.copy(fwd).negate(); m.curl = .45; if (m.curls) m.curls = [.4, .4, .4, .4];
    });
    monkey.solve(dt); monkey.face(dt);
  }

  // home: where the punching hand is now. ok: whether this player may be knocked over right now
  function update(dt, ctx) {
    if (S.rest > 0) S.rest -= dt; if (S.safe > 0) S.safe -= dt; if (S.hit && (S.hit.left -= dt) < 0) S.hit = null; listen(ctx.others, ctx.me, ctx.ok, ctx.P);
    if (S.fist && !mods.has('punch')) S.fist = null; if (S.fist) fly(dt, ctx.home(S.fist.arm), ctx);
    let dim = 0; if (S.down) { S.down.t += dt; if (S.down.air) tumble(S.down, ctx.P, dt); dim = smoothstep(S.down.t, 0, .15) * (1 - smoothstep(S.down.t, DOWN, DOWN + UP)); if (S.down.t > DOWN + UP || !ctx.ok) { S.down = null; S.safe = SAFE; ctx.onUp(); } } veil.visible = ctx.vr && dim > 0; veil.material.uniforms.k.value = dim * .6;
  }
  const share = () => S.fist || S.hit ? [S.rev, S.hit?.id ?? 0, ...(S.hit ? [S.hit.x, S.hit.z].map(n => Math.round(n * 100) / 100) : [])] : null;
  return { S, ready, fire, assist, solid, open, reach, knock, shove, flop, update, share, REACH };
}
