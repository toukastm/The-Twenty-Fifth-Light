import * as THREE from 'three';
import { hash2, smooth } from '../core/geometry.js';
import { mixTexel, noiseFields, sampleNoise, setTexel, surface, textures } from '../textures/masonry.js';
import { texAshlar, texCarved, texStained } from '../textures/cathedral.js';
import { indoorPatch, materialLibrary, pbrMaterial, standardMaterial } from './building.js';
const { abs, min, max, floor } = Math;

/* ---------- Cathedral interior ---------- */

/** polished limestone & slate pavement, 2.4 m tile: lozenges inside a slate border, centuries of foot polish */
function texPave() {
  surface('pave', 1024, 5, (x, y, o) => {
    const u = (x / 1024) * 4,
      v = (y / 1024) * 4,
      i = floor(u),
      j = floor(v),
      a = u - i - 0.5,
      b = v - j - 0.5,
      d = abs(a) + abs(b),
      e = 0.5 - max(abs(a), abs(b)),
      n = sampleNoise(noiseFields.soft, x, y),
      g = sampleNoise(noiseFields.fine, x, y),
      vein = smooth(0.04, 0.0, abs(sampleNoise(noiseFields.mid, x * 0.7, y * 0.7 + n * 40) - 0.5)),
      in1 = d < 0.36,
      joint = min(e, abs(d - 0.36) * 0.72) < 0.009;
    if (in1) setTexel(o, (i + j) & 1 ? [92, 88, 92] : [112, 70, 58], 0.82 + hash2(i, j) * 0.2 + (n - 0.5) * 0.3);
    else setTexel(o, [206, 194, 172], 0.84 + hash2(i + (a > 0 ? 7 : 0), j + (b > 0 ? 9 : 0)) * 0.16 + (n - 0.5) * 0.16);
    mixTexel(o, [232, 224, 208], vein * 0.35);
    if (joint) setTexel(o, [96, 86, 74]);
    o.h = joint ? 0 : 0.55 + (n - 0.5) * 0.16 + g * 0.05;
    o.q = joint ? 0.9 : 0.2 + n * 0.24;
    o.ao = joint ? 0.6 : 1;
  });
}
export const CATHEDRAL_TEXTURE_JOBS = [
  ['Dressing limestone', texAshlar],
  ['Carving stone', texCarved],
  ['Leading stained glass', texStained],
  ['Paving the nave', texPave]
];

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
