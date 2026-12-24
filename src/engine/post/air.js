import * as THREE from 'three';
import { buffer, draw, pass } from './screen.js';

/* ---------- contact and air: one half-size picture that holds what the materials cannot know ----------
   alpha: how open each point is to the sky (horizon-based ambient occlusion);
   rgb:   lamplight and moonlight caught by the snowy air between the lens and that point.
   Both are smooth, so they share the noise, the blur and the edge-aware upsample. */
export const MAX_LAMPS = 10;

/* depth in metres, one texel in four. Exact texels, never averages: an average of a lamp post and the hill behind it is
   a place where nothing stands */
const NEAR_FAR = /* glsl */ `
uniform sampler2D tDepth; uniform vec2 uZ; out vec4 o;
void main(){ float d = texelFetch(tDepth, min(ivec2(gl_FragCoord.xy)*2, textureSize(tDepth,0)-1), 0).r; o = vec4(uZ.x/(uZ.y-d), 0.0, 0.0, 1.0); }`;

const LOOK = /* glsl */ `
uniform sampler2D tZ; uniform vec2 uFull, uTan; uniform float uPx, uFar, uTime;
uniform vec4 uLamp[LAMPS]; uniform vec3 uLampC[LAMPS]; uniform int uLamps;
uniform vec3 uUp, uMoonV, uMistC, uMoonC; uniform float uMist, uCamY, uFog;
out vec4 o;
const float PI = 3.14159265, HALF_PI = 1.57079633;
ivec2 last;
vec3 at(ivec2 p){ p = clamp(p, ivec2(0), last); float z = texelFetch(tZ, p, 0).r; return vec3(((vec2(p)*2.0+.5)/uFull*2.0-1.0)*uTan*z, -z); }

float open(ivec2 p, vec3 P){
  vec3 l = at(p-ivec2(1,0)), r = at(p+ivec2(1,0)), d = at(p-ivec2(0,1)), u = at(p+ivec2(0,1));
  vec3 dx = p.x == last.x || (p.x > 0 && abs(l.z-P.z) < abs(r.z-P.z)) ? P-l : r-P, dy = p.y == last.y || (p.y > 0 && abs(d.z-P.z) < abs(u.z-P.z)) ? P-d : u-P;
  vec3 N = normalize(cross(dx, dy)); P *= .9985; vec3 V = normalize(-P);
  float turn = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))), step0 = fract(turn*7.0+.618*float((p.x&1)+2*(p.y&1))), sum = 0.0;
  for (int s = 0; s < 2; s++) {
    /* two scales at once: boots and parcels in one direction, eaves and walls in the other. The blur mixes them */
    float R = s == 0 ? .5 : 2.1, reach = min(R*uPx/-P.z, 72.0);
    if (reach < 1.2) { sum += 1.0; continue; }
    float a = (float(s)+turn)*HALF_PI; vec2 w = vec2(cos(a), sin(a));
    vec3 D = vec3(w, 0.0), ortho = D-dot(D,V)*V, axis = normalize(cross(ortho, V)), nP = N-axis*dot(N,axis);
    float nL = length(nP)+1e-5, cosN = clamp(dot(nP,V)/nL, 0.0, 1.0), n = sign(dot(ortho,nP))*acos(cosN);
    float low0 = cos(n+HALF_PI), low1 = cos(n-HALF_PI), h0 = low0, h1 = low1;
    for (int j = 0; j < STEPS; j++) {
      float t = (float(j)+step0)/float(STEPS); vec2 q = w*(1.0+t*t*reach); ivec2 k = ivec2(round(q)), pa = p+k, pb = p-k;
      vec3 A = at(pa)-P, B = at(pb)-P; float da = length(A)+1e-5, db = length(B)+1e-5;
      float ha = mix(low0, dot(A,V)/da, clamp(1.6-1.6*da/R, 0.0, 1.0)), hb = mix(low1, dot(B,V)/db, clamp(1.6-1.6*db/R, 0.0, 1.0));
      /* beyond the frame nothing is known, so nothing is claimed */
      if (clamp(pa, ivec2(0), last) != pa) ha = low0; if (clamp(pb, ivec2(0), last) != pb) hb = low1;
      /* a thin thing in front hides less than a wall would: let the horizon sink again behind it */
      h0 = ha > h0 ? ha : mix(h0, ha, .18); h1 = hb > h1 ? hb : mix(h1, hb, .18);
    }
    float a0 = -acos(clamp(h1,-1.0,1.0)), a1 = acos(clamp(h0,-1.0,1.0)), sn = sin(n);
    sum += nL*.25*((cosN+2.0*a0*sn-cos(2.0*a0-n))+(cosN+2.0*a1*sn-cos(2.0*a1-n)));
  }
  return clamp(sum*.5, 0.0, 1.0);
}

/* light scattered towards the eye along the whole ray, in closed form: no marching, no noise */
vec3 air(vec3 P){
  float len = min(length(P), 420.0); vec3 rd = normalize(P), sum = vec3(0.0);
  for (int i = 0; i < LAMPS; i++) {
    if (i >= uLamps) break;
    vec3 L = uLamp[i].xyz; float R = uLamp[i].w, b = dot(rd, L), h2 = dot(L,L)-b*b, h = sqrt(max(h2, 0.0)+.05), rim = 1.0-h/R;
    if (rim <= 0.0) continue;
    /* the lantern's roof throws the light down and outwards: above it the air stays dark */
    vec3 side = rd*clamp(b, 0.0, len)-L; float fall = dot(side, uUp)/(length(side)+.12), cone = mix(1.25, .3, smoothstep(-.35, .75, fall));
    float glow = (atan((len-b)/h)+atan(b/h))/(h+.18);
    sum += uLampC[i]*glow*rim*rim*cone*exp(-uFog*uFog*b*b);
  }
  if (uMist > 0.0) {
    /* a knee-deep mist of blown snow, silver towards the moon */
    float dy = dot(rd, uUp), k = dy/5.5; k = abs(k) < 1e-4 ? 1e-4 : k;
    float depth = exp(-max(uCamY, 0.0)/5.5)*(1.0-exp(-clamp(len*k, -30.0, 30.0)))/k, c = dot(rd, uMoonV), hg = .64/pow(1.36-1.2*c, 1.5);
    sum += (1.0-exp(-uMist*max(depth, 0.0)))*(uMistC+uMoonC*hg);
  }
  return sum;
}
void main(){
  last = ivec2(uFull*.5+.5)-1; ivec2 p = ivec2(gl_FragCoord.xy); vec3 P = at(p); float far = 1.0-smoothstep(uFar*.55, uFar, -P.z);
  o = vec4(air(P), far > 0.0 ? mix(1.0, open(p, P), far) : 1.0);
}`;

