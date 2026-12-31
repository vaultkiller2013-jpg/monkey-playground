// MonkeyOS 64: the software on the in-game computer. Draws to a canvas that is shown on the 3D screen.
// Coordinates are always 640 x 480, whatever the canvas resolution.
import { LOBBIES, SEATS, isLobby, roomName, knows, agree } from './lobbies.js';
const W = 640, H = 480, SS = 1.6;
const GREY = '#c3c3c3', TEAL = '#0b7f7c', NAVY = '#0a1f8f', INK = '#111';
export const DEFAULT = { fur: '#2fa82a', skin: '#8f9696' };
const FURS = ['#2fa82a', '#8c9694', '#d9dee3', '#26282c', '#6b3f1d', '#e8741c', '#f2c414', '#d92b2b', '#ff6fb5', '#8a3fe0', '#2468e5', '#1fc8d8'];
const FACES = ['#8f9696', '#46494c', '#1d1e20', '#d8d8d8', '#e0b08a', '#b07850', '#6d4530', '#f0d060', '#e07a8c', '#9a7be0', '#6fa8e8', '#8fd08a'];
const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const cleanName = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/^ +/, '').slice(0, 12);

// ---- volumes: whole numbers from 0 to 10, where 5 is normal
export const LOUD = { volume: 5, music: 5, voices: 5 }, cleanLoud = (n, d = 5) => Number.isInteger(n) && n >= 0 && n <= 10 ? n : d, loudness = n => (n / 5) ** 1.5;

// ---- sound: every effect is synthesised, nothing is sampled
function makeSound(me) {
  let ac, out;
  const note = (f, at, len, vol, type = 'triangle', to) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.04, len * .3)); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
  };
  const FX = {
    click: () => note(1500, 0, .035, .06, 'square', 700), key: () => note(420, 0, .04, .05, 'square', 260), post: () => note(988, 0, .14, .06, 'square'),
    on: () => note(60, 0, .5, .25, 'sine', 170), chime: () => { [[233, 0], [349, .16], [466, .32], [587, .5], [880, .78], [698, 1.05]].forEach(([f, t]) => { note(f, t, 2.1, .1); note(f * 2.003, t, 1.3, .03, 'sine'); }); note(116.5, 0, 3.1, .14, 'sine'); note(174.6, .5, 2.7, .08, 'sine'); },
    join: () => { note(523, 0, .12, .1); note(784, .1, .25, .1); }, leave: () => { note(523, 0, .12, .08); note(349, .1, .25, .08); }, tap: () => note(150, 0, .07, .16, 'triangle', 70), bad: () => note(196, 0, .22, .09, 'square', 150),
  };
  return k => { if (!me.sound) return; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.connect(ac.destination); } out.gain.value = .8 * loudness(me.volume); if (ac.state === 'suspended') ac.resume().catch(() => {}); FX[k](); } catch { /* no audio here */ } };
}

// ---- the spinning block monkey on the startup screen
const FACE = ['..FFFFF..', '.FFFFFFF.', 'EFSSFSSFE', 'EFSKSKSFE', '.FSSSSSF.', '.FSNSNSF.', '.FSKKKSF.', '..SSSSS..'];
const cubes = new Map();
FACE.forEach((row, r) => [...row].forEach((c, x) => {
  if (c === '.') return; const put = (z, k) => cubes.set([x, r, z].join(), { x: x - 4, y: 3.5 - r, z: z - 2, k });
  if (c === 'E') { put(2, 'S'); return; }
  const muzzle = r > 3 && c !== 'F'; for (let z = 0; z < 5; z++) put(z, 'F'); put(4, c === 'F' ? 'F' : muzzle ? 'S' : c); if (muzzle) put(5, c);
}));
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(n => { const a = n[0] ? [0, 1, 0] : [1, 0, 0], b = n[2] ? [0, 1, 0] : [0, 0, 1]; return { n, c: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => n.map((v, q) => (v + a[q] * i + b[q] * j) / 2)) }; });
const quads = []; for (const [id, c] of cubes) { const [x, r, z] = id.split(',').map(Number); for (const s of SIDES) if (!cubes.has([x + s.n[0], r - s.n[1], z + s.n[2]].join())) quads.push({ k: c.k, n: s.n, p: s.c.map(q => [q[0] + c.x, q[1] + c.y, q[2] + c.z]) }); }

