import * as THREE from 'three';
import { TAU, clamp, hash2, lerp, phoneScreen, rng, smooth } from '../core/geometry.js';
import {
  makeCanvas,
  mixTexel,
  noiseFields,
  sampleNoise,
  setTexel,
  surface,
  texOf,
  textures,
  twoChannels
} from './masonry.js';
const { PI, sin, cos, sqrt, abs, min, max, floor, pow } = Math;

/* ---------- Procedural textures: needles, bark, iron, ribbon, gift wrap ---------- */

/** finish a painted atlas: height → normal; ORM with B = snow / frost catch mask */
export function atlasFrom(name, C, A, H, Sn, strength, rough, blur = 0) {
  if (blur) {
    const t = makeCanvas(C.width, C.height),
      g = t.getContext('2d', { willReadFrequently: true });
    try {
      g.filter = `blur(${blur}px)`;
    } catch (_) {}
    g.drawImage(Sn, 0, 0);
    Sn = t;
  }
  const w = C.width,
    h = C.height,
    hd = H.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data,
    sd = Sn.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data,
    N = new Uint8ClampedArray(w * h * 4),
    O = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, i = 0; y < h; y++) {
    const u = (y ? y - 1 : y) * w,
      d = (y < h - 1 ? y + 1 : y) * w;
    for (let x = 0; x < w; x++, i += 4) {
      const nx = (hd[(y * w + (x ? x - 1 : x)) * 4] - hd[(y * w + (x < w - 1 ? x + 1 : x)) * 4]) * strength,
        ny = (hd[(d + x) * 4] - hd[(u + x) * 4]) * strength,
        l = 1 / sqrt(nx * nx + ny * ny + 1),
        q = hd[i] / 255;
      N[i] = (nx * l * 0.5 + 0.5) * 255;
      N[i + 1] = (ny * l * 0.5 + 0.5) * 255;
      N[i + 2] = (l * 0.5 + 0.5) * 255;
      N[i + 3] = 255;
      O[i] = 90 + q * 165;
      O[i + 1] = (rough + (1 - q) * 0.12) * 255;
      O[i + 2] = sd[i];
      O[i + 3] = 255;
    }
  }
  const cv = d => {
      const c = makeCanvas(w, h);
      c.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(d, w, h), 0, 0);
      return c;
    },
    T = { map: texOf(C, true), alphaMap: twoChannels(texOf(A)), normalMap: texOf(cv(N)), orm: texOf(cv(O)) };
  for (const t of Object.values(T)) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  textures[name] = T;
}
export const painter = (w, h, bg) => {
  const L = ['C', 'A', 'H', 'S'].map((k, i) => {
    const c = makeCanvas(w, h),
      g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = i ? '#000' : bg;
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    return g;
  });
  return { C: L[0], A: L[1], H: L[2], S: L[3] };
};

/** stroke many segments at once on the colour, alpha & height layers */
export function strokes(P, seg, width, colour, hgt) {
  const draw = (g, st, w) => {
    g.strokeStyle = st;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < seg.length; i += 4) {
      g.moveTo(seg[i], seg[i + 1]);
      g.lineTo(seg[i + 2], seg[i + 3]);
    }
    g.stroke();
  };
  draw(P.C, colour, width);
  draw(P.A, '#fff', width);
  const v = floor(hgt * 255);
  draw(P.H, `rgb(${(v * 0.62) | 0},0,0)`, width);
  draw(P.H, `rgb(${v},0,0)`, width * 0.42);
}

