import * as THREE from 'three';
import { late } from '../../core/late.js';
const { PI, sin, cos, sqrt, abs, min, max, floor, ceil, round, atan2, hypot } = Math;

/* ---------- Maths, PRNG, noise, geometry builder, Kit and Parts ---------- */
export const phoneScreen = typeof matchMedia === 'function' ? matchMedia('(max-width:900px)') : { matches: false };
export const TAU = PI * 2;
export const DEG = PI / 180;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const vec3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Deterministic PRNG (mulberry32). r() → 0..1, r(a,b) → a..b, r.pick(arr), r.int(a,b) */
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = (a, b) => (a === undefined ? f() : b === undefined ? f() * a : a + f() * (b - a));
  r.pick = a => a[floor(f() * a.length)];
  r.int = (a, b) => floor(a + f() * (b - a + 1));
  return r;
}
export const hash2 = (x, y) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const hash3 = (x, y, z) => hash2(x + Math.imul(z | 0, 1013), y - Math.imul(z | 0, 3571));

/** Smooth 3-D value noise, 0..1 — used to displace snow, warp timber, vary geometry. */
export function noise3(x, y, z) {
  const xi = floor(x),
    yi = floor(y),
    zi = floor(z);
  let u = x - xi,
    v = y - yi,
    w = z - zi;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const L = (a, b, t) => a + (b - a) * t;
  return L(
    L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    L(
      L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u),
      L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u),
      v
    ),
    w
  );
}
export const fbm3 = (x, y, z, o = 3) => {
  let a = 0.5,
    s = 0,
    n = 0;
  for (let i = 0; i < o; i++) {
    s += a * noise3(x, y, z);
    n += a;
    a *= 0.5;
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
  }
  return s / n;
};

/** Transform helper: M(x,y,z, {ry,rx,rz,s}) → Matrix4 (rotation order Y·X·Z) */
export const placeAt = (x = 0, y = 0, z = 0, o = {}) => {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
  const s = o.s === undefined ? vec3(1, 1, 1) : typeof o.s === 'number' ? vec3(o.s, o.s, o.s) : vec3(...o.s);
  return m.compose(vec3(x, y, z), q, s);
};

/** Matrix from an explicit basis (columns) and origin */
export const basis = (X, Y, Z, O) => new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(O);

export class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.t = [];
    this.d = null;
  }
  tri(a, b, c, na, nb, nc, ta, tb, tc) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    if (ta) this.t.push(ta[0], ta[1], tb[0], tb[1], tc[0], tc[1]);
    else this.t.push(0, 0, 0, 0, 0, 0);
    return this;
  }
  /** flat triangle, winding fixed so the normal agrees with `out` (a direction) */
  flat(a, b, c, out, ta, tb, tc) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = hypot(nx, ny, nz);
    if (l < 1e-12) return this;
    nx /= l;
    ny /= l;
    nz /= l;
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) {
      const n = [-nx, -ny, -nz];
      return this.tri(a, c, b, n, n, n, ta, tc, tb);
    }
    const n = [nx, ny, nz];
    return this.tri(a, b, c, n, n, n, ta, tb, tc);
  }
  quadFlat(a, b, c, d, out, ta, tb, tc, td) {
    this.flat(a, b, c, out, ta, tb, tc);
    return this.flat(a, c, d, out, ta, tc, td);
  }
  /** quad with explicit normals, winding fixed from the normals */
  quad(a, b, c, d, na, nb, nc, nd, ta, tb, tc, td) {
    const ux = c[0] - a[0],
      uy = c[1] - a[1],
      uz = c[2] - a[2],
      vx = d[0] - b[0],
      vy = d[1] - b[1],
      vz = d[2] - b[2];
    const s =
      (uy * vz - uz * vy) * (na[0] + nc[0]) +
      (uz * vx - ux * vz) * (na[1] + nc[1]) +
      (ux * vy - uy * vx) * (na[2] + nc[2]);
    if (s >= 0) {
      this.tri(a, b, c, na, nb, nc, ta, tb, tc);
      this.tri(a, c, d, na, nc, nd, ta, tc, td);
    } else {
      this.tri(a, c, b, na, nc, nb, ta, tc, tb);
      this.tri(a, d, c, na, nd, nc, ta, td, tc);
    }
    return this;
  }
  get count() {
    return this.p.length / 3;
  }
}

/** Box with chamfered edges — the basic dressed stone / joinery member. Centred. */
export function chamferBox(w, h, d, c = 0.02) {
  c = min(c, w * 0.49, h * 0.49, d * 0.49);
  const g = new Geo(),
    x = w / 2,
    y = h / 2,
    z = d / 2,
    a = x - c,
    b = y - c,
    e = z - c;
  for (const s of [-1, 1]) {
    g.quadFlat([s * x, -b, -e], [s * x, b, -e], [s * x, b, e], [s * x, -b, e], [s, 0, 0]);
    g.quadFlat([-a, s * y, -e], [a, s * y, -e], [a, s * y, e], [-a, s * y, e], [0, s, 0]);
    g.quadFlat([-a, -b, s * z], [a, -b, s * z], [a, b, s * z], [-a, b, s * z], [0, 0, s]);
  }
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      g.quadFlat([s * x, t * b, -e], [s * x, t * b, e], [s * a, t * y, e], [s * a, t * y, -e], [s, t, 0]);
      g.quadFlat([s * x, -b, t * e], [s * x, b, t * e], [s * a, b, t * z], [s * a, -b, t * z], [s, 0, t]);
      g.quadFlat([-a, s * y, t * e], [a, s * y, t * e], [a, s * b, t * z], [-a, s * b, t * z], [0, s, t]);
      for (const q of [-1, 1]) g.flat([s * x, t * b, q * e], [s * a, t * y, q * e], [s * a, t * b, q * z], [s, t, q]);
    }
  return g;
}

