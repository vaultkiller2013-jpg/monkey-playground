// Movement, climbing, camera and controls.
import * as T from 'three';
import { loadMonkey, spawnMonkey } from './rig.js';
import { buildWorld, ground, bound, between, WATER, EDGE, MID } from './world.js';
import { buildFacility, inFacility } from './facility.js';
import { VENT, inVent } from './facility-plan.js';
import { buildSector, createSector, inSector } from './sector.js';
import { buildHunter, buildGuest, dressUndertow } from './hunter.js';
import { createStaff, TITLES } from './staff.js';
import { bait, liftLink, rules, verdict } from './gate.js';
import { follow as stayNewest } from './newest.js';
import { createMods, MODS, ABILITIES, OWNED, PAGES, TAG_BUTTONS } from './mods.js';
import { buildVent } from './vent.js';
import { createBans, LENGTHS, lasting } from './bans.js';
import { createHammers, KINDS, NAMES } from './hammers.js';
import { createBanMenu } from './banmenu.js';
import { createReports, WHY, NAMED, ago } from './reports.js';
import { createRoster } from './roster.js';
import { createPunch } from './punch.js';
import { createNova } from './nova.js';
import { createSlash } from './slash.js';
import { createPowers } from './powers.js';
import { createSkills } from './skills.js';
import { createPistol } from './pistol.js';
import { createDomain } from './domain.js';
import { createStick } from './stick.js';
import { createPlush } from './plush.js';
import { ITEMS, STAFFED, TESTERS, dress, seen } from './cosmetics.js';
import { createCompanion, loadCompanions } from './companion.js';
import { createJets, JET, kmh } from './jet.js';
import { createRide, setFloor, grip, SEAT, GIRTH, TALL as OPEN, ROOFED } from './tractor.js';
import { createWallet, GIFT } from './wallet.js';
import { createLooks } from './looks.js';
import { createProps } from './props.js';
import { clock } from './clock.js';
import { createXP, UNLOCKS } from './xp.js';
import { NAMES as BEASTLY } from './skin.js';
import { createGuard } from './guard.js';
import { createRounds } from './rounds.js';
import { createShop } from './shop.js';
import { inShop } from './shop-plan.js';
import { createPresent } from './present.js';
import { createShopPage } from './shop-page.js';
import { buildComputer } from './computer.js';
import { createOS, cleanName, DEFAULT, LOUD, cleanLoud } from './os.js';
import { packItems, createNet, readPose } from './net.js';
import { createBaby } from './baby.js';
import { createLizard } from './lizard.js';
import { createWrtb, NAME as WRTB } from './wrtb.js';
import { createBird, NAME as JORDAN } from './bird.js';
import { buildKeyboard } from './keyboard.js';
import { createVR } from './vr.js';
import { createSound } from './sound.js';
import { createVoice } from './voice.js';
import { roomName } from './lobbies.js';
import { buildRadio } from './radio.js';
import { buildMirror } from './mirror.js';
import { buildDream, createDream } from './dream.js';
import { inDream, placeAt } from './dream-plan.js';
import { houseAt } from './town-plan.js';
import { buildTown, createTown } from './town.js';
import { buildPool, createPool } from './pool.js';
import { inPool } from './pool-plan.js';
import { buildHollow, createHollow } from './hollow.js';
import { inHollow, DOORS as HOLLOW_DOORS } from './hollow-plan.js';
import { buildPines, createPines } from './pines.js';
import { inPines } from './pines-plan.js';
import { buildCarnival, createCarnival } from './carnival.js';
import { inCarnival, LAND } from './carnival-plan.js';
import { buildFrost, createFrost } from './frost.js';
import { inFrost } from './frost-plan.js';
import { buildMoon, createMoon } from './moon.js';
import { inMoon } from './moon-plan.js';
import { buildDesert, createDesert } from './desert.js';
import { inDesert } from './desert-plan.js';
import { buildFalls, createFalls } from './falls.js';
import { inFalls } from './falls-plan.js';
import { buildSea, createSea } from './sea.js';
import { inSea } from './sea-plan.js';
import { buildWaste, createWaste } from './waste.js';
import { inWaste } from './waste-plan.js';
import { buildPortals, createPortals } from './portals.js';
import { inPortals, ARRIVE } from './portals-plan.js';
import { buildArena } from './arena.js';
import { HUB_IN } from './hub-plan.js';
import { buildNight } from './night-room.js';
import { createNight } from './night.js';
import { DOOR, WAIT, ARENAS, inArenas, spotName } from './arena-plan.js';
import { buildWater, swimKeys, deep } from './water.js';
import { XMAS } from './xmas-plan.js';
import { NYE } from './newyear-plan.js';
import { LITE, HEADSET } from './device.js';
import { createCull } from './cull.js';
import { restful } from './fast.js';
import { createGuide } from './guide.js';
import { createOrgan } from './organ.js';
import { buildStudio, createStudio } from './studio-room.js';
import { STUDIO_IN, STUDIO_DOOR, STUDIO_BACK, inStudio } from './studio-plan.js';
import { createFilm, REMOTE_SIZE } from './film.js';
import { createFilmPage } from './film-page.js';

