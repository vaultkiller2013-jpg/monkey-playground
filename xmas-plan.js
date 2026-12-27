// Christmas, as plain data: whether it is on, the colors it changes, and the lights that source/bake-facility.mjs works out.
// The switch itself is window.XMAS at the top of index.html. With it off, none of this is used and the normal map is back.
export const XMAS = !!globalThis.XMAS;

export const RED = 0xb3202c, GREEN = 0x2c7a45, SNOW = 0xe9effc, GINGER = 0xa9602f;
// Paint that changes for the season: [normal, Christmas], for the lobby and for the coin shop
const COATS = {
  facility: { 0xc4613a: RED, 0xd99f38: GREEN, 0x8a5a42: SNOW },
  shop: { 0xc4613a: 0xc2242f, 0xd99f38: GREEN, 0x8a5a42: SNOW, 0xf3e7d2: GINGER },
};
export function coat(patches, where) { if (XMAS && COATS[where]) for (const p of patches) { p.was = p.c; p.c = COATS[where][p.c] ?? p.c; } return patches; }

// Where the big things in the lobby stand
export const TREE = { x: 7.25, z: 27.75, h: 3.02, r: 1 }, FIRE = { x: 8.98, z: 31.35, w: 1.24, d: .52 };
// Extra lamps for the baked light. all: shines in every direction, and not only down
export const GLOWS = {
  facility: [
    { x: FIRE.x - FIRE.d - .1, y: .42, z: FIRE.z, r: .16, power: .5, c: [5.2, 2.1, .55], all: true },
    { x: TREE.x - .75, y: .7, z: TREE.z + .5, r: .1, power: .16, c: [6, 1.1, .7], all: true }, { x: TREE.x - .3, y: 1.3, z: TREE.z - .75, r: .1, power: .16, c: [.9, 4.4, 1.3], all: true }, { x: TREE.x + .3, y: 1.7, z: TREE.z + .6, r: .1, power: .18, c: [6, 3.6, .9], all: true },
  ],
  shop: [{ x: 6.05, y: .9, z: -27.45, r: .1, power: .1, c: [5, 2.6, 1], all: true }],
};
export const NIGHT = { sun: [.34, .42, .66], sky: [.13, .17, .33], ground: [.15, .17, .27] }; // moonlight, the evening sky and snow