/** n-gon frustum with flat faces; origin at the base. rb/rt are apothems (flat-to-centre). */
export function frustum(n, rb, rt, h, o = {}) {
  const g = new Geo(),
    k = 1 / cos(PI / n),
    off = o.rot === undefined ? PI / n : o.rot;
  const P = (r, y, i) => {
    const a = off + (i * TAU) / n;
    return [sin(a) * r * k, y, cos(a) * r * k];
  };
  for (let i = 0; i < n; i++) {
    const a = off + ((i + 0.5) * TAU) / n,
      out = [sin(a), rb > rt ? 0.2 : -0.01, cos(a)];
    const A = P(rb, 0, i),
      B = P(rb, 0, i + 1),
      C = P(rt, h, i + 1),
      D = P(rt, h, i);
    if (rt > 1e-4) g.quadFlat(A, B, C, D, out);
    else g.flat(A, B, C, out);
    if (o.top !== false && rt > 1e-4) g.flat([0, h, 0], D, C, [0, 1, 0]);
    if (o.bottom) g.flat([0, 0, 0], A, B, [0, -1, 0]);
  }
  return g;
}

/** Sweep a 2-D profile [(a,z)…] along a planar path [(x,y)…]. +a is the path's LEFT side.
   Drives every moulding, archivolt, timber, gable coping, window jamb and rib. */
export function sweep(profile, path, o = {}) {
  const g = new Geo(),
    n = path.length,
    closed = !!o.closed,
    crease = cos((o.crease || 32) * DEG);
  const seg = [];
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = path[i],
      b = path[(i + 1) % n],
      l = hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    seg.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]);
  }
  const N = s => [-s[1], s[0]];
  const ring = [],
    nIn = [],
    nOut = [];
  const cum = [0];
  for (let i = 0; i < m; i++) cum.push(cum[i] + seg[i][2]);
  for (let i = 0; i < n; i++) {
    const s0 = i > 0 ? seg[i - 1] : closed ? seg[m - 1] : null,
      s1 = i < m ? seg[i] : closed ? seg[0] : null;
    const A = s0 || s1,
      B = s1 || s0,
      nA = N(A),
      nB = N(B);
    let mx = nA[0] + nB[0],
      my = nA[1] + nB[1];
    const l = hypot(mx, my) || 1;
    mx /= l;
    my /= l;
    const k = min(1 / max(mx * nA[0] + my * nA[1], 0.2), o.miter || 3.5),
      w = o.scale ? o.scale(i / (n - 1), i) : 1;
    ring.push(
      profile.map(q => [
        path[i][0] + mx * k * q[0] * w,
        path[i][1] + my * k * q[0] * w,
        q[1] * (o.scaleZ ? w : 1) + (o.zf ? o.zf(i / (n - 1), i) : 0)
      ])
    );
    const sm = A[0] * B[0] + A[1] * B[1] > crease;
    nIn.push(sm ? [mx, my] : nA);
    nOut.push(sm ? [mx, my] : nB);
  }
  const pl = [0];
  for (let j = 1; j < profile.length; j++)
    pl.push(pl[j - 1] + hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  const us = o.u0 || 0,
    vs = o.v0 || 0;
  for (let i = 0; i < m; i++) {
    const i2 = (i + 1) % n;
    for (let j = 0; j < profile.length - 1; j++) {
      const da = profile[j + 1][0] - profile[j][0],
        dz = profile[j + 1][1] - profile[j][1],
        l = hypot(da, dz);
      if (l < 1e-9) continue;
      const pa = dz / l,
        pz = -da / l,
        A = nOut[i],
        B = nIn[i2];
      const na = [A[0] * pa, A[1] * pa, pz],
        nb = [B[0] * pa, B[1] * pa, pz];
      g.quad(
        ring[i][j],
        ring[i2][j],
        ring[i2][j + 1],
        ring[i][j + 1],
        na,
        nb,
        nb,
        na,
        [us + cum[i], vs + pl[j]],
        [us + cum[i + 1], vs + pl[j]],
        [us + cum[i + 1], vs + pl[j + 1]],
        [us + cum[i], vs + pl[j + 1]]
      );
    }
  }
  if (!closed && o.caps !== false)
    for (const e of [0, 1]) {
      // end caps (convex profiles)
      const R = ring[e ? n - 1 : 0],
        s = seg[e ? m - 1 : 0],
        out = e ? [s[0], s[1], 0] : [-s[0], -s[1], 0];
      for (let j = 1; j < R.length - 1; j++)
        g.flat(
          R[0],
          R[j],
          R[j + 1],
          out,
          [us + profile[0][0], vs + profile[0][1]],
          [us + profile[j][0], vs + profile[j][1]],
          [us + profile[j + 1][0], vs + profile[j + 1][1]]
        );
    }
  return g;
}

/** rectangular (chamfered) sweep section: width w centred on the path, from z0 to z1 */
export const rectProfile = (w, z0, z1, c = 0.012) => [
  [w / 2, z0],
  [w / 2, z1 - c],
  [w / 2 - c, z1],
  [-w / 2 + c, z1],
  [-w / 2, z1 - c],
  [-w / 2, z0]
];

/** Extrude a polygon with holes from z=0 to z=depth (ExtrudeGeometry, optional bevel).
   Two three.js quirks are handled here so dense tracery always cuts cleanly:
   · holes are only re-oriented for counter-clockwise outlines → normalise the winding;
   · the bundled earcut 3.0.1 skips vertex 0 when measuring its bounding box, which corrupts
   shapes of 80+ points if that vertex is an extreme corner → start from a non-extreme one. */
