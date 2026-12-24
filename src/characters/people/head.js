/* Heads: the skull, the face on it, eyes with lids, brows, ears, hair and whiskers. */
import { EYE, JOINT as J, KIND as K, REST, SKULL, TONE as T } from './skeleton.js';
import { bump, mix, smooth } from './clay.js';

const { PI, sin, cos, sqrt, abs, max, min, pow, asin, atan2 } = Math;
const TAU = PI * 2,
  CX = 0,
  CY = REST[J.head][1] + SKULL.y,
  CZ = REST[J.head][2] + SKULL.z;
export const HEAD_AT = { x: CX, y: CY, z: CZ };

/* how a face is built: the width of the jaw, cheeks, chin, brow bone and nose (length, width, how far it stands out) */
/* prettier-ignore */
const FACES = {
  c:  { jaw: 0.02, cheek: 0.030, chin: 0.003, brow: 0.000, nose: [0.026, 0.022, 0.018] },
  f:  { jaw: 0.07, cheek: 0.026, chin: 0.007, brow: 0.001, nose: [0.030, 0.021, 0.019] },
  m:  { jaw: 0.03, cheek: 0.017, chin: 0.017, brow: 0.007, nose: [0.041, 0.026, 0.024] },
  of: { jaw: 0.07, cheek: 0.028, chin: 0.012, brow: 0.003, nose: [0.036, 0.026, 0.024] },
  om: { jaw: 0.05, cheek: 0.021, chin: 0.016, brow: 0.009, nose: [0.050, 0.032, 0.029] },
  s:  { jaw: 0.00, cheek: 0.033, chin: 0.008, brow: 0.005, nose: [0.050, 0.037, 0.030] }
};
const lump = (x, y, z, a, b, c, r) => {
  const dx = x - a,
    dy = y - b,
    dz = z - c;
  return Math.exp(-(dx * dx + dy * dy + dz * dz) / (r * r));
};
/* the point of the head in direction (azimuth from the front, elevation), pushed out by lift; skin = with its features */
export function skull(ax, ay, lift, o, f = FACES.m, skin = false) {
  const dx = sin(ax) * cos(ay),
    dy = sin(ay),
    dz = cos(ax) * cos(ay),
    low = smooth(-0.3, -1, dy);
  let x = dx * SKULL.rx * (1 - f.jaw * 1.35 * low),
    y = dy * SKULL.ry,
    z = dz * SKULL.rz * (dz < 0 ? mix(1.04, 0.86, smooth(0, -1, dy)) : 1);
  let push = lift;
  const X = abs(x);
  push += f.cheek * lump(X, y, z, 0.15, -0.1, 0.165, 0.088);
  push += f.chin * lump(x, y, z, 0, -0.258, 0.095, 0.062);
  if (skin) {
    push -= 0.026 * lump(X, y, z, EYE.x, EYE.y - SKULL.y, 0.21, 0.056);
    push += f.brow * lump(X, y, z, 0.09, 0.062, 0.215, 0.05);
    const [l, w, h] = f.nose,
      t = y + 0.062;
    if (z > 0) {
      const n = l * Math.exp(-(x * x) / (w * w) - (t * t) / (t > 0 ? h * h * 4.6 : h * h * 0.8));
      z += n;
      y -= n * 0.12;
    }
  }
  o.x = CX + x + dx * push;
  o.y = CY + y + dy * push;
  o.z = CZ + z + dz * push;
  return o;
}
/* the direction whose point on the head lies at (x, y) from its middle, on the face side */
export const facing = (x, y) => {
  const dy = max(-0.99, min(0.99, y / SKULL.ry)),
    ay = asin(dy);
  return [asin(max(-0.98, min(0.98, x / (SKULL.rx * cos(ay))))), ay];
};
const P = { x: 0, y: 0, z: 0 };
export const onFace = (x, y, lift, f) => {
  const [ax, ay] = facing(x, y);
  skull(ax, ay, lift, P, f, true);
  return [P.x, P.y, P.z];
};
const pt = (ax, ay, lift, f) => {
  skull(ax, ay, lift, P, f);
  return [P.x, P.y, P.z];
};

