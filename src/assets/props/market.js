import * as THREE from 'three';
import { Geo, extrude } from '../core/geometry.js';
import {
  COLOURS as C,
  PI,
  TAU,
  ball,
  bead,
  bend,
  bow,
  box,
  cask,
  chamferBox,
  cos,
  crate,
  heap,
  lantern,
  lerp,
  pad,
  pineRope,
  pineWreath,
  placeAt,
  ridge,
  rng,
  rod,
  sin,
  snow,
  turn,
  wheel
} from './shapes.js';
import { putFace } from './signs.js';

/* ---------- The Christmas market ---------- */
const DOUGH = ['#8a4d22', '#7a4019', '#96582b'],
  ICING = '#fff3df';

const heartPts = s => {
  const p = [];
  for (let i = 0; i < 18; i++) {
    const t = (i / 18) * TAU;
    p.push([0.992 * s * sin(t) ** 3, 0.062 * s * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t))]);
  }
  return p;
};
/** iced gingerbread heart on a ribbon, about s metres wide, hung from its top */
function heart(k, x, y, z, s, i, ry = 0) {
  k.at(placeAt(x, y, z, { ry }), () => {
    const p = heartPts(s * 0.5);
    k.add('paint', extrude(p, [], 0.022, 0.006), { m: placeAt(0, -s * 0.5, -0.011), color: DOUGH[i % 3] });
    p.forEach(([a, b], j) => bead(k, 'paint', a * 0.82, b * 0.82 - s * 0.5, 0.013, s * 0.034, ICING));
    const c = [C.red, '#d9a441', '#2f6b45', '#d77f98'][i % 4];
    bead(k, 'paint', -s * 0.1, -s * 0.42, 0.014, s * 0.075, c);
    bead(k, 'paint', s * 0.1, -s * 0.42, 0.014, s * 0.075, c);
    bead(k, 'paint', 0, -s * 0.6, 0.014, s * 0.085, c);
    for (const d of [-1, 1])
      rod(k, 'paint', [d * s * 0.14, -s * 0.2, 0], [0, 0.07, 0], 0.005, C.red, { sides: 3, open: true });
  });
}
const disc = (k, x, y, z, r, h, color, seg = 9, mat = 'paint') =>
  k.add(mat, new THREE.CylinderGeometry(r * 0.94, r, h, seg), { m: placeAt(x, y + h / 2, z), color });
function starCookie(k, x, y, z, r, color, ry) {
  const p = [];
  for (let i = 0; i < 12; i++)
    p.push([sin((i * PI) / 6) * (i & 1 ? r * 0.58 : r), cos((i * PI) / 6) * (i & 1 ? r * 0.58 : r)]);
  k.add('paint', extrude(p, [], 0.02), { m: placeAt(x, y, z, { rx: -PI / 2, ry }), color });
}
function tray(k, x, y, z, w, d, color = C.pale) {
  box(k, 'board', w, 0.02, d, x, y + 0.01, z, color, 0.004);
  for (const s of [-1, 1]) {
    box(k, 'board', w, 0.045, 0.016, x, y + 0.024, z + (s * d) / 2, color, 0.004);
    box(k, 'board', 0.016, 0.045, d, x + (s * w) / 2, y + 0.024, z, color, 0.004);
  }
}
function mug(k, x, y, z, color, ry = 0) {
  k.at(placeAt(x, y, z, { ry }), () => {
    turn(
      k,
      'paint',
      [
        [0.036, 0],
        [0.044, 0.02],
        [0.044, 0.1],
        [0.038, 0.1],
        [0.037, 0.085],
        [0, 0.085]
      ],
      0,
      0,
      0,
      color,
      10
    );
    k.add('paint', new THREE.TorusGeometry(0.03, 0.008, 4, 8), { m: placeAt(0.052, 0.052, 0), color });
  });
}
/** a nutcracker soldier h tall */
export function nutcracker(k, x, y, z, h, coat, ry = 0) {
  k.at(placeAt(x, y, z, { s: h, ry }), () => {
    box(k, 'paint', 0.3, 0.05, 0.22, 0, 0.025, 0, '#2f5f47', 0.01);
    for (const s of [-1, 1]) {
      rod(k, 'paint', [s * 0.052, 0.05, 0], [s * 0.052, 0.36, 0], 0.042, '#efe6d2', { sides: 7 });
      rod(k, 'paint', [s * 0.052, 0.05, 0.005], [s * 0.052, 0.17, 0.005], 0.048, C.black, { sides: 7 });
      rod(k, 'paint', [s * 0.135, 0.62, 0], [s * 0.145, 0.38, 0.01], 0.033, coat, { sides: 7 });
      ball(k, 'paint', s * 0.145, 0.36, 0.015, 0.034, '#e9b993', [1, 1, 1], 6);
      ball(k, 'brass', s * 0.125, 0.635, 0, 0.042, undefined, [1, 0.6, 1], 7);
      ball(k, 'paint', s * 0.03, 0.76, 0.078, 0.011, C.black, [1, 1, 1], 5);
    }
    turn(
      k,
      'paint',
      [
        [0.11, 0.34],
        [0.095, 0.4],
        [0.092, 0.46],
        [0.112, 0.6],
        [0.09, 0.65],
        [0, 0.66]
      ],
      0,
      0,
      0,
      coat,
      10
    );
    k.add('paint', new THREE.CylinderGeometry(0.098, 0.1, 0.03, 10), { m: placeAt(0, 0.45, 0), color: C.black });
    for (let i = 0; i < 3; i++) bead(k, 'brass', 0, 0.5 + i * 0.045, 0.108, 0.011);
    rod(k, 'paint', [0, 0.65, 0], [0, 0.82, 0], 0.078, '#e9b993', { sides: 9 });
    box(k, 'paint', 0.075, 0.06, 0.03, 0, 0.688, 0.072, '#f7f1e4', 0.006);
    box(k, 'paint', 0.11, 0.022, 0.03, 0, 0.732, 0.08, '#f7f1e4', 0.006);
    box(k, 'paint', 0.09, 0.1, 0.03, 0, 0.65, 0.066, '#f7f1e4', 0.01);
    rod(k, 'paint', [0, 0.82, 0], [0, 1, 0], 0.078, coat, { sides: 10, r2: 0.09 });
    k.add('brass', new THREE.TorusGeometry(0.08, 0.01, 4, 12), { m: placeAt(0, 0.83, 0, { rx: PI / 2 }) });
    box(k, 'paint', 0.09, 0.012, 0.06, 0, 0.828, 0.09, C.black, 0.004);
    bead(k, 'brass', 0, 0.9, 0.09, 0.02);
  });
}
const WARM = ['#a3202a', '#e9dcc0', '#2f5f47', '#31517e', '#c98a35'];

