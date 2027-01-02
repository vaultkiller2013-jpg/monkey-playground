// Join codes for when the game runs on its own web page. It offers the same calls as the live rooms on Claude.
// The first player in a room becomes its host. Everyone else connects straight to the host, who passes poses along.
// The PeerJS service only introduces the browsers to each other. If the host leaves, another player takes over.
// What a player shares is sent whole every now and then (p). In between only what changed since then is sent (f), because
// the host passes everything on to everyone and the upload of a home connection is soon full.
// k says which whole one the changes belong to, and q counts up, so that a message that comes late is not mistaken for news.
import { createRelay, guard } from './relay.js';
const MAX = 12, QUIET = 7000, WHOLE = 1500, BIG = 4000, CROWDED = 6000, LONGEST = 40000, FLOOD = 90;
const small = p => !!p && typeof p === 'object' && !Array.isArray(p) && JSON.stringify(p).length <= BIG;
const order = m => typeof m?.o === 'string' && typeof m.s === 'string' && m.o.length + m.s.length <= LONGEST ? { o: m.o, s: m.s } : null; // a signed ban list, see bans.js
const fail = code => Object.assign(new Error(code), { code });
const count = n => Number.isInteger(n) && n >= 0;
const changes = (from, to) => { const f = {}; for (const k in to) if (to[k] !== from[k] && JSON.stringify(to[k]) !== JSON.stringify(from[k])) f[k] = to[k]; for (const k in from) if (!(k in to)) f[k] = null; return f; };
const merge = (from, f) => { const p = { ...from, ...f }; for (const k in f) if (f[k] === null) delete p[k]; return p; };
// Counting the players of a public lobby: a short note goes along with a request to connect, which is never carried out. These peers may only use relays and have none, so a note holds nobody's IP address
const blind = options => ({ ...options, config: { iceServers: [], iceTransportPolicy: 'relay' } }), door = id => id + '-door';
const note = (p, to, metadata) => { try { const c = p.connect(to, { metadata, reliable: false, serialization: 'json' }); c?.on('error', () => {}); if (c) setTimeout(() => c.close(), 3000); } catch { /* not connected just now */ } };
const wait = ms => new Promise(r => setTimeout(r, ms));
let library; export const load = () => library ??= new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = new URL('./lib/peerjs.min.js', import.meta.url).href; s.onload = ok; s.onerror = () => { library = null; no(fail('upstream_error')); }; document.head.append(s); });

