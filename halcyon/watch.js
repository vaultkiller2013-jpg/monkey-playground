// Where the fire lookout stands, the path into the woods, and the camp at its end.
const { hypot, sin, cos, max, min, abs, exp } = Math, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const HILL = { x0: -64, x1: 64, z0: -158, z1: 44 }, DECK = 12, HALF = 2.7, CAMP = { x: -7, z: -122 };
export const pathX = z => (9 * sin((z + 8) * .045) + 3.2 * sin(z * .11)) * ss(-4, -26, z) * ss(-125, -100, z) + CAMP.x * ss(-96, -118, z);
export const height = (x, z) => { const o = abs(x - pathX(z)), t = hypot(x, z), c = hypot(x - CAMP.x, z - CAMP.z); return 3.2 * exp(-((t / 17) ** 2)) - 3.2 + (.9 * sin(x * .11 + 1) * cos(z * .083) + .35 * sin(x * .33) * sin(z * .29)) * ss(1.6, 7, o) * ss(7, 16, c) * ss(6, 14, t) + 1.5 * ss(5, 26, o) * ss(9, 24, c) * ss(10, 26, t) + .03 * sin(z * 1.3); };
export const LADDER = { x: 1.5, z: -HALF - .08, nx: 0, nz: -1, w: .30, y0: -.1, y1: DECK + 1.1 };
export const pathGLSL = `float px=(9.*sin((Q.y+8.)*.045)+3.2*sin(Q.y*.11))*smoothstep(-4.,-26.,Q.y)*smoothstep(-125.,-100.,Q.y)-7.*smoothstep(-96.,-118.,Q.y),off=Q.y<4.&&Q.y>-126.?abs(Q.x-px):9.;off=min(off,min(max(0.,length(Q)-4.5),max(0.,length(Q-vec2(-7.,-122.))-3.8)));`;
