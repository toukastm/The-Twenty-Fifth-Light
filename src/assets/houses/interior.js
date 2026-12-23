import * as THREE from 'three';
import {
  Geo,
  TAU,
  basis,
  chamferBox,
  circlePts,
  extrude,
  hash2,
  lathe,
  lerp,
  part,
  placeAt,
  rectProfile,
  rectPts,
  rng,
  segPts,
  shift,
  sweep,
  toLinearRgb,
  vec3
} from '../core/geometry.js';
import { cutRects, point3 } from '../core/navigation.js';
import { bowPart, taperedTube } from '../parts/greenery.js';
import { addBox, candlePart, candlestickPart, firRope, spiralWalls } from '../parts/interior.js';
import { DARK_OAK } from '../parts/furniture.js';
const { PI, sin, cos, sqrt, abs, min, max, ceil, round, atan2, hypot } = Math;

/* ---------- Interior textures, stairs, floors, Christmas dressing ---------- */
const balusterPart = () =>
  part('baluster', k => {
    k.add(
      'oak',
      lathe(
        [
          [0.017, 0],
          [0.017, 0.06],
          [0.011, 0.075],
          [0.013, 0.1],
          [0.024, 0.2],
          [0.016, 0.38],
          [0.01, 0.56],
          [0.015, 0.68],
          [0.011, 0.72],
          [0.016, 0.75],
          [0.016, 0.86]
        ],
        7
      )
    );
  });
const newelPart = () =>
  part('newel', k => {
    addBox(k, 'oak', 0.095, 1.04, 0.095, 0, 0.52, 0, undefined, 0.016);
    addBox(k, 'oak', 0.125, 0.035, 0.125, 0, 1.055, 0, undefined, 0.012);
    k.add(
      'oak',
      lathe(
        [
          [0, 0],
          [0.04, 0],
          [0.024, 0.02],
          [0.05, 0.06],
          [0.052, 0.09],
          [0.03, 0.125],
          [0, 0.135]
        ],
        12
      ),
      {
        m: placeAt(0, 1.07, 0)
      }
    );
    for (const s of [0, 1, 2, 3])
      k.at(placeAt(0, 0.55, 0, { ry: (s * PI) / 2 }), () =>
        k.add(
          'oak',
          sweep(
            [
              [0.008, 0],
              [0, 0.006],
              [-0.008, 0]
            ],
            rectPts(0, -0.34, 0.055, 0.7),
            { closed: true }
          ),
          {
            m: placeAt(0, 0, 0.0475)
          }
        )
      );
  });
const HANDRAIL_PROFILE = [
  [0.032, -0.018],
  [0.034, 0.012],
  [0.02, 0.034],
  [-0.02, 0.034],
  [-0.034, 0.012],
  [-0.032, -0.018],
  [0.032, -0.018]
];
const schwibbogenPart = () =>
  part('schwibbogen', k => {
    addBox(k, 'oak', 0.62, 0.035, 0.1, 0, 0.018, 0);
    for (const R of [0.27, 0.2])
      k.add('oak', sweep(rectProfile(0.022, -0.01, 0.01, 0.003), segPts(R * 2, 0.035, R, 18).slice(1, -1)));
    for (let i = 0; i < 7; i++) {
      const a = -PI / 2 + ((i + 0.5) * PI) / 7;
      k.put(candlePart(0.07), placeAt(sin(a) * 0.27, 0.04 + cos(a) * 0.27, 0));
    }
    for (const [x, s] of [
      [-0.09, 0.8],
      [0.09, 0.8],
      [0, 1.15]
    ])
      k.add(
        'oak',
        extrude(
          [
            [-0.05, 0],
            [0, 0.13],
            [0.05, 0]
          ],
          [],
          0.012
        ),
        { m: placeAt(x, 0.035, 0, { s: [s, s, 1] }) }
      );
  });
export const stockingPart = () =>
  part(
    'stocking',
    k => {
      k.add(
        'fabric',
        taperedTube(
          [
            [0, 0, 0],
            [0, -0.09, 0],
            [0, -0.2, 0.004],
            [0.004, -0.28, 0.02],
            [0.015, -0.335, 0.055],
            [0.022, -0.35, 0.11],
            [0.022, -0.345, 0.16],
            [0.022, -0.34, 0.18]
          ].map(p => [p[2], p[1], p[0]]),
          [0.062, 0.06, 0.056, 0.056, 0.06, 0.052, 0.042, 0.012],
          10,
          0.2
        )
      );
      k.add(
        'fabric',
        lathe(
          [
            [0.058, -0.005],
            [0.074, 0.0],
            [0.078, 0.03],
            [0.072, 0.06],
            [0.05, 0.064]
          ],
          14
        ),
        {
          color: [1.6, 1.5, 1.4]
        }
      );
      k.add('cable', new THREE.TorusGeometry(0.02, 0.004, 5, 10), { m: placeAt(0, 0.08, 0), color: '#e9dcc0' });
    },
    { tint: ['fabric'] }
  );

