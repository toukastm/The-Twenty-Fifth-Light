import * as THREE from 'three';
import {
  Geo,
  TAU,
  chamferBox,
  circlePts,
  clamp,
  extrude,
  foilPts,
  lathe,
  lerp,
  noise3,
  part,
  placeAt,
  rng,
  smooth,
  snowGrid,
  taperedHorn,
  tube,
  vec3
} from '../core/geometry.js';
const { PI, sin, cos, sqrt, abs, min, max, floor, round, hypot, pow } = Math;

/* ---------- Greenery, ornaments, ribbons, gifts ---------- */

/** tapered limb through 3-D points with bark UVs (parallel-transport frames, smooth normals) */
export function taperedTube(pts, rad, sides = 6, tile = 0.9, flute) {
  const g = new Geo(),
    P = pts.map(p => vec3(...p)),
    n = P.length;
  let ref = vec3(0, 0, 1),
    len = 0;
  const rep = max(1, round((TAU * rad[0]) / tile)),
    R = P.map((p, i) => {
      const T = P[min(i + 1, n - 1)]
        .clone()
        .sub(P[max(i - 1, 0)])
        .normalize();
      if (abs(T.dot(ref)) > 0.95) ref = vec3(1, 0, 0);
      const X = ref.clone().cross(T).normalize(),
        Y = T.clone().cross(X);
      ref = Y.clone();
      if (i) len += p.distanceTo(P[i - 1]);
      return Array.from({ length: sides + 1 }, (_, j) => {
        const a = (j / sides) * TAU,
          d = X.clone().multiplyScalar(cos(a)).addScaledVector(Y, sin(a)),
          q = rad[i] * (flute ? flute(a, i / (n - 1), len) : 1);
        return { p: [p.x + d.x * q, p.y + d.y * q, p.z + d.z * q], n: d.toArray(), t: [(j / sides) * rep, len / tile] };
      });
    });
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = R[i][j],
        b = R[i][j + 1],
        c = R[i + 1][j + 1],
        d = R[i + 1][j];
      g.quad(a.p, b.p, c.p, d.p, a.n, b.n, c.n, d.n, a.t, b.t, c.t, d.t);
    }
  return g;
}

/** a needle / twig card bent in two directions. cell = [column,row] of an atlas with C×Rw cells, base at z=0 growing +z, up = +y */
export function cardGeo(cell, o = {}) {
  const { rows = 3, C = 2, Rw = 2, w = 1, droop = 0.22, arch = 0.3, cross = 0.68, crossA = 1.15 } = o,
    g = new Geo(),
    UV = (x, z) => [(cell[0] + 0.5 + x) / C, (cell[1] + z) / Rw];
  const sheet = (W, ca, sa, cols) => {
    const at = (i, j) => {
        const x = i / cols - 0.5,
          z = j / rows,
          y = -droop * z * z - arch * abs(x) ** 1.6 * W;
        return [x * W * ca - y * 0, x * W * sa + y, z];
      },
      nn = (i, j) => {
        const a = at(max(i - 1, 0), j),
          b = at(min(i + 1, cols), j),
          c = at(i, max(j - 1, 0)),
          d = at(i, min(j + 1, rows)),
          u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]],
          n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]],
          l = hypot(...n) || 1,
          s = n[1] < 0 ? -1 : 1;
        return n.map(q => (q / l) * s);
      };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        g.quad(
          at(i, j),
          at(i + 1, j),
          at(i + 1, j + 1),
          at(i, j + 1),
          nn(i, j),
          nn(i + 1, j),
          nn(i + 1, j + 1),
          nn(i, j + 1),
          UV(i / cols - 0.5, j / rows),
          UV((i + 1) / cols - 0.5, j / rows),
          UV((i + 1) / cols - 0.5, (j + 1) / rows),
          UV(i / cols - 0.5, (j + 1) / rows)
        );
  };
  sheet(w, 1, 0, 2);
  if (cross) sheet(w * cross, cos(crossA), sin(crossA), 1);
  return g;
}

