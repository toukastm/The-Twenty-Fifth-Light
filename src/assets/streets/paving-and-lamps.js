import * as THREE from 'three';
import {
  Geo,
  Kit,
  TAU,
  archPts,
  basis,
  bezierPts,
  chamferBox,
  circlePts,
  clamp,
  extrude,
  fbm3,
  foilPts,
  frustum,
  hash2,
  lathe,
  lerp,
  noise3,
  part,
  pillow,
  placeAt,
  rectPts,
  rng,
  segPts,
  shift,
  smooth,
  snowGrid,
  snowLip,
  sweep,
  taperedHorn,
  tube,
  vec3
} from '../core/geometry.js';
import { materialLibrary } from '../materials/building.js';
import { bowPart, cable, catenary, surfaceOfRevolution } from '../parts/greenery.js';
import { berryPart, finishUserData, firSprigPart, iciclePart } from '../parts/facade.js';
import { mound, stringBulbs } from './fir.js';
const { PI, sin, cos, abs, min, max, floor, round, pow } = Math;

/* ---------- Streetlamps, street, plaza ---------- */
const CAST_IRON = 'cast';

/** wrought flat bar following a 2-D path in the XY plane */
const ironScroll = (k, pts, w = 0.026, d = 0.016, o = {}) =>
  k.add(
    o.mat || CAST_IRON,
    sweep(
      [
        [w / 2, -d],
        [w / 2, d],
        [-w / 2, d],
        [-w / 2, -d],
        [w / 2, -d]
      ],
      pts,
      {
        crease: 50,
        scale: o.taper ? t => lerp(1, o.taper, t) : null
      }
    )
  );

/** inward volute: starts at radius R on angle a0, winds `turns` towards the eye. dir ±1 */
const volute = (cx, cy, R, turns, a0, dir = 1, n = 30, end = 0.16) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      a = a0 + dir * t * turns * TAU,
      q = R * lerp(1, end, pow(t, 0.85));
    return [cx + cos(a) * q, cy + sin(a) * q];
  });

/** modelled acanthus leaf: lobed outline, sunk mid-rib, tip rolling outward. Base at origin, up +y, outward +z */
const acanthusPart = () =>
  part('acanthus', k => {
    const g = new Geo(),
      R = 9,
      C = 6,
      at = (i, j) => {
        const u = (i / C) * 2 - 1,
          v = j / R,
          W =
            0.5 *
            (0.5 + 0.62 * sin(PI * pow(v, 0.75) * 0.92)) *
            (1 - 0.9 * pow(v, 5)) *
            (1 + 0.16 * abs(sin(v * PI * 4.5)) * abs(u)),
          x = u * W;
        return [
          x,
          v - 0.16 * pow(max(0, v - 0.62) / 0.38, 2),
          0.1 * sin(v * PI) * (1 - 0.5 * u * u) +
            0.62 * pow(max(0, v - 0.45) / 0.55, 2) * 0.55 -
            0.07 * Math.exp(-u * u * 30) * (1 - v) +
            0.035 * cos(u * 9) * (1 - v * 0.5)
        ];
      };
    const nn = (i, j) => {
      const a = at(max(0, i - 1), j),
        b = at(min(C, i + 1), j),
        c = at(i, max(0, j - 1)),
        d = at(i, min(R, j + 1)),
        n = vec3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
          .cross(vec3(d[0] - c[0], d[1] - c[1], d[2] - c[2]))
          .normalize();
      return n.toArray();
    };
    for (const s of [1, -1])
      for (let j = 0; j < R; j++)
        for (let i = 0; i < C; i++) {
          const q = [
              [i, j],
              [i + 1, j],
              [i + 1, j + 1],
              [i, j + 1]
            ],
            P = q.map(([a, b]) => {
              const p = at(a, b);
              return [p[0], p[1], p[2] + (s > 0 ? 0.02 : 0)];
            }),
            n = q.map(([a, b]) => nn(a, b).map(v => v * s));
          g.quad(...P, ...n);
        }
    k.add(CAST_IRON, g);
  });
const ironBeads = (k, y, R, n, r, mat = CAST_IRON) => {
  const b = part('bead' + mat, q => q.add(mat, new THREE.SphereGeometry(1, 6, 4)));
  for (let i = 0; i < n; i++) k.put(b, placeAt(sin((i * TAU) / n) * R, y, cos((i * TAU) / n) * R, { s: r }));
};
const rosettePart = () =>
  part('rosette', k => {
    for (let i = 0; i < 8; i++)
      k.add(
        CAST_IRON,
        taperedHorn(
          [
            [0, 0, 0.02],
            [0, 0.5, 0.12],
            [0, 0.95, 0.02]
          ],
          [0.12, 0.24, 0.05],
          5
        ),
        {
          m: placeAt(0, 0, 0, { rz: (i * PI) / 4 })
        }
      );
    k.add(CAST_IRON, new THREE.SphereGeometry(0.3, 10, 6), { m: placeAt(0, 0, 0.06, { s: [1, 1, 0.6] }) });
  });

