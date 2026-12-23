import { pass } from './screen.js';
import { FILM_GLSL } from './film.js';
import { AIR_GLSL } from './air.js';
import { LENS_GLSL } from './lens.js';

/* ---------- developing the negative: light → picture ---------- */
const DEVELOP = /* glsl */ `
uniform sampler2D tMap, tBloom, tDepth, tLens; uniform float uExposure, uBloom, uSeed; uniform vec2 uFull; out vec4 o;
${FILM_GLSL}
#ifdef AIR
${AIR_GLSL}
#endif
#if defined(AIR) || defined(LENS)
${LENS_GLSL}
#endif
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec3 c = max(texelFetch(tMap, p, 0).rgb, vec3(0.0));
  #ifdef AIR
    float z = metres(texelFetch(tDepth, p, 0).r); c = inAir(c, z, airAt(gl_FragCoord.xy, z));
  #endif
  #ifdef LENS
    vec4 blurred = texture(tLens, vUv); c = mix(c, blurred.rgb, max(smoothstep(.35, 1.6, abs(soft(z))*uLens.z), smoothstep(.05, .7, blurred.a)));
  #endif
  c += texture(tBloom, vUv).rgb*uBloom;
  vec2 e = vUv-.5; e.x *= mix(1.0, uFull.x/uFull.y, .35); float edge = dot(e, e); c *= mix(vec3(1.0), vec3(.62,.64,.74), smoothstep(.12, .62, edge)*.8);
  c = film(c*uExposure);
  c = mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-.055, step(.0031308, c));
  /* grain is strongest in the half-tones; under it, a triangular dither of one step hides the bands in the sky */
  float n = hash(gl_FragCoord.xy+uSeed)-.5, m = hash(gl_FragCoord.yx+uSeed*1.7+91.0)-.5, l = dot(c, vec3(.299,.587,.114));
  c += n*.018*(.35+l*(1.0-l)*2.2)*smoothstep(0.0,.06,l)+(n+m)/255.0;
  o = vec4(c, 1.0);
}`;
export const developer = (uniforms, defines) => pass(DEVELOP, uniforms, defines);
