// Shader pieces shared by everything, so the whole place sits in the same light, haze and glow.
export const LIGHT_RANGE = 6, SKY_RANGE = 2;
export const common = /* glsl */`
#ifdef TONE_MAPPING
#define THIN .3
#else
#define THIN 1.
#endif
#include <common>
#define SUN uSunD
uniform vec3 uSunD,uSunC,uDisc,uAirA,uAirB; uniform float uFull,uSat,uAirK;
uniform sampler2D tSky; uniform float uTime, uGlow; uniform vec3 uHaze; uniform float uHazeK;
vec3 skyRaw(vec3 d){ float u=atan(d.z,d.x)*.15915494; u-=floor(u); return textureLod(tSky,vec2(u,mix(asin(clamp(d.y,.006,1.))*.63661977,.5+asin(clamp(d.y,-1.,1.))*.31830989,uFull)),0.).rgb*${SKY_RANGE.toFixed(1)}; }
vec3 skyMap(vec3 d){ vec3 c=skyRaw(d); float l=dot(c,vec3(.3,.5,.2)); return max(mix(vec3(l),c,uSat),0.)*mix(vec3(1.13,1.08,1.14),vec3(1.),uFull); }
vec3 airColor(vec3 d){ float c=max(dot(normalize(vec3(d.x,max(d.y,0.),d.z)),SUN),0.); return mix(uAirA,uAirB,.25+.75*c*c); }
vec3 air(vec3 c, vec3 d, float l){ float f=1.-exp(-l*uAirK-l*l*.0000011); c=mix(c,airColor(d),f); return c+uHaze*(1.-exp(-l*uHazeK)); }
// the glow: edges facing away from you soften into warm light, and bright things spill a little
vec3 glowRim(vec3 c, float nv, vec3 tint){ float r=1.-nv; float l=dot(c,vec3(.333)); return c+uGlow*tint*((r*r*r*.17+.016)*(.35+l)+c*smoothstep(.55,1.8,l)*.10); }
#ifdef FIRE
uniform vec4 uFire,uTorch; uniform vec3 uTorchD;
vec3 fireAt(vec3 P,vec3 N){ vec3 s=vec3(0.); if(uFire.w>.001){ vec3 d=uFire.xyz-P; float l=length(d); s+=vec3(1.,.40,.11)*uFire.w*(.2+.8*max(dot(N,d/l),0.))/(1.+l*l*.10)*smoothstep(34.,18.,l); } if(uTorch.w>.001){ vec3 d=P-uTorch.xyz; float l=length(d); d/=l; float c=dot(d,uTorchD); s+=vec3(1.,.93,.78)*uTorch.w*(smoothstep(.86,.97,c)+.10*smoothstep(.4,.95,c))*(.15+.85*max(dot(N,-d),0.))/(1.+l*l*.018); } return s; }
#endif
vec3 boxed(vec3 p, vec3 r, vec3 lo, vec3 hi, vec3 o){ vec3 a=(lo-p)/r,b=(hi-p)/r,m=max(a,b); float t=max(min(min(m.x,m.y),m.z),0.); return p+r*t-o; }
`;
export const out = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

// for light that is added on top: nothing stays truly nothing, so no faint squares around it
export const outAdd = `
{ float much=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb*=smoothstep(0.,.045,much); }
`;

// A warm film response: soft shoulder, gentle contrast, colors stay rich.
import { ShaderChunk } from './lib/three.min.js';
const was = ShaderChunk.tonemapping_pars_fragment; ShaderChunk.tonemapping_pars_fragment = was.replace(/vec3 CustomToneMapping\s*\(\s*vec3 color\s*\)\s*{[^}]*}/, `vec3 CustomToneMapping( vec3 color ) { vec3 x=max(color*toneMappingExposure,0.); vec3 a=x*.66; a=clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.); vec3 b=1.-exp(-x*1.12); vec3 c=mix(a,b,.45); float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,1.06); return clamp(c*vec3(1.015,.99,1.)+vec3(.006,.005,.006),0.,1.); }`);
if (ShaderChunk.tonemapping_pars_fragment === was) console.warn('film curve was not installed');