export function addFace(c, face, q) {
  const f = FACES[face],
    nu = q ? 36 : 12,
    nv = q ? 28 : 8,
    k = q ? 0.36 : 0.6;
  c.grid(
    nu,
    nv,
    (u, v, o) => {
      const t = u * 2 - 1,
        s = v * 2 - 1,
        ax = PI * (k * t + (1 - k) * t * t * t),
        mid = -0.16,
        e = 0.5 * abs(s) + 0.5 * abs(s * s * s),
        ay = s < 0 ? mix(mid, -PI / 2, e) : mix(mid, PI / 2, e);
      skull(ax, ay, 0, o, f, true);
      const front = cos(ax) * cos(ay);
      o.u = (o.x - CX) / 0.25;
      o.v = (o.y - CY) / 0.25;
      o.m = smooth(0.12, 0.42, front);
      o.s =
        mix(0.66, 1, smooth(-0.98, -0.6, sin(ay))) *
        (1 - 0.1 * lump(abs(o.x), o.y - CY, o.z, EYE.x, EYE.y - SKULL.y, 0.2, 0.05));
    },
    { kind: K.face, tone: T.skin, bone: J.head }
  );
  /* neck */
  c.tube(
    [
      [0, 1.16, -0.012],
      [0, 1.25, -0.01],
      [0, 1.36, 0]
    ],
    [0.076, 0.07, 0.075],
    q ? 14 : 6,
    {
      kind: K.skin,
      tone: T.skin,
      shade: 0.78,
      steps: q ? 5 : 2,
      bone: (x, y) => {
        const w = smooth(1.2, 1.32, y);
        return [J.chest, 1 - w, J.head, w];
      }
    }
  );
  if (q)
    for (const s of [-1, 1]) {
      c.ball(
        s * 0.257,
        CY - 0.03,
        CZ - 0.012,
        0.03,
        0.05,
        0.037,
        10,
        { kind: K.skin, tone: T.skin, bone: J.head },
        (o, nx, ny, nz) => {
          const out = nx * s;
          if (out > 0) {
            const d = bump(sqrt(ny * ny + (nz - 0.12) * (nz - 0.12)), 0.55);
            o.x -= s * d * out * 0.024;
            o.s = 1 - d * out * 0.3;
          }
          o.z -= out * 0.012;
        }
      );
    }
  if (face === 's')
    c.ball(0, CY - 0.068, CZ + SKULL.rz + 0.043, 0.034, 0.03, 0.027, q ? 14 : 5, {
      kind: K.skin,
      tone: T.accent,
      bone: J.head
    });
}

/* ---------- eyes ---------- */
const inSocket = (side, x, y, z, k, o) => {
  const c = cos(side * EYE.toe),
    s = sin(side * EYE.toe),
    j = side < 0 ? J.eyeL : J.eyeR;
  x *= EYE.rx * k;
  y *= EYE.ry * k;
  z *= EYE.rz * k;
  o.x = REST[j][0] + x * c + z * s;
  o.y = REST[j][1] + y;
  o.z = REST[j][2] - x * s + z * c;
};
/* open: how far the lids stand apart at rest (radians up, down) */
const LIDS = { up: 0.74, down: 0.68 };
export function addEyes(c, lashes, q) {
  for (const side of [-1, 1]) {
    const L = side < 0;
    c.grid(
      q ? 16 : 6,
      q ? 6 : 2,
      (u, v, o) => {
        const a = u * TAU,
          e = pow(v, 0.9) * 1.75,
          x = sin(e) * cos(a),
          y = sin(e) * sin(a);
        inSocket(side, x, y, cos(e), 1, o);
        o.u = x;
        o.v = y;
        if (e > PI / 2) {
          const l = 1 / (sin(e) || 1);
          o.u *= l;
          o.v *= l;
        }
      },
      { kind: K.eye, tone: T.eye, bone: L ? J.eyeL : J.eyeR, flip: true }
    );
    const lid = (up, from, span, bone) => {
      c.grid(
        q ? 10 : 4,
        q ? 5 : 1,
        (u, v, o) => {
          const x = -cos(PI * u) * 0.998,
            r = sqrt(1 - x * x),
            t = q ? max(0, v * 5 - 1) / 4 : v,
            k = v === 0 && q ? 1.01 : 1.06,
            e = (from + span * t) * up;
          inSocket(side, x, r * sin(e), r * cos(e), k, o);
          o.s = up > 0 ? 0.8 : 0.9;
        },
        { kind: K.skin, tone: T.skin, bone, flip: up < 0 }
      );
    };
    lid(1, LIDS.up, 1.35, L ? J.lidUL : J.lidUR);
    lid(-1, LIDS.down, 1.2, L ? J.lidDL : J.lidDR);
    /* the lash line, heavier at the outer corner */
    c.grid(
      q ? 10 : 4,
      q ? 2 : 1,
      (u, v, o) => {
        const x = -cos(PI * u) * 0.97,
          r = sqrt(max(0, 1 - x * x)),
          outer = smooth(-0.2, 1, x * side),
          e = LIDS.up - 0.05 + v * (0.1 + 0.1 * outer * (lashes ? 1 : 0.4));
        inSocket(side, x, r * sin(e), r * cos(e), 1.075 + (v > 0 && v < 1 ? 0.045 : 0), o);
      },
      { kind: K.felt, tone: T.black, bone: L ? J.lidUL : J.lidUR, shade: 0.9 }
    );
    if (lashes && q)
      for (const [x0, long] of [
        [0.78, 0.17],
        [0.95, 0.2]
      ]) {
        const x = side * x0,
          r = sqrt(1 - x * x),
          s = r * sin(LIDS.up),
          d = r * cos(LIDS.up),
          a = {},
          b = {},
          e = {};
        inSocket(side, x * 0.94, s, d, 1.08, a);
        inSocket(side, x * (1 + long * 0.5), s + long * 0.3, d * 0.9, 1.1, b);
        inSocket(side, x * (1 + long), s + long * 0.95, d * 0.8 - 0.05, 1.12, e);
        c.tube(
          [
            [a.x, a.y, a.z],
            [b.x, b.y, b.z],
            [e.x, e.y, e.z]
          ],
          [
            [0.0062, 0.004],
            [0.005, 0.003],
            [0.0008, 0.0008]
          ],
          5,
          { kind: K.felt, tone: T.black, bone: L ? J.lidUL : J.lidUR, steps: 4 }
        );
      }
  }
}
/* brows are strips of felt laid on the brow bone */
export function addBrows(c, face, q) {
  const f = FACES[face],
    [w, h, arch] = {
      c: [0.036, 0.0082, 0.01],
      f: [0.042, 0.0088, 0.013],
      m: [0.046, 0.0125, 0.008],
      of: [0.042, 0.009, 0.012],
      om: [0.048, 0.0135, 0.008],
      s: [0.05, 0.0165, 0.012]
    }[face];
  for (const s of [-1, 1]) {
    const y0 = REST[J.browL][1] - CY;
    c.tube(
      [-1, -0.4, 0.3, 1].map(t =>
        onFace(s * (0.1 + t * w), y0 + arch * (1 - (t - 0.25) * (t - 0.25)) - 0.006 * t, 0.005, f)
      ),
      [
        [h * 0.75, 0.006],
        [h, 0.008],
        [h * 0.85, 0.007],
        [h * 0.35, 0.003]
      ],
      q ? 6 : 3,
      { kind: K.hair, tone: T.brow, bone: s < 0 ? J.browL : J.browR, steps: q ? 7 : 2, tile: 0.1 }
    );
  }
}