/* stairs. Local frame of a flight: foot of the first riser at the origin, climbing towards +z */
/** one straight flight. open = sides (±1) with a banister. spandrel = how far (m from the foot) the space below is panelled in.
   base = floor level below when the flight starts from a landing (closes the void underneath). Returns its length */
export function straightStair(K, nav, o) {
  const { x, y, z, ry = 0, n, rise, run, w = 0.95, from, to, open = [1], garland = true, id, base } = o,
    L = (n - 1) * run,
    H = n * rise,
    F = placeAt(x, y, z, { ry }),
    wp = (lx, ly, lz) => vec3(lx, ly, lz).applyMatrix4(F),
    side = basis(vec3(0, 0, 1), vec3(0, 1, 0), vec3(-1, 0, 0), vec3()),
    sp = o.spandrel === undefined || o.spandrel === true ? L : o.spandrel || 0,
    zs = (0.26 / rise) * run,
    low = p => max(0, ((p - zs) / (L - zs)) * (H - 0.26)),
    dn = base === undefined ? 0 : base - y;
  const panel = (X, s, a, b, ya, yb, c) => {
    const rim = [
        [0.02, 0],
        [0.012, 0.012],
        [-0.012, 0.012],
        [-0.02, 0]
      ],
      q = [
        [a, ya],
        [a, yb(a)],
        [b, yb(b)],
        [b, ya]
      ],
      m = s > 0 ? placeAt(X + 0.013, 0, 0, { ry: PI / 2 }) : placeAt(X - 0.013, 0, 0, { ry: -PI / 2 });
    K.add(
      'paint',
      sweep(
        rim,
        q.map(p => [s > 0 ? -p[0] : p[0], p[1]]),
        { closed: true }
      ),
      { m, color: c }
    );
  };
  K.at(F, () => {
    for (let j = 0; j < n; j++) {
      const v = hash2(j, n + round(y * 10));
      if (j < n - 1)
        addBox(
          K,
          'oak',
          w,
          0.042,
          run + 0.035,
          0,
          (j + 1) * rise - 0.021,
          (j + 0.5) * run - 0.012,
          [lerp(0.9, 1.12, v), lerp(0.9, 1.08, v), lerp(0.9, 1.05, v)],
          0.012
        );
      addBox(K, 'paint', w - 0.02, rise - 0.03, 0.018, 0, (j + 0.5) * rise - 0.012, j * run + 0.012, '#e9dfcb', 0.004);
    }
    for (const s of [-1, 1])
      K.add(
        'oak',
        extrude(
          [
            [-0.03, 0],
            [-0.03, rise + 0.07],
            [L + 0.02, H + 0.07],
            [L + 0.02, H - 0.26],
            [max(0.2, zs), 0]
          ],
          [],
          0.04,
          0.006
        ),
        {
          m: placeAt(s * (w / 2 + 0.015) + 0.02, 0, 0).multiply(side)
        }
      );
    K.add(
      'oak',
      new Geo().quadFlat(
        [-w / 2, 0.02, zs + 0.05],
        [w / 2, 0.02, zs + 0.05],
        [w / 2, H - rise * 1.25, L],
        [-w / 2, H - rise * 1.25, L],
        [0, -1, 0.5]
      )
    );
    for (let q = zs + 0.5; q < L; q += 0.55) addBox(K, 'oak', w, 0.05, 0.04, 0, low(q) + 0.02, q);
    for (const s of open) {
      const X = s * (w / 2 + 0.015);
      if (sp > zs + 0.4) {
        K.add(
          'paint',
          extrude(
            [
              [zs + 0.06, 0],
              [sp, low(sp)],
              [sp, 0]
            ],
            [],
            0.022
          ),
          {
            m: placeAt(X + 0.011, 0, 0).multiply(side),
            color: '#ddd2bb'
          }
        );
        for (let a = sp - 0.07, i = 0; a > zs + 0.7 && i < 6; i++) {
          const b = a - 0.58;
          if (low(b) > 0.42) panel(X, s, b + 0.06, a, 0.1, p => low(p) - 0.13, '#c9bb9c');
          a = b;
        }
      }
      if (dn < -0.3) {
        addBox(K, 'paint', 0.022, -dn, L + 0.02, X, dn / 2, L / 2, '#ddd2bb', 0.003);
        const m = max(1, round(L / 0.62));
        for (let i = 0; i < m; i++)
          panel(X, s, (L * i) / m + 0.06, (L * (i + 1)) / m - 0.06, dn + 0.12, () => -0.12, '#c9bb9c');
      }
      const rh = 0.88;
      K.add(
        'oak',
        sweep(HANDRAIL_PROFILE, [
          [-0.02, rise + rh - 0.03],
          [L + 0.02, H + rh]
        ]),
        {
          m: placeAt(X, 0, 0).multiply(side)
        }
      );
      for (let j = 0; j < n - 1; j++)
        for (const q of [0.22, 0.72])
          K.put(
            balusterPart(),
            placeAt(X, (j + 1) * rise, (j + q) * run, { s: [1, (rh - 0.01 + q * rise) / 0.86, 1] })
          );
      K.put(newelPart(), placeAt(X, 0, -0.06));
      if (o.topPost !== false) K.put(newelPart(), placeAt(X, H, L + 0.06));
    }
    if (sp >= L && H > 1.2 && open.length)
      addBox(K, 'paint', w, H - 0.3 - dn, 0.03, 0, (H - 0.3 + dn) / 2, L - 0.02, '#ddd2bb', 0.004);
    else if (dn < -0.3) addBox(K, 'paint', w, H - 0.3 - dn, 0.03, 0, (H - 0.3 + dn) / 2, L - 0.02, '#ddd2bb', 0.004);
  });
  if (garland)
    for (const s of open) {
      const X = s * (w / 2 + 0.015),
        P = [];
      for (let i = 0; i <= 6; i++) P.push(wp(X, lerp(rise + 0.85, H + 0.86, i / 6), lerp(0, L, i / 6)));
      firRope(K, P, { tie: 0.62, drape: 0.07, size: 0.58 });
      for (const [ly, lz] of [
        [1.0, -0.06],
        [H + 1.0, L + 0.06]
      ])
        if (ly < 1.1 || o.topPost !== false)
          K.put(
            bowPart(true),
            placeAt(0, 0, 0)
              .multiply(F)
              .multiply(placeAt(X + s * 0.07, ly, lz, { ry: (s * PI) / 2, s: 0.2 }))
          );
    }
  const a = wp(0, 0, -run),
    b = wp(0, H, L),
    bx = (x0, x1, y0, y1, z0, z1, t) => {
      const p = wp(x0, y0, z0),
        q = wp(x1, y1, z1);
      nav.wall(from, p.x, q.x, p.y, q.y, p.z, q.z, t);
    };
  nav.ramp(from, to, [a.x, a.y, a.z], [b.x, b.y, b.z], w, { type: o.type || 'straight', id });
  for (const s of open) bx(s * (w / 2 - 0.01), s * (w / 2 + 0.05), min(dn, 0), H + 0.95, -0.1, L + 0.1, 'banister');
  if (sp >= L || dn < -0.3) bx(-w / 2, w / 2, dn, H - 0.5, L - 0.04, L + 0.01, 'stair');
  return L;
}

