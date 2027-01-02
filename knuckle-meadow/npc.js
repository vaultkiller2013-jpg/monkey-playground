// Gorillas that the game plays itself. They are posed here on every screen; only the host decides what they do.
import * as THREE from 'three';
import { makeGorilla, poseArm, ARM, K } from './gorilla.js?v=13';
import { makeHands, HS } from './hands.js?v=13';
import { makeRag, merged } from './rag.js?v=13';
import { height } from './world.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Z = V(0, 0, 1), UP = V(0, 1, 0), { sin, cos, exp, max, min, PI, hypot, atan2 } = Math;
export const GP = V(0, -.016, -.068), REST = .92, wrap = a => atan2(sin(a), cos(a));
const faceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 }), m1 = new THREE.Matrix4(), q1 = Q(), q2 = Q(), t1 = V(), t2 = V(), sh = V(), wr = V(), pole = V(), flat = Q();
/** Where a hand must be to hold a gun whose grip sits at gp and whose barrel points along gq. */
export const gripHand = (k, gp, gq, outP, outQ) => { outQ.copy(gq).multiply(q1.setFromAxisAngle(Z, k ? -PI / 2 : PI / 2)); outP.copy(GP).negate().applyQuaternion(outQ).add(gp); };
export const lookTo = (from, to, out) => out.setFromRotationMatrix(m1.lookAt(from, to, Math.abs(to.y - from.y) > .95 * from.distanceTo(to) ? Z : UP));

