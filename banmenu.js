// The owner menu: on the wall of the room behind the vent, on the page (game.js) and in the owner's hand in VR. Only the owner can see it.
// It lists the players in your room, the ones you met before, and everyone who is banned or has lost their perms. Press Manage on one of them
// to ban them for some days or for good, to kick them, and to take their perms and their items. Another page is what players reported (reports.js),
// and another has the owner's own powers (OWNED in mods.js), which nobody else has.
import * as T from 'three';
import { BANS } from './facility-plan.js';
import { screen, label, slab, F1, F2 } from './panel.js';
import { cleanName } from './os.js';
import { KINDS, NAMES } from './hammers.js';
import { ITEMS, drawCreator } from './cosmetics.js';
import { LENGTHS, lasting } from './bans.js';
import { readItems } from './net.js';
import { WHY, ago } from './reports.js';
import { OWNED } from './mods.js';
import { K, surfaced } from './materials.js';

const W = 1000, H = 860, ROWS = 5, CARDS = 4, THINGS = 8, SURE = 5, SMALL = .4, OFF = '#4a3030', KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM', '1234567890'].flatMap((r, j) => [...r].map((c, i) => ({ do: 'key', k: c, x: 20 + i * 96, y: 552 + j * 61, w: 88, h: 54 })));
const PLAYERS = [...Array.from({ length: ROWS }, (_, i) => [{ do: 'kick', i, x: 600, y: 180 + i * 62, w: 150, h: 54 }, { do: 'manage', i, x: 760, y: 180 + i * 62, w: 220, h: 54 }]).flat(), { do: 'page', k: -1, x: 20, y: 494, w: 150, h: 54 }, { do: 'page', k: 1, x: 830, y: 494, w: 150, h: 54 }, ...KEYS, { do: 'key', k: '<', x: 20 + 9 * 96, y: 613, w: 88, h: 54 }, { do: 'key', k: '', x: 20 + 7 * 96, y: 674, w: 280, h: 54 }, { do: 'copy', x: 800, y: 796, w: 180, h: 54 }];
const REPORTS = [...Array.from({ length: CARDS }, (_, i) => [{ do: 'kick', i, x: 640, y: 116 + i * 162, w: 150, h: 66 }, { do: 'ban', i, x: 802, y: 116 + i * 162, w: 170, h: 66 }, { do: 'done', i, x: 640, y: 192 + i * 162, w: 332, h: 58 }]).flat(), { do: 'page', k: -1, x: 20, y: 780, w: 150, h: 62 }, { do: 'page', k: 1, x: 830, y: 780, w: 150, h: 62 }];
const cell = i => ({ x: 20 + i % 4 * 244, y: 214 + (i / 4 | 0) * 88, w: 228, h: 78 }); // one player: how long to ban them, kick, unban, and what to take
const PLAYER = [{ do: 'back', x: 800, y: 106, w: 180, h: 66 }, ...LENGTHS.map((days, i) => ({ do: 'days', days, ...cell(i) })), { do: 'kick', ...cell(10) }, { do: 'unban', ...cell(11) }, ...['admin', 'tester', 'perms', 'wipe'].map((k, i) => ({ do: k, x: 20 + i * 244, y: 526, w: 228, h: 78 })), ...Array.from({ length: THINGS }, (_, i) => ({ do: 'item', i, x: 20 + i % 4 * 244, y: 652 + (i / 4 | 0) * 66, w: 228, h: 58 })), { do: 'page', k: -1, x: 20, y: 792, w: 150, h: 54 }, { do: 'page', k: 1, x: 830, y: 792, w: 150, h: 54 }];
REPORTS.push({ do: 'guard', x: 190, y: 780, w: 620, h: 62 }); // the anti-cheat (guard.js), on or off
for (const b of PLAYERS) b.on = 'list'; for (const b of REPORTS) b.on = 'reports'; for (const b of PLAYER) b.on = 'player';
const POWERS = OWNED.map(([k], i) => ({ do: 'power', k, on: 'powers', x: 20, y: 200 + i * 190, w: 960, h: 172 }));
const BUTTONS = [{ do: 'tab', k: '', x: 20, y: 16, w: 160, h: 72 }, { do: 'tab', k: 'reports', x: 188, y: 16, w: 196, h: 72 }, { do: 'tab', k: 'powers', x: 392, y: 16, w: 160, h: 72 }, ...PLAYERS, ...REPORTS, ...PLAYER, ...POWERS, ...KINDS.map((k, i) => ({ do: 'hammer', k, x: 564 + i * 210, y: 16, w: 202, h: 72 }))];

