// Everything you hear outside the computer's own beeps: the background noise of each area, and the sounds of moving.
// It is all real recordings from sounds/, loaded while you look around. sound.update() watches the game and plays what fits.
import { F, DOOR, inFacility } from './facility-plan.js';
import { inSector, ROOMS, STEAM } from './sector-plan.js';
import { ground, offPath, riverZ, byRiver, WATER as RIVER } from './world.js';
import { loudness } from './os.js';
import { XMAS } from './xmas-plan.js';
import { NYE, snowy } from './newyear-plan.js';
import { inHollow, height, offWay, inCabin } from './hollow-plan.js';
import { inPines, inRanger, inCamp, offRoad, offPath as offTrail, height as pinesHeight, WIDE, GAS, STOP, CAMP } from './pines-plan.js';
import { inCarnival } from './carnival-plan.js';
import { inDesert, height as desertHeight } from './desert-plan.js';
import { inFalls, height as fallsHeight, shore, snow as snowAt, inCave as inFallCave, inHut as inLogCabin, FALL } from './falls-plan.js';
import { inSea, height as seaHeight, inHold } from './sea-plan.js';
import { inWaste, height as wasteHeight, indoors as inRuin } from './waste-plan.js';
import { inMoon, inHab, height as moonHeight } from './moon-plan.js';
import { inFrost, inCabin as inHut, onIce, height as frostHeight } from './frost-plan.js';
import { inPortals } from './portals-plan.js';
import { ARENAS, inArenas, arenaAt } from './arena-plan.js';
import { inHub } from './hub-plan.js';
import { inDream, dreamSurface } from './dream-plan.js';

const SR = 32000, TAU = Math.PI * 2, { sin, cos, exp, random, min, max, hypot, floor } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), smooth = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, R = (a, b) => a + (b - a) * random(), pick = a => a[floor(random() * a.length)];

const noise = () => random() * 2 - 1;

// Recordings in sounds/: how many versions of each there are. sounds/CREDITS.md says who recorded them.
const CLIPS = {
  tile: 4, rug: 3, wood: 4, metal: 3, wall: 3, grass: 5, dirt: 4, bark: 4, rock: 4, land: 3, jump: 1, splash: 3, paddle: 4,
  drip: 3, glug: 2, clank: 3, tick: 2, reel: 2, coin: 1, chime: 1, hello: 3, giggle: 3, sigh: 2,
  trill: 2, tweet: 3, whistle: 2, chirrup: 2, owl: 2, frog: 2, hoot: 3, rustle: 2,
  horn: 1, buzz: 1, boing: 2, toot: 3, trombone: 1, laser: 2, rimshot: 1, siren: 1, // the soundboard
  shot: 2, reload: 1, void: 1, bonk: 2, beam: 1, thunder: 1, ice: 1, shatter: 1, poof: 2, quake: 1, crack: 1, boom: 1, pop: 2, tear: 2, call: 1, // abilities, and the whistle for Jordan (bird.js)
  snow: 4, ...(XMAS && { sleigh: 2 }),
};
// Loops: how many seconds until they come round.
const LOOPS = { stream: 14, rush: 10, room: 14, cooler: 10, fan: 10, wind: 20, bugs: 24, steam: 1.7, gloom: 30, howl: 27, heart: 4.6196, hunt: 24, truck: 6, jet: 6 };
// Sector B and its monster: these load last, as nobody starts there.
const DARK = { slide: 2, grind: 1, unlock: 1, thunk: 2, zap: 3, jingle: 3, groan: 3, creak: 4, bang: 3, scurry: 3, whisper: 3, monster_step: 3, monster_breath: 3, monster_growl: 3, monster_sniff: 2, monster_roar: 2, monster_catch: 2, monster_scrape: 3, wail: 2, crackle: 3 };
const PACK = 2; // raise this when a file in sounds/ changes, so browsers fetch the new one

// Things in the lobby that make a noise of their own: [loop, where, loudness]
const MACHINES = [['cooler', [-8.2, .9, 25.4], .3], ['fan', [-.72, .8, 35.4], .13]], CLOCK = [.8, 2.46, 35.9], TAPE = [-3.5, 1.2, 35.4], WATER = [5.6, 1.2, 35.6];
const DOORWAY = [(DOOR.x0 + DOOR.x1) / 2, 1.3, F.z0], LOUD = { tile: .5, rug: .55, wood: .5, metal: .4, wall: .5, grass: .42, dirt: .5, bark: .5, rock: .45, snow: .5 };

