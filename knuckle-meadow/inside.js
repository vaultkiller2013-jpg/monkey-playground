// What the body looks like inside, worked out for any point in it. However a piece is turned and cut, every face shows
// the same bone, muscle, fat and organs in the same place, and nothing ever sticks through.
import * as THREE from 'three';
import { SMALL, full } from './gorilla.js?v=13';

const BARS = 10, V4 = () => new THREE.Vector4(0, 0, 0, 0);
const GLSL = /* glsl */`
uniform float uGore, uKind, uGone[9]; uniform vec3 uAxis; uniform vec4 uA[${BARS}], uB[${BARS}]; varying vec3 vO; varying float vD;
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }
vec2 cells(vec3 p){ vec3 i=floor(p), f=fract(p); float a=9., b=9.; for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z), o=vec3(h3(i+g),h3(i+g+7.3),h3(i+g+3.1)); float d=length(g+o-f); if(d<a){b=a;a=d;} else b=min(b,d); } return vec2(a,b-a); }
float bar(vec3 p, vec3 a, vec3 b){ vec3 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
float egg(vec3 p, vec3 c, vec3 r){ vec3 q=(p-c)/r; return length(q)-1.; }
float H, Ro; vec3 Co;
void lay(vec3 c, float h, float r, float k){ Co=mix(Co,c,k); H=mix(H,h,k); Ro=mix(Ro,r,k); }
/* bone: hard pale wall, spongy red marrow in the middle */
void bony(float d, float r, vec3 p){ float e=d/r, n=n3(p*260.); if(e>1.25) return; float in_=1.-smoothstep(.97,1.05,e);
  lay(vec3(.30,.02,.02), -.0022, .2, (1.-smoothstep(1.02,1.22,e))*.8);                       // dark gap where the meat pulls away
  lay(mix(vec3(.84,.74,.54), vec3(.66,.49,.31), n*.7), .0030, .32, in_); float m=1.-smoothstep(.5,.6,e+(n-.5)*.16);
  lay(mix(vec3(.50,.07,.05), vec3(.80,.38,.27), smoothstep(.35,.75,n3(p*520.))), .0004-.002*n, .22, m); }
void inside(vec3 p, float D){
  if(uKind>2.5) { p=(p-vec3(0.,-.145,.05))/vec3(.84,.78,.84)+vec3(0.,-.145,.05); D/=.82; }   // the small torso, looked up at full size
  /* muscle: bundles wrapped in pale sheets, with fibres running along the limb */
  vec3 q=p-uAxis*dot(p,uAxis)*.88; vec2 c=cells(q*46.+n3(p*30.)*.6); float fib=n3(q*330.)*.6+n3(q*760.)*.4, big=n3(p*17.);
  Co=mix(vec3(.30,.012,.016), vec3(.62,.075,.06), smoothstep(.2,.85,fib*.75+(1.-c.x)*.35)); Co=mix(Co, vec3(.42,.02,.03), big*.6); H=.0016*(1.-c.x)+.0007*fib; Ro=.24;
  lay(vec3(.86,.56,.47), .0002, .3, (1.-smoothstep(.015,.07,c.y))*.5);
  vec2 v=cells(p*21.+4.); lay(vec3(.90,.72,.44), .0012, .3, (1.-smoothstep(.0,.045,v.y))*smoothstep(.5,.62,n3(p*33.))*.7);   // seams of fat
  float ves=cells(q*15.+9.).x; lay(vec3(.66,.28,.30), .0014, .2, 1.-smoothstep(.10,.13,ves)); lay(vec3(.05,0.,.003), -.004, .1, 1.-smoothstep(.06,.08,ves));
  if(uKind>2.5) {                                                                             // trunk: a muscle wall round a packed cavity
    float wall=smoothstep(.040,.046,D); lay(vec3(.13,.006,.010)+.05*n3(p*60.), -.006, .12, wall); lay(vec3(.84,.60,.50), .0006, .25, smoothstep(.036,.040,D)*(1.-wall));
    float cav=smoothstep(.030,.036,D), s=sign(p.x), e, al=n3(p*210.);
    e=egg(p, vec3(0.,-.67,-.005), vec3(.178,.135,.145)); if(e<.0 && uGone[7]<.5) { vec3 w=p+.018*vec3(n3(p*22.),n3(p*22.+5.),n3(p*22.+9.)); vec2 g=cells(w*19.); float t=1.-smoothstep(.0,.12,g.y); lay(mix(vec3(.80,.43,.38), vec3(.68,.25,.24), n3(p*70.)), .007*(1.-g.x*g.x), .13, cav); lay(vec3(.25,.02,.03), -.005, .15, t*cav); float mid=1.-smoothstep(.16,.20,g.x); lay(vec3(.30,.17,.06), -.002, .2, mid*cav); lay(vec3(.90,.66,.58), .006, .15, (1.-smoothstep(.20,.24,g.x))*(1.-mid)*cav); }
    e=egg(p, vec3(s*.1,-.585,.115), vec3(.036,.056,.032)); if(e<.1 && uGone[s>0.?5:6]<.5) { lay(mix(vec3(.36,.05,.05), vec3(.60,.20,.17), smoothstep(-.55,-.35,e)), .004, .13, (1.-smoothstep(0.,.06,e))*cav); lay(vec3(.88,.74,.52), .003, .2, (1.-smoothstep(-.75,-.68,e))*cav); }
    e=egg(p, vec3(-.085,-.525,-.03), vec3(.078,.06,.07)); if(e<.1 && uGone[4]<.5) { lay(vec3(.86,.50,.43), .005, .14, (1.-smoothstep(0.,.05,e))*cav); lay(mix(vec3(.52,.22,.16), vec3(.72,.40,.30), smoothstep(.3,.7,n3(p*vec3(160.,40.,160.)))), -.002, .15, (1.-smoothstep(-.22,-.17,e))*cav); }
    e=egg(p, vec3(.055,-.505,-.005), vec3(.13,.056,.112)); if(e<.1 && uGone[3]<.5) lay(mix(vec3(.24,.03,.025), vec3(.38,.07,.05), n3(p*120.)), .005+.0006*al, .1, (1.-smoothstep(0.,.05,e))*cav);
    e=egg(p, vec3(s*.098,-.335,.04), vec3(.080,.135,.108)); if(e<.1 && uGone[s>0.?1:2]<.5) { lay(mix(vec3(.74,.30,.31), vec3(.90,.52,.50), al), .003+.0022*al, .2, (1.-smoothstep(0.,.05,e))*cav); float br=cells(p*26.).x; lay(vec3(.30,.03,.05), -.003, .14, (1.-smoothstep(.13,.17,br))*(1.-smoothstep(-.2,-.1,e))*cav); }
    e=egg(p, vec3(-.018,-.375,-.05), vec3(.062,.074,.058)); if(e<.1 && uGone[0]<.5) { lay(mix(vec3(.50,.03,.04), vec3(.72,.13,.11), n3(p*vec3(150.,60.,150.))), .006, .12, (1.-smoothstep(0.,.05,e))*cav); lay(vec3(.84,.66,.36), .0065, .2, (1.-smoothstep(.0,.04,abs(e+.06)))*step(.55,n3(p*50.))*cav); float ch=min(egg(p,vec3(-.040,-.365,-.05),vec3(.021,.030,.024)), egg(p,vec3(.008,-.375,-.05),vec3(.020,.034,.024))); lay(vec3(.07,0.,.004), -.007, .08, (1.-smoothstep(-.05,.1,ch))*cav); }
    float a=atan(p.x,p.z-.05), rb=9.; for(int i=0;i<6;i++){ float f=float(i), R=.172+.022*sin(f*.6), y=-.22-f*.052-abs(a)*.02; vec2 o=vec2(length(vec2(p.x/R,(p.z-.05)/(R*.90)))*R-R, p.y-y); rb=min(rb, length(o*vec2(1.25,.85))); } if(abs(a)<2.9) bony(rb, .0125, p);
  }
  if(uKind>1.5 && uKind<2.5) {                                                                // head: skull, brain, eyes, mouth
    float s=sign(p.x), e=egg(p, vec3(0.,.075,.055), vec3(.158,.142,.150));
    bony(abs(e-.055)*.15, .0115, p); if(e<0. && uGone[8]>.5) lay(vec3(.10,.004,.010)+.05*n3(p*70.), -.006, .1, 1.); else if(e<0.) { vec3 w=p+.02*vec3(n3(p*24.),n3(p*24.+5.),n3(p*24.+9.)); float fo=abs(sin(n3(w*19.)*21.+n3(w*52.)*3.)), groove=1.-smoothstep(.10,.42,fo), white=1.-smoothstep(-.30,-.20,e+.06*n3(p*40.)); lay(mix(vec3(.66,.33,.31), vec3(.76,.55,.47), white)*(.85+.3*n3(p*85.)), .006*(1.-groove)+.002*fo, .13, 1.); lay(vec3(.42,.06,.08), -.002, .12, groove*(1.-white*.7)); float mid=1.-smoothstep(.002,.005,abs(p.x)); lay(vec3(.30,.03,.05), -.004, .12, mid*.9); lay(vec3(.16,.02,.05), -.004, .1, 1.-smoothstep(0.,.12,egg(p,vec3(s*.030,.07,.05),vec3(.014,.026,.045)))); }
    e=egg(p, vec3(s*.073,.056,-.14), vec3(.058)); lay(vec3(.88,.84,.80), .003, .06, 1.-smoothstep(0.,.03,e)); lay(vec3(.62,.70,.72), .003, .03, 1.-smoothstep(-.14,-.10,e));
    e=egg(p, vec3(0.,-.118,-.145), vec3(.088,.019,.085)); lay(vec3(.09,.004,.008), -.008, .1, 1.-smoothstep(0.,.1,e)); e=egg(p, vec3(0.,-.128,-.12), vec3(.060,.017,.085)); lay(vec3(.78,.30,.30)*(.85+.3*n3(p*300.)), .004, .15, 1.-smoothstep(0.,.1,e));
    vec3 t=vec3(p.x, p.y+.118, p.z+.12); float arch=abs(length(t.xz/vec2(.088,.095))-1.)*.09; if(t.z<.03 && abs(t.y)<.022) { float tooth=smoothstep(.10,.2,abs(fract(atan(t.x,-t.z)*4.4)-.5)*2.); lay(vec3(.93,.90,.80), .005, .12, (1.-smoothstep(.009,.012,arch))*step(.0045,abs(t.y))*tooth); }
    lay(vec3(.12,.005,.01), -.006, .1, 1.-smoothstep(0.,.1,egg(p, vec3(s*.020,-.030,-.17), vec3(.011,.014,.075))));
  }
  if(uKind>1.5) { float w=bar(p, vec3(0.,-.05,-.005), vec3(0.,-.235,.012)), g=bar(p, vec3(0.,-.06,.032), vec3(0.,-.235,.042)); if(w<.03) { lay(vec3(.90,.78,.72), .004, .2, 1.-smoothstep(.022,.0235,w)); lay(vec3(.10,.004,.008), -.010, .1, 1.-smoothstep(.0155,.017,w)); } lay(vec3(.74,.34,.30), .002, .15, 1.-smoothstep(.011,.0125,g)); lay(vec3(.14,.01,.01), -.003, .12, 1.-smoothstep(.003,.005,g)); }
  for(int i=0;i<${BARS};i++) { if(uA[i].w<=0.) continue; bony(bar(p,uA[i].xyz,uB[i].xyz), uA[i].w, p); if(uB[i].w>.5) lay(vec3(.95,.88,.62), .002, .2, 1.-smoothstep(.0035,.0045,bar(p,uA[i].xyz,uB[i].xyz))); }
  /* the outside layers: yellow beads of fat, then the cut edge of the skin */
  float fd=.011+.007*n3(p*38.), gl=cells(p*130.).x; lay(mix(vec3(.93,.72,.33), vec3(.86,.55,.24), gl), .0026*(1.-gl), .22, 1.-smoothstep(fd-.0015,fd+.0015,D)); lay(mix(vec3(.80,.42,.36), vec3(.90,.66,.56), smoothstep(.001,.004,D)), .0016, .35, 1.-smoothstep(.0042,.0055,D));
  /* and blood over all of it */
  float w=smoothstep(.40,.66, n3(p*23.)*.6+n3(p*64.)*.3+n3(p*190.)*.1); Co=mix(Co*vec3(.86,.70,.66), Co*vec3(.40,.07,.07)+vec3(.05,0.,0.), w*.88); Ro=mix(Ro,.07,w); Co*=.90+.2*n3(p*420.);
}`;