/* ---------- hair ---------- */
/* where the hair begins, from the forehead round over the ear to the nape */
const hairline = (ax, high, nape = -0.62) => {
  const a = abs(ax);
  if (a < 1.05) return mix(0.6 + high, 0.36 + high * 0.5, smooth(0, 1.05, a));
  if (a < 1.5) return mix(0.36 + high * 0.5, 0.16, smooth(1.05, 1.5, a));
  return mix(0.16, nape + 0.1 * smooth(2.4, 1.9, a), smooth(1.5, 2.15, a));
};
/* the edge of a hat, as an elevation for each direction */
export const brim = ax => 0.33 + 0.25 * cos(ax);
/* where the hair would lift a hat, it lies flat instead */
const flat = (ax, ay, hat) => (hat ? 1 - smooth(-0.2, 0.02, ay - brim(ax)) : 1);
function cap(c, q, { vol = 0.03, high = 0, hat, groove = 0.005, nape = -0.62, parted = 0 }) {
  c.grid(
    q ? 32 : 10,
    q ? 9 : 4,
    (u, v, o) => {
      const ax = (u * 2 - 1) * PI,
        h0 = hairline(ax, high, nape),
        ay = mix(h0, PI / 2, v),
        k = flat(ax, ay, hat);
      let lift = v === 0 ? -0.012 : 0.008 + (vol - 0.008) * k * pow(smooth(-0.02, 0.24, v), 0.6);
      if (v === 0 && abs(ax) > 1.6) lift = -0.004;
      lift += groove * k * sin(ax * 17 + 2.4 * sin(ay * 2.3)) * (1 - v) * (v > 0 ? 1 : 0);
      /* hair that is gathered lies close to the neck; a parting runs down the back */
      if (nape > -0.6 && abs(ax) > 1.8) lift *= mix(0.55, 1, smooth(nape, nape + 0.7, ay));
      if (parted) lift -= parted * bump(PI - abs(ax), 0.07) * k;
      skull(ax, ay, lift, o);
      o.u = (ax * 0.26) / 0.13;
      o.v = (ay * 0.28) / 0.2;
      o.s = v === 0 ? 0.6 : mix(0.8, 1, smooth(0, 0.35, v));
    },
    { kind: K.hair, tone: T.hair, bone: J.head }
  );
}
/* one lock of hair along the head: [azimuth, elevation, lift] …, [across, thick] … */
const lock = (c, q, pts, radii, o = {}) =>
  c.tube(
    pts.map(p => pt(p[0], p[1], p[2])),
    radii,
    q ? 6 : 3,
    {
      kind: K.hair,
      tone: T.hair,
      bone: J.head,
      tile: 0.13,
      steps: q ? 5 : 2,
      cap: 1,
      up: [sin(pts[1][0]) * cos(pts[1][1]), sin(pts[1][1]), cos(pts[1][0]) * cos(pts[1][1])],
      ...o
    }
  );
