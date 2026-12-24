import { TAU, clamp, hash2, lerp, rng, smooth } from '../core/geometry.js';
const { PI, sin, cos, sqrt, abs, min, max, floor } = Math;

/* ---------- Procedural textures: masonry, wood, snow, rooms ---------- */
export const NOISE_SIZE = 512;
const NOISE_MASK = NOISE_SIZE - 1;

/** tileable multi-octave value noise on a 512² field, normalised 0..1 */
function tileNoise(period, oct, seed, gainv = 0.5, py = period) {
  const out = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  let amp = 1;
  for (let o = 0; o < oct; o++) {
    const px = period << o,
      pyy = py << o,
      sx = px / NOISE_SIZE,
      sy = pyy / NOISE_SIZE,
      lat = new Float32Array(px * pyy);
    for (let i = 0; i < lat.length; i++) lat[i] = hash2(i + seed * 7919 + o * 104729, seed * 31 + o);
    for (let y = 0; y < NOISE_SIZE; y++) {
      const fy = y * sy,
        y0 = floor(fy),
        ty = fy - y0,
        v = ty * ty * (3 - 2 * ty),
        r0 = (y0 % pyy) * px,
        r1 = ((y0 + 1) % pyy) * px;
      for (let x = 0; x < NOISE_SIZE; x++) {
        const fx = x * sx,
          x0 = floor(fx),
          tx = fx - x0,
          u = tx * tx * (3 - 2 * tx),
          a = x0 % px,
          b = (x0 + 1) % px,
          p = lat[r0 + a] + (lat[r0 + b] - lat[r0 + a]) * u,
          q = lat[r1 + a] + (lat[r1 + b] - lat[r1 + a]) * u;
        out[y * NOISE_SIZE + x] += (p + (q - p) * v) * amp;
      }
    }
    amp *= gainv;
  }
  let lo = 1e9,
    hi = -1e9;
  for (const v of out) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const k = 1 / (hi - lo);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) * k;
  return out;
}
export let noiseFields = null;