/** orient a card: base point, heading, roll about the heading */
export function cardMatrix(p, dir, roll, s, sx = 1) {
  const Z = dir.clone().normalize(),
    Y = vec3(0, 1, 0).addScaledVector(Z, -Z.y);
  if (Y.lengthSq() < 1e-4) Y.set(1, 0, 0);
  Y.normalize().applyAxisAngle(Z, roll);
  const X = Y.clone().cross(Z);
  return new THREE.Matrix4()
    .makeBasis(X.multiplyScalar(s * sx), Y.multiplyScalar(s), Z.multiplyScalar(s))
    .setPosition(p);
}

export function growConifer(p) {
  const r = rng(p.seed),
    { H, R, cb } = p,
    B = [],
    F = [],
    up = vec3(0, 1, 0),
    prof = y => {
      const s = clamp((y - cb) / (H - cb));
      return (
        R * pow(1 - s, p.pow || 0.9) * (1 + 0.07 * sin(s * 11 + p.seed)) * lerp(0.88, 1, smooth(0, 0.08, s)) + 0.05
      );
    };
  const zs = s => lerp(1, 0.42, pow(s, 1.5)),
    tone = (q, dark) => {
      const f = clamp(hypot(q.x, q.z) / max(prof(q.y), 0.2)),
        c = lerp(0.34, 1.08, smooth(0.22, 0.96, f)) * r(0.84, 1.14) * (dark || 1),
        h = r(-0.06, 0.06);
      return [c * (1 + h), c, c * (1 - h * 0.6)];
    };
  const put = (pos, dir, size, k, roll) => {
    F.push({
      m: cardMatrix(pos, dir, roll === undefined ? r(-0.4, 0.4) : roll, size),
      p: pos.clone().addScaledVector(dir, size * 0.5),
      c: tone(pos.clone().addScaledVector(dir, size * 0.6)),
      k: k === undefined ? r.int(0, 1) : k
    });
  };
  const branch = (y, a, L, s) => {
    const sag = p.droop * lerp(1, 0.12, pow(s, 0.8)) * r(0.75, 1.25),
      a0 = lerp(p.rise ?? 0.12, 0.82, pow(s, 1.5)),
      w = r(-0.16, 0.16),
      pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        an = a + w * t * t,
        q = L * t * (1 - 0.05 * t);
      pts.push([sin(an) * q, y + L * (a0 * t - sag * 1.3 * t * t + sag * 0.68 * t * t * t), cos(an) * q]);
    }
    const P = pts.map(q => vec3(...q)),
      at = t => {
        const f = clamp(t) * 8,
          i = min(7, floor(f));
        return P[i].clone().lerp(P[i + 1], f - i);
      },
      tan = t =>
        at(min(1, t + 0.06))
          .sub(at(max(0, t - 0.06)))
          .normalize(),
      b = { pts, L, y, a, s, at, tan, env: prof(y) };
    B.push(b);
    if (p.card) {
      put(P[0].clone().lerp(P[1], 0.35), at(0.75).sub(P[0]).normalize(), L * 1.08, undefined, r(-0.25, 0.25));
      return;
    }
    for (let t = max(0.1, 0.26 / L); t < 0.95; t += (p.sec / L) * r(0.8, 1.2))
      for (const sd of [-1, 1]) {
        const T = tan(t),
          S = up.clone().cross(T).normalize(),
          ph = lerp(1.18, 0.62, t) + r(-0.14, 0.14),
          dir = T.clone()
            .multiplyScalar(cos(ph))
            .addScaledVector(S, sd * sin(ph));
        dir.y -= p.hang * lerp(1.15, 0.25, s) * r(0.4, 1.5);
        dir.normalize();
        let q = at(t + r(-0.02, 0.02));
        const len = L * p.fan * pow(1 - t, 0.72) * min(1, 0.42 + t * 2.4) + p.spray * 0.5 * zs(s),
          n = max(1, round(len / (p.spray * 0.72 * zs(s))));
        for (let i = 0; i < n; i++) {
          const z = p.spray * lerp(1, 0.78, i / n) * r(0.82, 1.14) * zs(s);
          put(q, dir, z, undefined, sd * r(-0.15, 0.45));
          q = q.clone().addScaledVector(dir, z * 0.68);
          dir.y -= p.hang * 0.5;
          dir.normalize();
        }
      }
    for (let t = 0.24; t < 0.96; t += (p.spray * 0.5) / L)
      put(
        at(t),
        tan(t)
          .add(vec3(r(-0.14, 0.14), r(-0.02, 0.1), r(-0.14, 0.14)))
          .normalize(),
        p.spray * r(0.75, 1) * zs(s),
        undefined,
        r(-0.5, 0.5)
      );
    put(at(0.93), tan(1), p.spray * zs(s));
  };
  let y = cb,
    az = r(TAU);
  while (y < H - p.tip) {
    const s = (y - cb) / (H - cb),
      n = max(p.card ? 3 : 4, round(p.per * lerp(1, 0.72, s)));
    for (let i = 0; i < n; i++) {
      const yy = y + r(-0.42, 0.42) * p.whorl;
      branch(yy, az + (i * TAU) / n + r(-0.24, 0.24), prof(yy) * r(0.84, 1.1) * (r() > 0.93 ? 1.1 : 1), s);
    }
    az += 2.39996;
    y += p.whorl * lerp(1, 0.58, s);
  }
  const lead = p.card ? 2 : 5;
  for (let j = 0; j < lead; j++)
    for (let i = 0; i < (p.card ? 3 : 5); i++) {
      const a = (i * TAU) / (p.card ? 3 : 5) + j,
        u = j / lead,
        yy = H - p.tip * (1 - u) * 1.15;
      put(vec3(0, yy, 0), vec3(sin(a), lerp(0.75, 2.4, u), cos(a)).normalize(), p.tip * lerp(0.62, 0.34, u));
    }
  for (const q of [0, PI / 2])
    F.push({
      m: cardMatrix(vec3(0, H - p.tip * 0.5, 0), vec3(0.001, 1, 0), q, p.tip * 1.0, 0.4),
      p: vec3(0, H, 0),
      c: [1, 1, 1],
      k: 0
    });
  return { B, F, prof, H, R, cb };
}

