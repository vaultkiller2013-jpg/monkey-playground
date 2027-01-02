import * as THREE from 'three';
import { makeGorilla, poseArm, FURS, ARM, K } from './gorilla.js?v=13';
import { buildWorld, sdf, ray, height, focus } from './world.js?v=13';
import { Mover } from './locomotion.js?v=13';
import { makeDummy } from './dummy.js?v=13';
import { makeHands, HS, INDEX, THUMB, ORDER } from './hands.js?v=13';
import { makePaint } from './paint.js?v=13';
import { makeNet } from './net.js?v=13';
import { makeFriend } from './friend.js?v=13';
import { makeComputer } from './computer.js?v=13';
import { makeSurgery } from './surgery.js?v=13';
import { makeGames } from './games.js?v=13';
import { ROULETTE } from './world.js?v=13';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), { min, max, exp, sin, cos, PI, atan2, hypot } = Math;
const coarse = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const headset = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
let dpr = min(devicePixelRatio, coarse ? 1.4 : 1.75); renderer.setPixelRatio(dpr);
renderer.xr.enabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .05, 500), rig = new THREE.Group(); rig.add(camera); scene.add(rig);

const world = buildWorld(scene, { blades: headset ? 26000 : coarse ? 24000 : 85000 });
scene.add(new THREE.HemisphereLight('#d4ecff', '#93ab62', 1.9));
const sun = new THREE.DirectionalLight('#fff0cf', 3.1); sun.castShadow = true; sun.shadow.mapSize.setScalar(headset ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035;
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 90 }); scene.add(sun, sun.target);

const ape = makeGorilla(); scene.add(ape.root);
const me = new Mover(); me.spawn(0, 2.5); me.yaw = PI;
const view = { yaw: 0, pitch: -.12, first: store.get('km-first') === '1', dist: 3.3 }, camPos = V(0, 3, 9), camAim = V();
let playing = false, clock = 0, fur = store.get('km-fur') || 'Charcoal';

