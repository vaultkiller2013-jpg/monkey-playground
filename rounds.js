// Runs rounds: starting one, sending everyone to the map, the jobs, the clock, the result and the coins. What a round is made of is in rounds-plan.js.
// Nobody is in charge. Each player tells the others which round it is, how long it has been going and which places are done. The newest round wins,
// the clock that is furthest ahead counts, and a place that is done stays done. So someone can leave, or come later, and nothing stops.
import * as T from 'three';
import { MAPS, JOBS, TWISTS, PLAIN, GATHER, SHOW, MOST, FIRST, choose, lay, pay } from './rounds-plan.js';

const NEAR = 1.15, HIGH = 2.4, AWAY = 8, LAST = 1e6, SETTLE = 1.5; // how close you must be to a place, how long you can be off the map, and how long the result waits for news from the others
const load = () => { try { const o = JSON.parse(localStorage.getItem('monkey-rounds')) ?? {}, list = (a, n) => Array.isArray(a) ? a.filter(i => Number.isInteger(i) && i >= 0 && i < n).slice(-8) : []; return { maps: list(o.maps, MAPS.length), twists: list(o.twists, TWISTS.length), day: typeof o.day === 'string' ? o.day : '', streak: Number.isInteger(o.streak) && o.streak > 0 ? Math.min(99, o.streak) : 0, paid: typeof o.paid === 'string' ? o.paid : '' }; } catch { return { maps: [], twists: [], day: '', streak: 0, paid: '' }; } };
const count = n => { let c = 0; for (; n; n &= n - 1) c++; return c; }, clock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// go: puts you somewhere. home: puts you back in the lobby. ground: the walkable spot next to a place, or null. can: whether a map is there. tell: a message for this player. onText: the line at the top
export function createRounds({ scene, wallet, sound, calm, go, home, ground, can = () => true, tell, onText = () => {} }) {
  const S = { phase: 'idle', rev: 0, map: 0, twist: 0, seed: 0, t: 0, done: 0, in: false, players: 0, mine: 0, caught: 0, carry: -1, stay: 0, came: 0, off: 0, end: 0, won: false, coins: 0, text: '' }, past = load(), mates = new Map();
  let L = null, over = '', wasHeld = false, bob = 0, empty = 0; const save = () => { try { localStorage.setItem('monkey-rounds', JSON.stringify(past)); } catch { /* until the page closes */ } }, on = () => S.phase !== 'idle', playing = () => S.phase === 'play' && S.in, key = () => `${S.seed}:${S.map}:${S.twist}`;

  // ---- what marks a place: a ring on the floor, a tall light and a dot that can be seen through walls
  const dotT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 4, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(.45, '#ffffffd0'); k.addColorStop(.6, '#ffffff40'); k.addColorStop(1, '#ffffff00'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const ringG = new T.RingGeometry(.82, 1, 40).rotateX(-Math.PI / 2), beamG = new T.CylinderGeometry(.09, .16, 5, 10, 1, true).translate(0, 2.5, 0), GOLD = new T.Color(0xffc800), marks = [];
  function mark(i) {
    if (marks[i]) return marks[i]; const g = new T.Group(), mat = (o, M = T.MeshBasicMaterial) => new M({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending, ...o });
    const ring = new T.Mesh(ringG, mat({ opacity: .8, side: T.DoubleSide })), beam = new T.Mesh(beamG, mat({ opacity: .28, side: T.DoubleSide })), dot = new T.Sprite(mat({ map: dotT, depthTest: false, opacity: .9 }, T.SpriteMaterial)); dot.renderOrder = 40; ring.position.y = .06; dot.position.y = 1.1; g.add(ring, beam, dot); g.visible = false; scene.add(g); return marks[i] = { g, ring, beam, dot };
  }
  const hideAll = () => { for (const m of marks) m.g.visible = false; };

  // ---- a round begins, goes on and ends
  function set(r) { Object.assign(S, { rev: r.rev, map: r.map, twist: r.twist, seed: r.seed, t: r.t ?? 0, done: r.done ?? 0, phase: 'gather', in: false, mine: 0, caught: 0, carry: -1, stay: 0, came: 0, off: 0, end: 0, won: false, coins: 0 }); L = lay(S); for (const q of L.tasks) for (const p of [q.at, q.to]) if (p) { const s = ground(L.id, p); if (s) { p.x = s.x; p.z = s.z; } p.y = L.y(p.x, p.z); } empty = 0; hideAll(); }
  // Starts a round for the room. want: { map, twist, seed } to choose them yourself. False when one is already going
  function start(want = {}) {
    if (on()) return false; const c = { ...choose(past, Math.random, can), ...want }; set({ ...c, rev: S.rev % LAST + 1 }); S.in = true; tell(`${L.name}! ${L.twist.name}: ${L.twist.say}`); sound.play('chime', { vol: .5 }); return true;
  }
  function join() { if (!on() || S.in || S.phase === 'result' || S.t > GATHER + L.limit * .7 || past.paid === key()) return false; S.in = true; if (S.phase === 'play') enter(); return true; }
  function quit() { if (!S.in) return; const was = S.phase; S.in = false; drop(); hideAll(); if (was === 'play') home(); }
  function enter() { S.came = S.t; S.off = 0; if (!past.maps.length || past.maps.at(-1) !== S.map) past.maps = [...past.maps, S.map].slice(-8); past.twists = [...past.twists, S.twist].slice(-8); save(); go({ x: L.at.x, y: L.y(L.at.x, L.at.z), z: L.at.z }, L.at.yaw); }
  function drop() { S.carry = -1; S.stay = 0; }
  function stop() { if (L) over = key(); S.phase = 'idle'; S.in = false; L = null; drop(); hideAll(); }
  function finish(won) { S.phase = 'result'; S.end = S.t; S.won = won; drop(); hideAll(); S.settled = false; S.shown = 0; }
  function settle() { // the coins, once for each round
    S.settled = true; S.won = S.done === L.all; if (!S.in) return; const total = L.tasks.length, here = (S.end - S.came) / Math.max(1, S.end - GATHER), left = 1 - (S.end - GATHER) / L.limit, day = new Date().toDateString();
    if (past.paid !== key()) { S.coins = pay({ mine: S.mine, done: count(S.done), total, won: S.won, left, here, streak: past.streak, twist: L.twist }); past.paid = key(); if (S.won) { past.streak++; if (past.day !== day && S.coins) { past.day = day; S.coins += FIRST; } } else past.streak = 0; save(); if (S.coins) wallet.add(S.coins); }
    sound.play(S.won ? 'coin' : 'buzz', { vol: .6 }); tell(`${S.won ? 'Round won!' : 'Out of time!'} ${count(S.done)} of ${total} done. +${S.coins} coins`);
  }
  function finished(i, gold) { S.done |= 1 << i; S.mine += gold ? 3 : 1; sound.play('chime', { vol: .5, rate: gold ? 1.5 : 1.1 }); }

  // Which places can be done now: in an ordered job only the next one
  const open = i => { const q = L.tasks[i]; if (S.done >> i & 1) return false; return !JOBS[q.kind].ordered || L.jobs[q.job].tasks.every(k => k >= i || S.done >> k & 1); };
  const at = (p, s) => Math.hypot(p.x - s.x, p.z - s.z) < NEAR && Math.abs(p.y - s.y) < HIGH;

  // P: you. held: a monster has you. beast: you are a monster. eye: where you look from
  function update(dt, { P, held, beast, eye }) {
    bob += dt; if (!on()) { S.players = 0; wasHeld = held; line(''); return; } S.t += dt; S.players = (S.in ? 1 : 0) + [...mates.values()].filter(Boolean).length;
    if (!S.players) { empty += dt; if (empty > 3) { stop(); line(''); return; } } else empty = 0; // everybody who played has gone
    if (S.phase === 'gather' && S.t >= GATHER) { S.phase = 'play'; if (S.in) enter(); }
    if (S.phase === 'play' && S.done === L.all) finish(true); else if (S.phase === 'play' && S.t >= GATHER + L.limit) finish(false);
    if (S.phase === 'result') { S.shown += dt; if (!S.settled && S.shown > SETTLE) settle(); if (S.shown > SHOW) { const back = S.in && L.in(P.pos.x, P.pos.z) && !held; if (S.in && held) { S.shown = SHOW; } else { stop(); if (back) home(); } } }
    if (playing()) {
      if (held && !wasHeld) { S.caught++; if (S.carry >= 0) tell('You dropped the crate'); drop(); }
      if (L.in(P.pos.x, P.pos.z)) S.off = 0; else if ((S.off += dt) > AWAY) { S.in = false; drop(); hideAll(); tell('You left the round'); }
    }
    if (playing() && !held && !beast) { let stood = false; L.tasks.forEach((q, i) => {
      if (!open(i)) { if (S.carry === i) drop(); return; } const J = JOBS[q.kind];
      if (J.pairs) { if (S.carry === i) { if (at(P.pos, q.to)) { drop(); finished(i, q.gold); } } else if (S.carry < 0 && at(P.pos, q.at)) { S.carry = i; sound.play('clank', { vol: .4 }); } }
      else if (at(P.pos, q.at)) { if (!J.stay) finished(i, q.gold); else { stood = true; if ((S.stay += dt) >= J.stay) { S.stay = 0; finished(i, q.gold); } } }
    }); if (!stood) S.stay = 0; }
    wasHeld = held; draw(eye); line(words());
  }
  function draw(eye) {
    if (!playing()) { hideAll(); return; } for (let i = 0; i < Math.max(marks.length, L.tasks.length); i++) {
      const q = L.tasks[i]; if (!q || !open(i)) { if (marks[i]) marks[i].g.visible = false; continue; } const m = mark(i), p = S.carry === i ? q.to : q.at, J = JOBS[q.kind], far = Math.hypot(p.x - eye.x, p.z - eye.z), beat = calm ? 1 : 1 + .06 * Math.sin(bob * 3 + i);
      m.g.visible = true; m.g.position.set(p.x, p.y, p.z); for (const k of [m.ring, m.beam, m.dot]) { k.material.color.setHex(J.color); if (q.gold) k.material.color.copy(GOLD); } const full = J.stay && S.stay > 0 && far < 2.5 ? S.stay / J.stay : 0; m.ring.scale.setScalar(beat * (1 - .8 * full)); m.dot.scale.setScalar((q.gold ? 1.5 : 1) * Math.max(.3, far * .028) * beat); m.dot.material.opacity = far < 2 ? .35 : .9;
    }
  }
  function words() {
    if (S.phase === 'gather') return S.in ? `${L.name}, ${L.twist.name}. Starts in ${Math.max(1, Math.ceil(GATHER - S.t))}` : `A round is starting: ${L.name}`; if (!S.in) return '';
    if (S.phase === 'result') return S.settled ? `${S.won ? 'You won!' : 'Out of time'} +${S.coins} coins` : S.won ? 'All jobs done!' : 'Time is up'; if (S.off > 0) return `Go back! ${Math.ceil(AWAY - S.off)}`; if (S.carry >= 0) return `${clock(GATHER + L.limit - S.t)}  Carry the crate to the light`;
    return `${clock(GATHER + L.limit - S.t)}  ` + L.jobs.map(j => `${JOBS[j.kind].short} ${j.tasks.filter(i => S.done >> i & 1).length}/${j.tasks.length}`).join(', ');
  }
  function line(text) { if (text !== S.text) { S.text = text; onText(text); } }

  // ---- what travels between players. rn: the round. rj: that you are playing in it
  function share() { return { rn: on() ? [S.rev, S.map, S.twist, S.seed, Math.round(S.t * 10), S.done] : null, rj: on() && S.in ? S.rev : null }; }
  const okay = q => Array.isArray(q) && q.length === 6 && q.every(n => Number.isInteger(n) && n >= 0) && q[0] > 0 && q[0] <= LAST && q[1] < MAPS.length && q[2] < TWISTS.length && q[3] > 0 && q[3] < 2147483648 && q[4] < 1e4 && q[5] < 1 << MOST;
  function hear(peers) {
    mates.clear(); for (const [id, p] of peers) {
      const q = p.rn; if (!okay(q)) continue; const [rev, map, twist, seed, t, done] = q, same = rev === S.rev && seed === S.seed; if (!can(MAPS[map])) continue;
      if (!on() ? `${seed}:${map}:${twist}` !== over : !same && (rev > S.rev || rev === S.rev && seed > S.seed)) { // someone new does not know how many rounds there have been, so while nothing goes on any round is news, but not the one that just ended
        if (S.phase === 'play' && S.in || S.phase === 'result') continue; /* yours is not over yet */ const mine = S.in && S.phase === 'gather'; set({ rev, map, twist, seed, t: t / 10 }); S.in = mine; /* two pressed Start at once: both play in the same one */ if (!mine && S.t < GATHER) tell(`A round is starting in ${L.name}`); }
      if (!L || rev !== S.rev || seed !== S.seed) continue; if (S.phase !== 'result') S.t = Math.max(S.t, t / 10); if (S.phase !== 'result' || !S.settled) S.done |= done & L.all; mates.set(id, p.rj === rev);
    }
  }
  return { S, start, join, quit, update, share, hear, get on() { return on(); }, get playing() { return playing(); }, get plan() { return L; }, get twist() { return playing() ? L.twist : PLAIN; }, get past() { return past; }, enter() { S.rev = 0; stop(); mates.clear(); }, leave() { mates.clear(); if (S.in && S.phase === 'play') home(); stop(); S.rev = 0; } };
}