const $ = i => document.getElementById(i), v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep } = T.MathUtils;
// While you are a giant in VR the camera itself is scaled, and three.js forgets that for glows, name tags and sparks, which would all look too big
for (const [k, from, to] of [['sprite', 'length( modelMatrix[ 1 ].xyz ) );', 'length( modelMatrix[ 1 ].xyz ) ) * length( viewMatrix[ 0 ].xyz );'], ['points', '( scale / - mvPosition.z )', '( scale / - mvPosition.z ) * length( viewMatrix[ 0 ].xyz )']]) T.ShaderLib[k].vertexShader = T.ShaderLib[k].vertexShader.replace(from, to);
// Shadows on a headset: four looks at the shadow picture for every dot on the screen instead of seventeen, blended so that the edges are still soft
if (LITE || HEADSET.test(navigator.userAgent)) { const a = '#if defined( SHADOWMAP_TYPE_PCF )', b = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', c = T.ShaderChunk.shadowmap_pars_fragment, i = c.indexOf(a), j = c.indexOf(b); if (i > 0 && j > i) T.ShaderChunk.shadowmap_pars_fragment = `${c.slice(0, i + a.length)}
      vec2 px = 1. / shadowMapSize, q = shadowCoord.xy * shadowMapSize - .5, f = fract( q ), o = ( floor( q ) + .5 ) * px;
      shadow = mix( mix( texture2DCompare( shadowMap, o, shadowCoord.z ), texture2DCompare( shadowMap, o + vec2( px.x, 0. ), shadowCoord.z ), f.x ), mix( texture2DCompare( shadowMap, o + vec2( 0., px.y ), shadowCoord.z ), texture2DCompare( shadowMap, o + px, shadowCoord.z ), f.x ), f.y );
    ${c.slice(j)}`; }
const canvas = $('c'), coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
if (LITE) $('ver').textContent += ', light mode'; // so that a player can tell you which one they have
const light = coarse || LITE; // phones and older headsets get lighter places
let ratio = Math.min(devicePixelRatio, coarse ? 1.5 : LITE ? 1 : 2);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = LITE || HEADSET.test(navigator.userAgent) ? T.PCFShadowMap : T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new T.Scene(); restful(scene); scene.fog = new T.Fog(XMAS ? 0x5f5c8c : 0xbfe3e2, 26, 95); const DAY = scene.fog.color.clone();
const cam = new T.PerspectiveCamera(50, 1, .05, 400);
const DAYLIGHT = XMAS ? { soft: 1.35, sun: 1.5, fill: .55 } : { soft: 1.5, sun: 3.1, fill: .9 }, SUNNY = new T.Color(0xfff0d0), MOON = new T.Color(0xc3d4ff); // at Christmas it is a bright, moonlit evening
const OUT = XMAS ? [new T.Color(0x93a8ea), new T.Color(0x8d8fb8)] : [new T.Color(0xdff3ff), new T.Color(0x6d7a48)], soft = new T.HemisphereLight(OUT[0], OUT[1], DAYLIGHT.soft), IN = [new T.Color(0xfff0da), new T.Color(0xc9a57c)]; scene.add(soft); let indoors = 1;
const fill = new T.DirectionalLight(0xffffff, .9); scene.add(fill, fill.target); // soft light from the camera so the monkey is never a silhouette
const sun = new T.DirectionalLight(0xfff0d0, 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 }); scene.add(sun, sun.target);
// A level built on this line must be in `ours` before `bright` is made: whatever is in `bright` is hidden while you are in a level
await window.title?.step(.6, 'Opening the facility…'); const noelKit = XMAS || NYE ? await import(NYE ? './newyear.js' : './xmas.js').catch(e => { console.warn('No Christmas or New Year:', e); return null; }) : null, facility = await buildFacility(scene), sectorB = await buildSector(scene), stoker = await buildHunter(scene, sectorB), hollowB = await buildHollow(scene, sectorB, { renderer, coarse: light }), pinesB = await buildPines(scene, sectorB, { renderer, coarse: light }), carnivalB = await buildCarnival(scene, sectorB, { renderer, coarse: light, cab: pinesB.cab }).catch(e => { console.warn('No carnival:', e); return null; }), frostB = await buildFrost(scene, sectorB, { renderer, coarse: light, wreck: carnivalB?.wreck }).catch(e => { console.warn('No Frostfall Pass:', e); return null; }), moonB = await buildMoon(scene, sectorB, { renderer, coarse: light }).catch(e => { console.warn('No moon base:', e); return null; }), desertB = await buildDesert(scene, { renderer, coarse: light }).catch(e => { console.warn('No desert:', e); return null; }), fallsB = await buildFalls(scene, { renderer, coarse: light, calm }).catch(e => { console.warn('No Meltwater Falls:', e); return null; }), seaB = await buildSea(scene, { coarse: light, calm }).catch(e => { console.warn('No ocean floor:', e); return null; }), wasteB = await buildWaste(scene, { renderer, coarse: light, calm }).catch(e => { console.warn('No wasteland:', e); return null; }), world = buildWorld(scene, facility, sectorB, hollowB, pinesB, noelKit, carnivalB, frostB, moonB, desertB, fallsB, seaB, wasteB), water = buildWater(scene, world), ours = new Set([sectorB.group, hollowB.group, hollowB.veil, hollowB.H.veil, hollowB.H.main.M.root, hollowB.H.main.group, pinesB.group, pinesB.truck1, pinesB.sky, pinesB.veil, pinesB.H.veil, ...[pinesB.H.main, pinesB.cameo].flatMap(b => [b.M.root, b.group]), stoker.M.root, stoker.main.group, stoker.veil, facility.blob, ...sectorB.lamps, sectorB.note, ...(carnivalB?.own ?? []), ...(frostB?.own ?? []), ...(moonB?.own ?? []), ...(desertB?.own ?? []), ...(fallsB?.own ?? []), ...(seaB?.own ?? []), ...(wasteB?.own ?? [])]), bright = scene.children.filter(o => !o.isLight && !ours.has(o) && !sectorB.leaves.some(l => l.m === o) && o !== sectorB.outside), monkey = await loadMonkey(window.MONKEY_GLB, LITE ? 3 : coarse ? 5 : 9);
await window.title?.step(.85, 'Waking up the monkey…'); const dreamland = await buildDream(scene, { calm, coarse: light, forest: hollowB.group }), townB = await buildTown(scene, sectorB, dreamland, { calm, coarse: light }), poolB = await buildPool(scene, sectorB, dreamland, { calm, coarse: light }); const portalsB = buildPortals(scene, { lobby: facility.group, sector: sectorB.group, calm, coarse: light, lite: LITE }); for (const o of portalsB.own) ours.add(o); const arenaB = buildArena(scene, { lobby: facility.group, calm, coarse: light, lite: LITE, uSee: portalsB.uSee }); for (const o of arenaB.own) ours.add(o); const nightB = buildNight(scene, { arena: arenaB, hunters: { stoker, skull: hollowB.H, flesh: townB.H, guard: poolB.H, barker: carnivalB?.H }, calm, lite: LITE, uSee: portalsB.uSee }); for (const o of nightB.own) ours.add(o); const studioB = buildStudio(scene, { arena: arenaB, lobby: facility.group, lite: LITE, uSee: portalsB.uSee }); for (const o of studioB.own) ours.add(o); for (const o of townB.own) ours.add(o); for (const o of poolB.own) ours.add(o); // behind the white portal in the forest of Level 2; Level 4 is far to the south-east
const NEARBY = light ? .014 : .011; for (const n of [.03, .02, .014, .011]) monkey.lighten(n); // made now, because making them takes a moment
scene.add(monkey.root); await window.title?.step(.95); for (const H of [stoker, hollowB.H, pinesB.H, townB.H, poolB.H, ...(carnivalB ? [carnivalB.H] : []), ...(frostB ? [frostB.H] : []), ...(moonB ? [moonB.H] : [])]) { H.moon = hollowB.H.moon; H.night = pinesB.H.night; H.town = townB.H.town; H.show = arenaB.shine; if (carnivalB) H.carny = carnivalB.H.carny; if (frostB) H.frost = frostB.H.frost; if (moonB) H.lunar = moonB.H.lunar; } // the same moon/lights for whichever monster a player is there

// ---- state
const saved = window.claude?.hot?.data ?? (() => { try { const s = JSON.parse(sessionStorage.getItem('monkey-resume')); sessionStorage.removeItem('monkey-resume'); return s && Date.now() - s.at < 90e3 ? s : {}; } catch { return {}; } })(); // after the page went to a newer version by itself
const P = { pos: v(0, 0, 2), vel: v(), yaw: Math.PI, mode: 'ground', tree: null, coolT: 0, h: .115, lean: 0, roll: 0, twist: 0, squash: 0, t: 0 };
const C = { yaw: 0, pitch: .22, dist: 2.7, at: v(0, .8, 2), idle: 0 };
let look = false, lookMix = 0;
const hands = monkey.arms.map(a => ({ a, sx: a.sx, pos: v(), from: v(), to: v(), dir: v(0, 0, 1), nor: v(0, -1, 0), dirTo: v(0, 0, 1), norTo: v(0, -1, 0), u: 1, dur: .2 }));
if (Array.isArray(saved.pos)) { P.pos.fromArray(saved.pos); P.yaw = saved.yaw || 0; C.yaw = saved.cam ?? 0; }
window.claude?.hot?.snapshot?.(() => ({ pos: P.pos.toArray(), yaw: P.yaw, cam: C.yaw, me, code: net.state.code }));

// ---- input
const keys = new Set(), stick = v(); let jumpBuf = 0, jumpHeld = false;
const map = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 's', ShiftRight: 's' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
  if (domain.still()) { if (e.code === 'Space') e.preventDefault(); return; }
  if (using) { if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return; if (e.code === 'Escape') setUse(false); else if (!['Shift', 'CapsLock'].includes(e.key)) { kb.flash(e.key); os.key(e); } if (e.key.length === 1 || /^(Tab|Enter|Backspace|Arrow)/.test(e.key)) e.preventDefault(); return; }
  if (e.code === 'KeyE' && !e.repeat && nearPC()) { setUse(true); return; }
  if (!e.repeat && (e.code === 'KeyE' && nearShop() || e.code === 'Escape' && page.mode)) { setShop(page.mode ? '' : nearShop()); return; }
  if (!e.repeat && ((e.code === 'KeyE' && nearBans() || e.code === 'KeyO' && bans.isOwner()) || e.code === 'Escape' && !$('bans').hidden)) { setBans($('bans').hidden); e.preventDefault(); return; }
  if (!e.repeat && (e.code === 'KeyP' || e.code === 'KeyE' && nearRoster() || e.code === 'Escape' && !$('players').hidden)) { setList($('players').hidden && e.code !== 'Escape'); e.preventDefault(); return; }
  if (e.code === 'KeyF' && hammers.S.kind && !vr.S.on) { if (!e.repeat) hammers.swing(); return; }
  if (e.code === 'KeyF' && armed() && !vr.S.on) { if (!e.repeat) ability(); return; }
  if ((e.code === 'KeyF' || e.code === 'KeyR') && !e.repeat && !vr.S.on && !sector.skins.S.on && props.ready) { flourish(e.code === 'KeyR'); return; }
  if ((e.code === 'KeyE' && nearMenu() || e.code === 'KeyG' && (mods.S.taken || nearMenu()) || e.code === 'Escape' && mods.S.carry) && !e.repeat) { setMenu(!mods.S.carry); return; }
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  if (e.code === 'KeyE' && !e.repeat && (cuddle() || lift())) return;
  if (!e.repeat && nearRadio()) { const i = e.code === 'KeyE' ? 0 : ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code) + 1; if (i || e.code === 'KeyE') { radio.press(i); return; } }
  if (mods.S.taken && !e.repeat && /^Digit[1-8]$/.test(e.code) && !vr.S.on) { mods.press(MODS.length + +e.code[5] - 1); return; }
  if (e.code === 'KeyT' && !vr.S.on && mods.beast()) { if (!e.repeat && plush.use() && look) setLook(false); return; }
  if (e.code === 'KeyT' && !e.repeat && !vr.S.on && (wallet.ride || ride.S.jet)) { getOff(); return; }
  if (e.code === 'KeyM' && !e.repeat) { toggleSound(); return; }
  if (e.code === 'KeyL' && !e.repeat && rounds.S.here) { goHome(); return; }
  if (!e.repeat && !vr.S.on && (e.code === 'KeyC' || e.code === 'Escape' && filmPage.on)) { filmPage.open(!filmPage.on); return; }
  if (e.code === 'KeyK' && !e.repeat && !vr.S.on) { filmPage.toggle(); return; }
  if (e.code === 'KeyB' && !e.repeat && !vr.S.on && ride.S.on) { ride.wings(); return; }
  if (e.code === 'KeyH' && !e.repeat && !vr.S.on && ride.S.on) { ride.horn(); return; }
  if (e.code === 'KeyB' && !e.repeat && !vr.S.on && mods.him()) { shift(); return; }
  if (e.code === 'KeyR' && !e.repeat && sector.skins.S.on) { unleash(); return; }
  if (e.code === 'KeyV' && !e.repeat && (net.state.code || below())) { voice.toggle(); return; }
  if (map[e.code]) { keys.add(map[e.code]); e.preventDefault(); if (look && map[e.code] !== 's') setLook(false); }
  if (e.code === 'Space') { e.preventDefault(); jumpHeld = true; if (!e.repeat) { jumpBuf = .14; if (look) setLook(false); } }
});
addEventListener('keyup', e => { keys.delete(map[e.code]); if (e.code === 'Space') jumpHeld = false; }); addEventListener('blur', () => { jumpHeld = false; keys.clear(); stick.set(0, 0, 0); });
const drags = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', e => { canvas.focus(); if (using) return; canvas.setPointerCapture(e.pointerId); drags.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
canvas.addEventListener('pointermove', e => {
  const d = drags.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; if (using) return; d[0] = e.clientX; d[1] = e.clientY;
  if (drags.size > 1) { const [a, b] = [...drags.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / l); pinch = l; return; }
  C.yaw -= dx * .006; C.pitch = clamp(C.pitch + dy * .005, -.35, 1.3); C.idle = 0;
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { drags.delete(e.pointerId); pinch = 0; });
const zoom = k => C.dist = clamp(C.dist * k, 1.1, 7); canvas.addEventListener('wheel', e => { e.preventDefault(); if (!using) zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
const st = $('stick'), nub = $('nub'), mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 50, y = (e.clientY - r.top - r.height / 2) / 50; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; stick.set(x, 0, -y); nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); if (look) setLook(false); mv(e); }); st.addEventListener('pointermove', e => st.hasPointerCapture(e.pointerId) && mv(e));
for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { stick.set(0, 0, 0); nub.style.transform = ''; });
for (const n of ['pointerup', 'pointercancel']) $('jump').addEventListener(n, () => { jumpHeld = false; });
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); $('jump').setPointerCapture(e.pointerId); jumpHeld = true; jumpBuf = .14; if (look) setLook(false); });
const setLook = on => { look = on; $('look').textContent = on ? 'Back to game' : 'Look at monkey'; $('look').setAttribute('aria-pressed', on); if (on) { C.yaw = P.yaw + .35; C.pitch = .06; C.dist = 2.1; } else { C.yaw = P.yaw + Math.PI; C.pitch = .22; C.dist = 2.7; } };
$('look').onclick = () => { setLook(!look); $('look').blur(); };

// ---- the computer: colors, names and join codes live on its screen
const store = { get() { try { return JSON.parse(localStorage.getItem('monkey-me')) || {}; } catch { return {}; } }, set(o) { try { localStorage.setItem('monkey-me', JSON.stringify(o)); } catch { /* private window */ } } };
const OLD = { green: ['#2fa82a', '#8f9696'], grey: ['#8c9694', '#46494c'], silver: ['#d9dee3', '#8f9696'], ember: ['#e8741c', '#8f9696'] }, hex6 = (h, d) => /^#[0-9a-f]{6}$/.test(h) ? h : d;
const kept = { ...store.get(), ...(OLD[saved.skin] && { fur: OLD[saved.skin][0], skin: OLD[saved.skin][1] }), ...saved.me };
const me = { name: cleanName(kept.name) || 'MONKEY ' + (100 + Math.floor(Math.random() * 900)), fur: hex6(kept.fur, DEFAULT.fur), skin: hex6(kept.skin, DEFAULT.skin), sound: kept.sound !== false, mic: kept.mic !== false, baby: cleanName(kept.baby) };
for (const k in LOUD) me[k] = cleanLoud(kept[k], LOUD[k]); // volumes from the Settings window
const paint = () => { monkey.setColor(me.fur, me.skin); if (twin) twin.setColor(me.fur, me.skin); net.refresh(); }, clothe = () => { const ids = wallet.wear, l = looks.of(ids); dress(monkey, ids, l); if (twin) dress(twin, ids, l); }, save = () => { store.set(me); net.refresh(); $('snd').textContent = me.sound ? '🔊' : '🔇'; $('snd').setAttribute('aria-pressed', me.sound); };
let twin = null, using = false, useMix = 0, osT = 0, prevT = 0, colorT = 0;
const baby = createBaby({ scene, world, me, onSave: () => store.set(me), shells: light ? 2 : 4, calm }); baby.onNamed = () => baby.come(P.pos); baby.floor = (x, z, y) => floorAt(x, z, y);
const noel = world.noel, carols = noel && noelKit.createCarols({ sound: { get graph() { return sound.graph; }, get context() { return sound.context; }, get running() { return sound.running; }, get S() { return sound.S; } }, me }); if (NYE) dress(baby.monkey, ['party']); else if (noel) { dress(baby.monkey, ['santa']); noelKit.sadTree(sectorB.group); for (const o of sectorB.outside.children) o.material.color.setRGB(.42, .46, .72); }
const lizard = baby.friend = createLizard({ scene, baby, calm });
const wrtb = createWrtb({ scene, baby, shells: light ? 2 : 4, calm });
const bird = createBird({ scene, world, baby, calm, whereIs: p => whereIs(p), roof: (x, z, y) => roofAt(x, z, y) });
const sound = createSound({ me, world, water }), radio = buildRadio({ scene, me, sound, calm, click: () => os.sfx('click') });
// the staff vent and its mod menu
const staff = createStaff({ onChange() { if (staff.S.in) wallet.grant(STAFFED); else if (staff.tester) wallet.grant(TESTERS); mods.redraw(); mods.onChange?.(); shop.refresh(); } });
// coins, and the shop across the bridge
const wallet = createWallet({ onFixed: () => setTimeout(() => page.toast('Your coins were changed outside the game, so they were put back.')), onChange() { clothe(); shop.refresh(); mods.redraw(); mods.onChange?.(); if (!wallet.ride) ride.off(); rideButton(); } });
const looks = createLooks({ onChange() { clothe(); shop.refresh(); } }); // the colors of what you wear
const xp = createXP({ onChange() { shop.refresh(); net.refresh(); }, onLevel(n) { const was = lastLevel, won = Object.keys(UNLOCKS).filter(k => UNLOCKS[k] > was && UNLOCKS[k] <= n && !staff.S.in && !staff.barred).map(k => BEASTLY[k]); lastLevel = n; mods.S.hint = 'Pick the monster you want to be'; mods.redraw(); mods.onChange(); const text = `You are now player level ${n}${won.length ? `. New: you can be ${won.join(' and ')}` : ''}`; setTimeout(() => { page.toast(`LEVEL UP! ${text}`); if (vr.S.on) present.note('LEVEL UP!', text); sound.play('chime', { vol: .6, rate: 1.2 }); }, 2600); } }); // a moment later, so that it does not hide what you got it for
let lastLevel = xp.level; const shop = createShop({ scene, world, wallet, looks, xp, staff, me, sound, calm, shells: LITE ? 1 : coarse ? 2 : 4, maps: facility.maps }), page = createShopPage({ shop, wallet, xp, canvas, say: s => $('say').textContent = s });
const mods = createMods({ scene, staff, me, monkey, sound, world, calm, coarse, level: () => xp.level, wallet: () => wallet, onPaint: () => paint(), muted: id => voice.muted.has(id) }), vent = buildVent({ facility, world, staff, sound, onOpen: () => { $('say').textContent = 'The vent is open'; } });
let guide = null; const seated = () => pines.S.seat || carnival.S.seat || desert.S.seat || moon.S.seat, sitsIn = () => pines.S.seat ? pines : carnival.S.seat ? carnival : desert.S.seat ? desert : moon; const sector = createSector({ B: sectorB, H: stoker, skull: hollowB.H, siren: pinesB.H, flesh: townB.H, guard: poolB.H, barker: carnivalB?.H, yeti: frostB?.H, nobody: moonB?.H, onCaught: thrownOut, beast: () => mods.beast(), hush: () => mods.round.on, colors: () => [me.fur, me.skin], loud: () => voice.S.mic === 'on' ? voice.S.level : 0, speaking: () => voice.S.mic === 'on', floor: (x, z, y) => floorAt(x, z, y), scene, sound, wallet, calm, los: (a, b) => !between(world.boxes, a, b, 0), outdoors: () => [...bright, pc.root, radio.root, mirror.glass], onGoal: text => { if (rounds.S.text || night.S.text) return; text ||= hollow.S.goal || pines.S.goal || town.S.goal || pool.S.goal || carnival.S.goal || frost.S.goal || desert.S.goal || moon.S.goal || guide?.S.goal; $('goal').hidden = !text; $('goal').textContent = text; } });
// the owner's kicks and bans
// A newer list from the owner: it may have taken this player's perms or items, or given the perms back.
// A banned player's game ends here: the page says why, and loads again, after which gate.js lets nothing start
let ended = false; function stopGame() { if (ended) return; ended = true; const why = verdict(bans) || 'ban'; renderer.setAnimationLoop(null); renderer.xr.getSession()?.end?.().catch(() => {}); try { net.leave(); } catch { /* not there yet */ } rules(why, bans); try { if (localStorage.getItem('monkey-bans') || localStorage.getItem('monkey-broke')) setTimeout(() => location.reload(), 400); } catch { /* private window: the page stays as it is */ } }
const WIPED = 'monkey-wiped'; function ruled() {
  const id = bans.S.id, had = staff.S.rank, off = bans.barred(id); if (staff.bar(off) | staff.assign(bans.isOwner() ? 'owner' : bans.S.ranks.get(id) ?? '')) { const rank = staff.S.rank, off = !rank; if (off || rank === 'tester' && had === 'admin') { for (const k of STAFFED) if (!cheats.gift(k) && !(rank && TESTERS.includes(k))) wallet.take(k, true); mods.strip(); page.mode && page.draw(); } let was = ''; try { was = localStorage.getItem('monkey-rank') ?? ''; localStorage.setItem('monkey-rank', rank); } catch { /* private window */ } if (rank !== was && rank !== 'owner') page.toast(off ? 'The owner removed your perms.' : rank === 'admin' ? 'The owner made you an admin!' : 'The owner made you a beta tester!'); }
  const at = bans.S.wipe.get(id); let done = 0; try { done = +localStorage.getItem(WIPED) || 0; } catch { /* private window */ } if (bans.out) { stopGame(); return; } if (!at || at <= done || bans.isOwner()) return; try { localStorage.setItem(WIPED, at); } catch { /* until the page closes */ } if (wallet.count) { wallet.wipe(); page.toast('The owner removed all your items.'); }
}
const bans = createBans({ onList: ruled }), reports = createReports({ bans, onNew(r) { const text = `${r.name}, for ${NAMED[r.why]}`; page.toast((r.star ? 'New report from a content creator: ' : 'New report: ') + text + '. It is in the owner menu.'); if (vr.S.on) present.note(r.star ? 'CREATOR REPORT' : 'NEW REPORT', text); sound.play('chime', { vol: .5 }); mods.onChange(); }, onSent: () => roster.sent() }), hammers = createHammers({ scene, sound, bans, onHit: (kind, id) => { const p = banmenu.people().find(p => p.peer === id); if (p) banmenu[kind === 'ban' && p.device && !p.banned ? 'ban' : 'kick'](p); }, onChange: () => { banmenu.draw(); hud(); } });
// the punch: on a computer the right arm goes where the camera points
const punch = createPunch({ scene, sound, mods, world, ground, floorAt: (...a) => floorAt(...a), muted: id => voice.muted.has(id) }), aimAt = v(), aimWay = v(), handAt = v();
punch.aim = (from, way) => punch.assist(from, way, net.others, .22) ?? way;
function throwPunch() {
  if (!punch.ready() || sector.S.held) return; if (look) setLook(false); handAt.copy(P.pos); handAt.y += P.h + .5; cam.getWorldDirection(aimWay); aimAt.copy(cam.position); const start = C.d + .4; aimAt.addScaledVector(aimWay, start);
  for (let s = 0; s < punch.REACH && aimAt.y > ground(aimAt.x, aimAt.z); s += .1) aimAt.addScaledVector(aimWay, .1); const flat = aimWay.clone().setY(0).normalize(), to = punch.assist(handAt, flat, net.others, .4) ?? aimAt.clone().sub(handAt); P.yaw = Math.atan2(to.x, to.z); punch.fire(1, handAt, to);
}
const punchHome = arm => { const h = vr.S.on && vr.hands.find(h => h.live && h.side === (arm ? 'right' : 'left')); if (h) return h.pos; const s = arm ? -1 : 1; return handAt.set(P.pos.x + Math.cos(P.yaw) * s * .2 + Math.sin(P.yaw) * .22, P.pos.y + P.h + .45, P.pos.z - Math.sin(P.yaw) * s * .2 + Math.cos(P.yaw) * .22); };
const armed = () => [...ABILITIES, ...OWNED].map(m => m[0]).find(k => mods.has(k)); // the ability that is switched on
function punches(dt) { const was = punch.S.hit; punch.update(dt, { others: net.others, me: net.id, sector, P, vr: vr.S.on, home: punchHome, ok: !using && !sector.S.held && !vent.S.hidden, onUp() { for (const [i, h] of hands.entries()) { h.pos.copy(monkey.arms[i].target); h.mode = 'air'; h.u = 1; } } }); if (punch.S.hit && punch.S.hit !== was) vr.feel(punch.S.fist?.arm ?? 1); if (!vr.S.on) punch.shove(P, calm); { const k = armed(), text = k === 'jet' ? ride.S.wait > 0 ? `Boost in ${Math.ceil(ride.S.wait)}` : 'Boost (F)' : k === 'pistol' ? pistol.S.load > 0 ? 'Reloading' : `Shoot (F) ${pistol.S.left}` : POWER[k] ? powers.wait() > 0 ? `${POWER[k]} in ${Math.ceil(powers.wait())}` : `${POWER[k]} (F)` : k === 'domain' ? domain.S.rest > 0 ? `Endless Night in ${Math.ceil(domain.S.rest)}` : 'Endless Night (F)' : { nova: 'Purple Nova (F)', slash: 'Slash (F)', stick: 'Bonk (F)' }[k] ?? 'Punch (F)'; if ($('punch').textContent !== text) $('punch').textContent = text; } $('punchbar').hidden = !armed() || armed() === 'undertow' || domain.still() || !!hammers.S.kind || using || vr.S.on; }
// the nova. It keeps level unless you really look up or down, so that it does not end at your feet
const nova = createNova({ scene, sound, mods, punch, calm }), novaWay = v();
function novaAim(c) {
  const h = vr.S.on && vr.hands.find(h => h.live && h.side === (c.arm ? 'right' : 'left')); if (h) { novaWay.copy(h.dir); return punch.assist(c.pos, novaWay, net.others, .15, nova.FAR) ?? novaWay; }
  return levelAim(c.pos, nova.FAR);
}
function levelAim(from, far) {
  cam.getWorldDirection(novaWay); if (Math.abs(novaWay.y) < .55) novaWay.setY(Math.max(0, novaWay.y)).normalize(); return punch.assist(from, novaWay, mods.has('pistol') ? plush.targets(net.others) : net.others, .3, far) ?? novaWay;
}
// the slash
const slash = createSlash({ scene, sound, mods, punch, world }); slash.aim = (from, way) => punch.assist(from, way, net.others, .12, slash.FAR) ?? way;
const slashes = dt => slash.update(dt, { others: net.others, P, foes: [sector.hunter, hollow.hunter, pines.hunter, town.hunter, pool.hunter, carnival.hunter, frost.hunter, moon.hunter].filter(Boolean), head: vr.S.on ? vr.S.head : cam.position, ok: !using && !sector.S.held && !vent.S.hidden });
// the pistol and the cutscene
const pistol = createPistol({ scene, sound, mods, punch, slash, calm, onHit: (...a) => plush.hit(...a), touches: (...a) => plush.touches(...a) }), domain = createDomain({ scene, renderer, sound, mods, punch, world, calm });
pistol.aim = (from, way) => plush.touches(from, way, pistol.FAR) ? way : punch.assist(from, way, plush.targets(net.others), .06, pistol.FAR) ?? way;
// what you hold only for show: the revolver, the M4A1, the sparkler and the party popper (props.js). Put away while the hand is needed for something else
const props = createProps({ scene, sound, calm }), propAway = () => !!armed() || !!hammers.S.kind || mods.beast() || ride.S.on || ride.S.jet || !!seated() || using || sector.S.held || vent.S.hidden || punch.S.down || domain.still() || baby.mine === 1 || frost.S.in && frost.S.torch > 0 || desert.S.carry >= 0 || moon.S.carry >= 0;
const displays = dt => { props.update(dt, { me: monkey, others: net.others, hidden: propAway(), eye: vr.S.on ? vr.S.head : cam.position }); const w = vr.S.on || using ? null : props.words(); if (w && $('punch').textContent !== w[0]) $('punch').textContent = w[0]; if (w) $('punchbar').hidden = false; const t = w?.[1] ?? ''; $('trick').hidden = !t; if (t && $('trick').textContent !== t) $('trick').textContent = t; };
function flourish(trick = false) { if (!props.ready || vr.S.on) return false; if (!trick && P.mode === 'ground') { if (look) setLook(false); P.yaw = C.yaw + Math.PI; } props.use(trick); return true; }
$('trick').onclick = () => { flourish(true); $('trick').blur(); };
const free = () => !using && !sector.S.held && !vent.S.hidden && !seated(), foes = () => [sector.hunter, hollow.hunter, pines.hunter, town.hunter, pool.hunter, carnival.hunter, frost.hunter, moon.hunter].filter(Boolean);
const pistols = dt => pistol.update(dt, { me: monkey, others: plush.targets(net.others), P, foes: foes(), head: vr.S.on ? vr.S.head : cam.position, off: !!hammers.S.kind || domain.still(), ok: !using && !sector.S.held && !vent.S.hidden }), nightWay = v();
function nights(dt) { const was = domain.still(); (vr.S.on ? cam.getWorldDirection(nightWay) : nightWay.set(Math.sin(P.yaw), 0, Math.cos(P.yaw))); domain.update(dt, { others: net.others, P, foes: foes(), face: nightWay, vr: vr.S.on, ok: free() }); const now = domain.still(); if (now && !was) { if (look) setLook(false); setMenu(false); if (page.mode) setShop(''); setBans(false); setList(false); jumpHeld = false; stick.set(0, 0, 0); } document.body.classList.toggle('film', now && !vr.S.on && !!domain.S.run?.inside); }
// plush toys that come apart: heads that a monster pulls off, and the holes a shot burns. Hold T, or the button, to pull
const plush = createPlush({ scene, sound, mods, staff, punch, world, calm, me, floorAt: (...a) => floorAt(...a), skins: sector.skins, shells: light ? 2 : 4, muted: id => voice.muted.has(id) });
$('pull').onpointerdown = e => { $('pull').setPointerCapture?.(e.pointerId); if (plush.use() && look) setLook(false); }; for (const k of ['pointerup', 'pointercancel']) $('pull').addEventListener(k, () => { plush.release(); $('pull').blur(); });
addEventListener('keyup', e => { if (e.code === 'KeyT') plush.release(); }); addEventListener('blur', () => plush.release());
function toys(dt) { plush.update(dt, { me: monkey, others: net.others, net: net.id, P, ok: !using && !sector.S.held && !vent.S.hidden && !domain.still(), vr: vr.S.on, vrHands: vr.hands, feel: vr.feel, eye: vr.S.on ? vr.S.head : cam.position }); const t = using || vr.S.on || domain.still() ? '' : plush.S.hint; if ($('pullbar').hidden !== !t) $('pullbar').hidden = !t; if (t && $('pull').textContent !== t) $('pull').textContent = t; }
// the beam, the lightning, the ice and the troop
const powers = createPowers({ scene, sound, mods, punch, world, floorAt: (...a) => floorAt(...a), calm, look: me }), beamAim = (from, to) => { if (to) return punch.assist(from, novaWay.copy(to), net.others, .22, 22) ?? novaWay; const h = vr.S.on && vr.hands.filter(h => h.live); if (h?.length) { novaWay.set(0, 0, 0); for (const x of h) novaWay.add(x.dir); novaWay.normalize(); return punch.assist(from, novaWay, net.others, .15, 26) ?? novaWay; } return levelAim(from, 26); };
const forces = dt => powers.update(dt, { me: monkey, others: net.others, P, ok: free() && !domain.still(), vr: vr.S.on, foes: foes(), head: vr.S.on ? vr.S.head : cam.position, aim: beamAim, hand: arm => vr.hands.find(h => h.live && h.side === (arm ? 'right' : 'left')) });
// The special ability of the monsters, also yours while you are one: R, the button, or X on the left controller. He roars as well
const skills = createSkills({ scene, sound, mods, punch, powers, world, floorAt: (...a) => floorAt(...a), calm, coarse, skins: sector.skins, tell: text => sector.tell(text, true) }), stalker = () => night.running ? night.hunter : below() ? sector.foe : null;
function unleash() { if (!free() || domain.still() || powers.still()) return; if (vr.S.on) cam.getWorldDirection(skillWay); else { if (look) setLook(false); P.yaw = C.yaw + Math.PI; skillWay.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)); } if (skills.fire(P, skillWay, vr.S.on)) sector.skins.S.roar = 0; sector.skins.roar(); } const skillWay = v();
function leaps(to, yaw) { const pitch = C.pitch; if (vr.S.on) { cam.getWorldDirection(leapWay); yaw = Math.atan2(leapWay.x, leapWay.z); } go(to, yaw); C.pitch = pitch; } const leapWay = v(); // in a headset you keep looking the same way
// Undertow, the giant. Its model is only fetched when somebody in the room is it (the owner's own power), or when you walk down to the ocean floor where it lives (sea.js)
let diving = null, over = 0, deepOne = null; const fetchGiant = () => deepOne ??= buildGuest(stoker, sectorB.U, 'undertow', dressUndertow).catch(e => { deepOne = null; throw e; }); function summon() {
  if (mods.S.deep || diving || !mods.has('undertow') && ![...net.others.values()].some(o => Number.isInteger(o.last?.ut) && o.last.ut > 0)) return;
  diving = fetchGiant().then(H => { sector.skins.add('undertow', H); mods.S.deep = true; }).catch(e => { console.warn('No Undertow:', e); if (mods.has('undertow')) { mods.power('undertow'); page.toast('Undertow could not load. Try again'); } setTimeout(() => { diving = null; }, 5000); });
}
// Where you look: the first solid thing along your view, or a player close to it
const beamFrom = v(), beamTo = v(), beamNext = v(); function pullAt(out, big) {
  cam.getWorldDirection(nightWay); beamFrom.copy(vr.S.on ? vr.S.head : cam.position); let d = vr.S.on ? 2 * big : C.d + big; const far = d + 13 * Math.max(1, big * .62); const to = punch.assist(beamFrom, nightWay, net.others, .10, far); if (to && to.length() > d * .8) return out.copy(beamFrom).add(to);
  beamTo.copy(beamFrom).addScaledVector(nightWay, d); for (; d < far; d += .5) { beamNext.copy(beamFrom).addScaledVector(nightWay, d + .5); if (punch.solid(beamTo, beamNext, .05)) return out.copy(beamNext); beamTo.copy(beamNext); } return out.copy(beamTo);
}
function feats(dt) { summon(); skills.update(dt, { aim: pullAt, foes: foes(), P, monkey, others: net.others, ok: free() && !domain.still(), held: sector.S.held, vr: vr.S.on, hunter: stalker(), jump: leaps }); const t = using || vr.S.on || domain.still() ? '' : skills.text; if ($('skill').hidden !== !t) $('skill').hidden = !t; if (t && $('skill').textContent !== t) $('skill').textContent = t; }
$('skill').onclick = () => { unleash(); $('skill').blur(); };
const POWER = { dawn: 'Dawn Cannon', thunder: 'Thunder Step', frost: 'Frost Garden', troop: 'Monkey Troop', quake: 'Quake' };
// On a computer the shot goes to the very spot under the pointer, and on a phone to the spot you tap
let pointing = false; canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || using) return; mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); pointing = true; }); canvas.addEventListener('pointerleave', () => { pointing = false; });
function pointed(from) { if (!pointing) return null; ray.setFromCamera(mouse, cam); const hit = plush.touches(ray.ray.origin, ray.ray.direction, pistol.FAR + C.d); return hit && hit.at.sub(from); }
// the stick
const stickAt = createStick({ scene, sound, mods, punch, calm }), sticks = dt => stickAt.update(dt, { me: monkey, id: net.id, others: net.others, P, foes: foes(), off: !!hammers.S.kind || domain.still(), ok: !using && !sector.S.held && !vent.S.hidden, vr: vr.S.on ? vr.stick : null });
function ability() { if (mods.has('undertow')) { if (mods.beast()) unleash(); return; } if (ride.S.jet) { if (ride.boost()) jumpHeld = jumpHeld && !coarse; return; } if (mods.has('jet') || hammers.S.kind || domain.still()) return; if (powers.armed()) { if (!powers.ready() || !free()) return; if (look) setLook(false); P.yaw = C.yaw + Math.PI; const to = punch.assist(handAt.copy(P.pos).setY(P.pos.y + .35), nightWay.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)), net.others, .3, 13); if (to) P.yaw = Math.atan2(to.x, to.z); P.tree = null; if (P.mode === 'climb') P.mode = 'air'; powers.fire(P, nightWay.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)), false); return; } if (mods.has('stick')) { if (sector.S.held || !stickAt.swing()) return; if (look) setLook(false); P.yaw = C.yaw + Math.PI; const to = punch.assist(handAt.copy(P.pos).setY(P.pos.y + .35), nightWay.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)), net.others, .9, 2); if (to) P.yaw = Math.atan2(to.x, to.z); return; } if (mods.has('domain')) { if (free() && domain.ready()) { P.yaw = C.yaw + Math.PI; domain.fire(P); } return; } if (mods.has('pistol')) { if (!pistol.ready() || sector.S.held) return; if (look) setLook(false); P.yaw = C.yaw + Math.PI; handAt.copy(P.pos); handAt.y += P.h + .5; const from = (pistol.muzzle(tmp) ?? handAt).clone(); pistol.fire(pointed(from) ?? levelAim(from, pistol.FAR)); return; } if (mods.has('slash')) { if (!slash.ready() || sector.S.held) return; if (look) setLook(false); P.yaw = C.yaw + Math.PI; handAt.copy(P.pos); handAt.y += P.h + .5; slash.fire(1, handAt, levelAim(handAt, slash.FAR)); return; } if (!mods.has('nova')) { throwPunch(); return; } if (!nova.ready() || sector.S.held) return; if (look) setLook(false); P.yaw = C.yaw + Math.PI; nova.fire(); }
const novas = dt => nova.update(dt, { others: net.others, me: monkey, P, sector, aim: novaAim, head: vr.S.on ? vr.S.head : cam.position, ok: !using && !sector.S.held && !vent.S.hidden });
// The shifter: a monkey until you press B, then the monster of dreamcore's valley. Not in a house, because he is too big for one, and not while something has you
function shift() { if (sector.S.held || seated() || town.S.fall) return; if (!mods.beast() && houseAt(P.pos.x, P.pos.z, .6)) { page.toast('Too small in here. Go outside to shift'); sound.play('buzz', { vol: .4 }); return; } const on = mods.shift(), s = sector.skins.S; if (on) { s.rev = s.rev % 1e6 + 1; s.roar = 2.5; } else sound.play('monster_growl', { vol: .5, rate: 1.3 }); $('shift').textContent = on ? 'Shift back (B)' : 'Shift (B)'; }
$('shift').onclick = () => { shift(); $('shift').blur(); };
$('punch').onclick = () => { armed() ? ability() : flourish(); $('punch').blur(); };
// the tractor. You get off by yourself wherever it cannot go
const high = () => wallet.wears('beta') ? ROOFED : OPEN, noRide = (jet = ride.S.jet) => !jet && !wallet.ride || inVent(P.pos.x, P.pos.z) || roofAt(P.pos.x, P.pos.z, P.pos.y) < P.pos.y + (jet ? OPEN : high()) - .05 || using || vent.S.hidden || punch.S.down || domain.still() || powers.still() || sector.S.held || seated() || town.S.fall || town.S.seat || sector.skins.S.on || P.mode === 'swim' && !jet || night.running, ride = createRide({ P, monkey, sound, may: jet => !noRide(jet), limit: jetLimit, why(jet) { page.toast(jet ? 'There is no room for the jet here' : sector.skins.S.on ? 'Monsters can\'t drive. Switch the monster off first' : 'You can\'t ride the tractor here'); sound.play('buzz', { vol: .4 }); }, inLevel: () => below(), mayFly: () => staff.S.rank === 'owner' && wallet.wears('tractor'), onChange: () => rideButton() });
let winged = false; function rideButton() { if (ride.S.on && !ride.S.jet && !winged && staff.S.rank === 'owner' && wallet.wears('tractor')) { winged = true; const how = vr.S.on ? 'Press B on the right controller for wings. The right stick goes up and down' : coarse ? 'Press Wings to fly, and hold Up to climb' : 'Press B for wings. Space goes up and Shift goes down'; page.toast(how); if (vr.S.on) present.note('YOUR TRACTOR CAN FLY', how); } // told once
  $('ride').hidden = !wallet.ride && !ride.S.jet || vr.S.on; $('ride').textContent = ride.S.jet ? 'Leave the jet (T)' : ride.S.on ? 'Get off (T)' : 'Ride tractor (T)'; $('ride').setAttribute('aria-pressed', ride.S.on); $('wings').hidden = !ride.S.on || ride.S.jet || vr.S.on || staff.S.rank !== 'owner' || !wallet.wears('tractor'); $('wings').textContent = ride.S.wings ? 'Fold wings (B)' : 'Wings (B)'; $('wings').setAttribute('aria-pressed', ride.S.wings); $('jump').textContent = ride.S.wings || ride.S.jet ? 'Up' : ride.S.on ? 'Horn' : 'Jump'; }
// Out of a game mode. In the middle of a round or a night it asks once, because you cannot come back into it
let sureT = 0; function goHome() { $('home').blur(); if (!rounds.S.here) return; if ((rounds.playing && !rounds.S.out || night.running) && performance.now() - sureT > 4000) { sureT = performance.now(); page.toast(`${coarse ? 'Tap' : 'Press'} again to leave the ${night.running ? 'night. You lose your loot' : 'round'}`); return; } sureT = 0; portals.leave(inStudio(P.pos.x, P.pos.z) ? STUDIO_BACK : undefined); }
$('home').onclick = goHome;
$('ride').onclick = () => { getOff(); $('ride').blur(); }; $('wings').onclick = () => { ride.wings(); $('wings').blur(); }; const beats = new WeakMap();
// The owner's jet (jet.js) is a power in the owner menu: switching it on puts you in it. Whatever takes you out of it also switches it off
const tight = (x, z, y) => y < 2.4 && (inFacility(x, z) || inShop(x, z) || inSector(x, z)), jets = createJets({ scene, floor: (x, z, y) => floorAt(x, z, y), tight, sound, calm }); // tight: in a building, not over its roof
let flew = false, crash = 0, widen = 0;
function getOff() { if (ride.S.jet) mods.power('jet'); else ride.toggle(); }
function jetLimit(slow) { // most: how fast it may go where you are, slower in rooms and levels. turn: it steers away from the edge of the jungle by itself, and in a headset it slows down instead, so that nothing turns you around
  const S = ride.S, yaw = S.yaw, x = P.pos.x, z = P.pos.z - MID, open = !below() && !dream.S.in && !portals.S.in && !rounds.S.here && Math.hypot(x, z) <= EDGE + 1; let most = tight(P.pos.x, P.pos.z, P.pos.y) ? JET.indoors : below() && roofAt(P.pos.x, P.pos.z, P.pos.y) < 1e8 ? JET.indoors : open ? 99 : JET.level, turn = 0; if (!open) return { most, turn };
  const fx = Math.sin(yaw), fz = Math.cos(yaw), out = x * fx + z * fz, left = Math.max(0, Math.sqrt(Math.max(0, out * out - x * x - z * z + EDGE * EDGE)) - out); if (slow) return { most: Math.min(most, 3 + left * 1.5), turn }; // left: metres until the edge
  const near = 1 - clamp((left - 3) / Math.max(4, Math.abs(S.speed) * .75), 0, 1); return { most: Math.min(most, 28 + left * 2), turn: near * 1.6 * (x * fz - z * fx > 0 ? 1 : -1) };
}
function flights(dt) {
  const want = mods.has('jet'); if (want && !ride.S.jet && !flew) { ride.off(); setMenu(false); if (ride.set(true, true)) { if (look) setLook(false); P.mode = 'air'; } else mods.power('jet'); } else if (ride.S.jet && !want) { ride.off(); P.glide = true; } else if (want && !ride.S.jet) mods.power('jet'); flew = ride.S.jet; // want without a jet: something took you out of it
  if (ride.S.on || P.mode !== 'air') P.glide = false; if (P.glide) P.vel.y = Math.max(P.vel.y, -6); // out of it high up, you float down
  jets.S.inside = vr.S.on; jets.S.ready = ride.S.wait > 0 ? 0 : 1; const seen = [monkey]; for (const o of net.others.values()) if (o.monkey && !o.hidden) seen.push(o.monkey); jets.update(dt, monkey, seen);
  let loud = 0, rate = 1; for (const [m, j] of jets.live) { const k = m === monkey ? .3 + .3 * Math.min(1.4, j.gas) : .8 * Math.max(0, 1 - m.root.position.distanceTo(P.pos) / 45) ** 2 * (.4 + .6 * Math.min(1.4, j.gas)); if (k > loud) { loud = k; rate = .7 + .45 * j.gas; } } sound.S.jet = loud > .003 ? [loud, rate] : null;
  crash -= dt; const bar = $('jetbar'), on = ride.S.jet && !vr.S.on; if (bar.hidden === on) bar.hidden = !on; if (on) { const text = kmh(Math.abs(ride.S.speed)).toLocaleString('en-US') + ' KM/H'; if (bar.textContent !== text) bar.textContent = text; }
  const to = on && !calm ? clamp((Math.abs(ride.S.speed) - 8) / 28, 0, 1) * 20 : 0; if (Math.abs(to - widen) > .01 || widen > .01) { widen = Math.abs(to - widen) < .02 ? to : lerp(widen, to, 1 - Math.exp(-dt * 4)); if (!vr.S.on) { cam.fov = 50 + widen; cam.updateProjectionMatrix(); } } // a wider view makes it feel faster
}
function rides(dt) { // the engine you hear: your own, or the nearest one in the room
  if (ride.S.on && noRide()) { const wet = P.mode === 'swim'; ride.off(); if (wet) { page.toast('Tractors can\'t swim!'); sound.play('splash', { vol: .5 }); } }
  if (ride.S.wings && (staff.S.rank !== 'owner' || !wallet.wears('tractor'))) ride.wings(false); if (ride.S.leave && P.mode === 'ground') ride.off(); for (const m of [monkey, ...[...net.others.values()].map(o => !o.hidden && o.monkey)]) if (m?.ride?.beat && beats.get(m.ride) !== m.ride.beat) { beats.set(m.ride, m.ride.beat); const p = m.root.position; if (p.distanceTo(P.pos) < 20) sound.play('rustle', { at: [p.x, p.y + .4, p.z], vol: .16, rate: .55, ref: 3 }); } // each beat of the wings
  let loud = ride.S.on && !ride.S.jet ? .2 + .1 * ride.S.gas : 0, pace = ride.S.on ? Math.abs(ride.S.speed) : 0; if (!ride.S.on) for (const o of net.others.values()) if (o.ride && o.ride[3] !== 2 && o.monkey && !o.hidden) { const d = o.monkey.root.position.distanceTo(P.pos), k = .26 * Math.max(0, 1 - d / 16) ** 2; if (k > loud) { loud = k; pace = Math.abs(o.monkey.ride?.v ?? 0); } } sound.S.motor = loud > .003 ? [loud, 1.15 + Math.min(1, pace / 7) * .75] : null;
}
const areas = { share: () => ({ ...sector.share(), ...hollow.share(), ...pines.share(), ...town.share(), ...pool.share(), ...carnival.share(), ...frost.share(), ...desert.share(), ...falls.share(), ...sea.share(), ...waste.share(), ...moon.share(), ...skills.share(), ...rounds.share(), ...night.share(), ...film.share(), ...studio.share() }), hear(...a) { for (const o of [sector, hollow, pines, town, pool, carnival, frost, desert, falls, sea, waste, moon, rounds, night, film, studio]) try { o.hear(...a); } catch (e) { if (!areas.moaned) console.warn('Broken data from a player:', e); areas.moaned = true; /* one level that stumbles over it does not stop the others */ } }, join() { sector.join(); hollow.join(); pines.join(); town.join(); pool.join(); carnival.join(); frost.join(); desert.join(); falls.join(); sea.join(); waste.join(); moon.join(); rounds.enter(); night.enter(); }, leave() { sector.leave(); hollow.leave(); pines.leave(); town.leave(); pool.leave(); carnival.leave(); frost.leave(); desert.leave(); falls.leave(); sea.leave(); waste.leave(); moon.leave(); rounds.leave(); night.leave(); film.leave(); studio.leave(); } }, below = () => sector.S.in || hollow.S.in || pines.S.in || town.S.in || pool.S.in || carnival.S.in || frost.S.in || desert.S.in || falls.S.in || sea.S.in || waste.S.in || moon.S.in || night.running; // below: in one of the levels
// the anti-cheat. It needs to know what one can stand on or hold, and which part of the map somebody is in
const nearAt = v(), cheats = createGuard({ bans, staff, where: (x, y, z) => inArenas(x, z) ? 'arena' : whereIs(nearAt.set(x, y, z)), space: { floor: (x, z, y) => floorAt(x, z, y + .3), near(x, y, z) {
  const R = 1.5, { boxes, posts, leaves } = world.near; if (posts.at(x, z, R).some(c => c.top > y - 1 && Math.hypot(x - c.x, z - c.z) < c.r + R) || leaves.at(x, z, R).some(c => Math.abs(y - c.y) < c.ry + R && Math.hypot(x - c.x, z - c.z) < c.r + R)) return true;
  if (boxes.at(x, z, R).some(b => x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R && y > b.y0 - R - .9 && y < b.y1 + R)) return true; for (const up of [0, .8]) if (world.shapes.push(nearAt.set(x, y + up, z), 1.15)) return true; return false;
} } });
const net = createNet({ guard: cheats, scene, me, baby, wrtb, bird, radio, sector: areas, punch: () => punch.share(), nova: () => nova.share(), slash: () => slash.share(), pistol: () => pistol.share(), domain: () => domain.share(), stick: () => stickAt.share(), powers: () => powers.share(), frozen: () => powers.frozen(), torn: () => plush.share(), ripping: () => plush.ripping(), ride: () => ride.share(vr.S.on), onHorn: p => ride.honk(p), mods, bans, reports, hammer: () => hammers.code(), hidden: () => vent.S.hidden, title: () => staff.S.tag, level: () => xp.level, wear: () => seen(wallet.wear), looks: () => looks.share(seen(wallet.wear)), prop: () => props.share(), owned: () => packItems(wallet.owns), onGift: unwrap, getPose: () => readPose(monkey), shells: coarse ? 2 : 4, onChange: (k, o) => { if (k === 'expelled') { page.toast(`Anti-cheat: ${o.name} is banned for good, and has no perms any more. You can undo it in the owner menu.`); if (vr.S.on) present.note('BANNED', `${o.name} was cheating`); } else if (k === 'fake') { page.toast(`${o.name} says they are the owner, but does not have an owner ID. Nobody sees a title on them.`); } else if (k === 'cheat') { page.toast(o.out ? `Anti-cheat: ${o.name} was ${o.how}. You won't see them for a while.` : `Anti-cheat: ${o.name} was ${o.how}. It is in the owner menu.`); if (vr.S.on) present.note('ANTI-CHEAT', `${o.name}, ${o.how}`); } else if (k === 'bare') { page.toast(`${o.name} wears ${ITEMS[o.item].gives ?? ITEMS[o.item].name}, but has no receipt for it, so only they see it. Did you give it to them? Then give it again.`); } else if (k === 'kicked' || k === 'banned') { $('say').textContent = `${o?.name ?? 'A player'} was ${k}`; if (o?.monkey) { const p = o.monkey.root.position; sound.play('clank', { at: [p.x, p.y + .5, p.z], vol: .5 }); } } else if (k === 'out') { page.toast(net.state.error); os.sfx('bad'); } else if (k) os.sfx(k); hud(); } });
// gifts from the owner: sending them from the coin shop, and getting one
const present = createPresent({ scene, cam, shop });
shop.post = { can: () => bans.isOwner(), players: () => net.state.players.filter(p => !p.me).map(p => ({ id: p.id, name: p.name, fur: p.fur, device: p.device, key: p.device ? '#' + p.device.slice(0, 4) : '' })), send: (id, item, off) => net.gift(id, item, off) };
function unwrap(id, off) { if (off) { if (!wallet.take(id)) return false; page.toast(`The owner took this away: ${ITEMS[id].gives ?? ITEMS[id].name}`); return true; } if (!wallet.give(id)) return false; if (id === 'creator') wallet.toggle(id); page.toast(id === 'creator' ? 'The owner made you a content creator! Your tag is on.' : `The owner gave you a gift: ${ITEMS[id].gives ?? ITEMS[id].name}! Put it on at the equip station in the coin shop.`); if (vr.S.on) present.show(id); sound.play('coin', { vol: .8 }); return true; }
const banmenu = createBanMenu({ scene, world, bans, reports, net, hammers, mods, sound, copy: id => copyId(id).then(ok => { banmenu.S.note = ok ? 'Player ID copied' : 'Could not copy it here. Use the owner menu on the page'; banmenu.draw(); }), say: s => $('say').textContent = s });
const os = createOS({ me, coins: () => wallet.coins, xp, net, baby, staff, voice: () => voice, calm, onExit: () => setUse(false), onSave: save, say: s => $('say').textContent = s, onColor: () => { paint(); clearTimeout(colorT); colorT = setTimeout(save, 250); } });
const pc = buildComputer(scene, os.canvas);
const voice = createVoice({ me, net, sound, monkey, onChange: k => { save(); hud(); if (k === 'on' || k === 'off' && net.state.code) os.sfx(k === 'on' ? 'join' : 'leave'); $('say').textContent = { on: 'Microphone on', off: 'Microphone off', blocked: 'Your browser blocked the microphone', later: 'The microphone is off. Press the microphone button to allow it', missing: 'No microphone was found' }[k] ?? ''; } });
$('mic').onclick = () => { voice.toggle(); $('mic').blur(); };
const toggleSound = () => { me.sound = !me.sound; save(); };
$('snd').onclick = () => { toggleSound(); $('snd').blur(); };
// the radio: buttons on the page while you stand near it, or click the real ones
const rb = [...$('radio').querySelectorAll('button')], nearRadio = () => !using && !vr.S.on && radio.away(P.pos) < 1.75;
rb.forEach((b, i) => b.onclick = () => { radio.press(i); b.blur(); });
radio.onChange = () => { rb.forEach((b, i) => b.setAttribute('aria-pressed', i ? radio.S.on && radio.S.ch === i - 1 : radio.S.on)); rb[0].textContent = radio.S.on ? 'Radio on' : 'Radio off'; if (document.body.classList.contains('radio')) $('say').textContent = radio.S.on ? `Radio: ${radio.names[radio.S.ch]}` : 'Radio off'; }; radio.onChange();
let tapAt = null; canvas.addEventListener('pointerdown', e => { tapAt = using ? null : [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => { if (!tapAt || using || Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) > 8 || vr.S.on || domain.still()) return; mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mouse, cam); if (pal.hit(ray)) pal.pet(); if (shop.click(ray, P.pos) || studio.click(ray)) return; if (roster.near(P.pos) < 2.8) { const h = ray.intersectObject(roster.wall, false)[0]; if (h && h.distance < 7) { roster.click(h.uv); return; } } if (bans.isOwner() && banmenu.near(P.pos) < 2.5) { const h = ray.intersectObject(banmenu.wall, false)[0]; if (h && h.distance < 6) { banmenu.click(h.uv); return; } } if (hammers.S.kind && mods.near(P.pos) > 2.5 && radio.away(P.pos) > 3.5) { hammers.swing(); return; } { const h = ray.intersectObjects([mods.wall, mods.board], false)[0]; if (h && h.distance < 6 && h.object === mods.board && staff.S.in && mods.byBoard(P.pos) < 2.5) { mods.clickTag(h.uv); return; } if (h && h.distance < 6 && h.object === mods.wall && mods.near(P.pos) < 2.5) { mods.click(h.uv); return; } } if (armed() && radio.away(P.pos) > 1.8) { const was = pointing; pointing = true; ability(); pointing = was; return; } if (radio.away(P.pos) > 1.8 && flourish()) return; if (radio.away(P.pos) > 3.5) return; const h = ray.intersectObject(radio.root, true)[0]; let o = h?.object; while (o && o.userData.i == null) o = o.parent; if (o) radio.press(o.userData.i); });
const roster = createRoster({ scene, world, net, staff, voice: () => voice, reports, wallet, me, sound, say: s => $('say').textContent = s });
const kb = buildKeyboard(pc.root, k => os.key({ key: k, shiftKey: false }));
let hudWas = ''; const hud = () => { const n = net.state; const on = voice.S.mic === 'on', mic = $('mic'), now = [on, n.code, n.lost, n.players.length, below(), voice.S.supported].join(); if (now === hudWas) return; hudWas = now; /* it is asked every frame, and rewriting the page that often costs time */ mic.hidden = !(n.code || below()) || !voice.S.supported; mic.textContent = on ? '🎤' : '🎤 off'; mic.setAttribute('aria-pressed', on); $('room').hidden = !n.code; $('list').hidden = !n.code; $('list').textContent = `Players ${n.players.length}`; if (!n.code) setList(false); $('room').textContent = n.lost ? `${roomName(n.code)}, reconnecting…` : `${roomName(n.code)}, ${n.players.length} playing`; };
// the mod menu on the page, for a computer or a phone
const LISTS = ['modlist', 'boardlist', 'abilitylist', 'beastlist', 'wearlist'], mb = mods.BUTTONS.map((b, i) => { const o = document.createElement('button'); o.textContent = b.label; if (b.does) o.style.order = UNLOCKS[b.mod], o.append(Object.assign(document.createElement('small'), { textContent: b.does })); o.onclick = () => { mods.press(i); o.blur(); if (b.mod || b.wear || b.call) $('say').textContent = mods.S.hint; }; $(b.to != null ? 'pagelist' : LISTS[b.page])[b.call ? 'prepend' : 'append'](o); if (b.call) o.className = 'wide'; return o; });
const tb = TAG_BUTTONS.map(b => { const o = document.createElement('button'); o.textContent = b.label; o.onclick = () => { if (mods.wear(b.tag)) $('say').textContent = b.tag ? 'You are wearing ' + b.label : 'You are wearing no tag'; o.blur(); }; $('taglist').append(o); return o; });
const nearMenu = () => !using && !vr.S.on && staff.S.in && mods.near(P.pos) < 1.5, setMenu = on => { mods.S.carry = on && mods.any; if (on) { mods.S.taken = true; setShop(''); setBans(false); setList(false); } mods.onChange(); };
// the shop on the page. The coin buttons for staff are in the mod menu's panel, while you are in the room behind the vent
const nearShop = () => { const k = !using && !vr.S.on && shop.at(P.pos); return k && k !== 'coins' ? k : ''; }, setShop = m => { if (m === page.mode) return; page.show(m); if (m) { setMenu(false); setBans(false); setList(false); } };
// the owner menu on the page
const nearBans = () => !using && !vr.S.on && bans.isOwner() && staff.S.in && banmenu.near(P.pos) < 1.3 && banmenu.near(P.pos) < mods.near(P.pos), setBans = on => { if (!on && !$('bans').hidden) { reports.seen(); drawReports(); } $('bans').hidden = !(on && bans.isOwner()); $('owner').setAttribute('aria-pressed', !$('bans').hidden); if (on) { setMenu(false); setShop(''); setList(false); drawBans(); } else canvas.focus({ preventScroll: true }); };
// the leaderboard on the page
const nearRoster = () => !using && !vr.S.on && !!net.state.code && roster.near(P.pos) < 2.2, setList = on => { if (on === !$('players').hidden) return; $('players').hidden = !on; $('list').setAttribute('aria-pressed', on); if (on) { setMenu(false); setShop(''); setBans(false); drawList(); } else { roster.ask(null); canvas.focus({ preventScroll: true }); } };
const make = (tag, text, more) => Object.assign(document.createElement(tag), { textContent: text ?? '' }, more), knob = (text, name, run) => { const b = make('button', text, { onclick: run }); b.setAttribute('aria-label', name); b.dataset.for = name; return b; };
function fillList(ul, now, rows) { if (ul.dataset.shown === now) return; ul.dataset.shown = now; const at = document.activeElement?.dataset?.for; ul.replaceChildren(...rows()); if (at) [...ul.querySelectorAll('button')].find(b => b.dataset.for === at)?.focus(); } // drawn again only when something changed, and the button you are on stays yours
function drawList() {
  $('meid').textContent = bans.S.id;
  if ($('players').hidden) return; const n = net.state, list = roster.people(), who = roster.S.ask; $('playername').textContent = n.code ? roomName(n.code) : 'Leaderboard'; $('playernote').textContent = roster.S.note || (!n.code ? 'Join a room on the computer to see who is in it.' : n.players.length < 2 ? 'Nobody else is here yet.' : ''); $('why').hidden = !who; $('playerlist').hidden = !!who; if (who) $('whyname').textContent = `Report or block ${who.name}?`;
  fillList($('playerlist'), JSON.stringify([n.code, list]), () => (n.code ? list : []).map(p => {
    const li = make('li'), dot = make('i'), name = make('span', p.name), t = TITLES[p.title]; dot.style.background = p.fur; if (p.loud) dot.className = 'loud'; if (!p.here) li.className = 'gone'; name.append(make('small', [p.me ? 'You' : p.blocked ? 'Blocked' : !p.here ? 'Left the room' : p.muted ? 'Muted' : p.loud ? 'Talking' : '', t?.[0], p.level && `LVL ${p.level}`, p.key].filter(Boolean).join(' · '))); li.append(dot, name);
    if (p.blocked) { li.append(knob('Unblock', `Unblock ${p.name}`, () => roster.block(p, false))); return li; } if (p.here && !p.me) { const b = knob(p.muted ? 'Unmute' : 'Mute', `${p.muted ? 'Unmute' : 'Mute'} ${p.name} ${p.key}`, () => roster.mute(p)); b.setAttribute('aria-pressed', p.muted); li.append(b); } if (!p.me) { const b = knob('Report', `Report ${p.name} ${p.key}`, () => { roster.ask(p); $('whylist').firstElementChild.focus({ preventScroll: true }); }); b.className = 'red'; li.append(b); } return li; }));
}
$('whylist').append(...WHY.map((_, i) => make('button', NAMED[i][0].toUpperCase() + NAMED[i].slice(1), { onclick: () => roster.report(roster.S.ask, i) })), make('button', 'Block them', { id: 'blockone', onclick: () => roster.block(roster.S.ask) })); $('whyx').onclick = () => roster.ask(null); $('playerx').onclick = () => setList(false); $('list').onclick = () => { setList($('players').hidden); $('list').blur(); }; roster.onChange = drawList;
// what players reported, at the top of the owner menu
function drawReports() {
  const list = reports.list, fresh = reports.fresh, text = fresh ? `Owner menu, ${fresh} new` : 'Owner menu'; if ($('owner').textContent !== text) $('owner').textContent = text; if ($('bans').hidden) return; $('repname').textContent = list.length ? `Reports (${list.length})` : 'No reports';
  fillList($('replist'), JSON.stringify(list.map(r => [r, ago(r.at), banmenu.accused(r)])), () => list.map(r => {
    const p = banmenu.accused(r), li = make('li'), name = make('span', r.name + (r.n > 1 ? ` ×${r.n}` : '')), why = make('b', NAMED[r.why]), row = make('div'); why.style.background = WHY[r.why][1]; name.append(why, ...(r.star ? [make('b', 'from a creator', { className: 'star' })] : []), make('small', `${ago(r.at)}, by ${r.by}${r.room ? ' in room ' + r.room : ''}. ${banmenu.status(p)}.`), make('small', reports.say(r))); if (!r.seen) li.className = 'new';
    if (p.here) row.append(knob('Kick', `Kick ${r.name} ${r.id}`, () => banmenu.kick(p))); if (r.device) row.append(knob('Manage', `Manage ${r.name} ${r.id}`, () => banmenu.manage(p))); row.append(knob('Remove', `Remove the report about ${r.name} ${r.id}`, () => { reports.done(r.id); drawReports(); })); li.append(name, row); return li; }));
}
const copyId = id => (navigator.clipboard?.writeText(id) ?? Promise.reject()).then(() => { page.toast('Player ID copied'); return true; }, () => { page.toast('Could not copy. Select it and copy it yourself'); return false; });
function drawBans() {
  drawReports();
  for (const [i, k] of KINDS.entries()) { const o = $('hammerlist').children[i]; o.setAttribute('aria-pressed', hammers.S.kind === k); o.textContent = hammers.S.kind === k ? 'Put away' : NAMES[k]; } $('bannote').textContent = banmenu.S.note; if ($('bans').hidden) return;
  $('myid').textContent = bans.S.id; $('guard').textContent = bans.S.guard ? 'Anti-cheat is on' : 'Anti-cheat is off'; $('guard').setAttribute('aria-pressed', bans.S.guard);
  const p = banmenu.managed(); for (const [i, [k]] of OWNED.entries()) $('powlist').children[i].setAttribute('aria-pressed', mods.on[k]); for (const k of ['myids', 'powname', 'powlist', 'repname', 'guard', 'replist', 'hammerlist', 'banfind', 'banlist']) $(k).hidden = !!p; $('manage').hidden = !p; if (p) { $('bannone').hidden = true; drawPlayer(p); return; }
  const list = banmenu.people($('banfind').value); fillList($('banlist'), JSON.stringify(list.map(p => [p, banmenu.status(p)])), () => list.map(p => {
    const li = make('li'), who = make('span', p.name); who.append(make('small', banmenu.status(p) + (p.key ? ' #' + p.key : ''))); li.append(who); if (p.here) li.append(knob('Kick', `Kick ${p.name} ${p.key}`, () => banmenu.kick(p))); li.append(knob('Manage', `Manage ${p.name} ${p.key}`, () => banmenu.manage(p))); return li; }));
  $('bannone').hidden = !!list.length; $('bannone').textContent = $('banfind').value ? 'No player with that name. You can also paste a player ID.' : 'Nobody here yet. Join a room first.';
}
// one player in the owner menu: how long to ban them, kick them, and what to take
function drawPlayer(p) {
  const own = banmenu.items(p), sure = Date.now() < banmenu.S.sure, group = (title, ...all) => { const d = make('div', '', { className: 'grid' }); d.append(...all); return [make('h3', title), d]; }, act = (text, run, can = true, cls = '') => Object.assign(knob(text, `${text}, ${p.name}`, () => run(banmenu.managed() ?? p)), { disabled: !can, className: cls });
  fillList($('manage'), JSON.stringify([p, banmenu.status(p), own, sure, bans.S.free.has(p.device)]), () => { const name = make('h3', p.name + ' ', { className: 'who' }); name.append(make('small', banmenu.status(p) + (p.key ? ' #' + p.key : ''))); return [act('Back', () => banmenu.manage(null)), name, ...(p.device ? [] : [make('p', 'They have no id yet, so you can only kick them.')]), ...(p.device ? [make('p', 'Player ID: ' + p.device, { className: 'pid' }), act('Copy player ID', p => copyId(p.device), true, 'blue')] : []),
    ...group('Ban for', ...LENGTHS.map(d => act(d ? lasting(d) : 'Permanent', p => banmenu.ban(p, d), !!p.device, 'red')), act('Kick', p => banmenu.kick(p), p.here, 'blue'), ...(p.banned || p.name === 'UNKNOWN' && !bans.S.free.has(p.device) ? [act('Unban', p => banmenu.unban(p), true, 'green')] : []), ...(!p.banned && bans.S.free.has(p.device) ? [act('Copy unban link', () => navigator.clipboard.writeText(liftLink(bans.S.order)).then(() => page.toast('Link copied. Send it to them: their game works again when they open it.'), () => page.toast('Could not copy the link')), true, 'green')] : [])),
    ...group('Perms and items', act('Make admin', p => banmenu.grant(p, 'admin'), !!p.device && p.rank !== 'admin', 'green'), act('Make beta tester', p => banmenu.grant(p, 'tester'), !!p.device && p.rank !== 'tester', 'green'), act('Remove perms', p => banmenu.perms(p), !!p.device && !p.barred, 'red wide'), act(sure ? 'Press again to remove all' : 'Remove all items', p => banmenu.wipe(p), !!p.device, sure ? 'sure wide' : 'red wide')),
    ...(p.here ? own.length ? group('Remove one item', ...own.map(id => act(banmenu.thing(id), p => banmenu.strip(p, id)))) : [make('p', 'They have no items.')] : [make('p', 'You can remove single items while they are in your room.')])]; });
}
for (const k of KINDS) { const o = document.createElement('button'); o.onclick = () => { hammers.take(hammers.S.kind === k ? '' : k); o.blur(); }; $('hammerlist').append(o); } for (const [k, name] of OWNED) { const o = document.createElement('button'); o.textContent = name; o.onclick = () => { const text = mods.power(k); o.blur(); if (mods.on[k]) setBans(false); if (text) page.toast(text); drawBans(); }; $('powlist').append(o); } $('mycopy').onclick = () => { copyId(bans.S.id); $('mycopy').blur(); }; $('mecopy').onclick = () => { copyId(bans.S.id); $('mecopy').blur(); }; $('guard').onclick = () => { banmenu.watchful(); $('guard').blur(); }; banmenu.onChange = drawBans; $('banfind').oninput = drawBans; $('banfind').onfocus = () => { keys.clear(); jumpHeld = false; }; $('banfind').onkeydown = e => { if (e.code === 'Escape') setBans(false); }; $('banx').onclick = () => setBans(false); $('owner').onclick = () => { setBans($('bans').hidden); $('owner').blur(); };
$('swing').onclick = () => { hammers.swing(); $('swing').blur(); }; $('stow').onclick = () => { hammers.take(''); $('stow').blur(); };
const gifts = [['coins', `+${GIFT} coins`], ['all', 'Every cosmetic']].map(([k, text]) => { const o = document.createElement('button'); o.textContent = text; o.onclick = () => { if (shop.gift(k)) $('say').textContent = k === 'all' ? 'You have every cosmetic' : `You have ${wallet.coins} coins`; o.blur(); }; $('coinlist').append(o); return [k, o]; });
shop.onChange = () => { page.draw(); $('giftcoins').textContent = `You have ${wallet.coins.toLocaleString('en-US')} coins.`; for (const [k, o] of gifts) o.disabled = !shop.mayGift(k) || k === 'all' && shop.hasAll(); };
mods.onChange = () => { $('shift').hidden = !mods.him() || mods.S.vr; if (!mods.S.shifted) $('shift').textContent = 'Shift (B)'; $('owner').hidden = !bans.isOwner(); if (!bans.isOwner() && !$('bans').hidden) setBans(false); $('mods').hidden = !mods.S.carry || mods.S.vr; $('menu').hidden = !mods.S.taken; $('menu').textContent = mods.only ? 'Monsters' : staff.tester ? 'Beta menu' : 'Mods'; $('menu').title = (mods.only ? 'Monsters' : staff.tester ? 'Beta menu' : 'Mod menu') + ' (G)'; tb.forEach((o, i) => { const k = TAG_BUTTONS[i].tag; o.disabled = !staff.may(k); o.setAttribute('aria-pressed', !o.disabled && staff.S.tag === k); }); $('menu').setAttribute('aria-pressed', mods.S.carry); $('modhint').textContent = mods.S.hint || 'Press a mod to switch it on.'; mb.forEach((o, i) => { const k = mods.BUTTONS[i].mod; o.hidden = !mods.mine(mods.BUTTONS[i]); if (k) { const off = mods.shut(mods.BUTTONS[i]); o.setAttribute('aria-pressed', mods.on[k] && !off); if (mods.BUTTONS[i].does) { o.classList.toggle('locked', off); o.lastElementChild.textContent = off ? `Player level ${UNLOCKS[k]}` : mods.BUTTONS[i].does; } } else if (mods.BUTTONS[i].wear) { const id = mods.BUTTONS[i].wear; o.disabled = !wallet.owns(id); o.setAttribute('aria-pressed', wallet.wears(id)); } else if (mods.BUTTONS[i].call) { o.textContent = mods.BUTTONS[i].label; o.setAttribute('aria-pressed', bird.mine); } else if (mods.BUTTONS[i].to != null) { o.textContent = mods.BUTTONS[i].label; o.setAttribute('aria-pressed', mods.BUTTONS[i].to === mods.S.page); } }); LISTS.forEach((k, i) => { $(k).hidden = i !== mods.S.page; }); $('mods').classList.toggle('big', mods.S.page === 3); $('modname').textContent = ['Mod menu', 'Soundboard', PAGES[2], PAGES[3], staff.tester ? 'Beta cosmetics' : PAGES[4]][mods.S.page]; }; $('menu').onclick = () => { setMenu(!mods.S.carry); $('menu').blur(); }; $('modx').onclick = () => { setMenu(false); canvas.focus({ preventScroll: true }); };
function setUse(on) {
  using = on; jumpHeld = false; if (on) { setMenu(false); setShop(''); setBans(false); setList(false); } keys.clear(); stick.set(0, 0, 0); nub.style.transform = ''; drags.clear(); if (on) ride.off(); document.body.classList.toggle('pc', on); if (on && look) setLook(false); canvas.style.cursor = ''; canvas.focus({ preventScroll: true });
  if (on) { if (os.S.phase === 'desk') os.open(net.state.code ? 'online' : 'welcome'); const d = tmp.copy(pc.centre).sub(P.pos); P.yaw = Math.atan2(d.x, d.z); C.yaw = P.yaw + Math.PI; C.pitch = .22; }
}
const nearPC = () => P.mode === 'ground' && Math.hypot(P.pos.x - pc.front.x, P.pos.z - pc.front.z) < 1.25;
$('use').onclick = () => nearShop() ? setShop(nearShop()) : nearBans() ? setBans(true) : nearMenu() ? setMenu(true) : nearRoster() ? setList(true) : nearPC() ? setUse(true) : cuddle() || lift(); $('exit').onclick = () => setUse(false);
const ray = new T.Raycaster(), mouse = new T.Vector2();
const spot = e => { mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mouse, cam); const h = ray.intersectObject(pc.screen)[0]; return h ? [h.uv.x * 640, (1 - h.uv.y) * 480] : null; };
let lastSpot = [-9, -9];
canvas.addEventListener('pointerdown', e => { if (!using) return; const p = spot(e); if (!p) { const h = ray.intersectObjects(kb.solids, false)[0]; if (h?.object === kb.caps) { kb.press(h.instanceId); return; } if (h) { slide = kb.root.getWorldPosition(new T.Vector3()).sub(h.point); slideAt.set(new T.Vector3(0, 1, 0), -h.point.y); return; } } if (p || os.S.phase !== 'desk') os.down(...(p ?? [-9, -9])); });
let slide = null; const slideAt = new T.Plane();
canvas.addEventListener('pointermove', e => { if (!using) return; const p = spot(e);
  if (slide) { const q = ray.ray.intersectPlane(slideAt, new T.Vector3()); if (q) { pc.root.worldToLocal(q.add(slide)); kb.root.position.set(clamp(q.x, -.22, -.02), kb.root.position.y, clamp(q.z, .41, .48)); } return; }
  if (p) lastSpot = p; canvas.style.cursor = os.move(...(p ?? (os.S.drag ? lastSpot : [-9, -9]))) ? 'pointer' : 'default'; });
