// The tech tree's board on the back wall of the coin shop, and the same thing as a panel on the page. What the upgrades are is in tech-plan.js.
// Pressing a level only picks it. The button at the bottom buys it, so that a careless finger never spends 5,000 coins.
import * as T from 'three';
import { TREE, KINDS, COST, TOP, percent } from './tech-plan.js';
import { label, slab, F1, F2 } from './panel.js';
import { XP } from './xp.js';

const W = 1100, H = 760, X = [200, 550, 900], w = 300, h = 76, ROW = i => 448 - i * 96, ROOT = { x: 550, y: 588, r: 34 };
export const BUTTONS = [...KINDS.flatMap((k, j) => COST.map((_, i) => ({ k, level: i + 1, x: X[j] - w / 2, y: ROW(i), w, h }))), { go: true, x: 732, y: 634, w: 344, h: 104 }];
const money = n => n.toLocaleString('en-US'), $ = i => document.getElementById(i), el = (tag, text, cls) => { const o = document.createElement(tag); if (text != null) o.textContent = text; if (cls) o.className = cls; return o; };

export function createTech({ wallet, xp, sound, purse, refresh }) {
  const S = { pick: '', note: '', noteT: 0 }, has = k => wallet.tech[k], full = () => KINDS.every(k => has(k) === TOP);
  const state = (k, level) => level <= has(k) ? 'own' : level === has(k) + 1 ? 'next' : 'shut';
  function pick(k) { S.pick = k; S.note = ''; sound.play('tick', { vol: .4 }); refresh(); }
  function action() {
    if (full()) return { text: 'ALL DONE', on: false }; const k = S.pick; if (!k) return { text: 'PICK A BRANCH', on: false }; if (has(k) === TOP) return { text: 'BRANCH FULL', on: false };
    const cost = COST[has(k)], short = cost - wallet.coins; return short > 0 ? { text: `NEED ${money(short)} MORE`, on: false } : { text: `BUY FOR ${money(cost)}`, on: true };
  }
  const words = () => S.note || (full() ? 'You have every upgrade there is!' : !S.pick ? 'Three branches, four tiny upgrades each' : has(S.pick) === TOP ? `${TREE[S.pick].name}: ${percent(S.pick, TOP)}, as far as it goes` : `${TREE[S.pick].does}: ${percent(S.pick, has(S.pick) + 1)} with level ${has(S.pick) + 1}`);
  function go() {
    const k = S.pick; if (!action().on || !wallet.upgrade(k)) { sound.play('buzz', { vol: .4 }); refresh(); return false; }
    const n = has(k); S.note = `${TREE[k].name[0] + TREE[k].name.slice(1).toLowerCase()} level ${n}! ${percent(k, n)}, and +${xp.gain(XP.spend(COST[n - 1]))} XP`; S.noteT = 6; sound.play('coin', { vol: .7 }); refresh(); return true;
  }
  function press(i) { const b = BUTTONS[i]; if (!b) return false; if (b.go) go(); else pick(b.k); return true; }

  function draw(p) {
    const { g } = p; g.fillStyle = '#1b2433'; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `400 56px ${F1}`; g.fillStyle = '#fff8e6'; g.fillText('TECH TREE', 26, 46, 404); purse(g, W - 24, 45);
    g.lineCap = 'round'; KINDS.forEach((k, j) => { // the branches grow up from the monkey, and light up as far as you have them
      const c = TREE[k].color, x = X[j], n = has(k), line = (on, f) => { g.strokeStyle = on ? c : '#ffffff26'; g.lineWidth = on ? 12 : 8; g.beginPath(); f(); g.stroke(); };
      line(n > 0, () => { g.moveTo(ROOT.x, ROOT.y); if (x === ROOT.x) g.lineTo(x, ROW(0) + h); else g.bezierCurveTo(x, ROOT.y, x, ROOT.y, x, ROW(0) + h); }); for (let i = 1; i < TOP; i++) line(n > i, () => { g.moveTo(x, ROW(i - 1)); g.lineTo(x, ROW(i) + h); });
      label(g, n ? `${TREE[k].name} ${percent(k, n)}` : TREE[k].name, x, 126, `400 38px ${F1}`, c, w);
    });
    { const { x, y, r } = ROOT, dot = (dx, dy, q, c) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * r, y + dy * r, q * r, 0, 7); g.fill(); }; dot(0, 0, 1.28, '#ffd21f'); dot(-.95, 0, .32, '#a9794c'); dot(.95, 0, .32, '#a9794c'); dot(0, 0, 1, '#6b4428'); dot(0, .28, .62, '#d9ab7c'); for (const s of [-1, 1]) { dot(s * .32, -.04, .22, '#fff'); dot(s * .32, -.02, .12, '#24160c'); } }
    for (const b of BUTTONS) {
      if (b.go) { const a = action(); slab(g, b, a.on ? '#ffd21f' : '#4c5a50', 20); label(g, a.text, b.x + b.w / 2, b.y + b.h / 2 + 2, `400 42px ${F1}`, a.on ? '#3a2417' : '#c8d0c4', b.w - 28); continue; }
      const s = state(b.k, b.level), lit = s === 'next' && S.pick === b.k, y = b.y + b.h / 2 + 2; if (lit) { g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(b.x - 6, b.y - 6, b.w + 12, b.h + 14, 24); g.fill(); }
      slab(g, b, s === 'own' ? TREE[b.k].color : s === 'next' ? '#f3e4c0' : '#3b4658', 18); const c = s === 'shut' ? '#aeb8c8' : '#24160c'; label(g, `LEVEL ${b.level}`, b.x + 78, y, `400 32px ${F1}`, c, 120); label(g, s === 'own' ? percent(b.k, b.level) + ' ✓' : money(COST[b.level - 1]), b.x + 218, y, `400 36px ${F1}`, s === 'next' ? '#a8451f' : c, 140);
    }
    const rows = ['']; g.font = `800 28px ${F2}`; for (const q of words().split(' ')) { const n = rows.length - 1; if (g.measureText(rows[n] + q).width > 640 && rows[n]) rows.push(q + ' '); else rows[n] += q + ' '; } rows.slice(0, 2).forEach((r, i) => label(g, r.trim(), 370, 686 + (i - (Math.min(2, rows.length) - 1) / 2) * 34, `800 28px ${F2}`, '#f7ecd4', 660)); p.tex.needsUpdate = true;
  }

  // The sign over the board, like the ones over the two machines beside it
  function sign(x, y, z) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), tex = new T.CanvasTexture(c); c.width = 768; c.height = 192; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const paint = () => { g.fillStyle = '#e8dcc4'; g.fillRect(0, 0, 768, 192); g.fillStyle = '#b5583a'; g.fillRect(0, 0, 768, 18); g.fillRect(0, 174, 768, 18); label(g, 'TECH TREE', 384, 84, `400 82px ${F1}`, '#4a2f1e', 700); label(g, 'SPEED  ·  ARMS  ·  COINS', 384, 144, `800 34px ${F2}`, '#b5583a', 700); tex.needsUpdate = true; }; paint(); document.fonts?.load?.('400 40px "Lilita One"').then(paint).catch(() => {});
    const m = new T.Mesh(new T.PlaneGeometry(1.06, .265), new T.MeshBasicMaterial({ map: tex })); m.position.set(x, y, z); return m;
  }

  // ---- on the page
  function fill() {
    const held = document.activeElement?.dataset?.key; $('techcoins').textContent = `You have ${money(wallet.coins)} coins`;
    $('techlist').replaceChildren(...KINDS.map(k => { const n = has(k), b = el('button'), bar = el('i'); b.dataset.key = 'tech' + k; b.setAttribute('aria-pressed', S.pick === k); b.onclick = () => pick(k); b.style.setProperty('--c', TREE[k].color); bar.append(...COST.map((_, i) => el('b', null, i < n ? 'on' : ''))); bar.setAttribute('aria-hidden', 'true'); b.append(el('span', TREE[k].name[0] + TREE[k].name.slice(1).toLowerCase() + (n ? ` ${percent(k, n)}` : '')), bar, el('small', n === TOP ? 'Full' : `Level ${n + 1} of ${TOP}: ${percent(k, n + 1)} for ${money(COST[n])}`)); return b; }));
    $('techinfo').textContent = words(); const a = action(), o = $('techgo'); o.textContent = a.text[0] + a.text.slice(1).toLowerCase(); o.disabled = !a.on; if (held) $('tech').querySelector(`[data-key="${held}"]`)?.focus({ preventScroll: true });
  }
  $('techgo').onclick = go;
  return { S, BUTTONS, pick, go, press, action, words, state, draw, sign, fill, update(dt) { if (S.noteT > 0 && (S.noteT -= dt) <= 0) { S.note = ''; refresh(); } } };
}
