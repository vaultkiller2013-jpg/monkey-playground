// Everything you would tune lives here: Ages, costs, creatures, bosses, spells and lineage perks.
export const AGES = [null,
  { name: 'Flint',    zone: 'Hearthmeadow',   metal: 'Flint',    tint: 0x9a958a, x: 0,    z: 75,   h: 3,  amp: 4,  ground: 0x748f45, tree: 'oak' },
  { name: 'Copper',   zone: 'Amberwood',      metal: 'Copper',   tint: 0xd9783c, x: -115, z: 62,   h: 6,  amp: 7,  ground: 0x9a8a3a, tree: 'amber' },
  { name: 'Iron',     zone: 'Rustcrag',       metal: 'Iron',     tint: 0xa8b0b8, x: -135, z: -62,  h: 15, amp: 12, ground: 0x8a6a4e, tree: 'pine' },
  { name: 'Silver',   zone: 'The Pale Shelf', metal: 'Silver',   tint: 0xe4f0ff, x: -22,  z: -152, h: 17, amp: 9,  ground: 0xe6edf2, tree: 'snowpine' },
  { name: 'Obsidian', zone: 'Cinder Reach',   metal: 'Obsidian', tint: 0x6a5088, x: 112,  z: -108, h: 9,  amp: 10, ground: 0x4a3f3f, tree: 'char' },
  { name: 'Storm',    zone: 'Gloamfen',       metal: 'Stormglass', tint: 0x4fe0d0, x: 150, z: 22,  h: 3,  amp: 3,  ground: 0x4f6b5c, tree: 'shroom' },
  { name: 'Dawn',     zone: 'The Crown',      metal: 'Dawnsteel', tint: 0xffd35a, x: 8,   z: -38,  h: 27, amp: 7,  ground: 0xb7b06a, tree: 'gold' }];
export const MAXAGE = 7;
export const SWORD = [4, 11, 17, 26, 39, 57, 83, 120];       // damage by weapon tier (0 = fists)
export const MOB_HP = [0, 30, 55, 95, 150, 230, 340, 500];
export const MOB_DMG = [0, 8, 12, 18, 26, 36, 48, 62];
export const OFFER = [0, 3, 6, 10, 15, 21, 28, 36];          // essence to wake each Alpha

export const ITEMS = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', hide: 'Hide', berry: 'Berries', meat: 'Raw meat', cooked: 'Roast meat',
  bandage: 'Bandage', arrow: 'Arrows', essence: 'Essence' };