/* the four chalets: one frame, four trades */
function chalet(k, i) {
  const stain = ['#7c2a22', '#701a2b', '#1f4a3c', '#5a3a26'][i],
    trim = '#e9d3a4';
  for (let j = -8; j <= 8; j++) {
    box(k, 'board', 0.17, 0.92, 0.05, j * 0.171, 0.5, 0.905, j % 2 ? '#d1a678' : '#f0cf9e', 0.006);
    box(k, 'board', 0.17, 2.62, 0.05, j * 0.171, 1.33, -0.9, j % 3 ? '#caa57d' : '#b8926a', 0.006);
  }
  for (const y of [0.13, 0.92]) box(k, 'paint', 2.98, 0.1, 0.07, 0, y, 0.945, stain);
  box(k, 'board', 3.16, 0.07, 0.86, 0, 1.02, 0.59, '#ffe0b4', 0.02);
  box(k, 'board', 2.7, 0.05, 0.5, 0, 0.62, 0.55, C.oak);
  for (const s of [-1, 1]) {
    for (const w of [-1, 1]) {
      box(k, 'board', 0.13, 2.6, 0.13, s * 1.39, 1.31, w * 0.89, C.dark, 0.018);
      box(k, 'board', 0.09, 0.1, 0.72, s * 1.385, 2.36, w * 0.6, '#c79f73', 0.01, { rx: -w * 0.7 });
      box(k, 'granite', 0.24, 0.1, 0.24, s * 1.39, 0.05, w * 0.89, undefined, 0.02);
    }
    for (let j = 0; j < 9; j++)
      box(k, 'board', 0.045, 0.94, 0.19, s * 1.4, 0.51, -0.76 + j * 0.19, j & 1 ? '#d1a678' : '#c1966a', 0.006);
    box(k, 'board', 0.13, 0.08, 1.84, s * 1.39, 1, 0, '#efcf9c');
    box(k, 'board', 3.42, 0.15, 0.13, 0, 2.57, s * 1.045, '#d9b88e');
    /* gable: boards, barge-board with a scalloped edge, a star */
    for (let j = -3; j <= 3; j++)
      box(
        k,
        'board',
        0.04,
        0.74 - Math.abs(j) * 0.17,
        0.27,
        s * 1.5,
        2.6 + (0.74 - Math.abs(j) * 0.17) / 2,
        j * 0.27,
        j & 1 ? '#c1966a' : '#d1a678',
        0.006
      );
    for (const f of [-1, 1]) {
      box(k, 'paint', 0.05, 0.16, 1.62, s * 1.74, 2.98, f * 0.68, trim, 0.012, { rx: f * 0.532 });
      for (let j = 0; j < 7; j++)
        k.add('paint', new THREE.CylinderGeometry(0.075, 0.075, 0.03, 8), {
          m: placeAt(s * 1.745, 3.3 - 0.115 * j - 0.02, f * (0.13 + j * 0.196), { rz: PI / 2 }),
          color: trim
        });
    }
    k.at(placeAt(s * 1.76, 2.86, 0, { ry: (s * PI) / 2 }), () => {
      const p = [];
      for (let j = 0; j < 10; j++)
        p.push([sin((j * PI) / 5) * (j & 1 ? 0.07 : 0.17), cos((j * PI) / 5) * (j & 1 ? 0.07 : 0.17)]);
      k.add('lamp', extrude(p, [], 0.03), { m: placeAt(0, 0, -0.01) });
    });
    k.at(placeAt(0, 3, s * 0.66, { rx: s * 0.532 }), () => {
      /* shingled roof over a striped valance */
      for (let r = 0; r < 4; r++)
        for (let j = 0; j < 9; j++)
          box(
            k,
            'board',
            0.375,
            0.03,
            0.44,
            -1.52 + j * 0.38 + (r & 1) * 0.02,
            0.012 - r * 0.004,
            s * (-0.58 + r * 0.38),
            (j * 3 + r * 5) % 4 ? '#94664a' : '#7a513a',
            0.005,
            { rx: s * 0.05 }
          );
      k.add('snow', pad(3.5, 1.58, 0.24, 10), { m: placeAt(0, 0.03, 0) });
    });
    if (s > 0)
      for (let j = 0; j < 12; j++)
        k.add('paint', new THREE.CylinderGeometry(0.143, 0.143, 0.02, 8, 1, false, PI, PI), {
          m: placeAt(-1.575 + j * 0.2864, 2.5, 1.33, { rx: -PI / 2 + 0.06 }),
          color: j & 1 ? '#f4e8cf' : stain
        });
    if (s > 0)
      for (let j = 0; j < 12; j++)
        box(k, 'paint', 0.286, 0.14, 0.018, -1.575 + j * 0.2864, 2.57, 1.335, j & 1 ? '#f4e8cf' : stain, 0.003);
  }
  k.add('snow', ridge(3.5, 0.4, 0.22, i + 2), { m: placeAt(0, 3.36, 0) });
  for (let j = 0; j < 11; j++)
    k.add('ice', new THREE.ConeGeometry(0.022, 0.12 + (0.17 * ((j * 5) % 4)) / 4, 5), {
      m: placeAt(-1.6 + j * 0.32, 2.5, -1.36, { rx: PI })
    });
  pineRope(
    k,
    [
      [-1.68, 2.66, 1.36],
      [-0.84, 2.6, 1.38],
      [0, 2.66, 1.38],
      [0.84, 2.6, 1.38],
      [1.68, 2.66, 1.36]
    ],
    { size: 0.2, step: 0.075, bulbs: 0.16, seed: 31 + i }
  );
  for (const s of [-1, 1]) bow(k, s * 1.6, 2.62, 1.44, 0.34, i === 1 ? '#b98a35' : C.red);
  for (const s of [-1, 1]) {
    k.at(placeAt(s * 1.2, 1.98, 0.86), () => {
      rod(k, 'iron', [0, 0.44, 0], [0, 0.56, 0], 0.006);
      lantern(k, 0.44, { snow: false });
    });
    pineRope(
      k,
      [
        [s * 1.46, 2.36, 0.97],
        [s * 1.47, 1.75, 0.98],
        [s * 1.46, 1.12, 0.98]
      ],
      { size: 0.15, bulbs: 0.2, seed: 41 + s }
    );
  }
  k.at(placeAt(0, 1.55, -0.94, { ry: PI }), () => pineWreath(k, 0.34));
  box(k, 'board', 1.5, 0.48, 0.05, 0, 0.52, 0.97, C.dark, 0.012);
  putFace(k, 'stall-' + i, 1.42, 0.4, placeAt(0, 0.52, 0.999));
  /* shelves behind the keeper */
  for (const h of [1.42, 1.86]) box(k, 'board', 2.6, 0.04, 0.26, 0, h, -0.72, '#e6c08e', 0.008);
  k.add('snow', heap(1.9, 0.6, 0.16, i + 7, { rings: 4, n: 16 }), { m: placeAt(0, 0, -1.3) });
}
const trades = [
  k => {
    const r = rng(3);
    for (let j = 0; j < 7; j++)
      heart(k, -0.96 + j * 0.32, 2.4 - (j & 1) * 0.05, 1.16, 0.26 + (j % 3) * 0.03, j, r(-0.2, 0.2));
    /* a gingerbread house, the pride of the stall */
    k.at(placeAt(-0.85, 1.055, 0.62, { ry: 0.35 }), () => {
      box(k, 'paint', 0.5, 0.02, 0.44, 0, 0.01, 0, '#f4ead6');
      box(k, 'paint', 0.32, 0.2, 0.26, 0, 0.12, 0, DOUGH[0], 0.006);
      for (const s of [-1, 1]) {
        box(k, 'paint', 0.36, 0.018, 0.22, 0, 0.29, s * 0.085, DOUGH[1], 0.004, { rx: s * 0.86 });
        for (let j = 0; j < 7; j++) bead(k, 'paint', -0.165 + j * 0.055, 0.216, s * 0.166, 0.016, ICING);
        for (let j = 0; j < 4; j++)
          for (let q = 0; q < 2; q++)
            bead(k, 'paint', -0.12 + j * 0.08, 0.25 + q * 0.06, s * (0.142 - q * 0.05), 0.014, WARM[(j + q) % 5]);
        box(k, 'paint', 0.018, 0.1, 0.018, s * 0.155, 0.11, 0.132, ICING, 0.004);
      }
      k.add(
        'paint',
        new Geo()
          .flat([-0.16, 0.22, 0.13], [-0.16, 0.22, -0.13], [-0.16, 0.36, 0], [-1, 0, 0])
          .flat([0.16, 0.22, 0.13], [0.16, 0.22, -0.13], [0.16, 0.36, 0], [1, 0, 0]),
        { color: DOUGH[0] }
      );
      box(k, 'paint', 0.07, 0.12, 0.012, 0, 0.08, 0.134, ICING, 0.003);
      for (const s of [-1, 1]) box(k, 'lamp', 0.05, 0.05, 0.01, s * 0.09, 0.13, 0.132, undefined, 0.002);
      box(k, 'paint', 0.05, 0.12, 0.05, 0.09, 0.37, -0.05, DOUGH[2], 0.004);
      snow(k, 0.34, 0.1, 0.03, 0, 0.365, 0, { n: 4 });
      for (const x of [-0.2, 0.2])
        k.add('paint', new THREE.ConeGeometry(0.05, 0.15, 7), { m: placeAt(x, 0.09, 0.15), color: '#2f6b45' });
    });
    tray(k, -0.15, 1.055, 0.68, 0.62, 0.4);
    for (let a = 0; a < 5; a++)
      for (let b = 0; b < 3; b++)
        starCookie(k, -0.38 + a * 0.115, 1.078, 0.56 + b * 0.12, 0.05, (a + b) & 1 ? '#c98a4b' : '#efe0c4', a + b);
    tray(k, 0.55, 1.055, 0.68, 0.6, 0.4);
    for (let a = 0; a < 5; a++)
      for (let b = 0; b < 3; b++)
        for (let q = 0; q < 1 + ((a * b) % 3); q++) {
          disc(k, 0.33 + a * 0.11, 1.078 + q * 0.026, 0.56 + b * 0.12, 0.048, 0.024, DOUGH[(a + q) % 3]);
          disc(k, 0.33 + a * 0.11, 1.1 + q * 0.026, 0.56 + b * 0.12, 0.034, 0.005, ICING, 7);
        }
    for (let j = 0; j < 4; j++) {
      /* glass jars of sweets */
      const x = 1.0 + (j & 1) * 0.17,
        z = 0.44 + (j >> 1) * 0.2;
      turn(
        k,
        'paint',
        [
          [0.07, 0],
          [0.072, 0.17],
          [0.05, 0.2],
          [0, 0.2]
        ],
        x,
        1.055,
        z,
        [WARM[0], '#f0e2c6', '#d9a441', '#8fae93'][j],
        9
      );
      disc(k, x, 1.25, z, 0.055, 0.025, C.wine);
    }
    for (let j = 0; j < 9; j++) heart(k, -1.12 + j * 0.28, 1.86 - 0.05 + 0.3, -0.62, 0.22, j);
    for (let j = 0; j < 8; j++)
      disc(k, -1.1 + j * 0.31, 1.44, -0.72, 0.09, 0.16, [C.red, '#e9dcc0', '#2f5f47'][j % 3], 10);
  },
  k => {
    /* the cauldron, copper outside and wine within */
    k.at(placeAt(-0.72, 1.055, 0.6), () => {
      disc(k, 0, 0, 0, 0.26, 0.07, '#2a2526', 14, 'iron');
      turn(
        k,
        'brass',
        [
          [0.17, 0.07],
          [0.29, 0.16],
          [0.33, 0.31],
          [0.3, 0.43],
          [0.32, 0.46],
          [0.3, 0.47],
          [0.28, 0.42]
        ],
        0,
        0,
        0,
        '#d2693c',
        20
      );
      k.add('paint', new THREE.CircleGeometry(0.29, 18), {
        m: placeAt(0, 0.415, 0, { rx: -PI / 2 }),
        color: '#5a0f1c'
      });
      for (const [x, z] of [
        [0.1, 0.08],
        [-0.12, 0.04],
        [0.02, -0.13],
        [0.16, -0.08]
      ])
        disc(k, x, 0.414, z, 0.045, 0.012, '#e08a2a', 9);
      rod(k, 'board', [0.08, 0.36, 0.02], [0.4, 0.74, 0.1], 0.012, C.pale, { sides: 5 });
      for (const s of [-1, 1])
        k.add('brass', new THREE.TorusGeometry(0.055, 0.011, 5, 12), {
          m: placeAt(s * 0.35, 0.34, 0, { ry: PI / 2 }),
          color: '#d2693c'
        });
    });
    for (let j = 0; j < 12; j++)
      mug(k, -0.12 + (j % 6) * 0.13, 1.055, 0.76 - (j > 5) * 0.16, [C.red, '#efe2c4', '#2f5f47'][j % 3], j);
    for (let j = 0; j < 4; j++) mug(k, 0.02 + j * 0.13, 1.157, 0.7, [C.red, '#31517e'][j & 1], j * 2);
    k.at(placeAt(0.98, 1.055, 0.62), () => {
      turn(
        k,
        'board',
        [
          [0.13, 0],
          [0.19, 0.12],
          [0.17, 0.12],
          [0, 0.07]
        ],
        0,
        0,
        0,
        '#d9ab70',
        14
      );
      for (let j = 0; j < 11; j++)
        ball(
          k,
          'paint',
          cos(j * 2.4) * (j < 7 ? 0.1 : 0.045),
          j < 7 ? 0.13 : 0.2,
          sin(j * 2.4) * (j < 7 ? 0.1 : 0.045),
          0.05,
          '#d97b1f',
          [1, 0.95, 1],
          7
        );
    });
    for (let j = 0; j < 9; j++) {
      const x = -1.15 + j * 0.13;
      turn(
        k,
        'paint',
        [
          [0.038, 0],
          [0.04, 0.17],
          [0.014, 0.23],
          [0.014, 0.3],
          [0, 0.3]
        ],
        x,
        1.44,
        -0.72,
        j % 3 ? '#1d3a2a' : '#4a1420',
        8
      );
    }
    for (let j = 0; j < 5; j++)
      for (let q = 0; q < 4; q++)
        rod(
          k,
          'board',
          [0.35 + j * 0.16 + q * 0.018, 1.44, -0.72],
          [0.35 + j * 0.16 + q * 0.01, 1.68, -0.72],
          0.01,
          '#b0622f',
          { sides: 4 }
        );
    for (let j = 0; j < 10; j++)
      mug(k, -1.15 + j * 0.25, 1.88, -0.72, [C.red, '#efe2c4', '#31517e', '#2f5f47'][j % 4], j);
    for (let j = 0; j < 8; j++)
      mug(k, -0.98 + j * 0.28, 2.26 - (j & 1) * 0.03, 1.14, [C.red, '#efe2c4', '#2f5f47'][j % 3], 0.4);
    rod(k, 'board', [-1.35, 2.4, 1.14], [1.35, 2.4, 1.14], 0.014, C.pale, { sides: 5 });
  },
  k => {
    const glass = ['#b00f1c', '#d8a03a', '#1c5a43', '#e6ddd0', '#2b4f8c', '#8a2a5c'],
      hang = (x, y, z, r, c) => {
        rod(k, 'paint', [x, y + r, z], [x, y + r + 0.12, z], 0.003, C.cream, { sides: 3, open: true });
        ball(k, 'bauble', x, y, z, r, c, [1, 1, 1], 9);
        disc(k, x, y + r * 0.92, z, r * 0.28, r * 0.24, undefined, 6, 'brass');
      };
    rod(k, 'board', [-1.35, 2.42, 1.16], [1.35, 2.42, 1.16], 0.014, C.pale, { sides: 5 });
    for (let j = 0; j < 15; j++)
      hang(-1.12 + j * 0.16, 2.24 - (j % 3) * 0.07, 1.16, 0.045 + (j % 4) * 0.008, glass[j % 6]);
    /* boxes of glass balls in tissue */
    for (const [x, n, m] of [
      [-0.95, 5, 4],
      [0.95, 5, 4]
    ]) {
      tray(k, x, 1.055, 0.64, 0.62, 0.5);
      for (let a = 0; a < n; a++)
        for (let b = 0; b < m; b++)
          ball(
            k,
            'bauble',
            x - 0.24 + a * 0.12,
            1.11,
            0.46 + b * 0.12,
            0.047,
            glass[(a + b * 2 + (x > 0 ? 3 : 0)) % 6],
            [1, 1, 1],
            8
          );
    }
    /* a stand of straw stars and a small table tree */
    k.at(placeAt(0, 1.055, 0.62), () => {
      disc(k, 0, 0, 0, 0.12, 0.03, C.wine);
      rod(k, 'board', [0, 0, 0], [0, 0.56, 0], 0.012, C.oak, { sides: 5 });
      for (let j = 0; j < 5; j++) {
        const w = 0.27 * (1 - j * 0.17);
        for (let q = 0; q < 4; q++)
          rod(
            k,
            'board',
            [cos((q * PI) / 4 + j * 0.3) * w, 0.12 + j * 0.095, sin((q * PI) / 4 + j * 0.3) * w],
            [-cos((q * PI) / 4 + j * 0.3) * w, 0.12 + j * 0.095, -sin((q * PI) / 4 + j * 0.3) * w],
            0.006,
            C.pale,
            { sides: 4 }
          );
        for (let q = 0; q < 8; q++)
          ball(
            k,
            'bauble',
            cos((q * PI) / 4 + j * 0.3) * w,
            0.092 + j * 0.095,
            sin((q * PI) / 4 + j * 0.3) * w,
            0.02,
            glass[(q + j) % 6],
            [1, 1, 1],
            6
          );
      }
      starCookie(k, 0, 0.6, 0, 0.06, '#e2b25a', 0);
    });
    for (let j = 0; j < 7; j++) {
      const x = -1.1 + j * 0.36;
      k.at(placeAt(x, 2.12, -0.62), () => {
        for (let q = 0; q < 4; q++)
          box(k, 'paint', 0.016, 0.24, 0.006, 0, 0, q * 0.003, '#e8c987', 0.002, { rz: (q * PI) / 4 });
      });
    }
    for (let j = 0; j < 8; j++) {
      /* snow globes */
      const x = -1.12 + j * 0.32;
      disc(k, x, 1.44, -0.72, 0.06, 0.05, j & 1 ? C.wine : '#23402f', 10);
      k.add('ice', new THREE.SphereGeometry(0.07, 10, 7), { m: placeAt(x, 1.55, -0.72) });
      k.add('paint', new THREE.ConeGeometry(0.024, 0.07, 6), { m: placeAt(x, 1.53, -0.72), color: '#2f6b45' });
    }
  },
  k => {
    /* the drum roaster with its fire box and the long pan */
    k.at(placeAt(-0.72, 1.055, 0.58), () => {
      disc(k, 0, 0, 0, 0.31, 0.2, '#6b6260', 16, 'iron');
      for (let j = 0; j < 9; j++) bead(k, 'ember', sin(j * 0.7) * 0.312, 0.09, cos(j * 0.7) * 0.312, 0.026);
      turn(
        k,
        'iron',
        [
          [0.33, 0.2],
          [0.37, 0.27],
          [0.35, 0.27],
          [0.31, 0.22],
          [0, 0.22]
        ],
        0,
        0,
        0,
        '#8d8582',
        18
      );
      const r = rng(5);
      for (let j = 0; j < 44; j++) {
        const q = 0.29 * Math.sqrt(r()),
          a = r(TAU);
        ball(
          k,
          'paint',
          cos(a) * q,
          0.245 + r(0, 0.03),
          sin(a) * q,
          0.03,
          r.pick(['#5a2c17', '#6b3a1e', '#47210f']),
          [1, 0.75, 1],
          6
        );
      }
      rod(k, 'board', [0.34, 0.25, 0.1], [0.72, 0.36, 0.2], 0.016, C.oak, { sides: 5 });
    });
    for (let j = 0; j < 9; j++) {
      /* paper cones, filled */
      const x = 0.02 + (j % 5) * 0.14 + (j > 4) * 0.07,
        z = 0.76 - (j > 4) * 0.17;
      k.add('paint', new THREE.ConeGeometry(0.052, 0.17, 8, 1, true), {
        m: placeAt(x, 1.15, z, { rx: PI, rz: 0.1 }),
        color: j & 1 ? '#e7dcc4' : '#cf9a8e'
      });
      for (let q = 0; q < 3; q++)
        ball(k, 'paint', x + cos(q * 2.1) * 0.02, 1.235, z + sin(q * 2.1) * 0.02, 0.025, '#5a2c17', [1, 0.8, 1], 6);
    }
    k.at(placeAt(1.0, 1.055, 0.6), () => {
      crate(k, 0.44, 0.17, 0.42, C.oak);
      const r = rng(8);
      for (let j = 0; j < 40; j++)
        ball(
          k,
          'paint',
          r(-0.17, 0.17),
          0.13 + r(0, 0.05),
          r(-0.16, 0.16),
          0.032,
          r.pick(['#6b3a1e', '#7c4523', '#57290f']),
          [1, 0.8, 1],
          6
        );
    });
    for (let j = 0; j < 6; j++) {
      turn(
        k,
        'paint',
        [
          [0.1, 0],
          [0.13, 0.04],
          [0.12, 0.2],
          [0.05, 0.28],
          [0.07, 0.32],
          [0, 0.31]
        ],
        -1.0 + j * 0.4,
        1.44,
        -0.74,
        ['#c9b48e', '#bda67e'][j & 1],
        9
      );
      disc(k, -1.05 + j * 0.42, 1.88, -0.72, 0.075, 0.18, ['#7a4a22', '#a3202a', '#caa254'][j % 3], 10);
    }
    for (const [x, c] of [
      [-0.9, '#c98a35'],
      [-0.45, '#8f1d22'],
      [0.45, '#c98a35'],
      [0.9, '#8f1d22']
    ])
      for (let q = 0; q < 8; q++)
        ball(k, 'paint', x + cos(q * 2.4) * 0.05, 2.36 - q * 0.05, 1.16 + sin(q * 2.4) * 0.05, 0.038, c, [1, 1, 1], 6);
    rod(k, 'board', [-1.35, 2.44, 1.16], [1.35, 2.44, 1.16], 0.014, C.pale, { sides: 5 });
  }
];

