// Light and smoke for the abilities (powers.js and skills.js): small pictures that always face you, a whole lot of them drawn as one.
import * as T from 'three';
const { smoothstep } = T.MathUtils;

// dot: a soft spot of light. cloud: a puff of smoke. dust(picture, how many at most, whether it glows)
export function buildDust(scene) {
  const tone = new T.Color(), dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#ffff'); r.addColorStop(.3, '#fffa'); r.addColorStop(.65, '#fff3'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const cloud = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (const [x, y, r] of [[64, 66, 40], [40, 72, 25], [88, 74, 26], [50, 46, 24], [80, 46, 25]]) { const s = g.createRadialGradient(x, y - r * .2, r * .3, x, y, r); s.addColorStop(0, '#fff'); s.addColorStop(.75, '#fffd'); s.addColorStop(1, '#fff0'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } return new T.CanvasTexture(c); })();
  function dust(map, most, add) {
    const plane = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('uv', plane.attributes.uv); const at = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4), tint = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4); g.setAttribute('at', at); g.setAttribute('tint', tint); g.instanceCount = 0;
    const o = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { map: { value: map } }, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, vertexShader: 'attribute vec4 at;attribute vec4 tint;varying vec4 c;varying vec2 u;void main(){u=uv;vec4 p=modelViewMatrix*vec4(at.xyz,1.);c=tint;c.a*=smoothstep(.25,1.3,-p.z);p.xy+=position.xy*at.w;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D map;varying vec4 c;varying vec2 u;void main(){vec4 t=texture2D(map,u);gl_FragColor=vec4(c.rgb*t.rgb,c.a*t.a);if(gl_FragColor.a<.004)discard;\n#include <colorspace_fragment>\n}' })); o.frustumCulled = false; o.visible = false; scene.add(o); const list = [];
    return { add(p, vel, size, color, life, more) { if (list.length >= most) list.shift(); const k = tone.set(color); list.push({ p: p.clone(), v: vel, size, r: k.r, g: k.g, b: k.b, life, t: 0, pull: 0, drag: 0, grow: 0, alpha: 1, ...more }); }, run(dt) {
      if (!list.length && !o.visible) return; let n = 0; for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) >= list[i].life) list.splice(i, 1); for (const e of list) { e.v.y -= e.pull * dt; if (e.drag) e.v.multiplyScalar(Math.exp(-e.drag * dt)); e.p.addScaledVector(e.v, dt); if (e.to) e.p.lerp(e.to, 1 - Math.exp(-dt * e.home)); const k = e.t / e.life; at.setXYZW(n, e.p.x, e.p.y, e.p.z, e.size * (1 + e.grow * k)); tint.setXYZW(n++, e.r, e.g, e.b, e.alpha * smoothstep(k, 0, .12) * (1 - smoothstep(k, .45, 1))); } g.instanceCount = n; o.visible = n > 0; at.needsUpdate = tint.needsUpdate = true;
    } };
  }
  return { dot, cloud, dust };
}
