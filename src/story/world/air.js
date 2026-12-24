import * as THREE from 'three';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { SKY_BASE_GLSL } from '../../assets/nature/sky.js';
import { clamp, damp, lerp } from '../../core/kit.js';
import { A } from '../../engine/lighting.js';

/* ---------- the light and the air over the whole world ----------
   Everything down there is lit by the same few numbers and fades into the same sky, so land, sea, houses and cloud end
   in one soft horizon. The sky's uniforms belong to the town as well: enter() borrows them, leave() gives them back. */
const S = A.skyUniforms;
export const W = {
  uNoise: A.uniforms.uNoise,
  uTime: A.uniforms.uTime,
  /* where the light comes from. The disc in the sky hangs much lower than this: a hand-made world may cheat */
  uMoon: { value: new THREE.Vector3(0.62, 0.5, -0.6).normalize() },
  uMoonC: { value: new THREE.Color() },
  uSkyC: { value: new THREE.Color() },
  uGndC: { value: new THREE.Color() },
  uLampC: { value: new THREE.Color(1, 0.5, 0.13) },
  /* the lamp in the open door of the first house: x, y, z and how strong */
  uDoor: { value: new THREE.Vector4(0, -99, 0, 0) },
  uFogD: { value: 0 },
  /** 0 beside the sleigh, 1 where the whole world is one picture */
  uHigh: { value: 0 },
  /* what the lamps throw on the ground (light.js), and what is trodden into it */
  tLight: { value: null },
  tPlan: { value: null },
  uMap: { value: new THREE.Vector4() },
  top: S.top,
  mid: S.mid,
  hor: S.hor,
  town: S.town,
  sunC: S.sunC,
  sunD: S.sunD,
  fogC: S.fogC,
  moon: S.moon,
  phase: S.phase,
  day: S.day
};
export const AIR_GLSL = /* glsl */ `
  uniform float uFogD; ${SKY_BASE_GLSL}
  vec3 haze(vec3 c, vec3 p){ vec3 v = p-cameraPosition; float d = length(v); v /= d; float k = uFogD*d; return mix(skyBase(vec3(v.x,max(v.y,0.0),v.z)), c, exp(-k*k)); }`;
export const LAMP_GLSL = /* glsl */ `
  uniform sampler2D tLight; uniform vec4 uMap; uniform vec3 uLampC;
  vec2 onMap(vec2 p){ return (p-uMap.xy)*uMap.zw; }
  /* r: the pool under the windows, g: the glow over the whole street */
  vec2 lampAt(vec2 p){ return texture2D(tLight, onMap(p)).rg; }`;
/** the end of every fragment shader here: three.js's own chunks, so both paths of a frame are right */
export const OUT_GLSL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/* ---------- the sky ---------- */
const NIGHT = {
  top: '#040823',
  mid: '#0d1a4a',
  hor: '#34437f',
  town: '#1c1c38',
  sunC: '#bccff8'
};
/* low over the sea and a little to the left of the way the sleigh is going */
const MOON_AT = new THREE.Vector3(
  Math.cos(-0.46) * Math.cos(0.115),
  Math.sin(0.115),
  Math.sin(-0.46) * Math.cos(0.115)
);
const NUMBERS = { stars: 1, moon: 1, phase: 0.8, cloud: 0.26, day: 0 };
const kept = {};
export const HAZE = 0.00086;
const HEMI = 0.74,
  SUN = 1.35;

export const SKY = {
  mesh: null,
  hemi: null,
  sun: null,
  /* the northern lights stand where the lens is looking; `turn` is where that is. They never burn at full strength here:
     the nearest of the curtains was hung for a street and would show its folds */
  turn: 0,
  level: 0,
  build(scene) {
    scene.background = new THREE.Color(0x0a1436);
    scene.fog = new THREE.FogExp2(0x1d2a5e, HAZE);
    this.mesh = A.createWinterSky(1900);
    this.lights = this.mesh.children.find(o => o.name === 'aurora');
    /* made for a street between houses, where it stands high. Out here it may come down to the sea */
    this.lights.scale.y = 0.42;
    scene.add(this.mesh);
    this.hemi = new THREE.HemisphereLight(0x6f86e0, 0x3c3870, HEMI);
    this.sun = new THREE.DirectionalLight(0xb4c6ff, SUN);
    this.sun.position.copy(W.uMoon.value);
    scene.add(this.hemi, this.sun);
  },
  enter() {
    if (!kept.on) {
      kept.on = true;
      for (const k of Object.keys(NIGHT)) kept[k] = S[k].value.clone();
      for (const k of Object.keys(NUMBERS)) kept[k] = S[k].value;
      kept.sunD = S.sunD.value.clone();
      kept.flow = S.flow.value;
      kept.aurora = S.aurora.value;
    }
    for (const k of Object.keys(NIGHT)) S[k].value.set(NIGHT[k]);
    for (const k of Object.keys(NUMBERS)) S[k].value = NUMBERS[k];
    S.sunD.value.copy(MOON_AT);
    S.flow.value = 1;
    this.level = 0.3;
    this.turn = -Math.PI / 2;
  },
  leave() {
    if (!kept.on) return;
    kept.on = false;
    for (const k of Object.keys(NIGHT)) S[k].value.copy(kept[k]);
    for (const k of Object.keys(NUMBERS)) S[k].value = kept[k];
    S.sunD.value.copy(kept.sunD);
    S.flow.value = kept.flow;
    S.aurora.value = kept.aurora;
  },
  /** share: how much of the world is lit; the sky answers it. high: 0 … 1 on the way up */
  step(dt, cam, scene, share, heading, high, dim) {
    this.mesh.position.copy(cam.position);
    const away = Math.abs(heading - this.turn) > 0.7;
    this.level = damp(this.level, away ? 0 : lerp(0.26, 0.5, share), away ? 3 : 0.6, dt);
    if (away && this.level < 0.02) this.turn = heading;
    this.lights.rotation.y = this.turn;
    S.aurora.value = this.level;
    this.hemi.intensity = lerp(HEMI, dim ? 0.2 : 0.24, high);
    this.sun.intensity = lerp(SUN, dim ? 0.34 : 0.46, high);
    W.uHigh.value = high;
    W.uFogD.value = scene.fog.density;
    W.uMoonC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / Math.PI);
    W.uSkyC.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity / Math.PI);
    W.uGndC.value.copy(this.hemi.groundColor).multiplyScalar(this.hemi.intensity / Math.PI);
  },
  fogFor: (high, y) => lerp(HAZE, Math.min(HAZE, 0.2 / y), clamp(high * 1.6, 0, 1))
};
