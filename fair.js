// The three games of Level 4, the carnival: pop the balloons, whack the clown, and copy the lights. Each one gives a ticket, and three tickets get you onto the Ferris wheel.
// Whoever stands in a ring plays there alone, on their own computer, and only the ticket is shared (carnival.js). The Barker never touches anyone who is playing.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCount } from './crew.js';
import { FAIR } from './carnival-plan.js';

export const POP = { n: 20, time: 32, vr: 1.25 }, WHACK = { need: 10, pops: 17, up: 1.75, vr: 1.4 }, COPY = { from: 3, to: 5, slips: 2, wait: 14 }; // how hard they are: balloons and seconds; hits, how often he comes up and for how long; how long the row of lights is, mistakes you may make, seconds to answer
const READY = 3, AGAIN = 6, GRACE = 4, OUT = 1.1; // seconds before a game starts, before you can try again, how long the Barker still leaves you alone afterwards, and how far out of the ring ends it
const HUES = [0xff4a4a, 0x3f8cff, 0xffd21f, 0x3fe07a], NOTES = [.8, 1, 1.25, 1.6], TAU = Math.PI * 2, { clamp, smoothstep, lerp } = T.MathUtils, rnd = (a, b) => a + Math.random() * (b - a), v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const HOLES = Array.from({ length: 6 }, (_, i) => [Math.sin(i / 6 * TAU) * 2, Math.cos(i / 6 * TAU) * 2]), PADS = [[0, -1.75], [1.75, 0], [0, 1.75], [-1.75, 0]];

