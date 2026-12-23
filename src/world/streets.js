import * as THREE from 'three';
import './landmark.js'; // evaluation order: the loader awaits that module first
import { lerp } from '../core/kit.js';
import { MAP } from '../core/collision.js';
import { CULL } from '../core/culling.js';
import { scene } from './map.js';
import { A, stage } from '../engine/lighting.js';
import { gridLines, inField, pondBank, snowCover, snowHeight } from './terrain/relief.js';

export const parkTrees = [],
  roadBands = [],
  junctions = [];
export const streetRoot = new THREE.Group();
streetRoot.name = 'Setts and streets';
scene.add(streetRoot);
const plaza = A.createPlaza({ radius: 23.8 });
plaza.position.y = 0.018;
streetRoot.add(plaza);
function forecourt(x, z, w, d, y = 0.035) {
  const geo = new THREE.PlaneGeometry(w, d, Math.ceil(w / 3), Math.ceil(d / 3)).rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv,
    at = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * w) / 3.2, (uv.getY(i) * d) / 3.2);
    at[i * 2] = 0.42;
  }
  geo.setAttribute('aRoad', new THREE.BufferAttribute(at, 2));
  const tile = new THREE.Mesh(geo, A.utils.materialLibrary.fanPlaza.mat);
  tile.position.set(x, y, z);
  tile.receiveShadow = true;
  streetRoot.add(tile);
  junctions.push({ x, z, w, d, y });
  return tile;
}
const pz = MAP.plots.cathedralPlaza;
forecourt(0, (pz.z0 + pz.z1) / 2, pz.x1 - pz.x0, pz.z1 - pz.z0, 0.05);
await stage(39, '铺设扇形石路 · Fan setts');
for (const [j, r] of MAP.roads.entries()) {
  const vertical = r.ax === 'z',
    walk = 2.15,
    half = r.w / 2 + walk;
  const xy = a => (vertical ? [r.c, a] : [a, r.c]);
  const breaks = [];
  if (r.c === 0) breaks.push([-23.44, 23.44]);
  for (const q of MAP.roads) {
    if (q.ax === r.ax || r.c < q.a0 || r.c > q.a1 || q.c < r.a0 || q.c > r.a1 || (r.c === 0 && q.c === 0)) continue;
    const l = q.w / 2 + walk + 0.12;
    breaks.push([q.c - l, q.c + l]);
    if (vertical) forecourt(r.c, q.c, 2 * half + 0.3, 2 * l + 0.1, 0.053);
  }
  const span = (a, b) => {
    if (b - a < 1) return;
    const n = Math.ceil((b - a) / 36);
    for (let k = 0; k < n; k++) {
      const lo = lerp(a, b, k / n),
        hi = lerp(a, b, (k + 1) / n);
      const street = A.createStreet({
        path: [xy(lo), xy((lo + hi) / 2), xy(hi)],
        width: r.w,
        walk,
        open: 'both',
        lamps: false,
        garlands: false,
        ends: false,
        seed: 31 + j
      });
      street.position.y = 0.055;
      streetRoot.add(street);
      const [x, z] = xy((lo + hi) / 2);
      CULL.add(street, x, z, (hi - lo) * 0.5 + 6, 116);
      roadBands.push({ a: lo, b: hi, vertical, c: r.c, half, hw: r.w * 0.5 });
    }
  };
  let a = r.a0;
  for (const [lo, hi] of breaks.sort((a, b) => a[0] - b[0])) {
    span(a, lo);
    a = Math.max(a, hi);
  }
  span(a, r.a1);
  await stage(40 + ((j + 1) / MAP.roads.length) * 6, '铺设街道 · ' + r.name);
}
function paving(x, z) {
  const rr = x * x + z * z;
  if (rr < 23.95 ** 2) return 0.019 + 0.03 * (1 - rr / 576);
  for (const a of roadBands) {
    const s = a.vertical ? z : x,
      q = Math.abs((a.vertical ? x : z) - a.c);
    if (s < a.a || s > a.b || q > a.half + 0.13) continue;
    return q > a.hw + 0.03 ? 0.18 + 0.012 * (q - a.hw) : Math.max(0.033, 0.118 - 0.075 * (q / a.hw) ** 2);
  }
  for (const a of junctions) if (Math.abs(a.x - x) < a.w / 2 && Math.abs(a.z - z) < a.d / 2) return a.y;
  return -1;
}
/** where a foot comes to rest: on ice, on boards, on setts, or on whatever snow lies there */
export function pavement(x, z) {
  if (Math.hypot(x + 32, z - 93) < 3.6) return 0.201;
  const pond = Math.hypot(x - 32, z - 31);
  if (pond < 9.3) return Math.max(0.071, pondBank(pond, x, z));
  return Math.max(paving(x, z), ground.userData.heightAt(x, z));
}
export const ground = A.createSnowfield({
  xs: gridLines('x'),
  zs: gridLines('z'),
  height: snowHeight,
  cover: snowCover,
  within: inField
});
scene.add(ground);
