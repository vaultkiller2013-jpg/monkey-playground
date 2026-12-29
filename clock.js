// What day it is, by the clock of the page's own server. The clock of a computer can be set to tomorrow, and the day after, to be paid the coins of a new day again and again.
// Between two looks it counts on by itself, without looking at the computer's clock.
const EVERY = 5 * 60e3, SOON = 20e3; let at = 0, from = 0, asked = -1e9, busy = false; const waiting = new Set();
async function look() {
  if (busy || performance.now() - asked < (at ? EVERY : SOON)) return; busy = true; asked = performance.now();
  try { const t = Date.parse((await fetch('manifest.webmanifest', { method: 'HEAD', cache: 'no-store' })).headers.get('date')); if (t) { at = t; from = performance.now(); for (const f of waiting) f(); waiting.clear(); } } catch { /* not online: later */ } busy = false;
}
if (globalThis.document) { look(); setInterval(look, SOON); addEventListener('visibilitychange', look); }
const day = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
export const clock = { get today() { return at ? day(new Date(at + performance.now() - from)) : ''; } /* 2026-12-31, or '' when nobody knows yet */, ready(f) { at ? f() : waiting.add(f); } };
