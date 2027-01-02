// The mushroom forest: a stone path between giant toadstools, to a circus tent.
const { hypot, sin, cos, max, min, abs, exp } = Math, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const HILL = { x0: -50, x1: 50, z0: -90, z1: 54 }, TENT = { x: 0, z: -62, r: 12 };
export const pathX = z => 5.5 * sin(z * .062) * ss(-46, -30, z) * (1 - ss(36, 56, z));
export const height = (x, z) => { const o = abs(x - pathX(z)), t = hypot(x - TENT.x, z - TENT.z); return ((.35 + .55 * sin(x * .17 + 1) * sin(z * .13) + .35 * sin(x * .41) * sin(z * .37 + 2)) * ss(1.8, 6, o) + 2.4 * ss(12, 38, o)) * ss(12, 20, t) + .05 * sin(z * .5); };
export const pathGLSL = `float px=5.5*sin(Q.y*.062)*smoothstep(-46.,-30.,Q.y)*(1.-smoothstep(36.,56.,Q.y)),off=min(abs(Q.x-px),max(0.,length(Q-vec2(0.,-62.))-13.));`;
