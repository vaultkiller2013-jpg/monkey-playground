// The shape of the meadow. Shared by the world builder and the running game.
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const CUTS = [[0, 36, -12, 12], [84, 112, -14, 14]];      // holes under the building
export const EDGE = { x0: -130, x1: 142, z0: -112, z1: 112 };
export const GLOBE = { x: -58, z: -6, r: 5 };
export const pathZ = x => 3.2 * Math.sin(x * 0.055) * ss(-4, -20, x);
export function height(x, z) {
  const dx = Math.max(-5 - x, 0, x - 117), dz = Math.max(Math.abs(z) - 25, 0), d = Math.hypot(dx, dz);
  const k = ss(2, 48, d);
  let h = 2.6 * Math.sin(x * 0.035 + 1) * Math.cos(z * 0.031) + 1.7 * Math.sin(x * 0.058 + z * 0.047 + 2) + 1.2;
  h += ss(62, 125, d) * 7 * (0.7 + 0.3 * Math.sin(z * 0.05 + x * 0.02));
  const g = Math.hypot(x - GLOBE.x, z - GLOBE.z);
  return -0.12 + k * (h + (1.6 - h) * ss(18, 7, g));
}
export const inCut = (x, z) => CUTS.some(c => x > c[0] && x < c[1] && z > c[2] && z < c[3]);
