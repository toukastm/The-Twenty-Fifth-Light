import * as THREE from 'three';
import {
  Geo,
  TAU,
  basis,
  chamferBox,
  clamp,
  lathe,
  lerp,
  part,
  placeAt,
  rng,
  taperedHorn,
  vec3
} from '../core/geometry.js';
import {
  bowPart,
  cable,
  cardGeo,
  catenary,
  giftBox,
  growConifer,
  ornamentParts,
  ribbonStrip,
  starTopper,
  taperedTube
} from './greenery.js';
import { berryPart, firSprigPart } from './facade.js';
const { PI, sin, cos, sqrt, abs, min, max, floor, round, hypot, pow } = Math;

/* ---------- Interior textures, stairs, floors, Christmas dressing ---------- */

/* small geometry */
/** upholstered block: superellipsoid, softly crowned. Centred */
export function cushion(w, h, d, e = 0.32, n = 12) {
  const g = new Geo(),
    f = (c, p) => Math.sign(c) * pow(abs(c), p),
    P = (i, j) => {
      const a = (i / (n * 2)) * TAU,
        b = -PI / 2 + (j / n) * PI,
        cb = f(cos(b), e);
      return [(f(cos(a), e) * cb * w) / 2, (f(sin(b), e) * h) / 2, (f(sin(a), e) * cb * d) / 2];
    },
    N = (i, j) => {
      const p = P(i, j),
        q = [f(p[0] / (w / 2), 2 / e - 1) / w, f(p[1] / (h / 2), 2 / e - 1) / h, f(p[2] / (d / 2), 2 / e - 1) / d],
        l = hypot(...q) || 1;
      return l < 1e-9 ? [0, p[1] > 0 ? 1 : -1, 0] : q.map(v => v / l);
    };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n * 2; i++)
      g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1));
  return g;
}
let woodCounter = 0;
const WOOD_MATERIALS = new Set(['oak', 'board', 'paint', 'timber']);

/** chamfered member by size & centre; wood grain runs along its longest side */
export const addBox = (k, mat, w, h, d, x, y, z, color, c = 0.012, r = {}) => {
  const o = { m: placeAt(x, y, z, r), color };
  if (WOOD_MATERIALS.has(mat)) {
    o.grain = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
    o.uv = 'box';
    woodCounter++;
    o.du = (woodCounter * 0.37) % 3;
    o.dv = (woodCounter * 0.23) % 3;
  }
  k.add(mat, chamferBox(w, h, d, min(c, min(w, h, d) * 0.45)), o);
};
export const turnedLeg = (h, r) =>
  lathe(
    [
      [r * 1.1, 0],
      [r * 1.1, h * 0.05],
      [r * 0.7, h * 0.08],
      [r * 0.75, h * 0.12],
      [r * 1.15, h * 0.24],
      [r * 0.8, h * 0.42],
      [r * 0.6, h * 0.62],
      [r * 0.95, h * 0.74],
      [r * 0.62, h * 0.8],
      [r * 0.9, h * 0.84],
      [r * 0.9, h]
    ],
    10
  );

/* Christmas dressing */
const fairyLightPart = () =>
  part('fairy', k => {
    k.add('cable', new THREE.CylinderGeometry(0.005, 0.006, 0.014, 5), { m: placeAt(0, -0.006, 0) });
    k.add(
      'bulb',
      lathe(
        [
          [0, -0.04],
          [0.008, -0.036],
          [0.011, -0.026],
          [0.007, -0.013]
        ],
        5
      )
    );
  });

