// What a monster does: the Stoker in Sector B, the skull monster in the forest of Level 2 and Mayday in the big forest of Level 3 (each has a `map`, below, in hollow.js or in pines.js, that says where it lives).
// It walks its rounds, looks where it hears running, chases whoever it has seen, searches when it loses them and gives up.
// It never leaves the dark part: the entry with the warm lamp, the crawlway and the vault are safe, and so is the lobby.
// In a room one player's game moves it and tells the others where it is. Whether it has caught you is decided by your own game.
import * as T from 'three';
import { buildMonster, MEAL } from './monster.js';
import { S as AREA, ROOMS, GATE, inSector } from './sector-plan.js';
import { inHollow } from './hollow-plan.js';
import { inPines } from './pines-plan.js';
import { inTown } from './town-plan.js';
import { inArenas } from './arena-plan.js';
import { inCarnival } from './carnival-plan.js';
import { inFrost } from './frost-plan.js';
import { inMoon } from './moon-plan.js';
import { inSea } from './sea-plan.js';
import { SKILLS, LEAP, HOP, stage } from './skills-plan.js';

const { clamp, lerp, smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ease = (dt, r) => 1 - Math.exp(-dt * r), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
export const ROAM = 0, LISTEN = 1, CHECK = 2, ROAR = 3, CHASE = 4, SEARCH = 5, STRETCH = 6, GRAB = 7, LEAVE = 8, REEL = 9, CREEP = 10, CAST = 11, STUN = 12; // CAST: he uses his special ability (skills-plan.js). STUN: the quake (quake.js) hit him, and he sees stars
export const STUNNED = 6; // seconds
const SPEED = { [ROAM]: 1.7, [LISTEN]: 0, [CHECK]: 3, [ROAR]: 0, [CHASE]: 6, [SEARCH]: 2.3, [STRETCH]: 0, [GRAB]: 0, [LEAVE]: 3, [REEL]: 0, [CREEP]: 0, [CAST]: 0, [STUN]: 0 }; // metres a second. You walk 3.1 and sprint 5.4
const THINK = 2; // milliseconds a picture that it may spend on finding its way
const CREEPS = [.8, 2.4], VOICE = [6, 30]; // how fast it walks towards a voice, from a murmur to a shout, and from how far away it hears them
const IN_VR = .74, REACH = 1.15, HIGH = 2, SENSES = { sight: 15, ears: 10, tired: 24, seen: 40, wide: 1 }; // slower after someone in VR, how far and how high it can grab, how far it sees and hears running, how many seconds it can chase, how far away you still see it, and how much further than usual it can be heard and feared. A map can have its own
const LAIR = [-45.9, 34.2], ROUNDS = [[-44, 32.8], [-39.5, 35], [-45.2, 40.3], [-47.3, 44.2], [-40, 48.8], [-44, 49.8], [-35, 37], [-34.6, 42.4], [-23, 36.6], [-22.4, 42.4], [-17, 37.3], [-19, 33.3], [-23, 30], [-33.4, 29.4], [-33.8, 48.7], [-24.6, 51.3], [-15.4, 51.3], [-22.7, 56.4], [-31.6, 56.6], [-16.6, 59.4], [-28, 59.6], [-25.3, 42.6], [-20, 46.2], [-25.3, 36]].map(([x, z], i) => ({ x, z, y: i > 20 ? 3.2 : 0 }));
const inside = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
export const safe = (x, z) => x > ROOMS.entry.x0 - .1 && z < ROOMS.entry.z1 + .2 || inside(ROOMS.crawl, x, z, .15) || z > GATE.z + .1 && x < ROOMS.gate.x1 + .3 || x > AREA.x1 || z < AREA.z0 || z > AREA.z1 || x < AREA.x0;

const LOW = [[-21.5, -20.1, 30.6, 32.4], [-31, -29.6, 28.5, 30.2], [-37, -35.6, 28.5, 30.2], [-34.7, -32.9, 46.4, 48]]; // doorways it has to duck through
// Where the Stoker lives. deck: how high the catwalks are. keys: the names its news travels under. run: how it moves about
export const SECTOR = { area: AREA, lair: LAIR, rounds: ROUNDS, safe, block: () => false, posts: B => B.posts, deck: 3.2, planks: true, height: () => 0, tight: p => LOW.some(([a, b, c, d]) => p.x > a - .5 && p.x < b + .5 && p.z > c - .5 && p.z < d + .5), keys: ['mo', 'mg', 'mb'], crawls: false, pace: 1, hint: 'It saw you! Run to the crawlway or the entry' };

// ---- where it can walk: a grid over the floor and another over the catwalks, joined by the ramp
export function buildPaths(B, map = SECTOR) {
  const { area: AREA, lair: LAIR, safe } = map, c = map.cell ?? .3, [SLIM, ROOM] = map.girth ?? [.42, .78], // cells, how close it can squeeze past something, and its shoulders
     W = Math.ceil((AREA.x1 - AREA.x0) / c), H = Math.ceil((AREA.z1 - AREA.z0) / c), N = W * H, free = new Uint8Array(N * 2), roomy = new Uint8Array(N * 2), DECK = map.deck, UP = Math.min(2.6, DECK - .5), [A0, A1] = B.planks[0], ramps = !map.planks ? [] : map.ramps ?? [[{ x: A0[0] - .75, z: A0[2] }, { x: A1[0] + .7, z: A1[2] }]]; // map.ramps: where each one starts on the ground and ends upstairs
  const X = i => AREA.x0 + (i % W + .5) * c, Z = i => AREA.z0 + (Math.floor(i % N / W) + .5) * c, cell = (x, z, up) => { const i = Math.floor((x - AREA.x0) / c), j = Math.floor((z - AREA.z0) / c); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i + (up ? N : 0); };
  const decks = B.boxes.filter(map.decks ?? (b => Math.abs(b.y1 - DECK) < .01 && b.y1 - b.y0 < .15)), low = B.boxes.filter(b => b.y0 < 1.75 && b.y1 > .3), high = B.boxes.filter(b => b.y0 < DECK + 1.6 && b.y1 > DECK + .2);
  const posts = map.posts(B), full = new Uint8Array(N), thin = new Uint8Array(N); if (map.planks && !map.ramps) low.push({ x0: A0[0], x1: -28.3, z0: 44.1, z1: 45.4 }); // under the ramp
  // every thing marks the cells around it, so that a forest with many trees does not take longer
  const stamp = (x0, x1, z0, z1, r, on, near) => { for (let j = Math.max(0, Math.floor((z0 - r - AREA.z0) / c - .5)), J = Math.min(H - 1, Math.ceil((z1 + r - AREA.z0) / c)); j <= J; j++) for (let i = Math.max(0, Math.floor((x0 - r - AREA.x0) / c - .5)), I = Math.min(W - 1, Math.ceil((x1 + r - AREA.x0) / c)); i <= I; i++) { const k = j * W + i; if (!on[k] && near(X(k), Z(k)) < r) on[k] = 1; } };
  for (const b of low) { const d = (x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)); stamp(b.x0, b.x1, b.z0, b.z1, SLIM, full, d); stamp(b.x0, b.x1, b.z0, b.z1, ROOM, thin, d); } for (const p of posts) if (p.top > .3) { const d = (x, z) => Math.hypot(p.x - x, p.z - z) - p.r; stamp(p.x - p.r, p.x + p.r, p.z - p.r, p.z + p.r, SLIM, full, d); stamp(p.x - p.r, p.x + p.r, p.z - p.r, p.z + p.r, ROOM, thin, d); }
  for (let i = 0; i < N; i++) {
    const x = X(i), z = Z(i), hit = (b, r) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) < r; if (safe(x, z) || map.block(x, z)) continue;
    free[i] = full[i] ? 0 : 1; free[i + N] = decks.some(b => hit(b, .02)) && !high.some(b => hit(b, .36)) ? 1 : 0; roomy[i + N] = 1;
    roomy[i] = free[i] && !thin[i] ? 1 : 0;
  }
  // only what can be walked to counts
  const from = [cell(...LAIR)], seen = new Uint8Array(N * 2), hops = new Map(), slopes = []; for (const ends of ramps) { const [a, b] = ends.map((p, i) => near(p.x, p.z, i, free)); if (a >= 0 && b >= 0) { hops.set(a, b); hops.set(b, a); slopes.push([a, b]); } } seen[from[0]] = 1; const step = [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W], open = (i, d) => { const a = i % N % W, j = i + d, b = j % N % W; return j >= 0 && Math.floor(i / N) === Math.floor(j / N) && j < N * 2 && Math.abs(a - b) < 2 && free[j]; };
  const links = (i, fn) => { for (let k = 0; k < 8; k++) { const d = step[k]; if (!open(i, d) || k > 3 && !(open(i, Math.abs(d) > W ? Math.sign(d) * W : d > 0 ? W : -W) && open(i, d - (Math.abs(d) > W ? Math.sign(d) * W : d > 0 ? W : -W)))) continue; fn(i + d, (k > 3 ? 1.414 : 1) * (roomy[i + d] ? 1 : 3.5)); } const hop = hops.get(i); if (hop !== undefined) fn(hop, 24); };
  while (from.length) links(from.pop(), j => { if (!seen[j]) { seen[j] = 1; from.push(j); } });
  function near(x, z, up, ok, r = 9) { const i = cell(x, z, up); if (i >= 0 && ok[i]) return i; let best = -1, D = 1e9; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const j = cell(x + a * c, z + b * c, up); if (j < 0 || !ok[j]) continue; const d = a * a + b * b; if (d < D) { D = d; best = j; } } return best; }
  const at = i => ({ x: X(i), y: i < N ? 0 : DECK, z: Z(i) });
  // Can it go straight there? tight: how far it may squeeze between things on the way, in metres. Its shoulders are wide, so it keeps to the middle when it can
  const fine = map.haste ? c * .4 : .15, ahead = map.haste ? 28 : 60; function clear(a, b, tight = 0) { let squeeze = 0; if (Math.abs(a.y - b.y) > .5) return false; const up = a.y > 1.6, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / fine); for (let i = 0; i <= n; i++) { const j = cell(lerp(a.x, b.x, i / (n || 1)), lerp(a.z, b.z, i / (n || 1)), up); if (j < 0 || !seen[j]) return false; if (!roomy[j] && (squeeze += fine) > tight) return false; } return true; }
  const cost = new Float32Array(N * 2), came = new Int32Array(N * 2), mark = new Uint32Array(N * 2); let round = 0, size = 0, keys = new Float32Array(4096), ids = new Int32Array(4096);
  // the open list: a heap in two plain arrays, so that a long search leaves nothing behind to clean up
  const push = (f, i) => { if (size === ids.length) { const a = new Float32Array(size * 2), b = new Int32Array(size * 2); a.set(keys); b.set(ids); keys = a; ids = b; } let k = size++; while (k) { const p = k - 1 >> 1; if (keys[p] <= f) break; keys[k] = keys[p]; ids[k] = ids[p]; k = p; } keys[k] = f; ids[k] = i; };
  const pop = () => { const f = keys[--size], i = ids[size]; let k = 0; for (;;) { let m = 2 * k + 1; if (m >= size) break; if (m + 1 < size && keys[m + 1] < keys[m]) m++; if (f <= keys[m]) break; keys[k] = keys[m]; ids[k] = ids[m]; k = m; } keys[k] = f; ids[k] = i; };
  // Halfway up a ramp the nearest place beside it is no use, so the way goes on from the end of that ramp
  const slope = a => { if (!map.ramps || a.y < .35 || a.y > DECK - .25) return undefined; let best, D = 1.2; for (const [i, j] of slopes) { const p = at(i), q = at(j), dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz), t = clamp(((a.x - p.x) * dx + (a.z - p.z) * dz) / l / l, 0, 1), d = Math.hypot(p.x + dx * t - a.x, p.z + dz * t - a.z); if (d < D) { D = d; best = a.y > 1.6 ? j : i; } } return best; };
  // The way from a to b as a few points. end: how close to b it gets. A long way through a big forest takes longer than one picture may take,
  // so begin() returns a function that searches for some milliseconds at a time: undefined when it needs another go, and null when there is no way
  function begin(a, b) {
    a = { x: a.x, y: a.y, z: a.z }; b = { x: b.x, y: b.y ?? 0, z: b.z }; const s = slope(a) ?? near(a.x, a.z, a.y > 1.6, seen), g = near(b.x, b.z, b.y > UP && near(b.x, b.z, 1, seen, 3) >= 0, seen, 12); if (s < 0 || g < 0) return () => null;
    const mine = ++round, G = at(g), h = i => (Math.hypot(X(i) - G.x, Z(i) - G.z) + (i < N) !== (g < N) * 4) / c * (map.haste ?? 1); size = 0; cost[s] = 0; came[s] = -1; mark[s] = mine; push(0, s); let from = s, base = 0;
    const visit = (j, w) => { const q = base + w; if (mark[j] === mine && cost[j] <= q) return; mark[j] = mine; cost[j] = q; came[j] = from; push(q + h(j), j); };
    return ms => {
      if (mine !== round) return null; const end = performance.now() + ms; let ok = false, n = 0; while (size) { if (!(++n & 127) && performance.now() > end) return undefined; const f = keys[0]; from = ids[0]; pop(); if (from === g) { ok = true; break; } base = cost[from]; if (f > base + h(from) + .01) continue; links(from, visit); }
      if (!ok) return null; const raw = [], cells = []; for (let i = g; i >= 0; i = came[i]) { raw.push(at(i)); cells.push(i); } raw.reverse(); cells.reverse(); raw[0] = a; const out = [raw[0]]; for (let i = 0; i < raw.length - 1;) { let j = Math.min(raw.length - 1, i + ahead); let tight = 0; for (let k = i; k <= j; k++) if (!roomy[cells[k]]) tight += c; while (j > i + 1 && !clear(raw[i], raw[j], tight + .1)) { if (!roomy[cells[j]]) tight -= c; j--; } out.push(raw[j]); i = j; } return { points: out.slice(1), end: Math.hypot(G.x - b.x, G.z - b.z), length: cost[g] * c, up: G.y };
    };
  }
  const find = (a, b) => begin(a, b)(Infinity);
  const wide = seen.map((n, i) => n && roomy[i] ? 1 : 0), point = (x, z, up = 0) => { const j = near(x, z, up, wide, 10), i = j < 0 ? near(x, z, up, seen, 14) : j; return i < 0 ? null : at(i); };
  return { find, begin, clear, point, seen, roomy, W, H, N, cell, at };
}

