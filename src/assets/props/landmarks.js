import * as THREE from 'three';
import { Geo, extrude, frustum } from '../core/geometry.js';
import {
  COLOURS as C,
  PI,
  TAU,
  ball,
  bead,
  bend,
  bow,
  box,
  chamferBox,
  cos,
  heap,
  lantern,
  lathe,
  lerp,
  pad,
  pineRope,
  pineWreath,
  placeAt,
  ridge,
  rng,
  rod,
  shelter,
  sheltered,
  sin,
  snow,
  spray,
  turn
} from './shapes.js';
import { bulbString } from './market.js';
import { benchModel } from './yard.js';
import { putFace } from './signs.js';

/* ---------- Gates, the gazebo, the snow people, the minster's yard ---------- */

/** timber gatehouse over a 10 m road, sign towards ±z. Posts at x = ±6.1 */
function townGate(k, sign) {
  const X = 6.1,
    pale = '#c99d70',
    r = rng(8);
  for (const s of [-1, 1])
    k.at(placeAt(s * X, 0, 0), () => {
      /* stone footing, a cluster of four posts, braces in both directions */
      box(k, 'granite', 1.5, 0.42, 1.5, 0, 0.16, 0, undefined, 0.05);
      box(k, 'granite', 1.24, 0.34, 1.24, 0, 0.52, 0, undefined, 0.05);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) box(k, 'board', 0.26, 5.1, 0.26, a * 0.36, 3.2, b * 0.36, C.dark, 0.03);
      for (const y of [1.5, 3.7]) {
        for (const a of [-1, 1]) {
          box(k, 'board', 0.92, 0.18, 0.12, 0, y, a * 0.36, pale, 0.02);
          box(k, 'board', 0.12, 0.18, 0.92, a * 0.36, y, 0, pale, 0.02);
        }
      }
      for (const a of [-1, 1])
        for (const d of [-1, 1]) box(k, 'board', 0.1, 2.24, 0.13, 0, 2.6, a * 0.37, pale, 0.014, { rz: d * 0.32 });
      /* lattice panel between the posts, a wreath on it, a lantern below */
      for (const f of [-1, 1])
        k.at(placeAt(0, 0, f * 0.5, { ry: f < 0 ? PI : 0 }), () => {
          k.at(placeAt(0, 3.05, 0.02), () => pineWreath(k, 0.46));
          k.at(placeAt(0, 1.62, 0.2), () => {
            bend(
              k,
              'iron',
              [
                [0, 0.6, -0.2],
                [0, 0.72, -0.06],
                [0, 0.66, 0.06],
                [0, 0.56, 0.06]
              ],
              0.014,
              undefined,
              10,
              5
            );
            lantern(k, 0.54, { snow: true });
          });
        });
      /* pent roof on each pier */
      for (const f of [-1, 1])
        k.at(placeAt(0, 5.02, f * 0.52, { rx: f * 0.55 }), () => {
          for (let i = 0; i < 6; i++)
            box(k, 'board', 0.29, 0.04, 0.72, -0.74 + i * 0.296, 0, 0, i & 1 ? '#8a5f45' : '#744b36', 0.006);
          k.add('snow', pad(1.86, 0.78, 0.2, 7), { m: placeAt(0, 0.02, 0) });
        });
      k.add('snow', heap(1.5, 1.3, 0.34, s + 5, { rings: 5, n: 16 }), { m: placeAt(s * 0.5, 0, 0.1) });
      pineRope(
        k,
        [
          [-0.42, 0.75, 0.5],
          [0.42, 1.55, 0.52],
          [-0.42, 2.2, 0.52]
        ],
        { size: 0.2, bulbs: 0.24, seed: 3 + s }
      );
    });
  /* the two beams with a gallery of short posts between, carved brackets, and the roof along the top */
  for (const f of [-1, 1]) {
    box(k, 'board', X * 2 + 1.5, 0.36, 0.22, 0, 5.62, f * 0.36, C.oak, 0.03);
    box(k, 'board', X * 2 + 1.3, 0.24, 0.2, 0, 6.7, f * 0.36, C.oak, 0.03);
    for (let i = -6; i <= 6; i++)
      if (Math.abs(i) > 2) box(k, 'board', 0.14, 0.9, 0.14, i * 0.98, 6.14, f * 0.36, C.dark, 0.015);
    for (let i = -6; i < 6; i++)
      if (Math.abs(i + 0.5) > 2.6)
        for (const d of [-1, 1])
          box(k, 'board', 0.07, 1.22, 0.06, (i + 0.5) * 0.98, 6.15, f * 0.36, pale, 0.008, { rz: d * 0.82 });
    for (const s of [-1, 1]) {
      bend(
        k,
        'board',
        [
          [s * (X - 0.4), 3.9, f * 0.36],
          [s * (X - 0.75), 4.75, f * 0.36],
          [s * (X - 1.7), 5.36, f * 0.36],
          [s * (X - 2.5), 5.5, f * 0.36]
        ],
        0.1,
        pale,
        14,
        6
      );
      box(k, 'board', 0.2, 0.2, 1.16, s * (X + 0.62), 5.62, 0, C.dark, 0.03);
    }
    k.at(placeAt(0, 7.26, f * 0.56, { rx: f * 0.72 }), () => {
      for (let q = 0; q < 3; q++)
        for (let i = 0; i < 24; i++)
          box(
            k,
            'board',
            0.58,
            0.035,
            0.52,
            -6.75 + i * 0.587,
            0.01 - q * 0.005,
            f * (-0.5 + q * 0.46),
            r.pick(['#8a5f45', '#744b36', '#96694c']),
            0.006
          );
      k.add('snow', pad(14.1, 1.6, 0.27, 17), { m: placeAt(0, 0.03, 0) });
    });
    /* garland swags hung from the lower beam, with their bulbs */
    const p = [];
    for (let i = 0; i <= 24; i++)
      p.push([lerp(-X + 0.75, X - 0.75, i / 24), 5.42 - 0.34 * Math.abs(sin((i / 24) * PI * 4)), f * 0.52]);
    pineRope(k, p, { size: 0.3, step: 0.062, bulbs: 0.26, seed: 7 + f });
    for (let i = -1; i <= 1; i++) bow(k, i * 2.68, 5.46, f * 0.6, 0.52, C.red, f < 0 ? PI : 0);
    /* the name of the town */
    k.at(placeAt(0, 6.24, f * 0.5, { ry: f < 0 ? PI : 0 }), () => {
      box(k, 'board', 4.7, 1.5, 0.1, 0, 0, 0, C.dark, 0.03);
      putFace(k, sign, 4.5, 1.33, placeAt(0, 0, 0.056));
      box(k, 'board', 4.95, 0.09, 0.34, 0, 0.79, 0.06, pale, 0.02);
      snow(k, 4.9, 0.34, 0.16, 0, 0.83, 0.06, { n: 9 });
      for (const s of [-1, 1]) {
        bend(
          k,
          'iron',
          [
            [s * 1.5, 0.86, 0],
            [s * 1.5, 1.08, 0.3],
            [s * 1.5, 0.98, 0.56]
          ],
          0.016,
          undefined,
          10,
          5
        );
        k.add('iron', new THREE.ConeGeometry(0.15, 0.13, 10, 1, true), {
          m: placeAt(s * 1.5, 0.94, 0.56, { rx: 0.25 })
        });
        ball(k, 'lamp', s * 1.5, 0.9, 0.55, 0.055, undefined, [1, 1, 1], 6);
      }
    });
  }
  k.add('snow', ridge(14.1, 0.5, 0.26, 4), { m: placeAt(0, 7.76, 0) });
  for (const s of [-1, 1]) {
    turn(
      k,
      'brass',
      [
        [0.04, 0],
        [0.1, 0.12],
        [0.04, 0.24],
        [0.02, 0.5],
        [0, 0.72]
      ],
      s * 6.9,
      7.86,
      0
    );
    for (let i = 0; i < 16; i++)
      k.add('ice', new THREE.ConeGeometry(0.03, 0.18 + 0.26 * (((i * 7) % 5) / 5), 5), {
        m: placeAt(-6.7 + i * 0.89, 6.72, s * 1.14, { rx: PI })
      });
  }
}

