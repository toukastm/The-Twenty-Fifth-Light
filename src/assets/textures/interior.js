import { TAU, hash2, rng, smooth } from '../core/geometry.js';
import { makeCanvas, noiseFields, sampleNoise, setTexel, surface, texOf, textures } from './masonry.js';
const { PI, sin, cos, abs, max, floor, atan2, hypot } = Math;

/* ---------- Textures for indoors: linen, tiles, rugs, pictures ---------- */

export function texFabric() {
  surface('fabric', 512, 4, (x, y, o) => {
    const c = 4,
      i = floor(x / c),
      j = floor(y / c),
      ov = (i + j) & 1,
      fx = (x % c) / c - 0.5,
      fy = (y % c) / c - 0.5,
      t = 1 - (ov ? fy * fy : fx * fx) * 3,
      sl = hash2(ov ? j : i, ov ? 2 : 5),
      so = sampleNoise(noiseFields.soft, x, y);
    setTexel(o, [236, 232, 226], 0.7 + t * 0.22 + sl * 0.1 + (so - 0.5) * 0.1);
    o.h = 0.3 + t * 0.45 + sl * 0.1;
    o.q = 0.88;
    o.ao = 0.65 + t * 0.35;
  });
}

/** relief stove tile: raised rim, rosette; near-white glaze for tinting. One tile per repeat */
export function texGlaze() {
  surface('glaze', 256, 6, (x, y, o) => {
    const u = x / 256 - 0.5,
      v = y / 256 - 0.5,
      e = 0.5 - max(abs(u), abs(v)),
      r = hypot(u, v),
      a = atan2(v, u),
      k = smooth(0, 0.03, e - 0.012),
      rim = smooth(0.05, 0.075, e) * smooth(0.12, 0.09, e),
      pet = smooth(0.3, 0.26, r) * (0.5 + 0.5 * cos(a * 8)) * smooth(0.04, 0.12, r),
      hub = smooth(0.07, 0.04, r),
      h = k * (0.4 + rim * 0.3 + pet * 0.32 + hub * 0.4),
      n = sampleNoise(noiseFields.soft, x * 2, y * 2);
    setTexel(o, [240, 240, 236], (0.5 + h * 0.42) * (0.9 + n * 0.16));
    if (k < 0.5) setTexel(o, [120, 112, 102]);
    o.h = h;
    o.q = k < 0.5 ? 0.9 : 0.16 + n * 0.08;
    o.ao = 0.5 + k * 0.5;
  });
}

