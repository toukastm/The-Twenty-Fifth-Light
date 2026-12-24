import * as THREE from 'three';
import { textures } from '../textures/masonry.js';
import { indoorPatch, materialLibrary, pbrMaterial, standardMaterial } from './building.js';

/* ---------- Cathedral interior ---------- */

export function makeCathedralInteriorMaterials() {
  const N = s => new THREE.Vector2(s, s),
    room = (k, m, o = {}) => {
      m.name = k;
      materialLibrary[k] = { mat: indoorPatch(m, null, k), room: true, ...o };
    };
  room(
    'lining',
    pbrMaterial(textures.ashlar, { color: new THREE.Color().setRGB(1.95, 1.8, 1.55), normalScale: N(0.8) }),
    {
      scale: 0.25,
      cast: false
    }
  );
  room('vault', pbrMaterial(textures.plaster, { color: 0xf2e7d2, normalScale: N(0.35) }), { scale: 0.35, cast: false });
  room('rib', pbrMaterial(textures.carved, { color: new THREE.Color().setRGB(1.28, 1.18, 1.0), normalScale: N(0.6) }), {
    scale: 0.6,
    cast: false
  });
  room('marble', pbrMaterial(textures.pave, { normalScale: N(0.5) }), { scale: 1 / 2.4, cast: false });
  room('tin', standardMaterial({ color: 0xd4d6d8, roughness: 0.24, metalness: 0.92, vertexColors: true }));
  materialLibrary.tin.mat.envMapIntensity = 1.1;
  room('straw', pbrMaterial(textures.needles ? textures.fabric : textures.fabric, { color: 0xd8b264 }), { scale: 3 });
  materialLibrary.marble.mat.envMapIntensity = 0.55;
}