/** clotted snow resting on a bough: ragged outline, draped flanks, lumpy crest. ≈1 m long, +z along the bough */
export const snowLoafPart = v =>
  part('loaf' + v, k => {
    const L = [0.8, 0.6, 1][v],
      G = [];
    for (let j = 0; j <= 11; j++) {
      const t = j / 11,
        row = [],
        e = pow(sin(PI * clamp(t, 0.012, 0.988)), 0.55),
        wl = e * (0.05 + 0.11 * noise3(t * 5 + v * 9, 1, v)),
        wr = e * (0.05 + 0.11 * noise3(t * 5 + v * 9, 7, v)),
        cx = 0.05 * (noise3(t * 3, v, 4) - 0.5);
      for (let i = 0; i <= 8; i++) {
        const u = i / 4 - 1,
          x = cx + (u < 0 ? u * wl : u * wr),
          q = sqrt(max(0, 1 - u * u));
        row.push({
          p: [x, -0.055 * u * u - 0.01, (t - 0.5) * L],
          d: [0, q * e * (0.035 + 0.085 * noise3(t * 6 + v * 5, u * 1.3, v + 2)), 0],
          h: [0, 1, 0]
        });
      }
      G.push(row);
    }
    k.add('snow', snowGrid(G));
  });

/* hanging strings */
/** True catenary between two points. slack = cable length / straight distance. Newton-solves sinh(u)/u. */
export function catenary(a, b, slack = 1.06, n = 12) {
  const dx = hypot(b[0] - a[0], b[2] - a[2]),
    dy = b[1] - a[1],
    s = hypot(dx, dy) * max(slack, 1.0004);
  if (dx < 1e-3) return [a, b];
  const k = sqrt(s * s - dy * dy) / dx;
  let u = sqrt(6 * max(k - 1, 1e-7));
  for (let i = 0; i < 14; i++) {
    const f = Math.sinh(u) / u - k,
      d = (u * Math.cosh(u) - Math.sinh(u)) / (u * u);
    u -= f / d;
  }
  const c = dx / (2 * u),
    x0 = dx / 2 - c * Math.asinh(dy / (2 * c * Math.sinh(u))),
    off = a[1] - c * Math.cosh(x0 / c);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      x = t * dx;
    return [lerp(a[0], b[0], t), c * Math.cosh((x - x0) / c) + off, lerp(a[2], b[2], t)];
  });
}

