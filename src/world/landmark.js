import * as THREE from 'three';
import { MAP } from '../core/collision.js';
import { scene } from './map.js';
import { A, Vec, cacheLights, stage } from '../engine/lighting.js';

await stage(35, '雕刻西立面 · Cologne Cathedral');
export const dom = A.createCologneCathedral({ detail: 1 });
dom.position.set(0, 0, MAP.plots.cathedral.z);
scene.add(dom);
export const DU = dom.userData;
DU.interiorGroup.visible = false;
cacheLights(dom, 'choir');
export const LANDMARK = { cathedral: { obj: dom, plot: MAP.plots.cathedral } },
  CAM_BLOCKERS = [],
  FLAMES = [];
const spikeTop = () => {
  dom.updateMatrixWorld(true);
  const v = new Vec(),
    m = new THREE.Matrix4(),
    WM = new THREE.Matrix4();
  let H = -Infinity;
  dom.traverse(o => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes.position;
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      if (o.isInstancedMesh) {
        o.getMatrixAt(i, m);
        WM.multiplyMatrices(o.matrixWorld, m);
      } else WM.copy(o.matrixWorld);
      const e = WM.elements;
      for (let k = 0; k < a.count; k++) H = Math.max(H, a.getX(k) * e[1] + a.getY(k) * e[5] + a.getZ(k) * e[9] + e[13]);
    }
  });
  return H;
};
export const CRUISE_ALTITUDE = spikeTop();
MAP.plots.cathedral.maxH = CRUISE_ALTITUDE;
for (const s of [-1, 1]) {
  const l = new THREE.SpotLight(0xffd297, 2.52, 0, 0.66, 0.92, 0);
  l.position.set(s * 22, 1.7, dom.position.z + 56);
  l.target.position.set(s * 6.2, 30, dom.position.z + 21);
  scene.add(l, l.target);
}
