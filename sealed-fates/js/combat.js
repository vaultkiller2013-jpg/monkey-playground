// Creatures, Alphas, projectiles, spells, particles and everything that deals damage.
import * as THREE from 'three';
import { AGES, BOSSES, SWORD, MOB_HP, MOB_DMG, SPELLS, MAXAGE, OFFER } from './data.js';
import { G, give, toast, race, perk, maxHp, maxMana, save, have, sk, gainXp, knows } from './state.js';
import { zoneAt, heightAt, altars, near, dirty } from './world.js';
import { Beast } from './beasts.js';
import { nearFire, collide, blocked, floorAt } from './build.js';
import { model, clamp, rand, pick, lerp } from './util.js';
import { sfx } from './audio.js';
export const scene = new THREE.Group(), mobs = [], shots = [];
const v = new THREE.Vector3(), v2 = new THREE.Vector3(), d = new THREE.Object3D(), col = new THREE.Color();
export const player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, hurtAt: -9, human: null, dash: 0, dashDir: new THREE.Vector3(), dead: false, buzz: () => {}, onDeath: () => {}, onSeal: () => {} };

// particles and glowing shots share two instanced meshes
const PN = 260, parts = Array.from({ length: PN }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, s: 0 })); let pi = 0;
const pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), PN), sm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial(), 80), am = new THREE.InstancedMesh(model([['cyl', [.012, .012, .8, 7], 0xc9a671, [0, 0, 0], [1.57, 0, 0]], ['cone', [.03, .1, 8], 0xd8dde2, [0, 0, .44], [1.57, 0, 0]], ['box', [.09, .006, .14], 0xc8321f, [0, 0, -.33]], ['box', [.006, .09, .14], 0xf2eadc, [0, 0, -.33]]]), new THREE.MeshLambertMaterial({ vertexColors: true }), 24);
for (const m of [pm, sm, am]) { m.frustumCulled = false; m.count = 0; scene.add(m); } pm.setColorAt(0, col); sm.setColorAt(0, col);
export function burst(x, y, z, c, n = 8, sp = 3, s = .06) { for (let i = 0; i < n; i++) { const q = parts[pi = (pi + 1) % PN]; q.p.set(x, y, z); q.v.set(rand(-1, 1), rand(.2, 1.4), rand(-1, 1)).multiplyScalar(sp); q.life = q.max = rand(.35, .8); q.s = s * rand(.6, 1.4); q.c = c; } }
// telegraphs: red marks on the ground that fill up before a big hit lands
const marks = Array.from({ length: 12 }, () => { const g = new THREE.Group(), mk = o => new THREE.MeshBasicMaterial({ color: 0xff2e1f, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }); const a = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), mk(.22)), b = new THREE.Mesh(a.geometry, mk(.4)), r = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 48).rotateX(-Math.PI / 2), mk(.9)), q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), mk(.35)); g.add(a, b, r, q); g.visible = false; scene.add(g); return { g, a, b, r, q, on: 0 }; });
function mark(o) { const m = marks.find(m => !m.on) || marks[0]; Object.assign(m, { len: 0, ring: 0, on: 1, t: 0, ...o }); const line = m.len > 0; m.a.visible = m.b.visible = m.r.visible = !line; m.q.visible = line; m.g.visible = true; let y = heightAt(m.x, m.z); if (!line) for (let i = 0; i < 8; i++) y = Math.max(y, heightAt(m.x + Math.cos(i * .785) * m.rad, m.z + Math.sin(i * .785) * m.rad)); m.g.position.set(m.x, y + .12, m.z); m.g.rotation.y = m.yaw || 0; m.g.scale.set(line ? m.rad * 2 : m.rad, 1, line ? m.len : m.rad); return m; }

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function spawn(kind, x, z, tier, boss = 0) {
  const B = boss && BOSSES[boss], vis = new Beast(B ? B.plan : kind, tier), hp = B ? B.hp : kind === 'hen' ? 10 + tier * 6 : kind === 'stag' ? MOB_HP[tier] * .8 : kind === 'wolf' ? MOB_HP[tier] * .8 : MOB_HP[tier];
  const m = { kind: B ? 'boss' : kind, boss, B, tier, vis, pos: new THREE.Vector3(x, heightAt(x, z), z), yaw: rand(6.28), hp, max: hp, r: B ? B.r : kind === 'hen' ? .4 : .55, h: B ? 3.2 : kind === 'hen' ? 1 : 1.7, hostile: !!B || kind === 'hollow' || kind === 'wolf', st: 'idle', t: 0, cd: 1.5, slow: 0, flash: 0, goal: null, step: 0 };
  vis.root.position.copy(m.pos); scene.add(vis.root); mobs.push(m); return m;
}
const remove = m => { scene.remove(m.vis.root); mobs.splice(mobs.indexOf(m), 1); };
export function clearMobs() { while (mobs.length) remove(mobs[0]); shots.length = 0; areas.length = 0; G.boss = null; for (const m of marks) { m.on = 0; m.g.visible = false; } }
function populate() {
  const c = { calm: 0, bad: 0 }; for (const m of mobs) if (!m.boss) c[m.hostile ? 'bad' : 'calm']++; if (G.boss) return;
  const a = rand(6.28), r = rand(26, 46), x = player.pos.x + Math.cos(a) * r, z = player.pos.z + Math.sin(a) * r, t = zoneAt(x, z); if (heightAt(x, z) < 1 || altars.some(q => q && Math.hypot(q.x - x, q.z - z) < 15)) return;
  const want = (t === 1 ? 2 : 4) + (G.night > .5 ? 4 : 0);
  if (c.calm < 5) spawn(Math.random() < .55 ? 'hen' : 'stag', x, z, t); else if (c.bad < want && !nearFire(x, z, 20) && Math.hypot(x - 12, z - 128) > 26) spawn(Math.random() < .4 && t > 1 ? 'wolf' : 'hollow', x, z, t);
}
let hits = 0, echo = false; const areas = [];
export function hurtMob(m, dmg, kx = 0, kz = 0, c = 0xc8321f) {
  if (m.hp <= 0) return; const Lf = G.life; if (sk('ambush') && !m.boss && m.st === 'idle') { dmg *= 3; burst(m.pos.x, m.pos.y + 1.4, m.pos.z, 0xb98cff, 16, 4); } Lf.hp = Math.min(Math.max(Lf.hp, maxHp()), Lf.hp + Math.min(dmg, m.hp) * sk('leech')); m.hp -= dmg; player.fade = 0;
  if (!echo && sk('arc') && ++hits % 5 === 0) { echo = true; for (let i = 0; i < 12; i++) burst(m.pos.x + rand(-.3, .3), m.pos.y + i * .7, m.pos.z + rand(-.3, .3), 0xbfe9ff, 1, .6, .13); sfx.zap(); hurtMob(m, spellPower() * 1.3, 0, 0, 0xbfe9ff); echo = false; if (m.hp <= 0) return; } m.flash = .09; burst(m.pos.x, m.pos.y + m.h * .6, m.pos.z, c, 7, 2.6); sfx.hit(); if (!m.boss) { m.pos.x += kx * .5; m.pos.z += kz * .5; } if (m.st === 'idle') { m.st = m.hostile ? 'chase' : 'flee'; m.t = 0; }
  if (m.hp > 0) return; const L = G.life; L.kills++; gainXp(m.boss ? 80 * m.boss : m.hostile ? m.tier * 10 : 4); burst(m.pos.x, m.pos.y + 1, m.pos.z, 0xe8e0d0, 20, 4, .09);
  if (m.boss) return felled(m);
  const g = []; const drop = (k, n) => { if (n > 0) { give(k, n); g.push(`+${n} ${k === 'meat' ? 'raw meat' : k}`); } };
  if (m.kind === 'hen') drop('meat', 2); if (m.kind === 'stag') { drop('meat', 3); drop('hide', 2); } if (m.kind === 'wolf') { drop('hide', 2); drop('essence', m.tier); } if (m.kind === 'hollow') drop('essence', m.tier + (Math.random() < .5 ? 1 : 0) + (Math.random() < sk('essence') ? m.tier : 0));
  const c2 = Math.round((m.hostile ? m.tier * 4 : m.tier) * (1 + sk('coins'))); G.bank.coins += c2; g.push(`+${c2} coins`); toast(g.join('  ')); sfx.get(); remove(m);
  if (!echo && sk('grave')) { echo = true; burst(m.pos.x, m.pos.y + .8, m.pos.z, 0x46d8e8, 26, 6, .1); for (const o of [...mobs]) if (flat(o.pos, m.pos) < 4.5 + o.r) hurtMob(o, spellPower() * .9, 0, 0, 0x46d8e8); echo = false; }
}
function felled(m) {
  const L = G.life, n = m.boss; G.bank.coins += 150 * n; burst(m.pos.x, m.pos.y + 2, m.pos.z, 0xffc44d, 90, 9, .14); G.shake = 1; sfx.seal(); give('hide', 4 + n); give('meat', 5); clearMobs();
  if (n === L.age) { G.bank.tokens++; if (n === MAXAGE) L.won = true; else L.age = n + 1; L.hp = maxHp(); L.mana = maxMana(); player.onSeal(n); } else toast(`+${150 * n} coins`); save();
}
export function summon(i) {
  const L = G.life; if (G.boss) return; if (i > L.age) { toast(`This seal is beyond you. Break the ${AGES[L.age].name} seal first`); sfx.no(); return; } if (have('essence') < OFFER[i]) { toast(`The altar wants ${OFFER[i]} essence. You have ${have('essence')}`); sfx.no(); return; }
  L.inv.essence -= OFFER[i]; clearMobs(); const a = altars[i], q = Math.atan2(player.pos.x - a.x, player.pos.z - a.z) + Math.PI, m = spawn('boss', a.x + Math.sin(q) * 8, a.z + Math.cos(q) * 8, i, i); m.st = 'wake'; m.cd = 2.2; m.home = a; m.idx = 0; G.boss = m; G.shake = .8; sfx.roar(); burst(m.pos.x, m.pos.y + 1, m.pos.z, AGES[i].tint, 60, 7, .12); toast(m.B.name + ' wakes');
}
export function hurtPlayer(dmg, kx = 0, kz = 0, by = null) {
  const L = G.life; if (player.dead || G.t - player.hurtAt < .45 || G.t < (player.safe || 0)) return; player.hurtAt = G.t; dmg *= (1 - .09 * (L.gear.armor || 0)) * (race().def || 1) * (G.ward > G.t ? .25 : 1) * Math.max(.5, 1 - sk('def')); if (by && sk('thorns')) hurtMob(by, dmg * sk('thorns')); L.hp -= dmg; if (L.hp <= 0 && sk('last') && G.t > (player.lastStand || -1)) { L.hp = maxHp() * .2; player.lastStand = G.t + 90; G.ward = G.t + 3; toast('Last stand'); sfx.seal(); burst(player.pos.x, player.pos.y + 1, player.pos.z, 0x6fa0e8, 50, 6, .1); } G.shake = Math.max(G.shake, .35); player.vel.x += kx * 5; player.vel.z += kz * 5; sfx.hurt(); player.buzz('both', .9, 180); if (L.hp <= 0) die();
}
export function die(cause) { if (player.dead) return; player.dead = true; G.life.hp = 0; sfx.death(); player.onDeath(cause); }
export const weaponDamage = kind => { const g = G.life.gear, t = kind === 'sword' ? g.sword : kind === 'bow' ? g.bow : kind === 'axe' || kind === 'pick' ? (g[kind] || 0) * .8 : 0, i = Math.floor(t || 0), base = lerp(SWORD[i], SWORD[Math.min(7, i + 1)], (t || 0) - i); return base * (1 + perk('arm') * .1) * (race().dmg || 1) * (kind === 'bow' ? 1.3 * (race().bow || 1) * (1 + sk('bow')) : 1 + sk('melee')) * boost() * (Math.random() < sk('crit') ? 1.8 : 1); };
const boost = () => (G.night > .5 ? 1 + sk('night') : 1) * (G.life.hp < maxHp() / 3 && sk('frenzy') ? 1.45 : 1) * ((player.feast || 0) > G.t ? 1.3 : 1);
const spellPower = () => SWORD[G.life.age] * 1.7 * (race().magic || 1) * (1 + sk('spell')) * boost() * (1 + perk('arm') * .1);