// shared noise fields
export function makeNoiseFields() {
  noiseFields = {
    soft: tileNoise(4, 5, 1),
    mid: tileNoise(12, 4, 2),
    fine: tileNoise(64, 3, 3, 0.65),
    grit: tileNoise(128, 2, 4, 0.8),
    grain: tileNoise(3, 5, 5, 0.62, 48),
    blot: tileNoise(6, 3, 6),
    streak: tileNoise(40, 3, 7, 0.55, 3)
  };
}
export const sampleNoise = (f, x, y) => f[((y | 0) & NOISE_MASK) * NOISE_SIZE + ((x | 0) & NOISE_MASK)];
/* a page paints on canvases of its own, a helper (workshop/bench.worker.js) on ones without a page */
export const makeCanvas = (w, h = w) => {
  if (typeof document === 'undefined') {
    const c = new OffscreenCanvas(w, h);
    c.getContext('2d', { willReadFrequently: true }); // the first asking decides: these pixels are wanted back
    return c;
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
/** a painted sheet: its pixels, and what the renderer has to know about them. textures/hang.js makes a texture of it; the
    painting itself knows nothing of three.js, so that a helper without a page can do it. srgb: it holds colours.
    clamp: it does not repeat. two: only red and green matter, half the memory of four */
export const texOf = (image, srgb = false) => ({ image, srgb, clamp: false, two: false });
export const twoChannels = t => {
  t.two = true;
  return t;
};
export const textures = {};

/** Author a surface. px(x,y,o) fills o.r,o.g,o.b (0–255 sRGB), o.h (0–1 height), o.q (roughness), o.ao */
export function surface(name, size, normalStrength, px, packHeight = false) {
  const n = size * size,
    C = new Uint8ClampedArray(n * 4),
    N = new Uint8ClampedArray(n * 4),
    R = new Uint8ClampedArray(n * 4),
    H = new Float32Array(n),
    o = { r: 0, g: 0, b: 0, h: 0, q: 0.9, ao: 1 };
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i++) {
      o.ao = 1;
      px(x, y, o);
      const j = i * 4;
      C[j] = o.r;
      C[j + 1] = o.g;
      C[j + 2] = o.b;
      C[j + 3] = 255;
      H[i] = o.h;
      R[j] = o.ao * 255;
      R[j + 1] = o.q * 255;
      R[j + 2] = packHeight ? clamp(o.h) * 255 : 0;
      R[j + 3] = 255;
    }
  const s = (normalStrength * size) / 512,
    K = size - 1;
  for (let y = 0, i = 0; y < size; y++) {
    const up = ((y - 1) & K) * size,
      dn = ((y + 1) & K) * size;
    for (let x = 0; x < size; x++, i++) {
      const nx = (H[y * size + ((x - 1) & K)] - H[y * size + ((x + 1) & K)]) * s,
        ny = (H[dn + x] - H[up + x]) * s,
        l = 1 / sqrt(nx * nx + ny * ny + 1),
        j = i * 4;
      N[j] = (nx * l * 0.5 + 0.5) * 255;
      N[j + 1] = (ny * l * 0.5 + 0.5) * 255;
      N[j + 2] = (l * 0.5 + 0.5) * 255;
      N[j + 3] = 255;
    }
  }
  const cv = d => new ImageData(d, size, size);
  const orm = texOf(cv(R));
  return (textures[name] = {
    map: texOf(cv(C), true),
    normalMap: texOf(cv(N)),
    orm: packHeight ? orm : twoChannels(orm)
  });
}
export const mixTexel = (o, c, t) => {
  o.r += (c[0] - o.r) * t;
  o.g += (c[1] - o.g) * t;
  o.b += (c[2] - o.b) * t;
};
export const setTexel = (o, c, k = 1) => {
  o.r = c[0] * k;
  o.g = c[1] * k;
  o.b = c[2] * k;
};

/* individual surfaces */
/** hand-moulded brick in English cross bond, 2 m × 2 m tile, 26 courses */
export function texBrick(name, palette, mortar, seed) {
  const S = 1024,
    rows = 26,
    ch = S / rows,
    P = palette;
  surface(name, S, 9, (x, y, o) => {
    const wob = (sampleNoise(noiseFields.mid, x, y) - 0.5) * 5,
      wob2 = (sampleNoise(noiseFields.mid, x + 200, y + 90) - 0.5) * 5;
    const yy = (y + wob + S) % S,
      r = floor(yy / ch),
      head = r & 1,
      nB = head ? 18 : 9,
      bl = S / nB,
      off = head ? bl * 0.5 * ((r >> 1) & 1 ? 0 : 0) + bl * 0.25 : ((r >> 1) & 1) * bl * 0.5;
    const xx = (x + wob2 + off + S) % S,
      b = floor(xx / bl),
      fx = xx - b * bl,
      fy = yy - r * ch,
      h1 = hash2(b + seed * 17, r + seed * 5),
      h2 = hash2(b + 91, r + seed * 3 + 7),
      h3 = hash2(b + 11, r + seed + 57);
    const g = 3.2,
      e = min(fx, bl - fx, fy, ch - fy) - g - sampleNoise(noiseFields.fine, x * 2, y * 2) * 3.4 - (h3 > 0.9 ? 3 : 0),
      k = clamp(e / 4.5),
      grit = sampleNoise(noiseFields.grit, x, y),
      fn = sampleNoise(noiseFields.fine, x, y),
      so = sampleNoise(noiseFields.soft, x >> 1, y >> 1);
    const c = P[floor(h1 * P.length)];
    setTexel(o, c, 0.8 + h2 * 0.34 + (fn - 0.5) * 0.3 + (grit - 0.5) * 0.12);
    if (h3 < 0.1) mixTexel(o, [46, 34, 34], 0.55); // over-burnt headers
    mixTexel(o, [214, 200, 184], smooth(0.6, 0.95, so) * 0.2 * (0.4 + fn)); // lime bloom
    const pit = fn > 0.78 ? (fn - 0.78) * 2.2 : 0;
    if (pit) {
      o.r *= 1 - pit;
      o.g *= 1 - pit;
      o.b *= 1 - pit;
    }
    const mr = mortar[0] * (0.82 + grit * 0.3),
      mg = mortar[1] * (0.82 + grit * 0.3),
      mb = mortar[2] * (0.82 + grit * 0.3);
    o.r = lerp(mr, o.r, k);
    o.g = lerp(mg, o.g, k);
    o.b = lerp(mb, o.b, k);
    const tilt = ((h1 - 0.5) * (fx / bl - 0.5) + (h2 - 0.5) * (fy / ch - 0.5)) * 0.25;
    o.h = k * (0.62 + h2 * 0.16 + tilt) + grit * 0.06 + fn * 0.1 - pit * 0.35;
    o.q = lerp(0.97, 0.8 + fn * 0.14, k);
    o.ao = lerp(0.55, 1, clamp((e + 3) / 8));
  });
}

/** pale dressed sandstone for Dutch trim, steps & surrounds */
export function texSandstone() {
  surface('sandstone', 512, 4, (x, y, o) => {
    const fn = sampleNoise(noiseFields.fine, x, y),
      gr = sampleNoise(noiseFields.grit, x, y),
      so = sampleNoise(noiseFields.soft, x, y),
      bl = sampleNoise(noiseFields.blot, x + 30, y + 9),
      bed = sampleNoise(noiseFields.grain, x + fn * 14, y);
    setTexel(o, [236, 229, 214], 0.86 + fn * 0.12 + (bed - 0.5) * 0.12 + gr * 0.04);
    mixTexel(o, [196, 182, 156], smooth(0.5, 0.9, bl) * 0.4);
    mixTexel(o, [150, 144, 136], smooth(0.62, 0.95, so) * 0.4);
    const pit = fn > 0.78 ? (fn - 0.78) * 2 : 0;
    o.r *= 1 - pit * 0.4;
    o.g *= 1 - pit * 0.4;
    o.b *= 1 - pit * 0.4;
    o.h = 0.5 + so * 0.15 + fn * 0.2 + bed * 0.14 + gr * 0.1 - pit * 0.5;
    o.q = 0.82 + gr * 0.14;
  });
}

/** rubble masonry for Fachwerk plinths — jittered Voronoi stones, 2.4 m tile */
export function texRubble(name, n, pal, gap, seed, snowGap) {
  const S = 1024,
    cs = S / n,
    r = rng(seed),
    pts = Array.from({ length: n * n }, (_, i) => [
      ((i % n) + (floor(i / n) & 1 ? 0.5 : 0) + r(0.18, 0.82)) * cs,
      (floor(i / n) + r(0.22, 0.78)) * cs,
      r(),
      r()
    ]);
  surface(name, S, 11, (x, y, o) => {
    const wx = x + (sampleNoise(noiseFields.mid, x, y) - 0.5) * 14,
      wy = y + (sampleNoise(noiseFields.mid, x + 150, y + 60) - 0.5) * 14,
      cx = floor(wx / cs),
      cy = floor(wy / cs);
    let d1 = 1e9,
      d2 = 1e9,
      id = null,
      dx = 0,
      dy = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -2; i <= 1; i++) {
        const gx = (((cx + i) % n) + n) % n,
          gy = (((cy + j) % n) + n) % n,
          p = pts[gy * n + gx],
          px = p[0] + (cx + i - gx) * cs,
          py = p[1] + (cy + j - gy) * cs,
          a = px - wx,
          b = (py - wy) * 1.18,
          d = sqrt(a * a + b * b);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = p;
          dx = a;
          dy = b;
        } else if (d < d2) d2 = d;
      }
    const e = d2 - d1 - gap - sampleNoise(noiseFields.fine, x, y) * 5,
      k = smooth(0, cs * 0.3, e),
      k0 = clamp(e / 5),
      fn = sampleNoise(noiseFields.fine, x, y),
      gr = sampleNoise(noiseFields.grit, x, y),
      so = sampleNoise(noiseFields.soft, x, y),
      c = pal[floor(id[2] * pal.length)];
    setTexel(o, c, 0.78 + id[3] * 0.3 + (fn - 0.5) * 0.34 + (so - 0.5) * 0.2);
    const m = snowGap ? [226, 232, 242] : [132, 126, 116],
      g = 0.8 + gr * 0.28;
    o.r = lerp(m[0] * g, o.r, k0);
    o.g = lerp(m[1] * g, o.g, k0);
    o.b = lerp(m[2] * g, o.b, k0);
    o.h =
      k0 * 0.25 +
      k * (0.5 + id[3] * 0.12) +
      fn * 0.1 +
      gr * 0.04 +
      ((dx * (id[2] - 0.5) + dy * (id[3] - 0.5)) / cs) * 0.2;
    o.q = lerp(0.95, 0.72 + gr * 0.2, k0);
    o.ao = lerp(0.5, 1, clamp((e + 4) / 16));
  });
}

