// The mirror by the door. A mirror has to draw the lobby a second time, so it only works while someone stands in front of
// it: walk away, or look away, and it switches itself off and costs nothing.
import * as T from 'three';
import { MIRROR as M } from './facility-plan.js';

const NEAR = 3, FAR = 3.5; // switches on closer than this, and off further than this
const W = M.x1 - M.x0, H = M.y1 - M.y0, Z = M.z, SIZES = [[768, 960], [512, 640], [320, 400]];

export function buildMirror({ renderer, scene, monkey, fill, keep, calm, lite = false, bare = () => true, whole = () => {} }) {
  const S = { on: false, mix: 0, draws: 0, size: 0, slow: 0, wait: 0 }, targets = [], eyes = [];
  // ---- what it shows when it is off: misty glass with a small hint
  const mist = document.createElement('canvas'); mist.width = 384; mist.height = 512; const tex = new T.CanvasTexture(mist); tex.colorSpace = T.SRGBColorSpace;
  function haze() {
    const g = mist.getContext('2d'), k = g.createLinearGradient(0, 0, 384, 512); k.addColorStop(0, '#dfe3dc'); k.addColorStop(.45, '#b9c2be'); k.addColorStop(.55, '#cdd3cd'); k.addColorStop(1, '#a3aeab'); g.fillStyle = k; g.fillRect(0, 0, 384, 512);
    g.fillStyle = '#ffffff38'; for (const [x, w] of [[60, 70], [150, 22]]) { g.beginPath(); g.moveTo(x + 150, 0); g.lineTo(x + 150 + w, 0); g.lineTo(x + w - 130, 512); g.lineTo(x - 130, 512); g.fill(); }
    g.fillStyle = '#5b6a66'; g.textAlign = 'center'; g.font = '400 40px "Lilita One", Nunito, "Arial Black", sans-serif'; g.fillText('COME CLOSER', 192, 262); tex.needsUpdate = true;
  }
  haze(); document.fonts?.load('40px "Lilita One"').then(haze).catch(() => {});
  const mat = new T.ShaderMaterial({
    uniforms: { map: { value: null }, off: { value: tex }, mix1: { value: 0 }, view: { value: new T.Matrix4() } },
    vertexShader: 'uniform mat4 view;varying vec4 vP;varying vec2 vU;void main(){vU=uv;vP=view*modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map,off;uniform float mix1;varying vec4 vP;varying vec2 vU;void main(){
      vec3 c=texture2D(off,vU).rgb;if(mix1>0.)c=mix(c,texture2DProj(map,vP).rgb*vec3(.97,.985,.975),mix1);
      vec2 e=min(vU,1.-vU)*vec2(${W.toFixed(3)},${H.toFixed(3)});float b=min(e.x,e.y);c*=1.+.22*(1.-smoothstep(.0,.03,b)); // cut-glass edge
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const glass = new T.Mesh(new T.PlaneGeometry(W, H), mat); glass.position.set((M.x0 + M.x1) / 2, (M.y0 + M.y1) / 2, Z); scene.add(glass);
  // each eye of a headset gets its own picture
  glass.onBeforeRender = (r, s, camera) => { const i = Math.max(0, eyes.findIndex(e => e.from === camera)), e = eyes[i]; if (!e || !targets[i]) return; mat.uniforms.map.value = targets[i].texture; mat.uniforms.view.value.copy(e.view); mat.uniformsNeedUpdate = true; };

  const flip = new T.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, 2 * Z), frustum = new T.Frustum(), m4 = new T.Matrix4(), box = new T.Box3().setFromObject(glass), at = new T.Vector3(), plane = new T.Plane(), clip = new T.Vector4(), q = new T.Vector4();
  const BIAS = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), hidden = [], back = { fill: new T.Vector3(), to: new T.Vector3() }, was = new T.Vector3();

  // The camera's twin on the other side of the glass. It cuts away everything behind the mirror.
  function twin(e, from) {
    const c = e.cam; e.from = from; c.matrixWorld.multiplyMatrices(flip, from.matrixWorld); m4.makeScale(-1, 1, 1); c.matrixWorld.multiply(m4); c.matrixWorldInverse.copy(c.matrixWorld).invert(); // turned left to right, so shapes keep their front side
    c.projectionMatrix.copy(from.projectionMatrix); const p = c.projectionMatrix.elements; p[8] = -p[8]; // a headset's eyes look out slightly to one side
    e.view.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    plane.set(at.set(0, 0, 1), -Z - .002).applyMatrix4(c.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); clip.multiplyScalar(2 / clip.dot(q)); p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  function seen(c) { frustum.setFromProjectionMatrix(m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); at.setFromMatrixPosition(c.matrixWorld); return at.z > Z + .02 && frustum.intersectsBox(box); }

  // Call just before the main picture is drawn. who: where the player stands. show: false while they use the computer.
  function update(dt, cam, who, show, vr) {
    const d = Math.hypot(Math.max(M.x0 - who.x, 0, who.x - M.x1), who.z - Z); S.near = show && who.z > Z && d < (S.near ? FAR : NEAR);
    let list = []; if (S.near || S.mix > 0) { if (vr) { renderer.xr.updateCamera(cam); list = renderer.xr.getCamera().cameras; } else { cam.updateMatrixWorld(); list = [cam]; } }
    S.on = (S.near || S.mix > 0) && list.some(seen); S.mix = S.near ? Math.min(1, S.mix + dt * (calm ? 99 : 4)) : Math.max(0, S.mix - dt * (calm ? 99 : 4)); mat.uniforms.mix1.value = S.mix; if (!S.on) return;
    // too slow while it is on? make the picture smaller
    S.slow = T.MathUtils.clamp(S.slow + (dt > (vr ? .0165 : .024) ? 1 : -1), 0, 45); const least = vr ? lite ? 2 : 1 : 0; if (S.slow >= 45 && S.size < SIZES.length - 1) { S.size++; S.slow = 0; } S.size = Math.max(S.size, least);
    // only what belongs in the lobby is drawn, and the player is always whole: no hidden body, no shrunken head
    hidden.length = 0; const allowed = new Set(keep()); for (const o of scene.children) if (o.visible && !o.isLight && !allowed.has(o)) { hidden.push(o); o.visible = false; }
    const head = monkey.bones.head, seenBefore = monkey.root.visible, shadows = renderer.shadowMap.autoUpdate, xr = renderer.xr.enabled, target = renderer.getRenderTarget(); was.copy(head.scale); monkey.root.visible = bare(); if (was.x < .5) { head.scale.setScalar(1); monkey.root.updateMatrixWorld(true); monkey.mesh.skeleton.update(); }
    whole(true); back.fill.copy(fill.position); back.to.copy(fill.target.position); fill.position.set(glass.position.x, 1.5, Z); fill.target.position.set(who.x, .7, who.z); fill.updateMatrixWorld(); fill.target.updateMatrixWorld(); // light from the glass, so your face is bright
    renderer.shadowMap.autoUpdate = false; renderer.xr.enabled = false; S.turn = (S.turn ?? 0) + 1;
    list.forEach((c, i) => {
      if (vr && targets[i] && (S.turn ^ i) & 1) return; // a headset draws one eye at a time, and the other keeps its last picture
      const e = eyes[i] ??= { cam: Object.assign(new T.PerspectiveCamera(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false }), view: new T.Matrix4() }; twin(e, c); const [w, h] = SIZES[S.size];
      const t = targets[i] ??= new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: lite ? 0 : vr ? 2 : 4 }); if (t.width !== w) t.setSize(w, h); renderer.setRenderTarget(t); renderer.clear(); renderer.render(scene, e.cam); S.draws++;
    });
    renderer.setRenderTarget(target); renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = shadows; for (const o of hidden) o.visible = true;
    fill.position.copy(back.fill); fill.target.position.copy(back.to); fill.updateMatrixWorld(); fill.target.updateMatrixWorld(); whole(false); monkey.root.visible = seenBefore; if (was.x < .5) { head.scale.copy(was); monkey.root.updateMatrixWorld(true); monkey.mesh.skeleton.update(); }
  }
  // A picture in a mirror needs its own version of every shader in the lobby. Made while the game loads, because making them at the mirror froze the view for a moment
  async function warm(cam) {
    const t = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: lite ? 0 : 2 }), was = renderer.getRenderTarget(), all = [], wait = []; renderer.setRenderTarget(t); for (const o of keep()) if (o) wait.push(renderer.compileAsync(o, cam, scene)); renderer.setRenderTarget(was); await Promise.all(wait);
    const allowed = new Set(keep()), auto = renderer.shadowMap.autoUpdate; for (const o of scene.children) { if (o.isLight) continue; if (allowed.has(o)) o.traverse(c => { all.push([c, c.visible, c.frustumCulled]); c.visible = true; c.frustumCulled = false; }); else { all.push([o, o.visible, o.frustumCulled]); o.visible = false; } }
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(t); renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto; for (const [o, seen, culled] of all) { o.visible = seen; o.frustumCulled = culled; } t.dispose();
  }
  return { S, glass, update, warm };
}