canvas.addEventListener('pointerup', e => { if (slide) { slide = null; return; } if (using) os.up(...(spot(e) ?? [-9, -9])); }); canvas.addEventListener('pointercancel', () => { slide = null; os.up(-9, -9); });
const stage = new T.Scene(), stageCam = new T.PerspectiveCamera(28, 192 / 272, .1, 20), shot = document.createElement('canvas'); shot.width = 288; shot.height = 408; stage.background = new T.Color(0x7fc4e8);
stage.add(new T.HemisphereLight(0xeaf6ff, 0x7d8a60, 2)); { const l = new T.DirectionalLight(0xfff4e0, 2.6); l.position.set(1.5, 2.5, 3); stage.add(l); }
function preview(dt) { // a second monkey turning on the Colors window, drawn off to the side and copied to the screen
  if (!twin) { twin = spawnMonkey(coarse ? 3 : 7); twin.lighten(.011); twin.setColor(me.fur, me.skin); clothe(); stage.add(twin.root); }
  const r = twin.root; r.rotation.y = calm ? .3 : Math.sin(P.t * .7) * .75; r.updateMatrixWorld(true); for (const a of twin.arms) { r.localToWorld(a.target.copy(a.rest)); a.dir.copy(a.along).applyQuaternion(r.quaternion); a.nor.copy(a.palm).applyQuaternion(r.quaternion); a.curl = .12; } twin.mouth = monkey.mouth; twin.solve(dt); twin.face(dt);
  stageCam.position.set(0, .62, 3.7); stageCam.lookAt(0, .5, 0); const q = renderer.getPixelRatio(), w = Math.min(shot.width, canvas.width), h = Math.min(shot.height, canvas.height);
  renderer.setViewport(0, 0, w / q, h / q); renderer.setScissor(0, 0, w / q, h / q); renderer.setScissorTest(true); renderer.render(stage, stageCam); shot.getContext('2d').drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, shot.width, shot.height); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); os.S.preview = shot;
}
function computer(dt) {
  osT += dt; prevT += dt; const away = P.pos.distanceTo(pc.root.position), every = using || vr.S.on && away < 3 ? .03 : away < 6 ? .25 : 2;
  kb.update(dt); if (vr.S.on) os.S.preview = null;
  if (using && os.S.phase === 'desk' && os.S.win === 'color' && prevT > .05) { preview(prevT); prevT = 0; }
  if (osT >= every) { os.S.far = every > 1; os.draw(osT); pc.tex.needsUpdate = true; osT = 0; }
  document.body.classList.toggle('radio', nearRadio() && baby.mine === null && !nearBaby() && !nearWrtb()); { const s = nearShop(), w = nearBans() && $('bans').hidden, l = nearRoster() && $('players').hidden, m = !w && nearMenu() && !mods.S.carry, d = nearPC(); $('use').hidden = using || vr.S.on || !(s && !page.mode || w || m || l || d || baby.mine !== null || nearBaby() || wrtb.mine || nearWrtb()); $('use').textContent = s ? s === 'shop' ? 'Open the coin shop' : s === 'tree' ? 'Open the tech tree' : 'Equip cosmetics' : w ? 'Open owner menu' : m ? mods.byBoard(P.pos) < 1.5 ? 'Pick your tag' : 'Open mod menu' : l ? 'Open leaderboard' : d ? 'Use computer' : baby.mine !== null || nearBaby() ? `${baby.mine !== null ? 'Put down' : 'Pick up'} ${baby.name || 'the baby'} (E)` : `${wrtb.mine ? 'Put down' : 'Pick up'} ${WRTB} (E)`; if (page.mode && s !== page.mode) setShop(s); } useMix += ((using ? 1 : 0) - useMix) * (calm ? 1 : 1 - Math.exp(-dt * 5)); if (useMix < .002) useMix = 0;
  monkey.root.visible = vr.S.on ? !punch.S.down : useMix < .35 && (!!seated() || look || useMix || !(C.d < .6)); if (net.state.code) hud(); if (!useMix) return;
  const f = Math.tan(cam.fov * Math.PI / 360), d = Math.max(.29 / f, .36 / f / cam.aspect), k = useMix * useMix * (3 - 2 * useMix); // the whole screen stays in view on any window shape
  camTo.position.copy(pc.centre).addScaledVector(pc.normal, d); camTo.lookAt(pc.centre); cam.position.lerp(camTo.position, k); cam.quaternion.slerp(camTo.quaternion, k);
}
const camTo = new T.PerspectiveCamera();

