// Multiplayer. A join code is a named live room; each player shares their name, colors and pose, and nothing is stored.
// Everything received comes from other people's browsers, so it is checked before use.
import * as T from 'three';
import { spawnMonkey } from './rig.js';
import { cleanCode, cleanName, DEFAULT } from './os.js';
import { createP2P } from './p2p.js';

export const POSE = 34, VR_POSE = POSE + 8, MAX_SHOWN = 11;
const PUBLIC_ON_WEB = false; // set to true to offer the public jungle on the game's own web page, where players can see each other's IP addresses
const HEX = /^#[0-9a-f]{6}$/, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LAG = 160;
const okPose = p => Array.isArray(p) && (p.length === POSE || p.length === VR_POSE) && p.every(n => Number.isFinite(n) && Math.abs(n) < 1e4) && Math.hypot(p[0], p[2]) < 60 && Math.abs(p[1]) < 60 && p.slice(POSE).every(n => n >= 0 && n <= 1);

export function createNet({ scene, me, getPose, onChange, shells, baby, radio }) {
  const state = { status: 'connecting', code: '', error: '', players: [], lost: false, open: !!window.claude?.use || PUBLIC_ON_WEB }, others = new Map();
  let lobby = null, room = null, shared = false, sent = 0, offAt = 0, joinedAt = 0, turn = 0;
  const mine = () => ({ n: cleanName(me.name) || 'MONKEY', f: me.fur, s: me.skin }), quiet = p => p?.catch?.(() => {});
  const refresh = () => { state.players = state.code ? [{ name: cleanName(me.name) || 'MONKEY', fur: me.fur, me: true }, ...[...others].map(([id, o]) => ({ id, name: o.name, fur: o.fur }))] : []; };

  const ready = (async () => { let r = null; if (!window.claude?.use) r = createP2P(window.PEER_OPTIONS); else try { r = await window.claude?.use?.('room') ?? null; } catch { /* treated as unavailable */ } lobby = r; state.status = r ? 'ready' : 'none'; })();

  async function join(raw) {
    const code = cleanCode(raw); await ready; if (!lobby || code.length < 3 || state.status === 'joining') return false;
    leave(); const me2 = ++turn; state.status = 'joining'; state.error = ''; let next = null, own = false;
    try { next = await lobby.join('jungle-' + code.toLowerCase()); }
    catch (e) { if (e?.code === 'not_permitted') { next = lobby; own = true; } else if (e?.code === 'full') state.error = 'That room is full. Try another code.'; else state.error = ['not_granted', 'revoked'].includes(e?.code) ? 'You need an invite to this game to play online.' : 'Could not join. Try again in a moment.'; } // no named rooms here: share the lobby and sort by code
    if (me2 !== turn) return false; state.status = 'ready'; if (!next) { onChange('bad'); return false; }
    room = next; shared = own; state.code = code; joinedAt = performance.now(); offAt = 0; sent = 0; baby.join(); radio.join();
    const here = room; room.onPeers(() => {}, () => { if (room === here) { room = null; clear(); baby.leave(); state.code = ''; state.error = 'The connection closed. Join again.'; refresh(); onChange('leave'); } });
    push(); refresh(); onChange('join'); return true;
  }
  const make = () => { const r = crypto.getRandomValues(new Uint32Array(4)); return join([...r].map(n => LETTERS[n % LETTERS.length]).join('')); };
  function clear() { for (const o of others.values()) drop(o); others.clear(); }
  function leave() { turn++; if (room) { if (shared) quiet(room.presence({ r: null, p: null, t: null, b: null, c: null, m: null })); else quiet(room.leave()); } room = null; clear(); baby.leave(); state.code = ''; state.lost = false; refresh(); onChange(''); }
  function push() { if (!room) return; const p = getPose().map(n => Math.round(n * 1000) / 1000); quiet(room.presence({ ...mine(), ...baby.share(), ...radio.share(), p, t: Math.round(performance.now()), ...(shared ? { r: state.code } : {}) })); }

  // ---- other players
  function tag(o) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 72; const g = c.getContext('2d'); g.font = 'bold 40px Nunito, Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(370, g.measureText(o.name).width + 36);
    g.fillStyle = '#0c1f12c8'; g.beginPath(); g.roundRect(192 - w / 2, 6, w, 60, 18); g.fill(); g.fillStyle = '#fff'; g.fillText(o.name, 192, 38, 340);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (!o.tag) { o.tag = new T.Sprite(new T.SpriteMaterial({ depthWrite: false, toneMapped: false })); o.tag.scale.set(.96, .18, 1); scene.add(o.tag); } o.tag.material.map?.dispose(); o.tag.material.map = t; o.tag.material.needsUpdate = true;
  }
  function drop(o) { if (o.monkey) { scene.remove(o.monkey.root); o.monkey.dispose(); } if (o.tag) { scene.remove(o.tag); o.tag.material.map?.dispose(); o.tag.material.dispose(); } }
  function hear(o, pr, now) {
    const name = cleanName(pr.n) || 'MONKEY', fur = HEX.test(pr.f) ? pr.f : DEFAULT.fur, skin = HEX.test(pr.s) ? pr.s : DEFAULT.skin;
    if (name !== o.name || fur !== o.fur || skin !== o.skin) { const renamed = name !== o.name; Object.assign(o, { name, fur, skin }); if (o.monkey) { o.monkey.setColor(fur, skin); if (renamed) tag(o); } refresh(); }
    if (!okPose(pr.p) || !Number.isFinite(pr.t)) return; const last = o.snaps.at(-1);
    if (last && pr.t <= last.t) { if (last.t - pr.t > 5000) o.snaps.length = 0, o.skew = null; else return; }
    const d = now - pr.t; o.skew = o.skew == null || Math.abs(d - o.skew) > 2000 ? d : d < o.skew ? d : o.skew + (d - o.skew) * .02; // sender's clock against ours, favouring the fastest arrivals
    o.snaps.push({ t: pr.t, p: pr.p }); if (o.snaps.length > 12) o.snaps.shift();
    if (!o.monkey && [...others.values()].filter(q => q.monkey).length < MAX_SHOWN) { o.monkey = spawnMonkey(shells); o.monkey.setColor(o.fur, o.skin); scene.add(o.monkey.root); tag(o); }
  }
  const lerp = T.MathUtils.lerp, out = [];
  function show(o, now, dt, cam) {
    const s = o.snaps, m = o.monkey; if (!m || !s.length) return; const t = now - o.skew - LAG; while (s.length > 2 && s[1].t <= t) s.shift();
    const b = s[1] ?? s[0], a = s[0].p.length === b.p.length ? s[0] : b, far = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) > 3, k = b === a ? 0 : far ? 1 : T.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1);
    out.length = b.p.length; for (let i = 0; i < out.length; i++) out[i] = lerp(a.p[i], b.p[i], k); const d = b.p[3] - a.p[3]; out[3] = a.p[3] + Math.atan2(Math.sin(d), Math.cos(d)) * k;
    applyPose(m, out, dt); const away = cam.position.distanceTo(m.root.position); m.shells.forEach(q => q.visible = away < 9); o.tag.position.copy(m.root.position); o.tag.position.y += 1.28; o.tag.visible = away < 40;
  }
  function update(dt, cam) {
    if (!room) return; const now = performance.now(); if (now - sent > 80) { sent = now; push(); }
    if (lobby.connected()) offAt = 0; else offAt ||= now; state.lost = !!offAt && now - offAt > 2000;
    const seen = new Set(), told = []; let changed = false, mineId = '';
    for (const p of room.peers()) {
      if (p.isMe) mineId = p.peer; if (p.sameTab || p.kind === 'agent') continue; const pr = p.presence || {}; if (shared ? pr.r !== state.code : !pr.n) continue; seen.add(p.peer); told.push([p.peer, pr]);
      let o = others.get(p.peer); if (!o) { others.set(p.peer, o = { snaps: [], skew: null, name: '', fur: '', skin: '' }); changed = true; if (now - joinedAt > 2500) onChange('join'); }
      if (o.last !== pr) { o.last = pr; hear(o, pr, now); }
    }
    for (const [id, o] of others) if (!seen.has(id)) { drop(o); others.delete(id); changed = true; onChange('leave'); } else show(o, now, dt, cam);
    baby.hear(told, mineId); radio.hear(told); if (changed) refresh();
  }
  return { state, join, make, leave, update, refresh, others, get room() { return room; } };
}

