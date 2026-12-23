// The ban menu, in the room behind the vent and on the page. Only the owner can use it: search a name, then kick or ban.
// It lists the players in your room, the ones you met before, and everyone who is banned.
import * as T from 'three';
import { BANS } from './facility-plan.js';
import { screen, label, slab, F1, F2 } from './panel.js';
import { cleanName } from './os.js';
import { KINDS, NAMES } from './hammers.js';

const W = 1000, H = 860, ROWS = 5, KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM', '1234567890'].flatMap((r, j) => [...r].map((c, i) => ({ do: 'key', k: c, x: 20 + i * 96, y: 556 + j * 74, w: 88, h: 66 })));
const BUTTONS = [...KINDS.map((k, i) => ({ do: 'hammer', k, x: 440 + i * 272, y: 16, w: 260, h: 72 })), ...Array.from({ length: ROWS }, (_, i) => [{ do: 'kick', i, x: 620, y: 180 + i * 62, w: 150, h: 54 }, { do: 'ban', i, x: 780, y: 180 + i * 62, w: 200, h: 54 }]).flat(), { do: 'page', k: -1, x: 20, y: 494, w: 150, h: 54 }, { do: 'page', k: 1, x: 830, y: 494, w: 150, h: 54 }, ...KEYS, { do: 'key', k: '<', x: 20 + 9 * 96, y: 630, w: 88, h: 66 }, { do: 'key', k: '', x: 20 + 7 * 96, y: 704, w: 280, h: 66 }];