/** six-sided glass lantern; origin at its foot, ≈1.02 m to the finial tip */
const hexLanternPart = hang =>
  part('hexLantern' + hang, k => {
    const n = 6,
      a0 = 0.118,
      a1 = 0.2,
      H = 0.44,
      kf = 1 / cos(PI / 6),
      V = (ap, y, i) => {
        const a = ((i + 0.5) * TAU) / n;
        return [sin(a) * ap * kf, y, cos(a) * ap * kf];
      };
    // foot, pan & drop
    k.add(
      CAST_IRON,
      lathe(
        [
          [0, -0.17],
          [0.016, -0.165],
          [0.026, -0.145],
          [0.012, -0.12],
          [0.03, -0.095],
          [0.05, -0.07],
          [0.04, -0.045],
          [0.075, -0.02],
          [0.1, 0]
        ],
        14
      )
    );
    k.add(CAST_IRON, frustum(6, 0.135, 0.14, 0.028, { bottom: true, rot: PI / 6 }), { m: placeAt(0, -0.008, 0) });
    for (let i = 0; i < n; i++) {
      const b0 = V(a0, 0.02, i),
        b1 = V(a1, H, i),
        c0 = V(a0, 0.02, i + 1),
        c1 = V(a1, H, i + 1),
        L = (p, q, t) => p.map((v, j) => lerp(v, q[j], t)),
        an = ((i + 1) * TAU) / n,
        N = [sin(an), -0.18, cos(an)],
        ins = p => [p[0] * 0.965, p[1], p[2] * 0.965];
      k.add(CAST_IRON, taperedHorn([b0, L(b0, b1, 0.5), b1], [0.013, 0.013, 0.013], 4));
      k.add(CAST_IRON, taperedHorn([b0, c0], [0.013, 0.013], 4));
      k.add(CAST_IRON, taperedHorn([b1, c1], [0.017, 0.017], 4));
      const t = 0.74,
        m0 = L(b0, b1, t),
        m1 = L(c0, c1, t),
        mm = L(m0, m1, 0.5),
        tm = L(b1, c1, 0.5);
      k.add(CAST_IRON, taperedHorn([m0, m1], [0.007, 0.007], 4));
      k.add(CAST_IRON, taperedHorn([m0, L(mm, tm, 0.55), L(tm, b1, 0.0)], [0.0055, 0.0055, 0.0055], 4));
      k.add(CAST_IRON, taperedHorn([m1, L(mm, tm, 0.55)], [0.0055, 0.0055], 4)); // gothic heads
      k.add('lampGlass', new Geo().quadFlat(ins(b0), ins(c0), ins(c1), ins(b1), N));
      k.add(
        CAST_IRON,
        taperedHorn(
          [V(a1 + 0.012, H + 0.01, i), V(a1 + 0.035, H + 0.055, i), V(a1 + 0.012, H + 0.085, i)],
          [0.014, 0.018, 0.004],
          4
        )
      );
    }
    // ogee roof, pierced vent, finial
    const rf = [
      [0.232, H],
      [0.24, H + 0.018],
      [0.205, H + 0.05],
      [0.15, H + 0.095],
      [0.112, H + 0.145],
      [0.088, H + 0.185]
    ];
    k.add(CAST_IRON, frustum(6, 0.2, 0.232, 0.012, { bottom: true, rot: PI / 6 }), { m: placeAt(0, H - 0.012, 0) });
    for (let i = 0; i < rf.length - 1; i++)
      k.add(
        CAST_IRON,
        frustum(6, rf[i][0], rf[i + 1][0], rf[i + 1][1] - rf[i][1], { rot: PI / 6, top: i === rf.length - 2 }),
        {
          m: placeAt(0, rf[i][1], 0)
        }
      );
    for (let i = 0; i < 6; i++)
      k.add(
        CAST_IRON,
        taperedHorn(
          rf.map(([a, y]) => {
            const q = V(a, y, i);
            return q;
          }),
          rf.map(() => 0.009),
          4
        )
      );
    for (let i = 0; i < 10; i++)
      k.add(CAST_IRON, chamferBox(0.014, 0.06, 0.01, 0.003), {
        m: placeAt(sin((i * TAU) / 10) * 0.07, H + 0.213, cos((i * TAU) / 10) * 0.07, { ry: (i * TAU) / 10 })
      });
    k.add(
      CAST_IRON,
      lathe(
        [
          [0.0, H + 0.24],
          [0.1, H + 0.243],
          [0.104, H + 0.256],
          [0.07, H + 0.285],
          [0.04, H + 0.3],
          [0.022, H + 0.325],
          [0.04, H + 0.35],
          [0.044, H + 0.37],
          [0.02, H + 0.4],
          [0.008, H + 0.46],
          [0, H + 0.5]
        ],
        16
      )
    );
    if (hang) k.add(CAST_IRON, new THREE.TorusGeometry(0.03, 0.008, 6, 16), { m: placeAt(0, H + 0.52, 0) });
    // burner: porcelain holder, blown bulb, coiled filament on its supports
    k.add(CAST_IRON, new THREE.CylinderGeometry(0.008, 0.012, 0.1, 8), { m: placeAt(0, 0.06, 0) });
    k.add(
      'paint',
      lathe(
        [
          [0, 0.1],
          [0.024, 0.1],
          [0.028, 0.12],
          [0.022, 0.145],
          [0, 0.147]
        ],
        12
      ),
      { color: '#efe9dc' }
    );
    k.add(
      'lampGlass',
      lathe(
        [
          [0.02, 0.145],
          [0.026, 0.165],
          [0.052, 0.21],
          [0.06, 0.25],
          [0.05, 0.292],
          [0.026, 0.318],
          [0, 0.326]
        ],
        14
      )
    );
    for (const s of [-1, 1])
      k.add(
        'brass',
        taperedHorn(
          [
            [s * 0.006, 0.145, 0],
            [s * 0.012, 0.19, 0],
            [s * 0.026, 0.222, 0]
          ],
          [0.0015, 0.0015, 0.0015],
          3
        )
      );
    const f = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90,
        a = t * TAU * 15,
        sag = 0.02 * sin(t * PI * 3);
      f.push([lerp(-0.028, 0.028, t), 0.228 + sag + sin(a) * 0.0065, cos(a) * 0.0065 + 0.012 * sin(t * PI)]);
    }
    k.add('filament', tube(f, 0.0026, 110, 3));
    // snow hood following the roof, icicles at the corners
    const G = [];
    for (let j = 0; j <= 7; j++) {
      const t = j / 7,
        row = [];
      for (let i = 0; i <= 30; i++) {
        const a = (i / 30) * TAU,
          q = lerp(0, rf.length - 1.001, t),
          c = floor(q),
          ap = lerp(rf[c][0], rf[c + 1][0], q - c),
          y = lerp(rf[c][1], rf[c + 1][1], q - c),
          hx = 1 / cos(((a + PI / 6) % (PI / 3)) - PI / 6),
          R = ap * lerp(hx, 1, 0.4) * (1 - 0.05 * noise3(sin(a) * 2, cos(a) * 2, 4)),
          th = 0.062 * snowLip(t * 1.5, 0.5) * (0.65 + 0.6 * noise3(sin(a) * 1.7 + 3, cos(a) * 1.7, t * 2));
        row.push({
          p: [sin(a) * R, y, cos(a) * R],
          d: [sin(a) * th * 0.55, th, cos(a) * th * 0.55],
          h: [sin(a), 1, cos(a)]
        });
      }
      G.push(row);
    }
    k.add('snow', snowGrid(G));
    k.add('snow', pillow(0.19, 0.19, 0.06, { step: 0.06 }), { m: placeAt(0, H + 0.265, 0) });
    for (let i = 0; i < 6; i++)
      if (i % 4 !== 1) {
        const p = V(0.228, H - 0.006, i),
          l = 0.05 + 0.07 * hash2(i, 4);
        k.put(iciclePart(i % 3), placeAt(...p, { s: [0.022, l, 0.022] }));
      }
    k.put(
      part('haloQ', q => q.add('halo', new THREE.PlaneGeometry(1, 1)), { cast: false }),
      placeAt(0, 0.23, 0, { s: 2.9 })
    );
  });

