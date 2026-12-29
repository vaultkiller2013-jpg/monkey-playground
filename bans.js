// Kicks, bans and gifts, for the owner only. Every order is signed with the key of the browser it was written in, and every copy of the
// game checks that this browser is one of the owner's (OWNERS in staff.js), so another player cannot fake one.
// Each browser gets its own key pair the first time it plays. Its id is a fingerprint of that key, and it proves the id is
// its own by signing, so nobody can borrow someone else's id. A ban is an id on the owner's signed list, which every
// player who meets it keeps and passes on (net.js), so it still holds when the owner is away. The same signed list says when a
// ban ends, whose perms (their title and all that comes with it) are gone, and whose items were all taken away, and when.
// None of this can stop a banned player from clearing the browser's data, using another device, or rewriting the game.
import { OWNERS, SIGN, HASH, pack, unpack } from './staff.js';
import { cleanName } from './os.js';

const GUARD = {}, MOST = 400, FEW = 100, MET = 100, DAY = 864e5, ID = /^[\w-]{22}$/, bytes = s => new TextEncoder().encode(s), subtle = globalThis.crypto?.subtle; // subtle is missing on pages without https
const idOf = async key => pack(await subtle.digest('SHA-256', unpack(key))).slice(0, 22), publicKey = raw => subtle.importKey('raw', unpack(raw), SIGN, false, ['verify']);
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* until the page closes */ } };

// How long the owner can ban someone for, in days. 0 is for good.
export const LENGTHS = [1, 2, 3, 4, 5, 6, 7, 14, 30, 0], lasting = d => d ? `${d} day${d > 1 ? 's' : ''}` : 'permanent';
const times = o => new Map(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, n]) => ID.test(k) && Number.isFinite(n))), ids = a => new Set(Array.isArray(a) ? a.filter(k => typeof k === 'string') : []);