export function texPlaster() {
  // lime stucco, trowelled; near-white so vertex colour sets the tint
  surface('plaster', 1024, 3.4, (x, y, o) => {
    const so = sampleNoise(noiseFields.soft, x >> 1, y >> 1),
      m = sampleNoise(noiseFields.mid, x, y),
      fn = sampleNoise(noiseFields.fine, x, y),
      gr = sampleNoise(noiseFields.grit, x, y),
      bl = sampleNoise(noiseFields.blot, (x >> 1) + 60, y >> 1),
      cr = abs(sampleNoise(noiseFields.soft, (x >> 1) + 170, (y >> 1) + 33) - 0.5),
      crack = cr < 0.0035 && m > 0.46 ? 1 : 0,
      chip = smooth(0.8, 0.9, bl * 0.7 + m * 0.36);
    setTexel(o, [236, 232, 224], 0.86 + so * 0.12 + (fn - 0.5) * 0.08);
    mixTexel(o, [168, 152, 130], smooth(0.58, 0.95, bl) * 0.34);
    if (crack) mixTexel(o, [120, 108, 94], 0.55);
    mixTexel(o, [186, 166, 140], chip * 0.5);
    o.h = 0.5 + so * 0.34 + m * 0.28 + fn * 0.12 + gr * 0.05 - crack * 0.3 - chip * 0.22;
    o.q = 0.88 + gr * 0.1;
    o.ao = crack ? 0.7 : 1;
  });
}

