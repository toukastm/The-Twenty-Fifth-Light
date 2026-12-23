import * as THREE from 'three';
import { late } from '../../core/late.js';
import {
  Geo,
  TAU,
  archPts,
  archRise,
  chamferBox,
  circlePts,
  extrude,
  foilPts,
  hash2,
  lathe,
  lerp,
  part,
  placeAt,
  rectPts,
  segPts,
  shift,
  smooth,
  sweep,
  taperedHorn,
  tube,
  vec3
} from '../core/geometry.js';
import { materialLibrary } from '../materials/building.js';
import { bowPart, ribbonStrip, starTopper, surfaceOfRevolution, taperedTube } from '../parts/greenery.js';
import { lanternPart, wreath } from '../parts/facade.js';
import { addBox, candlePart, candlestickPart, cushion, firRope, spiralWalls } from '../parts/interior.js';
import { DARK_OAK } from '../parts/furniture.js';
const { PI, sin, cos, sqrt, abs, min, max, ceil, round, atan2, hypot, pow } = Math;

/* ---------- Rooms ---------- */
export const wreathOn = (K, x, y, z, ry, R = 0.24) => K.at(placeAt(x, y, z, { ry }), () => wreath(K, R));

/* ---------- Cathedral interior ---------- */

/* vaults */
export const ogiveProfile = (t, k = 1) => {
  const R = 2 * k;
  return sqrt(max(0, R * R - (R - t) ** 2)) / sqrt(R * R - (R - 1) ** 2);
};

/** quadripartite rib vault over 2a × 2b, springing at y = 0. sides limits which webs are built */
export const ribVault = (a, b, rise, o = {}) =>
  part(
    `vault${a}-${b}-${rise}${o.key || ''}`,
    k => {
      const g = new Geo(),
        nu = 7,
        nv = 14,
        h = (x, z) => rise * ogiveProfile(1 - min(abs(x / a), abs(z / b))),
        rr = o.rib || 0.085;
      for (let s = 0; s < 4; s++) {
        const X = s < 2,
          sg = s & 1 ? -1 : 1,
          A = X ? a : b,
          C = X ? b : a,
          P = (i, j) => {
            const u = i / nu,
              v = (j / nv) * 2 - 1,
              p = A * u * sg,
              q = C * u * v,
              y = rise * ogiveProfile(1 - abs(u * v));
            return X ? [p, y, q] : [q, y, p];
          },
          N = (i, j) => {
            const u = i / nu,
              v = (j / nv) * 2 - 1,
              t = 1 - abs(u * v),
              e = 0.01,
              d =
                ((-rise * (ogiveProfile(min(1, t + e)) - ogiveProfile(t - e))) / (min(1, t + e) - t + e) / C) *
                Math.sign(u * v),
              l = hypot(1, d);
            return X ? [0, -1 / l, d / l] : [d / l, -1 / l, 0];
          };
        for (let i = 0; i < nu; i++)
          for (let j = 0; j < nv; j++)
            g.quad(
              P(i, j),
              P(i + 1, j),
              P(i + 1, j + 1),
              P(i, j + 1),
              N(i, j),
              N(i + 1, j),
              N(i + 1, j + 1),
              N(i, j + 1)
            );
      }
      k.add('vault', g);
      const arc = f => Array.from({ length: 19 }, (_, i) => f(i / 9 - 1));
      for (const s of [-1, 1])
        k.add(
          'rib',
          taperedTube(
            arc(t => [t * a, rise * ogiveProfile(1 - abs(t)) - rr * 0.7, s * t * b]),
            Array(19).fill(rr),
            6,
            0.6
          )
        ); // diagonals
      for (const s of [-1, 1])
        k.add(
          'rib',
          taperedTube(
            arc(t => [t * a, rise * ogiveProfile(1 - abs(t)) - rr * 0.8, s * b]),
            Array(19).fill(rr * 1.5),
            6,
            0.6
          )
        );
      if (o.wall !== false)
        for (const s of [-1, 1])
          k.add(
            'rib',
            taperedTube(
              arc(t => [s * a, rise * ogiveProfile(1 - abs(t)) - rr * 0.5, t * b]),
              Array(19).fill(rr * 0.8),
              5,
              0.6
            )
          );
      k.add(
        'rib',
        lathe(
          [
            [0, -0.16],
            [rr * 1.6, -0.15],
            [rr * 2.6, -0.06],
            [rr * 2.4, 0.04]
          ],
          12
        ),
        {
          m: placeAt(0, rise - rr, 0)
        }
      );
      k.add(
        'goldSatin',
        lathe(
          [
            [0, -0.2],
            [rr * 1.1, -0.185],
            [rr * 1.4, -0.155],
            [rr * 1.1, -0.14]
          ],
          10
        ),
        {
          m: placeAt(0, rise - rr, 0)
        }
      );
      for (let i = 0; i < 6; i++)
        k.add(
          'goldSatin',
          taperedHorn(
            [
              [0, -0.17, 0],
              [rr * 1.4, -0.16, 0],
              [rr * 2.2, -0.1, 0]
            ],
            [0.02, 0.04, 0.01],
            4
          ),
          {
            m: placeAt(0, rise - rr, 0, { ry: (i * TAU) / 6 })
          }
        );
    },
    { cast: false }
  );

/* wall elevation. Frame: x along the wall, z = 0 on its outer face, nave side at z = −.6 */
export const arcMould = (k, w, sp, y0, z, s) =>
  k.add(
    'rib',
    sweep(
      [
        [0.16, 0],
        [0.16, 0.05],
        [0.1, 0.09],
        [0.05, 0.05],
        [0, 0.03],
        [0, -0.02]
      ],
      archPts(w, sp, 1, 8, sp > 2.5 && y0 ? 2.84 : 0).map(p => [p[0], p[1] + y0])
    ),
    { m: s > 0 ? placeAt(0, 0, z) : placeAt(0, 0, z, { ry: PI }) }
  );

/** great arcade of one bay, floor to gallery */
export function arcade(k, L, spring = 2.85) {
  const w = L - 1.0;
  k.add(
    'lining',
    extrude(
      [[-L / 2, 2.8], [-L / 2, 5.55], [L / 2, 5.55], [L / 2, 2.8], ...archPts(w, spring, 1, 9, 2.8).reverse()],
      [],
      0.6
    ),
    { m: placeAt(0, 0.9, -0.6) }
  );
  arcMould(k, w, spring, 0.9, 0, 1);
  arcMould(k, w, spring, 0.9, -0.6, -1);
  const r = archRise(w, 1),
    y = 0.9 + spring + r * 0.62;
  for (const s of [-1, 1])
    if (L > 3)
      k.add('rib', extrude(circlePts(s * L * 0.4, y, 0.24, 20), [foilPts(s * L * 0.4, y, 0.19, 4, 0, 4)], 0.05), {
        m: placeAt(0, 0, -0.6, { ry: PI }).multiply(placeAt(0, 0, 0))
      });
}

