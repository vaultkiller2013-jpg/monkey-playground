// Voice chat. Everyone in a room sends their voice straight to everyone else, one audio call for each pair of players.
// You hear each voice from where that monkey stands, and its mouth opens as wide as the voice is loud right now.
// The microphone is only open while you are in a room and have it switched on. Nothing is recorded.
// Alone in Sector B you can switch it on too, so that the Stoker hears you. Then only its loudness is looked at, on your own device, and it closes when you leave.
import { loudness } from './os.js';
import { isLobby } from './lobbies.js';

const { min, max } = Math, now = () => performance.now(), okId = s => typeof s === 'string' && /^[\w-]{1,64}$/.test(s);
const QUIET = -46, SHOUT = -14; // in decibels: where a mouth starts to open, and where it is wide open
const TRY = 15000, KNOCK = 10000; // how long a call may take to connect, and how long an unknown caller is kept waiting
const sdpTransform = sdp => sdp.replace(/useinbandfec=1/g, 'useinbandfec=1;usedtx=1'); // send almost nothing during silence

export function createVoice({ me, net, sound, monkey, onChange }) {
  const S = { mic: 'off', level: 0, local: false, alone: false, get supported() { return !!navigator.mediaDevices?.getUserMedia && !window.claude?.use; } }; // mic: off, asking, on, blocked or missing
  const links = new Map(), waiting = new Map(), retry = new Map(), muted = new Set();
  const LIST = 'monkey-muted', met = new Set(), kept = new Set(); try { for (const d of JSON.parse(localStorage.getItem(LIST)) ?? []) if (typeof d === 'string') kept.add(d); } catch { /* nobody yet */ } // the browsers you muted (bans.js has their ids), so that they are still muted when you meet again
  const keep = (device, yes) => { if (!device || kept.has(device) === yes) return; kept.delete(device); if (yes) kept.add(device); while (kept.size > 200) kept.delete(kept.values().next().value); try { localStorage.setItem(LIST, JSON.stringify([...kept])); } catch { /* until the page closes */ } };
  const recall = () => { for (const p of net.state.players) if (p.device && !met.has(p.id)) { met.add(p.id); if (kept.has(p.device)) muted.add(p.id); else if (muted.has(p.id)) keep(p.device, true); } };
  const mute = id => { if (!muted.delete(id)) muted.add(id); keep(net.state.players.find(p => p.id === id)?.device, muted.has(id)); };
  let ac = null, out = null, bus = null, room = null, mic = null, turn = 0, tick = 0;

  function setup() { // one shared outgoing track; without a microphone it carries silence, so it can be switched on later without calling again
    if (ac || !sound.context) return !!ac; ac = sound.context;
    out = ac.createMediaStreamDestination(); out.channelCount = 1; const limit = ac.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 8; bus = ac.createGain(); bus.gain.value = loudness(me.voices); bus.connect(limit); limit.connect(ac.destination); return true;
  }

  // ---- loudness
  const meter = src => { const an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an); return { an, data: new Float32Array(1024) }; };
  function open(m, was, dt) { // 0 shut, 1 wide open. Opens fast and closes a little slower, like a real mouth
    let s = 0; if (ac.state === 'running') { m.an.getFloatTimeDomainData(m.data); for (const x of m.data) s += x * x; }
    const db = 10 * Math.log10(s / m.data.length + 1e-10), to = min(1, max(0, (db - QUIET) / (SHOUT - QUIET))); return was + (to - was) * (1 - Math.exp(-dt * (to > was ? 35 : 13)));
  }

  // ---- your microphone
  const set = k => { if (S.mic !== k) { S.mic = k; onChange(k); } };
  const ask = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } }); // automatic gain would make whispering and shouting look the same
  const stop = s => s.getTracks().forEach(t => t.stop());
  function hush(k = 'off') { turn++; if (mic) { mic.src.disconnect(); stop(mic.stream); mic = null; } set(k); }
  const asks = async () => { try { return !!me.mic && S.supported && !mic && (await navigator.permissions.query({ name: 'microphone' })).state === 'prompt'; } catch { return false; } }; // would the browser put up its question?
  async function listen(pressed = false) {
    if (!S.supported) { set('missing'); return; } const mine = ++turn; set('asking');
    if (!pressed && document.body.classList.contains('vr') && await asks()) { if (mine === turn) hush('later'); return; } if (mine !== turn) return; // joining a room must not throw you out of VR with a question
    try {
      const stream = await ask(); if (mine !== turn || !(room || S.local && S.alone)) { stop(stream); return; } sound.start(); if (!setup()) throw new Error('no audio');
      const src = ac.createMediaStreamSource(stream); src.connect(out); mic = { stream, src, m: meter(src) }; stream.getAudioTracks()[0].onended = () => { if (mic?.stream === stream) hush('missing'); }; set('on');
    } catch (e) { if (mine === turn) hush(e?.name === 'NotAllowedError' ? 'blocked' : 'missing'); }
  }
  // The microphone button. The choice is remembered, but the microphone still only opens inside a room.
  function toggle() { if (!room && S.local) { S.alone = !S.alone; if (S.alone) listen(true); else hush(); onChange(S.mic); return; } me.mic = room ? S.mic !== 'on' && S.mic !== 'asking' : !me.mic; if (!me.mic) hush(); else if (room) listen(true); onChange(S.mic); }
  // Asks for the microphone ahead of time. The button for it is on the title screen.
  async function prime() { try { stop(await ask()); return true; } catch { return false; /* they can still play */ } }

  // ---- everyone else's voices
  function close(id) { const l = links.get(id); if (!l) return; links.delete(id); l.src?.disconnect(); l.gain?.disconnect(); l.pan?.disconnect(); if (l.el) { l.el.pause(); l.el.srcObject = null; } try { l.call.close(); } catch { /* already gone */ } }
  function link(id, pid, call) {
    close(id); const l = { call, pid, peer: room.peer, at: now(), level: 0 }; links.set(id, l);
    const lost = () => { if (links.get(id) !== l) return; close(id); const n = l.src ? 0 : (retry.get(id)?.n ?? 0) + 1; retry.set(id, { n, at: now() + min(30000, 1000 * 2 ** n) }); }; l.lost = lost; call.on('close', lost); call.on('error', lost);
    call.on('stream', s => {
      if (links.get(id) !== l || l.src) return; l.el = new Audio(); l.el.muted = true; l.el.srcObject = s; l.el.play().catch(() => {}); // Chrome only decodes a call that is also attached to an element
      l.src = ac.createMediaStreamSource(s); l.m = meter(l.src); l.gain = ac.createGain(); l.pan = ac.createPanner(); Object.assign(l.pan, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2.5, rolloffFactor: .55 }); l.src.connect(l.gain); l.gain.connect(l.pan); l.pan.connect(bus); retry.delete(id);
    });
  }
  const ring = call => { if (waiting.size > 24) { call.close(); return; } waiting.get(call.peer)?.call.close(); waiting.set(call.peer, { call, at: now() }); };
  function reset() { for (const id of [...links.keys()]) close(id); for (const w of waiting.values()) w.call.close(); waiting.clear(); retry.clear(); muted.clear(); met.clear(); }
  function connect() {
    const peer = room.peer, t = now(); for (const id of [...links.keys()]) { const l = links.get(id), o = net.others.get(id); if (!o || o.last?.v !== l.pid || l.peer !== peer) close(id); else if (!l.src && t - l.at > TRY) l.lost(); }
    for (const [pid, w] of waiting) if (t - w.at > KNOCK) { w.call.close(); waiting.delete(pid); }
    if (!peer || ac.state !== 'running') return;
    for (const [id, o] of net.others) {
      const pid = o.last?.v; if (!okId(pid) || pid === peer.id) continue; const w = waiting.get(pid);
      if (w) { waiting.delete(pid); link(id, pid, w.call); w.call.answer(out.stream, { sdpTransform }); continue; }
      if (links.has(id) || room.me > id || peer.disconnected || !peer.open || (retry.get(id)?.at ?? 0) > t) continue; // the lower id calls, the other answers
      const call = peer.call(pid, out.stream, { sdpTransform }); if (call) link(id, pid, call);
    }
  }

  function update(dt) {
    const r = net.room; if (r !== room) { reset(); if (room) room.onCall = null; room = r; if (r) { if ('peer' in r) r.onCall = ring; if (mic || isLobby(net.state.code)) hush(); if (me.mic && !isLobby(net.state.code)) listen(); /* among strangers it stays off until you press the button */ } else hush(); S.alone = false; }
    if (!room && S.alone && !S.local) { S.alone = false; hush(); }
    if (room) recall(); if (dt <= 0) return; S.level = mic ? open(mic.m, S.level, dt) : 0; monkey.mouth = S.level;
    if (!room || !('peer' in room)) return; if (!ac) { if (!setup()) return; }
    if ((tick -= dt) <= 0) { tick = .25; connect(); bus.gain.setTargetAtTime(loudness(me.voices), ac.currentTime, .05); }
    for (const [id, o] of net.others) {
      const l = links.get(id); if (l?.src) { l.level = open(l.m, l.level, dt); l.gain.gain.value = muted.has(id) ? 0 : 1; if (o.monkey) { const p = o.monkey.root.position; if (l.pan.positionX) { l.pan.positionX.value = p.x; l.pan.positionY.value = p.y + .7; l.pan.positionZ.value = p.z; } else l.pan.setPosition(p.x, p.y + .7, p.z); } }
      if (o.monkey) o.monkey.mouth = l?.src && !muted.has(id) ? l.level : 0;
    }
  }
  return { get stream() { return mic?.stream ?? null; }, S, asks, update, toggle, prime, links, muted, get output() { return bus; }, level: id => links.get(id)?.level ?? 0, mute };
}