// kind: which monster (monster.js). B: the place it lives in, with its lamps
export async function buildHunter(scene, B, { kind = 'stoker', map = SECTOR, dress = dressUp } = {}) {
  const body = await bodies(B.U, kind), paths = buildPaths(B, map), main = body(B.group);
  // everything goes dark when it has you. Drawn straight over the picture, so it covers both eyes in a headset
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(.012,.008,.006,k);}', transparent: true, depthTest: false, depthWrite: false })); veil.frustumCulled = false; veil.renderOrder = 99; veil.visible = false; scene.add(veil);
  return { M: main.M, main, body, scene, paths, lamps: B.lamps3, veil, map, dress, kind };
}
// A monster that lives nowhere and is only ever a player: it takes its light from H, one that does (undertow in game.js)
export async function buildGuest(H, U, kind, dress) { return Object.assign(Object.create(H), { body: await bodies(U, kind), dress, kind }); }
async function bodies(U, kind) {
  const make = await buildMonster(U, kind); const tex = (stops, w = 64) => { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), k = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); stops.forEach(([a, s]) => k.addColorStop(a, s)); g.fillStyle = k; g.fillRect(0, 0, w, w); return new T.CanvasTexture(c); };
  const glow = tex([[0, '#fff'], [.25, '#ffffff70'], [1, '#ffffff00']]), puff = tex([[0, '#ffffffb0'], [.6, '#ffffff40'], [1, '#ffffff00']]), dark = tex([[0, '#000000c8'], [.45, '#00000080'], [1, '#00000000']]);
  // One of them with its eyes, smoke, sparks and shadow
  function body(parent) {
    const M = make(), group = new T.Group(); parent.add(M.root, group);
    const eyes = [1, -1].map(s => { const e = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffa040, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); e.side = s; group.add(e); return e; });
    const smoke = Array.from({ length: 10 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: puff, color: 0x3a3634, transparent: true, opacity: .3, depthWrite: false })); s.i = i; s.age = i / 10; s.from = v(); group.add(s); return s; });
    const N = 22, sp = new Float32Array(N * 3), sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); const sparks = new T.Points(sg, new T.PointsMaterial({ color: 0xff8a2a, size: .022, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); sparks.frustumCulled = false; sparks.bits = Array.from({ length: N }, () => ({ p: v(), d: v(), a: 1, l: 1 })); group.add(sparks);
    const shade = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); group.add(shade); group.visible = false;
    return { M, group, eyes, smoke, sparks, shade, suns: [0, 1].map(() => ({ way: v(0, 1, 0), c: new T.Color(0) })), sunT: 0, free() { parent.remove(M.root, group); for (const o of [...eyes, ...smoke, sparks, shade]) o.material.dispose(); sg.dispose(); shade.geometry.dispose(); M.mesh.material.dispose(); M.mesh.skeleton.dispose(); } };
  }
  return body;
}