/** level banister from a to b ([x,z]) with newels, balusters & optional garland */
export function levelBanister(K, nav, f, a, b, y, o = {}) {
  const L = hypot(b[0] - a[0], b[1] - a[1]),
    ry = atan2(b[0] - a[0], b[1] - a[1]),
    F = placeAt(a[0], y, a[1], { ry }),
    side = basis(vec3(0, 0, 1), vec3(0, 1, 0), vec3(-1, 0, 0), vec3());
  if (L < 0.12) return;
  K.at(F, () => {
    K.add(
      'oak',
      sweep(HANDRAIL_PROFILE, [
        [0, 0.9],
        [L, 0.9]
      ]),
      { m: side }
    );
    addBox(K, 'oak', 0.05, 0.05, L, 0, 0.03, L / 2);
    const n = max(1, round(L / 0.12));
    for (let i = 1; i < n; i++) K.put(balusterPart(), placeAt(0, 0.04, (i / n) * L));
    if (o.posts !== false) for (const z of [0, L]) K.put(newelPart(), placeAt(0, 0, z));
  });
  if (o.garland !== false)
    firRope(
      K,
      [0, 0.25, 0.5, 0.75, 1].map(t => vec3(lerp(a[0], b[0], t), y + 0.87, lerp(a[1], b[1], t))),
      { tie: L / max(1, round(L / 0.7)), size: 0.55 }
    );
  nav.wall(
    f,
    min(a[0], b[0]) - 0.03,
    max(a[0], b[0]) + 0.03,
    y,
    y + 0.95,
    min(a[1], b[1]) - 0.03,
    max(a[1], b[1]) + 0.03,
    'banister'
  );
}

