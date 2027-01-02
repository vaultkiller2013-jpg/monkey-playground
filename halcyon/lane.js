// A dirt road through a wood at night. It runs towards -z.
const { sin, abs, max, min, exp } = Math, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const HILL = { x0: -40, x1: 40, z0: -130, z1: 30 }, END = -104, SEEN = -24;
export const roadX = z => 2.6 * sin(z * .047) + 1.5 * sin(z * .019);
export const height = (x, z) => { const o = abs(x - roadX(z)); return .25 * sin(z * .06) - .16 * exp(-(((o - .95) / .3) ** 2)) * .35 - .30 * exp(-(((o - 3.6) / .8) ** 2)) + .9 * ss(4.6, 14, o) + .22 * sin(x * .5 + 1) * sin(z * .43) * ss(4, 8, o); };
export const laneGLSL = `float laneX(float z){return 2.6*sin(z*.047)+1.5*sin(z*.019);}`;
