// Your coins, what you own and what you wear. It is all kept in this browser, because the game has no accounts and no server.
// So another browser starts from nothing, and someone who knows how can change their own numbers. Never let coins stand for real money.
// What it does stop: typing numbers into the browser's storage, setting the clock forward for more daily coins, taking a prize twice, and any trick that pays without end (CAP)
import { ITEMS, slotOf, seen, piecesOf } from './cosmetics.js';
import { clock } from './clock.js';
import { COST, TREE, cleanTech } from './tech-plan.js';

// CAP: the most coins from playing (earn) in one day, far more than anybody gets in a long day of play. A trick that pays again and again ends there. HOLD: the most a pot can hold (night.js)
export const DAILY = 100, GIFT = 1000, MOST = 9999999, CAP = 20000, HOLD = 2200;
const ONE = 'monkey-wallet-made', KEY = 'monkey-bank', SAFE = 'monkey-bank-safe', PURSE = 'monkey-purse' /* version 120, before the tech tree */, WAS = 'monkey-shop' /* before version 120. Both stay as they were, because a page that is still on an older version would spoil a new kind of wallet */, OLD = [20000, 100000]; // the most coins that are believed from a wallet without a seal, and from one with the seal of before version 120
const fresh = () => ({ coins: 0, day: '', owned: [], gone: [], wear: {}, paid: {}, got: ['', 0], pot: 0, tech: cleanTech() }), known = id => typeof id === 'string' && Object.hasOwn(ITEMS, id);
const DAY = /^\d{4}-\d\d-\d\d$/;
const withPieces = ids => [...new Set(ids.flatMap(id => ITEMS[id].pack ? [id, ...ITEMS[id].pack] : [id]))]; // who owns a bundle owns what is in it
function clean(o) {
  const s = fresh(); if (!o || typeof o !== 'object') return s; if (Number.isFinite(o.coins)) s.coins = Math.min(MOST, Math.max(0, Math.floor(o.coins))); if (DAY.test(o.day)) s.day = o.day; if (o.paid && typeof o.paid === 'object') for (const [k, d] of Object.entries(o.paid).slice(0, 60)) if (DAY.test(d)) s.paid[k] = d;
  if (Array.isArray(o.got) && DAY.test(o.got[0]) && Number.isFinite(o.got[1])) s.got = [o.got[0], Math.max(0, o.got[1])]; if (Number.isInteger(o.pot) && o.pot > 0) s.pot = Math.min(HOLD, o.pot); s.tech = cleanTech(o.tech);
  if (Array.isArray(o.owned)) s.owned = [...new Set(o.owned.filter(known))]; s.owned = withPieces(s.owned); if (Array.isArray(o.gone)) s.gone = [...new Set(o.gone.filter(known))]; for (const id of Object.values(o.wear ?? {})) if (known(id) && !ITEMS[id].pack && s.owned.includes(id)) s.wear[slotOf(id)] = id; return s;
}
// A seal over the numbers, so that somebody who only types a bigger one into the browser's storage gets the old one back. It does not stop
// someone who reads this file. It has something of this browser in it (salt), so that a wallet copied from somebody else does not work. OLD: seals from before version 120 did not, and before version 112 there were none.
export const stamp = t => { let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c ^ a >>> 7, 0x85ebca6b); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }, older = o => stamp("st monk's coins" + JSON.stringify([o.coins, o.day, o.owned, o.gone, o.wear]));
const salt = () => { try { return JSON.parse(localStorage.getItem('monkey-device')).k ?? ''; } catch { return ''; } }, seal = (o, ...more) => stamp("st monk's purse" + salt() + JSON.stringify([o.coins, o.day, o.owned, o.gone, o.wear, o.paid, o.got, o.pot, ...more]));
const parse = k => { const t = localStorage.getItem(k), o = t && JSON.parse(t); return o && typeof o === 'object' ? o : null; }, whole = o => !!o?.z && o.z === seal(o, o.tech ?? null);
export const cleanWear = a => { const w = {}; if (Array.isArray(a)) for (const id of a.slice(0, 20)) if (known(id) && !ITEMS[id].pack) w[slotOf(id)] = id; return seen(Object.values(w)); }; // what another player says they wear