/** gallery storey: twin arches on a colonnette, pierced balustrade, string courses */
export function galleryWall(k, L, rail = true) {
  const c = (L - 0.74) / 2,
    w = c - 0.16,
    sp = 2.42 - archRise(w, 1);
  k.add(
    'lining',
    extrude(
      rectPts(0, 0, L, 2.95),
      [-1, 1].map(s => shift(archPts(w, sp, 1, 7, 0.02), (s * c) / 2, 0.13)),
      0.5
    ),
    { m: placeAt(0, 6.45, -0.58) }
  );
  for (const s of [-1, 1]) {
    k.add(
      'rib',
      sweep(
        [
          [0.1, 0],
          [0.1, 0.04],
          [0.05, 0.07],
          [0, 0.02]
        ],
        archPts(w, sp, 1, 7, 0.02).map(p => [p[0] + (s * c) / 2, p[1] + 6.58])
      ),
      { m: placeAt(0, 0, -0.58, { ry: PI }) }
    );
  }
  k.add(
    'rib',
    lathe(
      [
        [0.09, 0],
        [0.09, 0.06],
        [0.055, 0.1],
        [0.055, sp - 0.12],
        [0.09, sp - 0.03],
        [0.1, sp]
      ],
      10
    ),
    {
      m: placeAt(0, 6.6, -0.64)
    }
  );
  for (const y of [6.42, 9.4])
    k.add(
      'rib',
      sweep(
        [
          [0.1, 0],
          [0.1, 0.08],
          [0, 0.16],
          [-0.08, 0.06],
          [-0.08, 0]
        ],
        [
          [-L / 2, y],
          [L / 2, y]
        ]
      ),
      {
        m: placeAt(0, 0, -0.58, { ry: PI })
      }
    );
  if (rail) {
    const n = max(1, round(L / 0.9));
    for (let i = 0; i < n; i++)
      k.put(late.parapetPart(), placeAt(((i + 0.5) * L) / n - L / 2, 6.6, -0.36, { s: [L / n / 0.9, 1, 1] }));
  }
}

/** lean-to behind the gallery: floor, back wall with blind arcade, timber ceiling. depth measured outward from z = 0 */
export function galleryRoom(k, L, depth = 2.65, far = 4.95) {
  k.add(
    'lining',
    new Geo().quadFlat([-L / 2, 6.48, depth], [L / 2, 6.48, depth], [L / 2, 6.48, far], [-L / 2, 6.48, far], [0, 1, 0]),
    { color: '#8f8a80' }
  );
  k.add(
    'marble',
    new Geo().quadFlat([-L / 2, 6.6, -0.1], [L / 2, 6.6, -0.1], [L / 2, 6.6, depth], [-L / 2, 6.6, depth], [0, 1, 0])
  );
  k.add(
    'lining',
    new Geo().quadFlat(
      [-L / 2, 6.6, depth],
      [L / 2, 6.6, depth],
      [L / 2, 9.05, depth],
      [-L / 2, 9.05, depth],
      [0, 0, -1]
    )
  );
  for (const s of [-1, 1])
    k.add(
      'rib',
      lathe(
        [
          [0.07, 0],
          [0.07, 0.05],
          [0.045, 0.09],
          [0.045, 1.7],
          [0.08, 1.8],
          [0.09, 1.86]
        ],
        8
      ),
      {
        m: placeAt(s * L * 0.25, 6.6, depth - 0.05)
      }
    );
}

/** its timber ceiling: hidden together with the storey above so the gallery can be seen from overhead */
export function galleryCeiling(k, L, depth = 2.65) {
  k.add(
    'board',
    new Geo().quadFlat(
      [-L / 2, 9.42, -0.1],
      [L / 2, 9.42, -0.1],
      [L / 2, 8.82, depth],
      [-L / 2, 8.82, depth],
      [0, -1, 0]
    ),
    { color: '#8a6a4c' }
  );
  for (let i = 0; i < 4; i++)
    k.add('timber', chamferBox(0.12, 0.16, depth + 0.1, 0.015), {
      m: placeAt(((i + 0.5) * L) / 4 - L / 2, 9.02, depth / 2 - 0.05, { rx: atan2(0.6, depth + 0.1) }),
      uv: 'box',
      grain: 2
    });
}
export const arcadePart = L =>
  part('elev0-' + L.toFixed(2), k => k.at(placeAt(3.3, 0, 0, { ry: PI / 2 }), () => arcade(k, L)));
export const galleryPart = (L, room = true, far) =>
  part('elev1-' + L.toFixed(2) + room + (far || ''), k =>
    k.at(placeAt(3.3, 0, 0, { ry: PI / 2 }), () => {
      galleryWall(k, L);
      if (room) galleryRoom(k, L, 2.65, far);
    })
  );
export const galleryCeilingPart = L =>
  part('elev2-' + L.toFixed(2), k => k.at(placeAt(3.3, 0, 0, { ry: PI / 2 }), () => galleryCeiling(k, L)));

/* piers. Local −x looks into the nave */
const pierBaseProfile = r => [
  [0, 0],
  [r * 1.42, 0],
  [r * 1.42, 0.12],
  [r * 1.3, 0.18],
  [r * 1.34, 0.34],
  [r * 1.12, 0.46],
  [r * 1.08, 0.54]
];
const capitalProfile = r => [
  [r * 0.98, 0],
  [r * 1.06, 0.04],
  [r * 1.0, 0.1],
  [r * 1.04, 0.3],
  [r * 1.3, 0.46],
  [r * 1.36, 0.52],
  [r * 1.36, 0.6],
  [0, 0.6]
];
const leafRing = (k, r, y, n, s = 0.16) => {
  for (let i = 0; i < n; i++)
    k.add(
      'goldSatin',
      taperedHorn(
        [
          [r, 0, 0],
          [r + s * 0.55, s * 0.9, 0],
          [r + s * 0.95, s * 1.15, 0],
          [r + s * 0.9, s * 0.8, 0]
        ],
        [0.05, 0.055, 0.04, 0.012],
        4
      ),
      { m: placeAt(0, y, 0, { ry: (i * TAU) / n + 0.2 }) }
    );
};

/** compound pier: core, eight shafts, moulded base, gilded leaf capital; nave shafts rise past it to the vault */
export const navePierPart = (r, nave) =>
  part(`pier0-${r}-${nave}`, k => {
    const H = 2.85;
    k.add('rib', new THREE.CylinderGeometry(r * 0.84, r * 0.84, H, 20), { m: placeAt(0, 0.9 + H / 2, 0) });
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        q = i & 1 ? r * 0.16 : r * 0.24;
      k.add('rib', new THREE.CylinderGeometry(q, q, H, 9), {
        m: placeAt(sin(a) * r * 0.84, 0.9 + H / 2, cos(a) * r * 0.84)
      });
    }
    k.add('rib', lathe(pierBaseProfile(r), 16), { m: placeAt(0, 0.9, 0) });
    k.add('rib', lathe(capitalProfile(r), 16), { m: placeAt(0, 3.2, 0) });
    leafRing(k, r * 0.98, 3.32, 12, r * 0.42);
    if (nave)
      for (const z of [-0.17, 0, 0.17])
        k.add('rib', new THREE.CylinderGeometry(z ? 0.062 : 0.09, z ? 0.062 : 0.09, 2.75, 8), {
          m: placeAt(-0.4 - (z ? 0 : 0.05), 5.1, z)
        });
  });
const wallShafts = (k, y0, y1) => {
  for (const z of [-0.17, 0, 0.17])
    k.add('rib', new THREE.CylinderGeometry(z ? 0.062 : 0.09, z ? 0.062 : 0.09, y1 - y0, 8), {
      m: placeAt(-0.4 - (z ? 0 : 0.05), (y0 + y1) / 2, z)
    });
};
export const galleryShaftPart = () =>
  part('pier1', k => {
    wallShafts(k, 6.4, 9.42);
  });
