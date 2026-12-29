// The coin shop across the bridge: the building, its screens, and the turning monkey that wears what you pick.
// The screens work like the mod menu: press them with a fingertip in VR, or click. shop-page.js shows the same thing as a
// panel on the page. wallet.js keeps the coins, and cosmetics.js makes the things.
import { LITE } from './device.js';
import * as T from 'three';
import { K, surfaced, patchKinds } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHOP, DOLL, BOARDS, SHELF, ART, LIGHT, plan } from './shop-plan.js';
import { mesh } from './facility-plan.js';
import { inSector } from './sector-plan.js';
import { XMAS, coat } from './xmas-plan.js';
import { ITEMS, TABS, inTab, slotOf, build, dress, kit, drawVip, drawOG, reward, pictures } from './cosmetics.js';
import { GIFT } from './wallet.js';
import { screen, label, slab, F1, F2 } from './panel.js';
import { spawnMonkey } from './rig.js';
import { SEAT, grip } from './tractor.js';
import { drawTag } from './net.js';
import { XP } from './xp.js';
import { createTech } from './tech.js';
import { companionBody, whenLoaded } from './companion.js';

const light = (await (XMAS ? import('./shop-light-xmas.js') : import('./shop-light.js'))).default;
const W = 1100, H = 760, PER = 8, NEAR = 2.9;
const GRID = [...TABS.map(([tab], i) => ({ tab, x: 24 + i * 132.5, y: 88, w: 124.5, h: 62 })), ...Array.from({ length: PER }, (_, i) => ({ card: i, x: 24 + i % 4 * 266, y: 168 + (i / 4 | 0) * 226, w: 254, h: 212 })), { turn: -1, x: 24, y: 634, w: 92, h: 104 }, { turn: 1, x: 128, y: 634, w: 92, h: 104 }, { go: true, x: 732, y: 634, w: 344, h: 104 }];
const GIVE = { give: true, x: 392, y: 14, w: 280, h: 62, off: true }, SHOPGRID = [...GRID, GIVE]; // the owner's button for giving things away
const PERKS = [{ perk: 'menu', x: 440, y: 14, w: 190, h: 62, off: true }, { perk: 'tag', x: 640, y: 14, w: 190, h: 62, off: true }], CLOSETGRID = [...GRID, ...PERKS]; // for beta testers: their menu and their tag
const GIFTS = [{ gift: 'coins', x: 24, y: 150, w: 552, h: 190 }, { gift: 'all', x: 24, y: 370, w: 552, h: 190 }];
const BUNDLES = Object.keys(ITEMS).filter(id => ITEMS[id].usd);
export const money = n => n.toLocaleString('en-US'), dollars = n => '$' + n.toFixed(2);
export const priceOf = id => ITEMS[id].beta ? 'BETA TESTERS' : ITEMS[id].admin ? 'GIFT ONLY' : ITEMS[id].usd ? dollars(ITEMS[id].usd) : money(ITEMS[id].price);
function coin(g, x, y, r) { g.fillStyle = '#c98a10'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(x, y, r * .84, 0, 7); g.fill(); g.fillStyle = '#c98a10'; g.beginPath(); g.arc(x, y - r * .1, r * .5, .25, Math.PI - .25); g.arc(x, y - r * .42, r * .52, Math.PI - .55, .55, true); g.fill(); } // a banana on a coin

function face(g, x, y, r, fur) { const dot = (dx, dy, q, c) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * r, y + dy * r, q * r, 0, 7); g.fill(); }; for (const s of [-1, 1]) dot(s * .95, 0, .32, '#8f9696'); dot(0, 0, 1, fur); dot(0, .3, .62, '#a9b0b0'); for (const s of [-1, 1]) { dot(s * .32, -.02, .24, '#fff'); dot(s * .32, 0, .13, '#24160c'); } g.strokeStyle = '#4a4a4a'; g.lineWidth = r * .07; g.beginPath(); g.arc(x, y + r * .4, r * .28, .3, Math.PI - .3); g.stroke(); } // a player, on the gift screen

