// The film camera. It makes real videos and photos of the game, anywhere in the game: a second camera draws the picture, and the browser turns the pictures and the game's sound into a video.
// Everything stays on your own device (film-shelf.js). The voices of other players are never in a video, because they do not go through the game's own sound, and yours only is if you ask for it.
// It can also go live: then the same picture goes to live.html on a computer instead of into a video (stream.js).
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { screen, slab, label, F1, F2 } from './panel.js';
import { createShelf, clock, MOST } from './film-shelf.js';
import { createCast } from './stream.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, degToRad, radToDeg } = T.MathUtils, { sin, cos, min, max, atan2, tan } = Math, wrap = a => atan2(sin(a), cos(a));
export const SHOTS = [['stand', 'Tripod', 'It stays where you put it'], ['follow', 'Follow', 'It flies along behind you'], ['selfie', 'Selfie', 'It looks at your face'], ['orbit', 'Drone', 'It circles around you'], ['view', 'My view', 'It sees what you see'], ['stage', 'Stage', 'The big camera in the studio']];
export const LOOKS = [['normal', 'Normal'], ['cinema', 'Cinema'], ['spooky', 'Spooky'], ['tape', 'Camcorder'], ['bw', 'Black & white']];
export const LENSES = [['close', 'Close', 32], ['normal', 'Normal', 48], ['wide', 'Wide', 74]];
export const SHAPES = [['wide', 'Wide 16:9'], ['tall', 'Tall 9:16']];
const KINDS = ['video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4;codecs=avc1.42e01f,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,opus', 'video/mp4;codecs=avc1.42e01f,opus', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
const LONGEST = { page: 300, vr: 180 }, KEY = 'monkey-film', EVERY = { page: 1000 / 30, vr: 1000 / 24 }, SHRINK = [1, .75, .5]; // the longest video in seconds, and how much smaller the picture is drawn on a slow device

// The remote: a small screen over your left hand in VR, and the same one on a stand in the studio
const W = 640, H = 608, B = [{ x: 16, y: 66, w: 400, h: 92, does: 'rec' }, { x: 428, y: 66, w: 196, h: 92, does: 'photo' }, { x: 16, y: 172, w: 402, h: 62, does: 'live' }, { x: 428, y: 172, w: 196, h: 62, turn: 'mic' }, ...SHOTS.map(([id], i) => ({ x: 16 + i % 3 * 206, y: 244 + (i / 3 | 0) * 72, w: 196, h: 62, shot: id })), ...['look', 'lens', 'shape', 'tags', 'aim', 'logo'].map((k, i) => ({ x: 16 + i % 3 * 206, y: 402 + (i / 3 | 0) * 72, w: 196, h: 62, turn: k }))];
export const PANEL = { w: .64, h: .64 * H / W }, REMOTE_SIZE = .42;

// A little camcorder, looking down -Z
function gadget() {
  const c = new T.Color(), bit = (g, color, x, y, z, rx = 0) => { g = g.index ? g.toNonIndexed() : g; g.rotateX(rx).translate(x, y, z); const n = g.attributes.position.count, a = new Float32Array(n * 3); c.set(color); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }, box = (a, b, d) => new T.BoxGeometry(a, b, d), rod = (r, h, r2 = r) => new T.CylinderGeometry(r2, r, h, 18);
  const o = new T.Group(), body = new T.Mesh(mergeGeometries([bit(box(.07, .085, .15), 0x2a2d36, 0, 0, .01), bit(box(.074, .012, .154), 0xffd21f, 0, .012, .01), bit(rod(.034, .05), 0x15171d, 0, .008, -.088, Math.PI / 2), bit(rod(.038, .014), 0x8f98a6, 0, .008, -.112, Math.PI / 2), bit(rod(.028, .004), 0x3f78c8, 0, .008, -.12, Math.PI / 2), bit(box(.02, .018, .09), 0x15171d, 0, .066, .01), bit(box(.014, .022, .014), 0x15171d, 0, .05, -.026), bit(box(.014, .022, .014), 0x15171d, 0, .05, .046), bit(rod(.012, .05), 0xb8bec9, .022, .062, -.05, Math.PI / 2), bit(box(.008, .06, .085), 0x15171d, -.05, .004, .03)]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .1 })); body.castShadow = true;
  const lamp = new T.Mesh(new T.SphereGeometry(.0085, 10, 8), new T.MeshBasicMaterial({ color: 0x5a1010, toneMapped: false })); lamp.position.set(.024, .046, -.07);
  const legs = new T.Mesh(mergeGeometries([0, 1, 2].map(i => { const a = i * 2.0944 + .5; const g = rod(.007, 1, .009); g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(cos(a) * .3, 0, -sin(a) * .3))); g.translate(sin(a) * .15, -.5, cos(a) * .15); return g; })), new T.MeshStandardMaterial({ color: 0x3a3f4a, roughness: .5 })); legs.castShadow = true;
  o.add(body, lamp); const all = new T.Group(); all.add(o, legs); all.visible = false; return { all, head: o, lamp, legs };
}