export const vaultShaftPart = () =>
  part('pier2', k => {
    wallShafts(k, 9.42, 13);
    for (const y of [9.46, 11.2]) k.add('rib', chamferBox(0.3, 0.09, 0.56, 0.03), { m: placeAt(-0.4, y, 0) });
    k.add(
      'rib',
      lathe(
        [
          [0.1, 0],
          [0.2, 0.06],
          [0.18, 0.12],
          [0.2, 0.26],
          [0.33, 0.4],
          [0.36, 0.5],
          [0, 0.5]
        ],
        14
      ),
      {
        m: placeAt(-0.4, 12.62, 0)
      }
    );
    for (let i = 0; i < 7; i++)
      k.add(
        'goldSatin',
        taperedHorn(
          [
            [0.18, 0, 0],
            [0.26, 0.12, 0],
            [0.33, 0.15, 0],
            [0.32, 0.09, 0]
          ],
          [0.04, 0.045, 0.03, 0.01],
          4
        ),
        { m: placeAt(-0.4, 12.78, 0, { ry: PI / 2 + (i * PI) / 6 }) }
      );
  });

/** slender pier between the aisles, and the matching wall respond */
export const aislePierPart = () =>
  part('pierA', k => {
    const H = 3.0,
      r = 0.27;
    k.add('rib', new THREE.CylinderGeometry(r * 0.8, r * 0.8, H, 14), { m: placeAt(0, 0.9 + H / 2, 0) });
    for (let i = 0; i < 4; i++)
      k.add('rib', new THREE.CylinderGeometry(0.07, 0.07, H, 8), {
        m: placeAt(sin((i * PI) / 2) * r * 0.86, 0.9 + H / 2, cos((i * PI) / 2) * r * 0.86)
      });
    k.add('rib', lathe(pierBaseProfile(r), 14), { m: placeAt(0, 0.9, 0) });
    k.add('rib', lathe(capitalProfile(r), 14), { m: placeAt(0, 3.35, 0) });
    leafRing(k, r * 0.98, 3.45, 9, 0.12);
  });

/* furnishings */
export const pewPart = () =>
  part('pew', k => {
    const W = 1.62;
    addBox(k, 'oak', W, 0.045, 0.36, 0, 0.46, 0, DARK_OAK);
    addBox(k, 'oak', W, 0.5, 0.035, 0, 0.72, -0.2, DARK_OAK, 0.008, { rx: -0.1 });
    addBox(k, 'oak', W, 0.05, 0.09, 0, 0.98, -0.22, DARK_OAK);
    addBox(k, 'oak', W, 0.035, 0.16, 0, 0.74, -0.3, DARK_OAK);
    addBox(k, 'oak', W, 0.05, 0.12, 0, 0.14, -0.42, DARK_OAK);
    for (const s of [-1, 1]) {
      k.add(
        'oak',
        extrude(
          [
            [-0.24, 0],
            [-0.27, 0.95],
            [-0.2, 1.06],
            [-0.12, 1.02],
            [-0.1, 0.7],
            [0.16, 0.6],
            [0.22, 0.5],
            [0.2, 0]
          ],
          [foilPts(-0.02, 0.3, 0.1, 4, 0, 4)],
          0.055,
          0.01
        ),
        { m: placeAt((s * W) / 2 + 0.027, 0, 0, { ry: -PI / 2 }), color: DARK_OAK }
      );
    }
    for (const x of [-0.5, 0.1, 0.55]) addBox(k, 'paint', 0.11, 0.035, 0.16, x, 0.775, -0.3, '#6b1d1d', 0.006);
  });
const organPipePart = () =>
  part('pipe', k => {
    k.add(
      'tin',
      lathe(
        [
          [0.003, 0],
          [0.5, 0.13],
          [0.5, 1],
          [0.44, 1],
          [0.44, 0.9]
        ],
        14
      )
    );
    k.add(
      'soot',
      new Geo().quadFlat([-0.26, 0.14, 0.47], [0.26, 0.14, 0.47], [0.17, 0.19, 0.485], [-0.17, 0.19, 0.485], [0, 0, 1])
    );
    k.add(
      'goldSatin',
      extrude(
        [
          [-0.3, 0.12],
          [0, 0.145],
          [0.3, 0.12],
          [0.3, 0.135],
          [0, 0.16],
          [-0.3, 0.135]
        ],
        [],
        0.02
      ),
      {
        m: placeAt(0, 0, 0.49)
      }
    );
  });

/** Gothic organ case on the loft floor: two towers of pipes, low centre below the rose, console */
export const organPart = () =>
  part('organ', k => {
    const c = '#6a4226';
    for (const s of [-1, 1]) {
      k.at(placeAt(s * 2.05, 0, 0), () => {
        addBox(k, 'oak', 1.5, 1.9, 0.9, 0, 0.95, 0, c, 0.03);
        for (const x of [-0.71, 0.71]) addBox(k, 'oak', 0.13, 5.6, 0.84, x, 2.8, 0, c, 0.02);
        for (let i = 0; i < 7; i++) {
          const x = (i - 3) * 0.18,
            h = 3.1 - abs(i - 3) * 0.26;
          k.put(organPipePart(), placeAt(x, 1.95, 0.34 - abs(i - 3) * 0.05, { s: [0.165, h, 0.165] }));
        }
        addBox(k, 'oak', 1.5, 0.12, 0.95, 0, 1.94, 0, '#b8923f', 0.03);
        k.add(
          'oak',
          extrude(
            [
              [-0.78, 5.1],
              [-0.78, 5.6],
              [0, 6.7],
              [0.78, 5.6],
              [0.78, 5.1],
              ...segPts(1.3, 5.1, 0.42, 10, 5.1).slice(1, -1).reverse()
            ],
            [foilPts(0, 5.95, 0.2, 4, 0, 5)],
            0.1,
            0.012
          ),
          { m: placeAt(0, 0, 0.4), color: c }
        );
        k.add(
          'goldSatin',
          sweep(
            [
              [0.04, 0],
              [0.04, 0.04],
              [-0.04, 0.04],
              [-0.04, 0]
            ],
            [
              [-0.8, 5.6],
              [0, 6.74],
              [0.8, 5.6]
            ]
          ),
          {
            m: placeAt(0, 0, 0.5)
          }
        );
        for (const x of [-0.75, 0.75]) {
          addBox(k, 'oak', 0.16, 0.5, 0.16, x, 5.8, 0.42, c);
          k.add(
            'goldSatin',
            lathe(
              [
                [0.1, 0],
                [0.02, 0.62],
                [0.05, 0.66],
                [0, 0.78]
              ],
              6
            ),
            { m: placeAt(x, 6.05, 0.42) }
          );
        }
        k.add(
          'goldSatin',
          lathe(
            [
              [0.05, 0],
              [0.1, 0.1],
              [0.03, 0.2],
              [0.07, 0.32],
              [0, 0.46]
            ],
            8
          ),
          {
            m: placeAt(0, 6.72, 0.45)
          }
        );
      });
    }
    addBox(k, 'oak', 2.5, 1.7, 0.8, 0, 0.85, 0, c, 0.03);
    for (let i = 0; i < 15; i++)
      k.put(organPipePart(), placeAt((i - 7) * 0.155, 1.72, 0.22, { s: [0.13, 1.5 - abs(i - 7) * 0.06, 0.13] }));
    for (let i = 0; i < 6; i++)
      k.add(
        'oak',
        sweep(
          [
            [0.02, 0],
            [0.01, 0.02],
            [-0.02, 0]
          ],
          archPts(0.3, 0.75, 1, 5, 0.2),
          { closed: true }
        ),
        {
          m: placeAt((i - 2.5) * 0.4, 0, 0.41),
          color: '#b8923f'
        }
      );
    addBox(k, 'oak', 2.5, 0.09, 0.9, 0, 1.72, 0, '#b8923f', 0.02);
    k.at(placeAt(0, 0, 1.25), () => {
      addBox(k, 'oak', 1.5, 0.75, 0.5, 0, 0.38, 0, c, 0.02);
      addBox(k, 'oak', 1.5, 0.5, 0.2, 0, 1.0, -0.2, c, 0.02);
      for (let m = 0; m < 3; m++) {
        addBox(k, 'ceramic', 1.0, 0.02, 0.13, 0, 0.79 + m * 0.07, 0.12 - m * 0.1, '#f4ecd8', 0.004);
        for (let i = 0; i < 22; i++)
          if (![2, 6, 9, 13, 16, 20].includes(i))
            addBox(k, 'soot', 0.02, 0.016, 0.08, (i - 10.5) * 0.045, 0.806 + m * 0.07, 0.1 - m * 0.1, undefined, 0.002);
      }
      addBox(k, 'oak', 0.9, 0.05, 0.3, 0, 0.52, 0.72, DARK_OAK);
      for (const s of [-1, 1]) addBox(k, 'oak', 0.06, 0.5, 0.28, s * 0.38, 0.25, 0.72, DARK_OAK);
      addBox(k, 'fabric', 0.34, 0.22, 0.01, 0, 1.22, -0.02, [1.5, 1.45, 1.3], 0.002, { rx: -0.2 });
      for (const s of [-1, 1]) k.put(candlestickPart(), placeAt(s * 0.62, 1.25, -0.2));
    });
  });

