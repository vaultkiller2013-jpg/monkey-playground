// Everything the places share: lit surfaces, reflections, sky, glass, leaves, grass, bubbles and glow.
import * as T from './lib/three.min.js';
import { common, out, outAdd, LIGHT_RANGE } from './glsl.js';
const REPEAT = { terrazzo: 2.4, cream: 1.6, aqua: 1.6, plaster: 3, panel: 4, stone: 2.4, grass: 2.6, wood: 1.1, teal: 1.5, wtile: 1.2, pink: 1.35, roof: 2, cozy: 1.7, fabric: .5, brick: 1 };
/* looks that are another picture, dyed */
const wool = (...dye) => ({ pic: 'fabric', dye, matte: 1 }), paint = (gloss, ...dye) => ({ pic: 'white', dye, gloss });
const LOOK = { door: paint(1, .36, .66, .64), drum: paint(.85, .30, .31, .34),  plaster: { matte: 1, nk: '.3' }, grass: { matte: 1 }, glow: { lamp: 'vec3(5.6,4.5,3.4)' }, lampglow: { lamp: 'vec3(4.6,3.2,1.9)' }, ember: { lamp: 'vec3(6.,2.1,.45)*(.75+.25*sin(uTime*7.+vP.z*30.))' }, pink: { gloss: .7, dye: [1.10, .96, 1.0] }, teal: { dye: [1.22, 1.16, 1.10], nk: '1.' }, wood: { dye: [1.35, 1.22, 1.10], gloss: .9 }, roof: { matte: 1 }, cozy: { matte: 1, dye: [1.12, 1.08, 1.08] }, brick: { matte: 1 }, sage: wool(.52, .66, .50), rug: wool(.80, .44, .37), curtain: wool(1, .88, .74), fabric: wool(1, .82, .66), books: paint(.5, .50, .36, .29), seat: paint(.9, 1.02, .58, .46), dark2: paint(.8, .17, .17, .19), dark: paint(.6, .05, .05, .06), cloth: { pic: 'fabric', dye: [.84, .98, 1.02], matte: 1 } };
/* the same things after nobody came back: greyer, with the paint coming off */
for (const [n, from, k, gloss] of [['pinkold', 'pink', [.80, .68, .69], .3], ['whiteold', 'white', [.74, .70, .62], .4], ['roofold', 'roof', [.60, .62, .62], 0], ['cozyold', 'cozy', [.70, .66, .58], 0], ['woodold', 'wood', [.72, .78, .80], .35], ['brickold', 'brick', [.58, .58, .60], 0], ['panelold', 'panel', [.62, .60, .55], .3], ['ragold', 'fabric', [.58, .50, .40], 0], ['sageold', 'fabric', [.36, .42, .32], 0], ['rugold', 'fabric', [.52, .31, .27], 0], ['doorold', 'white', [.30, .50, .48], .5]]) LOOK[n] = { pic: from, dye: k, gloss, matte: gloss ? 0 : 1, old: 1 };
LOOK.void = { lamp: 'vec3(0.)' };
/* looks with a pattern of their own: shader lines that change the colour a */
const SPOTS = `{vec2 i=floor(vUv),f=fract(vUv);float d=9.;for(int p=-1;p<2;p++)for(int q=-1;q<2;q++){vec2 o=vec2(float(p),float(q));d=min(d,length(o+vec2(rand(i+o),rand(i+o+7.3))*.8+.1-f)-.13-.17*rand(i+o+3.1));}float w=smoothstep(.05,-.02,d),t=texture2D(tWear,vUv*.17).r;a=mix(vec3(.62,.055,.060)*(.55+.9*t),vec3(.90,.76,.68)*(.7+.5*t),w*.92);gloss*=1.-.6*w;}`;
const plastic = (...dye) => ({ pic: 'white', dye, gloss: 1.05 }), stripes = (n, u, y) => `{float k=vUv.x*${n}.;float e=clamp(fwidth(k)*1.,.001,.5),q=abs(fract(k)-.5)*2.;float s=smoothstep(.5-e*2.,.5+e*2.,q);a=mix(vec3(.72,.045,.035),vec3(.98,.60,.05),s);${u}a*=.82+.3*texture2D(tWear,vec2(vUv.x*9.,vUv.y*.05)).r;}`;
Object.assign(LOOK, { cap: { pic: 'white', gloss: .78, skin: SPOTS }, gill: { pic: 'white', matte: 1, skin: `{float k=vUv.x*6.2832,e=fwidth(k);float g=.5+.5*sin(k);g=mix(g,.5,smoothstep(.6,2.5,e));a=vec3(.90,.72,.60)*(.52+.62*g)*(.85+.3*texture2D(tWear,vec2(vUv.x*.02,vUv.y*.1)).r);}` },
  stalk: { pic: 'plaster', matte: 1, dye: [1.0, .90, .82], skin: `{float s=texture2D(tWear,vec2(vUv.x*.9,vUv.y*.045)).r,q=texture2D(tWear,vec2(vUv.x*.3,vUv.y*.22)).r;a*=(.45+1.0*s)*(.72+.5*q);}` }, rock: { pic: 'plaster', matte: 1, dye: [.58, .47, .49], skin: `{float m=smoothstep(.45,.85,N.y+(texture2D(tWear,vP.xz*.21).r-.5)*1.5);a*=.55+.9*texture2D(tWear,vP.xz*.4+vP.y*.3).r;a=mix(a,vec3(.085,.15,.055)*(.5+texture2D(tWear,vP.xz*1.7).r),m*.7);}` },
  tentout: { pic: 'fabric', matte: 1, skin: stripes(1, '') }, tentin: { pic: 'fabric', matte: 1, skin: stripes(1, `{float y=vP.y-7.15-.42*abs(sin(vUv.x*3.1416*2.));float r=clamp(y*18.,0.,1.);if(vP.y<9.1)a=mix(a,mix(vec3(.98,.72,.10),vec3(.75,.05,.04),smoothstep(.0,.02,abs(y-.14)-.05)),r);}`) },
  check: { pic: 'white', gloss: .95, skin: `{vec2 c=floor(vP.xz/1.5);a=mix(vec3(.022),vec3(.86),mod(c.x+c.y,2.));a*=.86+.25*texture2D(tWear,vP.xz*.09).r;}` }, bred: plastic(.80, .045, .04), bblue: plastic(.045, .16, .80), bgreen: plastic(.10, .62, .10), byellow: plastic(1.02, .74, .035), bpurple: plastic(.42, .10, .68), redoor: plastic(.62, .03, .03),
  orb: { pic: 'white', gloss: 1, skin: `{float w=texture2D(tWear,vec2(vUv.x*.7,vUv.y*.35)).r;a=mix(vec3(.04,.18,.62),vec3(.42,.80,.98),smoothstep(.52,.56,w));}` }, bulb: { lamp: 'vec3(5.2,4.6,3.7)' },
  stucco: { pic: 'plaster', matte: 1, dye: [.98, .78, .58] }, shingle: { pic: 'roof', matte: 1, dye: [.36, .42, .42], rep: 1.6 }, tar: { pic: 'plaster', matte: 1, dye: [.155, .155, .17], skin: `{float w=texture2D(tWear,vP.xz*.06).r,c=texture2D(tWear,vP.xz*.23).r;a*=.6+.8*w;a*=1.-.35*smoothstep(.60,.66,c);}` }, pave: { pic: 'plaster', matte: 1, dye: [.62, .56, .50], skin: `{vec2 k=abs(fract(vP.zx*vec2(.62,.0)+.5)-.5)/.62;a*=.55+.45*smoothstep(.0,.03,k.x);a*=.72+.5*texture2D(tWear,vP.xz*.17).r;}` },
  paneglass: { pic: 'white', dye: [.035, .045, .06], gloss: 1.2 }, fence: { pic: 'wood', dye: [.66, .62, .58], gloss: .2 }, steel: { pic: 'white', dye: [.60, .64, .64], gloss: .55, old: 1 }, carA: plastic(.34, .05, .045), carB: plastic(.06, .13, .24), carC: plastic(.66, .62, .53) });