/** two pile rugs, stacked in v */
export function texRug() {
  const W = 1024,
    H = 1024,
    c = makeCanvas(W, H),
    g = c.getContext('2d', { willReadFrequently: true }),
    r = rng(63);
  const rug = (y0, base, b1, b2, acc, cream) => {
    g.save();
    g.beginPath();
    g.rect(0, y0, W, 512);
    g.clip();
    g.translate(0, y0);
    g.fillStyle = b1;
    g.fillRect(0, 0, W, 512);
    g.fillStyle = cream;
    g.fillRect(26, 26, W - 52, 460);
    g.fillStyle = b2;
    g.fillRect(34, 34, W - 68, 444);
    for (let i = 0; i < 46; i++)
      for (const s of [0, 1]) {
        const x = 52 + i * 20.4,
          y = s ? 452 : 60;
        g.fillStyle = i & 1 ? acc : cream;
        g.beginPath();
        g.moveTo(x, y - 11);
        g.lineTo(x + 9, y);
        g.lineTo(x, y + 11);
        g.lineTo(x - 9, y);
        g.fill();
      }
    for (let i = 0; i < 18; i++)
      for (const s of [0, 1]) {
        const y = 84 + i * 20.4,
          x = s ? W - 60 : 60;
        g.fillStyle = i & 1 ? acc : cream;
        g.beginPath();
        g.moveTo(x, y - 9);
        g.lineTo(x + 11, y);
        g.lineTo(x, y + 9);
        g.lineTo(x - 11, y);
        g.fill();
      }
    g.fillStyle = base;
    g.fillRect(86, 86, W - 172, 340);
    g.strokeStyle = cream;
    g.lineWidth = 4;
    g.strokeRect(92, 92, W - 184, 328);
    const med = (x, y, R) => {
      for (const [q, col] of [
        [1, b2],
        [0.84, cream],
        [0.76, acc],
        [0.5, b1],
        [0.36, cream],
        [0.24, base]
      ]) {
        g.fillStyle = col;
        g.beginPath();
        for (let i = 0; i < 32; i++) {
          const a = (i * TAU) / 32,
            e = R * q * (i & 1 ? 0.86 : 1);
          g.lineTo(x + cos(a) * e * 1.35, y + sin(a) * e);
        }
        g.fill();
      }
    };
    med(W / 2, 256, 138);
    for (const s of [-1, 1]) {
      med(W / 2 + s * 300, 256, 58);
      for (const q of [-1, 1]) med(W / 2 + s * 390, 256 + q * 118, 24);
    }
    for (let i = 0; i < 120; i++) {
      const x = r(110, W - 110),
        y = r(104, 408);
      if (hypot((x - W / 2) / 1.35, y - 256) < 160 || abs(abs(x - W / 2) - 300) < 84) continue;
      g.fillStyle = r.pick([acc, cream, b2]);
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4,
          e = k & 1 ? 4 : 10;
        g.lineTo(x + cos(a) * e, y + sin(a) * e);
      }
      g.fill();
    }
    g.restore();
  };
  rug(0, '#8d1f24', '#1d2b45', '#26385a', '#c8923c', '#e9dcc0');
  rug(512, '#24463a', '#5a1a1c', '#7a2a28', '#d0a050', '#eadfc6');
  const d = g.getImageData(0, 0, W, H);
  for (let i = 0; i < d.data.length; i += 4) {
    const x = (i / 4) % W,
      y = (i / 4 / W) | 0,
      k = 0.8 + 0.34 * ((x & 3) < 2 ? sampleNoise(noiseFields.grit, x, y) : sampleNoise(noiseFields.fine, x, y));
    d.data[i] *= k;
    d.data[i + 1] *= k;
    d.data[i + 2] *= k;
  }
  g.putImageData(d, 0, 0);
  textures.rug = { map: texOf(c, true), normalMap: textures.fabric.normalMap, orm: textures.fabric.orm };
}

