// The map of Level 4, "Hollowmire Carnival": an abandoned fairground at night, reached after you have finished Level 3. This file only holds where everything is;
// carnival.js draws it and runs the game in it. The lot lies far to the south-east, where nobody else can walk. u and w are metres from the middle of the lot.
// The ground inside the lot is flat (height 0): it is a paved fairground, fenced all round, so nothing here goes up or down.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const O = { x: 300, z: 300, r: 58, edge: 64, lid: 20 };   // its middle, how far you can walk, how far the fence reaches, and how high you can get
const X = u => O.x + u, Z = w => O.z + w;
export const PARKED = { x: X(8), z: Z(49), yaw: Math.PI, from: Z(61.6) };          // where the truck from Level 3 parks, and where it drives in, through a gap in the fence
export const inLane = (x, z, m = 0) => z > Z(42) && Math.abs(x - PARKED.x) < 2.7 + m;
export const inCarnival = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.edge + m;
export const inLot = (x, z, m = 0) => Math.hypot(x - O.x, z - O.z) < O.r + m;
export function keepIn(p) { const x = p.x - O.x, z = p.z - O.z, r = Math.hypot(x, z); p.y = Math.min(p.y, O.lid); if (r > O.r) { p.x = O.x + x * O.r / r; p.z = O.z + z * O.r / r; } }
export const height = () => 0;

// ---- the midway runs south (where you come in) to north (the exit gate). The places along it
export const ARCH = { x: O.x, z: Z(52), w: 4.2, h: 4.6 };                           // the entrance arch, at the south edge
export const TICKET = { x: X(-7.7), z: Z(44), w: 1.5, d: 1.3, h: 2.6 };             // the ticket booth by the entrance. Safe inside
export const CAROUSEL = { x: X(-26), z: Z(4), r: 7.6, h: 5.8, horses: 10 };          // the merry-go-round, on the west
export const WHEEL = { x: X(37), z: Z(-4), r: 11.5, h: 25, cars: 10 };              // the Ferris wheel, on the east. The tall landmark. Keep it 21 m inside O.r and 27 m inside O.edge: its way down the mountain (wheel.js) is worked out from that
export const FUNHOUSE = { x: O.x, z: Z(-38), w: 7, d: 5.5, h: 5.2, door: 1.1 };     // the funhouse, at the north end. Safe inside
export const GEN = { x: X(16), z: Z(37), w: 1.8, d: 1.4, h: 2.2 };                  // the generator shed, near the entrance
export const TRAILER = { x: X(-36), z: Z(-30), turn: -0.5, w: 1.3, l: 3.2, h: 2.5 }; // the staff trailer, in the north-west corner
export const EXIT = { x: O.x, z: Z(-55), w: 3.4, h: 3.8 };                          // the exit gate, behind the funhouse. Opens when the carnival is lit
export const LAIR = { x: X(2), z: Z(-22) };                                          // where the Barker waits, up the midway

// The big tops: eight-sided circus tents you can walk through, with a doorway to the east and one to the west. r: from the middle to a wall, h: how high the walls are, top: the peak
export const TOPS = [{ x: X(-31), z: Z(28), r: 8.5, h: 3.3, top: 9.6, door: 1.7, hue: [.86, .07, .08] }, { x: X(27), z: Z(-34), r: 8.5, h: 3.3, top: 9.6, door: 1.7, hue: [.08, .22, .72] }];
export const roofAt = (t, k) => t.h + (t.top - t.h) * (1 - k) ** 1.45;                // how high the cloth hangs, k: 0 at the peak, 1 above the walls
// The small round sideshow tents, laced shut
export const SIDES = [[27, 15, 2.6, 1], [35, 25, 2.9, 2], [-44, 9, 2.8, 3], [-21, -19, 2.7, 1], [-15, -46, 2.8, 2], [22, 44, 2.4, 3]].map(([u, w, r, hue]) => ({ x: X(u), z: Z(w), r, h: 2.5, top: 5.2, hue }));