export function createOS({ me, coins, xp, net, baby, voice, canvas = document.createElement('canvas'), onExit, onColor, onSave, say, calm }) {
  canvas.width = W * SS; canvas.height = H * SS; const g = canvas.getContext('2d'), sfx = makeSound(me);
  const S = { phase: 'off', t: 0, win: 'welcome', code: '', part: 'fur', focus: null, drag: null, hover: null, preview: null, fired: 0 };
  document.fonts?.load('30px VT323').catch(() => {});
  let hits = [], down = null;
  const font = (px, bold, mono) => { g.font = mono ? `${px}px VT323, "Courier New", monospace` : `${bold ? 'bold ' : ''}${px}px Tahoma, "DejaVu Sans", Verdana, Arial, sans-serif`; };
  const text = (s, x, y, px = 16, o = {}) => { font(px, o.bold, o.mono); g.fillStyle = o.color || INK; g.textAlign = o.align || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y, o.max); };
  const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const bevel = (x, y, w, h, sunk, face = GREY) => { box(x, y, w, h, sunk ? '#7c7c7c' : '#fff'); box(x + 2, y + 2, w - 2, h - 2, sunk ? '#fff' : '#444'); box(x + 2, y + 2, w - 4, h - 4, sunk ? '#2a2a2a' : '#8b8b8b'); box(x + (sunk ? 4 : 2), y + (sunk ? 4 : 2), w - 6, h - 6, face); };
  const ring = (id, x, y, w, h) => { if (S.focus !== id) return; g.strokeStyle = INK; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.setLineDash([]); };
  function btn(id, x, y, w, h, label, fn, o = {}) {
    const press = down === id || o.on; bevel(x, y, w, h, press, o.face || (o.on ? '#e6e6e6' : S.hover === id && !o.off ? '#d2d2d2' : GREY));
    const d = press ? 1.5 : 0; if (label) text(label, x + w / 2 + d, y + h / 2 + 1 + d, o.px || 16, { align: 'center', bold: o.bold ?? true, color: o.off ? '#858585' : o.ink, max: w - 12 }); ring(id, x, y, w, h);
    if (!o.off) hits.push({ id, x, y, w, h, fn, label: o.say || label, quiet: o.quiet });
  }
  function win(title, x, y, w, h) { box(x + 5, y + 6, w, h, '#0004'); bevel(x, y, w, h); const k = g.createLinearGradient(x, 0, x + w, 0); k.addColorStop(0, NAVY); k.addColorStop(1, '#2f83d6'); g.fillStyle = k; g.fillRect(x + 5, y + 5, w - 11, 32); text(title, x + 15, y + 22, 17, { bold: true, color: '#fff' }); btn('close', x + w - 43, y + 8, 34, 27, '×', () => open('welcome'), { px: 21, say: 'Close window' }); }
  const open = w => { S.win = w; S.focus = null; if (w === 'online') S.code = ''; say?.({ welcome: 'Desktop', online: 'Play online', lobbies: 'Public lobbies', color: 'Color my monkey', name: 'Change name', baby: 'Name the baby monkey', settings: 'Settings' }[w]); };
  function keypad(x, y, type, extra) { ROWS.forEach((r, j) => [...r].forEach((c, i) => btn('k' + c, x + i * 48, y + j * 43, 46, 41, c, () => type(c), { px: 18, quiet: true }))); btn('kdel', x + 9 * 48, y + 86, 46, 41, '←', () => type('<'), { px: 20, say: 'Delete', quiet: true }); extra(x + 7 * 48, y + 129, 142, 41); }
  const typeCode = c => { sfx('key'); S.code = c === '<' ? S.code.slice(0, -1) : cleanCode(S.code + c); if (net.state.error) net.state.error = ''; };
  const typeName = c => { sfx('key'); me.name = c === '<' ? me.name.slice(0, -1) : cleanName(me.name + c); onSave(); };
  const typeBaby = c => { sfx('key'); baby.rename(c === '<' ? baby.name.slice(0, -1) : baby.name + c); }, named = () => { if (baby.name) { baby.onNamed(); sfx('join'); } open('welcome'); };
  const field = (s, x, y, w, h, px) => { bevel(x, y, w, h, true, '#fff'); text(s + (S.t % 1 < .55 ? '▏' : ' '), x + w / 2, y + h / 2 + 2, px, { align: 'center', bold: true }); };

  // ---- pictures
  function monkeyFace(x, y, s) { FACE.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') box(x + i * s, y + j * s, s + .3, s + .3, { F: me.fur, S: me.skin, E: me.skin, K: '#141414', N: '#141414' }[c]); })); }
  const ICON = {
    online: (x, y) => { for (const [a, b] of [[0, 0], [22, 16]]) { bevel(x + a, y + b, 28, 22); box(x + a + 5, y + b + 5, 17, 11, '#28d17c'); box(x + a + 8, y + b + 22, 12, 4, '#777'); } },
    color: (x, y) => { box(x + 4, y + 6, 40, 34, '#b9793f'); ['#d92b2b', '#f2c414', '#2fa82a', '#2468e5', '#8a3fe0', '#fff'].forEach((c, i) => box(x + 9 + (i % 3) * 11, y + 12 + (i > 2 ? 13 : 0), 8, 9, c)); },
    name: (x, y) => { box(x + 4, y + 6, 42, 34, '#fff'); box(x + 4, y + 6, 42, 10, '#d92b2b'); monkeyFace(x + 9, y + 19, 2.1); box(x + 31, y + 22, 11, 3, INK); box(x + 31, y + 29, 11, 3, INK); },
    baby: (x, y) => { [...FACE].forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') box(x + 6 + i * 4, y + 9 + j * 4, 4.3, 4.3, { F: '#c98a45', S: '#f0d3b0', E: '#f0d3b0', K: '#141414', N: '#141414' }[c]); })); box(x + 17, y + 3, 4, 7, '#c98a45'); box(x + 23, y + 1, 4, 9, '#c98a45'); },
    go: (x, y) => { box(x + 20, y + 22, 9, 22, '#6b3f1d'); for (const [a, b, r] of [[24, 14, 14], [12, 20, 10], [37, 20, 10]]) { g.fillStyle = '#38b52f'; g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill(); } },
  };
  function icon(id, y, label, fn) { if (S.hover === 'i' + id || S.focus === 'i' + id) box(14, y - 4, 92, 82, '#ffffff33'); ICON[id](35, y); text(label, 60, y + 60, 15, { align: 'center', color: '#fff', bold: true }); hits.push({ id: 'i' + id, x: 12, y: y - 6, w: 96, h: 82, fn, label }); }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  function headLogo(cx, cy, s, a) {
    const ca = Math.cos(a), sa = Math.sin(a), T = .22, ct = Math.cos(T), st = Math.sin(T), rot = ([x, y, z]) => { const X = x * ca + z * sa, Z = -x * sa + z * ca; return [X, y * ct - Z * st, y * st + Z * ct]; };
    const col = { F: rgb(me.fur), S: rgb(me.skin), K: [22, 22, 24], N: [22, 22, 24] };
    quads.map(q => { const p = q.p.map(rot), n = rot(q.n), z = (p[0][2] + p[2][2]) / 2; return { p, n, z, k: q.k }; }).filter(q => q.n[0] * -(q.p[0][0]) + q.n[1] * -(q.p[0][1]) + q.n[2] * (26 - q.p[0][2]) > 0).sort((m, n) => m.z - n.z).forEach(q => {
      const l = .55 + .5 * Math.max(0, q.n[0] * -.35 + q.n[1] * .65 + q.n[2] * .68); g.fillStyle = g.strokeStyle = hex(col[q.k].map(v => v * l + 14)); g.lineWidth = .8; g.beginPath(); q.p.forEach((p, i) => { const f = 26 / (26 - p[2]) * s; g[i ? 'lineTo' : 'moveTo'](cx + p[0] * f, cy - p[1] * f); }); g.closePath(); g.fill(); g.stroke();
    });
  }

  // ---- startup
  const BIOS = ['JUNGLE BIOS v6.4   64-BIT', '', 'Processor ......... BANANA 64 at 93 MHz', '@', 'Tree controller ... OK', 'Long arms ......... 2 found', 'Legs .............. not found (normal)', '', 'Starting MonkeyOS 64...'];
  const once = (n, fx) => { if (S.fired < n) { S.fired = n; sfx(fx); } };
  function boot() {
    const t = S.t; box(0, 0, W, H, '#000');
    if (t < .5) { const k = Math.min(1, t / .3); box(W / 2 * (1 - k), H / 2 - 2, W * k, 4, '#dff'); return; }
    if (t < 3.1) { once(1, 'post'); const n = Math.floor((t - .5) / .24); monkeyFace(560, 26, 6); BIOS.slice(0, n + 1).forEach((l, i) => text(l === '@' ? `Memory ............ ${Math.min(65536, Math.floor((t - 1.2) * 72000 / 64) * 64).toLocaleString('en-US')}K${t > 2.1 ? ' OK' : ''}` : l, 30, 44 + i * 30, 27, { mono: true, color: '#d6ded6' })); if (t % .5 < .3) box(30, 34 + Math.min(n + 1, BIOS.length) * 30, 13, 20, '#d6ded6'); return; }
    once(2, 'chime'); const u = t - 3.1, sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1c5fc4'); sky.addColorStop(1, '#a8dcf6'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffffb8'; [[60, 90, 1], [420, 60, 1.3], [250, 180, .8], [560, 210, 1], [90, 270, 1.2], [400, 300, 1.1]].forEach(([x, y, s], i) => { const X = (x + (calm ? 0 : u * (9 + i * 2))) % 760 - 60; for (const [a, b, r] of [[0, 0, 24], [26, -12, 30], [58, -4, 26], [84, 4, 18]]) { g.beginPath(); g.arc(X + a * s, y + b * s, r * s, 0, 7); g.fill(); } });
    const e = calm ? 1 : 1 - Math.pow(1 - Math.min(1, u / 1.4), 3); headLogo(W / 2, 168, 23 * (.15 + .85 * e), calm ? -.45 : (1 - e) * -9 - .45 + Math.sin(u * 1.4) * .35 * e);
    const y = 338; if (u > .7) { g.save(); g.globalAlpha = Math.min(1, (u - .7) / .5); font(56, true); const a = g.measureText('MonkeyOS').width, b = g.measureText('64').width, x = (W - a - b - 14) / 2; text('MonkeyOS', x + 3, y + 3, 56, { bold: true, color: '#0a2a5c' }); text('MonkeyOS', x, y, 56, { bold: true, color: '#fff' }); text('64', x + a + 17, y + 3, 56, { bold: true, color: '#0a2a5c' }); text('64', x + a + 14, y, 56, { bold: true, color: '#ffd21f' }); g.restore(); }
    bevel(170, 404, 300, 26, true, '#0a2a5c'); const n = Math.floor(Math.min(1, u / 3.3) * 18); for (let i = 0; i < n; i++) box(177 + i * 16, 411, 13, 13, ['#d92b2b', '#f2c414', '#38b52f', '#3f8cff'][i % 4]);
    if (u > 3.6) desk();
  }
  const desk = () => { S.phase = 'desk'; say?.('MonkeyOS 64 is ready. Use Tab and Enter, or click.'); };

  // ---- windows
  const X = 124, WW = 502;
  function welcome() {
    win('Welcome', X, 18, WW, 400); text('Version ' + (window.VERSION ?? '?'), X + WW - 56, 40, 14, { align: 'right', color: '#fff' }); monkeyFace(X + 28, 78, 11); text('Hi, ' + (me.name || 'MONKEY') + '!', X + 152, 98, 27, { bold: true, max: 330 }); text(net.state.code ? isLobby(net.state.code) ? `You are in the ${roomName(net.state.code)}.` : `You are in room ${net.state.code}.` : 'Enter the same code as your', X + 152, 136, 17); text(net.state.code ? isLobby(net.state.code) ? 'Anybody can join you there.' : 'Your friends can type it in to join you.' : 'friends to play together.', X + 152, 159, 17); text(`${coins().toLocaleString('en-US')} coins`, X + 28, 180, 14, { bold: true, color: '#8a5a00', max: 120 }); { const n = xp.now; text(`Player level ${n.level}`, X + 152, 182, 14, { bold: true, color: NAVY, max: 110 }); bevel(X + 268, 174, 100, 14, true, '#fff'); box(X + 270, 176, 96 * (n.top ? 1 : n.left / n.need), 10, '#f2c414'); text(n.top ? 'Highest level' : `${n.left} of ${n.need} XP`, X + 476, 182, 14, { align: 'right', max: 104 }); }
    if (net.state.code || !net.lobbies) btn('w1', X + 26, 194, 450, 62, net.state.code ? 'Room and players' : 'Play online', () => open('online'), { px: 23 }); else { btn('w1', X + 26, 194, 220, 62, 'Play with friends', () => open('online'), { px: 20 }); btn('w0', X + 256, 194, 220, 62, 'Public lobbies', () => open('lobbies'), { px: 20 }); }
    btn('w2', X + 26, 266, 138, 62, 'My colors', () => open('color'), { px: 17 }); btn('w3', X + 174, 266, 138, 62, 'My name', () => open('name'), { px: 17 }); btn('w4', X + 322, 266, 154, 62, baby.name ? 'Rename the baby' : 'Name the baby', () => open('baby'), { px: 17 });
    btn('w5', X + 26, 338, 138, 62, 'Settings', () => open('settings'), { px: 17 }); btn('go', X + 174, 338, 302, 62, net.state.code ? 'Go play' : 'Play alone', onExit, { px: 23, face: S.hover === 'go' ? '#ffe066' : '#ffd21f' });
  }
  function online() {
    const n = net.state, all = isLobby(n.code); win(n.code ? roomName(n.code) : 'Play online', X, 18, WW, 400);
    if (n.code) {
      text(all ? 'Public lobby' : 'Room code', X + 24, 76, 16); text(all ? roomName(n.code).split(' ')[0] : n.code, X + 24, 112, all ? 40 : 48, { bold: true, color: NAVY, max: 220 }); text(net.locked ? 'This room is locked.' : all ? 'Your microphone starts off.' : 'Friends type this code', X + 478, 98, 16, { align: 'right' }); text(net.locked ? 'Nobody new can join.' : all ? 'Report or block: press P, or Y in VR' : 'on their computer to join.', X + 478, 120, all ? 14 : 16, { align: 'right' });
      if (net.exposed) text('The relay is down. Players here can see your IP address.', X + 478, 74, 13, { align: 'right', color: '#b01010', max: 350 });
      bevel(X + 22, 146, 458, 194, true, '#fff'); n.players.slice(0, 10).forEach((p, i) => { const x = X + 40 + (i % 2) * 224, y = 170 + (i >> 1) * 34; box(x, y - 11, 22, 22, INK); box(x + 2, y - 9, 18, 18, p.fur); const V = voice(), off = p.id && V.muted.has(p.id); text(p.name + (p.me ? ' (you)' : off ? ' (muted)' : ''), x + 32, y + 1, 16, { bold: p.me, max: 158, color: off ? '#b01010' : INK }); const l = p.me ? V.S.level : off ? 0 : V.level(p.id); for (let j = 0; j < 3; j++) if (l > .08 + j * .27) box(x + 194 + j * 6, y + 7 - j * 4, 4, 5 + j * 4, '#38b52f');
        if (p.id) { ring('p' + p.id, x - 6, y - 16, 224, 32); hits.push({ id: 'p' + p.id, x: x - 6, y: y - 16, w: 224, h: 32, fn: () => V.mute(p.id), label: (off ? 'Unmute ' : 'Mute ') + p.name }); } });
      if (n.players.length > 1 && n.players.length < 9 && !n.lost) text('Press a name to mute that player.', X + 251, 326, 14, { align: 'center', color: '#555' });
      if (n.players.length > 10) text(`and ${n.players.length - 10} more`, X + 466, 330, 13, { align: 'right' }); else if (n.players.length < 2) text('Nobody else is here yet.', X + 251, 250, 17, { align: 'center', color: '#555' }); if (n.lost) text('Lost connection. Reconnecting…', X + 251, 326, 15, { align: 'center', color: '#b01010' });
      btn('leave', X + 22, 350, 140, 54, all ? 'Leave lobby' : 'Leave room', () => { net.leave(); sfx('leave'); }, { px: 16 }); if (net.hosting) btn('lock', X + 172, 350, 140, 54, net.locked ? 'Unlock room' : 'Lock room', () => { net.lock(); sfx('click'); }, { px: 16 }); btn('go', X + (net.hosting ? 322 : 212), 350, net.hosting ? 158 : 268, 54, 'Go play', onExit, { px: 21, face: S.hover === 'go' ? '#ffe066' : '#ffd21f' }); return;
    }
    field(S.code, X + 10, 62, 232, 56, 32); const busy = n.status === 'joining', off = busy || n.status !== 'ready';
    btn('join', X + 250, 62, 118, 56, 'Join', join, { px: 21, off: off || S.code.length < 3 }); btn('new', X + 374, 62, 118, 56, 'New code', () => { net.make(); }, { off });
    const msg = busy ? 'Joining…' : n.error || { connecting: 'Dialing up the jungle…', none: 'Online play is not available here.' }[n.status] || 'Type a friend\'s code, or make a new one.'; text(msg, X + WW / 2, 137, 15, { align: 'center', color: n.error || n.status === 'none' ? '#b01010' : INK, max: 470 });
    net.sniff?.(); if (net.exposed) text('The relay is down, so players in your room can see your IP address.', X + WW / 2, 157, 14, { align: 'center', color: '#b01010', max: 470 });
    if (n.status === 'none') text('Open the game while signed in to Claude, with an invite to it.', X + WW / 2, 157, 14, { align: 'center', max: 470 });
    keypad(X + 11, 168, typeCode, (x, y, w, h) => btn('kclr', x, y, w, h, 'Clear', () => { sfx('key'); S.code = ''; }, { quiet: true }));
    if (net.lobbies) btn('public', X + 11, 350, 478, 54, 'Public lobbies', () => open('lobbies'), { off: busy, px: 18 }); else if (n.open) btn('public', X + 11, 350, 478, 54, 'Join the public jungle', () => net.join('PUBLIC'), { off, px: 18 });
  }
  function lobbies() {
    const n = net.state; if (n.code) { online(); return; } win('Public lobbies', X, 18, WW, 400);
    if (!knows()) {
      text('Before you play with strangers', X + 24, 78, 20, { bold: true, color: NAVY });
      ['Anybody can join a public lobby, also people you do not know.', 'Players connect through a relay, so others in the lobby', 'do not see your internet (IP) address.', 'Your microphone starts off, but you can hear the others.', 'Never tell anyone your real name, school or where you live.', 'If somebody is mean, mute, report or block them on the', 'leaderboard: press P, or Y on the left controller in VR.', 'If you are under 18, ask a parent before you join.'].forEach((s, i) => { const y = 112 + i * 27; if (![2, 6].includes(i)) box(X + 26, y - 3, 6, 6, '#d92b2b'); text(s, X + 42, y, 15, { max: 440 }); });
      btn('back', X + 11, 350, 200, 54, 'No thanks', () => open('welcome'), { px: 17 }); btn('agree', X + 221, 350, 268, 54, 'I understand', agree, { px: 20, face: S.hover === 'agree' ? '#ffe066' : '#ffd21f' }); return;
    }
    const counts = net.peek(!S.far), busy = n.status === 'joining' || net.finding, off = busy || n.status !== 'ready', sum = [...counts.values()].reduce((a, b) => a + b, 0);
    text(n.status === 'joining' ? 'Joining…' : net.finding ? 'Looking for players…' : n.error || (counts.size < LOBBIES.length ? 'Counting the players…' : sum ? `${sum} ${sum === 1 ? 'player is' : 'players are'} in the lobbies right now.` : 'Nobody is in a lobby right now. Be the first!'), X + WW / 2, 72, 15, { align: 'center', color: !busy && n.error ? '#b01010' : INK, max: 470 });
    LOBBIES.forEach(([code, name], i) => { const x = X + 11 + (i % 2) * 243, y = 92 + (i >> 1) * 84, k = counts.get(code), full = k >= SEATS; btn('l' + i, x, y, 235, 76, '', () => net.join(code), { off: off || full, say: `${name} lobby, ${k ?? 'unknown'} of ${SEATS} players` });
      const ink = off || full ? '#858585' : INK; text(name, x + 16, y + 26, 19, { bold: true, color: ink, max: 130 }); text(k === undefined ? '…' : full ? 'Full' : `${k} / ${SEATS}`, x + 219, y + 26, 17, { align: 'right', bold: true, color: ink }); for (let j = 0; j < SEATS; j++) box(x + 16 + j * 17, y + 48, 14, 12, j < (k ?? 0) ? full ? '#d92b2b' : '#38b52f' : '#9b9b9b'); });
    btn('back', X + 11, 350, 140, 54, 'Back', () => { net.stopFinding(); open('welcome'); }, { px: 17 }); btn('quick', X + 161, 350, 328, 54, 'Quick join', () => { net.quick(); }, { off, px: 21, face: S.hover === 'quick' && !off ? '#ffe066' : '#ffd21f' });
  }
  const join = () => { if (S.code.length < 3) { sfx('bad'); net.state.error = 'Codes are 3 to 6 letters or numbers.'; } else if (isLobby(S.code) && net.lobbies) open('lobbies'); else if (net.state.status === 'ready') net.join(S.code); };
  function color() {
    win('Color my monkey', X, 18, WW, 400); bevel(X + 14, 66, 200, 280, true, '#7fc4e8');
    if (S.preview) g.drawImage(S.preview, X + 18, 70, 192, 272); else monkeyFace(X + 60, 150, 12);
    btn('pf', X + 226, 64, 124, 44, 'Fur', () => S.part = 'fur', { on: S.part === 'fur' }); btn('ps', X + 356, 64, 132, 44, 'Face and belly', () => S.part = 'skin', { on: S.part === 'skin', px: 15 });
    const k = S.part, set = h => { me[k] = h; onColor(); }, c = rgb(me[k]);
    (k === 'fur' ? FURS : FACES).forEach((h, i) => { const x = X + 226 + (i % 6) * 44, y = 116 + (i / 6 | 0) * 44, on = me[k] === h; bevel(x, y, 42, 42, on, h); ring('c' + i, x, y, 42, 42); if (on) box(x + 16, y + 16, 10, 10, '#fff'), box(x + 18, y + 18, 6, 6, '#000'); hits.push({ id: 'c' + i, x, y, w: 42, h: 42, fn: () => set(h), label: 'Color ' + (i + 1) }); });
    ['Red', 'Green', 'Blue'].forEach((n, i) => { const x = X + 292, y = 212 + i * 46, w = 150; text(n, X + 228, y + 22, 15, { bold: true }); bevel(x, y + 17, w, 11, true, ['#d92b2b', '#38b52f', '#3f6cff'][i]); const p = x + c[i] / 255 * (w - 18); bevel(p, y + 4, 18, 36); if (S.focus === 's' + i) ring('s' + i, p - 4, y, 26, 44); text(c[i], X + 486, y + 22, 15, { align: 'right' });
      const mv = q => { const d = rgb(me[k]); d[i] = Math.max(0, Math.min(255, q)); set(hex(d)); }; hits.push({ id: 's' + i, x: x - 8, y, w: w + 16, h: 44, label: `${n} ${c[i]}`, drag: px => mv((px - x - 9) / (w - 18) * 255), nudge: d => mv(rgb(me[k])[i] + d * 8) }); });
    btn('reset', X + 14, 354, 200, 50, 'Original colors', () => { me.fur = DEFAULT.fur; me.skin = DEFAULT.skin; onColor(); }); btn('done', X + 226, 354, 262, 50, 'Done', () => open('welcome'), { px: 20, face: S.hover === 'done' ? '#ffe066' : '#ffd21f' });
  }
  function nameWin() { win('Change my name', X, 18, WW, 400); field(me.name, X + 11, 64, 478, 60, 32); text('Other players see this above your head.', X + WW / 2, 145, 15, { align: 'center' }); keypad(X + 11, 168, typeName, (x, y, w, h) => btn('ksp', x, y, w, h, 'Space', () => typeName(' '), { quiet: true })); btn('done', X + 11, 350, 478, 54, 'Done', () => open('welcome'), { px: 20, face: S.hover === 'done' ? '#ffe066' : '#ffd21f' }); }
  function babyWin() { win('Name the baby monkey', X, 18, WW, 400); field(baby.name, X + 11, 64, 478, 60, 32); text(net.state.code ? 'Everyone in your room will see his new name.' : 'He lives here in the facility. Look for him walking around!', X + WW / 2, 145, 15, { align: 'center', max: 470 }); keypad(X + 11, 168, typeBaby, (x, y, w, h) => btn('ksp', x, y, w, h, 'Space', () => typeBaby(' '), { quiet: true })); btn('done', X + 11, 350, 478, 54, 'Done', named, { px: 20, face: S.hover === 'done' ? '#ffe066' : '#ffd21f' }); }
  // Each row is − bar +. The bar can be dragged too.
  const turn = (k, n) => { n = Math.max(0, Math.min(10, n)); if (n === me[k]) return; me[k] = n; sfx('key'); onSave(); };
  function dial(i, k, label, color) {
    const y = 58 + i * 94, n = me[k], x = X + 88, w = 326; text(label, X + 16, y + 14, 18, { bold: true }); text(n ? n === 5 ? 'Normal' : n * 10 + '%' : 'Off', X + 486, y + 14, 16, { align: 'right', color: n ? INK : '#b01010' });
    btn(k + '-', X + 14, y + 30, 66, 54, '−', () => turn(k, me[k] - 1), { px: 30, off: !n, quiet: true, say: label + ' down' }); btn(k + '+', X + 422, y + 30, 66, 54, '+', () => turn(k, me[k] + 1), { px: 30, off: n === 10, quiet: true, say: label + ' up' });
    bevel(x, y + 30, w, 54, true, '#fff'); for (let j = 0; j < 10; j++) { const h = 14 + j * 3; box(x + 10 + j * 31, y + 74 - h, 26, h, j < n ? color : '#d4d4d4'); } if (S.focus === k) ring(k, x, y + 30, w, 54);
    hits.push({ id: k, x: x + 2, y: y + 30, w: w - 4, h: 54, label: `${label} ${n}`, drag: px => turn(k, Math.ceil((px - x - 10) / 31)), nudge: d => turn(k, me[k] + d) });
  }
  function settings() {
    win('Settings', X, 18, WW, 400); dial(0, 'volume', 'Game sounds', '#38b52f'); dial(1, 'music', 'Radio music', '#e8741c'); dial(2, 'voices', 'Players\' voices', '#3f8cff');
    const V = voice(), room = !!net.state.code, k = V.S.mic, on = me.mic && !(k === 'off' && isLobby(net.state.code)); // your microphone, with a bar that follows your voice
    btn('mic', X + 14, 350, 178, 54, on && k !== 'blocked' && k !== 'missing' && k !== 'later' ? 'Microphone on' : 'Microphone off', V.toggle, { px: 16, off: !V.S.supported, on: on && k === 'on' });
    if (k === 'on') { bevel(X + 204, 362, 284, 30, true, '#fff'); for (let j = 0; j < 17; j++) box(X + 211 + j * 16, 369, 13, 16, j < V.S.level * 17 ? j > 13 ? '#d92b2b' : '#38b52f' : '#d4d4d4'); }
    else { const [a, b] = !V.S.supported || k === 'missing' && on ? ['No microphone was found.', ''] : k === 'blocked' && on ? ['Your browser blocked it. Allow the', 'microphone for this page, then reload.'] : k === 'later' && on ? ['Press the button, then allow the', 'microphone. Or do it before VR.'] : k === 'asking' ? ['Your browser is asking to use', 'your microphone.'] : !on ? [room && isLobby(net.state.code) ? 'Nobody in this lobby hears you.' : 'Friends can\'t hear you.', room ? 'Press the button to talk.' : ''] : ['It switches on when you join a room,', 'so friends can hear you.']; text(a, X + 204, b ? 367 : 377, 14, { max: 284 }); if (b) text(b, X + 204, 388, 14, { max: 284 }); }
  }
  function desktop() {
    box(0, 0, W, H, TEAL); icon('online', 14, 'Online', () => open('online')); icon('color', 97, 'Colors', () => open('color')); icon('name', 180, 'Name', () => open('name')); icon('baby', 263, 'Baby', () => open('baby')); icon('go', 346, 'Go play', onExit);
    ({ welcome, online, lobbies, color, name: nameWin, baby: babyWin, settings })[S.win]();
    bevel(0, 434, W + 2, 48); btn('start', 5, 440, 124, 36, '', () => open('welcome'), { say: 'Main menu' }); monkeyFace(13, 446, 2.7); text('Monkey', 46, 459, 16, { bold: true });
    text(net.state.code ? `${roomName(net.state.code)}, ${net.state.players.length} playing` : `${coins().toLocaleString('en-US')} coins`, 140, 459, 15, { max: 198 }); btn('set', 344, 440, 102, 36, 'Settings', () => open('settings'), { px: 14 }); btn('snd', 452, 440, 100, 36, me.sound ? 'Sound on' : 'Sound off', () => { me.sound = !me.sound; onSave(); }, { px: 13 }); bevel(556, 440, 80, 36, true); text(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), 595, 459, 14, { align: 'center', max: 68 });
  }
  const lines = document.createElement('canvas'); lines.width = 4; lines.height = 4; { const q = lines.getContext('2d'); q.fillStyle = '#00000017'; q.fillRect(0, 0, 4, 2); } const scan = g.createPattern(lines, 'repeat');
  const glass = g.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 430); glass.addColorStop(0, '#0000'); glass.addColorStop(1, '#0006');
  function draw(dt) {
    S.t += dt; hits = []; g.setTransform(SS, 0, 0, SS, 0, 0);
    if (S.phase === 'off') { box(0, 0, W, H, '#07100c'); monkeyFace(W / 2 - 45, 120, 10); text('MonkeyOS 64', W / 2, 260, 46, { mono: true, align: 'center', color: '#7dffb0' }); if (S.t % 1.2 < .85) text(S.vr ? 'Touch any key to switch on' : matchMedia('(pointer:coarse)').matches ? 'Tap to switch on' : 'Click or press any key to switch on', W / 2, 312, 30, { mono: true, align: 'center', color: '#7dffb0', max: 540 }); }
    else if (S.phase === 'boot') boot(); else desktop();
    g.fillStyle = glass; g.fillRect(0, 0, W, H); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = scan; g.fillRect(0, 0, canvas.width, canvas.height);
  }
  const at = (x, y) => hits.findLast(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  const wake = () => { if (S.phase === 'off') { S.phase = 'boot'; S.t = 0; S.fired = 0; sfx('on'); return true; } if (S.phase === 'boot') { if (S.t > .6) { once(2, 'chime'); desk(); } return true; } return false; };
  const press = h => { if (!h.quiet) sfx('click'); h.fn?.(); };
  return {
    S, canvas, draw, open, sfx, skip: () => { S.phase = 'desk'; },
    down(x, y) { if (wake()) return; const h = at(x, y); down = h?.id ?? null; S.focus = null; if (h?.drag) { S.drag = h; h.drag(x); } },
    move(x, y) { if (S.drag) S.drag.drag(x); S.hover = S.phase === 'desk' ? at(x, y)?.id ?? null : null; return S.phase !== 'desk' || !!S.hover; },
    up(x, y) { const h = at(x, y), d = down; down = null; if (S.drag) { S.drag = null; onSave(); return; } if (h && h.id === d) press(h); },
    key(e) {
      if (wake()) return; const i = hits.findIndex(h => h.id === S.focus), cur = hits[i], k = e.key, typing = S.win === 'name' ? typeName : S.win === 'baby' ? typeBaby : S.win === 'online' && !net.state.code ? typeCode : null;
      if (cur?.nudge && (k === 'ArrowLeft' || k === 'ArrowRight')) { cur.nudge(k === 'ArrowRight' ? 1 : -1); return; }
      if (k === 'Tab' || k.startsWith('Arrow')) { const back = k === 'Tab' ? e.shiftKey : k === 'ArrowLeft' || k === 'ArrowUp', n = hits.length; const h = hits[i < 0 ? (back ? n - 1 : 0) : (i + (back ? -1 : 1) + n) % n]; if (h) { S.focus = h.id; say?.(h.label); } return; }
      if (k === 'Enter' || (k === ' ' && cur)) { if (cur) press(cur); else if (typing === typeCode) join(); else if (typing === typeBaby) named(); else if (typing) open('welcome'); return; }
      if (S.win === 'welcome' && !net.state.code && k.length === 1 && /[a-z0-9]/i.test(k)) { open('online'); typeCode(k); return; } // start typing a code from the desktop
      if (typing && k === 'Backspace') typing('<'); else if (typing && k.length === 1 && /[a-z0-9 ]/i.test(k)) { S.focus = null; typing(k); }
    },
  };
}
