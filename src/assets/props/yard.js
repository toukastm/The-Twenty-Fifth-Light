import * as THREE from 'three';
import {
  COLOURS as C,
  PI,
  TAU,
  ball,
  bead,
  bend,
  box,
  cask,
  chamferBox,
  cos,
  crate,
  drape,
  firTree,
  heap,
  lantern,
  lathe,
  pad,
  pineRope,
  placeAt,
  pineWreath,
  rng,
  rod,
  sin,
  snow,
  spray,
  turn,
  wheel
} from './shapes.js';

/* ---------- What people leave by a winter door ---------- */

const BARK = '#7d6a58',
  CUT = ['#ffe0ad', '#f2c68c', '#e9b87c'];
/** one split or round log lying along z */
function log(k, x, y, z, r, L, seed, half) {
  const q = rng(seed),
    m = placeAt(x, y, z, { rx: PI / 2, ry: q(-0.03, 0.03), rz: 0 });
  k.at(m, () => {
    const a = q(TAU),
      g = new THREE.CylinderGeometry(r, r * q(0.92, 1.05), L, 7, 1, true, a, half ? PI : TAU);
    k.add('board', g, { color: BARK, grain: 1, du: q(3), dv: q(3) });
    for (const s of [-1, 1])
      k.add('board', new THREE.CircleGeometry(r, 7, half ? a - PI / 2 : 0, half ? PI : TAU), {
        m: placeAt(0, (s * L) / 2, 0, { rx: (-s * PI) / 2 }),
        color: q.pick(CUT)
      });
    if (half)
      k.add('board', new THREE.PlaneGeometry(r * 2, L), {
        m: placeAt(0, 0, 0, { ry: a - PI / 2 + PI }),
        color: '#e8bd86',
        grain: 1
      });
  });
}
/** logs stacked between two posts: w along x, h high */
function stack(k, w, h, seed, L = 0.42) {
  const r = rng(seed);
  let y = 0.1,
    row = 0;
  while (y < h) {
    const q = r(0.058, 0.074);
    for (let x = -w / 2 + q + (row & 1 ? q * 0.9 : 0); x < w / 2 - q * 0.7; x += q * 1.92)
      log(
        k,
        x + r(-0.008, 0.008),
        y + r(-0.006, 0.006),
        r(-0.02, 0.02),
        q,
        L * r(0.94, 1.05),
        seed + row * 50 + x * 97,
        r() < 0.4
      );
    y += q * 1.72;
    row++;
  }
}