/** shared pedestal + fluted shaft. top = height of the shaft's neck */
const lampPost = (k, top) => {
  k.add(CAST_IRON, frustum(8, 0.285, 0.285, 0.07));
  k.add(CAST_IRON, frustum(8, 0.285, 0.25, 0.035), { m: placeAt(0, 0.07, 0) });
  k.add(CAST_IRON, frustum(8, 0.235, 0.225, 0.05), { m: placeAt(0, 0.105, 0) });
  k.add(CAST_IRON, frustum(8, 0.19, 0.172, 0.6), { m: placeAt(0, 0.155, 0) });
  for (const [y, a, b, h] of [
    [0.755, 0.18, 0.222, 0.03],
    [0.785, 0.222, 0.222, 0.022],
    [0.807, 0.222, 0.165, 0.05]
  ])
    k.add(CAST_IRON, frustum(8, a, b, h), { m: placeAt(0, y, 0) });
  for (let i = 0; i < 8; i++)
    k.at(placeAt(0, 0, 0, { ry: (i * TAU) / 8 }), () =>
      k.at(placeAt(0, 0.155, 0.19, { rx: -0.03 }), () => {
        k.add(
          CAST_IRON,
          sweep(
            [
              [0.011, 0],
              [0.008, 0.011],
              [-0.006, 0.009],
              [-0.01, 0]
            ],
            [...archPts(0.1, 0.44, 1, 5, 0.075)],
            {
              closed: true
            }
          )
        );
        k.put(rosettePart(), placeAt(0, 0.27, 0.003, { s: 0.034 }));
        k.put(acanthusPart(), placeAt(0, 0.1, 0.0, { s: [0.085, 0.12, 0.07] }));
        k.put(acanthusPart(), placeAt(0, 0.46, 0, { rz: PI, s: [0.06, 0.12, 0.06] }));
        k.add(CAST_IRON, chamferBox(0.016, 0.56, 0.016, 0.004), { m: placeAt(0.077, 0.3, -0.004) });
      })
    );
  k.add(
    CAST_IRON,
    lathe(
      [
        [0.165, 0.85],
        [0.15, 0.88],
        [0.118, 0.93],
        [0.098, 1.02],
        [0.092, 1.1],
        [0.108, 1.125],
        [0.108, 1.15],
        [0.09, 1.17]
      ],
      24
    )
  );
  for (let i = 0; i < 8; i++)
    k.put(
      acanthusPart(),
      placeAt(sin((i * TAU) / 8) * 0.135, 0.852, cos((i * TAU) / 8) * 0.135, {
        ry: (i * TAU) / 8,
        rx: -0.16,
        s: [0.115, 0.26, 0.13]
      })
    );
  ironBeads(k, 1.137, 0.112, 22, 0.0135);
  const nf = 14,
    fl = (y0, y1, r0, r1) =>
      k.add(
        CAST_IRON,
        surfaceOfRevolution(
          (t, a) => [
            lerp(r0, r1, t) * (1 - 0.13 * pow(abs(sin((a * nf) / 2)), 0.7) * smooth(0, 0.03, t) * smooth(1, 0.97, t)),
            lerp(y0, y1, t)
          ],
          nf * 6,
          7
        )
      );
  fl(1.17, 1.95, 0.086, 0.08);
  k.add(
    CAST_IRON,
    lathe(
      [
        [0.08, 1.95],
        [0.1, 1.965],
        [0.104, 1.985],
        [0.09, 2.0],
        [0.098, 2.03],
        [0.098, 2.05],
        [0.076, 2.07]
      ],
      24
    )
  );
  ironBeads(k, 2.04, 0.1, 20, 0.011);
  for (let i = 0; i < 8; i++)
    k.put(
      acanthusPart(),
      placeAt(sin((i * TAU) / 8) * 0.076, 2.055, cos((i * TAU) / 8) * 0.076, {
        ry: (i * TAU) / 8,
        rx: -0.02,
        s: [0.062, 0.2, 0.07]
      })
    );
  fl(2.07, top - 0.28, 0.074, 0.058);
  k.add(
    CAST_IRON,
    lathe(
      [
        [0.056, top - 0.28],
        [0.074, top - 0.268],
        [0.074, top - 0.25],
        [0.056, top - 0.236],
        [0.054, top - 0.12],
        [0.085, top - 0.02],
        [0.094, top],
        [0.07, top + 0.02],
        [0.0, top + 0.022]
      ],
      24
    )
  );
  for (let i = 0; i < 8; i++)
    k.put(
      acanthusPart(),
      placeAt(sin((i * TAU) / 8) * 0.052, top - 0.236, cos((i * TAU) / 8) * 0.052, {
        ry: (i * TAU) / 8,
        s: [0.06, 0.235, 0.13]
      })
    );
  ironBeads(k, top - 0.259, 0.076, 18, 0.0105);
  k.add('snow', mound(0.42, 0.07, 3), { m: placeAt(0.12, 0, 0.16) });
  k.add('snow', mound(0.36, 0.05, 8), { m: placeAt(-0.2, 0, 0.05) });
};
const festiveWrap = (k, y0, y1, r) => {
  const g = rng(6),
    n = 150;
  for (let i = 0; i < n; i++) {
    const t = i / n,
      a = t * TAU * 4.2,
      R = r + 0.05,
      Z = vec3(
        cos(a) * 0.9 + sin(a) * g(-0.5, 0.9),
        0.35 + g(-0.5, 0.5),
        -sin(a) * 0.9 + cos(a) * g(-0.5, 0.9)
      ).normalize(),
      X = vec3(sin(a), 0, cos(a)).cross(Z).normalize();
    k.put(
      firSprigPart(),
      basis(X, Z.clone().cross(X), Z, vec3(sin(a) * R, lerp(y0, y1, t), cos(a) * R)).scale(vec3(1.05, 1.05, 0.95))
    );
    if (i % 6 === 0) k.put(berryPart(), placeAt(sin(a) * (R + 0.06), lerp(y0, y1, t), cos(a) * (R + 0.06), { s: 1.1 }));
  }
  k.put(bowPart(true), placeAt(0, y1 + 0.06, r + 0.1, { s: 0.52 }));
};

