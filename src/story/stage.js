import * as THREE from 'three';
import { late, provide } from '../core/late.js';
import { live } from '../core/live.js';
import '../engine/lod.js'; // evaluation order: the loader awaits that module first
import { $ } from '../core/kit.js';
import { GLOW_MAT } from '../core/glow-points.js';
import { scene } from '../world/map.js';
import { PR, camera, renderer } from '../engine/renderer.js';
import { RIG } from '../engine/lighting.js';
import { drawFrame, postStep } from '../engine/post/pipeline.js';
import { TICKS } from '../core/culling.js';
import { SOFT_MAT } from '../fx/particles.js';
import { SHC } from '../player/controller.js';
import { STORY, coStep } from './clock.js';
import { MOOD } from './mood.js';

/* ---------- what is drawn: the town, or one of the small separate scenes ---------- */
export let ALT = null; // {scene,camera,step(dt)}
export function setAlt(a) {
  ALT = a;
  if (!a) {
    renderer.toneMappingExposure = RIG.exposure * MOOD.exp;
    renderer.shadowMap.needsUpdate = true;
    SHC.x = 1e9;
    GLOW_MAT.uniforms.uScale.value = SOFT_MAT.uniforms.uScale.value;
    live.fovK = -2;
  }
  document.body.classList.toggle('alt', !!a);
}
export function altCam(fov, near, far) {
  const c = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, near, far);
  c.userData.fov = fov;
  return c;
}
function altScale(c) {
  const h = innerHeight * PR,
    a = innerWidth / innerHeight;
  c.aspect = a;
  c.fov = a < 1 ? Math.min(78, c.userData.fov * 1.42) : c.userData.fov;
  c.updateProjectionMatrix();
  return h / (2 * Math.tan((c.fov * Math.PI) / 360));
}
TICKS.push(dt => postStep(dt, camera, late.SC.on && !late.TOUR.cam ? late.SC.l : null));
function storyRender() {
  if (ALT) {
    const s = altScale(ALT.camera);
    SOFT_MAT.uniforms.uScale.value = s;
    GLOW_MAT.uniforms.uScale.value = s;
    drawFrame(ALT.scene, ALT.camera);
  } else drawFrame(scene, camera);
}
function storyFrame(dt) {
  if (!ALT) return false;
  STORY.t = (STORY.t || 0) + dt;
  coStep(dt);
  if (ALT) {
    ALT.step(dt);
    if (ALT) postStep(dt, ALT.camera, ALT.focus);
  }
  late.uiStep(dt);
  if (live.toastT > 0 && (live.toastT -= dt) <= 0) $('#toast').classList.remove('on');
  return true;
}

/* reached from modules that load before this one */
provide({
  get ALT() {
    return ALT;
  },
  storyRender,
  storyFrame
});
