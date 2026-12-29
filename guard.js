// The anti-cheat. There is no server that could decide what is true, so every copy of the game checks the others by itself:
//   Badges   A title, the abilities and the staff cosmetics only count with a badge that the owner's key has signed for that one browser,
//            or when that browser's id is on the list the owner signs, as an admin or beta tester (bans.js).
//   Gifts    What the owner gives away comes with a signed receipt. Things that coins cannot buy are only seen with one, or with a badge.
//   Moves    Nobody without a badge can run faster than the game allows, hang in the air, jump about, or have a clock that runs too fast.
//            Someone who does it again and again is not seen or heard for a while on your screen, and the owner gets a report.
//   Proof    A cheater may not run this game at all, but a program that sends whatever it likes. So nobody is seen without proving their player id, the proof
//            says when it was made so that a copied one is soon worthless, and what someone does with a title is signed again and again (sign).
// It bans only on the owner's copy of the game, and only with proof (punish in net.js). Someone who rewrites their own game can still cheat where nobody else can check it: their own coins,
// things that coins buy, and small tricks within the limits below. Keep the limits generous: a wrong catch is worse than a missed one.
import { TITLES } from './staff.js';
import { ITEMS } from './cosmetics.js';
import { inArenas } from './arena-plan.js';
import { UNLOCKS, cleanLevel } from './xp.js';

const FAKE = /OWNER|ADMIN|MODERATOR/; export const pretends = s => FAKE.test(s.toUpperCase().replace(/0/g, 'O').replace(/[1L]/g, 'I').replace(/3/g, 'E').replace(/4/g, 'A').replace(/[^A-Z]/g, '')); // a name that pretends to be staff
const NEW = 30e3, SOON = 5000; // how long a signature under what a title does counts, and how often it is renewed
const RANKS = Object.keys(TITLES), STAFF = ['owner', 'admin'], OUT = 5 * 60e3, AGAIN = 60e3, CALM = 6000; // how long a cheater stays out of sight, how long a strike counts, and how long after a shove nobody is judged
export const POWERS = ['pn', 'nv', 'sl', 'gn', 'dm', 'bk', 'pw'], STAFFS = ['pl', 'la', 'sb'], OWNERS = ['ua', 'ut']; // what a player shares (net.js) while using abilities, what only owners and admins have, and what only the owner has. A new power goes in one of these lists
export const SHOVES = [...POWERS, 'hm', 'pl', 'ab', 'rp', 'ua']; // and in this one when it can move other players, or give them something to stand on
const BEASTS = ['mk', 'mw', 'my', 'mf', 'mp', 'mz', 'zy', 'qy'], KINDOF = { mk: 'stoker', mw: 'skull', my: 'siren', mf: 'flesh', mp: 'guard', mz: 'barker', zy: 'yeti', qy: 'nobody' }, TESTED = ['mk', 'mw'], WILD = ['pines', 'carnival', 'frost', 'desert', 'falls', 'sea', 'waste', 'moon', 'town']; // the monsters (sector.js), those that beta testers can be, and the levels with things to ride in or fall from
const SIGNED = ['ti', ...POWERS, ...STAFFS, ...OWNERS, 'hm', 'ab', 'rp', 'rd', ...BEASTS], pick = pr => Object.fromEntries(SIGNED.map(k => [k, pr[k] ?? null])); // everything that needs a title
export const LIMIT = { beast: 13, beastVr: 17, tall: 1.2, run: 8, vr: 11, arena: 11, ride: 14, wild: 40, clock: 1.25, high: 2.5, hang: 4, jumps: 8 }; // metres a second over three seconds, how much too fast a clock may run, how far above everything is flying, for how many seconds, and how often one can be somewhere else at once in 20 seconds
export const CAUGHT = { speed: 'running too fast', fly: 'flying', jump: 'teleporting', clock: 'speeding up the game' }, KINDS = Object.keys(CAUGHT);

