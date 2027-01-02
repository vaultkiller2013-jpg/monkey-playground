// Toy islands in the sky: where they float, and how you get from one to the next.
export const ISLES = [{ x: 0, y: 0, z: 0, r: 9 }, { x: 4, y: 9, z: -36, r: 8 }, { x: 36, y: 15, z: -58, r: 8.5 }, { x: 22, y: 25, z: -96, r: 9 }, { x: -26, y: 13, z: -84, r: 8 }];
const pad = (i, j, k = .84) => { const a = ISLES[i], b = ISLES[j], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), d = a.r - 1.7; return { i, j, x: a.x + dx / l * d, y: a.y, z: a.z + dz / l * d, to: [b.x - dx / l * (j === 3 ? 5.8 : b.r - 5) - (j === 3 ? 1.6 : 0), b.y, b.z - dz / l * (j === 3 ? 5.8 : b.r - 5)] }; };
export const PADS = [pad(0, 1), pad(1, 2), pad(2, 3), pad(4, 0), pad(1, 0)], PAD = 1.15;
/* the long slide, from the mouth on the purple island to the yellow one */
export const SLIDE = [[13.9, 26.25, -94.6], [10, 25.9, -93.6], [2, 23.5, -90], [-3, 20.5, -98], [-10, 18.3, -103], [-18, 16.6, -98], [-19, 15, -91], [-21.5, 14.5, -87.6]];
export const TOWER = { x: -3.4, z: -2.2, h: 3.4 }, SORTER = { x: -28.6, z: -86.4 }, DOMES = [[33.2, 15, -60.4, 1.5], [37.6, 15, -62.4, 1.9], [39.6, 15, -57.4, 1.35]];
export const STARS = [[-3.4, 4.9, -2.2], [7.2, 15.05, -40.0], [37.6, 21.2, -62.4], [22, 27, -96], [-28.6, 14.4, -86.4]];
