// Where the coin shop stands, across the bridge, and where its screens hang. y is the height of its floor.
export const SHOP = { x0: .3, x1: 6.3, z0: -30.3, z1: -26.7, y: -.04, h: 2.3, wall: .15 }; // the inside. It is open towards the river
export const DOLL = { x: 3.3, z: -29.15 }; // the turning monkey that shows how things look
const y = SHOP.y + .6, z = SHOP.z0 + .13;
export const BOARDS = { // screens you can press. ry: which way they face
  shop: { x: 1.55, y, z, w: 1.1, h: .76, ry: 0 },
  closet: { x: 5.05, y, z, w: 1.1, h: .76, ry: 0 },
  coins: { x: -7.53, y: .56, z: 41.19, w: .6, h: .6, ry: Math.PI }, // in the room behind the vent
};
const gap = (x, z) => Math.hypot(Math.max(0, SHOP.x0 - x, x - SHOP.x1), Math.max(0, SHOP.z0 - z, z - SHOP.z1));
export const inShop = (x, z, m = 0) => gap(x, z) < SHOP.wall + m;
export const level = (x, z, h) => { const t = Math.min(1, Math.max(0, (gap(x, z) - .4) / 1.6)); return SHOP.y - .06 + (h - SHOP.y + .06) * t * t * (3 - 2 * t); }; // flat ground under it, blending into the hills
