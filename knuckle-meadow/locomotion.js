// Arm-only locomotion. A hand that touches something sticks to it; moving that hand moves the body the
// opposite way; letting go keeps the speed you built up. VR, mouse and touch all drive this same solver.
import * as THREE from 'three';
import { sdf, normal, material, ray, floorAt, focus, height, RIM } from './world.js?v=10';

const V = () => new THREE.Vector3(), { min, max, hypot, sin, PI, ceil } = Math;
const HAND = .07, MAX_SPEED = 9.5, LAUNCH = 1.12, GRAVITY = 9.8, REST = .92, STAND = -(REST - HAND);
const LOW = .26;     // only the hands are solid: head and body pass through everything, but you can't sink under the floor
const t1 = V(), t2 = V(), t3 = V(), nrm = V(), want = V(), corr = V();

export class Mover {
  constructor() {
    this.head = V(); this.vel = V(); this.yaw = 0; this.grounded = false; this.hist = []; this.onTouch = () => {}; this.onGrab = () => false; this.onRelease = () => {};
    this.hands = [-1, 1].map(s => ({ s, off: V().set(s * .36, STAND, -.25), prev: V(), p: V(), n: V().set(0, 1, 0), touch: false, active: false, grip: false, mode: 'idle', t: 0, held: false, goal: V(), go: V(), push: V(), dist: 0 }));
    this.phase = 0; this.move = V(); this.run = false; this.look = V().set(0, 0, -1); this.emote = 0;
  }
  spawn(x, z) { this.head.set(x, height(x, z) + REST, z); this.vel.set(0, 0, 0); this.hist.length = 0; for (const h of this.hands) { h.mode = 'idle'; h.touch = false; h.p.copy(this.head).add(h.off); } }

  /** One frame. vr: null, or {delta: head movement this frame, off: [left, right] hand offsets from the head}. */
  update(dt, vr) {
    dt = min(dt, .05);
    focus(this.head, 7);
    const n = max(1, ceil(dt * 90)), h = dt / n;
    if (vr) this.hands.forEach((a, k) => {                 // a hand that was busy (holding, drawing) stays passive until it is clear of every surface, so letting go never flings you
      if (a.tether || a.ghost) a.quiet = true; else if (a.quiet) { t1.copy(this.head).add(vr.off[k]); if (sdf(t1.x, t1.y, t1.z) > HAND + .01) { a.quiet = false; a.p.copy(t1); } }
      a.prev.copy(a.off); a.active = !a.quiet && !(a.gone > 1); a.grip = false; a.mode = 'vr';
    });
    this.stand = !vr; this.work = vr && vr.work ? max(.45, min(REST, vr.tall)) + (vr.lift || 0) : 0;   // near the dummy, the table and the computer you stand at your real height, so both hands are free
    for (let i = 1; i <= n; i++) {
      if (vr) { this.hands.forEach((a, k) => a.off.copy(a.prev).lerp(vr.off[k], i / n).clampLength(0, 1.5)); this.head.addScaledVector(vr.delta, 1 / n); }
      else this.drive(h);
      this.solve(h);
    }
  }

