// Spotty the lizard as a shoulder pet. He lies over the left shoulder with his head beside your cheek and his tail down your back.
// It is the same lizard as the one in the lobby (lizard.js), only smaller. He looks about, blinks, breathes and flicks his tongue.
import * as T from 'three';
import { lizardBody, REST, SPINE, UPPER, LOWER } from './lizard.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), SIZE = .62, Z = v(0, 0, 1), calm = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
// The way he lies, from his nose to the tip of his tail, on a monkey as it stands in the model file. up: where his back points
const LIE = [[.262, .600, .165], [.262, .588, .115], [.256, .570, .06], [.250, .562, 0], [.236, .536, -.065], [.205, .475, -.125], [.165, .395, -.163], [.125, .310, -.172], [.095, .228, -.178], [.100, .150, -.186], [.135, .100, -.196]].map(p => v(...p));
const UPS = [[.1, 1, 0], [.12, 1, 0], [.18, 1, 0], [.25, 1, -.1], [.35, .9, -.45], [.3, .5, -.85], [.15, .2, -1], [.05, .1, -1], [0, .1, -1], [0, .1, -1], [0, .1, -1]].map(p => v(...p).normalize());
const path = new T.CatmullRomCurve3(LIE.map(p => p.clone().divideScalar(SIZE))), LONG = path.getLength(); path.arcLengthDivisions = 300;
const upAt = (u, out) => { const k = Math.min(.9999, Math.max(0, u)) * (UPS.length - 1), i = Math.floor(k); return out.lerpVectors(UPS[i], UPS[i + 1], k - i).normalize(); };

export function createPet() {
  const { root, bones, rest, eyes, tongue, skin } = lizardBody(), m4 = new T.Matrix4(), at = REST.map(() => v()), ups = REST.map(() => v()), x = v(), y = v(), z = v(), a = v(), b = v(), knee = v(), foot = v(), side = v(), S = { t: Math.random() * 9, look: 0, to: 0, wait: 1, lick: 2 };
  root.scale.setScalar(SIZE); skin.castShadow = true;
  const face = (bone, from, dir, up) => { z.copy(dir).normalize(); x.crossVectors(up, z).normalize(); y.crossVectors(z, x); bone.position.copy(from); bone.quaternion.setFromRotationMatrix(m4.makeBasis(x, y, z)); };
  function tick(dt) {
    S.t += dt; const still = calm ? 0 : 1; if ((S.wait -= dt) < 0) { S.wait = 1.2 + Math.random() * 3; S.to = calm ? 0 : Math.random() < .35 ? 0 : Math.random() * 1.1 - .45; } S.look += (S.to - S.look) * (1 - Math.exp(-dt * 5));
    REST.forEach((s, i) => { const u = Math.min(1, s / LONG), tail = Math.max(0, i - 6) / (SPINE - 7); path.getPointAt(u, at[i]); upAt(u, ups[i]); at[i].x += still * Math.sin(S.t * 1.4 - i * .5) * .035 * tail * tail; at[i].addScaledVector(ups[i], still * Math.sin(S.t * 2.1) * .0015 * (1 - tail)); });
    for (let i = 1; i < SPINE; i++) face(bones[i], at[i], a.copy(at[i - 1]).sub(at[Math.min(SPINE - 1, i + 1)]), ups[i]);
    a.copy(at[0]).sub(at[1]).applyAxisAngle(ups[0], S.look); a.addScaledVector(ups[0], still * Math.sin(S.t * .9) * .006); b.copy(at[1]).add(a); face(bones[0], b, a, ups[0]);
    // the front legs hold on in front of and behind the shoulder, and the back legs hold on to your back
    for (let i = 0; i < 4; i++) {
      const sx = i % 2 ? -1 : 1, rear = i > 1, from = bones[rear ? 6 : 2], [U, L, F] = [0, 1, 2].map(j => bones[SPINE + i * 3 + j]); x.set(1, 0, 0).applyQuaternion(from.quaternion); y.set(0, 1, 0).applyQuaternion(from.quaternion); z.set(0, 0, 1).applyQuaternion(from.quaternion); side.copy(x).multiplyScalar(sx); const up = b.copy(y), ahead = knee.copy(z);
      const hip = a.copy(from.position).addScaledVector(side, rear ? .034 : .038).addScaledVector(up, -.012); foot.copy(hip).addScaledVector(side, rear ? .05 : .04).addScaledVector(ahead, rear ? -.012 : .012).addScaledVector(up, rear ? -.055 : -.084);
      F.position.copy(foot); const out = side.clone(), way = ahead.clone(), over = up.clone(); face(F, foot, way.clone().multiplyScalar(.8).addScaledVector(out, .6), over);
      const ankle = foot.clone().addScaledVector(over, .018), dir = ankle.clone().sub(hip), len = Math.min(dir.length(), (UPPER + LOWER) * .995); dir.normalize(); const q = (UPPER ** 2 + len ** 2 - LOWER ** 2) / (2 * len), h = Math.sqrt(Math.max(0, UPPER ** 2 - q * q)), pole = out.multiplyScalar(.9).addScaledVector(over, .5).addScaledVector(way, rear ? .5 : -.6); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); knee.copy(hip).addScaledVector(dir, q).addScaledVector(pole, h);
      U.position.copy(hip); U.quaternion.setFromUnitVectors(Z, z.copy(knee).sub(hip).normalize()); L.position.copy(knee); L.quaternion.setFromUnitVectors(Z, z.copy(ankle).sub(knee).normalize());
    }
    const shut = !calm && S.t % 4.7 < .16 ? 1 : 0; for (const { lid } of eyes) lid.rotation.x = -.75 + 1.8 * shut; S.lick -= dt; const flick = S.lick < 0 ? Math.sin(Math.min(1, -S.lick / .42) * Math.PI) : 0; tongue.scale.z = .5 + flick * .6; tongue.rotation.x = .3 - flick * .35; if (S.lick < -.42) S.lick = 1.5 + Math.random() * 4;
  }
  tick(0); return { root, tick, free: () => skin.skeleton.dispose() };
}
