// The coin shop across the bridge: the building, its screens, and the turning monkey that wears what you pick.
// The screens work like the mod menu: press them with a fingertip in VR, or click. shop-page.js shows the same thing as a
// panel on the page. wallet.js keeps the coins, and cosmetics.js makes the things.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHOP, DOLL, BOARDS } from './shop-plan.js';
import { ITEMS, TABS, inTab, slotOf, build, dress, kit, drawVip, drawOG, reward, pictures } from './cosmetics.js';
import { GIFT } from './wallet.js';
import { screen, label, slab, F1, F2 } from './panel.js';
import { spawnMonkey } from './rig.js';
import { drawTag } from './net.js';

const W = 1100, H = 760, PER = 8, NEAR = 2.3;
const GRID = [...TABS.map(([tab], i) => ({ tab, x: 24 + i * 177, y: 88, w: 167, h: 62 })), ...Array.from({ length: PER }, (_, i) => ({ card: i, x: 24 + i % 4 * 266, y: 168 + (i / 4 | 0) * 226, w: 254, h: 212 })), { turn: -1, x: 24, y: 634, w: 92, h: 104 }, { turn: 1, x: 128, y: 634, w: 92, h: 104 }, { go: true, x: 732, y: 634, w: 344, h: 104 }];
const GIFTS = [{ gift: 'coins', x: 24, y: 150, w: 552, h: 190 }, { gift: 'all', x: 24, y: 370, w: 552, h: 190 }];
export const money = n => n.toLocaleString('en-US'), dollars = n => '$' + n.toFixed(2);
export const priceOf = id => ITEMS[id].usd ? dollars(ITEMS[id].usd) : money(ITEMS[id].price);
function coin(g, x, y, r) { g.fillStyle = '#c98a10'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(x, y, r * .84, 0, 7); g.fill(); g.fillStyle = '#c98a10'; g.beginPath(); g.arc(x, y - r * .1, r * .5, .25, Math.PI - .25); g.arc(x, y - r * .42, r * .52, Math.PI - .55, .55, true); g.fill(); } // a banana on a coin

