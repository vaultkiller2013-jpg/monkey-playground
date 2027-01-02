// Up to four players, one 2-digit code. The PeerJS service only introduces the browsers; after that the game talks straight to the host,
// who passes everything on, through a relay when one is free, so that players don't learn each other's internet addresses.
import { createRelay, guard } from './relay.js?v=13';
export const MAX = 4; const ROOM = 'knuckle-meadow-two-', PROTO = 13, QUIET = 25000;
let lib; const load = () => lib ??= new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(Error('lib')); }; document.head.append(s); });

/** on: {status(), start(), end(), join(slot), leave(slot), op(o, from), pose(p, from)}. Slot 0 is always the host. */
export function makeNet(on, options = {}) {
  const relay = createRelay(options); let peer = null, ops = null, poses = null, token = 0, heard = 0, beat = 0, queue = []; const guests = new Map();   // host: slot -> {ops, poses, id, heard}
  const N = { state: 'off', code: '', host: false, hidden: false, why: '', slot: 0, players: [], locked: false, get together() { return N.state === 'on'; } };
  const set = (state, why = '') => { N.state = state; N.why = why; on.status(); };
  function shut(state = 'off', why = '') { token++; clearInterval(beat); const was = N.state === 'on', p = peer; peer = ops = poses = null; guests.clear(); queue = []; N.code = state === 'off' ? '' : N.code; try { p?.destroy(); } catch { } const gone = N.players; N.players = []; N.slot = 0; N.locked = false; set(state, why); if (was) { for (const s of gone) on.leave(s); on.end(); } }
  const send = (c, m, soft) => { try { if (c?.open && !(soft && c.dataChannel?.bufferedAmount > 20000)) c.send(m); } catch { } };
  async function open(id, mine) {
    await load(); const config = await relay.check(); if (mine !== token) throw Error('stop'); N.hidden = !!config; const o = { ...options.peer, ...(config ? { config } : {}) };
    return new Promise((ok, no) => { const p = id ? new window.Peer(id, o) : new window.Peer(o), t = setTimeout(() => { p.destroy(); no(Error('slow')); }, 12000); if (config) guard(p); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); if (!p.open) { p.destroy(); no(Error(e.type)); } }); p.on('disconnected', () => { if (!p.destroyed && p === peer) setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); }); });
  }
  const good = o => o && typeof o === 'object' && typeof o.t === 'string', roster = () => { N.players = [...guests.keys()]; for (const [s, g] of guests) send(g.ops, { r: [0, ...guests.keys()].filter(x => x !== s), you: s }); on.status(); };
  function begin() { heard = Date.now(); clearInterval(beat); beat = setInterval(() => { if (N.host) { for (const [s, g] of guests) { send(g.ops, { hb: 1 }); if (Date.now() - g.heard > QUIET) drop(s); } } else { send(ops, { hb: 1 }); if (Date.now() - heard > QUIET) shut('off', 'left'); } }, 2500); }

  /* ----- the host's side: every guest talks to the host, and the host tells the others ----- */
  function drop(s, why) { const g = guests.get(s); if (!g) return; guests.delete(s); if (why) send(g.ops, { no: why }); setTimeout(() => { try { g.ops.close(); g.poses?.close(); } catch { } }, why ? 400 : 0); on.leave(s); if (!guests.size) { clearInterval(beat); N.players = []; set('wait'); on.end(); } else roster(); }
  function welcome(c) {
    let s = 1; while (guests.has(s)) s++; const g = { ops: c, poses: null, id: c.peer, heard: Date.now() }, first = !guests.size; guests.set(s, g); send(c, { hi: 1, you: s });
    c.on('data', m => { if (guests.get(s) !== g || !m || typeof m !== 'object') return; g.heard = Date.now(); if (m.y) pose(s, m.y); else if (Array.isArray(m.o)) { const L = m.o.slice(0, 400).filter(good).map(o => ({ ...o, f: s })); for (const [k, h] of guests) if (k !== s) { const for_ = L.filter(o => o.to === undefined || o.to === k); if (for_.length) send(h.ops, { o: for_ }); } for (const o of L) if (o.to === undefined || o.to === 0) on.op(o, s); } else if (m.bye) drop(s); });
    const gone = () => { if (guests.get(s) === g) drop(s); }; c.on('close', gone); c.on('error', gone); if (first) { begin(); N.players = [s]; set('on'); on.start(); } roster(); on.join(s);
  }
  const pose = (s, y) => { if (!y || typeof y !== 'object') return; for (const [k, h] of guests) if (k !== s) send(h.poses?.open ? h.poses : h.ops, { y, f: s }, true); on.pose(y, s); };
  async function host() {
    shut('busy'); const mine = token; for (let i = 0; i < 14; i++) {
      const code = String(10 + Math.floor(Math.random() * 90)); let p; try { p = await open(ROOM + code, mine); } catch (e) { if (mine !== token) return; if (e.message === 'unavailable-id') continue; return shut('off', e.message === 'lib' ? 'lib' : 'net'); }
      if (mine !== token) return p.destroy(); peer = p; N.code = code; N.host = true;
      p.on('connection', c => c.on('open', () => {
        if (p !== peer) return; const m = c.metadata || {}; if (c.label === 'pose') { const e = [...guests].find(([, g]) => g.id === c.peer); if (!e) return c.close(); const [s, g] = e; g.poses = c; c.on('data', m => { if (guests.get(s) === g && m?.y) { g.heard = Date.now(); pose(s, m.y); } }); return; }
        const no = m.v !== PROTO ? 'old' : N.locked ? 'lock' : guests.size >= MAX - 1 ? 'full' : ''; if (no || [...guests.values()].some(g => g.id === c.peer)) { send(c, { no: no || 'full' }); setTimeout(() => c.close(), 500); return; } welcome(c);
      })); return set('wait');
    } shut('off', 'net');
  }

  /* ----- a guest's side ----- */
  async function join(code) {
    shut('busy'); const mine = token; N.code = code; N.host = false; let p; try { p = await open(null, mine); } catch (e) { if (mine === token) shut('off', e.message === 'lib' ? 'lib' : 'net'); return; } if (mine !== token) return p.destroy(); peer = p;
    const c = p.connect(ROOM + code, { label: 'ops', reliable: true, serialization: 'json', metadata: { v: PROTO } }); let done = false; const fail = why => { if (!done && mine === token) { done = true; shut('off', why); } }; setTimeout(() => fail('slow'), 20000);
    const data = m => { if (mine !== token || !m || typeof m !== 'object') return; heard = Date.now();
      if (m.no) return done ? shut('off', m.no) : fail(m.no);
      if (m.hi && !done) { done = true; ops = c; N.slot = m.you | 0; poses = p.connect(ROOM + code, { label: 'pose', reliable: false, serialization: 'json' }); poses.on('data', data); begin(); N.players = []; set('on'); on.start(); return; }
      if (!done) return; if (Array.isArray(m.r)) { const L = m.r.filter(s => Number.isInteger(s) && s >= 0 && s < MAX && s !== N.slot), old = N.players; N.players = L; for (const s of old) if (!L.includes(s)) on.leave(s); for (const s of L) if (!old.includes(s)) on.join(s); on.status(); }
      else if (m.y) on.pose(m.y, m.f | 0); else if (Array.isArray(m.o)) { for (const o of m.o.slice(0, 600)) if (good(o)) on.op(o, o.f | 0); } else if (m.bye) shut('off', 'left'); };
    p.on('error', e => fail(e.type === 'peer-unavailable' ? 'none' : 'net')); c.on('data', data); const gone = () => { if (mine !== token) return; done ? shut('off', 'left') : fail('none'); }; c.on('close', gone); c.on('error', gone);
  }
  return Object.assign(N, {
    host, join, kick(s) { if (N.host && guests.has(s)) { N.locked = true; drop(s, 'kick'); } }, lock() { if (N.host) { N.locked = !N.locked; on.status(); } },
    leave() { if (N.host) for (const g of guests.values()) send(g.ops, { bye: 1 }); else send(ops, { bye: 1 }); const go = () => shut('off'); N.state === 'on' ? setTimeout(go, 120) : go(); },
    /** to: one player only. */
    op(o, to) { if (N.state === 'on') queue.push(to === undefined ? o : { ...o, to }); },
    flush() { if (!queue.length) return; if (N.host) { for (const [s, g] of guests) { const L = queue.filter(o => o.to === undefined || o.to === s).map(o => ({ ...o, f: 0 })); if (L.length) send(g.ops, { o: L }); } } else send(ops, { o: queue }); queue = []; },
    pose(p) { if (N.host) { for (const g of guests.values()) send(g.poses?.open ? g.poses : g.ops, { y: p, f: 0 }, true); } else poses?.open ? send(poses, { y: p }, true) : send(ops, { y: p }, true); }
  });
}