Object.assign(LOOK, { carp: { pic: 'white', gloss: .62, dye: [1.02, .86, .66] }, floorb: { pic: 'terrazzo', gloss: .95 }, seatc: { pic: 'fabric', matte: 1, dye: [.16, .58, .56] }, marble: { pic: 'marble', gloss: 1.0, rep: 3.1, skin: 'gloss=.86;' }, marbleb: { pic: 'marble', dye: [.66, .70, .76], rep: 2.3, skin: 'gloss=.9;' }, gold: { pic: 'white', gloss: 1.15, dye: [1.02, .66, .24] }, pearl: { pic: 'white', gloss: 1.05, dye: [1.0, 1.02, 1.03] }, coralp: plastic(1.0, .36, .32), aquap: plastic(.10, .66, .72), limep: plastic(.46, .78, .12), moss: { pic: 'grass', matte: 1, dye: [.75, 1.0, .55] } });
const srgb = h => { const c = new T.Color(h); return new T.Vector3(c.r, c.g, c.b); };
export const rand = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const A = new URL('./assets/', import.meta.url).href, cache = {};
let time = null; // one clock for every place

/* o: name, files, sky, full (a sky that also goes below the horizon), sun, sunC, air, haze, out (where the outdoor reflection is taken), water(zone), path / onPath (shader lines for a footpath on grass) */
export async function makePlace(renderer, o, progress = () => {}) {
  const files = [...new Set([...o.files.flatMap(n => [n, n + '_n']), ...(o.plain ?? []), o.sky, o.name, 'wear'])];
  const weight = { [o.name]: 2500, geometry: 3000 }; let total = 3000 + 120, done = 0; files.forEach(f => total += weight[f] ?? 90); const tick = w => progress((done += w) / total);
  const tex = {}, L = new T.ImageBitmapLoader(); L.setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), got = (u, f) => fetch(A + u).then(r => { if (!r.ok) throw new Error(u + ' did not load'); return r[f](); });
  const picture = f => cache[f] ??= (async () => { const lit = f === o.name, t = new T.Texture(await L.loadAsync(A + f + (lit ? '.jpg' : '.webp'))); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; if (!/_n$|ripple|caustic|leaf|frond|pine|wear/.test(f)) t.colorSpace = T.SRGBColorSpace;
    if (lit) { t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.anisotropy = 1; } if (f === o.sky) { t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; } t.needsUpdate = true; return t; })();
  const [J, bin] = await Promise.all([got(o.name + '.json', 'json').then(j => (tick(120), j)), got(o.name + '.bin', 'arrayBuffer').then(b => (tick(3000), b)), ...files.map(async f => { tex[f] = await picture(f); tick(weight[f] ?? 90); })]);
  const one = (...c) => { const t = new T.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; }, white = one(232, 228, 220, 245), chromeT = one(150, 152, 156, 255), flat = one(128, 128, 255, 255); white.colorSpace = chromeT.colorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(), hide = [], LM = J.lm, sunDir = new T.Vector3(...o.sun).normalize().toArray(), V3 = a => ({ value: new T.Vector3(...a) });
  const U = { tSky: { value: tex[o.sky] }, uTime: time ??= { value: 0 }, uGlow: { value: 2.1 }, uHaze: V3(o.haze ?? [.10, .075, .05]), uSea: { value: 0 }, uPow: { value: 1 }, uFire: { value: new T.Vector4(0, -99, 0, 0) }, uTorch: { value: new T.Vector4(0, -99, 0, 0) }, uTorchD: { value: new T.Vector3(0, 0, -1) }, uOff: V3(o.off ?? [0, 0, 0]), uHazeK: { value: o.hazeK ?? .0012 }, uEnvOn: { value: 1 }, tLight: { value: tex[o.name] }, tCaustic: { value: tex.caustic ?? null }, tRipple: { value: tex.ripple ?? null }, uRings: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, -99)) },
    uSunD: V3(sunDir), uSunC: V3(o.sunC), uDisc: V3(o.disc ?? [1.3, 1, .66]), uFull: { value: o.full ? 1 : 0 }, uSat: { value: o.sat ?? 1.5 }, uAirA: V3(o.air[0]), uAirB: V3(o.air[1]), uAirK: { value: o.air[2] ?? .0011 } };

  /* zones and their reflections */
  const zones = J.zones.map(z => ({ ...z, lo: new T.Vector3(z.b[0], z.b[2], z.b[4]), hi: new T.Vector3(z.b[1], z.b[3], z.b[5]), at: new T.Vector3(...z.p), water: o.water?.(z.n) ?? -99 }));
  zones.push({ n: 'out', lo: new T.Vector3(-1e4, -1e4, -1e4), hi: new T.Vector3(1e4, 1e4, 1e4), at: new T.Vector3(...o.out), s: 256, water: -99 });
  for (const z of zones) { z.rt = new T.WebGLCubeRenderTarget(z.s, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); z.env = { value: z.rt.texture }; z.lod = Math.log2(z.s); }
  const OUT = zones.length - 1, zoneAt = p => { for (let i = 0; i < OUT; i++) { const z = zones[i]; if (p.x >= z.lo.x - .3 && p.x <= z.hi.x + .3 && p.y >= z.lo.y - .4 && p.y <= z.hi.y + .5 && p.z >= z.lo.z - .3 && p.z <= z.hi.z + .3) return i; } return OUT; };

  /* lit surfaces */
  const V = new Float32Array(bin, 0, J.verts * 14), I = new Uint32Array(bin, J.verts * 56, J.inds);
  const surface = (mat, z) => { const M = LOOK[mat] ?? {}, pic = M.pic ?? mat; return new T.ShaderMaterial({ uniforms: { ...U, tMap: { value: pic === 'chrome' ? chromeT : tex[pic] ?? white }, tNrm: { value: tex[pic + '_n'] ?? flat }, uRep: { value: 1 / (M.rep ?? REPEAT[pic] ?? 3) }, uDye: { value: new T.Vector3(...(M.dye ?? [1, 1, 1])) }, uGls: { value: M.gloss ?? 1 }, tWear: { value: tex.wear }, tFar: { value: tex.canopy ?? white },  tEnv: z.env, uLo: { value: z.lo }, uHi: { value: z.hi }, uAt: { value: z.at }, uLod: { value: z.lod }, uWater: { value: z.water }, uLift: { value: z.n.startsWith('cor') ? 1.7 : z.n === 'room' ? 2.6 : z.n === 'tent' ? 1.5 : z.n === 'mall' ? .8 : z.n === 'car' ? .7 : z.n === 'out' ? o.lift ?? 0 : .25 } },
    defines: { ...(o.sea ? { SEA: 1 } : {}), ...(o.fire ? { FIRE: 1 } : {}), PATH: o.onPath?.replace(/\s*\n\s*/g, " ") ?? '', NK: M.nk ?? '.8', ...(mat === 'grass' ? { GRASS: 1 } : {}), ...(M.lamp ? { GLOW: M.lamp } : {}), ...(mat === 'chrome' ? { CHROME: 1 } : {}), ...(z.n === 'out' ? { OUTSIDE: 1 } : {}), ...(M.matte ? { MATTE: 1 } : {}), ...(M.old ? { OLD: 1 } : {}), ...(M.skin ? { SKIN: M.skin } : {}), ...(z.n.startsWith('cor') ? { DIM: 1 } : {}), ...(z.water > -50 ? { WET: 1 } : {}) },
    vertexShader: common + /* glsl */`attribute vec3 tangent3; attribute vec2 uv1; varying vec3 vP,vN,vT; varying vec2 vUv,vL; void main(){ vP=position; vN=normal; vT=tangent3; vUv=uv; vL=uv1; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: common + /* glsl */`uniform sampler2D tMap,tNrm,tLight,tCaustic,tWear,tFar; uniform vec3 uDye; uniform float uGls; uniform samplerCube tEnv; uniform vec3 uLo,uHi,uAt; uniform vec3 uOff; uniform float uPow,uSea,uRep,uLod,uWater,uEnvOn,uLift; varying vec3 vP,vN,vT; varying vec2 vUv,vL;
    void main(){ vec3 E=vP-cameraPosition; float l=length(E); E/=l; vec3 N=normalize(vN),B=normalize(cross(N,vT)),Tn=cross(B,N); vec2 uv=vUv*uRep;
      vec4 tx=texture2D(tMap,uv); vec3 a=tx.rgb*uDye; vec3 L=texture2D(tLight,vL).rgb*${LIGHT_RANGE.toFixed(1)}; L*=(1.+uLift/(1.+dot(L,vec3(1.))))*uPow;
      #ifdef GLOW
        gl_FragColor=vec4(GLOW,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return;
      #endif
      vec3 nt=texture2D(tNrm,uv).xyz*2.-1.;
      #ifndef GRASS
        float worn=texture2D(tWear,vUv*.071+(vP+uOff).xz*.013).r; a*=.66+.68*worn; tx.a*=.90+.2*worn;
      #endif
      #ifdef OLD
        { float g1=texture2D(tWear,vUv*.21+(vP+uOff).zx*.031).r,g2=texture2D(tWear,vUv*1.3+.37).r,g=g1*.68+g2*.32; float off=smoothstep(.580,.605,g),rimmed=smoothstep(.555,.58,g)*(1.-off); vec3 under=vec3(.27,.235,.20)*(.6+.8*g2)*(.75+.5*texture2D(tWear,vec2(vUv.x*4.,vUv.y*.3)).r); a=mix(a*(1.+rimmed*.25),under,off*.85); nt.xy+=vec2(rimmed*.5,-rimmed*.5); float damp=smoothstep(.9,.1,vP.y+uOff.y-.25+(g1-.5)*2.2); a*=mix(vec3(1.),vec3(.50,.56,.42),damp*.8); a*=.62+.72*g1; tx.a*=1.-.8*off; }
      #endif
      #ifdef GRASS
        float far=smoothstep(6.,60.,l); vec3 b2=texture2D(tMap,vUv*.061).rgb; a=mix(a,texture2D(tMap,vUv*.11).rgb,.35+.5*far); a=mix(a,vec3(.145,.27,.04),.3+.45*far)*(.8+b2.g*2.4);
        PATH
      #endif
      vec3 n=normalize(Tn*nt.x+B*nt.y*-1.+N*max(nt.z,.2)); float gloss=tx.a*uGls;
      #ifdef SKIN
        SKIN
      #endif
      float lum=dot(L,vec3(.33));
      #ifdef OUTSIDE
        L*=mix(1.,max(dot(n,SUN),0.)/max(dot(N,SUN),.15),clamp(lum*.25,0.,.6));
      #else
        L*=1.+dot(n-N,vec3(-.6,.7,.35))*NK; L*=vec3(1.045,.965,.965);
      #endif
      vec3 c=a*L;
      #ifdef SEA
        { vec2 cu=(vP.xz+vP.yy*.45)*.085; float ca=min(texture2D(tCaustic,cu+vec2(uTime*.012,uTime*.008)).r,texture2D(tCaustic,cu*1.17-vec2(uTime*.010,-uTime*.007)).r); c=c*mix(vec3(1.),vec3(.92,1.02,1.06),uSea)+a*vec3(.16,.30,.36)*uSea*(.75+.25*N.y)+a*ca*vec3(.50,.95,1.)*1.5*uSea*smoothstep(-.35,.5,N.y); }
      #endif
      float nv=clamp(dot(n,-E),0.,1.);
      #ifdef FIRE
        c+=a*fireAt(vP,n);
      #endif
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
            s*=uPow; float F=(.04+.62*pow(1.-nv,4.6))*gloss*gloss; c=c*(1.-F)+min(s,vec3(5.))*F;
          #endif
        }
      #endif
      c=glowRim(c,nv,vec3(1.,.82,.72)); c=air(c,E,l);
      #ifdef DIM
        c*=1.-.45*smoothstep(4.,46.,l);
      #endif
      c=clamp(c,0.,60.); gl_FragColor=vec4(c,1.); ${out} }` }); };
  const solid = new T.Group(); scene.add(solid);
  for (const g of J.groups) { const geo = new T.BufferGeometry(), b = new T.InterleavedBuffer(V.subarray(g.v * 14, (g.v + g.nv) * 14), 14); const at = (n, s, o) => geo.setAttribute(n, new T.InterleavedBufferAttribute(b, s, o)); at('position', 3, 0); at('normal', 3, 3); at('tangent3', 3, 6); at('uv', 2, 10); at('uv1', 2, 12);
    geo.setIndex(new T.BufferAttribute(g.nv < 65536 ? Uint16Array.from(I.subarray(g.i, g.i + g.ni)) : I.slice(g.i, g.i + g.ni), 1)); const m = new T.Mesh(geo, surface(g.mat, zones[g.zone])); m.matrixAutoUpdate = false; m.userData = { zone: g.zone, mat: g.mat }; solid.add(m); }

  /* sky, with the sun */
  const sky = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthFunc: T.LessEqualDepth, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }',
    fragmentShader: common + `varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyMap(d); c=mix(airColor(d),c,max(uFull,smoothstep(-.005,.05,d.y))); float s=max(dot(d,SUN),0.); c+=uDisc*(smoothstep(.99965,.9999,s)*9.+pow(s,900.)*1.6+pow(s,70.)*.24*uGlow+pow(s,9.)*.085*uGlow); gl_FragColor=vec4(c,1.); ${out} }` })); sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);

  /* everything that is not baked: leaves, hands, props. Light comes from the blurred reflections, plus the sun. */
  const fiery = !!o.fire, soft = (o = {}) => new T.ShaderMaterial({ side: o.side ?? T.FrontSide, transparent: !!o.transparent, alphaToCoverage: !!o.cut, uniforms: { ...U, tEnv: o.env ?? zones[o.zone ?? OUT].env, uSun: { value: o.sun ?? 1 }, tMap: { value: o.map ?? white }, uCol: { value: o.col ?? new T.Vector3(1, 1, 1) }, uLod: { value: 8 }, uThru: { value: o.thru ?? 0 }, uShine: { value: o.shine ?? 0 }, tNrm: { value: o.nrm ?? flat } }, defines: { ...(fiery ? { FIRE: 1 } : {}), ...(o.nrm ? { NRM: 1 } : {}), ...(o.cut ? { CUT: 1 } : {}), ...(o.wind ? { WIND: o.wind } : {}), ...(o.vcol ? { VCOL: 1 } : {}) },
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
    fragmentShader: common + `uniform sampler2D tMap,tNrm; uniform samplerCube tEnv; uniform vec3 uCol; uniform float uSun,uThru,uShine; varying vec3 vP,vN,vC; varying vec2 vUv;
      void main(){ vec4 t=texture2D(tMap,vUv);
      #ifdef CUT
        t.a=t.b; t.rgb=pow(vec3(t.rg,t.g*.42),vec3(2.2)); t.a=clamp((t.a-.45)/max(fwidth(t.a),.001)+.5,0.,1.); if(t.a<.1)discard;
      #else
        t.a=1.;
      #endif
      vec3 E=vP-cameraPosition; float l=length(E); E/=l; vec3 N=normalize(vN); if(!gl_FrontFacing&&uThru<.01)N=-N;
      #ifdef NRM
        { vec3 q1=dFdx(vP),q2=dFdy(vP); vec2 s1=dFdx(vUv),s2=dFdy(vUv); vec3 p1=cross(q2,N),p2=cross(N,q1),tt=p1*s1.x+p2*s2.x,bb=p1*s1.y+p2*s2.y; float im=inversesqrt(max(dot(tt,tt),dot(bb,bb))+1e-12); vec3 nn=texture2D(tNrm,vUv).xyz*2.-1.; N=normalize(tt*im*nn.x-bb*im*nn.y+N*max(nn.z,.25)); }
      #endif
 vec3 a=t.rgb*uCol*vC; float d=dot(N,SUN);
      vec3 amb=textureLod(tEnv,N,6.).rgb*.8+textureLod(tEnv,vec3(0.,1.,0.),7.).rgb*.25; vec3 sun=uSunC*uSun; vec3 c=a*(amb+sun*(max(d,0.)*(1.-uThru*.5)+uThru*.42*pow(max(dot(E,SUN),0.),3.)+uThru*.12)); float nv=clamp(abs(dot(N,-E)),0.,1.);
      #ifdef FIRE
        c+=a*(fireAt(vP,N)+uThru*.6*fireAt(vP,-N));
      #endif
      if(uShine>0.){ vec3 r=reflect(E,N); float F=(.045+.8*pow(1.-nv,4.))*uShine; c=mix(c,textureLod(tEnv,r,1.5).rgb,F); }
      c=glowRim(c,nv,vec3(1.,.88,.68)); c=clamp(air(c,E,l),0.,60.); gl_FragColor=vec4(c,t.a); ${out} }` });

  /* trees */
  const R = rand(11), q = new T.Quaternion(), m4 = new T.Matrix4(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  { const pos = [], nor = [], uv = [], ix = [], lp = [], ln = [], lu = [], li = [];
    const lightAt = [];
    for (const t of J.trees) { for (const g of t.segs) { const a = v1.set(g[0], g[1], g[2]), d = v2.set(g[3], g[4], g[5]).sub(a), len = d.length(); q.setFromUnitVectors(UP, d.divideScalar(len)); const n = g[6] > .12 ? 9 : 5, b = pos.length / 3; for (let k = 0; k < 2; k++) for (let i = 0; i <= n; i++) { const A = i / n * 6.2832, r = g[6 + k] * (1 + .10 * Math.sin(A * 3 + g[0]) + (k === 0 && g[6] > .25 ? .45 : 0)); v3.set(Math.cos(A), 0, Math.sin(A)).applyQuaternion(q); pos.push(a.x + d.x * len * k + v3.x * r, a.y + d.y * len * k + v3.y * r, a.z + d.z * len * k + v3.z * r); nor.push(v3.x, v3.y, v3.z); uv.push(Math.round(Math.max(1, g[6] * 6)) * i / n, k * len * .8); } for (let i = 0; i < n; i++) { const a = b + i, c = a + n + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); } }
      for (const c of t.leaf) for (let k = 0; k < 9; k++) { const s = c[3] * (.75 + R() * .45); q.set(R() - .5, R() - .5, R() - .5, R() - .5).normalize(); const o = v3.set(R() - .5, R() - .5, R() - .5).multiplyScalar(c[3] * 1.05); const b = lp.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = v1.set(x * s, y * s, 0).applyQuaternion(q).add(o); lp.push(c[0] + p.x, c[1] + p.y, c[2] + p.z); const N = v2.copy(p).divideScalar(c[3] * 1.5); N.y += .35; N.normalize(); ln.push(N.x, N.y, N.z); lu.push(x / 2 + .5, y / 2 + .5); } li.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
    const mk = (p, n, u, i, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(i); const o = new T.Mesh(g, m); scene.add(o); return o; };
    if (pos.length) mk(pos, nor, uv, ix, soft({ map: tex.bark, nrm: tex.bark_n, sun: .6 })); if (lp.length) mk(lp, ln, lu, li, soft({ map: tex.leaf, cut: 1, side: T.DoubleSide, thru: .75, wind: 1, sun: .62, col: new T.Vector3(1.15, 1.05, .8) })); }

  /* grass that stays around you. cut: shader lines that shorten h (the blade) where nothing should grow */
  const grassField = ({ height, EDGE, cut, COUNT = 30000, tint = [1, 1, 1] }) => {
  const [tx, ty, tw, th] = J.terrain, gw = (EDGE.x1 - EDGE.x0) / 2 + 1, gh = (EDGE.z1 - EDGE.z0) / 2 + 1, hd = new Float32Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) hd[j * gw + i] = height(EDGE.x0 + i * 2, EDGE.z0 + j * 2);
  const hT = new T.DataTexture(hd, gw, gh, T.RedFormat, T.FloatType); hT.needsUpdate = true;
  const SPAN = 34, grass = (() => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.72, .5, 0, .72, .5, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); const d = new Float32Array(COUNT * 4); for (let i = 0; i < COUNT; i++) d.set([R() * SPAN, R() * SPAN, R() * 6.283, R()], i * 4); g.setAttribute('seed', new T.InstancedBufferAttribute(d, 4)); g.instanceCount = COUNT;
    const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, defines: o.fire ? { FIRE: 1 } : {}, uniforms: { ...U, tH: { value: hT }, uMe: { value: new T.Vector2() }, uPush: { value: [new T.Vector3(), new T.Vector3()] } },
      vertexShader: common + `attribute vec4 seed; uniform highp sampler2D tH; uniform sampler2D tLight; uniform vec2 uMe; uniform vec3 uPush[2]; varying vec3 vC,vP; varying float vY;
        float ht(vec2 p){ vec2 g=(p-vec2(${EDGE.x0}.,${EDGE.z0}.))*.5,i=floor(g),f=g-i; ivec2 k=ivec2(i); float a=texelFetch(tH,k,0).r,b=texelFetch(tH,k+ivec2(1,0),0).r,c=texelFetch(tH,k+ivec2(0,1),0).r,d=texelFetch(tH,k+ivec2(1,1),0).r; return f.x>f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-c)*f.x+(c-a)*f.y; }
        void main(){ float S=${SPAN}.; vec2 p=uMe+mod(seed.xy-uMe,S)-S*.5; float far=length(p-uMe); float h=mix(.10,.27,seed.w*seed.w); ${cut}
          if(p.x<${EDGE.x0}.+3.||p.x>${EDGE.x1}.-3.||p.y<${EDGE.z0}.+3.||p.y>${EDGE.z1}.-3.)h=0.;
          h*=smoothstep(S*.5,S*.34,far); float y=ht(p); float c=cos(seed.z),s=sin(seed.z); float w=(.0055+.004*seed.w)*(1.+far*.13); float t=position.y; vec2 wind=vec2(sin(uTime*1.3+p.x*.35+p.y*.2)+.5*sin(uTime*2.7+p.x),cos(uTime*1.1+p.y*.4))*.10; vec2 lean=(vec2(c,s)*(.25+.5*seed.w)+wind)*t*t*h; vec3 q=vec3(p.x-s*position.x*w*(1.-t*.3),y+t*h*(1.-.25*seed.w*t),p.y+c*position.x*w*(1.-t*.3)); q.xz+=lean;
          for(int i=0;i<2;i++){ vec3 d=q-uPush[i]; float k=max(0.,1.-length(d)/.26); q.xz+=normalize(d.xz+.001)*k*.14*t; q.y-=k*.12*t; }
          vec2 lq=vec2((p.x-(${EDGE.x0}.))/${EDGE.x1 - EDGE.x0}.,(p.y-(${EDGE.z0}.))/${EDGE.z1 - EDGE.z0}.)${J.terrain[4] ? '.yx' : ''}; vec2 lu=(vec2(${tx}.+.5,${ty}.+.5)+lq*vec2(${tw - 1}.,${th - 1}.))/${LM}.; vec3 L=textureLod(tLight,lu,0.).rgb*${LIGHT_RANGE.toFixed(1)};
          #ifdef FIRE
          L+=fireAt(q,normalize(vec3(c*.5,.8,s*.5)))*2.;
          #endif
          vec3 V=normalize(q-cameraPosition); float thru=pow(max(dot(V,SUN),0.),3.); vec3 tip=mix(vec3(.25,.42,.07),vec3(.52,.50,.14),seed.w*seed.w); vC=mix(vec3(.045,.085,.015),tip,t)*(L*(.75+.25*t)+L*thru*1.6*t); vP=q; vY=t; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); if(h<=0.)gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: common + `varying vec3 vC,vP; varying float vY; void main(){ vec3 E=vP-cameraPosition; float l=length(E); vec3 c=vC*vec3(${tint.join(',')})*(1.+.08*uGlow*vY); gl_FragColor=vec4(air(c,E/l,l),1.); ${out} }` })); m.frustumCulled = false; scene.add(m); hide.push(m); return m; })(); grass.full = COUNT; return grass; };

  /* glass */
  { const P = [], N = [], X = []; for (const g of J.glass) { const b = P.length / 3; if (g.round) { const n = g.n, u = n[1] ? [1, 0, 0] : n[0] ? [0, 0, 1] : [1, 0, 0], v = n[1] ? [0, 0, 1] : [0, 1, 0]; P.push(...g.c); N.push(...n); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832; P.push(...g.c.map((c, k) => c + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * g.r)); N.push(...n); if (i) X.push(b, b + i, b + i + 1); } }
      else { const n = v1.set(...g.U).cross(v2.set(...g.V)), pts = []; if (g.arch) { const r = g.w / 2; pts.push([0, 0], [g.w, 0]); for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; pts.push([r + r * Math.cos(a), g.h - r + r * Math.sin(a)]); } } else pts.push([0, 0], [g.w, 0], [g.w, g.h], [0, g.h]); pts.forEach(([s, t], i) => { P.push(...g.O.map((c, k) => c + g.U[k] * s + g.V[k] * t)); N.push(n.x, n.y, n.z); if (i > 1) X.push(b, b + i - 1, b + i); }); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(X);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...U, tEnv: zones[OUT].env, tIn: zones[0].env, uLo0: { value: zones[0].lo }, uHi0: { value: zones[0].hi } }, vertexShader: 'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: common + `uniform samplerCube tEnv,tIn; uniform vec3 uLo0,uHi0; varying vec3 vP,vN; void main(){ vec3 E=normalize(vP-cameraPosition),n=normalize(vN); if(dot(n,E)>0.)n=-n; float nv=min(dot(n,-E),1.); vec3 r=reflect(E,n); bool inside=all(greaterThan(cameraPosition,uLo0-.3))&&all(lessThan(cameraPosition,uHi0+.3)); vec3 s=inside?textureLod(tIn,r,1.).rgb:textureLod(tEnv,r,0.).rgb; float F=.03+.75*pow(1.-nv,4.5); s=min(s,vec3(4.))*F*.8+vec3(.03,.028,.022)*uGlow*.6; gl_FragColor=vec4(s,1.); ${out} gl_FragColor.a=F*.55+.03; }` })); m.renderOrder = 12; m.frustumCulled = false; m.name = 'glass'; scene.add(m); hide.push(m); }

  /* soft sunbeams through the windows */
  const beams = list => { const P = [], W = [], X = [], beam = (x0, y0, z0, x1, y1, z1, len) => { const b = P.length / 3; P.push(x0, y0, z0, x1, y1, z1, x1 - sunDir[0] * len, y1 - sunDir[1] * len, z1 - sunDir[2] * len, x0 - sunDir[0] * len, y0 - sunDir[1] * len, z0 - sunDir[2] * len); W.push(0, 0, 0, 1, 1, 1, 1, 0); X.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (const q of list) beam(...q);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(W, 2)); g.setIndex(X);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, uniforms: U, vertexShader: 'varying vec3 vP;varying vec2 vUv;void main(){vP=position;vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: common + `varying vec3 vP;varying vec2 vUv; void main(){ float l=distance(vP,cameraPosition); float a=pow(1.-vUv.x,1.4)*smoothstep(0.,.07,vUv.x)*smoothstep(0.,.18,vUv.y)*smoothstep(1.,.8,vUv.y); a*=.75+.25*sin(vUv.y*19.+sin(uTime*.1+vUv.y*7.)*2.); a*=smoothstep(.3,3.5,l); gl_FragColor=vec4(vec3(1.,.78,.5)*a*.040*uGlow*THIN,1.); ${outAdd} }` })); m.renderOrder = 14; m.frustumCulled = false; scene.add(m); hide.push(m); return m; };

  /* palms and ferns */
  if (tex.frond) { const byZone = {}; for (const p of J.props) if (p.k === 'palm' || p.k === 'fern') (byZone[zoneAt(v1.set(p.x, p.y + .3, p.z))] ??= []).push(p);
    for (const [z, L] of Object.entries(byZone)) { const P = [], N = [], W = [], X = [], TP = [], TN = [], TW = [], TX = []; for (const p of L) { const fern = p.k === 'fern', tall = fern ? .05 : 1.25 * p.s, n = fern ? 13 : 15; let top = [p.x, p.y + tall, p.z]; if (!fern) { const b0 = TP.length / 3, lean = (R() - .5) * .35; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.2832, r = .085 * p.s * (1.25 - j * .07 + (j % 2) * .13), t = j / 8; TP.push(p.x + lean * t * t + Math.cos(a) * r, p.y + tall * t, p.z + Math.sin(a) * r); TN.push(Math.cos(a), 0, Math.sin(a)); TW.push(i / 8, t * 3); if (i < 8 && j < 8) { const q = b0 + j * 9 + i; TX.push(q, q + 9, q + 1, q + 1, q + 9, q + 10); } } top[0] += lean; }
          for (let k = 0; k < n; k++) { const a = k * 2.399 + R() * .3, lift = fern ? .5 + R() * .5 : 1.25 - k / n * 1.25, len = (fern ? .75 : 1.55) * p.s * (.8 + R() * .3), w = len * (fern ? .17 : .21), b = P.length / 3, dx = Math.cos(a), dz = Math.sin(a); for (let j = 0; j <= 7; j++) { const t = j / 7, d = len * t * (1 - .12 * t), y = len * (lift * t - (.55 + lift * .55) * t * t); for (const s of [-1, 0, 1]) { P.push(top[0] + dx * d - dz * s * w, top[1] + y - Math.abs(s) * w * .35, top[2] + dz * d + dx * s * w); const u = v1.set(-dx * (lift - 2 * t) * .4 - dz * s * .35, 1, -dz * (lift - 2 * t) * .4 + dx * s * .35).normalize(); N.push(u.x, u.y, u.z); W.push(t, s / 2 + .5); } if (j < 7) for (const q of [0, 1]) { const c = b + j * 3 + q; X.push(c, c + 3, c + 1, c + 1, c + 3, c + 4); } } } }
      const mk = (p, n, u, i, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(i); scene.add(new T.Mesh(g, m)); };
      const k = zones[z].n === 'out' ? .6 : zones[z].n === 'room' ? .09 : z === '0' ? .16 : .10; mk(P, N, W, X, soft({ map: tex.frond, cut: 1, side: T.DoubleSide, thru: .7, zone: +z, sun: k, wind: .35, col: new T.Vector3(1.1, 1.05, .85) })); if (TP.length) mk(TP, TN, TW, TX, soft({ map: tex.bark, nrm: tex.bark_n, zone: +z, sun: k * .6 })); } }

  /* a flat picture in the world */
  const quad = (w, h, t, x, y, z, ry, o = {}) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ transparent: !!o.alpha, side: o.side ?? T.FrontSide, uniforms: { ...U, tMap: { value: t }, uK: { value: o.k ?? 1 } }, vertexShader: 'varying vec2 vUv;varying vec3 vP,vN;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: common + `uniform sampler2D tMap;uniform float uK;varying vec2 vUv;varying vec3 vP,vN;void main(){vec4 t=texture2D(tMap,vUv);vec3 E=vP-cameraPosition;float l=length(E);E/=l;float nv=abs(dot(normalize(vN),E));vec3 c=t.rgb*uK;c+=vec3(1.,.85,.62)*pow(1.-nv,4.)*.35;c=glowRim(c,nv,vec3(1.,.9,.7));gl_FragColor=vec4(air(c,E,l),t.a);${out}}` })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
  /* soap bubbles */
  const bubbleMat = (o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...U, tEnv: o.env ?? zones[OUT].env, uLit: { value: o.lit ?? 0 }, uThin: { value: o.thin ?? 1 }, uTint: { value: o.tint ?? new T.Vector3(.5, .85, 1) } },
    vertexShader: common + `varying vec3 vP,vN;varying float vI; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vI=0.;
      #ifdef USE_INSTANCING
        p.xyz*=1.+.035*sin(uTime*2.+position.y*3.+float(gl_InstanceID)*2.); p=instanceMatrix*p; n=mat3(instanceMatrix)*n; vI=float(gl_InstanceID);
      #endif
      p=modelMatrix*p; vP=p.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: common + `uniform samplerCube tEnv; uniform float uLit,uThin; uniform vec3 uTint; varying vec3 vP,vN; varying float vI; void main(){ vec3 E=vP-cameraPosition; float l=length(E); E/=l; vec3 N=normalize(vN); float nv=clamp(dot(N,-E),0.,1.),f=pow(1.-nv,2.6); vec3 film=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+nv*1.6+N.y*.45+uTime*.05+vI*.17)); vec3 s=textureLod(tEnv,reflect(E,N),0.).rgb,b=textureLod(tEnv,reflect(E,-N*vec3(.8,1.,.8)),1.5).rgb; vec3 c=s*(.05+.8*f)+b*.06+mix(uTint,film,.55*uThin)*f*.55; float hi=pow(max(dot(reflect(E,N),SUN),0.),260.); c+=uDisc*hi*3.; c+=uTint*uLit*(.35+.9*nv*nv)+uGlow*uTint*f*.12; c*=.55+.45*uThin; float a=f*.35*(2.-uThin)+.02+uLit*.25; gl_FragColor=vec4(c,1.); ${out} gl_FragColor.a=a; }` });
  /* halos: the glow around lamps, windows and bubbles to find */
  const halo = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 vUv;varying vec3 vC;void main(){vUv=position.xy*2.;vC=instanceColor;vec4 c=viewMatrix*vec4(instanceMatrix[3].xyz,1.);float s=length(instanceMatrix[0].xyz);c.xy+=position.xy*s;c.z+=s*.12;gl_Position=projectionMatrix*c;}', fragmentShader: common + `varying vec2 vUv;varying vec3 vC;void main(){float r=length(vUv);float a=pow(max(0.,1.-r),2.4);gl_FragColor=vec4(vC*a*uGlow*THIN*mix(1.,.9,step(THIN,.5)),1.);${outAdd}}` });
  const halos = new T.InstancedMesh(new T.PlaneGeometry(1, 1), halo, 48); halos.frustumCulled = false; halos.renderOrder = 18; halos.count = 0; halos.setColorAt(0, new T.Color()); scene.add(halos);
  const addHalo = (x, y, z, s, c) => { const i = halos.count++; halos.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(x, y, z)); halos.setColorAt(i, c); halos.instanceMatrix.needsUpdate = halos.instanceColor.needsUpdate = true; return i; };
  const setHalo = (i, x, y, z, s) => { halos.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(x, y, z)); halos.instanceMatrix.needsUpdate = true; };
  /* take the reflection pictures, once */
  const blank = new T.WebGLCubeRenderTarget(2, { type: T.HalfFloatType }); const capture = (more = []) => { const c0 = renderer.getClearColor(new T.Color()).clone(); renderer.setClearColor(new T.Color(.5, .46, .38), 1); blank.clear(renderer, true, true, true); renderer.setClearColor(c0, 1); zones.forEach(z => { z.env.value = blank.texture; }); const was = [...hide, ...more, halos].map(o => [o, o.visible]); was.forEach(([o]) => { o.visible = false; }); U.uEnvOn.value = 0; const g = U.uGlow.value, hz = U.uHazeK.value; U.uGlow.value = 0; U.uHazeK.value = 0; const tm = renderer.toneMapping; for (const z of [zones[OUT], ...zones.slice(0, OUT)]) { z.env.value = blank.texture; const c = new T.CubeCamera(.1, 2500, z.rt); c.position.copy(z.at); scene.add(c); c.updateMatrixWorld(true); c.update(renderer, scene); scene.remove(c); z.env.value = z.rt.texture; } renderer.toneMapping = tm; U.uEnvOn.value = 1; U.uGlow.value = g; U.uHazeK.value = hz; was.forEach(([o, v]) => { o.visible = v; }); };

  return { name: o.name, J, U, LM, scene, hide, tex, zones, OUT, zoneAt, soft, bubbleMat, beams, grassField, quad, halos, addHalo, setHalo, solid, capture, flat, srgb, R, m4 };
}