// One swing. `from` is where the tool head is (VR) or the player's chest (desktop, with a facing direction).
export function strike(from, kind, opt = {}) {
  let best = null, bd = 1e9;
  for (const m of mobs) { const dx = m.pos.x - from.x, dz = m.pos.z - from.z, q = Math.hypot(dx, dz) - m.r, up = from.y - m.pos.y; if (up < -1 || up > m.h + 1) continue; if (opt.dir) { if (q > 2.7 || q > .5 && (dx * opt.dir.x + dz * opt.dir.z) / Math.hypot(dx, dz) < .45) continue; } else if (q > .35) continue; if (q < bd) { bd = q; best = m; } }
  if (best) { if (sk('cleave')) for (const m of [...mobs]) if (m !== best && flat(m.pos, best.pos) < 2.6 + m.r) hurtMob(m, weaponDamage(kind) * .8 * (opt.mult || 1)); const q = Math.hypot(best.pos.x - player.pos.x, best.pos.z - player.pos.z) || 1; hurtMob(best, weaponDamage(kind) * (opt.mult || 1), (best.pos.x - player.pos.x) / q, (best.pos.z - player.pos.z) / q); return true; }
  for (const n of near) { if (n.dead) continue; const dx = n.x - from.x, dz = n.z - from.z, q = Math.hypot(dx, dz) - Math.max(n.r * n.s, .25), up = from.y - n.y; if (up < -.6 || up > (n.type === 'rock' || n.type === 'ore' || !n.r ? 2.2 : 4)) continue; if (opt.dir) { if (q > 2.2 || q > .3 && (dx * opt.dir.x + dz * opt.dir.z) / Math.hypot(dx, dz) < .5) continue; } else if (q > .3) continue; if (q < bd) { bd = q; best = n; } }
  if (!best) return false; gather(best, kind); return true;
}
export function gather(n, kind) {
  const g = G.life.gear, tree = !/rock|ore|bush|reed/.test(n.type), rock = n.type === 'rock' || n.type === 'ore', right = tree && kind === 'axe' || rock && kind === 'pick', tier = right ? g[kind] : 0;
  if (n.type === 'ore' && (!(kind === 'pick') || g.pick < n.tier - 1)) { toast(kind === 'pick' ? `${AGES[n.tier].metal} ore needs a ${AGES[n.tier - 1].metal} pick` : 'You need a pick for ore'); sfx.no(); n.shake = .5; return; }
  const pow = right ? 1 + tier * .35 : .55; const all = n.r && sk('timber') && Math.random() < .25 ? Math.max(1, Math.ceil(n.hp / pow)) : 1; n.hp -= pow * all; n.shake = 1; gainXp(1); const mult = all * (race().gather || 1) * (1 + sk('gather')) * (right ? 1 + tier * .3 : .7), amt = k => Math.max(1, Math.floor(k * mult + Math.random()));
  let k, a; if (tree) { k = 'wood'; a = amt(1.6); sfx.chop(); } else if (n.type === 'rock') { k = 'stone'; a = amt(1.5); sfx.clink(); } else if (n.type === 'ore') { k = 'ore' + n.tier; a = amt(1); sfx.clink(); } else if (n.type === 'bush') { k = 'berry'; a = amt(3); sfx.get(); n.hp = 0; } else { k = 'fiber'; a = amt(3); sfx.get(); n.hp = 0; }
  give(k, a); toast(`+${a} ${k.startsWith('ore') ? AGES[n.tier].metal + ' ore' : k === 'berry' ? 'berries' : k}`); burst(n.x, n.y + 1.1, n.z, tree ? 0x9a7248 : rock ? 0xb8b2a8 : 0x8fb05a, 7, 2.4);
  if (n.hp <= 0) { n.dead = G.t + 240; dirty.v = true; if (n.r) { give(k, 2); sfx.fell(); burst(n.x, n.y + 1.6, n.z, tree ? 0x6f9c4a : 0x8d877d, 24, 4, .1); } }
}
export function shoot(from, dir, o) { if (shots.length < 78) shots.push({ p: from.clone(), v: dir.clone().normalize().multiplyScalar(o.speed), life: o.life || 3, r: .16, grav: 0, hit: new Set(), col: 0xff8a2a, ...o }); }
export function arrow(from, dir, pull) { if (have('arrow') < 1) { toast('Out of arrows. Craft more'); sfx.no(); return false; } G.life.inv.arrow--; const n = sk('split') ? 1 : 0; for (let i = -n; i <= n; i++) shoot(from, dir.clone().applyAxisAngle(UP, i * .09), { speed: 20 + pull * 32, dmg: weaponDamage('bow') * (.4 + pull * .8) * (i ? .6 : 1), grav: 8, mine: 1, arrow: 1 }); sfx.bow(); return true; }
const UP = new THREE.Vector3(0, 1, 0);
let cdAt = {};
export function cast(from, dir) {
  const L = G.life, s = SPELLS[L.spell]; if (!knows(s)) { L.spell = 0; return false; } if ((cdAt[s.id] || 0) > G.t) return false; const cost = s.mana * (1 - sk('thrift')); if (L.mana < cost) { toast('Not enough mana'); sfx.no(); return false; } L.mana -= cost; cdAt[s.id] = G.t + s.cd; sfx.cast(); const pw = spellPower(), P = player.pos, y = P.y + 1;
  if (s.id === 'ember') for (const a of sk('blaze') ? [-.14, 0, .14] : [0]) shoot(from, dir.clone().applyAxisAngle(UP, a), { speed: 24, dmg: pw, mine: 1, r: .17, col: 0xff8a2a, boom: 1.6, trail: 0xff5a1f });
  if (s.id === 'mend') { L.hp = Math.min(maxHp(), L.hp + maxHp() * .45 * (1 + sk('heal'))); if (sk('bloom')) G.ward = G.t + 4; burst(P.x, y, P.z, 0x7dffb0, 30, 2.5); }
  if (s.id === 'gale') { player.dash = .22; player.dashDir.set(dir.x, 0, dir.z).normalize(); burst(P.x, y, P.z, 0xd8f4ff, 24, 4); for (const m of [...mobs]) if (flat(m.pos, P) < 6 + m.r) { v.subVectors(m.pos, P).setY(0).normalize(); hurtMob(m, pw * .5, v.x * 6, v.z * 6, 0xd8f4ff); } }
  if (s.id === 'frost') { for (let i = 0; i < 36; i++) burst(P.x + Math.cos(i * .175) * 4, P.y + .4, P.z + Math.sin(i * .175) * 4, 0x9be8ff, 2, 3, .09); for (const m of [...mobs]) if (flat(m.pos, P) < 8 + m.r) { m.slow = G.t + (m.boss ? 2.5 : 5); hurtMob(m, pw * .8, 0, 0, 0x9be8ff); } }
  if (s.id === 'ward') { G.ward = G.t + 6; burst(P.x, y, P.z, 0xffe08a, 30, 3); }
  if (s.id === 'storm') { const l = [...mobs].filter(m => flat(m.pos, P) < 24).sort((a, b) => flat(a.pos, P) - flat(b.pos, P)).slice(0, 4); for (const m of l) { for (let i = 0; i < 12; i++) burst(m.pos.x + rand(-.3, .3), m.pos.y + i * .7, m.pos.z + rand(-.3, .3), 0xbfe9ff, 1, .6, .13); hurtMob(m, pw * 1.5, 0, 0, 0xbfe9ff); } sfx.zap(); G.shake = .3; }
  const aimAt = () => { const a = from.clone(), q = dir.clone().normalize(); for (let i = 0; i < 110 && a.y > heightAt(a.x, a.z); i++) a.addScaledVector(q, .25); a.y = heightAt(a.x, a.z); return a; }, foes = (c, r) => mobs.filter(m => flat(m.pos, c) < r + m.r).sort((a, b) => flat(a.pos, c) - flat(b.pos, c));
  if (s.id === 'wisps') for (const a of [-.5, 0, .5]) shoot(from, dir.clone().applyAxisAngle(UP, a), { speed: 13, dmg: pw * .8, mine: 1, r: .16, col: 0x46d8e8, trail: 0x46d8e8, seek: 1, life: 4 });
  if (s.id === 'orb') shoot(from, dir.clone().setY(Math.max(-.05, Math.min(.1, dir.y))), { speed: 4.5, dmg: pw * .5, mine: 1, r: .45, col: 0xbfe9ff, trail: 0x8ab6ff, pierce: 1, life: 5, tick: q => { const m = foes(q.p, 5)[0]; if (m) { for (let i = 0; i < 8; i++) burst(lerp(q.p.x, m.pos.x, i / 8), lerp(q.p.y, m.pos.y + 1, i / 8), lerp(q.p.z, m.pos.z, i / 8), 0xbfe9ff, 1, .5, .07); sfx.zap(); hurtMob(m, pw * .55, 0, 0, 0xbfe9ff); } } });
  if (s.id === 'drain') { const m = foes(P, 13)[0]; if (m) { for (let i = 0; i < 22; i++) burst(lerp(P.x, m.pos.x, i / 22), y + Math.sin(i * .3) * .3, lerp(P.z, m.pos.z, i / 22), 0xf0476b, 2, .5, .08); L.hp = Math.min(maxHp(), L.hp + maxHp() * .22); hurtMob(m, pw * 1.5, 0, 0, 0xf0476b); } else toast('No foe is close enough'); }
  if (s.id === 'fade') { player.fade = G.t + 6; burst(P.x, y, P.z, 0xb98cff, 40, 3, .09); toast('You fade from sight'); for (const m of mobs) if (!m.boss && m.hostile) { m.st = 'idle'; m.goal = null; } }
  if (s.id === 'quake') { for (let i = 0; i < 40; i++) burst(P.x + Math.cos(i * .157) * (2 + i % 3 * 2), P.y + .2, P.z + Math.sin(i * .157) * (2 + i % 3 * 2), 0xb7a68c, 2, 4, .12); sfx.boom(); G.shake = .5; for (const m of foes(P, 6.5)) { v.subVectors(m.pos, P).setY(0).normalize(); hurtMob(m, pw * 1.2, v.x * 9, v.z * 9, 0x6fa0e8); } }
  if (s.id === 'meteor') { const a = aimAt(); shoot(a.clone().add(v.set(-5, 20, -5)), v2.set(5, -20, 5), { speed: 27, dmg: pw * 2.4, mine: 1, r: .7, col: 0xff8a2a, trail: 0xff5a1f, boom: 4.5, full: 1 }); }
  if (s.id === 'blink') { player.blink = dir.clone().setY(0).normalize(); burst(P.x, y, P.z, 0xffcf5a, 30, 3.5); player.safe = Math.max(player.safe || 0, G.t + .35); }
  if (s.id === 'renew') { areas.push({ self: 1, t: 8, n: 0, fn: () => { L.hp = Math.min(maxHp(), L.hp + maxHp() * .03 * (1 + sk('heal'))); burst(P.x, P.y + .6, P.z, 0x7fe08d, 4, 1.6); } }); if (sk('bloom')) G.ward = G.t + 4; }
  if (s.id === 'wave') shoot(from, dir, { speed: 20, dmg: pw * 1.5, mine: 1, r: .55, wide: 3.2, col: 0xff8d84, trail: 0xff5b52, pierce: 1, life: .9 });
  if (s.id === 'rain') { const a = aimAt(); areas.push({ t: 2, n: 0, gap: .1, fn: () => shoot(v.set(a.x + rand(-3, 3), a.y + 13, a.z + rand(-3, 3)), v2.set(rand(-.06, .06), -1, rand(-.06, .06)), { speed: 30, dmg: pw * .5, mine: 1, arrow: 1 }) }); sfx.bow(); }
  if (s.id === 'roots') { for (const m of foes(P, 10)) { m.root = G.t + (m.boss ? 1.5 : 5); for (let i = 0; i < 10; i++) burst(m.pos.x + Math.cos(i) * m.r, m.pos.y + i * .12, m.pos.z + Math.sin(i) * m.r, 0x8fb05a, 2, .8, .09); hurtMob(m, pw * .7, 0, 0, 0xa5d152); } }
  if (s.id === 'hearth') { const a = P.clone(); areas.push({ t: 10, n: 0, fn: () => { for (let i = 0; i < 16; i++) burst(a.x + Math.cos(i * .393) * 3.5, a.y + .1, a.z + Math.sin(i * .393) * 3.5, 0xffb13d, 1, .9, .09); if (flat(a, P) < 3.8) L.hp = Math.min(maxHp(), L.hp + maxHp() * .035 * (1 + sk('heal'))); } }); }
  if (s.id === 'lance') { shoot(from, dir, { speed: 60, dmg: pw * 3.2, mine: 1, r: .3, col: 0xfff0a8, pierce: 1, trail: 0xffd35a, life: 1.2 }); sfx.zap(); }
  return true;
}
export const cooldown = s => clamp(((cdAt[s.id] || 0) - G.t) / s.cd, 0, 1);