/* ---------- sound: real recordings, credited in sounds/CREDITS.md ---------- */
let ac, out, muted = store.get('km-mute') === '1';
const SETS = { grass: ['grass1', 'grass3'], wood: ['wood1', 'wood2'], stone: ['rock1', 'rock2'], dummy: ['wet2', 'wet3'], saw: ['saw1', 'saw2', 'saw3', 'saw4'], crunch: ['crunch1', 'crunch2', 'crunch3', 'crunch4'], chop: ['chop1', 'chop2'], smash: ['smash1', 'smash2', 'smash3'], zap: ['zap1', 'zap2'], glug: ['glug1'], chime: ['chime1'], key: ['key1'], beep: ['beep1'], drill: ['drill1'], chain: ['chain1', 'chain2'], punch: ['punch1', 'punch2'], pistol: ['pistol1', 'pistol2'], shotgun: ['shotgun1', 'shotgun2'], pump: ['pump1'], chest: ['chest1', 'chest2'], rip: ['rip1', 'rip2', 'rip3'], stretch: ['squish1', 'squish2', 'squish3', 'squish4', 'squish5', 'squish6'], pop: ['pop1'], snap: ['snap1', 'snap2'], wet: ['wet1', 'wet2', 'wet3'], drip: ['drip1', 'drip2'], shave: ['shave1', 'shave2', 'shave3', 'shave4'], open: ['open1'], clink: ['clink1'], spine: ['spine1'], goo: ['goo1'], bird: ['tweet1', 'tweet2', 'tweet3'], wind: ['wind1'] }, clips = {}, lastAt = {}, wind = {};
const LOUD = { grass: .55, wood: .8, stone: .9, dummy: .6, chest: .9, rip: 1, stretch: .5, pop: 1, snap: .9, wet: .8, drip: .5, shave: .7, open: .9, clink: .7, spine: .9, goo: .8, saw: .75, crunch: .95, chop: 1, smash: 1, zap: .6, glug: .7, chime: .5, key: .8, beep: .12, drill: .6, punch: 1, pistol: .9, shotgun: 1, pump: .8, chain: .5, bird: .16, wind: .05 }, GAP = { drip: .09, wet: .07, stretch: .07, shave: .2, spine: .05, saw: .11, crunch: .12, chop: .08, smash: .07, zap: .12 };
const fetched = {}; for (const n of new Set(Object.values(SETS).flat())) fetched[n] = fetch(window.KM_SOUNDS?.[n] || `sounds/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).catch(() => null);
function audio() {
  if (ac) return void ac.resume();
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = muted ? 0 : .9; const lim = ac.createDynamicsCompressor(); out.connect(lim).connect(ac.destination);
  for (const n in fetched) fetched[n].then(b => b && ac.decodeAudioData(b)).then(b => { if (!b) return; clips[n] = b; if (n === 'wind1') { const s = ac.createBufferSource(), g = wind.gain = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = .05; s.connect(g).connect(out); s.start(); } }).catch(() => { });
}
function play(kind, loud = 1) {
  if (!ac || !SETS[kind]) return; const t = ac.currentTime; if (t - (lastAt[kind] ?? -9) < (GAP[kind] || .03)) return; lastAt[kind] = t;
  const n = SETS[kind], b = clips[n[Math.random() * n.length | 0]]; if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = b; s.playbackRate.value = .92 + Math.random() * .17; g.gain.value = LOUD[kind] * min(1, loud); p.pan.value = kind === 'bird' ? Math.random() * 1.6 - .8 : Math.random() * .2 - .1; s.connect(g).connect(p).connect(out); s.start(t);
}
const motors = {}, LOOP = { drill1: [.1, 1.3, .5], chain1: [0, 0, .75], chain2: [0, 0, .6] };
/** A motor that keeps running: v is how loud, 0 to stop. */
function runMotor(v, rate, name = 'drill1') { if (!ac || !clips[name]) return; const [from, to, loud] = LOOP[name]; let M = motors[name]; if (!M) { if (v <= 0) return; const s = ac.createBufferSource(), g = ac.createGain(); M = motors[name] = { s, g }; s.buffer = clips[name]; s.loop = true; if (to) { s.loopStart = from; s.loopEnd = to; } g.gain.value = 0; s.connect(g).connect(out); s.start(); } M.g.gain.setTargetAtTime(v * loud, ac.currentTime, .06); M.s.playbackRate.setTargetAtTime(rate, ac.currentTime, .05); }
let nextBird = 3;

/* ---------- flecks kicked up by each slap ---------- */
const FL = 90, flecks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.032), new THREE.MeshLambertMaterial({ flatShading: true }), FL), bits = Array.from({ length: FL }, () => ({ p: V(0, -99, 0), v: V(0, 0, 0), l: 0 })); let fi = 0;
const tint = { grass: ['#8fc43e', '#5f9f35', '#a7d65a'], wood: ['#b98a55', '#8a6140'], stone: ['#c5c9c8', '#9ba09f'], dummy: ['#d9a98a', '#b9846a'] }, tc = new THREE.Color(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), ax = V(.6, .7, .3).normalize(), Z1 = V(0, 0, 1);
flecks.frustumCulled = false; for (let i = 0; i < FL; i++) flecks.setColorAt(i, tc.set('#8fc43e')); scene.add(flecks);
me.onTouch = (a, mat, speed) => {
  if (!playing) return;
  play(mat, .25 + speed * .06);
  const n = min(9, 2 + speed * .6 | 0); for (let i = 0; i < n; i++) { const b = bits[fi = (fi + 1) % FL]; b.p.copy(a.p); b.v.copy(a.n).multiplyScalar(1 + Math.random() * 1.8).add(V(Math.random() - .5, Math.random() * .6, Math.random() - .5).multiplyScalar(2.2)); b.l = .7; flecks.setColorAt(fi, tc.set(tint[mat][Math.random() * tint[mat].length | 0])); }
  flecks.instanceColor.needsUpdate = true;
  const pad = a.pad?.hapticActuators?.[0]; pad?.pulse?.(min(1, .25 + speed * .06), 35);
};

/* ---------- input ---------- */
const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, lookT = { id: null, x: 0, y: 0 };
const turn = (dx, dy, k) => { view.yaw -= dx * k; view.pitch = max(-1.35, min(1.35, view.pitch - dy * k)); };
function start() {
  audio(); playing = true; document.body.classList.add('playing'); $('play').blur();
  if (!coarse) { try { Promise.resolve($('view').requestPointerLock()).catch(() => { }); } catch { } }
}
function stop() { playing = false; drawing = false; keys.clear(); me.move.set(0, 0, 0); for (const h of me.hands) h.held = false; document.body.classList.remove('playing'); $('play').textContent = 'Keep playing'; if (document.pointerLockElement) document.exitPointerLock(); }
$('play').onclick = start; $('menuBtn').onclick = stop;
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing && !coarse) stop(); });
addEventListener('blur', () => { keys.clear(); drawing = false; for (const h of me.hands) h.held = false; });
addEventListener('keydown', e => {
  if (!playing || e.metaKey || e.ctrlKey) return; if (e.code === 'Escape') return stop();
  if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  if (me.head.distanceTo(computer.spot) < 1.9 && net.state === 'off') { const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (d) return computer.press(d[1]); if (/Enter$/.test(e.code)) return computer.press('JOIN'); if (e.code === 'Backspace') return computer.press('DEL'); }
  if (e.code === 'Space' && !games.roulette.seated && !games.dead) me.jump(); if (e.code === 'KeyQ') trig(0, true); if (e.code === 'KeyE') trig(1, true);
  if (e.code === 'KeyV') flip(); if (e.code === 'KeyM') mute(); if (games.busy) { const d = /^Digit([123])$/.exec(e.code); if (d) games.war.swap(['rifle', 'shotgun', 'pistol'][d[1] - 1]); if (e.code === 'KeyG') games.war.swap(); return; } if (e.code === 'KeyF') beat(); if (e.code === 'KeyT') fixDummy(); if (e.code === 'KeyG') for (const k of [0, 1]) if (armed(k) || dummy.hold[k]?.stow) putDown(k); if (e.code === 'KeyX' || e.code === 'Digit1') pullOwn(0); if (e.code === 'Digit2') pullOwn(1); if (e.code === 'Digit3') pullOwn(2); if (e.code === 'Digit4') pullOwn(3); if (e.code === 'Digit5') pullOwn(4); if (e.code === 'KeyJ') pullApart('x'); if (e.code === 'KeyK') pullApart('y'); if (e.code === 'KeyC') drawing = true; if (e.code === 'KeyH') heal(); if (e.code === 'KeyR') { me.spawn(0, 2.5); }
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyC') drawing = false; if (e.code === 'KeyQ') trig(0, false); if (e.code === 'KeyE') trig(1, false); });
const trig = (k, on) => { if (on && games.busy) { const b = games.aim(camera.getWorldPosition(V()), me.look, me.head); if (b) return b.b.press(b.t); } if (games.busy && games.trig(k, on)) return; me.reach(k, on); };
addEventListener('mousemove', e => { if (playing && !coarse) turn(e.movementX, e.movementY, .0023); });
$('view').addEventListener('mousedown', e => { if (!playing || coarse) return; if (!document.pointerLockElement) try { Promise.resolve($('view').requestPointerLock()).catch(() => { }); } catch { } if (e.button === 0) trig(0, true); if (e.button === 2) trig(1, true); });
addEventListener('mouseup', e => { if (e.button === 0) trig(0, false); if (e.button === 2) trig(1, false); });
addEventListener('wheel', e => { if (playing && games.war.on) return void (Math.abs(e.deltaY) > 20 && clock > wheelAt && (wheelAt = clock + .25, games.war.swap())); if (playing && (armed(0) || armed(1))) roll += Math.sign(e.deltaY) * PI / 8; }, { passive: true }); let roll = 0, wheelAt = 0; const say2 = () => { const T = dummy.hold.find(h => h?.part.kind === 'tool')?.part; return T?.gun ? 'click to shoot, G to drop' : T === dummy.guns.chainsaw ? 'hold on him to saw, wheel to tilt' : T?.rock ? 'click him to smash, click away to throw' : T === dummy.drill ? 'hold on him to drill through' : T?.slide ? 'hold and drag over him to slice' : 'hold on him to cut, wheel to tilt the blade, G to drop'; };
addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
const flip = () => { view.first = !view.first; store.set('km-first', view.first ? '1' : '0'); };
let beats = 0; const beat = () => { if (!me.touching && me.emote <= 0) { me.emote = 1.5; beats = 0; } };
const mute = () => { muted = !muted; store.set('km-mute', muted ? '1' : '0'); if (out) out.gain.value = muted ? 0 : .9; $('sound').textContent = muted ? 'Sound off' : 'Sound on'; };
$('sound').onclick = mute; $('sound').textContent = muted ? 'Sound off' : 'Sound on';
$('view').addEventListener('touchstart', e => { e.preventDefault(); if (!playing) return; for (const t of e.changedTouches) { if (t.clientX < innerWidth * .42 && stick.id === null) Object.assign(stick, { id: t.identifier, ox: t.clientX, oy: t.clientY, x: 0, y: 0 }); else if (lookT.id === null) Object.assign(lookT, { id: t.identifier, x: t.clientX, y: t.clientY }); } nub(); }, { passive: false });
$('view').addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === stick.id) { const x = (t.clientX - stick.ox) / 52, y = (t.clientY - stick.oy) / 52, l = max(1, hypot(x, y)); stick.x = x / l; stick.y = y / l; } if (t.identifier === lookT.id) { turn(t.clientX - lookT.x, t.clientY - lookT.y, .0062); lookT.x = t.clientX; lookT.y = t.clientY; } } nub(); }, { passive: false });
for (const k of ['touchend', 'touchcancel']) $('view').addEventListener(k, e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) Object.assign(stick, { id: null, x: 0, y: 0 }); if (t.identifier === lookT.id) lookT.id = null; } nub(); });
function nub() { const s = $('stick'); s.style.opacity = stick.id === null ? 0 : 1; s.style.left = stick.ox + 'px'; s.style.top = stick.oy + 'px'; s.firstElementChild.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; }
for (const [id, on, off] of [['tL', () => trig(0, true), () => trig(0, false)], ['tR', () => trig(1, true), () => trig(1, false)], ['tJ', () => { if (!games.roulette.seated && !games.dead) me.jump(); }], ['tV', flip], ['tX', () => pullOwn(0)], ['tA', () => pullOwn(own.hands.some(h => !h.gone) && !own.gone(0) ? 1 : own.gone(0) === 1 ? 2 : 1)], ['tH', () => pullOwn(4)], ['tK', () => pullApart(Math.random() < .5 ? 'x' : 'y')], ['tG', () => { if (games.war.on) return games.war.swap(); for (const k of [0, 1]) if (dummy.hold[k]) putDown(k); }], ['tD', () => { drawing = true; }, () => { drawing = false; }]]) {
  $(id).addEventListener('pointerdown', e => { e.preventDefault(); $(id).setPointerCapture(e.pointerId); if (games.busy && !/t[LRJVG]/.test(id)) return; on(); }); if (off) for (const k of ['pointerup', 'pointercancel']) $(id).addEventListener(k, off);
}

/* ---------- the rip-apart dummy ---------- */
const dummy = makeDummy(scene, (k, v) => { if (dummyNear) play(k, v); }, headset || coarse), grips3 = [0, 1].map(() => ({ p: V(), q: new THREE.Quaternion(), last: V(), v: V() })), aimO = V(), aimQ = new THREE.Quaternion(), GP = V(0, -.016, -.068); let dummyNear = true, drawing = false;
dummy.kit.motor = (v, r, n) => runMotor(dummyNear ? v : 0, r, n);
/** Where a held gun points: where you look, or where the controller points. */
dummy.kit.aimAt = k => vr.on ? vr.aim[k] : aimQ.setFromEuler(e1.set(view.pitch, view.yaw, 0));
dummy.kit.dust = (p, d) => { for (let i = 0; i < 5; i++) { const b = bits[fi = (fi + 1) % FL]; b.p.copy(p); b.v.copy(d).multiplyScalar(-1.2).add(V(Math.random() - .5, Math.random() * 1.4, Math.random() - .5).multiplyScalar(2.4)); b.l = .6; flecks.setColorAt(fi, tc.set(tint.wood[i & 1])); } flecks.instanceColor.needsUpdate = true; };
const own = makeHands(ape, dummy, headset || coarse), paint = makePaint(scene, headset || coarse);
const others = r => games.near(r) || [...friends.values()].some(f => f.on && f.head.distanceTo(me.head) < r);   // another gorilla within reach
const armed = k => dummy.hold[k]?.part.kind === 'tool', gone = k => own.gone(k);
me.onGrab = k => {
  { const c = computer.aim(camera.getWorldPosition(aimO), me.look, me.head); if (c && !vr.on) { const a = me.hands[k]; a.grabAt = c.p.clone().add(V(0, .05, 0)); a.tether = false; computer.press(c.t); return true; } const gb = !vr.on && games.aim(camera.getWorldPosition(aimO), me.look, me.head); if (gb) { const a = me.hands[k]; a.grabAt = gb.p.clone().addScaledVector(me.look, -.05); a.tether = false; gb.b.press(gb.t); return true; } if (!vr.on && surgery.aim(camera.getWorldPosition(aimO), me.look, me.head)) { const a = me.hands[k]; a.grabAt = surgery.button.getWorldPosition(V()); a.tether = false; surgery.press(); return true; }
    const T = dummy.hold[k]?.part; if (T?.med && !vr.on) { if (T.organ !== undefined) { if (me.head.distanceTo(surgery.spot) < 2.4 && surgery.S.phase === 4) { const a = me.hands[k]; dummy.drop(k, V()); a.carry = a.tether = false; a.grabAt = surgery.root.localToWorld(V(0, .6, -.2)); surgery.act({ k: 'in', id: T.id }); play('wet', 1); return true; } putDown(k); return false; } if (surgery.over(me.head) && surgery.useful(T)) { me.hands[k].shaving = true; return true; } putDown(k); } }
  if (gone(k)) return false;
  const s = me.shoulder(me.hands[k], V()).add(me.head); if (dummy.hold[k]?.stow) { me.hands[k].inking = true; return true; }
  if (dummy.hold[k]?.part.rock && !dummy.surface(camera.getWorldPosition(aimO), me.look, s)) { throwIt(k); return false; }
  if (dummy.hold[k]?.part.gun) { shoot(k); return true; }
  if (armed(k)) { if (dummy.hold[k].part.rock || me.head.distanceTo(dummy.root.position) < 4 || others(3)) { me.hands[k].shaving = true; roll = me.hands[k].roll || 0; return true; } putDown(k); }
  const h = dummy.aimed(camera.getWorldPosition(aimO), me.look, s), q = dummy.surface(camera.getWorldPosition(aimO), me.look, s), a = me.hands[k]; a.downAt = clock; a.poke = q && { sh: q.sh, l: q.sh.m.worldToLocal(q.p.clone()), d: me.look.clone().transformDirection(q.sh.m.matrixWorld.clone().invert()) };
  if (!h) { if (!q) return false; if (dummy.kit.KIND(q.sh.p) === 3) gripSkin(k, q.sh, q.p); else { a.grabAt = q.p.clone(); a.tether = false; } return true; } grabPart(k, h); return true; };
/** A fistful of bare skin. */
function gripSkin(k, sh, at) { dummy.flesh.grip(k, sh, at); const a = me.hands[k]; a.tether = true; a.carry = a.high = false; a.grabAt = at.clone(); play('stretch', .5); }
function shoot(k) { const o = camera.getWorldPosition(V()); o.addScaledVector(me.look, max(0, a1.subVectors(me.head, o).dot(me.look))); if (dummy.guns.fire(k, o, me.look.clone())) kickView = { shotgun: .07, rifle: .011, revolver: .045 }[dummy.hold[k].part.model] || .028; }
let kickView = 0;
function grabPart(k, h) { const p = dummy.take(k, h), a = me.hands[k]; a.tether = p.on; a.carry = !p.on; a.high = p.kind === 'head'; a.grabAt = h.grab.clone().applyMatrix4(p.node.matrixWorld); play('stretch', .5); }
const throwIt = k => { const a = me.hands[k]; a.carry = a.shaving = a.guide = a.tether = a.inking = false; dummy.drop(k, me.look.clone().multiplyScalar(10.5).add(V(0, 1.1, 0)).add(me.vel)); };
const putDown = k => { const a = me.hands[k]; a.carry = a.shaving = a.guide = a.tether = a.inking = false; const T = dummy.hold[k]?.part; if (T?.med && surgery.over(me.head)) { dummy.drop(k, V()); surgery.shelve(T); return; } dummy.drop(k, me.look.clone().setY(0).multiplyScalar(1.2)); };
me.onRelease = k => { const h = dummy.hold[k], a = me.hands[k]; if (!vr.on && !self && a.poke && clock - a.downAt < .2 && (!h || h.part.on)) { if (h) dummy.drop(k, V()); a.tether = a.carry = a.high = false; a.jab = { t: 0, ...a.poke }; a.poke = null; return; } a.poke = null; if (h?.stow && !vr.on) { a.inking = a.guide = a.tether = false; a.carry = true; return; } if (armed(k) && !vr.on) { a.shaving = a.guide = a.tether = false; a.carry = true; dummy.hold[k].part.plan = null; return; } a.tether = a.carry = a.high = false; if (!h) return; if (!h.part.on) play('stretch', .3); if (h.part.med && vr.on && surgery.released(h.part)) { dummy.drop(k, V()); return; } dummy.drop(k, vr.on ? grips3[k].v.clone().multiplyScalar(1.3) : me.look.clone().multiplyScalar(5.5).add(me.vel).add(V(0, 2, 0))); };
/** Put the hand, and whatever it holds, where a.gp and a.gq say. */
function useHand(a, k) { a.guide = a.tether = true; a.carry = true; a.mode = 'hold'; a.grabAt = GP.clone().negate().applyQuaternion(a.gq).add(a.gp); const g = grips3[k], h = ape.arms[k].hand, close = a.p.distanceTo(a.grabAt) < .1; h.quaternion.slerp(a.gq, .7); if (close) { h.quaternion.copy(a.gq); h.position.lerp(a.grabAt, 1); } g.q.copy(h.quaternion); g.p.copy(GP).applyQuaternion(g.q).add(h.position); }
function updateDummy(dt) {
  dummyNear = me.head.distanceTo(dummy.root.position) < 30 || games.busy || [...friends.values()].some(f => f.on) || dummy.hold.some(Boolean);
  grips3.forEach((g, k) => { const h = ape.arms[k].hand; g.q.copy(h.quaternion); g.p.copy(GP).applyQuaternion(g.q).add(h.position); g.v.lerp(a1.subVectors(g.p, g.last).divideScalar(dt), .4); g.last.copy(g.p); });
  if (vr.on) grips.forEach(c => {
    const pad = c.src?.gamepad; if (!pad) return; const k = c.src.handedness === 'left' ? 0 : 1, trig = !!pad.buttons[0]?.pressed, sq = !!(pad.buttons[1]?.pressed || trig), fix = !!pad.buttons[4]?.pressed, mend = !!pad.buttons[5]?.pressed;
    if (games.war.on || games.dead) { if (k) games.war.trig(trig && !games.dead); c.sq = sq; c.trig = trig; if (fix && !c.fix) games.war.swap(); c.fix = fix; c.mend = mend; return; } if (games.roulette.on) { if (sq && !c.sq) games.roulette.vrGrip(k); if (trig && !c.trig) games.roulette.vrPull(k); c.sq = sq; c.trig = trig; c.fix = fix; c.mend = mend; return; }
    if (gone(k)) c.sq = true; else if (sq && !c.sq) { const h = dummy.near(k, [grips3[k].p, ape.arms[k].hand.position]), b = !h || (h.s > .5 && h.part.on && !h.part.small) ? dummy.bare(grips3[k].p) : null; if (b) gripSkin(k, b.sh, b.p); else if (h) grabPart(k, h); }
    else if (trig && !c.trig && dummy.hold[k]?.part.gun && dummy.guns.fire(k)) c.src.gamepad.hapticActuators?.[0]?.pulse?.(1, dummy.hold[k].part.model === 'shotgun' ? 140 : 70); c.trig = trig; if (!sq && c.sq) me.onRelease(k); c.sq = sq; if (fix && !c.fix) fixDummy(); c.fix = fix; if (mend && !c.mend) heal(); c.mend = mend;
  });
  for (let k = 0; k < 2; k++) {                                            // punches, and a gun held up where you look
    const a = me.hands[k], J = a.jab, T = dummy.hold[k]?.part; if (J) { if (!dummy.shells.includes(J.sh) || vr.on || gone(k)) { a.jab = null; continue; } J.t += dt; a.mode = 'hold'; a.guide = a.tether = true; const at = J.sh.m.localToWorld(J.l.clone()); a.grabAt = at.clone().addScaledVector(me.look, -.07); if (a.p.distanceTo(a.grabAt) < .1 || J.t > .24) { dummy.flesh.punch(J.sh, J.l, J.d, .95); if (gore && Math.random() < .5) own.bloody(k, .3); a.jab = null; a.guide = a.tether = false; me.free(a); } continue; }
    if (T?.gun && !vr.on && !self) { a.gp ||= V(); a.gq ||= new THREE.Quaternion(); const two = T.two, o = 1 - k; a.gq.copy(dummy.kit.aimAt(k)); a.gp.set(a.s * (two ? .15 : .2), two ? -.24 : -.2, two ? -.34 : -.5).applyQuaternion(a.gq).add(me.head); a.gq.multiply(q4.setFromAxisAngle(Z1, k ? -PI / 2 : PI / 2)); useHand(a, k);
      const b = me.hands[o]; if (two && dummy.hold[k].ease > .9 && !dummy.hold[o] && !gone(o) && b.mode === 'idle') { const H = ape.arms[o].hand; H.position.copy(T.node.localToWorld(two.clone().setX(b.s * .03))); H.quaternion.copy(T.node.quaternion).multiply(q4.setFromAxisAngle(Z1, PI + b.s * .5)); setArm(o); } setArm(k); }
  }
  for (let k = 0; k < 2; k++) {                                            // instruments at the operating table work by themselves while you hold the button
    const a = me.hands[k], T = dummy.hold[k]?.part; if (!a.shaving || !T?.med) continue; a.gp ||= V(); a.gq ||= new THREE.Quaternion(); if (!surgery.pose(T, me.shoulder(a, V()).add(me.head), me.look, dt, a.gp, a.gq, hm)) { a.guide = a.tether = false; continue; } useHand(a, k);
  }
  for (let k = 0; k < 2; k++) {                                            // mouse and touch: lay the blade where you point and drag it
    const a = me.hands[k]; if (a.shaving && dummy.hold[k]?.part.med) continue; if (!a.shaving || !armed(k)) { if (!a.pen && !self && !both && !a.jab && !dummy.hold[k]?.part.gun) a.guide = false; continue; }
    const T = dummy.hold[k].part, from = me.shoulder(a, V()).add(me.head), hit = T.plan ? null : dummy.surface(camera.getWorldPosition(aimO), me.look, from); a.gp ||= V(); a.gq ||= new THREE.Quaternion(); let posed = false;
    if (!T.slide) { posed = dummy.toolPose(T, hit, from, me.look, roll, dt, a.gp, a.gq); if (posed === 'over') { a.shaving = a.guide = a.tether = false; a.carry = true; continue; } }
    if (!hit && !posed) { if (a.guide && (a.lost = (a.lost || 0) + dt) > .25) { a.guide = a.tether = false; } continue; }
    a.lost = 0; if (T.slide) dummy.bladePose(hit, a.s, a.gp, a.gq, T); else if (!posed) { a.guide = false; continue; } useHand(a, k);
  }
  kickView *= exp(-14 * dt); if (kickView > .001 && !vr.on) view.pitch = min(1.35, view.pitch + kickView * dt * 9);
  games.pre(dt); for (const f of friends.values()) f.update(dt, clock); dummy.mode.free = vr.on; own.sync(); const had = [gone(0), gone(1)], stroke = max(dummy.update(dt, grips3), surgery.step(dt)); games.step(dt);
  for (let k = 0; k < 2; k++) {
    me.hands[k].gone = gone(k); if (gone(k) > had[k]) { if (dummy.hold[k]) putDown(k); me.free(me.hands[k]); me.hands[k].guide = me.hands[k].tether = me.hands[k].carry = false; me.hands[k].pad?.hapticActuators?.[0]?.pulse?.(1, 400); }
    const T = armed(k) && dummy.hold[k].part; if (T && T.fix) { const H = ape.arms[k].hand; hm.copy(H.matrixWorld.compose(H.position, H.quaternion, H.scale)).premultiply(T.fix); hm.decompose(H.position, H.quaternion, a3); setArm(k); }   // the hand stays on the handle while the blade is in its groove
  } if (stroke) for (let k = 0; k < 2; k++) if (armed(k)) me.hands[k].pad?.hapticActuators?.[0]?.pulse?.(min(.6, .15 + stroke * 8), 25);
  for (let k = 0; k < 2; k++) { const h = dummy.hold[k], a = me.hands[k]; if (h?.ripped && a.tether && !a.guide) { a.tether = false; a.carry = true; a.t = 1; a.p.copy(me.head).add(a.off); if (gore) own.bloody(k, h.part.small ? .5 : 1.1); a.pad?.hapticActuators?.[0]?.pulse?.(1, h.part.small ? 90 : 260); } else if (a.tether && h) a.pad?.hapticActuators?.[0]?.pulse?.(min(.7, h.tug / (h.part.need || .2) * .6), 20); if (a.thud || grips3[k].thud) { a.pad?.hapticActuators?.[0]?.pulse?.(grips3[k].thud || 1, 60); grips3[k].thud = 0; } }
}
const free = () => { self = both = null; if (view.back) { view.first = true; view.back = false; } for (const a of me.hands) a.jab = null, a.tether = a.carry = a.high = a.guide = a.shaving = a.inking = false; };
function fixDummy(far) { if (far !== true) { if (games.busy) return games.stop(); net.op({ t: 'reset' }); } for (const f of friends.values()) f.hands.wash(); free(); dummy.reset(); regrown(); own.wash(); paint.clear(); play('wood', 1); }
/** Grow your own fingers back, leaving the dummy and the drawings alone. */
const regrown = () => { me.hands.forEach((h, k) => { h.gone = 0; h.quiet = true; }); };
function heal() { net.op({ t: 'mend' }); free(); for (const k of [0, 1]) if (dummy.hold[k] && dummy.hold[k].part.own === true) dummy.drop(k, V()); dummy.mend(true); regrown(); own.wash(); play('pop', .6); }

/* ---------- playing with a friend ---------- */
const friends = new Map(); let sendT = 0;                                    // by seat: 0 is the host
/** On the wire my own body parts carry my seat, so p2Head is the same head for everybody. */
const outId = o => typeof o.p === 'string' && /^my(?=[LRHTO])/.test(o.p) ? { ...o, p: 'p' + net.slot + o.p.slice(2) } : o, inId = id => typeof id === 'string' && id.startsWith('p' + net.slot) && /^p\d[LRHTO]/.test(id) ? 'my' + id.slice(2) : id;
const net = makeNet({
  status: () => computer.status(),
  start() { if (!net.host) { games.left(); fixDummy(true); surgery.reset(); } dummy.net.tag = 'abcd'[net.slot]; dummy.setNet(o => net.op(outId(o))); },
  join(s) { let f = friends.get(s); if (!f) friends.set(s, f = makeFriend(scene, dummy, headset || coarse, 'p' + s)); f.come(); say('A friend is here.'); if (!net.host) return; if (games.busy) net.op({ t: 'reset' }, s); else { net.op({ t: 'reset' }); fixDummy(true); surgery.reset(); } },
  leave(s) { for (const p of [...dummy.parts, ...dummy.tools]) if (p.remote && (p.by === undefined || p.by === s)) { p.remote = p.fheld = false; p.still = 0; } dummy.mend('p' + s); friends.get(s)?.go(); },
  end() { dummy.setNet(null); for (const p of [...dummy.parts, ...dummy.tools]) if (p.remote) { p.remote = p.fheld = false; p.still = 0; } surgery.left(); if (!net.host) games.left(); },
  pose(m, from) { const f = friends.get(from); if (!f?.on) return; f.take(m); f.vr = !!m.v; if (from === 0) games.take(m.n); dummy.kit.moved(Array.isArray(m.l) ? m.l.map(a => Array.isArray(a) ? [inId(a[0]), ...a.slice(1)] : a) : null, from); },
  op(o, from) {
    const o2 = typeof o.p === 'string' ? { ...o, p: inId(o.p) } : o, f = friends.get(from);
    try {
      if (o.t === 'reset') { if (from === 0 || !games.busy) dummy.applying(() => fixDummy(true)); } else if (o.t === 'mend') dummy.applying(() => { dummy.mend('p' + from); f?.hands.wash(); }); else if (games.op(o, from)) return;
      else if (o.t === 'ink') { if (gore && Array.isArray(o.l)) for (const a of o.l.slice(0, 60)) if (Array.isArray(a) && a.length === 11 && a.every(Number.isFinite)) paint.lay(V(a[0], a[1], a[2]), V(a[3], a[4], a[5]), V(a[6], a[7], a[8]).normalize(), min(.2, a[9]), a[10], true); }
      else if (o.t === 'bonk') bonked(o); else if (/^med/.test(o.t)) surgery.op(o); else { const p = dummy.kit.byId(o2.p); p ? games.G.near(p.node.getWorldPosition(a1).clone(), () => dummy.kit.apply(o2, from)) : dummy.kit.apply(o2, from); }
    } catch (e) { console.warn('from friend', o.t, e); }
  }
}, window.KM_NET), computer = makeComputer(scene, net, (k, v) => play(k, v)), surgery = makeSurgery(scene, dummy, net, (k, v) => { if (window.meadow?.surgery.near !== false) play(k, v); }, headset || coarse); dummy.kit.playerAt = () => me.head; dummy.kit.eye = me.head; if (FURS[fur]) { surgery.fur = fur; surgery.tint(); }
const inked = []; paint.onLay = (a, b, n, w, k) => { if (net.together) inked.push([...a.toArray(), ...b.toArray(), ...n.toArray(), w, k].map(x => Math.round(x * 1e4) / 1e4)); };
/** A knock that sends a friend stumbling, and the other way round. The wounds travel by themselves. */
dummy.kit.friendHit = (out, w, head, own) => { if (own[0] === 'n') { const n = games.pool[+own.slice(1)]; if (n) n.flinch = 1; return; } const f = friends.get(+own[1]); if (!f?.on) return; f.hurt = .5; net.op({ t: 'bonk', d: out.clone().negate().toArray(), w, h: head ? 1 : 0 }, +own[1]); };
function bonked(o) { if (!Array.isArray(o.d) || o.d.length !== 3 || !o.d.every(Number.isFinite)) return; const d = V(...o.d).normalize(), w = max(0, min(2, +o.w || 0)); me.vel.addScaledVector(d, 1.5 * w); me.vel.y += .7 * w; ouch = min(1, ouch + .35 + w * .5); for (const h of me.hands) h.pad?.hapticActuators?.[0]?.pulse?.(min(1, .4 + w * .5), 180); }
let ouch = 0;
function netStep(dt) {
  computer.update(dt, clock); hudStep(dt); ouch = max(0, ouch - dt * 1.6); if (!vr.on) { $('ouch').style.opacity = gore ? ouch * .7 : 0; } if (vr.on && min(...workSpots.slice(1).map(s => s.distanceTo(me.head))) < 2.5) { const tips = []; for (let k = 0; k < 2; k++) { const d = !gone(k) && pens[k][ORDER.find(i => pens[k][i].on)]; tips.push(d ? own.tip(d).clone() : V(0, -99, 0)); } surgery.touch(tips); const h = computer.touch(tips) || games.boards[0].touch(tips) || games.boards[1].touch(tips); if (h) me.hands[h.i].pad?.hapticActuators?.[0]?.pulse?.(.5, 40); }
  if (!net.together) return; if (inked.length) { net.op({ t: 'ink', l: inked.splice(0, 60) }); } net.flush(); if ((sendT -= dt) > 0) return; sendT = .05; const r = x => Math.round(x * 1e3) / 1e3;
  net.pose({ h: shown.toArray().map(r), b: [py, lean.x, lean.z].map(r), k: [headYaw, Math.asin(max(-1, min(1, me.look.y)))].map(r), a: [0, 1].map(k => { const h = ape.arms[k].hand; return [...h.position.toArray(), ...h.quaternion.toArray()].map(r); }), c: own.hands.map(h => h.want.map(r)), f: fur, l: dummy.kit.moving().map(a => [outId({ p: a[0] }).p, ...a.slice(1)]), v: vr.on ? 1 : 0, n: net.host ? games.pack() : undefined });
}

/* ---------- pulling off your own fingers, and drawing with what is left ---------- */
let self = null;
/** Mouse, keyboard and touch: one hand comes up, the other takes a finger and hauls. In VR you just grab one. */
function pullOwn(what = 0) {
  if (self || both || vr.on || !playing || games.busy) return; if (what === 4) { const part = own.trunk.head, k = gone(1) ? 0 : 1; if (!part.on || gone(k)) return; for (const i of [0, 1]) if (dummy.hold[i]) putDown(i); me.emote = 0; if (view.first) { view.first = false; view.back = true; } self = { t: 0, k, b: 1 - k, part, took: false, at: V(me.hands[k].s * .2, .03, 0) }; return; } const pick = b => { if (gone(1 - b)) return null; const L = own.limbs[b]; return what === 0 ? (gone(b) ? null : own.hands[b].digits[ORDER.find(i => own.hands[b].digits[i].on)]) : what === 1 ? (L.hand.gone ? null : L.hand) : what === 2 ? (L.fore.gone ? null : L.fore) : L.upper.gone ? null : L.upper; };
  const b = pick(0) ? 0 : pick(1) ? 1 : -1; if (b < 0) return; const k = 1 - b;
  for (const i of [0, 1]) if (dummy.hold[i]) putDown(i); me.emote = 0; self = { t: 0, k, b, part: pick(b), took: false }; self.at = self.part.pts[1];
}
function selfStep(dt) {
  const { k, b, part } = self, a = me.hands[k], o = me.hands[b], show = (h, x, y, z) => { h.mode = 'hold'; h.guide = true; h.active = h.touch = h.grip = false; me.local(x, y, z, h.grabAt ||= V()).add(me.head); }; self.t += dt;
  if (part.kind === 'head') { if (!gone(b)) show(o, o.s * .24, .03, -.02); } else if (!gone(b) || gone(b) < 2) show(o, o.s * .1, part.limb ? -.2 : -.16, part.limb ? -.55 : -.5); if (!self.took) { part.kind === 'head' ? show(a, a.s * .26, .03, -.04) : show(a, a.s * .22, -.1, -.42); if (self.t > .3) { self.took = true; grabPart(k, { part, grab: self.at }); a.guide = false; a.mode = 'hold'; a.t = 0; } }
  else { if (a.tether) part.node.localToWorld(a.grabAt.copy(self.at)); const h = dummy.hold[k]; if (h?.ripped || self.t > 4.2) { if (h?.ripped) { h.stow = true; } else putDown(k); o.guide = false; me.free(o); self = null; } }
}
let both = null;
/** Both hands take hold of a body and haul it in two. along: 'x' side from side, 'y' top from bottom. */
function pullApart(along) {
  if (self || both || vr.on || !playing || games.busy || gone(0) || gone(1)) return; const hit = dummy.surface(camera.getWorldPosition(aimO), me.look, me.head, 2.2); let sh = hit && dummy.kit.KIND(hit.sh.p) === 3 ? hit.sh : null, d0 = 2.2; if (!sh) for (const s of dummy.shells) if (s.p.kind === 'torso' && !s.safe) { const d = s.m.localToWorld(V(0, -.4, 0)).distanceTo(me.head); if (d < d0) { d0 = d; sh = s; } } if (!sh) return;
  for (const i of [0, 1]) if (dummy.hold[i]) putDown(i); me.emote = 0; const L = sh.m.worldToLocal(me.head.clone()), z = L.z < 0 ? -.13 : .2, r = L.z < 0 ? 1 : -1; both = { t: 0, sh, along, took: false, l: me.hands.map(a => dummy.flesh.dig(sh, along === 'x' ? V(a.s * r * -.1, -.4, z) : V(a.s * r * -.03, a.s > 0 ? -.27 : -.54, z))) };
}
function bothStep(dt) {
  const B = both; B.t += dt; const end = () => { both = null; for (const k of [0, 1]) { const a = me.hands[k], h = dummy.hold[k]; a.guide = a.tether = false; if (h && !h.part.on) { a.carry = true; a.held = false; h.stow = true; } else { if (h) dummy.drop(k, V()); a.carry = false; me.free(a); } } };
  if (B.took && (dummy.hold[0]?.ripped || dummy.hold[1]?.ripped)) { if (gore) { own.bloody(0, 1); own.bloody(1, 1); } return end(); } if (B.t > 4 || (!B.took && !dummy.shells.includes(B.sh)) || (B.took && !dummy.hold.some(h => h?.skin))) return end();
  if (!B.took && B.t > .32) { B.took = true; me.hands.forEach((a, k) => { dummy.flesh.grip(k, B.sh, B.sh.m.localToWorld(B.l[k].clone())); dummy.hold[k].along = B.along; }); play('stretch', 1); }
  const w = B.l.map(l => B.sh.m.localToWorld(l.clone())), d = a1.subVectors(w[1], w[0]).normalize(), s = B.took ? min(.24, (B.t - .32) * .17) + sin(B.t * 31) * .006 : 0; me.hands.forEach((a, k) => { a.mode = 'hold'; a.guide = a.tether = true; (a.grabAt ||= V()).copy(w[k]).addScaledVector(d, k ? s : -s).addScaledVector(me.look, -.05); });
}
const pens = [0, 1].map(k => own.hands[k].digits), loose = k => { const h = dummy.hold[k]; return h && !h.part.on && h.part.kind === 'finger' ? h.part : null; }, brush = k => { const h = dummy.hold[k]; return h && !h.part.on && h.part.cap && h.part.kind !== 'eye' ? h.part : null; }, tipAt = V();
let noBlood = false; const bareSkin = () => { const q = dummy.surface(camera.getWorldPosition(aimO), me.look, a1.copy(me.head).setY(me.head.y - .27)); return q && dummy.kit.KIND(q.sh.p) === 3; };
/** Mouse and touch: reach out and put the fingertip, or the torn end you are holding, where you look. */
function aimPen() {
  noBlood = false; for (let k = 0; k < 2; k++) { const a = me.hands[k]; if (a.pen && !(drawing || a.inking)) { a.pen = false; a.guide = a.tether = false; a.carry = !!dummy.hold[k]; if (!a.held) me.free(a); } } if (self || both || !(drawing || me.hands.some(a => a.inking))) return;
  let k = me.hands.findIndex(a => a.inking); if (k < 0) k = [1, 0].find(i => loose(i)) ?? [1, 0].find(i => !dummy.hold[i] && !gone(i) && pens[i].some(d => d.on)) ?? -1; if (k < 0) return;
  const a = me.hands[k], fin = loose(k), d = fin ? null : pens[k][ORDER.find(i => pens[k][i].on)], from = me.shoulder(a, V()).add(me.head); paint.gather(me.head); const o = camera.getWorldPosition(aimO), far = 1.45 + o.distanceTo(me.head);
  let hit = paint.aim(o, me.look, far); const s = dummy.surface(o, me.look, from); if (s && (!hit || s.p.distanceTo(o) < hit.p.distanceTo(o))) hit = s; if (!hit || hit.p.distanceTo(from) > 1.5) { a.guide = false; if (a.pen) { a.mode = 'hold'; a.tether = a.carry = true; a.t = 9; } return; }
  if (fin) fin.cap.getWorldPosition(tipAt); else own.tip(d), tipAt.copy(d.tip); a.pen = a.guide = a.tether = true; a.mode = 'hold'; a.active = a.touch = a.grip = false; a.digit = d ? pens[k].indexOf(d) : -1; (a.grabAt ||= V()).copy(a.p).sub(tipAt).add(hit.p).addScaledVector(hit.n, .004); noBlood = !!d && d.wet <= 0 && tipAt.distanceTo(hit.p) < .1;
}
function ink(dt) {
  if (!gore) return; let wake = false; for (let k = 0; k < 2; k++) if ((vr.on ? brush(k) : loose(k)) || pens[k].some(d => d.on && d.wet > 0)) wake = true; if (wake) paint.gather(me.head);
  const use = (id, k, at, w, wet) => {                                       // returns metres drawn
    const sk = dummy.skinAt(at, wet > 0 ? w * .62 : 0); let l = 0; if (sk) { if (wet > 0) l = id.was ? min(.1, id.was.distanceTo(at)) : 0; (id.was ||= V()).copy(at); id.skin = sk; } else { id.skin = null; id.was = null; }
    const t = !sk && wet > 0 && paint.touch(at, w * .5 + .012); if (t) l = paint.draw(id, t.p, t.n, w, .62 - wet * .8); else if (!sk) paint.lift(id);
    if (l > .004) { me.hands[k].pad?.hapticActuators?.[0]?.pulse?.(.12, 18); if (Math.random() < l * 4) play('stretch', .22); } return l;
  };
  for (let k = 0; k < 2; k++) {
    const fin = vr.on ? brush(k) : loose(k); if (fin) { fin.cap.getWorldPosition(tipAt); use(fin, k, tipAt, fin.kind === 'finger' ? .05 : max(.05, min(.15, fin.wr * fin.k * 1.3)), 1); } if (gone(k)) continue;
    for (const d of pens[k]) {
      if (!d.on || d.held >= 0) continue; if (!vr.on && !(me.hands[k].pen && pens[k][me.hands[k].digit] === d)) { paint.lift(d); d.was = null; continue; } own.tip(d); const fresh = dummy.bloodAt(d.tip, k); if (fresh && d.wet < .9) { if (d.wet < .3) play('wet', .35); d.wet = 1; paint.lift(d); }
      const l = use(d, k, d.tip, .042, d.wet); if (!fresh && d.skin && d.skin.blood > .55 && d.wet <= 0) d.wet = 1; if (l && !fresh) d.wet = max(0, d.wet - l / 4); own.dipped(d);
    }
  }
}
/** What every finger is doing: the controller buttons in VR, the action at hand otherwise. */
function moveFingers(dt) {
  me.hands.forEach((h, k) => {
    const w = own.hands[k].want, held = dummy.hold[k]; if (gone(k)) { w.fill(.3); h.ghost = false; return; } if (vr.on) {
      const b = h.pad?.buttons || [], trig = b[0] ? max(b[0].value, b[0].touched ? .18 : 0) : 0, grip = b[1] ? max(b[1].value, b[1].touched ? .12 : 0) : 0, th = [2, 3, 4, 5, 6].some(i => b[i]?.pressed) ? 1 : [2, 3, 4, 5, 6].some(i => b[i]?.touched) ? .7 : 0;
      // A hand that writes or points (fist closed, finger off the trigger) must not shove you away from the page.
      const point = b[1]?.value > .6 && !b[0]?.touched && !b[0]?.pressed && pens[k][INDEX].on, speed = grips3[k].v.distanceTo(me.vel); h.ghost = !!held && !held.part.on && !held.part.war || (!held && point && speed < (h.ghost ? 3 : 1.2));
      w[INDEX] = trig; w[1] = w[0] = grip; w[THUMB] = th; if (held) { w[1] = w[0] = max(grip, .78); w[INDEX] = max(trig, .62); w[THUMB] = .7; } return;
    }
    const wave = i => .5 + .5 * sin(clock * 5.2 - i * 1.1 + k * 2); let c = .1;
    if (me.emote > 0) c = 1; else if (held) c = .8; else if (h.mode === 'gait') c = h.touch ? .05 : .5; else if (h.mode === 'reach' || h.mode === 'slam') c = 0; else if (h.mode === 'pull') c = .3; else if (!me.grounded) c = .2;
    if (h.jab || both?.took || held?.skin) c = 1; if (held?.part.gun) { w.fill(1); w[INDEX] = .45; return; } for (let i = 0; i < 4; i++) w[i] = c; if (h.mode === 'idle' && !held && me.emote <= 0) { const tap = playing ? .25 : max(0, sin(clock * .7 + k * 2.5)) * .6; for (let i = 0; i < 4; i++) w[i] = .05 + wave(i) * tap; }
    if (h.pen && h.digit >= 0) for (let i = 0; i < 4; i++) w[i] = i === h.digit ? .02 : .9; if (self && self.b === k) for (let i = 0; i < 4; i++) w[i] = .02;
  });
  own.pose(dt, clock);
}
let gore = store.get('km-gore') !== '0'; const setGore = on => { gore = on; dummy.setGore(on); store.set('km-gore', on ? '1' : '0'); $('blood').textContent = on ? 'Blood on' : 'Blood off'; paint.mesh.visible = on; if (!on) own.wash(); };
$('blood').onclick = () => setGore(!gore); $('fix').onclick = () => fixDummy();

/* ---------- fur picker ---------- */
$('furs').innerHTML = Object.entries(FURS).map(([n, c]) => `<label style="--c:${c}"><input type="radio" name="fur" value="${n}" id="fur-${n}"><span></span>${n}</label>`).join('');
const setFur = n => { if (!FURS[n]) n = 'Charcoal'; fur = n; ape.setFur(FURS[n]); own.setFur(FURS[n]); dummy.setFur(FURS[n]); $('fur-' + n).checked = true; store.set('km-fur', n); if (window.meadow) { surgery.fur = n; surgery.tint(); } };
$('furs').onchange = e => { setFur(e.target.value); hop = 1; }; let hop = 0; setFur(fur); setGore(gore);

/* ---------- VR: real hands drive the same solver ---------- */
const grips = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener('connected', e => { g.src = e.data; }); g.addEventListener('disconnected', () => { g.src = null; }); return g; });
const vr = { on: false, ready: false, last: V(), delta: V(), off: [V(), V()], rot: [new THREE.Quaternion(), new THREE.Quaternion()], aim: [new THREE.Quaternion(), new THREE.Quaternion()], yaw: 0, snap: false }, q = new THREE.Quaternion(), Y = V(0, 1, 0), a1 = V(), a2 = V(), a3 = V();
// A controller's grip has +Y running up the forearm and X out of the back of the hand; the model has fingers on -Z and its back on +Y.
const GRIPQ = [-1, 1].map(s => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, s), V(s, 0, 0), V(0, 1, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, s, 0), .5)));   // eased toward where the controller points
net.furOf = p => friends.get(p)?.fur;
const release = () => { for (const k of [0, 1]) if (dummy.hold[k]) takeGun(k); free(); for (const a of me.hands) { a.held = false; me.free(a); } drawing = false; }, takeGun = k => { dummy.drop(k, V(0, 0, 0)); const a = me.hands[k]; a.carry = a.shaving = a.guide = a.tether = a.inking = false; };
const games = makeGames({ scene, dummy, net, me, ape, own, friends, play, heal, vr, camera, coarse, lite: headset || coarse, release, takeGun, goneHand: k => gone(k) || self || both, giveGun: (k, T) => { grabPart(k, { part: T, grab: T.pts[0] }); },
  look(yaw) { if (vr.on) vr.yaw += wrap(yaw - me.yaw); me.yaw = py = headYaw = view.yaw = yaw; view.pitch = -.08; }, shoot(k) { if (!vr.on) return shoot(k); if (dummy.guns.fire(k)) me.hands[k].pad?.hapticActuators?.[0]?.pulse?.(dummy.hold[k].part.model === 'shotgun' ? 1 : .6, dummy.hold[k].part.model === 'shotgun' ? 140 : 50); },
  holdGun(k, gp, gq) { const a = me.hands[k]; a.gp ||= V(); a.gq ||= new THREE.Quaternion(); a.gp.copy(gp); a.gq.copy(gq).multiply(q4.setFromAxisAngle(Z1, k ? -PI / 2 : PI / 2)); useHand(a, k); setArm(k); }, buzz() { for (const h of me.hands) h.pad?.hapticActuators?.[0]?.pulse?.(.7, 120); }, ouch(d, f) { bonked({ d: d.toArray(), w: .15 + f * .5 }); ouch = min(1, ouch + .25 + f * .4); } });
games.G.hitMark = () => { hitT = .1; }; let hitT = 0;
/* the score, whose turn it is and how healthy you are: on the page, or on a small panel in front of you in VR */
const hudC = document.createElement('canvas'); hudC.width = 768; hudC.height = 256; const hudX = hudC.getContext('2d'), hudT = new THREE.CanvasTexture(hudC), hudM = new THREE.Mesh(new THREE.PlaneGeometry(.66, .22), new THREE.MeshBasicMaterial({ map: hudT, transparent: true, depthTest: false, fog: false, toneMapped: false })); hudT.colorSpace = THREE.SRGBColorSpace; hudM.position.set(0, -.34, -1); hudM.rotation.x = -.3; hudM.renderOrder = 99; hudM.visible = false; camera.add(hudM); let hudWas = '', hudAt = 0;
function hudStep(dt) {
  hitT -= dt; $('dot').classList.toggle('hit', hitT > 0); if (clock < hudAt) return; hudAt = clock + .1; const h = playing && games.hud(), key = JSON.stringify(h) + vr.on; if (key === hudWas) return; hudWas = key; const box = $('game'); box.hidden = !h || vr.on; $('hp').hidden = !h || vr.on || h.hp === undefined; hudM.visible = !!h && vr.on; document.body.classList.toggle('inwar', games.war.on); document.body.classList.toggle('gaming', games.busy); if (!h) return;
  if (!vr.on) { const line = (c, t) => { const d = document.createElement('div'); d.className = c; d.textContent = t; return d; }, s = line('score', ''); for (const [t, c] of h.score) { const e = document.createElement('span'); e.textContent = t; e.style.color = c; s.append(e); } const L = [s]; if (h.big) L.push(line('big', h.big)); if (h.small) L.push(line('small', h.small)); box.replaceChildren(...L); $('hp').hidden = h.hp === undefined; if (h.hp !== undefined) { $('hp').firstElementChild.style.width = h.hp + '%'; $('hp').lastElementChild.textContent = `${h.hp}  ${h.gun}`; } return; }
  hudX.clearRect(0, 0, 768, 256); hudX.fillStyle = '#0a1c14b8'; hudX.beginPath(); hudX.roundRect(0, 0, 768, 256, 34); hudX.fill(); const T = (t, x, y, px, c) => { hudX.font = `${px}px "Lilita One", Impact, sans-serif`; const w = hudX.measureText(t).width; if (w > 730) hudX.font = `${px * 730 / w}px "Lilita One", Impact, sans-serif`; hudX.fillStyle = c; hudX.textAlign = 'center'; hudX.textBaseline = 'middle'; hudX.fillText(t, x, y); };
  h.score.forEach(([t, c], i) => T(t, 768 * (i + .5) / h.score.length, 46, 42, c)); if (h.big) T(h.big, 384, 120, 58, '#ffffff'); else if (h.hp !== undefined) { hudX.fillStyle = '#00000080'; hudX.fillRect(134, 98, 500, 40); hudX.fillStyle = h.hp > 35 ? '#5fd06a' : '#e5432f'; hudX.fillRect(134, 98, 5 * h.hp, 40); T(h.gun, 384, 119, 32, '#ffffff'); } if (h.small) T(h.small, 384, 200, 34, '#ffe07a'); hudT.needsUpdate = true;
}
const LIVE = 'https://vaultkiller2013-jpg.github.io/monkey-playground/knuckle-meadow/', say = t => { $('note').textContent = t; };
let canVR = false; const workSpots = [dummy.root.position, computer.spot, surgery.spot, games.boards[0].spot, games.boards[1].spot, V(ROULETTE.x, ROULETTE.y + .9, ROULETTE.z)];
/** Why VR can't start here, in words a player can act on. Empty when it can. */
async function whyNotVR() {
  if (!navigator.xr) return window.self !== window.top || !isSecureContext ? `VR can't start from this page. Open ${LIVE} in your headset's browser.` : headset ? 'This headset browser has VR turned off for this page. Update the browser, then reload.' : `This browser has no VR. Open ${LIVE} in the headset's own browser, or use Chrome or Edge on a PC with the headset connected.`;
  try { if (await navigator.xr.isSessionSupported('immersive-vr')) return ''; } catch { return `VR is blocked on this page. Open ${LIVE} directly in your headset's browser.`; }
  return headset ? 'The headset says VR is not available. Close other VR apps, then reload this page.' : `No headset found on this computer. Open ${LIVE} in the headset's own browser. For a headset plugged into a PC, start Quest Link, SteamVR or its own app first, then press Enter VR again.`;
}
const checkVR = async () => { const why = await whyNotVR(); canVR = !why; if (canVR && !vr.on) say('VR is ready. Touch the ground and shove to move; the right stick turns. At the dummy, squeeze to grab and pull, punch with a fist, or grab bare skin to peel it; with both hands you can pull him in half. Hold a gun with the grip and fire with the trigger. Push the saw, swing the knife, press the drill in, hit or throw with the rock; A or X puts him back together. Grab your own finger, hand, forearm or upper arm or your own head and pull to take it off; draw with the torn end, or dip a fingertip in blood. B or Y grows you back. Roulette and war have START buttons you press with a fingertip; in a war the trigger shoots and A or X swaps guns.'); return why; };
checkVR(); navigator.xr?.addEventListener?.('devicechange', checkVR);
$('vr').onclick = async () => {
  audio(); if (!canVR) { const why = await checkVR(); if (why) return say(why); }
  let s; try { s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); }
  catch (e) { return say(e.name === 'SecurityError' ? 'The browser needs a fresh press. Press Enter VR once more.' : `VR did not start (${e.name}: ${e.message}). If the browser asked for permission, allow it, then press Enter VR again.`); }
  try {
    renderer.xr.setReferenceSpaceType((s.enabledFeatures ? s.enabledFeatures.includes('local-floor') : true) ? 'local-floor' : 'local'); await renderer.xr.setSession(s); renderer.xr.setFoveation(1);
  } catch (e) { s.end().catch(() => { }); return say(`VR opened but the game could not draw in it (${e.name}: ${e.message}).`); }
  vr.on = true; vr.ready = false; vr.top = 0; playing = true; vr.yaw = view.yaw; document.body.classList.add('playing');
  const keep = world.grass.instanceCount; world.grass.instanceCount = min(keep, headset ? 26000 : 60000);
  s.addEventListener('end', () => { vr.on = false; for (const h of me.hands) h.ghost = false; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.scale.set(1, 1, 1); world.grass.instanceCount = keep; size(); stop(); });
};
function readVR(frame) {
  const space = renderer.xr.getReferenceSpace(), pose = frame?.getViewerPose(space); if (!pose) return null;
  const p = pose.transform.position, o = pose.transform.orientation; a1.set(p.x, p.y, p.z); if (!vr.ready) { vr.last.copy(a1); vr.ready = true; }
  q.setFromAxisAngle(Y, vr.yaw); vr.delta.subVectors(a1, vr.last).clampLength(0, .4).applyQuaternion(q); vr.last.copy(a1); vr.top = max(a1.y, (vr.top || a1.y) - .00015); vr.tall = .92 - max(0, vr.top - a1.y - .08); vr.lift = surgery.over(me.head) ? .2 : 0; vr.work = workSpots.some(s => s.distanceTo(me.head) < 3);
  for (const g of grips) {
    if (!g.src?.gripSpace) continue; const k = g.src.handedness === 'left' ? 0 : 1, gp = frame.getPose(g.src.gripSpace, space); me.hands[k].pad = g.src.gamepad;
    if (gp) vr.off[k].set(gp.transform.position.x, gp.transform.position.y, gp.transform.position.z).sub(a1).applyQuaternion(q); if (gp) { const r = gp.transform.orientation; vr.rot[k].set(r.x, r.y, r.z, r.w).premultiply(q).multiply(GRIPQ[k]); } const tr = g.src.targetRaySpace && frame.getPose(g.src.targetRaySpace, space); if (tr) { const r = tr.transform.orientation; vr.aim[k].set(r.x, r.y, r.z, r.w).premultiply(q); }
    const x = g.src.gamepad?.axes?.[2] || 0; if (k === 1) { if (Math.abs(x) > .7 && !vr.snap) { vr.yaw -= Math.sign(x) * PI / 6; vr.snap = true; } else if (Math.abs(x) < .3) vr.snap = false; }
  }
  a2.set(0, 0, -1).applyQuaternion(new THREE.Quaternion(o.x, o.y, o.z, o.w)).applyQuaternion(q); me.look.copy(a2); if (hypot(a2.x, a2.z) > .3) me.yaw = atan2(-a2.x, -a2.z);
  return vr;
}