/** a Davos sledge: ash runners bent up in front, slatted seat, a pull rope. Runs along z, front at +z */
function sledge(k, color = C.pale, L = 1.05) {
  for (const s of [-1, 1]) {
    const x = s * 0.2,
      p = [
        [x, 0.02, -L / 2],
        [x, 0.02, L * 0.28],
        [x, 0.09, L * 0.45],
        [x, 0.24, L * 0.54],
        [x, 0.34, L * 0.45]
      ];
    bend(k, 'board', p, 0.017, color, 14, 5);
    bend(
      k,
      'iron',
      p.slice(0, 4).map(q => [q[0], q[1] - 0.017, q[2]]),
      0.008,
      undefined,
      10,
      4
    );
    rod(k, 'board', [x, 0.26, -L * 0.48], [x, 0.29, L * 0.46], 0.016, color, { sides: 5 });
    for (const z of [-0.34, 0, 0.3])
      rod(k, 'board', [x, 0.02, L * z], [x * 0.94, 0.27, L * z], 0.014, color, { sides: 5 });
  }
  for (const z of [-0.34, 0, 0.3]) rod(k, 'board', [-0.2, 0.17, L * z], [0.2, 0.17, L * z], 0.013, color, { sides: 5 });
  for (let i = 0; i < 5; i++) box(k, 'board', 0.062, 0.018, L * 0.88, -0.17 + i * 0.085, 0.29, -0.02, color, 0.005);
  bend(
    k,
    'paint',
    [
      [-0.2, 0.33, L * 0.46],
      [-0.12, 0.22, L * 0.62],
      [0.02, 0.05, L * 0.74],
      [0.13, 0.2, L * 0.62],
      [0.2, 0.33, L * 0.46]
    ],
    0.008,
    C.red,
    12,
    4
  );
}
function shovel(k, color = C.pale) {
  rod(k, 'board', [0, 0.36, 0], [0, 1.36, 0], 0.016, color, { sides: 6 });
  rod(k, 'board', [-0.07, 1.37, 0], [0.07, 1.37, 0], 0.016, color, { sides: 6 });
  k.add('board', chamferBox(0.34, 0.42, 0.016, 0.006), { m: placeAt(0, 0.2, 0.015, { rx: 0.1 }), color: '#caa078' });
  box(k, 'iron', 0.35, 0.03, 0.02, 0, 0.005, 0.036, undefined, 0.004);
  box(k, 'iron', 0.05, 0.16, 0.02, 0, 0.4, 0.004, undefined, 0.004);
}
function churn(k, x = 0, z = 0, s = 1) {
  k.at(placeAt(x, 0, z, { s }), () => {
    turn(
      k,
      'iron',
      [
        [0.15, 0],
        [0.155, 0.02],
        [0.15, 0.36],
        [0.13, 0.44],
        [0.085, 0.5],
        [0.085, 0.57],
        [0.105, 0.6],
        [0.1, 0.62],
        [0.03, 0.635],
        [0.03, 0.66],
        [0, 0.665]
      ],
      0,
      0,
      0,
      '#fff6ea',
      14
    );
    for (const y of [0.05, 0.36])
      k.add('iron', new THREE.TorusGeometry(0.153, 0.009, 4, 14), {
        m: placeAt(0, y, 0, { rx: PI / 2 }),
        color: '#fff6ea'
      });
    for (const d of [-1, 1])
      bend(
        k,
        'iron',
        [
          [d * 0.13, 0.42, 0],
          [d * 0.2, 0.44, 0],
          [d * 0.17, 0.53, 0],
          [d * 0.09, 0.53, 0]
        ],
        0.01,
        '#fff6ea',
        8,
        4
      );
    snow(k, 0.2, 0.2, 0.06, 0, 0.62, 0, { n: 5 });
  });
}
/** apples, potatoes, coals: a filled basket or crate */
function fill(k, w, d, y, r, colours, seed, mat = 'paint') {
  const q = rng(seed);
  for (let x = -w / 2 + r; x < w / 2; x += r * 1.75)
    for (let z = -d / 2 + r; z < d / 2; z += r * 1.75)
      ball(
        k,
        mat,
        x + q(-0.01, 0.01),
        y + q(-0.012, 0.022),
        z + q(-0.01, 0.01),
        r * q(0.9, 1.1),
        q.pick(colours),
        [1, 0.92, 1],
        6
      );
}
function basket(k, r = 0.2, h = 0.22, color = '#d9ab70') {
  turn(
    k,
    'board',
    [
      [r * 0.72, 0],
      [r * 0.95, h * 0.6],
      [r, h],
      [r * 0.9, h],
      [r * 0.8, h * 0.5],
      [0, h * 0.4]
    ],
    0,
    0,
    0,
    color,
    14
  );
  for (const y of [0.3, 0.55, 0.8, 1])
    k.add('board', new THREE.TorusGeometry(r * (0.72 + 0.28 * y) + 0.004, 0.011, 4, 14), {
      m: placeAt(0, h * y, 0, { rx: PI / 2 }),
      color
    });
  bend(
    k,
    'board',
    [
      [-r, h, 0],
      [-r * 0.7, h * 1.9, 0],
      [0, h * 2.25, 0],
      [r * 0.7, h * 1.9, 0],
      [r, h, 0]
    ],
    0.011,
    color,
    12,
    4
  );
}
/** a park or doorstep bench; the snow has been brushed off where somebody sits */
export function benchModel(k, L = 1.7, color = C.oak, iron = true) {
  for (const s of [-1, 1]) {
    const x = s * (L / 2 - 0.16),
      m = iron ? 'iron' : 'board',
      c = iron ? undefined : C.dark;
    bend(
      k,
      m,
      [
        [x, 0, 0.24],
        [x, 0.2, 0.2],
        [x, 0.4, 0.22],
        [x, 0.43, 0]
      ],
      0.022,
      c,
      10,
      5
    );
    bend(
      k,
      m,
      [
        [x, 0, -0.3],
        [x, 0.2, -0.22],
        [x, 0.43, -0.2],
        [x, 0.7, -0.27],
        [x, 0.92, -0.35]
      ],
      0.022,
      c,
      12,
      5
    );
    bend(
      k,
      m,
      [
        [x, 0.62, -0.25],
        [x, 0.68, 0],
        [x, 0.64, 0.2],
        [x, 0.56, 0.24],
        [x, 0.43, 0.2]
      ],
      0.017,
      c,
      12,
      5
    );
    if (iron)
      k.add('iron', new THREE.TorusGeometry(0.075, 0.011, 5, 14), { m: placeAt(x, 0.53, -0.06, { ry: PI / 2 }) });
  }
  for (let i = 0; i < 5; i++) box(k, 'board', L, 0.032, 0.076, 0, 0.45, -0.17 + i * 0.092, color, 0.008);
  for (let i = 0; i < 4; i++)
    box(k, 'board', L, 0.07, 0.028, 0, 0.56 + i * 0.098, -0.235 - i * 0.033, color, 0.008, { rx: -0.32 });
  snow(k, L * 0.97, 0.1, 0.09, 0, 0.9, -0.345, { n: 6 });
  snow(k, L * 0.42, 0.42, 0.1, -L * 0.26, 0.465, 0.01, { n: 6 });
  snow(k, L * 0.12, 0.36, 0.06, L * 0.42, 0.465, 0.01, { n: 5 });
}
const FROCK = { red: '#a8252e', blue: '#31517e', cream: '#e9dfc9', green: '#2f5f47', ochre: '#b98532' };
function boots(k, x, z, color, s = 1, ry = 0) {
  k.at(placeAt(x, 0, z, { s, ry }), () => {
    for (const d of [-0.075, 0.075]) {
      rod(k, 'paint', [d, 0.05, -0.03], [d, 0.3, -0.04], 0.052, color, { sides: 8, r2: 0.062 });
      ball(k, 'paint', d, 0.05, 0.04, 0.062, color, [0.9, 0.85, 1.75], 8);
      box(k, 'paint', 0.1, 0.022, 0.24, d, 0.011, 0.03, '#1c1716', 0.006);
      k.add('paint', new THREE.TorusGeometry(0.06, 0.012, 4, 10), {
        m: placeAt(d, 0.3, -0.04, { rx: PI / 2 }),
        color: '#efe6d6'
      });
    }
  });
}

