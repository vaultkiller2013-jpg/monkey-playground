// The map of Level 4, "Hollowmire Carnival": an abandoned fairground at night, reached after you have finished Level 3. This file only holds where everything is;
// carnival.js draws it and runs the game in it. The lot lies far to the south-east, where nobody else can walk. u and w are metres from the middle of the lot.
// The ground inside the lot is flat (height 0): it is a paved fairground, fenced all round, so nothing here goes up or down.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const O = { x: 300, z: 300, r: 40, edge: 46, lid: 20 };   // its middle, how far you can walk, how far the fence reaches, and how high you can get
const X = u => O.x + u, Z = w => O.z + w;
export const inCarnival = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.edge + m;
export const inLot = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.r + m;
export function keepIn(p) { const x = p.x - O.x, z = p.z - O.z, r = Math.hypot(x, z); p.y = Math.min(p.y, O.lid); if (r > O.r) { p.x = O.x + x * O.r / r; p.z = O.z + z * O.r / r; } }
export const height = () => 0;

// ---- the midway runs south (where you come in) to north (the exit gate). The places along it
export const ARCH = { x: O.x, z: Z(34), w: 4.2, h: 4.6 };                           // the entrance arch, at the south edge
export const TICKET = { x: X(-6.2), z: Z(26), w: 1.5, d: 1.3, h: 2.6 };             // the ticket booth by the entrance. Safe inside
export const CAROUSEL = { x: X(-18), z: Z(2), r: 6.2, h: 5.4, horses: 8 };          // the merry-go-round, on the west
export const WHEEL = { x: X(19), z: Z(-4), r: 11.5, h: 25, cars: 10 };              // the Ferris wheel, on the east. The tall landmark
export const FUNHOUSE = { x: O.x, z: Z(-26), w: 7, d: 5.5, h: 5.2, door: 1.1 };     // the funhouse, at the north end. Safe inside
export const GEN = { x: X(13), z: Z(22), w: 1.8, d: 1.4, h: 2.2 };                  // the generator shed, near the entrance
export const TRAILER = { x: X(-24), z: Z(-20), turn: -0.5, w: 1.3, l: 3.2, h: 2.5 }; // the staff trailer, in the north-west corner
export const EXIT = { x: O.x, z: Z(-37), w: 3.4, h: 3.8 };                          // the exit gate, behind the funhouse. Opens when the carnival is lit
export const LAIR = { x: X(2), z: Z(-14) };                                          // where the Barker waits, up the midway

// The booths that line the midway: ring toss, hoops, darts, striker, duck pond. a,b: where; turn: which way it faces
export const BOOTHS = [
  { x: X(-9), z: Z(16), turn: Math.PI, kind: 'ring' }, { x: X(9), z: Z(16), turn: Math.PI, kind: 'hoop' },
  { x: X(-11), z: Z(8), turn: Math.PI / 2, kind: 'dart' }, { x: X(10.5), z: Z(9), turn: -Math.PI / 2, kind: 'duck' },
  { x: X(-8), z: Z(-8), turn: Math.PI / 2, kind: 'striker' }, { x: X(8), z: Z(-10), turn: -Math.PI / 2, kind: 'bottle' },
  { x: X(-7.4), z: Z(-17), turn: 0, kind: 'cotton' }, { x: X(7.4), z: Z(-17), turn: 0, kind: 'popcorn' },
];

// The four switches to throw. Light all four and the exit gate opens. Each sits on a thing you have to walk up to
export const SWITCHES = [
  { x: GEN.x, y: 1.2, z: GEN.z - GEN.d - 0.1, name: 'main breaker', at: 'the generator shed' },
  { x: CAROUSEL.x + CAROUSEL.r - 0.4, y: 1.1, z: CAROUSEL.z, name: 'carousel', at: 'the merry-go-round' },
  { x: WHEEL.x - 2.0, y: 1.1, z: WHEEL.z + 2.2, name: 'ferris wheel', at: 'the wheel' },
  { x: FUNHOUSE.x - FUNHOUSE.w - 0.3, y: 1.2, z: FUNHOUSE.z, name: 'funhouse', at: 'the funhouse' },
];
export const ALL = (1 << SWITCHES.length) - 1;
export const PRIZE = 600; // coins for lighting the carnival and reaching the exit, once a day

