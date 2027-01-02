// Hides players' IP addresses from each other. Browsers would normally connect straight to each other, and each one then learns the other's address.
// With a relay in between, both connect to the relay, and all that the others get to see is the relay's address. Voice goes the same way.
// Open Relay is free and shared by many people, and its secret is public on purpose (metered.ca/tools/openrelay). It can be slow or down, so the game tries it before every room.
// For a relay of your own, put its address, name and password in OWN, for example from expressturn.com. Everybody can read them here, so take a free account without a payment card.
const OWN = []; // like { urls: ['turn:relay1.expressturn.com:3478', 'turn:relay1.expressturn.com:3478?transport=tcp'], username: '...', credential: '...' }
const HOST = 'staticauth.openrelay.metered.ca', SECRET = 'openrelayprojectsecret', GOOD = 5 * 60e3, BAD = 20e3, WAIT = 6000; // how long an answer counts, and how long the relay may take to give one

async function servers() {
  const list = [...OWN]; try { const e = new TextEncoder(), username = String(Math.floor(Date.now() / 1000) + 48 * 3600), key = await crypto.subtle.importKey('raw', e.encode(SECRET), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']), credential = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, e.encode(username)))));
    list.push({ urls: [`turn:${HOST}:80`, `turn:${HOST}:80?transport=tcp`, `turns:${HOST}:443?transport=tcp`], username, credential }); } catch { /* no way to sign here */ } return list;
}
const works = iceServers => new Promise(ok => { // does a relay lend us an address?
  let c; const end = yes => { clearTimeout(t); try { c?.close(); } catch { /* it never opened */ } ok(yes); }, t = setTimeout(() => end(false), WAIT);
  try { c = new RTCPeerConnection({ iceServers, iceTransportPolicy: 'relay' }); c.onicecandidate = e => { if (/ typ relay/.test(e.candidate?.candidate ?? '')) end(true); else if (!e.candidate) end(false); }; c.createDataChannel('x'); c.setLocalDescription().catch(() => end(false)); } catch { end(false); }
});

export function createRelay(options = {}) {
  let last = null, at = -1e9, busy = null; // last: the settings that work, or null
  const check = () => busy ??= performance.now() - at < (last ? GOOD : BAD) ? Promise.resolve(last).finally(() => busy = null) : (async () => { const list = options.relay ?? await servers(), ok = list.length > 0 && await works(list); last = ok ? { iceServers: list, iceTransportPolicy: 'relay', sdpSemantics: 'unified-plan' } : null; at = performance.now(); return last; })().finally(() => busy = null);
  return { check, get state() { return performance.now() - at > (last ? GOOD : BAD) * 2 ? '' : last ? 'on' : 'off'; } }; // '' when nobody has looked lately
}

// The last check before anything leaves for another player: only the relay's addresses may be in it. Some browsers write your own one behind the relay's
const bare = s => s.replace(/ raddr \S+ rport \d+/g, ' raddr 0.0.0.0 rport 9'), relayed = s => / typ relay/.test(s);
export function clean(m) { // false: do not send it at all
  const p = m?.payload; if (!p) return true; const c = p.candidate; if (c && typeof c.candidate === 'string') { if (c.candidate && !relayed(c.candidate)) return false; p.candidate = { candidate: bare(c.candidate), sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex, usernameFragment: c.usernameFragment }; }
  if (typeof p.sdp?.sdp === 'string') p.sdp = { type: p.sdp.type, sdp: p.sdp.sdp.split('\r\n').filter(l => !l.startsWith('a=candidate') || relayed(l)).map(l => l.startsWith('c=IN') ? 'c=IN IP4 0.0.0.0' : l.startsWith('a=rtcp:') ? 'a=rtcp:9 IN IP4 0.0.0.0' : bare(l)).join('\r\n') }; return true;
}
export function guard(peer) { const s = peer.socket, send = s.send.bind(s); s.send = m => { if (clean(m)) send(m); }; return peer; }