// The stalls that line the midway: ring toss, hoops, darts, striker, duck pond. a,b: where; turn: which way it faces
export const STALL = { R: 1.5, H: 2.5, top: 4.3, eave: .3 }; // half its width, how high its walls and its peak are, and how far the roof sticks out
export const BOOTHS = [
  { x: X(-10), z: Z(31), turn: Math.PI / 2, kind: 'ring' }, { x: X(10), z: Z(28), turn: -Math.PI / 2, kind: 'hoop' },
  { x: X(-10), z: Z(18), turn: Math.PI / 2, kind: 'dart' }, { x: X(10), z: Z(15), turn: -Math.PI / 2, kind: 'duck' },
  { x: X(-10), z: Z(-9), turn: Math.PI / 2, kind: 'striker' }, { x: X(10), z: Z(-9), turn: -Math.PI / 2, kind: 'bottle' },
  { x: X(-10), z: Z(-27), turn: 0, kind: 'cotton' }, { x: X(10), z: Z(-27), turn: 0, kind: 'popcorn' },
];

// The four switches to throw. Light all four and the exit gate opens. Each sits on a thing you have to walk up to
export const SWITCHES = [
  { x: GEN.x, y: 1.2, z: GEN.z - GEN.d - 0.1, name: 'main breaker', at: 'the generator shed' },
  { x: CAROUSEL.x + Math.cos(.262) * (CAROUSEL.r - .45), y: 1.13, z: CAROUSEL.z + Math.sin(.262) * (CAROUSEL.r - .45), name: 'carousel', at: 'the merry-go-round' },
  { x: WHEEL.x - 2.0, y: 1.1, z: WHEEL.z + 2.2, name: 'ferris wheel', foot: true, at: 'the wheel' },
  { x: FUNHOUSE.x - FUNHOUSE.w - 0.3, y: 1.2, z: FUNHOUSE.z, name: 'funhouse', at: 'the funhouse' },
];
// The three games (fair.js) that wake up with the lights. r: how big the ring is you play in. Each gives a ticket
export const FAIR = [
  { x: TOPS[0].x, z: TOPS[0].z, r: 3, name: 'Balloon pop', hue: 0xff5a5a, at: 'the red big top' },
  { x: TOPS[1].x, z: TOPS[1].z, r: 3, name: 'Whack the clown', hue: 0x4a90ff, at: 'the blue big top' },
  { x: X(0), z: Z(-14), r: 3, name: 'Copy the lights', hue: 0xffd21f, at: 'the midway' },
];
export const LIT = (1 << SWITCHES.length) - 1, ALL = (1 << SWITCHES.length + FAIR.length) - 1; // all the switches, and all the tickets as well
export const PRIZE = 600; // coins for lighting the carnival and reaching the exit, once a day