/** 'single' 4.75 m post-top lantern · 'double' 4.6 m twin scrolled arms. Parts, so a whole town of lamps is a handful of draws. */
export const lampPart = (style, deco) =>
  part('lamp-' + style + !!deco, k => {
    if (style === 'single') {
      const T = 3.55;
      lampPost(k, T);
      k.add(
        CAST_IRON,
        lathe(
          [
            [0.05, T],
            [0.036, T + 0.04],
            [0.044, T + 0.09],
            [0.03, T + 0.14],
            [0.03, T + 0.22]
          ],
          16
        )
      );
      for (const s of [-1, 1]) {
        k.add(
          CAST_IRON,
          tube(
            [
              [0, T - 0.34, 0],
              [s * 0.18, T - 0.34, 0],
              [s * 0.34, T - 0.34, 0]
            ],
            0.011,
            8,
            7
          )
        );
        k.add(CAST_IRON, new THREE.SphereGeometry(0.024, 10, 8), { m: placeAt(s * 0.35, T - 0.34, 0) });
        k.add('snow', pillow(0.22, 0.03, 0.022, { step: 0.06 }), { m: placeAt(s * 0.2, T - 0.33, 0) });
      }
      for (let i = 0; i < 4; i++)
        k.at(placeAt(0, 0, 0, { ry: (i * PI) / 2 + PI / 4 }), () => {
          ironScroll(
            k,
            [
              ...volute(0.112, T + 0.055, 0.05, 1.2, PI * 0.5, -1, 20).reverse(),
              [0.125, T + 0.105],
              [0.165, T + 0.15],
              [0.172, T + 0.2],
              [0.135, T + 0.25]
            ],
            0.02,
            0.011
          );
          k.put(acanthusPart(), placeAt(0.148, T + 0.09, 0, { ry: PI / 2, s: [0.05, 0.12, 0.06] }));
        });
      k.put(hexLanternPart(false), placeAt(0, T + 0.255, 0));
    } else {
      const T = 3.5;
      lampPost(k, T);
      k.add(
        CAST_IRON,
        lathe(
          [
            [0.06, T],
            [0.044, T + 0.05],
            [0.05, T + 0.1],
            [0.034, T + 0.2],
            [0.03, T + 0.46],
            [0.05, T + 0.5],
            [0.05, T + 0.53],
            [0.026, T + 0.57],
            [0.07, T + 0.66],
            [0.078, T + 0.73],
            [0.05, T + 0.8],
            [0.018, T + 0.84],
            [0.03, T + 0.88],
            [0.012, T + 0.93],
            [0, T + 1.04]
          ],
          18
        )
      );
      for (let i = 0; i < 8; i++)
        k.put(
          acanthusPart(),
          placeAt(sin((i * TAU) / 8) * 0.036, T + 0.6, cos((i * TAU) / 8) * 0.036, {
            ry: (i * TAU) / 8,
            s: [0.045, 0.15, 0.09]
          })
        );
      ironBeads(k, T + 0.515, 0.052, 14, 0.009);
      for (const s of [0, PI])
        k.at(placeAt(0, 0, 0, { ry: s }), () => {
          const hx = 0.74,
            hy = T + 0.55; // main arm, two C-scrolls, tendril & drop hook
          ironScroll(
            k,
            [
              ...bezierPts(
                [0.035, T + 0.1],
                [
                  [
                    [0.2, T + 0.1],
                    [0.24, T + 0.5],
                    [0.5, T + 0.58]
                  ],
                  [
                    [0.6, T + 0.61],
                    [0.7, T + 0.61],
                    [hx, T + 0.59]
                  ]
                ],
                12
              ),
              ...volute(hx + 0.015, T + 0.505, 0.085, 1.35, PI * 0.5, -1, 26).slice(1)
            ],
            0.03,
            0.017
          );
          ironScroll(k, [...volute(0.175, T + 0.375, 0.115, 1.5, -PI * 0.15, 1, 32)], 0.02, 0.012, { taper: 0.7 });
          ironScroll(k, [...volute(0.385, T + 0.33, 0.135, 1.6, PI * 0.42, -1, 36)], 0.022, 0.013, { taper: 0.7 });
          ironScroll(
            k,
            bezierPts(
              [0.04, T - 0.16],
              [
                [
                  [0.16, T - 0.12],
                  [0.3, T + 0.02],
                  [0.385, T + 0.195]
                ]
              ],
              12
            ),
            0.022,
            0.013
          );
          ironScroll(k, [...volute(0.1, T - 0.03, 0.06, 1.3, -PI * 0.5, 1, 22)], 0.016, 0.01, { taper: 0.7 });
          for (const [x, y, q] of [
            [0.175, T + 0.375, 0.022],
            [0.385, T + 0.33, 0.026],
            [hx + 0.015, T + 0.505, 0.02]
          ])
            for (const z of [-1, 1]) k.put(rosettePart(), placeAt(x, y, z * 0.014, { ry: z < 0 ? PI : 0, s: q }));
          for (const [x, y, rz] of [
            [0.27, T + 0.42, -0.7],
            [0.5, T + 0.57, -1.35],
            [0.2, T - 0.06, -0.75]
          ])
            for (const z of [-1, 1])
              k.put(acanthusPart(), placeAt(x, y, z * 0.012, { rz, ry: z < 0 ? PI : 0, s: [0.07, 0.15, 0.05] }));
          k.add(
            CAST_IRON,
            tube(
              [
                [hx, T + 0.57, 0],
                [hx, hy - 0.03, 0],
                [hx + 0.016, hy - 0.06, 0],
                [hx, hy - 0.08, 0]
              ],
              0.008,
              10,
              6
            )
          );
          k.put(hexLanternPart(true), placeAt(hx, hy - 0.08 - 0.955, 0));
          k.add('snow', pillow(0.36, 0.04, 0.035, { step: 0.06 }), { m: placeAt(0.56, T + 0.605, 0) });
          k.add('snow', pillow(0.16, 0.035, 0.025, { step: 0.06 }), { m: placeAt(0.385, T + 0.472, 0) });
        });
    }
    if (deco) festiveWrap(k, 1.2, 3.0, 0.085);
  });