/** quarter landing. Low ones are panelled in; high ones stand on a post so you can walk beneath */
export function stairLanding(K, nav, f, x0, x1, z0, z1, y, y0, post) {
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    W = x1 - x0,
    D = z1 - z0,
    solid = y - y0 < 1.9;
  addBox(K, 'oak', W, 0.05, D, cx, y - 0.025, cz);
  for (let i = 1; i < 6; i++)
    addBox(K, 'oak', 0.006, 0.004, D - 0.02, x0 + (W * i) / 6, y + 0.001, cz, '#4a3524', 0.001);
  for (const s of [-1, 1]) {
    addBox(K, 'oak', W, 0.2, 0.05, cx, y - 0.15, cz + s * (D / 2 - 0.025));
    addBox(K, 'oak', 0.05, 0.2, D, cx + s * (W / 2 - 0.025), y - 0.15, cz);
  }
  if (solid) {
    addBox(K, 'paint', W - 0.02, y - y0 - 0.24, D - 0.02, cx, y0 + (y - y0 - 0.24) / 2, cz, '#ddd2bb', 0.006);
    nav.wall(f, x0, x1, y0, y - 0.5, z0, z1, 'stair');
  } else {
    addBox(K, 'paint', W - 0.06, 0.03, D - 0.06, cx, y - 0.2, cz, '#e9dfcb', 0.004);
    if (post) {
      addBox(K, 'oak', 0.11, y - y0 - 0.2, 0.11, post[0], y0 + (y - y0 - 0.2) / 2, post[1], DARK_OAK, 0.02);
      nav.wall(f, post[0] - 0.05, post[0] + 0.05, y0, y - 0.3, post[1] - 0.05, post[1] + 0.05, 'post');
    }
  }
  nav.floor(f, [x0 - 0.02, x1 + 0.02, z0 - 0.02, z1 + 0.02], y, 'landing');
}