export function extrude(pts, holes, depth, bevel = 0) {
  const V = P => P.map(p => new THREE.Vector2(p[0], p[1])),
    ccw = P => (THREE.ShapeUtils.isClockWise(P) ? P.reverse() : P),
    cw = P => (THREE.ShapeUtils.isClockWise(P) ? P : P.reverse());
  let O = ccw(V(pts));
  if (holes && holes.length) {
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (const p of O) {
      x0 = min(x0, p.x);
      x1 = max(x1, p.x);
      y0 = min(y0, p.y);
      y1 = max(y1, p.y);
    }
    let i = O.findIndex(p => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1);
    if (i < 0) {
      const a = O[O.length - 1],
        b = O[0];
      O.push(new THREE.Vector2((a.x + b.x) / 2, (a.y + b.y) / 2));
      i = O.length - 1;
    }
    O = [...O.slice(i + 1), ...O.slice(0, i + 1)]; // ExtrudeGeometry reverses the list, so the safe vertex goes last
  }
  const s = new THREE.Shape(O);
  for (const h of holes || []) s.holes.push(new THREE.Path(cw(V(h))));
  return new THREE.ExtrudeGeometry(
    s,
    bevel
      ? {
          depth: depth - bevel * 2,
          bevelEnabled: true,
          bevelSize: bevel,
          bevelThickness: bevel,
          bevelOffset: -bevel,
          bevelSegments: 1,
          curveSegments: 1
        }
      : { depth, bevelEnabled: false, curveSegments: 1 }
  ).translate(0, 0, bevel);
}

/* outline generators (all return [[x,y],…]) */
/** Pointed (Gothic) arch, clockwise from bottom-left. k = radius / width (1 = equilateral). */
export function archPts(w, spring, k = 1, seg = 7, y0 = 0) {
  const R = k * w,
    cx = -w / 2 + R,
    apex = sqrt(max(R * R - (R - w / 2) ** 2, 1e-6)),
    a1 = atan2(apex, R - w / 2),
    pts = [];
  if (spring > y0 + 1e-6) pts.push([-w / 2, y0]);
  for (let i = 0; i <= seg; i++) {
    const a = (a1 * i) / seg;
    pts.push([cx - cos(a) * R, spring + sin(a) * R]);
  }
  for (let i = seg - 1; i >= 0; i--) {
    const a = (a1 * i) / seg;
    pts.push([-cx + cos(a) * R, spring + sin(a) * R]);
  }
  if (spring > y0 + 1e-6) pts.push([w / 2, y0]);
  return pts;
}
export const archRise = (w, k = 1) => sqrt(max((k * w) ** 2 - (k * w - w / 2) ** 2, 0));

/** Segmental / round arch opening, clockwise from bottom-left. rise = w/2 → semicircle, 0 → flat. */
export function segPts(w, spring, rise, seg = 10, y0 = 0) {
  if (rise < 1e-3)
    return [
      [-w / 2, y0],
      [-w / 2, spring],
      [w / 2, spring],
      [w / 2, y0]
    ];
  const R = ((w * w) / 4 + rise * rise) / (2 * rise),
    a0 = Math.asin(min(1, w / 2 / R)) * (rise > w / 2 ? -1 : 1),
    cy = spring + rise - R,
    pts = [[-w / 2, y0]];
  for (let i = 0; i <= seg; i++) {
    const a = -a0 + (2 * a0 * i) / seg;
    pts.push([sin(a) * R, cy + cos(a) * R]);
  }
  pts.push([w / 2, y0]);
  return pts;
}
export const circlePts = (cx, cy, r, n = 16, rot = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = rot + (i * TAU) / n;
    return [cx + sin(a) * r, cy + cos(a) * r];
  });

/** Foil (trefoil n=3, quatrefoil n=4, …) inscribed in radius r */
export function foilPts(cx, cy, r, n = 4, rot = 0, seg = 4, f = 0.5) {
  const d = r * f,
    rl = r - d,
    c = cos(PI / n),
    s = sin(PI / n),
    q = d * c + sqrt(max(rl * rl - d * d * s * s, 0)),
    phi = atan2(q * s, q * c - d),
    out = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i * TAU) / n;
    for (let j = 0; j < seg; j++) {
      const b = a - phi + (2 * phi * j) / seg;
      out.push([cx + sin(a) * d + sin(b) * rl, cy + cos(a) * d + cos(b) * rl]);
    }
  }
  return out;
}
export const rectPts = (x, y, w, h) => [
  [x - w / 2, y],
  [x - w / 2, y + h],
  [x + w / 2, y + h],
  [x + w / 2, y]
];
export const shift = (pts, dx, dy) => pts.map(p => [p[0] + dx, p[1] + dy]);

/** Sample a cubic Bézier chain: [[x,y], [c1,c2,p], …] with arrays of 2-D points */
export function bezierPts(start, segs, n = 10) {
  const out = [start];
  let a = start;
  for (const [b, c, d] of segs) {
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        u = 1 - t;
      out.push([0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]));
    }
    a = d;
  }
  return out;
}

/** Tube along 3-D points through a CatmullRomCurve3 */
export const tube = (pts, r, seg = 24, rad = 6, closed = false) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      pts.map(p => vec3(...p)),
      closed,
      'centripetal'
    ),
    seg,
    r,
    rad,
    closed
  );

/** Lathe from [[r,y],…] */
export const lathe = (pts, seg = 12) =>
  new THREE.LatheGeometry(
    pts.map(p => new THREE.Vector2(max(p[0], 1e-4), p[1])),
    seg
  );