export function createBanMenu({ scene, world, bans, net, hammers, sound, say }) {
  const S = { q: '', page: 0, note: '', busy: false }, P = screen(W, H, BANS.w, BANS.h, BUTTONS), wall = P.mesh(); wall.position.set(BANS.x, BANS.y, BANS.z); scene.add(wall);
  const back = new T.Mesh(new T.BoxGeometry(BANS.w + .05, BANS.h + .05, .034), new T.MeshStandardMaterial({ color: 0x4a2f1e, roughness: .6 })); back.position.set(BANS.x, BANS.y, BANS.z - .02); scene.add(back); world.boxes.push({ x0: BANS.x - BANS.w / 2 - .025, x1: BANS.x + BANS.w / 2 + .025, y0: BANS.y - BANS.h / 2 - .025, y1: BANS.y + BANS.h / 2 + .025, z0: BANS.z - .04, z1: BANS.z, sound: 'metal', touch: true });

  // Everyone the menu knows, the ones in the room first. key tells two monkeys with the same name apart.
  function people(q = '') {
    const all = new Map(), add = (id, p) => all.set(id, { id, ...p, key: p.device ? p.device.slice(0, 4) : '', banned: bans.S.list.has(p.device) });
    for (const p of net.state.players) if (!p.me) add(p.device || p.id, { name: p.name, peer: p.id, device: p.device, here: true });
    const known = [...bans.S.met].reverse(); for (const id of bans.S.list) if (!bans.S.met.has(id)) known.push([id, { name: 'UNKNOWN' }]); for (const [id, m] of known) if (!all.has(id)) add(id, { name: m.name, peer: '', device: id, here: false });
    const want = cleanName(q).trim(); return [...all.values()].filter(p => p.name.includes(want)).sort((a, b) => b.here - a.here || b.banned - a.banned);
  }
  const status = p => p.banned ? 'Banned' : p.here ? 'In your room' : 'Not here now';
  async function kick(p) { if (!p?.peer || S.busy) return; S.busy = true; const ok = await net.kick(p.peer).catch(() => false); S.busy = false; tell(ok ? p.name + ' was kicked' : 'That did not work. Try again', ok); }
  async function ban(p) { if (!p || S.busy) return; if (!p.device) { tell('They have no id yet, so you can only kick them', false); return; } S.busy = true; const yes = !p.banned, ok = await net.ban(p.device, p.peer, yes).catch(() => false); S.busy = false; tell(ok ? p.name + (yes ? ' is banned' : ' may play with you again') : 'That did not work. Try again', ok); }
  function tell(text, ok) { S.note = text; say(text); if (!ok) sound.play('buzz', { vol: .4 }); draw(); api.onChange?.(); }

  function draw() {
    const { g } = P, own = bans.isOwner(); g.fillStyle = '#301414'; g.fillRect(0, 0, W, H); if (!own) { label(g, 'BAN MENU', W / 2, H / 2 - 30, `400 90px ${F1}`, '#ffd21f'); label(g, 'Only the owner can use this', W / 2, H / 2 + 50, `800 40px ${F2}`, '#f7ecd4'); P.tex.needsUpdate = true; return; }
    const left = (s, x, y, font, c, max) => { label(g, '', 0, 0, font, c); g.textAlign = 'left'; g.fillText(s, x, y, max); }, list = people(S.q), pages = Math.max(1, Math.ceil(list.length / ROWS)); S.page = Math.min(S.page, pages - 1); const rows = list.slice(S.page * ROWS, (S.page + 1) * ROWS);
    left('BAN MENU', 24, 54, `400 64px ${F1}`, '#ffd21f', 390); g.fillStyle = '#fff8e6'; g.beginPath(); g.roundRect(20, 104, 960, 62, 14); g.fill(); left(S.q || 'Search a name', 40, 137, `800 36px ${F2}`, S.q ? '#24160c' : '#7a6a58', 900);
    for (const b of BUTTONS) {
      const p = rows[b.i]; if (b.do === 'hammer') { const on = hammers.S.kind === b.k; slab(g, b, on ? '#ffd21f' : b.k === 'ban' ? '#d02f2f' : '#2f7fd6', 16); label(g, on ? 'PUT AWAY' : NAMES[b.k].toUpperCase(), b.x + b.w / 2, b.y + 38, `400 34px ${F1}`, on ? '#24160c' : '#fff', b.w - 20); }
      else if (b.do === 'key') { slab(g, b, b.k === '<' ? '#c4613a' : '#f7ecd4', 12); label(g, { '<': '←', '': 'CLEAR' }[b.k] ?? b.k, b.x + b.w / 2, b.y + 35, `400 40px ${F1}`, b.k === '<' ? '#fff8e6' : '#4a2f1e'); }
      else if (b.do === 'page') { const can = b.k < 0 ? S.page > 0 : S.page < pages - 1; if (can) { slab(g, b, '#5d8a3c', 12); label(g, b.k < 0 ? 'BACK' : 'MORE', b.x + 75, b.y + 29, `400 32px ${F1}`, '#fff8e6'); } }
      else if (p && b.do === 'kick' && p.here) { slab(g, b, '#2f7fd6', 12); label(g, 'KICK', b.x + 75, b.y + 29, `400 34px ${F1}`, '#fff'); } else if (p && b.do === 'ban' && p.device) { slab(g, b, p.banned ? '#5d8a3c' : '#d02f2f', 12); label(g, p.banned ? 'UNBAN' : 'BAN', b.x + 100, b.y + 29, `400 34px ${F1}`, '#fff'); }
    }
    rows.forEach((p, i) => { const y = 180 + i * 62; left(p.name, 28, y + 20, `800 32px ${F2}`, '#fff', 400); left(status(p) + (p.key ? '  #' + p.key : ''), 28, y + 45, `800 21px ${F2}`, p.banned ? '#ff9a8a' : p.here ? '#8fdc7a' : '#cdbfae', 560); });
    if (!list.length) label(g, S.q ? 'No player with that name' : 'Nobody here yet. Join a room first', W / 2, 330, `800 34px ${F2}`, '#f7ecd4', 900); label(g, S.note || (pages > 1 ? `Page ${S.page + 1} of ${pages}` : ''), W / 2, 522, `800 28px ${F2}`, '#ffd21f', 620); P.tex.needsUpdate = true;
  }
  function press(b) {
    if (!b || !bans.isOwner()) return !!b; sound.play('tick', { vol: .5 }); const p = b.i == null ? null : people(S.q)[S.page * ROWS + b.i];
    if (b.do === 'key') { S.q = b.k === '' ? '' : b.k === '<' ? S.q.slice(0, -1) : cleanName(S.q + b.k); S.page = 0; S.note = ''; } else if (b.do === 'page') S.page = Math.max(0, S.page + b.k); else if (b.do === 'hammer') hammers.take(hammers.S.kind === b.k ? '' : b.k); else if (b.do === 'kick') kick(p); else ban(p); draw(); return true;
  }
  const near = p => Math.hypot(p.x - BANS.x, p.z - BANS.z); let t = 0, was = '';
  function update(dt, p) { if ((t -= dt) > 0 || near(p) > 8) return; t = .3; const now = JSON.stringify([bans.isOwner(), hammers.S.kind, bans.S.at, net.state.players]); if (now !== was) { was = now; draw(); } }
  document.fonts?.load?.('400 40px "Lilita One"').then(draw).catch(() => {}); draw();
  const api = { S, wall, near, people, status, kick, ban, press, draw, update, BUTTONS, click: uv => press(BUTTONS[P.hit(uv)]), touch: (id, tip) => press(BUTTONS[P.touch(id + 'n', wall, 1, tip)]) }; return api;
}
