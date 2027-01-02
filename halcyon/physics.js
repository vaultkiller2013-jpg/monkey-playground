// Solid shapes as distances, and arm-powered movement: your hands push the world, and the world pushes you.
const { hypot, max, min, abs, atan2, PI, sqrt, floor } = Math;
const box2 = (x, y, hx, hy) => { const a = abs(x) - hx, b = abs(y) - hy; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0); };
function dist(s, x, y, z) {
  switch (s.k) {
    case 'box': { const a = x - s.c[0], b = y - s.c[1], c = z - s.c[2], u = a * s.U[0] + b * s.U[1] + c * s.U[2], v = a * s.V[0] + b * s.V[1] + c * s.V[2], w = a * s.N[0] + b * s.N[1] + c * s.N[2];
      const p = abs(u) - s.h[0], q = abs(v) - s.h[1], r = abs(w) - s.h[2]; let d = hypot(max(p, 0), max(q, 0), max(r, 0)) + min(max(p, q, r), 0);
      for (const h of s.holes) { const hu = u - h.u, hv = v - h.v; let e;
        if (h.type === 'round') e = hypot(hu, hv) - h.r;
        else if (h.type === 'rect') e = box2(hu, hv - h.h / 2, h.r, h.h / 2);
        else e = min(box2(hu, hv - (h.h - h.r) / 2 + .25, h.r, (h.h - h.r) / 2 + .25), hypot(hu, hv - h.h + h.r) - h.r);
        d = max(d, -e); }
      return d; }
    case 'cyl': { const a = hypot(x - s.x, z - s.z) - s.r, b = max(y - s.y1, s.y0 - y); return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0); }
    case 'rbox': { const a = box2(x - s.x, z - s.z, s.hx - s.r, s.hz - s.r) - s.r, b = max(y - s.y1, s.y0 - y); return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0); }
    case 'tube': { const r = hypot(x - s.x, z - s.z), a = max(r - s.r1, s.r0 - r), b = max(y - s.y1, s.y0 - y); let d = hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0);
      if (s.holes.length) { const g = atan2(z - s.z, x - s.x); for (const h of s.holes) { let t = g - h.a; t -= 2 * PI * floor((t + PI) / (2 * PI)); d = max(d, -box2(t * r, y - (h.y0 + h.y1) / 2, h.d * s.r0, (h.y1 - h.y0) / 2)); } }
      return d; }
    case 'cap': { const [ax, ay, az] = s.a, bx = s.b[0] - ax, by = s.b[1] - ay, bz = s.b[2] - az, px = x - ax, py = y - ay, pz = z - az, t = min(1, max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return hypot(px - bx * t, py - by * t, pz - bz * t) - s.r; }
    case 'sph': return hypot(x - s.c[0], y - s.c[1], z - s.c[2]) - s.r;
  }
  return 9;
}
const bounds = s => { if (s.k === 'box') { const e = [0, 1, 2].map(i => abs(s.U[i]) * s.h[0] + abs(s.V[i]) * s.h[1] + abs(s.N[i]) * s.h[2]); return [s.c[0] - e[0], s.c[0] + e[0], s.c[2] - e[2], s.c[2] + e[2]]; }
  if (s.k === 'rbox') return [s.x - s.hx, s.x + s.hx, s.z - s.hz, s.z + s.hz]; if (s.k === 'cap') return [min(s.a[0], s.b[0]) - s.r, max(s.a[0], s.b[0]) + s.r, min(s.a[2], s.b[2]) - s.r, max(s.a[2], s.b[2]) + s.r];
  if (s.k === 'sph') return [s.c[0] - s.r, s.c[0] + s.r, s.c[2] - s.r, s.c[2] + s.r]; const r = s.r1 ?? s.r; return [s.x - r, s.x + r, s.z - r, s.z + r]; };
