// Your coins, what you own and what you wear. It is all kept in this browser, because the game has no accounts and no server.
// So another browser starts from nothing, and someone who knows how can change their own numbers. Never let coins stand for real money.
import { ITEMS, slotOf, seen } from './cosmetics.js';

export const DAILY = 100, GIFT = 1000, MOST = 9999999;
const KEY = 'monkey-shop', SAFE = 'monkey-shop-safe', LEAP = 5000, today = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const fresh = () => ({ coins: 0, day: '', owned: [], gone: [], wear: {} }), known = id => typeof id === 'string' && Object.hasOwn(ITEMS, id);
function clean(o) {
  const s = fresh(); if (!o || typeof o !== 'object') return s; if (Number.isFinite(o.coins)) s.coins = Math.min(MOST, Math.max(0, Math.floor(o.coins))); if (/^\d{4}-\d\d-\d\d$/.test(o.day)) s.day = o.day;
  if (Array.isArray(o.owned)) s.owned = [...new Set(o.owned.filter(known))]; if (Array.isArray(o.gone)) s.gone = [...new Set(o.gone.filter(known))]; for (const id of Object.values(o.wear ?? {})) if (known(id) && s.owned.includes(id)) s.wear[slotOf(id)] = id; return s;
}
// A seal over the numbers, so that somebody who only types a bigger one into the browser's storage gets the old one back. It does not stop
// someone who reads this file. LEAP: how many more coins than in the last sealed copy are believed when there is no seal, which is how versions before this one wrote it.
export const stamp = t => { let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c ^ a >>> 7, 0x85ebca6b); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }, seal = o => stamp("st monk's coins" + JSON.stringify([o.coins, o.day, o.owned, o.gone, o.wear]));
const parse = k => { const t = localStorage.getItem(k), o = t && JSON.parse(t); return o && typeof o === 'object' ? o : null; }, whole = o => !!o?.z && o.z === seal(o);
export const cleanWear = a => { const w = {}; if (Array.isArray(a)) for (const id of a.slice(0, 12)) if (known(id)) w[slotOf(id)] = id; return seen(Object.values(w)); }; // what another player says they wear

export function createWallet({ onChange, onFixed = () => {}, now = () => new Date() }) {
  let S = fresh(), kept = true; 
  const write = () => { const t = JSON.stringify({ ...S, z: seal(S) }); localStorage.setItem(KEY, t); localStorage.setItem(SAFE, t); };
  const read = () => { try {
    const o = parse(KEY); if (!o || whole(o)) return clean(o); let safe = null; try { safe = parse(SAFE); } catch { /* broken too */ } const good = whole(safe) ? clean(safe) : null;
    if (o.z === undefined) { const s = clean(o); if (!good || s.coins <= good.coins + LEAP) return s; s.coins = good.coins; S = s; write(); onFixed(); return s; }
    S = good ?? { ...clean(o), coins: 0 }; write(); onFixed(); return S;
  } catch { return null; } };
  const load = () => { if (kept) S = read() ?? S; }; load();
  // Every change starts from what is stored, so that two open tabs do not undo each other.
  function change(f) { load(); const ok = f(S); if (ok === false) return false; try { write(); } catch { kept = false; /* private window: until the page closes */ } onChange(); return true; }
  addEventListener('storage', e => { if (e.key === KEY) { load(); onChange(); } });
  return {
    get coins() { return S.coins; }, get wear() { return Object.values(S.wear); }, owns: id => S.owned.includes(id), wears: id => S.wear[slotOf(id)] === id, get ride() { return S.wear.ride ?? ''; } /* the tractor you have on */, get count() { return S.owned.length; },
    // Coins for the first visit of each day. Returns how many you got.
    daily() { const d = today(now()); if (S.day === d) return 0; let got = 0; change(s => { if (s.day === d) return false; if (s.day < d) { got = Math.min(DAILY, MOST - s.coins); s.coins += got; } s.day = d; }); return got; }, // a day in the future means the clock was wrong: no coins, but tomorrow counts again
    add(n) { return change(s => { s.coins = Math.min(MOST, s.coins + n); }); },
    buy(id) { const p = ITEMS[id]?.price; return change(s => { if (!p || s.owned.includes(id) || s.coins < p) return false; s.coins -= p; s.owned.push(id); }); }, // bundles have no coin price, so they cannot be bought
    give(id) { return change(s => { if (!known(id) || s.owned.includes(id)) return false; s.owned.push(id); s.gone = s.gone.filter(k => k !== id); }); }, // a present from the owner. false: you had it already
    take(id, back = false) { return change(s => { if (!s.owned.includes(id)) return false; s.owned = s.owned.filter(k => k !== id); if (!back) s.gone = [...new Set([...s.gone, id])]; if (s.wear[slotOf(id)] === id) delete s.wear[slotOf(id)]; }); }, // the owner took it. A title does not bring it back, unless back is set
    wipe() { return change(s => { s.gone = Object.keys(ITEMS); s.owned = []; s.wear = {}; }); }, // the owner took everything. Coins stay
    grant(all) { const ids = all.filter(id => !S.gone.includes(id)); if (ids.every(id => S.owned.includes(id))) return false; return change(s => { s.owned = [...new Set([...s.owned, ...ids])]; }); }, // what comes with a title
    all() { return change(s => { s.owned = Object.keys(ITEMS); }); },
    toggle(id) { return change(s => { if (!s.owned.includes(id)) return false; const k = slotOf(id); if (s.wear[k] === id) delete s.wear[k]; else s.wear[k] = id; }); },
    bare() { return change(s => { s.wear = {}; }); },
  };
}
