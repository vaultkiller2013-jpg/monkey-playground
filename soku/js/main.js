import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Player, CFG } from './physics.js';
import { buildFacility, SWATCHES } from './facility.js';
import { buildMonkey } from './monkey.js';
import { SH, setLite } from './shade.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), STEP = 1 / 120;
const say = async s => { $('load').textContent = s; await new Promise(r => setTimeout(r, 30)); };

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.xr.enabled = true; renderer.xr.setFramebufferScaleFactor(.95);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#050505'); scene.fog = new THREE.FogExp2('#1c1813', .016);
  const camera = new THREE.PerspectiveCamera(82, 1, .04, 60), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
  await Promise.race([document.fonts.load('40px "Saira Stencil One"').then(() => document.fonts.load('40px "Saira Semi Condensed"')), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  await say('Building the hall'); const hall = buildFacility(renderer); scene.add(hall.scene);
  await say('Lighting it');
  { const pm = new THREE.PMREMGenerator(renderer), room = new THREE.Scene(); hall.mirror.visible = false; hall.scene.position.set(0, -4.2, 0); room.add(hall.scene); room.updateMatrixWorld(true); scene.environment = pm.fromScene(room, .015, .1, 40).texture; hall.scene.position.set(0, 0, 0); scene.add(hall.scene); hall.mirror.visible = true; scene.environmentIntensity = .75; }
  await say('Waking the monkey'); const ape = buildMonkey(); scene.add(ape.group);
  const sound = new Sound(), pl = new Player(hall.world, { x: 0, y: 1.5, z: 0 }, 0);
  const setFur = c => { ape.uniforms.uFur.value.set(c); hall.info.color = c; try { localStorage.setItem('soku-fur', c); } catch {} };
  try { const c = localStorage.getItem('soku-fur'); if (SWATCHES.includes(c)) setFur(c); } catch {}

  /* ---- desktop picture: bloom and film output ---- */
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, 1); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  let ratio = Math.min(devicePixelRatio, 1.5);
  const size = () => { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); };
  addEventListener('resize', size); size();

  /* ---- state ---- */
  let mode = 'menu', third = false, acc = 0, time = 0, last = performance.now(), slow = 0, fastT = 0, dip = 0, camY = null;
  const keys = new Set(), grab = [false, false], inp = { x: 0, z: 0, run: false, jump: false, grab };

  /* ---- keyboard and mouse ---- */
  const locked = () => document.pointerLockElement === $('c');
  const play = () => { mode = 'play'; document.body.dataset.mode = 'play'; camY = null; sound.start(); pl.reset(0); ape.snap(); $('c').focus(); try { $('c').requestPointerLock()?.catch?.(() => {}); } catch {} };
  const menu = () => { if (mode === 'play') { mode = 'menu'; document.body.dataset.mode = 'menu'; keys.clear(); grab[0] = grab[1] = false; } };
  $('play').onclick = play;
  document.addEventListener('pointerlockchange', () => { if (!locked()) menu(); });
  addEventListener('keydown', e => { if (mode !== 'play') return; if (e.code === 'Escape') return menu(); if (e.code === 'KeyV' && !e.repeat) { third = !third; camY = null; } if (e.code === 'KeyR' && !e.repeat) { pl.reset(0); ape.snap(); camY = null; } keys.add(e.code); if (/Space|Arrow|Tab/.test(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); grab[0] = grab[1] = false; });
  addEventListener('mousemove', e => { if (mode !== 'play') return; pl.yaw -= e.movementX * .0023; pl.pitch = THREE.MathUtils.clamp(pl.pitch - e.movementY * .0023, -1.45, 1.45); });
  addEventListener('mousedown', e => { if (mode === 'play' && e.button !== 1) grab[e.button ? 1 : 0] = true; }); addEventListener('mouseup', e => { if (e.button !== 1) grab[e.button ? 1 : 0] = false; }); addEventListener('contextmenu', e => e.preventDefault());

  /* ---- headset ---- */
  const vr = { prev: null, yaw: 0, turned: false, off: [new THREE.Vector3(-.25, -.5, -.2), new THREE.Vector3(.25, -.5, -.2)], old: null, aims: [-1, 1].map(s => ({ fwd: new THREE.Vector3(0, 0, -1), back: new THREE.Vector3(s, 0, 0) })), pads: [null, null] };
  const xrOk = navigator.xr ? await navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : false;
  document.body.dataset.xr = xrOk ? 'yes' : 'no';
  const setQuality = lite => { setLite(lite); hall.lite(lite); renderer.shadowMap.enabled = !lite; ape.skin.material.needsUpdate = true; hall.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); };
  $('vr').onclick = async () => {
    $('note').textContent = ''; sound.start();
    try {
      const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      renderer.xr.setReferenceSpaceType('local'); setQuality(true); await renderer.xr.setSession(s); renderer.xr.setFoveation(1);
      mode = 'vr'; document.body.dataset.mode = 'vr'; vr.prev = vr.old = null; vr.yaw = 0; pl.reset(0); ape.snap();
      renderer.xr.getReferenceSpace().addEventListener('reset', () => { vr.prev = null; });
      s.addEventListener('end', () => { mode = 'menu'; document.body.dataset.mode = 'menu'; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); setQuality(false); camera.fov = 82; camera.scale.set(1, 1, 1); size(); pl.reset(0); ape.snap(); });
    } catch (e) { $('note').textContent = 'The headset did not open: ' + e.message + '. Close other VR apps and press the button again.'; }
  };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
  const zero = { x: 0, y: 0, z: 0 };
  function vrFrame(frame, dt) {
    const ref = renderer.xr.getReferenceSpace(), vp = ref && frame.getViewerPose(ref); if (!vp) return;
    const s = renderer.xr.getSession(), hl = vp.transform.position, ho = vp.transform.orientation;
    const pads = [null, null]; for (const i of s.inputSources) if (i.handedness === 'left' || i.handedness === 'right') pads[i.handedness === 'left' ? 0 : 1] = i;
    vr.pads = pads; let snap = 0; const ax = pads[1]?.gamepad?.axes, sx = ax ? (Math.abs(ax[2] || 0) > Math.abs(ax[0] || 0) ? ax[2] : ax[0]) : 0;
    if (Math.abs(sx) > .7 && !vr.turned) { vr.turned = true; snap = sx > 0 ? -Math.PI / 4 : Math.PI / 4; vr.yaw += snap; } else if (Math.abs(sx) < .3) vr.turned = false;
    R.setFromAxisAngle(Y, vr.yaw);
    const headNow = A.set(hl.x, hl.y, hl.z).clone(), moved = vr.prev && !snap ? headNow.clone().sub(vr.prev).applyQuaternion(R) : new THREE.Vector3(); if (moved.length() > .5) moved.set(0, 0, 0); vr.prev = headNow;
    pads.forEach((p, i) => { const g = p && frame.getPose(p.gripSpace || p.targetRaySpace, ref); if (!g) return; const q = g.transform; vr.off[i].set(q.position.x, q.position.y, q.position.z).sub(headNow).applyQuaternion(R);
      // fingers follow where the controller points; the back of the hand comes from how it is gripped, eased a little towards level
      const ray = frame.getPose(p.targetRaySpace, ref)?.transform.orientation || q.orientation, a = vr.aims[i], k = i ? 1 : -1; Q.set(ray.x, ray.y, ray.z, ray.w).premultiply(R); a.fwd.set(0, 0, -1).applyQuaternion(Q);
      Q.set(q.orientation.x, q.orientation.y, q.orientation.z, q.orientation.w).premultiply(R); a.back.set(k, 0, 0).applyQuaternion(Q); a.back.y += 1.3 * Math.min(1, a.back.y + 1); a.back.normalize();
    });
    Q.set(ho.x, ho.y, ho.z, ho.w).premultiply(R); E.setFromQuaternion(Q, 'YXZ'); pl.yaw = E.y; pl.pitch = E.x; vr.roll = E.z;
    if (snap || !vr.old) { vr.old = vr.off.map(o => o.clone()); pl.hands.forEach((h, i) => { h.touch = false; h.next = null; h.pos = pl.w.cast(pl.p, { x: pl.p.x + vr.off[i].x, y: pl.p.y + vr.off[i].y, z: pl.p.z + vr.off[i].z }, CFG.handR).p; }); pl.hist.length = 0; }
    const n = Math.max(1, Math.min(8, Math.round(dt / STEP))), h = dt / n, part = { x: moved.x / n, y: moved.y / n, z: moved.z / n };
    for (let k = 1; k <= n; k++) pl.stepVR(h, part, vr.off.map((o, i) => { A.lerpVectors(vr.old[i], o, k / n); return { x: A.x, y: A.y, z: A.z }; }));
    vr.old = vr.off.map(o => o.clone());
    rig.quaternion.copy(R); rig.position.set(pl.p.x, pl.p.y, pl.p.z).sub(B.copy(headNow).applyQuaternion(R)); rig.updateMatrixWorld(true);
  }

  /* ---- mirror: one shared picture for both eyes ---- */
  const mono = new THREE.PerspectiveCamera(100, 1.15, .05, 40), mirrorDraw = hall.mirror.onBeforeRender.bind(hall.mirror), mp = hall.mirror.position; let mirrorTick = 0;
  hall.mirror.onBeforeRender = (r, s, c) => { if (!renderer.xr.isPresenting) { mirrorDraw(r, s, c); } };

  const pressed = new Set();
  function frameStep(dt) { // things shared by every mode
    const sp = Math.hypot(pl.v.x, pl.v.y, pl.v.z); hall.info.speed = sp; hall.info.height = Math.max(0, pl.p.y - .715);
    if (mode !== 'menu') { hall.info.top = Math.max(hall.info.top, sp); hall.info.high = Math.max(hall.info.high, hall.info.height); }
    pl.hands.forEach((h, i) => {
      if (h.hit) { const k = Math.min(1, h.hit); h.hit = 0; if (mode !== 'menu') { sound.slap(h.tag, k, h.s * .5); vr.pads[i]?.gamepad?.hapticActuators?.[0]?.pulse?.(.25 + k * .6, 35); } }
      SH.uBlob.value[i].set(h.pos.x, h.pos.y + .02, h.pos.z, .07);
      hall.buttons.forEach((b, j) => { const d = Math.hypot(h.pos.x - b.pos.x, (h.pos.y - b.pos.y) * .8, h.pos.z - b.pos.z), id = i * 10 + j; if (d < .15 && mode !== 'menu') { if (!pressed.has(id) && ![...pressed].some(q => q / 10 | 0 === i)) { setFur(b.color); sound.beep(j); b.t = 1; } pressed.add(id); } else if (d > .2) pressed.delete(id); });
    });
    hall.buttons.forEach(b => { b.t = Math.max(0, (b.t || 0) - dt * 4); b.mesh.position.y = b.y - .035 * b.t; b.mesh.material.emissiveIntensity = .35 + b.t * 2; });
    SH.uBlob.value[2].set(pl.p.x, pl.p.y - .32, pl.p.z, .19);
    if (pl.impact) { dip = Math.max(dip, pl.impact); sound.slap(pl.hands[0].tag, pl.impact, 0); pl.impact = 0; } if (pl.jumped) { pl.jumped = false; sound.slap(pl.hands[0].tag, .8, 0); }
    sound.wind(sp);
  }

  const look = new THREE.Vector3(), side = new THREE.Vector3();
  function pose(dt) {
    const s = { p: pl.p, v: pl.v, yaw: pl.yaw, pitch: pl.pitch, hands: pl.hands, mode: pl.mode, aims: mode === 'vr' ? vr.aims : null, roll: mode === 'vr' ? vr.roll : 0, glance: mode === 'menu' ? Math.sin(time * .7) * .35 : 0 };
    ape.pose(s, dt);
  }
  function tick(now, frame) {
    const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; advance(dt, frame);
    if (!renderer.xr.isPresenting && document.hasFocus()) { // drop resolution when the machine struggles
      if (dt > .026) slow++; else slow = Math.max(0, slow - .5); if (slow > 50 && ratio > .6) { ratio = Math.max(.6, ratio * .82); slow = 0; size(); }
    }
  }
  function advance(dt, frame) {
    time += dt;
    if (mode === 'vr') { if (frame) vrFrame(frame, dt); }
    else {
      const k = c => keys.has(c) ? 1 : 0; grab[2] = k('KeyQ'); grab[3] = k('KeyE');
      inp.x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); inp.z = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'); inp.run = !!(k('ShiftLeft') || k('ShiftRight')); inp.jump = !!k('Space');
      const live = { ...inp, grab: [grab[0] || !!grab[2], grab[1] || !!grab[3]] };
      if (api.input) Object.assign(live, api.input);
      acc += dt; while (acc >= STEP) { pl.step(STEP, live); acc -= STEP; }
    }
    frameStep(dt); pose(dt); hall.update(time, dt, pl.p);
    if (mode === 'vr') {
      const d = Math.hypot(pl.p.x - mp.x, pl.p.y - mp.y, pl.p.z - mp.z), cy = -Math.sin(pl.yaw) * (mp.x - pl.p.x) - Math.cos(pl.yaw) * (mp.z - pl.p.z);
      hall.mirror.visible = d < 11;
      if (cy > -.5 && (mirrorTick++ % (d < 2.5 ? 1 : d < 7 ? 2 : 6) === 0)) { mono.position.set(pl.p.x, pl.p.y, pl.p.z); mono.lookAt(mp); mono.updateMatrixWorld(true); scene.updateMatrixWorld(); mirrorDraw(renderer, scene, mono); }
      renderer.render(scene, camera); return;
    }
    hall.mirror.visible = true; dip *= Math.exp(-7 * dt);
    if (mode === 'menu' && !api.cam) { // portrait orbit
      const a = Math.sin(time * .17) * .55 + Math.PI, wide = camera.aspect > 1; camera.fov = 42; camera.position.set(pl.p.x + Math.sin(a) * 2.35, pl.p.y + .12 + Math.sin(time * .2) * .12, pl.p.z + Math.cos(a) * 2.35);
      camera.lookAt(pl.p.x, pl.p.y - .32, pl.p.z); if (wide) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * .17, 0, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .2, innerWidth, innerHeight);
    } else if (api.cam) { camera.clearViewOffset(); camera.fov = api.cam[6] || 60; camera.position.set(api.cam[0], api.cam[1], api.cam[2]); camera.lookAt(api.cam[3], api.cam[4], api.cam[5]); }
    else {
      camera.clearViewOffset(); camera.fov = 82 + Math.min(8, Math.hypot(pl.v.x, pl.v.z) * .9); const l = pl.look(); look.set(l.x, l.y, l.z);
      camY = camY === null || Math.abs(camY - pl.p.y) > .6 ? pl.p.y : camY + (pl.p.y - camY) * (1 - Math.exp(-22 * dt));
      if (third) { side.set(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw)); const o = { x: pl.p.x, y: camY, z: pl.p.z }, c = pl.w.cast(o, { x: o.x - look.x * 2.5 + side.x * .45, y: o.y - look.y * 2.5 + .35, z: o.z - look.z * 2.5 + side.z * .45 }, .14).p; camera.position.set(c.x, c.y, c.z); camera.lookAt(pl.p.x + look.x * 3 + side.x * .45, camY + look.y * 3, pl.p.z + look.z * 3 + side.z * .45); }
      else { camera.position.set(pl.p.x - Math.sin(pl.yaw) * .1, camY + .03 - dip * .1, pl.p.z - Math.cos(pl.yaw) * .1); camera.rotation.set(pl.pitch - dip * .04, pl.yaw, 0, 'YXZ'); }
    }
    camera.updateProjectionMatrix(); if (!api.noDraw) composer.render(dt);
  }
  const api = window.__soku = { pl, ape, hall, renderer, scene, camera, vr, advance, play, input: null, cam: null, get mode() { return mode; }, set mode(m) { mode = m; document.body.dataset.mode = m; }, set third(v) { third = v; }, setQuality };
  for (let i = 0; i < 60; i++) pl.step(STEP, inp);
  await say('Opening the doors'); document.body.dataset.mode = 'menu';
  if (!new URLSearchParams(location.search).has('manual')) renderer.setAnimationLoop(tick);
  api.ready = true;
}
boot().catch(e => { console.error(e); $('load').textContent = 'This browser could not start the 3D view (' + e.message + '). Try an up-to-date Chrome, Edge or Meta Quest Browser.'; });
