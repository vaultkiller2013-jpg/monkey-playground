// Leaving together: the truck of Level 3 and the Ferris wheel of Level 4 wait until everyone who is still in the level is there, but not forever. The first there, by id, counts for all.
// Everyone in the room hears two things: how long it still waits, and who rides once it goes.
import * as T from 'three';
export const FULL = 4, PATIENCE = 45, SOON = 4, MOST = 1e6; // how many fit, seconds it waits for friends, and how long before it leaves when everyone is there
const F1 = '"Lilita One", Nunito, "Arial Black", sans-serif', F2 = 'Nunito, "Trebuchet MS", Verdana, sans-serif', clamp = (n, a, b) => Math.min(b, Math.max(a, n));

// at(p): is somebody at the ride. here(p): is somebody in the level. keys: what the two things are called on their way to the others. board(seat, list): off you go
export function createCrew({ at, here, keys, board, noun, step }) {
  const S = { open: false, in: false, n: 0, out: 0, wait: false, going: null, left: null, call: null, callT: 0, text: '', tick: false }, heard = new Map(), team = [];
  function update(dt, { open, mine, me, others, riding, P }) { // open: is it time to go. mine: could you ride. riding(id): is somebody away already
    S.open = open; S.pos = P.pos; team.length = 0; S.in = open && mine && at(P.pos); if (S.callT > 0) S.callT -= dt; if (!open) { S.n = S.out = 0; S.going = null; S.left = null; S.wait = false; return; }
    let out = 0; if (S.in) team.push(me); for (const [id, o] of others) { if (!o.monkey || o.hidden || o.stoker || riding(id)) continue; const p = o.monkey.root.position; if (!here(p)) continue; if (at(p)) team.push(id); else out++; } team.sort(); S.n = Math.min(FULL, team.length); S.out = Math.min(out, FULL - S.n);
    let left = null; if (S.in && team[0] === me) {
      const g = S.going ??= { wait: PATIENCE, t: SOON }; if (S.out && g.wait > 0) { g.wait -= dt; g.t = SOON; S.wait = true; left = g.wait + SOON; } else { g.t -= dt; S.wait = false; left = g.t; }
      if (g.t <= 0) { const list = team.slice(0, FULL); S.call = [1 + Math.floor(Math.random() * MOST), ...list]; S.callT = 3; S.going = S.left = null; board(list.indexOf(me), list); return; }
    } else { S.going = null; const q = heard.get(team[0])?.left; left = Number.isFinite(q) ? clamp(q / 10, 0, PATIENCE + SOON) : null; S.wait = !!S.out && (left === null || left > SOON); }
    S.left = S.going ? left : null; S.tick = S.in && !S.wait && left !== null; S.text = `${S.n}/${Math.min(FULL, S.n + S.out)}|${!S.n ? step : S.wait ? `Waiting for ${S.out} more${left ? ` (${Math.ceil(left - SOON)})` : ''}` : left === null ? 'Ready' : `Leaving in ${Math.max(1, Math.ceil(left))}`}`;
  }
  return { S, update, at, get goal() { return S.in ? S.wait ? `Waiting for your friends: ${S.n} of ${S.n + S.out} at the ${noun}` : 'Everyone is here. Hold on!' : S.n ? `Your friends wait at the ${noun}. Get to it!` : ''; },
    share: () => ({ [keys[0]]: S.left == null ? null : Math.round(S.left * 10), [keys[1]]: S.callT > 0 ? S.call : null }),
    hear(peers, me) { const ids = new Set(); for (const [id] of peers) ids.add(id); for (const id of heard.keys()) if (!ids.has(id)) heard.delete(id); for (const [id, p] of peers) { let h = heard.get(id); if (!h) heard.set(id, h = { left: null, call: 0 }); h.left = Number.isFinite(p[keys[0]]) ? p[keys[0]] : null; const g = p[keys[1]]; if (!Array.isArray(g) || g.length < 2 || g.length > FULL + 1 || !Number.isInteger(g[0]) || !g.slice(1).every(s => typeof s === 'string' && s.length < 60) || g[0] === h.call) continue; h.call = g[0]; const seat = g.indexOf(me) - 1; if (seat >= 0 && S.open && S.pos && at(S.pos)) board(seat, g.slice(1)); } } };
}
// What stands above a ride: a number, and a line below it
export function buildCount() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const m = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.scale.set(2.1, 1.4, 1); let shown = '';
  m.post = text => { if (text === shown) return false; shown = text; const [a, b] = text.split('|'), g = c.getContext('2d'); g.clearRect(0, 0, 384, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `400 150px ${F1}`; g.lineWidth = 22; g.strokeStyle = '#0c1f2c'; g.strokeText(a, 192, 92); g.fillStyle = a[0] !== '0' ? '#ffd21f' : '#fff'; g.fillText(a, 192, 92); g.font = `800 40px ${F2}`; g.lineWidth = 12; g.strokeText(b, 192, 204, 370); g.fillStyle = '#fff'; g.fillText(b, 192, 204, 370); map.needsUpdate = true; return true; };
  return m;
}