const LAMP_LIGHTS = {
  single: [[0, 4.05, 0]],
  double: [
    [0.74, 3.22, 0],
    [-0.74, 3.22, 0]
  ]
};
export const lampLight = (x, y, z, i = 21) => {
  const l = new THREE.PointLight(0xffa552, 0, 17, 1.55);
  l.position.set(x, y, z);
  l.name = 'lampLight';
  l.userData.i = i;
  return l;
};

/** style 'single' | 'double'; festive adds a fir garland & bow. One light per post. */
export function createStreetlamp({ style = 'single', festive: deco = false } = {}) {
  const k = new Kit();
  k.put(lampPart(style, deco), placeAt());
  const G = k.toGroup('streetlamp-' + style),
    L = LAMP_LIGHTS[style],
    c = [0, L[0][1] - 0.1, 0],
    l = lampLight(...(style === 'single' ? c : [0, 3.1, 0.25]));
  G.add(l);
  const a = new THREE.Object3D();
  a.name = 'anchor:light';
  a.position.set(...L[0]);
  G.add(a);
  const h = new THREE.Object3D();
  h.name = 'anchor:garland';
  h.position.set(0, style === 'single' ? 3.36 : 4.02, 0);
  G.add(h);
  G.userData = {
    type: 'lamp',
    title: style === 'single' ? 'Post-top streetlamp' : 'Twin-arm streetlamp',
    forward: '+Z',
    anchors: { light: a, garland: h }
  };
  Object.defineProperty(G.userData, 'lights', { value: [l], enumerable: false });
  return finishUserData(G);
}

/** festoon of bulbs between any two points, hung on a true catenary */
export function garland(k, a, b, o = {}) {
  const out = [],
    r = rng(o.seed || 3),
    c = catenary(a, b, o.slack || 1.05, 26);
  k.add('cable', cable(c, 0.009));
  stringBulbs(k, c, o.spacing || 0.34, 0.15, r, out);
  return out;
}

function streetFrame(path, step = 0.45) {
  const c = new THREE.CatmullRomCurve3(
      path.map(p => vec3(p[0], 0, p[1])),
      false,
      'centripetal'
    ),
    L = c.getLength(),
    n = max(2, round(L / step)),
    S = Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n,
        p = c.getPointAt(u),
        t = c.getTangentAt(u);
      return { p, t, s: vec3(t.z, 0, -t.x), l: u * L };
    });
  const at = l => {
    const f = clamp(l / L) * n,
      i = min(n - 1, floor(f)),
      k = f - i,
      a = S[i],
      b = S[i + 1];
    return {
      p: a.p.clone().lerp(b.p, k),
      t: a.t.clone().lerp(b.t, k).normalize(),
      s: a.s.clone().lerp(b.s, k).normalize(),
      l
    };
  };
  return { S, L, at, pos: (f, x, y = 0) => vec3(f.p.x + f.s.x * x, y, f.p.z + f.s.z * x) };
}