export function defineYard(F) {
  /* ---- firewood ---- */
  F.define(
    'woodshelter',
    k => {
      for (const s of [-1, 1]) {
        box(k, 'board', 0.085, 1.72, 0.085, s * 1.08, 0.86, -0.2, C.dark);
        box(k, 'board', 0.085, 1.5, 0.085, s * 1.08, 0.75, 0.2, C.dark);
        box(k, 'board', 0.06, 0.06, 0.62, s * 1.08, 1.58, 0, C.dark, 0.01, { rx: 0.42 });
      }
      box(k, 'board', 2.2, 0.06, 0.5, 0, 0.05, 0, C.dark);
      for (let i = 0; i < 4; i++)
        box(k, 'board', 2.5, 0.025, 0.24, 0, 1.79 - i * 0.082, -0.31 + i * 0.205, C.oak, 0.006, { rx: 0.4 });
      snow(k, 2.5, 0.92, 0.17, 0, 1.69, 0, { rx: 0.4, n: 8 });
      stack(k, 2.05, 1.32, 5);
      box(k, 'board', 0.6, 0.16, 0.36, 0.55, 1.36, 0, C.oak, 0.02);
      snow(k, 0.5, 0.2, 0.05, -0.6, 1.42, 0.14);
    },
    { near: 22, far: 85, cell: 0.13 }
  );
  F.define(
    'woodstack',
    k => {
      stack(k, 1.35, 0.72, 8);
      for (const s of [-1, 1]) rod(k, 'board', [s * 0.72, 0, 0], [s * 0.74, 0.95, 0], 0.03, BARK, { sides: 6 });
      snow(k, 1.45, 0.46, 0.13, 0, 0.8, 0, { n: 7 });
    },
    { near: 20, far: 60, cell: 0.12 }
  );
  F.define(
    'chopping-block',
    k => {
      rod(k, 'board', [0, 0, 0], [0, 0.46, 0], 0.23, BARK, { sides: 12, r2: 0.21 });
      k.add('board', new THREE.CircleGeometry(0.208, 12), {
        m: placeAt(0, 0.463, 0, { rx: -PI / 2 }),
        color: '#f2c68c'
      });
      rod(k, 'board', [0.02, 0.5, 0], [0.42, 0.96, 0.12], 0.017, C.pale, { sides: 6 });
      k.add('iron', chamferBox(0.17, 0.11, 0.028, 0.008), {
        m: placeAt(0.03, 0.5, 0.005, { ry: -0.28, rz: -0.72 }),
        color: '#cfcfd4'
      });
      for (const [x, z, a] of [
        [-0.42, 0.1, 0.4],
        [-0.3, 0.34, 1.6],
        [0.36, 0.36, 2.6],
        [0.12, 0.44, 0.9]
      ])
        k.at(placeAt(x, 0, z, { ry: a }), () => log(k, 0, 0.055, 0, 0.065, 0.36, x * 99 + 7, true));
    },
    { near: 24, far: 34 }
  );
  /* ---- winter play ---- */
  F.define('sledge', k => {
    sledge(k);
    snow(k, 0.34, 0.6, 0.05, 0, 0.3, -0.1);
  });
  F.define('sledge-leaning', k =>
    k.at(placeAt(0, 0.06, 0.3, { rx: -1.86 }), () => k.at(placeAt(0, 0, 0.5, { ry: 0 }), () => sledge(k)))
  );
  F.define(
    'skis',
    k => {
      for (const [x, a, c] of [
        [-0.09, 0.03, FROCK.red],
        [0.05, -0.02, FROCK.red]
      ])
        k.at(placeAt(x, 0, 0.34, { rx: -0.17, rz: a }), () => {
          k.add('paint', chamferBox(0.085, 1.72, 0.018, 0.006), { m: placeAt(0, 0.86, 0), color: c });
          k.add('paint', chamferBox(0.082, 0.24, 0.016, 0.006), { m: placeAt(0, 1.8, 0.045, { rx: 0.4 }), color: c });
          box(k, 'paint', 0.09, 0.3, 0.02, 0, 0.8, 0.006, C.cream, 0.004);
          box(k, 'iron', 0.1, 0.05, 0.05, 0, 0.78, 0.025, undefined, 0.006);
        });
      for (const x of [-0.24, 0.2])
        k.at(placeAt(x, 0, 0.3, { rx: -0.16, rz: x * 0.2 }), () => {
          rod(k, 'board', [0, 0, 0], [0, 1.24, 0], 0.012, C.pale, { sides: 5 });
          rod(k, 'paint', [0, 1.12, 0], [0, 1.26, 0], 0.018, C.black, { sides: 6 });
          k.add('board', new THREE.TorusGeometry(0.06, 0.007, 4, 12), {
            m: placeAt(0, 0.1, 0, { rx: PI / 2 }),
            color: C.pale
          });
        });
    },
    { near: 30, far: 42 }
  );
  F.define(
    'skates',
    k => {
      /* tied by the laces and slung over a nail or a bench arm */
      for (const s of [-1, 1])
        k.at(placeAt(s * 0.08, -0.2, 0, { rz: s * 0.16 }), () => {
          rod(k, 'paint', [0, -0.02, 0], [0, 0.13, 0], 0.042, C.leather, { sides: 7, r2: 0.05 });
          ball(k, 'paint', 0, -0.05, 0.04, 0.05, C.leather, [0.9, 0.85, 1.7], 7);
          box(k, 'iron', 0.012, 0.03, 0.27, 0, -0.12, 0.03, '#e8eef6', 0.003);
          for (const z of [-0.04, 0.1]) box(k, 'iron', 0.02, 0.04, 0.02, 0, -0.1, z, '#e8eef6', 0.003);
          bend(
            k,
            'paint',
            [
              [0, 0.12, 0.02],
              [-s * 0.04, 0.18, 0.02],
              [-s * 0.08, 0.24, 0]
            ],
            0.006,
            C.cream,
            6,
            3
          );
        });
    },
    { near: 18, far: 22, still: true }
  );
  F.define(
    'snowballs',
    k => {
      const r = rng(4);
      for (let i = 0; i < 14; i++) {
        const l = i < 8 ? 0 : i < 12 ? 1 : 2,
          a = i * 1.7;
        const q = [0.19, 0.1, 0][l];
        ball(k, 'snow', cos(a) * q, 0.07 + l * 0.11, sin(a) * q, 0.075 * r(0.9, 1.08), undefined, [1, 1, 1], 8);
      }
    },
    { near: 22, far: 26, still: true }
  );
  F.define(
    'half-snowman',
    k => {
      ball(k, 'snow', 0, 0.36, 0, 0.42, undefined, [1, 0.92, 1], 14);
      k.at(placeAt(0.86, 0, 0.35), () => ball(k, 'snow', 0, 0.2, 0, 0.25, undefined, [1, 0.94, 1], 12));
      k.add('snow', heap(0.3, 0.16, 0.05, 3), { m: placeAt(1.25, 0, 0.55, { ry: 0.4 }) });
      ball(k, 'paint', 0.1, 0.74, 0.12, 0.028, C.black, [1, 1, 1], 6);
      ball(k, 'paint', -0.04, 0.75, 0.16, 0.028, C.black, [1, 1, 1], 6);
      k.add('paint', new THREE.ConeGeometry(0.03, 0.2, 7), {
        m: placeAt(-0.18, 0.74, 0.05, { rz: 1.2 }),
        color: '#e27a24'
      });
    },
    { near: 30, far: 44, cell: 0 }
  );
  /* ---- clearing the street ---- */
  F.define('shovel', k => k.at(placeAt(0, 0, 0.26, { rx: -0.18 }), () => shovel(k)));
  F.define('shovel-stuck', k => k.at(placeAt(0, -0.12, 0, { rx: 0.14, rz: 0.1 }), () => shovel(k, C.oak)));
  F.define('broom', k =>
    k.at(placeAt(0, 0, 0.24, { rx: -0.17 }), () => {
      rod(k, 'board', [0, 0.32, 0], [0, 1.45, 0], 0.014, C.oak, { sides: 6 });
      const r = rng(3);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          q = 0.028 + 0.004 * i;
        rod(k, 'board', [cos(a) * 0.02, 0.42, sin(a) * 0.02], [cos(a) * q, r(0, 0.04), sin(a) * q], 0.009, '#c79a62', {
          sides: 4
        });
      }
      for (const y of [0.33, 0.38])
        k.add('paint', new THREE.TorusGeometry(0.036, 0.007, 4, 10), {
          m: placeAt(0, y, 0, { rx: PI / 2 }),
          color: C.red
        });
    })
  );
  for (const [v, rx, rz, h] of [
    [1, 0.95, 0.7, 0.5],
    [2, 1.5, 0.85, 0.66],
    [3, 0.6, 0.5, 0.3],
    [4, 2.3, 0.95, 0.78]
  ])
    F.define(
      'heap-' + v,
      k => k.add('snow', heap(rx, rz, h, v * 3 + 1, { rings: v > 1 ? 7 : 5, n: v > 1 ? 20 : 14 })),
      { near: 40, far: 90, cell: 0.24, still: v === 3 }
    );
  /* ---- goods ---- */
  F.define(
    'milk-churns',
    k => {
      churn(k, 0, 0);
      churn(k, 0.38, 0.06, 0.92);
    },
    { near: 26, far: 46, cell: 0.08 }
  );
  F.define(
    'milk-stand',
    k => {
      box(k, 'board', 1.3, 0.05, 0.55, 0, 0.4, 0, C.oak);
      for (const x of [-0.55, 0.55]) for (const z of [-0.2, 0.2]) box(k, 'board', 0.07, 0.4, 0.07, x, 0.2, z, C.dark);
      k.at(placeAt(0, 0.425, 0), () => {
        churn(k, -0.4, 0);
        churn(k, 0, 0.03, 0.94);
        churn(k, 0.4, -0.02);
      });
    },
    { near: 26, far: 56, cell: 0.09 }
  );
  F.define(
    'barrel',
    k => {
      cask(k, 0.25, 0.78);
      snow(k, 0.48, 0.48, 0.11, 0, 0.75, 0, { n: 6 });
    },
    { near: 26, far: 55, cell: 0.12 }
  );
  F.define(
    'barrels',
    k => {
      cask(k, 0.25, 0.78);
      snow(k, 0.48, 0.48, 0.11, 0, 0.75, 0, { n: 6 });
      k.at(placeAt(0.62, 0, 0.1), () => {
        cask(k, 0.2, 0.62, C.dark);
        snow(k, 0.38, 0.38, 0.08, 0, 0.59, 0, { n: 6 });
      });
      k.at(placeAt(0.36, 0.2, 0.55, { rz: PI / 2, ry: 0.5 }), () =>
        k.at(placeAt(0, -0.3, 0), () => cask(k, 0.17, 0.52, C.oak))
      );
    },
    { near: 26, far: 55, cell: 0.12 }
  );
  F.define(
    'rain-barrel',
    k => {
      cask(k, 0.3, 0.95, C.dark, { lid: false });
      k.add('ice', new THREE.CircleGeometry(0.29, 14), { m: placeAt(0, 0.86, 0, { rx: -PI / 2 }) });
      snow(k, 0.34, 0.24, 0.06, -0.1, 0.86, 0.1, { n: 5 });
      for (const a of [0.3, 0.9, 1.7])
        k.add('ice', new THREE.ConeGeometry(0.02, 0.2, 5), {
          m: placeAt(sin(a) * 0.33, 0.83, cos(a) * 0.33, { rx: PI })
        });
    },
    { near: 26, far: 50, cell: 0.12 }
  );
  F.define(
    'crates',
    k => {
      crate(k, 0.56, 0.3, 0.38);
      k.at(placeAt(0.06, 0.31, 0.01, { ry: 0.12 }), () => {
        crate(k, 0.54, 0.28, 0.36, C.oak);
        fill(k, 0.48, 0.3, 0.24, 0.045, ['#a51f22', '#b83324', '#c7552b'], 6);
      });
      k.at(placeAt(0.62, 0, 0.12, { ry: -0.35 }), () => {
        crate(k, 0.5, 0.26, 0.36, C.dark);
        fill(k, 0.44, 0.3, 0.2, 0.05, ['#b98a55', '#a67947', '#c29a68'], 9);
      });
      snow(k, 0.2, 0.2, 0.05, 0.05, 0.6, -0.08, { n: 4 });
    },
    { near: 24, far: 42 }
  );
  F.define(
    'sacks',
    k => {
      for (const [x, z, h, a, c] of [
        [0, 0, 0.6, 0.1, '#cdb894'],
        [0.42, 0.05, 0.52, 0.7, '#bda67e'],
        [0.2, 0.38, 0.46, 1.8, '#d6c4a2']
      ])
        k.at(placeAt(x, 0, z, { ry: a }), () => {
          turn(
            k,
            'paint',
            [
              [0.17, 0],
              [0.225, 0.05],
              [0.23, h * 0.5],
              [0.17, h * 0.8],
              [0.06, h * 0.88],
              [0.09, h],
              [0.02, h * 0.98],
              [0, h * 0.96]
            ],
            0,
            0,
            0,
            c,
            10,
            { s: [1, 1, 0.82] }
          );
          k.add('paint', new THREE.TorusGeometry(0.068, 0.011, 4, 10), {
            m: placeAt(0, h * 0.88, 0, { rx: PI / 2 }),
            color: C.dark
          });
          snow(k, 0.26, 0.2, 0.05, 0, h * 0.74, 0, { n: 5 });
        });
    },
    { near: 24, far: 42, cell: 0.08 }
  );
  F.define(
    'basket-apples',
    k => {
      basket(k);
      fill(k, 0.3, 0.3, 0.2, 0.045, ['#a51f22', '#c23a27', '#8f1a20'], 3);
    },
    { near: 20, far: 28 }
  );
  F.define(
    'basket-fir',
    k => {
      basket(k, 0.22, 0.24);
      const r = rng(8);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4;
        spray(
          k,
          [cos(a) * 0.06, 0.18, sin(a) * 0.06],
          [cos(a) * 0.7, r(0.5, 1.2), sin(a) * 0.7],
          r(0.22, 0.34),
          [cos(a), 0.6, sin(a)],
          r(0.8, 1.1)
        );
      }
    },
    { near: 22, far: 30 }
  );
  F.define(
    'bucket',
    k => {
      turn(
        k,
        'iron',
        [
          [0.11, 0],
          [0.15, 0.26],
          [0.158, 0.265],
          [0.145, 0.25],
          [0.12, 0.08],
          [0, 0.08]
        ],
        0,
        0,
        0,
        '#c9ccd2',
        14
      );
      bend(
        k,
        'iron',
        [
          [-0.15, 0.25, 0],
          [-0.12, 0.38, 0.06],
          [0, 0.43, 0.09],
          [0.12, 0.38, 0.06],
          [0.15, 0.25, 0]
        ],
        0.006,
        '#c9ccd2',
        12,
        4
      );
      snow(k, 0.24, 0.24, 0.1, 0, 0.17, 0, { n: 5 });
    },
    { near: 20, far: 26 }
  );
  /* ---- wheels ---- */
  F.define(
    'handcart',
    k => {
      for (const s of [-1, 1]) {
        k.at(placeAt(s * 0.46, 0.42, 0, { ry: PI / 2 }), () =>
          wheel(k, 0.42, { color: C.red, mat: 'paint', spokes: 10 })
        );
        rod(k, 'board', [s * 0.34, 0.5, -0.75], [s * 0.3, 0.52, 1.35], 0.03, C.oak, { sides: 6 });
        box(k, 'board', 0.025, 0.3, 1.36, s * 0.38, 0.72, -0.05, C.oak);
        rod(k, 'board', [s * 0.32, 0, 0.72], [s * 0.32, 0.5, 0.66], 0.025, C.dark, { sides: 6 });
      }
      rod(k, 'iron', [-0.5, 0.42, 0], [0.5, 0.42, 0], 0.02);
      rod(k, 'board', [-0.32, 0.52, 1.3], [0.32, 0.52, 1.3], 0.024, C.oak, { sides: 6 });
      box(k, 'board', 0.76, 0.03, 1.36, 0, 0.56, -0.05, C.oak);
      for (const z of [-0.72, 0.62]) box(k, 'board', 0.76, 0.26, 0.025, 0, 0.7, z, C.oak);
      k.at(placeAt(-0.12, 0.58, -0.38, { ry: 0.2 }), () => crate(k, 0.44, 0.3, 0.34));
      k.at(placeAt(0.16, 0.57, 0.18, { s: 0.8 }), () =>
        turn(
          k,
          'paint',
          [
            [0.17, 0],
            [0.22, 0.06],
            [0.22, 0.3],
            [0.13, 0.5],
            [0.06, 0.55],
            [0.08, 0.64],
            [0, 0.62]
          ],
          0,
          0,
          0,
          '#cdb894',
          10
        )
      );
      snow(k, 0.6, 0.5, 0.12, 0.02, 0.58, 0.32, { n: 6 });
      snow(k, 0.42, 0.32, 0.09, -0.12, 0.84, -0.38, { ry: 0.2 });
      snow(k, 0.3, 0.26, 0.06, 0.16, 0.94, 0.18);
    },
    { near: 26, far: 64, cell: 0.1 }
  );
  F.define(
    'bicycle',
    k => {
      const c = '#31598a',
        h = [0, 0.86, 0.46],
        b = [0, 0.32, -0.02],
        s = [0, 0.8, -0.2];
      for (const z of [-0.52, 0.56]) {
        k.at(placeAt(0, 0.33, z, { ry: PI / 2 }), () => {
          k.add('paint', new THREE.TorusGeometry(0.31, 0.02, 6, 26), { color: C.black });
          for (let i = 0; i < 10; i++)
            rod(k, 'iron', [0, 0, 0], [cos((i * TAU) / 10) * 0.3, sin((i * TAU) / 10) * 0.3, 0], 0.003, '#e8ebf0', {
              sides: 3,
              open: true
            });
          rod(k, 'iron', [0, 0, -0.05], [0, 0, 0.05], 0.022, '#e8ebf0');
        });
        const a = [];
        for (let i = 0; i <= 8; i++)
          a.push([0, 0.33 + sin(0.35 + (i / 8) * 2.1) * 0.365, z - cos(0.35 + (i / 8) * 2.1) * 0.365]);
        bend(k, 'paint', a, 0.016, c, 14, 4);
        k.add('snow', pad(0.07, 0.36, 0.05, 6), { m: placeAt(0, 0.7, z) });
      }
      for (const [p, q, r] of [
        [h, b, 0.019],
        [[0, 0.72, 0.49], [0, 0.5, -0.12], 0.017],
        [s, b, 0.017],
        [b, [0, 0.33, -0.52], 0.012],
        [[0, 0.68, -0.16], [0, 0.33, -0.52], 0.012],
        [[0, 0.94, 0.43], [0, 0.6, 0.52], 0.019],
        [[0, 0.6, 0.52], [0, 0.33, 0.56], 0.014]
      ])
        rod(k, 'paint', p, q, r, c, { sides: 6 });
      bend(
        k,
        'iron',
        [
          [-0.27, 0.98, 0.24],
          [-0.24, 1.03, 0.36],
          [0, 0.97, 0.43],
          [0.24, 1.03, 0.36],
          [0.27, 0.98, 0.24]
        ],
        0.011,
        '#e8ebf0',
        14,
        5
      );
      for (const x of [-0.27, 0.27]) rod(k, 'paint', [x, 0.985, 0.25], [x, 0.965, 0.14], 0.018, C.leather);
      ball(k, 'paint', 0, 0.86, -0.22, 0.12, C.leather, [0.85, 0.35, 1.2], 8);
      k.add('snow', pad(0.24, 0.32, 0.12, 6), { m: placeAt(0, 0.88, -0.22) });
      box(k, 'iron', 0.13, 0.014, 0.34, 0, 0.72, -0.5, '#e8ebf0', 0.004);
      k.add('snow', pad(0.18, 0.36, 0.1, 6), { m: placeAt(0, 0.73, -0.5) });
      k.at(placeAt(0, 0.74, 0.62, { s: 0.8 }), () => {
        box(k, 'board', 0.36, 0.24, 0.26, 0, 0.12, 0, '#d9ab70', 0.02);
        k.add('snow', pad(0.38, 0.28, 0.14, 6), { m: placeAt(0, 0.24, 0) });
      });
      k.add('iron', new THREE.TorusGeometry(0.075, 0.008, 4, 14), {
        m: placeAt(0.03, 0.32, -0.02, { ry: PI / 2 }),
        color: '#e8ebf0'
      });
      rod(k, 'iron', [0.05, 0.32, -0.02], [0.05, 0.18, 0.08], 0.009);
      rod(k, 'iron', [-0.05, 0.32, -0.02], [-0.05, 0.46, -0.12], 0.009);
      rod(k, 'iron', [-0.03, 0.3, -0.05], [-0.17, 0.0, -0.02], 0.01);
    },
    { near: 26, far: 44 }
  );
  F.define(
    'wheelbarrow',
    k => {
      k.at(placeAt(0, 0.2, 0.62, { ry: PI / 2 }), () =>
        wheel(k, 0.2, { spokes: 6, width: 0.045, color: C.dark, seg: 14 })
      );
      for (const s of [-1, 1]) {
        rod(k, 'board', [s * 0.06, 0.2, 0.62], [s * 0.27, 0.52, -0.95], 0.022, C.oak, { sides: 6 });
        rod(k, 'board', [s * 0.2, 0.36, -0.36], [s * 0.25, 0, -0.42], 0.02, C.oak, { sides: 6 });
        box(k, 'board', 0.02, 0.24, 0.74, s * 0.25, 0.5, -0.02, C.oak, 0.006, { rz: -s * 0.35 });
      }
      box(k, 'board', 0.42, 0.02, 0.72, 0, 0.36, 0, C.oak);
      box(k, 'board', 0.5, 0.26, 0.02, 0, 0.5, 0.36, C.oak, 0.006, { rx: 0.3 });
      k.add('snow', pad(0.52, 0.78, 0.24, 7), { m: placeAt(0, 0.44, 0) });
    },
    { near: 24, far: 44, cell: 0.08 }
  );
  /* ---- at the door ---- */
  F.define(
    'doormat',
    k => {
      k.add('paint', chamferBox(0.82, 0.024, 0.5, 0.008), { m: placeAt(0, 0.012, 0), color: '#8d6c44' });
      for (const s of [-1, 1]) box(k, 'paint', 0.78, 0.008, 0.03, 0, 0.026, s * 0.19, C.wine, 0.003);
      for (let i = 0; i < 5; i++)
        box(k, 'paint', 0.06, 0.008, 0.06, -0.24 + i * 0.12, 0.026, 0, C.wine, 0.003, { ry: PI / 4 });
    },
    { near: 18, far: 20, still: true }
  );
  F.define(
    'boot-scraper',
    k => {
      for (const s of [-1, 1])
        bend(
          k,
          'iron',
          [
            [s * 0.15, 0, 0],
            [s * 0.15, 0.16, 0],
            [s * 0.19, 0.22, 0],
            [s * 0.23, 0.18, 0],
            [s * 0.2, 0.15, 0]
          ],
          0.011,
          undefined,
          12,
          5
        );
      box(k, 'iron', 0.3, 0.05, 0.012, 0, 0.12, 0, '#a9a9ae', 0.003);
      box(k, 'granite', 0.44, 0.05, 0.2, 0, 0.02, 0, undefined, 0.012);
    },
    { near: 18, far: 20, still: true }
  );
  F.define('boots-pair', k => boots(k, 0, 0, C.leather), { near: 18, far: 22, still: true });
  F.define(
    'boots-family',
    k => {
      boots(k, 0, 0, C.leather, 1, 0.1);
      boots(k, 0.34, 0.02, FROCK.red, 0.86, -0.08);
      boots(k, 0.62, 0.04, FROCK.blue, 0.62, 0.2);
    },
    { near: 18, far: 22, still: true }
  );
  F.define('lantern-floor', k => lantern(k, 0.46), { near: 30, far: 60 });
  F.define('lantern-small', k => lantern(k, 0.32), { near: 24, far: 44 });
  F.define(
    'door-tree',
    k => {
      /* a small fir in a tub, with lights */
      cask(k, 0.21, 0.36, C.oak, { lid: false, seg: 12 });
      firTree(k, 1.62, 0.46, 0.46, { lights: 26, baubles: 9 });
      snow(k, 0.34, 0.34, 0.06, 0, 0.27, 0, { n: 5 });
      k.add('brass', new THREE.OctahedronGeometry(0.06, 0), { m: placeAt(0, 1.66, 0, { s: [1, 1.5, 0.6] }) });
    },
    { near: 26, far: 62, cell: 0 }
  );
  F.define(
    'garden-fir',
    k => {
      firTree(k, 2.5, 0.92, 0.2, { seed: 4, n: 120, lights: 34, snow: 16 });
      k.add('brass', new THREE.OctahedronGeometry(0.08, 0), { m: placeAt(0, 2.54, 0, { s: [1, 1.5, 0.6] }) });
      k.add('snow', heap(0.7, 0.7, 0.16, 3, { rings: 3, n: 12 }));
    },
    { near: 26, far: 75 }
  );
  F.define(
    'field-fir',
    k => {
      firTree(k, 3.4, 1.15, 0.16, { seed: 9, n: 130, snow: 24 });
      k.add('snow', heap(0.9, 0.9, 0.2, 5, { rings: 3, n: 12 }));
    },
    { near: 26, far: 110 }
  );
  F.define(
    'postbox',
    k => {
      turn(
        k,
        'paint',
        [
          [0.25, 0],
          [0.25, 0.1],
          [0.215, 0.13],
          [0.21, 1.12],
          [0.26, 1.16],
          [0.265, 1.22],
          [0.2, 1.3],
          [0.08, 1.35],
          [0, 1.36]
        ],
        0,
        0,
        0,
        '#a5222a',
        18
      );
      box(k, 'paint', 0.24, 0.045, 0.06, 0, 0.99, 0.195, '#1c1214', 0.01);
      box(k, 'paint', 0.27, 0.02, 0.09, 0, 1.03, 0.2, '#a5222a', 0.006, { rx: 0.3 });
      box(k, 'brass', 0.17, 0.12, 0.014, 0, 0.78, 0.208, undefined, 0.004);
      bend(
        k,
        'brass',
        [
          [-0.05, 0.62, 0.21],
          [-0.03, 0.56, 0.22],
          [0.04, 0.55, 0.22],
          [0.06, 0.6, 0.215],
          [0.02, 0.64, 0.215],
          [-0.03, 0.62, 0.215]
        ],
        0.009,
        undefined,
        16,
        4
      );
      k.add('snow', pad(0.5, 0.5, 0.2, 7), { m: placeAt(0, 1.28, 0) });
    },
    { near: 30, far: 60, cell: 0.07 }
  );
  F.define('bench', k => benchModel(k), { near: 28, far: 62, cell: 0.075 });
  F.define('bench-wood', k => benchModel(k, 1.4, C.oak, false), { near: 26, far: 52, cell: 0.075 });
  F.define(
    'rocking-horse',
    k => {
      for (const s of [-1, 1])
        bend(
          k,
          'paint',
          [
            [s * 0.14, 0.12, -0.5],
            [s * 0.14, 0.03, -0.24],
            [s * 0.14, 0.015, 0],
            [s * 0.14, 0.03, 0.24],
            [s * 0.14, 0.12, 0.5]
          ],
          0.02,
          C.red,
          14,
          5
        );
      for (const [x, z, a] of [
        [-0.12, 0.2, 0.3],
        [0.12, 0.2, 0.3],
        [-0.12, -0.22, -0.3],
        [0.12, -0.22, -0.3]
      ])
        rod(k, 'paint', [x, 0.05, z + a * 0.4], [x * 0.7, 0.4, z], 0.024, C.cream, { r2: 0.036 });
      ball(k, 'paint', 0, 0.46, 0, 0.13, C.cream, [0.85, 0.9, 1.9], 10);
      rod(k, 'paint', [0, 0.5, 0.18], [0, 0.78, 0.33], 0.075, C.cream, { r2: 0.05 });
      ball(k, 'paint', 0, 0.82, 0.41, 0.065, C.cream, [0.8, 0.85, 1.7], 8);
      for (let i = 0; i < 6; i++)
        ball(k, 'paint', 0, 0.86 - i * 0.055, 0.28 - i * 0.03, 0.036, C.leather, [0.6, 1, 1], 6);
      bend(
        k,
        'paint',
        [
          [0, 0.5, -0.22],
          [0, 0.46, -0.34],
          [0, 0.26, -0.38]
        ],
        0.028,
        C.leather,
        8,
        5
      );
      box(k, 'paint', 0.24, 0.03, 0.2, 0, 0.58, -0.01, C.red, 0.012);
      for (const s of [-1, 1]) ball(k, 'paint', s * 0.045, 0.84, 0.43, 0.011, C.black, [1, 1, 1], 5);
      snow(k, 0.18, 0.18, 0.05, 0, 0.59, 0, { n: 4 });
    },
    { near: 24, far: 40 }
  );
  F.define(
    'ladder',
    k => {
      for (const s of [-1, 1]) rod(k, 'board', [s * 0.2, 0, 0.62], [s * 0.17, 2.9, 0.02], 0.024, C.oak, { sides: 6 });
      for (let i = 1; i < 10; i++)
        rod(k, 'board', [-0.19, i * 0.29, 0.62 - i * 0.06], [0.19, i * 0.29, 0.62 - i * 0.06], 0.014, C.pale, {
          sides: 5
        });
    },
    { near: 26, far: 48 }
  );
  F.define(
    'laundry',
    k => {
      /* forgotten on the line, frozen stiff */
      for (const s of [-1, 1]) {
        box(k, 'board', 0.09, 2, 0.09, s * 2.3, 1, 0, C.dark);
        box(k, 'board', 0.7, 0.07, 0.07, s * 2.3, 1.88, 0, C.dark, 0.01, { ry: PI / 2 });
        snow(k, 0.12, 0.7, 0.06, s * 2.3, 1.92, 0, { n: 5 });
      }
      for (const z of [-0.28, 0.28])
        bend(
          k,
          'iron',
          [
            [-2.3, 1.9, z],
            [-1.1, 1.8, z],
            [0, 1.77, z],
            [1.1, 1.8, z],
            [2.3, 1.9, z]
          ],
          0.006,
          '#d8d2c6',
          12,
          3
        );
      const cloth = (x, y, w, h, z, c, ry = 0) => {
        const g = drape(w, h, 3, 0.012, x);
        for (const f of [1, -1])
          k.add('paint', g, { m: placeAt(x, y - h / 2, z, { ry: ry + (f < 0 ? PI : 0) }), color: c });
        for (const s of [-1, 1]) box(k, 'board', 0.02, 0.07, 0.02, x + s * w * 0.4, y + 0.01, z, C.pale, 0.003);
      };
      cloth(-1.35, 1.82, 1.1, 0.95, 0.28, '#e6e2da');
      cloth(-0.1, 1.78, 0.56, 0.62, 0.28, FROCK.red);
      cloth(0.62, 1.79, 0.5, 0.7, 0.28, FROCK.blue);
      cloth(1.5, 1.83, 0.8, 0.5, 0.28, '#e6e2da');
      cloth(-0.7, 1.79, 0.34, 0.5, -0.28, FROCK.ochre);
      cloth(0.9, 1.79, 1.2, 0.9, -0.28, '#d6dbe2');
      for (let i = 0; i < 3; i++)
        for (const d of [0, 0.13]) {
          const x = -0.15 + i * 0.36 + d;
          box(k, 'paint', 0.075, 0.24, 0.02, x, 1.65, -0.28, [FROCK.cream, FROCK.green, FROCK.red][i], 0.006);
          box(k, 'paint', 0.075, 0.07, 0.13, x, 1.52, -0.23, [FROCK.cream, FROCK.green, FROCK.red][i], 0.006);
        }
    },
    { near: 28, far: 58 }
  );
  F.define(
    'kennel',
    k => {
      box(k, 'board', 0.8, 0.56, 0.95, 0, 0.32, 0, C.oak);
      k.add(
        'board',
        lathe(
          [
            [0.2, 0],
            [0.2, 0.02],
            [0, 0.02]
          ],
          14
        ),
        { m: placeAt(0, 0.34, 0.47, { rx: PI / 2 }), color: '#1a120d' }
      );
      box(k, 'board', 0.4, 0.3, 0.02, 0, 0.2, 0.476, '#1a120d', 0.004);
      for (const s of [-1, 1]) {
        box(k, 'board', 0.62, 0.035, 1.15, s * 0.24, 0.78, 0, C.dark, 0.008, { rz: -s * 0.7 });
        k.add('snow', pad(0.6, 1.12, 0.12, 6), { m: placeAt(s * 0.25, 0.8, 0, { rz: -s * 0.7 }) });
      }
      turn(
        k,
        'paint',
        [
          [0.13, 0],
          [0.12, 0.07],
          [0.1, 0.07],
          [0.09, 0.03],
          [0, 0.03]
        ],
        0.62,
        0,
        0.6,
        FROCK.red,
        12
      );
    },
    { near: 26, far: 48, cell: 0.1 }
  );
  F.define(
    'birdhouse',
    k => {
      rod(k, 'board', [0, 0, 0], [0, 1.7, 0], 0.04, C.dark, { sides: 6 });
      box(k, 'board', 0.6, 0.03, 0.5, 0, 1.7, 0, C.oak);
      for (const x of [-0.24, 0.24])
        for (const z of [-0.18, 0.18]) rod(k, 'board', [x, 1.7, z], [x, 2, z], 0.014, C.pale, { sides: 5 });
      for (const s of [-1, 1]) {
        box(k, 'board', 0.46, 0.02, 0.66, s * 0.17, 2.1, 0, C.dark, 0.006, { rz: -s * 0.62 });
        k.add('snow', pad(0.46, 0.66, 0.12, 6), { m: placeAt(s * 0.18, 2.11, 0, { rz: -s * 0.62 }) });
      }
      const r = rng(2);
      for (let i = 0; i < 12; i++) bead(k, 'paint', r(-0.2, 0.2), 1.725, r(-0.16, 0.16), 0.014, '#c79a4a');
      for (const [x, z, a] of [
        [0.12, 0.06, 0.6],
        [-0.27, 0.2, 2.2]
      ])
        k.at(placeAt(x, x < 0 ? 1.72 : 1.72, z, { ry: a }), () => {
          ball(k, 'paint', 0, 0.05, 0, 0.045, '#6e5a48', [0.9, 0.95, 1.2], 8);
          ball(k, 'paint', 0, 0.045, 0.02, 0.04, '#b5452a', [0.85, 0.9, 1], 7);
          ball(k, 'paint', 0, 0.105, 0.03, 0.03, '#5b4838', [1, 1, 1], 7);
          box(k, 'paint', 0.03, 0.01, 0.08, 0, 0.055, -0.07, '#4a3a2e', 0.003, { rx: -0.3 });
        });
    },
    { near: 26, far: 48 }
  );
  F.define(
    'pump',
    k => {
      box(k, 'granite', 0.9, 0.16, 0.7, 0, 0.06, 0.12, undefined, 0.03);
      turn(
        k,
        'iron',
        [
          [0.14, 0.12],
          [0.1, 0.2],
          [0.085, 0.3],
          [0.085, 1.1],
          [0.11, 1.14],
          [0.11, 1.3],
          [0.05, 1.36],
          [0.06, 1.42],
          [0, 1.5]
        ],
        0,
        0,
        0,
        '#5c8a70',
        14
      );
      bend(
        k,
        'iron',
        [
          [0, 0.95, 0.06],
          [0, 0.98, 0.26],
          [0, 0.88, 0.32]
        ],
        0.035,
        '#5c8a70',
        10,
        7
      );
      bend(
        k,
        'iron',
        [
          [0, 1.24, -0.06],
          [0.02, 1.36, -0.2],
          [0.04, 1.2, -0.46],
          [0.05, 0.86, -0.56]
        ],
        0.018,
        '#5c8a70',
        12,
        6
      );
      k.add(
        'ice',
        lathe(
          [
            [0, 0],
            [0.018, 0.1],
            [0.032, 0.44],
            [0.036, 0.5]
          ],
          7
        ),
        { m: placeAt(0, 0.38, 0.32) }
      );
      k.add('ice', heap(0.24, 0.2, 0.12, 2, { rings: 4, n: 12 }), { m: placeAt(0, 0.14, 0.33) });
      k.add('snow', pad(0.24, 0.24, 0.12, 6), { m: placeAt(0, 1.32, 0) });
    },
    { near: 30, far: 58, cell: 0.07 }
  );
  F.define(
    'window-garland',
    k => {
      /* hung along a sill or a fence top: 1.3 m */
      pineRope(
        k,
        [
          [-0.65, 0, 0],
          [-0.3, -0.06, 0.03],
          [0, -0.08, 0.03],
          [0.3, -0.06, 0.03],
          [0.65, 0, 0]
        ],
        { size: 0.2, bulbs: 0.18, seed: 3 }
      );
    },
    { near: 24, far: 34, still: true }
  );
  F.define('door-wreath', k => pineWreath(k, 0.27), { near: 26, far: 44, still: true });
  F.define(
    'candle-arch',
    k => {
      /* seven lights in an arch, as in every window of the Ore Mountains */
      box(k, 'board', 0.56, 0.03, 0.07, 0, 0.015, 0, C.pale, 0.006);
      k.add('board', new THREE.TorusGeometry(0.25, 0.012, 4, 16, PI), { m: placeAt(0, 0.03, 0), color: C.pale });
      for (let i = 0; i < 7; i++) {
        const a = (PI * i) / 6,
          x = cos(a) * 0.25,
          y = 0.03 + sin(a) * 0.25;
        rod(k, 'paint', [x, y, 0], [x, y + 0.06, 0], 0.008, C.cream, { sides: 5 });
        k.add('flame', new THREE.OctahedronGeometry(0.012, 0), { m: placeAt(x, y + 0.078, 0, { s: [1, 1.9, 1] }) });
      }
    },
    { near: 22, far: 40, still: true }
  );
}