/** winding stair round a newel. Landings always face `face` (angle, 0 = +z), so storeys stack. turns = full circles per flight */
export function spiralStair(K, nav, o) {
  const { x, z, R, y, n, rise, turns, from, to, face = 0, land = 1.26, id } = o,
    span = turns * TAU - land,
    st = span / n,
    a0 = face + land / 2,
    H = n * rise,
    P = (a, r, h) => vec3(x + sin(a) * r, y + h, z + cos(a) * r);
  for (let j = 0; j < n - 1; j++) {
    const a = a0 + (j + 1) * st,
      b = a + st * 1.1,
      q = [],
      m = 5;
    for (let i = 0; i <= m; i++) {
      const t = lerp(a, b, i / m);
      q.push([sin(t) * R, -cos(t) * R]);
    }
    q.push([sin(b) * 0.05, -cos(b) * 0.05], [sin(a) * 0.05, -cos(a) * 0.05]);
    K.add('oak', extrude(q, [], 0.045, 0.006), {
      m: placeAt(x, y + (j + 1) * rise - 0.045, z, { rx: -PI / 2 }),
      color: [lerp(0.88, 1.12, hash2(j, 5)), lerp(0.88, 1.08, hash2(j, 5)), lerp(0.88, 1.04, hash2(j, 5))]
    });
    const mid = a + st * 0.02,
      g = new Geo(),
      u = P(mid, 0.05, j * rise + 0.01),
      v = P(mid, R - 0.01, j * rise + 0.01);
    g.quadFlat(
      [u.x, u.y, u.z],
      [v.x, v.y, v.z],
      [v.x, v.y + rise - 0.05, v.z],
      [u.x, u.y + rise - 0.05, u.z],
      [-cos(mid), 0, sin(mid)]
    );
    g.quadFlat(
      [u.x, u.y, u.z],
      [v.x, v.y, v.z],
      [v.x, v.y + rise - 0.05, v.z],
      [u.x, u.y + rise - 0.05, u.z],
      [cos(mid), 0, -sin(mid)]
    );
    K.add('paint', g, { color: '#e9dfcb' });
    for (const t of [0.3, 0.8]) {
      const p = P(a + st * t, R - 0.03, (j + 1) * rise);
      K.put(balusterPart(), placeAt(p.x, p.y, p.z, { s: [1, (0.87 + t * rise) / 0.86, 1] }));
    }
  }
  const m = 8 * ceil(span),
    hel = (r, h0) =>
      Array.from({ length: m + 1 }, (_, i) => {
        const t = i / m,
          p = P(a0 + st + t * (span - st), r, h0 + rise + t * (H - rise));
        return [p.x, p.y, p.z];
      }),
    g = new Geo();
  for (let i = 0; i < m; i++) {
    const q = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
      ].map(([u, v]) => {
        const t = (i + u) / m,
          p = P(a0 + st + t * (span - st), R + 0.01, rise + t * (H - rise) - 0.26 + v * 0.3);
        return [p.x, p.y, p.z];
      }),
      s = [0, 1].map(u => {
        const a = a0 + st + ((i + u) / m) * (span - st);
        return [sin(a), 0, cos(a)];
      });
    g.quad(q[0], q[1], q[2], q[3], s[0], s[1], s[1], s[0]);
    g.quad(
      q[0],
      q[1],
      q[2],
      q[3],
      s[0].map(v => -v),
      s[1].map(v => -v),
      s[1].map(v => -v),
      s[0].map(v => -v)
    );
  }
  K.add('oak', g);
  K.add('oak', taperedTube(hel(R - 0.03, 0.9), Array(m + 1).fill(0.026), 7, 0.6));
  K.add('oak', new THREE.CylinderGeometry(0.062, 0.062, H + (o.top ? 1.1 : 0), 14), {
    m: placeAt(x, y + (H + (o.top ? 1.1 : 0)) / 2, z)
  });
  if (o.top) K.add('oak', new THREE.SphereGeometry(0.085, 14, 10), { m: placeAt(x, y + H + 1.16, z) });
  firRope(
    K,
    hel(R - 0.03, 0.89)
      .filter((_, i) => i % 3 === 0)
      .map(p => vec3(...p)),
    { tie: 0.55, drape: 0.05, size: 0.5 }
  );
  const s = { x: point3(x, 0, 0).x, z: point3(z, 0, 0).x, r0: 0.08, r1: R, a0, a1: a0 + span, y0: y, y1: y + H };
  for (let j = 0; j < n; j++) {
    const a = P(a0 + j * st, R * 0.56, j * rise),
      b = P(a0 + (j + 1) * st, R * 0.56, (j + 1) * rise);
    nav.ramp(from, to, [a.x, a.y, a.z], [b.x, b.y, b.z], R - 0.1, { type: 'spiral', spiral: s, id });
  }
  spiralWalls(nav, from, x, z, R, y, H, face, land);
}

/** landing sector + ring banister where a spiral meets a floor (f = storey arrived at) */
export function spiralLanding(K, nav, f, { x, z, R, y, face = 0, land = 1.26, arc }) {
  const q = [];
  for (let i = 0; i <= 8; i++) {
    const a = face - land / 2 + (i / 8) * land;
    q.push([sin(a) * (R + 0.04), -cos(a) * (R + 0.04)]);
  }
  q.push(
    [sin(face + land / 2) * 0.05, -cos(face + land / 2) * 0.05],
    [sin(face - land / 2) * 0.05, -cos(face - land / 2) * 0.05]
  );
  K.add('oak', extrude(q, [], 0.06, 0.006), { m: placeAt(x, y - 0.06, z, { rx: -PI / 2 }) });
  const c = [sin(face), cos(face)];
  for (const [p, q, w] of [
    [0.14, 0.42, 0.16],
    [0.42, 0.7, 0.3],
    [0.7, 1.08, 0.47]
  ])
    nav.floor(
      f,
      abs(c[1]) > 0.5
        ? [x - w * R, x + w * R, z + c[1] * R * p, z + c[1] * R * q].map((v, i, a) =>
            i < 2 ? v : i === 2 ? min(a[2], a[3]) : max(a[2], a[3])
          )
        : [min(c[0] * R * p, c[0] * R * q) + x, max(c[0] * R * p, c[0] * R * q) + x, z - w * R, z + w * R],
      y,
      'landing'
    );
  // ring banister; under a low roof (arc) only the stretch that has headroom is built, the slope closes the rest
  for (const [a0, a1] of arc
    ? [
        [face + land / 2, face + arc],
        [face - arc, face - land / 2]
      ]
    : [[face + land / 2, face + TAU - land / 2]]) {
    const n = max(2, round((a1 - a0) / 0.23)),
      A = i => a0 + (i / n) * (a1 - a0),
      pt = (i, h, r = R + 0.06) => vec3(x + sin(A(i)) * r, y + h, z + cos(A(i)) * r);
    K.add(
      'oak',
      taperedTube(
        Array.from({ length: n + 1 }, (_, i) => pt(i, 0.9).toArray()),
        Array(n + 1).fill(0.026),
        7,
        0.6
      )
    );
    for (let i = 1; i < n; i++) {
      const p = pt(i, 0);
      K.put(balusterPart(), placeAt(p.x, p.y + 0.03, p.z));
    }
    for (const i of [0, n]) {
      const p = pt(i, 0);
      K.put(newelPart(), placeAt(p.x, p.y, p.z, { ry: A(i) }));
    }
    const m = max(3, round((a1 - a0) * 2));
    firRope(
      K,
      Array.from({ length: m + 1 }, (_, i) => pt((i * n) / m, 0.88)),
      { tie: 0.6, size: 0.52 }
    );
  }
  for (let i = 0; i < 16; i++) {
    const a = face + land / 2 + 0.06 + ((i + 0.5) * (TAU - land - 0.12)) / 16;
    nav.wall(
      f,
      x + sin(a) * (R + 0.06) - 0.06,
      x + sin(a) * (R + 0.06) + 0.06,
      y,
      y + 0.95,
      z + cos(a) * (R + 0.06) - 0.06,
      z + cos(a) * (R + 0.06) + 0.06,
      'banister'
    );
  }
}

