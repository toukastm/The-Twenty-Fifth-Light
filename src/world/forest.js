import * as THREE from 'three';
import { BND, MAP } from '../core/collision.js';
import { scene } from './map.js';
import { A, stage } from '../engine/lighting.js';
import { dom } from './landmark.js';
import { ground } from './streets.js';

await stage(47, '覆雪云杉与白桦 · Forest');
export const forest = A.createForest({
  inner: 119,
  outer: 286,
  near: 140,
  far: 190,
  count: 1480,
  birch: 0.24,
  seed: 144,
  clear: (x, z) => x > BND.x0 - 5 && x < BND.x1 + 5 && z > BND.z0 - 5 && z < BND.z1 + 5,
  height: ground.userData.heightAt
});
scene.add(forest);
// Keep the supplied geometry and per-instance attributes. Each sector is culled
// against the eye and shadow frusta independently, including during the flight.
export function sectors(group) {
  const jobs = [];
  group.traverse(o => {
    if (o.isInstancedMesh && o.count > 0) jobs.push(o);
  });
  const m = new THREE.Matrix4(),
    col = new THREE.Color();
  for (const src of jobs) {
    const buckets = new Map();
    for (let i = 0; i < src.count; i++) {
      src.getMatrixAt(i, m);
      const e = m.elements;
      const k = Math.floor(e[12] / 68) + ',' + Math.floor(e[14] / 68);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(i);
    }
    const parent = src.parent;
    for (const a of buckets.values()) {
      const dest = new THREE.InstancedMesh(src.geometry, src.material, a.length);
      dest.position.copy(src.position);
      dest.quaternion.copy(src.quaternion);
      dest.scale.copy(src.scale);
      a.forEach((i, j) => {
        src.getMatrixAt(i, m);
        dest.setMatrixAt(j, m);
        if (src.instanceColor) {
          src.getColorAt(i, col);
          dest.setColorAt(j, col);
        }
      });
      dest.name = src.name;
      dest.receiveShadow = src.receiveShadow;
      dest.castShadow = src.castShadow;
      dest.renderOrder = src.renderOrder;
      dest.frustumCulled = true;
      dest.computeBoundingSphere();
      parent.add(dest);
    }
    parent.remove(src);
  }
}
export function freezeBranch(g) {
  g.updateMatrixWorld(true);
  g.traverse(o => {
    o.matrixAutoUpdate = false;
    o.matrixWorldAutoUpdate = false;
  });
}
sectors(forest);
freezeBranch(forest);

MAP.landmarks.push(
  { key: 'market', zh: '集市广场', en: 'Market Square', x: 0, z: 0 },
  { key: 'cathedral', zh: '科隆大教堂', en: 'Cologne Cathedral', x: 0, z: dom.position.z + 18 }
);
