// The player character: loads the model, adds fur, and poses the arms so the hands really grip the world.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from './device.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const UP = v(0, 1, 0);
const lin = h => new T.Color(h), SKIN0 = '#8f9696', FUR0 = '#2fa82a'; // the colors painted on the model itself

// The mouth. The model has none that opens, so the skin below the painted lips is pulled down and a hole is cut between them.
// lips(x) is the height of the mouth line on the model, and gape how far the lower lip drops at that spot.
const JAW = .036, MOUTH = `uniform float uMouth; float lips(float x){return .607+2.1*x*x;} float gape(float x){return uMouth*${JAW}*max(0.,1.-x*x*x*x/.0000152);}`;
let inside; // what you see through the hole, shared by every monkey
function mouthParts() {
  if (inside) return inside; const mat = (c, r, o) => new T.MeshStandardMaterial({ color: c, roughness: r, ...o }), ball = (x, y, z) => new T.SphereGeometry(1, 28, 18).scale(x, y, z);
  const teeth = [-2.5, -1.5, -.5, .5, 1.5, 2.5].map(i => { const x = i * .0125; return new T.SphereGeometry(1, 10, 8).scale(.0066, Math.abs(i) > 2 ? .0095 : .0075, .004).translate(x, .607 + 2.1 * x * x - .003, .178 - 6 * x * x); });
  return inside = { throat: [ball(.082, .046, .068), mat(0x4a1216, .9, { side: T.BackSide })], tongue: [ball(.036, .011, .042), mat(0xc9545c, .45)], teeth: [mergeGeometries(teeth), mat(0xf4efe0, .35)] };
}

export const HOLES = LITE ? 4 : 6; // how many burnt holes one monkey can have at a time (plush.js)
const lighter = new WeakMap(); // the models with fewer triangles, see lighten()

// Special looks from the shop: 0 none, 1 a galaxy, 2 glass. They are worked out in the same shader as the fur.
const clock = { value: 0 }, still = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
const GALAXY = `
  float swirl(vec3 p){p+=.9*sin(p.yzx*1.7+uTime*.12);p+=.5*sin(p.zxy*3.1-uTime*.09);return .5+.5*sin(p.x*1.3+p.y*1.9+p.z*1.1);}
  vec3 stars(vec3 p,float n){vec3 c=floor(p*n),f=fract(p*n)-.5;float a=hsh(c.xy+c.z*7.3),b=hsh(c.yz+c.x*3.7);vec3 o=(vec3(a,b,hsh(c.zx+c.y*5.1))-.5)*.6;float d=length(f-o);return mix(vec3(.7,.85,1.),vec3(1.,.85,.7),b)*step(.72,a)*smoothstep(.17,.02,d)*(.65+.35*sin(uTime*(1.+b*2.)+a*40.));}
  vec3 galaxy(vec3 p){float a=swirl(p*7.),b=swirl(p*11.+4.),c=swirl(p*5.-9.);vec3 k=mix(vec3(.02,.01,.07),vec3(.16,.03,.42),a);k=mix(k,vec3(.75,.08,.55),b*b*b*.75);k=mix(k,vec3(.04,.35,.85),c*c*c*.7);return k+stars(p,17.)*1.5+stars(p+3.3,31.)*.8;}`;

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

