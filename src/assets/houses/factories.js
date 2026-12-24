import * as THREE from 'three';
import { ChristmasAssets } from '../registry.js';
import {
  Kit,
  TAU,
  basis,
  bezierPts,
  chamferBox,
  clamp,
  extrude,
  fbm3,
  foilPts,
  frustum,
  gableSnow,
  hash2,
  lathe,
  lerp,
  part,
  pillow,
  placeAt,
  rectProfile,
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
import { Nav } from '../core/navigation.js';
import { registerFactories } from '../core/runtime.js';
import { lanternPart } from '../parts/facade.js';
import {
  assemble,
  bowedPath,
  brickArch,
  casement,
  chimney,
  doorLeaf,
  dormer,
  dormerCut,
  drift,
  facadeFrame,
  fachwerk,
  flowerBox,
  gableRoof,
  icicles,
  opening,
  plinth,
  quoins,
  railing,
  shutter,
  steps,
  stringCourse,
  tileField,
  timberBeam,
  wallWithOpenings
} from './facades.js';
import { roomsBellGable, roomsCorner, roomsFachwerk, roomsStepGable } from './rooms.js';
const { PI, sin, cos, tan, abs, min, floor, hypot } = Math;

/* ---------- House factories ---------- */
const houseKits = (pivot, n) => {
  const W = new Kit(),
    R = new Kit(),
    RI = new Kit(),
    D = new Kit(),
    I = Array.from({ length: n }, () => new Kit());
  R.m = placeAt(-pivot[0], -pivot[1], -pivot[2]);
  RI.m = R.m.clone();
  RI.indoor = true;
  for (const k of I) k.indoor = true;
  W.log = [];
  return { W, R, RI, I, D, pivot, nav: new Nav() };
};
const roofHeight = (P, x) => {
  for (let i = 0; i < P.length - 1; i++)
    if (x >= P[i][0] && x <= P[i + 1][0]) return lerp(P[i][1], P[i + 1][1], (x - P[i][0]) / (P[i + 1][0] - P[i][0]));
  return P[0][1];
};

/** gable outline that sits just under a roof profile */
const gableOutline = (P, hw, y0, drop = 0.16) => {
  const top = P.filter(p => abs(p[0]) < hw).map(p => [p[0], p[1] - y0 - drop * 1.3]);
  return [[-hw, 0], [-hw, roofHeight(P, -hw) - y0 - drop], ...top, [hw, roofHeight(P, hw) - y0 - drop], [hw, 0]];
};
const joistPart = () =>
  part('joist', k => {
    const pts = [
      [-0.1, 0],
      [-0.1, 0.2],
      [0.44, 0.2],
      [0.5, 0.15],
      [0.5, 0.1],
      [0.42, 0.05],
      [0.36, 0]
    ];
    k.add('timber', extrude(pts, [], 0.17, 0.012), { m: placeAt(0.085, 0, 0, { ry: -PI / 2 }), uv: 'keep' });
  });
const corbelPart = () =>
  part('knagge', k => {
    const p = bezierPts(
      [0, 0],
      [
        [
          [0.04, 0.22],
          [0.1, 0.3],
          [0.2, 0.36]
        ],
        [
          [0.28, 0.4],
          [0.26, 0.5],
          [0.4, 0.54]
        ]
      ],
      5
    );
    k.add('timber', extrude([...p, [0.4, 0.62], [0, 0.62]], [], 0.17, 0.014), {
      m: placeAt(0.085, 0, 0, { ry: -PI / 2 }),
      uv: 'keep'
    });
    for (const [y, q] of [
      [0.2, 0.12],
      [0.42, 0.3]
    ])
      k.add('timber', chamferBox(0.2, 0.035, 0.05, 0.008), { m: placeAt(0, y, q), uv: 'box', color: '#c9a45c' });
  });

/* A · Franconian gable-front Fachwerkhaus */
/** Franconian half-timbered gable house, 4 storeys, straight stairs. 9.7 m wide, 15 m tall. */
function createFachwerkGable() {
  const pivot = [-4.4, 8.4, 0],
    K = houseKits(pivot, 4),
    { W, R, D, nav } = K,
    cream = '#f3e6c8',
    tc = ['#8e3f2a', '#9c4a30', '#74301f', '#a5583a', '#6b3026', '#8a4632'];
  // storey boxes: [width, front z, back z, base y, height] — each upper floor jetties out
  const S0 = [7.2, 4.4, -4.5, 0, 3.1],
    S1 = [7.5, 4.82, -4.6, 3.1, 2.7],
    S2 = [7.8, 5.2, -4.7, 5.8, 2.6],
    t = 0.24;
  // ground floor: rubble masonry with dressed sandstone openings
  const dO = { x: 0, y: 0.34, w: 1.4, h: 2.35, rise: 0.7 },
    wO = [-2.25, 2.25].map(x => ({ x, y: 1.2, w: 1.15, h: 1.3, rise: 0.16 })),
    surround = (k, o, s = 0.17) =>
      k.add(
        'trim',
        sweep(
          [
            [s, -0.03],
            [s, 0.03],
            [s - 0.02, 0.05],
            [0.05, 0.05],
            [0.02, 0.03],
            [-0.005, 0.03],
            [-0.005, -0.2]
          ],
          opening(o),
          {}
        ),
        {}
      );
  W.at(facadeFrame('front', ...S0.slice(0, 4)), () => {
    wallWithOpenings(W, rectPts(0, 0, S0[0], S0[4]), [opening(dO), ...wO.map(opening)], 0.34, 'rubble');
    [dO, ...wO].forEach(o => surround(W, o));
    wO.forEach((o, i) =>
      W.at(placeAt(o.x, o.y), () => {
        casement(W, { ...o, rows: 3, cell: i ? 2 : 0, color: '#e8dcc4' });
        for (const s of [-1, 1])
          shutter(W, s, s * (o.w / 2 + 0.18), 0.0, 0.52, 1.2, {
            color: '#2f5a48',
            style: 'heart',
            angle: 0.12 + i * 0.07
          });
        flowerBox(W, 1.2);
      })
    );
    W.add('trim', chamferBox(0.3, 0.34, 0.16, 0.03), { m: placeAt(0, dO.y + dO.h + 0.08, 0.0) });
    W.put(lanternPart(), placeAt(-1.12, 2.35, 0.02));
    W.add('paint', extrude(foilPts(0, 0, 0.22, 8, 0, 4, 0.3), [], 0.03, 0.006), {
      m: placeAt(1.12, 2.35, 0.03),
      color: '#2c4a6b'
    });
  });
  for (const sd of ['left', 'right'])
    W.at(facadeFrame(sd, ...S0.slice(0, 4)), () => {
      const L = S0[1] - S0[2] - 0.68,
        o = [-2.2, 2.2].map(x => ({ x, y: 1.25, w: 1, h: 1.15, rise: 0.14 }));
      wallWithOpenings(W, rectPts(0, 0, L, S0[4]), o.map(opening), 0.34, 'rubble');
      o.forEach((q, i) => {
        surround(W, q, 0.14);
        W.at(placeAt(q.x, q.y), () =>
          casement(W, { ...q, rows: 3, cell: (i + (sd === 'left' ? 3 : 5)) % 8, color: '#e8dcc4' })
        );
      });
    });
  W.at(facadeFrame('back', ...S0.slice(0, 4)), () => {
    const o = { x: 1.4, y: 1.3, w: 1, h: 1.1, rise: 0.14 };
    wallWithOpenings(W, rectPts(0, 0, S0[0], S0[4]), [opening(o)], 0.34, 'rubble');
    surround(W, o, 0.14);
    W.at(placeAt(o.x, o.y), () => casement(W, { ...o, cell: 4 }));
  });
  W.at(facadeFrame('left', ...S0.slice(0, 4)), () => drift(W, 8.9, 1, 0.42, 2));
  W.at(facadeFrame('right', ...S0.slice(0, 4)), () => drift(W, 8.9, 1, 0.42, 7));
  for (const s of [-1, 1]) W.at(placeAt(s * 2.75, 0, S0[1] + 0.02), () => drift(W, 1.9, 0.5, 0.24, 11 + s));
  for (const sx of [-1, 1])
    for (const [z, f] of [
      [S0[1], 1],
      [S0[2], -1]
    ])
      for (let i = 0; i < 8; i++) {
        const a = i & 1;
        W.add('trim', chamferBox(a ? 0.38 : 0.58, 0.37, a ? 0.58 : 0.38, 0.03), {
          m: placeAt(sx * (S0[0] / 2 - (a ? 0.16 : 0.26)), 0.19 + i * 0.385, z - f * (a ? 0.26 : 0.16)),
          color: [lerp(0.82, 1, hash2(i, sx)), lerp(0.8, 0.96, hash2(i, sx)), lerp(0.76, 0.9, hash2(i, sx))]
        });
      }
  // jetties: joist ends, brackets, soffits
  const jetty = (A, B) => {
    const y = B[3];
    W.add('board', chamferBox(B[0] - 0.06, 0.07, B[1] - A[1] + 0.3, 0.01), {
      m: placeAt(0, y - 0.0, (A[1] + B[1]) / 2 - 0.13)
    });
    for (const s of [-1, 1])
      W.add('board', chamferBox((B[0] - A[0]) / 2 + 0.2, 0.07, B[1] - B[2], 0.01), {
        m: placeAt((s * (A[0] + B[0])) / 4 - s * 0.06, y - 0.001, (B[1] + B[2]) / 2)
      });
    for (let i = 0; i < 13; i++)
      W.put(joistPart(), placeAt(lerp(-B[0] / 2 + 0.14, B[0] / 2 - 0.14, i / 12), y - 0.19, A[1] - 0.02));
    for (const x of A === S0 ? [-3.5, -3.06, 3.06, 3.5] : [-3.65, -2.55, 2.55, 3.65])
      W.put(corbelPart(), placeAt(x, y - 0.8, A[1] + 0.0, { s: [1, 1, (B[1] - A[1]) / 0.4] }));
  };
  jetty(S0, S1);
  jetty(S1, S2);
  // upper floors: braced oak frame with lime-plastered panels
  const sh = { color: '#2f5a48', style: 'heart', angle: 0.13 },
    fw = (S, side, spec) =>
      W.at(facadeFrame(side, S[0], S[1], S[2], S[3]), () =>
        fachwerk(W, side === 'front' || side === 'back' ? S[0] : S[1] - S[2] - 2 * t, S[4], { color: cream, ...spec })
      );
  fw(S1, 'front', {
    posts: [-3.75, -2.55, -1.25, 0, 1.25, 2.55, 3.75],
    mann: [0, 6],
    bays: [
      { t: 'p' },
      { t: 'win', cell: 1, sill: 1, h: 1.28, u: 'curve', rows: 3, box: true },
      { t: 'win', cell: 5, sill: 1, h: 1.28, u: 'diamond', rows: 3 },
      { t: 'win', cell: 3, sill: 1, h: 1.28, u: 'diamond', rows: 3 },
      { t: 'win', cell: 6, sill: 1, h: 1.28, u: 'curve', rows: 3, box: true },
      { t: 'p' }
    ]
  });
  fw(S2, 'front', {
    posts: [-3.9, -2.7, -1.5, -0.5, 0.5, 1.5, 2.7, 3.9],
    mann: [0, 2, 5, 7],
    bays: [
      { t: 'p' },
      { t: 'p' },
      { t: 'win', cell: 4, sill: 0.95, h: 1.22, u: 'x', rows: 3 },
      { t: 'win', cell: 7, sill: 0.95, h: 1.22, u: 'curve', rows: 3 },
      { t: 'win', cell: 2, sill: 0.95, h: 1.22, u: 'x', rows: 3 },
      { t: 'p' },
      { t: 'p' }
    ].map((b, i) => (i === 0 || i === 6 ? { t: 'p' } : b))
  });
  for (const [S, sd, c] of [
    [S1, 'left', 0],
    [S1, 'right', 3],
    [S2, 'left', 6],
    [S2, 'right', 1]
  ]) {
    const L = (S[1] - S[2] - 2 * t) / 2;
    fw(S, sd, {
      posts: [-L, -L + 1.4, -1.35, -0.1, 1.15, L - 1.5, L],
      mann: [0, 6],
      bays: [
        { t: 'p' },
        { t: 'win', cell: c, w: 1.1, sill: 0.98, h: 1.2, u: 'curve', rows: 3 },
        { t: '/', c: 0.1 },
        { t: '\\', c: 0.1 },
        { t: 'win', cell: c + 2, w: 1.1, sill: 0.98, h: 1.2, u: 'curve', rows: 3 },
        { t: 'p' }
      ]
    });
  }
  for (const S of [S1, S2])
    fw(S, 'back', {
      posts: [-S[0] / 2, -2.3, -0.8, 0.8, 2.3, S[0] / 2],
      mann: [0, 5],
      bays: [
        { t: 'p' },
        { t: 'x', c: 0.12 },
        { t: 'win', w: 1.1, cell: 4, u: 'x', rows: 3 },
        { t: 'x', c: 0.12 },
        { t: 'p' }
      ]
    });
  // roof with bell-cast eaves, front/back gables stay with the walls
  const P = [
      [-4.62, 8.0],
      [-3.35, 9.25],
      [0, 13.95],
      [3.35, 9.25],
      [4.62, 8.0]
    ],
    g0 = 8.4,
    zf = 5.42,
    zb = -4.7;
  for (const back of [0, 1])
    W.at(back ? placeAt(0, g0, zb, { ry: PI }) : placeAt(0, g0, zf), () => {
      const wins = back
          ? [{ x: 0, y: 0.9, w: 0.9, h: 1.1 }]
          : [
              { x: -1.0, y: 0.72, w: 0.82, h: 1.15, cell: 1 },
              { x: 0, y: 0.72, w: 0.82, h: 1.15, cell: 0 },
              { x: 1.0, y: 0.72, w: 0.82, h: 1.15, cell: 3 },
              { x: 0, y: 2.85, w: 0.78, h: 0.95, cell: 6 }
            ],
        yy = x => roofHeight(P, x) - g0 - 0.24;
      wallWithOpenings(W, gableOutline(P, 3.9, g0), wins.map(opening), 0.24, 'plaster', { color: cream });
      timberBeam(
        W,
        [
          [-3.9, 0.1],
          [3.9, 0.1]
        ],
        0.24,
        0.075
      );
      timberBeam(
        W,
        [
          [-2.45, 2.25],
          [2.45, 2.25]
        ],
        0.19,
        0.056
      );
      timberBeam(
        W,
        [
          [-1.02, 4.22],
          [1.02, 4.22]
        ],
        0.16,
        0.05
      );
      for (const s of [-1, 1]) {
        timberBeam(
          W,
          [
            [s * 3.82, yy(3.82)],
            [s * 3.3, yy(3.3) - 0.04],
            [s * 0.05, yy(0) - 0.16]
          ],
          0.2,
          0.064
        );
        for (const x of [0.5, 1.5, 2.5])
          timberBeam(
            W,
            [
              [s * x, 0.2],
              [s * x, min(yy(x), 2.25)]
            ],
            0.17,
            0.05
          );
        timberBeam(W, bowedPath([s * 2.42, 2.0], [s * 1.6, 0.24], s * -0.1), 0.15, 0.038);
        timberBeam(W, bowedPath([s * 3.2, 0.26], [s * 2.58, 1.02], s * 0.05), 0.14, 0.038);
        timberBeam(
          W,
          [
            [s * 0.5, 2.3],
            [s * 0.5, 4.2]
          ],
          0.16,
          0.05
        );
        timberBeam(W, bowedPath([s * 1.55, 2.36], [s * 0.6, 3.4], s * 0.1), 0.14, 0.038);
        timberBeam(W, bowedPath([s * 0.06, 4.3], [s * 0.52, 4.75], 0), 0.1, 0.036);
        timberBeam(W, bowedPath([s * 0.44, 2.35], [s * 0.02, 2.72], 0), 0.09, 0.036);
      }
      timberBeam(
        W,
        [
          [0, 4.26],
          [0, 5.2]
        ],
        0.15,
        0.05
      );
      for (const x of [-1, 0, 1])
        for (const s of [-1, 1])
          timberBeam(
            W,
            [
              [x - s * 0.4, 0.24],
              [x + s * 0.4, 0.62]
            ],
            0.09,
            s > 0 ? 0.034 : 0.04
          );
      wins.forEach(o =>
        W.at(placeAt(o.x, o.y), () => {
          casement(W, { ...o, rows: 3, sill: 'board' });
          if (o.y > 2) for (const s of [-1, 1]) shutter(W, s, s * (o.w / 2 + 0.02), 0, 0.38, 0.94, sh);
        })
      );
    });
  W.add('board', chamferBox(7.8, 0.1, zf - S2[1] + 0.3, 0.01), { m: placeAt(0, 8.4, (zf + S2[1]) / 2 - 0.1) });
  for (let i = 0; i < 13; i++) W.put(joistPart(), placeAt(lerp(-3.75, 3.75, i / 12), 8.2, S2[1] - 0.14));
  const dc = [-1, 1].flatMap(s => [2.3, -1.6].map(z => dormerCut(s, z, roofHeight(P, 3.05) - 0.06, 1.45, 1.45)));
  gableRoof(R, {
    profile: P,
    z0: zb - 0.42,
    z1: zf + 0.45,
    kind: 'biber',
    colors: tc,
    verge: true,
    T: 0.34,
    seed: 4,
    retreat: 0.5,
    ice: 0.75,
    cuts: dc
  });
  for (const s of [-1, 1])
    for (const z of [2.3, -1.6])
      R.at(placeAt(s * 3.05, roofHeight(P, 3.05) - 0.06, z, { ry: (s * PI) / 2 }), () =>
        dormer(R, {
          w: 1.45,
          h: 1.45,
          rise: 0.9,
          tanS: 1.4,
          color: cream,
          frame: '#e8dcc4',
          colors: tc,
          win: { cell: z > 0 ? 5 : 2 },
          seed: 5 + z
        })
      );
  const smoke = [
    chimney(R, 1.35, 11.0, -2.9, { h: 3.5, w: 0.95, d: 0.7, flash: 1.1 }),
    chimney(R, -1.5, 11.0, 0.6, { h: 3.0, w: 0.7, d: 0.6, pots: 1, flash: 0.85 })
  ];
  // finial, steps, interior, door
  R.add(
    'timber',
    lathe(
      [
        [0, 0],
        [0.07, 0],
        [0.07, 0.3],
        [0.11, 0.34],
        [0.05, 0.42],
        [0.12, 0.56],
        [0.03, 0.74],
        [0, 0.86]
      ],
      10
    ),
    {
      m: placeAt(0, 13.75, zf + 0.4),
      uv: 'box'
    }
  );
  W.at(placeAt(0, 0, S0[1] - 0.04), () => steps(W, 2.3, 2, 0.17, 0.34, { flare: 0.5 }));
  W.add('trim', chamferBox(1.5, 0.34, 0.5, 0.02), { m: placeAt(0, 0.17, S0[1] - 0.2) });
  nav.floor(0, [-1.6, 1.6, 4.36, 4.76], 0.34, 'stoop');
  nav.ramp(-1, 0, [0, 0, 5.42], [0, 0.34, 4.74], 2.6, { type: 'stoop' });
  const rooms = roomsFachwerk(K, P, dc, [zb + 0.26, zf - 0.26]);
  doorLeaf(D, 1.34, 2.3, { style: 'plank', color: '#5b3420', rise: 0.67 });
  return assemble('fachwerk-gable', 'Fachwerk gable house', {
    ...K,
    ...rooms,
    cuts: [2.9, 5.6, 8.18],
    axis: ['z', 1],
    doorAt: [-0.67, 0.36, S0[1] - 0.16],
    smoke,
    anchors: { entrance: [0, 0, 5.6], interior: [0, 0.34, 0] },
    foot: [9.3, 10.9],
    height: 14.9
  });
}

/* shared Dutch facade pieces */
function hoist(k, y, z, o = {}) {
  // projecting beam with sheave, rope and hook
  k.add('timber', chamferBox(0.2, 0.24, 1.75, 0.02), { m: placeAt(0, y, z + 0.35), uv: 'box' });
  k.add(
    'lead',
    extrude(
      [
        [-0.2, 0],
        [0, 0.12],
        [0.2, 0]
      ],
      [],
      1.2
    ),
    { m: placeAt(0, y + 0.12, z + 0.03) }
  );
  k.add('snow', pillow(0.36, 1.1, 0.12), { m: placeAt(0, y + 0.17, z + 0.64) });
  const X = z + 1.02;
  k.add('iron', new THREE.TorusGeometry(0.1, 0.022, 6, 18), { m: placeAt(0, y - 0.26, X, { ry: PI / 2 }) });
  k.add('iron', chamferBox(0.035, 0.24, 0.06, 0.006), { m: placeAt(0.05, y - 0.2, X) });
  k.add('iron', chamferBox(0.035, 0.24, 0.06, 0.006), { m: placeAt(-0.05, y - 0.2, X) });
  const L = o.drop || 2.4;
  k.add(
    'paint',
    tube(
      [
        [0, y - 0.28, X + 0.1],
        [0.01, y - 0.28 - L * 0.5, X + 0.11],
        [0, y - 0.28 - L, X + 0.1]
      ],
      0.016,
      10,
      5
    ),
    {
      color: '#a68f68'
    }
  );
  k.add(
    'paint',
    tube(
      [
        [0, y - 0.28, X - 0.1],
        [-0.05, y - 1.4, X - 0.16],
        [-0.02, y - 2.1, z + 0.16],
        [0, y - 2.3, z + 0.1]
      ],
      0.016,
      16,
      5
    ),
    {
      color: '#a68f68'
    }
  );
  k.add(
    'iron',
    tube(
      [
        [0, y - 0.3 - L, X + 0.1],
        [0, y - 0.42 - L, X + 0.1],
        [0.06, y - 0.5 - L, X + 0.1],
        [0, y - 0.57 - L, X + 0.1],
        [-0.06, y - 0.5 - L, X + 0.1]
      ],
      0.016,
      18,
      6
    )
  );
  return [0, y - 0.5 - L, X + 0.1];
}

/** iron wall anchors — the date-like ties on canal-house facades */
const wallTiePart = () =>
  part('tie', k => {
    k.add('iron', chamferBox(0.035, 0.5, 0.03, 0.008), { m: placeAt(0, 0, 0.02) });
    for (const s of [-1, 1]) {
      k.add(
        'iron',
        tube(
          Array.from({ length: 10 }, (_, i) => {
            const a = i * 0.5,
              q = 0.075 * (1 - i / 13);
            return [sin(a) * q, s * (0.25 + 0.075 - cos(a) * q), 0.02];
          }),
          0.012,
          18,
          5
        )
      );
    }
  });

/* B · Amsterdam step-gable (trapgevel) */
/** Amsterdam step-gable canal house (trapgevel), 4 storeys, winding stair round one newel, hoist beam. 7.7 m wide, 14.9 m tall. */
function createStepGable() {
  const pivot = [-2.75, 7.5, 0],
    K = houseKits(pivot, 4),
    { W, R, D, nav } = K,
    HW = 2.8,
    zf = 5,
    zb = -5,
    t = 0.3,
    tc = ['#b4552f', '#a34726', '#c1633a', '#8f3c20', '#ad5a38'];
  const eave = 8.2,
    n = 5,
    outline = [
      [-HW, 0],
      [-HW, eave]
    ];
  const stepX = 0.46,
    stepY = 1.2,
    st = [];
  for (let i = 0; i < n; i++) {
    const x = HW - i * stepX,
      y = eave + i * stepY;
    st.push([x, y]);
    outline.push([-x, y], [-(x - stepX), y]);
  }
  const topX = HW - n * stepX,
    topY = eave + (n - 1) * stepY + 0.95;
  outline.push([-topX, topY], [topX, topY]);
  for (let i = n - 1; i >= 0; i--) {
    const x = HW - i * stepX,
      y = eave + i * stepY;
    outline.push([x - stepX, y], [x, y]);
  }
  outline.push([HW, 0]);
  const clean = outline.filter((p, i) => i === 0 || hypot(p[0] - outline[i - 1][0], p[1] - outline[i - 1][1]) > 1e-4);
  const dO = { x: -1.62, y: 0.78, w: 1.12, h: 2.75, rise: 0.0 },
    gw = [
      { x: 0.18, y: 1.5, w: 1.05, h: 2.05, cell: 0 },
      { x: 1.72, y: 1.5, w: 1.05, h: 2.05, cell: 3 }
    ],
    f1 = [-1.72, 0, 1.72].map((x, i) => ({ x, y: 5.0, w: 1.08, h: 1.95, cell: [1, 5, 2][i] })),
    g1 = [-1.35, 1.35].map((x, i) => ({ x, y: 8.35, w: 0.72, h: 1.1, rise: 0.1, cell: 6 - i })),
    ld = { x: 0, y: 8.05, w: 0.98, h: 1.85, rise: 0.16 },
    g2 = { x: 0, y: 11.05, w: 0.72, h: 1.1, rise: 0.36, cell: 4 },
    all = [dO, ...gw, ...f1, ...g1, ld, g2];
  W.at(placeAt(0, 0, zf), () => {
    wallWithOpenings(W, clean, all.map(opening), t, 'brick');
    plinth(W, 5.62, 0.78, 3);
    for (const y of [4.42, 4.72, 7.35]) stringCourse(W, 5.66, y, { h: 0.13 });
    stringCourse(W, 5.7, 7.68, { h: 0.2, out: 0.05 });
    for (const y of [2.2, 2.95, 5.45, 6.25]) stringCourse(W, 5.62, y, { h: 0.1, out: -0.028 });
    stringCourse(W, 3.6, 10.36, { h: 0.12 });
    stringCourse(W, 1.9, 12.55, { h: 0.12 });
    const tall = (o, hot) => {
      W.at(placeAt(o.x, o.y), () => {
        casement(W, { ...o, transom: o.h * 0.54, rows: 3, topRows: 4, cols: 2, color: '#f1ead9' });
        quoins(W, o.w, o.h, { n: 4 });
        if (hot)
          for (const s of [-1, 1])
            shutter(W, s, s * (o.w / 2 + 0.03), 0.02, 0.34, o.h * 0.5, {
              style: 'hourglass',
              angle: 0.1,
              color: '#1f4a3a',
              hot: '#a22a22'
            });
      });
      W.at(placeAt(o.x, 0), () => brickArch(W, o.w + 0.1, o.y + o.h, 0.13, { stone: true, color: '#a5482f', h: 0.26 }));
    };
    gw.forEach(o => tall(o, false));
    f1.forEach(o => tall(o, true));
    g1.forEach(o => {
      W.at(placeAt(o.x, o.y), () => {
        casement(W, { ...o, rows: 2, cols: 2, color: '#f1ead9' });
        quoins(W, o.w, o.h, { n: 3 });
      });
      W.at(placeAt(o.x, 0), () => brickArch(W, o.w + 0.06, o.y + o.h, 0.12, { stone: true }));
    });
    W.at(placeAt(g2.x, g2.y), () => {
      casement(W, { ...g2, rows: 2, cols: 2, color: '#f1ead9' });
      quoins(W, g2.w, g2.h - 0.3, { n: 2 });
    });
    W.at(placeAt(0, 0), () => brickArch(W, 0.8, g2.y + g2.h - 0.36, 0.39, { stone: true, n: 13 }));
    // loading door under the hoist
    W.at(placeAt(ld.x, ld.y, -0.12), () => {
      for (const s of [-1, 1]) {
        W.add('paint', chamferBox(0.48, 1.82, 0.05, 0.01), { m: placeAt(s * 0.245, 0.91, 0), color: '#1f4a3a' });
        for (let i = 1; i < 4; i++)
          W.add('paint', chamferBox(0.008, 1.8, 0.006, 0.002), {
            m: placeAt((s * 0.49 * i) / 4, 0.91, 0.027),
            color: '#0d1f18'
          });
        for (const y of [0.3, 1.45])
          W.add('iron', chamferBox(0.4, 0.04, 0.014, 0.004), { m: placeAt(s * 0.28, y, 0.034) });
      }
      W.add('iron', new THREE.TorusGeometry(0.05, 0.01, 5, 14), { m: placeAt(0.07, 0.85, 0.05) });
      W.add('trim', chamferBox(1.25, 0.1, 0.34, 0.02), { m: placeAt(0, -0.04, 0.16) });
      W.add('snow', pillow(1.2, 0.2, 0.1), { m: placeAt(0, 0.01, 0.24) });
    });
    W.at(placeAt(0, 0), () => brickArch(W, 1.06, ld.y + ld.h, 0.18, { stone: true }));
    for (const [x, y] of [
      [-2.55, 4.05],
      [-0.8, 4.1],
      [0.95, 4.1],
      [2.55, 4.05],
      [-2.55, 7.0],
      [-0.86, 7.02],
      [0.86, 7.02],
      [2.55, 7.0],
      [-1.0, 10.0],
      [1.0, 10.0]
    ])
      W.put(wallTiePart(), placeAt(x, y, 0.0));
    // relieving niche, crow-step copings, crowning piece
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        const [x, y] = st[i],
          cx = s * (x - stepX / 2 + 0.04);
        W.add('trim', chamferBox(stepX + 0.16, 0.13, t + 0.18, 0.022), { m: placeAt(cx, y + 0.05, -t / 2) });
        W.add('trim', chamferBox(stepX + 0.04, 0.06, t + 0.08, 0.015), { m: placeAt(cx, y - 0.04, -t / 2) });
        W.add('snow', pillow(stepX + 0.14, t + 0.16, 0.2), { m: placeAt(cx, y + 0.11, -t / 2) });
        if (i < n - 1)
          W.add('trim', chamferBox(0.26, 0.2, 0.07, 0.012), { m: placeAt(s * (x - 0.13), y - 0.38, -0.005) });
      }
    W.add('trim', chamferBox(topX * 2 + 0.2, 0.14, t + 0.2, 0.022), { m: placeAt(0, topY + 0.05, -t / 2) });
    W.add('snow', pillow(topX * 2 + 0.16, t + 0.18, 0.22), { m: placeAt(0, topY + 0.12, -t / 2) });
    // door case: pilasters, entablature, glazed light over the leaf
    W.at(placeAt(dO.x, dO.y), () => {
      const w = dO.w,
        h = dO.h;
      for (const s of [-1, 1]) {
        W.add('trim', chamferBox(0.19, h + 0.02, 0.16, 0.018), { m: placeAt(s * (w / 2 + 0.085), h / 2, 0.02) });
        W.add('trim', chamferBox(0.25, 0.2, 0.22, 0.02), { m: placeAt(s * (w / 2 + 0.085), 0.1, 0.03) });
        W.add('trim', chamferBox(0.25, 0.1, 0.22, 0.025), { m: placeAt(s * (w / 2 + 0.085), h - 0.02, 0.03) });
      }
      W.add('trim', chamferBox(w + 0.5, 0.17, 0.2, 0.018), { m: placeAt(0, h + 0.11, 0.02) });
      W.add('trim', chamferBox(w + 0.66, 0.09, 0.34, 0.03), { m: placeAt(0, h + 0.24, 0.07) });
      W.add('snow', pillow(w + 0.62, 0.3, 0.14), { m: placeAt(0, h + 0.28, 0.09) });
      W.at(placeAt(0, 2.16), () =>
        casement(W, {
          w,
          h: h - 2.16,
          leaves: 1,
          cols: 4,
          rows: 1,
          leaf: false,
          sill: false,
          color: '#f1ead9',
          cell: 5
        })
      );
      W.add('paint', chamferBox(w, 0.09, 0.14, 0.015), { m: placeAt(0, 2.15, -0.12), color: '#f1ead9' });
    });
    W.put(lanternPart(), placeAt(-0.72, 3.35, 0.04));
  });
  // plain brick flanks & rear crow-step
  for (const sd of ['left', 'right'])
    W.at(facadeFrame(sd, HW * 2, zf, zb, 0), () => {
      const L = sd === 'left',
        o = (
          L
            ? [
                [0.4, 5.1],
                [2.6, 5.1],
                [-2.6, 1.7],
                [2.4, 1.7]
              ]
            : [
                [-2.6, 5.1],
                [0.4, 5.1],
                [-2.6, 1.7],
                [2.4, 1.7]
              ]
        ).map(([x, y], i) => ({ x, y, w: 0.9, h: 1.5, rise: 0.1, cell: i + 2 }));
      wallWithOpenings(W, rectPts(0, 0, zf - zb - 2 * t, 7.62), o.map(opening), t, 'brick');
      plinth(W, zf - zb + 0.04, 0.78, 3);
      drift(W, zf - zb, 0.9, 0.4, sd === 'left' ? 3 : 4);
      stringCourse(W, zf - zb - 0.5, 7.5, { h: 0.2, out: 0.04 });
      o.forEach(q => {
        W.at(placeAt(q.x, q.y), () => casement(W, { ...q, rows: 3, color: '#f1ead9' }));
        W.at(placeAt(q.x, 0), () => brickArch(W, q.w + 0.04, q.y + q.h - 0.1, 0.13));
      });
    });
  W.at(placeAt(0, 0, zb, { ry: PI }), () => {
    const o = [
      { x: 1.2, y: 5, w: 0.95, h: 1.6, cell: 2 },
      { x: 1.2, y: 8.45, w: 0.72, h: 1.1, cell: 4 },
      { x: 1.2, y: 1.6, w: 1, h: 1.7, cell: 0 }
    ];
    wallWithOpenings(W, clean, o.map(opening), t, 'brick');
    o.forEach(q => W.at(placeAt(q.x, q.y), () => casement(W, { ...q, rows: 3, color: '#f1ead9' })));
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        const [x, y] = st[i],
          cx = s * (x - stepX / 2 + 0.04);
        W.add('trim', chamferBox(stepX + 0.16, 0.13, t + 0.18, 0.022), { m: placeAt(cx, y + 0.05, -t / 2) });
        W.add('snow', pillow(stepX + 0.14, t + 0.16, 0.18), { m: placeAt(cx, y + 0.11, -t / 2) });
      }
    W.add('trim', chamferBox(topX * 2 + 0.2, 0.14, t + 0.2, 0.022), { m: placeAt(0, topY + 0.05, -t / 2) });
  });
  const hook = hoist(W, 12.92, zf, { drop: 2.6 });
  const P = [
      [-3.02, 7.32],
      [-2.6, 7.86],
      [0, 13.5],
      [2.6, 7.86],
      [3.02, 7.32]
    ],
    dc = [-1, 1].map(s => dormerCut(s, 0.9, roofHeight(P, 2.1) - 0.05, 1.3, 1.35));
  gableRoof(R, {
    profile: P,
    z0: zb + t + 0.02,
    z1: zf - t - 0.02,
    kind: 'pan',
    colors: tc,
    T: 0.3,
    seed: 9,
    tails: false,
    retreat: 0.42,
    ice: 0.6,
    cuts: dc
  });
  for (const s of [-1, 1])
    R.at(placeAt(s * 2.1, roofHeight(P, 2.1) - 0.05, 0.9, { ry: (s * PI) / 2 }), () =>
      dormer(R, {
        w: 1.3,
        h: 1.35,
        rise: 0.62,
        tanS: 2.17,
        mat: 'paint',
        color: '#e9e0cc',
        timber: false,
        frame: '#f1ead9',
        colors: tc,
        kind: 'pan',
        win: { cell: 1 },
        seed: 14,
        vergeColor: '#d8c7a4'
      })
    );
  const smoke = [chimney(R, 0.95, 10.9, -4.25, { h: 3.5, w: 0.85, d: 0.62, flash: 0.5 })];
  // gutters on iron brackets
  for (const s of [-1, 1])
    R.add(
      'lead',
      sweep(
        [
          [0.0, 0.1],
          [0.02, 0],
          [0.08, -0.06],
          [0.16, -0.06],
          [0.2, 0],
          [0.21, 0.1],
          [0.19, 0.1],
          [0.15, -0.03],
          [0.09, -0.03],
          [0.04, 0.02],
          [0.02, 0.1]
        ].map(p => [p[0], p[1]]),
        [
          [0, 0],
          [9.3, 0]
        ],
        {}
      ),
      { m: basis(vec3(0, 0, s > 0 ? -1 : 1), vec3(s, 0, 0), vec3(0, 1, 0), vec3(s * 2.93, 7.22, s > 0 ? 4.65 : -4.65)) }
    );
  // stoop
  W.at(placeAt(dO.x, 0, zf), () => {
    W.add('trim', chamferBox(1.9, 0.78, 1.1, 0.03), { m: placeAt(0, 0.39, 0.55), color: '#c4bdb0' });
    W.add('trim', chamferBox(2.0, 0.09, 1.2, 0.03), { m: placeAt(0, 0.75, 0.56) });
    W.at(placeAt(0, 0, 1.06), () => steps(W, 1.7, 4, 0.195, 0.31, { color: '#cfc8ba' }));
    for (const s of [-1, 1])
      railing(
        W,
        [
          [s * 0.9, 0.79, 0.1],
          [s * 0.9, 0.79, 1.0],
          [s * 0.88, 0.42, 1.62],
          [s * 0.95, 0.06, 2.24]
        ],
        0.86
      );
    W.add('snow', pillow(1.9, 0.26, 0.12), { m: placeAt(0, 0.795, 0.18) });
    for (const s of [-1, 1]) W.add('snow', pillow(0.34, 0.95, 0.13), { m: placeAt(s * 0.74, 0.795, 0.62) });
  });
  nav.floor(0, [dO.x - 0.95, dO.x + 0.95, 4.98, 6.42], 0.78, 'stoop');
  nav.ramp(-1, 0, [dO.x, 0, 7.65], [dO.x, 0.78, 6.41], 1.7, { type: 'stoop' });
  for (const s of [-1, 1]) nav.wall(0, dO.x + s * 0.85, dO.x + s * 0.98, 0, 1.6, 5, 7.3, 'railing');
  const rooms = roomsStepGable(K, P, dc, [zb + t + 0.02, zf - t - 0.02]);
  doorLeaf(D, 1.1, 2.1, { color: '#1f4a3a', style: 'panel' });
  return assemble('step-gable', 'Step-gable canal house', {
    ...K,
    ...rooms,
    cuts: [4.2, 7.6, 10.2],
    axis: ['z', 1],
    doorAt: [dO.x - 0.55, 0.79, zf - 0.14],
    smoke,
    anchors: { entrance: [dO.x, 0, 8], interior: [0, 0.78, 0], hoist: hook },
    foot: [6.2, 12.5],
    height: 15
  });
}