/** Tapered 4–6-sided branch along a planar/3-D polyline, used for crockets & leaves */
export function taperedHorn(pts, radii, sides = 4) {
  const g = new Geo(),
    rings = pts.map((p, i) => {
      const a = pts[max(i - 1, 0)],
        b = pts[min(i + 1, pts.length - 1)],
        T = vec3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const U = vec3(0, 0, 1).cross(T).normalize(),
        W = T.clone().cross(U),
        r = radii[i];
      return Array.from({ length: sides }, (_, j) => {
        const q = ((j + 0.5) * TAU) / sides,
          u = cos(q) * r,
          w = sin(q) * r * 1.5,
          v = U.clone().multiplyScalar(u).addScaledVector(W, w);
        return { p: [p[0] + v.x, p[1] + v.y, p[2] + v.z], n: v.normalize().toArray() };
      });
    });
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = rings[i][j],
        b = rings[i][(j + 1) % sides],
        c = rings[i + 1][(j + 1) % sides],
        d = rings[i + 1][j];
      g.quad(a.p, b.p, c.p, d.p, a.n, b.n, c.n, d.n);
    }
  return g;
}

/* snow — undulating, rounded-edge sheets with a displacement attribute so the
   depth can be driven live from 0 (bare roof) to 1 (deep winter) */
/** distances from 0..L that cluster near both rounded edges */
export function edgeSpacing(L, r, step, openA, openB) {
  const e = [0, 0.04, 0.16, 0.36, 0.66, 1].map(t => t * min(r, L * 0.48)),
    a = openA ? [0] : e,
    b = openB ? [0] : e;
  const s = a[a.length - 1],
    t = L - b[b.length - 1],
    n = max(1, round((t - s) / step)),
    out = [...a];
  for (let i = 1; i < n; i++) out.push(s + ((t - s) * i) / n);
  for (let i = b.length - 1; i >= 0; i--) out.push(L - b[i]);
  return out.filter((v, i) => i === 0 || v - out[i - 1] > 1e-5);
}

/** turn a grid of {p:[x,y,z], d:[dx,dy,dz]} (surface = p + d) into a smooth snow Geo */
export function snowGrid(G) {
  const g = new Geo();
  g.d = [];
  const R = G.length,
    C = G[0].length;
  const P = G.map(r => r.map(q => [q.p[0] + q.d[0], q.p[1] + q.d[1], q.p[2] + q.d[2]]));
  const N = P.map((r, i) =>
    r.map((_, j) => {
      const a = P[max(i - 1, 0)][j],
        b = P[min(i + 1, R - 1)][j],
        c = P[i][max(j - 1, 0)],
        d = P[i][min(j + 1, C - 1)];
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = d[0] - c[0],
        vy = d[1] - c[1],
        vz = d[2] - c[2];
      let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const l = hypot(...n),
        D = G[i][j].h || [0, 1, 0];
      if (l < 1e-9) return D;
      n = n.map(q => q / l);
      if (n[0] * D[0] + n[1] * D[1] + n[2] * D[2] < 0) n = n.map(q => -q);
      return n;
    })
  );
  const put = (i, j, i2, j2, i3, j3) => {
    g.tri(P[i][j], P[i2][j2], P[i3][j3], N[i][j], N[i2][j2], N[i3][j3]);
    g.d.push(...G[i][j].d, ...G[i2][j2].d, ...G[i3][j3].d);
  };
  for (let i = 0; i < R - 1; i++)
    for (let j = 0; j < C - 1; j++) {
      const a = P[i][j],
        b = P[i + 1][j],
        c = P[i][j + 1],
        n = N[i][j];
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2];
      const ccw = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0;
      if (ccw) {
        put(i, j, i + 1, j, i + 1, j + 1);
        put(i, j, i + 1, j + 1, i, j + 1);
      } else {
        put(i, j, i + 1, j + 1, i + 1, j);
        put(i, j, i, j + 1, i + 1, j + 1);
      }
    }
  return g;
}
export const snowLip = (d, r) => (d >= r ? 1 : sqrt(max(0, 1 - (1 - d / r) ** 2)));

/** Snow over a gabled profile running along local Z. profile: [[x,y]…] eave → ridge → eave */
export function gableSnow(profile, z0, z1, o = {}) {
  const T = o.T || 0.24,
    r = o.r || 0.2,
    seed = o.seed || 1,
    step = o.step || 0.3,
    cum = [0];
  for (let i = 1; i < profile.length; i++)
    cum.push(cum[i - 1] + hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const S = cum[cum.length - 1],
    at = s => {
      let i = 1;
      while (i < profile.length - 1 && s > cum[i]) i++;
      const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]),
        a = profile[i - 1],
        b = profile[i],
        l = cum[i] - cum[i - 1];
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), -(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    };
  const soft = (s, w) => {
    let x = 0,
      y = 0,
      a = 0,
      b = 0;
    for (let k = -2; k <= 2; k++) {
      const q = at(s + (k * w) / 2);
      x += q[0];
      y += q[1];
      a += q[2];
      b += q[3];
    }
    const l = hypot(a, b);
    return [x / 5, y / 5, a / l, b / l];
  };
  const retreat = o.retreat === undefined ? 0.3 : o.retreat,
    over = o.over === undefined ? 0.05 : o.over,
    zr = o.zRetreat === undefined ? 0.16 : o.zRetreat;
  const sg = edgeSpacing(1, r / S, step / S),
    zg = edgeSpacing(1, r / (z1 - z0), step / (z1 - z0)),
    G = [];
  for (const v of sg) {
    const row = [];
    for (const w of zg) {
      const zz = lerp(z0, z1, w),
        s0 = -over + retreat * smooth(0.3, 0.68, fbm3(zz * 0.62 + seed, 3.1, seed, 2)),
        s1 = S + over - retreat * smooth(0.3, 0.68, fbm3(zz * 0.62 + seed, 9.7, seed, 2));
      const s = lerp(s0, s1, v),
        ins = o.inset ? o.inset(at(clamp(s, 0, S))[1]) : 0,
        a = z0 + ins + zr * fbm3(s * 1.1, seed, 1.7, 2) - 0.03,
        b = z1 - ins - zr * fbm3(s * 1.1, seed, 8.3, 2) + 0.03,
        z = lerp(a, b, w);
      const q = soft(s, min(0.5, S * 0.08)),
        d = min(s - s0, s1 - s, z - a, b - z),
        t =
          T *
          (0.5 +
            1.0 * smooth(0.28, 0.74, fbm3(q[0] * 0.5 + seed, q[1] * 0.5, z * 0.5, 3)) +
            0.16 * noise3(q[0] * 1.9, q[1] * 1.9 + seed, z * 1.9)) *
          snowLip(max(d, 0), r);
      const sag = (s < s0 + r ? 1 - (s - s0) / r : s > s1 - r ? 1 - (s1 - s) / r : 0) * 0.05;
      row.push({
        p: [q[0] - q[2] * 0.012, q[1] - q[3] * 0.012, z],
        d: [q[2] * t, q[3] * t - sag, 0],
        h: [q[2], q[3], 0]
      });
    }
    G.push(row);
  }
  return snowGrid(G);
}