/** four-sided cable through many points — cheap enough for hundreds of metres */
export function cable(pts, r) {
  const g = new Geo(),
    P = pts.map(p => vec3(...p)),
    R = P.map((p, i) => {
      const T = P[min(i + 1, P.length - 1)]
          .clone()
          .sub(P[max(0, i - 1)])
          .normalize(),
        X = vec3(0, 1, 0).cross(T);
      if (X.lengthSq() < 1e-6) X.set(1, 0, 0);
      X.normalize();
      const Y = T.clone().cross(X);
      return [X, Y, X.clone().negate(), Y.clone().negate()].map(d => ({
        p: [p.x + d.x * r, p.y + d.y * r, p.z + d.z * r],
        n: d.toArray()
      }));
    });
  for (let i = 0; i < R.length - 1; i++)
    for (let j = 0; j < 4; j++) {
      const a = R[i][j],
        b = R[i][(j + 1) % 4],
        c = R[i + 1][(j + 1) % 4],
        d = R[i + 1][j];
      g.quad(a.p, b.p, c.p, d.p, a.n, b.n, c.n, d.n);
    }
  return g;
}

/* ornaments (instance colour sets the glaze) */
const ornamentCap = k => {
  k.add(
    'gold',
    lathe(
      [
        [0, 1.02],
        [0.22, 1.0],
        [0.23, 0.9],
        [0.17, 0.95]
      ],
      12
    ),
    { m: placeAt(0, -0.02, 0) }
  );
  k.add('gold', new THREE.TorusGeometry(0.1, 0.022, 5, 12), { m: placeAt(0, 1.1, 0) });
};
export const surfaceOfRevolution = (f, seg, rows) => {
  const g = new Geo(),
    P = (i, j) => {
      const a = (i / seg) * TAU,
        [r, y] = f(j / rows, a);
      return [sin(a) * r, y, cos(a) * r];
    },
    N = (i, j) => {
      const e = 0.02,
        a = (i / seg) * TAU,
        t = clamp(j / rows, e, 1 - e),
        q = (T, A) => {
          const [r, y] = f(T, A);
          return vec3(sin(A) * r, y, cos(A) * r);
        },
        u = q(t, a + e).sub(q(t, a - e)),
        v = q(t + e, a).sub(q(t - e, a)),
        n = u.cross(v).normalize(),
        p = q(t, a);
      if (n.dot(p) < 0) n.negate();
      return n.toArray();
    };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < seg; i++)
      g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1));
  return g;
};
export const ornamentParts = {
  // all ≈ radius 1, hanging from y = 1.1
  ball: () =>
    part(
      'o-ball',
      k => {
        k.add('bauble', new THREE.SphereGeometry(1, 20, 14));
        ornamentCap(k);
      },
      { tint: ['bauble', 'baubleSatin'] }
    ),
  satin: () =>
    part(
      'o-satin',
      k => {
        k.add('baubleSatin', new THREE.SphereGeometry(1, 18, 12));
        for (const y of [-0.34, 0, 0.34])
          k.add('gold', new THREE.TorusGeometry(sqrt(1 - y * y) * 1.005, 0.022, 4, 26), {
            m: placeAt(0, y, 0, { rx: PI / 2 })
          });
        for (let i = 0; i < 10; i++)
          k.add('gold', new THREE.OctahedronGeometry(0.1, 0), {
            m: placeAt(sin((i * TAU) / 10) * 0.97, 0.17, cos((i * TAU) / 10) * 0.97, {
              ry: (i * TAU) / 10,
              s: [1, 1.5, 0.5]
            })
          });
        ornamentCap(k);
      },
      { tint: ['bauble', 'baubleSatin'] }
    ),
  ribbed: () =>
    part(
      'o-ribbed',
      k => {
        k.add(
          'bauble',
          surfaceOfRevolution(
            (t, a) => {
              const y = 1 - 2 * t,
                r = sqrt(max(0, 1 - y * y));
              return [r * (1 - 0.07 * pow(abs(sin(a * 6)), 0.6)), y * 0.94];
            },
            48,
            10
          )
        );
        k.add('gold', new THREE.SphereGeometry(0.12, 8, 6), { m: placeAt(0, -0.98, 0) });
        ornamentCap(k);
      },
      { tint: ['bauble', 'baubleSatin'] }
    ),
  drop: () =>
    part(
      'o-drop',
      k => {
        k.add(
          'bauble',
          lathe(
            [
              [0, -2.1],
              [0.05, -1.95],
              [0.09, -1.5],
              [0.26, -1.05],
              [0.62, -0.55],
              [0.82, -0.05],
              [0.78, 0.35],
              [0.5, 0.72],
              [0.22, 0.94],
              [0, 1]
            ],
            20
          )
        );
        for (const [y, r] of [
          [-0.05, 0.835],
          [0.36, 0.79]
        ])
          k.add('gold', new THREE.TorusGeometry(r, 0.026, 4, 24), { m: placeAt(0, y, 0, { rx: PI / 2 }) });
        ornamentCap(k);
      },
      { tint: ['bauble', 'baubleSatin'] }
    ),
  straw: () =>
    part('o-straw', k => {
      for (let i = 0; i < 8; i++)
        k.at(placeAt(0, -0.1, 0, { rz: (i * PI) / 8 }), () => {
          for (const d of [-0.05, 0.05])
            k.add('baubleSatin', chamferBox(0.075, i & 1 ? 1.7 : 2.3, 0.03, 0.008), {
              m: placeAt(d, 0, ((i % 3) - 1) * 0.03, { rz: d * 1.6 }),
              color: '#e8c987'
            });
        });
      k.add('cable', new THREE.TorusGeometry(0.3, 0.022, 4, 16), { m: placeAt(0, -0.1, 0.05), color: '#b3121c' });
      k.add('cable', new THREE.TorusGeometry(0.62, 0.02, 4, 20), { m: placeAt(0, -0.1, 0.05), color: '#b3121c' });
    })
};