export function texTimber() {
  // hand-hewn oak, grain along U, 1.6 m × 1.6 m
  const S = 1024,
    r = rng(9),
    checks = Array.from({ length: 26 }, () => [r(S), r(S), r(120, 420), r(1.4, 3.6), r(100)]);
  const ck = new Float32Array(S * S);
  for (const [cx, cy, L, w, sd] of checks)
    for (let i = 0; i < L; i++) {
      const t = i / L,
        ww = w * sin(PI * t),
        yy = cy + (sampleNoise(noiseFields.mid, i + sd * 5, sd * 7) - 0.5) * 22;
      for (let j = -5; j <= 5; j++) {
        const d = abs(j),
          v = clamp(1 - d / max(ww, 0.4));
        const q = (((yy + j) | 0) & (S - 1)) * S + (((cx + i) | 0) & (S - 1));
        if (v > ck[q]) ck[q] = v;
      }
    }
  surface('timber', S, 7, (x, y, o) => {
    const warp = (sampleNoise(noiseFields.soft, x >> 1, y >> 1) - 0.5) * 60,
      g = sampleNoise(noiseFields.grain, x >> 1, y * 0.5 + warp),
      g2 = sampleNoise(noiseFields.grain, x + 90, y * 2 + warp * 2),
      gr = sampleNoise(noiseFields.grit, x, y),
      so = sampleNoise(noiseFields.soft, x >> 1, (y >> 1) + 200),
      adze = sampleNoise(noiseFields.mid, x >> 1, y >> 2),
      c = ck[y * S + x];
    setTexel(o, [196, 178, 158], 0.5 + g * 0.44 + g2 * 0.22 + (gr - 0.5) * 0.1);
    mixTexel(o, [120, 104, 92], smooth(0.5, 0.9, so) * 0.4);
    const k = 1 - c * 0.8;
    o.r *= k;
    o.g *= k;
    o.b *= k;
    o.h = 0.4 + g * 0.34 + g2 * 0.22 + adze * 0.3 - c * 0.7;
    o.q = 0.74 + g * 0.16 + gr * 0.08;
    o.ao = 1 - c * 0.5;
  });
}