/** Snow on a planar quad A(bottom-left) B(bottom-right) C(top-right) D(top-left); C may equal D.
   join.top / left / right / bottom: direction vector → that edge stays full-depth and meets its neighbour. */
export function quadSnow(A, B, C, D, o = {}) {
  const T = o.T || 0.22,
    j = o.join || {},
    step = o.step || 0.3,
    seed = o.seed || 1,
    a = vec3(...A),
    b = vec3(...B),
    c = vec3(...C),
    d = vec3(...D);
  const n = b
    .clone()
    .sub(a)
    .cross(d.clone().lerp(c, 0.5).sub(a.clone().lerp(b, 0.5)))
    .normalize();
  if (n.y < 0) n.negate();
  const Lu = max(a.distanceTo(b), d.distanceTo(c)),
    Lv = a.clone().lerp(b, 0.5).distanceTo(d.clone().lerp(c, 0.5)),
    r = min(o.r || 0.18, Lu * 0.45, Lv * 0.45);
  const us = edgeSpacing(1, r / Lu, step / Lu, j.left, j.right),
    vs = edgeSpacing(1, r / Lv, step / Lv, j.bottom, j.top),
    G = [],
    ret = o.retreat || 0;
  for (const v of vs) {
    const row = [],
      L = a.clone().lerp(d, v),
      Rr = b.clone().lerp(c, v),
      lu = L.distanceTo(Rr);
    for (const u of us) {
      const P = L.clone().lerp(Rr, u),
        dl = j.left ? 9 : u * lu,
        dr = j.right ? 9 : (1 - u) * lu,
        db = j.bottom ? 9 : v * Lv,
        dt = j.top ? 9 : (1 - v) * Lv;
      const k = snowLip(min(dl, dr), r) * snowLip(min(db, dt), r),
        t = T * (0.65 + 0.7 * fbm3(P.x * 0.6 + seed, P.y * 0.6, P.z * 0.6, 3)) * k,
        dir = n.clone();
      for (const [e, dist] of [
        ['left', u * lu],
        ['right', (1 - u) * lu],
        ['bottom', v * Lv],
        ['top', (1 - v) * Lv]
      ])
        if (j[e]) dir.lerp(vec3(...j[e]).normalize(), 1 - smooth(0, 0.45, dist));
      dir.normalize();
      if (ret && !j.bottom && v < 0.5)
        P.lerp(
          a.clone().lerp(d, 0.5).lerp(b.clone().lerp(c, 0.5), u),
          ret * (1 - v * 2) * smooth(0.3, 0.8, fbm3(P.x * 0.7 + seed, P.z * 0.7, seed, 2))
        );
      row.push({ p: P.addScaledVector(n, -0.012).toArray(), d: dir.multiplyScalar(t).toArray(), h: n.toArray() });
    }
    G.push(row);
  }
  return snowGrid(G);
}

/** Cushion of snow for a ledge, sill, coping or post. Centred, base at y=0, lies in XZ. */
let pillowCounter = 0;

export function pillow(w, d, T = 0.08, o = {}) {
  const sd = ++pillowCounter * 7.31,
    r = min(w, d) * (o.round || 0.46),
    us = edgeSpacing(w, r, o.step || 0.22),
    vs = edgeSpacing(d, r, o.step || 0.22);
  return snowGrid(
    vs.map(v =>
      us.map(u => {
        const ex = min(u, w - u),
          ez = min(v, d - v),
          x = u - w / 2,
          z = v - d / 2,
          wob = 1 - 0.1 * noise3(x * 3 + sd, z * 3, sd);
        let m = snowLip(ex, r) * snowLip(ez, r);
        return {
          p: [x * wob, -0.006, z * wob],
          d: [0, T * (0.6 + 0.8 * fbm3(x * 1.6 + sd, z * 1.6, sd, 2)) * m, 0],
          h: [0, 1, 0]
        };
      })
    )
  );
}