export const LANTERN = [0, .283, .315]; // where Undertow's lamp hangs, measured from the bone of its head
// ---- how a Stoker looks where it stands: lamps, eyes, smoke, sparks and shadow
const at1 = v(), at2 = v();
// moon, night: what shines on it in the forests of Level 2 and Level 3, which hollow.js and pines.js work out
function shone(H, b, dt, los) {
  const { M } = b, pos = M.pos; if (H.show && inArenas(pos.x, pos.z)) { H.show(b, dt, los); return; } if (inHollow(pos.x, pos.z) && H.moon) { H.moon(b, dt); return; } if (inPines(pos.x, pos.z) && H.night) { H.night(b, dt); return; } if (inTown(pos.x, pos.z) && H.town) { H.town(b, dt); return; } if (inCarnival(pos.x, pos.z) && H.carny) { H.carny(b, dt); return; } if (inFrost(pos.x, pos.z) && H.frost) { H.frost(b, dt); return; } if (inMoon(pos.x, pos.z) && H.lunar) { H.lunar(b, dt); return; }
  if (inSea(pos.x, pos.z)) { b.suns[0].way.set(.2, .95, -.2); b.suns[0].c.setRGB(.62, 1.15, 1.2); b.suns[1].way.set(-.5, .2, .8); b.suns[1].c.setRGB(.10, .30, .38); b.suns.forEach((s, i) => { M.look.uSun.value[i].lerp(s.way, ease(dt, 5)); M.look.uSunC.value[i].lerp(s.c, ease(dt, 5)); }); return; } // blue from above, on the ocean floor
  // The baked light only knows the walls, so the two lamps that reach it best shine on it from where they hang. Outside Sector B it is simply day
  b.sunT -= dt; if (b.sunT < 0) { b.sunT = .15; const mid = at1.copy(pos).setY(pos.y + 1.4), dark = inSector(pos.x, pos.z), top = dark ? H.lamps.map(l => ({ l, k: l.power / (1 + ((l.x - mid.x) ** 2 + (l.y - mid.y) ** 2 + (l.z - mid.z) ** 2) * .16) })).sort((a, b) => b.k - a.k).filter((q, i) => i < 6 && los(mid, at2.set(q.l.x, q.l.y - .25, q.l.z))) : []; b.suns.forEach((s, i) => { const q = top[i]; if (!dark) { s.c.setRGB(...(i ? [.55, .6, .65] : [1.9, 1.8, 1.6])); s.way.set(...(i ? [-.4, .5, -.7] : [.5, .75, .4])).normalize(); return; } s.c.setRGB(...(q ? q.l.c : [0, 0, 0])).multiplyScalar(q ? q.k * .22 : 0); if (q) s.way.set(q.l.x, q.l.y, q.l.z).sub(mid).normalize(); }); }
  b.suns.forEach((s, i) => { M.look.uSun.value[i].lerp(s.way, ease(dt, 5)); M.look.uSunC.value[i].lerp(s.c, ease(dt, 5)); });
}
const shadow = b => { const { M } = b, pos = M.pos; b.shade.position.set(pos.x + Math.sin(M.yaw) * .25 * M.now.four, pos.y + .012, pos.z + Math.cos(M.yaw) * .25 * M.now.four); b.shade.rotation.y = M.yaw; b.shade.scale.set(1.7, 1, 1.8 + M.now.four * .7); };
export function dressUp(H, b, dt, ear, los) {
  const { M } = b, show = b.group.visible = M.root.visible; if (!show) { M.look.uQc.value.setScalar(0); return; } shone(H, b, dt, los); shadow(b);
  for (const e of b.eyes) { M.spot('head', e.position, e.side * .050, .074, .205); const s = .10 + .10 * M.now.heat; e.scale.setScalar(s * (1 + .02 * Math.min(12, at1.copy(e.position).distanceTo(ear)))); at2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); e.material.opacity = clamp(at2.dot(at1.copy(ear).sub(e.position).normalize()) * 1.8, 0, 1) * .8; }
  for (const s of b.smoke) { s.age += dt / 2.6; if (s.age >= 1) { s.age %= 1; M.spot('chest', s.from, ...(s.i % 2 ? [.215, .73, -.35] : [-.175, .56, -.32])); } s.position.copy(s.from); s.position.y += s.age * 1.3; s.position.x += Math.sin(s.i * 2 + M.t * .8) * .12 * s.age; s.scale.setScalar(.14 + s.age * .75); s.material.opacity = .34 * Math.sin(Math.PI * Math.min(1, s.age * 1.05 + .04)) * (.5 + .5 * M.now.heat); }
  const P = b.sparks.geometry.attributes.position; b.sparks.bits.forEach((q, i) => { q.a += dt / q.l; if (q.a >= 1) { q.a = 0; q.l = .5 + Math.random() * 1.1 / (.5 + M.now.heat); if (i % 3) M.spot('chest', q.p, (Math.random() - .5) * .3, .04 + (Math.random() - .5) * .3, .34); else M.spot('chest', q.p, .215, .73, -.35); q.d.set((Math.random() - .5) * .5, .4 + Math.random() * .7, (Math.random() - .5) * .5); } q.p.addScaledVector(q.d, dt); q.d.y -= dt * .25; P.setXYZ(i, q.p.x, q.p.y, q.p.z); }); P.needsUpdate = true; b.sparks.material.opacity = clamp(M.now.heat, 0, 1);
  M.spot('chest', M.look.uQ.value, 0, .04, .36); M.look.uQc.value.setRGB(1, .30, .06).multiplyScalar(1.5 * M.now.heat * (.9 + .1 * Math.sin(M.t * 9) * Math.sin(M.t * 5.3)));
}

// The skull monster has no fire in it, only two small cold lights far back in its eye sockets, which show when it is after someone
export function dressSkull(H, b, dt, ear, los) {
  const { M } = b, show = b.group.visible = M.root.visible; M.look.uQc.value.setScalar(0); if (!show) return; shone(H, b, dt, los); shadow(b); for (const s of b.smoke) s.visible = false; b.sparks.visible = false; const hot = smoothstep(M.now.heat, .8, 1.25);
  for (const e of b.eyes) { M.spot('head', e.position, e.side * .062, .085, .135); e.material.color.setHex(0xbfe6ff); e.scale.setScalar(.045 * (1 + .05 * Math.min(14, at1.copy(e.position).distanceTo(ear)))); at2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); e.visible = hot > .02 && !b.inside; e.material.opacity = clamp(at2.dot(at1.copy(ear).sub(e.position).normalize()) * 1.8, 0, 1) * hot * .9; }
}

// The flesh monkey of dreamcore's valley (town.js) has two small warm lights deep in his eye sockets. b.puff: dust around him while he changes
export function dressFlesh(H, b, dt, ear, los) {
  const { M } = b, k = M.size, show = b.group.visible = M.root.visible; M.look.uQc.value.setScalar(0); if (!show) return; shone(H, b, dt, los); shadow(b); b.shade.scale.multiplyScalar(k * .8); b.shade.position.y += .03; b.sparks.visible = false; const hot = lerp(.55, 1, smoothstep(M.now.heat, .8, 1.25)), dust = b.puff || 0;
  for (const s of b.smoke) { s.visible = dust > .01; if (!s.visible) continue; const a = s.i * 2.4, r = (1.1 - dust) * 2.6 + .4; s.position.set(M.pos.x + Math.cos(a) * r, M.pos.y + .5 + (s.i % 4) * .9 * k * .6, M.pos.z + Math.sin(a) * r); s.scale.setScalar(1.6 + (1 - dust) * 2.2); s.material.color.setHex(0x6b4a48); s.material.opacity = .55 * dust; }
  for (const e of b.eyes) { M.spot('head', e.position, e.side * .062, .085, .17); e.material.color.setHex(0xffa060); e.scale.setScalar(.05 * k * (1 + .05 * Math.min(40, at1.copy(e.position).distanceTo(ear)))); at2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); e.visible = !b.inside; e.material.opacity = clamp(at2.dot(at1.copy(ear).sub(e.position).normalize()) * 1.8, 0, 1) * hot * .9; }
}

// Undertow (the owner's own) carries a lantern on a stalk, which gets brighter while it pulls. want.heat above 1.4 is the beam (skills.js)
export function dressUndertow(H, b, dt, ear, los) {
  const { M } = b, show = b.group.visible = M.root.visible, k = M.size; if (!show) { M.look.uQc.value.setScalar(0); return; } shone(H, b, dt, los); shadow(b); b.shade.scale.multiplyScalar(k * .85); b.shade.position.y += .03 * (k - 1); for (const s of b.smoke) s.visible = false; b.sparks.visible = false;
  b.pull = (b.pull ?? 0) + ((b.beam ? 1 : 0) - (b.pull ?? 0)) * ease(dt, 5); const [lamp, halo] = b.eyes, on = .7 + .3 * b.pull; for (const [e, size, k1] of [[lamp, .26, .75], [halo, .8, .22]]) { M.spot('head', e.position, ...LANTERN); e.material.color.setHex(0xffc058); e.visible = !b.inside; e.scale.setScalar(size * k * (1 + .7 * b.pull) * (1 + .008 * Math.min(60, at1.copy(ear).distanceTo(e.position)))); e.material.opacity = k1 * on * (.94 + .06 * Math.sin(M.t * 2.1)); }
  M.spot('head', M.look.uQ.value, ...LANTERN); M.look.uQc.value.setRGB(1, .66, .24).multiplyScalar(b.inside ? 0 : .8 + 1.4 * b.pull);
}

