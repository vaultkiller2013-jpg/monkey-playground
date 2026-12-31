// Multiplayer. A join code is a named live room; each player shares their name, colors and pose, and nothing is stored.
// Everything received comes from other people's browsers, so it is checked before use.
import { LITE } from './device.js';
import * as T from 'three';
import { spawnMonkey } from './rig.js';
import { cleanCode, cleanName, DEFAULT } from './os.js';
import { LOBBIES, isLobby, order as busiest } from './lobbies.js';
import { TITLES, OWNERS } from './staff.js';
// Copies of the game on another address have rooms of their own, so they never meet the players of the real one. The number changes when older versions should no longer meet newer ones.
const HOME = 'vaultkiller2013-jpg.github.io', ROOMS = 'jungle4-' + ([HOME, 'localhost'].includes(globalThis.location?.hostname) ? '' : (globalThis.location?.hostname ?? '').replace(/[^a-z0-9]/gi, '').slice(-24) + '-');
import { ITEMS, onTag, RIDES, dress, drawVip, drawOG, drawCreator } from './cosmetics.js';
import { cleanRide } from './tractor.js';
import { cleanWear } from './wallet.js';
import { cleanLevel } from './xp.js';
import { cleanLooks } from './looks.js';
import { createP2P } from './p2p.js';
import { createMotion } from './motion.js';
import { CAUGHT, KINDS } from './guard.js';

export const POSE = 34, VR_POSE = POSE + 8, MAX_SHOWN = 11;
const HEX = /^#[0-9a-f]{6}$/, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const VR = [[1.6, .015, .5], [4.5, .02, .25], [1e9, .03, 0]], FULL = LITE ? [[2.5, .02, .5], [1e9, .03, 0]] : [[2.5, .011, 1], [9, .02, .5], [1e9, .03, 0]]; // how far away a monkey is, how simple its model may be there (rig.js), and how much of its fur it keeps
const GRACE = 9000, BACK = 4000; // how long everyone stays when the connection drops, and how long they have to turn up again afterwards
const okPose = p => Array.isArray(p) && (p.length === POSE || p.length === VR_POSE) && p.every(n => Number.isFinite(n) && Math.abs(n) < 1e4) && Math.hypot(p[0], p[2]) < 700 && Math.abs(p[1]) < 130 && p.slice(POSE).every(n => n >= 0 && n <= 1);

// The name tag above a monkey: player level, name, title, the content creator's title, and the VIP title and OG badge from the shop.
export function drawTag(sprite, { name, title, wear, level = 0 }) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 120; const g = c.getContext('2d'), og = wear.includes('og') ? 62 : 0; g.font = 'bold 40px Nunito, Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const lv = level ? level > 99 ? 66 : level > 9 ? 54 : 42 : 0, w = Math.min(370 - og, g.measureText(name).width + 36 + lv), x = 192 + og / 2;
  g.fillStyle = '#0c1f12c8'; g.beginPath(); g.roundRect(x - w / 2, 54, w, 60, 18); g.fill(); g.fillStyle = '#fff'; g.fillText(name, x + lv / 2, 86, w - 30 - lv); if (lv) { g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(x - w / 2 + 9, 64, lv - 2, 40, 12); g.fill(); g.fillStyle = '#2a1a0c'; g.font = 'bold 28px Nunito, Verdana, sans-serif'; g.fillText(level, x - w / 2 + 8 + lv / 2, 86); } if (og) drawOG(g, x - w / 2 - 34, 84, 30);
  const t2 = TITLES[title], vip = wear.includes('vip'), star = wear.includes('creator'); let w2 = 0; if (t2) { g.font = 'bold 30px Nunito, Verdana, sans-serif'; w2 = g.measureText(t2[0]).width + 30; } const w3 = star ? drawCreator(g, 0, -99, 44) : 0, w4 = vip ? drawVip(g, 0, -99, 44) : 0 /* drawn out of sight, to measure them */, parts = [w2, w3, w4].filter(Boolean), wide = parts.reduce((a, b) => a + b, 0) + 8 * Math.max(0, parts.length - 1), k = Math.min(1, 380 / wide); let left = -wide / 2; // the titles sit above the name, smaller when there are many
  g.save(); g.translate(192, 48 - 44 * k); g.scale(k, k);
  if (t2) { g.fillStyle = t2[1]; g.beginPath(); g.roundRect(left, 0, w2, 44, 14); g.fill(); g.fillStyle = '#2a1a0c'; g.fillText(t2[0], left + w2 / 2, 24); left += w2 + 8; } if (star) { drawCreator(g, left, 0, 44); left += w3 + 8; } if (vip) drawVip(g, left, 0, 44); g.restore();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; sprite.material.map?.dispose(); sprite.material.map = t; sprite.material.needsUpdate = true;
}