/* floors */
/** boarded floor with ceiling below. rect [x0,x1,z0,z1]; holes = stair openings (rects); round = {x,z,R} */
export function boardedFloor(K, nav, f, rect, y, o = {}) {
  const { holes = [], round: C, th = 0.17, beams = true, ground = false, color = '#ffffff' } = o,
    r = rng(f * 7 + round(rect[1] * 100)),
    [x0, x1, z0, z1] = rect,
    c0 = toLinearRgb(color),
    n = round((x1 - x0) / 0.21),
    pw = (x1 - x0) / n;
  nav.floor(f, rect, y, 'floor', C ? [...holes, [C.x - C.R, C.x + C.R, C.z - C.R, C.z + C.R]] : holes);
  if (C) {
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
          y,
          'floor'
        );
  }
  for (let i = 0; i < n; i++) {
    const a = x0 + i * pw,
      b = a + pw,
      m = (a + b) / 2;
    let S = [[z0, z1]];
    const cutS = (p, q) => {
      S = S.flatMap(([u, v]) =>
        q <= u || p >= v
          ? [[u, v]]
          : [
              [u, p],
              [q, v]
            ].filter(([s, e]) => e - s > 0.02)
      );
    };
    for (const h of holes) if (m > h[0] && m < h[1]) cutS(h[2], h[3]);
    if (C && abs(m - C.x) < C.R) {
      const q = sqrt(C.R * C.R - (m - C.x) ** 2);
      cutS(C.z - q, C.z + q);
    }
    const v = r(0.8, 1.2),
      w = r(0.94, 1.04);
    for (let [u, e] of S) {
      while (e - u > 0.02) {
        const l = e - u > 3.4 ? r(2, 3) : e - u;
        K.add('oak', chamferBox(pw - 0.004, 0.026, l - 0.003, 0.003), {
          m: placeAt(m, y - 0.013, u + l / 2),
          grain: 2,
          color: [c0[0] * v, c0[1] * v * w, c0[2] * v * w * 0.97],
          du: r(5),
          dv: r(5)
        });
        u += l;
      }
    }
  }
  if (ground) return;
  if (o.below !== false) {
    const [a, b, c, d] = o.below || rect,
      yy = y - th - 0.07,
      prof = [
        [0.11, 0],
        [0.11, 0.03],
        [0.06, 0.05],
        [0.0, 0.1],
        [-0.05, 0.11],
        [-0.11, 0.03],
        [-0.11, 0]
      ];
    for (const [m, L] of [
      [placeAt((a + b) / 2, yy, c), b - a],
      [placeAt((a + b) / 2, yy, d, { ry: PI }), b - a],
      [placeAt(a, yy, (c + d) / 2, { ry: PI / 2 }), d - c],
      [placeAt(b, yy, (c + d) / 2, { ry: -PI / 2 }), d - c]
    ])
      K.add(
        'paint',
        sweep(prof, [
          [-L / 2, 0],
          [L / 2, 0]
        ]),
        { m, uv: 'box', color: '#e9dfcb' }
      );
  } // cornice closes the joint between wall and ceiling
  if (C)
    K.add(
      'inner',
      extrude(rectPts(0, 0, x1 - x0, z1 - z0), [circlePts(C.x - (x0 + x1) / 2, z1 - C.z, C.R, 28)], th - 0.03),
      {
        m: placeAt((x0 + x1) / 2, y - th, z1, { rx: -PI / 2 })
      }
    );
  else
    for (const q of cutRects(rect, holes))
      addBox(
        K,
        'inner',
        q[1] - q[0],
        th - 0.03,
        q[3] - q[2],
        (q[0] + q[1]) / 2,
        y - th / 2 - 0.012,
        (q[2] + q[3]) / 2,
        undefined,
        0.002
      );
  const H = C ? [...holes, [C.x - C.R - 0.02, C.x + C.R + 0.02, C.z - C.R - 0.02, C.z + C.R + 0.02]] : holes;
  if (beams) {
    const m = round((z1 - z0) / 0.92);
    for (let i = 1; i < m; i++) {
      const z = lerp(z0, z1, i / m);
      let S = [[x0, x1]];
      for (const h of H)
        if (z > h[2] - 0.09 && z < h[3] + 0.09)
          S = S.flatMap(([u, v]) =>
            h[1] <= u || h[0] >= v
              ? [[u, v]]
              : [
                  [u, h[0]],
                  [h[1], v]
                ].filter(([s, e]) => e - s > 0.08)
          );
      for (const [u, v] of S)
        K.add('timber', chamferBox(v - u, 0.18, 0.15, 0.02), {
          m: placeAt((u + v) / 2, y - th - 0.085, z),
          uv: 'box',
          du: r(3),
          dv: r(3)
        });
    }
  }
  for (const h of H) {
    if (C && h === H[H.length - 1]) continue;
    for (const [w, d, x, z] of [
      [h[1] - h[0], 0.03, (h[0] + h[1]) / 2, h[2] + 0.015],
      [h[1] - h[0], 0.03, (h[0] + h[1]) / 2, h[3] - 0.015],
      [0.03, h[3] - h[2], h[0] + 0.015, (h[2] + h[3]) / 2],
      [0.03, h[3] - h[2], h[1] - 0.015, (h[2] + h[3]) / 2]
    ])
      addBox(K, 'paint', w, th + 0.03, d, x, y - th / 2 - 0.02, z, '#e9dfcb', 0.004);
  }
  if (C) {
    const g = new Geo(),
      m = 40;
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU,
        b = ((i + 1) / m) * TAU,
        p = (t, h) => [C.x + sin(t) * C.R, y - h, C.z + cos(t) * C.R];
      g.quad(
        p(a, 0),
        p(b, 0),
        p(b, th + 0.02),
        p(a, th + 0.02),
        [-sin(a), 0, -cos(a)],
        [-sin(b), 0, -cos(b)],
        [-sin(b), 0, -cos(b)],
        [-sin(a), 0, -cos(a)]
      );
    }
    K.add('paint', g, { color: '#e9dfcb' });
  }
}