/** seven-branched brass floor candelabrum, 1.9 m */
export const candelabrumPart = () =>
  part('candelabrum', k => {
    k.add(
      'brass',
      lathe(
        [
          [0, 0],
          [0.26, 0],
          [0.27, 0.04],
          [0.16, 0.09],
          [0.07, 0.14],
          [0.05, 0.24],
          [0.09, 0.32],
          [0.05, 0.4],
          [0.035, 0.7],
          [0.07, 0.78],
          [0.035, 0.86],
          [0.03, 1.15],
          [0.07, 1.22],
          [0.03, 1.3],
          [0.025, 1.62],
          [0.06, 1.66],
          [0.05, 1.7],
          [0, 1.7]
        ],
        18
      )
    );
    k.put(candlePart(0.22), placeAt(0, 1.7, 0));
    for (let i = 0; i < 3; i++)
      for (const s of [-1, 1]) {
        const R = 0.16 + i * 0.14;
        k.add(
          'brass',
          tube(
            [
              [0, 1.14 + (2 - i) * 0.05, 0],
              [s * R * 0.6, 1.2 + (2 - i) * 0.04 - 0.05, 0],
              [s * R, 1.36, 0],
              [s * R, 1.56, 0]
            ],
            0.013,
            16,
            6
          )
        );
        k.add(
          'brass',
          lathe(
            [
              [0, 0],
              [0.035, 0.004],
              [0.045, 0.02],
              [0.018, 0.024]
            ],
            10
          ),
          { m: placeAt(s * R, 1.56, 0) }
        );
        k.put(candlePart(0.16), placeAt(s * R, 1.575, 0));
      }
    for (let i = 0; i < 3; i++)
      k.add(
        'brass',
        taperedHorn(
          [
            [0.18, 0.05, 0],
            [0.3, 0.05, 0],
            [0.34, 0.02, 0]
          ],
          [0.04, 0.035, 0.03],
          5
        ),
        {
          m: placeAt(0, 0, 0, { ry: (i * TAU) / 3 })
        }
      );
  });

/** fir garland wound round a pier with a red ribbon, lights and bow. Pier radius ≈ .46 */
export const pierGarlandPart = () =>
  part('pierGarland', k => {
    const p = [],
      q = [],
      R = 0.6;
    for (let i = 0; i <= 46; i++) {
      const t = i / 46,
        a = t * TAU * 2.4;
      p.push(vec3(sin(a) * R, 1.75 + t * 1.5, cos(a) * R));
      q.push(vec3(sin(a + 0.9) * (R - 0.02), 1.75 + t * 1.5, cos(a + 0.9) * (R - 0.02)));
    }
    firRope(k, p, { drape: 0, size: 0.72, density: 24, spacing: 0.19 });
    k.add(
      'ribbon',
      ribbonStrip(q, (i, t) => vec3(0, 0.07, 0), 0.14)
    );
    k.put(bowPart(true), placeAt(-R - 0.03, 3.22, 0, { ry: -PI / 2, s: 0.55 }));
  });

/** Wichern-style Advent wreath, 3 m across, on four red ribbons */
export const greatWreathPart = () =>
  part('greatWreath', k => {
    const R = 1.45;
    for (const [r, y, s] of [
      [R, 0, 1.25],
      [R - 0.1, 0.1, 1.1],
      [R + 0.1, 0.06, 1.1]
    ]) {
      const p = [];
      for (let i = 0; i <= 30; i++) p.push(vec3(sin((i * TAU) / 30) * r, y, cos((i * TAU) / 30) * r));
      firRope(k, p, { drape: 0, size: s, density: 30, spacing: 0.24, seed: round(r * 40) });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + PI / 4,
        x = sin(a) * R,
        z = cos(a) * R;
      k.add(
        'ceramic',
        lathe(
          [
            [0, 0],
            [0.1, 0],
            [0.1, 0.5],
            [0.085, 0.52],
            [0.02, 0.5],
            [0, 0.5]
          ],
          18
        ),
        {
          m: placeAt(x, 0.08, z),
          color: '#f2e6cc'
        }
      );
      k.add(
        'flame',
        lathe(
          [
            [0, 0],
            [0.03, 0.04],
            [0.034, 0.08],
            [0.018, 0.15],
            [0, 0.2]
          ],
          8
        ),
        { m: placeAt(x, 0.6, z) }
      );
      k.put(bowPart(true), placeAt(x * 1.13, -0.02, z * 1.13, { ry: a, s: 0.6 }));
    }
    for (let i = 0; i < 20; i++) {
      if (i % 5 === 2) continue;
      const a = (i * TAU) / 20;
      k.put(candlePart(0.16), placeAt(sin(a) * R, 0.12, cos(a) * R, { s: 1.5 }));
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      k.add(
        'ribbon',
        ribbonStrip(
          [0, 0.25, 0.5, 0.75, 1].map(t =>
            vec3(sin(a) * R * (1 - t * 0.93), 0.1 + t * 1.5, cos(a) * R * (1 - t * 0.93))
          ),
          () => vec3(cos(a), 0, -sin(a)).multiplyScalar(0.06),
          0.12
        )
      );
    }
    k.add('brass', new THREE.TorusGeometry(0.1, 0.018, 8, 20), { m: placeAt(0, 1.68, 0) });
  });