// The things a player owns, as one short number in letters, so that the owner can see what there is to take away.
const ALL = Object.keys(ITEMS); export const packItems = owns => { let n = 0n; ALL.forEach((id, i) => { if (owns(id)) n |= 1n << BigInt(i); }); return n.toString(36); }, readItems = s => { if (typeof s !== 'string' || !/^[0-9a-z]{1,60}$/.test(s)) return []; let n = 0n; for (const c of s) n = n * 36n + BigInt(parseInt(c, 36)); return ALL.filter((_, i) => n >> BigInt(i) & 1n); };

export function createNet({ guard, scene, me, getPose, onChange, shells, baby, wrtb, bird, radio, sector, mods, hidden, title, wear, looks, prop, level, owned, bans, reports, hammer, punch, nova, slash, pistol, domain, stick, powers, frozen, torn, ripping, ride, onGift, onHorn }) {
  const state = { status: 'connecting', code: '', error: '', players: [], lost: false, open: !!window.claude?.use }, others = new Map();
  let provedAt = 0, proofs2 = 0, broke = null, expelled = 0, lobby = null, room = null, shared = false, sent = 0, offAt = 0, backAt = -1e9, joinedAt = 0, turn = 0, proof = null, proofFor = '', order = null, told2 = 0, trial = 0, giving = null, thanks = null; const used = new Set(), broken = new Set() /* sent something that made no sense at all */, kicked = new Map(), proofs = new Map();
  const mine = () => ({ n: cleanName(me.name) || 'MONKEY', f: mods.S.fur ?? me.fur, s: me.skin, lvl: level(), id: proof, bv: bans.S.at || null, ow: owned(), or: order && order.until > performance.now() ? order.signed : null, gf: giving?.signed ?? null, gg: thanks && thanks.until > performance.now() ? thanks.say : null, rq: others.size ? reports.share() : null, rk: reports.receipt(), br: broke, ...guard.share(wear()) }), quiet = p => p?.catch?.(() => {});
  const refresh = () => { state.players = state.code ? [{ name: cleanName(me.name) || 'MONKEY', fur: me.fur, level: level(), me: true }, ...[...others].map(([id, o]) => ({ id, name: o.name, fur: o.fur, level: o.level, device: proofs.get(id)?.device ?? '' }))] : []; };

  const ready = (async () => { let r = null; if (!window.claude?.use) r = createP2P(window.PEER_OPTIONS); else try { r = await window.claude?.use?.('room') ?? null; } catch { /* treated as unavailable */ } lobby = r; state.status = r ? 'ready' : 'none'; })();

  async function join(raw) {
    const code = cleanCode(raw); await ready; if (!lobby || code.length < 3 || state.status === 'joining') return false;
    leave(); const me2 = ++turn; state.status = 'joining'; state.error = ''; let next = null, own = false; // the 2: copies from before version 114 believe whoever says that they are the owner, so they meet in rooms of their own
    try { next = await lobby.join(ROOMS + code.toLowerCase(), isLobby(code)); }
    catch (e) { if (e?.code === 'not_permitted') { next = lobby; own = true; } else if (e?.code === 'no-relay') state.error = 'The relay that hides your IP address is down. Try later.'; else if (e?.code === 'locked') state.error = 'That room is locked. Ask its maker to unlock it.'; else if (e?.code === 'full') state.error = isLobby(code) ? 'That lobby is full. Try another one.' : 'That room is full. Try another code.'; else state.error = ['not_granted', 'revoked'].includes(e?.code) ? 'You need an invite to this game to play online.' : 'Could not join. Try again in a moment.'; } // no named rooms here: share the lobby and sort by code
    if (me2 !== turn) return false; state.status = 'ready'; if (!next) { onChange('bad'); return false; }
    room = next; shared = own; state.code = code; joinedAt = performance.now(); offAt = 0; backAt = -1e9; sent = 0; baby.join(); wrtb.join(); bird.join(); radio.join(); sector.join();
    const here = room; trial = bans.out ? performance.now() + 3000 : 0; if ('onOrder' in room) room.onOrder = o => bans.take(o).then(ok => { if (ok) refresh(); }); room.onPeers(() => {}, () => { if (room === here) { room = null; clear(); baby.leave(); wrtb.leave(); bird.leave(); sector.leave(); state.code = ''; state.error = 'The connection closed. Join again.'; refresh(); onChange('leave'); } });
    push(); refresh(); onChange('join'); return true;
  }
  const make = () => { const r = crypto.getRandomValues(new Uint32Array(6)); return join([...r].map(n => LETTERS[n % LETTERS.length]).join('')); };
  // ---- the public lobbies (lobbies.js). Whoever shows the list calls peek() all the time. The asking stops soon after that does
  const counts = new Map(); let look = null, peeked = 0, wanted = 0, quickly = false;
  function peek(near = true) { if (!near) return counts; peeked = performance.now(); if (look || !lobby?.look) return counts; counts.clear(); const names = new Map(LOBBIES.map(([c]) => [ROOMS + c.toLowerCase(), c])), stop = lobby.look([...names.keys()], (name, n) => counts.set(names.get(name), n)); const t = setInterval(() => { if (performance.now() - peeked > 3000) { clearInterval(t); stop(); look = null; } }, 1000); look = stop; return counts; }
  async function quick() { // into the busiest lobby that has room. When it fills up just before you, the next one
    if (quickly || state.status !== 'ready') return false; quickly = true; state.error = ''; const mine2 = ++wanted, until = performance.now() + 2500; /* whoever runs a lobby answers within a second */
    try { while (counts.size < LOBBIES.length && performance.now() < until && mine2 === wanted) await new Promise(r => setTimeout(r, 100)); if (mine2 !== wanted) return false;
      for (const c of busiest(counts)) { const ok = await join(c); if (ok || mine2 !== wanted || !/full/.test(state.error)) return ok; } if (!state.error) state.error = 'Every lobby is full. Try again in a moment.'; return false; } finally { quickly = false; }
  }
  function clear() { for (const o of others.values()) drop(o); others.clear(); guard.leave(); broken.clear(); mods.leave(); kicked.clear(); proofs.clear(); proof = order = thanks = broke = null; proofFor = ''; proofs2 = 0; trial = 0; giving?.done(''); }
  function leave() { turn++; if (room) { if (shared) quiet(room.presence({ lvl: null, fc: null, st: null, r: null, p: null, t: null, b: null, bh: null, lz: null, wh: null, wr: null, jh: null, jr: null, c: null, m: null, sb: null, pl: null, la: null, hi: null, ti: null, cs: null, oz: null, oy: null, id: null, bv: null, ow: null, or: null, gf: null, gg: null, rq: null, rk: null, br: null, bg: null, gp: null, au: null, hm: null, pn: null, nv: null, sl: null, gn: null, dm: null, bk: null, pw: null, ic: null, hx: null, rp: null, rd: null, sk: null, sf: null, cq: null, mo: null, mg: null, mb: null, mk: null, mw: null, my: null, mf: null, mp: null, lo: null, lg: null, lb: null, pp: null, wo: null, wg: null, wb: null, ws: null, tb: null, tg: null, tl: null, tc: null, cl: null, cc: null, cr: null, tr: null, ho: null, hg: null, hb: null, hs: null, vl: null, cy: null, rn: null, rj: null, rv: null, mz: null, zo: null, zg: null, zb: null, zs: null, zt: null, zy: null, nq: null, nw: null, no: null, ng: null, nb: null, ab: null, ut: null, ua: null, qo: null, qg: null, qb: null, qs: null, qt: null, qr: null, qy: null, ql: null, qc: null })); else quiet(room.leave()); } room = null; clear(); baby.leave(); wrtb.leave(); bird.leave(); sector.leave(); state.code = ''; state.lost = false; refresh(); onChange(''); }
  function push() { if (!room) return; if (hidden() || trial) { quiet(room.presence({ ...mine(), au: null, ...baby.share(), ...wrtb.share(), ...bird.share(), ...radio.share(), ...sector.share(), hi: 1, ti: null, p: null, t: null, sb: null, pl: null, la: null, hm: null, pn: null, nv: null, sl: null, gn: null, dm: null, bk: null, pw: null, ic: null, hx: null, rp: null, rd: null, oy: null, ...(shared ? { r: state.code } : {}) })); return; } // at the vent's keypad nobody is told where you are
    const p = getPose().map((n, i) => { const k = FINE(i) ? 1000 : 100; return Math.round(n * k) / k; }); quiet(room.presence(guard.sign({ ...mine(), au: null, ...baby.share(), ...wrtb.share(), ...bird.share(), ...radio.share(), ...sector.share(), ...mods.share(), ti: title() || null, cs: wear().length ? wear() : null, oz: looks(), oy: prop(), hm: hammer() || null, pn: punch(), nv: nova(), sl: slash(), gn: pistol(), dm: domain(), bk: stick(), pw: powers(), ic: frozen(), hx: torn(), rp: ripping(), rd: ride(), hi: null, p, t: Math.round(performance.now()), ...(shared ? { r: state.code } : {}) }, proofFor && place(proofFor)))); }

  // ---- other players
  function tag(o) { if (!o.tag) { o.tag = new T.Sprite(new T.SpriteMaterial({ depthWrite: false, toneMapped: false })); o.tag.scale.set(.96, .3, 1); o.tag.center.set(.5, .3); scene.add(o.tag); } drawTag(o.tag, o); }
  const clothe = o => dress(o.monkey, o.wear, o.looks);
  function drop(o) { if (o.monkey) { scene.remove(o.monkey.root); dress(o.monkey, []); o.monkey.dispose(); } if (o.tag) { scene.remove(o.tag); o.tag.material.map?.dispose(); o.tag.material.dispose(); } }
  function hear(o, pr, now) {
    const name = cleanName(pr.n) || 'MONKEY', fur = HEX.test(pr.f) ? pr.f : DEFAULT.fur, skin = HEX.test(pr.s) ? pr.s : DEFAULT.skin, title = o.barred ? '' : pr.hi === 1 ? o.title : Object.hasOwn(TITLES, pr.ti ?? '') ? pr.ti : '', level = cleanLevel(pr.lvl);
    if (name !== o.name || fur !== o.fur || skin !== o.skin || title !== o.title || level !== o.level) { const renamed = name !== o.name || title !== o.title || level !== o.level; Object.assign(o, { name, fur, skin, title, level }); if (o.monkey) { o.monkey.setColor(fur, skin); if (renamed) tag(o); } refresh(); }
    if (pr.hi !== 1) { const wear = cleanWear(pr.cs); if (wear.join() !== o.wear.join()) { const extra = w => w.filter(onTag).join(), retag = extra(wear) !== extra(o.wear); o.wear = wear; o.looks = cleanLooks(pr.oz, wear); if (o.monkey) { clothe(o); if (retag) tag(o); } } else if (pr.oz && pr.oz !== o.oz && !(now - o.ozAt < 400)) { o.oz = pr.oz; o.ozAt = now; /* clothes are painted anew, so not at every message */ o.looks = cleanLooks(pr.oz, wear); if (o.monkey) clothe(o); } }
    if (!okPose(pr.p) || !Number.isFinite(pr.t) || !o.motion.push(pr.t, pr.p, now)) return;
    if (!o.monkey && [...others.values()].filter(q => q.monkey).length < MAX_SHOWN) { o.monkey = spawnMonkey(shells); o.monkey.setColor(o.fur, o.skin); scene.add(o.monkey.root); clothe(o); tag(o); }
  }
  let crowd = 1; /* with many friends around, each one is drawn a little simpler */ const view = new T.Frustum(), m4 = new T.Matrix4(), ball = new T.Sphere(new T.Vector3(), 1.6);
  function show(o, now, dt, cam) {
    const m = o.monkey, told = m && o.motion.sample(now); if (!told) return; const pose = o.sit ? seatPose(told, o.sit) : told;
    m.root.visible = !o.stoker; if (o.ride) { const r = m.ride ??= { yaw: o.ride[0] }, [yaw, steer] = o.ride; r.steer = steer; r.wings = o.ride[3] === 1; r.jet = o.ride[3] === 2; r.count = o.ride[2]; r.yaw = yaw === null ? null : (r.yaw ?? yaw) + Math.atan2(Math.sin(yaw - (r.yaw ?? yaw)), Math.cos(yaw - (r.yaw ?? yaw))) * (1 - Math.exp(-dt * 10)); } else m.ride = null; for (const a of m.arms) a.elbow = o.ride ? -1.1 : undefined; applyPose(m, pose, dt, o.long, Array.isArray(o.last?.pn)); const away = cam.position.distanceTo(m.root.position); ball.center.copy(m.root.position); const [, cell, fur] = (state.vr && !LITE ? VR : FULL).find(f => away * crowd < f[0]), seen = away < (state.vr ? 2.2 : 5) || (cam.isCamera ? view.intersectsSphere(ball) : cam.all || !cam.way || ball.center.sub(cam.position).dot(cam.way) > away * .3); m.mesh.visible = !state.vr || seen; m.lighten(cell); m.shells.forEach((q, i) => q.visible = seen && (i + 1) % Math.round(1 / fur) === 0); o.tag.position.copy(m.root.position); if (o.top) o.tag.position.y = o.top; else o.tag.position.y += o.stoker ? 2.3 : 1.28; o.tag.visible = away < 40;
  }
  // ---- kicks and bans (bans.js). A kick names this room and this visit, so it cannot be used again anywhere else
  const place = id => state.code + '|' + id, KEEP = 10 * 60e3, RENEW = 4 * 60e3, SHOW = 8000; // how long a proof counts, how soon you make a new one, and how long someone may stay without one
  function vet(id, pr, now) { // true for someone who was kicked or banned but stays anyway: nobody sees or hears them, and the host hangs up
    const sig = pr.id?.s; let q = proofs.get(id); if (!q) proofs.set(id, q = { since: now, t: 0, sig: '', device: '', order: '', gift: '', report: '', receipt: '', tries: 0 });
    if (typeof sig === 'string' && q.sig !== sig) { q.sig = sig; const t = pr.id.t; if (Number.isFinite(t) && t >= q.t && Math.abs(bans.time() - t) < KEEP) bans.whose(pr.id, `id|${place(id)}|${t}`).then(d => { if (!d || q.device && q.device !== d) return; q.device = d; q.t = t; if (OWNERS.includes(d)) reports.aim(pr.id.k); if (pr.ti === 'owner' && !OWNERS.includes(d) && bans.isOwner()) onChange('fake', { name: cleanName(pr.n) || 'MONKEY' }); bans.meet(d, pr.n); refresh(); }); }
    if (q.device && bans.time() - q.t > KEEP) { q.device = ''; q.since = now - SHOW; } if (!q.device && now - q.since > SHOW) return true; // nobody plays without a player id
    const s = pr.or?.s; if (typeof s === 'string' && q.order !== s) { q.order = s; obey(pr.or); }
    const g = pr.gf?.s; if (typeof g === 'string' && q.gift !== g) { q.gift = g; unwrap(pr.gf); } if (giving?.to === id && Array.isArray(pr.gg) && pr.gg[0] === giving.n) giving.done(pr.gg[1] === 1 ? 'new' : 'had');
    if (typeof pr.rq === 'string' && q.report !== pr.rq && q.device && bans.isOwner()) { q.report = pr.rq; reports.take(pr.rq, q.device); } const k2 = pr.rk?.s; if (typeof k2 === 'string' && q.receipt !== k2) { q.receipt = k2; reports.heard(pr.rk); } // reports for the owner, and the owner's receipts (reports.js)
    if (Array.isArray(pr.br) && typeof pr.br[1] === 'string' && q.broke !== pr.br[1] && q.device) { q.broke = pr.br[1]; bans.whose({ k: pr.id?.k, s: pr.br[1] }, `broke|${place(id)}|${pr.br[0]}`).then(d => { if (d && d === q.device && others.has(id)) punish(id, others.get(id), 5); }); } // their own game caught them, and signed it
    guard.meet(id, pr, q.device, place(id)); if (!kicked.has(id) && guard.isOut(id, q.device, now)) return true; // caught by the anti-cheat
    const banned = !!q.device && bans.banned(q.device), k = kicked.get(id); if (banned && !k) kicked.set(id, { at: now, ban: true }); else if (k?.ban && !banned) kicked.delete(id); // the owner lifted it
    if (blocks.has(q.device || id)) { if (room.hosting && !isLobby(state.code) && now - (q.blocked ??= now) > 1500) room.drop?.(id); return true; } // you blocked them. If you run the room, they are out of it too, but a public lobby belongs to everybody
    if (!kicked.has(id)) return false; if (now - kicked.get(id).at > 1500) room.drop?.(id); return true;
  }
  // ---- gifts from the owner. Signed like a kick, and made out to one browser's id, so nobody else can send or take one
  async function gift(id, item, off = false) { // off: take it back. 'new': they got it, or lost it. 'had': nothing changed, 'late': no answer, '': it could not be sent
    const to = proofs.get(id)?.device, here = room; if (!here || !others.has(id) || !to || giving) return ''; const n = bans.nonce(), signed = await bans.write({ k: 'gift', to, item, n, at: bans.time(), ...(off ? { off: 1 } : {}) }).catch(() => null); if (!signed || here !== room || giving) return '';
    return new Promise(ok => { const t = setTimeout(() => giving?.done('late'), 8000); giving = { to: id, n, signed, done(how) { clearTimeout(t); giving = null; ok(how); } }; push(); });
  }
  async function unwrap(signed) {
    const here = room, m = await bans.read(signed); await bans.ready; if (m?.k !== 'gift' || !here || here !== room || !bans.S.id || m.to !== bans.S.id || typeof m.n !== 'string' || !(Math.abs(bans.time() - m.at) < 5 * 60e3) || used.has(m.n)) return; used.add(m.n); /* an old one that somebody recorded does nothing */ guard.keep(m.item, signed, m.off === 1); thanks = { say: [m.n, onGift(m.item, m.off === 1) ? 1 : 0], until: performance.now() + 10000 }; push();
  }
  async function obey(signed) {
    const here = room, m = await bans.read(signed); if (m?.k !== 'kick' || !here || here !== room || m.room !== state.code || kicked.has(m.to)) return; const o = others.get(m.to), me2 = m.to === proofFor;
    if (!me2) { kicked.set(m.to, { at: performance.now() }); onChange(m.ban ? 'banned' : 'kicked', o); return; } if (bans.isOwner()) return;
    for (let i = 0; m.ban && i < 15 && !bans.out; i++) await new Promise(r => setTimeout(r, 100)); // the list itself is on its way
    if (here === room) sendOff(m.ban ? sentence() : 'The owner kicked you out of that room.');
  }
  const sentence = () => { const at = bans.ends(bans.S.id); return `The owner has banned you from playing in rooms${at === Infinity ? '' : ' until ' + new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.`; };
  // ---- blocking: you never see or hear them again, by their player id. Kept in this browser
  const BLOCKS = 'monkey-blocked', blocks = new Map(); try { for (const [d, name] of JSON.parse(localStorage.getItem(BLOCKS)) ?? []) if (typeof d === 'string') blocks.set(d, cleanName(name) || 'MONKEY'); } catch { /* nobody yet */ }
  function block(device, name, yes = true) { if (!device) return false; blocks.delete(device); if (yes) blocks.set(device, cleanName(name) || 'MONKEY'); while (blocks.size > 200) blocks.delete(blocks.keys().next().value); try { localStorage.setItem(BLOCKS, JSON.stringify([...blocks].filter(([d]) => d.length === 22))); } catch { /* until the page closes */ } for (const q of proofs.values()) q.blocked = undefined; refresh(); return true; }
  const lock = (on = !room?.locked) => { if (!room?.hosting || isLobby(state.code)) return false; room.locked = !!on; refresh(); return true; }; // nobody new gets in. A public lobby stays open
  function sendOff(why) { leave(); state.error = why; onChange('out'); }
  async function kick(id, ban = false) { // the owner's own copy obeys the order too
    if (!room || !others.has(id)) return false; const signed = await bans.write({ k: 'kick', room: state.code, to: id, ...(ban ? { ban: 1 } : {}) }); if (!signed || !room) return false; order = { signed, until: performance.now() + 5000 }; push(); await obey(signed); return true;
  }
  async function ban(device, id, yes = true, days = 0) { // device: whose. id: their place in this room, if they are here
    if (device && !await bans.ban(device, yes, days)) return false; spread(); if (yes && others.has(id)) await kick(id, !!device); refresh(); return true;
  }
  // Take someone's perms, or give them back, and take all their items. It is on the owner's list, so it also reaches them later.
  const bar = (device, yes) => bans.bar(device, yes).then(passed), grant = (device, rank) => bans.grant(device, rank).then(passed), wipe = device => bans.wipe(device).then(passed), watchful = on => bans.watchful(on).then(passed), passed = ok => { if (ok) { spread(); refresh(); } return ok; };
  const spread = () => { const here = room; for (const ms of [0, 300, 800]) setTimeout(() => { if (room === here && bans.S.order) room?.order?.(bans.S.order); }, ms); };
  function gossip(peers, now) { // someone has an older ban list than ours: one of those who have the newest passes it on
    if (!bans.S.at || !room.order || now - told2 < 1500) return; told2 = now; const late = peers.filter(([id, pr]) => !(pr.bv >= bans.S.at) && proofs.get(id)?.tries < 6); if (!late.length) return;
    if (!bans.isOwner() && peers.some(([id, pr]) => pr.bv === bans.S.at && id < proofFor)) return; for (const [id] of late) proofs.get(id).tries++; room.order(bans.S.order);
  }
  // Certain, or as good as: their own game says that they ran a script, or the owner's game saw them cheat again and again (sure). Only the owner's copy can ban, and it goes by nothing that
  // somebody else could have made up. Everyone else stops seeing them, and the owner gets a report
  function punish(id, o, found) {
    const device = proofs.get(id)?.device; if (!device || OWNERS.includes(device) || !bans.S.guard) return; const own = bans.isOwner();
    if (found) reports.send({ why: 1, name: o.name, device, room: state.code, by: me.name, f: [...reports.facts(id, o.title), found], star: false }).catch(() => {});
    if (!own) { guard.hide(id, performance.now()); onChange('cheat', { ...o, how: 'running a script', out: true }); return; } if (bans.banned(device)) return;
    if (expelled >= EXPEL) { quiet(kick(id)); return; } expelled++; bans.meet(device, o.name); bans.expel(device).then(ok => { if (!ok) return; spread(); if (others.has(id)) kick(id, true); refresh(); onChange('expelled', o); }).catch(() => {});
  }
  const EXPEL = 20, TWICE = 3 * 60e3; // how many the anti-cheat bans in one visit, so that a flood of new ids cannot push the real bans off the list, and within what time somebody has to be caught twice
  // The one who runs the room hears everyone directly, so nobody else can have changed how they moved. The proof of who they are has to be newer than their connection, or it could be someone else's
  const sure = (id, now) => { const q = proofs.get(id), born = room.since?.(id); if (!bans.isOwner() || !room.hosting || !born || !q?.device || !(q.t > bans.time() - (Date.now() - born) + 5000)) return false; const twice = now - (q.caught ?? -1e9) < TWICE; q.caught = now; return twice; };
  async function confess() { const at = proofFor; if (!room || !at) return; const t = bans.time(), p = await bans.prove(`broke|${place(at)}|${t}`); if (!p || !room || proofFor !== at) return; broke = [t, p.s]; push(); await new Promise(r => setTimeout(r, 1200)); } // says that this player ran a script (gate.js), before the page goes
  // Someone moves in a way that nobody can. You stop seeing and hearing them for a while, and the owner reads about it. The owner goes on seeing them, to deal with it
  function caught(id, o, pr, bad, now) {
    const title = o.title || (Object.hasOwn(TITLES, pr.ti ?? '') ? pr.ti : ''), out = !bans.isOwner(), device = proofs.get(id)?.device ?? '', f = reports.facts(id, title); if (bad.fast) f[1] = Math.max(f[1], bad.fast);
    const again = sure(id, now); if (out) guard.hide(id, now); reports.send({ why: 1, name: o.name, device, room: state.code, by: me.name, f: [...f, KINDS.indexOf(bad.kind) + 1], star: false }).catch(() => {}); if (out || bans.isOwner()) onChange('cheat', { ...o, how: CAUGHT[bad.kind], out }); if (again) punish(id, o, 0);
  }
  const safely = f => { try { f(); } catch (e) { if (!moaned) console.warn('Broken data from a player:', e); moaned = true; } }; let moaned = false; // whatever somebody sends, the game goes on
  function update(dt, cam) {
    if (!room) return; const now = performance.now(), every = shared || !room.quick || others.size > 6 ? 80 : 50; if (now - sent > every - 4) { sent = Math.max(sent + every, now - every); push(); } // the pace stays even when frames do not line up with it
    if (lobby.connected()) { if (offAt) backAt = now; offAt = 0; } else offAt ||= now; const waiting = offAt ? now - offAt < GRACE : now - backAt < BACK; crowd = 1 + Math.max(0, others.size - 3) * .15; if (cam.isCamera) view.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); state.lost = !!offAt && now - offAt > 2000;
    const seen = new Set(), told = []; let changed = false, mineId = '';
    for (const p of room.peers()) {
      if (p.isMe) { mineId = p.peer; if (guard.shoves(p.presence)) guard.excuse(now); } if (p.sameTab || p.kind === 'agent') continue; const raw = p.presence || {}; if (shared ? raw.r !== state.code : !raw.n) continue; if (broken.has(p.peer)) continue; let out = true; try { out = vet(p.peer, raw, now); } catch { broken.add(p.peer); } if (out) continue; const pr = guard.clean(p.peer, raw); if (guard.shoved(p.peer, pr)) guard.excuse(now); seen.add(p.peer); told.push([p.peer, pr]);
      let o = others.get(p.peer); if (!o) { others.set(p.peer, o = { motion: createMotion(), name: '', fur: '', skin: '', title: '', level: 0, wear: [] }); changed = true; if (now - joinedAt > 2500) onChange('join'); }
      o.barred = bans.barred(proofs.get(p.peer)?.device); if (o.last !== pr) { o.last = pr; o.long = pr.la === 1; { let rd = cleanRide(pr.rd); if (rd && rd[3] !== 2 && !o.wear.some(id => RIDES.includes(id))) rd = null; if (rd && rd[3] !== 2 && o.ride && rd[2] !== o.ride[2] && o.monkey) onHorn(o.monkey.root.position); o.ride = rd; } o.hammer = pr.hm === 1 || pr.hm === 2 ? pr.hm : 0; o.hidden = pr.hi === 1; if (o.hidden) { o.motion.clear(); if (o.monkey) o.monkey.root.visible = o.tag.visible = false; } hear(o, pr, now); if (okPose(pr.p) && Number.isFinite(pr.t)) { const bad = guard.watch(p.peer, pr, now); if (bad) caught(p.peer, o, raw, bad, now); } if (bans.isOwner()) { const k = guard.bareItem(p.peer, raw); if (k) onChange('bare', { ...o, item: k }); } }
    }
    for (const [id, o] of others) if (!seen.has(id) && waiting && !kicked.has(id)) { if (o.last) told.push([id, o.last]); show(o, now, dt, cam); } else if (!seen.has(id)) { drop(o); others.delete(id); changed = true; onChange('leave'); } else show(o, now, dt, cam);
    for (const [id, pr] of told) guard.nudge(id, pr, now, told); gossip(told, now); if (!bans.out) trial = 0; else if (!trial) trial = now + 1500; else if (now > trial) { sendOff(sentence()); return; } // someone who was banned waits a moment, in case the owner has lifted it
    if (mineId && (proofFor !== mineId || bans.time() - provedAt > (proofs2 < 2 ? 12e3 : RENEW))) { if (proofFor !== mineId) { proof = null; proofs2 = 0; } proofs2++; proofFor = mineId; const t = provedAt = bans.time(), what = place(mineId); bans.prove(`id|${what}|${t}`).then(p => { if (p && proofFor === mineId && place(mineId) === what) proof = { ...p, t }; }); }
    for (const f of [() => baby.hear(told, mineId), () => wrtb.hear(told, mineId, others), () => bird.hear(told, mineId, others), () => radio.hear(told), () => sector.hear(told, mineId), () => mods.hear(told, others)]) safely(f); if (changed) refresh();
  }
  return { state, confess, get id() { return proofFor; }, kick, ban, bar, grant, wipe, watchful, gift, block, blocks, lock, get exposed() { return room ? room.hidden === false : lobby?.relay?.state === 'off'; }, /* your IP address can be seen: the relay is down */ sniff() { if (lobby?.relay && !lobby.relay.state) lobby.relay.check(); }, get lobbies() { return !!lobby?.look; }, peek, quick, get finding() { return quickly; }, stopFinding() { wanted++; }, get hosting() { return !!room?.hosting && !isLobby(state.code); }, get locked() { return !!room?.hosting && room.locked; }, join, make, leave, update, refresh, others, get room() { return room; } };
}