/* a hand barrow under an awning: goods in front, a coin box, nobody minding it */
function barrow(k, name, color) {
  for (const s of [-1, 1])
    k.at(placeAt(s * 0.78, 0.46, -0.12, { ry: PI / 2 }), () => wheel(k, 0.46, { color, mat: 'paint', spokes: 10 }));
  rod(k, 'iron', [-0.8, 0.46, -0.12], [0.8, 0.46, -0.12], 0.02);
  box(k, 'board', 1.86, 0.06, 1.02, 0, 0.82, 0, '#e8c394', 0.016);
  for (const s of [-1, 1]) {
    box(k, 'paint', 1.9, 0.2, 0.04, 0, 0.76, s * 0.53, color);
    box(k, 'paint', 0.04, 0.2, 1.06, s * 0.95, 0.76, 0, color);
    rod(k, 'board', [s * 0.76, 0, 0.42], [s * 0.76, 0.76, 0.42], 0.034, C.dark, { sides: 6 });
    for (const w of [-1, 1])
      rod(k, 'board', [s * 0.9, 0.82, w * 0.48], [s * 0.9, 2.12 + (w < 0 ? 0.28 : 0), w * 0.48], 0.026, C.oak, {
        sides: 6
      });
    rod(k, 'board', [s * 0.3, 0.72, -0.5], [s * 0.3, 0.86, -1.02], 0.026, C.oak, { sides: 6 });
  }
  /* striped awning, back to front, sagging under its snow */
  k.at(placeAt(0, 2.3, 0, { rx: 0.27 }), () => {
    for (let j = 0; j < 9; j++) {
      const x = -0.96 + j * 0.24,
        c = j & 1 ? '#f2e6cd' : color;
      box(k, 'paint', 0.24, 0.022, 1.36, x, 0, 0, c, 0.002);
      k.add('paint', new THREE.CylinderGeometry(0.12, 0.12, 0.018, 8, 1, false, PI, PI), {
        m: placeAt(x, -0.07, 0.68, { rx: -PI / 2 - 0.27 }),
        color: c
      });
      box(k, 'paint', 0.24, 0.08, 0.018, x, -0.035, 0.68, c, 0.002, { rx: -0.27 });
    }
    k.add('snow', pad(2.1, 1.1, 0.16, 8), { m: placeAt(0, 0.012, -0.12) });
  });
  putFace(k, name, 1.5, 0.39, placeAt(0, 0.56, 0.535));
  box(k, 'board', 1.56, 0.45, 0.03, 0, 0.56, 0.515, C.dark, 0.01);
  k.at(placeAt(0.74, 0.86, 0.36), () => {
    box(k, 'iron', 0.17, 0.11, 0.12, 0, 0.055, 0, '#6a3b34');
    box(k, 'iron', 0.07, 0.008, 0.012, 0, 0.115, 0, '#0c0c0e', 0.002);
  });
  k.at(placeAt(-0.92, 1.72, 0.58), () => lantern(k, 0.36, { snow: false }));
  pineRope(
    k,
    [
      [-0.98, 2.02, 0.62],
      [0, 1.95, 0.64],
      [0.98, 2.02, 0.62]
    ],
    { size: 0.16, bulbs: 0.17, seed: 12 }
  );
}