class VertexAccumulator {
  constructor(disp) {
    this.n = 0;
    this.cap = 3072;
    this.p = new Float32Array(this.cap * 3);
    this.nn = new Float32Array(this.cap * 3);
    this.t = new Float32Array(this.cap * 2);
    this.c = new Float32Array(this.cap * 3);
    this.d = disp ? new Float32Array(this.cap * 3) : null;
  }
  grow(k) {
    if (this.n + k <= this.cap) return;
    while (this.n + k > this.cap) this.cap = ceil(this.cap * 1.7);
    const G = (a, s) => {
      const b = new Float32Array(this.cap * s);
      b.set(a);
      return b;
    };
    this.p = G(this.p, 3);
    this.nn = G(this.nn, 3);
    this.t = G(this.t, 2);
    this.c = G(this.c, 3);
    if (this.d) this.d = G(this.d, 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry(),
      B = (a, s) => new THREE.BufferAttribute(a.slice(0, this.n * s), s);
    g.setAttribute('position', B(this.p, 3));
    g.setAttribute('normal', B(this.nn, 3));
    g.setAttribute('uv', B(this.t, 2));
    g.setAttribute('color', B(this.c, 3));
    if (this.d) g.setAttribute('aSnow', B(this.d, 3));
    measure(g);
    g.computeBoundingBox();
    return g;
  }
}
/** bounding sphere of a plain geometry, straight from its numbers: three.js reads every corner twice through an object */
export function measure(g) {
  const p = g.attributes.position.array;
  let x0 = Infinity,
    y0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i],
      y = p[i + 1],
      z = p[i + 2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const x = (x0 + x1) / 2,
    y = (y0 + y1) / 2,
    z = (z0 + z1) / 2;
  let far = 0;
  for (let i = 0; i < p.length; i += 3) {
    const d = (p[i] - x) ** 2 + (p[i + 1] - y) ** 2 + (p[i + 2] - z) ** 2;
    if (d > far) far = d;
  }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), sqrt(far));
  return g;
}
export const scratchColor = /* @__PURE__ */ new THREE.Color();
const colorCache = new Map();
export const toLinearRgb = c => {
  if (c === undefined) return [1, 1, 1];
  if (Array.isArray(c)) return c;
  let v = colorCache.get(c);
  if (!v) {
    scratchColor.set(c);
    v = [scratchColor.r, scratchColor.g, scratchColor.b];
    colorCache.set(c, v);
  }
  return v;
};