// onList: a newer list has arrived, or the game has started
export function createBans({ onList }) {
  const S = { id: '', at: 0, list: new Set(), until: new Map(), no: new Set(), wipe: new Map(), order: null, guard: true, free: new Map(), ranks: new Map(), met: new Map(Array.isArray(load('monkey-met')) ? load('monkey-met') : []) }; // free: who was let back in, and when, list: the banned ids, until: when a ban ends, for those that do, no: whose perms are gone, wipe: whose items were taken, and when, ranks: who is an admin or beta tester, guard: whether the anti-cheat (guard.js) is on, at: when it was signed, order: the signed list itself. met: the owner's own notes, id to { name, at }
  let mine = null, open = null, key = '', hands = Promise.resolve(); const isOwner = () => OWNERS.includes(S.id);

  // ---- this browser's own id
  const ready = (async () => {
    if (!subtle) return; const old = load('monkey-device');
    try { mine = await subtle.importKey('pkcs8', unpack(old.p), SIGN, false, ['sign']); key = old.k; }
    catch { const pair = await subtle.generateKey(SIGN, true, ['sign', 'verify']); mine = pair.privateKey; key = pack(await subtle.exportKey('raw', pair.publicKey)); store('monkey-device', { p: pack(await subtle.exportKey('pkcs8', mine)), k: key }); }
    S.id = await idOf(key); if (isOwner()) { open = await subtle.importKey('pkcs8', unpack(load('monkey-device').p), { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']).catch(() => null); /* for reading reports (reports.js) */ navigator.storage?.persist?.().catch(() => {}); /* asks the browser not to clean the key up */ }
    const saved = load('monkey-bans'); if (!saved || !await accept(saved)) onList?.();
  })().catch(() => {});
  // The time that everyone agrees on: a proof says when it was made, and some computers have a wrong clock. The page's own server says how far off this one is
  let off = 0; globalThis.fetch?.('manifest.webmanifest', { method: 'HEAD', cache: 'no-store' }).then(r => { const t = Date.parse(r.headers.get('date')); if (t && Math.abs(t - Date.now()) > 5000) off = t - Date.now(); }).catch(() => {}); const time = () => Math.round(Date.now() + off);
  const prove = async what => { await ready; return mine ? { k: key, s: pack(await subtle.sign(HASH, mine, bytes(what))) } : null; };
  // Whose id this is, or '' if they cannot prove it.
  async function whose(proof, what) { try { return await subtle.verify(HASH, await publicKey(proof.k), unpack(proof.s), bytes(what)) ? await idOf(proof.k) : ''; } catch { return ''; } }

  // ---- the owner's orders: { o: what it says, s: the signature }
  // A signature is the public key of the browser it was written in, and its signature. Orders from before version 116 have another part in front, which no longer counts for anything
  async function read(order) { try { const [k, s] = order.s.split('.').slice(-2); return !OWNERS.includes(await whose({ k, s }, 'owner' + order.o)) ? null : JSON.parse(order.o); } catch { return null; } }
  async function write(what) { const o = JSON.stringify(what); await ready; if (!isOwner()) return null; const d = await prove('owner' + o); return d && { o, s: d.k + '.' + d.s }; }
  async function accept(order) { // only a newer list than the one we have counts, so an old one cannot be played back
    const m = await read(order); if (m?.k !== 'bans' || !(m.at > S.at) || !Array.isArray(m.list)) return false; S.at = m.at; S.list = ids(m.list); S.until = times(m.until); S.no = ids(m.no); S.wipe = times(m.wipe); S.free = times(m.free); S.guard = m.guard !== 0; S.ranks = new Map(Object.entries(m.ranks && typeof m.ranks === 'object' ? m.ranks : {}).filter(([k, r]) => ID.test(k) && ['admin', 'tester'].includes(r))); S.order = { o: order.o, s: order.s }; store('monkey-bans', S.order); onList?.(); return true;
  }
  const take = order => ready.then(() => accept(order));
  const ends = id => S.until.get(id) ?? Infinity, banned = id => S.list.has(id) && !OWNERS.includes(id) && Date.now() < ends(id);
  // Change the list and sign it again. One change at a time. Bans that are over are left out.
  const change = (id, f) => hands = hands.then(async () => {
    await ready; if (id !== GUARD && (!ID.test(id) || OWNERS.includes(id))) return false; const n = { guard: S.guard, free: new Map(S.free), ranks: new Map(S.ranks), list: new Set([...S.list].filter(banned)), until: new Map(S.until), no: new Set(S.no), wipe: new Map(S.wipe) }; f(n);
    for (const [k, most] of [['list', MOST], ['no', FEW], ['wipe', FEW], ['ranks', FEW], ['free', FEW]]) while (n[k].size > most) n[k].delete(n[k].keys().next().value); for (const k of n.until.keys()) if (!n.list.has(k)) n.until.delete(k);
    const order = await write({ k: 'bans', at: Math.max(Date.now(), S.at + 1), list: [...n.list], until: Object.fromEntries(n.until), no: [...n.no], wipe: Object.fromEntries(n.wipe), ...(n.free.size ? { free: Object.fromEntries(n.free) } : {}), ...(n.ranks.size ? { ranks: Object.fromEntries(n.ranks) } : {}), ...(n.guard ? {} : { guard: 0 }) }); return !!order && accept(order);
  }).catch(() => false);
  // Put someone on the list, for some days or for good (0), or take them off.
  const ban = (id, yes = true, days = 0) => change(id, n => { n.list.delete(id); n.until.delete(id); n.free.delete(id); if (!yes) { n.free.set(id, Math.max(time(), S.at + 1)); return; } n.list.add(id); if (days) n.until.set(id, Date.now() + days * DAY); });
  const expel = id => change(id, n => { n.list.delete(id); n.list.add(id); n.until.delete(id); n.free.delete(id); n.ranks.delete(id); n.no.delete(id); n.no.add(id); }); // for good, with their perms: what the anti-cheat does (net.js)
  const bar = (id, yes = true) => change(id, n => { n.no.delete(id); n.ranks.delete(id); if (yes) n.no.add(id); }), grant = (id, rank) => change(id, n => { n.no.delete(id); n.ranks.delete(id); if (rank) n.ranks.set(id, rank); }) /* makes someone an admin or a beta tester */, wipe = id => change(id, n => { n.wipe.delete(id); n.wipe.set(id, Math.max(Date.now(), (S.wipe.get(id) ?? 0) + 1)); });
  const watchful = on => change(GUARD, n => { n.guard = on; }); // the anti-cheat, on or off for everyone who has the list
  function meet(id, name) { // the owner's device notes who it met, to find them in the menu later
    if (!isOwner() || !id || id === S.id) return; S.met.delete(id); S.met.set(id, { name: cleanName(name) || 'MONKEY', at: Date.now() }); for (const k of S.met.keys()) { if (S.met.size <= MET) break; if (!banned(k) && !S.no.has(k) && !S.ranks.has(k)) S.met.delete(k); } store('monkey-met', [...S.met]);
  }
  const nonce = () => pack(crypto.getRandomValues(new Uint8Array(9)));
  return { S, ready, get open() { return open; }, time, nonce, prove, whose, read, write, take, ban, expel, bar, grant, wipe, watchful, meet, isOwner, banned, ends, barred: id => S.no.has(id), get out() { return !!S.id && banned(S.id) && !isOwner(); } };
}
