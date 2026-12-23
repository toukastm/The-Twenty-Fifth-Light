import * as THREE from 'three';
import {
  Geo,
  TAU,
  extrude,
  frustum,
  lathe,
  part,
  placeAt,
  rectProfile,
  rectPts,
  rng,
  segPts,
  sweep,
  taperedHorn,
  tube,
  vec3
} from '../core/geometry.js';
import { ornamentParts, surfaceOfRevolution, taperedTube } from './greenery.js';
import {
  addBox,
  adventWreathPart,
  candlePart,
  candlestickPart,
  cushion,
  firRope,
  giftPart,
  turnedLeg
} from './interior.js';
const { PI, sin, cos, abs, pow } = Math;

/* ---------- Furniture and hearths ---------- */
export const DARK_OAK = '#8f6a4a';
const PAINTED_WOOD = ['#2f4a42', '#6b2a24', '#33475e'];
const FURNITURE = {
  /* [builder, width, depth, height] — centred footprints */
  table: [
    k => {
      addBox(k, 'oak', 1.5, 0.045, 0.86, 0, 0.755, 0, undefined, 0.014);
      addBox(k, 'oak', 1.3, 0.09, 0.03, 0, 0.69, 0.36);
      addBox(k, 'oak', 1.3, 0.09, 0.03, 0, 0.69, -0.36);
      for (const s of [-1, 1]) {
        addBox(k, 'oak', 0.03, 0.09, 0.7, s * 0.64, 0.69, 0);
        for (const q of [-1, 1]) k.add('oak', turnedLeg(0.73, 0.036), { m: placeAt(s * 0.64, 0, q * 0.34) });
      }
      for (const s of [-1, 1]) addBox(k, 'oak', 0.05, 0.05, 0.64, s * 0.64, 0.12, 0);
      addBox(k, 'oak', 1.24, 0.05, 0.05, 0, 0.12, 0);
      addBox(k, 'fabric', 1.52, 0.004, 0.34, 0, 0.78, 0, '#a3231f', 0.001);
      addBox(k, 'fabric', 0.012, 0.2, 0.34, 0.757, 0.69, 0, '#a3231f', 0.002);
      addBox(k, 'fabric', 0.012, 0.2, 0.34, -0.757, 0.69, 0, '#a3231f', 0.002);
      k.put(adventWreathPart(), placeAt(0, 0.782, 0));
      for (const [x, z, a] of [
        [-0.45, 0.28, 0],
        [0.45, 0.28, 0.3],
        [-0.45, -0.28, 2],
        [0.45, -0.28, 1]
      ]) {
        k.add(
          'ceramic',
          lathe(
            [
              [0, 0],
              [0.06, 0.002],
              [0.11, 0.012],
              [0.118, 0.02],
              [0.1, 0.014],
              [0, 0.01]
            ],
            18
          ),
          {
            m: placeAt(x, 0.778, z),
            color: '#f1ebdd'
          }
        );
        k.add(
          'ceramic',
          lathe(
            [
              [0, 0],
              [0.028, 0],
              [0.04, 0.04],
              [0.042, 0.075],
              [0.036, 0.07],
              [0.03, 0.01],
              [0, 0.01]
            ],
            12
          ),
          {
            m: placeAt(x + 0.2, 0.778, z, { ry: a }),
            color: '#3b5f86'
          }
        );
      }
    },
    1.52,
    0.88,
    0.8
  ],
  round: [
    k => {
      k.add(
        'oak',
        lathe(
          [
            [0, 0],
            [0.42, 0],
            [0.43, 0.02],
            [0.42, 0.04],
            [0, 0.04]
          ],
          30
        ),
        { m: placeAt(0, 0.7, 0) }
      );
      k.add('oak', turnedLeg(0.7, 0.06));
      for (let i = 0; i < 3; i++)
        k.add(
          'oak',
          taperedHorn(
            [
              [0, 0.16, 0],
              [0.18, 0.12, 0],
              [0.34, 0.02, 0]
            ],
            [0.035, 0.03, 0.026],
            5
          ),
          {
            m: placeAt(0, 0, 0, { ry: (i * TAU) / 3 })
          }
        );
      k.put(candlestickPart(), placeAt(0.12, 0.74, -0.08));
      addBox(k, 'fabric', 0.18, 0.03, 0.13, -0.14, 0.755, 0.06, '#6b2a24', 0.006);
    },
    0.84,
    0.84,
    0.74
  ],
  chair: [
    k => {
      for (const s of [-1, 1]) {
        k.add('oak', turnedLeg(0.44, 0.02), { m: placeAt(s * 0.18, 0, 0.17) });
        k.add(
          'oak',
          taperedTube(
            [
              [s * 0.18, 0, -0.18],
              [s * 0.18, 0.45, -0.18],
              [s * 0.175, 0.95, -0.25]
            ],
            [0.018, 0.02, 0.015],
            7,
            0.4
          )
        );
        addBox(k, 'oak', 0.02, 0.02, 0.34, s * 0.18, 0.2, 0);
      }
      for (const z of [-0.18, 0.17]) addBox(k, 'oak', 0.34, 0.02, 0.02, 0, 0.16, z);
      addBox(k, 'fabric', 0.4, 0.035, 0.38, 0, 0.45, 0, '#c8a563', 0.014);
      for (const [y, h] of [
        [0.62, 0.05],
        [0.75, 0.05],
        [0.89, 0.08]
      ])
        addBox(k, 'oak', 0.34, h, 0.016, 0, y, -0.2 - (y - 0.45) * 0.14, undefined, 0.006);
    },
    0.42,
    0.44,
    0.95
  ],
  bench: [
    k => {
      addBox(k, 'oak', 1.4, 0.05, 0.34, 0, 0.45, 0, undefined, 0.012);
      for (const s of [-1, 1])
        k.add(
          'oak',
          extrude(
            [
              [-0.15, 0],
              [-0.12, 0.2],
              [-0.15, 0.43],
              [0.15, 0.43],
              [0.12, 0.2],
              [0.15, 0],
              [0.06, 0],
              [0, 0.07],
              [-0.06, 0]
            ],
            [],
            0.045,
            0.006
          ),
          { m: placeAt(s * 0.56 + 0.022, 0, 0, { ry: PI / 2 }) }
        );
      addBox(k, 'oak', 1.08, 0.07, 0.025, 0, 0.25, 0);
    },
    1.4,
    0.36,
    0.48
  ],
  armchair: [
    k => {
      k.add('fabric', cushion(0.66, 0.2, 0.6, 0.28), { m: placeAt(0, 0.38, 0.03) });
      k.add('fabric', cushion(0.72, 0.78, 0.2, 0.3), { m: placeAt(0, 0.74, -0.3, { rx: -0.14 }) });
      for (const s of [-1, 1]) {
        k.add('fabric', cushion(0.16, 0.36, 0.66, 0.3), { m: placeAt(s * 0.38, 0.46, 0) });
        k.add('fabric', cushion(0.12, 0.44, 0.18, 0.35), { m: placeAt(s * 0.33, 0.92, -0.26, { rx: -0.14 }) });
      }
      addBox(k, 'fabric', 0.74, 0.18, 0.6, 0, 0.24, 0, undefined, 0.02);
      for (const s of [-1, 1])
        for (const z of [-0.26, 0.27]) k.add('oak', turnedLeg(0.15, 0.028), { m: placeAt(s * 0.32, 0, z) });
      k.add('fabric', cushion(0.36, 0.34, 0.12, 0.45), {
        m: placeAt(0.06, 0.6, -0.14, { rx: -0.3, rz: 0.16 }),
        color: [1.5, 1.25, 0.8]
      });
    },
    0.9,
    0.78,
    1.1,
    ['fabric']
  ],
  shelf: [
    k => {
      const W = 1.1,
        H = 2.05,
        D = 0.3;
      for (const s of [-1, 1]) addBox(k, 'oak', 0.035, H, D, s * (W / 2), H / 2, 0);
      addBox(k, 'oak', W, H, 0.015, 0, H / 2, -D / 2 + 0.01, DARK_OAK);
      addBox(k, 'oak', W + 0.12, 0.06, D + 0.06, 0, H + 0.02, 0.02, undefined, 0.018);
      addBox(k, 'oak', W + 0.04, 0.1, D + 0.02, 0, 0.05, 0.01);
      const bk = part('book', q => addBox(q, 'paint', 1, 1, 1, 0, 0.5, 0, undefined, 0.04)),
        r = rng(12);
      for (let i = 0; i < 6; i++) {
        const y = 0.12 + i * 0.33;
        addBox(k, 'oak', W - 0.03, 0.024, D - 0.02, 0, y, 0);
        let x = -W / 2 + 0.03;
        while (x < W / 2 - 0.07) {
          if (r() < 0.07) {
            x += r(0.04, 0.12);
            continue;
          }
          const w = r(0.018, 0.045),
            h = r(0.17, 0.27),
            d = r(0.15, 0.22);
          if (x + w > W / 2 - 0.03) break;
          k.put(
            bk,
            placeAt(x + w / 2, y + 0.012, 0.1 - d / 2 + 0.02, { s: [w * 0.94, h, d], rz: r() < 0.06 ? 0.18 : 0 }),
            r.pick(['#6b1d1d', '#24402f', '#22324e', '#7a5a28', '#4a2c1c', '#8a3a24', '#d2c09a', '#3a2a3c'])
          );
          x += w;
        }
      }
      k.put(candlestickPart(), placeAt(-0.35, H + 0.05, 0.02));
      firRope(k, [vec3(-W / 2, H + 0.07, 0.12), vec3(0, H + 0.07, 0.14), vec3(W / 2, H + 0.07, 0.12)], {
        drape: 0,
        size: 0.55
      });
    },
    1.2,
    0.36,
    2.15
  ],
  bed: [
    k => {
      const W = 1.5,
        L = 2.05;
      for (const s of [-1, 1]) {
        k.add('oak', turnedLeg(1.35, 0.045), { m: placeAt((s * W) / 2, 0, -L / 2) });
        k.add('oak', turnedLeg(0.95, 0.042), { m: placeAt((s * W) / 2, 0, L / 2) });
        addBox(k, 'oak', 0.04, 0.2, L, (s * W) / 2, 0.38, 0);
        for (const [y, z] of [
          [1.38, -L / 2],
          [0.98, L / 2]
        ])
          k.add('oak', new THREE.SphereGeometry(0.05, 10, 8), { m: placeAt((s * W) / 2, y, z) });
      }
      k.add(
        'oak',
        extrude(
          [
            [-W / 2, 0.35],
            [-W / 2, 1.05],
            ...segPts(W, 1.05, 0.22, 12, 1.05).slice(1, -1),
            [W / 2, 1.05],
            [W / 2, 0.35]
          ],
          [],
          0.04,
          0.006
        ),
        { m: placeAt(0, 0, -L / 2 - 0.02) }
      );
      addBox(k, 'oak', W, 0.5, 0.04, 0, 0.55, L / 2);
      k.add('fabric', cushion(W - 0.06, 0.26, L - 0.08, 0.22, 12), { m: placeAt(0, 0.54, 0), color: [1.3, 1.27, 1.2] });
      k.add('fabric', cushion(W + 0.06, 0.2, L * 0.68, 0.24, 14), { m: placeAt(0, 0.66, 0.24) });
      k.add('fabric', cushion(W + 0.07, 0.1, 0.3, 0.3), { m: placeAt(0, 0.735, -0.36), color: [1.5, 1.45, 1.35] });
      for (const s of [-1, 1])
        k.add('fabric', cushion(0.62, 0.18, 0.42, 0.42), {
          m: placeAt(s * 0.35, 0.76, -0.76, { rx: 0.25 }),
          color: [1.5, 1.46, 1.38]
        });
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          addBox(
            k,
            'fabric',
            0.24,
            0.006,
            0.24,
            (i - 1.5) * 0.34,
            0.757,
            0.0 + j * 0.27 - 0.12,
            (i + j) & 1 ? [1.5, 1.35, 1.1] : [0.55, 0.5, 0.62],
            0.002
          );
    },
    1.62,
    2.16,
    1.4,
    ['fabric']
  ],
  bedstee: [
    k => {
      const W = 2.1,
        H = 2.15,
        D = 1.15;
      for (const s of [-1, 1]) addBox(k, 'paint', 0.14, H, D, s * (W / 2 - 0.07), H / 2, 0, PAINTED_WOOD[0]);
      addBox(k, 'paint', W, 0.16, D, 0, H - 0.08, 0, PAINTED_WOOD[0]);
      addBox(k, 'paint', W, H, 0.04, 0, H / 2, -D / 2 + 0.02, '#d9ceb4');
      addBox(k, 'paint', W, 0.62, 0.06, 0, 0.31, D / 2 - 0.03, PAINTED_WOOD[0]);
      for (const s of [-1, 1])
        k.add(
          'paint',
          sweep(
            [
              [0.02, 0],
              [0.01, 0.016],
              [-0.01, 0.016],
              [-0.02, 0]
            ],
            rectPts(s * 0.46, 0.1, 0.74, 0.42),
            { closed: true }
          ),
          { m: placeAt(0, 0, D / 2), color: '#c9a45c' }
        );
      addBox(k, 'paint', W + 0.14, 0.09, D + 0.1, 0, H + 0.03, 0.02, '#c9a45c', 0.03);
      k.add('fabric', cushion(W - 0.34, 0.24, D - 0.16, 0.24), { m: placeAt(0, 0.72, 0), color: [1.3, 1.26, 1.18] });
      k.add('fabric', cushion(1.2, 0.18, D - 0.14, 0.26), { m: placeAt(0.24, 0.82, 0.0), color: '#8d1f24' });
      k.add('fabric', cushion(0.4, 0.2, 0.7, 0.4), { m: placeAt(-0.62, 0.9, 0), color: [1.5, 1.46, 1.38] });
      const cu = part('bcurt', q => {
        const g = new Geo(),
          n = 14,
          a = i => [i / n, 0.045 * sin((i / n) * TAU * 3)];
        for (let i = 0; i < n; i++) {
          const p = a(i),
            s = a(i + 1);
          g.quadFlat([p[0], 0, p[1]], [s[0], 0, s[1]], [s[0], -1, s[1]], [p[0], -1, p[1]], [0, 0, 1]);
        }
        q.add('fabric', g);
      });
      for (const s of [0, 1])
        k.put(cu, placeAt(s ? W / 2 - 0.5 : -W / 2 + 0.14, H - 0.16, D / 2 - 0.05, { s: [0.36, 1.36, 1] }), '#c8a563');
      addBox(k, 'oak', 0.6, 0.3, 0.3, 0, 0.15, D / 2 + 0.2);
    },
    2.12,
    1.2,
    2.2
  ],
  wardrobe: [
    k => {
      const W = 1.25,
        H = 2.0,
        D = 0.55,
        c = PAINTED_WOOD[2];
      addBox(k, 'paint', W, H, D, 0, H / 2 + 0.05, 0, c);
      addBox(k, 'paint', W + 0.14, 0.12, D + 0.1, 0, H + 0.1, 0.02, '#b8923f', 0.04);
      addBox(k, 'paint', W + 0.08, 0.12, D + 0.06, 0, 0.06, 0.01, '#b8923f', 0.02);
      for (const s of [-1, 1]) {
        for (const [y, h] of [
          [0.22, 0.62],
          [0.96, 0.98]
        ]) {
          addBox(k, 'paint', 0.46, h, 0.016, s * 0.29, y + h / 2, D / 2 + 0.004, '#d8c69c', 0.006);
          k.add(
            'paint',
            sweep(
              [
                [0.024, 0],
                [0.012, 0.02],
                [-0.01, 0.02],
                [-0.02, 0]
              ],
              rectPts(s * 0.29, y, 0.46, h),
              { closed: true }
            ),
            { m: placeAt(0, 0, D / 2 + 0.004), color: '#8c2a22' }
          );
          for (let i = 0; i < 6; i++)
            k.add('paint', new THREE.SphereGeometry(0.03, 8, 6), {
              m: placeAt(s * 0.29 + sin((i * PI) / 3) * 0.055, y + h / 2 + cos((i * PI) / 3) * 0.055, D / 2 + 0.014, {
                s: [1, 1, 0.3]
              }),
              color: i & 1 ? '#a3231f' : '#33475e'
            });
          k.add('paint', new THREE.SphereGeometry(0.028, 8, 6), {
            m: placeAt(s * 0.29, y + h / 2, D / 2 + 0.018, { s: [1, 1, 0.4] }),
            color: '#d8a03a'
          });
        }
        k.add('brass', new THREE.SphereGeometry(0.018, 8, 6), { m: placeAt(s * 0.035, 1.1, D / 2 + 0.025) });
      }
    },
    1.4,
    0.64,
    2.2
  ],
  chest: [
    k => {
      const W = 1.0,
        D = 0.5;
      addBox(k, 'oak', W, 0.4, D, 0, 0.24, 0, DARK_OAK, 0.012);
      k.add('oak', extrude(segPts(D, 0.0, 0.18, 12, -0.02), [], W, 0.008), {
        m: placeAt(-W / 2, 0.45, 0, { ry: PI / 2 }),
        color: DARK_OAK
      });
      for (const x of [-0.36, 0, 0.36]) {
        addBox(k, 'iron', 0.05, 0.42, D + 0.016, x, 0.24, 0);
        k.add('iron', sweep(rectProfile(0.012, 0, 0.05, 0.002), segPts(D, 0.0, 0.18, 12).slice(1, -1)), {
          m: placeAt(x - 0.025, 0.455, 0, { ry: PI / 2 })
        });
      }
      addBox(k, 'iron', 0.1, 0.12, 0.02, 0, 0.4, D / 2 + 0.014);
      for (const s of [-1, 1])
        k.add('iron', new THREE.TorusGeometry(0.05, 0.009, 5, 12, PI), {
          m: placeAt(s * (W / 2 + 0.012), 0.3, 0, { ry: PI / 2, rz: PI })
        });
    },
    1.04,
    0.54,
    0.66
  ],
  desk: [
    k => {
      addBox(k, 'oak', 1.3, 0.04, 0.66, 0, 0.76, 0);
      for (const s of [-1, 1]) {
        addBox(k, 'oak', 0.36, 0.66, 0.58, s * 0.44, 0.38, 0, DARK_OAK);
        for (let i = 0; i < 3; i++) {
          addBox(k, 'oak', 0.3, 0.17, 0.018, s * 0.44, 0.16 + i * 0.21, 0.295, undefined, 0.01);
          k.add('brass', new THREE.SphereGeometry(0.013, 8, 6), { m: placeAt(s * 0.44, 0.16 + i * 0.21, 0.318) });
        }
      }
      k.put(candlestickPart(), placeAt(0.48, 0.782, -0.16));
      k.add('ceramic', new THREE.SphereGeometry(0.15, 20, 14), {
        m: placeAt(-0.42, 1.02, -0.1, { rz: 0.4 }),
        color: '#8fa7a0'
      });
      k.add('brass', new THREE.TorusGeometry(0.17, 0.008, 6, 28), { m: placeAt(-0.42, 1.02, -0.1, { ry: 0.4 }) });
      k.add(
        'oak',
        lathe(
          [
            [0, 0],
            [0.1, 0],
            [0.09, 0.02],
            [0.02, 0.04],
            [0.015, 0.09]
          ],
          14
        ),
        { m: placeAt(-0.42, 0.78, -0.1) }
      );
      for (const [x, z, a] of [
        [0, 0.1, 0.1],
        [0.12, 0.02, -0.2]
      ])
        addBox(k, 'fabric', 0.22, 0.003, 0.3, x, 0.783, z, [1.5, 1.42, 1.2], 0.001, { ry: a });
      k.add(
        'paint',
        taperedHorn(
          [
            [0.1, 0.79, 0.12],
            [0.16, 0.9, 0.08],
            [0.24, 0.99, 0.02]
          ],
          [0.002, 0.01, 0.002],
          4
        ),
        {
          color: '#efe8d8'
        }
      );
    },
    1.34,
    0.7,
    1.2
  ],
  dresser: [
    k => {
      const W = 1.5;
      addBox(k, 'paint', W, 0.9, 0.46, 0, 0.45, 0, PAINTED_WOOD[0]);
      addBox(k, 'oak', W + 0.06, 0.04, 0.52, 0, 0.92, 0.01);
      for (const x of [-0.5, 0, 0.5]) {
        addBox(k, 'paint', 0.42, 0.58, 0.016, x, 0.36, 0.235, '#3c5c52', 0.012);
        addBox(k, 'paint', 0.42, 0.14, 0.016, x, 0.78, 0.235, '#3c5c52', 0.01);
        for (const y of [0.5, 0.78]) k.add('brass', new THREE.SphereGeometry(0.014, 8, 6), { m: placeAt(x, y, 0.256) });
      }
      for (const s of [-1, 1]) addBox(k, 'paint', 0.035, 1.1, 0.24, s * (W / 2 - 0.02), 1.49, -0.1, PAINTED_WOOD[0]);
      addBox(k, 'paint', W, 1.1, 0.015, 0, 1.49, -0.215, '#d9ceb4');
      addBox(k, 'paint', W + 0.1, 0.07, 0.32, 0, 2.06, -0.08, PAINTED_WOOD[0], 0.02);
      const pl = part('plate', q =>
          q.add(
            'ceramic',
            lathe(
              [
                [0, 0],
                [0.06, 0.004],
                [0.1, 0.016],
                [0.108, 0.024],
                [0.09, 0.016],
                [0, 0.01]
              ],
              18
            )
          )
        ),
        cp = part('cup', q => {
          q.add(
            'ceramic',
            lathe(
              [
                [0, 0],
                [0.026, 0],
                [0.038, 0.03],
                [0.041, 0.07],
                [0.036, 0.066],
                [0.028, 0.01],
                [0, 0.01]
              ],
              12
            )
          );
          q.add('ceramic', new THREE.TorusGeometry(0.02, 0.005, 5, 10), { m: placeAt(0.046, 0.036, 0) });
        });
      for (const y of [1.28, 1.64]) {
        addBox(k, 'paint', W - 0.04, 0.022, 0.22, 0, y, -0.1, PAINTED_WOOD[0]);
        for (let i = 0; i < 6; i++)
          k.put(
            pl,
            placeAt(-0.58 + i * 0.232, y + 0.115, -0.17, { rx: 1.35, s: 0.95 }),
            i % 3 === 1 ? '#4a6f9c' : '#f0e8d8'
          );
        for (let i = 0; i < 5; i++)
          k.put(cp, placeAt(-0.5 + i * 0.25, y + 0.012, -0.03, { ry: i }), i & 1 ? '#f0e8d8' : '#4a6f9c');
      }
      for (const [x, s] of [
        [-0.5, 1],
        [0.42, 0.8]
      ])
        k.add(
          'copper',
          lathe(
            [
              [0, 0],
              [0.09, 0],
              [0.12, 0.08],
              [0.1, 0.16],
              [0.05, 0.2],
              [0.055, 0.22],
              [0, 0.22]
            ],
            18
          ),
          {
            m: placeAt(x, 0.94, 0.02, { s })
          }
        );
      k.put(giftPart(4), placeAt(0.0, 0.94, 0.04, { s: 0.7 }));
      firRope(k, [vec3(-W / 2, 2.1, 0.08), vec3(0, 2.1, 0.1), vec3(W / 2, 2.1, 0.08)], { drape: 0, size: 0.55 });
    },
    1.56,
    0.52,
    2.2
  ],
  range: [
    k => {
      addBox(k, 'brick', 1.3, 0.78, 0.7, 0, 0.39, 0, undefined, 0.01);
      addBox(k, 'cast', 1.38, 0.05, 0.78, 0, 0.805, 0.01, undefined, 0.014);
      for (const x of [-0.32, 0.3]) {
        addBox(k, 'cast', 0.36, 0.3, 0.03, x, 0.42, 0.355, undefined, 0.01);
        k.add(
          'brass',
          taperedHorn(
            [
              [x - 0.1, 0.5, 0.38],
              [x + 0.1, 0.5, 0.38]
            ],
            [0.008, 0.008],
            5
          )
        );
      }
      addBox(k, 'ember', 0.24, 0.05, 0.01, -0.32, 0.2, 0.358);
      for (const [x, z] of [
        [-0.34, 0.05],
        [0.3, 0.08]
      ])
        k.add(
          'cast',
          lathe(
            [
              [0, 0],
              [0.15, 0],
              [0.15, 0.012],
              [0.11, 0.014],
              [0.1, 0.008],
              [0, 0.008]
            ],
            20
          ),
          {
            m: placeAt(x, 0.83, z)
          }
        );
      k.add(
        'copper',
        lathe(
          [
            [0, 0],
            [0.13, 0],
            [0.15, 0.05],
            [0.14, 0.14],
            [0.07, 0.19],
            [0.04, 0.2],
            [0.045, 0.215],
            [0, 0.22]
          ],
          20
        ),
        {
          m: placeAt(0.3, 0.84, 0.08)
        }
      );
      k.add(
        'copper',
        taperedHorn(
          [
            [0.43, 0.95, 0.08],
            [0.5, 1.02, 0.08],
            [0.54, 1.03, 0.08]
          ],
          [0.03, 0.02, 0.013],
          7
        )
      );
      k.add(
        'copper',
        tube(
          [
            [0.2, 1.02, 0.08],
            [0.24, 1.15, 0.08],
            [0.36, 1.15, 0.08],
            [0.4, 1.02, 0.08]
          ],
          0.008,
          12,
          6
        )
      );
      k.add(
        'copper',
        lathe(
          [
            [0, 0],
            [0.14, 0],
            [0.155, 0.02],
            [0.155, 0.17],
            [0.165, 0.175],
            [0.15, 0.165],
            [0.14, 0.02],
            [0, 0.015]
          ],
          22
        ),
        {
          m: placeAt(-0.34, 0.84, 0.05)
        }
      );
      k.add(
        'cast',
        taperedTube(
          [
            [-0.5, 0.8, -0.22],
            [-0.5, 1.7, -0.22]
          ],
          [0.075, 0.075],
          12,
          0.5
        )
      );
      addBox(k, 'iron', 1.3, 0.025, 0.025, 0, 1.72, 0.1);
      for (let i = 0; i < 5; i++)
        k.add(
          'copper',
          lathe(
            [
              [0, 0],
              [0.07 + i * 0.01, 0],
              [0.085 + i * 0.01, 0.07],
              [0.08 + i * 0.01, 0.07],
              [0.066 + i * 0.01, 0.006],
              [0, 0.006]
            ],
            16
          ),
          {
            m: placeAt(-0.1 + i * 0.16, 1.42, 0.1, { rx: PI / 2 })
          }
        );
    },
    1.4,
    0.8,
    1.0
  ],
  barrel: [
    k => {
      k.add(
        'oak',
        surfaceOfRevolution(
          (t, a) => [(0.2 + 0.07 * sin(PI * t)) * (1 - 0.015 * pow(abs(cos(a * 8)), 12)), t * 0.72],
          48,
          8
        ),
        { color: DARK_OAK }
      );
      k.add('oak', frustum(20, 0.2, 0.2, 0.02), { m: placeAt(0, 0.68, 0) });
      for (const t of [0.08, 0.3, 0.7, 0.92])
        k.add(
          'iron',
          new THREE.CylinderGeometry(0.203 + 0.07 * sin(PI * t), 0.203 + 0.07 * sin(PI * t), 0.045, 26, 1, true),
          {
            m: placeAt(0, t * 0.72, 0)
          }
        );
    },
    0.56,
    0.56,
    0.74
  ],
  crate: [
    k => {
      for (let i = 0; i < 4; i++) {
        const y = 0.06 + i * 0.12;
        for (const s of [-1, 1]) {
          addBox(k, 'oak', 0.62, 0.1, 0.018, 0, y, s * 0.22);
          addBox(k, 'oak', 0.018, 0.1, 0.42, s * 0.31, y, 0);
        }
      }
      for (const s of [-1, 1]) for (const q of [-1, 1]) addBox(k, 'oak', 0.04, 0.5, 0.04, s * 0.28, 0.25, q * 0.19);
      k.add('fabric', cushion(0.5, 0.16, 0.34, 0.5), { m: placeAt(0, 0.4, 0), color: '#a68f68' });
      for (let i = 0; i < 7; i++)
        k.put(
          ornamentParts.ball(),
          placeAt(((i % 4) - 1.5) * 0.12, 0.49, (i >> 2) * 0.14 - 0.07, { s: 0.045 }),
          ['#b00f1c', '#d8a03a', '#e2c79a'][i % 3]
        );
    },
    0.66,
    0.48,
    0.52
  ],
  horse: [
    k => {
      const body = [
        [-0.3, 0.42],
        [-0.34, 0.5],
        [-0.3, 0.58],
        [-0.1, 0.56],
        [0.12, 0.58],
        [0.2, 0.74],
        [0.3, 0.84],
        [0.42, 0.82],
        [0.46, 0.74],
        [0.36, 0.72],
        [0.3, 0.6],
        [0.28, 0.48],
        [0.22, 0.42],
        [0.26, 0.16],
        [0.2, 0.16],
        [0.12, 0.4],
        [-0.14, 0.4],
        [-0.24, 0.16],
        [-0.3, 0.16],
        [-0.22, 0.4]
      ];
      k.add('paint', extrude(body, [], 0.14, 0.03), { m: placeAt(0, 0, -0.07), color: '#efe6d6' });
      for (const s of [-1, 1])
        k.add(
          'oak',
          sweep(rectProfile(0.05, -0.02, 0.02, 0.006), [
            [-0.5, 0.14],
            [-0.3, 0.05],
            [0, 0.02],
            [0.3, 0.05],
            [0.5, 0.14]
          ]),
          { m: placeAt(0, 0, s * 0.1) }
        );
      addBox(k, 'paint', 0.22, 0.06, 0.18, -0.02, 0.6, 0, '#a3231f', 0.02);
      k.add(
        'paint',
        tube(
          [
            [0.2, 0.78, 0],
            [0.14, 0.7, 0],
            [0.1, 0.6, 0]
          ],
          0.03,
          10,
          6
        ),
        { color: '#4a2c1c' }
      );
      k.add(
        'paint',
        tube(
          [
            [-0.32, 0.54, 0],
            [-0.42, 0.5, 0],
            [-0.46, 0.36, 0]
          ],
          0.025,
          10,
          6
        ),
        { color: '#4a2c1c' }
      );
    },
    1.0,
    0.34,
    0.86
  ],
  sacks: [
    k => {
      for (const [x, y, z, a] of [
        [-0.22, 0.2, 0, 0.1],
        [0.24, 0.19, 0.06, -0.2],
        [0, 0.5, 0.02, 0.4]
      ]) {
        k.add('fabric', cushion(0.46, 0.4, 0.34, 0.62), { m: placeAt(x, y, z, { ry: a }), color: '#b39a6c' });
        k.add(
          'fabric',
          lathe(
            [
              [0.03, 0],
              [0.05, 0.04],
              [0.09, 0.09],
              [0.04, 0.08]
            ],
            10
          ),
          {
            m: placeAt(x, y + 0.18, z),
            color: '#b39a6c'
          }
        );
      }
    },
    0.95,
    0.5,
    0.74
  ],
  kachel: [
    k => {
      for (const [y, h, w] of [
        [0.1, 0.78, 0.92],
        [0.92, 0.9, 0.7]
      ])
        addBox(k, 'glaze', w, h, w * 0.88, 0, y + h / 2, 0, '#3f7a5c', 0.02);
      for (const [y, w] of [
        [0.05, 1.0],
        [0.89, 1.0],
        [1.85, 0.8]
      ])
        addBox(k, 'glaze', w, 0.09, w * 0.9, 0, y, 0, '#2c5c44', 0.03);
      for (let i = 0; i < 8; i++)
        k.add(
          'glaze',
          lathe(
            [
              [0, 0],
              [0.03, 0],
              [0.04, 0.03],
              [0.02, 0.06],
              [0.03, 0.09],
              [0, 0.12]
            ],
            8
          ),
          {
            m: placeAt(((i % 4) - 1.5) * 0.2, 1.89, i > 3 ? 0.28 : -0.28),
            color: '#c9a45c'
          }
        );
      addBox(k, 'cast', 0.34, 0.3, 0.03, 0, 0.46, 0.415, undefined, 0.01);
      for (let i = 0; i < 4; i++) addBox(k, 'ember', 0.2, 0.014, 0.006, 0, 0.38 + i * 0.05, 0.432, undefined, 0.002);
      for (const s of [-1, 1]) {
        addBox(k, 'oak', 0.34, 0.045, 0.86, s * 0.68, 0.44, 0);
        addBox(k, 'oak', 0.03, 0.42, 0.7, s * 0.78, 0.21, 0);
      }
    },
    1.72,
    0.9,
    2.0
  ],
  wheel: [
    k => {
      addBox(k, 'oak', 0.7, 0.04, 0.14, 0, 0.42, 0, undefined, 0.01, { rz: 0.16 });
      for (const [x, z] of [
        [-0.28, 0.07],
        [-0.28, -0.07],
        [0.28, 0]
      ])
        k.add('oak', turnedLeg(0.42, 0.018), { m: placeAt(x, 0, z) });
      k.add('oak', new THREE.TorusGeometry(0.26, 0.02, 6, 30), { m: placeAt(0.14, 0.76, 0) });
      for (let i = 0; i < 10; i++)
        k.add(
          'oak',
          taperedHorn(
            [
              [0.14, 0.76, 0],
              [0.14 + sin((i * TAU) / 10) * 0.25, 0.76 + cos((i * TAU) / 10) * 0.25, 0]
            ],
            [0.01, 0.008],
            5
          )
        );
      for (const s of [-1, 1]) addBox(k, 'oak', 0.03, 0.44, 0.02, 0.14, 0.6, s * 0.05);
      k.add('fabric', cushion(0.12, 0.22, 0.12, 0.7), { m: placeAt(-0.3, 0.84, 0), color: [1.5, 1.45, 1.3] });
      k.add(
        'oak',
        taperedHorn(
          [
            [-0.3, 0.4, 0],
            [-0.3, 0.94, 0]
          ],
          [0.012, 0.008],
          6
        )
      );
    },
    0.78,
    0.3,
    1.02
  ],
  stool: [
    k => {
      k.add(
        'oak',
        lathe(
          [
            [0, 0],
            [0.16, 0],
            [0.165, 0.02],
            [0.15, 0.035],
            [0, 0.03]
          ],
          18
        ),
        { m: placeAt(0, 0.42, 0) }
      );
      for (let i = 0; i < 3; i++)
        k.add(
          'oak',
          taperedTube(
            [
              [sin((i * TAU) / 3) * 0.09, 0.43, cos((i * TAU) / 3) * 0.09],
              [sin((i * TAU) / 3) * 0.17, 0, cos((i * TAU) / 3) * 0.17]
            ],
            [0.018, 0.014],
            7,
            0.3
          )
        );
    },
    0.34,
    0.34,
    0.46
  ]
};
export const furniturePart = n =>
  part('f-' + n, FURNITURE[n][0], FURNITURE[n][4] ? { tint: FURNITURE[n][4] } : undefined);