/** paved ribbon between offsets xs, with the aRoad attribute the paving shader needs */
function pavedStrip(F, xs, yf, tile, half, mat) {
  const P = [],
    N = [],
    T = [],
    A = [],
    I = [],
    m = xs.length;
  F.S.forEach((f, i) =>
    xs.forEach((x, j) => {
      const y = yf(x, f.l),
        p = F.pos(f, x, y),
        sl = (yf(x + 0.05, f.l) - yf(x - 0.05, f.l)) / 0.1,
        n = vec3(-sl * f.s.x, 1, -sl * f.s.z).normalize();
      P.push(p.x, p.y, p.z);
      N.push(n.x, n.y, n.z);
      T.push(x / tile, f.l / tile);
      A.push(half(x), f.l);
      if (i && j) {
        const a = (i - 1) * m + j - 1,
          b = a + 1,
          c = i * m + j - 1,
          d = c + 1;
        I.push(a, c, b, b, c, d);
      }
    })
  );
  const g = new THREE.BufferGeometry(),
    S = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  S('position', P, 3);
  S('normal', N, 3);
  S('uv', T, 2);
  S('aRoad', A, 2);
  g.setIndex(I);
  const t0 = I.slice(0, 3).map(i => vec3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
  if (t0[1].sub(t0[0]).cross(t0[2].sub(t0[0])).y < 0) {
    for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
    g.setIndex(I);
  }
  const me = new THREE.Mesh(g, materialLibrary[mat].mat);
  me.receiveShadow = true;
  me.name = mat;
  return me;
}
const snowLumpPart = v =>
  part('lump' + v, k => {
    const g = new THREE.IcosahedronGeometry(1, 2),
      p = g.attributes.position,
      G = new Geo();
    G.d = [];
    const q = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        s = 0.72 + 0.5 * noise3(x * 1.6 + v * 7, y * 1.6, z * 1.6) + 0.12 * noise3(x * 4, y * 4 + v, z * 4);
      q.push([x * s, y * s * 0.72, z * s]);
    }
    for (let i = 0; i < q.length; i += 3) {
      const n = j => {
        const v3 = vec3(...q[j]).normalize();
        return v3.toArray();
      };
      G.tri(q[i], q[i + 1], q[i + 2], n(i), n(i + 1), n(i + 2));
      for (let j = 0; j < 3; j++) G.d.push(0, q[i + j][1] * 0.6, 0);
    }
    k.add('snow', G);
  });
const manholePart = () =>
  part('manhole', k => {
    const s = [circlePts(0, 0, 0.31, 40)];
    k.add(CAST_IRON, extrude(circlePts(0, 0, 0.37, 40), s, 0.03), { m: placeAt(0, 0, 0, { rx: -PI / 2 }) });
    k.add(CAST_IRON, new THREE.CylinderGeometry(0.3, 0.3, 0.02, 40), { m: placeAt(0, 0.012, 0) });
    k.at(placeAt(0, 0.021, 0, { rx: -PI / 2 }), () => {
      for (const R of [0.27, 0.15])
        k.add(
          CAST_IRON,
          sweep(
            [
              [0.008, 0],
              [0.006, 0.009],
              [-0.006, 0.009],
              [-0.008, 0]
            ],
            circlePts(0, 0, R, 36),
            { closed: true }
          )
        );
      for (let i = 0; i < 24; i++)
        k.add(CAST_IRON, chamferBox(0.016, 0.07, 0.012, 0.003), {
          m: placeAt(sin((i * TAU) / 24) * 0.21, cos((i * TAU) / 24) * 0.21, 0.005, { rz: (-i * TAU) / 24 })
        });
      k.add(CAST_IRON, extrude(foilPts(0, 0, 0.115, 6, 0, 5, 0.55), [foilPts(0, 0, 0.05, 6, 0, 4)], 0.01));
    });
  });
const drainGratePart = () =>
  part('drain', k => {
    const h = [];
    for (let i = 0; i < 7; i++) h.push(shift(segPts(0.028, 0.1, 0.014, 4, -0.1), -0.195 + i * 0.065, 0));
    k.add(CAST_IRON, extrude(rectPts(0, -0.15, 0.52, 0.3), h, 0.035, 0.006), {
      m: placeAt(0, -0.01, 0, { rx: -PI / 2 })
    });
    k.add(
      'cable',
      new Geo().quadFlat(
        [-0.24, -0.03, -0.13],
        [0.24, -0.03, -0.13],
        [0.24, -0.03, 0.13],
        [-0.24, -0.03, 0.13],
        [0, 1, 0]
      ),
      { color: '#05070a' }
    );
  });

/** path [[x,z]…] → complete winter street. lamps, garlands and the snow banks that close its ends are optional.
   open = 'start' | 'end' | 'both' leaves the carriageway clear through that bank, so the street can join a plaza or another road */
