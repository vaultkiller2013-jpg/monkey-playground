// Two players, one 2-digit code. The PeerJS service only introduces the browsers; after that the game talks straight from one to the other,
// through a relay when one is free, so that neither player learns the other's internet address.
import { createRelay, guard } from './relay.js?v=12';
const ROOM = 'knuckle-meadow-two-', PROTO = 11, QUIET = 25000, wait = ms => new Promise(r => setTimeout(r, ms));
let lib; const load = () => lib ??= new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(Error('lib')); }; document.head.append(s); });

/** on: {status(), join(first), leave(), op(o), pose(p)} */
export function makeNet(on, options = {}) {
  const relay = createRelay(options); let peer = null, ops = null, poses = null, token = 0, heard = 0, beat = 0;
  const N = { state: 'off', code: '', host: false, hidden: false, why: '', get together() { return N.state === 'on'; } };
  const set = (state, why = '') => { N.state = state; N.why = why; on.status(); };
  function shut(state = 'off', why = '') { token++; clearInterval(beat); const was = N.state === 'on', p = peer; peer = ops = poses = null; N.code = state === 'off' ? '' : N.code; try { p?.destroy(); } catch { } set(state, why); if (was) on.leave(); }
  const send = (c, m, soft) => { try { if (c?.open && !(soft && c.dataChannel?.bufferedAmount > 20000)) c.send(m); } catch { } };
  async function open(id, mine) {
    await load(); const config = await relay.check(); if (mine !== token) throw Error('stop'); N.hidden = !!config; const o = { ...options.peer, ...(config ? { config } : {}) };
    return new Promise((ok, no) => { const p = id ? new window.Peer(id, o) : new window.Peer(o), t = setTimeout(() => { p.destroy(); no(Error('slow')); }, 12000); if (config) guard(p); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); if (!p.open) { p.destroy(); no(Error(e.type)); } }); p.on('disconnected', () => { if (!p.destroyed && p === peer) setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); }); });
  }
  function wire(c, soft) { c.on('data', m => { if (c !== ops && c !== poses) return; heard = Date.now(); if (!m || typeof m !== 'object') return; if (soft || m.y) on.pose(m.y || m); else if (Array.isArray(m.o)) { for (const o of m.o.slice(0, 400)) if (o && typeof o.t === 'string') on.op(o); } else if (m.bye) shut('off', 'left'); }); const gone = () => { if (c === ops) shut(N.host ? 'off' : 'off', 'left'); else if (c === poses) poses = null; }; c.on('close', gone); c.on('error', gone); }
  function start() { heard = Date.now(); clearInterval(beat); beat = setInterval(() => { send(ops, { hb: 1 }); if (Date.now() - heard > QUIET) shut('off', 'left'); }, 2500); set('on'); on.join(N.host); }
  async function host() {
    shut('busy'); const mine = token; for (let i = 0; i < 14; i++) {
      const code = String(10 + Math.floor(Math.random() * 90)); let p; try { p = await open(ROOM + code, mine); } catch (e) { if (mine !== token) return; if (e.message === 'unavailable-id') continue; return shut('off', e.message === 'lib' ? 'lib' : 'net'); }
      if (mine !== token) return p.destroy(); peer = p; N.code = code; N.host = true;
      p.on('connection', c => {                                              // the first friend gets in, and then the door is shut
        c.on('open', () => { if (p !== peer) return; const m = c.metadata || {}; if (c.label === 'pose' && ops && c.peer === ops.peer) { poses = c; wire(c, true); return; } if (ops || m.v !== PROTO) { send(c, { no: ops ? 'full' : 'old' }); setTimeout(() => c.close(), 500); return; } ops = c; wire(c); send(c, { hi: 1 }); start(); });
      }); return set('wait');
    } shut('off', 'net');
  }
  async function join(code) {
    shut('busy'); const mine = token; N.code = code; N.host = false; let p; try { p = await open(null, mine); } catch (e) { if (mine === token) shut('off', e.message === 'lib' ? 'lib' : 'net'); return; } if (mine !== token) return p.destroy(); peer = p;
    const c = p.connect(ROOM + code, { label: 'ops', reliable: true, serialization: 'json', metadata: { v: PROTO } }); let done = false; const fail = why => { if (!done && mine === token) { done = true; shut('off', why); } }; setTimeout(() => fail('slow'), 20000);
    p.on('error', e => fail(e.type === 'peer-unavailable' ? 'none' : 'net')); c.on('data', m => { if (done) return; if (m?.no) return fail(m.no); if (m?.hi) { done = true; ops = c; wire(c); poses = p.connect(ROOM + code, { label: 'pose', reliable: false, serialization: 'json' }); wire(poses, true); start(); } }); c.on('close', () => fail('none'));
  }
  let queue = []; return Object.assign(N, {
    host, join, leave() { send(ops, { bye: 1 }); const go = () => shut('off'); N.state === 'on' ? setTimeout(go, 120) : go(); },
    op(o) { if (N.state === 'on') queue.push(o); }, flush() { if (queue.length) { send(ops, { o: queue }); queue = []; } }, pose(p) { poses?.open ? send(poses, p, true) : send(ops, { y: p }, true); }, wait
  });
}
