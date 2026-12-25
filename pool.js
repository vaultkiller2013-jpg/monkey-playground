// The flooded pool halls of dreamcore: behind the two blue doors in the hallway, room after room of a swimming pool with no end, half under warm, still water.
// A tall lifeguard wades the water and will carry you back to the start if he catches you. Climb onto the dry tiles and he cannot reach you.
// Pull the plug at the bottom of all five deep basins and the water drains away, the lifeguard leaves, and you have won. The map is in pool-plan.js, how he hunts in hunter.js.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, N, O, X0, Z0, FULL, EMPTY, DRY, SHALLOW, DEEP as DEEPF, WALL, DECK, WADE, SWIM, grid, roof, light, col, row, kindAt, roofAt, height, bed, dry, beyond, COLUMNS, PLUGS, CHAIR, LAIR, ROUNDS, STEPS, stepY, SIGNS, WALLS, solids, keepIn, bring, POOL_MAP, START, inPool } from './pool-plan.js';
import { sheet, tex, soft, stick, at, NOISE } from './dream.js';
import { buildHunter, createHunter, dressGuard } from './hunter.js';
import { setWater, WATER } from './world.js';
import { between } from './world.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep } = T.MathUtils, TAU = Math.PI * 2, F1 = '"Lilita One", Nunito, "Arial Black", sans-serif', F2 = 'Nunito, "Trebuchet MS", Verdana, sans-serif';
let seed = 1771; const R = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
export const GUARD = 1.65; // how big the lifeguard is: about 3.7 m

// ================ one material draws every solid thing. kind says what each corner is
const TILE = 0, GROUT = 1, LANE = 2, WALLT = 3, CEIL = 4, SKY = 5, TRIM = 6, PAINT = 7, RED = 8, GLOWK = 9;
function pile() {
  const list = [], c = new T.Color(); return {
    add(g, color, m, kind = TILE) { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); const n = g.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n).fill(kind); c.set(color); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.setAttribute('kind', new T.BufferAttribute(b, 1)); list.push(g); return this; },
    geo: () => mergeGeometries(list), list,
  };
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
const LIT = `uniform vec3 uSun,uSunC,uAmb,uGnd,uFog;uniform float uNear,uFar,uT,uDrain;
  vec3 light(vec3 n){return mix(uGnd,uAmb,n.y*.5+.5)+uSunC*max(dot(n,uSun),0.)*.5;}
  vec3 air(vec3 c,vec3 w){return mix(c,uFog,smoothstep(uNear,uFar,length(w-cameraPosition)));}`;
