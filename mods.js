// The mod menu: what it can switch on, the soundboard, and the screen it is drawn on. The screen hangs in the vent. Once
// you have used it there, a small copy comes along: G or the Mods button on a computer or phone, Y on the left controller in VR.
// Only people who opened the vent can switch anything on. Flying and the rest happen in game.js and vr.js, which ask has().
import * as T from 'three';
import { TITLES } from './staff.js';
import { MENU, TAGS, inVent } from './facility-plan.js';
import { ITEMS } from './cosmetics.js';
import { TREE } from './tech-plan.js';
import { screen, label, slab, F1, F2 } from './panel.js';
import { SKILLS } from './skills-plan.js';
import { K, surfaced } from './materials.js';
import { UNLOCKS } from './xp.js';

export const MODS = [
  ['fly', 'Fly', ['Hold Jump to go up, Shift to come down', 'Hold A to fly where you look, or pinch with bare hands']],
  ['platforms', 'Platforms', ['Jump in the air to put a platform under you', 'Squeeze grip to put a platform under that hand']],
  ['arms', 'Long arms', ['Taller, faster and higher jumps', 'Your hands reach almost twice as far']],
  ['speed', 'Speed boost', ['You run much faster', 'Your pushes throw you much further']],
  ['moon', 'Moon gravity', ['You fall slowly', 'You fall slowly']],
  ['rainbow', 'Rainbow fur', ['Everyone sees your colors change', 'Everyone sees your colors change']],
  ['stoker', 'Be the Stoker', ['You are the monster. Catch monkeys in Sector B. R sends fire over the floor', 'You are the monster. Touch monkeys in Sector B. X on the left sends fire over the floor']],
  ['skull', 'Be the skull monster', ['You are the monster of Level 2. Touch monkeys to catch them. R screams until they see almost nothing', 'His arms and hands are yours. X on the left screams until they see almost nothing']],
  ['flesh', 'Be the flesh monkey', ['You look like a normal monkey. Press B to shift into the monster of dreamcore, and B again to shift back. R pounces', 'You look like a normal monkey. Press B on the right to shift, and again to shift back. X on the left pounces']],
  ['siren', 'Be Mayday', ['You are the real siren monster, three monkeys tall, and a giant in Level 3. Touch monkeys to eat them. R sends out a ring of sound', 'Walk with the left stick, A jumps. His long arms and claws are your own. X on the left sends out a ring of sound']],
  ['guard', 'Be the lifeguard', ['You are the lifeguard of the flooded pool in dreamcore. Touch monkeys in the water to catch them. R throws a big wave', 'You are the lifeguard of the pool. His long arms are your own. X on the left throws a big wave']],
  ['barker', 'Be the Barker', ['You are the Barker of Level 4. Touch monkeys to catch them in the carnival. R makes you vanish and come out further on', 'His long arms and gloved hands are your own. X on the left makes you vanish and come out further on']],
  ['yeti', 'Be Rime', ['You are Rime, the yeti of Level 5. Touch monkeys to catch them on the mountain. R breathes ice that freezes them', 'His long white arms are your own. X on the left breathes ice that freezes them']],
  ['nobody', 'Be Major Nobody', ['You are Major Nobody, the empty space suit of Level 6. Touch monkeys to catch them on the moon. R throws everyone in a ring ahead of you off the ground', 'The big gloves are your own hands. X on the left throws everyone in a ring ahead of you off the ground']],
];
// Abilities are switched on like mods, one at a time, on a page of their own. What they do is in a file each.
export const ABILITIES = [['punch', 'Slingshot punch', ['F or a click throws a fist that stretches up to 7 metres', 'Point a hand and pull its trigger, or pinch']],
  ['nova', 'Purple Nova', ['F or a click pulls red and blue together into a big blast', 'Hold up both hands and pull a trigger, or pinch']],
  ['slash', 'Phantom Slash', ['F or a click sends three fast blades flying', 'Point a hand and pull its trigger, or pinch. Turn your hand to turn the blades']],
  ['pistol', 'Pistol', ['F or a click shoots. It reloads by itself after 12 shots', 'Point your right hand and pull its trigger, or pinch']],
  ['stick', 'Bonk stick', ['F or a click swings it. BONK! They go flying', 'It is in your right hand. Really swing it at someone']],
  ['domain', 'Endless Night', ['F or a click takes everyone near you into the night sky', 'Pull a trigger, or pinch. Everyone near you is taken along']],
  // these four are in powers.js
  ['dawn', 'Dawn Cannon', ['F or a click gathers light, and then a huge beam goes off', 'Hold your hands together and pull a trigger, or pinch']],
  ['thunder', 'Thunder Step', ['F or a click turns you into lightning for 9 metres', 'Point a hand and pull its trigger, or pinch. The lightning runs, you stay']],
  ['frost', 'Frost Garden', ['F or a click sends ice over the ground that freezes players', 'Point a hand and pull its trigger, or pinch. Ice runs that way']],
  ['troop', 'Monkey Troop', ['F or a click calls four copies of you. They chase the nearest players', 'Point a hand and pull its trigger, or pinch. Four copies of you run']]], PAGES = ['Mods', 'Sounds', 'Abilities', 'Monsters', 'Admin cosmetics'];