const FAR = .7, CELL = 2;
export class Solids {
  constructor(list, { height = () => -1e3, inCut = () => false, dist: ground } = {}) { this.ground = ground ?? ((x, y, z) => (y - this.height(x, z)) * .93); this.cells = new Map(); this.hit = null; this.height = height; this.inCut = inCut;
    for (const s of list) { const b = bounds(s); for (let i = floor((b[0] - FAR) / CELL); i <= floor((b[1] + FAR) / CELL); i++) for (let j = floor((b[2] - FAR) / CELL); j <= floor((b[3] + FAR) / CELL); j++) { const k = i * 4096 + j; let c = this.cells.get(k); if (!c) this.cells.set(k, c = []); c.push(s); } } }
  d(x, y, z) { let d = FAR; this.hit = null; const c = this.cells.get(floor(x / CELL) * 4096 + floor(z / CELL));
    if (c) for (const s of c) { const e = dist(s, x, y, z); if (e < d) { d = e; this.hit = s.m; } }
    if (!this.inCut(x, z)) { const e = this.ground(x, y, z); if (e < d) { d = e; this.hit = 'grass'; } }
    return d; }
  normal(p, out) { const e = .004, [x, y, z] = p; const a = this.d(x + e, y, z) - this.d(x - e, y, z), b = this.d(x, y + e, z) - this.d(x, y - e, z), c = this.d(x, y, z + e) - this.d(x, y, z - e), l = hypot(a, b, c) || 1; out[0] = a / l; out[1] = b / l; out[2] = c / l; return out; }
  /* Move a ball of radius r from p along d. Returns how far along it got (0..1) before touching. */
  sweep(p, d, r) { const L = hypot(...d); if (L < 1e-7) return 1; let t = 0; for (let i = 0; i < 48; i++) { const k = t / L, e = this.d(p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k) - r; if (e < .0015) { // leaving a surface is always fine
          if (t === 0) { const n = this.normal(p, [0, 0, 0]); if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0) { t += .004; if (t >= L) return 1; continue; } } this.mat = this.hit ?? this.mat; return k; } t += max(e, .002); if (t >= L) return 1; } return min(1, t / L); }
}
const G = 9.8, HAND = .055, HEAD = .17, FOOT = .2;
export class Mover {
  constructor(solids) { this.s = solids; this.pos = [0, 0, 0]; this.yaw = 0; this.vel = [0, 0, 0]; this.head = [0, 0, 0]; this.lastHead = null; this.drop = .42; this.grounded = false; this.wall = null; this.water = () => -1e3; this.onTap = () => {};
    this.hands = [0, 1].map(() => ({ p: [0, 0, 0], cur: [0, 0, 0], prev: [0, 0, 0], touch: false, ok: false })); this.hist = []; this.held = false; this.ladders = []; this.squeeze = [0, 0]; this.free = 0; this.launch = null; this.onHold = () => {}; }
  world(l) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [this.pos[0] + l[0] * c + l[2] * s, this.pos[1] + l[1], this.pos[2] - l[0] * s + l[2] * c]; }
  turn(a, headL) { const b = this.world(headL); this.yaw += a; const n = this.world(headL); this.pos[0] += b[0] - n[0]; this.pos[2] += b[2] - n[2]; for (const h of this.hands) h.ok = false; }
  teleport(p, yaw, headL) { this.yaw = yaw; this.pos = [0, 0, 0]; const h = this.world(headL); this.pos = [p[0] - h[0], p[1] - h[1], p[2] - h[2]]; this.vel = [0, 0, 0]; this.free = 0; this.hist.length = 0; for (const q of this.hands) q.ok = false; this.head = this.world(headL); this.lastHead = null; }
  reach(l, head) { const p = this.world(l), d = [p[0] - head[0], p[1] - head[1], p[2] - head[2]], L = hypot(...d), m = 1.4; return L > m ? d.map((v, i) => head[i] + v * m / L) : p; }
  update(dt, headL, handsL, drive) {
    dt = min(dt, .05); const S = this.s, start = [...this.pos]; let head = this.world(headL), moves = [], any = false;
    if (this.ride) { const p = this.ride(dt); for (let j = 0; j < 3; j++) this.pos[j] += p[j]; this.vel = [0, 0, 0]; this.grounded = true; this.head = this.world(headL); this.lastHead = [...this.head]; this.hands.forEach((h, i) => { const l = handsL[i]; if (l) { h.p = this.reach(l, this.head); h.ok = h.touch = false; } }); return; }
    if (this.free > 0) { this.free -= dt; if (drive) drive = { move: [0, 0], jump: false, hold: false, pitch: drive.pitch }; } const up = this.launch?.(head, this.vel); if (up) { this.vel = [...up.v]; this.free = up.t; this.grounded = false; this.hist.length = 0; this.pos[1] += .05; }
    if (this.climb(dt, headL, handsL, drive, head, start)) return;
    /* 1: hands that press on something push the body the other way */
    this.hands.forEach((h, i) => { const l = handsL[i]; if (!l) { h.ok = h.touch = false; return; } h.cur = this.reach(l, head); if (!h.ok) { h.p = [...head]; const d = h.cur.map((v, k) => v - h.p[k]), k = S.sweep(h.p, d, HAND); h.p = h.p.map((v, j) => v + d[j] * k); h.ok = true; h.touch = false; }
      const d = h.cur.map((v, k) => v - h.p[k]); d[1] -= 2 * G * dt * dt; const k = this.free > 0 ? 1 : S.sweep(h.p, d, HAND);
      if (k < 1) { const at = h.touch ? h.p : h.p.map((v, j) => v + d[j] * k); moves.push(at.map((v, j) => v - h.cur[j])); if (!h.touch) { h.mat = S.mat; this.onTap(i, S.mat, min(1, hypot(...d) / dt / 3 + .15), at); } h.now = true; any = true; } else h.now = false; });
    let m = [0, 0, 0]; if (moves.length) { for (const q of moves) for (let j = 0; j < 3; j++) m[j] += q[j] / moves.length; }
    const was = this.held; this.held = any;
    if (any) { const L = hypot(...m), cap = .35; if (L > cap) m = m.map(v => v * cap / L); const k = S.sweep(head, m, HEAD); for (let j = 0; j < 3; j++) this.pos[j] += m[j] * k; }
    /* 2: in the air, or sliding */
    const w = this.water(head[0], head[2]), sunk = min(1, max(0, (w - (head[1] - this.drop - .1)) / .6));
    if (!any) { const g = G * (1 - sunk * .9) * (this.light?.(head) ?? 1); this.vel[1] -= g * dt; if (sunk > 0) { const k = Math.exp(-dt * 1.9 * sunk); for (let j = 0; j < 3; j++) this.vel[j] *= k; }
      if (drive) { const a = 1 - Math.exp(-dt * (this.grounded ? 11 : sunk ? 4 : 2.2)); if (this.grounded || drive.move[0] || drive.move[1]) { this.vel[0] += (drive.move[0] - this.vel[0]) * a; this.vel[2] += (drive.move[1] - this.vel[2]) * a; }
        if (drive.jump && this.grounded) { this.vel[1] = 5.6; this.grounded = false; drive.jump = false; this.onTap(0, this.mat, .7, head); this.onTap(1, this.mat, .7, head); }
        else if (drive.jump && this.wall) { this.vel[1] = 5; this.vel[0] += this.wall[0] * 3.6; this.vel[2] += this.wall[2] * 3.6; drive.jump = false; this.onTap(0, this.mat, .7, head); }
        else if (drive.hold && this.wall && hypot(...drive.move) > .5) this.vel[1] = max(this.vel[1], 2.6);
        if (drive.hold && sunk > .4) this.vel[1] += 14 * dt; }
      this.lift?.(head, this.vel, dt);
      const n = max(1, Math.ceil(hypot(...this.vel) * dt / .08)); this.grounded = false; this.wall = null; for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) this.pos[j] += this.vel[j] * dt / n; this.pushOut(headL, dt / n, !!drive); } }
    else this.pushOut(headL, dt, false);
    if (sunk > 0 && !drive) this.hands.forEach(h => { if (h.ok && !h.now && h.cur[1] < w) { const d = h.cur.map((v, j) => v - h.prev[j] ), L = hypot(...d) / dt; if (L < 9 && L > .2) for (let j = 0; j < 3; j++) this.vel[j] -= d[j] * 1.5 * sunk; } });
    /* 3: let the hands follow, sliding over what they touch */
    head = this.world(headL); this.hands.forEach((h, i) => { const l = handsL[i]; if (!l) return; h.cur = this.reach(l, head); let d = h.cur.map((v, k) => v - h.p[k]), k = S.sweep(h.p, d, HAND), hit = k < 1; const old = [...h.p]; h.p = h.p.map((v, j) => v + d[j] * k);
      if (hit && !h.touch) { const n = S.normal(h.p, [0, 0, 0]), r = h.cur.map((v, j) => v - h.p[j]), q = r[0] * n[0] + r[1] * n[1] + r[2] * n[2], sl = r.map((v, j) => (v - n[j] * q) * .03); const k2 = S.sweep(h.p, sl, HAND); h.p = h.p.map((v, j) => v + sl[j] * k2); }
      if (h.now && h.touch && !hit) h.p = [...h.cur]; h.touch = h.now || hit;
      const gap = hypot(h.cur[0] - h.p[0], h.cur[1] - h.p[1], h.cur[2] - h.p[2]); if (gap > .9 || (gap > .3 && S.d(...h.cur) > HAND + .05 && S.sweep(head, h.cur.map((v, j) => v - head[j]), HAND) === 1)) { h.p = [...h.cur]; h.touch = false; }
      h.prev = [...h.cur]; });
    /* 4: throw: leave at the speed the hands gave you */
    this.hist.push({ dt, v: this.pos.map((v, j) => (v - start[j]) / dt) }); let T = 0, a = [0, 0, 0]; for (let i = this.hist.length - 1; i >= 0; i--) { const q = this.hist[i]; for (let j = 0; j < 3; j++) a[j] += q.v[j] * q.dt; T += q.dt; if (T > .09) { this.hist.splice(0, i); break; } }
    if (any) { a = a.map(v => v / T); const L = hypot(...a); this.vel = L > .3 ? a.map(v => v * 1.12 * min(1, 6.8 / (L * 1.12))) : [0, 0, 0]; }
    this.head = this.world(headL); this.lastHead = [...this.head];
  }
  /* Ladders. With hands: squeeze near a ladder and pull. On a screen: walk into it; looking down goes down. */
  climb(dt, headL, handsL, drive, head, start) { if (!this.ladders.length) return false;
    const near = (p, L, m, e = 0) => { const a = p[0] - L.x, b = p[2] - L.z; return abs(a * L.nx + b * L.nz) < m && abs(a * L.nz - b * L.nx) < L.w + m * .6 && p[1] > L.y0 - .1 && p[1] < L.y1 + e; };
    if (!drive) { let m = [0, 0, 0], n = 0; this.hands.forEach((h, i) => { const l = handsL[i], sq = l ? this.squeeze[i] : 0; if (h.hold && sq < .3) { h.hold = null; h.ok = false; } if (!l) return; const cur = this.reach(l, head); if (!h.hold && sq > .5 && !(h.was > .5) && this.ladders.some(L => near(cur, L, .19, .08))) { h.hold = [...cur]; this.onHold(i); } h.was = sq; if (h.hold) { n++; for (let j = 0; j < 3; j++) m[j] += h.hold[j] - cur[j]; } });
      if (!n) return false; m = m.map(v => v / n); const L = hypot(...m); if (L > .35) m = m.map(v => v * .35 / L); const k = this.s.sweep(head, m, HEAD); for (let j = 0; j < 3; j++) this.pos[j] += m[j] * k; this.grounded = false; this.held = true;
      head = this.world(headL); this.hands.forEach((h, i) => { const l = handsL[i]; if (!l) return; h.p = h.hold ? [...h.hold] : this.reach(l, head); h.touch = !!h.hold; h.ok = true; h.prev = [...h.p]; if (h.hold && hypot(...this.reach(l, head).map((v, j) => v - h.hold[j])) > .6) { h.hold = null; h.ok = false; } });
      this.hist.push({ dt, v: this.pos.map((v, j) => (v - start[j]) / dt) }); let T = 0, a = [0, 0, 0]; for (let i = this.hist.length - 1; i >= 0; i--) { const q = this.hist[i]; for (let j = 0; j < 3; j++) a[j] += q.v[j] * q.dt; T += q.dt; if (T > .09) { this.hist.splice(0, i); break; } } a = a.map(v => v / T); const S = hypot(...a); this.vel = S > .3 ? a.map(v => v * min(1, 5 / S)) : [0, 0, 0]; this.head = this.world(headL); this.lastHead = [...this.head]; return true; }
    const L = this.ladders.find(L => near(head, L, .85, 1.05)); if (!L || this.offLadder > 0) { this.offLadder -= dt; return false; }
    const [mx, mz] = drive.move, go = hypot(mx, mz) > .5, into = -(mx * L.nx + mz * L.nz) > .3, down = go && drive.pitch < -.3, low = head[1] - this.drop - FOOT < L.y0 + .15, side = (head[0] - L.x) * L.nx + (head[2] - L.z) * L.nz;
    if (drive.jump && !this.grounded) { this.offLadder = .6; this.vel = [L.nx * 3, 2, L.nz * 3]; drive.jump = false; return false; }
    if (into && !down && side > -.34 && head[1] > L.y1 + this.drop + FOOT - .04) { this.pos[0] -= L.nx * 2.4 * dt; this.pos[2] -= L.nz * 2.4 * dt; this.vel = [0, 0, 0]; this.head = this.world(headL); this.lastHead = [...this.head]; return true; } // over the top
    if (side < -.1 && !down) return false;
    let vy; if (down && !low) vy = -2.6; else if (((into && side > 0) || drive.hold) && !down) vy = 2.6; else if (!this.grounded && !low) vy = 0; else return false;
    if (!go && !drive.hold && this.grounded) return false; this.grounded = false; this.step = (this.step ?? 0) + abs(vy) * dt; if (this.step > .6) { this.step = 0; this.onHold(this.odd = !this.odd ? 1 : 0); }
    const wx = L.x + L.nx * .34, wz = L.z + L.nz * .34, k = min(1, dt * 5), d = [(wx - head[0]) * k, vy < 0 && side < .25 ? 0 : vy * dt, (wz - head[2]) * k]; for (let j = 0; j < 3; j++) this.pos[j] += d[j]; this.vel = [0, 0, 0]; const keep = this.pos[1]; this.pushOut(headL, dt, true); this.vel = [0, 0, 0]; if (vy < 0 && !low) this.pos[1] = min(this.pos[1], keep); this.grounded = false; this.head = this.world(headL); this.lastHead = [...this.head]; return true; }
  /* Only your head is solid. There is no body that can catch on walls, ledges or railings. */
  pushOut(headL, dt, drive) { const n = [0, 0, 0];
    for (let it = 0; it < 3; it++) { const p = this.world(headL), d = this.s.d(...p) - HEAD; if (d >= 0) break; this.mat = this.s.hit ?? this.mat; this.s.normal(p, n); for (let j = 0; j < 3; j++) this.pos[j] -= n[j] * d; const v = this.vel[0] * n[0] + this.vel[1] * n[1] + this.vel[2] * n[2]; if (v < 0) for (let j = 0; j < 3; j++) this.vel[j] -= n[j] * v; if (n[1] > .6) this.land(v, dt, drive, p); else if (abs(n[1]) < .5) this.wall = [...n]; }
    /* A floor straight below holds you up, so you do not sink until your head touches it. Nothing sideways counts. */
    const p = this.world(headL), low = this.drop + FOOT, e = this.s.d(p[0], p[1] - low, p[2]); if (e < 0 && e > -.35) { this.mat = this.s.hit ?? this.mat; this.s.normal([p[0], p[1] - low, p[2]], n); if (n[1] > .6) { const v = this.vel[1]; this.pos[1] += min(-e / n[1], 2.5 * dt + max(0, -v * dt)); if (v < 0) this.vel[1] = 0; this.land(v, dt, drive, p); } } 
    /* squeezed down to the floor: stand up again as soon as there is room */
    if (drive) { const q = this.world(headL); if (this.s.sweep(q, [0, -.45, 0], .05) < 1 && this.s.d(q[0], q[1] + .12, q[2]) > HEAD + .02) this.pos[1] += 1.8 * dt; }
    if (drive) { const q = this.world(headL); q[1] -= .2; const g = this.s.d(...q); if (g < .32) { this.s.normal(q, n); if (abs(n[1]) < .5) this.wall = [...n]; } } }
  land(v, dt, drive, p) { if (!this.grounded && v < -2) this.onTap(2, this.mat, min(1, -v / 7), p); if (this.mat === 'cap' && v < -2) { this.vel[1] = min(9.5, 3.4 - v * .75); this.grounded = false; return; } this.grounded = true; if (!drive) { const k = Math.exp(-dt * 7); this.vel[0] *= k; this.vel[2] *= k; } }
}
