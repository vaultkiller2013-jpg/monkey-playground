// Titles. There are no codes. Every browser has its own player id (bans.js), and that id is all that counts: the ones in OWNERS are the owner's,
// and the owner picks the admins and beta testers in the owner menu, which puts their ids on the owner's signed list.
// Owners and admins may also use the vent. Beta testers may use the abilities and be two of the monsters, once they equip their menu in the coin shop.
// An id is not a secret. Nobody can use someone else's, because each one has to be proved with a key that never leaves its browser.

// The player ids of the owner's own devices. Only orders signed on one of these count, anywhere. Your id is on the leaderboard page and in the owner menu.
// Clearing a browser's data makes a new id: then put the new one here, take the old one out, and publish.
export const OWNERS = [
  'Hn9wrQp0qJUSM7J_z5D7RV', // computer
];
export const TITLES = { owner: ['OWNER', '#ffd21f'], admin: ['ADMIN', '#ff8a5c'], tester: ['BETA TEST', '#7fd4ff'] }, VENT_OPENS = ['owner', 'admin']; // best first
const TAG = 'monkey-tag', MENU = 'monkey-menu', BARRED = 'monkey-barred';

// ---- keys and signatures, written as base64url text
export const pack = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unpack = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const SIGN = { name: 'ECDSA', namedCurve: 'P-256' }, HASH = { name: 'ECDSA', hash: 'SHA-256' };

export function createStaff({ onChange }) {
  const RANKS = Object.keys(TITLES), S = { rank: '', tag: '', in: false, menu: false }; try { localStorage.removeItem('monkey-staff'); } catch { /* private window. This was the code of the time when there were codes */ }
  // real: the title of this player id. barred: the owner took this player's perms (bans.js), so the title does not count until they are given back.
  let real = '', barred = false; try { barred = localStorage.getItem(BARRED) === '1'; } catch { /* private window */ }
  function rule() { S.rank = barred && real !== 'owner' ? '' : real; S.in = VENT_OPENS.includes(S.rank); if (!may(S.tag)) S.tag = ''; }
  // The tag you wear above your name: your own title, any below it, or '' for none.
  const may = tag => tag === '' || !!S.rank && RANKS.indexOf(tag) >= RANKS.indexOf(S.rank);
  return {
    S, may, get barred() { return barred && real !== 'owner'; },
    bar(on) { if (on === barred) return false; const had = S.rank; barred = on; try { if (on) localStorage.setItem(BARRED, '1'); else localStorage.removeItem(BARRED); } catch { /* until the page closes */ } rule(); if (!on && S.rank && !had) { S.tag = S.rank; try { const tag = localStorage.getItem(TAG); if (tag !== null && may(tag)) S.tag = tag; } catch { /* private window */ } } onChange(); return had !== S.rank; }, // true when your title changed
    // The title that this player id has, or ''. Called by the game when it knows the id or the owner's list changed. True when it changed
    assign(rank) { if (real === rank || rank && !TITLES[rank]) return false; const had = S.rank; real = rank; rule(); S.tag = S.rank; try { const tag = localStorage.getItem(TAG); if (tag !== null && may(tag)) S.tag = tag; S.menu = localStorage.getItem(MENU) === '1'; } catch { /* private window */ } onChange(); return had !== S.rank; },
    get tester() { return S.rank === 'tester'; }, get able() { return S.in || S.rank === 'tester' && S.menu; }, // able: may use the abilities and the menu they are in
    equip(on = !S.menu) { if (S.rank !== 'tester') return false; S.menu = on; try { localStorage.setItem(MENU, on ? '1' : ''); } catch { /* until the page closes */ } onChange(); return true; },
    wear(tag) { if (!S.rank || !may(tag)) return false; S.tag = tag; try { localStorage.setItem(TAG, tag); } catch { /* until the page closes */ } onChange(); return true; },
  };
}