function gazebo(k) {
  const R = 3.2,
    white = '#e9e5da',
    green = '#335c4a',
    at = (a, r, y) => [sin(a) * r, y, cos(a) * r];
  /* plank floor on a stone ring, a step at each open side */
  k.add('granite', frustum(8, 3.42, 3.36, 0.17), {});
  for (let i = 0; i < 17; i++) {
    const x = -3.12 + i * 0.39,
      z = Math.min(3.28, 3.28 * 1.414 - Math.abs(x)) - 0.06;
    if (z > 0.2)
      sheltered(k, () => box(k, 'board', 0.375, 0.035, z * 2, x, 0.185, 0, i % 3 ? '#cfa57b' : '#b98d65', 0.006));
  }
  /* posts stand where the ring of colliders is: eighths of a turn, half a step off the axes */
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * TAU) / 8,
      m = ((i + 1) * TAU) / 8,
      [x, , z] = at(a, R, 0);
    turn(
      k,
      'paint',
      [
        [0.13, 0.2],
        [0.13, 0.5],
        [0.085, 0.58],
        [0.1, 0.72],
        [0.075, 0.9],
        [0.068, 1.9],
        [0.09, 1.98],
        [0.07, 2.06],
        [0.11, 2.14],
        [0.11, 2.52]
      ],
      x,
      0,
      z,
      white,
      10
    );
    k.at(placeAt(x, 0, z, { ry: a }), () => {
      box(k, 'paint', 0.27, 0.3, 0.27, 0, 0.32, 0, white, 0.02);
      snow(k, 0.27, 0.27, 0.05, 0, 0.47, 0, { n: 4 });
    });
    k.at(placeAt(sin(m) * R * cos(PI / 8), 0, cos(m) * R * cos(PI / 8), { ry: m }), () => {
      const w = 2 * R * sin(PI / 8);
      /* fretwork under the eaves */
      box(k, 'paint', w, 0.17, 0.13, 0, 2.58, 0, green, 0.012);
      box(k, 'paint', w - 0.2, 0.05, 0.05, 0, 2.28, 0, white, 0.01);
      for (let j = 0; j < 9; j++) box(k, 'paint', 0.03, 0.26, 0.03, (j - 4) * 0.24, 2.4, 0, white, 0.004);
      for (const s of [-1, 1]) {
        k.add('paint', new THREE.TorusGeometry(0.42, 0.028, 5, 10, PI / 2), {
          m: placeAt(s * (w / 2 - 0.5), 1.86, 0, { ry: s > 0 ? 0 : PI }),
          color: white
        });
        k.add('paint', new THREE.TorusGeometry(0.15, 0.018, 5, 12), {
          m: placeAt(s * (w / 2 - 0.27), 2.1, 0),
          color: white
        });
      }
      if (!(i & 1)) {
        /* balustrade on the corner sides; the four that face the paths are open */
        box(k, 'paint', w - 0.2, 0.06, 0.1, 0, 0.98, 0, green, 0.012);
        box(k, 'paint', w - 0.2, 0.05, 0.06, 0, 0.36, 0, white, 0.01);
        for (let j = 0; j < 11; j++)
          turn(
            k,
            'paint',
            [
              [0.022, 0.38],
              [0.034, 0.52],
              [0.018, 0.62],
              [0.03, 0.8],
              [0.02, 0.96]
            ],
            (j - 5) * 0.2,
            0,
            0,
            white,
            6
          );
        k.add('snow', ridge(w - 0.3, 0.14, 0.08, i), { m: placeAt(0, 1.0, 0) });
        k.at(placeAt(0, 0.96, 0.09), () =>
          pineRope(
            k,
            [
              [-w / 2 + 0.2, 0.02, 0],
              [-w / 4, -0.16, 0.02],
              [0, 0.0, 0.02],
              [w / 4, -0.16, 0.02],
              [w / 2 - 0.2, 0.02, 0]
            ],
            { size: 0.17, bulbs: 0.22, seed: i }
          )
        );
      } else {
        box(k, 'granite', 1.7, 0.1, 0.5, 0, 0.05, 0.36, undefined, 0.02);
        snow(k, 0.6, 0.36, 0.04, 0.52, 0.1, 0.38, { n: 5 });
      }
      k.at(placeAt(0, 2.5, 0.1), () =>
        pineRope(
          k,
          [
            [-w / 2, 0, 0],
            [-w / 4, -0.2, 0.03],
            [0, -0.02, 0.03],
            [w / 4, -0.2, 0.03],
            [w / 2, 0, 0]
          ],
          { size: 0.21, bulbs: 0.24, seed: i + 9 }
        )
      );
      bow(k, 0, 2.52, 0.18, 0.34);
    });
  }
  /* two-stage roof of shingles: eight facets, each course a slanted board, snow lying on every facet */
  for (let i = 0; i < 8; i++) {
    const m = ((i + 1) * TAU) / 8;
    k.at(placeAt(0, 0, 0, { ry: m }), () => {
      const face = (r0, y0, r1, y1, courses, T) => {
        const L = Math.hypot(r0 - r1, y1 - y0),
          a = Math.atan2(y1 - y0, r0 - r1),
          half = q => q * Math.tan(PI / 8);
        for (let c = 0; c < courses; c++) {
          const t0 = c / courses,
            t1 = (c + 1.18) / courses,
            p = t => lerp(r0, r1, Math.min(1, t)),
            y = t => lerp(y0, y1, Math.min(1, t)) + 0.0,
            g = new Geo(),
            o = 0.03,
            lift = [0, cos(a) * o, sin(a) * o],
            A = [-half(p(t0)), y(t0) + lift[1], p(t0) + lift[2]],
            B = [half(p(t0)), y(t0) + lift[1], p(t0) + lift[2]],
            D = [half(p(t1)), y(t1), p(t1)],
            E = [-half(p(t1)), y(t1), p(t1)];
          g.quadFlat(A, B, D, E, [0, 1, 0.6]);
          g.quadFlat([A[0], A[1] - 0.05, A[2]], [B[0], B[1] - 0.05, B[2]], B, A, [0, 0, 1]);
          k.add('board', g, { color: c & 1 ? '#7e4a3a' : '#935a45', grain: 0 });
        }
        /* snow as a trapezoid pillow */
        const rows = [],
          g = new Geo();
        g.d = [];
        for (let v = 0; v <= 5; v++) {
          const row = [];
          for (let u = 0; u <= 6; u++) {
            const t = v / 5,
              q = lerp(r0 - 0.05, r1, t),
              x = (u / 3 - 1) * half(q) * 0.97,
              e = Math.min(1, Math.sin((PI * u) / 6) * 1.7) * (v ? 1 : 0.15),
              h = T * (0.55 + 0.45 * sin(x * 3 + v * 1.7 + i) ** 2) * (0.35 + 0.65 * e);
            row.push([x, lerp(y0, y1, t) + 0.03 + cos(a) * h, q + sin(a) * h]);
          }
          rows.push(row);
        }
        for (let v = 0; v < 5; v++)
          for (let u = 0; u < 6; u++) {
            g.quadFlat(rows[v][u], rows[v][u + 1], rows[v + 1][u + 1], rows[v + 1][u], [0, 1, 0.5]);
          }
        for (let j = 0; j < g.count * 3; j++) g.d.push(0);
        k.add('snow', g);
        void L;
      };
      face(4.0, 2.56, 1.5, 3.72, 5, 0.2);
      face(1.62, 4.02, 0.12, 5.05, 4, 0.16);
      const w = 2 * 1.3 * Math.tan(PI / 8);
      box(k, 'paint', w, 0.34, 0.06, 0, 3.86, 1.3, white, 0.01);
      for (let j = 0; j < 3; j++)
        k.add('lamp', chamferBox(w / 3 - 0.1, 0.2, 0.02, 0.004), { m: placeAt((j - 1) * (w / 3), 3.87, 1.325) });
      for (let j = 0; j < 5; j++)
        k.add('ice', new THREE.ConeGeometry(0.024, 0.16 + 0.16 * (((j * 3 + i) % 4) / 4), 5), {
          m: placeAt((j - 2) * 0.62, 2.45, 3.94, { rx: PI })
        });
    });
  }
  turn(
    k,
    'brass',
    [
      [0.14, 0],
      [0.06, 0.1],
      [0.1, 0.2],
      [0.04, 0.32],
      [0.02, 0.6],
      [0, 0.8]
    ],
    0,
    5.0,
    0
  );
  /* the couple's bench, under the roof and clear of snow */
  shelter(k);
  k.at(placeAt(-1.4, 0.16, 0.2, { ry: PI / 2 }), () => {
    for (const s of [-1, 1]) {
      box(k, 'paint', 0.07, 0.44, 0.5, s * 0.82, 0.22, 0, white, 0.015);
      box(k, 'paint', 0.07, 0.5, 0.08, s * 0.82, 0.68, -0.24, white, 0.015, { rx: -0.2 });
      box(k, 'paint', 0.09, 0.05, 0.52, s * 0.82, 0.66, 0.0, white, 0.015);
    }
    for (let i = 0; i < 5; i++) box(k, 'board', 1.78, 0.035, 0.095, 0, 0.455, -0.19 + i * 0.105, '#dcb288', 0.008);
    for (let i = 0; i < 3; i++)
      box(k, 'board', 1.7, 0.11, 0.03, 0, 0.62 + i * 0.14, -0.25 - i * 0.03, '#dcb288', 0.008, { rx: -0.2 });
    k.add('paint', chamferBox(0.6, 0.03, 0.5, 0.012), { m: placeAt(0.56, 0.488, 0), color: '#8f2329' });
    for (const d of [-0.16, 0, 0.16])
      k.add('paint', chamferBox(0.6, 0.008, 0.035, 0.003), { m: placeAt(0.56, 0.506, d), color: C.cream });
  });
}

