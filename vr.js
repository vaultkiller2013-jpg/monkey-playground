// VR mode. You are the monkey. Your hands are the only way to move: they grip what they push on, so pushing drags you
// along and a quick push throws you. A hand that only brushes past something slides along it. Your fingers bend with your own, and the pointer fingertip presses things on the
// computer. The right thumbstick only turns you. Mayday is the exception: he is far too tall for that. The left thumbstick walks him, and his long arms follow yours.
import * as T from 'three';
import { createNear } from './fast.js';
import { bound, pushOut, between } from './world.js';
import { swimVR } from './water.js';
import { LITE } from './device.js';
import { SEAT } from './tractor.js';
import { PANEL } from './film.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp } = T.MathUtils, UP = v(0, 1, 0), ONE = v(1, 1, 1);
const SCALE = 1, BASE = .035; // human reach to monkey reach, hand thickness. S.k makes both bigger while you are a giant
// The torso touches nothing. Only a small bubble around the head stops you, so you sink until your hands hold you up.
const BUBBLE = .12, FLOOR = [.18, .4], TALLER = [.38, .8], SINK = .32; // head size, how near the ground the eyes rest, how near they rest as a monster whose body is yours, and how far the computer is lowered to match
const MAYDAY = { eyes: [1.0, 1.95], me: 1.95 / 1.6, step: .4, girth: .17, crown: .27, reach: 1.55 }; // walking as Mayday, for a size of 1: how low you can crouch and how high his eyes are, how much bigger than you he is, how high he steps, how thick he is, how far his horns reach above his eyes, and how much longer his arms are
const DRAG = 9; // how quickly the ground stops you when you are resting on it
const GRAVITY = 9.8 * SCALE, LAUNCH = { min: .4, boost: 1.25, max: 6.5, window: .1 }; // how fast a push must be to throw you, how hard, and over how many seconds it is measured

// When a touching hand slides instead of gripping. On the ground only a hand swinging forward slides, a planted one stops you. Speeds are in meters a second.
const HOLD = .045; // how far a holding hand may drift off a surface before it lets go
const SLIDE = { fast: .9, side: 1.2, spare: .35, press: .3, free: .5, deep: .15, rub: 4 }; // slowest travel that slides on the ground and along sides, how far a push may lag behind it, a deliberate push into a wall, how fast a hand must pull away to let go at once, how deep a hand may be when it first grips, and how quickly sliding hands slow you