const WOOL = new T.MeshLambertMaterial({ color: 0xf4eddd }), TUFT = (() => { const g = new T.IcosahedronGeometry(.062, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16 * Math.sin(x * 110) * Math.cos(z * 95) + .1 * Math.sin(y * 150 + x * 60); p.setXYZ(i, x * k * .75, y * k, z * k); } g.computeVertexNormals(); return g; })(); // what an arm leaves behind
class Monkey {
  constructor(scene, shells) {
    this.root = new T.Group(); this.root.add(scene);
    this.bones = {};
    scene.traverse(o => { if (o.isBone) this.bones[o.name] = o; if (o.isSkinnedMesh) this.mesh = o; });
    this.restPos = {}; scene.updateMatrixWorld(true);
    for (const k in this.bones) this.restPos[k] = this.bones[k].getWorldPosition(v());
    this.uniforms = { uFur: { value: v(1, 1, 1) }, uSkin: { value: v(1, 1, 1) }, uKeep: { value: 1 }, uMouth: { value: 0 }, uLook: { value: 0 }, uTime: clock,
      uRip: { value: 0 }, uSewn: { value: 0 }, uHits: { value: 0 }, uHole: { value: Array.from({ length: HOLES }, () => new T.Vector4()) }, uHeat: { value: new Float32Array(HOLES) } }; // the seam round the neck, its new stitches, and the holes with how hot each still is (plush.js)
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
    this.mouth = this.mouthNow = 0; this.inside = new T.Group(); this.inside.position.copy(this.restPos.head).negate(); this.inside.visible = false; this.bones.head.add(this.inside); const parts = mouthParts(); // mouth: 0 shut, 1 wide open
    for (const k in parts) { const m = this[k] = new T.Mesh(...parts[k]); m.receiveShadow = true; this.inside.add(m); } this.throat.position.set(0, .597, .112);
    this.blink = 2; this.lid = 0; this.gaze = new T.Vector2(); this.gazeTo = new T.Vector2(); this.gazeT = 0;
  }
  material(map, h) {
    const m = new T.MeshStandardMaterial({ map, roughness: h ? .95 : .72, metalness: 0, side: h ? T.FrontSide : T.DoubleSide, shadowSide: T.BackSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uniforms, { uH: { value: h } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _fur;varying float vFur;varying vec3 vLip,vRest;uniform float uH;' + MOUTH)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vFur=_fur; vRest=position; float grow=smoothstep(.0,.012,_fur);
          transformed+=(normal*uH*.0125+vec3(0.,-.007,0.)*uH*uH)*grow;
          float drop=gape(position.x)*(1.-smoothstep(lips(position.x)-.005,lips(position.x)+.002,position.y))*smoothstep(.07,.165,position.z)*step(.5,position.y);
          transformed.y-=drop; transformed.z-=drop*.25; vLip=vec3(position.x,transformed.y,position.z);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying float vFur;varying vec3 vLip,vRest;${MOUTH}uniform float uH,uKeep,uLook,uTime,uRip,uSewn;uniform vec3 uFur,uSkin;uniform int uHits;uniform vec4 uHole[${HOLES}];uniform float uHeat[${HOLES}];
          float hsh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}${GALAXY}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(uLook>1.5)roughnessFactor=.12;')
        .replace('#include <opaque_fragment>', `if(uLook>1.5&&vFur>-.5){float rim=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),1.8);outgoingLight=mix(outgoingLight*.5,vec3(.72,.93,1.),rim*.75)+reflectedLight.directSpecular*1.5;diffuseColor.a=clamp(.2+.75*rim+dot(reflectedLight.directSpecular,vec3(.6)),0.,.92);}
          else if(isFur>.1)outgoingLight+=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),2.5)*.55*isFur; // plush catches the light along its edge
          #include <opaque_fragment>`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          if(uMouth>.02&&vLip.z>.12&&vLip.y<lips(vLip.x)&&vLip.y>lips(vLip.x)-gape(vLip.x))discard;
          float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          float isFur=smoothstep(-.0015,.0015,vFur);isFur=max(isFur,step(-.5,vFur)*smoothstep(1.1,1.35,diffuseColor.g/max(diffuseColor.r,.001))); // the picture is of a green monkey: green at the edge of the skin is fur too
          vec3 re=mix(diffuseColor.rgb*uSkin,mix(uFur*lum*4.6,diffuseColor.rgb,uKeep),isFur);
          // eyes sit at exactly -1 and never change colour
          diffuseColor.rgb=mix(diffuseColor.rgb,re,step(-.5,vFur));
          vec3 space=vec3(0.);if(uLook>.5&&uLook<1.5&&vFur>-.5){space=galaxy(vLip)*(vFur>.0005?1.:.75+lum);diffuseColor.rgb=space*.5;}
          if(uH>0.){ if(vFur<.001)discard; vec2 g=vMapUv*620.;float clump=sin(vMapUv.y*170.+2.*sin(vMapUv.x*90.))*cos(vMapUv.x*210.+1.7*sin(vMapUv.y*70.));g+=uH*uH*vec2(1.5*clump,1.1*sin(vMapUv.x*150.+vMapUv.y*60.));vec2 c=floor(g);float n=hsh(c); // the strands lean together in tufts
            vec2 o=vec2(hsh(c+7.),hsh(c+19.))*.4-.2;
            if(n<uH*.85||length(fract(g)-.5+o)>.62*(1.-uH*.75))discard;
            diffuseColor.rgb*=.68+.52*uH+.32*(hsh(c+3.)-.5)+.09*clump;
          }else diffuseColor.rgb*=mix(1.,.72,isFur*step(.001,vFur));
          if(!gl_FrontFacing&&vLip.y>.45&&abs(vLip.x)<.25)diffuseColor.rgb=vec3(.07,.007,.01); // the inside of the head, seen through the mouth
          if(!gl_FrontFacing&&uRip>0.)diffuseColor.rgb=vec3(.62,.55,.44); // the lining of the cloth, seen through the open seam
          vec3 ember=vec3(0.);
          if(uRip+uSewn>.001&&abs(vRest.x)<.17){float turn=atan(vRest.x,vRest.z),off=abs(vRest.y-.532+.003*sin(turn*9.));
            if(uRip>.001){float slit=.5+2.5*smoothstep(.1,.15,length(vRest.xz))+.3*sin(turn*7.+1.)+.2*sin(turn*17.),wide=clamp(uRip*1.9-slit*.9,0.,1.)*(.036+.005*sin(turn*9.))+.0035*(hsh(floor(vec2(turn*60.,1.)))-.5);if(off<wide)discard;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.76,.68),.75*step(off,wide+.003+.004*hsh(floor(vec2(turn*75.,2.))))*step(.01,wide));} // the cloth frays where it tears
            if(uSewn>.01){float z=abs(fract(turn*3.5)-.5)*2.;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.62,.05),uSewn*step(abs(vRest.y-.532-(z-.5)*.026),.0032));}} // and is sewn up again with yellow yarn
          if(vFur>-.5)for(int i=0;i<${HOLES};i++){if(i>=uHits)break;vec3 q=vRest-uHole[i].xyz;float r=uHole[i].w,d=length(q);if(d>r*4.)continue;
            float rough=hsh(floor(vRest.xy*700.)+floor(vRest.z*700.)*3.1),e=d/r*(1.+.16*sin(q.x*420.+float(i)*2.)*cos(q.y*380.+float(i))+.12*sin(q.y*610.+q.z*500.)+.3*(rough-.5));
            if(e<1.){if(uH>0.)discard;float deep=1.-e;diffuseColor.rgb=mix(vec3(.05,.035,.025),vec3(.93,.89,.8)*(.72+.4*rough),smoothstep(.06,.4,deep))*(1.-.35*smoothstep(.6,1.,deep));ember+=vec3(1.,.22,.02)*uHeat[i]*smoothstep(.3,.0,deep)*1.6;} // cotton, with a burnt edge that glows for a moment
            else{float burn=1.-smoothstep(1.,2.9,e+.5*(rough-.5));if(uH>1.05-burn)discard;diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.11,.06,.03),vec3(.016,.012,.01),burn),min(1.,burn*1.35));ember+=vec3(1.,.25,.03)*uHeat[i]*step(e,1.35)*step(.55,rough);}}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=space*.6+ember;');
    };
    m.customProgramCacheKey = () => 'monkey';
    return m;
  }
  setColor(fur, skin) {
    const u = this.uniforms, f = lin(fur), s = lin(skin), z = lin(SKIN0), floor = c => Math.max(.012, c * .75);
    u.uKeep.value = fur === FUR0 ? 1 : 0; u.uFur.value.set(floor(f.r), floor(f.g), floor(f.b)); u.uSkin.value.set(...['r', 'g', 'b'].map(k => Math.max(.04, s[k] / z[k])));
  }
  // 0: fur and skin as usual, 1: a galaxy, 2: glass, which has no fur and lets you see what is behind it.
  setLook(n) {
    if (this.uniforms.uLook.value === n) return; const glass = n === 2; this.uniforms.uLook.value = n; for (const m of this.shells) m.material.visible = !glass;
    const m = this.mesh.material; m.transparent = glass; m.side = glass ? T.FrontSide : T.DoubleSide; m.needsUpdate = true; this.mesh.castShadow = !glass;
  }
  // Make this one smaller or bigger. The arms reach in world units, so they need to know.
  setSize(k) { for (const a of this.arms) { a.l1 *= k; a.l2 *= k; a.size = k; } }
  // Fewer triangles for a monkey that is small on screen: points that sit close together share one of them.
  // Each size is worked out once and shared. 0 is the full model.
  lighten(cell) {
    if (this.cell === cell) return; this.cell = cell; this.full ??= this.mesh.geometry; let made = lighter.get(this.full); if (!made) lighter.set(this.full, made = new Map([[0, this.full]])); if (!made.has(cell)) made.set(cell, this.thin(cell)); for (const m of [this.mesh, ...this.shells]) m.geometry = made.get(cell);
  }
  thin(cell) {
    const g = this.full, p = g.attributes.position, f = g.attributes._fur, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, to = new Uint32Array(p.count), seen = new Map(), mid = new Map(), at = [], old = g.index, idx = [];
    // Your own hands are right in front of you in VR, and they bend a lot, so hands and wrists keep every point unless the monkey is far away
    const paws = new Set(this.mesh.skeleton.bones.flatMap((b, i) => /^(hand|finger|thumb)/.test(b.name) ? [i] : [])), paw = i => { let w = 0; for (let j = 0; j < 4; j++) if (paws.has(si.getComponent(i, j))) w += sw.getComponent(i, j); return cell < .025 && w > .02; }, index = si.clone(), weight = sw.clone();
    for (let i = 0; i < p.count; i++) { if (paw(i)) { to[i] = i; at.push(null); continue; } const face = f.getX(i) < -.5 || p.getY(i) > .5 && p.getZ(i) > .08 ? .5 : 1, c = cell * face, k = [Math.round(p.getX(i) / c), Math.round(p.getY(i) / c), Math.round(p.getZ(i) / c), face].join(), n = [k, f.getX(i) < -.5 ? 0 : f.getX(i) > 0 ? 2 : 1, si.getX(i), Math.round(uv.getX(i) * 14), Math.round(uv.getY(i) * 14)].join(); if (!seen.has(n)) seen.set(n, i); to[i] = seen.get(n); const m = mid.get(k) || mid.set(k, [0, 0, 0, 0, i]).get(k); m[0] += p.getX(i); m[1] += p.getY(i); m[2] += p.getZ(i); m[3]++; at.push(m); for (let j = 0; j < 4; j++) { index.setComponent(i, j, si.getComponent(m[4], j)); weight.setComponent(i, j, sw.getComponent(m[4], j)); } } // points in one place also follow the same bones, or the skin tears open where a joint bends
    for (let i = 0; i < old.count; i += 3) { const a = to[old.getX(i)], b = to[old.getX(i + 1)], c = to[old.getX(i + 2)]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
    const small = new T.BufferGeometry(); for (const k in g.attributes) small.setAttribute(k, g.attributes[k]); const moved = p.clone(); at.forEach((m, i) => m && moved.setXYZ(i, m[0] / m[3], m[1] / m[3], m[2] / m[3])); small.setAttribute('position', moved); small.setAttribute('skinIndex', index); small.setAttribute('skinWeight', weight); small.setIndex(idx); // neighbours meet at the same point, so no gaps open along texture seams
    small.boundingSphere = g.boundingSphere; return small;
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
      curls: null, bend: [0, 0, 0, 0], stretch: false, foreAt: b['foreArm' + s].position.clone(), handAt: b['hand' + s].position.clone(), pad: this.fingertip('finger3B' + s), // finger3 sits beside the thumb: the pointer
    };
  }
  // Where a finger ends, measured from its last bone.
  fingertip(name) {
    const g = this.mesh.geometry, bone = this.mesh.skeleton.bones.findIndex(b => b.name === name), at = this.restPos[name], along = at.clone().sub(this.restPos[name.replace('B', 'A')]).normalize(), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, q = v(); let far = 0;
    for (let i = 0; i < si.count; i++) for (let j = 0; j < 4; j++) if (si.getComponent(i, j) === bone && sw.getComponent(i, j) > .6) { this.mesh.localToWorld(q.fromBufferAttribute(g.attributes.position, i)).sub(at); far = Math.max(far, q.dot(along)); }
    return along.multiplyScalar((far || .035) - .004);
  }
  pointer(i, out) { const a = this.arms[i], b = a.fingers[2][1]; b.updateWorldMatrix(true, false); return b.localToWorld(out.copy(a.pad)); }
  // Reach each hand's target: shoulder and elbow bend, then the palm lines up with the surface.
  solve(dt) {
    this.root.updateMatrixWorld(true);
    const S = v(), to = v(), pole = v(), E = v(), n = v(), W = v(), q = new T.Quaternion(), pq = new T.Quaternion(), rq = this.root.quaternion;
    for (const a of this.arms) {
      if (this.armless || a.off) { a.off = !!this.armless; a.upper.scale.setScalar(a.off ? .001 : 1); if (a.off && !this.tufts) { this.tufts = this.arms.map(o => { const m = new T.Mesh(TUFT, WOOL); m.position.copy(this.restPos[o.sx > 0 ? 'upperArmL' : 'upperArmR']).sub(this.restPos.chest); m.position.x -= o.sx * .015; m.castShadow = true; this.bones.chest.add(m); return m; }); } for (const m of this.tufts ?? []) m.visible = a.off; } // armless: the arms are gone, and cotton sticks out where they were (rounds.js)
      a.upper.getWorldPosition(S); to.copy(a.target).sub(S);
      const grow = a.stretch ? T.MathUtils.clamp(to.length() / ((a.l1 + a.l2) * .997), 1, a.most ?? 2.6) : 1, l1 = a.l1 * grow, l2 = a.l2 * grow; a.fore.position.copy(a.foreAt).multiplyScalar(grow); a.hand.position.copy(a.handAt).multiplyScalar(grow); a.hand.scale.setScalar(1 + 1.4 * T.MathUtils.clamp((grow - 2) / 3, 0, 1)); // a rubber arm (punch.js) ends in a bigger fist
      // VR arms may stretch to where the real hand is
      const max = (l1 + l2) * .997, L = T.MathUtils.clamp(to.length(), .12 * (a.size ?? 1), max); to.normalize();
      pole.set(a.sx * .75, a.elbow ?? .15, -.75).applyQuaternion(rq); pole.addScaledVector(to, -pole.dot(to)).normalize();
      const c = (l1 ** 2 + L ** 2 - l2 ** 2) / (2 * l1 * L), h = Math.sqrt(Math.max(0, 1 - c * c));
      E.copy(S).addScaledVector(to, l1 * c).addScaledVector(pole, l1 * h); W.copy(S).addScaledVector(to, L);
      const d1 = E.clone().sub(S), d2 = W.clone().sub(E);
      n.copy(pole).cross(to).normalize();                      // bend axis
      // the model's rest bend axis points along +z or -z by side; keep the same handedness
      const set = (bone, d, qi) => {
        q.copy(basis(d, n)).multiply(qi); bone.parent.getWorldQuaternion(pq).invert(); bone.quaternion.copy(pq.multiply(q)); bone.updateMatrixWorld(true);
      };
      set(a.upper, d1, a.q1); set(a.fore, d2, a.q2);
      q.copy(basis(a.dir, a.nor)).multiply(a.qh); a.fore.getWorldQuaternion(pq).invert(); a.hand.quaternion.copy(pq.multiply(q));
      a.curlNow += (a.curl - a.curlNow) * Math.min(1, dt * 14);
      if (a.curls) { a.fingers.forEach(([A, B], i) => { const k = (a.bend[i] += (a.curls[i] - a.bend[i]) * Math.min(1, dt * 22)) * -a.sx * (i === 3 ? .7 : 1); A.rotation.z = k * 1.1; B.rotation.z = k * 1.45; }); continue; }
      a.fingers.forEach(([A, B], i) => { const k = (i === 3 ? .5 : 1) * a.curlNow * -a.sx; A.rotation.z = k * .6; B.rotation.z = k; });
    }
  }
  face(dt, rand = Math.random) {
    if (this.worn) for (const m of this.worn.live) m.tick(dt, this); // the pet and the tractor (cosmetics.js)
    this.mouthNow += (this.mouth - this.mouthNow) * Math.min(1, dt * 40); const wide = this.uniforms.uMouth.value = this.mouthNow < .02 ? 0 : this.mouthNow; this.inside.visible = wide > 0 && this.uniforms.uLook.value !== 2; if (!still) clock.value = performance.now() / 1000 % 3600; this.tongue.position.set(0, .592 - wide * JAW * .8, .128);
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