export function createWallet({ onChange, onFixed = () => {}, today = () => clock.today, boost = () => 1 }) { // today: see clock.js. boost: how many times as many coins you get, on top of what the tech tree gives
  let S = fresh(), kept = true; 
  const write = () => { const t = JSON.stringify({ ...S, z: seal(S, S.tech) }); localStorage.setItem(KEY, t); localStorage.setItem(SAFE, t); };
  const read = () => { try {
    const o = parse(KEY); if (whole(o)) return clean(o); if (!o && !localStorage.getItem(SAFE)) { if (localStorage.getItem(PURSE)) { const sealed = k => { try { const o = parse(k); return o?.z && o.tech === undefined && o.z === seal(o) ? o : null; } catch { return null; } }, w = sealed(PURSE) ?? sealed(PURSE + '-safe'); S = clean(w); write(); if (!w) onFixed(); return S; } const right = o => o && (o.z === undefined || o.z === older(o)) ? o : null, w = right(parse(WAS)) ?? right(parse(WAS + '-safe')); if (!w) return clean(null); S = clean(w); S.paid = {}; S.pot = 0; S.got = ['', 0]; S.coins = Math.min(S.coins, OLD[w.z === undefined ? 0 : 1]); write(); return S; } /* from an older version, once */
    let safe = null; try { safe = parse(SAFE); } catch { /* broken too */ } const good = whole(safe) ? clean(safe) : null;
    S = good ?? fresh(); write(); if (o) onFixed(); return S;
  } catch { return null; } };
  if (globalThis[ONE]) { globalThis.cheats?.giveCoins?.(); throw new Error('One wallet is enough'); } Object.defineProperty(globalThis, ONE, { value: true }); // the game makes one. A second one is a script that wants to write coins (gate.js)
  const load = () => { if (kept) S = read() ?? S; }; load();
  // Every change starts from what is stored, so that two open tabs do not undo each other.
  function change(f) { load(); const ok = f(S); if (ok === false) return false; try { write(); } catch { kept = false; /* private window: until the page closes */ } onChange(); return true; }
  const far = (a, b) => Date.parse(a) - Date.parse(b) > 2 * 864e5, more = n => Math.floor(n * Math.min(1.1, Math.max(1, boost() || 1))) + (n > 0 ? Math.ceil(n * TREE.coins.step * S.tech.coins - 1e-6) : 0) /* the coin boost gives at least one more, so that small rewards count too */; // far: from a time when the computer's own clock counted, and was wrong
  function first(name, n) { // the day only ever goes forward, or someone could go back and forth between two time zones
    const d = today(); if (!d) return 0; let got = 0; try { if (name && localStorage.getItem('monkey-' + name) === new Date().toDateString()) return 0; } catch { /* how versions before 120 remembered it */ }
    change(s => { const was = name ? s.paid[name] ?? '' : s.day; if (was >= d && !far(was, d)) return false; if (name) s.paid[name] = d; else s.day = d; if (was > d) return; got = n ? Math.min(more(n), MOST - s.coins) : 1; if (n) s.coins += got; }); return got;
  }
  function pay(s, n) { const d = today() || s.got[0]; if (!(n > 0)) return 0; if (d && (s.got[0] < d || far(s.got[0], d))) s.got = [d, 0]; const got = Math.max(0, Math.min(more(n), more(CAP) - s.got[1], MOST - s.coins)); s.got = [s.got[0], s.got[1] + got]; s.coins += got; return got; }
  addEventListener('storage', e => { if (e.key === KEY) { load(); onChange(); } });
  return {
    get coins() { return S.coins; }, get wear() { return Object.values(S.wear); }, owns: id => S.owned.includes(id), wears: id => piecesOf(id).every(k => S.wear[slotOf(k)] === k), get ride() { return S.wear.ride ?? ''; } /* the tractor you have on */, get count() { return S.owned.length; },
    // Coins for the first visit of each day. Returns how many you got.
    daily() { return first('', DAILY); },
    // A prize that pays once a day. Returns how many coins you got: 0 when you had it today
    prize: (name, n) => first(name, n), first: name => first(name, 0) > 0, // first: only whether it is the first time today
    // Coins from playing, up to CAP a day. Returns how many you got
    earn(n) { let got = 0; change(s => { got = pay(s, n); return got > 0; }); return got; },
    hold(n) { change(s => { const p = Math.min(HOLD, Math.max(0, Math.floor(n) || 0)); if (p === s.pot) return false; s.pot = p; }); }, // coins that you may still lose (night.js)
    release() { let got = 0; change(s => { if (!s.pot) return false; got = pay(s, s.pot); s.pot = 0; }); return got; }, // the game was closed with coins in the pot
    gift(n) { return change(s => { s.coins = Math.min(MOST, s.coins + n); }); }, // only for the owner's and admins' own button (shop.js)
    spend(n) { return change(s => { if (!(n > 0) || s.coins < n) return false; s.coins -= Math.floor(n); }); }, // false: not enough
    get tech() { return S.tech; }, upgrade(k) { return change(s => { const p = Object.hasOwn(s.tech, k) && COST[s.tech[k]]; if (!p || s.coins < p) return false; s.coins -= p; s.tech[k]++; }); }, // the next level of a branch of the tech tree (tech-plan.js)
    buy(id) { const p = ITEMS[id]?.price; return change(s => { if (!p || s.owned.includes(id) || s.coins < p) return false; s.coins -= p; s.owned = withPieces([...s.owned, id]); }); }, // the bundles for real money have no coin price, so they cannot be bought
    give(id) { return change(s => { if (!known(id) || s.owned.includes(id)) return false; s.owned = withPieces([...s.owned, id]); s.gone = s.gone.filter(k => k !== id && !piecesOf(id).includes(k)); }); }, // a present from the owner. false: you had it already
    take(id, back = false) { return change(s => { if (!s.owned.includes(id)) return false; const all = [id, ...piecesOf(id), ITEMS[id].of]; s.owned = s.owned.filter(k => !all.includes(k)); if (!back) s.gone = [...new Set([...s.gone, id])]; for (const k of all) if (k && s.wear[slotOf(k)] === k) delete s.wear[slotOf(k)]; }); }, // the owner took it. A title does not bring it back, unless back is set
    wipe() { return change(s => { s.gone = Object.keys(ITEMS); s.owned = []; s.wear = {}; }); }, // the owner took everything. Coins stay
    grant(all) { const ids = all.filter(id => !S.gone.includes(id)); if (ids.every(id => S.owned.includes(id))) return false; return change(s => { s.owned = [...new Set([...s.owned, ...ids])]; }); }, // what comes with a title
    all() { return change(s => { s.owned = Object.keys(ITEMS); }); },
    toggle(id) { return change(s => { if (!s.owned.includes(id)) return false; const all = piecesOf(id), off = all.every(k => s.wear[slotOf(k)] === k); for (const k of all) if (off) delete s.wear[slotOf(k)]; else if (s.owned.includes(k)) s.wear[slotOf(k)] = k; }); },
    bare() { return change(s => { s.wear = {}; }); },
  };
}
