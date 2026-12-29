// The tech tree: three branches with four levels each, bought with coins, one after the other. Every level is meant to be tiny. The anti-cheat (LIMIT in
// guard.js) lets everyone run a good deal faster than a player with all of this, so nobody is ever caught for an upgrade, and faking one gains nothing.
// wallet.js keeps the levels beside the coins, under the same seal, and tech.js draws the board.
export const COST = [1000, 2000, 3000, 5000], TOP = COST.length;
export const TREE = { // step: how much each level adds
  speed: { name: 'SPEED', step: .01, color: '#4fb8ff', does: 'You move a tiny bit faster' },
  arms: { name: 'ARM LENGTH', step: .02, color: '#7ed957', does: 'Your arms are a tiny bit longer' },
  coins: { name: 'COIN BOOST', step: .02, color: '#ffb02e', does: 'You earn a few more coins' },
};
export const KINDS = Object.keys(TREE), percent = (k, level) => `+${Math.round(TREE[k].step * level * 100)}%`;
export const cleanTech = o => Object.fromEntries(KINDS.map(k => [k, Number.isInteger(o?.[k]) && o[k] >= 0 && o[k] <= TOP ? o[k] : 0]));