export function createStreet({
  path = [
    [-7, -15],
    [-3.2, -7],
    [0.6, 0],
    [1.4, 7.5],
    [-1.2, 15]
  ],
  width = 5.2,
  walk = 2,
  seed = 5,
  lamps = true,
  garlands = true,
  ends = true,
  open = null
} = {}) {
  const F = streetFrame(path),
    K = new Kit(),
    G = new THREE.Group(),
    r = rng(seed),
    hw = width / 2,
    rw = hw - 0.3,
    und = (x, l) => (fbm3(x * 0.5 + seed, l * 0.4, 1.5, 2) - 0.5) * 0.035,
    ry = (x, l) => 0.075 * (1 - (x / hw) ** 2) - 0.012 + und(x, l),
    wy = (x, l) => 0.125 + (abs(x) - hw) * 0.012 + und(x, l) * 0.4,
    out = hw + walk;
  G.name = 'street';
  const xs = Array.from({ length: 13 }, (_, i) => lerp(-hw, hw, i / 12));
  G.add(
    pavedStrip(
      F,
      xs,
      (x, l) => ry(x, l) - smooth(rw, rw + 0.1, abs(x)) * 0.075,
      3.2,
      x => x / rw,
      'fan'
    )
  );
  for (const s of [-1, 1])
    G.add(
      pavedStrip(
        F,
        [0, 0.25, 0.5, 0.75, 1].map(t => s * lerp(hw + 0.12, out, t)).sort((a, b) => a - b),
        wy,
        1.6,
        x => (abs(x) - hw) / walk,
        'setts'
      )
    );
  const gut = part('gutterSett', k =>
      k.add('granite', chamferBox(0.138, 0.12, 0.205, 0.026), { m: placeAt(0, -0.06, 0) })
    ),
    fr = (f, x, y, yaw = 0) =>
      basis(f.s.clone(), vec3(0, 1, 0), f.s.clone().cross(vec3(0, 1, 0)), F.pos(f, x, y)).multiply(
        placeAt(0, 0, 0, { ry: yaw })
      );
  for (const s of [-1, 1]) {
    for (const [o, dy] of [
      [0.225, -0.014],
      [0.076, -0.032]
    ])
      for (let l = 0.1; l < F.L; l += 0.218) {
        const f = F.at(l),
          v = r(0.74, 1.14);
        K.put(
          gut,
          fr(f, s * (hw - o), dy + r(-0.007, 0.007), r(-0.04, 0.04)).multiply(
            placeAt(0, 0, 0, { rz: r(-0.05, 0.05), rx: r(-0.04, 0.04) })
          ),
          [v, v * 0.99, v * 1.02]
        );
      }
    for (let l = 0, i = 0; l < F.L - 0.2; i++) {
      const len = r(0.78, 1.08),
        f = F.at(l + len / 2),
        v = r(0.82, 1.1);
      K.at(fr(f, s * (hw + 0.085), 0, r(-0.008, 0.008)), () =>
        K.add('granite', chamferBox(0.17, 0.34, len - 0.014, 0.03), {
          m: placeAt(0, -0.03 + r(-0.006, 0.006), 0, { rz: r(-0.012, 0.012) }),
          color: [v, v, v * 1.01],
          du: r(2)
        })
      );
      l += len;
    }
    K.at(placeAt(), () => {
      for (let l = 0.3; l < F.L; l += 0.6) {
        const f = F.at(l);
        K.add('granite', chamferBox(0.1, 0.2, 0.585, 0.018), {
          m: fr(f, s * (out + 0.04), 0.07),
          du: r(2),
          color: [0.9, 0.9, 0.9]
        });
      }
    });
  }
  // ploughed & drifted snow: one sculpted ridge per side, thinning at crossings
  for (const s of [-1, 1]) {
    const N = round(F.L / 0.22),
      X = [-0.62, -0.52, -0.42, -0.3, -0.18, -0.06, 0.08, 0.24, 0.42, 0.62, 0.85, 1.05],
      A = l => {
        const n = smooth(0.3, 0.72, fbm3(l * 0.23 + seed * 3 + s * 11, s, 2, 3)),
          gap = smooth(0.7, 1.7, abs(l - F.L * (s > 0 ? 0.36 : 0.66)));
        return (0.07 + 0.43 * n) * lerp(0.12, 1, gap) * smooth(0, 1.5, l + 0.4) * smooth(0, 1.5, F.L - l + 0.4);
      };
    const rows = Array.from({ length: N + 1 }, (_, i) => {
      const l = (i / N) * F.L,
        f = F.at(l),
        a = A(l),
        w = 0.6 + a * 1.1;
      return X.map((x0, j) => {
        const t = j / (X.length - 1),
          x = hw + 0.16 + x0 * w + (fbm3(l * 0.9, s * 5, x0, 2) - 0.5) * 0.22,
          base = x > hw + 0.2 ? 0.12 : x > hw - 0.12 ? 0.147 : -0.03,
          pr = pow(sin(PI * pow(t, 0.74)), 0.8),
          lump = (fbm3(x * 3.1, l * 3.1, s * 4, 2) - 0.42) * 0.34 * a * (t < 0.5 ? 1.5 : 0.55) * pr;
        return { p: F.pos(f, s * x, base).toArray(), d: [0, max(0, a * pr + lump + 0.012 * pr), 0], h: [0, 1, 0] };
      });
    });
    K.add('snow', snowGrid(rows));
    for (let i = 0; i < F.L * 5; i++) {
      const l = r(F.L),
        a = A(l);
      if (a < 0.14 || r() > a * 2.4) continue;
      const q = r(0.02, 0.075) * (1 + a);
      K.put(snowLumpPart(i % 3), fr(F.at(l), s * (hw - r(0.1, 0.62)), q * 0.25 - 0.01, r(6)).scale(vec3(q, q, q)));
    }
    // field side: soft verge that swallows the edging
    const V = [0, 0.12, 0.3, 0.6, 1.1, 1.9, 3, 4.4, 6];
    K.add(
      'snow',
      snowGrid(
        Array.from({ length: round(F.L / 0.6) + 1 }, (_, i) => {
          const l = (i / round(F.L / 0.6)) * F.L,
            f = F.at(l),
            n = fbm3(l * 0.35 + seed, s * 3, 7, 3),
            e = out - 0.25 + 0.5 * n;
          return V.map(v => {
            const h =
              (0.16 + 0.32 * n) * snowLip(v, 0.7) * (1 - smooth(2.4, 6, v)) +
              0.06 * fbm3(v * 0.9, l * 0.5, s, 2) * snowLip(v, 0.5);
            return {
              p: F.pos(f, s * (e + v * 0.085), lerp(0.12, -0.09, smooth(0, 5, v))).toArray(),
              d: [0, h * 0.18, 0],
              h: [0, 1, 0]
            };
          });
        })
      )
    );
  }
  if (ends)
    for (const e of [0, 1]) {
      const f = F.at(e ? F.L : 0),
        d = e ? 1 : -1,
        g = [],
        clear = open === 'both' || open === (e ? 'end' : 'start');
      for (let j = 0; j <= 10; j++) {
        const v = j / 10,
          row = [];
        for (let i = 0; i <= 26; i++) {
          const x = lerp(-out - 5.5, out + 5.5, i / 26),
            n = fbm3(x * 0.45 + e * 9, 3, seed, 3),
            q = lerp(-0.8 - 1.1 * n, 3.6, v),
            bank = clear ? smooth(hw - 0.25, hw + 1.2, abs(x)) : 1,
            p = F.pos(f, x, -0.1).addScaledVector(f.t, d * q);
          row.push({
            p: p.toArray(),
            d: [
              0,
              ((0.2 + 0.62 * n) * pow(sin(PI * pow(clamp(v + 0.02), 0.6)), 0.9) + (v < 1 ? 0.05 : 0)) * bank -
                0.06 * (1 - bank),
              0
            ],
            h: [0, 1, 0]
          });
        }
        g.push(row);
      }
      K.add('snow', snowGrid(g));
    }
  K.put(manholePart(), fr(F.at(F.L * 0.47), 0.7, ry(0.7, F.L * 0.47) + 0.006, 0.3));
  for (const [q, s] of [
    [0.3, 1],
    [0.72, -1]
  ])
    K.put(drainGratePart(), fr(F.at(F.L * q), s * (hw - 0.155), -0.016, PI / 2));
  const lights = [],
    spots = [],
    top = [];
  if (lamps)
    for (let l = 4, i = 0; l < F.L - 2; l += 7.6, i++) {
      const s = i & 1 ? 1 : -1,
        f = F.at(l),
        m = fr(f, s * (hw + 0.52), 0.115),
        p = vec3().setFromMatrixPosition(m);
      K.put(lampPart(i % 3 === 1 ? 'double' : 'single', i % 3 === 1), m);
      lights.push(lampLight(p.x, 3.7, p.z));
      spots.push(p);
      top.push([p.x, i % 3 === 1 ? 4.1 : 3.34, p.z]);
    }
  if (garlands)
    for (let i = 0; i < top.length - 1; i++) garland(K, top[i], top[i + 1], { slack: 1.035 + 0.01 * i, seed: i + 2 });
  G.add(K.toGroup('streetworks'), ...lights);
  const an = (n, p) => {
    const o = new THREE.Object3D();
    o.name = 'anchor:' + n;
    o.position.copy(p);
    G.add(o);
    return o;
  };
  G.userData = {
    type: 'street',
    title: 'Cobbled street',
    forward: '+Z',
    length: round(F.L * 10) / 10,
    width,
    road: { path, width, walk },
    anchors: {
      start: an('start', F.at(0).p),
      end: an('end', F.at(F.L).p),
      lamps: spots.map((p, i) => an('lamp' + i, p))
    }
  };
  Object.defineProperty(G.userData, 'lights', { value: lights, enumerable: false });
  return finishUserData(G);
}