const BLUR = /* glsl */ `
uniform sampler2D tMap, tZ; uniform ivec2 uDir; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(tZ,0)-1; float z = texelFetch(tZ,p,0).r;
  float za = texelFetch(tZ,clamp(p-uDir,ivec2(0),m),0).r, zb = texelFetch(tZ,clamp(p+uDir,ivec2(0),m),0).r, slope = abs(za-z) < abs(zb-z) ? z-za : zb-z;
  vec4 s = texelFetch(tMap,p,0); float w = 1.0;
  for (int i = -3; i <= 3; i++) { if (i == 0) continue; ivec2 q = clamp(p+uDir*i, ivec2(0), m); float e = abs(texelFetch(tZ,q,0).r-z-slope*float(i));
    float k = exp(-float(i*i)*.16-e*22.0/(.35+z*.06)); s += texelFetch(tMap,q,0)*k; w += k; }
  o = s/w;
}`;

const slot = () => ({ value: null }),
  v2 = () => ({ value: new THREE.Vector2() }),
  v3 = () => ({ value: new THREE.Vector3() });
export const AIR_U = {
  tZ: slot(),
  uFull: v2(),
  uTan: v2(),
  uPx: { value: 1 },
  uFar: { value: 90 },
  uTime: { value: 0 },
  uLamp: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4()) },
  uLampC: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector3()) },
  uLamps: { value: 0 },
  uUp: v3(),
  uMoonV: v3(),
  uMistC: v3(),
  uMoonC: v3(),
  uMist: { value: 0 },
  uCamY: { value: 0 },
  uFog: { value: 0 }
};
const metres = pass(NEAR_FAR, { tDepth: slot(), uZ: v2() }),
  look = pass(LOOK, AIR_U, { STEPS: 4, LAMPS: MAX_LAMPS }),
  lookLean = pass(LOOK, AIR_U, { STEPS: 3, LAMPS: MAX_LAMPS }),
  blur = pass(BLUR, { tMap: slot(), tZ: AIR_U.tZ, uDir: v2() });

