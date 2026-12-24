import * as THREE from 'three';
import { textures } from '../textures/masonry.js';
import { indoorPatch, materialLibrary, pbrMaterial, standardMaterial, uniforms } from './building.js';
import { emitter } from './nature.js';

/* ---------- Materials for indoors: stairs, floors, stoves, Christmas dressing ---------- */
export function makeInteriorMaterials() {
  const D = (k, mat, o = {}) => {
      mat.name = k;
      materialLibrary[k] = { mat, ...o };
    },
    N = s => new THREE.Vector2(s, s),
    room = (k, m, o = {}) => D(k, indoorPatch(m, null, k), { ...o, room: true });
  room('oak', pbrMaterial(textures.timber, { color: 0xe0b98a, normalScale: N(0.6), roughness: 0.8 }), { scale: 0.62 });
  room('fabric', pbrMaterial(textures.fabric, { side: THREE.DoubleSide, normalScale: N(0.6) }), { scale: 5 });
  room('rug', pbrMaterial(textures.rug, { normalScale: N(0.5) }), { uv: 'keep', scale: 1 });
  room('glaze', pbrMaterial(textures.glaze, { normalScale: N(1) }), { scale: 4.6 });
  room('art', standardMaterial({ map: textures.art.map, roughness: 0.5, vertexColors: true }), {
    uv: 'keep',
    scale: 1
  });
  room('copper', standardMaterial({ color: 0xc4693a, roughness: 0.28, metalness: 0.95, vertexColors: true }));
  room('ceramic', standardMaterial({ color: 0xffffff, roughness: 0.18, vertexColors: true }));
  room('soot', standardMaterial({ color: 0x120d0b, roughness: 1, vertexColors: true }));
  materialLibrary.copper.mat.envMapIntensity = 1;
  materialLibrary.ceramic.mat.envMapIntensity = 0.7;
  D(
    'flame',
    emitter(
      standardMaterial({ color: 0x3a1c08, emissive: 0xffb24a, roughness: 1, vertexColors: true }),
      'uGlow',
      9,
      0.25
    ),
    { cast: false, room: true }
  );
  D(
    'ember',
    emitter(
      standardMaterial({ color: 0x200a04, emissive: 0xff4a12, roughness: 1, vertexColors: true }),
      'uGlow',
      2.4,
      0.5
    ),
    { cast: false, room: true }
  );
  D(
    'fire',
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: uniforms.uTime, uGlow: uniforms.uGlow, uNoise: uniforms.uNoise },
      vertexShader: `varying vec2 q; varying float s; void main(){ q = uv; vec4 c = vec4(0.0,0.0,0.0,1.0); vec2 k = vec2(1.0);\n #ifdef USE_INSTANCING\n c = instanceMatrix*c; k = vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));\n #endif\n vec4 w = modelMatrix*c; s = fract(w.x*3.7+w.z*1.9+w.y); vec3 f = cameraPosition-w.xyz; f.y = 0.0; f = normalize(f); vec3 r = vec3(f.z,0.0,-f.x); w.xyz += r*position.x*k.x + vec3(0.0,position.y*k.y,0.0); gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec2 q; varying float s; uniform float uTime,uGlow; uniform sampler2D uNoise; void main(){ float y = q.y, x = abs(q.x-.5)*2.0, n = texture2D(uNoise, vec2(q.x*.3+s, y*.22-uTime*.5)).r*.6+texture2D(uNoise, vec2(q.x*.8+s*2.0, y*.5-uTime*1.05)).g*.4; float f = (1.0-y)*1.05-x*(.75+y*.5)+(n-.5)*1.25*(.3+y); f = smoothstep(.06,.75,f)*smoothstep(0.0,.06,y); vec3 c = mix(vec3(1.0,.13,.01), mix(vec3(1.0,.45,.06),vec3(1.0,.86,.45),smoothstep(.45,1.0,f)), smoothstep(0.0,.5,f)); gl_FragColor = vec4(c*f*2.6*uGlow,1.0);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }`
    }),
    { cast: false, receive: false, order: 7, noAO: true, room: true }
  );
}
