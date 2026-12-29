// The front door. It runs before the rest of the game: someone who is banned gets a page that says so, and nothing of the game is loaded or connected.
// game.js sends them here too, by loading the page again, the moment a ban reaches them while they play.
//   Bans     from the owner's signed list, as this browser knows it (bans.js).
//   Bait     functions that look like cheats, in the browser's console (bait in here). Nothing in the game calls them, so whoever does is trying to
//            run a script. That is certain, unlike how somebody moves, so it needs nobody to judge it. The owner is let off.
//   Robots   browsers that a program drives (navigator.webdriver).
// The owner lifts a ban in the owner menu and sends the player a link. It carries the newest list, because a page that never connects cannot hear of it.
import { createBans } from './bans.js';
import { pack, unpack } from './staff.js';
import { newest, go, tidy } from './newest.js';

const BROKE = 'monkey-broke', get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private window */ } };
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export const liftLink = order => location.origin + location.pathname + '#lift=' + pack(new TextEncoder().encode(JSON.stringify(order)));

// Why this player may not play: '' when they may, 'ban', 'script' or 'robot'
export function verdict(bans) {
  if (bans.isOwner()) { put(BROKE, null); return ''; } const at = +get(BROKE); if (at && (bans.S.free.get(bans.S.id) ?? 0) >= at) put(BROKE, null); // the owner has forgiven it
  return bans.out ? 'ban' : get(BROKE) ? 'script' : navigator.webdriver && !LOCAL ? 'robot' : '';
}

export function rules(why, bans) { // the page they see
  const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text }), box = make('main', ''), end = why === 'ban' ? bans.ends(bans.S.id) : Infinity; box.id = 'broke'; box.setAttribute('role', 'alert');
  box.append(make('h1', 'You broke the rules'), make('p', why === 'robot' ? 'This browser is run by a script. Open the game in a normal browser.' : end === Infinity ? 'You are banned from this game.' : `You are banned from this game until ${new Date(end).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.`));
  if (why === 'script') box.append(make('p', 'You tried to run a cheat script.')); if (why !== 'robot') box.append(make('p', 'If this is a mistake, send the owner your player ID:'), make('code', bans.S.id)); document.title = 'You broke the rules'; document.body.replaceChildren(box);
}

// Puts the bait out. caught(): what else to do, before the page goes
export function bait(bans, caught) {
  let done = false; const bite = () => { if (done || bans.isOwner()) return 'Nothing happened.'; done = true; put(BROKE, String(bans.time())); Promise.resolve().then(caught); return 'You broke the rules.'; };
  const tools = {}; for (const k of ['giveOwner', 'giveAdmin', 'giveCoins', 'unlockAll', 'unban', 'fly', 'speed', 'kickAll', 'banAll']) tools[k] = () => bite(); Object.defineProperty(window, 'cheats', { value: Object.freeze(tools), configurable: false });
}

// ---- when the page opens
export async function door(play) {
  tidy(); const n = await newest(2500); if (n > (window.VERSION ?? 1e9) && go(n)) return false; // an old copy of the page
  const bans = createBans({}); await bans.ready; const m = /^#lift=([\w-]+)$/.exec(location.hash);
  if (m) { try { await bans.take(JSON.parse(new TextDecoder().decode(unpack(m[1])))); } catch { /* not a real one */ } history.replaceState(null, '', location.pathname + location.search); }
  const why = verdict(bans); if (why) { rules(why, bans); return false; } await play(); return true;
}