// ---- how one player moves. Only numbers go in, so it can be tried without the game. feed returns what they were caught at, or ''
export function createWatch({ air = () => false } = {}) { // air(x, y, z): nothing to stand on or hold there
  let run, step, way, far, jumps = [], clock, up, last, strikes = []; const clear = () => { run = step = clock = up = last = null; far = way = 0; }; clear();
  function strike(kind, now, most) { strikes = strikes.filter(s => now - s.at < AGAIN); strikes.push({ kind, at: now }); if (strikes.filter(s => s.kind === kind).length < most) return ''; strikes = []; return kind; }
  // t: their clock, now: ours, p: their pose, where: which part of the map
  function feed({ t, now, p, vr = false, ride = false, beast = false, where = '' }) {
    const s = { t, now, x: p[0], y: p[1], z: p[2], where }, q = last; if (q && t <= q.t) { if (q.t - t > 5000) clear(); return ''; } if (!q || t - q.t > 1500 || now - q.now > 1500) { clear(); last = run = step = clock = s; return ''; } last = s; // after a gap it starts anew
    let got = ''; const d = Math.hypot(s.x - q.x, s.y - q.y, s.z - q.z);
    if (d > Math.max(3, 45 * (t - q.t) / 1000)) { // a door, or a trick
      jumps = jumps.filter(j => now - j < 20000); jumps.push(now); run = step = s; way = 0; up = null; if (jumps.length > LIMIT.jumps) { jumps = []; return strike('jump', now, 1); } return '';
    }
    if (where !== q.where) { run = step = s; way = 0; up = null; }
    if (t - step.t >= 500) { way += Math.hypot(s.x - step.x, s.z - step.z); step = s; } // in steps of half a second, so that running to and fro counts and a shaking headset does not
    const real = now - clock.now; if (real > 12000) { if ((t - clock.t) / real > LIMIT.clock) got = strike('clock', now, 3); clock = s; }
    const secs = Math.min(t - run.t, now - run.now + 600) / 1000; if (secs >= 3) { const v = way / secs, most = WILD.includes(where) ? LIMIT.wild : ride ? LIMIT.ride : where === 'arena' ? LIMIT.arena : beast ? vr ? LIMIT.beastVr : LIMIT.beast : vr ? LIMIT.vr : LIMIT.run; if (v > most) { far = v; got ||= strike('speed', now, 2); } run = step = s; way = 0; }
    if (where || ride || !air(s.x, s.y - (beast ? LIMIT.tall : 0), s.z)) up = null; else if (!up) up = { ...s, way: 0 }; else { up.way += d; if (s.y < up.y - 3) up = { ...s, way: 0 }; /* falling */ else if (t - up.t > LIMIT.hang * 1000 && now - up.now > LIMIT.hang * 900) { if (up.way > 1) got ||= strike('fly', now, 2); up = { ...s, way: 0 }; } }
    return got;
  }
  return { feed, clear, get fast() { return Math.round(far); } };
}

