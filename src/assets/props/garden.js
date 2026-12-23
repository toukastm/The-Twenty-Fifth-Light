import * as THREE from 'three';
import { Geo } from '../core/geometry.js';
import {
  COLOURS as C,
  PI,
  TAU,
  ball,
  bend,
  bow,
  box,
  cask,
  chamferBox,
  cos,
  crate,
  heap,
  lantern,
  lathe,
  lerp,
  pad,
  pineRope,
  placeAt,
  ridge,
  rng,
  rod,
  sin,
  snow,
  spray,
  turn
} from './shapes.js';
import { putFace } from './signs.js';

/* ---------- Gardens, yards and the ground between the houses ---------- */

/** clipped yew: a dark heart, sprays over it, snow along the top. Runs along x */
function hedge(k, L, h, w, seed) {
  const r = rng(seed);
  const n = 6,
    seg = Math.max(2, Math.round(L / 0.35)),
    core = new Geo(),
    P = (i, j) => {
      const a = PI * (j / n),
        x = (i / seg - 0.5) * L,
        bulge = 0.9 + 0.12 * sin(x * 5 + seed) + 0.06 * sin(x * 11 + j);
      return [x, Math.max(0, h * 0.95 * sin(a) ** 0.5 * bulge), -cos(a) * w * 0.46 * bulge];
    };
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < n; j++) {
      const o = [0, sin((PI * (j + 0.5)) / n), -cos((PI * (j + 0.5)) / n)];
      core.quadFlat(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), o);
    }
  for (const s of [0, seg])
    for (let j = 1; j < n - 1; j++) core.flat(P(s, 0), P(s, j), P(s, j + 1), [s ? 1 : -1, 0, 0]);
  k.add('greens', core, { color: '#12261b' });
  const m = Math.round(L * 34);
  for (let i = 0; i < m; i++) {
    const s = i & 1 ? 1 : -1,
      x = (((i * 0.618034) % 1) - 0.5) * L,
      t = ((i * 0.754877) % 1) ** 0.8,
      y = h * lerp(0.06, 0.92, t),
      z = s * w * 0.42 * (t > 0.8 ? 0.8 : 1);
    spray(k, [x, y, z], [r(-0.6, 0.6), r(0.2, 0.9), s], r(0.2, 0.3), [0, 0.45, s], lerp(0.62, 1.05, t), r(-0.5, 0.5));
  }
  k.add('snow', ridge(L * 1.02, w * 0.98, h * 0.3, seed), { m: placeAt(0, h * 0.86, 0) });
}
/** flat picket with a pointed head */
const picket = h => {
  const g = new Geo(),
    a = 0.036,
    d = 0.011,
    top = h,
    sh = h - 0.07;
  for (const s of [-1, 1]) {
    g.quadFlat([-a, 0, s * d], [a, 0, s * d], [a, sh, s * d], [-a, sh, s * d], [0, 0, s]);
    g.flat([-a, sh, s * d], [a, sh, s * d], [0, top, s * d], [0, 0, s]);
    g.quadFlat([s * a, 0, -d], [s * a, 0, d], [s * a, sh, d], [s * a, sh, -d], [s, 0, 0]);
    g.quadFlat([s * a, sh, -d], [s * a, sh, d], [0, top, d], [0, top, -d], [s, 1, 0]);
  }
  return g;
};
function pickets(k, L, h, color, gap = 0.13) {
  const n = Math.round(L / gap);
  for (const y of [0.24, h - 0.22]) box(k, 'paint', L, 0.05, 0.03, 0, y, -0.026, color, 0.006);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (L / n) - L / 2;
    k.add('paint', picket(h), { m: placeAt(x, 0.04, 0, { rz: 0.012 * sin(i * 7) }), color });
    if (i % 2 === 0) snow(k, 0.07, 0.05, 0.05, x, h - 0.005, 0, { n: 4 });
  }
  k.add('snow', ridge(L, 0.06, 0.045, 3), { m: placeAt(0, h - 0.195, -0.03) });
  k.add('snow', ridge(L, 0.34, 0.16, 7), { m: placeAt(0, 0, 0.02) });
}
/** dry-stone wall: rough courses of rubble under a snow coping. Along x */
function wall(k, L, h, w, seed) {
  const r = rng(seed);
  let y = 0;
  while (y < h - 0.02) {
    const c = Math.min(r(0.13, 0.2), h - y + 0.02);
    let x = -L / 2;
    while (x < L / 2 - 0.02) {
      const q = Math.min(r(0.22, 0.5), L / 2 - x);
      k.add('rubble', chamferBox(q - 0.014, c - 0.012, w * r(0.92, 1.06), 0.03), {
        m: placeAt(x + q / 2, y + c / 2, r(-0.012, 0.012), { ry: r(-0.03, 0.03) }),
        color: r.pick(['#d8d4cc', '#c2beb8', '#b0a89c', '#cfc6b6']),
        du: r(2),
        dv: r(2)
      });
      x += q;
    }
    y += c;
  }
  k.add('snow', ridge(L * 1.01, w * 1.16, 0.2, seed), { m: placeAt(0, h, 0) });
}
/** boarded shed or cabin with a snow roof. w × d footprint, eaves h, ridge along x */
function shed(k, w, d, h, o = {}) {
  const col = o.color || C.oak,
    r = rng(o.seed || 3),
    rise = o.rise || d * 0.36,
    n = Math.round(w / 0.2),
    m = Math.round(d / 0.2);
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1])
      box(
        k,
        'board',
        w / n - 0.008,
        h,
        0.03,
        -w / 2 + ((i + 0.5) * w) / n,
        h / 2,
        (s * d) / 2,
        r.pick([col, C.dark, C.oak]),
        0.004
      );
  for (let i = 0; i < m; i++) {
    const z = -d / 2 + ((i + 0.5) * d) / m,
      t = h + rise * (1 - Math.abs(z) / (d / 2));
    for (const s of [-1, 1])
      box(k, 'board', 0.03, t, d / m - 0.008, (s * w) / 2, t / 2, z, r.pick([col, C.dark, C.oak]), 0.004);
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) box(k, 'board', 0.1, h + 0.04, 0.1, (x * w) / 2, h / 2, (z * d) / 2, C.dark, 0.01);
  const a = Math.atan2(rise, d / 2),
    L = Math.hypot(rise, d / 2) + 0.26;
  for (const s of [-1, 1])
    k.at(placeAt(0, h + rise + 0.04, 0, { rx: s * a }), () => {
      for (let i = 0; i < 4; i++)
        box(
          k,
          'board',
          w + 0.4,
          0.03,
          L / 4 + 0.05,
          0,
          -i * 0.004,
          s * (L / 4) * (i + 0.5),
          i & 1 ? C.dark : C.oak,
          0.006
        );
      k.add('snow', pad(w + 0.42, L + 0.06, 0.27, 9), { m: placeAt(0, 0.015, (s * L) / 2) });
    });
  k.add('snow', ridge(w + 0.36, 0.5, 0.24, 4), { m: placeAt(0, h + rise - 0.02, 0) });
}
function door(k, x, z, w, h, color, ry = 0) {
  k.at(placeAt(x, 0, z, { ry }), () => {
    for (let i = 0; i < 4; i++)
      box(k, 'paint', w / 4 - 0.006, h, 0.03, -w / 2 + ((i + 0.5) * w) / 4, h / 2 + 0.03, 0.02, color, 0.004);
    for (const y of [0.3, h - 0.25]) box(k, 'paint', w, 0.1, 0.02, 0, y, 0.045, color, 0.004);
    box(k, 'paint', 0.09, Math.hypot(w, h - 0.6) * 0.94, 0.018, 0, h / 2, 0.046, color, 0.004, {
      rz: Math.atan2(w * 0.8, h - 0.6)
    });
    for (const y of [0.3, h - 0.25]) box(k, 'iron', w * 0.62, 0.035, 0.012, -w * 0.18, y, 0.062, undefined, 0.003);
    k.add('iron', new THREE.TorusGeometry(0.035, 0.008, 4, 10), { m: placeAt(w * 0.36, h * 0.5, 0.06) });
  });
}
function paneWindow(k, x, y, z, w, h, ry = 0, color = C.cream) {
  k.at(placeAt(x, y, z, { ry }), () => {
    k.add('lamp', chamferBox(w, h, 0.012, 0.002), { color: '#ffffff' });
    for (const s of [-1, 1]) {
      box(k, 'paint', 0.05, h + 0.1, 0.05, (s * w) / 2, 0, 0.01, color, 0.006);
      box(k, 'paint', w + 0.1, 0.05, 0.05, 0, (s * h) / 2, 0.01, color, 0.006);
    }
    box(k, 'paint', 0.03, h, 0.03, 0, 0, 0.012, color, 0.004);
    box(k, 'paint', w, 0.03, 0.03, 0, 0, 0.012, color, 0.004);
    snow(k, w + 0.12, 0.1, 0.06, 0, -h / 2 + 0.02, 0.05, { n: 5 });
  });
}
const kale = (k, x, z, s, seed) => {
  const r = rng(seed);
  rod(k, 'greens', [x, 0, z], [x + r(-0.03, 0.03), 0.34 * s, z], 0.016, '#5d6b4a', { sides: 5 });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      y = 0.12 + i * 0.045;
    k.add('greens', new THREE.SphereGeometry(0.1 * s, 5, 3), {
      m: placeAt(x + cos(a) * 0.09 * s, y * s + 0.05, z + sin(a) * 0.09 * s, { ry: -a, rz: 0.7, s: [1.1, 0.24, 0.72] }),
      color: i & 1 ? '#3f5a45' : '#4f6a50'
    });
  }
  snow(k, 0.2 * s, 0.2 * s, 0.09, x, 0.4 * s, z, { n: 4 });
};