// Lamps: where, how strong, their color and how they burn. 0 steady, 1 like a fire, 2 failing/flicker, 3 slowly on and off
const WARM = [1, .62, .26], WHITE = [.92, .95, 1], RED = [1, .18, .10], PINK = [1, .32, .62], GREEN = [.3, 1, .4], GOLD = [1, .72, .2], BLUE = [.3, .6, 1];
export const HANG = [28, 9, -9, -26]; // where a lamp hangs over the midway, on a wire from one pole to the other
export const LAMPS = [
  [ARCH.x - ARCH.w, ARCH.h, ARCH.z, 2.0, GOLD, 2, [0, -.3, -.5]], [ARCH.x + ARCH.w, ARCH.h, ARCH.z, 2.0, GOLD, 2, [0, -.3, -.5]], [ARCH.x, ARCH.h + .7, ARCH.z, 2.2, RED, 3, [0, .3, 0]],
  [TICKET.x, TICKET.h + .2, TICKET.z, 1.3, WARM, 0, [0, .3, 0]],
  [CAROUSEL.x, CAROUSEL.h - .3, CAROUSEL.z, 3.0, GOLD, 1], [CAROUSEL.x, 1.2, CAROUSEL.z, 1.4, PINK, 2],
  [WHEEL.x, WHEEL.r + 1.6, WHEEL.z, 3.4, BLUE, 3, [0, -.3, 0]], [WHEEL.x, 2.4, WHEEL.z + WHEEL.r, 1.6, WHITE, 0],
  [FUNHOUSE.x, FUNHOUSE.h + .3, FUNHOUSE.z + FUNHOUSE.d + .2, 2.2, GREEN, 2, [0, -.3, -.3]], [FUNHOUSE.x, FUNHOUSE.h - .45, FUNHOUSE.z, 2.2, PINK, 1, [0, -.4, 0]],
  [GEN.x, GEN.h + .2, GEN.z, 1.0, WARM, 2, [0, .3, 0]], [EXIT.x, EXIT.h + .1, EXIT.z, 1.8, GREEN, 3, [0, -.2, .55]],
  ...HANG.map((w, i) => [O.x, 3.6, Z(w), 1.4, [GOLD, WARM, PINK, RED][i], 2, [0, -.25, 0]]),
  ...TOPS.map(t => [t.x, 5, t.z, 3.2, GOLD, 1, [0, -.3, 0]]),
  ...BOOTHS.map((b, i) => [b.x, 2.4, b.z, 1.1, [WARM, PINK, GOLD, GREEN, RED, BLUE][i % 6], 2, [0, -.35, 0]]),
];

// Poles that carry the string lights down the midway, each side
export const POLES = []; for (let w = 46; w >= -30; w -= 7.5) { POLES.push({ x: X(-5.2), z: Z(w), h: 4.4 }); POLES.push({ x: X(5.2), z: Z(w), h: 4.4 }); }
export const FLAG = { x: X(-10.6), z: Z(48.5), h: 7 };                                // the tall flag pole by the entrance
export const BOARD = { x: X(3.1), z: Z(46.4), turn: -.18, y: 1.5, size: 1.7 };        // the notice board with the map, right of the path as you come in
// The strings of bulbs between the tops of the poles, as [from, to]
export const STRINGS = []; for (let i = 2; i < POLES.length; i += 2) { STRINGS.push([POLES[i - 2], POLES[i]]); STRINGS.push([POLES[i - 1], POLES[i + 1] || POLES[i - 1]]); }