for (let t = 2; t <= 7; t++) { ITEMS['ore' + t] = AGES[t].metal + ' ore'; ITEMS['bar' + t] = AGES[t].metal + ' bar'; }
export const GEAR = { axe: 'Axe', pick: 'Pick', sword: 'Sword', bow: 'Bow', armor: 'Armor' };
export const gearName = (g, t) => `${AGES[t].metal} ${GEAR[g]}`;
export function gearCost(g, t) {
  if (t === 1) return { axe: { wood: 5, stone: 3 }, pick: { wood: 5, stone: 4 }, sword: { wood: 4, stone: 6, fiber: 2 }, bow: { wood: 8, fiber: 6 }, armor: { hide: 6, fiber: 4 } }[g];
  const b = 'bar' + t;
  return { axe: { [b]: 3, wood: 4 }, pick: { [b]: 3, wood: 4 }, sword: { [b]: 5, hide: 2 }, bow: { [b]: 3, wood: 6, fiber: 4 }, armor: { [b]: 6, hide: 4 } }[g];
}
// near: the station you must stand beside
export function recipes(life) {
  const r = [];
  for (const g of Object.keys(GEAR)) {
    const t = (life.gear[g] || 0) + 1; // one step at a time at Flint, then jump straight to your Age
    const tier = t === 1 && life.age > 1 ? 1 : Math.min(life.age, MAXAGE);
    if (life.gear[g] >= tier) continue;
    r.push({ name: gearName(g, tier), cost: gearCost(g, tier), gear: [g, tier], near: tier === 1 && (g === 'axe' || g === 'pick') ? null : 'workbench' });
  }
  r.push({ name: 'Roast meat', cost: { meat: 1 }, give: { cooked: 1 }, near: 'campfire' });
  for (let t = life.age; t >= 2; t--) r.push({ name: AGES[t].metal + ' bar', cost: { ['ore' + t]: 1, wood: 1 }, give: { ['bar' + t]: 1 }, near: 'furnace' });
  r.push({ name: 'Bandage', cost: { fiber: 4 }, give: { bandage: 1 } });
  r.push({ name: 'Arrows x8', cost: { wood: 2, stone: 1 }, give: { arrow: 8 } });
  return r;
}
export const BUILDS = {
  campfire:   { name: 'Campfire',   cost: { wood: 5, stone: 3 }, free: 1, tip: 'Cook here. Monsters keep away from fire.' },
  workbench:  { name: 'Workbench',  cost: { wood: 10, stone: 2 }, free: 1, tip: 'Weapons and armor are made here.' },
  furnace:    { name: 'Furnace',    cost: { stone: 15, wood: 5 }, free: 1, tip: 'Smelts ore into bars.' },
  cradle:     { name: 'Cradle',     cost: { wood: 8, hide: 3, fiber: 6 }, free: 1, tip: 'Your heir wakes here. Sleep to skip the night.' },
  torch:      { name: 'Torch',      cost: { wood: 2, fiber: 1 }, free: 1, tip: 'Light that keeps monsters back.' },
  foundation: { name: 'Foundation', cost: { wood: 4, stone: 2 }, tip: 'Start a base with this.' },
  wall:       { name: 'Wall',       cost: { wood: 4 }, tip: 'Snaps to the nearest edge and stacks.' },
  doorway:    { name: 'Doorway',    cost: { wood: 4 }, tip: 'A wall you can walk through.' },
  window:     { name: 'Window',     cost: { wood: 4 }, tip: 'A wall you can shoot through.' },
  floor:      { name: 'Floor',      cost: { wood: 3 }, tip: 'Goes on top of walls.' },
  stairs:     { name: 'Stairs',     cost: { wood: 5 }, tip: 'Climbs one level in the way you face.' },
  roof:       { name: 'Roof',       cost: { wood: 4, fiber: 2 }, tip: 'Caps a cell.' } };
// seal: how many seals must be broken first
export const SPELLS = [
  { id: 'ember',  name: 'Ember',    mana: 12, cd: .6, seal: 0, tip: 'Throw a bolt of fire.' },
  { id: 'mend',   name: 'Mend',     mana: 35, cd: 4,  seal: 1, tip: 'Close your wounds.' },
  { id: 'gale',   name: 'Gale',     mana: 18, cd: 1.5, seal: 2, tip: 'Dash, and blow enemies back.' },
  { id: 'frost',  name: 'Frost',    mana: 28, cd: 3,  seal: 3, tip: 'Freeze everything around you.' },
  { id: 'ward',   name: 'Ward',     mana: 40, cd: 12, seal: 4, tip: 'Take a quarter of the damage for 6 seconds.' },
  { id: 'storm',  name: 'Storm',    mana: 35, cd: 1.5, seal: 5, tip: 'Lightning strikes the four nearest foes.' },
  { id: 'lance',  name: 'Sunlance', mana: 50, cd: 2,  seal: 6, tip: 'A piercing spear of light.' },
  { id: 'wisps', name: 'Wisps', mana: 26, cd: 2, tree: 'grave', tip: 'Three grave lights hunt down your foes.' },
  { id: 'orb', name: 'Ball lightning', mana: 36, cd: 5, tree: 'tempest', tip: 'A slow orb that shocks all it passes.' },
  { id: 'drain', name: 'Drain', mana: 24, cd: 2, tree: 'blood', tip: 'Rip life from the nearest foe.' },
  { id: 'fade', name: 'Fade', mana: 30, cd: 12, tree: 'moon', tip: 'Unseen for 6 seconds, until you strike.' },
  { id: 'quake', name: 'Shockwave', mana: 28, cd: 4, tree: 'bulwark', tip: 'Slam the ground and throw enemies back.' },
  { id: 'meteor', name: 'Meteor', mana: 45, cd: 4, tree: 'cinder', tip: 'Call down a falling star where you aim.' },
  { id: 'blink', name: 'Blink', mana: 20, cd: 2, tree: 'fleet', tip: 'Step through the air, 9 metres ahead.' },
  { id: 'renew', name: 'Renewal', mana: 30, cd: 9, tree: 'mender', tip: 'Heal steadily for 8 seconds.' },
  { id: 'wave', name: 'Blade wave', mana: 22, cd: 1.5, tree: 'edge', tip: 'A cutting arc that passes through foes.' },
  { id: 'rain', name: 'Arrow rain', mana: 32, cd: 4, tree: 'fletch', tip: 'Arrows fall where you aim. Uses none of yours.' },
  { id: 'roots', name: 'Roots', mana: 26, cd: 6, tree: 'forager', tip: 'Roots hold every foe near you.' },
  { id: 'hearth', name: 'Hearthfire', mana: 34, cd: 10, tree: 'hearth', tip: 'A warm circle that heals you while you stand in it.' }]; // the last twelve are taught by skill trees
