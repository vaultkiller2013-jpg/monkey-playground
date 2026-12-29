// Reports. Any player can report another one from the leaderboard (roster.js), and it ends up in the owner's ban menu (banmenu.js).
// There is no server, so a report waits in the reporter's browser until they are in a room with the owner. Then it is locked with
// the public key of the owner's browser, which proves its player id (net.js, aim) first: other players only see that something was sent, not who it is about or why. The owner answers with a signed
// receipt, and only then is it thrown away. Nothing is recorded: besides the reason it holds a few numbers about the last minute.
import { TITLES, pack, unpack } from './staff.js';
import { cleanCode, cleanName } from './os.js';

export const WHY = [['HATE SPEECH', '#d02f2f'], ['HACKING', '#8a3fe0'], ['TOXICITY', '#e07a1c']], NAMED = ['hate speech', 'hacking', 'toxicity'];
export const FOUND = ['ran too fast', 'was flying', 'kept teleporting', 'sped up the game', 'ran a cheat script']; // what the anti-cheat found (KINDS in guard.js, in that order)
const KEPT = 100, EACH = 12, WAITING = 20, LONGEST = 1400, AGAIN = 10 * 60e3, SAME = 60 * 60e3; // reports the owner keeps, how many of them from one player, how many can wait here, how long a locked one may be, how soon you can report someone for the same thing again, and how long the same report is only counted
const ID = /^[\w-]{22}$/, OWN = /^[\w-]{12}$/, subtle = globalThis.crypto?.subtle, bytes = s => new TextEncoder().encode(s), CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const load = k => { try { const a = JSON.parse(localStorage.getItem(k)); return Array.isArray(a) ? a : []; } catch { return []; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* until the page closes */ } };
const whole = (n, most) => Number.isFinite(n) ? Math.min(most, Math.max(0, Math.round(n))) : 0;

// ---- the lock: a new key pair for every report, and together with the owner's key it makes the secret
async function secret(mine, theirs, eph, use) {
  const bits = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: theirs }, mine, 256)), all = new Uint8Array([...bits, ...bytes('monkey report'), ...eph]); return subtle.importKey('raw', await subtle.digest('SHA-256', all), 'AES-GCM', false, [use]);
}
async function lock(what, owner) {
  const pair = await subtle.generateKey(CURVE, true, ['deriveBits']), eph = new Uint8Array(await subtle.exportKey('raw', pair.publicKey)), iv = crypto.getRandomValues(new Uint8Array(12)), boss = await subtle.importKey('raw', unpack(owner), CURVE, false, []);
  return [eph, iv, await subtle.encrypt({ name: 'AES-GCM', iv }, await secret(pair.privateKey, boss, eph, 'encrypt'), bytes(JSON.stringify(what)))].map(pack).join('.');
}
async function unlock(text, key) {
  const [eph, iv, shut] = text.split('.').map(unpack); return JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv }, await secret(key, await subtle.importKey('raw', eph, CURVE, false, []), eph, 'decrypt'), shut)));
}

