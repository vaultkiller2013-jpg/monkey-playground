// Kicks, bans and gifts, for the owner only. Every order is signed with a key that only opens with the owner's passcode (staff.js),
// and every copy of the game checks the signature, so another player cannot fake one.
// Each browser gets its own key pair the first time it plays. Its id is a fingerprint of that key, and it proves the id is
// its own by signing, so nobody can borrow someone else's id. A ban is an id on the owner's signed list, which every
// player who meets it keeps and passes on (net.js), so it still holds when the owner is away. The same signed list says when a
// ban ends, whose perms (their title and all that comes with it) are gone, and whose items were all taken away, and when.
// None of this can stop a banned player from clearing the browser's data, using another device, or rewriting the game.
import { SEAL, SIGN, HASH, pack, unpack } from './staff.js';
import { cleanName } from './os.js';

const GUARD = {}, MOST = 400, FEW = 100, MET = 100, DAY = 864e5, ID = /^[\w-]{22}$/, bytes = s => new TextEncoder().encode(s), subtle = globalThis.crypto?.subtle; // subtle is missing on pages without https
const idOf = async key => pack(await subtle.digest('SHA-256', unpack(key))).slice(0, 22), publicKey = raw => subtle.importKey('raw', unpack(raw), SIGN, false, ['verify']);
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* until the page closes */ } };

// How long the owner can ban someone for, in days. 0 is for good.
export const LENGTHS = [1, 2, 3, 4, 5, 6, 7, 14, 30, 0], lasting = d => d ? `${d} day${d > 1 ? 's' : ''}` : 'permanent';
const times = o => new Map(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, n]) => ID.test(k) && Number.isFinite(n))), ids = a => new Set(Array.isArray(a) ? a.filter(k => typeof k === 'string') : []);

// onList: a newer list has arrived, or the game has started
export function createBans({ staff, onList }) {
  const S = { id: '', at: 0, list: new Set(), until: new Map(), no: new Set(), wipe: new Map(), order: null, guard: true, met: new Map(Array.isArray(load('monkey-met')) ? load('monkey-met') : []) }; // list: the banned ids, until: when a ban ends, for those that do, no: whose perms are gone, wipe: whose items were taken, and when, guard: whether the anti-cheat (guard.js) is on, at: when it was signed, order: the signed list itself. met: the owner's own notes, id to { name, at }
  let mine = null, boss = null, key = '', hands = Promise.resolve(); const isOwner = () => staff.S.rank === 'owner';

  // ---- this browser's own id
  const ready = (async () => {
    if (!subtle) return; boss = await publicKey(SEAL.sign); const old = load('monkey-device');
    try { mine = await subtle.importKey('pkcs8', unpack(old.p), SIGN, false, ['sign']); key = old.k; }
    catch { const pair = await subtle.generateKey(SIGN, true, ['sign', 'verify']); mine = pair.privateKey; key = pack(await subtle.exportKey('raw', pair.publicKey)); store('monkey-device', { p: pack(await subtle.exportKey('pkcs8', mine)), k: key }); }
    S.id = await idOf(key); const saved = load('monkey-bans'); if (!saved || !await accept(saved)) onList?.();
  })().catch(() => {});
  const prove = async what => { await ready; return mine ? { k: key, s: pack(await subtle.sign(HASH, mine, bytes(what))) } : null; };
  // Whose id this is, or '' if they cannot prove it.
  async function whose(proof, what) { try { return await subtle.verify(HASH, await publicKey(proof.k), unpack(proof.s), bytes(what)) ? await idOf(proof.k) : ''; } catch { return ''; } }

  // ---- the owner's orders: { o: what it says, s: the signature }
  async function read(order) { try { return await subtle.verify(HASH, boss, unpack(order.s), bytes(order.o)) ? JSON.parse(order.o) : null; } catch { return null; } }
  async function write(what) { const o = JSON.stringify(what); return isOwner() && staff.keys ? { o, s: pack(await subtle.sign(HASH, staff.keys.sign, bytes(o))) } : null; }
  async function accept(order) { // only a newer list than the one we have counts, so an old one cannot be played back
    const m = await read(order); if (m?.k !== 'bans' || !(m.at > S.at) || !Array.isArray(m.list)) return false; S.at = m.at; S.list = ids(m.list); S.until = times(m.until); S.no = ids(m.no); S.wipe = times(m.wipe); S.guard = m.guard !== 0; S.order = { o: order.o, s: order.s }; store('monkey-bans', S.order); onList?.(); return true;
  }
  const take = order => ready.then(() => accept(order));
  const ends = id => S.until.get(id) ?? Infinity, banned = id => S.list.has(id) && Date.now() < ends(id);
  // Change the list and sign it again. One change at a time. Bans that are over are left out.
  const change = (id, f) => hands = hands.then(async () => {
    await ready; if (id !== GUARD && (!ID.test(id) || id === S.id)) return false; const n = { guard: S.guard, list: new Set([...S.list].filter(banned)), until: new Map(S.until), no: new Set(S.no), wipe: new Map(S.wipe) }; f(n);
    for (const [k, most] of [['list', MOST], ['no', FEW], ['wipe', FEW]]) while (n[k].size > most) n[k].delete(n[k].keys().next().value); for (const k of n.until.keys()) if (!n.list.has(k)) n.until.delete(k);
    const order = await write({ k: 'bans', at: Math.max(Date.now(), S.at + 1), list: [...n.list], until: Object.fromEntries(n.until), no: [...n.no], wipe: Object.fromEntries(n.wipe), ...(n.guard ? {} : { guard: 0 }) }); return !!order && accept(order);
  }).catch(() => false);
  // Put someone on the list, for some days or for good (0), or take them off.
  const ban = (id, yes = true, days = 0) => change(id, n => { n.list.delete(id); n.until.delete(id); if (!yes) return; n.list.add(id); if (days) n.until.set(id, Date.now() + days * DAY); });
  const bar = (id, yes = true) => change(id, n => { n.no.delete(id); if (yes) n.no.add(id); }), wipe = id => change(id, n => { n.wipe.delete(id); n.wipe.set(id, Math.max(Date.now(), (S.wipe.get(id) ?? 0) + 1)); });
  const watchful = on => change(GUARD, n => { n.guard = on; }); // the anti-cheat, on or off for everyone who has the list
  function meet(id, name) { // the owner's device notes who it met, to find them in the menu later
    if (!isOwner() || !id || id === S.id) return; S.met.delete(id); S.met.set(id, { name: cleanName(name) || 'MONKEY', at: Date.now() }); for (const k of S.met.keys()) { if (S.met.size <= MET) break; if (!banned(k) && !S.no.has(k)) S.met.delete(k); } store('monkey-met', [...S.met]);
  }
  const nonce = () => pack(crypto.getRandomValues(new Uint8Array(9)));
  return { S, ready, nonce, prove, whose, read, write, take, ban, bar, wipe, watchful, meet, isOwner, banned, ends, barred: id => S.no.has(id), get out() { return !!S.id && banned(S.id) && !isOwner(); } };
}
