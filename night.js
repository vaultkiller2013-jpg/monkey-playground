// Runs Night Shift. You and your friends do random jobs on a random map, take what you find, and get out before the monster has you. Then you cash out, or risk it all for one more night.
// What a night is made of is in night-plan.js, what it looks like in night-room.js, and how the monster thinks in hunter.js.
// As in Become the Monster nobody is in charge. Everyone tells the others which night it is, how long it has been going, and what is done and taken. The newest night wins, the clock that is
// furthest ahead counts, and what is done stays done. Your own game decides whether it caught you, and keeps your coins.
import * as T from 'three';
import { HUB_IN, GO, CASH, RING, inHub } from './hub-plan.js';
import { ARENAS } from './arena-plan.js';
import { BEASTS, TWISTS, JOBS, LOOT, LOOTS, MOST, PREP, OVER, WAITS, MOST_POT, KEEP, BONUS, pays, lay, haul } from './night-plan.js';
import { PLAIN, fresh } from './rounds-plan.js';
import { createHunter } from './hunter.js';
import { between } from './world.js';
import { F1 } from './panel.js';
import { XP } from './xp.js';

const { max, min, hypot, floor, ceil, random, sin, cos, round } = Math, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { smoothstep } = T.MathUtils, clamp = (n, a, b) => min(b, max(a, n));
const LAST = 1e6, LATE = 5, KEY = 'monkey-night', OUT = .4, FADE = .9, NEAR = 1.05, HIGH = 1.3, GRAB = .38, QUIT = 3; // the highest number of a night, how old one may be when you hear of it and still join, the fades, how close you must be to things, and how long you stand in a door to give up
const clock = s => { s = max(0, ceil(s)); return `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, coins = n => `${n} ${n === 1 ? 'coin' : 'coins'}`, whole = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const read = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* start over */ } const n = (k, m) => whole(o[k], 0, m) ? o[k] : 0, list = (k, m) => Array.isArray(o[k]) ? o[k].filter(i => whole(i, 0, m - 1)).slice(-8) : []; return { pot: n('pot', MOST_POT), best: n('best', 999), day: typeof o.day === 'string' ? o.day : '', maps: list('maps', ARENAS.length), twists: list('twists', TWISTS.length), beasts: list('beasts', BEASTS.length) }; };

// B: what night-room.js made. arena: the maps. role: what the night changes about you (mods.js). go: puts you somewhere. news: a big message, tell: a small one, onText: the line at the top
export function createNight({ scene, B, arena, U, sound, wallet, xp, calm, go, role, tell, news, onText = () => {}, floorAt, loud = () => 0, pulse = () => {} }) {
  const S = { rev: 0, on: false, map: 0, twist: 0, beast: 0, seed: 0, n: 1, t: 0, done: 0, loot: 0, fate: '', hub: false, ring: '', wait: WAITS[0], streak: 0, pot: 0, mine: 0, carry: -1, stay: 0, quit: 0, over: false, held: false, text: '', last: '', gate: null, gateT: 0 }, me = read(), mates = new Map(), who = [], known = new Map(), self = { id: '', pos: v(), vr: false, safe: false, lamp: false, voice: 0 };
  let L = null, hunter = null, map = null, id = 'me', ended = '', bob = 0, empty = 0, lureT = 0, flash = 0, boxes = [], ys = []; const tmp = v(), m4 = new T.Matrix4(), q4 = new T.Quaternion(), one = v(1, 1, 1), up = v(0, 1, 0), key = () => `${S.seed}:${S.map}:${S.twist}`, running = () => S.on && S.fate === 'run', save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { /* until the page closes */ } };
  if (me.pot) { wallet.add(me.pot); S.owed = me.pot; me.pot = 0; save(); } // you closed the game with coins still in the pot, so you get them now
  const count = n => { let c = 0; for (; n; n &= n - 1) c++; return c; }, open = i => !(S.done >> i & 1) && (!JOBS[L.tasks[i].kind].ordered || L.jobs[L.tasks[i].job].tasks.every(k => k >= i || S.done >> k & 1)), ready = () => S.done === L.all, made = () => L ? haul(L, S.n, S.done, S.loot) : 0, left = () => PREP + L.limit - S.t;

  // ---- the way from one place to another: it goes dark, you are moved, and it gets light again
  function pass(then, color = 0x050608) { S.gate = then; S.gateT = 0; B.veil.material.uniforms.c.value.set(color); sound.play('chime', { vol: .25, rate: .6 }); }
  function fade(dt) { if (!S.gateT && !S.gate) { B.veil.visible = false; return; } const was = S.gateT; S.gateT += dt; if (was < OUT && S.gateT >= OUT) { S.gateT = OUT; const f = S.gate; S.gate = null; f?.(); } const k = S.gateT < OUT ? smoothstep(S.gateT, 0, OUT * .9) : 1 - smoothstep(S.gateT, OUT + .12, OUT + FADE); B.veil.visible = k > 0; B.veil.material.uniforms.k.value = k; if (S.gateT > OUT + FADE) S.gateT = 0; }
  const spread = () => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % 7 - 3, home = () => go(v(HUB_IN.x + spread() * .5, .02, HUB_IN.z - .6), HUB_IN.yaw);

  // ---- a night begins and ends
  function set(r) { Object.assign(S, { rev: r.rev, map: r.map, twist: r.twist, beast: r.beast, seed: r.seed, n: r.n, t: r.t ?? 0, done: r.done ?? 0, loot: r.loot ?? 0, on: true, fate: '', mine: 0, carry: -1, stay: 0, quit: 0, over: false }); L = lay(S); empty = 0; }
  function begin() { // the lowest name in the ring draws the night. The harder number counts: friends who join someone on night 4 play night 4 too
    const n = 1 + max(S.streak, ...[...mates.values()].filter(m => m.ring).map(m => m.streak)), list = BEASTS.map((b, i) => i).filter(i => B.can(BEASTS[i].id)), beast = list[fresh(list.length, me.beasts.map(i => list.indexOf(i)).filter(i => i >= 0))], quiet = !me.best && n === 1;
    set({ rev: S.rev % LAST + 1, map: fresh(ARENAS.length, me.maps), twist: quiet ? 0 : fresh(TWISTS.length, me.twists), beast, seed: 1 + floor(random() * 2147483646), n }); enter();
  }
  function enter() {
    const W = L.twist, b = BEASTS[S.beast], k = min(6, S.n - 1), M = B.can(b.id) ? b : BEASTS.find(b => B.can(b.id)); S.fate = 'run'; S.ring = ''; S.last = ''; me.pot = 0; me.maps = [...me.maps, S.map].slice(-8); me.twists = [...me.twists, S.twist].slice(-8); me.beasts = [...me.beasts, S.beast].slice(-8); save();
    const rush = M.pace * W.beast * (.86 + .04 * k); drop(); const H = B.wild(M.id, S.map, { keys: ['no', 'ng', 'nb'], crawls: false, pace: 1, rush, mild: () => S.on && S.t < PREP ? 2 : 0, hint: 'It saw you! Run, and get out of its sight', tune: { sight: 12 + k, ears: 8 + k * .7, tired: 15 + k * 1.5, seen: 60, wide: 1.1 } }); map = H.map; hunter = createHunter({ H, U, sound, calm, los, tell }); hunter.S.thump = pulse; hunter.go(0, .5); /* it leaves its den as soon as it wakes up */ hunter.hear(peersNow, id === 'me' ? '' : id);
    const A = L.A; boxes = A.boxes.filter(b => !b.air); ys = null; pass(() => { role.on = true; role.beast = ''; const s = spread(); go(v(A.start.x + s * .55, .02, A.start.z - .2 + (s % 2) * .5), A.start.yaw); sound.play('thunk', { vol: .5 }); news(`NIGHT ${S.n}: ${A.name.toUpperCase()}`, `${W.name}. ${W.say}`); });
  }
  function drop() { if (!hunter) return; hunter.H.veil.visible = false; hunter = map = null; for (const { main } of Object.values(B.beasts)) main.M.root.visible = main.group.visible = false; }
  function stop() { if (!S.on) return; ended = key(); S.on = false; S.fate = ''; S.wait = WAITS[0]; S.carry = -1; hide(); }
  function plain() { role.on = false; role.beast = ''; role.speed = role.gravity = 1; }
  const earn = n => { const got = xp.gain(S.mine * XP.job + n); S.mine = 0; return got; }; // XP for the jobs you did yourself, and n more
  function escape() { const got = made(), n = S.n, more = earn(XP.out(n)); S.fate = 'home'; S.pot = min(MOST_POT, S.pot + got); S.streak = n; me.best = max(me.best, n); me.pot = S.pot; save(); S.last = `You got out of night ${n} with ${coins(got)} and ${more} XP!`; sound.play('coin', { vol: .7 }); pass(() => { plain(); home(); tell(`You made it! +${coins(got)}, +${more} XP. Cash out, or risk it?`); }, 0x9fe8b8); }
  function lose(why, how) { // how: 'now' you are already in the dark, 'gone' you have left by yourself. Otherwise it fades
     const all = S.pot + made(), kept = floor(all * KEEP), more = earn(0); S.fate = 'out'; S.pot = 0; S.streak = 0; S.carry = -1; me.pot = 0; save(); if (kept) wallet.add(kept); S.last = `${why} You kept ${coins(kept)}${more ? ` and got ${more} XP` : ''}.`; const f = () => { plain(); if (how !== 'gone') { home(); sound.play('land', { vol: .4 }); } tell(S.last); }; how ? f() : pass(f); }
  function cash(quiet) { if (!S.pot) return; const day = new Date().toDateString(), more = me.day === day ? 0 : BONUS, n = S.pot; me.day = day; me.pot = 0; save(); wallet.add(n + more); S.pot = 0; S.streak = 0; S.last = `You cashed out ${coins(n + more)}${more ? `, with ${more} for your first time today` : ''}.`; sound.play('coin', { vol: .8 }); if (!quiet) pulse(.6, 90); tell(S.last); }

  // Can it see from here to there? Only the walls and trunks of this map count
  function los(a, b) { if (between(boxes, a, b, 0)) return false; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1e-6; for (const p of L?.A.posts ?? []) { if (p.r < .2) continue; const u = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2; if (u > .02 && u < .98 && a.y + (b.y - a.y) * u < p.top && hypot(a.x + dx * u - p.x, a.z + dz * u - p.z) < p.r) return false; } return true; }

  // ---- every picture. eye, way: where you look from and to
  function update(dt, { P, eye, way, hands, vr, others, ear, k: size = 1, head, turn, busy }) {
    bob += dt; flash = max(0, flash - dt); const was = S.hub; S.hub = inHub(P.pos.x, P.pos.z); if (was && !S.hub && S.pot && !running()) cash(true); if (S.owed && S.hub) { S.last = `You left ${coins(S.owed)} here. They are yours now.`; S.owed = 0; } if (S.on) S.t += dt; fade(dt);
    if (S.hub) hub(dt, P); else S.ring = ''; B.stock.visible = running() && !S.hub;
    if (running()) play(dt, { P, eye, hands: vr ? hands : [], vr });
    if (S.on && !running() && ![...mates.values()].some(m => m.rev === S.rev && m.run)) { empty += dt; if (empty > 1.2) stop(); } else empty = 0; // everyone is out, one way or another
    if (hunter) chase(dt, { P, eye, way, vr, others, ear }); S.held = !!hunter && hunter.S.caught > 0 && !hunter.S.out;
    const night = running() && !S.hub; arena.lamp({ at: eye, way, k: night ? L.twist.dark ? 1.35 : .4 : 0, dim: night && L.twist.dark ? .16 : 1 }); // everyone has a lamp, but only without power do you really need it
    if (night) draw(dt, eye, P); say(words()); wrist(vr, hands, head, turn, size, busy);
  }
  const at = (P, hands, p, r) => hypot(P.pos.x - p.x, P.pos.z - p.z) < r && Math.abs(P.pos.y - p.y) < HIGH || hands.some(h => h.live && h.pos.distanceTo(tmp.set(p.x, p.y + .3, p.z)) < GRAB);
  function play(dt, { P, hands, vr }) {
    const W = L.twist; role.speed = W.speed; role.gravity = W.gravity; if (S.gate || S.gateT && S.gateT < OUT) return; const A = L.A;
    if (!A.in(P.pos.x, P.pos.z)) { lose('You left the shift.', 'gone'); return; } // through the button or with the L key
    if (S.held) return; let stood = false;
    L.tasks.forEach((q, i) => { // the jobs
      if (!open(i)) { if (S.carry === i) S.carry = -1; return; } const J = JOBS[q.kind]; if (J.pairs) { if (S.carry === i) { if (at(P, hands, q.to, NEAR)) { S.carry = -1; finished(i, true); } } else if (S.carry < 0 && at(P, hands, q.at, NEAR)) { S.carry = i; sound.play('clank', { vol: .35, rate: 1.2 }); pulse(.4, 50); tell(J.hold); } return; }
      if (!at(P, hands, q.at, NEAR)) return; if (!J.stay) { finished(i, true); return; } stood = true; if (S.stay === 0) sound.play(J.id === 'valve' ? 'creak' : 'splash', { vol: .4 }); S.at = i; if ((S.stay += dt) >= J.stay) { S.stay = 0; finished(i, true); } }); if (!stood) S.stay = 0;
    L.loot.forEach((l, i) => { if (!(S.loot >> i & 1) && at(P, hands, l.at, NEAR)) { S.loot |= 1 << i; took(l, true); } });
    let door = false; for (const o of A.outs) { const x = P.pos.x - o.x, z = P.pos.z - o.z; if (Math.abs(x * o.dx + z * o.dz) > .45 || Math.abs(x * o.dz - z * o.dx) > o.half || P.pos.y > 1.6) continue; if (ready() && o === L.exit) { escape(); return; } door = true; if (!S.quit) { sound.play('buzz', { vol: .3 }); tell(ready() ? 'This door is stuck. Go to the green light!' : `Not yet! Finish the jobs first. Stay in the door ${QUIT} seconds to give up`); } S.quit += dt; if (S.quit > QUIT) { lose('You gave up.'); return; } } if (!door) S.quit = 0;
    if (S.t > PREP + L.limit) { if (!S.over) { S.over = true; map.rush *= 1.08; sound.play('siren', { vol: .4 }); tell('Time is up! It knows where you are. GET OUT!'); } if (S.t > PREP + L.limit + OVER) { lose('The night is over, and you were still in there.'); return; } }
    if (hunter.S.host && S.over && (lureT -= dt) < 0) { lureT = 3.5; const p = who[0]?.pos; if (p) hunter.lure(who.reduce((a, q) => q.pos.distanceTo(hunter.pos) < a.pos.distanceTo(hunter.pos) ? q : a, who[0]).pos); }
  }
  function finished(i, mine) { if (mine && !(S.done >> i & 1)) S.mine++; S.done |= 1 << i; const q = L.tasks[i], J = JOBS[q.kind], p = q.to ?? q.at; sound.play('chime', mine ? { vol: .5, rate: 1.1 } : { at: [p.x, p.y + 1, p.z], vol: .5 }); if (mine) pulse(.7, 80); if (J.loud) { sound.play('steam', { at: [p.x, p.y + 1, p.z], vol: .8, to: 'sector', ref: 4 }); sound.play('clank', { at: [p.x, p.y + 1, p.z], vol: .7, to: 'sector', ref: 5 }); hear2(p); } if (ready()) { sound.play('horn', { vol: .3, rate: 1.1 }); news('ALL JOBS DONE', 'Run to the green light!'); } }
  function took(l, mine) { flash = .5; sound.play('coin', mine ? { vol: .45, rate: 1.1 } : { at: [l.at.x, l.at.y + .5, l.at.z], vol: .3 }); if (mine) pulse(.4, 40); if (LOOT[l.kind].loud) { sound.play('jingle', { vol: .7 }); hear2(l.at); if (mine) tell('The golden banana! It heard that. RUN!'); } }
  const hear2 = p => { if (hunter?.S.host && S.t > PREP) hunter.lure(p); };

  // the monster
  function chase(dt, { P, eye, way, vr, others, ear }) {
    const run = running() && !S.hub && !S.gate; who.length = 0; if (run) { self.id = hunter.S.me; self.pos.copy(P.pos); self.vr = vr; self.voice = loud(); tmp.copy(hunter.pos).setY(hunter.pos.y + 1.2).sub(eye).normalize(); self.lamp = tmp.dot(way) > .9; self.safe = false; who.push(self); }
    for (const [k, o] of others) { if (!o.monkey || o.hidden || !S.on || !mates.get(k)?.run || mates.get(k).rev !== S.rev) continue; const p = o.monkey.root.position; if (!L.A.in(p.x, p.z)) continue; let q = known.get(k); if (!q) known.set(k, q = { id: k, pos: v() }); q.pos.copy(p); q.vr = !!o.monkey.arms[0].curls; q.safe = q.lamp = false; const n = o.last?.vl; q.voice = Number.isFinite(n) ? clamp(n / 100, 0, 1) : 0; who.push(q); }
    hunter.update(dt, { inside: run, visible: run, who, ear: eye, vr, me: run ? self : null, players: [] }); void ear;
    if (hunter.S.out && S.fate === 'run') lose(`${BEASTS[S.beast].name} caught you!`, 'now'); if (run) sound.S.fear = max(sound.S.fear, hunter.S.fear, S.over ? .55 : 0); if (!S.on && !hunter.S.caught) drop();
  }

  // ---- in the room: the rings, and the countdown
  function hub(dt, P) {
    const ring = [['go', GO], ['cash', CASH]].find(([, p]) => hypot(P.pos.x - p.x, P.pos.z - p.z) < RING && P.pos.y < 1.2)?.[0] ?? ''; if (ring !== S.ring) { S.ring = ring; if (ring) sound.play('tick', { vol: .5 }); if (ring === 'cash') { if (S.pot) cash(); else { sound.play('buzz', { vol: .3 }); tell('Nothing to cash out yet. Work a night first!'); } } }
    const here = [...mates.values()].filter(m => m.hub && !m.run), ready = here.filter(m => m.ring).length + (ring === 'go' ? 1 : 0), all = here.length + 1; S.crew = [ready, all];
    if (!S.on && !S.gate && !S.gateT) { if (!ready) S.wait = WAITS[0]; else { const was = S.wait; S.wait -= dt; if (ready === all) S.wait = min(S.wait, WAITS[1]); if (ceil(was) !== ceil(S.wait) && S.wait < 5 && ring === 'go') sound.play('tick', { vol: .35 }); if (S.wait <= 0 && ring === 'go') { const first = [id, ...[...mates].filter(([, m]) => m.ring).map(([k]) => k)].sort()[0]; if (first === id || S.wait < -2.5) begin(); } } }
    B.rings.forEach((r, i) => { const on = i ? S.pot > 0 : true, full = ring === (i ? 'cash' : 'go'); r.o.material.opacity = 1; r.o.material.color.setHex(i ? on ? 0xffc93a : 0x4a4a3a : 0x3dff7a); r.d.material.opacity = full ? .5 : on ? .16 : .05; r.h.visible = on; r.h.scale.y = full ? 1.7 : calm ? 1 : 1 + .15 * sin(bob * 2.4 + i); });
    const n = S.streak + 1, k = Math.round(pays(n) * 100) / 100, best = me.best ? `Your best: ${me.best} ${me.best === 1 ? 'night' : 'nights'} in a row` : 'New here? Read the rules on the left', go = [S.pot ? 'ONE MORE NIGHT' : 'START NIGHT 1', S.pot ? `Night ${n} pays x${k}` : 'Stand in the green ring'];
    B.board({ ...(S.on ? { title: `NIGHT ${S.n} IS ON: ${L.A.name.toUpperCase()}`, big: S.over || left() < 0 ? 'OVERTIME' : clock(left()), lines: [`${[...mates.values()].filter(m => m.run && m.rev === S.rev).length} still inside, ${coins(made())} so far`, S.last || 'You can join the next night'], hot: true } : ready ? { title: `NIGHT ${n} STARTS IN`, big: String(max(0, ceil(S.wait))), lines: [all > 1 ? `${ready} of ${all} are ready` : 'The map, the monster and the twist are a surprise', best], hot: true } : { title: 'NIGHT SHIFT', big: S.pot ? `${S.pot} IN THE POT` : 'CLOCK IN', lines: S.pot ? [S.last, `Cash out now, or risk it. Night ${n} pays x${k}`, best] : [S.last || 'Do the jobs, grab the loot, get out alive', best] }), go, goOn: !S.on, cash: ['CASH OUT', S.pot ? `Take ${coins(S.pot)}` : 'Nothing in the pot yet'], cashOn: S.pot > 0 });
  }

  // ---- what you see: things, marks and loot
  function draw(dt, eye, P) {
    if (!ys) { ys = true; const y = p => floorAt(p.x, p.z, p.y + .5); for (const q of L.tasks) { q.at.y = y(q.at); if (q.to) q.to.y = y(q.to); } for (const l of L.loot) l.at.y = y(l.at); } // everything stands on the floor that is really there
    for (let i = 0; i < MOST; i++) {
      const q = L.tasks[i], { main, more, goal } = B.props[i], { m, dot } = B.marks[i]; if (!q) { main.visible = more.visible = goal.visible = m.visible = dot.visible = false; continue; } const J = JOBS[q.kind], G = B.shapes[J.id], done = !!(S.done >> i & 1), mine = S.carry === i, busy = S.stay > 0 && S.at === i ? S.stay / J.stay : 0, a = i * 2.1;
      main.visible = !done || !['trash', 'slime', 'fuse'].includes(J.id); if (main.geometry !== G.main) main.geometry = G.main; main.position.set(q.at.x, q.at.y, q.at.z); main.rotation.set(0, a, 0); main.scale.setScalar(J.id === 'slime' ? 1 - .85 * busy : J.id === 'trash' || J.pairs ? 1.25 : 1); more.visible = !!G.more; goal.visible = !!G.goal;
      if (G.more) { if (more.geometry !== G.more) more.geometry = G.more; more.position.copy(main.position); if (J.id === 'valve') { more.position.y += .92; more.position.x += sin(a) * .22; more.position.z += cos(a) * .22; more.rotation.set(0, a, done ? 9 : busy * 9, 'YXZ'); more.material.color.setHex(done ? 0x60ff80 : 0xffffff); } else { more.rotation.set(0, a, 0); more.material.color.setHex(done ? 0xffb040 : 0x2c2a34); } }
      if (G.goal) { if (goal.geometry !== G.goal) goal.geometry = G.goal; goal.position.set(q.to.x, q.to.y, q.to.z); goal.rotation.set(0, a + 1, 0); goal.material.color.setHex(done && J.id === 'fuse' ? 0x80ff90 : 0xffffff); if (mine) { main.position.set(P.pos.x + sin(P.yaw) * .1, P.pos.y + 1.12, P.pos.z + cos(P.yaw) * .1); main.rotation.y = P.yaw + 1.57; main.scale.setScalar(.8); if (vrHand) { main.position.copy(vrHand.pos); main.position.y += .06; main.scale.setScalar(.6); } } else if (done && J.id === 'pizza') main.position.set(q.to.x, q.to.y + .74, q.to.z); }
      const show = open(i) && !(S.carry >= 0 && J.pairs && !mine), p = mine ? q.to : q.at; m.visible = dot.visible = show; if (show) mark(m, dot, p, J.color, eye, 1 - .75 * busy, i);
    }
    { const { m, dot } = B.marks[MOST], on = ready(); m.visible = dot.visible = on; if (on) { mark(m, dot, { x: L.exit.x + L.exit.dx * .5, y: 0, z: L.exit.z + L.exit.dz * .5 }, 0x3dff7a, eye, 1.15, 0); dot.scale.multiplyScalar(1.6); } }
    const n = LOOT.map(() => 0), s = B.shine.geometry.attributes.position; L.loot.forEach((l, i) => { const o = B.loot[l.kind], far = S.loot >> i & 1; s.setXYZ(i, l.at.x, far ? -99 : l.at.y + .35, l.at.z); if (far) return; tmp.set(l.at.x, l.at.y + .06 + (calm ? 0 : .05 * sin(bob * 2 + i)), l.at.z); m4.compose(tmp, q4.setFromAxisAngle(up, calm ? i : bob * 1.2 + i), one); o.setMatrixAt(n[l.kind]++, m4); }); s.needsUpdate = true; B.loot.forEach((o, i) => { o.count = n[i]; o.instanceMatrix.needsUpdate = true; });
  }
  function mark(m, dot, p, color, eye, k, i) { const far = hypot(p.x - eye.x, p.z - eye.z), beat = calm ? 1 : 1 + .06 * sin(bob * 3 + i); m.position.set(p.x, p.y, p.z); m.scale.set(k * beat, 1, k * beat); m.material.color.setHex(color); m.material.opacity = .9; dot.position.set(p.x, p.y + 1.3, p.z); dot.material.color.setHex(color); dot.material.opacity = far < 2 ? .25 : .9; dot.scale.setScalar(max(.28, far * .026) * beat); }
  function hide() { B.stock.visible = false; }

  function words() {
    if (S.hub) return S.on || S.gate ? '' : S.ring === 'go' ? S.crew[0] < S.crew[1] ? `Night ${S.streak + 1} starts in ${ceil(max(0, S.wait))}\n${S.crew[0]} of ${S.crew[1]} are ready` : `Night ${S.streak + 1} starts in ${ceil(max(0, S.wait))}` : S.pot ? `${S.pot} in the pot\nGreen ring: one more night. Gold ring: cash out` : 'Stand in the green ring to start';
    if (!running() || S.gate) return ''; const pay = `Loot ${made()}`; if (S.t < PREP) return `${BEASTS[S.beast].name} wakes up in ${ceil(PREP - S.t)}\n${list()}`; if (S.over) return `OVERTIME ${clock(left() + OVER)}  ${pay}\n${ready() ? 'Run to the green light!' : list()}`; if (S.carry >= 0) return `${clock(left())}  ${pay}\n${JOBS[L.tasks[S.carry].kind].hold}`; return `${clock(left())}  ${pay}\n${ready() ? 'Run to the green light!' : list()}`;
  }
  const list = () => L.jobs.filter(j => !j.tasks.every(i => S.done >> i & 1)).map(j => `${JOBS[j.kind].short} ${count(j.tasks.reduce((a, i) => a | S.done & 1 << i, 0))}/${j.tasks.length}`).join(', ');
  function say(s) { if (s !== S.text) { S.text = s; onText(s.replace('\n', '  ')); } }

  // ---- in a headset the same words float over your left hand
  let vrHand = null; const slate = (() => { const c = document.createElement('canvas'); c.width = 640; c.height = 200; const g = c.getContext('2d'), tex = new T.CanvasTexture(c), m = new T.Mesh(new T.PlaneGeometry(.30, .094), new T.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, fog: false, toneMapped: false })); tex.colorSpace = T.SRGBColorSpace; m.renderOrder = 45; m.visible = false; m.frustumCulled = false; scene.add(m); let was = ''; const line = (s, y, px, col) => { g.fillStyle = col; do g.font = `400 ${px}px ${F1}`; while (g.measureText(s).width > 590 && (px -= 3) > 24); g.fillText(s, 320, y, 600); };
    return { m, write(s) { if (s === was) return; was = s; g.clearRect(0, 0, 640, 200); g.fillStyle = '#0c1226e0'; g.beginPath(); g.roundRect(6, 6, 628, 188, 36); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; const [a, b] = s.split('\n'); line(a, b ? 66 : 100, 62, '#ffd24a'); if (b) line(b, 142, 46, '#e8f0ff'); tex.needsUpdate = true; } }; })();
  function wrist(vr, hands, head, turn, k, busy) { const h = vr && S.text && hands.find(h => h.live && h.side === 'left'); vrHand = vr ? hands.find(h => h.live && h.side === 'right') ?? null : null; slate.m.visible = !!h && !busy && !S.gate; if (!slate.m.visible) return; slate.write(S.text); slate.m.position.copy(h.pos).addScaledVector(up, .13 * k); slate.m.scale.setScalar(k); slate.m.quaternion.setFromRotationMatrix(m4.lookAt(head, slate.m.position, up)); void turn; }

  // ---- what travels between players. nq: the night. nw: [1 in the room and 2 in the night, the night you are in, 1 in the green ring, how many nights you have behind you, the countdown]
  let peersNow = new Map(); function share() { return { nq: S.on && (S.hub || running()) ? [S.rev, S.map, S.twist, S.beast, S.seed, S.n, round(S.t * 10), S.done, S.loot] : null, nw: running() ? [2, S.rev, 0, S.streak, 0] : S.hub ? [1, 0, S.ring === 'go' ? 1 : 0, S.streak, round(max(0, S.wait) * 10)] : null, ...(hunter && running() ? hunter.share() : { no: null, ng: null, nb: null }) }; }
  const okay = q => Array.isArray(q) && q.length === 9 && whole(q[0], 1, LAST) && whole(q[1], 0, ARENAS.length - 1) && whole(q[2], 0, TWISTS.length - 1) && whole(q[3], 0, BEASTS.length - 1) && whole(q[4], 1, 2147483646) && whole(q[5], 1, 999) && whole(q[6], 0, 9999) && whole(q[7], 0, (1 << MOST) - 1) && whole(q[8], 0, (1 << LOOTS) - 1);
  function hear(peers, mine) {
    if (mine) id = mine; peersNow = peers; hunter?.hear(peers, mine); mates.clear(); for (const [k, p] of peers) {
      const w = Array.isArray(p.nw) && p.nw.length === 5 && whole(p.nw[0], 1, 2) && whole(p.nw[1], 0, LAST) && whole(p.nw[2], 0, 1) && whole(p.nw[3], 0, 998) && whole(p.nw[4], 0, 999) ? p.nw : null; if (w) { mates.set(k, { hub: w[0] === 1, run: w[0] === 2, rev: w[1], ring: w[0] === 1 && w[2] === 1, streak: w[3] }); if (w[0] === 1 && w[2] && S.hub && !S.on && S.ring === 'go' && w[4] < S.wait * 10) S.wait = max(S.wait > .5 ? .05 : S.wait, w[4] / 10); } // whoever has waited longest is right about the time
      const q = p.nq; if (!w || !okay(q)) continue; const [rev, map, twist, beast, seed, n, t, done, loot] = q, same = S.on && rev === S.rev && seed === S.seed;
      if (!same && w[0] === 2 && (!S.on ? `${seed}:${map}:${twist}` !== ended : (rev > S.rev || rev === S.rev && seed > S.seed) && (S.fate === '' || S.t < LATE))) { // someone began a night. You go along when you stood in the ring, or when both of you began one at the same moment
        const with2 = S.hub && S.ring === 'go' || running() && S.t < LATE; if (!with2 && !S.hub) continue; if (S.on) { S.on = false; S.fate = ''; } set({ rev, map, twist, beast, seed, n, t: t / 10, done, loot }); if (with2 && t / 10 < LATE) enter(); }
      if (!S.on || rev !== S.rev || seed !== S.seed) continue; S.t = max(S.t, t / 10); const d = done & L.all & ~S.done, g = loot & ~S.loot; if (running() && !S.gate) { for (let i = 0; i < MOST; i++) if (d >> i & 1) finished(i, false); L.loot.forEach((l, i) => { if (g >> i & 1) took(l, false); }); } S.done |= d; S.loot |= g;
    }
  }
  function quit() { if (running()) lose('You left the shift.', 'now'); stop(); drop(); mates.clear(); S.rev = 0; } // you joined or left an online room
  return { S, me, share, hear, update, begin, escape, get plan() { return L; }, get hunter() { return hunter; }, get running() { return running(); }, get minds() { return running() || !!S.gate; }, /* the doors out are ours, also while it goes dark */ get twist() { return running() && !S.hub ? L.twist : PLAIN; }, get sees() { return S.hub || running(); }, enter: quit, leave() { quit(); id = 'me'; } };
}
