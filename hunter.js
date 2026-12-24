// What the Stoker does in Sector B: it walks its rounds, looks where it hears running, chases whoever it has seen, searches when it loses them and gives up.
// It never leaves the dark part: the entry with the warm lamp, the crawlway and the vault are safe, and so is the lobby.
// In a room one player's game moves it and tells the others where it is. Whether it has caught you is decided by your own game.
import * as T from 'three';
import { buildMonster } from './monster.js';
import { S as AREA, ROOMS, GATE } from './sector-plan.js';

const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ease = (dt, r) => 1 - Math.exp(-dt * r), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
export const ROAM = 0, LISTEN = 1, CHECK = 2, ROAR = 3, CHASE = 4, SEARCH = 5, STRETCH = 6, GRAB = 7, LEAVE = 8;
const SPEED = { [ROAM]: 1.35, [LISTEN]: 0, [CHECK]: 2, [ROAR]: 0, [CHASE]: 4.3, [SEARCH]: 1.7, [STRETCH]: 0, [GRAB]: 0, [LEAVE]: 2.1 }; // metres a second. You walk 3.1 and sprint 5.4
const IN_VR = .74, SIGHT = 15, EARS = 10, REACH = 1.15, HIGH = 2, TIRED = 22; // slower after someone in VR, how far it sees and hears running, how far and how high it can grab, and how many seconds it can chase
const LAIR = [-45.9, 34.2], ROUNDS = [[-44, 32.8], [-39.5, 35], [-45.2, 40.3], [-47.3, 44.2], [-40, 48.8], [-44, 49.8], [-35, 37], [-34.6, 42.4], [-23, 36.6], [-22.4, 42.4], [-17, 37.3], [-19, 33.3], [-23, 30], [-33.4, 29.4], [-33.8, 48.7], [-24.6, 51.3], [-15.4, 51.3], [-22.7, 56.4], [-31.6, 56.6], [-16.6, 59.4], [-28, 59.6], [-25.3, 42.6], [-20, 46.2]].map(([x, z], i) => ({ x, z, y: i > 20 ? 3.2 : 0 }));
const inside = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
export const safe = (x, z) => x > ROOMS.entry.x0 - .1 && z < ROOMS.entry.z1 + .2 || inside(ROOMS.crawl, x, z, .15) || z > GATE.z + .1 && x < ROOMS.gate.x1 + .3 || x > AREA.x1 || z < AREA.z0 || z > AREA.z1 || x < AREA.x0;

