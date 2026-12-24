import { TAU, clamp, hash2, lerp, rng, smooth } from '../core/geometry.js';
import { makeCanvas, mixTexel, noiseFields, sampleNoise, setTexel, surface, texOf, textures } from './masonry.js';
const { PI, sin, cos, abs, min, max, floor } = Math;

/* ---------- Procedural textures: limestone, carving, stained glass ---------- */

/** Rhine-limestone ashlar, 4 m tile; irregular courses, tooled faces, patchwork of replaced blocks, black crust */
export function texAshlar() {
  const S = 1024,
    r = rng(77),
    fit = (n, a, b) => {
      const w = Array.from({ length: n }, () => r(a, b)),
        s = w.reduce((p, c) => p + c, 0);
      let t = 0;
      return w.map(v => (t += (v / s) * S));
    };
  const courses = fit(9, 0.75, 1.25),
    rows = courses.map(() => fit(r.int(5, 6), 0.7, 1.3)),
    offs = courses.map(() => r(S));
  const rowAt = new Uint8Array(S);
  let q = 0;
  for (let y = 0; y < S; y++) {
    if (y >= courses[q] && q < 8) q++;
    rowAt[y] = q;
  }
  surface('ashlar', S, 7, (x, y, o) => {
    const w = (sampleNoise(noiseFields.mid, x, y) - 0.5) * 4,
      yy = clamp(floor(y + w), 0, S - 1),
      R = rowAt[yy],
      y0 = R ? courses[R - 1] : 0,
      y1 = courses[R],
      row = rows[R],
      xx = (x + offs[R] + w + S) % S;
    let b = 0;
    while (b < row.length - 1 && xx >= row[b]) b++;
    const x0 = b ? row[b - 1] : 0,
      x1 = row[b],
      e = min(xx - x0, x1 - xx, yy - y0, y1 - yy),
      h = hash2(b * 13 + 5, R * 7 + 3),
      h2 = hash2(b + 41, R + 17),
      fn = sampleNoise(noiseFields.fine, x, y),
      gr = sampleNoise(noiseFields.grit, x, y),
      so = sampleNoise(noiseFields.soft, x >> 1, y >> 1),
      bl = sampleNoise(noiseFields.blot, x >> 1, (y >> 1) + 77);
    const k = clamp((e - 1.8 - fn * 2.5) / 3.5),
      tool = sampleNoise(noiseFields.streak, (x + y * 0.35) * 1.0, y * 0.5) - 0.5;
    setTexel(
      o,
      h > 0.9 ? [166, 158, 142] : h > 0.6 ? [136, 131, 122] : h > 0.28 ? [122, 118, 111] : [108, 105, 101],
      0.86 + h2 * 0.2 + (fn - 0.5) * 0.34 + tool * 0.14
    );
    mixTexel(o, [44, 43, 44], smooth(0.5, 0.86, so) * 0.6 * (h > 0.9 ? 0.35 : 1));
    mixTexel(o, [152, 147, 135], smooth(0.62, 0.9, bl) * 0.3);
    const j = 1 - k;
    mixTexel(o, [72, 67, 61], j * 0.75);
    o.h = k * (0.62 + h2 * 0.14) + fn * 0.13 + gr * 0.05 + tool * 0.12 + so * 0.06;
    o.q = 0.86 + gr * 0.12;
    o.ao = lerp(0.5, 1, clamp(e / 8));
  });
}

/** fine-grained carved stone for tracery, pinnacles & trim (no joints) */
export function texCarved() {
  surface('carved', 512, 5, (x, y, o) => {
    const fn = sampleNoise(noiseFields.fine, x, y),
      gr = sampleNoise(noiseFields.grit, x, y),
      so = sampleNoise(noiseFields.soft, x, y),
      bl = sampleNoise(noiseFields.blot, x + 100, y),
      st = sampleNoise(noiseFields.streak, x, y);
    setTexel(o, [190, 187, 180], 0.78 + fn * 0.22 + gr * 0.1 + (st - 0.5) * 0.16);
    mixTexel(o, [92, 90, 88], smooth(0.5, 0.88, so) * 0.5);
    mixTexel(o, [212, 207, 195], smooth(0.62, 0.95, bl) * 0.4);
    const pit = fn > 0.74 ? (fn - 0.74) * 2.4 : 0;
    o.r *= 1 - pit * 0.5;
    o.g *= 1 - pit * 0.5;
    o.b *= 1 - pit * 0.5;
    o.h = 0.5 + so * 0.2 + fn * 0.22 + gr * 0.1 - pit * 0.5;
    o.q = 0.84 + gr * 0.14;
    o.ao = 1 - pit * 0.4;
  });
}

