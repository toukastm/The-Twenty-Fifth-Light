import * as THREE from 'three';
import {
  Geo,
  TAU,
  basis,
  chamferBox,
  frustum,
  lathe,
  part,
  pillow,
  placeAt,
  rng,
  tube,
  vec3
} from '../core/geometry.js';
const { PI, sin, cos, round, pow } = Math;

/* ---------- Facades, windows, doors, roofs ---------- */

/** window-box of fir sprigs, berries & snow */
export const firSprigPart = () =>
  part('sprig', k => {
    for (let i = 0; i < 9; i++) {
      const t = i / 8,
        s = (1 - t) * 0.09 + 0.02;
      for (const d of [-1, 1])
        k.add(
          'greens',
          new Geo()
            .quadFlat(
              [0, 0, t * 0.24],
              [d * s, 0.012, t * 0.24 + 0.05],
              [d * s * 0.92, 0.006, t * 0.24 + 0.066],
              [0, -0.004, t * 0.24 + 0.02],
              [0, 1, 0]
            )
            .quadFlat(
              [0, 0, t * 0.24],
              [d * s, 0.012, t * 0.24 + 0.05],
              [d * s * 0.92, 0.006, t * 0.24 + 0.066],
              [0, -0.004, t * 0.24 + 0.02],
              [0, -1, 0]
            ),
          { color: i & 1 ? '#274b34' : '#1c3a28' }
        );
      k.add(
        'greens',
        new Geo().quadFlat(
          [-0.006, 0.004, 0],
          [0.006, 0.004, 0],
          [0.004, 0.004, 0.27],
          [-0.004, 0.004, 0.27],
          [0, 1, 0]
        ),
        { color: '#3b2a1c' }
      );
    }
  });
export const berryPart = () =>
  part('berry', k => k.add('paint', new THREE.IcosahedronGeometry(0.02, 1), { color: '#b3131b' }));

/** Advent wreath with a ribbon bow */
export function wreath(k, R = 0.24) {
  const r = rng(5);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU,
      q = R + r(-0.03, 0.03),
      t = vec3(cos(a), -sin(a), 0),
      o = vec3(sin(a), cos(a), 0)
        .multiplyScalar(r(-0.8, 0.8))
        .add(vec3(0, 0, r(0.1, 0.9))),
      Z = t.clone().add(o.multiplyScalar(0.8)).normalize(),
      X = vec3(0, 0, 1).cross(Z).normalize(),
      Y = Z.clone().cross(X);
    k.put(firSprigPart(), basis(X, Y, Z, vec3(sin(a) * q, cos(a) * q, 0.03)).scale(vec3(0.8, 0.8, 0.62)));
    if (i % 4 === 0) k.put(berryPart(), placeAt(sin(a + 0.03) * R, cos(a + 0.03) * R, 0.085));
  }
  for (const s of [-1, 1]) {
    k.add(
      'paint',
      tube(
        [
          [0, -R, 0.09],
          [s * 0.07, -R + 0.07, 0.13],
          [s * 0.15, -R + 0.03, 0.1],
          [s * 0.08, -R - 0.03, 0.12],
          [0, -R, 0.1]
        ],
        0.016,
        18,
        5
      ),
      {
        color: '#a3161c'
      }
    );
    k.add(
      'paint',
      tube(
        [
          [0, -R, 0.1],
          [s * 0.05, -R - 0.1, 0.12],
          [s * 0.09, -R - 0.22, 0.09]
        ],
        0.014,
        10,
        5
      ),
      {
        color: '#a3161c'
      }
    );
  }
}

/** wrought-iron wall lantern on a scrolled bracket */
export const lanternPart = () =>
  part('lantern', k => {
    k.add('iron', chamferBox(0.07, 0.36, 0.02, 0.006), { m: placeAt(0, 0, 0.01) });
    k.add(
      'iron',
      tube(
        [
          [0, 0.12, 0.02],
          [0, 0.2, 0.16],
          [0, 0.17, 0.34],
          [0, 0.06, 0.42]
        ],
        0.012,
        20,
        6
      )
    );
    k.add(
      'iron',
      tube(
        Array.from({ length: 16 }, (_, i) => {
          const a = i * 0.55,
            q = 0.085 * (1 - i / 18);
          return [0, 0.02 - sin(a) * q, 0.11 + cos(a) * q * -1];
        }),
        0.008,
        40,
        5
      )
    );
    k.at(placeAt(0, -0.22, 0.42), () => {
      k.add('lamp', frustum(6, 0.062, 0.092, 0.22), { m: placeAt(0, 0, 0) });
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + (PI / 6) * 0,
          b = 0.072 / cos(PI / 6),
          t = 0.106 / cos(PI / 6);
        k.add(
          'iron',
          tube(
            [
              [sin(a + PI / 6) * b, 0, cos(a + PI / 6) * b],
              [sin(a + PI / 6) * t, 0.22, cos(a + PI / 6) * t]
            ],
            0.008,
            2,
            4
          )
        );
      }
      k.add('iron', frustum(6, 0.08, 0.07, 0.025, { bottom: true }), { m: placeAt(0, -0.02, 0) });
      k.add('iron', frustum(6, 0.135, 0.03, 0.12, { bottom: true }), { m: placeAt(0, 0.22, 0) });
      k.add(
        'iron',
        lathe(
          [
            [0.0, 0],
            [0.03, 0.01],
            [0.012, 0.03],
            [0.02, 0.05],
            [0, 0.08]
          ],
          8
        ),
        { m: placeAt(0, 0.33, 0) }
      );
    });
    k.add('snow', pillow(0.2, 0.2, 0.07), { m: placeAt(0, 0.06, 0.42) });
  });
export const iciclePart = v =>
  part('icicle' + v, k => {
    const r = rng(v + 40),
      p = [[0, 0]];
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      p.push([0.5 * pow(1 - t, 0.8) * (1 + r(-0.22, 0.22)) + 0.012, -t]);
    }
    p.push([0, -1.01]);
    k.add('ice', lathe(p.reverse(), 7));
  });

/** Object3D.clone() JSON-copies userData. Hiding object references keeps clone() instant; a clone is
   a static copy that shares all geometry — call the factory again for a second openable house.
   Height and footprint are measured from the finished model. */
export function finishUserData(G) {
  const b = new THREE.Box3().setFromObject(G),
    r1 = v => round(v * 10) / 10;
  Object.assign(G.userData, {
    height: r1(b.max.y),
    footprint: [r1(b.max.x - b.min.x), r1(b.max.z - b.min.z)],
    footprintOffset: [r1((b.max.x + b.min.x) / 2), r1((b.max.z + b.min.z) / 2)]
  });
  for (const k of ['parts', 'anchors', 'interiorLight', 'extraLights', 'lanternLight', 'state'])
    if (G.userData[k]) Object.defineProperty(G.userData, k, { value: G.userData[k], enumerable: false });
  return G;
}