export function texPaint() {
  // brushed paint over wood, near-white, grain along U
  surface('paint', 512, 2.2, (x, y, o) => {
    const g = sampleNoise(noiseFields.grain, x, y * 2),
      gr = sampleNoise(noiseFields.grit, x, y),
      so = sampleNoise(noiseFields.soft, x, y),
      fn = sampleNoise(noiseFields.fine, x, y),
      chip = smooth(0.86, 0.93, fn * 0.6 + so * 0.5);
    setTexel(o, [238, 236, 232], 0.88 + g * 0.12 + (so - 0.5) * 0.1);
    mixTexel(o, [120, 100, 82], chip * 0.6);
    o.h = 0.5 + g * 0.4 + gr * 0.05 - chip * 0.3;
    o.q = 0.5 + g * 0.16 + chip * 0.3;
  });
}

export function texClay() {
  // fired clay tile body, near-neutral (instance colour tints it)
  surface('clay', 512, 4, (x, y, o) => {
    const fn = sampleNoise(noiseFields.fine, x, y),
      gr = sampleNoise(noiseFields.grit, x, y),
      so = sampleNoise(noiseFields.soft, x, y),
      bl = sampleNoise(noiseFields.blot, x, y + 40),
      li = smooth(0.66, 0.84, bl * 0.75 + fn * 0.28);
    setTexel(o, [226, 220, 214], 0.72 + fn * 0.26 + (so - 0.5) * 0.34);
    mixTexel(o, [70, 62, 58], smooth(0.55, 0.95, so) * 0.42);
    mixTexel(o, [196, 200, 170], li * 0.38);
    o.h = 0.5 + fn * 0.3 + gr * 0.1 + li * 0.2;
    o.q = 0.74 + gr * 0.2;
  });
}

export function texSnow() {
  // wind-packed powder: soft dunes + crystalline grain, 2 m tile
  surface('snow', 1024, 3.2, (x, y, o) => {
    const so = sampleNoise(noiseFields.soft, x >> 1, y >> 1),
      m = sampleNoise(noiseFields.mid, x, y),
      fn = sampleNoise(noiseFields.fine, x, y),
      gr = sampleNoise(noiseFields.grit, x * 1.7, y * 1.7),
      k = 0.93 + so * 0.05 + (gr - 0.5) * 0.035;
    o.r = 240 * k;
    o.g = 246 * k;
    o.b = 255 * k;
    o.h = so * 0.5 + m * 0.3 + fn * 0.16 + gr * 0.15;
    o.q = gr > 0.86 ? 0.36 : 0.8 + fn * 0.14;
    o.ao = 0.9 + m * 0.1;
  });
}

export function texLead() {
  // lead-sheet roofing: standing seams every 0.5 m, staggered laps, 4 m tile
  const S = 1024,
    n = 8,
    w = S / n;
  surface('lead', S, 6, (x, y, o) => {
    const c = floor(x / w),
      fx = x - c * w,
      seam = min(fx, w - fx),
      ly = (y + (c & 1) * 170 + hash2(c, 5) * 60) % 340,
      so = sampleNoise(noiseFields.soft, x >> 1, y >> 1),
      st = sampleNoise(noiseFields.streak, x, y),
      fn = sampleNoise(noiseFields.fine, x, y),
      h = hash2(c, floor((y + (c & 1) * 170 + hash2(c, 5) * 60) / 340));
    setTexel(o, [104, 110, 116], 0.8 + h * 0.2 + (so - 0.5) * 0.34 + (st - 0.5) * 0.3);
    mixTexel(o, [168, 176, 180], smooth(0.6, 0.95, st) * 0.3);
    mixTexel(o, [52, 54, 58], smooth(0.6, 0.9, so) * 0.4);
    const s = clamp(1 - seam / 7),
      l = ly < 5 ? 1 - ly / 5 : 0;
    o.h = 0.3 + s * 0.7 + l * 0.4 + so * 0.25 + fn * 0.05;
    o.q = 0.5 + st * 0.2 + fn * 0.12;
    o.ao = 1 - clamp(1 - abs(seam - 10) / 5) * 0.3;
  });
}

