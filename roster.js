// The leaderboard: everyone in your room, with a button to mute and one to report each of them. It stands in the lobby, and a small
// copy comes along: Y on the left controller in VR, and P or the Players button on a computer or phone (that one is on the page).
import { roomName } from './lobbies.js';
import * as T from 'three';
import { screen, label, slab, F1, F2 } from './panel.js';
import { TITLES } from './staff.js';
import { WHY, NAMED } from './reports.js';
import { K, surfaced } from './materials.js';

export const STAND = { x: -6.3, y: .65, z: 23.74, w: 1.44, h: 1.08 }; // the middle of its screen, in front of the bench under the safe zone sign
const W = 1200, H = 900, ROWS = 12, TOP = 104, STEP = 62, SMALL = .36, LEFT = 5 * 60e3, FULL = 12; // LEFT: how long someone who left can still be reported
const BUTTONS = [...Array.from({ length: ROWS }, (_, i) => [{ do: 'mute', i, x: 742, y: TOP + i * STEP + 4, w: 206, h: 54 }, { do: 'report', i, x: 962, y: TOP + i * STEP + 4, w: 216, h: 54 }]).flat(), ...WHY.map((_, i) => ({ do: 'why', i, x: 200, y: 250 + i * 140, w: 800, h: 116 })), { do: 'block', x: 200, y: 700, w: 390, h: 90 }, { do: 'back', x: 610, y: 700, w: 390, h: 90 }];