export function createVR({ renderer, scene, cam, world, ground, floorAt, P, monkey, pc, os, kb, radio, mods, vent, shop, hammers, bans, banmenu, roster, punch, nova, slash, pistol, prop, domain, powers, plush, cine, beast, ride, onMic, onStart, onEnd }) {
  const LOW = [...FLOOR]; // changes slowly when you become a monster or stop being it
  const rig = new T.Group(); scene.add(rig); rig.add(cam);
  const S = { on: false, head: v(0, LOW[1], 0), eye: LOW[1], pace: v(), held: false, slid: false, lean: .1, reach: 1, k: 1, fresh: true,  turned: false, trail: [], safe: v() };
  const last = v(), local = v(), quat = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), a = v(), b = v(), m4 = new T.Matrix4(), m5 = new T.Matrix4(), scl = v();
  const hands = [0, 1].map(i => {
    const aim = renderer.xr.getController(i), joints = renderer.xr.getHand(i); rig.add(aim, joints);
    const dot = new T.Mesh(new T.SphereGeometry(.0105, 14, 10), new T.MeshBasicMaterial({ color: 0xffd21f, fog: false, toneMapped: false })); dot.visible = false; dot.frustumCulled = false; scene.add(dot); // marks the fingertip that presses
    const h = { i, aim, joints, dot, side: '', src: null, pos: v(), wrist: v(), dir: v(0, 0, -1), nor: v(), face: v(), q: new T.Quaternion(), tip: v(), realTip: null, curls: [0, 0, 0, 0], grip: null, touch: null, vel: v(), was: null, hold: null, poke: false, live: false };
    aim.addEventListener('connected', ev => { h.src = ev.data; h.side = ev.data.handedness; }); aim.addEventListener('disconnected', () => { drop(h); h.src = null; h.live = h.pinch = h.ahead = false; h.grip = h.touch = h.was = null; h.dot.visible = false; kb.lift(h.i); if (h.poke) { h.poke = false; os.up(-9, -9); } }); // the headset takes the hands away whenever its own menu opens, or when you switch between controllers and bare hands. Not live from this moment on: a hand without a source must never be asked for its buttons
    const hold = () => { if (h.live && (kb.near(h.pos, .1) || kb.near(h.tip, .05))) grab(h); };
    aim.addEventListener('squeezestart', hold); aim.addEventListener('squeezeend', () => drop(h)); // controllers: the grip button
    aim.addEventListener('selectstart', () => { if (h.src?.hand && a.copy(h.tip).distanceTo(kb.handle.getWorldPosition(b)) < .24 && kb.near(h.tip, .04)) grab(h); }); aim.addEventListener('selectstart', () => { h.pinch = true; }); aim.addEventListener('selectend', () => { h.pinch = false; if (h.src?.hand) drop(h); }); // bare hands: pinch the yellow bar
    return h;
  });
  const buzz = (h, k = .5, ms = 18) => { try { h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms)?.catch?.(() => {}); } catch { /* no rumble */ } };
  function grab(h) { for (const o of hands) if (o !== h) o.hold = null; h.hold = m4.compose(h.pos, h.q, ONE).invert().clone().multiply(kb.root.matrixWorld); buzz(h, .7, 35); }
  function drop(h) { if (!h.hold) return; h.hold = null; buzz(h, .3, 20); kb.root.getWorldPosition(a); if (a.distanceTo(pc.centre) > 2.2 || a.y < ground(a.x, a.z) + .08) kb.home(); } // never lose the keyboard

  // Where a hand touches something solid. The computer is left out, so that typing never shoves you around, but the ground always counts.
  // A hand already holding on keeps its hold a little further out, so that a shaky hand does not lose its grip.
  const face = v(), solid = createNear(world.boxes.filter(b => !b.pc && !b.touch)), blocks = createNear(world.boxes.filter(b => !b.plate)); // face: which way the touched surface looks
  function surface(p, out, held, own) {
    const PALM = BASE * S.k, CLING = HOLD * S.k; // a giant's hands are thicker
    if (own && p.x > own.x0 - .06 && p.x < own.x1 + .06 && p.z > own.z0 - .06 && p.z < own.z1 + .06 && p.y < own.y1 + PALM + (held ? CLING : 0)) { out.copy(p); out.y = Math.max(p.y, own.y1 + PALM); face.set(0, 1, 0); return true; } // the platform under this hand holds it even when it is above your head, so you can climb
    let hit = false; out.copy(p); const g = ground(p.x, p.z) + PALM; if (out.y < g + (held ? CLING / 3 : 0)) { out.y = g; hit = true; face.set(0, 1, 0); }
    for (const c of world.near.posts.at(out.x, out.z, PALM + CLING + .5)) { const dx = out.x - c.x, dz = out.z - c.z, d = Math.sqrt(dx * dx + dz * dz) || .001, R = c.r + PALM, slack = held && c.top + PALM - out.y > R - d ? CLING : 0; if (d >= R + slack || out.y >= c.top + PALM) continue; hit = true; if (c.top + PALM - out.y < R - d) { out.y = c.top + PALM; face.set(0, 1, 0); } else if (face.set(dx / d, 0, dz / d), d < R) { out.x = c.x + dx / d * R; out.z = c.z + dz / d * R; } }
    // walls, ceiling and furniture: a hand stops at the first face between it and the head, so it can never reach through
    const reach = held ? PALM + CLING : PALM, w = between(solid.along(S.head, out, reach), S.head, out, reach); if (w) { hit = true; const at = w.face - w.side * (reach - PALM); if ((out[w.axis] - at) * w.side < 0) out[w.axis] = at; face.set(0, 0, 0)[w.axis] = w.side; }
    if (world.shapes.touch(S.head, out, PALM, held ? CLING : 0, face)) hit = true; // branches, ramps and bridges
    return hit;
  }
  function lower(by) { pc.setLow(by > 0); pc.root.position.y -= by; pc.root.updateMatrixWorld(true); pc.centre.y -= by; for (const b of world.boxes) if (b.pc) { b.y0 -= by; b.y1 -= by; } }
  // The Meta button opens the headset's own menu over the game: the session goes on, but without your hands ('visible-blurred'), or without any pictures ('hidden')
  const away = () => { const s = S.on && renderer.xr.getSession(); return !!s && !!s.visibilityState && s.visibilityState !== 'visible'; };
  // After a break, or when you hold the Meta button to face forward again, the headset may count from another spot. That must not move the monkey, so from here on it counts from where your head is now
  function rebase(turned) { if (turned !== undefined && !S.fresh) { rig.rotation.y += turned - e.y; } last.copy(local); S.sat = null; S.drove = 0; S.trail.length = 0; S.held = S.slid = false; P.vel.set(0, 0, 0); for (const h of hands) { h.grip = h.touch = h.was = null; h.vel.set(0, 0, 0); } }
  let starting = null; const start = () => starting ??= begin().finally(() => { starting = null; }); // pressing the button twice asks once
  async function begin() {
    if (S.on) return;
    renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(LITE ? .8 : .9);
    let s; try {
      s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] }); let over = false; s.addEventListener('end', () => { over = true; });
      await renderer.xr.setSession(s); if (over) throw new DOMException('VR was closed while it started', 'AbortError'); s.addEventListener('end', () => { if (S.on) end(); }); /* after three.js has cleaned up */ onStart(); lower(SINK); S.reset = false; S.seen = 0; renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { S.reset = true; }); if (s.supportedFrameRates?.includes(72)) s.updateTargetFrameRate?.(72)?.catch(() => {}); /* a steady 72 looks far better than a 90 that keeps missing */ renderer.xr.setFoveation(1); S.on = S.fresh = mods.S.vr = true; S.eye = LOW[1]; S.trail.length = 0; rig.scale.setScalar(SCALE);
    } catch (err) { await s?.end().catch(() => {}); renderer.xr.enabled = false; throw err; } // never leave a session open that the game does not draw
  }
  function end() { S.on = false; cine.S.carry = cine.small.visible = mods.S.vr = mods.S.carry = mods.small.visible = banmenu.S.carry = banmenu.small.visible = roster.S.carry = roster.small.visible = false; S.reach = 1; for (const h of hands) { h.plat = h.pinch = false; mods.clear(h.i); } lower(-SINK); renderer.xr.enabled = false; for (const m of monkey.arms) { m.elbow = undefined; m.curls = null; m.stretch = false; } for (const h of hands) { drop(h); h.grip = h.touch = h.was = null; h.dot.visible = false; } rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.setScalar(1); S.k = 1; S.sat = null; cam.scale.setScalar(1); monkey.bones.head.scale.setScalar(1); onEnd(); }
  const seat = () => { S.head.copy(P.pos); S.head.y += S.eye; rig.position.copy(S.head).sub(a.copy(local).multiplyScalar(SCALE * S.k).applyQuaternion(rig.quaternion)); rig.updateMatrixWorld(true); };
  function spin(by) { rig.rotation.y += by; seat(); }
  function collide() {
    bound(P.pos); { // the head never passes through a wall, however fast it moves
      const eye = S.eye, to = v(P.pos.x, P.pos.y + eye, P.pos.z), n = S.fresh ? 1 : Math.min(40, Math.max(1, Math.ceil(to.distanceTo(S.safe) / .1))), step = S.fresh ? to.clone() : S.safe.clone(), d = to.clone().sub(step).divideScalar(n); if (S.fresh) d.set(0, 0, 0);
      for (let i = 0; i < n; i++) { step.add(d); pushOut(blocks.at(step.x, step.z, BUBBLE * S.k), step, BUBBLE * S.k, P.vel); world.shapes.push(step, BUBBLE * S.k, P.vel); } S.safe.copy(step); P.pos.set(step.x, step.y - eye, step.z);
    }
    if (S.tall) { // his body does not go through furniture either
      const k = beast.big, r = MAYDAY.girth * k; for (let h = MAYDAY.step * k + r; h < S.eye - r; h += r * 1.5) { a.set(P.pos.x, P.pos.y + h, P.pos.z); b.copy(a); pushOut(blocks.at(b.x, b.z, r), b, r, P.vel); world.shapes.push(b, r, P.vel); if (Math.abs(b.y - a.y) > .8 * a.distanceTo(b)) continue; P.pos.x = b.x; P.pos.z = b.z; } S.safe.x = P.pos.x; S.safe.z = P.pos.z;
    }
    const chin = S.tall ? P.pos.y + MAYDAY.step * beast.big + .13 : P.pos.y + S.eye - BUBBLE * S.k;
    for (const c of world.near.posts.at(P.pos.x, P.pos.z, .5 + (S.tall ? MAYDAY.girth * beast.big : BUBBLE * S.k))) { const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.sqrt(dx * dx + dz * dz) || .001, R = c.r + (S.tall ? MAYDAY.girth * beast.big : BUBBLE * S.k); if (d < R && chin < c.top - .02) { P.pos.x = c.x + dx / d * R; P.pos.z = c.z + dz / d * R; const n = (P.vel.x * dx + P.vel.z * dz) / d; if (n < 0) { P.vel.x -= n * dx / d; P.vel.z -= n * dz / d; } } }
    const f = floorAt(P.pos.x, P.pos.z, chin - .13), gap = f - P.pos.y; if (gap < 0) return false;
    P.pos.y = gap > .12 * S.k ? Math.max(P.pos.y + .04 * S.k, ground(P.pos.x, P.pos.z) - .1 * S.k) : f; /* but a hard landing never puts your eyes under the ground */ if (P.vel.y < 0) P.vel.y = 0; return true; // rise gently onto a stump instead of popping up
  }
  // In the truck, or in his claws: you do not go anywhere by yourself, but you can look and lean around. still: you stay turned as you are
  const from = v(); function sit(q, dt) {
    if (S.sat !== q || S.moved !== q.n) { S.sat = q; S.moved = q.n; from.copy(local); S.perch = q.still ? S.eye : .62; if (!q.still) { P.yaw = q.yaw; rig.rotation.set(0, q.yaw + Math.PI - e.y, 0); } }
    S.k = 1; rig.scale.setScalar(SCALE); S.tall = false; S.fresh = false; last.copy(local); P.pos.copy(q.pos); P.vel.set(0, 0, 0); P.mode = 'ground'; S.held = S.slid = false; S.trail.length = 0; S.head.copy(q.pos); S.head.y += S.perch; S.head.add(a.copy(local).sub(from).multiplyScalar(S.k).applyQuaternion(rig.quaternion)); S.safe.copy(S.head); mods.small.visible = roster.small.visible = false;
    rig.position.copy(S.head).sub(a.copy(local).multiplyScalar(S.k).applyQuaternion(rig.quaternion)); rig.updateMatrixWorld(true); for (const h of hands) { h.grip = h.touch = h.was = null; h.dot.visible = false; h.pulled = !!h.pinch; } readHands(); body(dt);
  }
  // On the tractor: the left thumbstick drives and steers, the right one turns you and it together, and A is the horn. With wings, the right one also goes up and down. You sit still on it, and can look and lean around
  let wayWas = 0, high = 0; const lean = v(), satAt = v(); function driving(dt) {
    const t = ride.tractor, T0 = t.S; if (S.drove !== T0.n) { S.drove = T0.n; from.copy(local); wayWas = T0.yaw; high = P.pos.y; rig.rotation.set(0, T0.yaw + Math.PI - e.y, 0); }
    const side = stick('right', 0), dead = n => Math.abs(n) < .15 ? 0 : (n - Math.sign(n) * .15) / .85, horn = !!hands.find(h => h.live && h.side === 'right' && !h.src.hand)?.src.gamepad?.buttons[4]?.pressed; if (Math.abs(side) > .7) { if (!S.turned) T0.yaw -= Math.sign(side) * Math.PI / 6; S.turned = true; } else if (Math.abs(side) < .4) S.turned = false;
    t.drive(dt, -dead(stick('left', 1)), dead(stick('left', 0)), horn && !S.jumpDown, (T0.wings || T0.jet) && Math.abs(side) < .5 ? -dead(stick('right', 1)) : 0); S.jumpDown = horn; rig.rotation.y += T0.yaw - wayWas; wayWas = T0.yaw; high += (P.pos.y - high) * (1 - Math.exp(-dt * 12)); if (Math.abs(high - P.pos.y) > .4) high = P.pos.y;
    S.k = 1; rig.scale.setScalar(SCALE); S.tall = S.held = S.slid = false; S.trail.length = 0; lean.copy(local).sub(from).applyQuaternion(rig.quaternion).clampLength(0, .4); S.head.set(P.pos.x + Math.sin(T0.yaw) * SEAT.z, high + SEAT.y + .7, P.pos.z + Math.cos(T0.yaw) * SEAT.z).add(lean); S.safe.copy(S.head); satAt.copy(S.head);
    rig.position.copy(S.head).sub(a.copy(local).multiplyScalar(SCALE).applyQuaternion(rig.quaternion)); rig.updateMatrixWorld(true); for (const h of hands) { h.grip = h.touch = h.was = null; } readHands(); punching(); body(dt); use();
  }
  const joint = (h, n) => { const j = h.joints.joints?.[n]; return j?.visible ? j : null; }, place = (j, out) => out.setFromMatrixPosition(m4.multiplyMatrices(rig.matrixWorld, j.matrix));
  const FINGERS = [['pinky-finger', 'ring-finger'], ['middle-finger'], ['index-finger']], j1 = v(), j2 = v();
  const bent = (h, names, open, shut) => { const p = names.map(n => joint(h, n)); if (p.some(q => !q)) return 0; j1.setFromMatrixPosition(p[1].matrix).sub(j2.setFromMatrixPosition(p[0].matrix)); const u = j1.clone(); j1.setFromMatrixPosition(p[3].matrix).sub(j2.setFromMatrixPosition(p[2].matrix)); return clamp((u.angleTo(j1) - open) / (shut - open), 0, 1); };
  function readHands() {
    for (const h of hands) {
      h.live = !!h.src && h.aim.visible; const wrist = h.src?.hand && joint(h, 'wrist'); if (h.src?.hand) h.live = !!wrist; if (!h.live) { h.grip = h.touch = h.was = null; h.dot.visible = false; kb.lift(h.i); continue; }
      const left = h.side === 'left' ? 1 : -1; m4.multiplyMatrices(rig.matrixWorld, (wrist || h.aim).matrix).decompose(h.pos, h.q, scl); h.dir.set(0, 0, -1).applyQuaternion(h.q);
      if (wrist) { // bare hands: every finger follows the real one
        h.wrist.copy(h.pos); h.nor.set(0, -1, 0).applyQuaternion(h.q); const palm = joint(h, 'middle-finger-phalanx-proximal'), tip = joint(h, 'index-finger-tip'); if (palm) place(palm, h.pos); h.realTip = tip ? place(tip, h.realTip ?? v()) : null;
        FINGERS.forEach((f, i) => { let k = 0; for (const n of f) k += bent(h, [n + '-metacarpal', n + '-phalanx-proximal', n + '-phalanx-intermediate', n + '-tip'], .25, 2.6); h.curls[i] = k / f.length; }); h.curls[3] = bent(h, ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], .15, 1.1);
      } else { // controllers: trigger bends the pointer, grip bends the others, resting a thumb on top bends the thumb
        h.wrist.copy(h.pos).addScaledVector(h.dir, -.13 * S.k); h.nor.set(left, 0, 0).applyQuaternion(h.q); h.realTip = null; const g = h.src.gamepad?.buttons ?? [], squeeze = g[1]?.value ?? 0;
        h.curls[0] = Math.max(.12, squeeze); h.curls[1] = Math.max(.08, squeeze); h.curls[2] = Math.max(g[0]?.touched ? .06 : 0, g[0]?.value ?? 0); h.curls[3] = [3, 4, 5].some(i => g[i]?.touched || g[i]?.pressed) ? .9 : 0;
      }
      longer(h);
    }
  }
  // Long arms: hands go further from the head than your real ones, except where you need to press things.
  const longer = h => { if (S.reach < 1.001) return; a.copy(h.pos).sub(S.head).multiplyScalar(S.reach - 1); h.pos.add(a); h.wrist.add(a); h.realTip?.add(a); };
  const at = v(), pressing = () => { at.copy(S.head); if (S.tall) at.y = Math.min(at.y, P.pos.y + .75); return at.distanceTo(pc.centre) < 1.7 || !S.tall && radio.away(at) < 1.4 || mods.near(at) < 1.3 || shop.near(at) < 1.3 || roster.near(at) < 1.3 || mods.S.carry || roster.S.carry || cine.near(at) || cine.S.carry; };
  const stick = (side, i) => { const h = hands.find(h => h.live && h.side === side && !h.src.hand), g = h?.src.gamepad; return g ? (g.axes.length > 2 ? g.axes[2 + i] : g.axes[i]) ?? 0 : 0; };
  // Mayday walks: the left thumbstick, or a pinch with bare hands, takes him where you look. Low ceilings and doorways make him duck by himself
  const pace = v(); function stride() {
    pace.set(stick('left', 0), 0, stick('left', 1)); if (hands.some(h => h.live && h.src.hand && h.pinch && !h.hold && !h.baby) && !pressing()) pace.set(0, 0, -1);
    const m = Math.min(1, pace.length()); if (m < .15) return pace.set(0, 0, 0); return pace.setLength((m - .15) / .85).applyAxisAngle(UP, e.y + rig.rotation.y);
  }
  function duck(dt) {
    const k = beast.big; let h = 1e9; for (const d of [0, .3, .62]) h = Math.min(h, beast.roof(P.pos.x + pace.x * d * k, P.pos.z + pace.z * d * k, P.pos.y) - P.pos.y); const to = Math.max(.6, h - MAYDAY.crown * k); if (!(S.cap < 50)) S.cap = to; S.cap += (Math.min(to, S.stand + .3) - S.cap) * (1 - Math.exp(-dt * (to < S.cap ? 16 : 4))); S.eye = Math.min(S.stand, S.cap);
  }
  function walk(dt) {
    const k = beast.big, fast = (beast.pace + 1.3 * (k - 1)) * mods.speed, down = !!hands.find(h => h.live && h.side === 'right' && !h.src.hand)?.src.gamepad?.buttons[4]?.pressed, e = 1 - Math.exp(-dt * 8);
    P.vel.x += (pace.x * fast - P.vel.x) * e; P.vel.z += (pace.z * fast - P.vel.z) * e; if (down && !S.jumpDown && P.mode === 'ground' && !mods.has('fly')) P.vel.y = 4.4 + .8 * (k - 1); S.jumpDown = down;
    P.vel.y -= GRAVITY * mods.gravity * dt; P.pos.addScaledVector(P.vel, dt); P.mode = collide() ? 'ground' : 'air'; S.held = S.slid = false; S.trail.length = 0; seat(); readHands();
    for (const h of hands) { h.grip = null; const was = !!h.touch; if (h.live && !h.hold && surface(h.pos, b, false, null)) { if (!was) buzz(h, .3, 15); h.face.copy(face); h.touch = (h.touch ?? v()).copy(b); } else h.touch = null; }
  }
  // Without arms (rounds.js) there is nothing to push with, so the left thumbstick rolls you along until you have them back
  function roll(dt) {
    stride(); const e = 1 - Math.exp(-dt * 7); P.vel.x += (pace.x * 3.2 - P.vel.x) * e; P.vel.z += (pace.z * 3.2 - P.vel.z) * e; P.vel.y -= GRAVITY * mods.gravity * dt; P.pos.addScaledVector(P.vel, dt); P.mode = collide() ? 'ground' : 'air'; S.held = S.slid = false; S.trail.length = 0; for (const h of hands) h.grip = h.touch = h.was = null; seat(); readHands();
  }
  function flying(dt) { // the fly mod: hold A, or pinch with a bare hand, to go where you look. Hands hold on to nothing meanwhile
    if (!mods.has('fly') || !hands.some(h => h.live && !h.hold && (h.src.hand ? h.pinch && !h.baby && !pressing() : h.side === 'right' && h.src.gamepad?.buttons[4]?.pressed))) return false;
    a.set(0, 0, -1).applyQuaternion(quat).applyQuaternion(rig.quaternion).multiplyScalar(7 * mods.speed); P.vel.lerp(a, 1 - Math.exp(-dt * 5)); P.pos.addScaledVector(P.vel, dt); P.pos.y = Math.min(P.pos.y, 30); collide(); P.mode = 'air'; S.held = S.slid = false; S.trail.length = 0; for (const h of hands) h.grip = h.touch = h.was = null; seat(); readHands(); return true;
  }
  function punching() { // abilities: pull the trigger, or pinch. The punch and the nova go where that hand points
    for (const h of hands) { const down = h.live && !h.hold && !!h.pinch, pull = down && !h.pulled; h.pulled = down; if (pull && ride.tractor.S.jet) { if (ride.tractor.boost()) for (const q of hands) buzz(q, .8, 300); continue; } if (pull && mods.has('undertow')) { if (beast.any && !pressing() && !h.baby) { beast.roar(); buzz(h, .9, 200); } continue; } if (!pull || h.baby || pressing() || hammers.S.kind && h.side === 'right' || h.src.hand && mods.has('fly')) continue; if (prop.ready) { if (prop.use(h.side === 'left')) buzz(h, h.side === 'left' ? .3 : .8, h.side === 'left' ? 160 : 45); continue; } if (mods.has('domain')) { if (!h.hold && domain.fire(P)) for (const q of hands) buzz(q, .6, 250); continue; } if (powers.armed()) { if (!h.hold && powers.fire(P, a.copy(h.dir), true, h.side === 'left' ? 0 : 1, (k, ms) => buzz(h, k, ms))) buzz(h, .7, 120); continue; } if (mods.has('stick')) continue; if (mods.has('pistol')) { if (h.side === 'right' && pistol.ready()) { const from = pistol.muzzle(a) ?? h.pos; if (pistol.fire(pistol.aim(from, h.dir))) buzz(h, .9, 45); } continue; } if (nova.fire(h.side === 'left' ? 0 : 1)) { buzz(h, .5, 90); continue; } if (slash.ready()) { const to = slash.aim(h.pos, h.dir); a.crossVectors(h.dir, h.nor); b.crossVectors(h.dir, UP).normalize(); slash.fire(h.side === 'left' ? 0 : 1, h.pos, to, Math.atan2(a.y / Math.max(.2, Math.hypot(h.dir.x, h.dir.z)), a.dot(b))); buzz(h, .7, 40); continue; } const to = punch.aim(h.pos, h.dir); if (punch.fire(h.side === 'left' ? 0 : 1, h.pos, to, 0)) buzz(h, .9, 45); }
  }
  function platforms() { // squeeze to put a platform under a hand, let go to take it away
    for (const h of hands) { const shut = h.live && !h.hold && !(hammers.S.kind && h.side === 'right') && mods.has('platforms') && !h.tug && !h.baby && plush.S.held?.arm !== (h.side === 'left' ? 0 : 1) && h.curls[0] > (h.plat ? .35 : .65); if (shut === !!h.plat) continue; h.plat = shut; if (shut) { mods.place(h.i, h.pos.x, h.pos.y - BASE * S.k, h.pos.z, .18); buzz(h, .5, 25); } else mods.clear(h.i); }
  }
  const gaze = v(); // the way you look
  const facing = new T.Quaternion();
  function update(dt) {
    const frame = renderer.xr.getFrame?.(), space = renderer.xr.getReferenceSpace(), pose = frame && space && frame.getViewerPose(space); if (!pose || dt <= 0) return; S.n = (S.n || 0) + 1;
    const t = pose.transform, faced = e.y; local.set(t.position.x, t.position.y, t.position.z); quat.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); e.setFromQuaternion(quat);
    if (S.fresh) { S.fresh = S.reset = false; S.seen = 0; last.copy(local); rig.rotation.set(0, P.yaw + Math.PI - e.y, 0); P.vel.set(0, 0, 0); P.mode = 'ground'; }
    { const now = performance.now(), gap = S.seen && now - S.seen > 700; S.seen = now; if (S.reset || gap) rebase(S.reset ? faced : undefined); S.reset = false; }
    if (ride.seat) { sit(ride.seat, dt); return; } S.sat = null;
    // moving your real head moves the monkey; small ups and downs only stretch or crouch
    S.tall = !!beast.walks; if (S.tall) stride(); else pace.set(0, 0, 0); S.still = pace.lengthSq() > .04 ? 0 : (S.still ?? 0) + dt; const kneel = S.tall && S.still > .35 && !mods.S.carry && !roster.S.carry && !cine.S.carry && pressing(); // he goes down on his knees to use the computer
    { const to = S.tall && !kneel ? beast.big * MAYDAY.me : 1; S.k = Math.abs(to - S.k) < .01 ? to : S.k + (to - S.k) * (1 - Math.exp(-dt * 5)); rig.scale.setScalar(SCALE * S.k); }
    S.giant = (S.giant ?? 0) + ((beast.on && !pressing() ? 1 : 0) - (S.giant ?? 0)) * (1 - Math.exp(-dt * 3)); { if (!S.tall) S.stand = S.eye; const k = (S.stand - LOW[0]) / (LOW[1] - LOW[0]), e = S.tall || LOW[1] > .81 ? 1 - Math.exp(-dt * 5) : 1; FLOOR.forEach((n, i) => { LOW[i] += ((S.tall ? kneel ? n : MAYDAY.eyes[i] * beast.big : T.MathUtils.lerp(n, TALLER[i], S.giant)) - LOW[i]) * e; }); S.stand = LOW[0] + clamp(k, 0, 1) * (LOW[1] - LOW[0]); if (!S.tall) S.eye = S.stand; } beast.size = T.MathUtils.lerp(beast.size, beast.on && pressing() ? .5 : 1, 1 - Math.exp(-dt * 8));
    a.copy(local).sub(last).multiplyScalar(SCALE * S.k).applyQuaternion(rig.quaternion); last.copy(local); P.pos.x += a.x; P.pos.z += a.z; if (S.tall) { S.stand = clamp(S.stand + a.y, ...LOW); duck(dt); } else { const want = S.eye + a.y; S.eye = clamp(want, ...LOW); P.pos.y += want - S.eye; S.cap = 1e9; }
    collide(); seat();
    if (away() && !ride.tractor.S.on) { P.vel.set(0, 0, 0); S.held = S.slid = false; S.trail.length = 0; readHands(); body(dt); return; } // the headset's menu is open: you have no hands to hold on with, so you hang where you are until it closes
    { const h = hands.find(h => h.live && h.side === 'left' && !h.src.hand), down = !!h?.src.gamepad?.buttons[3]?.pressed; if (down && !S.micDown) { onMic(); buzz(h, .6, 40); } S.micDown = down; } // clicking the left thumbstick switches your microphone
    { const h = hands.find(h => h.live && h.side === 'left' && !h.src.hand), down = !!h?.src.gamepad?.buttons[5]?.pressed; if (down && !S.menuDown) { const own = bans.isOwner(); if (mods.only) { if (roster.S.carry) { roster.S.carry = false; mods.S.carry = true; } else if (mods.S.carry) mods.S.carry = false; else roster.S.carry = true; } else if (mods.S.carry) { mods.S.carry = false; if (own) banmenu.S.carry = true; else roster.S.carry = true; } else if (banmenu.S.carry) { banmenu.S.carry = false; roster.S.carry = true; } else if (roster.S.carry) roster.S.carry = false; else if (mods.S.taken) mods.S.carry = true; else if (own) banmenu.S.carry = true; else roster.S.carry = true; if (!roster.S.carry) roster.ask(null); cine.S.carry = false; buzz(h, .5, 25); } S.menuDown = down; } // Y on the left controller holds up the mod menu for those who have it, then the owner menu for the owner, then the leaderboard, then nothing. For everyone else it is the leaderboard, and then the monsters
    { const h = hands.find(h => h.live && h.side === 'right' && !h.src.hand), down = !!h?.src.gamepad?.buttons[3]?.pressed; if (down && !S.stickDown && (hammers.S.kind || S.hammered) && !h.hold) { S.hammered = true; hammers.toggle(); buzz(h, .5, 25); } else if (down && !S.stickDown && !h.hold) { cine.S.carry = !cine.S.carry; if (cine.S.carry) mods.S.carry = banmenu.S.carry = roster.S.carry = false; buzz(h, .5, 25); } S.stickDown = down; } // clicking the right thumbstick puts the hammer away and takes it out again. Without a hammer it holds up the camera's remote (film.js)
    { const h = hands.find(h => h.live && h.side === 'right' && !h.src.hand), down = !!h?.src.gamepad?.buttons[5]?.pressed; if (down && !S.shiftDown && (beast.shift() || ride.tractor.wings())) buzz(h, .9, 250); S.shiftDown = down; } // B on the right controller: the shifter shifts, and the owner's tractor gets its wings
    { const h = hands.find(h => h.live && h.side === 'left' && !h.src.hand), down = !!h?.src.gamepad?.buttons[4]?.pressed; if (down && !S.roarDown) { if (beast.any) { beast.roar(); buzz(h, .9, 200); } else if (ride.tractor.toggle()) buzz(h, .7, 60); } S.roarDown = down; } // X on the left controller roars while you are a monster, and otherwise gets on and off the tractor
    if (ride.tractor.S.on) { driving(dt); return; } if (S.drove) { S.drove = 0; if (Math.hypot(satAt.x - P.pos.x, satAt.z - P.pos.z) < 2) { P.pos.x = satAt.x; P.pos.z = satAt.z; } S.safe.set(P.pos.x, P.pos.y + S.eye, P.pos.z); S.trail.length = 0; seat(); } // you step off where you sat
    S.reach += ((pressing() ? 1 : (mods.has('arms') ? 1.9 : 1 + mods.tech('arms')) * (S.tall ? MAYDAY.reach : beast.on ? 2 : 1)) - S.reach) * (1 - Math.exp(-dt * 6));
    let turn = 0; for (const h of hands) { const g = h.src?.gamepad; if (g && !h.src.hand && h.side === 'right') turn = g.axes[2] ?? g.axes[0] ?? 0; }
    if (Math.abs(turn) > .7) { if (!S.turned) spin(-Math.sign(turn) * Math.PI / 6); S.turned = true; } else if (Math.abs(turn) < .4) S.turned = false;
    if (punch.S.down) { // knocked over: you stay where you are and your hands hold nothing, while the others see you go limp (punch.js)
      P.vel.x = P.vel.z = 0; P.vel.y -= GRAVITY * dt; P.pos.addScaledVector(P.vel, dt); collide(); S.held = S.slid = false; S.trail.length = 0; for (const h of hands) { h.grip = h.touch = h.was = null; h.dot.visible = false; } seat(); readHands(); punch.flop(monkey, P, dt); return;
    }
    if (domain.still() || powers.still()) { // frozen (powers.js), or in the cutscene: you stand still, and your head and hands move as you move them (domain.js)
      cine.S.carry = cine.small.visible = mods.S.carry = mods.small.visible = banmenu.S.carry = banmenu.small.visible = roster.S.carry = roster.small.visible = false; P.vel.x = P.vel.z = 0; P.vel.y -= GRAVITY * dt; P.pos.addScaledVector(P.vel, dt); collide(); S.held = S.slid = false; S.trail.length = 0; for (const h of hands) { h.grip = h.touch = h.was = null; h.pulled = true; h.dot.visible = false; } seat(); readHands(); body(dt); return;
    } punching();
    if (flying(dt)) { platforms(); body(dt); use(); return; }
    if (S.tall) { walk(dt); platforms(); body(dt); use(); return; }
    if (beast.armless) { roll(dt); body(dt); use(); return; }
    // fall and glide first
    const from = P.pos.clone(); P.vel.y -= GRAVITY * mods.gravity * dt; P.pos.addScaledVector(P.vel, dt); let down = collide(); if (down) { const k = Math.exp(-dt * DRAG); P.vel.x *= k; P.vel.z *= k; } seat(); readHands();
    platforms(); swimVR(S, P, hands, dt, GRAVITY * mods.gravity, gaze.set(0, 0, -1).applyEuler(e).applyAxisAngle(UP, rig.rotation.y));
    // then the hands: one that touches something stays put, and the body moves instead
    const push = v(), going = (S.held ? S.pace : v().copy(P.vel)).setY(0), flat = v(); let n = 0, holds = 0;
    for (const h of hands) { // how fast each hand moves by itself, apart from the body
      if (!h.live) continue; a.copy(h.pos); rig.worldToLocal(a).sub(local).multiplyScalar(S.k); if (h.was) h.vel.lerp(b.copy(a).sub(h.was).divideScalar(dt).applyQuaternion(rig.quaternion), 1 - Math.exp(-dt * 60)); else h.vel.set(0, 0, 0); h.was = (h.was ?? v()).copy(a);
    }
    const K = S.k, touching = hands.filter(h => {
      if (!h.live || h.hold) { h.grip = h.touch = null; return false; }
      const own = h.plat ? mods.box(h.i) : null; let hit = surface(h.pos, b, h.grip, own); if (hit && h.grip && face.dot(h.vel) > SLIDE.free * K) hit = surface(h.pos, b, null, own); // moving away lets go at once
      if (!hit) { h.grip = h.touch = null; return false; } h.face.copy(face); h.floor = face.y > .5; h.touch = (h.touch ?? v()).copy(b); return true;
    });
    const planted = touching.some(h => h.floor);
    for (const h of touching) {
      const deep = h.touch.distanceTo(h.pos), into = -h.vel.dot(h.face), means = into > SLIDE.press * K || h.vel.y < -SLIDE.press * K && -h.vel.y > 1.5 * Math.hypot(h.vel.x, h.vel.z); // means: pushing off it, or pulling yourself up
      flat.copy(going).addScaledVector(h.face, -going.dot(h.face)); const pace = flat.length(), drive = -h.vel.dot(flat) / (pace || 1), fast = pace > (h.floor ? SLIDE.fast : SLIDE.side) * K, lags = fast && drive < pace - SLIDE.spare * K, against = fast && drive < -SLIDE.press * K; // you are already moving faster than this hand pushes
      const above = h.floor && h.pos.y < ground(h.pos.x, h.pos.z) + BASE * S.k, reach = h.grip || above || deep < SLIDE.deep * K; // a hand that ends up far behind a wall or under a table must not drag you there
      const slide = !reach || (h.floor ? against : !means && (planted || (h.grip ? against : lags)));
      if (slide) { h.grip = null; if (h.floor && reach) { push.y += h.touch.y - h.pos.y; n++; } continue; } // it still holds you up, but never holds you back
      if (!h.grip) { h.grip = h.touch.clone(); buzz(h, .35, 15); } else if (h.grip.distanceTo(h.touch) > .9 * K) h.grip.copy(h.touch);
      push.add(b.copy(h.grip).sub(h.pos)); n++; holds++;
    }
    if (holds && S.slid) { S.trail.length = 0; from.copy(P.pos); } S.held = holds > 0; if (n) S.slid = !holds; if (n) { // a grip after a slide stops you, and only its own push counts from then on
      push.y /= n; if (holds) { push.x /= holds; push.z /= holds; } { const most = .03 * K + dt * (P.vel.length() + Math.max(...touching.map(h => h.vel.length()))), side = Math.hypot(push.x, push.z); if (side > most) { push.x *= most / side; push.z *= most / side; } } push.clampLength(0, .5 * K); a.copy(P.pos); // a hand that catches an edge draws you in over a few frames instead of yanking you
      P.pos.add(push); if (holds) P.vel.set(0, 0, 0); else { const k = Math.exp(-dt * SLIDE.rub); P.vel.set(P.vel.x * k, 0, P.vel.z * k); } down = collide(); const got = P.pos.clone().sub(a); if (got.distanceTo(push) > .02) for (const h of hands) if (h.grip) h.grip.add(got).sub(push);
      // the speed of the push carries on, so the moment your hands leave the ground you fly
      S.trail.push({ d: P.pos.clone().sub(from), dt }); let time = S.trail.reduce((t, s) => t + s.dt, 0); while (S.trail.length > 1 && time - S.trail[0].dt > LAUNCH.window) time -= S.trail.shift().dt;
      const speed = v(); for (const s of S.trail) speed.add(s.d); speed.divideScalar(Math.max(time, .06)); S.pace.copy(speed); S.air = 0; // short jolts are averaged out, only a real push throws you
      if (holds) { if (speed.length() > LAUNCH.min * K) P.vel.copy(speed.multiplyScalar(LAUNCH.boost * mods.speed).clampLength(0, LAUNCH.max * Math.sqrt(K) * mods.speed)); } else if (speed.y > LAUNCH.min) { P.vel.y = speed.y * LAUNCH.boost * mods.speed; P.vel.clampLength(0, LAUNCH.max * mods.speed); } // sliding hands can still shove you up
    } else if ((S.air = (S.air || 0) + dt) > .15) S.trail.length = 0;
    P.mode = down ? 'ground' : 'air'; seat(); readHands(); body(dt); use();
  }
  // the pointer fingertip on the computer: the tip you see is the tip that presses
  const kbAt = v(), face2 = new T.Matrix4();
  function use() {
    const close = S.head.distanceTo(pc.centre) < 2.2, listing = roster.S.carry && hands.find(h => h.live && h.side === 'left'), listed = listing || roster.near(S.head) < 1.6, tuning = radio.away(S.head) < 1.6, carry = mods.S.carry && hands.find(h => h.live && h.side === 'left'), buying = shop.near(S.head) < 1.7, ruling = banmenu.S.carry && hands.find(h => h.live && h.side === 'left'), banning = ruling || banmenu.wall.visible && banmenu.near(S.head) < 1.6, modding = carry || mods.near(S.head) < 1.6, filming = cine.S.carry && hands.find(h => h.live && h.side === 'left'), staging = cine.near(S.head);
    cine.small.visible = !!filming; if (filming) { const n = cine.SMALL * S.k; cine.small.position.copy(filming.pos); cine.small.position.y += (PANEL.h * .5 + .16) * n; cine.small.scale.setScalar(n); cine.small.quaternion.setFromRotationMatrix(face2.lookAt(S.head, cine.small.position, UP)); cine.small.updateMatrixWorld(true); }
    mods.small.visible = !!carry; if (carry) { mods.small.position.copy(carry.pos); mods.small.position.y += mods.size * .5 * S.k; mods.small.scale.setScalar(mods.size * S.k); mods.small.quaternion.setFromRotationMatrix(face2.lookAt(S.head, mods.small.position, UP)); mods.small.updateMatrixWorld(true); } // it floats over your left hand and faces you
    roster.small.visible = !!listing; if (listing) { roster.small.position.copy(listing.pos); roster.small.position.y += .24 * S.k; roster.small.scale.setScalar(roster.SMALL * S.k); roster.small.quaternion.setFromRotationMatrix(face2.lookAt(S.head, roster.small.position, UP)); roster.small.updateMatrixWorld(true); }
    banmenu.small.visible = !!ruling; if (ruling) { banmenu.small.position.copy(ruling.pos); banmenu.small.position.y += .24 * S.k; banmenu.small.scale.setScalar(banmenu.SMALL * S.k); banmenu.small.quaternion.setFromRotationMatrix(face2.lookAt(S.head, banmenu.small.position, UP)); banmenu.small.updateMatrixWorld(true); }
    for (const h of hands) if (h.live && h.hold) { m4.compose(h.pos, h.q, ONE).multiply(h.hold); m5.copy(kb.root.parent.matrixWorld).invert().multiply(m4).decompose(kb.root.position, kb.root.quaternion, scl); kb.root.updateMatrixWorld(true); }
    const shove = kb.root.getWorldPosition(a).distanceTo(kbAt) > .008; kbAt.copy(a); if (shove) for (const h of hands) kb.lift(h.i); // a moving keyboard must not type by bumping into a finger
    let over = null; for (const h of hands) {
      if (!h.live) continue; h.dot.visible = (close || tuning || buying || banning && h !== ruling || modding && h !== carry || listed && h !== listing || filming && h !== filming || staging) && !h.hold; h.dot.scale.setScalar(S.k); h.dot.position.copy(h.tip).addScaledVector(h.dir, .003 * S.k); if (h.hold) { kb.lift(h.i); continue; }
      if (close && kb.touch(h.i, h.tip) || tuning && radio.touch(h.i, h.tip) || buying && shop.touch(h.i, h.tip) || banning && banmenu.touch(h.i, h.tip, h === ruling) || modding && mods.touch(h.i, h.tip, h === carry) || listed && roster.touch(h.i, h.tip, h === listing) || cine.touch(h.i, h.tip, h === filming)) buzz(h, .8, 22);
      pc.screen.worldToLocal(a.copy(h.tip)); const on = Math.abs(a.x) < .32 && Math.abs(a.y) < .24, px = [(a.x / .64 + .5) * 640, (.5 - a.y / .48) * 480]; if (on && a.z < .15 && a.z > -.1) over = px;
      if (on && !h.poke && a.z < .02 && a.z > -.12 && h.ahead) { h.poke = true; h.ahead = false; os.down(...px); buzz(h, .8, 22); } else if (h.poke && (a.z > .032 || !on)) { h.poke = false; os.up(...(on ? px : [-9, -9])); } else if (h.poke) os.move(...px); if (a.z > .032) h.ahead = true; else if (!on) h.ahead = false;
    }
    if (close) os.move(...(over ?? [-9, -9])); // light up the button under your finger
  }
  // the monkey's body follows your head and hands, which is also what other players see
  const fwd = v();
  function body(dt) {
    const yaw = e.y + rig.rotation.y + Math.PI, d = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)); P.yaw += d * (1 - Math.exp(-dt * (Math.abs(d) > .5 ? 10 : 3))); fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    const r = monkey.root, B = monkey.bones, rest = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)), high = S.head.y - floorAt(S.head.x, S.head.z, S.head.y - BUBBLE);
    S.lean += (clamp(Math.acos(clamp((high / S.k - .02) / .74, 0, 1)), .08, 1.25) - S.lean) * (1 - Math.exp(-dt * 10)); // low to the ground the body tips onto all fours
    r.rotation.set(0, P.yaw, 0); r.position.copy(S.head); B.hips.rotation.set(S.lean, 0, 0); B.chest.rotation.set(0, 0, 0); B.head.rotation.set(-e.x - S.lean, clamp(rest, -1.2, 1.2), -e.z); B.head.scale.setScalar(.001); monkey.lid = -.08; r.updateMatrixWorld(true);
    B.head.getWorldPosition(a).sub(S.head); r.position.sub(a).addScaledVector(fwd, -.13); r.position.y -= .722 - monkey.restPos.head.y; r.updateMatrixWorld(true); // hang the body from the eyes
    const mine = i => hands.find(h => h.live && h.side === (i ? 'right' : 'left'));
    // a touching hand lies flat, so its fingers never go through
    monkey.arms.forEach((m, i) => { const h = mine(i); m.curls ??= [0, 0, 0, 0]; m.stretch = true; m.elbow = -1.1; if (h) { m.target.copy(h.wrist); m.dir.copy(h.dir); m.nor.copy(h.nor); if (h.touch) { const at = h.grip ?? h.touch; m.target.add(at).sub(h.pos); const into = m.dir.dot(h.face); if (into < 0) { m.dir.addScaledVector(h.face, -into * .97); if (m.dir.length() < .25) m.dir.copy(Math.abs(h.face.y) > .9 ? fwd : UP); m.dir.normalize(); m.nor.copy(h.face).negate(); m.target.copy(at).addScaledVector(m.dir, -.13 * S.k); } } m.curls = h.curls; } else { m.target.copy(m.rest); r.localToWorld(m.target); m.dir.copy(m.along).applyQuaternion(r.quaternion); m.nor.copy(m.palm).applyQuaternion(r.quaternion); m.curls = [.2, .2, .2, .2]; } punch.reach(i, m); });
    monkey.solve(dt); let again = false; monkey.arms.forEach((m, i) => { const h = mine(i); if (h?.realTip && !h.touch && punch.S.fist?.arm !== i) { m.target.add(h.realTip).sub(beast.tip(i, m, monkey.pointer(i, a))); again = true; } }); if (again) monkey.solve(0); // line the pointer up with your real fingertip
    monkey.arms.forEach((m, i) => { const h = mine(i); if (h) { monkey.pointer(i, h.tip); beast.tip(i, m, h.tip); } }); monkey.face(dt);
  }
  // for the hammer: whether the right hand means it, and a rumble when it lands
  const right = () => hands.find(h => h.live && h.side === 'right');
  return { S, rig, hands, start, update, get away() { return away(); }, get starting() { return !!starting; }, get turn() { return facing.copy(rig.quaternion).multiply(quat); }, get busy() { return mods.S.carry || banmenu.S.carry || roster.S.carry || cine.S.carry; }, feel(arm) { const h = hands.find(h => h.live && h.side === (arm ? 'right' : 'left')); if (h) buzz(h, 1, 70); }, hammer: { get armed() { const h = right(); return !!h && !h.hold && !!h.pinch; }, buzz() { const h = right(); if (h) buzz(h, 1, 80); } }, stick: { get busy() { const h = right(); return !h || !!h.hold || pressing(); }, buzz() { const h = right(); if (h) buzz(h, 1, 110); } } };
}