/** Norway-spruce foliage, 2×2 cells: spray A, spray B (≈.75 m), bough A, bough B (≈2.2 m). Base at bottom-centre. */
export function texNeedles() {
  const S = phoneScreen.matches ? 512 : 1024,
    k = S / 1024,
    P = painter(S * 2, S * 2, '#1b3323'),
    r = rng(314);
  const pal = [
    ['#13261a', '#1a3322', '#20402a'],
    ['#1d3c28', '#26502f', '#2d5a37'],
    ['#356640', '#3f7448', '#54864f']
  ];
  const twig = (x, y, a, len, nl, nw, z, cv) => {
    // one needled shoot; a = heading (0 = up), cv = curvature
    const step = nw * 1.02,
      n = max(3, floor(len / step)),
      side = [[], [], []],
      top = [[], []],
      axis = [];
    let px = x,
      py = y,
      h = a;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        tp = t > 0.9 ? 1 - (t - 0.9) * 4.5 : 1;
      h = a + cv * t;
      const qx = px + sin(h) * step,
        qy = py - cos(h) * step;
      axis.push(px, py, qx, qy);
      for (const s of [-1, 1]) {
        const b = h + s * lerp(r(0.75, 1.1), r(0.2, 0.5), t * t * t),
          l = nl * r(0.72, 1.1) * tp;
        side[i % 3].push(px, py, px + sin(b) * l, py - cos(b) * l);
      }
      if (i % 2 === 0) {
        const b = h + r(-0.5, 0.5),
          l = nl * r(0.4, 0.75) * tp;
        top[i & 2 ? 1 : 0].push(px, py, px + sin(b) * l, py - cos(b) * l);
      }
      px = qx;
      py = qy;
    }
    side.forEach((g, i) => strokes(P, g, nw, pal[min(1, z)][i], 0.36 + z * 0.16 + i * 0.03));
    strokes(P, axis, nw * 1.5, '#5b4230', 0.42 + z * 0.16);
    top.forEach((g, i) => strokes(P, g, nw * 0.95, pal[2][i + (r() > 0.6 ? 1 : 0)], 0.62 + z * 0.18));
    // snow lies along the shoot in broken cushions
    const G = P.S;
    let run = r() > 0.3;
    px = x;
    py = y;
    h = a;
    for (let i = 0; i < n; i += 3) {
      if (r() > 0.9) run = !run;
      h = a + (cv * i) / n;
      px += sin(h) * step * 3;
      py -= cos(h) * step * 3;
      if (run) {
        G.fillStyle = `rgba(255,0,0,${r(0.35, 0.8)})`;
        G.beginPath();
        G.ellipse(px + r(-1, 1) * nl * 0.14, py, nl * r(0.2, 0.5), nl * r(0.22, 0.5), h, 0, TAU);
        G.fill();
      }
    }
  };
  const clip = (cx, cy, f) => {
    for (const g of Object.values(P)) {
      g.save();
      g.beginPath();
      g.rect(cx, cy, S, S);
      g.clip();
    }
    f(cx + S / 2, cy + S * 0.992);
    for (const g of Object.values(P)) g.restore();
  };
  for (const c of [0, 1])
    clip(c * S, S, (bx, by) => {
      // close-up sprays (canvas bottom row = v 0…½)
      const L = S * 0.96,
        nl = 30 * k,
        nw = 2.7 * k,
        bend = c ? 0.16 : -0.1;
      const at = t => [bx + sin(bend * t) * L * t * 0.5, by - L * t];
      for (const z of [0, 1])
        for (let i = 0; i < 17; i++)
          for (const s of [-1, 1]) {
            if (z ? r() > 0.62 : r() > 0.95) continue;
            const t = 0.03 + (i + (s > 0 ? 0.5 : 0) + r(-0.2, 0.2)) / 18.2,
              [x, y] = at(t),
              len = S * 0.47 * pow(1 - t, 0.72) * min(1, 0.5 + t * 3.4) * r(0.82, 1.06) * (z ? 0.72 : 1),
              a = s * r(0.72, 0.95) * (1 - t * 0.35);
            if (len < 14 * k) continue;
            twig(x, y, a, len, nl * 0.94, nw, z, -s * r(0.12, 0.4));
            for (let j = 1, m = floor(len / (66 * k)); j <= m; j++)
              for (const q of [-1, 1]) {
                const f = (j + r(-0.2, 0.2)) / (m + 1),
                  cl = len * 0.36 * (1 - f) * r(0.7, 1.1);
                if (cl > 16 * k)
                  twig(
                    x + sin(a) * len * f,
                    y - cos(a) * len * f,
                    a + q * r(0.6, 0.85),
                    cl,
                    nl * 0.82,
                    nw * 0.94,
                    z,
                    -q * 0.2
                  );
              }
          }
      const [tx, ty] = at(0);
      twig(tx, ty, bend * 0.5, L, nl, nw * 1.05, 1, bend * 0.3);
    });
  for (const c of [0, 1])
    clip(c * S, 0, (bx, by) => {
      // whole boughs for mid-distance trees
      const L = S * 0.965,
        nl = 12.5 * k,
        nw = 1.7 * k;
      for (let i = 0; i < 16; i++)
        for (const s of [-1, 1]) {
          const t = 0.05 + (i + (s > 0 ? 0.5 : 0) + r(-0.2, 0.2)) / 17.2,
            len = S * 0.475 * pow(1 - t, 0.66) * min(1, 0.42 + t * 3) * r(0.8, 1.06),
            a = s * r(0.85, 1.1) * (1 - t * 0.4),
            x = bx,
            y = by - L * t;
          if (len < 12 * k) continue;
          twig(x, y, a, len, nl, nw, 1, -s * r(0.2, 0.5));
          for (let j = 1, m = floor(len / (25 * k)); j <= m; j++)
            for (const q of [-1, 1]) {
              const f = (j + r(-0.3, 0.3)) / (m + 1),
                cl = (30 + (len / k) * 0.2) * k * (1 - f * 0.7) * r(0.7, 1.15);
              twig(
                x + sin(a) * len * f,
                y - cos(a) * len * f,
                a + q * r(0.65, 0.95),
                cl,
                nl * 0.9,
                nw * 0.92,
                j & 1,
                -q * 0.25
              );
            }
        }
      twig(bx, by, 0, L, nl * 1.1, nw * 1.2, 1, r(-0.05, 0.05));
    });
  atlasFrom('needles', P.C.canvas, P.A.canvas, P.H.canvas, P.S.canvas, (0.012 / k) * 1.1, 0.56, 3.2 * k);
}