/* a fringe; sweep leans it to one side */
function fringe(c, q, { n = 6, low = 0.3, sweep = 0, hat, wide = 1 }) {
  /* under a hat only the ends are seen: one row of loose points */
  const top = hat ? 0.62 : 1.02,
    end = hat ? Math.min(low, 0.37) : low;
  if (!q) n = Math.ceil(n / 2);
  for (let layer = 0; layer < (q && !hat ? 2 : 1); layer++)
    for (let i = 0; i < n - layer; i++) {
      const t = n < 2 ? 0 : ((i + layer * 0.5) / (n - 1)) * 2 - 1,
        a = t * 0.84 * wide,
        e = end + 0.08 * t * t + (hat ? 0.05 : 0.035) * sin(i * 2.7 + layer * 1.9) + layer * 0.045,
        w = ((0.058 * wide * 6) / n) * (q ? 1 : 1.25),
        h = layer * 0.009;
      if (hat)
        lock(
          c,
          q,
          [
            [a - sweep * 0.1, top, 0.004],
            [a, mix(top, e, 0.55), 0.013],
            [a + sweep * 0.16, e - 0.03, 0.007]
          ],
          [
            [w * 0.92, 0.008],
            [w * 0.86, 0.01],
            [w * 0.12, 0.003]
          ]
        );
      else
        lock(
          c,
          q,
          [
            [a * 0.7 - sweep * 0.45, top, 0.026 + h],
            [a * 0.88 - sweep * 0.14, mix(top, e, 0.5), 0.03 + h],
            [a * 0.98 + sweep * 0.14, mix(top, e, 0.84), 0.017 + h],
            [a + sweep * 0.36, e - 0.035, 0.009 + h * 0.6]
          ],
          [
            [w * 0.9, 0.012],
            [w, 0.013],
            [w * 0.7, 0.011],
            [w * 0.1, 0.003]
          ]
        );
    }
}
const sideLock = (c, q, s, low, w = 0.034, start = 0.55) =>
  lock(
    c,
    q,
    [
      [s * 1.05, start + 0.1, 0.004],
      [s * 1.17, mix(start, low, 0.45), 0.018],
      [s * 1.2, mix(start, low, 0.8), 0.014],
      [s * 1.17, low - 0.06, 0.006]
    ],
    [
      [w * 0.5, 0.008],
      [w, 0.014],
      [w * 0.8, 0.012],
      [w * 0.1, 0.003]
    ]
  );
/* hair that hangs free from the back of the head: to = how low it falls, from = how far to the front it reaches. It begins
   inside the cap of hair, swells out under it, thins to nothing at its front edges and ends in an uneven curve */
function curtain(c, q, { to, from = 1.2, out = 0.05, curl = 0, wave = 0, tail = true }) {
  const at = (u, v, o, inner) => {
    const ax = mix(from, TAU - from, u),
      a = ax > PI ? TAU - ax : ax,
      s = v,
      edge = smooth(0, 0.16, min(u, 1 - u)),
      back = smooth(1.3, 2.6, a),
      lift = mix(0.008, 0.034, smooth(0, 0.3, s)) * mix(0.5, 1, edge);
    skull(ax, mix(0.42, 0.1, smooth(0, 0.35, s)), lift, o);
    const y0 = CY + 0.1,
      end = mix(to + 0.045, to, back) + 0.012 * sin(ax * 9) + 0.007 * sin(ax * 23),
      spread = 1 + out * s * 2.2 - curl * smooth(0.55, 1, s) * 1.6 * mix(0.6, 1, edge) + curl * 0.35 * sin(s * PI),
      w = wave * sin(s * 11 + ax * 2.0) * s;
    if (s > 0.25) o.y = mix(o.y, end, (s - 0.25) / 0.75);
    else o.y = max(o.y, y0 - 0.1);
    o.x *= spread;
    o.z = CZ + (o.z - CZ) * mix(1, 0.92, s * back) * spread + w - 0.012 * back * s;
    o.x += w * 0.6 * (ax > PI ? -1 : 1);
    const g = 0.006 * sin(ax * 26 + sin(v * 5)) * edge;
    o.x += sin(ax) * g;
    o.z += cos(ax) * g;
    if (inner) {
      const k = 1 - 0.13 * edge;
      o.x *= k;
      o.z = CZ + (o.z - CZ) * k;
    }
    o.u = (ax * 0.28) / 0.13;
    o.v = (s * (1.6 - to)) / 0.2;
    o.s = inner ? 0.45 : mix(0.84, 1, smooth(0.1, 0.4, v)) * (1 - 0.12 * v);
  };
  const bone = tail
    ? (x, y) => {
        const w = smooth(CY - 0.1, CY - 0.42, y);
        return [J.head, 1 - w, J.tail, w];
      }
    : J.head;
  const o1 = { kind: K.hair, tone: T.hair, bone };
  c.grid(q ? 26 : 8, q ? 9 : 4, (u, v, o) => at(u, v, o, false), { ...o1, flip: true });
  if (q) {
    c.grid(13, 3, (u, v, o) => at(u, v, o, true), o1);
    c.grid(26, 1, (u, v, o) => at(u, 1, o, v === 1), { ...o1, flip: true, shade: 0.7 });
  }
}
const ribbon = (c, q, x, y, z, r, tone, bone, axis) =>
  c.tube(
    [0, 1, 2, 3, 4, 5].map(i => {
      const a = (i / 6) * TAU;
      return axis === 'y'
        ? [x + cos(a) * r, y, z + sin(a) * r]
        : [x + cos(a) * r, y + sin(a) * r * 0.5, z + sin(a) * r];
    }),
    [[0.012, 0.012]],
    q ? 5 : 3,
    { kind: K.felt, tone, bone, loop: true, steps: q ? 12 : 6 }
  );