/** fir rope along 3-D points: overlapping sprigs, fairy lights, berries. drape = sag between ties */
export function firRope(k, pts, o = {}) {
  const r = rng(o.seed || floor(abs(pts[0].x * 31 + pts[0].z * 17 + pts[0].y * 7) * 10) + 3),
    C = new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
    L = C.getLength(),
    n = max(4, round(L * (o.density || 22))),
    up = vec3(0, 1, 0),
    tie = o.tie || 0.7,
    at = t => {
      const p = C.getPointAt(clamp(t)),
        f = ((t * L) / tie) % 1;
      p.y -= (o.drape === undefined ? 0.06 : o.drape) * 4 * f * (1 - f);
      return p;
    };
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      p = at(t),
      T = at(min(1, t + 0.01))
        .sub(at(max(0, t - 0.01)))
        .normalize(),
      a = r(TAU),
      S = up.clone().cross(T);
    if (S.lengthSq() < 0.01) S.set(1, 0, 0);
    S.normalize();
    const Q = T.clone().cross(S),
      R = S.clone().multiplyScalar(cos(a)).addScaledVector(Q, sin(a)),
      Z = T.clone()
        .multiplyScalar(i & 1 ? 0.8 : -0.8)
        .addScaledVector(R, r(0.35, 0.75))
        .normalize(),
      X = R.clone().cross(Z).normalize();
    k.put(
      firSprigPart(),
      basis(X, Z.clone().cross(X), Z, p).scale(vec3(1, 1, 0.9).multiplyScalar((o.size || 0.62) * r(0.8, 1.15)))
    );
    if (r() < 0.22) k.put(berryPart(), placeAt(p.x + R.x * 0.03, p.y + R.y * 0.03, p.z + R.z * 0.03, { s: 0.6 }));
  }
  if (o.lights !== false)
    for (let i = 0, m = round(L / (o.spacing || 0.17)); i < m; i++) {
      const p = at((i + 0.5) / m),
        a = r(TAU);
      k.put(
        fairyLightPart(),
        placeAt(p.x + cos(a) * 0.035, p.y - 0.01 + r(0.04), p.z + sin(a) * 0.035, {
          rx: r(-0.6, 0.6),
          rz: r(-0.6, 0.6),
          s: 1.15
        })
      );
    }
  return at;
}
export const candlePart = h =>
  part('candle' + h, k => {
    k.add(
      'ceramic',
      lathe(
        [
          [0, 0],
          [0.019, 0],
          [0.019, h * 0.96],
          [0.015, h],
          [0.004, h - 0.004],
          [0, h - 0.004]
        ],
        10
      ),
      {
        color: '#f2e6cc'
      }
    );
    k.add(
      'flame',
      lathe(
        [
          [0, 0],
          [0.008, 0.012],
          [0.009, 0.022],
          [0.005, 0.04],
          [0, 0.055]
        ],
        7
      ),
      {
        m: placeAt(0, h + 0.006, 0)
      }
    );
  });
export const candlestickPart = () =>
  part('candlestick', k => {
    k.add(
      'brass',
      lathe(
        [
          [0, 0],
          [0.055, 0],
          [0.055, 0.008],
          [0.02, 0.02],
          [0.01, 0.04],
          [0.016, 0.07],
          [0.009, 0.1],
          [0.012, 0.15],
          [0.03, 0.16],
          [0.022, 0.17],
          [0.022, 0.19],
          [0, 0.19]
        ],
        14
      )
    );
    k.put(candlePart(0.16), placeAt(0, 0.185, 0));
  });
export const giftPart = v =>
  part('igift' + v, k => {
    const G = [
      [0.42, 0.28, 0.34, 'band', [0, 1]],
      [0.3, 0.36, 0.3, 'lid', [1, 1]],
      [0.34, 0.22, 0.34, 'round', [0, 0]],
      [0.5, 0.2, 0.36, 'band', [1, 0]],
      [0.24, 0.24, 0.24, 'band', [0, 0]]
    ][v];
    giftBox(k, { w: G[0], h: G[1], d: G[2], style: G[3], cell: G[4], bow: 0.62, tag: false });
  });