/** robed crib figure, 1 m tall: gown, mantle, face, hands. pose 'stand' | 'kneel' */
const cribFigurePart = (key, gown, mantle, o = {}) =>
  part('crib-' + key, k => {
    const K0 = o.kneel ? 0.68 : 1,
      skin = o.skin || [0.95, 0.68, 0.5];
    k.add(
      'fabric',
      surfaceOfRevolution(
        (t, a) => {
          const r = lerp(0.17, 0.07, pow(t, 0.7)) * (1 + 0.1 * cos(a * 7 + t * 3) * (1 - t));
          return [r, t * 0.8 * K0];
        },
        28,
        10
      ),
      { color: gown }
    );
    k.add(
      'fabric',
      surfaceOfRevolution(
        (t, a) => {
          const op = smooth(-0.2, 0.75, cos(a)),
            r = lerp(0.205, 0.085, pow(t, 0.8)) * (1 + 0.07 * cos(a * 5 + 1) * (1 - t)) * (1 - op * 0.24);
          return [r, 0.03 + t * 0.8 * K0];
        },
        28,
        10
      ),
      { m: placeAt(0, 0, -0.015), color: mantle }
    );
    const y = 0.82 * K0;
    k.add('ceramic', new THREE.SphereGeometry(0.068, 16, 12), {
      m: placeAt(0, y + 0.075, 0.01, { s: [0.9, 1.12, 0.95] }),
      color: skin
    });
    if (o.veil)
      k.add(
        'fabric',
        lathe(
          [
            [0.1, -0.1],
            [0.088, 0],
            [0.085, 0.08],
            [0.05, 0.13],
            [0, 0.145]
          ],
          16
        ),
        {
          m: placeAt(0, y + 0.02, -0.018, { rx: -0.1 }),
          color: mantle
        }
      );
    else
      k.add('fabric', new THREE.SphereGeometry(0.073, 14, 10, 0, TAU, 0, PI * 0.55), {
        m: placeAt(0, y + 0.085, -0.012, { rx: -0.35 }),
        color: o.hair || '#3a2414'
      });
    if (o.beard)
      k.add(
        'fabric',
        lathe(
          [
            [0, -0.1],
            [0.03, -0.07],
            [0.045, -0.02],
            [0.04, 0.02]
          ],
          10
        ),
        {
          m: placeAt(0, y + 0.04, 0.035),
          color: o.hair || '#3a2414'
        }
      );
    if (o.crown) {
      k.add('gold', new THREE.CylinderGeometry(0.07, 0.062, 0.035, 16, 1, true), { m: placeAt(0, y + 0.145, 0) });
      for (let i = 0; i < 7; i++)
        k.add(
          'gold',
          taperedHorn(
            [
              [sin((i * TAU) / 7) * 0.068, y + 0.155, cos((i * TAU) / 7) * 0.068],
              [sin((i * TAU) / 7) * 0.078, y + 0.205, cos((i * TAU) / 7) * 0.078]
            ],
            [0.014, 0.003],
            4
          )
        );
    }
    for (const s of [-1, 1]) {
      k.add(
        'fabric',
        taperedTube(
          [
            [s * 0.085, y - 0.04, 0],
            [s * 0.14, y - 0.18, 0.05],
            [s * 0.035, y - 0.2, 0.16]
          ],
          [0.04, 0.042, 0.03],
          8,
          0.3
        ),
        { color: mantle }
      );
      k.add('ceramic', new THREE.SphereGeometry(0.024, 8, 6), { m: placeAt(s * 0.022, y - 0.19, 0.18), color: skin });
    }
    if (o.gift)
      k.add(
        'gold',
        lathe(
          [
            [0, 0],
            [0.04, 0],
            [0.05, 0.04],
            [0.02, 0.07],
            [0.045, 0.09],
            [0.03, 0.14],
            [0, 0.17]
          ],
          12
        ),
        {
          m: placeAt(0, y - 0.2, 0.22)
        }
      );
    if (o.staff)
      k.add(
        'oak',
        tube(
          [
            [0.17, 0, 0.12],
            [0.17, 0.95, 0.12],
            [0.15, 1.08, 0.12],
            [0.09, 1.08, 0.12],
            [0.085, 1.0, 0.12]
          ],
          0.011,
          24,
          6
        )
      );
  });
const cribAnimalPart = (key, c, o = {}) =>
  part('beast-' + key, k => {
    const s = o.s || 1,
      w = o.wool;
    k.add('fabric', cushion(0.5 * s, 0.3 * s, 0.24 * s, 0.6), { m: placeAt(0, 0.42 * s, 0), color: c });
    if (w)
      for (let i = 0; i < 26; i++)
        k.add('fabric', new THREE.IcosahedronGeometry(0.06 * s, 1), {
          m: placeAt(
            (hash2(i, 1) - 0.5) * 0.42 * s,
            (0.42 + (hash2(i, 2) - 0.4) * 0.24) * s,
            (hash2(i, 3) - 0.5) * 0.22 * s
          ),
          color: c
        });
    for (const x of [-0.17, 0.17])
      for (const z of [-0.07, 0.07])
        k.add(
          'fabric',
          taperedTube(
            [
              [x * s, 0.36 * s, z * s],
              [x * 1.05 * s, 0, z * s]
            ],
            [0.036 * s, 0.026 * s],
            7,
            0.2
          ),
          {
            color: w ? '#3a2c22' : c
          }
        );
    k.add(
      'fabric',
      taperedTube(
        [
          [0.2 * s, 0.46 * s, 0],
          [0.33 * s, (0.62 + (o.low ? -0.14 : 0)) * s, 0]
        ],
        [0.09 * s, 0.065 * s],
        9,
        0.2
      ),
      { color: c }
    );
    k.add(
      'fabric',
      taperedTube(
        [
          [0.31 * s, (0.64 + (o.low ? -0.14 : 0)) * s, 0],
          [0.49 * s, (0.54 + (o.low ? -0.16 : 0)) * s, 0]
        ],
        [0.072 * s, 0.045 * s],
        9,
        0.2
      ),
      { color: w ? '#3a2c22' : c }
    );
    for (const q of [-1, 1]) {
      k.add(
        'fabric',
        taperedHorn(
          [
            [0.3 * s, (0.7 + (o.low ? -0.14 : 0)) * s, q * 0.05 * s],
            [0.27 * s, (o.ears || 0.78) * s + (o.low ? -0.14 : 0) * s, q * 0.09 * s]
          ],
          [0.03 * s, 0.008],
          4
        ),
        { color: c }
      );
      if (o.horns)
        k.add(
          'ceramic',
          tube(
            [
              [0.32 * s, 0.7 * s, q * 0.05 * s],
              [0.33 * s, 0.74 * s, q * 0.14 * s],
              [0.36 * s, 0.84 * s, q * 0.15 * s]
            ],
            0.016 * s,
            10,
            5
          ),
          { color: '#e6d8b8' }
        );
    }
  });