// Doors between here and the rest of the game, like those of Level 2 and Level 3. to: where you come out. inside: this side is in the carnival
export const GATE = 2.3; // how high the two doors to the lobby are
export const DOORS = {
  // you come in through the portal room (portals.js), once you have finished Level 3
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

// Things that stand about at the edges. c: a crate (s is half its size), b: a barrel, h: a bale of hay. turn: which way it lies
export const PROPS = [
  ['c', -30, 20, .3], ['b', 30, 18], ['h', -32, -6, 1.1], ['c', 31, -10, .8], ['c', 31.9, -9.3, 2.1, .45], ['h', -20, 30, .5], ['b', 22, 28], ['c', -31, -20, 1.3], ['c', -30.3, -20.9, .2, .45], ['h', 28.6, -23, 2.4], ['b', -15.2, 32.2],
  ['c', 14, 33, .5], ['h', 34, 4, 1.7], ['b', -33, 8], ['c', -24.6, -28.4, 2], ['h', 24.6, -28.4, .8], ['b', -36, 2], ['c', 34.6, -15.4, 1.2], ['c', 34.85, -14.25, .4, .45], ['h', -13, 32, .15], ['b', 12, 31],
].map(([kind, u, w, turn = 0, s = .6]) => ({ kind, x: X(u * 1.45), z: Z(w * 1.45), turn, s }));
// The horses of the merry-go-round. up: how high it is in its gallop
export const HORSES = Array.from({ length: CAROUSEL.horses }, (_, i) => { const a = i / CAROUSEL.horses * 6.2832; return { x: CAROUSEL.x + Math.cos(a) * (CAROUSEL.r - 1.4), z: CAROUSEL.z + Math.sin(a) * (CAROUSEL.r - 1.4), turn: a + Math.PI / 2, up: i % 2 ? .35 : 0 }; });
export const STEP = .52, onRide = (x, z) => Math.hypot(x - CAROUSEL.x, z - CAROUSEL.z) < CAROUSEL.r; // the floor of the merry-go-round

// ---- everything solid, in the shapes world.js uses (boxes, posts that you can climb, planks, rods). Each one follows what carnival.js draws, so when you change one, change the other:
// whatever is only here is an invisible thing to bump into, and whatever is only there can be walked through
export const FENCE = 104; // posts in the fence
export function solids() {
  const boxes = [], posts = [], planks = [], rods = [], box = (x0, y0, z0, x1, y1, z1, sound = 'wood') => boxes.push({ x0, x1, y0, y1, z0, z1, sound }), post = (x, z, r, top) => posts.push({ x, z, r, top, climbTo: 0 }), rod = (a, b, r) => rods.push([a, b, r]), ball = (x, y, z, r) => rod([x - .01, y, z], [x + .01, y, z], r);
  // a box that belongs to something standing at o and turned by o.turn. A quarter turn is still a plain box, anything else becomes a thick plank
  const on = (o, x, y, z) => { const c = Math.cos(o.turn), s = Math.sin(o.turn); return [o.x + x * c + z * s, y, o.z - x * s + z * c]; };
  const part = (o, x0, y0, z0, x1, y1, z1, sound = 'wood') => { if (Math.abs(Math.sin(o.turn * 2)) < 1e-6) { const a = on(o, x0, y0, z0), b = on(o, x1, y1, z1); box(Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), sound); } else planks.push([on(o, (x0 + x1) / 2, y1, z0 + .03), on(o, (x0 + x1) / 2, y1, z1 - .03), x1 - x0, { t: y1 - y0, sound }]); };
  // the fence all round the lot, higher than you can climb
  for (let i = 0; i < FENCE; i++) { const a = i / FENCE * 6.2832; if (!inLane(O.x + Math.cos(a) * O.r, O.z + Math.sin(a) * O.r)) post(O.x + Math.cos(a) * (O.r + .4), O.z + Math.sin(a) * (O.r + .4), .12, 2.4); }
  // the entrance arch, and the frames of the two doors to the lobby
  { const { x, z, w, h } = ARCH; for (const s of [-1, 1]) box(x + s * w - .22, 0, z - .22, x + s * w + .22, h, z + .22, 'metal'); box(x - w - .3, h, z - .3, x + w + .3, h + .6, z + .3, 'metal'); }
  for (const d of [DOORS.home, DOORS.exit]) { for (const s of [-1, 1]) post(d.x + s * (d.half + .15), d.z, .13, GATE + .2); box(d.x - d.half, GATE, d.z - .1, d.x + d.half, GATE + .2, d.z + .1); }
  planks.push([[PARKED.x, .98, PARKED.z + 2.4], [PARKED.x, .98, PARKED.z - 2.35], 1.8, { t: .72, sound: 'metal' }]); // the parked truck
  // the ticket booth: a small hut you can duck into
  { const { x, z, w, d, h } = TICKET, t = .12; box(x - w - t, 0, z - d - t, x - w, h, z + d + t); box(x + w, 0, z - d - t, x + w + t, h, z + d + t); box(x - w, 0, z - d - t, x + w, h, z - d); box(x - w, 1.5, z + d, x + w, h, z + d + t); box(x - w + .1, 1.12, z + d - .02, x + w - .1, 1.5, z + d + .05); box(x - w - .4, h, z - d - .4, x + w + .4, h + .25, z + d + .4, 'metal'); }
  { const { y, size } = BOARD, k = size / 2; part(BOARD, -k, y - k, -.07, k, y + k, .01); for (const s of [-1, 1]) part(BOARD, s * (k - .1) - .05, 0, -.13, s * (k - .1) + .05, y + k, -.05); }
  // the funhouse: a big box with one door in the south face. Safe inside
  { const { x, z, w, d, h, door } = FUNHOUSE, t = .2, f = z + d + t; box(x - w - t, 0, z - d - t, x - w, h, f); box(x + w, 0, z - d - t, x + w + t, h, f); box(x - w, 0, z - d - t, x + w, h, z - d); box(x - w, 0, z + d, x - door, h, f); box(x + door, 0, z + d, x + w, h, f); box(x - door, 2.6, z + d, x + door, h, f); box(x - w - t, h, z - d - t, x + w + t, h + .28, f, 'metal');
    // the clown's face round its door: lips, teeth, eyes, nose and hair
    for (const s of [-1, 1]) { box(Math.min(x + s * door, x + s * (door + .34)), 0, f, Math.max(x + s * door, x + s * (door + .34)), 2.72, f + .14); ball(x + s * 1.35, 3.7, f + .1, .5); for (let i = 0; i < 4; i++) ball(x + s * (w * .5 + i * .34), h + .12 + .26 * (i % 2), f - .22 - i * .12, .42 - i * .05); }
    { const R = door + .34, at = i => [x + Math.cos(i / 6 * Math.PI) * R, 2.6 + Math.sin(i / 6 * Math.PI) * R, f + .06]; for (let i = 0; i < 6; i++) rod(at(i), at(i + 1), .2); } ball(x, 3.02, f + .35, .42); box(x - door + .11, 2, f + .04, x + door - .11, 2.45, f + .16);
    // inside it: two benches and the jack-in-the-box
    for (const e of [-1, 1]) { const u = x + e * (w - .45); box(u - .3, .38, z - 2, u + .3, .46, z + 2); for (const o of [-1.7, 1.7]) box(u - .24, 0, z + o - .06, u + .24, .38, z + o + .06); } { const u = x + 4.6, o = z - 3.2; box(u - .63, 0, o - .63, u + .63, 1.12, o + .63); rod([u, 1.1, o], [u, 1.8, o], .22); ball(u, 2.1, o, .36); rod([u, 2.4, o], [u, 2.8, o], .12); } }
  // the generator shed with its chimney, and the staff trailer with its step and hitch
  { const { x, z, w, d, h } = GEN; box(x - w, 0, z - d, x + w, h, z + d, 'metal'); box(x - w - .1, h, z - d - .1, x + w + .1, h + .12, z + d + .1, 'metal'); rod([x + w - .3, h, z], [x + w - .3, h + 1.1, z], .12); }
  { const { w, l, h } = TRAILER; part(TRAILER, -w, .18, -l, w, h + .06, l, 'metal'); part(TRAILER, -.45, .02, l + .02, .45, .2, l + .4); part(TRAILER, -.07, .2, -l - 1, .07, .3, -l, 'metal'); for (const q of [-1, 0, 1]) { const p = on(TRAILER, 0, 0, q * 1.9); post(p[0], p[2], w - .1, h); } /* these stand inside it, so that the Barker cannot see through it */ }
  // the merry-go-round: a round floor, a thick middle post, thin poles, the horses, and a roof of slanted boards
  { const { x, z, r, h } = CAROUSEL; post(x, z, r, STEP); post(x, z, .47, 1.2); post(x, z, .42, 2.8); post(x, z, .34, h + .4); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; post(x + Math.cos(a) * (r - .3), z + Math.sin(a) * (r - .3), .06, h - .4); }
    for (const o of HORSES) { const u = o.up; post(o.x, o.z, .05, h - .5); part(o, -.6, u + .5, -.19, .5, u + 1.62, .19); part(o, .3, u + 1.5, -.14, .98, u + 2.2, .14); }
    for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * 6.2832, R = (r + .3) * Math.cos(Math.PI / 20), at = k => [x + Math.cos(a) * R * k, h + 1.4 - 1.7 * k, z + Math.sin(a) * R * k]; planks.push([at(.45), at(1), 2 * (r + .3) * Math.sin(Math.PI / 20), { t: .06 }], [at(.04), at(.45), (r + .3) * Math.sin(Math.PI / 20), { t: .06 }]); } }
  // the Ferris wheel: four legs and two braces up to the hub, two rims, the spokes, and the cars
  { const { x, z, r, cars } = WHEEL, c = r + 2.2, rim = (i, f) => { const a = i / cars * 6.2832; return [x + Math.cos(a) * r, c + Math.sin(a) * r, z + f]; }; for (const f of [-1, 1]) { for (const s of [-1, 1]) rod([x + s * r * .6, 0, z + f * 2.4], [x, c, z + f * .35], .19); rod([x - r * .34, c * .52, z + f * 1.45], [x + r * .34, c * .52, z + f * 1.45], .08); } rod([x, c, z - .3], [x, c, z + .3], .5);
    for (let i = 0; i < cars; i++) { for (const f of [-.6, .6]) { rod(rim(i, f), rim(i + 1, f), .085); rod([x, c, z + f * .4], rim(i, f), .05); } const [u, v] = rim(i, 0), o = { x: u, z, turn: 0 }, e = v - 1.45, bit = (x0, y0, z0, x1, y1, z1) => { const m = (x0 + x1) / 2; planks.push([[o.x + m, y1, z + z0 + .03], [o.x + m, y1, z + z1 - .03], x1 - x0, { t: y1 - y0, sound: 'metal' }]); }; bit(-.5, e, -.55, .5, e + .12, .55); bit(-.5, e, -.55, .5, v - .4, -.45); bit(-.5, e, -.55, -.4, v - .75, .55); bit(.4, e, -.55, .5, v - .75, .55); } }
  // the booths: three walls, a counter, a shelf, a board over the front, and an awning
  for (const b of BOOTHS) { const { R, H, top, eave } = STALL, E = R + eave; part(b, -R, 0, -R, R, H, -R + .16); part(b, -R, 0, -R, -R + .16, H, R); part(b, R - .16, 0, -R, R, H, R); part(b, -R, 2.3, R - .22, R, H, R); /* the opening is higher than you are, also over the counter, or whoever jumps in cannot get out */ part(b, -R + .08, 0, R - .45, R - .08, 1, R - .05); part(b, -R + .16, 1.42, -R, R - .16, 1.54, -R + .62);
    for (const [u, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const at = (k, y) => on(b, u * E * k, y, w * E * k); planks.push([at(1, H), at(.5, (H + top) / 2 - .12), 1.5 * E, { t: .06 }], [at(.5, (H + top) / 2 - .12), at(.05, top), .6 * E, { t: .06 }]); } planks.push([on(b, 0, H, E), on(b, 0, H - .35, E + .8), 2 * E, { t: .05 }]); }
  // the big tops: walls with two doorways, the king pole, four quarter poles, the ring, the benches and the cloth above
  for (const o of TOPS) { const { x, z, r, h, top, door } = o, s = r * Math.tan(Math.PI / 8), c = .09; for (const e of [-1, 1]) { box(x - s, 0, z + e * r - c, x + s, h, z + e * r + c); for (const q of [-1, 1]) box(x + e * r - c, 0, Math.min(z + q * door, z + q * s), x + e * r + c, h, Math.max(z + q * door, z + q * s)); box(x + e * r - c, 2.6, z - door, x + e * r + c, h, z + door);
      for (const q of [-1, 1]) for (let i = 1; i < 14; i++) post(x + e * lerp(r, s, i / 14), z + q * lerp(s, r, i / 14), .27, h); }
    post(x, z, .16, top); for (const a of [-1, 1]) for (const b of [-1, 1]) post(x + a * 3.7, z + b * 3.7, .08, 5); for (const e of [-1, 1]) for (const k of [0, 1]) box(x - 2.6, 0, Math.min(z + e * (5.7 + k * .9), z + e * (6.6 + k * .9)), x + 2.6, .45 + k * .45, Math.max(z + e * (5.7 + k * .9), z + e * (6.6 + k * .9)));
    for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 6.2832, R = r + .5, at = k => [x + Math.cos(a) * R * k, roofAt(o, k), z + Math.sin(a) * R * k]; for (const [p, q] of [[1, .66], [.66, .33], [.33, .04]]) planks.push([at(p), at(q), 2 * R * p * Math.tan(Math.PI / 16), { t: .06 }]); } }
  for (const o of SIDES) { post(o.x, o.z, o.r, o.h); post(o.x, o.z, o.r * .5, (o.h + o.top) / 2 - .2); post(o.x, o.z, .12, o.top); }
  // the exit gate's posts. Its bars are in carnival.js, because they move
  { const { x, z, w, h } = EXIT; for (const s of [-1, 1]) box(x + s * w - .22, 0, z - .22, x + s * w + .22, h, z + .22, 'metal'); box(x - w - .3, h, z - .3, x + w + .3, h + .5, z + .3, 'metal'); }
  // the switches, the poles along the midway, the lamps on poles of their own, and the flag pole
  for (const s of SWITCHES) box(s.x - .22, s.foot ? 0 : s.y - .62, s.z - .16, s.x + .22, s.y + .1, s.z + .16, 'metal'); for (const p of POLES) post(p.x, p.z, .08, p.h); for (const [x, y, z, , , , arm] of LAMPS) if (!arm && Math.hypot(x - CAROUSEL.x, z - CAROUSEL.z) > 1) post(x, z, .05, y); post(FLAG.x, FLAG.z, .12, FLAG.h);
  // crates, barrels and hay
  for (const p of PROPS) if (p.kind === 'c') part(p, -p.s, 0, -p.s, p.s, p.s * 2, p.s); else if (p.kind === 'b') post(p.x, p.z, .42, 1.3); else part(p, -.75, 0, -.5, .75, .9, .5);
  return { boxes, posts, planks, rods };
}

