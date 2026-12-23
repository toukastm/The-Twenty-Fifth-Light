import * as THREE from 'three';
import { ChristmasAssets, ChristmasAnimals } from '../assets/index.js';
import { late } from '../core/late.js';
import { live } from '../core/live.js';
import { $, IS_SMALL, damp } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { scene } from '../world/map.js';
import { commitSize, renderer } from './renderer.js';

export const A = ChristmasAssets,
  Zoo = ChristmasAnimals,
  Vec = THREE.Vector3;
const yieldStep = () => new Promise(r => setTimeout(r, 12));
export const stage = async (n, s) => {
  progress(n, s);
  await yieldStep();
};
export function progress(n, s) {
  const b = $('#loading');
  b.style.setProperty('--load', n + '%');
  b.textContent = '小镇正在亮灯…  ' + Math.floor(n) + '%';
  $('#job').textContent = s;
  b.setAttribute('aria-valuenow', Math.floor(n));
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
commitSize();
await stage(1, '冬夜初雪 · Winter light');
await A.prepare(renderer, (s, k) => progress(2 + 32 * k, '绘制纹理 · ' + s));
const look = A.applySkyPreset('night', { snow: 0.92, phase: 0.86, cloud: 0.32, wet: 0.58, wind: 0.6, twinkle: 0.94 });
export const sky = A.createWinterSky(1140);
scene.add(sky);
A.skyUniforms.sunD.value.set(-0.55, 0.535, -0.835).normalize();
A.skyUniforms.stars.value = 0.56;
A.refreshReflections(renderer, scene);
scene.environmentIntensity = 1.32;
scene.fog.color.copy(look.fog.color);
renderer.toneMappingExposure = 1.23;
export const hemi = new THREE.HemisphereLight(0xc5d7ff, 0x836295, 1.03);
scene.add(hemi);
export const MOON_DIR = look.sun.direction.clone(),
  moonL = new THREE.DirectionalLight(0xc4d8ff, 1.48);
moonL.position.copy(MOON_DIR).multiplyScalar(220);
scene.add(moonL, moonL.target);
const sr = TCFG.shadowRange;
moonL.castShadow = true;
moonL.shadow.mapSize.setScalar(IS_SMALL ? 1024 : 1792);
Object.assign(moonL.shadow.camera, { left: -sr, right: sr, top: sr, bottom: -sr, near: 110, far: 340 });
moonL.shadow.camera.updateProjectionMatrix();
moonL.shadow.bias = -0.00022;
moonL.shadow.normalBias = 0.039;
export const warmL = new THREE.PointLight(0xffc182, 0, 13, 1.42);
scene.add(warmL);
export const rimLight = new THREE.DirectionalLight(0xffd3ae, 0.63);
rimLight.position.set(4, 5, -6);
scene.add(rimLight);
const lampsPool = Array.from({ length: IS_SMALL ? 3 : 4 }, () => {
  const l = new THREE.PointLight(0xffb561, 0, 15, 1.55);
  scene.add(l);
  return l;
});
export const sources = [];
export function addSource(p, color, i, dist = 17, decay = 1.55, kind = 'lamp', owner = null) {
  sources.push({ p, color: new THREE.Color(color), i, dist, decay, kind, owner, weight: 0 });
}
export function cacheLights(obj, kind, owner) {
  obj.updateMatrixWorld(true);
  obj.traverse(o => {
    if (!o.isLight) return;
    o.visible = false;
    if (o.name === 'interiorLight') return;
    addSource(o.getWorldPosition(new Vec()), o.color, o.userData.i || 9, o.distance, o.decay, kind, owner);
  });
}
live.lightTick = 0;
const srcK = s =>
  s.kind === 'lamp'
    ? Math.max(late.MOOD.lamp, s.on || 0)
    : s.kind === 'sconce' || s.kind === 'choir'
      ? Math.max(late.MOOD.lamp, late.P.house || late.P.dom ? 0.6 : 0)
      : s.kind === 'tree'
        ? late.MOOD.tree
        : 1;
export function lightStep(dt, t) {
  live.lightTick -= dt;
  if (live.lightTick <= 0) {
    live.lightTick = 0.12;
    for (const s of sources) {
      const d = Math.hypot(s.p.x - late.player.x, s.p.z - late.player.z, s.p.y - late.P.base);
      s.weight =
        s.kind === 'glim'
          ? late.GL.k > 0.05
            ? 60
            : 0
          : (!late.P.house || s.owner === late.P.house) && (s.kind !== 'choir' || late.P.dom)
            ? (Math.max(0, 1 - d / (s.dist + 9)) * s.i * srcK(s)) / (1 + d * 0.18)
            : 0;
    }
    sources.sort((a, b) => b.weight - a.weight);
  }
  lampsPool.forEach((l, i) => {
    const a = sources[i],
      b = l.userData.follow;
    if (!b || !b.weight || l.intensity < 0.06 || b === a) {
      l.userData.follow = a;
      l.color.copy(a.color);
      l.position.copy(a.p);
      l.distance = a.dist;
      l.decay = a.decay;
    }
    if (a && a.kind === 'glim' && l.userData.follow === a) l.position.copy(a.p);
    l.intensity = damp(
      l.intensity,
      l.userData.follow === a && a.weight ? a.i * srcK(a) * (0.994 + 0.006 * Math.sin(t * 4 + i)) : 0,
      13,
      dt
    );
  });
}