/* ribbon work */
/** cloth strip through points; side(i,t) = half-width vector; u runs along at true scale */
export function ribbonStrip(P, side, width, o = {}) {
  const g = new Geo(),
    n = P.length;
  let len = 0;
  const R = P.map((p, i) => {
    if (i) len += p.distanceTo(P[i - 1]);
    const t = i / (n - 1),
      s = side(i, t),
      T = P[min(i + 1, n - 1)]
        .clone()
        .sub(P[max(0, i - 1)])
        .normalize(),
      N = T.clone().cross(s).normalize(),
      cup = o.cup || 0,
      w = s.length() * 2;
    return {
      a: p.clone().sub(s),
      b: p.clone().add(s),
      m: p
        .clone()
        .addScaledVector(N, cup * w)
        .addScaledVector(T, o.notch && i === n - 1 ? -o.notch : 0),
      N: N.toArray(),
      u: len / width
    };
  });
  for (let i = 0; i < n - 1; i++) {
    const p = R[i],
      q = R[i + 1];
    g.quad(
      p.a.toArray(),
      p.m.toArray(),
      q.m.toArray(),
      q.a.toArray(),
      p.N,
      p.N,
      q.N,
      q.N,
      [p.u, 0],
      [p.u, 0.5],
      [q.u, 0.5],
      [q.u, 0]
    );
    g.quad(
      p.m.toArray(),
      p.b.toArray(),
      q.b.toArray(),
      q.m.toArray(),
      p.N,
      p.N,
      q.N,
      q.N,
      [p.u, 0.5],
      [p.u, 1],
      [q.u, 1],
      [q.u, 0.5]
    );
  }
  return g;
}

