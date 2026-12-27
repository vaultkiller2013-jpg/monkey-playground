// The way out of Level 3 (pines.js): the truck drives on down the road and smashes through the ROAD CLOSED sign, to the carnival of Level 4. This file draws the sign that breaks and says where the truck is at every moment.
// As on the ride in, the truck itself never moves: pines.js moves the map past it.
import * as T from 'three';
import { ROAD, TRIP, WRECK, drive } from './pines-plan.js';
import { Pile, block, sheet } from './hollow.js';
import { K, as } from './materials.js';

const { smoothstep } = T.MathUtils, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let seed = 7793; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const FAST = 13, UPT = 3.4; // how fast you drive, and how long the truck takes to get there
const mid = ROAD.reduce((a, p, i) => Math.hypot(p.x - WRECK.x, p.z - WRECK.z) < Math.hypot(ROAD[a].x - WRECK.x, ROAD[a].z - WRECK.z) ? i : a, 0), when = s => (s - TRIP.to) / FAST + UPT / 2;
export const BAR = ROAD[mid], HIT = when(mid - 2.7), GONE = HIT + 1.45; // where the sign stands, when you hit it, and when it goes dark

// Where the truck is u seconds after it set off
export function leaving(u, out) {
  const w = Math.max(0, u), s = TRIP.to + (w < UPT ? FAST * w * w / (2 * UPT) : FAST * (w - UPT / 2)); drive(s, out); const k = 1.45 * smoothstep(s, mid - 30, mid - 7); // to the middle of the road, where the sign is
  out.x += Math.cos(out.yaw) * k; out.z -= Math.sin(out.yaw) * k; out.s = s; out.v = FAST * Math.min(1, w / UPT); return out;
}

// Things that hold together until something hits them, and then fly about in pieces. bits: the pieces, count: how many chips of wood come with them
export function breakable(to, bits, mat, count, wide = 1.6) {
  const chips = new T.InstancedMesh(new Pile().add(block(-.16, -.02, -.035, .16, .02, .035), as(K.wood, () => [.42, .30, .19])).mesh(mat).geometry, mat, count); chips.frustumCulled = false; chips.visible = false; to.add(chips); const shards = Array.from({ length: count }, () => ({ position: v(), vel: v(), rot: v() })), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = v(1, 1, 1); for (const m of bits) { m.home = m.position.clone(); m.was = m.rotation.clone(); }
  const S = { broken: false }, toss = (o, a, y, push) => { o.vel ??= v(); o.spin = v(R(-9, 9), R(-6, 6), R(-9, 9)); o.vel.set(a * R(1.2, 2.6) + R(-1.6, 1.6), R(1.5, 5.5) + y, push * R(.75, 1.35)); };
  const fly = (o, dt) => { o.vel.y -= 9.8 * dt; o.position.addScaledVector(o.vel, dt); if (o.position.y < .08 && o.vel.y < 0) { o.position.y = .08; o.vel.y *= -.35; o.vel.x *= .6; o.vel.z *= .6; o.spin.multiplyScalar(.5); } };
  return { S, smash(push = FAST) { S.broken = true; S.t = 0; for (const m of bits) toss(m, m.home.x, m.home.y * .8, push); shards.forEach(o => { o.position.set(R(-wide, wide), R(.5, 2.4), R(-.1, .3)); o.rot.set(R(0, 6), R(0, 6), 0); toss(o, o.position.x * 1.6, 1, push); }); chips.visible = true; },
    mend() { if (!S.broken) return; S.broken = false; chips.visible = false; for (const m of bits) { m.position.copy(m.home); m.rotation.copy(m.was); } },
    update(dt) { if (!S.broken || S.t > 6) return; S.t += dt; for (const m of bits) { fly(m, dt); m.rotation.x += m.spin.x * dt; m.rotation.y += m.spin.y * dt; m.rotation.z += m.spin.z * dt; } shards.forEach((o, i) => { fly(o, dt); o.rot.addScaledVector(o.spin, dt); chips.setMatrixAt(i, M.compose(o.position, q.setFromEuler(e.set(o.rot.x, o.rot.y, o.rot.z)), one)); }); chips.instanceMatrix.needsUpdate = true; } };
}