export const HAIR = {
  crop(c, q, hat) {
    cap(c, q, { vol: 0.026, hat });
    fringe(c, q, { n: 5, low: 0.44, sweep: 0.55, hat, wide: 0.92 });
    for (const s of [-1, 1]) sideLock(c, q, s, 0.02, 0.026, 0.4);
    if (!hat)
      for (let i = 0; i < (q ? 6 : 3); i++) {
        const a = -0.9 + i * 0.36 * (q ? 1 : 2);
        lock(
          c,
          q,
          [
            [a - 1.5, 1.1, 0.028],
            [a - 0.4, 1.24, 0.05],
            [a + 0.45, 0.95, 0.026]
          ],
          [
            [0.03, 0.015],
            [0.046, 0.022],
            [0.016, 0.006]
          ]
        );
      }
  },
  part(c, q, hat) {
    cap(c, q, { vol: 0.028, hat });
    for (const s of [-1, 1]) sideLock(c, q, s, -0.02, 0.026, 0.4);
    if (hat) return fringe(c, q, { n: 5, low: 0.42, sweep: -0.5, hat });
    for (let i = 0; i < (q ? 7 : 4); i++) {
      const t = i / (q ? 6 : 3);
      lock(
        c,
        q,
        [
          [0.62 + t * 0.5, 1.02 + t * 0.12, 0.026],
          [mix(0.1, -0.9, t), mix(0.86, 1.05, t), 0.052],
          [mix(-0.75, -1.5, t), mix(0.4, 0.46, t), 0.022]
        ],
        [
          [0.022, 0.012],
          [0.048, 0.022],
          [0.018, 0.007]
        ]
      );
    }
    for (const t of [0, 1])
      lock(
        c,
        q,
        [
          [0.66, 0.98, 0.026],
          [0.86 + t * 0.2, 0.72, 0.034],
          [0.98 + t * 0.22, 0.42, 0.014]
        ],
        [
          [0.02, 0.012],
          [0.036, 0.016],
          [0.012, 0.006]
        ]
      );
  },
  curls(c, q, hat) {
    cap(c, q, { vol: 0.022, hat });
    const n = q ? 52 : 12;
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.42,
        ay = asin(y),
        ax = ((i * 2.39996) % TAU) - PI;
      if (ay < hairline(ax, 0) + 0.04 || (hat && ay > brim(ax) - 0.12)) continue;
      const r = 0.036 + ((i * 37) % 11) * 0.0014;
      skull(ax, ay, 0.022, P);
      c.ball(P.x, P.y, P.z, r, r * 0.92, r, q ? 6 : 3, { kind: K.hair, tone: T.hair, bone: J.head, tile: 0.09 });
    }
  },
  tuft(c, q, hat) {
    HAIR.crop(c, q, hat);
    if (!hat)
      for (const [a, h] of [
        [-0.5, 0.1],
        [0.5, 0.13],
        [1.6, 0.085]
      ])
        lock(
          c,
          q,
          [
            [a, 1.42, 0.015],
            [a + 0.5, 1.45, 0.06],
            [a + 1.4, 1.42, h]
          ],
          [
            [0.024, 0.018],
            [0.02, 0.015],
            [0.005, 0.004]
          ]
        );
  },
  buns(c, q, hat) {
    cap(c, q, { vol: 0.03, hat, parted: 0.008 });
    fringe(c, q, { n: 7, low: 0.4, hat, sweep: 0.1, wide: 1.02 });
    for (const s of [-1, 1]) {
      sideLock(c, q, s, -0.42, 0.03);
      const x = s * 0.205,
        y = CY - 0.085,
        z = CZ - 0.2;
      c.ball(
        x,
        y,
        z,
        0.082,
        0.078,
        0.078,
        q ? 12 : 5,
        { kind: K.hair, tone: T.hair, bone: J.head, tile: 0.1 },
        (o, nx, ny, nz) => {
          const w = 1 + 0.07 * sin(atan2(ny, nx) * 2 + nz * 7);
          o.x = x + (o.x - x) * w;
          o.y = y + (o.y - y) * w;
          o.z = z + (o.z - z) * w;
        }
      );
      ribbon(c, q, x * 0.9, y + 0.012, z + 0.05, 0.062, T.accent, J.head);
    }
  },
  pony(c, q, hat) {
    cap(c, q, { vol: 0.026, hat, high: -0.03, nape: -0.5 });
    fringe(c, q, { n: 5, low: 0.42, sweep: 0.42, hat });
    for (const s of [-1, 1]) sideLock(c, q, s, -0.36, 0.024);
    const y = hat ? CY - 0.05 : CY + 0.12,
      z = CZ - 0.25;
    ribbon(c, q, 0, y + 0.005, z - 0.005, 0.045, T.accent, J.head, 'y');
    c.tube(
      [
        [0, y, z + 0.02],
        [0, y + 0.015, z - 0.06],
        [0.01, y - 0.1, z - 0.105],
        [0.0, y - 0.25, z - 0.075],
        [-0.012, y - 0.36, z - 0.04]
      ],
      [
        [0.034, 0.03],
        [0.062, 0.05],
        [0.075, 0.055],
        [0.05, 0.038],
        [0.008, 0.008]
      ],
      q ? 12 : 5,
      {
        kind: K.hair,
        tone: T.hair,
        tile: 0.13,
        steps: q ? 16 : 5,
        up: [0, 0, 1],
        bone: (px, py) => {
          const w = smooth(y + 0.02, y - 0.16, py);
          return [J.head, 1 - w, J.tail, w];
        },
        warp(o, t, a) {
          const w = 1 + 0.09 * sin(a * 5 + t * 6);
          o.x *= w;
        }
      }
    );
  },
  long(c, q, hat) {
    cap(c, q, { vol: 0.03, hat });
    fringe(c, q, { n: 6, low: 0.4, sweep: 0.3, hat });
    curtain(c, q, { to: 1.09, from: 1.36, out: 0.02, wave: 0.012 });
    for (const s of [-1, 1])
      c.tube(
        [
          [s * 0.218, CY + 0.1, CZ + 0.115],
          [s * 0.255, CY - 0.06, CZ + 0.09],
          [s * 0.222, CY - 0.24, CZ + 0.125],
          [s * 0.165, CY - 0.4, CZ + 0.165]
        ],
        [
          [0.03, 0.02],
          [0.046, 0.026],
          [0.05, 0.026],
          [0.012, 0.008]
        ],
        q ? 8 : 4,
        {
          kind: K.hair,
          tone: T.hair,
          tile: 0.13,
          steps: q ? 12 : 4,
          up: [s, 0, 0.6],
          bone: (x, y) => {
            const w = smooth(CY - 0.12, CY - 0.36, y);
            return [J.head, 1 - w, J.chest, w * 0.75, J.tail, w * 0.25];
          }
        }
      );
  },
  bob(c, q, hat) {
    cap(c, q, { vol: 0.034, hat });
    fringe(c, q, { n: 7, low: 0.37, hat, wide: 1.05 });
    curtain(c, q, { to: CY - 0.225, from: 1.0, out: 0.055, curl: 0.11, tail: false });
    for (const s of [-1, 1]) sideLock(c, q, s, -0.5, 0.04, 0.5);
  },
  braids(c, q, hat) {
    cap(c, q, { vol: 0.027, hat, parted: 0.01 });
    fringe(c, q, { n: 6, low: 0.42, sweep: -0.2, hat });
    for (const s of [-1, 1]) {
      sideLock(c, q, s, -0.2, 0.026);
      const pts = [
        [s * 0.225, CY - 0.09, CZ - 0.09],
        [s * 0.262, CY - 0.2, CZ - 0.02],
        [s * 0.238, CY - 0.33, CZ + 0.095],
        [s * 0.212, CY - 0.47, CZ + 0.145]
      ];
      const bone = (x, y) => {
        const w = smooth(CY - 0.12, CY - 0.34, y);
        return [J.head, 1 - w, J.chest, w];
      };
      if (q) {
        /* two rows of strands, each tucked under the last one from the other side */
        const n = 19;
        for (let i = 0; i < n; i++) {
          const f = (i / (n - 1)) * 2.999,
            k = Math.floor(f),
            t = f - k,
            side = i % 2 ? 1 : -1,
            at = j => mix(pts[k][j], pts[k + 1][j], t),
            w = mix(0.036, 0.024, i / n) * (i < 3 ? 0.9 : 1);
          c.ball(
            at(0) + side * w * 0.42,
            at(1),
            at(2),
            w * 0.8,
            w * 1.02,
            w * 0.86,
            8,
            { kind: K.hair, tone: T.hair, tile: 0.06, bone },
            (o, nx, ny) => {
              o.x -= side * ny * w * 0.55;
              o.s = 0.72 + 0.28 * smooth(-0.6, 0.5, -ny) * (0.8 + 0.2 * nx * side);
            }
          );
        }
      } else c.tube(pts, [0.036, 0.042, 0.04, 0.027], 5, { kind: K.hair, tone: T.hair, tile: 0.08, steps: 4, bone });
      ribbon(c, q, pts[3][0], pts[3][1] - 0.018, pts[3][2], 0.019, T.accent, J.chest, 'y');
      c.tube(
        [
          [pts[3][0], pts[3][1] - 0.01, pts[3][2]],
          [pts[3][0], pts[3][1] - 0.05, pts[3][2]],
          [pts[3][0], pts[3][1] - 0.1, pts[3][2] - 0.004]
        ],
        [
          [0.014, 0.014],
          [0.026, 0.022],
          [0.003, 0.003]
        ],
        q ? 7 : 4,
        { kind: K.hair, tone: T.hair, tile: 0.08, steps: q ? 6 : 2, bone: J.chest }
      );
    }
  },
  /* a grandmother's knot */
  knot(c, q, hat) {
    cap(c, q, { vol: 0.03, hat, high: -0.02, groove: 0.007, nape: -0.5 });
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        lock(
          c,
          q,
          [
            [s * 0.06, 0.66 + i * 0.16, hat ? 0.006 : 0.02],
            [s * (0.62 + i * 0.12), 0.5 + i * 0.1, hat ? 0.02 : 0.04],
            [s * 1.35, 0.16 + i * 0.12, 0.024]
          ],
          [
            [0.024, 0.012],
            [0.05, 0.02],
            [0.024, 0.012]
          ]
        );
    const y = hat ? CY - 0.1 : CY + 0.215,
      z = hat ? CZ - 0.25 : CZ - 0.165;
    c.ball(
      0,
      y,
      z,
      0.085,
      0.07,
      0.08,
      q ? 12 : 5,
      { kind: K.hair, tone: T.hair, bone: J.head, tile: 0.1 },
      (o, nx, ny, nz) => {
        const w = 1 + 0.08 * sin(atan2(nz, nx) * 2 + ny * 8);
        o.x *= w;
        o.z = z + (o.z - z) * w;
      }
    );
  },
  bald(c, q) {
    const wreath = (u, v, o) => {
      const ax = mix(1.22, TAU - 1.22, u),
        a = ax > PI ? TAU - ax : ax,
        lo = hairline(a, 0, -0.5),
        hi = mix(0.4, 0.24, smooth(1.4, 2.8, a)) + 0.07 * sin(ax * 9) + 0.05 * sin(ax * 17),
        rim = sin(v * PI) * smooth(0, 0.08, min(u, 1 - u));
      skull(ax, mix(lo, hi, v), -0.006 + 0.052 * pow(max(0, rim), 0.6) + 0.007 * sin(ax * 21 + v * 5) * rim, o);
      o.u = (ax * 0.26) / 0.13;
      o.v = v * 0.5;
      o.s = 0.8 + 0.2 * rim;
    };
    c.grid(q ? 40 : 10, q ? 8 : 3, wreath, { kind: K.hair, tone: T.hair, bone: J.head });
    for (const s of [-1, 1])
      for (let i = 0; i < (q ? 4 : 2); i++)
        lock(
          c,
          q,
          [
            [s * (1.3 + i * 0.22), 0.02 + i * 0.05, 0.03],
            [s * (1.36 + i * 0.24), 0.2 + i * 0.03, 0.07],
            [s * (1.42 + i * 0.3), 0.38 - i * 0.02, 0.082 - i * 0.012]
          ],
          [
            [0.03, 0.02],
            [0.034, 0.022],
            [0.006, 0.005]
          ]
        );
    if (q)
      for (const a of [-0.6, -0.1, 0.45])
        lock(
          c,
          q,
          [
            [a - 0.7, 1.35, 0.002],
            [a, 1.25, 0.026],
            [a + 0.9, 0.98, 0.004]
          ],
          [
            [0.01, 0.006],
            [0.015, 0.008],
            [0.003, 0.002]
          ]
        );
  },
  /* Santa: a white wreath under the hat, nothing over the brow */
  frost(c, q, hat) {
    cap(c, q, { vol: 0.034, hat, groove: 0.009 });
    for (const s of [-1, 1]) {
      sideLock(c, q, s, -0.12, 0.046, 0.42);
      if (q) sideLock(c, q, s * 1.22, -0.2, 0.05, 0.4);
    }
  }
};