/** a snow person: three rolled balls with their seams, twig arms and lent clothes. o.kind 0 father, 1 mother, 2 child */
function snowPerson(k, o) {
  const s = o.s,
    r = rng(o.kind * 7 + 3),
    blob = (y, q, sy = 0.94) => {
      const g = new THREE.SphereGeometry(q, 16, 11),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const n =
          1 + 0.03 * sin(p.getX(i) * 9 + y * 5) * cos(p.getZ(i) * 8) + 0.018 * sin(p.getY(i) * 17 + p.getX(i) * 6);
        p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * sy, p.getZ(i) * n);
      }
      g.computeVertexNormals();
      k.add('snow', g, { m: placeAt(0, y, 0) });
    };
  k.at(placeAt(0, 0, 0, { s }), () => {
    blob(0.47, 0.6);
    blob(1.2, 0.43);
    blob(1.76, 0.31, 0.98);
    k.add('snow', heap(0.98, 0.9, 0.2, o.kind + 2, { rings: 4, n: 14 }));
    /* coal eyes and smile, buttons, a carrot that sits a little crooked */
    for (const d of [-1, 1]) ball(k, 'paint', d * 0.105, 1.83, 0.275, 0.036, C.black, [1, 1.1, 0.7], 7);
    for (let i = 0; i < 7; i++) {
      const a = -0.75 + i * 0.25;
      ball(
        k,
        'paint',
        sin(a) * 0.17,
        1.72 - cos(a) * 0.075 + 0.02,
        0.265 + cos(a) * 0.02,
        0.018,
        C.black,
        [1, 1, 0.8],
        5
      );
    }
    k.add('paint', new THREE.ConeGeometry(0.047, 0.34, 9), {
      m: placeAt(0.02, 1.775, 0.44, { rx: PI / 2 - 0.08, rz: -0.1 }),
      color: '#e27a24'
    });
    for (let i = 0; i < 3; i++)
      ball(
        k,
        'paint',
        0.01 * i,
        1.02 + i * 0.16,
        0.415 - Math.abs(i - 1) * 0.02,
        0.036,
        o.kind === 1 ? C.wine : C.black,
        [1, 1, 0.7],
        7
      );
    for (const d of [-1, 1]) {
      const up = o.kind === 2 ? 0.42 : d > 0 ? 0.3 : 0.02;
      bend(
        k,
        'board',
        [
          [d * 0.36, 1.26, 0.02],
          [d * 0.62, 1.3 + up * 0.4, 0.08],
          [d * 0.86, 1.36 + up, 0.12]
        ],
        0.021,
        '#6b5340',
        8,
        5
      );
      for (const [a, b] of [
        [0.14, 0.02],
        [0.05, 0.13],
        [0.12, 0.12]
      ])
        rod(
          k,
          'board',
          [d * 0.83, 1.35 + up * 0.94, 0.115],
          [d * (0.83 + a), 1.35 + up * 0.94 + b, 0.13],
          0.011,
          '#6b5340',
          { sides: 4 }
        );
    }
    const scarf = o.scarf;
    k.add('paint', new THREE.TorusGeometry(0.25, 0.078, 7, 18), {
      m: placeAt(0, 1.51, 0.01, { rx: PI / 2, s: [1, 1, 0.8] }),
      color: scarf
    });
    for (let i = 0; i < 5; i++)
      box(
        k,
        'paint',
        0.15,
        0.1,
        0.04,
        0.16 + i * 0.012,
        1.42 - i * 0.092,
        0.33 + 0.028 * i - (i > 3 ? 0.02 : 0),
        i & 1 ? '#efe2c4' : scarf,
        0.012,
        { rz: 0.12, rx: -0.12 }
      );
    for (let i = 0; i < 5; i++)
      rod(k, 'paint', [0.16 + i * 0.026, 0.96, 0.44], [0.155 + i * 0.03, 0.88, 0.445], 0.007, scarf, { sides: 3 });
    if (o.kind === 0) {
      k.at(placeAt(0.02, 2.0, -0.02, { rz: -0.1 }), () => {
        turn(
          k,
          'paint',
          [
            [0.36, 0],
            [0.37, 0.025],
            [0.24, 0.045],
            [0.21, 0.1],
            [0.225, 0.4],
            [0.2, 0.41],
            [0, 0.41]
          ],
          0,
          0,
          0,
          '#26232b',
          18
        );
        k.add('paint', new THREE.CylinderGeometry(0.222, 0.219, 0.075, 18, 1, true), {
          m: placeAt(0, 0.1, 0),
          color: C.red
        });
        k.at(placeAt(0.2, 0.12, 0.1), () => {
          for (let i = 0; i < 3; i++)
            k.add('greens', new THREE.SphereGeometry(0.06, 5, 4), {
              m: placeAt(0, 0.03, 0, { rz: -0.6 + i * 0.6, s: [0.4, 1.2, 0.2] }),
              color: '#2f6b45'
            });
          for (let i = 0; i < 3; i++) bead(k, 'paint', 0.012 * i, 0.01 + 0.01 * i, 0.03, 0.018, C.red);
        });
        snow(k, 0.42, 0.42, 0.08, 0, 0.4, 0, { n: 6, round: 1 });
      });
      rod(k, 'board', [-0.86, 0, 0.2], [-0.84, 1.62, 0.14], 0.016, C.pale, { sides: 6 });
      for (let i = 0; i < 10; i++)
        rod(k, 'board', [-0.84, 1.52, 0.14], [-0.84 + r(-0.12, 0.12), 1.95, 0.14 + r(-0.12, 0.12)], 0.009, '#c79a62', {
          sides: 4
        });
      k.add('paint', new THREE.TorusGeometry(0.03, 0.009, 4, 8), {
        m: placeAt(-0.84, 1.6, 0.14, { rx: PI / 2 }),
        color: C.red
      });
    } else if (o.kind === 1) {
      /* a kerchief and a basket */
      k.add('paint', new THREE.SphereGeometry(0.335, 14, 8, 0, TAU, 0, 1.72), {
        m: placeAt(0, 1.78, -0.035, { rx: -0.36 }),
        color: '#2f5f47'
      });
      for (let i = 0; i < 12; i++)
        bead(
          k,
          'paint',
          sin(i * 2.4) * 0.27,
          1.92 + 0.12 * cos(i * 2.4) - 0.03,
          -0.12 - (0.12 * ((i * 5) % 7)) / 7,
          0.02,
          '#efe2c4'
        );
      k.at(placeAt(0.86, 1.18, 0.12), () => {
        turn(
          k,
          'board',
          [
            [0.1, 0],
            [0.15, 0.13],
            [0.13, 0.13],
            [0, 0.06]
          ],
          0,
          0,
          0,
          '#d9ab70',
          12
        );
        bend(
          k,
          'board',
          [
            [-0.14, 0.13, 0],
            [0, 0.34, 0],
            [0.14, 0.13, 0]
          ],
          0.01,
          '#d9ab70',
          8,
          4
        );
        for (let i = 0; i < 5; i++)
          ball(k, 'paint', cos(i * 1.3) * 0.07, 0.14, sin(i * 1.3) * 0.07, 0.035, C.red, [1, 1, 1], 6);
      });
    } else {
      /* a knitted cap with a bobble, ear muffs, one mitten */
      k.add('paint', new THREE.SphereGeometry(0.315, 14, 7, 0, TAU, 0, 1.25), {
        m: placeAt(0, 1.82, -0.01),
        color: '#31517e'
      });
      k.add('paint', new THREE.TorusGeometry(0.295, 0.05, 6, 18), {
        m: placeAt(0, 1.93, -0.01, { rx: PI / 2 }),
        color: '#efe2c4'
      });
      ball(k, 'paint', 0, 2.17, -0.01, 0.085, '#efe2c4', [1, 1, 1], 8);
      ball(k, 'paint', 0.93, 1.78, 0.13, 0.075, C.red, [1, 1.25, 0.6], 8);
      ball(k, 'paint', 0.86, 1.77, 0.15, 0.032, C.red, [1, 1.4, 0.8], 6);
    }
  });
}