/* ---------- posing the gorilla ---------- */
const lean = { x: 0, z: 0 }, bodyQ = new THREE.Quaternion(), headQ = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), sh = V(), wr = V(), pole = V(), hn = [V(0, 1, 0), V(0, 1, 0)], fwd = V(), rt = V(), hm = new THREE.Matrix4(), hq = new THREE.Quaternion(), shown = me.head.clone();
let blink = 2, headYaw = PI, py = PI;
function wrap(a) { return atan2(sin(a), cos(a)); }
function pose(dt) {
  py += wrap(me.yaw - py) * (1 - exp(-20 * dt));
  const k = 1 - exp(-9 * dt), c = cos(py), s = sin(py), f = -(me.vel.x * s + me.vel.z * c), r = me.vel.x * c - me.vel.z * s;
  const near = playing ? max(0, min(1, (1.02 - (me.clear ?? 1)) / .6)) : 0; lean.x += (max(-.3, min(PI / 4, .1 + f * .062 + near * PI / 4)) - lean.x) * k;   // the closer to the ground, the further the body swings out behind, up to 45 degrees
  lean.z += (max(-.3, min(.3, -r * .05)) - lean.z) * k;
  hop = max(0, hop - dt * 2.4); const lift = sin(hop * PI) * .22, breath = sin(clock * 1.9);
  shown.copy(me.head); shown.y += lift + (playing ? 0 : breath * .006);
  ape.body.position.copy(shown); ape.body.quaternion.copy(bodyQ.setFromEuler(e1.set(-lean.x, py, lean.z))); ape.body.scale.set((1 + breath * .008) * K, K, (1 + breath * .018) * K);
  let ty = atan2(-me.look.x, -me.look.z), tp = Math.asin(max(-1, min(1, me.look.y)));
  if (!playing) { ty = py + sin(clock * .6) * .22 + sin(clock * 1.7) * .05; tp = .03 + sin(clock * .9) * .05; }
  const rel = max(-1.15, min(1.15, wrap(ty - py))); headYaw += wrap(py + rel - headYaw) * (1 - exp(-12 * dt));
  ape.head.position.copy(shown); ape.head.quaternion.copy(headQ.setFromEuler(e1.set(tp * .8, headYaw, playing ? 0 : sin(clock * .8) * .05)));
  blink -= dt; if (blink < -.13) blink = 1.5 + Math.random() * 3.5; for (const l of ape.lids) l.rotation.x = blink < 0 ? -.75 : .72;
  const first = vr.on || (playing && view.first); ape.head.visible = !first; if (!own.trunk.head.on) { const n = own.trunk.head.node; n.visible = !first || n.position.distanceTo(me.head) > .3; }   // never from the inside ape.body.visible = !vr.on && !(first && me.hands.some(h => h.pen));
  me.hands.forEach((h, i) => {
    const arm = ape.arms[i]; sh.copy(ARM.shoulder); sh.x *= arm.s; sh.applyQuaternion(ape.body.quaternion).add(shown);
    // Turn the hand to lie flat on what it touches; otherwise follow the arm.
    const rest = h.touch || (me.grounded && h.mode === 'idle' && me.emote <= 0) || h.mode === 'gait';
    a3.copy(h.touch ? h.n : Y); fwd.set(-sin(py), 0, -cos(py));
    if (!rest) { a1.subVectors(h.p, sh).normalize(); fwd.lerp(a1, .75).normalize(); a3.copy(Y).addScaledVector(fwd, -fwd.y).normalize(); if (me.emote > 0) { fwd.set(-cos(py) * arm.s, .5, sin(py) * arm.s).normalize(); a3.set(-sin(py), 0, -cos(py)); } }
    else if (Math.abs(a3.y) < .6) fwd.copy(Y);
    if (h.pen && h.guide) { fwd.copy(me.look).multiplyScalar(.8).addScaledVector(a1.subVectors(h.p, sh).normalize(), .5).normalize(); a3.copy(Y).addScaledVector(fwd, -fwd.y); if (a3.lengthSq() < .05) a3.set(-sin(py), 0, -cos(py)); a3.normalize(); }
    if (vr.on) { fwd.set(0, 0, -1).applyQuaternion(vr.rot[i]); if (!h.touch) a3.set(0, 1, 0).applyQuaternion(vr.rot[i]); if (Math.abs(fwd.dot(a3)) > .95) fwd.set(0, 1, 0).applyQuaternion(vr.rot[i]); }
    hn[i].lerp(a3, 1 - exp(-22 * dt)).normalize();
    fwd.addScaledVector(hn[i], -fwd.dot(hn[i])).normalize(); rt.crossVectors(hn[i], fwd).negate(); hm.makeBasis(rt, hn[i], fwd.negate()); hq.setFromRotationMatrix(hm); arm.hand.quaternion.slerp(hq, 1 - exp(-24 * dt));
    arm.hand.position.copy(h.p).addScaledVector(hn[i], .042 * HS - .07);
    wr.set(0, .025, .07).applyQuaternion(arm.hand.quaternion).add(arm.hand.position);
    pole.set(c * arm.s * 1, -.15, -s * arm.s * 1); pole.x += s * .75; pole.z += c * .75; if (h.guide) pole.y = -2.2; poseArm(arm, sh, wr, pole.normalize()); arms2[i].sh.copy(sh); arms2[i].pole.copy(pole);
  });
}
const arms2 = [0, 1].map(() => ({ sh: V(), pole: V() })), setArm = i => { const arm = ape.arms[i]; wr.set(0, .025, .07).applyQuaternion(arm.hand.quaternion).add(arm.hand.position); poseArm(arm, arms2[i].sh, wr, arms2[i].pole); };

