// VR mode. You are the monkey: push off the ground, trees and rocks with your hands to move, and use the computer by
// poking its keys and screen, or by pointing and pulling the trigger. Thumbsticks also walk and turn.
import * as T from 'three';
import { SPOT } from './computer.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp } = T.MathUtils, UP = v(0, 1, 0), ONE = v(1, 1, 1);
const SCALE = .8, EYE = .8, PALM = .035; // human reach to monkey reach, resting eye height, hand thickness

export function createVR({ renderer, scene, cam, world, ground, floorAt, P, monkey, pc, os, kb, onStart, onEnd }) {
  const rig = new T.Group(); scene.add(rig); rig.add(cam);
  const S = { on: false, head: v(0, EYE, 0), eye: EYE, fresh: true, turned: false, jumped: false, trail: [], touching: false };
  const last = v(), local = v(), quat = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), a = v(), b = v(), m4 = new T.Matrix4(), m5 = new T.Matrix4(), scl = v(), ray = new T.Raycaster(); ray.far = 6;
  const hands = [0, 1].map(i => {
    const aim = renderer.xr.getController(i), joints = renderer.xr.getHand(i); rig.add(aim, joints);
    const line = new T.Line(new T.BufferGeometry().setFromPoints([v(), v(0, 0, -1)]), new T.LineBasicMaterial({ color: 0xffd21f, transparent: true, opacity: .8, fog: false })), dot = new T.Mesh(new T.SphereGeometry(.006, 12, 8), new T.MeshBasicMaterial({ color: 0xffd21f, fog: false, toneMapped: false })), tipDot = new T.Mesh(dot.geometry, dot.material); for (const o of [line, dot, tipDot]) { o.visible = false; o.frustumCulled = false; scene.add(o); }
    const h = { i, aim, joints, line, dot, tipDot, side: '', src: null, pos: v(), dir: v(0, 0, -1), q: new T.Quaternion(), right: v(1, 0, 0), tip: v(), grip: null, hold: null, screen: false, poke: false, live: false };
    aim.addEventListener('connected', ev => { h.src = ev.data; h.side = ev.data.handedness; }); aim.addEventListener('disconnected', () => { drop(h); h.src = null; h.grip = null; });
    aim.addEventListener('selectstart', () => { if (!h.live) return; const t = target(h); if (kb.near(h.tip, .01) && a.copy(h.tip).distanceTo(kb.handle.getWorldPosition(b)) < .22 && h.src?.hand || t?.object === kb.handle) grab(h); else if (t?.object === kb.caps) { kb.press(t.instanceId); buzz(h); } else if (t?.object === pc.screen) { h.screen = true; os.down(t.uv.x * 640, (1 - t.uv.y) * 480); buzz(h); } });
    aim.addEventListener('selectend', () => { if (h.screen) { h.screen = false; const t = target(h); os.up(...(t?.object === pc.screen ? [t.uv.x * 640, (1 - t.uv.y) * 480] : [-9, -9])); } if (h.hold && !h.squeeze) drop(h); });
    aim.addEventListener('squeezestart', () => { if (h.live && (kb.near(h.pos, .1) || kb.near(h.tip, .06) || kb.solids.includes(target(h)?.object))) { h.squeeze = true; grab(h); } }); aim.addEventListener('squeezeend', () => { h.squeeze = false; drop(h); });
    return h;
  });
  const buzz = (h, k = .5, ms = 18) => { try { h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms)?.catch?.(() => {}); } catch { /* no rumble */ } };
  const target = h => { ray.set(h.pos, h.dir); return ray.intersectObjects([pc.screen, ...kb.solids], false)[0]; };
  function grab(h) { for (const o of hands) if (o !== h) o.hold = null; h.hold = m4.compose(h.pos, h.q, ONE).invert().clone().multiply(kb.root.matrixWorld); buzz(h, .7, 35); }
  function drop(h) { if (!h.hold) return; h.hold = null; buzz(h, .3, 20); kb.root.getWorldPosition(a); if (a.distanceTo(pc.centre) > 2.2 || a.y < ground(a.x, a.z) + .08) kb.home(); } // never lose the keyboard

  // Where a hand touches something solid. The computer is left out so that typing never shoves you around.
  const atPC = p => { a.set(p.x - SPOT.x, 0, p.z - SPOT.z).applyAxisAngle(UP, -SPOT.ry); return Math.abs(a.x) < 1 && Math.abs(a.z) < .75 && p.y > .22 && p.y < 1.5; };
  function surface(p, out) {
    let hit = false; out.copy(p); const g = ground(p.x, p.z) + PALM; if (out.y < g) { out.y = g; hit = true; }
    for (const c of world.colliders) { if (c.pc) continue; const dx = out.x - c.x, dz = out.z - c.z, d = Math.hypot(dx, dz) || .001, R = c.r + PALM; if (d >= R || out.y >= c.top + PALM) continue; hit = true; if (c.top + PALM - out.y < R - d) out.y = c.top + PALM; else { out.x = c.x + dx / d * R; out.z = c.z + dz / d * R; } }
    return hit;
  }
  function start() {
    renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(.9);
    return navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] }).then(async s => {
      s.addEventListener('end', end); onStart(); await renderer.xr.setSession(s); renderer.xr.setFoveation(1); S.on = S.fresh = true; S.eye = EYE; S.trail.length = 0; rig.scale.setScalar(SCALE);
    }).catch(err => { renderer.xr.enabled = false; throw err; });
  }
  function end() { S.on = false; renderer.xr.enabled = false; for (const m of monkey.arms) m.elbow = undefined; for (const h of hands) { drop(h); h.grip = null; h.line.visible = h.dot.visible = h.tipDot.visible = false; } rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.setScalar(1); cam.scale.setScalar(1); monkey.bones.head.scale.setScalar(1); onEnd(); }
  const seat = () => { S.head.copy(P.pos); S.head.y += S.eye; rig.position.copy(S.head).sub(a.copy(local).multiplyScalar(SCALE).applyQuaternion(rig.quaternion)); rig.updateMatrixWorld(true); };
  function spin(by) { rig.rotation.y += by; seat(); }
  function collide() {
    const r = Math.hypot(P.pos.x, P.pos.z); if (r > 30) { P.pos.x *= 30 / r; P.pos.z *= 30 / r; }
    for (const c of world.colliders) { const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz) || .001, R = c.r + (c.pc ? .1 : .17); if (d < R && P.pos.y < c.top - .13) { P.pos.x = c.x + dx / d * R; P.pos.z = c.z + dz / d * R; const n = (P.vel.x * dx + P.vel.z * dz) / d; if (n < 0) { P.vel.x -= n * dx / d; P.vel.z -= n * dz / d; } } }
    const f = floorAt(P.pos.x, P.pos.z, P.pos.y); if (P.pos.y <= f) { P.pos.y = f; if (P.vel.y < 0) P.vel.y = 0; return true; } return false;
  }
  function readHands() {
    for (const h of hands) {
      h.live = !!h.src && h.aim.visible; if (!h.live) { h.grip = null; h.tipDot.visible = h.line.visible = h.dot.visible = false; kb.lift(h.i); continue; }
      m4.multiplyMatrices(rig.matrixWorld, h.aim.matrix).decompose(h.pos, h.q, scl); h.dir.set(0, 0, -1).applyQuaternion(h.q); h.right.set(1, 0, 0).applyQuaternion(h.q);
      const j = h.src.hand && h.joints.joints?.['index-finger-tip'], w = h.src.hand && h.joints.joints?.wrist; if (j?.visible) { h.tip.setFromMatrixPosition(m4.multiplyMatrices(rig.matrixWorld, j.matrix)); if (w?.visible) h.pos.setFromMatrixPosition(m4.multiplyMatrices(rig.matrixWorld, w.matrix)); } else h.tip.copy(h.pos).addScaledVector(h.dir, .06);
    }
  }
  function update(dt) {
    const frame = renderer.xr.getFrame?.(), space = renderer.xr.getReferenceSpace(), pose = frame && space && frame.getViewerPose(space); if (!pose || dt <= 0) return; S.n = (S.n || 0) + 1;
    const t = pose.transform; local.set(t.position.x, t.position.y, t.position.z); quat.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); e.setFromQuaternion(quat);
    if (S.fresh) { S.fresh = false; last.copy(local); rig.rotation.set(0, P.yaw + Math.PI - e.y, 0); P.vel.set(0, 0, 0); P.mode = 'ground'; }
    // moving your real head moves the monkey; small ups and downs only stretch or crouch
    a.copy(local).sub(last).multiplyScalar(SCALE).applyQuaternion(rig.quaternion); last.copy(local); P.pos.x += a.x; P.pos.z += a.z; const want = S.eye + a.y; S.eye = clamp(want, .5, 1); P.pos.y += want - S.eye;
    let down = collide(); seat(); readHands();
    // sticks: walk with the left, snap turn with the right, A or X to jump
    let sx = 0, sy = 0, turn = 0, jump = false; for (const h of hands) { const g = h.src?.gamepad; if (!h.live || !g || h.src.hand) continue; const x = g.axes[2] ?? g.axes[0] ?? 0, y = g.axes[3] ?? g.axes[1] ?? 0; if (h.side === 'left') { sx = x; sy = y; } else turn = x; if (g.buttons[4]?.pressed) jump = true; }
    if (Math.abs(turn) > .7) { if (!S.turned) { spin(-Math.sign(turn) * Math.PI / 6); readHands(); } S.turned = true; } else if (Math.abs(turn) < .4) S.turned = false;
    // hands: a hand that touches something stays put, and the body moves instead
    const push = v(); let n = 0;
    for (const h of hands) {
      if (!h.live || h.hold || atPC(h.pos)) { h.grip = null; continue; }
      if (surface(h.pos, b)) { if (!h.grip) { h.grip = b.clone(); buzz(h, .25, 12); } else if (h.grip.distanceTo(b) > .9) h.grip.copy(b); push.add(h.grip).sub(h.pos); n++; } else h.grip = null;
    }
    if (n) {
      push.divideScalar(n).clampLength(0, .5); a.copy(P.pos); P.pos.add(push); P.vel.set(0, 0, 0); down = collide(); const moved = P.pos.clone().sub(a); S.trail.push({ d: moved, dt }); if (S.trail.length > 7) S.trail.shift(); if (moved.distanceTo(push) > .02) for (const h of hands) if (h.grip) h.grip.add(moved).sub(push); S.touching = true;
    } else {
      if (S.touching) { S.touching = false; const sum = v(); let time = 0; for (const s of S.trail) { sum.add(s.d); time += s.dt; } S.trail.length = 0; if (time) sum.divideScalar(time); if (sum.length() > .35) P.vel.copy(sum.multiplyScalar(1.15).clampLength(0, 6.5)); } // let go while pushing to launch
      const walk = Math.hypot(sx, sy); if (walk > .15) { const y = e.y + rig.rotation.y; b.set(sx * Math.cos(y) + sy * Math.sin(y), 0, -sx * Math.sin(y) + sy * Math.cos(y)).multiplyScalar(2.4); const k = 1 - Math.exp(-dt * (down ? 10 : 2)); P.vel.x = lerp(P.vel.x, b.x, k); P.vel.z = lerp(P.vel.z, b.z, k); } else if (down) { const k = Math.exp(-dt * 5); P.vel.x *= k; P.vel.z *= k; }
      if (jump && !S.jumped && down) P.vel.y = 4.6; S.jumped = jump; P.vel.y -= 9.8 * dt; P.pos.addScaledVector(P.vel, dt); down = collide();
    }
    P.mode = down ? 'ground' : 'air'; seat(); readHands(); use(); body(dt);
  }
  // fingertips and lasers on the computer
  const kbAt = v();
  function use() {
    const close = S.head.distanceTo(pc.centre) < 3;
    kb.root.getWorldPosition(a); const shove = a.distanceTo(kbAt) > .008; kbAt.copy(a); if (shove) for (const h of hands) kb.lift(h.i); // a moving keyboard must not type by bumping into a finger
    for (const h of hands) {
      if (!h.live) continue; h.tipDot.visible = close; h.tipDot.position.copy(h.tip);
      if (h.hold) { m4.compose(h.pos, h.q, ONE).multiply(h.hold); m5.copy(kb.root.parent.matrixWorld).invert().multiply(m4).decompose(kb.root.position, kb.root.quaternion, scl); kb.root.updateMatrixWorld(true); if (kb.root.getWorldPosition(a).distanceTo(kbAt) > .008) for (const o of hands) kb.lift(o.i); h.line.visible = h.dot.visible = false; kb.lift(h.i); continue; }
      if (close && kb.touch(h.i, h.tip)) buzz(h, .8, 22);
      pc.screen.worldToLocal(a.copy(h.tip)); const on = Math.abs(a.x) < .32 && Math.abs(a.y) < .24, px = [(a.x / .64 + .5) * 640, (.5 - a.y / .48) * 480];
      if (on && !h.poke && a.z < .02 && a.z > -.06 && h.ahead) { h.poke = true; os.down(...px); buzz(h); } else if (h.poke && (a.z > .035 || !on)) { h.poke = false; os.up(...(on ? px : [-9, -9])); } else if (h.poke) os.move(...px); if (a.z > .035) h.ahead = true; else if (!on) h.ahead = false;
      const t = close && !kb.near(h.tip, .05) && !(on && a.z < .1) ? target(h) : null; h.line.visible = h.dot.visible = !!t; if (t) { h.dot.position.copy(t.point); h.line.position.copy(h.pos); h.line.quaternion.copy(h.q); h.line.scale.set(1, 1, t.distance); if (t.object === pc.screen) os.move(t.uv.x * 640, (1 - t.uv.y) * 480); }
    }
  }
  // the monkey's body follows your head and hands, which is also what other players see
  const fwd = v();
  function body(dt) {
    const yaw = e.y + rig.rotation.y + Math.PI, d = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)); P.yaw += d * (1 - Math.exp(-dt * (Math.abs(d) > .5 ? 10 : 3))); fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    const r = monkey.root, B = monkey.bones, rest = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)); r.position.copy(P.pos).addScaledVector(fwd, -.09); r.position.y += Math.max(.02, S.eye - EYE + .1); r.rotation.set(0, P.yaw, 0); B.hips.rotation.set(0, 0, 0); B.chest.rotation.set(0, 0, 0); B.head.rotation.set(-e.x, clamp(rest, -1.2, 1.2), -e.z); B.head.scale.setScalar(.001); monkey.lid = -.08; r.updateMatrixWorld(true);
    monkey.arms.forEach((m, i) => { const h = hands.find(h => h.live && h.side === (i ? 'right' : 'left')); if (h) { m.elbow = -1.1; if (h.grip) m.target.copy(h.grip).addScaledVector(h.dir, -.05); else m.target.copy(h.tip).addScaledVector(h.dir, -.17); m.dir.copy(h.dir); m.nor.copy(h.right).multiplyScalar(i ? -1 : 1); m.curl = h.hold ? 1 : h.grip ? 0 : .3; } else { m.target.copy(m.rest); r.localToWorld(m.target); m.dir.copy(m.along).applyQuaternion(r.quaternion); m.nor.copy(m.palm).applyQuaternion(r.quaternion); m.curl = .2; } });
    monkey.solve(dt); monkey.face(dt);
  }
  return { S, rig, hands, start, update };
}
