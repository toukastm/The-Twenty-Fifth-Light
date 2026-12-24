import * as THREE from 'three';
import { TAU, clamp, fbm3, hash2, lerp, noise3, phoneScreen, rng, smooth } from '../core/geometry.js';
import { makeCanvas, mixTexel, noiseFields, sampleNoise, setTexel, surface, texOf, textures } from './masonry.js';
import { atlasFrom, painter, strokes } from './nature.js';
const { sin, cos, sqrt, abs, min, max, floor, ceil, round, atan2, hypot, pow, acos } = Math;

/* ---------- Procedural textures: twigs, setts, granite, moon ---------- */

/** bare winter twigs with hoar-frost, 2×1 cells: forked fan, weeping birch strands */
export function texTwigs() {
  const S = phoneScreen.matches ? 512 : 1024,
    k = S / 1024,
    P = painter(S * 2, S, '#3a2c25'),
    r = rng(99);
  const shoot = (x, y, a, len, w, dep, cell, weep) => {
    const n = max(4, floor(len / (11 * k))),
      st = len / n,
      seg = [],
      fr = [[], []];
    let h = a,
      cv = r(-0.5, 0.5) * (weep ? 0.35 : 1);
    const kids = [];
    for (let i = 0; i < n; i++) {
      const t = i / n;
      h += cv / n + r(-0.07, 0.07);
      const qx = x + sin(h) * st,
        qy = y - cos(h) * st;
      seg.push(x, y, qx, qy); // rime needles grow outwards from the bark
      for (let j = 0; j < 3; j++) {
        const f = r(),
          b = h + (r() > 0.5 ? 1 : -1) * r(0.7, 1.7),
          l = r(2.5, 6.5) * k * (1.1 - t * 0.3);
        fr[j & 1].push(lerp(x, qx, f), lerp(y, qy, f), lerp(x, qx, f) + sin(b) * l, lerp(y, qy, f) - cos(b) * l);
      }
      if (dep && i > 1 && r() < (weep ? 0.3 : 0.36))
        kids.push([
          qx,
          qy,
          h + (r() > 0.5 ? 1 : -1) * (weep ? r(0.2, 0.5) : r(0.5, 0.9)),
          len * (1 - t) * (weep ? r(0.2, 0.42) : r(0.42, 0.72)),
          w * 0.62
        ]);
      x = qx;
      y = qy;
    }
    const G = P.S,
      put = (s, wd, c) => {
        G.strokeStyle = c;
        G.lineWidth = wd;
        G.beginPath();
        for (let i = 0; i < s.length; i += 4) {
          G.moveTo(s[i], s[i + 1]);
          G.lineTo(s[i + 2], s[i + 3]);
        }
        G.stroke();
      };
    put(fr[0], 1.7 * k, 'rgba(255,0,0,.8)');
    put(fr[1], 1.3 * k, 'rgba(255,0,0,.55)');
    put(
      seg.map((v, i) => v + (i & 1 ? -1 : -1) * w * 0.34),
      max(1.4 * k, w * 0.62),
      'rgba(255,0,0,.95)'
    );
    strokes(P, seg, w, weep ? '#5a3d33' : '#4a3a31', 0.5 + dep * 0.12);
    if (weep && r() > 0.5) strokes(P, [x, y, x + r(-3, 3) * k, y - 22 * k], 5 * k, '#6d4d38', 0.6);
    for (const c of kids) if (c[3] > 18 * k) shoot(...c, dep - 1, cell, weep);
  };
  const clip = (cx, f) => {
    for (const g of Object.values(P)) {
      g.save();
      g.beginPath();
      g.rect(cx, 0, S, S);
      g.clip();
    }
    f(cx + S / 2, S * 0.995);
    for (const g of Object.values(P)) g.restore();
  };
  clip(0, (x, y) => {
    for (const a of [0, -0.42, 0.42]) shoot(x, y, a + r(-0.1, 0.1), S * (a ? 0.74 : 0.86), 8 * k, 3, 0, false);
  });
  clip(S, (x, y) => {
    for (let i = 0; i < 7; i++)
      shoot(x + (i - 3) * 17 * k, y, (i - 3) * 0.1 + r(-0.05, 0.05), S * r(0.6, 0.95), 4.2 * k, 2, 1, true);
  });
  atlasFrom('twigs', P.C.canvas, P.A.canvas, P.H.canvas, P.S.canvas, 0.01 / k, 0.8);
}

