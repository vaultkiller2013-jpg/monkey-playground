// The sunset street. It runs towards -z, and the water tower stands at its end.
const { sin, abs, max, min, hypot } = Math, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const HILL = { x0: -46, x1: 46, z0: -252, z1: 24 }, GAP = 17.5, ROWS = 12, TOWER = { x: 0, z: -232, deck: 16 };
export const height = (x, z) => { const a = abs(x); return (a < 7.5 && z > -214 ? -.3 : .12) + 9 * ss(32, 150, a) + 20 * ss(-250, -330, z) + 7 * ss(30, 140, z); };
export const LADDER = { x: TOWER.x, z: TOWER.z + 5.66, nx: 0, nz: 1, w: .32, y0: 0, y1: TOWER.deck + 1.1 };
/* which garages stand open (side -1 is left), counted from the start */
export const OPEN = { '-1': [1, 4, 8, 10], '1': [2, 5, 7, 11] };
export const houseZ = i => -6 - i * GAP;