/** put a piece at x,z on floor y turned by ry, with its collider */
export function placeFurniture(K, nav, f, n, x, y, z, ry = 0, color, o = {}) {
  K.put(furniturePart(n), placeAt(x, y, z, { ry }), color);
  if (o.solid === false) return;
  const [, w, d, h] = FURNITURE[n],
    c = abs(cos(ry)),
    s = abs(sin(ry)),
    W = (w * c + d * s) / 2,
    D = (w * s + d * c) / 2;
  nav.wall(f, x - W, x + W, y, y + h, z - D, z + D, 'furniture');
}

export function addRug(K, x, y, z, w, d, v = 0, ry = 0) {
  const g = new Geo(),
    n = [0, 1, 0];
  g.quad(
    [-w / 2, 0, d / 2],
    [w / 2, 0, d / 2],
    [w / 2, 0, -d / 2],
    [-w / 2, 0, -d / 2],
    n,
    n,
    n,
    n,
    [0, v ? 0 : 0.5],
    [1, v ? 0 : 0.5],
    [1, v ? 0.5 : 1],
    [0, v ? 0.5 : 1]
  );
  K.add('rug', g, { m: placeAt(x, y + 0.012, z, { ry }) });
  addBox(K, 'fabric', w + 0.12, 0.009, d - 0.02, x, y + 0.005, z, '#d9ccb0', 0.003, { ry });
}
export const framedPainting = (K, cell, w, h, m) =>
  K.at(m, () => {
    const g = new Geo(),
      n = [0, 0, 1],
      u = (cell % 2) / 2,
      v = cell > 1 ? 0 : 0.5;
    g.quad(
      [-w / 2, -h / 2, 0.012],
      [w / 2, -h / 2, 0.012],
      [w / 2, h / 2, 0.012],
      [-w / 2, h / 2, 0.012],
      n,
      n,
      n,
      n,
      [u + 0.01, v + 0.01],
      [u + 0.49, v + 0.01],
      [u + 0.49, v + 0.49],
      [u + 0.01, v + 0.49]
    );
    K.add('art', g);
    K.add(
      'goldSatin',
      sweep(
        [
          [0.05, 0],
          [0.05, 0.02],
          [0.03, 0.035],
          [0.01, 0.022],
          [-0.012, 0.026],
          [-0.018, 0.008]
        ],
        rectPts(0, -h / 2, w, h),
        {
          closed: true
        }
      )
    );
  });

