// The coin shop and the equip station as a panel on the page, for a computer or a phone, and the coins in the corner.
import { ITEMS, TABS } from './cosmetics.js';
import { money, priceOf } from './shop.js';

const $ = i => document.getElementById(i), el = (tag, text, cls) => { const o = document.createElement(tag); if (text != null) o.textContent = text; if (cls) o.className = cls; return o; };
export function createShopPage({ shop, wallet, canvas, say }) {
  let mode = '', src = new Map(), from = null, toastT = 0; const image = id => { const c = shop.pics[id]; if (!c) return ''; if (from !== shop.pics) { from = shop.pics; src = new Map(); } return src.get(id) ?? src.set(id, c.toDataURL()).get(id); };
  const button = (text, on, f) => { const b = el('button', text); if (on != null) b.setAttribute('aria-pressed', on); b.onclick = f; return b; };
  function draw() {
    $('coins').textContent = `${money(wallet.coins)} coins`; $('shop').hidden = !mode; if (!mode) return; const held = document.activeElement?.dataset?.key; const perks = $('shopperks'); perks.hidden = mode !== 'closet' || !shop.tester; if (!perks.hidden) perks.replaceChildren(...[['menu', 'Beta menu'], ['tag', 'Beta test tag']].map(([k, name]) => { const on = shop.perked(k), b = button(null, on, () => shop.perk(k)); b.dataset.key = 'perk' + k; b.append(el('span', name), el('small', on ? 'Equipped' : 'Equip')); return b; }));
    const S = shop.S[mode], ids = shop.list(mode), a = shop.action(mode), had = held; $('shopname').textContent = S.tab === 'admin' ? 'Admin cosmetics' : mode === 'shop' ? 'Coin shop' : 'Equip station'; $('shopcoins').textContent = `You have ${money(wallet.coins)} coins`;
    $('shoptabs').replaceChildren(...TABS.map(([k, name]) => { const b = button(name, S.tab === k, () => shop.open(mode, k)); b.dataset.key = 'tab' + k; return b; }));
    $('shoplist').replaceChildren(...ids.map(id => { if (mode === 'shop' && shop.S.giving) { const p = shop.player(id), c = el('canvas'), b = button(null, shop.S.who === id, () => shop.pick(mode, id)); c.width = c.height = 160; shop.face(c.getContext('2d'), 80, 80, 56, p.fur); const i = el('img'); i.src = c.toDataURL(); i.alt = ''; b.dataset.key = id; b.append(i, el('span', p.name), el('small', p.key)); return b; } const own = wallet.owns(id), worn = wallet.wears(id), b = button(null, mode === 'shop' ? S.pick === id : worn, () => shop.pick(mode, id)), i = el('img'); i.src = image(id); i.alt = ''; b.dataset.key = id; b.append(i, el('span', ITEMS[id].name), el('small', worn ? ITEMS[id].solo ? 'With you' : 'Wearing' : own ? mode === 'shop' ? 'Owned' : ITEMS[id].solo ? 'Call' : 'Put on' : ITEMS[id].beta ? 'Beta testers' : ITEMS[id].admin ? 'Gift only' : ITEMS[id].usd ? priceOf(id) + ', not for sale yet' : priceOf(id) + ' coins')); return b; }));
    $('shopinfo').textContent = shop.words(mode); const go = $('shopgo'); go.textContent = a.text[0] + a.text.slice(1).toLowerCase(); go.disabled = !a.on; const gift = $('shopgift'); gift.hidden = mode !== 'shop' || !shop.mayGive() || !S.pick; gift.disabled = shop.S.busy; gift.textContent = shop.S.giving ? 'Go back' : 'Give as a gift'; if (had) $('shop').querySelector(`[data-key="${had}"]`)?.focus({ preventScroll: true });
  }
  const show = m => { mode = m; draw(); if (!m) canvas.focus({ preventScroll: true }); else $('shop').scrollTop = 0; };
  $('shopgift').onclick = () => shop.give(); $('shopgo').onclick = () => { shop.go(mode); }; $('shopx').onclick = () => show('');
  return { draw, show, get mode() { return mode; }, toast(text) { const o = $('toast'); o.textContent = text; o.hidden = false; say(text); clearTimeout(toastT); toastT = setTimeout(() => { o.hidden = true; }, 7000); } };
}