export const BOSSES = [null,
  { name: 'Thornback, Alpha of the Meadow', plan: 'boar', hp: 320, dmg: 14, r: 1.7, speed: 3.4, moves: ['charge', 'slam'] },
  { name: 'Mossjaw, Alpha of the Amberwood', plan: 'toad', hp: 750, dmg: 20, r: 2.1, speed: 2.8, moves: ['leap', 'volley', 'leap'] },
  { name: 'Ironhorn, Alpha of Rustcrag', plan: 'ram', hp: 1400, dmg: 25, r: 2, speed: 4.2, moves: ['charge', 'charge', 'nova'] },
  { name: 'Rimewing, Alpha of the Pale Shelf', plan: 'owl', hp: 2700, dmg: 38, r: 2, speed: 4.5, moves: ['volley', 'leap', 'volley', 'nova'] },
  { name: 'Cinderclaw, Alpha of the Reach', plan: 'crab', hp: 4600, dmg: 35, r: 2.5, speed: 3.6, moves: ['slam', 'rain', 'charge', 'call'] },
  { name: 'Stormcoil, Alpha of Gloamfen', plan: 'serpent', hp: 7200, dmg: 56, r: 2, speed: 5, moves: ['charge', 'rain', 'volley', 'nova'] },
  { name: 'The First Fate', plan: 'fate', hp: 11000, dmg: 66, r: 2, speed: 3.6, moves: ['volley', 'rain', 'leap', 'call', 'nova', 'charge'] }];
export const PERKS = { // bought with coins, shared by every character you ever play
  vigor:  { name: 'Thick blood',   max: 5, cost: 150, tip: '+15 health' },
  arm:    { name: 'Strong arm',    max: 5, cost: 150, tip: '+10% damage' },
  gut:    { name: 'Iron gut',      max: 4, cost: 100, tip: 'Hunger falls 12% slower' },
  well:   { name: 'Deep well',     max: 5, cost: 100, tip: '+20 mana' },
  heir:   { name: 'Heirloom kit',  max: 1, cost: 250, tip: 'New characters start with Flint tools and food' },
  memory: { name: 'Remembered seal', max: 3, cost: 900, tip: 'New characters start one Age further on' } };
export const CRYSTAL = 300; // coins per race crystal. Coins are only ever earned by playing.
export const NAMES = ['Aldra', 'Bram', 'Corin', 'Dessa', 'Edrik', 'Fenna', 'Garrow', 'Hild', 'Isolde', 'Joss', 'Kestrel', 'Lorne', 'Maren', 'Nyle', 'Orla', 'Perrin', 'Quill', 'Rowan', 'Sable', 'Tamsin', 'Ulric', 'Vesper', 'Wren', 'Yorick'];
export const SURNAMES = ['Ashdown', 'Blackwood', 'Carrow', 'Dunmere', 'Everhart', 'Fenwick', 'Greaves', 'Hollin', 'Marrow', 'Northcott', 'Pell', 'Ravenel', 'Stroud', 'Thorne', 'Vane', 'Wexley'];