/* bark: u runs round the trunk, v up it */
export function texBarks() {
  const n = 11,
    S = 1024,
    cs = S / n,
    r = rng(61),
    pts = Array.from({ length: n * n }, (_, i) => [
      ((i % n) + (floor(i / n) & 1 ? 0.5 : 0) + r(0.1, 0.9)) * cs,
      (floor(i / n) + r(0.1, 0.9)) * cs,
      r(),
      r()
    ]);
  surface('barkSpruce', S, 10, (x, y, o) => {
    // curling reddish-grey scales
    const wx = x + (sampleNoise(noiseFields.mid, x, y) - 0.5) * 40,
      wy = y + (sampleNoise(noiseFields.mid, x + 90, y + 31) - 0.5) * 50,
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
          a = p[0] + (cx + i - gx) * cs - wx,
          b = (p[1] + (cy + j - gy) * cs - wy) * 0.72,
          d = sqrt(a * a + b * b);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = p;
          dx = a;
          dy = b;
        } else if (d < d2) d2 = d;
      }
    const e = d2 - d1 - 3 - sampleNoise(noiseFields.fine, x, y) * 9,
      k = clamp(e / 12),
      fn = sampleNoise(noiseFields.fine, x, y),
      st = sampleNoise(noiseFields.streak, x, y),
      li = smooth(0.62, 0.85, sampleNoise(noiseFields.blot, x >> 1, y >> 1));
    setTexel(o, id[2] > 0.6 ? [132, 104, 84] : [112, 92, 78], 0.66 + id[3] * 0.3 + (fn - 0.5) * 0.4 + (st - 0.5) * 0.2);
    mixTexel(o, [52, 38, 31], (1 - k) * 0.85);
    mixTexel(o, [138, 144, 124], li * 0.35 * k);
    o.h = k * (0.42 + id[3] * 0.2 + (dy / cs) * 0.28) + fn * 0.14 + st * 0.1;
    o.q = 0.86 + fn * 0.1;
    o.ao = lerp(0.45, 1, clamp((e + 5) / 18));
  });
  surface('barkBirch', S, 5, (x, y, o) => {
    // chalk-white paper bark, lenticels, black diamond scars
    const fn = sampleNoise(noiseFields.fine, x, y),
      so = sampleNoise(noiseFields.soft, x >> 1, y >> 1),
      m = sampleNoise(noiseFields.mid, x >> 1, y),
      ln = sampleNoise(noiseFields.grain, (x >> 1) + 70, y * 0.8),
      row = floor(y / 23),
      seg = hash2(row, 7),
      x0 = seg * S,
      len = 30 + hash2(row, 9) * 170,
      dx = (x - x0 + S * 2 + (m - 0.5) * 20) % (S / 3),
      yy = abs((y % 23) - 11 - (m - 0.5) * 7),
      lent = dx < len ? smooth(3.8, 0.6, yy) * sin((PI * dx) / len) : 0,
      scar = smooth(0.69, 0.75, sampleNoise(noiseFields.blot, x, (y >> 1) + 120) + (fn - 0.5) * 0.12),
      peel = smooth(0.72, 0.76, ln) * 0.5;
    setTexel(o, [236, 230, 218], 0.86 + so * 0.12 + (fn - 0.5) * 0.07);
    mixTexel(o, [206, 180, 150], peel * 0.5);
    mixTexel(o, [188, 182, 172], smooth(0.5, 0.9, so) * 0.3);
    mixTexel(o, [58, 46, 42], lent * 0.85);
    mixTexel(o, [34, 29, 28], scar);
    o.h = 0.6 + so * 0.1 + fn * 0.08 - lent * 0.22 + peel * 0.14 + scar * (fn - 0.45) * 0.9;
    o.q = 0.62 + fn * 0.12 + scar * 0.25;
    o.ao = 1 - scar * 0.35 - lent * 0.2;
  });
  surface('barkOak', S, 11, (x, y, o) => {
    // deep interlacing ridges
    const w = (sampleNoise(noiseFields.mid, x >> 1, y >> 1) - 0.5) * 46,
      a = abs(sampleNoise(noiseFields.streak, x * 0.5 + w, y * 0.5) - 0.5) * 2,
      b = abs(sampleNoise(noiseFields.streak, x * 0.5 - w + 130, y * 0.5 + 77) - 0.5) * 2,
      rg = smooth(0.03, 0.34, min(a, b * 1.15)),
      fn = sampleNoise(noiseFields.fine, x, y),
      so = sampleNoise(noiseFields.soft, x >> 1, y >> 1),
      li = smooth(0.58, 0.85, sampleNoise(noiseFields.blot, x >> 1, (y >> 1) + 40));
    setTexel(o, [126, 112, 96], 0.56 + rg * 0.42 + (fn - 0.5) * 0.3);
    mixTexel(o, [40, 33, 29], (1 - rg) * 0.75);
    mixTexel(o, [128, 140, 112], li * 0.35 * rg);
    mixTexel(o, [96, 84, 74], so * 0.3);
    o.h = rg * 0.72 + fn * 0.18;
    o.q = 0.88 + fn * 0.08;
    o.ao = 0.4 + rg * 0.6;
  });
}