// ---- physics
const floorAt = (x, z, y) => { let h = ground(x, z); for (const b of world.near.boxes.at(x, z)) if (b.y1 < y + .16 && b.y1 > h && x > b.x0 - .04 && x < b.x1 + .04 && z > b.z0 - .04 && z < b.z1 + .04) h = b.y1; for (const c of world.near.posts.at(x, z)) if (c.top < y + .16 && c.top > h && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + .04) ** 2) h = c.top; return world.shapes.floor(x, z, y, h); };
// The height of the lowest ceiling, or top of a doorway, above a spot, for the tall ones
const roofAt = (x, z, y) => { let h = 1e9; for (const b of world.near.boxes.at(x, z)) if (b.y0 > y + .95 && b.y0 < h && x > b.x0 - .12 && x < b.x1 + .12 && z > b.z0 - .12 && z < b.z1 + .12) h = b.y0; return h; }; sector.skins.S.roof = roofAt;
// Walls and furniture: the monkey is an upright shape TALL high and WIDE around.
let TALL = 1.1, WIDE = .24; const room = () => { TALL = ride.S.jet ? OPEN : ride.S.on ? high() : 1.1; WIDE = ride.S.on ? GIRTH : .24; }; // on the tractor you take up more room
function walls() {
  for (const b of world.near.boxes.at(P.pos.x, P.pos.z, WIDE + .6)) {
    if (b.low && sector.skins.S.big > 1.4) continue; // a giant steps over a fence
    if (P.pos.y > b.y1 - .13 || P.pos.y + TALL < b.y0) continue; const nx = clamp(P.pos.x, b.x0, b.x1), nz = clamp(P.pos.z, b.z0, b.z1); let dx = P.pos.x - nx, dz = P.pos.z - nz, d = Math.hypot(dx, dz); if (d >= WIDE) continue;
    const up = P.pos.y + TALL - b.y0; if (up < .3 && P.mode !== 'climb' && P.pos.y - up > floorAt(P.pos.x, P.pos.z, P.pos.y) - .01) { P.pos.y -= up; if (P.vel.y > 0) P.vel.y = 0; continue; } // bumped its head
    let out = WIDE - d; if (d < 1e-6) { const s = [[P.pos.x - b.x0, -1, 0], [b.x1 - P.pos.x, 1, 0], [P.pos.z - b.z0, 0, -1], [b.z1 - P.pos.z, 0, 1]].sort((m, n) => m[0] - n[0])[0]; dx = s[1]; dz = s[2]; out += s[0]; } else { dx /= d; dz /= d; }
    P.pos.x += dx * out; P.pos.z += dz * out; const vn = P.vel.x * dx + P.vel.z * dz; if (vn < 0) { P.vel.x -= vn * dx; P.vel.z -= vn * dz; }
  }
}
// Jumping again in the air next to a wall kicks off it. The same wall works once, so you need two to get up.
function wallJump() {
  for (const b of world.near.boxes.at(P.pos.x, P.pos.z)) {
    if (b === P.wall || b.y1 < P.pos.y + .1 || b.y0 > P.pos.y + .8 || b.y1 - b.y0 < 1.2) continue; const dx = P.pos.x - clamp(P.pos.x, b.x0, b.x1), dz = P.pos.z - clamp(P.pos.z, b.z0, b.z1), d = Math.hypot(dx, dz); if (d > .42 || d < .01) continue;
    jumpBuf = 0; P.wall = b; P.vel.set(dx / d * 3.5, 5.6, dz / d * 3.5); P.yaw = Math.atan2(dx, dz); P.kick = .3; return;
  }
}
const hops = dt => Math.max(1, Math.ceil(dt / .017 - 1e-6), ride.S.jet ? Math.ceil(dt * Math.abs(ride.S.speed) / .25) : 0); // in how many small steps you move: never so far at once that a fast jet goes through a wall
const wish = v(), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function move(dt) {
  let ix = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + stick.x, iz = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) + stick.z;
  if (punch.S.down || domain.still() || powers.still()) { ix = iz = 0; jumpBuf = 0; if (P.mode === 'climb') P.mode = 'air'; }
  const drives = ride.S.on, jet = ride.S.jet, soar = drives && (ride.S.wings || jet), x0 = P.pos.x, z0 = P.pos.z; room(); if (drives) { if (jumpBuf > 0) { jumpBuf = 0; if (!soar) ride.horn(); } ride.drive(dt, clamp(iz, -1, 1), clamp(ix, -1, 1), keys.has('s') || vr.S.on, mods.speed, vr.S.on); ix = iz = 0; if (!vr.S.on) P.yaw = ride.S.yaw; }
  const mag = Math.min(1, Math.hypot(ix, iz)), fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw);
  wish.set(fx * iz - fz * ix, 0, fz * iz + fx * ix); if (mag > .05) wish.normalize().multiplyScalar(mag); else wish.set(0, 0, 0);
  jumpBuf -= dt; P.coolT -= dt; const jump = jumpBuf > 0;
  if (P.mode === 'climb') {
    const c = P.tree, below = c.deck ? c.deck - P.pos.y : -9, off = below > -9 ? Math.atan2(P.pos.x - c.x, P.pos.z - c.z) - c.hole : 0;
    if (iz > 0 && below > .05 && below < 1.6) { const d = Math.atan2(Math.sin(off), Math.cos(off)), t = d - Math.sign(d) * Math.min(Math.abs(d), 3.2 * dt); P.pos.x = c.x + Math.sin(c.hole + t); P.pos.z = c.z + Math.cos(c.hole + t); if (Math.abs(t) > .3 && below < TALL + .15) iz = 0; } // go around to the hole in the deck
    if (iz > 0 && below <= .05 && below > -.1) { const s = Math.sin(off) < 0 ? -1 : 1, h = c.hole; P.mode = 'air'; P.coolT = 1; P.vel.set(Math.cos(h) * s * 2.1, 3, -Math.sin(h) * s * 2.1); return; } // and hop onto the boards
    const up = iz * 1.9, side = ix; let a = Math.atan2(P.pos.x - c.x, P.pos.z - c.z) + side * 1.5 / (c.r + .3) * dt;
    P.pos.y += up * dt; const R = c.r + .27; P.pos.x = c.x + Math.sin(a) * R; P.pos.z = c.z + Math.cos(a) * R; P.yaw = turn(P.yaw, a + Math.PI, Math.min(1, dt * 12)); P.vel.set(Math.cos(a) * side * 1.5, up, -Math.sin(a) * side * 1.5);
    if (P.pos.y > c.climbTo) P.pos.y = c.climbTo;
    const g = ground(P.pos.x, P.pos.z);
    if (P.pos.y > c.top - .35) { P.mode = 'air'; P.vel.set(-Math.sin(a) * 1.7, 3.4, -Math.cos(a) * 1.7); P.coolT = .7; }
    else if (jump) { jumpBuf = 0; P.mode = 'air'; const o = iz < -.3 || !iz ? 4 : 3; P.vel.set(Math.sin(a) * o, 5, Math.cos(a) * o); P.yaw = a; P.coolT = .45; P.wall = null; }
    else if (P.pos.y < g && up <= 0) { P.pos.y = g; P.mode = 'ground'; P.coolT = .4; }
    else if (P.pos.y < g) P.pos.y = g;
    return;
  }
  const y0 = P.pos.y, fly = P.fly = mods.has('fly') && !drives && !punch.S.down && !domain.still() && !powers.still() && (P.fly || jumpHeld && P.mode !== 'swim' || jumpHeld && P.pos.y > WATER - .7); if (fly) { jumpBuf = 0; P.mode = 'air'; P.coolT = .2; }
  const swim = !fly && !soar && swimKeys(P, wish, keys.has('s'), jump, dt); if (swim) jumpBuf = Math.min(jumpBuf, .05); P.kick = Math.max(0, (P.kick || 0) - dt); // kick: just jumped off a wall, so it carries you
  const g0 = P.mode === 'ground', fast = mods.speed * sector.pace, top = (keys.has('s') && !fly ? 5.4 : 3.1) * fast * (fly ? 1.8 : 1), k = 1 - Math.exp(-dt * (!g0 ? 2.2 : frost.slip(P.pos) ? 1.5 : 9)); // you slide on the ice of Level 5
  if (g0) P.wall = null;
  if (fly) { const e = 1 - Math.exp(-dt * 6); P.vel.x = lerp(P.vel.x, wish.x * top, e); P.vel.z = lerp(P.vel.z, wish.z * top, e); P.vel.y = lerp(P.vel.y, P.pos.y > (dream.S.in ? 1e3 : 30) ? -1 : ((jumpHeld ? 1 : 0) - (keys.has('s') ? 1 : 0) - (coarse && !jumpHeld ? .35 : 0)) * 4.5 * fast, e); }
  else if (!swim && !drives && !P.kick && (g0 || mag > .05)) { P.vel.x = lerp(P.vel.x, wish.x * top, k); P.vel.z = lerp(P.vel.z, wish.z * top, k); }
  if (mag > .05 && !P.kick) P.yaw = turn(P.yaw, Math.atan2(wish.x, wish.z), 1 - Math.exp(-dt * 9));
  if (soar) { // the owner's tractor with its wings out: it hangs in the air, and Space or the right stick moves it up and down
    const R = ride.S, roof = roofAt(P.pos.x, P.pos.z, P.pos.y), tall = jet ? OPEN : high(); P.mode = 'air'; let up = vr.S.on ? stick.y : (jumpHeld ? 1 : 0) - (keys.has('s') ? 1 : 0) - (coarse && !jumpHeld ? jet ? .1 : .3 : 0); if (R.rise > 0) { R.rise -= dt; up = Math.max(up, jet ? .3 : .5); } let want = up * (jet ? (vr.S.on ? JET.vr : JET).climb * (tight(P.pos.x, P.pos.z, P.pos.y) ? .35 : 1) : 3.2); if (P.pos.y > (dream.S.in ? 1e3 : jet ? JET.ceiling : 30)) want = Math.min(want, -1); P.vel.y = lerp(P.vel.y, want, 1 - Math.exp(-dt * 4)); P.vel.y = Math.min(P.vel.y, Math.max(0, (roof - tall - .03 - P.pos.y) / dt)); // not into the ceiling
  } else if (fly) { /* no falling */ } else if (g0 && jump) { jumpBuf = 0; P.vel.y = 5.4 * (1 + .2 * mods.longer); P.mode = 'air'; } else if (P.mode === 'air') { P.vel.y -= 13 * mods.gravity * dt; if (drives && ride.S.soft) P.vel.y = Math.max(P.vel.y, -2.6); if (jump && mods.has('platforms')) { jumpBuf = 0; P.vel.y = Math.min(0, P.vel.y); mods.place(0, P.pos.x, P.pos.y, P.pos.z, .45, 6); } else if (jump) wallJump(); }
  P.pos.addScaledVector(P.vel, dt);
  bound(P.pos); walls(); if (world.shapes.body(P.pos, TALL, WIDE - .02, P.vel) && P.vel.y > 0) P.vel.y = 0;
  for (const c of world.near.posts.at(P.pos.x, P.pos.z, WIDE + .6)) {
    const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz) || .001, R = c.r + WIDE; if (d > R || P.pos.y > c.top - .13 || jet && c.top > 500 && P.pos.y > 14) continue; /* the far trees have no top, but a jet flies over them */
    const into = -(wish.x * dx + wish.z * dz) / d;
    if (c.climbTo && !monkey.armless && into > .45 && P.coolT < 0 && P.pos.y < c.climbTo) { P.mode = 'climb'; P.tree = c; P.pos.y += .05; }
    P.pos.x = c.x + dx / d * R; P.pos.z = c.z + dz / d * R; const vn = (P.vel.x * dx + P.vel.z * dz) / d; if (vn < 0) { P.vel.x -= vn * dx / d; P.vel.z -= vn * dz / d; }
  }
  const f = Math.max(floorAt(P.pos.x, P.pos.z, P.mode === 'air' ? Math.max(P.pos.y, y0) : P.pos.y), soar && deep(P.pos.x, P.pos.z) > 0 ? WATER + .03 : -1e9); // with wings it stays above the water
  if (jet) { const was = ride.S.speed, went = Math.hypot(P.pos.x - x0, P.pos.z - z0) / dt; ride.bumped(); if (went < Math.abs(ride.S.speed) * .6) ride.S.speed *= .8; /* the edge of a level holds it back */ if (was - ride.S.speed > 4 && crash < 0) { crash = .6; sound.play('clank', { vol: .5, rate: .7 }); } } else if (drives) ride.bumped(); if (swim) { if (P.pos.y < f) { P.pos.y = f; P.vel.y = Math.max(0, P.vel.y); if (f > WATER - .5) P.mode = 'ground'; } return; }
  if (P.mode === 'air') { P.pos.y = Math.max(P.pos.y, ground(P.pos.x, P.pos.z)); /* flying up along a steep slope */ if (P.pos.y <= f && P.vel.y <= 0) { P.squash = Math.min(.17, -P.vel.y * .024); P.pos.y = f; P.vel.y = 0; P.mode = 'ground'; P.fly = false; } }
  else if (P.mode === 'ground') { if (P.pos.y - f > .28) P.mode = 'air'; else P.pos.y = f; }
}

