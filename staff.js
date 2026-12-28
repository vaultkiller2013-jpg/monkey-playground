// Titles. The owner types a passcode on the page that opens with #owner behind the game's address, and this browser then remembers it for good. Admins and beta testers have no
// passcode: the owner picks them in the owner menu, and their player id is then on the owner's signed list (bans.js).
// Owners and admins may also use the vent. Beta testers may use the abilities and be two of the monsters, once they equip their menu in the coin shop. A title without a fingerprint cannot be had yet.
// The passcodes are not in here: this page is public, so it only holds fingerprints that cannot be turned back into them.
// To set or change one, run source/set-passcode.mjs. Everyone who used the old one then has to type the new one.
// This works in the game itself. It cannot stop someone who rewrites the game in their own browser.
const PRINTS = { owner: '904b609d98e38741ad1c33dd37623d8100bab1c83af929e0d3e925b2ba93419e', admin: '', tester: '' };
// The key pair behind kicks and bans. sign: the public half, for checking. box: the private half, locked with the owner's passcode.
export const SEAL = { sign: 'BPRhMsATLQqsd6wQAwBGzGg-h7E8c26MQOeV70EZYlUGNZLrkRaGjm06DUIURMOXcYMvhlOqZz-WT-qUWZV82Zs', box: 'Qh_UWJWn9b3QtnLX.CIj_zFa7LyJv4Rx42TI83knp9Kn9zl1JE9615FTyIRJtXN6seNAKU7M4IE6SUIb84MgOWKIKAt0XAdOccd2YRsxQO_mLsEmearyxXgJXiozcByEtqBVZMRURVp4jIF66wKYQBVMNxkw4kBoa3aIKMvt_hOC74udJx9_5X-ydLI-mQw3H9JN3rn6O6O0tI9_7j6jlyvP3gowXbg' };
// The player ids of the owner's own devices. When there are any in here, the passcode alone is not enough: an order also has to be signed by one of these. The owner menu shows your id
export const OWNERS = [];
export const TITLES = { owner: ['OWNER', '#ffd21f'], admin: ['ADMIN', '#ff8a5c'], tester: ['BETA TEST', '#7fd4ff'] }, VENT_OPENS = ['owner', 'admin']; // best first
export const SALT = 'monkey-playground staff', ROUNDS = 600000, LONG = 12;
export const cleanPass = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONG);
const KEY = 'monkey-staff', TAG = 'monkey-tag', MENU = 'monkey-menu', BARRED = 'monkey-barred', bytes = s => new TextEncoder().encode(s), hex = b => [...new Uint8Array(b)].map(n => n.toString(16).padStart(2, '0')).join('');
export const stretch = async pass => hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SALT), iterations: ROUNDS }, await crypto.subtle.importKey('raw', bytes(pass), 'PBKDF2', false, ['deriveBits']), 256)); // slow on purpose, so trying every passcode takes far too long
export const print = async key => hex(await crypto.subtle.digest('SHA-256', bytes(key)));