// stone: the forest's own material. sign, part: the picture sheet, and where on it ROAD CLOSED is
export function buildRoadblock({ group, stone, sign, part }) {
  const wood = (r, g, b) => as(K.wood, (x, y, z) => { const k = .9 + .12 * Math.sin((x + z) * 11 + y * 17); return [r * k, g * k, b * k]; });
  // a: to the left, b: along the road
  const bar = new T.Group(), bits = []; bar.position.set(BAR.x, 0, BAR.z); bar.rotation.y = BAR.yaw; group.add(bar);
  const piece = (a, y, b, w, h, d, col, mat = stone) => { const pile = new Pile(), n = w > 1 ? 4 : 1; for (let k = 0; k < n; k++) pile.add(block(-w / 2 + w * k / n, -h / 2, -d / 2, -w / 2 + w * (k + 1) / n, h / 2, d / 2), n > 1 ? k % 2 ? as(K.paint, () => [.62, .60, .55]) : as(K.paint, () => [.66, .15, .02]) : col); const m = pile.mesh(mat); m.position.set(a, y, b); bar.add(m); bits.push(m); return m; };
  for (const s of [-1, 1]) piece(s * .95, 1.35, .08, .12, 2.7, .12, wood(.24, .16, .10)); for (const y of [.55, 1.0]) for (const a of [-2.2, 0, 2.2]) for (const s of [-1, 1]) piece(a + s * .53, y, 0, 1.04, .24, .05, null); for (const a of [-3.1, -1.15, 1.15, 3.1]) piece(a, .6, .14, .09, 1.2, .3, wood(.30, .28, .25));
  for (let i = 0; i < 4; i++) { const m = piece(-.975 + i * .65, 2.22, -.02, .65, .95, .05, wood(.30, .20, .12)), g = new T.PlaneGeometry(.65, .95), u = g.attributes.uv, [x, y, w, h] = part; for (let k = 0; k < 4; k++) u.setXY(k, (x + 3 + (3 - i + u.getX(k)) / 4 * (w - 6)) / 1024, 1 - (y + 3 + (1 - u.getY(k)) * (h - 6)) / 1024); const f = new T.Mesh(g, sign); f.position.z = -.03; f.rotation.y = Math.PI; m.add(f); }
  // and a sign beside the road behind it, that says where you are going
  { const c = sheet(512, 192, g => { g.fillStyle = '#5a1f24'; g.fillRect(0, 0, 512, 192); g.strokeStyle = '#ffd21f'; g.lineWidth = 10; g.strokeRect(10, 10, 492, 172); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9b0'; g.font = '400 74px "Lilita One", Nunito, "Arial Black", sans-serif'; g.fillText('CARNIVAL', 256, 74, 460); g.font = '800 40px Nunito, "Trebuchet MS", Verdana, sans-serif'; g.fillText('STRAIGHT AHEAD', 256, 142, 460); }), map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const f = new T.Mesh(new T.PlaneGeometry(2.6, .98), new T.MeshBasicMaterial({ map, color: 0xb0b0b0 })), q = new Pile(); f.position.set(-3.9, 2.1, 11.93); f.rotation.y = Math.PI; for (const s of [-1, 1]) q.add(block(-3.9 + s * 1.1 - .06, 0, 11.95, -3.9 + s * 1.1 + .06, 2.6, 12.07), wood(.24, .16, .10)); const post = new T.Group(); post.position.copy(bar.position); post.rotation.y = BAR.yaw; post.add(f, q.mesh(stone)); group.add(post); }
  return breakable(bar, bits, stone, 40);
}