// caustics: moving light on anything under the water
const CAUST = `float caust(vec2 p,float t){vec2 a=p*.9;float v=0.;for(int i=0;i<3;i++){a=a*1.7+vec2(2.3,-1.1);v+=sin(a.x+t)*cos(a.y-t*1.1);}return smoothstep(.2,1.2,v*.5+.9);}`;
const built = U => new T.ShaderMaterial({ vertexColors: true, uniforms: U, vertexShader: `attribute float kind;varying vec3 vP,vW,vN,vC;varying float vK,vS;
  void main(){vec4 q=vec4(position,1.);vec3 n=normal;vS=0.;
    #ifdef USE_INSTANCING
    q=instanceMatrix*q;n=mat3(instanceMatrix)*n;vS=fract(sin(dot(floor(instanceMatrix[3].xz),vec2(12.9,78.2)))*437.5);
    #endif
    vP=position;vC=color;vK=kind;vec4 w=modelMatrix*q;vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 vP,vW,vN,vC;varying float vK,vS;uniform float uLevel;${NOISE}${LIT}${CAUST}
  float edge(float x,float w){float f=fwidth(x)+1e-4;return smoothstep(w+f,w,abs(x));}
  void main(){float k=floor(vK+.5),d=length(vW-cameraPosition);vec3 c=vC,n=normalize(vN),own=vec3(0.);float g=vn(vec2(vW.x+vW.z*1.3,vW.y+vW.z*.4)*vec2(5.,7.));
    if(k==0.||k==2.||k==1.){ // floor and basin tiles: white squares, pale teal grout, a little grime in the joints
      vec2 u=vW.xz/.9;float gr=max(edge(fract(u.x)-.5,.045),edge(fract(u.y)-.5,.045));c=mix(vec3(.90,.93,.92),vec3(.62,.80,.78),gr)*(.95+.08*g);
      if(k==2.){float ln=edge(fract(vW.x/${CELL.toFixed(1)}-.5)-.5,.028);c=mix(c,vec3(.10,.30,.55),ln*.85);} // a dark lane line down each basin
      float below=uLevel-vW.y;if(below>.02){c*=mix(vec3(.55,.80,.82),vec3(.30,.62,.70),clamp(below*.5,0.,1.));c+=vec3(.5,.72,.68)*caust(vW.xz,uT*.7)*clamp(1.-below*.5,.15,1.)*.5;} // wet, with caustics
    }
    else if(k==3.){float u=abs(n.x)>.5?vW.z:vW.x;vec2 t=vec2(u,vW.y)/.9;float gr=max(edge(fract(t.x)-.5,.04),edge(fract(t.y)-.5,.04));c=mix(vec3(.88,.92,.93),vec3(.58,.78,.80),gr);float band=smoothstep(.0,.06,abs(fract(vW.y/.9*.5-.25)-.5)-.44);c=mix(c,vec3(.12,.46,.60),(1.-band)*step(1.4,vW.y)*step(vW.y,2.3)); // a blue stripe band at waist height
      float below=uLevel-vW.y;if(below>.02){c*=vec3(.62,.84,.86);c+=vec3(.4,.6,.6)*caust(vW.xz*1.3,uT*.6)*.4;}}
    else if(k==4.){c=mix(vec3(.80,.82,.84),vec3(.70,.73,.76),vn(vW.xz*.3))*(.9+.1*g);float p=max(edge(fract(vW.x/2.1-.5)-.5,.02),edge(fract(vW.z/2.1-.5)-.5,.02));c*=1.-.25*p;} // acoustic ceiling panels
    else if(k==5.){own=vec3(1.,.98,.92)*1.3;c=vec3(.9);float fr=max(edge(fract(vW.x/.7-.5)-.5,.03),edge(fract(vW.z/.7-.5)-.5,.03));own*=1.-.4*fr;} // a bright flat skylight
    else if(k==6.){c=vec3(.93,.40,.30)*(.95+.08*g);} // red trim and ropes
    else if(k==8.){c=vec3(.86,.14,.12)*(.95+.07*g);} // the lifeguard chair, red
    else if(k==9.){own=vC*1.4;c=vC*.2;}
    else c*=.95+.08*g;
    vec3 L=light(n)*(.82+.18*smoothstep(-.1,2.,vP.y));
    gl_FragColor=vec4(air(c*L+own,vW),1.);
    #include <colorspace_fragment>
  }` });