// ---- where it can walk: a grid over the floor and another over the catwalks, joined by the ramp
export function buildPaths(B) {
  const c = .3, W = Math.ceil((AREA.x1 - AREA.x0) / c), H = Math.ceil((AREA.z1 - AREA.z0) / c), N = W * H, free = new Uint8Array(N * 2), DECK = 3.2, [A0, A1] = B.planks[0], ramp = [{ x: A0[0] - .75, y: 0, z: A0[2] }, { x: A1[0] + .7, y: DECK, z: A1[2] }];
  const X = i => AREA.x0 + (i % W + .5) * c, Z = i => AREA.z0 + (Math.floor(i % N / W) + .5) * c, cell = (x, z, up) => { const i = Math.floor((x - AREA.x0) / c), j = Math.floor((z - AREA.z0) / c); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i + (up ? N : 0); };
  const decks = B.boxes.filter(b => Math.abs(b.y1 - DECK) < .01 && b.y1 - b.y0 < .15), low = B.boxes.filter(b => b.y0 < 1.75 && b.y1 > .3), high = B.boxes.filter(b => b.y0 < DECK + 1.6 && b.y1 > DECK + .2);
  low.push({ x0: A0[0], x1: -28.3, z0: 44.1, z1: 45.4 }); // under the ramp
  for (let i = 0; i < N; i++) {
    const x = X(i), z = Z(i), hit = (b, r) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) < r; if (safe(x, z)) continue;
    free[i] = low.some(b => hit(b, .42)) || B.posts.some(p => p.top > .3 && Math.hypot(p.x - x, p.z - z) < p.r + .42) ? 0 : 1; free[i + N] = decks.some(b => hit(b, .02)) && !high.some(b => hit(b, .36)) ? 1 : 0;
  }
  // only what can be walked to counts
  const from = [cell(...LAIR)], seen = new Uint8Array(N * 2), R = ramp.map((p, i) => near(p.x, p.z, i, free)); seen[from[0]] = 1; const step = [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W], open = (i, d) => { const a = i % N % W, j = i + d, b = j % N % W; return j >= 0 && Math.floor(i / N) === Math.floor(j / N) && j < N * 2 && Math.abs(a - b) < 2 && free[j]; };
  const links = (i, fn) => { for (let k = 0; k < 8; k++) { const d = step[k]; if (!open(i, d) || k > 3 && !(open(i, Math.abs(d) > W ? Math.sign(d) * W : d > 0 ? W : -W) && open(i, d - (Math.abs(d) > W ? Math.sign(d) * W : d > 0 ? W : -W)))) continue; fn(i + d, k > 3 ? 1.414 : 1); } if (i === R[0]) fn(R[1], 24); if (i === R[1]) fn(R[0], 24); };
  while (from.length) links(from.pop(), j => { if (!seen[j]) { seen[j] = 1; from.push(j); } });
  function near(x, z, up, ok, r = 9) { const i = cell(x, z, up); if (i >= 0 && ok[i]) return i; let best = -1, D = 1e9; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const j = cell(x + a * c, z + b * c, up); if (j < 0 || !ok[j]) continue; const d = a * a + b * b; if (d < D) { D = d; best = j; } } return best; }
  const at = i => ({ x: X(i), y: i < N ? 0 : DECK, z: Z(i) });
  // Can it go straight there?
  function clear(a, b) { if (Math.abs(a.y - b.y) > .5) return false; const up = a.y > 1.6, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .15); for (let i = 0; i <= n; i++) { const j = cell(lerp(a.x, b.x, i / (n || 1)), lerp(a.z, b.z, i / (n || 1)), up); if (j < 0 || !seen[j]) return false; } return true; }
  const cost = new Float32Array(N * 2), came = new Int32Array(N * 2), mark = new Uint32Array(N * 2); let round = 0, heap = [];
  const push = (f, i) => { let k = heap.push([f, i]) - 1; while (k) { const p = k - 1 >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let k = 0; for (;;) { let m = 2 * k + 1; if (m >= heap.length) break; if (heap[m + 1]?.[0] < heap[m][0]) m++; if (heap[k][0] <= heap[m][0]) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return t; };
  // The way from a to b as a few points. end: how close to b it gets
  function find(a, b) {
    const s = near(a.x, a.z, a.y > 1.6, seen), g = near(b.x, b.z, b.y > 2.6 && near(b.x, b.z, 1, seen, 3) >= 0, seen, 12); if (s < 0 || g < 0) return null; round++; heap.length = 0; cost[s] = 0; came[s] = -1; mark[s] = round; const G = at(g), h = i => (Math.hypot(X(i) - G.x, Z(i) - G.z) + (i < N) !== (g < N) * 4) / c; push(0, s); let ok = false;
    while (heap.length) { const [f, i] = pop(); if (i === g) { ok = true; break; } if (f > cost[i] + h(i) + .01) continue; links(i, (j, w) => { const q = cost[i] + w; if (mark[j] === round && cost[j] <= q) return; mark[j] = round; cost[j] = q; came[j] = i; push(q + h(j), j); }); }
    if (!ok) return null; const raw = []; for (let i = g; i >= 0; i = came[i]) raw.push(at(i)); raw.reverse(); raw[0] = { x: a.x, y: a.y, z: a.z }; const out = [raw[0]]; for (let i = 0; i < raw.length - 1;) { let j = Math.min(raw.length - 1, i + 60); while (j > i + 1 && !clear(raw[i], raw[j])) j--; out.push(raw[j]); i = j; } return { points: out.slice(1), end: Math.hypot(G.x - b.x, G.z - b.z), length: cost[g] * c, up: G.y };
  }
  const point = (x, z, up = 0) => { const i = near(x, z, up, seen, 14); return i < 0 ? null : at(i); };
  return { find, clear, point, seen, W, H, N, cell, at };
}

export async function buildHunter(scene, B) {
  const M = await buildMonster(B.U), paths = buildPaths(B), group = new T.Group(); B.group.add(M.root, group); const tex = (stops, w = 64) => { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), k = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); stops.forEach(([a, s]) => k.addColorStop(a, s)); g.fillStyle = k; g.fillRect(0, 0, w, w); return new T.CanvasTexture(c); };
  const glow = tex([[0, '#fff'], [.25, '#ffffff70'], [1, '#ffffff00']]), puff = tex([[0, '#ffffffb0'], [.6, '#ffffff40'], [1, '#ffffff00']]);
  const eyes = [1, -1].map(s => { const e = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffa040, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); e.side = s; group.add(e); return e; });
  const smoke = Array.from({ length: 10 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: puff, color: 0x3a3634, transparent: true, opacity: .3, depthWrite: false })); s.i = i; s.age = i / 10; s.from = v(); group.add(s); return s; });
  const N = 22, sp = new Float32Array(N * 3), sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); const sparks = new T.Points(sg, new T.PointsMaterial({ color: 0xff8a2a, size: .022, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); sparks.frustumCulled = false; sparks.bits = Array.from({ length: N }, () => ({ p: v(), d: v(), a: 1, l: 1 })); group.add(sparks);
  const shade = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex([[0, '#000000c8'], [.45, '#00000080'], [1, '#00000000']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); group.add(shade);
  // everything goes dark when it has you. Drawn straight over the picture, so it covers both eyes in a headset
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(.012,.008,.006,k);}', transparent: true, depthTest: false, depthWrite: false })); veil.frustumCulled = false; veil.renderOrder = 99; veil.visible = false; scene.add(veil);
  return { M, paths, lamps: B.lamps3, group, eyes, smoke, sparks, shade, veil };
}

export function createHunter({ H, U, sound, calm, los, tell }) {
  const { M, paths } = H, w = M.want, S = { on: false, state: ROAM, t: 0, host: true, me: '', target: '', held: 0, chased: false, near: 99, fear: 0, caught: 0, out: false, rest: 0 }, pos = v(), look = v(), last = v(), eye = v(), tmp = v(), tmp2 = v(), minds = new Map(), news = new Map(); w.calm = calm;
  let yaw = 0, path = null, plan = 0, wait = 0, seq = 0, empty = 0, lostFor = 0, spots = [], quietT = 0, breathT = 2, scrapeT = 12, chaseT = 0, sprint = 0, aim = null, told = 0, immune = 0;
  const go = (state, t = 0) => { S.state = state; S.t = 0; wait = t; path = null; plan = 0; };
  function reset() { pos.set(LAIR[0], 0, LAIR[1]); yaw = -Math.PI / 2; M.place(pos.x, 0, pos.z, yaw); go(ROAM, 22); S.target = ''; S.rest = 0; quietT = 0; minds.clear(); news.clear(); S.caught = 0; } reset();
  const say = (name, vol, o = {}) => { if (S.hear) sound.play(name, { at: M.spot('head', tmp2).toArray(), vol, to: 'sector', ref: 3, ...o }); };
  M.onStep = (p, speed, arm) => { if (!S.hear) return; const d = p.distanceTo(S.ear); sound.play('monster_step', { at: [p.x, p.y, p.z], vol: (arm ? .3 : .5) + Math.min(.4, speed * .09), rate: arm ? 1.12 : 1, to: 'sector', ref: 3 }); if (d < 7) S.thump?.((1 - d / 7) * .5); };

  // ---- walking. It turns before it runs, and slows down in corners
  function walk(dt, to, speed) {
    plan -= dt; if (!to) { sprint += (0 - sprint) * ease(dt, 7); return true; } if (paths.clear(pos, to)) path = { points: [{ x: to.x, y: pos.y > 1.6 ? 3.2 : 0, z: to.z }], end: 0 }; else if (!path || plan < 0) { path = paths.find(pos, to); plan = S.state === CHASE ? .45 : 2.5; }
    if (!path?.points.length) return true; const p = path.points[0], dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), off = turn(want - yaw); yaw += clamp(off, -dt * (3 + speed * 1.1), dt * (3 + speed * 1.1)); const k = speed * clamp(1.35 - Math.abs(off) * .85, .12, 1); sprint += (k - sprint) * ease(dt, k > sprint ? 2.6 : 7);
    const m = Math.min(d, sprint * dt), y0 = pos.y; if (d > .001) { pos.x += dx / d * m; pos.z += dz / d * m; pos.y = d > .05 && Math.abs(p.y - y0) > .01 ? y0 + (p.y - y0) * m / d : p.y; } if (d - m < .08) { path.points.shift(); if (!path.points.length) return true; } return false;
  }
  const face = (dt, p, r = 4) => { const off = turn(Math.atan2(p.x - pos.x, p.z - pos.z) - yaw); yaw += clamp(off, -dt * r, dt * r); return Math.abs(off); };
  // ---- eyes and ears. Being seen takes a moment, longer far away, in the dark behind something, or when you hold still
  function sense(dt, who) {
    let best = null; for (const id of minds.keys()) if (!who.some(q => q.id === id)) minds.delete(id); M.spot('head', eye, 0, .06, .2); const way = M.yaw + Math.atan2(Math.sin(turn(Math.atan2(look.x - pos.x, look.z - pos.z) - yaw)), Math.cos(turn(Math.atan2(look.x - pos.x, look.z - pos.z) - yaw))) * .7;
    for (const q of who) {
      let m = minds.get(q.id); if (!m) minds.set(q.id, m = { know: 0, was: q.pos.clone(), pace: 0, seen: false }); if (dt > 0) { const s = m.was.distanceTo(q.pos) / dt; m.pace += (Math.min(s, 9) - m.pace) * ease(dt, 6); } m.was.copy(q.pos); m.seen = false; if (q.safe) { m.know = Math.max(0, m.know - dt * .6); continue; }
      const dx = q.pos.x - pos.x, dz = q.pos.z - pos.z, d = Math.hypot(dx, dz), a = Math.abs(turn(Math.atan2(dx, dz) - way)); tmp.copy(q.pos); tmp.y += .45; const see = d < SIGHT && (a < 1.15 || d < 2.2) && los(eye, tmp); m.d = d; if (see) { m.seen = true; m.know += dt * (.25 + 1.5 * (1 - d / SIGHT)) * (m.pace > .5 ? 1 : .55) * (q.lamp ? 1.35 : 1); }
      const loud = m.pace > (q.vr ? 3.4 : 4.1) && d < EARS; if (loud && m.know < .7) m.know += dt * .8 * (1 - d / EARS / 1.4); if (!see && !loud) m.know -= dt * .11; m.know = clamp(m.know, 0, 1.2); if (!best || m.know - m.d * .01 > best.m.know - best.m.d * .01) best = { q, m };
    } return best;
  }
  // ---- what to do next. Only runs in the game of whoever moves it
  function think(dt, who) {
    S.t += dt; S.rest = Math.max(0, S.rest - dt); quietT += dt; const best = S.rest > 0 ? (sense(dt, who), null) : sense(dt, who), hunt = who.find(q => q.id === S.target), mind = minds.get(S.target); let to = null, speed = SPEED[S.state];
    const far = (p, away) => who.reduce((a, q) => Math.min(a, Math.hypot(q.pos.x - p.x, q.pos.z - p.z)), 99) * (away ? 1 : -1), start = q => { S.target = q.id; last.copy(q.pos); quietT = 0; go(ROAR); };
    if (S.state !== CHASE && S.state !== ROAR && S.state !== GRAB && S.state !== STRETCH && best) { if (best.m.know >= 1) start(best.q); else if (best.m.know > .4 && (S.state === ROAM || S.state === SEARCH && best.m.know > .6)) { last.copy(best.q.pos); S.target = best.q.id; go(LISTEN); say('monster_growl', .5); } }
    switch (S.state) {
      case ROAM: if (wait > 0) { wait -= dt; break; } if (!aim) { // the longer it has been quiet, the nearer to someone its rounds take it
        const list = ROUNDS.filter(p => Math.hypot(p.x - pos.x, p.z - pos.z) > 4).map(p => { const d = -far(p, false), want = quietT < 18 ? 22 : quietT < 40 ? 11 : 4; return { p, s: Math.abs(d - want) + Math.random() * 7 }; }).sort((a, b) => a.s - b.s); aim = paths.point(list[0].p.x, list[0].p.z, list[0].p.y > 1 ? 1 : 0); path = null; }
        to = aim; break;
      case LISTEN: look.copy(last); look.y += .6; face(dt, last, 2.4); if (S.t > 1.5) go(CHECK); break;
      case CHECK: to = last; if (S.t > 14) go(SEARCH); break;
      case ROAR: if (hunt) { last.copy(hunt.pos); look.copy(hunt.pos); look.y += .5; face(dt, hunt.pos, 5); } if (S.t > 1.15) { go(CHASE); chaseT = 0; lostFor = 0; } break;
      case CHASE: {
        chaseT += dt; if (!hunt) { go(LEAVE); break; } if (hunt.safe) { lostFor += dt; if (pos.distanceTo(last) < 1.4 || lostFor > 2.5) { look.copy(hunt.pos); go(LISTEN); wait = -1; S.rest = 9; say('monster_growl', .7); break; } } else if (mind?.seen || mind?.d < 3) { last.copy(hunt.pos); lostFor = 0; } else { lostFor += dt; if (lostFor < .9) last.copy(hunt.pos); if (lostFor > 4.5) { spots = null; go(SEARCH); break; } }
        if (chaseT > TIRED) { go(LEAVE); break; } speed *= (hunt.vr ? IN_VR : 1) * (chaseT < 1 ? .85 : 1) * (chaseT > TIRED - 5 ? .8 : 1); to = last; look.copy(hunt.pos); look.y += .5; const flat = Math.hypot(hunt.pos.x - pos.x, hunt.pos.z - pos.z), up = hunt.pos.y - pos.y; if (flat < .85 && Math.abs(up) < HIGH) speed = 0;
        if (flat < 2.6 && up > HIGH - .1 && (!path || path.end > 1 || Math.abs((path.up ?? 0) - pos.y) < 1 && path.points.length < 2)) { sprint *= .5; go(STRETCH); } break;
      }
      case STRETCH: if (!hunt || hunt.safe) { go(SEARCH); break; } look.copy(hunt.pos); look.y += .4; face(dt, hunt.pos, 4); if (hunt.pos.y - pos.y < HIGH - .3 || Math.hypot(hunt.pos.x - pos.x, hunt.pos.z - pos.z) > 4) { go(CHASE); chaseT = 6; } else if (S.t > 6.5) { S.rest = 14; go(LEAVE); } break; // you are too high up for it
      case SEARCH: if (!spots?.length) { if (S.t > .1 && spots) { S.rest = 4; spots = null; go(ROAM, .5); aim = null; quietT = 20; break; } spots = [{ x: last.x, y: last.y > 2.6 ? 3.2 : 0, z: last.z }, ...[...ROUNDS].sort((a, b) => Math.hypot(a.x - last.x, a.z - last.z) - Math.hypot(b.x - last.x, b.z - last.z)).slice(0, 4).sort(() => Math.random() - .5).slice(0, 2)].map(p => paths.point(p.x, p.z, p.y > 1 ? 1 : 0)).filter(Boolean); if (!spots.length) { go(ROAM); break; } }
        if (wait > 0) { wait -= dt; if (wait <= 0) spots.shift(); } else to = spots[0]; break;
      case GRAB: if (hunt) face(dt, hunt.pos, 9); if (S.t > 1.7) { S.rest = 20; quietT = 0; go(LEAVE); } break;
      case LEAVE: if (!aim) { const l = ROUNDS.map(p => ({ p, s: Math.min(24, far(p, true)) + Math.random() * 5 })).sort((a, b) => b.s - a.s); aim = paths.point(l[0].p.x, l[0].p.z, l[0].p.y > 1 ? 1 : 0); path = null; } to = aim; if (S.t > 30) aim = null, go(ROAM); break;
    }
    if (S.state !== ROAM && S.state !== LEAVE) aim = null; const there = walk(dt, to, speed);
    if (there && to) { if (S.state === ROAM) { aim = null; wait = 1.5 + Math.random() * 2.5; } else if (S.state === LEAVE) { aim = null; go(ROAM, 3); } else if (S.state === CHECK) { spots = null; go(SEARCH); } else if (S.state === SEARCH) { if (S.sniffed !== spots[0]) { S.sniffed = spots[0]; say('monster_sniff', .6); } wait = 2.6; } }
  }

  // ---- telling the others
  const r2 = x => Math.round(x * 100) / 100, okay = m => Array.isArray(m) && m.length === 10 && typeof m[9] === 'string' && m[9].length < 60 && m.slice(0, 9).every(n => Number.isFinite(n) && Math.abs(n) < 1e7) && m[4] >= 0 && m[4] <= LEAVE && Number.isInteger(m[4]) && !safe(m[0], m[2]) && Math.abs(m[1]) < 4;
  function share() { return { mo: S.on && S.host && S.present ? [r2(pos.x), r2(pos.y), r2(pos.z), r2(yaw), S.state, r2(look.x), r2(look.y), r2(look.z), seq = (seq + 1) % 1e6, S.target] : null, mg: S.caught > 0 && S.caught < 1.4 ? 1 : null }; }
  function hear(peers, me) { S.me = me; const now = performance.now(), here = new Set(); for (const [id, p] of peers) { here.add(id); let n = news.get(id); if (!n) news.set(id, n = { at: 0, m: null, seq: -1, grab: false, t: 0, alive: 0, since: 0, here: false }); n.grab = p.mg === 1; if (p.t !== n.t) { n.t = p.t; n.alive = now; } n.here = Array.isArray(p.p) && p.p[0] < AREA.x1 && p.p[0] > AREA.x0 && p.p[2] > AREA.z0 && p.p[2] < AREA.z1 && p.p[1] < AREA.top; if (okay(p.mo)) { if (p.mo[8] !== n.seq) { n.old = n.m; n.gap = Math.min(.4, (now - n.at) / 1000); n.at = now; n.seq = p.mo[8]; n.m = p.mo; } } else n.m = null; } for (const id of news.keys()) if (!here.has(id)) news.delete(id); }

  // ---- every frame. who: everyone in Sector B, me first. ear: where I listen. Returns nothing; S.caught and S.fear say how it stands
  function update(dt, { inside: present, visible, who, ear, vr }) {
    if (S.caught) { S.caught += dt; if (S.caught > 1.4 && !S.out) S.out = true; if (S.caught > 2.4) { S.caught = 0; S.out = false; immune = 4; } }
    const now = performance.now(); S.present = present; S.ear = ear; S.hear = present && visible; immune = Math.max(0, immune - dt); 
    // whoever in here comes first in the list moves it. Someone whose game has gone quiet, such as a tab in the background, is passed over
    let first = false, lead = null; for (const [id, n] of news) { const fresh = n.m && now - n.at < 1500; if (n.here && now - n.alive < 1500 && id < S.me) { n.since ||= now; if (fresh || now - n.since < 2000) first = true; } else n.since = 0; if (fresh && (!lead || id < lead[0])) lead = [id, n]; }
    
    const was = S.host; S.host = present && !first; S.on = !!who.length || !!lead; if (S.host && !was) { const p = paths.point(pos.x, pos.z, pos.y > 1.6 ? 1 : 0); if (p) pos.set(p.x, p.y, p.z); path = aim = null; minds.clear(); if (S.state === GRAB) go(LEAVE); }
    if (!S.on) { empty += dt; if (empty > 6 && empty < 1e6) { if (!S.caught) reset(); empty = 1e6; } S.fear = 0; hide(); veil(dt); return; } if (empty) empty = 0;
    if (S.host) { const st = S.state; for (const [id, n] of news) if (n.grab && S.state !== GRAB && !S.rest && who.some(q => q.id === id)) { S.target = id; go(GRAB); } think(dt, who); if (st !== S.state) changed(st); }
    else if (lead) { const [id, n] = lead, m = n.m, k = Math.min(.25, (now - n.at) / 1000), o = n.old && n.gap > .02 ? n.old : m, vx = (m[0] - o[0]) / (n.gap || 1), vz = (m[2] - o[2]) / (n.gap || 1), fast = Math.hypot(vx, vz) < 8 ? 1 : 0; tmp.set(m[0] + vx * k * fast, m[1], m[2] + vz * k * fast); if (tmp.distanceTo(pos) > 4) pos.copy(tmp); else pos.lerp(tmp, ease(dt, 11)); yaw += turn(m[3] - yaw) * ease(dt, 10); look.set(m[5], m[6], m[7]); if (!(S.caught > 0)) S.target = m[9]; if (m[4] !== S.state && !(S.caught > 0)) { const st = S.state; S.state = m[4]; S.t = 0; changed(st); } S.t += dt; }
    const me = present ? who[0] : null, d = me ? Math.hypot(me.pos.x - pos.x, me.pos.z - pos.z) : 99; S.near = d;
    // ---- has it got you?
    if (me && !me.safe && !S.caught && !immune && !S.out && S.state === CHASE && d < REACH && me.pos.y - pos.y < HIGH && me.pos.y - pos.y > -1 && los(tmp.copy(pos).setY(pos.y + 1), tmp2.copy(me.pos).setY(me.pos.y + .45))) { S.caught = .001; S.target = S.me; if (S.host) go(GRAB); else { S.state = GRAB; S.t = 0; } say('monster_catch', .8, { ref: 5 }); S.thump?.(1, 300); }
    // ---- how it looks
    const st = S.state, run = st === CHASE, busy = st === CHECK || st === SEARCH; w.four = run ? 1 : st === LEAVE ? .75 : st === CHECK ? .55 : 0; w.low = tight(pos) ? 1 : 0; w.sniff = st === SEARCH && M.speed < .3 ? 1 : 0; w.tall = st === STRETCH ? 1 : 0; w.jaw = st === ROAR ? smoothstep(S.t, .25, .5) * (1 - smoothstep(S.t, .9, 1.3)) + .15 : run ? .55 : st === GRAB ? .9 : st === STRETCH ? .4 : busy ? .2 : .08; w.heat = st === ROAR || run || st === GRAB ? 1.35 : busy || st === STRETCH ? .95 : st === LISTEN ? .8 : st === LEAVE ? .4 : .55; w.sway = st === SEARCH ? 1.3 : 1;
    const prey = who.find(q => q.id === S.target) ?? (S.caught ? me : null); w.reach = st === GRAB ? smoothstep(S.t, 0, .22) * (1 - smoothstep(S.t, 1.3, 1.6)) : 0; if (st === GRAB && prey) { if (!S.out || prey !== me) w.grab.copy(prey.pos).setY(prey.pos.y + .5); w.look = w.grab; } else w.look = run || st === ROAR || st === LISTEN || st === STRETCH ? look : null;
    M.pos.copy(pos); M.yaw = yaw; M.root.visible = visible && (!me || tmp.copy(pos).distanceTo(ear) < 40); H.group.visible = M.root.visible; M.update(Math.min(dt, .05)); shine(dt); dress(dt, ear); noise(dt);
    U.uQ.value.copy(M.spot('chest', tmp, 0, .04, .36)); const f = M.now.heat * (.9 + .1 * Math.sin(M.t * 9) * Math.sin(M.t * 5.3)); U.uQc.value.setRGB(1, .30, .06).multiplyScalar(M.root.visible ? 1.5 * f : 0);
    const mine = S.target === S.me || !news.size; S.fear += ((!me ? 0 : (run || st === ROAR || st === GRAB) && mine ? 1 : me.safe ? .12 : Math.max((run || st === ROAR) && d < 16 ? .7 : 0, busy || st === LISTEN || st === STRETCH ? .5 * smoothstep(18 - d, 2, 10) : 0, .5 * (1 - smoothstep(d, 4, 13)))) - S.fear) * ease(dt, 2.2); veil(dt);
  }
  function changed(from) { const st = S.state, mine = S.present && (S.target === S.me || !news.size); if (from === CHASE && st !== STRETCH && st !== GRAB && mine) S.gone = true; if (st === ROAR || st === CHASE && from !== ROAR && from !== STRETCH) say('monster_roar', .8, { ref: 5 }); if (st === STRETCH) say('monster_growl', .7); if (st === ROAR && mine && told++ < 3) tell(told === 1 ? 'It saw you! Run to the crawlway or the entry' : 'RUN!'); }
  const LOW = [[-21.5, -20.1, 30.6, 32.4], [-31, -29.6, 28.5, 30.2], [-37, -35.6, 28.5, 30.2], [-34.7, -32.9, 46.4, 48]], tight = p => LOW.some(([a, b, c, d]) => p.x > a && p.x < b && p.z > c && p.z < d);
  function noise(dt) { if (!S.hear || S.near > 24) return; breathT -= dt; if (breathT < 0) { breathT = S.state === CHASE ? 1.7 : 3.6 + Math.random() * 1.5; if (S.state !== ROAR && S.state !== GRAB) say('monster_breath', S.state === CHASE ? .55 : .4, { rate: S.state === CHASE ? 1.35 : 1, ref: 2 }); } scrapeT -= dt; if (scrapeT < 0) { scrapeT = 11 + Math.random() * 16; if (S.state === ROAM && M.speed > .4) say('monster_scrape', .4, { ref: 4 }); } }
  // ---- eyes, smoke, sparks and shadow
  function dress(dt, ear) {
    if (!M.root.visible) return; for (const e of H.eyes) { M.spot('head', e.position, e.side * .050, .074, .205); const s = .10 + .10 * M.now.heat; e.scale.setScalar(s * (1 + .02 * Math.min(12, tmp.copy(e.position).distanceTo(ear)))); tmp2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); e.material.opacity = clamp(tmp2.dot(tmp.copy(ear).sub(e.position).normalize()) * 1.8, 0, 1) * .8; }
    for (const s of H.smoke) { s.age += dt / 2.6; if (s.age >= 1) { s.age %= 1; M.spot('chest', s.from, ...(s.i % 2 ? [.215, .73, -.35] : [-.175, .56, -.32])); } s.position.copy(s.from); s.position.y += s.age * 1.3; s.position.x += Math.sin(s.i * 2 + M.t * .8) * .12 * s.age; s.scale.setScalar(.14 + s.age * .75); s.material.opacity = .34 * Math.sin(Math.PI * Math.min(1, s.age * 1.05 + .04)) * (.5 + .5 * M.now.heat); }
    const P = H.sparks.geometry.attributes.position; H.sparks.bits.forEach((b, i) => { b.a += dt / b.l; if (b.a >= 1) { b.a = 0; b.l = .5 + Math.random() * 1.1 / (.5 + M.now.heat); if (i % 3) M.spot('chest', b.p, (Math.random() - .5) * .3, .04 + (Math.random() - .5) * .3, .34); else M.spot('chest', b.p, .215, .73, -.35); b.d.set((Math.random() - .5) * .5, .4 + Math.random() * .7, (Math.random() - .5) * .5); } b.p.addScaledVector(b.d, dt); b.d.y -= dt * .25; P.setXYZ(i, b.p.x, b.p.y, b.p.z); }); P.needsUpdate = true; H.sparks.material.opacity = clamp(M.now.heat, 0, 1);
    H.shade.position.set(pos.x + Math.sin(yaw) * .25 * M.now.four, pos.y + .012, pos.z + Math.cos(yaw) * .25 * M.now.four); H.shade.rotation.y = yaw; H.shade.scale.set(1.7, 1, 1.8 + M.now.four * .7);
  }
  // The baked light only knows the walls, so the two lamps that reach it best shine on it from where they hang
  const suns = [0, 1].map(() => ({ way: v(0, 1, 0), c: new T.Color(0) })); let sunT = 0;
  function shine(dt) {
    sunT -= dt; if (sunT < 0) { sunT = .15; const mid = tmp.copy(pos).setY(pos.y + 1.4), top = H.lamps.map(l => ({ l, k: l.power / (1 + ((l.x - mid.x) ** 2 + (l.y - mid.y) ** 2 + (l.z - mid.z) ** 2) * .16) })).sort((a, b) => b.k - a.k).filter((q, i) => i < 6 && los(mid, tmp2.set(q.l.x, q.l.y - .25, q.l.z))); suns.forEach((s, i) => { const q = top[i]; s.c.setRGB(...(q ? q.l.c : [0, 0, 0])).multiplyScalar(q ? q.k * .22 : 0); if (q) s.way.set(q.l.x, q.l.y, q.l.z).sub(mid).normalize(); }); }
    suns.forEach((s, i) => { M.look.uSun.value[i].lerp(s.way, ease(dt, 5)); M.look.uSunC.value[i].lerp(s.c, ease(dt, 5)); });
  }
  function hide() { M.root.visible = H.group.visible = false; U.uQc.value.setScalar(0); }
  function veil() { const c = S.caught, k = c ? smoothstep(c, .75, 1.3) * (1 - smoothstep(c, 1.6, 2.4)) : 0; H.veil.visible = k > 0; H.veil.material.uniforms.k.value = k; }
  return { S, update, share, hear, reset, go, pos, get yaw() { return yaw; }, set yaw(a) { yaw = a; }, minds, model: M, paths, leave() { news.clear(); S.me = ''; } };
}