/** four small oil paintings: winter village, ships, moonlit wood, still life with candle */
export function texArt() {
  const S = 512,
    c = makeCanvas(S * 2),
    g = c.getContext('2d', { willReadFrequently: true }),
    r = rng(29),
    cell = (i, j, f) => {
      g.save();
      g.beginPath();
      g.rect(i * S, j * S, S, S);
      g.clip();
      g.translate(i * S, j * S);
      f();
      g.restore();
    },
    grad = (a, b, y0 = 0, y1 = S) => {
      const q = g.createLinearGradient(0, y0, 0, y1);
      q.addColorStop(0, a);
      q.addColorStop(1, b);
      return q;
    };
  const fir = (x, y, h, col) => {
    g.fillStyle = col;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(x, y - h + i * h * 0.18);
      g.lineTo(x - h * (0.12 + i * 0.06), y - h * 0.62 + i * h * 0.2);
      g.lineTo(x + h * (0.12 + i * 0.06), y - h * 0.62 + i * h * 0.2);
      g.fill();
    }
  };
  cell(0, 0, () => {
    g.fillStyle = grad('#5d7296', '#e6b98c', 0, 300);
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#dfe4ea';
    g.beginPath();
    g.moveTo(0, 300);
    g.quadraticCurveTo(160, 250, 300, 290);
    g.quadraticCurveTo(420, 320, S, 270);
    g.lineTo(S, S);
    g.lineTo(0, S);
    g.fill();
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 72,
        y = 300 + r(-8, 20),
        w = r(40, 58);
      g.fillStyle = '#6a4232';
      g.fillRect(x, y, w, 46);
      g.fillStyle = '#f2f2ee';
      g.beginPath();
      g.moveTo(x - 6, y);
      g.lineTo(x + w / 2, y - 34);
      g.lineTo(x + w + 6, y);
      g.fill();
      g.fillStyle = '#ffce73';
      g.fillRect(x + 10, y + 14, 9, 11);
      g.fillRect(x + w - 20, y + 14, 9, 11);
    }
    g.fillStyle = '#4c3a36';
    g.fillRect(246, 160, 26, 150);
    g.beginPath();
    g.moveTo(240, 162);
    g.lineTo(259, 90);
    g.lineTo(278, 162);
    g.fill();
    g.fillStyle = '#8fa3bd';
    g.beginPath();
    g.ellipse(250, 430, 190, 36, 0, 0, TAU);
    g.fill();
    for (let i = 0; i < 12; i++) {
      g.fillStyle = r.pick(['#3a2420', '#7a2420', '#22344a']);
      const x = r(90, 410),
        y = r(410, 448);
      g.fillRect(x, y - 18, 6, 16);
      g.beginPath();
      g.arc(x + 3, y - 21, 4, 0, TAU);
      g.fill();
    }
  });
  cell(1, 0, () => {
    g.fillStyle = grad('#8d9aa0', '#d9c7a2', 0, 330);
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '238,232,216' : '112,120,128'},.25)`;
      g.beginPath();
      g.ellipse(r(S), r(20, 220), r(40, 130), r(12, 34), 0, 0, TAU);
      g.fill();
    }
    g.fillStyle = grad('#5f6f68', '#2c3a38', 330, S);
    g.fillRect(0, 330, S, S);
    for (const [x, s] of [
      [170, 1.2],
      [370, 0.75]
    ]) {
      g.fillStyle = '#3a271c';
      g.beginPath();
      g.moveTo(x - 70 * s, 338);
      g.quadraticCurveTo(x, 384, x + 76 * s, 326);
      g.lineTo(x + 60 * s, 362);
      g.lineTo(x - 54 * s, 362);
      g.fill();
      g.strokeStyle = '#3a271c';
      g.lineWidth = 4 * s;
      for (const m of [-30, 14, 50]) {
        g.beginPath();
        g.moveTo(x + m * s, 345);
        g.lineTo(x + m * s, 345 - 180 * s);
        g.stroke();
        g.fillStyle = '#e9dcc0';
        for (const q of [0, 1]) {
          g.beginPath();
          g.moveTo(x + (m - 22) * s, 345 - (90 + q * 62) * s);
          g.quadraticCurveTo(x + (m + 6) * s, 345 - (60 + q * 62) * s, x + (m - 18) * s, 345 - (34 + q * 62) * s);
          g.lineTo(x + (m + 20) * s, 345 - (34 + q * 62) * s);
          g.quadraticCurveTo(x + (m + 34) * s, 345 - (62 + q * 62) * s, x + (m + 18) * s, 345 - (90 + q * 62) * s);
          g.fill();
        }
      }
    }
  });
  cell(0, 1, () => {
    g.fillStyle = grad('#0e1936', '#3a527c', 0, 320);
    g.fillRect(0, 0, S, S);
    const q = g.createRadialGradient(360, 110, 8, 360, 110, 130);
    q.addColorStop(0, '#fff6dc');
    q.addColorStop(0.18, 'rgba(240,230,200,.8)');
    q.addColorStop(1, 'rgba(160,180,220,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) fir(r(S), 330 + r(50), r(90, 220), i < 24 ? '#1a2c3e' : '#0f1c26');
    g.fillStyle = '#9fb2cf';
    g.beginPath();
    g.moveTo(0, 360);
    g.quadraticCurveTo(250, 330, S, 372);
    g.lineTo(S, S);
    g.lineTo(0, S);
    g.fill();
  });
  cell(1, 1, () => {
    g.fillStyle = '#1d1512';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#5a3a22';
    g.fillRect(0, 370, S, 150);
    const q = g.createRadialGradient(170, 190, 4, 170, 190, 230);
    q.addColorStop(0, 'rgba(255,220,140,.9)');
    q.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#efe2c4';
    g.fillRect(158, 230, 24, 130);
    g.fillStyle = '#ffe9a8';
    g.beginPath();
    g.ellipse(170, 204, 9, 24, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#b08a3c';
    g.beginPath();
    g.ellipse(170, 372, 62, 16, 0, 0, TAU);
    g.fill();
    for (const [x, y, R, col] of [
      [300, 350, 46, '#a3231f'],
      [372, 362, 40, '#b6892e'],
      [336, 300, 38, '#7c1c1c']
    ]) {
      const a = g.createRadialGradient(x - R * 0.4, y - R * 0.4, 2, x, y, R);
      a.addColorStop(0, '#ffcf9a');
      a.addColorStop(0.3, col);
      a.addColorStop(1, '#1c0c0a');
      g.fillStyle = a;
      g.beginPath();
      g.arc(x, y, R, 0, TAU);
      g.fill();
    }
  });
  textures.art = { map: texOf(c, true) };
}