// space: what is in the map, for telling who hangs in the air: { floor(x, z, y), near(x, y, z) }. where(x, y, z): which part of the map
export function createGuard({ bans, staff, space, where }) {
  const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* until the page closes */ } };
  const who = new Map(), outs = new Map(), cache = new WeakMap(), told = new Set(), order = m => m && typeof m.o === 'string' && typeof m.s === 'string' && m.o.length + m.s.length < 900; let owned = null, calm = -1e9, gifts = load('monkey-receipts') ?? {};
  if (typeof gifts !== 'object' || Array.isArray(gifts)) gifts = {}; const on = () => bans.S.guard, look = id => who.get(id) ?? who.set(id, { rank: '', badge: '', gifts: '', items: new Map(), rev: 0, watch: createWatch({ air }) }).get(id);
  const air = (x, y, z) => y - space.floor(x, z, y) > LIMIT.high && !space.near(x, y, z);

  // ---- the owner's badge: { k: 'badge', to: whose browser }. Admins and beta testers need none, because they are on the owner's list (bans.js)
  const read = async (signed, id) => { if (!order(signed) || !id) return ''; const m = await bans.read(signed); return m?.k === 'badge' && m.to === id ? 'owner' : ''; };
  let busy = false; async function own() { if (busy || owned || !bans.S.id || !bans.isOwner()) return; busy = true; try { owned = await bans.write({ k: 'badge', to: bans.S.id }); } catch { /* no crypto here */ } finally { busy = false; } }

  // ---- receipts: the owner's gifts as they were signed (net.js)
  const special = id => !!(ITEMS[id]?.admin || ITEMS[id]?.usd), fits = (rank, id) => STAFF.includes(rank) || rank === 'tester' && !!ITEMS[id].beta;
  function keep(item, signed, off) { if (off) delete gifts[item]; else gifts[item] = { o: signed.o, s: signed.s }; store('monkey-receipts', gifts); }
  async function receipts(q, list, id) { for (const g of list.slice(0, 2)) { if (!order(g)) continue; const m = await bans.read(g); if (m?.k === 'gift' && m.to === id && q.device === id && !m.off && ITEMS[m.item] && !q.items.has(m.item)) { q.items.set(m.item, m.at ?? 0); q.rev++; } } }
  const has = (q, item) => q.items.has(item) && !((bans.S.wipe.get(q.device) ?? 0) > q.items.get(item));

  // ---- what you share: the owner's badge, and receipts for what you wear, two at a time because they are long
  function share(wear) {
    own(); const mine = bans.S.ranks.get(bans.S.id) ?? '', l = bans.isOwner() ? [] : wear.filter(id => special(id) && gifts[id] && !fits(mine, id)).map(id => gifts[id]), i = 2 * (Math.floor(performance.now() / 2500) % Math.max(1, Math.ceil(l.length / 2)));
    return { bg: bans.isOwner() ? owned : null, gp: l.length ? l.slice(i, i + 2) : null };
  }

  // What you do with a title is signed, so that neither the host of the room, who passes it on, nor someone who recorded it can use it. Signing takes a
  // moment, so what goes out is what was signed last, usually one message ago
  let last = null, signing = false; function sign(x, place) {
    if (!place || !(bans.isOwner() || bans.S.ranks.has(bans.S.id))) { last = null; return x; } const f = pick(x), key = JSON.stringify(f), t = bans.time();
    if (last?.place !== place) last = null; if (!signing && (!last || last.key !== key || t - last.t > SOON)) { signing = true; bans.prove(`au|${place}|${t}|${key}`).then(p => { if (p) last = { place, key, f, t, au: [t, p.s] }; }).catch(() => {}).finally(() => { signing = false; }); }
    return last ? { ...x, ...last.f, au: last.au } : x;
  }

  // ---- what others share. id: their place in the room, device: whose browser it is, once they have proved it
  function meet(id, pr, device, place) {
    const q = look(id); q.at ??= performance.now(); if (!device) return; if (q.device !== device) { q.device = device; q.rank = q.badge = q.gifts = ''; q.items = new Map(); q.ok = null; q.au = ''; q.rev++; }
    const b = pr.bg?.s ?? ''; if (typeof b === 'string' && q.badge !== b) { q.badge = b; q.rank = ''; q.rev++; if (b) read(pr.bg, device).then(r => { if (q.badge === b && q.device === device) { q.rank = r; q.rev++; } }); }
    const list = Array.isArray(pr.gp) ? pr.gp : [], g = list.map(x => x?.s).join(); if (q.gifts !== g) { q.gifts = g; if (g) receipts(q, list, device); }
    const [t, sig] = Array.isArray(pr.au) ? pr.au : []; if (typeof sig === 'string' && Number.isFinite(t) && q.au !== sig && title(q) && t >= (q.ok?.t ?? 0) && Math.abs(bans.time() - t) < NEW) { q.au = sig; const f = pick(pr); bans.whose({ k: pr.id?.k, s: sig }, `au|${place}|${t}|${JSON.stringify(f)}`).then(d => { if (d && d === q.device && t >= (q.ok?.t ?? 0)) { q.ok = { t, f }; q.rev++; } }); }
  }
  const title = q => !q?.device || bans.barred(q.device) ? '' : q.rank || bans.S.ranks.get(q.device) || '', rank = id => { const q = who.get(id); return q?.ok && Math.abs(bans.time() - q.ok.t) < NEW ? title(q) : ''; };
  // Leaves out everything that this player has no right to
  function clean(id, pr) {
    if (!on()) return pr; const q = look(id), r = rank(id), key = [q.rev, r, bans.S.at].join(), old = cache.get(pr); if (old?.key === key) return old.out; const out = { ...pr, ...(r ? q.ok.f : {}) }; for (const k of SIGNED) if (out[k] === null) delete out[k]; const no = l => { for (const k of l) if (out[k] != null) delete out[k]; }, strong = STAFF.includes(r);
    if (out.ti && !(r && RANKS.indexOf(out.ti) >= RANKS.indexOf(r))) delete out.ti; if (!r) no(POWERS); if (!strong) no(STAFFS); if (r !== 'owner') { no([...OWNERS, 'hm']); if (out.pw?.[1] === 4) delete out.pw; /* the quake */ if (out.rd?.[3] === 2) delete out.rd; else if (out.rd?.[3] === 1) out.rd = [...out.rd.slice(0, 3), 0]; }
    if (!strong && !(Array.isArray(pr.p) && inArenas(pr.p[0], pr.p[2]))) { // in the game modes everyone can be the monster. Elsewhere a player level unlocks them (xp.js). Nobody can check a level, but whoever has lost their perms has no monsters either
      const lvl = q.device && !bans.barred(q.device) ? cleanLevel(pr.lvl) : 0; no(BEASTS.filter(k => !(r === 'tester' && TESTED.includes(k)) && lvl < UNLOCKS[KINDOF[k]])); if (r !== 'tester') no(BEASTS.some(k => out[k] != null) ? ['rp'] : ['ab', 'rp']); }
    if (!strong && typeof pr.n === 'string' && pretends(pr.n)) out.n = 'MONKEY'; // a name that pretends to be staff
    if (Array.isArray(pr.cs)) out.cs = pr.cs.filter(k => typeof k !== 'string' || !Object.hasOwn(ITEMS, k) || !special(k) || fits(r, k) || has(q, k)); cache.set(pr, { key, out }); return out;
  }
  // Someone wears a thing that only the owner gives away, without a receipt. For the owner, once for each
  function bareItem(id, pr) { const q = who.get(id); if (!q?.device || rank(id) || !Array.isArray(pr.cs) || performance.now() - q.at < 15000) return ''; const k = pr.cs.find(k => typeof k === 'string' && Object.hasOwn(ITEMS, k) && special(k) && !has(q, k) && !told.has(q.device + k)); if (k) told.add(q.device + k); return k ?? ''; }

  // ---- moves
  const shoves = pr => !!pr && SHOVES.some(k => pr[k] != null), shoved = (id, pr) => !!rank(id) && shoves(pr), excuse = now => { calm = now; };
  // The ability of a monster that a player level unlocked throws those near it about, so they are not judged for a moment. Only a few times, because the level could be made up
  function nudge(id, pr, now, all) {
    if (rank(id) || !Array.isArray(pr.ab) || !pr.p) return; const q = look(id); if (q.ab === pr.ab[0]) return; q.ab = pr.ab[0];
    for (const [k, o] of all) if (k !== id && o.p && Math.hypot(o.p[0] - pr.p[0], o.p[2] - pr.p[2]) < 24) { const w = look(k); w.calms = (w.calms ?? []).filter(t => now - t < 40000); if (w.calms.length < 2) { w.calms.push(now); w.calm = now; } }
  }
  // after a shove nobody is judged for a moment
  // pr: what clean gave. Returns what they did, or null
  function watch(id, pr, now) {
    const q = look(id); if (!on() || rank(id) || pr.hi === 1 || !pr.p || now - calm < CALM || now - (q.calm ?? -1e9) < CALM) { q.watch.clear(); return null; }
    const p = pr.p, kind = q.watch.feed({ t: pr.t, now, p, vr: p.length > 34, ride: !!pr.rd, beast: BEASTS.some(k => pr[k] != null), where: where(p[0], p[1], p[2]) }); return kind ? { kind, fast: kind === 'speed' ? q.watch.fast : 0 } : null;
  }
  const hide = (id, now) => { const d = who.get(id)?.device; outs.set(id, now + OUT); if (d) outs.set(d, now + OUT); };
  const isOut = (id, device, now) => { for (const k of [id, device]) { const t = k && outs.get(k); if (!t) continue; if (t > now && on()) return true; outs.delete(k); } return false; };
  const api = { share, sign, meet, clean, rank, watch, hide, isOut, gift: item => !!gifts[item], shoves, shoved, nudge, excuse, keep, bareItem, forget(id) { who.delete(id); }, leave() { who.clear(); last = null; } }; return api;
}