// Mayday has one amber lamp on top of his head that blinks slowly, and something glows deep in his horn when it opens
export function dressSiren(H, b, dt, ear, los) {
  const { M } = b, show = b.group.visible = M.root.visible, k = M.size; if (!show) { M.look.uQc.value.setScalar(0); return; } shone(H, b, dt, los); shadow(b); b.shade.scale.multiplyScalar(k * .7); b.shade.position.y += .03 * (k - 1); for (const s of b.smoke) s.visible = false; b.sparks.visible = false;
  const hot = smoothstep(M.now.heat, .8, 1.25), blink = lerp(.35 + .65 * smoothstep(Math.sin(M.t * 1.9), -.2, .6), 1, hot), open = clamp(M.now.jaw, 0, 1), [lamp, deep] = b.eyes, far = at1.copy(ear); M.look.uEye.value = blink * 1.2;
  M.spot('head', lamp.position, -.013, .182, -.02); lamp.material.color.setHex(0xff9a30); lamp.visible = !b.inside; lamp.scale.setScalar((.13 + .06 * hot) * k * (1 + .010 * Math.min(60, far.distanceTo(lamp.position)))); lamp.material.opacity = .75 * blink;
  M.spot('head', deep.position, 0, .02, .16); at2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); deep.material.color.setHex(0xff5a18); deep.visible = !b.inside; deep.scale.setScalar(.22 * k); deep.material.opacity = clamp(at2.dot(at1.copy(ear).sub(deep.position).normalize()) * 1.6 - .3, 0, 1) * open * (.25 + .45 * hot);
  M.spot('head', M.look.uQ.value, 0, .01, .22); M.look.uQc.value.setRGB(1, .34, .08).multiplyScalar(.5 * open * M.now.heat);
}

// The Lifeguard of the flooded pool halls (pool.js): no fire, only two small cold lights behind his dark goggles, always faintly on, brighter when he has seen someone
export function dressGuard(H, b, dt, ear, los) {
  const { M } = b, k = M.size, show = b.group.visible = M.root.visible; M.look.uQc.value.setScalar(0); if (!show) return; shone(H, b, dt, los); shadow(b); b.shade.scale.multiplyScalar(k * .8); b.shade.position.y += .03; for (const s of b.smoke) s.visible = false; b.sparks.visible = false;
  const hot = lerp(.4, 1, smoothstep(M.now.heat, .4, 1.1));
  for (const e of b.eyes) { M.spot('head', e.position, e.side * .073, .09, .17); e.material.color.setHex(0xcdf6ff); e.scale.setScalar(.04 * k * (1 + .04 * Math.min(40, at1.copy(e.position).distanceTo(ear)))); at2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); e.visible = !b.inside; e.material.opacity = clamp(at2.dot(at1.copy(ear).sub(e.position).normalize()) * 1.8, 0, 1) * hot * .85; }
}
// The Barker of Level 4's carnival has two bright footlight eyes deep in his painted sockets, and his red grin glows a little when he is after someone
export function dressBarker(H, b, dt, ear, los) {
  const { M } = b, show = b.group.visible = M.root.visible; M.look.uQc.value.setScalar(0); if (!show) return; shone(H, b, dt, los); shadow(b); for (const s of b.smoke) s.visible = false; b.sparks.visible = false;
  const hot = smoothstep(M.now.heat, .5, 1.1);
  for (const e of b.eyes) { M.spot('head', e.position, e.side * .062, .095, .145); e.material.color.setHex(0xfff0c0); e.scale.setScalar((.05 + .055 * hot) * (1 + .04 * Math.min(16, at1.copy(e.position).distanceTo(ear)))); at2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); e.visible = !b.inside; e.material.opacity = clamp(at2.dot(at1.copy(ear).sub(e.position).normalize()) * 1.8, 0, 1) * (.35 + .6 * hot); }
  M.spot('head', M.look.uQ.value, 0, .04, .175); M.look.uQc.value.setRGB(1, .12, .10).multiplyScalar(.5 * (.4 + .6 * hot));
}

// Rime, the yeti of Level 5: two pale blue lights in the shadow of his brow. They are always there, so in a snowstorm they are the first you see of him
export function dressYeti(H, b, dt, ear, los) {
  const { M } = b, show = b.group.visible = M.root.visible; M.look.uQc.value.setScalar(0); if (!show) return; shone(H, b, dt, los); shadow(b); b.shade.position.y += .03; for (const s of b.smoke) s.visible = false; b.sparks.visible = false; const hot = smoothstep(M.now.heat, .5, 1.1);
  for (const e of b.eyes) { M.spot('head', e.position, e.side * .062, .092, .16); e.material.color.setHex(0x9fe4ff); e.scale.setScalar((.045 + .05 * hot) * (1 + .05 * Math.min(24, at1.copy(e.position).distanceTo(ear)))); at2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); e.visible = !b.inside; e.material.opacity = clamp(at2.dot(at1.copy(ear).sub(e.position).normalize()) * 1.8, 0, 1) * (.45 + .5 * hot); }
}

// Major Nobody of Level 6: there is nobody behind the cracked glass, only two violet lights that float where the eyes should be
export function dressNobody(H, b, dt, ear, los) {
  const { M } = b, show = b.group.visible = M.root.visible; if (!show) { M.look.uQc.value.setScalar(0); return; } shone(H, b, dt, los); shadow(b); b.shade.position.y += .03; for (const s of b.smoke) s.visible = false; b.sparks.visible = false; const hot = smoothstep(M.now.heat, .5, 1.1);
  for (const e of b.eyes) { M.spot('head', e.position, e.side * .062, .05 + .008 * Math.sin(M.t * 2.3 + e.side), .17); e.material.color.setHex(0xb070ff); e.scale.setScalar((.05 + .055 * hot) * (1 + .05 * Math.min(24, at1.copy(e.position).distanceTo(ear)))); at2.set(0, 0, 1).transformDirection(M.B.head.matrixWorld); e.visible = !b.inside; e.material.opacity = clamp(at2.dot(at1.copy(ear).sub(e.position).normalize()) * 1.8, 0, 1) * (.5 + .45 * hot); }
  M.spot('head', M.look.uQ.value, 0, .04, .22); M.look.uQc.value.setRGB(.55, .22, 1).multiplyScalar(.35 + .9 * hot);
}

