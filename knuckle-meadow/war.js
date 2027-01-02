// War: everybody in the room fights on the blue side against a red team. Extra gorillas can join either one. The host keeps the score.
import * as THREE from 'three';
import { WAR, BASES, sdf, normal, ray, height, focus, refocus } from './world.js?v=13';
import { makeBoard } from './board.js?v=13';
import { REST, wrap } from './npc.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, hypot, random, sin, cos, PI, atan2, abs } = Math, rnd = (a, b) => a + random() * (b - a), pick = a => a[random() * a.length | 0], BLUE = ['#2f7fd6', '#3b93dd', '#2a6cc0'], RED = ['#c8372c', '#d4492f', '#b02c33'], KINDS = ['rifle', 'shotgun', 'pistol'], RANGE = { rifle: 15, shotgun: 6, pistol: 10 };

export function makeWar(G) {
  const { scene, dummy, net, me } = G, MAXN = G.lite ? 8 : 12, S = { on: 0, my: 2, en: 4, goal: 15, sc: [0, 0], ph: '', win: 0, hp: {}, k: {} }, brains = new Map(), down = new Map(), calm = new Map(), t1 = V(), t2 = V(), n1 = V(); let dirty = false, sendT = 0, t = 0, kind = 'rifle', trigger = false, fresh = false, wasOn = 0, feed = '', feedT = 0, zoom = false;
  const mine = () => 'p' + net.slot, team = w => w[0] === 'p' ? 0 : +w.slice(1) < S.my ? 0 : 1, count = () => S.my + S.en, all = () => [...G.humans(), ...Array.from({ length: count() }, (_, i) => 'n' + i)], alive = w => S.hp[w] > 0;
  const board = makeBoard(scene, { name: 'WarBoard', ...WAR, press: k => { G.play('key', 1); act(k); }, keys: [['m-', 'MY TEAM -', -.39, 0, .22, '#2a6cc0'], ['m+', 'MY TEAM +', -.155, 0, .22, '#2a6cc0'], ['e-', 'ENEMY -', -.39, 1, .22, '#b5332e'], ['e+', 'ENEMY +', -.155, 1, .22, '#b5332e'], ['goal', 'FIRST TO', .1, 0, .2, '#6a5a2a'], ['go', 'START', .345, 0, .24, '#3e9b4f'], ['stop', 'STOP', .345, 1, .24, '#5a5f66']],
    draw(T) { const h = G.humans().length; T('WAR', 42, 60, '#ffe07a'); T('BLUE: your team', 105, 36, '#8cc4ff', 200); T('RED: enemy', 105, 36, '#ff9a8c', 570); T(S.on ? S.sc[0] : `${h} + ${S.my}`, 180, 92, '#8cc4ff', 200); T(S.on ? S.sc[1] : S.en, 180, 92, '#ff9a8c', 570); T(S.on ? 'kills' : h > 1 ? 'players + NPCs' : 'you + NPCs', 245, 30, '#8cc4ff', 200); T(S.on ? 'kills' : 'NPCs', 245, 30, '#ff9a8c', 570); T(`First team to ${S.goal} kills wins`, 292, 34); T('Everyone who joins your room is on your team', 334, 27, '#9fb8c8'); } });
  const tell = () => { dirty = true; };
  function act(k) { if (!G.boss()) return net.op({ t: 'wact', k }, 0); rule(k); }
  function rule(k) {
    if (k === 'go') { if (!S.on) start(); return; } if (k === 'stop') { if (S.on) stop(); return; } if (S.on) return;
    if (k === 'm+' && count() < MAXN) S.my++; if (k === 'm-' && S.my) S.my--; if (k === 'e+' && count() < MAXN) S.en++; if (k === 'e-' && S.en > 1) S.en--; if (k === 'goal') S.goal = { 5: 10, 10: 15, 15: 25, 25: 50, 50: 5 }[S.goal] || 15; tell();
  }
  function start() { G.stopOthers('war'); Object.assign(S, { on: 1, ph: 'get', win: 0, sc: [0, 0], hp: {}, k: {} }); t = 0; brains.clear(); down.clear(); calm.clear(); tell(); flush(); }
  function stop() { const w = all(); Object.assign(S, { on: 0, ph: '' }); for (const q of G.humans()) G.revive(q); brains.clear(); down.clear(); tell(); flush(); for (const q of w) if (q[0] === 'n') G.npc(+q.slice(1)).go(); }
  const flush = () => { board.draw(); net.op({ t: 'war', s: S }); dirty = false; sendT = 1; };

  /* ----- where to put people ----- */
  const clear = (x, z, r) => { const y = height(x, z) + .5; focus(V(x, y, z), 4); return sdf(x, y, z) > min(r, .46); };
  function spot(k) { const b = BASES[k]; for (let i = 0; i < 14; i++) { const a = random() * 7, d = rnd(.5, 4), x = b.x + cos(a) * d, z = b.z + sin(a) * d; if (clear(x, z, .46)) return { x, z, yaw: atan2(x, z) }; } return b; }
  function bring(w) { const q = spot(team(w)); S.hp[w] = 100; down.delete(w); G.revive(w, q); if (w[0] === 'n') { const n = G.npc(+w.slice(1)); brains.set(w, { w, kind: G.kindOf(w), p: n.to.p, v: V(), side: random() < .5 ? 1 : -1, t: random() * .4, see: false, foe: null, wait: rnd(.8, 2), burst: 0, far: rnd(.7, 1.25), turn: rnd(1, 3), stuck: 0, dodge: 0, skill: rnd(.8, 1.3) }); } }

  /* ----- getting hurt: the host counts ----- */
  function hurt(w, dmg, by, hit) {
    if (!S.on || S.ph !== 'play' || !alive(w) || team(w) === team(by)) return; S.hp[w] -= dmg; calm.set(w, 0); tell(); const d = V(...hit.d); if (w[0] === 'p') G.ouch(w, d, min(1, dmg / 50)); else G.npc(+w.slice(1)).flinch = 1;
    if (S.hp[w] > 0) return; S.hp[w] = 0; down.set(w, w[0] === 'p' ? 4 : 5.5); const k = team(by); S.sc[k]++; S.k[by] = (S.k[by] || 0) + 1; const line = { t: 'wfeed', by, w }; net.op(line); news(line); G.kill(w, hit); brains.delete(w); G.play('chime', .25);
    if (S.sc[k] >= S.goal) { S.ph = 'end'; S.win = k; t = 0; } flush();
  }
  const label = w => w === mine() ? 'You' : w[0] === 'p' ? 'Player ' + (+w[1] + 1) : (team(w) ? 'Red ' : 'Blue ') + (+w.slice(1) + 1), news = o => { feed = o.by === mine() ? `You got ${label(o.w)}` : o.w === mine() ? `${label(o.by)} got you` : `${label(o.by)} got ${label(o.w)}`; feedT = 3; };
  const ownerOf = sh => typeof sh.p?.own === 'string' ? sh.p.own : null;
  /** Your own bullets: show the wound at once, and let the host do the sums. */
  dummy.kit.warHit = (T, hits, d) => {
    const by = new Map(); for (const h of hits) { const w = ownerOf(h.sh), key = w && !h.sh.p.dyn && alive(w) && h.sh.p.on ? w : '*'; by.has(key) ? by.get(key).push(h) : by.set(key, [h]); }
    for (const [w, L] of by) {
      if (w === '*') { if (dummy.extra.jobs.length < 4) T.model === 'shotgun' ? dummy.guns.blast(L, d, L[0].p.distanceTo(me.head)) : dummy.guns.bullet(L[0], d); continue; }
      const dist = L[0].p.distanceTo(me.head), fall = T.model === 'shotgun' ? max(.35, 1 - dist / 32) : 1; let dmg = 0; for (const h of L) { const kn = dummy.kit.KIND(h.sh.p); dmg += T.dmg * fall * (kn === 2 ? 2.4 : kn === 3 ? 1 : .7); } const h = L.find(h => dummy.kit.KIND(h.sh.p) === 2) || L[0]; for (const q of L.slice(0, 3)) G.graze(q, d); G.hitMark?.();
      const hit = { p: h.sh.p.id, l: h.sh.m.worldToLocal(h.p.clone()).toArray().map(x => +x.toFixed(4)), d: d.toArray().map(x => +x.toFixed(3)), k: T.model, f: +dist.toFixed(1), c: L.length }; G.boss() ? hurt(w, dmg, mine(), hit) : net.op({ t: 'whit', w, v: +dmg.toFixed(1), h: hit }, 0);
    }
  };
  dummy.kit.spare = sh => { const w = ownerOf(sh); return !!w && S.on && team(w) === 0 && alive(w); };

  /* ----- what the other gorillas do (host only) ----- */
  function think(b, dt) {
    const n = G.npc(+b.w.slice(1)), p = b.p, K = team(b.w); b.t -= dt; b.turn -= dt; b.dodge -= dt; b.wait -= dt;
    if (b.t <= 0) { b.t = rnd(.25, .45); let best = null, s0 = 1e9; for (const w of Object.keys(S.hp)) { if (!alive(w) || team(w) === K) continue; const q = G.headOf(w); if (!q) continue; const d = q.distanceTo(p), see = d < 45 && sees(p, q), s = d + (see ? 0 : 22) + (b.foe === w ? -4 : 0); if (s < s0) { s0 = s; best = w; b.sees = see; } } if (best !== b.foe) b.wait = max(b.wait, rnd(.25, .7)); b.foe = best; if (b.turn < 0) { b.turn = rnd(.7, 2.2); b.side = pick([-1, 1, 1, -1, 0]); } }
    const q = b.foe && G.headOf(b.foe), want = t1.set(0, 0, 0); let speed = 3.3;
    if (q) { t2.subVectors(q, p).setY(0); const d = t2.length() || 1; t2.divideScalar(d); const R = RANGE[b.kind] * b.far; if (!b.sees || d > R * 1.25) want.copy(t2); else if (d < R * .5) want.copy(t2).negate(); want.x += -t2.z * b.side * (b.sees ? .9 : .35); want.z += t2.x * b.side * (b.sees ? .9 : .35); if (b.sees && abs(d - R) < R * .4) speed = 2.1; }
    if (b.dodge > 0) { n1.set(-want.z * b.side2, 0, want.x * b.side2); want.multiplyScalar(.25).add(n1); }
    for (const c of brains.values()) if (c !== b) { const dx = p.x - c.p.x, dz = p.z - c.p.z, d = hypot(dx, dz); if (d < 1.3 && d > .01) { want.x += dx / d * (1.3 - d) * 2; want.z += dz / d * (1.3 - d) * 2; } }
    if ((b.look = (b.look || 0) - dt) <= 0) { b.look = .3; b.list = focus(p, 3.5); } else refocus(b.list); n1.set(p.x, height(p.x, p.z) + .55, p.z); const gap = sdf(n1.x, n1.y, n1.z); if (gap < .54) { normal(n1, t2); t2.y = 0; if (t2.lengthSq() > .02) { t2.normalize(); const into = want.dot(t2); if (into < 0) want.addScaledVector(t2, -into); want.addScaledVector(t2, (.54 - gap) * 5); } }
    if (want.lengthSq() > .01) want.clampLength(0, 1); b.v.lerp(want.multiplyScalar(speed), 1 - Math.exp(-7 * dt)); const ox = p.x, oz = p.z; p.x += b.v.x * dt; p.z += b.v.z * dt; const r = hypot(p.x, p.z); if (r > 52) { p.x *= 52 / r; p.z *= 52 / r; } p.y += (height(p.x, p.z) + REST - p.y) * min(1, dt * 14);
    b.gone = (b.gone || 0) + hypot(p.x - ox, p.z - oz); if ((b.stuck += dt) > .8) { if (b.gone < .8 && !b.sees) { b.dodge = rnd(.7, 1.5); b.side2 = pick([-1, 1]); } b.stuck = b.gone = 0; }
    if (q) { t2.copy(q).addScaledVector(V(0, 1, 0), -.22).sub(p); n.to.yaw = atan2(-t2.x, -t2.z); n.to.pitch = atan2(t2.y + .2, hypot(t2.x, t2.z)); } else if (b.v.lengthSq() > .2) n.to.yaw = atan2(-b.v.x, -b.v.z);
    if (q && b.sees && b.wait <= 0 && abs(wrap(n.now.yaw - n.to.yaw)) < .15) { shoot(b, n, q); if (b.kind === 'rifle') { b.burst = b.burst > 0 ? b.burst - 1 : 2 + random() * 4 | 0; b.wait = b.burst > 0 ? .115 : rnd(.7, 1.7); } else b.wait = b.kind === 'shotgun' ? rnd(1, 1.9) : rnd(.35, .9); }
  }
  const mid = V(), dir = V(); function sees(a, b) { const d = a.distanceTo(b); focus(mid.copy(a).lerp(b, .5), d / 2); dir.subVectors(b, a).divideScalar(d || 1); const h = ray(a, dir, d, .02); return h < 0 || h > d - .35; }
  const pass = (o, d, c, r) => { const x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, a = x * d.x + y * d.y + z * d.z; if (a < 0) return -1; const e = x * x + y * y + z * z - a * a; return e < r * r ? a - Math.sqrt(r * r - e) : -1; };
  function shoot(b, n, q) {
    const S0 = dummy.guns.SPEC[b.kind], o = n.muzzle(V()), K = team(b.w), human = b.foe[0] === 'p', err = (.034 + (human ? .016 : 0) + (G.speedOf(b.foe) > 2.5 ? .022 : 0)) / b.skill, aim = V(q.x + rnd(-.1, .1), q.y - rnd(.05, .5), q.z + rnd(-.1, .1)).sub(o).normalize(); aim.x += (random() + random() - 1) * err * 1.6; aim.y += (random() + random() - 1) * err * 1.3; aim.z += (random() + random() - 1) * err * 1.6; aim.normalize(); n.kick(); focus(mid.copy(o).addScaledVector(aim, 18), 20); const wall = ray(o, aim, 45, .01); let len = wall < 0 ? 45 : wall; const got = new Map();
    for (let i = 0; i < S0.n; i++) { const d = S0.n > 1 ? V(aim.x + rnd(-1, 1) * .05, aim.y + rnd(-1, 1) * .05, aim.z + rnd(-1, 1) * .05).normalize() : aim; let best = null, far = wall < 0 ? 45 : wall; for (const w of Object.keys(S.hp)) { if (!alive(w) || team(w) === K) continue; const h = G.headOf(w); if (!h) continue; const a = pass(o, d, h, .19), c = pass(o, d, mid.copy(h).setY(h.y - .4), .26); if (a > 0 && a < far) { far = a; best = { w, d, a, head: true }; } if (c > 0 && c < far) { far = c; best = { w, d, a: c, head: false }; } } if (best) { const L = got.get(best.w); L ? L.push(best) : got.set(best.w, [best]); if (S0.n === 1) len = far; } }
    G.bang(b.kind, o, aim, len); for (const [w, L] of got) { const h = L.find(x => x.head) || L[0], at = o.clone().addScaledVector(h.d, h.a), skin = G.onSkin(w, h.head, at, h.d); if (!skin) continue; for (let i = 0; i < min(2, L.length); i++) G.graze(skin, h.d); const fall = S0.n > 1 ? max(.3, 1 - h.a / 26) : 1, ease = w[0] === 'p' ? .42 : .8; let dmg = 0; for (const x of L) dmg += S0.dmg * fall * ease * (x.head ? 1.8 : 1); hurt(w, dmg, b.w, { p: G.netId(skin.sh.p.id), l: skin.l.toArray(), d: h.d.toArray(), k: b.kind, f: h.a, c: L.length }); }
  }

  /* ----- everybody's part ----- */
  const gun = () => dummy.guns.war[net.slot];
  function arm(dt) {                                                          // the gun is in your right hand from start to finish
    for (const T of dummy.guns.war) { const f = T.seat === net.slot ? true : G.friendOn(T.seat); if ((!!S.on && f) === T.void) T.on_(!!S.on && f); }
    for (const T of dummy.guns.war) if (!T.void && T.seat !== net.slot) T.remote = T.fheld = true;
    if (!S.on) return; const T = gun(), k = 1, ok = alive(mine()) && !G.myDeath() && S.ph !== 'get'; if (T.model !== kind) setKind(kind);
    if (dummy.hold[k]?.part !== T) { if (ok && !dummy.hold[k] && !G.goneHand(k)) { T.node.position.copy(G.handAt(k)); G.giveGun(k, T); } } else if (!ok) { G.takeGun(k); T.node.position.set(0, -400, 0); T.still = 99; T.void = true; }
    if (ok && dummy.hold[k]?.part === T && trigger && (T.auto || fresh) && T.rest <= 0 && S.ph === 'play') { G.shoot(k); fresh = false; }
  }
  function setKind(k) { kind = k; const T = gun(); T.be(k); net.op({ t: 'wgun', i: net.slot, k }); G.play('pump', .6); }
  const W = {
    S, board, act, stop, get on() { return !!S.on; }, get busy() { return !!S.on; }, get zoom() { return zoom && S.on; }, get kind() { return kind; }, mine: () => S.hp[mine()] ?? 0,
    trig(v) { trigger = v; if (v) fresh = true; }, aimIn(v) { zoom = v; gun().zoom = v; }, swap(k) { if (!S.on) return; setKind(k || KINDS[(KINDS.indexOf(kind) + 1) % 3]); },
    step(dt) {
      board.update(dt); feedT -= dt; if (S.on !== wasOn) { wasOn = S.on; board.draw(); if (!S.on) { trigger = zoom = false; if (dummy.hold[1]?.part.war) G.takeGun(1); } }
      if (S.on) for (let i = 0; i < count(); i++) { const n = G.npc(i, true); if (n) { const k = team('n' + i); n.setFur((k ? RED : BLUE)[i % 3]); if (!n.on && alive('n' + i)) n.come(); if (n.on) n.hold(G.kindOf('n' + i)); } }
      if (G.boss()) {
        if (S.on) { t += dt; if (S.ph === 'get') { if (G.ready(count())) { for (const w of all()) bring(w); S.ph = 'play'; t = 0; flush(); } }
          else if (S.ph === 'play') { for (const w of G.humans()) if (S.hp[w] === undefined) bring(w); for (const b of brains.values()) think(b, dt); for (const [w, q] of down) if (q - dt <= 0) { bring(w); tell(); } else down.set(w, q - dt); for (const w of Object.keys(S.hp)) if (w[0] === 'p') { if (!G.humans().includes(w)) { delete S.hp[w]; down.delete(w); continue; } const c = (calm.get(w) || 0) + dt; calm.set(w, c); if (c > 5 && S.hp[w] > 0 && S.hp[w] < 100) { S.hp[w] = min(100, S.hp[w] + 14 * dt); if (S.hp[w] === 100) tell(); } } }
          else if (t > 7) stop(); focus(me.head, 7); }
        if ((dirty && sendT < .8) || (sendT <= 0 && (S.on || net.together))) flush(); sendT -= dt;
      }
      arm(dt);
    },
    op(o, from) {
      if (o.t === 'wact') { if (G.boss()) rule(o.k); } else if (o.t === 'whit') { if (G.boss() && o.h && Array.isArray(o.h.d) && Array.isArray(o.h.l) && Number.isFinite(o.v)) hurt(String(o.w), max(0, min(290, o.v)), 'p' + from, o.h); } else if (o.t === 'wfeed') news(o);
      else if (o.t === 'wgun') { const T = dummy.guns.war[o.i | 0]; if (T && T.seat === from) T.be(String(o.k)); }
      else if (o.t === 'war' && from === 0 && o.s && typeof o.s === 'object') { const was = S.on, n = o.s; for (const k of ['on', 'my', 'en', 'goal', 'win']) if (Number.isFinite(n[k])) S[k] = max(0, min(99, n[k] | 0)); S.my = min(S.my, 12); S.en = min(S.en, 12); S.ph = String(n.ph); if (Array.isArray(n.sc)) S.sc = n.sc.slice(0, 2).map(Number); S.hp = n.hp && typeof n.hp === 'object' ? n.hp : {}; S.k = n.k && typeof n.k === 'object' ? n.k : {}; if (was && !S.on) for (let i = 0; i < 12; i++) G.npcIf(i)?.go(); board.draw(); }
    },
    left() { if (S.on) { S.on = 0; S.ph = ''; for (let i = 0; i < 12; i++) G.npcIf(i)?.go(); G.revive('me'); board.draw(); } S.hp = {}; },
    hud() { if (!S.on) return null; const hp = max(0, Math.ceil(S.hp[mine()] ?? 100)); return { score: [['BLUE ' + S.sc[0], '#8cc4ff'], ['first to ' + S.goal, '#ffffff'], ['RED ' + S.sc[1], '#ff9a8c']], big: S.ph === 'get' ? 'Get ready' : S.ph === 'end' ? (S.win ? 'RED WINS' : 'YOUR TEAM WINS') : hp <= 0 ? 'You are down. Back in a moment' : '', hp, small: feedT > 0 ? feed : '', gun: kind }; }
  }; return W;
}