export function texCast() {
  surface('cast', 512, 3, (x, y, o) => {
    const fn = sampleNoise(noiseFields.fine, x, y),
      so = sampleNoise(noiseFields.soft, x, y),
      gr = sampleNoise(noiseFields.grit, x, y),
      st = sampleNoise(noiseFields.streak, x, y),
      rust = smooth(0.66, 0.86, so * 0.7 + fn * 0.4);
    setTexel(o, [222, 226, 224], 0.84 + so * 0.16 + (gr - 0.5) * 0.1);
    mixTexel(o, [176, 110, 70], rust * 0.4);
    mixTexel(o, [240, 240, 236], smooth(0.7, 0.95, st) * 0.12);
    o.h = 0.5 + fn * 0.3 + gr * 0.22 + so * 0.1;
    o.q = 0.42 + fn * 0.16 + rust * 0.34;
  });
}

/** woven ribbon: u along, v across. Twill ground, satin stripe, gold selvedge */
export function texRibbon() {
  surface('ribbon', 512, 5, (x, y, o) => {
    const c = 6,
      i = floor(x / c),
      j = floor(y / c),
      over = ((i + j * 2) & 3) < 2,
      fx = (x % c) / c - 0.5,
      fy = (y % c) / c - 0.5,
      v = y / 512,
      ed = min(v, 1 - v),
      thr = over ? 1 - fy * fy * 3 : 1 - fx * fx * 3,
      gold = ed < 0.075 || (ed > 0.13 && ed < 0.155),
      satin = ed > 0.42,
      h = hash2(over ? j : i, over ? 3 : 9);
    if (gold) setTexel(o, [226, 176, 84], 0.6 + thr * 0.5 + h * 0.06);
    else if (satin) setTexel(o, [206, 38, 44], 0.66 + thr * 0.36);
    else setTexel(o, [164, 18, 28], 0.58 + thr * 0.42 + h * 0.08);
    o.h = 0.3 + thr * (satin ? 0.25 : 0.5) + (ed < 0.075 ? 0.18 : 0);
    o.q = gold ? 0.34 : satin ? 0.36 : 0.62;
    o.ao = 0.6 + thr * 0.4;
  });
}