export function defineGarden(F) {
  /* ---- edges ---- */
  for (const v of [1, 2, 3])
    F.define('hedge-' + v, k => hedge(k, 1.8, [0.74, 0.8, 0.7][v - 1], 0.78, v * 5), {
      near: 21,
      far: 105,
      cell: 0.3,
      drop: ['foliage']
    });
  F.define('hedge-tall', k => hedge(k, 2.2, 1.32, 0.95, 23), { near: 21, far: 110, cell: 0.34, drop: ['foliage'] });
  F.define(
    'hedge-post',
    k => {
      /* stone pier at the end of a park hedge, with a lantern in the snow */
      box(k, 'granite', 0.62, 0.14, 0.62, 0, 0.07, 0, undefined, 0.03);
      box(k, 'granite', 0.5, 0.98, 0.5, 0, 0.6, 0, undefined, 0.03);
      box(k, 'granite', 0.66, 0.11, 0.66, 0, 1.13, 0, undefined, 0.03);
      snow(k, 0.62, 0.62, 0.12, 0, 1.18, 0, { n: 6 });
      k.at(placeAt(0, 1.22, 0), () => lantern(k, 0.44));
    },
    { near: 32, far: 85, cell: 0.12 }
  );
  for (const [n, c] of [
    ['white', '#e9e4d8'],
    ['green', '#3f6653'],
    ['blue', '#4c6d8f'],
    ['red', '#8f2b2c']
  ]) {
    F.define('picket-' + n, k => pickets(k, 1.6, 0.86, c), { near: 20, far: 72, cell: 0.2 });
    F.define(
      'picket-gate-' + n,
      k => {
        for (const x of [0, 1.1]) {
          box(k, 'paint', 0.11, 1.16, 0.11, x - 0.55, 0.58, -0.02, c);
          snow(k, 0.15, 0.15, 0.1, x - 0.55, 1.15, -0.02, { n: 5 });
        }
        k.at(placeAt(-0.5, 0, 0, { ry: 1.15 }), () =>
          k.at(placeAt(0.48, 0, 0), () => {
            pickets(k, 0.92, 0.84, c);
          })
        );
      },
      { near: 20, far: 60, cell: 0.2 }
    );
  }
  F.define(
    'fence-post',
    k => {
      box(k, 'board', 0.11, 1.08, 0.11, 0, 0.54, 0, C.dark);
      snow(k, 0.15, 0.15, 0.09, 0, 1.07, 0, { n: 5 });
    },
    { near: 24, far: 70, cell: 0.1 }
  );
  for (const v of [1, 2])
    F.define('drywall-' + v, k => wall(k, 2, 0.72, 0.42, v * 9), { near: 24, far: 100, cell: 0.24 });
  F.define(
    'wall-end',
    k => {
      box(k, 'granite', 0.56, 0.96, 0.56, 0, 0.48, 0, undefined, 0.035);
      box(k, 'granite', 0.7, 0.1, 0.7, 0, 1.0, 0, undefined, 0.03);
      snow(k, 0.66, 0.66, 0.2, 0, 1.04, 0, { n: 6 });
    },
    { near: 26, far: 90, cell: 0.14 }
  );
  F.define(
    'rail-fence',
    k => {
      /* the town's bounds: a split-rail fence, 2.5 m a bay, post at the origin, running to +x */
      const r = rng(12);
      box(k, 'board', 0.15, 1.24, 0.13, 0, 0.56, 0, C.oak, 0.02, { rz: 0.03 });
      snow(k, 0.2, 0.18, 0.13, 0.02, 1.16, 0, { n: 5 });
      for (const [y, t] of [
        [0.36, -0.02],
        [0.68, 0.03],
        [0.98, -0.01]
      ]) {
        rod(k, 'board', [-0.12, y, 0.02], [2.62, y + t, -0.02], 0.055, r.pick([C.oak, C.dark]), {
          sides: 6,
          r2: 0.045
        });
        k.add('snow', ridge(2.5, 0.09, 0.07, y * 9), { m: placeAt(1.25, y + 0.035 + t / 2, 0, { rz: t / 2.6 }) });
      }
      k.add('snow', ridge(2.6, 0.6, 0.22, 5), { m: placeAt(1.25, -0.02, 0) });
    },
    { near: 26, far: 120, cell: 0.2, still: true }
  );
  F.define(
    'snow-fence',
    k => {
      /* woven hazel hurdle that keeps the drift off the lane */
      const r = rng(6);
      for (let i = 0; i < 5; i++)
        rod(k, 'board', [-0.9 + i * 0.45, 0, 0], [-0.9 + i * 0.45, 0.98, 0], 0.022, C.dark, { sides: 5 });
      for (let j = 0; j < 11; j++) {
        const y = 0.12 + j * 0.076,
          s = j & 1 ? 1 : -1;
        bend(
          k,
          'board',
          [
            [-1, y, 0],
            ...[0, 1, 2, 3, 4].map(i => [-0.9 + i * 0.45, y + r(-0.01, 0.01), (i & 1 ? s : -s) * 0.036]),
            [1, y, 0]
          ],
          0.022,
          r.pick([C.oak, C.dark, '#a98a66']),
          10,
          4
        );
      }
      k.add('snow', ridge(2, 0.12, 0.09, 3), { m: placeAt(0, 0.94, 0) });
      k.add('snow', ridge(2.2, 1.1, 0.42, 8), { m: placeAt(0, -0.02, -0.4) });
    },
    { near: 24, far: 70, cell: 0.16 }
  );
  /* ---- growing things ---- */
  for (const [v, R, h] of [
    [1, 0.5, 0.62],
    [2, 0.66, 0.9]
  ])
    F.define(
      'shrub-' + v,
      k => {
        const r = rng(v * 17);
        ball(k, 'greens', 0, h * 0.42, 0, R * 0.7, '#12261b', [1, (h / R) * 0.62, 1], 9);
        for (let i = 0; i < 54; i++) {
          const t = (i + 0.5) / 54,
            a = i * 2.39996,
            y = 1 - 1.15 * t,
            q = Math.sqrt(Math.max(0, 1 - y * y));
          spray(
            k,
            [cos(a) * q * R * 0.55, h * 0.42 + y * h * 0.4, sin(a) * q * R * 0.55],
            [cos(a) * q, y * 0.8 + 0.35, sin(a) * q],
            R * 0.55 * r(0.8, 1.15),
            [cos(a) * q, y + 0.4, sin(a) * q],
            r(0.7, 1.05),
            r(-0.4, 0.4)
          );
        }
        k.add('snow', heap(R * 0.82, R * 0.8, h * 0.34, v + 3, { rings: 4, n: 12 }), { m: placeAt(0, h * 0.74, 0) });
      },
      { near: 22, far: 60, cell: 0.24, drop: ['foliage'] }
    );
  F.define(
    'planter',
    k => {
      box(k, 'board', 0.92, 0.32, 0.3, 0, 0.16, 0, C.oak, 0.015);
      for (const x of [-0.4, 0.4]) box(k, 'board', 0.05, 0.36, 0.32, x, 0.18, 0, C.dark, 0.008);
      const r = rng(4);
      for (let i = 0; i < 20; i++) {
        const x = r(-0.38, 0.38),
          s = i & 1 ? 1 : -1;
        spray(k, [x, 0.3, 0], [r(-0.6, 0.6), r(0.3, 1.2), s * r(0.2, 0.8)], r(0.18, 0.28), [0, 0.6, s], r(0.75, 1.1));
      }
      for (let i = 0; i < 11; i++)
        ball(k, 'paint', r(-0.36, 0.36), 0.42 + r(-0.03, 0.05), r(-0.08, 0.12), 0.028, C.red, [1, 1, 1], 6);
      snow(k, 0.5, 0.22, 0.08, -0.12, 0.34, -0.02);
    },
    { near: 24, far: 40 }
  );
  F.define(
    'raised-bed',
    k => {
      for (const s of [-1, 1]) {
        box(k, 'board', 2.2, 0.24, 0.045, 0, 0.12, s * 0.55, C.oak);
        box(k, 'board', 0.045, 0.24, 1.1, s * 1.1, 0.12, 0, C.dark);
      }
      k.add('snow', pad(2.14, 1.06, 0.17, 9), { m: placeAt(0, 0.17, 0) });
      k.at(placeAt(0, 0.24, 0), () => {
        for (let i = 0; i < 5; i++) kale(k, -0.86 + i * 0.42, i & 1 ? 0.18 : -0.16, 0.8 + (i % 3) * 0.16, i + 4);
      });
      rod(k, 'board', [0.98, 0.1, 0.4], [0.98, 0.56, 0.4], 0.014, C.pale, { sides: 4 });
      box(k, 'paint', 0.17, 0.11, 0.012, 0.98, 0.54, 0.41, C.cream, 0.004);
    },
    { near: 22, far: 56, cell: 0.16 }
  );
  F.define(
    'bean-poles',
    k => {
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        rod(k, 'board', [cos(a) * 0.52, 0, sin(a) * 0.52], [-cos(a) * 0.12, 2.05, -sin(a) * 0.12], 0.014, C.oak, {
          sides: 5
        });
      }
      k.add('paint', new THREE.TorusGeometry(0.07, 0.014, 4, 10), {
        m: placeAt(0, 1.68, 0, { rx: PI / 2 }),
        color: C.red
      });
      const p = [];
      for (let i = 0; i < 16; i++)
        p.push([cos(i * 1.05) * (0.44 - i * 0.022), 0.2 + i * 0.09, sin(i * 1.05) * (0.44 - i * 0.022)]);
      bend(k, 'greens', p, 0.008, '#7a6a4e', 40, 3);
      k.add('snow', heap(0.75, 0.7, 0.18, 6, { rings: 4, n: 12 }));
    },
    { near: 24, far: 46, cell: 0 }
  );
  F.define(
    'cold-frame',
    k => {
      box(k, 'board', 1.4, 0.26, 0.86, 0, 0.13, 0, C.dark, 0.012);
      k.at(placeAt(0, 0.33, 0, { rx: 0.17 }), () => {
        box(k, 'paint', 1.44, 0.04, 0.92, 0, 0, 0, '#8fa3a8', 0.008);
        for (const x of [-0.47, 0, 0.47]) box(k, 'paint', 0.03, 0.03, 0.9, x, 0.025, 0, C.cream, 0.004);
        snow(k, 1.4, 0.62, 0.12, 0, 0.02, -0.12, { n: 7 });
      });
    },
    { near: 22, far: 40, cell: 0.12 }
  );
  F.define(
    'compost',
    k => {
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) {
          box(k, 'board', 1.1, 0.09, 0.03, 0, 0.14 + i * 0.19, s * 0.5, i & 1 ? C.oak : C.dark);
          box(k, 'board', 0.03, 0.09, 1.1, s * 0.5, 0.23 + i * 0.19, 0, i & 1 ? C.dark : C.oak);
        }
      for (const x of [-1, 1])
        for (const z of [-1, 1]) box(k, 'board', 0.06, 0.95, 0.06, x * 0.5, 0.47, z * 0.5, C.dark);
      k.add('snow', heap(0.62, 0.62, 0.42, 4, { rings: 5, n: 14 }), { m: placeAt(0, 0.62, 0) });
    },
    { near: 22, far: 44, cell: 0.14 }
  );
  F.define(
    'scarecrow',
    k => {
      /* somebody lent him a proper scarf for the winter */
      rod(k, 'board', [0, 0, 0], [0, 1.62, 0], 0.026, C.dark, { sides: 6 });
      rod(k, 'board', [-0.62, 1.22, 0], [0.62, 1.26, 0], 0.02, C.dark, { sides: 6 });
      turn(
        k,
        'paint',
        [
          [0.27, 0.62],
          [0.24, 0.9],
          [0.19, 1.2],
          [0.16, 1.3],
          [0.06, 1.36]
        ],
        0,
        0,
        0,
        '#46536b',
        10,
        { s: [1, 1, 0.66] }
      );
      for (const s of [-1, 1]) {
        rod(k, 'paint', [s * 0.12, 1.25, 0], [s * 0.52, 1.24, 0], 0.062, '#46536b', { sides: 7, r2: 0.05 });
        for (let i = 0; i < 5; i++)
          rod(k, 'paint', [s * 0.5, 1.24, 0], [s * 0.66, 1.2 + i * 0.02, (i - 2) * 0.03], 0.008, '#d9b06a', {
            sides: 3
          });
      }
      ball(k, 'paint', 0, 1.52, 0, 0.15, '#d3b98d', [1, 1.05, 0.95], 10);
      for (const s of [-1, 1]) ball(k, 'paint', s * 0.05, 1.55, 0.135, 0.016, C.black, [1, 1, 1], 5);
      bend(
        k,
        'paint',
        [
          [-0.06, 1.47, 0.132],
          [0, 1.45, 0.145],
          [0.06, 1.475, 0.132]
        ],
        0.007,
        C.black,
        6,
        3
      );
      k.add('paint', new THREE.TorusGeometry(0.11, 0.045, 6, 14), {
        m: placeAt(0, 1.37, 0, { rx: PI / 2 }),
        color: C.red
      });
      box(k, 'paint', 0.1, 0.42, 0.03, 0.09, 1.16, 0.15, C.red, 0.01, { rz: 0.12 });
      turn(
        k,
        'paint',
        [
          [0.27, 0],
          [0.26, 0.02],
          [0.14, 0.03],
          [0.12, 0.19],
          [0, 0.2]
        ],
        0,
        1.62,
        0,
        '#4b3a2e',
        12
      );
      snow(k, 0.34, 0.34, 0.12, 0, 1.8, 0, { n: 5 });
      snow(k, 0.7, 0.1, 0.05, 0, 1.29, 0, { n: 5 });
    },
    { near: 26, far: 56, cell: 0.1 }
  );
  F.define(
    'beehives',
    k => {
      for (let i = 0; i < 3; i++)
        k.at(placeAt(i * 0.72, 0, (i % 2) * 0.1, { ry: (i - 1) * 0.1 }), () => {
          for (const x of [-0.18, 0.18]) box(k, 'board', 0.05, 0.26, 0.4, x, 0.13, 0, C.dark);
          box(k, 'paint', 0.46, 0.3, 0.46, 0, 0.42, 0, ['#d8cba4', '#7f9cad', '#c9a24c'][i], 0.012);
          box(k, 'paint', 0.44, 0.24, 0.44, 0, 0.7, 0, ['#7f9cad', '#d8cba4', '#8fae93'][i], 0.012);
          box(k, 'paint', 0.24, 0.03, 0.01, 0, 0.3, 0.235, C.black, 0.003);
          box(k, 'board', 0.54, 0.05, 0.54, 0, 0.85, 0, C.dark);
          snow(k, 0.56, 0.56, 0.24, 0, 0.87, 0, { n: 6 });
        });
    },
    { near: 24, far: 50, cell: 0.12 }
  );
  F.define(
    'hayrick',
    k => {
      k.add(
        'paint',
        lathe(
          [
            [0.95, 0],
            [1.12, 0.5],
            [1.02, 1.1],
            [0.72, 1.7],
            [0.3, 2.15],
            [0, 2.3]
          ],
          14
        ),
        { color: '#b9924f' }
      );
      const r = rng(9);
      for (let i = 0; i < 60; i++) {
        const a = r(TAU),
          y = r(0.05, 1.5),
          q = lerp(1.12, 0.78, Math.max(0, y - 0.5) / 1.1);
        rod(
          k,
          'paint',
          [cos(a) * q * 0.94, y, sin(a) * q * 0.94],
          [cos(a) * (q + 0.07), y - 0.22, sin(a) * (q + 0.07)],
          0.011,
          r.pick(['#caa35c', '#a5813f', '#d9b670']),
          { sides: 3, open: true }
        );
      }
      rod(k, 'board', [0, 0, 0], [0.03, 2.75, 0], 0.035, C.dark, { sides: 6 });
      k.add('snow', heap(0.98, 0.94, 0.8, 5, { rings: 7, n: 16 }), { m: placeAt(0, 1.5, 0) });
      rod(k, 'board', [1.02, 0, 0.5], [0.72, 1.5, 0.3], 0.016, C.pale, { sides: 5 });
      for (const d of [-0.07, 0, 0.07])
        rod(k, 'iron', [0.72, 1.48, 0.3 + d], [0.66, 1.78, 0.27 + d * 1.2], 0.007, undefined, { sides: 4 });
    },
    { near: 24, far: 80, cell: 0.2 }
  );
  /* ---- small buildings ---- */
  F.define(
    'shed-a',
    k => {
      shed(k, 2.8, 2.1, 1.75, { seed: 4 });
      door(k, -0.55, 1.06, 0.86, 1.62, '#7a2f2b');
      paneWindow(k, 0.72, 1.12, 1.08, 0.56, 0.5);
      rod(k, 'board', [1.5, 0, 0.6], [1.46, 1.5, 0.5], 0.015, C.pale, { sides: 5 });
      for (let i = -3; i < 4; i++) rod(k, 'iron', [1.45, 1.46, 0.5 + i * 0.035], [1.49, 1.4, 0.5 + i * 0.05], 0.005);
    },
    { near: 27, far: 120, cell: 0.2, drop: ['foliage'] }
  );
  F.define(
    'shed-b',
    k => {
      shed(k, 2.1, 1.7, 1.9, { seed: 9, color: C.grey, rise: 0.75 });
      door(k, 0, 0.86, 0.82, 1.7, '#3c5b4b');
      k.at(placeAt(0, 2.12, 0.87), () =>
        k.add(
          'paint',
          lathe(
            [
              [0.1, 0],
              [0.1, 0.02],
              [0, 0.02]
            ],
            12
          ),
          { m: placeAt(0, 0, 0, { rx: PI / 2 }), color: '#120c0a' }
        )
      );
    },
    { near: 25, far: 110, cell: 0.2 }
  );
  F.define(
    'henhouse',
    k => {
      for (const x of [-0.6, 0.6]) for (const z of [-0.4, 0.4]) box(k, 'board', 0.08, 0.5, 0.08, x, 0.25, z, C.dark);
      k.at(placeAt(0, 0.45, 0), () => shed(k, 1.5, 1.05, 0.72, { seed: 6, color: '#a8452f' }));
      box(k, 'paint', 0.26, 0.3, 0.02, -0.3, 0.72, 0.55, '#150e0b', 0.004);
      k.at(placeAt(-0.3, 0.28, 0.86, { rx: 0.72 }), () => {
        box(k, 'board', 0.26, 0.02, 0.86, 0, 0, 0, C.oak);
        for (let i = 0; i < 5; i++) box(k, 'board', 0.24, 0.02, 0.02, 0, 0.02, -0.32 + i * 0.16, C.dark, 0.003);
      });
      for (const [x, z, a, c] of [
        [0.5, 1.0, 0.6, '#e8dcc8'],
        [0.05, 1.25, 2.4, '#8c4a2a']
      ])
        k.at(placeAt(x, 0, z, { ry: a }), () => {
          ball(k, 'paint', 0, 0.17, 0, 0.11, c, [0.8, 0.85, 1.2], 8);
          rod(k, 'paint', [0, 0.2, 0.08], [0, 0.31, 0.13], 0.05, c, { r2: 0.032 });
          ball(k, 'paint', 0, 0.33, 0.14, 0.036, c, [1, 1, 1], 7);
          box(k, 'paint', 0.012, 0.045, 0.06, 0, 0.37, 0.14, C.red, 0.004);
          k.add('paint', new THREE.ConeGeometry(0.012, 0.035, 5), {
            m: placeAt(0, 0.33, 0.19, { rx: PI / 2 }),
            color: '#d99a3a'
          });
          k.add('paint', new THREE.ConeGeometry(0.06, 0.16, 6), { m: placeAt(0, 0.23, -0.13, { rx: -0.9 }), color: c });
          for (const s of [-0.03, 0.03]) rod(k, 'paint', [s, 0, 0.01], [s, 0.09, 0], 0.007, '#d99a3a', { sides: 4 });
        });
    },
    { near: 24, far: 70, cell: 0.16 }
  );
  /* ---- places to meet ---- */
  F.define(
    'well',
    k => {
      const r = rng(14);
      for (let c = 0; c < 4; c++)
        for (let i = 0; i < 12; i++) {
          const a = ((i + (c & 1) * 0.5) * TAU) / 12;
          k.add('rubble', chamferBox(0.42, 0.2, 0.22, 0.03), {
            m: placeAt(sin(a) * 0.76, 0.1 + c * 0.2, cos(a) * 0.76, { ry: a }),
            color: r.pick(['#d8d4cc', '#c2beb8', '#b0a89c']),
            du: r(2),
            dv: r(2)
          });
        }
      k.add('iron', new THREE.CircleGeometry(0.68, 16), { m: placeAt(0, 0.62, 0, { rx: -PI / 2 }), color: '#0a0a0c' });
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        k.at(placeAt(sin(a) * 0.78, 0.8, cos(a) * 0.78, { ry: a }), () => snow(k, 0.66, 0.34, 0.13, 0, 0, 0, { n: 5 }));
      }
      for (const s of [-1, 1]) {
        box(k, 'board', 0.13, 2.1, 0.13, s * 0.92, 1.05, 0, C.dark);
        box(k, 'board', 0.08, 0.6, 0.08, s * 0.68, 1.85, 0, C.dark, 0.01, { rz: s * 0.85 });
      }
      rod(k, 'board', [-1, 1.3, 0], [1.1, 1.3, 0], 0.075, C.oak, { sides: 8 });
      for (let i = 0; i < 7; i++)
        k.add('paint', new THREE.TorusGeometry(0.085, 0.013, 4, 10), {
          m: placeAt(-0.12 + i * 0.035, 1.3, 0, { ry: PI / 2 }),
          color: '#b8a07a'
        });
      bend(
        k,
        'iron',
        [
          [1.1, 1.3, 0],
          [1.2, 1.3, 0],
          [1.22, 1.14, 0.08],
          [1.22, 1.06, 0.12],
          [1.34, 1.06, 0.12]
        ],
        0.016,
        undefined,
        10,
        5
      );
      rod(k, 'paint', [0.0, 1.25, 0.06], [0.0, 1.02, 0.05], 0.009, '#b8a07a', { sides: 4 });
      k.at(placeAt(0, 0.76, 0.05), () => {
        turn(
          k,
          'board',
          [
            [0.11, 0],
            [0.14, 0.24],
            [0.125, 0.24],
            [0.1, 0.06],
            [0, 0.06]
          ],
          0,
          0,
          0,
          C.oak,
          12
        );
        for (const y of [0.05, 0.19])
          k.add('iron', new THREE.TorusGeometry(0.115 + y * 0.12, 0.007, 4, 12), {
            m: placeAt(0, y, 0, { rx: PI / 2 })
          });
        bend(
          k,
          'iron',
          [
            [-0.135, 0.22, 0],
            [0, 0.3, 0],
            [0.135, 0.22, 0]
          ],
          0.006
        );
      });
      for (const s of [-1, 1])
        k.at(placeAt(0, 2.5, 0, { rx: s * 0.72 }), () => {
          for (let i = 0; i < 3; i++)
            box(k, 'board', 2.4, 0.035, 0.36, 0, 0, s * (0.18 + i * 0.32), i & 1 ? C.dark : C.oak);
          k.add('snow', pad(2.4, 1.04, 0.22, 8), { m: placeAt(0, 0.02, s * 0.5) });
        });
      k.add('snow', ridge(2.3, 0.4, 0.2, 2), { m: placeAt(0, 2.44, 0) });
      k.at(placeAt(0.72, 1.62, 0.1), () => lantern(k, 0.3, { snow: false }));
      pineRope(
        k,
        [
          [-1.15, 1.98, 0.76],
          [0, 1.86, 0.8],
          [1.15, 1.98, 0.76]
        ],
        { size: 0.2, bulbs: 0.2, seed: 6 }
      );
    },
    { near: 32, far: 95, cell: 0.13, drop: ['foliage'] }
  );
  F.define(
    'fountain',
    k => {
      /* an octagon basin and a column; the four spouts froze in the act */
      const R = 1.85;
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) * TAU) / 8;
        k.at(placeAt(sin(a) * R, 0, cos(a) * R, { ry: a }), () => {
          box(k, 'granite', 1.56, 0.12, 0.62, 0, 0.06, 0.06, undefined, 0.02);
          box(k, 'granite', 1.5, 0.5, 0.2, 0, 0.36, 0, undefined, 0.02);
          box(k, 'granite', 1.62, 0.11, 0.34, 0, 0.66, 0, undefined, 0.03);
          box(k, 'granite', 0.7, 0.26, 0.05, 0, 0.36, 0.1, '#cfc6b6', 0.015);
          snow(k, 1.5, 0.32, 0.16, 0, 0.7, 0, { n: 6 });
        });
      }
      k.add('ice', new THREE.CircleGeometry(R * 1.02, 8), {
        m: placeAt(0, 0.52, 0, { rx: -PI / 2, ry: 0 }),
        color: '#cfe4f4'
      });
      k.add('iron', new THREE.CircleGeometry(R * 1.02, 8), {
        m: placeAt(0, 0.4, 0, { rx: -PI / 2 }),
        color: '#22303c'
      });
      k.add('snow', heap(1.3, 1.2, 0.1, 8, { rings: 5, n: 14 }), { m: placeAt(0.2, 0.53, 0.1) });
      turn(
        k,
        'granite',
        [
          [0.5, 0.35],
          [0.52, 0.7],
          [0.34, 0.82],
          [0.26, 0.95],
          [0.24, 1.7],
          [0.33, 1.8],
          [0.36, 1.9],
          [0.2, 1.98]
        ],
        0,
        0,
        0,
        undefined,
        8
      );
      turn(
        k,
        'granite',
        [
          [0.16, 1.98],
          [0.3, 2.06],
          [0.66, 2.24],
          [0.72, 2.32],
          [0.66, 2.33],
          [0.2, 2.2],
          [0, 2.2]
        ],
        0,
        0,
        0,
        undefined,
        16
      );
      k.add('snow', heap(0.66, 0.66, 0.2, 5, { rings: 4, n: 12 }), { m: placeAt(0, 2.28, 0) });
      turn(
        k,
        'granite',
        [
          [0.13, 2.25],
          [0.1, 2.5],
          [0.15, 2.62],
          [0.16, 2.74],
          [0.1, 2.84],
          [0.05, 2.9],
          [0, 3.0]
        ],
        0,
        0,
        0,
        undefined,
        12
      );
      snow(k, 0.26, 0.26, 0.12, 0, 2.84, 0, { n: 5 });
      for (let i = 0; i < 4; i++)
        k.at(placeAt(0, 0, 0, { ry: (i * TAU) / 4 + PI / 8 }), () => {
          ball(k, 'brass', 0, 1.42, 0.27, 0.09, undefined, [1, 1, 0.8], 8);
          bend(
            k,
            'brass',
            [
              [0, 1.4, 0.3],
              [0, 1.41, 0.42]
            ],
            0.026,
            undefined,
            3,
            7
          );
          for (const [q, w] of [
            [0, 0.05],
            [0.03, 0.034],
            [-0.035, 0.03]
          ])
            bend(
              k,
              'ice',
              [
                [q, 1.41, 0.43],
                [q * 1.5, 1.36, 0.6],
                [q * 2, 1.08, 0.78],
                [q * 2.6, 0.54, 0.88]
              ],
              w,
              '#dcefff',
              12,
              6
            );
        });
      for (let i = 0; i < 18; i++) {
        const a = (i * TAU) / 18;
        k.add('ice', new THREE.ConeGeometry(0.03, 0.2 + (0.2 * ((i * 7) % 5)) / 5, 5), {
          m: placeAt(sin(a) * 0.68, 2.14, cos(a) * 0.68, { rx: PI }),
          color: '#dcefff'
        });
      }
      const ring = [];
      for (let i = 0; i < 12; i++) ring.push([sin((i * TAU) / 12) * 0.4, 1.86, cos((i * TAU) / 12) * 0.4]);
      pineRope(k, ring, { size: 0.24, bulbs: 0.2, closed: true, seed: 2 });
    },
    { near: 36, far: 110, cell: 0.12, drop: ['foliage'] }
  );
  F.define(
    'notice-board',
    k => {
      for (const s of [-1, 1]) {
        box(k, 'board', 0.12, 2.1, 0.12, s * 1.06, 1.05, 0, C.dark);
        box(k, 'board', 0.08, 0.5, 0.08, s * 1.06, 0.2, 0.18, C.dark, 0.01, { rx: -0.7 });
      }
      box(k, 'board', 2.02, 1.3, 0.06, 0, 1.28, -0.02, C.oak);
      putFace(k, 'notices', 1.9, 1.14, placeAt(0, 1.28, 0.014));
      for (const s of [-1, 1]) {
        box(k, 'board', 2.04, 0.08, 0.1, 0, 1.28 + s * 0.62, 0.01, C.dark);
        k.at(placeAt(0, 2.2, 0, { rx: s * 0.6 }), () => {
          box(k, 'board', 2.6, 0.035, 0.46, 0, 0, s * 0.2, s > 0 ? C.oak : C.dark);
          k.add('snow', pad(2.6, 0.48, 0.17, 7), { m: placeAt(0, 0.015, s * 0.21) });
        });
      }
      k.add('snow', ridge(2.5, 0.26, 0.15, 2), { m: placeAt(0, 2.16, 0) });
      pineRope(
        k,
        [
          [-1.2, 2.02, 0.26],
          [-0.6, 1.93, 0.3],
          [0, 2.0, 0.3],
          [0.6, 1.93, 0.3],
          [1.2, 2.02, 0.26]
        ],
        { size: 0.19, bulbs: 0.2, seed: 3 }
      );
      for (const s of [-1, 1]) bow(k, s * 1.2, 1.98, 0.34, 0.26);
      k.at(placeAt(1.34, 0, 0.1), () => lantern(k, 0.42));
      k.add('snow', heap(1.5, 0.5, 0.2, 4, { rings: 4, n: 14 }), { m: placeAt(0, 0, -0.1) });
    },
    { near: 34, far: 70, cell: 0.1, drop: ['foliage'] }
  );
  F.define(
    'milepost',
    k => {
      box(k, 'granite', 0.34, 0.9, 0.26, 0, 0.42, 0, undefined, 0.05);
      snow(k, 0.34, 0.26, 0.14, 0, 0.86, 0);
      k.add('snow', heap(0.5, 0.4, 0.14, 2, { rings: 3, n: 10 }));
    },
    { near: 26, far: 50, cell: 0.1 }
  );
  F.define(
    'fruit-crates',
    k => {
      for (const [x, y, a] of [
        [0, 0, 0],
        [0.62, 0, 0.08],
        [0.3, 0.31, -0.06]
      ])
        k.at(placeAt(x, y, 0, { ry: a }), () => crate(k, 0.56, 0.3, 0.38, C.dark));
      snow(k, 0.56, 0.38, 0.14, 0.3, 0.6, 0, { ry: -0.06 });
    },
    { near: 22, far: 42 }
  );
  F.define(
    'leaf-barrel',
    k => {
      cask(k, 0.24, 0.66, C.dark, { lid: false });
      k.add('snow', heap(0.24, 0.24, 0.2, 3, { rings: 4, n: 12 }), { m: placeAt(0, 0.6, 0) });
    },
    { near: 22, far: 44, cell: 0.1 }
  );
}
