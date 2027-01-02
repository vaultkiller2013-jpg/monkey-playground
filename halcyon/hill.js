// The green hilltop with the house on it: a smooth top, steep sides, and one long way out along a spur.
const { hypot, sin, max, abs, sqrt } = Math, ss = (a, b, x) => { x = Math.min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const HILL = { x0: -72, x1: 72, z0: -60, z1: 84 }, FLOOR = .25;
export const pathX = z => .6 + 5.5 * ss(8, 60, z) * sin((z - 8) * .045) + 2 * ss(20, 80, z);
export function height(x, z) {
  const c = z > 0 ? pathX(z) * ss(0, 30, z) : 0, w = 25 - 15 * ss(8, 46, z) + 2.2 * sin(z * .21) + 1.3 * sin(z * .47 + 2) * (x > 0 ? 1 : -.8), r = z < 0 ? hypot(x / (25 + 2 * sin(x * .2)), z / (20 + 1.5 * sin(x * .31 + 1))) : abs(x - c) / w;
  const top = -.0022 * max(0, hypot(x, z) - 8) ** 2 * (z > 0 ? .25 : .9) - .035 * max(0, z - 14), steep = max(0, r - 1), rib = 1 + .16 * sin(x * .55 + z * .2) * sin(z * .6 - x * .13);
  return top - 44 * (1 - Math.exp(-steep * steep * 3.2)) * rib - 3 * ss(.8, 1.1, r);
}
