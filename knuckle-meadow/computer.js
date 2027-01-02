// The little computer by the start: type a 2-digit code with your fingertips to play with a friend.
import * as THREE from 'three';
import { height } from './world.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { PI, abs, min, max } = Math;

export function makeComputer(scene, net, play, at = [1.95, .55]) {
  const g = new THREE.Group(); g.name = 'Computer'; g.position.set(at[0], height(...at), at[1]); g.rotation.y = Math.atan2(0 - at[0], 2.5 - at[1]); scene.add(g);
  const mat = (c, r = .6) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), beige = mat('#d9cfb4'), dark = mat('#2b2f33', .4), oak = mat('#a9743f'), box = (w, h, d, x, y, z, m, rx = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  box(.92, .05, .5, 0, .6, 0, oak); for (const x of [-.4, .4]) box(.06, .9, .4, x, .14, 0, oak);
  box(.5, .4, .3, 0, .95, -.08, beige); box(.34, .28, .2, 0, .94, -.27, beige); box(.45, .345, .02, 0, .96, .072, dark); box(.24, .14, .2, 0, .69, -.08, beige);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const x = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const scr = new THREE.Mesh(new THREE.PlaneGeometry(.41, .3075), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, .96, .084); g.add(scr);
  /* keys on a sloped pad in front */
  const pad = new THREE.Group(); pad.position.set(0, .655, .2); pad.rotation.x = .32; g.add(pad); { const q = new THREE.Mesh(new THREE.BoxGeometry(.66, .035, .27), beige); q.castShadow = q.receiveShadow = true; pad.add(q); }
  const label = (t, bg, fg) => { const c = document.createElement('canvas'); c.width = t.length > 2 ? 256 : 128; c.height = 128; const k = c.getContext('2d'); k.fillStyle = bg; k.fillRect(0, 0, c.width, 128); k.fillStyle = fg; k.font = `${t.length > 2 ? 74 : 92}px "Lilita One", Impact, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(t, c.width / 2, 70); const e = new THREE.CanvasTexture(c); e.colorSpace = THREE.SRGBColorSpace; return e; };
  const keys = [], key = (t, px, pz, w, bg = '#f4eeda', fg = '#2b2f33') => { const s = new THREE.MeshStandardMaterial({ color: bg, roughness: .55 }), top = new THREE.MeshStandardMaterial({ map: label(t, bg, fg), roughness: .55 }), m = new THREE.Mesh(new THREE.BoxGeometry(w, .03, .066), [s, s, top, s, s, s]); m.position.set(px, .03, pz); m.castShadow = true; pad.add(m); keys.push({ t, m, w, down: 0, in: false }); };
  '12345'.split('').forEach((t, i) => key(t, -.275 + i * .076, -.085, .066)); '67890'.split('').forEach((t, i) => key(t, -.275 + i * .076, -.008, .066)); key('DEL', -.237, .072, .142, '#c9bfa2');
  key('HOST', .2, -.085, .19, '#f0b21c', '#33240a'); key('JOIN', .2, -.008, .19, '#3e9b4f', '#ffffff'); key('LEAVE', .2, .072, .19, '#b5332e', '#ffffff'); key('LOCK', -.055, .072, .19, '#3f6f96', '#ffffff');
  let asked = -1, typed = '', note = '', dots = 0; const WHY = { none: 'No room with that code', lock: 'The host locked that room', kick: 'The host removed you', slow: 'Could not reach it, try again', full: 'That room is full', old: 'Both of you: reload the page', left: 'Your friend left', lib: 'Only works on the live page', net: 'No connection, try again' };
  function draw() {
    x.fillStyle = '#06251a'; x.fillRect(0, 0, 512, 384); x.fillStyle = '#0a3324'; for (let y = 0; y < 384; y += 6) x.fillRect(0, y, 512, 2); const T = (s, y, px, c = '#8dffb0') => { x.fillStyle = c; x.font = `${px}px "Lilita One", Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 256, y); };
    if (net.state === 'busy') { T(net.host || !net.code ? 'Making a code' : 'Calling ' + net.code, 160, 50); T('. '.repeat(1 + dots % 4), 230, 60); }
    else if (net.state === 'wait') { T('YOUR CODE', 50, 40); T(net.code, 150, 150, '#ffe07a'); T('Up to 3 friends type it', 256, 34); T('on their own computers', 296, 34); T(net.locked ? 'LOCKED: nobody can join' : 'Press LOCK to shut the door', 350, 28, net.locked ? '#ffb199' : '#5fc98a'); }
    else if (net.state === 'on') {
      T(net.host ? 'ROOM ' + net.code : 'CONNECTED', 42, 46, '#ffe07a'); T(`${net.players.length + 1} of 4 players`, 92, 32);
      if (net.host) { net.players.forEach((p, i) => T(asked === p ? `Press ${p + 1} again to remove` : `${p + 1}: player ${p + 1}${net.furOf?.(p) ? ', ' + net.furOf(p) : ''}`, 142 + i * 38, 32, asked === p ? '#ffb199' : '#8dffb0')); T('Press a number to remove them', 262, 28, '#5fc98a'); T(net.locked ? 'LOCKED: nobody else can join' : 'OPEN: press LOCK to shut it', 300, 30, net.locked ? '#ffe07a' : '#8dffb0'); }
      else { T('Playing together', 170, 42); T('LEAVE ends it', 230, 32); } T(net.hidden ? 'Addresses hidden by a relay' : 'Direct connection, no relay free', 352, 26, '#5fc98a');
    }
    else { T('PLAY WITH A FRIEND', 52, 46); T((typed + '__').slice(0, 2).split('').join(' '), 160, 120, '#ffe07a'); T(note || 'Press HOST for a code', 262, 36, note ? '#ffb199' : '#8dffb0'); T('or type theirs, then JOIN', 312, 34); }
    tex.needsUpdate = true;
  }
  function press(t) {
    const k = keys.find(k => k.t === t); if (!k) return; k.down = 1; play('key', 1); note = '';
    if (t === 'HOST') { typed = ''; if (net.state === 'off') net.host(); } else if (t === 'LEAVE') { typed = ''; if (net.state !== 'off') net.leave(); } else if (t === 'JOIN') { if (net.state === 'off' || net.state === 'wait') { if (typed.length === 2) net.join(typed); else note = 'Type 2 numbers first'; } } else if (t === 'LOCK') { if (net.host && net.state !== 'off') net.lock(); else note = 'Only for the host'; } else if (net.state === 'on' && net.host && /\d/.test(t)) { const p = +t - 1; if (net.players.includes(p)) { if (asked === p) { asked = -1; net.kick(p); } else asked = p; } } else if (t === 'DEL') typed = typed.slice(0, -1); else if (net.state === 'off') typed = (typed.length > 1 ? '' : typed) + t; draw();
  }
  const l = V(), inv = new THREE.Matrix4(), ray = new THREE.Raycaster(); g.updateMatrixWorld(true); draw(); document.fonts?.load('40px "Lilita One"').then(() => { draw(); }).catch(() => { });
  return {
    group: g, spot: g.position.clone().setY(g.position.y + .7), keys, press, get typed() { return typed; },
    status() { note = net.state === 'off' ? WHY[net.why] || '' : ''; if (net.state === 'on') typed = ''; if (net.state === 'on') play('chime', 1); draw(); },
    /** Real fingertips: pressed when one goes down into a key. */
    touch(tips) { inv.copy(pad.matrixWorld).invert(); let hit = null; for (const k of keys) { let in_ = false; for (const [i, p] of tips.entries()) { l.copy(p).applyMatrix4(inv); if (abs(l.x - k.m.position.x) < k.w / 2 && abs(l.z - k.m.position.z) < .035 && l.y < .052 && l.y > -.03) { in_ = true; if (!k.in) hit = { t: k.t, i }; } } k.in = in_; } if (hit) press(hit.t); return hit; },
    aim(o, d, from) { if (g.position.distanceTo(from) > 2.4) return null; ray.set(o, d); ray.far = 12; const h = ray.intersectObjects(keys.map(k => k.m), false)[0]; return h ? { t: keys.find(k => k.m === h.object).t, p: h.point } : null; },
    update(dt, clock) { for (const k of keys) { k.down = max(0, k.down - dt * 5); k.m.position.y = .03 - .012 * min(1, k.down * 1.5 + (k.in ? 1 : 0)); } if (net.state === 'busy' && (clock * 3 | 0) !== dots) { dots = clock * 3 | 0; draw(); } }
  };
}