// ---- signs painted on boards: NO RUNNING, DEEP, LIFEGUARD ON DUTY
function signTex() {
  return tex(sheet(512, 512, (g, w, h) => {
    const panel = (x, y, s, draw) => { g.save(); g.translate(x, y); g.scale(s, s); draw(); g.restore(); };
    g.fillStyle = '#f3f4f2'; g.fillRect(0, 0, w, h);
    // 0: NO RUNNING (top-left quarter)
    panel(0, 0, 1, () => { g.fillStyle = '#ffd21e'; g.beginPath(); g.moveTo(128, 20); g.lineTo(236, 128); g.lineTo(128, 236); g.lineTo(20, 128); g.closePath(); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#111'; g.font = `800 34px ${F2}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NO', 128, 96); g.fillText('RUNNING', 128, 150); });
    // 1: DEEP (top-right)
    panel(256, 0, 1, () => { g.fillStyle = '#0e5fa6'; g.fillRect(14, 14, 228, 228); g.fillStyle = '#eaf4ff'; g.font = `400 70px ${F1}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DEEP', 128, 96); g.font = `400 52px ${F1}`; g.fillText('END', 128, 164); });
    // 2: LIFEGUARD ON DUTY (bottom-left)
    panel(0, 256, 1, () => { g.fillStyle = '#c8252b'; g.fillRect(14, 14, 228, 228); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 110, 54, 0, 7); g.fill(); g.fillStyle = '#c8252b'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(128, 110); g.arc(128, 110, 54, i * 1.571 + .5, i * 1.571 + 1.07); g.closePath(); g.fill(); } g.beginPath(); g.arc(128, 110, 25, 0, 7); g.fill(); /* a life ring */ g.fillStyle = '#fff'; g.font = `800 23px ${F2}`; g.textAlign = 'center'; g.fillText('LIFEGUARD', 128, 196); g.fillText('ON DUTY', 128, 224); });
    // 3: depth number blanks (bottom-right) a tiled "2.6 m"
    panel(256, 256, 1, () => { g.fillStyle = '#eef1f0'; g.fillRect(14, 14, 228, 228); g.fillStyle = '#2b3a44'; g.font = `400 58px ${F1}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2.6 m', 128, 128); });
  }));
}
const signUV = (g, n) => { const u = g.attributes.uv, x = (n % 2) * .5, y = Math.floor(n / 2) * .5; for (let i = 0; i < u.count; i++) u.setXY(i, x + u.getX(i) * .5, 1 - (y + (1 - u.getY(i)) * .5)); return g; };

// ---- the whole floor and walls as one mesh, built by walking the grid
function shell(U) {
  const p = pile();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = grid[j][i], x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL;
    if (k === WALL) continue;
    const y = height(x, z), kind = k === SWIM ? LANE : TILE;
    p.add(box(CELL, .1, CELL, x, y - .05, z), 0xffffff, null, kind); // the floor of this square
    const r = roof[j][i], ceil = light[j][i] ? SKY : CEIL;
    p.add(box(CELL, .1, CELL, x, r + .05, z), 0xffffff, null, ceil); // the ceiling
    for (const [di, dj, nx, nz] of [[-1, 0, 1, 0], [1, 0, -1, 0], [0, -1, 0, 1], [0, 1, 0, -1]]) { // a wall wherever this square meets a solid one, or a higher floor
      const n = grid[j + dj]?.[i + di], wx = x + di * CELL / 2, wz = z + dj * CELL / 2;
      if (n === undefined || n === WALL) { p.add(box(di ? .1 : CELL, r - y, dj ? .1 : CELL, wx, (y + r) / 2, wz), 0xffffff, null, WALLT); }
      else { const ny = height(x + di * CELL, z + dj * CELL); if (ny > y + .2) p.add(box(di ? .12 : CELL, ny - y, dj ? .12 : CELL, wx, (y + ny) / 2, wz), 0xffffff, null, WALLT); // the lip of a basin
        const nr = roof[j + dj][i + di]; if (nr < r - .05) p.add(box(di ? .12 : CELL, r - nr, dj ? .12 : CELL, wx, (nr + r) / 2, wz), 0xffffff, null, WALLT); } // a transom filling the wall above a lower-ceilinged opening, so no gap shows through
    }
  }
  return p.geo();
}
// a short ramp of steps into a basin or up to a deck
function rampGeo() {
  const p = pile(); for (const s of STEPS) { const n = s.n, { dx, dz } = s, len = s.run / n; for (let i = 0; i < n; i++) { const d = (i + .5) * len, top = stepY(s, d) + .02, h = top - s.y1; if (h > .03) p.add(box(dx ? len : s.w, h, dz ? len : s.w, s.x + dx * d, top - h / 2, s.z + dz * d), 0xffffff, null, TILE); } } // solid steps, as high as the slope you walk on
  return p.geo();
}
const pillar = (r, h) => { const p = pile(); p.add(new T.CylinderGeometry(r, r, h, 20).translate(0, h / 2, 0), 0xffffff, null, WALLT); p.add(new T.CylinderGeometry(r * 1.18, r * 1.18, .22, 20).translate(0, .11, 0), 0xffffff, null, TRIM); p.add(new T.CylinderGeometry(r * 1.18, r * 1.18, .22, 20).translate(0, h - .11, 0), 0xffffff, null, TRIM); return p.geo(); };
// a float: a ring or a beach ball bobbing at the surface
function ringGeo() { const p = pile(); p.add(new T.TorusGeometry(.42, .17, 10, 22).rotateX(Math.PI / 2), 0xffffff, null, TRIM); for (let i = 0; i < 4; i++) p.add(new T.TorusGeometry(.42, .172, 10, 6, TAU / 4).rotateX(Math.PI / 2).rotateY(i * TAU / 4), i % 2 ? 0xffffff : 0x1f6fb6, at(0, 0, 0), i % 2 ? PAINT : TRIM); return p.geo(); }
function ballGeo() { const p = pile(), cols = [0xd6342b, 0xf2c413, 0x2f8fd0, 0xf0f0ee, 0x37a85a, 0xf07c1b]; for (let i = 0; i < 6; i++) p.add(new T.SphereGeometry(.3, 16, 12, i / 6 * TAU, TAU / 6), cols[i], null, i === 3 ? TILE : PAINT); return p.geo(); }
// the lifeguard chair: a tall red seat by the great hall
function chairGeo() { const p = pile(); const leg = (x, z) => p.add(stick([x, 0, z], [x * .4, 2.0, z * .4], .06), 0xff5a4a, undefined, RED); for (const a of [-1, 1]) for (const b of [-1, 1]) leg(a * .5, b * .5); p.add(box(1.1, .12, 1.0, 0, 2.0, 0), 0xffffff, null, RED); p.add(box(1.1, .9, .12, 0, 2.5, -.45), 0xffffff, null, RED); p.add(box(.12, .6, 1.0, -.5, 2.3, 0), 0xffffff, null, RED); p.add(box(.12, .6, 1.0, .5, 2.3, 0), 0xffffff, null, RED); return p.geo(); }
// a drain plug at a basin floor: a glowing ring you pull
function plugGeo(pulled) { const p = pile(); p.add(new T.CylinderGeometry(.42, .46, .12, 24).translate(0, .06, 0), 0xffffff, null, TRIM); p.add(new T.TorusGeometry(.26, .05, 8, 20).rotateX(Math.PI / 2).translate(0, pulled ? .5 : .16, 0), 0xffffff, null, TRIM); if (!pulled) p.add(new T.CylinderGeometry(.22, .22, .04, 20).translate(0, .14, 0), 0x2bd0e0, null, GLOWK); return p.geo(); }

// ---- the water surface: one plane per water cell, a translucent shader with ripples, fresnel and foam at the edges
function surface(scene, U) {
  const P = [], D = [], I = []; let n = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = grid[j][i]; if (k !== WADE && k !== SWIM) continue; const x0 = X0 + i * CELL, z0 = Z0 + j * CELL; const dep = k === SWIM ? 2.4 : .6; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(x0 + a * CELL, 0, z0 + b * CELL); D.push(dep); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('depth', new T.Float32BufferAttribute(D, 1)); g.setIndex(I);
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: U, vertexShader: `attribute float depth;varying float vD;varying vec3 vW;uniform float uLevel;void main(){vD=depth;vW=vec3(position.x,uLevel,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `varying float vD;varying vec3 vW;uniform float uT,uUnder,uLevel,uNear,uFar;uniform vec3 uFog;
    void main(){vec3 to=cameraPosition-vW;float far=length(to);to/=far;vec2 p=vW.xz;
      vec2 a=vec2(1.7,2.9),b=vec2(-2.3,1.9),c=vec2(5.1,-3.7);float A=dot(p,a)+uT*.7,B=dot(p,b)+uT*.9,C=dot(p,c)+uT*1.4;
      vec2 s=(a*cos(A)+b*cos(B))*.012+c*cos(C)*.006;s*=exp(-far*.03);
      vec3 n=normalize(vec3(-s.x,1.,-s.y));float f=pow(1.-clamp(abs(dot(n,to)),0.,1.),3.);
      vec3 col=mix(vec3(.05,.42,.52),vec3(.02,.20,.34),clamp(vD,0.,1.));vec3 sky=mix(vec3(.30,.62,.72),vec3(.72,.86,.90),f);
      col=mix(col,sky,.18+.55*f);float sun=max(dot(reflect(-to,n),normalize(vec3(.2,.9,.1))),0.);col+=vec3(1.,.97,.85)*pow(sun,120.)*1.4;
      float al=mix(.52,.9,f)*(.7+.3*smoothstep(.3,1.4,vD));
      if(uUnder>.5){col=mix(vec3(.03,.28,.34),vec3(.3,.66,.7),pow(abs(dot(n,to)),3.));al=.6;}
      else col=mix(col,uFog,smoothstep(uNear,uFar,far));
      gl_FragColor=vec4(col,clamp(al,0.,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const m = new T.Mesh(g, mat); m.renderOrder = 1; scene.add(m); return m;
}

// light shafts falling from each skylight
function shafts(group) { // all in one mesh, so they cost a headset one draw and not one each
  const list = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (light[j][i] && grid[j][i] !== WALL) { const h = roof[j][i]; list.push(new T.CylinderGeometry(.5, CELL * .7, h, 10, 1, true).translate(X0 + (i + .5) * CELL, h / 2, Z0 + (j + .5) * CELL)); }
  const m = new T.Mesh(mergeGeometries(list), new T.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: .05, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); group.add(m); return m;
}

export async function buildPool(scene, sector, dreamland, { coarse = false, calm = false } = {}) {
  const group = new T.Group(); group.name = 'pool'; group.visible = false; scene.add(group);
  const U = { uT: dreamland.uT, uSun: { value: v(.2, .92, .15).normalize() }, uSunC: { value: new T.Color(0xfff2e0) }, uAmb: { value: new T.Color(0x9fdfe6) }, uGnd: { value: new T.Color(0x3a7f86) }, uFog: { value: new T.Color(0xbfeef0) }, uNear: { value: 10 }, uFar: { value: 46 }, uLevel: { value: FULL }, uUnder: { value: 0 } }, M = built(U);
  const own = (g, kindmat = M) => { const m = new T.Mesh(g, kindmat); group.add(m); return m; };
  own(shell(U)); own(rampGeo());
  // columns
  const byR = {}; for (const c of COLUMNS) (byR[c.r.toFixed(2)] ??= []).push(c); for (const r in byR) { const list = byR[r], g = pillar(+r, 0); const inst = new T.InstancedMesh(pillar(+r, 1), M, list.length); list.forEach((c, i) => inst.setMatrixAt(i, at(c.x, bed(c.x, c.z), c.z, 0, 0, 0, [1, (c.top || roofAt(c.x, c.z)) - bed(c.x, c.z), 1]))); inst.computeBoundingSphere(); inst.frustumCulled = false; group.add(inst); }
  // the lifeguard chair
  const chair = own(chairGeo()); chair.position.set(CHAIR.x, DRY, CHAIR.z); chair.rotation.y = CHAIR.turn;
  // signs around the rooms, on the walls
  const signMat = new T.MeshBasicMaterial({ map: signTex(), transparent: true, toneMapped: false }); const signs = [];
  for (const q of SIGNS) { const m = new T.Mesh(signUV(new T.PlaneGeometry(1.1, 1.1), q.n), signMat); m.position.set(q.x, q.y, q.z); m.rotation.y = Math.atan2(q.dx, q.dz); group.add(m); signs.push(m); }
  // floating rings and beach balls, bobbing at the surface
  const ringG = ringGeo(), ballG = ballGeo(), floats = []; const openWater = ROUNDS.filter(p => (kindAt(p.x, p.z) === WADE || kindAt(p.x, p.z) === SWIM) && !beyond(p.x, p.z));
  for (let i = 0; i < Math.min(18, openWater.length); i++) { const q = openWater[i], ball = i % 3 === 0, m = own(ball ? ballG : ringG); m.position.set(q.x + R(-.6, .6), FULL, q.z + R(-.6, .6)); m.userData = { x: m.position.x, z: m.position.z, ph: R(0, TAU), ball }; floats.push(m); }
  // the plugs
  const plugs = PLUGS.map((q, i) => { const whole = own(plugGeo(false)), gone = own(plugGeo(true)); const y = bed(q.x, q.z); whole.position.set(q.x, y, q.z); gone.position.set(q.x, y, q.z); gone.visible = false; const halo = new T.Sprite(new T.SpriteMaterial({ map: dreamland.shine, color: 0x2bd0e0, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); halo.position.set(q.x, y + .25, q.z); halo.scale.setScalar(1.1); group.add(halo); return { ...q, y, whole, gone, halo, i }; });
  // the water surface and the light shafts
  const sea = surface(scene, U); group.add(new T.Object3D()); const beams = shafts(group); group.userData.sea = sea;

  // ---- the lifeguard
  const los = (a, b) => !between(WALLS, a, b, 0);
  const H = await buildHunter(scene, { U: sector.U, group, boxes: WALLS, planks: [[[0, 0, 0], [0, 0, 0], 1]], lamps3: sector.lamps3 }, { kind: 'guard', map: POOL_MAP, dress: dressGuard }); H.main.M.size = GUARD; H.main.M.root.parent.remove(H.main.M.root, H.main.group); scene.add(H.main.M.root, H.main.group);
  // the yellow duck ring that floats around him at the water
  const duck = new T.Mesh(new T.TorusGeometry(.62, .26, 12, 24).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xf2c81a })); const head = new T.Mesh(new T.SphereGeometry(.28, 16, 12), new T.MeshBasicMaterial({ color: 0xf2c81a })); const beak = new T.Mesh(new T.ConeGeometry(.1, .3, 10).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xe8821a })); const duckG = new T.Group(); duckG.add(duck, head, beak); head.position.set(.0, .18, .55); beak.position.set(0, .14, .85); group.add(duckG); // with the rest of the pool, so it is never seen anywhere else
  group.add(chair);

  return { group, U, M, H, chair, plugs, floats, sea, beams, duckG, signs, coarse, calm, own: [H.main.M.root, H.main.group, H.veil] };
}

export function createPool({ B, sector, sound, wallet, calm, go, him, loud, speaking, dream }) {
  const S = { in: false, here: false, rev: 0, gen: 0, pulled: 0, goal: '', held: false, grace: 0, empty: 0, won: false, paid: '', level: FULL, drain: 0, thrown: false }, { U, H } = B, ALL = (1 << PLUGS.length) - 1, MOST = 1e6, count = n => { let c = 0; for (let i = 0; i < PLUGS.length; i++) c += n >> i & 1; return c; }, tell = text => sector.tell(text, true);
  const who = [], ghosts = [], mates = [], others2 = new Map(), self = { id: '', pos: v(), vr: false, safe: false, lamp: false, voice: 0 }, tmp = v(), spot = v(1e9), spotMe = v(); let t = 0, fresh = 0, lastSplash = 0;
  const los = (a, b) => !between(WALLS, a, b, 0), hunter = createHunter({ H, U: H.U ?? {}, sound, calm, los, tell }), pulse = (k, ms = 40) => { for (const h of hands2) try { h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms)?.catch?.(() => {}); } catch { /* no rumble */ } }; let hands2 = []; hunter.S.thump = pulse;
  const goals = () => S.won ? 'The pool is draining. You did it!' : sector.skins.S.on ? 'You are the lifeguard. Keep them out of the deep end!' : `Pull the plug in each deep basin: ${count(S.pulled)} of ${PLUGS.length}`;

  function set(bits) { const was = S.pulled; if (!bits) for (const p of B.plugs) p.k = 0; S.rev = S.rev % MOST + 1; S.pulled = bits; news(was); }
  function news(was) { if (S.pulled === was) return; S.won = S.pulled === ALL; PLUGS.forEach((q, i) => { if (S.pulled >> i & 1 && !(was >> i & 1) && S.in) sound.play('splash', { at: [q.x, 0, q.z], vol: .7, rate: .8, to: 'sector', ref: 8 }); }); if (!S.in) return; if (S.won && was !== ALL) { sound.play('jingle', { vol: .6 }); prize(); } else if (count(S.pulled) > count(was)) tell(`A plug comes loose. The water stirs. ${count(S.pulled)} of ${PLUGS.length}`); }
  function prize() { const d = new Date().toDateString(); let had = false; try { had = localStorage.getItem('monkey-pool') === d; if (!had) localStorage.setItem('monkey-pool', d); } catch { had = S.paid === d; } if (had || S.paid === d) { tell('The pool is draining. You did it!'); return; } S.paid = d; wallet.add(500); sound.play('coin', { vol: .7 }); tell('The pool is draining. +500 coins'); }

  function update(dt, { P, eye, hands: grips, vr, others, ear }) {
    S.vr = vr; const was = S.here; S.here = S.in = inPool(P.pos.x, P.pos.z); hands2 = vr ? grips : []; const beast = !!sector.skins.S.on;
    S.grace = Math.max(0, S.grace - dt); bring(P.pos.x, P.pos.z); mates.length = who.length = ghosts.length = 0;
    for (const [id, o] of others) if (o.monkey && !o.hidden) { const p = o.monkey.root.position; if (!inPool(p.x, p.z) || o.stoker) continue; mates.push(id); let q = others2.get(id); if (!q) others2.set(id, q = { id, pos: v() }); q.pos.copy(p); q.vr = !!o.monkey.arms[0].curls; q.safe = dry(p.x, p.z); q.lamp = false; const n = o.last?.vl; q.voice = Number.isFinite(n) ? clamp(n / 100, 0, 1) : 0; who.push(q); }
    if (was && !S.in) setWater(-.35); // the river outside gets its own water back
    if (S.in && !was) { fresh = 1.2; if (!mates.length) { S.gen = S.gen % MOST + 1; if (S.pulled) set(0); S.level = FULL; S.drain = 0; S.won = false; } } fresh -= dt;
    spotMe.copy(ear); if (S.in && !beast) { self.id = hunter.S.me; self.pos.copy(P.pos); self.vr = vr; self.voice = loud(); self.safe = him() || S.grace > 0 || dry(P.pos.x, P.pos.z); who.unshift(self); }
    for (const g of sector.beasts) if (inPool(g.pos.x, g.pos.z)) ghosts.push(g); sector.S.wild ||= S.in; if (S.in) sector.S.foe = hunter;
    if (S.in && speaking() && !S.warned && !beast) { S.warned = true; tell('Your microphone is on. The lifeguard can hear you!'); }
    // the lifeguard leaves once the pool is draining
    H.main.gone = S.won; POOL_MAP.mild = () => S.won ? 1 : 0;
    if (S.in || mates.length) { shape(dt); hunter.update(dt, { inside: S.in, visible: S.in && !S.won, who, ear, vr, me: S.in && !beast ? self : null, players: ghosts }); } if (S.in) sound.S.fear = beast || S.won ? 0 : hunter.S.fear;
    if (hunter.S.out && !S.thrown) { S.thrown = true; if (S.in) { tell('The lifeguard carries you back to the shallow end'); const a = R(0, TAU), rr = R(0, 4); go(v(START.x + Math.cos(a) * rr, DRY, START.z + Math.sin(a) * rr), Math.PI); P.vel.set(0, 0, 0); S.grace = 4; } }
    if (!hunter.S.caught && S.thrown) S.thrown = false;
    S.held = hunter.S.caught > 0 && !hunter.S.out; if (S.held) sector.S.held = true;
    if (S.pulled && !S.in && !mates.length) { S.empty += dt; if (S.empty > 12) { set(0); S.level = FULL; S.drain = 0; S.won = false; S.empty = 0; } } else S.empty = 0;

    // ---- pulling a plug: dive to the basin floor and hold still near it (or grip it in VR)
    let doing = -1; if (S.in && !beast && !S.held && !S.won) PLUGS.forEach((q, i) => { if (S.pulled >> i & 1) return; const pl = B.plugs[i]; const near = Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 1.5 && P.pos.y < pl.y + 1.0 || vr && grips.some(h => h.live && h.pos.distanceTo(pl.whole.position) < .6); if (near) { doing = i; if (!pl.k) { tell('A plug! Stay down and pull it'); sound.play('creak', { at: [q.x, pl.y, q.z], vol: .4, to: 'sector', ref: 4 }); } pl.k = (pl.k || 0) + dt / 2.6; if (Math.floor((pl.k - dt / 2.6) * 4) !== Math.floor(pl.k * 4)) pulse(.4, 60); if (pl.k >= 1) set(S.pulled | 1 << i); } else pl.k = Math.max(0, (pl.k || 0) - dt * .5); }); S.turning = doing;

    const goal = S.in ? goals() : ''; if (goal !== S.goal) { const first = !S.goal; S.goal = goal; if (goal && first) tell(goal); else sector.say(); }
    music(P, ear, vr, dt); B.group.visible = B.sea.visible = S.in;
    if (!S.in) return;

    // the lifeguard cannot climb onto the dry tiles; a beast player standing dry is nudged back toward the water edge handled by hunter.safe
    if (!calm) t += dt; near(P.pos); U.uT.value = t;
    // the water drains after you win, then is still
    if (S.won) S.drain = Math.min(1, S.drain + dt / 7); else S.drain = Math.max(0, S.drain - dt / 5); S.level = lerp(FULL, EMPTY, S.drain); U.uLevel.value = S.level; setWater(S.level);
    // the floats bob at the surface
    for (const m of B.floats) { const d = m.userData; m.position.set(d.x, Math.max(height(d.x, d.z) + (d.ball ? .3 : .17), S.level + .02 + (calm ? 0 : Math.sin(t * 1.1 + d.ph) * .04)), d.z); /* and lie on the tiles once it is gone */ m.rotation.y = t * .1 + d.ph; if (d.ball) m.rotation.x = Math.sin(t * .7 + d.ph) * .1; }
    // the plugs glow until pulled
    B.plugs.forEach((pl, i) => { const out = S.pulled >> i & 1; pl.whole.visible = !out; pl.gone.visible = out; pl.halo.visible = !out && !S.won; pl.halo.material.opacity = .5 + .4 * Math.sin(t * 3 + i); });
    // the duck ring follows the lifeguard at the water
    const gp = hunter.pos; B.duckG.visible = !S.won && hunter.S.present; { const x = gp.x + Math.sin(t * .6) * 1.2, z = gp.z + Math.cos(t * .6) * 1.2; if (!beyond(x, z)) B.duckG.position.set(x, S.level + .02, z); } /* it stops at a wall */ B.duckG.rotation.y = t * .6;
    // skylight shafts twinkle gently
    B.beams.material.opacity = .04 + .015 * Math.sin(t * .5);
    // under water everything goes a deep blue-green. Our own shaders have their own fog, so water.js cannot do it for us
    const under = eye.y < S.level && !dry(eye.x, eye.z); U.uUnder.value = under ? 1 : 0; U.uFog.value.setHex(under ? 0x1b7f8e : 0xbfeef0); U.uNear.value = under ? 0 : 10; U.uFar.value = under ? 20 : 46;
  }

  // ---- the lifeguard's body walks with the hunter; nothing to morph, he is always himself
  function shape(dt) { const M = H.main.M; M.size = GUARD; H.main.flesh = true; }

  function near(p) { if (Math.hypot(p.x - spot.x, p.z - spot.z) < 3) return; spot.copy(p); }

  function music(P, ear, vr, dt) {
    const d = Math.hypot(ear.x - CHAIR.x, ear.z - CHAIR.z); dream.S.town = { vol: .5, cut: lerp(500, 3500, clamp(1 - d / 60, 0, 1)), pan: 0, wind: .02 };
    if (!S.in) return;
  }

  function light({ soft: s, sun, fill, scene }) { s.color.setHex(0xcfeef2); s.groundColor.setHex(0x3f8c92); s.intensity = 2.0; sun.intensity = 1.1; fill.intensity = .8; const f = scene.fog; f.color.copy(U.uFog.value); f.near = U.uNear.value; f.far = U.uFar.value; }
  const share = () => ({ pp: [S.rev, S.pulled], ...hunter.share() });
  function hear(peers, me) { hunter.hear(peers, me); for (const [id, p] of peers) { const q = p.pp; if (Array.isArray(q) && q.length === 2 && q.every(Number.isInteger) && q[0] >= 0 && q[0] <= MOST && q[1] >= 0 && q[1] <= ALL && (q[0] > S.rev || q[0] === S.rev && (q[1] | S.pulled) !== S.pulled)) { const was = S.pulled; S.pulled = q[0] > S.rev ? q[1] : S.pulled | q[1]; S.rev = q[0]; news(was); } } }
  return { S, B, hunter, update, light, share, hear, set, join() { S.rev = 0; S.pulled = 0; S.won = false; S.gen = 0; }, leave() { hunter.leave(); if (!S.in) setWater(-.35); }, thin() {} };
}