export class Kit {
  constructor() {
    this.acc = new Map();
    this.parts = new Map();
    this.m = new THREE.Matrix4();
    this.stack = [];
  }
  /** run fn inside a local coordinate frame */
  at(m, fn) {
    this.stack.push(this.m);
    this.m = this.m.clone().multiply(m);
    fn(this);
    this.m = this.stack.pop();
    return this;
  }
  /** merge geometry into the mesh of material `key`. o: {m, color, uv:'keep', du, dv, grain: 0|1|2} */
  add(key, geo, o = {}) {
    const def = late.materialLibrary[key];
    if (!def) throw new Error('Unknown material ' + key);
    let acc = this.acc.get(key);
    if (!acc) this.acc.set(key, (acc = new VertexAccumulator(def.disp)));
    let P,
      N,
      T,
      D = null;
    if (geo instanceof Geo) {
      P = geo.p;
      N = geo.n;
      T = geo.t;
      D = geo.d;
    } else {
      const g = geo.index ? geo.toNonIndexed() : geo;
      P = g.attributes.position.array;
      N = g.attributes.normal.array;
      T = g.attributes.uv ? g.attributes.uv.array : null;
    }
    const m = o.m ? this.m.clone().multiply(o.m) : this.m,
      e = m.elements,
      nm = new THREE.Matrix3().getNormalMatrix(m).elements,
      flip = m.determinant() < 0;
    const cnt = P.length / 3,
      col = toLinearRgb(o.color),
      keep = (o.uv || def.uv) === 'keep',
      s = o.scale || def.scale || 1,
      su = keep ? s * (o.su || 1) : s,
      du = o.du || 0,
      dv = o.dv || 0;
    acc.grow(cnt);
    let gr = -1;
    if (o.grain !== undefined) {
      const g = o.grain * 4,
        q = [abs(e[g]), abs(e[g + 1]), abs(e[g + 2])];
      gr = q.indexOf(max(...q));
    } // wood grain follows this local axis
    const ap = acc.p,
      an = acc.nn,
      at = acc.t,
      ac = acc.c,
      ad = acc.d;
    for (let f = 0; f < cnt; f += 3) {
      const base = acc.n;
      for (let k = 0; k < 3; k++) {
        const i = f + (flip ? (3 - k) % 3 : k),
          q = base + k,
          x = P[i * 3],
          y = P[i * 3 + 1],
          z = P[i * 3 + 2],
          a = N[i * 3],
          b = N[i * 3 + 1],
          c = N[i * 3 + 2];
        ap[q * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
        ap[q * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        ap[q * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        let nx = nm[0] * a + nm[3] * b + nm[6] * c,
          ny = nm[1] * a + nm[4] * b + nm[7] * c,
          nz = nm[2] * a + nm[5] * b + nm[8] * c;
        const l = sqrt(nx * nx + ny * ny + nz * nz) || 1;
        an[q * 3] = nx / l;
        an[q * 3 + 1] = ny / l;
        an[q * 3 + 2] = nz / l;
        ac[q * 3] = col[0];
        ac[q * 3 + 1] = col[1];
        ac[q * 3 + 2] = col[2];
        if (keep && T) {
          at[q * 2] = T[i * 2] * su + du;
          at[q * 2 + 1] = T[i * 2 + 1] * s + dv;
        }
        if (ad) {
          if (D) {
            const X = D[i * 3],
              Y = D[i * 3 + 1],
              Z = D[i * 3 + 2];
            ad[q * 3] = e[0] * X + e[4] * Y + e[8] * Z;
            ad[q * 3 + 1] = e[1] * X + e[5] * Y + e[9] * Z;
            ad[q * 3 + 2] = e[2] * X + e[6] * Y + e[10] * Z;
          } else ad[q * 3] = ad[q * 3 + 1] = ad[q * 3 + 2] = 0;
        }
      }
      for (let k = 0; k < 3; k++) {
        const q = (base + k) * 3;
        if (an[q] * an[q] + an[q + 1] * an[q + 1] + an[q + 2] * an[q + 2] < 0.25) {
          // degenerate source normal → use the face normal
          const A = base * 3,
            ux = ap[A + 3] - ap[A],
            uy = ap[A + 4] - ap[A + 1],
            uz = ap[A + 5] - ap[A + 2],
            vx = ap[A + 6] - ap[A],
            vy = ap[A + 7] - ap[A + 1],
            vz = ap[A + 8] - ap[A + 2],
            X = uy * vz - uz * vy,
            Y = uz * vx - ux * vz,
            Z = ux * vy - uy * vx,
            l = sqrt(X * X + Y * Y + Z * Z);
          an[q] = l > 1e-12 ? X / l : 0;
          an[q + 1] = l > 1e-12 ? Y / l : 1;
          an[q + 2] = l > 1e-12 ? Z / l : 0;
        }
      }
      if (!(keep && T)) {
        // box projection in metres: textures keep true scale & line up round corners
        const A = base * 3,
          ax = ap[A + 3] - ap[A],
          ay = ap[A + 4] - ap[A + 1],
          az = ap[A + 5] - ap[A + 2],
          bx = ap[A + 6] - ap[A],
          by = ap[A + 7] - ap[A + 1],
          bz = ap[A + 8] - ap[A + 2];
        const X = abs(ay * bz - az * by),
          Y = abs(az * bx - ax * bz),
          Z = abs(ax * by - ay * bx);
        const ax3 = Y >= X && Y >= Z ? [0, 2] : X >= Z ? [2, 1] : [0, 1],
          sw = gr === ax3[1];
        for (let k = 0; k < 3; k++) {
          const q = base + k;
          let u = ap[q * 3 + ax3[sw ? 1 : 0]],
            v = ap[q * 3 + ax3[sw ? 0 : 1]];
          at[q * 2] = u * s + du;
          at[q * 2 + 1] = v * s + dv;
        }
      }
      acc.n += 3;
    }
    return this;
  }
  /** place an instance of a reusable Part */
  put(part, m, color) {
    let a = this.parts.get(part);
    if (!a) this.parts.set(part, (a = []));
    a.push({ m: m ? this.m.clone().multiply(m) : this.m.clone(), c: color });
    return this;
  }
  /** freeze to a Part (for re-use through instancing) */
  toPart() {
    const geos = new Map();
    for (const [k, a] of this.acc) geos.set(k, a.geometry());
    if (this.baked) geos.set(this.baked.key, late.bakeCards(this.baked.F, this.baked.G));
    return { geos, kids: this.parts };
  }
  /** every part instance with nested children resolved: Map(part → [[matrix, colour]…]) */
  flatten() {
    const flat = new Map(),
      walk = (part, m, c) => {
        let a = flat.get(part);
        if (!a) flat.set(part, (a = []));
        a.push([m, c]);
        for (const [p, list] of part.kids)
          for (const i of list) walk(p, m.clone().multiply(i.m), i.c === undefined ? c : i.c);
      };
    for (const [p, list] of this.parts) for (const i of list) walk(p, i.m, i.c);
    return flat;
  }
  /** freeze to a THREE.Group */
  toGroup(name) {
    const G = new THREE.Group();
    G.name = name || '';
    for (const [k, a] of this.acc) if (a.n) G.add(kitMesh(k, a.geometry(), this.indoor));
    for (const [p, list] of this.flatten())
      for (const [k, geo] of p.geos) G.add(kitInstances(k, geo, list, p, this.indoor));
    return G;
  }
}
const kitFlags = (o, k, d, p, indoor) => {
  if (d.depth) o.customDepthMaterial = d.depth;
  o.castShadow = d.cast !== false && !indoor && !(p && p.cast === false);
  o.receiveShadow = d.receive !== false;
  if (d.order) o.renderOrder = d.order;
  if (d.noAO) o.userData.noAO = true;
  return o;
};

/** merged mesh / instanced mesh in material `k`. indoor = warm-lit, snow-free variant of the same material */
function kitMesh(k, geo, indoor) {
  const d = late.materialLibrary[k],
    me = new THREE.Mesh(geo, indoor ? late.indoorMat(k) : d.mat);
  me.name = k;
  return kitFlags(me, k, d, null, indoor);
}

function kitInstances(k, geo, list, p, indoor) {
  const d = late.materialLibrary[k],
    im = new THREE.InstancedMesh(geo, indoor ? late.indoorMat(k) : d.mat, list.length);
  im.name = k + '·inst';
  let tint = false;
  list.forEach(([m, c], i) => {
    im.setMatrixAt(i, m);
    if (p.tint && !p.tint.includes(k)) c = undefined;
    if (c !== undefined) {
      tint = true;
      const q = toLinearRgb(c);
      im.setColorAt(i, scratchColor.setRGB(q[0], q[1], q[2], THREE.LinearSRGBColorSpace));
    } else if (im.instanceColor) im.setColorAt(i, scratchColor.setRGB(1, 1, 1));
  });
  if (tint) im.instanceColor.needsUpdate = true;
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  return kitFlags(im, k, d, p, indoor);
}

/* storey banding
   Cuts a finished building into one THREE.Group per storey at the given heights.
   Merged geometry is clipped exactly; instanced parts are assigned whole when they
   are small and clipped once per distinct height when they span storeys. */
function clipY(src, cuts) {
  // src: {p,n,t,c,d|null,count} → array of VertexAccumulator, one per band
  const N = cuts.length + 1,
    out = Array.from({ length: N }, () => new VertexAccumulator(!!src.d)),
    band = y => {
      let i = 0;
      while (i < N - 1 && y >= cuts[i]) i++;
      return i;
    },
    W = src.d ? 14 : 11;
  const read = i => {
    const v = [
      src.p[i * 3],
      src.p[i * 3 + 1],
      src.p[i * 3 + 2],
      src.n[i * 3],
      src.n[i * 3 + 1],
      src.n[i * 3 + 2],
      src.t[i * 2],
      src.t[i * 2 + 1],
      src.c[i * 3],
      src.c[i * 3 + 1],
      src.c[i * 3 + 2]
    ];
    if (src.d) v.push(src.d[i * 3], src.d[i * 3 + 1], src.d[i * 3 + 2]);
    return v;
  };
  const put = (A, v) => {
    const n = A.n++;
    A.p.set([v[0], v[1], v[2]], n * 3);
    A.nn.set([v[3], v[4], v[5]], n * 3);
    A.t[n * 2] = v[6];
    A.t[n * 2 + 1] = v[7];
    A.c.set([v[8], v[9], v[10]], n * 3);
    if (A.d) A.d.set([v[11], v[12], v[13]], n * 3);
  };
  const emit = (b, poly) => {
    if (poly.length < 3) return;
    const A = out[b];
    A.grow((poly.length - 2) * 3);
    for (let i = 1; i < poly.length - 1; i++) {
      put(A, poly[0]);
      put(A, poly[i]);
      put(A, poly[i + 1]);
    }
  };
  const cut = (poly, y) => {
    const lo = [],
      hi = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        da = a[1] - y,
        db = b[1] - y;
      (da < 0 ? lo : hi).push(a);
      if (da < 0 !== db < 0) {
        const t = da / (da - db),
          v = new Array(W);
        for (let k = 0; k < W; k++) v[k] = a[k] + (b[k] - a[k]) * t;
        lo.push(v);
        hi.push(v);
      }
    }
    return [lo, hi];
  };
  for (let i = 0; i < src.count; i += 3) {
    const y0 = src.p[i * 3 + 1],
      y1 = src.p[i * 3 + 4],
      y2 = src.p[i * 3 + 7],
      b0 = band(min(y0, y1, y2) + 1e-4),
      b1 = band(max(y0, y1, y2) - 1e-4);
    let poly = [read(i), read(i + 1), read(i + 2)];
    if (b0 >= b1) emit(b0, poly);
    else {
      for (let b = b0; b < b1; b++) {
        const [lo, hi] = cut(poly, cuts[b]);
        emit(b, lo);
        poly = hi;
      }
      emit(b1, poly);
    }
  }
  return out;
}

/** solid-looking section faces: walls are hollow shells, so once the storey above is hidden their inside is drawn as a flat dark cut */
const SOLID = new Set([
  'ashlar',
  'carved',
  'carvedDry',
  'trim',
  'brick',
  'brickDark',
  'clayBrick',
  'rubble',
  'plaster',
  'inner',
  'lining',
  'marble'
]);
let cutFaceMaterial = null;
const getCutFaceMaterial = () =>
  cutFaceMaterial ||
  (cutFaceMaterial = new THREE.MeshBasicMaterial({ color: 0x2a2421, side: THREE.BackSide, fog: false }));

export function bandKit(kit, cuts, name, small = 1.7) {
  const G = cuts
      .map((_, i) => i)
      .concat(cuts.length)
      .map(i => {
        const g = new THREE.Group();
        g.name = name + i;
        const f = new THREE.Group();
        f.name = 'sectionFill';
        f.visible = false;
        g.add(f);
        g.userData.fill = f;
        return g;
      }),
    add = (b, me) => {
      G[b].add(me);
      if (SOLID.has(me.name.replace('·inst', ''))) {
        let q;
        if (me.isInstancedMesh) {
          q = new THREE.InstancedMesh(me.geometry, getCutFaceMaterial(), me.count);
          q.instanceMatrix = me.instanceMatrix;
          q.computeBoundingSphere();
        } else q = new THREE.Mesh(me.geometry, getCutFaceMaterial());
        q.userData.noAO = true;
        G[b].userData.fill.add(q);
      }
    };
  for (const [k, a] of kit.acc)
    if (a.n)
      clipY({ p: a.p, n: a.nn, t: a.t, c: a.c, d: a.d, count: a.n }, cuts).forEach((A, b) => {
        if (A.n) add(b, kitMesh(k, A.geometry(), kit.indoor));
      });
  const band = y => {
    let i = 0;
    while (i < cuts.length && y >= cuts[i]) i++;
    return i;
  };
  for (const [p, list] of kit.flatten())
    for (const [k, geo] of p.geos) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox,
        whole = new Map(),
        split = new Map(),
        c = vec3();
      for (const it of list) {
        const e = it[0].elements,
          y0 = e[5] * bb.min.y + e[13],
          y1 = e[5] * bb.max.y + e[13],
          up = abs(e[1]) + abs(e[9]) < 1e-3 && e[5] > 0;
        const push = (M, key, v) => {
          let a = M.get(key);
          if (!a) M.set(key, (a = []));
          a.push(v);
        };
        if (!up || y1 - y0 < small || band(y0 + 0.05) === band(y1 - 0.05)) {
          bb.getCenter(c).applyMatrix4(it[0]);
          push(whole, band(c.y), it);
        } else push(split, e[5].toFixed(3) + '|' + e[13].toFixed(2), it);
      }
      for (const [b, l] of whole) add(b, kitInstances(k, geo, l, p, kit.indoor));
      for (const l of split.values()) {
        const e = l[0][0].elements,
          A = geo.attributes;
        if (!p.clips) p.clips = new Map();
        const key = k + e[5].toFixed(3) + '|' + e[13].toFixed(2) + cuts.join();
        let parts = p.clips.get(key);
        if (!parts)
          p.clips.set(
            key,
            (parts = clipY(
              {
                p: A.position.array,
                n: A.normal.array,
                t: A.uv.array,
                c: A.color.array,
                d: A.aSnow ? A.aSnow.array : null,
                count: A.position.count
              },
              cuts.map(y => (y - e[13]) / e[5])
            ).map(a => (a.n ? a.geometry() : null)))
          );
        parts.forEach((g, b) => {
          if (g) add(b, kitInstances(k, g, l, p, kit.indoor));
        });
      }
    }
  return G;
}

/** memoised part factory: part('key', k => {…}) */
export const PARTS = new Map();

/** opts.tint limits instance colours to the listed materials (so a red bauble keeps its gold cap) */
export const part = (key, fn, opts) => {
  let p = PARTS.get(key);
  if (!p) {
    const k = new Kit();
    fn(k);
    PARTS.set(key, (p = Object.assign(k.toPart(), opts)));
  }
  return p;
};