/** the Krippe: thatched stable, Holy Family, ox & ass, shepherds, three kings, star. 4.2 × 2.2 m, faces +z */
export const nativityPart = () =>
  part('krippe', k => {
    addBox(k, 'board', 4.4, 0.3, 2.4, 0, 0.15, 0.1, '#7a5a3e', 0.03);
    k.add('straw', cushion(4.1, 0.22, 2.1, 0.3), { m: placeAt(0, 0.32, 0.1) });
    k.at(placeAt(0, 0.4, -0.35), () => {
      for (const x of [-1.25, 1.25])
        for (const z of [-0.6, 0.55])
          k.add(
            'timber',
            taperedTube(
              [
                [x, 0, z],
                [x * 1.01, 0.9, z],
                [x * 0.99, 1.75, z]
              ],
              [0.075, 0.065, 0.06],
              7,
              0.5
            ),
            {
              uv: 'keep'
            }
          );
      addBox(k, 'timber', 2.8, 0.12, 0.12, 0, 1.75, 0.55);
      addBox(k, 'timber', 2.8, 0.12, 0.12, 0, 1.75, -0.6);
      for (const s of [-1, 1]) {
        for (const z of [-0.6, 0.55])
          addBox(k, 'timber', 1.62, 0.11, 0.11, s * 0.64, 2.16, z, undefined, 0.012, { rz: -s * 0.58 });
        for (let i = 0; i < 9; i++)
          for (let j = 0; j < 12; j++)
            k.add('straw', chamferBox(0.28, 0.035, 0.16, 0.01), {
              m: placeAt(s * (0.06 + i * 0.165), 2.66 - i * 0.108 + hash2(i, j) * 0.03, -0.82 + j * 0.145, {
                rz: -s * (0.58 + hash2(j, i) * 0.12),
                ry: (hash2(i, j + 5) - 0.5) * 0.2
              }),
              color: [lerp(0.75, 1.15, hash2(i, j)), lerp(0.7, 1.1, hash2(i, j)), 0.9]
            });
        k.add('snow', new Geo(), {});
      }
      for (let i = 0; i < 12; i++)
        addBox(
          k,
          'board',
          0.2,
          1.7,
          0.03,
          -1.15 + i * 0.21,
          0.85,
          -0.62,
          [lerp(0.7, 1, hash2(i, 4)), lerp(0.66, 0.95, hash2(i, 4)), 0.8],
          0.004
        );
      addBox(k, 'timber', 0.1, 1.1, 0.1, 0, 2.15, 0.55);
      k.put(starTopper(), placeAt(0, 3.05, 0.62, { s: 0.3 }));
      k.put(lanternPart(), placeAt(1.0, 1.55, 0.48, { ry: PI, s: 0.55 }));
      const gl = [];
      for (let i = 0; i <= 8; i++) gl.push(vec3(-1.45 + i * 0.3625, 1.9 + (1 - abs(i - 4) / 4) * 0.94, 0.72));
      firRope(k, gl, { drape: 0.04, tie: 0.36, size: 0.6 });
    });
    k.at(placeAt(0, 0.42, 0.05), () => {
      for (const s of [-1, 1])
        for (const q of [-1, 1])
          addBox(k, 'oak', 0.035, 0.42, 0.035, s * 0.18, 0.17, q * 0.02, DARK_OAK, 0.006, { rx: q * 0.6 });
      addBox(k, 'oak', 0.5, 0.03, 0.03, 0, 0.26, 0.1, DARK_OAK);
      addBox(k, 'oak', 0.5, 0.03, 0.03, 0, 0.26, -0.1, DARK_OAK);
      k.add('straw', cushion(0.5, 0.14, 0.28, 0.5), { m: placeAt(0, 0.32, 0) });
      k.add('fabric', cushion(0.3, 0.1, 0.13, 0.6), { m: placeAt(0.02, 0.4, 0), color: [1.6, 1.55, 1.45] });
      k.add('ceramic', new THREE.SphereGeometry(0.048, 14, 10), {
        m: placeAt(-0.17, 0.42, 0.0),
        color: [0.98, 0.74, 0.56]
      });
      for (let i = 0; i < 12; i++)
        k.add(
          'gold',
          taperedHorn(
            [
              [-0.2, 0.44, 0],
              [-0.2 + sin((i * TAU) / 12) * 0.02, 0.44 + cos((i * TAU) / 12) * 0.13, -0.04 + sin((i * TAU) / 12) * 0.13]
            ],
            [0.007, 0.002],
            4
          )
        );
    });
    const at = (p, x, z, ry, s = 1) => k.put(p, placeAt(x, 0.41, z, { ry, s }));
    at(cribFigurePart('mary', '#b8c8de', '#24468c', { veil: true, kneel: true }), -0.5, 0.0, 1.2, 1.05);
    at(cribFigurePart('joseph', '#7a5a38', '#5a3a22', { beard: true, staff: true }), 0.5, -0.1, -1.1, 1.05);
    at(cribAnimalPart('ox', '#6b4630', { s: 1.45, horns: true, low: true }), -0.62, -0.62, -0.5);
    at(cribAnimalPart('ass', '#7c7670', { s: 1.3, ears: 0.92, low: true }), 0.66, -0.62, PI + 0.5);
    at(
      cribFigurePart('melchior', '#8c1c24', '#c99a3a', {
        crown: true,
        beard: true,
        hair: '#d8d2c6',
        gift: true,
        kneel: true
      }),
      0.95,
      0.78,
      -2.2
    );
    at(
      cribFigurePart('caspar', '#1f5a46', '#6b1d4a', { crown: true, gift: true, hair: '#5a3418', beard: true }),
      1.5,
      0.45,
      -1.8
    );
    at(
      cribFigurePart('balthasar', '#22408a', '#d8a03a', {
        crown: true,
        gift: true,
        skin: [0.22, 0.12, 0.075],
        hair: '#120c08'
      }),
      1.8,
      0.95,
      -1.95
    );
    at(
      cribFigurePart('shepherd', '#8a7350', '#4a3a28', { beard: true, staff: true, hair: '#4a3a2a' }),
      -1.45,
      0.4,
      1.6
    );
    at(cribFigurePart('boy', '#a08458', '#6b4a2c', { hair: '#8a5a2c', kneel: true }), -1.05, 0.85, 2.3, 0.85);
    for (const [x, z, a] of [
      [-1.75, 0.95, 0.3],
      [-1.35, 1.05, -0.6],
      [-1.85, 0.1, 1.1],
      [-0.45, 0.95, 2.4]
    ])
      at(cribAnimalPart('sheep', '#e6dcc6', { s: 0.72, wool: true }), x, z, a);
  });
const altarSaint = q =>
  cribFigurePart(
    'saint' + q,
    ['#e8c98a', '#d8d2c0', '#c98f5a', '#b9c4d0', '#d8a0a0'][q],
    ['#d8a23a', '#a3261f', '#28507a', '#d8a23a', '#1f5a46'][q],
    {
      veil: q === 0,
      beard: q === 1 || q === 3,
      staff: q === 3,
      crown: q === 2,
      hair: ['#5a3418', '#8a8478', '#4a2a14', '#3a2414', '#6b3e1c'][q]
    }
  );