// Lamps: where, how strong, their color and how they burn. 0 steady, 1 like a fire, 2 failing/flicker, 3 slowly on and off
const WARM = [1, .62, .26], WHITE = [.92, .95, 1], RED = [1, .18, .10], PINK = [1, .32, .62], GREEN = [.3, 1, .4], GOLD = [1, .72, .2], BLUE = [.3, .6, 1];
export const LAMPS = [
  [ARCH.x - ARCH.w, ARCH.h, ARCH.z, 2.0, GOLD, 2, [0, -.3, 0]], [ARCH.x + ARCH.w, ARCH.h, ARCH.z, 2.0, GOLD, 2, [0, -.3, 0]], [ARCH.x, ARCH.h + .7, ARCH.z, 2.2, RED, 3, [0, .3, 0]],
  [TICKET.x, TICKET.h + .2, TICKET.z, 1.3, WARM, 0, [0, .3, 0]],
  [CAROUSEL.x, CAROUSEL.h - .3, CAROUSEL.z, 3.0, GOLD, 1], [CAROUSEL.x, 1.2, CAROUSEL.z, 1.4, PINK, 2],
  [WHEEL.x, WHEEL.h * .5, WHEEL.z, 3.4, BLUE, 3], [WHEEL.x, 2.4, WHEEL.z + WHEEL.r, 1.6, WHITE, 0, [0, .4, 0]],
  [FUNHOUSE.x, FUNHOUSE.h + .3, FUNHOUSE.z + FUNHOUSE.d + .2, 2.2, GREEN, 2, [0, -.3, -.3]], [FUNHOUSE.x, FUNHOUSE.h - .45, FUNHOUSE.z, 2.2, PINK, 1, [0, -.4, 0]],
  [GEN.x, GEN.h + .2, GEN.z, 1.0, WARM, 2, [0, .3, 0]], [EXIT.x, EXIT.h, EXIT.z, 1.8, GREEN, 3, [0, -.3, 0]],
  [O.x, 3.0, Z(10), 1.3, GOLD, 2], [O.x, 3.0, Z(-2), 1.3, WARM, 2], [O.x, 3.0, Z(-14), 1.2, RED, 2],
  ...BOOTHS.map((b, i) => [b.x, 2.3, b.z, 1.1, [WARM, PINK, GOLD, GREEN, RED, BLUE][i % 6], 2, [0, -.35, 0]]),
];

// Poles that carry the string lights down the midway, each side
export const POLES = []; for (let w = 28; w >= -18; w -= 7.5) { POLES.push({ x: X(-5.2), z: Z(w), h: 4.4 }); POLES.push({ x: X(5.2), z: Z(w), h: 4.4 }); }
// The strings of bulbs between the tops of the poles, as [from, to]
export const STRINGS = []; for (let i = 2; i < POLES.length; i += 2) { STRINGS.push([POLES[i - 2], POLES[i]]); STRINGS.push([POLES[i - 1], POLES[i + 1] || POLES[i - 1]]); }

// Doors between here and the rest of the game, like those of Level 2 and Level 3. to: where you come out. inside: this side is in the carnival
export const DOORS = {
  // the lobby-side door, on the south wall of Sector B's entry (between the Level 2 door at x -16.6 and the Level 3 door at x -11.4). Opens once you have finished Level 3
  short: { x: -14, z: 27.68, dx: 0, dz: 1, half: .7, to: 'entry' },
  // the entrance arch, the plain way back to the lobby
  home: { x: ARCH.x, z: ARCH.z + 1.0, dx: 0, dz: 1, half: .9, to: 'lobby', inside: true },
  // the exit gate at the north, which only opens when the carnival is lit, and pays the prize
  exit: { x: EXIT.x, z: EXIT.z - 0.8, dx: 0, dz: -1, half: .8, to: 'lobby', inside: true, locked: true },
  // the staff trailer, a quick way straight back to the lobby for owners, admins and anyone who has finished Level 3
  back: { x: TRAILER.x + Math.sin(TRAILER.turn) * (TRAILER.l + .3), z: TRAILER.z + Math.cos(TRAILER.turn) * (TRAILER.l + .3), dx: Math.sin(TRAILER.turn), dz: Math.cos(TRAILER.turn), half: .6, to: 'lobby', inside: true, staff: true },
  // the landing spots: where you stand after stepping through
  entry: { x: ARCH.x, z: ARCH.z - 1.8, dx: 0, dz: -1, half: 0 },
  lobby: { x: -4.9, z: 29.5, dx: 1, dz: 0, half: 0 },
};
export const LAND = { x: ARCH.x, z: ARCH.z - 1.8 };  // where you stand when you arrive, and when the Barker has caught you

// ---- where the Barker cannot get you
export const inTicket = (x, z, m = 0) => Math.abs(x - TICKET.x) < TICKET.w + m && Math.abs(z - TICKET.z) < TICKET.d + m;
export const inFunhouse = (x, z, m = 0) => Math.abs(x - FUNHOUSE.x) < FUNHOUSE.w + m && Math.abs(z - FUNHOUSE.z) < FUNHOUSE.d + m;
export const safe = (x, z) => inTicket(x, z, .1) || inFunhouse(x, z, -.2) || !inLot(x, z);
export const beyond = (x, z) => Math.hypot(x - O.x, z - O.z) > O.r - 1.5;