/* ---------- whiskers ---------- */
const chinHair = (c, q, { side, low, top, out, wave = 0.006 }) =>
  c.grid(
    q ? 22 : 7,
    q ? 9 : 3,
    (u, v, o) => {
      const t = u * 2 - 1,
        a = abs(t),
        ax = t * side,
        ay = mix(top, 0.02 * side, pow(a, 1.7)) - v * 0.16,
        e = smooth(0, 1, v);
      skull(ax, ay, v === 0 ? -0.004 : 0.022 + out * sin(min(1, v * 1.1) * PI * 0.62), o);
      const end = mix(low, CY - 0.09, pow(a, 1.7)) + 0.012 * sin(t * 17);
      o.y = mix(o.y, end, e);
      o.x *= 1 - 0.42 * e * (1 - a * 0.2);
      o.z = mix(o.z, max(o.z * 0.86, 0.13), e) + 0.01;
      const g = wave * sin(t * 24 + v * 6) * (v > 0 ? 1 : 0);
      o.z += g;
      o.u = t * 1.6;
      o.v = v * 1.4;
      o.s = mix(0.86, 1, smooth(0, 0.2, v)) * (1 - 0.2 * smooth(0.85, 1, v)) * (1 + g * 10);
    },
    {
      kind: K.hair,
      tone: T.beard,
      flip: true,
      bone: (x, y) => {
        const w = smooth(CY - 0.12, CY - 0.3, y);
        return [J.head, 1 - w * 0.7, J.beard, w * 0.7];
      }
    }
  );
