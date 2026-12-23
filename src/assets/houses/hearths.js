import * as THREE from 'three';
import { extrude, part, placeAt, tube, vec3 } from '../core/geometry.js';
import { point3 } from '../core/navigation.js';
import { bowPart, taperedTube } from '../parts/greenery.js';
import { wreath } from '../parts/facade.js';
import { addBox, candlestickPart, firRope } from '../parts/interior.js';
import { DARK_OAK, chandelierPart, framedPainting } from '../parts/furniture.js';
import { brickArch } from './facades.js';
import { stockingPart } from './interior.js';
const { PI, sin, cos, abs, min } = Math;

/* ---------- Furniture and hearths ---------- */
export const hangChandelier = (K, x, yTop, z, drop = 0.75) => {
  K.put(chandelierPart(), placeAt(x, yTop - drop, z));
  K.add('iron', new THREE.CylinderGeometry(0.006, 0.006, drop - 0.42, 5), {
    m: placeAt(x, yTop - (drop - 0.42) / 2, z)
  });
};

/** Brick chimney-breast with arched firebox, live fire, dressed mantel & stockings. Faces +z from its front plane */
export function fireplace(
  K,
  nav,
  f,
  { x, y, z, ry = 0, w = 1.5, d = 0.62, h, stack = 0.9, stockings = 4, mat = 'brick', art = 0, light }
) {
  K.at(placeAt(x, y, z, { ry }), () => {
    const ow = 0.9,
      oh = 0.74,
      jw = (w - ow) / 2;
    for (const s of [-1, 1])
      addBox(K, mat, jw, oh + 0.34, d, s * (w / 2 - jw / 2), (oh + 0.34) / 2, -d / 2, undefined, 0.006);
    addBox(K, mat, ow + 0.02, 0.16, d, 0, oh + 0.28, -d / 2, undefined, 0.004);
    addBox(K, mat, w, 0.12, d, 0, oh + 0.4, -d / 2, undefined, 0.006);
    addBox(K, 'soot', ow, oh + 0.24, 0.04, 0, (oh + 0.2) / 2, -d + 0.04);
    for (const s of [-1, 1]) addBox(K, 'soot', 0.012, oh + 0.1, d - 0.06, s * (ow / 2 - 0.004), oh / 2, -d / 2 - 0.02);
    addBox(K, 'soot', ow, 0.012, d - 0.05, 0, 0.012, -d / 2);
    brickArch(K, ow - 0.02, oh, 0.12, { h: 0.19, z: 0.02, color: '#8f4433' });
    addBox(K, 'trim', w + 0.34, 0.05, 0.5, 0, 0.025, 0.23, '#8f8678', 0.014);
    const sw = min(stack, w - 0.1),
      sh = h - oh - 0.46;
    addBox(K, mat, sw, sh, d - 0.08, 0, oh + 0.46 + sh / 2, -d / 2 - 0.03, undefined, 0.006);
    for (const s of [-1, 1])
      K.add(
        mat,
        extrude(
          [
            [0, 0],
            [(w - sw) / 2, 0],
            [0, 0.34]
          ],
          [],
          d - 0.1
        ),
        {
          m: s > 0 ? placeAt(sw / 2, oh + 0.46, -d + 0.04) : placeAt(-sw / 2, oh + 0.46, -0.06, { ry: PI })
        }
      );
    addBox(K, 'oak', w + 0.3, 0.09, 0.3, 0, oh + 0.5, 0.06, DARK_OAK, 0.018);
    for (const s of [-1, 1])
      K.add(
        'oak',
        extrude(
          [
            [0, 0],
            [0, 0.2],
            [0.18, 0.2],
            [0.14, 0.1],
            [0.05, 0.06]
          ],
          [],
          0.09,
          0.01
        ),
        {
          m: placeAt(s * (w / 2 - 0.12) + 0.045, oh + 0.255, 0, { ry: -PI / 2 }),
          color: DARK_OAK
        }
      );
    const my = oh + 0.545;
    for (let i = 0; i < 4; i++)
      K.add(
        'barkSpruce',
        taperedTube(
          [
            [-0.26 + i * 0.03, 0.13 + (i > 1 ? 0.1 : 0), -0.2 - (i & 1) * 0.14],
            [0.28 - i * 0.02, 0.14 + (i > 1 ? 0.12 : 0), -0.17 - (i & 1) * 0.16]
          ],
          [0.055, 0.048],
          8,
          0.4
        )
      );
    for (const s of [-1, 1])
      K.add(
        'iron',
        tube(
          [
            [s * 0.28, 0.02, -0.06],
            [s * 0.28, 0.22, -0.06],
            [s * 0.28, 0.1, -0.1],
            [s * 0.28, 0.1, -0.42]
          ],
          0.012,
          14,
          5
        )
      );
    addBox(K, 'ember', 0.56, 0.05, 0.26, 0, 0.04, -0.26, undefined, 0.02);
    const q = part('fireQ', k => k.add('fire', new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)), { cast: false });
    for (const [a, b, s] of [
      [0, -0.24, 0.62],
      [-0.16, -0.3, 0.44],
      [0.17, -0.2, 0.46]
    ])
      K.put(q, placeAt(a, 0.1, b, { s: [s * 0.95, s * 1.02, 1] }));
    firRope(
      K,
      [-0.5, -0.25, 0, 0.25, 0.5].map(t => vec3(t * (w + 0.24), my + 0.015, 0.13)),
      { drape: 0, density: 30, size: 0.7 }
    );
    firRope(
      K,
      [-0.5, -0.17, 0.17, 0.5].map(t => vec3(t * (w + 0.24), my - 0.06, 0.22)),
      { tie: (w + 0.24) / 3, drape: 0.13, size: 0.6, seed: 9 }
    );
    for (const s of [-1, 1]) {
      K.put(candlestickPart(), placeAt(s * (w / 2 - 0.02), my, 0.02));
      K.put(bowPart(true), placeAt(s * (w / 2 + 0.1), my - 0.04, 0.24, { s: 0.26 }));
    }
    const sc = ['#a3161c', '#1f4a38', '#a3161c', '#e2d4b4', '#1f4a38'];
    for (let i = 0; i < stockings; i++)
      K.put(
        stockingPart(),
        placeAt((i - (stockings - 1) / 2) * 0.25, my - 0.17, 0.225, { ry: -0.1 + i * 0.06, s: 0.82 }),
        sc[i % 5]
      );
    if (art === 'wreath') K.at(placeAt(0, my + 0.52, -0.06), () => wreath(K, 0.25));
    else framedPainting(K, art, 0.62, 0.5, placeAt(0, my + 0.42, -0.07));
  });
  const c = abs(cos(ry)) > 0.5,
    s = c ? Math.sign(cos(ry)) : Math.sign(sin(ry));
  const [a, b] = [-0.02, d];
  c
    ? nav.wall(f, x - w / 2, x + w / 2, y, y + h, z + s * a, z - s * b, 'hearth')
    : nav.wall(f, x + s * a, x - s * b, y, y + h, z - w / 2, z + w / 2, 'hearth');
  if (light)
    light.push({
      floor: f,
      kind: 'fire',
      position: point3(x + sin(ry) * 0.55, y + 0.75, z + cos(ry) * 0.55),
      color: '#ff9a4c',
      intensity: 7
    });
}

/** plain stack where a flue passes through an upper room */
export const addFlue = (K, nav, f, x, z, w, d, y, h, mat = 'brick') => {
  addBox(K, mat, w, h, d, x, y + h / 2, z, undefined, 0.006);
  nav.wall(f, x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, 'hearth');
};