/** winged gilded high altar: painted wings, saints in niches, openwork crown */
export const highAltarPart = () =>
  part('highAltar', k => {
    addBox(k, 'lining', 3.0, 1.0, 1.0, 0, 0.5, 0.25, undefined, 0.03);
    addBox(k, 'marble', 3.2, 0.1, 1.2, 0, 1.05, 0.25, undefined, 0.02);
    addBox(k, 'fabric', 3.22, 0.006, 0.7, 0, 1.105, 0.3, [1.6, 1.55, 1.45], 0.002);
    addBox(k, 'fabric', 3.0, 0.5, 0.008, 0, 0.86, 0.76, '#f0e6d0', 0.002);
    for (let i = 0; i < 5; i++) k.put(late.blindArcadePart(0.5, 0.6, 1), placeAt((i - 2) * 0.58, 0.1, 0.76));
    addBox(k, 'goldSatin', 3.0, 0.5, 0.5, 0, 1.36, -0.1, undefined, 0.03);
    addBox(k, 'goldSatin', 2.5, 2.7, 0.28, 0, 2.95, -0.12, undefined, 0.03);
    for (const s of [-1, 1])
      k.at(placeAt(s * 1.26, 1.6, 0.02, { ry: -s * 0.5 }), () => {
        addBox(k, 'goldSatin', 1.2, 2.7, 0.07, s * 0.6, 1.35, 0, undefined, 0.012);
        for (let r = 0; r < 2; r++)
          for (let c = 0; c < 2; c++)
            k.at(placeAt(s * (0.34 + c * 0.54), 0.17 + r * 1.28, 0.035), () => {
              k.add(
                'goldSatin',
                sweep(
                  [
                    [0.035, 0],
                    [0.02, 0.045],
                    [-0.02, 0.025],
                    [-0.02, 0]
                  ],
                  rectPts(0, 0, 0.46, 1.1),
                  { closed: true }
                )
              );
              addBox(k, 'paint', 0.46, 1.1, 0.01, 0, 0.55, 0.004, (r + c) & 1 ? '#23407a' : '#7a1c24', 0.001);
              k.add(
                'goldSatin',
                lathe(
                  [
                    [0, 0],
                    [0.1, 0],
                    [0.11, 0.008],
                    [0, 0.008]
                  ],
                  22
                ),
                {
                  m: placeAt(0, 0.87, 0.012, { rx: PI / 2 })
                }
              );
              k.put(altarSaint((r * 2 + c + (s > 0 ? 2 : 0)) % 5), placeAt(0, 0.06, 0.03, { s: [0.86, 0.92, 0.4] }));
            });
      });
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.48,
          y = 1.66 + r * 1.3;
        k.add(
          'goldSatin',
          sweep(
            [
              [0.04, 0],
              [0.02, 0.06],
              [-0.02, 0.03],
              [-0.02, 0]
            ],
            archPts(0.4, 0.8, 1, 6)
          ),
          {
            m: placeAt(x, y, 0.03)
          }
        );
        k.add('paint', extrude(archPts(0.36, 0.8, 1, 6), [], 0.01), {
          m: placeAt(x, y, 0.025),
          color: r ? '#23407a' : '#7a1c24'
        });
        k.put(altarSaint((i + r * 2) % 5), placeAt(x, y + 0.03, 0.13, { s: 0.78 }));
      }
    k.at(placeAt(0, 4.3, -0.1), () => {
      for (let i = -2; i < 3; i++) {
        const h = 1.5 - abs(i) * 0.34,
          x = i * 0.52;
        k.add(
          'goldSatin',
          extrude(
            [
              [-0.24, 0],
              [-0.2, h * 0.4],
              [0, h],
              [0.2, h * 0.4],
              [0.24, 0]
            ],
            [archPts(0.26, h * 0.24, 1, 5, 0.08), foilPts(0, h * 0.58, 0.06, 4, 0, 4)],
            0.08,
            0.01
          ),
          { m: placeAt(x, 0, 0) }
        );
        k.add(
          'goldSatin',
          lathe(
            [
              [0.05, 0],
              [0.015, 0.22],
              [0.05, 0.26],
              [0, 0.36]
            ],
            6
          ),
          { m: placeAt(x, h - 0.04, 0.04) }
        );
        for (const s of [-0.26, 0.26])
          k.add(
            'goldSatin',
            lathe(
              [
                [0.045, 0],
                [0.045, h * 0.5],
                [0.01, h * 0.86],
                [0, h * 0.9]
              ],
              5
            ),
            {
              m: placeAt(x + s, 0, 0.05)
            }
          );
      }
    });
    for (const x of [-1.3, -0.85, -0.42, 0.42, 0.85, 1.3]) k.put(candlestickPart(), placeAt(x, 1.11, 0.55, { s: 1.5 }));
    k.add(
      'gold',
      extrude(
        [
          [-0.02, 0],
          [-0.02, 0.36],
          [-0.12, 0.36],
          [-0.12, 0.4],
          [-0.02, 0.4],
          [-0.02, 0.54],
          [0.02, 0.54],
          [0.02, 0.4],
          [0.12, 0.4],
          [0.12, 0.36],
          [0.02, 0.36],
          [0.02, 0]
        ],
        [],
        0.02
      ),
      {
        m: placeAt(0, 1.14, 0.55)
      }
    );
  });

/** golden shrine of the Three Kings: basilica-shaped reliquary */
export const shrinePart = () =>
  part('shrine', k => {
    addBox(k, 'marble', 2.5, 0.9, 1.1, 0, 0.45, 0, undefined, 0.03);
    k.add(
      'goldSatin',
      extrude(
        [
          [-0.5, 0],
          [-0.5, 0.5],
          [-0.3, 0.72],
          [-0.24, 0.72],
          [-0.24, 1.0],
          [0, 1.3],
          [0.24, 1.0],
          [0.24, 0.72],
          [0.3, 0.72],
          [0.5, 0.5],
          [0.5, 0]
        ],
        [],
        2.0,
        0.015
      ),
      { m: placeAt(-1.0, 0.92, 0, { ry: PI / 2 }) }
    );
    for (const s of [0, 1])
      k.at(placeAt(0, 0.92, 0, { ry: s * PI }), () => {
        for (let i = 0; i < 7; i++) {
          k.add(
            'gold',
            sweep(
              [
                [0.025, 0],
                [0.01, 0.04],
                [-0.015, 0]
              ],
              segPts(0.22, 0.24, 0.11, 8)
            ),
            {
              m: placeAt((i - 3) * 0.27, 0.06, 0.5)
            }
          );
          k.put(late.figurinePart(), placeAt((i - 3) * 0.27, 0.07, 0.51, { s: 0.3 }));
        }
        for (let i = 0; i < 9; i++)
          k.add('paint', new THREE.SphereGeometry(0.022, 8, 6), {
            m: placeAt((i - 4) * 0.22, 0.46, 0.5),
            color: ['#a3161c', '#1d4f8a', '#1f6a48'][i % 3]
          });
      });
  });
export const choirStallPart = () =>
  part('stall', k => {
    addBox(k, 'oak', 0.68, 0.06, 0.46, 0, 0.5, 0.02, DARK_OAK);
    addBox(k, 'oak', 0.68, 2.1, 0.06, 0, 1.05, -0.26, DARK_OAK);
    for (const s of [-1, 1])
      k.add(
        'oak',
        extrude(
          [
            [-0.28, 0],
            [-0.28, 2.1],
            [-0.05, 2.2],
            [-0.12, 1.2],
            [0.2, 0.95],
            [0.24, 0.8],
            [0.16, 0]
          ],
          [],
          0.05,
          0.008
        ),
        {
          m: placeAt(s * 0.34 + 0.025, 0, 0, { ry: -PI / 2 }),
          color: DARK_OAK
        }
      );
    k.add(
      'oak',
      sweep(
        [
          [0.03, 0],
          [0.01, 0.025],
          [-0.02, 0]
        ],
        archPts(0.5, 1.0, 1, 6, 0.75)
      ),
      {
        m: placeAt(0, 0, -0.23),
        color: '#8f6a4a'
      }
    );
    k.add(
      'oak',
      extrude(
        [
          [-0.34, 2.1],
          [0, 2.75],
          [0.34, 2.1]
        ],
        [foilPts(0, 2.34, 0.13, 4, 0, 4)],
        0.07,
        0.01
      ),
      {
        m: placeAt(0, 0, -0.06),
        color: DARK_OAK
      }
    );
    addBox(k, 'oak', 0.72, 0.07, 0.5, 0, 2.12, -0.04, DARK_OAK);
  });
