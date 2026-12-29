// Keeps everyone on the newest version. The page looks now and then whether a newer one is out, and then loads itself again.
// It asks for index.html under a new address each time, because browsers and the server keep an old copy for ten minutes.
const KEY = 'monkey-update', EVERY = 2 * 60e3, AGAIN = 10 * 60e3; // how often it looks, and how soon it tries the same version again: when that did not work, the page must not go round in circles
const page = (add = '') => { const q = new URLSearchParams(location.search); q.delete('v'); if (add) q.set('v', add); const s = q.toString(); return location.pathname + (s ? '?' + s : ''); };

export async function newest(ms = 6000) { // the number of the newest version, or 0 when it cannot be told
  try { const r = await fetch(location.pathname + '?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(ms) }); return r.ok ? +/window\.VERSION=(\d+)/.exec(await r.text())?.[1] || 0 : 0; } catch { return 0; }
}
export function go(n) { // to version n. False when that was tried a moment ago
  try { const [was, at] = (sessionStorage.getItem(KEY) ?? '').split('|').map(Number); if (was === n && Date.now() - at < AGAIN) return false; sessionStorage.setItem(KEY, n + '|' + Date.now()); } catch { return false; }
  location.replace(page(n) + location.hash); return true;
}
export const tidy = () => { if (new URLSearchParams(location.search).has('v')) history.replaceState(null, '', page() + location.hash); };
// While you play. may(): not now, such as in a headset, where loading the page again would throw you out. soon(): tells the player, and keeps what they were doing
export function follow({ may, soon }) {
  let found = 0, busy = false; async function look() { if (busy) return; busy = true; if (!found && !document.hidden) { const n = await newest(); if (n > (window.VERSION ?? 1e9)) found = n; } if (found && may()) { const n = found; found = 0; soon(); await new Promise(r => setTimeout(r, 2500)); if (may()) go(n); else found = n; /* they went into VR meanwhile, which a new page would end */ } busy = false; }
  setInterval(look, EVERY); addEventListener('visibilitychange', look); return look;
}