const face = (m, x, z, dt, k = 6) => { const w = Math.atan2(x - m.pos.x, z - m.pos.z); let a = w - m.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); m.yaw += a * Math.min(1, dt * k); return Math.abs(a); };
function walk(m, dt, sp) { if (m.root > G.t) return 0; if (m.slow > G.t) sp *= m.boss ? .6 : .25; const x = m.pos.x + Math.sin(m.yaw) * sp * dt, z = m.pos.z + Math.cos(m.yaw) * sp * dt; if (heightAt(x, z) < .5) { m.yaw += 2; m.goal = null; return 0; } m.pos.x = x; m.pos.z = z; return sp; }
function think(m, dt) {
  const P = player.pos, q = flat(m.pos, P); m.t += dt; let sp = 0;
  if (m.boss) sp = bossThink(m, dt, q);
  else if (!m.hostile) { if (m.st === 'flee') { face(m, 2 * m.pos.x - P.x, 2 * m.pos.z - P.z, dt); sp = walk(m, dt, m.kind === 'hen' ? 4.2 : 6); if (m.t > 5) m.st = 'idle'; } else { if (m.kind === 'stag' && q < 6 && !player.dead) { m.st = 'flee'; m.t = 0; } sp = wander(m, dt, 1.1); } }
  else if (player.dead || q > 26 || (player.fade || 0) > G.t) { m.st = 'idle'; sp = wander(m, dt, 1); }
  else if (m.st === 'hit') { face(m, P.x, P.z, dt, 3); if (m.t > .5) { if (q < m.r + 1.9 && Math.abs(P.y - m.pos.y) < 2) hurtPlayer(MOB_DMG[m.tier] * (m.kind === 'wolf' ? .8 : 1), Math.sin(m.yaw) * .6, Math.cos(m.yaw) * .6, m); m.st = 'rest'; m.t = 0; } }
  else if (m.st === 'rest') { face(m, P.x, P.z, dt, 3); if (m.t > (m.kind === 'wolf' ? .7 : 1)) m.st = 'chase'; }
  else if (m.st === 'chase' || q < (G.night > .5 ? 17 : 12) * (1 - sk('hush'))) { m.st = 'chase'; if (nearFire(m.pos.x, m.pos.z, 7) && m.hp === m.max) { face(m, 2 * m.pos.x - P.x, 2 * m.pos.z - P.z, dt); sp = walk(m, dt, 3); } else { face(m, P.x, P.z, dt); if (q > m.r + 1.1) sp = walk(m, dt, m.kind === 'wolf' ? 5.4 : 3.3 + m.tier * .12); else { m.st = 'hit'; m.t = 0; m.vis.attack(); sfx.swing(); } } }
  else sp = wander(m, dt, 1);
  if (!m.boss) { for (const n of near) if (n.r && !n.dead) { const dx = m.pos.x - n.x, dz = m.pos.z - n.z, k = Math.hypot(dx, dz), r = n.r * n.s + m.r * .7; if (k < r && k > .01) { m.pos.x += dx / k * (r - k); m.pos.z += dz / k * (r - k); } } for (const o of mobs) if (o !== m && !o.boss) { const dx = m.pos.x - o.pos.x, dz = m.pos.z - o.pos.z, k = Math.hypot(dx, dz); if (k < .9 && k > .01) { m.pos.x += dx / k * .03; m.pos.z += dz / k * .03; } } collide(m.pos, m.r * .8, m.pos.y); }
  const gy = floorAt(m.pos.x, m.pos.z, m.pos.y); m.pos.y = m.air ? gy + m.air : lerp(m.pos.y, gy, Math.min(1, dt * 12)); m.flash -= dt; m.vis.flash(m.flash > 0); m.vis.root.position.copy(m.pos); m.vis.root.rotation.y = m.yaw; m.vis.update(m.slow > G.t ? dt * .35 : dt, sp, { cast: m.st === 'cast' });
  if (!m.boss && q > 78) remove(m);
}
function wander(m, dt, s) { if (!m.goal || m.t > 7) { m.t = 0; m.goal = Math.random() < .45 ? 'stand' : { x: m.pos.x + rand(-9, 9), z: m.pos.z + rand(-9, 9) }; } if (m.goal === 'stand') return 0; if (flat(m.pos, m.goal) < 1) { m.goal = 'stand'; return 0; } face(m, m.goal.x, m.goal.z, dt, 2.5); return walk(m, dt, s); }
function bossThink(m, dt, q) {
  const P = player.pos, B = m.B, rage = m.hp < m.max * .3, fast = rage ? .72 : 1, hitAt = (x, z, r, k = 1) => { if (Math.hypot(P.x - x, P.z - z) < r && P.y < heightAt(P.x, P.z) + 1.3) { v.set(P.x - x, 0, P.z - z).normalize(); hurtPlayer(B.dmg * k, v.x * 1.6, v.z * 1.6); } };
  if (rage && !m.raged) { m.raged = true; toast(B.name.split(',')[0] + ' is enraged'); sfx.roar(); G.shake = .7; }
  if (flat(m.home, P) > 62 || player.dead) { m.gone = (m.gone || 0) + dt; if (m.gone > (player.dead ? 2 : 10)) { if (!player.dead) toast('The Alpha returns to its seal'); G.boss = null; remove(m); } return 0; } m.gone = 0; m.cd -= dt;
  if (m.st === 'wake') { face(m, P.x, P.z, dt); if (m.cd < 0) { m.st = 'chase'; m.cd = .6; } return 0; }
  if (m.st === 'chase' || m.st === 'idle') {
    m.st = 'chase'; face(m, P.x, P.z, dt, 3.5); if (m.cd > 0) return q > m.r + 2 ? walk(m, dt, B.speed * (rage ? 1.3 : 1)) : 0;
    m.mv = B.moves[m.idx++ % B.moves.length]; m.st = 'cast'; m.t = 0; m.fired = 0; m.from = m.pos.clone(); const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
    if (m.mv === 'slam') { m.T = 1 * fast; m.x = m.pos.x + fx * (m.r + 1.5); m.z = m.pos.z + fz * (m.r + 1.5); mark({ x: m.x, z: m.z, rad: 5, T: m.T }); }
    if (m.mv === 'leap') { m.T = 1.15 * fast; m.x = P.x; m.z = P.z; mark({ x: P.x, z: P.z, rad: 4.5, T: m.T }); }
    if (m.mv === 'charge') { m.T = .95 * fast; m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); mark({ x: m.pos.x, z: m.pos.z, rad: 2, len: 18, yaw: m.yaw, T: m.T }); }
    if (m.mv === 'nova') { m.T = 1.5 * fast; mark({ x: m.pos.x, z: m.pos.z, rad: 9, T: m.T }); }
    if (m.mv === 'rain') { m.T = 2.4; for (let i = 0; i < (rage ? 8 : 6); i++) { const a = rand(6.28), r = i ? rand(1.5, 7) : 0, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; mark({ x, z, rad: 2.4, T: 1 + i * .2, hit: () => { hitAt(x, z, 2.4, .8); burst(x, heightAt(x, z) + .4, z, AGES[m.boss].tint, 22, 6, .12); sfx.boom(); } }); } }
    if (m.mv === 'volley') m.T = .7; if (m.mv === 'call') { m.T = 1; sfx.roar(); } return 0;
  }
  if (m.st === 'cast') {
    const mv = m.mv; if (mv === 'volley') face(m, P.x, P.z, dt, 4); if (mv === 'leap') { const k = clamp((m.t - m.T * .35) / (m.T * .65), 0, 1); m.pos.x = lerp(m.from.x, m.x, k); m.pos.z = lerp(m.from.z, m.z, k); m.air = Math.sin(k * Math.PI) * 5; } if (m.t < m.T) return 0;
    if (mv === 'charge') { if (!m.fired) { m.fired = 1; m.vis.attack(); sfx.roar(); } const sp = 30; m.pos.x += Math.sin(m.yaw) * sp * dt; m.pos.z += Math.cos(m.yaw) * sp * dt; hitAt(m.pos.x, m.pos.z, m.r + 1); if (m.t < m.T + .55) return 9; }
    else { m.air = 0; m.vis.attack(); if (mv === 'slam') hitAt(m.x, m.z, 5); if (mv === 'leap') hitAt(m.x, m.z, 4.5); if (mv === 'nova') { hitAt(m.pos.x, m.pos.z, 9); for (let i = 0; i < 30; i++) burst(m.pos.x + Math.cos(i * .21) * 7, m.pos.y + .4, m.pos.z + Math.sin(i * .21) * 7, AGES[m.boss].tint, 3, 5, .12); }
      if (mv === 'volley') { const n = 5 + Math.floor(m.boss / 2) + (rage ? 2 : 0), o = v.set(m.pos.x + Math.sin(m.yaw) * m.r, m.pos.y + 2, m.pos.z + Math.cos(m.yaw) * m.r).clone(); for (let i = 0; i < n; i++) { const a = m.yaw + (i - (n - 1) / 2) * .2, r = Math.max(4, q); shoot(o, v2.set(Math.sin(a) * r, P.y + 1 - o.y, Math.cos(a) * r), { speed: 12.5, dmg: B.dmg * .6, r: .32, col: AGES[m.boss].tint, trail: AGES[m.boss].tint }); } sfx.cast(); }
      if (mv === 'call') for (let i = 0; i < 2; i++) spawn('hollow', m.pos.x + rand(-5, 5), m.pos.z + rand(-5, 5), m.boss).st = 'chase';
      if (mv === 'slam' || mv === 'leap' || mv === 'nova') { G.shake = Math.max(G.shake, .6); sfx.boom(); burst(m.x ?? m.pos.x, m.pos.y + .3, m.z ?? m.pos.z, 0xb7a68c, 26, 6, .13); } }
    m.st = 'chase'; m.cd = (rage ? .9 : 1.7) + rand(.5); m.air = 0;
  } return 0;
}
let popT = 0;
export function updateCombat(dt) {
  for (let i = areas.length - 1; i >= 0; i--) { const a = areas[i]; a.t -= dt; a.n -= dt; if (a.n <= 0) { a.n = a.gap || .5; a.fn(); } if (a.t <= 0) areas.splice(i, 1); }
  popT -= dt; if (popT < 0) { popT = .5; populate(); } for (const m of [...mobs]) if (mobs.includes(m)) think(m, dt);
  for (const m of marks) if (m.on) { m.t += dt; const k = clamp(m.t / m.T, 0, 1); m.b.scale.set(k, 1, k); m.q.material.opacity = .15 + k * .35; if (m.t >= m.T) { m.on = 0; m.g.visible = false; m.hit?.(); m.hit = null; } }
  let sn = 0, an = 0;
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; if (s.seek) { const m = mobs.filter(m => (m.hostile || m.hp < m.max) && flat(m.pos, s.p) < 16)[0]; if (m) { const sp = s.v.length(); s.v.lerp(v.copy(m.pos).setY(m.pos.y + m.h * .5).sub(s.p).normalize().multiplyScalar(sp), Math.min(1, dt * 6)).setLength(sp); } } if (s.tick && (s.tk = (s.tk || 0) - dt) < 0) { s.tk = .4; s.tick(s); } s.v.y -= s.grav * dt; s.p.addScaledVector(s.v, dt); s.life -= dt; let end = s.life < 0 || s.p.y < heightAt(s.p.x, s.p.z) || blocked(s.p.x, s.p.y, s.p.z); if (s.trail && Math.random() < .5) burst(s.p.x, s.p.y, s.p.z, s.trail, 1, .5, .05);
    if (s.mine) for (const m of [...mobs]) { if (s.hit.has(m) || Math.hypot(m.pos.x - s.p.x, m.pos.z - s.p.z) > m.r + (s.wide ? s.wide / 2 : s.r) + .2 || s.p.y < m.pos.y - .2 || s.p.y > m.pos.y + m.h + .5) continue; s.hit.add(m); const q = s.v.clone().setY(0).normalize(); hurtMob(m, s.dmg, q.x, q.z, s.col); if (!s.pierce) { end = true; break; } }
    else if (!player.dead && Math.hypot(player.pos.x - s.p.x, player.pos.z - s.p.z) < .4 + s.r && s.p.y > player.pos.y - .1 && s.p.y < player.pos.y + 1.9) { hurtPlayer(s.dmg); end = true; }
    if (end) { if (s.boom) { burst(s.p.x, s.p.y, s.p.z, s.col, 18, 4, .09); for (const m of [...mobs]) if (!s.hit.has(m) && flat(m.pos, s.p) < s.boom + m.r) hurtMob(m, s.dmg * (s.full ? 1 : .5)); } shots.splice(i, 1); continue; }
    if (s.arrow) { if (an < 24) { d.position.copy(s.p); d.scale.setScalar(1); d.lookAt(v.copy(s.p).add(s.v)); d.updateMatrix(); am.setMatrixAt(an++, d.matrix); } } else { d.position.copy(s.p); d.rotation.set(0, 0, 0); if (s.wide) { d.rotation.y = Math.atan2(s.v.x, s.v.z); d.scale.set(s.wide / 2, .07, .28); } else d.scale.setScalar(s.r); d.updateMatrix(); sm.setMatrixAt(sn, d.matrix); sm.setColorAt(sn++, col.set(s.col)); }
  }
  sm.count = sn; am.count = an; sm.instanceMatrix.needsUpdate = am.instanceMatrix.needsUpdate = sm.instanceColor.needsUpdate = true; let n = 0; d.rotation.set(0, 0, 0);
  for (const q of parts) if (q.life > 0) { q.life -= dt; q.v.y -= 7 * dt; q.p.addScaledVector(q.v, dt); d.position.copy(q.p); d.scale.setScalar(q.s * clamp(q.life / q.max * 1.6, 0, 1)); d.updateMatrix(); pm.setMatrixAt(n, d.matrix); pm.setColorAt(n++, col.set(q.c)); } pm.count = n; pm.instanceMatrix.needsUpdate = pm.instanceColor.needsUpdate = true;
}
