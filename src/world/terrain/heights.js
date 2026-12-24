/* The shape of the valley, in plain arithmetic: the snowfield round the town, the wooded foothills and the alps behind
   them are one function of (x, z), so the ground, the trees and the mountains can never disagree about where they are.

   The alps are gradient noise that has been weathered. After each octave the slope so far is read, and the next, finer
   octave is laid down as gullies running straight down it, which is what water and ice do: ridges stay sharp, flanks
   break into branching couloirs, and a face looks the same whether you see one peak or the range. */
const { abs, atan2, cos, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/* the part people can walk in; beyond it the ground may do as it likes */
export const WALK = { x0: -128, x1: 128, z0: -160, z1: 128 };
export const GROUND_Y = -0.012;
/** where the snowfield hands over to the mountains, and where they end */
export const RANGE = { inner: 330, outer: 1230 };

/** metres outside the walkable rectangle, 0 inside it */
export const outside = (x, z) => hypot(max(WALK.x0 - x, x - WALK.x1, 0), max(WALK.z0 - z, z - WALK.z1, 0));

/* ---------- gradient noise with its derivative: out = [value, d/dx, d/dy] ---------- */
const GRAD = new Float32Array(512);
const PERM = new Uint8Array(512);
{
  let s = 20251224;
  const r = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  for (let i = 0; i < 256; i++) {
    const a = r() * PI * 2;
    GRAD[i * 2] = cos(a);
    GRAD[i * 2 + 1] = sin(a);
  }
}
const N = new Float64Array(3);
function noise(x, y) {
  const i = floor(x),
    j = floor(y),
    u = x - i,
    v = y - j,
    a = PERM[(i & 255) + PERM[j & 255]] * 2,
    b = PERM[((i + 1) & 255) + PERM[j & 255]] * 2,
    c = PERM[(i & 255) + PERM[(j + 1) & 255]] * 2,
    d = PERM[((i + 1) & 255) + PERM[(j + 1) & 255]] * 2,
    va = GRAD[a] * u + GRAD[a + 1] * v,
    vb = GRAD[b] * (u - 1) + GRAD[b + 1] * v,
    vc = GRAD[c] * u + GRAD[c + 1] * (v - 1),
    vd = GRAD[d] * (u - 1) + GRAD[d + 1] * (v - 1),
    su = u * u * u * (u * (u * 6 - 15) + 10),
    sv = v * v * v * (v * (v * 6 - 15) + 10),
    du = 30 * u * u * (u * (u - 2) + 1),
    dv = 30 * v * v * (v * (v - 2) + 1),
    k = va - vb - vc + vd;
  N[0] = va + su * (vb - va) + sv * (vc - va) + su * sv * k;
  N[1] =
    GRAD[a] +
    su * (GRAD[b] - GRAD[a]) +
    sv * (GRAD[c] - GRAD[a]) +
    su * sv * (GRAD[a] - GRAD[b] - GRAD[c] + GRAD[d]) +
    du * (sv * k + vb - va);
  N[2] =
    GRAD[a + 1] +
    su * (GRAD[b + 1] - GRAD[a + 1]) +
    sv * (GRAD[c + 1] - GRAD[a + 1]) +
    su * sv * (GRAD[a + 1] - GRAD[b + 1] - GRAD[c + 1] + GRAD[d + 1]) +
    dv * (su * k + vc - va);
  return N[0];
}
/** soft rolling noise, about -1 … 1 */
export function rolling(x, z, oct = 3) {
  let a = 1,
    s = 0,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, z);
    n += a;
    a *= 0.5;
    x = x * 2.03 + 17.1;
    z = z * 2.03 - 9.7;
  }
  return (s / n) * 1.6;
}