export function createShop({ scene, world, wallet, staff, me, sound, calm, shells }) {
  const S = { shop: { tab: 'hat', page: 0, pick: '' }, closet: { tab: 'hat', page: 0, pick: '' }, note: '', noteT: 0, gift: '', open: '' }; let pics = {}, dirty = true, near = null, doll = null, t = 0;
  const F = SHOP.y, mx = (SHOP.x0 + SHOP.x1) / 2;

  // ---- what the shop and the equip station do. Used by the screens and by the page
  const list = mode => { const all = inTab(S[mode].tab); return mode === 'shop' ? all : all.filter(wallet.owns); };
  const pages = mode => Math.max(1, Math.ceil(list(mode).length / PER)), say = s => { S.note = s; S.noteT = 4; };
  const refresh = () => { dirty = true; api.onChange?.(); };
  function open(mode, tab) { S[mode].tab = tab; S[mode].page = 0; S[mode].pick = ''; sound.play('tick', { vol: .4 }); refresh(); }
  function wear(id) { if (!wallet.toggle(id)) return false; say((wallet.wears(id) ? 'Now wearing: ' : 'Taken off: ') + (ITEMS[id].gives ?? ITEMS[id].name)); sound.play('tick', { vol: .5 }); refresh(); return true; }
  function pick(mode, id) { if (!id) return; if (mode === 'closet') { wear(id); return; } S.shop.pick = id; S.note = ''; sound.play('tick', { vol: .4 }); refresh(); }
  // The big button at the bottom: its words, and whether it can be pressed.
  function action(mode) {
    if (mode === 'closet') return { text: 'TAKE ALL OFF', on: wallet.wear.length > 0 }; const id = S.shop.pick; if (!id) return { text: 'PICK SOMETHING', on: false };
    if (wallet.owns(id)) return { text: wallet.wears(id) ? 'TAKE IT OFF' : 'WEAR IT', on: true }; if (ITEMS[id].usd) return { text: 'NOT FOR SALE YET', on: false }; const short = ITEMS[id].price - wallet.coins; return short > 0 ? { text: `NEED ${money(short)} MORE`, on: false } : { text: `BUY FOR ${money(ITEMS[id].price)}`, on: true, buy: true };
  }
  function go(mode) {
    const a = action(mode), id = S.shop.pick; if (!a.on) { sound.play('buzz', { vol: .4 }); return; } if (mode === 'closet') { wallet.bare(); say('You took everything off'); sound.play('tick', { vol: .5 }); refresh(); return; }
    if (!a.buy) { wear(id); return; } if (wallet.buy(id)) { say(`You got: ${ITEMS[id].name}!`); sound.play('coin', { vol: .7 }); } else sound.play('buzz', { vol: .4 }); refresh();
  }
  const words = mode => S.note || (mode === 'closet' ? list('closet').length ? 'Press a thing to put it on or take it off' : 'Nothing here yet. Get things at the shop' : S.shop.pick ? ITEMS[S.shop.pick].usd ? `Gives you the ${ITEMS[S.shop.pick].gives}` : ITEMS[S.shop.pick].name : 'Press a thing to try it on');
  // The buttons in the room behind the vent: coins for owners and admins, everything for the owner.
  const mayGift = what => staff.S.in && (what === 'coins' || staff.S.rank === 'owner'), hasAll = () => wallet.count === Object.keys(ITEMS).length;
  function gift(what) { if (!mayGift(what) || what === 'all' && hasAll()) { sound.play('buzz', { vol: .4 }); return false; } if (what === 'coins') wallet.add(GIFT); else wallet.all(); S.gift = what; S.giftT = .25; sound.play('coin', { vol: .7 }); refresh(); return true; }

  // ---- the screens
  const P = {}; for (const k in BOARDS) { const b = BOARDS[k], px = k === 'coins' ? [600, 600] : [W, H], p = P[k] = screen(...px, b.w, b.h, k === 'coins' ? GIFTS : GRID); p.face = p.mesh(); p.face.position.set(b.x, b.y, b.z); p.face.rotation.y = b.ry; scene.add(p.face); const s = Math.cos(b.ry), z = k === 'coins' ? .11 : .13, frame = new T.Mesh(new T.BoxGeometry(b.w + .05, b.h + .05, z - .005), new T.MeshStandardMaterial({ color: 0x4a2f1e, roughness: .6 })); frame.position.set(b.x, b.y, b.z - s * (z / 2 + .003)); scene.add(frame); world.boxes.push({ x0: b.x - b.w / 2 - .025, x1: b.x + b.w / 2 + .025, y0: b.y - b.h / 2 - .025, y1: b.y + b.h / 2 + .025, z0: Math.min(b.z, b.z - s * z), z1: Math.max(b.z, b.z - s * z), sound: 'metal', touch: true }); }
  function purse(g, x, y) { const s = money(wallet.coins); g.font = `400 44px ${F1}`; const w = g.measureText(s).width; g.fillStyle = '#0006'; g.beginPath(); g.roundRect(x - w - 86, y - 29, w + 86, 58, 29); g.fill(); coin(g, x - w - 52, y, 23); label(g, s, x - w / 2 - 18, y + 3, `400 44px ${F1}`, '#ffd21f'); }
  function drawBoard(mode) {
    const p = P[mode], { g } = p, s = S[mode], ids = list(mode), base = mode === 'shop' ? '#14301c' : '#1c2748'; s.page = Math.min(s.page, pages(mode) - 1); g.fillStyle = base; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `400 56px ${F1}`; g.fillStyle = '#fff8e6'; g.fillText(mode === 'shop' ? 'COIN SHOP' : 'EQUIP STATION', 26, 46); purse(g, W - 24, 45);
    for (const b of GRID) {
      if (b.tab) { const on = s.tab === b.tab; slab(g, b, on ? '#ffd21f' : '#c4613a', 16); label(g, TABS.find(q => q[0] === b.tab)[1], b.x + b.w / 2, b.y + b.h / 2 + 2, `400 32px ${F1}`, on ? '#3a2417' : '#fff8e6', b.w - 16); }
      else if (b.card != null) {
        const id = ids[s.page * PER + b.card]; if (!id) { g.fillStyle = '#ffffff10'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 18); g.fill(); continue; } const it = ITEMS[id], own = wallet.owns(id), worn = wallet.wears(id), lit = mode === 'shop' ? s.pick === id : worn;
        if (lit) { g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(b.x - 6, b.y - 6, b.w + 12, b.h + 14, 24); g.fill(); } slab(g, b, '#f3e4c0', 18); if (pics[id]) g.drawImage(pics[id], b.x + b.w / 2 - 62, b.y + 6, 124, 124); label(g, it.name, b.x + b.w / 2, b.y + 146, `800 27px ${F2}`, '#3a2417', b.w - 16);
        const tag = worn ? 'WEARING' : own ? mode === 'shop' ? 'OWNED' : 'WEAR' : priceOf(id); label(g, tag, b.x + b.w / 2 + (own || it.usd ? 0 : 16), b.y + 184, `400 32px ${F1}`, worn ? '#2c7a2f' : own ? '#4a6a8a' : '#a8451f', b.w - 40); if (!own && !it.usd) { g.font = `400 32px ${F1}`; coin(g, b.x + b.w / 2 - g.measureText(tag).width / 2 - 8, b.y + 181, 15); }
      } else if (b.turn) { const on = pages(mode) > 1; slab(g, b, on ? '#5d8a3c' : '#ffffff18', 16); label(g, b.turn < 0 ? '◀' : '▶', b.x + b.w / 2, b.y + b.h / 2, `400 44px ${F1}`, on ? '#fff8e6' : '#ffffff50'); }
      else { const a = action(mode); slab(g, b, a.on ? a.buy ? '#ffd21f' : '#5d8a3c' : '#4c5a50', 20); label(g, a.text, b.x + b.w / 2, b.y + b.h / 2 + 2, `400 42px ${F1}`, a.buy ? '#3a2417' : a.on ? '#fff8e6' : '#c8d0c4', b.w - 28); }
    }
    const w = words(mode); g.font = `800 28px ${F2}`; const bits = w.split(' '), rows = ['']; for (const q of bits) { const n = rows.length - 1; if (g.measureText(rows[n] + q).width > 460 && rows[n]) rows.push(q + ' '); else rows[n] += q + ' '; } rows.slice(0, 3).forEach((r, i) => label(g, r.trim(), 476, 686 + (i - (Math.min(3, rows.length) - 1) / 2) * 34, `800 28px ${F2}`, '#f7ecd4', 480)); p.tex.needsUpdate = true;
  }
  function drawCoins() {
    const { g } = P.coins; g.fillStyle = '#14301c'; g.fillRect(0, 0, 600, 600); purse(g, 420, 72); for (const b of GIFTS) { const may = mayGift(b.gift), done = b.gift === 'all' && hasAll(), lit = S.gift === b.gift; slab(g, b, lit ? '#fff3b0' : !may || done ? '#33443a' : b.gift === 'coins' ? '#ffd21f' : '#b388ff', 24); const c = !may || done ? '#a9b3a4' : '#2a1a0c'; label(g, b.gift === 'coins' ? '+1000 COINS' : 'EVERY COSMETIC', 300, b.y + 78, `400 64px ${F1}`, c, 510); label(g, !may ? b.gift === 'all' ? 'OWNER ONLY' : 'LOCKED' : done ? 'You have them all' : b.gift === 'coins' ? 'Press as often as you like' : 'Unlocks the whole shop for you', 300, b.y + 140, `800 27px ${F2}`, c, 510); } P.coins.tex.needsUpdate = true;
  }
  function press(k, i) {
    const b = (k === 'coins' ? GIFTS : GRID)[i]; if (!b) return false; if (b.gift) { gift(b.gift); return true; } if (b.tab) open(k, b.tab); else if (b.card != null) pick(k, list(k)[S[k].page * PER + b.card]); else if (b.turn) { const n = pages(k); if (n < 2) return false; S[k].page = (S[k].page + b.turn + n) % n; sound.play('tick', { vol: .4 }); refresh(); } else go(k); return true;
  }
  const away = (k, p) => Math.hypot(p.x - BOARDS[k].x, p.z - BOARDS[k].z), at = p => { let best = null, d = NEAR; for (const k in BOARDS) { const a = away(k, p); if (a < d && (k !== 'coins' || staff.S.in)) { d = a; best = k; } } return best; };

  // ---- the building
  const pic = document.createElement('canvas'); pic.width = pic.height = 2048; const tex = new T.CanvasTexture(pic); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const flats = [];
  const flat = (px, w, h, x, y, z, ry = 0) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (px[0] + u.getX(i) * px[2]) / 1024, 1 - (px[1] + (1 - u.getY(i)) * px[3]) / 1024); flats.push(g.rotateY(ry).translate(x, y, z)); };
  const SHOW = ['party', 'cowboy', 'frog', 'tophat', 'crown', 'wizard', 'viking', 'pirate', 'santa'], SIDE = ['chain', 'jet', 'shell', 'scarf'];
  function paint() {
    const g = pic.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 1024, 1024); const card = (x, y, w, h, c, r = 24) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    g.fillStyle = '#4a2f1e'; g.fillRect(0, 0, 1024, 230); card(14, 14, 996, 202, '#ffd21f', 30); card(28, 28, 968, 174, '#c4613a', 22); label(g, 'COIN SHOP', 512, 122, `400 150px ${F1}`, '#fff8e6', 620); for (const x of [120, 904]) coin(g, x, 115, 66);
    for (const [x, s] of [[0, 'SHOP'], [512, 'EQUIP STATION']]) { g.fillStyle = '#4a2f1e'; g.fillRect(x, 230, 512, 100); label(g, s, x + 256, 284, `400 66px ${F1}`, '#ffd21f', 470); }
    g.fillStyle = '#fff3d6'; g.fillRect(0, 330, 1024, 28); SHOW.forEach((id, i) => label(g, `${ITEMS[id].name}  ${priceOf(id)}`, (i + .5) * 1024 / SHOW.length, 345, `800 14px ${F2}`, '#4a2f1e', 108));
    g.fillStyle = '#fff3d6'; g.fillRect(0, 380, 512, 28); SIDE.forEach((id, i) => label(g, `${ITEMS[id].name}  ${priceOf(id)}`, (i + .5) * 128, 395, `800 14px ${F2}`, '#4a2f1e', 122));
    g.fillStyle = '#4a2f1e'; g.fillRect(0, 430, 900, 594); card(12, 442, 876, 570, '#24153f', 24); label(g, 'BUNDLES', 450, 494, `400 74px ${F1}`, '#ffd21f'); for (const [x, id] of [[40, 'vip'], [460, 'og']]) { card(x, 545, 400, 300, '#f3e4c0'); label(g, ITEMS[id].name.toUpperCase(), x + 200, 588, `400 48px ${F1}`, '#4a2f1e', 370); if (id === 'vip') drawVip(g, x + 105, 625, 74); else drawOG(g, x + 200, 664, 54); label(g, 'Gives you the ' + ITEMS[id].gives, x + 200, 748, `800 27px ${F2}`, '#4a2f1e', 370); label(g, dollars(ITEMS[id].usd), x + 200, 804, `400 56px ${F1}`, '#a8451f'); } card(40, 870, 820, 116, '#d8322a', 20); label(g, 'NOT FOR SALE YET', 450, 932, `400 78px ${F1}`, '#fff8e6', 780); tex.needsUpdate = true;
  }
  {
    const k = kit(), { x0, x1, z0, z1, h, wall: q } = SHOP, top = F + h, solid = (a, b, c, d, e, f, s = 'wood') => world.boxes.push({ x0: a, y0: b, z0: c, x1: d, y1: e, z1: f, sound: s }), slabs = (a, b, c, d, e, f, col) => k.box(d - a, e - b, f - c, (a + d) / 2, (b + e) / 2, (c + f) / 2, col);
    // floor, walls and roof
    for (let i = 0; i < 12; i++) { const w = (x1 - x0 + q * 2) / 12; slabs(x0 - q + i * w + .004, F - .5, z0 - q, x0 - q + (i + 1) * w - .004, F, z1 + .25, i % 2 ? 0xb98350 : 0xa8733f); } solid(x0 - q, F - .5, z0 - q, x1 + q, F, z1 + .25);
    const wallC = (x, y) => y < F + .95 ? 0x9a5a30 : 0xffe2a8; k.add(new T.BoxGeometry(x1 - x0 + q * 2, h, q, 1, 20).translate(mx, F + h / 2, z0 - q / 2), wallC); solid(x0 - q, F - .4, z0 - q, x1 + q, top, z0); for (const [a, b] of [[x0 - q, x0], [x1, x1 + q]]) { k.add(new T.BoxGeometry(q, h, z1 - z0, 1, 20, 1).translate((a + b) / 2, F + h / 2, (z0 + z1) / 2), wallC); solid(a, F - .4, z0, b, top, z1); }
    slabs(x0 - q - .15, top, z0 - q - .15, x1 + q + .15, top + .14, z1 + .12, 0x7a4626); solid(x0 - q - .15, top, z0 - q - .15, x1 + q + .15, top + .14, z1 + .12);
    k.box(x1 - x0, .01, z1 - z0, mx, top - .006, (z0 + z1) / 2, 0xb98d5c, 'g'); k.box(x1 - x0, h - .95, .01, mx, F + .95 + (h - .95) / 2, z0 + .005, 0xdcb880, 'g'); for (const [x, s] of [[x0, 1], [x1, -1]]) k.box(.01, h - .95, z1 - z0, x + s * .005, F + .95 + (h - .95) / 2, (z0 + z1) / 2, 0xcfa86f, 'g'); for (const x of [-1.6, 1.6]) { k.cyl(.012, .012, .3, mx + x, top - .15, z1 - 1.2, 0x4a2f1e); k.cyl(.05, .19, .13, mx + x, top - .34, z1 - 1.2, 0xd8432f, 's'); k.ball(.075, .075, .075, mx + x, top - .4, z1 - 1.2, 0xfff0c0, 'g'); } // ceiling and lamps
    for (const x of [x0 - q / 2, x1 + q / 2]) slabs(x - .11, F, z1 - .1, x + .11, top, z1 + .1, 0x5c3820);
    { const n = 14, w = (x1 - x0 + .5) / n, a = Math.atan2(.42, .95), l = Math.hypot(.42, .95); for (let i = 0; i < n; i++) k.box(w, .05, l, x0 - .25 + (i + .5) * w, top - .09, z1 + .57, i % 2 ? 0xfff3d6 : 0xd8432f, 'm', [a, 0, 0]); } // the awning. world.js knows it as a plank, so you can climb it
    // the turntable, shelves and what is on them
    k.cyl(.44, .48, .14, DOLL.x, F + .07, DOLL.z, 0xd8a23a, 's'); k.cyl(.4, .4, .03, DOLL.x, F + .15, DOLL.z, 0x5c3820); world.colliders.push({ x: DOLL.x, z: DOLL.z, r: .46, wood: true, top: F + .165, climbTo: 0 }, { x: DOLL.x, z: DOLL.z, r: .16, top: F + 1.05, climbTo: 0 });
    slabs(x0, F + 1.42, z0, x1, F + 1.47, z0 + .42, 0x7a4626); solid(x0, F + 1.42, z0, x1, F + 1.47, z0 + .42); slabs(x1 - .42, F + .62, z0 + .75, x1, F + .67, z1 - .15, 0x7a4626); solid(x1 - .42, F + .62, z0 + .75, x1, F + .67, z1 - .15);
    const show = (id, x, y, z, ry) => { const m = new T.Matrix4(), box = new T.Box3(), all = build(id).flat(); for (const [g] of all) { g.computeBoundingBox(); box.union(g.boundingBox); } const c = box.getCenter(new T.Vector3()); m.makeRotationY(ry).multiply(new T.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z)); m.premultiply(new T.Matrix4().makeTranslation(x, y, z)); for (const [g, mat] of all) { const o = new T.Mesh(g, mat); o.applyMatrix4(m); o.castShadow = false; o.receiveShadow = true; scene.add(o); shown.push(o); } };
    const shown = []; SHOW.forEach((id, i) => { const x = x0 + (i + .5) * (x1 - x0) / SHOW.length; k.cyl(.09, .11, .06, x, F + 1.5, z0 + .22, 0xfff3d6); show(id, x, F + 1.53, z0 + .22, .2); }); SIDE.forEach((id, i) => show(id, x1 - .21, F + .67, z0 + .75 + (i + .5) * (z1 - z0 - .9) / SIDE.length, id === 'jet' || id === 'shell' ? Math.PI / 2 : -Math.PI / 2));
    for (const [g, m] of k.done()) { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; scene.add(o); }
    // signs
    signBox(mx, top + .5, z1 + .02); flat([0, 0, 1024, 230], 3.2, .72, mx, top + .52, z1 + .085); flat([0, 230, 512, 100], 1.1, .215, BOARDS.shop.x, F + 1.13, z0 + .03); flat([512, 230, 512, 100], 1.1, .215, BOARDS.closet.x, F + 1.13, z0 + .03); flat([0, 330, 1024, 28], x1 - x0, .16, mx, F + 1.4, z0 + .425); flat([0, 380, 512, 28], z1 - z0 - .9, .15, x1 - .425, F + .6, (z0 + z1) / 2 + .3, -Math.PI / 2); flat([0, 430, 900, 594], 1.75, 1.155, x0 + .015, F + 1.0, (z0 + z1) / 2 + .15, Math.PI / 2);
    paint(); document.fonts?.load?.('400 40px "Lilita One"').then(() => { paint(); dirty = true; }).catch(() => {}); scene.add(new T.Mesh(mergeGeometries(flats), new T.MeshBasicMaterial({ map: tex, toneMapped: false })));
  }
  function signBox(x, y, z) { const k = kit(); k.box(3.26, .78, .12, x, y + .02, z, 0x4a2f1e); for (const [g, m] of k.done()) { const o = new T.Mesh(g, m); o.castShadow = true; scene.add(o); } }
  const spinner = new T.Group(); { const k = kit(); k.cyl(.34, .34, .07, 0, 0, 0, 0xffc21f, 's', [Math.PI / 2, 0, 0], 40); k.add(new T.TorusGeometry(.33, .035, 10, 40), 0xe09a12, 's'); for (const s of [1, -1]) k.add(new T.TorusGeometry(.17, .04, 8, 20, 2.3).rotateZ(-2.72).translate(0, .06, s * .04), 0xe09a12, 's'); for (const [g, m] of k.done()) { const o = new T.Mesh(g, m); o.castShadow = true; spinner.add(o); } spinner.position.set(mx, F + SHOP.h + 1.42, SHOP.z1); scene.add(spinner); } // the big coin on the roof

  // ---- the monkey on the turntable. It wears your things, and the one you are looking at
  const badge = new T.Sprite(new T.SpriteMaterial({ depthWrite: false, toneMapped: false })); badge.scale.set(.96, .3, 1); badge.visible = false; scene.add(badge); let told = '', painted = '';
  function outfit() { const w = Object.fromEntries(wallet.wear.map(id => [slotOf(id), id])); if (near === 'shop' && S.shop.pick) w[slotOf(S.shop.pick)] = S.shop.pick; return Object.values(w); }
  function pose(dt, p) {
    const show = Math.hypot(p.x - DOLL.x, p.z - DOLL.z) < 9; if (!show) { if (doll) doll.root.visible = badge.visible = false; return; } if (!doll) { doll = spawnMonkey(shells); scene.add(doll.root); doll.root.position.set(DOLL.x, F + .28, DOLL.z); } doll.root.visible = badge.visible = true;
    const c = me.fur + me.skin; if (c !== painted) { painted = c; doll.setColor(me.fur, me.skin); } const ids = outfit(); dress(doll, ids.filter(id => ITEMS[id].make)); const back = near === 'shop' && ITEMS[S.shop.pick]?.slot === 'back';
    const r = doll.root; r.rotation.y = calm ? back ? 2.6 : .3 : t * .6; r.updateMatrixWorld(true); for (const a of doll.arms) { r.localToWorld(a.target.copy(a.rest)); a.dir.copy(a.along).applyQuaternion(r.quaternion); a.nor.copy(a.palm).applyQuaternion(r.quaternion); a.curl = .12; } doll.solve(dt); doll.face(dt);
    const tag = [me.name, staff.S.tag, ...ids].join(); if (tag !== told) { told = tag; drawTag(badge, { name: me.name, title: staff.S.tag, wear: ids }); } badge.position.set(DOLL.x, F + 1.62 - .28, DOLL.z + .5);
  }
  function update(dt, p) {
    t += dt; if (!calm) spinner.rotation.y = t * .9; const was = near; near = at(p); if (S.noteT > 0 && (S.noteT -= dt) <= 0) { S.note = ''; refresh(); } if (S.gift && (S.giftT -= dt) < 0) { S.gift = ''; dirty = true; }
    if (was !== near) dirty = true; const by = Math.hypot(p.x - mx, p.z - SHOP.z0) < 14; if (dirty && (by || staff.S.in && away('coins', p) < 8)) { dirty = false; drawBoard('shop'); drawBoard('closet'); drawCoins(); } pose(dt, p);
  }
  const live = (k, p) => away(k, p) < (k === 'coins' ? 2.5 : 3.2) && (k !== 'coins' || staff.S.in);
  const api = {
    S, P, list, action, words, pick, go, open, gift, mayGift, hasAll, at, press, update, wear, refresh, outfit, get pics() { return pics; }, get doll() { return doll; },
    near: p => Math.min(...Object.keys(BOARDS).filter(k => k !== 'coins' || staff.S.in).map(k => away(k, p))),
    touch(id, tip) { let hit = false; for (const k in P) if (live(k, tip)) hit = press(k, P[k].touch(id + k, P[k].face, 1, tip)) || hit; return hit; },
    click(ray, p) { const h = ray.intersectObjects(Object.values(P).map(q => q.face), false)[0], k = h && Object.keys(P).find(k => P[k].face === h.object); if (!k || h.distance > 7 || !live(k, p)) return false; press(k, P[k].hit(h.uv)); return true; },
    ready(renderer) { pics = pictures(renderer); document.fonts?.load?.('400 40px "Lilita One"').then(() => { for (const id of ['vip', 'og']) reward(id, pics[id].getContext('2d')); pics = { ...pics }; refresh(); }).catch(() => {}); refresh(); },
  };
  return api;
}