/* C · Amsterdam bell-gable (klokgevel) */
/** Amsterdam bell-gable canal house (klokgevel), 4 storeys, L-shaped stairs. 8.1 m wide, 15.7 m tall. */
function createBellGable() {
  const pivot = [-2.95, 10.1, 0],
    K = houseKits(pivot, 4),
    { W, R, D, nav } = K,
    HW = 3,
    zf = 5.2,
    zb = -5.2,
    t = 0.3,
    y0 = 10.2,
    tc = ['#39424b', '#424b54', '#2f373f', '#4b535a', '#3a3f46'],
    white = '#f5f0e4';
  const left = [
      [-HW, 0],
      [-HW, y0 + 0.5],
      ...bezierPts(
        [-HW + 0.08, y0 + 0.62],
        [
          [
            [-2.75, y0 + 1.5],
            [-1.75, y0 + 1.35],
            [-1.5, y0 + 2.55]
          ],
          [
            [-1.42, y0 + 2.95],
            [-1.45, y0 + 3.2],
            [-1.42, y0 + 3.7]
          ]
        ],
        12
      )
    ],
    outline = [...left, ...left.map(p => [-p[0], p[1]]).reverse()];
  const dO = { x: 1.75, y: 0.95, w: 1.2, h: 3.0, rise: 0.0 },
    g = [-1.85, -0.05].map((x, i) => ({ x, y: 1.55, w: 1.12, h: 2.35, cell: i ? 7 : 5 })),
    f1 = [-1.85, 0, 1.85].map((x, i) => ({ x, y: 4.95, w: 1.1, h: 2.2, cell: [3, 0, 1][i] })),
    f2 = [-1.85, 0, 1.85].map((x, i) => ({ x, y: 8.05, w: 1.1, h: 1.75, cell: [6, 2, 4][i] })),
    gl = { x: 0, y: 10.95, w: 0.95, h: 1.65, rise: 0.47, cell: 1 },
    all = [dO, ...g, ...f1, ...f2, gl];
  W.at(placeAt(0, 0, zf), () => {
    wallWithOpenings(W, outline, all.map(opening), t, 'brickDark');
    plinth(W, 6.04, 0.9, 3, { color: '#bdb8ac' });
    stringCourse(W, 6.08, 4.5, { h: 0.16 });
    stringCourse(W, 6.04, 7.62, { h: 0.13 });
    for (const o of [...g, ...f1, ...f2]) {
      W.at(placeAt(o.x, o.y), () => {
        casement(W, {
          ...o,
          transom: o.h * 0.5,
          rows: 2,
          topRows: 2,
          cols: 3,
          leaves: 1,
          color: white
        });
        W.add(
          'trim',
          sweep(
            [
              [0.12, -0.02],
              [0.12, 0.035],
              [0.1, 0.05],
              [0.02, 0.03],
              [0, -0.02]
            ],
            segPts(o.w, o.h, 0)
          ),
          {
            color: '#f7f2e6'
          }
        );
        if (f1.includes(o))
          for (const s of [-1, 1])
            shutter(W, s, s * (o.w / 2 + 0.14), 0.02, 0.3, o.h - 0.04, {
              style: 'panel',
              color: '#1d3b33',
              angle: 0.1
            });
      });
      W.at(placeAt(o.x, 0), () => {
        brickArch(W, o.w + 0.26, o.y + o.h + 0.05, 0.07, { color: '#7c4436', h: 0.24 });
        W.add(
          'trim',
          extrude(
            [
              [-0.11, 0],
              [-0.15, 0.36],
              [0.15, 0.36],
              [0.11, 0]
            ],
            [],
            0.1,
            0.014
          ),
          {
            m: placeAt(0, o.y + o.h + 0.04, -0.03),
            color: '#f7f2e6'
          }
        );
      });
    }
    // moulded main cornice between facade & bell
    W.add(
      'trim',
      sweep(
        [
          [0.5, -0.05],
          [0.5, 0.2],
          [0.44, 0.22],
          [0.42, 0.16],
          [0.36, 0.12],
          [0.3, 0.12],
          [0.26, 0.06],
          [0.05, 0.06],
          [0, -0.02]
        ],
        [
          [-3.04, 9.98],
          [3.04, 9.98]
        ]
      ),
      { color: '#f7f2e6' }
    );
    W.add('snow', pillow(6.0, 0.22, 0.12), { m: placeAt(0, y0 + 0.285, 0.1) });
    const dn = part('dentil', k => k.add('trim', chamferBox(0.11, 0.11, 0.1, 0.01), { color: '#f7f2e6' }));
    for (let i = 0; i < 26; i++) W.put(dn, placeAt(-2.9 + i * 0.232, 10.2, 0.09));
    // sandstone border that follows the bell curve, with scrolls and fruit drops
    const edge = left.slice(2).concat(
        left
          .slice(2)
          .map(p => [-p[0], p[1]])
          .reverse()
      ),
      half = s => left.slice(2).map(p => [s * p[0], p[1]]),
      prof = [
        [0.07, -t - 0.04],
        [0.09, 0.04],
        [0.05, 0.1],
        [-0.04, 0.1],
        [-0.09, 0.06],
        [-0.2, 0.06],
        [-0.22, -0.02]
      ];
    W.add('trim', sweep(prof, half(1)), { color: '#f7f2e6' });
    W.add('trim', sweep(prof, half(-1).reverse()), { color: '#f7f2e6' });
    void edge;
    for (const s of [-1, 1]) {
      const spiral = (cx, cy, R0, turns, dir, r0) =>
        W.add(
          'trim',
          tube(
            Array.from({ length: 26 }, (_, i) => {
              const q = i / 25,
                a = q * TAU * turns,
                r = R0 * (1 - q * 0.85);
              return [s * (cx + cos(a) * r * dir), cy + sin(a) * r, 0.09 + q * 0.05];
            }),
            r0,
            60,
            6
          ),
          { color: '#f7f2e6' }
        );
      spiral(-2.62, y0 + 0.8, 0.26, 1.7, -1, 0.06);
      spiral(-1.62, y0 + 3.45, 0.2, 1.6, -1, 0.05);
      W.add(
        'trim',
        lathe(
          [
            [0, 0],
            [0.1, 0],
            [0.12, 0.06],
            [0.06, 0.12],
            [0.16, 0.3],
            [0.17, 0.4],
            [0.08, 0.52],
            [0.03, 0.62],
            [0, 0.66]
          ],
          12
        ),
        {
          m: placeAt(s * 2.86, y0 + 0.3, -0.02),
          color: '#f7f2e6'
        }
      );
      W.add('snow', pillow(0.24, 0.24, 0.09), { m: placeAt(s * 2.86, y0 + 0.8, -0.02) });
      const r = rng(6);
      for (let i = 0; i < 16; i++) {
        const q = i / 15,
          b = new THREE.IcosahedronGeometry(0.105 - q * 0.05, 1);
        W.add('trim', b, {
          m: placeAt(s * (0.82 + 0.1 * sin(q * 7) + r(-0.04, 0.04)), y0 + 2.55 - q * 1.35, 0.04 + r(0.04), {
            s: [1, 1, 0.7]
          }),
          color: '#f3ecdc'
        });
      }
    }
    // crowning segmental pediment with shell
    const ty = y0 + 3.7;
    W.add('trim', chamferBox(3.2, 0.16, t + 0.3, 0.03), { m: placeAt(0, ty + 0.04, -t / 2), color: '#f7f2e6' });
    W.add('trim', chamferBox(2.95, 0.1, t + 0.2, 0.02), { m: placeAt(0, ty - 0.08, -t / 2), color: '#f7f2e6' });
    W.add('trim', extrude(segPts(2.9, 0.06, 0.66, 16), [], t + 0.04), {
      m: placeAt(0, ty + 0.1, -t),
      color: '#ece4d2'
    });
    W.add(
      'trim',
      sweep(
        [
          [0.12, -t - 0.08],
          [0.12, 0.14],
          [0.07, 0.17],
          [0.02, 0.1],
          [-0.05, 0.08],
          [-0.07, 0.02]
        ],
        segPts(2.96, 0.05, 0.7, 18)
      ),
      { m: placeAt(0, ty + 0.12, 0), color: '#f7f2e6' }
    );
    for (let i = 0; i < 9; i++) {
      const a = -PI * 0.42 + (i * PI * 0.84) / 8;
      W.add(
        'trim',
        taperedHorn(
          [
            [sin(a) * 0.05, cos(a) * 0.05, 0],
            [sin(a) * 0.24, cos(a) * 0.24, 0.05],
            [sin(a) * 0.42, cos(a) * 0.42, 0.02]
          ],
          [0.02, 0.05, 0.035],
          6
        ),
        { m: placeAt(0, ty + 0.2, 0.05), color: '#f7f2e6' }
      );
    }
    const crown = new Kit();
    void crown;
    const sp = segPts(3.1, 0.05, 0.74, 18).slice(1, -1);
    W.add(
      'snow',
      gableSnow(sp, -t - 0.08, 0.16, {
        T: 0.2,
        r: 0.14,
        retreat: 0.0,
        over: 0.0,
        zRetreat: 0.03,
        seed: 22,
        step: 0.16
      }),
      { m: placeAt(0, ty + 0.25, 0) }
    );
    W.add(
      'trim',
      lathe(
        [
          [0, 0],
          [0.16, 0],
          [0.17, 0.05],
          [0.07, 0.1],
          [0.06, 0.16],
          [0.2, 0.34],
          [0.22, 0.5],
          [0.15, 0.6],
          [0.18, 0.64],
          [0.06, 0.74],
          [0.05, 0.86],
          [0, 0.95]
        ],
        14
      ),
      {
        m: placeAt(0, ty + 0.88, -t / 2),
        color: '#f7f2e6'
      }
    );
    W.at(placeAt(gl.x, gl.y), () => {
      casement(W, { ...gl, rows: 2, cols: 2, color: white });
      W.add(
        'trim',
        sweep(
          [
            [0.16, -0.02],
            [0.16, 0.05],
            [0.11, 0.08],
            [0.02, 0.05],
            [0, -0.02]
          ],
          opening({ ...gl, x: 0, y: 0 })
        ),
        { color: '#f7f2e6' }
      );
      W.add('trim', chamferBox(0.2, 0.34, 0.18, 0.03), { m: placeAt(0, gl.h + 0.12, 0.02), color: '#f7f2e6' });
    });
    // door case with consoles, carved hood and fanlight
    W.at(placeAt(dO.x, dO.y), () => {
      const w = dO.w,
        h = dO.h;
      for (const s of [-1, 1]) {
        W.add('trim', chamferBox(0.2, h, 0.14, 0.016), {
          m: placeAt(s * (w / 2 + 0.1), h / 2, 0.02),
          color: '#f7f2e6'
        });
        W.add('trim', chamferBox(0.1, h - 0.7, 0.03, 0.012), {
          m: placeAt(s * (w / 2 + 0.1), h / 2, 0.095),
          color: '#e9e1d0'
        });
        W.add('trim', chamferBox(0.26, 0.24, 0.2, 0.02), {
          m: placeAt(s * (w / 2 + 0.1), 0.12, 0.03),
          color: '#f7f2e6'
        });
        W.add(
          'trim',
          extrude(
            bezierPts(
              [0, 0],
              [
                [
                  [0.06, 0.14],
                  [0.03, 0.22],
                  [0.14, 0.3]
                ],
                [
                  [0.24, 0.36],
                  [0.28, 0.36],
                  [0.3, 0.46]
                ]
              ],
              6
            ).concat([
              [0.3, 0.5],
              [0, 0.5]
            ]),
            [],
            0.17,
            0.012
          ),
          { m: placeAt(s * (w / 2 + 0.1) + 0.085, h - 0.34, 0.08, { ry: -PI / 2 }), color: '#f7f2e6' }
        );
      }
      W.add('trim', chamferBox(w + 0.62, 0.11, 0.5, 0.03), { m: placeAt(0, h + 0.2, 0.16), color: '#f7f2e6' });
      W.add('trim', chamferBox(w + 0.46, 0.12, 0.38, 0.03), { m: placeAt(0, h + 0.1, 0.12), color: '#f7f2e6' });
      W.add('snow', pillow(w + 0.58, 0.46, 0.18), { m: placeAt(0, h + 0.25, 0.17) });
      W.at(placeAt(0, 2.3), () => {
        casement(W, { w, h: h - 2.3, leaves: 1, rows: 1, cols: 1, leaf: false, sill: false, color: white, cell: 3 });
        for (let i = 0; i < 7; i++) {
          const a = -PI / 2 + ((i + 0.5) * PI) / 7,
            L = min(0.5, 0.52);
          W.add(
            'paint',
            tube(
              [
                [0, 0.08, -0.09],
                [sin(a) * L * 0.6, 0.08 + cos(a) * L * 0.55, -0.085],
                [sin(a) * L, 0.08 + cos(a) * L, -0.09]
              ],
              0.011,
              6,
              5
            ),
            {
              color: white
            }
          );
        }
        W.add(
          'paint',
          tube(
            segPts(0.5, 0.08, 0.25, 10)
              .slice(1, -1)
              .map(p => [p[0], p[1], -0.085]),
            0.013,
            16,
            5
          ),
          { color: white }
        );
      });
      W.add('paint', chamferBox(w, 0.1, 0.16, 0.015), { m: placeAt(0, 2.3, -0.12), color: white });
    });
    W.put(lanternPart(), placeAt(0.82, 3.7, 0.04));
  });
  for (const sd of ['left', 'right'])
    W.at(facadeFrame(sd, HW * 2, zf, zb, 0), () => {
      const o = (
        sd === 'left'
          ? [
              [0.2, 5.1],
              [3.0, 5.1],
              [2.6, 1.8],
              [0.2, 8.1],
              [3.0, 8.1]
            ]
          : [
              [-2.8, 5.1],
              [0.2, 5.1],
              [-2.8, 1.8],
              [-2.8, 8.1],
              [0.2, 8.1],
              [3.9, 8.1]
            ]
      ).map(([x, y], i) => ({ x, y, w: 0.9, h: 1.6, cell: i }));
      wallWithOpenings(W, rectPts(0, 0, zf - zb - 2 * t, 10.2), o.map(opening), t, 'brickDark');
      plinth(W, zf - zb + 0.04, 0.9, 3, { color: '#bdb8ac' });
      drift(W, zf - zb, 0.9, 0.42, sd === 'left' ? 6 : 8);
      stringCourse(W, zf - zb - 0.5, 10.08, { h: 0.2, out: 0.04, color: '#f7f2e6' });
      o.forEach(q => {
        W.at(placeAt(q.x, q.y), () =>
          casement(W, { ...q, transom: 0.8, topRows: 2, rows: 2, cols: 2, leaves: 1, color: white })
        );
        W.at(placeAt(q.x, 0), () => brickArch(W, q.w + 0.1, q.y + q.h, 0.06, { color: '#7c4436' }));
      });
    });
  W.at(placeAt(0, 0, zb, { ry: PI }), () => {
    const o = [-1.5, 1.5].flatMap(x => [1.8, 5.1, 8.1].map((y, i) => ({ x, y, w: 1, h: 1.6, cell: i + 3 })));
    wallWithOpenings(W, outline, o.map(opening), t, 'brickDark');
    o.forEach(q =>
      W.at(placeAt(q.x, q.y), () =>
        casement(W, { ...q, transom: 0.8, rows: 2, topRows: 2, cols: 2, leaves: 1, color: white })
      )
    );
    const half = s => left.slice(2).map(p => [s * p[0], p[1]]);
    W.add('trim', sweep(rectProfile(0.2, -t - 0.04, 0.05), half(1)));
    W.add('trim', sweep(rectProfile(0.2, -t - 0.04, 0.05), half(-1).reverse()));
    W.add('trim', chamferBox(3.1, 0.16, t + 0.2, 0.03), { m: placeAt(0, y0 + 3.74, -t / 2) });
    W.add('snow', pillow(3.1, t + 0.2, 0.2), { m: placeAt(0, y0 + 3.82, -t / 2) });
  });
  const hook = hoist(W, y0 + 3.2, zf + 0.04, { drop: 2.0 });
  const P = [
      [-3.2, 9.86],
      [-2.85, 10.28],
      [0, 13.5],
      [2.85, 10.28],
      [3.2, 9.86]
    ],
    dc = [-1, 1].map(s => dormerCut(s, 0.4, roofHeight(P, 2.3) - 0.05, 1.35, 1.4));
  gableRoof(R, {
    profile: P,
    z0: zb + t + 0.02,
    z1: zf - t - 0.02,
    kind: 'pan',
    colors: tc,
    T: 0.32,
    seed: 15,
    tails: false,
    retreat: 0.5,
    ice: 0.55,
    cuts: dc
  });
  for (const s of [-1, 1])
    R.at(placeAt(s * 2.3, roofHeight(P, 2.3) - 0.05, 0.4, { ry: (s * PI) / 2 }), () =>
      dormer(R, {
        w: 1.35,
        h: 1.4,
        rise: 0.5,
        tanS: 1.13,
        mat: 'paint',
        color: '#e9e4d8',
        timber: false,
        frame: white,
        colors: tc,
        kind: 'pan',
        win: { cell: 6 },
        seed: 3,
        vergeColor: '#d9cbb0'
      })
    );
  const smoke = [
    chimney(R, -1.2, 11.2, -3.0, { h: 3.7, w: 0.85, d: 0.66, mat: 'brickDark', flash: 0.9 }),
    chimney(R, 1.2, 11.2, -3.6, { h: 3.2, w: 0.7, d: 0.6, mat: 'brickDark', pots: 1, flash: 0.9 })
  ];
  W.at(placeAt(dO.x, 0, zf), () => {
    W.add('trim', chamferBox(2.1, 0.95, 1.15, 0.03), { m: placeAt(0, 0.475, 0.575), color: '#b7b1a4' });
    W.add('trim', chamferBox(2.2, 0.1, 1.25, 0.035), { m: placeAt(0, 0.91, 0.58), color: '#d8d2c4' });
    W.at(placeAt(0, 0, 1.1), () => steps(W, 1.9, 5, 0.19, 0.3, { color: '#c9c3b5' }));
    for (const s of [-1, 1])
      railing(
        W,
        [
          [s * 1.0, 0.96, 0.1],
          [s * 1.0, 0.96, 1.08],
          [s * 0.98, 0.5, 1.85],
          [s * 1.08, 0.06, 2.58]
        ],
        0.88
      );
    W.add('snow', pillow(2.1, 0.26, 0.12), { m: placeAt(0, 0.965, 0.2) });
    for (const s of [-1, 1]) W.add('snow', pillow(0.36, 1, 0.13), { m: placeAt(s * 0.82, 0.965, 0.62) });
  });
  nav.floor(0, [dO.x - 1.05, dO.x + 1.05, 5.18, 6.66], 0.95, 'stoop');
  nav.ramp(-1, 0, [dO.x, 0, 8.15], [dO.x, 0.95, 6.65], 1.9, { type: 'stoop' });
  for (const s of [-1, 1]) nav.wall(0, dO.x + s * 0.96, dO.x + s * 1.08, 0, 1.8, 5.2, 7.8, 'railing');
  const rooms = roomsBellGable(K, P, dc, [zb + t + 0.02, zf - t - 0.02]);
  doorLeaf(D, 1.18, 2.24, { color: '#16352d', style: 'panel' });
  return assemble('bell-gable', 'Bell-gable canal house', {
    ...K,
    ...rooms,
    cuts: [4.2, 7.34, 10.0],
    axis: ['z', 1],
    doorAt: [dO.x - 0.59, 0.97, zf - 0.14],
    smoke,
    anchors: { entrance: [dO.x, 0, 8.4], interior: [0, 0.95, 0], hoist: hook },
    foot: [6.7, 13],
    height: 15.8
  });
}

