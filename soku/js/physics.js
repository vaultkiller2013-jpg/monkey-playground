// Hand-driven movement. The body has no walk speed of its own: a hand that is
// blocked by a surface while its target keeps moving drags the body the other way.
const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const add = (a, b, s = 1) => V(a.x + b.x * s, a.y + b.y * s, a.z + b.z * s);
export const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
export const mul = (a, s) => V(a.x * s, a.y * s, a.z * s);
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const len = a => Math.hypot(a.x, a.y, a.z);
export const norm = a => { const l = len(a) || 1; return mul(a, 1 / l); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const approach = (a, b, max) => { const d = sub(b, a), l = len(d); return l <= max ? { ...b } : add(a, d, max / l); };
const UP = V(0, 1, 0);

/* ---------- colliders ---------- */
export class World {
  constructor(cell = 1) { this.list = []; this.cell = cell; this.grid = new Map(); this.stamp = 0; }
  // m: column-major 3x3 rotation, or null when axis aligned
  box(c, h, m = null, tag = 'metal') {
    const e = m ? V(
      Math.abs(m[0]) * h.x + Math.abs(m[3]) * h.y + Math.abs(m[6]) * h.z,
      Math.abs(m[1]) * h.x + Math.abs(m[4]) * h.y + Math.abs(m[7]) * h.z,
      Math.abs(m[2]) * h.x + Math.abs(m[5]) * h.y + Math.abs(m[8]) * h.z) : h;
    return this._put({ t: 0, c, h, m, tag }, sub(c, e), add(c, e));
  }
  capsule(a, b, r, tag = 'metal') {
    return this._put({ t: 1, a, d: sub(b, a), l2: dot(sub(b, a), sub(b, a)) || 1e-9, r, tag },
      V(Math.min(a.x, b.x) - r, Math.min(a.y, b.y) - r, Math.min(a.z, b.z) - r),
      V(Math.max(a.x, b.x) + r, Math.max(a.y, b.y) + r, Math.max(a.z, b.z) + r));
  }
  cylinder(c, r, hh, tag = 'metal') { // upright
    return this._put({ t: 2, c, r, hh, tag }, V(c.x - r, c.y - hh, c.z - r), V(c.x + r, c.y + hh, c.z + r));
  }
  _put(o, lo, hi) {
    o.lo = lo; o.hi = hi; o.s = 0; this.list.push(o);
    const C = this.cell, P = 0.35;
    for (let x = Math.floor((lo.x - P) / C); x <= Math.floor((hi.x + P) / C); x++)
      for (let y = Math.floor((lo.y - P) / C); y <= Math.floor((hi.y + P) / C); y++)
        for (let z = Math.floor((lo.z - P) / C); z <= Math.floor((hi.z + P) / C); z++) {
          const k = (x + 64) * 65536 + (y + 64) * 256 + z + 64;
          let g = this.grid.get(k); if (!g) this.grid.set(k, g = []); g.push(o);
        }
    return o;
  }
  // signed distance; writes the outward normal to n when given
  static dist(o, p, n) {
    if (o.t === 1) {
      const px = p.x - o.a.x, py = p.y - o.a.y, pz = p.z - o.a.z;
      const t = clamp((px * o.d.x + py * o.d.y + pz * o.d.z) / o.l2, 0, 1);
      const x = px - o.d.x * t, y = py - o.d.y * t, z = pz - o.d.z * t, l = Math.hypot(x, y, z) || 1e-6;
      if (n) { n.x = x / l; n.y = y / l; n.z = z / l; }
      return l - o.r;
    }
    let x = p.x - o.c.x, y = p.y - o.c.y, z = p.z - o.c.z;
    if (o.t === 2) {
      const l = Math.hypot(x, z) || 1e-6, a = l - o.r, b = Math.abs(y) - o.hh, sy = y < 0 ? -1 : 1;
      if (a > 0 && b > 0) { const d = Math.hypot(a, b); if (n) { n.x = x / l * a / d; n.z = z / l * a / d; n.y = sy * b / d; } return d; }
      if (a > b) { if (n) { n.x = x / l; n.y = 0; n.z = z / l; } return a; }
      if (n) { n.x = 0; n.y = sy; n.z = 0; } return b;
    }
    const m = o.m;
    if (m) { const X = x, Y = y, Z = z; x = X * m[0] + Y * m[1] + Z * m[2]; y = X * m[3] + Y * m[4] + Z * m[5]; z = X * m[6] + Y * m[7] + Z * m[8]; }
    const sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1, sz = z < 0 ? -1 : 1;
    const qx = Math.abs(x) - o.h.x, qy = Math.abs(y) - o.h.y, qz = Math.abs(z) - o.h.z;
    let d, nx = 0, ny = 0, nz = 0;
    if (qx <= 0 && qy <= 0 && qz <= 0) {
      if (qx >= qy && qx >= qz) { d = qx; nx = sx; } else if (qy >= qz) { d = qy; ny = sy; } else { d = qz; nz = sz; }
    } else {
      const ax = Math.max(qx, 0), ay = Math.max(qy, 0), az = Math.max(qz, 0);
      d = Math.hypot(ax, ay, az); nx = sx * ax / d; ny = sy * ay / d; nz = sz * az / d;
    }
    if (n) {
      if (m) { n.x = nx * m[0] + ny * m[3] + nz * m[6]; n.y = nx * m[1] + ny * m[4] + nz * m[7]; n.z = nx * m[2] + ny * m[5] + nz * m[8]; }
      else { n.x = nx; n.y = ny; n.z = nz; }
    }
    return d;
  }
  near(p) {
    const C = this.cell;
    return this.grid.get((Math.floor(p.x / C) + 64) * 65536 + (Math.floor(p.y / C) + 64) * 256 + Math.floor(p.z / C) + 64) || [];
  }
  // pushes a sphere out of everything; returns the deepest contact or null
  resolve(p, r) {
    let hit = null, deep = 0; const n = V();
    for (let it = 0; it < 3; it++) {
      let any = false;
      for (const o of this.near(p)) {
        const d = World.dist(o, p, n);
        if (d < r - 1e-5) {
          const k = r - d; p.x += n.x * k; p.y += n.y * k; p.z += n.z * k; any = true;
          if (k > deep || !hit) { deep = k; hit = { n: { ...n }, tag: o.tag, o }; }
        }
      }
      if (!any) break;
    }
    return hit;
  }
  // moves a sphere along a line and stops at the first contact
  cast(from, to, r) {
    const d = sub(to, from), l = len(d), k = Math.max(1, Math.ceil(l / (r * 0.6))), p = { ...from };
    for (let i = 1; i <= k; i++) {
      p.x += d.x / k; p.y += d.y / k; p.z += d.z / k;
      const h = this.resolve(p, r);
      if (h) return { p, n: h.n, tag: h.tag, o: h.o, t: i / k, first: i === 1, dist: len(sub(p, from)) };
    }
    return { p, n: null, t: 1, first: false, dist: l };
  }
}

/* ---------- player ---------- */
export const CFG = {
  gravity: 9.8, handR: 0.055, headR: 0.2, torsoR: 0.17, torsoY: -0.35,
  ride: 0.66, reach: 0.97, grabReach: 1.16, walk: 4.3, run: 7, climb: 2.9, jump: 5.7, maxSpeed: 9, vrSpeed: 7, handSpeed: 13,
};
const makeHand = s => ({ s, off: V(s * 0.38, -CFG.ride, -0.2), pos: V(), touch: false, n: V(0, 1, 0), tag: 'metal',
  grip: false, held: false, view: null, step: 0, from: null, latch: false, hit: 0, air: 0, toward: 0.5, err: null });

export class Player {
  constructor(world, spawn, yaw = 0) { this.w = world; this.spawn = { ...spawn }; this.hands = [makeHand(-1), makeHand(1)]; this.reset(yaw); }
  reset(yaw = 0) {
    this.p = { ...this.spawn }; this.v = V(); this.yaw = yaw; this.pitch = 0;
    this.phase = 0; this.hist = []; this.coyote = 0; this.groundN = UP; this.jumpT = 0; this.noGrab = 0;
    this.mode = 'air'; this.impact = 0; this.coast = V();
    for (const h of this.hands) { Object.assign(h, makeHand(h.s)); h.pos = add(this.p, h.off); }
  }
  look() { const c = Math.cos(this.pitch); return V(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  _toView(o) { // world offset -> yaw/pitch frame
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = o.x * c - o.z * s, z = o.x * s + o.z * c;
    const a = Math.cos(this.pitch), b = Math.sin(this.pitch);
    return V(x, o.y * a + z * b, -o.y * b + z * a);
  }
  _fromView(o) {
    const a = Math.cos(this.pitch), b = Math.sin(this.pitch), y = o.y * a - o.z * b, z = o.y * b + o.z * a;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return V(o.x * c + z * s, y, -o.x * s + z * c);
  }
  _reach(h, off, right, R = CFG.reach) { // keep the hand within arm's length of its shoulder
    const c = V(right.x * h.s * 0.18, -0.27, right.z * h.s * 0.18), d = sub(off, c), l = len(d);
    return l > R ? add(c, d, R / l) : off;
  }

  // inp: {x, z, run, jump, grab:[l, r]}  x = strafe right, z = forward
  step(dt, inp) {
    const w = this.w, fwd = V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), right = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    let m = add(mul(fwd, inp.z), right, inp.x); const ml = len(m); if (ml > 1) m = mul(m, 1 / ml);
    const moving = ml > 0.1, dir = moving ? norm(m) : fwd, look = this.look();
    this.jumpT = Math.max(0, this.jumpT - dt); this.noGrab = Math.max(0, this.noGrab - dt); this.coyote = Math.max(0, this.coyote - dt);
    const holding = this.hands.some(h => h.held && h.grip);

    /* wall ahead? */
    let wall = null;
    if (moving && !holding && !this.jumpT) {
      for (const y of [0.05, -0.5]) {
        const o = add(this.p, V(0, y, 0)), c = w.cast(o, add(o, dir, this.mode === 'climb' ? 1.1 : 0.95), 0.1);
        if (c.n && Math.abs(c.n.y) < 0.45 && dot(c.n, dir) < -0.45) { wall = { n: norm(V(c.n.x, 0, c.n.z)), d: c.dist + 0.1, low: y < 0 }; break; }
      }
    }
    const jump = inp.jump && !this._jumpWas; this._jumpWas = inp.jump;

    /* ---- jump: both hands shove off whatever they touch ---- */
    if (jump && (this.coyote > 0 || holding)) {
      const n = holding ? this.hands.find(h => h.held && h.grip).n : this.groundN, j = CFG.jump;
      const flat = V(this.v.x, 0, this.v.z);
      if (n.y > 0.5) this.v = add(add(mul(flat, 1.08), n, j), m, 0.8);
      else this.v = add(add(mul(n, 3.6), UP, n.y < -0.5 ? 0 : j * 0.82), moving && dot(m, n) > -0.2 ? m : V(), 2);
      this.jumpT = 0.2; this.noGrab = 0.22; this.coyote = 0; this.jumped = true;
      for (const h of this.hands) { h.grip = false; h.touch = false; h.latch = false; h.step = 0; }
      this.hist.length = 0;
    }

    /* ---- where each hand wants to be ---- */
    const speed = (inp.run ? CFG.run : CFG.walk) * Math.min(1, ml);
    let S, duty;
    if (wall) { S = 0.72; duty = 0.56; this.phase += dt * CFG.climb * duty / S; }
    else if (moving) { S = inp.run ? 0.98 : 0.8; duty = inp.run ? 0.4 : 0.48; this.phase += dt * Math.max(1.5, speed) * duty / S; }
    this.phase %= 1;
    this.mode = holding ? 'hold' : wall ? 'climb' : moving ? 'run' : 'idle';
    const side = wall ? V(-wall.n.z, 0, wall.n.x) : right; // viewer's right when facing the wall
    const climbDir = wall ? norm(add(mul(UP, inp.z > 0.1 || Math.abs(inp.x) < 0.1 ? (this.pitch < -0.6 ? -1 : 1) : 0.15), side, dot(m, side))) : null;

    for (const h of this.hands) {
      const other = this.hands[h.s < 0 ? 1 : 0], want = inp.grab[h.s < 0 ? 0 : 1] && !this.noGrab;
      h.push = true;
      if (want) {
        if (!h.held) { h.held = true; h.grip = false; h.view = null; h.step = 0; }
        if (h.grip) {
          if (!h.view) h.view = this._toView(h.off);
          let o = this._fromView(h.view);
          if (moving) { o = add(o, add(mul(look, inp.z), right, inp.x), -3.4 * dt); }
          o = this._reach(h, o, right, CFG.grabReach); if (len(o) < 0.3) o = mul(norm(o), 0.3);
          h.view = this._toView(o); h.off = approach(h.off, o, CFG.handSpeed * dt);
        } else {
          const a = w.cast(this.p, add(this.p, look, 1.5), 0.11); // aim at whatever the view is pointing at
          const t = this._reach(h, a.n ? add(sub(a.p, this.p), a.n, -0.12) : add(mul(look, 1.3), right, h.s * 0.06), right, CFG.grabReach);
          h.off = approach(h.off, t, CFG.handSpeed * 0.8 * dt); h.push = false;
        }
        h.latch = false; continue;
      }
      if (h.held) { h.held = false; h.grip = false; h.view = null; h.step = 0; }
      if (holding) { // the free hand hangs loose
        h.push = false; h.grip = false;
        h.off = approach(h.off, add(add(mul(right, h.s * 0.38), fwd, 0.3), UP, -0.42), 4 * dt); continue;
      }
      if (this.jumpT) { // arms stay stretched at the surface they pushed
        h.push = false; h.grip = false; h.off = approach(h.off, add(add(mul(right, h.s * 0.34), fwd, -0.1), UP, -0.98), 6 * dt); continue;
      }
      const u = (this.phase + (h.s < 0 ? 0 : 0.5)) % 1;
      if (wall) {
        const stance = u < duty, k = stance ? u / duty : (u - duty) / (1 - duty);
        const along = S * (stance ? 0.5 - k : k - 0.5) + (wall.low ? -0.35 : 0.12);
        // each hand finds its own depth, so narrow beams and pipes can be climbed too
        const o = add(add(this.p, side, h.s * 0.25), UP, along * 0.5 + (wall.low ? -0.2 : 0)), g = h.latch ? null : w.cast(o, add(o, wall.n, -1.15), CFG.handR);
        const deep = g && g.n ? g.dist + CFG.handR : wall.d;
        if (!stance) { h.grip = false; h.latch = false; h.push = false; h.toward = Math.max(0.25, deep - 0.22); }
        else if (!h.latch) h.toward = deep + 0.06;
        else h.toward += clamp(0.48 - h.toward, -1.2 * dt, 1.2 * dt);
        let t = add(add(mul(side, h.s * 0.27), climbDir, along), wall.n, -h.toward);
        if (stance && !h.latch && h.touch) { h.latch = h.grip = true; h.err = sub(h.off, t); } // grab where the hand landed
        if (h.latch) t = add(t, h.err);
        h.off = approach(h.off, t, CFG.handSpeed * dt); h.step = 0; continue;
      }
      h.grip = false; h.latch = false;
      if (moving) {
        const stance = u < duty, k = stance ? u / duty : (u - duty) / (1 - duty);
        const along = S * (stance ? 0.5 - k : k - 0.5) + 0.08;
        let y = -CFG.ride - 0.045 * k;
        const t = add(mul(right, h.s * 0.3), dir, along);
        if (!stance) { // lift over steps and kerbs on the way forward
          y = -CFG.ride + 0.3 * Math.sin(Math.PI * k);
          const o = add(this.p, V(t.x, -0.1, t.z)), g = w.cast(o, add(o, UP, -0.9), CFG.handR);
          if (g.n && g.n.y > 0.5) y = Math.max(y, g.p.y - this.p.y + 0.14);
        }
        t.y = y; const old = h.off; h.off = approach(h.off, t, CFG.handSpeed * dt); h.step = 0;
        h.push = stance && dot(sub(h.off, old), dir) <= 0; continue;
      }
      /* idle: stay planted, and re-step when the body has turned or slid away */
      const home = add(add(mul(right, h.s * 0.36), fwd, 0.24), UP, -CFG.ride);
      if (h.step > 0) {
        h.step = Math.max(0, h.step - dt / 0.17); const k = 1 - h.step;
        h.off = add(add(mul(h.from, 1 - k), home, k), UP, 0.16 * Math.sin(Math.PI * k)); h.push = h.step === 0;
      } else if (h.touch) {
        h.off.x -= this.coast.x * dt; h.off.z -= this.coast.z * dt;
        h.off.y += clamp(-CFG.ride - 0.004 - h.off.y, -1.4 * dt, 1.4 * dt);
        if (Math.hypot(h.off.x - home.x, h.off.z - home.z) > 0.3 && other.step === 0) { h.step = 1; h.from = { ...h.off }; h.push = false; }
      } else h.off = approach(h.off, home, 5 * dt);
    }
    const cd = Math.exp(-7 * dt); this.coast.x *= cd; this.coast.z *= cd;

    /* ---- hands against the world, body pushed the other way ---- */
    let mv = V(), k = 0; const was = this.hands[0].touch || this.hands[1].touch, vIn = this.v;
    for (const h of this.hands) {
      const T = add(this.p, h.off);
      if (h.grip && (h.touch || h.latch)) {
        mv = add(mv, sub(h.pos, T)); k++; h.touch = true; continue;
      }
      if (!h.push && len(sub(h.pos, T)) > 0.4) h.pos = add(this.p, V(right.x * h.s * 0.15, -0.2, right.z * h.s * 0.15)); // unstick
      const c = w.cast(h.pos, h.push && !h.held && !wall ? add(T, UP, -0.015) : T, CFG.handR);
      if (c.first && h.touch) c.p = add(h.pos, sub(c.p, h.pos), 0.03); // friction: a planted hand barely slides
      const fresh = !h.touch;
      if (c.n && (h.held || (h.push && (this.mode !== 'run' || c.n.y > 0.35)))) {
        if (fresh && h.air > 0.05) { h.hit = Math.max(h.hit, 0.25 + Math.min(1, len(vIn) / 7)); }
        h.touch = true; h.n = c.n; h.tag = c.tag; h.air = 0;
        if (h.held) { h.grip = true; h.view = null; h.off = sub(c.p, this.p); h.pos = c.p; k++; continue; }
        mv = add(mv, sub(c.p, T)); k++; h.next = c.p;
      } else { h.touch = false; h.next = null; h.air += dt; if (c.n) { h.n = c.n; } }
    }
    const before = { ...this.p };
    if (k) {
      mv = mul(mv, 1 / k); if (this.mode === 'run' || this.mode === 'idle') mv.y = Math.min(mv.y, 4.5 * dt);
      const l = len(mv), cap = 14 * dt; if (l > cap) mv = mul(mv, cap / l);
      if (!was && this.v.y < -1) this.impact = Math.min(1.2, -this.v.y / 8);
      if (!was && this.mode === 'idle') this.coast = V(clamp(this.v.x, -7, 7), 0, clamp(this.v.z, -7, 7));
      this._move(mv);
      this.hist.push(mul(sub(this.p, before), 1 / dt)); if (this.hist.length > 9) this.hist.shift();
      let a = V(); for (const q of this.hist) a = add(a, q, 1 / this.hist.length);
      const al = len(a); this.v = al > 0.35 ? mul(a, Math.min(1.06, (this.mode === 'climb' ? 3.3 : CFG.maxSpeed) / al)) : V();
      if (this.mode === 'run' || this.mode === 'idle') {
        this.v.y = clamp(this.v.y, -2, this.mode === 'run' ? 1.5 : 0);
        const fl = Math.hypot(this.v.x, this.v.z), cap = this.mode === 'run' ? speed * 1.06 : 1.5;
        if (fl > cap) { this.v.x *= cap / fl; this.v.z *= cap / fl; }
      }
      const t = this.hands.filter(h => h.touch); this.groundN = norm(t.reduce((s, h) => add(s, h.n), V(0, 1e-4, 0))); this.coyote = 0.13;
    } else {
      this.hist.length = 0;
      if (moving) { // a little steering in the air
        const f = V(this.v.x, 0, this.v.z), along = dot(f, dir); if (along < (wall ? 1 : 3.2)) this.v = add(this.v, dir, 9 * dt);
      }
      this.v.y -= CFG.gravity * dt; if (this.v.y < -22) this.v.y = -22;
      const hit = this._move(mul(this.v, dt));
      if (hit) { const vn = dot(this.v, hit.n); if (vn < 0) this.v = add(this.v, hit.n, -vn); if (hit.n.y > 0.5) { this.v.x *= 0.96; this.v.z *= 0.96; this.coyote = 0.1; this.groundN = UP; } }
    }
    /* settle hands for drawing and for the next step */
    for (const h of this.hands) {
      if (h.grip) { const e = sub(h.pos, this.p); if (len(e) > 1.45) { h.grip = h.latch = h.touch = false; } continue; }
      if (h.touch && h.next) { h.pos = h.next; continue; }
      h.pos = w.cast(h.pos, add(this.p, h.off), CFG.handR).p;
    }
    if (!Number.isFinite(this.p.x + this.p.y + this.p.z) || this.p.y < -3) this.reset(this.yaw);
  }
  // VR: the headset and the tracked controllers supply every offset, nothing is animated.
  // head: how far the real head moved; off: [left, right] hand offsets from the head, in world axes
  stepVR(dt, head, off) {
    const w = this.w; this.mode = 'vr'; this._move(head);
    let mv = V(), k = 0; const was = this.hands.some(h => h.touch);
    for (const h of this.hands) {
      const o = off[h.s < 0 ? 0 : 1], l = len(o); h.off = l > 1.5 ? mul(o, 1.5 / l) : o;
      const T = add(this.p, h.off);
      if (len(sub(h.pos, T)) > 1) { h.pos = add(this.p, V(0, -0.2, 0)); h.touch = false; } // unstick
      const c = w.cast(h.pos, add(T, UP, -0.004), CFG.handR);
      if (c.first && h.touch) c.p = add(h.pos, sub(c.p, h.pos), 0.03);
      if (c.n) {
        if (!h.touch && h.air > 0.05) h.hit = Math.max(h.hit, 0.2 + Math.min(1, (len(this.v) + len(sub(T, h.pos)) / dt * 0.3) / 7));
        h.touch = true; h.n = c.n; h.tag = c.tag; h.air = 0; h.next = c.p; mv = add(mv, sub(c.p, T)); k++;
      } else { h.touch = false; h.next = null; h.air += dt; }
    }
    const before = { ...this.p };
    if (k) {
      if (!was && this.v.y < -1) this.impact = Math.min(1.2, -this.v.y / 8);
      mv = mul(mv, 1 / k); const l = len(mv), cap = 14 * dt; if (l > cap) mv = mul(mv, cap / l);
      this._move(mv);
    } else {
      this.v.y = Math.max(-22, this.v.y - CFG.gravity * dt);
      const hit = this._move(mul(this.v, dt));
      if (hit) { const vn = dot(this.v, hit.n); if (vn < 0) this.v = add(this.v, hit.n, -vn); if (hit.n.y > 0.5) { const f = Math.exp(-9 * dt); this.v.x *= f; this.v.z *= f; } }
    }
    // a throw is the average speed over the last twelfth of a second, slightly amplified
    this.hist.push(mul(sub(this.p, before), 1 / dt)); if (this.hist.length > 10) this.hist.shift();
    if (k) { let a = V(); for (const q of this.hist) a = add(a, q, 1 / this.hist.length); const al = len(a); this.v = al > 0.4 ? mul(a, Math.min(1.12, CFG.vrSpeed / al)) : V();
      // the arms have stopped pushing but the body is still moving: let go of the surface and fly
      const sp = len(this.v); if (sp > 0.4 && dot(mv, this.v) / (dt * sp) < sp * 0.55) { this._move(mul(this.v, dt)); for (const h of this.hands) if (h.touch) { h.touch = false; h.air = 0; h.next = null; } } }
    for (const h of this.hands) h.pos = h.next || w.cast(h.pos, add(this.p, h.off), CFG.handR).p;
    if (!Number.isFinite(this.p.x + this.p.y + this.p.z) || this.p.y < -3) this.reset(this.yaw);
  }
  _move(d) {
    const n = Math.max(1, Math.ceil(len(d) / 0.08)); let hit = null;
    for (let i = 0; i < n; i++) {
      this.p = add(this.p, d, 1 / n);
      const a = this.w.resolve(this.p, CFG.headR); if (a) hit = a;
      const q = V(this.p.x, this.p.y + CFG.torsoY, this.p.z), b = this.w.resolve(q, CFG.torsoR);
      if (b) { this.p = V(q.x, q.y - CFG.torsoY, q.z); hit = b; }
    }
    return hit;
  }
}