export function makeNpc(scene, dummy, lite, i) {
  const id = 'n' + i, ape = makeGorilla(); ape.root.name = 'Npc' + i; scene.add(ape.root);
  { const keep = new Set(ape.looks.eyes), slim = (node, skip) => { const m = merged(node, skip, faceMat); for (const o of m.took) o.removeFromParent(); node.add(m); return m; };   // the face in three pieces instead of twenty
    const lids = ape.looks.lids; lids.forEach(l => { l.material.color.set('#3c3434'); l.rotation.x = .3; }); ape.looks.eyes.forEach(e => slim(e)); ape.browM = ape.head; slim(ape.head, o => { for (let p = o; p; p = p.parent) if (keep.has(p)) return true; return false; }); ape.looks.lids = lids.map(() => new THREE.Object3D()); ape.arms[0].fore.children.filter(c => c.name === 'GrassBand').forEach(c => c.removeFromParent()); }
  const hands = makeHands(ape, dummy, lite, id, true), rag = makeRag(ape, hands, dummy.kit), now = { p: V(0, -400, 0), yaw: 0, pitch: 0 }, to = { p: V(0, -400, 0), yaw: 0, pitch: 0 }, vel = V(), last = V(), guns = {}, H = [0, 1].map(() => ({ p: V(), q: Q() })), gp = V(), gq = Q(), plant = V(); let phase = i * .37, lean = .1, fur = '', held = null, recoil = 0, moving = 0;
  const local = (x, y, z, out) => out.set(x * cos(now.yaw) + z * sin(now.yaw), y, -x * sin(now.yaw) + z * cos(now.yaw));
  const N = {
    id, ape, hands, rag, on: false, dead: false, head: now.p, to, now, model: '', gun: null, at: null, kick() { recoil = 1; }, flinch: 0,
    setFur(hex) { if (fur !== hex) { fur = hex; ape.setFur(hex); hands.setFur(hex); } },
    /** A gun to carry, or '' for empty hands. */
    hold(kind) { if (N.model === kind) return; N.model = kind; if (held) held.visible = false; held = N.gun = null; if (!kind) return; if (!guns[kind]) { const g = guns[kind] = dummy.guns.copy(kind), S = dummy.guns.SPEC[kind]; g.quaternion.setFromAxisAngle(Z, PI / 2); g.position.copy(GP).sub(t1.copy(S.handle).applyQuaternion(g.quaternion)).divideScalar(HS); g.scale.setScalar(1 / HS); ape.arms[1].hand.add(g); } held = N.gun = guns[kind]; held.visible = true; },
    place(x, z, yaw) { to.p.set(x, height(x, z) + REST, z); to.yaw = yaw; to.pitch = 0; now.p.copy(to.p); now.yaw = yaw; last.copy(now.p); vel.set(0, 0, 0); },
    come() { N.on = true; ape.root.visible = true; }, die(v) { N.dead = true; rag.start(v); }, live() { N.dead = false; rag.stop(); },
    go() { N.on = N.dead = false; rag.stop(); N.at = null; N.hold(''); ape.root.visible = false; now.p.set(0, -400, 0); to.p.copy(now.p); for (const n of [ape.body, ape.head, ...ape.arms.flatMap(a => [a.upper, a.fore, a.hand])]) n.position.set(0, -400, 0); hands.sync(); },
    muzzle(out) { const S = dummy.guns.SPEC[N.model]; return S ? out.set(0, S.up, S.muzzle).applyQuaternion(gq).add(gp).sub(t2.copy(S.handle).applyQuaternion(gq)) : out.copy(now.p); },
    update(dt) {
      if (!N.on) return; if (rag.on) return rag.step(dt); const k = 1 - exp(-13 * dt); if (now.p.distanceTo(to.p) > 5) { now.p.copy(to.p); last.copy(to.p); } now.p.lerp(to.p, k); now.yaw += wrap(to.yaw - now.yaw) * k; now.pitch += (to.pitch - now.pitch) * k;
      t1.subVectors(now.p, last).divideScalar(dt).setY(0); last.copy(now.p); vel.lerp(t1, 1 - exp(-9 * dt)); const sp = vel.length(); moving += ((sp > .5 ? 1 : 0) - moving) * (1 - exp(-10 * dt)); phase = (phase + sp * dt * .55) % 1; const bob = moving * .05 * sin(phase * PI * 2); lean += (.1 + min(.5, sp * .09) - lean) * (1 - exp(-8 * dt)); N.flinch = max(0, N.flinch - dt * 5); recoil *= exp(-12 * dt);
      ape.body.position.copy(now.p); ape.body.position.y += bob; ape.body.quaternion.setFromEuler(E.set(-lean + N.flinch * .25, now.yaw, sin(phase * PI * 2) * .05 * moving)); ape.body.scale.setScalar(K); ape.head.position.copy(ape.body.position); ape.head.quaternion.setFromEuler(E.set(now.pitch * .8 + N.flinch * .3, now.yaw, 0));
      const S = dummy.guns.SPEC[N.model];
      if (S) {
        if (N.at) { gp.copy(N.at.gp); gq.slerp(N.at.gq, 1 - exp(-9 * dt)); H[1].p.distanceTo(gp) > 2 && gq.copy(N.at.gq); }
        else { gq.setFromEuler(E.set(now.pitch + recoil * .1, now.yaw, 0)); gp.set(S.two ? .15 : .2, S.two ? -.24 : -.2, (S.two ? -.34 : -.5) + recoil * .05).applyQuaternion(gq).add(ape.body.position); }
        gripHand(1, gp, gq, H[1].p, H[1].q); if (N.at) { ape.arms[1].hand.position.lerp(H[1].p, 1 - exp(-10 * dt)); H[1].p.copy(ape.arms[1].hand.position); }
      } else { local(.34, 0, -.22, H[1].p).add(now.p); H[1].p.y = height(H[1].p.x, H[1].p.z) + .05; H[1].q.setFromEuler(E.set(0, now.yaw, 0)); }
      if (S?.two && moving < .5) { H[0].p.copy(S.two).sub(S.handle); H[0].p.x -= .03; H[0].p.applyQuaternion(gq).add(gp); H[0].q.copy(gq).multiply(q2.setFromAxisAngle(Z, PI - .5)); }
      else {                                                                   // the free arm plants its knuckles and hauls the body along
        const u = phase, down = u < .5, t = down ? u * 2 : (u - .5) * 2, reach = (down ? .42 - .84 * t : -.42 + .84 * t * t * (3 - 2 * t)) * moving; t2.copy(vel).normalize(); if (sp < .5) t2.set(0, 0, 0); plant.copy(t2).multiplyScalar(reach).add(local(-.33, 0, -.22 * (1 - moving), wr)).add(now.p); plant.y = height(plant.x, plant.z) + .05 + (down ? 0 : sin(t * PI) * .3 * moving); H[0].p.lerp(plant, H[0].p.distanceTo(plant) > 1.5 ? 1 : 1 - exp(-28 * dt)); H[0].q.slerp(flat.setFromEuler(E.set(0, now.yaw, 0)), 1 - exp(-14 * dt));
      }
      ape.arms.forEach((arm, j) => { sh.copy(ARM.shoulder); sh.x *= arm.s; sh.applyQuaternion(ape.body.quaternion).add(ape.body.position); arm.hand.position.copy(H[j].p); arm.hand.quaternion.copy(H[j].q); wr.set(0, .025, .07).applyQuaternion(H[j].q).add(H[j].p); const c = cos(now.yaw), s = sin(now.yaw); pole.set(c * arm.s + s * .75, j && S ? -1.4 : -.15, -s * arm.s + c * .75).normalize(); poseArm(arm, sh, wr, pole); }); hands.sync();
    }
  }; N.go(); return N;
}