// What is at this spot: tells a hand on tile from one on grass.
export function surface(p, world) {
  if (inDream(p.x, p.z)) { const s = dreamSurface(p); if (s) return s; }
  if (inHollow(p.x, p.z)) { if (p.y < height(p.x, p.z) + .1) return inCabin(p.x, p.z) ? 'wood' : offWay(p.x, p.z) < .8 ? 'dirt' : 'grass'; for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'wood'; const q = world.shapes.near(p, .16); if (q) return q.rod ? 'bark' : 'wood'; return world.near.posts.at(p.x, p.z).some(c => c.top < 50 && !c.wood && hypot(p.x - c.x, p.z - c.z) < c.r + .13) ? 'rock' : 'bark'; }
  if (inPines(p.x, p.z)) {
    if (p.y < pinesHeight(p.x, p.z) + .1) return inRanger(p.x, p.z) ? 'wood' : offRoad(p.x, p.z) < WIDE || Math.abs(p.x - GAS.x) < 8 && Math.abs(p.z - GAS.z) < 7.6 || p.x < STOP.x - 1.6 && Math.abs(p.z - STOP.z + 2) < 7 ? 'rock' : offTrail(p.x, p.z) < 1 || inCamp(p.x, p.z) ? 'dirt' : 'grass';
    for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'wood'; const q = world.shapes.near(p, .16); if (q) return q.rod ? 'bark' : 'wood'; return world.near.posts.at(p.x, p.z).some(c => c.top < 50 && hypot(p.x - c.x, p.z - c.z) < c.r + .13) ? 'rock' : 'bark';
  }
  if (inPortals(p.x, p.z)) { if (p.y < .1) return 'tile'; const q = world.shapes.near(p, .16); return q ? q.sound || 'wood' : 'wall'; }
  if (inArenas(p.x, p.z)) { for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'wood'; const q = world.shapes.near(p, .16); if (q) return q.sound || 'bark'; if (p.y > .16 && world.near.posts.at(p.x, p.z).some(c => hypot(p.x - c.x, p.z - c.z) < c.r + .13)) return arenaAt(p.x, p.z) === 1 ? 'bark' : 'metal'; return ARENAS[arenaAt(p.x, p.z)]?.floorSound ?? (inHub(p.x, p.z) ? 'tile' : 'wood'); }
  if (inCarnival(p.x, p.z)) { if (p.y < .1) return 'rock'; for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'wood'; return 'rock'; }
  if (inDesert(p.x, p.z) || inWaste(p.x, p.z)) { if (p.y < (inWaste(p.x, p.z) ? wasteHeight : desertHeight)(p.x, p.z) + .1) return 'dirt'; for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'wood'; const q = world.shapes.near(p, .16); return q ? q.sound || 'wood' : 'rock'; }
  if (inFalls(p.x, p.z)) { if (p.y < fallsHeight(p.x, p.z) + .1) return inFallCave(p.x, p.z) ? 'rock' : snowAt(p.x, p.z) > .5 ? 'snow' : shore(p.x, p.z) < 1.2 ? 'dirt' : 'grass'; for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .2) return b.sound || 'wood'; const q = world.shapes.near(p, .16); if (q) return q.sound || (q.rod ? 'bark' : 'wood'); return world.near.posts.at(p.x, p.z).some(c => c.top < 50 && hypot(p.x - c.x, p.z - c.z) < c.r + .13) ? 'rock' : 'bark'; }
  if (inSea(p.x, p.z)) { if (p.y < seaHeight(p.x, p.z) + .1) return 'dirt'; for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .2) return b.sound || 'wood'; return world.shapes.near(p, .16) ? 'wood' : 'rock'; }
  if (inMoon(p.x, p.z)) { if (inHab(p.x, p.z) && p.y < .1) return 'metal'; if (p.y < moonHeight(p.x, p.z) + .1) return 'dirt'; for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'metal'; const q = world.shapes.near(p, .16); return q ? q.sound || 'metal' : 'rock'; }
  if (inFrost(p.x, p.z)) { if (p.y < frostHeight(p.x, p.z) + .1) return inHut(p.x, p.z) ? 'wood' : onIce(p.x, p.z) ? 'rock' : 'snow'; for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'wood'; const q = world.shapes.near(p, .16); if (q) return q.sound || 'wood'; return world.near.posts.at(p.x, p.z).some(c => c.top < 50 && hypot(p.x - c.x, p.z - c.z) < c.r + .13) ? 'rock' : 'bark'; }
  if (inSector(p.x, p.z)) { for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .14) return b.sound || 'metal'; if (world.shapes.near(p, .16)) return 'metal'; if (p.y > .1) return 'metal'; return p.z < 31.4 && p.x < ROOMS.office.x0 && p.x > ROOMS.boiler.x1 ? 'tile' : 'rock'; }
  const s = p.y > ground(p.x, p.z) + .08 && world.shapes.near(p, .16); if (s) return s.rod ? 'bark' : 'wood';
  if (!inFacility(p.x, p.z, .1)) for (const b of world.near.boxes.at(p.x, p.z)) if (hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)) < .15) return b.sound || 'wood';
  for (const c of world.near.posts.at(p.x, p.z)) if (hypot(p.x - c.x, p.z - c.z) < c.r + .13 && p.y < c.top + .12 && (p.y > ground(p.x, p.z) + .1 || p.y > c.top - .1)) return inFacility(p.x, p.z) ? 'wall' : c.wood || c.top >= 1e3 ? 'bark' : 'rock';
  if (inFacility(p.x, p.z, .1)) {
    if (p.y < .09) return Math.abs(p.x - .8) < 2.45 && Math.abs(p.z - 29.45) < 1.85 ? 'rug' : 'tile';
    let best = 'wood', d = .15; for (const b of world.near.boxes.at(p.x, p.z)) { const q = hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)); if (q < d) { d = q; best = b.pc ? 'metal' : b.sound || 'wood'; } } return best;
  }
  if (XMAS && !(byRiver(p.x, p.z) && p.y < RIVER + .12)) return 'snow';
  if (NYE && !byRiver(p.x, p.z) && snowy(p.x, p.z)) return 'snow';
  return offPath(p.x, p.z) < 1 || byRiver(p.x, p.z) && p.y < RIVER + .12 ? 'dirt' : 'grass';
}
// How much of each area is heard here, blending through the open door. `clear` is 1 outdoors and falls the deeper you are inside.
export function areaMix(p) {
  if (inDream(p.x, p.z)) return { lobby: 0, jungle: 0, clear: 1, sector: p.x > 200 ? .8 : 0, dream: 1 }; // dream.js makes its own sound
  if (inHollow(p.x, p.z)) return { lobby: 0, jungle: 0, clear: .75, sector: .7, hollow: 1 }; // Level 2: the wind and the low hum of Sector B, without its pipes
  if (inPines(p.x, p.z)) return { lobby: 0, jungle: 0, clear: .9, sector: .8, pines: 1 }; // Level 3
  if (inPortals(p.x, p.z)) return { lobby: .35, jungle: 0, clear: 0, sector: 0 };
  if (inArenas(p.x, p.z)) { const i = arenaAt(p.x, p.z); return i < 0 ? { lobby: .3, jungle: 0, clear: 0, sector: 0 } : { lobby: 0, jungle: 0, clear: i === 2 ? .15 : .75, sector: i === 2 ? .55 : .7, ...(i === 1 ? { hollow: 1 } : {}) }; }
  if (inCarnival(p.x, p.z)) return { lobby: 0, jungle: 0, clear: .4, sector: .85, carnival: 1 }; // Level 4: the Barker and a low hum, routed through the sector bus
  if (inDesert(p.x, p.z)) return { lobby: 0, jungle: 0, clear: 1, sector: .6, desert: 1 }; // the desert: only warm wind
  if (inFalls(p.x, p.z)) return { lobby: 0, jungle: 1, clear: inFallCave(p.x, p.z) ? .45 : inLogCabin(p.x, p.z) ? .3 : 1, sector: 0, falls: 1 }; // down river: the same wind and birds as in the jungle, and the waterfall
  if (inWaste(p.x, p.z)) return { lobby: 0, jungle: 0, clear: inRuin(p) ? .45 : 1, sector: .6, desert: 1 }; // the wasteland: the same wind, quieter in the plane and the houses
  if (inSea(p.x, p.z)) return { lobby: 0, jungle: 0, clear: 0, sector: inHold(p.x, p.z) ? .45 : .6, sea: 1 }; // the ocean floor: a low hum, bubbles, and whales far away
  if (inMoon(p.x, p.z)) return { lobby: 0, jungle: 0, clear: inHab(p.x, p.z) ? .2 : .55, sector: .85, moon: 1 }; // Level 6: hardly a sound, only the hum
  if (inFrost(p.x, p.z)) return { lobby: 0, jungle: 0, clear: inHut(p.x, p.z) ? .3 : .9, sector: .8, frost: 1 }; // Level 5: the wind over the pass
  if (inSector(p.x, p.z)) return { lobby: .3 * (1 - smooth(-9.3 - p.x, 0, 5)), jungle: 0, clear: 0, sector: .4 + .6 * smooth(-9.3 - p.x, 0, 3) };
  const inside = inFacility(p.x, p.z) && p.z > F.z0, d = hypot(max(0, DOOR.x0 - p.x, p.x - DOOR.x1), p.z - F.z0);
  return inside ? { lobby: .55 + .45 * smooth(d, 0, 3), jungle: .1 + .62 * (1 - smooth(d, 0, 8)), clear: 1 - smooth(d, -1, 7), sector: 0 } : { lobby: .55 * (1 - smooth(d, 0, 6)), jungle: .72 + .28 * smooth(d, 0, 4), clear: 1, sector: 0 };
}