/* D · Corner merchant house: Dutch brick below, German oak frame above */
/** Corner merchant house in Dutch brick and German timber frame, with oriel and bakehouse, 3 storeys. 12.1 m wide, 13 m tall. */
function createCornerOriel() {
  const pivot = [0, 6.1, -4.1],
    K = houseKits(pivot, 3),
    { W, R, D, nav } = K,
    ochre = '#e8c48a',
    tc = ['#6b3a2c', '#7a4231', '#58302a', '#864c38', '#4e3230'],
    W0 = 9.6,
    S0 = [W0, 3.5, -3.7, 0, 3.2],
    S1 = [W0 + 0.3, 3.95, -3.8, 3.2, 2.75],
    t = 0.24;
  const dO = { x: -0.3, y: 0.3, w: 1.45, h: 2.35, rise: 0.725 },
    sh = [-3.05, 2.15].map((x, i) => ({ x, y: 1.0, w: 1.95, h: 1.65, rise: 0.32, cell: i ? 1 : 0 }));
  W.at(facadeFrame('front', ...S0.slice(0, 4)), () => {
    wallWithOpenings(W, rectPts(0, 0, W0, 3.2), [opening(dO), ...sh.map(opening)], 0.32, 'brick');
    for (const [a, b] of [
      [-W0 / 2 - 0.04, dO.x - 1.0],
      [dO.x + 1.0, W0 / 2 + 0.04]
    ])
      W.at(placeAt((a + b) / 2, 0), () => {
        W.add('rubble', chamferBox(b - a, 0.62, 0.16, 0.02), { m: placeAt(0, 0.31, 0) });
        stringCourse(W, b - a + 0.02, 0.66, { h: 0.1, out: 0.04 });
      });
    stringCourse(W, W0 + 0.04, 2.98, { h: 0.12 });
    sh.forEach((o, i) => {
      W.at(placeAt(o.x, o.y), () => {
        casement(W, { ...o, leaves: 4, cols: 1, rows: 3, color: '#4a2d20' });
        for (const s of [-1, 1])
          shutter(W, s, s * (o.w / 2 + 0.05), 0, 0.5, 1.36, {
            style: 'louver',
            color: '#7b2420',
            angle: 0.14 + i * 0.05
          });
        flowerBox(W, 2.0);
      });
      W.at(placeAt(o.x, 0), () => brickArch(W, o.w + 0.02, o.y + o.h - 0.32, 0.33, { stone: true, h: 0.27 }));
    });
    W.add(
      'trim',
      sweep(
        [
          [0.28, -0.04],
          [0.28, 0.05],
          [0.22, 0.09],
          [0.16, 0.05],
          [0.1, 0.05],
          [0.06, 0.0],
          [0, -0.02],
          [-0.005, -0.22]
        ],
        opening(dO)
      ),
      {}
    );
    W.add('trim', chamferBox(0.32, 0.42, 0.2, 0.03), { m: placeAt(dO.x, dO.y + dO.h + 0.12, 0.02) });
    W.put(lanternPart(), placeAt(dO.x - 1.22, 2.45, 0.02));
    W.put(lanternPart(), placeAt(dO.x + 1.22, 2.45, 0.02));
  });
  for (const sd of ['left', 'right'])
    W.at(facadeFrame(sd, ...S0.slice(0, 4)), () => {
      const L = S0[1] - S0[2] - 0.64,
        o = [-1.6, 1.5].map((x, i) => ({ x, y: 1.1, w: 1.1, h: 1.4, rise: 0.14, cell: i + 5 }));
      wallWithOpenings(W, rectPts(0, 0, L, 3.2), o.map(opening), 0.32, 'brick');
      W.add('rubble', chamferBox(L + 0.5, 0.62, 0.16, 0.02), { m: placeAt(0, 0.31, 0) });
      o.forEach(q => {
        W.at(placeAt(q.x, q.y), () => {
          casement(W, { ...q, rows: 3, color: '#4a2d20' });
          quoins(W, q.w, q.h, { n: 3 });
        });
        W.at(placeAt(q.x, 0), () => brickArch(W, q.w + 0.04, q.y + q.h - 0.14, 0.15));
      });
    });
  W.at(facadeFrame('back', ...S0.slice(0, 4)), () => {
    const o = [-2.6, 2.4].map((x, i) => ({ x, y: 1.1, w: 1.1, h: 1.4, rise: 0.14, cell: i + 3 }));
    wallWithOpenings(W, rectPts(0, 0, W0, 3.2), o.map(opening), 0.32, 'brick');
    o.forEach(q => {
      W.at(placeAt(q.x, q.y), () => casement(W, { ...q, rows: 3, color: '#4a2d20' }));
      W.at(placeAt(q.x, 0), () => brickArch(W, q.w + 0.04, q.y + q.h - 0.14, 0.15));
    });
  });
  W.at(placeAt(-4.84, 0, -0.1, { ry: -PI / 2 }), () => drift(W, 7.2, 1, 0.4, 5));
  W.at(placeAt(4.84, 0, -0.3, { ry: PI / 2 }), () => drift(W, 6.6, 1, 0.4, 9));
  W.at(placeAt(-3.2, 0, 3.56), () => drift(W, 2.9, 0.5, 0.24, 13));
  W.at(placeAt(2.9, 0, 3.56), () => drift(W, 3.2, 0.5, 0.24, 14));
  // jetty
  W.add('board', chamferBox(S1[0] - 0.05, 0.08, 0.75, 0.01), { m: placeAt(0, 3.2, 3.68) });
  for (let i = 0; i < 17; i++) W.put(joistPart(), placeAt(lerp(-4.75, 4.4, i / 16), 3.01, 3.48));
  for (const x of [-4.6, -1.75, 1.05, 3.4]) W.put(corbelPart(), placeAt(x, 2.4, 3.5, { s: [1, 1, 1.08] }));
  const fw = (side, spec) =>
      W.at(facadeFrame(side, S1[0], S1[1], S1[2], S1[3]), () =>
        fachwerk(W, side === 'front' || side === 'back' ? S1[0] : S1[1] - S1[2] - 2 * t, S1[4], {
          color: ochre,
          ...spec
        })
      ),
    shut = { color: '#7b2420', style: 'louver', angle: 0.12 };
  fw('front', {
    posts: [-4.95, -3.75, -2.45, -1.15, 0.15, 1.45, 2.75, 3.6, 4.95],
    open: { x: 4.17, w: 0.98, h: 2.2 },
    mann: [0, 3],
    bays: [
      { t: 'p' },
      { t: 'win', cell: 2, sill: 1, h: 1.28, u: 'curve', rows: 3, color: '#4a2d20' },
      { t: 'p' },
      { t: 'p' },
      { t: 'win', cell: 6, sill: 1, h: 1.28, u: 'diamond', rows: 3, color: '#4a2d20' },
      { t: 'win', cell: 3, sill: 1, h: 1.28, u: 'diamond', rows: 3, color: '#4a2d20' },
      { t: 'p' },
      { t: 'p', rail: false }
    ]
  });
  fw('back', {
    posts: [-4.95, -3.4, -1.8, 0, 1.8, 3.4, 4.95],
    mann: [0, 6],
    bays: [
      { t: 'p' },
      { t: 'win', cell: 1, w: 1.1, u: 'curve', rows: 3, color: '#4a2d20' },
      { t: 'x', c: 0.14 },
      { t: 'x', c: 0.14 },
      { t: 'win', cell: 4, w: 1.1, u: 'curve', rows: 3, color: '#4a2d20' },
      { t: 'p' }
    ]
  });
  for (const [sd, c] of [
    ['left', 5],
    ['right', 0]
  ]) {
    const L = (S1[1] - S1[2] - 2 * t) / 2;
    fw(sd, {
      posts: [-L, -2.1, -0.75, 0.75, 2.1, L],
      mann: sd === 'right' ? [5] : [0, 5],
      open: sd === 'right' ? { x: -2.82, w: 1.0, h: 2.2 } : null,
      bays: [
        { t: 'p', rail: sd !== 'right' },
        { t: 'win', cell: c, w: 1.0, u: 'curve', rows: 3, color: '#4a2d20' },
        { t: 'x', c: 0.12 },
        { t: 'win', cell: c + 2, w: 1.0, u: 'curve', rows: 3, color: '#4a2d20' },
        { t: 'p' }
      ]
    });
  }
  // half-hipped gables (roof frame runs along X)
  const e0 = 5.95,
    P = [
      [-4.5, 5.65],
      [-3.3, 6.85],
      [0.08, 10.6],
      [3.46, 6.85],
      [4.66, 5.65]
    ],
    hip = { y: 8.75, run: 1.25 },
    RX = placeAt(0, 0, 0, { ry: PI / 2 }),
    PX = P.map(p => [-p[0], p[1]]).reverse(),
    dc = [-2.9, 0.35].map(x => dormerCut(-1, x, roofHeight(P, 3.1) - 0.06, 1.6, 1.5));
  for (const s of [1, -1])
    W.at(placeAt((s * S1[0]) / 2, e0, 0, { ry: (s * PI) / 2 }), () => {
      const pf = s > 0 ? P.map(p => [-p[0], p[1]]).reverse() : P,
        hw1 = s > 0 ? [-3.95, 3.8] : [-3.8, 3.95],
        yy = x => roofHeight(pf, x) - e0 - 0.22,
        top = hip.y - e0 - 0.1,
        xt = (() => {
          const a = [];
          for (let i = 0; i < 4; i++)
            if ((pf[i][1] - hip.y) * (pf[i + 1][1] - hip.y) < 0)
              a.push(lerp(pf[i][0], pf[i + 1][0], (hip.y - pf[i][1]) / (pf[i + 1][1] - pf[i][1])));
          return a;
        })(),
        mid = (xt[0] + xt[1]) / 2,
        o = [-0.72, 0.72].map((x, i) => ({ x: x + mid, y: 0.75, w: 0.85, h: 1.1, cell: i + 1 }));
      wallWithOpenings(
        W,
        [
          [hw1[0], 0],
          [hw1[0], yy(hw1[0])],
          [pf[1][0], yy(pf[1][0])],
          [xt[0] + 0.1, top],
          [xt[1] - 0.1, top],
          [pf[3][0], yy(pf[3][0])],
          [hw1[1], yy(hw1[1])],
          [hw1[1], 0]
        ],
        o.map(opening),
        0.22,
        'plaster',
        { color: ochre }
      );
      timberBeam(
        W,
        [
          [hw1[0], 0.1],
          [hw1[1], 0.1]
        ],
        0.22,
        0.07
      );
      timberBeam(
        W,
        [
          [xt[0], top - 0.1],
          [xt[1], top - 0.1]
        ],
        0.18,
        0.055
      );
      for (const q of [0, 1]) {
        const sg = q ? 1 : -1,
          a = pf[q ? 3 : 1][0],
          b = xt[q];
        timberBeam(
          W,
          [
            [a, yy(a) - 0.05],
            [b - sg * 0.04, top - 0.06]
          ],
          0.18,
          0.06
        );
        timberBeam(
          W,
          [
            [mid + sg * 1.35, 0.2],
            [mid + sg * 1.35, top - 0.1]
          ],
          0.16,
          0.05
        );
        timberBeam(W, bowedPath([mid + sg * 1.45, 1.75], [mid + sg * 2.5, 0.22], sg * -0.1), 0.15, 0.038);
      }
      timberBeam(
        W,
        [
          [mid, 0.2],
          [mid, top - 0.1]
        ],
        0.16,
        0.05
      );
      timberBeam(
        W,
        [
          [mid - 1.35, 0.67],
          [mid + 1.35, 0.67]
        ],
        0.13,
        0.045
      );
      timberBeam(
        W,
        [
          [mid - 1.35, 1.93],
          [mid + 1.35, 1.93]
        ],
        0.13,
        0.045
      );
      for (const x of [-0.68, 0.68])
        for (const q of [-1, 1])
          timberBeam(
            W,
            [
              [mid + x - q * 0.5, 2.0],
              [mid + x + q * 0.5, top - 0.18]
            ],
            0.1,
            q > 0 ? 0.034 : 0.04
          );
      o.forEach(w => W.at(placeAt(w.x, w.y), () => casement(W, { ...w, rows: 2, sill: 'board', color: '#4a2d20' })));
    });
  R.at(RX, () =>
    gableRoof(R, {
      profile: P.map(p => [-p[0], p[1]]).reverse(),
      z0: -S1[0] / 2 - 0.42,
      z1: S1[0] / 2 + 0.42,
      kind: 'biber',
      colors: tc,
      verge: true,
      T: 0.34,
      seed: 23,
      hip,
      retreat: 0.5,
      ice: 0.7,
      cuts: dc
    })
  );
  for (const x of [-2.9, 0.35])
    R.at(placeAt(x, roofHeight(P, 3.1) - 0.06, 3.1), () =>
      dormer(R, {
        w: 1.6,
        h: 1.5,
        rise: 1.0,
        tanS: 1.109,
        color: ochre,
        frame: '#4a2d20',
        colors: tc,
        win: { cell: x < 0 ? 5 : 6, shut },
        seed: 8 + x
      })
    );
  const smoke = [
    chimney(R, -1.4, 8.7, -1.5, { h: 3.2, w: 1.0, d: 0.68, flash: 1 }),
    chimney(R, 2.9, 8.6, -1.7, { h: 2.7, w: 0.7, d: 0.6, pots: 1, flash: 0.85 })
  ];
  // octagonal corner oriel on a moulded corbel, helm roof hinges with roofGroup
  const ox = 4.62,
    oz = 3.72,
    ap = 1.18,
    n = 8,
    fw8 = 2 * ap * tan(PI / 8);
  W.at(placeAt(ox, 0, oz), () => {
    const cor = [
      [0.12, 1.55],
      [0.3, 1.8],
      [0.46, 2.0],
      [0.5, 2.12],
      [0.78, 2.45],
      [0.82, 2.58],
      [1.04, 2.82],
      [1.08, 2.95],
      [1.24, 3.08],
      [1.26, 3.24]
    ];
    for (let i = 0; i < cor.length - 1; i++)
      W.add('trim', frustum(8, cor[i][0], cor[i + 1][0], cor[i + 1][1] - cor[i][1], { top: i === cor.length - 2 }), {
        m: placeAt(0, cor[i][1], 0),
        color: i % 3 === 1 ? '#c2b79f' : undefined
      });
    W.add(
      'trim',
      lathe(
        [
          [0, 0],
          [0.07, 0.06],
          [0.1, 0.14],
          [0.06, 0.2],
          [0.13, 0.24],
          [0.13, 0.3]
        ].map(p => [p[0], p[1]]),
        10
      ),
      { m: placeAt(0, 1.27, 0) }
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        hid = i >= 4 && i <= 6;
      if (hid) continue;
      W.at(placeAt(sin(a) * ap, 3.2, cos(a) * ap, { ry: a }), () => {
        const H = 3.15,
          o = { x: 0, y: 1.0, w: fw8 - 0.26, h: 1.35, cell: (i * 3) % 8 };
        wallWithOpenings(W, rectPts(0, 0, fw8, H), hid ? [] : [opening(o)], 0.16, 'plaster', { color: ochre });
        timberBeam(
          W,
          [
            [-fw8 / 2, 0.12],
            [fw8 / 2, 0.12]
          ],
          0.24,
          0.05,
          { wob: 0 }
        );
        timberBeam(
          W,
          [
            [-fw8 / 2, H - 0.1],
            [fw8 / 2, H - 0.1]
          ],
          0.2,
          0.05,
          { wob: 0 }
        );
        for (const s of [-1, 1])
          timberBeam(
            W,
            [
              [s * (fw8 / 2 - 0.045), 0.2],
              [s * (fw8 / 2 - 0.045), H - 0.1]
            ],
            0.13,
            0.046,
            { wob: 0.004 }
          );
        if (!hid) {
          timberBeam(
            W,
            [
              [-fw8 / 2, 0.94],
              [fw8 / 2, 0.94]
            ],
            0.12,
            0.042
          );
          timberBeam(
            W,
            [
              [-fw8 / 2, 2.42],
              [fw8 / 2, 2.42]
            ],
            0.12,
            0.042
          );
          for (const q of [-1, 1]) {
            timberBeam(
              W,
              [
                [-q * 0.36, 0.26],
                [q * 0.36, 0.86]
              ],
              0.085,
              q > 0 ? 0.03 : 0.036
            );
            timberBeam(
              W,
              [
                [-q * 0.36, 2.5],
                [q * 0.36, 2.94]
              ],
              0.085,
              q > 0 ? 0.03 : 0.036
            );
          }
          W.at(placeAt(0, o.y), () => casement(W, { ...o, z: -0.08, rows: 3, color: '#4a2d20', sill: 'board' }));
        }
      });
    }
  });
  // helm: bell-shaped octagon clad in small slates, snow mantle, gilded weathervane
  const hp = [
    [1.52, 6.22],
    [1.34, 6.5],
    [1.14, 6.95],
    [1.0, 7.6],
    [0.82, 8.4],
    [0.58, 9.4],
    [0.3, 10.6],
    [0.07, 11.7]
  ];
  R.at(placeAt(ox, 0, oz), () => {
    R.add('board', frustum(8, 1.3, 1.5, 0.16, { bottom: true }), { m: placeAt(0, 6.1, 0) });
    for (let i = 0; i < hp.length - 1; i++) {
      const [r0, y0] = hp[i],
        [r1, y1] = hp[i + 1];
      R.add('board', frustum(8, r0 - 0.02, r1 - 0.02, y1 - y0, { top: false }), {
        m: placeAt(0, y0, 0),
        color: '#4a4644'
      });
      const sl = hypot(r0 - r1, y1 - y0);
      for (let f = 0; f < 8; f++) {
        const a = (f * TAU) / 8,
          Ud = vec3(cos(a), 0, -sin(a)),
          O = vec3(sin(a), 0, cos(a)),
          V = O.clone()
            .multiplyScalar((r1 - r0) / sl)
            .add(vec3(0, (y1 - y0) / sl, 0)),
          N = Ud.clone().cross(V),
          w0 = r0 * tan(PI / 8),
          w1 = r1 * tan(PI / 8);
        tileField(
          R,
          O.clone()
            .multiplyScalar(r0)
            .add(vec3(0, y0, 0))
            .addScaledVector(Ud, -w0),
          Ud,
          w0 * 2,
          V,
          sl + 0.02,
          N,
          {
            colors: ['#3e444c', '#4a5058', '#353a41', '#555a5f'],
            seed: f * 9 + i,
            mask: (u, v) => {
              const h = lerp(w0, w1, clamp(v / sl));
              return abs(u - w0) < h - 0.04;
            }
          }
        );
      }
    }
    const G = [],
      L = hp.length;
    for (let j = 0; j <= 26; j++) {
      const row = [],
        t = j / 26,
        f = 0.02 + t * 0.96,
        q = f * (L - 1),
        i = min(L - 2, floor(q)),
        k2 = q - i;
      for (let a = 0; a <= 48; a++) {
        const an = (a / 48) * TAU,
          oct = 1 / cos(((an + PI / 8) % (PI / 4)) - PI / 8),
          low = 0.05 + 0.2 * smooth(0.3, 0.75, fbm3(sin(an) * 1.6 + 3, cos(an) * 1.6, 4, 2)),
          hiE = 0.3 + 0.34 * smooth(0.3, 0.7, fbm3(sin(an) * 1.4 + 9, cos(an) * 1.4, 2, 2)),
          ft = lerp(low, hiE, t),
          qq = ft * (L - 1),
          ii = min(L - 2, floor(qq)),
          kk = qq - ii,
          rr = lerp(hp[ii][0], hp[ii + 1][0], kk) * lerp(oct, 1, 0.35),
          y = lerp(hp[ii][1], hp[ii + 1][1], kk),
          th =
            0.2 *
            snowLip(t * 1.6, 0.5) *
            snowLip((1 - t) * 1.2, 0.7) *
            (0.6 + 0.7 * fbm3(sin(an) * 2, y * 1.2, cos(an) * 2, 2));
        void f;
        row.push({
          p: [sin(an) * rr, y + 0.02, cos(an) * rr],
          d: [sin(an) * th * 0.8, th * 0.6, cos(an) * th * 0.8],
          h: [sin(an), 0.6, cos(an)]
        });
      }
      G.push(row);
    }
    R.add('snow', snowGrid(G));
    for (let f = 0; f < 8; f++) {
      if (f > 2 && f < 6) continue;
      const a = ((f + 0.5) * TAU) / 8,
        b = ((f + 1.5) * TAU) / 8,
        r = 1.5 / cos(PI / 8);
      icicles(R, [sin(a) * r, 6.2, cos(a) * r], [sin(b) * r, 6.2, cos(b) * r], { max: 0.42, seed: 70 + f, density: 6 });
    }
    R.add(
      'brass',
      lathe(
        [
          [0, 0],
          [0.1, 0],
          [0.11, 0.05],
          [0.05, 0.1],
          [0.05, 0.16],
          [0.15, 0.28],
          [0.15, 0.36],
          [0.05, 0.46],
          [0.025, 0.52],
          [0.02, 1.3],
          [0.05, 1.34],
          [0, 1.4]
        ],
        14
      ),
      {
        m: placeAt(0, 11.6, 0)
      }
    );
    R.add(
      'brass',
      extrude(
        [
          [-0.5, -0.02],
          [-0.5, 0.02],
          [0.1, 0.02],
          [0.1, 0.1],
          [0.34, 0],
          [0.1, -0.1],
          [0.1, -0.02]
        ],
        [],
        0.02
      ),
      {
        m: placeAt(0, 12.62, 0, { ry: 0.5 })
      }
    );
    R.add('brass', extrude(shift(foilPts(0, 0, 0.16, 5, 0, 4, 0.4), -0.4, 0.12), [], 0.02), {
      m: placeAt(0, 12.62, 0, { ry: 0.5 })
    });
  });
  W.at(placeAt(dO.x, 0, S0[1] - 0.04), () => steps(W, 2.6, 2, 0.15, 0.36, { flare: 0.5 }));
  W.add('trim', chamferBox(1.5, 0.3, 0.5, 0.02), { m: placeAt(dO.x, 0.15, S0[1] - 0.2) });
  nav.floor(0, [dO.x - 1.3, dO.x + 1.3, 3.46, 4.0], 0.3, 'stoop');
  nav.ramp(-1, 0, [dO.x, 0, 4.58], [dO.x, 0.3, 3.86], 2.8, { type: 'stoop' });
  const rooms = roomsCorner(K, PX, dc, hip, S1[0]);
  doorLeaf(D, 1.4, 2.3, { style: 'plank', color: '#6a2320', rise: 0.7 });
  return assemble('corner-oriel', 'Corner merchant house', {
    ...K,
    ...rooms,
    cuts: [3.0, 5.72],
    axis: ['x', -1],
    doorAt: [dO.x - 0.7, 0.32, S0[1] - 0.16],
    smoke,
    anchors: { entrance: [dO.x, 0, 5], interior: [0, 0.3, 0] },
    foot: [11.8, 9.6],
    height: 13
  });
}

/* ---------- Public API ---------- */
registerFactories({ createFachwerkGable, createStepGable, createBellGable, createCornerOriel });
/** the same four by id */
ChristmasAssets.HOUSES = {
  'fachwerk-gable': ChristmasAssets.createFachwerkGable,
  'step-gable': ChristmasAssets.createStepGable,
  'bell-gable': ChristmasAssets.createBellGable,
  'corner-oriel': ChristmasAssets.createCornerOriel
};
