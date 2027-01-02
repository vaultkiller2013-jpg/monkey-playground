// Being somewhere together. Public rooms are open to everyone; a private room has a code. No account and no server of our own:
// players find each other through the free PeerJS service, and everything passes through a relay so nobody sees anyone's address.
import { createP2P } from './p2p.js';
const FIRST = ['Quiet', 'Warm', 'Late', 'Soft', 'Distant', 'Golden', 'Sleepy', 'Glass', 'Slow', 'Kind', 'Paper', 'Early', 'Faded', 'Gentle', 'Small', 'Drifting'], LAST = ['Cloud', 'Ripple', 'Lamp', 'Meadow', 'Window', 'Echo', 'Kettle', 'Afternoon', 'Bubble', 'Hallway', 'Pillow', 'Moth', 'Tide', 'Sweater', 'Sunbeam', 'Visitor'];
export const PUBLIC = 6; // public rooms, filled one after the other, twelve people each
export const anyName = () => [Math.floor(Math.random() * FIRST.length), Math.floor(Math.random() * LAST.length)], nameOf = n => Array.isArray(n) ? `${FIRST[n[0]] ?? 'Quiet'} ${LAST[n[1]] ?? 'Visitor'}` : 'Quiet Visitor'; // names come from these lists only, so nobody can write something nasty
export const newCode = () => String(10000 + Math.floor(Math.random() * 90000));
const num = (a, n, m) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x) && Math.abs(x) <= m), r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
export function createRooms(options) {
  const p2p = createP2P(options); let room = null, kind = '', code = '', wanted = 0; const people = new Map(); let last = 0;
  const api = { people, get on() { return !!room?.connected(); }, get kind() { return room ? kind : ''; }, get code() { return code; }, get count() { return 1 + people.size; }, onLost: () => {}, onCome: () => {}, onGo: () => {},
    get where() { return !room ? 'You are here alone.' : kind === 'public' ? `Public room ${code} · ${1 + people.size} here` : `Private room ${code} · ${1 + people.size} here`; },
    /* to: 'public' or a code. Throws { code } when it did not work: no-relay, full, upstream_error */
    async join(to) { await api.leave(); const mine = ++wanted, go = async (name, open) => { const r = await p2p.join(name, open); if (mine !== wanted) { r.leave(); throw Object.assign(new Error('left'), { code: 'left' }); } room = r; r.onPeers(() => {}, () => { if (room === r) { clear(); api.onLost(); } }); };
      if (to !== 'public') { kind = 'private'; code = to; await go('ROOM' + to, false); return; } kind = 'public'; for (let i = 1; i <= PUBLIC; i++) { code = String(i); try { await go('PUBLIC' + i, true); return; } catch (e) { if (e.code !== 'full' || i === PUBLIC) throw e; } } },
    async leave() { wanted++; const r = room; clear(); await r?.leave(); },
    /* me: { n, c, a, h: [x,y,z,qx,qy,qz,qw], l: [pos3, forward3, palm3, curl2], r } */
    share(now, me) { if (!api.on || now - last < 90) return; last = now; const hand = a => a.map((x, i) => i < 3 ? r2(x) : r2(x)); room.presence({ n: me.n, c: me.c, a: me.a, h: me.h.map((x, i) => i < 3 ? r2(x) : r3(x)), l: hand(me.l), r: hand(me.r) }).catch(() => {}); },
    /* reads what the others sent. Anything that does not look right is ignored */
    read() { const seen = new Set(); if (api.on) for (const p of room.peers()) { if (p.isMe) continue; const q = p.presence; if (!num(q?.h, 7, 999) || !num(q.l, 11, 999) || !num(q.r, 11, 999) || ![0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].includes(q.a)) continue; seen.add(p.peer); let e = people.get(p.peer); const fresh = !e; if (fresh) people.set(p.peer, e = {}); e.h = q.h; e.hands = [q.l, q.r]; e.a = q.a; e.c = Number.isInteger(q.c) ? q.c : 0; e.name = nameOf(q.n); if (fresh) api.onCome(e); }
      for (const [id, e] of people) if (!seen.has(id)) { people.delete(id); api.onGo(e); } } };
  const clear = () => { room = null; for (const e of people.values()) api.onGo(e, true); people.clear(); };
  return api;
}
