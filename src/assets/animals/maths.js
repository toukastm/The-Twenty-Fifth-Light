import * as THREE from 'three';
const { PI, sin, sqrt, min, max, floor, exp } = Math;

/* ======================================================================== *
 * 1. THREE access, maths, noise
 * ======================================================================== */

export const CM = 0.01; // every breed sheet below is written in centimetres
export const TAU = Math.PI * 2;

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
/** smooth step that also accepts descending edges: S(1, 0, x) falls from 1 to 0 */
export const S = (a, b, x) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const bell = (x, centre, width) => {
  const d = (x - centre) / width;
  return exp(-d * d);
};
export const wrapPi = a => a - TAU * floor((a + PI) / TAU);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const hash1 = n => {
  const s = sin(n * 127.1 + 11.7) * 43758.5453;
  return s - floor(s);
};

const PERM = new Uint8Array(512);
const RAND = new Float32Array(256);
(function () {
  const r = rng(20251224);
  const p = [];
  for (let i = 0; i < 256; i++) {
    p.push(i);
    RAND[i] = r() * 2 - 1;
  }
  for (let i = 255; i > 0; i--) {
    const j = floor(r() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
})();

/** value noise, -1..1 */
export function noise(x, y, z) {
  const X = floor(x),
    Y = floor(y),
    Z = floor(z);
  let fx = x - X,
    fy = y - Y,
    fz = z - Z;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const xi = X & 255,
    yi = Y & 255,
    zi = Z & 255;
  const A = PERM[xi] + yi,
    B = PERM[xi + 1] + yi;
  const AA = PERM[A & 255] + zi,
    AB = PERM[(A + 1) & 255] + zi;
  const BA = PERM[B & 255] + zi,
    BB = PERM[(B + 1) & 255] + zi;
  const a0 = RAND[PERM[AA & 255]],
    a1 = RAND[PERM[BA & 255]],
    a2 = RAND[PERM[AB & 255]],
    a3 = RAND[PERM[BB & 255]];
  const b0 = RAND[PERM[(AA + 1) & 255]],
    b1 = RAND[PERM[(BA + 1) & 255]],
    b2 = RAND[PERM[(AB + 1) & 255]],
    b3 = RAND[PERM[(BB + 1) & 255]];
  const c0 = a0 + (a1 - a0) * fx,
    c1 = a2 + (a3 - a2) * fx,
    d0 = b0 + (b1 - b0) * fx,
    d1 = b2 + (b3 - b2) * fx;
  const e0 = c0 + (c1 - c0) * fy,
    e1 = d0 + (d1 - d0) * fy;
  return e0 + (e1 - e0) * fz;
}

/** distance to the nearest jittered cell centre (curly coats) */
export function cellular(x, y, z) {
  const X = floor(x),
    Y = floor(y),
    Z = floor(z);
  let best = 9;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) {
        const h = PERM[(PERM[(PERM[(X + i) & 255] + Y + j) & 255] + Z + k) & 255];
        const dx = X + i + 0.5 + RAND[h] * 0.42 - x;
        const dy = Y + j + 0.5 + RAND[(h + 71) & 255] * 0.42 - y;
        const dz = Z + k + 0.5 + RAND[(h + 153) & 255] * 0.42 - z;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < best) best = d;
      }
  return sqrt(best);
}

export const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vadd = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vlen = a => sqrt(vdot(a, a));
export const vnorm = a => {
  const l = vlen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const vmix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Catmull-Rom through an array of equal-length points, t in 0..1 */
export function spline(pts, t) {
  const n = pts.length - 1;
  const f = clamp(t, 0, 1) * n;
  const i = min(floor(f), n - 1);
  const u = f - i;
  const p0 = pts[max(i - 1, 0)],
    p1 = pts[i],
    p2 = pts[i + 1],
    p3 = pts[min(i + 2, n)];
  const out = [];
  for (let k = 0; k < p1.length; k++) {
    const a = p0[k],
      b = p1[k],
      c = p2[k],
      d = p3[k];
    out.push(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u));
  }
  return out;
}