/* stained glass: lancet lights (4 columns), tracery mosaic, rose window */
const GLASS = {
  blue: ['#1c3fb4', '#2a5bd0', '#16308c', '#3f78e0', '#1a2f9a'],
  ruby: ['#b01c22', '#d23428', '#8e1220', '#e0493a'],
  gold: ['#f2b53a', '#ffd46a', '#e0912a'],
  green: ['#1f7d4c', '#2c9c5c', '#4fae58'],
  violet: ['#6a2c94', '#8840a8'],
  white: ['#f6ecd0', '#fff6dd', '#e6dcc0']
};

export function texStained() {
  const lead = '#06070b',
    r = rng(1248),
    W = 1024,
    H = 2048,
    c = makeCanvas(W, H),
    g = c.getContext('2d', { willReadFrequently: true });
  g.lineJoin = 'round';
  const pane = (pts, col, lw = 3) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fillStyle = col;
    g.fill();
    g.globalAlpha = 0.2 * r();
    g.fillStyle = r() > 0.5 ? '#fff' : '#000';
    g.fill();
    g.globalAlpha = 1;
    g.lineWidth = lw;
    g.strokeStyle = lead;
    g.stroke();
  };
  const disc = (x, y, R, col, lw = 4) => {
    g.beginPath();
    g.arc(x, y, R, 0, TAU);
    g.fillStyle = col;
    g.fill();
    g.lineWidth = lw;
    g.strokeStyle = lead;
    g.stroke();
  };
  for (let k = 0; k < 4; k++) {
    g.save();
    g.beginPath();
    g.rect(k * 256, 0, 256, H);
    g.clip();
    g.translate(k * 256, 0);
    g.fillStyle = lead;
    g.fillRect(0, 0, 256, H);
    const field = [GLASS.blue, GLASS.ruby, GLASS.blue, GLASS.green][k],
      alt = [GLASS.ruby, GLASS.blue, GLASS.gold, GLASS.ruby][k];
    for (let y = -1; y < 66; y++)
      for (let x = 0; x < 6; x++) {
        const cx = 128 + (x - 2.5 + (y & 1 ? 0.5 : 0)) * 38,
          cy = y * 32;
        pane(
          [
            [cx, cy - 32],
            [cx + 19, cy],
            [cx, cy + 32],
            [cx - 19, cy]
          ],
          r.pick(r() > 0.86 ? alt : field),
          2.5
        );
      }
    for (let m = 0; m < 5; m++) {
      const cy = 210 + m * 410;
      disc(128, cy, 92, r.pick(alt), 6);
      for (let s = 0; s < 12; s++) {
        const a = (s * TAU) / 12;
        disc(128 + sin(a) * 80, cy + cos(a) * 80, 9, r.pick(GLASS.white), 2.5);
      }
      disc(128, cy, 66, r.pick(field), 5);
      const robe = r.pick([GLASS.ruby, GLASS.green, GLASS.violet, GLASS.gold]);
      pane(
        [
          [128, cy - 28],
          [152, cy - 6],
          [160, cy + 54],
          [96, cy + 54],
          [104, cy - 6]
        ],
        r.pick(robe)
      );
      pane(
        [
          [128, cy - 24],
          [140, cy + 50],
          [116, cy + 50]
        ],
        r.pick(GLASS.white)
      );
      disc(128, cy - 38, 18, r.pick(GLASS.gold), 3);
      disc(128, cy - 37, 11, '#f2d4ac', 2);
      if (m < 4)
        for (const s of [-1, 1])
          (pane(
            [
              [128, cy + 130],
              [128 + s * 36, cy + 205],
              [128, cy + 280],
              [128 + s * 14, cy + 205]
            ],
            r.pick(GLASS.gold)
          ),
            disc(128, cy + 205, 13, r.pick(GLASS.ruby), 3));
    }
    for (const s of [0, 1])
      for (let y = 0; y < 64; y++) {
        const x = s ? 226 : 4;
        pane(
          [
            [x, y * 32],
            [x + 26, y * 32],
            [x + 26, y * 32 + 32],
            [x, y * 32 + 32]
          ],
          y % 3 === 0 ? r.pick(GLASS.white) : r.pick(y % 3 === 1 ? alt : GLASS.gold),
          3
        );
      }
    g.fillStyle = lead;
    for (let y = 0; y < 16; y++) g.fillRect(0, y * 128 - 3, 256, 6); // saddle bars
    g.restore();
  }
  const day = (src, w, h) => {
    const d = makeCanvas(w, h),
      q = d.getContext('2d', { willReadFrequently: true });
    q.fillStyle = '#0b0d14';
    q.fillRect(0, 0, w, h);
    q.globalAlpha = 0.3;
    q.drawImage(src, 0, 0);
    return d;
  };
  textures.stained = { map: texOf(day(c, W, H), true), emissiveMap: texOf(c, true) };

  // rose: rings of medallions that line up with the 12-fold stone tracery
  const S = 1024,
    o = makeCanvas(S),
    G = o.getContext('2d', { willReadFrequently: true });
  G.translate(S / 2, S / 2);
  G.fillStyle = lead;
  G.fillRect(-S, -S, S * 2, S * 2);
  G.lineJoin = 'round';
  const wedge = (r0, r1, a0, a1, col, lw = 3) => {
    G.beginPath();
    G.arc(0, 0, r1, a0, a1);
    G.arc(0, 0, r0, a1, a0, true);
    G.closePath();
    G.fillStyle = col;
    G.fill();
    G.lineWidth = lw;
    G.strokeStyle = lead;
    G.stroke();
  };
  const dot = (a, R, rr, col, lw = 4) => {
    G.beginPath();
    G.arc(cos(a) * R, sin(a) * R, rr, 0, TAU);
    G.fillStyle = col;
    G.fill();
    G.lineWidth = lw;
    G.strokeStyle = lead;
    G.stroke();
  };
  for (let i = 0; i < 96; i++)
    for (let j = 0; j < 9; j++)
      wedge(
        100 + j * 46,
        146 + j * 46,
        (i * TAU) / 96,
        ((i + 1) * TAU) / 96,
        r.pick(j % 3 === 1 ? GLASS.ruby : r() > 0.85 ? GLASS.violet : GLASS.blue)
      );
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24 + TAU / 48;
    dot(a, 428, 44, r.pick(i & 1 ? GLASS.ruby : GLASS.blue), 5);
    dot(a, 428, 27, r.pick(GLASS.gold));
    dot(a, 428, 12, r.pick(GLASS.ruby), 3);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 - PI / 2;
    dot(a, 318, 50, r.pick(i & 1 ? GLASS.gold : GLASS.green), 5);
    dot(a, 318, 34, r.pick(GLASS.blue));
    dot(a, 318, 15, r.pick(GLASS.white), 3);
    dot(a, 214, 27, r.pick(GLASS.ruby));
    dot(a, 214, 13, r.pick(GLASS.gold), 3);
    dot(a, 156, 15, r.pick(GLASS.white), 3);
  }
  dot(0, 0, 112, GLASS.gold[0], 7);
  for (let i = 0; i < 12; i++)
    wedge(34, 96, (i * TAU) / 12, ((i + 1) * TAU) / 12, r.pick(i & 1 ? GLASS.ruby : GLASS.blue), 4);
  dot(0, 0, 36, GLASS.white[1], 5);
  for (let i = 0; i < 6; i++) dot((i * TAU) / 6, 20, 8, GLASS.gold[1], 2);
  textures.rose = { map: texOf(day(o, S, S), true), emissiveMap: texOf(o, true) };
}