/** wrapping papers, 2×2: snowflakes on crimson, gold-striped fir green, tartan, stamped kraft */
export function texPaper() {
  const S = 512,
    c = makeCanvas(S * 2),
    g = c.getContext('2d', { willReadFrequently: true }),
    r = rng(17),
    cell = (i, j, f) => {
      g.save();
      g.beginPath();
      g.rect(i * S, j * S, S, S);
      g.clip();
      g.translate(i * S, j * S);
      f();
      g.restore();
    };
  const flake = (x, y, R, col) => {
    g.strokeStyle = col;
    g.lineWidth = R * 0.11;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6,
        s = sin(a),
        q = cos(a);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + s * R, y + q * R);
      for (const t of [0.45, 0.72])
        for (const d of [-1, 1]) {
          const b = a + d * 0.85;
          g.moveTo(x + s * R * t, y + q * R * t);
          g.lineTo(x + s * R * t + sin(b) * R * 0.28, y + q * R * t + cos(b) * R * 0.28);
        }
      g.stroke();
    }
  };
  cell(0, 0, () => {
    g.fillStyle = '#9c1620';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 7; j++) {
        const x = (i + (j & 1 ? 0.5 : 0)) * 100 + 10,
          y = j * 82;
        flake(x, y, 26, '#f3e6cf');
        g.fillStyle = '#e2b45c';
        g.beginPath();
        g.arc(x + 50, y, 3.5, 0, TAU);
        g.fill();
      }
  });
  cell(1, 0, () => {
    g.fillStyle = '#17402f';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = i & 1 ? '#c99a46' : '#0f2f22';
      g.fillRect(i * 30, 0, i & 1 ? 4 : 9, S);
    }
    g.fillStyle = '#e4c27a';
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 22; j++)
        if ((i + j) & 1) {
          g.beginPath();
          g.arc(i * 30 + 17, j * 25, 2.6, 0, TAU);
          g.fill();
        }
  });
  cell(0, 1, () => {
    g.fillStyle = '#efe4cc';
    g.fillRect(0, 0, S, S);
    g.globalAlpha = 0.62;
    for (const v of [0, 1])
      for (let i = 0; i < 6; i++)
        for (const [o, w, q] of [
          [0, 34, '#a51c24'],
          [44, 7, '#1c4a36'],
          [60, 3, '#c99a46'],
          [74, 7, '#a51c24']
        ]) {
          g.fillStyle = q;
          v ? g.fillRect(0, i * 96 + o, S, w) : g.fillRect(i * 96 + o, 0, w, S);
        }
    g.globalAlpha = 1;
  });
  cell(1, 1, () => {
    g.fillStyle = '#b08a5e';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '70,46,22' : '226,196,150'},${r(0.04, 0.2)})`;
      g.fillRect(r(S), r(S), r(2, 12), 1);
    }
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        const x = (i + (j & 1 ? 0.5 : 0)) * 92 + 20,
          y = j * 88 + 30;
        if ((i + j) % 2) flake(x, y, 20, 'rgba(250,244,230,.9)');
        else {
          g.fillStyle = 'rgba(250,244,230,.9)';
          for (let s = 0; s < 3; s++) {
            g.beginPath();
            g.moveTo(x, y - 24 + s * 11);
            g.lineTo(x - 9 - s * 4, y - 6 + s * 11);
            g.lineTo(x + 9 + s * 4, y - 6 + s * 11);
            g.fill();
          }
          g.fillRect(x - 2, y + 14, 4, 8);
        }
      }
  });
  surface('crinkle', 512, 3, (x, y, o) => {
    const a = abs(sampleNoise(noiseFields.soft, x, y) - 0.5),
      b = abs(sampleNoise(noiseFields.mid, x, y) - 0.5);
    o.r = o.g = o.b = 255;
    o.h = 0.5 + min(a * 2.2, 0.3) + min(b, 0.12) * 0.7;
    o.q = 0.36 + sampleNoise(noiseFields.fine, x, y) * 0.14;
  });
  textures.paper = { map: texOf(c, true), normalMap: textures.crinkle.normalMap, orm: textures.crinkle.orm };
  delete textures.crinkle;
}
