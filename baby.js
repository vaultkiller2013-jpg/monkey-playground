// The baby monkey. He wanders the facility on his own, comes over to say hello, and carries the name he is given at the
// computer. When Zyvrx's Lizard (lizard.js) is close he goes over to pet him. In a room one player's game does his thinking and the others follow, so friends all see the same baby.
import { GATES } from './dream-plan.js'; // he and the lizard stay out of the white portal
import * as T from 'three';
import { spawnMonkey } from './rig.js';
import { F } from './facility-plan.js';
import { cleanName } from './os.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp } = T.MathUtils;
const SIZE = .36, HEAD = 1.28, FUR = '#c98a45', SKIN = '#f0d3b0'; // against a grown monkey, and with a baby's big head
const ROUND = .2, TALL = .55, ROOM = .5;                           // his own width and height, and how much space he leaves around players
const CELL = .2, NX = Math.round((F.x1 - F.x0) / CELL), NZ = Math.round((F.z1 - F.z0) / CELL);
const ACT = { none: 0, wave: 1, hop: 2, sit: 3, pet: 4 }, LONG = [0, 2.2, 1.3, 4.5, 6.5]; // what he can do on the spot, and for how many seconds
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, near = (list, x, z) => { let best = null, d = 1e9; for (const p of list) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; best = p; } } return best && { p: best, d }; };