const FINE = i => i < 3 || i > 13 && i < 34 && (i - 14) % 10 < 3; // the numbers that say where something is need more digits than the ones that say how it is turned

// Pose layout: root xyz, yaw, hips xyz, chest xyz, head xyz, eyelids, then per arm: hand xyz, direction xyz, palm xyz, curl.
// VR players add the bend of each finger, four per arm.
export function readPose(m) {
  const B = m.bones, r = m.root, e = b => [b.rotation.x, b.rotation.y, b.rotation.z];
  return [...r.position.toArray(), r.rotation.y, ...e(B.hips), ...e(B.chest), ...e(B.head), m.lid, ...m.arms.flatMap(a => [...a.target.toArray(), ...a.dir.toArray(), ...a.nor.toArray(), a.curl]), ...(m.arms[0].curls ? m.arms.flatMap(a => a.bend.map(n => Math.min(1, Math.max(0, n)))) : [])];
}
// Somebody in a ride: word of where they are comes late, and would leave them hanging in the air behind their seat. So they are put where their seat is for you
function seatPose(p, to) { const q = p.slice(), d = [to.x - p[0], to.y - p[1], to.z - p[2]]; for (const j of [0, 14, 24]) for (let i = 0; i < 3; i++) q[j + i] += d[i]; return q; }
export function applyPose(m, p, dt, long = false, rubber = false) {
  const B = m.bones; m.root.position.set(p[0], p[1], p[2]); m.root.rotation.set(0, p[3], 0); B.hips.rotation.set(p[4], p[5], p[6]); B.chest.rotation.set(p[7], p[8], p[9]); B.head.rotation.set(p[10], p[11], p[12]); m.lid = p[13]; m.root.updateMatrixWorld(true);
  m.arms.forEach((a, i) => { const j = 14 + i * 10; a.target.fromArray(p, j); a.dir.fromArray(p, j + 3); a.nor.fromArray(p, j + 6); a.curl = p[j + 9]; const k = POSE + i * 4; a.stretch = long || rubber || p.length > POSE; a.most = rubber ? 40 : undefined; a.curls = p.length > POSE ? p.slice(k, k + 4) : null; }); m.solve(dt); m.face(dt);
}