/* paving */
const GRANITE = [
  [128, 128, 132],
  [112, 113, 119],
  [146, 142, 138],
  [102, 101, 106],
  [136, 126, 120],
  [120, 110, 106],
  [152, 150, 150]
];
const speck = (o, x, y) => {
  const g = sampleNoise(noiseFields.grit, x * 1.3, y * 1.3),
    f = sampleNoise(noiseFields.fine, x * 2 + 40, y * 2);
  if (g > 0.8) mixTexel(o, [214, 212, 208], (g - 0.8) * 2.6);
  if (f > 0.78) mixTexel(o, [38, 38, 42], (f - 0.78) * 2.6);
  return g;
};

/** European fan (Schuppenbogen) setts: concentric arcs inside overlapping scales. 3.2 m tile. */
export function texFan() {
  const S = phoneScreen.matches ? 1024 : 2048,
    T = 3.2,
    W = 1.6,
    R = W / 2,
    dR = W / 4,
    st = 0.1,
    pm = T / S;
  surface(
    'fan',
    S,
    phoneScreen.matches ? 13 : 7,
    (x, y, o) => {
      const q = S === 2048 ? 1 : 2,
        wob = (sampleNoise(noiseFields.mid, (x * q) >> 1, (y * q) >> 1) - 0.5) * 0.02,
        u = x * pm + wob,
        v = (S - 1 - y) * pm + (sampleNoise(noiseFields.mid, ((x * q) >> 1) + 140, ((y * q) >> 1) + 70) - 0.5) * 0.02;
      let fr = 1e9,
        cx = 0,
        cy = 0,
        j = ceil((v - R) / dR),
        r = 0;
      for (let g = 0; g < 6; g++, j++) {
        const ox = (j & 1) * R;
        cx = round((u - ox) / W) * W + ox;
        cy = j * dR;
        r = hypot(u - cx, v - cy);
        if (r <= R) break;
        fr = min(fr, r - R);
      }
      const k = min(7, floor(r / st)),
        rm = (k + 0.5) * st,
        n = max(5, round((TAU * rm) / (st * 1.04))),
        jx = round(cx / R),
        id = hash2((((jx % 4) + 4) % 4) * 31 + k, (((j % 8) + 8) % 8) * 17 + 3),
        an = (atan2(u - cx, v - cy) / TAU + 1 + id) * n,
        a = floor(an) % n,
        fa = ((an - floor(an) - 0.5) * TAU * r) / n,
        al = (TAU * rm) / n / 2,
        h1 = hash2(a * 7 + k * 131, (((jx % 4) + 4) % 4) * 53 + (((j % 8) + 8) % 8)),
        h2 = hash2(a * 13 + 5, k * 17 + (((j % 8) + 8) % 8) * 29 + (((jx % 4) + 4) % 4));
      const fr2 = r / st - k,
        er = min(fr2, 1 - fr2) * st,
        ea = al - abs(fa),
        fn = sampleNoise(noiseFields.fine, x * q, y * q),
        e = min(er, ea, fr) - 0.0045 - fn * 0.004,
        c0 = clamp(e / 0.005),
        sh = q => 1 - pow(1 - clamp(q / 0.046), 2.6),
        dm = sh(er - 0.004) * sh(ea - 0.004) * sh(min(fr, 0.05) - 0.003),
        so = sampleNoise(noiseFields.soft, (x * q) >> 1, (y * q) >> 1);
      setTexel(o, GRANITE[floor(h1 * GRANITE.length)], 0.72 + h2 * 0.42 + (fn - 0.5) * 0.2);
      const gr = speck(o, x * q, y * q),
        j0 = 0.72 + gr * 0.4;
      o.r = lerp(58 * j0, o.r, c0);
      o.g = lerp(54 * j0, o.g, c0);
      o.b = lerp(50 * j0, o.b, c0);
      const tilt = ((h1 - 0.5) * fa + (h2 - 0.5) * (fr2 - 0.5) * st) * 2.2;
      o.h = c0 * 0.16 + dm * (0.6 + h2 * 0.16) + tilt * c0 + fn * 0.05 + (1 - c0) * so * 0.1;
      o.q = lerp(0.94, 0.6 + gr * 0.16 + fn * 0.1, c0);
      o.ao = lerp(0.36, 1, clamp((e + 0.006) / 0.024));
    },
    true
  );
}

