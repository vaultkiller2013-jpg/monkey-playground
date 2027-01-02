// Russian roulette. The revolver spins on the table and picks who starts. On your turn you shoot somebody else or yourself;
// a blank at somebody else means your next shot is at yourself. The host loads the gun and is the only one who knows where the bullet is.
import * as THREE from 'three';
import { ROULETTE as R } from './world.js?v=13';
import { makeBoard } from './board.js?v=13';
import { REST, lookTo } from './npc.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, random, sin, cos, PI, atan2, exp, abs } = Math, rnd = (a, b) => a + random() * (b - a), SPIN = 3.6, FURS = ['#c4512d', '#dc9a33', '#7d4a9c'];

export function makeRoulette(G) {
  const { scene, dummy, net, me } = G, T = dummy.guns.revolver, S = { on: 0, n: 1, who: [], up: [], turn: 0, must: 0, at: -1, ph: '', shot: 0, sc: {}, last: '' }, table = V(R.x, R.y + R.top + .032, R.z), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), gp = V(), gq = new THREE.Quaternion(), t1 = V(), t2 = V(); let t = 0, bullet = 0, think = 2, seen = '', wasOn = 0, from = 1, dirty = false, sendT = 0, tick = 0, turnW = 0, vrHand = 1, hint = '', hintT = 0;
  const mine = () => 'p' + net.slot, name = w => w === mine() ? 'You' : w[0] === 'p' ? 'Player ' + (+w[1] + 1) : 'NPC ' + (+w.slice(1) + 1), cur = () => S.who[S.turn], myTurn = () => S.on && S.ph === 'aim' && cur() === mine();
  const npcs = () => { const h = G.humans().length; return max(h < 2 ? 1 : 0, min(S.n, 4 - h)); }, a = atan2(R.x, R.z), board = makeBoard(scene, { name: 'RouletteBoard', x: R.x + sin(a) * 1.95, z: R.z + cos(a) * 1.95, yaw: a + PI, tall: 1.0, press: k => { G.play('key', 1); act(k); }, keys: [['-', 'NPC -', -.34, 0, .24, '#6a5a2a'], ['+', 'NPC +', -.07, 0, .24, '#6a5a2a'], ['go', 'START', .27, 0, .34, '#3e9b4f'], ['stop', 'STOP', .27, 1, .34, '#b5332e']],
    draw(T) { const h = G.humans().length; T('RUSSIAN ROULETTE', 46, 58, '#ffe07a'); if (S.on) { S.who.forEach((w, i) => T(`${name(w)}: ${S.sc[w] || 0} won${S.up[i] ? '' : ', dead'}`, 112 + i * 44, 38, !S.up[i] ? '#ff9a8c' : i === S.turn && S.ph !== 'win' ? '#ffe07a' : '#dff1ff')); T(localise(S.last) || 'One bullet, six chambers', 325, 32, '#9fb8c8'); } else { T(`${h} ${h > 1 ? 'players' : 'player'} + ${npcs()} NPC`, 130, 60); T('One bullet, six chambers.', 205, 34, '#9fb8c8'); T('Shoot them with a blank and', 255, 34, '#9fb8c8'); T('your next shot is at yourself.', 300, 34, '#9fb8c8'); } } });
  const flush = () => { board.draw(); net.op({ t: 'rr', s: S }); dirty = false; sendT = 1.5; }, go = (ph, say) => { S.ph = ph; t = 0; if (say !== undefined) S.last = say; flush(); };
  function act(k) { if (!G.boss()) return net.op({ t: 'ract', k }, 0); rule(k, mine()); }
  function rule(k, w) {
    if (k === 'go') { if (!S.on) start(); } else if (k === 'stop') { if (S.on) stop(); } else if (k === '+') { S.n = min(3, npcs() + 1); flush(); } else if (k === '-') { S.n = max(0, npcs() - 1); flush(); }
    else if (typeof k === 'number' && S.on && S.ph === 'aim' && cur() === w && S.up[k]) { if (S.must && k !== S.turn) return; S.at = k; go('cock'); }
  }
  const seat = i => { const n = S.who.length, b = a + PI / 2 + (n === 3 ? PI / 2 : n === 4 ? PI / 4 : 0) + i / n * PI * 2; return { x: R.x + sin(b) * 1.18, z: R.z + cos(b) * 1.18, yaw: b }; };
  function start() { G.stopOthers('roulette'); const k = npcs(); Object.assign(S, { on: 1, who: [...G.humans(), ...Array.from({ length: k }, (_, i) => 'n' + i)], sc: {}, last: '' }); S.up = S.who.map(() => 1); go('get'); }
  function stop() { const w = S.who; Object.assign(S, { on: 0, ph: '', who: [], up: [] }); flush(); for (const q of w) if (q[0] === 'n') G.npc(+q.slice(1)).go(); else G.revive(q); }
  function spin() { const L = S.who.map((_, i) => i).filter(i => S.up[i]); S.turn = L[random() * L.length | 0]; S.must = 0; S.at = -1; S.shot = 0; bullet = random() * 6 | 0; go('spin', 'Spinning...'); }
  const next = () => { do S.turn = (S.turn + 1) % S.who.length; while (!S.up[S.turn]); };
  /** Host: the trigger has been pulled. */
  function fire() {
    const live = S.shot === bullet, by = cur(), to = S.who[S.at], self = by === to; S.shot++; G.actNow(() => { const o = { t: 'rshot', by, to, live: live ? 1 : 0 }; net.op(o); bangOrClick(o); });
    if (!live) { S.last = self ? `${name(by)} pulled the trigger: blank` : `Blank! ${name(by)} must now shoot ${by === mine() ? 'yourself' : 'themselves'}`; go('blank'); return; }
    S.up[S.at] = 0; const h = G.headOf(to), d = self ? sideOf(to) : t1.subVectors(h, G.headOf(by)).normalize().clone(), skin = G.onSkin(to, true, h.clone().addScaledVector(d, -.35), d); if (skin) G.kill(to, { p: G.netId(skin.sh.p.id), l: skin.l.toArray(), d: d.toArray(), k: 'revolver', f: 1, c: 9 });
    go('dead', self ? `${name(by)} shot ${by === mine() ? 'yourself' : 'themselves'}` : `${name(by)} shot ${to === mine() ? 'you' : name(to)}`);
  }
  const sideOf = w => { const y = G.yawOf(w); return V(-cos(y), .02, sin(y)).normalize(); };   // from the right temple to the left
  function bangOrClick(o) { const h = G.headOf(o.by); if (!h) return; turnW += PI / 3; if (o.live) { const ax = V(0, 0, -1).applyQuaternion(T.node.quaternion), mz = V(0, T.up, T.muzzle).applyMatrix4(T.node.matrixWorld); dummy.guns.bang('revolver', mz, ax); T.kick = 1; } else { G.play('open', .9); G.play('clink', .7); } }
  function host(dt) {
    t += dt; const gone = S.who.findIndex(w => w[0] === 'p' && !G.humans().includes(w)); if (gone >= 0) { S.who.splice(gone, 1); S.up.splice(gone, 1); if (S.who.length < 2) return stop(); S.turn = S.turn % S.who.length; if (S.ph !== 'get') { S.up = S.who.map(() => 1); return go('get'); } }
    if (S.ph === 'get') { if (G.ready(S.who.filter(w => w[0] === 'n').length) && t > .1) { S.who.forEach((w, i) => { S.up[i] = 1; G.revive(w, seat(i)); }); spin(); } }
    else if (S.ph === 'spin') { if (t > SPIN + .7) { think = rnd(1.4, 2.8); go('aim', `${name(cur())} ${cur() === mine() ? 'go' : 'goes'} first`); } }
    else if (S.ph === 'aim') { const w = cur(); if (w[0] === 'n' && t > think) { const L = S.who.map((_, i) => i).filter(i => S.up[i] && i !== S.turn); rule(S.must || random() < .42 ? S.turn : L[random() * L.length | 0], w); } else if (t > 45) rule(S.turn, w); }
    else if (S.ph === 'cock') { if (t > (G.inVR(cur()) ? .03 : 1.15)) fire(); }
    else if (S.ph === 'blank') { if (t > 1.5) { const self = S.at === S.turn; S.at = -1; if (self) { S.must = 0; next(); } else S.must = 1; think = rnd(1.2, 2.6); go('aim'); } }
    else if (S.ph === 'dead') { if (t > 3.4) { const L = S.who.filter((_, i) => S.up[i]); if (L.length > 1) spin(); else { S.sc[L[0]] = (S.sc[L[0]] || 0) + 1; go('win', `${name(L[0])} ${L[0] === mine() ? 'win' : 'wins'} the round`); } } }
    else if (S.ph === 'win') { if (t > 3.2) { S.up = S.who.map(() => 1); S.who.forEach((w, i) => G.revive(w, seat(i))); spin(); } }
  }
  /** How somebody holds the gun: at a person, at themselves, or up and ready. */
  function grip(w, at, outP, outQ) {
    const h = G.headOf(w), y = G.yawOf(w), r = (x, yy, z, o) => o.set(x * cos(y) + z * sin(y), yy, -x * sin(y) + z * cos(y)).add(h); if (at === w) { r(.5, .03, .03, outP); lookTo(outP, t2.copy(h).setY(h.y + .03), outQ); } else if (at) { const o = G.headOf(at); t2.copy(o).sub(h); const yy = atan2(-t2.x, -t2.z); outP.set(.2 * cos(yy) - .5 * sin(yy), -.16, -.2 * sin(yy) - .5 * cos(yy)).add(h); lookTo(outP, t2.copy(o).setY(o.y - .03), outQ); } else { r(.25, -.24, -.42, outP); outQ.setFromEuler(e1.set(.95, y + .25, 0)); }
  }
  const target = () => S.ph === 'cock' || S.ph === 'blank' && t < .9 || S.ph === 'dead' && t < .7 ? S.who[S.at] : null, holding = () => S.on && ['aim', 'cock', 'blank', 'dead'].includes(S.ph) && !(S.ph === 'dead' && (t > .8 || S.at === S.turn && t > .05));
  const M = {
    S, board, act, stop, seat, get on() { return !!S.on; }, get seated() { return S.on && S.ph !== 'get' && S.who.includes(mine()) ? seat(S.who.indexOf(mine())) : null; }, myTurn,
    /** Mouse and touch: k 0 shoots somebody else, 1 shoots yourself. */
    choose(k) { if (!myTurn()) return; if (k) return act(S.turn); if (S.must) { hint = 'That was a blank. Now it has to be you'; hintT = 2.5; return; } let best = -1, s = -9; S.who.forEach((w, i) => { if (i === S.turn || !S.up[i]) return; const d = t1.subVectors(G.headOf(w), me.head).normalize().dot(me.look); if (d > s) { s = d; best = i; } }); if (best >= 0) act(best); },
    /** VR: whoever the barrel points at when the trigger goes. */
    vrPull(k) { if (!myTurn() || k !== vrHand) return; T.node.updateWorldMatrix(true, false); const o = V(0, T.up, 0).applyMatrix4(T.node.matrixWorld), d = V(0, 0, -1).applyQuaternion(T.node.quaternion), near = (c, r) => { t1.subVectors(c, o); const a = t1.dot(d); return a > 0 && t1.addScaledVector(d, -a).length() < r; }; if (near(me.head, .24)) return act(S.turn); let best = -1, s = 0; S.who.forEach((w, i) => { if (i === S.turn || !S.up[i]) return; t1.subVectors(t2.copy(G.headOf(w)).setY(G.headOf(w).y - .15), o).normalize(); const c = t1.dot(d); if (c > s) { s = c; best = i; } }); if (best >= 0 && s > .93) { if (S.must) { hint = 'That was a blank. Now it has to be you'; hintT = 2.5; } else act(best); } else { hint = 'Point it at them, or at your own head'; hintT = 2.5; } },
    vrGrip(k) { if (myTurn()) vrHand = k; },
    /** Before the bodies are posed: my own arm. */
    pre(dt) { if (!S.on || !holding() || cur() !== mine() || G.vrOn()) return; grip(mine(), target(), gp, gq); G.holdGun(1, gp, gq); },
    step(dt) {
      board.update(dt); hintT -= dt; if (!G.boss()) t += dt; if (S.on !== wasOn) { wasOn = S.on; board.draw(); if (!S.on) { T.void = false; T.remote = false; T.home(); T.still = 99; T.held = -1; dummy.kit.sync(T); G.release(); } else for (const k of [0, 1]) if (dummy.hold[k]) G.takeGun(k); }
      if (S.on) S.who.forEach((w, i) => { if (w[0] !== 'n') return; const n = G.npc(+w.slice(1), true); if (!n) return; n.setFur(FURS[+w.slice(1) % 3]); if (!n.on && S.ph !== 'get') { const q = seat(i); n.place(q.x, q.z, q.yaw); n.come(); } if (n.dead) return; const active = holding() && i === S.turn; n.hold(active ? 'revolver' : ''); if (n.gun) n.gun.visible = false; n.at = active ? n.at || { gp: V(), gq: new THREE.Quaternion() } : null; if (n.at) grip(w, target(), n.at.gp, n.at.gq); const q = seat(i), j = S.turn === i ? S.at : S.turn, o = j >= 0 && j !== i && S.who[j] && S.ph !== 'spin' ? G.headOf(S.who[j]) : null; n.to.yaw = o ? atan2(-(o.x - n.head.x), -(o.z - n.head.z)) : q.yaw; n.to.pitch = S.ph === 'spin' ? -.5 : 0; });
      if (G.boss()) { if (S.on) host(dt); if (dirty || (sendT -= dt) < 0 && net.together) flush(); }
      if (!S.on) return; if (S.ph !== seen) { seen = S.ph; from = 0; if (S.ph === 'cock') G.play('clink', .5); if (S.ph === 'aim' && cur() === mine()) { G.buzz(); G.play('chime', .5); } }
      T.void = true; from = min(1, from + dt * 3); dummy.guns.wheel.rotation.z += (turnW - dummy.guns.wheel.rotation.z) * (1 - exp(-14 * dt));
      if (holding()) {                                                        // it goes where the hand that holds it goes
        const w = cur(), H = G.handOf(w, w === mine() && G.vrOn() ? vrHand : 1); if (H) { if (w === mine() && G.vrOn()) gq.copy(G.vrAim(vrHand)); else gq.copy(H.q).multiply(q1.setFromAxisAngle(t1.set(0, 0, 1), w === mine() && G.vrOn() && !vrHand ? -PI / 2 : PI / 2)); gp.copy(H.p).sub(t1.copy(T.handle).applyQuaternion(gq)); if (T.kick > .01) { gq.multiply(q1.setFromAxisAngle(t1.set(1, 0, 0), T.kick * .5)); } const k = T.node.position.distanceTo(gp) > .25 ? 1 - exp(-9 * dt) : 1 - exp(-45 * dt); T.node.position.lerp(gp, k); T.node.quaternion.slerp(gq, k); }
      } else { const s = S.who.length && S.ph === 'spin' ? seat(S.turn) : null, end = s ? atan2(-(s.x - R.x), -(s.z - R.z)) : 1, u = min(1, t / SPIN), y = s ? end + (1 - u) ** 2.6 * PI * 2 * 9 : end, k = 1 - exp(-9 * dt), settled = T.node.position.distanceTo(table) < .05; T.node.position.lerp(table, k); q2.setFromEuler(e1.set(0, y, PI / 2)); settled && s ? T.node.quaternion.copy(q2) : T.node.quaternion.slerp(q2, k); if (s && u < 1 && abs(y - tick) > PI / 2) { tick = y; G.play('key', .25 + .5 * (1 - u)); } }
      T.node.updateMatrixWorld(true); dummy.kit.sync(T);
    },
    op(o, f) {
      if (o.t === 'ract') { if (G.boss()) rule(o.k, 'p' + f); } else if (o.t === 'rshot' && f === 0) bangOrClick(o);
      else if (o.t === 'rr' && f === 0 && o.s && typeof o.s === 'object') { const n = o.s, was = S.on, ph = S.ph; if (!Array.isArray(n.who) || !Array.isArray(n.up) || n.who.length > 4 || n.who.some(w => !/^[pn]\d$/.test(w))) return; S.on = n.on ? 1 : 0; S.n = n.n | 0; S.who = n.who; S.up = n.up.map(x => x ? 1 : 0); S.turn = max(0, min(n.who.length - 1, n.turn | 0)); S.must = n.must ? 1 : 0; S.at = Number.isInteger(n.at) && n.at < n.who.length ? n.at : -1; S.ph = String(n.ph); S.sc = n.sc && typeof n.sc === 'object' ? n.sc : {}; S.last = String(n.last || '').slice(0, 80); if (S.ph !== ph) t = 0; if (was && !S.on) for (let i = 0; i < 4; i++) G.npcIf(i)?.go(); board.draw(); }
    },
    left() { if (S.on) { S.on = 0; S.ph = ''; S.who = []; S.up = []; for (let i = 0; i < 4; i++) G.npcIf(i)?.go(); G.revive('me'); board.draw(); } },
    hud() {
      if (!S.on) return null; const w = cur(), me_ = w === mine(), vr = G.vrOn(), c = G.coarse; let big = '', small = '';
      if (S.ph === 'get') big = 'Take your seats'; else if (S.ph === 'spin') big = 'Who goes first?'; else if (S.ph === 'aim') { big = me_ ? (S.must ? 'Now shoot yourself' : 'Your turn') : `${name(w)}'s turn`; if (me_) small = vr ? (S.must ? 'Point it at your own head and pull the trigger' : 'Point it at them or at your own head, then pull the trigger') : c ? (S.must ? 'Right button' : 'Left button shoots them, Right button shoots you') : S.must ? 'Right click' : 'Left click shoots them, right click shoots you'; }
      else if (S.ph === 'cock') big = S.at === S.turn ? `${me_ ? 'You aim' : name(w) + ' aims'} at ${me_ ? 'yourself' : 'themselves'}` : `${me_ ? 'You aim' : name(w) + ' aims'} at ${S.who[S.at] === mine() ? 'you' : name(S.who[S.at])}`; else big = localise(S.last);
      return { score: S.who.map((q, i) => [`${name(q)} ${S.sc[q] || 0}`, !S.up[i] ? '#ff9a8c' : i === S.turn ? '#ffe07a' : '#ffffff']), big, small: hintT > 0 ? hint : small };
    }
  };
  /** The host writes these lines from its own point of view, so a guest builds its own. */
  function localise(s) { if (G.boss()) return s; const by = cur(), to = S.who[S.at], m = mine(), self = by === to; if (S.ph === 'blank') return self ? `${name(by)} pulled the trigger: blank` : `Blank! ${name(by)} must now shoot ${by === m ? 'yourself' : 'themselves'}`; if (S.ph === 'dead') return self ? `${name(by)} shot ${by === m ? 'yourself' : 'themselves'}` : `${name(by)} shot ${to === m ? 'you' : name(to)}`; if (S.ph === 'win') { const w = S.who.find((_, i) => S.up[i]); return w ? `${name(w)} ${w === m ? 'win' : 'wins'} the round` : ''; } return s; }
  return M;
}
