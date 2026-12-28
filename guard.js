// The anti-cheat. There is no server that could decide what is true, so every copy of the game checks the others by itself:
//   Badges   A title, the abilities and the staff cosmetics only count with a badge that the owner's key has signed for that one browser
//            (bans.js). The owner's game makes its own, and hands them out by itself to whoever is in the room and knows the passcode.
//   Gifts    What the owner gives away comes with a signed receipt. Things that coins cannot buy are only seen with one, or with a badge.
//   Moves    Nobody without a badge can run faster than the game allows, hang in the air, jump about, or have a clock that runs too fast.
//            Someone who does it again and again is not seen or heard for a while on your screen, and the owner gets a report.
// It never bans: only the owner does. Someone who rewrites their own game can still cheat where nobody else can check it: their own coins,
// things that coins buy, and small tricks within the limits below. Keep the limits generous: a wrong catch is worse than a missed one.
import { TITLES, badgeMark, rankOf } from './staff.js';
import { ITEMS } from './cosmetics.js';
import { lock, unlock } from './reports.js';
import { inArenas } from './arena-plan.js';

const RANKS = Object.keys(TITLES), STAFF = ['owner', 'admin'], OUT = 5 * 60e3, AGAIN = 60e3, CALM = 6000; // how long a cheater stays out of sight, how long a strike counts, and how long after a shove nobody is judged
export const POWERS = ['pn', 'nv', 'sl', 'gn', 'dm', 'bk', 'pw'], STAFFS = ['pl', 'la', 'sb'], OWNERS = ['ua', 'ut']; // what a player shares (net.js) while using abilities, what only owners and admins have, and what only the owner has. A new power goes in one of these lists
export const SHOVES = [...POWERS, 'hm', 'pl', 'ab', 'rp', 'ua']; // and in this one when it can move other players, or give them something to stand on
const BEASTS = ['mk', 'mw', 'my', 'mf', 'mp', 'mz', 'zy', 'qy'], TESTED = ['mk', 'mw'], WILD = ['pines', 'carnival', 'frost', 'desert', 'moon', 'town']; // the monsters (sector.js), those that beta testers can be, and the levels with things to ride in or fall from
export const LIMIT = { run: 8, vr: 11, arena: 11, ride: 14, wild: 40, clock: 1.25, high: 2.5, hang: 4, jumps: 8 }; // metres a second over three seconds, how much too fast a clock may run, how far above everything is flying, for how many seconds, and how often one can be somewhere else at once in 20 seconds
export const CAUGHT = { speed: 'running too fast', fly: 'flying', jump: 'teleporting', clock: 'speeding up the game' }, KINDS = Object.keys(CAUGHT);

// ---- how one player moves. Only numbers go in, so it can be tried without the game. feed returns what they were caught at, or ''
export function createWatch({ air = () => false } = {}) { // air(x, y, z): nothing to stand on or hold there
  let run, step, way, far, jumps = [], clock, up, last, strikes = []; const clear = () => { run = step = clock = up = last = null; far = way = 0; }; clear();
  function strike(kind, now, most) { strikes = strikes.filter(s => now - s.at < AGAIN); strikes.push({ kind, at: now }); if (strikes.filter(s => s.kind === kind).length < most) return ''; strikes = []; return kind; }
  // t: their clock, now: ours, p: their pose, where: which part of the map
  function feed({ t, now, p, vr = false, ride = false, where = '' }) {
    const s = { t, now, x: p[0], y: p[1], z: p[2], where }, q = last; if (q && t <= q.t) { if (q.t - t > 5000) clear(); return ''; } if (!q || t - q.t > 1500 || now - q.now > 1500) { clear(); last = run = step = clock = s; return ''; } last = s; // after a gap it starts anew
    let got = ''; const d = Math.hypot(s.x - q.x, s.y - q.y, s.z - q.z);
    if (d > Math.max(3, 45 * (t - q.t) / 1000)) { // a door, or a trick
      jumps = jumps.filter(j => now - j < 20000); jumps.push(now); run = step = s; way = 0; up = null; if (jumps.length > LIMIT.jumps) { jumps = []; return strike('jump', now, 1); } return '';
    }
    if (where !== q.where) { run = step = s; way = 0; up = null; }
    if (t - step.t >= 500) { way += Math.hypot(s.x - step.x, s.z - step.z); step = s; } // in steps of half a second, so that running to and fro counts and a shaking headset does not
    const real = now - clock.now; if (real > 12000) { if ((t - clock.t) / real > LIMIT.clock) got = strike('clock', now, 3); clock = s; }
    const secs = Math.min(t - run.t, now - run.now + 600) / 1000; if (secs >= 3) { const v = way / secs, most = WILD.includes(where) ? LIMIT.wild : ride ? LIMIT.ride : where === 'arena' ? LIMIT.arena : vr ? LIMIT.vr : LIMIT.run; if (v > most) { far = v; got ||= strike('speed', now, 2); } run = step = s; way = 0; }
    if (where || ride || !air(s.x, s.y, s.z)) up = null; else if (!up) up = { ...s, way: 0 }; else { up.way += d; if (s.y < up.y - 3) up = { ...s, way: 0 }; /* falling */ else if (t - up.t > LIMIT.hang * 1000 && now - up.now > LIMIT.hang * 900) { if (up.way > 1) got ||= strike('fly', now, 2); up = { ...s, way: 0 }; } }
    return got;
  }
  return { feed, clear, get fast() { return Math.round(far); } };
}

