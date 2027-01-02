// Shared surface shading: soft occlusion from a distance field of the room, plus
// grime, wall streaks and floor puddles in world space.
import * as THREE from 'three';
import { World } from './physics.js';

export const SH = {
  uSdf: { value: null }, uLo: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector3(1, 1, 1) },
  uNoise: { value: null }, uLux: { value: null }, uDir: { value: null }, lite: false, mats: new Set(), uBlob: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, .1)) },
};
const RANGE = 1.2;
export function bakeField(world, lo, hi, n = 104) {
  const size = [hi.x - lo.x, hi.y - lo.y, hi.z - lo.z], data = new Uint8Array(n * n * n).fill(255), p = { x: 0, y: 0, z: 0 };
  for (const o of world.list) {
    const a = ['x', 'y', 'z'].map((k, i) => Math.max(0, Math.floor((o.lo[k] - RANGE - lo[k]) / size[i] * n)));
    const b = ['x', 'y', 'z'].map((k, i) => Math.min(n - 1, Math.ceil((o.hi[k] + RANGE - lo[k]) / size[i] * n)));
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
      p.x = lo.x + (x + .5) / n * size[0]; p.y = lo.y + (y + .5) / n * size[1]; p.z = lo.z + (z + .5) / n * size[2];
      const d = World.dist(o, p, null), v = Math.max(0, Math.min(255, (d + .2) / (RANGE + .2) * 255)), i = x + n * (y + n * z);
      if (v < data[i]) data[i] = v;
    }
  }
  const t = new THREE.Data3DTexture(data, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  SH.field = { data, n, lo, size };
  SH.uSdf.value = t; SH.uLo.value.copy(lo); SH.uSize.value.set(...size);
}

// Headset mode: every fixed lamp is traced once into a small light volume, so a surface
// needs two lookups instead of ten live lights and a shadow pass.
export function bakeLight(lights, n = 48) {
  const F = SH.field, [X, Y, Z] = F.size, A = new Uint16Array(n * n * n * 4), B = new Uint16Array(n * n * n * 4), h = THREE.DataUtils.toHalfFloat, lo = F.lo;
  const dist = (x, y, z) => { const i = Math.min(F.n - 1, Math.max(0, (x - lo.x) / X * F.n | 0)), j = Math.min(F.n - 1, Math.max(0, (y - lo.y) / Y * F.n | 0)), k = Math.min(F.n - 1, Math.max(0, (z - lo.z) / Z * F.n | 0)); return F.data[i + F.n * (j + F.n * k)] / 255 * 1.4 - .2; };
  const L = lights.map(l => ({ p: l.getWorldPosition(new THREE.Vector3()), c: l.color, i: l.intensity, r: l.distance || 1e9, dir: l.isSpotLight ? l.target.getWorldPosition(new THREE.Vector3()).sub(l.getWorldPosition(new THREE.Vector3())).normalize() : null, a: Math.cos(l.angle || 0), b: Math.cos((l.angle || 0) * (1 - (l.penumbra || 0))) }));
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = lo.x + (i + .5) / n * X, y = lo.y + (j + .5) / n * Y, z = lo.z + (k + .5) / n * Z, o = (i + n * (j + n * k)) * 4;
    let r = 0, g = 0, b = 0, dx = 0, dy = 0, dz = 0, w = 1e-5;
    for (const l of L) {
      let ax = l.p.x - x, ay = l.p.y - y, az = l.p.z - z; const d = Math.hypot(ax, ay, az) || .01; if (d > l.r) continue; ax /= d; ay /= d; az /= d;
      let e = l.i / Math.max(d * d, .05) * Math.max(0, 1 - (d / l.r) ** 4) ** 2;
      if (l.dir) { const c = -(ax * l.dir.x + ay * l.dir.y + az * l.dir.z); e *= Math.min(1, Math.max(0, (c - l.a) / (l.b - l.a))); }
      if (e < .004) continue;
      let t = .3, vis = 1; while (t < d - .55) { const q = dist(x + ax * t, y + ay * t, z + az * t); if (q < .03) { vis = 0; break; } vis = Math.min(vis, q * 7 / Math.min(t, 1.6)); t += Math.max(.12, q); }
      e *= vis; r += l.c.r * e; g += l.c.g * e; b += l.c.b * e; dx += ax * e; dy += ay * e; dz += az * e; w += e;
    }
    A[o] = h(Math.min(r, 900)); A[o + 1] = h(Math.min(g, 900)); A[o + 2] = h(Math.min(b, 900)); A[o + 3] = h(1); B[o] = h(dx / w); B[o + 1] = h(dy / w); B[o + 2] = h(dz / w); B[o + 3] = h(1);
  }
  [SH.uLux.value, SH.uDir.value] = [A, B].map(d => { const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; });
}
export function setLite(on) { SH.lite = on; for (const m of SH.mats) m.needsUpdate = true; }

