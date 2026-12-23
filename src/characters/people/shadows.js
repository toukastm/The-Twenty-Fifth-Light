/* What ties people to the snow: a dark touch under the feet and a long soft shadow away from the moon. One instanced draw
   for everybody. (The moon's own shadow map is refreshed only now and then, too seldom for anything that walks.) */
import * as THREE from 'three';
import { scene } from '../../world/map.js';
import { MOON_DIR, moonL } from '../../engine/lighting.js';

const MOST = 176,
  flat = Math.hypot(MOON_DIR.x, MOON_DIR.z) || 1,
  AX = -MOON_DIR.x / flat,
  AZ = -MOON_DIR.z / flat,
  STRETCH = Math.min(2.2, (flat / Math.max(0.2, MOON_DIR.y)) * 0.92);
const geo = new THREE.InstancedBufferGeometry();
geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0, 1, 1, 0, 1], 3));
geo.setIndex([0, 2, 1, 1, 2, 3]);
/* x, y, z, size of the person · width and depth of the touch, how much moonlight falls here, how faint */
const at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage),
  how = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
geo.setAttribute('aAt', at);
geo.setAttribute('aHow', how);
geo.instanceCount = 0;
const mat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uFog: { value: 0.0054 }, uDir: { value: new THREE.Vector2(AX, AZ) }, uLong: { value: STRETCH } },
  vertexShader: /* glsl */ `
    attribute vec4 aAt, aHow;
    uniform vec2 uDir;
    uniform float uLong;
    varying vec2 vP;
    varying vec4 vHow;
    varying float vSize, vDeep;
    void main() {
      float len = aHow.z > 0.0 ? uLong * 1.9 * aAt.w : aHow.y;
      vec2 across = aHow.z > 0.0 ? vec2(uDir.y, -uDir.x) : vec2(1.0, 0.0);
      vec2 along = aHow.z > 0.0 ? uDir : vec2(0.0, 1.0);
      vP = vec2(position.x * max(aHow.x, 0.55 * aAt.w), mix(-aHow.y, len + 0.2, position.z));
      vec2 q = aAt.xz + across * vP.x + along * vP.y;
      vHow = aHow;
      vSize = aAt.w;
      vec4 view = viewMatrix * vec4(q.x, aAt.y, q.y, 1.0);
      vDeep = -view.z;
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uFog, uLong;
    varying vec2 vP;
    varying vec4 vHow;
    varying float vSize, vDeep;
    void main() {
      vec2 t = vP / vHow.xy;
      float touch = exp(-dot(t, t) * 3.4) * 0.62;
      float cast_ = 0.0;
      if (vHow.z > 0.0) {
        float len = uLong * 1.9 * vSize, k = vP.y / len, soft = 0.05 + 0.13 * k;
        /* legs and coat, shoulders, head */
        float w = vSize * mix(mix(0.27, 0.21, smoothstep(0.1, 0.55, k)), 0.225, smoothstep(0.66, 0.82, k));
        float d = abs(vP.x);
        cast_ = (1.0 - smoothstep(w - soft, w + soft, d)) * smoothstep(-0.06, 0.05, k) * (1.0 - smoothstep(1.0 - soft * 1.6, 1.0, k + 0.35 * d * d / (w * w) * smoothstep(0.7, 1.0, k)));
        cast_ *= mix(0.42, 0.17, k) * vHow.z;
      }
      float a = (1.0 - (1.0 - touch) * (1.0 - cast_)) * vHow.w * exp(-vDeep * vDeep * uFog * uFog);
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
/* a person at (x, y, z): moon says how much of the moon reaches this place (0 indoors) */
export function shadowOf(x, y, z, size, w, d, moon, k = 1) {
  if (n >= MOST) return;
  const i = n++ * 4,
    a = at.array,
    b = how.array;
  a[i] = x;
  a[i + 1] = y;
  a[i + 2] = z;
  a[i + 3] = size;
  b[i] = w;
  b[i + 1] = d;
  b[i + 2] = moon;
  b[i + 3] = k;
}
export function shadowsEnd() {
  geo.instanceCount = n;
  at.needsUpdate = how.needsUpdate = n > 0;
  mat.uniforms.uFog.value = scene.fog ? scene.fog.density : 0;
}
export const moonlight = () => Math.min(1, moonL.intensity / 1.48);