// The owner's own powers. They are switched on in the owner menu (banmenu.js) and nobody else has them, not even admins.
export const OWNED = [['quake', 'Quake', ['F or a click shakes the ground, and then your punch cracks the air', 'Hold a trigger until your fist shakes, and punch! Or point and let go']],
  ['jet', 'Jet', ['W flies, A and D steer, Space goes up, Shift goes down. F or a click BOOSTS', 'Left stick flies and steers, right stick goes up and down. A trigger BOOSTS. X gets you out']], // jet.js
  ['undertow', 'Undertow', ['You are Undertow, a giant from the deep sea. F, R or a click fires the tractor beam where you look. It drags everyone in it to you', 'Walk with the left stick, A jumps. A trigger, or X on the left, fires the tractor beam where you look']]]; // skills.js has the beam
export const SOUNDS = [['horn', 'Air horn'], ['boing', 'Boing'], ['toot', 'Fart'], ['trombone', 'Sad trombone'], ['laser', 'Laser'], ['rimshot', 'Ba dum tss'], ['siren', 'Siren'], ['hoot', 'Monkey']];
export const BEASTS = ['stoker', 'skull', 'siren', 'flesh', 'guard', 'barker', 'yeti', 'nobody']; // the monsters you can be, one at a time. They have a page of their own
export const WORN = Object.keys(ITEMS).filter(id => ITEMS[id].admin); // the admin cosmetics, on a page of their own
export const TESTED = ['stoker', 'skull']; // the monsters that beta testers can be too
const SWITCHES = [...MODS, ...ABILITIES, ...OWNED], W = 980, H = 700, SMALL = .4, BIG = .56, WALL = 1.2, PLATE = .04, REST = 350; // screen pixels, the size of the copy you carry, and with the monsters on it, how much bigger the wall's screen is then, how thick a platform is, and the least time between two sounds
const PLAIN = MODS.filter(m => !BEASTS.includes(m[0])), WILD = MODS.filter(m => BEASTS.includes(m[0])), RISING = [...BEASTS].sort((a, b) => UNLOCKS[a] - UNLOCKS[b]); // RISING: the first one you unlock comes first
const BUTTONS = [...MODS.map(m => { const i = PLAIN.indexOf(m), j = WILD.indexOf(m); return i < 0 ? { mod: m[0], label: m[1], does: SKILLS[m[0]].name, page: 3, x: 24 + j % 3 * 316, y: 84 + (j / 3 | 0) * 246, w: 300, h: 230 } : { mod: m[0], label: m[1], page: 0, x: 24 + i % 3 * 316, y: 84 + (i / 3 | 0) * 246, w: 300, h: 230 }; }), ...SOUNDS.map((s, i) => ({ sound: i, label: s[1], page: 1, x: 24 + i % 4 * 237, y: 84 + (i / 4 | 0) * 246, w: 221, h: 230 })), ...ABILITIES.map((m, i) => ({ mod: m[0], label: m[1], page: 2, x: 24 + i % 3 * 316, y: 84 + (i / 3 | 0) * 124, w: 300, h: 112 })), ...WORN.map((id, i) => ({ wear: id, label: ITEMS[id].name, page: 4, x: 24 + i % 3 * 316, y: 84 + (i / 3 | 0) * 246, w: 300, h: 230 })), { call: 'bird', label: 'Whistle for Jordan', page: 2, x: 340, y: 456, w: 616, h: 112 }, ...PAGES.map((name, i) => ({ to: i, label: name, x: 24 + [0, 2, 3, 1, 4][i] * 189, y: 588, w: 176, h: 92 }))], HOME = BUTTONS.map(b => b.x); // the mods come first and the sounds next: the number keys count on it