// ---- body and hands
const H = v(), Q = v(), fwd = v(), side = v(), tmp = v(), ground3 = v(0, -1, 0); let lastStep = 0;
function animate(dt) {
  if (punch.S.down) { P.t += dt; punch.flop(monkey, P, dt); return; } // knocked over
  P.t += dt; const sp = Math.hypot(P.vel.x, P.vel.z), B = monkey.bones, climb = P.mode === 'climb', swim = P.mode === 'swim', air = P.mode === 'air' || swim, k = r => 1 - Math.exp(-dt * r);
  fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)); side.set(fwd.z, 0, -fwd.x); // side = the monkey's own left
  const drives = ride.S.on; P.sit = lerp(P.sit || 0, drives ? 1 : 0, k(9)); lookMix += ((look && P.mode === 'ground' && !drives ? 1 : 0) - lookMix) * k(7);
  const long = mods.longer; // long arms: hands further out, and the body rides higher
  for (const [i, h] of hands.entries()) {
    h.a.stretch = long > 0; h.a.elbow = drives ? -1.1 : undefined; // elbows down at the steering wheel
    const other = hands[1 - i], seat = seated();
    if (seat && !seat.still) { sitsIn().grip(i, h.sx, H, h.dirTo, h.norTo); h.mode = 'seat'; h.u = 1; h.pos.lerp(H, k(seat.eat ? 9 : 14)); h.a.curl = seat.driver ? .9 : seat.eat ? .3 : .15; } else if (drives) { grip(P.pos, ride.S.yaw, ride.S.steer, h.sx, H, h.dirTo, h.norTo); jets.turn(monkey.ride, P.pos, ride.S.yaw, H, h.dirTo, h.norTo); h.mode = 'seat'; h.u = 1; h.pos.addScaledVector(P.vel, dt); h.pos.lerp(H, k(24)); h.a.curl = .85; } else if (climb) {
      const c = P.tree, a = Math.atan2(P.pos.x - c.x, P.pos.z - c.z) + h.sx * -Math.min(.75, .2 / c.r), reach = v(c.x + Math.sin(a) * (c.r + .045), P.pos.y + .86 + clamp(P.vel.y, -1, 1) * .16, c.z + Math.cos(a) * (c.r + .045));
      if (h.mode !== 'climb' || (h.u >= 1 && other.u > .55 && h.pos.distanceTo(reach) > .26 + i * .02)) { h.mode = 'climb'; h.from.copy(h.pos); h.to.copy(reach); h.u = 0; h.dur = .17; h.arc = v(Math.sin(a), 0, Math.cos(a)).multiplyScalar(.09); h.dirTo.set(0, 1, 0); h.norTo.set(-Math.sin(a), 0, -Math.cos(a)); }
      h.a.curl = .45;
    } else if (swim) { // breaststroke: reach out, sweep round and back
      const u = P.t * (1.1 + sp * .55) % 1, a = u < .35 ? u / .35 : 1, b = u < .35 ? 0 : (u - .35) / .65; h.mode = 'swim'; h.u = 1;
      const out = lerp(lerp(.2, .14, a), .5, Math.sin(b * Math.PI)), ahead = lerp(lerp(.12, .56, a), .1, b); H.copy(P.pos).addScaledVector(side, h.sx * out).addScaledVector(fwd, ahead); H.y += .46 - .12 * Math.sin(b * Math.PI); h.pos.addScaledVector(P.vel, dt); h.pos.lerp(H, k(14));
      h.dirTo.copy(fwd).addScaledVector(side, h.sx * .5 * b); h.norTo.copy(side).multiplyScalar(h.sx * b).add(ground3).addScaledVector(fwd, -b); h.a.curl = .15;
    } else if (air) {
      const rise = clamp(P.vel.y * .2, -1, 1); h.mode = 'air'; h.u = 1; const s = Math.sin(P.t * 9 + i * 2) * .02;
      H.copy(P.pos).addScaledVector(side, h.sx * lerp(.52, .40, rise * .5 + .5)).addScaledVector(fwd, lerp(.32, -.05, rise * .5 + .5)); if (long) H.addScaledVector(side, h.sx * .35 * long); H.y += P.h + lerp(.42, .0, rise * .5 + .5) + s;
      h.pos.addScaledVector(P.vel, dt); h.pos.lerp(H, k(11)); h.dirTo.copy(side).multiplyScalar(h.sx * .7).addScaledVector(fwd, .6); h.dirTo.y = -.3; h.norTo.copy(ground3).addScaledVector(fwd, .2); h.a.curl = .35;
    } else {
      const stride = clamp(.16 + sp * .1, .16, .5), dur = clamp(.24 - sp * .022, .12, .24);
      H.copy(P.pos).addScaledVector(side, h.sx * lerp(.30, .24, clamp(sp / 5, 0, 1)) * (1 + .6 * long)).addScaledVector(fwd, .10 + sp * .012);
      tmp.copy(h.pos).sub(H); tmp.y = 0; const off = tmp.length(), behind = sp > .2 ? -(tmp.x * P.vel.x + tmp.z * P.vel.z) / sp : off;
      const need = h.mode !== 'ground' || h.u >= 1 && (behind > stride * .5 || off > stride + .12) && (other.u > .62 || off > stride + .3) && P.t - lastStep > dur * .5;
      if (need) { h.mode = 'ground'; lastStep = P.t; h.from.copy(h.pos); h.u = 0; h.dur = dur; h.arc = v(0, .05 + Math.min(.13, sp * .03), 0); }
      if (h.u < 1) { h.to.copy(H).addScaledVector(P.vel, h.dur * (1 - h.u)); if (sp > .2) h.to.addScaledVector(P.vel, stride * .5 / sp); h.to.y = floorAt(h.to.x, h.to.z, P.pos.y + .1) + .032; if (h.to.y < P.pos.y - .3) h.to.y = P.pos.y - .3; h.dirTo.copy(fwd).addScaledVector(side, h.sx * .28); h.norTo.copy(ground3); }
      h.a.curl = h.u < 1 ? .5 * Math.sin(h.u * Math.PI) : 0;
    }
    if (h.u < 1) { h.u = Math.min(1, h.u + dt / h.dur); const e = h.u * h.u * (3 - 2 * h.u); h.pos.lerpVectors(h.from, h.to, e).addScaledVector(h.arc, Math.sin(e * Math.PI)); }
    h.dir.lerp(h.dirTo, k(16)).normalize(); h.nor.lerp(h.norTo, k(16)).normalize();
  }
  const [l, r] = hands, lift = h => h.u < 1 ? Math.sin(h.u * Math.PI) : 0, breath = calm ? 0 : Math.sin(P.t * 1.9) * .006;
  P.squash *= Math.exp(-dt * 8);
  let hT = climb ? .16 : air ? .15 : .115 + .42 * long + (lift(l) + lift(r)) * Math.min(.04, sp * .012) - P.squash + breath;
  if (drives) hT = SEAT.y + breath; else if (!climb && !air) for (const h of hands) if (h.u >= 1) { // stay low enough for planted hands to touch the ground
    const f = .44 * Math.sin(P.lean), d = Math.hypot(h.pos.x - P.pos.x - side.x * h.sx * .165 - fwd.x * f, h.pos.z - P.pos.z - side.z * h.sx * .165 - fwd.z * f);
    hT = Math.min(hT, h.pos.y - P.pos.y + Math.sqrt(Math.max(.1, .305 * (1 + .75 * long) ** 2 - d * d)) - .44 * Math.cos(P.lean));
  }
  hT = Math.max(hT, .01);
  { const w = climb || air ? 14 : 20, x = P.h - hT, e = Math.exp(-dt * w), j = ((P.hv ||= 0) + w * x) * dt; P.h = hT + (x + j) * e; P.hv = (P.hv - w * j) * e; } // like a soft spring: the body never jumps up or down when a hand lands
  P.lean = lerp(P.lean, drives ? .1 : climb ? .02 : swim ? .3 + sp * .16 : air ? clamp(.28 - P.vel.y * .05, -.1, .5) : Math.min(.42, sp * .085) + P.squash * 1.6, k(9));
  P.roll = lerp(P.roll, air ? 0 : (lift(l) - lift(r)) * -.1 * Math.min(1, .3 + sp * .3), k(12)); P.twist = lerp(P.twist, air ? 0 : (lift(r) - lift(l)) * .16 * Math.min(1, sp * .4), k(12));
  const m = lookMix, root = monkey.root; root.position.copy(P.pos).addScaledVector(fwd, SEAT.z * P.sit); root.position.y += lerp(P.h, .2 + breath, m); root.rotation.set(0, P.yaw, 0);
  const lean = P.lean * (1 - m); B.hips.rotation.set(lean * .75, P.twist * .5, P.roll); B.chest.rotation.set(lean * .35, P.twist, P.roll * .5); { const j = monkey.ride?.lean; if (j) { B.hips.rotation.x += j.pitch; B.hips.rotation.z += j.roll; } } // the pilot banks with the jet
  const hy = look ? 0 : clamp(Math.atan2(Math.sin(C.yaw + Math.PI - P.yaw), Math.cos(C.yaw + Math.PI - P.yaw)), -.7, .7); P.hy = lerp(P.hy || 0, sp > .3 || climb ? hy * .6 : Math.sin(P.t * .5) * .12, k(5));
  B.head.rotation.set(-lean * 1.02 - (climb ? .28 : 0) + (calm ? 0 : Math.sin(P.t * 1.1) * .015), P.hy - P.twist * 1.3, -P.roll * 1.2 + Math.sin(P.t * .7) * .025);
  monkey.lid += ((air ? -.42 : sp > 4 ? -.3 : -.08) - monkey.lid) * k(10);
  root.updateMatrixWorld(true);
  for (const h of hands) { // blend into the open-armed reference pose when being looked at
    const a = h.a; a.target.copy(h.pos); if (!climb) keepOut(a.target); a.dir.copy(h.dir); a.nor.copy(h.nor); if (hammers.S.kind && h === hands[1] && !climb && !swim) hammers.pose(a, P, fwd, side, h.sx); punch.reach(1 - (h.sx > 0), a); nova.pose(a, P, fwd, side); slash.pose(a, P, fwd, side); if (!hammers.S.kind && h === hands[1] && !climb && !swim && !domain.still()) { pistol.pose(a, P, fwd, side); props.pose(a, P, fwd, side); stickAt.pose(a, P, fwd, side); } if ((h === hands[1] ? 1 : 0) === frost.S.hand && !climb && !swim) frost.pose(a, P, fwd, side); if ((h === hands[1] ? 1 : 0) === desert.S.hand && !climb && !swim) desert.pose(a, P, fwd, side); if ((h === hands[1] ? 1 : 0) === moon.S.hand && !climb && !swim) moon.pose(a, P, fwd, side); domain.pose(a, P, fwd, side); if (!climb && !swim || powers.S.ice > 0) powers.pose(a, P, fwd, side); perch(a, h, dt);
    if (m > .002) { Q.copy(a.rest); if (!calm) Q.y += Math.sin(P.t * 1.9 + h.sx) * .012; root.localToWorld(Q); a.target.lerp(Q, m); a.dir.lerp(tmp.copy(a.along).applyQuaternion(root.quaternion), m).normalize(); a.nor.lerp(tmp.copy(a.palm).applyQuaternion(root.quaternion), m).normalize(); a.curl = lerp(a.curl, .12, m); }
  }
  monkey.solve(dt); monkey.face(dt);
}
// Hands stop at walls, furniture and trunks instead of going through them.
function keepOut(p) {
  const m = .1; for (const b of world.near.boxes.at(p.x, p.z)) {
    if (p.y > b.y1 - .02 || p.y < b.y0 - .02 || p.x < b.x0 - m || p.x > b.x1 + m || p.z < b.z0 - m || p.z > b.z1 + m) continue;
    const s = [[b.x0 - P.pos.x, 'x', b.x0 - m], [P.pos.x - b.x1, 'x', b.x1 + m], [b.z0 - P.pos.z, 'z', b.z0 - m], [P.pos.z - b.z1, 'z', b.z1 + m]].sort((i, j) => j[0] - i[0])[0]; if (s[0] > 0) p[s[1]] = s[2]; // back to the side the body is on
  }
  for (const c of world.near.posts.at(p.x, p.z)) { const dx = p.x - c.x, dz = p.z - c.z, R = c.r + .07; if (p.y < c.top - .02 && dx * dx + dz * dz < R * R) { const d = Math.sqrt(dx * dx + dz * dz) || .001; p.x = c.x + dx / d * R; p.z = c.z + dz / d * R; } }
}
// The camera follows a moving point evenly, also when some pictures take longer than others. A plain lerp falls behind by a different distance after a slow picture, and then you seem to shake
const chased = v(1e9); function chase(a, r, dt) { const to = tmp[a], v = Math.abs(to - chased[a]) < (ride.S.jet ? 4 : 1) && dt > 0 ? (to - chased[a]) / dt : 0, far = v / r; C.at[a] = to - far + (C.at[a] - (to - v * dt) + far) * Math.exp(-dt * r); chased[a] = to; }
const probe = v(); let big = 0, huge = 0; // big: 1 while you are a monster, so the camera stands further back, and huge: 1 while you are a giant
function camera(dt) {
  C.idle += dt; const sp = Math.hypot(P.vel.x, P.vel.z), k = r => 1 - Math.exp(-dt * r);
  if (!look && P.mode === 'climb') C.yaw = turn(C.yaw, P.yaw + Math.PI, k(C.idle > .8 ? 3 : 0)); else if (!look && C.idle > 1 && sp > .8 && !keys.has('b') && stick.z >= -.3) C.yaw = turn(C.yaw, P.yaw + Math.PI, k(1.1));
  if (ride.S.on && !look && C.idle > .5 && sp > .5) C.yaw = turn(C.yaw, P.yaw + Math.PI, k(ride.S.jet ? 4.5 : 2.4));
  if (P.mode === 'climb' && P.pos.y > P.tree.climbTo - 1 && C.idle > .3) C.pitch = lerp(C.pitch, Math.min(C.pitch, -.12), k(3)); // duck under the leaves
  tmp.copy(P.pos); big = lerp(big, sector.skins.S.on ? 1 : 0, k(3)); huge = lerp(huge, sector.skins.S.on ? (sector.skins.S.big - 1) / 2.3 : 0, k(3)); tmp.y += (look ? .62 : .8) + .4 * (P.sit || 0) + .4 * mods.S.long + .75 * big + 3.4 * huge; if (big > .01) tmp.y = Math.min(tmp.y, Math.max(P.pos.y + .4, roofAt(P.pos.x, P.pos.z, P.pos.y) - .3)); /* the camera stays below a low ceiling */ const body = tmp.clone(); if (punch.S.down) tmp.y -= .4; if (town.S.held || pool.S.held) tmp.y += .8; /* he is tall */ { const on = sector.skins.S.on === 'undertow' && !look, b = skills.S.mine; over = lerp(over, on ? (b?.kind === 'undertow' && !b.over ? 1.7 : .5) * sector.skins.S.big : 0, k(3)); if (over > .01) { tmp.x += Math.cos(C.yaw) * over; tmp.z -= Math.sin(C.yaw) * over; } } /* step aside, so that you see where the tractor beam goes */ if ((punch.S.fist || powers.S.cast?.kind === 'quake' && !powers.S.cast.over) && !calm) { tmp.x += Math.cos(C.yaw) * .45; tmp.z -= Math.sin(C.yaw) * .45; } /* step aside, so you see your own arm fly */ if (!look && mirror.S.mix) { const s = mirror.S.mix * smoothstep(Math.cos(C.yaw), .5, .9) * .62; tmp.x += (P.pos.x > 1.95 ? -1 : 1) * s; } /* step aside at the mirror, so your back does not hide your face */ chase('x', 14, dt); chase('z', 14, dt); chase('y', 8, dt);
  const cp = Math.cos(C.pitch), dir = v(Math.sin(C.yaw) * cp, Math.sin(C.pitch), Math.cos(C.yaw) * cp); let d = C.dist * (cam.aspect < .8 ? 1.35 : 1) * (1 + (ride.S.jet ? .75 : .3) * (P.sit || 0)) * (1 + .75 * big + 2.3 * huge); { const to = C.at.clone().addScaledVector(dir, d), h = between(world.near.boxes.along(body, to, .13), body, to, .13, true); if (h) d = Math.max(.12, h.t * d); } // measured from the body, which is never inside a wall
  const posts = world.near.posts.at(C.at.x, C.at.z, d + .15), leaves = world.near.leaves.at(C.at.x, C.at.z, d); for (let s = .12; s < d; s += .12) { const x = C.at.x + dir.x * s, y = C.at.y + dir.y * s, z = C.at.z + dir.z * s; if (ride.S.jet) break; /* it is too fast to dodge every tree */ if (huge < .5 && posts.some(c => y < c.top && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + .12) ** 2) || world.shapes.near(probe.set(x, y, z), .1) || leaves.some(c => ((x - c.x) / c.r) ** 2 + ((z - c.z) / c.r) ** 2 + ((y - c.y) / c.ry) ** 2 < 1)) { d = Math.max(.12, s - .12); break; } }
  C.d = lerp(C.d ?? d, d, d < (C.d ?? d) ? 1 : k(4)); cam.position.copy(C.at).addScaledVector(dir, C.d); cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + .15); if (deep(cam.position.x, cam.position.z) > 0 && P.pos.y + .75 > WATER) cam.position.y = Math.max(cam.position.y, WATER + .12); { const h = between(world.near.boxes.along(body, cam.position, .11), body, cam.position, .11, true); if (h) cam.position.lerpVectors(body, cam.position.clone(), h.t); } cam.lookAt(C.at);
  { const s = calm ? 0 : powers.shake(P.pos); if (s > .01) { const t = performance.now() / 1000; cam.rotateX(s * .014 * Math.sin(t * 41)); cam.rotateY(s * .009 * Math.sin(t * 33 + 1)); cam.rotateZ(s * .02 * Math.sin(t * 27 + 2)); } } // the quake (quake.js). Never in a headset
  if (!calm && pistol.on()) cam.rotateX(.03 * pistol.jolt()); domain.film(cam, P); follow(cam.position, C.at); monkey.lighten(C.d < (monkey.cell ? 2 : 2.3) ? 0 : NEARBY); // the full model only when you are close enough to see it
}
let odd = false; const SUN = v(16.5, 23.4, 11), SZ = SUN.clone().normalize(), SX = v(0, 1, 0).cross(SZ).normalize(), SY = SZ.clone().cross(SX);
// New Year's Eve: from a sunny day (0) to the night of the fireworks (1)
let fell = -1; const EVE = NYE && [DAY.clone(), new T.Color(0x45446e), OUT[0].clone(), new T.Color(0x93a8ea), OUT[1].clone(), new T.Color(0x8d8fb8)];
function nightfall(k) { if (k === fell) return; fell = k; DAY.lerpColors(EVE[0], EVE[1], k); OUT[0].lerpColors(EVE[2], EVE[3], k); OUT[1].lerpColors(EVE[4], EVE[5], k); DAYLIGHT.soft = lerp(1.5, 1.35, k); DAYLIGHT.sun = lerp(3.1, 1.1, k); DAYLIGHT.fill = lerp(.9, .55, k); sun.color.lerpColors(SUNNY, MOON, k); world.sky.material.uniforms.uNight.value = k; }
function follow(eye, at) {
  if (NYE) nightfall(noel && !dream.S.in ? noel.S.night : 0); const dark = sector.S.dark, want = inFacility(P.pos.x, P.pos.z) || inShop(P.pos.x, P.pos.z) || sector.S.in ? 1 : 0; indoors += (want - indoors) * .06; soft.color.lerpColors(OUT[0], IN[0], indoors); soft.groundColor.lerpColors(OUT[1], IN[1], indoors); soft.intensity = lerp(DAYLIGHT.soft, 2.4, indoors) * (1 - .93 * dark); sun.intensity = DAYLIGHT.sun * (1 - dark); if (XMAS) sun.color.copy(dream.S.in ? SUNNY : MOON); fill.intensity = lerp(lerp(DAYLIGHT.fill, .9, indoors), .6, dark); scene.fog.color.lerpColors(DAY, sector.fog, dark); scene.fog.near = 26 - 22 * dark; scene.fog.far = 95 - 61 * dark; renderer.shadowMap.autoUpdate = !sector.S.shut && !(vr.S.on && LITE && (odd = !odd)); /* only an older headset moves the shadows every other picture; a full one draws them every picture so a walking body leaves no afterimage */ // warm light indoors, almost none in Sector B
  fill.position.copy(eye); fill.target.position.copy(at); { const s = 36 / sun.shadow.mapSize.x, a = Math.round(P.pos.dot(SX) / s) * s, b = Math.round(P.pos.dot(SY) / s) * s; sun.target.position.copy(SX).multiplyScalar(a).addScaledVector(SY, b).addScaledVector(SZ, P.pos.dot(SZ)); sun.position.copy(sun.target.position).add(SUN); } world.sky.position.copy(eye); // the sun moves in whole shadow pixels, so shadow edges stay still
}
const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
if (!Array.isArray(saved.pos)) { P.pos.copy(pc.front); P.yaw = Math.atan2(-pc.normal.x, -pc.normal.z); C.yaw = P.yaw + Math.PI; }
P.pos.y = floorAt(P.pos.x, P.pos.z, P.pos.y + 2); C.at.copy(P.pos).add(v(0, .8, 0));
for (const h of hands) h.pos.copy(P.pos).add(v(h.sx * .3, .03, .1));