const moustache = (c, q, { w, r, droop, curl = 0 }) => {
  for (const s of [-1, 1])
    c.tube(
      [
        onFace(s * 0.006, -0.093, 0.016, FACES.om),
        onFace(s * w * 0.4, -0.099, 0.024, FACES.om),
        onFace(s * w * 0.78, -0.104 - droop * 0.5, 0.02, FACES.om),
        onFace(s * w, -0.104 - droop + curl, 0.018, FACES.om)
      ],
      [
        [r * 0.7, r * 0.6],
        [r, r * 0.85],
        [r * 0.72, r * 0.6],
        [r * 0.12, r * 0.12]
      ],
      q ? 9 : 4,
      {
        kind: K.hair,
        tone: T.beard,
        bone: J.head,
        tile: 0.08,
        steps: q ? 10 : 3,
        warp: (o, t, a) => {
          o.y += 0.002 * sin(a * 5 + t * 3);
        }
      }
    );
};
export const WHISKERS = {
  santa(c, q) {
    chinHair(c, q, { side: 1.42, low: 1.07, top: -0.7, out: 0.05, wave: 0.008 });
    moustache(c, q, { w: 0.128, r: 0.032, droop: 0.012, curl: 0.004 });
  },
  walrus(c, q) {
    moustache(c, q, { w: 0.118, r: 0.028, droop: 0.05 });
  },
  goatee(c, q) {
    moustache(c, q, { w: 0.085, r: 0.013, droop: 0.026 });
    c.tube(
      [
        onFace(0, -0.176, 0.001, FACES.om),
        onFace(0, -0.206, 0.012, FACES.om),
        [0, CY - 0.262, CZ + 0.192],
        [0, CY - 0.325, CZ + 0.186]
      ],
      [
        [0.008, 0.004],
        [0.032, 0.014],
        [0.034, 0.022],
        [0.003, 0.003]
      ],
      q ? 9 : 4,
      {
        kind: K.hair,
        tone: T.beard,
        bone: J.beard,
        tile: 0.1,
        steps: q ? 7 : 2
      }
    );
  },
  dapper(c, q) {
    moustache(c, q, { w: 0.1, r: 0.015, droop: 0.002, curl: 0.022 });
  },
  full(c, q) {
    chinHair(c, q, { side: 1.3, low: CY - 0.32, top: -0.72, out: 0.02 });
    moustache(c, q, { w: 0.1, r: 0.02, droop: 0.024 });
  }
};

