// What the roulette table and the war share: who is playing, where they are, and how somebody dies and comes back.
import * as THREE from 'three';
import { makeRag } from './rag.js?v=13';
import { makeNpc } from './npc.js?v=13';
import { makeWar } from './war.js?v=13';
import { makeRoulette } from './roulette.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, random } = Math, ok3 = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);

/** C: {scene, dummy, lite, coarse, net, me, ape, own, friends, play, heal, vr, camera, look(yaw), shoot, giveGun, takeGun, holdGun, goneHand, buzz, ouch, release} */
export function makeGames(C) {
  const { scene, dummy, net, me, ape, own, friends } = C, { kit } = dummy, pool = [], want = new Set(), myRag = makeRag(ape, own, kit), inv = new THREE.Matrix4(), dead = { on: false };
  const mine = () => 'p' + net.slot, isMe = w => w === 'me' || w === mine(), friendOf = w => friends.get(+w[1]), npcOf = w => pool[+w.slice(1)], pre = w => isMe(w) ? 'my' : w;
  kit.ear = p => min(1, 1 / (1 + (p.distanceTo(me.head) / 9) ** 1.6));
  const near = (p, f) => { const was = kit.loud.v; kit.loud.v = kit.ear(p); try { return f(); } finally { kit.loud.v = was; } };
  const make = i => pool[i] ||= makeNpc(scene, dummy, C.lite, i), shellOf = (w, head) => { const id = pre(w) + (head ? 'Head' : 'Torso'); return dummy.shells.find(s => s.p?.id === id && (!head || s.p.on)); };
  const G = {
    ...C, near, humans: () => [mine(), ...net.players.map(p => 'p' + p)].sort(), boss: () => !net.together || net.host, kindOf: w => ['rifle', 'rifle', 'shotgun', 'pistol'][+w.slice(1) % 4], inVR: w => isMe(w) ? C.vr.on : !!friendOf(w)?.vr, vrOn: () => C.vr.on, vrAim: k => C.vr.aim[k],
    npc(i, lazy) { if (pool[i]) return pool[i]; if (lazy) { want.add(i); return null; } return make(i); }, npcIf: i => pool[i], ready(n) { let yes = true; for (let i = 0; i < n; i++) if (!pool[i]) { want.add(i); yes = false; } return yes; },
    headOf: w => isMe(w) ? me.head : w[0] === 'p' ? friendOf(w)?.on ? friendOf(w).head : null : npcOf(w)?.head, yawOf: w => isMe(w) ? me.yaw : w[0] === 'p' ? friendOf(w)?.yaw ?? 0 : npcOf(w)?.now.yaw ?? 0, speedOf: w => isMe(w) ? me.vel.length() : w[0] === 'p' ? friendOf(w)?.speed || 0 : 2, friendOn: s => !!friends.get(s)?.on, myDeath: () => dead.on,
    handOf(w, k) { const A = isMe(w) ? ape : w[0] === 'p' ? friendOf(w)?.ape : npcOf(w)?.ape; if (!A) return null; const h = A.arms[k].hand; h.updateWorldMatrix(true, false); const q = h.getWorldQuaternion(new THREE.Quaternion()); return { q, p: V(0, -.016, -.068).applyQuaternion(q).add(h.getWorldPosition(V())) }; }, handAt: k => ape.arms[k].hand.position,
    netId: id => id.replace(/^my(?=[LRHTO])/, mine()), localId: id => String(id).startsWith(mine()) ? 'my' + String(id).slice(2) : String(id),
    onSkin(w, head, at, dir) { const sh = shellOf(w, head) || shellOf(w, false); if (!sh) return null; sh.m.updateWorldMatrix(true, false); inv.copy(sh.m.matrixWorld).invert(); const l = at.clone().addScaledVector(dir, -.15).applyMatrix4(inv), d = dir.clone().transformDirection(inv); let hit = false; for (let i = 0, t = 0; i < 70 && t < 1.3; i++) { const f = sh.f(l.x, l.y, l.z); if (f < .003) { hit = true; break; } const s = max(.004, f * .8); t += s; l.addScaledVector(d, s); } if (!hit) return null; return G.skin(sh, l); },
    skin(sh, l) { sh.m.updateWorldMatrix(true, false); return { sh, l, p: sh.m.localToWorld(l.clone()), n: dummy.flesh.grad(sh, l, V()).transformDirection(sh.m.matrixWorld) }; },
    /** A bullet that wounds without killing. */
    graze(h, d) { const l = h.l || h.sh.m.worldToLocal(h.p.clone()); near(h.p, () => { dummy.flesh.nick(h.sh, l, .013 + random() * .008); kit.spray(h.p, h.n, C.lite ? 8 : 18, 1.9, .8, .005); kit.spray(h.p, d, C.lite ? 4 : 10, 3, .7, .0045); C.play('wet', .8 * kit.loud.v); }); },
    bang(kind, o, d, len) { dummy.guns.bang(kind, o, d, len); net.op({ t: 'nbang', k: kind, a: o.toArray().map(r3), d: d.toArray().map(r3), l: +len.toFixed(1) }); },
    actNow(f) { f(); },
    /** Host: somebody has just been killed by this shot. */
    kill(w, hit) {
      const id = G.localId(hit.p), sh = dummy.shells.find(s => s.p?.id === id), d = V(...hit.d).normalize(), l = V(...hit.l); if (sh && l.toArray().every(x => Math.abs(x) < 2)) { const h = G.skin(sh, l); near(h.p, () => { if (dummy.extra.jobs.length > 6) { kit.spray(h.p, h.n, 50, 2.6, 1.5, .007); dummy.flesh.nick(sh, l, .03); } else if (hit.k === 'shotgun' || hit.k === 'revolver' || kit.KIND(sh.p) === 2) dummy.guns.blast(Array(9).fill(h), d, 1); else { sh.p.dmg = 2; dummy.guns.bullet(h, d); } }); }
      const v = d.multiplyScalar(hit.k === 'shotgun' ? 4 : 2.6).toArray().map(r3); net.op({ t: 'die', w, v }); die(w, v);
    },
    /** q: {x, z, yaw} where they stand up again, or nothing to let them stay. */
    revive(w, q) { if (w === 'me') w = mine(); const o = { t: 'live', w, q: q && { x: r3(q.x), z: r3(q.z), yaw: r3(q.yaw || 0) } }; net.op(o); live(w, o.q); },
    ouch(w, d, f) { if (isMe(w)) C.ouch(d, f); else net.op({ t: 'ouch', d: d.toArray().map(r3), w: +f.toFixed(2) }, +w[1]); },
    stopOthers(who) { if (who !== 'war' && war.on) war.stop(); if (who !== 'roulette' && rou.on) rou.stop(); }
  }, r3 = x => Math.round(x * 1e3) / 1e3;
  function die(w, v) { const d = V(...v); if (isMe(w)) { if (dead.on) return; dead.on = true; dead.t = 0; C.release(); myRag.start(d); } else if (w[0] === 'p') friendOf(w)?.die(d); else { const n = npcOf(w); if (n?.on) n.die(d); } }
  function live(w, q) {
    if (isMe(w)) { C.heal(); dead.on = false; myRag.stop(); if (q) { me.spawn(q.x, q.z); C.look(q.yaw); } } else if (w[0] === 'p') friendOf(w)?.live();
    else { const n = G.npc(+w.slice(1)); if (n.touched !== false) { dummy.applying(() => dummy.mend(n.id)); n.hands.wash(); } n.live(); if (q) n.place(q.x, q.z, q.yaw); n.come(); }
  }
  const war = makeWar(G), rou = makeRoulette(G), boards = [war.board, rou.board];
  return {
    G, war, roulette: rou, boards, pool, rag: myRag, get dead() { return dead.on; }, get busy() { return war.on || rou.on; },
    near: r => pool.some(n => n.on && n.head.distanceTo(me.head) < r), aim(o, d, from) { for (const b of boards) { const h = b.aim(o, d, from); if (h) return { ...h, b }; } return null; },
    trig(k, on) { if (war.on) { if (k === 0) war.trig(on); else if (!C.vr.on) war.aimIn(on); return true; } if (rou.on && rou.seated) { if (on) rou.choose(k); return true; } return false; },
    /** Before the dummy and everything in it moves. */
    pre(dt) { for (const i of want) { make(i); want.delete(i); break; } rou.pre(dt); for (const n of pool) n?.update(dt); if (dead.on) { dead.t += dt; myRag.step(dt); } }, step(dt) { war.step(dt); rou.step(dt); },
    pack() { const L = pool.filter(n => n?.on && !n.dead).map(n => [+n.id.slice(1), ...[n.to.p.x, n.to.p.y, n.to.p.z].map(x => Math.round(x * 100) / 100), r3(n.to.yaw), r3(n.to.pitch)]); return L.length && war.on ? L : undefined; },
    take(L) { if (!Array.isArray(L)) return; for (const a of L.slice(0, 16)) { if (!Array.isArray(a) || a.length !== 6 || !a.every(x => Number.isFinite(x) && Math.abs(x) < 500)) continue; const n = pool[a[0]]; if (!n) continue; n.to.p.set(a[1], a[2], a[3]); n.to.yaw = a[4]; n.to.pitch = a[5]; } },
    op(o, from) {
      if (from === 0) { if (o.t === 'die' && typeof o.w === 'string' && ok3(o.v)) return die(o.w, o.v), true; if (o.t === 'live' && /^([pn]\d+)$/.test(o.w)) return live(o.w, o.q && [o.q.x, o.q.z, o.q.yaw].every(Number.isFinite) ? o.q : null), true; if (o.t === 'ouch' && ok3(o.d)) return C.ouch(V(...o.d), max(0, min(1, +o.w || 0))), true; if (o.t === 'nbang' && ok3(o.a) && ok3(o.d)) { const n = pool.find(n => n?.on && n.head.distanceTo(V(...o.a)) < 1.4); n?.kick(); return dummy.guns.bang(String(o.k), V(...o.a), V(...o.d).normalize(), max(0, min(60, +o.l || 0))), true; } }
      if (/^w/.test(o.t) && ['wact', 'whit', 'wfeed', 'wgun', 'war'].includes(o.t)) return war.op(o, from), true; if (['ract', 'rshot', 'rr'].includes(o.t)) return rou.op(o, from), true; return false;
    },
    stop() { war.stop_?.(); if (war.on) war.act('stop'); if (rou.on) rou.act('stop'); }, left() { war.left(); rou.left(); if (dead.on) live('me'); }, hud: () => war.hud() || rou.hud()
  };
}