export const TAG_BUTTONS = [...Object.keys(TITLES), ''].map((tag, i) => ({ tag, label: TITLES[tag]?.[0] ?? 'NO TAG', x: 30, y: 116 + i * 144, w: 740, h: 126 })); // the tag board

export function createMods({ scene, staff, me, monkey, sound, world, calm, coarse, onPaint, muted, wallet, level = () => 1 }) {
  const ROUND = { on: false, beast: '', speed: 1, gravity: 1 }; // while you play Become the Monster (rounds.js): your own mods wait, and beast is the monster you are in it
  const on = Object.fromEntries(SWITCHES.map(m => [m[0], false])), S = { page: 0, taken: false, carry: false, hint: '', vr: false, long: 0, fur: null, rev: 0, last: 0, at: -1e9, lit: -1, litT: 0 }; let t = 0, dirty = true;
  const able = new Set(ABILITIES.map(m => m[0])), owned = new Set(OWNED.map(m => m[0])), open = k => staff.S.in || staff.able && TESTED.includes(k) || !staff.barred && level() >= UNLOCKS[k], has = k => !ROUND.on && on[k] && (owned.has(k) ? staff.S.rank === 'owner' : BEASTS.includes(k) ? open(k) : staff.S.in || staff.able && able.has(k)), him = () => has('flesh'), beast = () => { if (ROUND.on) return ROUND.beast; if (S.deep && has('undertow')) return 'undertow'; const k = BEASTS.find(has) ?? ''; return k === 'flesh' && !S.shifted ? '' : k; }; // the shifter is a monkey until you press B

  // What is in your own menu: everyone has the monsters, which player levels unlock (open, xp.js). Beta testers also have the abilities, the whistle for Jordan and the beta cosmetics, and staff has everything.
  const kind = () => staff.S.in ? 'all' : staff.able ? 'some' : staff.barred ? 'none' : 'beasts', shut = b => BEASTS.includes(b.mod) && !open(b.mod);
  const mine = b => staff.S.in || BEASTS.includes(b.mod) || staff.able && (b.to != null ? b.to > 1 : b.call ? true : b.mod ? able.has(b.mod) : !!b.wear && !!ITEMS[b.wear].beta);

  // ---- the screen
  const P = screen(W, H, MENU.w, MENU.h, BUTTONS), wall = P.mesh(), small = new T.Group(); wall.position.set(MENU.x, MENU.y, MENU.z); wall.rotation.y = Math.PI; scene.add(wall, small);
  small.add(P.mesh(), Object.assign(new T.Mesh(new T.BoxGeometry(MENU.w + .05, MENU.h + .05, .04), surfaced(new T.MeshStandardMaterial({ color: 0x4a2f1e, roughness: .6 }), { kind: K.wood })), { castShadow: true })); small.children[1].position.z = -.022; small.scale.setScalar(SMALL); small.visible = false;
  function draw() {
    dirty = false; const { g } = P; g.fillStyle = '#14301c'; g.fillRect(0, 0, W, H); label(g, S.hint || 'Press a mod to switch it on', W / 2, 40, `800 32px ${F2}`, '#f7ecd4', W - 60);
    BUTTONS.forEach((b, i) => { if (b.off) return; if (b.does) { beastly(g, b, on[b.mod], shut(b)); return; } if (b.to != null) { const here = b.to === S.page; slab(g, b, here ? '#f7ecd4' : '#2c5236', 18); label(g, b.label, b.x + b.w / 2, b.y + 48, `400 42px ${F1}`, here ? '#24160c' : '#f7ecd4', b.w - 24); return; } const own = !b.wear || wallet().owns(b.wear), lit = b.call ? api.called() : b.mod ? on[b.mod] : b.wear ? own && wallet().wears(b.wear) : S.lit === i, c = lit ? '#3a2417' : '#fff8e6'; slab(g, b, lit ? '#ffd21f' : !own ? '#4c5a50' : b.wear ? '#8a4fd0' : b.call ? '#d9a21b' : b.mod ? '#5d8a3c' : '#c4613a', 18); label(g, b.label, b.x + b.w / 2, b.y + b.h / 2 - (b.mod || b.wear ? 14 : 0), `400 ${b.mod || b.wear ? b.h < 130 ? 36 : 42 : b.call ? 44 : 34}px ${F1}`, c, b.w - 24); if (b.mod || b.wear) label(g, !own ? 'OWNER ONLY' : b.wear ? lit ? 'WEARING' : 'PUT ON' : lit ? 'ON' : 'OFF', b.x + b.w / 2, b.y + b.h - (b.h < 130 ? 26 : 34), `800 26px ${F2}`, c); }); P.tex.needsUpdate = true;
  }
  // One monster: its name on as many lines as it needs, its ability, and whether you are it
  function beastly(g, b, lit, locked) {
    if (locked) lit = false; const c = lit ? '#3a2417' : locked ? '#c3ccc4' : '#fff8e6', name = b.label.replace(/^Be (the )?/, '').toUpperCase(), x = b.x + b.w / 2; slab(g, b, lit ? '#ffd21f' : locked ? '#3b4a40' : '#5d8a3c', 22); let px = 54; const max = b.w - 28, words = name.split(' '); g.font = `400 ${px}px ${F1}`; const lines = g.measureText(name).width <= max ? [name] : words; while (px > 30 && lines.some(l => (g.font = `400 ${px}px ${F1}`, g.measureText(l).width > max))) px -= 2;
    const mid = b.y + b.h * .36; lines.forEach((l, i) => label(g, l, x, mid + (i - (lines.length - 1) / 2) * px, `400 ${px}px ${F1}`, c, max)); label(g, b.does, x, b.y + b.h - 74, `800 28px ${F2}`, c, max); label(g, locked ? 'PLAYER LVL ' + UNLOCKS[b.mod] : lit ? 'ON' : 'OFF', x, b.y + b.h - 34, `800 28px ${F2}`, locked ? '#ffd21f' : c, max);
  }
  const turn = page => { S.page = page; let n = 0; wall.scale.setScalar(page === 3 ? WALL : 1); BUTTONS.forEach((b, i) => { b.off = !mine(b) || b.page != null && b.page !== page; b.x = HOME[i]; if (b.to != null) { b.w = staff.tester ? 300 : 176; if (staff.tester) b.x = 24 + [2, 3, 4].indexOf(b.to) * 316; if (b.to === 4) b.label = staff.tester ? 'Beta cosmetics' : PAGES[4]; } else if (b.page === 3 && !b.off) { const few = WILD.filter(m => mine({ mod: m[0] })).length, wide = few < 3 ? few : few < 5 ? 2 : few < 7 ? 3 : 4, tall = Math.ceil(few / wide), gap = 14, w = (W - 48 - gap * (wide - 1)) / wide, h = (490 - gap * (tall - 1)) / tall; b.w = w; b.h = h; const m = RISING.indexOf(b.mod); b.x = 24 + m % wide * (w + gap); b.y = 84 + (m / wide | 0) * (h + gap); } else if (b.wear && !b.off) { b.x = 24 + n % 3 * 316; b.y = 84 + (n / 3 | 0) * 246; n++; } }); S.hint = page === 0 ? '' : page === 1 ? 'Everyone in your room hears these' : page === 2 ? 'Press an ability to switch it on' : page === 4 ? 'Press one to put it on or take it off' : 'Pick the monster you want to be'; dirty = true; }; turn(0);
  document.fonts?.load?.('400 40px "Lilita One"').then(() => { dirty = true; }).catch(() => {});

  // ---- the tag board: which title you wear above your name
  const Q = screen(800, 700, TAGS.w, TAGS.h, TAG_BUTTONS), board = Q.mesh(), back = new T.Mesh(new T.BoxGeometry(.035, TAGS.h + .05, TAGS.w + .05), surfaced(new T.MeshStandardMaterial({ color: 0x4a2f1e, roughness: .6 }), { kind: K.wood })); board.position.set(TAGS.x, TAGS.y, TAGS.z); board.rotation.y = Math.PI / 2; back.position.set(TAGS.x - .02, TAGS.y, TAGS.z); scene.add(board, back);
  world.boxes.push({ x0: TAGS.x - .04, x1: TAGS.x, y0: TAGS.y - TAGS.h / 2 - .025, y1: TAGS.y + TAGS.h / 2 + .025, z0: TAGS.z - TAGS.w / 2 - .025, z1: TAGS.z + TAGS.w / 2 + .025, sound: 'metal', touch: true });
  function drawTags() {
    const { g } = Q; g.fillStyle = '#14301c'; g.fillRect(0, 0, 800, 700); label(g, 'PICK YOUR TAG', 400, 60, `400 56px ${F1}`, '#ffd21f', 740);
    for (const b of TAG_BUTTONS) { const can = staff.may(b.tag), on = can && staff.S.tag === b.tag, c = on ? '#fff8e6' : can ? '#24160c' : '#8a8a80'; if (on) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(b.x - 9, b.y - 9, b.w + 18, b.h + 18, 30); g.fill(); } slab(g, b, !can ? '#33443a' : TITLES[b.tag]?.[1] ?? '#c9bfa8', 22); label(g, b.label, 400, b.y + (on || !can ? 50 : 66), `400 60px ${F1}`, can ? '#24160c' : c, 700); if (on || !can) label(g, on ? 'WEARING' : 'LOCKED', 400, b.y + 98, `800 28px ${F2}`, can ? '#24160c' : c); } Q.tex.needsUpdate = true;
  }
  function wear(tag) { const ok = staff.wear(tag); sound.play(ok ? 'tick' : 'buzz', { vol: .5 }); return ok; }

  // ---- pressing things
  function press(i) {
    const b = BUTTONS[i]; if (!b || !mine(b) || kind() === 'none') return false; if (shut(b)) { S.hint = `Reach player level ${UNLOCKS[b.mod]} to ${b.label[0].toLowerCase() + b.label.slice(1)}. You are level ${level()}`; sound.play('buzz', { vol: .4 }); dirty = true; api.onChange?.(); return true; } S.taken = true; S.lit = i; S.litT = .25; dirty = true; api.onChange?.();
    if (b.to != null) { turn(b.to); sound.play('tick', { vol: .5 }); api.onChange?.(); return true; }
    if (b.mod) { on[b.mod] = !on[b.mod]; if (BEASTS.includes(b.mod)) { S.shifted = false; on.undertow = false; } if (b.page === 2) for (const [k] of [...ABILITIES, ...OWNED]) if (k !== b.mod) on[k] = false; for (const k of BEASTS) if (BEASTS.includes(b.mod) && k !== b.mod) on[k] = false; const m = SWITCHES.find(m => m[0] === b.mod); S.hint = on[b.mod] ? S.vr ? m[2][1] : coarse && b.mod === 'fly' ? 'Hold Jump to go up, let go to float down' : m[2][0] : m[1] + ' is off'; sound.play('tick', { vol: .5 }); if (b.mod === 'platforms') plates.forEach((_, i) => clear(i)); if (b.mod === 'rainbow' && !on.rainbow) { S.fur = null; onPaint(); } api.onChange?.(); return true; }
    if (b.call) { S.hint = api.onCall(); api.relabel(); return true; } // bird.js
    if (b.wear) { const it = ITEMS[b.wear], ok = wallet().toggle(b.wear), yes = ok && wallet().wears(b.wear); S.hint = !ok ? 'The owner has to give you this one' : yes ? it.how ?? 'You are wearing: ' + (it.gives ?? it.name) : 'You took it off'; sound.play(ok ? 'tick' : 'buzz', { vol: .5 }); dirty = true; api.onChange?.(); return true; }
    const now = performance.now(); if (now - S.at < REST) return true; S.at = now; S.rev = S.rev % 1e6 + 1; S.last = b.sound; sound.play(SOUNDS[b.sound][0], { vol: .8 }); return true;
  }
  // One of the owner's powers, on or off. Returns what to tell them
  function power(k) { const m = OWNED.find(m => m[0] === k); if (!m || staff.S.rank !== 'owner') return ''; on[k] = !on[k]; if (on[k]) for (const o of [...able, ...owned, ...BEASTS]) if (o !== k) on[o] = false; dirty = true; api.onChange?.(); return on[k] ? k === 'jet' && coarse && !S.vr ? 'The stick flies and steers. Hold Up to climb, and tap Boost to go really fast' : m[2][S.vr ? 1 : 0] : m[1] + ' is off'; }
  // Beta testers carry a smaller menu: see mine(). They equip it at the equip station in the coin shop.
  let was = ''; function rights() { const now = kind(); if (now === was) return; const had = was; was = now; if (now === 'all') { if (had) { S.taken = S.carry = false; turn(0); } return; } S.taken = now !== 'none'; if (!S.taken || had) S.carry = false; for (const k in on) on[k] = false; turn(now === 'some' ? 2 : 3); }
  function strip() { for (const k in on) on[k] = false; plates.forEach((_, i) => clear(i)); S.carry = S.shifted = false; S.taken = !staff.S.in && kind() !== 'none'; S.fur = null; onPaint(); dirty = true; api.onChange?.(); } // the owner took your perms
  // the screen on the wall and the one you carry. skip: the hand that carries it
  function touch(id, tip, skip) { let hit = false; for (const [k, m, size] of [['w', wall, wall.scale.x], ['s', small, small.scale.x]]) { if (m === small && (!small.visible || skip)) { P.forget(id + k); continue; } hit = press(P.touch(id + k, m, size, tip)) || hit; } const b = skip ? null : TAG_BUTTONS[Q.touch(id + 'b', board, 1, tip)]; return b ? wear(b.tag) || true : hit; }
  const byBoard = p => Math.hypot(p.x - TAGS.x, p.z - TAGS.z), near = p => Math.min(Math.hypot(p.x - MENU.x, p.z - MENU.z), byBoard(p));

  // ---- platforms: two of your own, which are solid, and the other players', which are only to look at
  const steel = new T.MeshStandardMaterial({ color: 0xffd21f, emissive: 0x7a5200, roughness: .5 }), block = new T.BoxGeometry(1, 1, 1), plate = () => { const m = new T.Mesh(block, steel); m.visible = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const plates = [0, 1].map(() => ({ mesh: plate(), box: { x0: 0, y0: -99, z0: 0, x1: 0, y1: -99, z1: 0, sound: 'metal', plate: true }, half: 0, left: 0 })); world.boxes.push(...plates.map(p => p.box));
  const show = (m, x, y, z, half) => { m.position.set(x, y - PLATE / 2, z); m.scale.set(half * 2, PLATE, half * 2); m.visible = true; };
  function place(i, x, y, z, half, secs = Infinity) { const p = plates[i]; Object.assign(p.box, { x0: x - half, x1: x + half, y0: y - PLATE, y1: y, z0: z - half, z1: z + half }); p.half = half; p.left = secs; show(p.mesh, x, y, z, half); sound.play('metal', { at: [x, y, z], vol: .3 }); }
  function clear(i) { const p = plates[i]; if (!p.half) return; p.half = 0; p.box.y0 = p.box.y1 = -99; p.mesh.visible = false; }

  // ---- shared with a room
  const heard = new Map(), num = (n, m) => Number.isFinite(n) && Math.abs(n) < m, round = n => Math.round(n * 100) / 100;
  function share() { const p = plates.filter(p => p.half).map(p => [p.mesh.position.x, p.box.y1, p.mesh.position.z, p.half].map(round)); return { sb: S.rev ? [S.last, S.rev] : null, pl: p.length ? p : null, la: S.long > .5 ? 1 : null }; }
  function hear(peers, others) {
    const now = performance.now(), seen = new Set(); for (const [id, pr] of peers) {
      seen.add(id); let h = heard.get(id); const fresh = !h; if (fresh) heard.set(id, h = { rev: 0, at: -1e9, plates: [plate(), plate()] }); const b = pr.sb, o = others.get(id)?.monkey;
      if (Array.isArray(b) && SOUNDS[b[0]] && Number.isInteger(b[1]) && b[1] !== h.rev) { h.rev = b[1]; if (!fresh && o && now - h.at > REST * .8 && !muted(id)) { h.at = now; const p = o.root.position; sound.play(SOUNDS[b[0]][0], { at: [p.x, p.y + .6, p.z], vol: .8, ref: 3 }); } }
      h.plates.forEach((m, i) => { const q = Array.isArray(pr.pl) ? pr.pl[i] : null; if (Array.isArray(q) && num(q[0], 700) && num(q[1], 130) && num(q[2], 400) && num(q[3], .6)) show(m, q[0], q[1], q[2], Math.max(.05, Math.abs(q[3]))); else m.visible = false; });
    }
    for (const [id, h] of heard) if (!seen.has(id)) { h.plates.forEach(m => scene.remove(m)); heard.delete(id); }
  }

  const tint = new T.Color(); let hue = 0, step = 0;
  function update(dt, p) {
    t += dt; if (S.lit >= 0 && (S.litT -= dt) < 0) { S.lit = -1; dirty = true; } S.long += ((has('arms') && !inVent(p.x, p.z, .6) ? 1 : 0) - S.long) * (1 - Math.exp(-dt * 6)); if (S.long < .002) S.long = 0;
    plates.forEach((q, i) => { if (q.half && (q.left -= dt) < 0) clear(i); });
    if (has('rainbow')) { step += dt; hue = (hue + dt * (calm ? .04 : .14)) % 1; if (step > .2) { step = 0; S.fur = '#' + tint.setHSL(hue, .85, .52).getHexString(); monkey.setColor(S.fur, me.skin); } }
    if (dirty && (near(p) < 9 || small.visible)) { draw(); drawTags(); }
  }
  const tech = k => beast() ? 0 : TREE[k].step * (wallet().tech[k] ?? 0); // what you bought in the tech tree. Monsters are as fast and as long as they always were
  const api = { onCall: () => '', called: () => false, relabel() { for (const b of BUTTONS) if (b.call) b.label = api.called() ? 'Let Jordan fly' : 'Whistle for Jordan'; dirty = true; api.onChange?.(); }, S, on, strip, power, has, mine, shut, get only() { return kind() === 'beasts'; }, get any() { return kind() !== 'none'; }, beast, him, shift() { if (him()) S.shifted = !S.shifted; return S.shifted; }, press, touch, near, place, clear, share, hear, update, small, wall, board, byBoard, wear, redraw() { rights(); dirty = true; }, BUTTONS, clickTag: uv => { const b = TAG_BUTTONS[Q.hit(uv)]; return !!b && wear(b.tag); }, box: i => plates[i].box, click: uv => press(P.hit(uv)), leave() { hear([], new Map()); }, round: ROUND, tech, /* long arms, and what the arm upgrades add to them on a computer: at 1 the hands reach .9 further */ get longer() { return S.long + (1 - S.long) * tech('arms') / .9; }, get speed() { return (1 + tech('speed')) * (S.slow ?? 1) * (has('speed') ? 1.7 : 1) * (1 + .2 * S.long) * ROUND.speed; }, get size() { return S.page === 3 ? BIG : SMALL; }, get gravity() { return (has('moon') ? .3 : 1) * ROUND.gravity * (S.pull ?? 1); }, };
  return api;
}