export function createFair({ group, sound, calm, tell, pulse, win }) { // group: what to draw it in. win(i): you have won the ticket of game i
  const S = { on: -1, phase: '', t: 0, left: 0, rest: 0, grace: 0, goal: '', playing: false }, tmp = v(), hue = new T.Color(); let t = 0;
  const paint = (g, c) => { const k = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const shiny = new T.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x666666 }), glow = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false });

  shiny.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.45;'); }; // a little light of their own, in their own color, because it is night

  // ---- every game has a ring on the ground, a pillar of light so that you can find it, and a number above it
  const games = FAIR.map((f, i) => { const g = new T.Group(); g.position.set(f.x, 0, f.z); g.visible = false; group.add(g); const ring = new T.Mesh(new T.RingGeometry(f.r - .12, f.r, 56).rotateX(-Math.PI / 2), glow(f.hue, .8)), beam = new T.Mesh(new T.CylinderGeometry(.35, .35, 26, 14, 1, true).translate(0, 17, 0), glow(f.hue, .5)), sign = buildCount(); ring.position.y = .03; sign.position.y = 3.1; g.add(ring, beam, sign); return { f, i, g, ring, beam, sign }; });

  // the balloons
  const skinB = new T.SphereGeometry(.2, 20, 14).scale(1, 1.18, 1), balloons = Array.from({ length: POP.n }, (_, i) => { const c = HUES[i % 4], g = mergeGeometries([paint(skinB.clone(), c), paint(new T.ConeGeometry(.04, .06, 8).translate(0, -.25, 0), c), paint(new T.CylinderGeometry(.004, .004, .5, 4).translate(0, -.52, 0), 0xf0e6cc)]), m = new T.Mesh(g, shiny); m.visible = false; games[0].g.add(m); return { m, a: 0, r: 0, y: 0, way: 1, gone: true }; });
  // the clown and his holes
  { const holes = HOLES.flatMap(([x, z]) => [paint(new T.CylinderGeometry(.42, .5, .1, 24).translate(x, .05, z), 0xc8302a), paint(new T.CylinderGeometry(.34, .34, .02, 24).translate(x, .105, z), 0x0a0508)]); games[1].g.add(new T.Mesh(mergeGeometries(holes), shiny)); }
  const clown = new T.Mesh(mergeGeometries([paint(new T.SphereGeometry(.27, 22, 16).translate(0, .62, 0), 0xf4ecdf), paint(new T.SphereGeometry(.075, 12, 10).translate(0, .62, .28), 0xe02020), ...[-1, 1].flatMap(s => [paint(new T.SphereGeometry(.15, 12, 9).translate(s * .27, .68, -.04), 0xff7a1c), paint(new T.SphereGeometry(.045, 10, 8).translate(s * .1, .71, .23), 0x101018), paint(new T.SphereGeometry(.05, 8, 6).scale(1, .5, .6).translate(s * .15, .57, .22), 0xff8a9a)]), paint(new T.TorusGeometry(.12, .022, 8, 18, Math.PI).rotateZ(Math.PI).translate(0, .56, .235), 0xc01020), paint(new T.ConeGeometry(.15, .36, 18).translate(0, 1.03, 0), 0x3a6cff), paint(new T.SphereGeometry(.05, 10, 8).translate(0, 1.22, 0), 0xffd21f), paint(new T.CylinderGeometry(.13, .24, .5, 16).translate(0, .22, 0), 0xffd21f), paint(new T.TorusGeometry(.2, .06, 8, 20).rotateX(Math.PI / 2).translate(0, .4, 0), 0xffffff)]), shiny); clown.visible = false; games[1].g.add(clown);
  // the four lights
  const pads = PADS.map(([x, z], i) => { const m = new T.Mesh(new T.CylinderGeometry(.55, .6, .06, 28), new T.MeshBasicMaterial({ color: HUES[i] })), ball = new T.Mesh(new T.IcosahedronGeometry(.17, 2), new T.MeshBasicMaterial({ color: HUES[i] })); m.position.set(x, .03, z); ball.position.set(x, .8, z); games[2].g.add(m, ball); return { m, ball, k: 0, in: false }; });
  // confetti for the winner
  const N = 90, bits = new T.InstancedMesh(new T.PlaneGeometry(.07, .05), new T.MeshBasicMaterial({ side: T.DoubleSide }), N), fall = Array.from({ length: N }, () => ({ p: v(), s: v(), r: 0 })), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), one = v(1, 1, 1); bits.frustumCulled = false; bits.visible = false; for (let i = 0; i < N; i++) bits.setColorAt(i, hue.setHex(HUES[i % 4])); group.add(bits); let party = 0;
  function cheer(i) { const f = FAIR[i]; party = 3; for (const c of fall) { c.p.set(f.x, 1.6, f.z); c.s.set(rnd(-2.4, 2.4), rnd(2, 5.5), rnd(-2.4, 2.4)); c.r = rnd(0, 6); } play('chime', { vol: .6, rate: 1.5 }, f); play('giggle', { vol: .7 }, f); }
  const play = (n, o, p) => sound.play(n, { at: [p.x, p.y ?? 1, p.z], to: 'sector', ref: 5, ...o });

  // ---- what happens in them. near(x, y, z, hand, body): do you touch it
  let near = () => false, vr = false, order = [], hits = 0, pops = 0, hole = -1, up = 0, gap = 0, step = 0, turn = '', slips = 0, idle = 0;
  const at = i => FAIR[S.on][i], show = text => games[S.on].sign.post(text), PLAY = [
    { goal: 'Pop all the balloons!', // they drift round in the ring
      begin() { S.left = POP.time * (vr ? POP.vr : 1); balloons.forEach((b, i) => { b.gone = false; b.m.visible = true; b.m.scale.setScalar(1); b.a = i / POP.n * TAU + rnd(-.2, .2); b.r = rnd(.9, 2.7); b.y = rnd(.75, 1.75); b.way = (i % 2 ? 1 : -1) * rnd(.3, .7); }); },
      run(dt) { S.left -= dt; let n = 0; for (const b of balloons) { if (b.gone) continue; b.a += b.way * dt; const x = Math.sin(b.a) * b.r, z = Math.cos(b.a) * b.r, y = b.y + (calm ? 0 : Math.sin(t * 1.7 + b.a * 3) * .1); b.m.position.set(x, y, z); if (near(x, y, z, .34, .48)) { b.gone = true; b.m.visible = false; play('poof', { vol: .5, rate: 1.9 }, tmp.set(at('x') + x, y, at('z') + z)); play('bonk', { vol: .35, rate: 1.7 }, tmp); pulse(.6, 50); } else n++; } show(`${n}|${Math.max(0, Math.ceil(S.left))} seconds`); return !n ? 1 : S.left <= 0 ? -1 : 0; },
      stop() { for (const b of balloons) { b.gone = true; b.m.visible = false; } } },
    { goal: 'Hit the clown when he pops up!', // he gets quicker
      begin() { hits = pops = 0; hole = Math.floor(Math.random() * 6); up = 0; gap = .6; },
      run(dt) { if (gap > 0) { clown.visible = false; if ((gap -= dt) <= 0) { if (pops >= WHACK.pops || WHACK.pops - pops < WHACK.need - hits) return -1; pops++; hole = (hole + 1 + Math.floor(Math.random() * 5)) % 6; up = 0; const [x, z] = HOLES[hole]; play('boing', { vol: .5, rate: 1.3 }, tmp.set(at('x') + x, .5, at('z') + z)); } }
        else { const [x, z] = HOLES[hole], stay = WHACK.up * (vr ? WHACK.vr : 1) * lerp(1, .65, Math.min(1, hits / (WHACK.need - 1))); up += dt; const k = Math.min(smoothstep(up, 0, .18), 1 - smoothstep(up, stay - .18, stay)); clown.visible = true; clown.position.set(x, -1.2 * (1 - k), z); clown.rotation.y = Math.atan2(eyeX - at('x') - x, eyeZ - at('z') - z); clown.scale.setScalar(1);
          if (k > .4 && near(x, .65, z, .42, .65)) { hits++; clown.visible = false; gap = .45; play('bonk', { vol: .9 }, tmp.set(at('x') + x, .6, at('z') + z)); play('giggle', { vol: .4, rate: .7 }, tmp); pulse(.9, 80); if (hits >= WHACK.need) return 1; } else if (up >= stay) gap = .35; }
        show(`${WHACK.need - hits}|hits to go`); return 0; },
      stop() { clown.visible = false; } },
    { goal: 'Watch the lights, then copy them!', // the row grows by one every time
      begin() { order = []; for (let i = 0; i < COPY.to; i++) { let k; do k = Math.floor(Math.random() * 4); while (k === order[i - 1]); order.push(k); } hits = COPY.from; slips = 0; turn = 'show'; step = 0; gap = .8; },
      run(dt) {
        if (turn === 'show') { show(`${hits}|Watch!`); if ((gap -= dt) <= 0) { if (step < hits) { light(order[step++]); gap = .72; } else { turn = 'copy'; step = 0; idle = COPY.wait; } } pads.forEach((p, i) => p.in = touch(i)); return 0; } // standing on one already does not count as an answer
        show(`${hits - step}|Your turn!`); if ((idle -= dt) <= 0) return -1;
        for (let i = 0; i < 4; i++) { const p = pads[i], was = p.in; p.in = touch(i); if (!p.in || was) continue; idle = COPY.wait; light(i); pulse(.6, 60); if (i !== order[step]) { play('buzz', { vol: .5 }, FAIR[2]); if (++slips > COPY.slips) return -1; tell('Oops! Watch it again'); turn = 'show'; step = 0; gap = 1.4; return 0; } if (++step === hits) { if (hits === COPY.to) return 1; hits++; turn = 'show'; step = 0; gap = 1.3; } return 0; }
        return 0; },
      stop() { turn = ''; } },
  ];
  const touch = i => near(PADS[i][0], .8, PADS[i][1], .34, .62, true), light = i => { pads[i].k = 1; play('chime', { vol: .7, rate: NOTES[i] }, tmp.set(FAIR[2].x + PADS[i][0], .8, FAIR[2].z + PADS[i][1])); };
  function stop(text) { if (S.on >= 0) PLAY[S.on].stop(); S.on = -1; S.phase = ''; S.goal = ''; S.playing = false; if (text) tell(text); }

  // open: the lights are on. won: the tickets, one bit each. can: you are not a monster, caught or in a ride
  let eyeX = 0, eyeZ = 0; function update(dt, { open, won, can, P, hands, eye, vr: on }) {
    t += dt; vr = on; eyeX = eye.x; eyeZ = eye.z; S.rest = Math.max(0, S.rest - dt); S.grace = Math.max(0, S.grace - dt); const far = f => Math.hypot(P.pos.x - f.x, P.pos.z - f.z);
    if (S.on >= 0 && (!open || !can || won >> S.on & 1)) stop(); else if (S.on >= 0 && far(FAIR[S.on]) > FAIR[S.on].r + OUT) { S.rest = 1.5; S.grace = S.phase === 'play' ? GRACE : 0; stop('You left the ring. Step in again to play'); }
    if (S.on < 0 && open && can && !S.rest) { const i = FAIR.findIndex((f, i) => !(won >> i & 1) && far(f) < f.r && P.pos.y < 2); if (i >= 0) { S.on = i; S.phase = 'ready'; S.t = READY; S.goal = PLAY[i].goal; S.playing = true; } }
    if (S.on >= 0) { const f = FAIR[S.on]; near = (x, y, z, hand, body) => vr ? hands.some(h => h.live && Math.hypot(h.pos.x - f.x - x, h.pos.y - y, h.pos.z - f.z - z) < hand) : Math.hypot(P.pos.x - f.x - x, P.pos.z - f.z - z) < body && Math.abs(P.pos.y + .6 - y) < .75;
      if (S.phase === 'ready') { const n = Math.ceil(S.t); S.t -= dt; if (Math.ceil(S.t) !== n || S.t + dt >= READY) play('tick', { vol: .7 }, f); show(`${Math.max(1, Math.ceil(S.t))}|Get ready`); if (S.t <= 0) { S.phase = 'play'; PLAY[S.on].begin(); } }
      else { const r = PLAY[S.on].run(dt), i = S.on; if (r) { S.grace = GRACE; if (r > 0) { stop(); win(i); } else { S.rest = AGAIN; play('buzz', { vol: .5 }, f); stop('So close! Step into the ring to try again'); } } } }
    for (const q of games) { const has = won >> q.i & 1, mine = S.on === q.i; q.g.visible = open; if (!open) continue; q.beam.visible = !has && !mine; q.ring.material.color.setHex(has ? 0x3fe07a : q.f.hue); q.ring.material.opacity = has ? .35 : calm ? .8 : .62 + .2 * Math.sin(t * 3); q.sign.visible = has || mine || S.on < 0; if (!mine) q.sign.post(has ? '✓|Ticket won' : `PLAY|${q.f.name}`); }
    pads.forEach((p, i) => { p.k = Math.max(0, p.k - dt * 2.2); const k = .22 + .5 * (S.on === 2 && turn === 'copy' ? .35 : 0) + 1.5 * p.k; p.m.material.color.setHex(HUES[i]).multiplyScalar(k); p.ball.material.color.setHex(HUES[i]).multiplyScalar(k * 1.2); p.ball.scale.setScalar(1 + .5 * p.k); });
    bits.visible = party > 0; if (party > 0) { party -= dt; fall.forEach((c, i) => { c.s.y -= 5 * dt; c.s.multiplyScalar(1 - .9 * dt); c.p.addScaledVector(c.s, dt); if (c.p.y < .03) { c.p.y = .03; c.s.set(0, 0, 0); } else c.r += dt * 5; bits.setMatrixAt(i, M.compose(c.p, Q.setFromEuler(E.set(c.r, c.r * .7, i)), one)); }); bits.instanceMatrix.needsUpdate = true; }
  }
  return { S, update, cheer, stop, get safe() { return S.playing || S.grace > 0; }, test: { get order() { return order; }, get step() { return step; }, get turn() { return turn; }, get hole() { return clown.visible ? hole : -1; }, balloons, HOLES, PADS } };
}