// ---- everything solid, in the shapes world.js uses (boxes, posts that you can climb, planks, rods)
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'wood', more) => boxes.push({ x0, x1, y0, y1, z0, z1, sound, ...more });
  // the fence all round the lot, higher than you can climb, with a gap at the arch and the exit
  { const n = 72; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), x = O.x + c * (O.r + .4), z = O.z + s * (O.r + .4); if (Math.abs(x - ARCH.x) < ARCH.w && z > O.z || Math.abs(x - EXIT.x) < EXIT.w && z < O.z) continue; posts.push({ x, z, r: .12, top: 2.6, climbTo: 0 }); } }
  // the entrance arch
  { const { x, z, w, h } = ARCH; for (const s of [-1, 1]) box(x + s * w - .25, 0, z - .25, x + s * w + .25, h, z + .25, 'metal'); box(x - w - .3, h, z - .3, x + w + .3, h + .6, z + .3, 'metal'); }
  // the ticket booth: a small hut you can duck into
  { const { x, z, w, d, h } = TICKET, t = .12; box(x - w - t, 0, z - d - t, x - w, h, z + d + t); box(x + w, 0, z - d - t, x + w + t, h, z + d + t); box(x - w, 0, z - d - t, x + w, h, z - d); box(x - w, 1.5, z + d, x + w, h, z + d + t); box(x - w - .4, h, z - d - .4, x + w + .4, h + .25, z + d + .4, 'metal'); }
  // the funhouse: a big box with one door in the south face. Safe inside
  { const { x, z, w, d, h, door } = FUNHOUSE, t = .2; box(x - w - t, 0, z - d - t, x - w, h, z + d + t); box(x + w, 0, z - d - t, x + w + t, h, z + d + t); box(x - w, 0, z - d - t, x + w, h, z - d); box(x - w, 0, z + d, x - door, h, z + d + t); box(x + door, 0, z + d, x + w, h, z + d + t); box(x - door, 2.3, z + d, x + door, h, z + d + t); box(x - w - t, h, z - d - t, x + w + t, h + .25, z + d + t, 'metal'); }
  // the generator shed and the staff trailer
  { const { x, z, w, d, h } = GEN; box(x - w, 0, z - d, x + w, h, z + d, 'metal'); box(x - w - .1, h, z - d - .1, x + w + .1, h + .12, z + d + .1, 'metal'); }
  { const { x, z, turn, w, l, h } = TRAILER, c = Math.cos(turn), s = Math.sin(turn); planks.push([[x - s * l, h, z - c * l], [x + s * l, h, z + c * l], w * 2, { t: h - .15 }]); box(x - w, 0, z - l, x + w, .5, z + l, 'metal'); }
  // the carousel: a round platform on a thick centre post, under a tented roof. You can stand on the platform
  { const { x, z, r, h } = CAROUSEL; posts.push({ x, z, r: .5, top: h, climbTo: 0 }); box(x - r, .35, z - r, x + r, .5, z + r, 'metal'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; posts.push({ x: x + Math.cos(a) * (r - .3), z: z + Math.sin(a) * (r - .3), r: .08, top: h - .6, climbTo: 0 }); } }
  // the Ferris wheel: two legs up to a hub, and the hub itself as a post. You cannot climb it
  { const { x, z, r, h } = WHEEL; for (const s of [-1, 1]) rods.push([[x + s * r * .55, 0, z], [x, h * .5, z], .18]); posts.push({ x, z, r: .4, top: h, climbTo: 0 }); }
  // the booths: each a stall roughly a metre and a half square, with a roof you cannot stand on, treated square for bumping into
  for (const b of BOOTHS) { const R = 1.3, H = 2.4; box(b.x - R, 0, b.z - R, b.x + R, H, b.z + R, 'wood'); box(b.x - R - .3, H, b.z - R - .3, b.x + R + .3, H + .18, b.z + R + .3, 'metal'); }
  // the exit gate posts
  { const { x, z, w, h } = EXIT; for (const s of [-1, 1]) box(x + s * w - .22, 0, z - .22, x + s * w + .22, h, z + .22, 'metal'); box(x - w - .3, h, z - .3, x + w + .3, h + .5, z + .3, 'metal'); }
  return { boxes, posts, planks, rods };
}

// For the Barker's own map (hunter.js): what else he has to walk around, as round spots
export const BLOCKS = [
  { x: CAROUSEL.x, z: CAROUSEL.z, r: CAROUSEL.r - .5 }, { x: WHEEL.x, z: WHEEL.z, r: 1.2 }, { x: GEN.x, z: GEN.z, r: 1.6 },
  { x: TICKET.x, z: TICKET.z, r: 1.6 }, { x: TRAILER.x, z: TRAILER.z, r: 1.8 },
  ...BOOTHS.map(b => ({ x: b.x, z: b.z, r: 1.7 })),
];

// Where the Barker walks his rounds, up and down the midway and around the rides
export const ROUNDS = [
  [0, 28], [-5, 20], [5, 18], [-9, 14], [9, 14], [0, 10], [-13, 4], [13, 2], [-18, 2], [0, 0], [19, -4], [0, -8],
  [-6, -12], [6, -12], [0, -16], [-10, -20], [10, -20], [10, -31], [-14, -18], [14, -14], [11, 10], [-11, 18],
].map(([u, w]) => ({ x: X(u), z: Z(w), y: 0 }));

// Where his eyes shine from the dark between the stalls
export const EYES = [[-14, 1.5, 10], [14, 1.4, 6], [0, 1.5, -6], [-10, 1.4, -14], [10, 1.5, -16], [-16, 1.4, -4], [16, 1.5, -10], [-2, 1.5, 20]].map(([u, y, w]) => [X(u), y, Z(w)]);