/** staggered granite setts in rows (Reihenpflaster), 1.6 m tile */
export function texSetts() {
  const S = 1024,
    T = 1.6,
    rows = 14,
    rh = S / rows,
    r = rng(8),
    cuts = Array.from({ length: rows }, () => {
      const n = r.int(8, 10),
        w = Array.from({ length: n }, () => r(0.72, 1.3)),
        s = w.reduce((a, b) => a + b);
      let t = 0;
      return { o: r(S), c: w.map(v => (t += (v / s) * S)) };
    });
  void T;
  surface(
    'setts',
    S,
    9,
    (x, y, o) => {
      const wy = y + (sampleNoise(noiseFields.mid, x, y) - 0.5) * 9,
        yy = (wy + S) % S,
        R = min(rows - 1, floor(yy / rh)),
        c = cuts[R],
        xx = (x + c.o + (sampleNoise(noiseFields.mid, x + 77, y) - 0.5) * 9 + S) % S;
      let b = 0;
      while (b < c.c.length - 1 && xx >= c.c[b]) b++;
      const x0 = b ? c.c[b - 1] : 0,
        x1 = c.c[b],
        fy = yy - R * rh,
        fn = sampleNoise(noiseFields.fine, x, y),
        e = min(xx - x0, x1 - xx, fy, rh - fy) - 3.2 - fn * 3,
        c0 = clamp(e / 3.4),
        sh = q => 1 - pow(1 - clamp((q - 3) / 30), 2.6),
        dm = sh(min(xx - x0, x1 - xx)) * sh(min(fy, rh - fy)),
        h1 = hash2(b * 11 + 3, R * 19),
        h2 = hash2(b + 71, R * 5 + 1);
      setTexel(o, GRANITE[floor(h1 * GRANITE.length)], 0.78 + h2 * 0.4 + (fn - 0.5) * 0.2);
      const gr = speck(o, x, y),
        j0 = 0.72 + gr * 0.4;
      o.r = lerp(60 * j0, o.r, c0);
      o.g = lerp(56 * j0, o.g, c0);
      o.b = lerp(52 * j0, o.b, c0);
      o.h =
        c0 * 0.18 +
        dm * (0.56 + h2 * 0.18) +
        (((h1 - 0.5) * (xx - (x0 + x1) / 2) + (h2 - 0.5) * (fy - rh / 2)) / rh) * 0.22 * c0 +
        fn * 0.05;
      o.q = lerp(0.94, 0.6 + gr * 0.16 + fn * 0.1, c0);
      o.ao = lerp(0.38, 1, clamp((e + 4) / 15));
    },
    true
  );
}

export function texGranite() {
  surface('granite', 512, 4, (x, y, o) => {
    const so = sampleNoise(noiseFields.soft, x, y),
      fn = sampleNoise(noiseFields.fine, x, y);
    setTexel(o, [152, 150, 150], 0.78 + so * 0.2 + (fn - 0.5) * 0.16);
    const g = speck(o, x, y);
    mixTexel(o, [92, 88, 84], smooth(0.6, 0.95, so) * 0.4);
    const pit = fn > 0.76 ? (fn - 0.76) * 2 : 0;
    o.h = 0.5 + fn * 0.24 + g * 0.14 + so * 0.14 - pit * 0.5;
    o.q = 0.7 + g * 0.2;
    o.ao = 1 - pit * 0.4;
  });
}