/** round plaza in fan setts with a granite edge; pairs with the hero tree */
export function createPlaza({ radius = 11 } = {}) {
  const G = new THREE.Group(),
    K = new Kit(),
    n = 72,
    P = [],
    N = [],
    T = [],
    A = [],
    I = [],
    R = [0, 0.2, 0.4, 0.6, 0.8, 0.92, 1];
  G.name = 'plaza';
  R.forEach((q, j) => {
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU,
        x = sin(a) * q * radius,
        z = cos(a) * q * radius;
      P.push(x, 0.03 * (1 - q * q), z);
      N.push(0, 1, 0);
      T.push(x / 3.2, z / 3.2);
      A.push(q, a);
      if (i && j) {
        const u = (j - 1) * (n + 1) + i - 1,
          v = j * (n + 1) + i - 1;
        I.push(u, v, u + 1, u + 1, v, v + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry(),
    S = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  S('position', P, 3);
  S('normal', N, 3);
  S('uv', T, 2);
  S('aRoad', A, 2);
  g.setIndex(I);
  const me = new THREE.Mesh(g, materialLibrary.fanPlaza.mat);
  me.receiveShadow = true;
  me.name = 'fanPlaza';
  G.add(me);
  const c = round((radius * TAU) / 0.95);
  for (let i = 0; i < c; i++)
    K.add('granite', chamferBox((radius * TAU) / c - 0.014, 0.3, 0.24, 0.03), {
      m: placeAt(sin((i * TAU) / c) * (radius + 0.1), -0.09, cos((i * TAU) / c) * (radius + 0.1), {
        ry: (i * TAU) / c
      }),
      du: i * 0.31
    });
  G.add(K.toGroup('edge'));
  G.userData = { type: 'plaza', title: 'Fan-paved plaza', radius, anchors: {} };
  return finishUserData(G);
}