/** where the bulbs of a street string hang, in its own frame (masts at x = ±6.15) */
export const STREET_BULBS = [];
{
  const n = 22;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    STREET_BULBS.push([lerp(-6.15, 6.15, t), 5.28 - 0.95 * 4 * t * (1 - t) - 0.09, 0]);
  }
}
export function defineMarket(F) {
  F.define(
    'street-bulbs',
    k => {
      bulbString(k, [-6.15, 5.28, 0], [6.15, 5.28, 0], { sag: 0.95, count: 22 });
      /* a star hung in the middle, turning its face down the street */
      k.at(placeAt(0, 3.86, 0), () => {
        rod(k, 'iron', [0, 0.42, 0], [0, 0.24, 0], 0.006, '#5a5a60', { sides: 3 });
        for (let j = 0; j < 4; j++)
          k.add('lamp', new THREE.OctahedronGeometry(1, 0), {
            m: placeAt(0, 0, 0, { rz: (j * PI) / 4, s: [0.062, j & 1 ? 0.22 : 0.36, 0.05] })
          });
      });
    },
    { near: 40, far: 125, cell: 0, still: true, foot: [] }
  );
  for (let i = 0; i < 4; i++)
    F.define(
      'stall-' + i,
      k => {
        chalet(k, i);
        trades[i](k);
      },
      { near: 25, far: 125, cell: 0.13, drop: ['foliage', 'ember', 'brass', 'bauble', 'ice'] }
    );
  F.define(
    'cart-toys',
    k => {
      barrow(k, 'cart-toys', '#8f2329');
      nutcracker(k, -0.62, 0.85, 0.05, 0.62, '#a3202a', 0.1);
      nutcracker(k, -0.34, 0.85, -0.12, 0.74, '#24503c', -0.05);
      nutcracker(k, -0.05, 0.85, 0.02, 0.56, '#31517e', 0.05);
      k.at(placeAt(0.2, 0.86, 0.3, { ry: -0.1 }), () => {
        /* a wooden train */
        const car = (x, c, eng) => {
          box(k, 'paint', 0.17, 0.05, 0.09, x, 0.055, 0, c, 0.008);
          if (eng) {
            rod(k, 'paint', [x - 0.02, 0.11, 0], [x + 0.085, 0.11, 0], 0.036, c, { sides: 8 });
            box(k, 'paint', 0.06, 0.11, 0.085, x - 0.055, 0.13, 0, '#d9a441', 0.006);
            rod(k, 'paint', [x + 0.05, 0.14, 0], [x + 0.05, 0.2, 0], 0.014, C.black, { r2: 0.02 });
          } else
            for (let j = 0; j < 3; j++) ball(k, 'paint', x - 0.05 + j * 0.05, 0.1, 0, 0.028, WARM[j], [1, 1, 1], 6);
          for (const a of [-0.055, 0.055])
            for (const b of [-1, 1])
              k.add('paint', new THREE.CylinderGeometry(0.028, 0.028, 0.014, 9), {
                m: placeAt(x + a, 0.028, b * 0.05, { rx: PI / 2 }),
                color: C.black
              });
        };
        car(0.34, C.red, true);
        car(0.13, '#31517e');
        car(-0.08, '#2f5f47');
      });
      k.at(placeAt(0.5, 0.85, -0.18), () => {
        /* a tin drum, tops and a jumping jack */
        disc(k, 0, 0, 0, 0.13, 0.17, C.red, 14);
        for (const y of [0.01, 0.16])
          k.add('brass', new THREE.TorusGeometry(0.128, 0.01, 4, 14), { m: placeAt(0, y, 0, { rx: PI / 2 }) });
        disc(k, 0, 0.17, 0, 0.122, 0.006, C.cream, 14);
        for (const d of [-1, 1])
          rod(k, 'board', [d * 0.08, 0.19, -0.05], [-d * 0.06, 0.19, 0.08], 0.008, C.pale, { sides: 4 });
        for (let j = 0; j < 4; j++)
          turn(
            k,
            'paint',
            [
              [0, 0],
              [0.012, 0.03],
              [0.045, 0.06],
              [0.04, 0.075],
              [0.008, 0.085],
              [0.008, 0.12],
              [0, 0.12]
            ],
            0.2 + (j & 1) * 0.1,
            0,
            0.12 - (j >> 1) * 0.12,
            WARM[j],
            8,
            { rz: 0.24 }
          );
      });
      for (let j = 0; j < 5; j++) {
        /* wooden puppets on strings along the back rail */
        const x = -0.66 + j * 0.33,
          c = WARM[(j * 2) % 5];
        rod(k, 'paint', [x, 2.2, -0.42], [x, 1.86, -0.42], 0.003, C.cream, { sides: 3 });
        ball(k, 'paint', x, 1.84, -0.42, 0.05, '#e9b993', [1, 1, 1], 7);
        k.add('paint', new THREE.ConeGeometry(0.045, 0.09, 7), { m: placeAt(x, 1.91, -0.42), color: c });
        k.add('paint', new THREE.ConeGeometry(0.075, 0.19, 8), { m: placeAt(x, 1.71, -0.42), color: c });
        for (const s of [-1, 1]) {
          rod(k, 'paint', [x + s * 0.03, 1.77, -0.42], [x + s * 0.11, 1.68 + (j & 1) * 0.12, -0.4], 0.011, c, {
            sides: 4
          });
          rod(k, 'paint', [x + s * 0.03, 1.63, -0.42], [x + s * 0.045, 1.5, -0.41], 0.012, C.leather, { sides: 4 });
        }
      }
    },
    { near: 24, far: 90, cell: 0.13, drop: ['foliage', 'brass'] }
  );
  F.define(
    'cart-wool',
    k => {
      barrow(k, 'cart-wool', '#2c4a72');
      const dye = ['#a3202a', '#d9c39a', '#2f5f47', '#31517e', '#c98a35', '#8a6fa3', '#efe6d6'];
      for (let a = 0; a < 7; a++)
        for (let b = 0; b < 3; b++) {
          /* balls and skeins */
          const x = -0.68 + a * 0.2,
            z = 0.28 - b * 0.24,
            y = 0.93 + b * 0.05,
            c = dye[(a * 2 + b * 3) % 7];
          ball(k, 'paint', x, y, z, 0.085, c, [1, 0.94, 1], 9);
          for (const t of [0.2, 0.9, 1.7])
            k.add('paint', new THREE.TorusGeometry(0.084, 0.007, 3, 12), {
              m: placeAt(x, y, z, { rx: t, ry: t * 2 + a }),
              color: c
            });
        }
      rod(k, 'board', [-0.88, 2.06, 0.3], [0.88, 2.06, 0.3], 0.012, C.pale, { sides: 5 });
      for (let j = 0; j < 6; j++) {
        /* mittens in pairs, on the line */
        const c = dye[j];
        for (const d of [-0.045, 0.045]) {
          const x = -0.7 + j * 0.2 + d;
          ball(k, 'paint', x, 1.86, 0.3, 0.042, c, [0.95, 1.6, 0.55], 8);
          ball(k, 'paint', x + d * 0.75, 1.87, 0.3, 0.019, c, [1, 1.6, 0.8], 6);
          box(k, 'paint', 0.062, 0.05, 0.04, x, 1.945, 0.3, C.cream, 0.01);
          rod(k, 'paint', [x, 1.96, 0.3], [x - d, 2.06, 0.3], 0.003, C.cream, { sides: 3 });
        }
      }
      for (const [x, c, d] of [
        [0.62, '#a3202a', '#efe6d6'],
        [0.78, '#2f5f47', '#d9c39a']
      ])
        for (let q = 0; q < 8; q++)
          for (const s of [-1, 1])
            box(k, 'paint', 0.12, 0.09, 0.022, x, 2.03 - q * 0.088, 0.3 + s * 0.02, q & 1 ? c : q % 4 ? d : c, 0.006);
      for (let j = 0; j < 4; j++) {
        const x = -0.62 + j * 0.4;
        ball(k, 'paint', x, 1.28, -0.4, 0.1, dye[(j * 3) % 7], [1, 0.95, 1], 9);
        rod(k, 'paint', [x, 1.16, -0.4], [x, 1.24, -0.4], 0.105, C.cream, { sides: 10 });
        ball(k, 'paint', x, 1.4, -0.4, 0.034, C.cream, [1, 1, 1], 6);
        rod(k, 'board', [x, 0.85, -0.4], [x, 1.2, -0.4], 0.014, C.oak, { sides: 5 });
      }
    },
    { near: 24, far: 90, cell: 0.13, drop: ['foliage', 'brass'] }
  );
  F.define(
    'cart-candles',
    k => {
      barrow(k, 'cart-candles', '#8a5a1c');
      const r = rng(6),
        wax = ['#e2a83a', '#d9992c', '#efe0ba', '#b3202a'];
      const candle = (x, y, z, q, h, c, lit) => {
        rod(k, 'paint', [x, y, z], [x, y + h, z], q, c, { sides: 8 });
        if (lit)
          k.add('flame', new THREE.OctahedronGeometry(0.013, 0), { m: placeAt(x, y + h + 0.026, z, { s: [1, 2, 1] }) });
        else rod(k, 'paint', [x, y + h, z], [x, y + h + 0.016, z], 0.002, C.black, { sides: 3 });
      };
      for (let b = 0; b < 3; b++) {
        box(k, 'board', 1.7, 0.03, 0.24, 0, 0.87 + b * 0.13, 0.26 - b * 0.25, '#e8c394');
        if (b) box(k, 'board', 1.7, 0.13, 0.02, 0, 0.8 + b * 0.13, 0.38 - b * 0.25, '#caa071');
        for (let a = 0; a < 12; a++)
          candle(
            -0.77 + a * 0.13,
            0.885 + b * 0.13,
            0.26 - b * 0.25 + r(-0.04, 0.04),
            b === 0 ? 0.034 : b === 1 ? 0.024 : 0.03,
            r(0.1, 0.2) + b * 0.05,
            wax[(a * 3 + b) % 4],
            (a * 5 + b * 3) % 4 === 0
          );
      }
      rod(k, 'board', [-0.88, 2.1, 0.1], [0.88, 2.1, 0.1], 0.012, C.pale, { sides: 5 });
      for (let j = 0; j < 14; j++) {
        /* tapers hung by the wick, two and two */
        const x = -0.78 + j * 0.12;
        for (const d of [-0.022, 0.022]) {
          rod(k, 'paint', [x + d, 1.66, 0.1 + d], [x + d, 1.98, 0.1 + d], 0.012, wax[j % 3], { sides: 6, r2: 0.007 });
          rod(k, 'paint', [x + d, 1.98, 0.1 + d], [x, 2.1, 0.1], 0.002, C.cream, { sides: 3 });
        }
      }
    },
    { near: 24, far: 90, cell: 0.13, drop: ['foliage'] }
  );
  F.define(
    'brazier',
    k => {
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3;
        rod(k, 'iron', [cos(a) * 0.42, 0, sin(a) * 0.42], [cos(a) * 0.22, 0.52, sin(a) * 0.22], 0.018);
      }
      for (const [y, r] of [
        [0.48, 0.2],
        [0.66, 0.29],
        [0.86, 0.36]
      ])
        k.add('iron', new THREE.TorusGeometry(r, 0.014, 5, 20), { m: placeAt(0, y, 0, { rx: PI / 2 }) });
      for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14;
        bend(
          k,
          'iron',
          [
            [cos(a) * 0.2, 0.47, sin(a) * 0.2],
            [cos(a) * 0.29, 0.66, sin(a) * 0.29],
            [cos(a) * 0.37, 0.9, sin(a) * 0.37]
          ],
          0.009,
          undefined,
          5,
          4
        );
      }
      disc(k, 0, 0.45, 0, 0.21, 0.03, '#2a2422', 14, 'iron');
      const r = rng(5);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        rod(
          k,
          'board',
          [cos(a) * 0.2, 0.52 + (i % 3) * 0.05, sin(a) * 0.2],
          [-cos(a) * 0.2, 0.66 + (i % 3) * 0.08, -sin(a) * 0.16],
          0.036,
          i % 2 ? '#4a3a30' : '#2b211c',
          { sides: 6 }
        );
      }
      for (let i = 0; i < 16; i++)
        k.add('ember', new THREE.IcosahedronGeometry(r(0.03, 0.055), 0), {
          m: placeAt(r(-0.17, 0.17), r(0.5, 0.7), r(-0.17, 0.17))
        });
    },
    { near: 34, far: 70 }
  );
  F.define(
    'barrel-table',
    k => {
      cask(k, 0.3, 0.98, C.oak);
      disc(k, 0, 0.98, 0, 0.43, 0.035, '#e3bd8b', 18, 'board');
      mug(k, 0.18, 1.015, 0.12, C.red, 0.4);
      mug(k, -0.16, 1.015, 0.2, '#efe2c4', 2);
      mug(k, -0.2, 1.015, -0.12, '#2f5f47', 4);
      k.at(placeAt(0.05, 1.015, -0.12), () => lantern(k, 0.28, { snow: false }));
      k.at(placeAt(0.24, 1.015, -0.1), () => {
        disc(k, 0, 0, 0, 0.075, 0.012, C.cream, 10);
        for (let j = 0; j < 3; j++)
          starCookie(k, cos(j * 2.1) * 0.03, 0.014 + j * 0.008, sin(j * 2.1) * 0.03, 0.034, DOUGH[j], j);
      });
    },
    { near: 26, far: 52, cell: 0.1 }
  );
  F.define(
    'log-seat',
    k => {
      k.at(placeAt(0, 0.3, 0, { rz: PI / 2 }), () =>
        k.add('board', new THREE.CylinderGeometry(0.2, 0.21, 1.5, 11, 1, true, PI * 1.06, PI * 1.6), {
          color: '#7d6a58',
          grain: 1
        })
      );
      box(k, 'board', 1.5, 0.03, 0.34, 0, 0.44, 0, '#f0cf9e', 0.01);
      for (const x of [-0.5, 0.5]) box(k, 'board', 0.16, 0.18, 0.44, x, 0.09, 0, C.dark, 0.02);
      k.add('paint', chamferBox(0.5, 0.03, 0.4, 0.01), { m: placeAt(0.36, 0.468, 0), color: '#8f2329' });
      for (const d of [-0.12, 0, 0.12])
        k.add('paint', chamferBox(0.5, 0.008, 0.03, 0.003), { m: placeAt(0.36, 0.486, d), color: C.cream });
      snow(k, 0.7, 0.34, 0.08, -0.4, 0.455, 0);
    },
    { near: 26, far: 50, cell: 0.1 }
  );
  F.define(
    'mast',
    k => {
      /* carries the strings of bulbs: 5 m, a painted spiral, a glass star */
      box(k, 'granite', 0.44, 0.2, 0.44, 0, 0.1, 0, undefined, 0.03);
      rod(k, 'board', [0, 0.1, 0], [0, 4.9, 0], 0.062, '#d9b48c', { sides: 8, r2: 0.045 });
      const p = [];
      for (let i = 0; i <= 44; i++) p.push([cos(i * 0.52) * 0.062, 0.6 + i * 0.09, sin(i * 0.52) * 0.062]);
      pineRope(k, p, { size: 0.13, step: 0.17, berries: 0.1, seed: 9 });
      ball(k, 'brass', 0, 4.94, 0, 0.07, undefined, [1, 1, 1], 8);
      k.at(placeAt(0, 5.24, 0), () => {
        for (let j = 0; j < 3; j++)
          k.add('lamp', new THREE.OctahedronGeometry(1, 0), {
            m: placeAt(0, 0, 0, { rz: (j * PI) / 3, s: [0.055, 0.24, 0.055] })
          });
        k.add('lamp', new THREE.OctahedronGeometry(1, 0), {
          m: placeAt(0, 0, 0, { rx: PI / 2, s: [0.055, 0.2, 0.055] })
        });
      });
      for (const s of [-1, 1]) bow(k, 0, 4.55, s * 0.07, 0.3, C.red, s < 0 ? PI : 0);
      snow(k, 0.42, 0.42, 0.09, 0, 0.2, 0, { n: 5 });
    },
    { near: 30, far: 120, cell: 0.12, drop: ['foliage'] }
  );
  F.define(
    'street-mast',
    k => {
      /* the plainer kind along the avenues */
      box(k, 'granite', 0.36, 0.16, 0.36, 0, 0.08, 0, undefined, 0.03);
      rod(k, 'board', [0, 0.1, 0], [0, 5.3, 0], 0.056, '#a98663', { sides: 8, r2: 0.04 });
      ball(k, 'brass', 0, 5.34, 0, 0.06, undefined, [1, 1, 1], 8);
      pineRope(
        k,
        [
          [0.06, 2.0, 0.02],
          [-0.03, 2.35, 0.06],
          [-0.05, 2.7, -0.04],
          [0.05, 3.05, -0.03],
          [0.02, 3.4, 0.06]
        ],
        { size: 0.15, bulbs: 0.24, seed: 4 }
      );
      k.at(placeAt(0, 4.3, 0), () => {
        for (const s of [-1, 1]) bow(k, 0, 0, s * 0.055, 0.32, C.red, s < 0 ? PI : 0);
      });
      snow(k, 0.34, 0.34, 0.08, 0, 0.16, 0, { n: 5 });
    },
    { near: 28, far: 110, cell: 0.12, drop: ['foliage'] }
  );
  F.define(
    'tree-seller',
    k => {
      /* small firs tied up for the way home, leaning on a rail */
      for (const s of [-1, 1]) {
        box(k, 'board', 0.09, 1.1, 0.09, s * 1.3, 0.55, 0, C.dark);
        box(k, 'board', 0.08, 0.08, 0.8, s * 1.3, 0.1, 0.1, C.dark);
      }
      box(k, 'board', 2.8, 0.08, 0.08, 0, 1.06, 0, C.oak);
      const r = rng(7);
      for (let j = 0; j < 5; j++) {
        const x = -1.05 + j * 0.52,
          h = r(1.5, 1.95);
        k.at(placeAt(x, 0.04, 0.4, { rx: -0.24, rz: r(-0.06, 0.06) }), () => {
          rod(k, 'board', [0, 0, 0], [0, h * 0.95, 0], 0.024, C.dark, { r2: 0.008, sides: 6 });
          const p = [];
          for (let i = 0; i <= 9; i++) p.push([0.03 * cos(i * 2), 0.24 + (h - 0.3) * (i / 9), 0.03 * sin(i * 2)]);
          pineRope(k, p, { size: 0.33 - 0.02 * j, step: 0.045, berries: 0, seed: j + 3 });
          for (const y of [0.35, 0.6])
            k.add('paint', new THREE.TorusGeometry(0.12, 0.007, 3, 10), {
              m: placeAt(0, h * y, 0, { rx: PI / 2 }),
              color: '#d8c49a'
            });
        });
      }
      k.add('snow', heap(1.6, 0.55, 0.16, 4, { rings: 4, n: 14 }));
    },
    { near: 26, far: 60, cell: 0.12 }
  );
}

