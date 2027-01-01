import { NAMES, SURNAMES, PERKS, CRYSTAL, SPELLS } from './data.js';
import { RACES, baseLook } from './human.js';
import { TREES, LAYOUTS } from './skills.js';
import { pick } from './util.js';
const KEY = 'sealed-fates-1';
export const G = {
  started: false, menu: null, build: null, vr: false, t: 0, time: .32, shake: 0, toasts: [], ward: 0, boss: null, night: 0,
  opts: { turn: 'snap', move: 'smooth', vignette: true, sound: true, view: 3 },
  bank: { coins: 300, tokens: 3, races: ['human'], pityR: 0, pityL: 0, perks: {}, fallen: [] },
  slots: [null, null, null], cur: 0, life: null, builds: [], graves: [] };
export const SPAWN = { x: 12, z: 128 };
export const randomName = () => pick(NAMES) + ' ' + pick(SURNAMES);
export const randomLook = () => { const skin = Math.floor(Math.random() * 6); return { ...baseLook(), build: Math.random() < .5 ? 0 : 1, skin, hair: Math.floor(Math.random() * 4), hairc: Math.floor(Math.random() * (skin > 3 ? 2 : 6)), cloth: Math.floor(Math.random() * 6) }; };
export const race = () => RACES[G.life.look.race];
// ---- skill trees ----
export const sk = (stat, L = G.life) => { let v = 0; for (const t of L?.trees || []) for (const i of t.got) { const n = TREES[t.id].nodes[i]; if (n[1] === stat) v += n[2]; } return v; };
export const knows = (s, L = G.life) => s.tree ? (L.trees || []).some(t => t.id === s.tree && t.got.some(i => TREES[t.id].nodes[i][1] === 'teach')) : (L.won ? 7 : L.age - 1) >= s.seal;
function deal(taken) { const pool = Object.entries(TREES).filter(([k]) => !taken.includes(k)); let q = Math.random() * pool.reduce((a, [, t]) => a + t.odds, 0); for (const [k, t] of pool) { q -= t.odds; if (q <= 0) return k; } return pool[0][0]; }
export function giveTrees(L) { // characters from before skill trees existed get theirs the first time they load
  L.lvl ??= 1; L.xp ??= 0; L.pts ??= 1 + (L.age - 1) * 2; if (L.trees) return; L.trees = []; for (let i = 0; i < 3; i++) L.trees.push({ id: deal(L.trees.map(t => t.id)), lock: false, got: [] });
}
export const REROLL = 100;
export function reroll(token) {
  const L = G.life, b = G.bank; if (L.trees.every(t => t.lock)) return 'Unlock a card first'; if (token ? b.tokens < 1 : b.coins < REROLL) return token ? 'You have no fate tokens' : 'Not enough coins'; if (token) b.tokens--; else b.coins -= REROLL;
  const old = L.trees.map(t => t.id); L.trees = L.trees.map(t => t.lock ? t : (L.pts += t.got.length, null)); for (let i = 0; i < 3; i++) if (!L.trees[i]) L.trees[i] = { id: deal([...old, ...L.trees.filter(Boolean).map(t => t.id)]), lock: false, got: [] };
  if (!knows(SPELLS[L.spell], L)) L.spell = 0; L.hp = Math.min(L.hp, maxHp(L)); L.mana = Math.min(L.mana, maxMana(L)); save(); return null;
}
export const canLearn = (t, i) => !t.got.includes(i) && (i === 0 || LAYOUTS[TREES[t.id].lay].lines.some(([a, b]) => b === i && t.got.includes(a) || a === i && t.got.includes(b)));
export function learn(t, i) { const L = G.life; if (!canLearn(t, i) || L.pts < 1) return false; L.pts--; t.got.push(i); const n = TREES[t.id].nodes[i]; if (n[1] === 'teach') L.spell = SPELLS.findIndex(s => s.id === n[2]); save(); return true; }
export const xpNeed = L => 30 + L.lvl * 20;
export function gainXp(n) { const L = G.life; L.xp += n; while (L.xp >= xpNeed(L)) { L.xp -= xpNeed(L); L.lvl++; L.pts++; toast(`Level ${L.lvl}. You have a skill point to spend`); } }
export const perk = k => G.bank.perks[k] || 0;
export const maxHp = (L = G.life) => 100 + perk('vigor') * 15 + (L.age - 1) * 12 + (RACES[L.look.race].hp || 0) + sk('hp', L);
export const maxMana = (L = G.life) => 60 + perk('well') * 20 + (L.age - 1) * 10 + sk('mana', L);
export function home() { const c = [...G.builds].reverse().find(b => b.k === 'cradle'); return c ? { x: c.x + 1.4, z: c.z, y: c.y } : { ...SPAWN }; }
export function makeChar(i, look = randomLook(), name = randomName()) {
  const age = 1 + perk('memory'), L = { name, look, lives: 3, secs: 0, age, start: age, inv: {}, gear: {}, hunger: 100, spell: 0, hand: 'fists', kills: 0, won: false, ...home() };
  if (perk('heir')) { L.gear = { axe: 1, pick: 1, sword: 1 }; L.inv = { cooked: 4, bandage: 2 }; L.hand = 'axe'; }
  giveTrees(L); L.hp = maxHp(L); L.mana = maxMana(L); G.slots[i] = L; return L;
}
export const have = k => G.life.inv[k] || 0;
export const canPay = c => Object.entries(c).every(([k, n]) => have(k) >= n);
export const pay = c => { for (const k in c) G.life.inv[k] -= c[k]; };
export const give = (k, n = 1) => { G.life.inv[k] = have(k) + n; };
export function toast(text) {
  const last = G.toasts[G.toasts.length - 1];
  if (last && last.text === text) { last.until = G.t + 3; return; }
  G.toasts.push({ text, until: G.t + 3.5 }); if (G.toasts.length > 4) G.toasts.shift();
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify({ bank: G.bank, slots: G.slots, cur: G.cur, builds: G.builds, graves: G.graves, time: G.time, opts: G.opts })); } catch { /* private mode: play without saving */ } }
export function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { Object.assign(G.bank, s.bank); Object.assign(G.opts, s.opts); G.slots = s.slots; G.cur = s.cur; G.builds = s.builds || []; G.graves = s.graves || []; G.time = s.time ?? .32; } } catch { /* unreadable save: start fresh */ }
  for (const L of G.slots) if (L) giveTrees(L);
}
export function buyPerk(k) { const p = PERKS[k]; if (perk(k) >= p.max || G.bank.coins < p.cost) return false; G.bank.coins -= p.cost; G.bank.perks[k] = perk(k) + 1; save(); return true; }
// Race crystal: a rare or better by the 10th, a legendary by the 40th. Repeats pay a third back.
export function openCrystal() {
  const b = G.bank; if (b.coins < CRYSTAL) return null; b.coins -= CRYSTAL; b.pityR++; b.pityL++;
  let pool = Object.entries(RACES).filter(([, r]) => r.odds); if (b.pityL >= 40) pool = pool.filter(([, r]) => r.rarity === 'legendary'); else if (b.pityR >= 10) pool = pool.filter(([, r]) => r.rarity !== 'common');
  let q = Math.random() * pool.reduce((a, [, r]) => a + r.odds, 0), got = pool[0]; for (const e of pool) { q -= e[1].odds; if (q <= 0) { got = e; break; } }
  const [id, r] = got, dupe = b.races.includes(id); if (r.rarity !== 'common') b.pityR = 0; if (r.rarity === 'legendary') b.pityL = 0;
  if (dupe) b.coins += CRYSTAL / 3; else b.races.push(id); save(); return { id, dupe };
}
export const clock = s => s < 3600 ? Math.floor(s / 60) + 'm' : Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm';