// o: {key, ao strength, grime 0..1, wet, body, before(shader)}
export function patch(m, o = {}) {
  SH.mats.add(m);
  m.onBeforeCompile = s => {
    for (const k of ['uSdf', 'uLo', 'uSize', 'uNoise', 'uBlob', 'uLux', 'uDir']) s.uniforms[k] = SH[k]; o.before?.(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix*vec4(transformed,1.)).xyz; vWN = mat3(modelMatrix)*objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler3D;
      varying vec3 vWP; varying vec3 vWN; uniform sampler3D uSdf; uniform sampler2D uNoise; uniform vec3 uLo; uniform vec3 uSize; uniform vec4 uBlob[4]; ${SH.lite ? 'uniform sampler3D uLux; uniform sampler3D uDir;' : ''}
      float fieldAt(vec3 p){ return texture(uSdf,(p-uLo)/uSize).r*${(RANGE + .2).toFixed(2)}-.2; }
      float roomAO(vec3 p, vec3 n){
        float a=clamp(fieldAt(p+n*.22)/.2,0.,1.), b=clamp(fieldAt(p+n*.55)/.5,0.,1.), c=clamp(fieldAt(p+n*1.1)/1.,0.,1.);
        return mix(.22,1.,a)*mix(.42,1.,b)*mix(.55,1.,c); }
      float gWet = 0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.grime ? `{
          vec3 an=abs(vWN); float wall=1.-smoothstep(.3,.6,an.y); vec2 uvw=an.x>an.z?vWP.zy:vWP.xy;
          float big=texture2D(uNoise,(wall>.5?uvw:vWP.xz)*.07).r, fine=texture2D(uNoise,(wall>.5?uvw:vWP.xz)*.43).g;
          float streak=texture2D(uNoise,vec2(uvw.x*.9,uvw.y*.045)).b*wall;
          float crev=1.-clamp(fieldAt(vWP+normalize(vWN)*.12)/.11,0.,1.);
          float dirt=clamp(smoothstep(.46,.78,big*.6+fine*.45)*.5+smoothstep(.55,.8,streak)*.55+crev*(.35+fine*.5),0.,1.)*float(${o.grime});
          diffuseColor.rgb=mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.3,.25,.2)+vec3(.006,.004,.002), dirt);
          diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.16,.06,.02), smoothstep(.66,.86,streak*.55+fine*.5)*.5*float(${o.grime})*wall);
          ${o.wet ? 'gWet=smoothstep(.56,.62,texture2D(uNoise,vWP.xz*.045+.31).r)*step(vWP.y,.04)*step(.9,vWN.y); diffuseColor.rgb*=1.-.5*gWet;' : ''}
        }` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.045,gWet);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal=normalize(mix(normal,normalize(vNormal)*faceDirection,gWet*.94));`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { vec3 wn=normalize(vWN)*(gl_FrontFacing?1.:-1.); float ao=mix(1.,roomAO(vWP,wn),float(${o.ao ?? 1}));
          ${o.body ? '' : `for(int i=0;i<4;i++){ vec3 d=uBlob[i].xyz-vWP; float l=length(d); ao*=1.-.85*clamp(uBlob[i].w*uBlob[i].w/(l*l)*max(dot(wn,d/l)*.8+.2,0.),0.,1.); }`}
          ${SH.lite ? `vec3 lp=(vWP+wn*.24-uLo)/uSize, ld=texture(uDir,lp).xyz; float dl=length(ld);
          reflectedLight.indirectDiffuse+=texture(uLux,lp).rgb*mix(.35,max(dot(wn,ld/max(dl,.001))${o.body ? '*.75+.25' : ''},0.),dl)*BRDF_Lambert(material.diffuseColor);` : ''}
          reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao; float k=mix(1.,ao,.55); reflectedLight.directDiffuse*=k; reflectedLight.directSpecular*=k; }`);
  };
  m.customProgramCacheKey = () => [o.key, o.ao, o.grime, o.wet, o.body, SH.lite].join();
  return m;
}