/* ---------- the two things that turn ---------- */

/** a candle pyramid as tall as a house door and a half: three stages under a wind wheel */
const TIER = [
  [0.95, 1.5],
  [2.45, 1.14],
  [3.72, 0.78]
];
export function pyramidFrame(k) {
  const R = 1.95;
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * TAU) / 8;
    k.at(placeAt(sin(a) * R * 0.92, 0, cos(a) * R * 0.92, { ry: a }), () => {
      box(k, 'board', 1.5, 0.62, 0.07, 0, 0.33, 0, '#9c4238');
      for (const x of [-0.46, 0, 0.46])
        k.add('board', new THREE.CylinderGeometry(0.17, 0.17, 0.02, 10), {
          m: placeAt(x, 0.36, 0.036, { rx: PI / 2 }),
          color: '#f1d3a2'
        });
      box(k, 'board', 1.6, 0.09, 0.16, 0, 0.67, 0, '#f1d3a2');
      box(k, 'board', 1.58, 0.1, 0.12, 0, 0.05, 0.02, C.dark);
      snow(k, 1.4, 0.16, 0.06, 0, 0.71, 0.02, { n: 5 });
    });
    const b = (i * TAU) / 8;
    k.at(placeAt(0, 0, 0, { ry: b }), () => {
      bend(
        k,
        'board',
        [
          [0, 0.62, R * 0.98],
          [0, 0.72, R * 1.13],
          [0, 0.98, R * 1.18]
        ],
        0.035,
        '#f1d3a2',
        8,
        6
      );
      disc(k, 0, 0.98, R * 1.18, 0.1, 0.03, undefined, 12, 'brass');
      rod(k, 'paint', [0, 1.01, R * 1.18], [0, 1.5, R * 1.18], 0.046, '#f1e4c8', { sides: 9 });
      k.add('flame', new THREE.OctahedronGeometry(0.036, 0), { m: placeAt(0, 1.58, R * 1.18, { s: [1, 2.1, 1] }) });
    });
  }
  k.add('board', new THREE.CylinderGeometry(R * 0.94, R * 0.94, 0.05, 16), { m: placeAt(0, 0.7, 0), color: '#d9b082' });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * TAU) / 6,
      s = sin(a),
      c = cos(a);
    rod(k, 'board', [s * 1.72, 0.7, c * 1.72], [s * 1.42, 2.3, c * 1.42], 0.05, '#9c4238', { sides: 7, r2: 0.042 });
    rod(k, 'board', [s * 1.34, 2.3, c * 1.34], [s * 1.02, 3.58, c * 1.02], 0.045, '#2f5f47', { sides: 7, r2: 0.038 });
    rod(k, 'board', [s * 0.92, 3.58, c * 0.92], [s * 0.3, 4.72, c * 0.3], 0.038, '#9c4238', { sides: 6, r2: 0.03 });
  }
  for (const [y, r] of [
    [2.3, 1.5],
    [3.58, 1.12]
  ]) {
    k.add('board', new THREE.CylinderGeometry(r, r, 0.07, 18), { m: placeAt(0, y, 0), color: '#f1d3a2' });
    for (let i = 0; i < 18; i++) {
      const a = (i * TAU) / 18;
      k.add('board', new THREE.CylinderGeometry(0.07, 0.07, 0.025, 8), {
        m: placeAt(sin(a) * r, y - 0.05, cos(a) * r, { ry: a, rx: PI / 2 }),
        color: '#f1d3a2'
      });
      if (i % 2 === 0) bead(k, 'lamp', sin(a) * (r + 0.02), y + 0.06, cos(a) * (r + 0.02), 0.028);
    }
    const ring = [];
    for (let i = 0; i < 16; i++) ring.push([sin((i * TAU) / 16) * r, y + 0.05, cos((i * TAU) / 16) * r]);
    pineRope(k, ring, { size: 0.17, step: 0.09, closed: true, seed: y * 3 });
  }
  k.add('snow', heap(2.5, 2.5, 0.05, 3, { rings: 3, n: 18 }));
}
const robe = (k, x, y, z, h, c, head = '#e9b993', extra) => {
  turn(
    k,
    'paint',
    [
      [h * 0.2, 0],
      [h * 0.17, h * 0.3],
      [h * 0.1, h * 0.66],
      [0, h * 0.7]
    ],
    x,
    y,
    z,
    c,
    9
  );
  ball(k, 'paint', x, y + h * 0.82, z, h * 0.13, head, [1, 1.05, 1], 8);
  if (extra) extra();
};
export function pyramidRotor(k) {
  rod(k, 'board', [0, 0.7, 0], [0, 5.0, 0], 0.045, C.oak, { sides: 8 });
  for (const [y, r] of TIER)
    k.add('board', new THREE.CylinderGeometry(r, r, 0.045, 24), { m: placeAt(0, y - 0.03, 0), color: '#e6c08e' });
  const [t1, t2, t3] = TIER;
  /* below: shepherds and their sheep on the way */
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4,
      x = sin(a) * t1[1] * 0.68,
      z = cos(a) * t1[1] * 0.68;
    robe(k, x, t1[0], z, 0.82, ['#7a4a2c', '#4c6178', '#6d7a4c', '#8a3d34'][i], '#e9b993', () => {
      rod(k, 'board', [x + 0.17, t1[0], z], [x + 0.17, t1[0] + 0.92, z], 0.013, C.pale, { sides: 5 });
      ball(
        k,
        'paint',
        x,
        t1[0] + 0.72,
        z,
        0.115,
        ['#4a2f20', '#2c3b4c', '#444d30', '#53241f'][i],
        [1.06, 0.75, 1.06],
        8
      );
    });
    for (const [da, q] of [
      [0.55, 0.78],
      [0.95, 0.6]
    ]) {
      const sx = sin(a + da) * t1[1] * q,
        sz = cos(a + da) * t1[1] * q;
      ball(k, 'paint', sx, t1[0] + 0.2, sz, 0.13, '#efe7d8', [1.25, 0.95, 0.9], 8);
      ball(k, 'paint', sx + cos(a + da) * 0.17, t1[0] + 0.27, sz - sin(a + da) * 0.17, 0.06, '#3a2f2a', [1, 1, 1], 6);
      for (const [u, v] of [
        [-0.07, -0.05],
        [0.07, -0.05],
        [-0.07, 0.05],
        [0.07, 0.05]
      ])
        rod(k, 'paint', [sx + u, t1[0], sz + v], [sx + u, t1[0] + 0.12, sz + v], 0.015, '#3a2f2a', { sides: 4 });
    }
  }
  /* in the middle: singers with lanterns */
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      x = sin(a) * t2[1] * 0.68,
      z = cos(a) * t2[1] * 0.68;
    robe(k, x, t2[0], z, 0.68, ['#a3202a', '#efe2c4'][i & 1], '#e9b993', () => {
      k.add('paint', new THREE.ConeGeometry(0.08, 0.17, 8), {
        m: placeAt(x, t2[0] + 0.7, z),
        color: ['#efe2c4', '#a3202a'][i & 1]
      });
      k.add('lamp', new THREE.OctahedronGeometry(0.045, 0), {
        m: placeAt(x * 1.18, t2[0] + 0.32, z * 1.18, { s: [1, 1.4, 1] })
      });
    });
  }
  /* above: angels */
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + 0.4,
      x = sin(a) * t3[1] * 0.62,
      z = cos(a) * t3[1] * 0.62;
    robe(k, x, t3[0], z, 0.56, '#f3ead6', '#e9b993', () => {
      for (const s of [-1, 1])
        ball(
          k,
          'brass',
          x * 0.8 + cos(a) * s * 0.1,
          t3[0] + 0.36,
          z * 0.8 - sin(a) * s * 0.1,
          0.1,
          undefined,
          [0.9, 1.3, 0.35],
          7
        );
      k.add('brass', new THREE.TorusGeometry(0.06, 0.009, 4, 12), { m: placeAt(x, t3[0] + 0.56, z, { rx: PI / 2 }) });
    });
  }
  /* the wind wheel */
  k.at(placeAt(0, 5.0, 0), () => {
    rod(k, 'board', [0, -0.12, 0], [0, 0.12, 0], 0.2, '#9c4238', { sides: 12 });
    for (let i = 0; i < 16; i++)
      k.at(placeAt(0, 0, 0, { ry: (i * TAU) / 16 }), () => {
        rod(k, 'board', [0, 0, 0.18], [0, 0, 0.72], 0.016, C.oak, { sides: 5 });
        k.at(placeAt(0, 0, 1.36, { rz: 0.62 }), () => {
          const b = new Geo(),
            w = 0.27;
          for (const s of [-1, 1])
            b.quadFlat(
              [-0.07, s * 0.008, -0.74],
              [0.07, s * 0.008, -0.74],
              [w, s * 0.008, 0.68],
              [-w, s * 0.008, 0.68],
              [0, s, 0]
            );
          k.add('board', b, { color: i & 1 ? '#f1d3a2' : '#dcb583', grain: 2 });
        });
      });
    ball(k, 'brass', 0, 0.2, 0, 0.11);
    turn(
      k,
      'brass',
      [
        [0.03, 0.28],
        [0.05, 0.36],
        [0.015, 0.44],
        [0, 0.62]
      ],
      0,
      0,
      0
    );
  });
}