  /* ----- the physics ----- */
  solve(h) {
    const start = t3.copy(this.head); corr.set(0, 0, 0); let touching = 0;
    for (const a of this.hands) {
      want.copy(this.head).add(a.off); const was = a.touch; a.touch = false;
      if (!a.active || a.gone > 1) { a.touch = false; a.p.copy(want); continue; }
      if (was && a.grip) { a.touch = true; }
      else {
        // The small downward bias lets a resting hand keep its hold on the ground.
        t1.subVectors(want, a.p); t1.y -= 2 * GRAVITY * h * h;
        const d = t1.length(), n = max(1, ceil(d / .035)); t2.copy(a.p);
        for (let i = 1; i <= n; i++) {
          t2.copy(a.p).addScaledVector(t1, i / n); const q = sdf(t2.x, t2.y, t2.z);
          if (q < HAND - .001) {
            a.touch = true;
            if (!was) { normal(t2, a.n); a.p.copy(t2).addScaledVector(a.n, HAND - q); this.onTouch(a, material(a.p), d / h); this.hist.length = 0; }
            break;
          }
        }
        if (!a.touch) a.p.copy(want);
      }
      if (a.touch) { touching++; corr.add(a.p).sub(want); }
    }
    if (touching) {
      if (touching === 2) corr.multiplyScalar(.5);
      this.head.add(corr.clampLength(0, .16));
    } else {
      this.vel.y -= GRAVITY * h; this.head.addScaledVector(this.vel, h);
    }
    this.collide(h, touching);
    const r = hypot(this.head.x, this.head.z); if (r > RIM) { this.head.x *= RIM / r; this.head.z *= RIM / r; }
    for (const a of this.hands) {
      want.copy(this.head).add(a.off);
      if (!a.touch) a.p.copy(want); else if (want.distanceTo(a.p) > .75) { a.touch = false; a.p.copy(want); if (a.grip) a.mode = 'idle'; }
    }
    if (touching) {                                       // remember recent speed so that letting go launches you
      this.hist.push(t1.subVectors(this.head, start).divideScalar(h).clone()); if (this.hist.length > 7) this.hist.shift();
      this.vel.set(0, 0, 0); for (const v of this.hist) this.vel.add(v); this.vel.multiplyScalar(LAUNCH / this.hist.length);
      if (this.vel.length() < .4) this.vel.set(0, 0, 0); this.vel.clampLength(0, MAX_SPEED);
    }
    this.touching = touching;
  }
  collide(h, touching) {
    this.grounded = false;
    let floor = height(this.head.x, this.head.z); const under = this.under(); if (under !== null) floor = max(floor, under);
    this.clear = this.head.y - floor;
    if (this.clear < LOW) { this.head.y = floor + LOW; if (this.vel.y < 0) this.vel.y = 0; this.grounded = true; }
    // With a mouse, keys or a phone nobody holds your arms out for you, so resting hands keep you up. In VR only your real hands do.
    if (this.stand || this.work) {
      const REST = this.work || .92; let top = this.work ? height(this.head.x, this.head.z) : -99; if (!this.work) for (const a of this.hands) { if (a.gone > 1) continue; this.local(a.s * .36, 0, -.2, t1); const x = this.head.x + t1.x, z = this.head.z + t1.z, y = this.head.y - .25; top = max(top, sdf(x, y, z) < .03 ? height(x, z) : floorAt(x, y, z)); } if (top < -98) top = floor;
      const sink = top + REST - this.head.y; if (sink > -.004) {
        this.grounded = true; if (!touching) { if (this.vel.y < 0) this.vel.y = 0; this.head.y += this.air && sink < .35 ? sink : min(sink, 2.8 * h); } if (sink < .01) this.air = false;
      } else this.air = true;
    }
    if (this.grounded && !touching) { const f = Math.exp(-5.5 * h); this.vel.x *= f; this.vel.z *= f; }
  }

  /** Top of something you are right above (a deck, a log, a stump). Nothing counts once you are inside it or beside it. */
  under() { const { x, y, z } = this.head; let d = sdf(x, y, z); if (d < .03 || d > LOW + .02) return null; let q = y; for (let i = 0; i < 20; i++) { if (d < .006) { normal(t1.set(x, q, z), nrm); return nrm.y > .75 ? q : null; } q -= max(.01, d * .92); if (q < y - LOW - .02) return null; d = sdf(x, q, z); } return null; }