// onNew: the owner got one. onSent: the owner has yours
export function createReports({ bans, onNew, onSent }) {
  const S = { rev: 0 }, told = new Map(), busy = new Set(); // told: when you last reported someone for something
  let out = load('monkey-reports-out').map(clean).filter(Boolean).slice(-WAITING), aimed = '', shut = new Map() /* the waiting ones, locked for the owner who is here */, box = load('monkey-reports').map(clean).filter(Boolean), until = 0, receipt = null, got = [];
  const rank = () => box.sort((a, b) => b.star - a.star || b.at - a.at); rank(); // star: from a content creator. Those are above all others, and are the last to go when the list is full
  const saveOut = () => store('monkey-reports-out', out), save = () => { S.rev++; store('monkey-reports', box); };
  function clean(r) { // a report is something another browser wrote, so every part of it is checked
    if (!r || typeof r !== 'object' || !OWN.test(r.id) || !WHY[r.why]) return null; const now = Date.now(), f = Array.isArray(r.f) ? r.f : [];
    return { id: r.id, at: Number.isFinite(r.at) ? Math.min(now, Math.max(0, r.at)) : now, why: r.why, name: cleanName(r.name) || 'MONKEY', device: ID.test(r.device) ? r.device : '', room: cleanCode(r.room), by: cleanName(r.by) || 'MONKEY', from: ID.test(r.from) ? r.from : '', f: [whole(f[0], 60), whole(f[1], 99), Object.hasOwn(TITLES, f[2] ?? '') ? f[2] : '', whole(f[3], 9)], n: whole(r.n, 999) || 1, star: r.star === true, seen: r.seen === true };
  }

  // ---- the last minute of everyone in the room, one second at a time: whether they talked, and how fast they moved. Only numbers
  const past = new Map(); let sec = 0;
  function watch(dt, others, level) {
    for (const [id, o] of others) { let q = past.get(id); if (!q) past.set(id, q = { talk: [], pace: [], loud: false, x: NaN, z: NaN }); if (level(id) > .12) q.loud = true; }
    if ((sec += dt) < 1) return; const t = sec; sec = 0; for (const id of past.keys()) if (!others.has(id)) past.delete(id);
    for (const [id, o] of others) { const q = past.get(id), p = !o.hidden && o.monkey?.root.position, d = p ? Math.hypot(p.x - q.x, p.z - q.z) / t : 0; q.talk.push(q.loud ? 1 : 0); q.pace.push(d < 40 ? d : 0); /* further than that is a door to another level */ q.loud = false; q.x = p ? p.x : NaN; q.z = p ? p.z : NaN; for (const a of [q.talk, q.pace]) if (a.length > 60) a.shift(); }
  }
  const facts = (id, title = '') => { const q = past.get(id); return [q ? q.talk.reduce((a, b) => a + b, 0) : 0, q ? Math.round(Math.max(0, ...q.pace)) : 0, title]; };
  const say = r => [r.f[3] ? `ANTI-CHEAT: ${FOUND[r.f[3] - 1] ?? 'cheating'}` : '', r.f[0] ? `Talked ${r.f[0]}s of the last minute` : 'Did not talk in the last minute', `Top speed ${r.f[1]} m/s (sprinting is 5)`, r.f[2] ? `Wore the ${TITLES[r.f[2]][0]} tag` : ''].filter(Boolean).join(' · '); // what the owner reads

  async function close(r) { const owner = aimed; try { const x = await lock({ ...r, n: 1, seen: false }, owner); if (owner === aimed && x.length <= LONGEST) shut.set(r.id, x); } catch { /* it waits for the next time */ } }
  function aim(owner) { if (owner === aimed) return; aimed = owner; shut.clear(); Promise.all(out.map(close)).then(wake); } // the public key of an owner in the room

  // ---- sending. Returns 'sent' when the owner reports someone, 'saved', 'again' or ''
  async function send({ why, name, device, room, by, f, star }) {
    const key = [device || name, why].join(), now = Date.now(); if (!WHY[why] || busy.has(key)) return ''; if (now - (told.get(key) ?? -1e12) < AGAIN) return 'again'; busy.add(key);
    try {
      await bans.ready; const r = clean({ id: pack(crypto.getRandomValues(new Uint8Array(9))), at: now, why, name, device, room, by, f, star }); if (!r) return '';
      if (bans.isOwner()) { file({ ...r, from: bans.S.id }); told.set(key, now); return 'sent'; }
      if (!subtle) return ''; out.push(r); if (aimed) await close(r); while (out.length > WAITING) out.shift(); saveOut(); told.set(key, now); wake(); return 'saved';
    } catch { return ''; } finally { busy.delete(key); }
  }
  // What goes along with your pose: one report at a time, for a while after somebody came or you wrote one, and now and then in between
  const wake = () => { until = performance.now() + 25000 + out.length * 3000; }, share = () => { if (!aimed || !out.length) return null; const t = performance.now(); return t < until || t % 180000 < 25000 ? shut.get(out[Math.floor(t / 3000) % out.length].id) ?? null : null; };
  async function heard(order) { // a receipt. Only the owner can sign one
    const m = await bans.read(order); if (m?.k !== 'got' || !Array.isArray(m.ids)) return; const n = out.length; out = out.filter(q => !m.ids.includes(q.id)); if (out.length === n) return; saveOut(); onSent?.(n - out.length);
  }

  // ---- the owner's side
  function file(r) {
    if (!r || box.some(q => q.id === r.id)) return false; const old = box.find(q => q.from === r.from && q.why === r.why && (q.device || q.name) === (r.device || r.name) && Math.abs(r.at - q.at) < SAME);
    if (old) { Object.assign(old, { id: r.id, at: Math.max(old.at, r.at), f: r.f, n: old.n + 1, star: old.star || r.star }); rank(); save(); return true; } // the same again: counted, not listed twice
    if (box.filter(q => q.from === r.from).length >= EACH) return false; // nobody can fill the list by themselves
    box.unshift(r); rank(); box.length = Math.min(box.length, KEPT); save(); onNew?.(r); return true;
  }
  async function take(text, from) { // from: the id that the sender has proved to be theirs
    const key = bans.open; if (!key || typeof text !== 'string' || text.length > LONGEST) return; let r; try { r = clean({ ...await unlock(text, key), from, n: 1, seen: false }); } catch { return; } if (!r) return;
    file(r); got = [...got.filter(id => id !== r.id), r.id].slice(-WAITING); const signed = await bans.write({ k: 'got', ids: got }); if (signed) receipt = { signed, until: performance.now() + 12000 };
  }
  const done = id => { const n = box.length; box = box.filter(r => r.id !== id); if (box.length !== n) save(); }, seen = () => { if (box.some(r => !r.seen)) { for (const r of box) r.seen = true; save(); } };
  return { S, aim, send, share, heard, take, done, seen, wake, watch, facts, say, get list() { return bans.isOwner() ? box : []; }, get fresh() { return bans.isOwner() ? box.filter(r => !r.seen).length : 0; }, get waiting() { return out.length; }, receipt: () => receipt && receipt.until > performance.now() ? receipt.signed : null };
}
export const ago = (at, now = Date.now()) => { const m = Math.floor((now - at) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + (m < 2880 ? ' day ago' : ' days ago'); };