// Pose layout: root xyz, yaw, hips xyz, chest xyz, head xyz, eyelids, then per arm: hand xyz, direction xyz, palm xyz, curl.
// VR players add the bend of each finger, four per arm.
export function readPose(m) {
  const B = m.bones, r = m.root, e = b => [b.rotation.x, b.rotation.y, b.rotation.z];
  return [...r.position.toArray(), r.rotation.y, ...e(B.hips), ...e(B.chest), ...e(B.head), m.lid, ...m.arms.flatMap(a => [...a.target.toArray(), ...a.dir.toArray(), ...a.nor.toArray(), a.curl]), ...(m.arms[0].curls ? m.arms.flatMap(a => a.bend.map(n => Math.min(1, Math.max(0, n)))) : [])];
}
export function applyPose(m, p, dt) {
  const B = m.bones; m.root.position.set(p[0], p[1], p[2]); m.root.rotation.set(0, p[3], 0); B.hips.rotation.set(p[4], p[5], p[6]); B.chest.rotation.set(p[7], p[8], p[9]); B.head.rotation.set(p[10], p[11], p[12]); m.lid = p[13]; m.root.updateMatrixWorld(true);
  m.arms.forEach((a, i) => { const j = 14 + i * 10; a.target.fromArray(p, j); a.dir.fromArray(p, j + 3); a.nor.fromArray(p, j + 6); a.curl = p[j + 9]; const k = POSE + i * 4; a.stretch = p.length > POSE; a.curls = a.stretch ? p.slice(k, k + 4) : null; }); m.solve(dt); m.face(dt);
}