/** plastered partition along x at z (or along z at x when axis='z') with arched openings [[centre,width,height]] */
export function partition(K, nav, f, axis, c, a, b, y, h, gaps = [], o = {}) {
  const t = 0.14,
    L = b - a,
    mid = (a + b) / 2,
    F = axis === 'x' ? placeAt(mid, y, c + t / 2) : placeAt(c + t / 2, y, mid, { ry: PI / 2 }),
    loc = v => (axis === 'x' ? v - mid : mid - v);
  K.at(F, () => {
    K.add(
      'inner',
      extrude(
        rectPts(0, 0, L, h),
        gaps.map(([p, w, hh]) => shift(segPts(w, hh - w * 0.28, w * 0.28, 10, 0.002), loc(p), 0)),
        t
      ).translate(0, 0, -t),
      { color: o.color }
    );
    for (const [p, w, hh] of gaps)
      for (const s of [0, 1])
        K.add('oak', sweep(rectProfile(0.1, 0, 0.022, 0.006), segPts(w + 0.1, hh - w * 0.28, w * 0.28 + 0.05, 10, 0)), {
          m: s ? placeAt(loc(p), 0, -t, { ry: PI }) : placeAt(loc(p), 0, 0)
        });
    for (const s of [0, 1])
      for (const [u, v] of [[-L / 2, L / 2]].flatMap(q =>
        gaps.reduce(
          (A, [p, w]) =>
            A.flatMap(([m, n]) =>
              [
                [m, loc(p) - w / 2 - 0.1],
                [loc(p) + w / 2 + 0.1, n]
              ].filter(([i, j]) => j - i > 0.05 && i >= m - 1e-6 && j <= n + 1e-6)
            ),
          [q]
        )
      ))
        addBox(K, 'paint', v - u, 0.13, 0.02, (u + v) / 2, 0.065, s ? -t - 0.01 : 0.01, '#e6dcc6', 0.006);
  });
  nav.line(
    f,
    axis,
    c,
    a,
    b,
    y,
    y + h,
    t,
    gaps.map(([p, w]) => [p - w / 2, p + w / 2])
  );
}