/* ---------- camera ---------- */
const dir = V(), side = V(), eye = V(), tgt = V();
function aimCamera(dt) {
  dir.set(-sin(view.yaw) * cos(view.pitch), sin(view.pitch), -cos(view.yaw) * cos(view.pitch));
  if (vr.on) { q.setFromAxisAngle(Y, vr.yaw); rig.quaternion.copy(q); rig.position.copy(me.head).sub(a1.copy(vr.last).applyQuaternion(q)); return; }
  if (!playing) {                                                            // title shot: low hero angle on the gorilla's face
    const wide = innerWidth / innerHeight > 1.05, a = me.yaw + PI + (calm ? 0 : sin(clock * .17) * .16) + .32, d = wide ? 2.45 : 3.1;
    fwd.set(sin(a), 0, cos(a)).negate(); side.set(-fwd.z, 0, fwd.x);
    eye.copy(me.head).addScaledVector(fwd, -d); eye.y = max(me.head.y - .12, height(eye.x, eye.z) + .45);
    tgt.copy(me.head).addScaledVector(side, wide ? -.78 : 0); tgt.y += wide ? -.26 : -.95;
  } else if (games.dead) { const A = games.rag.at; tgt.set(A.x, A.y + .1, A.z); a2.set(sin(view.yaw) * .9, .55, cos(view.yaw) * .9).normalize(); const hit = ray(a1.copy(A).setY(A.y + .35), a2, 3, .16); eye.copy(a1).addScaledVector(a2, hit < 0 ? 3 : max(.5, hit)); }
  else if (view.first) { eye.copy(me.head).addScaledVector(dir, .1); eye.y += .05; tgt.copy(eye).add(dir); camPos.copy(eye); camAim.copy(tgt); }
  else {
    const sit = games.roulette.seated, S = games.roulette.S, self_ = sit && S.ph === 'cock' && S.at === S.turn && S.who[S.turn] === 'p' + net.slot; if (self_) { const y = me.yaw; eye.set(me.head.x - sin(y) * 1.25 + cos(y) * .85, me.head.y + .18, me.head.z - cos(y) * 1.25 - sin(y) * .85); tgt.copy(me.head); tgt.y -= .06; } else {
    side.set(cos(view.yaw), 0, -sin(view.yaw)); a1.copy(me.head).addScaledVector(side, sit ? .5 : games.war.on ? .6 : .28); a1.y += sit ? .2 : games.war.on ? .24 : .38; const lift = view.pitch > 0 ? view.pitch * .45 : view.pitch; a2.set(sin(view.yaw) * cos(lift), -sin(lift), cos(view.yaw) * cos(lift));
    const far = sit ? 1.25 : games.war.zoom ? 1.1 : games.war.on ? 2 : view.dist, hit = ray(a1, a2, far, .16); eye.copy(a1).addScaledVector(a2, hit < 0 ? far : max(.35, hit)); tgt.copy(a1).addScaledVector(dir, 6); }
  }
  const k = playing ? 1 - exp(-26 * dt) : 1 - exp(-4.5 * dt); camPos.lerp(eye, k); camAim.lerp(tgt, k);
  camera.position.copy(camPos); camera.lookAt(camAim);
  const wantFov = (games.war.zoom ? -24 : 0) + (playing ? (view.first ? 94 : 64) : 44) + (playing ? min(9, me.vel.length()) * .9 : 0); camera.fov += (wantFov - camera.fov) * (1 - exp(-6 * dt)); camera.updateProjectionMatrix();
}