setFloor((x, z, y) => floorAt(x, z, y));
// ---- the film camera (film.js), and the recording studio behind the film portal in the lobby (studio-room.js)
const announce = (title, text) => { page.toast(text); if (vr.S.on) present.note(title, text); }, giant = () => (sector.skins.S.on ? 1.6 * (sector.skins.S.big || 1) : 1) * (vr.S.on ? vr.S.k : 1);
const film = createFilm({ renderer, scene, cam, world, ground, floorAt, between, monkey, P, fill, sound, calm, lite: LITE, coarse, vr: () => vr.S.on, eye: () => vr.S.on ? vr.S.head : P.pos, others: () => net.others.values(), body: { bare: () => bare(), whole: on => whole(on) }, size: giant, cull: () => cull, place: p => whereIs(p), tell: announce, hide: () => [mods.small, roster.small, banmenu.small, studioB.cross, ...studioB.rays, ...vr.hands.map(h => h.dot)],
  voice: async ask => { if (voice.S.mic === 'on' && voice.stream) return { stream: voice.stream }; if (!navigator.mediaDevices?.getUserMedia) return null; if (!ask && (await navigator.permissions.query({ name: 'microphone' })).state !== 'granted') return null; /* a question would end VR */ const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); return { stream, stop() { for (const t of stream.getTracks()) t.stop(); } }; } });
const studio = createStudio({ B: studioB, film, sound, calm, lite: LITE, coarse, tell: announce }); film.name = id => net.others.get(id)?.name; let filmT = 0;
const filmPage = createFilmPage({ film, studio, canvas, coarse, say: s => $('say').textContent = s, onOpen() { setMenu(false); setShop(''); setBans(false); setList(false); } }); film.shelf.S.onChange = (f => () => { f(); filmPage.fill(); })(film.shelf.S.onChange);
function movies(dt) { // before the picture is drawn: where the cameras are, and the buttons on the page
  if (filmPage.on && (vr.S.on || using || page.mode || mods.S.carry || !$('bans').hidden || !$('players').hidden)) filmPage.open(false); studio.update(dt, { P, vr: vr.S.on, head: vr.S.head }); film.update(dt, vr.hands); if ((filmT -= dt) < 0) { filmT = .1; filmPage.draw(); }
}
// ---- VR
const vr = createVR({ renderer, scene, cam, world, ground, floorAt, P, monkey, pc, os, kb, mods, vent, shop, hammers, bans, banmenu, roster, punch, nova, slash, pistol, prop: props, domain, powers, plush, cine: { S: film.S, small: film.small, SMALL: REMOTE_SIZE, near: p => studio.near(p), touch: (i, tip, skip) => { if (skip || !film.S.carry) film.R.forget(i + 's'); return film.S.carry && !skip && film.touch(i, tip, film.small.children[0], film.small.scale.x, 's') || studio.touch(i, tip); } }, onMic: () => { if (net.state.code || below()) voice.toggle(); }, ride: { get seat() { return seated() || town.S.seat; }, tractor: { S: ride.S, toggle: () => (wallet.ride || ride.S.jet) && (getOff(), true), boost: () => ride.boost(), wings: () => ride.wings(), drive(dt, gas, steer, horn, lift) { if (horn) ride.horn(); jumpBuf = 0; stick.set(steer, lift, gas); for (let n = hops(dt), i = 0; i < n; i++) move(dt / n); stick.set(0, 0, 0); } } }, beast: { get on() { return sector.skins.real('me', sector.skins.S.on); }, get big() { return sector.skins.S.on === 'siren' || sector.skins.S.on === 'undertow' ? sector.skins.S.big : 1; }, get walks() { return !!sector.skins.S.on && sector.skins.stands('me', sector.skins.S.on); }, get pace() { return mods.round.on ? 5.3 : 4; }, get armless() { return !!monkey.armless; }, roof: roofAt, get any() { return !!sector.skins.S.on; }, get size() { return sector.skins.S.size; }, set size(n) { sector.skins.S.size = n; }, tip: sector.skins.tip, roar: () => unleash(), shift: () => mods.him() && (shift(), true) }, radio,
  onStart() { makeCull(); ride.off(); window.title?.skip(); setMenu(false); setShop(''); setBans(false); setList(false); sound.start(); os.S.vr = net.state.vr = shop.S.vr = true; hollow.thin(); pines.thin(); town.thin(); pool.thin(); frost.thin(); moon.thin(); setUse(false); useMix = 0; document.body.classList.add('vr'); $('ride').hidden = true; P.pos.copy(pc.centre).addScaledVector(pc.normal, .56); P.pos.y = ground(P.pos.x, P.pos.z); P.yaw = Math.atan2(-pc.normal.x, -pc.normal.z); monkey.lighten(.02); monkey.shells.forEach((s, i) => s.visible = LITE ? i === 0 : i === 3 || i === 7); baby.dress(LITE ? 0 : 1); wrtb.dress(LITE ? 0 : 1); for (const m of [baby.monkey, wrtb.monkey]) m.lighten(.026); /* they are so small that nobody sees the difference */ world.grass.count = Math.min(world.grass.count, LITE ? 3000 : 9000); sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; },
  onEnd() { ride.off(); world.thin(null); os.S.vr = net.state.vr = shop.S.vr = false; $('ride').hidden = !wallet.ride; document.body.classList.remove('vr'); cam.fov = 50; size(); monkey.shells.forEach(s => s.visible = true); for (const h of hands) { h.pos.copy(P.pos); h.mode = 'air'; } P.h = .115; C.yaw = P.yaw + Math.PI; } });