export function createBaby({ scene, world, me, onSave, shells, calm }) {
  const monkey = spawnMonkey(shells), root = monkey.root; monkey.setColor(FUR, SKIN); monkey.setSize(SIZE); monkey.lighten(.014); root.scale.setScalar(SIZE); monkey.bones.head.scale.setScalar(HEAD); monkey.mesh.castShadow = false; scene.add(root);

  // ---- where he can walk: a grid over the floor, worked out from the same shapes that stop the player
  const X = i => F.x0 + (i + .5) * CELL, Z = j => F.z0 + (j + .5) * CELL, open = new Uint8Array(NX * NZ);
  const blocked = (x, z, r) => Math.abs(x - GATES.lobby.x) < .45 && Math.abs(z - GATES.lobby.z) < 1 || world.boxes.some(b => b.y0 < TALL && b.y1 > .06 && Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1)) < r) || world.colliders.some(c => c.top > .06 && Math.hypot(x - c.x, z - c.z) < c.r + r);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X(i), z = Z(j); open[j * NX + i] = x > F.x0 + .3 && x < F.x1 - .3 && z > F.z0 + .3 && z < F.z1 - .3 && !blocked(x, z, ROUND) ? 1 : 0; }
  const cell = (x, z) => { const i = Math.floor((x - F.x0) / CELL), j = Math.floor((z - F.z0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }, free = (x, z) => open[cell(x, z)] === 1, spot = c => ({ x: X(c % NX), z: Z(Math.floor(c / NX)) });
  { // keep only the biggest connected piece of floor, so he can never be sent somewhere he cannot reach
    const seen = new Uint8Array(open.length); let best = []; for (let s = 0; s < open.length; s++) { if (!open[s] || seen[s]) continue; const q = [s]; seen[s] = 1; for (let k = 0; k < q.length; k++) for (const d of [1, -1, NX, -NX]) { const n = q[k] + d; if (open[n] && !seen[n]) { seen[n] = 1; q.push(n); } } if (q.length > best.length) best = q; }
    open.fill(0); for (const c of best) open[c] = 1;
  }
  const nearest = (x, z) => { let best = -1, d = 1e9; for (let c = 0; c < open.length; c++) if (open[c]) { const p = spot(c), q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; best = c; } } return best; };
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .08); for (let i = 1; i <= n; i++) if (!free(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n))) return false; return true; };
  function route(from, to, avoid) { // flood out from the goal, walk back down, then cut the corners
    const goal = nearest(to.x, to.z), start = nearest(from.x, from.z), cost = new Int32Array(open.length).fill(-1), q = [goal], shut = c => { const p = spot(c); return c !== goal && avoid.some(o => Math.hypot(o.x - p.x, o.z - p.z) < ROOM + .1 && Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(o.x - from.x, o.z - from.z)); }; cost[goal] = 0;
    for (let k = 0; k < q.length && cost[start] < 0; k++) for (const d of [1, -1, NX, -NX]) { const n = q[k] + d; if (open[n] && cost[n] < 0 && !shut(n)) { cost[n] = cost[q[k]] + 1; q.push(n); } } if (cost[start] < 0) return null;
    const cells = [start]; while (cells.at(-1) !== goal) { const c = cells.at(-1), n = [1, -1, NX, -NX, NX + 1, NX - 1, 1 - NX, -1 - NX].filter(d => cost[c + d] >= 0 && open[c + d] && (Math.abs(d) === 1 || Math.abs(d) === NX || open[c + Math.sign(d) * NX] && open[c + d - Math.sign(d) * NX])).sort((a, b) => cost[c + a] - cost[c + b])[0]; cells.push(c + n); }
    const pts = cells.map(spot), out = []; let at = 0, here = from; while (at < pts.length - 1) { let n = pts.length - 1; while (n > at + 1 && !clear(here, pts[n])) n--; out.push(pts[n]); here = pts[n]; at = n; } return out;
  }

  // ---- state
  const home = spot(nearest(-2.9, 33.4)), B = { pos: v(home.x, 0, home.z), vel: v(), yaw: 2.4, path: [], rest: 2, speed: .6, wait: 0, act: ACT.none, actT: 0, actId: 0, h: .115, roll: 0, look: 0, nod: 0, t: 0, met: 0, call: null, shy: 0, pal: null };
  const hands = monkey.arms.map(a => ({ a, sx: a.sx, pos: v(B.pos.x + a.sx * .1, .02, B.pos.z), from: v(), to: v(), dir: v(0, 0, 1), nor: v(0, -1, 0), dirTo: v(0, 0, 1), norTo: v(0, -1, 0), u: 1, dur: .2, up: false }));
  const act = k => { B.act = k; B.actT = 0; B.actId = (B.actId + 1) % 1000; if (k) B.path.length = 0; };

  // ---- his name, on a tag above his head
  const label = document.createElement('canvas'); label.width = 384; label.height = 72; const tag = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(label), depthWrite: false, toneMapped: false })); tag.material.map.colorSpace = T.SRGBColorSpace; tag.scale.set(.64, .12, 1); scene.add(tag);
  function write() { const g = label.getContext('2d'), s = api.name || 'Name me!'; g.clearRect(0, 0, 384, 72); g.font = 'bold 40px Nunito, Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(370, g.measureText(s).width + 36); g.fillStyle = api.name ? '#7a3f16d8' : '#7a3f1690'; g.beginPath(); g.roundRect(192 - w / 2, 6, w, 60, 18); g.fill(); g.fillStyle = '#fff'; g.fillText(s, 192, 38, 340); tag.material.map.needsUpdate = true; }

  // ---- deciding what to do
  function wander(players) {
    const me2 = near(players, B.pos.x, B.pos.z); let to = null;
    if (B.call) to = beside(B.call); else if (api.friend?.ready && Math.random() < .6) to = api.friend.middle(); /* off to find the lizard */ else if (me2 && me2.d < 7 && me2.d > 1.3 && Math.random() < .4) to = beside(me2.p); // come and see someone
    for (let i = 0; !to && i < 20; i++) { const c = Math.floor(Math.random() * open.length); if (!open[c]) continue; const p = spot(c), d = Math.hypot(p.x - B.pos.x, p.z - B.pos.z); if (d > 1.5 && d < 8 && !players.some(o => Math.hypot(o.x - p.x, o.z - p.z) < ROOM + .2)) to = p; }
    B.path = to && route(B.pos, to, players) || []; B.speed = B.call ? 1.15 : lerp(.45, .85, Math.random()); if (!B.path.length) B.rest = .6;
  }
  const beside = p => { let best = null, d = 1e9; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = { x: p.x + Math.sin(a) * .95, z: p.z + Math.cos(a) * .95 }, k = Math.hypot(q.x - B.pos.x, q.z - B.pos.z); if (free(q.x, q.z) && k < d) { d = k; best = q; } } return best; };
  // Petting the lizard: when the two are close the lizard holds still, the baby walks up beside him and strokes his back.
  const place = v();
  function visit(dt, who) { // true while he is busy with it
    const z = api.friend; if (!z) return false; const stop = () => { B.pal = null; if (B.act === ACT.pet) act(ACT.none); z.done(); return false; };
    if (!B.pal) { const m = z.middle(); if (B.call || B.act && B.act !== ACT.sit || !z.ready || Math.hypot(m.x - B.pos.x, m.z - B.pos.z) > 1.5) return false; z.side(B.pos, place); if (!free(place.x, place.z) || !clear(B.pos, place)) return false; B.pal = { t: 0 }; B.act = ACT.none; B.path.length = 0; z.wait(true); }
    B.pal.t += dt; if (B.call || who && who.d < ROOM - .06) return stop(); // someone needs him, or is standing on him
    if (B.act === ACT.pet) { if (!z.S.hold || (B.actT += dt) > LONG[ACT.pet]) { stop(); B.rest = .8; B.met = Math.max(B.met, 4); return true; } const m = z.middle(); B.yaw = turn(B.yaw, Math.atan2(m.x - B.pos.x, m.z - B.pos.z), 1 - Math.exp(-dt * 9)); return true; }
    if (!z.S.hold || B.pal.t > 7) return stop(); z.side(B.pos, place); const dx = place.x - B.pos.x, dz = place.z - B.pos.z, d = Math.hypot(dx, dz); if (d < .012) { act(ACT.pet); z.pet(); return true; }
    const s = Math.min(d / dt, .3 + d * 1.2, .75); B.yaw = turn(B.yaw, Math.atan2(dx, dz), (1 - Math.exp(-dt * 7)) * clamp(d * 8, 0, 1)); B.vel.set(dx / d * s, 0, dz / d * s); B.pos.addScaledVector(B.vel, dt); return true;
  }
  function think(dt, players, busy) {
    const who = near(players, B.pos.x, B.pos.z); B.met -= dt; B.shy -= dt; B.vel.set(0, 0, 0);
    if (visit(dt, who)) return;
    if (B.act) { if ((B.actT += dt) > LONG[B.act]) { B.act = ACT.none; B.rest = .5 + Math.random() * 1.5; } if (B.act !== ACT.sit && who && who.d < 4) B.yaw = turn(B.yaw, Math.atan2(who.p.x - B.pos.x, who.p.z - B.pos.z), 1 - Math.exp(-dt * 6)); }
    else if (B.path.length) {
      const p = B.path[0], dx = p.x - B.pos.x, dz = p.z - B.pos.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), off = Math.abs(Math.atan2(Math.sin(want - B.yaw), Math.cos(want - B.yaw)));
      if (d < .06) B.path.shift(); else {
        B.yaw = turn(B.yaw, want, 1 - Math.exp(-dt * 7)); const s = Math.min(d / dt, B.speed * clamp(1.25 - off, .1, 1)), nx = B.pos.x + dx / d * s * dt, nz = B.pos.z + dz / d * s * dt;
        if (who && who.d < ROOM + .08 && Math.hypot(nx - who.p.x, nz - who.p.z) < who.d) { if ((B.wait += dt) > 1.2) { B.wait = 0; B.path.length = 0; B.rest = .1; } } else { B.wait = 0; B.vel.set((nx - B.pos.x) / dt, 0, (nz - B.pos.z) / dt); B.pos.x = nx; B.pos.z = nz; }
      }
      if (!B.path.length && !B.wait) B.rest = .5 + Math.random() * 2;
    } else if (B.call) { const d = Math.hypot(B.call.x - B.pos.x, B.call.z - B.pos.z); if (d > 1.4 && B.call.tries-- > 0) wander(players); else if (!busy) { B.call = null; B.met = 12; act(ACT.hop); } }
    else if (who && who.d < 1.6 && B.met < 0) { B.met = 14 + Math.random() * 10; act(Math.random() < .7 ? ACT.wave : ACT.hop); }
    else { if (who && who.d < 1.8) B.yaw = turn(B.yaw, Math.atan2(who.p.x - B.pos.x, who.p.z - B.pos.z), 1 - Math.exp(-dt * 3)); if ((B.rest -= dt) < 0) Math.random() < .1 ? act(ACT.sit) : wander(players); }
    // never stand inside a player: step out of the way, sideways along the furniture if need be
    if (who && who.d < ROOM - .06) { const a = Math.atan2(B.pos.x - who.p.x, B.pos.z - who.p.z), s = Math.min(3.2 * dt, ROOM - .06 - who.d); if (B.act === ACT.sit) B.act = ACT.none; for (const o of [0, .6, -.6, 1.2, -1.2, 1.7, -1.7]) { const x = B.pos.x + Math.sin(a + o) * s, z = B.pos.z + Math.cos(a + o) * s; if (!free(x, z)) continue; B.vel.set((x - B.pos.x) / dt, 0, (z - B.pos.z) / dt); B.pos.x = x; B.pos.z = z; B.path.length = 0; break; } }
  }

  // ---- body: he walks on his long arms like everyone else, with a toddler's wobble
  const fwd = v(), side = v(), H = v(), old = v(), DOWN = v(0, -1, 0); let lastStep = 0;
  function pose(dt, players) {
    B.t += dt; const k = r => 1 - Math.exp(-dt * r), s = SIZE, sp = Math.hypot(B.vel.x, B.vel.z), big = sp / s, age = B.act ? B.actT : 0, bone = monkey.bones;
    fwd.set(Math.sin(B.yaw), 0, Math.cos(B.yaw)); side.set(fwd.z, 0, -fwd.x);
    const hop = B.act === ACT.hop && age < 1.2 ? Math.abs(Math.sin(age / .4 * Math.PI)) : 0, wave = B.act === ACT.wave && age < 2, sit = B.act === ACT.sit && age < LONG[ACT.sit] - .3, pet = B.act === ACT.pet && !!api.friend, y = hop * (calm ? .04 : .15);
    for (const [i, h] of hands.entries()) {
      const other = hands[1 - i], lifted = B.act === ACT.hop && age < 1.2 || wave && i === 1 || sit || pet && i === 1;
      if (lifted) {
        h.up = true; h.u = 1; if (pet) { const c = age % 1.25 / 1.25, down = c < .7; api.friend.stroke(down ? c / .7 : 1 - (c - .7) / .3, H); H.y += (down ? .012 : .012 + Math.sin((c - .7) / .3 * Math.PI) * .05); H.addScaledVector(fwd, -.02); } else if (sit) H.copy(B.pos).addScaledVector(side, h.sx * .17 * s).addScaledVector(fwd, .34 * s).setY(s * .2); else H.copy(B.pos).addScaledVector(side, h.sx * (wave ? .5 + Math.sin(age * 11) * .1 : .42) * s).addScaledVector(fwd, .16 * s).setY(y + s * (wave ? .86 : .8));
        h.pos.lerp(H, k(12)); if (pet) { h.dirTo.copy(fwd); h.dirTo.y = -.15; h.norTo.copy(DOWN); } else if (sit) { h.dirTo.copy(fwd).addScaledVector(side, -h.sx * .5); h.norTo.copy(side).multiplyScalar(-h.sx); } else { h.dirTo.set(0, 1, 0).addScaledVector(side, h.sx * .25); h.norTo.copy(fwd); } h.a.curl = sit ? .5 : .05;
      } else {
        const stride = clamp(.16 + big * .1, .16, .5) * s, dur = clamp(.24 - big * .022, .12, .24);
        H.copy(B.pos).addScaledVector(side, h.sx * .29 * s).addScaledVector(fwd, (.1 + big * .012) * s); old.copy(h.pos).sub(H).setY(0);
        const off = old.length(), behind = sp > .07 ? -(old.x * B.vel.x + old.z * B.vel.z) / sp : off;
        if (h.up || h.u >= 1 && (behind > stride * .5 || off > stride + .12 * s) && (other.u > .62 || off > stride + .3 * s) && B.t - lastStep > dur * .5) { h.up = false; lastStep = B.t; h.from.copy(h.pos); h.u = 0; h.dur = dur; }
        if (h.u < 1) { h.to.copy(H).addScaledVector(B.vel, h.dur * (1 - h.u)); if (sp > .07) h.to.addScaledVector(B.vel, stride * .5 / sp); h.to.y = .032 * s + .004; h.dirTo.copy(fwd).addScaledVector(side, h.sx * .28); h.norTo.copy(DOWN); h.u = Math.min(1, h.u + dt / h.dur); const e = h.u * h.u * (3 - 2 * h.u); h.pos.lerpVectors(h.from, h.to, e); h.pos.y += Math.sin(e * Math.PI) * (.06 + Math.min(.12, big * .04)) * s; }
        h.a.curl = h.u < 1 ? .5 * Math.sin(h.u * Math.PI) : 0;
      }
      h.dir.lerp(h.dirTo, k(16)).normalize(); h.nor.lerp(h.norTo, k(16)).normalize();
    }
    const [l, r] = hands, lift = h => h.u < 1 ? Math.sin(h.u * Math.PI) : 0, breath = calm ? 0 : Math.sin(B.t * 2.6) * .008;
    let hT = sit ? .0 : .115 + (lift(l) + lift(r)) * .035 + breath; if (!sit) for (const h of hands) if (h.u >= 1 && !h.up) { const d = Math.hypot(h.pos.x - B.pos.x - side.x * h.sx * .165 * s, h.pos.z - B.pos.z - side.z * h.sx * .165 * s) / s; hT = Math.min(hT, h.pos.y / s + Math.sqrt(Math.max(.1, .305 - d * d)) - .44); }
    B.h = lerp(B.h, Math.max(hT, .01), k(14)); B.lean = lerp(B.lean || 0, pet ? .5 : sit ? -.12 : Math.min(.3, big * .08), k(9)); B.roll = lerp(B.roll, (lift(l) - lift(r)) * -.17 + (wave ? .1 : 0), k(12));
    root.position.set(B.pos.x, y + B.h * s, B.pos.z); root.rotation.set(0, B.yaw, 0); bone.hips.rotation.set(B.lean * .75, 0, B.roll); bone.chest.rotation.set(B.lean * .35, 0, B.roll * .5);
    // he looks up at whoever is close, or down at the lizard while he pets him
    const mid = pet && api.friend.middle(), who = pet ? { p: { x: mid.x, z: mid.z, eye: -.12 }, d: .3 } : near(players, B.pos.x, B.pos.z), see = who && who.d < 3.2, a = see ? Math.atan2(who.p.x - B.pos.x, who.p.z - B.pos.z) - B.yaw : 0, to = Math.atan2(Math.sin(a), Math.cos(a)), can = see && Math.abs(to) < 1.7;
    B.look = lerp(B.look, can ? clamp(to, -.95, .95) : calm ? 0 : Math.sin(B.t * .6) * .4, k(5)); B.nod = lerp(B.nod, can ? clamp(Math.atan2(who.p.eye - .3, Math.max(.4, who.d)), pet ? -.45 : -.1, .55) : 0, k(5));
    bone.head.rotation.set(-B.lean * 1.05 - B.nod, B.look, -B.roll * 1.2 + (calm ? 0 : Math.sin(B.t * .9) * .06)); monkey.lid = lerp(monkey.lid, sit ? .25 : -.25, k(4));
    root.updateMatrixWorld(true); for (const h of hands) { h.a.target.copy(h.pos); h.a.dir.copy(h.dir); h.a.nor.copy(h.nor); } monkey.solve(dt); monkey.face(dt);
    tag.position.set(B.pos.x, y + .56, B.pos.z);
  }

  // ---- sharing him with a room. The leader sends where he is; everyone sends the newest name they know of.
  const R = { on: false, name: '', rev: 0, lead: false, quiet: 0, last: null, heard: 0, goal: null, lizard: null }, inRange = (n, m) => Number.isFinite(n) && Math.abs(n) <= m;
  const api = {
    monkey, B, friend: null, nav: { free, route, spot, nearest, open }, get leading() { return !R.on || R.lead; }, get lizardAt() { return R.lizard; }, get name() { return R.on && R.rev ? R.name : me.baby; },
    rename(s) { s = cleanName(s); me.baby = s; if (R.on) { R.name = s; R.rev++; } write(); onSave(); },
    come(p) { if (R.on && !R.lead) return; B.call = { x: p.x, z: p.z, tries: 3 }; B.act = ACT.none; B.path.length = 0; }, // run over and hop for joy
    share() { return { b: R.lead ? [B.pos.x, B.pos.z, B.yaw, B.act, B.actId].map(n => Math.round(n * 1000) / 1000).concat(Math.round(performance.now())) : null, lz: R.lead && api.friend ? api.friend.share() : null, c: R.rev ? [R.name, R.rev] : null }; },
    join() { Object.assign(R, { on: true, name: '', rev: 0, lead: false, quiet: 0, last: null, goal: null, lizard: null }); write(); },
    leave() { if (!R.on) return; R.on = false; R.lead = false; R.goal = null; if (B.act === ACT.pet && !B.pal) { act(ACT.none); api.friend?.done(); } B.path.length = 0; B.rest = 1; write(); },
    hear(peers, mine) { // peers: [id, what they shared]
      const now = performance.now(); let boss = null;
      for (const [id, p] of peers) {
        if (Array.isArray(p.c) && Number.isInteger(p.c[1]) && p.c[1] > 0 && p.c[1] < 1e6) { const n = cleanName(p.c[0]); if (p.c[1] > R.rev || p.c[1] === R.rev && n > R.name) { const fresh = R.rev > 0 && R.lead; R.name = n; R.rev = p.c[1]; write(); if (fresh && n) { clearTimeout(R.glee); R.glee = setTimeout(() => { if (!B.call) act(ACT.hop); }, 900); } } }
        const b = p.b; if (Array.isArray(b) && b.length === 6 && inRange(b[0], 9) && inRange(b[1], 36) && b[1] >= F.z0 && inRange(b[2], 1e3) && Number.isInteger(b[3]) && b[3] >= 0 && b[3] <= 4 && Number.isInteger(b[4]) && Number.isFinite(b[5]) && (!boss || id < boss.id)) boss = { id, b, lz: p.lz };
      }
      const key = boss && boss.id + boss.b[5]; if (key && key !== R.last) { R.last = key; R.heard = now; } const live = boss && now - R.heard < 3500; // a leader whose tab went to sleep stops counting
      if (live && !(R.lead && mine < boss.id)) { if (R.lead) { R.lead = false; B.call = B.pal = null; } R.goal = boss.b; const z = boss.lz; if (Array.isArray(z) && z.length === 5 && inRange(z[0], 9) && inRange(z[1], 36) && z[1] >= F.z0 && inRange(z[2], 1e3) && [0, 1, 2].includes(z[3]) && Number.isInteger(z[4])) R.lizard = z; R.quiet = now; }
      else if (!R.lead && now - (R.quiet ||= now) > 1500 + (R.stagger ??= Math.random() * 1500)) { R.lead = true; R.goal = null; if (B.act === ACT.pet) { act(ACT.none); api.friend?.done(); } B.path.length = 0; B.rest = 1; if (!R.rev) { R.name = me.baby; R.rev = 1; write(); } }
    },
    // players: everyone he should notice, as { x, z, eye }. eye: where this player looks from.
    update(dt, players, eye, busy) {
      if (dt <= 0) return; const from = old2.copy(B.pos), inside = players.filter(p => p.x > F.x0 && p.x < F.x1 && p.z > F.z0 && p.z < F.z1);
      if (R.on && !R.lead) { // follow the leader's game
        const g = R.goal; if (g) { const far = Math.hypot(g[0] - B.pos.x, g[1] - B.pos.z) > 2.5, e = far ? 1 : 1 - Math.exp(-dt * 7); B.pos.x += (g[0] - B.pos.x) * e; B.pos.z += (g[1] - B.pos.z) * e; B.yaw = turn(B.yaw, g[2], 1 - Math.exp(-dt * 8)); if (g[4] !== B.actId) { B.actId = g[4]; B.act = g[3]; B.actT = 0; } else if (!g[3]) B.act = ACT.none; if (far) for (const h of hands) h.pos.copy(B.pos); B.vel.copy(B.pos).sub(from).divideScalar(dt).clampLength(0, 3); } else B.vel.set(0, 0, 0); B.actT += dt;
      } else think(dt, inside, busy);
      const away = eye.distanceTo(B.pos); root.visible = away < 18; tag.visible = away < 8; if (!root.visible) return; // too small to see from the jungle, so not worth drawing
      monkey.shells.forEach(m => m.visible = away < 5); pose(dt, inside);
    },
    dress(n) { monkey.shells.forEach(m => m.removeFromParent()); monkey.shells.length = Math.min(n, monkey.shells.length); monkey.shells.forEach(m => monkey.mesh.parent.add(m)); },
    test: { free, route, open, spot, blocked, act, R },
  };
  const old2 = v(); write(); document.fonts?.load?.('bold 40px Nunito').then(write).catch(() => {});
  return api;
}
