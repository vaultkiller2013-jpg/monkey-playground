// Shader pieces shared by everything, so the whole place sits in the same light, haze and glow.
export const LIGHT_RANGE = 6, SKY_RANGE = 2;
export const SUN = [-.7958, .4377, .4178];
export const common = /* glsl */`
#ifdef TONE_MAPPING
#define THIN .3
#else
#define THIN 1.
#endif
#include <common>
#define SUN vec3(${SUN.join(',')})
uniform sampler2D tSky; uniform float uTime, uGlow; uniform vec3 uHaze; uniform float uHazeK;
vec3 skyRaw(vec3 d){ float u=atan(d.z,d.x)*.15915494; u-=floor(u); return textureLod(tSky,vec2(u,asin(clamp(d.y,.006,1.))*.63661977),0.).rgb*${SKY_RANGE.toFixed(1)}; }
vec3 skyMap(vec3 d){ vec3 c=skyRaw(d); float l=dot(c,vec3(.3,.5,.2)); return max(mix(vec3(l),c,1.5),0.)*vec3(1.10,1.10,1.13); }
vec3 airColor(vec3 d){ float c=max(dot(normalize(vec3(d.x,max(d.y,0.),d.z)),SUN),0.); return mix(vec3(.74,.88,.95),vec3(1.30,.98,.70),.25+.75*c*c); }
vec3 air(vec3 c, vec3 d, float l){ float f=1.-exp(-l*.0011-l*l*.0000011); c=mix(c,airColor(d),f); return c+uHaze*(1.-exp(-l*uHazeK)); }
// the slight glow: edges facing away from you soften into warm light
vec3 glowRim(vec3 c, float nv, vec3 tint){ float r=1.-nv; return c+uGlow*tint*(r*r*r*.20+.018)*(.35+dot(c,vec3(.333))); }
vec3 boxed(vec3 p, vec3 r, vec3 lo, vec3 hi, vec3 o){ vec3 a=(lo-p)/r,b=(hi-p)/r,m=max(a,b); float t=max(min(min(m.x,m.y),m.z),0.); return p+r*t-o; }
`;
export const out = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

// A warm film response: soft shoulder, gentle contrast, colors stay rich.
import { ShaderChunk } from './lib/three.min.js';
const was = ShaderChunk.tonemapping_pars_fragment; ShaderChunk.tonemapping_pars_fragment = was.replace(/vec3 CustomToneMapping\s*\(\s*vec3 color\s*\)\s*{[^}]*}/, `vec3 CustomToneMapping( vec3 color ) { vec3 x=max(color*toneMappingExposure,0.); vec3 a=x*.66; a=clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.); vec3 b=1.-exp(-x*1.12); vec3 c=mix(a,b,.45); float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,1.06); return clamp(c*vec3(1.015,.99,1.)+vec3(.006,.005,.006),0.,1.); }`);
if (ShaderChunk.tonemapping_pars_fragment === was) console.warn('film curve was not installed');