// ---- the owner's signing key. Keys and signatures are written as base64url text
export const pack = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unpack = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const SIGN = { name: 'ECDSA', namedCurve: 'P-256' }, HASH = { name: 'ECDSA', hash: 'SHA-256' };
const lock = async (key, use) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', bytes('lock' + key)), 'AES-GCM', false, [use]);
export async function makeSeal(key) { // a new key pair for a new owner passcode
  const pair = await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify']), iv = crypto.getRandomValues(new Uint8Array(12)), shut = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lock(key, 'encrypt'), await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  return { sign: pack(await crypto.subtle.exportKey('raw', pair.publicKey)), box: pack(iv) + '.' + pack(shut) };
}
export async function openSeal(key) {
  const [iv, shut] = SEAL.box.split('.').map(unpack); const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await lock(key, 'decrypt'), shut);
  return { sign: await crypto.subtle.importKey('pkcs8', raw, SIGN, false, ['sign']), open: await crypto.subtle.importKey('pkcs8', raw, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']).catch(() => null) }; // open: for reading reports (reports.js)
}

export function createStaff({ onChange }) {
  let keys = null; const RANKS = Object.keys(TITLES), S = { rank: '', tag: '', in: false, menu: false, busy: false, error: '' };
  // real: the title of the passcode. barred: the owner took this player's perms (bans.js), so the title does not count until they are given back.
  let real = '', barred = false; try { barred = localStorage.getItem(BARRED) === '1'; } catch { /* private window */ }
  function rule() { S.rank = barred && real !== 'owner' ? '' : real; S.in = VENT_OPENS.includes(S.rank); if (!may(S.tag)) S.tag = ''; }
  // A second passcode can raise your title, never lower it.
  const check = async key => { const p = await print(key), rank = RANKS.find(k => PRINTS[k] === p); if (!rank) return ''; if (real && RANKS.indexOf(rank) >= RANKS.indexOf(real)) return 'same'; if (rank === 'owner') keys = await openSeal(key).catch(() => null); real = rank; rule(); S.tag = S.rank; onChange(); return 'new'; };
  // The tag you wear above your name: your own title, any below it, or '' for none.
  const may = tag => tag === '' || !!S.rank && RANKS.indexOf(tag) >= RANKS.indexOf(S.rank);
  try { const key = localStorage.getItem(KEY), tag = localStorage.getItem(TAG); if (key) check(key).then(ok => { if (ok && tag !== null && may(tag)) S.tag = tag; if (ok) { S.menu = localStorage.getItem(MENU) === '1'; onChange(); } }).catch(() => {}); } catch { /* private window */ }
  return {
    S, may, get barred() { return barred && real !== 'owner'; },
    bar(on) { if (on === barred) return false; const had = S.rank; barred = on; try { if (on) localStorage.setItem(BARRED, '1'); else localStorage.removeItem(BARRED); } catch { /* until the page closes */ } rule(); if (!on && S.rank && !had) { S.tag = S.rank; try { const tag = localStorage.getItem(TAG); if (tag !== null && may(tag)) S.tag = tag; } catch { /* private window */ } } onChange(); return had !== S.rank; }, // true when your title changed
    // The title that the owner's list gives this player, or ''. True when it changed
    assign(rank) { if (real === 'owner' || real === rank || rank === 'owner' || rank && !TITLES[rank]) return false; const had = S.rank; real = rank; rule(); S.tag = S.rank; try { const tag = localStorage.getItem(TAG); if (tag !== null && may(tag)) S.tag = tag; S.menu = localStorage.getItem(MENU) === '1'; } catch { /* private window */ } onChange(); return had !== S.rank; },
    get keys() { return keys; }, // the owner's signing key, once the owner has signed in
    get tester() { return S.rank === 'tester'; }, get able() { return S.in || S.rank === 'tester' && S.menu; }, // able: may use the abilities and the menu they are in
    equip(on = !S.menu) { if (S.rank !== 'tester') return false; S.menu = on; try { localStorage.setItem(MENU, on ? '1' : ''); } catch { /* until the page closes */ } onChange(); return true; },
    wear(tag) { if (!S.rank || !may(tag)) return false; S.tag = tag; try { localStorage.setItem(TAG, tag); } catch { /* until the page closes */ } onChange(); return true; },
    async signIn(raw) {
      const pass = cleanPass(raw); if (S.busy || !pass) return false; if (barred) { S.error = 'PERMS REMOVED'; return false; } /* no code works for someone whose perms were taken */ if (!globalThis.crypto?.subtle) { S.error = 'NEEDS HTTPS'; return false; }
      let ok = ''; S.busy = true; S.error = ''; try { const key = await stretch(pass); ok = await check(key); if (ok === 'new') { try { localStorage.setItem(KEY, key); localStorage.removeItem(TAG); } catch { /* remembered until the page closes */ } } else if (!ok) S.error = 'WRONG CODE'; if (ok && barred && real !== 'owner') { ok = ''; S.error = 'PERMS REMOVED'; } } catch { S.error = 'TRY AGAIN'; } S.busy = false; return !!ok;
    },
  };
}