/* one octave of gullies: a patchwork of cosine furrows, every patch turned to run along (dx, dy) */
const E = new Float64Array(3);
function gullies(x, y, dx, dy) {
  const i0 = floor(x),
    j0 = floor(y),
    fx = x - i0,
    fy = y - j0;
  let h = 0,
    hx = 0,
    hy = 0,
    wt = 0;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const k = PERM[((i0 - i) & 255) + PERM[(j0 - j) & 255]] * 2,
        px = fx + i - 0.5 - GRAD[k] * 0.38,
        py = fy + j - 0.5 - GRAD[k + 1] * 0.38,
        w = exp(-2.4 * (px * px + py * py)),
        m = (px * dx + py * dy) * PI * 2,
        s = -sin(m) * w;
      h += cos(m) * w;
      hx += s * dx;
      hy += s * dy;
      wt += w;
    }
  E[0] = h / wt;
  E[1] = hx / wt;
  E[2] = hy / wt;
}

/* the great shapes, placed by eye so that they frame the town:
   az = bearing from the tree in degrees (0 north, 90 east), R = distance, h = height, w = half width, k = sharpness */
const PEAKS = [
  { az: 22, R: 830, h: 350, w: 265, k: 1.0 }, // the great one, right of the spires, turned to the moon
  { az: 43, R: 700, h: 140, w: 200, k: 1.15 },
  { az: -24, R: 880, h: 250, w: 255, k: 1.08 },
  { az: -47, R: 700, h: 205, w: 235, k: 1.1 },
  { az: -72, R: 780, h: 225, w: 250, k: 1.15 },
  { az: -98, R: 690, h: 188, w: 220, k: 1.1 },
  { az: -128, R: 760, h: 200, w: 240, k: 1.15 },
  { az: 68, R: 830, h: 222, w: 260, k: 1.12 },
  { az: 96, R: 700, h: 180, w: 215, k: 1.1 },
  { az: 124, R: 790, h: 205, w: 250, k: 1.12 },
  { az: 152, R: 760, h: 150, w: 230, k: 1.15 },
  { az: 180, R: 900, h: 165, w: 260, k: 1.2 },
  { az: -155, R: 800, h: 168, w: 240, k: 1.15 },
  /* the range behind the range */
  { az: 6, R: 1120, h: 235, w: 260, k: 1.2 },
  { az: -10, R: 1090, h: 215, w: 240, k: 1.2 },
  { az: 36, R: 1130, h: 300, w: 270, k: 1.15 },
  { az: -36, R: 1120, h: 320, w: 280, k: 1.15 },
  { az: 56, R: 1100, h: 300, w: 270, k: 1.2 },
  { az: -60, R: 1130, h: 315, w: 290, k: 1.2 },
  { az: -86, R: 1100, h: 300, w: 280, k: 1.2 },
  { az: -114, R: 1130, h: 310, w: 290, k: 1.2 },
  { az: 82, R: 1120, h: 310, w: 280, k: 1.2 },
  { az: 110, R: 1100, h: 290, w: 280, k: 1.2 },
  { az: 138, R: 1120, h: 280, w: 290, k: 1.2 },
  { az: 166, R: 1130, h: 250, w: 290, k: 1.2 },
  { az: -168, R: 1130, h: 250, w: 280, k: 1.2 },
  { az: -142, R: 1110, h: 285, w: 280, k: 1.2 }
].map((p, i) => ({
  ...p,
  x: sin((p.az * PI) / 180) * p.R,
  z: -cos((p.az * PI) / 180) * p.R,
  arms: 3 + (i % 2), // the ridges a summit stands on
  turn: i * 2.4 + 0.6
}));