export function createP2P(options = {}) {
  let live = null; const relay = createRelay(options); // the room this page is in, and what keeps the others from seeing your IP address
  async function join(name, open2all = false) { // open2all: a public lobby, which tells anyone who asks how many are in it
    await load(); live?.leave(); const config = await relay.check(); if (!config && open2all) throw fail('no-relay'); /* strangers never connect straight to you. In a room with a code they do when the relay is down, and the computer says so */ const via = config ? { ...options, config } : options; const id = 'halcyon-' + name, me = crypto.randomUUID().slice(0, 13), table = new Map(), links = new Map(), errors = new Set();
    let mine = {}, base = {}, baseAt = -1e9, k = 0, q = 0, peer = null, host = null, on = false, gone = false, busy = false, wasIn = false, seen = 0, list = [];
    const rebuild = () => { list = [{ peer: me, sameTab: true, isMe: true, kind: 'viewer', presence: mine }, ...[...table].map(([id, e]) => ({ peer: id, sameTab: false, isMe: false, kind: 'viewer', presence: e.p }))]; };
    const send = (c, m) => { try { if (c?.open && !(c.dataChannel?.bufferedAmount > (m.f ? CROWDED : 65536))) c.send(m); } catch { /* closing */ } }; // when a connection cannot keep up, poses are skipped, because old ones waiting in line would put everyone further and further behind
    const all = (m, but) => { for (const c of links.values()) if (c !== but) send(c, m); };
    // Someone's news, for one player or for everyone. A game from before version 30 only understands whole ones
    const tell = (c, m) => send(c, m.f && !c.fast ? { i: m.i, p: m.i === me ? mine : table.get(m.i).p } : m), tellAll = (m, but) => { for (const c of links.values()) if (c !== but) tell(c, m); };
    function mineNow(whole) { const now = Date.now(); q++; if (!whole && now - baseAt < WHOLE) return { i: me, f: changes(base, mine), k, q }; base = mine; baseAt = now; k++; return { i: me, p: mine, k, q, d: 1 }; }
    const share = whole => { const m = mineNow(whole); host ? tell(host, m) : tellAll(m); };
    // Takes in what arrived about a player. False when it is broken, late, or about a whole one that we do not have
    function learn(m) {
      const e = table.get(m.i); if (m.k !== undefined && !count(m.k)) return false; if (m.f) { if (!e?.base || !small(m.f) || m.k !== e.k || !count(m.q) || m.q <= e.q) return false; const p = merge(e.base, m.f); if (!small(p)) return false; e.p = p; e.q = m.q; return true; }
      if (!small(m.p) || count(m.q) && e && m.q <= e.q) return false; if (!count(m.k) || !count(m.q)) { table.set(m.i, { base: null, q: -1, ...e, p: m.p }); return true; } // from an older game, or meant for one
      table.set(m.i, { p: m.p, base: m.p, k: m.k, q: m.q }); return true;
    }
    const shut = () => { clearTimeout(porchT); porch?.destroy(); porch = null; host = null; links.clear(); table.clear(); const p = peer; peer = null; on = false; p?.destroy(); rebuild(); };

    function serve(c) { // we are the host and someone knocked
      const k = c.peer; let key = null;
      c.on('open', () => { if (room.locked || links.size >= MAX - 1) { send(c, room.locked ? { full: 1, lock: 1 } : { full: 1 }); setTimeout(() => c.close(), 400); return; } links.set(k, c); c.at = Date.now(); send(c, { hi: 1, d: 1, all: [[me, mine, { base, k, q }], ...[...table].map(([id, e]) => [id, e.p, { base: e.base, k: e.k, q: e.q }])] }); });
      let n = 0, from = Date.now(), wild = 0; // a program that floods the room is cut off. The game itself sends about twenty messages a second
      c.on('data', m => { const t = Date.now(); if (t - from > 1000) { wild = n > FLOOD ? wild + 1 : 0; n = 0; from = t; if (wild > 2) { c.bye(); c.close(); return; } } if (++n > FLOOD) return;
        if (links.get(k) === c && m?.o) { const o = order(m.o), now = Date.now(); if (o && now - (c.said || 0) > 250) { c.said = now; all({ o }, c); room.onOrder?.(o); } return; } if (links.get(k) !== c || !m || typeof m.i !== 'string' || m.i.length > 40 || m.i === me) return; if (key && key !== m.i || !key && table.has(m.i)) return; if (m.d === 1) c.fast = true; c.at = Date.now(); if (!learn(m)) return; if (!key) c.born = Date.now(); key = c.who = m.i; rebuild(); tellAll(m.f ? { i: key, f: m.f, k: m.k, q: m.q } : { i: key, p: m.p, k: m.k, q: m.q }, c); });
      const bye = () => { if (links.get(k) !== c) return; links.delete(k); if (key && table.delete(key)) { rebuild(); all({ x: key }); } }; c.on('close', bye); c.on('error', bye); c.bye = bye;
    }
    const settle = p => { peer = p; mine = { ...mine, v: p.id }; on = true; p.on('call', c => room.onCall ? room.onCall(c) : c.close()); rebuild(); }; // v tells the others where to send voice calls
    let porch = null, porchT = 0; // the host of a public lobby tells whoever asks how many are in it
    function answer(p) {
      let n = 0, from = 0; const d = porch = new window.Peer(door(id), blind(options)); d.on('error', e => { if (e.type === 'unavailable-id' && porch === d) { d.destroy(); porchT = setTimeout(() => { if (p === peer) answer(p); }, 5000); } }); // the one before us has only just left
      d.on('disconnected', () => { if (!d.destroyed && porch === d) setTimeout(() => { if (porch === d && !d.destroyed && d.disconnected) d.reconnect(); }, 1500); });
      d.on('connection', c => { c.on('error', () => {}); const ask = c.metadata?.ask === 1, t = Date.now(); setTimeout(() => c.close(), 0); if (t - from > 1000) { n = 0; from = t; } if (ask && ++n <= 20) note(d, c.peer, { here: Math.min(MAX, links.size + 1) }); });
    }
    const open = pid => new Promise((ok, no) => { // reach the introduction service, asking for a name or taking any
      const p = pid ? new window.Peer(pid, via) : new window.Peer(via), t = setTimeout(() => { p.destroy(); no(fail('upstream_error')); }, 9000);
      if (config) guard(p); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); if (!p.open || e.type === 'unavailable-id') { p.destroy(); no(fail(e.type)); } }); p.on('disconnected', () => { if (!p.destroyed && p === peer) setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
    });
    async function attempt() {
      try { const p = await open(id); if (gone) { p.destroy(); return; } settle(p); p.on('connection', serve); if (open2all) answer(p); return; } catch (e) { if (e.code !== 'unavailable-id') throw e; }
      const p = await open(); if (gone) { p.destroy(); return; }
      await new Promise((ok, no) => {
        const c = p.connect(id, { reliable: false, serialization: 'json' }), t = setTimeout(() => stop('no-host'), 9000); let good = false;
        const stop = code => { clearTimeout(t); if (good) { if (peer === p) { shut(); again(); } } else { p.destroy(); no(fail(code)); } };
        p.on('error', e => { if (!good) stop(e.type === 'peer-unavailable' ? 'no-host' : 'upstream_error'); }); c.on('close', () => stop('no-host')); c.on('error', () => stop('no-host'));
        c.on('data', m => {
          if (!m || typeof m !== 'object') return; seen = Date.now(); if (m.o) { const o = order(m.o); if (o) room.onOrder?.(o); return; } if (m.full) { stop(m.lock ? 'locked' : 'full'); return; }
          if (m.hi && Array.isArray(m.all) && !good) { good = true; clearTimeout(t); host = c; c.fast = m.d === 1; for (const [id, p, e] of m.all.slice(0, MAX).filter(Array.isArray)) if (typeof id === 'string' && id !== me && small(p)) table.set(id, small(e?.base) && count(e.q) ? { p, base: e.base, k: e.k, q: e.q } : { p, base: null, q: -1 }); settle(p); share(true); ok(); return; }
          if (typeof m.x === 'string') { if (table.delete(m.x)) rebuild(); } else if (typeof m.i === 'string' && m.i !== me && (table.has(m.i) || table.size < MAX) && learn(m)) rebuild();
        });
      });
    }
    async function connect(tries) { let last; for (let i = 0; i < tries && !gone; i++) { try { await attempt(); return; } catch (e) { last = e; if (e.code === 'full' || e.code === 'locked') throw e; await wait(300 + Math.random() * 900 + i * 300); } } if (!gone) throw last; }
    async function again() { if (busy || gone || !wasIn) return; busy = true; await wait(Math.random() * 700); try { await connect(12); } catch (e) { if (!gone) { end(); for (const f of errors) f({ code: e.code === 'full' ? 'full' : 'upstream_error', message: '' }); } } busy = false; }
    const beat = setInterval(() => { if (!on) return; const now = Date.now(); share(true); if (host) { if (now - seen > QUIET) { shut(); again(); } } else { for (const c of [...links.values()]) if (now - c.at > QUIET) { c.bye(); c.close(); } } }, 2000); // also runs while the tab is in the background
    const end = () => { gone = true; clearInterval(beat); removeEventListener('pagehide', end); shut(); if (live === room) live = null; };
    const room = {
      name, me, hidden: !!config /* nobody sees your IP address */, quick: true, locked: false, get hosting() { return on && !host; }, /* the one who runs the room can lock it */ onCall: null, get peer() { return on ? peer : null; }, peers: () => list, connected: () => on, onPeers(fn, bad) { if (bad) errors.add(bad); return () => errors.delete(bad); }, leave: async () => end(),
      onOrder: null, order(o) { host ? send(host, { o }) : all({ o }); }, // pass a signed ban list on to everyone
      since(who) { for (const c of links.values()) if (c.who === who) return c.born; return 0; }, // since when the host hears this player over the same connection. 0 for someone it does not hear directly
      drop(who) { for (const c of [...links.values()]) if (c.who === who) { c.bye(); c.close(); } }, // the host can close someone's connection
      async presence(patch) { mine = { ...mine, ...patch }; for (const k in mine) if (mine[k] === null) delete mine[k]; rebuild(); if (on) share(); },
    };
    rebuild(); addEventListener('pagehide', end); live = room; try { await connect(5); } catch (e) { end(); throw e; } wasIn = true; return room;
  }
  // How many are in each of these rooms, asked again and again until stop(). news(name, n): n is 0 when nobody is there to answer
  function look(names, news) {
    let peer = null, over = false, timer = 0; const ids = new Map(names.map(n => [door('halcyon-' + n), n])), asked = new Map();
    const stop = () => { over = true; clearInterval(timer); peer?.destroy(); peer = null; };
    const ask = () => { if (!peer?.open) return; for (const [id, n] of ids) { if (asked.get(n) > 1) news(n, 0); /* two questions without an answer */ asked.set(n, (asked.get(n) ?? 0) + 1); note(peer, id, { ask: 1 }); } };
    load().then(() => { if (over) return; const p = peer = new window.Peer(blind(options));
      p.on('error', e => { const id = e.type === 'peer-unavailable' && [...ids.keys()].find(i => e.message.endsWith(' ' + i)); if (id && !over) { asked.set(ids.get(id), 0); news(ids.get(id), 0); } });
      p.on('disconnected', () => { if (!over) setTimeout(() => { if (!over && p.disconnected && !p.destroyed) p.reconnect(); }, 1500); });
      p.on('connection', c => { c.on('error', () => {}); const n = ids.get(c.peer), k = c.metadata?.here; setTimeout(() => c.close(), 0); if (over || !n || !Number.isInteger(k) || k < 1 || k > MAX) return; asked.set(n, 0); news(n, k); });
      p.on('open', () => { if (over) return; clearInterval(timer); ask(); timer = setInterval(ask, 5000); }); }).catch(() => {});
    return stop;
  }
  return { join, look, relay, connected: () => live?.connected() ?? true };
}
