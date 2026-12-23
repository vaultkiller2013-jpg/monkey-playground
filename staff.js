// Titles. Whoever types a passcode on the keypad by the vent gets its title, and this browser then remembers it for good.
// Owners and admins may also use the vent. A title without a fingerprint cannot be had yet.
// The passcodes are not in here: this page is public, so it only holds fingerprints that cannot be turned back into them.
// To set or change one, run source/set-passcode.mjs. Everyone who used the old one then has to type the new one.
// This works in the game itself. It cannot stop someone who rewrites the game in their own browser.
const PRINTS = { owner: '0e0aa0704a86d91e095035450de105fc8964c54b83898c90ba6e5fc32bd17d55', admin: '9ec5a39b60564f11576ab0116df85fc05eb0e9ee0e5e9a50f9dba74c46c08b9b', tester: '835c27b3771a81e0abdb0813c2d5e6e20512748a1640952f8bc8c172ed6638ef' };
export const TITLES = { owner: ['OWNER', '#ffd21f'], admin: ['ADMIN', '#ff8a5c'], tester: ['BETA TEST', '#7fd4ff'] }, VENT_OPENS = ['owner', 'admin']; // best first
export const SALT = 'monkey-playground staff', ROUNDS = 600000, LONG = 12;
export const cleanPass = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONG);
const KEY = 'monkey-staff', TAG = 'monkey-tag', bytes = s => new TextEncoder().encode(s), hex = b => [...new Uint8Array(b)].map(n => n.toString(16).padStart(2, '0')).join('');
export const stretch = async pass => hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SALT), iterations: ROUNDS }, await crypto.subtle.importKey('raw', bytes(pass), 'PBKDF2', false, ['deriveBits']), 256)); // slow on purpose, so trying every passcode takes far too long
export const print = async key => hex(await crypto.subtle.digest('SHA-256', bytes(key)));

export function createStaff({ onChange }) {
  const RANKS = Object.keys(TITLES), S = { rank: '', tag: '', in: false, busy: false, error: '' };
  // A second passcode can raise your title, never lower it.
  const check = async key => { const p = await print(key), rank = RANKS.find(k => PRINTS[k] === p); if (!rank) return ''; if (S.rank && RANKS.indexOf(rank) >= RANKS.indexOf(S.rank)) return 'same'; S.rank = S.tag = rank; S.in = VENT_OPENS.includes(rank); onChange(); return 'new'; };
  // The tag you wear above your name: your own title, any below it, or '' for none.
  const may = tag => tag === '' || !!S.rank && RANKS.indexOf(tag) >= RANKS.indexOf(S.rank);
  try { const key = localStorage.getItem(KEY), tag = localStorage.getItem(TAG); if (key) check(key).then(ok => { if (ok && tag !== null && S.in && may(tag)) { S.tag = tag; onChange(); } }).catch(() => {}); } catch { /* private window */ }
  return {
    S, may,
    wear(tag) { if (!S.in || !may(tag)) return false; S.tag = tag; try { localStorage.setItem(TAG, tag); } catch { /* until the page closes */ } onChange(); return true; },
    async signIn(raw) {
      const pass = cleanPass(raw); if (S.busy || !pass) return false; if (!globalThis.crypto?.subtle) { S.error = 'NEEDS HTTPS'; return false; }
      let ok = ''; S.busy = true; S.error = ''; try { const key = await stretch(pass); ok = await check(key); if (ok === 'new') { try { localStorage.setItem(KEY, key); localStorage.removeItem(TAG); } catch { /* remembered until the page closes */ } } else if (!ok) S.error = 'WRONG CODE'; } catch { S.error = 'TRY AGAIN'; } S.busy = false; return !!ok;
    },
  };
}