// VR starts at once. Nothing may come before it: a headset only allows VR right after a press, so a question about the microphone in between would stop it.
const noVR = text => { $('say').textContent = text; page.toast(text); window.title?.note?.(text); };
$('vr').onclick = () => vr.start().catch(e => { console.warn('VR:', e); $('vr').textContent = 'VR did not start. Try again'; noVR(`VR did not start (${e?.name || 'unknown problem'}). Press Enter VR again. If it still fails, restart the headset.`); });
const wontVR = () => { if (HEADSET.test(navigator.userAgent)) window.title?.note?.('This browser can\'t start VR here. Open this page in the headset\'s own browser, and update it if there is an update.'); }; // embedded pages are usually not allowed to use a headset
if (!navigator.xr) wontVR(); else navigator.xr.isSessionSupported('immersive-vr').then(ok => { $('vr').hidden = !ok; if (!ok) wontVR(); }).catch(wontVR);
voice.asks().then(yes => { if (yes && HEADSET.test(navigator.userAgent)) window.title?.mic?.(() => voice.prime()); }); // the headset shows its question badly inside VR, so the title screen has a button for it
const gaze = v(); let thinT = 0; function vrStep(dt) { if ((thinT -= dt) < 0) { thinT = .4; world.thin(vr.S.head); } vr.update(dt); follow(vr.S.head, P.pos); computer(dt); cam.getWorldDirection(gaze); net.update(dt, { position: vr.S.head, way: gaze, all: mirror.S.on || film.S.live }); if (!calm) world.time.value += dt; }
let vrSlow = 0, vrLevel = 0, vrWait = 3; const vrTune = dt => { if (vr.away) { vrSlow = Math.min(vrSlow, 0); vrWait = 3; return; } if ((vrWait -= dt) > 0) return; // the headset's own menu slows everything down, which says nothing about the game
  // a headset that cannot keep up: first a calmer frame rate, then less grass, then less fur
  const s = renderer.xr.getSession(), hz = s?.frameRate || 72; vrSlow = clamp(vrSlow + (dt > 1.3 / hz ? 2 : -1), 0, 240); if (vrSlow < 240 || vrLevel > 2) return; vrSlow = 0; if (++vrLevel === 1) { if (hz > 73 && s.updateTargetFrameRate && s.supportedFrameRates?.includes(72)) { s.updateTargetFrameRate(72).catch(() => {}); return; } vrLevel = 2; }
  if (vrLevel === 2) world.grass.count = Math.min(world.grass.count, 3000); else monkey.shells.forEach(s => s.visible = false); };

