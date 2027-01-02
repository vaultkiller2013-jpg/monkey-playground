// Draws the place: lit surfaces, reflections, water, glass, sky, grass, trees, city, bubbles.
import * as T from './lib/three.min.js';
import { common, out, LIGHT_RANGE, SUN } from './glsl.js';
import { height, EDGE, CUTS, pathZ, GLOBE } from './terrain.js';
import { poster, sign, kiosk, clock } from './art.js';
const REPEAT = { terrazzo: 2.4, cream: 1.6, aqua: 1.6, plaster: 3, panel: 4, stone: 2.4, white: 3, chrome: 3, glow: 3, grass: 2.6, wood: 2 };
const rand = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const srgb = h => { const c = new T.Color(h); return new T.Vector3(c.r, c.g, c.b); };

export async function loadWorld(renderer, scene, progress) {
  const A = new URL('./assets/', import.meta.url).href, files = ['light', 'sky', ...['aqua', 'cream', 'terrazzo', 'plaster', 'stone', 'panel', 'grass'].flatMap(n => [n, n + '_n']), 'ripple', 'caustic', 'leaf', 'frond'];
  const weight = { light: 2500, world: 3400 }; let total = weight.world + 120, done = 0; files.forEach(f => total += weight[f] ?? 90); const tick = w => progress((done += w) / total);
  const tex = {}; const L = new T.ImageBitmapLoader(); L.setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const [J, bin] = await Promise.all([fetch(A + 'world.json').then(r => r.json()).then(j => (tick(120), j)), fetch(A + 'world.bin').then(r => r.arrayBuffer()).then(b => (tick(weight.world), b)),
    ...files.map(async f => { const t = tex[f] = new T.Texture(await L.loadAsync(A + f + (f === 'light' ? '.jpg' : '.webp'))); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso;
      if (!/_n$|ripple|caustic|leaf|frond/.test(f)) t.colorSpace = T.SRGBColorSpace; if (f === 'light') { t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.anisotropy = 1; } if (f === 'sky') { t.flipY = false; t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
      t.needsUpdate = true; tick(weight[f] ?? 90); })]);
  const white = new T.DataTexture(new Uint8Array([232, 228, 220, 245]), 1, 1); white.colorSpace = T.SRGBColorSpace; white.needsUpdate = true;
  const chromeT = new T.DataTexture(new Uint8Array([150, 152, 156, 255]), 1, 1); chromeT.colorSpace = T.SRGBColorSpace; chromeT.needsUpdate = true;
  const flat = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flat.needsUpdate = true;
  const U = { tSky: { value: tex.sky }, uTime: { value: 0 }, uGlow: { value: 1 }, uHaze: { value: new T.Vector3(.10, .075, .045) }, uHazeK: { value: .012 }, uEnvOn: { value: 1 }, tLight: { value: tex.light }, tCaustic: { value: tex.caustic }, tRipple: { value: tex.ripple }, uRings: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, -99)) } };

  /* zones and their reflections */
  const zones = J.zones.map(z => ({ ...z, lo: new T.Vector3(z.b[0], z.b[2], z.b[4]), hi: new T.Vector3(z.b[1], z.b[3], z.b[5]), at: new T.Vector3(...z.p), water: z.n === 'hall' ? -.25 : /^p/.test(z.n) ? -.2 : -99 }));
  zones.push({ n: 'out', lo: new T.Vector3(-1e4, -1e4, -1e4), hi: new T.Vector3(1e4, 1e4, 1e4), at: new T.Vector3(-22, 4, 3), s: 256, water: -99 });
  for (const z of zones) { z.rt = new T.WebGLCubeRenderTarget(z.s, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); z.env = { value: z.rt.texture }; z.lod = Math.log2(z.s); }
  const OUT = zones.length - 1, zoneAt = p => { for (let i = 0; i < OUT; i++) { const z = zones[i]; if (p.x >= z.lo.x - .3 && p.x <= z.hi.x + .3 && p.y >= z.lo.y - .4 && p.y <= z.hi.y + .5 && p.z >= z.lo.z - .3 && p.z <= z.hi.z + .3) return i; } return OUT; };

  /* lit surfaces */
  const V = new Float32Array(bin, 0, J.verts * 14), I = new Uint32Array(bin, J.verts * 56, J.inds);
  const surface = (mat, z) => new T.ShaderMaterial({ uniforms: { ...U, tMap: { value: mat === 'white' ? white : mat === 'chrome' ? chromeT : mat === 'glow' ? white : tex[mat] }, tNrm: { value: tex[mat + '_n'] ?? flat }, uRep: { value: 1 / REPEAT[mat] }, tEnv: z.env, uLo: { value: z.lo }, uHi: { value: z.hi }, uAt: { value: z.at }, uLod: { value: z.lod }, uWater: { value: z.water }, uLift: { value: z.n.startsWith('cor') ? 2.2 : z.n === 'out' ? 0 : .25 } },
    defines: { NK: mat === 'plaster' ? '.3' : '.8', ...(mat === 'grass' ? { GRASS: 1 } : {}), ...(mat === 'glow' ? { GLOW: 1 } : {}), ...(mat === 'chrome' ? { CHROME: 1 } : {}), ...(z.n === 'out' ? { OUTSIDE: 1 } : {}), ...(mat === 'plaster' || mat === 'grass' ? { MATTE: 1 } : {}), ...(z.water > -50 ? { WET: 1 } : {}) },
    vertexShader: common + /* glsl */`attribute vec3 tangent3; attribute vec2 uv1; varying vec3 vP,vN,vT; varying vec2 vUv,vL; void main(){ vP=position; vN=normal; vT=tangent3; vUv=uv; vL=uv1; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: common + /* glsl */`uniform sampler2D tMap,tNrm,tLight,tCaustic; uniform samplerCube tEnv; uniform vec3 uLo,uHi,uAt; uniform float uRep,uLod,uWater,uEnvOn,uLift; varying vec3 vP,vN,vT; varying vec2 vUv,vL;
    void main(){ vec3 E=vP-cameraPosition; float l=length(E); E/=l; vec3 N=normalize(vN),B=normalize(cross(N,vT)),Tn=cross(B,N); vec2 uv=vUv*uRep;
      vec4 tx=texture2D(tMap,uv); vec3 a=tx.rgb; vec3 L=texture2D(tLight,vL).rgb*${LIGHT_RANGE.toFixed(1)}; L*=1.+uLift/(1.+dot(L,vec3(1.)));
      #ifdef GLOW
        gl_FragColor=vec4(vec3(5.2,4.3,3.2),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return;
      #endif
      vec3 nt=texture2D(tNrm,uv).xyz*2.-1.;
      #ifdef GRASS
        float far=smoothstep(6.,60.,l); vec3 b2=texture2D(tMap,vUv*.061).rgb; a=mix(a,texture2D(tMap,vUv*.11).rgb,.35+.5*far); a=mix(a,vec3(.145,.27,.04),.3+.45*far)*(.8+b2.g*2.4);
        float pz=3.2*sin(vP.x*.055)*smoothstep(-4.,-20.,vP.x); float w=abs(vP.z-pz)+(b2.g-.1)*1.6; float path=smoothstep(1.55,1.25,w)*smoothstep(1.,-.6,vP.x)*smoothstep(-54.5,-53.,vP.x);
        vec2 st=vec2(vP.x*.9,(vP.z-pz)*.72+.5); st.x+=step(1.,mod(st.y+8.,2.))*.5; vec2 q=abs(fract(st)-.5); float gap=smoothstep(.5,.455,max(q.x,q.y)); a=mix(a,vec3(.62,.54,.43)*(.72+.28*gap)*(.9+b2.g),path*(.4+.6*gap)); nt=mix(nt,vec3(0,0,1),path);
      #endif
      vec3 n=normalize(Tn*nt.x+B*nt.y*-1.+N*max(nt.z,.2)); float gloss=tx.a; float lum=dot(L,vec3(.33));
      #ifdef OUTSIDE
        L*=mix(1.,max(dot(n,SUN),0.)/max(dot(N,SUN),.15),clamp(lum*.25,0.,.6));
      #else
        L*=1.+dot(n-N,vec3(-.6,.7,.35))*NK; L*=vec3(1.05,.985,.93);
      #endif
      vec3 c=a*L; float nv=clamp(dot(n,-E),0.,1.);
      #ifdef WET
        float deep=uWater-vP.y; if(deep>0.){ float k=.5+.5*sin(uTime*.13); vec2 cu=vP.xz*.34+vP.y*.2; float ca=min(texture2D(tCaustic,cu+vec2(uTime*.021,uTime*.013)).r,texture2D(tCaustic,cu*1.13-vec2(uTime*.017,-uTime*.011)).r); c*=.85+ca*2.2*smoothstep(0.,.3,deep)*(.35+.65*abs(N.y)); c*=exp(-deep*vec3(1.05,.16,.12)); c+=vec3(.01,.065,.07)*(1.-exp(-deep*1.1))*(.3+lum); gloss=0.; }
        else { vec2 cu=(vP.xz+vP.yy*.6)*.16; float ca=min(texture2D(tCaustic,cu+vec2(uTime*.016,uTime*.01)).r,texture2D(tCaustic,cu*1.2-vec2(uTime*.013,uTime*.009)).r); c+=a*ca*vec3(.50,.47,.38)*.55*exp(deep*.33)*(N.y>.5?0.:1.); }
      #endif
      #ifndef MATTE
        if(uEnvOn>.5){ vec3 r=reflect(E,normalize(mix(N,n,.55)));
          #ifndef OUTSIDE
            r=boxed(vP,r,uLo,uHi,uAt);
          #endif
          float ro=1.-gloss; vec3 s=textureLod(tEnv,r,ro*ro*uLod*.9+clamp(ro*9.,0.,2.4)).rgb;
          #ifdef CHROME
            c=s*vec3(.80,.80,.82)+c*.1;
          #else
            float F=(.04+.62*pow(1.-nv,4.6))*gloss*gloss; c=c*(1.-F)+min(s,vec3(5.))*F;
          #endif
        }
      #endif
      c=glowRim(c,nv,vec3(1.,.86,.66)); c=air(c,E,l); gl_FragColor=vec4(c,1.); ${out} }` });
  const solid = new T.Group(); scene.add(solid);
  for (const g of J.groups) { const geo = new T.BufferGeometry(), b = new T.InterleavedBuffer(V.subarray(g.v * 14, (g.v + g.nv) * 14), 14); const at = (n, s, o) => geo.setAttribute(n, new T.InterleavedBufferAttribute(b, s, o)); at('position', 3, 0); at('normal', 3, 3); at('tangent3', 3, 6); at('uv', 2, 10); at('uv1', 2, 12);
    geo.setIndex(new T.BufferAttribute(g.nv < 65536 ? Uint16Array.from(I.subarray(g.i, g.i + g.ni)) : I.slice(g.i, g.i + g.ni), 1)); const m = new T.Mesh(geo, surface(g.mat, zones[g.zone])); m.matrixAutoUpdate = false; m.userData = { zone: g.zone, mat: g.mat }; solid.add(m); }

  /* sky, with the sun */
  const sky = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthFunc: T.LessEqualDepth, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }',
    fragmentShader: common + `varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyMap(d); c=mix(airColor(d),c,smoothstep(-.005,.05,d.y)); float s=max(dot(d,SUN),0.); c+=vec3(1.3,1.,.66)*(smoothstep(.99965,.9999,s)*9.+pow(s,900.)*1.6+pow(s,70.)*.28*uGlow+pow(s,9.)*.10*uGlow); gl_FragColor=vec4(c,1.); ${out} }` })); sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);

  /* everything that is not baked: leaves, hands, props. Light comes from the blurred reflections, plus the sun. */
  const soft = (o = {}) => new T.ShaderMaterial({ side: o.side ?? T.FrontSide, transparent: !!o.transparent, alphaToCoverage: !!o.cut, uniforms: { ...U, tEnv: o.env ?? zones[o.zone ?? OUT].env, uSun: { value: o.sun ?? 1 }, tMap: { value: o.map ?? white }, uCol: { value: o.col ?? new T.Vector3(1, 1, 1) }, uLod: { value: 8 }, uThru: { value: o.thru ?? 0 }, uShine: { value: o.shine ?? 0 } }, defines: { ...(o.cut ? { CUT: 1 } : {}), ...(o.wind ? { WIND: o.wind } : {}), ...(o.vcol ? { VCOL: 1 } : {}) },
    vertexShader: common + `varying vec3 vP,vN; varying vec2 vUv; varying vec3 vC;
      #ifdef VCOL
      attribute vec3 color;
      #endif
      void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vC=vec3(1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC=instanceColor;
      #endif
      #ifdef VCOL
        vC=color;
      #endif
      p=modelMatrix*p;
      #ifdef WIND
        p.xyz+=vec3(sin(uTime*1.1+p.x*.7+p.y),.3*sin(uTime*1.7+p.z),cos(uTime*.9+p.z*.6+p.y))*float(WIND)*.05;
      #endif
      vP=p.xyz; vN=mat3(modelMatrix)*n; vUv=uv; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: common + `uniform sampler2D tMap; uniform samplerCube tEnv; uniform vec3 uCol; uniform float uSun,uThru,uShine; varying vec3 vP,vN,vC; varying vec2 vUv;
      void main(){ vec4 t=texture2D(tMap,vUv);
      #ifdef CUT
        t.a=t.b; t.rgb=pow(vec3(t.rg,t.g*.42),vec3(2.2)); t.a=clamp((t.a-.45)/max(fwidth(t.a),.001)+.5,0.,1.); if(t.a<.1)discard;
      #else
        t.a=1.;
      #endif
      vec3 E=vP-cameraPosition; float l=length(E); E/=l; vec3 N=normalize(vN); if(!gl_FrontFacing&&uThru<.01)N=-N; vec3 a=t.rgb*uCol*vC; float d=dot(N,SUN);
      vec3 amb=textureLod(tEnv,N,6.).rgb*.8+textureLod(tEnv,vec3(0.,1.,0.),7.).rgb*.25; vec3 sun=vec3(5.2,3.75,2.25)*uSun; vec3 c=a*(amb+sun*(max(d,0.)*(1.-uThru*.5)+uThru*.42*pow(max(dot(E,SUN),0.),3.)+uThru*.12)); float nv=clamp(abs(dot(N,-E)),0.,1.);
      if(uShine>0.){ vec3 r=reflect(E,N); float F=(.045+.8*pow(1.-nv,4.))*uShine; c=mix(c,textureLod(tEnv,r,1.5).rgb,F); }
      c=glowRim(c,nv,vec3(1.,.88,.68)); c=air(c,E,l); gl_FragColor=vec4(c,t.a); ${out} }` });

  /* trees */
  const R = rand(11), q = new T.Quaternion(), m4 = new T.Matrix4(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  { const pos = [], nor = [], uv = [], ix = [], lp = [], ln = [], lu = [], li = [];
    const lightAt = [];
    for (const t of J.trees) { for (const g of t.segs) { const a = v1.set(g[0], g[1], g[2]), d = v2.set(g[3], g[4], g[5]).sub(a), len = d.length(); q.setFromUnitVectors(UP, d.divideScalar(len)); const n = g[6] > .12 ? 9 : 5, b = pos.length / 3; for (let k = 0; k < 2; k++) for (let i = 0; i <= n; i++) { const A = i / n * 6.2832, r = g[6 + k] * (1 + .10 * Math.sin(A * 3 + g[0]) + (k === 0 && g[6] > .25 ? .45 : 0)); v3.set(Math.cos(A), 0, Math.sin(A)).applyQuaternion(q); pos.push(a.x + d.x * len * k + v3.x * r, a.y + d.y * len * k + v3.y * r, a.z + d.z * len * k + v3.z * r); nor.push(v3.x, v3.y, v3.z); uv.push(i / n * 1.5, k * len * .4); } for (let i = 0; i < n; i++) { const a = b + i, c = a + n + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); } }
      for (const c of t.leaf) for (let k = 0; k < 9; k++) { const s = c[3] * (.75 + R() * .45); q.set(R() - .5, R() - .5, R() - .5, R() - .5).normalize(); const o = v3.set(R() - .5, R() - .5, R() - .5).multiplyScalar(c[3] * 1.05); const b = lp.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = v1.set(x * s, y * s, 0).applyQuaternion(q).add(o); lp.push(c[0] + p.x, c[1] + p.y, c[2] + p.z); const N = v2.copy(p).divideScalar(c[3] * 1.5); N.y += .35; N.normalize(); ln.push(N.x, N.y, N.z); lu.push(x / 2 + .5, y / 2 + .5); } li.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
    const mk = (p, n, u, i, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(i); const o = new T.Mesh(g, m); scene.add(o); return o; };
    mk(pos, nor, uv, ix, soft({ map: tex.stone, col: srgb('#82705c'), sun: .6 })); mk(lp, ln, lu, li, soft({ map: tex.leaf, cut: 1, side: T.DoubleSide, thru: .75, wind: 1, sun: .62, col: new T.Vector3(1.15, 1.05, .8) })); }

  /* far hills, the tree line and the glass city */
  { const pos = [], ix = [], n = 120, rr = [0, .12, .3, .55, 1]; for (let j = 0; j < rr.length; j++) for (let i = 0; i <= n; i++) { const A = i / n * 6.2832, c = Math.cos(A), s = Math.sin(A); const hx = c > 0 ? 142 : 130, edge = Math.min(hx / Math.max(Math.abs(c), 1e-3), 112 / Math.max(Math.abs(s), 1e-3)) - 2, r = edge + rr[j] * 760, x = c * r, z = s * r; const h0 = height(x, z), far = 9 + 7 * Math.sin(A * 5 + 1) + 5 * Math.sin(A * 11) + 3 * Math.sin(A * 23 + j); pos.push(x, h0 + (far * [0, .5, .9, .7, -2][j] - (j > 2 ? 6 : 0)) * Math.min(1, j), z); }
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * .03, pos[i + 2] * .03); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); scene.add(new T.Mesh(g, soft({ map: tex.grass, col: new T.Vector3(1.5, 1.25, 1), sun: .9, side: T.DoubleSide })));
    const c = new T.BufferGeometry(), P = [], N = [], W = [], X = []; for (let k = 0; k < 3; k++) { const a = k * 1.047, b = P.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1.5], [-1, 1.5]]) { P.push(Math.cos(a) * x, y, Math.sin(a) * x); N.push(Math.cos(a) * x * .7, y - .3, Math.sin(a) * x * .7); W.push(x / 2 + .5, y / 1.5); } X.push(b, b + 1, b + 2, b, b + 2, b + 3); } c.setAttribute('position', new T.Float32BufferAttribute(P, 3)); c.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); c.setAttribute('uv', new T.Float32BufferAttribute(W, 2)); c.setIndex(X);
    const M = new T.InstancedMesh(c, soft({ map: tex.leaf, cut: 1, side: T.DoubleSide, thru: .5, sun: .7, col: new T.Vector3(.95, .95, .8) }), 420); const down = new T.Raycaster(); scene.updateMatrixWorld(true); const hill = scene.children.at(-1); let k = 0; for (let i = 0; i < 420; i++) { const A = R() * 6.2832, ed = Math.min((Math.cos(A) > 0 ? 142 : 130) / Math.max(Math.abs(Math.cos(A)), .001), 112 / Math.max(Math.abs(Math.sin(A)), .001)), r = ed + 25 + R() ** 1.5 * 330, x = Math.cos(A) * r, z = Math.sin(A) * r; down.set(v1.set(x, 300, z), v2.set(0, -1, 0)); const h = down.intersectObject(hill)[0]; if (!h) continue; const s = 5 + R() * 6; m4.compose(v1.set(x, h.point.y - s * .25, z), q.setFromAxisAngle(UP, R() * 6), v2.set(s * (1 + R() * .5), s * (.8 + R() * .5), s)); M.setMatrixAt(k++, m4); } M.count = k; M.frustumCulled = false; scene.add(M); }
  { const P = [], N = [], H = [], X = []; const put = (x, z, w, d, h, y0, rot) => { const c = Math.cos(rot), s = Math.sin(rot); for (const [nx, nz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const b = P.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const lx = nx * w + -nz * u * w, lz = nz * d + nx * u * d; P.push(x + lx * c - lz * s, y0 + v * h, z + lx * s + lz * c); N.push(nx * c - nz * s, 0, nx * s + nz * c); H.push((nx ? u * d : u * w), v * h); } X.push(b, b + 2, b + 1, b, b + 3, b + 2); } const b = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + u * w * c - v * d * s, y0 + h, z + u * w * s + v * d * c); N.push(0, 1, 0); H.push(0, 0); } X.push(b, b + 2, b + 1, b, b + 3, b + 2); };
    for (let i = 0; i < 64; i++) { const a = 3.55 + (R() + R() + R() - 1.5) * .62, r = 720 + R() * 330, near = 1 - Math.abs(a - 3.55) / .95, h = 40 + Math.max(0, near) * (60 + R() * 170), w = 9 + R() * 13; const x = Math.cos(a) * r, z = Math.sin(a) * r, t = R() * 3; put(x, z, w, w * (.7 + R() * .5), h, 0, t); if (R() < .6) put(x, z, w * .66, w * .6, h * .16, h, t); if (R() < .35) put(x, z, 1, 1, h * .3, h * 1.1, t); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(H, 2)); g.setIndex(X);
    const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, tEnv: zones[OUT].env }, vertexShader: 'varying vec3 vP,vN;varying vec2 vUv;void main(){vP=position;vN=normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: common + `varying vec3 vP,vN;varying vec2 vUv; void main(){ vec3 E=vP-cameraPosition; float l=length(E); E/=l; vec3 n=normalize(vN); if(dot(n,E)>0.)n=-n; vec2 f=fract(vUv/vec2(3.,4.)); float fw=.5; float win=mix(.72,step(.12,f.x)*step(.28,f.y),fw); vec3 r=reflect(E,n); r.y=abs(r.y)+.03; vec3 gl=skyMap(normalize(r))*vec3(.62,.78,.86); vec3 wall=vec3(.62,.58,.53)*(.45+2.2*max(dot(n,SUN),0.)); vec3 c=mix(wall,gl,win*.85); float k=1.-exp(-l*.00115); c=mix(c,airColor(E),clamp(k+.25*exp(-vP.y*.02),0.,1.)); gl_FragColor=vec4(c,1.); ${out} }` })); m.frustumCulled = false; scene.add(m); }

  /* grass that stays around you */
  const [tx, ty, tw, th] = J.terrain, gw = (EDGE.x1 - EDGE.x0) / 2 + 1, gh = (EDGE.z1 - EDGE.z0) / 2 + 1, hd = new Float32Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) hd[j * gw + i] = height(EDGE.x0 + i * 2, EDGE.z0 + j * 2);
  const hT = new T.DataTexture(hd, gw, gh, T.RedFormat, T.FloatType); hT.needsUpdate = true;
  const COUNT = 30000, SPAN = 34, grass = (() => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.72, .5, 0, .72, .5, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); const d = new Float32Array(COUNT * 4); for (let i = 0; i < COUNT; i++) d.set([R() * SPAN, R() * SPAN, R() * 6.283, R()], i * 4); g.setAttribute('seed', new T.InstancedBufferAttribute(d, 4)); g.instanceCount = COUNT;
    const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, tH: { value: hT }, uMe: { value: new T.Vector2() }, uPush: { value: [new T.Vector3(), new T.Vector3()] } },
      vertexShader: common + `attribute vec4 seed; uniform highp sampler2D tH; uniform sampler2D tLight; uniform vec2 uMe; uniform vec3 uPush[2]; varying vec3 vC,vP; varying float vY;
        float ht(vec2 p){ vec2 g=(p-vec2(${EDGE.x0}.,${EDGE.z0}.))*.5,i=floor(g),f=g-i; ivec2 k=ivec2(i); float a=texelFetch(tH,k,0).r,b=texelFetch(tH,k+ivec2(1,0),0).r,c=texelFetch(tH,k+ivec2(0,1),0).r,d=texelFetch(tH,k+ivec2(1,1),0).r; return f.x>f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-c)*f.x+(c-a)*f.y; }
        void main(){ float S=${SPAN}.; vec2 p=uMe+mod(seed.xy-uMe,S)-S*.5; float far=length(p-uMe); float h=mix(.10,.27,seed.w*seed.w); float pz=3.2*sin(p.x*.055)*smoothstep(-4.,-20.,p.x);
          if(p.x>-.7&&p.x<113.&&abs(p.y)<14.2&&(p.x<37.||p.x>84.||abs(p.y)<4.2))h=0.; if(p.x<.5&&p.x>-54.&&abs(p.y-pz)<1.35+seed.w*.35)h*=.12*step(.85,seed.z/6.283); if(length(p-vec2(${GLOBE.x}.,${GLOBE.z}.))<3.)h=0.; if(p.x<${EDGE.x0}.+3.||p.x>${EDGE.x1}.-3.||abs(p.y)>109.)h=0.;
          h*=smoothstep(S*.5,S*.34,far); float y=ht(p); float c=cos(seed.z),s=sin(seed.z); float w=(.0055+.004*seed.w)*(1.+far*.13); float t=position.y; vec2 wind=vec2(sin(uTime*1.3+p.x*.35+p.y*.2)+.5*sin(uTime*2.7+p.x),cos(uTime*1.1+p.y*.4))*.10; vec2 lean=(vec2(c,s)*(.25+.5*seed.w)+wind)*t*t*h; vec3 q=vec3(p.x-s*position.x*w*(1.-t*.3),y+t*h*(1.-.25*seed.w*t),p.y+c*position.x*w*(1.-t*.3)); q.xz+=lean;
          for(int i=0;i<2;i++){ vec3 d=q-uPush[i]; float k=max(0.,1.-length(d)/.26); q.xz+=normalize(d.xz+.001)*k*.14*t; q.y-=k*.12*t; }
          vec2 lu=vec2(${tx}.+.5+(p.x-(${EDGE.x0}.))/${EDGE.x1 - EDGE.x0}.*${tw - 1}.,${ty}.+.5+(p.y-(${EDGE.z0}.))/${EDGE.z1 - EDGE.z0}.*${th - 1}.)/2048.; vec3 L=textureLod(tLight,lu,0.).rgb*${LIGHT_RANGE.toFixed(1)};
          vec3 V=normalize(q-cameraPosition); float thru=pow(max(dot(V,SUN),0.),3.); vec3 tip=mix(vec3(.25,.42,.07),vec3(.52,.50,.14),seed.w*seed.w); vC=mix(vec3(.045,.085,.015),tip,t)*(L*(.75+.25*t)+L*thru*1.6*t); vP=q; vY=t; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); if(h<=0.)gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: common + `varying vec3 vC,vP; varying float vY; void main(){ vec3 E=vP-cameraPosition; float l=length(E); vec3 c=vC*(1.+.10*uGlow*vY); gl_FragColor=vec4(air(c,E/l,l),1.); ${out} }` })); m.frustumCulled = false; scene.add(m); return m; })();

  /* water */
  const waters = new T.Group(); scene.add(waters); const ripRand = `float ring(vec4 r,vec2 p,out vec2 dir){ vec2 d=p-r.xy; float l=length(d)+.001,a=uTime-r.w; dir=d/l; if(a<0.||a>3.)return 0.; float x=l-a*1.1; return sin(x*26.)*exp(-x*x*22.)*r.z*(1.-a/3.)/(1.+l*.9); }`;
  const water = (z, x0, x1, z0, z1) => { const g = new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, z.water, (z0 + z1) / 2);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...U, tEnv: z.env, uLo: { value: z.lo }, uHi: { value: z.hi }, uAt: { value: z.at } }, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: common + `uniform sampler2D tRipple; uniform samplerCube tEnv; uniform vec3 uLo,uHi,uAt; uniform vec4 uRings[8]; varying vec3 vP; ${ripRand}
      void main(){ vec3 E=vP-cameraPosition; float l=length(E); E/=l; vec2 p=vP.xz; vec2 n=(texture2D(tRipple,p*.16+vec2(uTime*.012,uTime*.009)).xy+texture2D(tRipple,p*.27-vec2(uTime*.014,uTime*.006)).xy-1.)*.13; for(int i=0;i<8;i++){ vec2 d; float k=ring(uRings[i],p,d); n+=d*k*.5; }
        vec3 N=normalize(vec3(n.x,1.,n.y)); if(cameraPosition.y<vP.y)N=-N; vec3 r=reflect(E,N); r.y=cameraPosition.y<vP.y?r.y:abs(r.y)+.01; float nv=max(dot(-E,N),0.); float F=.035+.9*pow(1.-nv,4.4); vec3 s=min(textureLod(tEnv,boxed(vP,r,uLo,uHi,uAt),0.6).rgb,vec3(7.)); s=s*F; s=air(s,E,l*.5)-air(vec3(0.),E,l*.5)*(1.-F); gl_FragColor=vec4(max(s,0.),1.); ${out} gl_FragColor.a=F*.96+.03; }` })); m.renderOrder = 10; waters.add(m); };
  water(zones[0], 9, 27, -7, 7); for (const z of zones) if (/^p\d/.test(z.n)) water(z, z.lo.x, z.hi.x, z.lo.z, z.hi.z);

  /* glass */
  { const P = [], N = [], X = []; for (const g of J.glass) { const b = P.length / 3; if (g.round) { const n = g.n, u = n[1] ? [1, 0, 0] : n[0] ? [0, 0, 1] : [1, 0, 0], v = n[1] ? [0, 0, 1] : [0, 1, 0]; P.push(...g.c); N.push(...n); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832; P.push(...g.c.map((c, k) => c + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * g.r)); N.push(...n); if (i) X.push(b, b + i, b + i + 1); } }
      else { const n = v1.set(...g.U).cross(v2.set(...g.V)), pts = []; if (g.arch) { const r = g.w / 2; pts.push([0, 0], [g.w, 0]); for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; pts.push([r + r * Math.cos(a), g.h - r + r * Math.sin(a)]); } } else pts.push([0, 0], [g.w, 0], [g.w, g.h], [0, g.h]); pts.forEach(([s, t], i) => { P.push(...g.O.map((c, k) => c + g.U[k] * s + g.V[k] * t)); N.push(n.x, n.y, n.z); if (i > 1) X.push(b, b + i - 1, b + i); }); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(X);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...U, tEnv: zones[OUT].env, tIn: zones[0].env }, vertexShader: 'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: common + `uniform samplerCube tEnv,tIn; varying vec3 vP,vN; void main(){ vec3 E=normalize(vP-cameraPosition),n=normalize(vN); if(dot(n,E)>0.)n=-n; float nv=dot(n,-E); vec3 r=reflect(E,n); bool inside=cameraPosition.x>-.25&&cameraPosition.x<36.5&&abs(cameraPosition.z)<13.; vec3 s=inside?textureLod(tIn,r,1.).rgb:textureLod(tEnv,r,0.).rgb; float F=.03+.75*pow(1.-nv,4.5); s=min(s,vec3(4.))*F*.8+vec3(.03,.028,.022)*uGlow*.6; gl_FragColor=vec4(s,1.); ${out} gl_FragColor.a=F*.55+.03; }` })); m.renderOrder = 12; m.frustumCulled = false; m.name = 'glass'; scene.add(m); waters.glass = m; }

  /* soft sunbeams through the windows */
  { const P = [], W = [], X = [], beam = (x0, y0, z0, x1, y1, z1, len) => { const b = P.length / 3; P.push(x0, y0, z0, x1, y1, z1, x1 - SUN[0] * len, y1 - SUN[1] * len, z1 - SUN[2] * len, x0 - SUN[0] * len, y0 - SUN[1] * len, z0 - SUN[2] * len); W.push(0, 0, 0, 1, 1, 1, 1, 0); X.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (let i = 0; i < 7; i++) beam(0, .2, -9 + i * 3, 0, 9.1, -9 + i * 3, 19);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(W, 2)); g.setIndex(X);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, uniforms: U, vertexShader: 'varying vec3 vP;varying vec2 vUv;void main(){vP=position;vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: common + `varying vec3 vP;varying vec2 vUv; void main(){ float l=distance(vP,cameraPosition); float a=pow(1.-vUv.x,1.4)*smoothstep(0.,.07,vUv.x)*smoothstep(0.,.18,vUv.y)*smoothstep(1.,.8,vUv.y); a*=.75+.25*sin(vUv.y*19.+sin(uTime*.1+vUv.y*7.)*2.); a*=smoothstep(.3,3.5,l); gl_FragColor=vec4(vec3(1.,.78,.5)*a*.055*uGlow*THIN,1.); ${out} }` })); m.renderOrder = 14; m.frustumCulled = false; scene.add(m); waters.beams = m; }

  /* palms and ferns */
  { const byZone = {}; for (const p of J.props) if (p.k === 'palm' || p.k === 'fern') (byZone[zoneAt(v1.set(p.x, p.y + .3, p.z))] ??= []).push(p);
    for (const [z, L] of Object.entries(byZone)) { const P = [], N = [], W = [], X = [], TP = [], TN = [], TW = [], TX = []; for (const p of L) { const fern = p.k === 'fern', tall = fern ? .05 : 1.25 * p.s, n = fern ? 13 : 15; let top = [p.x, p.y + tall, p.z]; if (!fern) { const b0 = TP.length / 3, lean = (R() - .5) * .35; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.2832, r = .085 * p.s * (1.25 - j * .07 + (j % 2) * .13), t = j / 8; TP.push(p.x + lean * t * t + Math.cos(a) * r, p.y + tall * t, p.z + Math.sin(a) * r); TN.push(Math.cos(a), 0, Math.sin(a)); TW.push(i / 8, t * 3); if (i < 8 && j < 8) { const q = b0 + j * 9 + i; TX.push(q, q + 9, q + 1, q + 1, q + 9, q + 10); } } top[0] += lean; }
          for (let k = 0; k < n; k++) { const a = k * 2.399 + R() * .3, lift = fern ? .5 + R() * .5 : 1.25 - k / n * 1.25, len = (fern ? .75 : 1.55) * p.s * (.8 + R() * .3), w = len * (fern ? .17 : .21), b = P.length / 3, dx = Math.cos(a), dz = Math.sin(a); for (let j = 0; j <= 7; j++) { const t = j / 7, d = len * t * (1 - .12 * t), y = len * (lift * t - (.55 + lift * .55) * t * t); for (const s of [-1, 0, 1]) { P.push(top[0] + dx * d - dz * s * w, top[1] + y - Math.abs(s) * w * .35, top[2] + dz * d + dx * s * w); const u = v1.set(-dx * (lift - 2 * t) * .4 - dz * s * .35, 1, -dz * (lift - 2 * t) * .4 + dx * s * .35).normalize(); N.push(u.x, u.y, u.z); W.push(t, s / 2 + .5); } if (j < 7) for (const q of [0, 1]) { const c = b + j * 3 + q; X.push(c, c + 3, c + 1, c + 1, c + 3, c + 4); } } } }
      const mk = (p, n, u, i, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(i); scene.add(new T.Mesh(g, m)); };
      const k = z === '0' ? .16 : .10; mk(P, N, W, X, soft({ map: tex.frond, cut: 1, side: T.DoubleSide, thru: .7, zone: +z, sun: k, wind: .35, col: new T.Vector3(1.1, 1.05, .85) })); if (TP.length) mk(TP, TN, TW, TX, soft({ map: tex.stone, zone: +z, sun: k * .6, col: srgb('#948066') })); } }

  /* signs, posters, the screen and the clock */
  const quad = (w, h, t, x, y, z, ry, o = {}) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ transparent: !!o.alpha, side: o.side ?? T.FrontSide, uniforms: { ...U, tMap: { value: t }, uK: { value: o.k ?? 1 } }, vertexShader: 'varying vec2 vUv;varying vec3 vP,vN;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: common + `uniform sampler2D tMap;uniform float uK;varying vec2 vUv;varying vec3 vP,vN;void main(){vec4 t=texture2D(tMap,vUv);vec3 E=vP-cameraPosition;float l=length(E);E/=l;float nv=abs(dot(normalize(vN),E));vec3 c=t.rgb*uK;c+=vec3(1.,.85,.62)*pow(1.-nv,4.)*.35;c=glowRim(c,nv,vec3(1.,.9,.7));gl_FragColor=vec4(air(c,E,l),t.a);${out}}` })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
  const live = {}; for (const p of J.props) { if (p.k === 'poster') { quad(2.1, 1.3, poster(p.i), p.x, p.y, p.z, 0, { k: 1.15 }); } if (p.k === 'kiosk') { live.kiosk = kiosk(); const m = quad(.92, .58, live.kiosk.tex, p.x, p.y + .42, p.z + .03, 0, { k: 1.5 }); m.rotation.order = 'YXZ'; m.rotation.x = -.18; m.rotation.y = -Math.PI / 2 + .35; live.kiosk.mesh = m; const b = new T.Mesh(new T.BoxGeometry(1, .66, .05), soft({ zone: 0, sun: .05, shine: 1 })); b.position.copy(m.position); b.rotation.copy(m.rotation); b.translateZ(-.032); scene.add(b); } }
  quad(7.2, .9, sign('wide', 'Halcyon Aquatic Centre'), 35.9, 7.6, 0, -Math.PI / 2, { alpha: 1, k: .55 }); live.clock = clock(); quad(1.5, 1.5, live.clock.tex, 35.88, 5.75 + .2, -5, -Math.PI / 2, { alpha: 1 });
  quad(3, .5, sign('way', 'Pools', '↑'), 35.87, 3.84 - .0, -4, -Math.PI / 2, { k: 1 }).visible = false;
  ['Pools', 'Yesterday', 'Pools', 'Still Pools', 'Yesterday', 'Almost', 'You are here'].forEach((t, i) => { const x = 36.5 + (i + 1) * 6 - .32; quad(2.5, .42, sign('way', t, i === 6 ? '●' : '↑'), x, 3.28, 0, -Math.PI / 2, { k: 1.25 }); quad(2.5, .42, sign('way', i % 2 ? 'Way out' : 'Meadow', '↑'), x + .64, 3.28, 0, Math.PI / 2, { k: 1.25 }); });
  quad(2.6, .44, sign('way', 'Concourse', '↑'), 35.9, 3.98 - .2 + .02, 0, -Math.PI / 2, { k: 1.1 }).position.y = 3.86;

  /* glass things: the globe in the meadow, drifting bubbles */
  const bubbleMat = (o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...U, tEnv: o.env ?? zones[OUT].env, uLit: { value: o.lit ?? 0 }, uThin: { value: o.thin ?? 1 }, uTint: { value: o.tint ?? new T.Vector3(.5, .85, 1) } },
    vertexShader: common + `varying vec3 vP,vN;varying float vI; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vI=0.;
      #ifdef USE_INSTANCING
        p.xyz*=1.+.035*sin(uTime*2.+position.y*3.+float(gl_InstanceID)*2.); p=instanceMatrix*p; n=mat3(instanceMatrix)*n; vI=float(gl_InstanceID);
      #endif
      p=modelMatrix*p; vP=p.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: common + `uniform samplerCube tEnv; uniform float uLit,uThin; uniform vec3 uTint; varying vec3 vP,vN; varying float vI; void main(){ vec3 E=vP-cameraPosition; float l=length(E); E/=l; vec3 N=normalize(vN); float nv=clamp(dot(N,-E),0.,1.),f=pow(1.-nv,2.6); vec3 film=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+nv*1.6+N.y*.45+uTime*.05+vI*.17)); vec3 s=textureLod(tEnv,reflect(E,N),0.).rgb,b=textureLod(tEnv,reflect(E,-N*vec3(.8,1.,.8)),1.5).rgb; vec3 c=s*(.05+.8*f)+b*.06+mix(uTint,film,.55*uThin)*f*.55; float hi=pow(max(dot(reflect(E,N),SUN),0.),260.); c+=vec3(1.3,1.1,.85)*hi*3.; c+=uTint*uLit*(.35+.9*nv*nv)+uGlow*uTint*f*.12; c*=.55+.45*uThin; float a=f*.35*(2.-uThin)+.02+uLit*.25; gl_FragColor=vec4(c,1.); ${out} gl_FragColor.a=a; }` });
  const gp = J.props.find(p => p.k === 'globe'), globe = new T.Mesh(new T.SphereGeometry(gp.r, 64, 40), bubbleMat({ thin: .45, tint: new T.Vector3(.35, .8, .95) })); globe.position.set(gp.x, gp.y, gp.z); globe.renderOrder = 15; scene.add(globe);
  const NB = 54, bubbles = new T.InstancedMesh(new T.SphereGeometry(1, 28, 18), bubbleMat(), NB); bubbles.frustumCulled = false; bubbles.renderOrder = 16; scene.add(bubbles);
  const bub = Array.from({ length: NB }, (_, i) => { const inn = i > 33; return { x: inn ? 3 + R() * 30 : -95 + R() * 92, z: inn ? -11 + R() * 22 : -42 + R() * 84, y: R() * 9, r: inn ? .05 + R() * .13 : .08 + R() ** 2 * .55, s: .10 + R() * .2, p: R() * 6.28, top: inn ? 9.6 : 16, inn, pop: 0 }; });

  /* halos: the glow around lamps, windows and bubbles to find */
  const halo = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 vUv;varying vec3 vC;void main(){vUv=position.xy*2.;vC=instanceColor;vec4 c=viewMatrix*vec4(instanceMatrix[3].xyz,1.);float s=length(instanceMatrix[0].xyz);c.xy+=position.xy*s;c.z+=s*.12;gl_Position=projectionMatrix*c;}', fragmentShader: common + `varying vec2 vUv;varying vec3 vC;void main(){float r=length(vUv);float a=pow(max(0.,1.-r),2.4);gl_FragColor=vec4(vC*a*uGlow*mix(1.,THIN,.6),1.);${out}}` });
  const halos = new T.InstancedMesh(new T.PlaneGeometry(1, 1), halo, 24); halos.frustumCulled = false; halos.renderOrder = 18; halos.count = 0; halos.setColorAt(0, new T.Color()); scene.add(halos);
  const addHalo = (x, y, z, s, c) => { const i = halos.count++; halos.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(x, y, z)); halos.setColorAt(i, c); halos.instanceMatrix.needsUpdate = halos.instanceColor.needsUpdate = true; return i; };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!['11', '02', '20'].includes(`${i}${j}`)) addHalo(89.5 + i * 9, 4.3, -9 + j * 9, 6.4, new T.Color(.17, .13, .08));

  /* take the reflection pictures, once */
  const blank = new T.WebGLCubeRenderTarget(2, { type: T.HalfFloatType }); const capture = (more = []) => { const c0 = renderer.getClearColor(new T.Color()).clone(); renderer.setClearColor(new T.Color(.5, .46, .38), 1); blank.clear(renderer, true, true, true); renderer.setClearColor(c0, 1); zones.forEach(z => { z.env.value = blank.texture; }); const hide = [...more, waters, waters.glass, waters.beams, bubbles, halos, globe, grass]; hide.forEach(o => { o.visible = false; }); U.uEnvOn.value = 0; const g = U.uGlow.value, hz = U.uHazeK.value; U.uGlow.value = 0; U.uHazeK.value = 0; const tm = renderer.toneMapping; for (const z of [zones[OUT], ...zones.slice(0, OUT)]) { z.env.value = blank.texture; const c = new T.CubeCamera(.1, 2500, z.rt); c.position.copy(z.at); scene.add(c); c.updateMatrixWorld(true); c.update(renderer, scene); scene.remove(c); z.env.value = z.rt.texture; } renderer.toneMapping = tm; U.uEnvOn.value = 1; U.uGlow.value = g; U.uHazeK.value = hz; hide.forEach(o => { o.visible = true; }); };

  let ringAt = 0;
  return { J, U, zones, OUT, zoneAt, soft, bubbleMat, globe, grass, bubbles, bub, halos, addHalo, live, tex, waters, solid, capture, quad,
    ring(x, z, k) { U.uRings.value[ringAt++ % 8].set(x, z, k, U.uTime.value); },
    update(t, dt, me, hands, onPop) { U.uTime.value = t; grass.material.uniforms.uMe.value.set(me.x, me.z); hands.forEach((h, i) => grass.material.uniforms.uPush.value[i].set(...h)); const inside = me.x > 42 && me.y < 8; grass.visible = !inside; grass.geometry.instanceCount = me.x > 3 && me.y < 9 && me.x < 40 ? COUNT / 2 : COUNT; waters.beams.visible = me.x > -12 && me.x < 86 && me.y < 11;
      bub.forEach((b, i) => { b.y += b.s * dt; if (b.y > b.top || b.pop < 0) { b.y = b.inn ? -.2 : height(b.x, b.z) - .5; b.pop = b.pop < 0 ? b.pop + dt : 0; } const x = b.x + Math.sin(t * .21 + b.p) * 1.1, z = b.z + Math.cos(t * .17 + b.p * 2) * 1.1, r = b.pop < 0 ? 0 : b.r * Math.min(1, (b.y + 1) * 1.2); for (const h of hands) if (r && Math.hypot(h[0] - x, h[1] - b.y, h[2] - z) < r + .07) { b.pop = -6; onPop(x, b.y, z, b.r); } m4.makeScale(r, r, r).setPosition(x, b.y, z); bubbles.setMatrixAt(i, m4); }); bubbles.instanceMatrix.needsUpdate = true; } };
}
