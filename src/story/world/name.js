import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { marks } from '../clock.js';

/* ---------- the shape the houses stand in ---------- */
/* read the name off a canvas: which metres of the ground belong to a letter.
  A name of several words stands in rows, one word under the other, so it stays large on a narrow screen;
  a short one keeps a real word space. Spaces never become a land of their own. */
function rowsOf(text) {
  const w = text.normalize('NFC').trim().split(/\s+/),
    len = a => marks(a.join('')).length,
    n = len(w);
  if (w.length < 2 || n < 8) return [w.join(' ')];
  const R = Math.min(w.length, n > 21 ? 3 : 2);
  let best = null,
    bl = 1e9;
  const go = (i, left, out) => {
    if (left === 1) {
      const o = [...out, w.slice(i).join(' ')],
        m = Math.max(...o.map(s => marks(s).length));
      if (m < bl) {
        bl = m;
        best = o;
      }
      return;
    }
    for (let j = i + 1; j <= w.length - left + 1; j++) go(j, left - 1, [...out, w.slice(i, j).join(' ')]);
  };
  go(0, R, []);
  return best;
}
export function letters(text) {
  const rows = rowsOf(text),
    c = document.createElement('canvas');
  let px = 320,
    g = c.getContext('2d', { willReadFrequently: true });
  const FONT = p => 'bold ' + p + 'px Georgia,"Songti SC","Noto Serif CJK SC","STSong",serif';
  const lay = p => {
    g.font = FONT(p);
    return rows.map(r => {
      let x = 0;
      const ch = [];
      for (const q of marks(r)) {
        if (!q.trim()) {
          x += p * 0.34;
          continue;
        }
        const w = g.measureText(q).width;
        ch.push({ q, x, w });
        x += w + p * 0.16;
      }
      return { ch, w: Math.max(1, x - p * 0.16) };
    });
  };
  let L = lay(px),
    total = Math.max(...L.map(r => r.w));
  if (total > 7000) {
    px = Math.max(90, Math.floor((px * 7000) / total));
    L = lay(px);
    total = Math.max(...L.map(r => r.w));
  }
  const pitch = px * 1.1;
  c.width = Math.ceil(total + 40);
  c.height = Math.ceil(px * 1.5 + pitch * (rows.length - 1));
  g = c.getContext('2d', { willReadFrequently: true });
  g.font = FONT(px);
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff';
  L.forEach((r, i) => {
    r.o = 20 + (total - r.w) / 2;
    for (const h of r.ch) g.fillText(h.q, r.o + h.x, px * 1.08 + i * pitch);
  });
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let y0 = c.height,
    y1 = 0;
  for (let y = 0; y < c.height; y++)
    for (let q = 0; q < c.width; q += 3)
      if (d[(y * c.width + q) * 4 + 3] > 128) {
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const half = [150, 262, 372][rows.length - 1],
    k = (half * 2) / Math.max((60 * px) / 320, y1 - y0),
    Wm = c.width * k,
    main = L.reduce((a, r) => (r.w > a.w ? r : a));
  return {
    rows,
    half,
    list: main.ch.map(h => h.q),
    spans: main.ch.map(h => [(main.o + h.x) * k - Wm / 2, (main.o + h.x + h.w) * k - Wm / 2]),
    W: Wm,
    k,
    at: (wx, wz) => {
      const q = Math.round((wx + Wm / 2) / k),
        y = Math.round(wz / k + (y0 + y1) / 2);
      return q >= 0 && y >= 0 && q < c.width && y < c.height && d[(y * c.width + q) * 4 + 3] > 128;
    }
  };
}
