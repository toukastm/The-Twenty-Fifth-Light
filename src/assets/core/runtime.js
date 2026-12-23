import * as THREE from 'three';
import { ChristmasAssets } from '../registry.js';
import { makeCanvas } from '../textures/masonry.js';
import { TEXTURE_JOBS, makeMaterials, uniforms } from '../materials/building.js';
import { DECOR_TEXTURE_JOBS, makeNatureMaterials } from '../materials/nature.js';
import { STREET_TEXTURE_JOBS, makeStreetMaterials } from '../materials/street.js';
import { makeCathedralMaterials } from '../materials/cathedral.js';
import { INTERIOR_TEXTURE_JOBS, makeInteriorMaterials } from '../textures/interior.js';
import { CATHEDRAL_TEXTURE_JOBS, makeCathedralInteriorMaterials } from '../materials/cathedral-interior.js';

/* ---------- Set-up and per-frame helpers ---------- */
let preparing = null;

/** Paints every Canvas texture, then mixes every material. Await it once before calling any create*() factory.
   renderer is only asked for its maximum anisotropy. onStep(label, 0…1) is optional, for a loading bar. */
export function prepare(renderer, onStep) {
  return (
    preparing ||
    (preparing = (async () => {
      const jobs = [
        ...TEXTURE_JOBS,
        ...DECOR_TEXTURE_JOBS,
        ...INTERIOR_TEXTURE_JOBS,
        ...STREET_TEXTURE_JOBS,
        ...CATHEDRAL_TEXTURE_JOBS
      ];
      const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;
      for (let i = 0; i < jobs.length; i++) {
        if (onStep) onStep(jobs[i][0], i / jobs.length);
        await new Promise(resolve => setTimeout(resolve, 0));
        jobs[i][1]();
      }
      makeMaterials(maxAniso);
      makeNatureMaterials(maxAniso);
      makeStreetMaterials();
      makeInteriorMaterials();
      makeCathedralMaterials();
      makeCathedralInteriorMaterials();
      readiness.done = true;
      if (onStep) onStep('Ready', 1);
    })())
  );
}
const readiness = { done: false };

/** Publishes factories on window.ChristmasAssets. They refuse to run before prepare() has finished. */
export function registerFactories(factories) {
  for (const [name, make] of Object.entries(factories)) {
    ChristmasAssets[name] = (...args) => {
      if (!readiness.done)
        throw new Error(
          `ChristmasAssets.${name}() was called too early: await ChristmasAssets.prepare(renderer) first`
        );
      return make(...args);
    };
  }
}

/** objects that stay centred on the camera: sky domes and snowfall */
export const cameraFollowers = new Set();

/** Call once per frame. Advances the one shared clock (fire, candles, fairy lights, flags of wind, stars, snow, smoke)
   and keeps sky and snowfall centred on the camera. */
export function update(dt, camera) {
  uniforms.uTime.value += dt;
  if (camera) for (const object of cameraFollowers) if (object.parent) object.userData.follow(camera);
}

/** Switches every lamp inside root: lanterns, streetlamps, tree and choir lights. power 0 … 1.
   Room lights are left alone; they belong to userData.setInteriorLight(). All lights start at 0. */
export function setLampPower(root, power = 1) {
  root.traverse(o => {
    if (!o.isLight || o.name === 'interiorLight') return;
    if (o.name === 'lanternLight') o.intensity = 9 * power;
    else if (o.userData.i) o.intensity = o.userData.i * power;
  });
}

/** pixels covered by 1 m at 1 m distance, shared by all point sprites and kept current while they are drawn */
export const spriteScale = { value: 800 };
const drawSize = new THREE.Vector2();

export function trackSpriteScale(renderer, scene, camera) {
  const target = renderer.getRenderTarget();
  spriteScale.value =
    ((target ? target.height : renderer.getDrawingBufferSize(drawSize).y) * camera.projectionMatrix.elements[5]) / 2;
}
let dotTexture = null;

/** soft round sprite */
export function softDot() {
  if (dotTexture) return dotTexture;
  const c = makeCanvas(64),
    g = c.getContext('2d', { willReadFrequently: true }),
    q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, 'rgba(255,255,255,1)');
  q.addColorStop(0.35, 'rgba(255,255,255,.55)');
  q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q;
  g.fillRect(0, 0, 64, 64);
  return (dotTexture = new THREE.CanvasTexture(c));
}

/** tints of drifting smoke and falling flakes; applySkyPreset() keeps them in step with the sky */
export const smokeTint = { value: new THREE.Color('#cfd4dd') };
export const flakeTint = { value: new THREE.Color('#8a9cc0') };
