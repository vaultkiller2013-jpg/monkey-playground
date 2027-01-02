// The bottom of the ladder: a smooth green hill, a dirt track winding up it, and a tall black doorway at the top.
const { hypot, sin, cos, max, min, abs, exp } = Math;
export const HILL = { x0: -72, x1: 72, z0: -60, z1: 84 }, DOOR = { x: 0, z: -18, w: 10, h: 16 };
export const height = (x, z) => 10.5 * exp(-((x / 88) ** 2) - ((z + 18) / 43) ** 2) + .18 * sin(x * .11) * sin(z * .09 + 1);
export const pathX = z => { const t = min(1.1, max(-.3, (48 - z) / 64)); return 14 * cos(t * 6.6) * (1 - .6 * t); };
export const pathGLSL = `float pt=clamp((48.-Q.y)/64.,-.3,1.1),cx=14.*cos(pt*6.6)*(1.-.6*pt),sl=14.*(6.6*sin(pt*6.6)*(1.-.6*pt)+.6*cos(pt*6.6))/64.; float off=abs(Q.x-cx)/sqrt(1.+sl*sl);`;
export const LADDER = { x: pathX(49) + .6, z: 50.5, nx: 0, nz: -1, w: .30, y0: 0, y1: 60 };
