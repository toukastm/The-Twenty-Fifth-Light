import { late, provide } from '../core/late.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { damp } from '../core/kit.js';
import { GLOW_MAT } from '../core/glow-points.js';
import { scene } from '../world/map.js';
import { renderer } from '../engine/renderer.js';
import { A, RIG, hemi, moonL, rimLight } from '../engine/lighting.js';
import { post } from '../engine/post/pipeline.js';

/* ---------- light levels: the whole town is dimmed and lit through these ---------- */
export const MOOD = { glow: 1, tree: 1, lamp: 1, star: 1, amb: 1, moon: 1, env: 1, exp: 1, bulb: 1 },
  MOODT = { ...MOOD },
  MOODK = { k: 1.2 };
export const BASE = { glow: A.uniforms.uGlow.value, lamp: A.uniforms.uLamp.value, haze: A.uniforms.uHaze.value };
export const WAVE = { x: 0, z: 0, r: 999 };
export const moodTo = (o, k = 1.2) => {
    Object.assign(MOODT, o);
    MOODK.k = k;
  },
  moodSet = o => {
    Object.assign(MOODT, o);
    Object.assign(MOOD, o);
  };
export const DARK = { glow: 0.05, tree: 0, lamp: 0.02, star: 0, amb: 0.74, moon: 0.8, env: 0.66, exp: 0.86, bulb: 0 };
export const DUSK = [
  { glow: 0.05, lamp: 0.02 },
  { glow: 0.2, lamp: 0.07, exp: 0.94, env: 0.7 },
  { glow: 0.34, lamp: 0.12, exp: 0.97, env: 0.74 },
  { glow: 0.48, lamp: 0.2, exp: 1, env: 0.78 },
  { glow: 0.6, lamp: 0.28, exp: 1.03, env: 0.82 },
  { glow: 0.72, lamp: 0.4, exp: 1.06, env: 0.88 }
];
export const LIT = { glow: 1, tree: 1, lamp: 1, star: 1, amb: 1, moon: 1, env: 1, exp: 1, bulb: 1 };
export function moodStep(dt) {
  for (const k in MOOD) MOOD[k] = damp(MOOD[k], MOODT[k], MOODK.k, dt);
  A.uniforms.uGlow.value = BASE.glow * MOOD.glow;
  A.uniforms.uLamp.value = BASE.lamp * MOOD.lamp;
  /* the painted haze round a lantern steps back where the air itself is lit */
  A.uniforms.uHaze.value = BASE.haze * Math.min(1, MOOD.lamp * 1.4) * (post.air ? 0.4 : 1);
  hemi.intensity = RIG.sky * MOOD.amb;
  moonL.intensity = RIG.moon * MOOD.moon;
  rimLight.intensity = RIG.rim * MOOD.amb;
  scene.environmentIntensity = RIG.env * MOOD.env;
  if (!late.ALT) renderer.toneMappingExposure = RIG.exposure * MOOD.exp;
  GLOW_MAT.uniforms.uOn.value = MOOD.bulb;
  GLOW_MAT.uniforms.uWave.value.set(WAVE.x, WAVE.z, WAVE.r);
}

/* reached from modules that load before this one */
provide({
  MOOD
});
