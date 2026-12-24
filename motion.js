// Plays back another player's poses smoothly. They arrive in jumps: some late, some in bunches. So each player is shown
// a moment in the past, just far enough back that the next pose is nearly always there already. How far that is follows
// their connection: a good one is shown almost live, a shaky one a little later. If poses still run out, the monkey
// glides on for a moment instead of freezing, and then eases over to where it really is instead of jumping there.
const MOST = 40, SOON = 110, LATE = 450; // poses kept, and the shortest and longest delay in milliseconds
const GLIDE = 150, TELEPORT = 40; // how long it glides on without news, and the speed in metres a second that nobody runs at
const MOVES = [0, 14, 24]; // where the pose (net.js) has places in the world: the body and both hands
const { min, max, abs, exp, hypot, atan2, sin, cos } = Math, clamp = (x, a, b) => min(b, max(a, x));

export function createMotion() {
  const S = { snaps: [], skew: null, gap: 60, late: 0, delay: SOON, clock: null }, out = [], off = [0, 0, 0], shown = [0, 0, 0]; let at = 0, starved = false, newest = null;
  const clear = () => { S.snaps.length = 0; S.skew = S.clock = null; S.late = 0; off.fill(0); starved = false; };
  // t: when they sent it, by their clock. now: ours. Returns false for one that is older than what we have
  function push(t, p, now) {
    const s = S.snaps, last = s.at(-1); if (last && t <= last.t) { if (last.t - t > 5000) clear(); else return false; } // far back: they reloaded the page
    const d = now - t; if (S.skew === null || abs(d - S.skew) > 2000) { S.skew = d; S.late = 0; S.clock = null; } else S.skew = d < S.skew ? d : S.skew + (d - S.skew) * .01; // their clock against ours, going by the fastest arrivals
    S.late = max(d - S.skew, S.late * .995); if (last && t - last.t < 400) S.gap += (t - last.t - S.gap) * .1; S.delay = clamp(S.gap * 1.2 + S.late + 10, SOON, LATE);
    s.push({ t, p }); if (s.length > MOST) s.shift(); return true;
  }
  const speed = (a, b, i) => { const v = (b.p[i] - a.p[i]) / (b.t - a.t); return abs(v) < .012 ? v : 0; }; // metres a millisecond, or 0 if it was a jump
  // The pose to show now, or null before the first one arrives
  function sample(now) {
    const s = S.snaps; if (!s.length) return null; const dt = clamp(now - at, 0, 250); at = now;
    const want = now - S.skew - S.delay; if (S.clock === null || abs(want - S.clock) > 700) S.clock = want; else S.clock += dt * (1 + clamp((want - S.clock) / 400, -.15, .25)); // it catches up or falls back by playing a little faster or slower
    while (s.length > 2 && s[1].t <= S.clock) s.shift();
    const a = s[0], b = s[1] ?? a, over = S.clock - b.t, k = a === b ? 0 : clamp((S.clock - a.t) / (b.t - a.t), 0, 1), same = a.p.length === b.p.length, gone = a !== b && hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) > max(1, TELEPORT * (b.t - a.t) / 1000);
    out.length = b.p.length; for (let i = 0; i < out.length; i++) out[i] = same && !gone ? a.p[i] + (b.p[i] - a.p[i]) * k : b.p[i];
    if (same && !gone) { const d = b.p[3] - a.p[3]; out[3] = a.p[3] + atan2(sin(d), cos(d)) * k; const e = b.p[4] - a.p[4]; out[4] = a.p[4] + atan2(sin(e), cos(e)) * k; } // angles that can go all the way round: which way you face, and a somersault
    const dry = over > 0; if (dry && same && !gone && b.t - a.t < 400) { const g = min(over, GLIDE), far = g - g * g / (2 * GLIDE); for (const i of MOVES) for (const j of [0, 2]) out[i + j] += speed(a, b, j) * far; } // slows down as it goes. Never up or down, so nobody sinks into the floor
    if (starved && b !== newest) for (let j = 0; j < 3; j++) off[j] = shown[j] - out[j]; if (hypot(...off) > 1.5) off.fill(0); else { const e = exp(-dt / 90); for (let j = 0; j < 3; j++) off[j] *= e; } starved = dry; newest = b;
    for (const i of MOVES) for (let j = 0; j < 3; j++) out[i + j] += off[j]; for (let j = 0; j < 3; j++) shown[j] = out[j]; return out;
  }
  return { S, push, sample, clear };
}