// Draws one picture over another: turns it upside down for the video, and gives it its look
const LOOK = {
  vertexShader: 'varying vec2 u;void main(){u=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D map,logo;uniform float look,time,wide,mark;uniform vec2 px;varying vec2 u;
  float dice(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float grey(vec3 c){return dot(c,vec3(.299,.587,.114));}
  void main(){
    vec2 p=u;vec3 c;float q=length((u-.5)*vec2(1.,.9)),n=dice(floor(u/px/2.)+floor(time*24.))-.5;
    if(look>2.5&&look<3.5){float t=floor(time*24.);p.x+=(dice(vec2(floor(u.y*90.),t))-.5)*.0022;c=vec3(texture2D(map,p+vec2(.0028,0.)).r,texture2D(map,p).g,texture2D(map,p-vec2(.0028,0.)).b);
      c=mix(vec3(grey(c)),c,.82)*vec3(1.03,1.,.95)+.03;c*=.93+.07*sin(u.y/px.y*1.5708);c+=n*.07;c*=1.-.55*smoothstep(.45,.85,q);}
    else{c=texture2D(map,p).rgb;
      if(look>.5&&look<1.5){float l=grey(c);c=mix(c,c*c*(3.-2.*c),.55);c+=mix(vec3(-.012,.012,.035),vec3(.045,.012,-.03),smoothstep(.15,.7,l));c*=1.-.5*smoothstep(.42,.8,q);if(wide>.5&&abs(u.y-.5)>.3825)c=vec3(0.);}
      else if(look>1.5&&look<2.5){float l=grey(c);c=mix(vec3(l),c,.38)*vec3(.72,.95,.86);c=mix(c,c*c*(3.-2.*c),.5);c+=n*.06;c*=1.12-.85*smoothstep(.3,.78,q);}
      else if(look>3.5){float l=grey(c);l=mix(l,l*l*(3.-2.*l),.7);c=vec3(l*1.04)+n*.075;c*=1.-.5*smoothstep(.42,.8,q);}
    }
    if(mark>.5){float w=wide>.5?.17:.3,h=w*.19*(wide>.5?1.7778:.5625);vec2 at=(u-vec2(1.-w-.022,look>.5&&look<1.5&&wide>.5?.14:.035))/vec2(w,h);if(at.x>0.&&at.x<1.&&at.y>0.&&at.y<1.){vec4 m=texture2D(logo,at);c=mix(c,m.rgb,m.a*.88);}}
    gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,
};
// What the camera sees, on a screen in the game
const seen = () => new T.ShaderMaterial({ uniforms: { map: { value: null }, on: { value: 0 }, off: { value: null } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map,off;uniform float on;varying vec2 u;void main(){gl_FragColor=vec4(on>.5?texture2D(map,vec2(u.x,1.-u.y)).rgb:texture2D(off,u).rgb,1.);}' });

export function createFilm({ renderer, scene, cam, world, ground, floorAt, between, monkey, P, fill, sound, calm, lite, coarse, vr, eye, others, body, size, hide, cull, place, voice, tell, onRec = () => {} }) {
  const shelf = createShelf(), S = { shot: 'follow', look: 0, lens: 1, shape: 0, tags: false, aim: true, logo: true, mic: false, hd: false, open: false, carry: false, near: false, wall: false, stage: null, rec: false, saving: false, count: 0, t: 0, live: false, drawn: 0, sent: 0, lost: 0, note: '', level: 0, air: false, airT: 0 };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ shot: S.shot, look: S.look, lens: S.lens, shape: S.shape, tags: S.tags, aim: S.aim, logo: S.logo, hd: S.hd })); } catch { /* private window */ } };
  { const o = read(), n = (k, l) => { if (Number.isInteger(o[k]) && o[k] >= 0 && o[k] < l) S[k] = o[k]; }; n('look', LOOKS.length); n('lens', LENSES.length); n('shape', 2); for (const k of ['tags', 'aim', 'logo', 'hd']) if (typeof o[k] === 'boolean') S[k] = o[k]; if (SHOTS.some(s => s[0] === o.shot) && o.shot !== 'stage' && o.shot !== 'stand') S.shot = o.shot; }

  // ---- where the camera is
  const eyeCam = new T.PerspectiveCamera(48, 16 / 9, .05, 400), who = v(), was = v(1e9), to = v(), look = v(), at = v(), way = v(), q = new T.Quaternion(), m4 = new T.Matrix4(), e = new T.Euler(0, 0, 0, 'YXZ'), UP = v(0, 1, 0), stand = { pos: v(), q: new T.Quaternion(), set: false, where: '' }, mine = gadget(); scene.add(mine.all); eyeCam.name = 'film';
  let yaw = 0, angle = 0, fresh = true, grab = null;
  const vfov = () => { const f = degToRad(LENSES[S.lens][2] * (S.shot === 'selfie' ? 1.1 : 1)) / 2; return radToDeg(2 * Math.atan(tan(f) * (S.shape ? 1.35 : 1))); };
  // from you to the camera, as far as nothing is in between
  function clear(from, p, r = .12) {
    const h = between(world.near.boxes.along(from, p, r), from, p, r, true); let k = h ? max(0, h.t - .01) : 1; way.copy(p).sub(from); const d = way.length(), posts = world.near.posts.at(from.x, from.z, d + .15); if (d < .01) return p;
    for (let s = .15; s < d * k; s += .15) { at.copy(from).addScaledVector(way, s / d); if (posts.some(c => at.y < c.top && (at.x - c.x) ** 2 + (at.z - c.z) ** 2 < (c.r + r) ** 2) || world.shapes.near(at, r)) { k = max(0, s - .15) / d; break; } }
    p.copy(from).addScaledVector(way, k); p.y = max(p.y, ground(p.x, p.z) + .16); return p;
  }
  const real = () => S.shot === 'stage' && !S.stage?.here || S.shot === 'stand' && (!stand.set || place(stand.pos) !== place(P.pos)) ? 'follow' : S.shot; // a camera that is somewhere else follows you until you are back
  function put(inFront) { // the tripod goes where your view is now, or in VR in front of you
    if (inFront) { cam.getWorldDirection(way); way.y = 0; way.normalize(); stand.pos.copy(eye()).addScaledVector(way, .55 * size()); clear(eye(), stand.pos, .06); } else stand.pos.copy(cam.position); stand.set = true; if (inFront) { q.setFromRotationMatrix(m4.lookAt(stand.pos, eye(), UP)); stand.q.copy(q); } else cam.getWorldQuaternion(stand.q); fresh = true;
  }
  function aimAt(p, dt, r) { q.setFromRotationMatrix(m4.lookAt(eyeCam.position, p, UP)); if (fresh || !r) eyeCam.quaternion.copy(q); else eyeCam.quaternion.slerp(q, 1 - Math.exp(-dt * r)); }
  function pose(dt) {
    const on = vr(), k = r => fresh ? 1 : 1 - Math.exp(-dt * r), n = size(); who.copy(on ? eye() : P.pos); if (!on) who.y += .66 * n; if (who.distanceTo(was) > 3) fresh = true; was.copy(who); if (fresh) yaw = P.yaw; else yaw += wrap(P.yaw - yaw) * k(1.7);
    const shot = real(), far = (on ? .8 : 1) * n; if (shot !== S.now) { S.now = shot; fresh = true; yaw = P.yaw; }
    if (shot === 'follow') { to.set(who.x - sin(yaw) * 2.35 * far, who.y + .55 * far, who.z - cos(yaw) * 2.35 * far); clear(who, to); eyeCam.position.lerp(to, k(5)); look.copy(who).y += .02; aimAt(look, dt, 9); }
    else if (shot === 'selfie') { const f = P.yaw + .28; if (fresh) angle = f; else angle += wrap(f - angle) * k(5); to.set(who.x + sin(angle) * 1.12 * far, who.y + .2 * far, who.z + cos(angle) * 1.12 * far); clear(who, to, .07); eyeCam.position.lerp(to, k(12)); look.copy(who).y += .02; aimAt(look, dt, 14); }
    else if (shot === 'orbit') { if (fresh) angle = yaw + .6; angle += dt * .34; to.set(who.x + sin(angle) * 2.9 * far, who.y + .8 * far, who.z + cos(angle) * 2.9 * far); clear(who, to); eyeCam.position.lerp(to, k(6)); aimAt(who, dt, 10); }
    else if (shot === 'stand') { eyeCam.position.copy(stand.pos); if (S.aim && !grab) { aimAt(who, dt, 5); stand.q.copy(eyeCam.quaternion); } else eyeCam.quaternion.copy(stand.q); }
    else if (shot === 'stage') { eyeCam.position.copy(S.stage.lens); look.copy(S.stage.on ? who : S.stage.spot); look.y += .2 * n; aimAt(look, dt, 3.5); }
    else { cam.getWorldPosition(to); cam.getWorldQuaternion(q); if (on) { e.setFromQuaternion(q); e.z = 0; q.setFromEuler(e); eyeCam.position.lerp(to, k(16)); eyeCam.quaternion.slerp(q, k(9)); } else { eyeCam.position.copy(to); eyeCam.quaternion.copy(q); } } // smooth, and always level: a head shakes much more than you think
    if (shot === 'stage') { const f = 2 * Math.atan([.62, 1, 1.75][S.lens] * n * (S.shape ? 1.25 : 1) / max(1, eyeCam.position.distanceTo(who))); S.zoom = fresh || !S.zoom ? f : S.zoom + (f - S.zoom) * k(3); }
    const f = shot === 'view' && !on ? cam.fov : shot === 'stage' ? clamp(radToDeg(S.zoom), 12, 80) : vfov(), a = S.shape ? 9 / 16 : 16 / 9; if (eyeCam.fov !== f || eyeCam.aspect !== a) { eyeCam.fov = f; eyeCam.aspect = a; eyeCam.updateProjectionMatrix(); } fresh = false; eyeCam.updateMatrixWorld(true);
  }

  // ---- drawing
  const targets = new Map(), logo = document.createElement('canvas'), logoT = new T.CanvasTexture(logo); logo.width = 512; logo.height = 97;
  const drawLogo = () => { const g = logo.getContext('2d'); g.clearRect(0, 0, 512, 97); g.font = `400 74px ${F1}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#10251a'; const w = g.measureText("Monk's").width; for (const [s, x, c] of [['ST. ', 500 - w, '#f7ecd4'], ["Monk's", 500, '#ffd21f']]) { g.strokeText(s, x, 52); g.fillStyle = c; g.fillText(s, x, 52); } logoT.needsUpdate = true; }; drawLogo(); document.fonts?.load(`74px ${F1}`).then(drawLogo).catch(() => {}); logoT.generateMipmaps = true;
  const post = new T.ShaderMaterial({ ...LOOK, uniforms: { map: { value: null }, logo: { value: logoT }, look: { value: 0 }, time: { value: 0 }, wide: { value: 1 }, mark: { value: 1 }, px: { value: new T.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false }), flat = new T.Scene(), flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new T.Mesh(new T.PlaneGeometry(2, 2), post); sheet.frustumCulled = false; flat.add(sheet);
  // the first picture is drawn exactly like the one on your own screen, with the same shaders, so nothing has to be made again. That is what isXRRenderTarget means to three.js
  function target(w, h, fine) {
    const k = [w, h, fine].join(); let t = targets.get(k); if (t) return t; const o = { type: T.UnsignedByteType, format: T.RGBAFormat, generateMipmaps: false }, A = new T.WebGLRenderTarget(w, h, { ...o, samples: fine ? 4 : lite ? 0 : 2, colorSpace: T.SRGBColorSpace }); A.isXRRenderTarget = true; A.texture.internalFormat = 'RGBA8'; t = { A, B: new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: false }), w, h }; targets.set(k, t); return t;
  }
  const off = [], drop = o => { if (o?.visible) { o.visible = false; off.push(o); } }, back = { fill: v(), to: v(), sky: v() }, headWas = v();
  function paint(t, A = t.A) {
    const xr = renderer.xr.enabled, target = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, seenBefore = monkey.root.visible, head = monkey.bones.head, own = S.now === 'view', up = scene.matrixWorldAutoUpdate; off.length = 0; headWas.copy(head.scale);
    drop(mine.all); drop(small); for (const o of hide()) drop(o); for (const o of cam.children) drop(o); for (const o of scene.children) if (o.visible && o.material?.depthTest === false && !o.userData.film) drop(o); if (!S.tags) for (const o of others()) drop(o.tag);
    if (!own) { monkey.root.visible = body.bare(); body.whole(true); if (headWas.x < .5) { head.scale.setScalar(1); monkey.root.updateMatrixWorld(true); monkey.mesh.skeleton.update(); } }
    back.fill.copy(fill.position); back.to.copy(fill.target.position); back.sky.copy(world.sky.position); if (!S.stage?.here) { fill.position.copy(eyeCam.position); fill.target.position.copy(who); } world.sky.position.copy(eyeCam.position);
    try {
      renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(A); renderer.clear(); const c = cull(); if (c && vr()) c.around([eyeCam.position], () => renderer.render(scene, eyeCam)); else renderer.render(scene, eyeCam);
      const u = post.uniforms; u.map.value = A.texture; u.look.value = S.look; u.time.value = calm ? 0 : performance.now() / 1000 % 60; u.wide.value = S.shape ? 0 : 1; u.mark.value = S.logo ? 1 : 0; u.px.value.set(1 / t.w, 1 / t.h); renderer.setRenderTarget(t.B); renderer.render(flat, flatCam);
    } finally {
      renderer.setRenderTarget(target); renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = auto; scene.matrixWorldAutoUpdate = up; for (const o of off) o.visible = true; fill.position.copy(back.fill); fill.target.position.copy(back.to); fill.updateMatrixWorld(); fill.target.updateMatrixWorld(); world.sky.position.copy(back.sky); world.sky.updateMatrixWorld();
      if (!own) { body.whole(false); monkey.root.visible = seenBefore; if (headWas.x < .5) { head.scale.copy(headWas); monkey.root.updateMatrixWorld(true); monkey.mesh.skeleton.update(); } }
    } S.drawn++; S.last = t;
  }
  let shotAt = 0, photo = null; const views = [], eyeOf = m => { views.push(m); return m; }; // the screens in the game that show the picture
  const looking = () => S.open || S.carry || S.near;
  // Called right after the main picture is drawn, while the right place is lit and visible
  function shoot() {
    if (photo) { const f = photo; photo = null; flash(f); return; } const now = performance.now(), on = vr(), r = rec ?? (watched() ? air : null); if (!r && !looking()) { S.live = false; return; }
    if (r) { if (r.stopped || now - shotAt < (on ? EVERY.vr : EVERY.page) - 5) return; shotAt = now; const k = SHRINK[S.level], t = target(r.w, r.h, !on && !lite && !coarse); let A = t.A; if (k < 1) A = target(Math.round(r.w * k / 2) * 2, Math.round(r.h * k / 2) * 2, false).A; paint(t, A); send(r, t, now); }
    else { if (now - shotAt < (on ? lite ? 160 : 110 : 66)) return; shotAt = now; paint(S.shape ? target(272, 480) : target(480, 272)); } S.live = true; for (const m of views) { m.uniforms.map.value = S.last.B.texture; } if (S.open && !on) peek();
  }
  // the small picture on the page
  let peekAt = null, peeking = false; const small2 = { buf: null, w: 0, h: 0 }; function peek() {
    if (!peekAt || peeking) return; const { w, h, B } = S.last; if (w > 500) return; if (small2.w !== w || small2.h !== h) Object.assign(small2, { w, h, buf: new Uint8ClampedArray(w * h * 4) }); peeking = true; const b = small2.buf; later(B, w, h, new Uint8Array(b.buffer)).then(() => { if (small2.buf === b && peekAt) show(b, w, h); }).catch(() => {}).finally(() => { peeking = false; });
  }
  function show(b, w, h) { if (peekAt.width !== w || peekAt.height !== h) { peekAt.width = w; peekAt.height = h; } peekAt.getContext('2d').putImageData(new ImageData(b, w, h), 0, 0); }

  // ---- recording
  let rec = null, air = null; const watched = () => !!air && cast.S.viewers > 0, can = () => typeof MediaRecorder !== 'undefined' && (typeof MediaStreamTrackGenerator !== 'undefined' && typeof VideoFrame !== 'undefined' || !!HTMLCanvasElement.prototype.captureStream);
  const say = text => { S.note = text; dirty = true; api.onNote(text); };
  async function start() {
    if (rec || S.count || S.saving) return; if (air) { say('You are live. Your streaming app can record it'); sound.play('buzz', { vol: .3 }); return; } if (!can()) { say('This browser can\'t make videos. Photos do work'); return; } if (shelf.full) { say(`Your shelf is full: ${MOST} of ${MOST}. Delete one first`); sound.play('buzz', { vol: .3 }); return; }
    const mic = S.mic ? await voice(!vr()).catch(() => null) : null; if (S.mic && !mic) say('No microphone, so your voice is not in this video'); else say(''); S.voice = mic; S.count = S.shot === 'stage' && S.stage?.here ? 5 : 3; S.beep = Math.ceil(S.count); sound.play('click', { vol: .5 }); onRec();
  }
  // Where the pictures and the sound go in, and tracks come out, for a video or to go live
  function pipe(w, h) {
    const tracks = [], r = { w, h, tracks, t0: performance.now(), away: 0, stopped: false, bufs: [0, 1, 2].map(() => ({ b: new Uint8Array(w * h * 4), busy: false })), last: -1 };
    if (typeof MediaStreamTrackGenerator !== 'undefined' && typeof VideoFrame !== 'undefined') { const g = new MediaStreamTrackGenerator({ kind: 'video' }); r.gen = g; r.out = g.writable.getWriter(); r.out.closed.catch(() => {}); tracks.push(g); } else { r.canvas = document.createElement('canvas'); r.canvas.width = w; r.canvas.height = h; r.g = r.canvas.getContext('2d', { alpha: false }); r.g.fillRect(0, 0, w, h); tracks.push(...r.canvas.captureStream(30).getVideoTracks()); }
    sound.start(); const N = sound.graph, ac = sound.context; if (N && ac) { r.tap = ac.createMediaStreamDestination(); N.out.connect(r.tap); r.still = ac.createConstantSource(); r.still.offset.value = 0; r.still.connect(r.tap); r.still.start(); tracks.push(...r.tap.stream.getAudioTracks()); } return r;
  }
  const speak = (r, voice) => { r.mic?.disconnect(); r.mic = null; if (voice && r.tap) { r.mic = sound.context.createMediaStreamSource(voice.stream); r.mic.connect(r.tap); } };
  function roll() {
    const on = vr(), big = S.hd && !on && !lite && !coarse, [a, b] = big ? [1920, 1080] : [1280, 720], r = pipe(S.shape ? b : a, S.shape ? a : b); r.chunks = []; speak(r, S.voice);
    const type = KINDS.find(k => MediaRecorder.isTypeSupported(k)); try { r.maker = new MediaRecorder(new MediaStream(r.tracks), { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: big ? 11e6 : on ? 5e6 : 7e6, audioBitsPerSecond: 128000 }); } catch (err) { console.warn('film', err); free(r); say('This browser can\'t make videos'); return; }
    r.maker.ondataavailable = ev => { if (ev.data?.size) r.chunks.push(ev.data); }; r.maker.onerror = ev => { console.warn('film', ev.error); stop('The video stopped because of a problem'); }; r.maker.onstop = () => done(r); r.maker.start(1000); rec = r; S.rec = true; S.t = 0; S.sent = S.lost = 0; S.level = 0; S.slow = 0; shotAt = 0; dirty = true; sound.play('chime', { vol: .25, rate: 1.4 }); onRec();
  }

  // ---- going live. The picture is only drawn while a computer is watching
  const cast = createCast({ options: window.PEER_OPTIONS, onChange: was => {
    const { state, viewers, code, why } = cast.S; dirty = true; S.level = S.slow = S.fine = 0; if (state === 'failed') { offAir(); say(why); tell('NOT LIVE', why); sound.play('buzz', { vol: .3 }); }
    else if (state === 'on' && !viewers && !was) { say('Now type your code on the live page'); tell('LIVE CODE', `${code}. Type it on the live page on your computer`); }
    else if (viewers > was) { say(viewers > 1 ? `${viewers} screens get your picture` : 'Your computer gets the picture'); tell('LIVE!', viewers > 1 ? `${viewers} screens get your picture` : 'Your computer gets the picture'); sound.play('chime', { vol: .25, rate: 1.4 }); }
    else if (viewers < was) { say(viewers ? 'One screen stopped watching' : 'Your computer lost the picture. It tries again by itself'); if (!viewers) { tell('STREAM', 'Your computer lost the picture. It tries again by itself'); sound.play('buzz', { vol: .3 }); } } onRec();
  } }), canLive = () => !window.claude?.use && typeof RTCPeerConnection !== 'undefined' && (typeof MediaStreamTrackGenerator !== 'undefined' && typeof VideoFrame !== 'undefined' || !!HTMLCanvasElement.prototype.captureStream);
  function goLive() {
    if (air) { cast.stop(); offAir(); say('You are not live any more'); sound.play('click', { vol: .5 }); return; } if (rec || S.count || S.saving) { say('Stop the video first'); return; } if (!canLive()) { say('Going live does not work here. Open the game on its own web page'); return; }
    air = pipe(S.shape ? 720 : 1280, S.shape ? 1280 : 720); air.cast = true; for (const t of air.tracks) if (t.kind === 'video') t.contentHint = 'motion'; S.air = true; S.airT = 0; S.sent = S.lost = 0; S.level = S.slow = S.fine = 0; S.calm = 30; shotAt = 0; if (S.mic) listen(); cast.start(new MediaStream(air.tracks)); say('Connecting…');
  }
  function offAir() { if (!air) return; const r = air; air = null; S.air = false; r.stopped = true; free(r); dirty = true; onRec(); }
  async function listen() { const r = air; if (!r) return; const n = r.ask = (r.ask ?? 0) + 1, old = r.voice; r.voice = null; speak(r, null); old?.stop?.(); if (!S.mic) return; const m = await voice(!vr()).catch(() => null); if (air !== r || r.ask !== n) { m?.stop?.(); return; } if (!m) { S.mic = false; say(vr() ? 'Press Allow microphone on the title screen first' : 'No microphone, so nobody hears your voice'); api.onChange(); return; } r.voice = m; r.heard = m.stream; speak(r, m); say('Your voice is in the stream'); }
  const gl = renderer.getContext(), later = (B, w, h, b) => { const p = renderer.readRenderTargetPixelsAsync(B, 0, 0, w, h, b); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return p; }; // three.js leaves its buffer in the way of the next one who reads a picture
  const time = (r, now) => now - r.t0 - r.away;
  function send(r, t, now) { // reads the picture back without making the game wait for it
    const stamp = Math.round(time(r, now) * 1000), { w, h } = r; r.began ??= stamp; let s = r.bufs.find(b => !b.busy); if (!s) { S.lost++; if (!S.sent && stamp - r.began > 2e6 && !r.wait) { r.wait = true; for (const b of r.bufs) { b.b = new Uint8Array(b.b.length); b.busy = false; } s = r.bufs[0]; } else return; } s.busy = true; const b = s.b; // some graphics cards never say that a picture is ready. Then the game waits for it instead
    (r.wait ? Promise.resolve(renderer.readRenderTargetPixels(t.B, 0, 0, w, h, b)) : later(t.B, w, h, b)).then(() => {
      if (r.stopped && r.closed || stamp <= r.last) return; r.last = stamp; if (r.out) { if (r.out.desiredSize <= -2) { S.lost++; return; } const f = new VideoFrame(b, { format: 'RGBX', codedWidth: w, codedHeight: h, timestamp: stamp }); r.out.write(f).catch(() => f.close()); } else { if (r.canvas.width !== w || r.canvas.height !== h) { r.canvas.width = w; r.canvas.height = h; } r.g.putImageData(new ImageData(new Uint8ClampedArray(b.buffer), w, h), 0, 0); }
      S.sent++; if (!r.cast && !r.thumb && (stamp > 1.2e6 || r.wantThumb)) r.thumb = tiny(b, w, h); if (!r.cast && !r.first) r.first = tiny(b, w, h); if (S.open && !vr() && peekAt && S.sent % 3 === 0) { const c = r.first2 ??= document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.buffer), w, h), 0, 0); const a = w < h ? 272 : 480, d = w < h ? 480 : 272; if (peekAt.width !== a || peekAt.height !== d) { peekAt.width = a; peekAt.height = d; } peekAt.getContext('2d').drawImage(c, 0, 0, a, d); }
    }).catch(err => { if (!r.told) { r.told = true; console.warn('film', err); } }).finally(() => { if (s.b === b) s.busy = false; });
  }
  function tiny(b, w, h) { const c = document.createElement('canvas'), d = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.slice().buffer), w, h), 0, 0); const k = 240 / max(w, h); d.width = Math.round(w * k); d.height = Math.round(h * k); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); return d.toDataURL('image/jpeg', .8); }
  function free(r) { r.closed = true; try { r.out?.close().catch(() => {}); } catch { /* closed already */ } try { r.still?.stop(); r.still?.disconnect(); if (r.tap) sound.graph.out.disconnect(r.tap); r.mic?.disconnect(); } catch { /* never connected */ } r.gen?.stop?.(); if (r.canvas) r.tracks.forEach(t => t.stop()); r.voice?.stop?.(); r.voice = null; if (!r.cast) { S.voice?.stop?.(); S.voice = null; } }
  function stop(why) { if (S.count) { S.count = 0; S.voice?.stop?.(); S.voice = null; say(''); onRec(); return; } if (!rec || rec.stopped) return; rec.stopped = true; rec.len = time(rec, performance.now()) / 1000; rec.why = typeof why === 'string' ? why : ''; S.saving = true; S.rec = false; dirty = true; sound.play('click', { vol: .5 }); const r = rec; setTimeout(() => { try { if (r.maker.state === 'paused') r.maker.resume(); r.maker.stop(); } catch { done(r); } }, 120); onRec(); }
  async function done(r) {
    if (r.done) return; r.done = true; if (rec === r) rec = null; S.rec = false; free(r); r.len ??= S.t; const type = (r.maker.mimeType || r.chunks[0]?.type || 'video/webm'), blob = new Blob(r.chunks, { type: type.split(';')[0] });
    if (blob.size < 3000 || !S.sent) { S.saving = false; say('That video did not work. Try again'); onRec(); return; } const f = await shelf.add({ at: Date.now(), len: r.len, w: r.w, h: r.h, type: blob.type, blob, thumb: r.thumb ?? r.first }); S.saving = false; const how = f.loose ? 'This browser can\'t keep it. Save it before you close the page' : 'Your video is on your shelf'; say(`${r.why ? r.why + '. ' : ''}${how}`); tell('CUT!', `${clock(f.len)}. ${how}`); api.onDone(f); onRec();
  }
  // a photo, larger than a video picture
  async function flash(f) {
    const n = lite || coarse || vr() ? [1600, 900] : [1920, 1080], w = S.shape ? n[1] : n[0], h = S.shape ? n[0] : n[1], t = target(w, h, !lite && !coarse && !vr()), b = new Uint8Array(w * h * 4); paint(t); sound.play('click', { vol: .8, rate: 1.7 }); S.flash = 1;
    try { await later(t.B, w, h, b); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.buffer), w, h), 0, 0); const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92)); const p = await shelf.add({ at: Date.now(), len: 0, w, h, type: 'image/jpeg', blob, thumb: tiny(b, w, h) }); say(p.loose ? 'This browser can\'t keep it. Save it before you close the page' : 'Your photo is on your shelf'); tell('PHOTO!', 'It is on your shelf'); api.onDone(p); f(p); } catch (err) { console.warn('photo', err); say('That photo did not work'); f(null); }
    if (!rec) { t.A.dispose(); t.B.dispose(); for (const [k, x] of targets) if (x === t) targets.delete(k); S.last = null; for (const m of views) m.uniforms.on.value = 0; S.live = false; }
  }
  const snap = () => { if (photo) return; if (shelf.full) { say(`Your shelf is full: ${MOST} of ${MOST}. Delete one first`); sound.play('buzz', { vol: .3 }); return; } if (!looking() && !rec) pose(.016); return new Promise(ok => { photo = ok; }); };
  document.addEventListener('visibilitychange', () => { const r = rec; if (!r || r.stopped) return; try { if (document.hidden) { r.hid = performance.now(); r.maker.pause(); } else { if (r.hid) r.away += performance.now() - r.hid; r.hid = 0; r.maker.resume(); } } catch { /* it had stopped */ } }); // nothing is drawn while you look at another page
  addEventListener('beforeunload', ev => { if (rec || air || S.saving || shelf.list.some(f => f.loose && !f.saved)) ev.preventDefault(); });

  // ---- the remote and the stand
  const R = screen(W, H, PANEL.w, PANEL.h, B), g = R.g, small = new T.Group(), lens = eyeOf(seen()), stage = eyeOf(seen()), VW = PANEL.w, VH = PANEL.w * 9 / 16; let dirty = true, drawnT = 0;
  const idle = document.createElement('canvas'), idleT = new T.CanvasTexture(idle); idle.width = 512; idle.height = 288; const drawIdle = () => { const k = idle.getContext('2d'); k.fillStyle = '#12131c'; k.fillRect(0, 0, 512, 288); label(k, 'COME CLOSER', 256, 130, `400 48px ${F1}`, '#ffd21f', 460); label(k, 'and the camera switches on', 256, 180, `800 24px ${F2}`, '#fbeed2', 460); idleT.needsUpdate = true; }; drawIdle(); document.fonts?.load(`48px ${F1}`).then(() => { drawIdle(); dirty = true; }).catch(() => {}); lens.uniforms.off.value = stage.uniforms.off.value = idleT;
  const finder = new T.Mesh(new T.PlaneGeometry(1, 1), lens), backs = new T.Mesh(new T.BoxGeometry(PANEL.w + .04, PANEL.h + VH + .07, .025), new T.MeshStandardMaterial({ color: 0x23262f, roughness: .6 })); small.add(R.mesh(), finder, backs); backs.position.set(0, VH / 2 + .008, -.02); finder.position.set(0, PANEL.h / 2 + VH / 2 + .016, .002); small.scale.setScalar(REMOTE_SIZE); small.visible = false; scene.add(small);
  const press = i => { const b = B[i]; if (!b) return false; dirty = true; if (b.does === 'rec') rec || S.count ? stop() : start(); else if (b.does === 'photo') snap(); else if (b.does === 'live') goLive(); else if (b.shot) choose(b.shot); else turn(b.turn); sound.play('click', { vol: .35 }); return true; };
  function choose(k) { if (k === 'stage' && !S.stage?.here) { say('That camera is in the recording studio, by the door in the lobby'); return; } S.shot = k; if (k === 'stand') { put(vr()); say(vr() ? 'Grab the camera to move it' : 'It stays here. Press Tripod again to move it to your view'); } else say(SHOTS.find(s => s[0] === k)[2]); fresh = true; keep(); api.onChange(); }
  function turn(k, to) { if ((k === 'shape' || k === 'hd') && (rec || S.count)) { say('Stop the video first'); return; } const n = { look: LOOKS, lens: LENSES, shape: SHAPES }[k]; S[k] = n ? to ?? (S[k] + 1) % n.length : to ?? !S[k]; if (air && k === 'shape') [air.w, air.h] = S.shape ? [720, 1280] : [1280, 720]; if (k === 'mic') { say(S.mic ? 'Your voice is in your videos and your stream' : 'Your voice is not in them'); listen(); } keep(); dirty = true; api.onChange(); }
  function redraw() {
    g.fillStyle = '#1a1c25'; g.fillRect(0, 0, W, H); const red = rec || S.count; label(g, 'CAMERA', 100, 34, `400 38px ${F1}`, '#ffd21f', 170); label(g, air ? cast.S.state === 'opening' ? 'Connecting…' : cast.S.viewers ? `● LIVE ${clock(S.airT)}` : `CODE ${cast.S.code}` : rec ? `● ${clock(S.t)}` : S.count ? `${Math.ceil(S.count)}` : S.saving ? 'Saving…' : `${shelf.list.length} of ${MOST} on your shelf`, 420, 35, `800 ${air ? 38 : 28}px ${F2}`, air ? cast.S.viewers ? '#ff6a5a' : '#ffd21f' : red ? '#ff6a5a' : '#fbeed2', 400);
    for (const b of B) { const name = b.does === 'rec' ? red ? 'STOP' : 'RECORD' : b.does === 'photo' ? 'PHOTO' : b.does === 'live' ? air ? 'STOP LIVE' : 'GO LIVE' : b.shot ? SHOTS.find(s => s[0] === b.shot)[1] : { look: () => LOOKS[S.look][1], lens: () => 'Lens: ' + LENSES[S.lens][1], shape: () => SHAPES[S.shape][1], tags: () => S.tags ? 'Names on' : 'Names off', aim: () => S.aim ? 'Watches me' : 'Fixed aim', logo: () => S.logo ? 'Logo on' : 'Logo off', mic: () => S.mic ? 'My voice on' : 'My voice off' }[b.turn](), on = b.shot === S.shot || b.turn === 'tags' && S.tags || b.turn === 'aim' && S.aim || b.turn === 'logo' && S.logo || b.turn === 'mic' && S.mic, gone = b.shot === 'stage' && !S.stage?.here; slab(g, b, b.does === 'rec' || b.does === 'live' && air ? '#d6342a' : b.does === 'photo' ? '#f7ecd4' : on ? '#ffd21f' : gone ? '#4a4f5e' : '#dfe3ee', 14); const big = b.does === 'live' ? 36 : b.does ? 44 : 26; label(g, name, b.x + b.w / 2 + (b.does === 'rec' ? 22 : 0), b.y + b.h / 2 + 2, `400 ${big}px ${F1}`, b.does === 'rec' || b.does === 'live' && air ? '#fff' : gone ? '#aab0c0' : '#2b1c12', b.w - (b.does === 'rec' ? 90 : 16)); if (b.does === 'rec') { g.fillStyle = '#fff'; g.beginPath(); if (red) g.roundRect(b.x + 82, b.y + 29, 34, 34, 5); else g.arc(b.x + 88, b.y + 46, 18, 0, 7); g.fill(); } }
    label(g, S.note || 'Videos stay on this device until you save them', W / 2, 572, `800 24px ${F2}`, '#fbeed2', W - 40); R.tex.needsUpdate = true;
  }

  // ---- the cameras of the others
  const cams = new Map(); let toldOf = new Set();
  const share = () => { const p = eyeCam.position, r = x => Math.round(x * 100) / 100; return { lv: watched() ? 1 : null, fc: rec || watched() || S.shot === 'stand' && S.live && stand.set ? [rec || watched() ? 1 : 0, r(p.x), r(p.y), r(p.z), r(e.setFromQuaternion(eyeCam.quaternion).y), r(e.x), S.now === 'stand' ? 1 : 0] : null }; };
  function hear(peers) { const now = new Set(); for (const [id, p] of peers) { const c = p.fc; if (!Array.isArray(c) || c.length !== 7 || !c.every(n => Number.isFinite(n) && Math.abs(n) < 2000)) continue; now.add(id); let o = cams.get(id); if (!o) { o = { ...gadget(), to: v(), fresh: true }; cams.set(id, o); scene.add(o.all); } o.to.set(c[1], c[2], c[3]); o.yaw = c[4]; o.pitch = c[5]; o.stands = c[6] === 1; o.rec = c[0] === 1; if (o.rec && !toldOf.has(id)) { toldOf.add(id); tell('CAMERA', `${names(id) || 'Someone'} is ${p.lv === 1 ? 'livestreaming' : 'filming'}`); } if (!o.rec) toldOf.delete(id); } for (const [id, o] of cams) if (!now.has(id)) { scene.remove(o.all); cams.delete(id); toldOf.delete(id); } }
  let names = () => '';
  function model(o, p, dt) { o.legs.visible = !!o.stands; if (o.stands) { const h = clamp(p.y - floorAt(p.x, p.z, p.y) - .04, .02, 3); o.legs.position.set(0, -.04, 0); o.legs.scale.set(min(1, h * 1.2), h, min(1, h * 1.2)); } o.lamp.material.color.setHex(o.rec && (calm || performance.now() % 1000 < 650) ? 0xff2a1c : 0x5a1010); }

  // ---- every picture
  const hover = v();
  function update(dt, hands = []) {
    const on = vr(); if (S.count) { S.count = max(0, S.count - dt); const n = Math.ceil(S.count); if (n !== S.beep) { S.beep = n; dirty = true; if (n) sound.play('click', { vol: .5, rate: 1.2 }); onRec(); } if (!S.count) roll(); }
    if (rec && !rec.stopped) { const s = S.t | 0; S.t = time(rec, performance.now()) / 1000; if ((S.t | 0) !== s) { dirty = true; onRec(); } if (S.t > (on ? LONGEST.vr : LONGEST.page)) stop('That is the longest video there is'); }
    if (air) { const s = S.airT | 0; if (cast.S.viewers) S.airT += dt; if ((S.airT | 0) !== s) dirty = true; if (air.voice && air.heard?.getAudioTracks()[0]?.readyState === 'ended') listen(); }
    if (rec && !rec.stopped || watched()) { const slow = dt > (on ? .024 : .04); S.slow = clamp((S.slow ?? 0) + (slow ? 1 : -1), 0, 50); if (S.slow >= 50 && S.level < 2) { S.level++; S.slow = 0; } if (air) { S.fine = slow ? max(0, S.fine - .5) : S.fine + dt; if (S.fine > S.calm && S.level) { S.level--; S.fine = 0; S.calm = min(600, S.calm * 2); } } } // too slow? then a smaller picture, made larger again
    if (S.flash) S.flash = max(0, S.flash - dt * 3);
    // moving the tripod with your hand
    if (on && S.shot === 'stand' && stand.set) { if (!grab) for (const h of hands) { const shut = h.live && !h.hold && (h.src?.hand ? !!h.pinch : h.curls[0] > .65); if (shut && !h.filmShut && !h.baby && h.pos.distanceTo(stand.pos) < .2 * size()) { grab = { h, at: hover.copy(stand.pos).sub(h.pos).applyQuaternion(q.copy(h.q).invert()).clone(), q: h.q.clone().invert().multiply(stand.q) }; } h.filmShut = shut; } if (grab) { const h = grab.h; h.baby = true; if (!h.live || !(h.src?.hand ? h.pinch : h.curls[0] > .35)) { grab = null; } else { stand.pos.copy(grab.at).applyQuaternion(h.q).add(h.pos); if (!S.aim) { e.setFromQuaternion(q.copy(h.q).multiply(grab.q)); e.z = 0; stand.q.setFromEuler(e); } } } } else grab = null;
    if (rec || S.count || looking() || photo || watched()) pose(dt); else fresh = true;
    for (const m of views) m.uniforms.on.value = S.live && S.last ? 1 : 0; { const [a, b] = S.shape && S.live ? [VH * 9 / 16, VH] : [VW, VH]; finder.scale.set(a, b, 1); }
    const out = (rec || S.count || looking() || watched()) && S.now !== 'view' && S.now !== 'stage'; mine.all.visible = !!out && eyeCam.position.distanceTo(on ? eye() : cam.position) > (on ? .1 : .6) && !(S.now === 'follow' && !on); if (mine.all.visible) { mine.stands = S.now === 'stand'; mine.rec = !!rec || watched(); mine.all.position.copy(eyeCam.position); mine.head.quaternion.copy(eyeCam.quaternion); model(mine, eyeCam.position, dt); }
    for (const o of cams.values()) { if (o.fresh || o.all.position.distanceTo(o.to) > 4) { o.all.position.copy(o.to); o.fresh = false; } else o.all.position.lerp(o.to, 1 - Math.exp(-dt * 8)); o.head.quaternion.slerp(q.setFromEuler(e.set(o.pitch, o.yaw, 0)), 1 - Math.exp(-dt * 8)); o.all.visible = place(o.all.position) === place(P.pos); model(o, o.all.position, dt); }
    drawnT -= dt; if (dirty && drawnT <= 0 && (S.carry || S.wall)) { dirty = false; drawnT = .08; redraw(); }
  }
  shelf.S.onChange = () => { dirty = true; api.onShelf(); };
  const api = { S, shelf, SHOTS, cast, goLive, canLive, renew() { cast.renew(); dirty = true; }, start, stop, snap, choose, turn, press, put, shoot, update, share, hear, small, R, stage, finder, eye: eyeCam, stand, get rec() { return rec; }, get air() { return air; }, can, clock, mine, cams, onNote() {}, onDone() {}, onShelf() {}, onChange() {}, set name(f) { names = f; }, set screen(c) { peekAt = c; }, dirt() { dirty = true; },
    leave() { for (const o of cams.values()) scene.remove(o.all); cams.clear(); toldOf.clear(); }, get longest() { return vr() ? LONGEST.vr : LONGEST.page; },
    touch(id, tip, mesh, scale, key) { return press(R.touch(id + key, mesh, scale, tip)); } };
  return api;
}
