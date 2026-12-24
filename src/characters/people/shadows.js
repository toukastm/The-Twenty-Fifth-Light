/* What ties people to the snow: a dark touch under the feet, a long soft shadow away from the moon and, close to a lit
   lamp, a second one away from the lamp. One instanced draw for everybody. (The moon's own shadow map is refreshed only
   now and then, too seldom for anything that walks.) */
import * as THREE from 'three';
import { late } from '../../core/late.js';
import { hyp } from '../../core/kit.js';
import { scene } from '../../world/map.js';
import { MOON_DIR, moonL, sources } from '../../engine/lighting.js';

const MOST = 224,
  flat = hyp(MOON_DIR.x, MOON_DIR.z) || 1,
  AX = -MOON_DIR.x / flat,
  AZ = -MOON_DIR.z / flat,
  STRETCH = Math.min(2.2, (flat / Math.max(0.2, MOON_DIR.y)) * 0.92);
const geo = new THREE.InstancedBufferGeometry();
geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0, 1, 1, 0, 1], 3));
geo.setIndex([0, 2, 1, 1, 2, 3]);
/* x, y, z, size of the person · width, depth and strength of the touch · where the shadow falls, how far, how dark */
const list = name => {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute(name, a);
  return a;
};
const at = list('aAt'),
  how = list('aHow'),
  cast = list('aCast');
geo.instanceCount = 0;
const mat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -6,
  uniforms: { uFog: { value: 0.0054 } },
  vertexShader: /* glsl */ `
    attribute vec4 aAt, aHow, aCast;
    varying vec2 vP;
    varying vec3 vHow;
    varying vec3 vCast;
    varying float vDeep;
    void main() {
      bool falls = aCast.w > 0.0;
      vec2 along = falls ? aCast.xy : vec2(0.0, 1.0), across = vec2(along.y, -along.x);
      float len = falls ? aCast.z + 0.2 : aHow.y;
      vP = vec2(position.x * max(aHow.x, falls ? 0.55 * aAt.w : 0.0), mix(-aHow.y, len, position.z));
      vec2 q = aAt.xz + across * vP.x + along * vP.y;
      vHow = aHow.xyz;
      vCast = vec3(aAt.w, aCast.zw);
      vec4 view = viewMatrix * vec4(q.x, aAt.y, q.y, 1.0);
      vDeep = -view.z;
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uFog;
    varying vec2 vP;
    varying vec3 vHow;
    varying vec3 vCast;
    varying float vDeep;
    void main() {
      vec2 t = vP / vHow.xy;
      float touch = exp(-dot(t, t) * 3.4) * vHow.z, shade = 0.0;
      if (vCast.z > 0.0) {
        float k = vP.y / vCast.y, soft = 0.05 + 0.13 * k;
        /* legs and coat, shoulders, head */
        float w = vCast.x * mix(mix(0.27, 0.21, smoothstep(0.1, 0.55, k)), 0.225, smoothstep(0.66, 0.82, k)), d = abs(vP.x);
        shade = (1.0 - smoothstep(w - soft, w + soft, d)) * smoothstep(-0.06, 0.05, k) * (1.0 - smoothstep(1.0 - soft * 1.6, 1.0, k + 0.35 * d * d / (w * w) * smoothstep(0.7, 1.0, k)));
        shade *= mix(1.0, 0.4, k) * vCast.z;
      }
      float a = (1.0 - (1.0 - touch) * (1.0 - shade)) * exp(-vDeep * vDeep * uFog * uFog);
      if (a < 0.004) discard;
      gl_FragColor = vec4(vec3(0.016, 0.018, 0.052), a);
      #include <colorspace_fragment>
    }`
});
const mesh = new THREE.Mesh(geo, mat);
mesh.name = 'shadows of people';
mesh.frustumCulled = false;
mesh.renderOrder = 1;
scene.add(mesh);

let n = 0;
export function shadowsBegin() {
  n = 0;
}
function put(x, y, z, size, w, d, touch, dx, dz, len, dark) {
  if (n >= MOST) return;
  const i = n++ * 4,
    a = at.array,
    b = how.array,
    c = cast.array;
  a[i] = x;
  a[i + 1] = y;
  a[i + 2] = z;
  a[i + 3] = size;
  b[i] = w;
  b[i + 1] = d;
  b[i + 2] = touch;
  c[i] = dx;
  c[i + 1] = dz;
  c[i + 2] = len;
  c[i + 3] = dark;
}
/* a person at (x, y, z); up says how high they are off the ground. close: near enough for the shadow of a lamp */
export function shadowOf(x, y, z, size, up, outdoors, close) {
  const k = 1 / (1 + up * 0.9),
    moon = outdoors ? Math.min(1, moonL.intensity / 1.48) * 0.42 * k : 0;
  put(x, y, z, size * k, 0.42 * size, 0.4 * size, 0.62 * k, AX, AZ, STRETCH * 1.9 * size, moon);
  if (!close || !outdoors) return;
  let best = null,
    most = 0.12;
  for (let i = 0; i < sources.length && i < 8; i++) {
    const s = sources[i];
    if (s.kind !== 'lamp') continue;
    const d = hyp(x - s.p.x, z - s.p.z),
      lit = Math.max(late.MOOD.lamp, s.on || 0) * Math.max(0, 1 - d / 9);
    if (lit > most) {
      most = lit;
      best = s;
    }
  }
  if (!best) return;
  const dx = x - best.p.x,
    dz = z - best.p.z,
    d = hyp(dx, dz) || 1,
    tall = 1.9 * size;
  put(
    x,
    y + 0.002,
    z,
    size * k,
    0.3,
    0.1,
    0,
    dx / d,
    dz / d,
    Math.min(4.5, 0.25 + (tall * d) / Math.max(0.8, best.p.y - y - tall)),
    most * 0.5 * k
  );
}
/* anything else that stands on the snow */
export const shadowBlot = (x, y, z, w, d) => put(x, y, z, 1, w, d, 0.5, 0, 1, 0, 0);
export function shadowsEnd() {
  geo.instanceCount = n;
  at.needsUpdate = how.needsUpdate = cast.needsUpdate = n > 0;
  mat.uniforms.uFog.value = scene.fog ? scene.fog.density : 0;
}