let star = null; function starPic() { // a yellow star with a dark edge, drawn once
  if (star) return star; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.translate(32, 33); g.beginPath(); for (let i = 0; i < 10; i++) { const u = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 12 : 27; g.lineTo(Math.cos(u) * r, Math.sin(u) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#7a4a00'; g.stroke(); g.fillStyle = '#ffd93b'; g.fill(); star = new T.CanvasTexture(c); star.colorSpace = T.SRGBColorSpace; return star;
}
export function createHunter({ H, U, sound, calm, los, tell }) {
  const { map } = H, { area: AREA, lair: LAIR, rounds: ROUNDS, safe, tight, keys: [MO, MG, MB] } = map, { sight: SIGHT, ears: EARS, tired: TIRED, seen: SEEN, wide: WIDE, vr: SLOW = IN_VR } = { ...SENSES, ...map.tune }, giant = H.main.M.size > 1, hilly = giant || !!map.uneven, eats = giant && !map.leaves, mild = () => map.mild?.() ?? 0, close = eats ? 1.8 : giant ? 1.25 : .85, below = () => hilly ? map.height(pos.x, pos.z) : 0; let lure = null;
  const { M, paths } = H, w = M.want, S = { on: false, away: false, players: [], voices: false, hitT: 0, grabAt: v(), state: ROAM, t: 0, host: true, me: '', target: '', held: 0, chased: false, stunT: 0, near: 99, fear: 0, caught: 0, out: false, rest: 0, cool: 0, prey: null }, pos = v(), look = v(), last = v(), eye = v(), tmp = v(), tmp2 = v(), minds = new Map(), news = new Map(); w.calm = calm;
  let yaw = 0, path = null, job = null, plan = 0, wait = 0, seq = 0, empty = 0, lostFor = 0, spots = [], quietT = 0, breathT = 2, scrapeT = 12, chaseT = 0, sprint = 0, aim = null, told = 0, immune = 0, cast = null, leap = null; const skill = SKILLS[H.kind], aimed = v(), way3 = v();
  const go = (state, t = 0) => { S.state = state; S.t = 0; wait = t; path = job = null; plan = 0; };
  function reset() { pos.set(LAIR[0], 0, LAIR[1]); yaw = -Math.PI / 2; M.place(pos.x, 0, pos.z, yaw); go(ROAM, 22); S.target = ''; S.rest = 0; quietT = 0; minds.clear(); S.caught = 0; S.out = false; S.cool = 4; } reset();
  const say = (name, vol, o = {}) => { if (S.hear) sound.play(map.voice?.[name] ?? name, { at: M.spot('head', tmp2).toArray(), vol, to: 'sector', ref: 3 * WIDE, ...o }); };
  M.onStep = (p, speed, arm) => { if (!S.hear || !M.root.visible) return; const d = p.distanceTo(S.ear) / WIDE; sound.play('monster_step', { at: [p.x, p.y, p.z], vol: (arm ? .3 : .5) + Math.min(.4, speed * .09), rate: (arm ? 1.12 : 1) * (eats ? .72 : giant ? .82 : 1), to: 'sector', ref: 3 * WIDE }); if (d < 7) S.thump?.((1 - d / 7) * .5); };

  // ---- walking. It turns before it runs, and slows down in corners
  function walk(dt, to, speed) {
    plan -= dt; if (to && hilly) to = { x: to.x, y: 0, z: to.z }; /* the ground here goes up and down */ if (!to) { sprint += (0 - sprint) * ease(dt, 7); return true; } if (paths.clear(pos, to, S.state === CHASE && Math.hypot(to.x - pos.x, to.z - pos.z) < 2.5 ? 1.5 : 0)) { path = { points: [{ x: to.x, y: pos.y > 1.6 ? map.deck : 0, z: to.z }], end: 0 }; job = null; } else { if (!job && (!path || plan < 0)) job = paths.begin(pos, to); if (job) { const found = job(THINK); if (found !== undefined) { path = found; job = null; plan = S.state === CHASE ? .45 : 2.5; } else if (!path) { sprint += (0 - sprint) * ease(dt, 7); return false; } } } // until it knows a new way it goes on along the old one
    if (!path?.points.length) return true; const p = path.points[0], dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), off = turn(want - yaw); yaw += clamp(off, -dt * (3 + speed * 1.2), dt * (3 + speed * 1.2)); const k = speed * clamp(1.35 - Math.abs(off) * .85, .12, 1); sprint += (k - sprint) * ease(dt, k > sprint ? 3 : 7);
    const m = Math.min(d, sprint * dt), y0 = pos.y; if (d > .001) { pos.x += dx / d * m; pos.z += dz / d * m; pos.y = d > .05 && Math.abs(p.y - y0) > .01 ? y0 + (p.y - y0) * m / d : p.y; } if (d - m < .08) { path.points.shift(); if (!path.points.length) return true; } return false;
  }
  const face = (dt, p, r = 4) => { const off = turn(Math.atan2(p.x - pos.x, p.z - pos.z) - yaw); yaw += clamp(off, -dt * r, dt * r); return Math.abs(off); };
  // ---- eyes and ears. Being seen takes a moment, longer far away, in the dark behind something, or when you hold still
  function sense(dt, who) {
    let best = null; for (const id of minds.keys()) if (!who.some(q => q.id === id)) minds.delete(id); M.spot('head', eye, 0, .06, .2); const way = M.yaw + Math.atan2(Math.sin(turn(Math.atan2(look.x - pos.x, look.z - pos.z) - yaw)), Math.cos(turn(Math.atan2(look.x - pos.x, look.z - pos.z) - yaw))) * .7;
    for (const q of who) {
      let m = minds.get(q.id); if (!m) minds.set(q.id, m = { know: 0, was: q.pos.clone(), pace: 0, seen: false, say: 0 }); m.say = Math.max(m.say * Math.exp(-dt * .7), q.voice > .12 ? q.voice : 0); if (dt > 0) { const s = m.was.distanceTo(q.pos) / dt; m.pace += (Math.min(s, 9) - m.pace) * ease(dt, 6); } m.was.copy(q.pos); m.seen = false; if (q.safe) { m.know = Math.max(0, m.know - dt * .6); continue; }
      const dx = q.pos.x - pos.x, dz = q.pos.z - pos.z, d = Math.hypot(dx, dz), a = Math.abs(turn(Math.atan2(dx, dz) - way)); tmp.copy(q.pos); tmp.y += .45; const see = d < SIGHT && (a < 1.15 || d < 2.2) && los(eye, tmp); m.d = d; if (see) { m.seen = true; m.know += dt * (.25 + 1.5 * (1 - d / SIGHT)) * (m.pace > .5 ? 1 : .55) * (q.lamp ? 1.35 : 1); }
      const loud = m.pace > (q.vr ? 3.4 : 4.1) && d < EARS; if (loud && m.know < .7) m.know += dt * .8 * (1 - d / EARS / 1.4); if (!see && !loud) m.know -= dt * .11; m.know = clamp(m.know, 0, 1.2); if (!best || m.know - m.d * .01 > best.m.know - best.m.d * .01) best = { q, m };
    } return best;
  }
  // ---- what to do next. Only runs in the game of whoever moves it
  function think(dt, who) {
    S.t += dt; S.cool = Math.max(0, S.cool - dt); S.rest = Math.max(0, S.rest - dt); quietT += dt; const tame = mild(); if (tame) { minds.clear(); if (S.state !== ROAM) go(ROAM, 1); if (tame === 2) { walk(dt, null, 0); return; } S.rest = Math.max(S.rest, .1); } /* map.mild: 0 as always, 1 he only goes for a walk, 2 he stands still */ const best = tame ? null : S.rest > 0 ? (sense(dt, who), null) : sense(dt, who), hunt = who.find(q => q.id === S.target), mind = minds.get(S.target); let to = null, speed = SPEED[S.state] * map.pace * (map.rush ?? 1);
    const far = (p, away) => who.reduce((a, q) => Math.min(a, Math.hypot(q.pos.x - p.x, q.pos.z - p.z)), 99) * (away ? 1 : -1), apart = q => Math.hypot(q.pos.x - pos.x, q.pos.z - pos.z) + Math.abs(q.pos.y - pos.y - below()) * (giant ? .3 : 1.5), start = q => { for (const o of who) if (!o.safe && minds.get(o.id)?.know > .4 && apart(o) < apart(q)) q = o; S.target = q.id; last.copy(q.pos); quietT = 0; go(ROAR); };
    // the voice it hears best: how loud, and how near
    let loud = null, best2 = 0; for (const q of who) { const s = minds.get(q.id)?.say ?? 0, k = s > .12 ? s * (1 - apart(q) / lerp(...VOICE, s)) : 0; if (k > best2) { best2 = k; loud = { q, s }; } }
    if (loud && !S.rest && [ROAM, LISTEN, CHECK, SEARCH, LEAVE].includes(S.state)) { S.target = loud.q.id; last.copy(loud.q.pos); quietT = 0; go(CREEP); say('monster_growl', .45); }
    if (![CHASE, ROAR, GRAB, STRETCH, REEL, CAST, STUN].includes(S.state) && best) { if (best.m.know >= 1) start(best.q); else if (best.m.know > .4 && (S.state === ROAM || S.state === SEARCH && best.m.know > .6)) { last.copy(best.q.pos); S.target = best.q.id; go(LISTEN); say('monster_growl', .5); } }
    if (lure) { if (!tame && ![CHASE, ROAR, GRAB, STRETCH, REEL, CAST, STUN].includes(S.state)) { last.set(lure.x, 0, lure.z); S.rest = Math.min(S.rest, 1); quietT = 0; go(CHECK); wait = 0; say('monster_roar', .5, { ref: 7 }); } lure = null; }
    switch (S.state) {
      case ROAM: if (wait > 0) { wait -= dt; break; } if (!aim) { // the longer it has been quiet, the nearer to someone its rounds take it
        const list = ROUNDS.filter(p => Math.hypot(p.x - pos.x, p.z - pos.z) > 4).map(p => { const d = -far(p, false), want = quietT < 18 ? 22 : quietT < 40 ? 11 : 4; return { p, s: Math.abs(d - want) + Math.random() * 7 }; }).sort((a, b) => a.s - b.s); aim = paths.point(list[0].p.x, list[0].p.z, list[0].p.y > 1 ? 1 : 0); path = job = null; }
        to = aim; break;
      case LISTEN: look.copy(last); look.y += .6; face(dt, last, 2.4); if (S.t > 1.5) go(CHECK); break;
      case CHECK: to = last; if (S.t > 14) go(SEARCH); break;
      case ROAR: if (hunt) { last.copy(hunt.pos); look.copy(hunt.pos); look.y += .5; face(dt, hunt.pos, 5); } if (S.t > 1.15) { go(CHASE); chaseT = 0; lostFor = 0; } break;
      case CREEP: { // slowly towards whoever is talking, faster when they are louder. It forgets them when they are quiet
        if (loud) { S.target = loud.q.id; last.copy(loud.q.pos); S.t = 0; S.loud = loud.s; } look.copy(last); look.y += .5; speed = lerp(...CREEPS, clamp((S.loud - .12) / .75, 0, 1)); const near = Math.hypot(last.x - pos.x, last.z - pos.z) < (giant ? 3.2 : 1.9); if (near) face(dt, last, 3); else to = last; if (S.t > (near ? 2.5 : 7)) { spots = null; go(SEARCH); } break;
      }
      case REEL: if (S.t > 3) { S.rest = 0; const q = who.filter(q => !q.safe).sort((a, b) => apart(a) - apart(b))[0]; if (q && apart(q) < 12) start(q); else go(ROAM, 1); } break;
      case STUN: leap = null; sprint = 0; if (S.t > STUNNED) { S.rest = 0; S.cool = Math.max(S.cool, 3); say('monster_growl', .8); const q = who.filter(q => !q.safe).sort((a, b) => apart(a) - apart(b))[0]; if (q && apart(q) < 12) start(q); else go(ROAM, 1); } break;
      case CHASE: {
        chaseT += dt; let near = hunt; for (const q of who) if (!q.safe && q !== near && apart(q) < (near && !near.safe ? apart(near) - .8 : SIGHT) && (minds.get(q.id)?.seen || apart(q) < 5)) near = q; // always whoever is closest
        if (near && near !== hunt) { S.target = near.id; last.copy(near.pos); lostFor = 0; sprint *= .8; break; } if (!hunt) { go(LEAVE); break; } if (hunt.safe) { lostFor += dt; if (pos.distanceTo(last) < 1.4 || lostFor > (map.leaves ? .7 : 2.5)) { look.copy(hunt.pos); if (map.leaves) { S.rest = 11; if (S.target === S.me) S.gave = true; go(LEAVE); say('monster_growl', .8); break; } /* they are in a house, so he gives up and walks away */ go(LISTEN); wait = -1; S.rest = 9; say('monster_growl', .7); break; } } else if (mind?.seen || mind?.d < 3) { last.copy(hunt.pos); lostFor = 0; } else { lostFor += dt; if (lostFor < .9) last.copy(hunt.pos); if (lostFor > 4.5) { spots = null; go(SEARCH); break; } }
        if (chaseT > TIRED) { go(LEAVE); break; } speed *= (hunt.vr ? SLOW : 1) * (chaseT < 1 ? .85 : 1) * (chaseT > TIRED - 5 ? .8 : 1); to = last; look.copy(hunt.pos); look.y += .5; const flat = Math.hypot(hunt.pos.x - pos.x, hunt.pos.z - pos.z), up = hunt.pos.y - pos.y - below(); if (flat < close && Math.abs(up) < (giant ? 7 : HIGH)) speed = 0;
        if (skill && S.cool <= 0 && chaseT > .4 && mind?.seen && flat > skill.near && flat < skill.far && Math.abs(up) < (giant ? 3 : 1.2) && ready(hunt)) { to = null; go(CAST); break; }
        if (!giant && flat < 2.6 && up > HIGH - .1 && (!path || path.end > 1 || Math.abs((path.up ?? 0) - pos.y) < 1 && path.points.length < 2)) { sprint *= .5; go(STRETCH); } break;
      }
      case CAST: { // he gets ready, it goes off, and he needs a moment. While he gets ready he still turns to you, but not at the very end
        if (S.t < skill.wind * .6 && hunt && !leap && H.kind !== 'barker') look.copy(hunt.pos).setY(hunt.pos.y + .5); if (!S.cast) face(dt, look, 6); if (leap && S.cast) { const k = clamp((S.t - skill.wind) / LEAP, 0, 1); pos.lerpVectors(leap.from, leap.to, k); }
        if (S.t > skill.wind + skill.after + (leap ? LEAP : 0)) { leap = null; S.cool = lerp(...skill.cool, Math.random()); if (hunt && !hunt.safe) { last.copy(hunt.pos); go(CHASE); chaseT = 2; lostFor = 0; } else { spots = null; go(SEARCH); } } break;
      }
      case STRETCH: if (!hunt || hunt.safe) { go(SEARCH); break; } look.copy(hunt.pos); look.y += .4; face(dt, hunt.pos, 4); if (hunt.pos.y - pos.y - below() < HIGH - .3 || Math.hypot(hunt.pos.x - pos.x, hunt.pos.z - pos.z) > 4) { go(CHASE); chaseT = 6; } else if (S.t > 6.5) { S.rest = 14; go(LEAVE); } break; // you are too high up for it
      case SEARCH: if (!spots?.length) { if (S.t > .1 && spots) { S.rest = 4; spots = null; go(ROAM, .5); aim = null; quietT = 20; break; } spots = [{ x: last.x, y: !hilly && last.y > Math.min(2.6, map.deck - .5) ? 3.2 : 0, z: last.z }, ...[...ROUNDS].sort((a, b) => Math.hypot(a.x - last.x, a.z - last.z) - Math.hypot(b.x - last.x, b.z - last.z)).slice(0, 4).sort(() => Math.random() - .5).slice(0, 2)].map(p => paths.point(p.x, p.z, p.y > 1 ? 1 : 0)).filter(Boolean); if (!spots.length) { go(ROAM); break; } }
        if (wait > 0) { wait -= dt; if (wait <= 0) spots.shift(); } else to = spots[0]; break;
      case GRAB: if (hunt && apart(hunt) < 9) face(dt, hunt.pos, 9); if (S.t > (eats ? 3.5 : 1.7)) { S.rest = 20; quietT = 0; go(LEAVE); } break;
      case LEAVE: if (!aim) { const l = ROUNDS.map(p => ({ p, s: Math.min(map.leaves ? 40 : 24, far(p, true)) + Math.random() * 5 - (map.leaves ? Math.max(0, Math.hypot(p.x - pos.x, p.z - pos.z) - 55) : 0) })).sort((a, b) => b.s - a.s); aim = paths.point(l[0].p.x, l[0].p.z, l[0].p.y > 1 ? 1 : 0); path = job = null; } to = aim; if (S.t > 30) aim = null, go(ROAM); break;
    }
    if (S.state !== ROAM && S.state !== LEAVE) aim = null; const there = walk(dt, to, speed);
    if (there && to) { if (S.state === ROAM) { aim = null; wait = 1.5 + Math.random() * 2.5; } else if (S.state === LEAVE) { aim = null; go(ROAM, 2); } else if (S.state === CHECK) { spots = null; go(SEARCH); } else if (S.state === SEARCH && spots?.length) { if (S.sniffed !== spots[0]) { S.sniffed = spots[0]; say('monster_sniff', .6); } wait = 2.6; } }
  }

  // Is there room for it? The Barker needs a free spot on the other side of you, and the flesh monkey a free way to you
  function ready(q) {
    leap = null; if (H.kind !== 'barker' && H.kind !== 'flesh') return true; if (pos.y > .5) { S.cool = 2; return false; } const dx = q.pos.x - pos.x, dz = q.pos.z - pos.z, d = Math.hypot(dx, dz) || 1;
    if (H.kind === 'flesh') { const to = paths.point(q.pos.x, q.pos.z); if (!to || Math.hypot(to.x - q.pos.x, to.z - q.pos.z) > 1.5 || !paths.clear(pos, to, 2)) { S.cool = 1; return false; } leap = { from: pos.clone(), to: v(to.x, 0, to.z) }; look.set(to.x, q.pos.y, to.z); return true; }
    for (const turn of [0, .7, -.7, 1.3, -1.3]) { const c = Math.cos(turn), s = Math.sin(turn), to = paths.point(q.pos.x + (dx * c - dz * s) / d * 4.6, q.pos.z + (dz * c + dx * s) / d * 4.6); if (!to || Math.hypot(to.x - q.pos.x, to.z - q.pos.z) < 3.4 || !los(tmp.set(to.x, (hilly ? map.height(to.x, to.z) : 0) + 1.4, to.z), tmp2.copy(q.pos).setY(q.pos.y + .5))) continue; look.set(to.x, q.pos.y, to.z); return true; } S.cool = 3; return false;
  }
  // What everyone sees of it. skills.js draws it and decides whether it got you
  function perform() {
    if (S.state !== CAST) { if (cast && !S.cast) cast.stop(); cast = null; S.cast = false; return; } const at = aimed.copy(pos).setY(pos.y + below()), spot = H.kind === 'barker' || H.kind === 'flesh' || H.kind === 'nobody' ? tmp2.set(look.x, hilly ? map.height(look.x, look.z) : 0, look.z) : null; way3.set(look.x - pos.x, 0, look.z - pos.z); if (way3.lengthSq() < .01) way3.set(Math.sin(yaw), 0, Math.cos(yaw)); way3.normalize();
    if (!cast) { if (!skill || !S.hear) return; cast = stage.begin(H.kind, { pos: at, way: way3, to: spot, M, mine: () => S.prey }) ?? { go() {}, aim() {}, stop() {} }; } else if (!S.cast) cast.aim(way3);
    if (!S.cast && S.t >= skill.wind) { S.cast = true; cast.go(at, way3, spot); if (H.kind === 'barker' && S.host) { const to = v(look.x, 0, look.z); pos.copy(to); const q = S.target === S.me ? S.prey : null; if (q) yaw = Math.atan2(q.pos.x - pos.x, q.pos.z - pos.z); M.place(pos.x, below(), pos.z, yaw); } }
  }

  // Can a monster of that size, standing there, take hold of you?
  function grabs(q, size, me) { const big = size > 2, wide = REACH * Math.min(size, 2), up = me.pos.y - q.pos.y, d = Math.hypot(me.pos.x - q.pos.x, me.pos.z - q.pos.z), from = h => los(tmp.copy(q.pos).setY(q.pos.y + h), tmp2.copy(me.pos).setY(me.pos.y + .45)); return big ? (d < (up > 2.5 ? 4.6 : 2.7) && up < 7 && up > -2 || !!q.claws?.some(c => c.distanceTo(tmp.copy(me.pos).setY(me.pos.y + .3)) < .3 + .18 * size)) && (from(2.2) || from(5.4)) : (d < wide && up < HIGH * Math.min(size, 1.5) && up > -HIGH || !!q.claws?.some(c => c.distanceTo(tmp.copy(me.pos).setY(me.pos.y + .3)) < .3 + .18 * size)) && from(1); }
  const feet = v(), past = v(), stand = v();

  // ---- telling the others
  const r2 = x => Math.round(x * 100) / 100, okay = m => Array.isArray(m) && m.length === 10 && typeof m[9] === 'string' && m[9].length < 60 && m.slice(0, 9).every(n => Number.isFinite(n) && Math.abs(n) < 1e7) && m[4] >= 0 && m[4] <= STUN && Number.isInteger(m[4]) && !safe(m[0], m[2]) && Math.abs(m[1]) < 4;
  function share() { return { [MO]: S.on && !S.away && S.host && S.present ? [r2(pos.x), r2(pos.y), r2(pos.z), r2(yaw), S.state, r2(look.x), r2(look.y), r2(look.z), seq = (seq + 1) % 1e6, S.target] : null, [MG]: S.caught > 0 && !S.out ? 1 : null, [MB]: S.stunT > 0 ? 2 : S.hitT > 0 ? 1 : null }; }
  function hear(peers, me) { S.me = me; const now = performance.now(), here = new Set(); for (const [id, p] of peers) { here.add(id); let n = news.get(id); if (!n) news.set(id, n = { at: 0, m: null, seq: -1, grab: false, t: 0, alive: 0, since: 0, here: false }); n.grab = p[MG] === 1; n.hit = p[MB] === 1; n.stun = p[MB] === 2; if (p.t !== n.t) { n.t = p.t; n.alive = now; } n.here = Array.isArray(p.p) && p.p[0] < AREA.x1 && p.p[0] > AREA.x0 && p.p[2] > AREA.z0 && p.p[2] < AREA.z1 && p.p[1] < AREA.top; if (okay(p[MO])) { const mo = p[MO]; if (mo[8] !== n.seq) { n.old = n.m; n.gap = Math.min(.4, (now - n.at) / 1000); n.at = now; n.seq = mo[8]; n.m = mo; } } else n.m = null; } for (const id of news.keys()) if (!here.has(id)) news.delete(id); }

  // ---- every frame. who: everyone in Sector B, me first. ear: where I listen. Returns nothing; S.caught and S.fear say how it stands
  function update(dt, { inside: present, visible, who, ear, vr, me, players }) { // me: you, unless you are the Stoker. players: others who are
    S.hitT = Math.max(0, S.hitT - dt); S.stunT = Math.max(0, S.stunT - dt); S.players = players; S.away = players.length > 0 || present && !me; S.prey = null; S.calm = !!me?.safe;
    if (S.caught) { const end = S.long ? 2.9 : 1.4; S.caught += dt; if (S.caught > end && !S.out) S.out = true; if (S.caught > end + 1) { S.caught = 0; S.out = false; immune = 4; } }
    const now = performance.now(); S.present = present; S.ear = ear; S.hear = present && visible; M.floor = map.crawls || hilly ? map.height : null; immune = Math.max(0, immune - dt); 
    // whoever in here comes first in the list moves it. Someone whose game has gone quiet, such as a tab in the background, is passed over
    let first = false, lead = null; for (const [id, n] of news) { const fresh = n.m && now - n.at < 1500; if (n.here && now - n.alive < 1500 && id < S.me) { n.since ||= now; if (fresh || now - n.since < 2000) first = true; } else n.since = 0; if (fresh && (!lead || id < lead[0])) lead = [id, n]; }
    
    const was = S.host; S.host = present && !first; S.on = !!who.length || !!lead; if (S.host && !was) { const p = paths.point(pos.x, pos.z, pos.y > 1.6 ? 1 : 0); if (p) pos.set(p.x, p.y, p.z); path = job = aim = null; minds.clear(); if (S.state === GRAB) go(LEAVE); }
    if (me && !me.safe && !S.caught && !immune) for (const q of players) if (grabs(q, q.size ?? 1, me)) { S.caught = .001; S.long = q.size > 2; S.by = q.id; S.soft = vr || calm; S.grabAt.copy(q.pos); sound.play(map.voice?.monster_catch ?? 'monster_catch', { at: q.pos.toArray(), vol: .8, to: 'sector', ref: 5 }); S.thump?.(1, 300); break; }
    if (S.away) { if (!S.gonePlayer) { S.gonePlayer = true; reset(); } hide(); S.near = me && players.length ? Math.min(...players.map(q => q.pos.distanceTo(me.pos))) : 99; S.fear += ((me && !me.safe ? 1 - smoothstep(S.near, 3, 14) : 0) - S.fear) * ease(dt, 2.2); veil(); return; } S.gonePlayer = false; // a player is the Stoker, so there is no other
    if (!S.on) { empty += dt; if (empty > 6 && empty < 1e6) { if (!S.caught) reset(); empty = 1e6; } S.fear = 0; hide(); veil(dt); return; } if (empty) empty = 0;
    if (S.host) { const st = S.state; for (const [id, n] of news) if (n.grab && S.state !== GRAB && !S.rest && who.some(q => q.id === id)) { S.target = id; go(GRAB); } if (!mild() && (S.stunT > 0 || [...news.values()].some(n => n.stun))) { if (!S.dizzy && S.state !== GRAB) { go(STUN); S.dizzy = S.dazed = true; } } else S.dizzy = false; if (!mild() && (S.hitT > 0 || [...news.values()].some(n => n.hit))) { if (S.state !== REEL && S.state !== STUN && S.state !== GRAB && !S.dazed) { go(REEL); S.dazed = true; } } else S.dazed = false; think(dt, who); if (st !== S.state) changed(st); }
    else if (lead) { const [id, n] = lead, m = n.m, k = Math.min(.25, (now - n.at) / 1000), o = n.old && n.gap > .02 ? n.old : m, vx = (m[0] - o[0]) / (n.gap || 1), vz = (m[2] - o[2]) / (n.gap || 1), fast = Math.hypot(vx, vz) < 8 ? 1 : 0; tmp.set(m[0] + vx * k * fast, m[1], m[2] + vz * k * fast); if (tmp.distanceTo(pos) > 4) { pos.copy(tmp); if (m[4] === CAST) M.place(pos.x, pos.y + below(), pos.z, m[3]); } else pos.lerp(tmp, ease(dt, 11)); yaw += turn(m[3] - yaw) * ease(dt, 10); look.set(m[5], m[6], m[7]); if (!(S.caught > 0)) S.target = m[9]; if (m[4] !== S.state && !(S.caught > 0)) { const st = S.state; S.state = m[4]; S.t = 0; changed(st); } S.t += dt; }
    const d = me ? Math.hypot(me.pos.x - pos.x, me.pos.z - pos.z) : 99; S.near = d; S.prey = me && !me.safe && !S.caught && !immune ? me : null; perform();
    // ---- has it got you?
    if (me && !me.safe && !S.caught && !immune && !S.out && S.state === CHASE && grabs({ pos: feet.copy(pos).setY(pos.y + below()) }, M.size, me)) { S.caught = .001; S.long = eats; S.by = ''; S.soft = vr || calm; S.grabAt.copy(pos); S.target = S.me; if (S.host) go(GRAB); else { S.state = GRAB; S.t = 0; } say('monster_catch', .8, { ref: 5 }); S.thump?.(1, 300); }
    // ---- how it looks
    const st = S.state, run = st === CHASE, busy = st === CHECK || st === SEARCH || st === CREEP; w.four = run || tight(pos) ? 1 : st === LEAVE ? .75 : st === CHECK ? .55 : st === CREEP ? .22 : 0; w.low = tight(pos) ? 1 : 0; w.sniff = st === REEL ? 1.15 * (1 - smoothstep(S.t, 2.3, 3)) : st === SEARCH && M.speed < .3 ? 1 : 0; w.tall = st === STRETCH ? 1 : 0; w.jaw = st === REEL ? .8 : st === CREEP ? .25 : st === ROAR ? smoothstep(S.t, .25, .5) * (1 - smoothstep(S.t, .9, 1.3)) + .15 : run ? .55 : st === GRAB ? .9 : st === STRETCH ? .4 : busy ? .2 : .08; w.heat = st === REEL ? .15 : st === ROAR || run || st === GRAB ? 1.35 : busy || st === STRETCH ? .95 : st === LISTEN ? .8 : st === LEAVE ? .4 : .55; w.sway = st === SEARCH ? 1.3 : 1;
    const prey = who.find(q => q.id === S.target) ?? (S.caught ? me : null); w.reach = st === GRAB ? smoothstep(S.t, 0, .22) * (1 - smoothstep(S.t, 1.3, 1.6)) : 0; if (st === GRAB && prey) { if (!S.out || prey !== me) w.grab.copy(prey.pos).setY(prey.pos.y + .5); w.look = w.grab; } else w.look = run || st === ROAR || st === LISTEN || st === STRETCH || st === CREEP ? look : null;
    if (map.crawls) { // the skull monster goes on all fours. It rears up to listen, to roar and to reach
      w.four = st === LISTEN ? .35 : st === ROAR ? lerp(1, .15, smoothstep(S.t, 0, .35) * (1 - smoothstep(S.t, .8, 1.15))) : st === GRAB ? .45 : st === STRETCH ? 0 : st === REEL ? .7 : 1; w.low = 0; w.sniff = st === REEL ? 1 - smoothstep(S.t, 2.3, 3) : st === SEARCH && M.speed < .3 ? .8 : 0; w.jaw = Math.max(w.jaw, .16); if (st === CHECK || st === ROAM || st === LEAVE) w.heat = .55;
    }
    if (map.leaves) { w.four = run ? 1 : st === GRAB || st === ROAR ? .1 : st === LEAVE ? .3 : .12; w.low = 0; if (mild() === 2) { w.jaw = 1; w.heat = 1.4; w.tall = .4; w.sway = 2; } }
    if (eats) giantPose(st, run, busy, prey, me); if (st === CAST) castPose(); dizzy(st, dt);
    M.pos.copy(pos); M.pos.y += map.height(pos.x, pos.z); if (st === CAST && H.kind === 'flesh') M.pos.y += HOP * Math.sin(Math.PI * clamp((S.t - skill.wind) / LEAP, 0, 1)); M.yaw = yaw + (st === STUN && !calm ? .14 * Math.sin(S.t * 1.7) : 0); M.root.visible = visible && mild() !== 1 && (!H.main.turning || H.main.flesh) && (!me || tmp.copy(pos).distanceTo(ear) < SEEN); M.update(Math.min(dt, .05)); H.dress(H, H.main, dt, ear, los); noise(dt);
    const mine = S.target === S.me || !news.size, far = d / WIDE; S.fear += ((!me || mild() === 1 ? 0 : me.safe && eats ? .1 : (run || st === ROAR || st === CAST || st === GRAB) && mine ? 1 : me.safe ? .12 : Math.max((run || st === ROAR || st === CAST) && far < 16 ? .7 : 0, busy || st === LISTEN || st === STRETCH ? .5 * smoothstep(18 - far, 2, 10) : 0, .5 * (1 - smoothstep(far, 4, 13)))) - S.fear) * ease(dt, 2.2); veil(dt);
  }
  // Stunned: he slumps, his head hangs and rolls, and stars go round above it until he comes to
  let stars = null; function dizzy(st, dt) {
    if (st !== STUN) { if (stars?.[0].visible) for (const s of stars) s.visible = false; return; } const k = smoothstep(S.t, 0, .3) * (1 - smoothstep(S.t, STUNNED - .7, STUNNED)), roll = calm ? 0 : Math.sin(S.t * 2.3), big = M.size;
    w.four = tight(pos) ? 1 : .35; w.low = .55 * k; w.sniff = (.62 + .16 * roll) * k; w.tall = w.reach = 0; w.jaw = .65; w.heat = .1; w.sway = 2; w.look = null;
    stars ??= Array.from({ length: 5 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: starPic(), transparent: true, depthWrite: false, fog: false, toneMapped: false })); H.main.group.add(s); return s; });
    M.spot('head', tmp, 0, .12, 0); stars.forEach((s, i) => { const u = S.t * (calm ? .8 : 3) + i / 5 * Math.PI * 2; s.visible = k > .01; s.position.set(tmp.x + Math.cos(u) * .42 * big, tmp.y + (.36 + .05 * Math.sin(u * 2)) * big, tmp.z + Math.sin(u) * .42 * big); s.scale.setScalar(.2 * big * k + .001); });
  }
  // How he holds himself: he gathers himself, and then lets go
  function castPose() {
    const u = smoothstep(S.t, 0, skill.wind * .8), out = smoothstep(S.t, skill.wind - .05, skill.wind + .12), k = H.kind, roof = eats && tight(pos); w.heat = 1.35; w.look = look; w.sniff = w.tall = w.low = w.reach = 0; if (!roof) w.four = map.crawls ? .5 : 0; w.jaw = .2 + .8 * out;
    if (k === 'stoker') { w.tall = .8 * u * (1 - out); w.sniff = .75 * out; w.jaw = .9; } // he rears up and slams the floor
    else if (k === 'skull') { w.four = lerp(w.four, .15, out); w.sniff = .5 * u * (1 - out); } else if (k === 'siren') { if (!roof) w.sniff = .5 * u * (1 - out); w.jaw = .3 + .7 * Math.max(out, u * .5); } else if (k === 'barker') { w.tall = .7 * u * (1 - out); w.jaw = .7; } else if (k === 'nobody') { w.tall = .9 * u * (1 - .6 * out); w.jaw = .3 + .7 * u; } else if (k === 'yeti') { w.tall = .6 * u * (1 - out); w.sniff = .3 * out; w.jaw = .35 + .65 * out; }
    else if (k === 'flesh') { w.four = 1; w.low = .7 * u * (1 - out); w.jaw = .9; } else if (k === 'guard') { w.tall = 1 * u * (1 - out); w.reach = out * (1 - smoothstep(S.t, skill.wind + .6, skill.wind + 1)); if (out) w.grab.set(pos.x + Math.sin(yaw) * 2, pos.y + below() + 1.4, pos.z + Math.cos(yaw) * 2); }
  }
  // Mayday walks upright with long slow strides, and goes down on all fours where there is a roof. He bends down for you, lifts you up to his horn and swallows you (meal in monster.js)
  function giantPose(st, run, busy, prey, me) {
    const roof = tight(pos); w.four = roof ? 1 : 0; w.low = 0; if (run) w.jaw = .35; w.sniff = roof ? 0 : st === REEL ? 1 - smoothstep(S.t, 2.3, 3) : st === SEARCH && M.speed < .5 ? .75 : st === CREEP ? .25 : 0; if (st !== GRAB) return;
    const t = prey && prey === me && S.caught ? S.caught : S.t, here = prey && Math.hypot(prey.pos.x - pos.x, prey.pos.z - pos.z) < 7 && !(prey === me && S.out), gone = t > MEAL.gulp[1] || !here; w.four = roof ? 1 : 0; w.reach = gone ? 0 : 1; w.jaw = gone ? .02 : smoothstep(t, 1.3, 1.9); w.heat = 1.35;
    if (here) { const down = 1 - clamp((prey.pos.y - pos.y - below() - .3) / 2.5, 0, 1); w.sniff = gone ? 0 : down; w.low = gone ? 0 : down; w.grab.copy(prey.pos).setY(prey.pos.y + .5); w.look = w.grab; if (prey === me && S.soft && t > .3) { w.sniff = .14 * smoothstep(t, 1.1, 2.3); w.low = 0; w.grab.y -= .95; w.look = past.set(pos.x + Math.sin(yaw) * 12, prey.pos.y + .2, pos.z + Math.cos(yaw) * 12); } /* his hands hold you lower, so that you see him */ } else { w.sniff = w.low = 0; w.look = null; }
  }
  function changed(from) { const st = S.state, mine = S.present && (S.target === S.me || !news.size); if (from === CHASE && st !== STRETCH && st !== GRAB && st !== CAST && mine) S.gone = true; if (st === ROAR || st === CHASE && from !== ROAR && from !== STRETCH && from !== CAST) say('monster_roar', .8, { ref: 5 }); if (st === STUN) { say('monster_growl', .9, { rate: .65 }); S.thump?.(.5, 120); } if (st === STRETCH || st === REEL) say('monster_growl', .7); if (st === CREEP && mine && !S.calm && !S.toldVoice) { S.toldVoice = true; tell('Shh! It can hear you talking'); } if (st === ROAR && mine && told++ < 3) tell(told === 1 ? map.hint : 'RUN!'); }
  function noise(dt) { if (!S.hear || mild() || S.near > 24 * WIDE) return; breathT -= dt; if (breathT < 0) { breathT = S.state === CHASE ? 1.7 : 3.6 + Math.random() * 1.5; if (S.state !== ROAR && S.state !== GRAB && S.state !== CAST) say('monster_breath', S.state === CHASE ? .55 : .4, { rate: S.state === CHASE ? 1.35 : 1, ref: 2 }); } scrapeT -= dt; if (scrapeT < 0) { scrapeT = 11 + Math.random() * 16; if (S.state === ROAM && M.speed > .4) say('monster_scrape', .4, { ref: 4 }); } }
  function hide() { M.root.visible = H.main.group.visible = false; M.look.uQc.value.setScalar(0); }
  function veil() { const c = S.caught, k = !c ? 0 : !S.long ? smoothstep(c, .75, 1.3) * (1 - smoothstep(c, 1.6, 2.4)) : Math.max(smoothstep(c, 2.5, 2.75) * (1 - smoothstep(c, 3.1, 3.9)), S.soft ? smoothstep(c, .08, .32) * (1 - smoothstep(c, .45, .95)) : 0); // in a headset you do not fly up to his mouth: it goes dark for a moment and you are there
    H.veil.visible = k > 0; H.veil.material.uniforms.k.value = k; }
  return { S, U, H, hit() { S.hitT = .6; }, stun() { S.stunT = .6; }, get feet() { return stand.set(pos.x, pos.y + map.height(pos.x, pos.z), pos.z); }, lure(p) { lure = { x: p.x, z: p.z }; }, // a loud noise somewhere: it goes to look
     update, share, hear, reset, go, pos, get yaw() { return yaw; }, set yaw(a) { yaw = a; }, minds, model: M, paths, leave() { news.clear(); S.me = ''; } };
}