export const bellPart = () =>
  part('bell', k => {
    k.add(
      'bronze' in materialLibrary ? 'bronze' : 'brass',
      lathe(
        [
          [0.0, 1.5],
          [0.22, 1.5],
          [0.42, 1.42],
          [0.5, 1.28],
          [0.54, 0.9],
          [0.64, 0.5],
          [0.84, 0.18],
          [1.0, 0.04],
          [0.98, 0],
          [0.86, 0.02],
          [0.6, 0.4],
          [0.46, 1.0],
          [0.4, 1.3]
        ],
        40
      ),
      { color: '#a07a48' }
    );
    for (const y of [0.14, 0.2, 1.1, 1.16])
      k.add('brass', new THREE.TorusGeometry(y < 0.5 ? 0.875 - (y - 0.14) * 0.9 : 0.525, 0.014, 5, 44), {
        m: placeAt(0, y, 0, { rx: PI / 2 }),
        color: '#a07a48'
      });
    k.add(
      'iron',
      lathe(
        [
          [0, -0.16],
          [0.1, -0.12],
          [0.12, 0],
          [0.04, 0.1],
          [0.03, 1.2]
        ],
        12
      )
    );
    for (const a of [0, PI / 2])
      k.add('brass', new THREE.TorusGeometry(0.15, 0.045, 8, 16, PI), {
        m: placeAt(0, 1.48, 0, { ry: a }),
        color: '#a07a48'
      });
  });

/** stone newel stair with wrought rail; one wedge of tread, instanced */
export function stoneSpiral(
  K,
  nav,
  { x, z, R, y, n, rise, turns, from, to, face = 0, land = 1.26, id, garland = false }
) {
  const span = turns * TAU - land,
    st = span / n,
    a0 = face + land / 2,
    H = n * rise,
    P = (a, r, h) => vec3(x + sin(a) * r, y + h, z + cos(a) * r),
    tr = part(`tread${st.toFixed(3)}-${rise.toFixed(3)}`, k => {
      const q = [],
        m = 5,
        e = st * 1.16;
      for (let i = 0; i <= m; i++) q.push([sin((i / m) * e) * R, -cos((i / m) * e) * R]);
      q.push([sin(e) * 0.1, -cos(e) * 0.1], [0, -0.1]);
      k.add('lining', extrude(q, [], 0.2, 0.012), { m: placeAt(0, -0.2, 0, { rx: -PI / 2 }) });
      k.add('lining', new THREE.CylinderGeometry(0.13, 0.13, rise + 0.002, 12), { m: placeAt(0, -rise / 2, 0) });
      for (const t of [0.25, 0.78])
        k.add('iron', new THREE.CylinderGeometry(0.009, 0.009, 0.86 + rise * t, 5), {
          m: placeAt(sin(st * t) * (R - 0.05), 0.43 + (rise * t) / 2, cos(st * t) * (R - 0.05))
        });
    });
  for (let j = 0; j < n - 1; j++) K.put(tr, placeAt(x, y + (j + 1) * rise, z, { ry: a0 + (j + 1) * st }));
  const m = 8 * ceil(span),
    hel = h =>
      Array.from({ length: m + 1 }, (_, i) => {
        const t = i / m,
          p = P(a0 + st + t * (span - st), R - 0.05, h + rise + t * (H - rise));
        return [p.x, p.y, p.z];
      });
  K.add('brass', taperedTube(hel(0.9), Array(m + 1).fill(0.02), 6, 0.6));
  if (garland)
    firRope(
      K,
      hel(0.88)
        .filter((_, i) => i % 3 === 0)
        .map(p => vec3(...p)),
      { tie: 0.55, drape: 0.06, size: 0.55 }
    );
  const s = { x, z, r0: 0.12, r1: R, a0, a1: a0 + span, y0: y, y1: y + H };
  for (let j = 0; j < n; j++) {
    const a = P(a0 + j * st, R * 0.58, j * rise),
      b = P(a0 + (j + 1) * st, R * 0.58, (j + 1) * rise);
    nav.ramp(from, to, [a.x, a.y, a.z], [b.x, b.y, b.z], R - 0.14, { type: 'spiral', spiral: s, id });
  }
  spiralWalls(nav, from, x, z, R, y, H, face, land);
}

/** landing wedge & iron ring where the stone stair meets a floor */
export function stoneLanding(K, nav, f, { x, z, R, y, face = 0, land = 1.26 }) {
  const q = [];
  for (let i = 0; i <= 8; i++) {
    const a = face - land / 2 + (i / 8) * land;
    q.push([sin(a) * (R + 0.06), -cos(a) * (R + 0.06)]);
  }
  q.push(
    [sin(face + land / 2) * 0.1, -cos(face + land / 2) * 0.1],
    [sin(face - land / 2) * 0.1, -cos(face - land / 2) * 0.1]
  );
  K.add('lining', extrude(q, [], 0.2, 0.01), { m: placeAt(x, y - 0.2, z, { rx: -PI / 2 }) });
  const c = [sin(face), cos(face)];
  for (const [p, r, w] of [
    [0.14, 0.42, 0.16],
    [0.42, 0.7, 0.3],
    [0.7, 1.1, 0.47]
  ])
    nav.floor(
      f,
      abs(c[1]) > 0.5
        ? [x - w * R, x + w * R, min(z + c[1] * R * p, z + c[1] * R * r), max(z + c[1] * R * p, z + c[1] * R * r)]
        : [min(x + c[0] * R * p, x + c[0] * R * r), max(x + c[0] * R * p, x + c[0] * R * r), z - w * R, z + w * R],
      y,
      'landing'
    );
  const n = 24,
    a = i => face + land / 2 + (i / n) * (TAU - land),
    pt = (i, h) => [x + sin(a(i)) * (R + 0.07), y + h, z + cos(a(i)) * (R + 0.07)];
  K.add(
    'brass',
    taperedTube(
      Array.from({ length: n + 1 }, (_, i) => pt(i, 0.95)),
      Array(n + 1).fill(0.022),
      7,
      0.6
    )
  );
  for (let i = 0; i <= n; i++)
    K.add('iron', new THREE.CylinderGeometry(i % n ? 0.01 : 0.028, i % n ? 0.01 : 0.028, 0.95, 6), {
      m: placeAt(...pt(i, 0.475))
    });
  for (let i = 0; i < 18; i++) {
    const b = face + land / 2 + 0.08 + ((i + 0.5) * (TAU - land - 0.16)) / 18;
    nav.wall(
      f,
      x + sin(b) * (R + 0.07) - 0.06,
      x + sin(b) * (R + 0.07) + 0.06,
      y,
      y + 1,
      z + cos(b) * (R + 0.07) - 0.06,
      z + cos(b) * (R + 0.07) + 0.06,
      'banister'
    );
  }
}

/** flagged floor with an optional round stair well */
export function flaggedFloor(K, nav, f, [x0, x1, z0, z1], y, o = {}) {
  const C = o.round;
  nav && nav.floor(f, [x0, x1, z0, z1], y, o.tag || 'floor', C ? [[C.x - C.R, C.x + C.R, C.z - C.R, C.z + C.R]] : []);
  if (nav && C) {
    const k = C.R * 0.7;
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        nav.floor(
          f,
          [
            min(C.x + s * C.R, C.x + s * k),
            max(C.x + s * C.R, C.x + s * k),
            min(C.z + t * C.R, C.z + t * k),
            max(C.z + t * C.R, C.z + t * k)
          ],
          y
        );
  }
  if (o.hidden) return;
  const cx = (x0 + x1) / 2,
    th = o.th || 0.12;
  for (const [mt, h, o2] of [
    ['marble', 0.02, 0],
    ['lining', th - 0.02, 0.02]
  ])
    K.add(mt, extrude(rectPts(0, 0, x1 - x0, z1 - z0), C ? [circlePts(C.x - cx, z1 - C.z, C.R, 28)] : [], h), {
      m: placeAt(cx, y - o2 - h, z1, { rx: -PI / 2 })
    });
}