  /* ----- mouse, keyboard and touch: pose the arms, then let the physics above do the moving ----- */
  shoulder(a, out) { return out.set(a.s * .3 * Math.cos(this.yaw), -.27, -a.s * .3 * Math.sin(this.yaw)); }
  local(x, y, z, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c + z * s, y, -x * s + z * c); }
  /** Best surface within reach, favouring where you look. */
  findHold(a) {
    const from = this.shoulder(a, V()).add(this.head), dir = V(), side = V().crossVectors(this.look, t1.set(0, 1, 0)).normalize(), up = V().crossVectors(side, this.look); let best = null, score = -9;
    for (let ring = 0; ring < 5; ring++) for (let i = 0; i < (ring ? 10 : 1); i++) {
      const w = ring * .24, an = i / 10 * PI * 2;
      dir.copy(this.look).addScaledVector(side, Math.cos(an) * w).addScaledVector(up, sin(an) * w).normalize();
      const t = ray(from, dir, 1.32, HAND); if (t < 0) continue;
      const s = dir.dot(this.look) - t * .04; if (s > score) { score = s; best = dir.clone(); }
    }
    return best;
  }
  reach(k, down) {
    if (this.hands[k].gone) { if (this.hands[1 - k].gone) return; k = 1 - k; } const a = this.hands[k]; if (down && a.guide && !a.carry) return; a.held = down; if (!down) { this.onRelease(k); if (a.mode === 'hold') this.free(a); return; } if (a.mode === 'push') return;
    if (hypot(this.look.x, this.look.z) > .05) this.yaw = Math.atan2(-this.look.x, -this.look.z);   // square up to the hold
    if (this.onGrab(k)) { this.free(a); a.mode = 'hold'; a.t = 0; return; }
    a.mode = 'reach'; a.t = 0; a.active = true; a.grip = true; a.touch = false; a.p.copy(this.head).add(a.off);
    a.go.copy(this.findHold(a) || this.look); this.shoulder(a, a.goal).addScaledVector(a.go, 1.4);
  }
  jump() {
    const g = this.hands.filter(a => a.grip && a.touch);
    if (g.length) {                                       // kick off whatever you are holding
      for (const a of g) { a.push.copy(this.look).multiplyScalar(5.6); a.push.y += 3.6; const d = a.push.dot(a.n); if (d < 2) a.push.addScaledVector(a.n, 2 - d); a.mode = 'push'; a.dist = 0; }
      this.hist.length = 0; return;
    }
    const surf = floorAt(this.head.x, this.head.y, this.head.z); if (this.head.y - surf > 1.5) return;
    const vx = this.vel.x, vz = this.vel.z;
    for (const a of this.hands) { a.mode = 'slam'; a.t = 0; a.active = true; a.grip = true; a.touch = false; this.local(a.s * .34, -.55, -.12, a.off); a.p.copy(this.head).add(a.off); a.push.set(vx * .95 + this.move.x * 1.2, 6.4, vz * .95 + this.move.z * 1.2); }
  }
  free(a) { a.mode = 'idle'; a.active = a.grip = a.touch = false; }

  drive(h) {
    const moving = this.move.lengthSq() > .01, speed = (this.run ? 7.4 : 5) * min(1, this.move.length()), stroke = .58, duty = .47;
    if (moving) this.phase = (this.phase + h * speed * duty / (stroke * 2)) % 1;
    const here = floorAt(this.head.x, this.head.y, this.head.z), air = this.head.y - here > 1.45;
    const hanging = this.hands.some(a => a.mode === 'pull' || a.mode === 'reach' || a.mode === 'push' || a.mode === 'slam');
    for (const a of this.hands) {
      a.t += h;
      const ease = (x, y, z, k) => a.off.lerp(t1.set(x, y, z), 1 - Math.exp(-k * h));
      if (a.mode === 'hold') {                            // a hand on the dummy: go to the part, then haul it back
        a.active = a.touch = false;
        if (a.guide) { t1.subVectors(a.grabAt, this.head).clampLength(0, 1.75).sub(a.off); const d = t1.length(), s = 7 * h; a.off.addScaledVector(t1, d > s ? s / d : 1); }
        else if (a.t < .2) { t1.subVectors(a.grabAt, this.head).clampLength(0, 1.75).sub(a.off); const d = t1.length(), s = 11 * h; a.off.addScaledVector(t1, d > s ? s / d : 1); }
        else if (!a.tether) a.mode = 'idle';
        else { if (a.high) this.local(a.s * .3, .86, -.42, t2); else this.local(a.s * .3, -.4, -.28, t2); t1.subVectors(t2, a.off); const d = t1.length(), s = min(2.6, .5 + (a.t - .2) * 2.4) * h; if (d > s) a.off.addScaledVector(t1, s / d); }
      } else if (a.mode === 'reach') {
        t1.subVectors(a.goal, a.off); const d = t1.length(), s = 13 * h; if (d > s) a.off.addScaledVector(t1, s / d);
        if (a.touch) {
          a.mode = 'pull'; a.t = 0;
          for (const b of this.hands) if (b !== a && b.mode === 'pull') this.free(b);
          // Where the hand ends up relative to the head: at the hip for a climb, behind you for a vault.
          if (a.n.y > .6) { t2.copy(this.look).setY(0).normalize(); a.goal.copy(t2).multiplyScalar(-.55); a.goal.y = -1.12; }
          else if (a.n.y < -.35) a.goal.set(a.n.x * -.2, .42, a.n.z * -.2);
          else { t2.copy(this.look).setY(0).normalize(); const fw = a.off.x * t2.x + a.off.z * t2.z; a.goal.copy(a.off).addScaledVector(t2, .44 - fw); a.goal.y = -.72; }
        } else if (a.t > .22 && !a.held) this.free(a);
      } else if (a.mode === 'pull') {
        if (!a.touch) { this.free(a); continue; }
        t1.subVectors(a.goal, a.off); const d = t1.length(), s = min(7.6, 2.5 + a.t * 34) * h;
        if (d > s) a.off.addScaledVector(t1, s / d); else a.off.copy(a.goal);
        if (!a.held && (d < .25 || a.t > .3)) this.free(a);
      } else if (a.mode === 'slam') {
        a.off.y -= 11 * h;
        if (a.touch) { a.mode = 'push'; a.dist = 0; this.hist.length = 0; } else if (a.off.y < -1.5) this.free(a);
      } else if (a.mode === 'push') {
        a.off.addScaledVector(a.push, -h); a.dist += a.push.length() * h; if (!a.touch || a.dist > .46) this.free(a);
      } else if (this.emote > 0) {                        // chest beat
        a.active = a.touch = false; const b = max(0, sin(this.emote * 17 + (a.s > 0 ? PI : 0))); this.local(a.s * (.13 + b * .2), -.36, -.24 - b * .24, t2); ease(t2.x, t2.y, t2.z, 30);
      } else if (moving && !hanging) {                    // knuckle run: plant, drag back, swing forward
        a.mode = 'gait'; a.grip = false;
        const u = (this.phase + (a.s > 0 ? .5 : 0)) % 1, down = u < duty, t = down ? u / duty : (u - duty) / (1 - duty);
        const m = t2.copy(this.move).normalize(), along = down ? stroke - 2 * stroke * t : -stroke + 2 * stroke * t * t * (3 - 2 * t);
        const x = m.x * along - m.z * a.s * .3, z = m.z * along + m.x * a.s * .3;
        const slope = max(-.45, min(.8, floorAt(this.head.x + x, this.head.y + .3, this.head.z + z) - here));
        const y = max(-1.3, STAND + slope - (down ? .015 + .1 * t : 0) + (down ? 0 : sin(t * PI) * .5));
        a.off.set(x, air ? max(y, -.7) : y, z); const wasOn = a.active; a.active = down && !air; if (!wasOn && a.active) { a.touch = false; a.p.copy(this.head).add(a.off); a.p.y += .12; }
      } else {                                            // rest on the knuckles, or spread out in the air
        if (a.mode === 'gait') a.mode = 'idle'; a.active = a.touch = false;
        if (a.carry) { if (a.high) this.local(a.s * .32, .86, -.45, t2); else this.local(a.s * .4, -.2, -.52, t2); ease(t2.x, t2.y, t2.z, 12); }
        else if (this.head.y - here > 1.2) { this.local(a.s * .62, -.12 - max(-.25, min(.3, this.vel.y * .05)), -.2, t2); ease(t2.x, t2.y, t2.z, 11); }
        else { this.local(a.s * .36, 0, -.27, t2); const y = floorAt(this.head.x + t2.x, this.head.y, this.head.z + t2.z) + HAND - this.head.y; ease(t2.x, max(-1.25, y), t2.z, 16); }
      }
    }
    this.emote = max(0, this.emote - h);
  }
}