/** the mountains alone, in metres. octaves of weathering: 5 at full detail, fewer where nobody will see them */
export function alps(x, z, oct = 5) {
  const R = hypot(x, z),
    e = smooth(250, 560, R);
  if (e <= 0) return 0;
  /* bend the map a little, so no ridge runs true */
  const wx = x + 46 * rolling(x * 0.0043, z * 0.0043, 2),
    wz = z + 46 * rolling(x * 0.0043 + 31, z * 0.0043 - 12, 2);
  let top = 0,
    lift = 0;
  for (const p of PEAKS) {
    const ddx = wx - p.x,
      ddz = wz - p.z,
      d2 = ddx * ddx + ddz * ddz,
      lim = p.w * 1.9;
    if (d2 > lim * lim) continue;
    const d = (sqrt(d2) / p.w) * (1 - 0.24 * cos(p.arms * atan2(ddx, ddz) + p.turn) * smooth(0, 0.25, sqrt(d2) / p.w)),
      c = p.h * 1.12 * max(0, exp(-1.7 * d ** p.k) - 0.045);
    lift += c * c * c;
    top = max(top, c);
  }
  /* peaks lean into one another instead of adding up */
  const crest = 830 + 90 * sin(atan2(x, z) * 5 + 1.3) + 60 * sin(atan2(x, z) * 11),
    wall = (62 + 38 * rolling(wx * 0.004 - 7, wz * 0.004, 2)) * exp(-(((R - crest) / 210) ** 2)),
    peak = lift > 0 ? lerp(top, lift ** (1 / 3), 0.8) : 0,
    base = sqrt(peak * peak + wall * wall);
  let h = 0,
    gx = 0,
    gz = 0,
    a = 1,
    f = 1 / 290;
  for (let i = 0; i < 4; i++) {
    const n = noise(wx * f + i * 13.7, wz * f - i * 7.3),
      s = n < 0 ? -1 : 1;
    /* folded, so the creases become crests */
    h += a * (0.4 - abs(n) * 1.6);
    gx -= a * s * N[1] * 1.6 * f;
    gz -= a * s * N[2] * 1.6 * f;
    a *= 0.42;
    f *= 2.07;
  }
  const amp = 12 + base * 0.34;
  let y = base + amp * h;
  gx *= amp;
  gz *= amp;
  /* and weather it */
  let ga = 6 + base * 0.06,
    gf = 1 / 120;
  for (let i = 0; i < oct; i++) {
    const g = hypot(gx, gz) + 1e-4,
      k = min(1, g * 2.2) / g;
    /* furrows run down the slope, so they repeat across it */
    gullies(wx * gf, wz * gf, -gz * k, gx * k);
    y += ga * E[0] * min(1, g * 1.8);
    gx += ga * gf * PI * 2 * E[1] * 0.42;
    gz += ga * gf * PI * 2 * E[2] * 0.42;
    ga *= 0.44;
    gf *= 2.05;
  }
  return max(0, y) * e;
}

/** 1 on the two ways out of the valley, through the south and the west gate; they lose themselves among the trees */
export function way(x, z, a, b) {
  if (z > 100) return (1 - smooth(a, b, abs(x - 9 * sin(max(0, z - 128) * 0.024)))) * (1 - smooth(190, 270, z));
  if (x < -100) return (1 - smooth(a, b, abs(z - 11 * sin(max(0, -128 - x) * 0.021)))) * (1 - smooth(190, 270, -x));
  return 0;
}

/** snow height anywhere outside the streets, in metres */
export function landHeight(x, z, oct = 5) {
  const q = outside(x, z);
  let y = GROUND_Y;
  if (q <= 0) return y;
  /* hummocks at once, then the land begins to climb; the two gates keep a way out that a sleigh could take */
  const lane = 1 - way(x, z, 11, 24);
  y += smooth(1.5, 16, q) * (0.55 + 0.75 * rolling(x * 0.055, z * 0.055, 2)) * lerp(0.35, 1, lane);
  y += smooth(10, 210, q) * (17 + 15 * rolling(x * 0.0125 + 5, z * 0.0125, 3)) * lerp(0.45, 1, lane);
  const R = hypot(x, z);
  return R > 250 ? y + alps(x, z, oct) : y;
}

/** 0 … 1, how thickly the trees stand. Shared by the planted forest and by the woods painted on the far slopes */
export function woods(x, z, y = landHeight(x, z)) {
  const q = outside(x, z);
  if (q < 3) return 0;
  const patch = rolling(x * 0.0165 + 3, z * 0.0165 + 8, 3),
    line = 118 + 46 * rolling(x * 0.009, z * 0.009, 3),
    lane = 1 - way(x, z, 6, 9);
  return (
    smooth(-0.62, -0.18, patch + smooth(60, 10, q) * 0.25 + smooth(110, 240, q) * 0.4) *
    (1 - smooth(line - 26, line + 14, y)) *
    lane
  );
}