// For the Barker's own map (hunter.js): what else he has to walk around, as round spots
export const BLOCKS = [
  ...HORSES.map(h => ({ x: h.x, z: h.z, r: .5 })), ...[-1, 1].flatMap(s => [...[-1, 1].map(f => ({ x: WHEEL.x + s * (WHEEL.r * .6 - .4), z: WHEEL.z + f * 2.3, r: .6 })), { x: WHEEL.x + s * 3.55, z: WHEEL.z, r: .9 }]), { x: GEN.x, z: GEN.z, r: 1.6 },
  { x: TICKET.x, z: TICKET.z, r: 1.6 }, ...[-1.7, 0, 1.7].map(k => ({ x: PARKED.x, z: PARKED.z + k, r: 1.1 })), { x: BOARD.x, z: BOARD.z, r: .9 }, ...PROPS.map(p => ({ x: p.x, z: p.z, r: p.kind === 'h' ? .8 : .7 })),
  ...BOOTHS.map(b => ({ x: b.x, z: b.z, r: 2.2 })), ...SIDES.map(o => ({ x: o.x, z: o.z, r: o.r + .3 })), ...TOPS.flatMap(o => [-1, 1].map(e => ({ x: o.x, z: o.z + e * 6.6, r: 1.2 }))),
];

// Where the Barker walks his rounds, up and down the midway and around the rides
export const ROUNDS = [
  [0, 46], [-5, 38], [5, 36], [-6, 24], [6, 22], [0, 14], [-16, 6], [14, 4], [-26, 15], [0, 0], [37, .5], [22, -2],
  [-20, 28], [-29, 26], [-42, 28], [-6, -16], [6, -16], [0, -23], [-12, -35], [12, -34], [25, -32], [38, -34], [12, -48], [-26, -28], [22, -16], [20, 26], [-18, 38], [-38, -4],
].map(([u, w]) => ({ x: X(u), z: Z(w), y: 0 }));

// Where his eyes shine from the dark between the stalls
export const EYES = [[-16, 1.5, 21], [17, 1.4, 21], [0, 1.5, -14], [-16, 1.4, -14], [16, 1.5, -20], [-36, 1.4, -14], [44, 1.5, -18], [-20, 1.5, 40]].map(([u, y, w]) => [X(u), y, Z(w)]);
