// The live camera. It sends what the film camera (film.js) sees, with the game's sound, straight to live.html on a computer, where OBS or another streaming app picks it up.
// The PeerJS service only introduces the two browsers to each other, like in p2p.js. The picture itself goes straight from one to the other, and nothing is stored.
// Whoever has the code can watch, so it is long and random, it stays the same on this device until you ask for a new one, and live.html never shows it.
import { load } from './p2p.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 6, PRE = 'monkey-live-', KEY = 'monkey-live', MOST = 3, BEAT = 2000, QUIET = 9000, RATE = 8e6; // MOST: how many pages can watch at once. RATE: the best picture, in bits per second
export const tidy = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONG), good = s => s.length === LONG && [...s].every(c => LETTERS.includes(c));
const fresh = () => { const out = []; while (out.length < LONG) for (const n of crypto.getRandomValues(new Uint8Array(16))) if (n < 248 && out.length < LONG) out.push(LETTERS[n % 31]); return out.join(''); }; // 248 is 8 x 31, so every letter is as likely as the others
const wait = ms => new Promise(r => setTimeout(r, ms));

// H.264 first, because headsets and computers have a chip for it, and the other kinds stay in the list for those that do not.
export function preferH264(sdp) {
  return sdp.split(/(?=^m=)/m).map(part => { if (!part.startsWith('m=video')) return part; const h = [...part.matchAll(/^a=rtpmap:(\d+) H264\//gm)].map(m => m[1]); return h.length ? part.replace(/^(m=video \d+ \S+ )(.*?)(\r?)$/m, (_, a, list, end) => a + [...h, ...list.split(' ').filter(n => !h.includes(n))].join(' ') + end) : part; }).join('');
}
// Asks for a sharp picture from the first second, and for the game's sound in stereo. The one who watches says this in the answer.
export function sharp(sdp) {
  const nl = sdp.includes('\r\n') ? '\r\n' : '\n'; return sdp.split(/(?=^m=)/m).map(part => {
    const say = (name, more) => { for (const [line, n] of part.matchAll(new RegExp(`^a=rtpmap:(\\d+) ${name}/.*?(?=\\r?$)`, 'gm'))) { const f = new RegExp(`^(a=fmtp:${n} .*?)(?=\\r?$)`, 'm'); part = f.test(part) ? part.replace(f, `$1;${more}`) : part.replace(line, `${line}${nl}a=fmtp:${n} ${more}`); } };
    if (part.startsWith('m=video')) for (const k of ['H264', 'VP8', 'VP9']) say(k, `x-google-start-bitrate=3500;x-google-max-bitrate=${RATE / 1000}`); if (part.startsWith('m=audio')) say('opus', 'stereo=1;maxaveragebitrate=128000'); return part;
  }).join('');
}
const reach = (id, options) => new Promise((ok, no) => { const p = id ? new window.Peer(id, options) : new window.Peer(options), t = setTimeout(() => { p.destroy(); no(new Error('slow')); }, 10000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { if (p.open) return; clearTimeout(t); p.destroy(); no(Object.assign(new Error(e.type), { type: e.type })); }); });
const stay = p => p.on('disconnected', () => setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 2000)); // the introduction service hung up. Who is watching does not notice

// The side of the game
export function createCast({ options = {}, onChange = () => {} } = {}) {
  const S = { state: 'off', viewers: 0, code: '' }, seen = new Map(); let peer = null, stream = null, turn = 0, beat = 0; // state: off, opening, on, or failed
  const keep = () => { try { localStorage.setItem(KEY, S.code); } catch { /* a new one next time */ } }; try { const c = localStorage.getItem(KEY); if (c && good(c)) S.code = c; } catch { /* private window */ } if (!S.code) { S.code = fresh(); keep(); }
  const count = () => { const n = [...seen.values()].filter(o => o.on).length; if (n !== S.viewers) { const was = S.viewers; S.viewers = n; onChange(was); } };
  function bye(c) { const o = seen.get(c); if (!o) return; seen.delete(c); try { o.call?.close(); } catch { /* gone */ } try { c.close(); } catch { /* gone */ } count(); }
  function tune(pc) { for (const s of pc.getSenders()) if (s.track?.kind === 'video') { const p = s.getParameters(); if (!p.encodings?.length) continue; p.encodings[0].maxBitrate = RATE; p.degradationPreference = 'balanced'; s.setParameters(p).catch(() => {}); } }
  function serve(c) {
    c.on('open', () => {
      if (!stream || seen.size >= MOST) { c.send({ full: 1 }); setTimeout(() => c.close(), 400); return; } const o = { at: Date.now(), on: false, call: null }; seen.set(c, o); c.send({ hi: 1 });
      o.call = peer.call(c.peer, stream, { sdpTransform: preferH264 }); const pc = o.call?.peerConnection; if (!pc) { bye(c); return; }
      pc.addEventListener('connectionstatechange', () => { if (!seen.has(c)) return; if (pc.connectionState === 'connected') { tune(pc); o.on = true; count(); } else if (pc.connectionState === 'failed') bye(c); }); o.call.on('close', () => bye(c)); o.call.on('error', () => bye(c));
    });
    c.on('data', () => { const o = seen.get(c); if (o) o.at = Date.now(); }); c.on('close', () => bye(c)); c.on('error', () => bye(c));
  }
  async function start(s) {
    stop(); const mine = ++turn; stream = s; S.state = 'opening'; onChange(0);
    for (let i = 0; ; i++) try { await load(); const p = await reach(PRE + S.code, options); if (mine !== turn) { p.destroy(); return false; } peer = p; break; } catch (e) { // after a reload the service needs a moment to forget the last time
      if (mine !== turn) return false; if (i >= 5) { S.state = 'failed'; S.why = e.type === 'unavailable-id' ? 'This code is live somewhere else. Make a new code' : 'No connection. Check the internet and try again'; stream = null; onChange(0); return false; } await wait(1500 + i * 1000); if (mine !== turn) return false;
    }
    stay(peer); peer.on('connection', serve); peer.on('call', c => c.close()); peer.on('error', () => {}); S.state = 'on'; onChange(0);
    beat = setInterval(() => { const now = Date.now(); for (const [c, o] of [...seen]) { if (now - o.at > QUIET) bye(c); else if (c.open) c.send({ b: 1 }); } }, BEAT); return true;
  }
  function stop() { turn++; clearInterval(beat); for (const c of [...seen.keys()]) { try { c.send({ end: 1 }); } catch { /* gone */ } } const p = peer, old = [...seen.keys()]; peer = null; stream = null; S.state = 'off'; S.viewers = 0; seen.clear(); if (p) setTimeout(() => { for (const c of old) c.close(); p.destroy(); }, 150); }
  return { S, start, stop, renew() { if (S.state === 'on' || S.state === 'opening') return; S.code = fresh(); S.state = 'off'; keep(); }, seen };
}

// The side of the computer. It keeps trying for as long as the page is open, so OBS can be started before the game
export function createWatch({ code, options = {}, onState = () => {}, onStream = () => {} }) {
  let gone = false, peer = null, link = null, call = null, at = 0, tries = 0, timer = 0, trying = false; const id = PRE + code;
  const drop = () => { const c = link, k = call; link = call = null; try { k?.close(); } catch { /* gone */ } try { c?.close(); } catch { /* gone */ } };
  const later = state => { if (gone) return; drop(); onState(state); clearTimeout(timer); timer = setTimeout(go, Math.min(8000, 2000 + tries++ * 500)); };
  async function go() {
    if (gone || trying) return; trying = true;
    try { await load(); if (!peer || peer.destroyed) { const p = await reach(null, options); if (gone) { p.destroy(); return; } peer = p; stay(p); p.on('error', e => { if (p === peer && e.type === 'peer-unavailable' && !call) later('waiting'); });
      p.on('call', k => { if (k.peer !== id || !link) { k.close(); return; } call = k; k.answer(undefined, { sdpTransform: sharp }); k.on('stream', s => { if (k !== call) return; tries = 0; for (const r of k.peerConnection.getReceivers()) try { r.jitterBufferTarget = 120; } catch { /* the browser decides */ } onState('live'); onStream(s); }); k.on('close', () => { if (k === call) later('lost'); }); k.on('error', () => { if (k === call) later('lost'); }); }); } }
    catch { peer = null; later('offline'); return; } finally { trying = false; }
    if (peer.disconnected) { peer.destroy(); peer = null; later('offline'); return; } const c = link = peer.connect(id, { reliable: true, serialization: 'json' }); at = Date.now();
    c.on('data', m => { if (c !== link) return; at = Date.now(); if (m?.end) later('ended'); else if (m?.full) later('full'); }); c.on('close', () => { if (c === link) later(call ? 'lost' : 'waiting'); }); c.on('error', () => { if (c === link) later('waiting'); });
  }
  const beat = setInterval(() => { if (!link) return; if (Date.now() - at > QUIET + 3000) { later(call ? 'lost' : 'waiting'); return; } if (link.open) link.send({ b: 1 }); }, BEAT);
  const stop = () => { gone = true; clearInterval(beat); clearTimeout(timer); drop(); peer?.destroy(); }; addEventListener('pagehide', stop); onState('waiting'); go(); return { stop, get call() { return call; } };
}
