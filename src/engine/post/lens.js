import * as THREE from 'three';
import { buffer, draw, pass } from './screen.js';
import { AIR_GLSL } from './air.js';

/* ---------- the story's lens: a shallow focus for close shots ----------
   Half-size. The first pass writes the finished light with its distance out of focus in alpha; the second gathers a disc
   of samples, so a lantern behind a face opens into a round, soft coin of light. */
export const LENS_GLSL = /* glsl */ `
uniform vec2 uZ; uniform vec3 uLens; /* focus distance, strength, radius in half-size pixels */
float metres(float d){ return uZ.x/(uZ.y-d); }
/* -1 fully soft in front … 0 sharp … 1 fully soft behind. A little slack around the subject keeps a whole face sharp */
float soft(float z){ float k = (z-uLens.x)/z; k = sign(k)*max(abs(k)-.16, 0.0)*1.3; return clamp(k < 0.0 ? k*.4 : k, -1.0, 1.0)*uLens.y; }`;

const TAKE = /* glsl */ `
uniform sampler2D tMap, tDepth; out vec4 o;
${AIR_GLSL}
${LENS_GLSL}
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float z = metres(texelFetch(tDepth, min(p*2, textureSize(tDepth,0)-1), 0).r);
  vec3 c = clamp(texture(tMap, vUv).rgb, vec3(0.0), vec3(24.0)); o = vec4(inAir(c, z, texelFetch(tAir, p, 0)), soft(z)); }`;

const GATHER = /* glsl */ `
uniform sampler2D tMap; uniform vec3 uLens; uniform vec2 uTexel; out vec4 o;
void main(){
  vec4 me = texture(tMap, vUv); float R = uLens.z, mine = abs(me.a)*R; vec3 s = me.rgb; float w = 1.0, front = 0.0;
  float a = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); mat2 g = mat2(-.7373688,.6754903,-.6754903,-.7373688); vec2 d = vec2(cos(a), sin(a));
  for (int i = 0; i < 26; i++) {
    d = g*d; float r = sqrt((float(i)+.5)/26.0)*R; vec4 t = texture(tMap, vUv+d*r*uTexel); float theirs = abs(t.a)*R;
    /* something sharp never bleeds into the blur around it; something soft in front does spill over what is behind */
    float k = clamp((t.a < me.a-.02 ? theirs : min(theirs, mine+.75))-r+1.0, 0.0, 1.0); k *= 1.0/(1.0+.12*max(t.r,max(t.g,t.b)))+.25*t.a*t.a; s += t.rgb*k; w += k;
    if (t.a < 0.0) front += clamp(theirs-r+1.0, 0.0, 1.0);
  }
  o = vec4(s/w, clamp(front/13.0, 0.0, 1.0));
}`;

const slot = () => ({ value: null });
let take = null;
const gather = pass(GATHER, {
  tMap: slot(),
  uLens: { value: new THREE.Vector3() },
  uTexel: { value: new THREE.Vector2() }
});

export class Lens {
  constructor(w, h, shared) {
    const W = Math.ceil(w / 2),
      H = Math.ceil(h / 2);
    this.a = buffer(W, H);
    this.b = buffer(W, H);
    take ||= pass(TAKE, shared);
    gather.uniforms.uLens = shared.uLens;
  }
  get texture() {
    return this.b.texture;
  }
  draw() {
    draw(take, this.a);
    gather.uniforms.tMap.value = this.a.texture;
    gather.uniforms.uTexel.value.set(1 / this.a.width, 1 / this.a.height);
    draw(gather, this.b);
  }
  dispose() {
    this.a.dispose();
    this.b.dispose();
  }
}