/** a children's roundabout, 5 m across. The frame stands still; the rest goes round */
export function carouselFrame(k) {
  k.add('board', new THREE.CylinderGeometry(2.75, 2.82, 0.14, 24), { m: placeAt(0, 0.07, 0), color: C.dark });
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * TAU) / 24;
    k.add('paint', chamferBox(0.71, 0.15, 0.04, 0.008), {
      m: placeAt(sin(a) * 2.79, 0.08, cos(a) * 2.79, { ry: a }),
      color: i & 1 ? '#efe2c4' : '#8f2329'
    });
  }
  k.add('snow', ridge(1.6, 0.5, 0.2, 5), { m: placeAt(2.1, 0, 2.1, { ry: -PI / 4 }) });
  k.add('snow', ridge(1.8, 0.5, 0.24, 9), { m: placeAt(-2.2, 0, 2.0, { ry: PI / 4 }) });
}
export function carouselRotor(k) {
  const N = 12,
    R = 2.55,
    Y = 3.05;
  k.add('board', new THREE.CylinderGeometry(2.62, 2.62, 0.08, 24), { m: placeAt(0, 0.19, 0), color: '#e3bd8b' });
  /* drum: painted panels with little mirrors */
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * TAU) / 8;
    k.at(placeAt(sin(a) * 0.62, 0, cos(a) * 0.62, { ry: a }), () => {
      box(k, 'paint', 0.52, 2.7, 0.05, 0, 1.58, 0, i & 1 ? '#efe2c4' : '#31517e');
      box(k, 'brass', 0.54, 0.05, 0.08, 0, 0.62, 0, undefined, 0.01);
      box(k, 'brass', 0.54, 0.05, 0.08, 0, 2.5, 0, undefined, 0.01);
      k.add('bauble', new THREE.CylinderGeometry(0.17, 0.17, 0.02, 14), {
        m: placeAt(0, 1.62, 0.03, { rx: PI / 2, s: [1, 1, 1.5] }),
        color: '#dfe8f2'
      });
      k.add('brass', new THREE.TorusGeometry(0.18, 0.018, 5, 18), { m: placeAt(0, 1.62, 0.035, { s: [1, 1.5, 1] }) });
    });
  }
  /* striped tent with a scalloped edge */
  for (let i = 0; i < N; i++) {
    const a = (i * TAU) / N,
      b = ((i + 1) * TAU) / N,
      m = (a + b) / 2,
      c = i & 1 ? '#efe2c4' : '#9a232b',
      p = (q, r, y) => [sin(q) * r, y, cos(q) * r],
      g = new Geo(),
      out = [sin(m), 0.9, cos(m)];
    g.quadFlat(p(a, R + 0.14, Y), p(b, R + 0.14, Y), p(b, 1.2, Y + 0.72), p(a, 1.2, Y + 0.72), out);
    g.quadFlat(p(a, 1.2, Y + 0.72), p(b, 1.2, Y + 0.72), p(b, 0.12, Y + 1.5), p(a, 0.12, Y + 1.5), out);
    g.quadFlat(p(a, R + 0.12, Y - 0.02), p(b, R + 0.12, Y - 0.02), p(b, 0.6, Y + 0.3), p(a, 0.6, Y + 0.3), [0, -1, 0]);
    k.add('paint', g, { color: c });
    k.at(placeAt(sin(m) * (R + 0.1), Y - 0.08, cos(m) * (R + 0.1), { ry: m }), () => {
      box(k, 'paint', 1.34, 0.24, 0.04, 0, 0, 0, c, 0.01);
      for (const x of [-0.44, 0, 0.44])
        k.add('paint', new THREE.CylinderGeometry(0.22, 0.22, 0.03, 9, 1, false, PI, PI), {
          m: placeAt(x, -0.12, 0, { rx: -PI / 2 }),
          color: i & 1 ? '#9a232b' : '#efe2c4'
        });
      box(k, 'brass', 1.36, 0.035, 0.07, 0, 0.13, 0, undefined, 0.008);
      for (let j = 0; j < 5; j++) bead(k, 'lamp', -0.54 + j * 0.27, 0.0, 0.035, 0.034);
    });
    k.at(placeAt(0, 0, 0, { ry: m }), () =>
      k.add('snow', pad(0.95, 0.9, 0.1, 5), { m: placeAt(0, Y + 0.4, 1.86, { rx: 0.49 }) })
    );
  }
  ball(k, 'brass', 0, Y + 1.56, 0, 0.14);
  k.add('snow', pad(0.8, 0.8, 0.16, 6), { m: placeAt(0, Y + 1.3, 0) });
  k.at(placeAt(0, Y + 1.95, 0), () => {
    for (let j = 0; j < 4; j++)
      k.add('lamp', new THREE.OctahedronGeometry(1, 0), {
        m: placeAt(0, 0, 0, { rz: (j * PI) / 4, s: [0.05, j & 1 ? 0.2 : 0.32, 0.05] })
      });
  });
}
/** one horse on its pole, nose along +x, feet hanging at y ≈ 0.25; its coat takes the instance colour */
export function carouselHorse(k) {
  const c = '#ffffff',
    dark = '#4a3a34';
  rod(k, 'brass', [0, -0.35, 0], [0, 2.6, 0], 0.022, undefined, { sides: 7 });
  ball(k, 'paint', 0, 0.72, 0, 0.17, c, [1.75, 0.95, 0.88], 12);
  ball(k, 'paint', 0.2, 0.75, 0, 0.16, c, [1, 1.05, 0.9], 10);
  ball(k, 'paint', -0.22, 0.75, 0, 0.165, c, [1, 1, 0.95], 10);
  rod(k, 'paint', [0.24, 0.76, 0], [0.44, 1.12, 0], 0.115, c, { sides: 9, r2: 0.072 });
  ball(k, 'paint', 0.47, 1.14, 0, 0.082, c, [1.1, 1, 0.85], 9);
  rod(k, 'paint', [0.48, 1.14, 0], [0.66, 1.0, 0], 0.07, c, { sides: 8, r2: 0.046 });
  ball(k, 'paint', 0.67, 0.995, 0, 0.05, c, [1.1, 0.95, 1], 8);
  for (const s of [-1, 1]) {
    k.add('paint', new THREE.ConeGeometry(0.024, 0.09, 5), { m: placeAt(0.43, 1.25, s * 0.04), color: c });
    bead(k, 'paint', 0.53, 1.15, s * 0.068, 0.014, C.black);
    const leg = (x, a, b) => {
      rod(k, 'paint', [x, 0.66, s * 0.085], [x + a, 0.42, s * 0.09], 0.055, c, { sides: 7, r2: 0.034 });
      rod(k, 'paint', [x + a, 0.42, s * 0.09], [x + a + b, 0.2, s * 0.09], 0.032, c, { sides: 6, r2: 0.026 });
      rod(k, 'paint', [x + a + b, 0.21, s * 0.09], [x + a + b * 1.15, 0.15, s * 0.09], 0.034, dark, {
        sides: 6,
        r2: 0.04
      });
    };
    leg(0.22, s > 0 ? 0.2 : 0.12, s > 0 ? -0.1 : 0.06);
    leg(-0.24, s > 0 ? -0.1 : -0.16, s > 0 ? -0.12 : -0.04);
    bend(
      k,
      'paint',
      [
        [0.64, 1.02, s * 0.05],
        [0.46, 1.0, s * 0.09],
        [0.1, 0.9, s * 0.09]
      ],
      0.008,
      C.red,
      8,
      3
    );
  }
  for (let i = 0; i < 7; i++)
    ball(k, 'paint', 0.41 - i * 0.034, 1.23 - i * 0.062, 0, 0.05, '#d9b26a', [0.75, 1, 0.7], 6);
  bend(
    k,
    'paint',
    [
      [-0.36, 0.82, 0],
      [-0.5, 0.78, 0],
      [-0.56, 0.58, 0],
      [-0.52, 0.38, 0]
    ],
    0.045,
    '#d9b26a',
    8,
    6
  );
  ball(k, 'paint', -0.02, 0.845, 0, 0.12, C.red, [1.3, 0.5, 1.12], 9);
  ball(k, 'paint', -0.02, 0.8, 0, 0.165, '#31517e', [1.12, 0.62, 0.98], 9);
  k.add('brass', new THREE.TorusGeometry(0.155, 0.012, 4, 16), {
    m: placeAt(0.16, 0.74, 0, { ry: PI / 2, s: [0.92, 1.05, 1] })
  });
}
/** hanging cable between two points with its bulbs; returns where they hang */
export function bulbString(k, a, b, o = {}) {
  const n = 14,
    sag = o.sag ?? Math.hypot(b[0] - a[0], b[2] - a[2]) * 0.09,
    at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)],
    pts = [];
  for (let i = 0; i <= n; i++) pts.push(at(i / n));
  k.add(
    'iron',
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, 0.011, 3),
    { color: '#5a5a60' }
  );
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    m = o.count ?? Math.round(L / (o.step || 0.55)),
    out = [];
  for (let i = 0; i < m; i++) {
    const p = at((i + 0.5) / m);
    box(k, 'iron', 0.022, 0.05, 0.022, p[0], p[1] - 0.03, p[2], '#3a3a40', 0.002);
    k.add('lamp', new THREE.OctahedronGeometry(0.042, 0), { m: placeAt(p[0], p[1] - 0.09, p[2], { s: [1, 1.3, 1] }) });
    out.push([p[0], p[1] - 0.09, p[2]]);
  }
  return out;
}