/** full florist's bow, ≈1 m wide, facing +z, knot at the origin */
export const bowPart = (tails = true) =>
  part('bow' + tails, k => {
    const loop = (s, L, w, tilt, z0) => {
      const P = [],
        W = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16,
          q = pow(sin(PI * t), 0.75);
        P.push(vec3(s * L * q, tilt * q * L + 0.02 * sin(TAU * t), z0 + 0.1 * cos(PI * t) * (1 + 0.7 * sin(PI * t))));
        W.push(lerp(0.06, w, pow(sin(PI * t), 0.6)));
      }
      k.add(
        'ribbon',
        ribbonStrip(
          P,
          i =>
            vec3(-s * tilt * 0.5, 1, 0)
              .normalize()
              .multiplyScalar(W[i]),
          0.26,
          { cup: 0.1 }
        )
      );
    };
    for (const s of [-1, 1]) {
      loop(s, 0.52, 0.165, 0.16, 0.03);
      loop(s, 0.4, 0.135, 0.72, 0.0);
      loop(s, 0.34, 0.12, -0.42, 0.05);
      if (tails) {
        const P = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          P.push(
            vec3(s * (0.03 + 0.26 * pow(t, 0.8) + 0.03 * sin(t * 7)), -0.02 - 0.82 * t, 0.05 + 0.07 * sin(t * 8 + s))
          );
        }
        k.add(
          'ribbon',
          ribbonStrip(
            P,
            (i, t) =>
              vec3(1, s * 0.25, 0.35 * sin(t * 6 + s))
                .normalize()
                .multiplyScalar(lerp(0.07, 0.125, min(1, t * 3))),
            0.26,
            { cup: 0.04, notch: 0.09 }
          )
        );
      }
    }
    k.add('ribbon', new THREE.SphereGeometry(0.1, 12, 8), { m: placeAt(0, 0, 0.08, { s: [0.95, 1.15, 0.75] }) });
  });

/* Star of Bethlehem */
/** gilt lantern star: eight faceted glass rays in gold cames, needle rays, pierced halo, jewelled hub. ≈2 m tall, hub at origin */
export const starTopper = () =>
  part('star', k => {
    const L = [0.98, 0.46, 0.76, 0.46, 1.42, 0.46, 0.76, 0.46];
    for (let i = 0; i < 8; i++)
      k.at(placeAt(0, 0, 0, { rz: (-i * PI) / 4 }), () => {
        const big = !(i & 1),
          l = L[i],
          w = big ? 0.135 : 0.085,
          d = big ? 0.12 : 0.08,
          b = big ? 0.1 : 0.16,
          tip = [0, l, 0],
          W = [
            [-w, b + 0.07, 0],
            [w, b + 0.07, 0]
          ],
          F = [
            [0, b, d],
            [0, b, -d]
          ],
          c = [0, b * 0.2, 0];
        for (const f of F)
          for (const q of W)
            k.add('starGlass', new Geo().flat(q, f, tip, [q[0], 0, f[2]]), { color: big ? '#ffffff' : '#ffd9a8' });
        for (const q of [...W, ...F]) {
          k.add(
            'gold',
            taperedHorn(
              [q, [lerp(q[0], 0, 0.5), lerp(q[1], l, 0.5), lerp(q[2], 0, 0.5)], tip],
              [0.013, 0.011, 0.006],
              4
            )
          );
          k.add('gold', taperedHorn([c, q], [0.012, 0.012], 4));
        }
        if (big)
          for (const t of [0.3, 0.55]) {
            const p = W.concat(F).map(q => [lerp(q[0], 0, t), lerp(q[1], l, t), lerp(q[2], 0, t)]);
            for (const [x, y] of [
              [0, 2],
              [2, 1],
              [1, 3],
              [3, 0]
            ])
              k.add('gold', taperedHorn([p[x], p[y]], [0.008, 0.008], 4));
          }
        k.add('gold', new THREE.SphereGeometry(0.02, 8, 6), { m: placeAt(0, l + 0.012, 0) });
      });
    for (let i = 0; i < 16; i++)
      k.at(placeAt(0, 0, 0, { rz: (-(i + 0.5) * PI) / 8 }), () => {
        k.add(
          'gold',
          taperedHorn(
            [
              [0, 0.3, 0],
              [0, 0.45, 0],
              [0, i & 1 ? 0.66 : 0.56, 0]
            ],
            [0.016, 0.012, 0.002],
            4
          )
        );
        k.add('gold', new THREE.OctahedronGeometry(0.022, 0), {
          m: placeAt(0, i & 1 ? 0.67 : 0.57, 0, { s: [1, 1.7, 1] })
        });
      });
    const holes = [circlePts(0, 0, 0.285, 36)];
    for (let i = 0; i < 16; i++)
      holes.push(
        foilPts(
          sin(((i + 0.5) * TAU) / 16) * 0.345,
          cos(((i + 0.5) * TAU) / 16) * 0.345,
          0.042,
          i & 1 ? 4 : 3,
          ((i + 0.5) * TAU) / 16,
          4
        )
      );
    k.add('goldSatin', extrude(circlePts(0, 0, 0.405, 48), holes, 0.028, 0.006), { m: placeAt(0, 0, -0.014) });
    for (const R of [0.285, 0.405]) k.add('gold', new THREE.TorusGeometry(R, 0.014, 6, 48));
    for (let i = 0; i < 32; i++)
      k.add('gold', new THREE.SphereGeometry(0.0125, 6, 5), {
        m: placeAt(sin((i * TAU) / 32) * 0.432, cos((i * TAU) / 32) * 0.432, 0)
      });
    for (const z of [-1, 1]) {
      k.add('starGlass', new THREE.IcosahedronGeometry(0.135, 0), { m: placeAt(0, 0, z * 0.07, { rz: 0.3 }) });
      k.add('gold', new THREE.TorusGeometry(0.15, 0.016, 6, 24), { m: placeAt(0, 0, z * 0.085) });
      for (let i = 0; i < 8; i++)
        k.add(
          'gold',
          taperedHorn(
            [
              [sin((i * PI) / 4) * 0.15, cos((i * PI) / 4) * 0.15, z * 0.09],
              [sin((i * PI) / 4) * 0.2, cos((i * PI) / 4) * 0.2, z * 0.1],
              [sin((i * PI) / 4 + 0.25) * 0.23, cos((i * PI) / 4 + 0.25) * 0.23, z * 0.06]
            ],
            [0.012, 0.014, 0.005],
            4
          )
        );
    }
    k.add(
      'gold',
      surfaceOfRevolution(
        (t, a) => {
          const y = -1.42 - t * 0.62;
          return [(0.05 + 0.09 * t * t + 0.02 * sin(t * 9)) * (1 + 0.08 * cos(a * 10)), y];
        },
        40,
        8
      )
    );
    k.add(
      'gold',
      tube(
        Array.from({ length: 40 }, (_, i) => {
          const t = i / 39,
            a = t * TAU * 4;
          return [sin(a) * (0.07 + 0.05 * t), -1.5 - t * 0.8, cos(a) * (0.07 + 0.05 * t)];
        }),
        0.012,
        120,
        5
      )
    );
  });

