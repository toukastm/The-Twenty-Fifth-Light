import * as THREE from 'three';
import { ChristmasAssets, ChristmasAnimals } from '../assets/index.js';
import { dismissHelpers, give } from '../assets/workshop/foreman.js';
import { late } from '../core/late.js';
import { live } from '../core/live.js';
import { $, IS_SMALL, damp, hyp } from '../core/kit.js';
import { TCFG } from '../core/collision.js';
import { scene } from '../world/map.js';
import { commitSize, renderer } from './renderer.js';

export const A = ChristmasAssets,
  Zoo = ChristmasAnimals,
  Vec = THREE.Vector3;
/* let the page breathe between two pieces of work, but not more often than anybody could see */
let breath = 0;
export const stage = async (n, s) => {
  progress(Math.max(1, (n - 34) * 1.515), s);
  if (performance.now() - breath < 45) return;
  await new Promise(r => setTimeout(r, 0));
  breath = performance.now();
};
export function progress(n, s) {
  const b = $('#loading');
  b.style.setProperty('--load', n + '%');
  b.textContent = '小镇正在亮灯…  ' + Math.floor(n) + '%';
  $('#job').textContent = s;
  b.setAttribute('aria-valuenow', Math.floor(n));
}
renderer.toneMapping = THREE.CustomToneMapping; // engine/post/film.js
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
commitSize();
await stage(1, '冬夜初雪 · Winter light');
/* helpers paint the surfaces while the page builds what will wear them; thrift.js waits for the last of them */
export const painted = A.prepare(renderer);
/* the animals are drawn beside the page while it builds the town, and are ready long before anybody walks a dog */
export const combed = Zoo.order([...Zoo.DOG_BREEDS, ...Zoo.CAT_BREEDS], 'high', give);
Promise.all([painted, combed]).then(dismissHelpers);
const look = A.applySkyPreset('night', { snow: 0.92, phase: 0.86, cloud: 0.32, wet: 0.58, wind: 0.6, twinkle: 0.94 });
export const sky = A.createWinterSky(1140);
scene.add(sky);
A.skyUniforms.sunD.value.set(-0.55, 0.535, -0.835).normalize();
A.skyUniforms.stars.value = 0.56;
A.refreshReflections(renderer, scene);
/* The night at full strength; story/mood.js dims it. The moon is the only strong light out of doors and it has a side:
   what it misses is left to a much weaker blue-violet sky, and that difference is what gives snow its form. */
export const RIG = { sky: 0.66, moon: 2.25, rim: 0.62, env: 0.95, exposure: 1.23 };
scene.environmentIntensity = RIG.env;
scene.fog.color.copy(look.fog.color);
renderer.toneMappingExposure = RIG.exposure;
export const hemi = new THREE.HemisphereLight(0x8fa8f2, 0x6a4f96, RIG.sky);
scene.add(hemi);
/* The moon you see hangs in the north-west; its light is cheated round to the south-west, as on a film set, so that the
   fronts people walk towards are lit, but far enough west to rake across them and to draw long shadows on the snow. */
export const MOON_DIR = new Vec(-0.637, 0.588, 0.498).normalize(),
  moonL = new THREE.DirectionalLight(0xc9dafc, RIG.moon);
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
/* a warm edge on people and walls, from low enough that it hardly touches the ground */
export const rimLight = new THREE.DirectionalLight(0xffcfa6, RIG.rim);
rimLight.position.set(4, 1.5, -6);
scene.add(rimLight);
const lampsPool = Array.from({ length: IS_SMALL ? 3 : 4 }, () => {
  const l = new THREE.PointLight(0xffb561, 0, 15, 1.55);
  scene.add(l);
  return l;
});
export const sources = [];
/* `heads` on the returned light: where its lanterns hang, when that is not where one light can stand for them all */
export function addSource(p, color, i, dist = 17, decay = 1.55, kind = 'lamp', owner = null) {
  const s = { p, color: new THREE.Color(color), i, dist, decay, kind, owner, weight: 0, heads: null };
  sources.push(s);
  return s;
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
export const sourceLevel = s =>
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
      const d = hyp(s.p.x - late.player.x, s.p.z - late.player.z, s.p.y - late.P.base);
      s.weight =
        s.kind === 'glim'
          ? late.GL.k > 0.05
            ? 60
            : 0
          : (!late.P.house || s.owner === late.P.house) && (s.kind !== 'choir' || late.P.dom)
            ? (Math.max(0, 1 - d / (s.dist + 9)) * s.i * sourceLevel(s)) / (1 + d * 0.18)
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
      l.userData.follow === a && a.weight ? 0.82 * a.i * sourceLevel(a) * (0.994 + 0.006 * Math.sin(t * 4 + i)) : 0,
      13,
      dt
    );
  });
}