export function insideMaterial(uGore, side = THREE.DoubleSide) {
  const u = { uGore, uGone: { value: new Float32Array(9) }, uKind: { value: 0 }, uAxis: { value: new THREE.Vector3(0, 1, 0) }, uA: { value: Array.from({ length: BARS }, V4) }, uB: { value: Array.from({ length: BARS }, V4) } }, m = new THREE.MeshStandardMaterial({ roughness: .2, side }); m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = 'attribute float aD; varying vec3 vO; varying float vD;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vD = aD;');
    s.fragmentShader = GLSL + '\n' + s.fragmentShader.replace('#include <color_fragment>', 'inside(vO, max(vD, 0.)); diffuseColor.rgb = Co;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = Ro;')
      .replace('#include <normal_fragment_maps>', `{ vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), R1 = cross(Y, normal), R2 = cross(normal, X); float det = dot(X, R1); vec3 g = sign(det) * (dFdx(H) * R1 + dFdy(H) * R2); normal = normalize(abs(det) * normal - g * 1.3); }`);
  };
  m.customProgramCacheKey = () => 'inside'; return m;
}
/** Point a material at one body part. near(a, b, r): is this bone anywhere near the face? */
export function setInside(m, kind, axis, bones, near, gone) {
  if (gone) m.userData.u.uGone.value = gone; const at = v => kind > 2.5 ? full(v.clone()) : v, fat = kind > 2.5 ? 1 / SMALL.r : 1;
  const u = m.userData.u, list = bones.filter(b => !b.rib && (!near || near(b))).slice(0, BARS); u.uKind.value = kind; u.uAxis.value.copy(axis || new THREE.Vector3(0, 1, 0));
  for (let i = 0; i < BARS; i++) { const b = list[i]; if (b) { const A = at(b.a), B = at(b.b); u.uA.value[i].set(A.x, A.y, A.z, b.r * fat); u.uB.value[i].set(B.x, B.y, B.z, b.cord ? 1 : 0); } else u.uA.value[i].set(0, 0, 0, 0); } return m;
}