/** iron ring chandelier with candles & fir, hanging from height yTop */
export const chandelierPart = () =>
  part('chandelier', k => {
    k.add('iron', new THREE.TorusGeometry(0.36, 0.014, 6, 32), { m: placeAt(0, 0, 0, { rx: PI / 2 }) });
    for (let i = 0; i < 4; i++)
      k.add(
        'iron',
        taperedHorn(
          [
            [sin((i * PI) / 2) * 0.36, 0, cos((i * PI) / 2) * 0.36],
            [0, 0.42, 0]
          ],
          [0.006, 0.006],
          4
        )
      );
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + 0.39;
      k.add(
        'iron',
        lathe(
          [
            [0, 0],
            [0.035, 0.005],
            [0.03, 0.015],
            [0.014, 0.02]
          ],
          10
        ),
        {
          m: placeAt(sin(a) * 0.36, 0.012, cos(a) * 0.36)
        }
      );
      k.put(candlePart(0.1), placeAt(sin(a) * 0.36, 0.024, cos(a) * 0.36));
    }
    const p = [];
    for (let i = 0; i <= 14; i++) p.push(vec3(sin((i * TAU) / 14) * 0.36, -0.01, cos((i * TAU) / 14) * 0.36));
    firRope(k, p, { drape: 0.03, tie: 0.28, size: 0.5, lights: false });
  });