/* presents */
const papered = (w, h, d, cell) => {
  const g = chamferBox(w, h, d, 0.012);
  for (let i = 0; i < g.count; i += 3) {
    const n = [abs(g.n[i * 3]), abs(g.n[i * 3 + 1]), abs(g.n[i * 3 + 2])],
      ax = n[1] > 0.6 ? 1 : n[0] > n[2] ? 0 : 2;
    for (let j = 0; j < 3; j++) {
      const q = i + j,
        x = g.p[q * 3],
        y = g.p[q * 3 + 1],
        z = g.p[q * 3 + 2],
        u = ax === 0 ? z + d / 2 : x + w / 2,
        v = ax === 1 ? z + d / 2 : y + h / 2;
      g.t[q * 2] = (cell[0] + clamp(u / 1.3, 0.004, 0.996)) / 2;
      g.t[q * 2 + 1] = (cell[1] + clamp(v / 1.3, 0.004, 0.996)) / 2;
    }
  }
  return g;
};

/** wrapped parcel: base y = 0. style 'band' | 'lid' | 'round' */
export function giftBox(k, { w, h, d, cell = [0, 1], style = 'band', bow = 0.5, tint, tag = true }) {
  const rw = clamp(min(w, d) * 0.17, 0.05, 0.12),
    e = 0.006,
    band = (P, side) =>
      k.add(
        'ribbon',
        ribbonStrip(
          P.map(p => vec3(...p)),
          () => side.clone().multiplyScalar(rw / 2),
          rw,
          {}
        ),
        { color: tint }
      );
  if (style === 'round') {
    const R = w / 2;
    const g = new THREE.CylinderGeometry(R, R, h, 40, 1),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (cell[0] + clamp(uv.getX(i) * 0.98 + 0.01)) / 2,
        (cell[1] + clamp(uv.getY(i) * min(0.95, h / 1.1) + 0.01)) / 2
      );
    k.add('paper', g, { m: placeAt(0, h / 2, 0) });
    k.add('paper', g.clone().scale(1.045, 0.26, 1.045), { m: placeAt(0, h * 0.9, 0), color: '#d8c9ae' });
    const y = h * 0.9 + h * 0.13;
    k.add(
      'ribbon',
      ribbonStrip(
        Array.from({ length: 41 }, (_, i) =>
          vec3(sin((i * TAU) / 40) * R * 1.05, h * 0.9, cos((i * TAU) / 40) * R * 1.05)
        ),
        () => vec3(0, h * 0.07, 0),
        h * 0.14
      ),
      { color: tint }
    );
    for (const a of [0, PI / 2])
      k.at(placeAt(0, 0, 0, { ry: a }), () =>
        band(
          [
            [-R * 1.055, 0.01, 0],
            [-R * 1.055, y, 0],
            [-R * 1.04, y + e, 0],
            [0, y + e, 0],
            [R * 1.04, y + e, 0],
            [R * 1.055, y, 0],
            [R * 1.055, 0.01, 0]
          ],
          vec3(0, 0, 1)
        )
      );
    h = y;
  } else {
    k.add('paper', papered(w, h, d, cell), { m: placeAt(0, h / 2, 0) });
    let W = w,
      D = d;
    if (style === 'lid') {
      const lh = h * 0.24;
      W = w + 0.035;
      D = d + 0.035;
      k.add('paper', papered(W, lh, D, [1 - cell[0], cell[1]]), { m: placeAt(0, h - lh / 2 + 0.012, 0) });
      h += 0.012;
    } else
      for (const s of [-1, 1])
        for (const q of [-1, 1])
          k.add(
            'paper',
            extrude(
              [
                [-d / 2 + 0.01, q * h * 0.48],
                [d / 2 - 0.01, q * h * 0.48],
                [0, q * h * 0.03]
              ],
              [],
              0.005
            ),
            {
              m: placeAt((s * w) / 2, h / 2, 0, { ry: (s * PI) / 2 }),
              uv: 'box',
              scale: 0.35,
              du: cell[0] * 0.5 + 0.25,
              dv: cell[1] * 0.5 + 0.25
            }
          ); // envelope folds at the ends
    const X = W / 2 + e,
      Z = D / 2 + e,
      Y = h + e;
    band(
      [
        [-X, 0.004, 0],
        [-X, Y - 0.015, 0],
        [-X + 0.015, Y, 0],
        [0, Y, 0],
        [X - 0.015, Y, 0],
        [X, Y - 0.015, 0],
        [X, 0.004, 0]
      ],
      vec3(0, 0, 1)
    );
    band(
      [
        [0, 0.004, -Z],
        [0, Y - 0.015, -Z],
        [0, Y + 0.002, -Z + 0.015],
        [0, Y + 0.002, 0],
        [0, Y + 0.002, Z - 0.015],
        [0, Y - 0.015, Z],
        [0, 0.004, Z]
      ],
      vec3(1, 0, 0)
    );
  }
  const bs = min(w, d) * bow * 1.5 + 0.12;
  k.put(bowPart(false), placeAt(0, h + bs * 0.09, 0, { rx: -1.15, ry: 0.6, s: bs }), tint);
  k.put(bowPart(false), placeAt(0, h + bs * 0.1, 0, { rx: -1.3, ry: 0.6 + PI / 2, s: bs * 0.78 }), tint);
  if (tag) {
    k.add(
      'paint',
      extrude(
        [
          [-0.05, -0.16],
          [-0.05, -0.02],
          [0, 0.02],
          [0.05, -0.02],
          [0.05, -0.16]
        ],
        [circlePts(0, -0.02, 0.008, 8)],
        0.004
      ),
      { m: placeAt(w * 0.18, h + 0.012, d * 0.2, { rx: -1.5, ry: 0.5 }), color: '#f3e9d2' }
    );
  }
}