export function createBanMenu({ scene, world, bans, reports, net, hammers, mods, sound, say, copy }) {
  const S = { tab: '', q: '', page: 0, note: '', busy: false, who: null, sure: 0, carry: false } /* who: the player you manage. sure: until when a second press takes all their items */, P = screen(W, H, BANS.w, BANS.h, BUTTONS), wall = P.mesh(), small = new T.Group(); wall.position.set(BANS.x, BANS.y, BANS.z); scene.add(wall, small);
  const back = new T.Mesh(new T.BoxGeometry(BANS.w + .05, BANS.h + .05, .034), surfaced(new T.MeshStandardMaterial({ color: 0x4a2f1e, roughness: .6 }), { kind: K.wood })); back.position.set(BANS.x, BANS.y, BANS.z - .02); scene.add(back); const box = { x0: BANS.x - BANS.w / 2 - .025, x1: BANS.x + BANS.w / 2 + .025, y0: BANS.y - BANS.h / 2 - .025, y1: BANS.y + BANS.h / 2 + .025, z0: BANS.z - .04, z1: BANS.z, sound: 'metal', touch: true }, tall = [box.y0, box.y1]; world.boxes.push(box);
  small.add(P.mesh(), new T.Mesh(new T.BoxGeometry(BANS.w + .05, BANS.h + .05, .04), back.material)); small.children[1].position.z = -.022; small.scale.setScalar(SMALL); small.visible = false;
  // Nobody but the owner sees it, and for them there is nothing on the wall to bump into.
  function reveal() { const own = bans.isOwner(); if (wall.visible === own && back.visible === own) return; wall.visible = back.visible = own; [box.y0, box.y1] = own ? tall : [-99, -98]; if (!own) { S.carry = small.visible = false; S.who = null; S.tab = S.note = S.q = ''; } draw(); }

  // Everyone the menu knows, the ones in the room first. key tells two monkeys with the same name apart.
  function people(q = '') {
    const all = new Map(), add = (id, p) => all.set(id, { id, ...p, key: p.device ? p.device.slice(0, 4) : '', banned: bans.banned(p.device), barred: bans.barred(p.device), rank: bans.S.ranks.get(p.device) ?? '' });
    for (const p of net.state.players) if (!p.me) add(p.device || p.id, { name: p.name, peer: p.id, device: p.device, here: true });
    const known = [...bans.S.met].reverse(); for (const id of new Set([...[...bans.S.list].filter(bans.banned), ...bans.S.no, ...bans.S.ranks.keys()])) if (!bans.S.met.has(id)) known.push([id, { name: 'UNKNOWN' }]); for (const [id, m] of known) if (!all.has(id)) add(id, { name: m.name, peer: '', device: id, here: false });
    const id = q.trim(); if (/^[\w-]{22}$/.test(id)) { if (!all.has(id)) add(id, { name: 'UNKNOWN', peer: '', device: id, here: false }); const p = [...all.values()].find(p => p.device === id); return p ? [p] : []; } /* a player id, which somebody sent the owner */
    const want = cleanName(q).trim(); return [...all.values()].filter(p => p.name.includes(want)).sort((a, b) => b.here - a.here || b.banned - a.banned || b.barred - a.barred);
  }
  // Someone in a report, as the rest of the menu knows them
  const accused = r => ({ ...(r.device && people().find(p => p.device === r.device) || { id: r.device || r.id, peer: '', device: r.device, here: false, banned: bans.banned(r.device), barred: bans.barred(r.device), rank: bans.S.ranks.get(r.device) ?? '', key: r.device.slice(0, 4) }), name: r.name });
  const left = at => { const h = (at - Date.now()) / 36e5, n = h > 48 ? Math.ceil(h / 24) : Math.ceil(h); return h > 48 ? `${n} days` : h > 1 ? `${n} hours` : 'less than an hour'; };
  const status = p => [p.banned ? bans.ends(p.device) === Infinity ? 'Banned for good' : `Banned, ${left(bans.ends(p.device))} left` : p.here ? 'In your room' : 'Not here now', p.barred && 'perms removed', { admin: 'admin', tester: 'beta tester' }[p.rank]].filter(Boolean).join(', ');
  // The player you manage, as they are right now. Someone who left without an id is gone from every list.
  const managed = () => { const w = S.who; if (!w) return null; const all = people(w.device); return all.find(p => w.device ? p.device === w.device : p.peer === w.peer) ?? { ...w, peer: '', here: false, banned: bans.banned(w.device), barred: bans.barred(w.device), rank: bans.S.ranks.get(w.device) ?? '' }; };
  function manage(p) { S.who = p ? { id: p.id, name: p.name, device: p.device, peer: p.peer, key: p.key } : null; S.page = S.sure = 0; S.note = ''; draw(); api.onChange?.(); }
  const items = p => p?.here ? readItems(net.others.get(p.peer)?.last?.ow) : [], thing = id => ITEMS[id].gives ?? ITEMS[id].name;
  async function kick(p) { if (!p?.peer || S.busy) return; S.busy = true; const ok = await net.kick(p.peer).catch(() => false); S.busy = false; tell(ok ? p.name + ' was kicked' : 'That did not work. Try again', ok); }
  async function ban(p, days = 0) { if (!p || S.busy) return; if (!p.device) { tell('They have no id yet, so you can only kick them', false); return; } S.busy = true; if (!bans.S.met.has(p.device)) bans.meet(p.device, p.name); const yes = days !== null, ok = await net.ban(p.device, p.peer, yes, days ?? 0).catch(() => false); S.busy = false; tell(ok ? p.name + (yes ? days ? ` is banned for ${lasting(days)}` : ' is banned for good' : ' may play again. Send them the unban link from the owner menu on the page') : 'That did not work. Try again', ok); }
  const unban = p => ban(p, null);
  // Their title and everything that comes with it. It is on the signed list (bans.js), so it also works when they are not here.
  async function grant(p, rank) { if (!p?.device || S.busy) return; S.busy = true; if (!bans.S.met.has(p.device)) bans.meet(p.device, p.name); const ok = await net.grant(p.device, rank).catch(() => false); S.busy = false; tell(ok ? `${p.name} is ${rank === 'admin' ? 'an admin' : 'a beta tester'} now` : 'That did not work. Try again', ok); }
  async function perms(p, off = true) { if (!p?.device || S.busy) return; S.busy = true; if (!bans.S.met.has(p.device)) bans.meet(p.device, p.name); const ok = await net.bar(p.device, off).catch(() => false); S.busy = false; tell(ok ? off ? `${p.name} has no perms any more` : `${p.name} may have perms again` : 'That did not work. Try again', ok); }
  async function wipe(p) { // everything they own. It cannot be undone, so it asks for a second press
    if (!p?.device || S.busy) return; if (Date.now() > S.sure) { S.sure = Date.now() + SURE * 1000; S.note = `Press again to take every item from ${p.name}`; say(S.note); draw(); api.onChange?.(); return; }
    S.sure = 0; S.busy = true; if (!bans.S.met.has(p.device)) bans.meet(p.device, p.name); const ok = await net.wipe(p.device).catch(() => false); S.busy = false; tell(ok ? `${p.name} ${p.here ? 'lost all items' : 'loses all items when they next play online'}` : 'That did not work. Try again', ok);
  }
  async function strip(p, id) { if (!p?.here || !p.device || !ITEMS[id] || S.busy) return; S.busy = true; const how = await net.gift(p.peer, id, true).catch(() => ''); S.busy = false; tell(how === 'new' ? `You took this from ${p.name}: ${thing(id)}` : how === 'had' ? `${p.name} did not have it any more` : how === 'late' ? `No answer from ${p.name}. They may need to refresh the game` : 'That did not work. Try again', how === 'new' || how === 'had'); }
  async function watchful() { if (S.busy) return; S.busy = true; const on = !bans.S.guard, ok = await net.watchful(on).catch(() => false); S.busy = false; tell(ok ? `Anti-cheat is ${on ? 'on' : 'off'} for everyone` : 'That did not work. Try again', ok); }
  function tell(text, ok) { S.note = text; say(text); if (!ok) sound.play('buzz', { vol: .4 }); draw(); api.onChange?.(); }

  function draw() {
    const { g } = P, own = bans.isOwner(); g.fillStyle = '#301414'; g.fillRect(0, 0, W, H); if (!own) { P.tex.needsUpdate = true; return; }
    for (const b of BUTTONS) b.off = !!b.on && b.on !== (S.who ? 'player' : S.tab || 'list'); const fresh = reports.fresh; for (const b of BUTTONS) if (b.do === 'tab') { const on = !S.who && b.k === S.tab; slab(g, b, on ? '#ffd21f' : '#6b2a2a', 16); label(g, b.k === 'powers' ? 'POWERS' : b.k ? 'REPORTS' + (fresh ? ` ${fresh}` : '') : 'PLAYERS', b.x + b.w / 2, b.y + 38, `400 34px ${F1}`, on ? '#24160c' : '#f7ecd4', b.w - 16); } if (S.who) { drawPlayer(); return; } if (S.tab) { S.tab === 'powers' ? drawPowers() : drawReports(); return; }
    const left = (s, x, y, font, c, max) => { label(g, '', 0, 0, font, c); g.textAlign = 'left'; g.fillText(s, x, y, max); }, list = people(S.q), pages = Math.max(1, Math.ceil(list.length / ROWS)); S.page = Math.min(S.page, pages - 1); const rows = list.slice(S.page * ROWS, (S.page + 1) * ROWS);
    g.fillStyle = '#fff8e6'; g.beginPath(); g.roundRect(20, 104, 960, 62, 14); g.fill(); left(S.q || 'Search a name', 40, 137, `800 36px ${F2}`, S.q ? '#24160c' : '#7a6a58', 900);
    hammerKeys(); for (const b of PLAYERS) {
      const p = rows[b.i]; if (b.do === 'key') { slab(g, b, b.k === '<' ? '#c4613a' : '#f7ecd4', 12); label(g, { '<': '←', '': 'CLEAR' }[b.k] ?? b.k, b.x + b.w / 2, b.y + 29, `400 36px ${F1}`, b.k === '<' ? '#fff8e6' : '#4a2f1e'); }
      else if (b.do === 'copy') { slab(g, b, '#5d8a3c', 12); label(g, 'COPY', b.x + 90, b.y + 29, `400 34px ${F1}`, '#fff8e6'); }
      else if (b.do === 'page') { const can = b.k < 0 ? S.page > 0 : S.page < pages - 1; if (can) { slab(g, b, '#5d8a3c', 12); label(g, b.k < 0 ? 'BACK' : 'MORE', b.x + 75, b.y + 29, `400 32px ${F1}`, '#fff8e6'); } }
      else if (p && b.do === 'kick' && p.here) { slab(g, b, '#2f7fd6', 12); label(g, 'KICK', b.x + 75, b.y + 29, `400 34px ${F1}`, '#fff'); } else if (p && b.do === 'manage') { slab(g, b, '#d02f2f', 12); label(g, 'MANAGE', b.x + 110, b.y + 29, `400 34px ${F1}`, '#fff'); }
    }
    left('YOUR PLAYER ID', 24, 808, `800 20px ${F2}`, '#ffd21f', 400); left(bans.S.id, 24, 836, `800 38px ui-monospace, Consolas, monospace`, '#fff', 760);
    rows.forEach((p, i) => { const y = 180 + i * 62; left(p.name, 28, y + 20, `800 32px ${F2}`, '#fff', 400); left(status(p) + (p.key ? '  #' + p.key : ''), 28, y + 45, `800 21px ${F2}`, p.banned ? '#ff9a8a' : p.here ? '#8fdc7a' : '#cdbfae', 560); });
    if (!list.length) label(g, S.q ? 'No player with that name' : 'Nobody here yet. Join a room first', W / 2, 330, `800 34px ${F2}`, '#f7ecd4', 900); label(g, S.note || (pages > 1 ? `Page ${S.page + 1} of ${pages}` : ''), W / 2, 522, `800 28px ${F2}`, '#ffd21f', 620); P.tex.needsUpdate = true;
  }
  const hammerKeys = () => { for (const b of BUTTONS) if (b.do === 'hammer') { const on = hammers.S.kind === b.k; slab(P.g, b, on ? '#ffd21f' : b.k === 'ban' ? '#d02f2f' : '#2f7fd6', 16); label(P.g, on ? 'PUT AWAY' : NAMES[b.k].toUpperCase(), b.x + b.w / 2, b.y + 38, `400 34px ${F1}`, on ? '#24160c' : '#fff', b.w - 20); } };
  function drawPlayer() {
    const { g } = P, p = managed(), own = items(p), worn = new Set(net.others.get(p.peer)?.wear ?? []), pages = Math.max(1, Math.ceil(own.length / THINGS)); S.page = Math.min(S.page, pages - 1); S.rows = own.slice(S.page * THINGS, (S.page + 1) * THINGS); hammerKeys();
    const at = (s, x, y, font, c, max) => { label(g, '', 0, 0, font, c); g.textAlign = 'left'; g.fillText(s, x, y, max); }; at(p.name, 24, 128, `400 52px ${F1}`, '#fff', 480); at(status(p) + (p.key ? '  #' + p.key : ''), 24, 170, `800 26px ${F2}`, p.banned ? '#ff9a8a' : p.here ? '#8fdc7a' : '#cdbfae', 740); at('BAN FOR', 24, 199, `800 22px ${F2}`, '#ffd21f'); at('PERMS AND ITEMS', 24, 508, `800 22px ${F2}`, '#ffd21f');
    at(!p.here ? 'Single items can be taken while they are in your room' : own.length ? 'Press an item to take only that one' : 'They have no items', 24, 632, `800 22px ${F2}`, '#ffd21f', 900);
    for (const b of PLAYER) {
      const id = S.rows[b.i]; let text = '', c = OFF, size = 36, can = !!p.device; if (b.do === 'back') { text = 'BACK'; c = '#5d8a3c'; can = true; } else if (b.do === 'days') { text = lasting(b.days).toUpperCase(); c = b.days ? '#d02f2f' : '#8a1414'; } else if (b.do === 'kick') { text = 'KICK'; c = '#2f7fd6'; can = p.here; } else if (b.do === 'unban') { text = 'UNBAN'; c = '#5d8a3c'; can = p.banned; }
      else if (b.do === 'perms') { text = 'REMOVE PERMS'; c = '#c4613a'; can &&= !p.barred; } else if (b.do === 'admin' || b.do === 'tester') { text = b.do === 'admin' ? 'MAKE ADMIN' : 'MAKE TESTER'; c = '#5d8a3c'; can &&= p.rank !== b.do; } else if (b.do === 'wipe') { const sure = Date.now() < S.sure; text = sure ? 'PRESS AGAIN' : 'REMOVE ITEMS'; c = sure ? '#d02f2f' : '#c4613a'; } else if (b.do === 'item') { if (b.off = !id) continue; text = ITEMS[id].name; c = worn.has(id) ? '#ffd21f' : '#f7ecd4'; size = 25; } else { if (b.off = b.k < 0 ? S.page < 1 : S.page >= pages - 1) continue; text = b.k < 0 ? 'BACK' : 'MORE'; c = '#5d8a3c'; size = 32; can = true; }
      b.off = !can; slab(g, b, can ? c : OFF, 14); label(g, text, b.x + b.w / 2, b.y + b.h / 2 + 2, `400 ${size}px ${F1}`, !can ? '#9a8080' : b.do === 'item' ? '#24160c' : '#fff', b.w - 18);
    }
    label(g, S.note || (!p.device ? 'They have no id yet, so you can only kick them' : pages > 1 ? `Page ${S.page + 1} of ${pages}` : ''), W / 2, 820, `800 26px ${F2}`, '#ffd21f', 640); P.tex.needsUpdate = true;
  }
  function drawPowers() {
    const { g } = P; hammerKeys(); label(g, 'Only you have these. Nobody else can see this menu', W / 2, 148, `800 28px ${F2}`, '#f7ecd4', 900); for (const b of POWERS) { const m = OWNED.find(m => m[0] === b.k), on = mods.on[b.k], c = on ? '#24160c' : '#fff8e6'; slab(g, b, on ? '#ffd21f' : '#2f7fd6', 20); label(g, m[1].toUpperCase(), W / 2, b.y + 66, `400 72px ${F1}`, c, 900); label(g, on ? 'ON' : 'OFF', W / 2, b.y + 134, `800 34px ${F2}`, c); } if (S.note) label(g, S.note, W / 2, 812, `800 28px ${F2}`, '#ffd21f', 940); P.tex.needsUpdate = true;
  }
  function drawReports() {
    const { g } = P, list = reports.list, pages = Math.max(1, Math.ceil(list.length / CARDS)); S.page = Math.min(S.page, pages - 1); S.rows = list.slice(S.page * CARDS, (S.page + 1) * CARDS); hammerKeys(); const left = (s, x, y, font, c, max) => { label(g, '', 0, 0, font, c); g.textAlign = 'left'; g.fillText(s, x, y, max); return Math.min(max, g.measureText(s).width); };
    S.rows.forEach((r, i) => {
      const y = 104 + i * 162, p = accused(r); g.fillStyle = r.seen ? '#432020' : '#5c2a22'; g.beginPath(); g.roundRect(14, y, 972, 154, 16); g.fill(); let x = 34 + left(r.name, 34, y + 30, `800 36px ${F2}`, '#fff', 300) + 12; if (r.n > 1) x += left('×' + r.n, x, y + 31, `800 28px ${F2}`, '#ffd21f', 80) + 12; if (p.banned) left('Banned', x, y + 31, `800 24px ${F2}`, '#ff9a8a', 120);
      const [why, c] = WHY[r.why]; label(g, '', 0, 0, `400 27px ${F1}`, '#fff'); const w = g.measureText(why).width + 26; g.fillStyle = c; g.beginPath(); g.roundRect(34, y + 52, w, 36, 10); g.fill(); label(g, why, 34 + w / 2, y + 71, `400 27px ${F1}`, '#fff'); x = 48 + w + left(ago(r.at) + (r.star ? ', from' : ''), 48 + w, y + 71, `800 24px ${F2}`, '#f7ecd4', 200) + 10; if (r.star) drawCreator(g, x, y + 55, 30);
      const [a, ...rest] = reports.say(r).split(' · '); left(`By ${r.by}${r.room ? ' in room ' + r.room : ''} · ${a}`, 34, y + 108, `800 21px ${F2}`, '#dccbb8', 590); left(rest.join(' · '), 34, y + 134, `800 21px ${F2}`, '#dccbb8', 590);
    });
    for (const b of REPORTS) { const r = S.rows[b.i], p = r && accused(r); if (b.do === 'page') { if (b.off = b.k < 0 ? S.page < 1 : S.page >= pages - 1) continue; slab(g, b, '#5d8a3c', 12); label(g, b.k < 0 ? 'BACK' : 'MORE', b.x + 75, b.y + 33, `400 32px ${F1}`, '#fff8e6'); continue; } if (b.off = b.do !== 'guard' && !r || b.do === 'kick' && !p.here || b.do === 'ban' && !r.device) continue; if (b.do === 'guard') { const on = bans.S.guard; slab(g, b, on ? '#5d8a3c' : OFF, 12); label(g, S.note || `ANTI-CHEAT IS ${on ? 'ON' : 'OFF'}${pages > 1 ? `  ·  PAGE ${S.page + 1} OF ${pages}` : ''}`, W / 2, 813, `400 30px ${F1}`, '#fff8e6', 590); continue; } const [text, c] = { kick: ['KICK', '#2f7fd6'], ban: ['MANAGE', '#d02f2f'], done: ['DONE, REMOVE IT', '#f7ecd4'] }[b.do]; slab(g, b, c, 12); label(g, text, b.x + b.w / 2, b.y + b.h / 2 + 2, `400 ${b.do === 'done' ? 28 : 34}px ${F1}`, b.do === 'done' ? '#4a2f1e' : '#fff'); }
    if (!list.length) { label(g, 'No reports', W / 2, 400, `400 56px ${F1}`, '#f7ecd4'); label(g, 'You see it here when a player reports someone, or the anti-cheat catches them', W / 2, 460, `800 28px ${F2}`, '#ffd21f', 900); } P.tex.needsUpdate = true;
  }
  function press(b) {
    if (!b || !bans.isOwner()) return !!b; sound.play('tick', { vol: .5 }); if (b.off) return true; if (b.do === 'tab') { S.who = null; S.tab = b.k; S.page = 0; S.note = ''; draw(); if (b.k === 'reports') reports.seen(); api.onChange?.(); return true; }
    if (b.do === 'power') { S.note = mods.power(b.k); draw(); api.onChange?.(); return true; }
    if (b.on === 'player') { const p = managed(), id = S.rows[b.i]; if (b.do !== 'wipe' && S.sure) { S.sure = 0; S.note = ''; } if (b.do === 'back') manage(null); else if (b.do === 'days') ban(p, b.days); else if (b.do === 'unban') unban(p); else if (b.do === 'kick') kick(p); else if (b.do === 'perms') perms(p); else if (b.do === 'admin' || b.do === 'tester') grant(p, b.do); else if (b.do === 'wipe') wipe(p); else if (b.do === 'item') strip(p, id); else S.page = Math.max(0, S.page + b.k); draw(); return true; }
    if (b.do === 'guard') { watchful(); return true; } if (b.do === 'copy') { copy(bans.S.id); return true; }
    if (b.do === 'done') { const r = S.rows[b.i]; if (r) reports.done(r.id); draw(); api.onChange?.(); return true; } const p = b.i == null ? null : b.on === 'reports' ? S.rows[b.i] && accused(S.rows[b.i]) : people(S.q)[S.page * ROWS + b.i];
    if (b.do === 'key') { S.q = b.k === '' ? '' : b.k === '<' ? S.q.slice(0, -1) : cleanName(S.q + b.k); S.page = 0; S.note = ''; } else if (b.do === 'page') S.page = Math.max(0, S.page + b.k); else if (b.do === 'hammer') hammers.take(hammers.S.kind === b.k ? '' : b.k); else if (b.do === 'kick') kick(p); else { manage(p); return true; } draw(); return true;
  }
  const near = p => Math.hypot(p.x - BANS.x, p.z - BANS.z); let t = 0, was = '';
  function update(dt, p) {
    reveal(); if ((t -= dt) > 0 || !bans.isOwner() || near(p) > 8 && !small.visible) return; t = .3; if (S.sure && Date.now() > S.sure) { S.sure = 0; S.note = ''; }
    const q = managed(), now = JSON.stringify([OWNED.map(m => mods.on[m[0]]), hammers.S.kind, bans.S.at, net.state.players, reports.S.rev, S.sure, q, q && items(q), q && status(q)]); if (now !== was) { was = now; draw(); }
  }
  document.fonts?.load?.('400 40px "Lilita One"').then(draw).catch(() => {});
  // the screen on the wall and the one you carry in VR. skip: the hand that carries it
  function touch(id, tip, skip) { if (!bans.isOwner()) return false; let hit = false; for (const [k, m, size] of [['n', wall, 1], ['m', small, small.scale.x]]) { if (m === small && (!small.visible || skip)) { P.forget(id + k); continue; } hit = press(BUTTONS[P.touch(id + k, m, size, tip)]) || hit; } return hit; }
  const api = { S, wall, small, SMALL, near, people, accused, status, items, thing, managed, manage, kick, ban, unban, perms, grant, wipe, strip, watchful, press, draw, update, BUTTONS, click: uv => press(BUTTONS[P.hit(uv)]), touch }; reveal(); return api;
}
