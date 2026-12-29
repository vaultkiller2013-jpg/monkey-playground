// Your player level. You get XP for things you do, and enough XP is a new level. It has nothing to do with the maps, which are called levels too, so the game
// always says "player level" or LVL. Kept in this browser like the coins, under a key of its own: a page from before this existed would take a new number
// among the coins for cheating, and put the coins back.
// To give XP for something else, add a line to XP and call xp.gain(XP.thing) where it happens (game.js makes it).
import { stamp } from './wallet.js';

export const TOP = 100, XP = {
  spend: price => Math.max(5, Math.round(price / 5)),  // for buying something with coins
  job: 10,                                             // for each place of a job in Night Shift that you finish yourself
  out: n => 50 + 25 * Math.min(6, n),                  // for getting out of night n alive
};
// The player level at which each monster is yours to be (mods.js). Owners and admins have them all, and beta testers have two from the start
export const UNLOCKS = { stoker: 3, skull: 5, guard: 8, flesh: 11, barker: 14, yeti: 18, nobody: 22, siren: 26 };
export const need = level => Math.min(1000, 100 + 25 * (level - 1)); // XP from this level to the next
export function levelOf(xp) { let level = 1, left = xp; while (level < TOP && left >= need(level)) left -= need(level++); return { level, left: level === TOP ? 0 : left, need: need(level), top: level === TOP }; }
const MOST = 1e7, KEY = 'monkey-xp', SAFE = 'monkey-xp-safe', seal = n => stamp("st monk's xp" + n);
export const cleanLevel = n => Number.isInteger(n) && n >= 1 && n <= TOP ? n : 0; // what another player says their level is. 0: they said nothing, or nonsense

// onChange: something to draw again. onLevel: you reached this level
export function createXP({ onChange = () => {}, onLevel = () => {} } = {}) {
  let all = 0, kept = true;
  const read = k => { try { const o = JSON.parse(localStorage.getItem(k)); return Number.isInteger(o?.n) && o.n >= 0 && o.n <= MOST && o.z === seal(o.n) ? o.n : null; } catch { return null; } };
  const load = () => { if (kept) all = read(KEY) ?? read(SAFE) ?? 0; }; load(); // a number that somebody typed in has no seal, and does not count
  addEventListener('storage', e => { if (e.key === KEY) { load(); onChange(); } });
  return {
    get all() { return all; }, get now() { return levelOf(all); }, get level() { return levelOf(all).level; },
    gain(n) { // returns how much you got. It starts from what is stored, so that two open tabs do not undo each other
      n = Math.round(n); if (!(n > 0)) return 0; load(); const was = levelOf(all).level; all = Math.min(MOST, all + n);
      try { const t = JSON.stringify({ n: all, z: seal(all) }); localStorage.setItem(KEY, t); localStorage.setItem(SAFE, t); } catch { kept = false; /* private window: until the page closes */ }
      onChange(); const is = levelOf(all).level; if (is > was) onLevel(is); return n;
    },
  };
}