// space: what is in the map, for telling who hangs in the air: { floor(x, z, y), near(x, y, z) }. where(x, y, z): which part of the map
export function createGuard({ bans, staff, space, where }) {
  const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* until the page closes */ } };
  const who = new Map(), outs = new Map(), given = new Map(), cache = new WeakMap(), told = new Set(), order = m => m && typeof m.o === 'string' && typeof m.s === 'string' && m.o.length + m.s.length < 600; let badge = load('monkey-badge'), owned = null, ask = null, asking = '', calm = -1e9, gifts = load('monkey-receipts') ?? {};
  if (typeof gifts !== 'object' || Array.isArray(gifts)) gifts = {}; const on = () => bans.S.guard, look = id => who.get(id) ?? who.set(id, { rank: '', badge: '', gifts: '', items: new Set(), ask: '', rev: 0, watch: createWatch({ air }) }).get(id);
  const air = (x, y, z) => y - space.floor(x, z, y) > LIMIT.high && !space.near(x, y, z);

  // ---- badges: { k: 'badge', to: whose browser, rank, mark: which passcode }
  const read = async (signed, id) => { if (!order(signed) || !id) return ''; const m = await bans.read(signed); return m?.k === 'badge' && m.to === id && RANKS.includes(m.rank) && m.mark === badgeMark(m.rank) ? m.rank : ''; };
  const sign = (to, rank) => bans.write({ k: 'badge', to, rank, mark: badgeMark(rank) });
  let mineRank = '', busy = false, seenBadge = null; async function own() { // your own badge, checked before it is shown to anyone
    if (busy || !bans.S.id) return; busy = true; try { if (bans.isOwner() && staff.keys && !owned) owned = await sign(bans.S.id, 'owner'); const b = owned && bans.isOwner() ? owned : badge; if (b !== seenBadge) { seenBadge = b; mineRank = await read(b, bans.S.id); }
      if (staff.S.rank && mineRank !== staff.S.rank && staff.pass && asking !== staff.S.rank) { asking = staff.S.rank; ask = await lock({ k: 'badge', key: staff.pass, to: bans.S.id }); } } catch { /* no crypto here */ } finally { busy = false; }
  }
  const bare = () => !!staff.S.rank && (!mineRank || RANKS.indexOf(mineRank) > RANKS.indexOf(staff.S.rank)); // you have a title, but no badge for it yet
  async function hand(text, id) { // the owner's side: someone says that they know a passcode
    if (!bans.isOwner() || !staff.keys?.open || typeof text !== 'string' || text.length > 900 || bans.barred(id)) return; let m; try { m = await unlock(text, staff.keys.open); } catch { return; } if (m?.k !== 'badge' || m.to !== id || typeof m.key !== 'string') return;
    const rank = await rankOf(m.key); if (!rank || rank === 'owner') return; const signed = await sign(id, rank); if (signed) given.set(id, { signed, until: performance.now() + 30000 });
  }
  function hands() { const now = performance.now(); for (const [id, g] of given) if (g.until < now) given.delete(id); const all = [...given.values()]; return all.length ? all[Math.floor(now / 1500) % all.length].signed : null; }

  // ---- receipts: the owner's gifts as they were signed (net.js)
  const special = id => !!(ITEMS[id]?.admin || ITEMS[id]?.usd), fits = (rank, id) => STAFF.includes(rank) || rank === 'tester' && !!ITEMS[id].beta;
  function keep(item, signed, off) { if (off) delete gifts[item]; else gifts[item] = { o: signed.o, s: signed.s }; store('monkey-receipts', gifts); }
  async function receipts(q, list, id) { const got = new Set(); for (const g of list.slice(0, 5)) { if (!order(g)) continue; const m = await bans.read(g); if (m?.k === 'gift' && m.to === id && !m.off && ITEMS[m.item] && !((bans.S.wipe.get(id) ?? 0) > (m.at ?? 0))) got.add(m.item); } if (q.gifts) { q.items = got; q.rev++; } }

  // ---- what you share: your badge, or that you need one, the badges the owner hands out, and receipts for what you wear
  function share(wear, ownerHere) { own(); const need = bare(); return { bg: !need && mineRank ? seenBadge : null, bq: need ? ownerHere && ask ? [staff.S.rank, ask] : [staff.S.rank] : null, bo: bans.isOwner() ? hands() : null, gp: (l => l.length ? l : null)(wear.filter(id => special(id) && gifts[id] && !fits(need ? '' : mineRank, id)).map(id => gifts[id])) }; }

  // ---- what others share. id: their place in the room, device: whose browser it is, once they have proved it
  function meet(id, pr, device) {
    const q = look(id); if (!device) return q; if (q.device !== device) { q.device = device; q.rank = q.badge = q.gifts = q.ask = ''; q.items = new Set(); q.rev++; }
    const b = pr.bg?.s ?? ''; if (typeof b === 'string' && q.badge !== b) { q.badge = b; q.rank = ''; q.rev++; if (b) read(pr.bg, device).then(r => { if (q.badge === b && q.device === device) { q.rank = r; q.rev++; } }); }
    const list = Array.isArray(pr.gp) ? pr.gp : [], g = list.map(x => x?.s).join(); if (q.gifts !== g) { q.gifts = g; q.items = new Set(); q.rev++; if (g) receipts(q, list, device); }
    const x = pr.bq?.[1]; if (typeof x === 'string' && q.ask !== x) { q.ask = x; hand(x, device); }
    const o = pr.bo?.s; if (typeof o === 'string' && q.offer !== o && order(pr.bo) && bare()) { q.offer = o; const signed = { o: pr.bo.o, s: o }; read(signed, bans.S.id).then(r => { if (r && r === staff.S.rank) { badge = signed; store('monkey-badge', badge); api.onBadge?.(r); } }); }
    return q;
  }
  const rank = id => { const q = who.get(id); return !q?.device || bans.barred(q.device) ? '' : q.rank; };
  // Leaves out everything that this player has no right to
  function clean(id, pr) {
    if (!on()) return pr; const q = look(id), r = rank(id), key = q.rev + r, old = cache.get(pr); if (old?.key === key) return old.out; const out = { ...pr }, no = l => { for (const k of l) if (out[k] != null) delete out[k]; }, strong = STAFF.includes(r);
    if (pr.ti && !(r && RANKS.indexOf(pr.ti) >= RANKS.indexOf(r))) delete out.ti; if (!r) no(POWERS); if (!strong) no(STAFFS); if (r !== 'owner') { no([...OWNERS, 'hm']); if (pr.pw?.[1] === 4) delete out.pw; /* the quake */ if (pr.rd?.[3] === 2) delete out.rd; else if (pr.rd?.[3] === 1) out.rd = [...pr.rd.slice(0, 3), 0]; }
    if (!strong && !(Array.isArray(pr.p) && inArenas(pr.p[0], pr.p[2]))) { no(BEASTS.filter(k => r !== 'tester' || !TESTED.includes(k))); if (r !== 'tester') no(['ab', 'rp']); } // in the game modes everyone can be the monster
    if (Array.isArray(pr.cs)) out.cs = pr.cs.filter(k => typeof k !== 'string' || !Object.hasOwn(ITEMS, k) || !special(k) || fits(r, k) || q.items.has(k)); cache.set(pr, { key, out }); return out;
  }
  // Someone wears a thing that only the owner gives away, without a receipt. For the owner, once for each
  function bareItem(id, pr) { const q = who.get(id); if (!q?.device || rank(id) || pr.bq || !Array.isArray(pr.cs) || q.gifts && !q.items.size) return ''; const k = pr.cs.find(k => typeof k === 'string' && Object.hasOwn(ITEMS, k) && special(k) && !q.items.has(k) && !told.has(q.device + k)); if (k) told.add(q.device + k); return k ?? ''; }

  // ---- moves
  const shoves = pr => !!pr && SHOVES.some(k => pr[k] != null), shoved = (id, pr) => !!rank(id) && shoves(pr), excuse = now => { calm = now; }; // after a shove nobody is judged for a moment
  // pr: what clean gave. claims: they say they are staff but have no badge yet. Returns what they did, or null
  function watch(id, pr, now) {
    const q = look(id); if (!on() || rank(id) || pr.hi === 1 || !pr.p || now - calm < CALM) { q.watch.clear(); return null; }
    const p = pr.p, kind = q.watch.feed({ t: pr.t, now, p, vr: p.length > 34, ride: !!pr.rd, where: where(p[0], p[1], p[2]) }); return kind ? { kind, fast: kind === 'speed' ? q.watch.fast : 0 } : null;
  }
  const claims = pr => Array.isArray(pr.bq) || !!pr.ti, hide = (id, now) => { const d = who.get(id)?.device; outs.set(id, now + OUT); if (d) outs.set(d, now + OUT); };
  const isOut = (id, device, now) => { for (const k of [id, device]) { const t = k && outs.get(k); if (!t) continue; if (t > now && on()) return true; outs.delete(k); } return false; };
  const api = { share, meet, clean, rank, watch, claims, hide, isOut, shoves, shoved, excuse, keep, bareItem, get bare() { return bare(); }, forget(id) { who.delete(id); }, leave() { who.clear(); given.clear(); }, onBadge: null }; return api;
}