export class Air {
  constructor(w, h, lean) {
    const W = Math.ceil(w / 2),
      H = Math.ceil(h / 2),
      sharp = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.lean = lean;
    this.z = buffer(W, H, { ...sharp, type: THREE.FloatType, format: THREE.RedFormat });
    this.a = buffer(W, H, sharp);
    this.b = buffer(W, H, sharp);
  }
  get texture() {
    return this.a.texture;
  }
  draw(depth, zPair, camera, w, h) {
    const p = camera.projectionMatrix.elements;
    metres.uniforms.tDepth.value = depth;
    metres.uniforms.uZ.value.copy(zPair);
    draw(metres, this.z);
    AIR_U.tZ.value = this.z.texture;
    AIR_U.uFull.value.set(w, h);
    AIR_U.uTan.value.set(1 / p[0], 1 / p[5]);
    AIR_U.uPx.value = h * 0.25 * p[5];
    draw(this.lean ? lookLean : look, this.a);
    blur.uniforms.tMap.value = this.a.texture;
    blur.uniforms.uDir.value.set(1, 0);
    draw(blur, this.b);
    blur.uniforms.tMap.value = this.b.texture;
    blur.uniforms.uDir.value.set(0, 1);
    draw(blur, this.a);
  }
  dispose() {
    this.z.dispose();
    this.a.dispose();
    this.b.dispose();
  }
}

/* How that picture is laid over the lit one. Fog is light that never touched the surface, and lamps and panes make their
   own, so neither is dimmed. Snow bounces light into its own hollows: they turn blue-violet, not grey. */
export const AIR_GLSL = /* glsl */ `
uniform sampler2D tAir, tZ; uniform vec3 uFogC; uniform float uFogD, uDeep;
vec4 airAt(vec2 frag, float z){
  vec2 q = (frag-.5)*.5, f = fract(q); ivec2 p = ivec2(floor(q)), m = textureSize(tZ,0)-1; vec4 s = vec4(0.0); float w = 0.0;
  for (int i = 0; i < 4; i++) { ivec2 d = ivec2(i&1, i>>1), c = clamp(p+d, ivec2(0), m); vec2 b = mix(1.0-f, f, vec2(d));
    float k = (b.x*b.y+.02)/(.004+abs(texelFetch(tZ,c,0).r-z)/z); s += texelFetch(tAir,c,0)*k; w += k; }
  return s/w;
}
vec3 inAir(vec3 c, float z, vec4 a){
  float clear = exp(-uFogD*uFogD*z*z), l = max(c.r, max(c.g, c.b));
  vec3 body = max(c-uFogC*(1.0-clear), vec3(0.0)), shade = pow(vec3(a.a), vec3(1.2,1.25,.95)*uDeep);
  return c-body*(1.0-shade)*(1.0-smoothstep(1.1, 2.6, l))+a.rgb;
}`;