export const adventWreathPart = () =>
  part('advent', k => {
    const R = 0.17,
      p = [];
    for (let i = 0; i <= 16; i++) p.push(vec3(sin((i * TAU) / 16) * R, 0.035, cos((i * TAU) / 16) * R));
    firRope(k, p, { density: 60, size: 0.55, drape: 0, lights: false, seed: 4 });
    for (let i = 0; i < 4; i++)
      k.put(candlePart(0.13), placeAt(sin((i * PI) / 2 + 0.6) * R, 0.05, cos((i * PI) / 2 + 0.6) * R));
    k.put(bowPart(false), placeAt(0, 0.06, R + 0.04, { s: 0.16 }));
  });

/** indoor spruce with needle sprays, catenary lights, baubles, star and stand. H ≈ 2.2 m at s = 1 */
export const roomTreePart = v =>
  part('roomTree' + v, k => {
    const H = [2.1, 1.7, 6.6][v],
      q = [1, 1, 2.35][v],
      r = rng(50 + v),
      T = growConifer({
        seed: 61 + v,
        H,
        R: [0.72, 0.6, 1.95][v],
        cb: 0.34 * q,
        whorl: 0.135 * q * (v > 1 ? 0.9 : 1),
        per: v > 1 ? 8 : 6,
        droop: 0.22,
        spray: 0.27 * q * (v > 1 ? 0.95 : 1),
        sec: 0.085 * q * 0.95,
        fan: 0.36,
        hang: 0.06,
        tip: 0.22 * q,
        pow: 1,
        rise: 0.26
      }),
      bulbs = [];
    k.add(
      'barkSpruce',
      taperedTube(
        [
          [0, 0, 0],
          [0.008, H * 0.5, 0],
          [0, H * 0.97, 0]
        ],
        [0.034 * q, 0.02 * q, 0.006 * q],
        8,
        0.5
      )
    );
    for (const b of T.B)
      k.add('barkSpruce', taperedTube([b.pts[0], b.pts[4], b.pts[8]], [0.006 * q, 0.004 * q, 0.002 * q], 3, 0.3));
    {
      let a = 0,
        y = H - 0.22 * q,
        prev = null,
        c = 0;
      while (y > 0.4 * q) {
        const R = T.prof(y) + 0.05,
          p = [sin(a) * R, y, cos(a) * R],
          da = min(1, (0.3 * sqrt(q)) / max(R, 0.12));
        if (prev) {
          const w = catenary(prev, p, 1.06, 4);
          k.add('cable', cable(w, 0.0028 * sqrt(q)));
          c = (() => {
            let s = c;
            for (let i = 0; i < w.length - 1; i++) {
              const l = hypot(w[i + 1][0] - w[i][0], w[i + 1][1] - w[i][1], w[i + 1][2] - w[i][2]);
              while (s < l) {
                const t = s / l,
                  x = [0, 1, 2].map(j => lerp(w[i][j], w[i + 1][j], t));
                k.put(fairyLightPart(), placeAt(...x, { rx: r(-0.5, 0.5), rz: r(-0.5, 0.5), s: 1.5 * sqrt(q) }));
                bulbs.push(vec3(...x));
                s += 0.13 * sqrt(q);
              }
              s -= l;
            }
            return s;
          })();
        }
        prev = p;
        a += da;
        y -= (0.2 * q * da) / TAU;
      }
    }
    for (const f of T.F) {
      let s = 0;
      for (const b of bulbs) {
        const d = b.distanceToSquared(f.p);
        if (d < 0.12) s += 1 / (1 + d * 170);
      }
      f.g = min(1.5, s * 0.55);
    }
    k.baked = { key: 'foliage', F: T.F, G: [cardGeo([0, 0], { rows: 2 }), cardGeo([1, 0], { rows: 2 })] };
    for (const b of T.B)
      if (b.L > 0.2 && r() < (v > 1 ? 0.95 : 0.5)) {
        const p = b.at(0.95),
          s = r(0.024, 0.038) * (v > 1 ? 1.9 : 1);
        k.put(
          ornamentParts[r.pick(['ball', 'ball', 'satin', 'ribbed', 'straw', 'drop'])](),
          placeAt(p.x * 1.04, p.y - s * 1.2 - 0.012, p.z * 1.04, { ry: r(6), s }),
          r.pick(['#b00f1c', '#d8a03a', '#e2c79a', '#8c0d18', '#e9e2d6'])
        );
      }
    {
      const P = [],
        m = v > 1 ? 150 : 70;
      for (let i = 0; i <= m; i++) {
        const t = i / m,
          y = lerp(H - 0.32 * q, 0.48 * q, t),
          a = -t * TAU * (v > 1 ? 4.6 : 3.2),
          R = T.prof(y) + 0.035 * q + 0.02 * q * sin(t * 50);
        P.push(vec3(sin(a) * R, y + 0.018 * q * cos(t * 50), cos(a) * R));
      }
      k.add(
        'ribbon',
        ribbonStrip(
          P,
          (i, t) =>
            vec3(P[i].x, 0, P[i].z)
              .normalize()
              .multiplyScalar(-0.3)
              .add(vec3(0, 1, 0))
              .normalize()
              .multiplyScalar(0.022 * q),
          0.044 * q
        )
      );
    }
    k.put(starTopper(), placeAt(0, H + 0.17 * (v > 1 ? 2.6 : 1), 0, { s: 0.13 * (v > 1 ? 2.7 : 1) }));
    k.at(placeAt(0, 0, 0, { s: v > 1 ? 1.8 : 1 }), () => {
      k.add(
        'cast',
        lathe(
          [
            [0, 0.0],
            [0.2, 0],
            [0.2, 0.025],
            [0.09, 0.05],
            [0.075, 0.16],
            [0.09, 0.17],
            [0.06, 0.2],
            [0, 0.2]
          ],
          16
        )
      );
      for (let i = 0; i < 3; i++)
        k.add(
          'cast',
          taperedHorn(
            [
              [0.07, 0.06, 0],
              [0.2, 0.05, 0],
              [0.3, 0.012, 0]
            ],
            [0.02, 0.018, 0.014],
            4
          ),
          {
            m: placeAt(0, 0, 0, { ry: (i * TAU) / 3 })
          }
        );
    });
    for (let i = 0, m = v > 1 ? 16 : 6; i < m; i++) {
      const a = i * 1.05 + v,
        R = v > 1 ? r(1.0, 1.7) : r(0.48, 0.72);
      k.put(
        giftPart((i + v) % 5),
        placeAt(sin(a) * R, 0, cos(a) * R, { ry: r(6), s: r(0.72, 0.95) * (v > 1 ? 1.35 : 1) })
      );
    }
  });

/** keeps the walker on a winding stair: full-height ring, with the landing side open only at foot and head */
export function spiralWalls(nav, f, x, z, R, y, H, face, land) {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = face + land / 2 + 0.06 + ((i + 0.5) * (TAU - land - 0.12)) / n;
    nav.wall(
      f,
      x + sin(a) * (R + 0.03) - 0.05,
      x + sin(a) * (R + 0.03) + 0.05,
      y,
      y + H - 0.3,
      z + cos(a) * (R + 0.03) - 0.05,
      z + cos(a) * (R + 0.03) + 0.05,
      'banister'
    );
  }
  if (H > 3)
    for (let i = -2; i < 3; i++) {
      const a = face + (i * land) / 5;
      nav.wall(
        f,
        x + sin(a) * (R + 0.03) - 0.08,
        x + sin(a) * (R + 0.03) + 0.08,
        y + 1.9,
        y + H - 0.3,
        z + cos(a) * (R + 0.03) - 0.08,
        z + cos(a) * (R + 0.03) + 0.08,
        'banister'
      );
    }
  nav.wall(f, x - 0.06, x + 0.06, y, y + H, z - 0.06, z + 0.06, 'newel');
}
