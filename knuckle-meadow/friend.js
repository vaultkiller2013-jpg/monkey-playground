// The other player: a second gorilla with real hands, posed from what arrives over the network and smoothed in between.
import * as THREE from 'three';
import { makeGorilla, poseArm, FURS, ARM, K } from './gorilla.js?v=13';
import { makeHands } from './hands.js?v=13';
import { makeRag } from './rag.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = () => new THREE.Quaternion(), ok = (a, n) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x) && Math.abs(x) < 500);

/** who: 'p0' to 'p3', the seat they have in the room. */
export function makeFriend(scene, dummy, lite, who) {
  const ape = makeGorilla(); ape.root.name = 'Friend'; scene.add(ape.root); const hands = makeHands(ape, dummy, lite, who), rag = makeRag(ape, hands, dummy.kit);
  const now = { p: V(0, -400, 0), b: Q(), h: Q(), y: 0, H: [0, 1].map(() => ({ p: V(0, -400, 0), q: Q() })) }, to = { p: V(0, -400, 0), b: Q(), h: Q(), y: 0, H: [0, 1].map(() => ({ p: V(0, -400, 0), q: Q(), c: [0, 0, 0, 0] })) }; let fur = '', blink = 2, fresh = true; const sh = V(), wr = V(), pole = V();
  const F = {
    who, rag, ape, hands, fur: '', dead: false, vr: false, speed: 0, get yaw() { return now.y; }, on: false, head: now.p, hurt: 0,
    /** m: {h: head, b: [yaw, lean x, lean z], k: [head yaw, pitch], a: [hand, hand], c: [curls, curls], f: fur} */
    take(m) { if (!m || !ok(m.h, 3) || !ok(m.b, 3) || !ok(m.k, 2) || !Array.isArray(m.a) || !ok(m.a[0], 7) || !ok(m.a[1], 7)) return; to.p.set(...m.h); to.b.setFromEuler(E.set(-m.b[1], m.b[0], m.b[2])); to.y = m.b[0]; to.h.setFromEuler(E.set(m.k[1] * .8, m.k[0], 0)); m.a.forEach((a, i) => { to.H[i].p.set(a[0], a[1], a[2]); to.H[i].q.set(a[3], a[4], a[5], a[6]).normalize(); }); if (Array.isArray(m.c)) m.c.forEach((c, i) => { if (i < 2 && ok(c, 4)) hands.hands[i].want.splice(0, 4, ...c); }); if (FURS[m.f] && m.f !== fur) { fur = F.fur = m.f; ape.setFur(FURS[fur]); hands.setFur(FURS[fur]); } if (fresh) { fresh = false; now.p.copy(to.p); now.H.forEach((h, i) => h.p.copy(to.H[i].p)); } F.seen = true; },
    update(dt, clock) {
      if (!F.on) return; if (rag.on) return rag.step(dt); const k = 1 - Math.exp(-16 * dt); if (now.p.distanceTo(to.p) > 4) fresh = true, now.p.copy(to.p); F.speed += (now.p.distanceTo(to.p) * 16 - F.speed) * k; now.p.lerp(to.p, k); now.b.slerp(to.b, k); now.h.slerp(to.h, k); now.y = to.y; now.H.forEach((h, i) => { if (fresh) h.p.copy(to.H[i].p); h.p.lerp(to.H[i].p, 1 - Math.exp(-24 * dt)); h.q.slerp(to.H[i].q, 1 - Math.exp(-24 * dt)); }); fresh = false;
      ape.body.position.copy(now.p); ape.body.quaternion.copy(now.b); ape.body.scale.setScalar(K); ape.head.position.copy(now.p); ape.head.quaternion.copy(now.h); blink -= dt; if (blink < -.13) blink = 1.5 + Math.random() * 3.5; for (const l of ape.lids) l.rotation.x = blink < 0 || F.hurt > 0 ? -.75 : .72; F.hurt -= dt;
      const c = Math.cos(now.y), s = Math.sin(now.y); ape.arms.forEach((arm, i) => { sh.copy(ARM.shoulder); sh.x *= arm.s; sh.applyQuaternion(now.b).add(now.p); arm.hand.position.copy(now.H[i].p); arm.hand.quaternion.copy(now.H[i].q); wr.set(0, .025, .07).applyQuaternion(now.H[i].q).add(now.H[i].p); pole.set(c * arm.s + s * .75, -.15, -s * arm.s + c * .75).normalize(); poseArm(arm, sh, wr, pole); }); hands.sync(); hands.pose(dt, clock);
    },
    /** Shot dead in a game: fall over until they are back. */
    die(v) { F.dead = true; rag.start(v); }, live() { F.dead = false; rag.stop(); fresh = true; },
    come() { F.on = true; F.seen = false; fresh = true; }, go() { F.on = F.dead = false; rag.stop(); to.p.set(0, -400, 0); now.p.copy(to.p); for (const n of [ape.body, ape.head]) n.position.set(0, -400, 0); ape.arms.forEach((a, i) => { now.H[i].p.set(0, -400, 0); to.H[i].p.set(0, -400, 0); for (const n of [a.upper, a.fore, a.hand]) n.position.set(0, -400, 0); }); hands.sync(); }
  }; F.go(); return F;
}