/** polished limestone & slate pavement, 2.4 m tile: lozenges inside a slate border, centuries of foot polish */
export function texPave() {
  surface('pave', 1024, 5, (x, y, o) => {
    const u = (x / 1024) * 4,
      v = (y / 1024) * 4,
      i = floor(u),
      j = floor(v),
      a = u - i - 0.5,
      b = v - j - 0.5,
      d = abs(a) + abs(b),
      e = 0.5 - max(abs(a), abs(b)),
      n = sampleNoise(noiseFields.soft, x, y),
      g = sampleNoise(noiseFields.fine, x, y),
      vein = smooth(0.04, 0.0, abs(sampleNoise(noiseFields.mid, x * 0.7, y * 0.7 + n * 40) - 0.5)),
      in1 = d < 0.36,
      joint = min(e, abs(d - 0.36) * 0.72) < 0.009;
    if (in1) setTexel(o, (i + j) & 1 ? [92, 88, 92] : [112, 70, 58], 0.82 + hash2(i, j) * 0.2 + (n - 0.5) * 0.3);
    else setTexel(o, [206, 194, 172], 0.84 + hash2(i + (a > 0 ? 7 : 0), j + (b > 0 ? 9 : 0)) * 0.16 + (n - 0.5) * 0.16);
    mixTexel(o, [232, 224, 208], vein * 0.35);
    if (joint) setTexel(o, [96, 86, 74]);
    o.h = joint ? 0 : 0.55 + (n - 0.5) * 0.16 + g * 0.05;
    o.q = joint ? 0.9 : 0.2 + n * 0.24;
    o.ao = joint ? 0.6 : 1;
  });
}
