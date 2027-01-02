// The observatory: where its mirrors stand, and which of them turn together.
export const RIM = 14.6, BEAM = 1.5, LENS = { x: -9, z: -4.5, d: 0 }, DOOR = { z: -14.2, w: 2.6, h: 4.2 };
/* d: the way the light should leave, in eighths of a turn (0 is +x, 2 is +z). also: turns with it */
export const MIRRORS = [{ x: 4.5, z: -4.5, d: 3, n: 2, also: 2 }, { x: -4.5, z: 4.5, d: 0, n: 3, also: 3 }, { x: 9, z: 4.5, d: 3, n: 5 }, { x: 4.5, z: 9, d: 4, n: 2 }, { x: 0, z: 9, d: 6, n: 3, also: 0 }];