export function createSound({ me, world, water }) {
  const bank = {}, S = { area: 'lobby', mix: null, log: [], count: 0, fear: 0, missing: [] }; let ac = null, N = null, dead = false, heard = null;
  // The files load a few at a time, the ones you hear first in front. A sound whose file is missing or late is simply not played.
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext, files = [...Object.entries(CLIPS), ...Object.keys(LOOPS).map(k => [k, 1]), ...Object.entries(DARK)].flatMap(([k, n]) => Array.from({ length: n }, (_, i) => [k, i + 1])); let left = files.length;
  async function load(decoder) {
    for (let f; f = files.shift(); left--) try {
      const r = await fetch(new URL(`sounds/${f[0]}${f[1]}.mp3?v=${PACK}`, import.meta.url)); if (!r.ok) throw new Error(r.status); const data = await r.arrayBuffer();
      (bank[f[0]] ??= []).push(await new Promise((ok, no) => decoder.decodeAudioData(data, ok, no)));
    } catch (err) { S.missing.push(f.join('')); console.warn('No sound for', f.join(''), err); }
  }
  if (Offline) { const decoder = new Offline(1, 1, SR); for (let i = 0; i < 6; i++) load(decoder); } else dead = true;

  function gain(v, to) { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  function place(pos, to, ref = 1.2, far = 1.3) { const p = ac.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = far; move(p, pos); p.connect(to); return p; }
  const move = (p, [x, y, z]) => { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); };
  const ease = (param, v, t = .25) => param.setTargetAtTime(v, ac.currentTime, t);
  // Browsers only allow sound after a click, a key or a tap.
  function start() {
    if (dead) return; try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); const limit = ac.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 5; limit.connect(ac.destination);
        const master = gain(0, limit), sfx = gain(1, master), lobby = gain(0, master), muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 900; muffle.connect(master);
        const jungle = gain(0, muffle), echo = ac.createConvolver(), n = floor(ac.sampleRate * .9), ir = ac.createBuffer(2, n, ac.sampleRate); // the lobby's short, warm echo
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (noise() - l) * (.55 - .4 * t); d[i] = l * exp(-t * 6.5); } } echo.buffer = ir; const wet = gain(0, echo); echo.connect(master); sfx.connect(wet); lobby.connect(wet); const sector = gain(0, master), send = gain(.5); { const hall = ac.createConvolver(), m = floor(ac.sampleRate * 2.4), big = ac.createBuffer(2, m, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = big.getChannelData(c); let l = 0; for (let i = 0; i < m; i++) { const t = i / m; l += (noise() - l) * (.4 - .32 * t); d[i] = l * exp(-t * 5); } } hall.buffer = big; sector.connect(send); send.connect(hall); hall.connect(master); } /* the factory's long, hollow echo */ N = { master, sfx, lobby, jungle, sector, muffle, wet, out: limit, beds: {} };
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
    } catch { dead = true; ac = null; }
  }
  for (const e of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) addEventListener(e, start, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });

  function bed(key, name, vol, to) { if (N.beds[key] || !bank[name]) return N.beds[key]; const s = ac.createBufferSource(), g = gain(vol, to); s.buffer = bank[name][0]; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + LOOPS[name]; s.connect(g); s.start(0, random() * LOOPS[name]); g.source = s; return N.beds[key] = g; }
  // play('wood', { at: [x, y, z], vol, rate, to: 'sfx' | 'lobby' | 'jungle', ref }). Without `at` it comes from you.
  function play(name, { at, vol = 1, rate = 1, to = 'sfx', ref } = {}) {
    if (!N || ac.state !== 'running' || !me.sound || !bank[name] || vol < .004 || S.live > 28) return; const s = ac.createBufferSource(), g = gain(vol), out = N[to]; s.buffer = pick(bank[name]); s.playbackRate.value = rate * R(.94, 1.06); s.connect(g); const p = at ? place(at, out, ref) : null; g.connect(p ?? out); S.live = (S.live || 0) + 1; s.onended = () => { S.live--; g.disconnect(); p?.disconnect(); }; s.start();
    S.count++; S.log.push([name, +vol.toFixed(2), to]); if (S.log.length > 60) S.log.shift();
  }
  // A hand, or a whole monkey, touching something. force is about 0 to 1.
  const touch = (p, force, vol = 1, rate = 1) => { const k = surface(p, world); play(k, { at: [p.x, p.y, p.z], vol: LOUD[k] * (.25 + .75 * clamp(force, 0, 1)) * vol, rate: (1.08 - .16 * force) * rate }); };
  const land = (p, speed) => { const k = clamp((speed - 1) / 7, 0, 1); play('land', { at: [p.x, p.y, p.z], vol: .2 + .6 * k, rate: 1.1 - .2 * k }); touch(p, .5 + k * .5); };

  // ---- now and then: [area, seconds between, what happens]
  const around = (a, b, lo, hi, P, south = 19) => { const t = R(0, TAU), d = R(a, b); return [P.x + sin(t) * d, R(lo, hi), min(P.z + cos(t) * d, south)]; }; // jungle animals never sit in the building
  const far = P => { const t = R(0, TAU), d = R(6, 14); return [P.x + sin(t) * d, R(.3, 4), P.z + cos(t) * d]; }; // somewhere in the dark
  const calm = () => 1 - .75 * clamp(S.fear || 0, 0, 1); // far-off bangs step back while the monster is near
  const EVENTS = [
    ['jungle', 1.5, 5, P => play(pick(['trill', 'tweet', 'tweet', 'whistle', 'chirrup']), { at: around(7, 20, 4, 8, P), vol: R(.1, .24), rate: R(.85, 1.12), to: 'jungle', ref: 5 })],
    ['hollow', 14, 34, P => play('owl', { at: around(10, 20, 4, 7, P), vol: .3 * calm(), rate: .85, to: 'sector', ref: 5 })], ['hollow', 6, 16, P => play('creak', { at: around(5, 13, 2, 5, P), vol: .3 * calm(), rate: .75, to: 'sector', ref: 4 })], ['hollow', 5, 13, P => play('rustle', { at: around(5, 12, 0, 1, P), vol: .4 * calm(), to: 'sector', ref: 3 })], ['hollow', 30, 70, P => play('whisper', { at: around(4, 9, 1, 2, P), vol: .3 * calm(), to: 'sector', ref: 3 })], ['hollow', 40, 90, P => play('groan', { at: around(14, 22, 1, 3, P), vol: .3 * calm(), to: 'sector', ref: 5 })],
    ['pines', 14, 34, P => play('owl', { at: around(14, 26, 6, 11, P), vol: .32 * calm(), rate: .8, to: 'sector', ref: 6 })], ['pines', 7, 18, P => play('creak', { at: around(6, 16, 3, 9, P), vol: .3 * calm(), rate: .62, to: 'sector', ref: 4 })], ['pines', 5, 13, P => play('rustle', { at: around(5, 13, 0, 1, P), vol: .38 * calm(), to: 'sector', ref: 3 })], ['pines', 9, 24, P => play('frog', { at: around(12, 22, 0, .4, P), vol: .14 * calm(), to: 'sector', ref: 4 })],
    ['moon', 7, 17, P => play('creak', { at: around(6, 16, 1, 5, P, 1e9), vol: .2 * calm(), rate: .4, to: 'sector', ref: 5 })], ['moon', 10, 26, P => play('tick', { at: around(3, 9, 0, 2, P, 1e9), vol: .3, rate: R(.35, .6), to: 'sector', ref: 3 })], ['moon', 24, 55, P => play('whisper', { at: around(8, 18, 1, 3, P, 1e9), vol: .3 * calm(), rate: .55, to: 'sector', ref: 6 })], // the base ticks in the cold, and somebody is on the radio
    ['desert', 8, 20, P => play('creak', { at: around(6, 16, 1, 4, P, 1e9), vol: .2 * calm(), rate: .8, to: 'sector', ref: 5 })], ['desert', 5, 13, P => play('rustle', { at: around(4, 11, 0, 1, P, 1e9), vol: .3 * calm(), rate: .9, to: 'sector', ref: 3 })], ['desert', 12, 28, P => play('whistle', { at: around(10, 20, 6, 10, P, 1e9), vol: .16 * calm(), rate: .5, to: 'sector', ref: 6 })], // old wood, dry bushes and a vulture
    ['sea', 2, 6, P => play('glug', { at: around(3, 12, 0, 3, P, 1e9), vol: .34, rate: R(.7, 1.2), to: 'sector', ref: 4 })], ['sea', 18, 42, P => play('wail', { at: around(26, 40, 6, 14, P, 1e9), vol: .3 * calm(), rate: R(.3, .42), to: 'sector', ref: 12 })], ['sea', 11, 28, P => play('creak', { at: [-216, 2, -170], vol: .4 * calm(), rate: .45, to: 'sector', ref: 6 })], // bubbles, a whale, and the old wreck
    ['frost', 9, 24, P => onIce(P.x, P.z) && play('ice', { at: around(3, 9, 0, .2, P, 1e9), vol: .3, rate: R(.35, .55), to: 'sector', ref: 4 })], ['frost', 7, 18, P => play('creak', { at: around(6, 14, 1, 4, P, 1e9), vol: .26 * calm(), rate: .55, to: 'sector', ref: 5 })], ['frost', 22, 50, P => play('wail', { at: around(26, 40, 4, 9, P, 1e9), vol: .16 * calm(), rate: .5, to: 'sector', ref: 8 })], // the ice of the lake, old wood in the cold, and something far away in the mountains
    ['carnival', 5, 14, P => play('creak', { at: around(6, 16, 2, 9, P, 1e9), vol: .34 * calm(), rate: .55, to: 'sector', ref: 5 })], ['carnival', 4, 11, P => play('rustle', { at: around(5, 13, 2, 4, P, 1e9), vol: .34 * calm(), rate: .6, to: 'sector', ref: 4 })], ['carnival', 9, 22, P => play('jingle', { at: around(8, 18, 1, 3, P, 1e9), vol: .16 * calm(), rate: .7, to: 'sector', ref: 4 })], ['carnival', 26, 60, P => play('giggle', { at: around(9, 16, 1, 2, P, 1e9), vol: .3 * calm(), rate: .52, to: 'sector', ref: 4 })], ['carnival', 20, 48, P => play('groan', { at: [319, 12, 296], vol: .4 * calm(), rate: .8, to: 'sector', ref: 8 })], // canvas and ropes in the wind, tin bunting, somebody far off, and the big wheel
    ['jungle', 25, 60, P => play('owl', { at: around(14, 24, 4, 7, P), vol: .2, to: 'jungle', ref: 5 })],
    ['jungle', 8, 20, P => play('frog', { at: around(8, 18, 0, .4, P), vol: .16, to: 'jungle', ref: 4 })], ['jungle', 28, 60, P => play('hoot', { at: around(24, 34, 4, 8, P), vol: .55, to: 'jungle', ref: 7 })], ['jungle', 6, 15, P => play('rustle', { at: around(4, 10, 2, 5, P), vol: .3, to: 'jungle', ref: 4 })],
    ['lobby', 1, 1, () => play('tick', { at: CLOCK, vol: .13, to: 'lobby' })], ['lobby', 7, 16, () => play('reel', { at: TAPE, vol: .22, to: 'lobby' })], ['lobby', 18, 40, () => play('glug', { at: WATER, vol: .4, to: 'lobby' })],
    ['lobby', 20, 45, () => play('clank', { at: [R(-8, 8), 3, 35.8], vol: .13, to: 'lobby', ref: 2 })], ['lobby', 9, 24, () => play('drip', { at: [-8.8, 2.9, R(25, 35)], vol: .16, to: 'lobby' })], ['lobby', 70, 130, () => play('chime', { at: [.8, 3.3, 29.5], vol: .11, to: 'lobby', ref: 3 })],
    ['sector', 14, 32, P => play('groan', { at: far(P), vol: .4 * calm(), to: 'sector', ref: 4 })], ['sector', 18, 45, P => play('bang', { at: far(P), vol: .3 * calm(), to: 'sector', ref: 3 })], ['sector', 9, 24, P => play('creak', { at: far(P), vol: .3 * calm(), to: 'sector', ref: 3 })], ['sector', 3, 9, P => play('drip', { at: far(P), vol: .3, to: 'sector', ref: 3 })], ['sector', 30, 70, P => play('scurry', { at: far(P), vol: .35 * calm(), to: 'sector', ref: 3 })],
    ...(XMAS ? [['jungle', 14, 34, P => play('sleigh', { at: around(12, 24, 5, 9, P), vol: .16, to: 'jungle', ref: 6 })], ['lobby', .5, 1.6, () => play('crackle', { at: [8.5, .4, 31.35], vol: .16, to: 'lobby' })]] : []),
  ].filter(q => !XMAS || !/'(frog|chirrup|hoot)'/.test(q[3]) || q[0] !== 'jungle').map(([area, a, b, go]) => ({ area, a, b, go, t: a === b ? a : R(a * .3, b * .6) }));

  // ---- watching the players
  const mine = [0, 1].map(() => ({ u: 1, x: 0, y: 0, z: 0, v: 0, grip: false, t: 0 })), body = { mode: '', vy: 0, air: 0, push: 0 }, theirs = new WeakMap();
  function self(dt, P, hands, vr) {
    const on = vr.S.on, sp = hypot(P.vel.x, P.vel.y, P.vel.z); let held = 0;
    (on ? vr.hands : hands).forEach((h, i) => {
      const m = mine[i], q = h.pos; m.t -= dt;
      if (on) { const g = !!h.touch; if (g && !m.grip && m.t <= 0) { touch(h.touch, m.v / 5); m.t = .09; } if (g) held++; m.grip = g; m.v = m.v * .4 + .6 * min(12, hypot(q.x - m.x, q.y - m.y, q.z - m.z) / dt); }
      else { if ((h.mode === 'ground' || h.mode === 'climb') && m.u < 1 && (h.u >= 1 || h.u < m.u)) touch(q, h.mode === 'climb' ? .45 : .12 + sp * .11); m.u = h.u; m.grip = false; } m.x = q.x; m.y = q.y; m.z = q.z;
    });
    body.push -= dt; const flying = on ? !held && P.mode === 'air' : P.mode === 'air';
    if (on ? !held && body.held && sp > 1.8 && body.push < 0 : P.mode === 'air' && body.mode && body.mode !== 'air' && P.vel.y > 2) { play('jump', { vol: clamp(sp / 9, .15, .6) * .5, rate: .85 + sp * .04 }); body.push = .3; }
    if (P.mode === 'ground' && body.mode === 'air' && body.air > .12 && body.vy < -1) land(P.pos, -body.vy);
    body.air = flying ? body.air + dt : 0; body.mode = P.mode; body.vy = P.vel.y; body.held = held;
    ease(N.beds.rush.gain, me.sound ? clamp((sp - 3.5) / 6, 0, 1) ** 1.4 * .3 * (P.mode === 'climb' ? 0 : flying ? 1 : .5) : 0, .08);
  }
  // Other monkeys arrive as poses, so a hand that was moving and has stopped by something solid has just touched it.
  function other(dt, m, floorAt, size = 1) { // size: the baby's small steps are slower, lighter and higher
    let o = theirs.get(m); if (!o) theirs.set(m, o = m.arms.map(a => ({ x: a.target.x, y: a.target.y, z: a.target.z, v: 0, fast: 0, t: 0 })));
    m.arms.forEach((a, i) => { const h = o[i], q = a.target, v = hypot(q.x - h.x, q.y - h.y, q.z - h.z) / dt; h.v += (min(v, 12) - h.v) * min(1, dt * 30); h.x = q.x; h.y = q.y; h.z = q.z; h.t -= dt; if (h.v > .9 * size) h.fast = max(h.fast, h.v);
      if (h.fast && h.v < .4 * size) { if (h.t <= 0 && (q.y - floorAt(q.x, q.z, q.y) < .1 * size || size === 1 && world.near.posts.at(q.x, q.z).some(c => q.y < c.top && hypot(q.x - c.x, q.z - c.z) < c.r + .12))) { touch(q, h.fast / 8, size < 1 ? .45 : .9, 2 - size); h.t = .1; } h.fast = 0; } });
  }

  if (water) water.onSplash = (kind, p, k) => { const drip = kind === 'drips'; play(drip ? 'drip' : kind, { at: [p.x, p.y, p.z], vol: drip ? .1 : kind === 'splash' ? .2 + .6 * k : .1 + .7 * k, rate: kind === 'splash' ? 1.25 - .4 * k : 1 }); };
  const moods = new WeakMap();
  function little(dt, baby, floorAt) { // he only makes a sound where he is close enough to be seen
    const B = baby.B; let o = moods.get(B); if (!o) moods.set(B, o = { mood: null, cheer: 0 }); if (!baby.monkey.root.visible) { o.mood = B.actId; return; } if (!B.hang) other(dt, baby.monkey, floorAt, .4);
    if (B.cheer !== o.cheer) { o.cheer = B.cheer; const p = baby.monkey.root.position; play('giggle', { at: [p.x, p.y + .2, p.z], vol: .24 }); } // picked up
    if (B.actId !== o.mood) { if (o.mood !== null && B.act) play([, 'hello', 'giggle', 'sigh', 'giggle'][B.act], { at: [B.pos.x, .35, B.pos.z], vol: B.act === 3 ? .12 : .22 }); o.mood = B.actId; }
  }

  // Sector B sets S.fear: 0 is calm, .5 is the monster close by, 1 is a chase. Your heart beats louder and faster with it.
  function fright(here) {
    if (here) { bed('heart', 'heart', 0, N.master); bed('hunt', 'hunt', 0, N.master); } const f = here * clamp(S.fear || 0, 0, 1), { heart, hunt } = N.beds;
    if (heart) { ease(heart.gain, .4 * smooth(f, .1, .9), .5); ease(heart.source.playbackRate, .62 + .5 * f, .8); } if (hunt) ease(hunt.gain, .32 * smooth(f, .55, 1), .7);
  }

  function update(dt, { P, hands, vr, cam, baby, wrtb, others, floorAt }) {
    const mix = S.mix = areaMix(P.pos); S.area = mix.sector ? 'sector' : mix.lobby > mix.jungle ? 'lobby' : 'jungle'; if (!N || dt <= 0 || ac.state !== 'running') return;
    try {
      const loud = me.sound ? loudness(me.volume) : 0; if (heard !== loud) { heard = loud; ease(N.master.gain, loud, .06); }
      bed('room', 'room', .2, N.lobby); bed('wind', 'wind', .2, N.jungle); if (!XMAS) bed('bugs', 'bugs', .22, N.jungle); /* no insects in the snow */ if (!N.beds.rush && !bed('rush', 'rush', 0, N.master)) return;
      for (const [k, at, vol] of MACHINES) if (!N.beds[k] && bank[k]) bed(k, k, vol, place(at, N.lobby, .9, 1.6));
      if (mix.sector && !mix.dream) { bed('gloom', 'gloom', .45, N.sector); bed('howl', 'howl', .3, N.sector); ease(N.beds.gloom?.gain ?? { setTargetAtTime() {} }, mix.desert ? 0 : mix.sea ? .3 : .45, 1); /* nothing gloomy in the desert */ ease(N.beds.howl?.gain ?? { setTargetAtTime() {} }, mix.moon ? .12 : mix.sea ? 0 : mix.desert ? .4 : mix.frost ? inHut(P.pos.x, P.pos.z) ? .35 : 1 : mix.hollow || mix.pines || mix.carnival ? .75 : .3, 1.5); /* always there; the two loops differ in length, so the mix keeps changing */ STEAM.forEach((p, i) => { if (!N.beds['steam' + i] && bank.steam) bed('steam' + i, 'steam', .1, place([p[0], .4, p[2]], N.sector, .8, 1.8)); }); } ease(N.sector.gain, mix.sector, .4); ease(N.lobby.gain, mix.lobby); ease(N.jungle.gain, mix.jungle); ease(N.muffle.frequency, water?.S.under ? 420 : 650 * 26 ** mix.clear, water?.S.under ? .05 : .25);
      { const at = mix.falls ? [FALL.x, RIVER, FALL.z] : [clamp(P.pos.x, -40, 40), RIVER, riverZ(P.pos.x)]; if (!N.beds.stream) { if (bank.stream) { N.river = place(at, N.jungle, 2.6, 1.7); bed('stream', 'stream', .5, N.river); } } else { move(N.river, at); ease(N.beds.stream?.gain ?? { setTargetAtTime() {} }, mix.falls ? 1.1 : .5, .5); } } // the river is heard from its nearest point
      ease(N.wet.gain, .32 * smooth(mix.lobby, .5, 1)); fright(mix.sector); if (S.truck > 0) bed('truck', 'truck', 0, N.master); if (N.beds.truck) { ease(N.beds.truck.gain, S.truck > 0 ? .22 + .2 * S.truck : 0, .35); ease(N.beds.truck.source.playbackRate, .7 + .75 * (S.truck || 0), .5); } // the ride to the gas station
      if (S.motor) bed('motor', 'truck', 0, N.master); if (N.beds.motor) { ease(N.beds.motor.gain, S.motor ? S.motor[0] : 0, .2); if (S.motor) ease(N.beds.motor.source.playbackRate, S.motor[1], .25); } // the nearest tractor: how loud it is and how fast it turns
      if (S.jet) bed('jet', 'jet', 0, N.master); if (N.beds.jet) { ease(N.beds.jet.gain, S.jet ? S.jet[0] : 0, .25); if (S.jet) ease(N.beds.jet.source.playbackRate, S.jet[1], .2); } // and the nearest jet
     
      // your ears: at the monkey, facing the way you look
      const L = ac.listener, e = cam.matrixWorld.elements, head = vr.S.on ? vr.S.head : P.pos, y = head.y + (vr.S.on ? 0 : .7);
      if (L.positionX) { L.positionX.value = head.x; L.positionY.value = y; L.positionZ.value = head.z; L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6]; } else { L.setPosition(head.x, y, head.z); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
      for (const q of EVENTS) { if (!(mix[q.area] >= .2) || (mix.hollow || mix.pines || mix.dream || mix.carnival || mix.frost || mix.moon || mix.desert || mix.sea) && q.area === 'sector') continue; q.t -= dt; if (q.t <= 0) { q.t = R(q.a, q.b); q.go(P.pos); } }
      self(dt, P, hands, vr); for (const o of others) if (o.monkey) other(dt, o.monkey, floorAt); if (baby) little(dt, baby, floorAt); if (wrtb) little(dt, wrtb, floorAt);
    } catch (err) { dead = true; N = null; console.warn('Sound stopped:', err); } // never let sound stop the game
  }
  return { S, update, play, touch, start, bank, get ready() { return dead || !left; }, get running() { return !!N && ac?.state === 'running'; }, get graph() { return N; }, get context() { return ac; } };
}