/** distance between two posts of the skating pond, for which its string of bulbs is made */
export const POND_SPAN = 2 * 8.4 * sin(PI / 10);
export function defineLandmarks(F) {
  F.define(
    'pond-bulbs',
    k => {
      const a = POND_SPAN / 2;
      bulbString(k, [-a, 1.42, 0], [a, 1.42, 0], { sag: 0.34, count: 7 });
    },
    { near: 28, far: 60, still: true, foot: [] }
  );
  F.define('path-bank', k => k.add('snow', ridge(1.6, 0.62, 0.24, 6, 6), { m: placeAt(0, -0.03, 0, { ry: PI / 2 }) }), {
    near: 40,
    far: 90,
    still: true,
    foot: []
  });
  F.define('gate-south', k => townGate(k, 'gate-south'), {
    near: 38,
    far: 190,
    cell: 0.24,
    drop: ['foliage', 'ice', 'brass']
  });
  F.define('gate-west', k => townGate(k, 'gate-west'), {
    near: 38,
    far: 190,
    cell: 0.24,
    drop: ['foliage', 'ice', 'brass']
  });
  F.define('gazebo', gazebo, { near: 32, far: 150, cell: 0.2, drop: ['foliage', 'ice'] });
  F.define('snow-father', k => snowPerson(k, { kind: 0, s: 1.3, scarf: C.red }), { near: 26, far: 90, cell: 0.12 });
  F.define('snow-mother', k => snowPerson(k, { kind: 1, s: 1.06, scarf: '#c98a35' }), {
    near: 26,
    far: 90,
    cell: 0.12
  });
  F.define('snow-child', k => snowPerson(k, { kind: 2, s: 0.72, scarf: '#2f5f47' }), { near: 26, far: 80, cell: 0.1 });
  F.define(
    'pond-post',
    k => {
      rod(k, 'board', [0, 0, 0], [0, 1.52, 0], 0.062, '#d9b48c', { sides: 9 });
      ball(k, 'paint', 0, 1.58, 0, 0.1, C.red, [1, 0.8, 1], 9);
      snow(k, 0.2, 0.2, 0.09, 0, 1.64, 0, { n: 5, round: 1 });
      pineRope(
        k,
        [
          [0.06, 0.5, 0],
          [-0.03, 0.74, 0.06],
          [-0.05, 0.98, -0.04],
          [0.05, 1.22, -0.03],
          [0.02, 1.42, 0.06]
        ],
        { size: 0.13, berries: 0.3, seed: 4 }
      );
      k.add('snow', heap(0.34, 0.34, 0.14, 3, { rings: 3, n: 10 }));
    },
    { near: 24, far: 70, cell: 0.1, drop: ['foliage'] }
  );
  F.define(
    'skate-hut',
    k => {
      /* where the skates are lent out: open hatch, benches either side, a stove pipe */
      const w = 3.2,
        d = 2.3,
        h = 2.1;
      for (let i = 0; i < 16; i++)
        for (const s of [-1, 1]) {
          const x = -w / 2 + (i + 0.5) * 0.2;
          if (s > 0 && Math.abs(x) < 0.95) {
            box(k, 'board', 0.192, 1.02, 0.04, x, 0.51, d / 2, i & 1 ? '#a9774f' : '#94643f', 0.005);
            box(k, 'board', 0.192, 0.3, 0.04, x, 2.0, d / 2, i & 1 ? '#a9774f' : '#94643f', 0.005);
          } else box(k, 'board', 0.192, h, 0.04, x, h / 2, (s * d) / 2, i & 1 ? '#a9774f' : '#94643f', 0.005);
        }
      for (let i = 0; i < 11; i++)
        for (const s of [-1, 1]) {
          const z = -d / 2 + (i + 0.5) * (d / 11),
            t = h + 0.86 * (1 - Math.abs(z) / (d / 2));
          box(k, 'board', 0.04, t, d / 11 - 0.008, (s * w) / 2, t / 2, z, i & 1 ? '#a9774f' : '#94643f', 0.005);
        }
      box(k, 'lamp', 1.86, 0.8, 0.02, 0, 1.46, -0.3, undefined, 0.004);
      box(k, 'board', 2.1, 0.05, 0.5, 0, 1.05, d / 2 + 0.06, '#e8c394');
      for (const s of [-1, 1]) {
        box(k, 'paint', 0.92, 0.84, 0.035, s * 1.42, 1.48, d / 2 + 0.07, '#2c5a80', 0.008, { ry: s * -0.12 });
        for (const q of [-0.26, 0.26])
          box(k, 'paint', 0.84, 0.05, 0.02, s * 1.42, 1.48 + q, d / 2 + 0.1, C.cream, 0.004, { ry: s * -0.12 });
        k.at(placeAt(s * 1.42, 0, d / 2 + 0.5), () => {
          box(k, 'board', 0.84, 0.05, 0.34, 0, 0.44, 0, '#e8c394');
          for (const x of [-0.32, 0.32]) box(k, 'board', 0.07, 0.42, 0.3, x, 0.21, 0, C.dark);
        });
        box(k, 'board', 0.11, h, 0.11, (s * w) / 2, h / 2, d / 2, C.dark);
      }
      putFace(k, 'skates', 1.86, 0.48, placeAt(0, 2.34, d / 2 + 0.12));
      box(k, 'board', 1.94, 0.54, 0.05, 0, 2.34, d / 2 + 0.09, C.dark, 0.012);
      const a = Math.atan2(0.86, d / 2),
        L = Math.hypot(0.86, d / 2) + 0.3;
      for (const s of [-1, 1])
        k.at(placeAt(0, h + 0.9, 0, { rx: s * a }), () => {
          for (let i = 0; i < 4; i++)
            box(
              k,
              'board',
              w + 0.5,
              0.035,
              L / 4 + 0.05,
              0,
              -i * 0.004,
              s * (L / 4) * (i + 0.5),
              i & 1 ? '#7e4a3a' : '#935a45',
              0.006
            );
          k.add('snow', pad(w + 0.52, L + 0.06, 0.3, 9), { m: placeAt(0, 0.015, (s * L) / 2) });
        });
      k.add('snow', ridge(w + 0.46, 0.5, 0.26, 4), { m: placeAt(0, h + 0.88, 0) });
      rod(k, 'iron', [0.9, h + 0.4, -0.4], [0.9, h + 1.65, -0.4], 0.08, '#8d8582', { sides: 9 });
      k.add('iron', new THREE.ConeGeometry(0.17, 0.12, 9), { m: placeAt(0.9, h + 1.78, -0.4), color: '#8d8582' });
      pineRope(
        k,
        [
          [-1.85, h - 0.02, d / 2 + 0.34],
          [-0.9, h - 0.16, d / 2 + 0.37],
          [0, h - 0.02, d / 2 + 0.38],
          [0.9, h - 0.16, d / 2 + 0.37],
          [1.85, h - 0.02, d / 2 + 0.34]
        ],
        { size: 0.2, bulbs: 0.2, seed: 3 }
      );
      /* the back towards the avenue: a small window, a wreath, wood for the stove */
      k.at(placeAt(-0.7, 1.3, -d / 2 - 0.03, { ry: PI }), () => {
        k.add('lamp', chamferBox(0.62, 0.56, 0.02, 0.004));
        for (const q of [-1, 0, 1]) {
          box(k, 'paint', q ? 0.06 : 0.035, 0.66, 0.05, q * 0.33, 0, 0.01, C.cream, 0.006);
          box(k, 'paint', 0.72, q ? 0.06 : 0.035, 0.05, 0, q * 0.3, 0.012, C.cream, 0.006);
        }
        snow(k, 0.74, 0.12, 0.07, 0, -0.29, 0.06);
      });
      k.at(placeAt(0.75, 1.36, -d / 2 - 0.03, { ry: PI }), () => pineWreath(k, 0.3));
      /* pairs of skates along the wall */
      for (let i = 0; i < 6; i++) {
        const x = -0.75 + i * 0.3;
        for (const q of [-0.05, 0.05]) {
          ball(k, 'paint', x + q, 1.78, d / 2 + 0.06, 0.045, i & 1 ? C.leather : '#e9e1d2', [0.9, 1.7, 0.9], 7);
          ball(k, 'paint', x + q, 1.71, d / 2 + 0.1, 0.04, i & 1 ? C.leather : '#e9e1d2', [0.9, 0.8, 1.7], 7);
          box(k, 'iron', 0.01, 0.03, 0.2, x + q, 1.655, d / 2 + 0.09, '#e8eef6', 0.002);
        }
      }
      k.at(placeAt(0.78, 1.08, d / 2 + 0.1), () => lantern(k, 0.34, { snow: false }));
    },
    { near: 30, far: 125, cell: 0.16, drop: ['foliage'] }
  );
  F.define('park-bench', k => benchModel(k, 1.8, C.oak), { near: 28, far: 70, cell: 0.075 });
  F.define(
    'nativity',
    k => {
      /* an open stable of rough timber with a straw roof; the figures are plain carved wood */
      const w = 3.4,
        d = 2.1,
        h = 1.95,
        r = rng(4);
      box(k, 'board', w + 0.5, 0.12, d + 1.2, 0, 0.05, 0.35, C.dark, 0.02);
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          rod(
            k,
            'board',
            [(x * w) / 2, 0.1, (z * d) / 2],
            [(x * w) / 2, h + (z < 0 ? 0.1 : 0.16), (z * d) / 2],
            0.075,
            C.dark,
            { sides: 7 }
          );
      for (let i = 0; i < 17; i++)
        box(
          k,
          'board',
          0.192,
          h,
          0.035,
          -w / 2 + 0.1 + i * 0.2,
          h / 2 + 0.1,
          -d / 2,
          i & 1 ? '#8d6a4c' : '#775740',
          0.006
        );
      for (const s of [-1, 1])
        for (let i = 0; i < 6; i++)
          box(k, 'board', 0.035, 0.16, d, (s * w) / 2, 0.3 + i * 0.3, 0, i & 1 ? '#8d6a4c' : '#775740', 0.006);
      for (const s of [-1, 1]) {
        box(k, 'board', 0.12, 0.12, d + 0.5, (s * w) / 2, h + 0.16, 0.05, C.dark);
        rod(k, 'board', [s * (w / 2), h + 0.2, d / 2 + 0.14], [0, h + 1.16, d / 2 + 0.14], 0.06, C.dark, { sides: 7 });
        k.at(placeAt(s * (w / 4 + 0.1), h + 0.74, 0.08, { rz: -s * 0.52 }), () => {
          box(k, 'paint', w / 2 + 0.55, 0.11, d + 0.6, 0, 0, 0, '#a5844c', 0.03);
          for (let i = 0; i < 26; i++)
            rod(
              k,
              'paint',
              [s * (w / 4 + 0.22), r(-0.05, 0.04), -d / 2 - 0.25 + i * 0.105],
              [s * (w / 4 + 0.36), r(-0.12, -0.02), -d / 2 - 0.25 + i * 0.105 + r(-0.03, 0.03)],
              0.018,
              r.pick(['#c9a35e', '#a98444', '#d8b673']),
              { sides: 4, open: true }
            );
          k.add('snow', pad(w / 2 + 0.4, d + 0.5, 0.2, 8), { m: placeAt(-s * 0.04, 0.055, 0) });
        });
      }
      k.add('snow', ridge(d + 0.5, 0.5, 0.2, 3), { m: placeAt(0, h + 1.2, 0.08, { ry: PI / 2 }) });
      k.at(placeAt(0, h + 1.62, d / 2 + 0.2), () => {
        for (let j = 0; j < 4; j++)
          k.add('lamp', new THREE.OctahedronGeometry(1, 0), {
            m: placeAt(0, 0, 0, { rz: (j * PI) / 4, s: [0.05, j & 1 ? 0.19 : j ? 0.27 : 0.36, 0.05] })
          });
        rod(k, 'iron', [0, -0.3, -0.05], [0, -0.5, -0.05], 0.012);
      });
      /* straw */
      const open = shelter(k);
      k.add('paint', heap(1.5, 0.95, 0.1, 6, { rings: 4, n: 14 }), { m: placeAt(0, 0.12, 0.2), color: '#c19a55' });
      for (let i = 0; i < 40; i++) {
        const a = r(TAU),
          q = Math.sqrt(r()),
          x = cos(a) * q * 1.5,
          z = 0.2 + sin(a) * q * 1.0,
          b = r(TAU);
        rod(
          k,
          'paint',
          [x, 0.17, z],
          [x + cos(b) * 0.2, 0.2 + r(0.05), z + sin(b) * 0.2],
          0.008,
          r.pick(['#d9b670', '#b9924f']),
          { sides: 3, open: true }
        );
      }
      const figure = (x, z, H, robe, cloak, lean, ry, kneel) =>
        k.at(placeAt(x, 0.14, z, { ry, rx: lean, s: H }), () => {
          turn(
            k,
            'paint',
            kneel
              ? [
                  [0.24, 0],
                  [0.25, 0.12],
                  [0.17, 0.42],
                  [0.13, 0.56],
                  [0, 0.6]
                ]
              : [
                  [0.19, 0],
                  [0.17, 0.3],
                  [0.13, 0.62],
                  [0.12, 0.74],
                  [0, 0.79]
                ],
            0,
            0,
            kneel ? -0.04 : 0,
            robe,
            12
          );
          const y = kneel ? 0.7 : 0.89;
          ball(k, 'paint', 0, y, 0.02, 0.098, '#d9a985', [0.92, 1.08, 1], 10);
          k.add('paint', new THREE.SphereGeometry(0.128, 12, 8, 0, TAU, 0, 1.9), {
            m: placeAt(0, y + 0.012, -0.018, { rx: -0.5 }),
            color: cloak
          });
          turn(
            k,
            'paint',
            [
              [kneel ? 0.27 : 0.21, 0.02],
              [0.18, y * 0.42],
              [0.15, y * 0.74],
              [0.09, y * 0.92]
            ],
            0,
            0,
            -0.045,
            cloak,
            12
          );
          for (const s of [-1, 1])
            rod(k, 'paint', [s * 0.13, y * 0.74, 0.02], [s * 0.035, y * 0.62, 0.19], 0.036, robe, { sides: 6 });
          ball(k, 'paint', 0, y * 0.62, 0.2, 0.035, '#d9a985', [1.2, 1, 1], 6);
        });
      figure(-0.52, -0.05, 1.0, '#cfd6e4', '#31517e', 0.1, 0.62, true);
      figure(0.56, -0.12, 1.28, '#8a6a45', '#6a3a26', 0.06, -0.5, false);
      rod(k, 'board', [0.86, 0.12, 0.08], [0.82, 1.55, 0.02], 0.02, C.oak, { sides: 6 });
      figure(-1.32, 0.86, 1.18, '#7b6a4c', '#4e5a36', 0.05, 0.95, false);
      figure(1.36, 0.9, 1.04, '#a08a62', '#7a3a2c', 0.08, -0.95, true);
      /* the crib */
      k.at(placeAt(0.02, 0.14, 0.3), () => {
        for (const z of [-0.2, 0.2])
          for (const s of [-1, 1]) rod(k, 'board', [s * 0.17, 0, z], [-s * 0.17, 0.42, z], 0.022, C.oak, { sides: 5 });
        for (const s of [-1, 1])
          box(k, 'board', 0.03, 0.2, 0.56, s * 0.14, 0.32, 0, '#b58a62', 0.006, { rz: -s * 0.6 });
        k.add('paint', heap(0.16, 0.26, 0.1, 2, { rings: 3, n: 10 }), { m: placeAt(0, 0.34, 0), color: '#d9b670' });
        ball(k, 'paint', 0, 0.42, 0.04, 0.085, '#f2ead8', [0.8, 0.6, 1.7], 9);
        ball(k, 'paint', 0, 0.45, -0.13, 0.055, '#e2b492', [1, 1, 1], 8);
        k.add('brass', new THREE.TorusGeometry(0.075, 0.006, 4, 14), { m: placeAt(0, 0.47, -0.17, { rx: 0.4 }) });
      });
      /* ox and ass at the back, sheep in front */
      const beast = (x, z, ry, c, horn) =>
        k.at(placeAt(x, 0.14, z, { ry }), () => {
          ball(k, 'paint', 0, 0.3, 0, 0.25, c, [0.82, 0.82, 1.5], 10);
          rod(k, 'paint', [0, 0.38, 0.28], [0, 0.6, 0.46], 0.12, c, { sides: 8, r2: 0.09 });
          ball(k, 'paint', 0, 0.66, 0.53, 0.1, c, [0.86, 0.9, 1.5], 9);
          ball(k, 'paint', 0, 0.62, 0.67, 0.06, '#e6d9c6', [1, 0.9, 0.9], 7);
          for (const s of [-1, 1]) {
            if (horn)
              bend(
                k,
                'paint',
                [
                  [s * 0.06, 0.73, 0.49],
                  [s * 0.17, 0.78, 0.49],
                  [s * 0.18, 0.88, 0.5]
                ],
                0.016,
                '#e9dcc0',
                6,
                5
              );
            ball(
              k,
              'paint',
              s * (horn ? 0.13 : 0.06),
              horn ? 0.69 : 0.8,
              0.47,
              0.04,
              c,
              horn ? [1.5, 0.7, 0.6] : [0.6, 2.4, 0.6],
              6
            );
            bead(k, 'paint', s * 0.075, 0.69, 0.6, 0.014, C.black);
            ball(k, 'paint', s * 0.13, 0.06, 0.22, 0.07, c, [0.8, 0.8, 1.9], 6);
          }
        });
      beast(-1.05, -0.62, 0.62, '#7a4c33', true);
      beast(1.12, -0.6, -0.7, '#7d7a76', false);
      for (const [x, z, a] of [
        [-0.82, 1.24, 0.7],
        [0.72, 1.3, -1.2],
        [0.2, 1.42, 2.6]
      ])
        k.at(placeAt(x, 0.12, z, { ry: a }), () => {
          ball(k, 'paint', 0, 0.23, 0, 0.15, '#ece5d6', [0.95, 0.9, 1.35], 9);
          ball(k, 'paint', 0, 0.32, 0.22, 0.066, '#43362f', [0.85, 1, 1.35], 7);
          for (const s of [-1, 1])
            for (const q of [-0.09, 0.1])
              rod(k, 'paint', [s * 0.07, 0, q], [s * 0.07, 0.14, q], 0.018, '#43362f', { sides: 4 });
        });
      open();
      k.at(placeAt(0, h + 0.02, 0.5), () => lantern(k, 0.38, { snow: false }));
      for (const s of [-1, 1]) k.at(placeAt(s * 2.05, 0, 1.3), () => lantern(k, 0.46));
      pineRope(
        k,
        [
          [-w / 2 - 0.1, h + 0.12, d / 2 + 0.2],
          [-w / 4, h + 0.6, d / 2 + 0.22],
          [0, h + 1.1, d / 2 + 0.22],
          [w / 4, h + 0.6, d / 2 + 0.22],
          [w / 2 + 0.1, h + 0.12, d / 2 + 0.2]
        ],
        { size: 0.24, bulbs: 0.24, seed: 5 }
      );
      k.add('snow', heap(2.6, 0.7, 0.24, 3, { rings: 4, n: 16 }), { m: placeAt(0, 0, -1.5) });
    },
    { near: 32, far: 120, cell: 0.14, drop: ['foliage'] }
  );
  F.define(
    'advent-wreath',
    k => {
      /* four candles for four Sundays, on a wreath two people could sit in */
      const R = 1.45;
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        rod(k, 'board', [sin(a) * R, 0, cos(a) * R], [sin(a) * R * 0.98, 0.42, cos(a) * R * 0.98], 0.06, C.dark, {
          sides: 6
        });
      }
      k.add('greens', new THREE.TorusGeometry(R, 0.24, 8, 32), {
        m: placeAt(0, 0.52, 0, { rx: PI / 2 }),
        color: '#2c5239'
      });
      const r = rng(3);
      for (let i = 0; i < 230; i++) {
        const a = i * 2.39996,
          b = r(TAU),
          n = [sin(a) * cos(b), sin(b), cos(a) * cos(b)],
          s = i & 1 ? 1 : -1;
        if (sin(b) < -0.6) continue;
        spray(
          k,
          [sin(a) * (R + cos(b) * 0.2), 0.52 + sin(b) * 0.2, cos(a) * (R + cos(b) * 0.2)],
          [n[0] * 0.7 + cos(a) * s, n[1] * 0.7 + 0.1, n[2] * 0.7 - sin(a) * s],
          r(0.3, 0.44),
          n,
          r(0.7, 1.08),
          r(-0.5, 0.5)
        );
      }
      for (let i = 0; i < 44; i++) {
        const a = r(TAU),
          b = r(-0.2, 1.9),
          x = sin(a) * (R + cos(b) * 0.27),
          z = cos(a) * (R + cos(b) * 0.27),
          y = 0.52 + sin(b) * 0.27;
        if (i % 3) ball(k, 'paint', x, y, z, 0.034, C.red, [1, 1, 1], 6);
        else ball(k, 'bauble', x, y, z, 0.07, i % 2 ? '#d8a03a' : '#b00f1c', [1, 1, 1], 9);
      }
      for (let i = 0; i < 26; i++) {
        const a = (i * TAU) / 26;
        bead(k, 'lamp', sin(a) * (R + 0.1), 0.78, cos(a) * (R + 0.1), 0.026);
      }
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.5) * TAU) / 4,
          x = sin(a) * R,
          z = cos(a) * R,
          h = [0.86, 0.98, 1.1, 1.24][i];
        turn(
          k,
          'brass',
          [
            [0.12, 0],
            [0.2, 0.04],
            [0.21, 0.08],
            [0.15, 0.08],
            [0, 0.05]
          ],
          x,
          0.7,
          z,
          undefined,
          14
        );
        turn(
          k,
          'paint',
          [
            [0.115, 0],
            [0.115, h - 0.04],
            [0.1, h],
            [0.05, h - 0.03],
            [0, h - 0.03]
          ],
          x,
          0.76,
          z,
          '#98202a',
          14
        );
        snow(k, 0.12, 0.12, 0.05, x + 0.05, 0.76 + h - 0.02, z, { n: 4 });
        rod(k, 'paint', [x, 0.72 + h, z], [x, 0.84 + h, z], 0.01, C.black, { sides: 4 });
        k.add(
          'flame',
          lathe(
            [
              [0, 0],
              [0.05, 0.07],
              [0.055, 0.13],
              [0.03, 0.23],
              [0, 0.33]
            ],
            8
          ),
          { m: placeAt(x, 0.83 + h, z) }
        );
        k.at(placeAt(x, 0.7, z, { ry: a }), () => bow(k, 0, 0.0, 0.3, 0.5));
      }
      k.add('snow', heap(1.9, 1.9, 0.12, 6, { rings: 4, n: 18 }));
    },
    { near: 32, far: 110, cell: 0.14, drop: ['foliage'] }
  );
  /* ---- the churchyard ---- */
  const stone = (k, y0 = 0) => {
    k.add('snow', heap(0.62, 0.95, 0.17, y0 + 2, { rings: 4, n: 12 }), { m: placeAt(0, 0, 0.75) });
  };
  F.define(
    'grave-cross',
    k => {
      box(k, 'granite', 0.62, 0.2, 0.42, 0, 0.1, 0, undefined, 0.03);
      box(k, 'granite', 0.17, 1.12, 0.13, 0, 0.74, 0, undefined, 0.02);
      box(k, 'granite', 0.62, 0.16, 0.13, 0, 0.98, 0, undefined, 0.02);
      k.add('granite', new THREE.TorusGeometry(0.21, 0.035, 6, 20), { m: placeAt(0, 0.98, 0) });
      snow(k, 0.6, 0.14, 0.08, 0, 1.055, 0, { n: 5 });
      snow(k, 0.17, 0.13, 0.07, 0, 1.3, 0, { n: 4 });
      stone(k, 1);
    },
    { near: 26, far: 62, cell: 0.11 }
  );
  F.define(
    'grave-arch',
    k => {
      const p = [
        [-0.34, 0],
        [-0.34, 0.62]
      ];
      for (let i = 0; i <= 8; i++) p.push([-cos((i * PI) / 8) * 0.34, 0.62 + sin((i * PI) / 8) * 0.34]);
      p.push([0.34, 0]);
      k.add('granite', extrude(p, [], 0.15, 0.02), { m: placeAt(0, 0, -0.075, { rz: 0.03 }) });
      k.add('granite', new THREE.TorusGeometry(0.2, 0.02, 5, 14), { m: placeAt(0, 0.64, 0.075), color: '#cfc9bd' });
      k.at(placeAt(0, 0.95, 0), () => k.add('snow', ridge(0.5, 0.17, 0.12, 2)));
      k.at(placeAt(0, 0.44, 0.1), () => pineWreath(k, 0.17));
      stone(k, 3);
    },
    { near: 26, far: 62, cell: 0.11, drop: ['foliage'] }
  );
  F.define(
    'grave-iron',
    k => {
      box(k, 'granite', 0.44, 0.24, 0.36, 0, 0.12, 0, undefined, 0.03);
      rod(k, 'iron', [0, 0.2, 0], [0, 1.4, 0], 0.02);
      rod(k, 'iron', [-0.32, 1.02, 0], [0.32, 1.02, 0], 0.018);
      for (const s of [-1, 1]) {
        bend(
          k,
          'iron',
          [
            [0, 0.74, 0],
            [s * 0.2, 0.8, 0],
            [s * 0.24, 0.93, 0],
            [s * 0.12, 0.96, 0],
            [s * 0.1, 0.87, 0]
          ],
          0.011,
          undefined,
          14,
          4
        );
        ball(k, 'brass', s * 0.33, 1.02, 0, 0.026, undefined, [1, 1, 1], 6);
      }
      ball(k, 'brass', 0, 1.42, 0, 0.03, undefined, [1, 1, 1], 6);
      k.add('iron', new THREE.CylinderGeometry(0.13, 0.13, 0.014, 12), {
        m: placeAt(0, 1.02, 0.014, { rx: PI / 2 }),
        color: '#7a7a80'
      });
      stone(k, 5);
    },
    { near: 26, far: 50 }
  );
  F.define(
    'grave-light',
    k => {
      /* the red glass that burns through the night */
      k.add('lamp', new THREE.CylinderGeometry(0.05, 0.045, 0.13, 9), { m: placeAt(0, 0.08, 0) });
      k.add('brass', new THREE.ConeGeometry(0.06, 0.07, 9), { m: placeAt(0, 0.18, 0) });
      disc(k, 0.056);
    },
    { near: 26, far: 48, still: true }
  );
  F.define(
    'lychgate',
    k => {
      const w = 2.5;
      for (const s of [-1, 1]) {
        box(k, 'granite', 0.34, 0.6, 1.5, (s * w) / 2, 0.3, 0, undefined, 0.04);
        for (const z of [-0.55, 0.55]) box(k, 'board', 0.17, 1.95, 0.17, (s * w) / 2, 1.5, z, C.dark);
        box(k, 'board', 0.15, 0.17, 1.66, (s * w) / 2, 2.46, 0, C.oak);
        for (const z of [-0.55, 0.55])
          box(k, 'board', 0.1, 0.8, 0.1, s * (w / 2 - 0.27), 2.15, z, C.oak, 0.012, { rz: s * 0.8 });
        snow(k, 0.36, 1.2, 0.1, (s * w) / 2, 0.6, 0);
      }
      for (const z of [-0.55, 0.55]) box(k, 'board', w + 0.5, 0.17, 0.15, 0, 2.46, z, C.oak);
      for (const s of [-1, 1])
        k.at(placeAt(0, 3.24, 0, { rx: s * 0.84 }), () => {
          for (let q = 0; q < 4; q++)
            for (let i = 0; i < 9; i++)
              box(
                k,
                'board',
                0.36,
                0.03,
                0.37,
                -1.45 + i * 0.363,
                0.01 - q * 0.004,
                s * (0.16 + q * 0.31),
                (i + q) % 3 ? '#6e5747' : '#5c4638',
                0.006
              );
          k.add('snow', pad(3.3, 1.36, 0.24, 9), { m: placeAt(0, 0.03, s * 0.66) });
        });
      k.add('snow', ridge(3.2, 0.4, 0.22, 2), { m: placeAt(0, 3.2, 0) });
      k.at(placeAt(0, 1.86, 0), () => {
        rod(k, 'iron', [0, 0.4, 0], [0, 0.62, 0], 0.008);
        lantern(k, 0.44, { snow: false });
      });
      for (const z of [-0.6, 0.6])
        k.at(placeAt(0, 3.62, z * 1.55), () => {
          box(k, 'brass', 0.05, 0.5, 0.05, 0, 0, 0, undefined, 0.008);
          box(k, 'brass', 0.28, 0.05, 0.05, 0, 0.09, 0, undefined, 0.008);
        });
    },
    { near: 30, far: 85, cell: 0.14 }
  );
  /* ---- the masons' lodge: this minster is never quite finished ---- */
  F.define(
    'ashlar-pile',
    k => {
      const r = rng(6);
      for (const [x, y, z, w, h, d, a] of [
        [0, 0, 0, 1.1, 0.52, 0.7, 0.04],
        [1.2, 0, 0.1, 0.9, 0.46, 0.7, -0.08],
        [0.45, 0.53, 0.02, 1.0, 0.42, 0.62, 0.1],
        [-0.95, 0, 0.35, 0.62, 0.38, 0.62, 0.5]
      ])
        k.at(placeAt(x, y, z, { ry: a }), () => {
          box(k, 'granite', w, h, d, 0, h / 2, 0, r.pick(['#efe6d4', '#e2d8c4', '#d6ccba']), 0.025);
          snow(k, w * 0.96, d * 0.94, 0.13, 0, h, 0, { n: 6 });
        });
      /* a finial waiting to be hoisted */
      k.at(placeAt(2.15, 0, 0.3, { ry: 0.5 }), () => {
        box(k, 'granite', 0.42, 0.34, 0.42, 0, 0.17, 0, '#efe6d4', 0.03);
        k.add('granite', frustum(8, 0.17, 0.08, 0.6), { m: placeAt(0, 0.34, 0), color: '#efe6d4' });
        for (let i = 0; i < 4; i++)
          k.at(placeAt(0, 0.98, 0, { ry: (i * PI) / 2 }), () =>
            bend(
              k,
              'granite',
              [
                [0, -0.06, 0.05],
                [0, 0.06, 0.18],
                [0, 0.17, 0.2],
                [0, 0.14, 0.12]
              ],
              0.05,
              '#efe6d4',
              8,
              6
            )
          );
        ball(k, 'granite', 0, 1.18, 0, 0.1, '#efe6d4', [1, 1.3, 1], 8);
        snow(k, 0.22, 0.22, 0.09, 0, 1.28, 0, { n: 5 });
      });
    },
    { near: 26, far: 80, cell: 0.15 }
  );
  F.define(
    'shear-legs',
    k => {
      /* hoist: three poles, a pulley, a stone in the sling */
      for (const [x, z] of [
        [-1.3, -0.8],
        [1.3, -0.8],
        [0, 1.5]
      ])
        rod(k, 'board', [x, 0, z], [x * 0.05, 4.1, z * 0.05], 0.085, C.oak, { sides: 8, r2: 0.06 });
      for (let i = 0; i < 5; i++)
        k.add('paint', new THREE.TorusGeometry(0.12, 0.018, 4, 12), {
          m: placeAt(0, 3.86 + i * 0.035, 0, { rx: PI / 2, ry: i * 0.2 }),
          color: '#c9b083'
        });
      k.add('board', new THREE.CylinderGeometry(0.15, 0.15, 0.09, 14), {
        m: placeAt(0, 3.5, 0, { rx: PI / 2 }),
        color: C.dark
      });
      for (const s of [-1, 1]) rod(k, 'paint', [s * 0.14, 3.5, 0], [s * 0.05, 1.5, 0], 0.014, '#c9b083', { sides: 4 });
      for (const s of [-1, 1])
        for (const q of [-1, 1])
          rod(k, 'paint', [0, 1.5, 0], [s * 0.38, 1.08, q * 0.26], 0.012, '#c9b083', { sides: 4 });
      box(k, 'granite', 0.86, 0.42, 0.56, 0, 0.88, 0, '#efe6d4', 0.03, { ry: 0.2 });
      snow(k, 0.8, 0.5, 0.12, 0, 1.08, 0, { ry: 0.2 });
      k.at(placeAt(-0.98, 0, 0.5), () => {
        rod(k, 'board', [-0.3, 0.55, 0], [0.3, 0.55, 0], 0.1, C.oak, { sides: 9 });
        for (const s of [-1, 1]) {
          box(k, 'board', 0.07, 0.75, 0.32, s * 0.34, 0.37, 0, C.dark);
          rod(k, 'board', [s * 0.42, 0.25, 0], [s * 0.42, 0.85, 0], 0.018, C.pale, { sides: 5 });
        }
        for (let i = 0; i < 6; i++)
          k.add('paint', new THREE.TorusGeometry(0.108, 0.013, 4, 12), {
            m: placeAt(-0.1 + i * 0.035, 0.55, 0, { ry: PI / 2 }),
            color: '#c9b083'
          });
      });
    },
    { near: 28, far: 90, cell: 0.14 }
  );
}
const disc = (k, r) => k.add('granite', new THREE.CylinderGeometry(r, r * 1.2, 0.02, 9), { m: placeAt(0, 0.01, 0) });
