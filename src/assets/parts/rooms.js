import { TAU, lathe, lerp, part, placeAt, segPts, tube, vec3 } from '../core/geometry.js';
import { bowPart } from './greenery.js';
import { candlePart, firRope } from './interior.js';
const { PI, sin, cos, ceil } = Math;

/* ---------- Rooms ---------- */
export const sconcePart = () =>
  part('sconce', k => {
    k.add(
      'brass',
      lathe(
        [
          [0, 0],
          [0.06, 0],
          [0.07, 0.01],
          [0.03, 0.018],
          [0, 0.02]
        ],
        16
      ),
      {
        m: placeAt(0, 0, 0, { rx: PI / 2, s: [1, 1, 1.4] })
      }
    );
    for (const s of [-1, 1]) {
      k.add(
        'brass',
        tube(
          [
            [0, -0.03, 0.02],
            [s * 0.05, -0.07, 0.07],
            [s * 0.11, -0.05, 0.09],
            [s * 0.11, 0.0, 0.09]
          ],
          0.006,
          14,
          5
        )
      );
      k.add(
        'brass',
        lathe(
          [
            [0, 0],
            [0.02, 0.002],
            [0.03, 0.012],
            [0.016, 0.014]
          ],
          10
        ),
        { m: placeAt(s * 0.11, 0, 0.09) }
      );
      k.put(candlePart(0.08), placeAt(s * 0.11, 0.012, 0.09));
    }
    k.put(bowPart(true), placeAt(0, -0.05, 0.04, { s: 0.12 }));
  });

/** fir garland with lights hung round an arched doorway; m = frame on the wall face, base centre */
export const archGarland = (K, m, w, h) => {
  const q = segPts(w + 0.16, h - w * 0.28 + 0.06, w * 0.28 + 0.04, 9).slice(1, -1),
    p = [[-(w + 0.16) / 2, 0.5], ...q, [(w + 0.16) / 2, 0.5]].map(([x, y]) => vec3(x, y, 0.05).applyMatrix4(m));
  firRope(K, p, { drape: 0, size: 0.62, density: 26 });
  K.put(bowPart(true), m.clone().multiply(placeAt(0, h + 0.1, 0.09, { s: 0.3 })));
};

/** waypoints round a spiral flight, at the walking line */
export function helixPath({ x, z, R }, y0, y1, turns, face = 0, land = 1.26) {
  const span = turns * TAU - land,
    n = ceil(span / 0.42),
    a0 = face + land / 2;
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + (i / n) * span;
    return [x + sin(a) * R * 0.58, lerp(y0, y1, i / n), z + cos(a) * R * 0.58];
  }).concat([[x + sin(face) * R * 0.7, y1, z + cos(face) * R * 0.7]]);
}
