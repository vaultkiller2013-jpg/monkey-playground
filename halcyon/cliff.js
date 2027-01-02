// The plain where the ruined house stands. It ends in a cliff with no bottom, and a split runs in from the edge to the house.
const { hypot, sin, cos, max, min, abs, exp } = Math, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const HILL = { x0: -72, x1: 72, z0: -60, z1: 84 }, FLOOR = .25, TIP = 11;
/* where the plain ends; a long nose of land on the left looks back at the split */
export const edge = x => 27 + 1.1 * sin(x * .19 + 1) + .5 * sin(x * .47) + 31 * exp(-(((x + 36) / 13) ** 2)) - .6 * max(0, -66 - x) + 30 * ss(40, 260, x);
export const midX = z => 3.1 + .11 * (z - TIP) + .45 * sin((z - TIP) * .42), half = z => .80 + .040 * (z - TIP) + .12 * sin(z * .9);
export const top = (x, z) => { const r = hypot(x, z); return .5 * sin(x * .06 + 1) * sin(z * .05) * ss(30, 45, r) * (1 - ss(52, 68, max(abs(x), abs(z - 12)))) + ss(110, 600, r) * 9 * sin(x * .009) * sin(z * .007 + 2); };
export const height = top;
/* how far out over the drop a point is (negative: on solid ground) */
export const over = (x, z) => { const k = (edge(x + .05) - edge(x - .05)) * 10, e = (z - edge(x)) / hypot(1, k); return max(e, -max(abs(x - midX(z)) - half(z), TIP - z)); };
export const dist = (x, y, z) => { const a = over(x, z), b = y - top(x, z); return (hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0)) * .9; };
export const overGLSL = `float edgeZ(float x){float q=(x+36.)/13.;return 27.+1.1*sin(x*.19+1.)+.5*sin(x*.47)+31.*exp(-q*q)-.6*max(0.,-66.-x)+30.*smoothstep(40.,260.,x);}
float over(vec2 p){float z=p.y-${TIP}.;return max(p.y-edgeZ(p.x),-max(abs(p.x-(3.1+.11*z+.45*sin(z*.42)))-(.80+.040*z+.12*sin(p.y*.9)),-z));}`;
/* the rim as one line of points from far left, round the split, to far right: [x, z, outward x, outward z, in the split 0..1] */
export function rim() { const L = [], side = s => z => midX(z) + s * half(z), cut = s => { let a = TIP, b = 60; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; m < edge(side(s)(m)) ? a = m : b = m; } return a; }, zl = cut(-1), zr = cut(1), step = x => abs(x) < 90 ? 1 : abs(x) * .03;
  for (let x = -1500; x < side(-1)(zl) - .3; x += step(x)) L.push([x, edge(x), 0]); for (let i = 0; i <= 34; i++) { const z = zl + (TIP - zl) * i / 34; L.push([side(-1)(z), z, 1]); } for (let i = 1; i < 6; i++) L.push([side(-1)(TIP) + 2 * half(TIP) * i / 6, TIP, 1]); for (let i = 0; i <= 34; i++) { const z = TIP + (zr - TIP) * i / 34; L.push([side(1)(z), z, 1]); } for (let x = side(1)(zr) + .3; x < 1500; x += step(x)) L.push([x, edge(x), 0]);
  return L.map((p, i) => { const a = L[max(0, i - 1)], b = L[min(L.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz) || 1; return [p[0], p[1], -dz / l, dx / l, p[2]]; }); }
export const LADDER = { x: midX(TIP), z: TIP + .14, nx: 0, nz: 1, w: .30, y0: -34, y1: 1.1 };
