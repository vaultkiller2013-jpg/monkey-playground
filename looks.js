// How your things look when they come in more than one color: the camo of the helmet, the color of the shoes, and the name and number on the jersey.
// Kept in this browser under a key of its own, and shared as oz (net.js) for what you wear. What others send is checked here before anybody sees it.
import { ITEMS, piecesOf } from './cosmetics.js';
import { cleanName } from './os.js';
import { pretends } from './guard.js';

export const LONGEST = 10, FIRST = { t: 'ST MONK', n: 27 }; // how long a name fits on a jersey, and what is on a new one
// Words that nobody should have to read on somebody's back. Digits that stand for letters count as those letters, and gaps are left out
const RUDE = /FUCK|FUK|SHIT|BITCH|CUNT|DICK|(?<!PEA|HAN)COCK(?!A|P|T|R)|PUSSY|WHORE|SLUT|NIGG|NIGA|FAGG?O?T?$|FAG|RETARD|RAPE|RAPIS|PENIS|VAGINA|PORN|NAZI|HITLER|KKK|KYS|KILLYO|ASSHOLE|BASTARD|WANK|TWAT|SPIC$|CHINK|KIKE|TRANNY|DYKE|CUM$|JIZZ|BOOB|TITS|SEX/;
const plain = s => s.replace(/0/g, 'O').replace(/1/g, 'I').replace(/3/g, 'E').replace(/4/g, 'A').replace(/5/g, 'S').replace(/7/g, 'T').replace(/8/g, 'B').replace(/9/g, 'G').replace(/[^A-Z]/g, '');
export const fits = s => !RUDE.test(plain(s)) && !RUDE.test(plain(s).replace(/(.)\1+/g, '$1')) && !pretends(s);
export const cleanText = s => typeof s === 'string' ? cleanName(s).slice(0, LONGEST).trim() : '';
const whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most ? n : null;
function clean(id, o) { // { v: which color, t: the name, n: the number }
  const it = ITEMS[id], out = { v: whole(o?.v, it.opts.length - 1) ?? 0 }; if (it.text) { const t = cleanText(o?.t ?? FIRST.t); out.t = fits(t) ? t : ''; out.n = whole(o?.n, 99) ?? FIRST.n; } return out;
}
export const choices = ids => ids.flatMap(piecesOf).filter(id => ITEMS[id]?.opts);
// What another player says about the things they wear
export function cleanLooks(o, wear) { const out = {}; if (o && typeof o === 'object') for (const id of choices(wear)) { const a = Array.isArray(o[id]) ? o[id] : []; out[id] = clean(id, { v: a[0], t: a[1] ?? '', n: a[2] }); } return out; }

const KEY = 'monkey-looks';
export function createLooks({ onChange = () => {} } = {}) {
  let all = {}; const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); all = {}; if (o && typeof o === 'object') for (const id in o) if (Object.hasOwn(ITEMS, id) && ITEMS[id].opts) all[id] = clean(id, o[id]); } catch { /* the first colors */ } }; load(); addEventListener('storage', e => { if (e.key === KEY) { load(); onChange(); } });
  const get = id => all[id] ?? clean(id, null);
  return { get, of: ids => Object.fromEntries(choices(ids).map(id => [id, get(id)])),
    set(id, change) { if (!ITEMS[id]?.opts) return false; if (change.t != null && !fits(cleanText(change.t))) return false; load(); all[id] = clean(id, { ...get(id), ...change }); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* until the page closes */ } onChange(); return true; }, // false: that name cannot be on a jersey
    share(ids) { const l = choices(ids); return l.length ? Object.fromEntries(l.map(id => { const o = get(id); return [id, ITEMS[id].text ? [o.v, o.t, o.n] : [o.v]]; })) : null; } };
}
