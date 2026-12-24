import * as THREE from 'three';
import { buffer, draw, pass } from './screen.js';

/* ---------- bloom: only what is brighter than sunlit paper glows ----------
   A chain of ever smaller copies, each blurred a little, then added back together from the smallest up. Wide, soft, and
   cheap: everything after the first copy is smaller than a sixteenth of the picture. */

/* The first copy also decides what glows. Averages are weighted against single brilliant pixels, or every glint on the
   snow would become a flickering ball of light. */
const FIRST = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uKnee; out vec4 o;
vec3 tap(vec2 d){ return clamp(texture(tMap, vUv+d*uTexel).rgb, vec3(0.0), vec3(48.0)); }
vec4 calm(vec3 c){ float w = 1.0/(1.0+.3*max(c.r,max(c.g,c.b))); return vec4(c*w, w); }
void main(){
  vec4 s = calm(tap(vec2(0.0)))*.25;
  #ifdef FINE
  s += (calm(tap(vec2(-1.0,-1.0)))+calm(tap(vec2(1.0,-1.0)))+calm(tap(vec2(-1.0,1.0)))+calm(tap(vec2(1.0,1.0))))*.125;
  #endif
  s += (calm(tap(vec2(-2.0,0.0)))+calm(tap(vec2(2.0,0.0)))+calm(tap(vec2(0.0,-2.0)))+calm(tap(vec2(0.0,2.0))))*.0625;
  vec3 c = s.rgb/s.a; float l = max(c.r, max(c.g, c.b)), k = clamp(l-uKnee*.5, 0.0, uKnee);
  o = vec4(c*max(k*k/(2.0*uKnee), l-uKnee)/max(l, 1e-4), 1.0);
}`;
const DOWN = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; out vec4 o;
void main(){ vec2 d = uTexel; o = texture(tMap, vUv)*.5+(texture(tMap, vUv-d)+texture(tMap, vUv+d)+texture(tMap, vUv+vec2(d.x,-d.y))+texture(tMap, vUv+vec2(-d.x,d.y)))*.125; }`;
const UP = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uGain; out vec4 o;
void main(){ vec2 d = uTexel; vec3 c = texture(tMap, vUv).rgb*4.0;
  c += (texture(tMap, vUv+vec2(d.x,0.0))+texture(tMap, vUv-vec2(d.x,0.0))+texture(tMap, vUv+vec2(0.0,d.y))+texture(tMap, vUv-vec2(0.0,d.y))).rgb*2.0;
  c += (texture(tMap, vUv+d)+texture(tMap, vUv-d)+texture(tMap, vUv+vec2(d.x,-d.y))+texture(tMap, vUv+vec2(-d.x,d.y))).rgb;
  o = vec4(c*uGain/16.0, 1.0); }`;

const slot = () => ({ value: null }),
  texel = () => ({ value: new THREE.Vector2() });
const first = pass(FIRST, { tMap: slot(), uTexel: texel(), uKnee: { value: 1.15 } }, { FINE: 1 }),
  firstLean = pass(FIRST, { tMap: first.uniforms.tMap, uTexel: first.uniforms.uTexel, uKnee: first.uniforms.uKnee }),
  down = pass(DOWN, { tMap: slot(), uTexel: texel() }),
  up = pass(
    UP,
    { tMap: slot(), uTexel: texel(), uGain: { value: 1 } },
    {},
    { transparent: true, blending: THREE.AdditiveBlending }
  );

export class Bloom {
  /* `start` is the first copy's share of the picture's width: 2 = half, 4 = a quarter */
  constructor(w, h, start, levels) {
    this.lean = start > 2;
    this.chain = [];
    for (let i = 0, k = start; i < levels && Math.min(w, h) / k >= 6; i++, k *= 2)
      this.chain.push(buffer(Math.ceil(w / k), Math.ceil(h / k)));
  }
  get texture() {
    return this.chain[0].texture;
  }
  draw(source, w, h) {
    const c = this.chain,
      m = this.lean ? firstLean : first;
    m.uniforms.tMap.value = source;
    m.uniforms.uTexel.value.set(1 / w, 1 / h).multiplyScalar(this.lean ? 1.5 : 1);
    draw(m, c[0]);
    for (let i = 1; i < c.length; i++) {
      down.uniforms.tMap.value = c[i - 1].texture;
      down.uniforms.uTexel.value.set(1 / c[i - 1].width, 1 / c[i - 1].height);
      draw(down, c[i]);
    }
    for (let i = c.length - 1; i > 0; i--) {
      up.uniforms.tMap.value = c[i].texture;
      up.uniforms.uTexel.value.set(1 / c[i].width, 1 / c[i].height);
      /* a little less at each larger size keeps the core tight and the veil wide */
      up.uniforms.uGain.value = 0.86;
      draw(up, c[i - 1]);
    }
  }
  dispose() {
    for (const t of this.chain) t.dispose();
  }
}
