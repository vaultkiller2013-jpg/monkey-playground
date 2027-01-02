// The sea overhead: where things stand. Zero is the top of the water tower; the ground came up to meet it.
const { hypot, sin, cos, max, min, abs, PI } = Math, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const HILL = { x0: -60, x1: 60, z0: -130, z1: 46 }, MID = { x: 0, z: -62 }, SEA = 60, ISLE = { y: 42, r0: 3.6, r1: 12.5 };
export const height = (x, z) => { const t = hypot(x, z), g = hypot(x - MID.x, z - MID.z), lane = ss(4, 11, abs(x)); return ss(8, 30, t) * ss(20, 34, g) * (z < 0 ? lane : 1) * (1.1 + 1.0 * sin(x * .07 + .8) * cos(z * .06) + .45 * sin(x * .19 + z * .11)) + .02 * sin(x * .8) * sin(z * .7); };
/* the terraces wind inwards and upwards */
export const STEPS = (() => { const L = []; let a = 1.35, n = 17; for (let i = 0; i < n; i++) { const t = i / (n - 1), r = 16.5 - 10.6 * t; L.push({ x: MID.x + r * cos(a), z: MID.z + r * sin(a), y: 1.1 + i * 1.5, r: 3.1 - .4 * t }); a += 7.7 / (r - .35); } return L; })();
const top = STEPS.at(-1), out = hypot(top.x - MID.x, top.z - MID.z);
export const BELLS = [{ x: -19, y: 0, z: -36 }, { x: top.x + (top.x - MID.x) / out * 1.3, y: top.y, z: top.z + (top.z - MID.z) / out * 1.3 }, { x: -8.3, y: ISLE.y, z: -62 }];
export const DOCK = { x: 14.7, y: ISLE.y - 1.9, z: -62 };
