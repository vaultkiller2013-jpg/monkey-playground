// New Year's Eve, as plain data: whether it is on, when the year turns, how much snow is left, and how dark it is.
// The switch itself is window.NYE at the top of index.html. With it off, none of this is used and the normal map is back.
// Everything here depends on the clock alone, so everybody in a room sees the same thing at the same moment and nothing has to be sent.
export const NYE = !!globalThis.NYE;

const d = new Date(), Y = d.getUTCFullYear() + (d.getUTCMonth() > 5 ? 1 : 0);
export const YEAR = Y; // the year that begins
export const MIDNIGHT = Date.UTC(Y, 0, 1, 6); // midnight in US Central time, the same moment for the whole world
export const SHOW = 600; // how many seconds the night with the fireworks lasts

// ---- the time. A computer's own clock can be minutes wrong, so it is set by the clock of the server. ?countdown=60 at the end of the address starts a minute before midnight, only for you
let off = 0; const trial = parseFloat(new URLSearchParams(globalThis.location?.search ?? '').get('countdown'));
if (NYE && Number.isFinite(trial)) off = MIDNIGHT - trial * 1000 - Date.now();
else if (NYE) { const t0 = Date.now(); fetch(location.pathname + '?clock=' + t0, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout?.(8000) }).then(r => { const t1 = Date.now(), at = Date.parse(r.headers.get('date')) + 500, by = at - (t0 + t1) / 2; if (r.ok && t1 - t0 < 4000 && Math.abs(by) > 1500) off = by; }).catch(() => { /* then its own clock has to do */ }); }
export const now = () => Date.now() + off;
export const left = () => (MIDNIGHT - now()) / 1000; // seconds until the new year, below 0 after it
export function parts(s) { s = Math.max(0, Math.ceil(s)); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; }

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// 0 is a sunny day and 1 is night. The sun goes down in the last three minutes, so that you can see the fireworks, and comes up again after them
export const night = s => smooth((180 - s) / 120) * (1 - smooth((-SHOW - s) / 90));
// How much of the snow is left, from 1 to 0. It melts a little every day and is gone two days into the year
export const snowLeft = s => s > 0 ? clamp(.3 + .07 * s / 86400, 0, .62) : clamp(.3 * (1 + s / 172800));
export const melt = { value: snowLeft(left()) }; // for the graphics card and for the sound of footsteps

// ---- where the snow lies. 0 to 1: the higher, the longer it stays
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, w = z - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w), p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), t = hash(i + 1, j + 1); return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b; };
export const shade = [], bare = []; // [x, z, r]: cool places behind trunks, and places that are warm or walked on. newyear.js fills them
export function snowField(x, z) {
  let k = .62 * noise(x * .33 + 7, z * .33) + .38 * noise(x * .85, z * .85 + 5); for (const [a, b, r] of shade) { const q = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (q < 6) k += .3 * Math.exp(-q); } for (const [a, b, r] of bare) { const q = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (q < 6) k -= .6 * Math.exp(-q); } return k;
}
export const snowy = (x, z) => snowField(x, z) > 1.03 - melt.value; // is there snow under this foot?