export function createShop({ scene, world, wallet, xp, staff, me, sound, calm, shells, maps }) {
  const S = { shop: { tab: 'hat', page: 0, pick: '' }, closet: { tab: 'hat', page: 0, pick: '' }, note: '', noteT: 0, gift: '', open: '', giving: false, who: '', back: '', busy: false }; // back: who already had the thing, so that the next press takes it back
  let pics = {}, dirty = true, near = null, doll = null, t = 0;
  const F = SHOP.y, mx = (SHOP.x0 + SHOP.x1) / 2;

  // ---- what the shop and the equip station do. Used by the screens and by the page
  // Gifts. The owner picks a thing, presses the gift button, and the cards then show the players in the room. game.js fills in post.
  let post = { can: () => false, players: () => [], send: async () => '' }, crowd = '', crowdT = 0; const mayGive = () => post.can(), player = id => post.players().find(p => p.id === id);
  const thing = id => ITEMS[id].gives ?? ITEMS[id].name; const the = id => (/'s /.test(thing(id)) ? '' : 'the ') + thing(id);
  function give(on = !S.giving) { if (S.busy) return; if (on && (!mayGive() || !S.shop.pick)) { sound.play('buzz', { vol: .4 }); return; } S.giving = on; S.who = S.note = S.back = ''; S.shop.page = 0; sound.play('tick', { vol: .4 }); refresh(); }
  async function send() {
    const p = player(S.who), id = S.shop.pick; if (S.busy || !p || !id) return; const off = S.back === p.id; S.back = ''; S.busy = true; say(off ? `Taking it from ${p.name}...` : `Giving it to ${p.name}...`); S.noteT = 20; refresh(); const how = p.device ? await post.send(p.id, id, off).catch(() => '') : ''; S.busy = false; if (how === 'had' && !off && ITEMS[id].admin) S.back = p.id;
    say(off && how === 'new' ? `${p.name} no longer has ${the(id)}` : off && how === 'had' ? `${p.name} did not have it any more` : S.back ? `${p.name} already has it. Press again to take it back` : how === 'new' ? `${p.name} got ${the(id)}!` : how === 'had' ? `${p.name} already has ${the(id)}` : how === 'late' ? `No answer from ${p.name}. They may need to refresh the game` : `That did not work. Try again`); S.noteT = 7; sound.play(how === 'new' ? 'coin' : 'buzz', { vol: how === 'new' ? .7 : .4 }); refresh();
  }
  const list = mode => { if (mode === 'shop' && S.giving) return post.players().map(p => p.id); const all = inTab(S[mode].tab); return mode === 'shop' ? all : all.filter(wallet.owns); };
  const pages = mode => Math.max(1, Math.ceil(list(mode).length / PER)), say = s => { S.note = s; S.noteT = 4; };
  const refresh = () => { dirty = true; api.onChange?.(); };
  function open(mode, tab) { if (S.busy && mode === 'shop') return; if (mode === 'shop') S.giving = false; S[mode].tab = tab; S[mode].page = 0; S[mode].pick = ''; sound.play('tick', { vol: .4 }); refresh(); }
  function wear(id) { if (!wallet.toggle(id)) return false; say(wallet.wears(id) && ITEMS[id].how || (ITEMS[id].solo ? 'Sent home: ' : wallet.wears(id) ? 'Now wearing: ' : 'Taken off: ') + (ITEMS[id].gives ?? ITEMS[id].name)); if (ITEMS[id].how) S.noteT = 8; sound.play('tick', { vol: .5 }); refresh(); return true; }
  function pick(mode, id) { if (!id) return; if (mode === 'closet') { wear(id); return; } if (S.giving) { if (S.busy) return; S.who = id; S.note = S.back = ''; sound.play('tick', { vol: .4 }); refresh(); return; } S.shop.pick = id; S.note = ''; sound.play('tick', { vol: .4 }); refresh(); }
  // The big button at the bottom: its words, and whether it can be pressed.
  function action(mode) {
    if (mode === 'closet') return { text: 'TAKE ALL OFF', on: wallet.wear.length > 0 }; if (S.giving) return S.busy ? { text: 'SENDING', on: false } : player(S.who) ? { text: S.back ? 'TAKE IT BACK' : 'GIVE IT', on: true, buy: true } : { text: 'PICK A PLAYER', on: false }; const id = S.shop.pick; if (!id) return { text: 'PICK SOMETHING', on: false };
    if (wallet.owns(id)) return { text: ITEMS[id].solo ? wallet.wears(id) ? 'SEND IT HOME' : 'CALL IT' : wallet.wears(id) ? 'TAKE IT OFF' : 'WEAR IT', on: true }; if (ITEMS[id].admin) return { text: ITEMS[id].beta ? 'FOR BETA TESTERS' : 'ONLY FROM THE OWNER', on: false }; if (ITEMS[id].usd) return { text: 'NOT FOR SALE YET', on: false }; const short = ITEMS[id].price - wallet.coins; return short > 0 ? { text: `NEED ${money(short)} MORE`, on: false } : { text: `BUY FOR ${money(ITEMS[id].price)}`, on: true, buy: true };
  }
  function go(mode) {
    const a = action(mode), id = S.shop.pick; if (!a.on) { sound.play('buzz', { vol: .4 }); return; } if (mode === 'closet') { wallet.bare(); say('You took everything off'); sound.play('tick', { vol: .5 }); refresh(); return; }
    if (S.giving) { send(); return; } if (!a.buy) { wear(id); return; } if (wallet.buy(id)) { const got = `+${xp.gain(XP.spend(ITEMS[id].price))} XP`; if (ITEMS[id].solo) { if (!wallet.wears(id)) wallet.toggle(id); say(`${got}. ${ITEMS[id].how}`); S.noteT = 8; } else say(`You got: ${ITEMS[id].name}! ${got}`); sound.play('coin', { vol: .7 }); } else sound.play('buzz', { vol: .4 }); refresh();
  }
  const words = mode => S.note || (mode === 'closet' ? list('closet').length ? 'Press a thing to put it on or take it off' : S.closet.tab === 'admin' ? 'Nothing here yet. The owner gives these away' : 'Nothing here yet. Get things at the shop' : S.shop.tab === 'friend' && !S.giving ? S.shop.pick ? wallet.owns(S.shop.pick) ? `${ITEMS[S.shop.pick].name}: yours. Only you can see it` : `${ITEMS[S.shop.pick].name}: follows you everywhere, and only you can see it` : 'Your own companion. Only you can see it' : S.giving ? !post.players().length ? 'Nobody else is here. Join a room first' : player(S.who) ? `Give ${the(S.shop.pick)} to ${player(S.who).name}?` : `Who gets ${the(S.shop.pick)}?` : S.shop.pick ? ITEMS[S.shop.pick].gives ? `Gives you the ${ITEMS[S.shop.pick].gives}` : ITEMS[S.shop.pick].name : 'Press a thing to try it on');
  // What beta testers put on here besides cosmetics
  const perked = k => k === 'menu' ? staff.S.menu : staff.S.tag === 'tester';
  function perk(k) { if (!staff.tester) return false; const on = !perked(k); if (k === 'menu') staff.equip(on); else staff.wear(on ? 'tester' : ''); say(k === 'tag' ? on ? 'You are wearing your BETA TEST tag' : 'You took your tag off' : on ? 'Beta menu equipped. Press G, or Y on the left controller' : 'You put the beta menu away'); S.noteT = 7; sound.play('tick', { vol: .5 }); refresh(); return true; }
  // The buttons in the room behind the vent: coins for owners and admins, everything for the owner.
  const mayGift = what => staff.S.in && (what === 'coins' || staff.S.rank === 'owner'), hasAll = () => wallet.count === Object.keys(ITEMS).length;
  function gift(what) { if (!mayGift(what) || what === 'all' && hasAll()) { sound.play('buzz', { vol: .4 }); return false; } if (what === 'coins') wallet.gift(GIFT); else wallet.all(); S.gift = what; S.giftT = .25; sound.play('coin', { vol: .7 }); refresh(); return true; }

  // ---- the screens
  const tree = createTech({ wallet, xp, sound, purse: (...a) => purse(...a), refresh: () => refresh() }), P = {}; for (const k in BOARDS) { const b = BOARDS[k], px = k === 'coins' ? [600, 600] : [W, H], p = P[k] = screen(...px, b.w, b.h, k === 'coins' ? GIFTS : k === 'tree' ? tree.BUTTONS : k === 'shop' ? SHOPGRID : CLOSETGRID); p.face = p.mesh(); p.face.position.set(b.x, b.y, b.z); p.face.rotation.y = b.ry; scene.add(p.face); const s = Math.cos(b.ry), z = k === 'coins' ? .11 : .13, frame = new T.Mesh(new T.BoxGeometry(b.w + .05, b.h + .05, z - .005), surfaced(new T.MeshStandardMaterial({ color: 0x4a2f1e, roughness: .6 }), { kind: K.wood })); frame.position.set(b.x, b.y, b.z - s * (z / 2 + .003)); if (k === 'shop' || k === 'closet') { p.face.position.z += .004; continue; } scene.add(frame); world.boxes.push({ x0: b.x - b.w / 2 - .025, x1: b.x + b.w / 2 + .025, y0: b.y - b.h / 2 - .025, y1: b.y + b.h / 2 + .025, z0: Math.min(b.z, b.z - s * z), z1: Math.max(b.z, b.z - s * z), sound: 'metal', touch: true }); }
  function purse(g, x, y) { const s = money(wallet.coins); g.font = `400 44px ${F1}`; const w = g.measureText(s).width; g.fillStyle = '#0006'; g.beginPath(); g.roundRect(x - w - 86, y - 29, w + 86, 58, 29); g.fill(); coin(g, x - w - 52, y, 23); label(g, s, x - w / 2 - 18, y + 3, `400 44px ${F1}`, '#ffd21f'); }
  function drawBoard(mode) {
    const p = P[mode], { g } = p, s = S[mode], ids = list(mode), base = mode === 'shop' ? '#14301c' : '#1c2748'; s.page = Math.min(s.page, pages(mode) - 1); g.fillStyle = base; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `400 56px ${F1}`; g.fillStyle = '#fff8e6'; g.fillText(s.tab === 'admin' ? 'ADMIN COSMETICS' : mode === 'shop' ? 'COIN SHOP' : 'EQUIP STATION', 26, 46, mode === 'shop' ? 356 : 404); purse(g, W - 24, 45); GIVE.off = !mayGive() || !S.shop.pick; for (const b of PERKS) b.off = !staff.tester;
    for (const b of mode === 'shop' ? SHOPGRID : CLOSETGRID) {
      if (b.off) continue; if (b.perk) { const on = perked(b.perk); slab(g, b, on ? '#ffd21f' : '#5a6a94', 16); label(g, b.perk === 'menu' ? 'BETA MENU' : 'BETA TAG', b.x + b.w / 2, b.y + 22, `400 30px ${F1}`, on ? '#3a2417' : '#fff8e6', b.w - 16); label(g, on ? 'EQUIPPED' : 'EQUIP', b.x + b.w / 2, b.y + 48, `800 19px ${F2}`, on ? '#3a2417' : '#fff8e6', b.w - 16); continue; } if (b.give) { slab(g, b, S.giving ? '#c4613a' : '#b388ff', 16); label(g, S.giving ? 'GO BACK' : 'GIVE AS A GIFT', b.x + b.w / 2, b.y + b.h / 2 + 2, `400 32px ${F1}`, S.giving ? '#fff8e6' : '#2a1a0c', b.w - 20); continue; }
      if (b.card != null && mode === 'shop' && S.giving) { const p = player(ids[s.page * PER + b.card]); if (p) { if (S.who === p.id) { g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(b.x - 6, b.y - 6, b.w + 12, b.h + 14, 24); g.fill(); } slab(g, b, '#f3e4c0', 18); face(g, b.x + b.w / 2, b.y + 72, 50, p.fur); label(g, p.name, b.x + b.w / 2, b.y + 150, `800 27px ${F2}`, '#3a2417', b.w - 16); label(g, p.key, b.x + b.w / 2, b.y + 184, `800 24px ${F2}`, '#8a6a4a', b.w - 40); continue; } }
      if (b.tab) { const on = s.tab === b.tab; slab(g, b, on ? '#ffd21f' : '#c4613a', 16); label(g, TABS.find(q => q[0] === b.tab)[1], b.x + b.w / 2, b.y + b.h / 2 + 2, `400 32px ${F1}`, on ? '#3a2417' : '#fff8e6', b.w - 16); }
      else if (b.card != null) {
        const id = ids[s.page * PER + b.card]; if (!id) { g.fillStyle = '#ffffff10'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 18); g.fill(); continue; } const it = ITEMS[id], own = wallet.owns(id), worn = wallet.wears(id), lit = mode === 'shop' ? s.pick === id : worn;
        if (lit) { g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(b.x - 6, b.y - 6, b.w + 12, b.h + 14, 24); g.fill(); } slab(g, b, '#f3e4c0', 18); if (pics[id]) g.drawImage(pics[id], b.x + b.w / 2 - 62, b.y + 6, 124, 124); label(g, it.name, b.x + b.w / 2, b.y + 146, `800 27px ${F2}`, '#3a2417', b.w - 16);
        const tag = worn ? it.solo ? 'WITH YOU' : 'WEARING' : own ? mode === 'shop' ? 'OWNED' : it.solo ? 'CALL' : 'WEAR' : priceOf(id); label(g, tag, b.x + b.w / 2 + (own || !it.price ? 0 : 16), b.y + 184, `400 32px ${F1}`, worn ? '#2c7a2f' : own ? '#4a6a8a' : '#a8451f', b.w - 40); if (!own && it.price) { g.font = `400 32px ${F1}`; coin(g, b.x + b.w / 2 - g.measureText(tag).width / 2 - 8, b.y + 181, 15); }
      } else if (b.turn) { const on = pages(mode) > 1; slab(g, b, on ? '#5d8a3c' : '#ffffff18', 16); label(g, b.turn < 0 ? '◀' : '▶', b.x + b.w / 2, b.y + b.h / 2, `400 44px ${F1}`, on ? '#fff8e6' : '#ffffff50'); }
      else { const a = action(mode); slab(g, b, a.on ? a.buy ? '#ffd21f' : '#5d8a3c' : '#4c5a50', 20); label(g, a.text, b.x + b.w / 2, b.y + b.h / 2 + 2, `400 42px ${F1}`, a.buy ? '#3a2417' : a.on ? '#fff8e6' : '#c8d0c4', b.w - 28); }
    }
    const w = words(mode); g.font = `800 28px ${F2}`; const bits = w.split(' '), rows = ['']; for (const q of bits) { const n = rows.length - 1; if (g.measureText(rows[n] + q).width > 460 && rows[n]) rows.push(q + ' '); else rows[n] += q + ' '; } rows.slice(0, 3).forEach((r, i) => label(g, r.trim(), 476, 686 + (i - (Math.min(3, rows.length) - 1) / 2) * 34, `800 28px ${F2}`, '#f7ecd4', 480)); p.tex.needsUpdate = true;
  }
  function drawCoins() {
    const { g } = P.coins; g.fillStyle = '#14301c'; g.fillRect(0, 0, 600, 600); purse(g, 420, 72); for (const b of GIFTS) { const may = mayGift(b.gift), done = b.gift === 'all' && hasAll(), lit = S.gift === b.gift; slab(g, b, lit ? '#fff3b0' : !may || done ? '#33443a' : b.gift === 'coins' ? '#ffd21f' : '#b388ff', 24); const c = !may || done ? '#a9b3a4' : '#2a1a0c'; label(g, b.gift === 'coins' ? '+1000 COINS' : 'EVERY COSMETIC', 300, b.y + 78, `400 64px ${F1}`, c, 510); label(g, !may ? b.gift === 'all' ? 'OWNER ONLY' : 'LOCKED' : done ? 'You have them all' : b.gift === 'coins' ? 'Press as often as you like' : 'Unlocks the whole shop for you', 300, b.y + 140, `800 27px ${F2}`, c, 510); } P.coins.tex.needsUpdate = true;
  }
  { const b = BOARDS.tree, back = new T.Mesh(new T.BoxGeometry(1.12, .32, .06), surfaced(new T.MeshStandardMaterial({ color: 0x4a2f1e, roughness: .6 }), { kind: K.wood })); back.position.set(b.x, F + 1.34, SHOP.z0 + .03); scene.add(back, tree.sign(b.x, F + 1.34, SHOP.z0 + .064)); }
  function press(k, i) {
    if (k === 'tree') return tree.press(i);
    const b = (k === 'coins' ? GIFTS : k === 'shop' ? SHOPGRID : CLOSETGRID)[i]; if (!b) return false; if (b.perk) return perk(b.perk); if (b.give) { give(); return true; } if (b.gift) { gift(b.gift); return true; } if (b.tab) open(k, b.tab); else if (b.card != null) pick(k, list(k)[S[k].page * PER + b.card]); else if (b.turn) { const n = pages(k); if (n < 2) return false; S[k].page = (S[k].page + b.turn + n) % n; sound.play('tick', { vol: .4 }); refresh(); } else go(k); return true;
  }
  const away = (k, p) => Math.hypot(p.x - BOARDS[k].x, p.z - BOARDS[k].z), at = p => { let best = null, d = NEAR; for (const k in BOARDS) { const a = away(k, p); if (a < d && (k !== 'coins' || staff.S.in && a < 2.3)) { d = a; best = k; } } return best; };

  // ---- the building: baked light and the facility's own textures, so it looks the same and draws fast. shop-plan.js describes it
  const group = new T.Group(), pic = document.createElement('canvas'); pic.width = pic.height = ART.size; const tex = new T.CanvasTexture(pic); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; group.name = 'shop'; scene.add(group);
  const HATS = ['party', 'cowboy', 'frog', 'tophat', 'crown', 'wizard', 'viking', 'pirate', 'santa', 'propeller'], SIDE = ['chain', 'jet', 'shell', 'headphones'];
  function paint() {
    const g = pic.getContext('2d'), cream = '#f7ecd4', terra = '#c4613a', brown = '#4a2f1e', must = '#dda23c', green = '#5d8a3c'; g.fillStyle = cream; g.fillRect(0, 0, ART.size, ART.size);
    const on = (k, f) => { const [x, y, w, h] = ART[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); }, card = (x, y, w, h, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, edge = (w, h, c = terra) => { card(0, 0, w, h, cream); card(14, 14, w - 28, h - 28, c, 18); card(24, 24, w - 48, h - 48, cream, 12); };
    on('name', (w, h) => { edge(w, h); coin(g, 170, h / 2, 96); coin(g, w - 170, h / 2, 96); label(g, 'COIN SHOP', w / 2, 142, `400 168px ${F1}`, terra, 1000); label(g, 'EST. 1964   ·   ALL MONKEYS WELCOME', w / 2, 256, `800 40px ${F2}`, brown, 1000); });
    for (const [k, a, b] of [['shop', 'COIN SHOP', 'HATS  ·  GLASSES  ·  WINGS'], ['closet', 'EQUIP STATION', 'WEAR WHAT YOU OWN']]) on(k, (w, h) => { card(0, 0, w, h, cream); card(0, 0, w, 18, terra); card(0, h - 18, w, 18, terra); label(g, a, w / 2, 84, `400 82px ${F1}`, brown, 700); label(g, b, w / 2, 144, `800 34px ${F2}`, terra, 700); });
    const tags = (k, ids, n) => on(k, (w, h) => { card(0, 0, w, h, cream); card(0, 0, w, 5, terra); ids.forEach((id, i) => label(g, `${ITEMS[id].name}  ${priceOf(id)}`, (i + .5) * w / n, h / 2 + 4, `800 26px ${F2}`, brown, w / n - 14)); }); tags('hats', HATS, HATS.length); tags('side', SIDE, SIDE.length);
    on('bundles', (w, h) => { card(0, 0, w, h, green); card(16, 16, w - 32, h - 32, cream, 24); card(28, 28, w - 56, h - 56, green, 18); label(g, 'BUNDLES', w / 2, 96, `400 104px ${F1}`, cream); BUNDLES.forEach((id, i) => { const x = 62 + i * 488, it = ITEMS[id]; card(x, 172, 460, 474, cream, 26); label(g, it.name.toUpperCase(), x + 230, 222, `400 52px ${F1}`, brown, 420); if (id === 'vip') drawVip(g, x + 110, 310, 100); else if (id === 'og') drawOG(g, x + 230, 362, 92); else if (pics[id]) { g.save(); g.beginPath(); g.roundRect(x + 124, 256, 212, 212, 20); g.clip(); g.drawImage(pics[id], x + 124, 256, 212, 212); g.restore(); } label(g, 'Gives you the ' + it.gives, x + 230, 508, `800 29px ${F2}`, brown, 420); label(g, dollars(it.usd), x + 230, 588, `400 82px ${F1}`, terra); }); card(62, 676, w - 124, 124, terra, 22); label(g, 'NOT FOR SALE YET', w / 2, 744, `400 100px ${F1}`, cream, w - 200); });
    on('coin', w => { card(0, 0, w, w, '#e2d2b6'); coin(g, w / 2, w / 2, 250); });
    on('daily', (w, h) => { card(0, 0, w, h, must); card(16, 16, w - 32, h - 32, cream, 14); label(g, 'COME BACK', w / 2, 74, `400 58px ${F1}`, terra, 320); label(g, 'EVERY DAY', w / 2, 134, `400 58px ${F1}`, terra, 320); coin(g, w / 2, 262, 92); label(g, '+100 COINS', w / 2, 404, `400 60px ${F1}`, brown, 320); label(g, 'Just for saying hello', w / 2, 458, `800 26px ${F2}`, brown, 320); });
    on('skins', (w, h) => { card(0, 0, w, h, brown); card(14, 14, w - 28, h - 28, terra, 14); label(g, 'NEW SKINS', w / 2, 62, `400 62px ${F1}`, cream, 330); ['galaxy', 'glass'].forEach((id, i) => { const y = 104 + i * 176; card(34, y, w - 68, 164, cream, 14); if (pics[id]) g.drawImage(pics[id], 42, y + 8, 148, 148); label(g, id.toUpperCase(), 268, y + 64, `400 46px ${F1}`, brown, 150); label(g, dollars(ITEMS[id].usd), 268, y + 112, `400 36px ${F1}`, terra); }); label(g, 'Not for sale yet', w / 2, 476, `800 24px ${F2}`, cream); });
    on('out', (w, h) => { card(0, 0, w, h, green); card(8, 8, w - 16, h - 16, cream, 10); card(14, 14, w - 28, h - 28, green, 8); label(g, 'TO THE BRIDGE', w / 2, h / 2 + 3, `400 58px ${F1}`, cream, 440); }); tex.needsUpdate = true;
  }
  {
    const plan3 = plan(), M = mesh(coat(plan3.patches, 'shop')), img = new Image(), baked = new T.Texture(img), col = new T.Color(); Object.assign(baked, { colorSpace: T.SRGBColorSpace, flipY: false, generateMipmaps: false, minFilter: T.LinearFilter, channel: 1 }); img.onload = () => { baked.needsUpdate = true; }; img.src = light; world.boxes.push(...plan3.boxes); world.colliders.push(...plan3.posts);
    for (const m in M) {
      const o = M[m], g = new T.BufferGeometry(), [k, map] = maps[m] ?? [1, m === 'art' ? tex : null]; g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.uv.map(q => q / k), 2)); g.setAttribute('uv1', new T.Float32BufferAttribute(o.luv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(o.col.flatMap(c => m === 'art' ? [1, 1, 1] : col.set(c).toArray()), 3)); g.setIndex(o.idx);
      const mat = new T.MeshBasicMaterial({ vertexColors: true, map, side: m === 'leaf' ? T.DoubleSide : T.FrontSide }); if (m === 'glow') mat.color.setScalar(3.2); else { mat.lightMap = baked; mat.lightMapIntensity = LIGHT.range * Math.PI; } if (m === 'paint') { g.setAttribute('surf', patchKinds(plan3.patches, o.id, o.pos)); surfaced(mat); } group.add(new T.Mesh(g, mat));
    }
    { const panes = plan3.glass.map(([o, U, V]) => { const g = new T.BufferGeometry(), P = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].flatMap(([u, v]) => o.map((q, i) => q + U[i] * u + V[i] * v)); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); return g; }), m = new T.Mesh(mergeGeometries(panes), new T.MeshBasicMaterial({ color: 0xfff0d2, transparent: true, opacity: .1, side: T.DoubleSide, depthWrite: false })); m.renderOrder = 2; group.add(m); }
    { const all = plan3.boxes.filter(b => b.shade), m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), all.length), X = new T.Matrix4(); all.forEach((b, i) => m.setMatrixAt(i, X.makeScale(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0).setPosition((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2))); m.castShadow = true; group.add(m); } // blocks the real sun, and is never seen
    // what stands on the shelves, drawn as one thing for each material
    const heaps = new Map(), show = (id, x, y, z, ry, size = 1) => { const box = new T.Box3(), all = build(id).flat(); for (const [g] of all) { g.computeBoundingBox(); box.union(g.boundingBox); } const c = box.getCenter(new T.Vector3()), m = new T.Matrix4().makeRotationY(ry).scale(new T.Vector3(size, size, size)).multiply(new T.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z)).premultiply(new T.Matrix4().makeTranslation(x, y, z)); for (const [g, mat] of all) (heaps.get(mat) ?? heaps.set(mat, []).get(mat)).push(g.clone().applyMatrix4(m)); };
    const long = SHOP.x1 - SHOP.x0, a = -30.6, b = -28.3; HATS.forEach((id, i) => show(id, SHOP.x0 + (i + .5) * long / HATS.length, SHELF.y, SHELF.z, .15)); SIDE.forEach((id, i) => show(id, SHOP.x1 - .27, SHELF.side, a + (i + .5) * (b - a) / SIDE.length, id === 'jet' || id === 'shell' ? Math.PI / 2 : -Math.PI / 2, .95));
    for (const [mat, list] of heaps) { const m = new T.Mesh(mergeGeometries(list), mat); m.receiveShadow = true; group.add(m); }
    paint(); document.fonts?.load?.('400 40px "Lilita One"').then(() => { paint(); dirty = true; }).catch(() => {});
  }
  const spinner = new T.Group(); { const k = kit(); k.cyl(.34, .34, .07, 0, 0, 0, 0xffc21f, 's', [Math.PI / 2, 0, 0], 40); k.add(new T.TorusGeometry(.33, .035, 10, 40), 0xe09a12, 's'); for (const s of [1, -1]) k.add(new T.TorusGeometry(.17, .04, 8, 20, 2.3).rotateZ(-2.72).translate(0, .06, s * .04), 0xe09a12, 's'); for (const [g, m] of k.done()) { const o = new T.Mesh(g, m); o.castShadow = true; spinner.add(o); } spinner.position.set(mx, F + SHOP.h + 1.3, SHOP.z1 + .35); group.add(spinner); } // the big coin on the roof

  // ---- the monkey on the turntable. It wears your things, and the one you are looking at
  const badge = new T.Sprite(new T.SpriteMaterial({ depthWrite: false, toneMapped: false })); badge.scale.set(.96, .3, 1); badge.visible = false; scene.add(badge); let told = '', painted = '', guest = null, guests = null; whenLoaded(() => { guests = {}; pics = { ...pics }; refresh(); });
  function outfit() { const w = Object.fromEntries(wallet.wear.map(id => [slotOf(id), id])); if (near === 'shop' && S.shop.pick) w[slotOf(S.shop.pick)] = S.shop.pick; return Object.values(w); }
  function pose(dt, p) {
    const show = Math.hypot(p.x - DOLL.x, p.z - DOLL.z) < 9; { const id = show && near === 'shop' && ITEMS[S.shop.pick]?.solo ? S.shop.pick : ''; if (id !== guest?.id && (guest || id && guests)) { if (guest) scene.remove(guest.root); guest = id ? guests[id] ??= companionBody(id, S.vr ? 2 : undefined) : null; if (guest) scene.add(guest.root); } if (guest) { const fish = guest.K.fish; guest.root.position.set(DOLL.x, F + .28 + (fish ? .55 : 0), DOLL.z); guest.root.scale.setScalar(fish ? 1.9 : 1.25); guest.root.rotation.y = calm ? .6 : t * .6; guest.S.speed = 0; guest.tick(dt, calm); if (doll) doll.root.visible = badge.visible = false; return; } } // a companion stands there by itself
    if (!show) { if (doll) doll.root.visible = badge.visible = false; return; } if (!doll) { doll = spawnMonkey(S.vr ? Math.min(shells, 2) : shells); doll.lighten(LITE || S.vr ? .02 : .014); scene.add(doll.root); doll.root.position.set(DOLL.x, F + .28, DOLL.z); } doll.root.visible = badge.visible = true; doll.shells.forEach((m, i) => { m.visible = !S.vr || i % 2 === 1; });
    const c = me.fur + me.skin; if (c !== painted) { painted = c; doll.setColor(me.fur, me.skin); } const ids = outfit(); dress(doll, ids); const back = near === 'shop' && ITEMS[S.shop.pick]?.slot === 'back';
    const r = doll.root, rides = ids.some(id => slotOf(id) === 'ride'); r.position.set(DOLL.x, F + .28, DOLL.z); r.rotation.y = calm ? back ? 2.6 : .3 : t * .6; if (rides) { doll.ride ??= { yaw: null, steer: 0, flat: true, at: r.position.clone() }; r.position.x += Math.sin(r.rotation.y) * SEAT.z; r.position.z += Math.cos(r.rotation.y) * SEAT.z; r.position.y += SEAT.y; } else doll.ride = null; r.updateMatrixWorld(true); for (const a of doll.arms) { r.localToWorld(a.target.copy(a.rest)); a.dir.copy(a.along).applyQuaternion(r.quaternion); a.nor.copy(a.palm).applyQuaternion(r.quaternion); a.curl = .12; if (rides) { grip(doll.ride.at, r.rotation.y, 0, a.sx, a.target, a.dir, a.nor); a.curl = .8; } a.elbow = rides ? -1.1 : undefined; } doll.solve(dt); doll.face(dt);
    const tag = [me.name, staff.S.tag, xp.level, ...ids].join(); if (tag !== told) { told = tag; drawTag(badge, { name: me.name, level: xp.level, title: staff.S.tag, wear: ids }); } badge.position.set(DOLL.x, F + 1.62 - .28 + (rides ? SEAT.y : 0), DOLL.z + .5);
  }
  function update(dt, p) {
    group.visible = !inSector(p.x, p.z); t += dt; if (!calm) spinner.rotation.y = t * .9; const was = near; near = at(p); tree.update(dt); if (S.noteT > 0 && (S.noteT -= dt) <= 0) { S.note = ''; refresh(); } if (S.gift && (S.giftT -= dt) < 0) { S.gift = ''; dirty = true; }
    if (S.giving && !S.busy && (near !== 'shop' || !mayGive())) { S.giving = false; refresh(); } if (S.giving && (crowdT -= dt) < 0) { crowdT = .3; const now = JSON.stringify(post.players()); if (now !== crowd) { crowd = now; refresh(); } } if (was !== near) dirty = true; const by = Math.hypot(p.x - mx, p.z - SHOP.z0) < 14; if (dirty && (by || staff.S.in && away('coins', p) < 8)) { dirty = false; drawBoard('shop'); drawBoard('closet'); tree.draw(P.tree); drawCoins(); } pose(dt, p);
  }
  const live = (k, p) => away(k, p) < (k === 'coins' ? 2.5 : 3.2) && (k !== 'coins' || staff.S.in);
  const api = {
    S, P, tree, perk, perked, list, action, words, pick, go, open, gift, mayGift, hasAll, at, press, update, wear, refresh, outfit, give, mayGive, player, face, set post(p) { post = p; }, get tester() { return staff.tester; }, get pics() { return pics; }, get doll() { return doll; },
    near: p => Math.min(...Object.keys(BOARDS).filter(k => k !== 'coins' || staff.S.in).map(k => away(k, p))),
    touch(id, tip) { let hit = false; for (const k in P) if (live(k, tip)) hit = press(k, P[k].touch(id + k, P[k].face, 1, tip)) || hit; return hit; },
    click(ray, p) { const h = ray.intersectObjects(Object.values(P).map(q => q.face), false)[0], k = h && Object.keys(P).find(k => P[k].face === h.object); if (!k || h.distance > 7 || !live(k, p)) return false; press(k, P[k].hit(h.uv)); return true; },
    ready(renderer) { pics = pictures(renderer); document.fonts?.load?.('400 40px "Lilita One"').then(() => { for (const id of ['vip', 'og', 'creator']) reward(id, pics[id].getContext('2d')); pics = { ...pics }; paint(); refresh(); }).catch(() => {}); paint(); refresh(); },
  };
  return api;
}
