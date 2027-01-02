// The mall after closing: where things are.
export const HALF = 17, LONG = 36, EDGE = 7.6, FRONT = 11.2, UP = 4.8, ROOF = 9.6, BAY = 9, BAYS = [-31.5, -22.5, -13.5, -4.5, 4.5, 13.5, 22.5, 31.5];
/* side, floor, bay: what is open. The rest has its shutters down */
export const SHOPS = [
  { s: -1, f: 0, b: 6, n: 'ARCADE', k: 'arcade', c: '#ff5fd0', power: 1 }, { s: 1, f: 1, b: 1, n: 'RECORDS', k: 'records', c: '#57d8ff', power: 1 }, { s: -1, f: 1, b: 3, n: 'PHOTO 1 HOUR', k: 'photo', c: '#ffd24a', power: 1 },
  { s: 1, f: 0, b: 5, n: 'FASHION', k: 'dress', c: '#ffb3a0' }, { s: 1, f: 0, b: 2, n: 'SUNSET TRAVEL', k: 'travel', c: '#ffa24d' }, { s: -1, f: 0, b: 1, n: 'TOYS', k: 'toys', c: '#8dff7a' }, { s: -1, f: 1, b: 6, n: 'AQUARIUM', k: 'records', c: '#58ffe0' }, { s: 1, f: 1, b: 5, n: 'FASHION', k: 'dress', c: '#d7a0ff' }];
export const LIFT = { z: -LONG, w: 1.35, h: 2.7, deep: 2.5 }, POOL = { x: 0, z: 2, r: 3.9 };
export const spot = q => ({ x: q.s * 16.35, y: q.f * UP + 1.35, z: BAYS[q.b] });
/* the dolls that stand about: x, floor, z */
export const DOLLS = [[12.6, 0, 15.8], [12.5, 0, 11.4], [-9, 0, -20], [7.4, 0, -28.5], [-12.8, 0, -24.4], [12.7, 1, 15.6], [12.5, 1, 11.3], [-9.6, 1, 20], [9.5, 1, -8], [-10, 1, -27]];
