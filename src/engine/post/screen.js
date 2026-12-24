import * as THREE from 'three';
import { renderer } from '../renderer.js';

/* ---------- full-screen passes ---------- */
const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  sheet = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)
    )
  ),
  room = new THREE.Scene();
sheet.frustumCulled = false;
room.add(sheet);
room.matrixWorldAutoUpdate = sheet.matrixAutoUpdate = false;

const all = [];
export function pass(fragmentShader, uniforms, defines = {}, more = {}) {
  const m = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader:
      'in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.0,1.0); }',
    fragmentShader:
      'precision highp float; precision highp int; precision highp sampler2D;\nin vec2 vUv;\n' + fragmentShader,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
    ...more
  });
  all.push(m);
  return m;
}
/* so that no pass meets the graphics card for the first time in the middle of a scene */
export function compilePasses() {
  for (const m of all) {
    sheet.material = m;
    renderer.compile(room, eye);
  }
}

/* the caller has already switched autoClear off: every pass overwrites, or adds to, its whole target */
export function draw(material, target) {
  sheet.material = material;
  renderer.setRenderTarget(target);
  renderer.render(room, eye);
}

export const buffer = (w, h, o = {}) =>
  new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: false,
    ...o
  });
