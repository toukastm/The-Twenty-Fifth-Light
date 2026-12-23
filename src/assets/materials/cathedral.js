import * as THREE from 'three';
import { textures } from '../textures/masonry.js';
import { materialLibrary, pbrMaterial, standardMaterial, weathered, windowGlow } from './building.js';

/* ---------- Materials: cathedral ---------- */

export function makeCathedralMaterials(maxAniso) {
  const D = (k, mat, o = {}) => {
      mat.name = k;
      materialLibrary[k] = { mat, ...o };
    },
    N = s => new THREE.Vector2(s, s);
  D(
    'ashlar',
    weathered(pbrMaterial(textures.ashlar, { color: new THREE.Color().setRGB(1.42, 1.41, 1.4), normalScale: N(1.1) }), {
      grime: 0.78,
      streak: 0.7,
      macro: 0.045
    }),
    { scale: 0.25 }
  );
  D(
    'carved',
    weathered(pbrMaterial(textures.carved, { color: 0xbab9b4, normalScale: N(0.9) }), {
      grime: 0.85,
      streak: 0.7,
      macro: 0.05,
      lo: 0.42,
      hi: 0.74
    }),
    { scale: 0.5 }
  );
  D(
    'carvedDry',
    weathered(pbrMaterial(textures.carved, { color: 0xbfbbb2, normalScale: N(0.9) }), {
      grime: 0.7,
      streak: 0.5,
      macro: 0.05,
      snow: 0
    }),
    { scale: 0.5 }
  ); // sheltered carving: portals, niches
  D(
    'stained',
    windowGlow(
      standardMaterial({
        map: textures.stained.map,
        emissiveMap: textures.stained.emissiveMap,
        emissive: 0xffffff,
        roughness: 0.6,
        metalness: 0,
        side: THREE.DoubleSide,
        vertexColors: true
      }),
      1.15,
      0.02
    ),
    { uv: 'keep', cast: false }
  );
  D(
    'rose',
    windowGlow(
      standardMaterial({
        map: textures.rose.map,
        emissiveMap: textures.rose.emissiveMap,
        emissive: 0xffffff,
        roughness: 0.6,
        metalness: 0,
        side: THREE.DoubleSide,
        vertexColors: true
      }),
      1.3,
      0.02
    ),
    { uv: 'keep', cast: false }
  );
}