/* ---------- glasses ---------- */
export function addGlasses(c, half, q) {
  const z = REST[J.eyeR][2] + EYE.rz + 0.022,
    y = REST[J.eyeR][1] - (half ? 0.03 : 0.004),
    r = half ? 0.055 : 0.071,
    o = { kind: K.metal, tone: T.gold, bone: J.head };
  for (const s of [-1, 1]) {
    c.tube(
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * TAU;
        return [
          s * 0.103 + cos(a) * r,
          y + sin(a) * r * (half && sin(a) > 0 ? 0.35 : 0.96),
          z - abs(s * 0.103 + cos(a) * r) * 0.22 + 0.02
        ];
      }),
      [0.0052],
      q ? 4 : 3,
      { ...o, loop: true, steps: q ? 18 : 7 }
    );
    c.tube(
      [
        [s * (0.103 + r), y + 0.012, z - 0.02],
        [s * 0.245, y + 0.024, z - 0.12],
        [s * 0.262, y + 0.016, CZ - 0.02]
      ],
      [0.0045],
      q ? 5 : 3,
      { ...o, steps: q ? 6 : 2 }
    );
  }
  c.tube(
    [
      [-0.046, y + 0.012, z + 0.008],
      [0, y + (half ? 0.038 : 0.024), z + (half ? 0.036 : 0.024)],
      [0.046, y + 0.012, z + 0.008]
    ],
    [0.005],
    q ? 5 : 3,
    { ...o, steps: q ? 5 : 2 }
  );
}