/** curtains, sill board and sill decoration for every logged window, sorted onto storeys */
export function dressWindows(log, I, levels, o) {
  const r = rng(88);
  const cur = part(
    'curtain',
    k => {
      const g = new Geo(),
        n = 22,
        at = i => {
          const t = i / n;
          return [t, 0.035 * sin(t * TAU * 4.5) + 0.01 * sin(t * 17)];
        },
        rows = [0, 0.12, 0.5, 1];
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < n; i++) {
          const q = (a, b) => {
              const [x, z] = at(a),
                v = rows[b],
                pinch = b === 2 ? 0.8 : 1;
              return [x * pinch, -v, z * (b ? 1 : 0.5)];
            },
            N = a => {
              const p = at(max(0, a - 1)),
                s = at(min(n, a + 1)),
                l = hypot(s[0] - p[0], s[1] - p[1]);
              return [-(s[1] - p[1]) / l, 0, (s[0] - p[0]) / l];
            };
          g.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), N(i), N(i + 1), N(i + 1), N(i));
        }
      k.add('fabric', g);
    },
    { tint: ['fabric'] }
  );
  for (const w of log) {
    const c = vec3(w.x, w.y + w.h / 2, -w.t).applyMatrix4(w.m);
    let f = 0;
    levels.forEach((y, i) => {
      if (c.y > y + 0.1) f = i;
    });
    const base = vec3(w.x, w.y, 0).applyMatrix4(w.m).y;
    if (base < levels[f] + 0.22 && w.h > 1.7) continue;
    const K = I[f],
      F = w.m.clone().multiply(placeAt(w.x, w.y, -w.t, { ry: PI }));
    K.at(F, () => {
      addBox(K, 'oak', w.w + 0.16, 0.035, 0.2, 0, -0.012, 0.07);
      K.add(
        'oak',
        sweep(rectProfile(0.075, 0, 0.018, 0.005), [
          [-w.w / 2 - 0.04, 0],
          [-w.w / 2 - 0.04, w.h + 0.04],
          [w.w / 2 + 0.04, w.h + 0.04],
          [w.w / 2 + 0.04, 0]
        ])
      );
      const cy = w.h + 0.13,
        cl = w.h + 0.3;
      if (w.w > 0.6) {
        K.add('brass', new THREE.CylinderGeometry(0.009, 0.009, w.w + 0.34, 8), {
          m: placeAt(0, cy, 0.07, { rz: PI / 2 })
        });
        for (const s of [-1, 1]) {
          K.add('brass', new THREE.SphereGeometry(0.02, 8, 6), { m: placeAt(s * (w.w / 2 + 0.18), cy, 0.07) });
          K.put(
            cur,
            placeAt(s * (w.w / 2 + 0.14), cy, 0.07, { s: [w.w * 0.33, cl, 1], ry: s > 0 ? PI : 0 }),
            o.curtain[f % o.curtain.length]
          );
        }
      }
      const q = r();
      if (w.w > 0.75 && w.w < 1.6) {
        if (q < 0.42) K.put(schwibbogenPart(), placeAt(0, 0.006, 0.06, { s: min(1, w.w * 0.95) }));
        else if (q < 0.75) {
          K.put(candlestickPart(), placeAt(-w.w * 0.2, 0.006, 0.07));
          K.put(candlestickPart(), placeAt(w.w * 0.2, 0.006, 0.07, { s: 0.82 }));
        } else
          firRope(
            K,
            [vec3(-w.w / 2, 0.03, 0.1), vec3(0, 0.03, 0.11), vec3(w.w / 2, 0.03, 0.1)].map(p => p),
            { drape: 0, size: 0.5 }
          );
      }
    });
  }
}