/* ---------- the loop ---------- */
let last = performance.now(), slow = 0, frames = 0, holdT = 0;
const size = () => { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
function step(dt, frame) {
  clock += dt;
  let v = null;
  if (vr.on) { v = readVR(frame); if (!v) return; }
  else {
    const x = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + stick.x, z = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) + stick.y, c = cos(view.yaw), s = sin(view.yaw);
    turn((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0), 2.1 * dt);
    me.move.set(x * c + z * s, 0, -x * s + z * c).clampLength(0, 1); me.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || (stick.id !== null && hypot(stick.x, stick.y) > .97);
    if (playing) {
      dir.set(-sin(view.yaw) * cos(view.pitch), sin(view.pitch), -cos(view.yaw) * cos(view.pitch)); me.look.copy(dir);
      const busy = me.hands.some(h => h.mode !== 'idle' && h.mode !== 'gait'), to = busy || view.first ? view.yaw : me.move.lengthSq() > .01 ? atan2(-me.move.x, -me.move.z) : me.yaw;
      me.yaw += wrap(to - me.yaw) * (1 - exp(-10 * dt));
    }
  }
  const seat = !vr.on && games.roulette.seated; if (games.dead) { me.vel.set(0, 0, 0); if (v) { me.head.add(vr.delta); me.hands.forEach((a, k) => { a.p.copy(me.head).add(vr.off[k]); a.touch = false; a.quiet = true; }); } } else { if (seat) me.move.set(0, 0, 0); me.update(dt, v); if (seat) { me.head.x = seat.x; me.head.z = seat.z; me.vel.x = me.vel.z = 0; } }
  if (me.emote > 0 && Math.floor((1.5 - me.emote) * 17 / PI) > beats) { beats++; play('chest', .9); }
  if (self) selfStep(dt); if (both) bothStep(dt); if (games.dead) { shown.copy(me.head); ape.head.visible = true; } else pose(dt); updateDummy(dt); moveFingers(dt); aimPen(); ink(dt); netStep(dt); aimCamera(dt);
  if (playing && !vr.on && (holdT -= dt) < 0) { holdT = .1; const blade = (armed(0) || armed(1)) && !dummy.hold.some(h => h?.part.med), at = dummy.hold.some(h => h && h.part.kind !== 'tool') || blade && dummy.hold[0] && dummy.hold[1] ? null : dummy.aimed(camera.getWorldPosition(aimO), me.look, a1.copy(me.head).setY(me.head.y - .27)); const med = dummy.hold.find(h => h?.part.med)?.part, ck = computer.aim(aimO, me.look, me.head); const gb = games.aim(aimO, me.look, me.head); $('what').textContent = gb ? gb.label.toLowerCase() : games.busy ? '' : ck ? (ck.t.length > 1 ? ck.t.toLowerCase() : 'press ' + ck.t) : surgery.aim(aimO, me.look, me.head) ? 'start the operation' : med ? (med.organ !== undefined ? 'click over him to put the ' + med.label + ' in' : surgery.useful(med) ? 'hold to use the ' + med.label : 'click to put the ' + med.label + ' back') : noBlood ? 'dip it in blood first' : (blade && (me.head.distanceTo(dummy.root.position) < 2.6 || others(2.6))) || dummy.hold.some(h => h?.part.gun) ? (coarse ? (dummy.hold.some(h => h?.part.gun) ? 'tap to shoot' : dummy.hold.some(h => h?.part.rock) ? 'tap him to smash, tap elsewhere to throw' : 'hold on him to use it') : say2()) : at ? (at.part.on && dummy.zoneOf(at.part, at.grab)?.label) || at.part.label : at === undefined || dummy.hold.some(Boolean) ? '' : bareSkin() ? (coarse ? 'tap to punch, hold to peel' : 'tap to punch, hold to peel, J or K to rip in half') : ''; $('dot').classList.toggle('rip', !!at); $('dot').classList.toggle('on', !!me.findHold(me.hands[1]) || !!me.findHold(me.hands[0])); }

  const U = world.uniforms, mid = playing ? me.head : camPos; U.uTime.value = clock; U.uMid.value.copy(mid); U.uPush.value[0].set(me.head.x, me.head.y - .7, me.head.z, .62); me.hands.forEach((h, i) => U.uPush.value[i + 1].set(h.p.x, h.p.y, h.p.z, .34));
  world.sky.position.copy(vr.on ? me.head : camPos);
  sun.target.position.set(Math.round(mid.x), Math.round(mid.y), Math.round(mid.z)); sun.position.copy(sun.target.position).addScaledVector(world.sun, 45);
  bits.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.v.y -= 7 * dt; b.p.addScaledVector(b.v, dt); } const s = max(0, b.l) * 1.5; m4.compose(b.p, q4.setFromAxisAngle(ax, clock * 9 + i), a3.set(s, s, s)); flecks.setMatrixAt(i, m4); }); flecks.instanceMatrix.needsUpdate = true;
  if (ac) { wind.gain?.gain.setTargetAtTime(.05 + min(.4, me.vel.length() * .03), ac.currentTime, .15); if ((nextBird -= dt) < 0) { nextBird = 2 + Math.random() * 7; play('bird'); } }
}
function tick(now, frame) {
  const raw = (now - last) / 1000, dt = min(.05, max(.001, raw)); last = now; step(dt, frame); renderer.render(scene, camera);
  if (!vr.on && raw < .3 && document.visibilityState === 'visible') {          // ease off on slow machines
    slow += raw; if (++frames === 50) { const avg = slow / 50; slow = frames = 0; if (avg > .024 && clock > 2) { if (dpr > .8) { dpr = max(.8, dpr * .82); renderer.setPixelRatio(dpr); size(); } else world.grass.instanceCount = max(9000, world.grass.instanceCount * .75 | 0); } }
  }
}
function boot(saved) {
  if (saved?.at) { me.head.fromArray(saved.at); me.yaw = saved.yaw; view.yaw = saved.look; }
  for (let i = 0; i < 30; i++) me.update(1 / 60); pose(1); aimCamera(1); document.body.classList.add('ready'); renderer.setAnimationLoop(tick);
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ at: me.head.toArray(), yaw: me.yaw, look: view.yaw }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.meadow = { me, view, ape, scene, camera, renderer, step, start, stop, world, keys, sdf, focus, dummy, clips, vr, own, paint, heal, pullOwn, net, computer, surgery, friends, games, get friend() { return [...friends.values()].find(f => f.on); } };