/* windows: warm interiors with curtain silhouettes (2×4 atlas) */
export function texInterior() {
  const W = 1024,
    H = 1024,
    cw = 256,
    chh = 512,
    e = makeCanvas(W, H),
    g = e.getContext('2d', { willReadFrequently: true }),
    r = rng(4242);
  const blur = v => {
    try {
      g.filter = v ? `blur(${v}px)` : 'none';
    } catch (_) {}
  };
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * cw,
      y = floor(i / 4) * chh;
    g.save();
    g.beginPath();
    g.rect(x, y, cw, chh);
    g.clip();
    g.translate(x, y);
    blur(0);
    let q = g.createLinearGradient(0, 0, 0, chh);
    const warm = [
      ['#ffcf8a', '#f09a48', '#8a4218'],
      ['#ffd9a0', '#e88c3e', '#7c3a16'],
      ['#ffc678', '#e27f33', '#703012']
    ][i % 3];
    q.addColorStop(0, warm[1]);
    q.addColorStop(0.45, warm[0]);
    q.addColorStop(1, warm[2]);
    g.fillStyle = q;
    g.fillRect(0, 0, cw, chh);
    blur(5); // furniture & room depth, out of focus
    g.fillStyle = 'rgba(90,38,12,.5)';
    g.fillRect(0, 372, cw, 160);
    g.fillStyle = 'rgba(70,26,8,.55)';
    if (i % 2) {
      g.fillRect(34, 190, 62, 80);
      g.fillRect(150, 160, 78, 230);
      g.fillStyle = 'rgba(255,214,150,.5)';
      for (let s = 0; s < 4; s++) g.fillRect(156, 172 + s * 52, 66, 5);
    } else {
      g.fillRect(140, 150, 74, 96);
      g.fillRect(20, 300, 90, 100);
      g.fillStyle = 'rgba(255,220,160,.45)';
      g.fillRect(150, 160, 54, 76);
    }
    const lx = 80 + r(96),
      ly = 96 + r(40);
    q = g.createRadialGradient(lx, ly, 4, lx, ly, 190);
    q.addColorStop(0, 'rgba(255,250,225,1)');
    q.addColorStop(0.18, 'rgba(255,226,160,.75)');
    q.addColorStop(1, 'rgba(255,190,100,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, cw, chh);
    blur(1.6);
    const sil = 'rgba(64,22,6,.86)';
    g.fillStyle = g.strokeStyle = sil;
    const base = 500;
    if (i === 0 || i === 5) {
      // Schwibbogen candle arch
      g.lineWidth = 8;
      g.beginPath();
      g.arc(128, base, 88, PI, 0);
      g.stroke();
      g.lineWidth = 4;
      g.beginPath();
      g.arc(128, base, 62, PI, 0);
      g.stroke();
      g.fillRect(30, base - 8, 196, 20);
      for (let c = 0; c < 7; c++) {
        const a = PI + ((c + 0.5) * PI) / 7,
          px = 128 + cos(a) * 88,
          py = base + sin(a) * 88;
        g.fillStyle = sil;
        g.fillRect(px - 4, py - 24, 8, 24);
        q = g.createRadialGradient(px, py - 34, 1, px, py - 34, 22);
        q.addColorStop(0, 'rgba(255,255,235,1)');
        q.addColorStop(0.3, 'rgba(255,230,150,.9)');
        q.addColorStop(1, 'rgba(255,190,90,0)');
        g.fillStyle = q;
        g.fillRect(px - 24, py - 58, 48, 48);
      }
    } else if (i === 1 || i === 6) {
      // hanging paper star
      g.fillRect(126, 0, 3, 120);
      g.fillStyle = 'rgba(255,246,214,.96)';
      g.beginPath();
      for (let s = 0; s < 16; s++) {
        const a = (s * PI) / 8,
          R = s & 1 ? 22 : 58;
        g.lineTo(128 + sin(a) * R, 170 - cos(a) * R);
      }
      g.fill();
      g.strokeStyle = 'rgba(190,60,30,.7)';
      g.lineWidth = 2;
      for (let s = 0; s < 8; s++) {
        const a = (s * PI) / 4;
        g.beginPath();
        g.moveTo(128, 170);
        g.lineTo(128 + sin(a) * 58, 170 - cos(a) * 58);
        g.stroke();
      }
    } else if (i === 2) {
      // cat on the sill
      g.beginPath();
      g.ellipse(160, base - 40, 34, 48, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(150, base - 96, 23, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(130, base - 104);
      g.lineTo(132, base - 134);
      g.lineTo(150, base - 114);
      g.lineTo(166, base - 134);
      g.lineTo(172, base - 100);
      g.fill();
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(190, base - 20);
      g.quadraticCurveTo(226, base - 30, 214, base - 74);
      g.stroke();
    } else if (i === 3) {
      // potted fir
      g.fillRect(108, base - 40, 40, 42);
      for (let s = 0; s < 4; s++) {
        g.beginPath();
        g.moveTo(128, base - 190 + s * 26);
        g.lineTo(84 - s * 5, base - 104 + s * 24);
        g.lineTo(172 + s * 5, base - 104 + s * 24);
        g.fill();
      }
    } else if (i === 7) {
      // someone reading
      g.beginPath();
      g.ellipse(100, 322, 21, 27, 0.12, 0, TAU);
      g.fill();
      g.fillRect(91, 340, 18, 26);
      g.beginPath();
      g.moveTo(40, 512);
      g.quadraticCurveTo(36, 384, 78, 368);
      g.lineTo(122, 368);
      g.quadraticCurveTo(160, 384, 158, 512);
      g.fill();
      g.beginPath();
      g.moveTo(112, 452);
      g.lineTo(196, 428);
      g.lineTo(204, 440);
      g.lineTo(120, 470);
      g.fill();
    }
    blur(0.8); // curtains: two swagged drapes with folds, plus a lace valance
    const open = [70, 52, 84, 60, 46, 78, 58, 66][i],
      full = i === 4;
    for (const sd of [-1, 1]) {
      const edge = t =>
        full
          ? 124 - 6 * sin(t * 9)
          : t < 0.62
            ? open * (1 + 0.55 * (1 - t / 0.62))
            : open * (0.78 + (0.5 * (t - 0.62)) / 0.38);
      g.beginPath();
      const X = v => (sd < 0 ? v : cw - v);
      g.moveTo(X(0), 0);
      for (let t = 0; t <= 1.001; t += 0.04) g.lineTo(X(edge(t)), t * chh);
      g.lineTo(X(0), chh);
      g.closePath();
      q = g.createLinearGradient(X(0), 0, X(open * 1.6), 0);
      const ct = i % 3 === 0 ? '150,52,34' : i % 3 === 1 ? '214,170,120' : '128,74,44';
      for (let s = 0; s <= 10; s++) q.addColorStop(s / 10, `rgba(${ct},${(s & 1 ? 0.94 : 0.66) - (full ? 0.12 : 0)})`);
      g.fillStyle = q;
      g.fill();
    }
    g.fillStyle = 'rgba(255,236,206,.5)';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(cw, 0);
    g.lineTo(cw, 44);
    for (let s = 8; s >= 0; s--) g.quadraticCurveTo((s + 0.5) * 32, 70, s * 32, 44);
    g.fill();
    blur(0);
    const fr = g.createRadialGradient(128, 230, 170, 128, 250, 330);
    fr.addColorStop(0, 'rgba(220,235,255,0)');
    fr.addColorStop(1, 'rgba(206,224,250,.42)');
    g.fillStyle = fr;
    g.fillRect(0, 0, cw, chh); // frost creeping from the corners
    g.restore();
  }
  // day albedo: the same room seen unlit
  const d = makeCanvas(W, H),
    h = d.getContext('2d', { willReadFrequently: true });
  h.fillStyle = '#0d1117';
  h.fillRect(0, 0, W, H);
  h.globalAlpha = 0.34;
  h.drawImage(e, 0, 0);
  h.globalAlpha = 1;
  textures.interior = { map: texOf(d, true), emissiveMap: texOf(e, true) };
}