export function createRoster({ scene, world, net, staff, voice, reports, wallet, me, sound, say }) {
  const S = { list: [], carry: false, ask: null, note: '', noteT: 0, busy: false }, P = screen(W, H, STAND.w, STAND.h, BUTTONS), wall = P.mesh(), small = new T.Group(); wall.position.set(STAND.x, STAND.y, STAND.z); scene.add(wall, small);
  const wood = surfaced(new T.MeshStandardMaterial({ color: 0x4a2f1e, roughness: .6 }), { kind: K.wood }), oak = surfaced(new T.MeshStandardMaterial({ color: 0xa8743f, roughness: .7 }), { kind: K.wood }), part = (w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(STAND.x + x, y, STAND.z + z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  part(STAND.w + .07, STAND.h + .07, .04, 0, STAND.y, -.023, wood); for (const s of [-1, 1]) { part(.08, 1.25, .08, s * (STAND.w / 2 + .07), .625, -.03, oak); part(.1, .05, .34, s * (STAND.w / 2 + .07), .025, -.03, oak); } part(STAND.w + .3, .06, .12, 0, 1.255, -.03, oak);
  world.boxes.push({ x0: STAND.x - STAND.w / 2 - .11, x1: STAND.x + STAND.w / 2 + .11, y0: 0, y1: 1.285, z0: STAND.z - .07, z1: STAND.z, sound: 'wood', touch: true });
  const back = new T.Mesh(new T.BoxGeometry(STAND.w + .06, STAND.h + .06, .05), wood); back.position.z = -.027; small.add(P.mesh(), back); small.scale.setScalar(SMALL); small.visible = false;

  // ---- who is on it. Those who just left stay for a while, because that is what people do who know they will be reported
  const gone = new Map(), last = new Map(); let code = '';
  function people() {
    const n = net.state, count = new Map(); for (const p of n.players) count.set(p.name, (count.get(p.name) ?? 0) + 1);
    const here = n.players.filter(p => p.me || !net.blocks.has(p.device)).map(p => { const o = p.me ? null : net.others.get(p.id); return { ...p, id: p.me ? 'me' : p.id, here: true, title: p.me ? staff.S.tag : o?.title ?? '', key: count.get(p.name) > 1 && p.device ? '#' + p.device.slice(0, 4) : '', muted: !p.me && voice().muted.has(p.id), loud: (p.me ? voice().S.level : voice().muted.has(p.id) ? 0 : voice().level(p.id)) > .12 }; });
    const left = [...gone.values()].filter(p => !net.blocks.has(p.device)), shut = [...net.blocks].reverse().map(([device, name]) => ({ id: 'b' + device, name, device, fur: '#6b6b6b', title: '', key: '', here: false, blocked: true, muted: true, loud: false }));
    return [...here, ...left, ...shut].slice(0, ROWS);
  }
  function follow() { // notices who came and who left
    const n = net.state, now = Date.now(); if (n.code !== code) { code = n.code; gone.clear(); last.clear(); S.ask = null; S.note = ''; if (code) reports.wake(); }
    const ids = new Set(); for (const p of n.players) if (!p.me) { ids.add(p.id); if (!last.has(p.id)) reports.wake(); if (p.device) gone.delete(p.device); last.set(p.id, { id: p.id, name: p.name, fur: p.fur, device: p.device, level: p.level, title: net.others.get(p.id)?.title ?? '', f: reports.facts(p.id, net.others.get(p.id)?.title) }); }
    for (const [id, p] of last) if (!ids.has(id)) { last.delete(id); if (p.device && ![...last.values()].some(q => q.device === p.device)) gone.set(p.device, { ...p, key: '', here: false, muted: false, loud: false, left: now }); } for (const [d, p] of gone) if (now - p.left > LEFT) gone.delete(d);
  }

  // ---- the two buttons
  function note(text, bad) { S.note = text; S.noteT = 9; say(text); if (bad) sound.play('buzz', { vol: .4 }); draw(); api.onChange?.(); }
  function block(p, yes = true) { S.ask = null; if (!p || p.me) return; if (!net.block(p.device || p.id, p.name, yes)) return; gone.delete(p.device); note(yes ? `${p.name} is blocked. You won't see or hear them again` : `${p.name} is not blocked any more`); }
  function mute(p) { if (p?.blocked) { block(p, false); return; } if (!p || p.me || !p.here) return; voice().mute(p.id); note(p.name + (voice().muted.has(p.id) ? ' is muted. Only you stop hearing them' : ' is not muted any more')); }
  function ask(p) { S.ask = p && !p.me ? { ...p } : null; S.note = ''; draw(); api.onChange?.(); }
  async function report(p, why) {
    if (!p || S.busy) return ''; S.busy = true; const how = await reports.send({ why, name: p.name, device: p.device, room: net.state.code, by: me.name, f: p.f ?? reports.facts(p.id, p.title), star: wallet.owns('creator') }); S.busy = false; S.ask = null;
    note({ sent: `${p.name} is on your report list`, saved: `Reported ${p.name} for ${NAMED[why]}. Sending it to the owner…`, again: `You already reported ${p.name} for ${NAMED[why]}` }[how] ?? 'That did not work. Try again', how !== 'sent' && how !== 'saved'); if (how === 'saved') { clearTimeout(S.wait); S.wait = setTimeout(() => { if (reports.waiting) note('The owner is not here now. They get your report when you next play together'); }, 12000); } return how;
  }
  function sent() { clearTimeout(S.wait); note('The owner got your report. Thank you!'); sound.play('chime', { vol: .35 }); }

  // ---- the screen
  const left = (g, s, x, y, font, c, max) => { label(g, '', 0, 0, font, c); g.textAlign = 'left'; g.fillText(s, x, y, max); return Math.min(max ?? 1e9, g.measureText(s).width); };
  function draw() {
    const { g } = P, n = net.state, list = n.code ? people() : [], asking = !!S.ask; S.list = list; g.fillStyle = '#10251a'; g.fillRect(0, 0, W, H); g.fillStyle = '#1d3b2a'; g.fillRect(0, 0, W, 90);
    left(g, 'LEADERBOARD', 26, 48, `400 60px ${F1}`, '#ffd21f'); if (n.code) { label(g, '', 0, 0, `400 44px ${F1}`, '#f7ecd4'); g.textAlign = 'right'; g.fillText(`${roomName(n.code).toUpperCase()}   ${n.players.length}/${FULL}`, W - 26, 49, 680); }
    for (const b of BUTTONS) { const p = list[b.i]; b.off = ['why', 'back', 'block'].includes(b.do) ? !asking : asking || !p || p.me || (p.blocked ? b.do !== 'mute' : b.do === 'mute' && !p.here); }
    if (asking) { label(g, `Report or block ${S.ask.name}?`, W / 2, 160, `400 54px ${F1}`, '#fff8e6', 1120); label(g, 'Only the owner sees a report. Block: you never see or hear them again.', W / 2, 212, `800 30px ${F2}`, '#cfe0d2', 1120); }
    else if (!n.code) { label(g, 'You are not in a room', W / 2, 400, `400 64px ${F1}`, '#f7ecd4'); label(g, 'Join one on the computer, and everyone in it is listed here.', W / 2, 470, `800 34px ${F2}`, '#cfe0d2', 1120); }
    else list.forEach((p, i) => {
      const y = TOP + i * STEP, mid = y + STEP / 2; g.globalAlpha = p.here ? 1 : .55; g.fillStyle = i % 2 ? '#173223' : '#1b3a29'; g.fillRect(16, y + 1, W - 32, STEP - 2); g.fillStyle = '#0008'; g.beginPath(); g.roundRect(28, y + 11, 40, 40, 10); g.fill(); g.fillStyle = p.fur; g.beginPath(); g.roundRect(31, y + 14, 34, 34, 8); g.fill();
      let x = 84 + left(g, p.name, 84, mid + 2, `800 38px ${F2}`, p.muted ? '#ff9a8a' : '#fff', 330) + 14; const t = TITLES[p.title]; if (t) { g.font = `800 23px ${F2}`; const w = g.measureText(t[0]).width + 20; g.fillStyle = t[1]; g.beginPath(); g.roundRect(x, mid - 17, w, 34, 9); g.fill(); label(g, t[0], x + w / 2, mid + 1, `800 23px ${F2}`, '#2a1a0c'); x += w + 12; }
      if (p.level) { const s = 'LVL ' + p.level; g.font = `800 23px ${F2}`; const w = g.measureText(s).width + 20; g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(x, mid - 17, w, 34, 9); g.fill(); label(g, s, x + w / 2, mid + 1, `800 23px ${F2}`, '#2a1a0c'); x += w + 12; }
      const small = p.me ? 'YOU' : p.blocked ? 'BLOCKED' : !p.here ? 'LEFT' : p.key; if (small) x += left(g, small, x, mid + 2, `800 25px ${F2}`, '#a9c4b0', 100) + 12; if (p.loud) for (let j = 0; j < 3; j++) { g.fillStyle = '#6fe08a'; g.fillRect(x + j * 10, mid + 10 - j * 7, 7, 8 + j * 7); } g.globalAlpha = 1;
    });
    for (const b of BUTTONS) if (!b.off) {
      const p = list[b.i], [text, c, ink] = b.do === 'block' ? ['BLOCK', '#24160c', '#fff'] : b.do === 'mute' ? p.blocked ? ['UNBLOCK', '#ffd21f', '#24160c'] : p.muted ? ['UNMUTE', '#ffd21f', '#24160c'] : ['MUTE', '#2f7fd6', '#fff'] : b.do === 'report' ? ['REPORT', '#c23a2c', '#fff'] : b.do === 'why' ? [...WHY[b.i], '#fff'] : ['CANCEL', '#f7ecd4', '#4a2f1e']; slab(g, b, c, b.do === 'why' ? 22 : 12); label(g, text, b.x + b.w / 2, b.y + b.h / 2 + 2, `400 ${b.do === 'why' ? 60 : b.do === 'back' || b.do === 'block' ? 46 : 34}px ${F1}`, ink);
    }
    const foot = S.note || (n.code && !asking && n.players.length < 2 ? 'Nobody else is here yet' : ''); if (foot) label(g, foot, W / 2, 873, `800 30px ${F2}`, '#ffd21f', 1150); P.tex.needsUpdate = true;
  }
  function press(i) { const b = BUTTONS[i]; if (!b || b.off) return false; sound.play('tick', { vol: .5 }); if (b.do === 'why') report(S.ask, b.i); else if (b.do === 'back') ask(null); else if (b.do === 'block') block(S.ask); else { const p = S.list[b.i]; /* as it was drawn, so that nobody slips under your finger */ b.do === 'mute' ? mute(p) : ask(p); } return true; }

  const near = p => Math.hypot(p.x - STAND.x, p.z - STAND.z); let t = 0, was = '';
  function update(dt, p, open) { // open: the list on the page is showing
    if (S.noteT > 0 && (S.noteT -= dt) <= 0) { S.note = ''; api.onChange?.(); } if ((t -= dt) > 0) return; t = .3; follow(); if (S.ask?.here && !net.others.has(S.ask.id)) S.ask = { ...S.ask, here: false, f: gone.get(S.ask.device)?.f ?? S.ask.f };
    const now = JSON.stringify([net.state.code, people(), S.note, S.ask?.id]); if (now === was || !(near(p) < 9 || small.visible || open)) return; was = now; draw(); api.onChange?.();
  }
  document.fonts?.load?.('400 40px "Lilita One"').then(draw).catch(() => {}); draw();
  // the screen on the stand and the one you carry. skip: the hand that carries it
  function touch(id, tip, skip) { let hit = false; for (const [k, m, size] of [['w', wall, 1], ['s', small, small.scale.x]]) { if (m === small && (!small.visible || skip)) { P.forget(id + k); continue; } hit = press(P.touch(id + k, m, size, tip)) || hit; } return hit; }
  const api = { S, wall, small, SMALL, near, people, mute, block, ask, report, sent, note, draw, update, press, touch, BUTTONS, click: uv => press(P.hit(uv)) }; return api;
}