// Picking up the baby (baby.js). In VR squeeze next to him, or pinch with a bare hand, and let go to put him down. Otherwise E or the button.
const nearBaby = () => P.mode === 'ground' && !ride.S.on && mayHold() && baby.near(P.pos), mayHold = () => !(using || punch.S.down || sector.S.held || seated() || monkey.armless); let perchAt = 0;
function cuddle() { if (baby.mine !== null) { baby.drop(); return true; } if (vr.S.on || !nearBaby()) return false; const busy = hammers.S.kind || mods.has('pistol') || mods.has('stick'); if (look) setLook(false); perchAt = 0; return baby.pick(busy ? 0 : 1); } // in the hand that has nothing else to do
function perch(a, h, dt) { // your arm goes out in front, with the pointer finger straight for him to hang on
  const mine = baby.mine !== null && hands[baby.mine] === h; if (baby.mine === null) { a.curls = null; return; } if (!mine) { const c = a.curl; a.curls = [c * .6, c * .6, c * .6, c * .45]; return; }
  perchAt = Math.min(1, perchAt + dt * 5); const e = perchAt * perchAt * (3 - 2 * perchAt), r = monkey.root, bob = calm ? 0 : Math.sin(P.t * 1.9) * .008; tmp.set(h.sx * .46, 0, .32).applyAxisAngle(UPWARD, P.yaw).add(r.position); tmp.y = P.pos.y + Math.max(.88, r.position.y - P.pos.y + .74) + bob;
  if (P.mode !== 'climb') keepOut(tmp); a.target.lerp(tmp, e); tmp.set(h.sx * .15, .1, 1).applyAxisAngle(UPWARD, P.yaw); a.dir.lerp(tmp, e).normalize(); a.nor.lerp(tmp.set(0, -1, 0), e).normalize(); a.curls = [.75, .7, .1, .3];
}
const UPWARD = v(0, 1, 0), palmAt = v(); baby.body = id => { if (id === null) return monkey; const o = net.others.get(id); return o?.monkey && !o.hidden ? o.monkey : null; }; baby.claw = (arm, a, out) => { if (sector.skins.S.on) sector.skins.tip(arm, a, out); };
baby.onHome = () => { if (P.pos.distanceTo(baby.monkey.root.position) < 6) page.toast(`${baby.name || 'The baby'} went back home to the lobby`); };
function nursery(dt) {
  if (baby.mine !== null && !mayHold()) baby.drop(); if (!vr.S.on) { for (const h of vr.hands) h.baby = false; return; }
  for (const h of vr.hands) {
    const arm = h.side === 'left' ? 0 : 1, holds = baby.mine === arm, bare = !!h.src?.hand, shut = h.live && !h.hold && (bare ? !!h.pinch : h.curls[0] > (holds ? .35 : .65)), fresh = shut && !h.babyShut; h.babyShut = shut;
    if (holds) { h.baby = true; if (!shut) { baby.drop(); h.baby = false; } continue; }
    const close = h.live && mayHold() && !baby.held && !(hammers.S.kind && arm) && baby.near(h.pos, .6) && baby.middle(palmAt).distanceTo(h.pos) < .27 * Math.max(1, vr.S.k * .6); h.baby = close && (!shut || fresh); // the squeeze is meant for him, not for an ability
    if (close && fresh && baby.pick(arm)) vr.feel(arm);
  }
}
// little wrtb (wrtb.js) sits on your shoulder, but only while you wear his perch. In VR squeeze next to him, or pinch, to pick him up, and again to put him down. Otherwise E or the button.
const mayPerch = () => wallet.wears('wrtb') && !sector.skins.S.on, nearWrtb = () => P.mode === 'ground' && !ride.S.on && mayPerch() && mayHold() && wrtb.near(P.pos); wrtb.inside = () => vr.S.on && vr.S.head;
wrtb.onHome = () => { if (P.pos.distanceTo(wrtb.monkey.root.position) < 6) page.toast(`${WRTB} went back home to the lobby`); };
function lift() { if (vr.S.on) return false; if (wrtb.mine) { wrtb.drop(); return true; } if (!nearWrtb()) return false; if (look) setLook(false); return wrtb.pick(); }
function shoulder() {
  if (wrtb.mine && !mayPerch()) wrtb.drop(); if (!vr.S.on) return;
  for (const h of vr.hands) {
    const shut = h.live && !h.hold && (h.src?.hand ? !!h.pinch : h.curls[0] > (h.wrtbShut ? .35 : .65)), fresh = shut && !h.wrtbShut; h.wrtbShut = shut; if (h.wrtb && !shut) h.wrtb = false; if (h.wrtb) h.baby = true; // the rest of this squeeze does nothing else
    if (h.baby || !h.live || !mayPerch() || !mayHold() || hammers.S.kind && h.side === 'right' || !(wrtb.mine || wrtb.near(h.pos, .6)) || wrtb.middle(palmAt).distanceTo(h.pos) > (wrtb.mine ? .17 : .27)) continue;
    h.baby = !shut || fresh; if (fresh && (wrtb.mine ? (wrtb.drop(), true) : wrtb.pick())) { h.wrtb = true; vr.feel(h.side === 'left' ? 0 : 1); }
  }
}
// Jordan the cockatiel (bird.js) comes when you whistle, from the beta menu or the mod menu, and flies off when you press it again. One player at a time.
bird.inside = () => vr.S.on && vr.S.head; bird.wear = () => wallet.wear; bird.say = (name, p, vol) => sound.play(name, { at: [p.x, p.y, p.z], vol, ref: 4, ...(name === 'call' ? {} : { rate: 1.12 }) }); bird.onSit = who => { if (who === 'me') { page.toast(`${JORDAN} is on your shoulder`); if (vr.S.on) vr.feel(0); } };
mods.called = () => bird.mine; mods.onCall = () => {
  if (bird.mine) { bird.free(); return `${JORDAN} flies back up`; } if (sector.skins.S.on) { sound.play('buzz', { vol: .4 }); return 'Monsters cannot whistle'; }
  if (bird.holder) { sound.play('buzz', { vol: .4 }); return `${JORDAN} is with ${net.others.get(bird.holder)?.name ?? 'someone else'} right now`; } sound.play('call', { vol: .55 }); bird.call(); return `You whistle, and ${JORDAN} comes down to you`;
};
let birdWas = false; function whistle() { if (bird.mine && (sector.skins.S.on || !staff.able)) bird.free(); if (bird.mine !== birdWas) { birdWas = bird.mine; mods.relabel(); } }
// Your companion from the coin shop (companion.js). Nothing about it goes to the other players: net.js is only told what `seen` lets through
const pal = createCompanion({ scene, floorAt, water: { deep, level: () => WATER }, calm }), palHands = new WeakSet(); pal.blocked = (x, z, y, r) => { for (const b of world.near.boxes.at(x, z)) if (b.y0 < y + .35 && b.y1 > y + .2 && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return true; for (const c of world.near.posts.at(x, z)) if (c.top > y + .2 && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true; return false; };
function company(dt, eye) {
  pal.update(dt, { id: wallet.wear.find(id => ITEMS[id].solo) ?? '', p: P.pos, yaw: P.yaw, eye, vr: vr.S.on, away: sector.skins.S.on || !!seated() || ride.S.jet || ride.S.wings || !!town.S.fall }); // it waits while you are a monster, on a ride or up in the sky
  if (vr.S.on) for (const h of vr.hands) { const on = h.live && pal.near(h.pos, .15 * vr.S.k); if (on && !palHands.has(h)) { palHands.add(h); if (pal.pet()) vr.feel(h.side === 'left' ? 0 : 1); } else if (!on) palHands.delete(h); }
}
const crowd = []; // everyone the baby notices
function minder(dt) { nursery(dt); shoulder(); crowd.length = 0; crowd.push({ x: P.pos.x, z: P.pos.z, eye: vr.S.on ? vr.S.head.y : P.pos.y + .9, perch: mayPerch() }); for (const o of net.others.values()) if (o.monkey && !o.hidden) { const p = o.monkey.root.position; crowd.push({ x: p.x, z: p.z, eye: p.y + .8, perch: o.wear.includes('wrtb') }); } const eye = vr.S.on ? vr.S.head : cam.position; baby.update(dt, crowd, eye, using); lizard.update(dt, crowd, eye); wrtb.update(dt, crowd, eye); whistle(); bird.update(dt, eye); company(dt, eye); }
function thrownOut() { // the Stoker had you: you are back in the lobby, facing away from its door
  ride.off();
  P.pos.set(-4.6, 0, 29.5); P.vel.set(0, 0, 0); P.fly = false; P.mode = 'ground'; P.tree = null; P.yaw = Math.PI / 2; C.yaw = -Math.PI / 2; vr.S.cap = 1e9; vr.S.safe.set(P.pos.x, P.pos.y + Math.min(vr.S.eye, .6), P.pos.z); vr.S.trail.length = 0; vr.S.fresh = true; for (const h of vr.hands) h.grip = null; sound.play('land', { vol: .4 });
}
const heldAt = v(); let wasHeld = false; function held(dt) { // while it has you, you cannot get away. Outside VR the camera turns to it
  const seat = seated(); if (seat) { P.pos.copy(seat.pos); P.vel.set(0, 0, 0); P.mode = 'ground'; P.tree = null; P.fly = false; if (!seat.still) P.yaw = seat.yaw; heldAt.copy(P.pos); wasHeld = true; for (const h of vr.hands) h.grip = null; if (!vr.S.on) { C.yaw = P.yaw + Math.PI; C.idle = 0; C.at.copy(P.pos).add(tmp.set(0, .8, 0)); sitsIn().film(cam); follow(cam.position, C.at); } return; }
  const on = sector.S.held; if (on && !wasHeld) heldAt.copy(P.pos); wasHeld = on; if (!on) return; P.pos.copy(heldAt); P.vel.set(0, 0, 0); for (const h of vr.hands) h.grip = null; if (vr.S.on) return;
  const q = (night.S.held ? night.hunter : pines.S.held ? pines.hunter : town.S.held ? town.hunter : pool.S.held ? pool.hunter : carnival.S.held ? carnival.hunter : frost.S.held ? frost.hunter : moon.S.held ? moon.hunter : hollow.S.held ? hollow.hunter : sector.hunter).S.grabAt; C.yaw = turn(C.yaw, Math.atan2(P.pos.x - q.x, P.pos.z - q.z), 1 - Math.exp(-dt * 8)); C.pitch += ((town.S.held || pool.S.held ? -.34 : -.12) - C.pitch) * (1 - Math.exp(-dt * 6)); C.idle = 0;
}
// The white portal in the forest of Level 2, and dreamcore behind it. Nobody sees anything of the place they are not in: neither its rooms nor its players
const whereIs = p => inDream(p.x, p.z) ? placeAt(p.y, p.x, p.z) : inHollow(p.x, p.z) ? 'hollow' : inPines(p.x, p.z) ? 'pines' : inCarnival(p.x, p.z) ? 'carnival' : inFrost(p.x, p.z) ? 'frost' : inDesert(p.x, p.z) ? 'desert' : inFalls(p.x, p.z) ? 'falls' : inSea(p.x, p.z) ? 'sea' : inWaste(p.x, p.z) ? 'waste' : inMoon(p.x, p.z) ? 'moon' : inPortals(p.x, p.z) ? 'portals' : inArenas(p.x, p.z) ? spotName(p.x, p.z) : '';
const away = [], shopHall = scene.getObjectByName('shop'), LEVELS = new Set(['hollow', 'pines', 'carnival', 'frost', 'desert', 'falls', 'sea', 'waste', 'moon', 'portals']); function outOfDream(place) { // what to leave out while you are in this place
  away.length = 0; for (const o of net.others.values()) if (o.monkey && whereIs(o.monkey.root.position) !== place) away.push(o.monkey.root, o.tag); if (!place) return away;
  for (const o of bright) if (o !== water.spray[0] && o !== water.spray[1]) away.push(o); away.push(shopHall, sectorB.group, sectorB.outside); for (const l of sectorB.leaves) away.push(l.m);
  const level = LEVELS.has(place) || place.startsWith('show'); for (const o of scene.children) if (o.visible && !o.isLight && (o.position.x || o.position.z) && (level ? !ours.has(o) && whereIs(o.position) !== place : !inDream(o.position.x, o.position.z))) away.push(o); return away;
}
const dream = createDream({ B: dreamland, renderer, sound, hide: outOfDream, onEnter() { page.toast('Dreamcore is a work in progress. More dreams are coming soon!'); if (vr.S.on) dream.thin(); }, go, sky: vr => town.drop(1, vr), valley: () => town, poolland: () => pool });
function go(to, yaw) { // puts you down somewhere else
  ride.off();
   P.pos.copy(to); P.vel.set(0, 0, 0); P.fly = false; P.mode = 'ground'; P.tree = null; P.yaw = yaw; C.yaw = yaw + Math.PI; C.pitch = .16; C.at.copy(to).add(v(0, .8, 0)); if (look) setLook(false); for (const h of hands) { h.pos.copy(to).add(v(h.sx * .3, .03, .1)); h.mode = 'air'; h.u = 1; } vr.S.cap = 1e9; vr.S.safe.set(to.x, to.y + Math.min(vr.S.eye, .6), to.z); vr.S.trail.length = 0; vr.S.fresh = true; for (const h of vr.hands) h.grip = null; }
const town = createTown({ B: townB, him: () => mods.him(), sector, sound, wallet, calm, go, dream, loud: () => voice.S.mic === 'on' ? voice.S.level : 0, speaking: () => voice.S.mic === 'on' });
const pool = createPool({ B: poolB, sector, sound, wallet, calm, go, him: () => mods.him(), dream, loud: () => voice.S.mic === 'on' ? voice.S.level : 0, speaking: () => voice.S.mic === 'on' });
const pines = createPines({ onward: (seat, list) => carnivalB ? carnival.drive(seat, list) : false, onDone: () => portals.reach('level4'), B: pinesB, sector, sound, wallet, staff, calm, go, world, loud: () => voice.S.mic === 'on' ? voice.S.level : 0, speaking: () => voice.S.mic === 'on' });
const carnival = carnivalB ? createCarnival({ B: carnivalB, onward: seat => frostB ? frost.crash(seat) : false, done: () => portals.reach('level5'), sector, sound, wallet, staff, calm, go, loud: () => voice.S.mic === 'on' ? voice.S.level : 0, speaking: () => voice.S.mic === 'on' }) : { S: { in: false }, hunter: null, update() {}, light() {}, share: () => ({}), hear() {}, put() {}, arrive() {}, join() {}, leave() {}, thin() {} };
const hollow = createHollow({ B: hollowB, sector, sound, wallet, staff, calm, go, onward: () => pines.arrive(), movePortal: dream.move, loud: () => voice.S.mic === 'on' ? voice.S.level : 0, speaking: () => voice.S.mic === 'on' });
const frost = frostB ? createFrost({ B: frostB, onward: () => desert.arrive(desert.seatFor(net.others)), done: () => portals.reach('level6'), scene, sector, sound, wallet, calm, go, loud: () => voice.S.mic === 'on' ? voice.S.level : 0, speaking: () => voice.S.mic === 'on' }) : { S: { in: false }, hunter: null, update() {}, light() {}, pose() {}, slip: () => false, share: () => ({}), hear() {}, put() {}, arrive() {}, join() {}, leave() {}, thin() {} };
// The desert between Level 5 and Level 6: the cable car brings you, and its rocket flies you on to the moon
const desert = desertB ? createDesert({ B: desertB, scene, sector, sound, wallet, calm, go, onward: () => { if (!moonB) return false; moon.arrive(); return true; } }) : { S: { in: false }, hunter: null, update() {}, light() {}, pose() {}, share: () => ({}), hear() {}, put() {}, arrive: () => false, seatFor: () => 0, join() {}, leave() {} };
// Meltwater Falls, down river from the jungle
const falls = fallsB ? createFalls({ B: fallsB, sector, sound, wallet, calm, go, water }) : { S: { in: false }, update() {}, light() {}, share: () => ({}), hear() {}, arrive() {}, join() {}, leave() {} };
// The ocean floor, at the other end of the river
const sea = seaB ? createSea({ B: seaB, sector, sound, wallet, calm, go, pull: k => { mods.S.pull = k; }, giant: () => fetchGiant() }) : { S: { in: false }, update() {}, light() {}, share: () => ({}), hear() {}, arrive() {}, join() {}, leave() {} };
// The dried-out desert behind the coin shop: a crashed plane, a river that sinks and four outlaws
const waste = wasteB ? createWaste({ B: wasteB, sector, sound, wallet, calm, lite: light, go }) : { S: { in: false }, update() {}, light() {}, share: () => ({}), hear() {}, arrive() {}, join() {}, leave() {} };
// Level 6. mods.S.pull: how much you weigh, which is less out on the moon
const moon = moonB ? createMoon({ B: moonB, scene, sector, sound, wallet, calm, go, pull: k => { if (!sea.S.in) mods.S.pull = k; }, loud: () => voice.S.mic === 'on' ? voice.S.level : 0, speaking: () => voice.S.mic === 'on' }) : { S: { in: false }, hunter: null, update() {}, light() {}, pose() {}, share: () => ({}), hear() {}, put() {}, arrive() {}, join() {}, leave() {}, thin() {} };
const portals = createPortals({ B: portalsB, sound, staff, tell: text => { if (!night.S.hub) { sector.tell(text, true); return; } page.toast(text); if (vr.S.on) present.note('GAME MODES', text); }, go, ways: { level1: () => go(v(-11, 0, 29.5), -Math.PI / 2), level2: () => go(v(HOLLOW_DOORS.cabin.x + HOLLOW_DOORS.cabin.dx * .75, 0, HOLLOW_DOORS.cabin.z + HOLLOW_DOORS.cabin.dz * .75), Math.atan2(HOLLOW_DOORS.cabin.dx, HOLLOW_DOORS.cabin.dz)), level3: () => pines.arrive(), level4: () => { if (carnivalB) go(v(LAND.x, 0, LAND.z - .75), Math.PI); else { go(v(ARRIVE.x, 0, ARRIVE.z), ARRIVE.yaw); sector.tell('The carnival is closed right now', true); } }, level5: () => { if (frostB) frost.arrive(); else { go(v(ARRIVE.x, 0, ARRIVE.z), ARRIVE.yaw); sector.tell('The mountain pass is closed right now', true); } }, dream: () => dream.enter(), hub: () => go(v(HUB_IN.x, 0, HUB_IN.z), HUB_IN.yaw), level6: () => { if (moonB) moon.arrive(); else { go(v(ARRIVE.x, 0, ARRIVE.z), ARRIVE.yaw); sector.tell('The moon base is closed right now', true); } }, show: () => go(v(WAIT.x, 0, WAIT.z), WAIT.yaw), door: () => go(v(DOOR.x + DOOR.dx * 1.3, 0, DOOR.z), Math.atan2(DOOR.dx, DOOR.dz)), studio: () => go(v(STUDIO_IN.x, 0, STUDIO_IN.z), STUDIO_IN.yaw), film: () => go(v(STUDIO_DOOR.x + STUDIO_DOOR.dx * 1.3, 0, STUDIO_DOOR.z), Math.atan2(STUDIO_DOOR.dx, STUDIO_DOOR.dz)) }, here: () => dream.S.in ? 'dream' : moon.S.in ? 'level6' : frost.S.in ? 'level5' : carnival.S.in ? 'level4' : pines.S.in ? 'level3' : hollow.S.in ? 'level2' : sector.S.in ? 'level1' : '', busy: () => night.minds });
// Become the Monster: the vote, the rounds and your level
// Where to go: a trail for whoever is new, and in VR the card at your left hand
guide = createGuide({ scene, calm, got: k => portals.S.got[k], tell: text => sector.tell(text, true), goal: () => sector.S.in ? sector.goal : hollow.S.goal || pines.S.goal || town.S.goal || pool.S.goal || carnival.S.goal || frost.S.goal || desert.S.goal || moon.S.goal }); const organ = createOrgan({ sound, me });
const rounds = createRounds({ scene, B: arenaB, wallet, sound, calm, go, role: mods.round, plush, monkey, lite: LITE, can: k => k !== 'barker' || !!carnivalB, floorAt, solid: (a, b) => !!between(world.boxes, a, b, 0, true), tell: text => { page.toast(text); if (vr.S.on) present.note('BECOME THE MONSTER', text); }, onText: text => { $('goal').hidden = !text; $('goal').textContent = text; if (!text) sector.say(); } }); plush.allow = id => rounds.may(id); plush.onLost = () => rounds.lost(); sector.skins.S.embody = id => rounds.isMonster(id);
// Night Shift: random jobs on a random map, and cash out or one more night
const night = createNight({ scene, B: nightB, arena: arenaB, U: stoker.main.M.look, sound, wallet, xp, calm, go, role: mods.round, floorAt, loud: () => voice.S.mic === 'on' ? voice.S.level : 0, tell: text => { page.toast(text); if (vr.S.on) present.note('NIGHT SHIFT', text); }, news: (title, text) => { page.toast(`${title}. ${text}`); if (vr.S.on) present.note(title, text); }, onText: text => { $('goal').hidden = !text; $('goal').textContent = text; if (!text) sector.say(); }, pulse: (k, ms = 40) => { if (vr.S.on) for (const h of vr.hands) try { h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms)?.catch?.(() => {}); } catch { /* no rumble */ } } });
const vrInfo = { hands: vr.hands, head: vr.S.head, get k() { return vr.S.k; }, get turn() { return vr.turn; }, get busy() { return vr.busy; } };
function roundabout(dt) { if ($('home').hidden === rounds.S.here) $('home').hidden = !rounds.S.here; rounds.update(dt, { P, eye: vr.S.on ? vr.S.head : cam.position, vr: vr.S.on ? vrInfo : null, others: net.others }); arenaB.update(dt, P.pos, { on: rounds.lit, den: rounds.den }); if (rounds.S.fear) sound.S.fear = Math.max(sound.S.fear, rounds.S.fear); }
const lampAt = v(), lampWay = v(), lampQ = new T.Quaternion();
function factory(dt) { // Sector B. Your headlamp shines where you look
  if (vr.S.on) { cam.getWorldQuaternion(lampQ); lampAt.copy(vr.S.head); lampWay.set(0, 0, -1).applyQuaternion(lampQ); lampAt.y += .06; } else { cam.getWorldDirection(lampWay); lampWay.y += .16; lampWay.normalize(); lampAt.copy(P.pos).addScaledVector(lampWay, .1); lampAt.y += .95 + 4.6 * huge; }
  const o = { P, eye: lampAt, way: lampWay, hands: vr.hands, vr: vr.S.on, others: net.others, me: monkey, ear: vr.S.on ? vr.S.head : cam.position, scale: vr.S.on ? vr.S.k : 1 }; sector.update(dt, o); hollow.update(dt, { ...o, leaving: !!dream.S.gate }); pines.update(dt, o); town.update(dt, o); pool.update(dt, o); carnival.update(dt, o); frost.update(dt, { ...o, hand: stickAt.on() || pistol.on() || hammers.S.kind ? 0 : 1 }); desert.update(dt, { ...o, hand: stickAt.on() || pistol.on() || hammers.S.kind ? 0 : 1 }); falls.update(dt, o); sea.update(dt, o); waste.update(dt, o); moon.update(dt, { ...o, hand: stickAt.on() || pistol.on() || hammers.S.kind ? 0 : 1 }); night.update(dt, { ...o, head: vr.S.head, k: vr.S.k, turn: vr.turn, busy: vr.busy }); if (night.S.held) sector.S.held = true; if (night.running) sector.S.wild = true; portals.update(dt, { P, vr: vr.S.on, held: sector.S.held, riding: !!seated() }); guide.update(dt, { home: inFacility(P.pos.x, P.pos.z) && !below(), quiet: !!(rounds.S.text || night.S.text), vr: vr.S.on, hands: vr.hands, head: vr.S.head, way: lampWay, k: vr.S.k, busy: vr.busy, note: sector.S.note > 0 }); if (guide.S.changed) { guide.S.changed = false; sector.say(); } held(dt); const local = below(); if (voice.S.local !== local) { voice.S.local = local; hud(); }
}
let banT = 0; function guard(dt) { // the vent: opens for staff, and puts anyone else back in the lobby
  $('tags').hidden = !(staff.S.in && inVent(P.pos.x, P.pos.z)); mods.update(dt, P.pos); banmenu.update(dt, P.pos); reports.watch(dt, net.others, id => voice.level(id)); roster.update(dt, P.pos, !$('players').hidden); present.update(dt, vr.S.on); hammers.update(dt, { monkey, others: net.others, P, vr: vr.S.on ? vr.hammer : null }); $('hammer').hidden = !hammers.S.kind || using || vr.S.on; if ((banT -= dt) < 0) { banT = .3; drawBans(); } shop.update(dt, vr.S.on ? vr.S.head : P.pos); if (!vent.update(dt, P.pos, net.others.values())) return; ride.off(); P.pos.set((VENT.x0 + VENT.x1) / 2, 0, 35.2); P.vel.set(0, 0, 0); P.fly = false; P.mode = 'ground'; vr.S.cap = 1e9; vr.S.safe.set(P.pos.x, P.pos.y + Math.min(vr.S.eye, .6), P.pos.z); vr.S.trail.length = 0; for (const h of vr.hands) h.grip = null;
}
function step(dt) { voice.update(dt); punches(dt); play(dt); novas(dt); slashes(dt); nights(dt); pistols(dt); displays(dt); sticks(dt); forces(dt); toys(dt); flights(dt); rides(dt); guard(dt); factory(dt); roundabout(dt); feats(dt); dream.update(dt, { P, held: sector.S.held, vr: vr.S.on, eye: vr.S.on ? vr.S.head : cam.position }); minder(dt); if (!calm) facility.update(world.time.value); if (NYE) noel?.tick(newYear); if (noel) { if (!below() && !dream.S.in && !portals.S.in && !rounds.S.here) festive(dt); else noel.away?.(); } shadowed.length = 0; if (monkey.root.visible) shadowed.push(monkey); if (baby.monkey.root.visible) shadowed.push(baby.monkey); if (wrtb.monkey.root.visible && !wrtb.held) shadowed.push(wrtb.monkey); if (lizard.root.visible) shadowed.push(lizard.blob); if (pal.root.visible) shadowed.push(pal.blob); for (const o of net.others.values()) if (o.monkey && !o.hidden) shadowed.push(o.monkey); { const here = whereIs(P.pos); facility.shadows(shadowed.filter(m => whereIs(m.root.position) === here), floorAt); } if (!sector.S.shut && !hollow.S.in && !pines.S.in && !carnival.S.in && !frost.S.in && !desert.S.in && !waste.S.in && !moon.S.in && !portals.S.in && !rounds.S.here) water.update(dt, P, vr.S.on ? vr.hands : hands, vr.S.on ? vr.S.head : cam.position, vr.S.on ? vr.S.head : null); radio.update(dt); carols?.update(P); movies(dt); organ.update(P, { power: !!(carnival.S.bits & 2), fear: sound.S.fear || 0 }); sound.update(dt, { P, hands, vr, cam, baby, wrtb, others: net.others.values(), floorAt }); }
const newYear = { news: (title, text) => announce(title, text), count(n) { page.toast(String(n)); sound.play('tick', { vol: .7 }); } }; // the countdown reaches you in every level
function festive(dt) { // Christmas: the lights, the snow, Santa, and the star on top of the giant tree
  noel.update(dt, { t: world.time.value, play: sound.play, P, hands: vr.S.on ? vr.hands : hands, head: vr.S.on ? vr.S.head : cam.position, calm, onSanta: p => sound.play('sleigh', { at: [p.x, p.y, p.z], vol: .8, to: 'jungle', ref: 26 }), onStar() { page.toast('You touched the star! Merry Christmas!'); sound.play('chime', { vol: .7 }); sound.play('sleigh', { vol: .5 }); } });
}
const shadowed = []; function payday() { const n = wallet.daily(); if (n) { page.toast(`+${n} daily coins! You have ${wallet.coins.toLocaleString('en-US')}. Come back tomorrow for more.`); sound.play('coin', { vol: .6 }); } }
function play(dt) { if (vr.S.on) { vrStep(dt); return; } for (let n = Math.max(1, Math.ceil(dt / .017)), i = 0; i < n; i++) { if (!seated()) for (let m = hops(dt / n), j = 0; j < m; j++) move(dt / n / m); animate(dt / n); } camera(dt); computer(dt); net.update(dt, cam); if (!calm) world.time.value += dt; }
// Slow computer: drop sharpness first, then fur layers and grass.
let slow = 0, frames = 0, level = 0;
function tune(dt) { if (++frames < 60 || document.hidden) return; slow += (dt > .024 ? 1 : -1); slow = clamp(slow, -60, 60); if (slow > 45 && level < 4) { slow = 0; level++; frames = 20; if (level === 1) { ratio = Math.min(ratio, 1); size(); } else if (level === 2) monkey.shells.forEach((s, i) => s.visible = i % 2 === 0); else if (level === 3) { world.grass.count = 8000; ratio = Math.min(ratio, .75); size(); } else monkey.shells.forEach(s => s.visible = false); } }
// Fill the graphics card before play, so the first frame of a place — above all the first frame in VR on a headset — never has to stop and upload every texture and model at once, which froze the view.
async function prewarm() {
  try {
    await renderer.compileAsync(scene, cam); await mirror.warm(cam);
    const warmTex = new Set(), addTex = t => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isCubeTexture && t.image) warmTex.add(t); };
    scene.traverse(o => { for (const m of [o.material ?? []].flat()) { for (const k in m) addTex(m[k]); for (const k in m.uniforms) addTex(m.uniforms[k].value); } });
    for (const t of warmTex) try { renderer.initTexture(t); } catch { /* a texture with no image yet */ }
    const vis = []; scene.traverse(o => { vis.push(o.visible, o.frustumCulled); o.visible = true; o.frustumCulled = false; }); // every place at once, so each model's buffers go to the card now
    const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.render(scene, cam); renderer.shadowMap.autoUpdate = au;
    let vi = 0; scene.traverse(o => { o.visible = vis[vi++]; o.frustumCulled = vis[vi++]; });
    renderer.render(scene, cam); // once more as the player first sees the lobby, which also warms its shadows
  } catch (e) { console.warn('prewarm', e); }
}
// The mirror by the door, drawn only while someone is standing at it.
const bare = () => !sector.skins.S.on || vr.S.on && !sector.skins.real('me', sector.skins.S.on), whole = on => { const M = sector.skins.bodies.get('me')?.M; if (M?.worn) { M.hide(!on); M.mesh.skeleton.update(); } }; // your own body as others see it, also for the film camera
const inMirror = [], mirror = buildMirror({ bare, whole, renderer, scene, monkey, fill, calm, lite: LITE, keep() { inMirror.length = 0; inMirror.push(...[...sector.skins.bodies.values()].flatMap(b => [b.M.root, b.group]), facility.group, facility.blob, world.sky, scene.getObjectByName('ground'), monkey.root, baby.monkey.root, wrtb.monkey.root, lizard.root, bird.root, pal.root, pc.root, radio.root, ...(noel ? [noel.lobby] : [])); for (const o of net.others.values()) if (o.monkey) inMirror.push(o.monkey.root); return inMirror; } });
// The game opens on the computer, switched off. After a live update, players carry on where they were.
shop.ready(renderer); await Promise.race([loadCompanions(), new Promise(r => setTimeout(r, 6000))]); clothe(); clock.ready(payday); setInterval(payday, 60000); // coins for a new day, also when the game stays open past midnight
paint(); save(); await window.title?.step(.98, 'Warming up the graphics…'); pal.warm(true); await prewarm(); pal.warm(false); jets.warmed(); if (Array.isArray(saved.pos)) { os.skip(); window.title?.skip(); if (saved.code) net.join(saved.code); } else { setUse(true); useMix = 1; window.title?.ready(() => { canvas.focus({ preventScroll: true }); os.down(-9, -9); os.up(-9, -9); }); } // Play also switches the computer on
let cull = null; const eyesAt = [v(), v()], makeCull = () => { if (cull) return; cull = createCull(world.outside, [scene.getObjectByName('shop')]); if (!LITE) cull.S.far = 38; }; if (LITE || HEADSET.test(navigator.userAgent)) makeCull(); function paintScene() { // a headset leaves out what the walls hide
  if (!cull || !vr.S.on) { renderer.render(scene, cam); film.shoot(); return; } cam.updateWorldMatrix(true, false); eyesAt.forEach((p, i) => p.set(i ? .036 : -.036, 0, 0).applyMatrix4(cam.matrixWorld)); cull.around(eyesAt, () => renderer.render(scene, cam)); film.shoot();
}
function draw(dt) { if (domain.filming()) { renderer.shadowMap.autoUpdate = false; domain.draw(() => { renderer.render(scene, cam); film.shoot(); }, { cam, lights: { soft, sun, fill }, P, me: monkey, others: net.others, vr: vr.S.on }); return; } if (!sector.S.shut && !dream.S.in && !hollow.S.in && !pines.S.in && !carnival.S.in && !frost.S.in && !desert.S.in && !falls.S.in && !sea.S.in && !waste.S.in && !moon.S.in && !portals.S.in && !rounds.S.here) mirror.update(dt, cam, vr.S.on ? vr.S.head : P.pos, !useMix, vr.S.on); if (dream.S.in) { dream.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (hollow.S.in) { hollow.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (pines.S.in) { pines.light({ soft, sun, fill, scene }, vr.S.on ? vr.S.k : 1); renderer.shadowMap.autoUpdate = false; } if (carnival.S.in) { carnival.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (frost.S.in) { frost.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (falls.S.in) { falls.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (desert.S.in) { desert.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (moon.S.in) { moon.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (portals.S.in) { portals.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (rounds.S.here) { arenaB.light({ soft, sun, fill, scene }); if (studio.S.in) studio.light({ soft, sun, fill, scene }); else fill.color.setHex(0xffffff); renderer.shadowMap.autoUpdate = false; } else fill.color.setHex(0xffffff); if (sea.S.in) { sea.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } if (waste.S.in) { waste.light({ soft, sun, fill, scene }); renderer.shadowMap.autoUpdate = false; } { const k = rounds.twist.see * night.twist.see; if (k < 1) { scene.fog.near *= k; scene.fog.far *= k; } } dream.only(paintScene, hollow.S.in ? 'hollow' : pines.S.in ? 'pines' : carnival.S.in ? 'carnival' : frost.S.in ? 'frost' : desert.S.in ? 'desert' : falls.S.in ? 'falls' : sea.S.in ? 'sea' : waste.S.in ? 'waste' : moon.S.in ? 'moon' : portals.S.in ? 'portals' : rounds.S.here ? whereIs(P.pos) : ''); }
let last = performance.now();
// Everything is made ready for the graphics card now, a little at a time. Otherwise the game would stand still for a moment the first time you see a place.
const waiting = new Set(); function prepare() {
  renderer.compileAsync(scene, cam).catch(() => {}); const add = t => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isCubeTexture && t.image) waiting.add(t); };
  scene.traverse(o => { for (const m of [o.material ?? []].flat()) { for (const k in m) add(m[k]); for (const k in m.uniforms) add(m.uniforms[k].value); } });
}
let turnOf = 0; function warm() { if (!waiting.size || ++turnOf % 3) return; const [t] = waiting; waiting.delete(t); renderer.initTexture(t); }
{ const done = plush.sample(monkey); prepare(); setTimeout(done, 15000); } // with one torn head, so that the first real one does not make the game wait
if (window.__test && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) /* never on the real page, where it would be a cheat menu */ window.__game = { P, C, keys, step, render: (dt = .016) => draw(dt), mirror, setLook, setUse, vr, kb, sound, voice, radio, renderer, scene, os, net, pc, me, baby, wrtb, bird, lizard, cam, monkey, hands, world, water, floorAt, staff, mods, vent, sector, bans, hammers, banmenu, reports, roster, setList, setBans, noel, carols, present, punch, throwPunch, nova, slash, pistol, domain, stick: stickAt, plush, powers, skills, unleash, ability, ride, jets, shop, wallet, looks, props, xp, cheats, page, payday, pal, dream, hollow, pines, town, pool, carnival, frost, desert, falls, fallsB, sea, seaB, waste, wasteB, moon, rounds, night, nightB, film, filmPage, studio, studioB, portals, portalsB, arenaB, townB, poolB, sectorB, hollowB, pinesB, carnivalB, frostB, desertB, moonB, guide, organ, get cull() { return cull; }, go, warm, waiting, hold: on => jumpHeld = on, jump: () => jumpBuf = .14, info: renderer.info };
mods.redraw(); mods.onChange(); // everyone has the monster menu
bait(bans, async () => { renderer.setAnimationLoop(null); await net.confess().catch(() => {}); stopGame(); });
const keepPlace = () => { const p = P.pos, here = !whereIs(p); try { sessionStorage.setItem('monkey-resume', JSON.stringify({ at: Date.now(), code: net.state.code, ...(document.getElementById('title') ? {} : { pos: here ? p.toArray() : pc.front.toArray(), yaw: P.yaw, cam: C.yaw }) })); } catch { /* then it starts at the title */ } };
stayNewest({ may: () => !vr.S.on && !vr.starting && !ended, soon() { page.toast('A new version is out. The game loads it now.'); keepPlace(); } });
// The graphics card can throw the game out, above all when a headset runs short of memory. Everything on it is gone then, so the page loads again and you carry on where you were. Not twice in a minute
canvas.addEventListener('webglcontextlost', () => { if (ended) return; console.warn('The graphics card dropped the game'); let was = 0; try { was = +sessionStorage.getItem('monkey-lost'); sessionStorage.setItem('monkey-lost', Date.now()); } catch { was = Date.now(); } renderer.xr.getSession()?.end().catch(() => {}); if (Date.now() - was < 60e3) { noVR('The headset ran out of memory. Close other tabs and apps, then reload the page.'); return; } keepPlace(); setTimeout(() => location.reload(), 300); });
// One mistake in one picture must never stop the game: without this, three.js would not ask for the next picture, and the view would hang for good
const faults = new Set(), safely = f => { try { f(); } catch (e) { const k = String(e?.stack ?? e); if (faults.size < 50 && !faults.has(k)) { faults.add(k); console.error('The game goes on after:', e); } if (vr.S.on) renderer.xr.enabled = true; } };
// With the headset's menu open the world waits for you, so no monster gets you meanwhile. In a room it goes on, because the others are still playing
const pausing = () => vr.away && !net.state.code;
if (window.__test !== 1) renderer.setAnimationLoop(t => { const dt = clamp((t - last) / 1000, 0, .1); last = t; safely(() => { if (vr.S.on) vrTune(dt); else tune(dt); if (pausing()) play(dt); else step(dt); }); safely(() => draw(dt)); safely(warm); });
