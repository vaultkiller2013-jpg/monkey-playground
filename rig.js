// The player character: loads the model, adds fur, and poses the arms so the hands really grip the world.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const UP = v(0, 1, 0);
const lin = h => new T.Color(h), SKIN0 = '#8f9696', FUR0 = '#2fa82a'; // the colors painted on the model itself

let pristine; // untouched copy that every other player's monkey is cloned from
export async function loadMonkey(base64, shells) {
  // Decode the texture through an <img>, which works in sandboxed pages where fetching blobs is blocked.
  const keep = window.createImageBitmap; window.createImageBitmap = undefined;
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer, '');
  window.createImageBitmap = keep;
  pristine = gltf.scene; return spawnMonkey(shells);
}
export function spawnMonkey(shells) {
  const s = pristine.clone(true), bones = {}; let mesh; s.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) mesh = o; });
  s.updateMatrixWorld(true); mesh.bind(new T.Skeleton(mesh.skeleton.bones.map(b => bones[b.name]), mesh.skeleton.boneInverses), mesh.bindMatrix);
  return new Monkey(s, shells);
}

class Monkey {
  constructor(scene, shells) {
    this.root = new T.Group(); this.root.add(scene);
    this.bones = {};
    scene.traverse(o => { if (o.isBone) this.bones[o.name] = o; if (o.isSkinnedMesh) this.mesh = o; });
    this.restPos = {}; scene.updateMatrixWorld(true);
    for (const k in this.bones) this.restPos[k] = this.bones[k].getWorldPosition(v());
    this.uniforms = { uFur: { value: v(1, 1, 1) }, uSkin: { value: v(1, 1, 1) }, uKeep: { value: 1 } };
    const map = this.mesh.material.map; map.anisotropy = 8;
    this.mesh.material = this.material(map, 0);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.shells = [];
    for (let i = 1; i <= shells; i++) {
      const m = new T.SkinnedMesh(this.mesh.geometry, this.material(map, i / shells));
      m.bind(this.mesh.skeleton, this.mesh.bindMatrix); m.receiveShadow = true; m.frustumCulled = false;
      this.mesh.parent.add(m); this.shells.push(m);
    }
    this.arms = ['L', 'R'].map(s => this.makeArm(s));
    this.blink = 2; this.lid = 0; this.gaze = new T.Vector2(); this.gazeTo = new T.Vector2(); this.gazeT = 0;
  }
  material(map, h) {
    const m = new T.MeshStandardMaterial({ map, roughness: h ? .95 : .72, metalness: 0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uniforms, { uH: { value: h } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _fur;varying float vFur;uniform float uH;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vFur=_fur; float grow=smoothstep(.0,.012,_fur);
          transformed+=(normal*uH*.0125+vec3(0.,-.007,0.)*uH*uH)*grow;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying float vFur;uniform float uH,uKeep;uniform vec3 uFur,uSkin;
          float hsh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          float isFur=smoothstep(-.0015,.0015,vFur);
          vec3 re=mix(diffuseColor.rgb*uSkin,mix(uFur*lum*4.6,diffuseColor.rgb,uKeep),isFur);
          // eyes sit at exactly -1 and never change colour
          diffuseColor.rgb=mix(diffuseColor.rgb,re,step(-.5,vFur));
          if(uH>0.){ if(vFur<.001)discard; vec2 g=vMapUv*620.,c=floor(g);float n=hsh(c);
            vec2 o=vec2(hsh(c+7.),hsh(c+19.))*.4-.2;
            if(n<uH*.85||length(fract(g)-.5+o)>.62*(1.-uH*.75))discard;
            diffuseColor.rgb*=.72+.5*uH+.2*(n-.5);
          }else diffuseColor.rgb*=mix(1.,.72,isFur*step(.001,vFur));`);
    };
    m.customProgramCacheKey = () => 'monkey';
    return m;
  }
  setColor(fur, skin) {
    const u = this.uniforms, f = lin(fur), s = lin(skin), z = lin(SKIN0), floor = c => Math.max(.012, c * .75);
    u.uKeep.value = fur === FUR0 ? 1 : 0; u.uFur.value.set(floor(f.r), floor(f.g), floor(f.b)); u.uSkin.value.set(...['r', 'g', 'b'].map(k => Math.max(.04, s[k] / z[k])));
  }
  dispose() { for (const m of [this.mesh, ...this.shells]) m.material.dispose(); this.mesh.skeleton.dispose(); } // geometry and texture are shared
  makeArm(s) {
    const b = this.bones, p = this.restPos, sx = s === 'L' ? 1 : -1;
    const S = p['upperArm' + s], E = p['foreArm' + s], W = p['hand' + s];
    const d1 = E.clone().sub(S), d2 = W.clone().sub(E), n = d1.clone().cross(d2).normalize();
    const along = v(sx * .17, -.215, 0).normalize(), palm = v(sx * along.y, -Math.abs(along.x), 0);
    return {
      sx, upper: b['upperArm' + s], fore: b['foreArm' + s], hand: b['hand' + s],
      l1: d1.length(), l2: d2.length(),
      q1: basis(d1, n).invert(), q2: basis(d2, n).invert(), qh: basis(along, palm).invert(),
      fingers: ['finger1', 'finger2', 'finger3', 'thumb'].map(f => [b[f + 'A' + s], b[f + 'B' + s]]),
      rest: W.clone(), along, palm,
      target: v(), dir: v(), nor: v(), curl: 0, curlNow: 0,
    };
  }
  // Reach each hand's target: shoulder and elbow bend, then the palm lines up with the surface.
  solve(dt) {
    this.root.updateMatrixWorld(true);
    const S = v(), to = v(), pole = v(), E = v(), n = v(), W = v(), q = new T.Quaternion(), pq = new T.Quaternion(), rq = this.root.quaternion;
    for (const a of this.arms) {
      a.upper.getWorldPosition(S); to.copy(a.target).sub(S);
      const max = (a.l1 + a.l2) * .997, L = T.MathUtils.clamp(to.length(), .12, max); to.normalize();
      pole.set(a.sx * .75, a.elbow ?? .15, -.75).applyQuaternion(rq); pole.addScaledVector(to, -pole.dot(to)).normalize();
      const c = (a.l1 ** 2 + L ** 2 - a.l2 ** 2) / (2 * a.l1 * L), h = Math.sqrt(Math.max(0, 1 - c * c));
      E.copy(S).addScaledVector(to, a.l1 * c).addScaledVector(pole, a.l1 * h); W.copy(S).addScaledVector(to, L);
      const d1 = E.clone().sub(S), d2 = W.clone().sub(E);
      n.copy(pole).cross(to).normalize();                      // bend axis
      // the model's rest bend axis points along +z or -z by side; keep the same handedness
      const set = (bone, d, qi) => {
        q.copy(basis(d, n)).multiply(qi); bone.parent.getWorldQuaternion(pq).invert(); bone.quaternion.copy(pq.multiply(q)); bone.updateMatrixWorld(true);
      };
      set(a.upper, d1, a.q1); set(a.fore, d2, a.q2);
      q.copy(basis(a.dir, a.nor)).multiply(a.qh); a.fore.getWorldQuaternion(pq).invert(); a.hand.quaternion.copy(pq.multiply(q));
      a.curlNow += (a.curl - a.curlNow) * Math.min(1, dt * 14);
      a.fingers.forEach(([A, B], i) => { const k = (i === 3 ? .5 : 1) * a.curlNow * -a.sx; A.rotation.z = k * .6; B.rotation.z = k; });
    }
  }
  face(dt, rand = Math.random) {
    this.blink -= dt; if (this.blink < -.16) this.blink = 1.6 + rand() * 3.5;
    const shut = this.blink < 0 ? Math.sin(-this.blink / .16 * Math.PI) : 0;
    this.gazeT -= dt; if (this.gazeT < 0) { this.gazeT = .8 + rand() * 2.2; rand() < .4 ? this.gazeTo.set(0, 0) : this.gazeTo.set(rand() * .5 - .25, rand() * .24 - .12); }
    this.gaze.lerp(this.gazeTo, Math.min(1, dt * 16));
    for (const s of ['L', 'R']) {
      this.bones['eye' + s].rotation.set(-this.gaze.y, this.gaze.x, 0);
      this.bones['lid' + s].rotation.x = this.lid - this.gaze.y * .5 + shut * 1.15;
    }
  }
}
// rotation whose x axis follows d and whose y axis is n made square to d
function basis(d, n) {
  const x = d.clone().normalize(), y = n.clone().addScaledVector(x, -n.dot(x)).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
}