/** near side of the moon: R,G = normal.xy, B = albedo. Maria, rayed and foreshortened craters. */
export function texMoon() {
  const S = 512,
    H = new Float32Array(S * S),
    A = new Float32Array(S * S),
    r = rng(1969),
    C = [];
  for (let i = 0; i < 420; i++) {
    const z = sqrt(r()),
      a = r(TAU),
      q = sqrt(1 - z * z);
    C.push([q * cos(a), q * sin(a), z, 0.008 + 0.085 * pow(r(), 4.5), r()]);
  }
  C.push([-0.18, 0.68, 0.71, 0.06, 0.99], [0.1, -0.3, 0.95, 0.05, 0.98], [0.42, -0.12, 0.9, 0.035, 0.97]);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const X = ((x + 0.5) / S) * 2.04 - 1.02,
        Y = ((y + 0.5) / S) * 2.04 - 1.02,
        d = X * X + Y * Y,
        i = y * S + x;
      const Z = sqrt(max(0, 1 - d)),
        so = fbm3(X * 1.7 + 4, Y * 1.7 + 2, Z * 1.7, 4),
        mar = smooth(0.5, 0.62, so + (Y < 0 ? 0.05 : -0.05) + (X < 0 ? 0.04 : -0.02));
      A[i] = 0.82 - mar * 0.42 + (fbm3(X * 14, Y * 14, Z * 14, 2) - 0.5) * 0.16;
      H[i] = fbm3(X * 9, Y * 9, Z * 9, 3) * 0.012 * (1 - mar * 0.6);
    }
  for (const [cx, cy, cz, R, f] of C) {
    const x0 = max(0, floor(((cx - R * 8 + 1.02) / 2.04) * S)),
      x1 = min(S - 1, ceil(((cx + R * 8 + 1.02) / 2.04) * S)),
      y0 = max(0, floor(((cy - R * 8 + 1.02) / 2.04) * S)),
      y1 = min(S - 1, ceil(((cy + R * 8 + 1.02) / 2.04) * S));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const X = ((x + 0.5) / S) * 2.04 - 1.02,
          Y = ((y + 0.5) / S) * 2.04 - 1.02,
          d = X * X + Y * Y;
        if (d > 1) continue;
        const t = acos(clamp(X * cx + Y * cy + sqrt(1 - d) * cz, -1, 1)) / R,
          i = y * S + x;
        if (t < 1.6) {
          H[i] += R * 0.42 * (t < 1 ? t * t * 0.9 - 0.75 : (0.15 * (1.6 - t)) / 0.6);
          A[i] += t < 0.9 ? -0.07 : 0.07 * (1.6 - t);
        }
        if (f > 0.965 && t < 8) {
          const a = atan2(Y - cy, X - cx);
          A[i] += 0.24 * pow(1 - t / 8, 2) * smooth(0.45, 0.75, noise3(a * 6, f * 99, 1));
        }
      }
  }
  const c = makeCanvas(S),
    g = c.getContext('2d', { willReadFrequently: true }),
    im = g.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x,
        j = i * 4,
        s = 120,
        nx = (H[y * S + max(0, x - 1)] - H[y * S + min(S - 1, x + 1)]) * s,
        ny = (H[min(S - 1, y + 1) * S + x] - H[max(0, y - 1) * S + x]) * s;
      im.data[j] = clamp(nx * 0.5 + 0.5) * 255;
      im.data[j + 1] = clamp(ny * 0.5 + 0.5) * 255;
      im.data[j + 2] = clamp(A[i]) * 255;
      im.data[j + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  textures.moon = { map: texOf(c) };
  textures.moon.map.wrapS = textures.moon.map.wrapT = THREE.ClampToEdgeWrapping;
}
