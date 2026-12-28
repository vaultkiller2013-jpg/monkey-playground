// The one special ability of each monster: its name and its numbers. skills.js shows them and decides whether one gets you, and hunter.js decides when a monster uses his.
//   wind: seconds he needs to get ready, which is your chance to get away     after: seconds he stands there afterwards
//   near, far: how far away you must be, in metres, before he tries it         cool: seconds until he may do it again, from and to
//   rest: seconds a player who is that monster waits before the next one       hint: what the game tells you the first times     say: for the mod menu
export const SKILLS = {
  stoker: { name: 'Fire Trail', wind: .85, after: .9, near: 3.5, far: 11, cool: [13, 18], rest: 7, hint: 'Fire is coming! Jump out of its way', say: 'sends fire over the floor. It burns paws, so they run slower' },
  skull: { name: 'Dark Scream', wind: .95, after: .7, near: 2.5, far: 13, cool: [15, 20], rest: 9, hint: 'He is about to scream! Hide behind something', say: 'screams, and everyone who hears it sees almost nothing' },
  siren: { name: 'Siren Shock', wind: 1.1, after: 1.1, near: 5, far: 19, cool: [14, 19], rest: 9, hint: 'Jump over the ring!', say: 'sends out a ring of sound. Who does not jump over it falls down' },
  barker: { name: 'Vanishing Act', wind: .8, after: .75, near: 5, far: 16, cool: [13, 18], rest: 6, hint: 'He is gone! Look for the confetti', say: 'vanishes in confetti and stands somewhere else' },
  yeti: { name: 'Frost Breath', wind: .85, after: 1.2, near: 2.5, far: 7.5, cool: [14, 19], rest: 8, hint: 'He breathes in! Get away from in front of him', say: 'breathes ice that freezes everyone in front of him' },
  nobody: { name: 'Gravity Well', wind: 1.05, after: 1, near: 3, far: 14, cool: [13, 18], rest: 8, hint: 'Gravity is breaking! Get out of the violet ring', say: 'tears a hole in gravity. Whoever stands in the ring is thrown up and falls slowly' },
  flesh: { name: 'Pounce', wind: .8, after: .45, near: 5, far: 13, cool: [11, 16], rest: 5, hint: 'He is going to jump! Get off the red ring', say: 'leaps far ahead, and the landing knocks everyone over' },
  guard: { name: 'Tidal Wave', wind: .95, after: 1.2, near: 4, far: 12, cool: [14, 19], rest: 8, hint: 'A wave! Swim out of its way', say: 'throws a big wave that knocks everyone over' },
  // the owner's own (OWNED in mods.js). No level has one, so only a player ever does this
  undertow: { name: 'Tractor Beam', wind: .6, after: 0, near: 0, far: 0, cool: [1e9, 1e9], rest: 5.5, hint: 'A tractor beam! Get behind something', say: 'drags everyone in the light of its lantern' },
};
export const LEAP = .65, HOP = 3; // the flesh monkey's jump: how many seconds, and how high

// What hunter.js calls when a monster in a level begins, and what skills.js puts here. It returns { go(from, to), stop() }
export const stage = { begin: () => null };
